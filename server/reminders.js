const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function nowIST(date = new Date()) {
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function queueDue(db, at = nowIST()) {
  db.prepare(`INSERT OR IGNORE INTO notifications(user_id,schedule_id,day,message)
    SELECT s.user_id, s.id, ?, 'Time to take ' || m.name || ' (' || s.time || ')'
    FROM schedules s JOIN medicines m ON m.id=s.medicine_id
    WHERE s.active=1 AND s.time<=? AND NOT EXISTS(SELECT 1 FROM dose_logs d WHERE d.schedule_id=s.id AND d.day=?)`)
    .run(at.day, at.time, at.day);
}

export async function deliver(db, url) {
  if (!url) return;
  const rows = db.prepare(`SELECT n.id, n.message, u.email, u.phone FROM notifications n JOIN users u ON u.id=n.user_id
    WHERE n.delivered=0 AND n.day=? LIMIT 50`).all(nowIST().day);
  for (const n of rows) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(n), signal: AbortSignal.timeout(10000) });
      if (r.ok) db.prepare('UPDATE notifications SET delivered=1 WHERE id=?').run(n.id);
    } catch (e) { console.warn('Reminder delivery failed:', e.message); }
  }
}
