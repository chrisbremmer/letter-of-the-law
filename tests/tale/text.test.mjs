// node --test "tests/tale/*.test.mjs"   Money, numbers, names, hours: the printers of story/text.js against VOICE.md and DESIGN section 1.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ROSTER } from '../../game/data/roster.js';
import { ACTIONS, SPOTS } from '../../game/sim/data.js';
import { OBJ } from '../../game/clerk/words.js';
import * as T from '../../game/story/text.js';
import { did } from '../../game/story/claims.js';

const table = (f, pairs) => { for (const [x, want] of pairs) assert.equal(f(...[x].flat()), want, `${f.name}(${JSON.stringify(x)})`); };

test('numbers: words to twelve, figures from 13, words in speech and at the start of a sentence', () => {
  table(T.spell, [[0, 'zero'], [12, 'twelve'], [31, 'thirty-one'], [40, 'forty'], [100, 'a hundred'], [170, 'a hundred and seventy'],
    [203, 'two hundred and three'], [1004, 'a thousand and four'], [1700, 'one thousand seven hundred'], [120000, 'a hundred and twenty thousand']]);
  table(T.number, [[12, 'twelve'], [13, '13'], [1700, '1,700'], [0, 'none'], [[31, { speech: true }], 'thirty-one'], [[13, { open: true }], 'Thirteen']]);
  table(T.count, [[[1, 'person'], 'one person'], [[13, 'person', { open: true }], 'Thirteen people'], [[0, 'rat'], 'no rats'], [[2, 'loaf of bread'], 'two loaves of bread']]);
  table(T.plural, [['goose', 'geese'], ['house', 'houses'], ['family', 'families'], ['day', 'days']]);
  for (let n = 1; n < 3000; n++) assert.match(T.spell(n), /^[a-z]+([ -][a-z]+)*$/);
});

test('money: a coin is sixpence', () => {
  table(T.money, [[0, 'nothing'], [1, 'sixpence'], [2, 'one shilling'], [5, 'two shillings and sixpence'], [118, '59 shillings'], [1998, '999 shillings'],
    [[62, { speech: true }], 'thirty-one shillings'], [-60, 'minus 30 shillings'], [0.4, 'twopence'], [0.05, 'less than a penny'], [62.9999999, '31 shillings and sixpence']]);
  table(T.moneyShort, [[5, '2s 6d'], [1600, '800s'], [3000, '1,500s'], [1, '6d'], [0, '0s'], [-60, '−30s'], [[60, { sign: true }], '+30s'], [[-60, { sign: true }], '−30s']]);
  for (let n = 0; n < 2000; n++) { // every whole sum is exact, both ways of printing it
    const [, s = 0, d = 0] = /^(?:([\d,]+)s)? ?(?:(\d+)d)?$/.exec(T.moneyShort(n)); assert.equal(Number(String(s).replace(',', '')) * 2 + d / 6, n);
    assert.equal(/sixpence$/.test(T.money(n)), n % 2 === 1); }
});

test('a counter never shows a mark that has not been reached', () => {
  table(T.purse, [[1600, '800s'], [1607, '803s'], [-1, '−1s'], [0.4, '0s']]);
  table(T.trust, [[39.97, '39'], [40, '40'], [39.9999999999, '40']]);
  table(T.breadDays, [[1.98, '1.9 days'], [2, '2 days'], [1, '1 day'], [0, '0 days']]);
});

test('people, for every id the log can hold', () => {
  table(T.nameOf, [[0, 'Nessa Crake'], [5, 'Rev. Tobit Lusk'], [-1, 'the town'], [-2, 'the ship'], [-9, 'nobody'], [262, 'a sailor']]);
  table(T.firstName, [[5, 'Tobit'], [0, 'Nessa']]); assert.equal(T.introduce(0), 'Nessa Crake, rat catcher');
  assert.deepEqual(T.pronouns(0), { he: 'she', him: 'her', his: 'her' });
  for (let id = 0; id < 263; id++) assert.ok(T.nameOf(id) && T.roleOf(id), String(id));
  for (const p of ROSTER) assert.ok(['he', 'she'].includes(p.pro), p.name);
});

