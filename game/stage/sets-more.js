// The rest of the set pieces: the wood of the gags of wave 2 (CONTRACTS 11.3). Same interface as sets.js, which it wraps, so stage.js
// imports this file in its place: createSets() gives the pieces of both. show/gags.js reads THINGS, AT, along() and SIDE, so that people
// and wood agree on who stands where. What each row of snapshot.sets means is listed at the top of show/gags.js.
// Everything is seen from twenty steps away, on a telephone: pieces are big, few, and tell their joke by moving.
import { L, Builder, rng, vary } from './builder.js';
import { LOOKS } from './town.js';
import { makeKit } from './kit.js';
import { ground, swell } from './layout.js';
import { SITES } from '../data/sites.js';
import { catShape, coat, gooseShape, henShape, pigShape, ratShape } from './beasts.js';
import { round } from './people.js';
import { cageShape } from './props.js';
import * as first from './sets.js';

// numbers of GAG_IDS in show/gags.js
const BARROWS = 4, SIGN = 5, DAWN = 6, PROCESSION = 7, ROUND = 8, SWAP = 9, BACK = 10, DARK = 11, CHALK = 12, NAME = 13, POINT = 14,
  FACES = 15, INOUT = 16;
const TINY = 1e-4, TAU = Math.PI * 2;

/** What can be piled up, thrown or dressed up. A row of snapshot.sets names a thing by its place in this list. */
export const THINGS = ['loaf', 'mug', 'bucket', 'sack', 'fish', 'log', 'cloth', 'bundle', 'rat', 'cat', 'hen', 'pig', 'goose', 'cake'];
/** How high each stands, for the towers on the barrows. */
const TALL = [0.2, 0.27, 0.24, 0.32, 0.2, 0.19, 0.19, 0.27, 0.3, 0.42, 0.34, 0.42, 0.44, 0.24];
/** Which side of its door has room: towards the middle of the house. */
export const SIDE = SITES.map((s) => { if (!s.house) return 1;
  const d = (s.house.x - s.door.x) * Math.cos(s.door.yaw) - (s.house.z - s.door.z) * Math.sin(s.door.yaw); return d < -0.2 ? -1 : 1; });
/** Where the middle of each gag is, seen from the door: x along the wall on the side with room, z out into the street. */
export const AT = { signboard: [1.25, 0.72], round: [1.35, 0.8], swap: [1.35, 0.72], back: [1.05, 0.55], chalk: [0, 0.8], name: [1.0, 0.72],
  dawn: [1.45, 0.9], boot: [0, 0.3], side: SIDE };
/** Doors where roofs, sails or awnings hide the usual place from the camera: the middle of every gag goes here instead. */
const ROOM = { 7: [-1.1, 0.7], 8: [-1.2, 0.7], 10: [-2.5, 0.6], 11: [-1.25, 0.72], 16: [-0.1, 0.3], 24: [-1.1, 0.7], 26: [-1.1, 0.7],
  27: [-1.1, 0.7],
  30: [-1.9, 0.7], 35: [-1.75, 1.5], 42: [0, 0.6], 46: [0, 1.2], 49: [0, 2.4] };
/** Doors in walls that run away from the camera: their gags are played facing the audience, a step into the street. */
export const TURNED = { 16: { x: 24.5, z: 7.5, yaw: -0.25 } };
/** Doors nobody in the audience can see at all. There is no gag at these. */
export const BLIND = [15, 40, 47, 48];
/** The middle of a gag at a door. */
export const middle = (site, gag) => ROOM[site] ?? AT[gag];
/** Which way things fly out of a door: 1 to the side with room, -1 away from it, where that is hidden. */
export const flight = (site) => (ROOM[site]?.[0] < 0 ? -1 : 1) * SIDE[site];
/** A place beside a door, in the town. */
export function along(site, x, z, out = {}) {
  const d = TURNED[site] ?? SITES[site].door, c = Math.cos(d.yaw), s = Math.sin(d.yaw), u = x * SIDE[site];
  out.x = d.x + u * c + z * s; out.z = d.z - u * s + z * c; out.yaw = d.yaw; return out; }

// ---- where the windows are ---------------------------------------------------------------------------------------------------
/** Goes through the motions of building a house and keeps nothing but its panes, so the faces are where kit.js puts the windows. */
class Ghost extends Builder {
  constructor() { super(1, 8); this.panes = []; this.glass = false; }
  mt(c, layer = 0) { this.glass = layer === L.GLASS; return this; }
  vert(p) { if (this.glass) { this.panes.push(this.world(p[0], p[1], p[2])); } return 0; }
  tri() {} quad() { return this; } box() { return this; } beam() { return this; } lathe() { return this; } ball() { return this; }
  tube() { return this; } grid() { return this; } cut() { return this; } leaves() { return this; } shingles() { return this; }
  panel() { return this; } triFace() { return this; }
}
const known = new Map();
/** Windows that look at the street: { x, y, z, yaw, w, h }, from the middle of the sill, the lowest and widest apart first. */
export function windowsOf(site) {
  if (known.has(site)) return known.get(site);
  const s = SITES[site], out = [], h = s?.house; known.set(site, out); if (!h) return out;
  const b = new Ghost(); makeKit(b, { detail: 0 }).house(h.x, h.z, h.yaw, h.w, h.d, h.floors,
    { ...LOOKS[site], id: site, col: h.col, stack: h.stack });
  for (let i = 0; i + 3 < b.panes.length; i += 4) { const [p, q, , t] = b.panes.slice(i, i + 4), dx = q.x - p.x, dz = q.z - p.z,
    yaw = Math.atan2(-dz, dx); if (Math.cos(yaw - s.door.yaw) < 0.8 || t.y - p.y < 0.4) continue;
    out.push({ x: (p.x + q.x) / 2, y: p.y, z: (p.z + q.z) / 2, yaw, w: Math.hypot(dx, dz), h: t.y - p.y }); }
  return out;
}

