// What the camera can see. The town has been measured into cubes of a quarter of a unit (show/solid.js, made by tests/show/solid.mjs);
// people and set pieces are upright posts. choose() finds the place to look from, clear() says whether a line of sight is free.
// Called by director.js. No three.js and no page: runs in Node.
import * as town from './solid.js';
import { ground } from '../stage/layout.js';
import { LIMITS } from '../stage/eye.js';

const { S, X, Y, Z, nx, ny, nz } = town.GRID, STEP = 0.17;
/** The runs of solid.js as one bit for each cube, column after column. */
export function unpack({ GRID: g, RUNS }) {
  const b = Uint8Array.from(atob(RUNS), (c) => c.charCodeAt(0)), n = g.nx * g.ny * g.nz, out = new Uint8Array((n + 7) >> 3);
  for (let i = 0, k = 0, on = 0; k < b.length; on ^= 1) {
    let l = b[k++]; if (l > 127) l = (l & 127) << 8 | b[k++];
    if (on) for (let e = i + l; i < e; i++) out[i >> 3] |= 1 << (i & 7); else i += l; }
  return out;
}
let bits = null;
/** True if something stands here. */
export function solid(x, y, z) {
  const i = Math.floor((x - X) / S), j = Math.floor((y - Y) / S), k = Math.floor((z - Z) / S);
  if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return false;
  const q = (k * nx + i) * ny + j; return (bits ??= unpack(town))[q >> 3] >> (q & 7) & 1;
}
/** True if nothing is in the way from a point along a direction of length 1, between two distances. posts: [x, z, radius, foot, top]. */
export function clear(x, y, z, dx, dy, dz, from, to, posts = []) {
  const h = dx * dx + dz * dz;
  for (const [px, pz, r, foot, top] of posts) {
    const t = Math.max(from, Math.min(to, ((px - x) * dx + (pz - z) * dz) / h)), Y1 = y + dy * t; if (Y1 < foot || Y1 > top) continue;
    const a = x + dx * t - px, b = z + dz * t - pz; if (a * a + b * b < r * r) return false; }
  for (let d = from; d < to; d += STEP) if (solid(x + dx * d, y + dy * d, z + dz * d)) return false;
  return true;
}

// What ought to be seen of somebody 1.4 tall: aside, height, what it costs if it is not. The first four are the face.
const FACE = 4, HEART = 0.8, BODY = [[0, 1.02, 7], [-0.17, 1.0, 4], [0.17, 1.0, 4], [0, 1.24, 3], [-0.3, 1.14, 2], [0.3, 1.14, 2],
  [0, 0.62, 3], [-0.34, 0.66, 1.2], [0.34, 0.66, 1.2], [0, 0.15, 0.7]];
// and what stands beside them: nothing large should hang across the picture. In shares of the picture's height at that distance
const ROUND = [[-0.28, 0.3], [0.28, 0.3], [-0.5, 0.2], [0.5, 0.2], [-0.25, 0.62], [0.25, 0.62], [0, 0.72], [-0.5, 0.55], [0.5, 0.55]];
// and the ground between: roofs and awnings that rise into the picture from below. Aside as above, and steps towards the lens
const FORE = [[-0.4, 1.7], [0, 1.9], [0.4, 1.7], [-0.3, 3.3], [0.3, 3.3]];
// what one such corner of the picture costs
const ROOF = 0.9;
const TURNS = [], LIFTS = [0, 0.09, 0.18, 0.3, 0.44, 0.6, 0.78]; for (let a = -0.66; a < 0.43; a += 0.09) TURNS.push(a);
const NEAR = 2.85;                                                                    // the lens cuts off what is closer than 3
/**
 * Where to look from, so that somebody at x, z is seen. d: distance. from: { az, el }, the turn and height that would be liked best.
 * wide: half the width of the picture as a share of its height. posts: things in the way. soft: people, who can be asked to make room.
 * scale: how tall they are, 1 for a grown-up.
 * hold: how dear it is to turn away from there, when the camera is there already.
 * brim: from how high the eyes can still be seen under what they wear on the head, in radians.
 * low: how near to the ground the lens may come. soft may carry a sixth number: how dear it is to have that one in front.
 * Returns { az, el, cost, hidden }: hidden if no place inside the limits shows the whole face.
 */
