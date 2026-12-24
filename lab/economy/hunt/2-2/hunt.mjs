// node tools/heavy.mjs node lab/economy/hunt/2-2/hunt.mjs <out.jsonl> <from,to index> [seeds=611,612,613,614] [weeks=5]   each law, and the same town (and crisis) without it
import { appendFileSync } from 'node:fs'; import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { validate } from '../../laws.mjs'; import { makeTown } from '../../engine.mjs'; import { TRIALS } from './laws.mjs';
const WARM = 2;
/** commit() is wrapped only to add up what each kind of event paid, and (trace) to keep the events of some verbs. */
export function town(seed, laws, crisis, weeks, { trace, then } = {}) {
  const t = makeTown(data, { seed, standing }), real = t.commit, m = t.cash = {}; t.trace = []; t.odd = new Set(); let on = false;
  t.commit = function (verb, r, g, label, qty, price, place, covert, noise, payer) {
    const p = payer || r, sp = this.log.length, x = real.apply(this, arguments);
    if (on) { const k = verb + ':' + (label ? this.names[label] : '-') + (covert ? ':quiet' : ''), e = m[k] ||= { n: 0, qty: 0, paid: 0, who: {} }; e.n++; e.qty += qty; e.paid += x; if (x && p.id >= 0) e.who[p.id] = (e.who[p.id] || 0) + x; if (trace?.(verb, this.names[label], r)) this.trace.push([this.day, this.slot * 2, verb, r.id, this.names[label], Math.round(qty * 100) / 100, Math.round(x * 100) / 100, covert ? 1 : 0]); }
    return x; };
  t.run(WARM); on = true; if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws);
  for (let w = 0; w < weeks; w++) { if (then && then.after === w) t.enact(then.laws); t.run(1); for (const r of t.R) { if (!Number.isFinite(r.money)) t.odd.add('money'); for (let g = 0; g < t.NG; g++) if (!(r.stock[g] >= -1e-9)) t.odd.add('stock ' + t.names[g]); } for (const h of ['treasury']) if (!Number.isFinite(t[h])) t.odd.add(h); }
  return t;
}
export function digest(t) {
  const W = t.weeks.slice(WARM), n = {}, who = {}; for (const w of W) for (const k in w.n) { n[k] = Math.round(((n[k] || 0) + w.n[k]) * 10) / 10; who[k] = Math.max(who[k] || 0, w.who[k]); }
  const cash = {}; for (const [k, e] of Object.entries(t.cash)) if (/rat|goose|hen|cat|pig|surrender|report|evict|hire|queue|lend|gift|steal|bucket|hold/.test(k)) { const v = Object.entries(e.who).sort((a, b) => b[1] - a[1]); cash[k] = [e.n, Math.round(e.qty), Math.round(e.paid), v.length, ...v.slice(0, 2).map(([i, x]) => t.R[i].name + ' ' + Math.round(x))]; }
  const kinds = {}, fined = {}; for (const e of t.log) if (e.day >= WARM * 7) { kinds[e.kind] = (kinds[e.kind] || 0) + 1; if (e.kind === 'caught') { const f = fined[e.act + ':' + e.good] ||= { n: 0, sum: 0, who: new Set(), days: 0 }; f.n++; f.sum += e.fine; f.days += e.days || 0; f.who.add(e.who); } } for (const f of Object.values(fined)) f.who = f.who.size;
  const col = (k, g) => W.map(w => w[k][g]); return { n, who, cash, kinds, fined, over: t.over, treasury: W.map(w => Math.round(w.treasury)), trust: W.map(w => Math.round(w.trust)), hungry: W.map(w => w.n.hungry || 0), working: W.map(w => w.working), jailed: W.map(w => w.jailed), paid: W.map(w => Math.round(w.paid)), fines: W.map(w => Math.round(w.fines)), eaten: W.map(w => Math.round(w.eaten)),
    wild: { rat: col('wild', 'rat'), goose: col('wild', 'goose') }, stock: Object.fromEntries(['rat', 'goose', 'hen', 'cat', 'pig', 'bucket'].map(g => [g, col('stock', g)])), street: Object.fromEntries(['rat', 'goose', 'hen', 'cat'].map(g => [g, col('street', g)])), imports: Object.fromEntries(['rat', 'goose', 'hen', 'cat'].map(g => [g, col('imports', g)])), store: W.at(-1).store, laws: W.map(w => w.laws),
    schemes: [...t.schemes.values()].map(s => `${s.act}${s.good ? ' ' + s.good : ''} d${s.day - WARM * 7} ${t.R[s.by].name} +${s.followers.length}`), odd: [...t.odd], mood: W.at(-1).mood, hash: t.hash() };
}
if (process.argv[1]?.endsWith('2-2/hunt.mjs')) {
  const [, , out, range, seeds = '611,612,613,614', weeks = '5'] = process.argv, [a, b] = range.split(',').map(Number), S = seeds.split(',').map(Number), t0 = Date.now(), put = o => appendFileSync(out, JSON.stringify(o) + '\n');
  const jobs = range === 'none' ? [undefined, 'rats', 'geese'].map(c => ({ key: 'none' + (c ? '-' + c : ''), laws: [], crisis: c })) : TRIALS.slice(a, b);
  for (const T of jobs) { const bad = T.laws.flatMap(l => validate(l, data)); if (bad.length) { console.log(T.key, 'INVALID', bad); continue; }
    for (const seed of S) try { put({ key: T.key, seed, ...digest(town(seed, T.laws, T.crisis, +weeks)) }); } catch (e) { put({ key: T.key, seed, crash: String(e.stack).split('\n').slice(0, 3).join(' | ').replace(/file:\S*\//g, '') }); console.log(T.key, seed, 'CRASH', e.message); } }
  console.log(range, 'done in', Math.round((Date.now() - t0) / 1000), 's');
}
