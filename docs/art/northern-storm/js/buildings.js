import { L } from './geo.js';
import { rng, shade, blend, hex, clamp } from './util.js';
import { W, groundY, terrain } from './world.js';

export const PAL = {
  falu: hex(0x8f2a1c), oxide: hex(0xa8481f), mustard: hex(0xbd8318), teal: hex(0x1d6f70), sea: hex(0x3f8a78), blue: hex(0x2a5480), white: hex(0xdcdfd8), cream: hex(0xe6d9b4), tar: hex(0x2b2625), tar2: hex(0x3a2c26), plum: hex(0x6a2c40), green: hex(0x3c6a3c),
  slate: hex(0x6d7680), slateDark: hex(0x50585f), tile: hex(0x9a3f26), rust: hex(0x9a5a3a), stone: hex(0x9b9a92), turf: hex(0x4e4d2c), oak: hex(0x8a6a48), driftwood: hex(0x958a7c), deck: hex(0x84796b), iron: hex(0x2c2e31), brass: hex(0xd8a640), cloth: hex(0xc9bfa6), rope: hex(0xa58a5c),
};
const P = PAL;
export const WARM = [1.0, 0.47, 0.15];

export function light(g, x, y, z, i = 1, r = 8, col = WARM) { const p = g.at(x, y, z); W.lights.push({ p, i, r, col }); }

export function lantern(g, x, y, z, s = 1, i = 1.1) {
  g.push().move(x, y, z).scale(s);
  g.mat(L.METAL, P.iron); g.cyl(0, -0.03, 0, 0.12, 0.12, 0.03, 6); g.cyl(0, 0.28, 0, 0.15, 0.03, 0.12, 6); g.cyl(0, 0.4, 0, 0.02, 0.02, 0.08, 4);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.box(Math.sin(a) * 0.105, 0.14, Math.cos(a) * 0.105, 0.014, 0.28, 0.014, true); }
  g.mat(L.FLAME, [255, 168, 74]); g.cyl(0, 0, 0, 0.085, 0.095, 0.27, 6, false);
  g.pop(); if (i) light(g, x, y + 0.1 * s, z, i, 10);
}

