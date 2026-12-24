// Faults found by living 40 laws and reading every card against the records. node --test tests/tale/own.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './weeks.mjs';
import { bend } from '../../game/story/verbs.js';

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
  const own = r.stops.filter((s) => s.law === 'L1'), told = [sun.got.text, ...own.flatMap((s) => [s.card.did.text, s.card.up?.text ?? ''])];
  assert.ok(told.some((t) => /pints? of ale/.test(t)), told.join()); for (const t of told) assert.doesNotMatch(t, /paid|bought/); });
