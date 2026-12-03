import { tx } from './db.js';
import { hmac, safeEqual } from './security.js';
import { HttpError } from './http.js';

export const NEXT = {
  awaiting_verification: ['awaiting_payment', 'cancelled'],
  awaiting_payment: ['processing', 'cancelled'],
  processing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: [], cancelled: [],
};

export function setStatus(db, orderId, status, note = null) {
  db.prepare('UPDATE orders SET status=? WHERE id=?').run(status, orderId);
  db.prepare('INSERT INTO order_events(order_id,status,note) VALUES(?,?,?)').run(orderId, status, note);
}

export function cancelOrder(db, order, note) {
  for (const i of db.prepare('SELECT medicine_id,qty FROM order_items WHERE order_id=?').all(order.id))
    db.prepare('UPDATE medicines SET stock=stock+? WHERE id=?').run(i.qty, i.medicine_id);
  if (order.payment_status === 'paid') db.prepare("UPDATE orders SET payment_status='refund_due' WHERE id=?").run(order.id);
  setStatus(db, order.id, 'cancelled', note);
}

/** Releases stock held by orders left unpaid for more than 30 minutes. */
export function expireUnpaid(db) {
  tx(db, () => {
    const stale = db.prepare(`SELECT * FROM orders o WHERE status='awaiting_payment' AND
      (SELECT MAX(created_at) FROM order_events WHERE order_id=o.id) < datetime('now','-30 minutes')`).all();
    for (const o of stale) cancelOrder(db, o, 'Payment window expired');
  });
}

export function createOrder(db, userId, { addressId, paymentMethod, idempotencyKey }) {
  return tx(db, () => {
    const dup = db.prepare('SELECT id FROM orders WHERE user_id=? AND idempotency_key=?').get(userId, idempotencyKey);
    if (dup) return dup.id;
    const address = db.prepare('SELECT line FROM addresses WHERE id=? AND user_id=? AND deleted=0').get(addressId, userId);
    if (!address) throw new HttpError(400, 'Select a saved delivery address.');
    const cart = db.prepare('SELECT m.*, c.qty FROM cart_items c JOIN medicines m ON m.id=c.medicine_id WHERE c.user_id=?').all(userId);
    if (!cart.length) throw new HttpError(400, 'Your cart is empty.');

    let total = 0, needsCheck = false;
    for (const m of cart) {
      if (m.stock < m.qty) throw new HttpError(409, `Only ${m.stock} of ${m.name} in stock.`);
      total += m.price_paise * m.qty;
      m.rxId = null;
      if (!m.rx_required) continue;
      // Prefer a verified prescription; each verification expires after 180 days.
      const rx = db.prepare(`SELECT p.id, p.status FROM prescriptions p JOIN prescription_items i ON i.prescription_id=p.id
        WHERE p.user_id=? AND i.medicine_id=? AND p.status IN ('verified','pending_verification')
          AND p.created_at > datetime('now','-180 days')
        ORDER BY p.status='verified' DESC, p.id DESC LIMIT 1`).get(userId, m.id);
      if (!rx) throw new HttpError(422, `${m.name} needs a prescription. Upload one that lists it first.`);
      m.rxId = rx.id;
      if (rx.status !== 'verified') needsCheck = true;
    }
    const status = needsCheck ? 'awaiting_verification' : 'awaiting_payment';
    const id = Number(db.prepare('INSERT INTO orders(user_id,idempotency_key,address,payment_method,total_paise,status) VALUES(?,?,?,?,?,?)')
      .run(userId, idempotencyKey, address.line, paymentMethod, total, status).lastInsertRowid);
    for (const m of cart) {
      db.prepare('INSERT INTO order_items VALUES(?,?,?,?,?,?)').run(id, m.id, m.name, m.qty, m.price_paise, m.rxId);
      db.prepare('UPDATE medicines SET stock=stock-? WHERE id=?').run(m.qty, m.id);
    }
    db.prepare('INSERT INTO order_events(order_id,status) VALUES(?,?)').run(id, status);
    db.prepare('DELETE FROM cart_items WHERE user_id=?').run(userId);
    return id;
  });
}

