// The theatre round the town: silk sea on rollers, painted cyclorama, cut-out waves and clouds, boats, sun-and-moon wheel.
// Called by stage.js: build once, then moveScenery() every frame. Boats go where the snapshot puts them; the rest only idles.
import * as THREE from 'three';
import { L, vary, mixc, rng } from './builder.js';
import { LIGHT, U } from './material.js';
import { seaSdf, swell, SWELL_GLSL, SEA_FRONT } from './layout.js';

/** Boats take their light from the texture of site lamps, after the 64 sites. */
export const BOAT_LAMP = 64;
/** The painted sky is a round wall: its middle and its radius. */
const SKY = { z: 33, R: 62 };
export function buildStage(b, rig, hi) { // b: moving things (bones)
  const r = rng(5), M = { boats: [], waves: [], clouds: [], gears: [], gulls: [], puffs: [] }; const on = (o, f) => { b.bone = o.idx; f(); };
  // ---- boats: one ship, four fishing boats, four rowing boats, in the order show/ numbers them (snapshot.boats.kind)
  const hull = (Lh, W, H, c1, c2, c3) => { const half = (t) => W / 2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.13 + t * 0.93) * 0.96), 0.62) * (t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 2 * 0.95 : 1), sheer = (t) => H * (1 + 0.42 * (t - 0.42) ** 2 * 2.4 + (t > 0.7 ? (t - 0.7) * 0.6 : 0)), bow = (t, v) => (t - 0.5) * Lh + (t > 0.7 ? (t - 0.7) * v * 0.9 * H : 0);
    const P = (t, v, s, k = 1) => { const a = v * Math.PI / 2, w = half(t) * k; return [bow(t, v), -H * 0.45 + (sheer(t) + H * 0.45) * (1 - Math.cos(a * 0.98)), s * w * Math.pow(Math.sin(a), 0.55)]; };
    for (const s of [-1, 1]) { for (const [v0, v1, c, ly] of [[0, 0.62, c2, L.PAINT], [0.62, 0.88, c1, L.CLAP], [0.88, 1, c3, L.PAINT]]) { b.mt(c, ly, 0.45, 0, 0.5); b.grid((u, v) => P(u, v0 + (v1 - v0) * v, s), 26, 4, { su: Lh, sv: H * (v1 - v0) * 2, flip: s > 0, uv: 1 }); } b.mt(0xb58a58, L.CLAP, 0.6, 0, 0); b.grid((u, v) => P(u, 0.35 + 0.65 * v, s, 0.93), 20, 3, { su: Lh, sv: H, flip: s < 0 }); b.walnut(0x6b4227); b.tube(Array.from({ length: 27 }, (_, i) => { const p = P(i / 26, 1, s); return [p[0], p[1] + 0.02, p[2]]; }), 0.045, 6); }
    b.mt(0xb58a58, L.CLAP, 0.6, 0, 0); b.grid((u, v) => [bow(u, 0.6), H * 0.42, (v - 0.5) * 2 * half(u) * 0.86], 20, 2, { su: Lh, sv: W, flip: true }); return { half, sheer }; };
  const sail = (a, bb, c, d, bulge, col, nx = 10, ny = 10) => { b.linen(col); const Q = (u, v) => { const l = [0, 1, 2].map((i) => (a[i] * (1 - u) + bb[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v), k = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)); return [l[0] + bulge[0] * k, l[1] + bulge[1] * k, l[2] + bulge[2] * k]; }; b.grid(Q, nx, ny, { double: true, su: 1.5, sv: 1.5 }); };
  const boat = (kind, len, fn, k = 1) => { const o = rig.add(); o.scale.setScalar(k); b.site = BOAT_LAMP + M.boats.length; on(o, () => fn(o)); b.site = -1; M.boats.push({ o, kind, len, k, on: true }); return o; };
  const glim = (x, y, z) => { b.iron(); b.beam([x, y + 0.2, z], [x, y + 0.34, z], 0.02, 0.02, { b: 0 }); b.brass(0xc08a35, 0.35); b.at(x, y + 0.17, z, () => b.lathe([[0.09, 0], [0.03, 0.06], [0, 0.07]], 8)); b.mt([1, 0.6, 0.25], L.LAMP, 0.2, 0, 0); b.newGrain(); b.at(x, y, z, () => b.lathe([[0.05, 0], [0.078, 0.05], [0.07, 0.16], [0, 0.17]], 8)); };
  const smack = (c1, c2, c3, sc, up = true) => () => { hull(4.0, 1.5, 0.72, c1, c2, c3); b.walnut(0x7a4e2c); b.at(0.3, 0.25, 0, () => b.lathe([[0.085, 0], [0.07, 2], [0.05, 4.2], [0.07, 4.25], [0, 4.35]], 10)); b.beam([0.25, 0.95, 0], [-1.9, 1.15, 0.28], 0.07, 0.07); b.beam([0.25, 3.3, 0], [-1.35, 4.1, 0.2], 0.06, 0.06); b.beam([1.7, 0.75, 0], [2.7, 1.15, 0], 0.07, 0.07); if (up) { sail([0.2, 1.05, 0], [-1.85, 1.22, 0.27], [-1.3, 4.0, 0.2], [0.2, 3.3, 0], [0, 0, 0.32], sc); sail([0.45, 1.0, 0], [2.6, 1.2, 0], [0.38, 3.9, 0], [0.38, 3.9, 0], [0, 0, 0.25], 0xeadfc4, 8, 8); } else { b.linen(sc); b.at(0, 0, 0, () => b.tube([[0.2, 1.08, 0], [-0.5, 1.2, 0.12], [-1.2, 1.2, 0.2], [-1.85, 1.26, 0.27]], (t) => 0.13 - t * 0.05, 8)); }
    glim(-1.72, 0.95, 0.24); b.linen(0x8c7450); b.rope([0.3, 4.3, 0], [2.7, 1.15, 0], 0.03, 0.012, 6); b.rope([0.3, 4.2, 0], [-0.1, 0.72, 0.68], 0, 0.01, 3); b.rope([0.3, 4.2, 0], [-0.1, 0.72, -0.68], 0, 0.01, 3); b.rope([0.3, 4.2, 0], [0.8, 0.72, 0.62], 0, 0.01, 3); b.rope([0.3, 4.2, 0], [0.8, 0.72, -0.62], 0, 0.01, 3); b.felt(0xb03426); b.at(0.3, 4.32, 0, () => b.cut([[0, 0], [-0.5, -0.09], [0, -0.2]], 0.015, { b: 0 }));
    b.raw(0xb98a55); b.at(-0.7, 0.32, 0.1, 0.2, () => b.box(0.55, 0.3, 0.42, { b: 0.012 })); b.linen(0x3d6a66); b.at(1.1, 0.34, 0, () => b.ball(0.32, 12, 6, { flute: 0.09, fn: 7, sy: 0.55 })); for (let i = 0; i < 5; i++) { b.mt(i % 2 ? 0xc23a28 : 0xeadfc4, L.PAINT, 0.4, 0, 0.3); b.at(1.0 + Math.cos(i * 1.7) * 0.25, 0.5, Math.sin(i * 1.7) * 0.22, () => b.ball(0.06, 8, 6)); } };
  const dinghy = (c1, c2) => () => { hull(2.1, 0.95, 0.42, c1, c2, 0xf0e6cf); b.walnut(0x8a5c34); for (const x of [-0.45, 0.3]) b.at(x, 0.32, 0, () => b.box(0.22, 0.05, 0.86, { b: 0.012, g: 2 })); for (const s of [-1, 1]) b.beam([-0.6, 0.42, s * 0.2], [0.8, 0.5, s * 0.34], 0.035, 0.035); };
  const ship = (o) => { hull(7.6, 2.3, 1.25, 0x27424c, 0x8d2f22, 0xe6b24c); b.brass(0xe0ac48, 0.3); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.at(-2.3 + i * 0.85, 0.72, s * 1.10, s > 0 ? 0 : Math.PI, () => { b.brass(0xe0ac48, 0.3); b.box(0.32, 0.28, 0.05, { b: 0.015 }); b.paint(0x1b1512, 0); b.at(0, 0.04, 0.01, () => b.box(0.22, 0.2, 0.05, { b: 0 })); });
    b.mt(0x27424c, L.CLAP, 0.5, 0, 0.5); b.at(-3.0, 1.1, 0, () => b.box(1.7, 0.95, 1.75, { b: 0.04, tx: 1.05 })); b.brass(0xe0ac48, 0.3); b.at(-3.0, 2.02, 0, () => b.box(1.9, 0.09, 1.95, { b: 0.02 })); for (const z of [-0.5, 0, 0.5]) { b.seed = 0.3; b.mt([1, 0.6, 0.25], L.LAMP, 0.15, 0, 0); b.at(-3.9, 1.3, z, () => b.box(0.06, 0.42, 0.34, { b: 0 })); b.brass(); b.at(-3.92, 1.3, z, () => b.box(0.07, 0.42, 0.03, { b: 0 })); }
    b.walnut(0x7a4e2c); const mast = (x, h, rk) => { b.at(x, 0.4, 0, 0, 0, rk, 1, () => { b.lathe([[0.13, 0], [0.11, h * 0.55], [0.06, h], [0.09, h + 0.05], [0, h + 0.16]], 12); b.at(0, h * 0.62, 0, () => b.lathe([[0.1, 0], [0.27, 0.12], [0.27, 0.16], [0, 0.16]], 12)); }); };
    mast(0.95, 6.6, -0.02); mast(-1.3, 6.0, 0.02); b.walnut(0x7a4e2c); b.beam([3.2, 1.5, 0], [5.0, 2.5, 0], 0.13, 0.13); for (const [x, ys] of [[0.98, [[2.6, 1.75], [4.75, 1.35], [6.2, 0.95]]], [-1.28, [[2.6, 1.55], [4.6, 1.2]]]]) ys.forEach(([y, w], i) => { b.walnut(0x7a4e2c); b.beam([x + 0.12, y, -w], [x + 0.12, y, w], 0.07, 0.07); const low = ys[i - 1]; if (low) { sail([x + 0.16, low[0] + 0.06, -low[1] * 0.96], [x + 0.16, low[0] + 0.06, low[1] * 0.96], [x + 0.14, y - 0.04, w * 0.94], [x + 0.14, y - 0.04, -w * 0.94], [0.5, 0, 0], i % 2 ? 0xeee2c6 : 0xe6d6b4, 12, 10); b.linen(0xa83826); } else { b.linen(0xe6d6b4); for (let k = 0; k < 7; k++) b.at(x + 0.14, y - 0.1, -w + (k + 0.5) * w * 2 / 7, () => b.ball(0.17, 9, 6, { sy: 0.7 })); } });
    sail([1.3, 2.9, 0], [4.85, 2.45, 0], [1.15, 6.4, 0], [1.15, 6.4, 0], [0, 0, 0.35], 0xeee2c6, 10, 10); sail([-1.45, 1.6, 0], [-3.9, 2.3, 0.15], [-3.1, 4.6, 0.1], [-1.4, 3.6, 0], [0, 0, 0.35], 0xb5492c, 10, 10); b.linen(0x6d5a40); for (const [x, h] of [[0.95, 6.4], [-1.3, 5.8]]) for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) b.rope([x, h * 0.66 + 0.4, s * 0.16], [x - 0.55 + i * 0.28, 1.35, s * 1.12], 0, 0.013, 2); for (let k = 1; k < 7; k++) { const t = k / 7.5, y = 1.35 + (h * 0.66 + 0.4 - 1.35) * t, z = s * (1.12 + (0.16 - 1.12) * t), w = 0.55 * (1 - t); b.rope([x - w, y, z], [x - 0.55 + 0.84 + (0.55 - 0.84) * t + 0.0, y, z], 0, 0.007, 1); } } b.rope([0.95, 7, 0], [5, 2.5, 0], 0, 0.013, 3); b.rope([0.95, 6.9, 0], [-1.3, 6.4, 0], 0.1, 0.013, 6); b.rope([-1.3, 6.4, 0], [-3.9, 2.1, 0], 0, 0.013, 3);
    b.felt(0xb03426); b.at(0.95, 7.15, 0, () => b.cut([[0, 0], [-1.0, -0.1], [-0.85, -0.22], [-1.0, -0.34], [0, -0.4]], 0.02, { b: 0 })); b.raw(); b.at(0.1, 0.52, 0, () => b.box(0.9, 0.3, 0.8, { b: 0.02 })); b.brass(0xe6b24c, 0.24); b.at(3.95, 1.62, 0, 0, 0, -0.7, 1, () => b.lathe([[0.1, -0.3], [0.13, 0], [0.09, 0.3], [0.12, 0.45], [0, 0.55]], 10)); };
  M.ship = boat(0, 7.6, ship); boat(1, 4, smack(0x2f7274, 0x7c2a1e, 0xf0e6cf, 0xb5492c, false)); boat(1, 3.8, smack(0x4d7440, 0x7c2a1e, 0xf0e6cf, 0x9a4a2c, false), 0.95); boat(1, 3.4, smack(0xb8442c, 0x20363c, 0xe6b24c, 0xd9b77a, false), 0.85); boat(1, 4, smack(0xd29a2c, 0x27424c, 0xf0e6cf, 0xb5492c, true));
  boat(2, 2.1, dinghy(0xd29a2c, 0x2c4468)); boat(2, 2.1, dinghy(0x2f7274, 0x8d2f22)); boat(2, 2.1, dinghy(0xb8442c, 0x20363c)); boat(2, 2.1, dinghy(0x86aabf, 0x7c2a1e));
  // ---- cut-out sea, islands and clouds in grooves at the back of the stage
  const cutout = (z, y, col, prof, x0, x1, th = 0.16) => { const o = rig.add(); o.position.set(0, y, z); on(o, () => { b.mt(col, L.PAINT, 0.7, 0, 0.35); const pts = [[x1, -3], [x0, -3]]; const n = Math.round((x1 - x0) / 0.5); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pts.push([x, prof(x)]); } b.cut(pts, th, { b: 0.03 }); }); return o; };
  const curl = (x, w, h) => { const u = ((x / w) % 1 + 1) % 1; return h * Math.pow(u, 1.8) * (u > 0.88 ? (1 - u) / 0.12 : 1); };
  const ws = [[-23.0, 1.4, 0x2a7478, 3.4], [-24.2, 2.2, 0x3a8a8a, 2.8], [-25.4, 3.0, 0x5ba09a, 2.3]]; ws.forEach(([z, y, c, w], i) => M.waves.push({ o: cutout(z, y, c, (x) => curl(x + i, w, 0.9 - i * 0.18), -64, 64), z, y, i }));
  cutout(-26.4, 3.4, 0x8fb0b8, (x) => 1.6 + 1.7 * Math.exp(-(((x + 20) / 5) ** 2)) + 2.6 * Math.exp(-(((x + 13) / 3.6) ** 2)) + 1.2 * Math.exp(-(((x + 28) / 4) ** 2)) + 1.8 * Math.exp(-(((x - 30) / 7) ** 2)) + 0.12 * Math.sin(x * 2.1), -64, 64);
  const far = rig.add(); far.position.set(-4, 4.4, -25.9); on(far, () => { b.paint(0x4d5f66, 0.3); b.cut([[-0.9, 0], [0.9, 0], [1.15, 0.35], [-1.05, 0.35]], 0.08); b.paint(0xe9dcc0, 0.3); b.cut([[-0.1, 0.45], [-0.8, 0.5], [-0.15, 1.8]], 0.05); b.cut([[0.05, 0.45], [0.95, 0.5], [0.1, 1.95]], 0.05); }); M.far = far;
  const cloud = (x, y, z, s, seed) => { const o = rig.add(), q = rng(seed); o.position.set(x, y, z); o.scale.setScalar(s); on(o, () => { for (let k = 0; k < 2; k++) { const lob = []; const n = 5 - k; for (let i = 0; i < n; i++) { const t = i / (n - 1); lob.push([(t - 0.5) * (5.2 - k * 1.8) + q() * 0.4, 0.25 + Math.sin(t * Math.PI) * (0.95 - k * 0.2), 0.62 + Math.sin(t * Math.PI) * 0.55 + q() * 0.15]); } const pts = []; for (let i = 0; i <= 64; i++) { const a = -0.02 + Math.PI * 1.02 * i / 64, dx = Math.cos(a), dy = Math.sin(a); let R = 0; for (const [cx, cy, cr] of lob) { const px = cx, py = cy, bq = dx * px + dy * py, c = px * px + py * py - cr * cr, D = bq * bq - c; if (D > 0) R = Math.max(R, bq + Math.sqrt(D)); } pts.push([dx * R, Math.max(-0.25, dy * R - 0.25)]); } b.mt(k ? 0xfff4de : 0xf0dcc0, L.PAINT, 0.7, 0, 0.45); b.at(k * 0.3, k * -0.22, k * 0.22, () => b.cut(pts, 0.14, { b: 0.03 })); } b.linen(0x6a5a44); for (const e of [-1.3, 1.3]) b.rope([e, 0.9, 0], [e, 16, 0], 0, 0.018, 1); }); M.clouds.push({ o, x, y, sp: 0.10 + q() * 0.08, ph: q() * 9 }); };
  cloud(-25, 13.2, -23.8, 1.25, 3); cloud(-7, 16.6, -24.6, 0.95, 8); cloud(27, 17.6, -24.4, 1.15, 14); cloud(3.5, 20.4, -25, 0.7, 34); cloud(-36, 17, -25, 1.1, 55); cloud(38, 14.6, -25, 0.9, 71);
  // sun and moon on one brass wheel
  const wheel = rig.add(); wheel.position.set(-15.5, 3.2, -25.15); M.wheel = wheel; on(wheel, () => { b.brass(0xb98a3c); for (const s of [1, -1]) b.beam([0, 0, 0], [0, s * 10.4, 0], 0.12, 0.08); });
  const sun = rig.add(wheel); sun.position.y = 11.4; on(sun, () => { b.brass(0xf0bd4e, 0.26); b.at(0, 0, 0, 0, Math.PI / 2, 0, 1, () => b.lathe([[1.3, -0.1], [1.34, 0], [1.2, 0.1], [0.8, 0.22], [0, 0.3]], 40)); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; b.at(0, 0, i % 2 ? -0.05 : 0, 0, 0, a, 1, () => b.cut(i % 2 ? [[-0.17, 1.32], [0.17, 1.32], [0, 2.25]] : [[-0.2, 1.3], [0.2, 1.3], [0.05, 1.7], [0.22, 2.0], [0.02, 2.55], [-0.02, 2.0], [-0.15, 1.7]], 0.07, { b: 0.02 })); } b.brass(0xd49a34, 0.35); for (const s of [-1, 1]) { b.tube([[s * 0.2, 0.28, 0.27], [s * 0.42, 0.36, 0.25], [s * 0.62, 0.26, 0.21]], 0.035, 6); b.at(s * 0.4, 0.14, 0.25, () => b.ball(0.075, 10, 7)); b.at(s * 0.62, -0.18, 0.2, () => b.ball(0.13, 10, 7, { sy: 0.8 })); } b.at(0, -0.04, 0.3, () => b.ball(0.11, 10, 8, { sy: 1.5 })); b.tube([[-0.42, -0.34, 0.23], [-0.2, -0.47, 0.27], [0, -0.5, 0.28], [0.2, -0.47, 0.27], [0.42, -0.34, 0.23]], 0.04, 6); });
  const moon = rig.add(wheel); moon.position.y = -11.4; moon.rotation.z = Math.PI; on(moon, () => { b.mt([0.20, 0.25, 0.32], L.LAMP, 0.3, 0, 0); const pts = []; for (let i = 0; i <= 26; i++) { const a = -1.25 + 2.5 * i / 26 + Math.PI; pts.push([Math.cos(a) * 1.55, Math.sin(a) * 1.55]); } for (let i = 26; i >= 0; i--) { const a = -1.1 + 2.2 * i / 26 + Math.PI; pts.push([0.62 + Math.cos(a) * 1.32, Math.sin(a) * 1.32]); } b.cut(pts, 0.2, { b: 0.09 }); b.mt([0.12, 0.16, 0.22], L.SKIN, 0.4, 0, 0); b.tube([[-1.02, 0.42, 0.12], [-0.92, 0.52, 0.13], [-0.78, 0.5, 0.12]], 0.03, 6); b.tube([[-0.98, 0.2, 0.12], [-0.88, 0.14, 0.13], [-0.78, 0.2, 0.12]], 0.03, 6); b.tube([[-0.86, -0.5, 0.12], [-0.98, -0.6, 0.13], [-1.12, -0.56, 0.12]], 0.03, 6); });
  // windmill sails, lighthouse mirror
  M.mill = rig.add(); M.mill.position.set(-19.7, 13.1, -17.35); M.mill.rotation.y = 0.25; on(M.mill, () => { b.brass(); b.at(0, 0, 0, 0, Math.PI / 2, 0, 1, () => b.lathe([[0.18, -0.35], [0.18, 0.15], [0, 0.25]], 12)); for (let k = 0; k < 4; k++) b.at(0, 0, 0.05, 0, 0, k * Math.PI / 2, 1, () => { b.walnut(0x6b4426); b.box(0.09, 2.9, 0.07, { b: 0.015, g: 1 }); for (let i = 0; i < 6; i++) b.at(0.3, 0.75 + i * 0.4, 0, () => b.box(0.62, 0.04, 0.04, { b: 0 })); b.linen(0xe9dcc0); b.at(0.31, 0.72, 0.03, () => b.grid((u, v) => [(u - 0.5) * 0.56, v * 2.05, 0.05 * Math.sin(v * 15.7) * 0.5], 4, 18, { double: true, su: 0.5, sv: 2 })); }); });
  // gulls on wires
  for (let i = 0; i < 7; i++) { const o = rig.add(), wl = rig.add(o), wr = rig.add(o); on(o, () => { b.mt(0xf4efe2, L.PAINT, 0.45, 0, 0.3); b.push(0, 0, 0, 0, Math.PI / 2); b.lathe([[0, -0.26], [0.05, -0.18], [0.075, 0], [0.06, 0.12], [0.055, 0.2], [0, 0.26]], 10); b.pop(); b.mt(0xe0962c, L.SKIN, 0.3, 0, 0); b.at(0, 0.0, 0.29, 0, Math.PI / 2, 0, 1, () => b.lathe([[0.02, -0.04], [0, 0.05]], 6)); b.iron(0x777777); b.rope([0, 0.05, 0], [0, 14, 0], 0, 0.006, 1); }); for (const [w, s] of [[wl, 1], [wr, -1]]) on(w, () => { b.mt(0xf4efe2, L.PAINT, 0.45, 0, 0.3); b.at(0, 0.02, 0, 0, Math.PI / 2, 0, 1, () => b.cut([[0, 0.1], [s * 0.3, 0.13], [s * 0.62, -0.02], [s * 0.3, -0.05], [0, -0.08]], 0.025, { b: 0.006 })); }); M.gulls.push({ o, wl, wr, cx: r.r(-16, 6), cz: r.r(-1, 10), y: r.r(6.5, 9.5), R: r.r(2, 5), sp: r.r(0.18, 0.3) * (i % 2 ? 1 : -1), ph: r() * 9 }); }
  b.bone = 0; return M;
}
// chims: { p, site } from town.js
/** Wool, a string of tufts to each chimney, big enough to hang together: smoke, not popcorn. */
export function smoke(b, rig, chims, n = 5) {
  const r = rng(9), out = []; chims.forEach(({ p, site }) => { for (let k = 0; k < n; k++) {
    const o = rig.add(); b.bone = o.idx; b.felt(k % 2 ? 0xe4ddd6 : 0xeee8e0); b.ball(0.25, 11, 7, { flute: 0.05, fn: 5, sy: 0.86 });
    b.at(0.17, 0.05, 0.06, () => b.ball(0.19, 9, 6)); b.at(-0.16, -0.05, 0.09, () => b.ball(0.18, 9, 6));
    b.at(0.02, 0.1, -0.14, () => b.ball(0.18, 9, 6));
    o.sleep = true; o.scale.setScalar(1e-4); out.push({ o, p, site, ph: (k + r() * 0.3) / n, s: r() * 6 }); } });
  b.bone = 0; return out;
}

