// The people of the town: 203 residents and 24 strangers, moved, dressed and handed their props as the snapshot says.
// createCast() is called by stage.js (CONTRACTS 10.7). Looks come from data/roster.js, bodies and gestures from people.js, things to
// hold from props.js. Feet are planted: a foot on the ground stays where it is until it is lifted, whatever the body does above it.
// Above the feet everything hangs on springs. A gesture is a wish; limbs start late, go a little too far and come back, and a body that
// stops walks on for a moment from the hips up. How stiff, how heavy and how quick is each person's own: manner() in people.js.
import { ROSTER } from '../data/roster.js';
import { SITES } from '../data/sites.js';
import { STAIRS, ground } from './layout.js';
import { FACES, HIP, LOD, MOODS, POSES, at3, dress, gesture, makePerson, manner, rest } from './people.js';
import { KIND, createPool } from './props.js';

const HIDDEN = 1, RIBBON = 2, CULPRIT = 4, NIGHTCAP = 8, LANTERN = 16, HATLESS = 64, N = 227, TINY = 1e-4, BESIDE = 0.086;
const S = Math.sin, C = Math.cos, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), names = Object.keys(POSES),
  does = Object.values(POSES), number = Object.fromEntries(names.map((n, i) => [n, i]));
const set = (...l) => { const a = new Uint8Array(names.length); for (const n of l) a[number[n]] = 1; return a; };
// what is done standing still turns into plain walking on the way; the rest may be done on foot
const AFOOT = set('stand', 'carry', 'run', 'sneak', 'push', 'holdup', 'cheer', 'wave');
// these say themselves where the arms go; the thing held follows
const OWN_ARMS = set('crier', 'sweep', 'fish', 'hammer', 'handover', 'holdup', 'open', 'paint', 'row', 'shove', 'crouch', 'feed',
  'aghast', 'cheer', 'wave');
// somebody's own stick or book is put away for work that needs both hands
const AT_EASE = set('stand', 'listen', 'talk', 'point', 'whisper', 'queue');
const IMPLIED = { hammer: 'hammer', fish: 'rod', paint: 'brush', sweep: 'broom' },
  implied = Uint8Array.from(names, (n) => KIND[IMPLIED[n]] ?? 0);
// snapshot faces are numbers of FACES; only the MOODS are carved
const LIKE = { shout: 'glee', ooh: 'worry', dull: 'calm', proud: 'calm' },
  mood = Uint8Array.from(Object.keys(FACES), (n) => MOODS.indexOf(LIKE[n] ?? n));
const OWN = Uint8Array.from(ROSTER, (r) => (r.look.hold === 'staff' || r.look.hold === 'book' ? KIND[r.look.hold] : 0));
const TIED = new Set(['mob', 'scarf', 'wig']);            // these do not fly off
const COLD = SITES.flatMap((s) => (s.key === 'loophole' ? [] : s.seats)), WARM = SITES.find((s) => s.key === 'loophole').seats;
const near = (list, x, z) => { for (let i = 0; i < list.length;
  i++) if (Math.abs(list[i][0] - x) + Math.abs(list[i][1] - z) < 0.3) return true; return false; };
const PARTS = ['b', 'h', 'aL', 'eL', 'aR', 'eR'], BONE = ['body', 'head', 'aL', 'eL', 'aR', 'eR'],
  // how quick each part is, against the stiffness of the whole: the head goes first, forearms trail
  QUICK = [0.85, 1.25, 1, 0.82, 1, 0.82], EXTRA = ['dy', 'reach', 'up', 'hop', 'sx'];
const wrap = (a) => Math.atan2(S(a), C(a));
/** One step of a damped spring: value at A[j], speed at A[j + 1]. w: how quick, z: 1 no overshoot, less: some. Sound at any dt. */
const spring = (A, j, to, w, z, dt) => { const a = w * dt, v = (A[j + 1] + a * w * (to - A[j])) / (1 + 2 * z * a + a * a); A[j + 1] = v;
  return A[j] += v * dt; };
// what is kept of each person's movement, value and speed: which way they face, how far the body tips on after a stop (forwards, sideways),
// the waddle, how far they have sat down, the thing that swings from the hand, the swing of the arms
const YAW = 0, TIP = 2, LIST = 4, ROLL = 6, SAT = 8, BOBZ = 10, BOBX = 12, VX = 14, VZ = 15, ARMS = 16, D = 18;

