// Geometry builder: every static object in town is written into a few large vertex buffers.
import * as THREE from 'three';

export const L = { PLASTER: 0, RUBBLE: 1, ASHLAR: 2, SLATE: 3, PLANK: 4, COBBLE: 5, FLAG: 6, GRASS: 7, ROCK: 8, CLOTH: 9, DIRT: 10, BRICK: 11, CLAY: 12, METAL: 13, TIMBER: 14, NOISE: 15 };
export const F = { NONE: 0, GLASS: 1, LAMP: 2, LEAF: 3, SKIN: 4, CLOTH: 5, WALL: 6, METAL: 7, SAIL: 8, GROUND: 9, QUAY: 10, ROOF: 11, PAINT: 12, CLOCK: 13, POOL: 14 };

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (lo, hi) => lo + (hi - lo) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  return f;
}
const hexCache = new Map();
export function hex(c) {
  if (typeof c !== 'number') return c;
  let v = hexCache.get(c);
  if (!v) { v = [(c >> 16) & 255, (c >> 8) & 255, c & 255]; hexCache.set(c, v); }
  return v;
}
export const shade = (c, k) => { const h = hex(c); return [Math.min(255, h[0] * k), Math.min(255, h[1] * k), Math.min(255, h[2] * k)]; };
export const mixc = (a, b, t) => { const p = hex(a), q = hex(b); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };

