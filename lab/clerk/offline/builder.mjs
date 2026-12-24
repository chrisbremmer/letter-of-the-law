// The sentence-builder's other half: a law as a row of slots, always a valid law, whatever is put in one.
// slots(rule)            the slots to show, in the order they are spoken
// setSlot(rule, k, v)    the law after a tap: { rule, moved } where moved names the slots that had to follow
// tray(rule, k, have)    every value that may be put in slot k and that the engine can run
import { needs, objs, validateRule } from '../rules.mjs';
import { ACT, OBJ, PLACE, STATE, WHO } from '../words.mjs';
const J = JSON.stringify, copy = structuredClone;
export const SLOTS = ['who', 'is', 'do', 'act', 'obj', 'to', 'at', 'when', 'amt', 'pen', 'weeks', 'unless'];
const c = (n, x) => ({ n, unit: 'coin', ...x }), it = (n, x) => ({ n, unit: 'item', ...x }), pct = (n, of) => ({ n, unit: 'pct', ...(of && { of }) });
/** Amounts worth offering, plainest first. The first that suits the law is what a slot falls back on. */
export const AMOUNTS = [c(2), it(1), pct(10), c(1), it(2, { per: 'day' }), it(1, { per: 'day' }), c(1, { per: 'week' }), c(3, { per: 'week' }), { n: 8, unit: 'hour', per: 'day' }, { n: 7, unit: 'day' }, { n: 4, unit: 'person' }, { n: 1, unit: 'time', per: 'week' }, { n: 1, unit: 'time', per: 'year' }, pct(50), pct(100, 'now'), pct(110, 'now'), pct(50, 'now'), pct(100, 'usual'), pct(110, 'last'), pct(100, 'cost'), it(2), it(5), c(3), c(4), c(5), c(10), it(1, { each: 'household' }), it(3, { per: 'week' }), it(30, { per: 'day' }), { n: 1, unit: 'day' }, { n: 28, unit: 'day' }];
export const HOURS = [[6, 12], [12, 18], [18, 22], [20, 6], [22, 6]].map(hours => ({ hours })), WHEN = [...HOURS, ...['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => ({ days: [d] })), { season: 'winter' }, { weather: 'storm' }];
export const PENS = [2, 6, 12, 20].map(n => ({ kind: 'fine', n })).concat([{ kind: 'warn' }, { kind: 'shame' }, { kind: 'labour' }, { kind: 'seize' }, { kind: 'jail', n: 1 }, { kind: 'banish' }]);
const DOS = ['ban', 'require', 'cap', 'floor', 'tax', 'subsidise', 'bounty', 'license', 'ration'], THINGS = ['bread', 'fish', 'ale', 'grain', 'goose', 'house', 'street', 'goods'];
const VAL = { who: () => [undefined, ...Object.keys(WHO).map(w => [w])], is: () => [undefined, ...Object.keys(STATE).map(s => [s])], do: () => DOS, act: () => Object.keys(ACT).filter(a => a !== 'custom'), obj: () => [undefined, ...Object.keys(OBJ)], to: () => [undefined, ...Object.keys(WHO).map(w => [w])], at: () => [undefined, ...Object.keys(PLACE).map(p => [p])], when: () => [undefined, ...WHEN], amt: () => [undefined, ...AMOUNTS], pen: () => PENS, weeks: () => [undefined, 1, 2, 4, 12], unless: () => [undefined] };
const put = (r, k, v) => { const q = copy(r); if (v === undefined) delete q[k]; else q[k] = copy(v); return q; }, ok = r => { try { return !validateRule(r).length; } catch { return false; } };
const FINED = new Set(['ban', 'require', 'cap', 'floor', 'ration', 'schedule', 'license']);
/** Put a value in a slot. If the law no longer makes sense the other slots move, as few as will do. Null only when nothing would. */
export function setSlot(rule, k, v, tries = 3000) {
  let r = put(rule, k, v); if (k === 'act' && v !== 'custom') delete r.words; if (k === 'do') { if (!FINED.has(v)) { delete r.pen; delete r.reward; } else r.pen ??= { kind: 'fine', n: 6 }; if (r.do === 'ration') delete r.act; else if (!r.act) r.act = 'buy'; }
  if ((r.who?.includes('neighbour') || r.to?.includes('neighbour')) && !r.after) r.after = { ev: 'fire' }; if (ok(r)) return done(r); const a = ACT[r.act], os = k === 'obj' ? [r.obj] : [r.obj, undefined, ...(a?.takes ?? []), ...THINGS], am = k === 'amt' ? [r.amt] : [r.amt, undefined, ...AMOUNTS], acts = k === 'act' || k === 'do' && r.act ? [r.act] : [r.act, ...objs(r).length ? ['sell', 'own', 'clean', 'repair', 'light', 'release', 'dump', 'moor'] : ['work', 'noise']];
  const trim = [[], ['to'], ['that'], ['about'], ['for'], ['unless'], ['if'], ['who'], ['to', 'that', 'about', 'for', 'reward'], ['to', 'that', 'about', 'for', 'reward', 'unless', 'if', 'after', 'is', 'at', 'when', 'who']].filter(l => !l.includes(k) || !l.length);
  for (const t of trim) for (const act of acts) for (const o of os) for (const m of am) { if (tries-- <= 0) return null; let q = r; if (act !== r.act) q = put(q, 'act', act); if (o !== r.obj) q = put(q, 'obj', o); if (m !== r.amt) q = put(q, 'amt', m); for (const x of t) if (x in q) q = put(q, x, undefined); if (ok(q)) return done(q); }
  if (k === 'amt' || k === 'obj') for (const d of DOS) { const q = put(r, 'do', d); if (ok(q)) return done(q); } return null;
  function done(q) { return { rule: q, moved: [...new Set([...Object.keys(q), ...Object.keys(rule)])].filter(x => x !== k && J(q[x]) !== J(rule[x])) }; }
}
export const runs = (r, have) => !have || needs(r).every(f => have.has(f));
/** Values for a slot. By default only those that leave the rest of the law alone. */
export function tray(rule, k, have = null, loose = false) { return (VAL[k]?.() ?? []).filter(v => { if (J(v) === J(rule[k])) return true; const s = setSlot(rule, k, v); return s && (loose || !s.moved.length) && runs(s.rule, have); }); }
/** Slots a player sees. An empty one is shown only if it could be filled. */
export const slots = rule => SLOTS.filter(k => k in rule || !['is', 'to', 'unless'].includes(k)).filter(k => k !== 'obj' || rule.obj !== undefined || ACT[rule.act]?.goods !== '-').filter(k => k !== 'pen' || FINED.has(rule.do));