export function createCast(b, rig, opt = {}) {
  const levels = LOD[opt.tier] ?? LOD.high, phone = opt.tier === 'phone', items = [], people = new Array(N).fill(null),
    pool = createPool(b, rig, people, items, phone ? [0.55, 0.28] : opt.tier === 'medium' ? [0.85, 0.36] : [1, 0.36]);
  const early = [...new Set([...(opt.first ?? []), ...ROSTER.keys()])], late = early.splice(60), walk = createGait(), o = gesture(),
    P2 = { v: 0, phase: 0, side: '' };
  const animal = new Uint8Array(N), prop = new Uint8Array(N), pose = new Uint8Array(N), fresh = new Uint8Array(N),
    damp = new Float32Array(N), sees = new Int16Array(N).fill(-1), heed = new Float32Array(N),
    swing = new Float32Array(N), cur = new Float32Array(N * 36), extra = new Float32Array(N * 10),
    dyn = new Float64Array(N * D), was = new Float32Array(N * 2), seat = new Float32Array(N);
  const carve = (i) => { const { look } = ROSTER[i], p = makePerson(b, rig, look, i + 1, levels); p.root.sleep = true; p.item.who = i;
    p.m = manner(look, ROSTER[i].age, ROSTER[i].trade, i);
    people[i] = p; items.push(p.item); };

  /** What somebody has in hand: what the snapshot says; else what the pose needs; else their own stick or book. */
  function wants(i, snap) {
    const p = snap.people, marks = p.marks[i], ps = pose[i]; let k = p.prop[i]; const cap = marks & NIGHTCAP || k === KIND.nightcap;
    if (k === KIND.nightcap) k = 0; if (!k) k = implied[ps]; if (!k && marks & LANTERN) k = KIND.lantern;
      if (!k && !animal[i] && AT_EASE[ps]) k = OWN[i];
    prop[i] = k; pool.want(i, 0, k); pool.want(i, 1, k === KIND.brush ? KIND.pot : ps === number.sit && near(COLD, p.x[i], p.z[i]) ?
      KIND.seat : 0);
    pool.want(i, 2, cap ? KIND.nightcap : marks & (CULPRIT | RIBBON) ? KIND.bow : 0); return cap;
  }
  function act(i, snap, dt, env) {
    const p = snap.people, P = people[i], m = P.m, x = p.x[i], z = p.z[i], ps = pose[i], q = env.t * m.tempo + P.ph, it = pool.held(i, 0),
      def = it?.def, kg = def?.kg ?? 0, j = i * D, e = i * 10;
    // how fast they really go. Whatever has been put somewhere else starts afresh
    const mx = x - was[i * 2], mz = z - was[i * 2 + 1], new1 = fresh[i] || Math.abs(mx) + Math.abs(mz) > Math.max(0.7, dt * 14) ? 1 : 0;
      was[i * 2] = x; was[i * 2 + 1] = z; if (new1) for (let n = 0; n < D; n++) dyn[j + n] = 0;
    // the body turns after the eyes, and a little too far
    const ask = new1 ? 0 : wrap(p.yaw[i] - dyn[j + YAW]), fast = walk.speed(i); if (new1) dyn[j + YAW] = p.yaw[i];
      const yaw = spring(dyn, j + YAW, dyn[j + YAW] + ask, m.stiff * 0.95 + fast * 4, 0.7, dt), sn = S(yaw), cn = C(yaw);
    const g = walk.step(i, P, x, z, yaw, dt, new1, kg), going = g.v > 0.12, run = clamp((g.v - 1.7) / 1.6, 0, 1);
    // what the feet do suddenly, the weight above them does late
    if (dt > 0 && !new1) { const f = Math.min(1, dt * 25), dvx = (clamp(mx / dt, -3, 3) - dyn[j + VX]) * f,
        dvz = (clamp(mz / dt, -3, 3) - dyn[j + VZ]) * f, ahead = dvx * sn + dvz * cn, left = dvx * cn - dvz * sn; dyn[j + VX] += dvx;
      dyn[j + VZ] += dvz; dyn[j + TIP + 1] -= ahead * m.heft * (1 + 0.3 * kg); dyn[j + LIST + 1] += left * m.heft * 0.7;
      dyn[j + BOBZ + 1] -= ahead * 0.8; dyn[j + BOBX + 1] -= left * 0.8; }
    const tip = clamp(spring(dyn, j + TIP, 0, 8.5, 0.3, dt), -0.3, 0.3), list = clamp(spring(dyn, j + LIST, 0, 8.5, 0.35, dt), -0.2, 0.2),
      walked = Math.min(1, g.v), roll = spring(dyn, j + ROLL, g.side * walked, 11, 0.55, dt) * m.waddle * (1 + 0.3 * kg);
    P2.v = P.v; P2.n = i * 3.7; P2.phase = p.phase[i]; P2.side = def?.where ?? (animal[i] ? 'B' : ''); rest(o, q, P2);
    if (going && ps !== number.carry && ps !== number.push && ps !== number.sneak) {
      at3(o.b, 0.05 + 0.13 * run, 0, 0); o.h[0] = o.h[0] * 0.5 - 0.06 * run; o.h[1] *= 0.7 * (1 - run); o.h[2] = 0; o.sx = 0;
      at3(o.eL, -0.4 - 0.9 * run, 0, 0); at3(o.eR, -0.4 - 0.9 * run, 0, 0);
      if (ps === number.holdup || ps === number.cheer || ps === number.wave) { does[ps](o, q, P2); o.hop = 0; } }
    else does[ps](o, q, P2);
    if (def?.arms && !OWN_ARMS[ps] && (!o.legs || def.sits)) def.arms(o);
      if (animal[i] && !OWN_ARMS[ps]) { at3(o.aL, -0.12, 0, 0.62); at3(o.eL, -1.25, 0, -0.75); }
    if (kg && def.where !== 'B' && !OWN_ARMS[ps]) { // a full bucket on one side: lean to the other, that arm out
      if (def.where === 'R') { o.b[2] -= 0.09 * kg; o.aL[2] = 0.17 + 0.4 * kg; } else { o.b[2] += 0.09 * kg; o.aR[2] = -0.17 - 0.4 * kg; } }
    // a glance at somebody turns the head and a little of the body
    if (p.look[i] === sees[i]) heed[i] = 0; // not all at once: some notice sooner than others
    else if (new1 || (heed[i] += dt) > ((i * 37) % 23) * 0.022) { sees[i] = p.look[i]; heed[i] = 0; }
    const l = sees[i]; if (l >= 0 && l < N && !going) {
      const a = clamp(wrap(Math.atan2(p.x[l] - x, p.z[l] - z) - yaw), -1.1, 1.1); o.h[1] = o.h[1] * 0.3 + a * 0.7; o.b[1] += a * 0.25; }
    if (P.um || P.hood) { const w = env.wet > 0.3 && !(P.um && (def?.where === 'B' || o.legs || p.marks[i] & 128)) ? 1 : 0; // 128 is MARKS.BARE: the face a card is about
      damp[i] += (w - damp[i]) * (new1 ? 1 : Math.min(1, dt * 3)); if (damp[i] < 0.004) damp[i] = 0; const s = Math.max(TINY, damp[i]);
      if (P.um) { P.um.scale.setScalar(s); P.um.rotation.x = -tip * 0.8; P.um.rotation.z = S(q * 1.1) * 0.04 - roll * 0.05 - list;
        P.um.sleep = !damp[i]; if (damp[i] > 0.5) { at3(o.aR, -0.75, 0, 0.05); at3(o.eR, -1.15, 0, 0.1); } } else {
        P.hood.scale.setScalar(s); P.cloak.scale.setScalar(s); P.hood.sleep = P.cloak.sleep = !damp[i]; } }
    walk.split[i] = going ? 0 : o.split;
    // the swing of the arms comes on top of the gesture, or it would lag behind the legs; the forearms do lag
    const free = going && ps !== number.sneak && ps !== number.push && !OWN_ARMS[ps]; swing[i] += ((free ? 1 : 0) - swing[i]) * (new1 ? 1 :
        Math.min(1, dt * 9)); const big = swing[i] * m.swing,
      sl = big * (def && (def.where === 'L' || def.where === 'B') && def.arms || animal[i] ? 0 : 1),
      sr = big * (def && def.where !== 'L' && def.arms || damp[i] > 0.5 ? 0 : 1), arm = spring(dyn, j + ARMS, (g.left - g.right) * 0.5,
        30, 0.7, dt),
      twist = arm * 0.22 * (0.5 + 0.5 * m.swing);
    o.eL[0] -= Math.max(0, arm) * 1.1 * sl; o.eR[0] -= Math.max(0, -arm) * 1.1 * sr; o.b[0] += m.stoop; o.h[0] -= m.stoop * 0.7;
    // each limb on its spring
    for (let n = 0, c = i * 36; n < 6; n++) {
      const w = o[PARTS[n]], a = m.stiff * QUICK[n] * dt, aw = a * m.stiff * QUICK[n], den = 1 / (1 + 2 * m.give * a + a * a);
      for (let k = 0; k < 3; k++, c += 2) { if (new1) { cur[c] = w[k]; cur[c + 1] = 0; } else {
        const v = (cur[c + 1] + aw * (w[k] - cur[c])) * den; cur[c + 1] = v; cur[c] += v * dt; } } }
    for (let n = 0; n < 5; n++) { const to = o[EXTRA[n]]; if (new1) { extra[e + n * 2] = to; extra[e + n * 2 + 1] = 0; } else
      spring(extra, e + n * 2, to, 17, 0.62, dt); }
    const c = i * 36, late = clamp(dyn[j + YAW + 1] * 0.035, -0.28, 0.28), bob = g.fall * 0.05 * m.bounce;
      let B = P.body.rotation; B.x = cur[c] + tip; B.y = cur[c + 2] + twist - late; B.z = cur[c + 4] + roll * 0.055 + list;
      B = P.head.rotation; B.x = cur[c + 6] - tip * 0.6 - bob; B.y = cur[c + 8] - twist * 0.9 + clamp(ask * 0.8, -0.7, 0.7) + late * 0.5;
      B.z = cur[c + 10] - roll * 0.04 - list * 0.5;
      B = P.aL.rotation; B.x = cur[c + 12] - (arm * 0.95 + tip * 1.2) * sl; B.y = cur[c + 14]; B.z = cur[c + 16] + Math.max(0, bob) * 0.5;
      B = P.eL.rotation; B.x = cur[c + 18]; B.y = cur[c + 20]; B.z = cur[c + 22];
      B = P.aR.rotation; B.x = cur[c + 24] + (arm * 0.95 - tip * 1.2) * sr; B.y = cur[c + 26]; B.z = cur[c + 28] - Math.max(0, bob) * 0.5;
      B = P.eR.rotation; B.x = cur[c + 30]; B.y = cur[c + 32]; B.z = cur[c + 34];
    // sitting down takes a moment: knees and seat together, the back bent forward on the way
    let hip = g.hip - 0.012 * kg; const down = o.legs ? 1 : 0; if (new1) dyn[j + SAT] = down; else if (down || dyn[j + SAT]) {
      spring(dyn, j + SAT, down, 11, 0.8, dt); if (!down && dyn[j + SAT] < 0.002) dyn[j + SAT] = dyn[j + SAT + 1] = 0; }
    const sat = dyn[j + SAT]; if (sat) {
      if (down) { if (new1 || mx || mz || !seat[i]) seat[i] = near(WARM, x, z) || near(COLD, x, z) || ps === number.row ? 1 : 2; }
      const floor = seat[i] === 2, sink = floor ? (P.s.skirt ? -0.17 : -0.25) : 0, fold = P.s.skirt ? -0.77 : floor ? -1.5 : -1.4,
        kick = 4 * sat * (1 - sat) * (down ? 1 : 0.7); hip += (HIP + sink - hip) * sat; P.body.rotation.x += 0.34 * kick;
      for (let n = 0; n < 2; n++) { const b2 = n ? P.lR : P.lL, u = n ? -1 : 1, a = b2.position, r = b2.rotation;
        a.x += (u * 0.09 - a.x) * sat; a.y += (0.34 + sink - a.y) * sat; a.z += (0.03 - a.z) * sat;
        r.x += (fold + S(q * 1.3 + n * 2) * 0.03 - r.x) * sat; r.y += (u * 0.05 - r.y) * sat; r.z += (u * 0.08 - r.z) * sat;
          } if (down && sat > 0.9) walk.lift(i); } else seat[i] = 0;
    const hop = Math.max(0, extra[e + 6]); P.root.position.set(x, g.y + hop, z); P.root.rotation.y = yaw;
      P.body.position.set(extra[e + 8] * (1 - sat) - roll * 0.02, hip + o.y + extra[e], 0);
    if (it) hold(it, P, ps, e, j, g, dt, walked);
  }
  /** What hangs from a hand hangs straight down and swings; a stick is set down with every other step;
    a load in both arms goes with them. */
  function hold(it, P, ps, e, j, g, dt, walked) {
    const d = it.def, r = it.root, b = P.body.rotation; if (d.hang) { const R = d.where === 'R', u = R ? P.aR : P.aL, f = R ? P.eR : P.eL,
        h = d.hang; let az = 0, ax = 0;
      if (d.stick) az = (R ? g.right : g.left) * 0.45 * walked; else { // the hand moves, the thing comes after: a weight on a string
        const pz = (R ? 0.2 : -0.2) * b.y + b.x * 0.35, px = 0.15 * b.y - b.z * 0.35, w = d.swing ?? 7.5;
        az = clamp((spring(dyn, j + BOBZ, pz, w, 0.1, dt) - pz) * 3.2, -0.7, 0.7);
          ax = clamp((spring(dyn, j + BOBX, px, w, 0.1, dt) - px) * 3.2, -0.5, 0.5); }
      r.rotation.set(-(b.x + u.rotation.x + f.rotation.x) * h - az, 0, -(b.z + u.rotation.z + f.rotation.z) * h + ax); }
    if (d.where === 'B') { r.position.set(d.wide ? d.wide * P.s.stout : 0, extra[e + 4] - g.fall * 0.03, extra[e + 2]);
      r.rotation.set(-dyn[j + TIP] * 0.4, 0, -dyn[j + ROLL] * 0.03); }
      if (d.alt) pool.look(it, ps === number.open ? 1 : 0);
  }

  const cast = {
    items, people, pool, gait: walk,
    build(n) { for (; n > 0; n--) { if (early.length) carve(early.shift()); else if (pool.left) pool.build();
      else if (late.length) carve(late.shift()); else break; } return early.length + pool.left + late.length; },
    apply(snap, dt, env) {
      const p = snap.people, w = snap.beasts, count = Math.min(p.n, N); animal.fill(0);
        for (let j = 0; j < w.n; j++) if (w.held[j] >= 0 && w.held[j] < N && p.prop[w.held[j]] !== KIND.cage) animal[w.held[j]] = 1;
      for (let i = 0; i < N; i++) {
        const P = people[i]; if (!P) continue; const gone = i >= count || (p.marks[i] & HIDDEN) > 0, it = P.item; fresh[i] = 0;
        if (gone) { if (!it.hidden) { it.hidden = it.changed = true; P.root.sleep = true; for (let c = 0; c < 3; c++) pool.want(i, c, 0);
          } continue; }
        if (it.hidden) { it.hidden = false; it.changed = true; P.root.sleep = false; fresh[i] = 1; }
        let ps = p.pose[i] < names.length ? p.pose[i] : 0; if (p.speed[i] > 0.12 && !AFOOT[ps]) ps = 0; pose[i] = ps;
          const cap = wants(i, snap);
        dress(P, cap || (p.marks[i] & HATLESS && !TIED.has(P.s.hat)) || (P.hood && damp[i] > 0.4 && P.s.hat !== 'sou') ? 0 : 1,
          damp[i] > 0 || (env.wet > 0.3 && !!(P.um || P.hood)) ? 1 : 0, mood[p.face[i]] ?? 0);
      }
      pool.settle(env.cam); for (let i = 0; i < count; i++) if (people[i] && !people[i].item.hidden) act(i, snap, dt, env);
    },
    root(i) { const P = people[i]; return P && !P.item.hidden ? P.root : null; },
  };
  opt.cast = cast; return cast; // beasts.js finds the arms that carry an animal through the options all three parts share
}

