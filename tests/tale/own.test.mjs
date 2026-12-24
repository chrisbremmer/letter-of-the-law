// Faults found by living 40 laws and reading every card against the records. node --test tests/tale/own.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './weeks.mjs';
import { bend } from '../../game/story/verbs.js';
import { check } from '../../game/story/claims.js';
import { stops } from '../../game/story/stops.js';
import { DEEDS, scene, tell } from '../../game/story/deeds.js';

test('where the old law begins on the same Monday, the week is still about what the player typed', () => {
  const { result: r, sunday: sun } = play({ code: 7402, laws: ['the vicar has to dance on the quay every morning'] }).weeks[0]; assert.equal(r.book.find((l) => l.id === 'L0').start.day, r.days[0], 'this town no longer shows it');
  assert.ok(r.stops.findIndex((s) => s.law === 'L1') >= 0); assert.match(sun.got.text, /vicar/);
  assert.doesNotMatch(JSON.stringify(r.stops), /fits nobody/, 'there is a vicar'); });

test('whoever changes trade to be out of a law, or in it, is on a card', () => {
  const { result: r, sunday: sun } = play({ code: 1860, laws: ['Landlords pay the town 20 shillings a week.'] }).weeks[0], s = r.stops.find((x) => x.dodge === 'register');
  assert.ok(s, r.stops.map((x) => x.dodge).join()); assert.match(s.card.did.text, /^Went to the courthouse, and came out an? /); assert.match(sun.got.text, /courthouse/); });

test('a shop that moves its hours into hours that are forbidden too is not stamped legal', () => {
  const { weeks, log } = play({ code: 5170, laws: ['taverns can only open from midnight till 2 in the morning'] }), r = weeks[0].result; let n = 0;
  for (const s of r.stops.filter((x) => x.dodge === 'shift')) { const at = log.list('OFFENCE', { d: [s.day, r.days[1]], who: s.who, act: 'open' });
    if (at.some((o) => o.s === s.slot)) { n++; assert.equal(s.legal, false); } }
  assert.ok(n, 'nobody did it, so this test shows nothing'); });

test('the words of a custom are bent, or left alone', () => {
  const past = (w) => bend(w)?.past ?? null;
  assert.deepEqual(['hug a stranger', 'cry', 'be nice', 'sing at noon', 'eat with your mouth open', 'queue'].map(past),
    ['Hugged a stranger', 'Cried', 'Was nice', 'Sang at noon', 'Ate with their mouth open', 'Queued']);
  assert.deepEqual(['say', 'point at', 'carts in the middle', 'drink on the job or take bribes', 'say sorry if you bump', '', null].map(past), Array(7).fill(null));
  assert.equal(bend('whistle').ing, 'whistling'); assert.equal(bend('lie').ing, 'lying'); assert.equal(bend('be nice').many, 'were nice'); });

test('a law that pays in ale is told in pints, and only as many as were handed over', () => {
  const { weeks: [{ result: r, sunday: sun }], log } = play({ code: 3105, laws: [{ text: 'A pint for every rat.',
    rules: [{ do: 'bounty', act: 'surrender', obj: 'rat', amt: { n: 1, unit: 'item', good: 'ale' }, at: ['granary', 'tavern'] }] }] });
  const given = log.list('GIFT', { d: r.days, from: -1, good: 'ale' }).reduce((n, g) => n + g.n, 0); assert.ok(given > 5, 'no ale was given');
  // the busiest deed of the week may be another, so the lines are asked for by name
  const law = r.book.find((l) => l.id === 'L1'), e = log.list('CLAIM', { d: r.days, law: 'L1' })[0], x = scene(log, law, r.days, { ...e, act: 'surrender' });
  const got = tell(x, 'sunday.got', DEEDS.surrender.got(x), [e]), did = tell(x, 'card.did', DEEDS.surrender.one(x), [e]);
  assert.match(got.text, /^The town gave .+ pints of ale for .+ rats/); assert.match(did.text, /^Handed in .+ The town gave .+ of ale\.$|^Handed in [^.]+\.$/);
  for (const c of [got, did]) assert.deepEqual(check(c, log).bad ?? [], []);
  for (const t of [sun.got.text, ...r.stops.filter((s) => s.law === 'L1').flatMap((s) => [s.card.did.text, s.card.up?.text ?? ''])]) assert.doesNotMatch(t, /paid|bought/); });

test('the ring is drawn on a changed law too, in the words now in force, and never on words that are gone', () => {
  const { weeks: [{ result: r }], log } = play({ code: 1234, laws: ['Pay three shillings for every rat.'] }), law = r.book.find((l) => l.id === 'L0');
  const now = law?.history.findLast((h) => h.week === r.week && h.text)?.text ?? law?.text ?? law?.typed, base = { ruleIndex: 0, field: 'obj', omitted: 'wild', from: null, to: null };
  const ring = (text) => stops({ log, week: r.week, book: r.book, play: r.play, guilt: () => ({ ...base, now: { text, from: 2, to: 6 } }) }).filter((s) => s.guilt && !s.change);
  assert.ok(ring(now).some((s) => s.card.words.from === 2 && s.card.words.text === now), 'no ring was drawn');
  for (const s of ring('Some older words.')) if (s.law === 'L0') assert.equal(s.card.words.from, null); });
