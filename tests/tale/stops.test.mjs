// The three stops, their cards and Sunday, on whole terms played with the real clerk and engine. node --test tests/tale/stops.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './weeks.mjs';
import { check } from '../../game/story/claims.js';
import { stops, sunday } from '../../game/story/stops.js';
import { bend } from '../../game/story/verbs.js';
import { readFileSync } from 'node:fs';

// gags.js needs three.js, which only the page has, so its list is read as text
const GAGS = readFileSync(new URL('../../game/show/gags.js', import.meta.url), 'utf8');
const GAG_IDS = /GAG_IDS = \[([^\]]*)/.exec(GAGS)[1].match(/[a-z][a-z ]+/g);

const terms = [
  play({ code: 1234, laws: ['Stop paying for rats.', 'No noise after eight at night. Fine: 100 shillings.', 'Every house must own a bucket.'] }),
  play({ code: 2210, laws: ['Stop paying. Every house must keep a cat.', 'No tavern may open after eight at night.', 'Pay one shilling for every rat.', 'Nobody may sell cake.'] }),
  play({ code: 4021, laws: ['Nobody may keep rats.', null, 'Nobody may keep more than one cat.'] }),
  play({ code: 1234, laws: ['Everyone must dance on Tuesdays.'] }),
  play({ code: 7402, laws: ['the vicar has to dance on the quay every morning'] }),
  play({ code: 1860, laws: ['Landlords pay the town 20 shillings a week.'] })];
const each = (f) => { for (const { log, weeks } of terms) for (const w of weeks) f(w.result, w.sunday, log, w); };
const cards = (r) => r.stops.flatMap((s) => [s.card.who, s.card.did, s.card.up, s.card.paidBy]).filter(Boolean);
const words = (text) => text.split(/\s+/).length, time = (s) => s.day * 12 + s.slot;

test('every line on a card and on Sunday is true by the log, and short enough to read', () => {
  let n = 0;
  each((r, sun, log) => { for (const c of [...cards(r), sun.got, sun.best, sun.person].filter(Boolean)) {
    n++; assert.deepEqual(check(c, log).bad ?? [], [], c.text); assert.ok(words(c.text) <= (c.line.startsWith('card') ? 12 : 25), c.text);
    assert.doesNotMatch(c.text, /undefined|null|NaN|\{|\}|!|  | ,|\.\./, c.text); } });
  assert.ok(n > 50, `only ${n} lines were looked at`); });

test('a stop has every field of the contract, and a week has at most three, in the order they happen', () => {
  each((r) => { assert.ok(r.stops.length <= 3);
    for (const s of r.stops) {
      assert.ok(['inventor', 'spread', 'payer', 'oddity', 'relief'].includes(s.kind)); assert.ok(s.gag === null || GAG_IDS.includes(s.gag), s.gag);
      assert.ok(s.day >= r.days[0] && s.day <= r.days[1] && s.slot >= 0 && s.slot < 12, `${s.day} ${s.slot}`);
      assert.ok(Number.isInteger(s.spot) && s.spot >= 0 && s.spot <= 30, `spot ${s.spot}`); assert.ok(r.book.some((l) => l.id === s.law));
      assert.ok(['red', 'green', 'grey'].includes(s.thread)); assert.equal(typeof s.legal, 'boolean'); assert.equal(typeof s.card.words.text, 'string'); }
    assert.deepEqual(r.stops.map(time), r.stops.map(time).sort((a, b) => a - b));
    assert.equal(new Set(r.stops.map((s) => s.who)).size, r.stops.length, 'the same person twice'); }); });

test('no dodge is told twice in a week, except by the crowd that followed', () => {
  each((r) => { const told = r.stops.filter((s) => s.kind !== 'spread').map((s) => s.dodge); assert.equal(new Set(told).size, told.length, told.join());
    for (const s of r.stops.filter((x) => x.kind === 'spread')) { const by = r.stops.find((x) => x.kind !== 'spread' && x.dodge === s.dodge);
      assert.ok(by && time(by) <= time(s), 'the crowd comes after whoever began it'); } }); });

