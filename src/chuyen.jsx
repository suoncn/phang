import * as CC from 'cong-cu-doc-chuyen-dinh-dang-tai-lieu';
import { useRef, useState } from 'preact/hooks';
import { CO_TOI_DA, SO_ANH_TOI_DA } from './cau-hinh.js';
import { boDuoi, coChu, docTrangAnh, kieuTep, laHuy, loiDeHieu, taiVe } from './tien-ich.js';

const TEN = { pdf: 'PDF', word: 'Word', anh: 'Ảnh' };
const DUOC = { word: ['pdf'], pdf: ['word'], anh: ['pdf', 'word'] };
const NHAN = { word: '.doc,.docx', pdf: '.pdf', anh: '.jpg,.jpeg,.png,.webp' };
const LOAI = { word: 'Nhận file DOC, DOCX', pdf: 'Nhận file PDF', anh: 'Nhận ảnh JPG, PNG' };
const THA = { word: 'Thả tài liệu vào đây', pdf: 'Thả tài liệu vào đây', anh: 'Thả ảnh vào đây' };
const TRONG_DOI = {
  'word-pdf': 'Kết quả thường rất sát bản gốc. Văn bản cũ dùng font VNI hoặc .VnTime cần xem lại sau khi chuyển. Lần đầu, máy tải bộ chuyển đổi khoảng 58 MB, những lần sau dùng được ngay.',
  'pdf-word': 'Chữ sửa được. Bảng và bố cục phức tạp có thể lệch so với bản gốc. PDF chụp từ giấy thì máy đọc chữ, rồi bạn soát lại ở phần bên dưới.',
  'anh-pdf': 'Mỗi ảnh thành một trang, ghép chung vào một file PDF.',
  'anh-word': 'Máy đọc chữ trong ảnh. Bạn soát lại ở phần bên dưới trước khi tải về.',
};

