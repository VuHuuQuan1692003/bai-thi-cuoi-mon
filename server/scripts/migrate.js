import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(here, '../migrations');

let conn;
try {
  const { env } = await import('../src/config/env.js');
  conn = await mysql.createConnection({ ...env.db, multipleStatements: true, charset: 'utf8mb4' });

  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(255) NOT NULL PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const [applied] = await conn.query('SELECT name FROM schema_migrations');
  const done = new Set(applied.map((r) => r.name));
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();

  let count = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await fs.readFile(path.join(dir, file), 'utf8');
    await conn.query(sql);
    await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
    console.log(`applied ${file}`);
    count++;
  }
  if (count === 0) console.log('nothing to apply');
} catch (err) {
  console.error(`[migrate] thất bại: ${err.message || err.code || String(err)}`);
  process.exitCode = 1;
} finally {
  await conn?.end();
}
