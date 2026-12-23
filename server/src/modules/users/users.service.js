import bcrypt from 'bcryptjs';
import { transaction } from '../shared.js';
import { usersRepository as repo } from './users.repository.js';
import { AppError } from '../../utils/AppError.js';
export default {
  list: repo.list,
  profile: repo.profile,
  async manage(actor, id, data) {
    await transaction(async (db) => {
      if (!(await repo.manage(db, actor, id, data)))
        throw new AppError(403, 'ACCESS', 'Không thể thay đổi tài khoản này.');
    });
  },
  async password(id, { current, password }) {
    const user = await repo.findById(id);
    if (!(await bcrypt.compare(current, user.password_hash)) || current === password)
      throw new AppError(
        400,
        'PASSWORD',
        'Kiểm tra mật khẩu hiện tại và chọn mật khẩu mới khác mật khẩu cũ.',
      );
    const result = await repo.password(id, user.password_hash, await bcrypt.hash(password, 10));
    if (!result.affectedRows) throw new AppError(409, 'STALE', 'Hãy đăng nhập lại.');
  },
};
