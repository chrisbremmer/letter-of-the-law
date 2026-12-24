// The people of the town: 203 residents and 24 strangers, moved, dressed and handed their props as the snapshot says.
// createCast() is called by stage.js (CONTRACTS 10.7). Looks come from data/roster.js, bodies and gestures from people.js, things to
// hold from props.js. Feet are planted: a foot on the ground stays where it is until it is lifted, whatever the body does above it.
import { ROSTER } from '../data/roster.js';
import { SITES } from '../data/sites.js';
import { ground } from './layout.js';
import { FACES, HIP, LOD, MOODS, POSES, at3, dress, gesture, makePerson, rest } from './people.js';
import { KIND, createPool } from './props.js';

const HIDDEN = 1, RIBBON = 2, CULPRIT = 4, NIGHTCAP = 8, LANTERN = 16, HATLESS = 64, N = 227, TINY = 1e-4, BESIDE = 0.086;
const S = Math.sin, C = Math.cos, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), names = Object.keys(POSES),
  number = Object.fromEntries(names.map((n, i) => [n, i]));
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
const PARTS = ['b', 'h', 'aL', 'eL', 'aR', 'eR'], BONE = ['body', 'head', 'aL', 'eL', 'aR', 'eR'];

export function createCast(b, rig, opt = {}) {
  const levels = LOD[opt.tier] ?? LOD.high, phone = opt.tier === 'phone', items = [], people = new Array(N).fill(null),
    pool = createPool(b, rig, people, items, phone ? [0.55, 0.28] : opt.tier === 'medium' ? [0.85, 0.36] : [1, 0.36]);
  const early = [...new Set([...(opt.first ?? []), ...ROSTER.keys()])], late = early.splice(60), walk = createGait(), o = gesture(),
    P2 = { v: 0, phase: 0, side: '' };
  const animal = new Uint8Array(N), prop = new Uint8Array(N), pose = new Uint8Array(N), fresh = new Uint8Array(N),
    damp = new Float32Array(N), sway = new Float32Array(N), swing = new Float32Array(N), cur = new Float32Array(N * 18),
    extra = new Float32Array(N * 3);
  const carve = (i) => { const { look } = ROSTER[i], p = makePerson(b, rig, look, i + 1, levels); p.root.sleep = true; p.item.who = i;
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
    const p = snap.people, P = people[i], x = p.x[i], z = p.z[i], yaw = p.yaw[i], ps = pose[i], q = env.t + P.ph, new1 = fresh[i],
      it = pool.held(i, 0), def = it?.def, g = walk.step(i, P, x, z, yaw, dt, new1), going = g.v > 0.12,
      k = new1 ? 1 : Math.min(1, dt * 9), run = clamp((g.v - 1.7) / 1.6, 0, 1);
    rest(o, q); P2.v = P.v; P2.phase = p.phase[i]; P2.side = def?.where ?? (animal[i] ? 'B' : '');
    if (going && ps !== number.carry && ps !== number.push && ps !== number.sneak) {
      o.b[0] = 0.05 + 0.13 * run; at3(o.h, S(q * 0.9) * 0.05 - 0.06 * run, S(q * 0.41) * 0.35 * (1 - run), 0);
      at3(o.eL, -0.45 - 0.85 * run, 0, 0); at3(o.eR, -0.45 - 0.85 * run, 0, 0);
      if (ps === number.holdup || ps === number.cheer || ps === number.wave) POSES[names[ps]](o, q, P2); }
    else POSES[names[ps]](o, q, P2);
    if (def?.arms && !OWN_ARMS[ps] && (!o.legs || def.sits)) def.arms(o);
      if (animal[i] && !OWN_ARMS[ps]) { at3(o.aL, -0.12, 0, 0.62); at3(o.eL, -1.25, 0, -0.75); }
    // a glance at somebody turns the head and a little of the body
    const l = p.look[i]; if (l >= 0 && l < N && !going) {
      let a = Math.atan2(p.x[l] - x, p.z[l] - z) - yaw; a = Math.atan2(S(a), C(a)); a = clamp(a, -1.1, 1.1);
      o.h[1] = o.h[1] * 0.4 + a * 0.7; o.b[1] += a * 0.25; }
    if (P.um || P.hood) { const w = env.wet > 0.3 && !(P.um && (def?.where === 'B' || o.legs)) ? 1 : 0;
      damp[i] += (w - damp[i]) * (new1 ? 1 : Math.min(1, dt * 3)); if (damp[i] < 0.004) damp[i] = 0; const s = Math.max(TINY, damp[i]);
      if (P.um) { P.um.scale.setScalar(s); P.um.rotation.z = S(q * 1.1) * 0.04; P.um.sleep = !damp[i];
        if (damp[i] > 0.5) { at3(o.aR, -0.75, 0, 0.05); at3(o.eR, -1.15, 0, 0.1); } } else {
        P.hood.scale.setScalar(s); P.cloak.scale.setScalar(s); P.hood.sleep = P.cloak.sleep = !damp[i]; } }
    walk.split[i] = going ? 0 : o.split;
    // from the last gesture into this one; the swing of the legs comes on top, or it would lag behind them
    const free = going && ps !== number.sneak && ps !== number.push && !(OWN_ARMS[ps]); swing[i] += ((free ? 1 : 0) - swing[i]) * k;
      sway[i] += (g.side * Math.min(1, g.v) * 0.055 - sway[i]) * Math.min(1, dt * 14);
    const sl = swing[i] * (def && (def.where === 'L' || def.where === 'B') && def.arms || animal[i] ? 0 : 1),
      sr = swing[i] * (def && def.where !== 'L' && def.arms || damp[i] > 0.5 ? 0 : 1);
    for (let n = 0, j = i * 18; n < 6; n++, j += 3) {
      const w = o[PARTS[n]], bone = P[BONE[n]].rotation; for (let c = 0; c < 3; c++) cur[j + c] += (w[c] - cur[j + c]) * k;
      bone.x = cur[j] + (n === 2 ? -g.left * 0.9 * sl : n === 4 ? -g.right * 0.9 * sr : 0); bone.y = cur[j + 1] + (n ? 0 : g.left * 0.2);
        bone.z = cur[j + 2] + (n === 0 ? sway[i] : n === 1 ? -sway[i] * 0.8 : 0); }
    const e = i * 3; extra[e] += (o.dy - extra[e]) * k; extra[e + 1] += (o.reach - extra[e + 1]) * k;
      extra[e + 2] += (o.up - extra[e + 2]) * k; let hip = g.hip, floor = 0;
    if (o.legs) { floor = near(WARM, x, z) || near(COLD, x, z) || ps === number.row ? 0 : 1;
      const down = floor ? (P.s.skirt ? -0.17 : -0.25) : 0; hip = HIP + down;
      for (const [bone, e2] of [[P.lL, 1], [P.lR, -1]]) {
      bone.position.set(e2 * 0.09, 0.34 + down, 0.03); bone.rotation.set(P.s.skirt ? -0.77 : floor ? -1.5 : -1.4, 0, e2 * 0.08); }
      walk.lift(i); }
    P.root.position.set(x, g.y, z); P.root.rotation.y = yaw; P.body.position.y = hip + o.y + extra[e];
    if (it) hold(it, P, ps, e);
  }
  /** What hangs from a hand hangs straight down; what is held in both arms goes where they go. */
  function hold(it, P, ps, e) {
    const d = it.def, r = it.root; if (d.hang) { const u = d.where === 'R' ? P.aR : P.aL, f = d.where === 'R' ? P.eR : P.eL, h = d.hang;
      r.rotation.set(-(P.body.rotation.x + u.rotation.x + f.rotation.x) * h, 0, -(P.body.rotation.z + u.rotation.z + f.rotation.z) * h); }
    if (d.where === 'B') r.position.set(d.wide ? d.wide * P.s.stout : 0, extra[e + 2], extra[e + 1]);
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
        dress(P, cap || (p.marks[i] & HATLESS && !TIED.has(P.s.hat)) ? 0 : 1,
          damp[i] > 0 || (env.wet > 0.3 && !!(P.um || P.hood)) ? 1 : 0, mood[p.face[i]] ?? 0);
      }
      pool.settle(env.cam); for (let i = 0; i < count; i++) if (people[i] && !people[i].item.hidden) act(i, snap, dt, env);
    },
    root(i) { const P = people[i]; return P && !P.item.hidden ? P.root : null; },
  };
  opt.cast = cast; return cast; // beasts.js finds the arms that carry an animal through the options all three parts share
}

