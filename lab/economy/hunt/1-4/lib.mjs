import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs';
export const WARM = 2;
/** Watch only: records who works when and who is fined for what. Never changes an outcome (check.mjs compares hashes). */
export function watch(t) {
  const x = t.x = { slots: new Float64Array(12), hr: new Float64Array(7), byDay: {}, paid: 0, shifts: 0, fined: {}, make: {}, max: 0, owe: 0 };
  const c = t.commit, p = t.punish;
  t.commit = function (verb, r, g, label, qty, price, ...rest) {
    if (x.on && verb === 'work') { x.shifts++; x.paid += price; x.slots[this.slot]++; x.hr[this.day % 7]++; const k = r.id + '|' + this.day; x.max = Math.max(x.max, x.byDay[k] = (x.byDay[k] || 0) + 1); }
    if (x.on && verb === 'make' && r.firm >= 0) { const k = this.names[g]; x.make[k] = (x.make[k] || 0) + qty; }
    return c.call(this, verb, r, g, label, qty, price, ...rest); };
  t.punish = function (r, q, g, fine, verb) { const m = q.money, o = p.call(this, r, q, g, fine, verb); if (x.on) { const k = verb + ':' + (q.firm >= 0 ? 'owner' : 'worker'), f = x.fined[k] ||= [0, 0]; f[0]++; f[1] += m - q.money; } return o; };
  return t;
}
export function go({ seed, laws = [], weeks = 6, then, without = [] }) {
  const t = watch(makeTown(data, { seed, standing, without })); t.run(WARM); t.x.on = 1; t.enact(laws); if (then) { t.run(then.after); t.enact(then.laws); t.run(weeks - then.after); } else t.run(weeks); return t;
}
const r1 = v => Math.round(v * 10) / 10;
export function read(t) {
  const w = t.weeks.slice(WARM), W = w.length, L = w.slice(-3), av = f => r1(w.reduce((s, y) => s + f(y), 0) / W), late = f => r1(L.reduce((s, y) => s + f(y), 0) / L.length), n = k => y => y.n[k] || 0;
  const makes = Object.fromEntries(Object.entries(t.x.make).map(([k, v]) => [k, Math.round(v / W)])), like = re => av(y => Object.entries(y.n).reduce((s, [k, v]) => s + (re.test(k) ? v : 0), 0)), why = {};
  for (const e of t.log) if (e.laws?.length && ['cause', 'discover', 'copy'].includes(e.kind)) { const k = e.act + (e.good ? ':' + e.good : '') + (e.did?.act && e.did.act !== e.act ? '>' + e.did.act : '') + ' <' + e.laws.map(l => l.instead.act).join('+'); why[k] = (why[k] || 0) + 1; }
  return { jobs: late(y => y.jobs), working: late(y => y.working), wagePaid: Math.round(100 * t.x.paid / Math.max(1, t.x.shifts)) / 100, shifts: r1(t.x.shifts / W), hire: av(n('hire')), dismiss: av(n('dismiss')), hungry: av(n('hungry')), under: av(n('underpay')),
    treasury: L.at(-1).treasury, trust: L.at(-1).trust, bread: late(y => y.price.bread), firms: t.F.length, split: like(/^split/), front: like(/^front/), reg: like(/^register/), move: like(/^relocate/), shift: like(/^shift/), permit: like(/^permit/), beyond: late(y => Object.values(y.open).flat().filter(s => s.endsWith('@beyond')).length),
    paid: av(y => y.paid), tax: av(y => y.tax), rough: late(y => y.rough), max: t.x.max, slots: [...t.x.slots].map(v => Math.round(v / W)).join(' '), days: [...t.x.hr].map(v => Math.round(v / W)).join(' '), make: makes, fined: Object.fromEntries(Object.entries(t.x.fined).map(([k, [a, b]]) => [k, a + '/' + Math.round(b)])), over: t.over,
    schemes: [...t.schemes.values()].map(s => `${s.act}${s.good ? ':' + s.good : ''} ${s.followers.length + 1}`), why, neg: Math.round(Math.min(...t.R.map(r => r.money))) };
}