// one face of a building: origin bottom centre, x along, y up, z out
function windowAt(g, r, x, y, w, h, o) {
  const t = o.trim, d = 0.09, lit = r() < (o.lit ?? 0.55) ? 0.45 + 0.55 * r() : 0;
  g.seed = r.int(0, 255); g.extra = lit; g.mat(L.GLASS, o.warm ?? [255, 176, 92]);
  g.card([x - w / 2, y, 0.025], [x + w / 2, y, 0.025], [x + w / 2, y + h, 0.025], [x - w / 2, y + h, 0.025]);
  g.extra = 0; g.mat(L.WOOD, t);
  const f = o.frame ?? 0.11;
  g.box(x - w / 2 - f / 2, y + h / 2, d / 2, f, h + 0.02, d); g.box(x + w / 2 + f / 2, y + h / 2, d / 2, f, h + 0.02, d);
  g.box(x, y + h + f / 2 + 0.01, d / 2 + 0.02, w + f * 2 + 0.1, f + 0.02, d + 0.06); g.box(x, y - 0.045, d / 2 + 0.05, w + f * 2 + 0.12, 0.08, d + 0.12);
  const nx = o.nx ?? Math.max(2, Math.round(w / 0.42)), ny = o.ny ?? Math.max(2, Math.round(h / 0.45));
  for (let i = 1; i < nx; i++) g.box(x - w / 2 + w * i / nx, y + h / 2, 0.045, 0.036, h, 0.04, true);
  for (let i = 1; i < ny; i++) g.box(x, y + h * i / ny, 0.045, w, 0.036, 0.042, true);
  if (o.shutter) { g.mat(L.BOARD, o.shutter); const sw = w * 0.48; for (const s of [-1, 1]) { g.box(x + s * (w / 2 + f + sw / 2 + 0.02), y + h / 2, 0.05, sw, h + 0.06, 0.05); } }
  if (o.box) { g.mat(L.WOOD, o.box); g.box(x, y - 0.2, 0.2, w + 0.1, 0.18, 0.2); g.mat(L.LEAF, [92, 110, 58]); for (let i = 0; i < 6; i++) { const q = x - w / 2 + w * (i + 0.5) / 6; g.ball(q, y - 0.06, 0.2, 0.09, 0.1, 0.09, 5, 4); } g.mat(L.LEAF, [172, 62, 112]); for (let i = 0; i < 7; i++) g.ball(x - w / 2 + w * r(), y + 0.02 + 0.05 * r(), 0.2 + 0.08 * (r() - 0.5), 0.045, 0.045, 0.045, 4, 3); }
  if (lit > 0) light(g, x, y + h * 0.4, 0.75, 0.32 * lit * Math.min(2.4, w * h), 5.5);
}
function doorAt(g, r, x, w, h, o) {
  const t = o.trim;
  g.mat(L.WOOD, t); g.box(x - w / 2 - 0.08, h / 2, 0.06, 0.15, h, 0.14); g.box(x + w / 2 + 0.08, h / 2, 0.06, 0.15, h, 0.14); g.box(x, h + 0.09, 0.08, w + 0.42, 0.18, 0.2);
  g.seed = r.int(0, 200); g.mat(L.BOARD, o.door); g.box(x, h / 2, 0.02, w, h, 0.06);
  g.mat(L.WOOD, shade(o.door, 1.18)); for (const yy of [0.26, 0.72]) g.box(x, h * yy, 0.06, w * 0.92, 0.1, 0.03);
  g.mat(L.METAL, P.brass); g.ball(x + w * 0.36, h * 0.46, 0.1, 0.035, 0.035, 0.035, 6, 4);
  if (o.transom) { g.seed = r.int(0, 255); g.extra = 0.8; g.mat(L.GLASS, [255, 176, 92]); g.card([x - w / 2, h + 0.2, 0.05], [x + w / 2, h + 0.2, 0.05], [x + w / 2, h + 0.5, 0.05], [x - w / 2, h + 0.5, 0.05]); g.extra = 0; }
  // steps down to whatever the ground is doing
  const p = g.at(x, 0, 0.7), drop = clamp(p[1] - terrain(p[0], p[2]), 0.05, 2.4), n = Math.max(1, Math.ceil(drop / 0.2));
  g.mat(L.STONE, P.stone); for (let i = 0; i < n; i++) { const top = -0.02 - i * drop / n; g.bbox(x, top - 0.6, 0.28 + i * 0.3, w + 0.7 + i * 0.12, 1.2, 0.58, 0.03); }
  if (o.hood) { g.mat(L.WOOD, t); for (const s of [-1, 1]) g.beam([x + s * (w / 2 + 0.14), h - 0.2, 0.04], [x + s * (w / 2 + 0.14), h + 0.32, 0.72], 0.08); g.mat(L.SLATE, P.slateDark); g.push().move(x, h + 0.55, 0.0).rotX(0.5); g.box(0, 0, 0.45, w + 0.7, 0.07, 1.0); g.pop(); }
  if (o.lamp) { g.mat(L.METAL, P.iron); g.beam([x + w / 2 + 0.34, h + 0.12, 0], [x + w / 2 + 0.34, h + 0.16, 0.42], 0.035); lantern(g, x + w / 2 + 0.34, h - 0.36, 0.42, 1.05, 1.5); }
}

