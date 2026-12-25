// Hai màn hình toàn màn hình của phần scan: chụp (như ứng dụng camera) và xem lại (như thư viện ảnh).
import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

const NET = {
  dong: 'M6 6l12 12M18 6L6 18',
  lui: 'M15 5l-7 7 7 7',
  den: 'M13 3L6 14h5l-1 7 7-11h-5z',
  chup: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  goc: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  xoay: 'M20 12a8 8 0 11-2.6-5.9M20 3v5h-5',
  tai: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  xoa: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  tay: 'M4 15l8-9 7 6-6 7H8zM4 20h16',
};
export const Hinh = ({ ve, co = 24 }) => (
  <svg aria-hidden="true" width={co} height={co} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d={NET[ve]} />
  </svg>
);

const LOI_CAMERA = {
  NotAllowedError: 'Trình duyệt chưa được phép dùng camera. Mở cài đặt của trình duyệt, cho phép camera cho trang này rồi bấm Thử lại.',
  NotFoundError: 'Máy này không có camera.',
  NotReadableError: 'Camera đang được ứng dụng khác dùng. Đóng ứng dụng đó rồi bấm Thử lại.',
};

/** Độ nét ở giữa khung hình: chênh lệch trung bình giữa các điểm cạnh nhau. */
function doNet(v, c) {
  c.width = c.height = 420;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(v, (v.videoWidth - 420) / 2, (v.videoHeight - 420) / 2, 420, 420, 0, 0, 420, 420);
  const d = g.getImageData(0, 0, 420, 420).data;
  let s = 0;
  for (let i = 1; i < d.length - 8; i += 8) s += (d[i] - d[i + 4]) ** 2;
  return s;
}
/** Độ sáng trung bình 0..255 của khung hình nhỏ dùng để dò mép. */
function doSang(c) {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  let s = 0;
  for (let i = 1; i < d.length; i += 64) s += d[i];
  return s / (d.length / 64);
}
const nghi = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Màn hình chụp. chup(canvas) nhận khung hình vừa chụp.
 * @param {{loai: 'pdf'|'word', trang: any[], scanLai: number, an: boolean}} p scanLai: số thứ tự trang đang scan lại, hoặc -1
 */
