// Plays a week through staging.js the way director.js does, without a picture, and reports everything the audience would call a fault.
import * as DATA from '../../game/sim/data.js';
import { createStaging } from '../../game/show/staging.js';
import * as routes from '../../game/show/routes.js';
import { createSnapshot, nightAt } from '../../game/show/snapshot.js';

/** Firm ground within a foot's breadth: the measured squares are 0.2 wide, so a heel may graze the next one. */
const firm = (x, z) => routes.walkable(x, z) || [0, 1, 2,
  3].some((k) => routes.walkable(x + [0.15, -0.15, 0, 0][k], z + [0, 0, 0.15, -0.15][k]));
/** Segments of a typical week: [mode, from, to, seconds]. */
export const WEEK = [['hold', 0.6, 1, 1.5], ['sweep', 1, 3, 1], ['hold', 3, 4, 7], ['card', 4, 4, 2], ['hold', 4, 5, 6],
  ['sweep', 5, 29, 3], ['hold', 29, 30, 6], ['card', 30, 30, 2], ['sweep', 30, 54, 3], ['hold', 54, 55, 6],
  ['sweep', 55, 79, 3], ['hold', 79, 80, 6]];
export function watch(play, { segments = WEEK, fps = 60, plan = true, log = null, each = null } = {}) {
  const st = createStaging({ play, log, routes }), sn = createSnapshot(), p = sn.people, n = p.n, dt = 1 / fps, ex = routes.exits(),
    was = { x: p.x.slice(), z: p.z.slice(), hid: new Uint8Array(n).fill(1) };
  const bad = { jump: [], pop: [], wall: [], late: [], elbows: [] }, seen = [], times = []; let frame = 0;
  const near = (i) => Math.min(...ex.map((e) => Math.min(Math.hypot(e.x - p.x[i], e.z - p.z[i]),
    Math.hypot(e.in[0] - p.x[i], e.in[1] - p.z[i]))));
  const step = (slot, mode, to, left) => {
    sn.slot = slot; sn.t += dt; sn.night = nightAt(slot); const c = process.cpuUsage();
      st.fill(sn, slot, dt, mode === 'card' ? 'hold' : mode, plan ? { to, ...(mode === 'card' ? {} : { left }) } : undefined);
      const u = process.cpuUsage(c); times.push((u.user + u.system) / 1000);
    for (let i = 0; i < n; i++) { const hid = p.marks[i] & 1, at = `${mode} ${slot.toFixed(2)} #${i}`;
      if (frame && mode !== 'cut') {
        if (!hid && !was.hid[i]) { const d = Math.hypot(p.x[i] - was.x[i], p.z[i] - was.z[i]);
          if (d > (mode === 'sweep' ? 9.5 : 9.5) * dt + 0.12) bad.jump.push(`${at} ${d.toFixed(2)}`); }
        if (!!hid !== !!was.hid[i]) { const d = hid ? Math.min(...ex.map((e) => Math.hypot(e.in[0] - was.x[i], e.in[1] - was.z[i]))) :
          near(i); if (d > 0.3) bad.pop.push(`${at} ${hid ? 'gone' : 'here'} ${d.toFixed(2)}`); } }
      if (!hid && !firm(p.x[i], p.z[i]) && near(i) > 0.75) bad.wall.push(`${at} ${p.x[i].toFixed(2)},${p.z[i].toFixed(2)}`);
      if (!hid && ![p.x[i], p.z[i], p.yaw[i], p.speed[i], p.phase[i]].every(Number.isFinite)) bad.jump.push(`${at} not a number`);
      was.x[i] = p.x[i]; was.z[i] = p.z[i]; was.hid[i] = hid ? 1 : 0; }
    each?.(sn, slot, mode, frame); frame++; };
  step(segments[0][1], 'cut', segments[0][2], 4000);
  for (const [mode, from, to, secs] of segments) {
    const k = Math.round(secs * fps); let on = 0, moving = 0;                 // on: people in sight on an average frame of the segment
    for (let f = 1; f <= k; f++) { step(from + (Math.min(to, 83.99) - from) * f / (k + 0.001), mode, to, (k - f) * dt * 1000);
      for (let i = 0; i < n; i++) if (!(p.marks[i] & 1)) { on++; if (p.speed[i] > 0.05) moving++; } }
    let vis = 0, walking = 0; for (let i = 0; i < n; i++) if (!(p.marks[i] & 1)) { vis++; if (p.speed[i] > 0.05) walking++; }
    seen.push({ mode, to, vis, walking, on: Math.round(on / k), moving: Math.round(moving / k) }); if (mode === 'hold') {
      for (let i = 0; i < n; i++) if (p.speed[i] > 0.05) bad.late.push(`${mode} ${to} #${i} ${DATA.ACTIONS[play.act[(Math.ceil(to) - 1) * play.P + i]]} ${p.speed[i].toFixed(1)} at ${p.x[i].toFixed(1)},${p.z[i].toFixed(1)}`);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n;
        j++) if (!(p.marks[i] & 1) && !(p.marks[j] & 1) && p.speed[i] < 0.05 && p.speed[j] < 0.05 &&
        Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j]) < 0.36) bad.elbows.push(`${to} #${i} #${j} at ${p.x[i].toFixed(2)},${p.z[i].toFixed(2)} ${Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j]).toFixed(2)}`); } }
  times.shift(); times.sort((a, b) => a - b); return {
    bad, seen, ms: { mean: times.reduce((a, b) => a + b, 0) / times.length, p95: times[Math.floor(times.length * 0.95)],
    max: times.at(-1) }, frames: frame };
}
