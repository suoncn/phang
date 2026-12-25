import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useEffect, useRef, useState } from 'preact/hooks';
import { renderSVG } from 'uqr';
import { ChinhGoc } from './chinh-goc.jsx';
import { docTrangAnh, loiDeHieu, taiVe, tenScan } from './tien-ich.js';

export function ScanMayTinh() {
  const dc = location.origin;
  return (
    <div role="status" style="background: #EDF5F1; border: 2px solid #0E5A47; border-radius: 6px; padding: 36px 32px; display: flex; flex-wrap: wrap; align-items: center; gap: 28px 40px">
      <svg aria-hidden="true" width="92" height="156" viewBox="0 0 92 156" fill="none" stroke="#0E5A47" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="flex: none">
        <rect x="3" y="3" width="86" height="150" rx="12" fill="#FFFFFF" />
        <path d="M38 14h16" />
        <path d="M28 48l38-5 5 58-38 5z" fill="#FFE14A" />
        <path d="M37 60l22-3M38 72l22-3M39 84l14-2" />
        <circle cx="46" cy="132" r="8" />
      </svg>
      <div style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 10px">
        <h3 style="margin: 0; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 30px; line-height: 1.2; text-wrap: balance">Mở trang này trên điện thoại để scan</h3>
        <p style="margin: 0; max-width: 34em">Scan cần camera của điện thoại. Dùng điện thoại quét mã bên cạnh, hoặc mở trình duyệt và nhập địa chỉ:</p>
        <p style="margin: 0; font-weight: 600; font-size: 20px; overflow-wrap: anywhere">{location.host}</p>
      </div>
      <div role="img" aria-label={`Mã QR mở ${location.host}`} style="flex: none; width: 168px; height: 168px; box-sizing: border-box; padding: 4px; border: 2px solid #14241F; background: #FFFFFF" dangerouslySetInnerHTML={{ __html: renderSVG(dc + '/#scan', { border: 1 }) }} />
    </div>
  );
}

const LOI_CAMERA = {
  NotAllowedError: 'Trình duyệt chưa được phép dùng camera. Mở cài đặt của trình duyệt, cho phép camera cho trang này rồi tải lại trang.',
  NotFoundError: 'Máy này không có camera.',
  NotReadableError: 'Camera đang được ứng dụng khác dùng. Đóng ứng dụng đó rồi thử lại.',
};