function roof(g, r, gw, len, H, rise, o) {
  const e = o.eave ?? 0.42, gl = o.verge ?? 0.36, turf = o.roof === L.GRASS, t = turf ? 0.26 : 0.13, tn = rise / (gw / 2), sag = (o.sag ?? 0.1) + r() * 0.08, hw = gw / 2 + e, hl = len / 2 + gl;
  const yAt = (x, z) => H + rise - Math.abs(x) * tn - sag * (1 - (z / hl) ** 2) * (1 - 0.5 * Math.abs(x) / hw), slope = Math.hypot(hw, hw * tn);
  g.seed = r.int(0, 255);
  for (const s of [1, -1]) {
    g.mat(o.roof, o.roofCol);
    const nu = 8, nv = turf ? 7 : 4;
    g.sheet((u, v) => { const z = s * (hl - 2 * hl * u), x = s * hw * (1 - v); const b = turf ? 0.12 * Math.sin(u * 31 + v * 11 + g.seed) * Math.sin(v * 9 + u * 7) : 0; const edge = turf ? -0.16 * Math.pow(1 - Math.min(1, v * 6), 2) : 0; return [x, yAt(x, z) + t + b + edge, z]; }, nu, nv, hl * 2, slope);
    // underside, eave and verge edges
    g.mat(L.WOOD, turf ? P.driftwood : shade(o.trim, 0.75));
    for (let i = 0; i < 4; i++) { const za = s * (hl - hl * i / 2), zb = s * (hl - hl * (i + 1) / 2), d = 0.06; g.quad([s * hw, yAt(hw, za) - d, za], [0, yAt(0, za) - d, za], [0, yAt(0, zb) - d, zb], [s * hw, yAt(hw, zb) - d, zb]); }
    for (let i = 0; i < 4; i++) { const za = s * (hl - 2 * hl * i / 4), zb = s * (hl - 2 * hl * (i + 1) / 4); g.quad([s * (hw + 0.01), yAt(hw, za) - 0.05, za], [s * (hw + 0.01), yAt(hw, zb) - 0.05, zb], [s * (hw + 0.01), yAt(hw, zb) + t + 0.01, zb], [s * (hw + 0.01), yAt(hw, za) + t + 0.01, za]); }
    if (!turf) { g.mat(L.METAL, shade(P.iron, 1.3)); g.tube([[s * (hw + 0.07), yAt(hw, hl) + 0.02, hl], [s * (hw + 0.07), yAt(hw, 0) + 0.02, 0], [s * (hw + 0.07), yAt(hw, -hl) + 0.02, -hl]], 0.06, 5); }
    // barge boards
    g.mat(L.WOOD, o.barge ?? o.trim);
    for (const zz of [hl, -hl]) g.beam([s * (hw + 0.03), yAt(hw, hl) + t * 0.35, zz], [0, H + rise + t * 0.35, zz], 0.07, 0.26);
    if (turf) for (let i = 0; i < len * slope * 5; i++) { const z = (r() * 2 - 1) * hl, v = r(), x = s * hw * (1 - v); const p = g.at(x, yAt(x, z) + t - 0.02, z); W.tufts.push([...p, 0.5 + 0.7 * r(), r() < 0.35 ? 1 : 0]); }
  }
  // ridge
  if (!turf) { g.mat(o.roof === L.TILE ? L.TILE : L.STONE, o.roof === L.TILE ? shade(o.roofCol, 0.9) : P.slate); const n = 8; const pts = []; for (let i = 0; i <= n; i++) { const z = -hl + 2 * hl * i / n; pts.push([0, yAt(0, z) + t + 0.0, z]); } g.tube(pts, 0.11, 6); }
  if (o.finial) { g.mat(L.WOOD, o.barge ?? o.trim); for (const zz of [hl, -hl]) { g.beam([-0.42, H + rise - 0.42 * tn + 0.1, zz * 1.004], [0.36, H + rise + 0.62, zz * 1.004], 0.06, 0.16); g.beam([0.42, H + rise - 0.42 * tn + 0.1, zz * 1.004], [-0.36, H + rise + 0.62, zz * 1.004], 0.06, 0.16); } }
  return { yAt, t, tn, hw, hl };
}

export function chimney(g, r, x, z, y0, y1, o = {}) {
  const s = o.s ?? 0.72; g.seed = r.int(0, 200); g.mat(o.layer ?? L.STONE, o.col ?? P.stone);
  g.bbox(x, (y0 + y1) / 2, z, s, y1 - y0, s, 0.03); g.mat(L.STONE, shade(P.stone, 0.8)); g.bbox(x, y1 + 0.05, z, s + 0.2, 0.14, s + 0.2, 0.03);
  g.mat(L.PLASTER, [176, 92, 58]); for (const k of [-1, 1]) g.cyl(x + k * s * 0.22, y1 + 0.12, z, 0.12, 0.095, 0.42, 7);
  if (o.smoke) W.smoke.push({ p: g.at(x, y1 + 0.6, z), k: r() });
}

