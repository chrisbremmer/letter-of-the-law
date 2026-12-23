// The lie of the land: an island hill cut by streets, with a straight stone quay on its south side.
import { noise2, clamp, lerp, smooth, Geo, M, rng, mixc, shade } from './geo.js';

export const QUAY_Z = 10, QUAY_Y = 1.5;
export const MARKET = { x: 0, z: -14, hw: 12, hd: 6.6, y: 4.9 };
export const PLAZA = { x: 13, z: -42, hw: 11, hd: 5.6, y: 16.2 };
export const LIGHT = { x: 36, z: 27 };

const ell = (x, z) => {
  const e = Math.hypot(x / 60, (z + 24) / 41), n = (noise2(x * .09 + 40, z * .09 + 40) - .5) * 9 + (noise2(x * .3 + 9, z * .3 + 3) - .5) * 2.5;
  return (1 - e) * 40 + n;
};
export const landDist = (x, z) => Math.min(ell(x, z), QUAY_Z - z);
function hill(x, z) {
  const r = clamp((0 - z) / 52);
  const h = QUAY_Y + 17.5 * Math.pow(r, 1.12) * (.92 + .16 * Math.sin(x * .055 + .4)) + (noise2(x * .07 + 5, z * .07 + 8) - .5) * 2.6 * r;
  const e = ell(x, z);
  return lerp(-3.5, h, smooth(-3, 1.5, e) * .32 + smooth(0, 13, e) * .68);
}
const PATHS = {
  quay: { w: 3.6, pts: [[-37, 3.6], [-20, 4.2], [0, 4.2], [18, 4.2], [34, 3.4]] },
  main: { w: 3.4, pts: [[-1, 3], [-1, -3], [-1, -9]] },
  axis: { w: 2.0, pts: [[4, -20], [6, -25], [9, -30], [13, -37]] },
  west: { w: 1.6, pts: [[-11, -14], [-20, -14.5], [-30, -18], [-37, -26], [-38, -36]] },
  east: { w: 1.6, pts: [[11, -14], [21, -13.5], [31, -16], [39, -23]] },
  cross: { w: 1.5, pts: [[-36, -28.5], [-23, -29.5], [-8, -28.5], [8, -28.8], [24, -29], [38, -24]] },
  stairW: { w: 1.3, pts: [[-19, 4], [-20.5, -5], [-20, -14.5]] },
  stairE: { w: 1.3, pts: [[19, 4], [20, -4], [21, -13.5]] },
  upper: { w: 1.5, pts: [[-24, -29.5], [-19, -38], [-8, -42.5], [3, -42]] },
  back: { w: 1.4, pts: [[25, -29], [30, -36], [23, -42]] },
  midW: { w: 1.1, pts: [[-9, -20], [-10, -24], [-9, -28.5]] },
};
// The market sits on a terrace; in front of it a paved court and a broad flight of steps lead down to the quay.
export const COURT = { x: 0, z: -3, hw: 13.4, hd: 4.4 }, STEPS = { x: -1, hw: 4, z0: -7.6, z1: -.9 };
const rectD = (x, z, r) => Math.max(Math.abs(x - r.x) - r.hw, Math.abs(z - r.z) - r.hd);
const base = (x, z) => rectD(x, z, MARKET) < .8 ? MARKET.y : rectD(x, z, PLAZA) < .8 ? PLAZA.y : hill(x, z);

