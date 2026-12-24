// What keeps five weeks fair: a law is seen to answer the petition or not, the ready-made way out really is one, and nobody is offered a
// ticket or a mend that would do him harm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerm } from '../../game/sim/term.js';
import { PROBLEMS, answers, orderFor } from '../../game/sim/problems.js';
import { check } from '../../game/story/claims.js';
import { fromShort, changeFromShort } from '../../game/clerk/rules.js';

const isChange = (s) => /^(repeal|amend) /.test(s);
const sheet = (typed, ...short) => ({ typed, toWit: null, rules: short.filter((s) => !isChange(s)).flatMap(fromShort),
  changes: short.filter(isChange).map(changeFromShort), via: 'typed', keepBoth: false });
const begun = (code, more) => { const t = createTerm({ code, trials: false, ...more }); t.start(); return t; };
const moved = (t, why, d) => t.log.ask({ k: 'TRUST', where: { why, d }, get: 'count' });

test('every ready-made law answers its petition, and a joke does if it is about the trouble', () => {
  for (const p of PROBLEMS) for (const t of p.tickets.concat(p.spare)) assert.ok(answers(p.id, t.text, []), `${p.id}: ${t.text}`);
  for (const [id, typed, yes] of [['rats', 'Rats must wear bells.', true], ['noise', 'Only the vicar may snore.', true], ['noise', 'Everyone must own a hat.', false],
    ['blaze', 'Ban cake.', false], ['geese', 'Every goose must salute.', true], ['rents', 'Every house must keep a goose.', false]])
    assert.equal(answers(id, typed, []), yes, `${id}: ${typed}`);
  assert.ok(answers('bread', 'Not one more.', fromShort('ban sell cake')), 'what the law names counts as well as what was typed');
});

test('the town thinks better of a law about the petition, and worse of one about something else; a save says the same', () => {
  const t = begun(1234), a = t.seal(sheet('Rats must own a hat.', 'ban breed rat')), b = t.seal(sheet('Ban cake.', 'ban sell cake'));
  assert.ok(moved(t, 'heard', a.days) > 190); assert.equal(moved(t, 'passed over', a.days), 0);
  assert.ok(moved(t, 'passed over', b.days) > 190); assert.equal(moved(t, 'heard', b.days), 0); assert.equal(moved(t, 'unheard', [21, 34]), 0);
  const again = createTerm({ code: 1234, trials: false, history: t.history() }).start();
  assert.deepEqual(again.weeks.map((w) => w.hash), [a.hash, b.hash]);
});

test('whoever mends the law on last week’s card is not blamed for passing over the petition', () => {
  const t = begun(1234), a = t.seal(null); assert.ok(a.stops.some((s) => s.law === 'L0'));
  const b = t.seal(sheet('Two shillings for every wild rat.', 'bounty surrender rat that=loose amt=2c'));
  assert.equal(moved(t, 'passed over', b.days), 0); assert.equal(moved(t, 'heard', b.days), 0); assert.equal(moved(t, 'unheard', b.days), 0);
  assert.deepEqual(createTerm({ code: 1234, trials: false, history: t.history() }).start().weeks.map((w) => w.hash), [a.hash, b.hash]);
});

test('whoever left the rat law alone for two weeks can still be saved by the first ticket', () => {
  const t = begun(1310); t.seal(null); const owing = t.seal(null); assert.ok(owing.after.purse < 0); assert.equal(owing.over, null);
  const [first] = t.monday().problem.tickets; assert.equal(first.sheet.changes.length, 1); assert.equal(first.sheet.rules.length, 1);
  assert.equal(first.left.length, 0); const r = t.seal(first.sheet); assert.ok(r.after.purse > 0, `${r.after.purse}`); assert.equal(r.over, null);
  const m = t.monday(); assert.ok(!m.book.some((l) => !l.end), 'the dues are asked once'); assert.equal(m.problem.tickets.length, 3);
  for (const k of ['purse', 'bread', 'trust']) for (const x of m.counters.causes[k]) assert.deepEqual(check(x.claim, t.log).bad, []);
});

test('no ticket promises to stop a payment that nobody makes', () => {
  const code = Array.from({ length: 200 }, (_, i) => 3000 + i).find((c) => orderFor(c)[1] === 'rats'), t = begun(code); t.seal(null);
  const m = t.monday(); assert.equal(m.problem.id, 'rats'); assert.equal(m.problem.tickets.length, 3);
  assert.ok(!m.problem.tickets.some((x) => /^Stop paying/.test(x.text)), m.problem.tickets.map((x) => x.text).join(' | '));
});

test('no mend forbids the town its bread', () => {
  const t = begun(1303); t.seal(sheet('Stop paying for rats.', 'repeal obj=rat')); const r = t.seal(sheet('Nobody may sell cake.', 'ban sell cake'));
  for (const s of r.stops) if (s.guilt) t.patches(s.id);
  for (const m of t.monday().mend) assert.ok(!m.sheet.rules.some((x) => x.do === 'ban' && x.act === 'sell' && [].concat(x.obj).includes('bread')), m.text);
});