export async function startPayment(db, cfg, order) {
  if (order.status !== 'awaiting_payment') throw new HttpError(409, 'This order is not awaiting payment.');
  let ref = order.provider === cfg.provider ? order.provider_order_id : null;
  if (!ref) {
    if (cfg.provider === 'simulator') {
      if (!cfg.simulatorAllowed) throw new HttpError(503, 'Payments are not configured.');
      ref = `sim_order_${order.id}`;
    } else {
      const r = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST', signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${cfg.rzp.id}:${cfg.rzp.secret}`).toString('base64') },
        body: JSON.stringify({ amount: order.total_paise, currency: 'INR', receipt: `QM-${order.id}` }),
      });
      if (!r.ok) throw new HttpError(502, 'Payment provider is unavailable.');
      ref = (await r.json()).id;
    }
    db.prepare('UPDATE orders SET provider=?, provider_order_id=? WHERE id=?').run(cfg.provider, ref, order.id);
  }
  return { provider: cfg.provider, providerOrderId: ref, amount: order.total_paise, keyId: cfg.provider === 'razorpay' ? cfg.rzp.id : null };
}

export function markPaid(db, providerOrderId, paymentId) {
  tx(db, () => {
    const o = db.prepare('SELECT * FROM orders WHERE provider_order_id=?').get(providerOrderId);
    if (!o) throw new HttpError(404, 'Payment order not found.');
    if (o.payment_status !== 'unpaid') return; // already processed
    const late = o.status !== 'awaiting_payment';
    db.prepare('UPDATE orders SET payment_status=?, provider_payment_id=? WHERE id=?').run(late ? 'refund_due' : 'paid', paymentId, o.id);
    if (!late) setStatus(db, o.id, 'processing', o.provider === 'simulator' ? 'Test payment (no money moved)' : 'Payment received');
  });
}

export function verifyPayment(db, cfg, order, body) {
  if (!order.provider_order_id || order.provider !== cfg.provider) throw new HttpError(409, 'Start the payment first.');
  if (cfg.provider === 'simulator') {
    if (!cfg.simulatorAllowed) throw new HttpError(503, 'Payments are not configured.');
    return markPaid(db, order.provider_order_id, `sim_pay_${order.id}`);
  }
  const { razorpay_payment_id: pid, razorpay_signature: sig } = body;
  if (!pid || !safeEqual(sig, hmac(cfg.rzp.secret, `${order.provider_order_id}|${pid}`)))
    throw new HttpError(400, 'Payment verification failed.');
  markPaid(db, order.provider_order_id, String(pid));
}

/** Signed updates from a pharmacy/delivery partner. */
export function pharmacyEvent(db, e) {
  tx(db, () => {
    if (!e.eventId) throw new HttpError(400, 'eventId is required.');
    if (db.prepare('SELECT 1 FROM webhook_events WHERE id=?').get(String(e.eventId))) return;
    if (e.type === 'prescription') {
      if (!['verified', 'rejected'].includes(e.status)) throw new HttpError(400, 'Invalid status.');
      const r = db.prepare("UPDATE prescriptions SET status=?, verified_at=datetime() WHERE id=? AND status='pending_verification'")
        .run(e.status, e.id);
      if (!r.changes) throw new HttpError(409, 'Prescription is not pending verification.');
      const waiting = db.prepare(`SELECT DISTINCT o.* FROM orders o JOIN order_items i ON i.order_id=o.id
        WHERE i.prescription_id=? AND o.status='awaiting_verification'`).all(e.id);
      for (const o of waiting) {
        if (e.status === 'rejected') cancelOrder(db, o, 'Prescription rejected by pharmacy');
        else if (!db.prepare(`SELECT 1 FROM order_items i JOIN prescriptions p ON p.id=i.prescription_id
          WHERE i.order_id=? AND p.status!='verified'`).get(o.id)) setStatus(db, o.id, 'awaiting_payment', 'Prescription verified');
      }
    } else if (e.type === 'order') {
      const o = db.prepare('SELECT * FROM orders WHERE id=?').get(e.id);
      if (!o) throw new HttpError(404, 'Order not found.');
      // Verification and payment transitions cannot be forced by delivery updates.
      if (!['out_for_delivery', 'delivered', 'cancelled'].includes(e.status) || !NEXT[o.status].includes(e.status))
        throw new HttpError(409, `Cannot move order from ${o.status} to ${e.status}.`);
      if (e.status === 'cancelled') cancelOrder(db, o, 'Cancelled by pharmacy');
      else setStatus(db, o.id, e.status);
    } else throw new HttpError(400, 'Unknown event type.');
    db.prepare('INSERT INTO webhook_events(id) VALUES(?)').run(String(e.eventId));
  });
}
