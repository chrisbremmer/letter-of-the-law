// node tools/heavy.mjs node --test "tests/record/*.test.mjs"
// Real weeks, checked against the town itself: does every consequence name its true cause, and do the sums in the log add up?
import test from 'node:test'; import assert from 'node:assert/strict';
import { forkTown } from '../../game/sim/engine.js';
import { createRecords, createLog, nullRecorder } from '../../game/sim/records.js';
import { BOUNTY, law, week } from './town.mjs';

const L1 = (...a) => law('L1', ...a), none = week([]);
const cat = week([L1('require', ['hold'], { good: ['cat'], limit: 1, fine: 25 })]);
const bread = week([L1('cap', ['sell', 'swap'], { good: ['bread'], amount: 3, fine: 60 })]);
const gin = week([L1('tax', ['import'], { good: ['gin'], amount: 4, fine: 60 })]);
const night = week([L1('ban', ['operate'], { when: { from: 20, to: 24 }, fine: 60 })]), pays = week(BOUNTY);
const WEEKS = { none, cat, bread, gin, night, pays }, all = (fn) => { for (const [k, w] of Object.entries(WEEKS)) fn(w, k); };
// The town's own order, older than any law of the player's.
const STANDING = new Set(['theft', 'poll', 'relief']);
const close = (a, b, say, by = 0.05) => assert.ok(Math.abs(a - b) <= by, `${say}: ${a} against ${b}`);
const sum = (log, k, of, where = {}) => log.ask({ k, get: 'sum', of, where }) ?? 0;

test('a reason names a law that was in force, or one that ended or changed this Monday, and nothing else', () => all(({ log, laws }, k) => {
  const force = new Set(laws.map((l) => l.id)), ended = k === 'pays' ? [] : ['L0'], why = log.list('WHY'); assert.ok(why.length > 20, k);
  for (const e of why) { if (e.change) { assert.ok(ended.includes(e.law), `${k}: ${JSON.stringify(e)}`); assert.equal(e.change, 'repeal'); } else assert.ok(force.has(e.law), `${k}: ${JSON.stringify(e)}`);
    // The same act twice means another good: they gather wood where they gathered rats.
    if (e.act === e.instead) assert.ok(e.good, `${k}: ${JSON.stringify(e)}`); }
  for (const kind of ['OFFENCE', 'FINE', 'TAX', 'CLAIM']) for (const e of log.list(kind)) assert.ok(force.has(e.law) || STANDING.has(e.law), `${k}: ${kind} ${e.law}`);
}));
test('take the law away and what it is blamed for does not happen', () => {
  const did = (w, act, good) => w.log.list('WHY', { act, good }).filter((e) => !e.change).length, bought = (w, good) => sum(w.log, 'SOURCE', 'bought', { good });
  assert.ok(bought(cat, 'cat') > 30); assert.equal(bought(none, 'cat'), 0, 'nobody buys a cat unless told to');
  const other = (w) => w.log.list('SALE', { made: 'bread' }).filter((e) => e.named !== 'bread').length; assert.ok(did(bread, 'relabel', 'bread') > 0); assert.ok(other(bread) > 50); assert.equal(other(none), 0, 'bread is called bread');
  const born = (w) => sum(w.log, 'SOURCE', 'born', { good: 'rat' }); assert.ok(born(pays) > 100); assert.equal(born(none), 0, 'nobody breeds rats for nothing');
  const freed = (w) => sum(w.log, 'RELEASE', 'n', { good: 'rat' }); assert.ok(freed(none) > 100); assert.equal(freed(pays), 0, 'nobody lets go of what still pays');
});
test('everybody who lets rats go on the Monday has the repeal as the reason', () => {
  const why = new Set(none.log.list('WHY', { act: 'release', good: 'rat' }).filter((e) => e.law === 'L0' && e.change === 'repeal').map((e) => e.who));
  for (const e of none.log.list('RELEASE', { good: 'rat', d: 21 })) assert.ok(why.has(e.who), `${e.who} let ${e.n} go for no reason`); });
test('trust: the reasons add up to the change', () => all(({ log }, k) => {
  close(sum(log, 'TRUST', 'delta'), sum(log, 'TRUST', 'new') - sum(log, 'TRUST', 'old'), k); }));
test('food: made and landed, less eaten, wasted and shipped, is what is left', () => {
  const from = none.t, t = forkTown(from), stock = (g) => { const i = t.names.indexOf(g); return t.store[i] + [...t.R, ...t.F].reduce((n, x) => n + x.stock[i], 0); };
  const before = ['bread', 'cake', 'fish'].map(stock); t.rec = createRecords(t, { strict: true }); t.run(1); const log = createLog([t.rec.week(2)]);
  ['bread', 'cake', 'fish'].forEach((g, i) => { const w = (of) => sum(log, 'LARDER', of, { food: g }), away = sum(log, 'SALE', 'n', { made: g, buyer: -2 });
    close(stock(g) - before[i], w('made') + w('landed') - w('eaten') - sum(log, 'LOSS', 'n', { good: g }) - away, g, 0.5); }); });
test('the chest: every coin has a reason', () => {
  const t = forkTown(none.t); t.rec = createRecords(t, { strict: true }); const was = t.treasury; t.run(1); const log = createLog([t.rec.week(2)]);
  close(t.treasury - was, sum(log, 'TREASURY', 'sum'), 'chest', 0.5); });
test('a fine in the log was paid to the chest under the same law', () => { let n = 0;
  all(({ log }, k) => { const fines = log.list('FINE'), paid = log.list('TREASURY').filter((e) => e.why === 'fines'); n += fines.length;
    for (const e of paid) assert.ok(fines.some((f) => f.law === e.law && f.d === e.d), `${k}: ${JSON.stringify(e)}`); }); assert.ok(n > 40); });
test('the listener hears each write once, as the log keeps it, and changes no hash', () => {
  const t = forkTown(none.t), plain = forkTown(none.t); t.rec = createRecords(t, { strict: true }); let rats = 0, chest = 0; const refs = new Map();
  t.rec.listen((k, f, ref, d, s) => { if (k === 'TREASURY' && f.sum !== undefined) chest += f.sum; if (k === 'SALE') { rats++; refs.set(ref, [f.made, f.buyer, d, s]); } });
  t.run(1); plain.run(1); const log = createLog([t.rec.week(2)]); assert.equal(t.hash(), plain.hash()); assert.equal(rats, log.list('SALE').length); close(chest, sum(log, 'TREASURY', 'sum'), 'heard', 0.01);
  for (const [ref, [made, buyer, d, s]] of refs) { const e = log.get(ref); assert.deepEqual([e.made, e.buyer, e.d, e.s], [made, buyer, d, s]); }
  t.rec.listen(null); const n = refs.size; t.run(1); assert.equal(refs.size, n); assert.doesNotThrow(() => nullRecorder().listen(() => {})); });