export function apron(b) { // static woodwork in front: roller, stage lip, footlights, gear box
  const z0 = SEA_FRONT + 0.75; b.walnut(0x5c3620, 0.36); b.wear = 0.3; b.at(0, -4.0, z0 + 4.6, () => b.box(130, 3.6, 8.7, { b: 0.08 })); b.at(0, -0.42, z0 + 0.33, () => b.box(130, 0.2, 0.36, { b: 0.06 })); b.brass(0xc79642); b.at(0, -0.24, z0 + 0.33, () => b.box(130, 0.05, 0.12, { b: 0.015 }));
  for (let x = -52; x <= 52; x += 0.8) { b.mt(0x7a4a2a, L.RAW, 0.4, 0, 0); b.at(x, -0.40, z0 + 4.8, () => b.box(0.77, 0.06, 8.0, { b: 0.012, g: 2 })); }
  for (let i = -4; i <= 4; i++) b.at(i * 5.2 + 1.2, -0.34, z0 + 1.0, 0, 0, 0, 1.45, () => { b.lamp(0, 0.35, -0.5, [1, 0.42, 0.13], 2.4, 8); b.brass(0xe2a552, 0.2); b.at(0, 0, 0.12, Math.PI, () => b.grid((u, v) => { const a = (u - 0.5) * Math.PI, f = 1 + 0.05 * Math.cos(u * 34); return [Math.sin(a) * 0.55 * Math.sin(v * 1.5) * f, Math.pow(v, 0.8) * 0.72 * Math.cos(a * 0.55) + 0.02, -Math.cos(a) * 0.32 * Math.sin(v * 2.2)]; }, 34, 8, { double: true })); b.mt([1, 0.62, 0.28], L.LAMP, 0.2, 0, 0); b.newGrain(); b.at(0, 0.1, -0.1, () => b.ball(0.13, 12, 8)); });
  // nameplate on the forestage, tilted to the house
  b.at(1.5, -0.42, z0 + 3.4, 0, -0.62, 0, 1, () => { b.brass(0xc79642, 0.3); b.box(11.6, 1.62, 0.16, { b: 0.05 }); b.at(0, 0.18, 0.085, () => b.panel('plate', 10.7)); });
}

