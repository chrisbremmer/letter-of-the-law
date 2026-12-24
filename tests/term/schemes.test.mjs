// Ottilie Marsh: she reads the wording the player chose, sells only what pays, and leaves a trail a card can quote.
import test from 'node:test';
import assert from 'node:assert/strict';
import { forkTown } from '../../game/sim/engine.js';
import { createRecords } from '../../game/sim/records.js';
import { CAST } from '../../game/data/roster.js';
import { check } from '../../game/story/claims.js';
import { FIRST_WEEK, LIMITS, finish, hear, letter, readPairs, sell, study } from '../../game/sim/schemes.js';
import { BOOKS, calmTown, logOf, recordsOf, tuesday } from './books.mjs';
import { examine } from './schemes-books.mjs';

const calm = calmTown(5), at = (name, laws) => tuesday(calm, recordsOf(BOOKS[name], calm), laws), pairsOf = (d) => d.pairs.map((p) => p.join(' ')).join(', ');

for (const name of ['noDrink', 'rentCap', 'licence', 'report'])
  test(`${name}: found in the wording, replayed exactly, idle without the law and once it is mended`, () => {
    const x = examine(calm, name); assert.ok(x.deal, x.why); assert.deepEqual(x.faults, []); assert.ok(x.deal.purse > 0);
    assert.ok(x.deal.to.length <= LIMITS.clients && !x.deal.to.includes(CAST.OTTILIE)); assert.equal(x.letter.from, CAST.OTTILIE);
  });
test('she keeps to Tuesday of the second week, and has nothing to say where there is no law', () => {
  const t = at('noDrink'); assert.equal(finish(study(t, { week: FIRST_WEEK - 1 })).deal, null); assert.equal(finish(study(calm, { week: 2 })).deal, null);
  assert.equal(finish(study(at('noDrink', []), { week: 2 })).why, 'there is no law to read');
});
test('one word more in the law, and the scheme she would have sold is not there', () => {
  const records = recordsOf(BOOKS.noDrink, calm), open = finish(study(at('noDrink'), { week: 2 })); assert.match(pairsOf(open.deal), /relabel/);
  const shut = finish(study(at('noDrink', BOOKS.noDrink.mend(records.flatMap((r) => r.laws))), { week: 2 })); assert.ok(!shut.deal || !/relabel/.test(pairsOf(shut.deal)), JSON.stringify(shut.deal));
});
test('a law she got round last week is left alone this week', () => {
  const x = finish(study(at('noDrink'), { week: 3, sold: [{ week: 2, pairs: [['relabel', 'ale']], laws: ['L1'], to: [4], fee: 1 }] })); assert.equal(x.deal, null);
});
test('she never sells the town what it knows already', () => {
  const t = at('noDrink'), { deal } = finish(study(t, { week: 2 })); sell(t, deal); t.run(1); const again = finish(study(t, { week: 5, sold: [deal] })), told = new Set(deal.pairs.map(String));
  assert.ok(!again.deal || !again.deal.pairs.some((p) => told.has(String(p))), JSON.stringify(again.deal));
});
test('it takes the same time everywhere: a fixed number of days, and it gives way after each', () => {
  let n = 0; for (const steps = study(at('labour'), { week: 2 }); ;) { const x = steps.next(); if (x.done) break; if (x.value) n++; } assert.ok(n > 0 && n <= LIMITS.look + 6 + 6 * LIMITS.tries, `${n}`);
});
test('Claude may suggest, but the town decides', () => {
  const t = at('noDrink'), out = finish(study(t, { week: 2, proposals: [[['breed', 'goose']], [['relabel', 'ale']], [['covert', 'gin']]] }));
  assert.deepEqual(out.heard.map((h) => h.adopted), [false, true]); assert.deepEqual(out.deal.pairs, [['relabel', 'ale']]);
  const laws = recordsOf(BOOKS.noDrink, calm).flatMap((r) => r.laws), say = (pairs) => finish(hear(calm, { week: 2, pairs, laws })), before = calm.hash();
  assert.deepEqual(say([['relabel', 'ale']]), { adopted: true, why: 'it pays' }); assert.equal(say([['steal', 'gin']]).adopted, false); assert.equal(calm.hash(), before);
});
test('nonsense from outside is refused, and changes nothing', () => {
  const t = at('noDrink'), h = t.hash();
  for (const raw of [null, 7, [], [[]], [['fly', 'gin']], [['constructor', 'gin']], [['relabel', 'moon']], [['hide', 'gin']], [['relabel', {}]], Array(4).fill(['relabel', 'gin'])]) assert.equal(readPairs(t, raw), null);
  const good = { pairs: [['relabel', 'gin']], to: [4], laws: ['L1'], fee: 2 };
  for (const bad of [null, {}, { ...good, to: [] }, { ...good, to: [4, 4] }, { ...good, to: [9999] }, { ...good, to: [CAST.OTTILIE] }, { ...good, fee: -5 }, { ...good, fee: 1e9 }, { ...good, fee: NaN }]) assert.equal(sell(t, bad), false);
  assert.equal(t.hash(), h);
});
test('the trail: she thought of it, they had it from her, and money is only moved', () => {
  const records = recordsOf(BOOKS.noDrink, calm), t = at('noDrink'), { deal } = finish(study(t, { week: 2 })), rich = (x) => x.R.reduce((s, r) => s + r.money, 0), before = rich(t);
  sell(t, deal); assert.ok(Math.abs(rich(t) - before) < 1e-9); t.run(6 / 7); const log = logOf(t, 1), idea = log.list('IDEA', { who: CAST.OTTILIE });
  assert.deepEqual(idea.map((e) => [e.from, e.nth, e.law]), deal.pairs.map(() => [-1, 1, 'L1'])); assert.ok(log.list('IDEA', { from: CAST.OTTILIE, who: deal.to }).length >= deal.to.length / 2);
  const l = letter(deal, log, records, [14, 20]); assert.equal(check(l.claim, log).ok, true); assert.match(l.text, /cordial/); assert.ok(l.text.split(' ').length <= 40);
  assert.equal(letter(deal, log, [], [14, 20]), null);
});
test('recording changes nothing', () => {
  const t = at('noDrink'), bare = forkTown(t); t.rec = createRecords(t, { base: 14 }); const deal = { pairs: [['relabel', 'gin']], to: [4, 5], laws: ['L1'], fee: 3 };
  for (const x of [t, bare]) { assert.equal(sell(x, deal), true); x.run(6 / 7); } assert.equal(t.hash(), bare.hash());
});
