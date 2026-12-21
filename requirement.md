# Yêu cầu chung cho dự án sinh viên

Tài liệu này áp dụng cho **mọi đề tài**. Đề tài do sinh viên tự chọn, nhưng phải xây dựng trên bộ khung (base) này và đáp ứng các yêu cầu dưới đây.

> Các con số (số bảng, số module, thang điểm, thời gian) là mức đề xuất mặc định, giảng viên có thể điều chỉnh cho phù hợp lớp học.

---

## 1. Mục tiêu

Sau dự án, sinh viên làm được một **ứng dụng web full-stack hoàn chỉnh**: thiết kế CSDL, xây dựng API, xây dựng giao diện, phân quyền người dùng, và triển khai chạy được trên máy khác theo tài liệu.

## 2. Công nghệ bắt buộc

| Thành phần | Công nghệ |
|---|---|
| Frontend | React (Vite), React Router, Axios |
| Backend | Node.js + Express (JavaScript ESM) |
| CSDL | MySQL, truy cập bằng `mysql2` (SQL thuần, **không dùng ORM**) |
| Kiểm tra dữ liệu | `zod` |
| Xác thực | JWT + `bcryptjs` (đã có sẵn trong base) |

- Được thêm thư viện khi **cần thiết và có lý do** (ví dụ: `multer` upload file, `recharts` vẽ biểu đồ). Ghi rõ lý do trong README.
- Không đổi stack (không chuyển sang TypeScript, Next.js, Sequelize/Prisma/TypeORM...) trừ khi giảng viên đồng ý.

## 3. Bắt đầu từ base

1. Fork/clone base, chạy được theo `README.md` (`npm install`, cấu hình `server/.env`, `npm run migrate`, `npm run dev`).
2. **Giữ nguyên** các phần lõi: `server/src/config`, `middlewares`, cơ chế migration, `AuthContext`, `api/http.js`. Chỉ sửa khi có lý do và ghi vào README.
3. Module mẫu `items` dùng để **tham khảo cách viết**. Sinh viên tự tạo module của đề tài, cuối cùng **xoá** module mẫu nếu không dùng.
4. Mỗi module mới theo đúng cấu trúc: `routes → controller → service → repository` (+ file schema zod).

## 4. Yêu cầu về đề tài

Đề tài tự chọn, cần được giảng viên duyệt trước khi làm. Đề tài hợp lệ phải có:

- Bài toán thực tế rõ ràng, có ít nhất **2 nhóm người dùng** với quyền khác nhau (ví dụ: người dùng thường và quản trị).
- Đủ độ phức tạp để đáp ứng toàn bộ mục 5 (không chọn đề tài chỉ có một bảng dữ liệu).
- Không trùng đề tài với nhóm/sinh viên khác trong cùng lớp.

## 5. Yêu cầu chức năng tối thiểu

### 5.1 Xác thực, phân quyền và middleware (BẮT BUỘC)

Ba phần này là **điều kiện bắt buộc** của mọi dự án, thiếu một trong ba thì dự án không đạt (xem mục 9).

**Xác thực (authentication)**
- Đăng ký, đăng nhập, đăng xuất, xem thông tin cá nhân (base đã có, cần dùng lại).
- Dùng JWT có thời hạn; token thiếu, sai, hết hạn đều trả `401`. Giao diện tự về trang đăng nhập khi phiên hết hạn.
- Mọi API nghiệp vụ (trừ đăng ký, đăng nhập, và các API công khai do đề tài quy định) **phải yêu cầu đăng nhập**.

**Phân quyền (authorization)**
- Thêm cột/vai trò (`role`) bằng **migration mới**; có ít nhất 2 vai trò (ví dụ `user`, `admin`).
- Phân quyền theo vai trò **kiểm tra ở backend**, không chỉ ẩn nút ở giao diện. Sai quyền trả `403`.
- Phân quyền theo quyền sở hữu: người dùng chỉ đọc/sửa/xoá dữ liệu của mình, trừ vai trò được phép (ví dụ quản trị).
- Giao diện hiển thị menu/nút theo vai trò, nhưng đó chỉ là phần trình bày, không thay cho kiểm tra ở backend.

**Middleware**
- Xác thực và phân quyền phải làm bằng **middleware**, gắn vào route, không viết lặp lại bên trong từng controller. Tối thiểu có:
  - `requireAuth` (đã có trong base);
  - `requireRole(...roles)` do sinh viên tự viết, dùng cho các route của vai trò đặc biệt;
  - `validate` (zod) cho dữ liệu vào, `errorHandler` và `notFound` tập trung (đã có trong base).
- Ít nhất **1 middleware tự viết thêm** phục vụ đề tài, ví dụ: kiểm tra quyền sở hữu tài nguyên, giới hạn số lần gọi (rate limit), ghi log hành động quan trọng, kiểm tra trạng thái tài khoản (bị khoá).
- Thứ tự middleware trên route phải hợp lý (xác thực → phân quyền → kiểm tra dữ liệu → xử lý) và được mô tả trong `docs/api.md`.

