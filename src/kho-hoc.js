// Kho nhớ những chữ đã học: phần riêng cất trong trình duyệt của máy này, phần chung lấy từ máy chủ.
import { taoKho } from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';

const TEN = 'phang-chu-da-hoc';

export function moKho() {
  try {
    const k = JSON.parse(localStorage.getItem(TEN));
    if (k?.v === 1 && k.tu) return k;
  } catch {}
  return taoKho();
}
export function catKho(kho) {
  try {
    localStorage.setItem(TEN, JSON.stringify(kho));
  } catch (e) {
    console.warn('Không cất được chữ đã học', e); // chế độ ẩn danh hoặc hết chỗ: vẫn dùng bình thường
  }
}

// ---------- Học chung ----------
// Chỉ gửi đi từng chữ (kèm nhiều nhất một chữ đứng cạnh), xem chonGop trong kho công cụ. Không gửi file, ảnh, tên file.
const [TEN_MA, TEN_GOP] = ['phang-ma-may', 'phang-gop-chu'];
let dangLay;

/** Những chữ nhiều người cùng xác nhận. Mạng chậm hay hỏng thì đọc như thường, không chờ. */
export function layChung() {
  dangLay ??= fetch('/api/hoc', { signal: AbortSignal.timeout(3000) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((k) => (k?.v === 1 && k.tu ? k : ((dangLay = undefined), null)));
  return dangLay;
}
export function coGop() {
  try {
    return localStorage.getItem(TEN_GOP) !== 'khong';
  } catch {
    return false; // không nhớ được lựa chọn của người dùng thì không gửi gì
  }
}
export function datGop(co) {
  try {
    co ? localStorage.removeItem(TEN_GOP) : localStorage.setItem(TEN_GOP, 'khong');
  } catch {}
}
/** Góp những chữ vừa dạy. mau: [khoá, chữ đúng][] từ CC.chonGop. */
export async function gopChu(mau) {
  if (!mau.length || !coGop()) return;
  try {
    // Mã ngẫu nhiên chỉ nằm trên máy này, trộn vào dấu để một người không bị tính hai lần. Mã không gửi đi.
    let ma = localStorage.getItem(TEN_MA);
    if (!ma) localStorage.setItem(TEN_MA, (ma = crypto.randomUUID()));
    const chu = await Promise.all(
      mau.slice(0, 300).map(async ([k, d]) => {
        const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode([ma, k, d].join('|'))));
        return [k, d, [...b.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join('')];
      }),
    );
    await fetch('/api/hoc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chu }), keepalive: true });
  } catch (e) {
    console.warn('Chưa góp được chữ', e);
  }
}
