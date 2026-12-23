import { query, execute } from '../../config/db.js';

export async function publish(db, eventId, contractId, action, actor) {
  let recipients;
  switch (action) {
    case 'started':
    case 'extended':
    case 'cancelled':
      recipients = 'SELECT user_id FROM signing_invites WHERE contract_id=?';
      break;
    case 'signed':
      recipients = 'SELECT user_id FROM contracts WHERE id=? AND user_id<>?';
      break;
    case 'completed':
    case 'rejected':
    case 'expired':
      recipients =
        'SELECT user_id FROM contracts WHERE id=? UNION SELECT user_id FROM signing_invites WHERE contract_id=?';
      break;
    case 'due':
      recipients = `SELECT user_id FROM signing_parties WHERE contract_id=? AND signed_at IS NULL
 UNION SELECT user_id FROM contracts WHERE id=? AND NOT EXISTS (SELECT 1 FROM signing_parties WHERE contract_id=contracts.id)`;
      break;
    default:
      return;
  }
  const args = [eventId, contractId];
  if (action === 'signed') args.push(actor);
  if (['completed', 'rejected', 'expired', 'due'].includes(action)) args.push(contractId);
  await db.query(
    'INSERT INTO notifications(event_id,user_id) SELECT ?,u.user_id FROM (' + recipients + ') u',
    args,
  );
}

export async function summary(uid) {
  const [data] = await query(
    `SELECT COUNT(*) total,COUNT(*)-COUNT(read_at) unread,COALESCE(MAX(id),0) latest
 FROM notifications WHERE user_id=?`,
    [uid],
  );
  return data;
}
export function list(uid, unread, limit, offset) {
  return query(
    `SELECT n.id,n.read_at,n.created_at,e.action,e.contract_id,c.name,c.code,c.user_id=n.user_id owner,
 a.name actor,CASE WHEN e.action IN ('rejected','cancelled','due','extended') THEN e.detail END detail
 FROM notifications n JOIN contract_events e ON e.id=n.event_id
 JOIN contracts c ON c.id=e.contract_id LEFT JOIN users a ON a.id=e.actor_id
 WHERE n.user_id=?` +
      (unread ? ' AND n.read_at IS NULL' : '') +
      ' ORDER BY n.id DESC LIMIT ? OFFSET ?',
    [uid, limit, offset],
  );
}
export const read = (uid, id) =>
  execute('UPDATE notifications SET read_at=COALESCE(read_at,NOW()) WHERE user_id=? AND id=?', [uid, id]);
export const readAll = (uid, through) =>
  execute('UPDATE notifications SET read_at=NOW() WHERE user_id=? AND id<=? AND read_at IS NULL', [
    uid,
    through,
  ]);
