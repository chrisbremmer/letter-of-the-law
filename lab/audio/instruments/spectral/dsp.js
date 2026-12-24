// Small DSP kit. No DOM and no Web Audio, so it runs in a worker, on the page or in node.
export const TAU = Math.PI * 2;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export function rng(s) { s |= 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const gauss = (r) => (r() + r() + r() + r() - 2) * 1.7; // close enough to a unit normal, and bounded
const TINY = 1e-20, BL = 128; // keeps feedback loops out of slow denormal numbers

export class Biquad {
  constructor(type, f, q, sr, db = 0) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q, sr, db); }
  set(type, f, q, sr, db = 0) {
    const w = TAU * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (db / 40);
    let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; } else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; }
    else { b0 = 1 + al * A; b1 = a1; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; } // 'pk'
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  tick(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2 + TINY; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
  run(o, n = o.length) { // a whole block at once: far cheaper than tick() per sample
    const { b0, b1, b2, a1, a2 } = this; let { x1, x2, y1, y2 } = this; for (let i = 0; i < n; i++) { const x = o[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2 + TINY; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; }
    this.x1 = x1; this.x2 = x2; this.y1 = y1; this.y2 = y2; return o;
  }
}
export class Noise { constructor(s) { this.z = s | 0; } fill(o, n) { let z = this.z; for (let i = 0; i < n; i++) { z = (Math.imul(z, 1664525) + 1013904223) | 0; o[i] = z * 4.656612873e-10; } this.z = z; return o; } }
export const run = (o, ...fs) => { for (const f of fs) f.run(o); return o; };
export function peakTo(o, p) { let m = 1e-9; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= p / m; return o; }
export function tailFade(o, n) { n = Math.min(n, o.length); for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; return o; }

export function trimEnd(chs, sr, floor = 0.002) { let m = 0, e = 0; for (const c of chs) for (const v of c) m = Math.max(m, Math.abs(v)); for (const c of chs) for (let i = c.length - 1; i > e; i--) if (Math.abs(c[i]) > m * floor) { e = i; break; } return chs.map((c) => tailFade(c.slice(0, Math.min(c.length, e + Math.round(sr * 0.02))), Math.round(sr * 0.02))); }

// Struck object: a set of [frequency, level, decay in seconds] modes, plus a contact pulse that sets how hard the hit is.
export function strike(o, at, sr, modes, vel = 1, r = Math.random) {
  for (const [f, a, d] of modes) {
    if (f > sr * 0.45) continue;
    const w = TAU * f / sr, k = Math.exp(-1 / (d * sr)), c = 2 * k * Math.cos(w), k2 = k * k; let y1 = 0, y2 = -Math.sin(w) * a * vel * (0.85 + r() * 0.3) / k; // y[n] = a k^n sin(wn)
    const n = Math.min(o.length, at + Math.ceil(d * sr * 7)); for (let i = at; i < n; i++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; o[i] += y; }
  }
}

// ---- Spectral kit: every partial is its own sine with its own path
export const lin = (d) => Math.exp(d * 0.11512925464970229); // dB to a factor
export const hash = (a, b, c = 0) => { let s = Math.imul(a * 8191 + b * 131 + c + 1, 0x9e3779b1); s ^= s >>> 15; s = Math.imul(s, 0x85ebca6b); s ^= s >>> 13; s = Math.imul(s, 0xc2b2ae35); s ^= s >>> 16; return (s >>> 0) / 2147483648 - 1; }; // the same number, -1 to 1, for the same key, reed or string every time
const ACT = new Int32Array(1024);
// Adds K sines to o[s..e). Phase ph and step w in radians; the level goes in a straight line from a to b.
export function sines(o, s, e, ph, w, a, b, K) {
  const n = e - s; let c = 0; for (let k = 0; k < K; k++) if (a[k] > 5e-5 || b[k] > 5e-5) ACT[c++] = k; else ph[k] = (ph[k] + n * w[k]) % TAU;
  for (let q = 0; q < c; q += 4) { // four at a time: the processor can overlap them
    const i0 = ACT[q], i1 = q + 1 < c ? ACT[q + 1] : -1, i2 = q + 2 < c ? ACT[q + 2] : -1, i3 = q + 3 < c ? ACT[q + 3] : -1;
    const w0 = w[i0], p0 = ph[i0], c0 = 2 * Math.cos(w0), d0 = (b[i0] - a[i0]) / n; let g0 = a[i0], y0 = Math.sin(p0 - w0), z0 = Math.sin(p0 - 2 * w0);
    let c1 = 0, d1 = 0, g1 = 0, y1 = 0, z1 = 0, c2 = 0, d2 = 0, g2 = 0, y2 = 0, z2 = 0, c3 = 0, d3 = 0, g3 = 0, y3 = 0, z3 = 0;
    if (i1 >= 0) { const v = w[i1], p = ph[i1]; c1 = 2 * Math.cos(v); d1 = (b[i1] - a[i1]) / n; g1 = a[i1]; y1 = Math.sin(p - v); z1 = Math.sin(p - 2 * v); }
    if (i2 >= 0) { const v = w[i2], p = ph[i2]; c2 = 2 * Math.cos(v); d2 = (b[i2] - a[i2]) / n; g2 = a[i2]; y2 = Math.sin(p - v); z2 = Math.sin(p - 2 * v); }
    if (i3 >= 0) { const v = w[i3], p = ph[i3]; c3 = 2 * Math.cos(v); d3 = (b[i3] - a[i3]) / n; g3 = a[i3]; y3 = Math.sin(p - v); z3 = Math.sin(p - 2 * v); }
    for (let i = s; i < e; i++) { const x0 = c0 * y0 - z0, x1 = c1 * y1 - z1, x2 = c2 * y2 - z2, x3 = c3 * y3 - z3; z0 = y0; y0 = x0; z1 = y1; y1 = x1; z2 = y2; y2 = x2; z3 = y3; y3 = x3; o[i] += x0 * g0 + x1 * g1 + x2 * g2 + x3 * g3; g0 += d0; g1 += d1; g2 += d2; g3 += d3; }
    ph[i0] = (p0 + n * w0) % TAU; if (i1 >= 0) ph[i1] = (ph[i1] + n * w[i1]) % TAU; if (i2 >= 0) ph[i2] = (ph[i2] + n * w[i2]) % TAU; if (i3 >= 0) ph[i3] = (ph[i3] + n * w[i3]) % TAU;
  }
  for (let k = 0; k < K; k++) a[k] = b[k];
}
// Slow random wandering, one independent value per partial, each about a unit normal.
export class Drift {
  constructor(n, r) { this.x = Float64Array.from({ length: n }, () => gauss(r) * 1.4); this.y = Float64Array.from({ length: n }, () => gauss(r)); this.z = (r() * 4294967296) | 0; }
  step(f, dt) { const { x, y } = this, k = 1 - Math.exp(-TAU * f * dt), g = 3.46 / Math.sqrt(k); let z = this.z; for (let i = 0; i < y.length; i++) { z = (Math.imul(z, 1664525) + 1013904223) | 0; x[i] += (z * 4.656612873e-10 * g - x[i]) * k; y[i] += (x[i] - y[i]) * k; } this.z = z; return y; }
}

// Where a player sits. The room is a box of 9 by 11 by 5 m; each wall sends one reflection from its own side, later and duller than the player.
const ROOM = [9, 11, 5], EAR = [4.7, 9.3, 1.6];
export class Seat {
  constructor(sr, x, y, z, pan, send) {
    const src = [x, y, z], dist = (p) => Math.hypot(p[0] - EAR[0], p[1] - EAR[1], p[2] - EAR[2]), d0 = dist(src); this.sr = sr; this.b = new Float32Array(8192); this.p = 0; this.y = 0; this.k = 1 - Math.exp(-TAU * 3800 / sr); this.send = send; this.gl = Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2; this.gr = Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2; this.taps = [];
    for (let a = 0; a < 3; a++) for (const w of [0, ROOM[a]]) { const i = [...src]; i[a] = 2 * w - i[a]; const d = dist(i), az = clamp((i[0] - EAR[0]) / Math.hypot(i[0] - EAR[0], i[1] - EAR[1]) * 0.9, -0.9, 0.9), g = d0 / d * (a === 2 && w === 0 ? 0.4 : a === 1 && w ? 0.5 : 0.7); this.taps.push([Math.max(8, Math.round((d - d0) / 343 * sr)), g * Math.cos((az + 1) * Math.PI / 4), g * Math.sin((az + 1) * Math.PI / 4)]); }
  }
  level(f) { let e = 0; for (const [g, c] of [[this.gl, 1], [this.gr, 2]]) { let a = g, b = 0; for (const t of this.taps) { const q = t[c] / Math.sqrt(1 + (f / 3800) ** 2), w = TAU * f * t[0] / this.sr + Math.atan(f / 3800); a += q * Math.cos(w); b -= q * Math.sin(w); } e += a * a + b * b; } return 10 * Math.log10(e / (this.gl ** 2 + this.gr ** 2)); } // what the first reflections do to a steady tone, in dB
  put(M, L, R, S, n) {
    const { b, gl, gr, send, taps, k } = this; let { p, y } = this;
    for (let i = 0; i < n; i++) { const x = M[i]; y += (x - y) * k; b[(p + i) & 8191] = y; L[i] += x * gl; R[i] += x * gr; S[i] += x * send; }
    for (const [d, l, r] of taps) for (let i = 0; i < n; i++) { const e = b[(p + i - d) & 8191]; L[i] += e * l; R[i] += e * r; }
    this.p = (p + n) & 8191; this.y = y + TINY;
  }
}

// The late sound of the room, about 0.85 s, shorter in the treble. Sixteen cross-fed delays, all slowly moving, so that no single echo rings.
const LINES = [29.7, 33.1, 36.7, 40.9, 43.3, 47.9, 52.1, 55.3, 59.9, 63.7, 67.3, 71.9, 76.1, 80.3, 84.7, 89.9];
export class Hall {
  constructor(sr, rt = 0.85, early = true) {
    this.sr = sr; this.len = LINES.map((m) => Math.round(m * sr / 1000)); this.size = 1; while (this.size < this.len[15] + 200) this.size *= 2; this.buf = LINES.map(() => new Float32Array(this.size)); this.w = 0; this.lp = new Float64Array(16); this.g = this.len.map((l) => 10 ** (-3 * l / sr / rt)); this.damp = this.len.map((l) => 1 - Math.exp(-TAU * (7600 - 34 * l / sr * 1000) / sr)); this.mod = LINES.map((_, i) => i * 1.7);
    this.low = 0; this.lowK = 1 - Math.exp(-TAU * 160 / sr); this.ap = [4.7, 7.9, 12.3].map((m) => ({ b: new Float32Array(Math.round(m * sr / 1000)), p: 0 })); this.pre = new Float32Array(8192); this.pp = 0; this.preD = Math.round(sr * 0.016); this.out = early ? 0.75 : 2.3; /* desk sounds keep their old, drier room */ this.O = Array.from({ length: 16 }, () => new Float32Array(BL)); this.X = new Float32Array(BL); this.sum = new Float32Array(BL);
    this.er = early ? [[7.1, 0.34, 0.1], [11.3, 0.08, 0.3], [16.9, 0.22, 0.16], [21.7, 0.1, 0.22], [29.3, 0.14, 0.06], [34.1, 0.05, 0.15]].map(([m, l, r]) => [Math.round(m * sr / 1000), l, r]) : [];
  }
  render(S, L, R, n) { for (let i = 0; i < n; i += BL) this.part(S, L, R, i, Math.min(BL, n - i)); }
  part(S, L, R, at, n) {
    const { buf, len, lp, g, damp, pre, er, ap, O, X, sum, size, w } = this, mask = size - 1; let low = this.low;
    for (let i = 0; i < n; i++) { const s = S[at + i]; low += (s - low) * this.lowK; pre[(this.pp + i) & 8191] = s - low * 0.6 + TINY; } this.low = low;
    for (const [d, l, r] of er) for (let i = 0; i < n; i++) { const e = pre[(this.pp + i - d) & 8191]; L[at + i] += e * l; R[at + i] += e * r; }
    for (let i = 0; i < n; i++) X[i] = pre[(this.pp + i - this.preD) & 8191]; this.pp = (this.pp + n) & 8191;
    for (const a of ap) { const b = a.b, m = b.length; let p = a.p; for (let i = 0; i < n; i++) { const z = b[p], d = X[i], y = z - 0.6 * d; b[p] = d + 0.6 * y; if (++p === m) p = 0; X[i] = y; } a.p = p; }
    sum.fill(0); for (let k = 0; k < 16; k++) {
      const b = buf[k], o = O[k], q = g[k], c = damp[k]; let y = lp[k];
      const m0 = 7 + 6 * Math.sin(this.mod[k]); this.mod[k] += TAU * (0.23 + k * 0.041) * n / this.sr; const dm = (7 + 6 * Math.sin(this.mod[k]) - m0) / n; let m = m0;
      for (let i = 0; i < n; i++, m += dm) { const j = m | 0, f = m - j, r = w + i - len[k] - j + size, x = b[r & mask] * (1 - f) + b[(r - 1) & mask] * f; y += (x - y) * c; sum[i] += o[i] = y * q; } lp[k] = y;
    }
    for (let k = 0; k < 16; k++) { const b = buf[k], o = O[k], s = k % 3 === 1 ? -0.25 : 0.25, to = k & 1 ? R : L, h = (k >> 1) & 1 ? -this.out : this.out; for (let i = 0; i < n; i++) { b[(w + i) & mask] = o[i] - sum[i] * 0.125 + X[i] * s + TINY; to[at + i] += o[i] * h; } } // Householder mix: energy kept, echoes multiplied
    this.w = (w + n) & mask;
  }
}
