import { L } from './geo.js';
import { rng, shade, blend, hex, mix } from './util.js';
import { W } from './world.js';
import { PAL as P, lantern, light } from './buildings.js';

export function barrel(g, x, y, z, s = 1, o = {}) {
  g.push().move(x, y, z).scale(s); if (o.lie) g.rotZ(Math.PI / 2).move(0.3, -0.42, 0);
  g.seed = (x * 91 + z * 37) & 255; g.mat(L.BOARD, o.col ?? P.oak); g.loft([[0, 0.26], [0.2, 0.31], [0.45, 0.335], [0.7, 0.31], [0.9, 0.26]], 12, { uScale: 1 });
  g.mat(o.fill ? o.fill[0] : L.BOARD, o.fill ? o.fill[1] : shade(P.oak, 0.8)); g.cyl(0, 0.02, 0, 0.24, 0.24, o.fill ? 0.8 : 0.84, 12);
  g.mat(L.METAL, P.iron); for (const [h, r] of [[0.1, 0.292], [0.28, 0.33], [0.58, 0.333], [0.77, 0.297]]) g.cyl(0, h, 0, r, r, 0.055, 12, false);
  if (o.fill) fishHeap(g, 0, 0.8, 0, 0.2, 9, o.fill[2] ?? 3);
  g.pop();
}
export function crate(g, x, y, z, w = 0.7, h = 0.5, d = 0.5, ry = 0, o = {}) {
  g.push().move(x, y, z).rotY(ry); g.seed = (x * 53 + z * 71) & 255; const c = o.col ?? P.driftwood;
  if (o.open) { g.mat(L.PLANK, shade(c, 0.55)); g.box(0, 0.05, 0, w - 0.06, 0.06, d - 0.06); g.mat(L.PLANK, c); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.02), h / 2, 0, 0.04, h, d); g.box(0, h / 2, s * (d / 2 - 0.02), w, h, 0.04); } }
  else { g.mat(L.PLANK, c); g.bbox(0, h / 2, 0, w, h, d, 0.015); }
  g.mat(L.WOOD, shade(c, 0.82)); for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(s * (w / 2 - 0.02), h / 2, t * (d / 2 - 0.02), 0.07, h + 0.03, 0.07);
  if (o.fill) o.fill(g, w, h, d);
  g.pop();
}
export function fishHeap(g, x, y, z, rad, n, seed = 1) {
  const r = rng(seed * 77 + 5); g.mat(L.FISH, [176, 190, 200]);
  for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * rad; g.push().move(x + Math.sin(a) * q, y + 0.03 + r() * 0.05, z + Math.cos(a) * q).rotY(r() * 6.28).rotX((r() - 0.5) * 0.5); fish(g, 0.26 + r() * 0.1); g.pop(); }
}
export function fish(g, l) { g.mat(L.FISH, [170, 186, 198]); g.push().rotX(Math.PI / 2); g.loft([[-l * 0.5, 0.004, 0.004], [-l * 0.42, l * 0.04, l * 0.07], [-l * 0.2, l * 0.07, l * 0.13], [l * 0.1, l * 0.06, l * 0.1], [l * 0.36, l * 0.02, l * 0.035], [l * 0.42, 0.006, l * 0.05], [l * 0.52, 0.003, l * 0.12]], 6); g.pop(); }
export function sack(g, x, y, z, s = 1, col = P.cloth) { g.push().move(x, y, z).rotY(x * 7 + z).scale(s); g.mat(L.CLOTH, col); g.loft([[0, 0.2, 0.16], [0.06, 0.27, 0.22], [0.3, 0.28, 0.22], [0.5, 0.2, 0.15], [0.58, 0.07, 0.06], [0.68, 0.12, 0.09]], 10, { cap1: true, fn: (t, v) => 1 + 0.05 * Math.sin(t * 5 + v * 4) }); g.pop(); }
export function creel(g, x, y, z, ry = 0) { // lobster pot
  g.push().move(x, y, z).rotY(ry); g.mat(L.WOOD, P.driftwood); g.box(0, 0.03, 0, 0.8, 0.05, 0.5); for (const zz of [-0.36, 0, 0.36]) { const p = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; p.push([zz, 0.05 + Math.sin(t) * 0.36, Math.cos(t) * 0.23]); } g.tube(p, 0.018, 4); }
  g.mat(L.NET, [74, 96, 84]); g.sheet((u, v) => { const t = Math.PI * v; return [-0.37 + 0.74 * u, 0.05 + Math.sin(t) * 0.35, Math.cos(t) * 0.22]; }, 2, 8, 0.74, 0.9); g.pop();
}
export function coil(g, x, y, z, s = 1) { g.mat(L.CLOTH, P.rope); const p = []; for (let i = 0; i <= 48; i++) { const t = i / 48, a = t * 6.28 * 4; p.push([x + Math.sin(a) * s * (0.32 - 0.05 * t), y + 0.04 + t * 0.2 * s, z + Math.cos(a) * s * (0.32 - 0.05 * t)]); } g.tube(p, 0.035 * s, 5); }
export function bollard(g, x, y, z) { g.mat(L.METAL, P.iron); g.push().move(x, y, z); g.loft([[0, 0.24], [0.06, 0.2], [0.4, 0.15], [0.5, 0.2], [0.58, 0.22], [0.66, 0.16], [0.7, 0.01]], 12); g.mat(L.CLOTH, P.rope); for (let k = 0; k < 3; k++) { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283; p.push([Math.sin(a) * 0.2, 0.13 + k * 0.07 + 0.015 * Math.sin(a * 2 + k), Math.cos(a) * 0.2]); } g.tube(p, 0.035, 5); } g.pop(); }
export function lamppost(g, x, y, z, ry = 0) {
  g.push().move(x, y, z).rotY(ry); g.mat(L.STONE, P.stone); g.bbox(0, 0.12, 0, 0.42, 0.3, 0.42, 0.04); g.mat(L.WOOD, P.tar); g.cyl(0, 0.2, 0, 0.085, 0.06, 3.1, 8); g.mat(L.METAL, P.iron); g.beam([0, 3.0, 0], [0, 3.22, 0.62], 0.05); g.beam([0, 2.6, 0], [0, 3.1, 0.4], 0.035);
  g.box(0, 3.2, 0.3, 0.05, 0.05, 0.75); lantern(g, 0, 2.62, 0.62, 1.35, 0); light(g, 0, 2.7, 0.62, 2.6, 13); g.pop();
}
export function bench(g, x, y, z, ry, w = 1.8) { g.push().move(x, y, z).rotY(ry); g.mat(L.PLANK, P.driftwood); g.bbox(0, 0.45, 0, w, 0.07, 0.38, 0.012); for (const s of [-1, 1]) g.bbox(s * w * 0.38, 0.22, 0, 0.09, 0.42, 0.32, 0.01); g.pop(); }
export function table(g, x, y, z, ry, w = 1.9) { g.push().move(x, y, z).rotY(ry); g.mat(L.PLANK, P.oak); g.bbox(0, 0.78, 0, w, 0.08, 0.8, 0.014); for (const s of [-1, 1]) for (const t of [-1, 1]) g.beam([s * w * 0.4, 0, t * 0.36], [s * w * 0.34, 0.76, t * 0.1], 0.09); for (const [a, b] of [[-0.5, 0.1], [0.1, -0.2], [0.55, 0.14]]) { g.mat(L.METAL, [150, 150, 152]); g.cyl(a, 0.82, b, 0.06, 0.052, 0.16, 8); g.mat(L.PLASTER, [240, 236, 220]); g.ball(a, 0.98, b, 0.055, 0.025, 0.055, 7, 4); } g.pop(); bench(g, x + Math.sin(ry) * 0.75, y, z + Math.cos(ry) * 0.75, ry, w); bench(g, x - Math.sin(ry) * 0.75, y, z - Math.cos(ry) * 0.75, ry, w); }

