// Growable mesh builder. Everything solid in the town is written into a few of these, so the town is a handful of draw calls.
import * as THREE from 'three';

// Material layers. The first 16 are slices of the baked texture arrays; the rest are handled in the shader.
export const L = { WOOD: 0, CLAP: 1, BOARD: 2, SLATE: 3, TILE: 4, STONE: 5, COBBLE: 6, PLANK: 7, GRASS: 8, ROCK: 9, GRAVEL: 10, CLOTH: 11, IRON: 12, PLASTER: 13, THATCH: 14, NET: 15, GLASS: 20, FLAME: 21, SKIN: 22, METAL: 23, FISH: 24, LEAF: 25 };

export class Geo {
  constructor(skinned = false) {
    this.n = 0; this.ni = 0; this.cap = 1 << 13; this.capi = 1 << 14;
    this.P = new Float32Array(this.cap * 3); this.N = new Int16Array(this.cap * 4); this.U = new Float32Array(this.cap * 2);
    this.C = new Uint8Array(this.cap * 4); this.T = new Uint8Array(this.cap * 4); this.I = new Uint32Array(this.capi);
    this.skinned = skinned; if (skinned) { this.B = new Uint16Array(this.cap * 2); this.W = new Float32Array(this.cap); }
    this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.stack = [];
    this.c = [200, 200, 200]; this.a = 255; this.layer = 0; this.seed = 0; this.gloss = 0; this.extra = 0;
    this.bone = [0, 0, 0]; this.boneFn = null; this.colFn = null;
  }
  grow() {
    this.cap *= 2; const g = (o, k) => { const a = new o.constructor(this.cap * k); a.set(o); return a; };
    this.P = g(this.P, 3); this.N = g(this.N, 4); this.U = g(this.U, 2); this.C = g(this.C, 4); this.T = g(this.T, 4);
    if (this.skinned) { this.B = g(this.B, 2); this.W = g(this.W, 1); }
  }
  // state
  push() { this.stack.push(this.m.slice()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  mul(b) { const a = this.m, r = new Array(12); for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) r[c * 3 + i] = a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2]; for (let i = 0; i < 3; i++) r[9 + i] = a[i] * b[9] + a[3 + i] * b[10] + a[6 + i] * b[11] + a[9 + i]; this.m = r; return this; }
  move(x, y, z) { return this.mul([1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z]); }
  rotY(t) { const c = Math.cos(t), s = Math.sin(t); return this.mul([c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]); }
  rotX(t) { const c = Math.cos(t), s = Math.sin(t); return this.mul([1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]); }
  rotZ(t) { const c = Math.cos(t), s = Math.sin(t); return this.mul([c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]); }
  scale(x, y = x, z = x) { return this.mul([x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0]); }
  at(x, y, z) { const m = this.m; return [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]]; }
  mat(layer, col, gloss = 0) { this.layer = layer; if (col) this.c = col; this.gloss = gloss; return this; }
  // vertices
  v(x, y, z, nx, ny, nz, u, v) {
    if (this.n >= this.cap) this.grow();
    const i = this.n++, m = this.m, P = this.P, N = this.N;
    P[i * 3] = m[0] * x + m[3] * y + m[6] * z + m[9]; P[i * 3 + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; P[i * 3 + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
    let a = m[0] * nx + m[3] * ny + m[6] * nz, b = m[1] * nx + m[4] * ny + m[7] * nz, c = m[2] * nx + m[5] * ny + m[8] * nz; const l = 32767 / (Math.hypot(a, b, c) || 1);
    N[i * 4] = a * l; N[i * 4 + 1] = b * l; N[i * 4 + 2] = c * l;
    this.U[i * 2] = u; this.U[i * 2 + 1] = v;
    const col = this.colFn ? this.colFn(x, y, z, nx, ny, nz) : this.c;
    this.C[i * 4] = col[0]; this.C[i * 4 + 1] = col[1]; this.C[i * 4 + 2] = col[2]; this.C[i * 4 + 3] = this.a;
    this.T[i * 4] = this.layer; this.T[i * 4 + 1] = this.gloss * 255; this.T[i * 4 + 2] = this.seed; this.T[i * 4 + 3] = this.extra * 255;
    if (this.skinned) { const s = this.boneFn ? this.boneFn(x, y, z) : this.bone; this.B[i * 2] = s[0]; this.B[i * 2 + 1] = s[1]; this.W[i] = s[2]; }
    return i;
  }
  tri(a, b, c) { if (this.ni + 3 > this.capi) { this.capi *= 2; const I = new Uint32Array(this.capi); I.set(this.I); this.I = I; } this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c; }
  q4(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // flat quad a,b,c,d counter-clockwise; uv in metres along ab (u) and ad (v)
  quad(a, b, c, d, u0 = 0, v0 = 0, swap = false) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, U = Math.hypot(ux, uy, uz), V = Math.hypot(vx, vy, vz);
    const uv = swap ? [[0, 0], [0, U], [V, U], [V, 0]] : [[0, 0], [U, 0], [U, V], [0, V]];
    const i = [a, b, c, d].map((p, k) => this.v(p[0], p[1], p[2], nx, ny, nz, u0 + uv[k][0], v0 + uv[k][1]));
    this.q4(i[0], i[1], i[2], i[3]);
  }
  // quad with uv 0..1, for glass and signs
  card(a, b, c, d) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const i = [this.v(...a, nx, ny, nz, 0, 0), this.v(...b, nx, ny, nz, 1, 0), this.v(...c, nx, ny, nz, 1, 1), this.v(...d, nx, ny, nz, 0, 1)];
    this.q4(...i);
  }
  polyTri(a, b, c, uvs) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    this.tri(this.v(...a, nx, ny, nz, ...uvs[0]), this.v(...b, nx, ny, nz, ...uvs[1]), this.v(...c, nx, ny, nz, ...uvs[2]));
  }
  // box centred on x,y,z. Texture grain (v) follows the longest side.
  box(x, y, z, sx, sy, sz, skipBottom = false) {
    const a = sx / 2, b = sy / 2, c = sz / 2, o = this.seed * 0.137, X = sx >= sy && sx >= sz, Z = !X && sz >= sy;
    const p = (i, j, k) => [x + i * a, y + j * b, z + k * c];
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), o, o, X);
    this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), o, o, X);
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), o, o, Z);
    this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), o, o, Z);
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), o, o, X);
    if (!skipBottom) this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), o, o, X);
  }
  // box with chamfered edges, for anything the close camera sees
  bbox(x, y, z, sx, sy, sz, r = 0.02) {
    const h = [sx / 2, sy / 2, sz / 2], X = sx >= sy && sx >= sz, Z = !X && sz >= sy;
    this.push().move(x, y, z);
    const P = (s, ax) => { const q = [0, 0, 0]; for (let i = 0; i < 3; i++) q[i] = s[i] * (h[i] - (i === ax ? 0 : r)); return q; };
    const face = (ax, sg) => { const u = (ax + 1) % 3, v = (ax + 2) % 3, mk = (su, sv) => { const s = [0, 0, 0]; s[ax] = sg; s[u] = su; s[v] = sv; return P(s, ax); }; const q = sg > 0 ? [mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)] : [mk(1, -1), mk(-1, -1), mk(-1, 1), mk(1, 1)]; const long = X ? 0 : Z ? 2 : 1; this.quad(...q, this.seed * 0.137, 0, u === long); };
    for (let ax = 0; ax < 3; ax++) { face(ax, 1); face(ax, -1); }
    for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const su of [-1, 1]) for (const sv of [-1, 1]) { const mk = (e, on) => { const s = [0, 0, 0]; s[ax] = e; s[u] = su; s[v] = sv; return P(s, on); }; const A = [mk(-1, u), mk(1, u), mk(1, v), mk(-1, v)]; if (su * sv > 0) this.quad(A[1], A[0], A[3], A[2]); else this.quad(...A); } }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const s = [a, b, c], A = P(s, 0), B = P(s, 1), C = P(s, 2); const z0 = [[0, 0], [0, 0], [0, 0]]; if (a * b * c > 0) this.polyTri(A, B, C, z0); else this.polyTri(A, C, B, z0); }
    this.pop();
  }
  // beam between two points with a rectangular section
  beam(a, b, w, h = w) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), yaw = Math.atan2(d[0], d[2]), pitch = -Math.asin(d[1] / l);
    this.push().move(a[0], a[1], a[2]).rotY(yaw).rotX(pitch); this.box(0, 0, l / 2, w, h, l); this.pop();
  }
  // surface of revolution / lofted ellipses along +y. rings: [y, rx, rz, cx, cz]
  loft(rings, seg = 10, o = {}) {
    const base = this.n, R = rings.length, cnt = seg + 1, a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2;
    let vlen = 0; const pw = o.pow ?? 1, circ = o.uScale ?? 1;
    for (let r = 0; r < R; r++) {
      const [y, rx, rz = rx, cx = 0, cz = 0] = rings[r], q = rings[Math.min(R - 1, r + 1)], p = rings[Math.max(0, r - 1)];
      const dy = q[0] - p[0], drx = q[1] - p[1], drz = (q[2] ?? q[1]) - (p[2] ?? p[1]), dcx = (q[3] ?? 0) - (p[3] ?? 0), dcz = (q[4] ?? 0) - (p[4] ?? 0);
      if (r) vlen += Math.hypot(rings[r][0] - rings[r - 1][0], rx - rings[r - 1][1]);
      for (let i = 0; i <= seg; i++) {
        const t = a0 + (a1 - a0) * i / seg; let s = Math.sin(t), c = Math.cos(t);
        if (pw !== 1) { s = Math.sign(s) * Math.abs(s) ** pw; c = Math.sign(c) * Math.abs(c) ** pw; }
        const f = o.fn ? o.fn(t, r / (R - 1), r) : 1, x = cx + rx * s * f, z = cz + rz * c * f;
        // tangents: around (dx/dt) and along
        const tx = rx * c, tz = -rz * s, ax = dcx + drx * s, az = dcz + drz * c;
        let nx = -(dy * tz), ny = tz * ax - tx * az, nz = dy * tx; if (!nx && !ny && !nz) ny = r ? 1 : -1;
        if (o.fn) { const e = 0.05, f2 = o.fn(t + e, r / (R - 1), r), k = (f2 - f) / e; nx -= k * Math.cos(t) * Math.abs(dy) * rx * 0.9; nz += k * Math.sin(t) * Math.abs(dy) * rz * 0.9; }
        this.v(x, y, z, nx * (o.flip ? -1 : 1), ny * (o.flip ? -1 : 1), nz * (o.flip ? -1 : 1), (i / seg) * circ * Math.PI * 2 * Math.max(rx, 0.05), vlen);
      }
    }
    for (let r = 0; r < R - 1; r++) for (let i = 0; i < seg; i++) { const a = base + r * cnt + i, b = a + 1, c = a + cnt, d = c + 1; if (o.flip) this.q4(a, c, d, b); else this.q4(a, b, d, c); }
    if (o.cap0) this.disc(rings[0], seg, -1); if (o.cap1) this.disc(rings[R - 1], seg, 1);
  }
  disc([y, rx, rz = rx, cx = 0, cz = 0], seg, s) {
    const c = this.v(cx, y, cz, 0, s, 0, 0, 0), b = this.n;
    for (let i = 0; i <= seg; i++) { const t = Math.PI * 2 * i / seg; this.v(cx + rx * Math.sin(t), y, cz + rz * Math.cos(t), 0, s, 0, rx * Math.sin(t), rz * Math.cos(t)); }
    for (let i = 0; i < seg; i++) if (s > 0) this.tri(c, b + i, b + i + 1); else this.tri(c, b + i + 1, b + i);
  }
  cyl(x, y, z, r0, r1, h, seg = 10, caps = true) { this.push().move(x, y, z); this.loft([[0, r0], [h, r1]], seg, { cap1: caps, cap0: caps }); this.pop(); }
  ball(x, y, z, rx, ry = rx, rz = rx, seg = 10, rows = 7, fn = null) {
    const rings = []; for (let i = 0; i <= rows; i++) { const t = Math.PI * i / rows, s = Math.max(Math.sin(t), 0.001); rings.push([-Math.cos(t) * ry, rx * s, rz * s]); }
    this.push().move(x, y, z); this.loft(rings, seg, fn ? { fn } : {}); this.pop();
  }
  // round tube through points
  tube(pts, r, seg = 6, caps = true) {
    const base = this.n, cnt = seg + 1; let up = [0, 1, 0], len = 0; const R = pts.length;
    for (let i = 0; i < R; i++) {
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(R - 1, i + 1)]; let d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; const l = Math.hypot(...d) || 1; d = d.map((v) => v / l);
      if (i === 0 && Math.abs(d[1]) > 0.9) up = [1, 0, 0];
      let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const sl = Math.hypot(...s) || 1; s = s.map((v) => v / sl);
      up = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
      if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      const rr = typeof r === 'function' ? r(i / (R - 1)) : r;
      for (let k = 0; k <= seg; k++) { const t = Math.PI * 2 * k / seg, c = Math.cos(t), n = Math.sin(t), nx = s[0] * c + up[0] * n, ny = s[1] * c + up[1] * n, nz = s[2] * c + up[2] * n; this.v(pts[i][0] + nx * rr, pts[i][1] + ny * rr, pts[i][2] + nz * rr, nx, ny, nz, k / seg * rr * 6.28, len); }
    }
    for (let i = 0; i < R - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * cnt + k; this.q4(a, a + cnt, a + cnt + 1, a + 1); }
  }
  // sagging rope
  rope(a, b, sag, r = 0.02, n = 8, seg = 4) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } this.tube(p, r, seg); }
  // grid surface from fn(u,v) -> [x,y,z], smooth normals by differences. two = also emit the back.
  sheet(fn, nu, nv, su = 1, sv = 1, two = false) {
    const make = (flip) => {
      const b = this.n, e = 1e-3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = fn(u, v), a = fn(Math.min(1, u + e), v), a2 = fn(Math.max(0, u - e), v), c = fn(u, Math.min(1, v + e)), c2 = fn(u, Math.max(0, v - e));
        const x = [a[0] - a2[0], a[1] - a2[1], a[2] - a2[2]], y = [c[0] - c2[0], c[1] - c2[1], c[2] - c2[2]], s = flip ? -1 : 1;
        this.v(p[0], p[1], p[2], (x[1] * y[2] - x[2] * y[1]) * s, (x[2] * y[0] - x[0] * y[2]) * s, (x[0] * y[1] - x[1] * y[0]) * s, u * su, v * sv);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; if (flip) this.q4(a, c, c + 1, a + 1); else this.q4(a, a + 1, c + 1, c); }
    };
    make(false); if (two) make(true);
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.U.slice(0, n * 2), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.T.slice(0, n * 4), 4));
    if (this.skinned) { g.setAttribute('aBone', new THREE.BufferAttribute(this.B.slice(0, n * 2), 2)); g.setAttribute('aW', new THREE.BufferAttribute(this.W.slice(0, n), 1)); }
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.ni), 1));
    this.P = this.N = this.U = this.C = this.T = this.I = this.B = this.W = null;
    return g;
  }
}