export function MayAnh({ loai, trang, scanLai, an, chup, xem, dong, thoiScanLai }) {
  const video = useRef();
  const vien = useRef();
  const dem = useRef();
  const nguon = useRef(null);
  const anRef = useRef(an);
  anRef.current = an;
  const [loi, datLoi] = useState('');
  const [san, datSan] = useState(false);
  const [thay, datThay] = useState(false);
  const [toi, datToi] = useState(false);
  const [den, datDen] = useState(null); // null: máy không có đèn; true/false: đang bật/tắt
  const [dangBam, datDangBam] = useState(false);
  const [lan, datLan] = useState(0); // tăng lên để thử mở camera lại
  const [chop, datChop] = useState(0);
  const choXem = useRef(false); // bấm Xong khi khung hình vừa chụp chưa lưu kịp
  const sangXem = () => (dangBam ? (choXem.current = true) : xem());

  useEffect(() => {
    let song = true;
    let dong = null;
    let hen;
    const tatCamera = () => (dong?.getTracks().forEach((t) => t.stop()), (dong = nguon.current = null), datDen(null), datSan(false));
    async function mo() {
      if (dong || !song) return;
      if (!navigator.mediaDevices?.getUserMedia) return datLoi('Trình duyệt này không mở được camera. Mở trang bằng Chrome hoặc Safari, đừng mở trong Zalo hay Facebook.');
      try {
        const d = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
        if (!song || document.hidden) return d.getTracks().forEach((t) => t.stop());
        dong = d;
        nguon.current = d.getVideoTracks()[0];
        datDen(nguon.current.getCapabilities?.().torch ? false : null);
        nguon.current.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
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
    const doi = () => (document.hidden ? tatCamera() : mo());
    document.addEventListener('visibilitychange', doi);
    mo();

    let cu = null;
    let hut = 0;
    dem.current = document.createElement('canvas');
    (async function lap() {
      if (!song) return;
      const v = video.current;
      if (dong && v?.videoWidth && !anRef.current) {
        const m = await CC.timMepTuNguon(v, dem.current).catch(() => null);
        if (!song) return;
        if (m && m.diem > (m.gay ? 0.45 : 0.55)) {
          hut = 0;
          const gan = cu && m.goc.every((p, i) => Math.hypot(p.x - cu[i].x, p.y - cu[i].y) < 0.12);
          cu = gan ? m.goc.map((p, i) => ({ x: cu[i].x * 0.5 + p.x * 0.5, y: cu[i].y * 0.5 + p.y * 0.5 })) : m.goc;
        } else if (++hut > 4) cu = null;
        vien.current?.setAttribute('viewBox', `0 0 ${v.videoWidth} ${v.videoHeight}`);
        vien.current?.firstElementChild?.setAttribute('points', cu ? cu.map((p) => `${p.x * v.videoWidth},${p.y * v.videoHeight}`).join(' ') : '');
        datThay(!!cu);
        datToi(doSang(dem.current) < 42);
      }
      hen = setTimeout(lap, 110);
    })();
    return () => {
      song = false;
      clearTimeout(hen);
      document.removeEventListener('visibilitychange', doi);
      tatCamera();
    };
  }, [lan]);

  const bam = async () => {
    const v = video.current;
    if (!v?.videoWidth || dangBam) return;
    datDangBam(true);
    datChop((n) => n + 1);
    navigator.vibrate?.(25);
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const g = c.getContext('2d', { willReadFrequently: true });
    // Tay rung lúc bấm: lấy khung hình nét nhất trong khoảng một phần ba giây.
    const nho = document.createElement('canvas');
    let nhat = -1;
    for (let i = 0; i < 4 && v.videoWidth; i++) {
      if (i) await nghi(90);
      const n = doNet(v, nho);
      if (n > nhat * 1.05) (nhat = n), g.drawImage(v, 0, 0);
    }
    await chup(c);
    datDangBam(false);
    if (choXem.current) (choXem.current = false), xem();
  };
  const batDen = async () => {
    try {
      await nguon.current.applyConstraints({ advanced: [{ torch: !den }] });
      datDen(!den);
    } catch {
      datDen(null);
    }
  };
  const cuoi = trang[trang.length - 1];
  const lamLai = scanLai >= 0;
  const nhac = !san ? 'Đang mở camera' : toi ? (den === false ? 'Hơi tối, bật đèn cho rõ chữ' : 'Hơi tối, đưa ra chỗ sáng hơn') : thay ? 'Đã thấy trang giấy, bấm chụp' : 'Đưa cả trang giấy vào khung';

  return (
    <div class="man" hidden={an}>
      <div class="man-dau">
        <button type="button" class="nut-hinh" aria-label="Đóng" onClick={dong}>
          <Hinh ve="dong" />
        </button>
        <span style="font-weight: 600">{lamLai ? `Scan lại trang ${scanLai + 1}` : `Scan thành ${loai === 'word' ? 'Word' : 'PDF'}`}</span>
        {den !== null ? (
          <button type="button" class="nut-hinh" aria-label={den ? 'Tắt đèn' : 'Bật đèn'} aria-pressed={den} onClick={batDen}>
            <Hinh ve="den" />
          </button>
        ) : (
          <span style="width: 48px" />
        )}
      </div>
      <div class="man-giua">
        {loi ? (
          <div role="alert" style="max-width: 22em; padding: 24px; text-align: center; display: grid; gap: 18px; justify-items: center">
            {loi}
            <button type="button" class="nut nut-vang" onClick={() => (datLoi(''), datLan(lan + 1))}>
              Thử lại
            </button>
          </div>
        ) : (
          <>
            <video ref={video} playsInline muted autoplay aria-label="Hình từ camera" />
            <svg ref={vien} class="man-vien" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
              <polygon points="" fill="rgba(255,225,74,.18)" stroke="#FFE14A" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
            </svg>
            {chop > 0 && <div key={chop} class="man-chop" />}
            <div class="man-nhac" role="status">
              {nhac}
            </div>
          </>
        )}
      </div>
      <div class="man-cuoi">
        {lamLai ? (
          <button type="button" class="nut-chu" onClick={thoiScanLai}>
            Thôi
          </button>
        ) : cuoi ? (
          <button type="button" class="man-chong" aria-label={`Xem ${trang.length} trang đã scan`} onClick={sangXem}>
            <img key={cuoi.ma} src={cuoi.url} alt="" />
            <span>{trang.length}</span>
          </button>
        ) : (
          <span />
        )}
        <button type="button" class="man-nut-chup" aria-label={lamLai ? `Scan lại trang ${scanLai + 1}` : `Chụp trang ${trang.length + 1}`} disabled={!san || dangBam || !!loi} onClick={bam}>
          <span />
        </button>
        {!lamLai && cuoi ? (
          <button type="button" class="nut nut-vang" style="padding: 8px 18px; min-height: 48px; justify-self: end" onClick={sangXem}>
            Xong
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

const CongCu = ({ ve, ten, lam, tat, nguy }) => (
  <button type="button" class="man-cong-cu" disabled={tat} onClick={lam} style={nguy ? 'color: #FFB4A6' : ''}>
    <Hinh ve={ve} />
    <span>{ten}</span>
  </button>
);

/** Màn hình xem lại: vuốt ngang qua từng trang, chạm để phóng to, thanh công cụ ở dưới. */
export function XemTrang({ loai, trang, dau, chupTiep, dong, viec, xuat, nutXuat, dangXuat, huyXuat, bao, timChu, datTimChu }) {
  const [i, datI] = useState(Math.max(0, Math.min(trang.length - 1, dau)));
  const [to, datTo] = useState(null); // {ma, x, y}: trang đang phóng to và chỗ vừa chạm
  const dai = useRef();
  const phim = useRef();
  const t = trang[Math.min(i, trang.length - 1)];

  useLayoutEffect(() => {
    dai.current.scrollTo({ left: i * dai.current.clientWidth, behavior: 'instant' });
  }, []);
  // Xoá hay thêm trang thì giữ nguyên chỗ đang xem.
  useLayoutEffect(() => {
    const k = Math.max(0, Math.min(i, trang.length - 1));
    if (k !== i) datI(k);
    if (Math.abs(dai.current.scrollLeft - k * dai.current.clientWidth) > 4) dai.current.scrollTo({ left: k * dai.current.clientWidth, behavior: 'instant' });
  }, [trang.length]);
  useEffect(() => {
    phim.current?.children[i]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [i]);
  const toi = (k) => dai.current.scrollTo({ left: k * dai.current.clientWidth, behavior: 'smooth' });
  const cuon = () => {
    const k = Math.round(dai.current.scrollLeft / dai.current.clientWidth);
    if (k !== i && trang[k]) datI(k);
  };
  const cham = (e, ma) => {
    if (to) return datTo(null);
    const r = e.currentTarget.querySelector('img').getBoundingClientRect();
    datTo({ ma, x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) });
  };

  if (!t) return null;
  const khoa = !!dangXuat;
  return (
    <div class="man">
      <div class="man-dau">
        <button type="button" class="nut-hinh" aria-label="Chụp tiếp" onClick={chupTiep}>
          <Hinh ve="lui" />
        </button>
        <span aria-live="polite" style="font-weight: 600">
          Trang {Math.min(i, trang.length - 1) + 1}/{trang.length}
        </span>
        <button type="button" class="nut nut-vang" style="min-height: 44px; padding: 6px 16px; font-size: 16px" disabled={!!dangXuat} onClick={xuat}>
          {nutXuat}
        </button>
      </div>
      <div class="man-giua">
        <div ref={dai} class="man-dai" onScroll={cuon} style={to ? 'overflow: hidden' : ''}>
          {trang.map((p, k) => (
            <div
              key={p.ma}
              class="man-to"
              role="group"
              aria-label={`Trang ${k + 1}`}
              onClick={(e) => !p.xuLy && cham(e, p.ma)}
              ref={(e) => {
                if (!e || to?.ma !== p.ma || e.dataset.to === '1') return void (e && to?.ma !== p.ma && delete e.dataset.to);
                e.dataset.to = '1';
                e.scrollTo({ left: to.x * e.scrollWidth - e.clientWidth / 2, top: to.y * e.scrollHeight - e.clientHeight / 2 });
              }}
              style={to?.ma === p.ma ? 'overflow: auto; display: block; cursor: zoom-out' : 'cursor: zoom-in'}
            >
              <img src={p.url} alt={`Trang ${k + 1} sau khi scan`} draggable={false} style={to?.ma === p.ma ? 'width: 260%; max-width: none; max-height: none' : p.xuLy ? 'opacity: .45' : ''} />
              {p.xuLy && <span class="man-nhac">Đang làm phẳng</span>}
              {p.loi && <span class="man-nhac">{p.loi}</span>}
            </div>
          ))}
        </div>
        {bao && !dangXuat && (
          <div class="man-bao" role="status">
            <span>{bao.chu}</span>
            {bao.nut && (
              <button type="button" class="nut-chu" onClick={bao.lam}>
                {bao.nut}
              </button>
            )}
          </div>
        )}
        {!bao && !dangXuat && t.chuaChac && !t.xuLy && !to && (
          <div class="man-bao">
            <span>Máy chưa chắc mép trang này.</span>
            <button type="button" class="nut-chu" onClick={() => viec.goc(t)}>
              Chỉnh góc
            </button>
          </div>
        )}
        {dangXuat && (
          <div class="man-che">
            <div style="background: #FFFFFF; color: #14241F; border-radius: 6px; padding: 24px; width: min(300px, 84%); display: grid; gap: 14px; justify-items: start">
              <span role="status" style="font-weight: 600">
                {dangXuat.chu}
              </span>
              <div class="thanh" style="width: 100%">
                <div style={`width: ${Math.max(4, dangXuat.phan * 100)}%`} />
              </div>
              <button type="button" class="nut nut-vien nut-vua" onClick={huyXuat}>
                Huỷ
              </button>
            </div>
          </div>
        )}
      </div>
      {trang.length > 1 && (
        <div ref={phim} class="man-phim">
          {trang.map((p, k) => (
            <button type="button" key={p.ma} aria-label={`Đến trang ${k + 1}`} aria-pressed={k === i} onClick={() => (datTo(null), toi(k))}>
              <img src={p.url} alt="" />
            </button>
          ))}
        </div>
      )}
      {loai === 'pdf' && (
        <label class="man-chon">
          <input type="checkbox" checked={timChu} disabled={!!dangXuat} onChange={(e) => datTimChu(e.currentTarget.checked)} />
          PDF tìm và chép được chữ, xuất lâu hơn
        </label>
      )}
      <div class="man-thanh">
        <CongCu ve="chup" ten="Scan lại" tat={khoa} lam={() => viec.lai(t)} />
        <CongCu ve="goc" ten="Chỉnh góc" tat={khoa || t.xuLy} lam={() => viec.goc(t)} />
        <CongCu ve="xoay" ten="Xoay" tat={khoa || t.xuLy} lam={() => viec.xoay(t)} />
        {t.coVat && <CongCu ve="tay" ten={t.xoaVat ? 'Hiện vật che' : 'Xoá vật che'} tat={khoa || t.xuLy} lam={() => viec.vat(t)} />}
        <CongCu ve="tai" ten="Ảnh gốc" tat={khoa} lam={() => viec.tai(t, i)} />
        <CongCu ve="xoa" ten="Xoá" nguy tat={khoa} lam={() => (datTo(null), viec.xoa(t))} />
      </div>
    </div>
  );
}
