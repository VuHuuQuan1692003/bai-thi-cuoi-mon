import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { usersRepository } from '../modules/users/users.repository.js';
export const requireRole = (...roles) =>
  asyncHandler(async (req, res, next) => {
    const user = await usersRepository.findById(req.user.id);
    if (!user || !roles.includes(user.role)) throw new AppError(403, 'FORBIDDEN', 'Không đủ quyền');
    next();
  });
export const requireOwner = (repo) =>
  asyncHandler(async (req, res, next) => {
    if (!(await repo.find(req.user.id, req.params.id)))
      throw new AppError(404, 'MISSING', 'Không tìm thấy dữ liệu');
    next();
  });
