// Sight gags: no cause, no gag; what is drawn is what was logged (CONTRACTS 11.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fx from '../fixtures/small.mjs';
import { createLog } from '../../game/sim/records.js';
import { ACTIONS } from '../../game/sim/data.js';
import { SITES, HOMES } from '../../game/data/sites.js';
import * as routes from '../../game/show/routes.js';
import { createSnapshot, KINDS } from '../../game/show/snapshot.js';
import { createGags, GAGS, GAG_IDS, shares, track } from '../../game/show/gags.js';

const act = (a) => ACTIONS.indexOf(a), P = 263, cell = (s, w) => s * P + w;
/** The fixture week with extra events, table rows and cues. Ids follow on without gaps, as the recorder gives them. */
function stage({ events = [], hold = [], cues = [], cells = [], stops } = {}) {
  const w = fx.weekResult(); let id = Math.max(...w.log.events.map((e) => e.id)); for (const e of events) w.log.events.push({ id: ++id, ...e });
  if (hold.length) w.log.tables.HOLD = { n: hold.length, d: hold.map((h) => h[0]), s: hold.map((h) => h[1]), who: hold.map((h) => h[2]), good: hold.map((h) => h[3]), amount: hold.map((h) => h[4]) };
  for (const [s, who, f] of cells) for (const k in f) w.play[k][cell(s, who)] = f[k];
  w.play.cues.push(...cues); const log = createLog([w.log]), list = stops ?? w.stops, gags = createGags({ play: w.play, log, routes, stops: list }), snap = createSnapshot(); snap.people.marks.fill(0);
  const run = (from, to, secs, mode = 'hold', each = () => {}) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { snap.beasts.n = 0; gags.fill(snap, from + (to - from) * i / n, 1 / 60, mode); each(snap); } };
  const rows = () => Array.from({ length: snap.sets.n }, (_, i) => ({ gag: GAG_IDS[snap.sets.gag[i]], a: snap.sets.a[i], b: snap.sets.b[i], k: snap.sets.k[i], id: snap.sets.id[i] }));
  return { w, log, gags, snap, run, rows };
}

test('the names keep their numbers, and every one of them has its gag', () => {
  assert.deepEqual(Object.keys(GAGS).sort(), [...GAG_IDS].sort()); assert.deepEqual(GAG_IDS.slice(0, 5), ['hutches', 'queue', 'single file', 'lend', 'barrows']);
  assert.equal(new Set(GAG_IDS).size, 17); });