// The parametric house. Front faces +z at z = 0.
export function house(g, o) {
  const r = rng(o.seed), w = o.w, d = o.d, st = o.st ?? 2, sh = o.sh ?? 2.55, H = o.H ?? st * sh + (o.attic ?? 0.35), gable = o.gable, gw = gable ? w : d, len = gable ? d : w, rise = (gw / 2) * Math.tan(o.pitch ?? 0.82), base = o.base ?? 1;
  const trim = o.trim, wall = o.wall;
  g.push().move(o.x, o.y, o.z).rotY(o.ry);
  W.houses.push({ x: o.x, y: o.y, z: o.z, ry: o.ry, w, d, H, rise, gable });
  // solid for light and sky occlusion
  W.solids.push({ x: o.x, z: o.z, ry: o.ry, w, d, y: o.y, H, rise, gable });
  g.push().move(0, 0, -d / 2).rotZ((r() - 0.5) * 0.012); if (!gable) g.rotY(Math.PI / 2);
  const a = gw / 2, b = len / 2; g.seed = r.int(0, 255); const u0 = r() * 9;
  g.mat(L.STONE, o.stone ?? P.stone); g.box(0, -base / 2 - 0.0, 0, gw + 0.22, base, len + 0.22);
  // walls: lower storey may be a different material
  const bands = o.lower ? [[0, sh, o.lower], [sh, H, { wall, col: o.col }]] : [[0, H, { wall, col: o.col }]];
  for (const [y0, y1, m] of bands) {
    g.mat(m.wall, m.col); const j = m === o.lower ? 0 : (o.jetty ?? 0), A = a + j, B = b + j;
    g.quad([-A, y0, B], [A, y0, B], [A, y1, B], [-A, y1, B], u0, y0); g.quad([A, y0, -B], [-A, y0, -B], [-A, y1, -B], [A, y1, -B], u0, y0);
    g.quad([A, y0, B], [A, y0, -B], [A, y1, -B], [A, y1, B], u0, y0); g.quad([-A, y0, -B], [-A, y0, B], [-A, y1, B], [-A, y1, -B], u0, y0);
    if (j) { g.mat(L.WOOD, P.tar); g.quad([-A, y0, -B], [A, y0, -B], [A, y0, B], [-A, y0, B]); for (let i = 0; i <= Math.round(len / 0.9); i++) { const z = -b + len * i / Math.round(len / 0.9); g.box(0, y0 - 0.09, z, A * 2 + 0.16, 0.16, 0.16); } }
    if (y1 === H) {
      g.mat(o.gableWall ?? m.wall, o.gableCol ?? m.col); g.polyTri([-A, H, B], [A, H, B], [0, H + rise, B], [[u0, H], [u0 + 2 * A, H], [u0 + A, H + rise]]); g.polyTri([A, H, -B], [-A, H, -B], [0, H + rise, -B], [[u0, H], [u0 + 2 * A, H], [u0 + A, H + rise]]);
      if (o.gableWall) { g.mat(L.WOOD, trim); for (const s of [-1, 1]) g.box(0, H, s * (B + 0.03), A * 2, 0.16, 0.08); }
    }
    g.mat(L.WOOD, m.corner ?? trim); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (A + 0.01), (y0 + y1) / 2, sz * (B + 0.01), 0.19, y1 - y0, 0.19);
  }
  g.mat(L.WOOD, trim); g.box(0, 0.05, 0, gw + 0.14, 0.16, len + 0.14);
  const R = roof(g, r, gw, len, H, rise, { ...o, trim });
  // chimneys on the ridge
  const nc = o.chim ?? 1; for (let i = 0; i < nc; i++) { const cz = nc === 1 ? (r() < 0.5 ? -1 : 1) * len * 0.28 : (i ? 1 : -1) * len * 0.32; chimney(g, r, r() * 0.3 - 0.15, cz, H + rise * 0.6, H + rise + 0.75 + r() * 0.5, { smoke: r() < (o.smoke ?? 0.5), layer: r() < 0.4 ? L.PLASTER : L.STONE, col: r() < 0.4 ? [196, 190, 176] : P.stone }); }
  // dormers sit on the slope that faces the front
  if (o.dormers && !gable) for (let i = 0; i < o.dormers; i++) {
    const z = len * ((i + 0.5) / o.dormers - 0.5) * 0.82, dw = 1.5, xf = -gw * 0.36, yb = R.yAt(xf, z) + 0.02; // front is -x after the quarter turn
    g.push().move(xf, yb, z).rotY(-Math.PI / 2); const dh = 1.25, dr = 0.62, dp = 2.2;
    g.mat(L.SLATE, shade(o.roofCol, 0.9)); g.quad([dw / 2, -0.6, 0], [dw / 2, -0.6, -dp], [dw / 2, dh, -dp], [dw / 2, dh, 0]); g.quad([-dw / 2, -0.6, -dp], [-dw / 2, -0.6, 0], [-dw / 2, dh, 0], [-dw / 2, dh, -dp]);
    g.mat(L.CLAP, o.col); g.quad([-dw / 2, -0.4, 0], [dw / 2, -0.4, 0], [dw / 2, dh, 0], [-dw / 2, dh, 0]); g.polyTri([-dw / 2, dh, 0], [dw / 2, dh, 0], [0, dh + dr, 0], [[0, 0], [dw, 0], [dw / 2, dr]]);
    windowAt(g, r, 0, 0.18, 0.82, 0.98, { trim, lit: o.lit ?? 0.6, nx: 2, ny: 3 });
    for (const s of [1, -1]) { g.mat(o.roof === L.GRASS ? L.SLATE : o.roof, o.roof === L.GRASS ? P.slate : o.roofCol); const X = s * (dw / 2 + 0.2), Y = dh - 0.16; const q = [[X, Y + 0.09, s > 0 ? 0.24 : -dp - 0.7], [X, Y + 0.09, s > 0 ? -dp - 0.7 : 0.24], [0, dh + dr + 0.09, s > 0 ? -dp - 0.7 : 0.24], [0, dh + dr + 0.09, s > 0 ? 0.24 : -dp - 0.7]]; g.quad(...q); g.mat(L.WOOD, trim); g.beam([X, Y, 0.24], [0, dh + dr, 0.24], 0.06, 0.16); }
    g.pop();
  }
  g.pop();
  // faces
  const face = (k, fn) => { g.push(); const j = o.jetty ?? 0; if (k === 0) g.move(0, 0, 0); else if (k === 1) g.move(w / 2, 0, -d / 2).rotY(Math.PI / 2); else if (k === 2) g.move(0, 0, -d).rotY(Math.PI); else g.move(-w / 2, 0, -d / 2).rotY(-Math.PI / 2); fn(k % 2 ? d : w, j); g.pop(); };
  const sty = { trim: o.winTrim ?? trim, lit: o.lit ?? 0.55, shutter: o.shutter, box: null };
  const ww = o.ww ?? 0.95, wh = o.wh ?? 1.25;
  face(0, (fw, j) => {
    if (o.front) { o.front(g, r, { windowAt, doorAt, sty, H, rise, fw, sh }); return; }
    const n = Math.max(2, Math.floor(fw / 2.15)), di = o.doorAt ?? r.int(0, n - 1);
    for (let s = 0; s < st; s++) for (let i = 0; i < n; i++) {
      const x = fw * ((i + 0.5) / n - 0.5);
      if (s === 0 && i === di) { doorAt(g, r, x, 1.02, 2.08, { trim, door: o.door, hood: r() < 0.6, lamp: r() < 0.5 }); continue; }
      if (r() < 0.05) continue;
      g.push().move(0, 0, s ? j : 0); windowAt(g, r, x, s * sh + 0.78, ww, wh, { ...sty, box: r() < 0.22 ? shade(o.door, 0.9) : null }); g.pop();
    }
    if (gable) { if (rise > 2.6) { g.push().move(0, 0, j); windowAt(g, r, 0, H + rise * 0.18, 0.85, 1.05, { ...sty, shutter: null }); g.pop(); }
      if (o.hoist) { g.mat(L.WOOD, P.tar); g.beam([0, H + rise * 0.74, -0.4], [0, H + rise * 0.78, 1.35], 0.18, 0.22); g.mat(L.CLOTH, P.rope); const y1 = H + rise * 0.76, y2 = 1.9 + r() * 3; g.tube([[0, y1, 1.2], [0, y2, 1.2]], 0.028, 4); g.mat(L.METAL, P.iron); g.cyl(0, y1 - 0.24, 1.2, 0.12, 0.12, 0.12, 8); if (r() < 0.6) { g.mat(L.CLOTH, P.cloth); g.ball(0, y2 - 0.35, 1.2, 0.34, 0.45, 0.3, 9, 7); } } }
  });
  for (const k of [1, 3, 2]) face(k, (fw, j) => {
    if (o.blind?.includes(k)) return;
    const n = Math.max(1, Math.floor(fw / 2.7));
    for (let s = 0; s < st; s++) for (let i = 0; i < n; i++) { if (r() < 0.22) continue; g.push().move(0, 0, s ? j : 0); windowAt(g, r, fw * ((i + 0.5) / n - 0.5), s * sh + 0.78, ww * 0.92, wh, { ...sty, shutter: null }); g.pop(); }
    if (!gable && rise > 2.4) windowAt(g, r, 0, H + rise * 0.16, 0.8, 1.0, { ...sty, shutter: null });
    // down-pipe
    g.mat(L.METAL, shade(P.iron, 1.2)); g.tube([[fw / 2 - 0.3, H - 0.3, 0.1], [fw / 2 - 0.3, 0, 0.1]], 0.045, 5);
  });
  g.pop();
  return { H, rise, R };
}