const produce = {
  fish(g, r) { for (const s of [-0.75, 0, 0.75]) crate(g, s, 0, 0, 0.68, 0.16, 0.62, 0, { open: true, fill: (g, w, h, d) => { g.mat(L.PLASTER, [214, 226, 232]); g.box(0, 0.09, 0, w - 0.08, 0.08, d - 0.08); for (let i = 0; i < 9; i++) { g.push().move(-w * 0.36 + (i % 5) * w * 0.18, 0.15 + (i > 4 ? 0.045 : 0), (i > 4 ? 0.03 : -0.02)).rotY(0.16 * (r() - 0.5)); fish(g, 0.44); g.pop(); } } }); },
  veg(g, r) { const cs = [[112, 138, 62], [186, 92, 32], [146, 44, 58], [196, 176, 110]]; cs.forEach((c, k) => crate(g, -0.84 + k * 0.56, 0, 0, 0.52, 0.2, 0.62, 0, { open: true, fill: (g, w, h, d) => { g.mat(L.LEAF, c); for (let i = 0; i < 16; i++) { const s = 0.075 + 0.025 * r(); g.ball((r() - 0.5) * (w - 0.18), 0.17 + 0.06 * r(), (r() - 0.5) * (d - 0.18), s, s * 0.9, s, 6, 5); } } })); },
  bread(g, r) { for (let i = 0; i < 20; i++) { g.mat(L.PLASTER, blend([188, 118, 50], [222, 168, 92], r())); g.push().move(-0.95 + (i % 7) * 0.31, 0.07 + (i > 13 ? 0.13 : 0), -0.2 + Math.floor((i % 14) / 7) * 0.34).rotY(r() * 0.8 - 0.4); g.ball(0, 0, 0, 0.14, 0.085, 0.1 + 0.05 * r(), 8, 6); g.pop(); } },
  pots(g, r) { for (let i = 0; i < 12; i++) { const s = 0.8 + 0.6 * r(); g.mat(L.PLASTER, r.pick([[52, 92, 130], [168, 88, 48], [212, 204, 184], [70, 110, 92]]), 0.8); g.push().move(-0.9 + (i % 6) * 0.36, 0, i > 5 ? 0.2 : -0.18).scale(s); g.loft([[0, 0.07], [0.08, 0.12], [0.18, 0.12], [0.25, 0.07], [0.3, 0.085]], 9); g.pop(); } },
  cloth(g, r) { for (let i = 0; i < 9; i++) { g.mat(L.CLOTH, r.pick([P.falu, P.teal, P.mustard, P.blue, P.plum, P.cream])); g.push().move(-0.9 + (i % 5) * 0.44, 0.1 + (i > 4 ? 0.17 : 0), 0.0).rotX(Math.PI / 2); g.cyl(0, -0.32, 0, 0.1, 0.1, 0.64, 9); g.pop(); } },
  cheese(g, r) { for (let i = 0; i < 9; i++) { g.mat(L.PLASTER, r.pick([[220, 172, 72], [206, 146, 50], [168, 48, 34]]), 0.5); g.cyl(-0.85 + (i % 5) * 0.42, i > 4 ? 0.13 : 0, i > 4 ? 0.05 : 0.02, 0.18, 0.18, 0.12, 14); } },
};
export function stall(g, x, y, z, ry, kind, c1, c2, seed) {
  const r = rng(seed), w = 2.7, d = 1.7; g.push().move(x, y, z).rotY(ry); W.solids.push({ ...pos(g), ry: 0, w: 1.6, d: 1.2, y, H: 0.8, rise: 0.01, gable: true, thin: 1 });
  g.mat(L.WOOD, P.driftwood); for (const sx of [-1, 1]) { g.bbox(sx * w / 2, 1.1, -d / 2, 0.09, 2.2, 0.09, 0.012); g.bbox(sx * w / 2, 1.25, d / 2, 0.09, 2.5, 0.09, 0.012); g.beam([sx * w / 2, 2.2, -d / 2], [sx * w / 2, 2.5, d / 2], 0.07); g.beam([sx * w / 2, 1.7, d / 2], [sx * (w / 2 - 0.45), 2.42, d / 2], 0.05); }
  g.box(0, 2.46, d / 2, w, 0.07, 0.07); g.box(0, 2.2, -d / 2, w, 0.07, 0.07);
  g.mat(L.PLANK, P.oak); g.push().move(0, 0.86, 0.32).rotX(0.14); g.bbox(0, 0, 0, w - 0.06, 0.06, 0.95, 0.012); g.push().move(0, 0.03, 0); (produce[kind] ?? produce.veg)(g, r); g.pop(); g.pop();
  // cloth over the counter, swagged
  g.mat(L.CLOTH, shade(c1, 0.8)); g.sheet((u, v) => [w * (u - 0.5), 0.12 + 0.72 * v, 0.79 + 0.035 * Math.sin(u * 40) * (1 - v)], 40, 3, w, 0.7);
  // striped awning that sags with the rain, scalloped at the front
  const n = 10, stripe = (u) => (Math.floor(u * n) % 2 ? c2 : c1), sag = (u, v) => 0.13 * Math.sin(Math.min(1, v) * Math.PI) * (0.65 + 0.35 * Math.sin(u * Math.PI * 2 - 0.6)) + 0.03 * Math.sin(u * 23);
  for (let i = 0; i < n; i++) { g.mat(L.CLOTH, stripe((i + 0.5) / n)); const u0 = i / n; g.sheet((a, v) => { const u = u0 + a / n; return [(w + 0.5) * (u - 0.5), 2.74 - 0.5 * v * 0 - 0.4 * (1 - v) - sag(u, v), (d / 2 + 0.42) - (d + 0.62) * v * 1 + 0]; }, 2, 8, 0.32, 2.4, true); g.sheet((a, v) => { const u = u0 + a / n; return [(w + 0.5) * (u - 0.5), 2.34 - sag(u, 0) - 0.27 * (1 - v) * (0.6 + 0.4 * Math.sin(a * Math.PI)), d / 2 + 0.43]; }, 4, 2, 0.32, 0.3, true); }
  lantern(g, w * 0.36, 1.86, 0.62, 1.0, 1.35); g.mat(L.METAL, P.iron); g.tube([[w * 0.36, 2.26, 0.62], [w * 0.36, 2.5, 0.62]], 0.012, 3);
  // clutter underneath
  crate(g, -0.8, 0, -0.6, 0.6, 0.42, 0.45, 0.2); barrel(g, 0.95, 0, -0.5, 0.75); sack(g, 0.3, 0, -0.62, 0.9);
  g.pop();
}
const pos = (g) => { const p = g.at(0, 0, 0); return { x: p[0], z: p[2] }; };

