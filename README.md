# InkFlow · Hợp đồng điện tử

**Tính năng chính** là tạo hợp đồng nhiều PDF, ghi nhận phí theo số tệp và tự ký bằng mẫu vẽ tay. Đây là bản học tập. Chỉ dùng dữ liệu giả. Chưa có thanh toán thật, chứng thư số hoặc xác thực danh tính thực tế.

## Chạy cục bộ

Dùng Node.js 22, npm và MySQL 8. Tạo CSDL mới bằng tài khoản MySQL có quyền tạo bảng, sửa bảng và đọc ghi dữ liệu.

```sql
CREATE DATABASE inkflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Từ thư mục gốc trong PowerShell, chạy

```powershell
npm install
Copy-Item server/.env.example server/.env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Chỉ sao chép mẫu khi chưa có .env. Đặt DB_NAME=inkflow, DB_USER và DB_PASSWORD theo MySQL cục bộ. Dán chuỗi ngẫu nhiên vừa tạo vào JWT_SECRET. Tự đặt DEMO_PASSWORD dài 8–72 ký tự. Nếu mysql2 báo PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED, đặt DB_PUBLIC_KEY_PATH đến bản public_key.pem tin cậy của MySQL (xem thư mục qua SHOW VARIABLES LIKE 'datadir'). Đây là lý do thêm tùy chọn vào config/env.js. Không dùng khóa riêng. Giữ cổng 4000 và 5173 theo proxy của base.

```powershell
npm run migrate
npm run seed
npm run dev
```

Mở http://localhost:5173. Tài khoản user@inkflow.test và admin@inkflow.test dùng chung DEMO_PASSWORD, chỉ dành cho học tập. Giữ nguyên mật khẩu khi chạy lại seed. Không đưa .env lên Git. Migration 002 được giữ để tương thích lịch sử, bảng items cũ không được sử dụng.

## Demo

1. Đăng nhập user, mở Chữ ký, tạo mẫu bằng chuột hoặc cảm ứng. Tạo nhãn Dự án.
2. Vào Tạo hợp đồng (/contracts/new), nhập mã, tên, loại và các bên ký. Chọn docs/demo.pdf và một PDF khác. PDF.js (pdfjs-dist) hiển thị từng trang ngay trên trình duyệt. Kéo người ký lên trang hoặc chọn người rồi nhấn lên PDF. Mỗi bên và mỗi file cần ít nhất một chân ký. Kiểm tra phí 5.000 đ/PDF rồi xác nhận. Xóa mềm không hoàn phí.
3. Chọn Xem và ký, chọn mẫu riêng cho từng bên rồi xác nhận ký mô phỏng và tải bản đã ký. Với hợp đồng mời đối tác, từng người tự ký qua liên kết trong thư. Hợp đồng cũ chưa có chân ký vẫn dùng góc dưới bên phải trang cuối.
4. Mở tên tài khoản để xem email, vai trò và đăng xuất. Admin có thêm thống kê tổng hợp và chỉ mở được PDF của mình.
5. Thử PDF hỏng, ký lại qua API (409), đọc hợp đồng khác chủ (404) và xem thống kê hệ thống bằng user (403).

## Chọn chữ ký

Mẫu đầu tiên trong mục **Chữ ký** là mẫu mặc định. Chọn **Đặt làm mặc định** để đổi mẫu. Khi ký, bạn có thể dùng mẫu mặc định, chọn mẫu khác hoặc chọn **Vẽ chữ ký**. Chữ ký vẽ trực tiếp chỉ áp dụng cho lần ký này. Nếu chưa lưu mẫu nào, ô vẽ sẽ mở sẵn.

## Khách hàng và bên ký

