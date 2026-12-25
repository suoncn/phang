// Phần chạy trên Cloudflare. Chỉ nhận góp ý; giấy tờ của người dùng không bao giờ gửi tới đây.
const tra = (trang, than) => Response.json(than, { status: trang, headers: { 'Cache-Control': 'no-store' } });
const TAO_BANG = `CREATE TABLE IF NOT EXISTS gop_y (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  luc TEXT NOT NULL,
  noi_dung TEXT NOT NULL,
  email TEXT,
  thiet_bi TEXT
)`;

export default {
  async fetch(yc, env, ctx) {
    const u = new URL(yc.url);
    if (u.pathname !== '/api/gop-y') return tra(404, { loi: 'Không có đường dẫn này.' });
    if (yc.method !== 'POST') return tra(405, { loi: 'Chỉ nhận POST.' });
    const tu = yc.headers.get('Origin');
    if (tu && tu !== u.origin) return tra(403, { loi: 'Chỉ nhận góp ý từ trang Phẳng.' });
    if (+yc.headers.get('Content-Length') > 40_000) return tra(413, { loi: 'Góp ý dài quá.' });

    let d;
    try {
      d = await yc.json();
    } catch {
      return tra(400, { loi: 'Dữ liệu gửi lên bị lỗi.' });
    }
    // Ô ẩn: người thật không thấy nên để trống, máy gửi rác hay điền vào.
    if (d?.website) return tra(200, { ok: true });
    const noiDung = typeof d?.noiDung === 'string' ? d.noiDung.trim() : '';
    const email = typeof d?.email === 'string' ? d.email.trim() : '';
    if (!noiDung) return tra(400, { loi: 'Viết nội dung góp ý trước khi gửi.' });
    if (noiDung.length > 5000) return tra(400, { loi: 'Góp ý dài quá 5.000 chữ cái, bạn viết ngắn lại nhé.' });
    if (email && (email.length > 200 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email))) return tra(400, { loi: 'Email chưa đúng.' });

    if (env.GIOI_HAN) {
      const { success } = await env.GIOI_HAN.limit({ key: yc.headers.get('CF-Connecting-IP') || 'khong-ro' });
      if (!success) return tra(429, { loi: 'Bạn gửi hơi nhanh. Chờ một phút rồi gửi lại nhé.' });
    }

    const luc = new Date().toISOString();
    const thietBi = (yc.headers.get('User-Agent') || '').slice(0, 300);
    try {
      const ghi = env.DB.prepare('INSERT INTO gop_y (luc, noi_dung, email, thiet_bi) VALUES (?, ?, ?, ?)').bind(luc, noiDung, email || null, thietBi);
      await env.DB.batch([env.DB.prepare(TAO_BANG), ghi]);
    } catch (e) {
      console.error('Không lưu được góp ý', e);
      return tra(500, { loi: 'Chưa gửi được. Bạn thử lại sau ít phút nhé.' });
    }
    if (env.RESEND_API_KEY) ctx.waitUntil(guiMail(env, { luc, noiDung, email, thietBi }));
    return tra(200, { ok: true });
  },
};

/** Báo qua email. Góp ý đã nằm trong D1, nên gửi mail hỏng cũng không mất gì. */
async function guiMail(env, g) {
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_GUI || 'Phẳng <onboarding@resend.dev>',
        to: [env.EMAIL_NHAN],
        reply_to: g.email || undefined,
        subject: 'Góp ý mới cho Phẳng',
        text: `${g.noiDung}\n\n---\nEmail: ${g.email || 'không để lại'}\nLúc: ${g.luc}\nThiết bị: ${g.thietBi}`,
      }),
    });
    if (!r.ok) console.error('Resend từ chối', r.status, await r.text());
  } catch (e) {
    console.error('Không gửi được mail', e);
  }
}