// the wood of the stairs: ground() is a ramp there, but a foot belongs on a tread
const FLIGHTS = STAIRS.map(([x0, z0, y0, x1, z1, y1, w]) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round((y1 - y0) / 0.25);
  return { x0, z0, y0, ux: (x1 - x0) / l, uz: (z1 - z0) / l, l, n, run: l / n, half: w / 2 }; });
const TREAD = { hit: false, x: 0, z: 0, y: 0 };
/** The tread at this point: how high it is, and the nearest spot on it with room for a whole foot. */
function tread(x, z) {
  TREAD.hit = false; for (const f of FLIGHTS) { const dx = x - f.x0, dz = z - f.z0, t = dx * f.ux + dz * f.uz;
    if (t < 0 || t >= f.l) continue;
    if (Math.abs(dx * f.uz - dz * f.ux) > f.half) continue; const i = Math.min(f.n - 1, Math.floor(t / f.run)), mid = (i + 0.5) * f.run,
      to = mid + clamp(t - mid, -0.2 * f.run, 0.2 * f.run) - t; TREAD.hit = true; TREAD.x = x + f.ux * to; TREAD.z = z + f.uz * to;
    TREAD.y = f.y0 + 0.25 * (i + 1); break; } return TREAD; }

/**
 * Walking. The snapshot moves a body; the legs answer for it. A foot is either planted, at a fixed point of the street and turned as it was
 * set down, or on its way to the next one. One cycle covers 2A / duty: A is the reach of a leg to either side, duty the share of the time a
 * foot is down. At a run it is down for less, and the body flies between the steps, so even clockwork speed needs no sliding.
 */
