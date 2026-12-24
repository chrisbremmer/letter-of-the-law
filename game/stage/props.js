// Everything a pair of hands can hold, and the pool that hands it round. Made by cast.js, filled into the same vertex buffer as the people.
// Each thing sits on one bone of its own, which hangs from whoever has it: from a hand, from the body when it takes both arms, or from the
// head. A pool can run out. Then the ones nearest to the camera are served first and the rest go without.
import { L, rng, vary } from './builder.js';
import { ratShape, gooseShape } from './beasts.js';
import { at3, round } from './people.js';

/** snapshot.people.prop is an index into this list. 0 is empty hands. Never reorder: only add at the end. */
export const PROPS = ['none', 'rat', 'loaf', 'basket', 'mug', 'lantern', 'sack', 'net', 'purse', 'crate', 'barrel', 'bundle', 'log',
  'cloth', 'bucket',
  'cage', 'pram', 'barrow', 'scroll', 'broom', 'hoe', 'brush', 'signboard', 'stool', 'bowl', 'goose', 'nightcap',
  'staff', 'book', 'hammer', 'rod'];
/** The same list and three things nobody asks for by name: the pot that goes with a brush, a seat, and the red bow of the found out. */
export const KINDS = [...PROPS, 'pot', 'seat', 'bow'], KIND = Object.fromEntries(KINDS.map((k, i) => [k, i]));

// ---- shapes. fine: seen from near by. A thing for a hand has the hand at its origin, one for the body the hips
const wheel = (b, x, y, z, R, fine) => b.at(x, y, z, 0, 0, Math.PI / 2, 1,
  () => { b.iron(); b.lathe([[R - 0.015, -0.012], [R, -0.012], [R, 0.012], [R - 0.015, 0.012], [R - 0.015, -0.012]], 18); b.brass();
  for (let i = 0; i < (fine ? 4 : 2); i++) { const a = i * Math.PI / (fine ? 4 : 2);
    b.beam([Math.cos(a) * R * 0.92, 0, Math.sin(a) * R * 0.92], [-Math.cos(a) * R * 0.92, 0, -Math.sin(a) * R * 0.92], 0.014, 0.012,
    { b: 0 }); } });
const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n * Math.PI * 2));
const handle = (b, w, y, h) => b.tube(Array.from({ length: 9 },
  (_, i) => [0, y - h + Math.sin(i / 8 * Math.PI) * h, Math.cos(i / 8 * Math.PI) * w]), 0.012, 5);
