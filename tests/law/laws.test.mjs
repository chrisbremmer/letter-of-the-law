// The law book: what it accepts, what it makes of an act, and that it still agrees with the lab's book it was ported from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import data from '../../lab/economy/data.mjs';
import { LawBook as LabBook, VERBS as SHARED } from '../../lab/economy/laws.mjs';
import { LawBook, validate, where, errand, MAX_LAWS, VERBS, EFFECTS } from '../../game/sim/laws.js';
import { H, runs, HAVE } from '../../game/sim/features.js';
import { SPOTS, spotMask } from '../../game/sim/data.js';
import { fromShort } from '../../game/clerk/rules.js';

const goods = Object.keys(data.GOODS), G = (k) => goods.indexOf(k);
const person = (o) => ({ id: 1, trade: 'baker', money: 50, job: 1, firm: -1, house: 1, home: 0, lets: 0, honesty: 0.5, daring: 0.5, wary: 0, ...o });
const law = (id, effect, verb, o = {}) => { const { good, noise, ...r } = o; return { id, effect, on: { verb, ...(good && { good }), ...(noise && { noise }) }, ...r }; };
const book = (laws, base = 0, day = 0) => { const B = new LawBook(data); B.set(laws, base, day); B.newDay(day); return B; };
const ask = (B, verb, good, { who = person(), qty = 1, price = 4, slot = 5, place = 1, covert = 0, mask = 0 } = {}) => B.assess(verb, who, G(good), qty, price, slot, place, covert, 0, who, 0, mask);
const random = (x) => (n) => (x = x * 48271 % 2147483647) % n;

test('agrees with the lab book on 30,000 random questions', () => {
  const rnd = random(12345), pick = (a) => a[rnd(a.length)]; let touched = 0;
  for (let k = 0; k < 60; k++) {
    const laws = Array.from({ length: 1 + rnd(12) }, (_, i) => {
      const l = { id: 'f' + i, effect: pick(EFFECTS), on: { verb: [pick(SHARED), pick(SHARED)] }, amount: pick([0, 1, 5, 20, 500]), limit: rnd(5), over: rnd(3), fine: pick([0, 10, 100, 500]) };
      if (rnd(3)) l.on.good = [pick(goods), pick(goods)]; if (!rnd(4)) l.place = pick(data.PLACES).name; if (!rnd(4)) l.when = { from: rnd(12) * 2, to: 24 }; if (!rnd(5)) l.days = [rnd(7), rnd(7)];
      if (!rnd(4)) l.who = { trade: [pick(['baker', 'fisher'])] }; if (!rnd(4)) l.exempt = { moneyUnder: 50 }; if (!rnd(4)) l.period = pick(['day', 'week']); return l;
    });
    const A = new LabBook(data), B = new LawBook(data), base = rnd(3); for (const x of [A, B]) { x.set(laws, base, 0); x.newDay(k % 7); }
    for (let i = 0; i < 500; i++) {
      const m = pick(laws), verb = rnd(4) ? pick(m.on.verb) : pick(SHARED), g = rnd(4) && m.on.good ? G(pick(m.on.good)) : rnd(goods.length), who = person({ id: rnd(4), trade: pick(['baker', 'fisher', 'smith']), money: rnd(100), honesty: rnd(10) / 10 });
      const off = pick([-1, -1, -2, -3, base + rnd(laws.length)]), only = base + rnd(laws.length), a = [verb, who, g, rnd(6), rnd(20), rnd(13) - 1, rnd(4), rnd(2), rnd(5), who, rnd(2)];
      const [x, y] = [A, B].map((b) => { b.off = off < base && off >= 0 ? -1 : off; b.only = only; b.bits = 0; const r = b.assess(...a); if (i % 3 === 0) b.use(verb, who, g, 1, a[5], a[6]); return [r.money, r.illegal, r.penalty, r.push, r.cap, r.floor, r.maxQty, r.touched, r.main, b.bits, b.owing(who, a[6]), b.marks(verb, g), b.near(verb, g)]; });
      if (x[7]) touched++; assert.deepEqual(y, x);
    }
  }
  assert.ok(touched > 3000, `only ${touched} touched a law`);
});

