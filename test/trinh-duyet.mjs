// Thử cả web trong Chromium, chạy bằng máy chủ Cloudflare giả lập (wrangler dev) với đúng các header thật.
// Cách dùng: npm run build && npm test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { chromium } from 'playwright';

const goc = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mau = (t) => path.join(goc, 'test/mau', t);
const ra = path.join(goc, 'test/ra');
fs.mkdirSync(ra, { recursive: true });
// Camera giả: một khung hình MJPEG chính là một tệp JPEG.
fs.copyFileSync(mau('anh-chup.jpg'), path.join(ra, 'camera.mjpeg'));

const cong = 8799;
const trangChu = process.env.URL || `http://localhost:${cong}`;
const may = process.env.URL
  ? null
  : spawn('npx', ['wrangler', 'dev', '--port', String(cong), '--persist-to', path.join(ra, 'd1')], { cwd: goc, detached: true, stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
for (let i = 0; ; i++) {
  if (await fetch(trangChu).then((r) => r.ok, () => false)) break;
  if (i > 60) throw new Error('wrangler dev không chạy');
  await new Promise((r) => setTimeout(r, 500));
}

const mo = (them = []) => chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: them });
const b = await mo();
const bDt = await mo(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${path.join(ra, 'camera.mjpeg')}`]);

function docWord(tep) {
  const d = fs.readFileSync(tep);
  const cuoi = d.lastIndexOf(Buffer.from('PK\x05\x06'));
  let p = d.readUInt32LE(cuoi + 16);
  for (let i = d.readUInt16LE(cuoi + 10); i--; ) {
    const [kieu, co, n, m, k, o] = [d.readUInt16LE(p + 10), d.readUInt32LE(p + 20), d.readUInt16LE(p + 28), d.readUInt16LE(p + 30), d.readUInt16LE(p + 32), d.readUInt32LE(p + 42)];
    if (d.toString('utf8', p + 46, p + 46 + n) === 'word/document.xml') {
      const s = o + 30 + d.readUInt16LE(o + 26) + d.readUInt16LE(o + 28);
      const x = d.subarray(s, s + co);
      return (kieu ? inflateRawSync(x) : x).toString('utf8').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '');
    }
    p += 46 + n + m + k;
  }
}
/** Mở trang, bắt mọi lỗi và mọi yêu cầu ra ngoài. */
async function trang(trinhDuyet, them, duong = '/') {
  const c = await trinhDuyet.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...them });
  const p = await c.newPage();
  p.loi = [];
  p.on('pageerror', (e) => p.loi.push('pageerror: ' + e.message));
  p.on('console', (m) => m.type() === 'error' && !/Parameter not found|Estimating resolution/.test(m.text()) && p.loi.push('console: ' + m.text()));
  c.on('request', (r) => !/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== new URL(trangChu).origin && p.loi.push('ra ngoài: ' + r.url()));
  c.on('request', (r) => r.method() !== 'GET' && !r.url().endsWith('/api/gop-y') && p.loi.push('gửi đi: ' + r.url()));
  await p.goto(trangChu + duong);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
async function tai(p, nut, ten) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60_000 }), nut.click()]);
  const f = path.join(ra, ten || d.suggestedFilename());
  await d.saveAs(f);
  return [f, d.suggestedFilename()];
}
const dtThoai = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const chup = (p, ten, o) => p.screenshot({ path: path.join(ra, ten + '.png'), ...o });

const thu = {
  async 'Word sang PDF, hai tệp'() {
    const p = await trang(b);
    await chup(p, 'may-tinh', { fullPage: true });
    await p.getByRole('button', { name: 'Word', exact: true }).first().click();
    await p.setInputFiles('input[type=file]', [mau('thong-bao.docx'), mau('thong-bao.doc')]);
    await p.getByRole('button', { name: 'Tải về' }).nth(1).waitFor({ timeout: 80_000 });
    const [f, ten] = await tai(p, p.getByRole('button', { name: 'Tải về' }).first());
    assert.equal(ten, 'thong-bao.pdf');
    assert.match(fs.readFileSync(f, 'latin1').slice(0, 5), /%PDF-/);
    return p;
  },
  async 'PDF có chữ sang Word, tự đổi loại khi chọn PDF'() {
    const p = await trang(b);
    await p.setInputFiles('input[type=file]', mau('hop-dong.pdf'));
    const [f] = await tai(p, p.getByRole('button', { name: 'Tải về' }));
    assert.match(docWord(f), /HỢP ĐỒNG THUÊ NHÀ Ở/);
    assert.equal(await p.locator('#soat').count(), 0);
    return p;
  },
  async 'PDF scan sang Word qua soát chữ'() {
    const p = await trang(b);
    await p.setInputFiles('input[type=file]', mau('ban-scan.pdf'));
    await p.locator('#soat').waitFor({ timeout: 60_000 });
    // sửa một cụm hai chữ: "Kính gửi:" -> "Gửi tới"
    await p.locator('#soat').getByRole('button', { name: 'Kính', exact: true }).click();
    await p.locator('#soat').getByRole('button', { name: 'gửi:', exact: true }).click();
    await p.getByLabel('Sửa “Kính gửi:” thành:').fill('Gửi đến các bạn:');
    await p.getByRole('button', { name: 'Lưu', exact: true }).click();
    const [f] = await tai(p, p.getByRole('button', { name: 'Tải file Word về' }));
    const chu = docWord(f);
    assert.match(chu, /Gửi đến các bạn: Toàn thể cán bộ/);
    assert.match(chu, /Căn cứ Bộ luật Lao động và tình hình sản xuất kinh doanh/);
    return p;
  },
  async 'Ảnh sang Word, chọn chữ đúng ở chỗ tô vàng'() {
    const p = await trang(b);
    await p.setInputFiles('input[type=file]', mau('anh-chup.jpg'));
    await p.locator('#soat').waitFor({ timeout: 60_000 });
    await p.locator('#soat').scrollIntoViewIfNeeded();
    const nhom = p.getByRole('group', { name: 'Từ đúng là' });
    await nhom.waitFor();
    await chup(p, 'soat-may-tinh', { fullPage: true });
    let n = 0;
    while (await nhom.count()) {
      await nhom.getByRole('button').first().click();
      assert.ok(++n < 80);
    }
    await p.getByText('Không còn chỗ tô vàng').waitFor();
    const [f] = await tai(p, p.getByRole('button', { name: 'Tải file Word về' }));
    assert.match(docWord(f), /kiểm tra hệ thống điện, nước và khóa cửa/);
    return p;
  },
  async 'Ảnh sang PDF, và báo lỗi tệp lạ'() {
    const p = await trang(b);
    await p.getByRole('group', { name: 'Thành' }).getByRole('button', { name: 'PDF' }).click();
    await p.setInputFiles('input[type=file]', [...[1, 2].map((i) => ({ name: `anh ${i}.jpg`, mimeType: 'image/jpeg', buffer: fs.readFileSync(mau('anh-chup.jpg')) })), { name: 'la.xyz', mimeType: '', buffer: Buffer.from('x') }]);
    await p.getByText('Chỉ nhận Word, PDF, ảnh JPG hoặc PNG.').waitFor();
    const [f] = await tai(p, p.getByRole('button', { name: 'Tải về' }));
    assert.equal(fs.readFileSync(f, 'latin1').match(/\/Type\s*\/Page\b/g).length, 2);
    return p;
  },
  async 'Tệp hỏng thì báo dễ hiểu'() {
    const p = await trang(b);
    await p.setInputFiles('input[type=file]', { name: 'hong.pdf', mimeType: 'application/pdf', buffer: Buffer.from('không phải pdf') });
    await p.getByText('File có thể bị hỏng hoặc không phải PDF').waitFor({ timeout: 20_000 });
    p.loi = p.loi.filter((l) => !/InvalidPDF|LoiCongCu|Invalid PDF/.test(l));
    return p;
  },
  async 'Máy tính bấm scan thì thấy mã QR'() {
    const p = await trang(b);
    await p.getByRole('button', { name: /Scan tài liệu/ }).click();
    await p.getByRole('img', { name: /Mã QR/ }).waitFor();
    await p.locator('#chuyen').screenshot({ path: path.join(ra, 'scan-may-tinh.png') });
    return p;
  },
  async 'Điện thoại: scan nhiều trang thành PDF'() {
    const p = await trang(bDt, dtThoai);
    await chup(p, 'dien-thoai', { fullPage: true });
    await p.getByRole('button', { name: /Scan tài liệu/ }).click();
    await p.getByRole('button', { name: 'Scan thành file PDF' }).click();
    await p.getByText('Viền vàng ôm sát').waitFor({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Chụp trang 1' }).scrollIntoViewIfNeeded();
    await chup(p, 'camera');
    await p.getByRole('button', { name: 'Chụp trang 1' }).click();
    await p.getByRole('button', { name: 'Chụp trang 2' }).click();
    await p.getByText('Đã scan 2 trang').waitFor({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Trang 1', exact: true }).click();
    await p.getByRole('button', { name: 'Chỉnh góc, xoay' }).click();
    await p.getByRole('button', { name: /Góc trên trái/ }).press('ArrowRight');
    await chup(p, 'chinh-goc');
    assert.ok(await p.getByText('Kéo bốn góc vào đúng mép giấy').evaluate((e) => e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().top < 200), 'chưa cuộn tới phần chỉnh góc');
    await p.getByRole('button', { name: 'Dùng khung này' }).click();
    await p.getByText('Đã thay trang 1.').waitFor({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Trang 2', exact: true }).click();
    await p.getByRole('button', { name: 'Scan lại trang này' }).click();
    await p.getByRole('button', { name: 'Scan lại trang 2' }).click();
    await p.getByText('Đã thay trang 2.').waitFor({ timeout: 20_000 });
    await chup(p, 'da-scan', { fullPage: true });
    const [f, ten] = await tai(p, p.getByRole('button', { name: 'Xuất file PDF' }), 'scan.pdf');
    assert.match(ten, /^scan-\d{4}-\d\d-\d\d-\d{4}\.pdf$/);
    assert.equal(fs.readFileSync(f, 'latin1').match(/\/Type\s*\/Page\b/g).length, 2);
    await p.getByRole('button', { name: 'Trang 2', exact: true }).click();
    await p.getByRole('button', { name: 'Xoá trang này' }).click();
    await p.getByText('Đã scan 1 trang').waitFor();
    return p;
  },
  async 'Điện thoại: scan thành Word'() {
    const p = await trang(bDt, dtThoai);
    await p.getByRole('button', { name: /Scan tài liệu/ }).click();
    await p.getByRole('button', { name: 'Scan thành file Word' }).click();
    await p.getByText('Viền vàng ôm sát').waitFor({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Chụp trang 1' }).click();
    await p.getByRole('button', { name: 'Xong, soát chữ' }).click({ timeout: 20_000 });
    await p.locator('#soat').waitFor({ timeout: 60_000 });
    await p.waitForTimeout(700);
    await chup(p, 'soat-dien-thoai');
    const [f] = await tai(p, p.getByRole('button', { name: 'Xuất file Word' }), 'scan.docx');
    assert.match(docWord(f), /Ban Giám đốc/);
    return p;
  },
  async 'Điện thoại không cho camera thì có đường khác'() {
    const p = await trang(b, dtThoai);
    await p.getByRole('button', { name: /Scan tài liệu/ }).click();
    await p.getByRole('button', { name: 'Scan thành file PDF' }).click();
    await p.getByText('Chụp bằng ứng dụng camera').waitFor();
    await p.locator('input[capture]').setInputFiles(mau('anh-chup.jpg'));
    await p.getByText('Đã scan 1 trang').waitFor({ timeout: 20_000 });
    p.loi = p.loi.filter((l) => !/NotFoundError|NotAllowedError/.test(l));
    return p;
  },
  async 'Góp ý'() {
    const p = await trang(b, {}, '/gop-y');
    await p.getByRole('button', { name: 'Gửi góp ý' }).click();
    await p.getByText('Viết nội dung góp ý trước khi gửi.').waitFor();
    await chup(p, 'gop-y');
    await p.getByLabel('Nội dung góp ý').fill('Bảng bị lệch cột');
    await p.getByRole('button', { name: 'Gửi góp ý' }).click();
    await p.getByText('Cảm ơn bạn đã góp ý').waitFor();
    return p;
  },
};

const loc = process.argv[2];
const viec = Object.entries(thu).filter(([t]) => !loc || t.includes(loc));
let hong = 0;
// Chạy hai phép thử một lúc: nhanh hơn mà máy không quá tải.
await Promise.all(
  [0, 1].map(async () => {
    for (let v; (v = viec.shift()); ) {
      const t0 = Date.now();
      try {
        const p = await v[1]();
        assert.deepEqual(p.loi, []);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'trang bị tràn ngang');
        await p.context().close();
        console.log(`✔ ${v[0]} (${Date.now() - t0} ms)`);
      } catch (e) {
        hong++;
        console.log(`✘ ${v[0]}\n${e.stack}`);
      }
    }
  }),
);
await b.close();
await bDt.close();
if (may) process.kill(-may.pid);
process.exit(hong ? 1 : 0);
