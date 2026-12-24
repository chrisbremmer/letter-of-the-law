// Faults the second round of loophole hunters found in lab/economy (hunt/ROUND2.md), each with the law that showed it. One must not come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';

const law = (id, effect, verb, { good, ...o } = {}) => ({ id, statute: id, effect, on: { verb, ...(good && { good }) }, ...o });
const calm = makeTown({ seed: 2 }).run(1);
/** The same quiet town, some days under these laws, written down. */
function under(laws, days) {
  const t = forkTown(calm); t.rec = createRecords(t, { base: 7, strict: true }); t.enact(laws); t.run(days / 7);
  const log = createLog(Array.from({ length: Math.ceil(days / 7) }, (_, w) => t.rec.week(w + 1))); return { t, log };
}
const missed = (log) => log.ask({ k: 'SUPPER', where: { ate: 0 }, get: 'count' }), loaf = (t) => t.weeks.at(-1).price.bread;

test('a law on what landlords may keep does not starve the bakeries', () => {
  const a = under([], 14), b = under([law('L1', 'ban', ['hold'], { good: ['cat'], over: 1000, fine: 1, who: { trade: ['landlord'] } })], 14);
  assert.ok(loaf(b.t) < loaf(a.t) * 1.15, `a loaf costs ${loaf(b.t)}, ${loaf(a.t)} without the law`); assert.ok(missed(b.log) <= missed(a.log) + 10, `${missed(b.log)} missed suppers against ${missed(a.log)}`);
});
test('borrowed deeds go back to whoever lent them, and an owner who pays no rent is not said to let', () => {
  const owners = calm.H.map((x) => x.owner), { t, log } = under([law('L1', 'require', ['hold'], { good: ['lodging'], limit: 1, fine: 30 })], 14);
  assert.ok(log.ask({ k: 'LEND', where: {}, get: 'count' }) > 10); t.returnLoans(); assert.deepEqual(t.H.map((x) => x.owner), owners);
  const quiet = under([law('L1', 'ban', ['let', 'swap'], { good: ['lodging', 'board'], fine: 60, exempt: { trade: ['landlord'] } })], 14);
  for (const e of quiet.log.list('WHY', { act: ['covert', 'relabel', 'swap'], good: 'lodging' })) assert.ok(quiet.t.H.some((x) => x.owner === e.who && !x.folk.includes(e.who)), `${e.who} lets nothing`);
});
test('people look at the landing law before they buy off the ship for the inspector', () => {
  const { log } = under([law('L1', 'subsidy', ['surrender'], { good: ['rat'], amount: 3 }), law('L2', 'ban', ['import'], { good: ['rat'], fine: 400 }), law('L3', 'ban', ['hold'], { good: ['rat'], over: 5, fine: 40 })], 14);
  assert.ok(log.ask({ k: 'LANDING', where: { good: 'rat', declared: true }, get: 'count' }) < 5);
});
test('a night toll is paid, and a night reward drawn', () => {
  const night = { from: 20, to: 6 }, toll = under([law('L1', 'tax', ['roam'], { amount: 1, when: night })], 7), gift = under([law('L1', 'subsidy', ['roam'], { amount: 1, when: night })], 7);
  const paid = -toll.log.list('LEDGER', { law: 'L1' }).filter((e) => e.sum < 0).reduce((s, e) => s + e.sum, 0), fined = toll.log.ask({ k: 'FINE', where: { law: 'L1' }, get: 'count' });
  assert.ok(paid > 50, `${paid} collected`); assert.ok(fined < 5, `${fined} fined`); assert.ok(gift.log.ask({ k: 'CLAIM', where: { law: 'L1' }, get: 'count' }) > 50);
});
test('a law on being at a place is about that place, not about where people live', () => {
  const { log } = under([law('L1', 'ban', ['roam'], { place: 'quay', when: { from: 20, to: 6 }, fine: 200 })], 7); for (const e of log.list('OFFENCE', { law: 'L1' })) assert.ok(e.act === 'idle' || e.act === 'roam');
  const fines = log.list('FINE', { law: 'L1' }); for (const e of fines) assert.ok([1, 2, 9, 10, 11, 12, 14, 15].includes(e.spot), `fined at spot ${e.spot}`);
});
test('coin for coin the town has not got brings nobody', () => {
  const { t } = under([law('L1', 'subsidy', ['surrender'], { good: ['coin'], amount: 2 })], 14); assert.ok(t.weeks.at(-1).paid < 20000, `${t.weeks.at(-1).paid} paid out in a week`);
});
test('a town can be copied on a morning after a late inspection', () => {
  const t = forkTown(calm); t.enact([law('L1', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 60, when: { from: 20, to: 24 } })]); let late = 0;
  for (let d = 0; d < 21; d++) { t.run(1 / 7); late += t.loans.length; if (!t.loans.length || late > 5) forkTown(t); }
  assert.ok(late > 0, 'nothing was out on loan at midnight, so this proves nothing'); const a = forkTown(t); a.run(1 / 7); t.run(1 / 7); assert.equal(a.hash(), t.hash());
});