test('what is accepted', () => {
  const S = { verb: ['sell'] }, ok = [law('a', 'subsidy', ['surrender'], { good: ['rat'], amount: 600 }), law('a', 'ban', ['sell'], { fine: 1998, statute: 'L3', spots: spotMask(['square', 'tavern']) }),
    law('a', 'ban', ['hold'], { good: ['goose'], over: 1, each: 'household' }), law('a', 'ban', ['sell'], { exempt: [{ trade: ['baker'] }, { good: ['gin'], when: { from: 20, to: 24 } }, { role: ['tenant'], days: [6] }] })];
  for (const l of ok) assert.deepEqual(validate(l, data), []);
  const bad = [null, [], { effect: 'win', on: S }, { effect: 'ban', on: { verb: ['fly'] } }, { effect: 'subsidy', on: S, amount: 2001 }, { effect: 'ban', on: S, fine: 2001 }, { effect: 'ban', on: S, weeks: 2 }, { effect: 'ban', on: S, spots: 1 },
    { effect: 'ban', on: S, spots: 0 }, { effect: 'ban', on: S, spots: 2 ** 20 }, { effect: 'ban', on: S, each: 'household' }, { effect: 'ban', on: { verb: ['hold'] }, each: 'street' }, { effect: 'ban', on: S, exempt: [] }, { effect: 'ban', on: S, exempt: [{}] },
    { effect: 'ban', on: S, exempt: [{ good: ['gold'] }] }, { effect: 'ban', on: S, exempt: { good: ['gin'] } }, { effect: 'ban', on: S, who: { role: ['king'] } }, { effect: 'ban', on: S, who: { constructor: 1 } }, { effect: 'ban', on: { verb: ['sell'], good: ['constructor'] } }, { effect: 'ban', on: S, id: 3 }];
  for (const l of bad) assert.ok(validate(l, data).length, JSON.stringify(l));
});

test('one typed law of several engine laws is one statute: one bit, one charge, switched off whole', () => {
  const B = book([law('poll', 'tax', ['reside'], { amount: 2 }), law('L3.1', 'ban', ['sell'], { good: ['gin'], statute: 'L3' }), law('L3.2', 'ban', ['swap'], { good: ['gin'], statute: 'L3' }), law('L4.1', 'ban', ['breed'], { statute: 'L4' })], 1);
  assert.deepEqual(B.statutes.map((s) => [s.id, s.bit, s.news, s.laws.length]), [['poll', 0, false, 1], ['L3', 1, true, 2], ['L4', 2, true, 1]]);
  assert.equal(B.enacted, 2); assert.equal(B.news, 0b110);
  const a = ask(B, 'swap', 'gin'); assert.equal(a.key, 'L3.2'); assert.equal(a.main, 2); assert.equal(a.touched, 0b10);
  B.off = 1; assert.ok(!ask(B, 'swap', 'gin').illegal && !ask(B, 'sell', 'gin').illegal && ask(B, 'breed', 'rat').illegal); B.off = -1;
  B.off = -3; B.only = 2; assert.ok(!ask(B, 'sell', 'gin').illegal && ask(B, 'breed', 'rat').illegal);
});

test('128 laws fit; the standing order shares a bit when thirty are not enough', () => {
  const many = (n, per, base) => Array.from({ length: n * per }, (_, i) => law(`S${(i / per) | 0}.${i % per}`, 'tax', ['sell'], { amount: 1, statute: `S${(i / per) | 0}` })).concat(base || []);
  const B = book(many(16, 8)); assert.equal(B.laws.length, MAX_LAWS); assert.equal(ask(B, 'sell', 'ale').money, -128); assert.equal(B.bits, 0xffff);
  assert.equal(ask(B, 'sell', 'ale', { mask: [B.laws[5], B.laws[40], B.laws[127]].reduce(errand.add, errand.none()) }).money, -3);
  assert.equal(ask(B, 'sell', 'ale', { mask: errand.none() }).money, 0, 'an empty errand is about no law, not every law');
  const C = book(many(32, 1), 3); assert.deepEqual(C.statutes.slice(0, 4).map((s) => s.bit), [0, 0, 0, 1]); assert.equal(C.statutes.at(-1).bit, 29); assert.equal(C.news & 1, 0);
  assert.throws(() => book(many(33, 1), 3), /too many/); assert.throws(() => book(many(129, 1)), /too many/);
});

