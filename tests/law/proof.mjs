// Weeks in the real engine for the tests of features: the same quiet town with a law and without it, and what everybody did meanwhile.
import { fromShort } from '../../game/clerk/rules.js';
import { factsOf, translateAll } from '../../game/sim/translate.js';
import { forkTown, makeTown } from '../../game/sim/engine.js';
import { createLog, createRecords } from '../../game/sim/records.js';
import { H } from '../../game/sim/features.js';

export const SEEDS = [1, 2, 3, 4], calm = new Map();
/** A town after one quiet week. Never run this one: fork it. */
export const quiet = (seed) => { if (!calm.has(seed)) calm.set(seed, makeTown({ seed }).run(1)); return calm.get(seed); };
export const lawsOf = (short, id = 'L1', town = quiet(1)) => translateAll(fromShort(short), { id, facts: factsOf(town) });
/**
 * short: rules in shorthand, or engine laws. count(e): how much of the act this event is; e is { t, r, verb, good, qty, slot, place, label, price, covert }.
 * Returns { t, log, n: sum of count, ms: CPU a week, x: the translation }.
 */
export function live(seed, short, { days = 14, count = () => 0, told = false, laws = null, town = quiet(seed) } = {}) {
  const t = forkTown(town), x = laws ? { laws } : short ? lawsOf(short, 'L1', town) : { laws: [] }; let n = 0; const had = H.did;
  if (told) t.rec = createRecords(t, { base: town.day, strict: true });
  H.did = (T, r, verb, g, qty, c) => { if (had !== null) had(T, r, verb, g, qty, c); if (T === t) n += +count({ t, r, verb, good: t.names[g], qty, ...c, label: t.names[c.label] }); };
  const cpu = process.cpuUsage(); try { t.enact(x.laws); t.run(days / 7); } finally { H.did = had; }
  const u = process.cpuUsage(cpu), log = told ? createLog(Array.from({ length: Math.ceil(days / 7) }, (_, w) => t.rec.week(w + 1))) : null;
  return { t, log, n, x, ms: (u.user + u.system) / 1000 / (days / 7) };
}
/** One quiet run for each town, however many laws are held against it. acts: { name: count(e) }. Returns { name: total }. */
const lawless = new Map();
export function without(town, days, acts) {
  const key = `${town.hash()} ${days}`; let log = lawless.get(key);
  if (log === undefined) { log = []; const t = live(0, null, { town, days, count: (e) => { log.push({ ...e, t: null }); return 0; } }).t; lawless.set(key, log); log.town = t; }
  return Object.fromEntries(Object.entries(acts).map(([k, f]) => [k, log.reduce((s, e) => s + +f({ ...e, t: log.town }), 0)]));
}
/** Proofs 1 and 2 for one law: on how many towns does the act move by a tenth, and in how many is the law named as a reason? */
export function moves(short, count, { towns = SEEDS.map(quiet), days = 7, less = null } = {}) {
  const rows = towns.map((town) => { const a = without(town, days, { n: count }).n, b = live(0, short, { town, days, count, told: true }), why = b.log.list('WHY', { law: 'L1' }), acts = {};
    for (const e of why) { const k = `${e.act}:${e.good ?? ''}`; acts[k] = (acts[k] ?? 0) + 1; }
    return { without: a, with: b.n, why: why.length, acts, fines: b.log.ask({ k: 'FINE', where: { law: 'L1' }, get: 'count' }), ms: b.ms, x: b.x, trust: b.t.trust() }; });
  const moved = rows.filter((r) => Math.abs(r.with - r.without) >= 0.1 * Math.max(1, r.without) && (less === null || (r.with < r.without) === less)).length;
  return { rows, moved, named: rows.filter((r) => r.why > 0).length };
}
/** Three weeks of paying for rats, and a chest that bears it: somebody keeps rats in every street. */
const ratty = new Map();
export function breeders(seed) {
  if (!ratty.has(seed)) { const t = makeTown({ seed }); t.treasury = 6000; t.startCrisis({ id: 'rats', weeks: 9, loose: { rat: 200 }, dials: { room: { rat: 2 } } }); t.enact(lawsOf('bounty surrender rat amt=2c', 'L0').laws); ratty.set(seed, t.run(3)); }
  return ratty.get(seed);
}
/** A quiet town whose ovens begin to fail. */
export const scarce = (seed) => { const t = forkTown(quiet(seed)); t.startCrisis({ id: 'bread', weeks: 3, dials: { luck: { oven: 0.35 }, fear: 0.5 } }); return t; };
