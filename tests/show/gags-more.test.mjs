// The gags of wave 2: every log here is made by hand, in the shapes of CONTRACTS 7.3. Each gag needs its record, plays with the right
// people,
// hands back the event that caused it, and is over when the cause is.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fx from '../fixtures/small.mjs';
import { createLog } from '../../game/sim/records.js';
import { ACTIONS } from '../../game/sim/data.js';
import { SITES, HOMES } from '../../game/data/sites.js';
import { POSES } from '../../game/stage/people.js';
import { PROPS } from '../../game/stage/props.js';
import { Builder } from '../../game/stage/builder.js';
import { Rig } from '../../game/stage/rig.js';
import { createSets, THINGS, BLIND } from '../../game/stage/sets-more.js';
import * as routes from '../../game/show/routes.js';
import { createSnapshot, MARKS } from '../../game/show/snapshot.js';
import { createGags, GAGS, GAG_IDS, refOf } from '../../game/show/gags.js';

const act = (a) => ACTIONS.indexOf(a), P = 263, F = 21, MON = 21, SHOP = 256, pose = (n) => Object.keys(POSES).indexOf(n);
const tavern = SITES.find((s) => s.trade === 'tavern').id, bakery = 11, tick = 1 / 30;
/**
 * A log and a playback with only what is given. sales: rows of SALE; hours: rows of HOURS; events: [slot, record]; the refs of a cue are
 * the
 * index of the event, or 'S' and the row. at: [slot, slot, who, place, action] puts somebody somewhere, indoors.
 */
function town({ events = [], sales = [], hours = [], cues = [], at = [], sites = {}, open = [], ship = 0 }, opt = {}) {
  const w = fx.weekResult(), play = w.play, first = 5000, day = (s) => ({ d: MON + Math.floor(s / 12), s: s % 12 });
  w.log.events = events.map(([s, e], i) => ({ id: first + i, ...day(s), ...e })); w.log.events.push({ id: first + events.length,
    k: 'TREASURY', ...day(83), balance: 1 });
  const table = (rows) => { const t = { n: rows.length }; for (const k of Object.keys(rows[0])) if (k !== 'n') t[k] = rows.map((r) =>
    r[k]); return t; };
  w.log.tables = {}; if (sales.length) w.log.tables.SALE = table(sales.map(([s, r]) => ({ d: day(s).d, slot: s % 12, covert: 0, law: '',
    spot: 3, price: 2, ...r, amount: r.n ?? 1 })));
  if (hours.length) w.log.tables.HOURS = table(hours);
  play.firms = { site: new Uint8Array(84 * F).fill(255), open: new Uint8Array(84 * F) }; play.ship = new Uint8Array(84).fill(ship);
    play.act.fill(0); play.at.fill(-1); play.flags.fill(0);
  for (const f in sites) for (let s = 0; s < 84;
    s++) play.firms.site[s * F + Number(f)] = typeof sites[f] === 'function' ? sites[f](s) : sites[f];
  for (const [f, from, to] of open) for (let s = from; s < to; s++) play.firms.open[s * F + f] = 1;
  for (const [from, to, who, place, a = 0] of at) for (let s = from; s < to; s++) { play.at[s * P + who] = place;
    play.act[s * P + who] = a; play.flags[s * P + who] = 1; }
  play.cues = cues.map(([slot, a, c, ref]) => ({ slot, act: act(a), spot: 3, at: -1, good: 0, other: -9, n: 1,
    ref: typeof ref === 'string' ? `SALE:1:${ref.slice(1)}` : `E${first + ref}`, ...c }));
  const log = createLog([w.log]), gags = createGags({ play, log, routes, stops: [], ...opt }), snap = createSnapshot(), pp = snap.people;
    pp.n = P; pp.marks.fill(MARKS.HIDDEN);
  const run = (slot, secs, mode = 'hold', each = () => {}) => { for (let i = 0; i < secs / tick; i++) { snap.beasts.n = 0;
    pp.marks.fill(MARKS.HIDDEN); gags.fill(snap, slot, tick, mode); each(snap); } return rows(); };
  const rows = () => Array.from({ length: snap.sets.n }, (_, i) => ({ gag: GAG_IDS[snap.sets.gag[i]], a: snap.sets.a[i], b: snap.sets.b[i],
    k: snap.sets.k[i], id: snap.sets.id[i] }));
  return { log, play, gags, snap, run, rows, id: (i) => first + i, seen: (w) => !(pp.marks[w] & MARKS.HIDDEN), near: (w, site) =>
    Math.hypot(pp.x[w] - SITES[site].door.x, pp.z[w] - SITES[site].door.z) };
}
const only = (list, gag) => { assert.equal(list.length, 1, JSON.stringify(list)); assert.equal(list[0].gag, gag); return list[0]; };

