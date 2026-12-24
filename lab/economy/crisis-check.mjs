// node lab/economy/crisis-check.mjs [seeds=4] [first seed=101]   does each crisis hurt, and does a sensible law help or cause new trouble?
import crises from './crises.mjs'; import { play, WARM } from './run.mjs'; import { L } from './cases.mjs';
const law = L.law, pub = ['ale', 'cordial', 'gin'];
export const REMEDY = {
  rats: L.bounty('rat', 1), bread: [law('r', 'subsidy', ['import'], { good: ['grain'], amount: 2 })], rents: [law('r', 'cap', ['let'], { good: ['lodging', 'board'], amount: 24, fine: 80 })],
  noise: L.curfew(300), smuggling: [law('r', 'subsidy', ['report'], { amount: 4 })], geese: L.bounty('goose', 12), hoarding: [law('r', 'ration', ['buy'], { good: ['bread', 'cake', 'fish'], limit: 2, period: 'day' })],
  unpaid: [law('r', 'floor', ['work'], { amount: 2.8, fine: 60 })], sailors: [law('r', 'ban', ['buy'], { good: pub, who: { trade: ['sailor'] }, fine: 20 })], blaze: [law('r', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 25 })],
};
const pathOf = k => w => (k.startsWith('n.') ? w.n[k.slice(2)] : k.split('.').reduce((o, x) => o?.[x], w)) ?? w.n[k] ?? Object.entries(w.n).filter(([q]) => q.startsWith(k.replace(/^n\./, '') + ':')).reduce((s, [, v]) => s + v, 0);
if (process.argv[1]?.endsWith('crisis-check.mjs')) {
  const seeds = Number(process.argv[2]) || 4, from = Number(process.argv[3]) || 101, S = Array.from({ length: seeds }, (_, i) => i + from), f = x => Math.round(x * 10) / 10, weeks = 4;
  const avg = (runs, get) => f(runs.reduce((s, t) => s + t.weeks.slice(WARM, WARM + 3).reduce((a, w) => a + get(w), 0) / 3, 0) / runs.length), end = (runs, k) => f(runs.reduce((s, t) => s + t.weeks.at(-1)[k], 0) / runs.length);
  const calm = S.map(seed => play({ seed, weeks })); console.log('| Crisis | Measure | Calm | Do nothing | With one law | Trust after 4 weeks: calm, nothing, law | Treasury |\n|---|---|---|---|---|---|---|');
  for (const c of crises) { const a = S.map(seed => play({ seed, weeks, crisis: c.id })), b = S.map(seed => play({ seed, weeks, crisis: c.id, laws: REMEDY[c.id] })); c.watch.forEach((k, i) => console.log(`| ${i ? '' : c.title} | ${k} | ${avg(calm, pathOf(k))} | ${avg(a, pathOf(k))} | ${avg(b, pathOf(k))} | ${i ? '' : [calm, a, b].map(r => end(r, 'trust')).join(', ')} | ${i ? '' : [calm, a, b].map(r => Math.round(end(r, 'treasury'))).join(', ')} |`)); }
}
