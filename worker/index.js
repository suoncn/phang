// Phần chạy trên Cloudflare: nhận góp ý, và giữ những chữ nhiều người cùng dạy cho máy.
// Giấy tờ, ảnh chụp, tên file của người dùng không bao giờ gửi tới đây.
import { gopY } from './gop-y.js';
import { hoc } from './hoc.js';
import { tra } from './tra.js';

const DUONG = { '/api/gop-y': gopY, '/api/hoc': hoc };

export default {
  async fetch(yc, env, ctx) {
    const u = new URL(yc.url);
    const f = DUONG[u.pathname];
    return f ? f(yc, env, ctx, u) : tra(404, { loi: 'Không có đường dẫn này.' });
  },
};
