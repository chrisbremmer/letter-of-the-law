// Carves the whole town in Node with a small stand-in for three.js and checks what no picture shows.
// Run: node --import ./tests/stage/mini-three.mjs --test "tests/stage/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Builder, L } from '../../game/stage/builder.js';
import { Rig } from '../../game/stage/rig.js';
import { LodIndex } from '../../game/stage/lod.js';
import { buildTown, TRADE_BOARD } from '../../game/stage/town.js';
import { createFixtures, siteLights } from '../../game/stage/fixtures.js';
import { SITES } from '../../game/data/sites.js';
import { snapshot } from '../fixtures/snapshot.mjs';

const words = new Proxy({}, { get: () => [0, 0, 1, 1, 2] }), near = buildTown({ detail: 1, atlas: words }), far = buildTown({
  detail: 1, atlas: words, q: 0.28 });

test('the carving is sound, and the far copy is much lighter', () => {
  for (const { b } of [near, far]) {
    let bad = 0; for (let i = 0; i < b.n * 3; i++) if (!Number.isFinite(b.pos[i])) bad++;
    for (let i = 0; i < b.ni; i++) if (b.idx[i] >= b.n) bad++; assert.equal(bad, 0);
  }
  assert.ok(far.b.ni < near.b.ni * 0.5, `${far.b.ni / 3} of ${near.b.ni / 3} triangles`); assert.ok(near.b.ni / 3 < 700000);
});

test('doors do not move between quality tiers', () => {
  const low = buildTown({ detail: 0, atlas: words }), at = (t) => t.fronts.map((f) => [f.site, f.p.x.toFixed(2), f.p.z.toFixed(2)].join());
  assert.deepEqual(at(low), at(near)); assert.deepEqual(low.swings.map((s) => s.site), near.swings.map((s) => s.site));
});

// 35 is The Loophole: its own name is carved over its door
test('no board tells a lie: each names its trade, or nothing', () => {
  const says = { bakery: ['bread', 'cake', 'bakery'], tavern: ['ale', 'tavernsign'], weaver: ['cloth', 'weaver'],
    smithy: ['smith', 'bucket'], boat: ['fish'], farm: ['grain'], woodyard: ['wood'] };
  for (const s of SITES) if (s.sign && s.id !== 35) { const w = TRADE_BOARD[s.id];
    if (s.trade) assert.ok(says[s.trade].includes(w), `site ${s.id}, a ${s.trade}, says ${w}`);
    else assert.ok(!w || (w === 'rooms' && s.homes > 1), `site ${s.id} has no trade and says ${w}`); }
});

test('nothing lies where somebody is told to stand', () => {
  const bad = []; for (const s of SITES) for (const p of [[s.door.x, s.door.z], ...s.queue,
    ...(s.back ? [[s.back.x, s.back.z]] : [])]) for (const [what, x, z, r] of near.clutter) {
    if (what === 'board' && s.kind !== 'house') continue;
      if (Math.hypot(p[0] - x, p[1] - z) < r + 0.16) bad.push(`${what} at ${x.toFixed(1)}, ${z.toFixed(1)} on site ${s.id}`); }
  assert.deepEqual([...new Set(bad)], []);
});

test('every lit window and chimney belongs to a place in the snapshot', () => {
  const lit = new Set(); let loose = 0; for (let i = 0; i < near.b.n; i++) if (near.b.mat[i * 4 + 2] === L.GLASS) {
    const s = near.b.mat[i * 4 + 3]; if (s) lit.add(s - 1); else loose++; }
  for (const s of SITES) if (s.kind === 'house') { assert.ok(lit.has(s.id), `no window at ${s.id}`);
    assert.ok(near.chims.some((c) => c.site === s.id), `no chimney at ${s.id}`); }
  assert.ok([...lit].every((s) => s < 64)); assert.ok(loose < near.b.n * 0.01);
});