export const streets = {}, samples = [];
for (const [name, p] of Object.entries(PATHS)) {
  const L = []; const P = p.pts, n = P.length;
  for (let i = 0; i < n - 1; i++) { // Catmull-Rom through the points, resampled every half metre
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], len = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.ceil(len / .5);
    for (let j = 0; j < k + (i === n - 2 ? 1 : 0); j++) {
      const t = j / k, f = (q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      L.push({ x: f(0), z: f(1), w: p.w, name });
    }
  }
  let ys = L.map((s) => base(s.x, s.z));
  for (let k = 0; k < 10; k++) ys = ys.map((y, i) => i === 0 || i === ys.length - 1 ? y : (ys[Math.max(0, i - 3)] + y * 2 + ys[Math.min(ys.length - 1, i + 3)]) / 4);
  L.forEach((s, i) => { s.y = name === 'quay' ? QUAY_Y : ys[i]; const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; s.dx = (b.x - a.x) / l; s.dz = (b.z - a.z) / l; });
  L.forEach((s, i) => { const a = L[Math.max(0, i - 2)], b = L[Math.min(L.length - 1, i + 2)]; s.slope = (b.y - a.y) / (Math.hypot(b.x - a.x, b.z - a.z) || 1); });
  streets[name] = L; samples.push(...L);
}
export function streetDist(x, z) {
  let best = 1e9, s0 = null;
  for (const s of samples) { const d = Math.hypot(s.x - x, s.z - z) - s.w; if (d < best) { best = d; s0 = s; } }
  return [best, s0];
}
export const pavedDist = (x, z) => Math.min(streetDist(x, z)[0], rectD(x, z, MARKET), rectD(x, z, PLAZA), rectD(x, z, COURT), z > .5 && Math.abs(x) < 40 ? .5 - z : 99);

// Height grid, baked once and then sampled by everything that stands on the ground.
export const G = { x0: -68, z0: -70, s: .4, nx: 341, nz: 201 };
const H = new Float32Array(G.nx * G.nz), PAVE = new Float32Array(G.nx * G.nz);
for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
  const x = G.x0 + i * G.s, z = G.z0 + j * G.s; let h = hill(x, z);
  let [d, s] = streetDist(x, z); if (s.name === 'main') d = 9; const dm = rectD(x, z, MARKET), dp = rectD(x, z, PLAZA);
  if (d < 2.4) h = lerp(s.y - (Math.abs(s.slope) > .15 ? .30 * smooth(.35, -.1, d) : 0), h, smooth(.2, 2.4, d)); // sunk a little under flights of steps
  if (dm < 2) h = lerp(MARKET.y, h, smooth(0, 2, dm));
  if (dp < 2.4) h = lerp(PLAZA.y, h, smooth(0, 2.4, dp));
  if (rectD(x, z, COURT) < .2 && z > -7.4) h = Math.abs(x - STEPS.x) < STEPS.hw + .3 ? lerp(MARKET.y, QUAY_Y, clamp((z - STEPS.z0) / (STEPS.z1 - STEPS.z0))) - .02 : QUAY_Y;
  if (z > 0 && ell(x, z) > 2) h = lerp(h, QUAY_Y, smooth(0, 1.5, z));
  H[j * G.nx + i] = h;
  PAVE[j * G.nx + i] = Math.min(d, dm, dp, rectD(x, z, COURT), ell(x, z) > 2 ? .4 - z : 99);
}
const samp = (A, x, z) => {
  const fx = clamp((x - G.x0) / G.s, 0, G.nx - 1.001), fz = clamp((z - G.z0) / G.s, 0, G.nz - 1.001), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * G.nx + i;
  return lerp(lerp(A[k], A[k + 1], a), lerp(A[k + G.nx], A[k + G.nx + 1], a), b);
};
export const groundY = (x, z) => samp(H, x, z);
export const paveD = (x, z) => samp(PAVE, x, z);

