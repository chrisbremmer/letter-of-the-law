// node lab/economy/term.mjs [seeds=6] [first seed=101] [weeks=10]   a whole term, a crisis a week: nobody writes a law, or a plain one-law-per-crisis magistrate does
import crises from './crises.mjs'; import data from './data.mjs'; import standing from './standing.mjs'; import { makeTown } from './engine.mjs'; import { REMEDY } from './crisis-check.mjs'; import { L } from './cases.mjs';
// Somebody who counts the cost: short bounties, both kinds of rent, the whole night, and a small wealth tax to pay for it.
const law = L.law, CAREFUL = {
  rats: [{ ...L.bounty('rat', 1)[0], weeks: 1 }], bread: [law('r', 'tax', ['hold'], { good: ['coin'], percent: 6, over: 120 })], rents: [law('r', 'cap', ['let', 'swap'], { good: ['lodging', 'board'], amount: 28, fine: 120 })],
  noise: [law('r', 'ban', ['operate'], { noise: 2, when: { from: 22, to: 10 }, fine: 200 })], smuggling: [law('r', 'ban', ['sell', 'swap'], { good: ['gin'], fine: 40 })], geese: [{ ...L.bounty('goose', 12)[0], weeks: 1 }], hoarding: null,
  unpaid: REMEDY.unpaid.map(l => ({ ...l, weeks: 9 })), sailors: REMEDY.sailors, blaze: REMEDY.blaze };
export function term(seed, weeks, plan) {
  const t = makeTown(data, { seed, standing }); t.run(1); const order = crises.slice(), laws = []; let x = seed * 48271 % 2147483647; for (let i = order.length - 1; i > 0; i--) { x = x * 48271 % 2147483647; const j = x % (i + 1), c = order[i]; order[i] = order[j]; order[j] = c; }
  for (let w = 0; w < weeks && !t.over; w++) { const c = order[w % order.length]; t.startCrisis(c); const l = plan(c, t, w); if (l) laws.push(...l.map(x => ({ weeks: 4, ...x, id: c.id }))); t.enact(laws.filter(x => t.day < 7 + 7 * order.findIndex(o => o.id === x.id) + 7 * x.weeks)); t.run(1); }
  return { t, order }; }
if (process.argv[1]?.endsWith('term.mjs')) {
  const [seeds, from, weeks] = [Number(process.argv[2]) || 6, Number(process.argv[3]) || 101, Number(process.argv[4]) || 10];
  for (const [name, plan] of [['no laws at all', () => null], ['one plain law per crisis, for four weeks', c => REMEDY[c.id]], ['one careful law per crisis', c => CAREFUL[c.id]]]) { console.log(name); for (let s = from; s < from + seeds; s++) { const { t, order } = term(s, weeks, plan), w = t.weeks.slice(1), last = w.at(-1); console.log(' ', s, 'trust', w.map(x => Math.round(x.trust)).join(' '), '| treasury', w.map(x => Math.round(x.treasury)).join(' '), '| hungry', w.map(x => x.n.hungry || 0).join(' '), '| on side', last.content, '|', t.over || 'survived', t.over ? 'week ' + w.length : '', '|', order.slice(0, weeks).map(c => c.id).join(' ')); } }
}
