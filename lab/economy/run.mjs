// Helpers for tests and experiments.   node lab/economy/run.mjs "case id" [seed] [weeks]   prints what happened and why
import data from './data.mjs'; import standing from './standing.mjs'; import crises from './crises.mjs'; import { makeTown } from './engine.mjs'; import { CASES, L } from './cases.mjs';
export const WARM = 2;
export function play({ seed = 1, laws = [], weeks = 6, without = [], then, crisis, world = data, n = 200, warm = WARM }) {
  const t = makeTown(world, { seed, n, standing, without }); t.run(warm); if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws);
  if (then) { t.run(then.after); t.enact(then.laws); t.run(weeks - then.after); } else t.run(weeks); return t;
}
/** A fixed busy scenario, so different JavaScript engines can be compared. */
export function scenario(seed = 7, n = 200, weeks = 3) {
  const t = makeTown(data, { seed, n, standing }); t.run(1); t.startCrisis(crises.find(c => c.id === 'smuggling'));
  t.enact([...L.bounty('rat', 3), L.law('cap', 'cap', ['sell', 'swap'], { good: ['bread', 'cake'], amount: 2 }), ...L.curfew(120), L.law('wealth', 'tax', ['hold'], { good: ['coin'], percent: 20, over: 80, weeks: 2 })]); return t.run(weeks).hash();
}
if (typeof process !== 'undefined' && process.argv[1]?.endsWith('economy/run.mjs') && process.argv[2]) {
  const c = CASES.find(c => c.id.includes(process.argv[2])), c0 = process.cpuUsage(), t = play({ ...c, seed: +process.argv[3] || 1, weeks: +process.argv[4] || 6 }), u = process.cpuUsage(c0), who = i => i === undefined ? '' : t.R[i].name, say = x => x ? Object.values(x).filter(v => v !== null && v !== undefined && v !== true).join(' ') + (x.covert ? ' quietly' : '') : '';
  console.log(t.weeks.map(c.m).join(' '), '|', c.unit, '| cpu/wk', Math.round((u.user + u.system) / 1000 / t.weeks.length)); for (const s of t.schemes.values()) { const by = {}; for (const f of s.followers) by[f.day] = (by[f.day] || 0) + 1; console.log('scheme', s.act, s.good, 'by', who(s.by), 'day', s.day, 'followers', s.followers.length, JSON.stringify(by)); }
  const k = {}; for (const e of t.log) k[e.kind] = (k[e.kind] || 0) + 1; console.log(k); for (const e of t.log.filter(e => ['discover', 'copy', 'cause'].includes(e.kind) && !['work', 'sleep', 'idle', 'buy'].includes(e.act)).slice(0, +process.argv[5] || 12)) console.log(`d${e.day} ${e.kind} ${who(e.who)} ${e.firm || ''}: ${e.did ? say(e.did) : e.act + ' ' + (e.good || '')} ${e.from !== undefined ? '(from ' + who(e.from) + ')' : ''} because of ${e.laws.map(l => `${l.law}, else ${say(l.instead)}, gain ${l.gain}`).join('; ')}`);
  console.log(t.weeks.map(w => [Math.round(w.treasury), Math.round(w.trust), w.n.hungry || 0, w.working, w.covert].join('/')).join('  '));
}
