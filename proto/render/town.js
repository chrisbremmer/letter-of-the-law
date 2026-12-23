// Static world: terrain, 150 buildings, trees, lamps. Everything is written straight into typed arrays and
// merged into one geometry per ground chunk, so the whole town is ~16 draw calls and still frustum-culls.
import * as THREE from 'three';

export const SIZE = 160, SEA = 0;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function height(x, z) { // z = -80 hilltop, z = +80 sea bed
  const t = smooth(60, -80, z), bumps = Math.sin(x * .07 + 1) * Math.cos(z * .06) * 1.6 + Math.sin(x * .19 + z * .13) * .35;
  return -3 + 31 * t - smooth(34, 72, z) * 5 + bumps * smooth(50, 10, z) + Math.max(0, Math.abs(x) - 60) * .12 * t;
}

const ROW = 11, ROW0 = 25, LANE = 38; // house rows; the street runs along the seaward side of each row, lanes cross them
const mod = (a, m) => ((a % m) + m) % m, streetDist = (z) => Math.abs(mod(z - ROW0, ROW) - ROW / 2), laneDist = (x) => Math.abs(mod(x, LANE) - LANE / 2);
export const streetZ = (row) => ROW0 + ROW / 2 - ROW * row;
const _c = new THREE.Color();
class Writer { // growing vertex/index buffers: position f32x3, normal i8x4, uv f32x2, color u8x4 (sqrt-linear rgb + AO), mat u8x4 (layer, emissive, rough, -)
  constructor() { this.cap = 1 << 14; this.n = 0; this.ix = []; this.p = new Float32Array(this.cap * 3); this.nr = new Int8Array(this.cap * 4); this.uv = new Float32Array(this.cap * 2); this.c = new Uint8Array(this.cap * 4); this.m = new Uint8Array(this.cap * 4); }
  grow() { this.cap *= 2; for (const [k, s] of [['p', 3], ['nr', 4], ['uv', 2], ['c', 4], ['m', 4]]) { const o = this[k]; this[k] = new o.constructor(this.cap * s); this[k].set(o); } }
  v(x, y, z, nx, ny, nz, u, w, col, layer, em, rough) {
    if (this.n >= this.cap) this.grow(); const i = this.n++;
    this.p.set([x, y, z], i * 3); this.nr.set([nx * 127, ny * 127, nz * 127, 0], i * 4); this.uv[i * 2] = u; this.uv[i * 2 + 1] = w;
    this.c.set([Math.sqrt(col[0]) * 255, Math.sqrt(col[1]) * 255, Math.sqrt(col[2]) * 255, 255], i * 4); this.m.set([layer, em, rough * 255, 0], i * 4); return i;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nr.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.c.slice(0, n * 4), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.m.slice(0, n * 4), 4, false));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.ix), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const lin = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };

// Oriented box (basis = yaw, plus optional roll about local z for roof slopes). `seg` subdivides faces so vertex AO has somewhere to live.
function box(w, o, cx, cy, cz, sx, sy, sz, col, layer, { em = 0, rough = .85, seg = 0, roll = 0, skipBottom = true } = {}) {
  const cr = Math.cos(roll), sr = Math.sin(roll), hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const tp = (x, y, z) => { const X = x * cr - y * sr + cx, Y = x * sr + y * cr + cy, Z = z + cz; return [o.x + X * o.c + Z * o.s, o.y + Y, o.z - X * o.s + Z * o.c]; };
  const tn = (x, y, z) => { const X = x * cr - y * sr, Y = x * sr + y * cr; return [X * o.c + z * o.s, Y, -X * o.s + z * o.c]; };
  const F = [[1, 0, 0, sz, sy], [-1, 0, 0, sz, sy], [0, 1, 0, sx, sz], [0, -1, 0, sx, sz], [0, 0, 1, sx, sy], [0, 0, -1, sx, sy]];
  for (const [nx, ny, nz, lu, lv] of F) {
    if (ny < 0 && skipBottom) continue;
    const a = seg ? Math.max(1, Math.round(lu / seg)) : 1, b = seg ? Math.max(1, Math.round(lv / seg)) : 1, N = tn(nx, ny, nz), base = w.n;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) {
      const u = i / a * 2 - 1, v = j / b * 2 - 1;
      const P = nx ? tp(nx * hx, v * hy, -nx * u * hz) : ny ? tp(u * hx, ny * hy, -ny * v * hz) : tp(nz * u * hx, v * hy, nz * hz);
      w.v(P[0], P[1], P[2], N[0], N[1], N[2], u * lu / 2 + cx + cz, v * lv / 2 + cy, col, layer, em, rough);
    }
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = base + j * (a + 1) + i; w.ix.push(q, q + 1, q + a + 2, q, q + a + 2, q + a + 1); }
  }
}
function gable(w, o, x, y, z0, half, h, col) { // triangular wall under the roof, both ends
  for (const s of [1, -1]) { const z = z0 * s, P = (X, Y) => [o.x + X * o.c + z * o.s, o.y + Y, o.z - X * o.s + z * o.c], N = [s * o.s, 0, s * o.c];
    const ids = [[-half, y], [half, y], [0, y + h]].map(([X, Y]) => { const p = P(X + x, Y); return w.v(...p, ...N, X, Y, col, 0, 0, .9); }); w.ix.push(ids[0], ids[s > 0 ? 1 : 2], ids[s > 0 ? 2 : 1]); }
}
const WALLS = ['#e8dcc0', '#d9b98c', '#c9d2c4', '#e3c1a8', '#b9c4cc', '#efe6d2'].map(lin), ROOFS = ['#a4492f', '#8e3d2b', '#b5603a', '#6d4a40', '#55606a'].map(lin);
const WOOD = lin('#5a3d28'), STONE = lin('#8b857a'), GLASS = lin('#2a3640'), TRIM = lin('#f3ead8'), SHUT = ['#2f5d62', '#7b2d26', '#37543a', '#4a5a80'].map(lin);

