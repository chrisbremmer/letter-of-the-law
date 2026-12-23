// Everything that stands still: terrain, houses, landmarks, market, quay, trees.
import { Builder, MAT } from './geo.js';
import { rng, hex, lerp, smooth, clamp, mixc, shade, fbm, nearPath } from './util.js';
import { heightAt, terrainAt, streetAt, onPad, coastDist, STREETS, QUAY, PADS } from './land.js';

const { PLASTER, ROOF, WOOD, STONE, GLASS, CLOTH, GROUND, PLAIN, LAMP, METAL, ROCK } = MAT;
const PI = Math.PI;
export const PAL = {
  wall: [0xf4e3c1, 0xf0cf9a, 0xeab795, 0xe9d8c2, 0xdca58c, 0xf3ead6, 0xc9d3c0, 0xe8c27a, 0xbfd0d2, 0xf1dcc0],
  roof: [0xc9583a, 0xd46a43, 0xb84a38, 0xdb7d4c, 0xa8433b, 0xcb6248, 0x5f7288, 0x8a4a4e],
  shut: [0x2f6f73, 0x3f7a56, 0xb8473a, 0x2f4f78, 0xd79a33, 0x6d4a63, 0x4f8f92],
  stone: 0xc4b299, stoneD: 0xa3937f, wood: 0x8a5c3a, woodD: 0x5e3f2d, woodL: 0xb98a58, iron: 0x3b3a44,
};