### 5.2 Dữ liệu và nghiệp vụ
- Ít nhất **4 bảng nghiệp vụ** (không tính `users`, `schema_migrations`), có khoá ngoại.
- Có ít nhất **1 quan hệ nhiều-nhiều** (bảng trung gian).
- Ít nhất **3 module CRUD đầy đủ** (thêm, xem, sửa, xoá).
- Mỗi danh sách chính có **phân trang**, **tìm kiếm hoặc lọc**, **sắp xếp**.
- Ít nhất **1 nghiệp vụ nhiều bước dùng transaction** (ví dụ: đặt hàng trừ tồn kho, duyệt đơn và ghi lịch sử).
- Ít nhất **1 trang thống kê/dashboard** có số liệu tổng hợp từ CSDL (đếm, tổng, nhóm theo thời gian...).
- Ít nhất **1 tính năng nâng cao** tự chọn: upload file/ảnh, xuất Excel/PDF, gửi email, biểu đồ, thông báo, v.v.

### 5.3 Giao diện
- Mọi màn hình có đủ trạng thái: **đang tải, rỗng, lỗi**; thông báo lỗi lấy từ server hiển thị cho người dùng.
- Form có kiểm tra dữ liệu phía client và hiển thị lỗi từ server (`details`).
- Route cần đăng nhập được bảo vệ; hết phiên thì về trang đăng nhập (base đã xử lý 401).
- Dùng được trên màn hình máy tính và điện thoại ở mức cơ bản (không vỡ bố cục).
- Thao tác nguy hiểm (xoá) có xác nhận.

### 5.4 Tính năng chính phải chạy mượt (BẮT BUỘC)

Mỗi sinh viên xác định trong `README.md` **1 tính năng chính** của đề tài: luồng nghiệp vụ trung tâm mà người dùng làm nhiều nhất (ví dụ: đặt phòng, mượn sách, nộp và chấm bài, đặt hàng). Tính năng này phải chạy **trọn vẹn từ đầu đến cuối** và **mượt mà**, nghĩa là:

- **Chạy được hết luồng**: từ đăng nhập đến khi hoàn tất nghiệp vụ, trên dữ liệu seed, không phải chỉnh tay CSDL hay sửa code giữa chừng.
- **Không lỗi**: không lỗi `500`, không lỗi đỏ trong console trình duyệt hay log server khi dùng đúng luồng.
- **Phản hồi nhanh**: thao tác chính phản hồi dưới khoảng 1 giây trên dữ liệu seed; danh sách dùng phân trang ở phía server, không tải toàn bộ bảng.
- **Phản hồi rõ ràng**: có trạng thái đang xử lý; nút gửi bị khoá khi đang gửi (không tạo bản ghi trùng khi bấm hai lần); có thông báo thành công và thông báo lỗi dễ hiểu.
- **Dữ liệu nhất quán**: sau thao tác, dữ liệu trên màn hình và trong CSDL khớp nhau; nghiệp vụ nhiều bước dùng transaction nên lỗi giữa chừng không để lại dữ liệu dở dang.
- **Xử lý được tình huống sai**: dữ liệu không hợp lệ, thao tác trùng, hết quyền, bản ghi không tồn tại, mất kết nối đều cho kết quả có kiểm soát (không trắng trang, không treo).
- **Chạy lặp lại được**: demo nhiều lần liên tiếp không cần khởi tạo lại CSDL.

Khi demo, sinh viên chạy **kịch bản chính (không lỗi)** và **ít nhất 3 tình huống lỗi** ở trên cho tính năng này, theo từng vai trò có liên quan.

## 6. Yêu cầu kỹ thuật

### 6.1 Cơ sở dữ liệu
- Có **sơ đồ ERD** (hình ảnh trong `docs/`), thiết kế đạt tối thiểu **chuẩn 3NF**.
- Tên bảng/cột `snake_case`; mọi bảng có `id`, `created_at`, `updated_at`; khoá ngoại có chỉ mục.
- Thay đổi CSDL **chỉ qua migration** `server/migrations/00N_*.sql`. **Không sửa** migration đã chạy, tạo file mới.
- Có dữ liệu mẫu `npm run seed` đủ để demo mọi chức năng (chạy lại không lỗi).

### 6.2 Backend
- Mọi truy vấn dùng tham số `?`. **Cấm ghép chuỗi** đưa dữ liệu người dùng vào SQL.
- Mọi dữ liệu vào đều qua schema `zod` (body, query, params).
- Lỗi trả đúng định dạng `{ "error": { "code", "message", "details"? } }` với mã HTTP phù hợp (400, 401, 403, 404, 409...). Không để lộ stack trace khi chạy production.
- Không để lộ `password_hash` hoặc dữ liệu nhạy cảm trong response.
- Mật khẩu băm bằng bcrypt; `JWT_SECRET` dài, đặt trong `.env`, không viết cứng trong code.
- API có tiền tố `/api`, đặt tên theo danh từ số nhiều (`/api/orders`), dùng đúng method.

