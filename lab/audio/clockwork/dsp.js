// Small physical-modelling toolkit. Plain arrays, no Web Audio: runs in a worker, on the page or in node.
export const TAU = Math.PI * 2;
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const buf = (sr, sec, ch = 1) => ({ sr, ch: Array.from({ length: ch }, () => new Float32Array(Math.round(sr * sec))) });
// One mode of a struck body: a decaying sine from a two-multiply resonator. t60 is the time to fall 60 dB.
export function mode(o, sr, at, f, amp, t60) {
  if (f > sr * 0.45 || f < 15) return; const w = TAU * f / sr, r = Math.pow(0.001, 1 / (t60 * sr)), a = 2 * r * Math.cos(w), b = r * r, i0 = Math.round(at * sr), n = Math.min(o.length, i0 + Math.ceil(t60 * sr * 1.5));
  let y1 = 0, y2 = -amp * Math.sin(w) / r; for (let i = i0; i < n; i++) { const y = a * y1 - b * y2; y2 = y1; y1 = y; if (i >= 0) o[i] += y; }
}
export const modes = (o, sr, at, f, list, g = 1) => { for (const [k, a, t] of list) mode(o, sr, at, f * k, a * g, t); };
export function biquad(type, f, q, sr) {
  const w = TAU * Math.min(f, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, k = { lp: [(1 - c) / 2, 1 - c, (1 - c) / 2], hp: [(1 + c) / 2, -1 - c, (1 + c) / 2], bp: [al, 0, -al] }[type];
  const [b0, b1, b2] = k.map((v) => v / a0), a1 = -2 * c / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
export function filter(b, ...fs) { for (const c of b.ch) for (const f of fs) { const g = biquad(...f, b.sr); for (let i = 0; i < c.length; i++) c[i] = g(c[i]); } return b; }
// Body resonance: the dry sound plus what a small wooden box adds to it.
export function body(b, list, dry = 1) { for (const c of b.ch) { const fs = list.map(([f, q, g]) => [biquad('bp', f, q, b.sr), g]); for (let i = 0; i < c.length; i++) { const x = c[i]; let y = x * dry; for (const [h, g] of fs) y += h(x) * g; c[i] = y; } } return b; }
// A puff of filtered noise with a curved rise and fall: breath, contact, friction.
export function puff(o, sr, r, at, len, g, { lo = 200, hi = 6000, rise = 0.2, fall = 2, q = 0.7 } = {}) {
  const h = biquad('hp', lo, q, sr), l = biquad('lp', hi, q, sr), i0 = Math.round(at * sr), n = Math.round(len * sr);
  for (let i = 0; i < n && i0 + i < o.length; i++) { const u = i / n, e = u < rise ? u / rise : ((1 - u) / (1 - rise)) ** fall, x = l(h(r() * 2 - 1)); if (i0 + i >= 0) o[i0 + i] += x * e * g; }
}
export function peak(b, p) { let m = 1e-9; for (const c of b.ch) for (const v of c) m = Math.max(m, Math.abs(v)); for (const c of b.ch) for (let i = 0; i < c.length; i++) c[i] *= p / m; return b; }
export function rms(b, p) { let s = 0, n = 0; for (const c of b.ch) for (const v of c) { s += v * v; n++; } const k = p / Math.sqrt(s / n || 1); for (const c of b.ch) for (let i = 0; i < c.length; i++) c[i] *= k; return b; }
export function ends(b, a, z) { for (const c of b.ch) { const A = Math.round(a * b.sr), Z = Math.round(z * b.sr), n = c.length; for (let i = 0; i < A; i++) c[i] *= i / A; for (let i = 0; i < Z && i < n; i++) c[n - 1 - i] *= i / Z; } return b; }
// Seamless loop: the last `sec` seconds are folded over the head with an equal-power crossfade.
export function loop(b, sec) { const n = Math.round(sec * b.sr); b.ch = b.ch.map((c) => { const m = c.length - n, o = c.slice(0, m); for (let i = 0; i < n; i++) { const u = i / n * Math.PI / 2; o[i] = c[i] * Math.sin(u) + c[m + i] * Math.cos(u); } return o; }); return b; }
export function noise(b, r) { for (const c of b.ch) for (let i = 0; i < c.length; i++) c[i] = r() * 2 - 1; return b; }
export const mix = (a, b, g = 1) => { a.ch.forEach((c, k) => { const s = b.ch[k] ?? b.ch[0]; for (let i = 0; i < c.length && i < s.length; i++) c[i] += s[i] * g; }); return a; };
export function resample(b, sr) { if (b.sr === sr) return b; return { ...b, sr, ch: b.ch.map((c) => { const o = new Float32Array(Math.floor(c.length * sr / b.sr)), k = b.sr / sr; for (let i = 0; i < o.length; i++) { const x = i * k, j = Math.floor(x); o[i] = c[j] + ((c[j + 1] ?? 0) - c[j]) * (x - j); } return o; }) }; }
