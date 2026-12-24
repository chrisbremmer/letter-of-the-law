// staging.js: a row for every act, and a week in which nobody pops, jumps, wades or shares a place.
// Run with: node --import ./tests/shell/three-in-node.mjs --test "tests/show/*.test.mjs"
// lab-week.json.gz is one real week from lab/economy (made by lab-week.mjs), so that this does not wait for the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { STAGING, createStaging, ordinary } from '../../game/show/staging.js';
import * as routes from '../../game/show/routes.js';
import { createSnapshot, MARKS } from '../../game/show/snapshot.js';
import { ACTIONS } from '../../game/sim/data.js';
import { PROPS } from '../../game/stage/props.js';
import { FACES } from '../../game/stage/people.js';
import { playRecord } from '../fixtures/week.mjs';
import { watch } from './watch.mjs';

const TYPES = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
const lab = () => JSON.parse(gunzipSync(readFileSync(new URL('lab-week.json.gz', import.meta.url))),
  (k, v) => (v?.$ ? TYPES[v.$].from(v.v) : v));
/** Everybody goes from one act to another, slot after slot, so that every act is staged and every kind of place is overfull at times. */
function everything() {
  const p = ordinary(7); for (let s = 0; s < p.slots; s++) for (let i = 0; i < 227; i++) {
    const c = s * p.P + i; p.act[c] = (i + s * 5) % ACTIONS.length; p.good[c] = (i * 3 + s) % 18; if (i % 5 === 0) p.flags[c] |= 64; }
  p.loose.forEach((_, i) => { p.loose[i] = [400, 40, 30, 12, 90][i % 5]; }); return p; }
const clean = (r, late) => { for (const k of ['jump', 'pop', 'wall', 'elbows']) assert.deepEqual(r.bad[k].slice(0, 6), [], k);
  assert.ok(r.bad.late.length <= late, `${r.bad.late.length} late: ${r.bad.late.slice(0, 5)}`); };

test('every act has a row, with a prop and a face that exist', () => {
  for (const a of ACTIONS) { const r = STAGING[a]; assert.ok(r, a); assert.ok(r.place && r.pose, a);
    assert.ok(['good', 'trade'].includes(r.prop) || PROPS.includes(r.prop), `${a}: ${r.prop}`);
    if (r.face) assert.ok(r.face in FACES, r.face); }
  assert.deepEqual(Object.keys(STAGING).filter((a) => !ACTIONS.includes(a)), []); });
test('a real week: nobody jumps, pops, wades or shares a place, and nearly all arrive',
  () => { const r = watch(lab(), { fps: 30 }); clean(r, 5 * 8);
  assert.ok(r.seen.filter((s) => s.mode === 'hold' && s.to > 2).every((s) => s.on > 60), 'empty streets'); });
test('a real week, when the director does not say where a sweep ends', () => clean(watch(lab(), { fps: 30, plan: false }), 5 * 12));
test('an ordinary week', () => clean(watch(ordinary(1234), { fps: 60 }), 5 * 8));
test('every act at once', () => { const r = watch(everything(), { fps: 30 });
  for (const k of ['jump', 'pop', 'wall', 'elbows']) assert.deepEqual(r.bad[k].slice(0, 6), [], k); });
test('the hand-made fixture plays', () => { const r = watch(playRecord(), { fps: 30 });
  for (const k of ['jump', 'pop', 'wall', 'elbows']) assert.deepEqual(r.bad[k].slice(0, 6), [], k); });
test('it is cheap', () => { const r = watch(lab(), { fps: 60 }); assert.ok(r.ms.mean < 1, `mean ${r.ms.mean}`);
  assert.ok(r.ms.p95 < 2, `p95 ${r.ms.p95}`); });
test('loose animals keep to their limits and move no faster than animals', () => {
  let was = null; watch(everything(), { fps: 30, segments: [['hold', 3, 4, 5], ['hold', 4, 5, 5]],
    each: (sn) => { const b = sn.beasts, n = [0, 0, 0, 0, 0];
    for (let i = 0; i < b.n; i++) { n[b.kind[i]]++; assert.ok(Number.isFinite(b.x[i] + b.z[i] + b.yaw[i])); }
    [56, 20, 16, 8, 52].forEach((m, k) => assert.ok(n[k] <= m, `kind ${k}: ${n[k]}`)); was = b.n; } });
      assert.ok(was > 80, `${was} animals`); });
test('a card on the stroke of the next slot leaves everybody where the act was', () => {
  const play = lab(), st = createStaging({ play, routes }), sn = createSnapshot(), ahead = { to: 6, left: 0 };
    st.fill(sn, 5.01, 1 / 60, 'cut', ahead);
  for (let f = 1; f <= 300; f++) { ahead.left = 5000 - f * 1000 / 60; st.fill(sn, 5 + f / 300.01, 1 / 60, 'hold', ahead); }
    const x = sn.people.x.slice(), v = sn.people.speed.slice();
  ahead.to = 6; ahead.left = undefined; for (let f = 0; f < 120; f++) st.fill(sn, 6, 1 / 60, 'hold', ahead);
  // idlers stroll and porters come and go; whoever does anything else, and has arrived, stays put
  const moved = []; for (let i = 0; i < 227; i++) {
    const act = ACTIONS[play.act[5 * play.P + i]]; if (act !== 'idle' && act !== 'work' && !(sn.people.marks[i] & MARKS.HIDDEN) &&
    v[i] < 0.05 && Math.abs(sn.people.x[i] - x[i]) > 0.3) moved.push(`${i} ${act}`); }
  assert.deepEqual(moved, []); });
test('somebody carried off by a gag is taken back from where the gag leaves them', () => {
  const play = lab(), st = createStaging({ play, routes }), sn = createSnapshot(), p = sn.people; st.fill(sn, 5.01, 1 / 60, 'cut');
    let who = 0; while (p.marks[who] & MARKS.HIDDEN) who++;
  const d = routes.door(20); for (let f = 0; f < 60; f++) { st.fill(sn, 5.02, 1 / 60, 'hold'); p.x[who] = d.x; p.z[who] = d.z; }
    let px = d.x, pz = d.z, hid = 0;
  for (let f = 0; f < 240; f++) { st.fill(sn, 5.02, 1 / 60, 'hold'); const h = p.marks[who] & MARKS.HIDDEN;
    if (!h && !hid) assert.ok(Math.hypot(p.x[who] - px, p.z[who] - pz) < 0.3); hid = h; px = p.x[who]; pz = p.z[who]; } });
test('the same week twice gives the same picture',
  () => { const go = () => { let sum = 0; watch(lab(),
  { fps: 30, segments: [['sweep', 3, 14, 2], ['hold', 14, 15, 3]],
  each: (sn) => { for (let i = 0; i < 227; i++) sum += sn.people.x[i] * (i + 1); } }); return sum; }; assert.equal(go(), go()); });
test('somebody the director leads aside is not carried further with every frame', () => {
  const play = lab(), st = createStaging({ play, routes }), sn = createSnapshot(), p = sn.people; st.fill(sn, 5.01, 1 / 60, 'cut');
    let who = 0;
  while (p.marks[who] & MARKS.HIDDEN || ACTIONS[play.act[5 * play.P + who]] === 'idle') who++; const x = p.x[who];
  for (let f = 0; f < 120; f++) { st.fill(sn, 5.02, 1 / 60, 'hold'); p.x[who] += Math.min(1.5, f / 40); p.marks[who] |= MARKS.CHOSEN; }
    assert.ok(Math.abs(p.x[who] - x) < 1.7, `${p.x[who] - x}`); });
