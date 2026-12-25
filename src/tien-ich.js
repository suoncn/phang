import { layChung, moKho } from './kho-hoc.js';

export const KIEU = { docx: 'word', doc: 'word', pdf: 'pdf', jpg: 'anh', jpeg: 'anh', png: 'anh', webp: 'anh' };
export const duoi = (ten) => (ten.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
export const boDuoi = (ten) => ten.replace(/\.[^.]+$/, '') || 'tai-lieu';
export const kieuTep = (t) => KIEU[duoi(t.name)] || (t.type.startsWith('image/') ? 'anh' : null);
export const coChu = (n) => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB');

export function taiVe(tep, ten) {
  const u = URL.createObjectURL(tep);
  const a = document.createElement('a');
  a.href = u;
  a.download = ten;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60_000);
}

export const tenScan = () => {
  const d = new Date();
  const h = (n) => String(n).padStart(2, '0');
  return `scan-${d.getFullYear()}-${h(d.getMonth() + 1)}-${h(d.getDate())}-${h(d.getHours())}${h(d.getMinutes())}`;
};

/** Người dùng bấm Huỷ, không phải lỗi. */
export const laHuy = (e) => e?.ma === 'huy';

/** Lỗi của công cụ có lời giải thích sẵn; lỗi lạ thì nói chung. */
export function loiDeHieu(e) {
  console.error(e, e?.cause);
  if (e?.name === 'LoiCongCu') return e.message;
  if (/memory|allocation/i.test(e?.message)) return 'Máy không đủ bộ nhớ. Đóng bớt trang khác, hoặc mở trên máy tính.';
  if (/fetch|network|import/i.test(e?.message)) return 'Mạng chập chờn nên chưa tải đủ. Kiểm tra mạng rồi thử lại.';
  return 'Không xử lý được file này. Bạn gửi góp ý kèm tên loại file giúp nhé.';
}

/** Đổi ảnh trang thành dữ liệu cho phần soát chữ. */
export async function docTrangAnh(CC, canvas, tienDo, tinHieu) {
  const kq = await CC.docAnh(canvas, { tienDo, tinHieu, kho: moKho(), chung: await layChung() });
  const anh = URL.createObjectURL(await CC.sangJpeg(canvas, 0.82));
  return { ...kq, anh };
}
