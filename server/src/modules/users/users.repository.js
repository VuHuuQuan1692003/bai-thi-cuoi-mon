import { query, execute } from '../../config/db.js';

const COLUMNS =
  'id, locked, session_version, phone,company,tax_code,position,email, password_hash, pending_activation, name, role, created_at';

export const usersRepository = {
  async list({ q, page, sort, role }) {
    const filter = ' FROM users WHERE (name LIKE ? OR email LIKE ?)' + (role ? ' AND role=?' : '');
    const values = ['%' + q + '%', '%' + q + '%', ...(role ? [role] : [])];
    const order = { new: 'id DESC', old: 'id ASC', name: 'name,id' }[sort];
    const rows = await query(
      'SELECT id,name,email,role,locked,pending_activation,created_at,company,position' +
        filter +
        ' ORDER BY ' +
        order +
        ' LIMIT 8 OFFSET ?',
      [...values, (page - 1) * 8],
    );
    const [count] = await query('SELECT COUNT(*) total' + filter, values);
    return { ...count, rows };
  },
  profile: (id, data) => execute('UPDATE users SET ? WHERE id=?', [data, id]),
  password: (id, old, hash) =>
    execute(
      'UPDATE users SET password_hash=?,session_version=session_version+1 WHERE id=? AND password_hash=?',
      [hash, id, old],
    ),
  async manage(db, actor, id, data) {
    const [admins] = await db.query(
      "SELECT id FROM users WHERE role='admin' AND locked=0 AND pending_activation=0 ORDER BY id FOR UPDATE",
    );
    if (!admins.some((a) => a.id === actor) || actor === id) return false;
    const [[row]] = await db.query('SELECT role,locked,pending_activation FROM users WHERE id=? FOR UPDATE', [
      id,
    ]);
    if (!row || (row.pending_activation && data.role === 'admin')) return false;
    await db.query('UPDATE users SET ?,session_version=session_version+1 WHERE id=?', [data, id]);
    await db.query('INSERT INTO account_events(actor_id,user_id,changes) VALUES(?,?,?)', [
      actor,
      id,
      JSON.stringify({ before: row, after: data }),
    ]);
    return true;
  },
  async findByEmail(email) {
    const rows = await query(`SELECT ${COLUMNS} FROM users WHERE email = ? LIMIT 1`, [email]);
    return rows[0] ?? null;
  },

  async findById(id) {
    const rows = await query(`SELECT ${COLUMNS} FROM users WHERE id = ? LIMIT 1`, [id]);
    return rows[0] ?? null;
  },

  /** @returns {Promise<number>} insertId */
  async create({ email, passwordHash, name }) {
    const result = await execute('INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)', [
      email,
      passwordHash,
      name,
    ]);
    return result.insertId;
  },
};