/** An empty pram: hood, basket, four wheels. sets.js puts animals in one. */
export function pramShape(b, fine) {
  b.mt(0x2b4a7a, L.PAINT, 0.35, 0, 0.1); b.at(0, 0.24, 0,
    () => b.lathe([[0, 0], [0.16, 0.0], [0.25, 0.1], [0.27, 0.24], [0.25, 0.24], [0.2, 0.12], [0, 0.1]], 18, { sq: 1.35 })); b.brass();
    b.at(0, 0.47, 0, () => b.tube(ring(20, (a) => [Math.cos(a) * 0.27, 0, Math.sin(a) * 0.36]), 0.014, 5));
  b.mt(0x24406c, L.FELT, 0.8, 0, 0); b.at(0, 0.46, 0.12,
    () => b.grid((u, v) => { const a = -1.57 + u * 3.14, t = v * 1.5;
    return [Math.sin(a) * 0.28, Math.cos(a) * 0.32 * Math.cos(t * 0.35), 0.26 * Math.cos(t) - 0.02]; }, 14, 6, { double: true }));
  b.walnut(); for (const e of [-1, 1]) b.beam([e * 0.2, 0.44, -0.3], [e * 0.16, 0.66, -0.5], 0.026, 0.026, { b: 0 });
    b.beam([-0.19, 0.66, -0.5], [0.19, 0.66, -0.5], 0.034, 0.034, { b: 0 });
  for (const e of [-1, 1]) for (const z of [-0.2, 0.22]) wheel(b, e * 0.24, 0.13, z, 0.13, fine); b.linen(0xf6efe0);
    b.at(0, 0.36, -0.03, () => b.ball(0.23, 12, 5, { sy: 0.4, sq: 1.3 }));
}
/** A wire box on a wooden floor. door: false leaves the front open. */
export function cageShape(b, fine, w = 0.5, h = 0.34, d = 0.34) {
  b.raw(0xa8804f); b.box(w, 0.04, d, { b: 0.01 }); b.at(0, h, 0, () => b.box(w + 0.02, 0.04, d + 0.02, { b: 0.01 })); b.iron(0x5a564e);
    const n = fine ? 7 : 4, x = (i) => -w / 2 + 0.02 + i * (w - 0.04) / (n - 1);
  for (let i = 0; i < n; i++) b.beam([x(i), 0.03, -d / 2 + 0.01], [x(i), h + 0.01, -d / 2 + 0.01], 0.013, 0.013, { b: 0 });
    for (const e of [-1, 1]) for (let i = 0; i < 3;
    i++) b.beam([e * (w / 2 - 0.01), 0.03, -d / 4 + i * d / 4], [e * (w / 2 - 0.01), h + 0.01, -d / 4 + i * d / 4], 0.013, 0.013,
    { b: 0 });
  b.linen(0xd9b45a); b.at(0, 0.035, 0, () => b.ball(w * 0.4, 9, 4, { sy: 0.18, sq: 0.62 })); b.brass();
    b.at(0, h + 0.03, 0, () => handleRing(b));
}
const handleRing = (b) => b.tube(ring(8, (a) => [Math.cos(a) * 0.05, 0.03 + Math.sin(a) * 0.05, 0]), 0.009, 4);
const bars = (b, fine, w = 0.5, h = 0.34) => { b.iron(0x5a564e); const n = fine ? 7 : 4;
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.02 + i * (w - 0.04) / (n - 1);
  b.beam([x, 0.03, 0], [x, h + 0.01, 0], 0.013, 0.013, { b: 0 }); } };
const stool = (b) => { b.walnut(0x6d4526); b.at(0, 0.31, 0, () => b.cyl(0.18, 0.055, 14));
  for (let k = 0; k < 3; k++) { const c = Math.cos(k * 2.1 + 0.5), s = Math.sin(k * 2.1 + 0.5);
  b.beam([c * 0.08, 0.32, s * 0.08], [c * 0.15, 0, s * 0.15], 0.034, 0.034, { b: 0 }); } };

// where: R or L hand, B body, H head, F the feet. n: how many there are. hang: 1 stays upright whatever the arm does
// kg: how heavy, 1 is a full crate. swing: how fast it swings from the hand, if not 7.5. stick: walked with, so it does not swing
// arms(o): how it is held; not asked of poses that move both arms themselves. alt: a second look, see cage
const BOTH = (o, bend = -0.85) => { at3(o.aL, -0.62, 0, 0.06); at3(o.eL, bend, 0, -0.12); at3(o.aR, -0.62, 0, -0.06);
  at3(o.eR, bend, 0, 0.12); o.b[0] = -0.09; };
