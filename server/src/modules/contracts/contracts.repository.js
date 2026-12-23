import { active, event, stop, expire } from './lifecycle.js';
import { assignParties, resolveParties, mailer } from '../invitations.js';
import { repository, missing, transaction } from '../shared.js';
import { pool, query } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
export async function history(read, id) {
  return read(
    'SELECT e.action,e.detail,e.created_at,u.name actor FROM contract_events e LEFT JOIN users u ON u.id=e.actor_id WHERE e.contract_id=? ORDER BY e.id DESC LIMIT 100',
    [id],
  );
}
const base = repository(
  'contracts',
  'id,name,code,contract_type,unit_price,created_at,signed_at,status,fee_recorded,deadline,stop_reason,stopped_at,stopped_by,previous_id',
  'AND deleted_at IS NULL',
);
async function lock(db, uid, id, allowed = ['draft']) {
  const [[row]] = await db.query(
    'SELECT status,deadline FROM contracts WHERE id=? AND user_id=? AND deleted_at IS NULL FOR UPDATE',
    [id, uid],
  );
  if (!row) throw missing();
  if (!allowed.includes(row.status))
    throw new AppError(409, 'STATUS', 'Trạng thái hiện tại không cho phép thao tác này.');
  if (row.status === 'processing') active(row);
  return row;
}
export default {
  ...base,
  async list(...args) {
    await expire();
    return base.list(...args);
  },
  extend(uid, id, deadline) {
    return transaction(async (db) => {
      const row = await lock(db, uid, id, ['processing']);
      if (deadline <= new Date() || (row.deadline && deadline <= row.deadline))
        throw new AppError(400, 'DATE', 'Hạn mới phải sau hạn hiện tại và thời điểm hiện tại.');
      await db.query('UPDATE contracts SET deadline=?,deadline_reminded_at=NULL WHERE id=?', [deadline, id]);
      await event(
        db,
        id,
        uid,
        'extended',
        (row.deadline?.toISOString() ?? '—') + ' → ' + deadline.toISOString(),
      );
    });
  },
  copy(uid, id) {
    return transaction(async (db) => {
      await lock(db, uid, id, ['rejected', 'cancelled', 'expired']);
      const [r] = await db.query(
        "INSERT INTO contracts(user_id,name,unit_price,request_id,contract_type,parties,status,previous_id) SELECT user_id,name,unit_price,UUID(),contract_type,parties,'draft',id FROM contracts WHERE id=?",
        [id],
      );
      await db.query(
        'INSERT INTO documents(contract_id,name,original_pdf,placements) SELECT ?,name,original_pdf,placements FROM documents WHERE contract_id=? ORDER BY id',
        [r.insertId, id],
      );
      await db.query(
        'INSERT INTO contract_tags(contract_id,tag_id) SELECT ?,tag_id FROM contract_tags WHERE contract_id=?',
        [r.insertId, id],
      );
      await event(db, r.insertId, uid, 'copied', String(id));
      return { id: r.insertId };
    });
  },
  async find(uid, id) {
    const row = await base.find(uid, id);
    if (!row) throw missing();
    const [layout] = await query('SELECT parties FROM contracts WHERE id=? AND user_id=?', [id, uid]);
    row.parties = layout.parties;
    row.events = await history(query, id);
    row.shared = !!(await query('SELECT 1 FROM signing_parties WHERE contract_id=? LIMIT 1', [id])).length;
    row.files = await query('SELECT id,name,placements FROM documents WHERE contract_id=? ORDER BY id', [id]);
    row.tags = (await query('SELECT tag_id FROM contract_tags WHERE contract_id=?', [id])).map(
      (t) => t.tag_id,
    );
    return row;
  },
  transition(uid, id, status, reason) {
    return transaction(async (db) => {
      await lock(db, uid, id, ['processing']);
      await stop(db, id, uid, status, reason);
    });
  },
  async stats(uid) {
    await expire();
    const [row] = await query(
      `SELECT COUNT(DISTINCT IF(c.deleted_at IS NULL,c.id,NULL)) total,
COUNT(DISTINCT IF(c.deleted_at IS NULL AND c.status='draft',c.id,NULL)) draft,
COUNT(DISTINCT IF(c.deleted_at IS NULL AND c.status='processing',c.id,NULL)) processing,
COUNT(DISTINCT IF(c.deleted_at IS NULL AND c.status='rejected',c.id,NULL)) rejected,
COUNT(DISTINCT IF(c.deleted_at IS NULL AND c.status='completed',c.id,NULL)) completed,
COUNT(DISTINCT IF(c.deleted_at IS NULL AND c.status='cancelled',c.id,NULL)) cancelled,COUNT(DISTINCT IF(c.deleted_at IS NULL AND c.status='expired',c.id,NULL)) expired,
COALESCE(SUM(IF(c.status='processing' AND c.fee_recorded=0 AND d.id IS NOT NULL,c.unit_price,0)),0) pendingFees,
COALESCE(SUM(IF(c.fee_recorded=0 OR d.id IS NULL,0,c.unit_price)),0) fees FROM contracts c LEFT JOIN documents d ON d.contract_id=c.id WHERE (? IS NULL OR c.user_id=?)`,
      [uid, uid],
    );
    return { ...row, signed: row.completed };
  },
  save(
    uid,
    { name, tags, deadline, requestId, code, contractType, parties, originalIds, status = 'processing' },
    id,
    files,
    price,
  ) {
    return transaction(async (db) => {
      const recipients = status === 'processing' && parties ? await resolveParties(db, uid, parties) : [];
      const requiresActivation = recipients.some((r) => r.activation);
      const savedDraft = requiresActivation && !mailer.ready();
      if (savedDraft) status = 'draft';
      if (id) {
        await lock(db, uid, id, ['draft']);
        if (originalIds) {
          const [current] = await db.query('SELECT id FROM documents WHERE contract_id=? ORDER BY id', [id]);
          if (current.length !== originalIds.length || current.some((doc, i) => doc.id !== originalIds[i]))
            throw new AppError(409, 'STALE', 'Hợp đồng đã thay đổi. Hãy tải lại trang trước khi sửa.');
          await db.query(
            'UPDATE contracts SET status=?,name=?, code=?, contract_type=?, parties=? WHERE id=?',
            [status, name, code, contractType, JSON.stringify(parties), id],
          );
          await db.query('DELETE FROM documents WHERE contract_id=?', [id]);
        } else await db.query('UPDATE contracts SET name=? WHERE id=?', [name, id]);
        await db.query('DELETE FROM contract_tags WHERE contract_id=?', [id]);
      } else {
        const [r] = await db.query(
          'INSERT INTO contracts(user_id,name,unit_price,request_id,code,contract_type,parties,status) VALUES(?,?,?,?,?,?,?,?)',
          [
            uid,
            name,
            price,
            requestId,
            code ?? null,
            contractType ?? null,
            parties ? JSON.stringify(parties) : null,
            status,
          ],
        );
        id = r.insertId;
      }
      if (files?.length) {
        for (const file of files)
          await db.query('INSERT INTO documents(contract_id,name,original_pdf,placements) VALUES(?,?,?,?)', [
            id,
            file.name,
            file.buffer,
            file.placements ? JSON.stringify(file.placements) : null,
          ]);
      }
      for (const tag of tags) {
        const [r] = await db.query(
          'INSERT INTO contract_tags(contract_id,tag_id) SELECT ?,id FROM tags WHERE user_id=? AND id=?',
          [id, uid, tag],
        );
        if (!r.affectedRows) throw missing();
      }
      if (parties) {
        if (status === 'processing' && deadline && deadline <= new Date())
          throw new AppError(400, 'DATE', 'Hạn ký phải ở tương lai.');
        await db.query('UPDATE contracts SET deadline=?,unit_price=? WHERE id=?', [
          deadline ?? null,
          price,
          id,
        ]);
      }

      const shared = status === 'processing' && recipients.some((r) => r.id !== uid);
      const internal = shared ? await assignParties(db, uid, id, recipients) : 0;
      await event(db, id, uid, parties && status === 'processing' ? 'started' : 'draft');
      if (!requiresActivation && status === 'processing' && parties)
        await db.query('UPDATE contracts SET fee_recorded=1 WHERE id=?', [id]);
      return {
        id,
        shared,
        internal,
        savedDraft,
        activationRequired: savedDraft ? recipients.flatMap((r, i) => (r.activation ? [i] : [])) : undefined,
      };
    });
  },
  remove(uid, id) {
    return transaction(async (db) => {
      await lock(db, uid, id);
      await event(db, id, uid, 'deleted');
      await db.query('UPDATE contracts SET deleted_at=NOW() WHERE id=?', [id]);
    });
  },
  async download(uid, { id, doc, version }) {
    const column = version === 'signed' ? 'signed_pdf' : 'original_pdf';
    const [row] = await query(
      'SELECT ' +
        column +
        ' pdf FROM documents d JOIN contracts c ON c.id=d.contract_id WHERE c.user_id=? AND c.deleted_at IS NULL AND c.id=? AND d.id=?',
      [uid, id, doc],
    );
    if (!row?.pdf) throw missing();
    await event(pool, id, uid, 'file', doc + ' · ' + version);
    return row.pdf;
  },
  sign(uid, id, signatures, draw) {
    return transaction(async (db) => {
      await lock(db, uid, id, ['processing']);
      const [assigned] = await db.query('SELECT 1 FROM signing_parties WHERE contract_id=? LIMIT 1', [id]);
      if (assigned.length) throw new AppError(409, 'SHARED', 'Mỗi bên phải tự ký hợp đồng này.');
      const [[layout]] = await db.query('SELECT parties FROM contracts WHERE id=?', [id]);
      if (
        !layout.parties?.length ||
        layout.parties.some((p) => p.source?.type !== 'user' || p.source.id !== uid)
      )
        throw new AppError(
          409,
          'PARTNER',
          'Hợp đồng cũ có bên ký chưa xác định. Hãy thu hồi và sao chép thành nháp để chọn lại.',
        );
      if (signatures.length !== (layout.parties?.length ?? 1))
        throw new AppError(400, 'SIGNATURES', 'Chọn chữ ký cho từng bên');
      const ids = signatures.filter((s) => typeof s === 'number');
      const [samples] = ids.length
        ? await db.query('SELECT id,strokes FROM signatures WHERE user_id=? AND id IN (?)', [uid, ids])
        : [[]];
      const strokes = signatures.map((s) =>
        typeof s === 'number' ? samples.find((item) => item.id === s)?.strokes : s.strokes,
      );
      if (strokes.some((s) => !s)) throw missing();
      const [docs] = await db.query('SELECT id,original_pdf,placements FROM documents WHERE contract_id=?', [
        id,
      ]);
      for (const doc of docs) {
        const bytes = await draw(doc.original_pdf, strokes, doc.placements);
        await db.query('UPDATE documents SET signed_pdf=? WHERE id=?', [bytes, doc.id]);
      }
      await event(db, id, uid, 'signed', 'JWT · PDF #' + docs.map((d) => d.id).join(', '));
      await event(db, id, uid, 'completed');
      await db.query("UPDATE contracts SET signed_at=NOW(),status='completed' WHERE id=?", [id]);
    });
  },
};
