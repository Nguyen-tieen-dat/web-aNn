# Thư viện tài liệu học tập — hướng dẫn triển khai

Bản này đã bỏ toàn bộ danh sách tài liệu mẫu. Tài liệu được tải lên và lưu bằng Netlify Blobs; khách truy cập chỉ có quyền xem/tải tài liệu. Các thao tác tải lên, đổi tên và xoá đều được kiểm tra ở máy chủ.

## Tài khoản quản trị

Tạo các biến môi trường trong **Netlify → Site configuration → Environment variables**:

- `ADMIN_USERNAME` = `admin`
- `ADMIN_KEY` = giá trị bí mật mạnh do bạn tự chọn (không ghi giá trị này vào GitHub hoặc bất kỳ tệp nào trong repository)
- `DOCS_MAX_BYTES` = `5242880` (tuỳ chọn; mặc định 5 MiB, để dưới giới hạn request của Functions)

Không ghi mật khẩu vào mã nguồn. Khi muốn đổi mật khẩu, thay giá trị `ADMIN_KEY` trên Netlify rồi deploy lại. Tên đăng nhập có thể đổi bằng `ADMIN_USERNAME`.

## Deploy

1. Giải nén gói triển khai, đưa các tệp bên trong (đặc biệt `index.html`, `netlify.toml` và `netlify/`) vào thư mục gốc của repository Git rồi kết nối repository với Netlify.
2. Đặt các biến môi trường nêu trên.
3. Deploy site. Netlify sẽ cài `@netlify/blobs`, triển khai các Function `docs.mjs` và `visits.mjs`, cùng các route `/api/docs` và `/api/visits`.
4. Mở site qua HTTPS, đăng nhập tài khoản quản trị để tải tệp lên. Không mở `index.html` trực tiếp từ máy tính vì API cần máy chủ.

Thư viện lưu trữ dùng Netlify Blobs, nên danh sách/tệp sẽ tồn tại sau khi deploy mới. Các trình xem DOCX/XLSX/PPTX/PDF hiện dùng thư viện CDN như bản gốc.

## Nhật ký truy cập

Sau khi cập nhật phiên bản này, ứng dụng ghi lại thời điểm, trang được mở và mã phiên ngẫu nhiên lưu trong session của trình duyệt. Không thu thập tên thật hoặc IP trong nhật ký ứng dụng. Quản trị viên đăng nhập rồi bấm biểu tượng đồng hồ trên thanh đầu trang để xem. Nhật ký tự giữ tối đa 90 ngày và 2.000 lượt gần nhất.

## Quyền và giới hạn

- Người xem có thể xem danh sách và mở/tải tài liệu, không thể thực hiện thao tác quản trị.
- Quản trị viên có thể tải lên, đổi tên tiêu đề tài liệu, và xoá tệp.
- “Đổi tên” thay đổi tiêu đề hiển thị; không chỉnh sửa nội dung bên trong Word/Excel/PDF ngay trên trang.
- Mật khẩu gửi tới Function qua HTTPS dưới dạng header để xác thực; không dùng mật khẩu này ở nơi khác. Có thể đổi ngay sau lần đăng nhập đầu tiên bằng cách thay `ADMIN_KEY` trên Netlify.
