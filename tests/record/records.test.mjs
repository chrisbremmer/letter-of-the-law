// node --test "tests/record/*.test.mjs"   The recorder keeps to section 7 of CONTRACTS.md, and the log answers as section 8.2 says.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { createLog, createRecords, FIELDS, nullRecorder } from '../../game/sim/records.js';
import { logSlice, stops } from '../fixtures/small.mjs';

const clock = (day = 21, slot = 0) => ({ day, slot, names: ['coin', 'grain', 'bread', 'rat'] });
const read = (rec, ...weeks) => createLog(weeks.map((w) => rec.week(w)));

test('every kind of section 7.3 can be called on both recorders, with every field it lists', async () => {
  const doc = await readFile(new URL('../../CONTRACTS.md', import.meta.url), 'utf8'), part = doc.slice(doc.indexOf('### 7.3'), doc.indexOf('### 7.4'));
  const kinds = [...part.matchAll(/^\| ([A-Z]+) \|/gm)].map((m) => m[1]).filter((k) => k !== 'HEAR');
  assert.equal(kinds.length, 54); assert.deepEqual([...kinds].sort(), Object.keys(FIELDS).sort());
  const none = nullRecorder(), rec = createRecords(clock(21, 4), { strict: true });
  assert.equal(none.on, false); assert.equal(rec.on, true); none.when('dawn'); assert.equal(none.set(1, {}), 0);
  assert.deepEqual(none.week(3), { week: 3, events: [], tables: {} });
  for (const k of kinds) {
    const f = Object.fromEntries(FIELDS[k].map((c) => [c, 1])); assert.equal(none[k.toLowerCase()](f), 0);
    assert.ok(rec[k.toLowerCase()](f), k); }
  const log = read(rec, 1); for (const k of kinds) assert.equal(log.ask({ k, get: 'count' }), 1, k);
  assert.throws(() => rec.release({ who: 1, god: 'rat' }), /RELEASE has no field god/);
});

test('ids count up from 1 and refs find both stores', () => {
  const t = clock(21, 4), rec = createRecords(t);
  assert.equal(rec.release({ who: 0, good: 3, n: 24, spot: 18, home: 46 }), 1); assert.equal(rec.sale({ seller: 1, buyer: -12, made: 2, named: 'cake', n: 2, price: 4.1, spot: 10, covert: true }), 'SALE:1:0');
  assert.equal(rec.gift({ from: 1, to: 2, good: 2, n: 1 }), 2);
  const log = read(rec, 1);
  assert.deepEqual(log.get('E1'), { id: 1, k: 'RELEASE', d: 21, s: 4, who: 0, good: 'rat', n: 24, spot: 18, home: 46 });
  const { price, ...row } = log.get('SALE:1:0'); assert.ok(Math.abs(price - 4.1) < 1e-6);
  assert.deepEqual(row, { k: 'SALE', ref: 'SALE:1:0', id: 0, d: 21, s: 4, slot: 4, seller: 1, buyer: 205, made: 'bread', named: 'cake', n: 2, spot: 10, covert: 1, law: null });
  for (const ref of ['E9', 'SALE:1:1', 'SALE:2:0', 'NONE:1:0', 'x']) assert.equal(log.get(ref), null);
});

test('dawn is stamped 3, an hour set for one deal is kept, and a week that ended is Sunday night', () => {
  const t = clock(28, 0), rec = createRecords(t), hour = (id, w) => { const e = read(rec, w).get(`E${id}`); return [e.d, e.s]; };
  const law = rec.law({ law: 'L1', op: 'start' }); rec.when('dawn'); const dawn = rec.release({ who: 1 }); t.slot = 6; const deal = rec.gift({ from: 1, to: 2 }); t.slot = 0; rec.when();
  const night = rec.release({ who: 2 }), paid = rec.ledger({ who: 1, law: 'L1', sum: 2, total: 2 }), trust = rec.trust({ who: 1, old: 60, new: 58 });
  rec.when('dusk'); const last = rec.job({ who: 3, daysWorked: 4 }); rec.when(); const own = rec.release({ who: 4, d: 23, s: 9 });
  assert.deepEqual([law, dawn, deal, night].map((id) => hour(id, 2)), [[28, 0], [28, 3], [28, 6], [28, 0]]);
  assert.deepEqual([paid, trust, last, own].map((id) => hour(id, 1)), [[27, 11], [27, 11], [27, 11], [23, 9]]);
  assert.equal(read(rec, 2).ask({ k: 'RELEASE', get: 'last', of: 'who' }), 1, 'order is by hour, not by id');
});

