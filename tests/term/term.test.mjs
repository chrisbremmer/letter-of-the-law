// The term: one real week with the rats, what the book does, how it ends, and that a save replays to the same town.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerm } from '../../game/sim/term.js';
import { forkTown } from '../../game/sim/engine.js';
import { createLog } from '../../game/sim/records.js';
import { check, failed } from '../../game/story/claims.js';
import { PROBLEMS, PROLOGUE, orderFor, inheritedFor } from '../../game/sim/problems.js';
import { fromShort, changeFromShort } from '../../game/clerk/rules.js';

const begun = (code = 1234, more) => { const t = createTerm({ code, ...more }); return { t, start: t.start() }; };
const sheet = (typed, rules = [], changes = [], more = {}) => ({ typed, toWit: null, rules: rules.flatMap(fromShort),
  changes: changes.map(changeFromShort), via: 'typed', keepBoth: false, ...more });
const REPEAL = sheet('Stop paying for rats.', [], ['repeal obj=rat']);

test('the prologue leaves a town with a breeding trade, and the pen changes hands', () => {
  const { t, start } = begun(), log = createLog(start.prologue), ideas = log.list('IDEA', { act: 'breed', good: 'rat' }), m = t.monday();
  assert.equal(ideas[0].who, 0, 'Nessa thinks of it first');
    assert.ok(new Set(log.list('SOURCE', { good: 'rat' }).filter((r) => r.born > 0).map((r) => r.who)).size >= 8);
  assert.ok(log.list('TREASURY', {}).filter((e) => e.balance !== undefined).every((e) => e.balance > 0), 'the chest never runs dry');
  assert.equal(PROLOGUE.bounty, t.book[0].laws[0].amount); assert.equal(t.town.day, 21); assert.equal(m.week, 1); assert.equal(m.of, 5);
  assert.equal(m.counters.purse, 1600); assert.ok(m.counters.bread >= 5 && m.counters.bread < 6.5); assert.ok(m.counters.trust > 55);
  assert.equal(m.problem.tickets.length, 3); assert.equal(m.book.length, 1); assert.equal(m.book[0].start.day, 7);
  for (const k of ['purse', 'bread', 'trust']) for (const x of m.counters.causes[k]) assert.deepEqual(check(x.claim, log).bad, []);
});

test('doing nothing hurts, repeal helps, a higher reward is worse, and the repeal lets the rats out', () => {
  const run = (s) => { const { t } = begun(); return { t, r: t.seal(s) }; };
  const none = run(null).r, off = run(REPEAL), up = run(sheet('Three shillings.', [], ['amend obj=rat set.amt=3c'])).r;
  assert.ok(none.after.purse < 400, `nothing: ${none.after.purse}`); assert.ok(off.r.after.purse > 1500);
    assert.ok(off.r.after.trust > none.after.trust); assert.ok(up.after.purse <= none.after.purse);
  const freed = off.r.log.events.filter((e) => e.k === 'RELEASE' && e.good === 'rat');
    assert.ok(new Set(freed.map((e) => e.who)).size >= 13); assert.ok(freed.some((e) => e.who === 0));
  const s = off.r.stops[0]; assert.equal(s.law, 'L0'); assert.equal(s.change, 'repeal'); assert.equal(s.who, 0);
    assert.match(s.card.did.text, /go at daybreak/);
  for (const x of off.r.stops) for (const c of [x.card.who, x.card.did, x.card.up]) if (c) assert.deepEqual(check(c, off.t.log).bad, []);
  assert.equal(failed.n, 0, JSON.stringify(failed.last));
  assert.equal(off.r.daily.purse.length, 7); assert.equal(off.r.daily.purse[6], Math.fround(off.r.after.purse));
    assert.equal(off.r.play.act.length, 84 * 263); assert.deepEqual(off.r.days, [21, 27]);
});

test('a sheet that will not do changes nothing', () => {
  const { t } = begun(), hash = t.town.hash();
  for (const bad of [{}, sheet('x'), sheet(' ', ['ban sell gin']), sheet('No law here', [], ['repeal obj=goose']),
    { ...sheet('x'), rules: [{ do: 'explode' }] }, { ...sheet('x'), rules: 'ban' }]) assert.throws(() => t.seal(bad));
  assert.equal(t.town.hash(), hash); assert.equal(t.week, 1); assert.equal(t.book.length, 1); assert.equal(t.seal(null).week, 1);
});