const WALLS = [P.falu, P.falu, P.oxide, P.mustard, P.mustard, P.teal, P.teal, P.sea, P.blue, P.white, P.tar, P.tar, P.tar, P.tar2, P.plum, P.green];
const DOORS = [P.falu, P.mustard, P.teal, P.blue, P.sea, P.oxide, P.plum, P.cream];
let last = null;
export function style(r) {
  let c; do c = r.pick(WALLS); while (c === last); last = c;
  const dark = c === P.tar || c === P.tar2, wall = dark ? L.BOARD : r.pick([L.CLAP, L.CLAP, L.BOARD]);
  const trim = dark ? r.pick([P.white, P.cream, P.white, P.mustard, P.falu]) : c === P.white ? r.pick([P.tar, P.blue, P.falu]) : r.pick([P.white, P.white, P.cream, P.tar]);
  let door; do door = r.pick(DOORS); while (door === c);
  const k = r(), rf = k < 0.55 ? [L.SLATE, blend(P.slate, P.slateDark, r())] : k < 0.72 ? [L.TILE, shade(P.tile, 0.8 + 0.4 * r())] : k < 0.9 ? [L.GRASS, P.turf] : [L.IRON, r.pick([P.rust, shade(P.falu, 1.05), hex(0x5f6b66)])];
  return { col: shade(c, 0.9 + 0.2 * r()), wall, trim, door, roof: rf[0], roofCol: rf[1], shutter: r() < 0.3 ? door : null, barge: rf[0] === L.GRASS ? P.driftwood : trim, finial: r() < 0.28 };
}