test('week numbers follow the base day', () => {
  const t = clock(0, 5), five = createRecords(t), ten = createRecords(t, { base: 7 }); five.release({ who: 1 }); ten.release({ who: 1 });
  assert.equal(five.week(-2).events.length, 1); assert.equal(ten.week(0).events.length, 1);
  assert.equal(read(five, -2).ask({ get: 'term', where: { d: 27 }, of: 'week' }), 1); assert.equal(read(ten, 0).ask({ get: 'term', of: 'base' }), 7);
});

test('kinds that add up do so, and the rest stay apart', () => {
  const t = clock(22, 3), rec = createRecords(t);
  rec.larder({ food: 'bread', made: 3 }); rec.larder({ food: 2, eaten: 1 }); rec.larder({ food: 'bread', made: 2 }); rec.larder({ food: 'fish', landed: 9 });
  const one = rec.treasury({ sum: -4, why: 'bounty', law: 'L0', who: 7 }); assert.equal(rec.treasury({ sum: -6, why: 'bounty', law: 'L0', who: 7 }), one);
  assert.equal(read(rec, 1).get(`E${one}`).who, 7); rec.treasury({ sum: -2, why: 'bounty', law: 'L0', who: 8 }); const balance = rec.treasury({ balance: 1600 });
  rec.source({ who: 0, good: 'rat', born: 2 }); rec.source({ who: 0, good: 'rat', born: 3, caught: 1 });
  rec.trust({ who: 5, delta: -4, why: 'hunger' }); rec.trust({ who: 5, delta: -0.4, why: 'vermin' }); rec.trust({ who: 6, delta: -0.5, why: 'vermin' }); assert.equal(rec.trust({ who: 6, delta: 0, why: 'vermin' }), 0);
  t.slot = 4; rec.treasury({ sum: 1, why: 'bounty', law: 'L0', who: 7 });
  const log = read(rec, 1), ask = (k, get, of, where) => log.ask({ k, get, of, where });
  assert.deepEqual([ask('LARDER', 'count'), ask('LARDER', 'sum', 'made'), log.get('LARDER:1:0').eaten], [2, 5, 1]);
  assert.deepEqual([log.get(`E${one}`).sum, log.get(`E${one}`).who, ask('TREASURY', 'count', 'sum'), ask('TREASURY', 'sum', 'sum'), ask('TREASURY', 'last', 'balance')], [-12, null, 2, -11, 1600]);
  assert.equal(log.get(`E${balance}`).sum, undefined);
  assert.deepEqual([ask('SOURCE', 'count'), ask('SOURCE', 'sum', 'born'), ask('SOURCE', 'sum', 'caught')], [1, 5, 1]);
  assert.deepEqual([ask('TRUST', 'count'), ask('TRUST', 'sum', 'delta', { who: 5 }), ask('TRUST', 'sum', 'delta', { who: -1, why: 'vermin' })], [2, -4, -0.9]);
});

test('what the ship pays is a price with the ship as seller', () => {
  const rec = createRecords(clock(22, 4), { strict: true }); rec.price({ seller: 1, made: 'bread', named: 'cake', price: 4 }); rec.price({ ship: true, good: 'cat', price: 9 });
  assert.equal(read(rec, 1).ask({ k: 'PRICE', where: { seller: -2, made: 'cat' }, get: 'last', of: 'price' }), 9);
});

