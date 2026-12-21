# Base React + Express + MySQL — thiết kế

Trạng thái: đã duyệt (14/12/2026). Điều chỉnh của người dùng: **không dùng Docker**, MySQL chạy local, kết nối qua cấu hình trong `.env`.

## Mục đích
Bộ khung dùng ngay để khởi động dự án mới: React ở frontend, Express ở backend, `mysql2` nối MySQL.

## Mục tiêu
- `npm install` rồi `npm run dev` ở thư mục gốc chạy cả client và server.
- Có mẫu chạy được cho: đăng ký / đăng nhập / `/me` bằng JWT, và một CRUD có phân trang làm khuôn cho module mới.
- Cấu trúc rõ ràng, dễ thêm module.

## Không làm
TypeScript, ORM, Redux, thư viện UI, test, Docker, triển khai production.

## Cách làm (một hướng duy nhất)
Một repo, hai thư mục:

- `server/` — Express, JavaScript ESM, pool `mysql2/promise`. Kiến trúc `routes → controller → service → repository`. Dùng `helmet`, `cors`, `morgan`, `zod`, `jsonwebtoken`, `bcryptjs`, `dotenv`. Middleware bắt lỗi tập trung. Migration là file SQL trong `server/migrations/` kèm script chạy migrate và seed.
- `client/` — Vite + React + React Router + Axios (interceptor gắn token). `AuthContext`, route được bảo vệ, các trang Login, Register, Dashboard, danh sách CRUD. Vite proxy `/api` sang server.
- Gốc — `package.json` dùng `concurrently` để chạy cả hai, `README`, `.gitignore`.

## Kết nối DB
Qua `server/.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`), mặc định `127.0.0.1:3306`. Có `.env.example`. Người dùng tự tạo database rỗng; script migrate tạo bảng.

## Do builder quyết (đánh dấu là lựa chọn của tôi)
- Cổng: server 4000, client 5173.
- CRUD mẫu: bảng `items` (title, description, owner_id) thuộc về user đăng nhập.
- Nội dung migration, tên script npm, cấu trúc thư mục con.