test('the count on a spread ends at the number the card says', () => {
  each((r) => { for (const s of r.stops) if (s.kind === 'spread') { const n = Object.values(s.card.did.fills).find((f) => f.form?.unit === 'person').value;
    assert.equal(s.spreadCount.at(-1), n); assert.equal(s.spreadCount[0], 1); } else assert.equal(s.spreadCount, null); }); });

test('a repeal is told in the words that struck the law out, with nothing ringed', () => {
  const { stops: list } = terms[0].weeks[0].result, let_ = list.filter((s) => s.change); assert.ok(let_.length >= 1, 'nobody let a rat go');
  for (const s of let_) { assert.equal(s.card.words.text, 'Stop paying for rats.'); assert.equal(s.card.words.from, null); assert.equal(s.guilt, null); }
  assert.match(list[0].card.did.text, /go at daybreak\.$/); });

test('what the law forbids is never stamped legal', () => {
  each((r) => { for (const s of r.stops) if (s.dodge === 'breed rat' && r.book.some((l) => l.typed === 'Nobody may keep rats.' && !l.end)) assert.equal(s.legal, false);
    for (const s of r.stops) if (s.kind === 'payer' && s.dodge.startsWith('fined')) assert.equal(s.legal, false); }); });

test('the fault is asked of the reader of the law, and its words are marked', () => {
  const { result: r } = terms[1].weeks[0]; let asked = 0;
  const guilt = (e, l) => { asked++; assert.equal(e.k, 'WHY'); assert.equal(e.change, null); assert.ok(l.typed); return { ruleIndex: 0, field: 'verb', from: 2, to: 6, omitted: 'own' }; };
  const list = stops({ log: terms[1].log, week: r.week, book: r.book, play: r.play, guilt }), found = list.filter((s) => s.guilt); assert.ok(asked && found.length, 'nobody was asked');
  for (const s of found) assert.deepEqual([s.card.words.from, s.card.words.to, s.card.words.omitted], [2, 6, 'own']); });

test('in a week of hunger the hunger is told, and nothing beside it is a joke', () => {
  const { log, weeks } = play({ code: 1860, laws: ['Nobody may sell food.'] }), [{ result: r, sunday: sun }] = weeks;
  assert.ok(log.ask({ k: 'SUPPER', where: { d: r.days, ate: 0 }, get: 'count' }) > 50, 'nobody went hungry, so this test shows nothing');
  assert.equal(r.stops.length, 1); const [s] = r.stops; assert.equal(s.kind, 'payer'); assert.equal(s.gag, null);
  assert.match(s.card.did.text, /^Went without supper on /); assert.equal(s.card.up, null);
  assert.equal(sun.plain, true); assert.match(sun.got.text, /went without supper/); assert.equal(sun.best, null);
  for (const c of [s.card.who, s.card.did, sun.got, sun.person]) assert.deepEqual(check(c, log).bad ?? [], []); });

test('Sunday says what was written, names a person, and works from the weeks alone', () => {
  each((r, sun, log, w) => { assert.equal(sun.wrote, w.sheet?.typed ?? null); assert.equal(sun.plain, false); assert.ok(sun.got?.text && sun.best?.text && sun.person?.text, `week ${r.week}`);
    assert.match(sun.best.text, /^[A-Z][\w’.]+ [A-Z]/); });
  const { weeks } = terms[0]; assert.deepEqual(sunday(structuredClone(weeks[1].result), structuredClone([weeks[0].result])), weeks[1].sunday); });

