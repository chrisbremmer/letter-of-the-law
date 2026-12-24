// Small DSP kit. No DOM and no Web Audio, so it runs in a worker, on the page or in node.
export const TAU = Math.PI * 2;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export function rng(s) { s |= 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const gauss = (r) => (r() + r() + r() + r() - 2) * 1.7; // close enough to a unit normal, and bounded
const TINY = 1e-20; // keeps feedback loops out of slow denormal numbers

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

// The room: a small wooden theatre, worked out from where each player sits. Every player gets their own first reflections off walls, floor, ceiling and the back row, a little duller at each bounce.
// Then eight cross-fed delays carry the tail. Two of them drift by a few samples, so the tail never settles into a metallic ring.
const SIZE = [9.2, 12.5, 4.8], EAR = [0.4, 7.2, 1.3], OPEN = [0.83, 0.8, 0.72]; // metres; what one bounce leaves, for side walls, front and back, floor and ceiling
export class Room {
  constructor(sr, places = [[0, 0]], rt = 0.8) {
    this.sr = sr; this.mask = 8191; const N = places.length; this.pre = places.map(() => new Float32Array(8192)); this.pp = 0;
    this.taps = places.map(([px, py]) => {
      const s = [px, 2.6 + py, 0.9], d0 = Math.hypot(s[0] - EAR[0], s[1] - EAR[1], s[2] - EAR[2]) * 0.8, out = []; // nearer than the front row: the ear is by the pit rail
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const k = Math.abs(a) + Math.abs(b) + Math.abs(c); if (!k || k > 2) continue; const x = a ? a * SIZE[0] - s[0] : s[0], y = b ? (b > 0 ? 2 * SIZE[1] : 0) - s[1] : s[1], z = c ? (c > 0 ? 2 * SIZE[2] : 0) - s[2] : s[2];
        const dx = x - EAR[0], dy = y - EAR[1], dz = z - EAR[2], d = Math.hypot(dx, dy, dz), g = d0 / d * OPEN[0] ** Math.abs(a) * OPEN[1] ** Math.abs(b) * OPEN[2] ** Math.abs(c) * (k > 1 ? 0.85 : 1), side = dx / d;
        const t = (d - d0) / 343 * sr; for (const [q, sgn] of [[0, -1], [1, 1]]) out.push({ t: Math.max(1, Math.round(t - sgn * side * 0.00032 * sr)), g: g * Math.sqrt(0.5 + 0.42 * sgn * side), to: q + (k > 1 ? 2 : 0) });
      } return out.sort((a, b) => b.g - a.g).slice(0, 14); // the seven strongest
    });
    this.E = [0, 1, 2, 3].map(() => new Float32Array(256)); this.D = new Float32Array(256); this.e = new Float64Array(4); this.ek = [5200, 5200, 2700, 2700].map((f) => 1 - Math.exp(-2 * Math.PI * f / sr));
    const ms = [19.3, 23.9, 28.7, 32.3, 37.1, 41.3, 44.9, 49.7]; this.len = ms.map((m) => Math.round(m * sr / 1000)); this.buf = this.len.map((l) => new Float32Array(l + 32)); this.pos = new Int32Array(8); this.lp = new Float64Array(8); this.v = new Float64Array(8);
    this.g = this.len.map((l) => 10 ** (-3 * l / sr / rt)); this.damp = ms.map((m) => 1 - Math.exp(-2 * Math.PI * (5200 - m * 45) / sr)); this.low = 0; this.lowK = 1 - Math.exp(-2 * Math.PI * 160 / sr); this.ph = 0;
    this.ap = [1.9, 4.3, 7.7, 12.1].map((m) => ({ b: new Float32Array(Math.round(m * sr / 1000)), p: 0 })); this.preD = Math.round(sr * 0.009);
  }
  render(sends, L, R, n) {
    const { pre, taps, mask, E, D, e, ek, buf, len, pos, lp, g, v, damp, ap } = this, p0 = this.pp; for (const q of E) q.fill(0, 0, n); D.fill(0, 0, n);
    for (let k = 0; k < pre.length; k++) { const b = pre[k], s = sends[k]; for (let i = 0; i < n; i++) b[(p0 + i) & mask] = s[i]; for (let i = 0; i < n; i++) D[i] += b[(p0 + i - this.preD) & mask]; for (const { t, g, to } of taps[k]) { const o = E[to], a = (p0 - t) & mask; if (a + n <= mask) for (let i = 0; i < n; i++) o[i] += b[a + i] * g; else for (let i = 0; i < n; i++) o[i] += b[(a + i) & mask] * g; } }
    this.pp = (p0 + n) & mask; const m0 = 9 + 7 * Math.sin(this.ph), m1 = 9 + 7 * Math.sin(this.ph * 1.37 + 2); this.ph += n / this.sr * 4.1; if (!this.was) this.was = [m0, m1]; const [w0, w1] = this.was; this.was = [m0, m1];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) e[k] += (E[k][i] - e[k]) * ek[k]; let d = D[i] + 1e-20; this.low += (d - this.low) * this.lowK; d -= this.low * 0.6;
      for (let k = 0; k < 4; k++) { const a = ap[k], z = a.b[a.p], y = z - 0.6 * d; a.b[a.p] = d + 0.6 * y; if (++a.p === a.b.length) a.p = 0; d = y; }
      let sum = 0; for (let k = 0; k < 8; k++) { const b = buf[k], N = b.length; let o; if (k === 3 || k === 6) { const m = k === 3 ? w0 + (m0 - w0) * i / n : w1 + (m1 - w1) * i / n, j = m | 0, f = m - j, r = pos[k] + 32 - 18 + N; let q = r + j; if (q >= N) q -= N; if (q >= N) q -= N; const x = b[q]; if (++q === N) q = 0; o = x * (1 - f) + b[q] * f; } else { let q = pos[k] + 32; if (q >= N) q -= N; o = b[q]; } lp[k] += (o - lp[k]) * damp[k]; v[k] = lp[k] * g[k]; sum += v[k]; }
      sum *= 0.25; for (let k = 0; k < 8; k++) { const b = buf[k]; b[pos[k]] = v[k] - sum + (k & 1 ? d : -d) * 0.42 + 1e-20; if (++pos[k] === b.length) pos[k] = 0; } // Householder mix: energy kept, echoes multiplied
      L[i] += e[0] + e[2] + (v[0] - v[2] + v[4] - v[6]) * 0.6; R[i] += e[1] + e[3] + (v[1] - v[3] + v[5] - v[7]) * 0.6;
    }
  }
}
// One source, front and centre: for desk sounds.
export class Hall extends Room { constructor(sr, rt = 0.8) { super(sr, [[0.4, 0.6]], rt); this.one = [null]; } render(S, L, R, n) { for (let i = 0; i < n; i += 128) { const k = Math.min(128, n - i); this.one[0] = S.subarray(i, i + k); super.render(this.one, L.subarray(i, i + k), R.subarray(i, i + k), k); } } }