// ---- shapes. The origin is where a piece touches the ground, +z is towards whoever looks -----------------------------------------
const gloss = (b, c, q = 0.35) => b.mt(c, L.SKIN, q, 0, 0);
const hoop = (b, R, r, seg = 14) => b.lathe([[R - r, 0], [R, -r], [R + r, 0], [R, r], [R - r, 0]], seg);
/** One of THINGS, a hand and a half wide: whoever places it says how big. */
function thing(b, what, r) {
  switch (what) {
    case 'loaf': b.mt(0xc98a42, L.GOUGE, 0.62, 0, 0); b.at(0, 0.1, 0, () => b.ball(0.2, 18, 10, { sy: 0.56, sq: 0.62 }));
      gloss(b, 0xf0d5a0, 0.8); for (const x of [-0.1, 0, 0.1]) b.at(x, 0.2 - Math.abs(x) * 0.17, 0, 0.45, 0, -x * 1.4, 1,
        () => b.box(0.032, 0.02, 0.17, { b: 0.008 })); break;
    case 'mug': b.walnut(0xb07a3e, 0.45); b.cyl(0.105, 0.22, 14); b.brass(0xe0ac48, 0.3); for (const y of [0.03, 0.17]) b.at(0, y, 0,
      () => b.lathe([[0.1, 0], [0.114, 0.004], [0.114, 0.024], [0.1, 0.028]], 14)); b.walnut(0x8a5a32); b.tube([[0.1, 0.18, 0],
      [0.18, 0.165, 0], [0.18, 0.07, 0], [0.1, 0.05, 0]], 0.02, 6); b.felt(0xfaf4e4); b.at(0, 0.225, 0, () => b.ball(0.108, 12, 6,
      { sy: 0.45, flute: 0.06, fn: 5 })); break;
    case 'bucket': b.walnut(0xa9713a); b.lathe([[0, 0], [0.1, 0], [0.14, 0.2], [0.127, 0.2], [0.108, 0.1], [0, 0.1]], 16); b.iron(0x6a665e);
      for (const [y, R] of [[0.03, 0.107], [0.15, 0.131]]) b.at(0, y, 0, () => b.lathe([[R, 0], [R + 0.009, 0.004], [R + 0.012, 0.028],
        [R + 0.004, 0.032]], 16)); b.tube([[-0.13, 0.19, 0], [-0.1, 0.27, 0.03], [0, 0.31, 0.05], [0.1, 0.27, 0.03], [0.13, 0.19, 0]],
        0.011, 5); break;
    case 'sack': b.linen(vary(0xc4a878, r, 0.1)); b.lathe([[0, 0], [0.15, 0.02], [0.18, 0.13], [0.13, 0.25], [0.05, 0.3], [0.08, 0.35],
      [0, 0.34]], 14, { flute: 0.05, fn: 4 }); b.felt(0x9c2a1d); b.at(0, 0.29, 0, () => hoop(b, 0.055, 0.014, 10)); break;
    case 'fish': gloss(b, 0x6f97a8, 0.22); b.at(0, 0.09, 0, () => { b.ball(0.2, 14, 9, { sy: 0.42, sq: 0.34 });
      b.paint(0x4d7385); b.at(-0.2, 0, 0, () => b.cut([[0.03, 0], [-0.1, 0.09], [-0.06, 0], [-0.1, -0.09]], 0.03, { b: 0.006 }));
      gloss(b, 0xffffff, 0.2); b.at(0.13, 0.02, 0.05, () => b.ball(0.026, 8, 6)); gloss(b, 0x14100e, 0.1); b.at(0.137, 0.022, 0.071,
        () => b.ball(0.013, 6, 4)); }); break;
    case 'log': b.walnut(vary(0x8a6238, r, 0.15), 0.6); b.at(0.3, 0.09, 0, 0, 0, Math.PI / 2, 1, () => { b.cyl(0.09, 0.6, 12);
      b.raw(0xe0bd86); for (const y of [-0.012, 0.6]) b.at(0, y, 0, () => b.cyl(0.074, 0.012, 12, { b: 0 })); }); break;
    case 'cloth': b.linen(r.pick([0x1f7f86, 0xc23a2c, 0xe0a326])); b.at(0.26, 0.09, 0, 0, 0, Math.PI / 2, 1, () => { b.cyl(0.09, 0.52, 14);
      b.raw(); b.at(0, -0.03, 0, () => b.cyl(0.025, 0.58, 8)); }); break;
    case 'bundle': b.felt(r.pick([0x7a63b0, 0x1f7f86, 0xc23a2c])); b.lathe([[0, 0], [0.16, 0.02], [0.2, 0.12], [0.13, 0.23], [0.035, 0.27],
      [0, 0.27]], 14, { flute: 0.05, fn: 5 }); for (const e of [-1, 1]) b.at(e * 0.055, 0.29, 0, 0, 0, e * -0.7, 1,
      () => b.ball(0.055, 8, 5, { sy: 1.4, sq: 0.6 })); break;
    case 'rat': cageShape(b, b.q > 0.5, 0.42, 0.26, 0.3); for (const e of [-1, 1]) b.at(e * 0.09, 0.05, 0.02, e * 0.7, () => ratShape(b));
      break;
    case 'cake': gloss(b, 0xf3a6b6); b.lathe([[0, 0], [0.19, 0], [0.2, 0.02], [0.2, 0.13], [0.17, 0.155], [0, 0.16]], 22, { sq: 0.8 });
      gloss(b, 0xfff6ea);
      b.at(0, 0.075, 0, () => b.lathe([[0.195, 0], [0.21, 0.012], [0.195, 0.03]], 22, { sq: 0.8, flute: 0.03, fn: 11 })); gloss(b,
        0xc8171a, 0.12); for (let i = 0; i < 5; i++)
        b.at(Math.cos(i * 1.257) * 0.11, 0.17, Math.sin(i * 1.257) * 0.085, () => b.ball(0.03, 8, 6)); break;
    case 'cat': b.at(0, 0, 0, 1.0, 0, 0, 0.9, () => catShape(b, coat(1, 1))); break;
    case 'hen': b.at(0, 0, 0, 1.0, () => henShape(b, coat(2, 0), true)); break;
    case 'pig': b.at(0, 0, 0, 1.2, () => pigShape(b, coat(3, 0))); break;
    default: b.at(0, 0, 0, 1.0, 0, 0, 0.8, () => gooseShape(b, true)); }
}
/** Hair, a face, a nightcap and the shoulders of a nightshirt. Bigger than life: it has to be read in a window. */
function sleeper(b, r, cap = true) {
  const skin = r.pick([0xf3c8a2, 0xe6b088, 0xcc8f63, 0xa06a48, 0x74492f]), c = r.pick([0xc23a2c, 0x7fb0d2, 0xe0a326, 0x7a63b0, 0x4d7f48]);
  b.linen(0xf6efe0); b.lathe([[0, 0], [0.17, 0], [0.185, 0.06], [0.12, 0.15], [0.07, 0.18], [0, 0.18]], 14, { sq: 0.75 });
  b.at(0, 0.33, 0.02, () => { gloss(b, skin, 0.4); b.ball(0.18, 16, 11, { sy: 1.05 }); b.at(0, -0.02, 0.18, () => b.ball(0.036, 9, 7));
    for (const e of [-1, 1]) { gloss(b, 0xffffff, 0.2); b.at(e * 0.066, 0.035, 0.145, () => b.ball(0.044, 9, 7, { sq: 0.7 }));
      gloss(b, 0x17110f, 0.1); b.at(e * 0.064, 0.035, 0.175, () => b.ball(0.02, 7, 5)); gloss(b, skin, 0.4);
      b.at(e * 0.18, 0, 0, () => b.ball(0.035, 7, 5)); }
    gloss(b, 0x6e2018, 0.4); b.at(0, -0.085, 0.152, () => b.ball(0.036, 9, 6, { sy: 0.8, sq: 0.5 }));
    if (!cap) return; b.felt(c); b.at(0, 0.075, 0, 0, -0.12, 0, 1, () => { b.lathe([[0.18, 0], [0.19, 0.03], [0.15, 0.12], [0.09, 0.2]],
      16);
      b.tube([[0, 0.16, 0], [0.03, 0.25, 0], [0.12, 0.26, 0], [0.22, 0.18, 0.02], [0.25, 0.06, 0.04]], (t) => 0.095 * (1 - t * 0.7), 8);
      b.linen(0xf6efe0); hoop(b, 0.185, 0.03, 18); b.at(0.255, 0.03, 0.045, () => b.ball(0.05, 9, 6)); }); });
}
const eyes = (b, w, s = 1) => { for (const e of [-1, 1]) { gloss(b, 0xffffff, 0.15); b.at(e * w, 0, 0, () => b.ball(0.075 * s, 12, 9));
  gloss(b, 0x14100e, 0.08); b.at(e * w * 0.9, 0, 0.055 * s, () => b.ball(0.036 * s, 9, 7)); } };
