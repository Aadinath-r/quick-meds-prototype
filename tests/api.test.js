import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../server/config.js';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { queueDue } from '../server/reminders.js';
import { sendToPharmacy } from '../server/partner.js';
import { hmac } from '../server/security.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qm-test-'));
let server, base, db;
before(async () => {
  const cfg = loadConfig({ DATA_DIR: dir, PHARMACY_WEBHOOK_SECRET: 's3cret' });
  db = openDb(cfg);
  server = createApp(db, cfg).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(() => { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  return async (url, method = 'GET', body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(base + '/api' + url, { method, headers: { 'x-requested-with': 'quickmeds', cookie, ...headers }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
    if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    const text = await r.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: r.status, data };
  };
}
const partner = (event) => {
  const body = JSON.stringify(event);
  return fetch(base + '/api/webhooks/pharmacy', { method: 'POST', headers: { 'x-signature': hmac('s3cret', body) }, body });
};
const a = client(), b = client();
const signup = (c, email) => c('/auth/register', 'POST', { name: 'Test User', email, password: 'longpassword', address: '12 Test Street, Bengaluru', consent: true });
let addressId;

test('accounts: register, login, access control, CSRF', async () => {
  assert.equal((await a('/me')).status, 401);
  const r = await signup(a, 'a@test.in');
  assert.equal(r.status, 200);
  addressId = r.data.addresses[0].id;
  assert.equal((await signup(client(), 'a@test.in')).status, 409);
  assert.equal((await client()('/auth/login', 'POST', { login: 'a@test.in', password: 'wrong-password' })).status, 401);
  assert.equal((await client()('/auth/login', 'POST', { login: 'a@test.in', password: 'longpassword' })).status, 200);
  assert.equal((await a('/addresses', 'POST', { line: '99 Another Road, Mysuru' }, { 'x-requested-with': '' })).status, 403);
  assert.equal((await a('/addresses', 'POST', { line: '99 Another Road, Mysuru' }, { origin: 'https://evil.example' })).status, 403);
  await signup(b, 'b@test.in');
  assert.equal((await b(`/addresses/${addressId}`, 'DELETE')).status, 404);
});

test('OTC order: cart, idempotency, test payment, delivery updates', async () => {
  assert.equal((await a('/cart/101', 'PUT', { qty: 2 })).status, 200);
  assert.equal((await a('/cart/101', 'PUT', { qty: 99 })).status, 400);
  const body = { addressId, paymentMethod: 'UPI', idempotencyKey: 'key-00000001' };
  const o = await a('/orders', 'POST', body);
  assert.equal(o.data.status, 'awaiting_payment');
  assert.equal(o.data.totalPaise, 6400);
  assert.equal((await a('/orders', 'POST', body)).data.id, o.data.id);
  assert.equal((await b(`/orders/${o.data.id}/pay`, 'POST')).status, 404);
  assert.equal((await partner({ eventId: 'e0', type: 'order', id: o.data.id, status: 'delivered' })).status, 409);
  await a(`/orders/${o.data.id}/pay`, 'POST');
  assert.equal((await a(`/orders/${o.data.id}/verify`, 'POST', {})).data[0].status, 'processing');
  assert.equal((await partner({ eventId: 'e1', type: 'order', id: o.data.id, status: 'out_for_delivery' })).status, 200);
  assert.equal((await partner({ eventId: 'e1', type: 'order', id: o.data.id, status: 'out_for_delivery' })).status, 200);
  assert.equal((await a('/orders')).data[0].status, 'out_for_delivery');
  assert.equal((await fetch(base + '/api/webhooks/pharmacy', { method: 'POST', headers: { 'x-signature': 'bad' }, body: '{}' })).status, 401);
});

test('prescription order requires upload and pharmacy verification', async () => {
  await a('/cart/102', 'PUT', { qty: 1 });
  const body = { addressId, paymentMethod: 'UPI', idempotencyKey: 'key-00000002' };
  assert.equal((await a('/orders', 'POST', body)).status, 422);
  const up = await a('/prescriptions/upload', 'POST', Buffer.from('Tab. Augmentin 625 Duo 1-0-1'), { 'x-file-name': 'rx.txt' });
  assert.deepEqual(up.data.matches, [{ medicineId: 102, dosage: '1-0-1' }]);
  assert.equal((await b(`/prescriptions/${up.data.id}/file`)).status, 404);
  assert.match((await a(`/prescriptions/${up.data.id}/file`)).data, /Augmentin/);
  const stored = fs.readdirSync(path.join(dir, 'uploads')).map((f) => fs.readFileSync(path.join(dir, 'uploads', f)).toString());
  assert.ok(stored.every((s) => !s.includes('Augmentin')), 'files are encrypted at rest');
  await a(`/prescriptions/${up.data.id}/confirm`, 'POST', { items: up.data.matches });
  const o = await a('/orders', 'POST', body);
  assert.equal(o.data.status, 'awaiting_verification');
  assert.equal((await a(`/orders/${o.data.id}/pay`, 'POST')).status, 409);
  assert.equal((await partner({ eventId: 'e2', type: 'prescription', id: up.data.id, status: 'verified' })).status, 200);
  assert.equal((await a('/orders')).data[0].status, 'awaiting_payment');
  const before = (await a('/medicines')).data.find((m) => m.id === 102).stock;
  await a(`/orders/${o.data.id}/cancel`, 'POST');
  assert.equal((await a('/medicines')).data.find((m) => m.id === 102).stock, before + 1);
});

test('uploads reject disguised files', async () => {
  assert.equal((await a('/prescriptions/upload', 'POST', Buffer.from([0, 1, 2, 3]), { 'x-file-name': 'x.png' })).status, 415);
});

test('schedules, doses, reminders and refills persist', async () => {
  const s = (await a('/schedules', 'POST', { medicineId: 101, time: '00:00', remaining: 4 })).data[0];
  queueDue(db);
  assert.equal((await a('/notifications/poll', 'POST')).data.length, 1);
  let r = await a(`/schedules/${s.id}/dose`, 'POST', { status: 'Taken' });
  assert.equal(r.data[0].remaining, 3);
  assert.equal(r.data[0].refillDue, true);
  r = await a(`/schedules/${s.id}/dose`, 'POST', { status: 'Taken' });
  assert.equal(r.data[0].remaining, 3, 'same day is not double counted');
  r = await a(`/schedules/${s.id}/dose`, 'POST', { status: 'Skipped' });
  assert.equal(r.data[0].remaining, 4);
  assert.equal((await a('/doses')).data.length, 1);
  assert.equal((await b(`/schedules/${s.id}/dose`, 'POST', { status: 'Taken' })).status, 404);
});

test('pharmacy outbox sends signed prescriptions once', async () => {
  const got = [];
  const cfg = { pharmacyUrl: 'https://pharmacy.invalid', pharmacySecret: 's3cret', key: loadConfig({ DATA_DIR: dir }).key, dataDir: dir };
  const fake = async (_url, opts) => { assert.equal(opts.headers['x-signature'], hmac('s3cret', opts.body)); got.push(JSON.parse(opts.body)); return { ok: true }; };
  const up = await a('/prescriptions/upload', 'POST', Buffer.from('Cap. Pan-D 1-0-0'), { 'x-file-name': 'p.txt' });
  await a(`/prescriptions/${up.data.id}/confirm`, 'POST', { items: up.data.matches });
  await sendToPharmacy(db, cfg, fake);
  const n = got.length;
  assert.ok(got.some((g) => g.type === 'prescription' && g.id === up.data.id && g.file));
  await sendToPharmacy(db, cfg, fake);
  assert.equal(got.length, n);
});

test('account export and deletion', async () => {
  assert.equal((await b('/me/export')).data.profile.email, 'b@test.in');
  assert.equal((await b('/me', 'DELETE', { password: 'longpassword' })).status, 200);
  assert.equal((await b('/me')).status, 401);
});
