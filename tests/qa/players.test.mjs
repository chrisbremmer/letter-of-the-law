// node --test "tests/qa/*.test.mjs"      The scripted players against made-up Mondays: what they decide, and that they see only the View.
import test from 'node:test'; import assert from 'node:assert/strict';
import { playerOf, won } from '../players/index.mjs';
import { LAWS } from '../players/careless.mjs';
import { spends } from '../players/thoughtful.mjs';
import { changeFromShort, findLaws, validateChange } from '../../game/clerk/rules.js';
const TICKETS = ['Stop paying for rats.', 'Pay one shilling, not two.', 'Stop paying. Every house must keep a cat.'];
const view = (more = {}) => { let s = 7; return { week: 1, of: 10, problem: { id: 'rats', title: 'Rats', line: 'x', tickets: TICKETS }, counters: { purse: 1600, bread: 5, trust: 60 }, book: [{ id: 'L0', typed: 'Two shillings for every rat.', standing: true }], last: null, rnd: () => ((s = (s * 48271) % 2147483647) / 2147483647), ...more }; };
const legal = (d) => ({ none: () => true, ticket: () => Number.isInteger(d.i) && d.i >= 0 && d.i < 3, text: () => typeof d.text === 'string' && d.text.trim().length > 0 && d.text.length <= 400, mend: () => Number.isInteger(d.i), short: () => [].concat(d.short).every((s) => typeof s === 'string') })[d.type]?.();

test('every player answers every Monday with a Decision of the contract', () => {
  for (const name of ['nothing', 'careless', 'thoughtful', 'repeat:ban export grain', 'script:[{"type":"ticket","i":1}]']) { const p = playerOf(name); assert.ok(p.name);
    const v = view(); for (let week = 1; week <= 30; week++) for (const c of [{ purse: 1600, bread: 5, trust: 60 }, { purse: -40, bread: 1, trust: 20 }]) assert.ok(legal(p.decide(Object.freeze({ ...v, week, counters: Object.freeze(c) }))), name); }
  assert.throws(() => playerOf('nobody')); assert.equal(playerOf('nothing').decide(view()).type, 'none'); assert.deepEqual(playerOf('repeat:repeal obj=rat ; ban breed rat').decide(view()).short, ['repeal obj=rat', 'ban breed rat']);
  const s = playerOf('script:[{"type":"ticket","i":1}]'); assert.deepEqual([s.decide(view()).type, s.decide(view({ week: 2 })).type], ['ticket', 'none']);
});
test('careless: the same town, the same choices; both tickets and typing', () => {
  const run = () => { const v = view(), p = playerOf('careless'); return Array.from({ length: 200 }, () => JSON.stringify(p.decide(v))); }; const a = run(); assert.deepEqual(a, run()); const tickets = a.filter((x) => /ticket/.test(x)).length; assert.ok(tickets > 50 && tickets < 110, String(tickets)); assert.ok(LAWS.length >= 45 && LAWS.every((l) => l));
});
test('thoughtful: guards the chest, the bread and the crowd, and does not repeat itself', () => {
  const p = () => playerOf('thoughtful'); assert.deepEqual(p().decide(view()), { type: 'ticket', i: 0 }); const poor = p().decide(view({ counters: { purse: 90, bread: 5, trust: 60 } })); assert.deepEqual(poor.short, ['repeal id=L0']); assert.deepEqual(validateChange(changeFromShort(poor.short[0])), []);
  assert.equal(findLaws(changeFromShort('repeal id=L0').find, [{ id: 'L0', rules: [{ do: 'ban', act: 'noise' }] }]).length, 1);
  assert.match(p().decide(view({ counters: { purse: 1600, bread: 2, trust: 60 } })).text, /grain/); const last = { got: null, stops: [{ who: 'x', did: 'y', legal: true, law: 'L4' }] }, book = [{ id: 'L4', typed: 'No singing.', standing: true }];
  assert.deepEqual(p().decide(view({ counters: { purse: 1600, bread: 5, trust: 41 }, last, book })).short, ['repeal id=L4']); assert.deepEqual(p().decide(view({ last, book, mend: ['No singing or humming.'] })), { type: 'mend', i: 0 });
  const q = p(), v = view({ book: [], counters: { purse: 700, bread: 5, trust: 60 } }), got = [1, 2, 3, 4].map((week) => q.decide({ ...v, week })); assert.equal(got.at(-1).type, 'none'); assert.equal(new Set(got.filter((d) => d.type === 'ticket').map((d) => d.i)).size, got.filter((d) => d.type === 'ticket').length);
});
test('which laws spend the town\'s money', () => { for (const t of ['Two shillings for every rat.', 'Pay sixpence for every loaf sold.', 'Pay one shilling, not two.']) assert.ok(spends(t), t); for (const t of ['Stop paying for rats.', 'Taverns pay 10 shillings to open after eight.', 'A tax of one shilling on every cake.', 'A loaf may not cost more than a shilling.', 'No noise after eight.', 'One licence to sell drink, at 20 shillings.']) assert.ok(!spends(t), t); });
test('who has won', () => { assert.ok(won({ how: 'survived' }) && won({ how: 'missed' })); assert.ok(!won({ how: 'below' }) && !won(null) && !won({ how: 'resigned' })); });