test('signboard: bread sold as cake wears icing, ale wears a false nose; the tap opens the reason, or else the sale', () => {
  const sell = (made, named, why) => town({ sites: { 0: bakery }, sales: [[17, { seller: 4, buyer: 20, made, named }]], events: why ? [[15,
    { k: 'WHY', who: 4, act: 'relabel', law: 'L1' }]] : [],
    cues: [[17, 'relabel', { who: 4, at: SHOP, other: 20 }, 'S0']] });
  let t = sell('bread', 'cake', true), r = only(t.run(17.3, 4), 'signboard'); assert.equal(r.b, THINGS.indexOf('loaf')); assert.equal(r.a,
    bakery); assert.equal(refOf(r.id), `E${t.id(0)}`);
  assert.ok(t.seen(4) && t.near(4, bakery) < 4 && t.seen(20)); assert.equal(t.run(18.1, 1).length, 0, 'over with the sale');
  t = sell('ale', 'cordial', false); r = only(t.run(17.3, 1), 'signboard'); assert.equal(r.b, THINGS.indexOf('mug') + 32);
    assert.ok(r.id < 0); assert.equal(t.log.get(refOf(r.id)).named, 'cordial');
  assert.equal(sell('bread', 'bread', false).run(17.3, 1).length, 0, 'an honest name is no gag');
});
test('faces: as many as the record has indoors, and only if there are more people than beds', () => {
  const at = HOMES.findIndex((h) => SITES[h.site].house), folk = [30, 31, 32, 33, 34], live = (beds, inside) => town({ events: [[0, {
    k: 'HOUSE', home: at, folk, beds }]], at: folk.slice(0, inside).map((w) => [0, 30, w, at]) });
  const t = live(3, 5), r = only(t.run(17.3, 2), 'faces'); assert.equal(r.b, 5); assert.equal(r.k, 1); assert.equal(refOf(r.id),
    `E${t.id(0)}`);
  assert.equal(live(3, 3).run(17.3, 1).length, 0, 'the others are out'); assert.equal(live(5, 5).run(17.3, 1).length, 0,
    'a bed for everybody');
});
test('barrows: the thing stays with whoever bought it to claim on it, until the claim', () => {
  const t = town({ sales: [[16, { seller: -2, buyer: 40, made: 'rat', named: 'rat', n: 8 }]], events: [[18, { k: 'CLAIM', who: 40,
    good: 'rat', n: 8, law: 'L0', act: 'surrender' }]], cues: [[16, 'resell', { who: 40, n: 8 }, 'S0']] });
  const show = (slot) => { for (let i = 0; i < 20; i++) { t.snap.people.marks.fill(0); t.gags.fill(t.snap, slot, tick, 'hold');
    } return t.rows(); };
  for (const slot of [16.5, 17.5, 18.5]) { const r = only(show(slot), 'barrows'); assert.equal(r.b, 40 + 256 * THINGS.indexOf('rat'));
    assert.equal(refOf(r.id), `E${t.id(0)}`); }
  assert.equal(t.snap.people.prop[40], PROPS.indexOf('barrow')); assert.equal(show(19.5).length, 0); assert.equal(t.run(17.5, 1).length, 0,
    'nobody to be seen, no barrow');
});
test('new name and chalk line: as long as the firm is on paper what it is not, in opening hours', () => {
  const firm = (op, more) => town({ sites: { 0: bakery, 1: bakery }, open: [[0, 16, 21], [0, 40, 45]], events: [[15, { k: 'FIRM', firm: 0,
    op, purse: 4, paper: 50, ...more }], [30, { k: 'FIRM', firm: 0, op: 'back', purse: 4, paper: 4 }]], at: [[12, 84, 4, SHOP]] });
  let t = firm('front'), r = only(t.run(17.3, 3), 'new name'); assert.equal(refOf(r.id), `E${t.id(0)}`); assert.ok(t.seen(4));
    assert.equal(t.run(41.3, 1).length, 0, 'it has its own name back'); assert.equal(firm('front', { paper: 4 }).run(17.3, 1).length, 0);
  t = firm('split', { from: 1 }); only(t.run(17.3, 3), 'chalk line'); assert.ok(t.seen(4)); assert.equal(t.run(23.2, 1).length, 0,
    'at night there is nobody in it');
});
test('back door: whoever sells without the town knowing sits in the barrel, and the customer has the goods', () => {
  const sell = (covert) => town({ sites: { 0: bakery }, sales: [[17, { seller: 4, buyer: 20, made: 'ale', named: 'ale', covert }]],
    cues: [[17, 'covert', { who: 4, at: SHOP, other: 20 }, 'S0']] });
  const t = sell(1), mug = PROPS.indexOf('mug'); let had = 0; t.run(17.3, 11, 'hold', (s) => { had += s.people.prop[20] === mug; });
    only(t.rows(), 'back door'); assert.ok(had > 20); assert.ok(!t.seen(4) && t.seen(20)); assert.equal(sell(0).run(17.3, 1).length, 0);
});
test('procession: the shop walks away from the old door in one line, and once', () => {
  const crew = [41, 42, 43], t = town({ sites: { 0: (s) => (s < 17 ? bakery : 14) }, events: [[17, { k: 'FIRM', firm: 0, op: 'move',
    purse: 4, paper: 4, spot: 3 }]], cues: [[17, 'relocate', { who: 4, at: SHOP }, 0]], at: crew.map((w) => [17, 40, w, SHOP,
    act('work')]) });
  const way = []; t.run(17.3, 5, 'hold', (s) => { if (t.seen(4)) way.push([s.people.x[4], s.people.z[4]]); }); const r = only(t.rows(),
    'procession'); assert.equal(refOf(r.id), `E${t.id(0)}`); assert.ok(crew.includes(r.b));
  assert.ok(Math.hypot(way.at(-1)[0] - way[0][0], way.at(-1)[1] - way[0][1]) > 3); for (let i = 1; i < way.length;
    i++) assert.ok(Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]) < 0.3, 'no jumps');
  assert.equal(t.run(17.4, 14).length, 0);
});
test('round and round: the same thing both ways on one day', () => {
  const at = HOMES.findIndex((h) => SITES[h.site].house && !BLIND.includes(h.site)), sale = (seller, buyer) => [17, { seller, buyer,
    made: 'bread', named: 'bread' }], cue = (who, other, i) => [17, 'circle', { who, other, at }, `S${i}`];
  const t = town({ sales: [sale(40, 41), sale(41, 40)], cues: [cue(40, 41, 0), cue(41, 40, 1)] }), r = only(t.run(17.3, 3),
    'round and round'); assert.equal(r.b, THINGS.indexOf('loaf')); assert.ok(t.seen(40) && t.seen(41));
    assert.equal(t.log.get(refOf(r.id)).k, 'SALE');
  assert.equal(town({ sales: [sale(40, 41)], cues: [cue(40, 41, 0)] }).run(17.3, 1).length, 0, 'one way is trade');
});
test('swap, dark lanterns, in and out: each opens its own record', () => {
  let t = town({ sites: { 0: bakery }, events: [[17, { k: 'SWAP', a: 4, b: 20, gaveGood: 'bread', gaveN: 1, gotGood: '', gotN: 0 }]],
    cues: [[17, 'swap', { who: 4, other: 20, at: SHOP }, 0]] }), r = only(t.run(17.3, 3), 'swap'); assert.equal(refOf(r.id),
    `E${t.id(0)}`); assert.ok(t.seen(4) && t.seen(20));
  const land = (declared) => town({ events: [[13, { k: 'LANDING', who: 30, good: 'gin', n: 6, declared, due: 9 }]], cues: [[13, 'nightrun',
    { who: 30, n: 6 }, 0]] }); t = land(false); const x = t.snap.boats.x[5]; r = only(t.run(13.3, 5), 'dark lanterns');
    assert.equal(refOf(r.id), `E${t.id(0)}`); assert.equal(r.b, 5); assert.ok(x !== undefined);
  assert.equal(land(true).run(13.3, 1).length, 0);
  const job = (gap) => town({ sites: { 0: bakery }, events: [[2, { k: 'JOB', firm: 0, who: 60, op: 'hire' }], [gap, { k: 'JOB', firm: 0,
    who: 60, op: 'dismiss' }]], cues: [[gap, 'dismiss', { who: 4, at: SHOP, other: 60 }, 1]] });
  t = job(27); r = only(t.run(27.3, 1), 'in and out'); assert.equal(r.b, 60); assert.equal(refOf(r.id), `E${t.id(1)}`); let out = 0,
    back = 0; t.run(27.4, 6, 'hold', () => { if (t.seen(60)) out++; else back++; }); assert.ok(out > 30 && back > 10);
});
test('pointing queue: three who swear to what never was; two are not enough, nor are three who tell the truth', () => {
  const swear = (n, truth) => town({ events: [...Array(n)].map((_, i) => [15, { k: 'REPORT', who: 30 + i, about: 30 + (i + 1) % n,
    law: 'L1', paid: 5, true: truth }]), cues: [...Array(n)].map((_, i) => [15, 'falseReport', { who: 30 + i, other: 30 + (i + 1) % n },
    i]) });
  const t = swear(4, false), l = t.run(15.3, 8); assert.equal(l.length, 3, 'a hand for each but the one at the end');
    assert.deepEqual(l.map((r) => t.log.get(refOf(r.id)).who), l.map((r) => r.b)); assert.equal(t.snap.people.pose[30], pose('point'));
  assert.equal(swear(2, false).run(15.3, 1).length, 0); assert.equal(swear(4, true).run(15.3, 1).length, 0);
});
test('dawn lamps: a tavern open at an hour it never was, by choice; nightcaps on the guests', () => {
  const night = (mask, usual) => town({ sites: { 0: tavern }, hours: [{ d: MON + 1, firm: 0, mask, usual }], events: [[3, { k: 'WHY',
    who: 4, act: 'shift', law: 'L1' }]], at: [[12, 16, 4, SHOP], [12, 16, 40, SHOP], [12, 16, 41, SHOP]] });
  const t = night(0b110, 0b11100000), r = only(t.run(13.3, 3), 'dawn lamps'); assert.equal(refOf(r.id), `E${t.id(0)}`);
    assert.ok(t.snap.people.marks[40] & MARKS.NIGHTCAP); assert.ok(!(t.snap.people.marks[4] & MARKS.NIGHTCAP));
    assert.equal(t.snap.sites.lamp[tavern], 255);
  assert.equal(night(0b110, 0b110).run(13.3, 1).length, 0, 'it always was open then');
});
test('one door has one gag, one person is in one of them, and a door that nobody can see has none', () => {
  const both = (site) => town({ sites: { 0: site }, sales: [[17, { seller: 4, buyer: 20, made: 'bread', named: 'cake' }], [17, { seller: 4,
    buyer: 21, made: 'bread', named: 'bread', covert: 1 }]], cues: [[17, 'relabel', { who: 4, at: SHOP, other: 20 }, 'S0'], [17, 'covert',
    { who: 4, at: SHOP, other: 21 }, 'S1']] });
  only(both(bakery).run(17.3, 2), 'signboard'); assert.equal(both(BLIND.at(-1)).run(17.3, 2).length, 0);
});
test('whoever stands idle in front of a gag steps aside, without a jump', () => {
  const t = town({ sites: { 0: bakery }, sales: [[17, { seller: 4, buyer: 20, made: 'bread', named: 'cake' }]], cues: [[17, 'relabel', {
    who: 4, at: SHOP, other: 20 }, 'S0']] }), p = t.snap.people, set = { x: 0, z: 0 };
  t.run(17.3, 1); const d = SITES[bakery].door; let x = null, step = 0; for (const off of [-1.6, -0.9]) {
    p.x[99] = d.x + 1.25 * (off < -1 ? 1 : -1); p.z[99] = d.z + 1.2; }
  for (const sx of [-1.2, 1.2]) { p.x[99] = d.x + sx; p.z[99] = d.z + 1.4; const from = p.x[99]; x = from; for (let i = 0; i < 90; i++) {
    p.marks[99] = 0; p.speed[99] = 0; p.pose[99] = 0; t.gags.fill(t.snap, 17.4, tick, 'hold'); step = Math.max(step,
    Math.abs(p.x[99] - x)); x = p.x[99]; } set.x = Math.max(set.x, Math.abs(x - from)); }
  assert.ok(set.x > 0.6, `${set.x}`); assert.ok(step < 0.1, `${step}`);
});
test('the wood: every piece is there on both kinds of device, stays in its budget, and goes when its gag does', () => {
  // the faces sit in windows that are found by building the house, which the stand-in for three.js cannot do
  for (const [tier, most] of [['high', 450e3], ['phone', 225e3]]) { const b = new Builder(11, 1 << 16), rig = new Rig(20),
    s = createSets(b, rig, { tier }), snap = createSnapshot(); while (s.build(1)); assert.ok(b.n < most, `${tier} ${b.n}`);
    assert.ok(b.pos.subarray(0, b.n * 3).every(Number.isFinite));
    snap.people.marks.fill(0); const n = snap.sets.n = tier === 'phone' ? 12 : 17; for (let i = 0; i < n; i++) {
      snap.sets.gag[i] = i + 17 - n; snap.sets.a[i] = [4, 8, 11, 14, 16, 18][i % 6]; snap.sets.b[i] = 1; snap.sets.id[i] = i + 1;
      snap.sets.k[i] = 0.4; }
    for (let i = 0; i < 30; i++) s.apply(snap, tick, { t: i * tick }); for (let i = 0; i < n; i++) if (snap.sets.gag[i] > 2 &&
      GAG_IDS[snap.sets.gag[i]] !== 'faces') assert.ok(s.root(i), `${tier} ${GAG_IDS[snap.sets.gag[i]]}`);
    snap.sets.n = 0; for (let i = 0; i < 40; i++) s.apply(snap, tick, { t: 2 + i * tick }); assert.ok(s.items.every((q) =>
      q.hidden !== false), tier); }
});
test('every gag says what it needs', () => { for (const g of Object.values(GAGS)) assert.ok(g.needs.length && g.all && g.frame); });
test('the reason is about the very good, was there already, and its law has not ended', () => {
  const sale = (n) => ({ seller: 4, buyer: 20 + n, made: 'ale', named: 'cordial' }), cues = [[29, 'relabel', { who: 4, at: SHOP, other: 20 },
    'S0']], why = (good, law = 'L1') => ({ k: 'WHY', who: 4, act: 'relabel', good, law }), first = bakery;
  const what = (events) => { const t = town({ sites: { 0: first }, sales: [[29, sale(0)]], cues, events });
    return [refOf(only(t.run(29.3, 1), 'signboard').id), t]; };
  let [ref, t] = what([[15, why('ale')], [16, why('gin')]]); assert.equal(ref, `E${t.id(0)}`, 'not the reason for the gin');
  [ref] = what([[15, why('gin')]]); assert.equal(ref, 'SALE:1:0', 'nothing about ale: the sale speaks for itself');
  [ref] = what([[31, why('ale')]]); assert.equal(ref, 'SALE:1:0', 'decided later that day');
  [ref] = what([[15, why('ale')], [24, { k: 'LAW', op: 'repeal', law: 'L1' }]]); assert.equal(ref, 'SALE:1:0', 'the law was gone');
});
test('a stallholder in the market plays the swap and the false name there, two of them side by side in the log', () => {
  const t = town({ sales: [[29, { seller: 4, buyer: 20, made: 'ale', named: 'cordial' }], [29, { seller: 9, buyer: 21, made: 'ale',
    named: 'cordial' }]], cues: [[29, 'relabel', { who: 4, at: -1, spot: 7, other: 20 }, 'S0'], [29, 'relabel', { who: 9, at: -1, spot: 7,
    other: 21 }, 'S1']] });
  assert.deepEqual(t.gags.at(29).map((f) => [f.gag, f.site, f.who[0]]), [['signboard', 36, 4], ['signboard', 36, 9]]);
  only(t.run(29.3, 1), 'signboard');                                                             // but one door, one gag
});
test('one door has one gag: a full house waits while the shop below it plays', () => {
  const site = SITES.find((s, i) => s.house && s.trade && HOMES.some((h) => h.site === i)).id, at = HOMES.findIndex((h) => h.site === site);
  const folk = [30, 31, 32, 33, 34], house = [0, { k: 'HOUSE', home: at, folk, beds: 3 }], indoors = folk.map((w) => [0, 40, w, at]);
  const t = town({ sites: { 0: site }, events: [house], at: indoors, sales: [[17, { seller: 4, buyer: 20, made: 'ale', named: 'cordial' }]],
    cues: [[17, 'relabel', { who: 4, at: SHOP, other: 20 }, 'S0']] });
  assert.equal(t.gags.at(17).length, 2); only(t.run(17.3, 2), 'signboard'); only(t.run(19.3, 2), 'faces');
});
test('dawn lamps belong to whoever chose the hour, not to a keeper who is there for a drink', () => {
  const hours = [{ d: MON + 1, s: 0, firm: 0, mask: 1 << 2, usual: 0 }], drinkers = [30, 31, 32], A = act('work');
  const lit = (boss) => town({ sites: { 0: tavern }, hours, open: [[0, 12, 24]], at: [[14, 15, 4, SHOP, A], ...drinkers.map((w) => [14, 15, w,
    SHOP, act('visit')])], events: [[0, { k: 'FIRM', firm: 0, op: 'open', paper: 4, purse: 4 }], [12, { k: 'WHY', who: boss, act: 'shift', law: 'L1' }]] })
    .gags.at(14);
  assert.deepEqual(lit(4).map((f) => [f.gag, f.who[0]]), [['dawn lamps', 4]]); assert.equal(lit(30).length, 0);
});