/** Mở camera sau, vẽ viền giấy theo thời gian thực. */
function MayAnh({ nhan, chup, ban }) {
  const video = useRef();
  const vien = useRef();
  const dem = useRef();
  const [loi, datLoi] = useState('');
  const [san, datSan] = useState(false);
  const [thay, datThay] = useState(false);
  const tam = useRef(false);
  tam.current = ban;

  useEffect(() => {
    let song = true;
    let dong = null;
    let hen;
    const tatCamera = () => (dong?.getTracks().forEach((t) => t.stop()), (dong = null));
    async function mo() {
      if (dong || !song) return;
      if (!navigator.mediaDevices?.getUserMedia) return datLoi('Trình duyệt này không mở được camera. Mở trang bằng Chrome hoặc Safari, đừng mở trong Zalo hay Facebook.');
      try {
        const d = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
        if (!song || document.hidden) return d.getTracks().forEach((t) => t.stop());
        dong = d;
        video.current.srcObject = d;
        await video.current.play().catch(() => {});
        datLoi('');
        datSan(true);
      } catch (e) {
        console.error(e);
        if (song) datLoi(LOI_CAMERA[e.name] || 'Không mở được camera.');
      }
    }
    // Chuyển sang ứng dụng khác thì trả camera, quay lại thì mở tiếp.
    const doi = () => (document.hidden ? (tatCamera(), datSan(false)) : mo());
    document.addEventListener('visibilitychange', doi);
    mo();

    let cu = null;
    let hut = 0;
    dem.current = document.createElement('canvas');
    (function lap() {
      if (!song) return;
      const v = video.current;
      if (dong && v?.videoWidth && !tam.current) {
        const m = CC.timMepTuNguon(v, dem.current);
        if (m && m.diem > 0.55) {
          hut = 0;
          const gan = cu && m.goc.every((p, i) => Math.hypot(p.x - cu[i].x, p.y - cu[i].y) < 0.12);
          cu = gan ? m.goc.map((p, i) => ({ x: cu[i].x * 0.5 + p.x * 0.5, y: cu[i].y * 0.5 + p.y * 0.5 })) : m.goc;
        } else if (++hut > 4) cu = null;
        vien.current?.setAttribute('viewBox', `0 0 ${v.videoWidth} ${v.videoHeight}`);
        vien.current?.firstElementChild?.setAttribute('points', cu ? cu.map((p) => `${p.x * v.videoWidth},${p.y * v.videoHeight}`).join(' ') : '');
        datThay(!!cu);
      }
      hen = setTimeout(lap, 110);
    })();
    return () => {
      song = false;
      clearTimeout(hen);
      document.removeEventListener('visibilitychange', doi);
      tatCamera();
    };
  }, []);

  const bam = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0);
    chup(c);
  };
  const tuAnh = async (e) => {
    const f = e.currentTarget.files[0];
    e.currentTarget.value = '';
    if (!f) return;
    try {
      chup(await CC.moAnh(f, 4200));
    } catch (x) {
      datLoi(loiDeHieu(x));
    }
  };

  return (
    <>
      {loi ? (
        <div role="alert" style="max-width: 26em; font-weight: 500">
          {loi}
        </div>
      ) : (
        <div style="position: relative; width: 100%; min-height: 200px; display: grid; place-items: center">
          <div style="position: relative; max-width: 100%">
            <video ref={video} playsInline muted autoplay aria-label="Hình từ camera" style="display: block; max-width: 100%; max-height: 62vh; border-radius: 4px" />
            <svg ref={vien} aria-hidden="true" preserveAspectRatio="none" style="position: absolute; inset: 0; width: 100%; height: 100%">
              <polygon points="" fill="rgba(255,225,74,.16)" stroke="#FFE14A" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
            </svg>
          </div>
        </div>
      )}
      {!loi && <div style="color: #DCE8E2; font-size: 15px">{!san ? 'Đang mở camera' : thay ? 'Viền vàng ôm sát tờ giấy thì bấm chụp.' : 'Đưa cả tờ giấy vào khung, chừa một chút nền xung quanh.'}</div>}
      <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 10px">
        {!loi && (
          <button type="button" class="nut nut-vang" disabled={!san || ban} onClick={bam} style="padding: 10px 32px">
            {ban ? 'Đang xử lý' : nhan}
          </button>
        )}
        {loi && (
          <label class="nut nut-vang tha" style="position: relative; cursor: pointer">
            Chụp bằng ứng dụng camera
            <input type="file" accept="image/*" capture="environment" disabled={ban} onChange={tuAnh} style="position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer" />
          </label>
        )}
      </div>
    </>
  );
}

let soTrang = 0;
/** Trang giữ dạng tệp JPEG chứ không giữ canvas, để điện thoại chụp nhiều trang không hết bộ nhớ. */
async function dungTrang(goc, bonGoc, xoay = 0) {
  let c = CC.lamRo(CC.nanPhang(goc, bonGoc, 3000));
  for (let i = 0; i < xoay; i++) c = CC.xoay90(c);
  const anh = await CC.sangJpeg(c, 0.86);
  return { anh, url: URL.createObjectURL(anh), bonGoc, xoay };
}

