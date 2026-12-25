import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useEffect, useRef, useState } from 'preact/hooks';
import { renderSVG } from 'uqr';
import { ChinhGoc } from './chinh-goc.jsx';
import { MayAnh, XemTrang } from './man-scan.jsx';
import { docTrangAnh, laHuy, loiDeHieu, taiVe, tenScan } from './tien-ich.js';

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

let soTrang = 0;
/** Trang giữ dạng tệp JPEG chứ không giữ canvas, để điện thoại chụp nhiều trang không hết bộ nhớ. */
async function dungTrang(goc, bonGoc, xoay = 0, xoaVat = true) {
  const r = await CC.xuLyTrang(goc, bonGoc, { toiDa: 3000, xoaVat });
  let c = r.canvas;
  for (let i = 0; i < xoay; i++) c = CC.xoay90(c);
  const anh = await CC.sangJpeg(c, 0.86);
  return { anh, url: URL.createObjectURL(anh), bonGoc, xoay, xoaVat, coVat: r.coVat };
}
const buong = (t) => [t?.url, t?.kq?.anh].forEach((u) => u && URL.revokeObjectURL(u));

/**
 * Phần scan trên điện thoại. Chọn PDF hay Word thì màn hình chụp bật lên; chụp xong xem lại rồi xuất.
 * Dù xuất loại nào, mỗi trang đều được làm phẳng ngay sau khi chụp và dùng chung bản phẳng đó.
 */
