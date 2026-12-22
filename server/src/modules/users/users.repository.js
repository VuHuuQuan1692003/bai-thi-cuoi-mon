import { query, execute } from '../../config/db.js';

const COLUMNS = 'id, email, password_hash, pending_activation, name, role, created_at';

export const usersRepository = {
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
