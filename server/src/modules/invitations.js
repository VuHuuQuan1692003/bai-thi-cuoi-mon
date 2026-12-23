import { randomBytes, createHash } from 'node:crypto';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { transaction } from './shared.js';
import { event } from './contracts/lifecycle.js';
import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

export const digest = (value) =>
  createHash('sha256')
    .update(value || '')
    .digest('hex');
// Resolve every recipient before creating any account or invitation.
export async function resolveParties(db, owner, parties) {
  const recipients = [];
  for (const party of parties) {
    const source = party.source;
    const customer = source.type === 'customer';
    let contact;
    if (customer) {
      [[contact]] = await db.query(
        'SELECT email,name,signer FROM customers WHERE id=? AND user_id=? FOR SHARE',
        [source.id, owner],
      );
      if (!contact?.email || contact.name !== party.name || contact.signer !== party.signer)
        throw new AppError(400, 'EMAIL', 'Kiểm tra tên và email của khách hàng trước khi mời ký.');
    }
    const [[account]] = await db.query(
      'SELECT id,name,locked,pending_activation FROM users WHERE ' +
        (customer ? 'email' : 'id') +
        '=? FOR SHARE',
      [customer ? contact.email : source.id],
    );
    if (!customer && (!account || account.name !== party.name || account.name !== party.signer))
      throw new AppError(409, 'PARTNER', 'Hãy chọn lại người ký.');
    if (account?.locked)
      throw new AppError(409, 'LOCKED', 'Tài khoản người ký đã bị khóa. Hãy chọn lại người ký.');
    if (customer && account?.id === owner)
      throw new AppError(400, 'PARTNER', 'Để tự ký hãy chọn tài khoản của bạn thay vì địa chỉ khách hàng.');
    recipients.push({ id: account?.id, contact, activation: !account || !!account.pending_activation });
  }
  return recipients;
}
export async function assignParties(db, owner, id, recipients) {
  const invited = new Set();
  let internal = 0;
  for (const [index, recipient] of recipients.entries()) {
    let uid = recipient.id;
    if (!uid) {
      const { email, signer } = recipient.contact;
      await db.query(
        "INSERT INTO users(email,name,password_hash,pending_activation) VALUES (?,?,'!',1) ON DUPLICATE KEY UPDATE id=id",
        [email.toLowerCase(), signer],
      );
      const [[account]] = await db.query('SELECT id FROM users WHERE email=?', [email]);
      uid = account.id;
    }
    await db.query('INSERT INTO signing_parties(contract_id,party_index,user_id) VALUES(?,?,?)', [
      id,
      index,
      uid,
    ]);
    if (uid === owner || invited.has(uid)) continue;
    invited.add(uid);
    await db.query(
      'INSERT INTO signing_invites(contract_id,user_id,internal_at) VALUES(?,?,IF(?,NULL,NOW()))',
      [id, uid, recipient.activation],
    );
    if (!recipient.activation) {
      internal++;
      await event(db, id, owner, 'internal', '#' + uid);
    }
  }
  return internal;
}

export const emailConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM && env.clientOrigin.startsWith('https://'));
export const mailer = {
  ready: emailConfigured,
  async send(message) {
    const {
      SMTP_HOST: host,
      SMTP_PORT: port = '587',
      SMTP_USER: user,
      SMTP_PASSWORD: pass,
      SMTP_FROM: from,
    } = process.env;
    if (!emailConfigured() || env.nodeEnv === 'test') throw Error('SMTP unavailable');
    const transport = nodemailer.createTransport({
      host,
      port: Number(port),
      secure: port === '465',
      requireTLS: true,
      auth: user ? { user, pass } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    await transport.sendMail({ from, ...message });
  },
};

export async function dispatch(owner, id, target = null) {
  const recipients = await query(
    `SELECT DISTINCT u.id,u.email,u.pending_activation FROM signing_invites i
    JOIN users u ON u.id=i.user_id JOIN contracts c ON c.id=i.contract_id
    JOIN signing_parties p ON p.contract_id=c.id AND p.user_id=u.id
    WHERE u.locked=0 AND c.id=? AND c.user_id=? AND c.status='processing' AND c.deleted_at IS NULL AND (c.deadline IS NULL OR c.deadline>NOW()) AND p.signed_at IS NULL AND (? IS NULL OR i.user_id=?)`,
    [id, owner, target, target],
  );
  let sent = 0;
  await Promise.all(
    recipients.map(async (u) => {
      const token = randomBytes(32).toString('hex');
      const password = u.pending_activation ? randomBytes(16).toString('base64url') : null;
      const link =
        env.clientOrigin.replace(/\/$/, '') + '/sign/' + id + '#' + token + (password ? '.new' : '');
      const text = [
        'Bạn được mời xem và ký hợp đồng trên InkFlow.',
        'Tài khoản: ' + u.email,
        password
          ? 'Mật khẩu tạm: ' +
            password +
            '\nHãy đặt mật khẩu mới khi đăng nhập lần đầu. Nếu đã kích hoạt, dùng mật khẩu hiện tại.'
          : 'Đăng nhập bằng mật khẩu hiện tại.',
        'Mở hợp đồng trong 72 giờ: ' + link,
        'Không chuyển tiếp thư này. Nếu không nhận ra lời mời, hãy bỏ qua.',
      ].join('\n\n');
      try {
        await mailer.send({ to: u.email, subject: 'InkFlow · Mời ký hợp đồng #' + id, text });
        await transaction(async (db) => {
          const [[contract]] = await db.query(
            "SELECT status FROM contracts WHERE id=? AND status='processing' AND (deadline IS NULL OR deadline>NOW()) FOR UPDATE",
            [id],
          );
          if (!contract) return;
          await db.query(
            "UPDATE signing_invites SET delivery='sent',link_hash=?, password_hash=?, expires_at=DATE_ADD(NOW(),INTERVAL 72 HOUR),sent_at=NOW() WHERE contract_id=? AND user_id=?",
            [digest(token), password ? digest(password) : null, id, u.id],
          );
          await db.query(
            'UPDATE contracts SET fee_recorded=1 WHERE id=? AND fee_recorded=0 AND NOT EXISTS(SELECT 1 FROM signing_invites WHERE contract_id=? AND sent_at IS NULL AND internal_at IS NULL)',
            [id, id],
          );
          await event(db, id, owner, 'sent', '#' + u.id);
          sent++;
        });
      } catch {
        await transaction(async (db) => {
          await db.query("UPDATE signing_invites SET delivery='failed' WHERE contract_id=? AND user_id=?", [
            id,
            u.id,
          ]);
          await event(db, id, owner, 'failed', '#' + u.id);
        });
      }
    }),
  );
  return { sent, failed: recipients.length - sent };
}
