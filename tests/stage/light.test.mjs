// The light that is drawn, not baked: the plots, the dabs under feet, rain and snow, and the words the shaders may use.
// Run: node --import ./tests/stage/mini-three.mjs --test "tests/stage/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DAY, GLOW, NIGHT, POOL, WEATHER } from '../../game/stage/lights.js';
import { makeContacts, makeThread, makeWeather } from '../../game/stage/effects.js';
import { U } from '../../game/stage/material.js';

const DIR = new URL('../../game/stage/', import.meta.url), files = readdirSync(DIR).filter((f) => f.endsWith('.js'));

// `long` and `half` are ordinary names in script and reserved ones on the graphics card: the picture is then simply black
test('no shader uses a word that GLSL keeps for itself', () => {
  const kept = ['long', 'short', 'half', 'input', 'output', 'filter', 'sample', 'active', 'common', 'partition', 'noise', 'fixed',
    'unsigned', 'superp', 'sizeof', 'cast', 'namespace', 'using', 'template', 'this', 'resource', 'patch', 'subroutine',
    'double', 'goto', 'union', 'enum'];
  const bad = [], text = (f) => readFileSync(new URL(f, DIR), 'utf8');
  for (const f of files) for (const [glsl] of text(f).matchAll(/`[^`]*(?:void main|vec[234] )[^`]*`/g)) {
    const code = glsl.replace(/\$\{[^}]*\}/g, ' ').replace(/\/\/.*$/gm, '');
    const type = '\\b(?:float|int|bool|[iu]?vec[234]|mat[234])\\s(?:[^;(){}]*,\\s*)?';
    for (const w of kept) if (new RegExp(`${type}${w}\\b\\s*[=,;)]`).test(code)) bad.push(`${f}: ${w}`); }
  assert.deepEqual(bad, []);
});

test('every weather sets every dial, so that none is left over from the last', () => {
  const dials = Object.keys(WEATHER.fair).sort();
  for (const [n, w] of Object.entries(WEATHER)) { assert.deepEqual(Object.keys(w).sort(), dials, n);
    for (const k of dials) assert.ok(Number.isFinite(w[k]) && w[k] >= 0, `${n}.${k}`); }
});

test('dawn and dusk: a low sun that still clears the paving, a warm horizon, a blue top and never a purple one', () => {
  for (const [n, g] of Object.entries(GLOW)) {
    assert.ok(g.keyDir.y < DAY.keyDir.y, `${n}: the sun goes down`);
    // lower than this the shadow map draws stripes on level ground
    assert.ok(g.keyDir.y > 0.2, `${n}: sun at ${g.keyDir.y.toFixed(2)}`);
    assert.ok(g.glow.r > g.glow.g && g.glow.g > g.glow.b * 0.99, `${n}: horizon`); assert.ok(g.key.r > g.key.b, `${n}: sunlight`);
    assert.ok(g.top.b > g.top.g && g.top.g > g.top.r, `${n}: the top of the sky is purple`);
  }
  assert.ok(NIGHT.keyCol.b > NIGHT.keyCol.r);
  for (const k of ['day', 'night']) assert.ok(POOL[k] >= 0.4 && POOL[k] <= 1, 'the edges stay readable');
});

test('dabs under feet: as many as there are people in sight, and no more than there is room for', () => {
  const f = makeContacts(3); f.start(); f.add(1, 0, 2, 0.4); f.add(3, 1, 4, 0.2); f.end(); const g = f.mesh.geometry;
  assert.equal(g.instanceCount, 2); assert.deepEqual([...g.attributes.aI.array.slice(4, 7)], [3, 1, 4]); assert.ok(f.mesh.visible);
  f.start(); for (let i = 0; i < 9; i++) f.add(i, 0, 0, 0.4); f.end(); assert.equal(g.instanceCount, 3);
  f.start(); f.end(); assert.equal(g.instanceCount, 0); assert.equal(f.mesh.visible, false);
});

test('rain and snow: even over the ground, and fewer when the machine is struggling', () => {
  const w = makeWeather(1800, 2600), a = w.geometry.attributes.aI.array, n = [0, 0, 0, 0];
  for (let i = 0; i < 1800; i++) { for (let k = 0; k < 4; k++) assert.ok(a[i * 4 + k] >= 0 && a[i * 4 + k] < 1);
    n[(a[i * 4] < 0.5 ? 0 : 1) + (a[i * 4 + 1] < 0.5 ? 0 : 2)]++; }
  for (const q of n) assert.ok(Math.abs(q - 450) < 25, `a quarter holds ${q} of 1800`);
  // The places repeat at fixed steps along the list. If the heights did too, neighbours would fall in tidy parallel rows
  const apart = (p, q) => { const d = Math.abs(p - q); return Math.min(d, 1 - d); }, rows = [];
  for (let step = 1; step < 400; step++) { if (apart(a[0], a[step * 4]) > 0.06 || apart(a[1], a[step * 4 + 1]) > 0.06) continue;
    const drop = (k) => (a[(k + step) * 4 + 2] - a[k * 4 + 2] + 1) % 1; let same = 0;
    for (let k = 1; k <= 100; k++) if (apart(drop(k), drop(0)) < 0.01) same++; if (same > 20) rows.push(step); }
  assert.deepEqual(rows, [], 'rain in rows');
  U.uSnow.value = 0; w.userData.thin(0.5); assert.equal(w.geometry.instanceCount, 900);
  U.uSnow.value = 1; w.userData.thin(1); assert.equal(w.geometry.instanceCount, 2600); U.uSnow.value = 0;
});

test('the thread: laid along its points, and each new leg winds off from where the last one ended', () => {
  const w = makeThread(), g = w.mesh.geometry, end = (p) => p[p.length - 1], at = () => w.mesh.material.uniforms.uAt.value;
  w.show(null); assert.equal(w.mesh.visible, false);
  const one = Float32Array.of(0, 9, 4, 9, 4, 12), two = Float32Array.of(...one, 9, 12); w.show({ kind: 'red', points: one, k: 0 });
  assert.ok(w.mesh.visible); assert.equal(at(), 0); w.show({ kind: 'red', points: one, k: 1 }); const first = at(); assert.ok(first >= 6.99);
  w.show({ kind: 'red', points: two, k: 0 }); assert.equal(at(), first, 'what lies there stays');
  w.show({ kind: 'red', points: two, k: 1 }); assert.ok(at() >= first + 4.99); const n = g.drawRange.count / 6 + 1, P = g.attributes.position.array;
  assert.deepEqual([P[(n * 2 - 1) * 3], P[(n * 2 - 1) * 3 + 2]], [end(two) - 3, end(two)]);
  w.show({ kind: 'red', points: one, k: 0 }); assert.ok(at() >= 6.99, 'going back unwinds nothing');
  // far more than there is room for: cut short, never past the end of the list
  w.show({ kind: 'grey', points: Float32Array.from({ length: 4000 }, (_, i) => (i * 7) % 30 - 15), k: 1 });
  assert.ok(g.drawRange.count <= g.index.array.length);
});
