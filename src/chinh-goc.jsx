import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Hinh } from './man-scan.jsx';

const TEN = ['trên trái', 'trên phải', 'dưới phải', 'dưới trái'];

/** Kéo bốn góc cho khớp mép giấy khi máy nhận chưa đúng. goc: canvas hoặc tệp ảnh gốc. */
export function ChinhGoc({ goc, bonGoc, xoay, chuaThay, huy, xong }) {
  const [g, datG] = useState(bonGoc.map((p) => ({ ...p })));
  const [x, datX] = useState(xoay);
  const [url, datUrl] = useState('');
  const khung = useRef();
  const dau = useRef();

  useEffect(() => {
    let u;
    let song = true;
    (async () => {
      const b = goc instanceof Blob ? goc : await CC.sangJpeg(goc, 0.85);
      if (song) datUrl((u = URL.createObjectURL(b)));
    })();
    dau.current?.focus({ preventScroll: true });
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
    <div class="man">
      <div class="man-dau">
        <button type="button" class="nut-hinh" aria-label="Huỷ" onClick={huy}>
          <Hinh ve="dong" />
        </button>
        <span ref={dau} tabIndex={-1} style="font-weight: 600; outline: none">
          Chỉnh góc
        </span>
        <button type="button" class="nut nut-vang" style="min-height: 44px; padding: 6px 16px; font-size: 16px" disabled={!url} onClick={() => xong(g, x)}>
          Dùng khung này
        </button>
      </div>
      <div class="man-giua" style="padding: 28px">
        <div ref={khung} style="position: relative; max-width: 100%; max-height: 100%; touch-action: none; user-select: none; display: flex">
          {url && <img src={url} alt="Ảnh vừa chụp" draggable={false} style="display: block; max-width: 100%; max-height: 100%; object-fit: contain; min-height: 0" />}
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style="position: absolute; inset: 0; width: 100%; height: 100%">
            <polygon points={g.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')} fill="rgba(255,225,74,.12)" stroke="#FFE14A" stroke-width="3" vector-effect="non-scaling-stroke" />
          </svg>
          {url && g.map((p, i) => <button type="button" key={i} class="tay-nam" aria-label={`Góc ${TEN[i]}, dùng phím mũi tên để dời`} onPointerDown={keo(i)} onPointerMove={keo(i)} onKeyDown={phim(i)} style={`left: ${p.x * 100}%; top: ${p.y * 100}%`} />)}
        </div>
      </div>
      <div style="padding: 0 20px 8px; text-align: center; color: #DCE8E2; font-size: 15px">{chuaThay ? 'Máy chưa chắc mép trang này. ' : ''}Kéo bốn góc vào đúng mép giấy. Phần ngoài viền vàng sẽ được cắt bỏ.{x ? ` Trang xoay ${x * 90}°.` : ''}</div>
      <div class="man-thanh">
        <button type="button" class="man-cong-cu" onClick={() => datX((x + 1) % 4)}>
          <Hinh ve="xoay" />
          <span>Xoay 90°</span>
        </button>
      </div>
    </div>
  );
}
