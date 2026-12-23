import { Router } from 'express';
import { z } from 'zod';
import { history } from './contracts/contracts.repository.js';
import { pool, query } from '../config/db.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler as wrap } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { id as userId, params, transaction, missing } from './shared.js';
import { digest, dispatch, mailer } from './invitations.js';
import { body } from './signatures/signatures.schema.js';
import { draw } from './contracts/contracts.service.js';
import { active, event, stop, expire } from './contracts/lifecycle.js';
import { file, reason, listSchema } from './contracts/contracts.schema.js';

const router = Router();
router.use(requireAuth);
router.get(
  '/',
  validate({ query: listSchema }),
  wrap(async (req, res) => {
    await expire();
    const { page, q, sort, status } = req.validatedQuery;
    const args = [req.user.id, req.user.id, '%' + q + '%'];
    const where =
      ` FROM contracts c JOIN signing_invites i ON i.contract_id=c.id
    WHERE i.user_id=? AND c.user_id<>? AND c.deleted_at IS NULL AND c.status<>'draft'
    AND c.name LIKE ? AND EXISTS (SELECT 1 FROM signing_parties p WHERE p.contract_id=c.id AND p.user_id=i.user_id)` +
      (status ? ' AND c.status=?' : '');
    if (status) args.push(status);
    const order = { new: 'c.id DESC', old: 'c.id ASC', name: 'c.name,c.id' }[sort];
    const [rows] = await pool.query(
      `SELECT c.id,c.name,c.code,c.contract_type,c.created_at,c.status,i.sent_at,i.internal_at,c.deadline,c.stop_reason,
    c.status='processing' AND (i.internal_at IS NOT NULL OR i.sent_at IS NOT NULL) AND EXISTS(SELECT 1 FROM signing_parties p WHERE p.contract_id=c.id AND p.user_id=i.user_id AND p.signed_at IS NULL) needs_signature` +
        where +
        ' ORDER BY ' +
        order +
        ' LIMIT 8 OFFSET ?',
      [...args, (page - 1) * 8],
    );
    const [[{ total }]] = await pool.query('SELECT COUNT(*) total' + where, args);
    res.set('Cache-Control', 'no-store').json({ rows, total });
  }),
);
async function access(db, req, lock = false) {
  const { id } = req.params;
  const uid = req.user.id;
  const [[row]] = await db.query(
    'SELECT id,user_id,name,code,status,parties,deadline,stop_reason,stopped_at,stopped_by FROM contracts WHERE id=? AND deleted_at IS NULL' +
      (lock ? ' FOR UPDATE' : ''),
    [id],
  );
  if (!row || row.status === 'draft') throw missing();
  if (row.status === 'processing' && row.deadline && row.deadline <= new Date()) {
    row.status = 'expired';
    row.stopped_at = row.deadline;
  }
  const owner = row.user_id === uid;
  if (!owner) {
    const link = req.get('X-Invite');
    const [match] = await db.query(
      'SELECT 1 FROM signing_invites WHERE contract_id=? AND user_id=?' +
        (link ? ' AND link_hash=? AND expires_at>NOW()' : ''),
      link ? [id, uid, digest(link)] : [id, uid],
    );
    if (!match.length)
      throw new AppError(
        403,
        'INVITE',
        'Sai tài khoản hoặc liên kết đã hết hạn. Hãy mở thư mới nhất hoặc yêu cầu gửi lại.',
      );
  }
  const [parties] = await db.query(
    'SELECT p.party_index,p.user_id,p.signed_at,i.delivery,i.sent_at,i.internal_at FROM signing_parties p LEFT JOIN signing_invites i ON i.contract_id=p.contract_id AND i.user_id=p.user_id WHERE p.contract_id=? ORDER BY p.party_index',
    [id],
  );
  if (!parties.length || (!owner && !parties.some((p) => p.user_id === uid))) throw missing();
  return {
    id,
    name: row.name,
    code: row.code,
    status: row.status,
    deadline: row.deadline,
    stop_reason: row.stop_reason,
    stopped_at: row.stopped_at,
    stopped_by: row.stopped_by,
    owner,
    emailConfigured: owner && mailer.ready(),
    parties: parties.map((p) => ({
      name: row.parties[p.party_index].name,
      signer: row.parties[p.party_index].signer,
      mine: p.user_id === uid,
      internal: owner && !!p.internal_at,
      delivery: owner ? p.delivery : undefined,
      target: owner ? p.user_id : undefined,
      waiting: !owner && p.user_id === uid && !p.sent_at && !p.internal_at,
      signed: !!p.signed_at,
      signedAt: p.signed_at,
    })),
  };
}
router.get(
  '/:id',
  validate({ params }),
  wrap(async (req, res) => {
    const row = await access(pool, req);
    await event(pool, row.id, req.user.id, 'opened');
    const [files] = await pool.query(
      'SELECT id,name,placements FROM documents WHERE contract_id=? ORDER BY id',
      [row.id],
    );
    res.set('Cache-Control', 'no-store').json({ ...row, files, events: await history(query, row.id) });
  }),
);
router.get(
  '/:id/files/:doc/:version',
  validate({ params: file }),
  wrap(async (req, res) => {
    const row = await access(pool, req);
    const { doc, version } = req.params;
    if (version === 'signed' && row.status === 'processing') {
      const [[source]] = await pool.query(
        'SELECT original_pdf,placements FROM documents WHERE contract_id=? AND id=?',
        [row.id, doc],
      );
      if (!source || !row.parties.some((p) => p.signed)) throw missing();
      const [samples] = await pool.query(
        'SELECT strokes FROM signing_parties WHERE contract_id=? ORDER BY party_index',
        [row.id],
      );
      const marks = source.placements.filter((m) => samples[m.party]?.strokes);
      const bytes = marks.length
        ? await draw(
            source.original_pdf,
            samples.map((p) => p.strokes),
            marks,
          )
        : source.original_pdf;
      return res.set('Cache-Control', 'no-store').type('application/pdf').send(bytes);
    }
    const column = version === 'signed' ? 'signed_pdf' : 'original_pdf';
    const [[data]] = await pool.query(
      'SELECT ' + column + ' pdf FROM documents WHERE contract_id=? AND id=?',
      [row.id, doc],
    );
    if (!data?.pdf) throw missing();
    await event(pool, row.id, req.user.id, 'file', doc + ' · ' + version);
    res.set('Cache-Control', 'no-store').attachment('contract.pdf').send(data.pdf);
  }),
);
router.post(
  '/:id/reject',
  validate({ params, body: reason }),
  wrap(async (req, res) => {
    await transaction(async (db) => {
      const row = await access(db, req, true);
      active(row);
      if (row.owner || !row.parties.some((p) => p.mine && !p.signed && !p.waiting))
        throw new AppError(403, 'ROLE', 'Chỉ người được mời chưa ký mới được từ chối.');
      await stop(db, row.id, req.user.id, 'rejected', req.body.reason);
    });
    res.sendStatus(204);
  }),
);
router.post(
  '/:id/resend',
  validate({ params, body: z.object({ target: userId.optional() }).optional() }),
  wrap(async (req, res) => {
    const row = await access(pool, req);
    if (!row.owner || row.status !== 'processing') throw missing();
    if (!mailer.ready())
      throw new AppError(409, 'MAIL', 'Chưa cấu hình gửi email. Lời mời nội bộ vẫn có hiệu lực.');
    res.json(await dispatch(req.user.id, row.id, req.body?.target));
  }),
);
router.post(
  '/:id',
  validate({ params, body: body.pick({ strokes: true }).extend({ consent: z.literal(true) }) }),
  wrap(async (req, res) => {
    await transaction(async (db) => {
      const row = await access(db, req, true);
      if (row.status !== 'processing' || !row.parties.some((p) => p.mine && !p.signed && !p.waiting))
        throw new AppError(409, 'SIGNED', 'Không còn vị trí cần bạn ký.');
      await db.query(
        'UPDATE signing_parties SET signed_at=NOW(), strokes=? WHERE contract_id=? AND user_id=? AND signed_at IS NULL',
        [JSON.stringify(req.body.strokes), row.id, req.user.id],
      );
      const [versions] = await db.query('SELECT id FROM documents WHERE contract_id=? ORDER BY id', [row.id]);
      await event(db, row.id, req.user.id, 'signed', 'JWT · PDF #' + versions.map((d) => d.id).join(', '));
      const [all] = await db.query(
        'SELECT strokes FROM signing_parties WHERE contract_id=? ORDER BY party_index',
        [row.id],
      );
      if (all.some((p) => !p.strokes)) return;
      const [docs] = await db.query('SELECT id,original_pdf,placements FROM documents WHERE contract_id=?', [
        row.id,
      ]);
      for (const doc of docs) {
        const pdf = await draw(
          doc.original_pdf,
          all.map((p) => p.strokes),
          doc.placements,
        );
        await db.query('UPDATE documents SET signed_pdf=? WHERE id=?', [pdf, doc.id]);
      }
      await event(db, row.id, req.user.id, 'completed');
      await db.query("UPDATE contracts SET status='completed',signed_at=NOW() WHERE id=?", [row.id]);
    });
    res.sendStatus(204);
  }),
);
export default router;
