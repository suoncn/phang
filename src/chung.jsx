import './kieu.css';
import { EMAIL } from './cau-hinh.js';

export function DauTrang({ gopY }) {
  return (
    <header style="background: #0E5A47; color: #FFFFFF">
      <div class="giua" style="padding: 18px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 32px">
        <a href="/" style="font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 28px; line-height: 44px; color: #FFFFFF; text-decoration: none">Phẳng</a>
        <nav aria-label="Điều hướng chính" style="display: flex; flex-wrap: wrap; gap: 4px 28px">
          <a href="/gop-y" aria-current={gopY ? 'page' : undefined} style="color: #FFFFFF; line-height: 44px; text-decoration: none">Góp ý</a>
        </nav>
      </div>
    </header>
  );
}

export function ChanTrang() {
  return (
    <footer style="background: #14241F; color: #DCE8E2; padding: 28px 20px">
      <div class="giua" style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 32px; font-size: 15px">
        <span>Phẳng, công cụ giấy tờ dùng chung cho nhóm bạn</span>
        <span>
          Liên hệ: <a href={`mailto:${EMAIL}`} style="color: #DCE8E2">{EMAIL}</a>
        </span>
      </div>
    </footer>
  );
}