function building(w, o, r, detail) {
  const W = 5 + r() * 2.2, D = 5 + r() * 1.8, floors = 2 + (r() < .4 ? 1 : 0), FH = 2.7, H = floors * FH, wall = WALLS[r() * WALLS.length | 0], roof = ROOFS[r() * ROOFS.length | 0], shut = SHUT[r() * SHUT.length | 0], seg = detail ? .9 : 0;
  box(w, o, 0, -1, 0, W + .3, 3, D + .3, STONE, 2, { seg });
  box(w, o, 0, H / 2 + .3, 0, W, H, D, wall, 0, { seg });
  for (let f = 1; f <= floors; f++) for (const s of [1, -1]) { box(w, o, 0, f * FH + .2, s * D / 2, W + .15, .18, .16, WOOD, 1); box(w, o, s * W / 2, f * FH + .2, 0, .16, .18, D + .15, WOOD, 1); }
  for (const a of [1, -1]) for (const b of [1, -1]) box(w, o, a * W / 2, H / 2 + .3, b * D / 2, .2, H, .2, WOOD, 1, { seg });
  for (let f = 0; f < floors; f++) for (const [axis, len, half] of [[0, W, D / 2], [1, D, W / 2]]) for (const s of [1, -1]) {
    const k = Math.floor(len / 1.9);
    for (let i = 0; i < k; i++) {
      const t = (i + .5) / k * len - len / 2, y = f * FH + 1.75, lit = r() < .45 ? 120 + r() * 135 : 0, door = f === 0 && axis === 0 && s === 1 && i === (k >> 1);
      const B = (du, dy, dn, su, sy, sn, col, layer, opt) => axis ? box(w, o, s * (half + dn), y + dy, t + du, sn, sy, su, col, layer, opt) : box(w, o, t + du, y + dy, s * (half + dn), su, sy, sn, col, layer, opt);
      if (door) { B(0, -.35, .03, 1, 2.1, .12, WOOD, 1); B(0, -1.45, .4, 1.4, .2, .8, STONE, 2); B(0, .9, .3, 1.5, .1, .7, WOOD, 1); continue; }
      B(0, 0, .0, .8, 1.1, .06, GLASS, 3, { em: lit, rough: .12 });
      if (!detail) continue;
      B(0, .6, .06, 1, .1, .14, TRIM, 1); B(0, -.6, .1, 1.1, .1, .24, TRIM, 1); B(.45, 0, .06, .1, 1.1, .12, TRIM, 1); B(-.45, 0, .06, .1, 1.1, .12, TRIM, 1);
      B(0, 0, .05, .05, 1.1, .06, TRIM, 1); B(0, .12, .05, .8, .05, .06, TRIM, 1);
      B(.75, 0, .05, .42, 1.15, .07, shut, 1); B(-.75, 0, .05, .42, 1.15, .07, shut, 1);
    }
  }
  const rise = W * .42, slope = Math.atan2(rise, W / 2), L = Math.hypot(rise, W / 2) + .5, rows = detail ? 9 : 1; gable(w, o, 0, H + .3, D / 2, W / 2, rise, wall);
  for (const s of [1, -1]) for (let k = 0; k < rows; k++) { // overlapping tile courses give a real stepped silhouette
    const t = (k + .5) / rows * L, x = s * t * Math.cos(slope), y = H + .38 + rise - t * Math.sin(slope) + (detail ? .04 : 0);
    box(w, o, x, y, 0, L / rows * 1.12, .12, D + .9, roof, 4, { seg: detail ? 1 : 0, roll: -s * (slope - (detail ? .07 : 0)), skipBottom: false });
  }
  box(w, o, 0, H + .45 + rise, 0, .35, .2, D + 1, roof, 4); box(w, o, W * .25, H + rise + .3, D * .2, .7, 2, .7, STONE, 2); box(w, o, W * .25, H + rise + 1.35, D * .2, .9, .15, .9, STONE, 2);
  if (detail) for (let i = 0; i < 5; i++) { const a = r() * 6.28, R = Math.max(W, D) * .72; box(w, o, Math.cos(a) * R, .4, Math.sin(a) * R, .6, .8, .6, WOOD, 1); }
}
function tree(w, x, y, z, r) {
  const o = { x, y, z, c: 1, s: 0 }, g = lin(r() < .5 ? '#5b7a35' : '#46692f'); box(w, o, 0, 1, 0, .3, 2.4, .3, WOOD, 1);
  for (let b = 0; b < 3; b++) { const R = 1.1 + r() * .7, cx = (r() - .5) * 1.4, cy = 2.8 + b * .8, cz = (r() - .5) * 1.4, base = w.n, U = 10, V = 7;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = i / U * 6.2832, e = j / V * Math.PI, n = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)], q = R * (1 + .12 * Math.sin(a * 5 + e * 7)); w.v(x + cx + n[0] * q, y + cy + n[1] * q, z + cz + n[2] * q, ...n, i * .5, j * .5, g, 5, 0, .95); }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const q = base + j * (U + 1) + i; w.ix.push(q, q + 1, q + U + 2, q, q + U + 2, q + U + 1); } }
}

