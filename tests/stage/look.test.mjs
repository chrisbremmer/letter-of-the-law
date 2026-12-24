// What an art critic found and had mended: the world must not stop where the camera can see it stop.
// Run: node --import ./tests/stage/mini-three.mjs --test "tests/stage/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Builder, rng } from '../../game/stage/builder.js';
import { Rig } from '../../game/stage/rig.js';
import { buildStage, coast, drapes, moveScenery, smoke } from '../../game/stage/scenery.js';
import { STREETS } from '../../game/stage/layout.js';
import { makePerson } from '../../game/stage/people.js';
import { U } from '../../game/stage/material.js';

const SKY = { z: 33, R: 62 }, far = (b, i) => Math.hypot(b.pos[i * 3], b.pos[i * 3 + 2] - SKY.z);

test('nothing that hangs or stands along the painted sky goes through it', () => {
  const b = new Builder(3); coast(b); for (let i = 0; i < b.n; i++) assert.ok(far(b, i) < SKY.R - 0.3, `coast, point ${i}`);
  const d = new Builder(3), w = drapes(d, new Rig(20)); assert.equal(w.length, 2);
  for (let i = 0; i < d.n; i++) assert.ok(far(d, i) < SKY.R, `drape at x ${d.pos[i * 3].toFixed(1)}, z ${d.pos[i * 3 + 2].toFixed(1)}`);
});

test('house right is filled from the last house to behind the curtain, and nobody walks into it', () => {
  const b = new Builder(3); coast(b); const seen = new Set(), walked = Object.values(STREETS).flat(); let near = 99;
  for (let i = 0; i < b.n; i++) { const x = b.pos[i * 3], y = b.pos[i * 3 + 1]; 
    for (const [sx, sz] of walked) near = Math.min(near, Math.hypot(sx - x, sz - b.pos[i * 3 + 2]));
    if (y > 5) seen.add(Math.floor(x)); }
  for (let x = 27; x < 36; x++) assert.ok(seen.has(x), `a hole at x ${x}`); assert.ok(near > 3.5, `${near.toFixed(1)} from a street`);
});

test('the coast leaves the random numbers of the town alone, near and far', () => {
  for (const q of [1, 0.28]) { const b = new Builder(3), c = new Builder(3); b.q = q; b.r = rng(8); c.r = rng(8); coast(b);
    assert.equal(b.r(), c.r()); for (let i = 0; i < b.n * 3; i++) assert.ok(Number.isFinite(b.pos[i])); }
});

test('an oilskin hood covers every head of hair', () => {
  for (const style of ['curls', 'short', 'bob', 'bun', 'long']) for (const hat of [undefined, 'straw']) {
    const b = new Builder(3, 1 << 16), rig = new Rig(200), P = makePerson(b, rig, { oil: true, style, hat, skirt: true }, 7);
    assert.ok(P.hood, 'nobody to try it on'); let shell = 0; const at = (i) => [b.pos[i * 3], b.pos[i * 3 + 1] - 0.212, b.pos[i * 3 + 2]];
    for (let i = 0; i < b.n; i++) if (b.bon[i] === P.hood.idx) { const [x, y, z] = at(i); shell = Math.max(shell, Math.hypot(x, y, z)); }
    const p = P.parts[0].body, idx = b.idx; let out = 0;
    for (let k = p[0]; k < p[0] + p[1]; k++) { const i = idx[k]; if (b.bon[i] !== P.head.idx) continue; const [x, y, z] = at(i);
      if (z < 0.05 && y > -0.1 && style !== 'bun' && Math.hypot(x, y * 0.98, z) > shell - 0.004) out++; }
    assert.equal(out, 0, `${style}, ${hat}: ${out} corners stick out`); }
});

test('smoke hangs together: each tuft is wide enough to touch the next', () => {
  const b = new Builder(3, 1 << 14), p = smoke(b, new Rig(50), [{ p: { x: 0, y: 0, z: 0 }, site: 1 }], 5); assert.equal(p.length, 5);
  let w = 0; for (let i = 0; i < b.n; i++) w = Math.max(w, Math.abs(b.pos[i * 3])); assert.ok(w > 0.3);
});

test('shadows have no grain that crawls when the camera moves', () => {
  const s = readFileSync(new URL('../../game/stage/material.js', import.meta.url), 'utf8'), f = s.slice(s.indexOf('float shadow('), s.indexOf('struct Vol'));
  assert.ok(f.length > 400); assert.doesNotMatch(f, /gl_FragCoord|ign\(/);
});

test('no shader function declares one of its own parameters again: the card refuses it and the town is not drawn', () => {
  const s = readFileSync(new URL('../../game/stage/material.js', import.meta.url), 'utf8'), bad = [];
  for (const m of s.matchAll(/^(?:float|vec[234]|Vol)\s+(\w+)\(([^)]*)\)\{/gm)) { let depth = 1, i = m.index + m[0].length; const from = i;
    for (; depth && i < s.length; i++) depth += s[i] === '{' ? 1 : s[i] === '}' ? -1 : 0;
    // only the outermost block: inside a loop or an if a name may be used afresh
    let top = '', d = 0; for (const c of s.slice(from, i - 1)) { if (c === '{') d++; if (!d) top += c; if (c === '}') d--; }
    const flat = top.replace(/\/\/.*$/gm, '').replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '');
    const own = [...flat.matchAll(/(?:^|[;}\s])(?:float|int|bool|vec[234])\s+([^;]+);/g)].flatMap((d2) => d2[1].split(',').map((x) => x.trim().split(/[=\s]/)[0]));
    for (const p of m[2].split(',').map((x) => x.trim().split(/\s+/).at(-1))) if (own.includes(p)) bad.push(`${m[1]}: ${p}`); }
  assert.deepEqual(bad, []);
});

test('no gull comes near enough to the camera to look as large as a house', () => {
  U.uBoats ??= { value: Array.from({ length: 9 }, () => ({ set() {} })) }; const M = buildStage(new Builder(3, 1 << 16), new Rig(90), 1), eye = { x: -12, y: 8, z: 14 }; let near = 99, flown = 0, was = M.gulls[0].o.position.x;
  for (let t = 0; t < 120; t += 0.1) { moveScenery(M, [], null, t, 0.1, eye); flown += Math.abs(M.gulls[0].o.position.x - was); was = M.gulls[0].o.position.x;
    for (const g of M.gulls) near = Math.min(near, Math.hypot(g.o.position.x - eye.x, g.o.position.y - eye.y, g.o.position.z - eye.z)); }
  assert.ok(near > 11.9, `${near}`); assert.ok(flown > 10, 'and they do fly');
});
