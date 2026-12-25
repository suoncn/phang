# Phẳng

Trang web chuyển định dạng và scan tài liệu, miễn phí cho bạn bè và người thân.

- **Word sang PDF**: nhận DOC, DOCX.
- **PDF sang Word**: PDF có chữ thì chuyển thẳng; PDF scan thì đọc chữ rồi soát lại.
- **Ảnh sang PDF, ảnh sang Word**: nhận JPG, PNG.
- **Scan bằng điện thoại**: tự nhận mép giấy, chỉ lấy một trang khi sách mở, làm phẳng trang cong, xoá ngón tay và vật che ở mép, làm rõ chữ, xuất PDF hoặc Word. Đang soát chữ vẫn quay lại scan thêm được.
- **Soát chữ**: chọn lại chữ máy đọc chưa chắc, loại vùng không phải văn bản, hoàn tác.
- **Tự học**: chữ được soát nhiều lần thì lần sau máy tự làm đúng, xem và xoá ở cuối phần soát chữ.
- **Học chung**: chữ đã soát được góp lại cho mọi người. Máy chủ chỉ giữ từng chữ kèm nhiều nhất một chữ đứng cạnh, và số người xác nhận; không có file, ảnh, tên riêng, số, hay ai đã gửi. Hai người cùng sửa giống nhau thì thành gợi ý, từ ba người thì máy tự sửa. Người dùng tắt được.
- **Góp ý**: lưu trên Cloudflare, có thể báo thêm qua email.

Mọi việc xử lý giấy tờ chạy ngay trong trình duyệt của người dùng. Máy chủ chỉ phát trang và nhận góp ý.

Phần chuyển đổi nằm ở kho riêng: [công cụ đọc chuyển định dạng tài liệu](https://github.com/suoncn/cong-cu-doc-chuyen-dinh-dang-tai-lieu).

## Đưa lên Cloudflare

Gói miễn phí là đủ.

1. Vào [Cloudflare](https://dash.cloudflare.com), mở **Workers & Pages**, bấm **Create application**, chọn **GitHub**.
2. Cho Cloudflare quyền đọc kho `phang`, rồi chọn kho đó.
3. Điền:
   - Tên dự án: `phang` (phải trùng `name` trong `wrangler.jsonc`)
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
4. Bấm nút đưa lên và chờ vài phút. Trang có địa chỉ dạng `phang.<tên tài khoản>.workers.dev`.

Từ đó, mỗi lần nhánh `main` trên GitHub thay đổi, Cloudflare tự cập nhật trang.

**Gắn tên miền**: mở dự án `phang`, vào phần tên miền và thêm tên của bạn. Không phải sửa mã, mã QR tự theo địa chỉ mới.

## Đọc góp ý

Trong Cloudflare, mở mục **D1**, chọn cơ sở dữ liệu có tên bắt đầu bằng `phang`, mở bảng `gop_y`. Bảng xuất hiện sau góp ý đầu tiên.

Chữ học chung nằm ở bảng `chu_chung` cùng chỗ đó: `khoa` là chữ máy đọc (dấu `<` và `>` cho biết có kèm chữ đứng trước hay sau), `dung` là chữ đúng, `so` là số người xác nhận. Thấy chữ nào sai thì xoá dòng đó, trong vòng một giờ các máy sẽ thôi dùng.

Muốn nhận thêm qua email nhacobaonguoi@gmail.com:

1. Tạo tài khoản [Resend](https://resend.com) **bằng chính email đó** (chưa có tên miền thì Resend chỉ gửi được tới email của chủ tài khoản) và tạo một API key.
2. Trong dự án `phang` trên Cloudflare, thêm một biến loại **Secret** tên `RESEND_API_KEY`. Không ghi khoá này vào mã nguồn.

## Sửa trang

| Muốn sửa | Mở file |
|---|---|
| Email liên hệ, giới hạn cỡ file | `src/cau-hinh.js` |
| Email nhận góp ý | `wrangler.jsonc` |
| Trang chủ | `src/trang-chu.jsx` |
| Khung chuyển file | `src/chuyen.jsx` |
| Phần scan: chụp và xem lại, kéo góc | `src/scan.jsx`, `src/man-scan.jsx`, `src/chinh-goc.jsx` |
| Phần soát chữ | `src/soat-chu.jsx` |
| Nơi cất chữ đã học | `src/kho-hoc.js` |
| Trang góp ý, phần nhận góp ý | `src/trang-gop-y.jsx`, `worker/gop-y.js` |
| Học chung, phần máy chủ | `worker/hoc.js` |

Chạy trên máy (Node 22 trở lên):

```bash
npm install
npm run dev
```

Thử trước khi đưa lên (lần đầu cần `npx playwright install chromium`):

```bash
npm run build && npm test
```

## Lấy bản mới của công cụ

Trang trỏ vào đúng một commit của kho công cụ, nên sửa công cụ chưa làm trang thay đổi ngay. Muốn dùng bản mới, mở danh sách commit của kho công cụ, chép mã đầy đủ của commit cần dùng rồi chạy:

```bash
npm install https://codeload.github.com/suoncn/cong-cu-doc-chuyen-dinh-dang-tai-lieu/tar.gz/<mã commit>
```

Rồi lưu cả `package.json` lẫn `package-lock.json` lên GitHub.

## Giới hạn đã biết

- Word sang PDF: lần đầu mỗi máy tải khoảng 58 MB và cần chừng 1 GB bộ nhớ. Điện thoại yếu có thể không chạy nổi, nên dùng máy tính.
- Văn bản cũ gõ bằng font VNI hoặc .VnTime có thể sai chữ.
- Đọc chữ trong ảnh không giữ chữ đậm, nghiêng; chữ viết tay sai nhiều.
- Chữ bị ngón tay che thì mất hẳn, phải chụp lại. Trang ít chữ hoặc chữ xoay ngang thì không làm phẳng được.
- Trình duyệt trong Zalo, Facebook có thể không cho mở camera. Trang sẽ nhắc mở bằng Chrome hoặc Safari.

## Giấy phép

MIT. Các thành phần của bên khác giữ giấy phép riêng, xem kho công cụ.
