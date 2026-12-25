// Kho nhớ những chữ đã học, cất ngay trong trình duyệt của máy này.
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