test('ask: ranges, lists of people, order, nth, sums of two queries, and nothing found', () => {
  const t = clock(21, 4), rec = createRecords(t); for (const [day, who, n] of [[23, 3, 5], [21, 10, 2], [22, 5, 7]]) { t.day = day; rec.release({ who, good: 'rat', n, spot: 4 }); }
  const log = read(rec, 1), q = (get, of, where, more) => log.ask({ k: 'RELEASE', where, get, of, ...more });
  assert.equal(q('sum', 'n', { d: [21, 22] }), 9); assert.equal(q('sum', 'n', { who: [3, 10] }), 7, 'two people, not three to ten');
  assert.deepEqual([q('first', 'who'), q('last', 'who'), q('nth', 'who', {}, { n: 2 }), q('nth', 'who', {}, { n: 4 }), q('nth', 'who', {}, { n: 0 })], [10, 3, 5, null, null]);
  assert.deepEqual([q('max', 'n'), q('min', 'n'), q('distinct', 'spot'), q('first')], [7, 2, 1, 'E2']); assert.equal(q('count', undefined, { good: ['rat', 'cat', 'hen'], week: 1 }), 3);
  assert.deepEqual([q('count', undefined, { who: 99 }), q('sum', 'n', { who: 99 }), q('first', 'n', { who: 99 }), log.ask({ k: 'SALE', get: 'max', of: 'price' })], [0, 0, null, null]);
  const a = { k: 'RELEASE', get: 'sum', of: 'n' }, b = { k: 'RELEASE', get: 'count' }, zero = { k: 'GIFT', get: 'count' };
  assert.deepEqual(['minus', 'plus', 'over'].map((get) => log.ask({ get, a, b })), [11, 17, 14 / 3]); assert.equal(log.ask({ get: 'over', a, b: zero }), null);
  assert.deepEqual([log.ask({ get: 'person', where: { who: 0 }, of: 'name' }), log.ask({ get: 'place', where: { spot: 3 }, of: 'name' }), log.ask({ get: 'person', where: { who: 262 }, of: 'name' })], ['Nessa Crake', 'Hook Street', null]);
});

test('list: the same where as a query, whole records, in order of time, from both stores and several weeks', () => {
  const t = clock(28, 4), rec = createRecords(t);
  for (const [day, slot, who, good] of [[28, 4, 1, 'rat'], [21, 9, 2, 'rat'], [21, 3, 3, 'rat'], [22, 3, 4, 'cat']]) { t.day = day; t.slot = slot; rec.release({ who, good, n: who }); rec.sale({ seller: who, buyer: 9, made: good, n: who }); }
  const log = read(rec, 2, 1), { list } = log, who = (where) => list('RELEASE', where).map((e) => e.who);
  assert.deepEqual([who(), who({ good: 'rat' }), who({ d: [21, 27] }), who({ who: [1, 3] }), who({ week: 2 }), who({ good: 'pig' })], [[3, 2, 4, 1], [3, 2, 1], [3, 2, 4], [3, 1], [1], []]);
  assert.equal(list('RELEASE')[0], log.get('E3')); assert.deepEqual(list('SALE', { made: 'rat' }).map((r) => r.seller), [3, 2, 1]);
  assert.deepEqual(list('SALE', { d: 22 }), [log.get('SALE:1:2')]); assert.deepEqual(list('FINE'), []);
  for (const where of [{}, { good: 'rat' }, { n: [2, 3] }]) assert.deepEqual(list('RELEASE', where).map((e) => `E${e.id}`),
    Array.from({ length: log.ask({ k: 'RELEASE', where, get: 'count' }) }, (_, i) => log.ask({ k: 'RELEASE', where, get: 'nth', n: i + 1 })), 'as nth steps');
});

test('LAW says what kinds of rule it holds, and an ending says what ended', () => {
  const t = clock(21, 0), rec = createRecords(t, { strict: true }), rules = ['bounty', 'ban'], law = (op, f) => rec.law({ law: 'L1', op, ...f });
  law('start', { do: rules }); rules.push('tax'); t.day = 28; law('suspend'); t.day = 35; law('amend', { do: ['cap'] }); t.day = 42; law('repeal', { do: [] });
  rec.law({ law: 'L2', op: 'repeal' }); rec.law({ law: 'L1', op: 'amend' }); rec.law({ law: 'L1', op: 'expire' });
  const log = read(rec, 1, 2, 3, 4), n = (where) => log.ask({ k: 'LAW', where, get: 'count' });
  assert.deepEqual(log.list('LAW').map((e) => e.do), [['bounty', 'ban'], ['bounty', 'ban'], ['cap'], ['cap'], undefined, undefined, undefined], 'and nothing is guessed');
  assert.deepEqual([n({ do: 'bounty' }), n({ do: ['cap', 'tax'] }), n({ do: 'cap', op: 'repeal' }), n({ do: 'tax' })], [2, 2, 1, 0]);
  assert.deepEqual(log.ask({ get: 'law', where: { law: 'L1' }, of: 'do' }), ['cap']);
});