const PIECES = {
  thing: { n: [16, 10], as: THINGS.map((t) => (b, r) => thing(b, t, r)) },
  /** A drum with a striped skirt, as in a circus. */
  plinth: { n: [3, 2], as: [(b) => { b.walnut(0x7a5230); b.at(0, 0.5, 0, () => b.cyl(0.4, 0.07, 22)); for (let i = 0; i < 12; i++) {
    b.paint(i % 2 ? 0xc23a2c : 0xf0e6cf, 0.35); const a = (i + 0.5) * TAU / 12; b.at(Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34, a,
      () => b.box(0.185, 0.5, 0.04, { b: 0.012 })); } b.brass(); b.at(0, 0.49, 0, () => hoop(b, 0.395, 0.016, 22)); }] },
  /** What a loaf puts on to be a cake, and what anything else puts on not to be known. */
  dress: { n: [3, 2], as: [(b) => { b.mt(0xf3a6b6, L.SKIN, 0.35, 0, 0); b.at(0, 0.1, 0, () => b.lathe([[0.2, -0.03], [0.216, 0.0],
    [0.2, 0.07], [0.12, 0.125], [0, 0.14]], 28, { sq: 0.66, flute: 0.09, fn: 9 })); gloss(b, 0xfff6ea); for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9; b.at(Math.cos(a) * 0.17, 0.19, Math.sin(a) * 0.11, () => b.ball(0.028, 8, 6)); }
    for (const x of [-0.1, 0.1]) { b.paint(x < 0 ? 0x2f7f9a : 0xe0a326, 0.1); b.at(x, 0.21, 0, () => b.cyl(0.013, 0.13, 7)); b.site = -1;
      b.mt([1, 0.6, 0.25], L.LAMP, 0.2, 0, 0); b.at(x, 0.34, 0, () => b.lathe([[0, 0], [0.018, 0.02], [0, 0.065]], 8)); }
    gloss(b, 0xc8171a, 0.12); b.at(0, 0.27, 0.02, () => b.ball(0.05, 12, 9)); b.walnut(0x3d5a2a); b.tube([[0, 0.31, 0.02],
      [0.02, 0.36, 0.02], [0.05, 0.38, 0.02]], 0.006, 4); },
  (b) => { b.iron(0x17130f); for (const e of [-1, 1]) b.at(e * 0.085, 0.185, 0.15, 0, Math.PI / 2, 0, 1, () => hoop(b, 0.066, 0.013, 16));
    b.beam([-0.03, 0.19, 0.15], [0.03, 0.19, 0.15], 0.016, 0.016, { b: 0 }); b.at(0, 0.185, 0.135, () => eyes(b, 0.085, 0.62));
    gloss(b, 0xf0a58a, 0.35); b.at(0, 0.135, 0.18, () => b.ball(0.05, 11, 8, { sy: 1.2 })); b.felt(0x2a1b14); for (const e of [-1, 1])
      b.tube([[0, 0.085, 0.17], [e * 0.07, 0.07, 0.165], [e * 0.14, 0.09, 0.15], [e * 0.165, 0.125, 0.14]], (t) => 0.032 * (1.05 - t), 7);
    b.felt(0x1f1a1c); b.at(0, 0.26, 0.02, 0, 0, 0.12, 1, () => { b.lathe([[0.1, 0], [0.19, 0.0], [0.195, 0.018], [0.12, 0.022], [0.12,
      0.07],
      [0.09, 0.13], [0, 0.145]], 18); b.felt(0x9c2a1d); b.at(0, 0.035, 0, () => hoop(b, 0.12, 0.012, 16)); }); },
  (b) => { b.mt(0xc98a42, L.GOUGE, 0.62, 0, 0); b.at(0, 0.04, 0, () => b.ball(0.25, 18, 12, { sy: 0.85, sq: 0.8, from: 0.45, to: 1 }));
    gloss(b, 0xf0d5a0, 0.8); for (const x of [-0.12, 0, 0.12]) b.at(x, 0.238 - Math.abs(x) * 0.25, 0, 0.45, 0, -x * 1.5, 1, () =>
      b.box(0.036, 0.022, 0.2, { b: 0.008 })); }] },
  face: { n: [16, 9], as: [(b, r) => sleeper(b, r)] },
  /** A painted figure from a fair, with a hole for the head: a gentleman and a lady, both far too grand for the shop. */
  figure: { n: [2, 1], as: [0, 1].map((lady) => (b) => {
    const body = lady ? [[-0.62, 0.02], [0.62, 0.02], [0.5, 0.34], [0.2, 0.62], [0.34, 0.74], [0.38, 0.9], [0.3, 0.98]] : [[-0.32, 0.02],
      [0.32, 0.02], [0.36, 0.4], [0.3, 0.6], [0.42, 0.7], [0.44, 0.88], [0.32, 0.98]];
    const hole = Array.from({ length: 15 }, (_, i) => { const a = -Math.PI * 0.12 + i / 14 * Math.PI * 1.24; return [Math.cos(a) * 0.215,
      1.06 + Math.sin(a) * 0.235]; });
    // One outline round body and hat, split down the middle, so that the hole is a real hole
    const top = lady ? [[0.42, 1.16], [0.5, 1.4], [0.3, 1.62], [0, 1.68]] : [[0.4, 1.3], [0.44, 1.36], [0.24, 1.38], [0.27, 1.82], [0,
      1.84]];
    const half = [[0, 0.02], ...body.slice(1), [0.31, 1.06], ...top, [0, 1.295], [0.1, 1.265], [0.185, 1.18], [0.215, 1.06], [0.185, 0.94],
      [0.1, 0.855], [0, 0.825]];
    b.paint(lady ? 0xc7567a : 0x2b3f7a, 0.25); for (const e of [-1, 1]) b.cut(half.map(([x, y]) => [e * x, y]), 0.06, { b: 0.01 });
    const on = (c, pts, z = 0.042, d = 0.02) => { b.paint(c, 0.2); b.at(0, 0, z, () => b.cut(pts, d, { b: 0.005 })); }, both = (c, pts, z,
      d) => {
      on(c, pts, z, d); on(c, pts.map(([x, y]) => [-x, y]), z, d); };
    b.brass(0xe6b24c, 0.3); b.at(0, 1.06, 0.045, 0, Math.PI / 2, 0, 1, () => b.lathe([[0.215, 0], [0.225, -0.018], [0.255, -0.018],
      [0.262, 0], [0.215, 0]], 26, { sq: 1.09 }));
    if (lady) { both(0xf0e6cf, [[0, 0.06], [0.16, 0.06], [0.06, 0.6], [0, 0.62]]); on(0xe6b24c, [[-0.2, 0.6], [0.2, 0.6], [0.19, 0.68],
      [-0.19, 0.68]], 0.05); both(0xe07a98, [[0.3, 0.06], [0.44, 0.06], [0.18, 0.55], [0.12, 0.56]]); both(0xf6d6ba, [[0, 0.7], [0.14,
        0.72],
      [0.2, 0.8], [0, 0.82]]); both(0xf4c542, [[0.24, 1.36], [0.42, 1.36], [0.3, 1.52], [0.2, 1.5]]); on(0xf0e6cf, [[-0.3, 1.34], [0.3,
        1.34],
        [0.24, 1.41], [-0.24, 1.41]], 0.05); }
    else { both(0xf0e6cf, [[0, 0.62], [0.09, 0.66], [0.13, 0.82], [0, 0.8]]); on(0xc23a2c, [[-0.14, 0.44], [0.14, 0.44], [0.11, 0.64],
      [-0.11, 0.64]]); both(0x1b2546, [[0.02, 0.05], [0.28, 0.05], [0.27, 0.38], [0.02, 0.38]]); on(0xc23a2c, [[-0.25, 1.4], [0.25, 1.4],
        [0.25, 1.48], [-0.25, 1.48]]); both(0xe6b24c, [[0.3, 0.86], [0.43, 0.8], [0.4, 0.93], [0.31, 0.95]]);
      b.brass(); for (const y of [0.47, 0.54]) b.at(0, y, 0.06, () => b.ball(0.02, 7, 5)); }
    b.raw(0x8a6238); b.beam([0, 0.6, -0.05], [0, 0.0, -0.36], 0.05, 0.05, { b: 0.008 }); }) },
  /** Half a shop: a counter and a scalloped awning on two posts. */
  counter: { n: [2, 2], as: [0, 1].map((k) => (b) => { b.paint(k ? 0x2f6a70 : 0xb5492c, 0.35); b.box(0.92, 0.5, 0.42, { b: 0.02 });
    b.walnut(0x7a5230); b.at(0, 0.5, 0, () => b.box(1.02, 0.06, 0.52, { b: 0.015 })); b.raw(0xd8b98a);
    for (const e of [-1, 1]) b.at(e * 0.45, 0, -0.2, () => b.box(0.05, 1.62, 0.05, { b: 0.01, g: 1 })); for (let i = 0; i < 6; i++) {
      b.paint(i % 2 ? 0xf0e6cf : k ? 0x2f6a70 : 0xb5492c, 0.25); b.at((i - 2.5) * 0.17, 1.6, 0.02, 0, 0.5, 0, 1, () => { b.box(0.168, 0.03,
        0.62,
        { b: 0.006 }); b.at(0, -0.06, 0.3, () => b.cut([[-0.084, 0.07], [0.084, 0.07], [0.084, 0], [0.05, -0.06], [-0.05, -0.06], [-0.084,
          0]],
        0.03, { b: 0.006 })); }); } }) },
  chalk: { n: [1, 1], as: [(b, r) => { b.mt(0xfffdf5, L.GOUGE, 0.95, 0, 0); for (let i = 0; i < 7; i++) b.at((r() - 0.5) * 0.03, 0.055,
    -0.62 + i * 0.27, (r() - 0.5) * 0.08, () => b.box(0.15 + r() * 0.03, 0.02, 0.262, { b: 0.006 })); }] },
  barrel: { n: [2, 1], as: [(b) => { b.walnut(0x9a6434, 0.5); b.lathe([[0, 0], [0.3, 0], [0.34, 0.08], [0.395, 0.38], [0.34, 0.68], [0.31,
    0.76],
    [0.27, 0.76], [0.29, 0.66], [0, 0.6]], 22); b.iron(0x55524e); for (const [y, R] of [[0.1, 0.35], [0.24, 0.382], [0.5, 0.382], [0.64,
      0.352]])
    b.at(0, y, 0, () => b.lathe([[R - 0.012, 0], [R + 0.012, 0.004], [R + 0.012, 0.05], [R - 0.012, 0.054]], 22)); }] },
  /** The lid, and who is under it. */
  lid: { n: [2, 1], as: [(b) => { gloss(b, 0x3a2418, 0.7); b.at(0, -0.17, 0, () => b.ball(0.25, 16, 9, { sy: 0.95 }));
    b.at(0, -0.09, 0.2, () => eyes(b, 0.1, 1.15)); b.walnut(0xb07a3e, 0.5); b.at(0, 0.02, 0, () => { b.cyl(0.34, 0.06, 22);
      b.at(0, 0.055, 0, () => b.box(0.5, 0.035, 0.08, { b: 0.01 })); }); }] },
  /** An arm in a striped sleeve, straight up, with the hand open at the top. */
  arm: { n: [2, 1], as: [(b) => { for (let i = 0; i < 5; i++) { b.felt(i % 2 ? 0xf0e6cf : 0xc23a2c); b.at(0, i * 0.12, 0, () => b.cyl(0.07,
    0.122, 12,
    { b: 0.01 })); } gloss(b, 0xe6b088, 0.4); b.at(0, 0.66, 0, () => { b.ball(0.085, 12, 8, { sy: 0.8 }); for (let i = 0; i < 4;
      i++) b.at((i - 1.5) *
      0.045, 0.06, 0.03, 0, 0.3, 0, 1, () => b.ball(0.027, 7, 5, { sy: 2 })); }); }] },
  /** The whole front of a shop, a hand's breadth thick, off the ground so that the legs underneath are seen. */
  shopfront: { n: [1, 1], as: [(b) => { const Y = 0.44; b.paint(0xe8d3a0, 0.45); b.at(0, Y, 0, () => { b.cut([[-0.95, 0], [0.95, 0], [0.95,
    1.2],
    [0.62, 1.3], [0.55, 1.55], [0.28, 1.6], [0, 1.82], [-0.28, 1.6], [-0.55, 1.55], [-0.62, 1.3], [-0.95, 1.2]], 0.1, { b: 0.02 });
    b.walnut(0x57361f); for (const x of [-0.91, 0.02, 0.91]) b.at(x, 0, 0.06, () => b.box(0.08, 1.2, 0.05, { b: 0.012, g: 1 }));
    b.at(0, 1.18, 0.06, () => b.box(1.94, 0.09, 0.07, { b: 0.015 })); b.paint(0x2f6a70, 0.5); b.at(-0.46, 0.0, 0.06, () => { b.box(0.52,
      0.94,
      0.05, { b: 0.012, g: 1 }); for (const y of [0.1, 0.52]) b.at(0, y, 0.03, () => b.box(0.36, 0.32, 0.03, { b: 0.014 })); b.brass();
      b.at(0.2, 0.47, 0.05, () => b.ball(0.035, 9, 7)); }); b.paint(0xf0e6cf, 0.3); b.at(0.48, 0.28, 0.055, () => b.box(0.7, 0.56, 0.04,
      { b: 0.012 })); gloss(b, 0x263a44, 0.08); b.at(0.48, 0.32, 0.078, () => b.box(0.6, 0.48, 0.012, { b: 0 })); b.paint(0xf0e6cf, 0.3);
      b.at(0.48, 0.32, 0.088, () => b.box(0.03, 0.48, 0.014, { b: 0 })); for (let i = 0; i < 8; i++) { b.paint(i % 2 ? 0xf0e6cf : 0xc23a2c,
        0.25);
        b.at((i - 3.5) * 0.235, 1.0, 0.22, 0, 0.5, 0, 1, () => b.box(0.232, 0.03, 0.42, { b: 0.006 })); }
    b.brass(0xe0ac48, 0.3); b.at(0, 1.5, 0.06, () => b.ball(0.09, 12, 8, { sq: 0.4 })); }); }] },
  wall: { n: [2, 1], as: [(b, r) => { b.mt(0xb3664c, L.ASHLAR, 0.75, 0, 0.3); b.box(0.24, 0.92, 0.95, { b: 0.03, j: 0.012 }); b.mt(0xc9bca6,
    L.GOUGE, 0.7, 0, 0.3); b.at(0, 0.92, 0, () => b.box(0.36, 0.09, 1.04, { b: 0.03 })); for (let i = 0; i < 6; i++) {
      b.felt(vary(0x5d7c36, r,
      0.2)); b.at((i % 2 ? 1 : -1) * 0.13, 0.1 + r() * 0.6, -0.3 + i * 0.13, () => b.ball(0.08 + r() * 0.04, 7, 5)); } }] },
  /** A pair of scales as tall as a man: stand, beam, and a dish that hangs from each end. */
  stand: { n: [1, 1], as: [(b) => { b.walnut(0x5a3826); b.lathe([[0, 0], [0.34, 0], [0.34, 0.06], [0.16, 0.12], [0.06, 0.2], [0.05, 1.45],
    [0.09, 1.5], [0, 1.55]], 18); b.brass(); b.at(0, 1.56, 0, () => b.ball(0.08, 12, 9)); }] },
  beam: { n: [1, 1], as: [(b) => { b.brass(0xe0ac48, 0.26); b.beam([-0.82, 0, 0.09], [0.82, 0, 0.09], 0.06, 0.05, { b: 0.012 });
    b.at(0, 0, 0.09, () => b.ball(0.09, 12, 8, { sq: 0.6 })); }] },
  dish: { n: [2, 2], as: [(b) => { b.brass(0xe0ac48, 0.26); b.at(0, -0.72, 0, () => b.lathe([[0, 0], [0.24, 0.02], [0.33, 0.08], [0.31,
    0.08],
    [0.22, 0.045], [0, 0.03]], 22)); b.iron(0x55524e); for (let k = 0; k < 3; k++) b.beam([0, 0, 0], [Math.cos(k * 2.1 + 0.5) * 0.31, -0.64,
      Math.sin(k * 2.1 + 0.5) * 0.31], 0.012, 0.012, { b: 0 }); }] },
  /** A basket with a cloth over it: the log does not say what the other side paid with. */
  covered: { n: [1, 1], as: [(b) => { b.linen(0xb98a4a); b.lathe([[0, 0], [0.17, 0], [0.24, 0.18], [0.22, 0.19], [0, 0.15]], 18);
    b.tube([[-0.22, 0.16, 0],
    [-0.17, 0.36, 0], [0, 0.44, 0], [0.17, 0.36, 0], [0.22, 0.16, 0]], 0.02, 6); b.felt(0xc23a2c); b.at(0, 0.17, 0, () => b.ball(0.225, 16,
      6,
    { sy: 0.4, flute: 0.05, fn: 7 })); b.felt(0xf6efe0); for (let i = 0; i < 6; i++) b.at(Math.cos(i * 1.05) * 0.12, 0.235,
      Math.sin(i * 1.05) * 0.12,
      () => b.ball(0.03, 7, 4, { sy: 0.5 })); }] },
  /** A painted hand on a stick, the finger along +z. */
  finger: { n: [10, 6], as: [(b) => { b.walnut(0x7a4e2c); b.beam([0, 0.75, 0], [0, 1.6, 0], 0.045, 0.045, { b: 0.008 }); b.at(0, 1.68, 0,
    () => {
    b.paint(0xc23a2c, 0.2); b.at(0, -0.13, -0.32, () => b.box(0.11, 0.3, 0.16, { b: 0.02 })); b.paint(0xfbf3e2, 0.12);
    b.at(0, -0.14, -0.07, () => b.box(0.13, 0.31, 0.36, { b: 0.05 })); b.at(0, 0.09, 0.3, () => b.box(0.115, 0.115, 0.5, { b: 0.045 }));
    b.at(0, 0.17, -0.06, 0, -0.75, 0, 1, () => b.box(0.1, 0.24, 0.11, { b: 0.04 })); b.paint(0xd9c9ab, 0.1); for (const y of [-0.1, 0, ])
      for (const e of [-1, 1]) b.at(e * 0.066, y, 0.03, () => b.box(0.012, 0.018, 0.16, { b: 0 })); }); }] },
  /** A bed in the road, and somebody who sees no reason to leave it. */
  bed: { n: [1, 1], as: [(b, r) => { b.walnut(0x8a5a32); for (const [x, h] of [[-0.86, 0.95], [0.86, 0.6]]) { b.at(x, 0.12, 0, () =>
    b.box(0.08,
    h - 0.12, 0.86, { b: 0.02 })); for (const z of [-0.42, 0.42]) b.at(x, 0, z, () => { b.box(0.1, h + 0.06, 0.1, { b: 0.015, g: 1 });
      b.at(0,
      h + 0.1, 0, () => b.ball(0.07, 10, 7)); }); } b.at(0, 0.26, 0, () => b.box(1.7, 0.1, 0.8, { b: 0.02 })); b.linen(0xf6efe0);
    b.at(0, 0.35, 0, () => b.box(1.62, 0.16, 0.8, { b: 0.06 })); b.at(-0.62, 0.48, 0, 0, 0, 0.3, 1, () => b.box(0.3, 0.16, 0.66, {
      b: 0.07 }));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { b.felt([0xc23a2c, 0xe0a326, 0x2f7f9a, 0xf0e6cf,
      0x4d7f48][(i * 2 + j * 3) % 5]);
      b.at(-0.08 + i * 0.27, 0.49 + Math.sin(i + 0.6) * 0.03, (j - 1) * 0.3, () => b.box(0.275, 0.09, 0.305, { b: 0.035 })); }
    b.at(-0.36, 0.5, 0, 0.35, 0, 0, 1.25, () => sleeper(b, r)); }] },
  toast: { n: [1, 1], as: [(b) => { b.linen(0xf6efe0); b.beam([0, 0, 0], [0, 0.34, 0.05], 0.11, 0.11, { b: 0.04 }); gloss(b, 0xe6b088, 0.4);
    b.at(0, 0.4, 0.06, () => b.ball(0.075, 11, 8)); b.at(0.04, 0.4, 0.1, 0, 0, 0, 1.15, () => thing(b, 'mug')); }] },
  /** A bush that has taken to the water. */
  bush: { n: [2, 1], as: [(b, r) => { for (const [x, y, z, R] of [[-0.6, 0.5, 0, 0.5], [0.1, 0.72, 0, 0.62], [0.72, 0.46, 0, 0.44], [-0.2,
    0.42, 0.34,
    0.42], [0.42, 0.42, 0.32, 0.4], [-0.25, 1.05, -0.05, 0.4]]) { b.felt(vary(0x4c7033, r, 0.2)); b.at(x, y, z, () => { b.ball(R * 0.9, 12,
      8);
      b.leaves(b.q > 0.5 ? 60 : 26, R * 0.88, 0.2); }); } for (const [x, y, z, s] of [[0.2, 0.98, 0.56, 1.35], [-0.5, 0.62, 0.52,
        1.1]]) b.at(x, y,
      z, () => eyes(b, 0.11 * s, s)); gloss(b, 0xc8171a, 0.3); for (let i = 0; i < 6; i++) b.at(-0.8 + i * 0.32, 0.5 + (i % 3) * 0.26,
        0.46 - (i % 2) *
      0.1, () => b.ball(0.05, 7, 5)); }] },
  /** A lantern with its shutter almost closed, on a rod over the bow. */
  dim: { n: [2, 1], as: [(b) => { b.walnut(0x4e3a2c); b.beam([0.7, 0.5, 0.1], [1.45, 0.95, 0.1], 0.04, 0.04, { b: 0.006 }); b.at(1.42, 0.5,
    0.1, () => {
    b.iron(0x24221f); b.lathe([[0.12, 0], [0.12, 0.03], [0, 0.03]], 10); b.at(0, 0.28, 0, () => b.lathe([[0.13, 0], [0.05, 0.08], [0,
      0.12]], 10));
    b.beam([0, 0.38, 0], [0, 0.46, 0], 0.014, 0.014, { b: 0 }); b.site = -1; b.mt([1, 0.6, 0.25], L.LAMP, 0.2, 0, 0); b.at(0, 0.03, 0,
      () => b.lathe([[0.07, 0], [0.09, 0.12], [0.07, 0.25], [0, 0.25]], 10)); }); }] },
  /** Lies along +z and is stretched to length by its scale. */
  spring: { n: [1, 1], as: [(b) => { b.iron(0xb9b3a6); b.tube(Array.from({ length: 73 }, (_, i) => [Math.cos(i * 0.62) * 0.1,
    0.42 + Math.sin(i * 0.62) *
    0.1, i / 72]), 0.02, 5); }] },
  boot: { n: [1, 1], as: [(b) => { b.at(0, 0.42, 0, 0, -0.25, 0, 1, () => { gloss(b, 0x8c2f22, 0.25); b.at(0, -0.1, -0.02, () =>
    b.box(0.24, 0.62, 0.26,
    { b: 0.08 })); b.at(0, 0.1, 0.0, () => b.ball(0.01, 4, 3)); b.at(0, -0.24, 0.1, 0, -Math.PI / 2, 0, 1, () => b.at(0, 0, 0.16, () => 0));
    b.at(0, -0.2, 0.12, () => b.box(0.24, 0.2, 0.46, { b: 0.085 })); b.mt(0x2a1b14, L.WALNUT, 0.5, 0, 0); b.at(0, -0.25, 0.12, () =>
      b.box(0.27,
      0.06, 0.5, { b: 0.02 })); b.felt(0xf0e6cf); b.at(0, 0.5, -0.02, () => b.box(0.28, 0.1, 0.3, { b: 0.04 })); }); }] },
  /** A shepherd's crook, a pole of three steps along +z. */
  hook: { n: [1, 1], as: [(b) => { b.walnut(0xd2a04c, 0.4); b.tube([[0, 0.8, -1.4], [0, 0.8, 0.35], [0.04, 0.8, 0.52], [0.18, 0.8, 0.62],
    [0.32, 0.8,
    0.52], [0.34, 0.8, 0.34], [0.26, 0.8, 0.24]], 0.045, 8); }] },
};

