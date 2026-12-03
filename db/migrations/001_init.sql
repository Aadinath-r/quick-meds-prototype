CREATE TABLE users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT UNIQUE,
  password_hash TEXT NOT NULL, consent_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE addresses(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  line TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
CREATE TABLE medicines(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, generic TEXT NOT NULL, brand TEXT NOT NULL, form TEXT NOT NULL,
  price_paise INTEGER NOT NULL CHECK(price_paise>0), rx_required INTEGER NOT NULL, stock INTEGER NOT NULL CHECK(stock>=0));
CREATE TABLE prescriptions(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL, mime TEXT NOT NULL, storage_key TEXT, text_enc BLOB,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_verification','verified','rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')), verified_at TEXT);
CREATE TABLE prescription_items(
  prescription_id INTEGER NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  medicine_id INTEGER NOT NULL REFERENCES medicines(id), dosage TEXT NOT NULL,
  PRIMARY KEY(prescription_id, medicine_id));
CREATE TABLE cart_items(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, medicine_id INTEGER NOT NULL REFERENCES medicines(id),
  qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 20), PRIMARY KEY(user_id, medicine_id));
CREATE TABLE orders(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL, address TEXT NOT NULL, payment_method TEXT NOT NULL,
  total_paise INTEGER NOT NULL, status TEXT NOT NULL, payment_status TEXT NOT NULL DEFAULT 'unpaid',
  provider TEXT, provider_order_id TEXT UNIQUE, provider_payment_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(user_id, idempotency_key));
CREATE TABLE order_items(
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, medicine_id INTEGER NOT NULL REFERENCES medicines(id),
  name TEXT NOT NULL, qty INTEGER NOT NULL, price_paise INTEGER NOT NULL, prescription_id INTEGER REFERENCES prescriptions(id));
CREATE TABLE order_events(
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE webhook_events(id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE schedules(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  medicine_id INTEGER NOT NULL REFERENCES medicines(id), time TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  remaining INTEGER NOT NULL CHECK(remaining>=0), active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE dose_logs(
  schedule_id INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE, day TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Taken','Skipped','Missed')),
  logged_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(schedule_id, day));
CREATE TABLE notifications(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schedule_id INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE, day TEXT NOT NULL, message TEXT NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0, delivered INTEGER NOT NULL DEFAULT 0, UNIQUE(schedule_id, day));
CREATE TABLE partner_sent(kind TEXT NOT NULL, ref INTEGER NOT NULL, PRIMARY KEY(kind, ref));
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_rx_user ON prescriptions(user_id);
