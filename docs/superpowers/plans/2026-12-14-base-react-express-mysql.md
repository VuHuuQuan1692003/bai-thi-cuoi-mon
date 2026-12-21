# Base React + Express + MySQL Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bộ khung `client/` (React) + `server/` (Express + mysql2) chạy bằng một lệnh `npm run dev`, có mẫu auth JWT và CRUD phân trang.

**Architecture:** npm workspaces (`client`, `server`). Server theo lớp `routes → controller → service → repository`, SQL thuần qua pool `mysql2/promise`. Client Vite, gọi `/api` qua proxy, token lưu `localStorage`.

**Tech Stack:** Node 22, Express 4, mysql2, zod, jsonwebtoken, bcryptjs, helmet, cors, morgan, dotenv; Vite, React 18, react-router-dom 6, axios; concurrently.

**Spec:** `docs/superpowers/specs/2026-12-14-base-react-express-mysql-design.md`

## Global Constraints

- Không Docker. DB kết nối qua `server/.env`: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (mặc định `127.0.0.1:3306`). Người dùng tự tạo database rỗng.
- JavaScript ESM (`"type": "module"`), không TypeScript, không ORM, không Redux, không thư viện UI.
- Cổng: server 4000, client 5173. Vite proxy `/api` → `http://localhost:4000`.
- Không viết test tự động (spec loại trừ); mỗi task có bước kiểm bằng lệnh chạy thật.
- Lỗi trả JSON `{ "error": { "code": string, "message": string, "details"?: any } }`. Danh sách trả `{ "data": [...], "page": n, "limit": n, "total": n }`.
- Mọi lệnh `npm run ...` chạy từ thư mục gốc dự án.

## Review Focus

- DB không kết nối được / sai mật khẩu: `/api/health` trả 503 `DB_UNAVAILABLE`, server không crash; script migrate in lỗi rõ ràng và thoát mã 1.
- `JWT_SECRET` thiếu: server thoát ngay lúc khởi động với thông báo nêu tên biến.
- Đăng ký trùng email (kể cả khác hoa/thường, thừa khoảng trắng, hoặc hai request đồng thời): 409 `EMAIL_TAKEN`, không bao giờ 500. Email chuẩn hoá `trim().toLowerCase()`.
- Mật khẩu dài hơn 72 ký tự (giới hạn bcrypt): bị zod từ chối 400.
- `page`/`limit` bất thường (0, âm, chữ, 10000): mặc định `page=1`, `limit=10`, tối đa 100; giá trị không phải số nguyên dương → 400.
- Sửa/xoá/xem item của người khác hoặc id không tồn tại: 404 `NOT_FOUND` như nhau (không lộ sự tồn tại).
- Token thiếu, sai định dạng, hết hạn: 401 `UNAUTHORIZED`; client nhận 401 thì xoá token và chuyển `/login`.

---

## File Structure

```
package.json            # workspaces + scripts: dev, dev:server, dev:client, migrate, seed, build
.gitignore  README.md
server/
  package.json  .env.example
  src/index.js                 # khởi động, bắt lỗi fail-fast
  src/app.js                   # createApp(): middleware + /api routes
  src/config/env.js            # đọc + kiểm tra env, export `env`
  src/config/db.js             # pool + query helpers
  src/utils/AppError.js  src/utils/asyncHandler.js
  src/middlewares/{auth,validate,notFound,errorHandler}.js
  src/modules/auth/{auth.routes,auth.controller,auth.service,auth.schema}.js
  src/modules/users/users.repository.js
  src/modules/items/{items.routes,items.controller,items.service,items.repository,items.schema}.js
  migrations/001_create_users.sql  migrations/002_create_items.sql
  scripts/migrate.js  scripts/seed.js
client/
  package.json  vite.config.js  index.html
  src/{main.jsx,App.jsx,styles.css}
  src/api/{http,auth,items}.js
  src/context/AuthContext.jsx
  src/components/{Layout,ProtectedRoute}.jsx
  src/pages/{Login,Register,Dashboard,Items}.jsx
```

