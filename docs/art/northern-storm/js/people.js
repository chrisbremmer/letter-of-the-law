// Townsfolk: modelled from lofts, skinned to a 12 bone rig, posed on the CPU, drawn in one call.
import * as THREE from 'three';
import { Geo, L } from './geo.js';
import { rng, shade, blend, hex, clamp, mix, smooth } from './util.js';
import { PAL as P } from './buildings.js';
import { barrel, crate, fishHeap } from './props.js';
import { groundY } from './world.js';

const NB = 12, PEL = 0, TOR = 1, HEAD = 2, UAL = 3, FAL = 4, UAR = 5, FAR = 6, THL = 7, SHL = 8, THR = 9, SHR = 10, PROP = 11;
const J = { pel: [0, 0.92, 0], tor: [0, 1.0, 0], neck: [0, 1.5, 0], sh: [0.218, 1.4, 0], el: 1.13, wr: 0.86, hip: [0.095, 0.9, 0], kn: 0.5 };
const SKINS = [[226, 172, 146], [214, 156, 128], [232, 184, 160], [198, 138, 108], [150, 98, 72], [110, 70, 52]];
const HAIR = [[58, 38, 28], [120, 66, 30], [168, 78, 34], [190, 160, 110], [150, 148, 144], [214, 212, 206], [32, 26, 24]];

// small 3x4 matrix helpers, column major
const I = () => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
function mul(a, b, r = new Array(12)) { for (let c = 0; c < 4; c++) for (let i = 0; i < 3; i++) r[c * 3 + i] = a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2] + (c === 3 ? a[9 + i] : 0); return r; }
const T = (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
function R(rx = 0, ry = 0, rz = 0) { const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz); // Ry * Rx * Rz
  return [c * e + d * b * f, a * f, -d * e + c * b * f, -c * f + d * b * e, a * e, d * f + c * b * e, d * a, -b, c * a, 0, 0, 0]; }
const about = (m, p, r) => mul(mul(mul(m, T(...p)), r), T(-p[0], -p[1], -p[2]));
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// frame whose -y axis is dir
function limb(from, dir, rest) { const y = [-dir[0], -dir[1], -dir[2]]; let z = [0, 0, 1]; if (Math.abs(dot(y, z)) > 0.95) z = [0, dir[2] > 0 ? 1 : -1, 0]; let x = norm(cross(y, z)); z = cross(x, y); return mul([...x, ...y, ...z, ...from], T(-rest[0], -rest[1], -rest[2])); }
function armIK(torso, s, target, pole) {
  const S = [s * J.sh[0], J.sh[1], 0], a = J.sh[1] - J.el, b = J.el - J.wr + 0.06; let d = sub(target, S), l = Math.hypot(...d); const lim = (a + b) * 0.995; if (l > lim) { d = d.map((v) => v * lim / l); l = lim; }
  const n = norm(d), ca = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1), p0 = pole ?? [s * 0.6, -1, -0.5]; const k = dot(p0, n), p = norm([p0[0] - n[0] * k, p0[1] - n[1] * k, p0[2] - n[2] * k]), sa = Math.sqrt(1 - ca * ca);
  const u = [n[0] * ca + p[0] * sa, n[1] * ca + p[1] * sa, n[2] * ca + p[2] * sa], E = [S[0] + u[0] * a, S[1] + u[1] * a, S[2] + u[2] * a], H = [S[0] + d[0], S[1] + d[1], S[2] + d[2]], f = norm(sub(H, E));
  return [mul(torso, limb(S, u, S)), mul(torso, limb(E, f, [s * J.sh[0], J.el, 0]))];
}