test('an ordinary slot has no gag at all', () => {
  const { gags, run, snap } = stage(); for (let s = 0; s < 84; s++) if (s !== 3) assert.equal(gags.at(s).length, 0, `slot ${s}`); run(20, 21, 3); assert.equal(snap.sets.n, 0); assert.equal(snap.beasts.n, 0);
});
test('single file: Nessa opens the arch first, and her 24 rats follow one another to the stairs', () => {
  const { gags, run, snap, rows } = stage(); assert.equal(gags.at(3)[0].who[0], 0); assert.equal(gags.at(3).length, 13);
  let most = 0, near = Infinity; run(3, 3.33, 9, 'hold', (s) => { const x = []; for (let i = 0; i < s.beasts.n; i++) if (Math.hypot(s.beasts.x[i] - 18.6, s.beasts.z[i] + 2.2) < 25) x.push(i); most = Math.max(most, x.length); for (let i = 1; i < s.beasts.n; i++) if (i < 10) near = Math.min(near, Math.hypot(s.beasts.x[i] - s.beasts.x[i - 1], s.beasts.z[i] - s.beasts.z[i - 1])); });
  assert.ok(most >= 20, `${most} in sight`); assert.ok(near > 0.2, `${near} apart`); assert.equal(snap.beasts.kind[0], KINDS.indexOf('rat')); assert.deepEqual({ ...rows()[0], k: 0 }, { gag: 'single file', a: 39, b: 0, k: 0, id: 1042 });
});
test('a release that the log does not know is not shown', () => {
  const { gags } = stage({ cues: [{ slot: 30, act: act('release'), who: 50, spot: 3, at: 30, good: 8, other: -9, n: 9, ref: 'E9999' }] }); assert.equal(gags.at(30).length, 0);
});
test('while a card is up the animals slow down and stand; afterwards they go on', () => {
  const { run, snap, gags } = stage(); run(3, 3.33, 6); const walk = snap.beasts.speed[0]; assert.ok(walk > 1.5);
  run(3.33, 3.33, 2, 'card'); assert.equal(snap.beasts.speed[0], 0); const x = snap.beasts.x[0], n = snap.beasts.n; run(3.33, 3.33, 3, 'card'); assert.equal(snap.beasts.x[0], x); assert.equal(snap.beasts.n, n); assert.equal(snap.beasts.pose[0], 1);
  run(3.33, 3.4, 1); assert.ok(snap.beasts.speed[0] > 1.5); assert.ok(gags);
});
test('hutches: only animals born there and held there, one hutch for four, and gone when they are let go', () => {
  const night = [21, 10], src = (who, good, born) => ({ k: 'SOURCE', d: 21, s: 3, who, good, born, caught: 0, bought: 0, stolen: 0 });
  const { rows, run, w } = stage({ hold: [[...night, 0, 'rat', 24], [...night, 31, 'rat', 9], [...night, 52, 'hen', 2], [...night, 95, 'bread', 9]], events: [src(0, 'rat', 20), src(52, 'hen', 1), { k: 'RELEASE', d: 23, s: 3, who: 0, good: 'rat', n: 24, spot: 18, home: 34 }],
    cells: Array.from({ length: 84 }, (_, s) => [s, 0, { at: 34, spot: 18, flags: s % 12 < 3 ? 3 : 0 }]) });
  run(20, 20.5, 2); assert.deepEqual(rows().map((r) => [r.gag, r.a, r.b, r.k]), [['hutches', 39, 6, 1]]); assert.equal(w.log.events.find((e) => e.id === rows()[0].id).k, 'SOURCE');
  run(28, 28.5, 3); assert.equal(rows().length, 0);
});
test('queue: three claims at the granary in one slot, in the order the clerk took them', () => {
  const claim = (who, place) => ({ k: 'CLAIM', d: 23, s: 5, who, law: 'L0', good: 'rat', n: 1, act: 'surrender', paid: 4, owed: 0, place }), slot = 29, cells = [40, 41, 42].map((who) => [slot, who, { spot: 12, act: act('surrender'), at: -1 }]);
  const { gags, run, rows, snap } = stage({ events: [claim(40, 2), claim(41, 1), claim(42, 3), claim(43, 4)], cells }); const f = gags.at(slot); assert.equal(f.length, 1); assert.deepEqual(f[0].who, [41, 40, 42]); assert.equal(f[0].site, 31);
  run(29, 29.5, 1); assert.equal(rows()[0].gag, 'queue'); assert.equal(rows()[0].b, 3); assert.ok(snap.people.prop[41] > 0); assert.equal(stage({ events: [claim(40, 1), claim(41, 2)], cells }).gags.at(slot).length, 0);
});
test('lend: one cat runs from door to door, and is never in two places', () => {
  const homes = [0, 6, 12], at = (h) => HOMES[h].site, cue = (who, other, h, i) => ({ slot: 40, act: act('lend'), who, spot: 1, at: h, good: 9, other, n: 1, ref: `E${1079 + i}` });
  const cells = [50, 51, 52].flatMap((who, i) => Array.from({ length: 84 }, (_, s) => [s, who, { at: homes[i], flags: 1 }]));
  const events = [0, 1].map((i) => ({ k: 'LEND', d: 24, s: 4, from: 50 + i, to: 51 + i, good: 'cat', n: 1, outSlot: 4, backDay: 25, backSlot: 0 }));
  const { gags, run, snap } = stage({ cells, events, cues: [cue(50, 51, homes[0], 0), cue(51, 52, homes[1], 1)] }); assert.equal(gags.at(40).length, 2);
  let cats = 0, runners = new Set(), last = null, jump = 0; const step = (s) => { let c = 0; for (let i = 0; i < s.beasts.n; i++) { c++; assert.equal(s.beasts.kind[i], 1); runners.add(s.beasts.held[i]); if (last && last.held === s.beasts.held[i]) jump = Math.max(jump, Math.hypot(s.beasts.x[i] - last.x, s.beasts.z[i] - last.z)); last = { x: s.beasts.x[i], z: s.beasts.z[i], held: s.beasts.held[i] }; } cats = Math.max(cats, c); };
  snap.people.x[50] = SITES[at(homes[0])].door.x; snap.people.z[50] = SITES[at(homes[0])].door.z; snap.people.x[51] = SITES[at(homes[1])].door.x; snap.people.z[51] = SITES[at(homes[1])].door.z; run(40, 41, 24, 'hold', step);
  assert.equal(cats, 1); assert.deepEqual([...runners], [50, 51]); assert.ok(jump < 0.2, `${jump}`); const d = SITES[at(homes[2])].door; assert.ok(Math.hypot(snap.people.x[51] - d.x, snap.people.z[51] - d.z) < 1.2);
});
test('stops in one slot share its time, in their order', () => {
  const w = fx.weekResult(), s = shares(w.stops, w.play); assert.deepEqual(s.map((x) => x.from.toFixed(2)), ['3.00', '3.33', '3.67']); assert.ok(s.every((x) => x.cue > x.from && x.cue < x.to));
});
test('limits hold: 96 rats and 220 animals, whoever drew them', () => {
  const { gags, snap } = stage(); for (let i = 0; i < 400; i++) { snap.beasts.n = 200; snap.beasts.kind.fill(0, 0, 96); snap.beasts.kind.fill(4, 96, 200); snap.beasts.held.fill(-1); gags.fill(snap, 3 + i / 500, 1 / 60, 'hold');
    let rats = 0; for (let j = 0; j < snap.beasts.n; j++) rats += snap.beasts.kind[j] === 0; assert.ok(rats <= 96 && snap.beasts.n <= 220); }
  assert.ok(snap.sets.n > 0);
});
test('a frame costs little: a full Monday morning', () => {
  const { gags, snap } = stage(), t0 = process.cpuUsage().user; for (let i = 0; i < 1000; i++) { snap.beasts.n = 60; gags.fill(snap, 3 + i / 1001, 1 / 60, 'hold'); } const ms = (process.cpuUsage().user - t0) / 1e6; assert.ok(ms < 0.5, `${ms} ms a frame`); assert.ok(track);
});
