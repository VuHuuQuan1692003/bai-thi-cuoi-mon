import * as repo from './notifications.repository.js';
import { missing } from '../shared.js';
export async function list(uid, { page, unread, limit }) {
  const counts = await repo.summary(uid);
  const total = unread === '1' ? counts.unread : counts.total;
  const current = Math.min(page, Math.max(1, Math.ceil(total / limit)));
  const rows = await repo.list(uid, unread === '1', limit, (current - 1) * limit);
  return { ...counts, total, page: current, rows };
}
export async function read(uid, id) {
  const result = await repo.read(uid, id);
  if (!result.affectedRows) throw missing();
}
export const readAll = repo.readAll;