### 6.3 Frontend
- Gọi API qua `src/api/*` (một file mỗi module), không gọi `axios` rải rác trong component.
- Không hard-code URL server; dùng proxy `/api` như base.
- Tách component tái sử dụng (bảng, form, phân trang...), tránh một file hàng trăm dòng làm mọi việc.

### 6.4 Bảo mật tối thiểu
- Không commit `server/.env`, mật khẩu, khoá bí mật; chỉ commit `.env.example`.
- Kiểm tra quyền sở hữu dữ liệu ở backend (người dùng A không đọc/sửa/xoá được dữ liệu của B).
- Tài khoản demo trong seed chỉ dùng cho môi trường học tập, ghi rõ trong README.

## 7. Quy trình làm việc

- Dùng Git, commit thường xuyên, thông điệp commit rõ ràng, ví dụ `feat(orders): thêm API tạo đơn hàng`.
- Làm theo nhánh (`feat/...`, `fix/...`), gộp vào `main` bằng Pull Request.
- Mỗi sinh viên làm **một dự án riêng** và có lịch sử commit của chính mình. Được trao đổi ý tưởng, nhưng không dùng chung mã nguồn.
- Không nộp mã chép từ bài khác. Mã tham khảo bên ngoài phải ghi nguồn.

## 8. Tài liệu và sản phẩm nộp

| Sản phẩm | Nội dung |
|---|---|
| Mã nguồn | Repo Git, chạy được theo README trên máy sạch |
| `README.md` | Giới thiệu đề tài, **tính năng chính** và kịch bản demo, công nghệ thêm, cách cài/chạy, tài khoản demo cho từng vai trò |
| `docs/erd.png` | Sơ đồ ERD |
| `docs/api.md` | Danh sách API: method, đường dẫn, quyền, body mẫu, response mẫu |
| `.env.example` | Đủ biến cần thiết, không chứa giá trị thật |
| Demo | Buổi trình bày chạy thật mọi chức năng chính, trả lời câu hỏi |

## 9. Tiêu chí đánh giá (đề xuất, tổng 100 điểm)

| Hạng mục | Điểm |
|---|---|
| Thiết kế CSDL, ERD, migration, seed | 10 |
| Backend: API đúng chuẩn, validate, xử lý lỗi, transaction | 20 |
| Xác thực, phân quyền và middleware (mục 5.1) | 15 |
| Tính năng chính chạy mượt (mục 5.4) | 15 |
| Frontend: chức năng, trạng thái tải/rỗng/lỗi, trải nghiệm | 15 |
| Đáp ứng chức năng tối thiểu (mục 5) và độ phức tạp đề tài | 10 |
| Chất lượng mã nguồn: cấu trúc theo base, dễ đọc, tách lớp | 5 |
| Git và tài liệu (README, ERD, API) | 5 |
| Demo và trả lời vấn đáp | 5 |

**Điều kiện đạt (thiếu một mục là không đạt, bất kể điểm các hạng mục khác):**
- Có xác thực, phân quyền ở backend và middleware đúng mục 5.1.
- Tính năng chính chạy được trọn vẹn khi demo (mục 5.4).
- Chạy được theo README trên máy sạch.

**Trừ điểm nặng:** commit `.env` hoặc khoá bí mật; ghép chuỗi vào SQL; mật khẩu lưu dạng thô; phân quyền chỉ ở giao diện; kiểm quyền lặp lại trong controller thay vì dùng middleware; sao chép bài khác.

## 10. Danh sách kiểm tra trước khi nộp

- [ ] Clone mới, làm đúng README là chạy được (`npm install` → `npm run migrate` → `npm run seed` → `npm run dev`)
- [ ] ERD và `docs/api.md` khớp với code hiện tại
- [ ] Có ít nhất 2 vai trò và đã thử đăng nhập từng vai trò
- [ ] Gọi API không có token → 401; có token nhưng sai vai trò → 403 (thử trực tiếp bằng Postman/curl, không chỉ qua giao diện)
- [ ] Có `requireRole` và ít nhất 1 middleware tự viết, được gắn vào route (không kiểm quyền lặp trong controller)
- [ ] Tính năng chính đã chạy thử liên tiếp nhiều lần: không lỗi 500, không lỗi console, bấm đúp không tạo bản ghi trùng
- [ ] Mỗi danh sách chính có phân trang, tìm kiếm/lọc, sắp xếp
- [ ] Nghiệp vụ nhiều bước dùng transaction, thử gây lỗi giữa chừng thì dữ liệu không bị lệch
- [ ] Người dùng A không truy cập được dữ liệu của B (thử trực tiếp bằng API)
- [ ] `npm run build` của client thành công, không có lỗi trong console khi dùng
- [ ] Không có `.env`, mật khẩu, khoá bí mật trong lịch sử Git
- [ ] Đã xoá module mẫu `items` nếu không dùng
