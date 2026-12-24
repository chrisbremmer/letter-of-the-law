// The index of everything that moves is mended from the first change on. It must always read as if it had been written afresh.
// Run: node --import ./tests/stage/mini-three.mjs --test "tests/stage/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { LodIndex } from '../../game/stage/lod.js';
import { Builder, rng } from '../../game/stage/builder.js';

const ALWAYS = 6, src = Uint32Array.from({ length: 6000 }, (_, i) => i), cam = { fov: 30, position: { x: 0, y: 0, z: 0 } };
let next = ALWAYS;
const item = (z) => { const lods = [9, 6, 3].map((n) => { const l = [next, n, next + n, 3]; next += n + 3; return l; });
  return { hidden: false, changed: false, lods, shade: [lods[2][0], 3], root: { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0,
    z, 1] } } }; };
const drawn = (x) => [...x.index.array.subarray(0, x.count)];
/** What the list should hold, worked out the long way. */
const wanted = (groups, x, shade) => { const out = [...src.subarray(0, ALWAYS)]; let n = 0; for (const g of groups) for (const it of g) {
  const st = x.state[n++]; if (it.hidden) continue; const l = shade ? it.shade : it.lods[st];
  for (let k = 0; k < l.length; k += 2) out.push(...src.subarray(l[k], l[k] + l[k + 1])); } return out; };

test('mended piece by piece, the lists stay right: people hide, change hands, come nearer, and are still being carved', () => {
  next = ALWAYS; const r = rng(5), groups = [[], [], []], camera = { ...cam, projectionMatrix: null, matrixWorldInverse: null };
  const pic = new LodIndex(src, [0, ALWAYS], null, { groups }), sh = new LodIndex(src, [0, ALWAYS], null, { groups, shade: true });
  pic.m = { multiplyMatrices: () => null };
  for (let i = 0; i < 400; i++) {
    let first = -1; const all = groups.flat(); if (r() < 0.3 && all.length < 90) groups[r.int(0, 2)].push(item(r.r(1, 60)));
    if (all.length && r() < 0.6) { const it = r.pick(all); if (r() < 0.5) it.hidden = !it.hidden; else it.lods = it.lods.map((l) => [l[2], l[3], l[0], l[1]]);
      first = groups.flat().indexOf(it); }
    if (all.length && r() < 0.5) r.pick(all).root.matrixWorld.elements[14] = r.r(1, 60);
    pic.update(camera, 12, first, true); sh.update(null, 0, first, true);
    assert.deepEqual(drawn(pic), wanted(groups, pic, false), `picture, step ${i}`); assert.deepEqual(drawn(sh), wanted(groups, sh, true), `shadow, step ${i}`);
  }
  assert.ok(groups.flat().length > 60);
});

test('a small change waits a moment and is not forgotten; a crowd does not wait', () => {
  next = ALWAYS; const groups = [Array.from({ length: 60 }, (_, i) => item(i + 1))], x = new LodIndex(src, [0, ALWAYS], null, { groups, shade: true });
  assert.ok(x.update(null, 0)); groups[0][7].hidden = true; assert.equal(x.update(null, 0, 7), false); x.last = -1e9;
  assert.ok(x.update(null, 0)); assert.deepEqual(drawn(x), wanted(groups, x, true));
  for (let i = 0; i < 30; i++) groups[0][i].hidden = !groups[0][i].hidden; assert.ok(x.update(null, 0, 0)); assert.deepEqual(drawn(x), wanted(groups, x, true));
});

test('places on a board fit in two bytes, to the centimetre', () => {
  const b = new Builder(1, 16); b.vert([0, 0, 0], [0, 1, 0], 0, 0, 0, 0, 1.234, 8, 130);
  const [x, y, w, h] = [...b.rect.subarray(0, 4)].map((v) => v / 65535 * 100); assert.equal(x, 0); assert.ok(Math.abs(y - 1.234) < 0.005);
  assert.ok(Math.abs(w - 8) < 0.005); assert.equal(h, 100);
});