// ---------- modelling ----------
function headMesh(g, o, r) {
  const sk = o.skin, B = [HEAD, HEAD, 0]; g.bone = B; g.boneFn = null; const cy = 1.66, wide = o.wide ?? 1, jaw = o.sex === 'f' ? 0.34 : 0.24;
  const surf = (u, v) => { let t = (u - 0.5) * 2 * Math.PI; t = t - 0.42 * Math.sin(t); const ph = Math.PI * v, dy = -Math.cos(ph), sr = Math.sin(ph), dx = Math.sin(t) * sr, dz = Math.cos(t) * sr; let x = dx * 0.116 * wide, y = dy * 0.152, z = dz * 0.132; const f = Math.max(0, dz);
    if (dy < 0) { x *= 1 - jaw * (-dy) ** 1.4; z *= 1 - 0.1 * (-dy); } z += 0.02 * f * Math.exp(-(((y + 0.118) / 0.03) ** 2)); z -= 0.016 * f * Math.exp(-(((Math.abs(x) - 0.043) / 0.022) ** 2) - (((y - 0.012) / 0.022) ** 2)); z += 0.008 * f * Math.exp(-(((y - 0.045) / 0.016) ** 2)); z += 0.008 * f * Math.exp(-(((Math.abs(x) - 0.06) / 0.025) ** 2) - (((y + 0.03) / 0.03) ** 2)); if (dz < 0) z *= 1.08; return [x, y, z]; };
  const red = o.rosy ?? 0.5; g.push().move(0, cy, 0.012);
  g.mat(L.SKIN, sk); g.colFn = (x, y, z) => { let c = sk; if (z > 0.02) { const ch = Math.exp(-(((Math.abs(x) - 0.062) / 0.028) ** 2) - (((y + 0.03) / 0.03) ** 2)); c = blend(c, [208, 92, 78], ch * red); const eye = Math.exp(-(((Math.abs(x) - 0.042) / 0.024) ** 2) - (((y - 0.014) / 0.018) ** 2)); c = blend(c, shade(sk, 0.62), eye * 0.8); const mo = Math.exp(-((x / 0.03) ** 2) - (((y + 0.078) / 0.008) ** 2)); c = blend(c, [140, 58, 54], mo * 0.85); if (o.stubble) c = blend(c, [96, 84, 80], smooth(-0.045, -0.085, y) * 0.35); } return c; };
  g.sheet(surf, 26, 18, 0.7, 0.4);
  g.colFn = null; g.mat(L.SKIN, blend(sk, [206, 88, 72], 0.25 + red * 0.4)); g.push().move(0, -0.018, 0.128).rotX(-0.35); g.ball(0, 0, 0, 0.0165, 0.036, 0.02, 8, 7); g.pop(); g.ball(0, -0.04, 0.143, 0.021 * (o.nose ?? 1), 0.0165, 0.019 * (o.nose ?? 1), 8, 6);
  g.mat(L.SKIN, blend(sk, [206, 88, 72], 0.3)); for (const s of [-1, 1]) g.ball(s * 0.116 * wide, -0.005, -0.008, 0.014, 0.034, 0.022, 6, 6);
  g.mat(L.PLASTER, [236, 232, 224], 0.9); for (const s of [-1, 1]) g.ball(s * 0.042, 0.012, 0.106, 0.0155, 0.0105, 0.012, 7, 5); g.mat(L.METAL, [26, 22, 24]); for (const s of [-1, 1]) g.ball(s * 0.0415, 0.011, 0.1155, 0.0078, 0.0088, 0.005, 6, 5);
  const hc = o.hair; g.mat(L.THATCH, shade(hc, 0.85)); for (const s of [-1, 1]) g.beam([s * 0.02, 0.036 + (o.angry ? -0.006 : 0), 0.127], [s * 0.064, 0.041, 0.108], 0.013, 0.011);
  // hair and beard reuse the head surface, pushed out where hair grows and sunk where it does not
  g.mat(L.THATCH, hc); const hs = (lo) => (u, v) => { const p = surf(u, v); const front = p[2] > 0.0 ? smooth(0.0, 0.06, p[2]) : 0; const line = mix(lo, 0.082, front), k = p[1] > line ? 1.09 : 0.93; const n = 1 + 0.014 * Math.sin(u * 60) * (k > 1); return [p[0] * k * n, p[1] * (k > 1 ? 1.07 : 0.93), p[2] * k * n]; }; g.sheet(hs(o.sex === 'f' ? -0.09 : -0.045), 26, 16, 0.7, 0.4);
  if (o.beard) g.sheet((u, v) => { const p = surf(u, v), on = p[2] > -0.01 && p[1] < (Math.abs(p[0]) > 0.075 ? 0.0 : -0.05) ? 1 : 0, mouth = Math.abs(p[0]) < 0.026 && p[1] > -0.09 && p[1] < -0.06 ? 0.6 : 1, k = on ? 1 + 0.2 * mouth : 0.9; const len = on && p[1] < -0.07 ? o.beard : 0; return [p[0] * k, p[1] * (on ? 1.05 : 0.9) - len * smooth(-0.06, -0.15, p[1]), p[2] * k + (on ? 0.008 * Math.sin(u * 90 + v * 30) : 0)]; }, 30, 20, 0.7, 0.4);
  if (o.beard || o.tache) { for (const s of [-1, 1]) g.tube([[0, -0.058, 0.142], [s * 0.028, -0.064, 0.134], [s * 0.056, -0.076, 0.112]], (t) => 0.0125 * (1 - t * 0.6), 5); }
  g.pop();
  g.mat(L.SKIN, shade(sk, 0.92)); g.bone = [TOR, HEAD, 0.4]; g.push().move(0, 1.42, 0); g.loft([[0, 0.066, 0.06, 0, -0.008], [0.16, 0.054, 0.056, 0, 0.002]], 10); g.pop(); g.bone = B;
}
const HATS = {
  souwester(g, c) { g.mat(L.CLOTH, c, 0.85); g.push().move(0, 1.735, -0.002).rotX(-0.1); g.loft([[0, 0.205, 0.215, 0, -0.045], [0.012, 0.135, 0.15, 0, -0.005], [0.05, 0.132, 0.147], [0.105, 0.105, 0.118], [0.135, 0.05, 0.055], [0.14, 0.002, 0.002]], 18, { fn: (t, v, r) => (r === 0 ? 1 + 0.18 * -Math.cos(t) * 1 : 1) }); g.loft([[-0.045, 0.206, 0.225, 0, -0.055], [0, 0.205, 0.215, 0, -0.045]], 18, { fn: (t, v, r) => 1 + 0.18 * -Math.cos(t) }); g.loft([[-0.004, 0.2, 0.21, 0, -0.045], [0.004, 0.12, 0.13]], 18, { flip: true }); g.pop(); },
  cap(g, c) { g.mat(L.CLOTH, c); g.push().move(0, 1.742, 0.005).rotX(0.08); g.loft([[-0.01, 0.124, 0.14], [0.02, 0.15, 0.172, 0, 0.01], [0.055, 0.148, 0.168, 0, 0.01], [0.082, 0.09, 0.1], [0.09, 0.004, 0.004]], 16); g.mat(L.CLOTH, shade(c, 0.7)); g.push().move(0, 0.004, 0.135).rotX(0.22); g.ball(0, 0, 0.022, 0.095, 0.01, 0.062, 12, 4); g.pop(); g.pop(); },
  beanie(g, c) { g.mat(L.CLOTH, c); g.push().move(0, 1.715, -0.006).rotX(-0.12); g.loft([[0, 0.129, 0.146], [0.045, 0.136, 0.154], [0.05, 0.126, 0.143], [0.1, 0.112, 0.126], [0.148, 0.065, 0.073], [0.165, 0.004, 0.004]], 22, { fn: (t, v) => 1 + 0.02 * Math.sin(t * 22) }); g.mat(L.CLOTH, shade(c, 1.35)); g.ball(0, 0.185, 0, 0.034, 0.034, 0.034, 8, 6); g.pop(); },
  tricorn(g, c) { g.mat(L.CLOTH, c); g.push().move(0, 1.752, 0); g.loft([[0, 0.122, 0.137], [0.07, 0.112, 0.125], [0.1, 0.075, 0.085], [0.108, 0.003, 0.003]], 18); const br = (two) => g.sheet((u, v) => { const t = u * Math.PI * 2, q = Math.cos(1.5 * t) ** 2, rr = 0.118 + 0.125 * v * (0.62 + 0.38 * q), y = 0.004 + 0.105 * v * (1 - q) ** 0.8; return [Math.sin(t) * rr, y, Math.cos(t) * rr * 1.08]; }, 36, 3, 1.4, 0.15, two); br(true); g.mat(L.METAL, P.brass); const p = []; for (let i = 0; i <= 36; i++) { const t = i / 36 * Math.PI * 2, q = Math.cos(1.5 * t) ** 2, rr = 0.118 + 0.125 * (0.62 + 0.38 * q); p.push([Math.sin(t) * rr, 0.006 + 0.105 * (1 - q) ** 0.8, Math.cos(t) * rr * 1.08]); } g.tube(p, 0.006, 4); g.pop(); },
  topper(g, c) { g.mat(L.CLOTH, c, 0.5); g.push().move(0, 1.745, 0).rotX(-0.06); g.loft([[0, 0.196, 0.21], [0.014, 0.19, 0.204], [0.016, 0.12, 0.135], [0.1, 0.112, 0.126], [0.2, 0.124, 0.138], [0.206, 0.12, 0.134], [0.207, 0.002, 0.002]], 18, { cap0: true }); g.mat(L.CLOTH, P.falu); g.cyl(0, 0.018, 0, 0.124, 0.12, 0.04, 16, false); g.pop(); },
  scarf(g, c) { g.mat(L.CLOTH, c); const hood = (u, v) => { const t = (u - 0.5) * 2 * Math.PI, ph = Math.PI * (0.12 + 0.88 * v), dy = -Math.cos(ph), sr = Math.sin(ph), dz = Math.cos(t) * sr; const open = dz > 0.38 && dy < 0.62 ? 0.9 : 1; return [Math.sin(t) * sr * 0.139 * open, dy * 0.18 + 0.006, dz * 0.156 * open - 0.012]; }; g.push().move(0, 1.66, 0); g.sheet(hood, 28, 18, 0.8, 0.5); g.push().move(0, -0.17, 0.07); g.ball(0, 0, 0, 0.032, 0.026, 0.024, 7, 5); for (const s of [-1, 1]) g.tube([[0, 0, 0.01], [s * 0.035, -0.05, 0.03], [s * 0.045, -0.11, 0.028]], (t) => 0.014 + 0.012 * t, 5); g.pop(); g.pop(); },
  wig(g) { g.mat(L.THATCH, [226, 224, 216]); g.push().move(0, 1.66, 0); for (let j = 0; j < 5; j++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) g.ball(s * (0.125 - 0.012 * k), 0.05 - j * 0.052, -0.01 - k * 0.05, 0.032, 0.026, 0.034, 7, 5); g.ball(0, 0.03, -0.03, 0.128, 0.15, 0.135, 14, 9); g.pop(); },
};
const kneeB = (a, b, y0) => (x, y) => [a, b, 1 - smooth(y0 - 0.07, y0 + 0.07, y)];
function hand(g, s, sk) { const x = s * J.sh[0]; g.mat(L.SKIN, blend(sk, [206, 92, 76], 0.18)); g.push().move(x, 0.77, 0.004); g.loft([[-0.085, 0.012, 0.016, 0, 0.012], [-0.06, 0.02, 0.036, 0, 0.01], [-0.01, 0.024, 0.043], [0.04, 0.021, 0.034], [0.085, 0.022, 0.026]], 9, { cap0: true }); g.tube([[-s * 0.004, 0.03, 0.03], [-s * 0.012, -0.005, 0.056], [-s * 0.012, -0.035, 0.058]], (t) => 0.0125 - 0.003 * t, 5); g.pop(); }
export function modelPerson(g, id, o) {
  const r = rng(o.seed ?? id * 131 + 7), b0 = id * NB; const keep = [g.bone]; const real = g.v.bind(g);
  // bones are written relative to this person
  const start = g.n; const sk = o.skin; const c = o.coat, gl = o.oil ? 0.85 : 0;
  const hemB = (x, y) => { const w = clamp((0.96 - y) / 0.5) * 0.72 * smooth(0.01, 0.1, Math.abs(x)); return [PEL, x > 0 ? THL : THR, w]; };
  const torsoB = (x, y) => (y < 0.94 ? hemB(x, y) : [PEL, TOR, smooth(0.94, 1.1, y)]);
  const fem = o.sex === 'f', bl = o.build ?? 1, hem = o.hem ?? (fem ? 0.93 : 0.5);
  // legs
  if (!fem || o.trousers) for (const s of [-1, 1]) { const x = s * J.hip[0], A = s > 0 ? THL : THR, B = s > 0 ? SHL : SHR; g.boneFn = kneeB(A, B, J.kn); g.mat(L.CLOTH, o.legs); g.push().move(x, 0, 0); g.loft([[0.2, 0.066, 0.07], [0.48, 0.07, 0.074, 0, 0.006], [0.55, 0.072, 0.076, 0, 0.006], [0.9, 0.094, 0.1]], 10); g.mat(L.CLOTH, o.boots ?? [38, 30, 28], 0.8); g.loft([[0.05, 0.05, 0.058, 0, -0.012], [0.14, 0.056, 0.062, 0, -0.01], [0.34, 0.073, 0.078], [0.4, 0.082, 0.086], [0.405, 0.06, 0.06]], 11); g.boneFn = null; g.bone = [B, B, 0]; g.loft([[0, 0.052, 0.128, 0, 0.055], [0.03, 0.055, 0.13, 0, 0.055], [0.065, 0.048, 0.105, 0, 0.04], [0.11, 0.045, 0.06, 0, -0.005]], 12, { cap0: true }); g.pop(); }
  // skirt
  if (fem && !o.trousers) { g.boneFn = (x, y) => [PEL, x > 0 ? THL : THR, clamp((0.95 - y) / 0.75) * 0.62 * smooth(0.0, 0.13, Math.abs(x))]; const k = 9; g.mat(L.CLOTH, o.skirt); g.loft([[0.05, 0.285, 0.275], [0.09, 0.283, 0.273], [0.35, 0.24, 0.228], [0.66, 0.192, 0.178], [0.9, 0.152, 0.13], [1.0, 0.132, 0.108]], 32, { fn: (t, v) => 1 + 0.075 * (1 - v) ** 0.8 * Math.sin(t * k + Math.sin(t * 2) * 1.2) }); g.mat(L.CLOTH, shade(o.skirt, 0.55)); g.loft([[0.055, 0.27, 0.26], [0.3, 0.2, 0.2]], 16, { flip: true });
    for (const s of [-1, 1]) { g.boneFn = null; const B = s > 0 ? SHL : SHR; g.bone = [B, B, 0]; g.mat(L.CLOTH, [38, 30, 28], 0.7); g.push().move(s * 0.09, 0, 0.03); g.loft([[0, 0.045, 0.11, 0, 0.05], [0.04, 0.046, 0.1, 0, 0.045], [0.12, 0.045, 0.055]], 9, { cap0: true }); g.pop(); }
    if (o.apron) { g.boneFn = (x, y) => [PEL, x > 0 ? THL : THR, clamp((0.95 - y) / 0.75) * 0.62 * smooth(0.0, 0.13, Math.abs(x))]; g.mat(L.CLOTH, o.apron); g.sheet((u, v) => { const a = (u - 0.5) * 1.75, y = 0.2 + 0.8 * v, rr = mix(0.272, 0.136, v ** 0.85); return [Math.sin(a) * rr * 1.03, y, Math.cos(a) * rr * 0.97 + 0.012 + 0.008 * Math.sin(u * 22) * (1 - v)]; }, 14, 8, 0.5, 0.8, true); }
  }
  // torso / coat
  g.boneFn = torsoB; g.mat(L.CLOTH, c, gl); const bx = bl * (fem ? 0.9 : 1), belly = o.belly ?? 0; const rings = [];
  if (hem < 0.9) rings.push([hem, 0.232 * bx, 0.205 * bl], [hem + 0.02, 0.232 * bx, 0.205 * bl], [mix(hem, 0.94, 0.5), 0.206 * bx, 0.176 * bl]);
  rings.push([0.94, 0.182 * bx, 0.146 * bl + belly * 0.6, 0, belly * 0.35], [1.04, 0.168 * bx, 0.134 * bl + belly, 0, belly * 0.6], [1.2, 0.188 * bx, 0.146 * bl + belly * 0.5 + (fem ? 0.016 : 0), 0, belly * 0.3 + (fem ? 0.012 : 0)], [1.33, 0.212 * bx, 0.142 * bl], [1.42, 0.182 * bx, 0.112 * bl, 0, -0.008], [1.475, 0.092, 0.085, 0, -0.006], [1.5, 0.068, 0.068, 0, 0]);
  g.loft(rings, 26, { fn: (t, v) => 1 + (hem < 0.9 ? 0.05 * Math.max(0, 1 - v * 2.4) * Math.sin(t * 7 + 0.6) : 0) + 0.008 * Math.sin(t * 5 + v * 19) });
  if (hem < 0.9) { g.mat(L.CLOTH, shade(c, 0.4)); g.loft([[hem + 0.005, 0.218 * bx, 0.19 * bl], [0.86, 0.16 * bx, 0.13 * bl]], 16, { flip: true }); }
  // front seam, buttons, belt, collar
  const zf = (y) => { for (let i = 1; i < rings.length; i++) if (y <= rings[i][0]) { const a = rings[i - 1], b = rings[i], t = (y - a[0]) / (b[0] - a[0]); return mix((a[4] ?? 0) + a[2], (b[4] ?? 0) + b[2], t); } return 0.08; };
  g.mat(L.CLOTH, shade(c, 0.72), gl); if (hem < 0.9) g.sheet((u, v) => { const y = mix(hem + 0.02, 1.4, v); return [0.012 + 0.03 * u, y, zf(y) + 0.006]; }, 1, 12, 0.05, 0.9);
  const zb = (y) => { for (let i = 1; i < rings.length; i++) if (y <= rings[i][0]) { const a = rings[i - 1], b = rings[i], t = (y - a[0]) / (b[0] - a[0]); return mix((a[4] ?? 0) - a[2], (b[4] ?? 0) - b[2], t); } return -0.08; };
  if (hem < 0.9) { // back seam with a vent, half belt, pocket flaps
    g.mat(L.CLOTH, shade(c, 0.6), gl); g.sheet((u, v) => { const y = mix(hem + 0.02, 1.4, v); return [0.011 - 0.022 * u * (y < 0.86 ? 1.6 : 0.6), y, zb(y) - 0.005]; }, 1, 14, 0.03, 0.9); g.mat(L.CLOTH, shade(c, 0.84), gl); g.sheet((u, v) => { const x = 0.1 - 0.2 * u, y = 0.99 + 0.05 * v; return [x, y, (zb(y) - 0.012) * Math.sqrt(Math.max(0.2, 1 - (x / (0.17 * bx)) ** 2 * 0.8))]; }, 6, 1, 0.2, 0.05); g.mat(L.METAL, P.brass); for (const s of [-1, 1]) g.ball(s * 0.075, 1.015, zb(1.015) * 0.92 - 0.012, 0.011, 0.011, 0.007, 6, 4);
    g.mat(L.CLOTH, shade(c, 0.86), gl); for (const s of [-1, 1]) g.sheet((u, v) => { const a = s * (0.62 + 0.42 * (s > 0 ? u : 1 - u)), y = 0.83 + 0.055 * v, w = mix(0.206, 0.182, (y - 0.72) / 0.22) * bx, d = mix(0.176, 0.146, (y - 0.72) / 0.22) * bl + belly * 0.3; return [Math.sin(a) * (w * 1.05 + 0.014), y, Math.cos(a) * (d * 1.06 + 0.014) + belly * 0.25]; }, 5, 1, 0.12, 0.05); }
  if (o.oil) { g.boneFn = (x, y) => [TOR, x > 0 ? UAL : UAR, 0.5 * smooth(0.12, 0.24, Math.abs(x))]; g.mat(L.CLOTH, shade(c, 0.93), gl); g.loft([[1.235, 0.262, 0.182, 0, -0.004], [1.33, 0.25, 0.168, 0, -0.004], [1.41, 0.198, 0.132, 0, -0.006], [1.47, 0.1, 0.09, 0, -0.006]], 24, { fn: (t, v) => 1 + 0.02 * Math.sin(t * 9) * (1 - v) }); g.mat(L.CLOTH, shade(c, 0.45)); g.loft([[1.24, 0.25, 0.172], [1.36, 0.2, 0.14]], 16, { flip: true }); g.boneFn = torsoB; }
  if (o.buttons !== 0) { g.mat(L.METAL, o.buttons ?? P.brass); for (let i = 0; i < 5; i++) { const y = 0.98 + i * 0.085; for (const s of o.double ? [-1, 1] : [0]) g.ball(0.028 + s * 0.05, y, zf(y) + 0.007, 0.012, 0.012, 0.007, 6, 4); } }
  if (o.belt) { g.mat(L.CLOTH, o.belt, 0.5); g.loft([[0.985, 0.182 * bx, 0.15 * bl + belly], [1.03, 0.18 * bx, 0.148 * bl + belly]], 22, {}); g.mat(L.METAL, P.brass); g.box(0, 1.008, zf(1.0) + 0.02, 0.05, 0.045, 0.012); }
  g.boneFn = null; g.bone = [TOR, TOR, 0]; g.mat(L.CLOTH, o.collar ?? shade(c, 0.8), gl); g.push().move(0, 1.42, -0.004); g.loft([[0, 0.118, 0.1], [0.045, 0.102, 0.094], [0.1, 0.1, 0.1, 0, -0.012]], 18, { a0: 0.42, a1: Math.PI * 2 - 0.42 }); g.loft([[0, 0.105, 0.09], [0.1, 0.088, 0.088, 0, -0.012]], 18, { a0: 0.42, a1: Math.PI * 2 - 0.42, flip: true }); g.pop();
  if (o.scarf) { g.mat(L.CLOTH, o.scarf); g.push().move(0, 1.475, 0.004).rotX(0.14); const p = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.283; p.push([Math.sin(a) * 0.082, 0.012 * Math.sin(a * 2), Math.cos(a) * 0.082]); } g.tube(p, 0.034, 7); g.pop(); g.sheet((u, v) => [0.03 + 0.075 * (u - 0.5) + 0.02 * (1 - v), mix(1.16, 1.46, v), zf(mix(1.16, 1.42, v)) + 0.022], 2, 5, 0.1, 0.35, true); }
  if (o.shawl) { g.boneFn = (x, y) => [TOR, x > 0 ? UAL : UAR, 0.45 * smooth(0.14, 0.24, Math.abs(x))]; g.mat(L.CLOTH, o.shawl); g.push().move(0, 0, -0.006); g.loft([[1.08, 0.262, 0.2, 0, -0.02], [1.2, 0.262, 0.196, 0, -0.012], [1.36, 0.232, 0.165], [1.44, 0.16, 0.128], [1.5, 0.095, 0.098]], 28, { fn: (t, v) => 1 + 0.03 * Math.sin(t * 11) * (1 - v) + (v < 0.01 ? 0.0 : 0) }); g.mat(L.CLOTH, shade(o.shawl, 0.45)); g.loft([[1.085, 0.248, 0.188, 0, -0.02], [1.3, 0.2, 0.15]], 18, { flip: true }); g.mat(L.CLOTH, blend(o.shawl, P.cream, 0.6)); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.box(Math.sin(a) * 0.262, 1.055, Math.cos(a) * 0.2 - 0.02, 0.01, 0.06, 0.01, true); } g.pop(); }
  if (o.robe) { g.boneFn = null; g.bone = [TOR, TOR, 0]; g.mat(L.PLASTER, [244, 242, 236]); for (const s of [-1, 1]) g.sheet((u, v) => [s * 0.022 + 0.04 * (u - 0.5), mix(1.24, 1.45, v), zf(mix(1.24, 1.42, v)) + 0.02], 1, 3, 0.04, 0.2, true); }
  // arms
  for (const s of [-1, 1]) { const x = s * J.sh[0], A = s > 0 ? UAL : UAR, B = s > 0 ? FAL : FAR; g.boneFn = (px, y) => (y > 1.36 ? [A, TOR, 0.35 * smooth(1.36, 1.46, y)] : [A, B, 1 - smooth(J.el - 0.06, J.el + 0.06, y)]); g.mat(L.CLOTH, o.sleeve ?? c, gl); g.push().move(x, 0, 0); g.loft([[0.845, 0.047, 0.05], [0.87, 0.05, 0.054], [1.0, 0.05, 0.055], [1.11, 0.056, 0.06, 0, -0.004], [1.17, 0.059, 0.063, 0, -0.004], [1.33, 0.063, 0.071, -s * 0.004], [1.39, 0.058, 0.068, -s * 0.014], [1.43, 0.044, 0.054, -s * 0.03], [1.45, 0.004, 0.004, -s * 0.045]], 12, { fn: (t, v) => 1 + 0.03 * Math.sin(v * 46 + t) }); g.mat(L.CLOTH, o.cuff ?? shade(c, 0.7), gl); g.boneFn = null; g.bone = [B, B, 0]; g.loft([[0.84, 0.053, 0.056], [0.9, 0.056, 0.06]], 12); g.pop(); hand(g, s, sk); }
  headMesh(g, o, r); g.bone = [HEAD, HEAD, 0]; if (o.wig) HATS.wig(g); if (o.hat) HATS[o.hat](g, o.hatCol);
  // carried things live on their own bone, in the space of the figure
  g.boneFn = null; g.bone = [PROP, PROP, 0]; if (o.prop) PROPS[o.prop](g, o, r);
  for (let i = start; i < g.n; i++) { g.B[i * 2] += b0; g.B[i * 2 + 1] += b0; }
}
const PROPS = {
  paper(g) { g.mat(L.PLASTER, [240, 236, 220]); g.sheet((u, v) => [0.34 * (u - 0.5), 0.5 * (v - 0.5), 0.05 * Math.sin((v - 0.5) * 3.0) + 0.02 * Math.cos(u * 6.28)], 6, 8, 0.4, 0.5, true); g.mat(L.WOOD, P.oak); g.push().rotZ(Math.PI / 2); g.cyl(0.25, -0.2, 0.05, 0.02, 0.02, 0.4, 7); g.cyl(-0.25, -0.2, -0.05, 0.02, 0.02, 0.4, 7); g.pop(); g.mat(L.WOOD, [50, 44, 44]); for (let i = 0; i < 7; i++) g.box(0, 0.16 - i * 0.05, -0.012 + 0.05 * Math.sin((0.16 - i * 0.05) * 6), 0.24 - 0.06 * (i % 3), 0.012, 0.003); g.mat(L.METAL, P.falu); g.ball(0.08, -0.2, -0.05, 0.028, 0.028, 0.012, 8, 4); },
  umbrella(g, o) { g.mat(L.WOOD, P.oak); g.cyl(0, -0.12, 0, 0.011, 0.011, 0.98, 6); g.tube([[0, -0.12, 0], [0, -0.17, 0.02], [0, -0.17, 0.06], [0, -0.13, 0.075]], 0.012, 5); const f = (u, v) => { const t = u * 6.2832, rib = Math.abs(Math.sin(t * 4)), rr = 0.66 * v; return [Math.sin(t) * rr * (1 - 0.06 * rib * v), 0.9 - 0.3 * v * v - 0.02 * rib * v * v * -1, Math.cos(t) * rr * (1 - 0.06 * rib * v)]; }; g.mat(L.CLOTH, o.brolly ?? [30, 30, 34], 0.8); g.sheet((u, v) => f(u, 1 - v), 32, 6, 4, 0.7); g.mat(L.CLOTH, shade(o.brolly ?? [30, 30, 34], 0.45)); g.sheet((u, v) => { const p = f(u, v); return [p[0], p[1] - 0.008, p[2]]; }, 32, 6, 4, 0.7); g.mat(L.METAL, P.iron); g.cyl(0, 0.88, 0, 0.012, 0.004, 0.1, 5); },
  crate(g) { crate(g, 0, -0.18, 0, 0.56, 0.34, 0.4, 0, { open: true, fill: (g) => fishHeap(g, 0, 0.22, 0, 0.17, 10, 3) }); },
  basket(g, o) { g.mat(L.THATCH, [168, 124, 66]); g.loft([[-0.2, 0.12, 0.09], [-0.08, 0.17, 0.125], [0, 0.175, 0.13]], 14, { cap0: true, fn: (t, v) => 1 + 0.02 * Math.sin(t * 16 + v * 9) }); g.loft([[-0.18, 0.1, 0.08], [0, 0.165, 0.12]], 14, { flip: true }); const p = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; p.push([0, Math.sin(a) * 0.24, Math.cos(a) * 0.13]); } g.tube(p, 0.013, 5); g.mat(L.PLASTER, [206, 146, 78]); g.ball(-0.05, 0.02, 0, 0.09, 0.06, 0.06, 7, 5); g.mat(L.LEAF, [112, 138, 62]); g.ball(0.08, 0.0, 0.01, 0.065, 0.06, 0.065, 7, 5); },
  broom(g) { g.mat(L.WOOD, P.oak); g.cyl(0, -0.62, 0, 0.014, 0.014, 1.35, 6); g.mat(L.THATCH, [176, 136, 72]); g.push().move(0, -0.92, 0); g.loft([[0, 0.12, 0.05], [0.14, 0.1, 0.045], [0.3, 0.03, 0.025]], 10, { cap0: true, fn: (t) => 1 + 0.06 * Math.sin(t * 12) }); g.pop(); },
  mug(g) { g.mat(L.METAL, [150, 152, 156]); g.cyl(0, -0.05, 0, 0.045, 0.04, 0.12, 9); g.mat(L.PLASTER, [244, 240, 226]); g.ball(0, 0.07, 0, 0.042, 0.02, 0.042, 8, 4); },
  barrelRoll(g) { g.push().rotZ(Math.PI / 2).move(0, -0.45, 0); barrel(g, 0, 0, 0, 1.0, { col: P.oak }); g.pop(); },
  sackB(g) { g.mat(L.CLOTH, P.cloth); g.push().rotZ(1.5); g.loft([[-0.36, 0.05, 0.05], [-0.28, 0.16, 0.14], [0, 0.2, 0.17], [0.26, 0.16, 0.14], [0.36, 0.05, 0.05]], 11, { fn: (t, v) => 1 + 0.04 * Math.sin(t * 4 + v * 8) }); g.pop(); },
  rod(g) { g.mat(L.WOOD, P.oak); g.tube([[0, -0.3, -0.3], [0, 0.4, 0.7], [0, 0.95, 1.7], [0, 1.2, 2.6]], (t) => 0.018 - 0.013 * t, 5); g.mat(L.CLOTH, [200, 200, 200]); g.tube([[0, 1.2, 2.6], [0, -2.6, 2.75]], 0.005, 3); },
  net(g) { g.mat(L.NET, [106, 78, 54]); g.sheet((u, v) => { const x = 1.5 * (u - 0.5), z = 1.1 * v; return [x, 0.1 * Math.sin(u * 13) * (1 - v) - 0.46 * smooth(0, 0.45, v) + 0.05 * Math.sin(u * 17 + v * 9), z * 0.8 + 0.05 * Math.sin(u * 8)]; }, 18, 10, 1.6, 1.4, true); },
  bell(g) { g.mat(L.WOOD, P.oak); g.cyl(0, 0, 0, 0.016, 0.02, 0.13, 7); g.mat(L.METAL, P.brass); g.loft([[-0.14, 0.075], [-0.11, 0.062], [-0.03, 0.04], [0, 0.015]], 12); },
  pipe(g) { g.mat(L.PLASTER, [232, 226, 210]); g.tube([[0, 0, 0], [0, -0.01, 0.09], [0, 0.005, 0.12]], 0.007, 5); g.cyl(0, 0, 0.125, 0.014, 0.017, 0.036, 7); },
  hammer(g) { g.mat(L.WOOD, P.oak); g.push().rotX(Math.PI / 2); g.cyl(0, -0.06, 0, 0.012, 0.012, 0.32, 6); g.pop(); g.mat(L.METAL, P.iron); g.box(0, 0, 0.27, 0.035, 0.11, 0.035); },
};

