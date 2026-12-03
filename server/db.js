import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT } from './config.js';
import { hashPassword } from './security.js';

export function openDb(cfg) {
  const db = new DatabaseSync(path.join(cfg.dataDir, 'quickmeds.db'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  db.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY)');
  const dir = path.join(ROOT, 'db/migrations');
  for (const name of fs.readdirSync(dir).sort()) {
    if (db.prepare('SELECT 1 FROM migrations WHERE name=?').get(name)) continue;
    tx(db, () => {
      db.exec(fs.readFileSync(path.join(dir, name), 'utf8'));
      db.prepare('INSERT INTO migrations VALUES(?)').run(name);
    });
  }
  seed(db, cfg);
  return db;
}

/** Runs a synchronous function atomically. */
export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

function seed(db, cfg) {
  const meds = JSON.parse(fs.readFileSync(path.join(ROOT, 'db/medicines.seed.json'), 'utf8'));
  const ins = db.prepare('INSERT OR IGNORE INTO medicines VALUES(?,?,?,?,?,?,?,?)');
  for (const m of meds) ins.run(m.id, m.name, m.generic, m.brand, m.form, Math.round(m.price * 100), m.rxRequired ? 1 : 0, 100);
  if (cfg.seedDemo && !db.prepare("SELECT 1 FROM users WHERE email='alex@example.com'").get()) {
    const { lastInsertRowid: id } = db.prepare('INSERT INTO users(name,email,password_hash,consent_at) VALUES(?,?,?,datetime())')
      .run('Alex Mercer', 'alex@example.com', hashPassword('password123'));
    db.prepare('INSERT INTO addresses(user_id,line) VALUES(?,?)').run(id, '42 MG Road, Indiranagar, Bengaluru');
  }
}
