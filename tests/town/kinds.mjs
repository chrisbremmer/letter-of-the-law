// node tools/heavy.mjs node tests/town/kinds.mjs [kind]   Which records does a town really write, and how often? A dozen laws and problems, two
// weeks each, on one quiet town. Ends with the kinds nobody wrote, apart from those that term.js, the clerk and playback write. [kind]: show three.
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { createRecords, FIELDS } from '../../game/sim/records.js';
const law = (effect, verb, { good, noise, ...o } = {}) => ({ id: 'L1', statute: 'L1', effect, on: { verb, ...(good && { good }), ...(noise && { noise }) }, ...o }), show = process.argv[2];
const BOOKS = {
  nothing: [], 'rat bounty': [law('subsidy', ['surrender'], { good: ['rat'], amount: 4 })], 'bread cap': [law('cap', ['sell', 'swap'], { good: ['bread'], amount: 3, fine: 60 })],
  'must keep a cat': [law('require', ['hold'], { good: ['cat'], limit: 1, fine: 25 })], 'no noise': [law('ban', ['operate'], { noise: 1, when: { from: 20, to: 24 }, fine: 60 })],
  'drink licence': [law('license', ['sell'], { good: ['ale', 'cordial', 'gin'], amount: 40, limit: 1, fine: 80 })], 'gin duty': [law('tax', ['import'], { good: ['gin'], amount: 4, fine: 60 })],
  'crew tax': [law('tax', ['employ'], { amount: 30, over: 4, fine: 60 })], informers: [law('subsidy', ['report'], { amount: 12 }), { ...law('ban', ['sell'], { good: ['ale'], fine: 40 }), id: 'L2', statute: 'L2' }],
  'fishers paid': [law('subsidy', ['reside'], { amount: 12, who: { trade: ['fisher'] } })], 'noise fee': [law('tax', ['operate'], { amount: 15, place: 'market', fine: 60 })], 'rent cap': [law('cap', ['let', 'swap'], { good: ['lodging', 'board'], amount: 2, fine: 90 })],
  'grain ban': [law('ban', ['import'], { good: ['grain'], fine: 90 })], theft: [law('subsidy', ['steal'], { amount: 9 })] };
const CRISES = { nothing: { id: 'fire', weeks: 2, dials: { dry: 3 } }, 'no noise': { id: 'sailors', weeks: 2, dials: { crowd: 40, purse: 40, revel: 0.6 } }, 'grain ban': { id: 'fear', weeks: 2, dials: { fear: 0.8, luck: { oven: 0.4 } } } };
const quiet = makeTown({ seed: 3 }).run(1), total = {}, where = {}, cpu = process.cpuUsage().user; let events = 0, weeks = 0;
for (const [name, laws] of Object.entries(BOOKS)) {
  const t = forkTown(quiet); t.rec = createRecords(t, { base: 7, strict: true }); if (CRISES[name]) t.startCrisis(CRISES[name]); t.enact(laws); t.run(1); t.enact([], laws.map((l) => ({ law: l.statute, change: 'repeal', laws }))); t.run(1);
  for (const w of [1, 2]) {
    const x = t.rec.week(w); events += x.events.length; weeks++;
    for (const e of x.events) { total[e.k] = (total[e.k] ?? 0) + 1; where[e.k] ??= name; if (e.k === show && total[show] <= 3) console.log(name, JSON.stringify(e)); }
    for (const [k, c] of Object.entries(x.tables)) { total[k] = (total[k] ?? 0) + c.n; where[k] ??= name; } } }
console.log(Object.keys(FIELDS).filter((k) => total[k]).map((k) => `${k} ${total[k]} (${where[k]})`).join(', '));
const others = new Set('LAW DRAFT PETITION LOAN END BOAT RERUN VISIT SLEEP PATROL ITEM'.split(' ')), silent = Object.keys(FIELDS).filter((k) => !total[k] && !others.has(k));
console.log(`${Math.round(events / weeks)} events a week, ${Math.round((process.cpuUsage().user - cpu) / 1000 / weeks)} ms of CPU a week`); console.log(silent.length ? 'NEVER WRITTEN: ' + silent.join(' ') : 'every kind the town owes was written');
