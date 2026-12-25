import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { catKho, coGop, datGop, gopChu, layChung, moKho } from './kho-hoc.js';
import { loiDeHieu, taiVe } from './tien-ich.js';

const chon = (t, a, b) =>
  t.tu
    .slice(a, b + 1)
    .map((w) => w.t)
    .filter(Boolean)
    .join(' ');

/**
 * Các chữ máy đọc kém nằm sát nhau quanh chữ i: thường là một hình vẽ hay vết bẩn bị đọc thành nhiều chữ,
 * nên bỏ một lần cho cả đám.
 */
function vungKem(t, i) {
  const kem = (w) => w.t && (w.tin < 60 || (w.nghi && w.t.length <= 2));
  const ra = new Set([i]);
  if (!kem(t.tu[i])) return ra;
  const hang = [i];
  while (hang.length) {
    const a = t.tu[hang.pop()];
    t.tu.forEach((b, j) => {
      if (ra.has(j) || !kem(b)) return;
      const co = Math.max(a.co, b.co, 9);
      if (b.x0 - a.x1 < 2.2 * co && a.x0 - b.x1 < 2.2 * co && b.y0 - a.y1 < 1.3 * co && a.y0 - b.y1 < 1.3 * co) ra.add(j), hang.push(j);
    });
  }
  return ra;
}