// ---------- animals share the rig texture ----------
function modelDog(g, id, c) { const b0 = id * NB, s = g.n; g.mat(L.THATCH, c); g.bone = [0, 0, 0]; g.push().move(0, 0.4, 0).rotX(Math.PI / 2); g.loft([[-0.26, 0.06, 0.07], [-0.2, 0.09, 0.1], [0.05, 0.095, 0.115], [0.2, 0.1, 0.125], [0.29, 0.06, 0.08]], 11, { cap0: true, cap1: true }); g.pop(); g.bone = [2, 2, 0]; g.ball(0, 0.58, 0.33, 0.07, 0.075, 0.085, 9, 7); g.mat(L.THATCH, [232, 226, 214]); g.ball(0, 0.555, 0.42, 0.035, 0.035, 0.065, 7, 6); g.mat(L.METAL, [20, 18, 18]); g.ball(0, 0.57, 0.48, 0.016, 0.014, 0.014, 5, 4); for (const q of [-1, 1]) g.ball(q * 0.035, 0.6, 0.395, 0.01, 0.01, 0.008, 5, 4); g.mat(L.THATCH, shade(c, 0.7)); for (const q of [-1, 1]) g.ball(q * 0.07, 0.6, 0.3, 0.018, 0.06, 0.035, 6, 5); g.mat(L.THATCH, c); g.bone = [0, 2, 0.5]; g.beam([0, 0.44, 0.22], [0, 0.55, 0.31], 0.1); [[7, 0.06, 0.2], [9, -0.06, 0.2], [8, 0.06, -0.19], [10, -0.06, -0.19]].forEach(([b, x, z]) => { g.bone = [b, b, 0]; g.push().move(x, 0, z); g.mat(L.THATCH, c); g.loft([[0.02, 0.026, 0.03], [0.2, 0.026, 0.028], [0.38, 0.045, 0.06]], 7); g.mat(L.THATCH, [232, 226, 214]); g.ball(0, 0.025, 0.014, 0.032, 0.025, 0.042, 7, 5); g.pop(); }); g.mat(L.THATCH, c); g.bone = [11, 11, 0]; g.tube([[0, 0.46, -0.25], [0, 0.6, -0.36], [0, 0.72, -0.36]], (t) => 0.032 * (1 - 0.6 * t), 6); for (let i = s; i < g.n; i++) { g.B[i * 2] += b0; g.B[i * 2 + 1] += b0; } }
function modelRats(g, id) { const s = g.n; for (let k = 0; k < NB; k++) { g.bone = [id * NB + k, id * NB + k, 0]; g.mat(L.THATCH, k % 3 ? [58, 46, 42] : [92, 76, 66]); g.ball(0, 0.055, 0, 0.045, 0.05, 0.1, 8, 6); g.ball(0, 0.06, 0.1, 0.028, 0.03, 0.045, 7, 5); g.mat(L.SKIN, [196, 128, 118]); for (const q of [-1, 1]) g.ball(q * 0.024, 0.092, 0.085, 0.014, 0.016, 0.006, 5, 4); g.tube([[0, 0.05, -0.09], [0.02, 0.02, -0.17], [-0.02, 0.015, -0.26]], (t) => 0.009 * (1.1 - t), 4); } }
function modelGulls(g, id) { for (let k = 0; k < 4; k++) { const b = id * NB + k * 3; g.bone = [b, b, 0]; g.mat(L.PLASTER, [240, 242, 240]); g.ball(0, 0, 0, 0.09, 0.09, 0.27, 8, 6); g.ball(0, 0.03, 0.27, 0.06, 0.06, 0.08, 7, 5); g.mat(L.PLASTER, [230, 160, 40]); g.beam([0, 0.02, 0.33], [0, 0.0, 0.43], 0.025); g.mat(L.PLASTER, [236, 238, 236]); g.sheet((u, v) => [(u - 0.5) * 0.22 * (0.4 + v * 0.6), 0, -0.22 - 0.2 * (v)], 2, 1, 1, 1, true); for (const s of [-1, 1]) { g.bone = [b + (s > 0 ? 1 : 2), b + (s > 0 ? 1 : 2), 0]; g.colFn = (x) => (Math.abs(x) > 0.78 ? [34, 36, 40] : [150, 160, 168]); g.sheet((u, v) => [s * 1.0 * u, 0.09 * Math.sin(u * 2.4), (v - 0.5) * 0.3 * (1 - u * 0.72) - 0.12 * u * u + 0.05 * Math.sin(u * 3)], 6, 2, 1, 0.3, true); g.colFn = null; } } }

