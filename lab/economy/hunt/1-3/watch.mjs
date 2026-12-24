// Plays one town and records what happened to roofs. Wraps methods on one Town instance to observe; the engine is not changed.
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs';
export const WARM = 2;
export function watch({ seed, laws = [], weeks = 6, crisis, without = [] }) {
  const t = makeTown(data, { seed, standing, without }), ev = []; t.ev = ev;
  const mv = t.moveTo, cm = t.commit, rd = t.rentDay;
  t.moveTo = function (r, id) { const from = r.house, owner = from >= 0 ? this.H[from].owner : null; mv.call(this, r, id); ev.push({ k: 'move', day: this.day, slot: this.slot, who: r.id, from, to: id, owned: owner === r.id }); };
  t.commit = function (verb, r, g, label, qty, price, place, covert, noise, payer) { const m = cm.call(this, verb, r, g, label, qty, price, place, covert, noise, payer); if (verb === 'dwell') ev.push({ k: verb, day: this.day, who: r.id, n: qty, m }); if (g === this.service && (verb === 'let' || verb === 'swap')) ev.push({ k: 'let', day: this.day, slot: this.slot, who: r.id, verb, as: this.names[label], price, covert, m }); return m; };
  t.rentDay = function (x) { const n = ev.length, folk = x.folk.length, own = x.folk.includes(x.owner); rd.call(this, x); if (folk && !own && !x.burnt && !ev.slice(n).some(e => e.k === 'let')) ev.push({ k: x.folk.length ? 'free' : 'cleared', day: this.day, house: x.id, folk }); };
  t.run(WARM); t.lords = new Set(t.R.filter(r => r.trade === data.LETTING.trade).map(r => r.id));
  if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); if (laws.length) t.enact(laws); t.run(weeks); return t;
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, r1 = x => Math.round(x * 10) / 10;
export function measure(t) {
  const w = t.weeks.slice(WARM), S = f => r1(w.reduce((a, x) => a + (f(x) || 0), 0)), d0 = WARM * 7, ev = t.ev.filter(e => e.day >= d0), lets = ev.filter(e => e.k === 'let'), n = k => S(x => x.n[k]);
  const out = t.log.filter(e => e.kind === 'evicted'); const put = out.reduce((a, e) => a + e.folk.length, 0);
  const L = [...t.lords].map(i => t.R[i]), H = t.H, last = w.at(-1);
  return { hash: t.hash(), over: t.over, rentPaid: S(x => x.rent), price: r1(mean(lets.map(e => e.price))), lets: lets.length, asBoard: lets.filter(e => e.as !== 'lodging').length, inKind: lets.filter(e => e.verb === 'swap').length, quiet: lets.filter(e => e.covert).length, free: ev.filter(e => e.k === 'free').length, cleared: ev.filter(e => e.k === 'cleared').length,
    putOut: put, vacate: n('vacate:lodging'), rough: S(x => x.rough), empty: last.empty, shut: H.filter(x => x.shut && !x.folk.length).length, orphan: H.filter(x => x.owner === -1).length, arrears: last.arrears, moves: n('rehouse'), register: n('register'), permit: n('permit'), hide: n('hide') + n('lend'), report: n('report'), falseReport: n('falseReport'),
    household: r1(mean(H.filter(x => x.folk.length).map(x => x.folk.length))), biggest: Math.max(...H.map(x => x.folk.length)), alone: H.filter(x => x.folk.length === 1).length, hill: t.R.filter(r => r.home === 2).length, tax: S(x => x.tax), paidOut: S(x => x.paid), fines: S(x => x.fines), lordMoney: r1(mean(L.map(r => r.money))), lordsLeft: L.filter(r => r.trade === 'landlord').length, lordsHired: L.filter(r => r.job >= 0).length, others: r1(mean(t.R.filter(r => !t.lords.has(r.id)).map(r => r.money))),
    hungry: n('hungry'), treasury: r1(last.treasury), trust: r1(last.trust), caught: S(x => Object.entries(x.n).reduce((a, [k, v]) => a + (k.startsWith('caught') ? v : 0), 0)), schemes: [...t.schemes.values()].map(s => `${s.act}${s.good ? ':' + s.good : ''} (${1 + s.followers.length})`) };
}
