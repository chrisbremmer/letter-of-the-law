// Loads the dev laws and grades any read(text) against them. Never touches the exam folders.
import fs from 'node:fs';
import { sameLaw, validateRule } from '../../../proto/compiler/rules.mjs';
const D = new URL('../../laws/dev/', import.meta.url);
export const HELD = [4, 8], LEARN = [1, 2, 3, 5, 6, 7];           // picked before any of 4 or 8 was opened
const rows = f => fs.readFileSync(new URL(f, D), 'utf8').trim().split('\n').map(l => JSON.parse(l));
export const load = ws => ws.flatMap(w => { const L = new Map(rows(`dev-${w}.labels.jsonl`).map(x => [x.id, x]));
  return rows(`dev-${w}.jsonl`).map(l => { const b = L.get(l.id); return { w, id: l.id, text: l.text, ok: (b.accept ?? []).map(a => Array.isArray(a) ? a : [a]), dec: !!b.decline_ok }; }); });
export const fair = (rules, t) => rules.length > 0 && t.ok.some(a => sameLaw(rules, a));
// fair | declined (honest) | needless | wrong | surewrong
export function grade(read, laws) {
  return laws.map(t => { const r = read(t.text, t), d = r.status === 'decline';
    if (!d && r.rules.some(x => validateRule(x).length)) throw new Error('invalid rule for ' + t.id);
    return { t, r, g: d ? (t.dec ? 'declined' : 'needless') : fair(r.rules, t) ? 'fair' : r.status === 'sure' ? 'surewrong' : 'wrong' }; });
}
export const tally = out => { const n = { fair: 0, declined: 0, needless: 0, wrong: 0, surewrong: 0, sure: 0 }; for (const o of out) { n[o.g]++; if (o.r.status === 'sure') n.sure++; }
  return { ...n, good: ((n.fair + n.declined) / out.length * 100).toFixed(1) + '%' }; };
