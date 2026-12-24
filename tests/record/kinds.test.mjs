// node tools/heavy.mjs node --test tests/record/kinds.test.mjs
// Every kind of groups A to D, ITEM and RERUN, in real weeks, against a twin of the town that nobody writes down. For more seeds and every
// book: node tools/heavy.mjs node tests/record/count.mjs 3 8 21
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { AX } from '../../game/sim/data.js';
import { createRecords, createLog, nullRecorder, rerun } from '../../game/sim/records.js';
import { createPlayback } from '../../game/sim/playback.js';
import { audit, BOOKS, L } from './count.mjs';

const quiet = makeTown({ seed: 3 }).run(1), WEEKS = {};
const NAMES = ['bread cap', 'bread sales paid', 'must keep a bucket and a cat', 'two sacks of grain', 'no noise', 'drink licence', 'gin duty', 'informers', 'rent cap', 'theft paid', 'fire'];
test('eleven weeks, each counted twice: the log and the town agree on every kind, and nothing has moved', () => {
  const seen = {}; for (const name of NAMES) { const x = WEEKS[name] = audit(quiet, BOOKS[name]); assert.deepEqual(x.bad.slice(0, 5), [], name); for (const [k, n] of Object.entries(x.seen)) seen[k] = (seen[k] ?? 0) + n; }
  for (const k of 'SALE PRICE STOCK HOURS HOUSE JOB FIRM RENT MOVE OFFENCE FINE INSPECT REPORT LEND ITEM SWAP QUEUE SHIP LANDING MAKE TAX INCOME VISIT SLEEP WOKEN LICENCE THEFT GIFT SAW BOND LARDER'.split(' ')) assert.ok(seen[k] > 0, `${k} was never written`);
});
test('LARDER: made and landed, less eaten, used, lost and shipped, is what is left, grain included', () => {
  for (const name of ['bread cap', 'gin duty']) { const { log, real } = WEEKS[name], sum = (k, of, where) => log.ask({ k, get: 'sum', of, where }) ?? 0;
    for (const food of ['grain', 'bread', 'cake', 'fish']) { const i = real.names.indexOf(food), stock = (t) => t.store[i] + [...t.R, ...t.F].reduce((n, x) => n + x.stock[i], 0), w = (of) => sum('LARDER', of, { food });
      const left = w('made') + w('landed') - w('eaten') - w('used') - sum('LOSS', 'n', { good: food }) - sum('SALE', 'n', { made: food, buyer: -2 }); assert.ok(Math.abs(stock(real) - stock(quiet) - left) < 0.5, `${name} ${food}: ${stock(real) - stock(quiet)} against ${left}`); }
    assert.ok(sum('LARDER', 'used', { food: 'grain' }) > 50); } });
test('INCOME: shopping has a sale beside it, day by day and purse by purse; ingredients and swaps stay costs', () => {
  const { log, real } = WEEKS['bread cap'], bakers = new Set(real.F.map((f) => f.purse)); let n = 0;
  for (const e of log.list('INCOME', { source: 'shopping' })) { n++; assert.ok(e.sum < 0); const paid = log.list('SALE', { buyer: e.who, d: e.d }).reduce((m, x) => m + x.n * x.price, 0); assert.ok(-e.sum <= paid + 0.01, JSON.stringify(e)); if (!bakers.has(e.who)) assert.ok(-e.sum >= paid - log.list('SALE', { buyer: e.who, d: e.d, made: 'lodging' }).reduce((m, x) => m + x.n * x.price, 0) - log.list('SALE', { buyer: e.who, d: e.d, slot: 6 }).reduce((m, x) => m + x.n * x.price, 0) - 0.01); }
  assert.ok(n > 500); });
test('ITEM: a lent thing comes home as the same thing, and paid sales go round with the same loaves', () => {
  const links = (name) => WEEKS[name].log.list('ITEM').map((e) => e.holders); assert.ok(links('two sacks of grain').concat(links('must keep a bucket and a cat')).some((l) => l.some((h, i) => h.how === 'loan' && l[i + 1]?.how === 'back' && l[i + 1].who === l[i - 1].who)));
  assert.ok(links('bread sales paid').some((l) => l.some((h, i) => i > 1 && h.how === 'sale' && l[i - 1].how === 'sale' && h.who === l[i - 2].who)), 'nobody sold it back');
  assert.deepEqual(audit(quiet, BOOKS.nothing).seen.ITEM, undefined, 'no law, no numbers'); });
