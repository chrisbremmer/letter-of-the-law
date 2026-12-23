// One grader for every offline reader. Reads lab/laws/dev and the three spent sets in lab/laws/held-now, never lab/laws/held-final.
// node lab/readers/final/score.mjs [writers=1,2,3,4,5,6,7,8 | own | own2 | own3 | held1 | held3 | held5 | check | tests] [readers=final,grammar,learned,retrieval,prototype] [-v]
// The dev table flatters every reader on the writers its author tuned on; build.mjs cv does the leave-one-writer-out run.
import fs from 'node:fs';
import { sameLaw, validateRule, fromShort, describe } from '../../../proto/compiler/rules.mjs';
const at = f => new URL(f, import.meta.url), rows = f => fs.readFileSync(at(f), 'utf8').trim().split('\n').map(l => JSON.parse(l));
export const WRITERS = [1, 2, 3, 4, 5, 6, 7, 8];
export function load(w) {                                  // -> [{ w, id, text, accept:[[rule]], dec }]
  if (/^(own\d?|check)$/.test(w)) return fs.readFileSync(at(`${w}.txt`), 'utf8').trim().split('\n').filter(l => !l.startsWith('//')).map((l, i) => {
    const [text, g] = l.split(' | '), gs = g.split(' || '); return { w, id: `${w}-${i + 1}`, text, accept: gs.filter(x => x !== '-').map(fix), dec: gs.includes('-') }; });
  const held = String(w).match(/^held-?([135])$/);         // spent: graded once, then used here for tuning and training. held-final is never read.
  if (w === 'tests') throw new Error('use await tests()');
  const f = held ? `held-now/held-${held[1]}` : `dev/dev-${w}`, L = new Map(rows(`../../laws/${f}.labels.jsonl`).map(x => [x.id, x]));
  return rows(`../../laws/${f}.jsonl`).map(t => { const l = L.get(t.id); return { w: held ? w : +w, id: t.id, text: t.text, accept: (l.accept ?? []).map(a => Array.isArray(a) ? a : [a]), dec: !!l.decline_ok }; });
}
const fix = g => fromShort(g).map(r => { for (const k of ['act', 'obj']) if (r[k] === '-') delete r[k]; return r; });
export const tests = async () => (await import('../../../proto/compiler/testlaws.mjs')).TESTS.map(t => ({ w: 'tests', id: `t-${t.id}`, text: t.law, accept: t.gold.filter(g => g !== '-').map(fix), dec: !!t.declineOk || t.gold.every(g => g === '-') }));
export const fair = (rules, t) => rules?.length > 0 && t.accept.some(a => { try { return sameLaw(rules, a); } catch { return false; } });
export const verdict = (r, t) => r.status === 'decline' ? (t.dec ? 'declined' : 'needless') : fair(r.rules, t) ? 'fair' : r.status === 'sure' ? 'surewrong' : 'wrong';
export function grade(read, laws) {
  return laws.map(t => { const r = read(t.text, t); if (r.rules.some(x => validateRule(x).length)) throw new Error('invalid rule for ' + t.id); return { t, r, g: verdict(r, t) }; });
}
export function tally(out) {
  const n = { laws: out.length, fair: 0, declined: 0, needless: 0, wrong: 0, surewrong: 0, sure: 0, tap: 0 };
  for (const { t, r, g } of out) { n[g]++; if (r.status === 'sure') n.sure++; if (g !== 'fair' && g !== 'declined' && r.alternatives?.some(a => fair(a, t))) n.tap++; }
  return { ...n, good: `${((n.fair + n.declined) / out.length * 100).toFixed(1)}%`, surewrongOfAll: `${(n.surewrong / out.length * 100).toFixed(1)}%` };
}
export async function reader(name) {
  if (name === 'prototype') { const { Reader } = await import('../../../proto/compiler/offline.mjs'); const R = new Reader(fs.readFileSync(at('../../../proto/compiler/library.txt'), 'utf8').trim().split('\n'));
    return t => { const r = R.read(t); return { status: { sure: 'sure', offer: 'unsure', decline: 'decline' }[r.band], rules: r.band === 'decline' ? [] : r.reply.rules, alternatives: [] }; }; }
  return (await import(name === 'final' ? './reader.mjs' : `../${name}/reader.mjs`)).read;
}
if (import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const a = process.argv.slice(2).filter(x => x[0] !== '-'), v = process.argv.includes('-v'), ws = (a[0] ?? WRITERS.join()).split(','), who = (a[1] ?? 'final,grammar,learned,retrieval,prototype').split(',');
  for (const name of who) { const read = await reader(name), all = [];
    for (const w of ws) { const o = grade(read, w === 'tests' ? await tests() : load(w)); all.push(...o); if (ws.length > 1) console.log(name.padEnd(10), String(w).padEnd(6), JSON.stringify(tally(o))); }
    console.log(name.padEnd(10), 'all   ', JSON.stringify(tally(all)));
    if (v) for (const { t, r, g } of all) if (g !== 'fair' && g !== 'declined') console.log(`  ${t.id} [${g}] ${t.text}\n      got  ${r.rules.map(describe).join(' + ') || '-'}  lost: ${(r.lost ?? []).join('; ')}\n      want ${t.dec ? '(decline) ' : ''}${t.accept[0]?.map(x => JSON.stringify(x).replace(/"/g, '')).join(' + ') ?? ''}`);
  }
}
