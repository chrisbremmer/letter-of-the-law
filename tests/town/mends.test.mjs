// More faults from lab/economy/hunt/ROUND2.md that must not come back, and laws whose effect the story relies on. faults.test.mjs has the rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';
import { CAST } from '../../game/data/roster.js';

const law = (id, effect, verb, { good, ...o } = {}) => ({ id, statute: id, effect, on: { verb, ...(good && { good }) }, ...o }), calm = makeTown({ seed: 1 }).run(1);
function under(laws, weeks) { const t = forkTown(calm); t.rec = createRecords(t, { base: 7, strict: true }); t.enact(laws); t.run(weeks); return { t, log: createLog(Array.from({ length: weeks }, (_, i) => t.rec.week(i + 1))) }; }
const count = (log, k, where = {}) => log.ask({ k, where, get: 'count' }), has = (t, g) => t.R.map((r) => r.stock[t.names.indexOf(g)]);

test('where a bounty needs a licence, people without one do not fill their homes with rats', () => {
  const { t } = under([law('L0', 'subsidy', ['surrender'], { good: ['rat'], amount: 3 }), law('L1', 'license', ['surrender'], { good: ['rat'], amount: 30, fine: 20 })], 4);
  assert.ok(has(t, 'rat').filter((n) => n > 0).length < 90); assert.ok(has(t, 'rat').reduce((a, b) => a + b) < 1000);
});
test('for enough money people part with their last goose, except Lettice', () => {
  const { t } = under([law('L0', 'subsidy', ['surrender'], { good: ['goose'], amount: 20 })], 2), geese = has(t, 'goose'); assert.ok(geese.filter((n) => n === 1).length < 10); assert.ok(geese[CAST.LETTICE] >= 12);
});
test('landlords buy the letting licence before they empty their homes', () => {
  const { log } = under([law('L0', 'license', ['let'], { amount: 50, fine: 60 })], 3); assert.ok(count(log, 'LICENCE') >= 4); assert.ok(count(log, 'MOVE', { to: -1 }) < 10);
});
test('when the rent man must come at another hour, the days between are still owed', () => {
  const { t } = under([law('L0', 'ban', ['let'], { fine: 5, when: { from: 6, to: 18 } })], 3), [before, , after] = t.weeks.map((w) => w.rent); assert.ok(after > before * 1.05, `${before} a week, then ${after}`);
});
test('nobody deals from inside the lock-up', () => {
  const t = forkTown(calm); t.rec = createRecords(t, { base: 7, strict: true }); const r = t.R[CAST.DORCAS]; r.jail = 30; t.enact([law('L0', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 60 })]); t.run(2); const log = createLog([t.rec.week(1), t.rec.week(2)]);
  assert.equal(count(log, 'RENT', { landlord: r.id }), 0); assert.equal(count(log, 'LEND', { from: r.id }) + count(log, 'LEND', { to: r.id }), 0); r.jail = 0; t.run(1); assert.ok(createLog([t.rec.week(3)]).ask({ k: 'RENT', where: { landlord: r.id }, get: 'count' }) > 0, 'she collects when she is out');
});
test('a reason never claims a loss as a gain, and always says what they would have done', () => {
  for (const laws of [[law('L0', 'cap', ['sell'], { good: ['bread', 'cake'], amount: 2 })], [law('L0', 'ban', ['export'], { good: ['cloth'], fine: 40 })], [law('L0', 'cap', ['let', 'swap'], { good: ['lodging', 'board'], amount: 1, fine: 60 })]])
    for (const e of under(laws, 2).log.list('WHY')) { assert.ok(e.gain > -0.5, `${e.act}, not ${e.instead}: ${e.gain}`); assert.ok(e.instead && e.law === 'L0' && ['block', 'day', 'week', 'unit', 'once'].includes(e.per)); }
});