test('ITEM: the next week carries on from the last holder, with the same number', () => {
  const t = forkTown(quiet), book = BOOKS['bread sales paid'][0]; t.rec = createRecords(t, { base: 7, strict: true }); t.enact(book); t.run(1); const one = t.rec.week(1).events.filter((e) => e.k === 'ITEM'); t.run(1);
  const two = t.rec.week(2).events.filter((e) => e.k === 'ITEM'), last = new Map(one.map((e) => [e.item, e.holders.at(-1)])), both = two.filter((e) => last.has(e.item)); assert.ok(two.length <= 64); assert.ok(both.length > 0);
  for (const e of both) { assert.deepEqual(e.holders[0], last.get(e.item)); assert.ok(e.holders.length > 1); } assert.equal(new Set(two.map((e) => e.item)).size, two.length); });
test('SHIP names its good, so a query can ask how many came', () => { const { log } = WEEKS['gin duty'], e = log.list('SHIP')[0]; assert.equal(e.cargo[e.good], e.brought); assert.equal(log.ask({ k: 'SHIP', where: { good: e.good, d: e.d }, get: 'sum', of: 'brought' }), e.brought); });

test('RERUN: the week without the law, for the actor and for every street, as a fork run by hand has it', () => {
  const book = [L('ban', ['operate'], { noise: 1, when: { from: 20, to: 24 }, fine: 60 }), L('cap', ['sell'], { id: 'L2', good: ['bread'], amount: 3, fine: 60 })], t = forkTown(quiet), before = forkTown(t); t.rec = createRecords(t, { base: 7, strict: true });
  t.enact(book); const tape = createPlayback(t); for (let s = 0; s < 84; s++) tape.step(); tape.finish(); const slice = t.rec.week(1), hash = t.hash(), days = [], who = t.F[0].purse;
  const g = rerun({ town: t, copy: forkTown(before), slice, law: 'L1', laws: [book[1]], who, onDay: (x, d) => days.push(d) }); let x, whole = 0; while (!(x = g.next()).done) whole += x.value ? 1 : 0; assert.equal(whole, 7); assert.deepEqual(days, [1, 2, 3, 4, 5, 6, 7]); assert.equal(t.hash(), hash);
  const log = createLog([t.rec.week(1)]), rows = log.list('RERUN'); assert.equal(rows.length, 13); assert.deepEqual(rows.map((e) => `E${e.id}`), x.value);
  const other = forkTown(before); other.enact([book[1]]); const slept = new Map(); for (let s = 0; s < 84; s++) { const feel = other.feel, h = other.day; other.feel = function (r, d, why, more) { if (why === 'sleepless nights') slept.set(`${h} ${r.id}`, r.id); return feel.call(this, r, d, why, more); }; other.stepSlot(); delete other.feel; for (const r of other.R) if (r.act === AX.sleep) slept.set(`${s} ${r.id} bed`, r.id); }
  const inStreet = (e) => (r) => before.H[before.R[r].house]?.street === e.street, near = (a, b, say) => assert.ok(Math.abs(a - b) < 1e-6, `${say}: ${a} against ${b}`), purse = (y, f) => y.R.reduce((n, r) => n + (f(r.id) ? r.money - before.R[r.id].money : 0), 0); let slower = 0;
  for (const e of rows) { assert.equal(e.law, 'L1'); assert.deepEqual([e.d, e.s], [13, 11]); const mine = e.street ? inStreet(e) : (r) => r === who;
    if (e.measure === 'coin') { near(e.with, purse(t, mine), 'with'); near(e.without, purse(other, mine), 'without'); continue; }
    const beds = [...slept].reduce((n, [k, r]) => n + (mine(r) ? (k.endsWith('bed') ? 2 : -2) : 0), 0); near(e.without, beds, `sleep ${e.street}`); slower += e.with - e.without;
    near(e.with, 2 * log.list('SLEEP').filter((y) => mine(y.who)).length - 2 * log.list('WOKEN').filter((y) => mine(y.who)).length, 'slept'); }
  assert.notEqual(slower, 0); assert.throws(() => rerun({ town: t, copy: forkTown(before), slice: { events: [], tables: {} }, law: 'L1', laws: [] }).next(), /not played back/); });
test('the week with every law still there is the same week: RERUN measures nothing but the law', () => {
  const book = BOOKS['no noise'][0], t = forkTown(quiet), before = forkTown(t); t.rec = createRecords(t, { base: 7 }); t.enact(book); const tape = createPlayback(t); for (let s = 0; s < 84; s++) tape.step(); tape.finish();
  const g = rerun({ town: t, copy: before, slice: t.rec.week(1), law: 'L1', laws: book, who: 5 }); while (!g.next().done); for (const e of createLog([t.rec.week(1)]).list('RERUN')) assert.equal(e.with, e.without, JSON.stringify(e)); void nullRecorder; });