test('fixtures follow the snapshot', () => {
  const b = new Builder(3, 1 << 14), rig = new Rig(4), asked = [], print = { uv: words, set: (i, w) => asked.push([w.kind, i, w.text]),
    ready: () => true }; b.atlas = words;
  const fx = createFixtures(b, rig, near, print), s = snapshot(), run = () => { for (let i = 0; i < 3; i++) { fx.apply(s, 99); rig.sync();
    } };
  // the baked week is baked again whenever the town changes: only what this test is about may be on the stage
  s.sets.n = 0; s.signs = [];
  s.notices = [{ law: 'L1', text: 'Two shillings for every rat.', toWit: null, struck: false }];
  s.sites.shutters.fill(255); run(); const blind = near.fronts.length;
    assert.ok(rig.nodes.slice(1, blind + 1).every((o) => Math.abs(o.scale.y - 1) < 1e-6));
  const doors = rig.nodes.slice(blind + 1, blind + 5); assert.ok(doors.every((o) => Math.abs(o.rotation.y) < 1e-6), 'shut at night');
  s.sites.shutters.fill(0); run(); assert.ok(doors.slice(1).every((o) => o.rotation.y < -1.9));
    assert.ok(doors[0].rotation.y > -0.6 && doors[0].rotation.y < 0, 'the arch front only stands ajar');
  s.sites.shutters[39] = 1; run(); assert.ok(doors[0].rotation.y < -1.9, 'wide open while a card shows what is inside');
  s.sites.shutters[39] = 0; run(); assert.ok(doors[0].rotation.y > -0.6);
  s.sets.n = 1; s.sets.gag[0] = 2; s.sets.a[0] = 39; run(); assert.ok(doors[0].rotation.y < -1.9, 'and swings wide for the rats');
  assert.ok(fx.noticeAt(0)); assert.equal(fx.noticeAt(1), null); assert.deepEqual(asked[0], ['notice', 0, 'Two shillings for every rat.']);
  s.notices = []; run(); assert.equal(fx.noticeAt(0), null);
});

test('window light reaches the card only when it has changed', () => {
  const l = siteLights(), s = snapshot(), boats = [{ lamp: 9 }]; l.tex.needsUpdate = false; s.sites.windows[5] = 77; l.apply(s, boats, 64);
  assert.equal(l.tex.needsUpdate, true); assert.equal(l.data[20], 77); assert.equal(l.data[64 * 4 + 1], 9); l.tex.needsUpdate = false;
    l.apply(s, boats, 64); assert.equal(l.tex.needsUpdate, false);
});

test('bones: sleepers cost nothing, and children go where their parents go', () => {
  const rig = new Rig(1), a = rig.add(), c = rig.add(a), z = rig.add(); a.position.set(1, 2, 3); c.position.set(0, 1, 0); z.sleep = true;
    rig.sync(); assert.equal(rig.awake, 3);
  assert.deepEqual([3, 7, 11].map((k) => rig.data[c.idx * 12 + k]), [1, 3, 3]); a.sleep = true; a.position.x = 9; rig.sync();
    assert.equal(rig.data[c.idx * 12 + 3], 1); assert.throws(() => { for (;;) rig.add(); });
});

test('the detail index holds exactly what is shown', () => {
  const root = (x) => { const o = new THREE.Object3D(); o.matrixWorld.elements[12] = x; return o; }, src = Uint32Array.from({
    length: 60 }, (_, i) => i);
  const items = [{ root: root(0), lods: [[10, 6, 40, 3], [16, 3]], hidden: false }, { root: root(500), lods: [[20, 6], [26, 3]],
    hidden: false }, { root: root(0), lods: [[30, 6]], hidden: true }];
  const lod = new LodIndex(src, [0, 10], items), cam = new THREE.PerspectiveCamera(30, 1, 1, 100); assert.ok(lod.update(cam, 20, true));
  assert.deepEqual([...lod.index.array.slice(10, lod.count)], [10, 11, 12, 13, 14, 15, 40, 41, 42, 26, 27, 28]);
    assert.equal(lod.update(cam, 20, false), false);
  const shade = new LodIndex(src, [0, 10], items, { shade: true }); shade.update(null, 0, true); assert.equal(shade.count, 16);
});
