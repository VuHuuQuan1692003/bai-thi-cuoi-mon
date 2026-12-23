# InkFlow API

Tiền tố `/api`. Gửi `Authorization: Bearer <token>` trừ health, register, login. Middleware chạy theo thứ tự requireAuth → requireRole cho tổng hợp hệ thống hoặc validate params → requireOwner cho bản ghi cá nhân → validate body/query → controller → service → repository. Upload qua Multer trước validate body. Tải file kiểm tra chủ trong SQL. Lỗi đi qua errorHandler, URL lạ qua notFound.

| Method và đường dẫn | Quyền | Body ví dụ | Kết quả ví dụ |
|---|---|---|---|
| GET /health | Công khai | — | {"status":"ok","db":true} |
| POST /auth/register | Công khai | {"name":"An","email":"an@example.org","password":"<8–72 ký tự>"} | 201 {"token":"…","user":{"id":1,"role":"user"}} |
| POST /auth/login | Công khai | {"email":"an@example.org","password":"…"} | 200 như đăng ký |
| GET /auth/me | JWT | — | {"user":{"name":"An","email":"an@example.org","role":"user","id":1}} |
| GET /contracts/stats/me | JWT | — | {"total":1,"signed":0,"fees":"10000","price":5000} |
| GET /contracts/stats/all | admin | — | như stats/me cho mọi người |
| POST /contracts/:id/sign | Chủ sở hữu | {"signatures":[2,3]} theo thứ tự các bên, mô phỏng bằng mẫu của chủ sở hữu | 204 |
| GET /contracts/:id/files/:doc/:version | Chủ sở hữu | version là original hoặc signed | application/pdf |

Đăng xuất xóa token ở client. Các ví dụ rút gọn trường thời gian.

## Trạng thái hợp đồng

GET /contracts nhận query status tùy chọn với một trong các giá trị draft, processing, rejected, completed, cancelled. Thống kê trả số lượng theo từng khóa tương ứng, total và fees.

POST /contracts và PUT /contracts/:id dạng multipart nhận status là draft hoặc processing (mặc định). Với draft, các chuỗi có thể trống, parties vẫn có ít nhất một dòng, placements có thể là [] và không bắt buộc PDF. PUT dùng originalIds là [] khi bản nháp trước đó chưa có file. Khi chuyển sang processing, cần đủ thông tin, PDF và chân ký.

PATCH /contracts/:id/status nhận `{"status":"rejected"}` hoặc `{"status":"cancelled"}`. POST /contracts/:id/sign chuyển sang completed. Hai API chỉ dành cho chủ hợp đồng đang processing, thành công trả 204, trạng thái không phù hợp trả 409. Ba trạng thái kết thúc chỉ cho phép đọc và tải tệp.

## CRUD

Thay R bằng contracts, signatures hoặc tags. Cả hai vai trò chỉ thao tác dữ liệu của mình.

| Method | Đầu vào | Kết quả |
|---|---|---|
| GET /R | ?page=1&q=An&sort=new (new, old, name) | {"rows":[{"id":1,"name":"An"}],"total":1} |
| GET /R/:id | — | {"id":1,"name":"An"} |
| POST /R | Theo bảng dưới | 201 {"id":1} |
| PUT /R/:id | Theo bảng dưới | 200 {"id":1} |
| DELETE /R/:id | — | 204 |

| R | Body |
|---|---|
| tags | {"name":"Dịch vụ"} |
| signatures | {"name":"An","strokes":[[[30,80],[90,25],[70,100]]]} trên khung 360 × 120 |
| contracts POST | multipart/form-data gồm code, name, contractType, parties, placements, requestId (UUID mới cho mỗi lần tạo), files lặp 1–5 PDF tối đa 5 MiB/tệp và tags lặp ID nhãn nếu có |

Gửi parties và placements dưới dạng chuỗi JSON. Ví dụ parties là `[{"name":"Bên A","signer":"An"}]`, placements là `[{"file":0,"party":0,"page":1,"x":0.25,"y":0.6}]`. Chỉ số file và bên bắt đầu từ 0, trang từ 1. Tọa độ góc trên trái của khung ký tính theo tỷ lệ kích thước trang hiển thị. Mỗi bên và mỗi tệp cần ít nhất một chân ký. Tối đa 12 bên và 200 chân ký. GET chi tiết trả parties và files[].placements.

| R | Body cập nhật |
|---|---|
| contracts PUT | multipart/form-data giống POST, thay requestId bằng originalIds là chuỗi JSON chứa danh sách ID tệp trước khi sửa theo thứ tự GET, ví dụ [7,8]. Gửi lại toàn bộ PDF và chân ký. JSON {"name":"Dự án","tags":[1,3]} vẫn hỗ trợ sửa riêng tên và nhãn. |

PUT đầy đủ thay thế danh sách tài liệu trong một transaction. Tải lại chi tiết để lấy ID tài liệu mới. Nếu originalIds đã cũ hoặc hợp đồng đã ký, API trả 409. Phí tính theo số PDF sau lưu và đơn giá ban đầu.

Chi tiết hợp đồng trả thêm `{"files":[{"id":2,"name":"demo.pdf"}],"tags":[1],"unit_price":5000,"signed_at":null}`. Sau khi ký không sửa, xóa hoặc ký lại. Tổng phí bao gồm hợp đồng đã xóa.

Ví dụ lỗi 409 `{"error":{"code":"SIGNED","message":"Hợp đồng đã ký, không thể thay đổi"}}`. Dữ liệu sai trả 400 có thể kèm error.details dạng mảng {path,message}. JWT thiếu hoặc hết hạn trả 401, sai vai trò 403, thiếu tài nguyên hoặc khác chủ 404.

## Thông báo hợp đồng

Migration 013 lưu trạng thái đọc theo người nhận, liên kết đến sự kiện hợp đồng. Không tạo lại lịch sử trước migration. Các route dùng requireAuth → validate → controller và giới hạn theo tài khoản trong JWT.

- GET /api/notifications?page=1&limit=10&unread=0 trả rows, page, total, unread và latest. Dùng unread=1 để lọc chưa đọc. limit tối đa 25.
- PATCH /api/notifications/:id/read đánh dấu một mục, trả 204 hoặc 404 nếu không thuộc tài khoản.
- PATCH /api/notifications/read-all nhận JSON {"through":123} với giá trị latest từ danh sách. Thông báo có ID mới hơn vẫn chưa đọc.
- Máy chủ quét hạn ký khi khởi động và mỗi phút, nhắc người chưa ký một lần trong 24 giờ cuối. Gia hạn đặt lại mốc nhắc.