---

### Task 1: Workspace và lõi server

**Files:** Create: root `package.json`, `.gitignore`; `server/package.json`, `server/.env.example`, `server/src/{index,app}.js`, `server/src/config/{env,db}.js`, `server/src/utils/{AppError,asyncHandler}.js`, `server/src/middlewares/{validate,notFound,errorHandler}.js`

**Interfaces:**
- Produces: `env` (`{ port, nodeEnv, clientOrigin, jwtSecret, jwtExpiresIn, db: {host,port,user,password,database} }`) — thiếu `JWT_SECRET` hoặc `DB_NAME` thì `throw` nêu tên biến.
- Produces: `pool` (mysql2 promise pool, `namedPlaceholders: false`), `query(sql: string, params?: any[]): Promise<any[]>` (trả rows), `execute(sql, params): Promise<ResultSetHeader>`, `pingDb(): Promise<boolean>`.
- Produces: `class AppError extends Error { constructor(status: number, code: string, message: string, details?: any) }`; `asyncHandler(fn): RequestHandler`; `validate({ body?, query?, params? }: zod schemas): RequestHandler` (lỗi zod → `AppError(400,'VALIDATION_ERROR',…,details)`, ghi giá trị đã parse đè lại vào `req.body`/`req.validatedQuery`/`req.params`); `notFound`, `errorHandler` (AppError → đúng status; lỗi khác → 500 `INTERNAL_ERROR`, ẩn stack khi `NODE_ENV=production`).
- Produces: `createApp(): Express` với `GET /api/health` → 200 `{status:'ok',db:true}` hoặc 503 `DB_UNAVAILABLE`.

- [ ] **Step 1:** Root `package.json` với `workspaces: ["client","server"]`, scripts `dev` (concurrently chạy `dev:server` + `dev:client`), `dev:server` (`npm run dev -w server`), `dev:client`, `migrate`, `seed`, `build`. Server `package.json` dùng `node --watch src/index.js` cho `dev`.
- [ ] **Step 2:** Implement các file ở Interfaces. `src/index.js` gọi `createApp()`, listen `env.port`, in URL; lỗi env → in thông báo và `process.exit(1)`. `.env.example` liệt kê đủ biến kèm `PORT=4000`, `CLIENT_ORIGIN=http://localhost:5173`, `JWT_EXPIRES_IN=7d`.
- [ ] **Step 3:** Chạy `npm install`, tạo `server/.env` từ example (đặt `JWT_SECRET` tạm), chạy `npm run dev:server`.
  Expected: `GET /api/health` → 200 nếu MySQL local sẵn sàng, hoặc 503 `DB_UNAVAILABLE` nếu không; server không crash. Bỏ `JWT_SECRET` → tiến trình thoát với thông báo nêu `JWT_SECRET`.
- [ ] **Step 4:** Commit `feat(server): workspace và lõi Express + mysql2`.

### Task 2: Migration và seed

**Files:** Create: `server/migrations/001_create_users.sql`, `002_create_items.sql`, `server/scripts/migrate.js`, `server/scripts/seed.js`

**Interfaces:**
- Produces: bảng `users(id BIGINT UNSIGNED PK AI, email VARCHAR(255) UNIQUE NOT NULL, password_hash VARCHAR(255) NOT NULL, name VARCHAR(100) NOT NULL, created_at, updated_at)`; `items(id, owner_id FK→users ON DELETE CASCADE, title VARCHAR(200) NOT NULL, description TEXT NULL, created_at, updated_at, INDEX(owner_id, created_at))`; bảng theo dõi `schema_migrations(name PK, applied_at)`. Engine InnoDB, charset `utf8mb4`.
- Produces: `npm run migrate` chạy các file `.sql` theo tên, bỏ qua file đã áp dụng, mỗi file một transaction logic (đơn giản: chạy tuần tự, ghi sổ sau khi thành công). `npm run seed` tạo user `demo@example.com` / `Demo@12345` và vài item, chạy lại không lỗi (bỏ qua nếu đã có).

