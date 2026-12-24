// Animals: rats, cats, hens, pigs and geese, as many as snapshot.beasts says and never one more. createBeasts() is called by stage.js
// (CONTRACTS 10.7). Rows of the snapshot are not animals but places for them: match() keeps each animal with its own row while the list
// shifts, so nobody swaps coats in the middle of a street. An animal that is held goes under an arm, or into the cage or pram in hand.
import { L, rng, vary } from './builder.js';
import { ground } from './layout.js';
import { round } from './people.js';

const KIND = ['rat', 'cat', 'hen', 'pig', 'goose'], MOST = [96, 24, 24, 12, 64], S = Math.sin, HELD_Y = [0, 0.02, 0.02, 0, 0.02];
// ---- shapes: nose to +z, standing on y = 0
export function ratShape(b, tail = 1) {
  b.felt(0x5f5a62); b.at(0, 0.055, 0, 0, Math.PI / 2, 0, 1,
    () => b.lathe([[0, -0.13], [0.045, -0.11], [0.062, -0.04], [0.05, 0.05], [0.03, 0.11], [0.012, 0.145], [0, 0.15]], 10));
  for (const e of [-1, 1]) { b.mt(0xe09a98, L.SKIN, 0.5, 0, 0);
    b.at(e * 0.036, 0.098, 0.055, e * 0.5, -0.2, 0, 1, () => b.ball(0.028, 8, 5, { sq: 0.4 })); b.mt(0x120c0c, L.SKIN, 0.1, 0, 0);
    b.at(e * 0.027, 0.076, 0.102, () => b.ball(0.009, 5, 4)); }
  b.mt(0xe09a98, L.SKIN, 0.45, 0, 0); b.at(0, 0.055, 0.15, () => b.ball(0.012, 6, 4));
    b.tube([[0, 0.05, -0.12], [0.02 * tail, 0.03, -0.12 - 0.08 * tail], [-0.02 * tail, 0.025, -0.12 - 0.16 * tail],
    [0.015 * tail, 0.03, -0.12 - 0.24 * tail]], (t) => 0.013 * (1 - t * 0.7), 5);
}
export function gooseShape(b, whole) { // breast to +z
  b.mt(0xf8f3e8, L.COTTON, 0.8, 0, 0); b.at(0, 0.2, 0, 0, 1.35, 0, 1,
    () => b.lathe([[0, -0.27], [0.05, -0.22], [0.125, -0.08], [0.14, 0.05], [0.1, 0.17], [0, 0.22]], 14));
    b.mt(0xd9d4cc, L.COTTON, 0.8, 0, 0); for (const e of [-1, 1]) b.at(e * 0.11, 0.23, -0.04, 0, 1.4, e * 0.12, 1,
    () => b.ball(0.13, 10, 6, { sq: 0.35, sy: 1.4 }));
  if (whole) gooseNeck(b, -1);
}
export function gooseNeck(b, dir = 1) { b.mt(0xf8f3e8, L.COTTON, 0.8, 0, 0);
  b.tube([[0, 0.26, 0.13], [0, 0.36, 0.2], [0, 0.48, 0.19], [0, 0.56, 0.17 + (dir < 0 ? -0.02 : 0.02)]], (t) => 0.055 - t * 0.014, 8);
  b.at(0, 0.58, 0.18, dir < 0 ? 2.2 : 0, () => { b.ball(0.056, 10, 7); b.mt(0xe88a2a, L.SKIN, 0.35, 0, 0);
  b.at(0, -0.008, 0.045, 0, Math.PI / 2, 0, 1, () => b.lathe([[0.03, 0], [0.024, 0.05], [0, 0.085]], 8, { sq: 0.6 }));
  b.mt(0x120c0c, L.SKIN, 0.1, 0, 0); for (const e of [-1, 1]) b.at(e * 0.042, 0.016, 0.026, () => b.ball(0.011, 6, 4)); }); }