test('a law set aside comes back with its licences and fresh counts; an amended one keeps counts only of the same thing', () => {
  const lic = law('L1.1', 'license', ['sell'], { amount: 10, limit: 2 }), rat = (o) => law('L2.1', 'ration', ['buy'], { good: ['bread'], limit: 2, period: 'week', ...o }), B = book([lic, rat()]), r = person();
  B.laws[0].issued++; B.use('buy', r, G('bread'), 2, 5, 1); assert.ok(ask(B, 'buy', 'bread').illegal);
  B.set([lic, rat({ limit: 3 })], 0, 7); assert.ok(!ask(B, 'buy', 'bread').illegal && ask(B, 'buy', 'bread', { qty: 2 }).illegal); assert.equal(B.law('L2.1').since, 0);
  B.set([lic, rat({ good: ['cake'] })], 0, 7); assert.ok(!ask(B, 'buy', 'cake', { qty: 2 }).illegal);
  B.set([], 0, 14); assert.equal(B.law('L1.1'), undefined); B.set([lic, rat()], 0, 21); assert.equal(B.laws[0].issued, 1); assert.ok(!ask(B, 'buy', 'bread', { qty: 2 }).illegal); assert.equal(B.law('L1.1').since, 21);
});

test('a copy is independent, and an old book answers for today', () => {
  const l = law('L0', 'ration', ['buy'], { good: ['bread'], limit: 1, period: 'week' }), B = book([l]), C = B.copy(), r = person(); B.use('buy', r, G('bread'), 1, 5, 1);
  assert.ok(ask(B, 'buy', 'bread').illegal && !ask(C, 'buy', 'bread').illegal);
  const P = B.past([law('L0', 'subsidy', ['surrender'], { good: ['rat'], amount: 4 })], 0); assert.equal(ask(P, 'surrender', 'rat').money, 4);
  B.broke = true; assert.equal(ask(P.follow(B), 'surrender', 'rat').money, 0, 'an empty chest would not have paid the old reward either'); assert.equal(B.laws.length, 1);
});

test('spots: streets, buildings that stand in one, and plain quarters', () => {
  const id = (k) => SPOTS.find((s) => s.key === k).id, B = book([law('a', 'ban', ['sell'], { spots: spotMask(['hook_street', 'tavern']) })]), at = (...p) => ask(B, 'sell', 'ale', { place: where(...p) }).illegal;
  assert.ok(at(1, id('hook_street')) && at(1, id('arch')) && at(0, id('tavern'), id('cod_row')) && at(1, id('workshop'), id('hook_street')));
  assert.ok(!at(1, id('well_lane')) && !at(0, id('bakery'), id('cod_row')));
  assert.ok(at(1), 'a plain quarter counts if a spot of the law lies in it'); assert.ok(!at(0), 'nobody is taken to be inside a building unless told');
  assert.ok(!at(3, 0), 'past the stone there is no law');
  const C = book([law('a', 'subsidy', ['surrender'], { amount: 8, spots: spotMask(['courthouse']) })]); assert.equal(C.doors.surrender[0], where(2, id('courthouse'))); assert.equal(ask(C, 'surrender', 'bucket', { place: C.doors.surrender[0] }).money, 8);
  assert.equal(B.doors.surrender, undefined);
});

test('exceptions as a list: people, things, hours, spots and roles', () => {
  const B = book([law('a', 'ban', ['sell'], { exempt: [{ trade: ['smith'] }, { good: ['ale'], when: { from: 20, to: 24 } }, { days: [6], spots: spotMask(['square']) }, { role: ['tenant'], good: ['bread'] }] })]), free = (g, o) => !ask(B, 'sell', g, o).illegal;
  assert.ok(free('gin', { who: person({ trade: 'smith' }) }) && !free('gin')); assert.ok(free('ale', { slot: 10 }) && !free('ale', { slot: 5 }) && !free('gin', { slot: 10 }));
  assert.ok(!free('gin', { place: where(1, 8) })); B.newDay(6); assert.ok(free('gin', { place: where(1, 8) }) && !free('gin', { place: where(1, 7) }));
  assert.ok(!free('bread', { place: 0 }), 'no town, no roles'); B.town = { H: [null, { owner: 9 }], F: [] }; assert.ok(free('bread', { place: 0 }) && !free('bread', { place: 0, who: person({ house: -1 }) }));
  assert.ok(B.covers(B.laws[0], person(), 1), 'an exception for a thing frees nobody outright'); assert.ok(!B.covers(B.laws[0], person({ trade: 'smith' }), 1)); assert.ok(B.timed.sell && B.laws[0].byTrade);
});

