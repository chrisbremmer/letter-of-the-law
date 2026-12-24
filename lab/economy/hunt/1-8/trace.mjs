// node lab/economy/hunt/1-8/trace.mjs <law id> <seed> [name or 'all'] [weeks]   every money event and logged choice of one resident, or weekly totals per law
import { LAWS } from './laws.mjs'; import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs';
const [id, seed, who = 'all', weeks = 5] = process.argv.slice(2), c = LAWS.find(l => l.id === id), t = makeTown(data, { seed: +seed, standing }); t.run(2);
const by = {}, lines = [], me = r => who !== 'all' && r.name === who, com = t.commit;
t.commit = function (verb, r, g, label, qty, price, place, covert, noise, payer) {
  const p = payer || r, purse = p.money, m = com.call(this, verb, r, g, label, qty, price, place, covert, noise, payer), k = 'w' + ((this.day / 7) | 0) + ' ' + verb;
  if (m) { const o = by[k] ||= { paid: 0, taxed: 0, people: new Set() }; o[m > 0 ? 'paid' : 'taxed'] += m; o.people.add(p.id); }
  if (r.id >= 0 && me(r) && (m || p.money !== purse)) lines.push([this.day, this.slot, `${verb} ${this.names[label]} x${Math.round(qty * 10) / 10}: town ${m >= 0 ? 'pays' : 'takes'} ${Math.abs(m).toFixed(1)}, purse ${purse.toFixed(1)} -> ${p.money.toFixed(1)}`]); return m; };
for (let w = 0; w < +weeks; w++) { const s = c.steps.find(s => s[0] === w); if (s) t.enact(s[1]); t.run(1); const x = t.weeks.at(-1); console.log(`week ${x.week}: treasury ${x.treasury}, trust ${x.trust}, coin in town ${x.money}, paid ${x.paid}, fines ${x.fines}, poor ${x.poor}, ${t.over || ''}`); }
if (who === 'all') for (const [k, o] of Object.entries(by)) console.log(k, 'paid', Math.round(o.paid), 'taxed', Math.round(o.taxed), 'people', o.people.size);
else { const i = t.R.find(r => r.name === who).id, r = t.R[i]; console.log(r.name, r.trade, 'honesty', r.honesty.toFixed(2), 'wit', r.wit.toFixed(2), 'friends', r.friends.map(j => t.R[j].name).join(', '));
  for (const e of t.log) if (e.who === i || e.other === i || e.from === i) lines.push([e.day, e.slot, JSON.stringify({ ...e, day: undefined, slot: undefined, who: t.R[e.who].name, from: e.from >= 0 ? t.R[e.from].name : undefined, other: e.other >= 0 ? t.R[e.other].name : undefined })]);
  lines.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const l of lines) console.log(`d${l[0]} ${l[1] * 2}:00 ${l[2]}`); }
