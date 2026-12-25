import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useEffect, useRef, useState } from 'preact/hooks';
import { loiDeHieu } from './tien-ich.js';

const TEN = ['trên trái', 'trên phải', 'dưới phải', 'dưới trái'];

/** Kéo bốn góc cho khớp mép giấy khi máy nhận chưa đúng. goc: canvas hoặc tệp ảnh gốc. */
export function ChinhGoc({ goc, bonGoc, xoay, chuaThay, huy, xong }) {
  const [g, datG] = useState(bonGoc.map((p) => ({ ...p })));
  const [x, datX] = useState(xoay);
  const [url, datUrl] = useState('');
  const [ban, datBan] = useState(false);
  const [loi, datLoi] = useState('');
  const khung = useRef();
  const dau = useRef();
  const khoi = useRef();

  useEffect(() => {
    let u;
    let song = true;
    (async () => {
      const b = goc instanceof Blob ? goc : await CC.sangJpeg(goc, 0.85);
      if (song) datUrl((u = URL.createObjectURL(b)));
    })();
    dau.current?.focus({ preventScroll: true });
    khoi.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    return () => {
      song = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [goc]);

  const dat = (i, p) => datG((cu) => cu.map((q, k) => (k === i ? { x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) } : q)));
  const keo = (i) => (e) => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const k = khung.current.getBoundingClientRect();
    dat(i, { x: (e.clientX - k.left) / k.width, y: (e.clientY - k.top) / k.height });
  };
  const phim = (i) => (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const b = e.shiftKey ? 0.02 : 0.004;
    dat(i, { x: g[i].x + d[0] * b, y: g[i].y + d[1] * b });
  };

  return (
    <div ref={khoi} style="display: flex; flex-direction: column; gap: 18px; scroll-margin-top: 16px">
      <div>
        <h3 ref={dau} tabIndex={-1} style="margin: 0; outline: none; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 28px; line-height: 1.25">
          Kéo bốn góc vào đúng mép giấy
        </h3>
        <p style="margin: 6px 0 0; color: #3B4F47">{chuaThay ? 'Máy chưa nhận ra mép giấy trong ảnh này. ' : ''}Phần ngoài viền vàng sẽ được cắt bỏ.</p>
      </div>
      <div style="background: #14241F; border-radius: 6px; padding: 28px; display: grid; place-items: center">
        <div ref={khung} style="position: relative; max-width: 100%; touch-action: none; user-select: none">
          {url && <img src={url} alt="Ảnh vừa chụp" draggable={false} style="display: block; max-width: 100%; max-height: 66vh" />}
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style="position: absolute; inset: 0; width: 100%; height: 100%">
            <polygon points={g.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')} fill="rgba(255,225,74,.12)" stroke="#FFE14A" stroke-width="3" vector-effect="non-scaling-stroke" />
          </svg>
          {url && g.map((p, i) => <button type="button" key={i} class="tay-nam" aria-label={`Góc ${TEN[i]}, dùng phím mũi tên để dời`} onPointerDown={keo(i)} onPointerMove={keo(i)} onKeyDown={phim(i)} style={`left: ${p.x * 100}%; top: ${p.y * 100}%`} />)}
        </div>
      </div>
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
        <button
          type="button"
          class="nut nut-xanh"
          disabled={ban || !url}
          onClick={async () => {
            datBan(true);
            try {
              await xong(g, x);
            } catch (e) {
              datLoi(loiDeHieu(e));
              datBan(false);
            }
          }}
        >
          {ban ? 'Đang xử lý' : 'Dùng khung này'}
        </button>
        <button type="button" class="nut nut-vien" disabled={ban} onClick={() => datX((x + 1) % 4)}>
          Xoay 90°
        </button>
        <button type="button" class="nut nut-vien-den" disabled={ban} onClick={huy}>
          Huỷ
        </button>
        <span aria-live="polite" class="nho">
          {loi || (x ? `Trang sẽ xoay ${x * 90}° theo chiều kim đồng hồ.` : '')}
        </span>
      </div>
    </div>
  );
}
