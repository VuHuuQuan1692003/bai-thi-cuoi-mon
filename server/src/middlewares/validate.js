import { AppError } from '../utils/AppError.js';

/**
 * validate({ body, query, params }) với các zod schema.
 * Kết quả đã parse: req.body, req.validatedQuery, req.params.
 */
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    const targets = [
      ['body', body, (v) => (req.body = v)],
      ['query', query, (v) => (req.validatedQuery = v)],
      ['params', params, (v) => (req.params = v)],
    ];
    for (const [where, schema, assign] of targets) {
      if (!schema) continue;
      const result = schema.safeParse(req[where]);
      if (!result.success) {
        const details = result.error.issues.map((i) => ({ path: [where, ...i.path].join('.'), message: i.message }));
        return next(new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', details));
      }
      assign(result.data);
    }
    next();
  };
}