const foot = (b, e, c, z, h, web) => { b.mt(c, L.SKIN, 0.4, 0, 0); b.beam([e, 0, z - 0.03], [e, h, z - 0.05], 0.02, 0.02, { b: 0 });
  b.at(e, 0, z, () => b.box(web, 0.014, web * 1.4, { b: 0 })); };
export function henShape(b, c, whole) {
  b.mt(c, L.COTTON, 0.85, 0, 0); b.at(0, 0.17, 0, 0, 1.2, 0, 1,
    () => b.lathe([[0, -0.2], [0.05, -0.17], [0.11, -0.05], [0.115, 0.04], [0.07, 0.13], [0, 0.16]], 13));
    for (const [x, y, z, a] of [[0, 0.3, -0.17, -0.5], [0.03, 0.27, -0.19, -0.8], [-0.03, 0.27, -0.19, -0.8]]) b.at(x, y, z, 0, a, 0, 1,
    () => b.ball(0.055, 7, 5, { sy: 1.7, sq: 0.35 }));
  const [r, g, u] = b.c; b.c = [r * 0.72, g * 0.72, u * 0.72];
    for (const e of [-1, 1]) b.at(e * 0.095, 0.19, -0.01, 0, 1.3, e * 0.12, 1, () => b.ball(0.09, 9, 5, { sq: 0.35, sy: 1.25 }));
    if (whole) b.at(0, 0.24, 0.1, () => henHead(b, c));
}
const henHead = (b, c) => { b.mt(c, L.COTTON, 0.85, 0, 0);
  b.tube([[0, -0.03, -0.02], [0, 0.05, 0.02], [0, 0.11, 0.03]], (t) => 0.056 - t * 0.014, 8);
  b.at(0, 0.13, 0.035, () => { b.ball(0.047, 9, 6); b.mt(0xd03326, L.SKIN, 0.5, 0, 0);
  for (let i = 0; i < 3; i++) b.at(0, 0.05 - Math.abs(i - 1) * 0.008, 0.024 - i * 0.026,
  () => b.ball(0.019, 6, 4, { sq: 1.1, sy: 1.25 })); b.at(0, -0.045, 0.042, () => b.ball(0.016, 6, 4, { sy: 1.5 }));
  b.mt(0xe8a23a, L.SKIN, 0.35, 0, 0); b.at(0, -0.005, 0.04, 0, Math.PI / 2, 0, 1, () => b.lathe([[0.02, 0], [0, 0.045]], 6));
  b.mt(0x120c0c, L.SKIN, 0.1, 0, 0); for (const e of [-1, 1]) b.at(e * 0.038, 0.01, 0.022, () => b.ball(0.009, 5, 4)); }); };
const HK = 0.72; // cats are carved like the dog of the final scene, at this size
const catBody = (b, c, K) => { b.felt(c); b.at(0, 0.3 * K, 0, 0, Math.PI / 2, 0, 1,
  () => b.lathe([[0, -0.26 * K], [0.09 * K, -0.22 * K], [0.12 * K, 0], [0.12 * K, 0.16 * K], [0.06 * K, 0.26 * K], [0, 0.27 * K]], 12));
  };
const catLeg = (b, c, K, x, z) => { b.felt(c); b.at(x, 0, z,
  () => b.lathe([[0.03 * K, 0], [0.036 * K, 0.03], [0.032 * K, 0.2 * K], [0, 0.26 * K]], 7)); };
const catHead = (b, c, K) => { b.felt(c); b.ball(0.12 * K, 12, 8); b.at(0, -0.03 * K, 0.09 * K, () => b.ball(0.065 * K, 8, 6));
  for (const e of [-1, 1]) b.at(e * 0.07 * K, 0.08 * K, 0, 0, 0, -e * 0.3, 1, () => b.lathe([[0.045 * K, 0], [0, 0.11 * K]], 6));
  b.mt(0xd98a88, L.SKIN, 0.3, 0, 0); b.at(0, -0.01 * K, 0.15 * K, () => b.ball(0.02 * K, 6, 4)); b.mt(0x1a1210, L.SKIN, 0.15, 0, 0);
  for (const e of [-1, 1]) b.at(e * 0.05 * K, 0.035 * K, 0.1 * K, () => b.ball(0.018 * K, 6, 4)); };
