import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Email không hợp lệ').max(255);
// bcrypt chỉ dùng 72 byte đầu nên giới hạn 72 ký tự
const password = z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự').max(72, 'Mật khẩu tối đa 72 ký tự');

export const registerSchema = z.object({
  email,
  password,
  name: z.string().trim().min(1, 'Tên không được để trống').max(100),
});

export const loginSchema = z.object({
  invite: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  newPassword: password.optional(),
  email,
  password: z.string().min(1, 'Nhập mật khẩu').max(72),
});
