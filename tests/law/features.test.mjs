// The four proofs of lab/clerk/ENGINE.md for every feature on the list in sim/features.js, in the real engine: the act changes, the law
// is named as the reason, a use of it that touches nobody changes nothing, and four such laws do not slow the week.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromShort, needs, validateRule } from '../../game/clerk/rules.js';
import { SPOTS, spotMask } from '../../game/sim/data.js';
import { forkTown } from '../../game/sim/engine.js';
import { HAVE, done, runs } from '../../game/sim/features.js';
import { SEEDS, breeders, lawsOf, live, moves, quiet, scarce } from './proof.mjs';

const did = (verb, good) => (e) => (e.verb === verb && (!good || e.good === good) && e.r.id >= 0 ? e.qty : 0), at = (e, ...keys) => (spotMask(keys) >> (e.place >> 2 & 31) & 1) || (spotMask(keys) >> (e.place >> 7 & 31) & 1),
  night = (e) => e.slot === 11 || e.slot < 3, shop = (e) => e.r.firm >= 0 && e.t.F[e.r.firm].retail;
/** feature: [the law, the act it is about, whether there should be less of it, the towns if not quiet ones] */
const LAWS = {
  scope: ['ban sell ale un.who=shopkeeper pen=fine:60', (e) => (shop(e) ? 0 : did('sell', 'ale')(e)), true],
  streets: ['ban open at=net_lane,cod_row pen=fine:60', (e) => e.verb === 'operate' && at(e, 'cod_row', 'net_lane'), true],
  each: ['require own cat amt=1i#household pen=fine:20', did('buy', 'cat'), false],
  relative: ['cap rent house amt=50%@now pen=fine:60', (e) => (e.verb === 'let' ? e.price : 0), true],
  raise: ['ban raise bread pen=fine:60', (e) => (shop(e) ? did('sell', 'bread')(e) * e.price : 0), true, scarce],
  duty: ['require catch rat amt=3i/week pen=fine:10', did('gather', 'rat'), false],
  gauge: ['cap work amt=4h/day pen=fine:10', did('work'), true],
  be: ['ban loiter h=22-6 pen=fine:20', (e) => e.verb === 'work' && night(e), true],
  age: ['ban work who=elder pen=fine:20', (e) => e.verb === 'work' && e.r.age >= 60, true],
  sentence: ['ban sell ale pen=jail:3', did('sell', 'ale'), true],
  ladder: ['ban sell ale pen=warn,fine:6,jail:3', did('sell', 'ale'), true],
  purse: ['ban sell ale pen=fine:50%>poor rew=2', did('sell', 'ale'), true],
  kind: ['ban sell ale pen=fine:3i~cake', did('sell', 'ale'), true],
  strays: ['ban release rat pen=fine:300', did('release', 'rat'), true, breeders],
};
for (const [f, [short, count, less, town = quiet]] of Object.entries(LAWS)) test(`${f}: ${short}`, () => {
  assert.ok(needs(fromShort(short)[0]).includes(f)); assert.ok(runs(fromShort(short)[0]).ok);
  const m = moves(short, count, { less, towns: SEEDS.map(town) }), say = JSON.stringify(m.rows.map((r) => [r.without, r.with, r.why]));
  assert.ok(m.moved >= 3, `the act does not change: ${say}`); assert.ok(m.named >= 3, `the law is not named: ${say}`);
});

test('every feature on the list has its proof', () => assert.deepEqual([...HAVE].sort(), Object.keys(LAWS).sort()));
test('a law that touches nobody changes nothing, whatever features it needs', () => {
  for (const seed of [1, 2]) {
    const plain = live(seed, null, { laws: [{ id: 'L1', effect: 'ban', on: { verb: ['steal'] }, who: { trade: ['nobody'] }, fine: 9 }] }).t.hash();
    for (const [f, [short]] of Object.entries(LAWS)) { const laws = lawsOf(short).laws.map((l) => ({ ...l, who: { ...l.who, trade: ['nobody'] } })); assert.ok(laws.length); assert.equal(live(seed, null, { laws }).t.hash(), plain, f); } }
});
test('being written down changes nothing, also where a law keeps people from letting beasts go', () => {
  const o = { town: breeders(2), days: 7 }; assert.equal(live(0, LAWS.strays[0], o).t.hash(), live(0, LAWS.strays[0], { ...o, told: true }).t.hash());
});
test('four laws that need features do not slow the week', () => {
  const four = ['duty', 'gauge', 'be', 'scope'].flatMap((f, i) => lawsOf(LAWS[f][0], `L${i + 1}`).laws), ms = [1, 2].map((s) => live(s, null, { laws: four }).ms); console.log(`${ms.map(Math.round)} ms of CPU a week`); assert.ok(Math.min(...ms) < 900, `${ms}`);
});

test('a duty: the hands have done what their shop did', () => {
  const t = forkTown(quiet(1)), f = t.F.find((x) => x.kind.trade === 'weaver' && x.staff.length > 3), hand = t.R[f.staff[0]], boss = t.R[f.paper];
  const l = (short) => { t.enact(lawsOf(short).laws); const x = t.book.laws.at(-1); x.last = new Map([[boss.id, 24]]); return x; };
  assert.equal(done(t, l('require make cloth who=weaver'), hand), 24 / (1 + f.staff.length)); assert.equal(done(t, l('require open who=weaver'), hand), 24); assert.equal(done(t, l('require buy ale'), hand), 0);
  const all = l('require make cloth who=weaver amt=2i/week'), asked = new Set(); all.last.set(boss.id, 48); t.punish = (r) => asked.add(r); for (let i = 0; i < 30; i++) t.settleDuty(all); assert.ok(asked.size > 20 && [...asked].every((r) => r.trade === 'weaver' && !f.staff.includes(r.id)));
});
test('runs() says no to what was tried and only brought fines, and to what translate.js cannot write', () => {
  const ok = (s) => { const r = fromShort(s)[0]; assert.deepEqual(validateRule(r), [], s); return runs(r).ok; };
  for (const s of ['require own cat amt=1i#household', 'cap own chicken amt=1i#household', 'ban sell gin at=square,tavern', 'ban sell drink un.obj=gin&h=18-20', 'ban buy ale who=worker,tenant', 'ban work d=market_day', 'cap raise bread amt=1c', 'require open who=tavernkeeper h=6-10', 'require attend at=home h=20-6',
    'ban buy bread if=qty>2/day', 'ban work who=elder', 'cap sell bread amt=75%@usual', 'ban own chicken at=hook_street', 'ban own chicken at=docks']) assert.ok(ok(s), s);
  for (const s of ['cap own bucket amt=3i#street', 'ration - bread amt=2i/day#household', 'ban own rat who=merchant', 'require breed cat', 'require hire', 'cap sell bread amt=10i/day', 'cap open amt=6h/day', 'ban enter at=tavern', 'require attend at=church d=sun', 'ban work who=child', 'ban sell gin if=age<18', 'ban sell grain if=stock:grain<100',
    'ban raise goods', 'ban release rat un.that=loose', 'ban custom words="walk on the left"', 'ban sell ale is=drunk', 'ban noise at=home', 'subsidise amt=10c/week who=guard', 'ban own chicken at=courthouse', 'cap hire amt=3p']) assert.ok(!ok(s), s);
});
