// node lab/economy/hunt/1-2/hunt.mjs <out.jsonl> [key regex] [seeds=501,502,503,504] [weeks=6]    each law and the same town without it
import { appendFileSync } from 'node:fs'; import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs'; import { TRIALS } from './laws.mjs';
/** Runs a town and watches it from outside: commit() is wrapped only to add up what each kind of event paid or cost. */
export function town(seed, laws, crisis, weeks, warm = 2) {
  const t = makeTown(data, { seed, standing }), real = t.commit, m = t.money$ = {}; t.odd = {}; let on = false;
  t.commit = function (verb, r, g, label, qty, price, place, covert, noise, payer) { const p = (payer || r).money, x = real.apply(this, arguments); if (on) { const k = verb + ':' + (this.G[label]?.coin ? '-' : this.names[label]) + (covert ? ':covert' : ''), e = m[k] ||= { n: 0, qty: 0, paid: 0, who: {} }; e.n++; e.qty += qty; e.paid += x; if (x && r.id >= 0) e.who[r.id] = (e.who[r.id] || 0) + x; } return x; };
  t.run(warm); on = true; if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws);
  for (let w = 0; w < weeks; w++) { t.run(1); for (const r of t.R) for (let g = 0; g < t.NG; g++) if (!(r.stock[g] >= 0)) t.odd['bad stock ' + t.names[g]] = 1; if (!Number.isFinite(t.treasury)) t.odd.treasury = 1; for (const r of t.R) if (!Number.isFinite(r.money)) t.odd.money = 1; }
  return t;
}
export function digest(t, warm = 2) {
  const W = t.weeks.slice(warm), n = {}, who = {}; for (const w of W) for (const k in w.n) { n[k] = Math.round(((n[k] || 0) + w.n[k]) * 10) / 10; who[k] = Math.max(who[k] || 0, w.who[k]); }
  const pick = (k, g) => W.map(w => w[k][g]), money = {}; for (const [k, e] of Object.entries(t.money$)) { const v = Object.entries(e.who).sort((a, b) => b[1] - a[1]); money[k] = { n: e.n, qty: Math.round(e.qty), paid: Math.round(e.paid), top: v.slice(0, 2).map(([i, x]) => [t.R[i].name, Math.round(x)]) }; }
  const kinds = {}; for (const e of t.log) if (e.day >= warm * 7) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  return { n, who, money, kinds, over: t.over, treasury: W.map(w => Math.round(w.treasury)), trust: W.map(w => w.trust), hungry: W.map(w => w.n.hungry || 0), working: W.map(w => w.working), wild: Object.fromEntries(['rat', 'goose'].map(g => [g, pick('wild', g)])), stock: Object.fromEntries(['rat', 'goose', 'hen', 'cat', 'pig'].map(g => [g, pick('stock', g)])), street: Object.fromEntries(['rat', 'goose', 'hen', 'cat'].map(g => [g, pick('street', g)])), eaten: W.map(w => w.eaten), woken: W.map(w => w.woken), fines: W.map(w => w.fines),
    schemes: [...t.schemes.values()].map(s => ({ act: s.act, good: s.good, by: t.R[s.by].name, day: s.day, n: s.followers.length })), odd: Object.keys(t.odd), mood: W.at(-1).mood };
}
if (process.argv[1]?.endsWith('hunt.mjs')) {
  const [, , out, re = '.', seeds = '501,502,503,504', weeks = '6'] = process.argv, S = seeds.split(',').map(Number), memo = {}, t0 = Date.now();
  const put = o => appendFileSync(out, JSON.stringify(o) + '\n');
  for (const T of TRIALS.filter(t => new RegExp(re).test(t.key))) for (const seed of S) {
    const k = seed + '|' + (T.crisis || ''); if (!memo[k]) { memo[k] = 1; put({ key: 'none' + (T.crisis ? '-' + T.crisis : ''), seed, ...digest(town(seed, [], T.crisis, +weeks)) }); }
    try { put({ key: T.key, seed, ...digest(town(seed, T.laws, T.crisis, +weeks)) }); } catch (e) { put({ key: T.key, seed, crash: String(e.stack).split('\n').slice(0, 3).join(' | ').replace(/file:\S*\//g, '') }); }
  }
  console.log('done in', Math.round((Date.now() - t0) / 1000), 's');
}
