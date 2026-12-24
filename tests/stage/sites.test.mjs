// Checks game/data/sites.js: counts and capacities, one door for every home and firm, no two people in one spot,
// and every door reachable on foot. The ground is the approved scene's layout.js, which stage ports unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SITES, HOMES } from '../../game/data/sites.js';
import { ground, seaSdf } from '../../docs/art/final/js/layout.js';

const FIRMS = { bakery: 4, tavern: 3, weaver: 5, farm: 3, boat: 3, smithy: 2, woodyard: 1 };       // sim/data.js, 21 in all
const by = (f) => Object.groupBy(SITES, f), count = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.length]));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), name = (s) => `${s.id} ${s.key ?? s.kind}`;
const local = (h, [x, z]) => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.yaw), s = Math.sin(h.yaw); return [c * dx - s * dz, s * dx + c * dz]; };
// solid ground plans that are not houses: centre, yaw, width, depth
const SOLID = [
  ...SITES.filter((s) => s.house).map((s) => ({ n: name(s), ...s.house })),
  { n: 'granary', x: -16.6, z: -5.4, yaw: 0, w: 4, d: 3.2 }, { n: 'loophole', x: 7, z: -0.1, yaw: 0, w: 4.76, d: 3.56 }, { n: 'courthouse', x: 13, z: -17.1, yaw: 0, w: 8, d: 6 },
  { n: 'church', x: -4.95, z: -15.5, yaw: 0, w: 2.4, d: 2.6 }, { n: 'lock-up', x: 8.35, z: -15.2, yaw: 0, w: 1.2, d: 1.2 },
  { n: 'windmill', x: -19.8, z: -18.6, yaw: 0, w: 2.6, d: 2.6 }, { n: 'lighthouse', x: -19, z: 9.6, yaw: 0, w: 2.8, d: 2.8 }, { n: 'fountain', x: 16.4, z: 4.8, yaw: 0, w: 2.6, d: 2.6 },
];
const inside = (x, z, pad = 0) => SOLID.find((h) => { const [a, b] = local(h, [x, z]); return Math.abs(a) < h.w / 2 + pad && Math.abs(b) < h.d / 2 + pad; });
// every place a person can be told to stand
const places = SITES.flatMap((s) => [
  { s, what: 'door', p: [s.door.x, s.door.z] }, 
  ...(s.back ? [{ s, what: 'back', p: [s.back.x, s.back.z] }] : []), 
  ...(s.stall ? [{ s, what: 'stall', p: [s.stall.x, s.stall.z], yaw: s.stall.yaw }] : []),
  ...s.queue.map((q, i) => ({ s, what: `queue ${i}`, p: q })), 
  ...s.seats.map((q, i) => ({ s, what: `seat ${i}`, p: q })), ...(s.stalls ?? []).slice(1).map((q, i) => ({ s, what: `stall ${i + 1}`, p: q })),
]);

test('sites: ids, kinds and fields', () => {
  SITES.forEach((s, i) => assert.equal(s.id, i)); assert.ok(SITES.length <= 64);
  assert.deepEqual(count(by((s) => s.kind)), { house: 31, landmark: 9, cellar: 3, jetty: 3, yard: 4, pitch: 8 });
  assert.deepEqual(count(Object.groupBy(SITES.filter((s) => s.kind === 'pitch'), (s) => s.quarter)), { 0: 2, 1: 2, 2: 2, 3: 2 });
  for (const s of SITES) {
    assert.ok(s.street >= 0 && s.street <= 6 && s.spot >= 0 && s.spot <= 19, name(s));
    if (s.street) assert.equal(s.quarter, [0, 0, 1, 1, 2, 2][s.street - 1], name(s));
    if (s.trade) assert.ok(s.sign, `${name(s)} has nowhere to hang its board`);
  }
});

test('every home has a door, within what its house holds', () => {
  assert.equal(HOMES.length, 84);
  assert.deepEqual(count(Object.groupBy(HOMES, (h) => h.street)), { 1: 16, 2: 12, 3: 19, 4: 9, 5: 19, 6: 9 });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((k) => SITES.filter((s) => s.street === k).reduce((n, s) => n + s.homes, 0)), [18, 12, 25, 9, 21, 9]);
  const next = {};
  HOMES.forEach((h, i) => { assert.equal(h.id, i); assert.equal(h.number, next[h.street] = (next[h.street] ?? 0) + 1); assert.equal(SITES[h.site].street, h.street); });
  for (const s of SITES) assert.ok(HOMES.filter((h) => h.site === s.id).length <= s.homes, name(s));
  assert.ok(SITES.filter((s) => s.kind === 'house').every((s) => HOMES.some((h) => h.site === s.id)));
});

