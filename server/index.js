import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, ROOT } from './config.js';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { queueDue, deliver } from './reminders.js';
import { expireUnpaid } from './orders.js';
import { sendToPharmacy } from './partner.js';

const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const cfg = loadConfig();
const db = openDb(cfg);
setInterval(() => { try { expireUnpaid(db); queueDue(db); deliver(db, cfg.notifyUrl); sendToPharmacy(db, cfg).catch((e) => console.warn('Pharmacy sync failed:', e.message)); } catch (e) { console.error(e); } }, 60000).unref();
createApp(db, cfg).listen(cfg.port, () => console.log(`Quick Meds on http://localhost:${cfg.port} (payments: ${cfg.provider})`));