const catTail = (b, c, K) => { b.felt(c); b.tube([[0, 0, 0], [0, 0.1 * K, -0.08 * K], [0, 0.24 * K, -0.08 * K], [0.02, 0.32 * K, -0.02]],
  (t) => 0.03 * K * (1 - t * 0.5), 6); };
export function catShape(b, c) { catBody(b, c, HK);
  for (const e of [-1, 1]) for (const z of [-0.16, 0.16]) catLeg(b, c, HK, e * 0.07 * HK, z * HK);
  b.at(0, 0.42 * HK, 0.26 * HK, () => catHead(b, c, HK)); b.at(0, 0.36 * HK, -0.24 * HK, () => catTail(b, c, HK)); }
const pigBody = (b, c) => { b.felt(c); b.at(0, 0.27, 0, 0, Math.PI / 2, 0, 1,
  () => b.lathe([[0, -0.33], [0.1, -0.31], [0.17, -0.2], [0.185, 0.02], [0.16, 0.2], [0.08, 0.3], [0, 0.31]], 15));
  b.tube([[0, 0.31, -0.32], [0.035, 0.35, -0.36], [0, 0.375, -0.38], [-0.03, 0.34, -0.4], [0.005, 0.32, -0.42]], 0.013, 5); };
const pigHead = (b, c) => { b.felt(c); b.ball(0.13, 12, 8, { sy: 0.95 }); b.mt(0xe0938c, L.SKIN, 0.45, 0, 0);
  b.at(0, -0.03, 0.1, 0, Math.PI / 2, 0, 1, () => b.lathe([[0.062, -0.03], [0.058, 0.055], [0.05, 0.065], [0, 0.065]], 11));
  b.mt(0x3a1c1a, L.SKIN, 0.3, 0, 0); for (const e of [-1, 1]) {
  b.at(e * 0.022, -0.03, 0.163, () => b.ball(0.011, 5, 4)); b.at(e * 0.062, 0.035, 0.108, () => b.ball(0.014, 6, 4)); } b.felt(c);
  for (const e of [-1, 1]) b.at(e * 0.085, 0.095, 0.03, 0, 0.7, -e * 0.5, 1, () => b.ball(0.052, 7, 5, { sq: 0.35, sy: 1.35 })); };
export function pigShape(b, c = 0xe3a59a) { pigBody(b, c);
  for (const e of [-1, 1]) for (const z of [-0.17, 0.16]) pigLeg(b, c, e * 0.09, z); b.at(0, 0.3, 0.29, () => pigHead(b, c)); }
const pigLeg = (b, c, x, z) => { b.felt(c); b.at(x, 0, z, () => b.lathe([[0.034, 0.03], [0.045, 0.17], [0, 0.22]], 8));
  b.mt(0x5a3a36, L.SKIN, 0.5, 0, 0); b.at(x, 0, z, () => b.lathe([[0.034, 0], [0.037, 0.035], [0, 0.04]], 8)); };
const CATS = [0x3a343c, 0xd98a45, 0x8d8790, 0xe9ddc8, 0x6b4a35], HENS = [0xb5642f, 0xf2e8d6, 0x8a4a2c, 0x3d3638],
  PIGS = [0xe3a59a, 0xd98f86, 0xc9958a];
export const coat = (kind, i) => (kind === 1 ? CATS : kind === 2 ? HENS : PIGS)[i % (kind === 1 ? 5 : kind === 2 ? 4 : 3)];

