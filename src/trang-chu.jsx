import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ChanTrang, DauTrang } from './chung.jsx';
import { Chuyen } from './chuyen.jsx';
import { ScanDienThoai, ScanMayTinh } from './scan.jsx';
import { SoatChu } from './soat-chu.jsx';

const DO_DT = matchMedia('(max-width: 699px), (pointer: coarse)');
function useDienThoai() {
  const [dt, dat] = useState(DO_DT.matches);
  useEffect(() => {
    const doi = () => dat(DO_DT.matches);
    DO_DT.addEventListener('change', doi);
    return () => DO_DT.removeEventListener('change', doi);
  }, []);
  return dt;
}

let so = 0;
function TrangChu() {
  const [viec, datViec] = useState(location.hash === '#scan' ? 'scan' : 'chuyen');
  const [soat, datSoat] = useState({ chuyen: [], scan: [] });
  const dt = useDienThoai();
  const laScan = viec === 'scan';
  // Đã mở phần scan thì giữ lại khi đổi qua lại, để không mất các trang vừa chụp.
  const [daScan, datDaScan] = useState(laScan);
  useEffect(() => void (laScan && datDaScan(true)), [laScan]);

  useEffect(() => {
    if (location.hash === '#scan') document.getElementById('chuyen').scrollIntoView();
  }, []);

  const boSoat = (noi) => (id) => {
    const tl = soat[noi].find((d) => d.id === id);
    if (!tl) return;
    if (tl.veScan) tl.veScan(tl.trang);
    else tl.trang.forEach((t) => URL.revokeObjectURL(t.anh));
    datSoat((s) => ({ ...s, [noi]: s[noi].filter((d) => d.id !== id) }));
    setTimeout(() => document.getElementById(noi === 'scan' ? 'scan' : 'chuyen')?.scrollIntoView(), 60);
  };
  const themSoat = (noi) => (tl, daXuat) => {
    const id = ++so;
    datSoat((s) => {
      // Chỉ giữ vài tài liệu gần nhất, để ảnh gốc không chiếm hết bộ nhớ.
      const giu = noi === 'scan' ? [] : s[noi].slice(-4);
      if (noi !== 'scan') s[noi].filter((x) => !giu.includes(x)).forEach((x) => x.trang.forEach((t) => URL.revokeObjectURL(t.anh)));
      return { ...s, [noi]: [...giu, { ...tl, id, daXuat }] };
    });
    if (noi === 'scan') setTimeout(() => document.getElementById('soat')?.scrollIntoView(), 60);
  };
  const sua = (noi) => (id, trang, xong) => {
    if (xong) soat[noi].find((d) => d.id === id)?.daXuat?.();
    else datSoat((s) => ({ ...s, [noi]: s[noi].map((d) => (d.id === id ? { ...d, trang } : d)) }));
  };
  const canSoat = laScan ? (dt ? soat.scan : []) : soat.chuyen;
  const nutViec = 'min-height: 112px; padding: 18px 24px; text-align: left; border: 2px solid #14241F; border-radius: 6px; color: #14241F; background: ';
  const tenViec = "display: block; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 28px; line-height: 1.25; text-wrap: balance";

  return (
    <div class="khung">
      <DauTrang />
      <main>
        <section style="background-color: #0E5A47; background-image: linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px); background-size: 40px 40px; color: #FFFFFF; overflow: hidden">
          <div class="giua" style="padding: 48px 20px 72px; display: flex; flex-wrap: wrap; align-items: center; gap: 40px 56px">
            <div style="flex: 1 1 340px; min-width: 0; display: flex; flex-direction: column; gap: 24px">
              <h1 style="margin: 0; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: clamp(30px, 9.6vw, 60px); line-height: 1.12; letter-spacing: -0.02em">Chuyển định dạng &amp; scan tài liệu</h1>
              <p style="margin: 0; font-size: 19px; max-width: 30em; color: #E3F0EA">Scan giấy tờ bằng điện thoại, chuyển Word sang PDF và ngược lại. Mở link là dùng, không phải cài ứng dụng.</p>
              <div style="display: flex; flex-wrap: wrap; gap: 14px">
                <a href="#chuyen" onClick={() => datViec('chuyen')} style="background: #FFE14A; color: #14241F; font-weight: 600; padding: 14px 26px; border-radius: 6px; text-decoration: none">
                  Chọn file để chuyển
                </a>
                <a href="#chuyen" onClick={() => datViec('scan')} style="color: #FFFFFF; font-weight: 600; padding: 12px 24px; border: 2px solid #FFFFFF; border-radius: 6px; text-decoration: none">
                  Scan tài liệu
                </a>
              </div>
            </div>
            <ToGiay />
          </div>
        </section>

        <section id="chuyen" style="padding: 88px 20px">
          <div class="giua" style="display: flex; flex-direction: column; gap: 32px">
            <h2 class="to">Bạn cần làm gì?</h2>
            <div role="group" aria-label="Việc cần làm" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(290px, 100%), 1fr)); gap: 16px">
              <button type="button" onClick={() => datViec('chuyen')} aria-pressed={!laScan} style={nutViec + (laScan ? '#FFFFFF' : '#FFE14A')}>
                <span style={tenViec}>Chuyển định dạng tài liệu</span>
                <span style="display: block; margin-top: 4px; font-size: 16px">Từ PDF, Word hoặc ảnh</span>
              </button>
              <button type="button" onClick={() => datViec('scan')} aria-pressed={laScan} style={nutViec + (laScan ? '#FFE14A' : '#FFFFFF')}>
                <span style={tenViec}>Scan tài liệu</span>
                <span style="display: block; margin-top: 4px; font-size: 16px">{dt ? 'Dùng camera, mỗi lần chụp là một trang' : 'Thực hiện trên điện thoại'}</span>
              </button>
            </div>
            {/* Ẩn chứ không gỡ, để đổi qua lại không mất file đang làm. */}
            <div hidden={laScan} style={laScan ? '' : 'display: flex; flex-direction: column; gap: 32px'}>
              <Chuyen themSoat={themSoat('chuyen')} />
            </div>
            {laScan && !dt && <ScanMayTinh />}
            {dt && (laScan || daScan) && (
              <div id="scan" hidden={!laScan}>
                <ScanDienThoai themSoat={themSoat('scan')} dangSoat={soat.scan.length > 0} veScan={() => boSoat('scan')(soat.scan[0].id)} />
              </div>
            )}
          </div>
        </section>

        {canSoat.length > 0 && <SoatChu key={viec} ds={canSoat} sua={sua(viec)} bo={boSoat(viec)} laScan={laScan} nutXuat={laScan ? 'Xuất file Word' : 'Tải file Word về'} />}

        <section style="padding: 88px 20px">
          <div class="giua" style="display: flex; flex-wrap: wrap; gap: 32px 72px">
            <h2 class="to" style="flex: 1 1 300px">
              Giấy tờ nào cho kết quả tốt?
            </h2>
            <dl style="flex: 2 1 340px; min-width: 0; margin: 0; display: flex; flex-direction: column; border-top: 2px solid #14241F">
              {[
                ['Tốt nhất', 'Chữ in rõ, chụp thẳng, đủ sáng. File Word và PDF có sẵn chữ.'],
                ['Cần soát kỹ', 'Bảng nhiều cột, con dấu đè lên chữ, ảnh mờ hoặc bị bóng.'],
                ['Nên giữ dạng PDF', 'Chữ viết tay. Scan thành PDF vẫn rõ, còn chuyển sang Word sẽ sai nhiều.'],
              ].map(([a, b]) => (
                <div key={a} style="padding: 20px 0; border-bottom: 1px solid #B9C9C2">
                  <dt style="font-weight: 600; font-size: 20px">{a}</dt>
                  <dd style="margin: 4px 0 0; color: #3B4F47">{b}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="rieng-tu" style="background: #FFE14A; padding: 80px 20px">
          <div class="giua" style="display: flex; flex-direction: column; gap: 18px">
            <h2 class="to">Giấy tờ của bạn không nằm lại đây</h2>
            <p style="margin: 0; max-width: 36em">Scan, chuyển Word, PDF và đọc chữ trong ảnh đều diễn ra ngay trên máy của bạn. File không gửi lên máy chủ nào, đóng trang là hết. </p>
            <p style="margin: 0; max-width: 36em">Riêng khi soát chữ, máy nhớ những chữ bạn đã sửa và góp chúng lại để đọc đúng hơn cho mọi người. Máy chủ chỉ giữ từng chữ hoặc cụm hai chữ, không giữ ai gửi hay từ giấy tờ nào. Bạn tắt được ở cuối phần soát chữ.</p>
          </div>
        </section>
      </main>
      <ChanTrang />
    </div>
  );
}

function ToGiay() {
  const cham = (v) => <div style={`position: absolute; ${v}; width: 20px; height: 20px; border-radius: 50%; background: #FFE14A`} />;
  return (
    <div style="flex: 1 1 340px; min-width: 0; display: flex; flex-direction: column; gap: 20px">
      <div style="position: relative; height: 470px">
        <div role="img" aria-label="Tờ giấy chụp nghiêng, bốn mép đã được nhận ra" style="position: absolute; left: 50%; top: 24px; width: 320px; height: 420px; margin-left: -160px; box-sizing: border-box; padding: 26px 22px; background: #DEDACB; color: #1B1B1B; font-family: Tinos, serif; font-size: 14.5px; line-height: 1.5; transform: rotate(-8deg) skew(-4deg, 2deg) scale(.9); box-shadow: 0 18px 30px rgba(4,34,26,.35)">
          <div style="text-align: center; font-weight: 700; font-size: 10.5px; white-space: nowrap">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div style="text-align: center; font-weight: 700; font-size: 12px">Độc lập - Tự do - Hạnh phúc</div>
          <div style="text-align: center; font-weight: 700; font-size: 16px; line-height: 1.3; margin: 22px 0 16px">
            GIẤY ĐỀ NGHỊ
            <br />
            MƯỢN PHÒNG HỌP
          </div>
          <div>Kính gửi: Phòng Hành chính</div>
          <div style="margin-top: 8px">Nhóm chúng tôi đề nghị được mượn phòng họp tầng 2 vào chiều thứ Sáu để tổng kết công việc cuối năm.</div>
          <div style="margin-top: 8px">Chúng tôi cam kết giữ vệ sinh và trả phòng đúng giờ.</div>
          <div style="margin: 18px 12px 0 0; text-align: right; font-weight: 700">Người đề nghị</div>
          <div style="position: absolute; inset: 0; border: 3px solid #FFE14A" />
          {cham('left: -10px; top: -10px')}
          {cham('right: -10px; top: -10px')}
          {cham('left: -10px; bottom: -10px')}
          {cham('right: -10px; bottom: -10px')}
        </div>
      </div>
    </div>
  );
}

render(<TrangChu />, document.getElementById('app'));