// ---- silk sea: swell in the vertices, folds from the silk tile, town mirrored by marching the lit voxel volume
export function makeSea(hi) {
  const x0 = -60, x1 = 60, z0 = -6.4, r = 0.62, z1 = SEA_FRONT + r * Math.PI * 1.1, nx = hi ? 340 : 170, nz = hi ? 120 : 64, pos = new Float32Array((nx + 1) * (nz + 1) * 3), idx = new Uint32Array(nx * nz * 6); let q = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { pos[q++] = x0 + (x1 - x0) * i / nx; pos[q++] = 0; pos[q++] = z0 + (z1 - z0) * j / nz; } q = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx[q++] = a; idx[q++] = a + nx + 1; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = a + nx + 1; idx[q++] = a + nx + 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const W = 640, H = 150, d = new Uint16Array(W * H), R = [-60, -7, 120, 28]; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) d[j * W + i] = THREE.DataUtils.toHalfFloat(seaSdf(R[0] + R[2] * (i + 0.5) / W, R[1] + R[3] * (j + 0.5) / H));
  const t = new THREE.DataTexture(d, W, H, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.tSdf.value = t; U.uSdf.value.set(...R);
  U.uBoats ??= { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 999, 0, 2)) };
  const LAN = [[3.4, 3.4, -2.9, 1], [-2.2, 3.4, -3, 1], [-7.2, 3.4, -3, 1], [-11.4, 3.4, -3, 1], [-16.6, 3.2, -3.6, 0.8], [-19, 7.4, 9.6, 2.2], [-19, 3.4, 5.6, 0.9], [4, 3.4, 8.6, 1], [10, 3.4, 10.2, 1], [20.6, 3.4, 10.3, 1], [25.2, 3.4, 10.2, 1], [-3.9, 1.4, 5.6, 0.5], [13, 12, -16, 1.2], [-9, 3.0, -4, 0.9]]; U.uLan = { value: LAN.map((v) => new THREE.Vector4(...v)) };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, defines: { TAPS: hi ? 8 : 5, STEPS: hi ? 7 : 5, LN: LAN.length }, side: THREE.DoubleSide,
    vertexShader: `precision highp float; precision highp sampler2D; in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime; uniform sampler2D tSdf; uniform vec4 uSdf; out vec3 vP; out vec3 vW; ${SWELL_GLSL}
      float kk(vec2 p){ float d=max(0.,textureLod(tSdf,(p-uSdf.xy)/uSdf.zw,0.).r); return .35+.65*min(1.,d/3.5); }
      void main(){ vec3 p=position; float s=max(0.,p.z-${SEA_FRONT.toFixed(2)}), r=${r}; float fl=1.-smoothstep(${(SEA_FRONT - 2.2).toFixed(1)},${SEA_FRONT.toFixed(1)},p.z)*.92; float h=swell(p.xz,kk(p.xz),uTime)*fl; vW=vec3(p.xz,s); vec3 o=vec3(p.x,h-.12,p.z); if(s>0.){ float a=s/r; o.z=${SEA_FRONT.toFixed(2)}+sin(a)*r; o.y=h-.12-r+cos(a)*r; } vP=o; gl_Position=projectionMatrix*viewMatrix*vec4(o,1.); }`,
    fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow; in vec3 vP; in vec3 vW; out vec4 o; uniform sampler2D tSdf; uniform vec4 uSdf; uniform vec4 uBoats[9]; uniform vec4 uGlow; uniform vec4 uLan[LN]; ${LIGHT} ${SWELL_GLSL}
      float hs(float x){ return fract(sin(x*91.7)*4375.85); } float vnoise(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(hs(i),hs(i+1.),f); }
      float sdf(vec2 p){ return texture(tSdf,(p-uSdf.xy)/uSdf.zw).r; }
      float boatD(vec2 p){ float d=99.; for(int i=0;i<9;i++){ vec2 q=p-uBoats[i].xy; float a=uBoats[i].z; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; float L=uBoats[i].w; vec2 e=vec2(L*.5,L*.155); float k=length(q/e); d=min(d,(k-1.)*e.y*min(1.,.5+k*.4)); } return d; }
      void main(){ vec2 p=vW.xy; vec3 gn=normalize(cross(dFdx(vP),dFdy(vP))); if(gn.y<0.&&vW.z<.9) gn=-gn; vec3 V=normalize(cameraPosition-vP); if(dot(gn,V)<0.) gn=-gn;
        float d=sdf(p), k=.35+.65*min(1.,max(d,0.)/3.5), e=.05; float h=swell(p,k,uTime); vec3 n=gn; if(vW.z<=0.) n=normalize(vec3(-(swell(p+vec2(e,0.),k,uTime)-h)/e,1.,-(swell(p+vec2(0.,e),k,uTime)-h)/e));
        // folds of the cloth: two layers of the silk tile sliding over each other, finer near the quay
        vec4 s1=texture(tN,vec3(p*vec2(.055,.075)+vec2(uTime*.004,-uTime*.011),10.),1.6), s2=texture(tN,vec3(p.yx*vec2(.031,.13)*vec2(1.,1.)+vec2(-uTime*.006,uTime*.003)+.37,10.),1.8), s3=texture(tN,vec3(p*vec2(.21,.27)+vec2(-uTime*.012,-uTime*.02),10.),1.2); vec2 f=(s1.xy*2.-1.)*.62+(s2.yx*2.-1.)*.24; vec2 fl=(textureLod(tN,vec3(p*vec2(.055,.075)+vec2(uTime*.004,-uTime*.011),10.),4.6).xy*2.-1.)*1.1+(textureLod(tN,vec3(p*vec2(.16,.21)+vec2(-uTime*.012,-uTime*.02),10.),3.8).xy*2.-1.)*.7; vec3 nb=normalize(n+vec3(fl.x,0.,fl.y)*(.5+.3*k)); f+=(s3.xy*2.-1.)*.20; n=normalize(n+vec3(f.x,0.,f.y)*(.42+.30*k));
        if(uWet>.01){ vec2 rp=fract(p*1.7)-.5, id=floor(p*1.7); float ph=fract(uTime*.8+hs(id.x*1.3+id.y*7.7)), rr=length(rp-(vec2(hs(id.x+id.y*3.1),hs(id.y+id.x*5.3))-.5)*.4), ring=sin((rr-ph*.4)*70.)*smoothstep(.07,0.,abs(rr-ph*.4))*(1.-ph); n=normalize(n+vec3(rp.x,0.,rp.y)*ring*.9*uWet); }
        float crest=smoothstep(.02,.32,h), fold=s1.a*.75+s3.a*.25;
        vec3 deep=vec3(.004,.030,.052), mid=vec3(.008,.078,.105), lt=vec3(.035,.185,.190); vec3 alb=mix(deep,mid,smoothstep(-.3,.14,h)); alb=mix(alb,lt,crest*.42+.42*smoothstep(3.2,0.,d)); alb*=.78+.42*fold; alb*=mix(1.,.6,smoothstep(14.,17.2,p.y));
        vec3 spc; vec3 c=lit(vP,gn,n,V,alb,.33,.0,1.,.22,spc);
        // satin: highlight smeared across the weft
        vec3 T=normalize(vec3(1.,0.,0.)-n*n.x), H=normalize(uKeyDir+V); float th=dot(T,H), an=pow(max(0.,1.-th*th),24.)*pow(max(dot(n,H),0.),11.); vec3 sat=vec3(.80,.92,.90)*gK*an*mix(.30,.15,uMix)*smoothstep(.05,.5,uKeyDir.y); float af=1.-.88*min(1.,uGlow.r); sat+=af*uRimCol*pow(max(dot(n,normalize(uRimDir+V)),0.),14.)*.35;
        // the town, mirrored softly
        vec3 bn=normalize(mix(nb,vec3(0.,1.,0.),.62)); vec3 R=reflect(-V,bn); R.y=abs(R.y)+.02; vec4 mr=trace(vP+vec3(0.,.35,0.),normalize(R)); float fr=.05+.95*pow(1.-max(dot(normalize(mix(n,vec3(0.,1.,0.),.25)),V),0.),4.); vec3 skyc=mix(uSky*1.25,uFog.rgb*1.1,exp(-R.y*3.)); c+=mix(skyc,mr.rgb*mix(1.0,1.5,uMix),mr.a)*(fr*1.15+.04);
        if(uWin>.01){ vec3 b2=normalize(mix(nb,vec3(0.,1.,0.),.62)); /* a lamp on water is a ladder of short bright strokes, not a glowing cloud: only folds that lean our way catch it */ float lean=n.z*V.z+n.x*V.x, br=smoothstep(.02,.20,lean), much=uWin*mix(.10,1.,uNight); for(int i=0;i<LN;i++){ vec3 ld=uLan[i].xyz-vP; float l2=dot(ld,ld); vec3 hh=normalize(ld*inversesqrt(l2)+V); vec2 hq=vec2(hh.x-b2.x*.8,hh.z-b2.z*.8); float g=exp(-(hq.x*hq.x/.0026+hq.y*hq.y/.060)); c+=vec3(1.,.40,.09)*g*(.10+1.3*br)*much*uLan[i].w*3.0/(2.+l2*.045); } }
        c+=spc*.5*af+sat;
        // needlework, kept close to things: a lace of foam at the waterline, one running stitch outside it, a few couched threads on crests
        float bd=boatD(p), dd=min(d,bd+.03); float al=p.x+p.y, wob=.05*sin(al*2.1+uTime*.5)+.05*sin(al*.9-uTime*.35), fw=fwidth(dd)+1e-4;
        float st=(1.-smoothstep(.014,.014+fw,abs(dd+wob-.52)))*step(.32,abs(fract(al*1.9)-.5)*2.)*.55;
        float sc=abs(fract(al*1.35)-.5)*2., lace=1.-smoothstep(.0,.03+fw,dd-.08-.12*sqrt(max(0.,1.-sc*sc))+wob*.5); lace*=mix(.45,1.,smoothstep(.055,.085,length(vec2((fract(al*2.7)-.5)*.37,dd-.08))));
        float row=p.y*1.05-uTime*.85+.55*sin(p.x*.21+uTime*.17), ph=fract(row/6.28318-.25+.018*sin(p.x*1.9)), a1=min(ph,1.-ph), rf=fwidth(row)/6.283; float cs=(1.-smoothstep(.004,.004+rf,a1))*step(.3,abs(fract(p.x*1.7)-.5)*2.)*smoothstep(.56,.66,vnoise(p.x*.33+floor(row/6.283+.25)*3.7))*smoothstep(1.6,2.6,dd)*step(vW.z,.6)*.6;
        lace*=smoothstep(-.26,-.10,dd); vec3 tc=vec3(.80,.80,.74)*(gK*max(dot(n,uKeyDir),0.)+gA*1.15); c*=mix(.42,1.,smoothstep(-.25,.5,dd)); c=mix(c,tc,clamp(st+cs,0.,1.)); c=mix(c,tc,clamp(lace,0.,1.)*.88);
        o=vec4(fogged(c,vP),1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

// ---- painted cyclorama: two canvases painted once at load, crossfaded, greyed by weather
export function makeSky(renderer, size = 2048) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; const RT = [0, 1].map(() => new THREE.WebGLRenderTarget(size, size / 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.UnsignedByteType })), T = RT.map((q) => q.texture);
  const brush = quad.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { uN: { value: 0 } }, vertexShader: 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; in vec2 v; out vec4 o; uniform float uN;
      float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ float a=.5,v=0.; for(int i=0;i<5;i++){ v+=a*ns(p); p=p*2.03+7.1; a*=.5; } return v; }
      // a cumulus built the way a scene painter does it: overlapping rounds, flat foot, light from the left
      vec4 cumulus(vec2 p,vec2 c,float w,float hgt,float sd){ vec2 q=(p-c)/vec2(w,hgt); if(abs(q.x)>1.5||q.y<-.6||q.y>1.7) return vec4(0.); q+=(vec2(fb(p*1.1+sd),fb(p*1.1+sd+30.))-.5)*vec2(.16,.22); float best=-1.; vec2 nr=vec2(0.); for(int i=0;i<9;i++){ float t=float(i)/8.; float hh=hs(vec2(sd,float(i))); vec2 cc=vec2((t-.5)*1.9,.10+.62*sin(t*3.14159)*(.55+.6*hh)); float r=.22+.26*sin(t*3.14159)*(.6+.6*hh); vec2 dq=q-cc; float k=r-length(dq*vec2(1.,.92)); if(k>best){ best=k; nr=dq/r; } } best=min(best,(q.y+.12+.05*sin(q.x*6.+sd))*.8); float a=smoothstep(.0,.035,best); float lt=clamp(.55+dot(nr,vec2(-.55,.62))*.62+q.y*.25,0.,1.); lt=floor(lt*4.+fb(p*3.+sd)*.9)/4.6; return vec4(lt,smoothstep(.5,-.1,q.y),best,a); }
      void main(){ vec2 p=vec2(v.x*124.-62.,v.y*56.-10.); vec2 br=vec2(fb(p*vec2(.35,1.7)),fb(p*vec2(.3,1.5)+9.))-.5; vec2 w=p+br*vec2(1.4,.7); float y=clamp((w.y-3.)/27.,0.,1.); vec3 c;
        if(uN<.5){ c=mix(vec3(1.0,.74,.50),vec3(.98,.82,.66),smoothstep(0.,.16,y)); c=mix(c,vec3(.50,.73,.79),smoothstep(.07,.32,y)); c=mix(c,vec3(.19,.45,.62),smoothstep(.28,.68,y)); c=mix(c,vec3(.09,.27,.47),smoothstep(.62,1.,y)); float ci=smoothstep(.52,.72,fb(w*vec2(.05,.42)+3.)); c=mix(c,vec3(1.,.88,.76),ci*.38*smoothstep(.25,.6,y)); }
        else { c=mix(vec3(.13,.24,.34),vec3(.050,.105,.22),smoothstep(0.,.32,y)); c=mix(c,vec3(.018,.035,.115),smoothstep(.28,1.,y)); float mw=fb(w*vec2(.10,.10)+vec2(5.,2.)); float band=exp(-pow((w.y-13.-w.x*.16)/6.,2.)); c+=vec3(.05,.07,.13)*band*smoothstep(.35,.75,mw); }
        c*=.94+.14*fb(p*vec2(1.2,6.)); 
        for(int i=0;i<15;i++){ float f=float(i),h1=hs(vec2(f,1.7)),h2=hs(vec2(f,4.1)); float far=step(8.5,f); vec2 cc=vec2(-58.+f*8.4+h1*5.-far*62.,mix(12.5+h2*8.,5.2+h2*1.5,far)); vec4 k=cumulus(p,cc,mix(4.2+h1*3.2,2.6+h1*1.6,far),mix(2.6+h2*1.5,1.1,far),f*3.7+1.); vec3 lit=uN<.5?mix(vec3(1.,.95,.84),vec3(1.,.86,.72),far):vec3(.20,.27,.40),sh=uN<.5?mix(vec3(.62,.62,.76),vec3(.80,.70,.70),far):vec3(.045,.07,.15); vec3 cl=mix(sh,lit,k.x); c=mix(c,cl,k.w*mix(.93,.6,far)*(uN<.5?1.:.8)); }
        float dS=length(p-vec2(-15.5,14.6)); if(uN<.5) c+=vec3(1.,.66,.32)*.34*exp(-dS*.20); else { c+=vec3(.42,.52,.66)*.24*exp(-dS*.24); vec2 sg=p*.85,si=floor(sg),cc=si+.2+.6*vec2(hs(si),hs(si+3.)); float R=.04+.09*pow(hs(si+7.),6.); vec2 dq=abs(sg-cc); float sd=min(dq.x+dq.y,length(dq)*1.05); c+=vec3(1.,.84,.56)*step(.45,hs(si+1.))*(smoothstep(R,R*.3,sd)*1.2+.05*exp(-length(dq)*9.))*smoothstep(.1,.35,y); }
        o=vec4(sqrt(clamp(c,0.,1.)),1.); }` });
  const g = new THREE.CylinderGeometry(SKY.R, SKY.R, 56, 72, 1, true, Math.PI * 0.52, Math.PI * 0.96), m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, tD: { value: T[0] }, tNt: { value: T[1] } }, side: THREE.DoubleSide,
    vertexShader: 'precision highp float; in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `precision highp float; precision highp sampler2DArray; in vec3 vP; out vec4 o; uniform sampler2DArray tA; uniform sampler2D tD,tNt; uniform float uMix,uOver; uniform vec4 uGlow; uniform vec3 uZenith;
      void main(){ vec2 v=vec2((vP.x+62.)/124.,(vP.y+10.)/56.); vec3 c=mix(texture(tD,v).rgb,texture(tNt,v).rgb,uMix); c*=c; float l=dot(c,vec3(.3,.55,.15)); c=mix(c,mix(vec3(.50,.55,.62),vec3(.10,.13,.20),uMix)*(.45+l*mix(.9,3.,uMix)),uOver); vec2 p=vP.xy; /* first and last light, painted over the blue: amber at the horizon, plum above it, clouds lit from below */ float hh=max(0.,p.y-3.), nr=exp(-pow((p.x-uGlow.w)/30.,2.)), ga=max(uGlow.r,uGlow.b); if(ga>.003){ vec3 gc=uGlow.rgb/ga; float e=exp(-pow(hh/mix(7.,11.,nr),1.3)); vec3 band=mix(uZenith,gc*.92,e)+vec3(.10,.0,.02)*e*(1.-e)*4.; float cl=smoothstep(.12,.55,l)*(.25+.75*nr); c=mix(c,band*(.92+.16*l)+gc*cl*.22,min(1.,ga)*mix(.80,.94,nr)); } c*=.86+.22*texture(tA,vec3(p*.23,4.)).a; float batt=mix(1.,.72,smoothstep(3.,30.,p.y))*mix(.62,1.,exp(-pow((p.x+6.)/34.,2.))); o=vec4(c*batt*mix(1.05,.95,uMix),1.); }` });
  U.uOver ??= { value: 0 }; m.uniforms.uOver = U.uOver; const s = new THREE.Mesh(g, m); s.position.set(0, 18, SKY.z); s.frustumCulled = false;
  // painted once, when `brush` has been compiled
  s.userData.brush = brush; s.userData.paint = () => { for (const n of [0, 1]) { brush.uniforms.uN.value = n; renderer.setRenderTarget(RT[n]); renderer.render(quad, cam); } renderer.setRenderTarget(null); brush.dispose(); quad.geometry.dispose(); };
  return s;
}

// ---- the coast beyond the town, house right: flats in three rows, each standing along the sky, paler the further off
const HAZE = 0xa9b6c8, COAST = [ // radius, colour of the land, how much haze, foot, height, houses, trees
  [60.4, 0x6f8fa0, 0.62, 0, 9.4, 9, 0], [58.6, 0x6d8c66, 0.36, 0, 5.9, 8, 5], [56.9, 0x5a7644, 0.1, 0, 2.9, 3, 9]];
/** Part of the fixed town, in both copies of it. It has random numbers of its own, so nothing else in the town moves. */
export function coast(b) {
  const keep = b.r, r = b.r = rng(611), A0 = 0.43, A1 = 1.14;
  COAST.forEach(([R, land, haze, foot, tall, homes, trees], k) => {
    const put = (a, y, d, f) => b.at(Math.sin(a) * (R - d), y, SKY.z - Math.cos(a) * (R - d), -a, f), tone = (c) => mixc(c, HAZE, haze);
    // the skyline falls towards the sea, in steps, like the hill the town stands on
    const sky = (t) => { const q = 1 - t; return foot + tall * (0.3 + 0.7 * q * q * (3 - 2 * q)) + tall * 0.10 * Math.sin(t * 17 + k * 2) +
      tall * 0.05 * Math.sin(t * 41 + k); };
    const n = 13, W = 2 * R * Math.tan((A1 - A0) / n / 2) + 0.05; for (let i = 0; i < n; i++) put(A0 + (A1 - A0) * (i + 0.5) / n, 0, 0, () => {
      for (let q = 0; q < 2; q++) { // two sawn boards to each length, the front one lower
        const top = [], e = q * 0.7; for (let j = 0; j <= 8; j++) { const h = sky((i + j / 8) / n + q * 0.03) - e - q * tall * 0.16;
          top.push([W * (j / 8 - 0.5), Math.round(h * 2.6) / 2.6 * 0.55 + h * 0.45]); }
        b.mt(vary(tone(q ? land : mixc(land, 0x3c5a3a, 0.22)), r, 0.02), k ? L.FELT : L.PAINT, 0.85, 0, 0);
        b.at(0, 0, q * 0.36, () => b.cut([[W / 2, -1], ...top.reverse(), [-W / 2, -1]], 0.12, { b: 0.03, back: false })); } });
    for (let i = 0; i < homes; i++) { const t = (i + 0.3 + r() * 0.5) / homes * (k === 2 ? 0.5 : 0.8), w = r.r(1.5, 2.2) * (k ? 0.85 : 1),
      h = r.r(1.3, 2.4) * (k ? 0.8 : 1), g = r.r(0.7, 1.2), wall = tone(r.pick([0xf0e2c4, 0xe9a08c, 0x9fc4c0, 0xb9a4cf, 0xe8c765])),
        cap = tone(r.pick([0xb5492c, 0xc8663a, 0x5f7488])); put(A0 + (A1 - A0) * t, sky(t) - 0.75, 0.15, () => { // between the two boards
        b.mt(wall, L.PAINT, 0.7, 0, 0.3); b.cut([[w / 2, -2.6], [w / 2, h], [0, h + g], [-w / 2, h], [-w / 2, -2.6]], 0.1,
          { b: 0.02, back: false }); b.mt(cap, L.PAINT, 0.7, 0, 0.3); b.at(0, 0, 0.07, () => b.cut([[w / 2 + 0.16, h - 0.18],
          [w / 2 + 0.1, h + 0.12], [0, h + g + 0.2], [-w / 2 - 0.1, h + 0.12], [-w / 2 - 0.16, h - 0.18], [0, h + g - 0.12]], 0.08,
          { b: 0.02, back: false }));
        for (let q = 0; q < 2; q++) { const x = (q - 0.5) * w * 0.46, y = h - 0.7; b.mt(0xffffff, L.GLASS, 0.2, 0, 0); b.ou = b.ov = 0;
          b.seed = r(); const f = [[-0.14, 0], [0.14, 0], [0.14, 0.38], [-0.14, 0.38]].map(([a, c]) => b.vert([x + a, y + c, 0.07],
            [0, 0, 1], a, c, 0, a + 0.14, c, 0.28, 0.38)); b.tri(f[0], f[1], f[2]); b.tri(f[0], f[2], f[3]); } }); }
    for (let i = 0; i < trees; i++) { const t = (i + r()) / trees * 0.9, h = r.r(1.5, 2.5); put(A0 + (A1 - A0) * t, sky(t) - 1.1, 0.62, () => {
      b.felt(vary(tone(0x44683f), r, 0.08)); const e = [[0.1, 0], [0.1, 0.4]]; for (let q = 0; q < 3; q++) e.push([0.62 - q * 0.16,
        0.4 + q * h * 0.27], [0.26 - q * 0.08, 0.4 + (q + 1) * h * 0.27]); e.push([0, 0.6 + h]);
      b.cut([...e, ...e.slice(0, -1).reverse().map(([x, y]) => [-x, y])], 0.1, { b: 0.03, back: false }); }); }
  });
  // the quay runs on behind the last house: a coping along its front, timber laid up to dry and a boat being tarred
  for (let x = 31.6; x < 46;) { const w = r.r(0.9, 1.4); b.mt(vary(0xd8ccb8, r, 0.1), L.GOUGE, 0.66, 0, 0.25);
    b.at(x + w / 2, 0.86, -6.1, () => b.box(w - 0.025, 0.23, 0.56, { b: 0.035, j: 0.012 })); x += w; }
  b.mt(0x978b7d, L.ASHLAR, 0.7, 0, 0); b.quad([31.5, -1.4, -5.85], [46, -1.4, -5.85], [46, 0.95, -5.85], [31.5, 0.95, -5.85], [0, 0, 1], 0, false);
  for (const [x, z, m] of [[32.6, -8.0, 4], [33.8, -11.2, 3]]) for (let j = 0; j < m; j++) for (let i = 0; i < m - j; i++) {
    b.mt(vary(0x9a6b3e, r, 0.12), L.WALNUT, 0.6, 0, 0); b.at(x + (i + j / 2 - m / 2) * 0.33 + (r() - 0.5) * 0.03, 1.17 + j * 0.28, z + r.r(-0.1, 0.1),
      0.25, Math.PI / 2, 0, 1, () => b.cyl(0.155, 2.4, 9, { b: 0 })); }
  b.at(35.4, 1.5, -7.6, 0.5, () => { const w = (u) => 0.72 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.04))), 0.6);
    b.paint(0x2f6f78, 0.5); b.grid((u, v) => { const a = (v - 0.5) * Math.PI; return [(u - 0.5) * 3.6, Math.cos(a) * 0.62 * (0.5 + 0.5 * w(u)),
      Math.sin(a) * w(u)]; }, 18, 9, { su: 3.6, sv: 1.6, flip: true }); b.walnut(); b.beam([-1.75, 0.3, 0], [1.75, 0.34, 0], 0.07, 0.62);
    for (const x of [-1, 1]) for (const z of [-0.45, 0.45]) b.at(x, -0.5, z, () => b.box(0.09, 0.55, 0.09, { b: 0.01 })); });
  b.r = keep;
}

// ---- velvet wings on two bones, so they can slide off when the camera comes round
export function drapes(b, rig) {
  // the back pair hangs along the painted sky, a few steps in front of it: hung straight, the sky cut them in two and showed beside them
  const out = [], flat = (x0, x1, z) => (u, q, n, w) => [x0 + (x1 - x0) * u + w, z + n], bow = (R, a0, a1) => (u, q, n, w) => {
    const a = a0 + (a1 - a0) * u; return [Math.sin(a) * (R - n) + Math.cos(a) * w, SKY.z - Math.cos(a) * (R - n)]; };
  for (const [sd, parts] of [[-1, [[flat(-56, -31.5, 14), 24.5, 8], [bow(54.2, -1.2, -0.665), 29, 10]]],
    [1, [[flat(35, 58, 14), 23, 8], [bow(54.2, 0.702, 1.2), 27, 10]]]]) {
    const o = rig.add(); b.bone = o.idx; out.push({ o, sd }); parts.forEach(([line, wide, folds], k) => {
      const at = (u, q) => { const a = u * folds * Math.PI * 2; return line(u, q, (0.62 * Math.sin(a) + 0.22 * Math.sin(a * 2.3 + 1)) * q,
        0.18 * Math.sin(a * 0.5) * q); };
      b.mt(k ? 0x5a101c : 0x86181e, L.VELVET, 0.85, 0, 0);
      b.grid((u, v) => { const p = at(u, 1 - 0.35 * v); return [p[0], 0.3 + 40 * v, p[1]]; }, folds * 12, 8, { su: wide * 2, sv: 40, double: true });
      b.brass(0xc79642, 0.4); b.layer = L.LINEN; b.metal = 0.5;
      b.grid((u, v) => { const p = at(u, 1); return [p[0], -0.2 + 0.5 * v, p[1] + 0.03]; }, folds * 12, 2,
        { su: wide * 6, sv: 0.5, double: true }); }); }
  b.bone = 0; return out;
}

// ---- two lamp beams from the lighthouse, night only
export function makeLighthouseBeam() {
  const g = new THREE.CylinderGeometry(0.28, 3.4, 34, 28, 1, true); g.translate(0, -17, 0); g.rotateZ(Math.PI / 2); const g2 = g.clone().rotateY(Math.PI), grp = new THREE.Group();
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'precision highp float; in vec3 position,normal; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP,vN; out float vT; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; vT=1.-uv.y; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'precision highp float; in vec3 vP,vN; in float vT; out vec4 o; uniform vec3 cameraPosition; uniform float uWin,uMist,uTime; void main(){ float f=pow(max(abs(dot(normalize(vN),normalize(cameraPosition-vP))),1e-4),2.2); float n=.8+.2*sin(vP.x*.7+uTime*.3)*sin(vP.z*.9-uTime*.2); o=vec4(vec3(1.,.74,.40)*f*n*uWin*(.16+uMist*.22)*pow(max(1.-vT,0.),1.7),0.); }' });
  for (const q of [g, g2]) { const o = new THREE.Mesh(q, m); o.frustumCulled = false; o.renderOrder = 5; grp.add(o); } grp.position.set(-19, 7.25, 9.6); return grp;
}

// two limelight beams, just enough dust in them to see
export function makeBeams() { const g = new THREE.Group(); for (const [a, t, r0, r1, k] of [[[-46, 40, 22], [8, 2, -1], 0.6, 11, 1], [[-30, 44, 26], [-12, 2, -4], 0.5, 8, 0.7]]) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...t), len = A.distanceTo(B), geo = new THREE.CylinderGeometry(r0, r1, len, 40, 1, true); geo.translate(0, -len / 2, 0); const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uK: { value: k } }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: 'precision highp float; in vec3 position,normal; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP,vN; out float vT; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; vT=1.-uv.y; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'precision highp float; in vec3 vP,vN; in float vT; out vec4 o; uniform vec3 cameraPosition,uKeyCol; uniform float uTime,uK,uMix; void main(){ float f=pow(max(abs(dot(normalize(vN),normalize(cameraPosition-vP))),1e-4),2.4); float n=.75+.25*sin(vP.x*.5+vP.y*.7+uTime*.15)*sin(vP.y*.9-vP.z*.4-uTime*.11); o=vec4(uKeyCol*f*n*uK*.062*smoothstep(0.,.12,vT)*pow(max(1.-vT,0.),1.1),0.); }' });
    const c = new THREE.Mesh(geo, m); c.position.copy(A); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), B.clone().sub(A).normalize()); c.frustumCulled = false; c.renderOrder = 5; g.add(c); } return g; }


// ---- everything here that moves, once a frame. No allocation
const FAR_OFF = 999;
/** eye: where the camera is. No gull comes nearer to it than CLEAR, or she sweeps past as large as a house. */
const CLEAR = 12;
export function moveScenery(M, puffs, snapshot, t, dt, eye) {
  const B = snapshot?.boats; for (const q of M.boats) q.on = false;
  if (B) for (let i = 0; i < B.n; i++) for (let j = 0; j < M.boats.length; j++) { const q = M.boats[j]; if (q.on || q.kind !== B.kind[i]) continue; q.on = true; q.x = B.x[i]; q.z = B.z[i]; q.ry = B.yaw[i]; q.lamp = B.lamp[i]; break; }
  for (let i = 0; i < M.boats.length; i++) {
    const q = M.boats[i], o = q.o, u = U.uBoats.value[i]; if (!q.on) { u.set(0, FAR_OFF, 0, 2); o.scale.setScalar(1e-4); o.sleep = o.position.y === -9; o.position.set(0, -9, 0); q.lamp = 0; continue; } // one last sync at no size, then asleep
    const c = Math.cos(q.ry), s = -Math.sin(q.ry), h = swell(q.x, q.z, t), a = swell(q.x + c, q.z + s, t) - swell(q.x - c, q.z - s, t), e = swell(q.x - s * 0.7, q.z + c * 0.7, t) - swell(q.x + s * 0.7, q.z - c * 0.7, t);
    o.sleep = false; o.scale.setScalar(q.k); o.position.set(q.x, h * 0.8 - 0.05, q.z); o.rotation.set(-e * 0.22 + Math.sin(t * 0.7 + i) * 0.015, q.ry, a * 0.28); u.set(q.x, q.z, q.ry, q.len);
  }
  for (const w of M.waves) { w.o.position.x = Math.sin(t * 0.32 + w.i * 2) * 1.3; w.o.position.y = w.y + Math.sin(t * 0.64 + w.i * 2 + 1) * 0.16; }
  for (const c of M.clouds) { c.o.position.x = c.x + Math.sin(t * c.sp * 0.5 + c.ph) * 2.4; c.o.rotation.z = Math.sin(t * 0.5 + c.ph) * 0.012; }
  M.far.position.x = -4 + Math.sin(t * 0.03) * 8; M.far.rotation.z = Math.sin(t * 0.9) * 0.04; M.mill.rotation.z = -t * 0.45;
  for (const g of M.gulls) {
    const a = t * g.sp + g.ph; g.o.position.set(g.cx + Math.cos(a) * g.R, g.y + Math.sin(a * 2) * 0.4, g.cz + Math.sin(a) * g.R * 0.7);
    if (eye) { const q = g.o.position, x = q.x - eye.x, z = q.z - eye.z, y = q.y - eye.y, d = Math.sqrt(x * x + z * z) || 1,
      need = Math.sqrt(Math.max(0, CLEAR * CLEAR - y * y)); if (d < need) { q.x += x / d * (need - d); q.z += z / d * (need - d); } }
    g.o.rotation.y = -a + (g.sp > 0 ? 0 : Math.PI); g.o.rotation.z = g.sp > 0 ? 0.25 : -0.25;
    const f = Math.sin(t * 5 + g.ph) * 0.35 * (0.4 + 0.6 * Math.max(0, Math.sin(t * 0.6 + g.ph))); g.wl.rotation.z = f + 0.12; g.wr.rotation.z = -f - 0.12;
  }
  // smoke: as thick as the site's fire. A cold chimney finishes the puffs it has and then rests
  const S = snapshot?.sites.smoke; for (const p of puffs) {
    const want = S && p.site >= 0 ? S[p.site] / 255 : 0; p.k = (p.k ?? want) + (want - (p.k ?? want)) * Math.min(1, dt * 0.8);
    if (p.k < 0.02) { if (!p.o.sleep) { if (p.o.scale.x > 1e-3) p.o.scale.setScalar(1e-4); else p.o.sleep = true; } continue; }
    // swells as it climbs, leans into the wind, and thins away over the second half of its road
    const u = (t * 0.062 + p.ph) % 1, out = Math.max(0, (u - 0.5) * 2), k = p.k; p.o.sleep = false;
    p.o.position.set(p.p.x + u * u * (1.0 + 0.9 * k) + Math.sin(t * 0.5 + p.s - u * 4) * 0.13 * u, p.p.y + 0.08 + u * (1.35 + k) - u * u * 0.3,
      p.p.z + Math.cos(t * 0.4 + p.s * 0.2 - u * 3) * 0.1 * u);
    p.o.scale.setScalar(Math.max(1e-4, -0.08 + (0.78 + 0.4 * k) * Math.min(1, u * 8) * (0.72 + 1.0 * u) * (1 - out * out * (3 - 2 * out)))); p.o.rotation.y = p.s + t * 0.2;
  }
}
