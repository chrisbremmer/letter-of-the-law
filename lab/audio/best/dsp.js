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

export function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let l = 2; l <= n; l <<= 1) { const h = l / 2, w = -TAU / l; for (let k = 0; k < h; k++) { const c = Math.cos(w * k), s = Math.sin(w * k); for (let i = k; i < n; i += l) { const j = i + h, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; } } } }
