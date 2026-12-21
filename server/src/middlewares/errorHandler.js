import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

const DB_DOWN_CODES = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
]);

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Body không phải JSON hợp lệ' } });
  }
  if (DB_DOWN_CODES.has(err?.code)) {
    console.error(`[db] ${err.code}: ${err.message}`);
    return res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Không kết nối được database' } });
  }
  console.error(err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Lỗi máy chủ',
      ...(env.nodeEnv === 'production' ? {} : { details: String(err?.stack || err) }),
    },
  });
}
