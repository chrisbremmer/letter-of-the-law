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

// The hall: a small theatre, about 0.9 s. Early reflections off boards and boxes, then eight cross-fed delays that darken as they fade.
export class Hall {
  constructor(sr, rt = 0.92) {
    const ms = [23.7, 27.1, 31.9, 36.3, 41.1, 45.7, 50.3, 56.9]; this.n = ms.length;
    this.len = ms.map((m) => Math.round(m * sr / 1000)); this.buf = this.len.map((l) => new Float32Array(l)); this.pos = new Int32Array(8); this.lp = new Float64Array(8);
    this.g = this.len.map((l) => 10 ** (-3 * l / sr / rt)); this.damp = 1 - Math.exp(-TAU * 4300 / sr); this.low = 0; this.lowK = 1 - Math.exp(-TAU * 150 / sr);
    this.ap = [5.3, 8.9, 3.1].map((m) => ({ b: new Float32Array(Math.round(m * sr / 1000)), p: 0 }));
    this.pre = new Float32Array(8192); this.pp = 0; this.er = [[7.1, 0.34, 0.1], [11.3, 0.08, 0.3], [16.9, 0.22, 0.16], [21.7, 0.1, 0.22], [29.3, 0.14, 0.06], [34.1, 0.05, 0.15]].map(([m, l, r]) => [Math.round(m * sr / 1000), l, r]); this.preD = Math.round(sr * 0.013); this.v = new Float64Array(8);
  }
  render(S, L, R, n) {
    const { buf, len, pos, lp, g, v, damp, pre, er, ap } = this;
    for (let i = 0; i < n; i++) {
      this.low += (S[i] - this.low) * this.lowK; const x = S[i] - this.low * 0.7 + TINY; pre[this.pp] = x; let l = 0, r = 0; // less bass in the room than on the stage
      for (let k = 0; k < 6; k++) { const e = pre[(this.pp - er[k][0]) & 8191]; l += e * er[k][1]; r += e * er[k][2]; }
      let d = pre[(this.pp - this.preD) & 8191]; this.pp = (this.pp + 1) & 8191;
      for (let k = 0; k < 3; k++) { const a = ap[k], z = a.b[a.p], y = z - 0.62 * d; a.b[a.p] = d + 0.62 * y; if (++a.p === a.b.length) a.p = 0; d = y; }
      let sum = 0; for (let k = 0; k < 8; k++) { const o = buf[k][pos[k]]; lp[k] += (o - lp[k]) * damp; v[k] = lp[k] * g[k]; sum += v[k]; }
      sum *= 0.25; for (let k = 0; k < 8; k++) { buf[k][pos[k]] = v[k] - sum + (k & 1 ? d : -d) * 0.35 + TINY; if (++pos[k] === len[k]) pos[k] = 0; } // Householder mix: energy kept, echoes multiplied
      L[i] += l + (v[0] - v[2] + v[4] - v[6]) * 0.8; R[i] += r + (v[1] - v[3] + v[5] - v[7]) * 0.8;
    }
  }
}
