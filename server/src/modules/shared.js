import { z } from 'zod';
import { Router } from 'express';
import { query, execute, pool } from '../config/db.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireOwner } from '../middlewares/access.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler as wrap } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
export const id = z.coerce.number().int().positive().safe();
export const params = z.object({ id });
export const filters = z.object({
  page: id.max(100000).default(1),
  q: z.string().trim().max(120).default(''),
  sort: z.enum(['new', 'old', 'name']).default('new'),
});
export const name = z.string().trim().min(1, 'Vui lòng nhập tên').max(80);
export const missing = () => new AppError(404, 'MISSING', 'Không tìm thấy dữ liệu');
export async function transaction(fn) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const value = await fn(db);
    await db.commit();
    return value;
  } catch (e) {
    await db.rollback();
    throw e;
  } finally {
    db.release();
  }
}
// Only module constants supply identifiers.
export function repository(table, columns = '*', extra = '') {
  const where = ' FROM ' + table + ' WHERE user_id=? ' + extra;
  return {
    async find(uid, id) {
      return (await query('SELECT ' + columns + where + ' AND id=?', [uid, id]))[0];
    },
    async list(uid, { q, page, sort, status }) {
      const order = { new: 'id DESC', old: 'id ASC', name: 'name,id' }[sort];
      const args = [uid, '%' + q + '%'];
      const clause = where + ' AND name LIKE ?' + (status ? ' AND status=?' : '');
      if (status) args.push(status);
      const rows = await query(
        'SELECT ' + columns + clause + ' ORDER BY ' + order + ' LIMIT 8 OFFSET ?',
        [...args, (page - 1) * 8],
      );
      const [{ total }] = await query('SELECT COUNT(*) total' + clause, args);
      return { rows, total };
    },
    async save(uid, { name, strokes }, id) {
      const data = { name, ...(strokes ? { strokes: JSON.stringify(strokes) } : {}) };
      if (id) {
        await execute('UPDATE ' + table + ' SET ? WHERE user_id=? AND id=?', [data, uid, id]);
        return { id };
      }
      return {
        id: (await execute('INSERT INTO ' + table + ' SET ?', [{ ...data, user_id: uid }])).insertId,
      };
    },
    async remove(uid, id) {
      await execute('DELETE FROM ' + table + ' WHERE user_id=? AND id=?', [uid, id]);
    },
  };
}
export function service(repo) {
  return {
    ...repo,
    async save(...args) {
      try {
        return await repo.save(...args);
      } catch (e) {
        if (e.code === 'ER_DUP_ENTRY')
          throw new AppError(409, 'DUPLICATE', 'Tên hoặc yêu cầu đã tồn tại');
        throw e;
      }
    },
  };
}
export function controller(s) {
  return {
    list: wrap(async (r, res) => res.json(await s.list(r.user.id, r.validatedQuery))),
    get: wrap(async (r, res) => res.json(await s.find(r.user.id, r.params.id))),
    save: wrap(async (r, res) =>
      res.status(r.params.id ? 200 : 201).json(await s.save(r.user.id, r.body, r.params.id, r.files)),
    ),
    remove: wrap(async (r, res) => {
      await s.remove(r.user.id, r.params.id);
      res.sendStatus(204);
    }),
  };
}
export function routes(
  c,
  repo,
  body,
  create = [validate({ body })],
  update = [validate({ body })],
  listSchema = filters,
) {
  const router = Router();
  router.use(requireAuth);
  router.get('/', validate({ query: listSchema }), c.list);
  router.post('/', ...create, c.save);
  router
    .route('/:id')
    .all(validate({ params }), requireOwner(repo))
    .get(c.get)
    .put(...update, c.save)
    .delete(c.remove);
  return router;
}
