import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  ...env.db,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: 'Z',
});

// Ép session MySQL về UTC để created_at/updated_at không lệch theo múi giờ máy chủ DB.
pool.on('connection', (conn) => conn.query("SET time_zone = '+00:00'"));

/** Chạy SELECT, trả về mảng rows. */
export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/** Chạy INSERT/UPDATE/DELETE, trả về ResultSetHeader (insertId, affectedRows...). */
export async function execute(sql, params = []) {
  const [result] = await pool.query(sql, params);
  return result;
}

export async function pingDb() {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
