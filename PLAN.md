# Kế hoạch InkFlow

## Hướng dẫn xem thay đổi trên GitHub

Bản tích hợp nằm ở `develop`. Các nhánh kế thừa nhau theo thứ tự trong bảng. Mỗi liên kết so sánh với nhánh ngay trước đó để người đọc chỉ xem phần thay đổi của một nhóm chức năng. Dùng `develop` để chạy thử đầy đủ.

| Phạm vi | Nhánh gốc | Xem thay đổi |
|---|---|---|
| Icon, toast và popup dùng chung | `main` | [ui/controls](https://github.com/VuHuuQuan1692003/bai-thi-cuoi-mon/compare/main...ui/controls) |
| Migration nền 009–011, quản lý tài khoản và hồ sơ | `ui/controls` | [feature/accounts](https://github.com/VuHuuQuan1692003/bai-thi-cuoi-mon/compare/ui/controls...feature/accounts) |
| API vòng đời hợp đồng và nhật ký | `feature/accounts` | [feature/contract-lifecycle](https://github.com/VuHuuQuan1692003/bai-thi-cuoi-mon/compare/feature/accounts...feature/contract-lifecycle) |
| Ký nội bộ, email, phí và kiểm thử | `feature/contract-lifecycle` | [feature/internal-invitations](https://github.com/VuHuuQuan1692003/bai-thi-cuoi-mon/compare/feature/contract-lifecycle...feature/internal-invitations) |
| Giao diện ký hai cột và xem PDF | `feature/internal-invitations` | [ui/signing-layout](https://github.com/VuHuuQuan1692003/bai-thi-cuoi-mon/compare/feature/internal-invitations...ui/signing-layout) |
| Dashboard, danh sách hợp đồng và điều hướng trang ký | `ui/signing-layout` | [feature/dashboard](https://github.com/VuHuuQuan1692003/bai-thi-cuoi-mon/compare/ui/signing-layout...feature/dashboard) |
| Trung tâm thông báo, nhắc hạn và kiểm thử | `feature/dashboard` | [feature/notifications](https://github.com/VuHuuQuan1692003/bai-thi-cuoi-mon/compare/feature/dashboard...feature/notifications) |

## Hiện trạng và phạm vi

Mục tiêu demo là tạo hợp đồng, gửi đúng người, theo dõi tiến độ và tải bản đã ký. Ưu tiên P0 trước khi nộp, P1 để hoàn thiện bản demo và P2 cho giai đoạn triển khai thực tế. Các ô trống là công việc dự kiến. Quy tắc về phí, thời hạn và lưu trữ bên dưới là đề xuất để kiểm thử, cần chốt trước khi áp dụng thực tế.

- Dùng lại React Router, Axios, JWT, bcryptjs, Express ESM, mysql2 và Zod của base.
- User quản lý hợp đồng, nhãn và mẫu chữ ký riêng. Admin xem thêm tổng hợp toàn hệ thống, không xem PDF riêng của người khác.
- Đã có danh bạ khách hàng, lưu nháp, tải 1–5 PDF, kéo thả vị trí ký, ký vẽ tay, mời nhiều bên qua email, gửi lại lời mời và tải bản đã ký.
- Máy chủ lưu bản gốc và đơn giá trong transaction. Hiện ghi nhận 5.000 đ/PDF khi bắt đầu ký, chưa thu tiền. Xóa mềm giữ lịch sử phí. Liên kết mời có hạn 72 giờ riêng với hạn ký dự kiến.

## Tiến độ triển khai
- Đã thêm migration 009–013. Chạy kiểm thử tích hợp bằng `cd server` rồi `node scripts/test-lifecycle.js` trên MySQL phát triển đã migrate. Thư được mô phỏng, dữ liệu thử được dọn sau khi chạy.
- Còn thiếu ở P0 gồm ảnh đại diện, xác thực email riêng cho tài khoản tự đăng ký, tư cách đại diện, phân biệt xem trước với tải PDF trong nhật ký, kiểm thử SMTP thực và giao diện trên điện thoại.
- Thay đổi quyền, khóa hoặc mở khóa và đổi mật khẩu sẽ vô hiệu hóa các phiên hiện có. Admin không tự khóa hoặc đổi vai trò của chính mình.

## Mốc 1 · P0 — Hoàn thiện luồng ký và phân quyền

### 1.1. Vòng đời hợp đồng

| Trạng thái hiện tại | Người thực hiện và điều kiện | Kết quả |
|---|---|---|
| Nháp | Chủ sở hữu sửa, chọn người ký, đặt hạn, kiểm tra PDF và xác nhận phí | Đang xử lý khi gửi hợp lệ |
| Đang xử lý | Người được phân công ký phần của mình trước hạn | Còn chờ nếu thiếu chữ ký, hoàn thành khi đủ |
| Đang xử lý | Người được mời chưa ký từ chối và nhập lý do | Đã từ chối, dừng các lượt còn lại |
| Đang xử lý | Chủ sở hữu thu hồi và ghi lý do | Đã hủy, vô hiệu hóa lời mời |
| Đang xử lý | Đến hạn ký | Hết hạn, dừng nhận chữ ký |
| Đã từ chối, đã hủy hoặc hết hạn | Chủ sở hữu sao chép để sửa và gửi lại | Nháp mới liên kết bản cũ, không sao chép chữ ký |

- [x] Tách quyền từ chối khỏi API đổi trạng thái của chủ hợp đồng. Kiểm tra vai trò người ký, thời hạn và trạng thái ở máy chủ trong cùng transaction. Chỉ cho sửa nội dung bản nháp.
- [x] Cho phép gia hạn trước khi hết hạn, ghi hạn cũ và mới. Kiểm tra hạn ngay khi ký kể cả khi tác vụ định kỳ chưa chạy. Hiển thị múi giờ rõ ràng.
- [x] Giữ lịch sử hợp đồng đã dừng cho các bên liên quan. Hiển thị lý do, người thực hiện, thời điểm và tiến độ từng bên.

### 1.2. Danh tính và quyền ký

- [ ] Tách tự ký và ký từ xa. Tự ký chỉ áp dụng cho chính chủ. Mỗi bên ký từ xa phải gắn với tài khoản hoặc email đã xác thực trước khi ký. Chặn việc tự gán người nhập tay cho chủ hợp đồng.
- [ ] Hiển thị người ký, tư cách cá nhân hoặc đại diện, tài liệu và vị trí ký. Yêu cầu xác nhận đã đọc và đồng ý trước khi ký. Lưu người ký, thời điểm, cách xác thực và phiên bản PDF.
- [ ] Kiểm tra dữ liệu cũ trước khi chuyển đổi. Giữ nguyên PDF đã ký, yêu cầu xác nhận lại các bên chưa xác định trước khi tiếp tục.

### 1.3. Gửi lời mời và ghi nhận phí

- [x] Mời nội bộ tài khoản đã kích hoạt, kể cả khi chọn từ danh bạ theo email. SMTP và HTTPS chỉ bắt buộc khi cần gửi thư kích hoạt. Nếu chưa thể gửi thư kích hoạt, giữ toàn bộ hợp đồng ở trạng thái nháp miễn phí. Lỗi thư thông báo không chặn ký nội bộ.
- [x] Lưu yêu cầu gửi cùng transaction với hợp đồng. Sau khi lưu, gửi thư và theo dõi từng người nhận theo trạng thái chờ gửi, đã gửi hoặc lỗi. Cho thử lại từng thư lỗi và vô hiệu hóa liên kết cũ khi cấp lại thành công.
- [x] Đề xuất chỉ ghi phí một lần khi gửi thành công toàn bộ lời mời ban đầu hoặc khi bắt đầu tự ký. Nếu gửi một phần, hiển thị phí tạm tính riêng. Gửi lại và nhắc ký không phát sinh phí. Tách số phí đã ghi nhận khỏi doanh thu thực thu.

### 1.4. Nhật ký hoạt động

- [ ] Ghi sự kiện tạo, sửa, thay tài liệu, gửi, gửi lại, mở, ký, từ chối, gia hạn, thu hồi, hết hạn, hoàn thành, tải xuống và xóa. Các thay đổi dữ liệu và sự kiện tương ứng phải cùng thành công hoặc cùng hoàn tác.
- [ ] Hiển thị dòng thời gian theo hợp đồng, gồm người thực hiện, thời điểm, phiên bản, trạng thái và lý do. Giới hạn quyền xem, không ghi mật khẩu, mã xác thực hoặc liên kết bí mật.

### 1.5. Tài khoản và quản trị

- [ ] Người dùng xem và sửa hồ sơ, ảnh, số điện thoại, doanh nghiệp, mã số thuế, chức vụ, đổi mật khẩu và xác thực email.
- [x] Admin tìm kiếm, lọc, phân trang, xem chi tiết, khóa, mở khóa và phân quyền tài khoản. Bảo vệ tài khoản quản trị cuối cùng, ghi nhật ký mọi thay đổi.
- [x] Kiểm tra tài khoản bị khóa và quyền hiện hành trên API kể cả khi JWT còn hạn. Quyền Admin không tự cấp quyền xem PDF hoặc ký thay.

**Nghiệm thu P0** — Dùng ba tài khoản chủ hợp đồng, khách và Admin. Chạy luồng ký thành công và các nhánh từ chối, thu hồi, quá hạn, gửi lỗi rồi thử lại. Kiểm tra ký đồng thời với thu hồi chỉ tạo một kết quả hợp lệ, không trùng phí và không mất lịch sử.

## Mốc 2 · P1 — Hoàn thiện trải nghiệm và báo cáo

### 2.1. Điều phối ký và thông báo

- [ ] Giữ chế độ song song, thêm ký tuần tự. Chỉ người đến lượt được ký và nhận lời mời. Với luồng tuần tự, nhóm nhận ban đầu chỉ gồm lượt đầu tiên. Dừng gửi khi hợp đồng kết thúc.
- [ ] Thêm yêu cầu chỉnh sửa kèm lý do. Khi chủ hợp đồng chấp nhận, thu hồi bản cũ, tạo nháp phiên bản mới và yêu cầu ký lại. Cho xem lịch sử phiên bản.
- [x] Chuông và trang /notifications có số chưa đọc, bộ lọc, phân trang, đánh dấu đã đọc từng mục hoặc tất cả và liên kết tới hợp đồng. Khi tab đang mở, kiểm tra mỗi 15 giây.
- [x] Thông báo khi có lời mời, đối tác ký, từ chối, thu hồi, gia hạn, sắp hết hạn, hết hạn hoặc hoàn thành. Nhắc người chưa ký một lần trong 24 giờ cuối của mỗi hạn ký.
- [ ] Tùy chỉnh email, nhắc từng người và thông báo khi đến lượt ký tuần tự, yêu cầu sửa hoặc gửi thư lỗi.

### 2.2. Quản lý tài liệu và tài khoản

- [ ] Tách Tổng quan khỏi danh sách hợp đồng. Thêm bộ lọc chờ tôi ký, chờ đối tác, sắp hết hạn, đã kết thúc và thùng rác. Cho sao chép hợp đồng thành nháp.
- [ ] Hiển thị ngày xóa, thời hạn lưu và khôi phục tài liệu đủ điều kiện. Khôi phục không kích hoạt lại lời mời, không đổi phí và không làm mất quyền truy cập bản hoàn thành của bên khác.
- [ ] Thêm quên mật khẩu qua liên kết dùng một lần có thời hạn, hỗ trợ gửi yêu cầu đặt lại từ Admin và quản lý các phiên đăng nhập.

### 2.3. Cấu hình, thống kê và xuất báo cáo

- [ ] Admin quản lý đơn giá, loại hợp đồng, giới hạn PDF, hạn lời mời, lịch nhắc, mẫu email và hạn mức miễn phí. Lưu đơn giá tại thời điểm xác nhận gửi, giữ giá cũ cho hợp đồng đã tính phí.
- [ ] Dashboard cá nhân hiển thị việc cần làm, hợp đồng gần đây, số lượng theo tháng và trạng thái, tỷ lệ hoàn thành, chi phí và khách hàng có nhiều hợp đồng nhất.
- [ ] Dashboard Admin thống kê tài khoản mới, tăng trưởng, hợp đồng, phí, tỷ lệ hoàn thành, lỗi email, dung lượng và mức sử dụng từng tài khoản. Bổ sung quản lý hạn mức.
- [ ] Lọc theo khoảng thời gian, xuất Excel báo cáo và PDF lịch sử ký. Ghi rõ công thức, phạm vi dữ liệu và quyền xem từng báo cáo.

**Nghiệm thu P1** — Demo ba bên ký tuần tự, kiểm tra người chưa đến lượt bị chặn. Kiểm tra thông báo và số chưa đọc, thử khôi phục tài liệu, thay đơn giá rồi đối chiếu hợp đồng cũ, biểu đồ và dữ liệu xuất.

## Mốc 3 · Kiểm thử và bàn giao trước khi nộp
- [ ] Chuẩn hóa module khách hàng, ký và lời mời theo routes → controller → service → repository, dùng Zod cho dữ liệu đầu vào. Mọi thay đổi CSDL qua migration mới, không sửa migration đã chạy.
- [ ] Bổ sung seed chạy lại được, ERD, tài liệu API và middleware, hướng dẫn cấu hình email, hướng dẫn chạy và kịch bản demo trong README. Không dùng tài liệu thật khi demo.
- [ ] Kiểm tra phân trang phía máy chủ, tìm kiếm, lọc và sắp xếp trên danh sách chính. Mỗi màn hình có trạng thái tải, rỗng, lỗi, xác nhận thao tác nguy hiểm và khóa nút khi gửi.
- Kiểm thử trên máy sạch và điện thoại, đo phản hồi trên dữ liệu mẫu (<1 giây), kiểm tra console và thử bấm đúp, mất mạng, hết hạn JWT.
- Đối chiếu quyền hai tài khoản, 401/403, thử rollback khi file thứ hai lỗi, kiểm tra phí và bản gốc sau ký.
- Sinh viên xác nhận đề tài với giảng viên, dùng nhánh Git và PR, rà soát bí mật trước khi nộp.

- [ ] Demo lặp lại từ đăng nhập đến tải bản đã ký trên dữ liệu seed, không chỉnh tay CSDL. Trình diễn ít nhất ba lỗi có kiểm soát, kiểm tra giao diện, dữ liệu và nhật ký sau mỗi lần.

## Mốc 4 · P2 — Mở rộng sau demo

- [ ] **Hiệu lực hợp đồng** — Tách ngày bắt đầu, kết thúc và trạng thái hiệu lực khỏi trạng thái ký. Nhắc sắp hết hiệu lực, tạo phụ lục hoặc hợp đồng gia hạn liên kết bản gốc.
- [ ] **Thư viện mẫu** — Admin và người dùng quản lý mẫu theo quyền, điền dữ liệu khách hàng, giá trị và thời hạn, xem trước, tạo PDF rồi chuyển sang luồng ký.
- [ ] **Kho tài liệu** — Thư mục, yêu thích, ghim, di chuyển và tải hàng loạt. Chốt thời gian lưu, điều kiện xóa vĩnh viễn và cách bảo toàn nhật ký, lịch sử phí.
- [ ] **Tổ chức** — Quản lý doanh nghiệp, phòng ban, người phê duyệt, người ký và người nhận bản sao. Thêm ký trực tiếp trên cùng thiết bị với bước xác nhận riêng cho từng bên.
- [ ] **Tài chính** — Chốt chính sách phí khi hủy, từ chối, hết hạn hoặc gửi lỗi. Làm ví mô phỏng trước, gồm nạp tiền, kiểm tra số dư, trừ và hoàn phí, lịch sử theo hợp đồng và thông báo giao dịch. Sau đó tích hợp cổng thanh toán, đối soát webhook, quản lý gói dịch vụ và báo cáo thực thu.
- [ ] **Xác thực và tài liệu thật** — Bổ sung OTP trước khi ký, tích hợp nhà cung cấp ký số, kiểm tra tính toàn vẹn tài liệu, quét file, cô lập xử lý PDF và lưu trữ riêng trước khi nhận tài liệu thật.

**Nghiệm thu P2** — Kiểm tra hợp đồng đã ký nhưng chưa có hiệu lực, gia hạn không sửa bản gốc, phân quyền theo tổ chức, giao dịch lặp không trừ tiền hai lần và phát hiện tài liệu bị thay đổi sau ký số.
