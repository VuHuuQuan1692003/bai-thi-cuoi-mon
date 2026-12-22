import { randomBytes, createHash } from 'node:crypto';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { query, execute } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

export const digest = (value) =>
  createHash('sha256')
    .update(value || '')
    .digest('hex');
export async function assignParties(db, owner, id, parties) {
  if (!parties?.some((p) => p.source?.type === 'customer' || (p.source && p.source.id !== owner)))
    return false;
  for (const [index, p] of parties.entries()) {
    let uid = p.source?.id ?? owner;
    if (p.source?.type === 'customer') {
      const [[customer]] = await db.query(
        'SELECT email,name,signer FROM customers WHERE id=? AND user_id=? FOR SHARE',
        [uid, owner],
      );
      if (!customer?.email || p.signer !== customer.signer || p.name !== customer.name)
        throw new AppError(400, 'EMAIL', 'Kiểm tra tên và email của khách hàng trước khi mời ký.');
      await db.query(
        "INSERT INTO users(email,name,password_hash,pending_activation) VALUES (?,?,'!',1) ON DUPLICATE KEY UPDATE id=id",
        [customer.email.toLowerCase(), p.signer],
      );
      const [[account]] = await db.query('SELECT id FROM users WHERE email=?', [customer.email]);
      uid = account.id;
    }
    await db.query('INSERT INTO signing_parties(contract_id,party_index,user_id) VALUES(?,?,?)', [
      id,
      index,
      uid,
    ]);
    if (uid !== owner)
      await db.query(
        'INSERT INTO signing_invites(contract_id,user_id) VALUES(?,?) ON DUPLICATE KEY UPDATE user_id=user_id',
        [id, uid],
      );
  }
  return true;
}

export const emailConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM && env.clientOrigin.startsWith('https://'));
export const mailer = {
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

export async function dispatch(owner, id) {
  const recipients = await query(
    `SELECT DISTINCT u.id,u.email,u.pending_activation FROM signing_invites i
    JOIN users u ON u.id=i.user_id JOIN contracts c ON c.id=i.contract_id
    JOIN signing_parties p ON p.contract_id=c.id AND p.user_id=u.id
    WHERE c.id=? AND c.user_id=? AND c.status='processing' AND c.deleted_at IS NULL AND p.signed_at IS NULL`,
    [id, owner],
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
        await execute(
          'UPDATE signing_invites SET link_hash=?, password_hash=?, expires_at=DATE_ADD(NOW(),INTERVAL 72 HOUR),sent_at=NOW() WHERE contract_id=? AND user_id=?',
          [digest(token), password ? digest(password) : null, id, u.id],
        );
        sent++;
      } catch {
        /* Never log the email body or SMTP credentials. */
      }
    }),
  );
  return { sent, failed: recipients.length - sent };
}
