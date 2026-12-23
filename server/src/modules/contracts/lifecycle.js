import { transaction } from '../shared.js';
import { AppError } from '../../utils/AppError.js';
export async function event(db, id, uid, action, detail = null) {
  await db.query(
    'INSERT INTO contract_events(contract_id,actor_id,action,detail) VALUES(?,?,?,?)',
    [id, uid, action, detail],
  );
}
export function active(row) {
  if (row.status !== 'processing' || (row.deadline && row.deadline.getTime() <= Date.now()))
    throw new AppError(409, 'STATUS', 'Hợp đồng đã dừng hoặc hết hạn ký.');
}
export async function stop(db, id, uid, status, reason) {
  await db.query('UPDATE contracts SET status=?,stop_reason=?,stopped_by=?,stopped_at=NOW() WHERE id=?', [
    status,
    reason,
    uid,
    id,
  ]);
  await db.query(
    'UPDATE signing_invites SET link_hash=NULL,password_hash=NULL,expires_at=NULL WHERE contract_id=?',
    [id],
  );
  await event(db, id, uid, status, reason);
}
export async function expire() {
  return transaction(async (db) => {
    const [rows] = await db.query(
      "SELECT id FROM contracts WHERE status='processing' AND deadline<=NOW() AND deleted_at IS NULL FOR UPDATE",
    );
    for (const { id } of rows) {
      await db.query("UPDATE contracts SET status='expired',stopped_at=deadline WHERE id=?", [id]);
      await event(db, id, null, 'expired');
    }
  });
}