/**
 * Walking. The snapshot moves a body; the legs answer for it. A foot is either planted, at a fixed point of the street, or on its way to
 * the
 * next one. One cycle covers 2A / duty: A is the reach of a leg to either side, duty the share of the time a foot is down. At a run it is
 * down for less, and the body flies between the steps, so even clockwork speed needs no sliding.
 */
export function createGait() {
  // mode: 0 planted, 1 stepping while walking, 2 stepping back under a body that has stopped
  const f = (n = 1) => new Float32Array(N * n), X = f(), Z = f(), Y = f(), V = f(), phase = f(), fx = f(2), fz = f(2), fy = f(2),
    sx = f(2), sz = f(2), u = f(2), up = f(2), wasX = f(2), wasZ = f(2), split = f(), mode = new Uint8Array(N * 2),
    still = new Uint8Array(N);
  const out = { hip: HIP, y: 0, v: 0, left: 0, right: 0, side: 0 };
  return {
    out, split, feet: { x: fx, z: fz, y: fy, mode },
    lift(i) { mode[i * 2] = mode[i * 2 + 1] = 0; still[i] = 2; },
    step(i, P, x, z, yaw, dt, fresh) {
      const k = P.k, s = S(yaw), c = C(yaw), half = BESIDE * k, a0 = i * 2;
        let dx = x - X[i], dz = z - Z[i], d = Math.sqrt(dx * dx + dz * dz);
        const jump = fresh || d > Math.max(0.7, dt * 14) || still[i] === 2;
      if (d > 1e-5 || jump) { const g = ground(x, z); if (jump) Y[i] = g;
        else { const most = Math.max(dt * 2.2, d * 1.4); Y[i] += clamp(g - Y[i], -most, most); } } else if (dt) {
        const g = ground(x, z); Y[i] += clamp(g - Y[i], -dt * 2.2, dt * 2.2); }
      if (jump) { d = 0; V[i] = 0; still[i] = 1; for (let j = 0; j < 2; j++) {
        const e = j ? -1 : 1; fx[a0 + j] = x + c * e * half; fz[a0 + j] = z - s * e * half; fy[a0 + j] = Y[i]; mode[a0 + j] = 0;
        up[a0 + j] = 0; } }
      X[i] = x; Z[i] = z; if (dt > 0) V[i] += (d / dt - V[i]) * Math.min(1, dt * 12);
        const v = V[i], going = d > 1e-5 && v > 0.05, skirt = P.s.skirt ? 0.8 : P.s.coat ? 0.84 : 1;
      const A = clamp(0.07 + 0.125 * v, 0.07, v > 2 ? 0.25 : 0.205) * skirt * k, duty = clamp(0.5 - (v - 1.4) * 0.085, 0.2, 0.5);
        if (d > 1e-5) { dx /= d; dz /= d; }
      if (going) { if (still[i]) { still[i] = 0; phase[i] = duty / 2 + (i % 2 ? 0.5 : 0);
        for (let j = 0; j < 2; j++) if (mode[a0 + j] === 2) mode[a0 + j] = 0; } phase[i] = (phase[i] + d * duty / (2 * A)) % 1;
        } else still[i] = 1;
      let hip = 9, air = 0, down = 0; for (let j = 0; j < 2; j++) {
        const n = a0 + j, e = j ? -1 : 1, hx = x + c * e * half, hz = z - s * e * half, bone = j ? P.lR : P.lL;
          let ox, oz, rise = 0, floor = Y[i];
        if (going) {
          // planted; on landing exactly where the step was aimed, whatever part of the frame it came down in
          const t = (phase[i] + j * 0.5) % 1; if (t < duty) {
            if (mode[n]) { mode[n] = 0; const far = A * (1 - 2 * t / duty); fx[n] = hx + dx * far; fz[n] = hz + dz * far;
              fy[n] = ground(fx[n], fz[n]); if (Math.abs(fy[n] - Y[i]) > 0.3) fy[n] = Y[i]; }
            ox = fx[n] - hx; oz = fz[n] - hz;
          } else {
            const w = (t - duty) / (1 - duty), m = w * w * (3 - 2 * w);
              if (mode[n] !== 1) { mode[n] = 1; const w0 = w > 0.3; sx[n] = w0 ? -dx * A : fx[n] - hx; sz[n] = w0 ? -dz * A : fz[n] - hz;
              }
            ox = sx[n] + (dx * A - sx[n]) * m; oz = sz[n] + (dz * A - sz[n]) * m;
              rise = S(w * Math.PI) * (0.055 + 0.03 * Math.min(1, v / 3));
              if (t < 0.5) air = S((t - duty) / (0.5 - duty) * Math.PI) * 0.06; }
        } else {
          const l = split[i] * k * e, tx = s * l, tz = c * l; ox = (mode[n] ? hx + sx[n] : fx[n]) - hx;
            oz = (mode[n] ? hz + sz[n] : fz[n]) - hz;
          if (mode[n] === 1) { mode[n] = 2; u[n] = 0; ox = sx[n] = wasX[n]; oz = sz[n] = wasZ[n]; }
          else if (!mode[n] && mode[a0 + 1 - j] !== 2 && Math.abs(ox - tx) + Math.abs(oz - tz) > 0.05 * k) {
            mode[n] = 2; u[n] = 0; sx[n] = ox; sz[n] = oz; }
          if (mode[n] === 2) { u[n] = Math.min(1, u[n] + dt / 0.2); const m = u[n] * u[n] * (3 - 2 * u[n]); ox = sx[n] + (tx - sx[n]) * m;
            oz = sz[n] + (tz - sz[n]) * m; rise = S(u[n] * Math.PI) * 0.04;
            if (u[n] >= 1) { mode[n] = 0; fx[n] = hx + tx; fz[n] = hz + tz; fy[n] = Y[i]; } }
        }
        wasX[n] = ox; wasZ[n] = oz; up[n] += (rise - up[n]) * Math.min(1, dt * 30); if (!mode[n]) { up[n] = 0; floor = fy[n]; down += e; }
        // from the hip to that point: the leg is stiff, so the hip comes down to it
        let lx = (ox * c - oz * s) / k, lz = (ox * s + oz * c) / k; const r = Math.sqrt(lx * lx + lz * lz), most = HIP * 0.86;
          if (r > most) { lx *= most / r; lz *= most / r; }
        // it rolls from heel to toe, and that makes it longer
        const ax = -Math.asin(lz / HIP), az = Math.asin(lx / HIP),
          h = Math.sqrt(HIP * HIP - lx * lx - lz * lz) + Math.abs(lz) * (lz < 0 ? 0.3 : 0.16) + clamp((floor - Y[i]) / k, -0.2, 0.2);
        bone.position.x = e * BESIDE; bone.position.z = 0; bone.position.y = h + up[n]; bone.rotation.x = ax; bone.rotation.z = az;
          if (!mode[n] && h < hip) hip = h; if (j) out.right = ax; else out.left = ax;
      }
      if (hip > 1) hip = HIP - 0.02; if (air) { P.lL.position.y += air; P.lR.position.y += air; hip += air; } out.hip = hip; out.y = Y[i];
        out.v = going ? v : 0; out.side = -down; return out;
    },
  };
}
