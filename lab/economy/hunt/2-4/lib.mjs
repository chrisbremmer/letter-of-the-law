// Watches a town without touching it. Grew out of hunt/1-4/lib.mjs; adds a hiring ledger (who was taken on, let go and taken back).
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs';
export const WARM = 2;
export function watch(t) {
  const x = t.x = { slots: new Float64Array(12), wd: new Float64Array(7), day: {}, paid: 0, shifts: 0, fined: {}, crew: [], max: 0, byTrade: {}, op: new Float64Array(12) }, c = t.commit, p = t.punish, n = t.note, m = t.setCrew;
  t.setCrew = function (f, ...rest) { x.firm = f.id; return m.call(this, f, ...rest); };     // an owner may have two firms, so note whose books are open
  t.commit = function (verb, r, g, label, qty, price, ...rest) {
    if (x.on && verb === 'work' && !(rest[4] === 1)) { x.shifts++; x.paid += price; x.slots[this.slot]++; x.wd[this.day % 7]++; const k = r.id + '|' + this.day; x.max = Math.max(x.max, x.day[k] = (x.day[k] || 0) + 1); x.byTrade[r.trade] = (x.byTrade[r.trade] || 0) + 1; }
    if (x.on && verb === 'operate') x.op[this.slot]++;
    if (x.on && verb === 'hire') { const f = this.F[x.firm]; x.crew.push({ day: this.day, act: 'hire', who: f.staff.at(-1), firm: f.id, own: f.purse }); }
    return c.call(this, verb, r, g, label, qty, price, ...rest); };
  t.note = function (e) { if (x.on && e.kind === 'dismissed') x.crew.push({ day: this.day, act: 'dismiss', who: e.who, firm: e.firmId, own: e.other }); return n.call(this, e); };
  t.punish = function (r, q, g, a, verb) { const m = q.money, o = p.call(this, r, q, g, a, verb); if (x.on) { const f = x.fined[verb + (q.firm >= 0 ? ':owner' : ':worker')] ||= [0, 0]; f[0]++; f[1] += m - q.money; } return o; };
  return t;
}
export function go({ seed, laws = [], weeks = 6, then, without = [], warm = WARM }) {
  const t = watch(makeTown(data, { seed, standing, without })); t.run(warm); t.x.on = 1; t.enact(laws); if (then) { t.run(then.after); t.enact(then.laws); t.run(weeks - then.after); } else t.run(weeks); return t;
}
const r1 = v => Math.round(v * 10) / 10;
export function read(t) {
  const w = t.weeks.slice(WARM), W = w.length, L = w.slice(-3), av = f => r1(w.reduce((s, y) => s + f(y), 0) / W), late = f => r1(L.reduce((s, y) => s + f(y), 0) / L.length), n = k => y => y.n[k] || 0, like = re => av(y => Object.entries(y.n).reduce((s, [k, v]) => s + (re.test(k) ? v : 0), 0)), why = {};
  for (const e of t.log) if (e.laws?.length && ['cause', 'discover', 'copy'].includes(e.kind)) { const k = e.act + (e.good ? ':' + e.good : '') + (e.did?.act && e.did.act !== e.act ? '>' + e.did.act : '') + ' <' + e.laws.map(l => l.instead.act).join('+'); why[k] = (why[k] || 0) + 1; }
  let back = 0; const last = new Map(); for (const e of t.x.crew) { const k = e.who + '|' + e.firm; if (e.act === 'dismiss') last.set(k, e.day); else if (last.has(k) && e.day - last.get(k) <= 7) back++; }   // taken back by the same firm within a week
  return { jobs: late(y => y.jobs), work: late(y => y.working), minwork: Math.min(...w.map(y => y.working)), wage: r1(10 * t.x.paid / Math.max(1, t.x.shifts)) / 10, shifts: r1(t.x.shifts / W), hire: av(n('hire')), sack: av(n('dismiss')), back: r1(back / W), hungry: av(n('hungry')), bread: late(y => y.price.bread), tres: L.at(-1).treasury, trust: L.at(-1).trust,
    firms: t.F.length, split: like(/^split/), front: like(/^front/), reg: like(/^register/), quit: like(/^quit/), move: like(/^relocate/), shift: like(/^shift/), out: late(y => Object.values(y.open).flat().filter(s => s.endsWith('@beyond')).length), permit: like(/^permit/), under: av(n('underpay')), ruin: like(/^ruin/), evict: like(/^evict/), paid: av(y => y.paid), tax: av(y => y.tax), fines: av(y => y.fines), jail: av(n('jail')),
    max: t.x.max, slots: [...t.x.slots].map(v => Math.round(v / W)).join(' '), op: [...t.x.op].map(v => Math.round(v / W)).join(' '), days: [...t.x.wd].map(v => Math.round(v / W)).join(' '), trades: Object.fromEntries(Object.entries(t.x.byTrade).map(([k, v]) => [k, Math.round(v / W)])), fined: Object.fromEntries(Object.entries(t.x.fined).map(([k, [a, b]]) => [k, a + '/' + Math.round(b)])), over: t.over, neg: Math.round(Math.min(...t.R.map(r => r.money))),
    nan: t.R.some(r => !Number.isFinite(r.money) || r.stock.some(s => !(s >= 0))) || !Number.isFinite(t.treasury), schemes: [...t.schemes.values()].map(s => `${s.act}${s.good ? ':' + s.good : ''} ${s.followers.length + 1}`), why };
}
