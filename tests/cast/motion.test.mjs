// How people and animals move, a frame at a time: nothing leaps, nothing snaps, no two alike. Every test here is a fault that was seen
// in strips of frames. node --import ./tests/stage/mini-three.mjs --test "tests/cast/*.test.mjs"
import test from 'node:test'; import assert from 'node:assert/strict';
import { theatre, env, empty, at } from './help.mjs';
const { createCast } = await import('../../game/stage/cast.js'), { createBeasts } = await import('../../game/stage/beasts.js'),
  { createSets } = await import('../../game/stage/sets.js'), { POSES, HIP, manner, beat } = await import('../../game/stage/people.js'),
  { KIND } = await import('../../game/stage/props.js'), { SITES } = await import('../../game/data/sites.js');
const { b, rig } = theatre(), opt = { tier: 'phone' }, cast = createCast(b, rig, opt), beasts = createBeasts(b, rig, opt), dt = 1 / 60;
cast.build(9999); beasts.build(9999);
const wood = { vertices: b.n, indices: b.ni, bones: rig.nodes.length }, sets = createSets(b, rig, opt);
const pose = (n) => Object.keys(POSES).indexOf(n), Q = Math.PI / 2, gap = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
const SPOTS = { head: ['head', 0.3, 0], left: ['eL', -0.23, 0], right: ['eR', -0.23, 0], footL: ['lL', -0.36, 0.06], footR: ['lR', -0.36, 0.06], hip: ['body', 0, 0] };

/** Plays one person for some seconds. Gives the furthest that each part moves in one frame, and where everything was in every frame. */
function play(secs, tick, i = 33) {
  const s = empty(), p = s.people, most = {}, all = []; p.marks[i] = 1; cast.apply(s, dt, env()); p.marks[i] = 0; p.x[i] = 13; p.z[i] = 8;
  for (let t = 0; t < secs; t += dt) { tick(p, i, t); cast.apply(s, dt, env({ t: t + 3 })); rig.sync(); const P = cast.people[i], now = {};
    for (const k in SPOTS) { const [n, y, z] = SPOTS[k]; now[k] = at(P[n], 0, y, z); if (all.length) most[k] = Math.max(most[k] ?? 0, gap(now[k], all.at(-1)[k])); }
    now.body = P.body.rotation.x; now.turn = P.head.rotation.y; now.yaw = P.root.rotation.y; all.push(now); }
  return { most, all }; }
const go = (p, i, v) => { p.x[i] += Math.sin(p.yaw[i]) * v * dt; p.z[i] += Math.cos(p.yaw[i]) * v * dt; p.speed[i] = v; };

test('the wood is what it was: moving better has cost no corner and no bone', () =>
  assert.deepEqual(wood, { vertices: 1318438, indices: 3614061, bones: 3213 }));
test('nobody is lifted a whole step at a time: up and down the stairs the body rises smoothly', () => {
  for (const [z, yaw] of [[-3.8, Math.PI], [-8.5, 0]]) {
    const { most } = play(4.5, (p, i, t) => { if (!t) { p.x[i] = -6.65; p.z[i] = z; p.yaw[i] = yaw; } go(p, i, 1.1); }); assert.ok(most.hip < 0.07, `${most.hip}`); } });
test('sitting down and getting up take time, and so does throwing up the arms', () => {
  const sit = play(5, (p, i, t) => { p.pose[i] = t > 1 && t < 3 ? pose('sit') : 0; }).most; assert.ok(sit.head < 0.09 && sit.footL < 0.09, JSON.stringify(sit));
  const up = play(3, (p, i, t) => { p.pose[i] = t > 1 ? pose('cheer') : 0; }).most; assert.ok(up.left < 0.16 && up.hip < 0.07, JSON.stringify(up)); });
test('whoever stops dead rocks forward and comes back', () => {
  const { most, all } = play(4, (p, i, t) => { if (!t) p.yaw[i] = Q; go(p, i, t < 2 ? 1.4 : 0); });
  assert.ok(Math.max(most.footL, most.footR) < 0.13, JSON.stringify(most)); const end = all.at(-1).body;
  assert.ok(Math.max(...all.slice(120, 150).map((f) => f.body)) > end + 0.03, 'leans on'); });
test('stopping, starting and stopping again: no foot leaps', () => {
  const { most } = play(6, (p, i, t) => { if (!t) p.yaw[i] = Q; go(p, i, t % 0.9 < 0.5 ? 1.3 : 0); }); assert.ok(Math.max(most.footL, most.footR) < 0.2, JSON.stringify(most)); });
test('the head turns before the body, and a planted foot does not spin', () => {
  const { all } = play(2.5, (p, i, t) => { p.yaw[i] = t > 1 ? Math.min(1.6, (t - 1) * 6) : 0; }), f = all[64]; assert.ok(f.turn > f.yaw * 0.5, `${f.turn} ${f.yaw}`);
  for (let k = 1; k < all.length; k++) assert.ok(Math.abs(all[k].yaw - all[k - 1].yaw) < 0.2); });
