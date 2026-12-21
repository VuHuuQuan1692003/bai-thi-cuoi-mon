import bcrypt from 'bcryptjs';
import { PDFDocument } from 'pdf-lib';
import { pool, query } from '../src/config/db.js';
import contracts from '../src/modules/contracts/contracts.service.js';
import { authService } from '../src/modules/auth/auth.service.js';
import { writeFile } from 'node:fs/promises';
const password = process.env.DEMO_PASSWORD;
try {
  if (process.env.NODE_ENV === 'production' || !password || password.length < 8 || password.length > 72)
    throw Error('Đặt DEMO_PASSWORD dài 8–72 ký tự cho môi trường học tập');
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('InkFlow | Demo contract', { x: 50, y: 750, size: 20 });
  const buffer = Buffer.from(await pdf.save());
  await writeFile(new URL('../../docs/demo.pdf', import.meta.url), buffer);
  for (const role of ['user', 'admin']) {
    const email = role + '@inkflow.test';
    const [existing] = await query('SELECT id,role,password_hash FROM users WHERE email=?', [email]);
    if (
      existing &&
      (existing.role !== role || !(await bcrypt.compare(password, existing.password_hash)))
    )
      throw Error('Tài khoản demo đã tồn tại với thông tin khác');
    if (!existing)
      await query('INSERT INTO users(email,password_hash,name,role) VALUES(?,?,?,?)', [
        email,
        await bcrypt.hash(password, 10),
        role === 'admin' ? 'Quản trị' : 'Minh Anh',
        role,
      ]);
    const {
      user: { id },
    } = await authService.login({ email, password });
    await query('INSERT IGNORE INTO signatures(user_id,name,strokes) VALUES(?,?,?)', [
      id,
      'Mẫu A',
      JSON.stringify([
        [
          [70, 90],
          [125, 20],
          [102, 92],
          [155, 50],
          [145, 75],
          [250, 48],
        ],
        [
          [82, 95],
          [285, 72],
        ],
      ]),
    ]);
    await query('INSERT IGNORE INTO tags(user_id,name) VALUES(?,?)', [id, 'Dịch vụ']);
    const requestId = '2af63666-32ba-4d2a-9e95-f879c911f591';
    if (
      !(await query('SELECT id FROM contracts WHERE user_id=? AND request_id=?', [id, requestId])).length
    )
      await contracts.save(id, { name: 'Hợp đồng dịch vụ mẫu', requestId, tags: [] }, null, [
        { originalname: 'demo.pdf', buffer },
      ]);
    console.log(email, role);
  }
} finally {
  await pool.end();
}
