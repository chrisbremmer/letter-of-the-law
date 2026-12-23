// Small geometry kit: every static thing in the town is written into one buffer so the whole
// place is a handful of draw calls. Each vertex carries a tint, a material number, metre-scale
// surface coordinates (the engraved lines follow those) and an object number (outlines use it).
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(f.range(lo, hi + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  return f;
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Material numbers, shared with the shader.
export const M = { PLASTER: 0, TILE: 1, STONE: 2, WOOD: 3, GROUND: 4, LEAF: 5, GLASS: 6, CLOTH: 7, BRICK: 8, PLAIN: 9, LAMP: 10, SLATE: 11, STRIPE: 12, INK: 13, THATCH: 14, ROCK: 15 };

const cache = new Map();
export function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  let c = cache.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); c = [n >> 16, (n >> 8) & 255, n & 255]; cache.set(hex, c); }
  return c;
}
export const shade = (hex, f) => rgb(hex).map((v) => clamp(v * f, 0, 255));
export const mixc = (a, b, t) => { a = rgb(a); b = rgb(b); return a.map((v, i) => lerp(v, b[i], t)); };

const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), nn = new THREE.Vector3();

export class Geo {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.uv = []; this.aux = []; this.idx = []; this.bone = [];
    this.stack = []; this.m = new THREE.Matrix4(); this.id = 1; this.seed = 0; this.curBone = 0; this.angle = 0; this.q = 1; // q < 1 builds a coarser copy of the same thing
  }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  at(x, y, z, ry = 0, s = 1) { const t = new THREE.Matrix4().makeRotationY(ry); if (s !== 1) t.scale(new THREE.Vector3(s, s, s)); t.setPosition(x, y, z); this.m.multiply(t); return this; }
  rot(ax, a) { const t = new THREE.Matrix4(); ax === 'x' ? t.makeRotationX(a) : ax === 'y' ? t.makeRotationY(a) : t.makeRotationZ(a); this.m.multiply(t); return this; }
  move(x, y, z) { this.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); return this; }
  // A new object number: neighbouring objects get an ink line between them.
  next() { this.id = (this.id + 67) % 239; return this; }
  vert(x, y, z, nx, ny, nz, u, v, col, mat) {
    v0.set(x, y, z).applyMatrix4(this.m); nn.set(nx, ny, nz).transformDirection(this.m);
    this.pos.push(v0.x, v0.y, v0.z); this.nor.push(nn.x * 127, nn.y * 127, nn.z * 127, 0);
    this.col.push(col[0], col[1], col[2], mat); this.uv.push(u, v);
    this.aux.push(this.id + 10, this.seed & 255, this.angle, 0); this.bone.push(this.curBone);
    return this.pos.length / 3 - 1;
  }
  quad(a, b, c, d, col, mat, uv) { // counter-clockwise seen from outside
    v0.fromArray(b).sub(v1.fromArray(a)); v2.fromArray(d).sub(v1); nn.crossVectors(v0, v2).normalize();
    const n = [nn.x, nn.y, nn.z]; col = rgb(col);
    if (!uv) { const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); uv = [0, 0, w, 0, w, h, 0, h]; }
    const i = this.vert(...a, ...n, uv[0], uv[1], col, mat); this.vert(...b, ...n, uv[2], uv[3], col, mat);
    this.vert(...c, ...n, uv[4], uv[5], col, mat); this.vert(...d, ...n, uv[6], uv[7], col, mat);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  tri(a, b, c, col, mat, uv) {
    v0.fromArray(b).sub(v1.fromArray(a)); v2.fromArray(c).sub(v1); nn.crossVectors(v0, v2).normalize();
    const n = [nn.x, nn.y, nn.z]; col = rgb(col);
    if (!uv) uv = [a[0] + a[2], a[1], b[0] + b[2], b[1], c[0] + c[2], c[1]];
    const i = this.vert(...a, ...n, uv[0], uv[1], col, mat); this.vert(...b, ...n, uv[2], uv[3], col, mat); this.vert(...c, ...n, uv[4], uv[5], col, mat);
    this.idx.push(i, i + 1, i + 2); return this;
  }
  // Box from its centre-bottom. skip: string of faces to leave out, any of "xXyYzZ" (lower case = negative side).
  box(cx, y, cz, w, h, d, col, mat = M.PLAIN, skip = '') {
    const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y + h, z0 = cz - d / 2, z1 = cz + d / 2;
    const q = (a, b, c, e, u0, v0_, w_, h_) => this.quad(a, b, c, e, col, mat, [u0, v0_, u0 + w_, v0_, u0 + w_, v0_ + h_, u0, v0_ + h_]);
    if (!skip.includes('Z')) q([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], x0, y, w, h);
    if (!skip.includes('z')) q([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], -x1, y, w, h);
    if (!skip.includes('X')) q([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], -z1 + 7.3, y, d, h);
    if (!skip.includes('x')) q([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], z0 + 3.1, y, d, h);
    if (!skip.includes('Y')) q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], x0, -z1, w, d);
    if (!skip.includes('y')) q([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], x0, z0, w, d);
    return this;
  }
  // Skin a stack of ellipse rings: {y, rx, rz, cx, cz, p}. p squares off the section. Used for limbs, hulls, pots, coats.
  loft(rings, seg, col, mat = M.PLAIN, o = {}) {
    if (this.q < 1) seg = Math.max(5, Math.round(seg * this.q));
    const { a0 = 0, a1 = Math.PI * 2, capTop = true, capBottom = true, inside = false } = o;
    const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-4; const pts = []; col = rgb(col);
    for (const r of rings) {
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const a = a0 + (a1 - a0) * j / seg; let c = Math.cos(a), s = Math.sin(a);
        if (r.p) { const k = Math.pow(Math.pow(Math.abs(c), r.p) + Math.pow(Math.abs(s), r.p), -1 / r.p); c *= k; s *= k; }
        const wob = r.w ? 1 + r.w * Math.sin(a * (r.n || 6) + (r.ph || 0)) : 1;
        row.push([(r.cx || 0) + c * r.rx * wob, r.y, (r.cz || 0) + s * (r.rz ?? r.rx) * wob]);
      }
      pts.push(row);
    }
    const base = this.pos.length / 3; let v = 0; const R = pts.length;
    for (let i = 0; i < R; i++) {
      if (i) v += Math.hypot(pts[i][0][0] - pts[i - 1][0][0], pts[i][0][1] - pts[i - 1][0][1], pts[i][0][2] - pts[i - 1][0][2]);
      let u = 0; const r = rings[i];
      for (let j = 0; j <= seg; j++) {
        const jm = full ? (j + seg - 1) % seg : Math.max(0, j - 1), jp = full ? (j + 1) % seg : Math.min(seg, j + 1);
        const im = Math.max(0, i - 1), ip = Math.min(R - 1, i + 1), P = pts[i][j];
        v0.set(pts[i][jp][0] - pts[i][jm][0], pts[i][jp][1] - pts[i][jm][1], pts[i][jp][2] - pts[i][jm][2]);
        v1.set(pts[ip][j][0] - pts[im][j][0], pts[ip][j][1] - pts[im][j][1], pts[ip][j][2] - pts[im][j][2]);
        nn.crossVectors(v1, v0); if (nn.lengthSq() < 1e-12) nn.set(0, i ? 1 : -1, 0); nn.normalize();
        const N = [nn.x, nn.y, nn.z]; if (inside) N.forEach((x, k) => N[k] = -x);
        if (j) u += (r.rx + (r.rz ?? r.rx)) / 2 * (a1 - a0) / seg;
        this.vert(...P, ...N, u, o.v ? r.y : v, col, mat);
      }
    }
    const S = seg + 1;
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * S + j, b = a + 1, c = a + S, d = c + 1;
      inside ? this.idx.push(a, b, c, b, d, c) : this.idx.push(a, c, b, b, c, d);
    }
    const cap = (row, r, ny) => {
      const c = this.vert(r.cx || 0, r.y, r.cz || 0, 0, ny, 0, 0, 0, col, mat), s = this.pos.length / 3;
      for (const p of row) this.vert(...p, 0, ny, 0, p[0], p[2], col, mat);
      for (let j = 0; j < seg; j++) ny > 0 ? this.idx.push(c, s + j + 1, s + j) : this.idx.push(c, s + j, s + j + 1);
    };
    if (full && capBottom && rings[0].rx > .004) cap(pts[0], rings[0], -1);
    if (full && capTop && rings[R - 1].rx > .004) cap(pts[R - 1], rings[R - 1], 1);
    return this;
  }
  cyl(cx, y, cz, r0, r1, h, seg, col, mat = M.PLAIN) { return this.loft([{ y, rx: r0, cx, cz }, { y: y + h, rx: r1, cx, cz }], seg, col, mat); }
  // Straight round bar between two points; ropes, poles, limbs of trees.
  bar(a, b, r0, r1, col, mat = M.WOOD, seg = 5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); d.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    this.push(); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...a), q, new THREE.Vector3(1, 1, 1)));
    this.loft([{ y: 0, rx: r0 }, { y: L, rx: r1 }], seg, col, mat); return this.pop();
  }
  // Hanging rope between two points.
  rope(a, b, sag, r, col, n = 8) {
    let p = a;
    for (let i = 1; i <= n; i++) { const t = i / n, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; this.bar(p, q, r, r, col, M.INK, 3); p = q; }
    return this;
  }
  // Lumpy ellipsoid: foliage, sacks, rocks, fruit.
  blob(cx, cy, cz, rx, ry, rz, col, mat, lump = .15, seg = 9, sd = 1) {
    if (this.q < 1) { if (Math.max(rx, ry, rz) < .035) return this; seg = Math.max(5, Math.round(seg * this.q)); }
    const rings = Math.max(4, Math.round(seg * .7)), base = this.pos.length / 3; col = rgb(col);
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const th = Math.PI * i / rings, ph = 2 * Math.PI * (j % seg) / seg;
      const nx = Math.sin(th) * Math.cos(ph), ny = -Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
      const k = 1 + lump * (noise2(nx * 2.3 + sd * 7.1 + 9, ny * 2.3 + nz * 1.7 + sd * 3.3 + 9) * 2 - 1);
      this.vert(cx + nx * rx * k, cy + ny * ry * k, cz + nz * rz * k, nx / rx, ny / ry, nz / rz, j / seg * 2 * Math.PI * rx, ny * ry * 1.4, col, mat);
    }
    const S = seg + 1;
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = base + i * S + j; this.idx.push(a, a + S, a + 1, a + 1, a + S, a + S + 1); }
    return this;
  }
  // A surface from f(s,t) -> [x,y,z]; double-sided if asked (sails, awnings, flags).
  sheet(f, nu, nv, col, mat, uvS = 1, uvT = 1, two = true) {
    if (this.q < 1) { nu = Math.max(2, Math.round(nu * this.q)); nv = Math.max(1, Math.round(nv * this.q)); }
    col = rgb(col); const e = 1e-3;
    for (const side of two ? [1, -1] : [1]) {
      const base = this.pos.length / 3;
      for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
        const s = j / nu, t = i / nv, p = f(s, t), a = f(s + e, t), b = f(s, t + e);
        v0.set(a[0] - p[0], a[1] - p[1], a[2] - p[2]); v1.set(b[0] - p[0], b[1] - p[1], b[2] - p[2]); nn.crossVectors(v0, v1).normalize().multiplyScalar(side);
        const o = side < 0 ? .012 : 0;
        this.vert(p[0] + nn.x * o, p[1] + nn.y * o, p[2] + nn.z * o, nn.x, nn.y, nn.z, s * uvS, t * uvT, col, mat);
      }
      const S = nu + 1;
      for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = base + i * S + j; side > 0 ? this.idx.push(a, a + 1, a + S + 1, a, a + S + 1, a + S) : this.idx.push(a, a + S + 1, a + 1, a, a + S, a + S + 1); }
    }
    return this;
  }
  build(bones = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.col), 4));
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aAux', new THREE.BufferAttribute(new Uint8Array(this.aux), 4));
    if (bones) g.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(this.bone), 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    return g;
  }
  get tris() { return this.idx.length / 3; }
}
