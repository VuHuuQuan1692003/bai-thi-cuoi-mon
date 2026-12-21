# Kế hoạch InkFlow

## Mốc 1 · Bản cơ bản
- Dùng lại React Router, Axios, JWT, bcryptjs, Express ESM, mysql2 và Zod của base.
- User quản lý hợp đồng, nhãn và mẫu chữ ký riêng. Admin xem thêm tổng hợp toàn hệ thống, không xem PDF riêng của người khác.
- Chọn 1–5 PDF, báo phí tạm tính, xác nhận tạo. Server tính 5.000 đ/file, lưu nguyên bản và phí trong cùng transaction. Xóa mềm để giữ lịch sử phí.
- Xem file, chọn chữ ký vẽ tay, chèn cùng một mẫu vào cuối mỗi PDF, tải bản đã ký. Chỉ sửa và xóa khi chờ ký.
- Bàn giao migration, seed, ERD, API, hướng dẫn chạy và demo.

## Mốc 2 · Kiểm thử trước khi nộp
- Kiểm thử trên máy sạch và điện thoại, đo phản hồi trên dữ liệu mẫu (<1 giây), kiểm tra console và thử bấm đúp, mất mạng, hết hạn JWT.
- Đối chiếu quyền hai tài khoản, 401/403, thử rollback khi file thứ hai lỗi, kiểm tra phí và bản gốc sau ký.
- Sinh viên xác nhận đề tài với giảng viên, dùng nhánh Git và PR, rà soát bí mật trước khi nộp.

## Mốc 3 · Mở rộng sau demo
- Kéo thả vị trí ký trên trang xem trước, mời nhiều bên qua email, nhật ký kiểm toán.
- Chốt bảng giá và quy tắc hoàn phí, tích hợp cổng thanh toán và đối soát webhook. Hiện chỉ ghi nhận phí.
- Tích hợp nhà cung cấp ký số, quét file, cô lập xử lý PDF và lưu trữ riêng trước khi nhận tài liệu thật.
