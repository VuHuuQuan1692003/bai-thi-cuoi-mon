import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { PDFDocument } from 'pdf-lib';
import { createApp } from '../src/app.js';
import { pool, execute, query } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { checkDeadlines } from '../src/modules/contracts/lifecycle.js';
import { mailer } from '../src/modules/invitations.js';
assert.notEqual(env.nodeEnv, 'production');
mailer.ready = () => true;
mailer.send = async () => {};
const server = createApp().listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const users = [];
async function api(uid, method, path, body, expected) {
  const form = body instanceof FormData;
  const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + jwt.sign({ sub: String(uid) }, env.jwtSecret, { expiresIn: '5m' }),
      ...(form ? {} : { 'Content-Type': 'application/json' }),
    },
    body: form ? body : JSON.stringify(body),
  });
  const text = await r.text();
  if (!expected) return r.status;
  assert.equal(r.status, expected, path + ' ' + text);
  return text && JSON.parse(text);
}
try {
  for (const name of ['Owner', 'Guest', 'Other'])
    users.push(
      (
        await execute("INSERT INTO users(name,email,password_hash) VALUES(?,?,'!')", [
          name,
          randomUUID() + '@example.invalid',
        ])
      ).insertId,
    );
  const [owner, guest, other] = users;
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const file = new Blob([await pdf.save()], { type: 'application/pdf' });
  const [{ email }] = await query('SELECT email FROM users WHERE id=?', [guest]);
  const contact = async (address) => ({
    name: 'Company',
    signer: 'Guest',
    source: {
      type: 'customer',
      id: (
        await execute("INSERT INTO customers(user_id,name,signer,email) VALUES(?,'Company','Guest',?)", [
          owner,
          address,
        ])
      ).insertId,
    },
  });
  const known = await contact(email.toUpperCase());
  const newEmail = randomUUID() + '@example.invalid';
  const fresh = await contact(newEmail);
  const direct = { name: 'Guest', signer: 'Guest', source: { type: 'user', id: guest } };
  const create = async (
    self = false,
    parties = self ? [{ name: 'Owner', signer: 'Owner', source: { type: 'user', id: owner } }] : [direct],
  ) => {
    const data = new FormData();
    for (const [k, v] of Object.entries({
      name: 'Test',
      code: randomUUID(),
      contractType: 'Test',
      requestId: randomUUID(),
      parties: JSON.stringify(parties),
      placements: JSON.stringify(
        parties.map((_, party) => ({ file: 0, party, page: 1, x: 0.2, y: 0.2 + party * 0.3 })),
      ),
      deadline: new Date(Date.now() + 3600000).toISOString(),
    }))
      data.set(k, v);
    data.set('files', file, 'test.pdf');
    const result = await api(owner, 'POST', 'contracts', data, 201);
    if (result.savedDraft) assert.deepEqual(result.activationRequired, [1]);
    return result.id;
  };
  mailer.ready = () => false;
  let mailCount = 0;
  mailer.send = async () => {
    mailCount++;
  };
  const internal = await create();
  const internalRow = await api(owner, 'GET', 'contracts/' + internal, undefined, 200);
  assert.equal(internalRow.status, 'processing');
  assert.equal(internalRow.fee_recorded, 1);
  const viaContact = await create(false, [known]);
  const feed = (uid, suffix = '') => api(uid, 'GET', 'notifications' + suffix, undefined, 200);
  const first = await feed(guest);
  assert.equal(first.unread, 2);
  assert(first.rows.every((n) => n.action === 'started' && !n.owner));
  assert.equal((await feed(other)).total, 0);
  await api(other, 'PATCH', 'notifications/' + first.rows[0].id + '/read', {}, 404);
  await api(guest, 'PATCH', 'notifications/' + first.rows[0].id + '/read', {}, 204);
  assert.equal((await feed(guest, '?unread=1')).total, 1);
  await api(guest, 'PATCH', 'notifications/read-all', { through: first.latest }, 204);
  assert.equal((await feed(guest)).unread, 0);
  await checkDeadlines();
  await checkDeadlines();
  assert.equal((await feed(guest, '?unread=1')).rows.filter((r) => r.action === 'due').length, 2);
  const inbox = await api(guest, 'GET', 'signing', undefined, 200);
  assert.equal(inbox.total, 2);
  assert(inbox.rows.every((r) => r.needs_signature && r.internal_at && !r.sent_at));
  await api(
    guest,
    'POST',
    'signing/' + internal,
    {
      consent: true,
      strokes: [
        [
          [1, 1],
          [3, 4],
        ],
      ],
    },
    204,
  );
  await api(guest, 'POST', 'signing/' + viaContact + '/reject', { reason: 'Test' }, 204);
  await api(owner, 'POST', 'signing/' + viaContact + '/resend', {}, 404);
  const ownerFeed = await feed(owner);
  assert.deepEqual(
    ownerFeed.rows.map((n) => n.action),
    ['rejected', 'completed', 'signed'],
  );
  assert.equal(ownerFeed.rows[0].detail, 'Test');
  assert(ownerFeed.rows.every((n) => n.owner));
  assert.equal((await feed(guest)).rows[0].action, 'rejected');
  const saved = await create(false, [direct, fresh]);
  assert.equal(mailCount, 0);
  assert.equal((await query('SELECT id FROM users WHERE email=?', [newEmail])).length, 0);
  assert.equal((await query('SELECT * FROM signing_invites WHERE contract_id=?', [saved])).length, 0);
  assert.equal((await api(owner, 'GET', 'contracts/' + saved, undefined, 200)).status, 'draft');
  const self = await create(true);
  await api(
    owner,
    'POST',
    'contracts/' + self + '/sign',
    {
      consent: true,
      signatures: [
        {
          strokes: [
            [
              [1, 1],
              [2, 2],
            ],
          ],
        },
      ],
    },
    204,
  );
  mailer.ready = () => true;
  const id = await create(),
    path = 'signing/' + id,
    reason = { reason: 'Review' },
    sign = {
      consent: true,
      strokes: [
        [
          [1, 1],
          [2, 2],
        ],
      ],
    };
  await api(
    owner,
    'PATCH',
    'contracts/' + id + '/deadline',
    { deadline: new Date(Date.now() + 7200000).toISOString() },
    204,
  );
  await api(owner, 'POST', path + '/reject', reason, 403);
  await api(other, 'POST', path + '/reject', reason, 403);
  await api(guest, 'POST', path + '/reject', { reason: ' ' }, 400);
  await api(guest, 'POST', path + '/reject', reason, 204);
  await api(guest, 'POST', path, sign, 409);
  assert.equal((await api(guest, 'GET', path, undefined, 200)).status, 'rejected');
  const copy = await api(owner, 'POST', 'contracts/' + id + '/copy', {}, 201);
  const draft = await api(owner, 'GET', 'contracts/' + copy.id, undefined, 200);
  assert.equal(draft.previous_id, id);
  assert.equal(draft.status, 'draft');
  assert.equal(draft.files.length, 1);
  const due = await create();
  await execute('UPDATE contracts SET deadline=NOW() WHERE id=?', [due]);
  await api(guest, 'POST', 'signing/' + due, sign, 409);
  assert.equal((await api(guest, 'GET', 'signing?status=expired', undefined, 200)).total, 1);
  mailer.send = async () => {
    throw Error('simulated');
  };
  const optional = await create();
  assert.equal((await api(owner, 'GET', 'contracts/' + optional, undefined, 200)).fee_recorded, 1);
  await api(guest, 'POST', 'signing/' + optional, sign, 204);
  const retry = await create(false, [direct, fresh]);
  const [pending] = await query('SELECT id,pending_activation FROM users WHERE email=?', [newEmail]);
  users.push(pending.id);
  assert.equal(pending.pending_activation, 1);
  const detail = () => api(owner, 'GET', 'contracts/' + retry, undefined, 200);
  assert.equal((await detail()).fee_recorded, 0);
  mailer.send = async () => {};
  await api(owner, 'POST', 'signing/' + retry + '/resend', { target: pending.id }, 200);
  assert.equal((await detail()).fee_recorded, 1);
  const recalled = await create();
  await api(
    owner,
    'PATCH',
    'contracts/' + recalled + '/status',
    { status: 'cancelled', reason: 'Test' },
    204,
  );
  const updates = await feed(guest, '?limit=25');
  for (const kind of ['expired', 'extended', 'cancelled', 'completed'])
    assert(
      updates.rows.some((n) => n.action === kind),
      kind,
    );
  const signed = await create();
  await api(guest, 'POST', 'signing/' + signed, { strokes: sign.strokes }, 400);
  await api(guest, 'POST', 'signing/' + signed, sign, 204);
  const race = await create();
  const result = await Promise.all([
    api(guest, 'POST', 'signing/' + race, sign),
    api(owner, 'PATCH', 'contracts/' + race + '/status', { ...reason, status: 'cancelled' }),
  ]);
  assert.deepEqual(result.sort(), [204, 409]);
  await api(owner, 'GET', 'users', undefined, 403);
  await execute("UPDATE users SET role='admin' WHERE id=?", [other]);
  await api(other, 'GET', 'users', undefined, 200);
  await api(other, 'PATCH', 'users/' + other, { locked: true }, 403);
  await api(other, 'PATCH', 'users/' + guest, { locked: true }, 204);
  await api(guest, 'GET', 'auth/me', undefined, 401);
  await api(other, 'PATCH', 'users/' + guest, { locked: false }, 204);
  await api(guest, 'GET', 'auth/me', undefined, 401);
  await api(
    owner,
    'PUT',
    'users/me/profile',
    { name: 'Updated', phone: '', company: '', position: '', tax_code: '' },
    204,
  );
  await api(owner, 'GET', 'contracts/stats/me', undefined, 200);
  console.log('Lifecycle OK');
} finally {
  server.close();
  if (users.length) {
    const ids = (await query('SELECT id FROM contracts WHERE user_id=?', [users[0]])).map((r) => r.id);
    if (ids.length) {
      for (const table of ['contract_events', 'signing_invites', 'signing_parties', 'documents'])
        await query('DELETE FROM ' + table + ' WHERE contract_id IN (?)', [ids]);
      await execute('DELETE FROM contracts WHERE user_id=? ORDER BY id DESC', [users[0]]);
    }
    await query('DELETE FROM account_events WHERE actor_id IN (?)', [users]);
    await query('DELETE FROM users WHERE id IN (?)', [users]);
  }
  await pool.end();
}