export function choose(x, z, { d = 6.5, fov = 30, from = { az: -0.14, el: 0.22 }, wide = 0.6, posts = [], soft = [], scale = 1,
  brim = 0.6, low = 0.19, hold = 1,
  quick = false } = {}) {
  const y = ground(x, z), tall = 2 * d * Math.tan(fov * Math.PI / 360), reach = d - NEAR, best = { az: from.az, el: from.el, cost: 1e9,
    hidden: true };
  const near = posts.filter((p) => Math.hypot(p[0] - x, p[1] - z) < reach + 1);
  for (const lift of LIFTS) for (const az of TURNS) {
    const el = Math.min(LIMITS.el[1], low + lift);
    // from high above a hat hides the face as well as any roof
    let c = (Math.abs(az - from.az) * 1.5 + Math.abs(el - from.el) * 2.4) * hold + (el > 0.6 ? (el - 0.6) * 7 : 0) +
      (el > brim ? (el - brim) * 16 : 0), lost = false;
      if (c >= best.cost) continue;
    const ce = Math.cos(el), dx = Math.sin(az) * ce, dy = Math.sin(el), dz = Math.cos(az) * ce, ca = Math.cos(az), sa = Math.sin(az);
    // every line of sight ends at the lens
    const ex = x + dx * d, ey = y + HEART + dy * d, ez = z + dz * d, free = (px, py, pz, from) => { const u = ex - px, v = ey - py,
      w = ez - pz,
      l = Math.hypot(u, v, w); return clear(px, py, pz, u / l, v / l, w / l, from, l - NEAR, near); };
    for (let i = 0; i < BODY.length && c < best.cost; i++) { const [s, up, price] = BODY[i]; if (quick && i === 7) break;
      if (free(x + ca * s, y + up * scale, z - sa * s, 0.3)) continue;
      c += price; if (i < FACE) lost = true; }
    if (lost) c += 8; if (quick && !lost && c < 3) return { az, el, cost: c, hidden: false };
    if (!quick) for (const q of soft) { const t = (q[0] - x) * Math.sin(az) + (q[1] - z) * Math.cos(az),
      off = (q[0] - x) * ca - (q[1] - z) * sa;
      if (t > 0.35 && t * ce < reach && Math.abs(off) < q[2] + 0.2 && q[4] - y - 0.6 > t * dy / ce) c += q[5] ?? 0.6; }
    if (!quick) for (const [s, up] of ROUND) { if (c >= best.cost) break; if (Math.abs(s) > wide) continue;
      // a wall behind them is a background; only what stands between counts, so begin well in front
      if (!free(x + ca * s * tall, y + up * tall, z - sa * s * tall, 0.9)) c += ROOF; }
    if (!quick) for (const [s, t] of FORE) { if (c >= best.cost) break; if (Math.abs(s) > wide || t > reach) continue;
      const px = x + ca * s * tall + Math.sin(az) * t, pz = z - sa * s * tall + Math.cos(az) * t; if (!free(px, Math.max(ground(px, pz),
        y - 3) + 0.3, pz, 0.2)) c += ROOF; }
    if (c < best.cost) { best.az = az; best.el = el; best.cost = c; best.hidden = lost; } }
  return best;
}
const seen = new Map();
/** Can the face and chest of somebody here be seen from anywhere inside the limits? Worked out once for each quarter of a step. */
export function visible(x, z) {
  const k = Math.round(x * 5) * 1000 + Math.round(z * 5); let v = seen.get(k);
  if (v === undefined) { const c = choose(x, z, { quick: true, d: 10.5 }); seen.set(k, v = c.hidden || c.cost > 6 ? 9 : c.cost);
    } return v < 9;
}
/**
 * How much a journey of the camera has to climb so as not to go through a roof: 0 to 1. a, b: { x, y, z, az, el, d }, x to z the target.
 */
export function climbOver(a, b) {
  const at = (v, t, k) => { const e = t * t * t * (t * (t * 6 - 15) + 10), hump = 4 * e * (1 - e) * k, m = (n) => a[n] + (b[n] - a[n]) * e,
    el = Math.min(1.2, m('el') + hump * 0.55), d = Math.exp(Math.log(a.d) + (Math.log(b.d) - Math.log(a.d)) * e) * (1 + hump * 0.7),
      az = m('az');
    v[0] = m('x') + Math.sin(az) * Math.cos(el) * d; v[1] = m('y') + Math.sin(el) * d; v[2] = m('z') + Math.cos(az) * Math.cos(el) * d;
      return v; };
  const p = [0, 0, 0]; let least = 1, few = Infinity;
  for (const k of [0, 0.15, 0.3, 0.5, 0.75, 1]) { let hits = 0;
    for (let t = 0.04; t < 0.97; t += 0.03) { at(p, t, k); if (solid(...p) || solid(p[0], p[1] - 0.6, p[2]) || p[1] < ground(p[0],
      p[2]) + 0.6) hits++; }
    if (hits < few) { few = hits; least = k; } if (!hits) break; }
  return least;
}