test('the book: replacing, amending, setting aside, running out, and the old words kept', () => {
  const { t } = begun(); let r = t.seal(sheet('One shilling for a rat.', ['bounty surrender rat amt=1c']));
  assert.deepEqual(r.book.map((l) => [l.id, l.end?.why ?? null]), [['L0', 'replaced'], ['L1', null]]);
    assert.deepEqual(t.town.book.laws.filter((l) => l.statute === 'L0'), []);
  r = t.seal(sheet('Nobody may sell gin for a week.', ['ban sell gin exp=1'], ['suspend obj=rat weeks=1']));
  const [, l1, l2] = t.monday().book; assert.equal(l1.asleep, null, 'back on the third Monday');
    assert.deepEqual(l1.history.map((h) => h.op), ['suspend']); assert.equal(l2.end.why, 'expire'); assert.equal(l2.end.day, 35);
  assert.deepEqual(r.book[1].asleep, { untilDay: 35 }, 'the book of a week is the book of that week');
    r = t.seal(sheet('Two shillings, then.', [], ['amend id=L1 set.amt=2c']));
  const last = r.book.find((l) => l.id === 'L1'); assert.equal(last.laws[0].amount, 4);
    assert.equal(last.typed, 'One shilling for a rat.'); assert.equal(last.history.at(-1).oldText, 'One shilling for a rat.');
  assert.deepEqual(t.log.list('LAW', {}).map((e) => `${e.law} ${e.op} ${e.d}`), ['L0 start 7', 'L0 repeal 21', 'L1 start 21',
    'L1 suspend 28', 'L2 start 28', 'L1 resume 35', 'L2 expire 35', 'L1 amend 35']);
  assert.ok(!t.log.list('CLAIM', { law: 'L1', d: [28, 34] }).length, 'a law set aside pays nobody');
});

test('two laws stand side by side only when asked to', () => {
  const both = begun().t.seal(sheet('And a shilling more.', ['bounty surrender rat amt=1c'], [], { keepBoth: true }));
  assert.deepEqual(both.book.map((l) => l.end), [null, null]);
});

test('a save replays to the same town, and the hash does not depend on being watched', () => {
  const { t } = begun(1777), a = [t.seal(REPEAL), t.seal(null)], again = begun(1777, { history: t.history() });
  assert.deepEqual(again.start.weeks.map((w) => w.hash), a.map((w) => w.hash));
    assert.deepEqual(again.start.weeks[1].log.events.length, a[1].log.events.length); assert.equal(again.t.week, 3);
  // a Monday without a word costs everybody's good opinion, and that is all the term does to a first week
  const u = begun(1777).t, f = forkTown(u.town); for (const r of f.R) f.feel(r, -2.5, 'unheard'); f.run(1); assert.equal(u.seal(null).hash, f.hash());
});

test('the ways it can end', () => {
  const { t } = begun(); assert.equal(t.seal(null).over, null, 'Dorcas lends once'); assert.equal(t.seal(null).over, null, 'and one Sunday is a warning');
  const r = t.seal(null); assert.equal(r.over.how, 'bankrupt'); assert.equal(t.ending().week, 3); assert.throws(() => t.seal(null)); assert.throws(() => t.monday());
  assert.deepEqual(t.log.list('END', {}).map((e) => [e.how, e.week, e.d]), [['bankrupt', 3, 41]]); assert.deepEqual(t.letters(), []);
  const u = begun().t; assert.throws(() => u.ending()); const e = u.resign(); assert.equal(e.how, 'resigned'); assert.deepEqual(u.resign(), e, 'once is enough');
  const page = createLog([e.log]); assert.deepEqual(page.list('END', {}).map((x) => [x.how, x.week, x.trust > 50]), [['resigned', 1, true]]);
  const v = begun().t; let w; for (const s of [REPEAL, null, null, null, null]) w = v.seal(s); assert.equal(w.week, 5);
    assert.ok(['below', 'survived', 'tolerated', 'missed'].includes(w.over.how));
});

test('ten problems, in a bearable order', () => {
  assert.equal(PROBLEMS.length, 10); assert.deepEqual(orderFor(1000), ['rats', 'noise', 'blaze', 'bread', 'sailors']);
  const hungry = (id) => ['bread', 'hoarding', 'unpaid'].includes(id);
  for (let code = 5000; code < 9999; code += 7) { const o = orderFor(code); assert.equal(new Set(o).size, 10);
    assert.deepEqual(o, orderFor(code)); assert.ok(!hungry(o[0]) && !hungry(o[9]) && o.every((id, i) => !hungry(id) ||
    !hungry(o[i + 1] ?? ''))); assert.ok(inheritedFor(code).typed); }
  for (const p of PROBLEMS) { assert.ok(p.line.split(' ').length <= 12, p.line); assert.equal(p.tickets.length, 3); }
});

test('a hole in the law is ringed, and better laws are tried on last Monday’s town', () => {
  const { t } = begun(), r = t.seal(null), s = r.stops.find((x) => x.guilt); assert.ok(s, 'the old bounty never said wild rats'); assert.equal(s.guilt.omitted, 'wild');
  assert.equal(r.book[0].guilty.length, r.stops.filter((x) => x.guilt).length);
  const hash = t.town.hash(), was = t.before.hash(), mend = t.patches(s.id); assert.ok(mend.length); assert.equal(t.town.hash(), hash); assert.equal(t.before.hash(), was);
  for (const m of mend) { assert.equal(m.stop, s.id); assert.ok(m.now < m.was); } assert.deepEqual(t.monday().mend, [], 'the chest is empty: see leak.test.mjs'); assert.equal(t.patches(s.id), mend);
  assert.equal(t.seal(mend[0].sheet).week, 2); assert.throws(() => t.patches('no'));
});