test('standing still is not standing dead, and no two people are the same', () => {
  const s = empty(), p = s.people, l = Array.from({ length: 24 }, (_, k) => k * 8 + 1), H = l.map(() => []);
  l.forEach((i, k) => { p.marks[i] = 0; p.x[i] = 10 + k * 0.5; p.z[i] = 8; });
  for (let f = 0; f < 600; f++) { cast.apply(s, dt, env({ t: 20 + f * dt })); l.forEach((i, k) => H[k].push(cast.people[i].head.rotation.y)); }
  for (const h of H) assert.ok(Math.max(...h) - Math.min(...h) > 0.05, 'a head that never moves');
  const like = (a, c) => { const A = a.reduce((x, y) => x + y) / a.length, B = c.reduce((x, y) => x + y) / c.length; let ab = 0, aa = 0, bb = 0;
    a.forEach((x, k) => { const u = x - A, v = c[k] - B; ab += u * v; aa += u * u; bb += v * v; }); return ab / Math.sqrt(aa * bb); };
  let same = 0; for (let a = 0; a < 24; a++) for (let c = a + 1; c < 24; c++) if (like(H[a], H[c]) > 0.9) same++; assert.ok(same < 6, `${same} pairs move as one`);
  const m = [[20, 'thatcher'], [71, 'baker'], [9, null]].map(([age, trade], n) => JSON.stringify(manner({ build: 'stout' }, age, trade, n))); assert.equal(new Set(m).size, 3); });
test('a crowd does not turn its heads in the same instant', () => {
  const s = empty(), p = s.people, l = [1, 2, 3, 4, 5, 6, 7, 8], when = l.map(() => 0); l.forEach((i, k) => { p.marks[i] = 0; p.x[i] = 10 + k; p.z[i] = 8; });
  p.marks[40] = 0; p.x[40] = 40; p.z[40] = 8; for (let f = 0; f < 30; f++) cast.apply(s, dt, env({ t: f * dt })); const from = l.map((i) => cast.people[i].head.rotation.y);
  for (const i of l) p.look[i] = 40; for (let f = 1; f < 90; f++) { cast.apply(s, dt, env({ t: 0.5 + f * dt })); l.forEach((i, k) => { if (!when[k] && Math.abs(cast.people[i].head.rotation.y - from[k]) > 0.25) when[k] = f; }); }
  assert.ok(when.every(Boolean), when.join()); assert.ok(Math.max(...when) - Math.min(...when) > 10, when.join()); });
test('a hold is held: beat() rests between its moves and never jumps', () => {
  let still = 0, was = beat(0, 1, 0.2); for (let k = 1; k < 1000; k++) { const v = beat(k / 100, 1, 0.2); assert.ok(Math.abs(v - was) < 0.25); if (v === was) still++; was = v; } assert.ok(still > 600); });
test('when a rat goes in at a door, the geese after it in the list keep their places', () => {
  const s = empty(), B = s.beasts; B.n = 12; for (let i = 0; i < 12; i++) { B.kind[i] = i < 4 ? 0 : 4; B.x[i] = 10 + i * 0.35; B.z[i] = 8; B.yaw[i] = i; }
  for (let f = 0; f < 30; f++) beasts.apply(s, dt, env({ t: f * dt })); const who = [...Array(12).keys()].map((i) => beasts.root(i)), x = who.map((o) => o.position.x);
  for (let i = 0; i < 11; i++) { B.kind[i] = B.kind[i + 1]; B.x[i] = B.x[i + 1]; B.yaw[i] = B.yaw[i + 1]; } B.n = 11; beasts.apply(s, dt, env({ t: 0.6 }));
  for (let i = 3; i < 11; i++) { assert.equal(beasts.root(i), who[i + 1]); assert.ok(Math.abs(who[i + 1].position.x - x[i + 1]) < 0.02); } });
test('animals turn, they do not flip', () => {
  const s = empty(), B = s.beasts; B.n = 5; for (let i = 0; i < 5; i++) { B.kind[i] = i; B.x[i] = 10 + i; B.z[i] = 8; } for (let f = 0; f < 20; f++) beasts.apply(s, dt, env({ t: f * dt }));
  B.yaw.fill(3, 0, 5); let was = [0, 1, 2, 3, 4].map((i) => beasts.root(i).rotation.y); for (let f = 0; f < 90; f++) { beasts.apply(s, dt, env({ t: 0.4 + f * dt }));
    was = was.map((y, i) => { const n = beasts.root(i).rotation.y; assert.ok(Math.abs(n - y) < 0.4, `${i} ${n - y}`); return n; }); } assert.ok(was.every((y) => Math.cos(y - 3) > 0.9), was.join()); });
test('a cat that sits keeps its front paws under its chest', () => {
  const s = empty(), B = s.beasts; B.n = 1; B.kind[0] = 1; B.x[0] = 13; B.z[0] = 8; B.pose[0] = 2; for (let f = 0; f < 120; f++) beasts.apply(s, dt, env({ t: f * dt })); rig.sync();
  const o = beasts.root(0), legs = o.children.filter((c) => c !== o.children[0]).slice(0, 4); assert.ok(o.rotation.x < -0.4); assert.ok(legs.some((c) => c.position.z < -0.05), 'the legs come back with the body'); });
test('a hutch is set down and knocks: it does not grow out of the ground', () => {
  while (sets.build(9999)); const s = empty(), S = s.sets, site = SITES.findIndex((x) => x.trade); S.n = 1; S.gag[0] = 2; S.a[0] = site; S.k[0] = 0.3; let high = -9, tilt = 0;
  for (let f = 0; f < 90; f++) { sets.apply(s, dt, env({ t: f * dt })); const o = sets.root(0); if (o) { high = Math.max(high, o.position.y); tilt = Math.max(tilt, Math.abs(o.rotation.z)); } }
  assert.ok(high > sets.root(0).position.y + 0.1); assert.ok(tilt > 0.005); assert.ok(Math.abs(sets.root(0).scale.x - 1) < 1e-6); });