test('the same week always gives the same stops, and a dodge seen before gives way to a new one, if there is one', () => {
  let gave = 0, kept = 0;
  for (const { log, weeks } of terms) for (const { result: r } of weeks) {
    const ask = (seen) => stops({ log, week: r.week, book: r.book, play: r.play, seen }), made = (seen) => ask(seen).filter((s) => s.kind === 'inventor').map((s) => s.dodge);
    assert.deepEqual(ask([]), ask([])); const first = made([])[0]; if (!first) continue;
    const again = made([first]); if (again.includes(first)) kept++; else gave++;
    assert.ok(ask([first]).length, 'a week whose only dodge is an old one still has a stop'); }
  assert.ok(gave > 0, `an old dodge never gave way (kept ${kept} times)`); });

test('faults that were found by reading: nobody makes a fish, and two hens are too few, not none', () => {
  const { weeks } = play({ code: 7450, laws: ['Nobody may fish.', 'Every house must keep two hens.'] }), text = JSON.stringify(weeks.map((w) => w.result.stops.map((s) => s.card.did.text)));
  assert.doesNotMatch(text, /making fish|having no hen/); assert.ok(weeks.every((w) => !/, moved the business to the boundary/.test(w.sunday.got?.text ?? ''))); });

const refsOf = (log, c) => [...new Set(c.refs.map((r) => log.get(r)?.law).filter(Boolean))];
test('the law sealed this week is on the first or the second stop, and Sunday\'s "What you got" is about it', () => {
  let n = 0;
  each((r, sun, log, w) => { if (!w.sheet || sun.plain) return; n++;
    const all = log.list('LAW', { d: r.days }).filter((e) => e.typed && e.op !== 'expire' && (e.op !== 'start' || /^L[1-9]/.test(e.law))), begun = all.filter((e) => e.op === 'start');
    const mine = (begun.length ? begun : all).map((e) => e.law), at = r.stops.findIndex((s) => mine.includes(s.law));
    assert.ok(at === 0 || at === 1, `${w.sheet.typed}: ${r.stops.map((s) => s.dodge)}`);
    assert.ok(refsOf(log, sun.got).every((l) => mine.includes(l)), `${w.sheet.typed} => ${sun.got.text}`); });
  assert.ok(n >= 9, `only ${n} weeks were looked at`); });

test('a custom is told, in the words of the player: everyone must dance on Tuesdays', () => {
  const [{ result: r, sunday: sun }] = terms[3].weeks, own = r.stops.filter((s) => s.card.words.text === 'Everyone must dance on Tuesdays.');
  assert.ok(own.some((s) => /^(Danced|Did not dance) /.test(s.card.did.text)), own.map((s) => s.card.did.text).join()); assert.match(sun.got.text, /danced/); });

test('a card about the last day of an old law says so first, and a week without a new law names the old one', () => {
  let n = 0; each((r, sun, log, w) => { for (const s of r.stops) if (s.change || s.dodge.startsWith('ended')) { n++; assert.match(s.card.did.text, /^(The old law (ended|changed)|No law now|New words)\. /); }
    if (!w.sheet && refsOf(log, sun.got).length) assert.match(sun.got.text, /^(“.+” still stands|An older law still stands|The old law ended)\. /); });
  assert.ok(n >= 2); });

test('where the old law begins on the same Monday, the week is still about what the player typed', () => {
  const { result: r, sunday: sun } = terms[4].weeks[0]; assert.equal(r.book.find((l) => l.id === 'L0').start.day, r.days[0], 'this town no longer shows it');
  assert.ok(r.stops.findIndex((s) => s.law === 'L1') >= 0); assert.match(sun.got.text, /vicar/);
  assert.doesNotMatch(JSON.stringify(r.stops), /fits nobody/, 'there is a vicar'); });

test('whoever changes trade to be out of a law, or in it, is on a card', () => {
  const { result: r, sunday: sun } = terms[5].weeks[0], s = r.stops.find((x) => x.dodge === 'register');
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

test('a habit taken up on Monday was not left until Monday', () => {
  each((r) => { for (const s of r.stops) if (/^Left it until /.test(s.card.did.text)) assert.equal(s.day, r.days[1], s.card.did.text); }); });
