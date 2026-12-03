// Sends a signed partner update, for local testing of verification and delivery.
// Usage: npm run pharmacy -- prescription 1 verified
//        npm run pharmacy -- order 1 out_for_delivery
import fs from 'node:fs';
import { hmac } from '../server/security.js';
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const [type, id, status] = process.argv.slice(2);
const secret = process.env.PHARMACY_WEBHOOK_SECRET;
if (!secret || !status) { console.error('Set PHARMACY_WEBHOOK_SECRET in .env; args: <prescription|order> <id> <status>'); process.exit(1); }
const body = JSON.stringify({ eventId: `local-${Date.now()}`, type, id: Number(id), status });
const r = await fetch(`http://localhost:${process.env.PORT || 3000}/api/webhooks/pharmacy`, { method: 'POST', headers: { 'x-signature': hmac(secret, body) }, body });
console.log(r.status, await r.text());
