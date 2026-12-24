// Procedural "carpentry": every piece is cut from a block, bevelled, given its own grain
// direction and pushed into one big vertex buffer. One material draws the whole town.
// Called by everything in stage/ that has a shape. Carving is most of the start-up time, so vert, quad and push make no garbage.
import * as THREE from 'three';

export function rng(seed) {
  let s = seed >>> 0;
  // f.set starts the row again, so that one house can be carved the same whatever was carved before it
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.set = (n) => { s = n >>> 0; };
  f.r = (a, b) => a + (b - a) * f();
  f.pick = (a) => a[Math.floor(f() * a.length)];
  f.int = (a, b) => Math.floor(f.r(a, b + 1));
  return f;
}
// Texture layers (see textures.js) and shader specials.
export const L = { PAINT: 0, RAW: 1, WALNUT: 2, FELT: 3, LINEN: 4, BRASS: 5, GOUGE: 6, COBBLE: 7, CLAP: 8, ASHLAR: 9, GLASS: 16, LAMP: 17, SKIN: 18, VELVET: 19, SIGN: 20, COTTON: 21, PRINT: 22 };

const hexCache = new Map();
export function hex(c) {
  if (Array.isArray(c)) return c;
  let v = hexCache.get(c);
  if (!v) { v = [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255].map((x) => Math.pow(x, 2.2)); hexCache.set(c, v); }
  return v; // linear
}
export const mixc = (a, b, t) => { a = hex(a); b = hex(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const vary = (c, r, amt = 0.08) => { c = hex(c); const k = 1 + (r() * 2 - 1) * amt, h = (r() * 2 - 1) * amt * 0.5; return [c[0] * k * (1 + h), c[1] * k, c[2] * k * (1 - h)]; };

const TM = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
const QN = [0, 0, 0], LP = [0, 0, 0], LN = [0, 0, 0]; // what quad() and lathe() are working on
const TURNS = new Map();
/** Cosines and sines of one turn of the lathe. The same few are wanted a hundred thousand times. */
export function turn(seg, arc, a0) {
  const key = arc === Math.PI * 2 && !a0 ? seg : `${seg} ${arc} ${a0}`; let t = TURNS.get(key); if (t) return t; t = [new Float64Array(seg + 1), new Float64Array(seg + 1)];
  for (let k = 0; k <= seg; k++) { const a = a0 + arc * k / seg; t[0][k] = Math.cos(a); t[1][k] = Math.sin(a); }
  if (TURNS.size < 400) TURNS.set(key, t); return t;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), hyp = (x, y) => Math.sqrt(x * x + y * y); // Math.hypot is ten times slower
const norm = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Builder {
  constructor(seed = 1, cap = 1 << 16) {
    this.r = rng(seed); this.n = 0; this.ni = 0; this.cap = cap; this.icap = cap * 2;
    this.pos = new Float32Array(cap * 3); this.nor = new Int8Array(cap * 4); this.col = new Uint8Array(cap * 4);
    this.uv = new Float32Array(cap * 3); this.rect = new Uint16Array(cap * 4); this.mat = new Uint8Array(cap * 4); this.bon = new Float32Array(cap);
    this.idx = new Uint32Array(this.icap);
    this.pool = [new THREE.Matrix4()]; this.depth = 0; this.m = this.pool[0];
    this.c = [1, 1, 1]; this.layer = 0; this.rough = 0.6; this.metal = 0; this.wear = 0.5; this.bone = 0; this.ou = 0; this.ov = 0; this.seed = 0; this.lamps = []; this.q = 1; this.atlas = null; this.site = -1; // site: whose windows and lamps these are, an id of data/sites.js. q < 1 turns coarser work for distance versions
  }
  grow(to = this.cap * 2) {
    this.cap = to;
    const g = (a, k) => { const b = new a.constructor(this.cap * k); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 4); this.col = g(this.col, 4); this.uv = g(this.uv, 3); this.rect = g(this.rect, 4); this.mat = g(this.mat, 4); this.bon = g(this.bon, 1);
  }
  mt(c, layer = 0, rough = 0.6, metal = 0, wear = 0.5) { this.c = hex(c); this.layer = layer; this.rough = rough; this.metal = metal; this.wear = wear; return this; }
  // common stocks
  paint(c, wear = 0.5, rough = 0.52) { return this.mt(c, L.PAINT, rough, 0, wear); }
  raw(c = 0xc79a63, rough = 0.62) { return this.mt(c, L.RAW, rough, 0, 0); }
  walnut(c = 0x6b4227, rough = 0.42) { return this.mt(c, L.WALNUT, rough, 0, 0.15); }
  brass(c = 0xdc9f52, rough = 0.27) { return this.mt(c, L.BRASS, rough, 1, 0); }
  iron(c = 0x3a3a40) { return this.mt(c, L.BRASS, 0.5, 0.8, 0); }
  felt(c) { return this.mt(c, L.FELT, 0.95, 0, 0); }
  linen(c) { return this.mt(c, L.LINEN, 0.9, 0, 0); }
  // turn round y, then x, then z, as an Euler 'YXZ'
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    const p = this.m.elements, m = this.pool[++this.depth] ??= new THREE.Matrix4(), e = m.elements;
    const a = Math.cos(ry), b = Math.sin(ry), c = Math.cos(rx), d = Math.sin(rx), f = Math.cos(rz), g = Math.sin(rz);
    const x0 = (a * f + b * d * g) * s, x1 = c * g * s, x2 = (a * d * g - b * f) * s, y0 = (b * d * f - a * g) * s, y1 = c * f * s, y2 = (b * g + a * d * f) * s, z0 = b * c * s, z1 = -d * s, z2 = a * c * s;
    for (let i = 0; i < 3; i++) {
      const u = p[i], v = p[i + 4], w = p[i + 8]; e[i] = u * x0 + v * x1 + w * x2; e[i + 4] = u * y0 + v * y1 + w * y2; e[i + 8] = u * z0 + v * z1 + w * z2; e[i + 12] = u * x + v * y + w * z + p[i + 12];
    }
    e[3] = e[7] = e[11] = 0; e[15] = 1; this.m = m; return this;
  }
  pop() { this.m = this.pool[--this.depth]; return this; }
  at(x, y, z, ry, rx, rz, s, fn) { if (typeof ry === 'function') { fn = ry; ry = rx = rz = 0; s = 1; } else if (typeof rx === 'function') { fn = rx; rx = rz = 0; s = 1; } this.push(x, y, z, ry, rx, rz, s); fn(this); return this.pop(); }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  lamp(x, y, z, color, power, radius) { const p = this.world(x, y, z); this.lamps.push({ p, color: hex(color), power, radius }); }
  newGrain() { this.ou = this.r() * 7; this.ov = this.r() * 7; this.seed = this.r(); }
  // nine tenths of all carving time once passed through here: no garbage, and the colour is worked out once for each pot of paint
  vert(p, n, u, v, edge = 0, rx = 50, ry = 50, rw = 100, rh = 100) {
    if (this.n >= this.cap) this.grow();
    const i = this.n++, i3 = i * 3, i4 = i * 4, e = this.m.elements, x = p[0], y = p[1], z = p[2], P = this.pos, N = this.nor, K = this.col,
      T = this.uv, R = this.rect, M = this.mat, nx = n[0], ny = n[1], nz = n[2];
    P[i3] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[i3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz,
      l = 127 / (Math.sqrt(a * a + b * b + c * c) || 1); N[i4] = a * l; N[i4 + 1] = b * l; N[i4 + 2] = c * l;
    const C = this.c; if (C !== this.pot) { this.pot = C; this.p0 = Math.min(255, Math.sqrt(C[0]) * 255) | 0;
      this.p1 = Math.min(255, Math.sqrt(C[1]) * 255) | 0; this.p2 = Math.min(255, Math.sqrt(C[2]) * 255) | 0; }
    K[i4] = this.p0; K[i4 + 1] = this.p1; K[i4 + 2] = this.p2; K[i4 + 3] = edge * 255;
    T[i3] = u + this.ou; T[i3 + 1] = v + this.ov; T[i3 + 2] = this.seed; 
    // where on its board a point lies, for wear along the edges: centimetres are plenty, and it halves what the card must read
    R[i4] = Math.min(65535, rx * 655.35); R[i4 + 1] = Math.min(65535, ry * 655.35); R[i4 + 2] = Math.min(65535, rw * 655.35);
      R[i4 + 3] = Math.min(65535, rh * 655.35);
    // glass and lamps have no wear: that byte says whose they are
    const L0 = this.layer; M[i4] = this.rough * 255; M[i4 + 1] = this.metal * 255; M[i4 + 2] = L0;
      M[i4 + 3] = L0 === 16 || L0 === 17 ? this.site + 1 : this.wear * 255; this.bon[i] = this.bone;
    return i;
  }
  tri(a, b, c) { if (this.ni + 3 > this.icap) { this.icap *= 2; const q = new Uint32Array(this.icap); q.set(this.idx); this.idx = q; } this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  // flat quad a,b,c,d; `out` = rough outward direction; grain runs a->b unless swap
  quad(a, b, c, d, out, edge = 0, rect = true, swap = false) {
    let nx = (c[1] - a[1]) * (d[2] - b[2]) - (c[2] - a[2]) * (d[1] - b[1]), ny = (c[2] - a[2]) * (d[0] - b[0]) - (c[0] - a[0]) * (d[2] - b[2]), nz = (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]);
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) { const t = b; b = d; d = t; nx = -nx; ny = -ny; nz = -nz; swap = !swap; }
    const w = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2), h = Math.sqrt((d[0] - a[0]) ** 2 + (d[1] - a[1]) ** 2 + (d[2] - a[2]) ** 2), n = QN; n[0] = nx; n[1] = ny; n[2] = nz;
    const R = rect && !edge, i = R ? this.vert(a, n, 0, 0, edge, 0, 0, w, h) : this.vert(a, n, 0, 0, edge);
    if (R) { this.vert(b, n, swap ? 0 : w, swap ? w : 0, edge, w, 0, w, h); this.vert(c, n, swap ? h : w, swap ? w : h, edge, w, h, w, h); this.vert(d, n, swap ? h : 0, swap ? 0 : h, edge, 0, h, w, h); }
    else { this.vert(b, n, swap ? 0 : w, swap ? w : 0, edge); this.vert(c, n, swap ? h : w, swap ? w : h, edge); this.vert(d, n, swap ? h : 0, swap ? 0 : h, edge); }
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }
  // cut felt leaves pinned over a ball: turns a plain round into foliage. two triangles a leaf.
  leaves(n, R, size, o = {}) {
    const c0 = this.c, sy = o.sy ?? 1; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n; if (y < (o.min ?? -0.75)) continue; const a = i * 2.39996 + this.r() * 0.5, q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q], s = size * (0.75 + this.r() * 0.5) * (this.q < 0.3 ? 1.35 : 1), tw = (this.r() - 0.5) * 1.6;
      let t = [-d[0] * d[1], -(1 - d[1] * d[1]) - 0.02, -d[2] * d[1]]; t = norm(t[0] || t[1] || t[2] ? t : [1, 0, 0]); const e = norm(cross(d, t)), ca = Math.cos(tw), sa = Math.sin(tw), T = [0, 1, 2].map((k) => t[k] * ca + e[k] * sa), S = [0, 1, 2].map((k) => e[k] * ca - t[k] * sa), P = (u, v, l) => [0, 1, 2].map((k) => (d[k] * (R + l) + T[k] * v * s + S[k] * u * s) * (k === 1 ? sy : 1));
      const m = 0.82 + this.r() * 0.42; this.c = [c0[0] * m, c0[1] * m, c0[2] * m * 0.95]; this.newGrain(); if (this.q < 0.3 && i % 2) continue; const nn = (u, v) => norm([0, 1, 2].map((k) => d[k] + T[k] * v * 0.45 + S[k] * u * 0.5)); const A = this.vert(P(0, -0.5, -0.02), nn(0, -0.7), 0, 0), B = this.vert(P(-0.42, 0.05, 0.02 + s * 0.16), nn(-0.7, 0), 0, s), C = this.vert(P(0.42, 0.05, 0.02 + s * 0.16), nn(0.7, 0), s, 0), E = this.vert(P(0, 0.72, s * 0.42), nn(0, 0.5), s, s);
      const f = cross(sub(P(-0.42, 0, 0), P(0, -0.5, 0)), sub(P(0, 0.72, 0), P(0, -0.5, 0))), flip = f[0] * d[0] + f[1] * d[1] + f[2] * d[2] < 0; if (flip) { this.tri(A, E, B); this.tri(A, C, E); } else { this.tri(A, B, E); this.tri(A, E, C); } }
    this.c = c0;
  }
  // bevelled block, centred on x/z, standing on y=0 unless o.c. o: b bevel, g grain axis, tx/tz top scale, j jitter, skip faces
  box(w, h, d, o = {}) {
    this.newGrain();
    if (this.q < 0.3) o = { ...o, b: 0 };
    const b = Math.min(o.b ?? 0.03, w * 0.45, h * 0.45, d * 0.45), H = [w / 2, h / 2, d / 2], cy = o.c ? 0 : h / 2;
    const g = o.g ?? (w >= h && w >= d ? 0 : h >= d ? 1 : 2), tx = o.tx ?? 1, tz = o.tz ?? 1, j = o.j ?? 0, sk = o.skip ?? '';
    const J = []; if (j) for (let i = 0; i < 24; i++) J.push((this.r() - 0.5) * 2 * j);
    const pt = (sx, sy, sz, ax) => { // corner of the face along axis ax
      const p = [sx * (H[0] - (ax === 0 ? 0 : b)), sy * (H[1] - (ax === 1 ? 0 : b)), sz * (H[2] - (ax === 2 ? 0 : b))];
      if (sy > 0 || b) { const t = (p[1] / h + 0.5); p[0] *= 1 + (tx - 1) * t; p[2] *= 1 + (tz - 1) * t; }
      if (j) { const c = ((sx > 0) | (sy > 0) << 1 | (sz > 0) << 2) * 3; p[0] += J[c]; p[1] += J[c + 1]; p[2] += J[c + 2]; }
      p[1] += cy; return p;
    };
    const F = (ax, s) => {
      const u = ax === 0 ? 2 : 0, v = ax === 1 ? 2 : 1;
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const k = [0, 0, 0]; k[ax] = s; k[u] = a; k[v] = c; return pt(k[0], k[1], k[2], ax); });
      const out = [0, 0, 0]; out[ax] = s; this.quad(q[0], q[1], q[2], q[3], out, 0, true, g === v);
    };
    if (!sk.includes('x')) F(0, -1); if (!sk.includes('X')) F(0, 1); if (!sk.includes('y')) F(1, -1); if (!sk.includes('Y')) F(1, 1); if (!sk.includes('z')) F(2, -1); if (!sk.includes('Z')) F(2, 1);
    if (b <= 0 || o.b === 0) return this;
    for (let a = 0; a < 3; a++) { // edges running along axis a
      const u = (a + 1) % 3, v = (a + 2) % 3;
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        if ((u === 1 && su < 0 || v === 1 && sv < 0) && sk.includes('y')) continue;
        const K = (e) => { const k = [0, 0, 0]; k[a] = e; k[u] = su; k[v] = sv; return k; };
        const p = K(-1), q = K(1), out = [0, 0, 0]; out[u] = su; out[v] = sv;
        this.quad(pt(...p, u), pt(...q, u), pt(...q, v), pt(...p, v), out, 1, false, false);
      }
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { if (sy < 0 && sk.includes('y')) continue; this.triFace(pt(sx, sy, sz, 0), pt(sx, sy, sz, 1), pt(sx, sy, sz, 2), [sx, sy, sz], 1); }
    return this;
  }
  triFace(a, b, c, out, edge = 0) {
    let n = norm(cross(sub(b, a), sub(c, a))); if (dot(n, out) < 0) { [b, c] = [c, b]; n = n.map((x) => -x); }
    const w = len3(sub(b, a)); const i = this.vert(a, n, 0, 0, edge), k = this.vert(b, n, w, 0, edge), l = this.vert(c, n, w / 2, w, edge); this.tri(i, k, l);
  }
  // block spanning a->b with rectangular section
  beam(a, b, w, d, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const m = this.pool[++this.depth] ??= new THREE.Matrix4(); m.multiplyMatrices(this.m, TM.compose(A, q, ONE)); this.m = m;
    this.box(w, len, d, { b: 0.02, ...o, g: 1 }); return this.pop();
  }
  // turned work. profile: [[r,y],...] bottom to top
  lathe(pf, seg = 16, o = {}) {
    this.newGrain(); if (this.q < 1) { seg = Math.max(5, Math.round(seg * this.q)); if (o.flute && seg < (o.fn ?? 8) * 2.5) o = { ...o, flute: 0 }; if (this.q < 0.3 && pf.length > 7) pf = pf.filter((_, i) => i % 2 === 0 || i === pf.length - 1); }
    const S = []; for (let i = 0; i < pf.length - 1; i++) { const dr = pf[i + 1][0] - pf[i][0], dy = pf[i + 1][1] - pf[i][1], l = hyp(dr, dy) || 1e-6; S.push([dy / l, -dr / l, l]); }
    const flute = o.flute ?? 0, fn = o.fn ?? 8, arc = o.arc ?? Math.PI * 2, a0 = o.a0 ?? 0, sq = o.sq ?? 1, [Tc, Ts] = turn(seg, arc, a0); let acc = 0;
    for (let i = 0; i < S.length; i++) {
      const s = S[i], P = S[i - 1], N = S[i + 1];
      const na = P && P[0] * s[0] + P[1] * s[1] > 0.6 ? [(P[0] + s[0]) / 2, (P[1] + s[1]) / 2] : s, nb = N && N[0] * s[0] + N[1] * s[1] > 0.6 ? [(N[0] + s[0]) / 2, (N[1] + s[1]) / 2] : s;
      const ea = na === s && i > 0 ? 0.75 : 0, eb = nb === s && i < S.length - 1 ? 0.75 : 0, W = Math.max(0.15, pf[i][0]); let p0 = 0, p1 = 0;
      for (let k = 0; k <= seg; k++) {
        const c = Tc[k], z = Ts[k], t = a0 + arc * k / seg, f = flute ? 1 + flute * Math.cos(t * fn) : 1;
        const fs = flute ? flute * fn * Math.sin(t * fn) : 0; // tilt normal round the flute
        let a = 0, b = 0; for (let j = 0; j < 2; j++) {
          const q = pf[i + j], nn = j ? nb : na, nx = nn[0] * c - fs * -z * nn[0], ny = nn[1], nz = nn[0] * z - fs * c * nn[0],
            l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; LN[0] = nx / l; LN[1] = ny / l; LN[2] = nz / l;
          LP[0] = q[0] * f * c; LP[1] = q[1]; LP[2] = q[0] * f * z * sq; const id = this.vert(LP, LN, j ? acc + s[2] : acc, t * W, j ? eb : ea);
          if (j) b = id; else a = id; }
        if (k) { if (pf[i + 1][0] > 1e-6) this.tri(p0, p1, b); if (pf[i][0] > 1e-6) this.tri(p0, b, a); } // no slivers at the poles
        p0 = a; p1 = b;
      }
      acc += s[2];
    }
    return this;
  }
  cyl(r, h, seg = 12, o = {}) { const b = Math.min(o.b ?? 0.02, r * 0.4, h * 0.4), r2 = o.r2 ?? r; return this.lathe([[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]], seg, o); }
  ball(r, seg = 12, rows = 8, o = {}) { rows = Math.max(3, Math.round(rows * this.q)); const p = []; const a0 = o.from ?? 0, a1 = o.to ?? 1; for (let i = 0; i <= rows; i++) { const a = Math.PI * (a0 + (a1 - a0) * i / rows); p.push([Math.max(0, Math.sin(a) * r), -Math.cos(a) * r * (o.sy ?? 1)]); } return this.lathe(p, seg, o); }
  tube(pts, r, seg = 6, o = {}) { if (this.q < 1) { seg = 3; if (pts.length > 6) pts = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1); }
    this.newGrain(); let prev = null, up = [0, 1, 0], acc = 0; const n = pts.length;
    for (let i = 0; i < n; i++) {
      const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (Math.abs(dot(t, up)) > 0.95) up = [1, 0, 0];
      const s = norm(cross(t, up)), u = cross(s, t); up = u; const R = typeof r === 'function' ? r(i / (n - 1)) : r, ring = []; if (i) acc += len3(sub(pts[i], pts[i - 1]));
      for (let k = 0; k <= seg; k++) { const a = Math.PI * 2 * k / seg, d = add(s.map((x) => x * Math.cos(a)), u.map((x) => x * Math.sin(a))); ring.push(this.vert(add(pts[i], d.map((x) => x * R)), d, acc, a * R, 0)); }
      if (prev) for (let k = 0; k < seg; k++) { this.tri(prev[k], ring[k + 1], prev[k + 1]); this.tri(prev[k], ring[k], ring[k + 1]); }
      prev = ring;
    }
    return this;
  }
  // smooth lofted sheet p(u,v); o.double adds a back face, o.uv scales grain
  grid(fn, nu, nv, o = {}) { if (this.q < 1) { nu = Math.max(3, Math.round(nu * this.q)); nv = Math.max(2, Math.round(nv * this.q)); }
    this.newGrain(); const pt = [], id = [], e = 1e-3, su = o.su ?? 1, sv = o.sv ?? 1;
    const nrm = (u, v) => { const a = sub(fn(Math.min(1, u + e), v), fn(Math.max(0, u - e), v)), c = sub(fn(u, Math.min(1, v + e)), fn(u, Math.max(0, v - e))); return norm(cross(a, c)); };
    for (const s of o.double ? [1, -1] : [o.flip ? -1 : 1]) { const id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, n = nrm(u, v); if (o.colour) o.colour(u, v); id.push(this.vert(fn(u, v), [n[0] * s, n[1] * s, n[2] * s], u * su, v * sv, 0)); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * (nu + 1) + i], b = id[j * (nu + 1) + i + 1], c = id[(j + 1) * (nu + 1) + i + 1], d = id[(j + 1) * (nu + 1) + i]; if (s > 0) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); } } }
    return this;
  }
  // a painted board or sheet from the lettering atlas, facing +z, centred, standing on y=0
  panel(name, w, o = {}) {
    const q = this.atlas?.[name]; if (!q) return this; const h = o.h ?? w / q[4], k = o.bend ?? 0, n = k ? 8 : 1; this.mt(o.c ?? 0xffffff, o.layer ?? L.SIGN, o.rough ?? 0.6, 0, 0); this.ou = this.ov = 0; this.seed = 0;
    for (const s of o.double ? [1, -1] : [1]) { let p = null; for (let i = 0; i <= n; i++) { const t = i / n, y = h * t, z = k * Math.cos(t * 9) + 0.001 * s, a = this.vert([-w / 2, y, z], [0, 0, s], s > 0 ? q[0] : q[2], q[1] + (q[3] - q[1]) * t), c = this.vert([w / 2, y, z], [0, 0, s], s > 0 ? q[2] : q[0], q[1] + (q[3] - q[1]) * t); if (p) { if (s > 0) { this.tri(p[0], p[1], c); this.tri(p[0], c, a); } else { this.tri(p[0], c, p[1]); this.tri(p[0], a, c); } } p = [a, c]; } }
    return this;
  }
  rope(a, b, sag = 0, r = 0.02, n = 8) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } return this.tube(p, r, 5); }
  // fretsawn shape in the xy plane, thickness along z (centred)
  cut(pts, depth, o = {}) {
    this.newGrain(); const b = o.b ?? 0.02, P = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(P)) P.reverse();
    const n = P.length, NN = P.map((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n], d1 = p.clone().sub(a).normalize(), d2 = c.clone().sub(p).normalize(); const m = new THREE.Vector2(d1.y + d2.y, -d1.x - d2.x); m.normalize(); const k = Math.max(0.4, m.x * d1.y - m.y * d1.x); return m.multiplyScalar(1 / k); });
    const faces = THREE.ShapeUtils.triangulateShape(P, []), z = depth / 2, G = o.g ?? 0;
    const inn = P.map((p, i) => [p.x - NN[i].x * b, p.y - NN[i].y * b]);
    for (const s of o.back === false ? [1] : [1, -1]) { const id = inn.map((p) => this.vert([p[0], p[1], s * z], [0, 0, s], G ? p[1] : p[0], G ? p[0] : p[1], 0)); for (const f of faces) s > 0 ? this.tri(id[f[0]], id[f[1]], id[f[2]]) : this.tri(id[f[0]], id[f[2]], id[f[1]]); }
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, a = P[i], c = P[k], out = [c.y - a.y, a.x - c.x, 0], zb = z - b;
      this.quad([a.x, a.y, zb], [c.x, c.y, zb], [c.x, c.y, -zb], [a.x, a.y, -zb], out, 0.35, false);
      if (b > 0) { this.quad([a.x, a.y, zb], [c.x, c.y, zb], [inn[k][0], inn[k][1], z], [inn[i][0], inn[i][1], z], [out[0], out[1], 1], 1, false); if (o.back !== false) this.quad([a.x, a.y, -zb], [c.x, c.y, -zb], [inn[k][0], inn[k][1], -z], [inn[i][0], inn[i][1], -z], [out[0], out[1], -1], 1, false); }
    }
    return this;
  }
  // individually cut shingles over a sloping plane. o0 = eave start, u = along eave (unit), v = up slope (unit)
  shingles(o0, u, v, width, len, color, o = {}) {
    const r = this.r, n = norm(cross(u, v)).map((x) => x), sw = o.sw ?? 0.34, ex = o.ex ?? 0.3, rows = Math.max(1, Math.round(len / ex)), e = len / rows, base = hex(color), clip = o.clip, keep = this.c, moss = o.moss ?? 0.05;
    const fl = n[1] < 0; if (fl) { n[0] *= -1; n[1] *= -1; n[2] *= -1; } const T3 = (a, b, c) => fl ? this.tri(a, c, b) : this.tri(a, b, c);
    const P = (a, b, c) => [o0[0] + u[0] * a + v[0] * b + n[0] * c, o0[1] + u[1] * a + v[1] * b + n[1] * c, o0[2] + u[2] * a + v[2] * b + n[2] * c];
    for (let i = 0; i < rows; i++) {
      const cnt = Math.max(1, Math.round(width / sw)), w = width / cnt, off = i % 2 ? w / 2 : 0;
      for (let k = 0; k < cnt + (i % 2 ? 1 : 0); k++) {
        let x0 = k * w - off + 0.012, x1 = x0 + w - 0.024; x0 = Math.max(0, x0); x1 = Math.min(width, x1); if (x1 - x0 < 0.05) continue;
        const y0 = i * e - 0.03 + (r() - 0.5) * 0.05, y1 = (i + 1) * e + 0.05; const mid = (x0 + x1) / 2, vv = (i + 0.5) / rows; if (clip && !clip(mid, vv)) continue;
        const th = 0.065 + r() * 0.03, sk = (r() - 0.5) * 0.03, ch = Math.min(0.09, (x1 - x0) * 0.3);
        this.newGrain(); let c = vary(base, r, 0.2); if (r() < moss) c = mixc(c, 0x7c8a4a, 0.45); if (r() < 0.05) c = mixc(c, 0xd8a878, 0.4); this.c = c;
        const T = th, B = 0.0; const top = [P(x0, y0 + ch + sk, T), P(x0 + ch, y0, T), P(x1 - ch, y0, T), P(x1, y0 + ch - sk, T), P(x1, y1, 0.015), P(x0, y1, 0.015)];
        const id = top.map((p, q) => this.vert(p, n, q > 3 ? y1 - y0 : 0, q === 0 || q === 5 ? 0 : x1 - x0, 0, 5, q > 3 ? y1 - y0 : (q === 0 || q === 3 ? 0.03 : 0), 10, 10));
        T3(id[0], id[1], id[2]); T3(id[0], id[2], id[3]); T3(id[0], id[3], id[4]); T3(id[0], id[4], id[5]);
        const bot = [P(x0, y0 + ch + sk, B), P(x0 + ch, y0, B), P(x1 - ch, y0, B), P(x1, y0 + ch - sk, B)];
        if (this.q < 0.3) this.quad(bot[1], bot[2], top[2], top[1], [-v[0], -v[1] + 0.01, -v[2]], 0.55, false); else for (let q = 0; q < 3; q++) this.quad(bot[q], bot[q + 1], top[q + 1], top[q], [-v[0], -v[1] + 0.01, -v[2]], 0.55, false);
      }
    }
    this.c = keep; return this;
  }
  // The arrays go to the card as they are. room: leave space for this many vertices, to be filled later by more().
  geometry(withBone = false, room = 0) {
    if (this.cap < room) this.grow(room); const g = new THREE.BufferGeometry(), n = Math.max(this.n, room);
    for (const [nm, key, k, unit] of withBone ? ATTR : ATTR.slice(0, -1)) g.setAttribute(nm, new THREE.BufferAttribute(this[key].subarray(0, n * k), k, unit));
    g.setIndex(new THREE.BufferAttribute(this.idx.subarray(0, this.ni), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); g.room = n; g.done = this.n;
    return g;
  }
  // send what has been carved since. Returns false when it no longer fits: make a new geometry then
  more(g) {
    if (this.n > g.room) return false;
    for (const [nm, , k] of ATTR) { const a = g.attributes[nm]; if (this.n > g.done) { a.addUpdateRange(g.done * k, (this.n - g.done) * k); a.needsUpdate = true; } }
    g.done = this.n; return true;
  }
}
const ATTR = [['position', 'pos', 3], ['normal', 'nor', 4, true], ['aCol', 'col', 4, true], ['aUv', 'uv', 3], ['aRect', 'rect', 4, true], ['aMat', 'mat', 4], ['aBone', 'bon', 1]];
