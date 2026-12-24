// The four proofs of lab/clerk/ENGINE.md for every feature on the list in sim/features.js, in the real engine: the act changes, the law
// is named as the reason, a use of it that touches nobody changes nothing, and four such laws do not slow the week.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromShort, needs, settle, validateRule } from '../../game/clerk/rules.js';
import { SPOTS, spotMask } from '../../game/sim/data.js';
import { forkTown } from '../../game/sim/engine.js';
import { HAVE, done, runs } from '../../game/sim/features.js';
import { factsOf, translateAll } from '../../game/sim/translate.js';
import { devLaws } from './rules.mjs';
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
  custom: ['require wear hat pen=fine:20', did('wear'), false],
  state: ['require carry weapon at=market pen=fine:20', did('carry'), false],
  cost: ['cap sell bread amt=90%@cost pen=fine:60', (e) => (shop(e) ? did('sell', 'bread')(e) * e.price : 0), true],
  property: ['cap own house amt=2i pen=fine:60', did('lend', 'lodging'), false],
};
for (const [f, [short, count, less, town = quiet]] of Object.entries(LAWS)) test(`${f}: ${short}`, () => {
  assert.ok(needs(fromShort(short)[0]).includes(f)); assert.ok(runs(fromShort(short)[0]).ok);
  const m = moves(short, count, { less, towns: SEEDS.map(town) }), say = JSON.stringify(m.rows.map((r) => [r.without, r.with, r.why]));
  assert.ok(m.moved >= 3, `the act does not change: ${say}`); assert.ok(m.named >= 3, `the law is not named: ${say}`);
});

test('every feature on the list has its proof', () => assert.deepEqual([...HAVE].sort(), [...Object.keys(LAWS), 'name', 'wages', 'other'].sort()));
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