export function buildTown({ detail = true, buildings = 150, chunks = 4 } = {}) {
  const r = rng(7), W = Array.from({ length: chunks * chunks }, () => new Writer()), at = (x, z) => W[Math.min(chunks - 1, Math.max(0, (x + SIZE / 2) / SIZE * chunks | 0)) + chunks * Math.min(chunks - 1, Math.max(0, (z + SIZE / 2) / SIZE * chunks | 0))];
  // Terrain is written into the same chunks, so ground and houses share one draw call.
  const res = (detail ? 256 : 128) / chunks, grass = lin('#7d8a4e'), sand = lin('#cdb98a'), cobble = lin('#9a9184'), t = [0, 0, 0];
  for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) { const w = W[cz * chunks + cx], base = w.n, S = SIZE / chunks, e = .3;
    for (let j = 0; j <= res; j++) for (let i = 0; i <= res; i++) { const x = (cx + i / res) * S - SIZE / 2, z = (cz + j / res) * S - SIZE / 2, y = height(x, z), nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      const street = streetDist(z) < 1.9 || laneDist(x) < 1.9, k = smooth(1.6, .4, y), g = street ? cobble : grass; for (let q = 0; q < 3; q++) t[q] = g[q] * (1 - k) + sand[q] * k; w.v(x, y, z, nx / l, 2 * e / l, nz / l, x, z, t, street ? 2 : 5, 0, .95); }
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) { const q = base + j * (res + 1) + i; w.ix.push(q, q + res + 1, q + 1, q + 1, q + res + 1, q + res + 2); } }
  const lamps = [], homes = []; let placed = 0;
  for (let row = 0; row < 10; row++) for (let i = 0; i < 20 && placed < buildings; i++) { // a street in front of every row
    const x = -74 + i * 7.8 + (r() - .5) * .4, z = ROW0 - row * ROW + (r() - .5) * .8; if (laneDist(x) < 4.2) continue;
    const yaw = (r() - .5) * .16 + (r() < .5 ? Math.PI : 0); building(at(x, z), { x, y: height(x, z), z, c: Math.cos(yaw), s: Math.sin(yaw) }, r, detail); homes.push([x, z]); placed++;
    if (i % 3 === 0) { const lx = x + 3.9, lz = z + 4.1, o = { x: lx, y: height(lx, lz), z: lz, c: 1, s: 0 }, w = at(lx, lz); box(w, o, 0, 1.4, 0, .12, 2.8, .12, WOOD, 1); box(w, o, 0, 2.95, 0, .36, .45, .36, TRIM, 3, { em: 255 }); lamps.push([lx, o.y + 2.9, lz]); }
  }
  for (let i = 0; i < 1500; i++) { const x = (r() - .5) * 156, z = -78 + r() * 104; if (streetDist(z) < 2.6 || laneDist(x) < 2.6 || homes.some(([a, b]) => Math.abs(a - x) < 5.4 && Math.abs(b - z) < 5)) continue; tree(at(x, z), x, height(x, z), z, r); }
  return { geometries: W.map((w) => w.geometry()), lamps, placed };
}

