// Five weeks as a player lives them: what is lent, who writes and why, what is saved, and what the second visit brings back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerm } from '../../game/sim/term.js';
import { check, failed } from '../../game/story/claims.js';
import { sheetOf, playOne } from './play.mjs';
import { OTHERS_FROM, orderFor, inheritedFor } from '../../game/sim/problems.js';

const begun = (code, more) => { const t = createTerm({ code, trials: false, ...more }); return { t, start: t.start() }; };
const REPEAL = sheetOf('Stop paying for rats.', 'repeal obj=rat'), HEADS = sheetOf('Everybody pays 20 shillings a week.', 'tax live amt=20c/week'),
  RENTS = sheetOf('No rent above 8 shillings.', 'cap rent house amt=8c pen=fine:40');
/** Every letter is a claim that its own log proves, and says no figure that it cannot. */
const read = (t) => { const l = t.letters(); for (const x of l) { assert.deepEqual(check(x.claim, t.log).bad, [], x.text); assert.equal(x.text, x.claim.text);
  assert.ok(x.text.split(' ').length <= 50, x.text); assert.ok(typeof x.from === 'string' || x.from < 203); } return l; };

test('an empty chest: Dorcas lends once, Tench names the law, and a repeal on Monday saves the term', () => {
  const { t } = begun(2600), r = t.seal(null), l = read(t); assert.ok(r.after.purse < 0); assert.equal(r.over, null);
  assert.equal(l[0].kind, 'loan'); assert.equal(l[0].from, 2); assert.ok(l.some((x) => x.counter === 'purse' && x.law === 'L0' && /Two shillings for every rat/.test(x.text)));
  assert.ok(l.length <= 4); const m = t.monday(); assert.equal(Math.round(m.counters.purse), Math.round(r.after.purse + 600 - 40), 'less the first interest');
  assert.equal(r.daily.purse[6], Math.fround(r.after.purse)); assert.equal(t.log.list('LOAN', {}).length, 1);
  const n = t.seal(REPEAL); assert.ok(n.after.purse > 0); assert.ok(!read(t).some((x) => x.kind === 'loan')); assert.equal(failed.n, 0);
});

test('a law that hurts landlords is the price of the loan', () => {
  const { t } = begun(2601); t.seal({ ...RENTS }); const l = read(t); assert.equal(l[0]?.kind, 'loan');
  const e = t.log.list('LOAN', {})[0]; if (!e.law) return assert.match(l[0].text, /interest/);
  assert.equal(e.law, 'L1'); assert.match(l[0].text, /landlords need not keep/); const law = t.monday().book.find((x) => x.id === 'L1');
  assert.deepEqual(law.history.at(-1).op, 'exempt'); assert.ok(law.rules[0].except || JSON.stringify(law.rules[0]).includes('landlord')); assert.equal(t.history()[0].excused, 'L1');
  const r = t.seal(REPEAL), lords = t.town.R.filter((x) => x.trade === 'landlord').map((x) => x.id);
  assert.equal(r.log.events.filter((x) => x.k === 'FINE' && x.law === 'L1' && lords.includes(x.who)).length, 0);
});

test('a town taxed to the bone is warned, then fed once, and then lost', () => {
  const { t } = begun(2501); t.seal(REPEAL); t.seal(HEADS); const first = read(t); assert.ok(first.some((x) => x.kind === 'warning' && x.law === 'L1'), 'the first week already');
  let r = t.seal(sheetOf('Half of every wage goes to the town.', 'tax work amt=50%')); assert.equal(r.over, null); assert.ok(read(t).length);
  r = t.seal(null); const l = read(t); if (r.over) return assert.fail(`lost without a ship: ${r.over.how}`);
  if (t.log.list('SHIP', {}).some((e) => e.cargo.bread === 600)) assert.ok(l.some((x) => x.kind === 'ship'));
  assert.ok(l.some((x) => x.kind === 'warning' && x.law)); assert.equal(failed.n, 0);
});

test('nobody writes after a quiet week, and whoever was not heard does', () => {
  const { t } = begun(1234); t.seal(REPEAL); assert.deepEqual(t.letters(), []);
  const asked = t.monday().problem.petitioner; t.seal(null); const l = read(t); assert.ok(l.some((x) => x.from === asked && /none was written/.test(x.text)));
  assert.ok(t.monday().counters.causes.trust.some((x) => x.text === 'Nothing written on Monday'));
});

test('a save brings back the same five weeks: loan, schemes, trials and all', () => {
  const live = begun(2503, { trials: true }), weeks = []; let i = 0;
  while (!live.t.over && weeks.length < 4) { const m = live.t.monday(); weeks.push(live.t.seal(i === 0 ? null : m.problem.tickets[i % 3].sheet)); i++; }
  const at = live.t.over ? null : live.t.monday(), save = JSON.parse(JSON.stringify(live.t.history())), again = begun(2503, { trials: true, history: save });
  assert.deepEqual(again.start.weeks.map((w) => w.hash), weeks.map((w) => w.hash)); if (at) assert.deepEqual(again.t.monday().counters, at.counters);
  assert.deepEqual(again.t.letters(), live.t.letters()); assert.deepEqual(again.t.log.list('RERUN', {}), live.t.log.list('RERUN', {}));
  // an older save knows the sheets alone, and that is enough
  const bare = begun(2503, { trials: true, history: save.map(({ sheet }) => ({ sheet, schemes: [], excused: null })) });
  assert.deepEqual(bare.start.weeks.map((w) => w.hash), weeks.map((w) => w.hash));
});

test('three tickets every Monday of ten weeks, and every sentence of them proved', () => {
  for (const code of [7000, 8123]) { const r = playOne(code, 'tickets'); assert.ok(r.weeks.length >= 2); assert.ok(r.weeks.every((w) => w.n === 3), `${code}: ${r.weeks.map((w) => `${w.id} ${w.n}`)}`);
    assert.deepEqual(r.untrue, []); assert.equal(r.refused, undefined); assert.equal(r.failed, undefined); }
});

test('the other five-week towns open on something else than rats', { skip: OTHERS_FROM >= 5000 && 'there are none yet' }, () => {
  const orders = new Set(); for (let code = OTHERS_FROM; code < 5000; code += 13) { const o = orderFor(code); orders.add(o.join()); assert.equal(o.length, 5);
    assert.notEqual(o[0], 'rats'); assert.ok(!/rat/.test(inheritedFor(code).short)); assert.ok(!['bread', 'hoarding', 'unpaid'].some((x) => o[0] === x || o[4] === x)); }
  assert.ok(orders.size > 100); const { t, start } = begun(OTHERS_FROM + 1), m = t.monday(); assert.equal(m.of, 5); assert.equal(start.prologue.length, 1);
  assert.equal(m.problem.tickets.length, 3); assert.ok(m.counters.purse > 1000);
});
