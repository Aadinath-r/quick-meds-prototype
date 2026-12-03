import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { ROOT } from './config.js';
import { tx } from './db.js';
import { HttpError, readBody, parseJson, str, int } from './http.js';
import { hashPassword, checkPassword, sha256, hmac, safeEqual, encrypt, decrypt, rateLimiter } from './security.js';
import { sniff, extractText, matchMedicines } from './ocr.js';
import { createOrder, cancelOrder, expireUnpaid, startPayment, verifyPayment, markPaid, pharmacyEvent } from './orders.js';
import { nowIST, queueDue } from './reminders.js';

const SESSION_MS = 7 * 864e5;
const STATIC = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/styles.css': ['styles.css', 'text/css'] };

export function createApp(db, cfg) {
  const routes = [];
  const route = (method, pattern, handler, opts = {}) =>
    routes.push({ method, re: new RegExp(`^${pattern.replace(/:id/g, '(\\d+)')}$`), handler, ...opts });
  const q = (sql) => db.prepare(sql);
  const authLimit = rateLimiter(20, 15 * 60e3), apiLimit = rateLimiter(600, 60e3), ocrLimit = rateLimiter(20, 60 * 60e3);
  const dummyHash = hashPassword('timing-equaliser');

  function startSession(res, userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    q('DELETE FROM sessions WHERE expires_at<?').run(Date.now());
    q('INSERT INTO sessions VALUES(?,?,?)').run(sha256(token), userId, Date.now() + SESSION_MS);
    setCookie(res, token, SESSION_MS / 1000);
  }
  const setCookie = (res, v, age) =>
    res.setHeader('Set-Cookie', `qm_session=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${cfg.prod ? '; Secure' : ''}`);
  const token = (req) => /(?:^|;\s*)qm_session=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
  const email = (v) => {
    const e = str(v, 'Email', 5, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new HttpError(400, 'Enter a valid email.');
    return e;
  };
  const phone = (v) => {
    if (!v) return null;
    const p = String(v).replace(/[\s-]/g, '').replace(/^\+91/, '');
    if (!/^[6-9]\d{9}$/.test(p)) throw new HttpError(400, 'Enter a valid 10-digit Indian mobile number.');
    return p;
  };
  const password = (v) => {
    if (typeof v !== 'string' || v.length < 8 || v.length > 128) throw new HttpError(400, 'Password must be 8-128 characters.');
    return v;
  };
  const me = (id) => ({
    ...q('SELECT name,email,phone FROM users WHERE id=?').get(id),
    addresses: q('SELECT id,line FROM addresses WHERE user_id=? AND deleted=0 ORDER BY id').all(id),
  });
  const own = (table, id, userId) => {
    const row = q(`SELECT * FROM ${table} WHERE id=? AND user_id=?`).get(id, userId);
    if (!row) throw new HttpError(404, 'Not found.');
    return row;
  };
  const meds = () => q('SELECT id,name,generic,brand,form,price_paise AS pricePaise,rx_required AS rxRequired,stock FROM medicines ORDER BY id').all();

  // ---- public ----
  route('GET', '/api/health', () => ({ ok: true }), { open: true });
  route('GET', '/api/config', () => ({ demo: cfg.seedDemo, paymentProvider: cfg.provider }), { open: true });
  route('POST', '/api/auth/register', ({ body, res }) => {
    if (body.consent !== true) throw new HttpError(400, 'Consent to data processing is required.');
    const name = str(body.name, 'Name', 2, 80), mail = email(body.email), mob = phone(body.phone);
    const hash = hashPassword(password(body.password)), line = str(body.address, 'Address', 10, 300);
    const id = tx(db, () => {
      if (q('SELECT 1 FROM users WHERE email=? OR phone=?').get(mail, mob)) throw new HttpError(409, 'An account with this email or mobile already exists.');
      const uid = Number(q('INSERT INTO users(name,email,phone,password_hash,consent_at) VALUES(?,?,?,?,datetime())').run(name, mail, mob, hash).lastInsertRowid);
      q('INSERT INTO addresses(user_id,line) VALUES(?,?)').run(uid, line);
      return uid;
    });
    startSession(res, id);
    return me(id);
  }, { open: true, auth: true });
  route('POST', '/api/auth/login', ({ body, res }) => {
    const login = str(body.login, 'Email or mobile', 3, 120).toLowerCase();
    const u = q('SELECT * FROM users WHERE email=? OR phone=?').get(login, login.replace(/[\s-]/g, '').replace(/^\+91/, ''));
    const ok = checkPassword(String(body.password || '').slice(0, 128), u?.password_hash || dummyHash);
    if (!u || !ok) throw new HttpError(401, 'Invalid credentials.');
    startSession(res, u.id);
    return me(u.id);
  }, { open: true, auth: true });
  route('POST', '/api/auth/logout', ({ req, res }) => {
    if (token(req)) q('DELETE FROM sessions WHERE token_hash=?').run(sha256(token(req)));
    setCookie(res, '', 0);
  }, { open: true });

  // ---- profile & addresses ----
  route('GET', '/api/me', ({ user }) => me(user));
  route('PATCH', '/api/me', ({ user, body }) => {
    const mob = phone(body.phone);
    if (mob && q('SELECT 1 FROM users WHERE phone=? AND id!=?').get(mob, user)) throw new HttpError(409, 'That mobile number is already in use.');
    q('UPDATE users SET name=?, phone=? WHERE id=?').run(str(body.name, 'Name', 2, 80), mob, user);
    return me(user);
  });
  route('POST', '/api/me/password', ({ user, body, res }) => {
    if (!checkPassword(String(body.current || ''), q('SELECT password_hash h FROM users WHERE id=?').get(user).h)) throw new HttpError(403, 'Current password is wrong.');
    q('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(password(body.next)), user);
    q('DELETE FROM sessions WHERE user_id=?').run(user);
    startSession(res, user);
  }, { auth: true });
  route('GET', '/api/me/export', ({ user }) => ({
    profile: me(user), prescriptions: listRx(user), orders: listOrders(user), schedules: listSchedules(user),
    doseHistory: history(user),
  }));
  route('DELETE', '/api/me', ({ user, body, res }) => {
    if (!checkPassword(String(body.password || ''), q('SELECT password_hash h FROM users WHERE id=?').get(user).h)) throw new HttpError(403, 'Password is wrong.');
    if (q("SELECT 1 FROM orders WHERE user_id=? AND (status IN ('processing','out_for_delivery') OR payment_status='refund_due')").get(user))
      throw new HttpError(409, 'Wait for active orders and refunds to finish before deleting your account.');
    const files = q('SELECT storage_key k FROM prescriptions WHERE user_id=? AND storage_key IS NOT NULL').all(user);
    tx(db, () => {
      for (const o of q("SELECT * FROM orders WHERE user_id=? AND status IN ('awaiting_payment','awaiting_verification')").all(user)) cancelOrder(db, o, 'Account deleted');
      q('DELETE FROM orders WHERE user_id=?').run(user);
      q('DELETE FROM users WHERE id=?').run(user);
    });
    for (const f of files) removeFile(f.k);
    setCookie(res, '', 0);
  }, { auth: true });
  route('POST', '/api/addresses', ({ user, body }) => {
    if (me(user).addresses.length >= 10) throw new HttpError(400, 'You can save up to 10 addresses.');
    q('INSERT INTO addresses(user_id,line) VALUES(?,?)').run(user, str(body.line, 'Address', 10, 300));
    return me(user);
  });
  route('DELETE', '/api/addresses/:id', ({ user, id }) => {
    own('addresses', id, user);
    if (me(user).addresses.length <= 1) throw new HttpError(400, 'At least one delivery address is required.');
    q('UPDATE addresses SET deleted=1 WHERE id=?').run(id);
    return me(user);
  });

  // ---- catalogue & cart ----
  route('GET', '/api/medicines', meds);
  const cart = (user) => q(`SELECT m.id AS medicineId, m.name, m.price_paise AS pricePaise, m.rx_required AS rxRequired, c.qty
    FROM cart_items c JOIN medicines m ON m.id=c.medicine_id WHERE c.user_id=? ORDER BY m.name`).all(user);
  route('GET', '/api/cart', ({ user }) => cart(user));
  route('PUT', '/api/cart/:id', ({ user, id, body }) => {
    const qty = int(body.qty, 'Quantity', 0, 20);
    const m = q('SELECT stock,name FROM medicines WHERE id=?').get(id);
    if (!m) throw new HttpError(404, 'Medicine not found.');
    if (qty === 0) q('DELETE FROM cart_items WHERE user_id=? AND medicine_id=?').run(user, id);
    else if (qty > m.stock) throw new HttpError(409, `Only ${m.stock} of ${m.name} in stock.`);
    else q('INSERT INTO cart_items VALUES(?,?,?) ON CONFLICT DO UPDATE SET qty=excluded.qty').run(user, id, qty);
    return cart(user);
  });

  // ---- prescriptions ----
  const fileFor = (k) => path.join(cfg.dataDir, 'uploads', k);
  const removeFile = (k) => fs.rmSync(fileFor(k), { force: true });
  const rxItems = (id) => q('SELECT m.id AS medicineId, m.name, i.dosage FROM prescription_items i JOIN medicines m ON m.id=i.medicine_id WHERE i.prescription_id=?').all(id);
  const listRx = (user) => q("SELECT id,file_name AS fileName,status,created_at AS createdAt,storage_key IS NOT NULL AS hasFile FROM prescriptions WHERE user_id=? AND status!='draft' ORDER BY id DESC")
    .all(user).map((p) => ({ ...p, items: rxItems(p.id) }));
  async function newDraft(user, fileName, mime, buf, text) {
    // Only one unreviewed draft per customer; discard the previous one and its file.
    for (const d of q("SELECT id,storage_key k FROM prescriptions WHERE user_id=? AND status='draft'").all(user)) {
      if (d.k) removeFile(d.k);
      q('DELETE FROM prescriptions WHERE id=?').run(d.id);
    }
    let key = null;
    if (buf) { key = crypto.randomUUID(); fs.writeFileSync(fileFor(key), encrypt(cfg.key, buf), { mode: 0o600 }); }
    const id = Number(q('INSERT INTO prescriptions(user_id,file_name,mime,storage_key,text_enc) VALUES(?,?,?,?,?)')
      .run(user, fileName, mime, key, encrypt(cfg.key, Buffer.from(text))).lastInsertRowid);
    return { id, fileName, text, matches: matchMedicines(text, meds()) };
  }
  route('GET', '/api/prescriptions', ({ user }) => listRx(user));
  route('POST', '/api/prescriptions/upload', async ({ user, raw, req }) => {
    if (!ocrLimit(user)) throw new HttpError(429, 'Upload limit reached. Try again later.');
    let name;
    try { name = decodeURIComponent(req.headers['x-file-name'] || ''); } catch { name = ''; }
    name = str(name.replace(/[^\p{L}\p{N} ._()-]/gu, '_'), 'File name', 1, 120);
    const mime = sniff(raw, name);
    if (!mime) throw new HttpError(415, 'Upload a JPG, PNG, PDF or text file.');
    return newDraft(user, name, mime, raw, (await extractText(raw, mime)).slice(0, 20000));
  }, { binary: 5 * 1024 * 1024 });
  // Typed text is not a prescription document, so it can fill the cart but never satisfies Rx checks.
  route('POST', '/api/prescriptions/match', ({ body }) => {
    const text = str(body.text, 'Text', 3, 20000);
    return { text, matches: matchMedicines(text, meds()) };
  });
  route('POST', '/api/prescriptions/:id/confirm', ({ user, id, body }) => {
    if (own('prescriptions', id, user).status !== 'draft') throw new HttpError(409, 'Already submitted.');
    const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
    if (!items.length) throw new HttpError(400, 'Select at least one medicine.');
    tx(db, () => {
      for (const i of items) {
        const mid = int(i.medicineId, 'Medicine', 1, 1e9);
        if (!q('SELECT 1 FROM medicines WHERE id=?').get(mid)) throw new HttpError(400, 'Unknown medicine.');
        q('INSERT OR REPLACE INTO prescription_items VALUES(?,?,?)').run(id, mid, str(i.dosage || 'As directed', 'Dosage', 1, 80));
      }
      q("UPDATE prescriptions SET status='pending_verification' WHERE id=?").run(id);
    });
    return listRx(user);
  });
  route('GET', '/api/prescriptions/:id/file', ({ user, id, res }) => {
    const p = own('prescriptions', id, user);
    if (!p.storage_key) throw new HttpError(404, 'No file stored.');
    res.writeHead(200, { 'Content-Type': p.mime, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(p.file_name)}` });
    res.end(decrypt(cfg.key, fs.readFileSync(fileFor(p.storage_key))));
  });
  route('DELETE', '/api/prescriptions/:id', ({ user, id }) => {
    const p = own('prescriptions', id, user);
    if (q('SELECT 1 FROM order_items WHERE prescription_id=?').get(id)) throw new HttpError(409, 'This prescription is linked to an order and must be retained.');
    q('DELETE FROM prescriptions WHERE id=?').run(id);
    if (p.storage_key) removeFile(p.storage_key);
    return listRx(user);
  });

  // ---- orders & payments ----
  const listOrders = (user) => q(`SELECT id,status,payment_status AS paymentStatus,payment_method AS paymentMethod,address,total_paise AS totalPaise,created_at AS createdAt
    FROM orders WHERE user_id=? ORDER BY id DESC`).all(user).map((o) => ({
    ...o,
    items: q('SELECT medicine_id AS medicineId,name,qty,price_paise AS pricePaise FROM order_items WHERE order_id=?').all(o.id),
    events: q('SELECT status,note,created_at AS at FROM order_events WHERE order_id=? ORDER BY id').all(o.id),
  }));
  route('GET', '/api/orders', ({ user }) => { expireUnpaid(db); return listOrders(user); });
  route('POST', '/api/orders', ({ user, body }) => {
    expireUnpaid(db);
    const method = str(body.paymentMethod, 'Payment method', 2, 40);
    const id = createOrder(db, user, { addressId: int(body.addressId, 'Address', 1, 1e12), paymentMethod: method, idempotencyKey: str(body.idempotencyKey, 'Idempotency key', 8, 80) });
    return listOrders(user).find((o) => o.id === id);
  });
  route('POST', '/api/orders/:id/cancel', ({ user, id }) => {
    tx(db, () => {
      const o = own('orders', id, user);
      if (!['awaiting_verification', 'awaiting_payment', 'processing'].includes(o.status)) throw new HttpError(409, 'This order can no longer be cancelled.');
      cancelOrder(db, o, 'Cancelled by customer');
    });
    return listOrders(user);
  });
  route('POST', '/api/orders/:id/pay', ({ user, id }) => { expireUnpaid(db); return startPayment(db, cfg, own('orders', id, user)); });
  route('POST', '/api/orders/:id/verify', ({ user, id, body }) => { verifyPayment(db, cfg, own('orders', id, user), body); return listOrders(user); });

  // ---- webhooks (authenticated by signature) ----
  const signed = (secret, header, req, raw) => {
    if (!secret) throw new HttpError(503, 'Integration is not configured.');
    if (!safeEqual(req.headers[header] || '', hmac(secret, raw))) throw new HttpError(401, 'Bad signature.');
    return parseJson(raw);
  };
  route('POST', '/api/webhooks/pharmacy', ({ req, raw }) => pharmacyEvent(db, signed(cfg.pharmacySecret, 'x-signature', req, raw)), { open: true, hook: true, binary: 1e5 });
  route('POST', '/api/webhooks/razorpay', ({ req, raw }) => {
    const e = signed(cfg.rzp.webhook, 'x-razorpay-signature', req, raw);
    const p = e.payload?.payment?.entity;
    if (e.event === 'payment.captured' && p?.order_id) markPaid(db, p.order_id, p.id);
  }, { open: true, hook: true, binary: 1e6 });

  // ---- medication schedules ----
  const listSchedules = (user) => q(`SELECT s.id,s.medicine_id AS medicineId,m.name,s.time,s.note,s.remaining,d.status AS today
    FROM schedules s JOIN medicines m ON m.id=s.medicine_id LEFT JOIN dose_logs d ON d.schedule_id=s.id AND d.day=?
    WHERE s.user_id=? AND s.active=1 ORDER BY s.time`).all(nowIST().day, user).map((s) => ({ ...s, refillDue: s.remaining <= 3 }));
  const history = (user) => q(`SELECT d.day,d.status,m.name,s.time FROM dose_logs d JOIN schedules s ON s.id=d.schedule_id
    JOIN medicines m ON m.id=s.medicine_id WHERE s.user_id=? ORDER BY d.day DESC, s.time LIMIT 200`).all(user);
  const fields = (b) => {
    const time = str(b.time, 'Time', 5, 5);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, 'Time must be HH:MM.');
    return [time, String(b.note || '').trim().slice(0, 100), int(b.remaining, 'Doses in hand', 0, 1000)];
  };
  route('GET', '/api/schedules', ({ user }) => listSchedules(user));
  route('GET', '/api/doses', ({ user }) => history(user));
  route('POST', '/api/schedules', ({ user, body }) => {
    const mid = int(body.medicineId, 'Medicine', 1, 1e9);
    if (!q('SELECT 1 FROM medicines WHERE id=?').get(mid)) throw new HttpError(400, 'Unknown medicine.');
    q('INSERT INTO schedules(user_id,medicine_id,time,note,remaining) VALUES(?,?,?,?,?)').run(user, mid, ...fields(body));
    return listSchedules(user);
  });
  route('PATCH', '/api/schedules/:id', ({ user, id, body }) => {
    own('schedules', id, user);
    q('UPDATE schedules SET time=?,note=?,remaining=? WHERE id=?').run(...fields(body), id);
    return listSchedules(user);
  });
  route('DELETE', '/api/schedules/:id', ({ user, id }) => {
    own('schedules', id, user);
    q('UPDATE schedules SET active=0 WHERE id=?').run(id);
    return listSchedules(user);
  });
  route('POST', '/api/schedules/:id/dose', ({ user, id, body }) => {
    if (!['Taken', 'Skipped', 'Missed'].includes(body.status)) throw new HttpError(400, 'Invalid dose status.');
    tx(db, () => {
      const s = own('schedules', id, user), { day } = nowIST();
      const prev = q('SELECT status FROM dose_logs WHERE schedule_id=? AND day=?').get(id, day)?.status;
      const delta = (prev === 'Taken' ? 1 : 0) - (body.status === 'Taken' ? 1 : 0);
      if (s.remaining + delta < 0) throw new HttpError(409, 'No doses left. Add supply or order a refill.');
      q('UPDATE schedules SET remaining=remaining+? WHERE id=?').run(delta, id);
      q('INSERT INTO dose_logs(schedule_id,day,status) VALUES(?,?,?) ON CONFLICT DO UPDATE SET status=excluded.status, logged_at=datetime()').run(id, day, body.status);
      q('UPDATE notifications SET seen=1 WHERE schedule_id=? AND day=?').run(id, day);
    });
    return listSchedules(user);
  });
  route('POST', '/api/notifications/poll', ({ user }) => {
    queueDue(db);
    const rows = q('SELECT id,message FROM notifications WHERE user_id=? AND seen=0 AND day=?').all(user, nowIST().day);
    for (const r of rows) q('UPDATE notifications SET seen=1 WHERE id=?').run(r.id);
    return rows;
  });

  return http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://checkout.razorpay.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://*.razorpay.com; frame-src https://*.razorpay.com; frame-ancestors 'none'; base-uri 'self'");
    if (cfg.prod) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      const url = req.url.split('?')[0];
      if (!url.startsWith('/api/')) {
        const f = STATIC[url];
        if (!f || req.method !== 'GET') throw new HttpError(404, 'Not found.');
        res.writeHead(200, { 'Content-Type': `${f[1]}; charset=utf-8`, 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(path.join(ROOT, 'public', f[0])));
      }
      res.setHeader('Cache-Control', 'no-store');
      let match, r;
      for (const x of routes) if (x.method === req.method && (match = x.re.exec(url))) { r = x; break; }
      if (!r) throw new HttpError(404, 'Not found.');
      const ip = (cfg.trustProxy && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;
      if (!apiLimit(ip) || (r.auth && !authLimit(ip))) throw new HttpError(429, 'Too many requests. Please wait and try again.');
      if (req.method !== 'GET' && !r.hook) {
        // CSRF defence: custom header forces a preflight cross-site; Origin must match when sent.
        const origin = req.headers.origin;
        const expected = cfg.origin || `http://${req.headers.host}`;
        if (req.headers['x-requested-with'] !== 'quickmeds' || (origin && origin !== expected)) throw new HttpError(403, 'Request blocked.');
      }
      let user = null;
      if (!r.open) {
        const t = token(req);
        user = t && q('SELECT user_id u FROM sessions WHERE token_hash=? AND expires_at>?').get(sha256(t), Date.now())?.u;
        if (!user) throw new HttpError(401, 'Please log in.');
      }
      const raw = req.method === 'GET' ? Buffer.alloc(0) : await readBody(req, r.binary || 1e5);
      const out = await r.handler({ req, res, user, raw, id: match[1] && Number(match[1]), body: r.binary ? {} : parseJson(raw) });
      if (!res.writableEnded) { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out ?? { ok: true })); }
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: status === 500 ? 'Something went wrong.' : e.message }));
    }
  });
}