test('four laws about habits, places, gifts and counts do not slow the week', () => {
  const four = ['ban insult pen=fine:12', 'cap gather at=tavern amt=4p', 'subsidise - bread amt=1i/day who=poor', 'cap sell bread amt=20i/day'].flatMap((x, i) => lawsOf(x, `L${i + 1}`).laws), ms = [1, 2].map((s) => live(s, null, { laws: four }).ms); console.log(`${ms.map(Math.round)} ms of CPU a week`); assert.ok(Math.min(...ms) < 900, `${ms}`);
  const o = { days: 7, laws: four }; assert.equal(live(1, null, o).t.hash(), live(1, null, { ...o, told: true }).t.hash());
});
test('a duty: the hands have done what their shop did', () => {
  const t = forkTown(quiet(1)), f = t.F.find((x) => x.kind.trade === 'weaver' && x.staff.length > 3), hand = t.R[f.staff[0]], boss = t.R[f.paper];
  const l = (short) => { t.enact(lawsOf(short).laws); const x = t.book.laws.at(-1); x.last = new Map([[boss.id, 24]]); return x; };
  assert.equal(done(t, l('require make cloth who=weaver'), hand), 24 / (1 + f.staff.length)); assert.equal(done(t, l('require open who=weaver'), hand), 24); assert.equal(done(t, l('require buy ale'), hand), 0);
  const all = l('require make cloth who=weaver amt=2i/week'), asked = new Set(); all.last.set(boss.id, 48); t.punish = (r) => asked.add(r); for (let i = 0; i < 30; i++) t.settleDuty(all); assert.ok(asked.size > 20 && [...asked].every((r) => r.trade === 'weaver' && !f.staff.includes(r.id)));
});
const HABIT = (verb) => (e) => (e.verb === verb ? e.qty : 0);
test('habits: whoever has one leaves it off, keeps it for the dark or takes it elsewhere, as the law bites', () => {
  let less = 0, dark = 0, refrain = 0; for (const s of SEEDS) {
    const free = live(s, 'ban insult pen=fine:0', { days: 7, count: HABIT('insult') }).n, open = live(s, 'ban insult pen=fine:6', { days: 7, told: true, count: (e) => (e.verb === 'insult' && !e.covert ? 1 : 0) }), quietly = live(s, 'ban insult pen=fine:6', { days: 7, count: (e) => (e.verb === 'insult' && e.covert ? 1 : 0) }).n;
    assert.ok(free > 30, `${free}`); if (open.n + quietly < 0.7 * free) less++; dark += quietly; refrain += open.log.list('WHY', { law: 'L1' }).filter((e) => e.act === 'refrain').length; }
  assert.ok(less >= 3 && dark > 0 && refrain >= 20, `${less} ${dark} ${refrain}`);
});
test('being somewhere: a banned door empties, a crowd is thinned, and a summons fills the church', () => {
  const at9 = (e) => e.verb === 'roam' && at(e, 'tavern'); let doors = 0, crowds = 0, called = 0; for (const s of SEEDS.slice(0, 3)) {
    const free = live(s, 'ban enter at=tavern pen=fine:0', { days: 7, count: at9 }).n, shut = live(s, 'ban enter at=tavern pen=fine:20', { days: 7, count: at9 }).n; if (shut < 0.8 * free) doors++;
    if (live(s, 'cap gather at=tavern amt=4p pen=fine:20', { days: 7, count: at9 }).n < 0.9 * free) crowds++;
    const sunday = live(s, 'require attend at=church d=sun pen=fine:20', { days: 7, told: true, count: (e) => e.verb === 'attend' && at(e, 'church') }); if (sunday.n > 150 && sunday.log.list('WHY', { law: 'L1' }).some((e) => e.act === 'attend')) called++; }
  assert.deepEqual([doors, crowds, called], [3, 3, 3]);
});
test('a gate: the law holds only while the shelves are low or the price is high', () => {
  const grain = did('buy', 'bread'); for (const s of [1, 2]) {
    const plain = live(s, null, { days: 7, laws: [{ id: 'L1', effect: 'ban', on: { verb: ['steal'] }, who: { trade: ['nobody'] }, fine: 9 }] }).t.hash(); assert.equal(live(s, 'ban buy bread if=stock:bread<1', { days: 7 }).t.hash(), plain); assert.equal(live(s, 'ban buy bread if=price:grain>40', { days: 7 }).t.hash(), plain);
    assert.ok(live(s, 'ban buy bread if=stock:bread<5000 pen=fine:60', { days: 7, count: grain }).n < 0.8 * live(s, null, { days: 7, count: grain }).n); }
});
test('conditions about one person: what they own, how long they worked, how old they are', () => {
  const t = forkTown(quiet(1)), bites = (short) => { t.enact(lawsOf(short, 'L1', t).laws); return t.R.filter((r) => t.book.laws.some((l) => l.statute === 'L1' && t.book.covers(l, r, 0))); };
  const cats = bites('ban own chicken if=owns:cat'); assert.ok(cats.length > 0 && cats.length < 203 && cats.every((r) => t.held(r, t.names.indexOf('cat')) > 0));
  const old = bites('ban work if=age>60'); assert.ok(old.length > 5 && old.every((r) => r.age > 60)); assert.ok(bites('ban buy gin if=hours<4').every((r) => r.worked < 2));
});
test('a condition on what somebody owns holds in every trade, where the engine asks about nobody in particular', () => {
  for (const s of ['ban buy bread if=owns:cat', 'ban sell ale if=owns:cat', 'tax buy ale amt=1c if=owns:grain>3', 'ban work un.if=owns:cat']) assert.ok(Number.isFinite(live(1, s, { days: 7 }).t.treasury), s);
});
test('practice laws that run live through a week, with the same town whether or not it is written down', () => {
  const all = devLaws().map((l) => l.accept.find((a) => a.every((r) => runs(r).ok))).filter(Boolean); assert.ok(all.length > 240, `${all.length}`);
  for (let i = 0; i < all.length; i += 14) { const { laws } = translateAll(all[i].map((r) => settle(r).rule), { id: 'L1', facts: factsOf(quiet(1)) }), o = { laws, days: 7 }; assert.equal(live(1, null, o).t.hash(), live(1, null, { ...o, told: true }).t.hash(), JSON.stringify(all[i])); }
});
test('nobody is under eighteen: a law about children says so and changes nothing', () => {
  for (const s of ['ban work who=child', 'ban sell gin who=child pen=jail', 'ban work if=age<12', 'require attend at=courthouse who=child']) { const x = lawsOf(s); assert.equal(x.laws.length, 0, s); assert.match(x.absent, /no children/, s); }
});
test('gifts: whoever it is worth the walk to comes for them, the town pays, and what is not eaten is money', () => {
  const eats = (e) => (e.verb === 'buy' && (e.good === 'bread' || e.good === 'cake') ? e.qty : 0); let less = 0; for (const s of SEEDS.slice(0, 3)) {
    const a = live(s, null, { days: 7, count: eats }).n, b = live(s, 'subsidise - bread amt=1i/day', { days: 7, count: eats, told: true }), got = b.log.list('CLAIM', { law: 'L1' });
    assert.ok(got.length > 100 && b.log.list('WHY', { law: 'L1' }).some((e) => e.act === 'soup')); if (b.n < 0.9 * a) less++; }
  assert.ok(less >= 2, `${less}`);
});
test('a bounty in goods is paid in goods, and the books still balance', () => {
  for (const s of [1, 2]) { const x = live(s, 'bounty surrender rat amt=1i~ale', { days: 7, told: true }), gifts = x.log.list('GIFT').filter((e) => e.good === 'ale' && e.from === -1); assert.ok(gifts.length > 3, `${gifts.length}`);
    const kept = x.log.list('TREASURY').reduce((n, e) => n + (e.sum ?? 0), 0); assert.ok(Math.abs(quiet(s).treasury + kept - x.t.treasury) < 1, `${quiet(s).treasury} ${kept} ${x.t.treasury}`); }
});
test('a shop counts what it sells, bakes and opens, and stops at the limit when the next one is not worth the fine', () => {
  const over = (short, verb, n) => { const m = new Map(), x = live(1, short, { days: 7, told: true, count: (e) => { if (e.verb === verb && !e.covert && (verb === 'operate' || e.label === 'bread')) { const k = `${e.r.id} ${e.t.day}`; m.set(k, (m.get(k) ?? 0) + e.qty); } return 0; } }); return [[...m.values()].filter((q) => q > n).length / m.size, x.log.list('WHY', { law: 'L1' }).length]; };
  for (const [short, verb, n] of [['cap sell bread amt=20i/day', 'sell', 22], ['cap make bread amt=20i/day', 'make', 20], ['cap open amt=6h/day', 'operate', 3]]) {
    const [free] = over(`${short} pen=fine:0`, verb, n), [stiff, why] = over(`${short} pen=fine:60`, verb, n); assert.ok(free > 0.25 && stiff < 0.4 * free && why > 0, `${short}: ${free} ${stiff} ${why}`); }
});
test('smuggling: a stiff penalty keeps people from it, and says so', () => {
  let less = 0, named = 0; for (const s of SEEDS) { const t = forkTown(quiet(s)), tax = lawsOf('tax import goods amt=4c', 'L9', t).laws; t.enact(tax); t.run(2); const o = { town: t, days: 14, count: (e) => ((e.verb === 'import' || e.verb === 'export') && e.covert ? e.qty : 0) };
    const a = live(0, null, { ...o, laws: tax }).n, b = live(0, null, { ...o, told: true, laws: [...tax, ...lawsOf('ban smuggle pen=fine:300', 'L1', t).laws] }); if (b.n < 0.6 * a) less++; if (b.log.list('WHY', { law: 'L1' }).length) named++; }
  assert.ok(less >= 3 && named >= 3, `${less} ${named}`);
});
test('a tax for the poor reaches the poor', () => {
  for (const s of [1, 2]) { const x = live(s, 'tax sell ale amt=1s to=poor', { days: 7, told: true }), w = x.t.lastPaid.get('L1'); assert.ok(w && w.n > 5, JSON.stringify(w)); assert.ok(x.t.treasury > quiet(s).treasury - 400); }
});
test('a reward for telling on one kind of law is paid for that kind alone', () => {
  const told = (short) => live(1, short, { days: 14, told: true }).log.list('CLAIM', { law: 'L1' }).length, both = (about) => lawsOf(`bounty report amt=3c about=${about}`).laws; void told;
  const n = (about) => { const t = live(1, null, { days: 14, told: true, laws: [...lawsOf('ban own cat pen=fine:6', 'L2').laws, ...both(about)] }); return t.log.list('REPORT').filter((e) => e.paid >= 6).length; };
  assert.ok(n('own') > 0); assert.equal(n('smuggle'), 0);
});
test('what nobody here could do is said, and changes nothing', () => {
  for (const s of ['cap own shop amt=1i', 'ban own chicken at=courthouse', 'ban own chicken at=street', 'ban carry chicken at=courthouse', 'require pay', 'ban work is=unpaid', 'ban drink ale if=age<16']) { const x = lawsOf(s); assert.ok(runs(fromShort(s)[0]).ok, s); assert.equal(x.laws.length, 0, s); assert.match(x.absent, /full compliance/, s); }
});
test('runs() says no to what was tried and only brought fines, and to what translate.js cannot write', () => {
  const ok = (s) => { const r = fromShort(s)[0]; assert.deepEqual(validateRule(r), [], s); return runs(r).ok; };
  for (const s of ['require own cat amt=1i#household', 'cap own chicken amt=1i#household', 'ban sell gin at=square,tavern', 'ban sell drink un.obj=gin&h=18-20', 'ban buy ale who=worker,tenant', 'ban work d=market_day', 'cap raise bread amt=1c', 'ban enter at=tavern', 'require attend at=church d=sun', 'ban work who=child', 'ban own rat who=merchant', 'ban sell grain if=stock:grain<100',
    'ban custom words="walk on the left"', 'cap hire amt=3p', 'require open who=tavernkeeper h=6-10', 'require attend at=home h=20-6',
    'ban buy bread if=qty>2/day', 'ban work who=elder', 'cap sell bread amt=75%@usual', 'ban own chicken at=hook_street', 'ban own chicken at=docks']) assert.ok(ok(s), s);
  for (const s of ['cap own bucket amt=3i#street', 'ration - bread amt=2i/day#household', 'require breed cat', 'require hire', 'ban enter at=home', 'require gather at=square',
    'ban raise goods', 'ban release rat un.that=loose', 'ban sell ale is=drunk', 'ban noise at=home', 'require own cat at=shop', 'require own food', 'require give house', 'require give food at=courthouse d=fri', 'require sell grain at=granary', 'require give coin who=employer d=fri', 'require work who=guard at=docks', 'ban work is=drunk']) assert.ok(!ok(s), s);
});
