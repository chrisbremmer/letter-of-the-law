// Watches a town without touching any outcome (check.mjs compares hashes).
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs';
export const WARM = 2;
export function watch(t) {
  const x = t.x = { on: 0, rent: 0, visits: 0, ev: {}, borrowed: [], deeds: [], fined: {}, poorPaid: 0, jailRent: 0 }, f = { rentDay: t.rentDay, evict: t.evict, punish: t.punish, stepSlot: t.stepSlot };
  let real = t.H.map(h => h.owner);
  t.rentDay = function (h) { const o = h.owner, m = this.R[o].money, s = this.sum.rent, r = f.rentDay.call(this, h); if (x.on) { x.visits++; const got = this.sum.rent - s; x.rent += got; if (got > 0 && this.R[o].jail > 0) x.jailRent++; if (this.loans && real[h.id] !== o) x.borrowed.push({ day: this.day, slot: this.slot, house: h.id, real: real[h.id], got: Math.round(got), to: o }); } return r; };
  t.evict = function (h, l, why) { if (x.on) x.ev[why] = (x.ev[why] || 0) + h.folk.length; return f.evict.call(this, h, l, why); };
  t.punish = function (r, p, g, a, verb) { const m = p.money, o = f.punish.call(this, r, p, g, a, verb); if (x.on) { const k = verb + ':' + (r.id < 0 ? 'stranger' : r.house < 0 ? 'homeless' : r.lets > 1 ? 'owner of many' : r.lets ? 'owner of one' : 'tenant'), c = x.fined[k] ||= [0, 0]; c[0]++; c[1] += m - p.money; } return o; };
  t.stepSlot = function () { f.stepSlot.call(this); if (!this.loans) { const now = this.H.map(h => h.owner); now.forEach((o, i) => { if (o !== real[i] && x.on) x.deeds.push({ day: this.day, slot: this.slot, house: i, from: real[i], to: o }); }); real = now; } };
  return t;
}
export function town({ seed, laws = [], weeks = 6, crisis, without = [], eyes = true, then }) {
  let t = makeTown(data, { seed, standing, without }); if (eyes) t = watch(t); t.run(WARM); if (eyes) t.x.on = 1; if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws);
  if (then) { t.run(then.after); t.enact(then.laws); t.run(weeks - then.after); } else t.run(weeks); return t;
}
const r1 = v => Math.round(v * 10) / 10;
export function read(t) {
  const w = t.weeks.slice(WARM), W = w.length, av = f => r1(w.reduce((s, y) => s + f(y), 0) / W), n = k => av(y => y.n[k] || 0), z = w.at(-1), sizes = {}, o = {};
  for (const h of t.H) if (h.folk.length) sizes[h.folk.length] = (sizes[h.folk.length] || 0) + 1;
  for (const k of ['rent', 'rents', 'arrears', 'empty', 'rough', 'tax', 'paid', 'fines', 'poor', 'jailed']) o[k] = av(y => y[k]);
  for (const k of ['let', 'vacate', 'evict', 'relabel', 'covert', 'swap', 'lend', 'shelter']) o[k] = n(k + ':lodging');
  for (const k of ['rehouse', 'register', 'permit', 'hungry', 'rough', 'caught']) o['n.' + k] = n(k); for (const [k] of [['hide'], ['quit']]) o[k] = n(k);
  const many = t.R.filter(r => r.lets > 1); Object.assign(o, { trust: z.trust, treasury: Math.round(z.treasury), over: t.over, lords: t.R.filter(r => r.trade === 'landlord').length, manyMoney: Math.round(many.reduce((s, r) => s + r.money, 0) / Math.max(1, many.length)), tenantMoney: Math.round(t.R.filter(r => !r.lets).reduce((s, r) => s + r.money, 0) / t.R.filter(r => !r.lets).length),
    sizes, homes: t.H.filter(h => h.folk.length).length, neg: Math.round(Math.min(...t.R.map(r => r.money))), ev: t.x.ev, fined: Object.fromEntries(Object.entries(t.x.fined).map(([k, [a, b]]) => [k, a + '/' + Math.round(b)])), borrowed: t.x.borrowed.length, deeds: t.x.deeds.length, jailRent: t.x.jailRent });
  o.schemes = [...t.schemes.values()].map(s => `${s.act}${s.good ? ':' + s.good : ''} ${s.followers.length + 1}`); const why = {};
  for (const e of t.log) if (e.laws?.length && ['cause', 'discover', 'copy'].includes(e.kind)) { const k = `${e.act}${e.good ? ':' + e.good : ''}${e.did?.act && e.did.act !== e.act ? '>' + e.did.act : ''} <${e.laws.map(l => l.instead.act).join('+')}`; why[k] = (why[k] || 0) + 1; } o.why = why; return o;
}