export class Geo {
  constructor(cap = 4096) {
    this.nv = 0; this.ni = 0; this.cv = cap; this.ci = cap * 2;
    this.pos = new Float32Array(cap * 3); this.nor = new Int8Array(cap * 4); this.uv = new Float32Array(cap * 2);
    this.col = new Uint8Array(cap * 4); this.mat = new Uint8Array(cap * 4); this.idx = new Uint32Array(this.ci);
    this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.stack = [];
    this.st = { layer: 0, flag: 0, col: [255, 255, 255], rnd: 0, par: 0, ao: 255 };
    this.extra = null;
  }
  growV(n) {
    if (this.nv + n <= this.cv) return;
    while (this.nv + n > this.cv) this.cv *= 2;
    const g = (a, k) => { const b = new a.constructor(this.cv * k); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 4); this.uv = g(this.uv, 2); this.col = g(this.col, 4); this.mat = g(this.mat, 4);
  }
  growI(n) { if (this.ni + n <= this.ci) return; while (this.ni + n > this.ci) this.ci *= 2; const b = new Uint32Array(this.ci); b.set(this.idx); this.idx = b; }
  // --- transforms: m = [r00 r01 r02 r10 r11 r12 r20 r21 r22 tx ty tz], p' = R p + t
  push() { this.stack.push(this.m.slice()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  move(x, y, z) { const m = this.m; m[9] += m[0] * x + m[1] * y + m[2] * z; m[10] += m[3] * x + m[4] * y + m[5] * z; m[11] += m[6] * x + m[7] * y + m[8] * z; return this; }
  rotY(a) { const c = Math.cos(a), s = Math.sin(a), m = this.m; for (let r = 0; r < 9; r += 3) { const x = m[r], z = m[r + 2]; m[r] = x * c - z * s; m[r + 2] = x * s + z * c; } return this; }
  rotX(a) { const c = Math.cos(a), s = Math.sin(a), m = this.m; for (let r = 0; r < 9; r += 3) { const y = m[r + 1], z = m[r + 2]; m[r + 1] = y * c + z * s; m[r + 2] = -y * s + z * c; } return this; }
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a), m = this.m; for (let r = 0; r < 9; r += 3) { const x = m[r], y = m[r + 1]; m[r] = x * c + y * s; m[r + 1] = -x * s + y * c; } return this; }
  scale(x, y = x, z = x) { const m = this.m; for (let r = 0; r < 9; r += 3) { m[r] *= x; m[r + 1] *= y; m[r + 2] *= z; } return this; }
  tp(x, y, z) { const m = this.m; return [m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]]; }
  // --- material state
  set(layer, col = 0xffffff, flag = 0, par = 0, rnd = Math.random) { const s = this.st; s.layer = layer; s.col = hex(col); s.flag = flag; s.par = par; s.ao = 255; if (typeof rnd === 'number') s.rnd = rnd; return this; }
  v(x, y, z, nx, ny, nz, u, w, ao) {
    if (this.nv + 1 > this.cv) this.growV(1);
    const i = this.nv++, m = this.m, s = this.st, p = this.pos, c = this.col, a = this.mat, n = this.nor;
    p[i * 3] = m[0] * x + m[1] * y + m[2] * z + m[9]; p[i * 3 + 1] = m[3] * x + m[4] * y + m[5] * z + m[10]; p[i * 3 + 2] = m[6] * x + m[7] * y + m[8] * z + m[11];
    const a0 = m[0] * nx + m[1] * ny + m[2] * nz, a1 = m[3] * nx + m[4] * ny + m[5] * nz, a2 = m[6] * nx + m[7] * ny + m[8] * nz, l = 127 / (Math.hypot(a0, a1, a2) || 1);
    n[i * 4] = a0 * l; n[i * 4 + 1] = a1 * l; n[i * 4 + 2] = a2 * l;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = w;
    c[i * 4] = s.col[0]; c[i * 4 + 1] = s.col[1]; c[i * 4 + 2] = s.col[2]; c[i * 4 + 3] = ao === undefined ? s.ao : ao;
    a[i * 4] = s.layer; a[i * 4 + 1] = s.flag; a[i * 4 + 2] = s.rnd; a[i * 4 + 3] = s.par;
    return i;
  }
  tri(a, b, c) { if (this.ni + 3 > this.ci) this.growI(3); this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  // planar quad a,b,c,d counter-clockwise; uv given or derived from edge lengths
  quad(a, b, c, d, uv, ao) {
    const e0 = b[0] - a[0], e1 = b[1] - a[1], e2 = b[2] - a[2], f0 = d[0] - a[0], f1 = d[1] - a[1], f2 = d[2] - a[2];
    const nx = e1 * f2 - e2 * f1, ny = e2 * f0 - e0 * f2, nz = e0 * f1 - e1 * f0, l = Math.hypot(nx, ny, nz) || 1;
    if (!uv) { const w = Math.hypot(e0, e1, e2), h = Math.hypot(f0, f1, f2); uv = [0, 0, w, 0, w, h, 0, h]; }
    const A = ao || [];
    const i = this.v(a[0], a[1], a[2], nx / l, ny / l, nz / l, uv[0], uv[1], A[0]);
    this.v(b[0], b[1], b[2], nx / l, ny / l, nz / l, uv[2], uv[3], A[1]); this.v(c[0], c[1], c[2], nx / l, ny / l, nz / l, uv[4], uv[5], A[2]); this.v(d[0], d[1], d[2], nx / l, ny / l, nz / l, uv[6], uv[7], A[3]);
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }
  // box centred on x,z with its bottom at y. skip: string of faces to leave out (udlrfb). bevel in metres.
  box(x, y, z, w, h, d, { skip = '', bevel = 0, uo = 0, vo = 0 } = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    const long = this.st.layer === L.TIMBER || this.st.layer === L.PLANK;
    const face = (a, b, c, e, fw, fh) => { let uv = [uo, vo, uo + fw, vo, uo + fw, vo + fh, uo, vo + fh]; if (long && fw > fh) uv = [vo, uo, vo, uo + fw, vo + fh, uo + fw, vo + fh, uo]; this.quad(a, b, c, e, uv); };
    const k = bevel;
    if (!k) {
      if (!skip.includes('f')) face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], w, h);
      if (!skip.includes('b')) face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], w, h);
      if (!skip.includes('r')) face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], d, h);
      if (!skip.includes('l')) face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], d, h);
      if (!skip.includes('u')) face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], w, d);
      if (!skip.includes('d')) face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], w, d);
      return this;
    }
    if (!skip.includes('f')) face([x0 + k, y0, z1], [x1 - k, y0, z1], [x1 - k, y1 - k, z1], [x0 + k, y1 - k, z1], w, h);
    if (!skip.includes('b')) face([x1 - k, y0, z0], [x0 + k, y0, z0], [x0 + k, y1 - k, z0], [x1 - k, y1 - k, z0], w, h);
    if (!skip.includes('r')) face([x1, y0, z1 - k], [x1, y0, z0 + k], [x1, y1 - k, z0 + k], [x1, y1 - k, z1 - k], d, h);
    if (!skip.includes('l')) face([x0, y0, z0 + k], [x0, y0, z1 - k], [x0, y1 - k, z1 - k], [x0, y1 - k, z0 + k], d, h);
    face([x0 + k, y1, z1 - k], [x1 - k, y1, z1 - k], [x1 - k, y1, z0 + k], [x0 + k, y1, z0 + k], w, d);
    if (!skip.includes('d')) face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], w, d);
    face([x0 + k, y1 - k, z1], [x1 - k, y1 - k, z1], [x1 - k, y1, z1 - k], [x0 + k, y1, z1 - k], w, k * 1.4);
    face([x1 - k, y1 - k, z0], [x0 + k, y1 - k, z0], [x0 + k, y1, z0 + k], [x1 - k, y1, z0 + k], w, k * 1.4);
    face([x1, y1 - k, z1 - k], [x1, y1 - k, z0 + k], [x1 - k, y1, z0 + k], [x1 - k, y1, z1 - k], d, k * 1.4);
    face([x0, y1 - k, z0 + k], [x0, y1 - k, z1 - k], [x0 + k, y1, z1 - k], [x0 + k, y1, z0 + k], d, k * 1.4);
    face([x1 - k, y0, z1], [x1, y0, z1 - k], [x1, y1 - k, z1 - k], [x1 - k, y1 - k, z1], k * 1.4, h);
    face([x1, y0, z0 + k], [x1 - k, y0, z0], [x1 - k, y1 - k, z0], [x1, y1 - k, z0 + k], k * 1.4, h);
    face([x0, y0, z1 - k], [x0 + k, y0, z1], [x0 + k, y1 - k, z1], [x0, y1 - k, z1 - k], k * 1.4, h);
    face([x0 + k, y0, z0], [x0, y0, z0 + k], [x0, y1 - k, z0 + k], [x0 + k, y1 - k, z0], k * 1.4, h);
    return this;
  }
  // surface of revolution around local y. profile: [[r,y],...]
  lathe(x, y, z, prof, seg = 12, { smooth = true, cap = true, a0 = 0, a1 = Math.PI * 2 } = {}) {
    let v = 0; const n = prof.length;
    const rows = smooth ? [prof] : prof.slice(0, -1).map((p, i) => [p, prof[i + 1]]);
    for (const row of rows) {
      const base = this.nv;
      for (let j = 0; j < row.length; j++) {
        const [r, yy] = row[j], p0 = row[Math.max(0, j - 1)], p1 = row[Math.min(row.length - 1, j + 1)];
        const dr = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dr, dy) || 1;
        if (j) v += Math.hypot(r - row[j - 1][0], yy - row[j - 1][1]);
        for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a); this.v(x + r * c, y + yy, z + r * s, c * dy / l, -dr / l, s * dy / l, i / seg * Math.PI * 2 * Math.max(0.05, row[0][0]), v); }
      }
      for (let j = 0; j < row.length - 1; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); }
    }
    if (cap && prof[n - 1][0] > 1e-3) { const [r, yy] = prof[n - 1]; const c0 = this.v(x, y + yy, z, 0, 1, 0, 0, 0); for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; this.v(x + r * Math.cos(a), y + yy, z + r * Math.sin(a), 0, 1, 0, r * Math.cos(a), r * Math.sin(a)); } for (let i = 0; i < seg; i++) this.tri(c0, c0 + i + 2, c0 + i + 1); }
    return this;
  }
  cyl(x, y, z, r0, r1, h, seg = 10, opt) { return this.lathe(x, y, z, [[r0, 0], [r1, h]], seg, opt); }
  // tube through points with radius r (number or fn of t)
  tube(pts, r, seg = 6, { cap = false } = {}) {
    const n = pts.length, base = this.nv; let px = 0, py = 1, pz = 0, v = 0; const rf = typeof r === 'function' ? r : () => r;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (i === 0) { if (Math.abs(ty) > 0.9) { px = 1; py = 0; } }
      let d = px * tx + py * ty + pz * tz; px -= d * tx; py -= d * ty; pz -= d * tz; d = Math.hypot(px, py, pz) || 1; px /= d; py /= d; pz /= d;
      const qx = ty * pz - tz * py, qy = tz * px - tx * pz, qz = tx * py - ty * px, R = rf(i / (n - 1)), c = pts[i];
      if (i) v += Math.hypot(c[0] - pts[i - 1][0], c[1] - pts[i - 1][1], c[2] - pts[i - 1][2]);
      for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, co = Math.cos(t), s = Math.sin(t), nx = px * co + qx * s, ny = py * co + qy * s, nz = pz * co + qz * s; this.v(c[0] + nx * R, c[1] + ny * R, c[2] + nz * R, nx, ny, nz, j / seg * R * 6.28, v); }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1; this.tri(a, a + 1, b); this.tri(a + 1, b + 1, b); }
    if (cap) for (const e of [0, n - 1]) { const c = pts[e], o = base + e * (seg + 1), k = this.v(c[0], c[1], c[2], 0, 1, 0, 0, 0); for (let j = 0; j < seg; j++) e ? this.tri(k, o + j, o + j + 1) : this.tri(k, o + j + 1, o + j); }
    return this;
  }
  // grid patch: fn(u,v) -> [x,y,z]; normals from differences. two sided optional
  patch(nu, nv, fn, { uvs = 1, vvs = 1, both = false, flip = false } = {}) {
    const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    const at = (i, j) => P[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))];
    for (const side of both ? [1, -1] : [flip ? -1 : 1]) {
      const base = this.nv;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), p = at(i, j);
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
        this.v(p[0], p[1], p[2], (uy * vz - uz * vy) * side, (uz * vx - ux * vz) * side, (ux * vy - uy * vx) * side, i / nu * uvs, j / nv * vvs);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; if (side > 0) { this.tri(a, a + 1, b); this.tri(a + 1, b + 1, b); } else { this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); } }
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.nv;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('col', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('mat', new THREE.BufferAttribute(this.mat.slice(0, n * 4), 4, false));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