test('the recorder never lends its arrays, and keeps what the town had then', () => {
  const t = clock(21, 4), rec = createRecords(t), folk = [1, 2]; const id = rec.house({ home: 3, folk, beds: 4 }); folk.push(9); rec.money({ who: 1, coins: 5 });
  const a = rec.week(1), b = rec.week(1); assert.deepEqual(a.events[0].folk, [1, 2]); assert.notEqual(a.tables.MONEY.coins.buffer, b.tables.MONEY.coins.buffer);
  structuredClone(a, { transfer: [a.tables.MONEY.coins.buffer] }); a.events[0].beds = 99;
  assert.equal(read(rec, 1).get('MONEY:1:0').coins, 5); assert.equal(read(rec, 1).get(`E${id}`).beds, 4);
});

test('late records: set() within the week, RERUN after it, and weeks packed long ago', () => {
  const t = clock(21, 4), rec = createRecords(t), id = rec.lend({ from: 1, to: 2, good: 'cat', n: 1, outSlot: 4 }); rec.sleep({ who: 1, slot: 0, spot: 3 });
  assert.equal(rec.set(id, { backDay: 21, backSlot: 7 }), id); const log = read(rec, 1); assert.equal(log.get(`E${id}`).backSlot, 7); assert.equal(rec.set(id, { backSlot: 9 }), 0);
  t.day = 28; t.slot = 0; const late = rec.rerun({ law: 'L1', who: 0, measure: 'coin', with: 62, without: 0, d: 27, s: 11 }); log.add(rec.week(1));
  assert.equal(log.get(`E${late}`).with, 62); assert.equal(log.ask({ k: 'LEND', get: 'count' }), 1);
  t.day = 42; rec.sleep({ who: 1, slot: 1, spot: 3 }); assert.equal(rec.sleep({ who: 2, d: 21, slot: 2, spot: 5 }), 'SLEEP:1:1');
  assert.deepEqual([read(rec, 1).get('SLEEP:1:0').spot, read(rec, 1).get('SLEEP:1:1').spot], [3, 5]);
});

test('laws and people, over several weeks', () => {
  const t = clock(7, 0), rec = createRecords(t); rec.law({ law: 'L0', op: 'start', typed: 'Two shillings for every rat.', oldText: '', newText: 'Two shillings for every rat.' });
  t.day = 21; rec.law({ law: 'L0', op: 'repeal', typed: 'Stop paying for rats.', oldText: 'Two shillings for every rat.', newText: '' });
  for (const [day, sum, total] of [[14, 60, 60], [21, 58, 118]]) { t.day = day; rec.ledger({ who: 0, law: 'L0', sum, total }); rec.ledger({ who: 0, law: 'L2', sum: -5, total: -5 * (day / 7 - 1) }); }
  t.slot = 3; rec.lend({ from: 4, to: 0, good: 'cat', n: 1 }); rec.move({ who: 9, from: 0, to: 12, already: [3] }); rec.move({ who: 9, from: 1, to: 12, already: [0] }); rec.firm({ firm: 1, op: 'front', paper: 0, purse: 6, from: 2 });
  const log = read(rec, -1, 0, 1), law = (of) => log.ask({ get: 'law', where: { law: 'L0' }, of }), p = log.person(0);
  assert.deepEqual([law('text'), law('start'), law('end'), law('typed')], ['Two shillings for every rat.', 7, 21, 'Stop paying for rats.']);
  assert.deepEqual([p.ledger, p.made, p.lost], [{ L0: 118, L2: -10 }, 118, 10]); assert.deepEqual(p.items.map((e) => e.k), ['LEND', 'MOVE', 'FIRM']);
});

test('the hand-made week reads the same through the log, table rows included', () => {
  const log = createLog([logSlice()]), d = [21, 27];
  assert.equal(log.ask({ k: 'RELEASE', where: { good: 'rat', d }, get: 'sum', of: 'n' }), 41); assert.equal(log.ask({ k: 'RELEASE', where: { good: 'rat', d }, get: 'distinct', of: 'who' }), 13);
  assert.equal(log.ask({ k: 'LOSS', get: 'sum', of: 'n' }), 108); assert.equal(log.get('SUPPER:1:1').giver, 9);
  for (const s of stops()) for (const c of Object.values(s.card)) for (const f of Object.values(c?.fills ?? {})) assert.equal(log.ask(f.q), f.as === 'name' ? f.text : f.value, f.text);
});
