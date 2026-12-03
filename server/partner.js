import fs from 'node:fs';
import path from 'node:path';
import { hmac, decrypt } from './security.js';

/** Sends new prescriptions and paid orders to a pharmacy partner. Unsent records are retried on the next run. */
export async function sendToPharmacy(db, cfg, send = fetch) {
  if (!cfg.pharmacyUrl || !cfg.pharmacySecret) return;
  if (!cfg.pharmacyUrl.startsWith('https://')) throw new Error('PHARMACY_API_URL must use HTTPS');
  const unsent = (table, kind, status) => db.prepare(`SELECT t.* FROM ${table} t WHERE t.status=? AND
    NOT EXISTS(SELECT 1 FROM partner_sent s WHERE s.kind=? AND s.ref=t.id) LIMIT 20`).all(status, kind);
  const post = async (kind, id, data) => {
    const body = JSON.stringify({ type: kind, id, ...data });
    const r = await send(cfg.pharmacyUrl, { method: 'POST', body, signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', 'x-signature': hmac(cfg.pharmacySecret, body) } });
    if (r.ok) db.prepare('INSERT OR IGNORE INTO partner_sent VALUES(?,?)').run(kind, id);
  };
  const customer = (id) => db.prepare('SELECT name,email,phone FROM users WHERE id=?').get(id);
  for (const p of unsent('prescriptions', 'prescription', 'pending_verification'))
    await post('prescription', p.id, {
      customer: customer(p.user_id), fileName: p.file_name, mime: p.mime,
      file: decrypt(cfg.key, fs.readFileSync(path.join(cfg.dataDir, 'uploads', p.storage_key))).toString('base64'),
      items: db.prepare('SELECT medicine_id AS medicineId, dosage FROM prescription_items WHERE prescription_id=?').all(p.id),
    });
  for (const o of unsent('orders', 'order', 'processing'))
    await post('order', o.id, {
      customer: customer(o.user_id), address: o.address, totalPaise: o.total_paise,
      items: db.prepare('SELECT medicine_id AS medicineId,name,qty,prescription_id AS prescriptionId FROM order_items WHERE order_id=?').all(o.id),
    });
}
