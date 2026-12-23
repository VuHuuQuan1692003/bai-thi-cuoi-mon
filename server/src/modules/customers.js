import { emailConfigured } from './invitations.js';
import { z } from 'zod';
import { query, execute } from '../config/db.js';
import { controller, repository, routes, service } from './shared.js';

const text = z.string().trim().min(1).max(100);
const body = z
  .object({
    name: text,
    signer: text,
    email: z.string().trim().max(255).email('Nhập email để gửi lời mời ký').toLowerCase(),
    phone: z.string().trim().max(25).default(''),
  })
  .strict();

const repo = {
  ...repository('customers', 'id,name,signer,email,phone,created_at'),
  async save(uid, data, id) {
    if (id) {
      await execute('UPDATE customers SET ? WHERE id=? AND user_id=?', [data, id, uid]);
      return { id };
    }
    const result = await execute('INSERT INTO customers SET ?', [{ ...data, user_id: uid }]);
    return { id: result.insertId };
  },
};
export default routes(controller(service(repo)), repo, body);

export async function directory(uid) {
  const customers = await query(
    'SELECT id,name,signer,email FROM customers WHERE user_id=? ORDER BY name,id',
    [uid],
  );
  const users = await query(
    'SELECT id,name FROM users WHERE pending_activation=0 AND locked=0 ORDER BY name,id',
  );
  return { customers, users, emailConfigured: emailConfigured() };
}