export function createSets(b, rig, opt = {}) {
  const was = first.createSets(b, rig, opt), phone = opt.tier === 'phone', levels = phone ? [0.5, 0.28] : [0.85, 0.3], items = was.items,
    pool = {}, todo = [], rows = new Array(24).fill(null), at = {};
  for (const k in PIECES) pool[k] = [];
  for (let i = 0; i < 16; i++) for (const k in PIECES) if (i < PIECES[k].n[phone ? 1 : 0]) todo.push(k);
  function carve(what) {
    const n = pool[what].length, o = rig.add(), keep = b.r, all = PIECES[what].as; o.sleep = true; b.bone = o.idx;
    const more = levels.map((f) => { b.q = f; return all.map((shape, v) => { const a = b.ni, seed = n * 17 + v * 5 + what.length * 131;
      b.r = rng(seed); round(b, () => shape(b, rng(seed + 5))); return [a, b.ni - a]; }); });
    b.q = 1; b.r = keep; b.bone = 0; const item = { root: o, lods: more.map((l) => [...l[0]]), hidden: true, changed: false };
    pool[what].push({ what, n, o, item, more, look: 0, key: '', used: false, k: 0, knock: 0 }); items.push(item);
  }
  let clock = 0, step = 0;
  /** The piece that did this a moment ago, else a free one. look: which of its shapes. */
  function take(what, key, look = 0) {
    let free = null; for (const q of pool[what]) { if (q.key === key && !q.used) { free = q; break; } if (q.key === '' && !free) free = q; }
    if (!free) return null; if (free.key !== key) { free.key = key; free.k = 0; free.knock = 1; } free.used = true;
    if (free.look !== look) { free.look = look; free.item.lods.forEach((l, i) => { [l[0], l[1]] = free.more[i][look] ?? [0, 0]; });
      free.item.changed = true; }
    return free; }
  /** Sets a piece down. drop: it falls the last hand's breadth, lands with a knock and stands. */
  function put(q, x, y, z, yaw, size = 1, drop = true) {
    q.k = Math.min(1, q.k + step * 4); const u = 1 - q.k; if (q.k >= 1) q.knock = Math.max(0, q.knock - step * 2.4);
    const n = drop && q.k >= 1 ? q.knock * q.knock * Math.sin((1 - q.knock) * 24) * 0.09 : 0; q.o.position.set(x,
      y + (drop ? u * u * 0.7 : 0), z);
    q.o.rotation.set(n * 0.5, yaw, n); q.o.scale.setScalar(Math.max(TINY, size * Math.min(1, 0.4 + q.k))); return q; }
  /** The same beside a door. up: above the street. */
  const by = (q, site, x, z, up, turn, size, drop) => { along(site, x, z, at); const d = SITES[site].door;
    return put(q, at.x, ground(d.x, d.z) - 0.05 + up, at.z, at.yaw + turn, size, drop); };
  const ease = (a, z, x) => { const t = Math.max(0, Math.min(1, (x - a) / (z - a))); return t * t * (3 - 2 * t); }, S = Math.sin;

  // ---- one for each gag. i: the row, a: the site, v: b of the row, k: 0 to 1
  const show = {
    /** A tower on the barrow of whoever pushes one, taller than he is and never still. */
    [BARROWS](i, a, v, k, snap) {
      const who = v & 255, what = v >> 8, p = snap.people; if (p.marks[who] & 1) return; const yaw = p.yaw[who], s = S(yaw),
        c = Math.cos(yaw),
        y0 = ground(p.x[who] + s * 0.8, p.z[who] + c * 0.8), go = Math.min(1, p.speed[who] / 1.2), big = 1.75; let y = 0.27;
      for (let j = 0; j < 4; j++) { const q = take('thing', `${who} ${j}`, what); if (!q) return;
        const m = 0.022 * j * (j + 1) * (0.45 + go * 0.55),
        w = S(clock * 3.1 - j * 0.5 + who) * m, l = S(clock * 2.3 - j * 0.4 + who * 2) * m * 0.5;
        put(q, p.x[who] + s * (0.8 + l) + c * w, y0 + y, p.z[who] + c * (0.8 + l) - s * w, yaw + (j * 2.4 + who) % 0.9 - 0.4, big, false);
        q.o.rotation.z = -w * 1.4; y += TALL[what] * big * 0.9; rows[i] ??= q; } },
    /** The thing itself on a drum. Down comes the costume, and it is something else. */
    [SIGN](i, a, v, k) {
      const [x, z] = middle(a, 'signboard'), what = v & 31, look = v >> 5, big = 2.5, base = take('plinth', `s${a}`), it = take('thing',
        `s${a}`, what),
        on = take('dress', `s${a}`, look); if (!base || !it) return; rows[i] = by(base, a, x, z, 0, 0, 1.0);
      const down = ease(0.14, 0.2, k) ** 2 * (1 - ease(0.93, 0.99, k)), hit = k > 0.2 &&
        k < 0.34 ? S((k - 0.2) / 0.14 * 9) * (0.34 - k) * 1.6 : 0;
      by(it, a, x, z, 0.56, S(clock * 0.7) * 0.12, big); it.o.scale.y *= 1 - hit; it.o.scale.x *= 1 + hit * 0.5;
      if (on) { const h = look === 1 ? TALL[what] * 0.5 - 0.09 : 0; by(on, a, x, z + (look === 1 ? 0.02 : 0),
        0.56 + h * big * (1 - hit) + (1 - down) * 2.6,
        S(clock * 0.7) * 0.12, big * (look === 1 ? 1.05 : 1), false); on.o.rotation.z = (1 - down) * S(clock * 5) * 0.25;
          if (down < 0.02) on.o.scale.setScalar(TINY); } },
    /** Out of every window at once, and all of them look the same way. */
    [FACES](i, a, n, k) {
      const l = windowsOf(a); if (!l.length) return; for (let j = 0; j < n; j++) { const w = l[j % l.length], two = l.length < n,
        q = take('face', `${a} ${j}`);
        if (!q) return; const t = clock * 0.42 - j * 0.03, f = t - Math.floor(t), side = Math.floor(t) % 2 ? 1 : -1,
          turn = side * (2 * ease(0, 0.16, f) - 1) *
          0.85, duck = (Math.floor(clock * 0.31 + j * 0.37) % 7 === j % 7 ? ease(0, 0.12, (clock * 0.31 + j * 0.37) % 1) * (1 - ease(0.35,
            0.5, (clock * 0.31 +
          j * 0.37) % 1)) : 0), out = ease(j * 0.07, j * 0.07 + 0.25, k * (1 + n * 0.07)) * (1 - duck), s = S(w.yaw), c = Math.cos(w.yaw),
          x = two ? (Math.floor(j / l.length) % 2 ? 0.16 : -0.16) : 0;
        put(q, w.x + s * (0.17 * out - 0.2) + c * x, w.y - 0.02 - (1 - out) * 0.45, w.z + c * (0.17 * out - 0.2) - s * x, w.yaw + turn,
          two ? 0.95 : 1.12, false);
        q.o.rotation.x = 0.16 * out; q.o.rotation.z = S(clock * 1.7 + j) * 0.05; if (out < 0.03) q.o.scale.setScalar(TINY); rows[i] ??= q;
          } },
    [NAME](i, a, v, k) { const [x, z] = middle(a, 'name'), q = take('figure', `n${a}`, v & 1); if (!q) return; rows[i] = by(q, a, x, z,
      SITES[a].door.z < -6 ? 0.17 : 0, 0, 1);
      if (q.k >= 1) q.o.rotation.z += k < 0.62 ? S(clock * 2.6) * 0.025 : 0; },
    /** One door, a line, and a shop on either side of it. */
    [CHALK](i, a, v) { const [x, z] = middle(a, 'chalk'), l = take('chalk', `c${a}`); if (!l) return; by(l, a, x, z, 0, 0, 1);
      for (const e of [0, 1]) {
      const q = take('counter', `c${a} ${e}`, e), t = take('thing', `c${a} ${e}`, v), X = (e ? 1 : -1) * 0.98; if (q) by(q, a, X, z + 0.05,
        0, 0, 1);
      if (t) by(t, a, X + 0.18, z + 0.08, 0.57, 0.3, 1.25); rows[i] ??= q; } },
    /** Closed: a barrel. Then two eyes, left, right, an arm with the goods, and closed again. */
    [BACK](i, a, v, k) {
      const [x, z] = middle(a, 'back'), base = take('barrel', `b${a}`), lid = take('lid', `b${a}`), arm = take('arm', `b${a}`),
        it = take('thing', `b${a}`, v);
      if (!base) return; rows[i] = by(base, a, x, z, 0, 0, 1); const up = ease(0.08, 0.14, k) * (1 - ease(0.86, 0.89, k)),
        look = ease(0.17, 0.2, k) - 2 *
        ease(0.27, 0.31, k) + ease(0.38, 0.41, k), out = ease(0.42, 0.5, k) * (1 - ease(0.8, 0.85, k)),
          shut = k > 0.89 ? S((k - 0.89) * 90) * (1 - k) : 0;
      base.o.rotation.z += shut * 0.5; if (lid) { by(lid, a, x - out * 0.02, z, 0.74 + up * 0.25,
        look * 0.9 * SIDE[a] + out * 0.6 * SIDE[a], 1, false); lid.o.rotation.z =
        -SIDE[a] * out * 0.18; }
      if (arm) { by(arm, a, x + 0.12, z + 0.05, 0.3 + out * 0.32, 0, 1, false); arm.o.rotation.z = -SIDE[a] * (0.12 + out * 0.5);
        if (out < 0.02) arm.o.scale.setScalar(TINY); }
      if (it) { const u = 0.12 + out * 0.5; by(it, a, x + 0.12 + S(u) * 0.8, z + 0.05, 0.3 + out * 0.32 + Math.cos(u) * 0.8, 0.3, 1.5,
        false);
        if (out < 0.02 || k > 0.68) it.o.scale.setScalar(TINY); } },
    /** Carried by the two behind it, who are seen up to the knee. */
    [PROCESSION](i, a, v, k, snap) { const p = snap.people, who = v & 255; if (p.marks[who] & 1) return; const q = take('shopfront', 'p');
      if (!q) return; let n = p.yaw[who] - Math.PI / 2;
      n = Math.atan2(S(n), Math.cos(n)); if (Math.abs(n) > Math.PI / 2) n -= Math.sign(n) * Math.PI; n = Math.max(-0.75, Math.min(0.75,
        n)); q.turn = q.k ? q.turn + (n - q.turn) *
        Math.min(1, step * 3) : n; const go = Math.min(1, p.speed[who]), t = clock * 7.5; put(q,
          p.x[who] + S(p.yaw[who]) * 0.4 + S(q.turn) * 0.26, ground(p.x[who], p.z[who]) - 0.05 +
        Math.abs(S(t)) * 0.07 * go, p.z[who] + Math.cos(p.yaw[who]) * 0.4 + Math.cos(q.turn) * 0.26, q.turn, 1, false);
          q.o.rotation.z = S(t) * 0.05 * go; rows[i] = q; },
    /** Over the wall and back. */
    [ROUND](i, a, v, k) { const [x, z] = middle(a, 'round'), w = take('wall', `r${a}`), it = take('thing', `r${a}`, v); if (!w) return;
      rows[i] = by(w, a, x, z, 0, 0, 1);
      if (!it) return; const back = k >= 0.5, u = back ? 2 - k * 2 : k * 2, f = Math.max(0, Math.min(1,
        ((back ? 1 - u : u) - 0.22) / 0.68)), t = back ? 1 - f : f,
        X = (t - 0.5) * 1.75; by(it, a, x + X, z + 0.1, 1.12 + S(f * Math.PI) * 0.95, 0, 1.7, false);
          it.o.rotation.z = -SIDE[a] * (back ? -1 : 1) * f * TAU; },
    [SWAP](i, a, v, k) {
      const [x, z] = middle(a, 'swap'), base = take('stand', `w${a}`), bar = take('beam', `w${a}`); if (!base || !bar) return;
        rows[i] = by(base, a, x, z, 0, 0, 1);
      const e = SIDE[a], tip = (k < 0.18 ? 0 : k < 0.45 ? 0.3 * ease(0.18, 0.24, k) : 0.3 * (1 - ease(0.45, 0.6,
        k))) + S(clock * 2.4) * 0.025 + (k > 0.6 ? S((k - 0.6) *
        30) * 0.1 * Math.max(0, 1 - (k - 0.6) * 4) : 0); by(bar, a, x, z, 1.42, 0, 1, false); bar.o.rotation.z = e * tip;
      for (const s of [0, 1]) { const X = (s ? 1 : -1) * 0.8 * Math.cos(tip), Y = 1.42 + (s ? 1 : -1) * 0.8 * S(tip), d = take('dish',
        `w${a} ${s}`),
        g = s ? take('covered', `w${a}`) : take('thing', `w${a}`, v), here = ease(s ? 0.42 : 0.14, s ? 0.46 : 0.18, k) * (1 - ease(0.94,
          0.98, k));
        if (d) by(d, a, x + X, z + 0.09, Y, 0, 1, false); if (g) { by(g, a, x + X, z + 0.09, Y - 0.68 + (1 - here) * 0.9, 0.2,
          s ? 1.15 : 1.5, false);
          if (here < 0.05) g.o.scale.setScalar(TINY); } } },
    /** The hand is as big as the head of the one who holds it, and does not leave much doubt. */
    [POINT](i, a, who, k, snap) { const p = snap.people; if (p.marks[who] & 1) return; const q = take('finger', `${who}`); if (!q) return;
      const y = p.yaw[who], j = Math.max(0,
      S(clock * 5 + who)) * 0.12; rows[i] = put(q, p.x[who] - Math.cos(y) * 0.27 + S(y) * j, ground(p.x[who], p.z[who]) - 0.05,
        p.z[who] + S(y) * 0.27 + Math.cos(y) * j, y, phone ? 1.4 : 1.2, false);
      q.o.rotation.x = 0.1 + j * 0.6; },
    [DAWN](i, a, v, k) { const [x, z] = middle(a, 'dawn'), q = take('bed', `d${a}`), t = take('toast', `d${a}`); if (!q) return;
      rows[i] = by(q, a, x, z, 0, SIDE[a] * 0.12, 1.05);
      if (t) { const u = ease(0.1, 0.25, k) * (1 - ease(0.7, 0.85, k)); by(t, a, x - 0.12 * SIDE[a], z + 0.3, 0.72 + u * 0.12, 0, 1.15,
        false); t.o.rotation.z = -0.5 + u * 0.55 + S(clock * 5) *
        0.08 * u; t.o.rotation.x = (1 - u) * 0.5; } },
    /** Follows one of the rowing boats, on the same swell. */
    [DARK](i, a, j, k, snap) { const B = snap.boats, q = take('bush', `k${j}`), l = take('dim', `k${j}`); if (!q || j >= B.n) return;
      const x = B.x[j], z = B.z[j], y = swell(x, z, clock) * 0.8 -
      0.05, yaw = B.yaw[j]; put(q, x, y + 0.05, z, yaw, 0.95, false); q.o.rotation.z = S(clock * 0.9) * 0.05; if (l) { put(l, x, y, z, yaw,
        1, false); l.o.rotation.z = S(clock * 0.9) * 0.05; }
      rows[i] = q; },
    /** Out goes the boot, and with it whoever was hired on Monday. Then the crook. */
    [INOUT](i, a, who, k) { const [x, z] = AT.boot, way = flight(a) * SIDE[a], turn = flight(a) * 1.12, out = ease(0.03, 0.08,
      k) ** 2 * (1 - ease(0.24, 0.36, k)), grab = ease(0.5, 0.58, k) * (1 - ease(0.64, 0.76, k)),
      s = take('spring', `o${a}`), q = take('boot', `o${a}`), h = take('hook', `o${a}`); if (!q || !s) return; rows[i] = by(q, a,
        x + way * S(1.12) * out * 1.0, z - 0.45 + Math.cos(1.12) *
        out * 1.0, 0.12, turn, 1, false); by(s, a, x - way * 0.1, z - 0.5, 0.12, turn, 1, false); s.o.scale.z = Math.max(0.05, out * 1.05);
          if (out < 0.02) { q.o.scale.setScalar(TINY);
        s.o.scale.setScalar(TINY); } if (h) { by(h, a, x + way * S(1.12) * (grab * 1.75 - 0.75), z + Math.cos(1.12) * (grab * 1.75 - 0.75),
          0, turn, 1, false); if (grab < 0.02)
        h.o.scale.setScalar(TINY); } },
  };

  const lists = Object.values(pool);
  return {
    items, build(n) { const left = was.build(n); if (left) return left + todo.length; while (n-- > 0 && todo.length) carve(todo.shift());
      return todo.length; },
    apply(snap, dt, env) {
      was.apply(snap, dt, env); clock = env.t; step = dt; rows.fill(null); const s = snap.sets, most = Math.min(s.n, rows.length);
      for (const l of lists) for (const q of l) q.used = false;
      for (let i = 0; i < most; i++) if (SITES[s.a[i]] && show[s.gag[i]]) show[s.gag[i]](i, s.a[i], s.b[i], s.k[i], snap);
      for (const l of lists) for (const q of l) {
        // what is over is put away in a fifth of a second, where it stands
        if (!q.used && q.k > 0) { q.k = Math.max(0, q.k - dt * 5); q.o.scale.multiplyScalar(q.k > 0 ? 0.8 : TINY); }
        const out = !q.used && q.k <= 0; if (out) q.key = ''; if (q.o.sleep !== out) { q.o.sleep = out; q.item.hidden = out;
          q.item.changed = true; } }
    },
    root(i) { return rows[i]?.o ?? was.root(i); },
  };
}