export function buildTown() {
  const B = new Builder(11), r = rng(2024), lamps = [], smokes = [], feet = [], cards = [], emit = { sign: [] };
  const col = (c, j = 0.06) => shade(typeof c === 'number' ? hex(c) : c, 1 + (r() - 0.5) * 2 * j);
  const world = (x, y, z) => { const e = B.m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
  const lamp = (x, y, z, R = 8, I = 1, c = [1, 0.62, 0.27]) => { const p = world(x, y, z); lamps.push({ x: p[0], y: p[1], z: p[2], r: R, i: I, c }); };

  // ---------- foliage ----------
  const card = (x, y, z, nx, ny, nz, s, c, cell = 0) => cards.push(x, y, z, nx, ny, nz, c[0] / 255, c[1] / 255, c[2] / 255, s, r() * 6.28, cell, r() * 50);
  function clump(x, y, z, R, ry, n, size, dark, light, cell, cx = x, cy = y, cz = z, y0 = y - ry, y1 = y + ry) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, b = Math.acos(1 - 2 * t), a = i * 2.39996 + r() * 0.6, nx = Math.sin(b) * Math.cos(a), nz = Math.sin(b) * Math.sin(a), ny = Math.cos(b);
      if (ny < -0.55) continue;
      const k = r.range(0.72, 1.02), px = x + nx * R * k, py = y + ny * ry * k, pz = z + nz * R * k;
      let gx = px - cx, gy = (py - cy) * 1.1 + 0.25 * R, gz = pz - cz; const l = Math.hypot(gx, gy, gz) || 1;
      gx = gx / l * 0.55 + nx * 0.45; gy = gy / l * 0.55 + ny * 0.45; gz = gz / l * 0.55 + nz * 0.45; const m = Math.hypot(gx, gy, gz) || 1;
      card(px, py, pz, gx / m, gy / m, gz / m, size * r.range(0.8, 1.25), shade(mixc(dark, light, clamp(smooth(y0, y1, py) * 0.85 + r.range(-0.12, 0.2))), r.range(0.94, 1.06)), cell);
    }
  }
  const LEAF = {
    round: [0x3f6a45, 0x9db458, 0], olive: [0x5a7560, 0xaebd86, 2], pine: [0x244f49, 0x5f9058, 3], cypress: [0x234a45, 0x56835a, 3],
    coral: [0xa8455a, 0xf3a08a, 1], gold: [0xb06a2c, 0xf2bf4c, 0], lime: [0x5c8a3d, 0xc7cf5a, 1],
  };
  function tree(x, z, type = 'round', s = 1, y = null) {
    y = y ?? terrainAt(x, z); const [d, l, cell] = LEAF[type], D = hex(d), H = hex(l), bark = { col: col(0x7a5a46), mat: WOOD, dir: 1 };
    B.push().at(x, y - 0.2, z);
    if (type === 'cypress') {
      const h = 7.2 * s; B.limb([0, 0, 0], [0, 1.2, 0], 0.2, 0.16, 5, bark);
      for (let i = 0; i < 6; i++) { const t = i / 5; clump(x, y + 0.9 + h * (0.08 + 0.84 * t), z, lerp(0.95, 0.28, t * t) * s, h * 0.13, 24 - i * 2, 0.95 * s * lerp(1, 0.6, t), D, H, cell, x, y + h * 0.4, z, y, y + h * 1.1); }
    } else if (type === 'pine') {
      const h = 6.4 * s, lx = r.range(-0.9, 0.9), lz = r.range(-0.5, 0.5); B.limb([0, 0, 0], [lx * 0.4, h * 0.45, lz * 0.4], 0.27 * s, 0.2 * s, 6, bark); B.limb([lx * 0.4, h * 0.45, lz * 0.4], [lx, h * 0.86, lz], 0.2 * s, 0.12 * s, 6, bark);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(), q = i ? 1.55 * s : 0; B.limb([lx * 0.7, h * 0.68, lz * 0.7], [lx + Math.cos(a) * q, h * 0.92, lz + Math.sin(a) * q], 0.09 * s, 0.05, 4, bark); clump(x + lx + Math.cos(a) * q, y + h * (i ? 0.95 : 1.06), z + lz + Math.sin(a) * q, 1.25 * s, 0.62 * s, 24, 1.05 * s, D, H, cell, x + lx, y + h * 0.75, z + lz, y + h * 0.75, y + h * 1.18); }
    } else {
      const h = (type === 'olive' ? 1.9 : 2.7) * s, n = type === 'olive' ? 4 : 5; B.limb([0, 0, 0], [0.1, h * 0.75, 0], 0.26 * s, 0.17 * s, 6, bark);
      for (let i = 0; i < n; i++) { const a = i / (n - 1) * 6.28 + r(), q = i ? 1.02 * s : 0, yy = h + (i ? r.range(0, 0.6) : 1.2) * s; B.limb([0.1, h * 0.65, 0], [Math.cos(a) * q * 0.9, yy, Math.sin(a) * q * 0.9], 0.12 * s, 0.05, 4, bark);
        clump(x + Math.cos(a) * q, y + yy + 0.35 * s, z + Math.sin(a) * q, 1.12 * s, 0.92 * s, 30, 1.0 * s, D, H, cell, x, y + h + 0.6 * s, z, y + h - 0.7 * s, y + h + 2.3 * s); }
    }
    B.pop();
  }
  const bush = (x, z, s = 0.7, type = 'round', y = null) => { y = y ?? terrainAt(x, z); const [d, l, cell] = LEAF[type]; clump(x, y + 0.35 * s, z, 0.8 * s, 0.62 * s, 13, 0.85 * s, hex(d), hex(l), cell, x, y, z, y - 0.2, y + s); };
  function flowersLocal(x0, x1, y, z, n, c) { for (let i = 0; i < n; i++) { const p = world(lerp(x0, x1, (i + 0.5) / n) + r.range(-0.05, 0.05), y + r.range(0, 0.12), z + r.range(-0.03, 0.08)); const q = world(0, 0, 1), o = world(0, 0, 0); card(...p, (q[0] - o[0]) * 0.6, 0.75, (q[2] - o[2]) * 0.6, r.range(0.26, 0.4), i % 3 === 0 ? hex(0x5f8a48) : col(c, 0.1), 1); } }
  function vine(x, y0, y1, z, w, type = 'round') { const [d, l] = LEAF[type]; const n = Math.round((y1 - y0) * w * 5.5); const q = world(0, 0, 1), o = world(0, 0, 0), nx = q[0] - o[0], nz = q[2] - o[2];
    for (let i = 0; i < n; i++) { const t = Math.sqrt(r()), yy = lerp(y0, y1, t), p = world(x + (r() - 0.5) * w * (0.35 + 0.75 * t), yy, z + r.range(0.04, 0.22)); card(...p, nx * 0.75, 0.5, nz * 0.75, r.range(0.42, 0.72), shade(mixc(hex(d), hex(l), r() * 0.6 + t * 0.4), r.range(0.92, 1.08)), 1); } }

  // ---------- terrain ----------
  {
    const st = 0.62, x0 = -66, x1 = 66, z0 = -58, z1 = 34, nx = Math.round((x1 - x0) / st), nz = Math.round((z1 - z0) / st), H = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = terrainAt(x0 + i * st, z0 + j * st);
    const h = (i, j) => H[clamp(j, 0, nz) * (nx + 1) + clamp(i, 0, nx)], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1); 
    B._nm = { elements: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
    const vert = (i, j) => { const k = j * (nx + 1) + i; if (id[k] < 0) id[k] = B._vert([x0 + i * st, h(i, j), z0 + j * st], [h(i - 1, j) - h(i + 1, j), 2 * st, h(i, j - 1) - h(i, j + 1)], [255, 255, 255], 500, 500, 1000, 1000, 9, GROUND, 0, 0, 0); return id[k]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (Math.max(h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)) < -2.4) continue; const a = vert(i, j), b = vert(i, j + 1), c = vert(i + 1, j + 1), d = vert(i + 1, j); B.I.push(a, b, d, b, c, d); }
  }

  // ---------- parts ----------
  const W = (c = PAL.wood, j = 0.08) => ({ col: col(c, j), mat: WOOD });
  function windowAt(x, y, w, h, o = {}) {
    const fr = { col: o.frame ?? hex(0xf3e6cf), mat: WOOD }, t = 0.11, z = 0.09;
    B.quad([x - w / 2, y, 0.03], [x + w / 2, y, 0.03], [x + w / 2, y + h, 0.03], [x - w / 2, y + h, 0.03], { col: 0x3b5561, mat: GLASS, em: o.dark ? 0 : 1 });
    B.box(x, y + h, z / 2, w + t * 2, t, z, { ...fr, skip: 'kb' }); B.box(x - w / 2 - t / 2, y, z / 2, t, h, z, { ...fr, skip: 'kbt' }); B.box(x + w / 2 + t / 2, y, z / 2, t, h, z, { ...fr, skip: 'kbt' });
    B.box(x, y, 0.05, 0.055, h, 0.04, { ...fr, skip: 'kbt' }); B.box(x, y + h * 0.55, 0.05, w, 0.055, 0.04, { ...fr, skip: 'klr' });
    B.box(x, y - 0.14, 0.12, w + 0.36, 0.14, 0.26, { col: o.sill ?? hex(0xd9c6a6), mat: STONE, skip: 'k' });
    if (o.shut) for (const s of [-1, 1]) { B.push().at(x + s * (w / 2 + t), y, 0.06).ry(-s * r.range(0.08, 0.5)); B.box(s * w * 0.27, -0.02, 0.03, w * 0.52, h + 0.06, 0.07, { col: shade(o.shut, r.range(0.93, 1.06)), mat: WOOD, skip: 'k' }); B.pop(); }
    if (o.flowers) { B.box(x, y - 0.05, 0.3, w * 0.98, 0.24, 0.24, { col: hex(0x9c5f3c), mat: WOOD, skip: 'k' }); flowersLocal(x - w * 0.45, x + w * 0.45, y + 0.24, 0.32, 6, o.flowers); }
    if (o.arch) B.box(x, y + h + t, 0.06, w + 0.5, 0.16, 0.16, { col: hex(0xd9c6a6), mat: STONE, skip: 'k' });
  }
  function door(x, c, o = {}) {
    const w = o.w ?? 1.15, h = o.h ?? 2.2, sc = { col: hex(0xcdb898), mat: STONE, skip: 'kb' };
    B.box(x - w / 2 - 0.13, 0, 0.09, 0.26, h, 0.2, sc); B.box(x + w / 2 + 0.13, 0, 0.09, 0.26, h, 0.2, sc); B.box(x, h, 0.11, w + 0.66, 0.3, 0.26, sc);
    B.quad([x - w / 2, 0, 0.05], [x + w / 2, 0, 0.05], [x + w / 2, h, 0.05], [x - w / 2, h, 0.05], { col: c, mat: WOOD, dir: 1 });
    B.box(x - w * 0.22, h * 0.52, 0.06, w * 0.3, h * 0.36, 0.05, { col: shade(c, 1.15), mat: WOOD, skip: 'k' }); B.box(x + w * 0.22, h * 0.52, 0.06, w * 0.3, h * 0.36, 0.05, { col: shade(c, 1.15), mat: WOOD, skip: 'k' });
    B.ball(x + w * 0.34, h * 0.42, 0.12, 0.06, 0.06, 0.06, 5, { col: 0xe0b04a, mat: METAL });
    B.box(x, -0.3, 0.42, w + 0.9, 0.32, 0.8, { col: hex(0xcbb89b), mat: STONE });
  }
  function wallLamp(x, y, z = 0, R = 7) {
    const ir = { col: PAL.iron, mat: METAL }; B.limb([x, y + 0.3, z], [x, y + 0.42, z + 0.5], 0.035, 0.03, 4, ir); lantern(x, y - 0.22, z + 0.5, 0.8); lamp(x, y, z + 0.6, R, 0.9);
  }
  function lantern(x, y, z, s = 1) {
    B.push().at(x, y, z).sc(s); B.box(0, 0, 0, 0.24, 0.06, 0.24, { col: PAL.iron, mat: METAL, skip: '' }); B.box(0, 0.06, 0, 0.2, 0.34, 0.2, { col: 0xf6d58a, mat: LAMP, em: 1, taper: 1.3, skip: 'tb' });
    B.lathe([[0.24, 0.4], [0.08, 0.56], [0, 0.66]], 4, { col: PAL.iron, mat: METAL }); B.pop();
  }
  function slope(eL, eR, rL, rR, c, o = {}) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), L = d(eL, eR), H = d(eL, rL), n = Math.max(2, Math.round(H / 0.72)), sN = Math.max(1, Math.round(L / 2.4)), seed = (r() * 255) | 0, lift = o.lift ?? 0.09;
    const sag = o.sag ?? H * 0.055, dip = o.dip ?? L * 0.014;
    const e1 = [eR[0] - eL[0], eR[1] - eL[1], eR[2] - eL[2]], e2 = [rL[0] - eL[0], rL[1] - eL[1], rL[2] - eL[2]]; let nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...nn); nn = nn.map((q) => q / l);
    const P = (t, s, up) => { const p = [0, 1, 2].map((i) => lerp(lerp(eL[i], eR[i], s), lerp(rL[i], rR[i], s), t) + nn[i] * up); p[1] -= sag * Math.sin(PI * t) + dip * Math.sin(PI * s) * t; return p; };
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, cc = shade(c, 1 + (r() - 0.5) * 0.09);
      for (let j = 0; j < sN; j++) { const s0 = j / sN, s1 = (j + 1) / sN, a = P(t0, s0, lift), b = P(t0, s1, lift);
        B.quad(a, b, P(t1, s1, 0.015), P(t1, s0, 0.015), { col: cc, mat: o.mat ?? ROOF, seed: (seed + i * 7) & 255, ou: s0 * L, W: L });
        B.quad(P(t0, s0, -0.03), P(t0, s1, -0.03), b, a, { col: shade(cc, 0.8), mat: PLAIN, seed, ou: s0 * L, W: L }); } }
    B.quad(P(1, 0, -0.06), P(1, 1, -0.06), P(0, 1, -0.06), P(0, 0, -0.06), { col: hex(PAL.woodD), mat: WOOD });
  }
  // Ridge runs along x. inset > 0 gives a hip.
  function roof(w, d, y, rise, c, o = {}) {
    const ov = o.ov ?? 0.5, og = o.og ?? 0.42, X = w / 2 + og, Z = d / 2 + ov, yE = y - (rise / (d / 2)) * ov * 0.75, yR = y + rise, xR = o.hip ? Math.max(0.05, w / 2 - rise * 0.62) : X;
    slope([-X, yE, Z], [X, yE, Z], [-xR, yR, 0], [xR, yR, 0], c, o); slope([X, yE, -Z], [-X, yE, -Z], [xR, yR, 0], [-xR, yR, 0], c, o);
    if (o.hip) { slope([X, yE, Z], [X, yE, -Z], [xR, yR, 0], [xR, yR, 0], c, { ...o, dip: 0 }); slope([-X, yE, -Z], [-X, yE, Z], [-xR, yR, 0], [-xR, yR, 0], c, { ...o, dip: 0 }); }
    else for (const s of [-1, 1]) for (const q of [-1, 1]) B.limb([s * (X - 0.02), yE - 0.02, q * Z], [s * (X - 0.02), yR - 0.06, 0], 0.09, 0.09, 4, { col: o.barge ?? hex(0xefe0c2), mat: WOOD, round: false });
    const n = Math.max(2, Math.round(xR * 2 / 0.7)), dip = o.dip ?? (X * 2) * 0.014;
    for (let i = 0; i < n; i++) { const a = -xR + 2 * xR * i / n, b = -xR + 2 * xR * (i + 1) / n, f = (q) => yR + 0.05 - dip * Math.sin(PI * (q + xR) / (2 * xR)); B.limb([a, f(a), 0], [b + 0.05, f(b) - 0.02, 0], 0.17, 0.14, 5, { col: shade(c, r.range(0.86, 1.1)), mat: PLAIN, round: false }); }
    return { yR, yE };
  }
  const gable = (x, s, d, y, rise, c, m = PLASTER) => (s > 0 ? B.tri([x, y, d / 2], [x, y, -d / 2], [x, y + rise, 0], { col: c, mat: m }) : B.tri([x, y, -d / 2], [x, y, d / 2], [x, y + rise, 0], { col: c, mat: m }));
  function chimney(x, y, z, h, c = 0xc9b296) {
    B.box(x, y, z, 0.8, h, 0.62, { col: col(c), mat: STONE }); B.box(x, y + h, z, 1.0, 0.18, 0.8, { col: col(c), mat: STONE, skip: '' });
    for (const s of [-0.2, 0.2]) B.cyl(x + s, y + h + 0.18, z, 0.13, 0.1, 0.42, 6, { col: 0xb5573b, mat: PLAIN, top: 0x3a2a2a });
    if (r() < 0.3) smokes.push(world(x, y + h + 0.7, z));
  }
  function dormer(x, y, z, c, wall, shut) {
    B.push().at(x, y, z); B.box(0, 0, -0.9, 1.5, 1.35, 1.8, { col: wall, mat: PLASTER, skip: 'bk' }); B.quad([-0.75, 1.35, 0], [0.75, 1.35, 0], [0, 2.1, 0], [0, 2.1, 0], { col: wall, mat: PLASTER });
    windowAt(0, 0.25, 0.75, 0.95, { shut: null });
    slope([-1, 1.16, -2], [-1, 1.16, 0.3], [0, 2.2, -2], [0, 2.2, 0.3], c, { sag: 0.02, dip: 0 });
    slope([1, 1.16, 0.3], [1, 1.16, -2], [0, 2.2, 0.3], [0, 2.2, -2], c, { sag: 0.02, dip: 0 }); B.pop();
  }
  function awning(x, y, w, d, drop, cA, cB, o = {}) {
    const n = Math.max(3, Math.round(w / 0.45)), seg = 3;
    for (let i = 0; i < n; i++) { const a = x - w / 2 + w * i / n, b = x - w / 2 + w * (i + 1) / n, c = i % 2 ? cA : cB, f = (t) => [y - drop * t - 0.12 * Math.sin(PI * t), 0.02 + d * t];
      for (let k = 0; k < seg; k++) { const [y0, z0] = f(k / seg), [y1, z1] = f((k + 1) / seg); B.quad([a, y1, z1], [b, y1, z1], [b, y0, z0], [a, y0, z0], { col: c, mat: CLOTH, double: true, swayTop: 0.12 * k / seg, sway: 0.12 * (k + 1) / seg, seed: i * 17 & 255 }); }
      const [y1, z1] = f(1); B.quad([a, y1 - 0.24, z1 + 0.02], [b, y1 - 0.24, z1 + 0.02], [b, y1, z1], [a, y1, z1], { col: shade(c, 0.94), mat: CLOTH, double: true, sway: 0.25, swayTop: 0.12 }); B.tri([a, y1 - 0.24, z1 + 0.02], [(a + b) / 2, y1 - 0.42, z1 + 0.02], [b, y1 - 0.24, z1 + 0.02], { col: shade(c, 0.94), mat: CLOTH, double: true, sway: 0.3 }); }
  }
  function hangSign(x, y, z, c, shape) {
    const ir = { col: PAL.iron, mat: METAL }; B.limb([x, y + 0.9, z], [x, y + 0.9, z + 1.15], 0.04, 0.04, 4, ir); B.limb([x, y + 0.45, z], [x, y + 0.9, z + 0.7], 0.03, 0.03, 4, ir);
    B.box(x, y, z + 0.75, 0.09, 0.78, 0.85, { col: c, mat: WOOD, skip: '' }); const w = hex(0xf6e6c0);
    for (const s of [-1, 1]) { const X = x + s * 0.07; if (shape === 'fish') { B.ball(X, y + 0.4, z + 0.72, 0.03, 0.13, 0.26, 7, { col: w }); B.ball(X, y + 0.4, z + 1.0, 0.03, 0.12, 0.07, 5, { col: w }); } else if (shape === 'bread') B.ball(X, y + 0.4, z + 0.75, 0.05, 0.16, 0.27, 7, { col: 0xe7a94e }); else if (shape === 'boot') { B.box(X, y + 0.18, z + 0.72, 0.05, 0.42, 0.18, { col: w, skip: '' }); B.box(X, y + 0.18, z + 0.84, 0.05, 0.16, 0.34, { col: w, skip: '' }); } else goose(X, y + 0.14, z + 0.72, 0.5, w, 0.05); }
  }
  function goose(x, y, z, s, c, flat = 1) { B.push().at(x, y, z).sc(s * flat, s, s); B.ball(0, 0.42, 0, 0.34, 0.3, 0.55, 8, { col: c }); B.limb([0, 0.5, 0.35], [0, 1.05, 0.5], 0.13, 0.09, 6, { col: c }); B.ball(0, 1.1, 0.56, 0.13, 0.13, 0.19, 6, { col: c }); B.limb([0, 1.08, 0.7], [0, 1.05, 0.92], 0.07, 0.03, 5, { col: 0xe88a2e }); B.pop(); }

  // ---------- house ----------
  function house(o) {
    const { x, z, rot = 0, w = 6, d = 5.4, fl = 2, wall, rc, shut } = o, y = o.y ?? heightAt(x + Math.sin(rot) * (d / 2 + 1), z + Math.cos(rot) * (d / 2 + 1)) + 0.12, fh = 2.75, jet = o.jet ?? 0;
    feet.push({ x, z, w, d, rot }); B.push().at(x, y, z).ry(rot + r.range(-0.012, 0.012)); B.rz(r.range(-0.012, 0.012));
    B.box(0, -5, 0, w + 0.34, 5.35, d + 0.34, { col: col(PAL.stone), mat: STONE });
    // where the hill falls away, the cellar becomes another storey
    { const g = [0, 1, 2, 3].map((q) => { const a = rot + q * PI / 2, k = (q % 2 ? w : d) / 2 + 0.7; return y - heightAt(x + Math.sin(a) * k, z + Math.cos(a) * k); }); let lv = 0;
      while (Math.max(...g) > 2.35 + lv * 2.7 && lv < 2) { const yb = -2.45 - lv * 2.7; B.box(0, yb, 0, w + 0.38, 2.6, d + 0.38, { col: lv ? hex(0xcdb99c) : shade(o.wall2 ?? wall, 0.97), mat: lv ? STONE : PLASTER, skip: 'bt' }); B.box(0, yb + 2.55, 0, w + 0.55, 0.2, d + 0.55, { col: hex(0xcdb390), mat: PLAIN, skip: '' });
        for (let q = 0; q < 4; q++) if (g[q] > 2.35 + lv * 2.7) { const fw = q % 2 ? d : w, n = Math.max(1, Math.round((fw - 0.7) / 1.95)); B.push().ry(q * PI / 2).at(0, yb, (q % 2 ? w : d) / 2 + 0.19); for (let i = 0; i < n; i++) windowAt(-fw / 2 + fw / n * (i + 0.5), 0.9, 0.86, 1.15, { shut: r() < 0.8 ? shut : null, arch: true }); B.pop(); } lv++; } }
    const flo = r() < 0.55 ? r.pick([0xe5533d, 0xf2a93b, 0xe8739a, 0xf5e6d0]) : null;
    let top = 0.3;
    for (let f = 0; f < fl; f++) { const W2 = w + jet * f * 2, D2 = d + jet * f * 2, wc = f === 0 && o.stoneBase ? hex(0xcdb99c) : f && o.wall2 ? o.wall2 : wall;
      B.box(0, top, 0, W2, fh, D2, { col: wc, mat: f === 0 && o.stoneBase ? STONE : PLASTER, skip: jet && f ? 't' : 'bt', col2: shade(wc, 0.985) });
      if (f) B.box(0, top - 0.12, 0, W2 + 0.14, 0.22, D2 + 0.14, { ...W(o.timber ? PAL.woodD : 0xcdb390), skip: '' });
      for (let q = 0; q < 4; q++) { const fw = q % 2 ? D2 : W2, fz = q % 2 ? W2 / 2 : D2 / 2; if (o.blind?.includes(q)) continue;
        B.push().ry(q * PI / 2).at(0, top, fz); const n = Math.max(1, Math.round((fw - 0.7) / (o.bay ?? 1.95))), sp = fw / n, di = q === 0 && f === 0 ? Math.floor(n / 2) - (n % 2 ? 0 : r() < 0.5 ? 1 : 0) : -1;
        if (o.timber && f) { const T = { col: hex(PAL.woodD), mat: WOOD, skip: 'kb' }; for (let i = 0; i <= n; i++) B.box(clamp(-fw / 2 + i * sp, -fw / 2 + 0.12, fw / 2 - 0.12), 0.1, 0.03, 0.22, fh - 0.2, 0.12, T); B.box(0, 0.62, 0.025, fw, 0.16, 0.1, T); B.box(0, fh - 0.26, 0.03, fw, 0.22, 0.12, T);
          for (const s of [-1, 1]) if (n > 1) B.limb([s * (fw / 2 - 0.15), 0.7, 0.03], [s * (fw / 2 - sp * 0.55), 0.12, 0.03], 0.08, 0.08, 4, { ...T, round: false }); }
        if (q === 0 && f === 0 && o.shop) { door(-w * 0.27, shut, {}); const sw = w * 0.46; windowAt(w * 0.17, 0.65, sw, 1.5, { frame: shut, dark: 0 }); B.box(w * 0.17, 0, 0.1, sw + 0.3, 0.55, 0.2, { col: shut, mat: WOOD }); awning(w * 0.1, 2.72, w * 0.86, 1.5, 0.62, o.shop[0], o.shop[1]); hangSign(-w / 2 + 0.25, 2.6, 0, shut, o.sign ?? 'bread'); lamp(w * 0.15, 1.6, 1.2, 6.5, 0.8); }
        else for (let i = 0; i < n; i++) { const wx = -fw / 2 + sp * (i + 0.5);
          if (i === di) { door(wx, shut); if (r() < 0.6) wallLamp(wx + 1.05, 2.1, 0, 6.5); continue; }
          if (q === 2 && r() < 0.5) continue; if (q % 2 && r() < 0.16) continue; const hh = f === 0 ? 1.3 : f === fl - 1 && fl > 2 ? 1.05 : 1.4;
          windowAt(wx, 0.85, 0.86, hh, { shut: r() < 0.85 ? shut : null, flowers: f && flo && r() < 0.7 ? flo : null, arch: f === 0 }); }
        if (o.vine && q === o.vine[0] && f === 0) vine((o.vine[1] ?? -0.3) * fw, 0, fl * fh * 0.86, 0, 2.4, o.vine[2] ?? 'round');
        B.pop(); }
      top += fh; }
    // corner stones
    if (!o.timber) for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < fl * 4; i++) { const l = i % 2 ? 0.5 : 0.32; B.box(sx * (w / 2 - l / 2 + 0.05), 0.35 + i * 0.68, sz * (d / 2 - (0.82 - l) / 2 + 0.05), l, 0.4, 0.82 - l, { col: col(0xd8c6a8), mat: PLASTER, skip: 'bt' }); }
    const W2 = w + jet * (fl - 1) * 2, D2 = d + jet * (fl - 1) * 2, along = o.ridge === 'z', rw = along ? D2 : W2, rd = along ? W2 : D2, rise = (rd / 2) * (o.pitch ?? 1.02), wt = o.wall2 && fl > 1 ? o.wall2 : wall;
    B.push(); if (along) B.ry(PI / 2);
    const R = roof(rw, rd, top, rise, rc, { hip: o.hip });
    if (!o.hip) for (const s of [-1, 1]) { gable(s * rw / 2, s, rd, top, rise, wt); B.push().ry(s * PI / 2).at(0, top, rw / 2); if (rise > 2.2) windowAt(0, 0.55, 0.62, 0.85, { shut: r() < 0.5 ? shut : null }); B.pop(); }
    if (o.dormer) for (const dx of rw > 6.6 ? [-rw * 0.25, rw * 0.25] : [0]) dormer(dx, top + 0.25, rd / 2 - 0.25, rc, wt, shut);
    if (o.chim !== false && o.chim !== 0) chimney((o.chim ?? r.sign()) * rw * 0.3, top + rise * 0.42, -rd * 0.14, rise * 0.58 + 0.75);
    B.pop(); B.pop();
    return { top, y };
  }

  // ---------- props ----------
  const barrel = (x, y, z, s = 1, c = 0x9a6a40) => { B.push().at(x, y, z).sc(s); const cc = col(c, 0.1); B.lathe([[0.3, 0], [0.4, 0.28], [0.42, 0.5], [0.4, 0.72], [0.31, 1]], 9, { col: cc, mat: WOOD, dir: 1 }); B.lathe([[0.31, 0.97], [0, 0.95]], 9, { col: shade(cc, 1.15), mat: WOOD }); for (const q of [0.18, 0.76]) B.lathe([[0.395, q], [0.42, q + 0.03], [0.41, q + 0.1]], 9, { col: PAL.iron, mat: METAL }); B.pop(); };
  const crate = (x, y, z, s = 0.8, rot = 0, c = PAL.woodL) => { B.push().at(x, y, z).ry(rot); const o = { col: col(c, 0.1), mat: WOOD }; B.box(0, 0.03, 0, s, s * 0.8, s, o); for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(a * s * 0.47, 0, b * s * 0.47, 0.12, s * 0.86, 0.12, { col: shade(o.col, 0.82), mat: WOOD }); B.box(0, s * 0.72, 0, s * 1.06, 0.1, s * 1.06, { col: shade(o.col, 1.08), mat: WOOD, skip: '' }); B.pop(); };
  const sack = (x, y, z, s = 1, c = 0xd9c08c) => B.ball(x, y + 0.34 * s, z, 0.38 * s, 0.42 * s, 0.32 * s, 8, { col: col(c), mat: CLOTH, lump: 0.12 });
  const heap = (x, y, z, w, d, c, sz = 0.13, n = 16) => { for (let i = 0; i < n; i++) { const u = r() - 0.5, v = r() - 0.5, h = (1 - Math.max(Math.abs(u), Math.abs(v)) * 2) * 0.2; B.ball(x + u * w, y + h + sz * 0.4, z + v * d, sz, sz * 0.92, sz, 6, { col: col(c, 0.12) }); } };
  const tray = (x, y, z, w, d, c, sz, n) => { B.push().at(x, y, z).rx(0.3); B.box(0, 0, 0, w, 0.18, d, { col: col(0xa87848), mat: WOOD }); heap(0, 0.16, 0, w * 0.84, d * 0.8, c, sz, n); B.pop(); };
  const basket = (x, y, z, s, c, sz = 0.11) => { B.push().at(x, y, z).sc(s); B.lathe([[0.26, 0], [0.38, 0.34], [0.41, 0.38]], 9, { col: col(0xc39a5a), mat: WOOD }); heap(0, 0.3, 0, 0.5, 0.5, c, sz, 11); B.pop(); };
  function stall(x, z, rot, cA, cB, goods, o = {}) {
    B.push().at(x, heightAt(x, z), z).ry(rot); const w = o.w ?? 3.4, d = 2, p = W(PAL.woodL); feet.push({ x, z, w: w + 0.6, d: d + 0.8, rot, prop: true });
    for (const sx of [-1, 1]) { B.limb([sx * w / 2, 0, d / 2 - 0.1], [sx * w / 2, 2.25, d / 2 - 0.1], 0.07, 0.06, 5, p); B.limb([sx * w / 2, 0, -d / 2], [sx * w / 2, 2.95, -d / 2], 0.07, 0.06, 5, p); }
    B.push().at(0, 3.0, -d / 2 - 0.15); awning(0, 0, w + 0.7, d + 0.75, 0.85, cA, cB); B.pop();
    B.box(0, 0, 0.35, w - 0.1, 0.85, 1.05, { col: shade(cA, 0.95), mat: CLOTH }); B.box(0, 0.85, 0.35, w + 0.12, 0.09, 1.25, { ...p, skip: '' });
    goods.forEach((g, i) => tray(-w / 2 + (i + 0.5) * w / goods.length, 0.97, 0.4, w / goods.length - 0.1, 0.95, g[0], g[1] ?? 0.13, g[2] ?? 20));
    lantern(w / 2 - 0.35, 1.75, d / 2 + 0.1, 0.8); lamp(w * 0.2, 1.9, 0.8, 6.5, 0.85); basket(w / 2 + 0.35, 0, 0.9, 1.1, goods[0][0]); if (r() < 0.6) crate(-w / 2 - 0.35, 0, 0.5, 0.7, 0.3); B.pop();
  }
  function lampPost(x, z, y = null, R = 10) {
    y = y ?? heightAt(x, z); const ir = { col: 0x32414a, mat: METAL }; B.push().at(x, y, z); B.lathe([[0.26, 0], [0.24, 0.3], [0.11, 0.42], [0.075, 1.4], [0.1, 1.45], [0.065, 1.55], [0.055, 3.2]], 7, ir); B.limb([-0.34, 2.95, 0], [0.34, 2.95, 0], 0.035, 0.035, 4, ir); lantern(0, 3.2, 0, 1.45); lamp(0, 3.6, 0, R, 1.15); B.pop();
  }
  function bench(x, z, rot) { B.push().at(x, heightAt(x, z), z).ry(rot); const w = W(PAL.woodL); B.box(0, 0.42, 0, 1.8, 0.1, 0.45, { ...w, skip: '' }); for (const s of [-0.7, 0.7]) B.box(s, 0, 0, 0.14, 0.42, 0.4, w); B.pop(); }
  function table(x, z, y = null, c = PAL.woodL) { B.push().at(x, y ?? heightAt(x, z), z); const w = W(c); B.cyl(0, 0.78, 0, 0.72, 0.72, 0.09, 12, { ...w }); B.cyl(0, 0, 0, 0.13, 0.1, 0.78, 6, w); for (const a of [0.4, 2.5, 4.4]) B.cyl(Math.cos(a) * 0.35, 0.87, Math.sin(a) * 0.35, 0.09, 0.1, 0.2, 7, { col: 0xd9a441, mat: METAL, top: 0xfff2d4 }); B.pop(); }
  function catenary(a, b, sag, n, fn) { for (let i = 0; i <= n; i++) { const t = i / n; fn([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)], t, i); } }
  function bunting(a, b, sag = 1, cs = [0xd9523c, 0xf4e7cb, 0x2f7f86, 0xe9ac3c]) {
    const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = Math.round(L / 0.62); let prev = null;
    catenary(a, b, sag, n, (p, t, i) => { if (prev) { B.limb(prev, p, 0.022, 0.022, 3, { col: 0x6b5a4a, round: false }); const m = [lerp(prev[0], p[0], 0.5), lerp(prev[1], p[1], 0.5) - 0.62, lerp(prev[2], p[2], 0.5)], q = (k) => [lerp(prev[0], p[0], k), lerp(prev[1], p[1], k), lerp(prev[2], p[2], k)]; B.quad(m, m, q(0.92), q(0.08), { col: cs[i % cs.length], mat: CLOTH, sway: 0.7, swayTop: 0.02, double: true }); } prev = p; });
  }
  function laundry(a, b, sag = 0.5) {
    const L = Math.hypot(a[0] - b[0], a[2] - b[2]), n = Math.max(3, Math.round(L / 1)); let prev = null; const cs = [0xf6efdf, 0xe9d4c0, 0x9fc0c4, 0xd98a6c, 0xf0e2b8, 0xf6efdf];
    catenary(a, b, sag, n, (p, t, i) => { if (prev) { B.limb(prev, p, 0.018, 0.018, 3, { col: 0xb8a890, round: false }); const q = (k, dy) => [lerp(prev[0], p[0], k), lerp(prev[1], p[1], k) - dy, lerp(prev[2], p[2], k)], h = r.range(0.7, 1.25); if (r() < 0.9) B.quad(q(0.12, h), q(0.86, h), q(0.86, 0.02), q(0.12, 0.02), { col: col(r.pick(cs)), mat: CLOTH, double: true, sway: 0.8, swayTop: 0.03 }); } prev = p; });
  }
  function rock(x, y, z, s, c = 0xa8957e) { B.ball(x, y, z, s * r.range(0.8, 1.3), s * r.range(0.55, 0.9), s * r.range(0.8, 1.3), 8, { col: col(c, 0.12), mat: ROCK, lump: 0.28 }); }

  // ================= LAYOUT =================
  const wallC = () => hex(r.pick(PAL.wall)), roofC = () => hex(r.pick(PAL.roof)), shutC = () => hex(r.pick(PAL.shut));
  const CREAM = hex(0xf8ecd2), CORAL = hex(0xd9523c), TEAL = hex(0x2f7f86), MUST = hex(0xe9ac3c), NAVY = hex(0x34507c), GREEN = hex(0x4c8a5a), PLUM = hex(0x86465e);

  // market row, facing the square
  house({ x: -24.3, z: -7.6, y: 2.1, w: 5.4, d: 5.6, fl: 2, wall: hex(0xc9d3c0), rc: hex(0xb84a38), shut: hex(0xd79a33), ridge: 'z', vine: [0, 0.4, 'round'] });
  house({ x: -14.2, z: -7.4, y: 2.1, w: 6, d: 6, fl: 3, wall: hex(0xeab795), rc: hex(0xc9583a), shut: TEAL, shop: [CORAL, CREAM], sign: 'fish', ridge: 'z', chim: -1 });
  house({ x: -8, z: -7.6, y: 2.1, w: 5.9, d: 5.6, fl: 2, wall: hex(0xf3ead6), rc: hex(0x5f7288), shut: hex(0xb8473a), timber: true, jet: 0.22, shop: [MUST, CREAM], sign: 'bread', dormer: true });
  house({ x: 5.2, z: -8, y: 2.1, w: 6.2, d: 6, fl: 3, wall: hex(0xe8c27a), rc: hex(0xd46a43), shut: hex(0x2f4f78), shop: [TEAL, CREAM], sign: 'boot', dormer: true, vine: [1, 0, 'coral'] });
  house({ x: 11.6, z: -8, y: 2.1, w: 5.8, d: 6, fl: 2, wall: hex(0xbfd0d2), rc: hex(0xb84a38), shut: hex(0xb8473a), ridge: 'z', timber: true, jet: 0.2, chim: 1 });

  // ---- The Goose tavern on the quay corner ----
  {
    const x = 23.4, z = -0.6; house({ x, z, y: 2.1, w: 9.4, d: 6.6, fl: 2, wall: hex(0xcdb99c), wall2: hex(0xf6e4bd), rc: hex(0xa8433b), shut: hex(0x3f7a56), stoneBase: true, timber: true, jet: 0.32, dormer: true, pitch: 1.12, chim: -1, bay: 1.8 });
    house({ x: 29.6, z: 1.2, y: 2.1, w: 4.8, d: 5, fl: 1, wall: hex(0xf6e4bd), rc: hex(0xcb6248), shut: hex(0x3f7a56), hip: true, chim: 1 });
    B.push().at(x, 2.1, z + 3.3); awning(-2.1, 2.95, 4, 1.9, 0.6, GREEN, CREAM); awning(3, 2.95, 3.0, 1.9, 0.6, GREEN, CREAM); wallLamp(-0.05, 2.35, 0.2, 9); wallLamp(4.5, 2.35, 0.2, 9);
    B.limb([-4.9, 5.3, 0.3], [-4.9, 5.3, 2.3], 0.07, 0.06, 5, { col: PAL.iron, mat: METAL }); B.box(-4.9, 3.3, 1.45, 0.14, 1.75, 1.6, { col: hex(0x2d5f55), mat: WOOD, skip: '' }); for (const s of [-1, 1]) goose(-4.9 + s * 0.1, 3.5, 1.35, 1.12, hex(0xfaf0d8), 0.08); B.pop();
    for (const [tx, tz] of [[19.6, 5.2], [22.8, 6.0], [26.1, 5.2]]) { table(tx, tz); for (const a of [0.3, 2.4, 4.5]) B.cyl(tx + Math.cos(a) * 1.15, 2.04, tz + Math.sin(a) * 1.15, 0.26, 0.24, 0.48, 8, W(PAL.wood)); }
    barrel(28.2, 2.04, 4.6); barrel(29.0, 2.04, 4.9); barrel(28.6, 3.04, 4.7, 0.95); for (let i = 0; i < 6; i++) lamp(19 + i * 1.7, 3.6, 4.4, 5, 0.35);
    catenary([18.7, 5.2, 3.2], [28.2, 5.0, 3.2], 0.5, 9, (p) => { B.ball(p[0], p[1] - 0.15, p[2], 0.13, 0.15, 0.13, 6, { col: 0xf7c35c, mat: LAMP, em: 1 }); });
  }
  // ---- granary with hoist ----
  {
    B.push().at(-23.2, 2.1, 2.4).ry(PI / 2); feet.push({ x: -23.2, z: 2.4, w: 7, d: 8.6, rot: PI / 2 });
    B.box(0, -2, 0, 7.2, 3.6, 8.8, { col: hex(0xbfae95), mat: STONE }); B.box(0, 1.6, 0, 7, 5.0, 8.6, { col: hex(0xa9633f), mat: WOOD, dir: 0 });
    B.push().ry(PI / 2); roof(8.6, 7, 6.6, 4.4, hex(0xdb7d4c), { ov: 0.7 }); gable(4.3, 1, 7, 6.6, 4.4, hex(0x9a5838), WOOD); gable(-4.3, -1, 7, 6.6, 4.4, hex(0x9a5838), WOOD); B.pop();
    B.push().at(0, 0, 4.32); B.box(0, 0, 0.05, 2.6, 2.7, 0.16, { col: hex(0x5b3a2c), mat: WOOD }); for (const s of [-1, 1]) { B.push().at(s * 1.3, 0, 0.1).ry(-s * 1.0); B.box(s * 0.65, 0, 0.04, 1.3, 2.65, 0.1, { col: hex(0x3f7a72), mat: WOOD, skip: '' }); B.pop(); }
    B.box(0, 4.0, 0.05, 1.7, 1.9, 0.12, { col: hex(0x3a2a26), mat: WOOD }); B.box(0, 3.85, 0.4, 2.2, 0.14, 0.9, W()); B.limb([0, 8.6, -0.6], [0, 8.6, 1.9], 0.13, 0.1, 5, W(PAL.woodD)); B.limb([0, 8.5, 1.7], [0, 5.2, 1.7], 0.025, 0.025, 3, { col: 0xd8c08c }); sack(0, 4.5, 1.7, 1.15); wallLamp(2.2, 2.6, 0, 8); B.pop();
    for (const [a, b, s] of [[2.4, 5.4, 1], [2.9, 5.0, 1.1], [2.1, 4.9, 1.05], [2.5, 5.1, 1]]) sack(a, s === 1 && b === 5.1 ? 0.55 : 0, b, s); B.pop();
  }

  // ---- courthouse ----
  {
    const cx = 5, cz = -37.8, y = 17; B.push().at(cx, y, cz).sc(0.86); feet.push({ x: cx, z: cz, w: 15, d: 9.8, rot: 0 }); const LS = hex(0xfdf0d6), LS2 = hex(0xe8d4b0), VERD = hex(0x4fa08f);
    B.box(0, -6, 0, 17.4, 7.0, 10.4, { col: LS2, mat: STONE }); for (let i = 0; i < 5; i++) B.box(0, 0, 5.2 + 0.35 * (5 - i) + 1.6, 9.5 + (5 - i) * 0.5, 0.2 * (i + 1), 0.7 * 1 + 3.2 * (i === 4 ? 1 : 0.2), { col: shade(LS2, 1.04 + (i % 2) * 0.03), mat: PLASTER });
    B.box(0, 1, 0, 16, 7.2, 9, { col: LS, mat: PLASTER, skip: 'bt' }); B.box(0, 8.1, 0, 17, 0.5, 10, { col: LS2, mat: PLASTER, skip: '' }); B.box(0, 4.4, 0, 16.3, 0.26, 9.3, { col: LS2, mat: PLASTER, skip: '' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(sx * 7.7, 1, sz * 4.2, 1.0, 7.1, 1.0, { col: LS2, mat: STONE });
    B.push(); roof(16.4, 9.4, 8.6, 3.2, hex(0x5d7f8c), { hip: true, ov: 0.55, sag: 0.1 }); B.pop();
    // portico
    B.box(0, 0.9, 6.0, 9.6, 0.2, 3.6, { col: LS2, mat: PLASTER }); for (let i = 0; i < 6; i++) { const px = -4 + i * 1.6; B.push().at(px, 1.1, 7.1); B.box(0, 0, 0, 0.95, 0.25, 0.95, { col: LS2, mat: PLASTER }); B.lathe([[0.43, 0.25], [0.36, 0.45], [0.38, 2.4], [0.31, 5.2], [0.44, 5.5]], 10, { col: LS, mat: PLASTER, dir: 1 }); B.box(0, 5.5, 0, 0.98, 0.22, 0.98, { col: LS2, mat: PLASTER, skip: '' }); B.pop(); }
    B.box(0, 6.8, 5.9, 9.9, 0.9, 3.7, { col: LS, mat: PLASTER, skip: '' }); B.tri([-5.2, 7.7, 7.75], [5.2, 7.7, 7.75], [0, 10.1, 7.75], { col: hex(0xe7cf9f), mat: PLASTER });
    slope([-5.5, 7.6, 2], [-5.5, 7.6, 8.1], [0, 10.35, 2], [0, 10.35, 8.1], hex(0x5d7f8c), { sag: 0, dip: 0 }); slope([5.5, 7.6, 8.1], [5.5, 7.6, 2], [0, 10.35, 8.1], [0, 10.35, 2], hex(0x5d7f8c), { sag: 0, dip: 0 });
    // scales of justice on the pediment
    const G = { col: 0xdca53a, mat: METAL }; B.limb([0, 7.9, 7.85], [0, 9.3, 7.85], 0.07, 0.05, 5, G); B.limb([-1.1, 8.95, 7.85], [1.1, 9.1, 7.85], 0.05, 0.05, 4, G); for (const s of [-1, 1]) { B.limb([s * 1.1, 9.02 + s * 0.07, 7.85], [s * 1.1, 8.3 + s * 0.07, 7.85], 0.02, 0.02, 3, G); B.ball(s * 1.1, 8.25 + s * 0.07, 7.85, 0.42, 0.13, 0.1, 8, G); }
    B.push().at(0, 1.1, 4.5); door(0, hex(0x7c2f35), { w: 1.9, h: 3.3 }); for (const s of [-1, 1]) wallLamp(s * 1.9, 2.9, 0, 9); B.pop();
    for (let q = 0; q < 4; q++) { B.push().ry(q * PI / 2).at(0, 1, q % 2 ? 8 : 4.5); const xs = q === 0 ? [-6.3, 6.3] : q === 2 ? [-6, -3, 0, 3, 6] : [-2.6, 0, 2.6]; for (const wx of xs) { windowAt(wx, 0.8, 1.1, 1.9, { sill: LS2, arch: true }); windowAt(wx, 4.0, 1.1, 2.0, { sill: LS2, arch: true }); } B.pop(); }
    // clock tower
    B.push().at(0, 8.2, -0.6); B.box(0, 0, 0, 4.6, 7.4, 4.6, { col: LS, mat: PLASTER, skip: 'b', taper: 0.96 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(sx * 2.15, 0, sz * 2.15, 0.6, 7.4, 0.6, { col: LS2, mat: STONE, taper: 0.96 }); B.box(0, 7.3, 0, 5.3, 0.45, 5.3, { col: LS2, mat: PLASTER, skip: '' });
    for (let q = 0; q < 4; q++) { B.push().ry(q * PI / 2).at(0, 4.9, 2.28); B.push().rx(PI / 2); B.cyl(0, 0, 0, 1.6, 1.6, 0.2, 20, { col: hex(0xc2963f), mat: METAL }); B.cyl(0, 0.2, 0, 1.36, 1.36, 0.04, 20, { col: hex(0xfff3d6), mat: PLAIN, top: hex(0xfff3d6), em: 0.85 }); B.pop();
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; B.box(Math.sin(a) * 1.12, Math.cos(a) * 1.12 - 0.06, 0.26, 0.09, 0.16, 0.03, { col: 0x3a2f3c, skip: 'k' }); } B.limb([0, 0, 0.29], [0.55, 0.55, 0.29], 0.07, 0.03, 4, { col: 0x3a2f3c }); B.limb([0, 0, 0.31], [-0.25, 1.02, 0.31], 0.055, 0.025, 4, { col: 0x3a2f3c });
      B.at(0, -4.2, -0.02); windowAt(0, 0.3, 0.9, 1.7, { arch: true, sill: LS2 }); B.pop(); }
    // belfry and copper dome
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(sx * 1.7, 7.75, sz * 1.7, 0.7, 2.7, 0.7, { col: LS, mat: PLASTER }); B.box(0, 7.75, 0, 3.2, 0.2, 3.2, { col: LS2, mat: PLASTER }); B.lathe([[0.72, 8.5], [0.66, 8.7], [0.42, 9.4], [0.3, 9.9], [0, 10.0]], 10, { col: 0xb8862f, mat: METAL }); B.box(0, 10.4, 0, 4.7, 0.35, 4.7, { col: LS2, mat: PLASTER, skip: '' });
    B.lathe([[2.45, 10.75], [2.4, 11.3], [2.05, 12.3], [1.3, 13.3], [0.55, 13.9], [0.42, 14.5], [0.5, 14.7], [0.12, 15.2], [0.05, 17]], 12, { col: VERD, mat: PLASTER, dir: 1 }); B.ball(0, 16.4, 0, 0.26, 0.26, 0.26, 8, { col: 0xf0bd45, mat: METAL }); B.patch(7, 2, (u, v) => [0.05 + u * 2.5, 17 + v * 1.15 + Math.sin(u * 5) * 0.08 * u - (v - 0.5) * u * 0.25, Math.sin(u * 6) * 0.22 * u], { col: CORAL, mat: CLOTH, double: true, swayf: (u) => u }); B.limb([0, 16, 0], [0, 18.1, 0], 0.05, 0.04, 4, G); lamp(0, 9, 0, 9, 0.8); B.pop();
    for (const s of [-1, 1]) { B.limb([s * 5.7, 1, 6.4], [s * 5.7, 6.4, 6.4], 0.07, 0.05, 5, W(PAL.woodL)); B.quad([s * 5.7, 3.6, 6.4], [s * 5.7 + 1.35, 3.4, 6.4], [s * 5.7 + 1.35, 6.2, 6.4], [s * 5.7, 6.3, 6.4], { col: s > 0 ? CORAL : TEAL, mat: CLOTH, double: true, sway: 0.5 }); }
    B.pop();
    lampPost(-3.2, -29.2, 17, 11); lampPost(14, -29, 17, 11); bench(-5, -31.5, 1.2); for (const s of [-1, 1]) { bush(cx + s * 7.2, -31.4, 1.0, 'lime', 17); bush(cx + s * 6, -31.2, 0.8, 'round', 17); }
  }

  // ---- lighthouse ----
  {
    const x = 45, z = 18.5; B.push().at(x, 4.2, z); feet.push({ x, z, w: 6, d: 6, rot: 0 });
    B.lathe([[3.1, -4], [2.9, 0.7]], 14, { col: hex(0xb7a68e), mat: STONE }); B.lathe([[2.9, 0.7], [0, 0.75]], 14, { col: hex(0xd0bfa3), mat: STONE });
    const bands = 5, H = 11.5; for (let i = 0; i < bands; i++) { const a = i / bands, b = (i + 1) / bands; B.lathe([[lerp(2.05, 1.25, a), 0.7 + H * a], [lerp(2.05, 1.25, b), 0.7 + H * b]], 16, { col: i % 2 ? hex(0xcf4a38) : hex(0xf9eed8), mat: PLASTER, dir: 0 }); }
    B.lathe([[1.25, 12.2], [1.85, 12.5], [1.85, 12.7], [0, 12.7]], 16, { col: 0x34454d, mat: METAL, hard: true }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; B.limb([Math.cos(a) * 1.75, 12.7, Math.sin(a) * 1.75], [Math.cos(a) * 1.75, 13.35, Math.sin(a) * 1.75], 0.03, 0.03, 3, { col: 0x34454d }); } B.lathe([[1.72, 13.32], [1.8, 13.38], [1.72, 13.44]], 16, { col: 0x34454d });
    B.lathe([[0.95, 12.7], [0.95, 14.3]], 10, { col: 0xffe7a6, mat: LAMP, em: 1 }); B.lathe([[1.3, 14.25], [1.1, 14.7], [0.5, 15.3], [0.1, 15.6], [0.05, 16.3]], 12, { col: 0xcf4a38, mat: PLASTER });
    B.push().at(0, 0.7, 2.0); door(0, TEAL); B.pop(); for (let i = 0; i < 3; i++) { B.push().ry(0.7 * i - 0.3).at(0, 4 + i * 2.6, 1.78 - i * 0.19); windowAt(0, 0, 0.55, 0.9, { arch: true }); B.pop(); }
    lamp(0, 13.4, 0, 16, 1.1, [1, 0.8, 0.45]); lamp(1.2, 2.6, 3.2, 8, 0.8); B.pop();
    house({ x: 49.2, z: 13.2, rot: -0.5, w: 4.6, d: 4, fl: 1, wall: hex(0xf3ead6), rc: hex(0x5f7288), shut: CORAL });
  }
  // ---- windmill body (sails are animated elsewhere) ----
  {
    const x = -47.5, z = -21.5; B.push().at(x, 11.8, z).ry(0.75); feet.push({ x, z, w: 6, d: 6, rot: 0 }); B.lathe([[2.75, -2], [2.6, 1.6]], 12, { col: hex(0xbfae95), mat: STONE }); B.lathe([[2.5, 1.6], [1.75, 8.2]], 12, { col: hex(0xfaf0da), mat: PLASTER }); B.lathe([[2.75, 1.55], [2.75, 1.75], [2.4, 1.8]], 12, { col: PAL.woodD, mat: WOOD });
    B.lathe([[2.2, 8.0], [2.0, 8.6], [1.3, 9.9], [0.5, 10.7], [0, 10.9]], 12, { col: hex(0x8a4a4e), mat: ROOF }); B.push().at(0, 0, 2.55); door(0, hex(0x2f6f73)); wallLamp(1.2, 2.1, -0.1, 7); B.pop(); B.push().at(0, 5, 2.07); windowAt(0, 0, 0.7, 1, { shut: TEAL }); B.pop(); B.limb([0, 8.8, 1], [0, 8.9, 2.9], 0.2, 0.16, 6, W(PAL.woodD)); B.pop();
  }

  // ---- quay ----
  {
    const { x0, x1, z0, z1, y } = QUAY, cap = { col: hex(0xd3c1a4), mat: STONE };
    B.box((x0 + x1) / 2, -3.4, (z0 + z1) / 2, x1 - x0, y + 3.4 - 0.02, z1 - z0, { col: hex(0xad9b83), mat: STONE, skip: 'bt' });
    B._nm = { elements: [1, 0, 0, 0, 1, 0, 0, 0, 1] }; { const nx = 60, nz = 6; const base = B.nv; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) B._vert([lerp(x0, x1, i / nx), y, lerp(z0, z1, j / nz)], [0, 1, 0], [255, 255, 255], 500, 500, 1000, 1000, 9, GROUND, 0, 0, 0); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; B.I.push(a, a + nx + 1, a + 1, a + nx + 1, a + nx + 2, a + 1); } }
    for (let i = 0, n = 34; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n); B.box((a + b) / 2, y - 0.25, z1 - 0.12, b - a - 0.03, 0.42, 0.8, { ...cap, col: col(0xd8c7aa, 0.09), wonk: 0.05, skip: 'bk' }); }
    for (let i = 0; i < 12; i++) { const bx = [-26, -21.4, -16.8, -12.2, -7.6, -3.8, 4.4, 6.4, 11, 15.6, 20.2, 24.8][i]; B.push().at(bx, y + 0.12, z1 - 0.55); B.lathe([[0.2, 0], [0.16, 0.35], [0.25, 0.42], [0.25, 0.55], [0, 0.62]], 8, { col: 0x39424c, mat: METAL }); B.pop(); }
    for (const sx of [-9.5, 13.5]) for (let i = 0; i < 9; i++) B.box(sx, y - 0.22 * (i + 1) - 2, z1 + 0.18 + i * 0.32, 2.6, 2, 0.36, { col: col(0xb7a68c), mat: STONE });
    for (let i = 0; i < 26; i++) B.ball(r.range(x0, x1), r.range(-0.1, 0.5), z1 + 0.05, r.range(0.4, 1), r.range(0.1, 0.25), 0.1, 6, { col: col(0x55714f), mat: PLAIN });
    // jetties
    for (const [jx, len] of [[-18.5, 13], [2.5, 11]]) { for (let i = 0; i < len / 0.42; i++) B.box(jx + r.range(-0.05, 0.05), y - 0.75, z1 + 0.2 + i * 0.42, 2.5 + r.range(-0.12, 0.12), 0.13, 0.36, { ...W(0xa98158, 0.12), skip: '' }); for (let i = 0; i <= len / 2.6; i++) for (const s of [-1, 1]) { const zz = z1 + 0.5 + i * 2.6; B.limb([jx + s * 1.25, -3, zz], [jx + s * 1.25, y + (i % 2 ? -0.3 : 0.35), zz], 0.17, 0.15, 6, W(PAL.woodD)); } lampPost(jx + 1.0, z1 + len - 0.5, y - 0.62, 9); }
    // crane
    B.push().at(15.6, y, 9.2).ry(-0.35); B.box(0, 0, 0, 1.9, 0.35, 1.9, W(PAL.woodD)); B.limb([0, 0.3, 0], [0, 4.6, 0], 0.24, 0.18, 6, W(PAL.wood)); B.limb([0, 3.9, 0], [0, 6.3, 4.1], 0.17, 0.11, 5, W(PAL.wood)); B.limb([0, 1.6, 0], [0, 5.1, 2.1], 0.1, 0.09, 5, W(PAL.wood)); B.limb([0, 4.6, 0], [0, 6.2, 3.9], 0.03, 0.03, 3, { col: 0xd8c08c }); B.limb([0, 6.2, 4.0], [0, 3.6, 4.0], 0.025, 0.025, 3, { col: 0xd8c08c }); crate(0, 2.75, 4.0, 0.95); B.cyl(-0.45, 1.1, 0, 0.3, 0.3, 0.9, 8, W()); B.pop();
    // cargo, nets, pots
    for (const [px, pz, s, a] of [[8.2, 8.6, 1, 0.1], [9.3, 8.4, 0.9, 0.4], [8.6, 9.6, 0.8, 0.8], [-12.6, 9.8, 0.95, 0.2], [-13.6, 9.3, 0.85, 0.5], [-25, 9.3, 0.9, 0.3], [18.4, 9.9, 0.9, 0.2], [-3.4, 10, 0.8, 0.5]]) crate(px, y, pz, s, a); crate(8.7, y + 0.9, 8.6, 0.8, 0.5); crate(-13.1, y + 0.8, 9.5, 0.75, 0.9);
    for (const [px, pz] of [[10.6, 9.3], [11.4, 8.8], [-14.9, 10], [-15.6, 9.4], [-26.2, 8.6], [19.6, 10.3], [-2.4, 10.2], [-6.6, 10.4]]) barrel(px, y, pz, r.range(0.9, 1.1)); barrel(11, y + 0.98, 9.05, 0.92);
    for (const [px, pz] of [[-20.6, 9.6], [-21.8, 9.9], [-21.2, 9]]) { B.push().at(px, y, pz).ry(r() * 3); B.lathe([[0.5, 0], [0.5, 0.3], [0.3, 0.55], [0, 0.6]], 8, { col: col(0xb98a58), mat: WOOD }); B.pop(); } B.ball(-23.2, y + 0.18, 9.8, 1.15, 0.34, 0.8, 12, { col: 0x5b7f7a, mat: CLOTH, lump: 0.2 }); for (let i = 0; i < 7; i++) B.ball(-23.2 + r.range(-1, 1), y + 0.4, 9.8 + r.range(-0.6, 0.6), 0.11, 0.11, 0.11, 6, { col: 0xe2703a });
    for (const lx of [-27, -21.6, -16, -10.8, -5.4, 9.8, 15, 20.4, 25.6]) lampPost(lx, 10.4, y, 10);
    basket(-7.6, y, 9.8, 1.2, 0x9fb7bd, 0.1); basket(-8.5, y, 10.1, 1.1, 0xb8cbd0, 0.1);
  }
  // breakwater
  { const pts = [[48, 23], [45, 30], [38, 36], [30, 38.5]]; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); B.push().at((ax + bx) / 2, -3, (az + bz) / 2).ry(Math.atan2(bx - ax, bz - az)); B.box(0, 0, 0, 3.2, 4.4, L + 0.9, { col: hex(0xbfae95), mat: STONE }); B.box(1.35, 4.4, 0, 0.5, 0.6, L, { col: hex(0xd0bfa3), mat: STONE }); B.pop(); for (let k = 0; k < 13; k++) { const t = r(), px = lerp(ax, bx, t), pz = lerp(az, bz, t), nx = (bz - az) / L, nz = -(bx - ax) / L, s = r() < 0.68 ? -1 : 1; rock(px + nx * -s * r.range(2, 3.4), r.range(-0.5, 0.35), pz + nz * -s * r.range(2, 3.4), r.range(0.7, 1.4)); } } lampPost(30.8, 38.2, 1.4, 10); }

  // ---- market square ----
  stall(-10.6, -1.0, 0.12, CORAL, CREAM, [[0xd8412f, 0.14], [0xe98a2f, 0.15], [0x7fa644, 0.15]]);
  stall(-5.9, -1.5, -0.06, TEAL, CREAM, [[0x9bb6bf, 0.12, 22], [0xb9ced2, 0.11, 22]]);
  stall(6.8, -1.5, 0.05, MUST, CREAM, [[0xd99a4a, 0.17, 12], [0xc77f38, 0.15, 14], [0xe6b468, 0.14, 14]]);
  stall(11.6, -1.0, -0.14, PLUM, CREAM, [[0x6f4a7c, 0.12], [0xe4c04e, 0.14], [0xb3c25c, 0.13]]);
  stall(-13.6, 4.4, 0.55, GREEN, CREAM, [[0xf0c04a, 0.13], [0xdb5a3b, 0.13], [0xf2e2bd, 0.13]], { w: 3 });
  stall(12.6, 4.2, -0.5, CORAL, MUST, [[0xe9d9b0, 0.2, 9], [0xe2b456, 0.18, 10]], { w: 3 });
  { // fountain with the founder pointing sternly out to sea
    B.push().at(0.4, 2.0, 1.6); feet.push({ x: 0.4, z: 1.6, w: 4.6, d: 4.6, rot: 0, prop: true }); B.lathe([[2.5, 0], [2.4, 0.18]], 8, { col: hex(0xc9b698), mat: STONE }); B.lathe([[2.4, 0.18], [0, 0.18]], 8, { col: hex(0xd3c1a4), mat: STONE }); B.lathe([[1.95, 0.18], [2.0, 0.8], [2.1, 0.9], [2.1, 0.98], [1.78, 0.98], [1.75, 0.6]], 8, { col: hex(0xdccaac), mat: STONE, hard: true }); B.lathe([[1.76, 0.74], [0, 0.76]], 8, { col: hex(0x58a7a8), mat: PLAIN }); B.lathe([[0.62, 0.6], [0.55, 1.9], [0.75, 2.0], [0.75, 2.2], [0, 2.2]], 8, { col: hex(0xd3c1a4), mat: STONE, hard: true });
    const v = { col: hex(0x5c9a87), mat: PLAIN }; for (const s of [-1, 1]) { B.limb([s * 0.16, 2.3, s * 0.12], [s * 0.13, 3.05, 0], 0.11, 0.14, 7, v); B.ball(s * 0.16, 2.27, s * 0.12 + 0.1, 0.12, 0.09, 0.22, 7, v); } B.lathe([[0.42, 2.78], [0.36, 2.95], [0.28, 3.2], [0.36, 3.7], [0.3, 3.95], [0.12, 4.05]], 12, { ...v, dir: 1, wave: 0.06, waven: 5 }); B.ball(0, 4.25, 0, 0.21, 0.25, 0.22, 8, v); B.lathe([[0.42, 4.38], [0.22, 4.42], [0.18, 4.68], [0, 4.7]], 8, v); B.limb([0.3, 3.75, 0.05], [0.55, 3.8, 0.85], 0.12, 0.08, 5, v); B.limb([-0.3, 3.75, 0], [-0.42, 3.15, 0.1], 0.12, 0.09, 5, v); B.pop(); }
  B.box(-0.6, 2.0, 6.9, 1.5, 0.5, 1.3, { ...W(PAL.woodL), skip: 'b' }); B.push().at(0.35, 2, 7.75); lantern(0, 0, 0, 1.2); lamp(0, 0.75, 0.15, 7, 0.75); B.pop(); // the crier's box and his footlight
  lampPost(-4.6, 4.8, 2.0, 11); lampPost(5.4, 4.6, 2.0, 11); lampPost(-16.6, -2.6, 2, 9); lampPost(15.8, -1.2, 2, 9);
  crate(-8.2, 2, -0.4, 0.7, 0.4); crate(9.2, 2, -0.6, 0.75, 0.2); basket(9.3, 2, 0.6, 1.2, 0xd8412f); basket(-8.4, 2, 0.7, 1.1, 0x7fa644); sack(14.4, 2, -2.2); sack(14.9, 2, -1.7, 0.9); barrel(-3.4, 2, -3.2); barrel(-2.6, 2, -3.5, 0.92);
  bunting([-11.2, 9.4, -4.2], [5, 9.2, -4.8], 2.2); bunting([5, 9.0, -4.8], [15.8, 5.2, -1.2], 1.0); bunting([-14, 9.2, -4.2], [-4.6, 5.4, 4.8], 1.1); bunting([5.4, 5.4, 4.6], [18.7, 6.2, 2.6], 1.0);
  // hand cart
  B.push().at(3.9, 2, 7.7).ry(0.7); B.box(0, 0.62, 0, 1.3, 0.12, 2, { ...W(), skip: '' }); for (const s of [-1, 1]) { B.box(s * 0.62, 0.74, 0, 0.08, 0.34, 2, { ...W(0x3f7a72), skip: '' }); B.push().at(s * 0.76, 0.55, -0.2).rz(PI / 2); B.lathe([[0.55, -0.05], [0.6, -0.05], [0.6, 0.05], [0.5, 0.05]], 12, { ...W(PAL.woodD), hard: true }); B.pop(); for (let i = 0; i < 4; i++) { const a = i * PI / 4; B.limb([s * 0.76, 0.55 - Math.sin(a) * 0.52, -0.2 - Math.cos(a) * 0.52], [s * 0.76, 0.55 + Math.sin(a) * 0.52, -0.2 + Math.cos(a) * 0.52], 0.03, 0.03, 4, W(PAL.woodD)); } B.limb([s * 0.5, 0.7, 0.9], [s * 0.42, 0.25, 2.1], 0.05, 0.04, 4, W()); } heap(0, 0.72, 0, 1, 1.6, 0xe0813a, 0.17, 26); B.pop();

  // ---- chapel on the headland, and the vines below it ----
  {
    const y = terrainAt(-50.5, -8) + 0.4, wh = hex(0xfdf3dd); house({ x: -50.5, z: -9.5, y, rot: 0.55, w: 4.4, d: 7.4, fl: 1, wall: wh, rc: hex(0x4f7480), shut: hex(0x34507c), ridge: 'z', pitch: 1.5, chim: 0, bay: 2.4 });
    B.push().at(-52.6, y, -13).ry(0.55); feet.push({ x: -52.6, z: -13, w: 3, d: 3, rot: 0.55 }); B.box(0, -4, 0, 2.5, 12, 2.5, { col: wh, mat: PLASTER, skip: 'b', taper: 0.95 }); B.box(0, 7.9, 0, 2.8, 0.25, 2.8, { col: hex(0xe8d4b0), mat: PLASTER, skip: '' }); for (const q of [0, 1, 2, 3]) { B.push().ry(q * PI / 2).at(0, 5.6, 1.24); B.box(0, 0, 0, 0.85, 1.6, 0.06, { col: 0x4a3a4c, mat: WOOD }); B.pop(); }
    B.lathe([[1.95, 8.1], [1.5, 8.7], [0.15, 11.6], [0, 11.8]], 4, { col: hex(0x4f7480), mat: ROOF }); B.limb([0, 11.6, 0], [0, 12.9, 0], 0.06, 0.05, 4, { col: 0xdca53a, mat: METAL }); B.limb([-0.4, 12.4, 0], [0.4, 12.4, 0], 0.05, 0.05, 4, { col: 0xdca53a, mat: METAL }); B.pop();
    feet.push({ x: -40.6, z: -10.6, w: 13, d: 11, rot: -0.35, prop: true });
    for (let i = 0; i < 7; i++) for (let j = 0; j < 14; j++) { const u = (j - 6.5) * 0.92, v = (i - 3) * 1.65, x = -40.6 + Math.cos(-0.35) * u + Math.sin(-0.35) * v, z = -10.6 - Math.sin(-0.35) * u + Math.cos(-0.35) * v; if (streetAt(x, z, 0.5)) continue; bush(x, z, r.range(0.78, 0.95), 'lime'); if (j % 3 === 0) { const yy = terrainAt(x, z); B.limb([x, yy, z], [x, yy + 1.15, z], 0.06, 0.05, 4, W(PAL.woodD)); } }
  }

  // ---- houses along the streets ----
  const hits = (x, z, w, d, rot, m = 0.35) => {
    const pts = []; for (const u of [-1, -0.33, 0.33, 1]) for (const v of [-1, 0, 1]) pts.push([x + Math.cos(rot) * u * (w / 2 + m) + Math.sin(rot) * v * (d / 2 + m), z - Math.sin(rot) * u * (w / 2 + m) + Math.cos(rot) * v * (d / 2 + m)]);
    for (const p of pts) { if (streetAt(p[0], p[1], 0.15) || onPad(p[0], p[1], 0.3) || coastDist(p[0], p[1]) < 1.6) return true;
      for (const f of feet) { const dx = p[0] - f.x, dz = p[1] - f.z, c = Math.cos(f.rot), s = Math.sin(f.rot), a = dx * c - dz * s, b = dx * s + dz * c; if (Math.abs(a) < f.w / 2 + 0.25 && Math.abs(b) < f.d / 2 + 0.25) return true; } }
    for (const f of feet) if (Math.hypot(f.x - x, f.z - z) < (Math.min(w, d) + Math.min(f.w, f.d)) / 2) return true;
    return false;
  };
  let count = 0;
  const townhouse = (x, z, rot, w, d, small) => { const wl = wallC(), fl = r() < 0.2 ? 3 : small || r() < 0.24 ? (r() < 0.5 ? 1 : 2) : 2, tm = r() < 0.26, sc = shutC(), up = smooth(-8, -34, z);
    // roofs cool toward the hilltop, so the eye climbs from warm quay to grey-blue court
    const rc = hex(r() < 0.12 + up * 0.36 ? r.pick([0x5f7288, 0x6d7f8a, 0x7a5a68, 0x4f7480]) : r.pick([0xc9583a, 0xd46a43, 0xb84a38, 0xdb7d4c, 0xa8433b, 0xcb6248, 0xd98a52]));
    house({ x, z, rot, w, d, fl, wall: wl, rc, shut: sc, timber: tm, jet: tm ? 0.18 : 0, ridge: r() < 0.42 ? 'z' : 'x', hip: r() < 0.14, dormer: r() < 0.3, stoneBase: r() < 0.25, vine: r() < 0.3 ? [r.pick([0, 1]), r.range(-0.35, 0.35), r.pick(['round', 'coral', 'round', 'lime'])] : null, pitch: r.range(0.9, 1.2), shop: !small && r() < 0.15 ? [hex(r.pick([0xd9523c, 0x2f7f86, 0xe9ac3c])), CREAM] : null, sign: r.pick(['fish', 'boot', 'bread']) }); count++; };
  for (const s of STREETS) { if (s.dirt && s.name !== 'mill') continue;
    for (const side of [1, -1]) for (let i = 1; i < s.pts.length - 1; i++) {
      const a = s.pts[i - 1], b = s.pts[i + 1], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz), nx = -tz / l * side, nz = tx / l * side, rot = Math.atan2(-nx, -nz);
      for (const [w0, d0] of [[r.range(5.4, 6.6), 5.2], [r.range(4.4, 5.2), 4.8], [3.9, 4.3]]) { const off = s.w / 2 + d0 / 2 + r.range(0.45, 0.8), x = s.pts[i][0] + nx * off, z = s.pts[i][1] + nz * off; if (hits(x, z, w0, d0, rot, 0.08)) continue; townhouse(x, z, rot, w0, d0, w0 < 5); break; }
    } }
  // second rows, filling the slopes behind the street fronts
  for (let i = 0; i < 1500 && count < 60; i++) { const x = r.range(-41, 44), z = r.range(-40, -10); let near = null; for (const s of STREETS) { if (s.dirt) continue; const n = nearPath(s.pts, x, z); if (!near || n.d < near.d) near = n; } if (near.d > 13) continue; const rot = Math.atan2(near.px - x, near.pz - z), w0 = r.range(4.2, 5.8), d0 = r.range(4.2, 5); if (hits(x, z, w0, d0, rot, 0.25)) continue; townhouse(x, z, rot, w0, d0, true); }

  // ---- steps, low walls, street lamps ----
  const nearHouse = (x, z, m) => feet.some((f) => { const dx = x - f.x, dz = z - f.z, c = Math.cos(f.rot), s = Math.sin(f.rot); return Math.abs(dx * c - dz * s) < f.w / 2 + m && Math.abs(dx * s + dz * c) < f.d / 2 + m; });
  for (const s of STREETS) { let since = 0;
    for (let i = 1; i < s.pts.length; i++) { const a = s.pts[i - 1], b = s.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = (b[2] - a[2]) / L, an = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (Math.abs(g) > 0.4 && !s.dirt && !onPad(mx, mz, 0.6)) { const n = Math.max(1, Math.round(Math.abs(b[2] - a[2]) / 0.2)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; B.push().at(lerp(a[0], b[0], t), lerp(a[2], b[2], t) - 0.42, lerp(a[1], b[1], t)).ry(an); B.box(0, 0, 0, s.w * 0.94, 0.52, L / n + 0.05, { col: col(0xdccaac, 0.07), mat: PLASTER, wonk: 0.03 }); B.pop(); } }
      for (const sd of [-1, 1]) { const nx = Math.cos(an) * sd, nz = -Math.sin(an) * sd, o = s.w / 2 + 0.28, x = mx + nx * o, z = mz + nz * o; if (s.dirt || nearHouse(x, z, 0.55) || streetAt(x, z, 0.1) || onPad(x, z, 0.2)) continue; const y = (a[2] + b[2]) / 2;
        B.push().at(x, y, z).ry(an).rx(-Math.atan(g)); B.box(0, -1.6, 0, 0.44, 2.45, L + 0.12, { col: col(0xc7b59a), mat: STONE }); B.box(0, 0.85, 0, 0.58, 0.14, L + 0.14, { col: col(0xdccaac), mat: PLASTER, skip: '' }); B.pop(); if (r() < 0.22) { const h = r.pick(['round', 'coral', 'lime', 'olive']); bush(x + nx * 0.8, z + nz * 0.8, r.range(0.8, 1.2), h); } }
      since += L; if (since > 9 && !s.dirt) { const sd = r.sign(); for (const q of [sd, -sd]) { const x = mx + Math.cos(an) * q * (s.w / 2 - 0.3), z = mz - Math.sin(an) * q * (s.w / 2 - 0.3); if (nearHouse(x, z, 0.3) || onPad(x, z, 0)) continue; lampPost(x, z, (a[2] + b[2]) / 2 - 0.1, 9.5); since = 0; break; } }
    } }
  // laundry between neighbours across the narrow streets
  { let n = 0; for (let i = 0; i < feet.length && n < 9; i++) for (let j = i + 1; j < feet.length && n < 9; j++) { const a = feet[i], b = feet[j]; if (a.prop || b.prop) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 8.4 || d > 11.5) continue; const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; if (!streetAt(mx, mz, -0.4) || r() < 0.3) continue; const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, y = Math.max(heightAt(mx, mz) + 4.6, 0); laundry([a.x + ux * 2.9, y, a.z + uz * 2.9], [b.x - ux * 2.9, y + r.range(-0.3, 0.3), b.z - uz * 2.9]); n++; } }

  // ---- trees and scrub ----
  const free = (x, z, m) => !nearHouse(x, z, m) && !streetAt(x, z, m) && !onPad(x, z, m) && coastDist(x, z) > 1.2 && terrainAt(x, z) > 1.6;
  let nt = 0; for (let i = 0; i < 2600 && nt < 150; i++) { const x = r.range(-58, 57), z = r.range(-50, 20), wood = fbm(x * 0.05 + 4, z * 0.05 + 2), inTown = Math.abs(x + 1) < 36 && z < 0; if (!free(x, z, inTown ? 0.9 : 1.4) || (!inTown && wood < 0.43 && r() < 0.75)) continue; if (cardsNear(x, z, inTown ? 2.2 : 1.9)) continue; const e = coastDist(x, z); tree(x, z, e < 9 && r() < 0.65 ? 'pine' : r.pick(inTown ? ['cypress', 'round', 'olive', 'coral', 'cypress', 'round', 'lime', 'cypress'] : ['pine', 'round', 'olive', 'cypress', 'round', 'round', 'olive']), r.range(0.8, 1.25)); spots.push([x, z]); nt++; }
  for (let i = 0; i < 420; i++) { const x = r.range(-58, 57), z = r.range(-50, 20); if (free(x, z, 0.5)) bush(x, z, r.range(0.4, 1), r.pick(['round', 'olive', 'lime', 'round', 'olive', 'coral'])); }
  for (const [x, z, t, s] of [[-17.8, 5.2, 'round', 1.05], [16.2, -3.6, 'olive', 1], [-28.6, 3.4, 'pine', 1.1], [32.4, 5.6, 'coral', 1.05]]) tree(x, z, t, s, 2);
  // ---- shore rocks ----
  for (let i = 0; i < 1500; i++) { const x = r.range(-64, 62), z = r.range(-20, 30), d = coastDist(x, z); if (d > 1.2 || d < -3.2 || (x > -30 && x < 29 && z > 5) || (x < -30 && x > -47 && z > 8 && r() < 0.93)) continue; if (r() < 0.42) rock(x, r.range(-0.6, 0.5) + Math.max(0, d) * 0.6, z, r.range(0.5, 1.7)); }

  // ---- islets on the horizon ----
  for (const [ix, iz, s] of [[-84, -92, 0.75], [30, -104, 0.9], [41, -101, 0.5]]) { for (let i = 0; i < 9; i++) rock(ix + r.range(-7, 7) * s, r.range(-0.8, 0.8), iz + r.range(-2.5, 2.5) * s, r.range(1.6, 3.4) * s, 0x9a8f80); for (let i = 0; i < 6; i++) tree(ix + r.range(-5, 5) * s, iz + r.range(-1.5, 1.5) * s, r.pick(['pine', 'cypress', 'pine']), r.range(0.8, 1.3) * s, 1.6 * s); }

  function cardsNear(x, z, d) { return spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < d); }
  return { geo: B.geometry(), tris: B.I.n / 3, cards: new Float32Array(cards), lamps, smokes, feet, houses: count };
}
const spots = [];
