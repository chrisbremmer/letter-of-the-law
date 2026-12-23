// Building grammar. Everything is modelled: slates, shutters, glazing bars, gutters, steps.
import { L, F, rng, shade, mixc, hex } from './geo.js';

export const PLASTERS = [0xf4ecdc, 0xecd09a, 0xe9b98c, 0xe2a592, 0xf2ebdf, 0xbccaa8, 0xe2b155, 0xf0dfc0, 0xf7f0e2, 0xd98a6a, 0xa9c0cb, 0xf3e7cf, 0xdf9f86, 0xc4d2d2];
const SLATES = [0x73839a, 0x8290a4, 0x687a8e, 0x857f92, 0x768680, 0x8c97a8], TILES = [0xa8623f, 0x96573d, 0xb5724a];
const PAINTS = [0x2f5d62, 0x7d2f2a, 0x3c4f72, 0x4d6b45, 0xa9813c, 0x5b3b44, 0x2e3f3c, 0xd8cdb4, 0x47707f];
const OAK = 0x6b4c33, DARK = 0x4a3526, STONE = 0xcbbfa8, IRON = 0x33302e;

export class Kit {
  constructor(geo, out, seed) { this.g = geo; this.out = out; this.r = rng(seed); }
  rnd() { return Math.floor(this.r() * 255); }
  mat(layer, col, flag = 0, par = 0) { this.g.set(layer, col, flag, par, this.rnd()); return this.g; }
  // wall in the local xy plane facing +z, with holes. holes: [x0,y0,x1,y1]
  wall(w, h, holes, { base = 0, layer = L.PLASTER, col = 0xffffff, flag = F.WALL, wear = 80, reveal = 0.2, top = 120 } = {}) {
    const g = this.mat(layer, col, flag, wear), xs = [-w / 2, w / 2], ys = [0, h]; for (const o of holes) { xs.push(o[0], o[2]); ys.push(o[1], o[3]); }
    ys.push(h - Math.min(0.7, h * 0.3)); const uq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q); const X = uq(xs), Y = uq(ys); const uo = this.r() * 9; const ao = (y) => (y > h - 0.05 ? top : 255);
    for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2; if (holes.some((o) => cx > o[0] && cx < o[2] && cy > o[1] && cy < o[3])) continue; let e = i; while (e + 1 < X.length - 1 && !holes.some((o) => (X[e + 1] + X[e + 2]) / 2 > o[0] && (X[e + 1] + X[e + 2]) / 2 < o[2] && cy > o[1] && cy < o[3])) e++; const a = X[i], b = X[e + 1], c = Y[j], d = Y[j + 1]; g.quad([a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0], [a + uo, c + base, b + uo, c + base, b + uo, d + base, a + uo, d + base], [ao(c), ao(c), ao(d), ao(d)]); i = e; }
    for (const [a, c, b, d] of holes) { const k = -reveal; g.quad([a, c, k], [a, c, 0], [a, d, 0], [a, d, k], null, [140, 255, 255, 140]); g.quad([b, c, 0], [b, c, k], [b, d, k], [b, d, 0], null, [255, 140, 140, 255]); g.quad([a, d, 0], [b, d, 0], [b, d, k], [a, d, k], null, [200, 200, 90, 90]); g.quad([a, c, k], [b, c, k], [b, c, 0], [a, c, 0], null, [140, 140, 255, 255]); }
  }
  window([a, c, b, d], { paint = 0xe8dfcc, shutters = null, sill = true, lintel = STONE, box = false, cols = 2, rows = 3, lit = 0.6, arch = false } = {}) {
    const g = this.g, r = this.r, w = b - a, h = d - c, cx = (a + b) / 2, z = -0.15; const on = r.chance(lit) ? 80 : 255;
    this.mat(L.NOISE, 0xffffff, F.GLASS, on); g.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z], [0, 0, 1, 0, 1, 1, 0, 1], [220, 220, 150, 150]);
    this.mat(L.TIMBER, paint, F.PAINT, 120); const t = 0.06; g.box(a + t / 2, c, z + 0.03, t, h, 0.07, { skip: 'bud' }); g.box(b - t / 2, c, z + 0.03, t, h, 0.07, { skip: 'bud' }); g.box(cx, d - t, z + 0.03, w, t, 0.07, { skip: 'blr' }); g.box(cx, c, z + 0.03, w, t, 0.07, { skip: 'blr' });
    for (let i = 1; i < cols; i++) g.box(a + w * i / cols, c + t, z + 0.02, i * 2 === cols ? 0.055 : 0.032, h - 2 * t, 0.045, { skip: 'bud' });
    for (let j = 1; j < rows; j++) g.box(cx, c + h * j / rows - 0.015, z + 0.018, w - 2 * t, 0.032, 0.04, { skip: 'blr' });
    if (sill) { this.mat(L.ASHLAR, STONE, 0); g.box(cx, c - 0.1, 0.05, w + 0.22, 0.1, 0.24, { bevel: 0.02 }); }
    if (lintel) { this.mat(L.ASHLAR, lintel, 0); g.box(cx, d, 0.0, w + 0.3, 0.17, 0.1, { bevel: 0.02 }); }
    if (shutters) for (const s of [-1, 1]) { const ang = r.r(0.02, 0.22) + (r.chance(0.12) ? 0.9 : 0), sw = w / 2; g.push().move(s < 0 ? a - 0.02 : b + 0.02, c + 0.02, 0.05).rotY(s < 0 ? ang : -ang); this.mat(L.PLANK, shutters, F.PAINT, 160); g.box(s * sw / 2, 0, 0, sw - 0.02, h - 0.04, 0.045, { skip: 'b', uo: r() * 3 }); this.mat(L.TIMBER, shade(shutters, 0.86), F.PAINT, 140); g.box(s * sw / 2, h * 0.16, 0.035, sw - 0.02, 0.09, 0.03, { skip: 'b' }); g.box(s * sw / 2, h * 0.74, 0.035, sw - 0.02, 0.09, 0.03, { skip: 'b' }); g.pop(); }
    if (box) { this.mat(L.PLANK, OAK, 0); g.box(cx, c - 0.02, 0.24, w + 0.1, 0.2, 0.22); this.flowers(cx, c + 0.17, 0.25, w, 0.2, 26); }
  }
  flowers(x, y, z, w, d, n, cols = [0xc23b2e, 0xe0a93a, 0xd97a93, 0xefe6d6, 0x8e4a8a]) {
    const g = this.g, r = this.r; const c0 = r.pick(cols);
    for (let i = 0; i < n; i++) { const fl = r.chance(0.42), px = x + r.r(-w / 2, w / 2), pz = z + r.r(-d / 2, d / 2 + 0.05), py = y + r.r(-0.04, 0.12) - (r.chance(0.3) ? r.r(0, 0.2) : 0); this.mat(L.NOISE, fl ? shade(c0, r.r(0.8, 1.2)) : mixc(0x3d5a22, 0x6f8a36, r()), F.LEAF, 60); g.push().move(px, py, pz).rotY(r() * 6.28).rotX(r.r(-0.9, 0.9)); const s = fl ? r.r(0.04, 0.07) : r.r(0.06, 0.12); g.quad([-s, 0, 0], [s, 0, 0], [s * 0.6, s * 1.7, 0.03], [-s * 0.6, s * 1.7, 0.03]); g.pop(); }
  }
  door([a, c, b, d], { col = 0x2f5d62, steps = 1, hood = false, lamp = false, arch = false } = {}) {
    const g = this.g, w = b - a, h = d - c, cx = (a + b) / 2; this.mat(L.TIMBER, 0xe0d6c0, F.PAINT, 120); g.box(a + 0.05, c, -0.1, 0.1, h, 0.12, { skip: 'bd' }); g.box(b - 0.05, c, -0.1, 0.1, h, 0.12, { skip: 'bd' }); g.box(cx, d - 0.1, -0.1, w, 0.1, 0.12, { skip: 'b' });
    this.mat(L.PLANK, col, F.PAINT, 150); g.quad([a + 0.1, c, -0.14], [b - 0.1, c, -0.14], [b - 0.1, d - 0.1, -0.14], [a + 0.1, d - 0.1, -0.14]); this.mat(L.TIMBER, shade(col, 0.85), F.PAINT, 130); for (const yy of [0.14, 0.52, 0.86]) g.box(cx, c + h * yy, -0.12, w - 0.22, 0.12, 0.04, { skip: 'b' });
    this.mat(L.METAL, 0xb08a4a, F.METAL); g.box(b - 0.24, c + h * 0.47, -0.08, 0.06, 0.06, 0.08);
    this.mat(L.ASHLAR, STONE); g.box(cx, d, 0.02, w + 0.4, 0.22, 0.16, { bevel: 0.03 }); for (let i = 0; i < steps; i++) g.box(cx, c - 0.18 * (i + 1), 0.22 + i * 0.26, w + 0.4 + i * 0.1, 0.18, 0.5 + i * 0.1, { bevel: 0.03 }); if (steps) g.box(cx, c - 0.18 * steps - 1.4, 0.2 + steps * 0.24, w + 0.6 + steps * 0.1, 1.42, 0.6 + steps * 0.1, { bevel: 0.03 });
    if (hood) { this.mat(L.TIMBER, OAK); for (const s of [-1, 1]) { g.push().move(cx + s * (w / 2 + 0.12), d + 0.1, 0.02); g.tube([[0, 0, 0], [0, 0.3, 0.22], [0, 0.42, 0.55]], 0.04, 5); g.pop(); } this.roofSlope([cx - w / 2 - 0.35, d + 0.45, 0.75], [1, 0, 0], [0, 0.56, -0.83], w + 0.7, 0.85, { cols: SLATES, sw: 0.24 }); }
    if (lamp) this.lantern(b + 0.4, d - 0.15, 0.0, 1);
  }
  lantern(x, y, z, k = 1, col = [1, 0.5, 0.18], power = 1, range = 8.5) {
    const g = this.g; this.mat(L.METAL, IRON, F.METAL); g.box(x, y + 0.34 * k, z + 0.17 * k, 0.035, 0.035, 0.36 * k); g.tube([[x, y + 0.12, z + 0.02], [x, y + 0.2, z + 0.16], [x, y + 0.34 * k, z + 0.26 * k]], 0.012, 4); this.lampHead(x, y, z + 0.32 * k, k, power, range, col);
  }
  lampHead(x, y, z, k, power = 1, range = 8.5, col = [1, 0.5, 0.18]) {
    const g = this.g; this.mat(L.METAL, IRON, F.METAL); g.lathe(x, y + 0.13 * k, z, [[0.13 * k, 0], [0.1 * k, 0.07 * k], [0.03 * k, 0.13 * k], [0.02 * k, 0.2 * k]], 6, { smooth: false }); g.lathe(x, y - 0.17 * k, z, [[0.07 * k, 0], [0.08 * k, 0.03 * k]], 6); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; g.tube([[x + Math.cos(a) * 0.075 * k, y - 0.15 * k, z + Math.sin(a) * 0.075 * k], [x + Math.cos(a) * 0.115 * k, y + 0.14 * k, z + Math.sin(a) * 0.115 * k]], 0.009 * k, 3); }
    this.mat(L.NOISE, 0xffffff, F.LAMP, 255); g.lathe(x, y - 0.14 * k, z, [[0.062 * k, 0], [0.1 * k, 0.26 * k]], 6, { cap: false });
    const p = g.tp(x, y, z); this.out.lamps.push({ p, power, range, col });
  }
  // one roof plane covered with individual slates. o = lower-left corner, U along eave, V up the slope (unit), outward normal = U x V
  roofSlope(o, U, V, w, len, { cols = SLATES, sw = 0.34, ex = 0.27, th = 0.03, sag = 0, clip = null, base = null, lichen = 110, seedcol = null, under = true } = {}) {
    const g = this.g, r = this.r, N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const c0 = seedcol ?? r.pick(cols), rows = Math.max(1, Math.round(len / ex)), e = len / rows; const P = (u, v, n) => { const s = sag * (1 - (2 * u / w - 1) ** 2) * (v / len); return [o[0] + U[0] * u + V[0] * v + N[0] * n, o[1] + U[1] * u + V[1] * v + N[1] * n - s, o[2] + U[2] * u + V[2] * v + N[2] * n]; };
    if (under) { this.mat(L.TIMBER, 0x5a4636); const [l0, l1] = clip ? clip(0) : [0, w], [h0, h1] = clip ? clip(len) : [0, w]; const seg = sag ? 5 : 1; for (let i = 0; i < seg; i++) { const a = i / seg, b = (i + 1) / seg; const q = (k, v, n) => P(v ? h0 + (h1 - h0) * k : l0 + (l1 - l0) * k, v ? len : 0, n); g.quad(q(a, 0, 0.0), q(b, 0, 0.0), q(b, 1, 0.0), q(a, 1, 0.0)); g.quad(q(a, 1, -0.09), q(b, 1, -0.09), q(b, 0, -0.09), q(a, 0, -0.09), null, [110, 110, 170, 170]); g.quad(q(a, 0, -0.09), q(b, 0, -0.09), q(b, 0, 0), q(a, 0, 0)); } g.quad(P(l0, 0, -0.09), P(l0, 0, 0.02), P(h0, len, 0.02), P(h0, len, -0.09)); g.quad(P(l1, 0, 0.02), P(l1, 0, -0.09), P(h1, len, -0.09), P(h1, len, 0.02)); }
    for (let j = 0; j < rows; j++) {
      const v = j * e; const [a, b] = clip ? clip(v + e * 0.4) : [0, w]; if (b - a < 0.08) continue; let u = a - (j % 2 ? sw * 0.5 : 0) - r.r(0, 0.04);
      while (u < b - 0.02) {
        const ww = sw * r.r(0.86, 1.14), u0 = Math.max(a - 0.02, u), u1 = Math.min(b + 0.02, u + ww - 0.012); u += ww; if (u1 - u0 < 0.05) continue; if (r.chance(0.006)) continue;
        const k = r.r(0.80, 1.13) * (r.chance(0.04) ? 1.22 : 1), t = th * r.r(0.8, 1.5), lift = 0.03 + r.r(0, 0.022), sk = r.r(-0.014, 0.014), dv = -0.03 + r.r(-0.012, 0.012), v1 = Math.min(len, v + e * 1.25); g.set(cols === TILES ? L.CLAY : L.SLATE, shade(mixc(c0, r.pick(cols), 0.35), k), F.ROOF, lichen, Math.floor(r() * 255));
        const A = P(u0, v + dv + sk, lift + t), B = P(u1, v + dv - sk, lift + t), C = P(u1, v1, 0.016), D = P(u0, v1, 0.016); const uu = r() * 3; g.quad(A, B, C, D, [uu, 0, uu + (u1 - u0), 0, uu + (u1 - u0), e * 1.25, uu, e * 1.25], [255, 255, 205, 205]); g.quad(P(u0, v + dv + sk, lift - 0.02), P(u1, v + dv - sk, lift - 0.02), B, A, null, [130, 130, 255, 255]);
        if (r.chance(0.3) || u1 > b - 0.05) g.quad(B, P(u1, v + dv, lift - 0.02), P(u1, v1, 0), C, null, [200, 130, 130, 200]); if (r.chance(0.3) || u0 < a + 0.05) g.quad(P(u0, v + dv, lift - 0.02), A, D, P(u0, v1, 0), null, [130, 200, 200, 130]);
      }
    }
  }
  ridge(a, b, sag = 0, col = 0x8b8178, layer = L.CLAY) { // half-round caps
    const g = this.g, r = this.r, len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(len / 0.42)); const ang = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, s = sag * (1 - (2 * t - 1) ** 2), k = r.r(0.8, 1.15); this.mat(layer, shade(col, k), F.ROOF, 90); g.push().move(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - s, a[2] + (b[2] - a[2]) * t).rotY(ang).rotZ(Math.asin((b[1] - a[1]) / len) + 0.02); const h = len / n / 2 + 0.03, R = 0.125; g.patch(1, 5, (u, v) => { const q = Math.PI * (v * 1.16 - 0.08); return [(u - 0.5) * 2 * h, Math.sin(q) * R * (u ? 1 : 1.1), Math.cos(q) * R * (u ? 1 : 1.1)]; }, { uvs: 0.4, vvs: 0.4 }); g.pop(); }
  }
  chimney(x, y, z, { w = 0.75, d = 0.55, h = 1.6, kind = 0, pots = 2, smoke = true } = {}) {
    const g = this.g, r = this.r, ly = [L.BRICK, L.RUBBLE, L.PLASTER][kind], col = kind === 2 ? 0xd8ccb8 : 0xffffff; this.mat(ly, col, kind === 2 ? F.WALL : 0, 200); g.box(x, y - 1.4, z, w, h + 1.4, d, { skip: 'd', vo: 1 }); this.mat(ly === L.PLASTER ? L.ASHLAR : ly, shade(0xffffff, 0.9)); g.box(x, y + h - 0.16, z, w + 0.14, 0.12, d + 0.14, { bevel: 0.02 }); g.box(x, y + h, z, w + 0.06, 0.1, d + 0.06, { bevel: 0.02 });
    for (let i = 0; i < pots; i++) { const px = x + (pots > 1 ? (i / (pots - 1) - 0.5) * (w - 0.3) : 0); this.mat(L.CLAY, shade(0xb0704c, r.r(0.8, 1.1))); const hh = r.r(0.32, 0.55); g.lathe(px, y + h + 0.1, z, [[0.13, 0], [0.105, hh * 0.8], [0.13, hh * 0.86], [0.13, hh]], 9, { cap: false }); this.mat(L.NOISE, 0x0c0a09); g.lathe(px, y + h + 0.1, z, [[0.09, 0], [0.1, hh - 0.04]], 8); }
    if (smoke) this.out.smoke.push({ p: g.tp(x, y + h + 0.5, z), k: r.r(0.6, 1.2) });
  }
  // gable roof with its ridge along local x
  gable(w, d, y, pitch, { ox = 0.32, oz = 0.4, cols = SLATES, sag = 0.1, barge = OAK, lichen = 110, gutter = true, ridgeCol = 0x9a6a4e } = {}) {
    const g = this.g, c = Math.cos(pitch), s = Math.sin(pitch), len = (d / 2 + oz) / c, W = w + 2 * ox, rise = (d / 2) * Math.tan(pitch), ey = y - oz * Math.tan(pitch); const pick = this.r.pick(cols);
    this.roofSlope([-W / 2, ey + 0.1, d / 2 + oz], [1, 0, 0], [0, s, -c], W, len, { cols, sag, lichen, seedcol: pick }); this.roofSlope([W / 2, ey + 0.1, -d / 2 - oz], [-1, 0, 0], [0, s, c], W, len, { cols, sag, lichen, seedcol: pick });
    this.ridge([-W / 2, y + rise + 0.13, 0], [W / 2, y + rise + 0.13, 0], sag, cols === TILES ? 0xa05c3c : ridgeCol);
    for (const e of [-1, 1]) for (const q of [-1, 1]) { this.mat(L.TIMBER, barge, F.PAINT, 150); const x = e * (W / 2 - 0.03), a = [x, ey - 0.1, q * (d / 2 + oz)], b = [x, y + rise - 0.1, 0]; const t = 0.035; const A = [a[0] - t, a[1], a[2]], B = [b[0] - t, b[1], b[2]], h = 0.24; const f = (px, flip) => { const p0 = [px, a[1], a[2]], p1 = [px, b[1], b[2]], p2 = [px, b[1] + h, b[2]], p3 = [px, a[1] + h, a[2]]; (flip ? g.quad(p3, p2, p1, p0) : g.quad(p0, p1, p2, p3)); }; f(x + t, q < 0); f(x - t, q > 0); q > 0 ? g.quad([x - t, a[1], a[2]], [x + t, a[1], a[2]], [x + t, a[1] + h, a[2]], [x - t, a[1] + h, a[2]]) : g.quad([x + t, a[1], a[2]], [x - t, a[1], a[2]], [x - t, a[1] + h, a[2]], [x + t, a[1] + h, a[2]]); const u0 = [x - t, a[1], a[2]], u1 = [x + t, a[1], a[2]], u2 = [x + t, b[1], b[2]], u3 = [x - t, b[1], b[2]]; q > 0 ? g.quad(u3, u2, u1, u0) : g.quad(u0, u1, u2, u3); }
    if (gutter) for (const q of [-1, 1]) { this.mat(L.METAL, 0x4b4a48, F.METAL); const z = q * (d / 2 + oz + 0.06); g.tube([[-W / 2, ey + 0.05, z], [0, ey + 0.03, z], [W / 2, ey, z]], 0.065, 6, { cap: true }); const px = this.r.chance(0.5) ? w / 2 - 0.15 : -w / 2 + 0.15; g.tube([[px, ey, z], [px, ey - 0.25, z], [px, ey - 0.55, q * (d / 2 + 0.07)], [px, 0.3, q * (d / 2 + 0.07)]], 0.045, 5); }
    return { rise, top: y + rise };
  }
  gableEnd(d, rise, y, side, x, opt) { const g = this.g; this.mat(opt.layer ?? L.PLASTER, opt.col, opt.flag ?? F.WALL, opt.wear ?? 80); const b = (opt.base ?? 0); const p = side > 0 ? [[x, y, d / 2], [x, y, -d / 2], [x, y + rise, 0]] : [[x, y, -d / 2], [x, y, d / 2], [x, y + rise, 0]]; const n = side; const i = g.v(...p[0], n, 0, 0, 0, b + y, 255); g.v(...p[1], n, 0, 0, d, b + y, 255); g.v(...p[2], n, 0, 0, d / 2, b + y + rise, 120); g.tri(i, i + 1, i + 2); }
  timbers(w, h, holes, col) { // framing laid over a wall, avoiding windows
    const g = this.g, r = this.r; const t = 0.17, z = 0.03; const B = (x, y, ww, hh) => { this.mat(L.TIMBER, shade(col, r.r(0.82, 1.15)), 0); g.box(x, y, z, ww, hh, 0.08, { skip: 'b', uo: r() * 2 }); }; B(0, 0, w, t); B(0, h - t, w, t); B(-w / 2 + t / 2, t, t, h - 2 * t); B(w / 2 - t / 2, t, t, h - 2 * t);
    const hs = holes.slice().sort((a, b) => a[0] - b[0]); const posts = [-w / 2 + t / 2]; for (const o of hs) { B(o[0] - 0.1, t, 0.15, h - 2 * t); B(o[2] + 0.1, t, 0.15, h - 2 * t); posts.push(o[0] - 0.1, o[2] + 0.1); } posts.push(w / 2 - t / 2);
    for (let i = 0; i < posts.length; i += 2) { const a = posts[i], b = posts[i + 1]; if (b - a < 0.5) continue; const hh = h - 2 * t, dir = i ? -1 : 1, L_ = Math.hypot(b - a, hh), an = Math.atan2(hh, b - a) * dir; g.push().move((a + b) / 2, t + hh / 2, z - 0.005).rotZ(an); this.mat(L.TIMBER, shade(col, r.r(0.82, 1.1)), 0); g.box(0, -0.07, 0, L_ - 0.12, 0.14, 0.07, { skip: 'b' }); g.pop(); }
    for (const o of hs) { B((o[0] + o[2]) / 2, o[1] - 0.24, o[2] - o[0] + 0.1, 0.12); }
  }
  quoins(w, h, d) { const g = this.g, r = this.r; for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { let y = 0.45, i = 0; while (y < h - 0.3) { const hh = r.r(0.26, 0.34), a = i % 2 ? 0.42 : 0.26, b = i % 2 ? 0.26 : 0.42; this.mat(L.ASHLAR, shade(STONE, r.r(0.85, 1.08))); g.box(sx * (w / 2 - a / 2 + 0.03), y, sz * (d / 2 - b / 2 + 0.03), a, hh - 0.015, b, { bevel: 0.015, skip: 'd' }); y += hh; i++; } } }
  sign(x, y, z, kind, col) {
    const g = this.g; this.mat(L.METAL, IRON, F.METAL); g.tube([[x, y + 0.75, z], [x, y + 0.75, z + 1.05]], 0.022, 5); g.tube([[x, y + 0.35, z], [x, y + 0.5, z + 0.3], [x, y + 0.75, z + 0.62]], 0.015, 4); for (const k of [0.32, 0.92]) g.tube([[x, y + 0.75, z + k], [x, y + 0.6, z + k]], 0.01, 3); this.mat(L.PLANK, col, F.PAINT, 90); g.box(x, y, z + 0.62, 0.06, 0.62, 0.78, { bevel: 0.015 });
    for (const s of [-1, 1]) { g.push().move(x + s * 0.034, y + 0.31, z + 0.62).rotY(s * Math.PI / 2); this.mat(L.NOISE, 0xe8c98a, F.PAINT, 40); this.emblem(kind); g.pop(); }
  }
  emblem(kind) { const g = this.g; const poly = (pts) => { const c = g.v(0, 0, 0.004, 0, 0, 1, 0, 0); const i0 = g.nv; for (const p of pts) g.v(p[0], p[1], 0.004, 0, 0, 1, p[0], p[1]); for (let i = 0; i < pts.length; i++) g.tri(c, i0 + i, i0 + (i + 1) % pts.length); };
    if (kind === 'fish') { const p = []; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, x = Math.cos(a) * 0.24; p.push([x, Math.sin(a) * 0.1 * (1 + 0.2 * Math.cos(a))]); } poly(p); g.quad([-0.33, -0.12, 0.005], [-0.2, 0, 0.005], [-0.33, 0.12, 0.005], [-0.28, 0, 0.005]); } else if (kind === 'mug') { g.quad([-0.15, -0.18, 0.005], [0.09, -0.18, 0.005], [0.09, 0.12, 0.005], [-0.15, 0.12, 0.005]); g.quad([0.09, -0.1, 0.005], [0.2, -0.1, 0.005], [0.2, 0.06, 0.005], [0.09, 0.06, 0.005]); } else if (kind === 'loaf') { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; p.push([Math.cos(a) * 0.25, Math.sin(a) * 0.13]); } poly(p); } else { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, R = i % 2 ? 0.1 : 0.23; p.push([Math.cos(a) * R, Math.sin(a) * R]); } poly(p); } }
  awning(x, y, z, w, d, c1, c2) { const g = this.g, n = Math.round(w / 0.32); for (let i = 0; i < n; i++) { const a = x - w / 2 + w * i / n, b = a + w / n; this.mat(L.CLOTH, shade(i % 2 ? c1 : c2, 0.95), F.SAIL, 110); g.patch(1, 5, (u, v) => { const px = a + (b - a) * u; return [px, y - v * d * 0.42 - Math.sin(v * Math.PI) * 0.07, z + v * d]; }, { uvs: 0.3, vvs: d, both: true, flip: true }); g.patch(1, 1, (u, v) => [a + (b - a) * u, y - d * 0.42 - v * (0.17 + (u === 0 || u === 1 ? 0 : 0)), z + d + 0.005], { uvs: 0.3, vvs: 0.2, both: true, flip: true }); } this.mat(L.METAL, IRON, F.METAL); for (const s of [-1, 1]) g.tube([[x + s * (w / 2 - 0.05), y - d * 0.42, z + d], [x + s * (w / 2 - 0.05), y - d * 0.75, z + 0.02]], 0.016, 4); }

  house(b, i) {
    const g = this.g, r = this.r; g.push().move(b.x, b.y, b.z).rotY(b.rot); const { w, d, floors } = b; const f0 = 2.75, f1 = 2.45, H = f0 + (floors - 1) * f1; const col = b.col ?? shade(r.pick(PLASTERS), r.r(0.92, 1.03)), paint = r.pick(PAINTS), wear = r.pick([10, 40, 70, 120, 190]); const style = b.style ?? (r.chance(0.27) ? 'timber' : r.chance(0.12) ? 'stone' : 'plaster'); const jet = style === 'timber' && floors > 1 ? 0.28 : 0; const tile = r.chance(0.2) ? TILES : SLATES; const wl = style === 'stone' ? { layer: L.RUBBLE, col: shade(0xf4eadb, r.r(0.85, 1.05)), flag: 0 } : { col, wear }; const sh = r.chance(0.68) ? paint : null; const frame = r.chance(0.75) ? 0xe8dfcc : 0x4a5b52;
    this.mat(L.RUBBLE, 0xe8dfd2); g.box(0, -5, 0, w + 0.16, 5.45, d + 0.16, { skip: 'd' });
    const faces = [{ a: 0, w, d, front: true }, { a: Math.PI / 2, w: d, d: w }, { a: Math.PI, w, d }, { a: -Math.PI / 2, w: d, d: w }];
    for (const fc of faces) for (let f = 0; f < floors; f++) {
      const up = f > 0, j = up ? jet : 0, fw = fc.w + 2 * j, y0 = f ? f0 + (f - 1) * f1 : 0, h = f ? f1 : f0; g.push().rotY(fc.a).move(0, y0, fc.d / 2 + j); const holes = [], wins = []; let door = null; const n = Math.max(1, Math.floor(fw / 2.05));
      const ww = r.r(0.82, 0.98), wh = up ? 1.32 : 1.38, y = up ? 0.72 : 0.85;
      if (fc.front && !up) { const shop = b.shop; const dx = shop ? -fw / 2 + 1 : (r.chance(0.5) ? -1 : 1) * (n > 1 ? fw / n / 2 * (n - 1) * (n === 2 ? 1 : r.chance(0.5) ? 0 : 1) : 0); door = [dx - 0.55, 0.36, dx + 0.55, 2.38]; holes.push(door); if (shop) { const o = [-fw / 2 + 2, 0.62, fw / 2 - 0.45, 2.2]; holes.push(o); wins.push([o, 1]); } else for (let k = 0; k < n; k++) { const x = (k + 0.5) / n * fw - fw / 2; if (Math.abs(x - dx) < 1.25) continue; const o = [x - ww / 2, y, x + ww / 2, y + wh]; holes.push(o); wins.push([o]); } } else { const dens = fc.front ? 1 : fc.a === Math.PI ? 0.8 : 0.5; for (let k = 0; k < n; k++) { if (!r.chance(dens)) continue; const x = (k + 0.5) / n * fw - fw / 2; const o = [x - ww / 2, y, x + ww / 2, y + wh]; holes.push(o); wins.push([o]); } }
      this.wall(fw, h, holes, { base: y0, ...wl, top: f === floors - 1 ? 95 : 235 }); if (style === 'timber' && up) this.timbers(fw, h, holes, OAK);
      if (style === 'timber' && jet && f === 1) { this.mat(L.TIMBER, DARK); g.box(0, -0.16, -0.06, fw, 0.18, 0.22, { skip: 'b' }); for (let k = 0; k <= Math.floor(fw / 0.7); k++) g.box(-fw / 2 + 0.1 + k * (fw - 0.2) / Math.floor(fw / 0.7), -0.3, -0.12, 0.13, 0.16, 0.34); }
      if (door) this.door(door, { col: r.pick(PAINTS), steps: 2, hood: r.chance(0.3) && !b.shop, lamp: b.lamp ?? r.chance(0.55) });
      for (const [o, big] of wins) this.window(o, big ? { cols: 5, rows: 3, paint, lit: 0.9 } : { shutters: sh, paint: frame, box: fc.front && up && r.chance(0.42), lit: fc.front ? 0.72 : 0.55, lintel: style === 'timber' && up ? null : STONE });
      if (fc.front && !up && b.shop) { this.awning(0.6, 2.72, 0.02, fw - 2.2, 1.15, b.shop.c1, b.shop.c2); this.sign(-fw / 2 + 0.15, 2.3, 0.05, b.shop.kind, b.shop.c1); }
      g.pop();
    }
    const W = w + 2 * jet, D = d + 2 * jet; if (style !== 'timber' && r.chance(0.65)) this.quoins(w, H, d); if (style === 'plaster' && floors > 1 && r.chance(0.5)) { this.mat(L.ASHLAR, STONE); g.box(0, f0 - 0.08, 0, w + 0.14, 0.15, d + 0.14, { bevel: 0.02 }); }
    const front = b.gableFront ?? (r.chance(0.26) && w < 7.4); const pitch = r.r(0.78, 0.92); g.push(); let gw = W, gd = D; if (front) { g.rotY(Math.PI / 2); gw = D; gd = W; } const cap = { base: H, ...wl }; const R_ = this.gable(gw, gd, H, pitch, { cols: tile, sag: r.r(0.02, 0.17), barge: r.chance(0.5) ? OAK : paint, lichen: this.rnd() }); this.gableEnd(gd, R_.rise, H, 1, gw / 2, cap); this.gableEnd(gd, R_.rise, H, -1, -gw / 2, cap);
    for (const e of [-1, 1]) if (r.chance(0.7)) { g.push().rotY(e * Math.PI / 2).move(0, H + 0.5, gw / 2 + 0.02); this.window([-0.36, 0, 0.36, 0.95], { cols: 2, rows: 2, paint: frame, lit: 0.6, shutters: r.chance(0.3) ? sh : null }); g.pop(); }
    if (!front && gd > 5.6) { const nd = r.pick([0, 1, 1, 2]); for (let k = 0; k < nd; k++) this.dormer((k - (nd - 1) / 2) * (gw / 2.2), H + 0.45, gd / 2 - 0.15, pitch, { col, tile, frame, wear }); }
    const ce = r.chance(0.5) ? 1 : -1; this.chimney(ce * (gw / 2 - 0.55), R_.top - 0.25, r.r(-0.3, 0.3), { kind: r.pick([0, 0, 1, 2]), pots: r.pick([1, 2, 3]), h: r.r(0.95, 1.5), w: r.r(0.7, 1.05), smoke: r.chance(0.42) }); if (gw > 7 && r.chance(0.5)) this.chimney(-ce * (gw / 2 - 0.55), R_.top - 0.3, 0, { kind: 0, pots: 2, h: 1, smoke: false });
    g.pop(); g.pop(); this.out.solids.push([b, H + R_.rise * 0.5]);
  }
  dormer(x, y, z, pitch, { col, tile, frame, wear }) {
    const g = this.g, w = 1.25, h = 1.15, dz = 0.35, dep = (h + 0.5) / Math.tan(pitch); g.push().move(x, y, z - dz); this.wall(w, h, [[-0.4, 0.12, 0.4, h - 0.1]], { col, wear, base: 6 }); this.window([-0.4, 0.12, 0.4, h - 0.1], { rows: 2, paint: frame, lintel: null, lit: 0.6 });
    this.mat(L.PLASTER, col, F.WALL, wear); for (const s of [-1, 1]) { const a = [s * w / 2, 0, 0], b = [s * w / 2, h, 0], c = [s * w / 2, h, -dep]; const i = g.v(...a, s, 0, 0, 0, 6, 200); g.v(...b, s, 0, 0, 0, 7, 200); g.v(...c, s, 0, 0, dep, 7, 200); s > 0 ? g.tri(i, i + 2, i + 1) : g.tri(i, i + 1, i + 2); }
    const p = 0.75, c = Math.cos(p), s = Math.sin(p), hw = w / 2 + 0.16, l = hw / c, ln = dep + 0.55; const top = h + (w / 2) * Math.tan(p); this.roofSlope([hw, h - 0.16 * Math.tan(p) + 0.05, 0.22], [0, 0, -1], [-c, s, 0], ln, l, { cols: tile, sw: 0.26, ex: 0.22, under: true }); this.roofSlope([-hw, h - 0.16 * Math.tan(p) + 0.05, 0.22 - ln], [0, 0, 1], [c, s, 0], ln, l, { cols: tile, sw: 0.26, ex: 0.22 }); this.ridge([0, top + 0.1, 0.24], [0, top + 0.1, -ln + 0.3], 0, tile === TILES ? 0xa05c3c : 0x8d6a55);
    this.mat(L.PLASTER, col, F.WALL, wear); const i = g.v(-w / 2, h, 0, 0, 0, 1, 0, 7); g.v(w / 2, h, 0, 0, 0, 1, w, 7); g.v(0, top, 0, 0, 0, 1, w / 2, 7.5, 160); g.tri(i, i + 1, i + 2); g.pop();
  }
}
export { SLATES, TILES, PAINTS, OAK, DARK, STONE, IRON };
