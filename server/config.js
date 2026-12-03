import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadConfig(env = process.env) {
  const prod = env.NODE_ENV === 'production';
  const dataDir = path.resolve(ROOT, env.DATA_DIR || 'data');
  fs.mkdirSync(path.join(dataDir, 'uploads'), { recursive: true, mode: 0o700 });
  let hex = env.ENCRYPTION_KEY;
  if (!hex) {
    if (prod) throw new Error('ENCRYPTION_KEY is required in production');
    const f = path.join(dataDir, 'dev.key');
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    hex = fs.readFileSync(f, 'utf8').trim();
  }
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('ENCRYPTION_KEY must be 64 hex characters');
  const provider = env.PAYMENT_PROVIDER || 'simulator';
  if (!['simulator', 'razorpay'].includes(provider)) throw new Error('Unknown PAYMENT_PROVIDER');
  if (provider === 'razorpay' && !(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET)) throw new Error('Razorpay keys are missing');
  if (prod && !env.APP_ORIGIN) throw new Error('APP_ORIGIN is required in production');
  return {
    prod, dataDir, key: Buffer.from(hex, 'hex'), provider,
    port: Number(env.PORT) || 3000,
    origin: env.APP_ORIGIN || '',
    trustProxy: env.TRUST_PROXY === 'true',
    seedDemo: !prod && env.SEED_DEMO === 'true',
    // The simulator confirms payments without money, so production must opt in explicitly.
    simulatorAllowed: provider === 'simulator' && (!prod || env.ALLOW_SIMULATOR === 'true'),
    rzp: { id: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET, webhook: env.RAZORPAY_WEBHOOK_SECRET },
    pharmacySecret: env.PHARMACY_WEBHOOK_SECRET || '',
    pharmacyUrl: env.PHARMACY_API_URL || '',
    notifyUrl: env.NOTIFY_WEBHOOK_URL || '',
  };
}
