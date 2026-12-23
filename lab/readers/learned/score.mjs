// Shared grading. Reads only lab/laws/dev. node lab/readers/learned/score.mjs [baseline] [writers e.g. 4,7]
import fs from 'node:fs';
import { sameLaw, validateRule } from '../../../proto/compiler/rules.mjs';
export const HELD = [4, 7], TRAIN = [1, 2, 3, 5, 6, 8];
const jl = f => fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l));
const root = new URL('../../../lab/laws/dev/', import.meta.url);
export function load(writers) {
  return writers.flatMap(w => {
    const L = Object.fromEntries(jl(new URL(`dev-${w}.labels.jsonl`, root)).map(l => [l.id, l]));
    return jl(new URL(`dev-${w}.jsonl`, root)).map(t => { const l = L[t.id]; return { ...t, w, accept: l.accept.map(a => Array.isArray(a) ? a : [a]), declineOk: l.decline_ok, why: l.why }; });
  });
}
export const fair = (rules, law) => rules.length > 0 && law.accept.some(a => { try { return sameLaw(rules, a); } catch { return false; } });
export function grade(read, laws) {
  const n = { fair: 0, declined: 0, needless: 0, wrong: 0, sure: 0, sureWrong: 0, altRight: 0, invalid: 0 }, rows = [];
  for (const l of laws) {
    const r = read(l.text), dec = r.status === 'decline';
    if (r.rules.some(x => validateRule(x).length) || dec !== !r.rules.length) n.invalid++;
    const ok = !dec && fair(r.rules, l), g = dec ? (l.declineOk ? 'declined' : 'needless') : ok ? 'fair' : 'wrong';
    n[g]++; if (r.status === 'sure') { n.sure++; if (!ok) n.sureWrong++; }
    if (g === 'wrong' && r.alternatives?.some(a => fair(a.rules ?? a, l))) n.altRight++;
    rows.push({ l, r, g });
  }
  return { n, rows };
}
export async function baseline() {
  const { Reader } = await import('../../../proto/compiler/offline.mjs');
  const R = new Reader(fs.readFileSync(new URL('../../../proto/compiler/library.txt', import.meta.url), 'utf8').trim().split('\n'));
  return t => { const r = R.read(t); return { status: { sure: 'sure', offer: 'unsure', decline: 'decline' }[r.band], rules: r.reply.rules }; };
}
if (process.argv[1]?.endsWith('learned/score.mjs')) {
  const read = process.argv[2] === 'baseline' ? await baseline() : (await import('./reader.mjs')).read;
  for (const w of (process.argv[3] ?? '4,7').split(',').map(Number)) console.log(w, JSON.stringify(grade(read, load([w])).n));
}
