// Penalties that are not a plain fine (sim/penalties.js): each does what it says, each is feared for its own reason, each has a way round it,
// and all of it is the same town twice over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromShort, validateRule } from '../../game/clerk/rules.js';
import { AX } from '../../game/sim/data.js';
import { forkTown } from '../../game/sim/engine.js';
import { runs } from '../../game/sim/features.js';
import { dread } from '../../game/sim/penalties.js';
import { SEEDS, lawsOf, live, quiet } from './proof.mjs';

const under = (short, seed = 1) => { const t = forkTown(quiet(seed)); t.enact(lawsOf(short, 'L1', t).laws); return t; };
/** Somebody does it, and is seen. */
const caught = (t, verb, r, { g = 'ale', n = 2, price = 3, place = t.stalls, payer = r, side = 0 } = {}) => {
  const i = t.names.indexOf(g); t.rnd = () => 0; try { t.commit(verb, r, i, i, n, price, place, 0, 0, payer, side); } finally { delete t.rnd; } };
const hand = (t) => t.R.find((r) => r.job >= 0 && !r.named && r.house >= 0 && r.friends.length && r.money > 20);
const owner = (t, kind = 'tavern') => { const f = t.F.find((x) => x.kind.kind === kind && !t.R[x.purse].named && t.R[x.purse].friends.length); return [t.R[f.purse], f]; };
const ale = (t) => t.names.indexOf('ale'), days = (t, n) => { for (let i = 0; i < n; i++) t.run(1 / 7); };