const FIELD = ['#b9b36a', '#94a35c', '#d2bd78', '#7f9a62', '#c9a968', '#a3ad72'];
export function fieldAt(x, z) { // strip fields on the outskirts, as an old surveyor would tint them
  const a = .35 + Math.floor((x + 200) / 26) * .5, u = x * Math.cos(a) + z * Math.sin(a), v = -x * Math.sin(a) + z * Math.cos(a);
  const i = Math.floor(u / 9 + noise2(v * .1, 3) * .5), j = Math.floor(v / 5.5), r = noise2(i * 7.7 + .5, j * 3.3 + .5);
  return { col: FIELD[Math.floor(r * 5.99)], edge: Math.min(Math.abs(u / 9 + noise2(v * .1, 3) * .5 - i), Math.abs(v / 5.5 - j)), r };
}
export function buildGround() {
  const g = new Geo(); g.id = 0; g.seed = 0;
  const cobble = '#d9c8a4', plaza = '#e4d5b0', grass = '#a4ad74', sand = '#e6d2a0', earth = '#c8b283';
  for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
    const x = G.x0 + i * G.s, z = G.z0 + j * G.s, k = j * G.nx + i, h = H[k];
    const hx = (H[j * G.nx + Math.min(G.nx - 1, i + 1)] - H[j * G.nx + Math.max(0, i - 1)]) / (2 * G.s), hz = (H[Math.min(G.nz - 1, j + 1) * G.nx + i] - H[Math.max(0, j - 1) * G.nx + i]) / (2 * G.s);
    const n = 1 / Math.hypot(hx, 1, hz), pd = PAVE[k], e = ell(x, z), steep = Math.hypot(hx, hz);
    let col = mixc(grass, earth, noise2(x * .12, z * .12 + 20) * .7), kind = 60; // kind: 0 paved .. 60 grass .. 120 field .. 180 rock/sand .. 250 walled bank
    const f = fieldAt(x, z), town = clamp(1 - Math.min(pd, 9) / 9);
    if (pd > 6.5 && e > 6 && steep < .75) { col = mixc(col, f.col, .85); kind = f.r > .62 ? 60 : 120; }
    if (pd < .15) { col = mixc(cobble, plaza, noise2(x * .3, z * .3)); kind = 0; } else if (pd < 1.6) { col = mixc(cobble, col, smooth(.1, 1.6, pd));  }
    if (steep > 1.05 || e < 1.4) { col = mixc(e < 3 ? sand : '#cdb994', col, .15); kind = 180; }
    if (steep > .8 && pd > -.2 && pd < 3.4 && e > 4) { col = mixc('#d9c9a6', '#c9b792', noise2(x, z)); kind = 250; } // cut banks beside streets are walled
    const kk = g.vert(x, h, z, -hx * n, n, -hz * n, x, z, col, M.GROUND); g.aux[kk * 4 + 2] = kind; g.aux[kk * 4] = 0;
  }
  for (let j = 0; j < G.nz - 1; j++) for (let i = 0; i < G.nx - 1; i++) {
    const a = j * G.nx + i, b = a + 1, c = a + G.nx, d = c + 1;
    if (Math.max(H[a], H[b], H[c], H[d]) < -.8) continue;
    if (G.z0 + (j + 1) * G.s > QUAY_Z - .2 && Math.abs(G.x0 + i * G.s) < 38) continue;
    g.idx.push(a, c, b, b, c, d);
  }
  return g;
}

// Signed distance to the shore for the engraved water lines. extra: rectangles/discs that also count as land.
export function coastField(extra, w = 384, h = 320, x0 = -96, z0 = -80, s = .5) {
  const inside = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + .5) * s, z = z0 + (j + .5) * s;
    inside[j * w + i] = (landDist(x, z) > 0 && groundY(x, z) > 0) || extra(x, z) ? 1 : 0;
  }
  const INF = 1e9, edt = (f, n, out, v, z) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) { let t; do { const r = v[k]; t = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (t <= z[k] && --k > -1); k++; v[k] = q; z[k] = t; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; out[q] = (q - r) * (q - r) + f[r]; } };
  const run = (want) => { const a = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), o = new Float64Array(n), v = new Int32Array(n), zz = new Float64Array(n + 1);
    for (let i = 0; i < w * h; i++) a[i] = inside[i] === want ? 0 : 1e6;
    for (let i = 0; i < w; i++) { for (let j = 0; j < h; j++) f[j] = a[j * w + i]; edt(f, h, o, v, zz); for (let j = 0; j < h; j++) a[j * w + i] = o[j]; }
    for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) f[i] = a[j * w + i]; edt(f, w, o, v, zz); for (let i = 0; i < w; i++) a[j * w + i] = o[i]; }
    return a; };
  const A = run(1), B = run(0), out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = (Math.sqrt(A[i]) - Math.sqrt(B[i])) * s;
  return { data: out, w, h, x0, z0, s };
}
