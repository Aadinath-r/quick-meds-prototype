export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export async function readBody(req, limit) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size <= limit) chunks.push(c);
  }
  if (size > limit) throw new HttpError(413, 'Request is too large.');
  return Buffer.concat(chunks);
}
export function parseJson(buf) {
  try {
    const v = JSON.parse(buf.toString() || '{}');
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* handled below */ }
  throw new HttpError(400, 'Invalid JSON.');
}
export function str(v, label, min = 1, max = 200) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min || s.length > max) throw new HttpError(400, `${label} must be ${min}-${max} characters.`);
  return s;
}
export function int(v, label, min, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} must be between ${min} and ${max}.`);
  return n;
}
