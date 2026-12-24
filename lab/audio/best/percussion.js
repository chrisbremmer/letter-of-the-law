// The drummer: wire brushes and a palm on one calfskin hand drum, a stick on its rim, a shoe on the boards, coins on the table. Every hit is worked out afresh when it is played:
// where it lands on the skin, how hard, how the wires scatter. No two are the same, and a soft hit is duller, not only quieter.
import { Biquad, TAU, clamp, gauss, rng, Noise } from './dsp.js';
const HEAD = [[1, 0, 1], [1.59, 1, 0.8], [2.14, 2, 0.62], [2.3, 0, 0.55], [2.65, 3, 0.5], [2.92, 1, 0.45], [3.16, 4, 0.4], [3.5, 2, 0.36], [3.6, 0, 0.32], [4.06, 3, 0.28], [4.6, 1, 0.25], [5.13, 5, 0.2]]; // a round skin: [ratio, nodal lines, how long it lasts]
const ring = (o, at, sr, f, a, d) => { if (f > sr * 0.42) return; const w = TAU * f / sr, k = Math.exp(-1 / (d * sr)), c = 2 * k * Math.cos(w), k2 = k * k; let y1 = 0, y2 = -Math.sin(w) * a / k; const n = Math.min(o.length, at + Math.ceil(d * sr * 7)); for (let i = at; i < n; i++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; o[i] += y; } };
const bars = { rim: [[405, 0.5, 0.016], [1120, 1, 0.012], [1735, 0.9, 0.012], [2790, 0.9, 0.01], [4150, 0.8, 0.008], [6300, 0.5, 0.005], [205, 0.4, 0.03]], key: [[310, 0.8, 0.02], [610, 0.8, 0.014], [1040, 0.6, 0.01], [1830, 0.4, 0.007], [3100, 0.2, 0.004]], coin: [[2360, 0.5, 0.075], [3010, 0.3, 0.06], [4420, 0.35, 0.05], [6150, 0.25, 0.035], [8300, 0.14, 0.02], [690, 0.45, 0.012]], foot: [[84, 1, 0.034], [127, 0.8, 0.028], [221, 0.55, 0.022], [385, 0.32, 0.016], [730, 0.14, 0.009]] };
const LEN = { low: 0.6, tap: 0.26, slap: 0.3, rim: 0.2, key: 0.16, coin: 0.4, foot: 0.26 }, LEVEL = { low: 0.72, tap: 0.85, slap: 0.9, rim: 0.28, key: 0.3, coin: 0.2, foot: 0.5 };
export class Drum {
  constructor(sr, seed = 4) { this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.sw = []; this.nz = new Noise(seed); this.nw = new Noise(seed + 9); this.A = new Float32Array(256); this.B = new Float32Array(256); this.n1 = new Biquad('hp', 1100, 0.5, sr); this.n2 = new Biquad('lp', 6200, 0.5, sr); this.n3 = new Biquad('bp', 420, 0.9, sr); this.g = 0; this.idle = 1e9; this.sour = 0; }
  make(kind, v) {
    const { sr, r } = this, o = new Float32Array(Math.round(sr * LEN[kind])), hard = clamp(v);
    if (kind === 'low' || kind === 'tap' || kind === 'slap') {
      const palm = kind === 'low', x = clamp(palm ? 0.22 + gauss(r) * 0.07 : 0.62 + gauss(r) * 0.12, 0, 0.95), f0 = palm ? 78 : 171, tc = palm ? 0.0062 - 0.003 * hard : 0.0016, d0 = palm ? 0.075 : 0.026, soft = Math.round(sr * tc);
      const y = new Float32Array(o.length); for (const [q, m, l] of HEAD) { const f = f0 * q * (1 + gauss(r) * 0.004) * (1 + 0.02 * hard), a = (m ? x ** Math.min(m, 3) * 1.5 : 1 - 0.9 * x * x) * (0.75 + 0.5 * r()) / (1 + (f * tc * 1.5) ** 2); ring(y, 0, sr, f, a * (palm ? 1 : 0.34), d0 * l * (0.85 + 0.3 * r())); }
      const wires = palm ? 0 : Math.round((kind === 'slap' ? 90 : 55) * (0.7 + 0.6 * r())), spread = (kind === 'slap' ? 0.0045 : 0.0075) * (1.25 - 0.5 * hard) * sr, z = new Float32Array(o.length); for (let j = 0; j < wires; j++) { const at = Math.max(0, Math.round(spread * 1.6 + gauss(r) * spread)), g = (0.2 + r() ** 2) * (r() < 0.5 ? -1 : 1), k = Math.exp(-1 / (sr * (0.0002 + 0.0007 * r()))); let e = g; for (let i = at; i < Math.min(z.length, at + sr * 0.006); i++) { z[i] += e * (r() * 2 - 1); e *= k; } }
      if (!palm) { const tail = kind === 'slap' ? 0.05 : 0.045; for (let i = 0; i < z.length; i++) z[i] += (r() * 2 - 1) * 0.22 * Math.exp(-i / (sr * tail)) * Math.min(1, i / (spread * 2)); new Biquad('hp', 420, 0.6, sr).run(z); new Biquad('lp', 3600 + 5500 * hard, 0.55, sr).run(z); } // the wires settle on the skin
      else { for (let i = 0; i < sr * 0.03; i++) z[i] = (r() * 2 - 1) * 0.55 * Math.exp(-i / (sr * 0.005)) * Math.min(1, i / soft); new Biquad('lp', 500 + 1500 * hard, 0.6, sr).run(z); }
      let s = 0; const d = palm ? 0 : Math.round(spread * 1.3), kk = 1 - Math.exp(-1 / (soft * 0.45)); for (let i = 0; i < o.length; i++) { s += ((i >= d ? y[i - d] : 0) - s) * kk; o[i] = s * (palm ? 0.75 : 0.6) + z[i] * (palm ? 0.5 : 0.65); }
    } else {
      const give = Math.round(sr * { foot: 0.004, rim: 0.0007, key: 0.0012, coin: 0.0004 }[kind]), tilt = 0.55 + 0.6 * hard, at = kind === 'key' ? Math.round(sr * (0.006 + 0.004 * r())) : 0; for (const [f, a, d] of bars[kind]) { const q = f * (1 + gauss(r) * 0.018), g = a * (0.6 + 0.8 * r()) * tilt ** Math.log2(1 + f / 900); ring(o, 0, sr, q, g, d * (0.8 + 0.4 * r())); if (at) ring(o, at, sr, q * 0.93, g * 0.35, d); if (kind === 'coin' && r() < 0.8) ring(o, Math.round(sr * (0.03 + 0.025 * r())), sr, q * 1.01, g * 0.3, d * 0.8); }
      for (let i = 0; i < sr * 0.004; i++) o[i] += (r() * 2 - 1) * 0.35 * Math.exp(-i / (sr * 0.0012)); for (let i = 0; i < give; i++) o[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / give); if (kind === 'foot') new Biquad('lp', 850, 0.6, sr).run(o);
    }
    for (let i = 0, f = Math.round(sr * 0.03); i < f; i++) o[o.length - 1 - i] *= i / f; return o;
  }
  hit(t, kind, vel) { const e = { t: Math.round(t), kind, vel }; let i = this.q.length; while (i && this.q[i - 1].t > e.t) i--; this.q.splice(i, 0, e); }
  swirl(t, dur, vel, dir = 1) { this.sw.push({ t: Math.round(t), dur: Math.round(dur), vel, dir, lop: 0.6 + 0.35 * this.r() }); }
  cut(t) { while (this.q.length && this.q.at(-1).t >= t) this.q.pop(); this.sw = this.sw.filter((s) => s.t < t); }
  hush(t) { this.q.length = 0; this.sw = []; for (const h of this.on) if (h.t > t) h.p = 1e9; }
  render(O, t0, n) {
    while (this.q.length && this.q[0].t < t0 + n) { const e = this.q.shift(); e.b = this.make(e.kind, e.vel); e.g = LEVEL[e.kind] * e.vel; e.p = 0; this.on.push(e); }
    const any = this.on.length || this.sw.length; if (!any) { this.idle += n; return this.idle < this.sr * 0.1; } this.idle = 0;
    for (const e of this.on) for (let i = Math.max(0, e.t - t0); i < n && e.p < e.b.length; i++, e.p++) O[i] += e.b[e.p] * e.g; this.on = this.on.filter((e) => e.p < e.b.length);
    if (this.sw.length) { // stirring: a fan of wires dragged over the grain of the skin. Hiss made of many small catches, brighter while the hand moves fast
      const { A, B, sr } = this; this.nz.fill(A, n); this.nw.fill(B, n); let g = this.g; for (let i = 0; i < n; i++) { const j = B[i]; if (j > 0.985) g += (j - 0.985) * 60; g *= 0.996; A[i] *= 0.45 + Math.min(1.6, g); } this.g = g; for (let i = 0; i < n; i++) B[i] = A[i]; this.n1.run(A, n); this.n2.run(A, n); this.n3.run(B, n);
      const how = (t) => { let a = 0; for (const s of this.sw) { const u = (t - s.t) / s.dur; if (u > 0 && u < 1) a += Math.sin(Math.PI * u ** s.lop) ** 1.3 * s.vel; } return a * 0.068; }; let a = how(t0); const da = (how(t0 + n) - a) / n; for (let i = 0; i < n; i++) { O[i] += (A[i] + B[i] * 0.8) * a; a += da; } this.sw = this.sw.filter((s) => t0 + n < s.t + s.dur);
    } return true;
  }
}