/** Phần soát chữ. ds: các tài liệu đang chờ soát; sua(id, trang) lưu lại sau mỗi lần sửa; bo(id): thôi soát tài liệu này. */
export function SoatChu({ ds, sua, bo, laScan, nutXuat }) {
  const [ma, datMa] = useState(null);
  const tl = ds.find((d) => d.id === ma) || ds[ds.length - 1];
  const [vung, datVung] = useState(null); // {p, a, b}
  const [nhap, datNhap] = useState('');
  const [bao, datBao] = useState('');
  const [dangXuat, datDangXuat] = useState(false);
  const [vuaSua, datVuaSua] = useState(false);
  const [khoanh, datKhoanh] = useState(false); // đang khoanh vùng trên ảnh gốc
  const [vungMoi, datVungMoi] = useState(null); // {p, h}: vùng vừa khoanh, chờ chọn là hình hay vết bẩn
  const [hinhChon, datHinhChon] = useState(null); // {p, i}: hình đang chọn
  const [hop, datHop] = useState(null); // {p, x0, y0, x1, y1} khung đang kéo, 0..1
  const [hoiBo, datHoiBo] = useState(false);
  const cu = useRef([]); // các bước trước, để hoàn tác
  const [soCu, datSoCu] = useState(0);
  const oNhap = useRef();
  const [td, datTd] = useState(null); // từ điển, để áp dụng ngay điều vừa học
  const [kho, datKho] = useState(moKho);
  useEffect(() => void CC.napTuDien().then(datTd, () => {}), []);
  useEffect(() => {
    datVung(null);
    datBao('');
    datKhoanh(false);
    datHop(null);
    datVungMoi(null);
    datHinhChon(null);
    datHoiBo(false);
    cu.current = [];
    datSoCu(0);
  }, [tl.id]);
  /** Ghi thay đổi, nhớ bản cũ để hoàn tác. */
  const ghi = (p, trangMoi, hoc) => {
    cu.current = [...cu.current.slice(-29), tl.trang];
    datSoCu(cu.current.length);
    let trang = tl.trang.map((t, k) => (k === p ? trangMoi : t));
    let so = 0;
    if (hoc && td) {
      // Học thử trên bản sao: chỗ giống hệt trong tài liệu này được sửa luôn. Kho thật chỉ ghi khi tải file về.
      const tam = structuredClone(kho);
      trang.forEach((t) => CC.hocChu(tam, t.tu));
      trang = trang.map((t) => {
        const r = CC.apDungHoc(tam, t.tu, td);
        so += r.so;
        return r.so ? { ...t, tu: r.tu } : t;
      });
    }
    sua(tl.id, trang);
    datVung(null);
    return so;
  };
  const hoanTac = () => {
    const t = cu.current.pop();
    if (!t) return;
    datSoCu(cu.current.length);
    // Chữ đã học lúc tải về thì đừng tính thêm lần nữa.
    sua(
      tl.id,
      t.map((g, p) => ({ ...g, tu: g.tu.map((w, i) => (tl.trang[p].tu[i].daHoc && tl.trang[p].tu[i].t === w.t ? { ...w, daHoc: true } : w)) })),
    );
    datVung(null);
    datBao('Đã trở lại bước trước.');
  };
  const boChu = (p, ma, them) => {
    const t = tl.trang[p];
    ghi(p, { ...t, ...them, tu: t.tu.map((w, i) => (ma.has(i) ? { ...w, t: '', nghi: false } : w)) });
    datBao(ma.size ? `Đã bỏ ${ma.size} chữ không phải văn bản.` : 'Vùng này không có chữ nào.');
  };
  /** laHinh: vùng khoanh là hình vẽ, cắt ra ghép vào Word; không thì là vết bẩn, bỏ hẳn. */
  const boVung = async (p, h, laHinh) => {
    const t = tl.trang[p];
    datVungMoi(null);
    const [x0, x1, y0, y1] = [Math.min(h.x0, h.x1) * t.rong, Math.max(h.x0, h.x1) * t.rong, Math.min(h.y0, h.y1) * t.cao, Math.max(h.y0, h.y1) * t.cao];
    const trong = (x, y) => x > x0 && x < x1 && y > y0 && y < y1;
    const ma = new Set();
    t.tu.forEach((w, i) => w.t && trong((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2) && ma.add(i));
    // đường kẻ nằm gọn trong vùng cũng thuộc hình vẽ
    const ngang = t.ngang.filter((k) => !(trong(k.x0, k.y) && trong(k.x1, k.y)));
    const doc = t.doc.filter((k) => !(trong(k.x, k.y0) && trong(k.x, k.y1)));
    if (!laHinh) return boChu(p, ma, { ngang, doc });
    const c = await CC.moAnh(await (await fetch(t.anh)).blob());
    const moi = await CC.catHinh(c, t, { x0, y0, x1, y1 });
    boChu(p, ma, { ngang, doc, hinh: [...(t.hinh || []), moi] });
    datBao('Đã thêm hình. Trong file Word, hình nằm đúng chỗ này.');
  };
  const boHinh = ({ p, i }) => {
    const t = tl.trang[p];
    ghi(p, { ...t, hinh: t.hinh.filter((_, k) => k !== i) });
    datHinhChon(null);
    datBao('Đã bỏ hình.');
  };
  const keoHop = (p) => (e) => {
    if (!khoanh) return;
    const k = e.currentTarget.getBoundingClientRect();
    const kep = (v) => Math.max(0, Math.min(1, v));
    const [x, y] = [kep((e.clientX - k.left) / k.width), kep((e.clientY - k.top) / k.height)];
    if (e.type === 'pointerdown') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      datHop({ p, x0: x, y0: y, x1: x, y1: y });
    } else if (hop?.p === p) {
      if (e.type === 'pointermove') return datHop({ ...hop, x1: x, y1: y });
      datHop(null);
      if (e.type === 'pointerup' && Math.abs(hop.x1 - hop.x0) > 0.015 && Math.abs(hop.y1 - hop.y0) > 0.008) {
        datVungMoi({ p, h: hop });
        datHinhChon(null);
        datVung(null);
        datKhoanh(false);
      }
    }
  };

  let cho = null;
  let con = 0;
  tl.trang.forEach((t, p) => t.tu.forEach((w, i) => w.nghi && w.t && (con++, (cho ??= { p, i }))));
  const xem = vungMoi || hinhChon ? null : vung ? { p: vung.p, a: vung.a, b: vung.b } : cho ? { p: cho.p, a: cho.i, b: cho.i } : null;

  // Sửa xong một chỗ thì đưa chỗ tô vàng kế tiếp vào tầm mắt.
  useLayoutEffect(() => {
    if (!vuaSua) return;
    datVuaSua(false);
    if (cho) document.getElementById(`tu-${cho.p}-${cho.i}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [vuaSua]);

  const chonVung = (p, a, b, chu) => {
    datVung({ p, a, b });
    datNhap(chu ?? chon(tl.trang[p], a, b));
  };
  const bam = (p, i) => {
    datHinhChon(null);
    datVungMoi(null);
    if (vung?.p === p) {
      const { a, b } = vung;
      const tu = tl.trang[p].tu;
      // chữ đã gộp vào chữ khác để lại chỗ trống, bỏ qua khi tính "liền kề"
      const truoc = (k) => { do k--; while (k >= 0 && !tu[k].t); return k; };
      const sau = (k) => { do k++; while (k < tu.length && !tu[k].t); return k; };
      if (i === truoc(a)) return chonVung(p, i, b);
      if (i === sau(b)) return chonVung(p, a, i);
      if (i >= a && i <= b) return datVung(null);
    }
    chonVung(p, i, i);
  };
  const thay = (p, a, b, chu) => {
    const moi = chu.trim().split(/\s+/);
    const tu = [...tl.trang[p].tu];
    const cu = [];
    for (let i = a; i <= b; i++) if (tu[i].t) cu.push(i);
    if (moi.length === cu.length) cu.forEach((i, k) => (tu[i] = { ...tu[i], goc: tu[i].goc || tu[i].t, t: moi[k], nghi: false, daSua: true, daHoc: false, tuHoc: false }));
    else {
      const cuoi = tu[cu[cu.length - 1]];
      cu.forEach((i, k) => (tu[i] = { ...tu[i], t: k ? '' : moi.join(' '), nghi: false, daSua: true, daHoc: true }));
      if (cuoi.dong === tu[cu[0]].dong) tu[cu[0]].x1 = cuoi.x1;
    }
    const so = ghi(p, { ...tl.trang[p], tu }, true);
    datBao(so ? `Máy tự xử lý thêm ${so} chỗ giống vậy.` : '');
    datVuaSua(true);
  };

  async function xuat() {
    datDangXuat(true);
    datBao('Đang tạo file Word');
    try {
      taiVe(await CC.chuSangWord(tl.trang), tl.ten + '.docx');
      // Bản đã tải về là bản người dùng ưng: giờ mới học.
      const k = moKho();
      let so = 0;
      const mau = td ? tl.trang.flatMap((t) => CC.chonGop(t.tu, td)) : [];
      const trang = tl.trang.map((t) => {
        const r = CC.hocChu(k, t.tu);
        so += r.so;
        return { ...t, tu: r.tu };
      });
      if (so) {
        catKho(k);
        datKho(k);
        sua(tl.id, trang);
        gopChu(mau);
      }
      datBao(`Đã tải về. File nằm trong mục tải xuống của máy.${so ? ` Máy vừa học thêm từ ${so} chữ bạn soát.` : ''}`);
      sua(tl.id, trang, true);
    } catch (e) {
      datBao(loiDeHieu(e));
    }
    datDangXuat(false);
  }

  const tuCho = cho && tl.trang[cho.p].tu[cho.i];
  // Gợi ý gần như chắc đúng thì đứng đầu; còn không, chữ máy đã cân nhắc chọn đứng đầu.
  const luaChon = tuCho ? [...new Set(tuCho.ganNhu ? [...tuCho.goiY.slice(0, 2), tuCho.t] : [tuCho.t, ...tuCho.goiY])] : [];
  const nhieu = tl.trang.length > 1;
  // Bấm "Không phải văn bản" thì bỏ những chữ này
  let seBo = new Set();
  if (vung) for (let i = vung.a; i <= vung.b; i++) tl.trang[vung.p].tu[i].t && seBo.add(i);
  else if (cho) seBo = vungKem(tl.trang[cho.p], cho.i);
  const nutKhongPhai = xem && (
    <button type="button" class="nut nut-do nut-vua" style="min-height: 44px; padding: 4px 14px" onClick={() => (boChu(xem.p, seBo), vung || datVuaSua(true))}>
      Không phải văn bản{seBo.size > 1 ? ` (bỏ ${seBo.size} chữ)` : ''}
    </button>
  );

  return (
    <section id="soat" style="background: #EDF5F1; padding: 88px 20px">
      <div class="giua" style="display: flex; flex-direction: column; gap: 36px">
        <div style="display: flex; flex-direction: column; gap: 14px; max-width: 700px">
          <h2 class="to">Soát chữ trước khi tải về</h2>
          <p style="margin: 0">Máy dễ đọc nhầm dấu tiếng Việt. Những chỗ chưa chắc được tô vàng, đặt cạnh bản gốc để bạn so và chọn lại. Chữ sai mà máy không nhận ra, bạn bấm vào để sửa. Vết bẩn bị đọc thành chữ thì bấm “Không phải văn bản”. Hình vẽ được đóng khung sẵn, còn sót thì bấm “Khoanh vùng”.</p>
        </div>
        {ds.length > 1 && (
          <div role="group" aria-label="Tài liệu cần soát" style="display: flex; flex-wrap: wrap; gap: 10px">
            {ds.map((d) => (
              <button type="button" key={d.id} class={'nut nut-vua ' + (d === tl ? 'nut-xanh' : 'nut-vien')} aria-pressed={d === tl} onClick={() => datMa(d.id)}>
                {d.ten}
              </button>
            ))}
          </div>
        )}
        <div style="background: #FFFFFF; border: 1px solid #14241F">
          {tl.trang.map((t, p) => (
            <div key={p} style={`display: flex; flex-wrap: wrap; ${p ? 'border-top: 1px solid #14241F' : ''}`}>
              <div style="flex: 1 1 320px; min-width: 0; box-sizing: border-box; padding: 24px; background: #C9CDC6; display: flex; flex-direction: column; gap: 20px">
                <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px">
                  <h3 style="margin: 0; font-size: 16px; font-weight: 600">Bản gốc{nhieu && `, trang ${p + 1}`}</h3>
                  <button type="button" class="nut nut-vien nut-vua" aria-pressed={khoanh} style={`min-height: 44px; padding: 4px 14px; ${khoanh ? 'background: #0E5A47; color: #FFFFFF' : ''}`} onClick={() => (datKhoanh(!khoanh), datVung(null), datVungMoi(null), datHinhChon(null))}>
                    {khoanh ? 'Thôi khoanh' : 'Khoanh vùng'}
                  </button>
                </div>
                {khoanh && <div style="font-weight: 600">Kéo một khung quanh hình vẽ còn sót, hoặc quanh vết bẩn bị đọc thành chữ.</div>}
                <div
                  onPointerDown={keoHop(p)}
                  onPointerMove={keoHop(p)}
                  onPointerUp={keoHop(p)}
                  onPointerCancel={keoHop(p)}
                  data-khoanh={p}
                  style={`position: relative; box-shadow: 0 8px 18px rgba(20,36,31,.25); ${khoanh ? 'touch-action: none; user-select: none; cursor: crosshair; outline: 3px solid #0E5A47' : ''}`}
                >
                  {(t.hinh || []).map((h, i) => (
                    <button
                      type="button"
                      key={`h${i}-${h.x0}`}
                      aria-label={`Hình ${i + 1}, ghép vào Word`}
                      aria-pressed={hinhChon?.p === p && hinhChon.i === i}
                      disabled={khoanh}
                      onClick={() => (datHinhChon(hinhChon?.p === p && hinhChon.i === i ? null : { p, i }), datVung(null), datVungMoi(null))}
                      style={`position: absolute; z-index: 1; left: ${(h.x0 / t.rong) * 100}%; top: ${(h.y0 / t.cao) * 100}%; width: ${((h.x1 - h.x0) / t.rong) * 100}%; height: ${((h.y1 - h.y0) / t.cao) * 100}%; box-sizing: border-box; padding: 0; border: 3px ${hinhChon?.p === p && hinhChon.i === i ? 'solid' : 'dashed'} #0E5A47; border-radius: 4px; background: transparent; opacity: 1`}
                    >
                      <span style="position: absolute; left: 0; top: 0; background: #0E5A47; color: #FFFFFF; font-size: 14px; line-height: 22px; padding: 0 7px">Hình</span>
                    </button>
                  ))}
                  {vungMoi?.p === p && (
                    <div aria-hidden="true" style={`position: absolute; z-index: 1; left: ${Math.min(vungMoi.h.x0, vungMoi.h.x1) * 100}%; top: ${Math.min(vungMoi.h.y0, vungMoi.h.y1) * 100}%; width: ${Math.abs(vungMoi.h.x1 - vungMoi.h.x0) * 100}%; height: ${Math.abs(vungMoi.h.y1 - vungMoi.h.y0) * 100}%; border: 3px solid #A32514; box-sizing: border-box`} />
                  )}
                  {hop?.p === p && (
                    <div aria-hidden="true" style={`position: absolute; z-index: 1; left: ${Math.min(hop.x0, hop.x1) * 100}%; top: ${Math.min(hop.y0, hop.y1) * 100}%; width: ${Math.abs(hop.x1 - hop.x0) * 100}%; height: ${Math.abs(hop.y1 - hop.y0) * 100}%; border: 2px solid #A32514; background: rgba(163,37,20,.15); box-sizing: border-box`} />
                  )}
                  <img draggable={false} src={t.anh} alt={`Ảnh trang ${p + 1}`} style="display: block; width: 100%; height: auto; background: #FFFFFF" />
                  {t.tu.map((w, i) => {
                    const on = xem && xem.p === p && ((i >= xem.a && i <= xem.b) || (!vung && seBo.has(i)));
                    return (
                      w.t &&
                      (w.nghi || on) && (
                        <div
                          key={i}
                          aria-hidden="true"
                          style={`position: absolute; left: ${(w.x0 / t.rong) * 100 - 0.4}%; top: ${(w.y0 / t.cao) * 100 - 0.25}%; width: ${((w.x1 - w.x0) / t.rong) * 100 + 0.8}%; height: ${((w.y1 - w.y0) / t.cao) * 100 + 0.5}%; box-sizing: border-box; border-radius: 2px; ${w.nghi ? 'background: #FFE14A; mix-blend-mode: multiply;' : ''} ${on ? 'outline: 2px solid #0E5A47' : ''}`}
                        />
                      )
                    );
                  })}
                </div>
              </div>
              <div style="flex: 1 1 320px; min-width: 0; box-sizing: border-box; padding: 24px; display: flex; flex-direction: column; gap: 20px">
                <div style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px">
                  <h3 style="margin: 0; font-size: 16px; font-weight: 600">Chữ nhận được{nhieu && `, trang ${p + 1}`}</h3>
                  {p === 0 && (
                    <span aria-live="polite" class="nho">
                      {con ? `Còn ${con} chỗ máy chưa chắc` : 'Không còn chỗ tô vàng'}
                    </span>
                  )}
                </div>
                <div style="font-family: Tinos, serif; font-size: 20px; line-height: 1.6; display: flex; flex-direction: column; gap: 2px">
                  {t.tu.length === 0 && <span class="nho">Trang này không có chữ.</span>}
                  {gomDong(t.tu).map((d) => (
                    <div key={d[0]} style="display: flex; flex-wrap: wrap; gap: 2px 1px">
                      {d.map((i, k) => {
                        const xa = k && t.tu[i].x0 - t.tu[d[k - 1]].x1 > 1.8 * t.tu[i].co; // sang cột khác
                        const w = t.tu[i];
                        const on = vung?.p === p && i >= vung.a && i <= vung.b;
                        return (
                          <button
                            type="button"
                            key={i}
                            id={`tu-${p}-${i}`}
                            class="tu"
                            aria-pressed={on}
                            aria-label={w.nghi ? `${w.t}, chưa chắc` : undefined}
                            title={w.tuHoc ? 'Máy tự xử lý theo những lần bạn đã soát' : undefined}
                            onClick={() => bam(p, i)}
                            style={(on ? 'background: #0E5A47; color: #FFFFFF' : w.nghi ? 'background: #FFE14A' : w.daSua || w.tuHoc ? 'background: #D5EBE1' : '') + (xa ? '; margin-left: 28px' : '')}
                          >
                            {w.t}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
          <div style="position: sticky; bottom: 0; background: #FFFFFF; border-top: 1px solid #14241F; padding: 16px 24px; display: flex; flex-direction: column; gap: 14px; box-shadow: 0 -8px 18px rgba(20,36,31,.08)">
            {vungMoi && (
              <div role="group" aria-label="Vùng vừa khoanh" style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
                <span style="flex: 1 0 100%; font-weight: 600">Vùng vừa khoanh là gì?</span>
                <button type="button" class="nut nut-xanh nut-vua" onClick={() => boVung(vungMoi.p, vungMoi.h, true)}>
                  Hình, ghép vào Word
                </button>
                <button type="button" class="nut nut-do nut-vua" onClick={() => boVung(vungMoi.p, vungMoi.h, false)}>
                  Không phải văn bản, bỏ đi
                </button>
                <button type="button" class="nut nut-vien nut-vua" onClick={() => datVungMoi(null)}>
                  Thôi
                </button>
              </div>
            )}
            {hinhChon && (
              <div role="group" aria-label="Hình đang chọn" style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
                <span style="flex: 1 0 100%; font-weight: 600">Hình này sẽ nằm đúng chỗ trong file Word.</span>
                <button type="button" class="nut nut-do nut-vua" onClick={() => boHinh(hinhChon)}>
                  Bỏ hình này
                </button>
                <button type="button" class="nut nut-vien nut-vua" onClick={() => datHinhChon(null)}>
                  Giữ lại
                </button>
              </div>
            )}
            {xem && (
              <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px 28px">
                <CatDoan trang={tl.trang[xem.p]} a={xem.a} b={xem.b} />
                {vung ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (nhap.trim()) thay(vung.p, vung.a, vung.b, nhap);
                    }}
                    style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 8px"
                  >
                    <label for="sua-chu" style="font-weight: 600">
                      Sửa “{chon(tl.trang[vung.p], vung.a, vung.b)}” thành:
                    </label>
                    <div style="display: flex; flex-wrap: wrap; gap: 10px">
                      <input
                        id="sua-chu"
                        ref={oNhap}
                        type="text"
                        autocomplete="off"
                        value={nhap}
                        onInput={(e) => datNhap(e.currentTarget.value)}
                        style="flex: 1 1 150px; min-width: 0; height: 48px; box-sizing: border-box; padding: 0 14px; border: 2px solid #14241F; border-radius: 6px; background: #FFFFFF; color: #14241F"
                      />
                      <button type="submit" class="nut nut-xanh nut-vua">
                        Lưu
                      </button>
                      <button type="button" class="nut nut-vien nut-vua" onClick={() => datVung(null)}>
                        Bỏ chọn
                      </button>
                      {nutKhongPhai}
                    </div>
                  </form>
                ) : (
                  <div role="group" aria-label="Từ đúng là" style="flex: 1 1 320px; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
                    <span style="flex: 1 0 100%">Từ đúng là:</span>
                    {luaChon.map((c) => (
                      <button type="button" key={c} class="nut nut-vien" onClick={() => thay(cho.p, cho.i, cho.i, c)} style="min-width: 72px; min-height: 44px; padding: 4px 14px">
                        {c}
                      </button>
                    ))}
                    <button
                      type="button"
                      class="nut nut-vien"
                      onClick={() => {
                        chonVung(cho.p, cho.i, cho.i, '');
                        requestAnimationFrame(() => oNhap.current?.focus());
                      }}
                      style="min-width: 72px; min-height: 44px; padding: 4px 14px"
                    >
                      Khác
                    </button>
                    {nutKhongPhai}
                  </div>
                )}
              </div>
            )}
            <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px">
              <button type="button" class="nut nut-den" disabled={dangXuat} onClick={xuat}>
                {nutXuat}
              </button>
              {soCu > 0 && (
                <button type="button" class="nut nut-vien" disabled={dangXuat} onClick={hoanTac}>
                  Hoàn tác
                </button>
              )}
              {laScan ? (
                <button type="button" class="nut nut-vien" disabled={dangXuat} onClick={() => bo(tl.id)}>
                  Quay lại scan
                </button>
              ) : hoiBo ? (
                <>
                  <button type="button" class="nut nut-do" onClick={() => bo(tl.id)}>
                    Bỏ, không lưu
                  </button>
                  <button type="button" class="nut nut-vien" onClick={() => datHoiBo(false)}>
                    Soát tiếp
                  </button>
                </>
              ) : (
                <button type="button" class="nut nut-vien" disabled={dangXuat} onClick={() => datHoiBo(true)}>
                  Huỷ
                </button>
              )}
              <span aria-live="polite" class="nho" style="flex: 1 1 220px">
                {bao || (con ? 'Nên xem chỗ tô vàng trước.' : 'Bấm vào chữ bất kỳ để sửa. Bấm tiếp chữ liền kề để chọn cả cụm.')}
              </span>
            </div>
          </div>
        </div>
        <DaHoc
          kho={kho}
          doi={(k) => {
            catKho(k);
            datKho(k);
          }}
        />
      </div>
    </section>
  );
}

/** Những chữ máy đã học, để xem và bỏ, và ô chọn có góp cho mọi người không. */
function DaHoc({ kho, doi }) {
  const ds = CC.dsDaHoc(kho);
  const [gop, datGopNay] = useState(coGop);
  const [chung, datChung] = useState(0);
  useEffect(() => void layChung().then((k) => datChung(Object.keys(k?.tu || {}).length)), []);
  return (
    <div style="display: flex; flex-direction: column; gap: 10px">
      <label style="display: flex; align-items: flex-start; gap: 12px; max-width: 44em; cursor: pointer">
        <input type="checkbox" checked={gop} onChange={(e) => (datGop(e.currentTarget.checked), datGopNay(e.currentTarget.checked))} style="flex: none; width: 24px; height: 24px; margin: 2px 0; accent-color: #0E5A47" />
        <span>
          <b>Góp chữ bạn soát để máy đọc đúng hơn cho mọi người</b>
          <span class="nho" style="display: block">Chỉ gửi từng chữ, kèm nhiều nhất một chữ đứng cạnh, khi bạn tải file Word về. Không gửi file, ảnh, chữ viết hoa như tên riêng, hay số.{chung > 0 ? ` Máy đang dùng ${chung.toLocaleString('vi-VN')} điều học từ mọi người.` : ''}</span>
        </span>
      </label>
      {ds.length ? <DanhSach ds={ds} kho={kho} doi={doi} /> : <p class="nho" style="margin: 0; max-width: 44em">Máy sẽ nhớ những chữ bạn soát khi bạn tải file về. Cùng một chữ được xác nhận nhiều lần thì lần sau máy tự làm đúng, không hỏi lại.</p>}
    </div>
  );
}

function DanhSach({ ds, kho, doi }) {
  const [hoi, datHoi] = useState(false);
  return (
    <details>
      <summary style="cursor: pointer; font-weight: 600; min-height: 44px; line-height: 44px">Máy đã học {ds.length} chữ trên thiết bị này</summary>
      <p class="nho" style="margin: 4px 0 14px; max-width: 44em">Chữ được xác nhận từ 2 lần trong cùng cụm từ, hoặc 3 lần ở những chỗ khác nhau, thì lần sau máy tự làm. Học nhầm chữ nào thì bấm Quên. Quên ở đây chỉ xoá trên thiết bị này.</p>
      <ul style="margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: 8px">
        {ds.slice(0, 200).map((e) => (
          <li key={e.ocr + e.dung} style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 4px 4px 14px; background: #FFFFFF; border: 1px solid #B9C9C2; border-radius: 6px">
            <span style="min-width: 0; overflow-wrap: anywhere">
              {e.ocr === e.dung ? <b>{e.dung}</b> : <>{e.ocr} → <b>{e.dung}</b></>} <span class="nho">{e.lan} lần</span>
            </span>
            <button
              type="button"
              class="nut nut-vua"
              style="border: 0; background: transparent; color: #A32514; min-height: 44px"
              aria-label={`Quên chữ ${e.dung}`}
              onClick={() => {
                const k = structuredClone(kho);
                CC.quenChu(k, e.ocr);
                doi(k);
              }}
            >
              Quên
            </button>
          </li>
        ))}
      </ul>
      <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px">
        {hoi ? (
          <>
            <button type="button" class="nut nut-do nut-vua" onClick={() => (doi(CC.taoKho()), datHoi(false))}>
              Quên cả {ds.length} chữ
            </button>
            <button type="button" class="nut nut-vien nut-vua" onClick={() => datHoi(false)}>
              Giữ lại
            </button>
          </>
        ) : (
          <button type="button" class="nut nut-do nut-vua" onClick={() => datHoi(true)}>
            Quên hết
          </button>
        )}
      </div>
    </details>
  );
}

function gomDong(tu) {
  const ra = [];
  let truoc;
  tu.forEach((w, i) => {
    if (!w.t) return;
    if (w.dong !== truoc) ra.push([]);
    ra[ra.length - 1].push(i);
    truoc = w.dong;
  });
  return ra;
}

/** Phóng to đúng chỗ đang hỏi trong ảnh gốc. */
function CatDoan({ trang, a, b }) {
  const tu = trang.tu.slice(a, b + 1).filter((w) => w.t && w.dong === trang.tu[a].dong);
  if (!tu.length) return null;
  const [x0, x1] = [Math.min(...tu.map((w) => w.x0)), Math.max(...tu.map((w) => w.x1))];
  const [y0, y1] = [Math.min(...tu.map((w) => w.y0)), Math.max(...tu.map((w) => w.y1))];
  const k = Math.min(3, 30 / Math.max(6, y1 - y0), 240 / Math.max(20, x1 - x0));
  return (
    <div aria-hidden="true" style="position: relative; flex: 0 1 320px; min-width: 220px; height: 72px; overflow: hidden; border: 1px solid #14241F; background: #C9CDC6">
      <img src={trang.anh} alt="" style={`position: absolute; max-width: none; width: ${trang.rong * k}px; left: calc(50% - ${((x0 + x1) / 2) * k}px); top: ${36 - ((y0 + y1) / 2) * k}px`} />
      <div style={`position: absolute; left: calc(50% - ${((x1 - x0) / 2) * k + 4}px); width: ${(x1 - x0) * k + 8}px; top: ${32 - ((y1 - y0) / 2) * k}px; height: ${(y1 - y0) * k + 8}px; box-sizing: border-box; border: 2px solid #0E5A47; border-radius: 3px`} />
    </div>
  );
}
