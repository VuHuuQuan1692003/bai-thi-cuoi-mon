import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
if (process.env.NODE_ENV !== 'test') throw Error('Chỉ chạy trên CSDL test riêng');
const server = createApp().listen(0, '127.0.0.1');
try {
  await new Promise((resolve) => server.once('listening', resolve));
  let token;
  async function call(path, body, status = 200, method = body ? 'POST' : 'GET') {
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      headers,
      body,
      method,
    });
    if (r.status !== status) assert.fail(path + ' ' + r.status + ' ' + (await r.text()));
    if (status === 204) return;
    return r.headers.get('content-type').includes('pdf') ? r.arrayBuffer() : r.json();
  }
  await call('contracts', null, 401);
  token = (
    await call(
      'auth/register',
      {
        name: 'Test',
        email: crypto.randomUUID() + '@inkflow.test',
        password: process.env.DEMO_PASSWORD,
      },
      201,
    )
  ).token;
  assert.equal((await call('auth/me')).user.role, 'user');
  for (const type of ['tags', 'signatures']) {
    const input = {
      name: 'Test',
      strokes: [
        [
          [10, 20],
          [50, 80],
        ],
      ],
    };
    const { id } = await call(type, input, 201);
    await call(type + '/' + id, { ...input, name: 'Edited' }, 200, 'PUT');
    assert.equal((await call(type + '/' + id)).name, 'Edited');
    await call(type + '/' + id, null, 204, 'DELETE');
  }
  const login = async (role) =>
    (await call('auth/login', { email: role + '@inkflow.test', password: process.env.DEMO_PASSWORD }))
      .token;
  token = await login('user');
  await call('contracts/stats/all', null, 403);
  const {
    rows: [sig],
  } = await call('signatures');
  const file = new Blob([await readFile(new URL('../../docs/demo.pdf', import.meta.url))], {
    type: 'application/pdf',
  });
  const form = new FormData();
  form.append('name', 'Test');
  form.append('code', crypto.randomUUID());
  form.append('contractType', 'Test');
  form.append(
    'parties',
    JSON.stringify([
      { name: 'A', signer: 'An' },
      { name: 'B', signer: 'Binh' },
    ]),
  );
  form.append(
    'placements',
    JSON.stringify([
      { file: 0, page: 1, party: 0, x: 0.1, y: 0.5 },
      { file: 1, page: 1, party: 1, x: 0.6, y: 0.4 },
    ]),
  );
  form.append('requestId', crypto.randomUUID());
  form.append('files', file, 'one.pdf');
  form.append('files', file, 'two.pdf');
  const stats = () => call('contracts/stats/me');
  const before = Number((await stats()).fees);
  form.append('tags', '99999999');
  await call('contracts', form, 404);
  assert.equal(Number((await stats()).fees), before);
  form.delete('tags');
  const { id } = await call('contracts', form, 201);
  await call('contracts', form, 409);
  assert.equal(Number((await stats()).fees), before + 10000);
  const path = 'contracts/' + id;
  const original = await call(path);
  form.set('originalIds', JSON.stringify(original.files.map((f) => f.id)));
  form.set('name', 'Updated');
  form.set('code', crypto.randomUUID());
  form.set('contractType', 'New type');
  await call(path, form, 200, 'PUT');
  await call(path, form, 409, 'PUT');
  const updated = await call(path);
  assert.equal(updated.name, 'Updated');
  assert.equal(updated.code, form.get('code'));
  assert.equal(updated.contract_type, 'New type');
  assert.deepEqual(
    updated.files.map((f) => f.placements),
    original.files.map((f) => f.placements),
  );
  assert.equal(Number((await stats()).fees), before + 10000);
  const { files } = updated;
  assert.equal(files.length, 2);
  await call(path + '/sign', { signatures: [sig.id, sig.id] }, 204);
  await call(path + '/sign', { signatures: [sig.id, sig.id] }, 409);
  await call(path, form, 409, 'PUT');
  for (const doc of files) {
    const bytes = await call(path + '/files/' + doc.id + '/signed');
    assert.ok(bytes.byteLength > file.size);
    await PDFDocument.load(bytes);
  }
  assert.equal((await call(path)).status, 'completed');
  const paid = Number((await stats()).fees);
  for (const status of ['rejected', 'cancelled']) {
    form.set('status', 'draft');
    form.set('code', '');
    form.set('requestId', crypto.randomUUID());
    const draft = 'contracts/' + (await call('contracts', form, 201)).id;
    const row = await call(draft);
    assert.equal(row.status, 'draft');
    assert.equal(Number((await stats()).fees), paid + (status === 'cancelled' ? 10000 : 0));
    await call(draft + '/sign', { signatures: [sig.id, sig.id] }, 409);
    form.set('originalIds', JSON.stringify(row.files.map((f) => f.id)));
    form.set('status', 'processing');
    form.set('code', crypto.randomUUID());
    await call(draft, form, 200, 'PUT');
    assert.equal((await call(draft)).status, 'processing');
    await call(draft + '/status', { status }, 204, 'PATCH');
    assert.equal((await call('contracts?status=' + status)).rows[0].status, status);
    await call(draft + '/status', { status }, 409, 'PATCH');
    await call(draft + '/sign', { signatures: [sig.id, sig.id] }, 409);
  }
  assert.equal(Number((await stats()).fees), paid + 20000);
  token = await login('admin');
  await call('contracts/stats/all');
  await call(path, null, 404);
  console.log('PASS');
} finally {
  server.close();
  await pool.end();
}
