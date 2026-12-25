// Học chung. Chỉ giữ từng mẩu "máy đọc thế này, chữ đúng là thế kia" cùng số người xác nhận.
// Mỗi mẩu là một chữ, kèm nhiều nhất một chữ đứng cạnh. Không giữ ai gửi, gửi lúc nào, từ tài liệu nào.
import { mauHopLe } from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu/hoc-chu';
import { tra } from './tra.js';

const TOI_DA_GUI = 300; // số mẩu một lần
const TOI_DA_TRA = 5000; // số mẩu gửi về cho mỗi máy, nhiều người xác nhận thì ưu tiên
const TIN = 2; // từ hai người trở lên mới cho người khác thấy

const TAO = [
  'CREATE TABLE IF NOT EXISTS chu_chung (khoa TEXT NOT NULL, dung TEXT NOT NULL, so INTEGER NOT NULL, PRIMARY KEY (khoa, dung)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS chu_chung_so ON chu_chung (so)',
  // Dấu đã tính: để một người dạy lại cùng một chữ thì không tính thêm. Từ dấu này không suy ngược ra người hay chữ.
  'CREATE TABLE IF NOT EXISTS da_tinh (dau TEXT PRIMARY KEY) WITHOUT ROWID',
];

export async function hoc(yc, env, _, u) {
  try {
    if (yc.method === 'GET') return await lay(env);
    if (yc.method === 'POST') return await nhan(yc, env, u);
  } catch (e) {
    console.error('Phần học chung bị lỗi', e);
    return tra(500, { loi: 'Máy chủ đang bận.' });
  }
  return tra(405, { loi: 'Chỉ nhận GET và POST.' });
}

async function lay(env) {
  let ds = [];
  try {
    ds = (await env.DB.prepare('SELECT khoa, dung, so FROM chu_chung WHERE so >= ? ORDER BY so DESC LIMIT ?').bind(TIN, TOI_DA_TRA).all()).results;
  } catch (e) {
    if (!/no such table/.test(e.message)) throw e; // chưa ai góp chữ nào
  }
  const tu = {};
  for (const { khoa, dung, so } of ds) (tu[khoa] ??= {})[dung] = so;
  return tra(200, { v: 1, tu }, { 'Cache-Control': 'public, max-age=3600' });
}

async function nhan(yc, env, u) {
  if (yc.headers.get('Origin') !== u.origin) return tra(403, { loi: 'Chỉ nhận từ trang Phẳng.' });
  if (!(+yc.headers.get('Content-Length') <= 40_000)) return tra(413, { loi: 'Gửi nhiều quá.' });
  if (env.GIOI_HAN) {
    const { success } = await env.GIOI_HAN.limit({ key: 'hoc:' + (yc.headers.get('CF-Connecting-IP') || 'khong-ro') });
    if (!success) return tra(429, { loi: 'Gửi hơi nhanh.' });
  }
  const d = await yc.json().catch(() => null);
  if (!Array.isArray(d?.chu) || d.chu.length > TOI_DA_GUI) return tra(400, { loi: 'Dữ liệu gửi lên bị lỗi.' });
  // Mẩu nào không đúng dạng "một chữ, kèm một chữ cạnh" thì bỏ, không lưu.
  const mau = new Map();
  for (const m of d.chu) if (Array.isArray(m) && mauHopLe(m[0], m[1]) && /^[0-9a-f]{32}$/.test(m[2])) mau.set(m[2], [m[0], m[1]]);
  if (!mau.size) return tra(200, { ok: true });

  const them = env.DB.prepare('INSERT OR IGNORE INTO da_tinh SELECT value FROM json_each(?) RETURNING dau').bind(JSON.stringify([...mau.keys()]));
  const kq = await env.DB.batch([...TAO.map((t) => env.DB.prepare(t)), them]);
  const moi = kq.at(-1).results.map((r) => mau.get(r.dau));
  if (moi.length)
    await env.DB.prepare("INSERT INTO chu_chung SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), 1 FROM json_each(?) WHERE true ON CONFLICT DO UPDATE SET so = so + 1")
      .bind(JSON.stringify(moi))
      .run();
  return tra(200, { ok: true });
}
