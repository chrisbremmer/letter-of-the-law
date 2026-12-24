// Watches a town without changing it: every ship, theft, reward and handing-in, counted from the real events.
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs';
export const WARM = 2;
export function go({ seed, laws = [], weeks = 5, crisis, without = [], watch = true, then }) {
  const t = makeTown(data, { seed, standing, without }); t.run(WARM); const ev = t.ev = [], commit = t.commit;
  if (crisis) t.startCrisis(crises.find(c => c.id === crisis));
  if (watch) t.commit = function (verb, r, g, label, qty, price, place, covert, noise, payer, ...z) { const m = commit.call(this, verb, r, g, label, qty, price, place, covert, noise, payer, ...z); if (!['make', 'work', 'buy', 'sell', 'operate', 'gift', 'hold', 'reside', 'dwell', 'employ', 'roam', 'gather'].includes(verb)) ev.push({ day: this.day, slot: this.slot, verb, who: r.id, purse: payer?.id, good: this.names[g], qty, price, place: data.PLACES[place].name, covert, m }); return m; };
  t.enact(laws); if (then) { t.run(then.after); t.enact(then.laws); t.run(weeks - then.after); } else t.run(weeks); return t;
}
const r1 = v => Math.round(v * 10) / 10;
export function read(t) {
  const w = t.weeks.slice(WARM), W = w.length, o = {}, add = (k, v) => { o[k] = (o[k] || 0) + v / W; }, sch = {}, why = {}, caught = {};
  for (const y of w) { for (const k of ['trust', 'working', 'money', 'poor', 'rough', 'tax', 'paid', 'fines', 'billed', 'dodged', 'rowdy', 'rent', 'wage', 'starving', 'jailed', 'unpaid']) add(k, y[k] || 0); for (const [k, v] of Object.entries(y.n)) add('n.' + k, v); for (const [k, v] of Object.entries(y.who)) add('who.' + k, v);
    for (const k of ['cloth', 'gin', 'grain', 'bread', 'fish', 'bucket', 'wood', 'cat']) { add('price.' + k, y.price[k] ?? y.street[k]); add('imports.' + k, y.imports[k]); } for (const [k, v] of Object.entries(y.mood)) add('mood.' + k, v); add('away', Object.values(y.open).flat().filter(s => s.endsWith('beyond')).length); add('wild.rat', y.wild.rat); }
  for (const e of t.ev) if (e.verb === 'import' || e.verb === 'export') { add(`${e.verb}.${e.covert ? 'quiet' : 'open'}.${e.good}`, e.qty); add(`${e.verb}.money`, e.m); }
  o['end.treasury'] = t.weeks.at(-1).treasury; o['end.trust'] = t.weeks.at(-1).trust;
  for (const s of t.schemes.values()) sch[s.act + (s.good ? ':' + s.good : '')] = 1 + s.followers.length;
  for (const e of t.log) { if (e.kind === 'caught') caught[e.act] = (caught[e.act] || 0) + 1; if (['cause', 'discover', 'copy'].includes(e.kind)) { const i = e.laws[0]?.instead, k = `${e.act}${e.good ? ':' + e.good : ''}${e.did && e.did.act !== e.act ? '>' + e.did.act : ''} not ${i ? i.act + (i.good ? ':' + i.good : '') : '?'}`; why[k] = (why[k] || 0) + 1; } }
  for (const k in o) o[k] = r1(o[k]); const bad = []; for (const r of t.R) { if (!Number.isFinite(r.money) || !Number.isFinite(r.trust)) bad.push('nan ' + r.id); r.stock.forEach((q, g) => { if (q < -1e-6 || !Number.isFinite(q)) bad.push(`stock ${t.names[g]} ${q}`); }); } for (const f of t.F) f.stock.forEach((q, g) => { if (q < -1e-6 || !Number.isFinite(q)) bad.push(`firm ${t.names[g]} ${q}`); });
  return { o, sch, why, caught, over: t.over, bad: bad.slice(0, 5), low: Math.round(Math.min(...t.R.map(r => r.money))), logged: t.log.length, laws: t.weeks.slice(WARM).map(y => y.laws) };
}
