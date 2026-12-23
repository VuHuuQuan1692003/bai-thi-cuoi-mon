import { execute } from '../../config/db.js';
import { digest } from '../invitations.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { usersRepository } from '../users/users.repository.js';

// hash giả để so sánh khi email không tồn tại, tránh lộ email qua thời gian phản hồi
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

const toPublic = ({
  session_version: _version,
  password_hash: _omit,
  pending_activation: _pending,
  ...user
}) => user;
const signToken = (userId, version = 0) =>
  jwt.sign({ sub: String(userId), version }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
const emailTaken = () => new AppError(409, 'EMAIL_TAKEN', 'Email đã được đăng ký');

export const authService = {
  async register({ email, password, name }) {
    if (await usersRepository.findByEmail(email)) throw emailTaken();
    const passwordHash = await bcrypt.hash(password, 10);
    let id;
    try {
      id = await usersRepository.create({ email, passwordHash, name });
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') throw emailTaken(); // hai request đồng thời
      throw err;
    }
    const user = await usersRepository.findById(id);
    return { user: toPublic(user), token: signToken(id) };
  },

  async login({ email, password, invite, newPassword }) {
    const user = await usersRepository.findByEmail(email);
    if (user?.locked) throw new AppError(403, 'LOCKED', 'Tài khoản đã bị khóa.');
    if (user?.pending_activation) {
      if (!invite || !newPassword || newPassword === password)
        throw new AppError(
          400,
          'ACTIVATE',
          'Mở liên kết trong email, nhập mật khẩu tạm và đặt mật khẩu mới khác mật khẩu tạm.',
        );
      const hash = await bcrypt.hash(newPassword, 10);
      const result = await execute(
        `UPDATE users u JOIN signing_invites i ON i.user_id=u.id JOIN contracts c ON c.id=i.contract_id
        SET u.password_hash=?,u.pending_activation=0
        WHERE u.id=? AND u.pending_activation=1 AND i.link_hash=? AND i.password_hash=? AND i.expires_at>NOW()
        AND c.status='processing' AND (c.deadline IS NULL OR c.deadline>NOW()) AND c.deleted_at IS NULL AND u.locked=0`,
        [hash, user.id, digest(invite), digest(password)],
      );
      if (!result.affectedRows)
        throw new AppError(401, 'INVALID_INVITE', 'Lời mời hoặc mật khẩu tạm không hợp lệ hoặc đã hết hạn.');
      return { user: toPublic(user), token: signToken(user.id, user.session_version) };
    }
    const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    return { user: toPublic(user), token: signToken(user.id, user.session_version) };
  },

  async me(userId) {
    const user = await usersRepository.findById(userId);
    if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Tài khoản không còn tồn tại');
    return toPublic(user);
  },
};
