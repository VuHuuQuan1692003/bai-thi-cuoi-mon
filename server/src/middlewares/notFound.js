import { AppError } from '../utils/AppError.js';

export const notFound = (req, _res, next) =>
  next(new AppError(404, 'NOT_FOUND', `Không tìm thấy ${req.method} ${req.originalUrl}`));