// Height field as a texture: water depth, foam and wading all read this instead of the scene depth buffer.
export function heightTexture(n = 256) {
  const d = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = THREE.DataUtils.toHalfFloat(height(((i + .5) / n - .5) * SIZE, ((j + .5) / n - .5) * SIZE));
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// All street lamps splatted into one top-down map: one fetch lights ground, walls and residents, whatever the lamp count.
export function lampTexture(lamps, n = 256) {
  const f = new Float32Array(n * n * 2), R = 9; // r = light, g = lamp height weighted by light, so roofs above a lamp stay dark
  for (const [x, y, z] of lamps) { const ci = (x / SIZE + .5) * n, cj = (z / SIZE + .5) * n, k = R / SIZE * n; for (let j = Math.max(0, cj - k | 0); j < Math.min(n, cj + k); j++) for (let i = Math.max(0, ci - k | 0); i < Math.min(n, ci + k); i++) { const d = Math.hypot(i + .5 - ci, j + .5 - cj) / k; if (d < 1) { const l = (1 - d * d) ** 2 / (1 + 12 * d * d), o = (j * n + i) * 2; f[o] += l; f[o + 1] += l * y; } } }
  const h = Uint16Array.from(f, (v, i) => THREE.DataUtils.toHalfFloat(i & 1 ? (f[i - 1] ? v / f[i - 1] : 0) : v * .8)); const t = new THREE.DataTexture(h, n, n, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// Texture array, one layer per surface: r = albedo variation, gb = normal, a = roughness variation.
export function detailArray(n = 256) {
  const L = 6, d = new Uint8Array(n * n * L * 4), r = rng(3), N = 64, noise = Float32Array.from({ length: N * N }, r);
  const vn = (x, y, px, py) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), g = (p, q) => noise[((q % py) & 63) * N + ((p % px) & 63)]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  const fbm = (u, v, a, b) => vn(u * a, v * b, a, b) * .5 + vn(u * a * 2, v * b * 2, a * 2, b * 2) * .3 + vn(u * a * 4, v * b * 4, a * 4, b * 4) * .2; // periods match the tile, so it repeats without seams
  const brick = (u, v, nx, ny, off, gap) => { const y = v * ny, row = Math.floor(y), x = u * nx + (row & 1) * off, fx = x - Math.floor(x), fy = y - row; return [Math.min(1, Math.min(fx, 1 - fx) / gap / nx * 8, Math.min(fy, 1 - fy) / gap / ny * 8), noise[(row & 63) * N + (((Math.floor(x) % nx) + nx) % nx)]]; };
  const H = [(u, v) => fbm(u, v, 16, 16) * .5 + .4, (u, v) => fbm(u, v, 32, 4) * .6 + .3, (u, v) => { const [e, c] = brick(u, v, 6, 8, .5, .3); return e * (.5 + c * .4) + fbm(u, v, 16, 16) * .15; }, () => .7, (u, v) => { const [e, c] = brick(u, v, 8, 4, .5, .15); return e * (.55 + c * .4); }, (u, v) => fbm(u, v, 16, 16) * .7 + .25];
  const h = new Float32Array(n * n);
  for (let l = 0; l < L; l++) { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = H[l](i / n, j / n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = h[j * n + i], dx = h[j * n + ((i + 1) % n)] - c, dy = h[((j + 1) % n) * n + i] - c, q = (l * n * n + j * n + i) * 4; d[q] = Math.min(255, c * 255); d[q + 1] = 127.5 - Math.max(-1, Math.min(1, dx * 4)) * 127; d[q + 2] = 127.5 - Math.max(-1, Math.min(1, dy * 4)) * 127; d[q + 3] = 200 - c * 80; } }
  const t = new THREE.DataArrayTexture(d, n, n, L); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