test('hours, days and weeks', () => {
  assert.deepEqual([...Array(12).keys()].map((s) => T.hour(s)), ['midnight', 'two in the morning', 'four in the morning', 'six in the morning', 'eight in the morning',
    'ten in the morning', 'noon', 'two in the afternoon', 'four in the afternoon', 'six in the evening', 'eight at night', 'ten at night']);
  assert.equal(T.hour(3, { dawn: true }), 'daybreak'); assert.equal(T.hour(4, { dawn: true }), 'eight in the morning'); assert.equal(T.hour(15), 'six in the morning');
  assert.equal(T.clock(4), '8 am'); assert.equal(T.clock(6), 'noon');
  assert.equal(T.weekday(21), 'Monday'); assert.equal(T.weekday(27), 'Sunday');
  assert.deepEqual([0, 13, 20, 21, 55].map((d) => T.weekOf(d, 21)), [-2, -1, 0, 1, 5]); assert.deepEqual([0, 7].map((d) => T.weekOf(d, 7)), [0, 1]);
  table(T.weeks, [[1, 'a week'], [3, 'three weeks']]);
});

test('every place, good and act has words, and goods read as the clerk reads them', () => {
  for (const s of SPOTS) assert.match(T.place(s.id, { at: true }), /^(past|on|in|at) \S/);
  assert.equal(T.place(3, { at: true }), 'on Hook Street'); assert.equal(T.address({ street: 4, number: 9 }), '9 Well Lane');
  const mine = { chicken: 'hen' };
  for (const [k, o] of Object.entries(OBJ)) { if (o.goods?.length !== 1 || ['flour', 'water', 'fire', 'coin'].includes(k)) continue;
    const g = mine[k] ?? k; assert.equal(g, o.goods[0]); assert.equal(T.goodName(g), o.many, k);
    assert.equal(T.goods(1, g), `one ${o.unit[0]}`); assert.equal(T.goods(2, g), `two ${o.unit[1]}`); }
  assert.equal(T.goods(40, 'coin'), '20 shillings');
  for (const a of ACTIONS) assert.doesNotMatch(did(a, 'rat'), new RegExp(`#|^${a}$`), a);
});

test('quoting the player: exact, eight words at most, and never able to hide or turn text', () => {
  table(T.quote, [['Two shillings for every rat.', 'Two shillings for every rat'], ['No noise after eight at night. Fine: 100 shillings.', 'No noise after eight at night'],
    ['Stop paying. Every house must keep a cat.', 'Stop paying. Every house must keep a cat'], ['no\n geese\tplease', 'no geese please'], ['', ''],
    ['a \u202Eevil law', 'a evil law'], ['every one of you must stop doing that right now', 'every one of you must stop doing that…']]);
  for (const nasty of ['x'.repeat(400), '😀'.repeat(200), '. . . . . . . . . .', 'a '.repeat(200)]) {
    const q = T.quote(nasty); assert.ok([...q].length <= 60 && q.split(' ').length <= 8 && q.isWellFormed(), q); }
});

test('print reaches every kind, and refuses what it cannot print', () => {
  const sample = { law: 'No geese', good: 'rat' };
  for (const as of T.KINDS_OF_FILL) assert.ok(T.print(as, sample[as] ?? 4), as);
  for (const v of [null, undefined, NaN]) assert.equal(T.print('money', v), null);
  assert.equal(T.print('constructor', 1), null); assert.equal(T.print('law', 'no geese.', { open: true }), 'no geese');
  assert.equal(T.print('count', 24, { good: 'rat' }), '24 rats'); assert.equal(T.print('place', 9, { at: true, open: true }), 'At the tavern');
});
