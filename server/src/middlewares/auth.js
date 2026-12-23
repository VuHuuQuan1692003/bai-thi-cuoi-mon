import { query } from '../config/db.js';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const unauthorized = (message = 'Chưa đăng nhập hoặc phiên hết hạn') =>
  new AppError(401, 'UNAUTHORIZED', message);

/** Đọc "Authorization: Bearer <token>", gắn req.user = { id }. */
export function requireAuth(req, _res, next) {
  const match = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '');
  if (!match) return next(unauthorized());
  try {
    const payload = jwt.verify(match[1], env.jwtSecret);
    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || id <= 0) return next(unauthorized());
    query('SELECT session_version,locked FROM users WHERE id=?', [id])
      .then(([user]) => {
        if (!user || user.locked || user.session_version !== (payload.version ?? 0))
          return next(unauthorized());
        req.user = { id };
        next();
      })
      .catch(next);
  } catch {
    next(unauthorized());
  }
}