// body bone, then parts that move: head, tail, two sets of feet. A set of feet slides under the body and is planted like a person's
const STEP = [0, 0.085, 0.045, 0.06, 0.055], SIZE = [1.2, 1, 1, 1, 1];
export function createBeasts(b, rig, opt = {}) {
  const phone = opt.tier === 'phone', levels = phone ? [0.5, 0.28] : [1, 0.36], items = [], all = [], byKind = KIND.map(() => []),
    todo = [], cap = MOST.map((n, k) => (phone && (k === 0 || k === 2) ? n / 2 : n));
  for (let round = 0; round < 96; round++) for (let k = 0; k < 5; k++) if (round < cap[k]) todo.push(k); // a few of each first
  const row = new Int16Array(220).fill(-1), shown = new Uint8Array(5);
  const on = (o, f) => { b.bone = o.idx; round(b, f); };
  function carve(k) {
    const n = byKind[k].length, r = rng(k * 991 + n * 37), o = rig.add(),
      a = { k, n, o, row: -1, x: 0, z: 0, y: 0, ph: r() * 9, d: 0, v: 0, peck: 0, sit: 0, size: SIZE[k] * r.r(0.93, 1.07) }, keep = b.r,
      c = k ? vary(coat(k, n), r, 0.06) : 0; o.sleep = true;
    if (k) { a.head = rig.add(o); if (k === 1) a.tail = rig.add(o); a.f0 = rig.add(o); a.f1 = rig.add(o); }
    if (k === 1) { a.head.position.set(0, 0.42 * HK, 0.26 * HK); a.tail.position.set(0, 0.36 * HK, -0.24 * HK); }
      if (k === 2) a.head.position.set(0, 0.24, 0.1); if (k === 3) a.head.position.set(0, 0.3, 0.29);
    const lods = levels.map((q) => { const s = b.ni; b.q = q; b.r = rng(k * 77 + n);
      if (k === 0) on(o, () => ratShape(b));
      else if (k === 4) { on(o, () => gooseShape(b, false)); on(a.head, () => gooseNeck(b));
        [a.f0, a.f1].forEach((f, i) => on(f, () => foot(b, i ? -0.05 : 0.05, 0xe88a2a, 0.05, 0.13, 0.07))); }
      else if (k === 2) { on(o, () => henShape(b, c, false)); on(a.head, () => henHead(b, c));
        [a.f0, a.f1].forEach((f, i) => on(f, () => foot(b, i ? -0.04 : 0.04, 0xe0a23a, 0.03, 0.1, 0.05))); }
      else if (k === 1) { on(o, () => catBody(b, c, HK)); on(a.head, () => catHead(b, c, HK)); on(a.tail, () => catTail(b, c, HK));
        [a.f0, a.f1].forEach((f, i) => on(f, () => { for (const e of [-1, 1]) catLeg(b, c, HK, e * 0.07 * HK,
        (e * (i ? 1 : -1)) * 0.16 * HK); })); }
      else { on(o, () => pigBody(b, c)); on(a.head, () => pigHead(b, c));
        [a.f0, a.f1].forEach((f, i) => on(f, () => { for (const e of [-1, 1]) pigLeg(b, c, e * 0.09, e * (i ? 1 : -1) * 0.165); })); }
      return [s, b.ni - s]; }); b.q = 1; b.r = keep; b.bone = 0;
    a.item = { root: o, lods, hidden: true, changed: false }; items.push(a.item); byKind[k].push(all.length); all.push(a);
  }
  /** Gives every row an animal of its kind: the one it had, else the free one that was last seen nearest. */
  function match(B, n) {
    for (const a of all) a.row = -1; let lost = 0;
    for (let i = 0; i < n; i++) { const a = all[row[i]];
      if (a && a.k === B.kind[i] && a.row < 0 && Math.abs(a.x - B.x[i]) + Math.abs(a.z - B.z[i]) < 0.7) a.row = i;
      else { row[i] = -1; lost++; } }
    if (lost) for (let i = 0; i < n; i++) if (row[i] < 0) {
      let best = -1, d0 = Infinity; for (const id of byKind[B.kind[i]]) {
      const a = all[id]; if (a.row >= 0) continue; const d = a.item.hidden ? 1e6 : Math.abs(a.x - B.x[i]) + Math.abs(a.z - B.z[i]);
      if (d < d0) { d0 = d; best = id; } }
      if (best >= 0) { all[best].row = i; row[i] = best; if (d0 > 0.7) all[best].v = -1; } } // v -1: it starts afresh, no step in between
    for (let i = n; i < row.length; i++) row[i] = -1;
  }
  function move(a, B, dt, t) {
    const i = a.row, o = a.o, k = a.k, who = B.held[i], P = who >= 0 ? opt.cast?.people[who] : null, q = t + a.ph;
      let x = B.x[i], z = B.z[i];
    if (P && !P.item.hidden) { carried(a, P, who, q); a.x = x; a.z = z; return; }
    const g = ground(x, z), dx = x - a.x, dz = z - a.z, d = a.v < 0 ? 0 : Math.sqrt(dx * dx + dz * dz);
      if (a.v < 0) { a.y = g; a.v = 0; } a.y += Math.max(-dt * 3 - d, Math.min(dt * 3 + d, g - a.y));
      if (dt) a.v += (Math.min(9, d / dt) - a.v) * Math.min(1, dt * 12); a.d += d; a.x = x; a.z = z;
    const go = Math.min(1, a.v * 5), pose = B.pose[i], ease = Math.min(1, dt * 6), down = pose === 1 ? 1 : 0;
      a.sit += ((pose === 2 ? 1 : 0) - a.sit) * ease;
      a.peck += (down * (0.55 + 0.45 * Math.sign(S(q * 5.5))) - a.peck) * Math.min(1, dt * 14);
    o.rotation.set(0, B.yaw[i], 0); let lift = 0;
    if (k === 0) { lift = Math.abs(S(a.d * 11 + a.ph)) * 0.025 * go; o.rotation.y += S(a.d * 7 + a.ph) * 0.14 * go;
      o.rotation.x = a.peck * 0.12 - (1 - go) * Math.max(0, S(q * 0.8)) ** 4 * 0.45; }
    else feet(a, d, go);
    if (k === 4) { o.rotation.z = S(a.ph2 ?? 0) * 0.07 * go; o.rotation.x = a.peck * 0.22;
      a.f0.rotation.x = a.f1.rotation.x = a.peck * -0.22; const n = a.peck * 1.7, cn = Math.cos(n), sn = S(n); a.head.rotation.x = n;
      a.head.position.set(0, 0.26 - 0.26 * cn + 0.13 * sn, 0.13 - 0.26 * sn - 0.13 * cn);
      a.head.rotation.y = S(q * 0.6) * 0.35 * (1 - a.peck); }
    else if (k === 2) { o.rotation.z = S(a.ph2 ?? 0) * 0.05 * go; o.rotation.x = a.peck * 0.45; a.head.rotation.x = a.peck * 0.9;
      a.head.position.z = 0.1 + S((a.ph2 ?? 0) * 2) * 0.022 * go;
      a.head.rotation.y = Math.round(S(q * 0.9) * 2) * 0.3 * (1 - a.peck) * (1 - go); }
    else if (k === 1) { o.rotation.x = -a.sit * 0.62; lift -= a.sit * 0.035; a.f0.rotation.x = a.f1.rotation.x = a.sit * 0.62;
      a.head.rotation.x = a.sit * 0.55 + a.peck * 0.6 + S(q * 0.8) * 0.1; a.head.rotation.y = S(q * 0.5) * 0.7 * (1 - go);
      a.tail.rotation.z = S(q * 1.6) * 0.45; a.tail.rotation.x = a.sit * -0.9; }
    else if (k === 3) { lift += Math.abs(S(a.ph2 ?? 0)) * 0.008 * go; a.head.rotation.x = 0.1 + a.peck * 0.55;
      a.head.position.y = 0.3 - a.peck * 0.09; a.head.rotation.y = S(q * 0.7) * 0.3 * (1 - go); }
    o.position.set(x, a.y - 0.02 + lift, z); o.scale.setScalar(a.size);
  }
  /** Two sets of feet, one down and going back under the body as fast as the body goes forward, one in the air on its way to the front. */
  function feet(a, d, go) {
    const A = STEP[a.k] * (1 + Math.min(1.6, a.v) * 0.45), duty = a.v < 0.4 ? 0.5 : Math.max(0.3, 0.5 - (a.v - 0.4) * 0.16);
      a.ph2 = ((a.ph2 ?? 0) + d / a.size * duty / (2 * A) * Math.PI * 2) % (Math.PI * 2);
    for (let j = 0; j < 2; j++) { const t = (a.ph2 / (Math.PI * 2) + j * 0.5) % 1, f = j ? a.f1 : a.f0, w = (t - duty) / (1 - duty),
      m = w * w * (3 - 2 * w); f.position.z = (t < duty ? A * (1 - 2 * t / duty) : A * (2 * m - 1)) * go;
      f.position.y = t < duty ? 0 : S(w * Math.PI) * 0.045 * go; }
  }
  const M = { x: 0, y: 0, z: 0 };
  function carried(a, P, who, q) { // under the left arm; in the cage, if that is what they hold
    const o = a.o, box = opt.cast.pool.held(who, 0), e = P.body.matrix.elements,
      c = box && KEEP[box.def.where === 'B' && box.def.alt ? 0 : 1], s = P.k; const [lx, ly, lz, turn] = c ?? KEEP[1];
      M.x = lx * (c === KEEP[0] ? 1 : P.s.stout); M.y = ly + (HELD_Y[a.k] ?? 0); M.z = lz;
    if (P.body.matrixAutoUpdate) P.body.updateMatrix();
      const X = (e[0] * M.x + e[4] * M.y + e[8] * M.z + e[12]) * s, Y = (e[1] * M.x + e[5] * M.y + e[9] * M.z + e[13]) * s,
      Z = (e[2] * M.x + e[6] * M.y + e[10] * M.z + e[14]) * s, w = P.root.rotation.y, cw = Math.cos(w), sw = S(w), p = P.root.position;
    o.position.set(p.x + X * cw + Z * sw, p.y + Y, p.z - X * sw + Z * cw);
      o.rotation.set(P.body.rotation.x + S(q * 3) * 0.04, w + P.body.rotation.y + turn, P.body.rotation.z - 0.12);
      o.scale.setScalar(a.size * (a.k === 3 ? 0.62 : 0.9)); a.v = -1; a.y = p.y;
    if (a.f0) { a.f0.position.set(0, 0.03, 0.02 + S(q * 7) * 0.03); a.f1.position.set(0, 0.03, 0.02 - S(q * 7) * 0.03);
      a.f0.rotation.x = a.f1.rotation.x = 0; } if (a.head) {
      if (a.k === 4) a.head.position.set(0, 0, 0); a.head.rotation.set(S(q * 0.9) * 0.15, 0.5 + S(q * 0.6) * 0.5, 0); }
      if (a.tail) a.tail.rotation.set(-0.7, 0, S(q * 1.8) * 0.4);
  }
  return {
    items, build(n) { while (n-- > 0 && todo.length) { carve(todo.shift()); } return todo.length; },
    apply(snap, dt, env) {
      const B = snap.beasts, n = Math.min(B.n, 220), less = env.load ?? 0; match(B, n); shown.fill(0);
      for (const a of all) { const out = a.row < 0 || (less > 1 && B.held[a.row] < 0 && a.k === 0 && a.n % 4 < less - 1);
        if (out !== a.item.hidden) { a.item.hidden = out; a.item.changed = true; a.o.sleep = out; if (!out) { a.v = -1; } }
        if (!out) { move(a, B, dt, env.t); shown[a.k]++; } }
    },
    root(i) { const a = all[row[i]]; return a && !a.item.hidden ? a.o : null; },
  };
}
const KEEP = [[0, 0.0, 0.36, 0.5], [0.27, 0.04, 0.02, 0.15]]; // in the cage, under the arm: x, y, z in front of the hips, turn