- [ ] **Step 1:** Viết hai file SQL và `migrate.js` (dùng `multipleStatements: true` trên một connection riêng).
- [ ] **Step 2:** Viết `seed.js` (hash bằng bcryptjs, email đã chuẩn hoá).
- [ ] **Step 3:** Chạy `npm run migrate` hai lần.
  Expected: lần 1 in `applied 001…`, `applied 002…`; lần 2 in `nothing to apply`. Chạy `npm run seed` hai lần không lỗi. Sai mật khẩu DB → in lỗi kết nối, mã thoát 1.
- [ ] **Step 4:** Commit `feat(server): migration SQL và script seed`.

### Task 3: Module auth

**Files:** Create: `server/src/modules/users/users.repository.js`, `server/src/modules/auth/{auth.schema,auth.service,auth.controller,auth.routes}.js`, `server/src/middlewares/auth.js`; Modify: `server/src/app.js` (mount `/api/auth`)

**Interfaces:**
- Consumes: `query`, `execute`, `AppError`, `validate`, `env`.
- Produces: `usersRepository.findByEmail(email): Promise<User|null>`, `findById(id)`, `create({email,passwordHash,name}): Promise<number>` (insertId).
- Produces: `registerSchema` (`email` trim+lowercase+email, `password` 8–72 ký tự, `name` 1–100), `loginSchema`.
- Produces: `authService.register(input): Promise<{user, token}>`, `login(input)`, `me(userId)`; user trả ra không có `password_hash`. Token JWT payload `{ sub: userId }`.
- Produces: `requireAuth` middleware: đọc `Authorization: Bearer <token>`, gắn `req.user = { id }`, lỗi → `AppError(401,'UNAUTHORIZED',…)`.
- Routes: `POST /api/auth/register` (201), `POST /api/auth/login` (200, sai thông tin → 401 `INVALID_CREDENTIALS`, cùng thông báo cho email lạ và sai mật khẩu), `GET /api/auth/me` (cần auth).
- Trùng email, kể cả bắt `ER_DUP_ENTRY` từ DB → 409 `EMAIL_TAKEN`.

- [ ] **Step 1:** Implement theo Interfaces.
- [ ] **Step 2:** Kiểm bằng curl: register OK (201, có `token`); register lần 2 cùng email viết hoa → 409; password 73 ký tự → 400; login đúng → 200; login sai → 401; `/me` có token → 200, không token / token rác → 401.
- [ ] **Step 3:** Commit `feat(server): đăng ký, đăng nhập, /me bằng JWT`.

### Task 4: Module items (CRUD phân trang)

**Files:** Create: `server/src/modules/items/{items.schema,items.repository,items.service,items.controller,items.routes}.js`; Modify: `server/src/app.js` (mount `/api/items`, toàn bộ cần `requireAuth`)

**Interfaces:**
- Consumes: `requireAuth`, `validate`, `query`, `execute`, `AppError`.
- Produces: `itemsRepository.list(ownerId, {page, limit}): Promise<{rows, total}>`, `findOne(ownerId, id)`, `create(ownerId, {title, description})`, `update(ownerId, id, fields)`, `remove(ownerId, id): Promise<boolean>` — mọi truy vấn có điều kiện `owner_id`.
- Produces: `listQuerySchema` (`page` int ≥1 mặc định 1, `limit` int 1–100 mặc định 10; coerce từ chuỗi), `createItemSchema` (`title` 1–200, `description` ≤ 5000 tuỳ chọn), `updateItemSchema` (một phần, ít nhất một trường).
- Routes: `GET /api/items`, `GET /api/items/:id`, `POST /api/items` (201), `PATCH /api/items/:id`, `DELETE /api/items/:id` (204). Item không thuộc user hoặc không tồn tại → 404 `NOT_FOUND`.

