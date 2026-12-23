// Mesh builder. Every face carries its own size in metres, so the paint shader can
// find edges, lay strokes along the form and draw tiles, planks and stones without textures.
import * as THREE from 'three';
import { hex, rng } from './util.js';

export const MAT = { PLASTER: 0, ROOF: 1, WOOD: 2, STONE: 3, GLASS: 4, CLOTH: 5, GROUND: 6, PLAIN: 7, SKIN: 8, LAMP: 9, METAL: 10, ROCK: 11 };
const BIG = 500;
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();

class Buf {
  constructor(T, n) { this.a = new T(n); this.n = 0; }
  push(...v) { if (this.n + v.length > this.a.length) { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; } for (const x of v) this.a[this.n++] = x; }
  done() { return this.a.slice(0, this.n); }
}

export class Builder {
  constructor(seed = 1, bones = false) {
    this.P = new Buf(Float32Array, 1 << 16); this.N = new Buf(Int8Array, 1 << 16); this.C = new Buf(Uint8Array, 1 << 16);
    this.Q = new Buf(Float32Array, 1 << 16); this.M = new Buf(Uint8Array, 1 << 16); this.I = new Buf(Uint32Array, 1 << 16);
    this.B = bones ? new Buf(Float32Array, 1 << 14) : null; this.bone = 0;
    this.nv = 0; this.m = new THREE.Matrix4(); this.stack = []; this.r = rng(seed);
  }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  mul(m) { this.m.multiply(m); return this; }
  at(x, y, z) { return this.mul(new THREE.Matrix4().makeTranslation(x, y, z)); }
  ry(a) { return this.mul(new THREE.Matrix4().makeRotationY(a)); }
  rx(a) { return this.mul(new THREE.Matrix4().makeRotationX(a)); }
  rz(a) { return this.mul(new THREE.Matrix4().makeRotationZ(a)); }
  sc(x, y = x, z = x) { return this.mul(new THREE.Matrix4().makeScale(x, y, z)); }
  _vert(p, n, col, u, v, w, h, seed, mat, dir, em, sway) {
    _v.set(p[0], p[1], p[2]).applyMatrix4(this.m); this.P.push(_v.x, _v.y, _v.z);
    _n.set(n[0], n[1], n[2]).applyMatrix3(this._nm).normalize(); this.N.push(_n.x * 127, _n.y * 127, _n.z * 127, 0);
    this.C.push(col[0], col[1], col[2], em * 255); this.Q.push(u, v, w, h); this.M.push(seed, mat, dir, sway * 255);
    if (this.B) this.B.push(this.bone); return this.nv++;
  }
  // a,b,c,d anticlockwise seen from outside. u runs a->b, v runs a->d.
  quad(a, b, c, d, o) {
    this._nm = _m3.getNormalMatrix(this.m);
    const col = typeof o.col === 'number' ? hex(o.col) : o.col, seed = o.seed ?? (this.r() * 255) | 0;
    const e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], e2 = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const w2 = Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]), W = Math.max(w, w2), H = h;
    const ou = o.ou ?? 0, ov = o.ov ?? 0, soft = o.soft ? BIG : 0, off = (W - w) / 2, of2 = (W - w2) / 2;
    const m = o.mat ?? 0, dir = o.dir ?? 0, em = o.em ?? 0, s = o.sway ?? 0, st = o.swayTop ?? s, ns = o.n;
    const ww = soft ? BIG * 2 : o.W ?? W, hh = soft ? BIG * 2 : H, c2 = o.col2 ? (typeof o.col2 === 'number' ? hex(o.col2) : o.col2) : col;
    const i0 = this._vert(a, ns ? ns[0] : n, col, soft + ou + off, soft + ov, ww, hh, seed, m, dir, em, s);
    this._vert(b, ns ? ns[1] : n, col, soft + ou + off + w, soft + ov, ww, hh, seed, m, dir, em, s);
    this._vert(c, ns ? ns[2] : n, c2, soft + ou + of2 + w2, soft + ov + H, ww, hh, seed, m, dir, em, st);
    this._vert(d, ns ? ns[3] : n, c2, soft + ou + of2, soft + ov + H, ww, hh, seed, m, dir, em, st);
    this.I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    if (o.double) this.I.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    return this;
  }
  tri(a, b, c, o) { return this.quad(a, b, c, c, o); }
  // Box centred on x,z with its base at y. skip: any of 'b' bottom 't' top 'k' back(-z) 'f' 'l' 'r'
  box(x, y, z, sx, sy, sz, o) {
    const j = o.wonk ?? 0, r = this.r, k = () => (j ? (r() - 0.5) * j : 0), t = o.taper ?? 1, X = sx / 2, Z = sz / 2, skip = o.skip ?? 'b';
    const p = [[-X, 0, Z], [X, 0, Z], [X, 0, -Z], [-X, 0, -Z], [-X * t, sy, Z * t], [X * t, sy, Z * t], [X * t, sy, -Z * t], [-X * t, sy, -Z * t]].map((q) => [q[0] + x + k(), q[1] + y + k(), q[2] + z + k()]);
    const f = { f: [0, 1, 5, 4], r: [1, 2, 6, 5], k: [2, 3, 7, 6], l: [3, 0, 4, 7], t: [4, 5, 6, 7], b: [3, 2, 1, 0] };
    for (const key in f) if (!skip.includes(key)) { const q = f[key]; this.quad(p[q[0]], p[q[1]], p[q[2]], p[q[3]], key === 't' && o.top ? { ...o, col: o.top } : o); }
    return this;
  }
  // Smooth parametric patch. fn(u,v) -> [x,y,z], u,v in 0..1. Outside is where du x dv points.
  patch(nu, nv, fn, o) {
    this._nm = _m3.getNormalMatrix(this.m);
    const seed = o.seed ?? (this.r() * 255) | 0, e = 1e-3, base = this.nv, S = o.uvs ?? [1, 1];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = fn(u, v), a = fn(u + e, v), b = fn(u - e, v), c = fn(u, Math.min(1, v + e)), d = fn(u, Math.max(0, v - e));
      const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      if (Math.hypot(...n) < 1e-10) n = o.pole ? o.pole(v) : [0, v > 0.5 ? 1 : -1, 0];
      if (o.flip) n = n.map((q) => -q);
      let col = o.colf ? o.colf(u, v) : o.col; if (typeof col === 'number') col = hex(col);
      this._vert(p, n, col, BIG + u * S[0], BIG + v * S[1], BIG * 2, BIG * 2, seed, o.mat ?? 7, o.dir ?? 0, o.em ?? 0, o.swayf ? o.swayf(u, v) : o.sway ?? 0);
    }
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * w + i, b = a + 1, c = a + w + 1, d = a + w;
      if (o.flip) this.I.push(a, c, b, a, d, c); else this.I.push(a, b, c, a, c, d);
      if (o.double) this.I.push(a, c, b, a, d, c);
    }
    return this;
  }
  // Surface of revolution. prof: [[radius, y], ...] bottom to top.
  lathe(prof, seg, o) {
    const n = prof.length - 1, zs = o.zs ?? 1, L = prof.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0), 0), R = Math.max(...prof.map((p) => p[0]));
    if (o.hard) { // each band a separate ring so rims stay crisp
      for (let k = 0; k < n; k++) this.lathe([prof[k], prof[k + 1]], seg, { ...o, hard: false });
      return this;
    }
    const wav = o.wave ?? 0, wn = o.waven ?? 6;
    return this.patch(seg, n, (u, v) => {
      const f = Math.min(n - 1e-6, Math.max(0, v * n)), i = Math.floor(f), t = f - i, a = -u * Math.PI * 2;
      let r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t; if (wav) r *= 1 + wav * Math.cos(a * wn) * (1 - v);
      return [Math.sin(-a) * r, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t, Math.cos(a) * r * zs];
    }, { uvs: [Math.PI * 2 * R, L], pole: (v) => [0, v > 0.5 ? 1 : -1, 0], ...o });
  }
  cyl(x, y, z, r0, r1, h, seg, o) { this.push().at(x, y, z); this.lathe([[r0, 0], [r1, h]], seg, o); if (o.cap !== false) this.lathe([[r1, h], [0, h + (o.dome ?? 0)]], seg, { ...o, col: o.top ?? o.col }); return this.pop(); }
  // Ellipsoid, optionally lumpy
  ball(x, y, z, rx, ry, rz, seg, o) {
    const l = o.lump ?? 0, s = this.r() * 50;
    this.push().at(x, y, z);
    this.patch(seg, Math.max(3, Math.round(seg * 0.6)), (u, v) => {
      const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, c = Math.cos(b), k = l ? 1 + l * (Math.sin(a * 2 + s) * Math.cos(b * 3 + s * 2) + 0.6 * Math.sin(a * 3 + s * 3 + b * 2) * c) : 1;
      return [Math.sin(a) * c * rx * k, Math.sin(b) * ry * k, Math.cos(a) * c * rz * k];
    }, { uvs: [6 * rx, 3 * ry], ...o });
    return this.pop();
  }
  // Tapered limb between two points
  limb(a, b, r0, r1, seg, o) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    this.push().mul(new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    if (o.round === false) this.lathe([[r0, 0], [r1, L]], seg, o);
    else this.lathe([[0, -r0 * 0.7], [r0 * 0.75, -r0 * 0.5], [r0, 0], [(r0 + r1) / 2 * (o.belly ?? 1), L / 2], [r1, L], [r1 * 0.75, L + r1 * 0.5], [0, L + r1 * 0.7]], seg, o);
    return this.pop();
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.done(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.done(), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.C.done(), 4, true));
    g.setAttribute('aQuad', new THREE.BufferAttribute(this.Q.done(), 4));
    g.setAttribute('aMeta', new THREE.BufferAttribute(this.M.done(), 4, false));
    if (this.B) g.setAttribute('aBone', new THREE.BufferAttribute(this.B.done(), 1));
    g.setIndex(new THREE.BufferAttribute(this.I.done(), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    return g;
  }
}