const right = (ax, az, ex, ez) => (o) => { at3(o.aR, ax, 0, az); at3(o.eR, ex, 0, ez); };
const SHOULDER = (o) => { at3(o.aR, -0.5, 0, -0.1); at3(o.eR, -1.9, 0, 0.2); o.b[0] = 0.14; o.h[0] += 0.05; };
export const DEFS = {
  rat: { n: 48, where: 'L', hang: 1, arms: (o) => { at3(o.aL, -1.15, 0, 0.35); at3(o.eL, -0.7, 0, 0); },
    make: (b) => b.at(0, -0.36, 0, 0, Math.PI / 2, 0, 1.4, () => ratShape(b, 0.72)) },
  loaf: { n: 40, where: 'R', arms: right(-0.2, 0, -1.4, 0.5),
    make: (b) => { b.mt(0xcf9450, L.GOUGE, 0.7, 0, 0);
    for (const e of [-0.04, 0.04]) b.at(e, 0, 0.04, 0.1 + e, 1.1, 0, 1,
    () => b.lathe([[0, -0.2], [0.04, -0.17], [0.052, 0], [0.04, 0.2], [0, 0.23]], 9)); } },
  basket: { n: 40, where: 'R', hang: 1, arms: right(-0.25, -0.2, -0.95, 0),
    make: (b, fine, r) => { b.linen(0xb98a4a); b.at(0, -0.27, 0,
    () => { b.lathe([[0, 0], [0.11, 0], [0.155, 0.13], [0.145, 0.135], [0.1, 0.03]], 14); handle(b, 0.14, 0.26, 0.14);
    for (let i = 0; i < 6; i++) { b.mt(vary(r.pick([0xc23a28, 0xe08a28, 0xe0b84a, 0x86a35a]), r, 0.1), L.SKIN, 0.3, 0, 0);
      b.at(Math.cos(i) * 0.07, 0.12 + (i % 2) * 0.02, Math.sin(i) * 0.07, () => b.ball(0.046, 7, 5)); } }); } },
  mug: { n: 32, where: 'R', hang: 0.8, arms: right(-0.45, -0.12, -1.25, 0),
    make: (b) => { b.brass(0xb98a4a, 0.35); b.at(0, -0.07, 0.05,
    () => { b.cyl(0.062, 0.13, 12); b.tube([[0.055, 0.1, 0], [0.105, 0.085, 0], [0.105, 0.04, 0], [0.055, 0.025, 0]], 0.012, 5);
    b.felt(0xfaf4e4); b.at(0, 0.125, 0, () => b.ball(0.06, 8, 5, { sy: 0.5 })); }); } },
  lantern: { n: 24, where: 'R', hang: 1, swing: 8, arms: right(-0.7, -0.1, -0.75, 0),
    make: (b) => { b.iron(); handleTop(b); b.at(0, -0.29, 0,
    () => { b.lathe([[0.075, 0], [0.075, 0.025], [0, 0.025]], 8);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, c = Math.cos(a) * 0.066, s = Math.sin(a) * 0.066;
    b.beam([c, 0.02, s], [c, 0.19, s], 0.01, 0.01, { b: 0 }); } b.at(0, 0.18, 0, () => b.lathe([[0.082, 0], [0.03, 0.05], [0, 0.07]], 8));
    b.site = -1; b.mt([1, 0.6, 0.25], L.LAMP, 0.2, 0, 0); b.newGrain();
    b.lathe([[0, 0.025], [0.045, 0.03], [0.056, 0.09], [0.042, 0.17], [0, 0.175]], 8); }); } },
  sack: { n: 16, where: 'B', kg: 1, arms: SHOULDER, make: (b, fine, r) => {
    b.linen(vary(0xc4a878, r, 0.1)); b.at(-0.06, 0.12, -0.25, 0, -0.35, 0.25, 1,
    () => b.lathe([[0, 0], [0.17, 0.03], [0.22, 0.16], [0.16, 0.34], [0.06, 0.42], [0.09, 0.48], [0, 0.46]], 12, { flute: 0.05, fn: 4 }));
    } },
  net: { n: 12, where: 'R', hang: 1, arms: right(-0.55, -0.3, -0.7, 0),
    make: (b, fine) => { b.linen(0x9a8a5e); b.at(0, -0.34, 0,
    () => b.lathe([[0, 0], [0.13, 0.02], [0.16, 0.1], [0.09, 0.22], [0.03, 0.33], [0.05, 0.39], [0, 0.38]], 14, { flute: 0.12, fn: 7 }));
    b.mt(0xc23a28, L.SKIN, 0.5, 0, 0); for (let i = 0; i < (fine ? 6 : 3);
    i++) b.at(Math.cos(i * 2.3) * 0.15, -0.27 + (i % 3) * 0.05, Math.sin(i * 2.3) * 0.15, () => b.ball(0.034, 7, 5)); } },
  purse: { n: 12, where: 'R', hang: 1, arms: right(-0.5, -0.15, -1.1, 0),
    make: (b) => { b.felt(0x8c2f22); b.at(0, -0.17, 0,
    () => b.lathe([[0, 0], [0.075, 0.015], [0.09, 0.07], [0.035, 0.13], [0.055, 0.17], [0, 0.16]], 11, { flute: 0.06, fn: 5 }));
    b.brass(); b.at(0, -0.045, 0, () => b.lathe([[0.034, 0], [0.044, 0.01], [0.034, 0.02]], 10)); } },
  crate: { n: 16, where: 'B', kg: 1, arms: BOTH, make: (b) => b.at(0, 0.02, 0.36,
    () => { b.raw(0xbb8c55); b.box(0.42, 0.24, 0.28, { b: 0.012 }); b.walnut(0x8a6238);
    for (const z of [-0.142, 0.142]) for (const y of [0.02, 0.16]) b.at(0, y, z, () => b.box(0.44, 0.05, 0.014, { b: 0 }));
    b.linen(0xd8c69a); b.at(0, 0.236, 0, () => b.box(0.05, 0.014, 0.3, { b: 0 })); }) },
  barrel: { n: 12, where: 'B', kg: 1.3, arms: BOTH, make: (b) => b.at(0, 0.2, 0.36, 0, 0, Math.PI / 2, 1,
    () => { b.walnut(0x8a5a32); b.at(0, -0.21, 0, () => {
    b.lathe([[0, 0], [0.12, 0], [0.155, 0.21], [0.12, 0.42], [0, 0.42]], 14); b.iron(0x55524e);
    for (const y of [0.06, 0.33]) b.at(0, y, 0, () => b.lathe([[0.13, 0], [0.142, 0.005], [0.145, 0.03], [0.13, 0.035]], 14)); }); }) },
  bundle: { n: 16, where: 'B', kg: 0.3, arms: BOTH, make: (b, fine, r) => {
    b.felt(vary(r.pick([0x7a63b0, 0x1f7f86, 0xc23a2c, 0xe0a326]), r, 0.1));
    b.at(0, 0.02, 0.34, () => { b.lathe([[0, 0], [0.16, 0.02], [0.2, 0.12], [0.13, 0.23], [0.035, 0.27], [0, 0.27]], 14,
    { flute: 0.05, fn: 5 }); for (const e of [-1, 1]) b.at(e * 0.055, 0.29, 0, 0, 0, e * -0.7, 1,
    () => b.ball(0.055, 8, 5, { sy: 1.4, sq: 0.6 })); }); } },
  log: { n: 12, where: 'B', kg: 0.9, arms: SHOULDER, make: (b, fine, r) => {
    b.walnut(vary(0x8a6238, r, 0.15), 0.6); b.at(-0.21, 0.44, 0.12, 0.05, Math.PI / 2, 0, 1,
    () => { b.at(0, -0.45, 0, () => b.cyl(0.085, 0.9, 11)); b.raw(0xd9b480);
    for (const y of [-0.462, 0.45]) b.at(0, y, 0, () => b.cyl(0.07, 0.012, 11, { b: 0 })); }); } },
  cloth: { n: 10, where: 'B', kg: 0.4, arms: BOTH, make: (b, fine, r) => {
    const c = r.pick([0x1f7f86, 0xc23a2c, 0xe0a326, 0x7a63b0]);
    b.at(0, 0.2, 0.34, 0, 0, Math.PI / 2, 1, () => {
    b.linen(c); b.at(0, -0.28, 0, () => b.lathe([[0, 0], [0.085, 0], [0.09, 0.01], [0.09, 0.55], [0.085, 0.56], [0, 0.56]], 14,
    { flute: 0.03, fn: 2 })); b.raw(); b.at(0, -0.32, 0, () => b.cyl(0.025, 0.64, 7, { b: 0 })); }); b.linen(c);
    b.at(0, 0.08, 0.425, () => b.box(0.54, 0.13, 0.016, { b: 0 })); } },
  bucket: { n: 12, where: 'R', hang: 1, kg: 0.8, swing: 7, arms: right(-0.15, -0.28, -0.5, 0),
    make: (b) => { b.walnut(0x9a6a3a); b.at(0, -0.31, 0,
    () => { b.lathe([[0, 0.01], [0.095, 0], [0.13, 0.19], [0.118, 0.19], [0.1, 0.13], [0, 0.13]], 14); b.iron(0x55524e);
    for (const [y, R] of [[0.03, 0.104], [0.145, 0.125]]) b.at(0, y, 0,
    () => b.lathe([[R, 0], [R + 0.006, 0.004], [R + 0.008, 0.024], [R + 0.003, 0.028]], 14)); handle(b, 0.12, 0.31, 0.13); }); } },
  cage: { n: 12, where: 'B', kg: 0.5, arms: BOTH, make: (b, fine) => b.at(0, -0.02, 0.36, () => cageShape(b, fine)),
    // door shut, door up
    alt: [(b, fine) => b.at(0, -0.02, 0.52, () => bars(b, fine)),
      (b, fine) => b.at(0, 0.34, 0.53, 0, -1.75, 0, 1, () => bars(b, fine))] },
  pram: { n: 8, where: 'B', arms: (o) => { BOTH(o, -0.75); o.b[0] = 0.03; },
    make: (b, fine) => b.at(0, -0.36, 0.72, () => pramShape(b, fine)) },
  barrow: { n: 8, where: 'B', arms: (o) => { at3(o.aL, -0.3, 0, 0.12); at3(o.eL, -0.55, 0, 0); at3(o.aR, -0.3, 0, -0.12);
    at3(o.eR, -0.55, 0, 0); o.b[0] = 0.14; }, make: (b, fine) => b.at(0, -0.36, 0, () => {
    b.paint(0x426a50, 0.6); b.at(0, 0.24, 0.8, 0, -0.1, 0, 1,
      () => { b.box(0.5, 0.05, 0.66, { b: 0.012 }); for (const e of [-1, 1]) b.at(e * 0.25, 0, 0, 0, 0, -e * 0.18, 1,
      () => b.box(0.035, 0.24, 0.68, { b: 0.01 })); b.at(0, 0, 0.33, 0, 0.2, 0, 1, () => b.box(0.5, 0.26, 0.035, { b: 0.01 })); });
    b.walnut(); for (const e of [-1, 1]) { b.beam([e * 0.2, 0.24, 1.2], [e * 0.24, 0.42, 0.2], 0.04, 0.04, { b: 0.006 });
      b.beam([e * 0.22, 0.3, 0.55], [e * 0.24, 0, 0.5], 0.04, 0.04, { b: 0 }); } wheel(b, 0, 0.17, 1.27, 0.17, fine); }) },
  scroll: { n: 8, where: 'R', arms: right(-0.35, 0, -1.35, 0.3),
    make: (b) => { b.linen(0xf5ead0); b.at(0, 0, 0.03, 0, 1.2, 0.2, 1,
    () => b.lathe([[0, -0.17], [0.034, -0.17], [0.036, 0.17], [0, 0.17]], 10)); b.felt(0x9c2a1d);
    b.at(0, 0, 0.03, 0, 1.2, 0.2, 1, () => b.lathe([[0.036, -0.025], [0.042, -0.02], [0.042, 0.02], [0.036, 0.025]], 10)); } },
  broom: { n: 8, where: 'R', arms: right(-0.5, -0.22, -0.75, 0),
    make: (b) => { b.walnut(0x9a6a3a); b.beam([0, 0.5, 0.0], [0, -0.42, 0.1], 0.03, 0.03); b.linen(0xd2a850);
    b.at(0, -0.64, 0.12, () => b.lathe([[0.12, 0], [0.06, 0.18], [0.026, 0.26], [0, 0.26]], 12, { sq: 0.5, flute: 0.08, fn: 6 })); } },
  hoe: { n: 8, where: 'R', hang: 0.9, stick: 1, arms: right(-0.5, -0.22, -0.75, 0),
    make: (b) => { b.walnut(0x9a6a3a); b.beam([0, 0.55, 0.0], [0, -0.48, 0.05], 0.03, 0.03); b.iron();
    b.at(0, -0.5, 0.1, 0, 0.5, 0, 1, () => b.box(0.2, 0.03, 0.13, { b: 0.006, c: 1 })); } },
  brush: { n: 4, where: 'R', with: 'pot', arms: right(-0.5, -0.2, -0.9, 0),
    make: (b) => { b.walnut(0x9a6a3a); b.beam([0, 0.08, 0], [0, -0.17, 0.02], 0.024, 0.024); b.iron();
    b.at(0, -0.22, 0.024, () => b.box(0.09, 0.06, 0.035, { b: 0.006 })); b.felt(0x9c2a1d);
    b.at(0, -0.31, 0.03, () => b.box(0.085, 0.1, 0.03, { b: 0.01 })); } },
  pot: { n: 4, where: 'L', hang: 1, arms: (o) => { at3(o.aL, -0.35, 0, 0.22); at3(o.eL, -0.95, 0, 0); },
    make: (b) => { b.iron(0x55524e); b.at(0, -0.24, 0,
    () => { b.lathe([[0, 0], [0.085, 0], [0.09, 0.14], [0.08, 0.14], [0.078, 0.11], [0, 0.11]], 12); handle(b, 0.085, 0.24, 0.11);
    b.mt(0x9c2a1d, L.SKIN, 0.25, 0, 0); b.at(0, 0.112, 0, () => b.cyl(0.076, 0.006, 12, { b: 0 })); }); } },
  signboard: { n: 4, where: 'B', kg: 0.8, arms: BOTH, make: (b) => b.at(0, 0.02, 0.36, 0, -0.16, 0, 1,
    () => { b.walnut(0x3b2c26); b.box(1.0, 0.36, 0.05, { b: 0.015 }); b.paint(0xe8dabb, 0.4);
    b.at(0, 0.035, 0.028, () => b.box(0.9, 0.29, 0.012, { b: 0.004 })); b.iron();
    for (const e of [-1, 1]) b.at(e * 0.36, 0.36, 0, () => handleRing(b)); }) },
  stool: { n: 12, where: 'B', arms: BOTH, make: (b) => b.at(0, 0.0, 0.36, () => stool(b)) },
  seat: { n: 6, where: 'F', make: (b) => stool(b) },
  bowl: { n: 12, where: 'B', sits: 1, arms: (o) => {
    at3(o.aL, -0.6, 0, 0.02); at3(o.eL, -1.1, 0, -0.35); at3(o.aR, -0.6, 0, -0.02); at3(o.eR, -1.1, 0, 0.35); },
    make: (b) => b.at(0, 0.2, 0.31, () => { b.raw(0xb98a55);
    b.lathe([[0, 0], [0.045, 0.005], [0.105, 0.06], [0.112, 0.085], [0.1, 0.085], [0.085, 0.06], [0, 0.055]], 14);
    b.mt(0xc9a35a, L.SKIN, 0.4, 0, 0); b.at(0, 0.058, 0, () => b.cyl(0.088, 0.008, 12, { b: 0 })); }) },
  // under the left arm, looking back
  goose: { n: 12, where: 'B', arms: (o) => { at3(o.aL, -0.12, 0, 0.62); at3(o.eL, -1.25, 0, -0.75); }, wide: 0.27,
    make: (b) => b.at(0, 0.04, 0.02, 0, 0, -0.12, 0.92, () => gooseShape(b, true)) },
  nightcap: { n: 16, where: 'H', make: (b, fine, r) => {
    const c = r.pick([0xc23a2c, 0x7fb0d2, 0xf0e5cc, 0x7a63b0]); b.felt(c);
    b.at(0, 0.23, -0.015, 0, -0.22, 0, 1, () => { b.lathe([[0.214, 0], [0.25, 0.03], [0.24, 0.12], [0.165, 0.23], [0.1, 0.3]], 22,
    { flute: 0.02, fn: 9 }); b.tube([[0, 0.27, 0], [0.02, 0.36, -0.03], [0.1, 0.38, -0.08], [0.2, 0.28, -0.12], [0.25, 0.13, -0.13]],
    (t) => 0.105 * (1 - t * 0.72), 9); b.linen(0xf6efe0);
    b.lathe([[0.216, -0.022], [0.256, -0.01], [0.26, 0.03], [0.244, 0.04]], 24, { flute: 0.03, fn: 11 });
    b.at(0.255, 0.1, -0.13, () => b.ball(0.05, 9, 6, { flute: 0.1, fn: 5 })); }); } },
  staff: { n: 20, where: 'R', hang: 0.92, stick: 1, arms: right(-0.5, -0.22, -0.75, 0),
    make: (b) => { b.walnut(0x5a3826, 0.3); b.beam([0, 0.3, 0.02], [0, -0.5, 0.03], 0.036, 0.036); b.brass();
    b.at(0, 0.32, 0.02, () => b.ball(0.055, 10, 8)); } },
  book: { n: 8, where: 'R', arms: right(-0.2, 0, -1.45, 0.5),
    make: (b) => { b.paint(0x8c2f22, 0.3); b.at(0.03, -0.1, 0.05, 0.3,
    () => { b.box(0.07, 0.28, 0.21, { b: 0.01 }); b.linen(0xf6efe0); b.at(0, 0.012, 0.01, () => b.box(0.05, 0.255, 0.206, { b: 0 })); });
    } },
  hammer: { n: 12, where: 'R', arms: right(-0.4, -0.15, -0.9, 0),
    make: (b) => { b.walnut(0x9a6a3a); b.beam([0, -0.05, 0.02], [0, 0.26, 0.06], 0.026, 0.026); b.iron();
    b.at(0, 0.27, 0.06, () => b.box(0.07, 0.07, 0.16, { b: 0.012, c: 1 })); } },
  rod: { n: 12, where: 'R', arms: right(-0.6, 0, -0.75, 0.1),
    make: (b) => { b.walnut(0x9a6a3a); b.tube([[0, -0.1, -0.1], [0, 0.35, 0.6], [0, 0.62, 1.35]], (t) => 0.017 * (1 - t * 0.6), 5);
    b.linen(0xe8e0cc); b.rope([0, 0.62, 1.35], [0, -1.4, 1.5], 0, 0.005, 2); } },
  bow: { n: 6, where: 'B', make: (b) => b.at(0.1, 0.27, 0.2, 0.35, -0.1, 0, 1,
    () => { b.felt(0xc22318); for (const e of [-1, 1]) {
    b.at(e * 0.045, 0, 0, 0, 0, e * 0.35, 1, () => b.ball(0.04, 8, 5, { sq: 0.55, sy: 0.75 }));
    b.at(e * 0.025, -0.075, 0, 0, 0, e * 0.25, 1, () => b.box(0.03, 0.12, 0.012, { b: 0, c: 1 })); }
    b.at(0, 0, 0.015, () => b.ball(0.022, 7, 5)); }) },
};
const handleTop = (b) => b.tube(ring(8, (a) => [Math.cos(a) * 0.045, -0.05 + Math.sin(a) * 0.05, 0]), 0.009, 4);

