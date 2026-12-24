// node tools/heavy.mjs node lab/economy/hunt/2-1/hunt.mjs <first seed> <seeds> <out.json> <id,id|all|a-b> [weeks=5]
// Each law against the same town, and the same crisis, without it. Checks sanity every slot; judges nothing.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs'; import { validate } from '../../laws.mjs'; import { HUNT } from './laws.mjs';
export function town({ seed, laws = [], weeks = 5, crisis, check = true, hook }) {
  const t = makeTown(data, { seed, standing }), bad = new Set(); t.run(2); if (hook) hook(t); if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws);
  for (let i = 0; i < weeks * 84; i++) { t.stepSlot(); if (check && i % 6 === 0) for (const r of t.R) { if (!Number.isFinite(r.money)) bad.add('money ' + r.money); for (let g = 0; g < t.NG; g++) if (!(r.stock[g] >= -1e-6)) bad.add(`stock ${t.names[g]} ${r.stock[g]}`); } }
  if (!Number.isFinite(t.treasury)) bad.add('treasury'); t.bad = [...bad]; return t;
}
const r2 = x => Math.round(x * 100) / 100;
export function read(t) {
  const w = t.weeks.slice(2), o = {}, k = w.length, add = (n, v) => { if (Number.isFinite(v)) o[n] = r2((o[n] || 0) + v / k); };
  for (const x of w) { for (const [n, v] of Object.entries(x.n)) add(n, v); for (const [n, v] of Object.entries(x.who)) add('who ' + n, v); for (const [n, v] of Object.entries(x.mood)) add('mood ' + n, v);
    for (const n of ['trust', 'starving', 'working', 'poor', 'tax', 'fines', 'paid', 'money', 'empty', 'rough', 'jailed', 'wage']) add(n, x[n]);
    for (const g of ['bread', 'cake', 'fish', 'grain']) { add('price ' + g, x.price[g]); add('home ' + g, x.stock[g]); add('import ' + g, x.imports[g]); add('store ' + g, x.store[g] || 0); }
    add('firms beyond', Object.values(x.open).flat().filter(a => a.endsWith('@beyond')).length); add('firms shut', Object.values(x.open).flat().filter(a => a.startsWith('@')).length); }
  o.end = Math.round(t.treasury); o.hungryWeeks = w.map(x => x.n.hungry || 0).join(','); return o;
}
const nm = (t, i) => i >= 0 ? t.R[i].name : '-';
if (process.argv[1]?.endsWith('2-1/hunt.mjs')) {
  const [from, seeds, file, only = 'all', weeks = 5] = process.argv.slice(2), m = /^(\d+)-(\d+)$/.exec(only), ids = only.split(','), pick = m ? HUNT.slice(+m[1], +m[2]) : HUNT.filter(h => only === 'all' || ids.includes(h.id)), base = {};
  const res = existsSync(file) ? JSON.parse(readFileSync(file)) : {};
  for (const h of pick) { const p = h.laws.flatMap(l => validate(l, data)); if (p.length) { console.log(h.id, 'INVALID', p); continue; } const e = res[h.id] ||= {};
    for (let s = +from; s < +from + +seeds; s++) { const c = h.crisis || ''; try {
      const o = base[s + c] ??= (() => { const t = town({ seed: s, weeks: +weeks, crisis: h.crisis }); return { ...read(t), over: t.over, bad: t.bad }; })(), c0 = process.cpuUsage(), t = town({ seed: s, weeks: +weeks, crisis: h.crisis, laws: h.laws }), u = process.cpuUsage(c0), caught = {};
      for (const x of t.log) if (x.kind === 'caught' && x.law !== 'theft') { const k = x.act + ' ' + x.good, b = caught[k] ||= [0, 0]; b[0]++; b[1] += x.fine; }
      e[s] = { on: { ...read(t), over: t.over }, off: o, bad: t.bad, caught, schemes: [...t.schemes.values()].map(x => `${x.act} ${x.good || ''} d${x.day} ${nm(t, x.by)} +${x.followers.length}`), causes: t.log.filter(x => x.laws).length, log: t.log.length, cpu: Math.round((u.user + u.system) / 1e3 / t.weeks.length) }; } catch (x) { e[s] = { crash: x.stack.slice(0, 400) }; console.log(h.id, s, 'CRASH', x.message); } }
    writeFileSync(file, JSON.stringify(res)); }
  console.log('done', pick.length);
}
