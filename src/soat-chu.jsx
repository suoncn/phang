import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { loiDeHieu, taiVe } from './tien-ich.js';

const chon = (t, a, b) =>
  t.tu
    .slice(a, b + 1)
    .map((w) => w.t)
    .filter(Boolean)
    .join(' ');

/** Phần soát chữ. ds: các tài liệu đang chờ soát; sua(id, trang) lưu lại sau mỗi lần sửa. */
export function SoatChu({ ds, sua, nutXuat }) {
  const [ma, datMa] = useState(null);
  const tl = ds.find((d) => d.id === ma) || ds[ds.length - 1];
  const [vung, datVung] = useState(null); // {p, a, b}
  const [nhap, datNhap] = useState('');
  const [bao, datBao] = useState('');
  const [dangXuat, datDangXuat] = useState(false);
  const [vuaSua, datVuaSua] = useState(false);
  const oNhap = useRef();
  useEffect(() => (datVung(null), datBao('')), [tl.id]);

  let cho = null;
  let con = 0;
  tl.trang.forEach((t, p) => t.tu.forEach((w, i) => w.nghi && w.t && (con++, (cho ??= { p, i }))));
  const xem = vung ? { p: vung.p, a: vung.a, b: vung.b } : cho ? { p: cho.p, a: cho.i, b: cho.i } : null;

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
    if (moi.length === cu.length) cu.forEach((i, k) => (tu[i] = { ...tu[i], t: moi[k], nghi: false, daSua: true }));
    else {
      const cuoi = tu[cu[cu.length - 1]];
      cu.forEach((i, k) => (tu[i] = { ...tu[i], t: k ? '' : moi.join(' '), nghi: false, daSua: true }));
      if (cuoi.dong === tu[cu[0]].dong) tu[cu[0]].x1 = cuoi.x1;
    }
    sua(tl.id, tl.trang.map((t, k) => (k === p ? { ...t, tu } : t)));
    datVung(null);
    datBao('');
    datVuaSua(true);
  };

  async function xuat() {
    datDangXuat(true);
    datBao('Đang tạo file Word');
    try {
      taiVe(await CC.chuSangWord(tl.trang), tl.ten + '.docx');
      datBao('Đã tải về. File nằm trong mục tải xuống của máy.');
      sua(tl.id, tl.trang, true);
    } catch (e) {
      datBao(loiDeHieu(e));
    }
    datDangXuat(false);
  }

  const tuCho = cho && tl.trang[cho.p].tu[cho.i];
  const luaChon = tuCho ? [...new Set([...(tuCho.ganNhu ? tuCho.goiY.slice(0, 2) : tuCho.goiY), tuCho.t])] : [];
  const nhieu = tl.trang.length > 1;

  return (
    <section id="soat" style="background: #EDF5F1; padding: 88px 20px">
      <div class="giua" style="display: flex; flex-direction: column; gap: 36px">
        <div style="display: flex; flex-direction: column; gap: 14px; max-width: 700px">
          <h2 class="to">Soát chữ trước khi tải về</h2>
          <p style="margin: 0">Máy dễ đọc nhầm dấu tiếng Việt. Những chỗ chưa chắc được tô vàng, đặt cạnh bản gốc để bạn so và chọn lại. Chữ sai mà máy không nhận ra, bạn bấm vào để sửa.</p>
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
                <h3 style="margin: 0; font-size: 16px; font-weight: 600">Bản gốc{nhieu && `, trang ${p + 1}`}</h3>
                <div style="position: relative; box-shadow: 0 8px 18px rgba(20,36,31,.25)">
                  <img src={t.anh} alt={`Ảnh trang ${p + 1}`} style="display: block; width: 100%; height: auto; background: #FFFFFF" />
                  {t.tu.map((w, i) => {
                    const on = xem && xem.p === p && i >= xem.a && i <= xem.b;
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
                            onClick={() => bam(p, i)}
                            style={(on ? 'background: #0E5A47; color: #FFFFFF' : w.nghi ? 'background: #FFE14A' : w.daSua ? 'background: #D5EBE1' : '') + (xa ? '; margin-left: 28px' : '')}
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
                  </div>
                )}
              </div>
            )}
            <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px">
              <button type="button" class="nut nut-den" disabled={dangXuat} onClick={xuat}>
                {nutXuat}
              </button>
              <span aria-live="polite" class="nho" style="flex: 1 1 220px">
                {bao || (con ? 'Nên xem chỗ tô vàng trước.' : 'Bấm vào chữ bất kỳ để sửa. Bấm tiếp chữ liền kề để chọn cả cụm.')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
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
