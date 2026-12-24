// Small signal-processing kit. No Web Audio and no DOM, so Node, a worker and the page all run the same code.
export const TAU = Math.PI * 2;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function rng(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// RBJ biquad, returned as a stateful function. Band-pass peaks at 1.
export function biquad(type, f, q, sr, dB = 0) {
  const w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else { // high shelf
    const A = 10 ** (dB / 40), r = 2 * Math.sqrt(A) * al;
    b0 = A * (A + 1 + (A - 1) * c + r); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - r);
    a0 = A + 1 - (A - 1) * c + r; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - r;
  }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let z1 = 0, z2 = 0;
  return (x) => { const y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; };
}
export function run(x, ...fs) { for (const f of fs) for (let i = 0; i < x.length; i++) x[i] = f(x[i]); return x; }

// Filter a loop as if it had been playing forever: one pass to settle, one to keep.
export function runLoop(x, ...fs) { for (const f of fs) { for (let i = 0; i < x.length; i++) f(x[i]); for (let i = 0; i < x.length; i++) x[i] = f(x[i]); } return x; }

// Loudness weighting from ITU-R BS.1770, used to level every note by how loud it seems rather than by raw power.
export function kFilters(sr) { return [biquad('hs', 1681.97, 0.7072, sr, 4), biquad('hp', 38.135, 0.5003, sr)]; }
export function kRms(x, a = 0, b = x.length, sr = 32000) {
  const [f, g] = kFilters(sr), from = Math.max(0, a - Math.round(sr * 0.05)); let s = 0;
  for (let i = from; i < b; i++) { const y = g(f(x[i])); if (i >= a) s += y * y; }
  return Math.sqrt(s / Math.max(1, b - a));
}
export const scale = (x, k) => { for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
export const peak = (x) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
export const samples = (sr, sec) => new Float32Array(Math.round(sr * sec));

// One struck object: a sum of decaying partials. modes = [frequency, level, seconds to fall 60 dB]
export function strike(out, sr, at, modes, amp = 1, r = null) {
  const s0 = Math.round(at * sr);
  for (const [f0, a, t60] of modes) {
    const f = f0 * (r ? 1 + (r() - 0.5) * 0.012 : 1); if (f > sr * 0.47) continue;
    const w = TAU * f / sr, k = Math.exp(-6.91 / (t60 * sr)), n = Math.min(out.length - s0, Math.ceil(t60 * sr * 1.15)), c = 2 * k * Math.cos(w), kk = k * k;
    let y1 = 0, y2 = -Math.sin(w) / k * a * amp * (r ? 0.85 + r() * 0.3 : 1); // starts at zero and rises like a real contact
    for (let i = 0; i < n; i++) { const y = c * y1 - kk * y2; y2 = y1; y1 = y; if (s0 + i >= 0) out[s0 + i] += y; }
  }
  return out;
}
// A shaped burst of filtered noise. env(u) runs over 0..1.
export function puff(out, sr, at, dur, env, filters, amp, r) {
  const s0 = Math.round(at * sr), n = Math.round(dur * sr);
  for (let i = 0; i < n; i++) { let v = (r() * 2 - 1); for (const f of filters) v = f(v); const j = s0 + i; if (j >= 0 && j < out.length) out[j] += v * env(i / n) * amp; }
  return out;
}
// One cycle of a wave from its harmonic levels.
export function table(levels, size = 2048) {
  const t = new Float32Array(size + 1);
  for (let n = 1; n <= levels.length; n++) { const a = levels[n - 1]; if (!a) continue; const w = TAU * n / size, c = 2 * Math.cos(w); let y1 = 0, y2 = -Math.sin(w); for (let i = 0; i <= size; i++) { t[i] += a * y1; const y = c * y1 - y2; y2 = y1; y1 = y; } }
  return t;
}
export function readTable(t, phase) { const size = t.length - 1, x = (phase - Math.floor(phase)) * size, i = x | 0; return t[i] + (t[i + 1] - t[i]) * (x - i); }
