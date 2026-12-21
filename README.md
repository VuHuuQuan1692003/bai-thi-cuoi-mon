# InkFlow · Hợp đồng điện tử

**Tính năng chính** là tạo hợp đồng nhiều PDF, ghi nhận phí theo số tệp và tự ký bằng mẫu vẽ tay. Đây là bản học tập. Chỉ dùng dữ liệu giả. Chưa có thanh toán thật, chứng thư số hoặc quy trình ký nhiều bên.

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
3. Chọn Xem và ký, chọn mẫu riêng cho từng bên rồi xác nhận ký mô phỏng và tải bản đã ký. Chỉ chủ hợp đồng thực hiện thao tác này. Hợp đồng cũ chưa có chân ký vẫn dùng góc dưới bên phải trang cuối.
4. Mở tên tài khoản để xem email, vai trò và đăng xuất. Admin có thêm thống kê tổng hợp và chỉ mở được PDF của mình.
5. Thử PDF hỏng, ký lại qua API (409), đọc hợp đồng khác chủ (404) và xem thống kê hệ thống bằng user (403).

## Trạng thái hợp đồng

- **Nháp** cho phép lưu thiếu thông tin, PDF hoặc chân ký mà chưa tính phí. Chọn Sửa để tiếp tục rồi Chuyển sang xử lý.
- **Đang xử lý** áp dụng khi tạo đầy đủ hoặc chuyển từ nháp. Phí mô phỏng tính theo số PDF.
- **Đã từ chối** sau khi chọn Từ chối ký trong Xem và ký. Bản demo dùng tài khoản chủ hợp đồng để mô phỏng người ký.
- **Hoàn thành** khi ký thành công toàn bộ PDF.
- **Đã hủy** khi chủ hợp đồng xác nhận Hủy trong danh sách.

Ba trạng thái cuối khóa chỉnh sửa và ký lại, giữ phí đã ghi nhận. Lọc theo trạng thái trong danh sách hợp đồng.

## Sửa hợp đồng

Chọn Sửa trên hợp đồng Nháp hoặc Đang xử lý để mở /contracts/:id/edit. Trang tự tải bản gốc, nhãn, các bên và chân ký. Có thể thay đổi nội dung biểu mẫu, thêm hoặc bỏ PDF rồi lưu. Phí mô phỏng được tính lại theo số tệp sau sửa với đơn giá ban đầu. Hợp đồng cũ thiếu thông tin cần bổ sung các trường bắt buộc và chân ký trước khi lưu.

## Kiểm thử và công nghệ

Chạy npm run build để kiểm tra frontend. Trên **CSDL kiểm thử riêng** đã migrate và seed, chạy `$env:NODE_ENV='test'; node server/scripts/smoke.js` trong PowerShell mới. Script tạo dữ liệu thử, kiểm tra API, rollback khi nhãn sai, phí và khả năng đọc các PDF sau ký.

React Vite, Router, Axios, Express ESM, mysql2 SQL thuần, JWT, bcryptjs và Zod theo base. Multer nhận multipart có giới hạn. pdf-lib đọc PDF và vẽ nét ký. Prettier định dạng mã khi phát triển. PDF lưu trong MySQL để giao dịch bao gồm cả nội dung tệp. Mỗi danh sách trả 8 dòng/trang.

[Kế hoạch](PLAN.md) · [API](docs/api.md) · [ERD](docs/erd.png)