test('a law that counts by the house is seen whole by each, and answered for by one', () => {
  const B = book([law('a', 'require', ['hold'], { good: ['cat'], limit: 1, each: 'household', fine: 20 }), law('b', 'ban', ['hold'], { good: ['goose'], over: 1, each: 'household' }), law('c', 'ban', ['hold'], { good: ['gin'] })]);
  const R = [0, 1, 2, 3].map((id) => person({ id, house: id < 3 ? 0 : -1, stock: goods.map(() => 0) })), said = [];
  const town = B.town = { NG: goods.length, kin: B.kin, R, H: [{ folk: [0, 1, 2], owner: 0 }], F: [], book: B, held: (r, g) => r.stock[g], unit: () => 1, commit: (verb, r, g, label, qty, price, place, covert, noise, payer, side, mask) => { const a = B.assess(verb, r, label, qty, price, -1, place, 0, 0, payer, 0, mask); if (a.illegal) said.push([r.id, goods[g], a.key]); } };
  const visit = (folk) => { said.length = 0; const all = [0, 1, 2].map((i) => B.laws[i]).reduce(errand.add, errand.none()); for (const r of folk) { const left = H.call(town, r, all); assert.deepEqual([0, 1, 2].map((i) => errand.has(left, B.laws[i])), [false, false, true]); } return said.slice(); };
  assert.deepEqual(visit(R.slice(0, 3)), [[0, 'cat', 'a']]); assert.deepEqual(visit([R[3]]), [[3, 'cat', 'a']], 'somebody without a roof is a house of one');
  R[1].stock[G('cat')] = 1; R[0].stock[G('goose')] = 1; R[2].stock[G('goose')] = 2; assert.deepEqual(visit(R.slice(0, 3)), [[2, 'goose', 'b']]);
  assert.ok(!ask(B, 'hold', 'cat', { who: R[0], qty: 0 }).illegal, 'the cat of a housemate will do'); R[1].tag = { [G('cat')]: G('hen') }; assert.ok(ask(B, 'hold', 'cat', { who: R[0], qty: 0 }).illegal, 'but not once it is called a hen');
});

test('errands: join, minus and the ordinary call', () => {
  const l = (i) => ({ i }), a = [l(1), l(33)].reduce(errand.add, errand.none()), b = [l(33), l(99)].reduce(errand.add, errand.none()); a[4] = 1;
  const j = errand.join(a, b), m = errand.minus(a, b); assert.deepEqual([1, 33, 99, 2].map((i) => errand.has(j, l(i))), [true, true, true, false]); assert.deepEqual([errand.has(m, l(1)), errand.has(m, l(33)), m[4]], [true, false, 1]);
  assert.ok(!errand.any(errand.minus(a, a)) && !errand.has(a, l(99)));
});

test('runs answers for the whole rule, and lists what is missing', () => {
  assert.deepEqual(runs(fromShort('ban sell gin')[0]), { ok: true, missing: [] }); assert.ok(HAVE.includes('scope') && HAVE.includes('each'));
  assert.deepEqual(runs(fromShort('ban loiter h=22-6 pen=close')[0]), { ok: false, missing: ['sentence'] }); assert.deepEqual(runs(fromShort('require own cat amt=1i#street')[0]).missing, ['each']);
});

test('the code names no good, tool, trade or place, and uses only arithmetic every browser agrees on', () => {
  const words = [...goods.filter((g) => g !== 'coin'), ...data.RECIPES.map((r) => r.tool), ...data.FIRMS.flatMap((f) => [f.kind, f.trade]), data.LETTING.trade, data.IDLE_TRADE, data.VISITOR, ...data.PLACES.map((p) => p.name), ...SPOTS.map((s) => s.key)];
  for (const f of ['laws.js', 'features.js', 'penalties.js', 'habits.js', 'whereabouts.js', 'dealings.js']) {
    const src = readFileSync(new URL('../../game/sim/' + f, import.meta.url), 'utf8').replace(/list\('[^']*'\)|\.lockup\b/g, '');         // the clerk's acts, some of which are things as well, and what a day in the cells is worth
    assert.deepEqual([...new Set(words.filter((w) => new RegExp(`\\b${w}s?\\b`, 'i').test(src)))], [], f);
    assert.ok(!/Math\.(sin|cos|tan|exp|log|pow|hypot|cbrt|random)|\bDate\b|\bperformance\b/.test(src), f);
  }
});