- [ ] **Step 1:** Implement theo Interfaces.
- [ ] **Step 2:** Kiểm bằng curl với hai user: tạo item, list có `total`/`page`/`limit`; `limit=0`, `limit=1000`, `page=abc` → 400; user B `GET/PATCH/DELETE` item của A → 404; PATCH body rỗng → 400; xoá xong GET → 404.
- [ ] **Step 3:** Commit `feat(server): CRUD items có phân trang`.

### Task 5: Client — khung, auth, trang đăng nhập

**Files:** Create: `client/package.json`, `vite.config.js`, `index.html`, `src/{main.jsx,App.jsx,styles.css}`, `src/api/{http,auth}.js`, `src/context/AuthContext.jsx`, `src/components/{Layout,ProtectedRoute}.jsx`, `src/pages/{Login,Register,Dashboard}.jsx`

**Interfaces:**
- Produces: `http` (axios, `baseURL: '/api'`; request interceptor gắn `Bearer` từ `localStorage['token']`; response interceptor 401 → xoá token và `window.location.assign('/login')` trừ khi đang ở trang login/register).
- Produces: `authApi.register(input)`, `authApi.login(input)`, `authApi.me()` trả `data` của response.
- Produces: `AuthProvider` + `useAuth(): { user, loading, login(input), register(input), logout() }`; khi khởi động có token thì gọi `me()`.
- Produces: `<ProtectedRoute>` (chưa đăng nhập → `<Navigate to="/login">`), `<Layout>` (thanh điều hướng + nút Đăng xuất + `<Outlet/>`).
- Routes: `/login`, `/register`, `/` (Dashboard, protected, hiện tên user), `/items` (Task 6).
- `vite.config.js`: cổng 5173, proxy `/api` → `http://localhost:4000`.

- [ ] **Step 1:** Implement theo Interfaces; form hiển thị `error.message` từ server khi lỗi.
- [ ] **Step 2:** Chạy `npm run dev`, mở `http://localhost:5173` bằng Browser pane: chưa đăng nhập vào `/` → chuyển `/login`; đăng ký rồi vào Dashboard thấy tên; F5 vẫn đăng nhập; Đăng xuất về `/login`; token hỏng trong localStorage → bị đưa về `/login`.
- [ ] **Step 3:** Commit `feat(client): khung React, đăng nhập/đăng ký, route bảo vệ`.

### Task 6: Client — trang items

**Files:** Create: `client/src/api/items.js`, `client/src/pages/Items.jsx`; Modify: `client/src/App.jsx`, `Layout.jsx` (link `/items`)

**Interfaces:**
- Consumes: `http`, `useAuth`.
- Produces: `itemsApi.list({page, limit})` → `{data, page, limit, total}`, `create(input)`, `update(id, input)`, `remove(id)`.
- `Items.jsx`: bảng danh sách, phân trang (Trước/Sau, khoá khi ở biên), form thêm, sửa tại chỗ, xoá có `confirm`; hiển thị trạng thái đang tải, rỗng và lỗi. Xoá item cuối của trang cuối thì lùi về trang trước.

- [ ] **Step 1:** Implement theo Interfaces.
- [ ] **Step 2:** Kiểm trong Browser pane: thêm 12 item → có 2 trang; sửa, xoá hoạt động; xoá hết item của trang 2 thì tự lùi trang 1; tắt server → thấy thông báo lỗi, không trắng trang.
- [ ] **Step 3:** Commit `feat(client): trang quản lý items có phân trang`.

### Task 7: README và kiểm tra tổng

**Files:** Create: `README.md`

- [ ] **Step 1:** README (tiếng Việt): yêu cầu (Node ≥ 20, MySQL local), tạo database, sao chép `server/.env.example` → `server/.env`, `npm install`, `npm run migrate`, `npm run seed`, `npm run dev`; cấu trúc thư mục; cách thêm module mới (sao chép mẫu `items`).
- [ ] **Step 2:** Làm sạch (xoá `node_modules`, `.env`), làm đúng README từ đầu trên bản sạch; `npm run build -w client` thành công.
  Expected: chạy được theo README không cần bước nào ngoài README.
- [ ] **Step 3:** Commit `docs: README hướng dẫn chạy`.
