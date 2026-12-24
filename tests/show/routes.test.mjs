// routes.js and snapshot.js: places apart, ways that keep to dry level ground, and furniture that agrees with stage/town.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../game/show/routes.js';
import { SITES } from '../../game/data/sites.js';
import { seaSdf } from '../../game/stage/layout.js';
import { buildTown } from '../../game/stage/town.js';
import { createSnapshot, weatherFor, nightAt } from '../../game/show/snapshot.js';

const L = R.lists(), at = (p) => ({ x: R.PLACES.x[p], z: R.PLACES.z[p] });
test('no two places are nearer than a pair of elbows', () => {
  const p = R.PLACES, used = [...new Set(['queue', 'seat', 'work', 'door', 'step', 'stand'].flatMap((k) => Object.values(L[k]).flat()))];
    let low = 9, who = '';
  for (const i of used) for (const j of used) { if (j <= i) continue; const d = Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j]);
    if (d < low) { low = d; who = `${i} ${j}`; } } assert.ok(low >= 0.36, `${low} between ${who}`); });
test('every street has room, every site a door that can be reached from the square', () => {
  for (const s of [1, 2, 3, 5, 6, 8, 14, 16]) assert.ok(L.stand[s].length >= 20, `spot ${s}`);
  for (const s of SITES) { const d = R.door(s.id); assert.ok(d && R.path({ x: 16.4, z: 7.6 }, d)?.length >= 4, `site ${s.id}`); } });
test('ways keep to the ground and out of the sea', () => {
  const ex = R.exits(); for (let k = 0; k < 60; k++) {
    const a = ex[(k * 7) % ex.length], b = at((k * 53) % R.PLACES.n), w = R.path(a, b); assert.ok(w, `way ${k}`);
    for (let i = 2; i < w.length; i += 2) for (let u = 0; u <= 1; u += 0.1) {
      const x = w[i - 2] + (w[i] - w[i - 2]) * u, z = w[i - 1] + (w[i + 1] - w[i - 1]) * u;
      assert.ok(seaSdf(x, z) < 0, `wet at ${x.toFixed(1)},${z.toFixed(1)}`);
      const near = Math.min(...[a, b].map((e) => Math.hypot(e.x - x, e.z - z)));
        if (near > 0.75) assert.ok([[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]].some((o) => R.walkable(x + o[0], z + o[1])),
        `blocked at ${x.toFixed(1)},${z.toFixed(1)}`); } } });
test('anchor: the same k gives the same place, different k different places', () => {
  for (const [spot, home, site] of [[8, -1], [1, -1], [14, -1], [10, 256, 14]]) {
    const seen = new Set(); for (let k = 0; k < 6; k++) {
    const a = R.anchor(spot, home, k, site), b = R.anchor(spot, home, k, site); assert.deepEqual(a, b); seen.add(`${a.x} ${a.z}`); }
    assert.ok(seen.size >= 3, `${spot}: ${seen.size}`); } });
test('from anywhere at all there is a way out, even from the middle of a house or the sea', () => {
  for (const [x, z] of [[-6, 6], [7, -0.1], [13, -17.6], [-3.6, 5.6], [29, 14]]) assert.ok(R.wayOut({ x, z }).every(Number.isFinite),
    `${x},${z}`); });
test('what the stage puts in the way, routes walks round', () => {
  const t = buildTown({ detail: 0, q: 0.28, atlas: new Proxy({}, { get: () => [0, 0, 1, 1] }) }),
    through = t.clutter.filter(([, x, z, r]) => r > 0.2 && R.walkable(x, z));
    assert.deepEqual(through.map((c) => c.slice(0, 3).join(' ')), []); });
test('a snapshot starts empty; weather is the same for everybody', () => {
  const s = createSnapshot(); assert.equal(s.people.x.length, s.people.n); assert.equal(s.beasts.n, 0);
    assert.deepEqual(weatherFor(1234, 3, null), weatherFor(1234, 3, null)); assert.ok(nightAt(0.5) > 0.9 && nightAt(6) < 0.1); });
