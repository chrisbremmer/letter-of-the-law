// node --import ./tests/stage/mini-three.mjs --test "tests/cast/*.test.mjs"
import test from 'node:test'; import assert from 'node:assert/strict';
import { theatre, env, empty, at } from './help.mjs';
const { createCast } = await import('../../game/stage/cast.js'), { createBeasts } = await import('../../game/stage/beasts.js'), { createSets } = await import('../../game/stage/sets.js');
const { POSES, FACES, HIP, gesture, rest } = await import('../../game/stage/people.js'), { PROPS, DEFS, KIND, KINDS } = await import('../../game/stage/props.js'), { SITES } = await import('../../game/data/sites.js'), { ground } = await import('../../game/stage/layout.js');
const { b, rig } = theatre(), opt = { tier: 'phone', first: [5, 7] }, cast = createCast(b, rig, opt), beasts = createBeasts(b, rig, opt), sets = createSets(b, rig, opt);
const pose = (n) => Object.keys(POSES).indexOf(n), finite = (o) => ['position', 'rotation', 'scale'].every((k) => ['x', 'y', 'z'].every((c) => Number.isFinite(o[k][c])));

test('sixty bodies first, the wanted ones among them, then everything else', () => {
  cast.build(60); assert.equal(cast.people.filter(Boolean).length, 60); assert.ok(cast.people[5] && cast.people[7]); assert.equal(cast.build(9999), 0); assert.equal(beasts.build(9999), 0); assert.equal(sets.build(9999), 0);
  assert.equal(cast.people.filter(Boolean).length, 227); assert.ok(rig.nodes.length < rig.room, `${rig.nodes.length} bones`);
  for (const l of [cast, beasts, sets]) for (const it of l.items) for (const r of it.lods) for (let k = 0; k < r.length; k += 2) assert.ok(r[k] >= 0 && r[k + 1] % 3 === 0 && r[k] + r[k + 1] <= b.ni);
  for (let i = 0; i < b.n * 3; i += 997) assert.ok(Number.isFinite(b.pos[i]));
});
test('the prop list keeps its order and everything on it but nothing has a shape', () => {
  assert.equal(PROPS[0], 'none'); assert.equal(PROPS[1], 'rat'); assert.equal(PROPS[25], 'goose'); assert.equal(PROPS[26], 'nightcap'); for (const k of KINDS.slice(1)) assert.ok(DEFS[k], k);
});
test('every gesture gives numbers, whatever is in hand', () => {
  for (const name in POSES) for (const side of ['', 'L', 'R', 'B']) for (const t of [0, 0.4, 3.3]) { const o = gesture(); rest(o, t); POSES[name](o, t, { v: 1, phase: t % 1, side }); for (const k of ['b', 'h', 'aL', 'eL', 'aR', 'eR']) for (const v of o[k]) assert.ok(Number.isFinite(v), name); for (const k of ['y', 'dy', 'legs', 'split', 'reach', 'up']) assert.ok(Number.isFinite(o[k]), `${name} ${k}`); }
});
test('a planted foot stays where it is, at any pace and on curves', () => {
  const s = empty(), p = s.people, i = 9, P = cast.people[i], worst = {}; p.marks[i] = 0;
  for (const [name, v, turn] of [['stroll', 0.7, 0], ['walk', 1.4, 0], ['curve', 1.4, 0.8], ['run', 2.7, 0], ['sweep', 8, 0.3]]) {
    let x = -12, z = 1.2, a = Math.PI / 2, was = null, slip = 0, planted = 0, frames = 0; p.x[i] = x; p.z[i] = z; p.yaw[i] = a; p.marks[i] = 1; cast.apply(s, 0.016, env()); p.marks[i] = 0;
    for (let f = 0; f < 200; f++) { const dt = f % 7 ? 1 / 60 : 1 / 30; a += turn * dt; x += Math.sin(a) * v * dt; z += Math.cos(a) * v * dt; p.x[i] = x; p.z[i] = z; p.yaw[i] = a; p.speed[i] = v; cast.apply(s, dt, env({ t: f / 60 })); rig.sync();
      const now = [P.lL, P.lR].map((l) => at(l, 0, -HIP, 0)), down = [0, 1].map((j) => cast.gait.feet.mode[i * 2 + j] === 0); frames++;
      for (let j = 0; j < 2; j++) if (down[j]) { planted++; if (was?.down[j]) slip = Math.max(slip, Math.hypot(now[j][0] - was.now[j][0], now[j][2] - was.now[j][2])); } was = { now, down }; }
    worst[name] = +slip.toFixed(4); assert.ok(planted > frames * 0.3, `${name}: planted ${planted}`);
  }
  console.log('most that a planted foot moves in one frame:', worst); for (const k in worst) assert.ok(worst[k] < 0.012, `${k} ${worst[k]}`);
});
test('on the stairs a planted foot stays put and stands on the step', () => {
  let best = 0, x = 0; for (let q = -24; q < 28; q += 0.5) { const seen = new Set(); for (let z = 0; z > -9; z -= 0.1) seen.add(ground(q, z).toFixed(2)); if (seen.size > best) { best = seen.size; x = q; } } assert.ok(best > 6, `${best} steps`);
  const s = empty(), p = s.people, i = 9, P = cast.people[i]; p.marks[i] = 1; cast.apply(s, 0.016, env()); p.marks[i] = 0; p.yaw[i] = Math.PI; let was = null, slip = 0, off = 0, high = -9, low = 9, n = 0;
  for (let z = 0; z > -9; z -= 1.1 / 60) { p.x[i] = x; p.z[i] = z; p.speed[i] = 1.1; cast.apply(s, 1 / 60, env()); rig.sync(); const now = [P.lL, P.lR].map((l) => at(l, 0, -HIP, 0)), down = [0, 1].map((j) => cast.gait.feet.mode[i * 2 + j] === 0);
    high = Math.max(high, P.root.position.y); low = Math.min(low, P.root.position.y);
    for (let j = 0; j < 2; j++) if (down[j]) { n++; off += Math.abs(now[j][1] - ground(now[j][0], now[j][2])) < 0.14 ? 0 : 1; if (was?.down[j]) slip = Math.max(slip, Math.hypot(now[j][0] - was.now[j][0], now[j][2] - was.now[j][2])); } was = { now, down }; }
  console.log(`stairs at x ${x}: climbed ${(high - low).toFixed(2)}, slip ${slip.toFixed(4)}, foot off its step in ${off} of ${n}`); assert.ok(high - low > 1); assert.ok(slip < 0.012); assert.ok(off < n * 0.1);
});
test('one thing in one pair of hands; the nearest are served first; the hidden drop everything', () => {
  const s = empty(), p = s.people; for (let i = 0; i < 60; i++) { p.marks[i] = 0; p.x[i] = i * 0.5 - 15; p.z[i] = i < 30 ? -8 : 4; p.prop[i] = KIND.pram; }
  const e = env(); for (let f = 0; f < 400; f++) cast.apply(s, 0.016, e); const have = []; for (let i = 0; i < 60; i++) if (cast.pool.held(i, 0)) have.push(i);
  assert.equal(have.length, DEFS.pram.n); assert.equal(new Set(have.map((i) => cast.pool.held(i, 0))).size, have.length); assert.ok(have.every((i) => i >= 30), have.join());
  p.marks.fill(1); cast.apply(s, 0.016, e); assert.ok(cast.pool.all.every((x) => x.who < 0 && x.hidden && x.root.sleep)); assert.ok(cast.people.every((P) => P.root.sleep && P.item.hidden)); assert.equal(cast.root(3), null);
});
test('face, hat, nightcap and bow follow the snapshot', () => {
  const s = empty(), p = s.people; p.marks[3] = 4; p.face[3] = Object.keys(FACES).indexOf('cross'); cast.apply(s, 0.016, env()); assert.equal(cast.pool.held(3, 2)?.kind, KIND.bow); const a = [...cast.people[3].item.lods[0]];
  p.marks[3] = 8; p.face[3] = Object.keys(FACES).indexOf('glee'); cast.apply(s, 0.016, env()); assert.equal(cast.pool.held(3, 2)?.kind, KIND.nightcap); assert.notDeepEqual([...cast.people[3].item.lods[0]], a); assert.equal(cast.people[3].item.lods[0][3], 0); p.marks[3] = 1; cast.apply(s, 0.016, env());
});
test('animals keep their coats when the list shifts, and none is shown that is not in it', () => {
  const s = empty(), B = s.beasts; B.n = 20; for (let i = 0; i < 20; i++) { B.kind[i] = i < 10 ? 0 : 4; B.x[i] = i; B.z[i] = 3; } beasts.apply(s, 0.016, env()); const was = beasts.root(12);
  for (let i = 0; i < 19; i++) { B.kind[i] = B.kind[i + 1]; B.x[i] = B.x[i + 1] + 0.02; } B.n = 19; beasts.apply(s, 0.016, env()); assert.equal(beasts.root(11), was); assert.equal(beasts.items.filter((x) => !x.hidden).length, 19); for (let i = 0; i < 19; i++) assert.ok(finite(beasts.root(i)));
  B.n = 1; B.kind[0] = 4; B.held[0] = 4; s.people.marks[4] = 0; s.people.x[4] = 9; s.people.z[4] = 3; cast.apply(s, 0.016, env()); beasts.apply(s, 0.016, env()); const r = beasts.root(0).position; assert.ok(Math.hypot(r.x - 9, r.z - 3) < 0.6 && r.y > 0.3, `${r.x} ${r.y} ${r.z}`);
  B.n = 0; s.people.marks[4] = 1; cast.apply(s, 0.016, env()); beasts.apply(s, 0.016, env()); assert.ok(beasts.items.every((x) => x.hidden));
});
test('the four gags put their wood up and take it away', () => {
  const s = empty(), S = s.sets, door = SITES.findIndex((x) => x.trade); S.n = 4; S.gag.set([0, 1, 2, 3]); S.a.set([39, 31, door, door]); S.b.set([406, 5, 0, 32]); S.k.set([1, 0.5, 0.3, 0.5]);
  for (let f = 0; f < 60; f++) sets.apply(s, 0.03, env()); for (let i = 0; i < 4; i++) assert.ok(sets.root(i) && finite(sets.root(i)), `gag ${i}`); const up = sets.items.filter((x) => !x.hidden).length; assert.ok(up >= 6 + 1 + 1 + 4, String(up)); // hutches and pram, desk, cage, coins
  S.n = 0; sets.apply(s, 0.03, env()); assert.ok(sets.items.every((x) => x.hidden));
});
test('nothing is made in the frame loop that has to be thrown away', () => { const s = empty(), p = s.people; for (let i = 0; i < 227; i++) { p.marks[i] = 0; p.x[i] = (i % 40) - 20; p.z[i] = (i % 7) - 1; p.prop[i] = i % 27; p.pose[i] = i % Object.keys(POSES).length; }
  const e = env({ wet: 1 }); for (let f = 0; f < 60; f++) cast.apply(s, 0.016, e); const t = process.cpuUsage().user; for (let f = 0; f < 200; f++) { for (let i = 0; i < 227; i++) p.x[i] += 0.02; e.t += 0.016; cast.apply(s, 0.016, e); } console.log('cast.apply', ((process.cpuUsage().user - t) / 200000).toFixed(2), 'ms CPU a frame with all 227 out'); for (const P of cast.people) assert.ok(finite(P.root) && finite(P.lL) && finite(P.lR) && finite(P.aR)); });