export function ScanDienThoai({ themSoat, dangSoat, veScan }) {
  const [loai, datLoai] = useState('');
  const [man, datMan] = useState(''); // '', 'may' (chụp), 'xem' (xem lại)
  const [trang, datTrang] = useState([]);
  const ds = useRef([]); // bản mới nhất của trang, cho các việc chạy ngầm
  const [thay, datThay] = useState(null); // mã trang đang scan lại
  const [chinh, datChinh] = useState(null); // trang đang chỉnh góc
  const [dau, datDau] = useState(0); // trang mở ra đầu tiên khi xem lại
  const [bao, datBao] = useState(null);
  const [dangXuat, datDangXuat] = useState(null);
  const [timChu, datTimChu] = useState(false); // PDF có lớp chữ để tìm và chép
  const [daXuat, datDaXuat] = useState(true);
  const [hoiXoa, datHoiXoa] = useState(false);
  const dung = useRef(null);
  const hang = useRef(Promise.resolve()); // các trang được làm phẳng lần lượt
  const henBao = useRef();
  const word = loai === 'word';

  const doi = (f) => datTrang((ds.current = f(ds.current)));
  const suaTrang = (ma, them) => doi((x) => x.map((t) => (t.ma === ma ? { ...t, ...them } : t)));
  const noi = (b, lau = 5000) => {
    clearTimeout(henBao.current);
    datBao(b);
    if (b && lau) henBao.current = setTimeout(() => datBao(null), lau);
  };

  useEffect(() => {
    if (!trang.length || daXuat) return;
    const canh = (e) => e.preventDefault();
    addEventListener('beforeunload', canh);
    return () => removeEventListener('beforeunload', canh);
  }, [trang.length, daXuat]);
  // Màn hình chụp che kín trang: khoá cuộn, và nút Quay lại của điện thoại thì đóng nó chứ không rời trang.
  const mo = !!man;
  const lui = useRef();
  const khung = useRef();
  lui.current = () => (chinh ? datChinh(null) : man === 'xem' ? datMan('may') : dong());
  useEffect(() => {
    if (!mo) return;
    document.documentElement.style.overflow = 'hidden';
    const truoc = document.activeElement;
    khung.current?.focus({ preventScroll: true });
    history.pushState({ scan: 1 }, '');
    let tuDong = true;
    const veTruoc = () => {
      tuDong = false;
      lui.current();
      // còn mở thì đặt lại mốc, để lần sau bấm Quay lại vẫn bắt được
      setTimeout(() => document.querySelector('.scan-toan') && (history.pushState({ scan: 1 }, ''), (tuDong = true)));
    };
    const phim = (e) => e.key === 'Escape' && lui.current();
    addEventListener('popstate', veTruoc);
    addEventListener('keydown', phim);
    return () => {
      document.documentElement.style.overflow = '';
      if (truoc?.isConnected) truoc.focus({ preventScroll: true });
      removeEventListener('popstate', veTruoc);
      removeEventListener('keydown', phim);
      if (tuDong && history.state?.scan) history.back();
    };
  }, [mo]);

  function dong() {
    datMan('');
    datThay(null);
    datChinh(null);
  }
  /** Làm phẳng một trang ở phía sau, người dùng cứ chụp tiếp. */
  const xuLy = (ma, { bonGoc, xoay = 0, xoaVat = true } = {}) => {
    const viec = hang.current.then(async () => {
      const t = ds.current.find((x) => x.ma === ma);
      if (!t) return;
      try {
        const c = await CC.moAnh(t.goc);
        let chuaChac = false;
        if (!bonGoc) {
          const m = await CC.timTrang(c);
          chuaChac = !(m && m.diem > (m.gay ? 0.5 : 0.58));
          bonGoc = m?.goc || CC.GOC_MAC_DINH;
        }
        const moi = await dungTrang(c, bonGoc, xoay, xoaVat);
        const con = ds.current.find((x) => x.ma === ma);
        if (!con) return URL.revokeObjectURL(moi.url);
        buong(con);
        suaTrang(ma, { ...moi, chuaChac, xuLy: false, kq: undefined, loi: '' });
      } catch (e) {
        suaTrang(ma, { xuLy: false, loi: loiDeHieu(e), bonGoc: bonGoc || CC.GOC_MAC_DINH, anh: ds.current.find((x) => x.ma === ma)?.anh || t.goc });
      }
    });
    hang.current = viec.catch(() => {});
    return viec;
  };
  async function chup(c) {
    const goc = await CC.sangJpeg(c, 0.92);
    const t = { ma: ++soTrang, goc, url: URL.createObjectURL(goc), xuLy: true, xoay: 0, xoaVat: true };
    datDaXuat(false);
    const k = thay === null ? -1 : ds.current.findIndex((x) => x.ma === thay);
    if (k >= 0) {
      buong(ds.current[k]);
      doi((x) => x.map((y, i) => (i === k ? t : y)));
      datThay(null);
      datDau(k);
      datMan('xem');
    } else doi((x) => [...x, t]);
    xuLy(t.ma);
  }
  const viec = {
    lai: (t) => (datThay(t.ma), datMan('may')),
    goc: (t) => datChinh(t),
    tai: (t, i) => taiVe(t.goc, `${tenScan()}-goc-trang-${i + 1}.jpg`),
    vat: (t) => (suaTrang(t.ma, { xuLy: true }), xuLy(t.ma, { bonGoc: t.bonGoc, xoay: t.xoay, xoaVat: !t.xoaVat })),
    async xoay(t) {
      const anh = await CC.sangJpeg(CC.xoay90(await CC.moAnh(t.anh)), 0.9);
      buong(t);
      suaTrang(t.ma, { anh, url: URL.createObjectURL(anh), xoay: (t.xoay + 1) % 4, kq: undefined });
    },
    xoa(t) {
      const i = ds.current.findIndex((x) => x.ma === t.ma);
      doi((x) => x.filter((y) => y.ma !== t.ma));
      if (!ds.current.length) datMan('may');
      noi({ chu: `Đã xoá trang ${i + 1}.`, nut: 'Hoàn tác', lam: () => (doi((x) => [...x.slice(0, i), t, ...x.slice(i)]), t.xuLy && xuLy(t.ma), datDau(i), datMan('xem'), noi(null)) });
    },
  };
  const xoaHet = () => {
    trang.forEach(buong);
    doi(() => []);
    datHoiXoa(false);
    datDaXuat(true);
    noi(null);
  };
  /** Đọc chữ mọi trang; trang đã đọc (và có thể đã sửa chữ) thì dùng lại. */
  async function docHet(signal) {
    const n = ds.current.length;
    for (let i = 0; i < n; i++) {
      const t = ds.current[i];
      if (t.kq) continue;
      const tienDo = (p) => signal.aborted || datDangXuat({ chu: `Đang đọc chữ, trang ${i + 1}/${n}`, phan: (i + p) / n });
      tienDo(0);
      suaTrang(t.ma, { kq: await docTrangAnh(CC, await CC.moAnh(t.anh), tienDo, signal) });
    }
    return ds.current.map((t) => t.kq);
  }
  async function xuat() {
    noi(null);
    dung.current = new AbortController();
    const { signal } = dung.current;
    const huy = new Promise((_, h) => signal.addEventListener('abort', () => h(Object.assign(new Error('huỷ'), { ma: 'huy' }))));
    huy.catch(() => {});
    try {
      datDangXuat({ chu: 'Đang làm phẳng các trang', phan: 0.05 });
      await Promise.race([hang.current, huy]);
      if (word) {
        const kq = await docHet(signal);
        if (!kq.some((t) => t.tu.length || t.hinh?.length)) noi({ chu: 'Không thấy chữ nào. Scan lại gần hơn, đủ sáng nhé.' });
        else {
          const ma = ds.current.map((t) => t.ma);
          const veScan = (sua) => {
            doi((x) => x.map((t) => (ma.includes(t.ma) ? { ...t, kq: sua[ma.indexOf(t.ma)] } : t)));
            datDau(0);
            datMan('xem');
          };
          dong();
          themSoat({ ten: tenScan(), trang: kq, veScan }, () => datDaXuat(true));
        }
      } else {
        const chu = timChu ? await docHet(signal) : undefined;
        datDangXuat({ chu: 'Đang tạo file PDF', phan: 0.95 });
        const f = await CC.anhSangPdf(ds.current.map((t) => t.anh), { chu });
        if (signal.aborted) throw Object.assign(new Error('huỷ'), { ma: 'huy' });
        taiVe(f, tenScan() + '.pdf');
        datDaXuat(true);
        noi({ chu: `File PDF ${ds.current.length} trang đã tải về máy.`, nut: 'Đóng', lam: () => (noi(null), dong()) }, 0);
      }
    } catch (e) {
      noi({ chu: laHuy(e) ? 'Đã huỷ. Các trang vẫn còn.' : loiDeHieu(e) });
    }
    dung.current = null;
    datDangXuat(null);
  }

  return (
    <div style="display: flex; flex-direction: column; gap: 24px">
      {dangSoat ? (
        <div style="background: #EDF5F1; border: 2px solid #0E5A47; border-radius: 6px; padding: 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 14px 24px">
          <div style="flex: 1 1 260px">
            <div style="font-weight: 600; font-size: 20px">Đang soát chữ {trang.length} trang</div>
            <div style="color: #3B4F47">Cần scan thêm hoặc scan lại thì quay lại đây. Chữ bạn đã sửa vẫn được giữ.</div>
          </div>
          <button type="button" class="nut nut-vien" onClick={veScan}>
            Quay lại scan
          </button>
          <a class="nut nut-xanh" href="#soat">
            Soát chữ tiếp
          </a>
        </div>
      ) : (
        <>
          <div role="group" aria-label="Loại file scan" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(290px, 100%), 1fr)); gap: 10px 16px">
            {['pdf', 'word'].map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => (datLoai(k), noi(null), datMan('may'))}
                aria-pressed={k === loai}
                style={`padding: 10px 18px; border-radius: 6px; font-weight: 600; font-size: 17px; min-height: 60px; text-align: left; border: 2px solid #0E5A47; background: ${k === loai ? '#0E5A47' : '#FFFFFF'}; color: ${k === loai ? '#FFFFFF' : '#0E5A47'}`}
              >
                Scan thành file {k === 'pdf' ? 'PDF' : 'Word'}
              </button>
            ))}
          </div>
          {trang.length === 0 ? (
            <p style="margin: 0; color: #3B4F47">Chọn loại file, camera sẽ tự mở. Lần đầu, trình duyệt sẽ hỏi quyền dùng camera, bấm Cho phép để bắt đầu.</p>
          ) : (
            <div style="background: #EDF5F1; border-radius: 6px; padding: 20px; display: flex; flex-direction: column; gap: 16px">
              <div style="font-weight: 600; font-size: 20px">Đã scan {trang.length} trang</div>
              <div style="display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px">
                {trang.map((t, i) => (
                  <button
                    type="button"
                    key={t.ma}
                    aria-label={`Xem trang ${i + 1}`}
                    onClick={() => (datDau(i), datLoai(loai || 'pdf'), datMan('xem'))}
                    style={`flex: none; width: 72px; height: 98px; padding: 0; border: 1px solid #14241F; border-radius: 4px; background: #FFFFFF url(${t.url}) center / cover`}
                  />
                ))}
              </div>
              <div style="display: flex; flex-wrap: wrap; gap: 10px">
                <button type="button" class="nut nut-xanh" onClick={() => (datLoai(loai || 'pdf'), datMan('may'))}>
                  Scan tiếp
                </button>
                {hoiXoa ? (
                  <>
                    <button type="button" class="nut nut-do" onClick={xoaHet}>
                      Xoá cả {trang.length} trang
                    </button>
                    <button type="button" class="nut nut-vien-den" onClick={() => datHoiXoa(false)}>
                      Giữ lại
                    </button>
                  </>
                ) : (
                  <button type="button" class="nut nut-do" onClick={() => datHoiXoa(true)}>
                    Scan lại từ đầu
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {mo && (
        <div ref={khung} tabIndex={-1} class="scan-toan" role="dialog" aria-modal="true" aria-label="Scan tài liệu">
          {/* Camera vẫn mở phía sau lúc xem lại, để quay ra chụp tiếp được ngay. */}
          <MayAnh loai={loai} trang={trang} scanLai={thay === null ? -1 : trang.findIndex((t) => t.ma === thay)} an={man !== 'may' || !!chinh} chup={chup} dong={dong} xem={() => (datDau(ds.current.length - 1), datMan('xem'))} thoiScanLai={() => (datDau(Math.max(0, trang.findIndex((t) => t.ma === thay))), datThay(null), datMan('xem'))} />
          {man === 'xem' && trang.length > 0 && (
            <div style={chinh ? 'display: none' : 'display: contents'}>
              <XemTrang loai={loai} trang={trang} dau={dau} chupTiep={() => datMan('may')} dong={dong} viec={viec} xuat={xuat} nutXuat={word ? 'Soát chữ' : 'Xuất PDF'} dangXuat={dangXuat} huyXuat={() => dung.current?.abort()} bao={bao} timChu={timChu} datTimChu={datTimChu} />
            </div>
          )}
          {chinh && (
            <ChinhGoc
              goc={chinh.goc}
              bonGoc={chinh.bonGoc}
              xoay={chinh.xoay}
              chuaThay={chinh.chuaChac}
              huy={() => datChinh(null)}
              xong={(bonGoc, xoay) => {
                suaTrang(chinh.ma, { xuLy: true });
                xuLy(chinh.ma, { bonGoc, xoay, xoaVat: chinh.xoaVat });
                datChinh(null);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
