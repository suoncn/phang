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
fs.copyFileSync(mau('sach-mo.jpg'), path.join(ra, 'camera-sach.mjpeg'));

fs.rmSync(path.join(ra, 'd1'), { recursive: true, force: true }); // máy chủ thử bắt đầu trống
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
const camera = (tep) => mo(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${path.join(ra, tep)}`]);
const bDt = await camera('camera.mjpeg');
const bSach = await camera('camera-sach.mjpeg');

function docWord(tep, tho) {
  const d = fs.readFileSync(tep);
  const cuoi = d.lastIndexOf(Buffer.from('PK\x05\x06'));
  let p = d.readUInt32LE(cuoi + 16);
  for (let i = d.readUInt16LE(cuoi + 10); i--; ) {
    const [kieu, co, n, m, k, o] = [d.readUInt16LE(p + 10), d.readUInt32LE(p + 20), d.readUInt16LE(p + 28), d.readUInt16LE(p + 30), d.readUInt16LE(p + 32), d.readUInt32LE(p + 42)];
    if (d.toString('utf8', p + 46, p + 46 + n) === 'word/document.xml') {
      const s = o + 30 + d.readUInt16LE(o + 26) + d.readUInt16LE(o + 28);
      const x = d.subarray(s, s + co);
      const xml = (kieu ? inflateRawSync(x) : x).toString('utf8');
      return tho ? xml : xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '');
    }
    p += 46 + n + m + k;
  }
}
const soHinh = (tep) => (docWord(tep, true).match(/<w:drawing>/g) || []).length;
/** Mở trang, bắt mọi lỗi và mọi yêu cầu ra ngoài. */
async function trang(trinhDuyet, { hocChung, ...them } = {}, duong = '/') {
  const c = await trinhDuyet.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...them });
  // Mỗi phép thử học riêng, trừ khi thử chính phần học chung; nếu không chúng dạy lẫn nhau.
  if (!hocChung) await c.route('**/api/hoc', (r) => r.fulfill({ json: { v: 1, tu: {} } }));
  const p = await c.newPage();
  p.loi = [];
  p.on('pageerror', (e) => p.loi.push('pageerror: ' + e.message));
  p.on('console', (m) => m.type() === 'error' && !/Parameter not found|Estimating resolution|Image too small to scale|Line cannot be recognized/.test(m.text()) && p.loi.push('console: ' + m.text()));
  c.on('request', (r) => !/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== new URL(trangChu).origin && p.loi.push('ra ngoài: ' + r.url()));
  c.on('request', (r) => r.method() !== 'GET' && !/\/api\/(gop-y|hoc)$/.test(r.url()) && p.loi.push('gửi đi: ' + r.url()));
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

/** Vào phần scan, chọn loại file rồi đợi camera thấy trang giấy. */
async function moScan(p, loai) {
  await p.getByRole('button', { name: /Scan tài liệu/ }).click();
  await p.getByRole('button', { name: `Scan thành file ${loai}` }).click();
  await p.getByText('Đã thấy trang giấy').waitFor({ timeout: 20_000 });
}
const xongPhang = async (p) => {
  await p.waitForTimeout(80);
  await p.waitForFunction(() => !document.body.innerText.includes('Đang làm phẳng'), null, { timeout: 30_000 });
};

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
    await moScan(p, 'PDF');
    assert.equal(await p.getByText(/ứng dụng camera/).count(), 0);
    await chup(p, 'camera');
    // chụp liền tay, máy làm phẳng ở phía sau
    await p.getByRole('button', { name: 'Chụp trang 1' }).click();
    await p.getByRole('button', { name: 'Chụp trang 2' }).click();
    await p.getByRole('button', { name: 'Chụp trang 3' }).click();
    await p.getByRole('button', { name: 'Xem 3 trang đã scan' }).waitFor();
    await chup(p, 'camera-3-trang');
    // cầm ngang: nút chụp vẫn nằm trọn trong màn hình
    await p.setViewportSize({ width: 844, height: 390 });
    await chup(p, 'camera-ngang');
    const o = await p.getByRole('button', { name: 'Chụp trang 4' }).boundingBox();
    assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.width <= 844 && o.y + o.height <= 390);
    await p.setViewportSize(dtThoai.viewport);
    await p.getByRole('button', { name: 'Xem 3 trang đã scan' }).click();
    await p.getByText('Trang 3/3').waitFor();
    await xongPhang(p);
    await chup(p, 'xem-trang');
    // chuyển trang, phóng to, thu lại
    await p.getByRole('button', { name: 'Đến trang 1' }).click();
    await p.getByText('Trang 1/3').waitFor();
    const to = p.getByRole('group', { name: 'Trang 1', exact: true });
    const rong = () => to.locator('img').evaluate((e) => e.getBoundingClientRect().width);
    await p.waitForTimeout(500);
    const r0 = await rong();
    await to.locator('img').click({ position: { x: 60, y: 60 } });
    assert.ok((await rong()) > r0 * 2);
    await chup(p, 'phong-to');
    await to.locator('img').click({ position: { x: 100, y: 100 } });
    assert.equal(await rong(), r0);
    await p.getByRole('button', { name: 'Chỉnh góc', exact: true }).click();
    await p.getByRole('button', { name: /Góc trên trái/ }).press('ArrowRight');
    await chup(p, 'chinh-goc');
    await p.getByRole('button', { name: 'Dùng khung này' }).click();
    await xongPhang(p);
    await p.getByText('Trang 1/3').waitFor();
    // xoay
    const ngang = () => to.locator('img').evaluate((e) => e.naturalWidth > e.naturalHeight);
    assert.equal(await ngang(), false);
    await p.getByRole('button', { name: 'Xoay', exact: true }).click();
    await p.waitForFunction(() => { const e = document.querySelector('.man-to img'); return e.complete && e.naturalWidth > e.naturalHeight; });
    // xoá rồi hoàn tác, rồi xoá thật
    await p.getByRole('button', { name: 'Xoá', exact: true }).click();
    await p.getByText('Trang 1/2').waitFor();
    await p.getByRole('button', { name: 'Hoàn tác' }).click();
    await p.getByText('Trang 1/3').waitFor();
    await p.getByRole('button', { name: 'Xoá', exact: true }).click();
    await p.getByText('Trang 1/2').waitFor();
    // scan lại đúng trang đó, xong quay về xem trang đó
    await p.getByRole('button', { name: 'Scan lại', exact: true }).click();
    await p.getByRole('button', { name: 'Scan lại trang 1' }).click();
    await p.getByText('Trang 1/2').waitFor();
    await xongPhang(p);
    const [goc] = await tai(p, p.getByRole('button', { name: 'Ảnh gốc' }), 'goc.jpg');
    assert.equal(fs.readFileSync(goc).readUInt16BE(0), 0xffd8);
    const [f, ten] = await tai(p, p.getByRole('button', { name: 'Xuất PDF' }), 'scan.pdf');
    assert.match(ten, /^scan-\d{4}-\d\d-\d\d-\d{4}\.pdf$/);
    assert.equal(fs.readFileSync(f, 'latin1').match(/\/Type\s*\/Page\b/g).length, 2);
    await p.getByText('File PDF 2 trang đã tải về máy.').waitFor();
    await chup(p, 'da-xuat');
    // cùng các trang đó, xuất lại thành PDF tìm được chữ
    await p.getByText('PDF tìm và chép được chữ').click();
    const [f2] = await tai(p, p.getByRole('button', { name: 'Xuất PDF' }), 'scan-chu.pdf');
    assert.match(fs.readFileSync(f2, 'latin1'), /ToUnicode/);
    // nút Quay lại của điện thoại: xem lại → chụp → đóng, không rời trang web
    await p.goBack();
    await p.getByRole('button', { name: 'Chụp trang 3' }).waitFor();
    await p.waitForTimeout(100);
    await p.goBack();
    await p.getByText('Đã scan 2 trang').waitFor();
    assert.equal(await p.getByRole('dialog').count(), 0);
    await chup(p, 'dong-scan');
    return p;
  },
  async 'Điện thoại: scan thành Word'() {
    const p = await trang(bDt, dtThoai);
    await moScan(p, 'Word');
    await p.getByRole('button', { name: 'Chụp trang 1' }).click();
    // bấm Xong ngay khi máy còn đang làm phẳng
    await p.getByRole('button', { name: 'Xong', exact: true }).click();
    await p.getByRole('button', { name: 'Soát chữ', exact: true }).click();
    await p.locator('#soat').waitFor({ timeout: 60_000 });
    await p.waitForTimeout(700);
    await chup(p, 'soat-dien-thoai');
    assert.ok(await p.locator('#soat').evaluate((e) => Math.abs(e.getBoundingClientRect().top) < 200), 'chưa cuộn tới phần soát chữ');
    const [f] = await tai(p, p.getByRole('button', { name: 'Xuất file Word' }), 'scan.docx');
    assert.match(docWord(f), /Ban Giám đốc/);
    return p;
  },
  async 'Điện thoại không cho camera thì chỉ cách, thử lại được'() {
    const p = await trang(b, dtThoai);
    await p.getByRole('button', { name: /Scan tài liệu/ }).click();
    await p.getByRole('button', { name: 'Scan thành file PDF' }).click();
    await p.getByRole('button', { name: 'Thử lại' }).click();
    await p.getByRole('alert').waitFor();
    await chup(p, 'khong-camera');
    await p.getByRole('button', { name: 'Đóng' }).click();
    await p.getByRole('dialog').waitFor({ state: 'detached' });
    p.loi = p.loi.filter((l) => !/NotFoundError|NotAllowedError/.test(l));
    return p;
  },
  async 'Sách mở: bỏ trang bên, loại vùng không phải văn bản, hoàn tác, huỷ'() {
    const p = await trang(b);
    await p.setInputFiles('input[type=file]', mau('sach-mo.jpg'));
    const soat = p.locator('#soat');
    await soat.waitFor({ timeout: 60_000 });
    const chu = async () => (await soat.locator('.tu').allTextContents()).join(' ');
    const dau = await chu();
    assert.match(dau, /Chương 22\. Những ngày ở quê/);
    assert.doesNotMatch(dau, /Chương 21/);
    await chup(p, 'soat-sach', { fullPage: true });
    // bỏ một cụm đã chọn
    await soat.getByRole('button', { name: 'Chương', exact: true }).click();
    await soat.getByRole('button', { name: '22.', exact: true }).click();
    await soat.getByRole('button', { name: 'Không phải văn bản (bỏ 2 chữ)' }).click();
    await p.getByText('Đã bỏ 2 chữ không phải văn bản.').waitFor();
    assert.doesNotMatch(await chu(), /Chương 22/);
    await soat.getByRole('button', { name: 'Hoàn tác' }).click();
    assert.equal(await chu(), dau);
    // khoanh phần đầu trang trên ảnh gốc
    await soat.getByRole('button', { name: 'Khoanh vùng', exact: true }).click();
    const o = p.locator('[data-khoanh="0"]');
    await o.scrollIntoViewIfNeeded();
    await o.evaluate((e) => scrollTo({ top: scrollY + e.getBoundingClientRect().top - 40, behavior: 'instant' }));
    const k = await o.boundingBox();
    await p.mouse.move(k.x + 4, k.y + 4);
    await p.mouse.down();
    await p.mouse.move(k.x + k.width * 0.6, k.y + k.height * 0.06, { steps: 4 });
    await chup(p, 'khoanh');
    await p.mouse.move(k.x + k.width * 0.97, k.y + k.height * 0.12, { steps: 4 });
    await p.mouse.up();
    await p.getByRole('button', { name: 'Không phải văn bản, bỏ đi' }).click();
    const sau = await chu();
    assert.doesNotMatch(sau, /Chương 22/);
    assert.match(sau, /Mùa xuân năm/);
    // ảnh con mèo được đóng khung sẵn và nằm trong file Word; bỏ đi, khoanh lại đều được
    const [f] = await tai(p, soat.getByRole('button', { name: 'Tải file Word về' }));
    assert.doesNotMatch(docWord(f), /Chương 22/);
    assert.equal(soHinh(f), 1);
    await soat.getByRole('button', { name: /^Hình 1/ }).click();
    await p.getByRole('button', { name: 'Bỏ hình này' }).click();
    assert.equal(soHinh((await tai(p, soat.getByRole('button', { name: 'Tải file Word về' })))[0]), 0);
    await soat.getByRole('button', { name: 'Khoanh vùng', exact: true }).click();
    await o.evaluate((e) => scrollTo({ top: scrollY + e.getBoundingClientRect().top - 40, behavior: 'instant' }));
    const k2 = await o.boundingBox();
    await p.mouse.move(k2.x + k2.width * 0.14, k2.y + k2.height * 0.27);
    await p.mouse.down();
    await p.mouse.move(k2.x + k2.width * 0.8, k2.y + k2.height * 0.55, { steps: 5 });
    await p.mouse.up();
    await chup(p, 'vung-la-hinh');
    await p.getByRole('button', { name: 'Hình, ghép vào Word' }).click();
    await p.getByText('Đã thêm hình.').waitFor();
    assert.equal(soHinh((await tai(p, soat.getByRole('button', { name: 'Tải file Word về' })))[0]), 1);
    await soat.getByRole('button', { name: 'Huỷ' }).click();
    await soat.getByRole('button', { name: 'Bỏ, không lưu' }).click();
    await soat.waitFor({ state: 'detached' });
    return p;
  },
  async 'Điện thoại: quay lại scan thêm giữa lúc soát, chữ đã sửa còn nguyên'() {
    const p = await trang(bDt, dtThoai);
    await moScan(p, 'Word');
    await p.getByRole('button', { name: 'Chụp trang 1' }).click();
    await p.getByRole('button', { name: 'Xong', exact: true }).click();
    // huỷ giữa lúc đọc chữ
    await p.getByRole('button', { name: 'Soát chữ', exact: true }).click();
    await p.getByText(/Đang đọc chữ/).waitFor({ timeout: 20_000 });
    await chup(p, 'dang-doc');
    await p.getByRole('button', { name: 'Huỷ', exact: true }).click();
    await p.getByText('Đã huỷ. Các trang vẫn còn').waitFor();
    await p.getByRole('button', { name: 'Soát chữ', exact: true }).click();
    const soat = p.locator('#soat');
    await soat.waitFor({ timeout: 60_000 });
    await soat.getByRole('button', { name: 'BÁO', exact: true }).click();
    await p.getByLabel('Sửa “BÁO” thành:').fill('CÁO');
    await p.getByRole('button', { name: 'Lưu', exact: true }).click();
    await soat.getByRole('button', { name: 'Quay lại scan' }).click();
    await soat.waitFor({ state: 'detached' });
    await p.getByText('Trang 1/1').waitFor();
    await p.getByRole('button', { name: 'Chụp tiếp' }).click();
    await p.getByRole('button', { name: 'Chụp trang 2' }).click({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Xong', exact: true }).click();
    await p.getByText('Trang 2/2').waitFor();
    await p.getByRole('button', { name: 'Soát chữ', exact: true }).click();
    await soat.waitFor({ timeout: 60_000 });
    await soat.getByText('Bản gốc, trang 2').waitFor();
    const [f] = await tai(p, p.getByRole('button', { name: 'Xuất file Word' }), 'scan-2-trang.docx');
    const chu = docWord(f);
    assert.match(chu, /THÔNG CÁO/);
    assert.match(chu, /THÔNG BÁO/);
    // đổi sang phần chuyển file rồi quay lại, các trang vẫn còn
    await p.getByRole('button', { name: /Chuyển định dạng tài liệu/ }).click();
    await p.getByRole('button', { name: /Scan tài liệu/ }).click();
    await p.getByText('Đang soát chữ 2 trang').waitFor();
    return p;
  },
  async 'Điện thoại: camera chỉ khoanh một trang sách, xoá ngón tay, hiện lại được, scan lại từ đầu'() {
    const p = await trang(bSach, dtThoai);
    await moScan(p, 'PDF');
    const diem = (await p.locator('.man-vien polygon').getAttribute('points')).split(' ').map((d) => +d.split(',')[0] / 1500);
    assert.ok(Math.min(...diem) > 0.2, `viền ôm cả trang bên: ${diem}`);
    await chup(p, 'camera-sach');
    await p.getByRole('button', { name: 'Chụp trang 1' }).click();
    await p.getByRole('button', { name: 'Xong', exact: true }).click();
    await xongPhang(p);
    await chup(p, 'trang-sach');
    await p.getByRole('button', { name: 'Hiện vật che' }).click();
    await p.getByRole('button', { name: 'Xoá vật che' }).click({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Hiện vật che' }).waitFor({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Chụp tiếp' }).click();
    await p.getByRole('button', { name: 'Đóng' }).click();
    await p.getByRole('button', { name: 'Scan lại từ đầu' }).click();
    await p.getByRole('button', { name: 'Xoá cả 1 trang' }).click();
    await p.getByText('Chọn loại file, camera sẽ tự mở').waitFor();
    return p;
  },
  async 'Tự học: chữ đã soát nhiều lần thì không hỏi lại, quên được'() {
    const p = await trang(b);
    const soat = p.locator('#soat');
    const nhom = p.getByRole('group', { name: 'Từ đúng là' });
    const con = [];
    let tuDung;
    for (let lan = 0; lan < 4; lan++) {
      await p.setInputFiles('input[type=file]', mau('anh-chup.jpg'));
      await soat.waitFor({ timeout: 60_000 });
      const vang = await soat.locator('.tu[aria-label$="chưa chắc"]').allTextContents();
      con.push(vang.length);
      if (lan === 3) break;
      let n = 0;
      while (await nhom.count()) {
        // chữ đầu tiên máy hỏi: "thế" -> "thể" trong "Toàn thể cán bộ"
        await nhom.getByRole('button').first().click();
        assert.ok(++n < 80);
      }
      assert.match((await soat.locator('.tu').allTextContents()).join(' '), /Toàn thể cán bộ/);
      await tai(p, soat.getByRole('button', { name: 'Tải file Word về' }));
      await p.getByText(/Máy vừa học thêm từ \d+ chữ/).waitFor();
      tuDung = await soat.locator('.tu').allTextContents();
      await soat.getByRole('button', { name: 'Huỷ' }).click();
      await soat.getByRole('button', { name: 'Bỏ, không lưu' }).click();
      await soat.waitFor({ state: 'detached' });
    }
    console.log('   số chỗ phải hỏi qua bốn lần:', con.join(', '));
    // Có ngữ cảnh thì 2 lần là xong, chữ đứng một mình thì 3 lần.
    assert.ok(con[0] >= 3 && con[2] < con[0] / 2 && con[3] === 0, `còn hỏi: ${con} ${await soat.locator('.tu[aria-label$="chưa chắc"]').allTextContents()}`);
    assert.deepEqual(await soat.locator('.tu').allTextContents(), tuDung);
    await p.getByText(/Máy đã học \d+ chữ/).click();
    await chup(p, 'da-hoc', { fullPage: true });
    await p.getByRole('button', { name: 'Quên hết' }).click();
    await p.getByRole('button', { name: /Quên cả/ }).click();
    await p.getByText('Máy sẽ nhớ những chữ bạn soát').waitFor();
    return p;
  },
  async 'Bóng đổ lên lề trái không làm mất chữ đầu dòng'() {
    const p = await trang(b);
    await p.setInputFiles('input[type=file]', mau('bong-trai.jpg'));
    await p.locator('#soat').waitFor({ timeout: 60_000 });
    const chu = (await p.locator('#soat .tu').allTextContents()).join(' ');
    for (const d of ['Chương 35', 'Nhiệm vụ của học sinh', 'Trong thư viện nhỏ', 'Người quản lý kiểm tra']) assert.ok(chu.includes(d), `mất chữ: ${d}`);
    return p;
  },
  async 'Học chung: người mới được hưởng, máy chủ chỉ giữ từng chữ, tắt được'() {
    const lay = () => fetch(trangChu + '/api/hoc').then((r) => r.json());
    const gui = (chu, dau = { Origin: trangChu }) => fetch(trangChu + '/api/hoc', { method: 'POST', headers: { 'Content-Type': 'application/json', ...dau }, body: JSON.stringify({ chu }) });
    const h = (n) => n.toString(16).padStart(32, '0');
    let p;
    let vang0;
    const goi = [];
    for (let nguoi = 0; nguoi < 2; nguoi++) {
      await p?.context().close();
      p = await trang(b, { hocChung: true });
      p.on('request', (r) => r.method() === 'POST' && goi.push(r.postData()));
      await p.setInputFiles('input[type=file]', mau('anh-chup.jpg'));
      const soat = p.locator('#soat');
      await soat.waitFor({ timeout: 60_000 });
      vang0 ??= await soat.locator('.tu[aria-label$="chưa chắc"]').count();
      const nhom = p.getByRole('group', { name: 'Từ đúng là' });
      for (let n = 0; (await nhom.count()) && n < 80; n++) await nhom.getByRole('button').first().click();
      const xong = p.waitForResponse((r) => r.url().endsWith('/api/hoc') && r.request().method() === 'POST');
      await tai(p, soat.getByRole('button', { name: 'Tải file Word về' }));
      assert.equal((await xong).status(), 200);
      // tải lại lần nữa thì không góp thêm
      await tai(p, soat.getByRole('button', { name: 'Tải file Word về' }));
      if (!nguoi) assert.deepEqual((await lay()).tu, {}, 'mới một người thì chưa ai khác thấy');
      assert.deepEqual(p.loi, []);
    }
    assert.equal(goi.length, 2);
    for (const g of goi) {
      const d = JSON.parse(g);
      assert.deepEqual(Object.keys(d), ['chu']);
      for (const [k, dung, dau] of d.chu) assert.match([k, dung, dau].join('|'), /^[=<>][^\s\p{Lu}]+( [^\s\p{Lu}]+)?\|\p{Ll}+\|[0-9a-f]{32}$/u);
      assert.doesNotMatch(g, /Hãng|Hằng|Nghĩa|Dương|anh-chup|125|12\.500/);
    }
    const hai = (await lay()).tu;
    assert.ok(Object.keys(hai).length > 0);
    assert.ok(Object.values(hai).every((m) => Object.values(m).every((n) => n === 2)));
    console.log('   mẩu hai người cùng dạy:', JSON.stringify(hai));

    // người thứ ba cùng ý, rồi một người hoàn toàn mới mở cùng loại giấy tờ
    await gui(Object.entries(hai).flatMap(([k, m]) => Object.keys(m).map((d, i) => [k, d, h(100 + k.length * 10 + i)])));
    const moi = await trang(b, { hocChung: true });
    await moi.setInputFiles('input[type=file]', mau('anh-chup.jpg'));
    await moi.locator('#soat').waitFor({ timeout: 60_000 });
    const vang = await moi.locator('#soat .tu[aria-label$="chưa chắc"]').count();
    console.log(`   chỗ phải hỏi: người đầu ${vang0}, người mới ${vang}`);
    assert.ok(vang < vang0);
    await moi.getByText(/Máy đang dùng \d+ điều học từ mọi người/).waitFor();
    assert.deepEqual(moi.loi, []);
    await moi.context().close();

    // gửi bậy: sai nơi gửi, sai dạng, gửi trùng
    assert.equal((await gui([['=cbộ', 'bộ', h(1)]], { Origin: 'https://la.example' })).status, 403);
    assert.equal((await gui('x')).status, 400);
    await gui([['=cbộ', 'bộ', h(2)], ['<gửi ông', 'Nguyễn Văn A', h(3)], ['cả một câu dài', 'x', h(4)], ['=nxà', 'nhà', h(5)], ['=nxà', 'nhà', h(6)], ['=nxà', 'nhà', h(6)]]);
    await gui([['=cbộ', 'bộ', h(2)]]);
    const sau = (await lay()).tu;
    assert.equal(sau['=nxà'].nhà, 2);
    assert.equal(sau['=cbộ'], undefined);

    // tắt góp thì không gửi gì
    await p.getByLabel(/Góp chữ bạn soát/).uncheck();
    await chup(p, 'gop-chu', { fullPage: true });
    await p.reload();
    await p.setInputFiles('input[type=file]', mau('anh-chup.jpg'));
    await p.locator('#soat').waitFor({ timeout: 60_000 });
    assert.equal(await p.getByLabel(/Góp chữ bạn soát/).isChecked(), false);
    await tai(p, p.locator('#soat').getByRole('button', { name: 'Tải file Word về' }));
    assert.equal(goi.length, 2);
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

// Ảnh sách thật chỉ có trên máy người làm (không đưa lên kho vì là sách của người khác). Có thì thử thêm.
const rieng = (t) => path.join(goc, 'test/rieng', t);
if (fs.existsSync(rieng('trang-189.png')))
  thu['Sách thật: trang 189 nghiêng và trang 175 có hai hình vẽ'] = async () => {
    const p = await trang(b);
    await p.setInputFiles('input[type=file]', [rieng('trang-189.png'), rieng('trang-175.png')]);
    const soat = p.locator('#soat');
    await soat.waitFor({ timeout: 90_000 });
    await chup(p, 'sach-that', { fullPage: true });
    assert.equal(await soat.getByRole('button', { name: /^Hình \d/ }).count(), 2);
    const [f] = await tai(p, soat.getByRole('button', { name: 'Tải file Word về' }), 'sach-that.docx');
    const chu = docWord(f);
    assert.equal(soHinh(f), 2);
    for (const c of ['Người đức độ cao', 'đi đến chỗ bóc lột đồng loại', 'chung thủy, tráo trở khôn lường', 'rệt như Mũi sư tử']) assert.ok(chu.includes(c), `thiếu: ${c}`);
    for (const c of ['Tống Mỹ Linh', 'LƯỠNG QUYỀN']) assert.ok(!chu.includes(c), `lọt trang bên: ${c}`);
    return p;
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
await bSach.close();
if (may) process.kill(-may.pid);
process.exit(hong ? 1 : 0);
