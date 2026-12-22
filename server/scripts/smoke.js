import { mailer } from '../src/modules/invitations.js';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
if (process.env.NODE_ENV !== 'test') throw Error('Chỉ chạy trên CSDL test riêng');
const messages = [];
mailer.send = async (m) => messages.push(m);
const server = createApp().listen(0, '127.0.0.1');
try {
  await new Promise((resolve) => server.once('listening', resolve));
  let token, invite;
  async function call(path, body, status = 200, method = body ? 'POST' : 'GET') {
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    if (invite) headers['X-Invite'] = invite;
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
  let otherSample;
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
    if (type === 'signatures') {
      assert.equal((await call('signatures')).defaultId, id);
      otherSample = (await call('signatures', input, 201)).id;
      await call('signatures/' + otherSample + '/default', {}, 204, 'PUT');
      assert.equal((await call('signatures/choices/all'))[0].id, otherSample);
      await call('signatures/' + id + '/default', {}, 204, 'PUT');
    }
    await call(type + '/' + id, null, 204, 'DELETE');
  }
  const login = async (role) =>
    (await call('auth/login', { email: role + '@inkflow.test', password: process.env.DEMO_PASSWORD })).token;
  assert.equal((await call('signatures')).defaultId, otherSample);
  token = await login('user');
  await call('signatures/' + otherSample + '/default', {}, 404, 'PUT');
  assert.ok(!(await call('signatures/choices/all')).some((s) => s.id === otherSample));
  await call('contracts/stats/all', null, 403);
  const {
    rows: [sig],
  } = await call('signatures');
  const owner = (await call('auth/me')).user;
  const customer = { name: 'Test company', signer: 'An', email: 'an@example.com' };
  const { id: customerId } = await call('customers', customer, 201);
  const directory = await call('partners');
  assert.ok(directory.customers.some((c) => c.id === customerId));
  assert.ok(directory.users.every((u) => !u.email && !u.password_hash));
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
      { name: customer.name, signer: customer.signer, source: { type: 'customer', id: customerId } },
      {
        name: owner.name,
        signer: owner.name,
        source: { type: 'user', id: owner.id },
      },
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
  assert.equal(original.parties[0].source.id, customerId);
  assert.equal(original.status, 'processing');
  await call(path, form, 409, 'PUT');
  assert.deepEqual(await call(path), original);
  assert.equal(Number((await stats()).fees), before + 10000);
  const { files } = original;
  assert.equal(files.length, 2);
  assert.equal(messages.length, 1);
  await call(path + '/sign', { signatures: [sig.id, sig.id] }, 409);
  const signing = 'signing/' + id;
  const ink = {
    strokes: [
      [
        [1, 2],
        [45, 60],
      ],
    ],
  };
  await call(signing, ink, 204);
  const partial = await call(signing + '/files/' + files[1].id + '/signed');
  assert.ok(partial.byteLength > file.size);
  await PDFDocument.load(partial);
  await call(signing, ink, 409);
  assert.equal((await call(path)).status, 'processing');
  const oldInvite = messages[0].text.split('#')[1].slice(0, 64);
  assert.equal((await call(signing + '/resend', {})).sent, 1);
  const letter = messages[1];
  assert.equal(letter.to, customer.email);
  invite = letter.text.split('#')[1].slice(0, 64);
  const password = letter.text.match(/Mật khẩu tạm: (\S+)/)[1];
  const account = { email: customer.email, password, invite, newPassword: 'TestGuest908!' };
  token = await login('admin');
  await call(signing, null, 403);
  invite = null;
  assert.ok(!(await call('signing')).rows.some((r) => r.id === id));
  await call(signing, null, 403);
  await call('auth/login', { ...account, invite: oldInvite }, 401);
  token = (await call('auth/login', account)).token;
  assert.ok((await call('signing?status=processing')).rows.some((r) => r.id === id && r.needs_signature));
  await call(signing + '/resend', {}, 404);
  await call('auth/login', account, 401);
  await call(path, null, 404);
  assert.deepEqual(
    (await call(signing)).parties.map((p) => p.mine),
    [true, false],
  );
  await call(signing + '/files/' + files[0].id + '/original');
  await call(signing, ink, 204);
  await call(signing, ink, 409);
  assert.ok((await call('signing?status=completed')).rows.some((r) => r.id === id && !r.needs_signature));
  await call(signing + '/files/' + files[0].id + '/signed');
  invite = null;
  token = await login('user');
  await call(path + '/sign', { signatures: [sig.id, sig.id] }, 409);
  await call(path, form, 409, 'PUT');
  for (const doc of files) {
    const bytes = await call(path + '/files/' + doc.id + '/signed');
    assert.ok(bytes.byteLength > file.size);
    await PDFDocument.load(bytes);
  }
  assert.equal((await call(path)).status, 'completed');
  const self = new FormData();
  for (const [k, v] of form) self.append(k, v);
  self.set('requestId', crypto.randomUUID());
  self.set('code', crypto.randomUUID());
  self.set(
    'parties',
    JSON.stringify([
      { name: 'A', signer: 'An' },
      { name: 'B', signer: 'Binh' },
    ]),
  );
  const ownPath = 'contracts/' + (await call('contracts', self, 201)).id;
  await call(ownPath + '/sign', { signatures: [otherSample, ink] }, 404);
  await call(ownPath + '/sign', { signatures: [sig.id, ink] }, 204);
  assert.equal((await call(ownPath)).status, 'completed');
  const paid = Number((await stats()).fees);
  for (const status of ['rejected', 'cancelled']) {
    const sent = messages.length;
    form.set('status', 'draft');
    form.set('code', '');
    form.set('requestId', crypto.randomUUID());
    const draft = 'contracts/' + (await call('contracts', form, 201)).id;
    const row = await call(draft);
    assert.equal(row.status, 'draft');
    assert.equal(Number((await stats()).fees), paid + (status === 'cancelled' ? 10000 : 0));
    await call(draft + '/sign', { signatures: [sig.id, sig.id] }, 409);
    form.set('originalIds', JSON.stringify(row.files.map((f) => f.id)));
    form.set('name', 'Edited draft');
    await call(draft, form, 200, 'PUT');
    const edited = await call(draft);
    assert.equal(edited.name, 'Edited draft');
    assert.equal(edited.status, 'draft');
    form.set('originalIds', JSON.stringify(edited.files.map((f) => f.id)));
    assert.equal(messages.length, sent);
    form.set('status', 'processing');
    form.set('code', crypto.randomUUID());
    await call(draft, form, 200, 'PUT');
    assert.equal(messages.length, sent + 1);
    assert.ok(!messages.at(-1).text.includes('Mật khẩu tạm'));
    const processing = await call(draft);
    assert.equal(processing.status, 'processing');
    form.set('originalIds', JSON.stringify(processing.files.map((f) => f.id)));
    await call(draft, form, 409, 'PUT');
    await call(draft + '/status', { status }, 204, 'PATCH');
    assert.equal((await call('contracts?status=' + status)).rows[0].status, status);
    await call(draft, form, 409, 'PUT');
    await call(draft + '/status', { status }, 409, 'PATCH');
    await call(draft + '/sign', { signatures: [sig.id, sig.id] }, 409);
  }
  assert.equal(Number((await stats()).fees), paid + 20000);
  const customerPath = 'customers/' + customerId;
  await call(customerPath, { ...customer, signer: 'Changed' }, 200, 'PUT');
  assert.equal((await call(customerPath)).signer, 'Changed');
  assert.equal((await call('contracts', form, 409)).error.code, 'PARTNER');
  assert.equal((await call(path)).parties[0].signer, 'An');
  await call(customerPath, customer, 200, 'PUT');
  token = await login('admin');
  await call('customers/' + customerId, null, 404);
  assert.ok(!(await call('partners')).customers.some((c) => c.id === customerId));
  form.set('requestId', crypto.randomUUID());
  form.set('code', crypto.randomUUID());
  assert.equal((await call('contracts', form, 409)).error.code, 'PARTNER');
  await call('contracts/stats/all');
  await call(path, null, 404);
  token = await login('user');
  await call(customerPath, null, 204, 'DELETE');
  assert.equal((await call('contracts', form, 409)).error.code, 'PARTNER');
  console.log('PASS');
} finally {
  server.close();
  await pool.end();
}
