// node tools/heavy.mjs node lab/economy/hunt/1-1/hunt.mjs <first seed> <seeds> <out.json> [id,id|all] [weeks=5]
// Each law against the same town (and the same crisis) without it. Everything is measured; nothing is judged here.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { play, WARM } from '../../run.mjs'; import { validate } from '../../laws.mjs'; import data from '../../data.mjs'; import { HUNT } from './laws.mjs';
const [from, seeds, file, only = 'all', weeks = 5] = process.argv.slice(2), S = Array.from({ length: +seeds }, (_, i) => +from + i), ids = only.split(',');
const res = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, base = {}, r2 = x => Math.round(x * 100) / 100;
function read(t) {
  const w = t.weeks.slice(WARM), o = {}, k = w.length, add = (n, v) => { if (Number.isFinite(v)) o[n] = r2((o[n] || 0) + v / k); };
  for (const x of w) { for (const [n, v] of Object.entries(x.n)) add(n, v); for (const [n, v] of Object.entries(x.who)) add('who ' + n, v);
    for (const n of ['treasury', 'trust', 'starving', 'working', 'poor', 'tax', 'fines', 'paid', 'money', 'empty', 'rough']) add(n, x[n]); for (const g of ['bread', 'cake', 'fish', 'grain']) { add('price ' + g, x.price[g]); add('street ' + g, x.street[g]); add('home ' + g, x.stock[g]); }
    for (const a of Object.values(x.open).flat()) if (a.endsWith('@beyond')) add('firms beyond', 1); for (const [n, v] of Object.entries(x.mood)) add('mood ' + n, v); }
  o.over = t.over; o['shop bread'] = r2(t.F.reduce((a, f) => a + f.stock[t.names.indexOf('bread')], 0)); return o;
}
function schemes(t) { return [...t.schemes.values()].map(s => `${s.act} ${s.good || ''} d${s.day} +${s.followers.length} ${s.laws}`); }
function caught(t) { const by = {}; for (const e of t.log) if (e.kind === 'caught') { const k = e.act + ':' + e.good, b = by[k] ||= { n: 0, people: new Set(), sum: 0 }; b.n++; b.people.add(e.who); b.sum += e.fine; } return Object.fromEntries(Object.entries(by).map(([k, b]) => [k, `${b.n} fines on ${b.people.size}, ${b.sum}`])); }
for (const h of HUNT) {
  if (!(only === 'all' || ids.includes(h.id))) continue; const bad = h.laws.flatMap(l => validate(l, data)); if (bad.length) { console.log(h.id, 'INVALID', bad); continue; }
  const e = res[h.id] ||= {}; for (const seed of S) { const bk = seed + (h.crisis || ''); try { base[bk] ??= read(play({ seed, weeks: +weeks, crisis: h.crisis })); const c0 = process.cpuUsage(), t = play({ seed, weeks: +weeks, laws: h.laws, crisis: h.crisis }), u = process.cpuUsage(c0);
    e[seed] = { on: read(t), off: base[bk], schemes: schemes(t), caught: caught(t), causes: t.log.filter(x => x.laws).length, cpu: Math.round((u.user + u.system) / 1000 / t.weeks.length) }; } catch (x) { e[seed] = { crash: x.stack.slice(0, 400) }; console.log(h.id, seed, 'CRASH', x.message); } }
  writeFileSync(file, JSON.stringify(res));
}