// ---------- the cast ----------
const oil = { y: hex(0xc08a1a), o: hex(0x4b4a2c), k: hex(0x272a2c), g: hex(0x2f4a44) };
export function buildPeople() {
  const g = new Geo(true), cast = []; const r = rng(4242);
  const cloths = [hex(0x3a4c63), hex(0x5c3a2c), hex(0x40464a), hex(0x6a2c2a), hex(0x2f5a58), hex(0x6d5a34), hex(0x39452f), hex(0x4a3550), hex(0x7a4a2a)];
  const bright = [P.falu, P.teal, P.mustard, P.blue, P.plum, P.sea, P.oxide, P.cream];
  const man = (o = {}) => { const oilskin = r() < 0.34, c = oilskin ? r.pick([oil.y, oil.y, oil.k, oil.o, oil.g]) : r.pick(cloths); const hat = oilskin ? 'souwester' : r.pick(['cap', 'beanie', 'cap', 'beanie', 'topper', 'cap']); return { sex: 'm', skin: r.pick(SKINS.slice(0, r() < 0.8 ? 4 : 6)), hair: r.pick(HAIR), coat: c, oil: oilskin, legs: r.pick([[54, 50, 48], [72, 60, 48], [44, 52, 62], [88, 76, 58]]), hem: oilskin ? 0.42 : r.pick([0.66, 0.78, 0.55, 0.7]), hat, hatCol: hat === 'beanie' ? r.pick(bright) : oilskin ? c : r.pick(cloths), beard: r() < 0.42 ? r.range(0.0, 0.07) + 0.005 : 0, tache: r() < 0.3, stubble: r() < 0.5, scarf: r() < 0.45 ? r.pick(bright) : null, belt: r() < 0.35 ? [44, 32, 26] : null, build: r.range(0.94, 1.16), belly: r() < 0.3 ? r.range(0.02, 0.07) : 0, s: r.range(1.05, 1.16), rosy: r.range(0.35, 0.8), nose: r.range(0.9, 1.4), wide: r.range(0.96, 1.08), ...o }; };
  const woman = (o = {}) => { const sh = r() < 0.6; return { sex: 'f', skin: r.pick(SKINS.slice(0, r() < 0.8 ? 4 : 6)), hair: r.pick(HAIR), coat: r.pick(cloths), skirt: r.pick([...cloths, P.falu, P.teal, hex(0x41506b)]), apron: r() < 0.6 ? r.pick([[206, 200, 184], [188, 180, 160], [150, 164, 170]]) : null, shawl: sh ? r.pick(bright) : null, hat: r.pick(['scarf', 'scarf', 'scarf', 'beanie', 'souwester']), hatCol: r.pick(bright), buttons: 0, build: r.range(0.94, 1.1), s: r.range(0.99, 1.08), rosy: r.range(0.4, 0.85), ...o }; };
  const child = (o = {}) => ({ ...(r() < 0.5 ? man({ belly: 0, beard: 0, tache: 0, stubble: 0 }) : woman()), s: 0.68, child: 1, ...o });
  const add = (o, act) => { const id = cast.length; cast.push({ o, ...act, id, t0: r() * 10, sp: act.sp ?? r.range(0.9, 1.2) }); return id; };
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

  // the crier on the courthouse steps, and the people it concerns
  const CX = 18.3, CZ = -0.9;
  add(man({ skin: SKINS[1], hair: [214, 212, 206], wig: 1, coat: hex(0x8f2018), sleeve: hex(0x8f2018), cuff: P.brass, collar: P.brass, oil: 0, legs: [226, 220, 204], hem: 0.44, double: 1, hat: 'tricorn', hatCol: [30, 28, 32], beard: 0, tache: 0, stubble: 0, scarf: null, belt: null, build: 1.12, belly: 0.06, s: 1.13, rosy: 0.8, nose: 1.4, prop: 'paper' }), { act: 'read', x: CX, z: CZ, ry: 1.0 });
  add(man({ coat: [32, 30, 34], oil: 0, legs: [32, 30, 34], hem: 0.16, robe: 1, wig: 1, hat: null, beard: 0, tache: 0, scarf: null, belt: null, build: 1.0, s: 1.1, hair: [214, 212, 206], prop: null, angry: 1 }), { act: 'stern', x: CX - 1.5, z: CZ + 0.5, ry: 1.25 });
  const crowd = [[2.9, 0.75, 'f'], [2.6, 0.1, 'm'], [3.0, -0.55, 'f'], [4.2, 0.95, 'm'], [4.0, 0.42, 'm'], [3.9, -0.12, 'f'], [4.3, -0.72, 'm'], [5.5, 0.72, 'f'], [5.4, 0.22, 'm'], [5.6, -0.36, 'm'], [3.4, 1.35, 'm'], [5.0, 1.25, 'f']];
  crowd.forEach(([d, a, s], i) => { const A = 0.92 + a * 0.62, x = CX + Math.sin(A) * (d - 0.75) * 1.04, z = CZ + 0.8 + Math.cos(A) * (d - 0.75); const brolly = i === 5 || i === 8 || i === 11; add(s === 'f' ? woman(brolly ? { prop: 'umbrella', brolly: i === 5 ? P.plum : i === 8 ? [34, 34, 40] : P.teal } : i === 0 ? { prop: 'basket' } : i === 2 ? { shawl: null } : {}) : man(brolly ? { prop: 'umbrella' } : i === 3 ? { prop: 'pipe', coat: oil.y, oil: 1, hat: 'souwester', hatCol: oil.y, beard: 0.05, hair: HAIR[4], hem: 0.42 } : {}), { act: brolly ? 'brolly' : i === 0 ? 'basket' : i === 3 ? 'smoke' : r.pick(['listen', 'listen', 'mutter', 'arms']), x, z, ry: face(x, z, CX, CZ) + r.range(-0.2, 0.2) }); });
  add(child({ hat: 'beanie', hatCol: P.mustard }), { act: 'listen', x: CX + 1.15, z: CZ + 2.35, ry: face(CX + 1.15, CZ + 2.35, CX, CZ) });
  // stall keepers and customers
  for (const [x, z, ry, w] of [[21, 13.7, 0, 1], [24.8, 13.7, 0, 0], [28.6, 13.7, 0, 1], [11.6, 21.3, 0, 1], [15.4, 21.3, 0, 0], [19.2, 21.3, 0, 1], [23, 21.3, 0, 0]]) add(w ? woman({ apron: [206, 200, 184] }) : man({ belt: null }), { act: 'vend', x: x - 0.2, z: z - 0.35, ry });
  for (const [x, z, ry, k] of [[21.6, 16.6, Math.PI, 'f'], [25.3, 16.7, 2.8, 'm'], [15.0, 24.3, 3.0, 'f'], [19.9, 24.4, 3.4, 'f'], [11.2, 24.2, 3.1, 'm']]) add(k === 'f' ? woman({ prop: 'basket' }) : man(), { act: k === 'f' ? 'basket' : 'point', x, z, ry });
  // working people, each on a round
  const walk = (o, path, act = 'walk', sp) => add(o, { act, path, sp: sp ?? r.range(0.9, 1.25) });
  walk(man({ prop: 'crate', oil: 1, coat: oil.k, hat: 'souwester', hatCol: oil.k }), [[-20, 21.6], [2, 21.4], [6, 22], [8, 27], [6, 28], [1, 21.9], [-20, 22.2]], 'carry');
  walk(man({ prop: 'barrelRoll', belly: 0 }), [[6.3, 2], [6.2, 27], [7.6, 29], [8.0, 3], [7, 1]], 'roll', 0.7);
  walk(man({ prop: 'sackB' }), [[6.2, -13], [6.4, 3], [6, -13], [-3, -25], [-1, -23]], 'sack');
  walk(woman({ prop: 'umbrella', brolly: P.falu }), [[30.5, 8], [31, 18], [29, 26], [12, 27.5], [9.5, 18], [10, 11], [27, 11]], 'brollyWalk');
  walk(man({ prop: 'umbrella', hat: 'topper', hatCol: [28, 28, 32], coat: [38, 38, 44], oil: 0 }), [[35.4, 0], [38.2, -12], [42, -24], [47, -35], [51, -46], [57, -58], [52.6, -47], [43, -25], [36.8, -8], [34, 2]], 'brollyWalk');
  walk(woman({}), [[42.6, -26], [33, -29], [25, -33], [15, -37], [7, -41], [15, -36.4], [25, -32.4], [34, -28.4]]);
  walk(man({}), [[7, -41], [-3, -47], [-12, -53.5], [-23, -56], [-34, -58.5], [-23, -55.4], [-12, -52.6], [-3, -46.4]]);
  walk(woman({ prop: 'basket' }), [[-14, -37.5], [-13, -46], [-12, -53], [-9.6, -68], [-7.4, -80], [-9, -68], [-11.4, -53], [-12.4, -46]], 'basketWalk');
  walk(man({}), [[-17, -39.4], [-30, -42.6], [-45, -45.2], [-30, -43.6], [-17, -40.4], [-8, -34], [-2, -28.5], [-8, -33]]);
  walk(woman({}), [[0, -26.5], [6, -17], [6, -4], [9.6, 3], [6.8, -4], [6.7, -17]]);
  walk(man({ prop: 'umbrella', brolly: oil.o }), [[36, 25], [44, 24.4], [50, 24], [44, 23.6], [32, 24], [30, 28], [32, 34], [36, 44], [34, 34]], 'brollyWalk');
  const kid = [[10, 4], [13, 3.5], [13, 12], [17, 18.6], [27, 18.4], [30, 11], [26, 8.4], [16, 10], [10, 11]]; walk(child({ hat: 'beanie', hatCol: P.falu, scarf: P.teal, sex: 'm', beard: 0 }), kid, 'run', 2.5); walk(child({ sex: 'f', hat: 'scarf', hatCol: P.mustard }), kid, 'run', 2.5); cast.at(-1).off = 1.6;
  // people who have found a spot and are staying there
  add(man({ prop: 'net', beard: 0.05, hair: HAIR[4] }), { act: 'mend', x: 6.3, z: 16.4, ry: -1.2, sit: 1 }); add(woman({ prop: 'net' }), { act: 'mend', x: -9, z: -30.6, ry: -0.6, sit: 1 });
  add(woman({ prop: 'broom' }), { act: 'sweep', x: 32.4, z: 10.4, ry: -1.4 }); add(man({ prop: 'rod', coat: oil.y, oil: 1, hat: 'souwester', hatCol: oil.y }), { act: 'fish', x: -26.2, z: 20.6, ry: -1.9 });
  add(man({ prop: 'mug', belly: 0.07 }), { act: 'drink', x: 31.1, z: 15.7, ry: -0.6 }); add(man({ prop: 'mug' }), { act: 'drink', x: 30.4, z: 16.7, ry: 2.5 }); add(man({ prop: 'mug', sex: 'm' }), { act: 'drink', x: 32.1, z: 8.0, ry: -1.9 });
  add(man({ prop: 'hammer' }), { act: 'hammer', x: 8.6, z: 30.4, ry: 2.2 }); add(woman({ shawl: P.falu }), { act: 'talk', x: -24.6, z: -42.6, ry: 1.4 }); add(woman({ shawl: P.cream }), { act: 'talk', x: -23.4, z: -42.4, ry: -1.7 });
  add(man({}), { act: 'talk', x: 38.6, z: -14.6, ry: 2.2 }); add(woman({ prop: 'basket' }), { act: 'basket', x: 39.3, z: -15.6, ry: -0.7 });
  const npeople = cast.length; cast.forEach((c) => modelPerson(g, c.id, c.o));
  const dog = cast.length; cast.push({ act: 'dog', id: dog, path: kid, sp: 2.5, off: 3.0, o: { s: 1.05 }, t0: 0 }); modelDog(g, dog, [120, 72, 40]);
  const rats = cast.length; cast.push({ act: 'rats', id: rats, o: { s: 1 }, t0: 0 }); modelRats(g, rats);
  for (let k = 0; k < 4; k++) { const id = cast.length; cast.push({ act: 'gulls', id, k, o: { s: 1 }, t0: 0 }); modelGulls(g, id); }
  // paths
  for (const c of cast) if (c.path) { const p = c.path, S = [0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } c.S = S; c.len = S.at(-1); if (c.off === undefined) c.off = c.path === kid ? 0 : r() * c.len; }

  const data = new Float32Array(NB * 3 * 4 * cast.length), tex = new THREE.DataTexture(data, NB * 3, cast.length, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const put = (id, b, m) => { const o = (id * NB + b) * 12; data[o] = m[0]; data[o + 1] = m[3]; data[o + 2] = m[6]; data[o + 3] = m[9]; data[o + 4] = m[1]; data[o + 5] = m[4]; data[o + 6] = m[7]; data[o + 7] = m[10]; data[o + 8] = m[2]; data[o + 9] = m[5]; data[o + 10] = m[8]; data[o + 11] = m[11]; };
  const along = (c, s) => { s = ((s % c.len) + c.len) % c.len; let i = 0; while (c.S[i + 1] < s) i++; const a = c.path[i], b = c.path[(i + 1) % c.path.length], t = (s - c.S[i]) / (c.S[i + 1] - c.S[i] || 1); return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };
  const ratPath = (k, t) => { const s = 7 + k, cyc = (t * 0.5 + k * 1.37) % 4, m = cyc < 1 ? smooth(0, 1, cyc) : cyc < 2 ? 1 : cyc < 3 ? 1 - smooth(2, 3, cyc) : 0; const A = [[9, 25.5], [22, 19.6], [28.5, 6], [6, 9.5], [12, 13], [30, 21], [26, 2.4], [8.6, 5], [17, 26], [5.6, 24], [31, 12.5], [14, 18.8]][k], d = [Math.sin(s * 2.4) * 2.6, Math.cos(s * 2.4) * 2.6]; return [A[0] + d[0] * m, A[1] + d[1] * m, cyc < 2 ? 1 : -1, cyc < 1 || (cyc > 2 && cyc < 3) ? 1 : 0, d]; };

  function update(time) {
    for (const c of cast) {
      const t = time + c.t0, s = c.o.s, id = c.id;
      if (c.act === 'gulls') { for (let k = 0; k < 4; k++) { const q = c.k * 4 + k, rad = 16 + q * 3.1, w = (0.16 + 0.03 * (q % 3)) * (q % 2 ? 1 : -1), a = time * w + q * 1.9, cx = -14 + 7 * Math.sin(q * 2.2), cz = 2 + 12 * Math.cos(q * 1.7), y = 14 + 6 * Math.sin(q * 3.3) + 2 * Math.sin(time * 0.3 + q), h = a + (w > 0 ? Math.PI / 2 : -Math.PI / 2) , gl = Math.sin(time * 0.4 + q) > 0.1 ? 1 : 0.12, f = Math.sin(time * 9 + q) * 0.55 * gl + 0.12; const m = mul(mul(T(cx + Math.sin(a) * rad, y, cz + Math.cos(a) * rad * 0.8), R(0, h, -0.4 * Math.sign(w))), [1.25, 0, 0, 0, 1.25, 0, 0, 0, 1.25, 0, 0, 0]); put(id, k * 3, m); put(id, k * 3 + 1, mul(m, R(0, 0, f))); put(id, k * 3 + 2, mul(m, R(0, 0, -f))); } continue; }
      if (c.act === 'rats') { for (let k = 0; k < NB; k++) { const [x, z, dir, mv, d] = ratPath(k, time); put(id, k, mul(T(x, groundY(x, z) + 0.015 + mv * 0.02 * Math.abs(Math.sin(time * 26 + k)), z), mul(R(0, Math.atan2(d[0], d[1]) + (dir < 0 ? Math.PI : 0), 0), [1.35, 0, 0, 0, 1.35, 0, 0, 0, 1.35, 0, 0, 0]))); } continue; }
      let x = c.x, z = c.z, ry = c.ry, dist = 0; const walkS = c.path ? c.off + time * c.sp : 0;
      if (c.path) { const p = along(c, walkS), q = along(c, walkS + 0.55), w = along(c, walkS - 0.55); x = (p[0] * 2 + q[0] + w[0]) / 4; z = (p[1] * 2 + q[1] + w[1]) / 4; ry = Math.atan2(q[0] - w[0], q[1] - w[1]); dist = walkS; }
      let y = groundY(x, z);
      const root = mul(mul(T(x, y, z), R(0, ry, 0)), [s, 0, 0, 0, s, 0, 0, 0, s, 0, 0, 0]);
      if (c.act === 'dog') { const ph = dist * 7; const b = mul(root, T(0, 0.02 * Math.abs(Math.sin(ph)), 0)); for (let i = 0; i < NB; i++) put(id, i, b); [[7, 0, 0.06, 0.2], [9, 2.6, -0.06, 0.2], [8, 3.4, 0.06, -0.19], [10, 0.6, -0.06, -0.19]].forEach(([q, o, px, pz]) => put(id, q, about(b, [px, 0.38, pz], R(0.75 * Math.sin(ph + o))))); put(id, 2, about(b, [0, 0.5, 0.25], R(0.1 * Math.sin(ph), 0.2 * Math.sin(time), 0))); put(id, 11, about(b, [0, 0.46, -0.25], R(0, 0, 0.5 * Math.sin(time * 14)))); continue; }
      let bob = 0, pel = [0, 0, 0], tor = [0, 0, 0], hd = [0, 0, 0], tL = [0.02, 0, 0.03], tR = [0.02, 0, -0.03], kL = 0, kR = 0, aL = null, aR = null, uL = [0.06, 0, 0.14], uR = [0.06, 0, -0.14], fL = -0.25, fR = -0.25, prop = null, pL, pR;
      const br = Math.sin(t * 1.5) * 0.012, sway = Math.sin(t * 0.55) * 0.5 + Math.sin(t * 0.23 + 1) * 0.5;
      if (c.path) { const run = c.act === 'run', A = run ? 0.75 : clamp(0.36 * c.sp, 0.28, 0.44), cyc = 4 * 0.88 * s * Math.sin(A) * (run ? 1.15 : 1), ph = dist / cyc * 6.2832, sn = Math.sin(ph), cs = Math.cos(ph); tL = [-A * sn - 0.04, 0, 0.02]; tR = [A * sn - 0.04, 0, -0.02]; kL = (run ? 1.5 : 0.85) * Math.max(0, cs) + 0.08; kR = (run ? 1.5 : 0.85) * Math.max(0, -cs) + 0.08; bob = (run ? 0.05 : 0.022) * Math.cos(ph * 2) - 0.03; pel = [0, 0.12 * sn, 0.035 * cs]; tor = [run ? 0.22 : 0.06, -0.2 * sn, -0.03 * cs]; hd = [run ? -0.15 : -0.04, 0.09 * sn, 0]; uL = [A * 0.9 * sn, 0, 0.13]; uR = [-A * 0.9 * sn, 0, -0.13]; fL = run ? -1.5 : -0.35 - 0.2 * Math.max(0, -sn); fR = run ? -1.5 : -0.35 - 0.2 * Math.max(0, sn); }
      else { pel = [0, 0, 0.03 * sway]; tor = [br + 0.02, 0.05 * sway, -0.035 * sway]; tL = [-0.02, 0.1, 0.05 - 0.03 * sway]; tR = [0.02, -0.12, -0.05 - 0.03 * sway]; hd = [0.02 + 0.04 * Math.sin(t * 0.7), 0.22 * Math.sin(t * 0.37 + id) * Math.sin(t * 0.13), 0]; }
      const g1 = (f, o = 0) => Math.max(0, Math.sin(t * f + o)) ** 2;
      switch (c.act) {
        case 'read': { const lift = g1(0.5) * 0.9; aL = [0.14, 1.27, 0.33]; aR = [-0.14 - 0.3 * lift, 1.27 + 0.42 * lift, 0.33 + 0.02 * lift]; prop = mul(T(0.0 + 0.06 * lift, 1.3, 0.345), R(-0.42, 0.16 * lift, 0.05 * Math.sin(t))); hd = [0.12 - 0.3 * lift, 0.28 * Math.sin(t * 0.45), 0]; tor = [0.0 - 0.05 * lift, 0.06 * Math.sin(t * 0.4), 0]; break; }
        case 'stern': aL = [0.02, 1.02, -0.2]; aR = [0.0, 1.0, -0.2]; pL = [0.8, 0, -0.3]; pR = [-0.8, 0, -0.3]; hd = [0.06, 0.35 * Math.sin(t * 0.3), 0]; tor[0] = -0.05; break;
        case 'mutter': hd = [0.03, 0.55 * smooth(0.2, 0.7, Math.sin(t * 0.32 + id)), 0.05]; aR = [-0.1, 1.42 - 0.35 * (1 - g1(0.32, id)), 0.2]; break;
        case 'arms': aL = [-0.12, 1.16, 0.2]; aR = [0.12, 1.12, 0.22]; pL = [1, -0.6, 0.1]; pR = [-1, -0.6, 0.1]; hd[0] = 0.02; hd[1] = 0.16 * Math.sin(t * 0.5); break;
        case 'smoke': aR = [-0.03, 1.5 - 0.0 * g1(0.4), 0.25]; prop = mul(T(-0.012, 1.585, 0.15), R(0.12, -0.2, 0)); aL = [0.14, 0.98, 0.14]; break;
        case 'brolly': case 'brollyWalk': { aR = [-0.17, 1.2, 0.24]; prop = mul(T(-0.17, 1.22, 0.26), R(0.1 + 0.03 * Math.sin(t * 1.3), 0, 0.1)); break; }
        case 'basket': case 'basketWalk': { aL = [0.2, 1.08, 0.2]; prop = mul(T(0.26, 0.92, 0.17), R(0.06 * Math.sin(t * 2), 0.3, 0)); if (c.act === 'basket') aR = [-0.16 + 0.1 * g1(0.8), 1.05 + 0.2 * g1(0.8), 0.3]; break; }
        case 'vend': { const k = g1(0.7, id), k2 = g1(0.43, id * 2); aL = [0.24 + 0.1 * k, 1.06 + 0.25 * k, 0.3 + 0.12 * k]; aR = [-0.2 - 0.12 * k2, 1.04 + 0.4 * k2, 0.3]; tor[0] = 0.1; hd = [-0.04, 0.35 * Math.sin(t * 0.6), 0]; break; }
        case 'point': aR = [-0.16, 1.12 + 0.1 * g1(0.6), 0.5]; tor[0] = 0.1; hd[0] = 0.18; break;
        case 'talk': { const k = g1(1.3, id), k2 = g1(0.9, id + 2); aL = [0.22, 1.08 + 0.26 * k, 0.24 + 0.08 * k]; aR = [-0.22, 1.06 + 0.24 * k2, 0.25]; hd = [0.05 * Math.sin(t * 2.4), 0.1 * Math.sin(t), 0.06 * Math.sin(t * 0.9)]; break; }
        case 'carry': aL = [0.25, 1.05, 0.32]; aR = [-0.25, 1.05, 0.32]; prop = mul(T(0, 1.13, 0.36), R(0, 0, 0.02 * Math.sin(t * 3))); tor[0] = -0.07; break;
        case 'sack': aL = [0.26, 1.52, 0.12]; aR = null; prop = mul(T(0.2, 1.62, -0.05), R(0, 0.3, 0)); tor[0] = 0.14; hd = [0, -0.25, -0.15]; break;
        case 'roll': { tor = [0.62, 0, 0]; pel[0] = 0.15; const hy = 0.72; aL = [0.2, 0.98, 0.45]; aR = [-0.2, 0.98, 0.45]; pL = [0.6, -1, -0.2]; pR = [-0.6, -1, -0.2]; prop = mul(T(0, 0.335 / s, 0.72), mul(R(dist / 0.335, 0, 0), [1 / s, 0, 0, 0, 1 / s, 0, 0, 0, 1 / s, 0, 0, 0])); hd[0] = -0.4; void hy; break; }
        case 'mend': { const k = Math.sin(t * 2.6); aL = [0.16, 1.02 + 0.04 * k, 0.32]; aR = [-0.12 - 0.05 * k, 1.05 - 0.05 * k, 0.33]; prop = mul(T(0, 0.98, 0.26), I()); tor[0] = 0.22; hd[0] = 0.28; break; }
        case 'sweep': { const k = Math.sin(t * 2.2); aL = [0.02 + 0.1 * k, 1.28, 0.3]; aR = [-0.12 + 0.18 * k, 0.98, 0.36]; prop = mul(T(-0.06 + 0.14 * k, 1.1, 0.34), R(-0.42, 0, -0.38 * k)); tor = [0.18, 0.22 * k, 0]; hd[0] = 0.2; break; }
        case 'fish': aL = [0.08, 1.1, 0.33]; aR = [-0.06, 1.02, 0.25]; prop = mul(T(0, 1.06, 0.3), R(-0.1 + 0.03 * Math.sin(t * 0.8), 0, 0)); break;
        case 'drink': { const k = smooth(0.1, 0.6, Math.sin(t * 0.8)); aR = [-0.13 + 0.08 * k, 1.16 + 0.34 * k, 0.3 - 0.06 * k]; prop = mul(T(-0.13 + 0.09 * k, 1.16 + 0.35 * k, 0.33 - 0.08 * k), R(-0.75 * k, 0, 0)); hd = [-0.22 * k, 0.15, 0]; aL = [0.2, 1.0, 0.1]; break; }
        case 'hammer': { const k = Math.abs(Math.sin(t * 3.4)); aR = [-0.2, 1.05 + 0.45 * k, 0.36]; prop = mul(T(-0.2, 1.05 + 0.45 * k, 0.38), R(0.35 - 0.95 * k, 0, 0)); aL = [0.12, 1.0, 0.4]; tor[0] = 0.3; hd[0] = 0.15; break; }
        default:
      }
      if (c.sit) { bob = -0.44; tL = [-1.5, 0.12, 0.05]; tR = [-1.45, -0.14, -0.05]; kL = 1.45; kR = 1.4; }
      const m0 = about(mul(root, T(0, bob, 0)), J.pel, R(...pel)), m1 = about(m0, J.tor, R(...tor)), m2 = about(m1, J.neck, R(...hd));
      put(id, PEL, m0); put(id, TOR, m1); put(id, HEAD, m2);
      const arm = (sd, a, u, f, pole, A, B) => { if (a) { const [q, w] = armIK(m1, sd, a, pole); put(id, A, q); put(id, B, w); } else { const q = about(m1, [sd * J.sh[0], J.sh[1], 0], R(...u)); put(id, A, q); put(id, B, about(q, [sd * J.sh[0], J.el, 0], R(f))); } };
      arm(1, aL, uL, fL, pL, UAL, FAL); arm(-1, aR, uR, fR, pR, UAR, FAR);
      const tl = about(m0, J.hip, R(...tL)), tr = about(m0, [-J.hip[0], J.hip[1], 0], R(...tR)); put(id, THL, tl); put(id, THR, tr); put(id, SHL, about(tl, [J.hip[0], J.kn, 0], R(kL))); put(id, SHR, about(tr, [-J.hip[0], J.kn, 0], R(kR)));
      const base = c.act === 'roll' ? root : c.act === 'smoke' ? about(m2, J.neck, I()) : m1; put(id, PROP, prop ? mul(base, prop) : m1);
    }
    tex.needsUpdate = true;
  }
  update(0);
  return { geometry: g.build(), tex, update, cast, npeople, NB };
}