export function Chuyen({ themSoat }) {
  const [tu, datTu] = useState('anh');
  const [thanh, datThanh] = useState('word');
  const [dang, datDang] = useState(null); // {ten, buoc, phan}
  const [kq, datKq] = useState([]);
  const [keo, datKeo] = useState(false);
  const lan = useRef(0);
  const dung = useRef(null); // AbortController của việc đang đọc chữ

  const chonTu = (k) => {
    datTu(k);
    if (!DUOC[k].includes(thanh)) datThanh(DUOC[k][0]);
  };

  async function nhan(ds) {
    if (!ds.length || dang) return;
    const id = ++lan.current;
    // Thả nhầm loại thì tự đổi nút "Chuyển từ" cho đúng, khỏi bắt người dùng làm lại.
    const loai = kieuTep(ds[0]) || tu;
    let den = thanh;
    if (loai !== tu) {
      datTu(loai);
      if (!DUOC[loai].includes(den)) den = DUOC[loai][0];
      datThanh(den);
    }
    const ra = [];
    const them = (x) => {
      ra.push({ id: `${id}-${ra.length}`, ...x });
      datKq([...ra]);
    };
    datKq([]);
    dung.current = new AbortController();
    const tinHieu = dung.current.signal;
    let tep = [];
    for (const t of ds) {
      const k = kieuTep(t);
      if (k !== loai) them({ ten: t.name, loi: k ? `File này không phải ${TEN[loai]}. Chuyển riêng từng loại nhé.` : 'Chỉ nhận Word, PDF, ảnh JPG hoặc PNG.' });
      else if (!t.size) them({ ten: t.name, loi: 'File trống.' });
      else if (t.size > CO_TOI_DA[k]) them({ ten: t.name, loi: `File nặng ${coChu(t.size)}, quá mức ${coChu(CO_TOI_DA[k])}.` });
      else tep.push(t);
    }
    if (loai === 'anh' && tep.length > SO_ANH_TOI_DA) {
      them({ ten: `${tep.length} ảnh`, loi: `Mỗi lần chuyển tối đa ${SO_ANH_TOI_DA} ảnh.` });
      tep = [];
    }
    try {
      if (loai === 'anh' && tep.length) {
        const ten = boDuoi(tep[0].name);
        const nhom = tep.length > 1 ? `${tep.length} ảnh` : tep[0].name;
        try {
          if (den === 'pdf') {
            const f = await CC.anhSangPdf(tep, { tienDo: (p) => datDang({ ten: nhom, buoc: `Đang ghép trang ${p.trang}/${p.tong}`, phan: p.trang / p.tong }) });
            them({ ten: ten + '.pdf', tep: f });
          } else {
            const trang = [];
            for (let i = 0; i < tep.length; i++) {
              const bao = (p) => datDang({ ten: nhom, huy: true, buoc: tep.length > 1 ? `Đang đọc chữ, ảnh ${i + 1}/${tep.length}` : 'Đang đọc chữ', phan: (i + p) / tep.length });
              bao(0);
              trang.push(await docTrangAnh(CC, await CC.donAnh(await CC.moAnh(tep[i])), bao, tinHieu));
            }
            soat({ ten, trang }, them);
          }
        } catch (e) {
          them({ ten: nhom, loi: laHuy(e) ? 'Đã huỷ.' : loiDeHieu(e) });
        }
      }
      if (loai !== 'anh')
        for (const t of tep) {
          datDang({ ten: t.name, buoc: 'Đang mở file', phan: 0 });
          try {
            if (loai === 'word') {
              const f = await CC.wordSangPdf(t, {
                tienDo: ({ buoc, phan }) =>
                  datDang({
                    ten: t.name,
                    buoc: buoc === 'tai' ? `Đang tải bộ chuyển đổi ${Math.round(phan * 100)}%` : buoc === 'mo' ? 'Đang khởi động bộ chuyển đổi' : 'Đang chuyển sang PDF',
                    phan: buoc === 'tai' ? phan * 0.8 : buoc === 'mo' ? 0.85 : 0.95,
                  }),
              });
              them({ ten: boDuoi(t.name) + '.pdf', tep: f });
            } else {
              const r = await CC.pdfSangWord(t, { tienDo: (p) => datDang({ ten: t.name, buoc: `Đang đọc trang ${p.trang}/${p.tong}`, phan: p.trang / p.tong }) });
              if (r.kieu === 'word') them({ ten: boDuoi(t.name) + '.docx', tep: r.tep });
              else {
                const trang = [];
                try {
                  for (let i = 0; i < r.soTrang; i++) {
                    const bao = (p) => datDang({ ten: t.name, huy: true, buoc: `File này là bản scan. Đang đọc chữ, trang ${i + 1}/${r.soTrang}`, phan: (i + p) / r.soTrang });
                    bao(0);
                    trang.push(await docTrangAnh(CC, await r.layTrang(i), bao, tinHieu));
                  }
                } finally {
                  r.dong();
                }
                soat({ ten: boDuoi(t.name), trang }, them);
              }
            }
          } catch (e) {
            them({ ten: t.name, loi: laHuy(e) ? 'Đã huỷ.' : loiDeHieu(e) });
            if (laHuy(e)) break;
          }
        }
    } finally {
      datDang(null);
    }
  }
  function soat(tl, them) {
    if (!tl.trang.some((t) => t.tu.length || t.hinh?.length)) return them({ ten: tl.ten, loi: 'Không thấy chữ nào trong ảnh. Chụp lại gần hơn, đủ sáng rồi thử lại.' });
    themSoat(tl);
    them({ ten: tl.ten, soat: true });
  }

  const nutChon = (bat, tat) =>
    `min-height: 52px; padding: 10px 18px; border-radius: 6px; font-weight: 600; font-size: 17px; border: 2px solid ${tat ? '#D3DCD8' : '#0E5A47'}; background: ${bat ? '#0E5A47' : tat ? '#F1F4F2' : '#FFFFFF'}; color: ${bat ? '#FFFFFF' : tat ? '#8A9892' : '#0E5A47'}`;
  const nhanNut = tu === 'anh' ? 'Tải ảnh lên' : 'Tải tài liệu lên';

  return (
    <>
      <div style="display: flex; flex-wrap: wrap; gap: 32px 48px; align-items: stretch">
        <div style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 28px">
          <div role="group" aria-label="Chuyển từ" style="display: flex; flex-direction: column; gap: 10px">
            <div style="font-weight: 600; font-size: 20px">Chuyển từ:</div>
            <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px">
              {['pdf', 'word', 'anh'].map((k) => (
                <button type="button" key={k} disabled={!!dang} onClick={() => chonTu(k)} aria-pressed={k === tu} style={nutChon(k === tu)}>
                  {TEN[k]}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Thành" style="display: flex; flex-direction: column; gap: 10px">
            <div style="font-weight: 600; font-size: 20px">Thành:</div>
            <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px">
              {['pdf', 'word'].map((k) => {
                const tat = !DUOC[tu].includes(k);
                return (
                  <button type="button" key={k} disabled={tat || !!dang} onClick={() => datThanh(k)} aria-pressed={k === thanh} style={nutChon(k === thanh, tat)}>
                    {TEN[k]}
                  </button>
                );
              })}
            </div>
          </div>
          <p style="margin: 0; color: #3B4F47">{TRONG_DOI[`${tu}-${thanh}`]}</p>
        </div>
        <label
          class={'tha' + (keo ? ' dang-keo' : '')}
          onDragOver={(e) => (e.preventDefault(), datKeo(true))}
          onDragLeave={() => datKeo(false)}
          onDrop={(e) => {
            e.preventDefault();
            datKeo(false);
            nhan([...e.dataTransfer.files]);
          }}
          style={`position: relative; flex: 1.4 1 340px; min-width: 0; min-height: 290px; box-sizing: border-box; padding: 32px 24px; border: 2px dashed #0E5A47; border-radius: 6px; background-color: ${keo ? '#FFF6C2' : '#EDF5F1'}; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 14px; cursor: ${dang ? 'progress' : 'pointer'}`}
        >
          <svg aria-hidden="true" width="52" height="60" viewBox="0 0 52 60" fill="none" stroke="#0E5A47" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
            <path d="M4 3h29l15 15v39H4z" fill="#FFFFFF" />
            <path d="M33 3v15h15" />
            <path d="M26 47V28M18 36l8-8 8 8" />
          </svg>
          <span style="font-weight: 600; font-size: 20px; text-wrap: balance; overflow-wrap: anywhere">{dang ? dang.ten : THA[tu]}</span>
          <span role="status" style="color: #3B4F47">
            {dang ? dang.buoc : LOAI[tu]}
          </span>
          {dang ? (
            <div class="thanh" role="progressbar" aria-label="Tiến độ" aria-valuenow={Math.round(dang.phan * 100)} aria-valuemin="0" aria-valuemax="100">
              <div style={`width: ${Math.max(3, dang.phan * 100)}%`} />
            </div>
          ) : (
            <span style="background: #0E5A47; color: #FFFFFF; font-weight: 600; padding: 11px 24px; border-radius: 6px">{nhanNut}</span>
          )}
          <input
            type="file"
            multiple
            disabled={!!dang}
            accept={NHAN[tu]}
            aria-label={nhanNut}
            onChange={(e) => {
              const ds = [...e.currentTarget.files];
              e.currentTarget.value = '';
              nhan(ds);
            }}
            style={`position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: ${dang ? 'progress' : 'pointer'}`}
          />
          {dang?.huy && (
            <button type="button" class="nut nut-vien nut-vua" style="position: relative" onClick={(e) => (e.preventDefault(), dung.current.abort())}>
              Huỷ
            </button>
          )}
        </label>
      </div>
      {kq.length > 0 && (
        <ul aria-label="Kết quả" aria-live="polite" style="margin: 0; padding: 0; list-style: none; border-top: 2px solid #14241F">
          {kq.map((k) => (
            <li key={k.id} style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; padding: 16px 0; border-bottom: 1px solid #B9C9C2">
              <div style="flex: 1 1 260px; min-width: 0">
                <div style="font-weight: 600; font-size: 20px; overflow-wrap: anywhere">{k.ten}</div>
                <div style={`color: ${k.loi ? '#A32514' : '#3B4F47'}`}>{k.loi || (k.soat ? 'Đọc xong. Soát chữ ở phần bên dưới rồi tải về.' : `Đã chuyển xong, ${coChu(k.tep.size)}`)}</div>
              </div>
              {k.tep && (
                <button type="button" class="nut nut-xanh" onClick={() => taiVe(k.tep, k.ten)}>
                  Tải về
                </button>
              )}
              {k.soat && (
                <a class="nut nut-xanh" href="#soat">
                  Soát chữ
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