export function createGait() {
  // mode: 0 planted, 1 stepping while walking, 2 stepping back under a body that has stopped
  const f = (n = 1) => new Float32Array(N * n), X = f(), Z = f(), Y = f(), G = f(), V = f(), phase = f(), fx = f(2), fz = f(2), fy = f(2),
    fa = f(2), sx = f(2), sz = f(2), sy = f(2), sa = f(2), ex = f(2), ez = f(2), ey = f(2), u = f(2), wasX = f(2), wasZ = f(2),
      wasY = f(2), late = f(2), ty = f(2), split = f(),
    hips = f(2), way = f(2), mode = new Uint8Array(N * 2), still = new Uint8Array(N);
  const out = { hip: HIP, y: 0, v: 0, left: 0, right: 0, side: 0, fall: 0 }, FREE = { stride: 1, lift: 1, toe: 0.12, bounce: 1, tempo: 1 };
  return {
    out, split, feet: { x: fx, z: fz, y: fy, mode }, speed: (i) => V[i],
    lift(i) { mode[i * 2] = mode[i * 2 + 1] = 0; still[i] = 2; },
    step(i, P, x, z, yaw, dt, fresh, load = 0) {
      const k = P.k, m = P.m ?? FREE, s = S(yaw), c = C(yaw), half = BESIDE * k, a0 = i * 2;
        let dx = x - X[i], dz = z - Z[i], d = Math.sqrt(dx * dx + dz * dz);
        const jump = fresh || d > Math.max(0.7, dt * 14), anew = jump || still[i] === 2;
      if (d > 1e-5 || jump) G[i] = ground(x, z); // whoever stands still need not ask again
      if (jump) Y[i] = G[i]; else if (Y[i] !== G[i]) { const most = Math.max(dt * 2.2, d * 1.4); Y[i] += clamp(G[i] - Y[i], -most, most); }
      if (anew) { d = 0; V[i] = 0; still[i] = 1; for (let j = 0; j < 2; j++) {
        const e = j ? -1 : 1; fx[a0 + j] = x + c * e * half; fz[a0 + j] = z - s * e * half; fy[a0 + j] = Y[i]; fa[a0 + j] = yaw + e * m.toe;
        mode[a0 + j] = 0; if (Math.abs(G[i] % 0.5 - 0.07) > 0.01) { const t = tread(fx[a0 + j], fz[a0 + j]); if (t.hit) fy[a0 + j] = t.y; }
        ty[a0 + j] = fy[a0 + j]; } }
      X[i] = x; Z[i] = z; if (dt > 0) V[i] += (d / dt - V[i]) * Math.min(1, dt * 12);
        const v = V[i], going = d > 1e-5 && v > 0.05, skirt = P.s.skirt ? 0.8 : P.s.coat ? 0.84 : 1;
      const A = clamp(0.07 + 0.125 * v, 0.07, v > 2 ? 0.25 : 0.205) * skirt * k * m.stride * (1 - 0.14 * load),
        duty = clamp(0.5 - (v - 1.4) * 0.085, 0.2, 0.5);
      // the way they are going, without the little shoves of a crowd: a foot in the air must not follow every one of them
      if (d > 1e-5) { const q = still[i] ? 1 : Math.min(1, dt * 14); dx = way[a0] += (dx / d - way[a0]) * q;
        dz = way[a0 + 1] += (dz / d - way[a0 + 1]) * q; const l = Math.sqrt(dx * dx + dz * dz); if (l > 0.3) { dx /= l; dz /= l; } }
      if (going) { if (still[i]) { still[i] = 0; phase[i] = duty / 2 + (i % 2 ? 0.5 : 0);
        // off again: a foot still in the air goes on from there
        for (let j = 0; j < 2; j++) if (mode[a0 + j] === 2) { const n = a0 + j, e = j ? -1 : 1; mode[n] = 0; phase[i] = j ? 0 : 0.5;
          fx[n] = x + c * e * half + wasX[n]; fz[n] = z - s * e * half + wasZ[n];
          fy[n] = wasY[n]; } } phase[i] = (phase[i] + d * duty / (2 * A)) % 1;
        } else still[i] = 1;
      let hip = 9, air = 0, down = 0, step = 0, on = 0; for (let j = 0; j < 2; j++) {
        const n = a0 + j, e = j ? -1 : 1, hx = x + c * e * half, hz = z - s * e * half, bone = j ? P.lR : P.lL, toe = yaw + e * m.toe;
          let ox, oz, rise = 0, floor = Y[i], face = fa[n];
        if (going) {
          // planted; on landing exactly where the step was aimed, whatever part of the frame it came down in
          const t = (phase[i] + j * 0.5) % 1; if (t < duty) {
            if (mode[n]) { const far = A * (1 - 2 * t / duty), aimed = mode[n] === 1; mode[n] = 0; fa[n] = face = toe;
              let tx = dx * far + (aimed ? ex[n] : 0), tz = dz * far + (aimed ? ez[n] : 0); // or, if the pace has just changed, where it is
              if (!anew && Math.abs(tx - wasX[n]) + Math.abs(tz - wasZ[n]) > 0.12 + 2 * d) { tx = wasX[n]; tz = wasZ[n]; }
              fx[n] = hx + tx; fz[n] = hz + tz;
              const r = tread(fx[n], fz[n]); fy[n] = wasY[n];
              if (r.hit) ty[n] = r.y; else {
              ty[n] = ground(fx[n], fz[n]); if (Math.abs(ty[n] - Y[i]) > 0.3) ty[n] = Y[i];
                } hips[a0 + 1] -= Math.min(2, v) * 0.14 * m.bounce * (1 + load); }
            ox = fx[n] - hx; oz = fz[n] - hz;
          } else {
            let w = (t - duty) / (1 - duty); if (mode[n] !== 1) { mode[n] = 1; late[n] = w > 0.9 ? 0.9 : w; sx[n] = fx[n] - hx;
              sz[n] = fz[n] - hz;
                sy[n] = fy[n]; sa[n] = fa[n];
                // where it will come down: on the stairs, the middle of a tread
                const far = (1 - w) * (1 - duty) * 2 * A / duty + A, r = tread(hx + dx * far, hz + dz * far);
                ex[n] = r.hit ? r.x - hx - dx * far : 0; ez[n] = r.hit ? r.z - hz - dz * far : 0;
                ey[n] = r.hit ? r.y : ground(hx + dx * far, hz + dz * far); if (!r.hit && Math.abs(ey[n] - Y[i]) > 0.45) ey[n] = Y[i]; }
            w = Math.max(0, (w - late[n]) / (1 - late[n])); const w1 = w * w * (3 - 2 * w); ox = sx[n] + (dx * A + ex[n] - sx[n]) * w1;
              oz = sz[n] + (dz * A + ez[n] - sz[n]) * w1; const up = ey[n] - sy[n],
              q = clamp(up > 0 ? w * 1.9 : w * 1.9 - 0.9, 0, 1); floor = sy[n] + up * q * q * (3 - 2 * q);
                face = sa[n] + wrap(toe - sa[n]) * w1;
              rise = S(w * Math.PI) * (0.05 + 0.03 * Math.min(1, v / 3)) * m.lift + (up > 0.1 ? S(w * Math.PI) * 0.03 : 0);
              if (t < 0.5) air = S((t - duty) / (0.5 - duty) * Math.PI) * 0.06; }
        } else {
          const l = split[i] * k * e, tx = s * l, tz = c * l; ox = (mode[n] ? hx + sx[n] : fx[n]) - hx;
            oz = (mode[n] ? hz + sz[n] : fz[n]) - hz;
          if (mode[n] === 1) { mode[n] = 2; u[n] = 0; ox = sx[n] = wasX[n]; oz = sz[n] = wasZ[n]; sa[n] = face; sy[n] = wasY[n]; }
          else if (!mode[n] && mode[a0 + 1 - j] !== 2 && (Math.abs(ox - tx) + Math.abs(oz - tz) > 0.05 * k ||
            Math.abs(wrap(toe - face)) > 0.3)) { mode[n] = 2; u[n] = 0; sx[n] = ox; sz[n] = oz; sa[n] = face; sy[n] = fy[n]; }
          if (mode[n] === 2) { u[n] = Math.min(1, u[n] + dt * m.tempo / 0.2); const w1 = u[n] * u[n] * (3 - 2 * u[n]);
            ox = sx[n] + (tx - sx[n]) * w1; oz = sz[n] + (tz - sz[n]) * w1; rise = S(u[n] * Math.PI) * 0.045 * m.lift;
            face = sa[n] + wrap(toe - sa[n]) * w1; let to = Y[i]; if (Math.abs(G[i] % 0.5 - 0.07) > 0.01) { const r = tread(hx + tx,
              hz + tz);
              if (r.hit) to = r.y; } floor = sy[n] + (to - sy[n]) * w1;
            if (u[n] >= 1) { mode[n] = 0; fx[n] = hx + tx; fz[n] = hz + tz; fy[n] = ty[n] = to; fa[n] = toe; hips[a0 + 1] -= 0.06; } }
        }
        if (!mode[n]) { floor = fy[n] += clamp(ty[n] - fy[n], -dt * 5, dt * 5); rise = 0; down += e; on++; step += floor - Y[i];
        } wasX[n] = ox; wasZ[n] = oz; wasY[n] = floor + rise * k;
        // from the hip to that point: the leg is stiff, so the hip comes down. The foot keeps its own direction, the leg turns with it
        const ca = C(face), sa1 = S(face); let lx = (ox * ca - oz * sa1) / k, lz = (ox * sa1 + oz * ca) / k;
          const r = Math.sqrt(lx * lx + lz * lz), most = HIP * 0.86; if (r > most) { lx *= most / r; lz *= most / r; }
        // it rolls from heel to toe, and that makes it longer
        const ax = -Math.asin(lz / HIP), h = Math.sqrt(HIP * HIP - lx * lx - lz * lz) + Math.abs(lz) * (lz < 0 ? 0.3 : 0.16);
        bone.position.x = e * BESIDE; bone.position.z = 0; bone.position.y = h + clamp((floor - Y[i]) / k, -0.3, 0.3) + rise;
          bone.rotation.x = ax; bone.rotation.y = face - yaw; bone.rotation.z = Math.asin(lx / HIP);
          if (!mode[n] && h < hip) hip = h; if (j) out.right = ax; else out.left = ax;
      }
      // the body rides over the feet on a spring: it sinks into each step and never leaps from one tread to the next
      if (hip > 1) hip = HIP - 0.02; if (on) hip += clamp(step / on / k, -0.25, 0.25) * 0.4;
        if (anew) { if (jump) { hips[a0] = hip; hips[a0 + 1] = 0; } } else spring(hips, a0, hip, 24, 0.75, dt);
      out.hip = hips[a0]; if (air) { P.lL.position.y += air; P.lR.position.y += air; out.hip += air;
        } out.fall = clamp(hips[a0 + 1], -1, 1);
        out.y = Y[i]; out.v = going ? v : 0; out.side = -down; return out;
    },
  };
}