/** Which bone of a person a thing hangs from, and where on it. */
const PLACE = { R: ['eR', -0.235, 0.02], L: ['eL', -0.235, 0.02], B: ['body', 0, 0], H: ['head', 0, 0], F: ['root', 0, 0] };
/** Moves a bone to another parent without the events of Object3D.add(). */
export function hang(o, parent) { const l = o.parent?.children, i = l ? l.indexOf(o) : -1;
  if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } parent.children.push(o); o.parent = parent; }

/**
 * people: the list of makePerson(), by id, with gaps while the town is being built.
 * Three places on a person: 0 what is in the hands, 1 the second thing or the seat, 2 the nightcap or the bow.
 */
export function createPool(b, rig, people, items, levels) {
  const all = [], byKind = KINDS.map(() => []), todo = [], N = 227, SLOTS = 3, has = new Int16Array(N * SLOTS).fill(-1),
    want = new Uint8Array(N * SLOTS), short = new Uint8Array(KINDS.length); let tick = 0;
  // some of everything first
  for (let round = 0; round < 48; round++) for (const k of KINDS) if (DEFS[k] && round < DEFS[k].n) todo.push(k);
  const carve = (kind) => {
    const d = DEFS[kind], o = rig.add(), n = byKind[KIND[kind]].length, keep = b.r, seed = KIND[kind] * 101 + n;
    const cut = (f, fine) => { const a = b.ni; b.r = rng(seed); round(b, () => f(b, fine, rng(seed + 7))); return [a, b.ni - a]; };
      b.bone = o.idx; o.sleep = true;
    const alt = [], lods = levels.map((q, i) => { b.q = q; const main = cut(d.make, !i), more = (d.alt ?? []).map((f) => cut(f, !i));
      alt.push(more); return more.length ? [...main, ...more[0]] : main; });
    b.q = 1; b.bone = 0; b.r = keep; const it = { root: o, lods, hidden: true, changed: false, kind: KIND[kind], def: d, alt, look: 0,
      who: -1, slot: 0, n }; byKind[it.kind].push(all.length); all.push(it); items.push(it);
  };
  const free = (id) => { const it = all[id]; if (it.who < 0) return; has[it.who * SLOTS + it.slot] = -1; it.who = -1; it.hidden = true;
    it.changed = true; it.root.sleep = true; };
  const give = (id, who, slot) => {
    const it = all[id], p = people[who], [bone, y, z] = PLACE[it.def.where], o = it.root; free(id); it.who = who; it.slot = slot;
      has[who * SLOTS + slot] = id; hang(o, p[bone]);
    o.position.set(it.def.wide ? it.def.wide * p.s.stout : 0, y, z); o.rotation.set(0, 0, 0); o.sleep = false; it.hidden = false;
      it.changed = true; };
  const spare = (kind) => { for (const id of byKind[kind]) if (all[id].who < 0) return id; return -1; };
  const far = (who, cam) => { const a = people[who].root.position, c = cam.position, dx = a.x - c.x, dy = a.y - c.y, dz = a.z - c.z;
    return dx * dx + dy * dy + dz * dz; };
  return {
    all, get left() { return todo.length; }, build() { if (todo.length) carve(todo.shift()); return todo.length; },
    want(who, slot, kind) { want[who * SLOTS + slot] = kind; },
    held(who, slot) { const id = has[who * SLOTS + slot]; return id < 0 ? null : all[id]; },
    /** Hands things round. Called once a frame, after everybody has said what they want. */
    settle(cam) {
      short.fill(0); let any = false; tick++;
      for (let c = 0; c < has.length; c++) if (has[c] >= 0 && all[has[c]].kind !== want[c]) free(has[c]);
      for (let c = 0; c < has.length; c++) { if (!want[c] || has[c] >= 0) continue; const id = spare(want[c]);
        if (id >= 0) give(id, (c / SLOTS) | 0, c % SLOTS); else { short[want[c]] = 1; any = true; } }
      if (!any || tick % 12) return; // too few to go round: now and then the nearest without one takes it from the furthest with one
      for (let k = 1; k < short.length; k++) if (short[k] && byKind[k].length) {
        let near = -1, dn = Infinity, last = -1, dl = -1;
          for (let c = 0; c < has.length; c++) if (want[c] === k && has[c] < 0) {
          const d = far((c / SLOTS) | 0, cam); if (d < dn) { dn = d; near = c; } }
        for (const id of byKind[k]) { const d = far(all[id].who, cam); if (d > dl) { dl = d; last = id; } }
          if (near >= 0 && dl > dn * 1.2) give(last, (near / SLOTS) | 0, near % SLOTS); }
    },
    /** A cage with its door up, for instance. */
    look(it, k) { if (it.look === k || !it.alt[0]?.[k]) return; it.look = k;
      for (let i = 0; i < it.lods.length; i++) { const l = it.lods[i], a = it.alt[i][k]; l[2] = a[0]; l[3] = a[1]; } it.changed = true; },
  };
}