export function cart(g, x, y, z, ry, load) {
  g.push().move(x, y, z).rotY(ry); g.mat(L.PLANK, P.oak); g.push().rotX(-0.1); g.bbox(0, 0.72, 0, 1.1, 0.07, 1.9, 0.012); for (const s of [-1, 1]) { g.box(s * 0.56, 0.95, 0, 0.05, 0.42, 1.9); g.beam([s * 0.5, 0.7, 0.9], [s * 0.42, 0.72, 2.2], 0.07); } g.box(0, 0.95, -0.95, 1.1, 0.42, 0.05); if (load) load(g); g.pop();
  for (const s of [-1, 1]) { g.push().move(s * 0.72, 0.52, -0.1).rotZ(Math.PI / 2); g.mat(L.WOOD, P.falu); const p = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.2832; p.push([Math.sin(a) * 0.48, 0, Math.cos(a) * 0.48]); } g.tube(p, 0.045, 6); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.beam([0, 0, 0], [Math.sin(a) * 0.47, 0, Math.cos(a) * 0.47], 0.035); } g.mat(L.METAL, P.iron); g.cyl(0, -0.08, 0, 0.08, 0.08, 0.16, 8); g.pop(); }
  g.pop();
}
export function noticeboard(g, x, y, z, ry) {
  g.push().move(x, y, z).rotY(ry); g.mat(L.WOOD, P.tar); for (const s of [-1, 1]) g.bbox(s * 0.95, 1.2, 0, 0.13, 2.4, 0.13, 0.015); g.mat(L.PLANK, P.driftwood); g.bbox(0, 1.45, 0, 1.85, 1.2, 0.07, 0.01); g.mat(L.SLATE, P.slateDark); for (const s of [-1, 1]) { g.push().move(0, 2.42, 0).rotX(s * 0.6); g.box(0, 0, s * 0.24, 2.3, 0.05, 0.55); g.pop(); }
  const r = rng(9); for (let i = 0; i < 9; i++) { g.seed = 100 + i; g.mat(L.PLASTER, blend([226, 222, 206], [196, 190, 170], r())); g.push().move(-0.7 + (i % 5) * 0.36, 1.74 - Math.floor(i / 5) * 0.5 - r() * 0.07, 0.045 + i * 0.002).rotZ((r() - 0.5) * 0.24); const w = 0.26, h = 0.36; g.sheet((u, v) => [w * (u - 0.5), h * (v - 1), 0.05 * (1 - v) ** 3 * r.range(0.3, 1.2)], 3, 4, 0.2, 0.2, true); g.mat(L.WOOD, [60, 54, 52]); for (let k = 0; k < 5; k++) g.box(-0.02 * (k % 2), -0.07 - k * 0.05, 0.004, 0.17 - 0.05 * (k % 3 === 2), 0.012, 0.002); g.mat(L.METAL, P.falu); g.ball(0, -0.02, 0.01, 0.014, 0.014, 0.014, 5, 3); g.pop(); }
  g.pop();
}
export function pump(g, x, y, z) {
  g.push().move(x, y, z); g.mat(L.STONE, P.stone); g.cyl(0, 0, 0, 2.0, 1.95, 0.2, 8); g.cyl(0, 0.2, 0, 1.55, 1.5, 0.18, 8); g.mat(L.STONE, shade(P.stone, 1.1)); g.bbox(0, 1.1, 0, 0.62, 1.6, 0.62, 0.05); g.bbox(0, 1.95, 0, 0.86, 0.14, 0.86, 0.03); g.push().move(0, 2.02, 0); g.loft([[0, 0.44], [0.35, 0.34], [0.62, 0.05]], 4); g.pop();
  g.mat(L.STONE, P.stone); for (const s of [-1, 1]) g.box(0, 0.62, s * 0.98 + 0.0, 0.0001, 0.0001, 0.0001); g.push().move(0, 0.36, 0.78); g.bbox(0, 0.22, 0, 1.15, 0.44, 0.62, 0.04); g.mat(L.GLASS, [10, 12, 12]); g.pop(); g.mat(L.METAL, P.iron); g.tube([[0, 1.25, 0.3], [0, 1.28, 0.52], [0, 1.12, 0.6]], 0.05, 6); g.beam([0.34, 1.5, 0], [0.62, 1.7, 0.1], 0.05); g.beam([0.62, 1.7, 0.1], [0.8, 0.95, 0.28], 0.04);
  g.mat(L.METAL, P.brass); g.ball(0, 2.75, 0, 0.13, 0.13, 0.13, 8, 6); g.pop();
}
export function stocks(g, x, y, z, ry) { g.push().move(x, y, z).rotY(ry); g.mat(L.PLANK, P.driftwood); g.bbox(0, 0.12, 0, 2.2, 0.24, 1.4, 0.02); g.mat(L.WOOD, P.tar2); for (const s of [-1, 1]) g.bbox(s * 0.72, 0.95, 0, 0.16, 1.5, 0.16, 0.015); g.mat(L.PLANK, P.oak); g.bbox(0, 1.22, 0, 1.5, 0.22, 0.1, 0.012); g.bbox(0, 1.46, 0, 1.5, 0.22, 0.1, 0.012); g.mat(L.WOOD, [16, 14, 14]); for (const [xx, rr] of [[0, 0.1], [-0.4, 0.05], [0.4, 0.05]]) g.ball(xx, 1.34, 0, rr, rr, 0.056, 10, 6); g.pop(); }
export function netRack(g, x, y, z, ry, w = 4, col = [98, 72, 52]) {
  g.push().move(x, y, z).rotY(ry); g.mat(L.WOOD, P.driftwood); for (const s of [-1, 0, 1]) { g.beam([s * w / 2, 0, 0.5], [s * w / 2, 2.1, 0], 0.08); g.beam([s * w / 2, 0, -0.5], [s * w / 2, 2.1, 0], 0.08); } g.box(0, 2.08, 0, w + 0.4, 0.09, 0.09);
  g.mat(L.NET, col); g.sheet((u, v) => { const b = 0.16 * Math.sin(u * 14) + 0.1 * Math.sin(u * 31 + 2); return [w * (u - 0.5), 0.35 + 0.22 * Math.sin(u * 9) * (1 - v) + (1.75 - 0.2 * Math.sin(u * 9) * (1 - v)) * v - 0.12 * Math.abs(Math.sin(u * 9.4)) * v, 0.08 + (0.5 + b) * (1 - v)]; }, 26, 7, w, 1.9, true); g.mat(L.WOOD, P.mustard); for (let i = 0; i < 9; i++) g.ball(w * (i / 8 - 0.5), 2.02, 0.09, 0.07, 0.09, 0.07, 6, 5); g.pop();
}
export function fishRack(g, x, y, z, ry, w = 5) { // drying cod, the smell of the place
  const r = rng((x * 13 + z * 7) | 0); g.push().move(x, y, z).rotY(ry); g.mat(L.WOOD, P.driftwood); for (const s of [-1, 0, 1]) { g.beam([s * w / 2, -0.4, 1.1], [s * w / 2, 2.9, -0.15], 0.1); g.beam([s * w / 2, -0.4, -1.1], [s * w / 2, 2.9, 0.15], 0.1); } for (const [yy, zz] of [[2.62, 0], [1.75, 0.45], [1.75, -0.45], [1.0, 0.75], [1.0, -0.75]]) { g.mat(L.WOOD, P.driftwood); g.box(0, yy, zz, w + 0.5, 0.07, 0.07); g.mat(L.PLASTER, [176, 156, 118]); for (let i = 0; i < w * 5; i++) { if (r() < 0.12) continue; g.push().move(-w / 2 + (i + 0.5) / 5, yy - 0.04, zz).rotY(r() - 0.5); g.loft([[-0.5 - 0.1 * r(), 0.012, 0.012], [-0.42, 0.05, 0.025], [-0.15, 0.055, 0.03], [0, 0.012, 0.012]], 5); g.pop(); } } g.pop();
}
export function rowboat(g, x, y, z, ry, col, o = {}) {
  g.push().move(x, y, z).rotY(ry); if (o.over) g.rotZ(Math.PI).move(0, -0.72, 0); hull(g, 3.9, 0.74, 0.62, col, P.oak, { low: 1, tr: 0.8 }); g.mat(L.PLANK, P.driftwood); if (!o.over) { for (const zz of [-1.0, 0.1, 1.05]) g.box(0, 0.36, zz, 1.15 - Math.max(0, zz) * 0.35, 0.05, 0.26); g.mat(L.WOOD, P.driftwood); g.beam([0.3, 0.45, -1.4], [0.42, 0.52, 1.5], 0.05); g.beam([-0.3, 0.45, -1.4], [-0.36, 0.52, 1.5], 0.05); coil(g, 0, 0.12, -1.35, 0.6); } g.pop();
}
// clinker hull, stern at -z, bow at +z, waterline at y = 0
function hull(g, len, beam, dep, col, inner, o = {}) {
  const n = 18, m = 7, T = o.tr ?? 0.72, prof = (t) => (t < 0.35 ? mix(T, 1, Math.sin(t / 0.35 * Math.PI / 2)) : Math.pow(Math.max(0, 1 - ((t - 0.35) / 0.65) ** 2.3), 0.72)), sheer = (t) => dep * (0.92 + 0.95 * Math.max(0, t - 0.38) ** 1.8 * 2 + 0.3 * Math.max(0, 0.25 - t)), keel = (t) => -(o.low ? 0.12 : 0.85) * dep * (t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 2 * 1.7 : 1);
  const pt = (s, ins) => (u, v) => { const t = u, b = Math.max(0.0, beam * prof(t) - ins), y0 = keel(t) + ins, y1 = sheer(t), y = mix(y0, y1, v), w = b * Math.pow(Math.sin(Math.min(1, v * 0.88 + 0.06) * Math.PI / 2), 0.62) * (1 + 0.1 * v), rake = t > 0.8 ? (t - 0.8) * 5 * 0.09 * len * v : 0; return [s * w, y, -len / 2 + len * t + rake]; };
  for (const s of [1, -1]) {
    const f = pt(s, 0), h = pt(s, 0.06), wr = s > 0 ? (q) => (u, v) => q(1 - u, v) : (q) => q;
    g.mat(L.CLAP, col); const bands = o.band ? [[0, 0.44, P.tar], [0.44, 0.86, col], [0.86, 1, o.band]] : [[0, 1, col]];
    for (const [a, b, c] of bands) { g.mat(L.CLAP, c, 0.35); g.sheet((u, v) => wr(f)(u, a + (b - a) * v), n, Math.max(1, Math.round(m * (b - a))), len, dep * 1.9 * (b - a)); }
    g.mat(L.PLANK, shade(inner, 0.8)); g.sheet((u, v) => (s > 0 ? h(u, v) : h(1 - u, v)), n, 4, len, dep * 1.4);
    g.mat(L.WOOD, o.rail ?? P.oak); const p = []; for (let i = 0; i <= n; i++) p.push(f(i / n, 1.0)); g.tube(p, o.low ? 0.045 : 0.075, 5);
  }
  // transom
  g.mat(L.CLAP, o.band ?? col); const A = pt(1, 0), k = 6; for (let i = 0; i < k; i++) { const a = A(0, i / k), b = A(0, (i + 1) / k); g.quad([-a[0], a[1], a[2]].map((v, j) => (j === 0 ? -a[0] : v)), [-b[0], b[1], b[2]], [b[0], b[1], b[2]], [a[0], a[1], a[2]]); g.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]], [-a[0], a[1], a[2]]); }
  return { prof, sheer, pt };
}
// decked sailing smack. Built at the origin; the caller floats it.
export function smack(g, o) {
  const r = rng(o.seed), l = o.len, bm = l * 0.155, dp = l * 0.115; const H = hull(g, l, bm, dp, o.col, P.deck, { band: o.band, rail: P.white });
  const deckY = dp * 0.62; g.mat(L.PLANK, P.deck); g.push().rotY(0); for (let i = 0; i < 16; i++) { const t0 = i / 16 * 0.93, t1 = (i + 1) / 16 * 0.93, b0 = bm * H.prof(t0) * 0.97, b1 = bm * H.prof(t1) * 0.97, z0 = -l / 2 + l * t0, z1 = -l / 2 + l * t1; g.quad([-b0, deckY, z0], [-b1, deckY, z1], [b1, deckY, z1], [b0, deckY, z0]); } g.pop();
  const mast = (z, h, rad, boom, gaffUp, col) => {
    g.mat(L.WOOD, P.oak); g.cyl(0, 0, z, rad, rad * 0.5, h, 9); g.mat(L.METAL, P.brass); g.ball(0, h, z, rad * 0.8, rad * 0.8, rad * 0.8, 6, 5); g.mat(L.WOOD, P.white); g.cyl(0, h * 0.86, z, rad * 0.62, rad * 0.56, h * 0.08, 8, false);
    const by = deckY + 1.35, bl = boom; g.mat(L.WOOD, P.oak); g.tube([[0, by, z - 0.15], [0, by + 0.12, z - bl]], rad * 0.55, 7); const gy = gaffUp ? h * 0.62 : by + 0.6; g.tube([[0, gy, z - 0.15], [0, gy + (gaffUp ? bl * 0.55 : 0.1), z - bl * 0.86]], rad * 0.45, 6);
    g.mat(L.CLOTH, col); g.colFn = null;
    if (gaffUp) g.sheet((u, v) => { const z0 = z - 0.2 - (bl - 0.3) * u, z1 = z - 0.2 - bl * 0.8 * u, y0 = by + 0.1 + 0.12 * u, y1 = gy + bl * 0.53 * u; return [(0.42 * Math.sin(u * 2.8) * Math.sin(v * Math.PI) + 0.05 * Math.sin(u * 17 + v * 5)), mix(y0, y1, v), mix(z0, z1, v)]; }, 14, 10, bl, h * 0.5, true);
    else { g.push().move(0, by + 0.24, z - bl * 0.5).rotX(Math.PI / 2 - 0.03); const R = []; for (let i = 0; i <= 14; i++) { const t = i / 14; R.push([-bl * 0.47 + bl * 0.94 * t, 0.17 + 0.1 * Math.sin(t * Math.PI) + 0.04 * Math.sin(t * 31), 0.25 + 0.12 * Math.sin(t * Math.PI) + 0.05 * Math.sin(t * 26 + 1)]); } g.loft(R, 9, { cap0: true, cap1: true, fn: (a, v) => 1 + 0.07 * Math.sin(a * 4 + v * 40) }); g.pop(); g.mat(L.CLOTH, P.rope); for (let i = 1; i < 7; i++) { const q = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * 6.283; q.push([Math.sin(a) * 0.3, by + 0.24 + Math.cos(a) * 0.42, z - bl * i / 7]); } g.tube(q, 0.022, 4); } }
    // standing rigging
    g.mat(L.CLOTH, [58, 50, 44]); for (const s of [-1, 1]) for (const dz of [-0.55, 0, 0.55]) { const t = (z + dz + l / 2) / l; g.rope([0, h * 0.86, z], [s * bm * H.prof(t), dp * 0.95, z + dz], 0, 0.022, 1, 3); } for (const s of [-1, 1]) for (let k = 1; k < 7; k++) { const f = k / 9, t = (z + l / 2) / l, x = s * bm * H.prof(t) * (1 - f), y = mix(dp, h * 0.86, f); g.tube([[x, y, z - 0.55 * (1 - f)], [x, y, z + 0.55 * (1 - f)]], 0.014, 3); }
    g.rope([0, h * 0.93, z], [0, by + 0.15, z - bl], 0.0, 0.018, 1, 3);
  };
  mast(l * 0.1, l * 0.92, 0.13, l * 0.42, o.sail, o.sailCol); if (o.ketch) mast(-l * 0.33, l * 0.62, 0.095, l * 0.24, false, o.sailCol);
  g.mat(L.CLOTH, [58, 50, 44]); g.rope([0, l * 0.88, l * 0.1], [0, dp * 1.5, l * 0.66], 0, 0.022, 1, 3); if (o.ketch) g.rope([0, l * 0.88, l * 0.1], [0, l * 0.58, -l * 0.33], 0.1, 0.018, 6, 3);
  g.mat(L.WOOD, P.oak); g.tube([[0, dp * 1.25, l * 0.4], [0, dp * 1.62, l * 0.68]], 0.085, 7);
  // furled jib on the bowsprit, deckhouse, hatch, gear
  g.mat(L.CLOTH, o.sailCol); g.tube([[0, dp * 1.5, l * 0.47], [0.02, dp * 1.75, l * 0.55], [0, dp * 1.72, l * 0.64]], (t) => 0.06 + 0.1 * Math.sin(t * Math.PI), 7);
  g.mat(L.BOARD, P.white); g.bbox(0, deckY + 0.55, -l * 0.17, bm * 0.95, 1.1, l * 0.15, 0.03); g.mat(L.PLANK, o.band ?? P.falu); g.bbox(0, deckY + 1.14, -l * 0.17, bm * 1.1, 0.1, l * 0.18, 0.03); g.extra = 0.9; g.seed = 11; g.mat(L.GLASS, [255, 176, 92]); for (const s of [-1, 1]) { const x = s * (bm * 0.475 + 0.012); if (s > 0) g.card([x, deckY + 0.5, -l * 0.13], [x, deckY + 0.5, -l * 0.2], [x, deckY + 0.88, -l * 0.2], [x, deckY + 0.88, -l * 0.13]); else g.card([x, deckY + 0.5, -l * 0.2], [x, deckY + 0.5, -l * 0.13], [x, deckY + 0.88, -l * 0.13], [x, deckY + 0.88, -l * 0.2]); } g.extra = 0;
  g.mat(L.PLANK, P.oak); g.bbox(0, deckY + 0.16, l * 0.24, bm * 0.8, 0.32, l * 0.1, 0.02); barrel(g, bm * 0.55, deckY, -l * 0.02, 0.85); barrel(g, bm * 0.45, deckY, -l * 0.33, 0.8, { fill: [L.FISH, [150, 160, 168], 3] }); crate(g, -bm * 0.5, deckY, l * 0.02, 0.7, 0.4, 0.5, 0.3); coil(g, -bm * 0.35, deckY, l * 0.33, 0.9); coil(g, bm * 0.4, deckY, l * 0.31, 0.7);
  g.mat(L.NET, [92, 66, 46]); g.sheet((u, v) => { const a = u * 6.283, q = 0.62 * v; return [-bm * 0.42 + Math.sin(a) * q, deckY + 0.34 * (1 - v * v) + 0.05 * Math.sin(a * 5) * v, -l * 0.31 + Math.cos(a) * q]; }, 14, 4, 2, 1);
  lantern(g, 0, deckY + 2.2, -l * 0.29, 1.0, 0); W.boatLights?.push([0, deckY + 2.2, -l * 0.29]);
  g.mat(L.CLOTH, P.rope); for (const [t, s] of [[0.25, 1], [0.5, 1], [0.72, 1], [0.25, -1], [0.5, -1], [0.72, -1]]) { const q = H.pt(s, 0)(t, 0.6); g.ball(q[0] + s * 0.12, q[1], q[2], 0.15, 0.26, 0.15, 8, 6); }
  return { deckY, bm, dp };
}
export function stoneWall(g, pts, y, h = 0.85) { g.mat(L.STONE, P.stone); for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.1)); for (let k = 0; k < n; k++) { const x0 = mix(ax, bx, k / n), z0 = mix(az, bz, k / n), x1 = mix(ax, bx, (k + 1) / n), z1 = mix(az, bz, (k + 1) / n), ya = y(x0, z0), yb = y(x1, z1); g.seed = (k * 37 + i * 11) & 255; g.beam([x0, ya + h * 0.25, z0], [x1, yb + h * 0.25, z1], 0.46, h * 1.5); g.mat(L.STONE, shade(P.stone, 1.1)); g.beam([x0, ya + h * 1.02, z0], [x1, yb + h * 1.02, z1], 0.54, 0.14); g.mat(L.STONE, P.stone); } } }
export function sheep(g, x, y, z, ry, s = 1, dark = false) { g.push().move(x, y, z).rotY(ry).scale(s); g.mat(L.THATCH, dark ? [72, 60, 54] : [214, 206, 188]); g.ball(0, 0.62, 0, 0.27, 0.28, 0.46, 9, 7, (t, v) => 1 + 0.09 * Math.sin(t * 7 + v * 17)); g.mat(L.PLASTER, [40, 36, 36]); g.push().move(0, 0.74, 0.52).rotX(0.5); g.ball(0, 0, 0, 0.1, 0.12, 0.18, 7, 6); g.box(-0.13, 0.05, -0.08, 0.13, 0.03, 0.06); g.box(0.13, 0.05, -0.08, 0.13, 0.03, 0.06); g.pop(); for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(a * 0.13, 0, b * 0.26, 0.035, 0.045, 0.45, 5); g.pop(); }
export function gull(g, x, y, z, ry) { g.push().move(x, y, z).rotY(ry); g.mat(L.PLASTER, [236, 238, 236]); g.ball(0, 0.2, 0, 0.085, 0.09, 0.19, 7, 6); g.ball(0, 0.33, 0.14, 0.055, 0.06, 0.065, 6, 5); g.mat(L.PLASTER, [128, 138, 146]); g.ball(0, 0.235, -0.05, 0.09, 0.07, 0.2, 7, 5); g.mat(L.PLASTER, [226, 160, 40]); g.beam([0, 0.32, 0.19], [0, 0.3, 0.28], 0.022); for (const s of [-1, 1]) g.box(s * 0.035, 0.06, 0.01, 0.014, 0.13, 0.014); g.mat(L.PLASTER, [30, 32, 36]); g.beam([0, 0.23, -0.18], [0, 0.22, -0.32], 0.05, 0.03); g.pop(); }
export function woodpile(g, x, y, z, ry, w = 2) { const r = rng((x * 31 + z) | 0); g.push().move(x, y, z).rotY(ry); for (let j = 0; j < 6; j++) for (let i = 0; i < w * 5 - (j % 2); i++) { const q = 0.085 + 0.02 * r(); g.push().move(-w / 2 + 0.1 + i * 0.2 + (j % 2) * 0.1, 0.1 + j * 0.165, 0).rotX(Math.PI / 2); g.mat(L.WOOD, shade(P.driftwood, 0.7 + 0.4 * r())); g.cyl(0, -0.25, 0, q, q, 0.5, 7, false); g.mat(L.WOOD, [202, 162, 108]); g.cyl(0, 0.24, 0, q * 0.95, q * 0.95, 0.012, 7); g.pop(); } g.mat(L.SLATE, P.slateDark); g.push().move(0, 1.14, 0).rotX(0.12); g.box(0, 0, 0, w + 0.3, 0.05, 0.8); g.pop(); g.pop(); }
export { hull };