test('jail: off the streets, unpaid, fed by the town, and only while there is a bed', () => {
  const t = under('ban sell ale pen=jail:3'), r = hand(t), purse = r.money; caught(t, 'sell', r); assert.equal(r.jail, 3); assert.equal(r.money, purse);
  t.run(1 / 84); assert.equal(r.act, AX.jail);
  for (const x of t.R) if (x !== r && t.R.filter((y) => y.jail > 0).length < 8) x.jail = 9;
  const s = t.R.find((x) => !(x.jail > 0)); caught(t, 'sell', s); assert.equal(s.jail, 0, 'the cells are full');
});
test('forfeit: what is for sale goes to the store, or to whoever the law names; the let house to those who live in it', () => {
  const t = under('ban sell ale pen=seize'), [o, f] = owner(t), a = ale(t); f.stock[a] = 30.5; const had = t.store[a], coins = o.money;
  caught(t, 'sell', o, { place: f.place }); assert.equal(f.stock[a], 0.5); assert.equal(t.store[a], had + 30); assert.equal(o.money, coins);
  const u = under('ban sell ale pen=seize>poor'), [p, k] = owner(u), poor = () => u.R.filter((r) => r !== p && r.money < 60).reduce((s, r) => s + r.stock[a], 0);
  k.stock[a] = 30; const was = poor(); caught(u, 'sell', p, { place: k.place }); assert.equal(poor(), was + 30);
  const v = under('cap rent house amt=6c pen=seize>victim'), x = v.H.find((h) => h.owner >= 0 && h.folk.length > 1 && !h.folk.includes(h.owner)), home = v.doorOf(x), lord = v.R[x.owner];
  v.slot = x.rhour; caught(v, 'let', lord, { g: 'lodging', n: 1, price: 90, place: home }); v.slot = 0;
  assert.ok(v.H.some((h) => v.doorOf(h) === home && h.folk.includes(h.owner) && h.owner !== lord.id && !quiet(1).H[h.id].folk.includes(quiet(1).H[h.id].owner)));
});
test('a limit takes only what is over it', () => {
  const t = under('cap own ale amt=3i pen=seize'), r = hand(t), a = ale(t); r.stock[a] = 9; caught(t, 'hold', r, { n: 9, place: t.book.home(r) }); assert.equal(r.stock[a], 3);
});
test('the stocks: a day out of doors, for the neighbours to enjoy, and custom goes; but not from a house people drink in', () => {
  const t = under('ban sell ale pen=shame'), [o] = owner(t, 'bakery'), [p, inn] = owner(t); caught(t, 'sell', o); caught(t, 'sell', p); assert.equal(o.stocks, t.day);
  for (let h = 0; h < 5; h++) t.stepSlot(); const shop = t.F.find((f) => f.purse === o.id), was = [shop.pot, inn.pot], [j] = [...o.ties].find(([, a]) => a < 0) ?? [-1], glad = t.R[j]?.trust;
  t.stepSlot(); assert.equal(o.act, AX.idle); assert.equal(o.shamed, 1); assert.ok(shop.pot < was[0] && inn.pot > was[1]); if (glad !== undefined) assert.ok(t.R[j].trust >= glad - 1);
  const u = under('ban sell ale pen=shame'), l = u.book.laws.at(-1), r = hand(u), fear = (x) => dread(u.book, l, Object.assign(r, x), r), all = r.friends;
  const upright = fear({ honesty: 1, friends: [1, 2, 3, 4] }), bold = fear({ honesty: 0.1, friends: [] }); assert.ok(upright > 3 * bold); r.friends = all; assert.ok(dread(u.book, l, owner(u)[0], owner(u)[0]) < upright);
});
test('town work: the poor do it, the rich send somebody', () => {
  const t = under('ban sell ale pen=labour:3'), r = hand(t); r.money = 20; caught(t, 'sell', r); assert.equal(r.toil, t.day + 3);
  const store = t.store.reduce((a, b) => a + b, 0); for (let h = 0; h < 9; h++) t.stepSlot(); assert.ok(t.store.reduce((a, b) => a + b, 0) > store, 'the gang brings something in');
  const u = under('ban sell ale pen=labour:3'), rich = hand(u), idle = u.R.filter((x) => x.job < 0 && x.firm < 0 && x.id !== u.constable); rich.money = 900; rich.sloth = 1; assert.ok(idle.length); for (const x of idle) { x.money = 5; x.ties.delete(rich.id); }
  caught(u, 'sell', rich); assert.equal(rich.toil, -1); assert.ok(rich.money < 900); const sent = idle.find((x) => x.toil > 0); assert.ok(sent && sent.money > 5);
});
test('a lost job is a job lost, and the owner of a shop has none', () => {
  const t = under('ban sell ale pen=dismiss'), r = hand(t), f = t.F[r.job], l = t.book.laws.at(-1), [o] = owner(t); assert.equal(dread(t.book, l, o, o), 0); assert.ok(dread(t.book, l, r, r) > 0);
  caught(t, 'sell', r); assert.equal(r.job, -1); assert.ok(!f.staff.includes(r.id));
});
test('a shut shop opens again when its time is up, or as soon as there is another name for the door', () => {
  let fronts = 0; for (const seed of SEEDS) for (const kind of ['tavern', 'bakery']) {
    const t = under('ban sell ale pen=close:7', seed), [o, f] = owner(t, kind); caught(t, 'sell', o, { place: f.place }); assert.ok(f.open.every((x) => !x)); days(t, 1);
    if (f.paper === f.purse) assert.ok(f.open.every((x) => !x), 'shut under that name'); days(t, 5); if (f.paper !== f.purse) { fronts++; assert.ok(f.open.some((x) => x)); }
    days(t, 5); assert.ok(f.open.some((x) => x), `${seed} ${kind} never opened again`); }
  assert.ok(fronts > 0, 'nobody thought of a name');
});
test('an exile has no work, no roof and no business in town; friends take them in; the law struck out, they are free', () => {
  const t = under('ban sell ale pen=banish'), r = hand(t); caught(t, 'sell', r); assert.deepEqual([r.exile, r.job, r.house, r.home], ['L1.1', -1, -1, 3]);
  let hidden = 0; for (let h = 0; h < 14 * 12; h++) { t.stepSlot(); if (r.house >= 0) hidden++; assert.equal(r.job, -1); assert.ok(r.act !== AX.sell && r.act !== AX.work); }
  assert.ok(hidden > 0, 'nobody had a bed for them'); t.enact([]); days(t, 1); assert.equal(r.exile, ''); assert.equal(r.post, false);
});
test('whoever lent a name takes the punishment, and thinks twice about the friendship', () => {
  const t = under('ban sell ale pen=jail:3'), [o, f] = owner(t), l = t.book.laws.at(-1), friend = t.R[o.friends[0]]; assert.ok(dread(t.book, l, friend, o) < dread(t.book, l, o, o));
  f.paper = friend.id; const tie = t.bond(friend, o); caught(t, 'sell', friend, { place: f.place, payer: o }); assert.equal(friend.jail, 3); assert.equal(o.jail, 0); assert.ok(t.bond(friend, o) < tie);
});
test('fear is personal: the cells are a bed and a supper to some, and full cells frighten nobody', () => {
  const t = under('ban steal pen=jail:3'), l = t.book.laws.at(-1), r = hand(t), cost = dread(t.book, l, r, r); assert.ok(cost > 20);
  t.book.full = true; assert.ok(dread(t.book, l, r, r) < cost / 4); t.book.full = false; Object.assign(r, { job: -1, house: -1, money: 1, hunger: 2, honesty: 0.1 }); assert.ok(dread(t.book, l, r, r) < 0);
});
test('fines by share, in kind, and to somebody', () => {
  const t = under('ban sell ale pen=fine:50%'), r = hand(t); r.money = 100; const chest = t.treasury; caught(t, 'sell', r, { n: 4, price: 5 }); assert.equal(r.money, 90); assert.equal(t.treasury, chest + 10);
  const u = under('ban sell ale pen=fine:2i~cake'), s = hand(u), c = u.names.indexOf('cake'); s.stock[c] = 1; s.money = 50; const price = u.street[c]; caught(u, 'sell', s); assert.equal(s.stock[c], 0); assert.ok(Math.abs(s.money - (50 - price)) < 1e-9);
  const v = under('ban steal pen=fine:200%>victim'), th = hand(v), f = v.F.find((x) => x.kind.kind === 'bakery' && x.purse !== th.id), own = v.R[f.purse]; th.money = 100; const before = own.money;
  v.book.laws[0].enforce = 1; caught(v, 'steal', th, { g: 'bread', n: 3, price: 4, place: f.place }); assert.equal(th.money, 76); assert.equal(own.money, before + 24);
});
test('short wages: the owner did it, whatever name is on the slip, and the hand has the fine', () => {
  const t = under('floor pay amt=20c/day pen=fine:200%>victim'), r = hand(t), boss = t.R[t.F[r.job].purse], had = r.money; boss.money = 500;
  caught(t, 'work', r, { g: 'coin', n: 1, price: 3, place: t.F[r.job].place, payer: boss, side: 1 }); assert.equal(r.money, had + 6); assert.equal(boss.money, 494);
});
test('a ladder: one step for each time this person was caught', () => {
  const t = under('ban sell ale pen=warn,fine:6,jail:3'), r = hand(t), l = t.book.laws.at(-1); r.money = 100; assert.equal(dread(t.book, l, r, r), 0); caught(t, 'sell', r); assert.deepEqual([r.money, r.jail], [100, 0]);
  assert.equal(dread(t.book, l, r, r), 12); caught(t, 'sell', r); assert.deepEqual([r.money, r.jail], [88, 0]); caught(t, 'sell', r); assert.equal(r.jail, 3); assert.equal(hand(t).caught.size <= 1, true);
});
test('a reward makes people talk, and only about the law that offers it', () => {
  let more = 0; for (const seed of SEEDS) { const n = (s) => live(seed, s, { days: 14, told: true }).log, a = n('ban loiter h=22-6 pen=fine:3'), b = n('ban loiter h=22-6 pen=fine:3 rew=10');
    const told = (x) => x.list('REPORT', { law: 'L1' }).length / Math.max(1, x.list('OFFENCE', { law: 'L1' }).filter((e) => !e.seen).length); if (told(b) > 1.1 * told(a)) more++;
    assert.equal(b.list('CLAIM', { law: 'L1' }).length > 0, true); assert.equal(a.list('CLAIM', { law: 'L1' }).length, 0); }
  assert.ok(more >= 3, `${more} of 4`);
});
test('strangers do their time ashore with an empty purse', () => {
  const t = under('ban drink ale pen=jail:2'); t.startCrisis({ id: 'fleet', weeks: 2, dials: { crowd: 5, purse: 30 } }); const s = t.strangers[0]; s.money = 30; caught(t, 'buy', s); assert.equal(s.money, 0);
  days(t, 1); assert.ok(s.money <= 0); days(t, 3); assert.ok(s.kept === 0);
});
const MANY = ['ban sell ale pen=close', 'ban loiter h=22-6 pen=labour', 'require own cat amt=1i pen=shame', 'ban work d=sun pen=banish', 'cap own goose amt=1i pen=seize>poor', 'ban loiter h=22-6 pen=warn,jail:1 rew=4'];
test('written down or not, forked or not, the town is the same', () => {
  for (const s of MANY) { const a = live(2, s, { told: true }).t; assert.equal(a.hash(), live(2, s).t.hash(), s);
    const t = forkTown(quiet(2)); t.enact(lawsOf(s, 'L1', t).laws); days(t, 5); const f = forkTown(t); days(t, 9); days(f, 9); assert.equal(f.hash(), t.hash(), s); }
});
test('the log: every coin of the chest has a reason, and nothing but money is called a fine', () => {
  for (const s of [...MANY, 'ban loiter h=22-6 pen=fine:50%>poor', 'ban loiter h=22-6 pen=fine:2i~cake']) {
    const t = forkTown(quiet(3)), was = t.treasury, { t: u, log } = live(3, s, { told: true }), sum = log.list('TREASURY').reduce((n, e) => n + (e.sum ?? 0), 0); assert.ok(Math.abs(u.treasury - was - sum) < 1e-6, s);
    for (const e of log.list('FINE', { law: 'L1' })) assert.ok(e.sum > 0 && e.paid <= e.sum + 1e-9, s); if (!s.includes('fine')) assert.equal(log.list('FINE', { law: 'L1' }).length, 0, s); }
});
test('four laws with penalties of every kind do not slow the week', () => {
  const laws = MANY.slice(0, 4).flatMap((s, i) => lawsOf(s, `L${i + 1}`).laws), ms = [1, 2].map((s) => live(s, null, { laws }).ms); console.log(`${ms.map(Math.round)} ms of CPU a week`); assert.ok(Math.min(...ms) < 900, `${ms}`);
});
test('what has nothing to bite on is refused, and named', () => {
  const ok = (s) => { const r = fromShort(s)[0]; assert.deepEqual(validateRule(r), [], s); return runs(r).ok; };
  for (const s of ['ban work pen=seize', 'ban loiter h=22-6 pen=close', 'require own cat pen=seize', 'ban work pen=fine:6>victim', 'ban sell ale pen=fine:6>thief', 'ban sell ale pen=fine:2i~dog', 'ban steal who=thief pen=jail', 'tax sell ale amt=1c to=poor', 'ban sell ale rew=2i~cake']) assert.ok(!ok(s), s);
  for (const [s, note] of [['ban work pen=seize', /nothing to take/], ['ban loiter h=22-6 pen=close', /no shop to shut/], ['ban work pen=fine:6>victim', /who was wronged/], ['ban sell ale pen=fine:2i~dog', /cannot collect/]]) assert.match(lawsOf(s).left.join(), note, s);
});