Mở **Khách hàng** để thêm, tìm, sửa hoặc xóa khách hàng của tài khoản hiện tại. Mỗi khách hàng có tên, người đại diện ký và thông tin liên hệ tùy chọn. Khi tạo hoặc sửa bản nháp, chọn đối tác từ **Khách hàng** hoặc **Người dùng**. Nút **Thêm khách hàng** ngay tại từng bên sẽ chọn khách hàng vừa tạo. Nếu thông tin bên ký đã thay đổi, hãy chọn lại khi mở bản nháp. Khi chọn **Thực hiện luồng ký**, mỗi tài khoản đối tác nhận một email. Bản nháp và thao tác thêm khách hàng riêng chưa gửi thư. Bên nhập thủ công do chủ hợp đồng ký.

### Gửi thư mời ký

Chạy npm run migrate và cấu hình server/.env theo server/.env.example. Đặt CLIENT_ORIGIN là địa chỉ HTTPS công khai của giao diện, phục vụ cả /api qua reverse proxy và chuyển các đường dẫn /sign/* về index.html. Khai báo SMTP_HOST, SMTP_PORT (587 STARTTLS hoặc 465 TLS), SMTP_USER, SMTP_PASSWORD và SMTP_FROM rồi khởi động lại server. Không đưa mật khẩu vào Git. Nếu thư lỗi, hợp đồng vẫn ở Đang xử lý. Chọn **Xem và ký → Gửi lại lời mời** để gửi liên kết mới cho các bên chưa ký.

Email là tên đăng nhập. Tài khoản mới cần mật khẩu tạm và liên kết trong thư để đặt mật khẩu riêng. Tài khoản cũ giữ mật khẩu. Liên kết có hiệu lực 72 giờ, gửi lại thành công sẽ thay liên kết trước. Sau khi đăng nhập, chọn **Hợp đồng được mời ký** để xem các hợp đồng đang xử lý hoặc đã hoàn thành mà mình là bên được mời. Tài khoản đã kích hoạt có thể mở hợp đồng trực tiếp tại đây mà không cần liên kết email. Hợp đồng hoàn thành khi tất cả bên đã ký. Chữ ký vẽ chỉ phục vụ mô phỏng.

## Trạng thái hợp đồng

- **Nháp** cho phép lưu thiếu thông tin, PDF hoặc chân ký mà chưa tính phí. Chọn Sửa để tiếp tục rồi Thực hiện luồng ký.
- **Đang xử lý** áp dụng khi tạo đầy đủ hoặc chuyển từ nháp. Phí mô phỏng tính theo số PDF.
- **Đã từ chối** sau khi chọn Từ chối ký trong Xem và ký. Các hợp đồng không mời đối tác vẫn dùng luồng tự ký.
- **Hoàn thành** khi ký thành công toàn bộ PDF.
- **Đã hủy** khi chủ hợp đồng xác nhận Hủy trong danh sách.

Ba trạng thái cuối khóa chỉnh sửa và ký lại, giữ phí đã ghi nhận. Lọc theo trạng thái trong danh sách hợp đồng.

## Sửa hợp đồng

Chỉ hợp đồng **Nháp** có nút **Sửa**. Chọn **Lưu nháp** để tiếp tục chỉnh sửa sau. Chọn **Thực hiện luồng ký** để lưu hợp đồng, tính phí và chuyển sang **Đang xử lý**. Từ thời điểm này, hợp đồng không thể chỉnh sửa.

## Kiểm thử và công nghệ

Chạy npm run build để kiểm tra frontend. Trên **CSDL kiểm thử riêng** đã migrate và seed, chạy `$env:NODE_ENV='test'; node server/scripts/smoke.js` trong PowerShell mới. Script tạo dữ liệu thử, kiểm tra API, rollback khi nhãn sai, phí và khả năng đọc các PDF sau ký.

React Vite, Router, Axios, Express ESM, mysql2 SQL thuần, JWT, bcryptjs và Zod theo base. Multer nhận multipart có giới hạn. pdf-lib đọc PDF và vẽ nét ký. Prettier định dạng mã khi phát triển. PDF lưu trong MySQL để giao dịch bao gồm cả nội dung tệp. Mỗi danh sách trả 8 dòng/trang.

[Kế hoạch](PLAN.md) · [API](docs/api.md) · [ERD](docs/erd.png)