export function courthouse(g, x, y, z, ry) {
  const r = rng(77), T = P.tar, tr = P.white;
  g.push().move(x, y, z).rotY(ry);
  W.solids.push({ x, z, ry, w: 15, d: 13, y, H: 6.4, rise: 6, gable: true }, { x, z: z - 5, ry, w: 4.6, d: 4.6, y, H: 17, rise: 7, gable: true });
  g.pop();
  house(g, { x, y, z, ry, w: 14.5, d: 13, st: 2, sh: 3.1, H: 6.4, pitch: 0.86, gable: true, wall: L.BOARD, col: T, trim: tr, barge: P.falu, roof: L.SLATE, roofCol: P.slateDark, seed: 5, base: 1.4, chim: 0, door: P.falu, finial: true, lit: 0.9, ww: 1.1, wh: 1.75, sag: 0.02, eave: 0.8, verge: 0.7,
    front: (g, r, t) => {
      for (const sx of [-1, 1]) for (const xx of [3.1, 5.6]) { t.windowAt(g, r, sx * xx, 0.75, 1.15, 1.95, { trim: tr, lit: 1, ny: 4 }); t.windowAt(g, r, sx * xx, 3.75, 1.15, 1.6, { trim: tr, lit: 0.8, ny: 3 }); }
      t.windowAt(g, r, 0, 3.9, 1.7, 1.7, { trim: tr, lit: 1, nx: 4, ny: 4 });
      for (const xx of [-2.3, 0, 2.3]) t.windowAt(g, r, xx, 6.7, 0.9, xx ? 1.3 : 2.1, { trim: tr, lit: 0.9 });
      g.mat(L.WOOD, P.falu); g.box(0, 6.35, 0.08, 14.6, 0.3, 0.2); g.box(0, 3.25, 0.06, 14.6, 0.2, 0.14);
      t.doorAt(g, r, 0, 2.0, 2.75, { trim: tr, door: P.falu, transom: true });
    } });
  g.push().move(x, y, z).rotY(ry);
  // porch
  g.mat(L.STONE, P.stone); g.bbox(0, 0.06, 1.35, 6.2, 0.24, 2.7, 0.04);
  for (const px of [-2.6, -1.25, 1.25, 2.6]) { g.mat(L.WOOD, T); g.cyl(px, 0.18, 2.25, 0.2, 0.16, 3.0, 10); g.mat(L.WOOD, P.falu); g.bbox(px, 0.32, 2.25, 0.52, 0.3, 0.52); g.bbox(px, 3.1, 2.25, 0.5, 0.2, 0.5); g.mat(L.METAL, P.brass); g.cyl(px, 1.0, 2.25, 0.215, 0.21, 0.07, 10, false); }
  g.mat(L.WOOD, T); g.box(0, 3.32, 2.25, 6.3, 0.28, 0.34); for (const s of [-1, 1]) g.box(s * 2.6, 3.32, 1.1, 0.28, 0.28, 2.3);
  g.push().move(0, 0, 1.25); roof(g, r, 5.9, 2.6, 3.4, 2.3, { roof: L.SLATE, roofCol: P.slateDark, trim: P.falu, barge: P.falu, eave: 0.45, verge: 0.35, sag: 0, finial: true }); g.pop();
  g.mat(L.BOARD, T); g.polyTri([-2.95, 3.4, 2.4], [2.95, 3.4, 2.4], [0, 5.6, 2.4], [[0, 0], [5.9, 0], [2.95, 2.2]]);
  // gilded scales in the pediment
  g.mat(L.METAL, P.brass); g.box(0, 4.3, 2.48, 0.05, 0.95, 0.05); g.box(0, 4.66, 2.48, 1.2, 0.05, 0.05); for (const s of [-1, 1]) { g.rope([s * 0.58, 4.66, 2.48], [s * 0.42, 4.24, 2.5], 0, 0.012, 2, 3); g.rope([s * 0.58, 4.66, 2.48], [s * 0.74, 4.24, 2.5], 0, 0.012, 2, 3); g.ball(s * 0.58, 4.2, 2.5, 0.2, 0.07, 0.1, 8, 4); } g.ball(0, 4.86, 2.48, 0.08, 0.08, 0.06, 6, 5);
  for (const s of [-1, 1]) { g.mat(L.METAL, P.iron); g.beam([s * 3.0, 2.6, 0.1], [s * 3.0, 2.72, 0.7], 0.05); }
  lantern(g, -1.95, 2.35, 2.3, 1.6, 2.4); lantern(g, 1.95, 2.35, 2.3, 1.6, 2.4);
  // clock tower
  const tz = -5.2, tw = 4.2, t0 = 7, t1 = 15.6;
  g.push().move(0, 0, tz); g.seed = 40;
  g.mat(L.BOARD, T); const a = tw / 2; g.box(0, (t0 + t1) / 2, 0, tw, t1 - t0, tw);
  g.mat(L.WOOD, tr); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * a, (t0 + t1) / 2, sz * a, 0.28, t1 - t0, 0.28);
  g.mat(L.WOOD, P.falu); g.box(0, 12.0, 0, tw + 0.35, 0.26, tw + 0.35); g.box(0, t1, 0, tw + 0.6, 0.34, tw + 0.6);
  for (let k = 0; k < 4; k++) { g.push().rotY(k * Math.PI / 2).move(0, 13.8, a + 0.02);
    g.push().rotX(Math.PI / 2); g.mat(L.METAL, P.brass); g.cyl(0, 0, 0, 1.36, 1.3, 0.14, 28); g.pop();
    g.seed = 7; g.extra = 1; g.mat(L.FLAME, [236, 176, 92], 1); g.push().rotX(Math.PI / 2); g.cyl(0, 0.145, 0, 1.14, 1.14, 0.01, 28); g.pop(); g.extra = 0;
    g.mat(L.METAL, [24, 22, 24]); for (let i = 0; i < 12; i++) { const q = i / 12 * 6.283; g.push().rotZ(q); g.box(0, 0.94, 0.17, i % 3 ? 0.06 : 0.11, 0.24, 0.02); g.pop(); }
    g.push().rotZ(-0.9); g.box(0, 0.4, 0.19, 0.075, 0.95, 0.02); g.pop(); g.push().rotZ(1.9); g.box(0, 0.28, 0.2, 0.1, 0.66, 0.02); g.pop(); g.ball(0, 0, 0.19, 0.1, 0.1, 0.05, 8, 5); g.pop();
    g.push().rotY(k * Math.PI / 2).move(0, 0, a); windowAt(g, r, 0, 9.2, 0.9, 1.9, { trim: tr, lit: 1, ny: 5 }); g.pop(); }
  // belfry: open posts, bell, then the spire
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.mat(L.WOOD, T); g.box(sx * 1.6, t1 + 1.2, sz * 1.6, 0.34, 2.2, 0.34); g.mat(L.WOOD, tr); g.box(sx * 1.6, t1 + 0.5, 0, 0.1, 0.1, 3.0); g.box(0, t1 + 0.5, sz * 1.6, 3.0, 0.1, 0.1); }
  g.mat(L.METAL, [150, 104, 42]); g.push().move(0, t1 + 0.8, 0); g.loft([[0, 0.62], [0.12, 0.56], [0.45, 0.4], [0.8, 0.33], [0.98, 0.2], [1.05, 0.02]], 14); g.pop(); g.mat(L.WOOD, P.oak); g.box(0, t1 + 1.95, 0, 3.2, 0.2, 0.2);
  light(g, 0, t1 + 1.5, 0, 1.6, 9); g.mat(L.FLAME, [255, 168, 74]); g.ball(0.0, t1 + 1.55, 0.75, 0.1, 0.14, 0.1, 6, 5);
  const s0 = t1 + 2.3; g.seed = 90; g.mat(L.SLATE, hex(0x3f6e62));
  const lv = [[0, 2.55], [0.55, 1.95], [1.3, 1.55], [8.6, 0.05]];
  for (let k = 0; k < 4; k++) { g.push().rotY(k * Math.PI / 2); for (let i = 0; i < 3; i++) { const [ya, ra] = lv[i], [yb, rb] = lv[i + 1]; g.quad([-ra, s0 + ya, ra], [ra, s0 + ya, ra], [rb, s0 + yb, rb], [-rb, s0 + yb, rb], 0, ya * 1.1); } g.mat(L.WOOD, P.falu); g.box(0, s0 - 0.05, 2.5, 5.1, 0.22, 0.14); g.mat(L.SLATE, hex(0x3f6e62)); g.pop(); }
  // a gilded quill for a weather vane
  g.push().move(0, s0 + 8.4, 0); g.mat(L.METAL, P.iron); g.cyl(0, 0, 0, 0.05, 0.035, 1.9, 6); g.mat(L.METAL, P.brass); g.ball(0, 0.35, 0, 0.17, 0.17, 0.17, 8, 6); g.push().move(0, 1.6, 0).rotY(0.5).rotZ(-0.35);
  g.beam([-1.0, 0, 0], [0.9, 0, 0], 0.045); g.sheet((u, v) => [-0.35 + 1.5 * u, 0.02 + 0.34 * v * Math.sin(Math.min(1, u * 1.15) * 2.9) + 0.1 * u * v, 0], 8, 2, 1, 1, true); g.sheet((u, v) => [-0.35 + 1.45 * u, -0.02 - 0.2 * (1 - v) * Math.sin(Math.min(1, u * 1.15) * 2.9), 0], 8, 2, 1, 1, true); g.pop(); g.pop();
  g.pop();
  // banners
  for (const s of [-1, 1]) W.flags.push({ p: g.at(s * 4.35, 5.6, 0.25), ry, w: 0.9, h: 2.5, col: P.falu, hang: 1 });
  g.pop();
}