export function ScanDienThoai({ themSoat, coSoat }) {
  const [loai, datLoai] = useState('');
  const [trang, datTrang] = useState([]);
  const [chon, datChon] = useState(-1);
  const [lam, datLam] = useState(false); // đang scan lại trang đã chọn
  const [bao, datBao] = useState('');
  const [ban, datBan] = useState(false);
  const [chinh, datChinh] = useState(null); // {goc, bonGoc, xoay, thay}
  const [daXuat, datDaXuat] = useState(true);
  const word = loai === 'word';
  const khoi = useRef();
  const veLai = useRef(false);
  // Chỉnh góc xong quay về đúng chỗ camera, vì chiều cao trang vừa đổi.
  useEffect(() => {
    if (veLai.current && !chinh) khoi.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    veLai.current = !!chinh;
  }, [chinh]);

  useEffect(() => {
    if (!trang.length || daXuat) return;
    const canh = (e) => e.preventDefault();
    addEventListener('beforeunload', canh);
    return () => removeEventListener('beforeunload', canh);
  }, [trang.length, daXuat]);

  const luu = async (goc, bonGoc, xoay, thay) => {
    const t = { ma: ++soTrang, goc: goc instanceof Blob ? goc : await CC.sangJpeg(goc, 0.92), ...(await dungTrang(goc instanceof Blob ? await CC.moAnh(goc) : goc, bonGoc, xoay)) };
    datTrang((ds) => {
      if (thay < 0) return [...ds, t];
      URL.revokeObjectURL(ds[thay]?.url);
      return ds.map((x, i) => (i === thay ? t : x));
    });
    datDaXuat(false);
    datLam(false);
    datChon(-1);
    datBao(thay < 0 ? '' : `Đã thay trang ${thay + 1}.`);
  };
  async function chup(c) {
    datBan(true);
    const thay = lam ? chon : -1;
    try {
      const m = CC.timMepTuNguon(c);
      if (m && m.diem > 0.6) await luu(c, m.goc, 0, thay);
      else {
        datBao('');
        datChinh({ goc: c, bonGoc: m?.goc || CC.GOC_MAC_DINH, xoay: 0, thay, chuaThay: true });
      }
    } catch (e) {
      datBao(loiDeHieu(e));
    }
    datBan(false);
  }
  const xoa = (i) => {
    URL.revokeObjectURL(trang[i].url);
    datTrang(trang.filter((_, k) => k !== i));
    datChon(-1);
    datLam(false);
  };
  async function xong() {
    datBan(true);
    datChon(-1);
    datLam(false);
    try {
      if (word) {
        const kq = [];
        for (let i = 0; i < trang.length; i++) {
          const noi = (p) => datBao(`Đang đọc chữ, trang ${i + 1}/${trang.length}: ${Math.round(p * 100)}%`);
          noi(0);
          kq.push(await docTrangAnh(CC, await CC.moAnh(trang[i].anh), noi));
        }
        if (!kq.some((t) => t.tu.length)) datBao('Không thấy chữ nào. Scan lại gần hơn, đủ sáng nhé.');
        else {
          themSoat({ ten: tenScan(), trang: kq }, () => datDaXuat(true));
          datBao('Soát chữ ở phần bên dưới rồi xuất file Word.');
        }
      } else {
        const f = await CC.anhSangPdf(trang.map((t) => t.anh));
        taiVe(f, tenScan() + '.pdf');
        datDaXuat(true);
        datBao(`File PDF gồm ${trang.length} trang đã tải về máy.`);
      }
    } catch (e) {
      datBao(loiDeHieu(e));
    }
    datBan(false);
  }

  if (chinh)
    return (
      <ChinhGoc
        {...chinh}
        huy={() => datChinh(null)}
        xong={async (bonGoc, xoay) => {
          await luu(chinh.goc, bonGoc, xoay, chinh.thay);
          datChinh(null);
        }}
      />
    );
  const nhacCuoi = word ? (coSoat ? 'Soát chữ ở phần bên dưới rồi xuất file Word.' : 'Chụp tiếp nếu còn trang. Đủ trang thì chuyển sang soát chữ.') : 'Chụp tiếp nếu còn trang, xuất file khi đã đủ.';
  const tenChon = lam ? `Đưa trang ${chon + 1} vào khung camera rồi bấm chụp` : `Đang chọn trang ${chon + 1}`;

  return (
    <div style="display: flex; flex-direction: column; gap: 24px">
      <div role="group" aria-label="Loại file scan" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(290px, 100%), 1fr)); gap: 10px 16px">
        {['pdf', 'word'].map((k) => (
          <button
            type="button"
            key={k}
            disabled={ban}
            onClick={() => (datLoai(k), datBao(''))}
            aria-pressed={k === loai}
            style={`padding: 10px 18px; border-radius: 6px; font-weight: 600; font-size: 17px; min-height: 60px; text-align: left; border: 2px solid #0E5A47; background: ${k === loai ? '#0E5A47' : '#FFFFFF'}; color: ${k === loai ? '#FFFFFF' : '#0E5A47'}`}
          >
            Scan thành file {k === 'pdf' ? 'PDF' : 'Word'}
          </button>
        ))}
      </div>
      <div ref={khoi} style="display: flex; flex-wrap: wrap; gap: 28px 48px; align-items: flex-start; scroll-margin-top: 16px">
        <div style="flex: 1.4 1 340px; min-width: 0; min-height: 420px; box-sizing: border-box; padding: 24px 16px; border-radius: 6px; background: #14241F; color: #FFFFFF; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; text-align: center">
          {loai ? (
            <MayAnh nhan={lam ? `Scan lại trang ${chon + 1}` : `Chụp trang ${trang.length + 1}`} chup={chup} ban={ban} />
          ) : (
            <>
              <div style="font-weight: 600; font-size: 20px; max-width: 18em; text-wrap: balance">Chọn loại file, camera sẽ tự mở</div>
              <div style="max-width: 24em; color: #DCE8E2">Lần đầu, trình duyệt sẽ hỏi quyền dùng camera. Bấm Cho phép để bắt đầu.</div>
            </>
          )}
        </div>
        {(trang.length > 0 || bao) && (
          <div style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 14px">
            <div aria-live="polite" style="font-weight: 600; font-size: 20px">
              Đã scan {trang.length} trang
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 10px">
              {trang.map((t, i) => (
                <button
                  type="button"
                  key={t.ma}
                  disabled={ban}
                  onClick={() => (datChon(i === chon ? -1 : i), datLam(false), datBao(''))}
                  aria-pressed={i === chon}
                  aria-label={`Trang ${i + 1}`}
                  style={`position: relative; width: 58px; height: 78px; box-sizing: border-box; padding: 0; border: ${i === chon ? 3 : 2}px solid ${i === chon ? '#0E5A47' : '#14241F'}; border-radius: 0; background: #FFFFFF url(${t.url}) center / cover; color: #14241F; font-weight: 600`}
                >
                  <span style={`position: absolute; right: 0; bottom: 0; min-width: 22px; font-size: 14px; line-height: 22px; background: ${i === chon ? '#FFE14A' : '#FFFFFF'}`}>{i + 1}</span>
                </button>
              ))}
            </div>
            {chon >= 0 && trang[chon] ? (
              <div role="group" aria-label={tenChon} style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px; border-radius: 6px; background: #EDF5F1">
                <span style="flex: 1 0 100%; font-weight: 600">{tenChon}</span>
                {!lam && <img src={trang[chon].url} alt={`Trang ${chon + 1} sau khi scan`} style="flex: 0 1 100%; min-width: 0; max-width: 100%; max-height: 50vh; object-fit: contain; background: #C9CDC6" />}
                <button type="button" class="nut nut-vien nut-vua" onClick={() => (datLam(true), datBao(''))}>
                  Scan lại trang này
                </button>
                <button type="button" class="nut nut-vien nut-vua" onClick={() => datChinh({ goc: trang[chon].goc, bonGoc: trang[chon].bonGoc, xoay: trang[chon].xoay, thay: chon })}>
                  Chỉnh góc, xoay
                </button>
                <button type="button" class="nut nut-do nut-vua" onClick={() => (xoa(chon), datBao(`Đã xoá trang ${chon + 1}.`))}>
                  Xoá trang này
                </button>
              </div>
            ) : (
              trang.length > 0 && (
                <p class="nho" style="margin: 0">
                  Bấm vào một trang để xem, xoá hoặc scan lại.
                </p>
              )
            )}
            {trang.length > 0 && (
              <div style="display: flex; flex-wrap: wrap; gap: 10px">
                <button type="button" class="nut nut-den" disabled={ban || !loai} onClick={xong}>
                  {word ? 'Xong, soát chữ' : 'Xuất file PDF'}
                </button>
                <button type="button" class="nut nut-vien-den" disabled={ban} onClick={() => (xoa(trang.length - 1), datBao(''))}>
                  Bỏ trang cuối
                </button>
              </div>
            )}
            <p aria-live="polite" style="margin: 0; color: #3B4F47">
              {bao || nhacCuoi}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
