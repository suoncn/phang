import { render } from 'preact';
import { useState } from 'preact/hooks';
import { EMAIL } from './cau-hinh.js';
import { ChanTrang, DauTrang } from './chung.jsx';

const O = 'box-sizing: border-box; width: 100%; border: 2px solid #14241F; border-radius: 6px; background: #FFFFFF; color: #14241F;';

function GopY() {
  const [chu, datChu] = useState('');
  const [mail, datMail] = useState('');
  const [loi, datLoi] = useState('');
  const [dang, datDang] = useState(false);
  const [xong, datXong] = useState(false);

  async function gui(e) {
    e.preventDefault();
    if (!chu.trim()) return datLoi('Viết nội dung góp ý trước khi gửi.');
    datDang(true);
    datLoi('');
    try {
      const r = await fetch('/api/gop-y', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ noiDung: chu, email: mail, website: new FormData(e.target).get('website') }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.loi || '');
      datXong(true);
    } catch (x) {
      datLoi(x.message && !/fetch|network|load failed/i.test(x.message) ? x.message : `Chưa gửi được. Thử lại, hoặc viết thẳng tới ${EMAIL}.`);
    }
    datDang(false);
  }

  return (
    <div class="khung" style="min-height: 100vh; display: flex; flex-direction: column">
      <DauTrang gopY />
      <main style="flex: 1; background: #EDF5F1; padding: 72px 20px 96px">
        <div class="giua" style="display: flex; flex-wrap: wrap; gap: 32px 72px; align-items: flex-start">
          <div style="flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: 16px">
            <h1 style="margin: 0; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: clamp(38px, 5vw, 60px); line-height: 1.1; letter-spacing: -0.02em">Góp ý</h1>
            <p style="margin: 0; max-width: 28em">Chỗ nào khó dùng, file nào chuyển bị lỗi, hay bạn muốn có thêm tính năng gì? Viết vào đây nhé.</p>
          </div>
          <div style="flex: 1.5 1 340px; min-width: 0">
            {xong ? (
              <div role="status" style="background: #FFE14A; padding: 32px 28px; border-radius: 6px; display: flex; flex-direction: column; gap: 14px; align-items: flex-start">
                <h2 style="margin: 0; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 30px; line-height: 1.2">Cảm ơn bạn đã góp ý</h2>
                <p style="margin: 0">{mail.trim() ? 'Góp ý đã được lưu lại. Khi cần, mình sẽ trả lời qua email bạn để lại.' : 'Góp ý đã được lưu lại.'}</p>
                <button type="button" class="nut nut-vien-den nut-vua" style="padding: 0 22px" onClick={() => (datChu(''), datLoi(''), datXong(false))}>
                  Viết góp ý khác
                </button>
              </div>
            ) : (
              <form onSubmit={gui} style="display: flex; flex-direction: column; gap: 22px">
                <div style="display: flex; flex-direction: column; gap: 8px">
                  <label for="noi-dung" style="font-weight: 600; font-size: 20px">
                    Nội dung góp ý
                  </label>
                  <textarea id="noi-dung" rows={7} maxLength={5000} value={chu} onInput={(e) => (datChu(e.currentTarget.value), datLoi(''))} aria-describedby="loi" style={O + 'padding: 14px 16px; line-height: 1.6; resize: vertical'} />
                  <div id="loi" role="alert" style="color: #A32514; font-weight: 500">
                    {loi}
                  </div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 8px">
                  <label for="lien-he" style="font-weight: 600">
                    Email của bạn, nếu muốn được trả lời
                  </label>
                  <input id="lien-he" type="email" autocomplete="email" maxLength={200} value={mail} onInput={(e) => datMail(e.currentTarget.value)} style={O + 'height: 52px; padding: 0 16px'} />
                </div>
                <div aria-hidden="true" style="position: absolute; left: -9999px">
                  <input type="text" name="website" tabIndex={-1} autocomplete="off" />
                </div>
                <button type="submit" class="nut nut-xanh" disabled={dang} style="align-self: flex-start; padding: 0 32px">
                  {dang ? 'Đang gửi' : 'Gửi góp ý'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
      <ChanTrang />
    </div>
  );
}

render(<GopY />, document.getElementById('app'));