test('every firm has a door of its own', () => {
  assert.deepEqual(count(Object.groupBy(SITES.filter((s) => s.trade), (s) => s.trade)), FIRMS);
  const at = { bakery: 1, weaver: 1, smithy: 1, tavern: 0, boat: 0, farm: 2, woodyard: 2 };           // the quarter the engine founds each in
  for (const s of SITES) if (s.trade) assert.equal(s.quarter, at[s.trade], name(s));
});

test('a house door stands where the carpentry puts it', () => {
  for (const { house: h, door, ...s } of SITES.filter((q) => q.house)) {
    const n = Math.max(1, Math.round(h.w / 1.15)), [x, z] = local(h, [door.x, door.z]); assert.ok(h.col < n);
    assert.ok(Math.abs(x - (-h.w / 2 + h.w * (h.col + 0.5) / n)) < 0.02 && Math.abs(z - h.d / 2 - 0.55) < 0.02, name(s)); assert.equal(door.yaw, h.yaw);
  }
});

test('no two solids overlap', () => {
  for (const a of SOLID) for (const b of SOLID) if (a !== b) for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) {
    const x = i * a.w / 2, z = k * a.d / 2, c = Math.cos(a.yaw), s = Math.sin(a.yaw), [u, v] = local(b, [a.x + c * x + s * z, a.z - s * x + c * z]);
    assert.ok(Math.abs(u) >= b.w / 2 || Math.abs(v) >= b.d / 2, `${a.n} into ${b.n}`);
  }
});

test('no two people are sent to the same place', () => {
  const bad = []; for (let i = 0; i < places.length; i++) for (let k = i + 1; k < places.length; k++) { const a = places[i], b = places[k];
    if (a.s === b.s && a.s.kind === 'pitch') continue;                       // the seller of a pitch stands on its spot
    const d = dist(a.p, b.p), min = a.what === 'door' && b.what === 'door' ? 0.9 : 0.42; if (d < min) bad.push(`${name(a.s)} ${a.what} / ${name(b.s)} ${b.what}: ${d.toFixed(2)}`); }
  assert.deepEqual(bad, []);
});

test('everyone stands on dry level ground, and can walk there from the square', () => {
  const st = 0.2, X0 = -31, Z0 = -22, W = 316, D = 196, at = (i, k) => [X0 + i * st, Z0 + k * st], H = new Float32Array(W * D).fill(NaN);
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const [x, z] = at(i, k); 
    if (seaSdf(x, z) < -0.05 && !inside(x, z, 0.12)) H[k * W + i] = ground(x, z); }
  const cell = ([x, z]) => Math.round((z - Z0) / st) * W + Math.round((x - X0) / st), seen = new Uint8Array(W * D), todo = [cell([16.4, 7.6])]; seen[todo[0]] = 1;
  while (todo.length) { const c = todo.pop(); for (const o of [1, -1, W, -W]) { const n = c + o; 
    if (n < 0 || n >= W * D || seen[n] || Number.isNaN(H[n]) || Math.abs(H[n] - H[c]) > 0.6) continue; seen[n] = 1; todo.push(n); } }
  const bad = places.filter(({ p }) => { const c = cell(p);
    return ![c, c + 1, c - 1, c + W, c - W].some((n) => seen[n] && Math.abs(H[n] - ground(p[0], p[1])) < 0.6); }).map((q) => `${name(q.s)} ${q.what} [${q.p.slice(0, 2)}]`);
  assert.deepEqual(bad, []);
  const edge = places.filter(({ p: [x, z] }) => [[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].some(([a, b]) => Math.abs(ground(x + a, z + b) - ground(x, z)) > 0.6 || seaSdf(x + a, z + b) > 0));
  assert.deepEqual(edge.map((q) => `${name(q.s)} ${q.what} is on an edge`), []);
  const level = SITES.filter((s) => s.back && Math.abs(ground(s.back.x, s.back.z) - ground(s.door.x, s.door.z)) > 1.1);
  assert.deepEqual(level.map((s) => `${name(s)}: its back door opens on another level`), []);
  assert.deepEqual(places.filter(({ p }) => inside(p[0], p[1])).map((q) => `${name(q.s)} ${q.what} is inside ${inside(q.p[0], q.p[1]).n}`), []);
});
