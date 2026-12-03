import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const exec = (cmd, args) => run(cmd, args, { timeout: 45000, maxBuffer: 2e6 }).then((r) => r.stdout);

/** Detects the real file type from content, never from the client's claim. */
export function sniff(buf, name) {
  if (buf.subarray(0, 4).toString() === '%PDF') return 'application/pdf';
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) return 'image/png';
  if (/\.(txt|csv|md)$/i.test(name) && !buf.includes(0)) return 'text/plain';
  return null;
}

/** Local OCR using the tesseract and poppler binaries. Returns '' when nothing can be read. */
export async function extractText(buf, mime) {
  if (mime === 'text/plain') return buf.toString('utf8').slice(0, 20000);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qm-'));
  try {
    const input = path.join(dir, 'input');
    await fs.writeFile(input, buf);
    if (mime !== 'application/pdf') return await exec('tesseract', [input, 'stdout', '-l', 'eng']);
    const text = await exec('pdftotext', ['-layout', '-l', '5', input, '-']);
    if (text.trim()) return text;
    await exec('pdftoppm', ['-r', '200', '-png', '-l', '3', input, path.join(dir, 'page')]); // scanned PDF
    let out = '';
    for (const f of (await fs.readdir(dir)).filter((n) => n.endsWith('.png')).sort())
      out += await exec('tesseract', [path.join(dir, f), 'stdout', '-l', 'eng']);
    return out;
  } catch (e) {
    console.warn('OCR unavailable or failed:', e.code || e.message);
    return '';
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (line, w) => new RegExp(`(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])`).test(line);

/** Suggests catalogue matches for the customer to review. Brand matches only; generics never substitute. */
export function matchMedicines(text, meds) {
  const found = new Map();
  for (const line of text.split(/\r?\n/)) {
    const low = line.toLowerCase();
    const dose = line.match(/\d-\d-\d|once\s+\w+|twice\s+\w+|\bsos\b/i);
    for (const m of meds) {
      const name = m.name.toLowerCase(), first = name.split(/\s+/)[0];
      if (hasWord(low, name) || (first.length >= 5 && hasWord(low, first)))
        found.set(m.id, { medicineId: m.id, dosage: dose ? dose[0] : 'As directed' });
    }
  }
  return [...found.values()];
}