export function tavern(g, x, y, z, ry) {
  house(g, { x, y, z, ry, w: 14, d: 9.5, st: 2, sh: 2.75, H: 5.9, pitch: 0.9, gable: false, wall: L.CLAP, col: P.mustard, lower: { wall: L.BOARD, col: P.tar, corner: P.tar }, jetty: 0.42, trim: P.white, winTrim: P.white, barge: P.falu, roof: L.SLATE, roofCol: P.slate, seed: 21, base: 1.6, chim: 2, smoke: 1, dormers: 3, door: P.falu, lit: 0.95, ww: 1.15, wh: 1.35, finial: true, sag: 0.22,
    front: (g, r, t) => {
      t.doorAt(g, r, -0.4, 1.3, 2.2, { trim: P.falu, door: P.falu, lamp: true, transom: false });
      for (const xx of [-5.2, -2.7, 2.2, 5.0]) t.windowAt(g, r, xx, 0.7, xx > 0 ? 2.2 : 1.7, 1.5, { trim: P.falu, lit: 1, ny: 4 });
      g.push().move(0, 0, 0.42); for (const xx of [-5.4, -2.7, 0, 2.7, 5.4]) t.windowAt(g, r, xx, 3.45, 1.1, 1.4, { trim: P.white, lit: 0.9, shutter: P.teal }); g.pop();
    } });
  g.push().move(x, y, z).rotY(ry);
  // hanging sign: a rat in a tankard
  g.push().move(-6.2, 4.4, 0.42); g.mat(L.METAL, P.iron); g.beam([0, 0.5, 0], [0, 0.5, 1.9], 0.07); g.beam([0, -0.4, 0], [0, 0.46, 1.1], 0.05); g.rope([0, 0.5, 0.7], [0, 0.2, 0.7], 0, 0.015, 2, 3); g.rope([0, 0.5, 1.7], [0, 0.2, 1.7], 0, 0.015, 2, 3);
  g.mat(L.WOOD, P.falu); g.bbox(0, -0.45, 1.2, 0.09, 1.3, 1.3, 0.02); g.mat(L.WOOD, P.brass); g.box(0, 0.18, 1.2, 0.13, 0.08, 1.4); g.box(0, -1.08, 1.2, 0.13, 0.08, 1.4);
  for (const s of [-1, 1]) { g.mat(L.WOOD, P.cream); g.box(s * 0.055, -0.62, 1.2, 0.03, 0.52, 0.46); g.box(s * 0.055, -0.6, 0.88, 0.03, 0.3, 0.07); g.box(s * 0.055, -0.6, 0.94, 0.03, 0.06, 0.14); g.mat(L.WOOD, [30, 26, 26]); g.ball(s * 0.06, -0.2, 1.22, 0.02, 0.17, 0.16, 8, 6); g.ball(s * 0.06, -0.04, 1.08, 0.02, 0.07, 0.07, 6, 5); g.ball(s * 0.06, -0.04, 1.36, 0.02, 0.07, 0.07, 6, 5); g.tube([[s * 0.06, -0.4, 1.4], [s * 0.06, -0.6, 1.52], [s * 0.06, -0.86, 1.48], [s * 0.06, -0.92, 1.3]], 0.02, 4); }
  g.pop(); lantern(g, 6.4, 2.3, 0.75, 1.3, 1.8); lantern(g, -6.6, 2.3, 0.75, 1.3, 1.8); g.mat(L.METAL, P.iron); g.beam([6.4, 2.85, 0], [6.4, 2.85, 0.8], 0.04); g.beam([-6.6, 2.85, 0], [-6.6, 2.85, 0.8], 0.04);
  g.pop();
}
export { roof, windowAt, doorAt };
