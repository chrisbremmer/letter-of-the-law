// Struck and plucked bars: marimba and thumb piano. A mallet or a thumb pushes on a bar for a few milliseconds; each way the bar can bend then rings and dies at its own rate.
// Every pitch is one bar that stays in the room: strike it again while it rings and the new blow adds to the old motion, so no two blows are alike.
import { Biquad, TAU, clamp, gauss, hz, rng } from './dsp.js';
// modes: [ratio, level, T60 in s at C5, how T60 falls with pitch]. contact: [ms soft, ms loud] at C5: a harder blow is a shorter one, so it is brighter. scatter: how much the striking point wanders.
// out: bars per octave of level. box: resonances of the frame, heard as the knock.
export const BARS = {
  marimba: { modes: [[1, 1, 1.45, 0.45], [1.0012, 0.25, 1.1, 0.45], [3.97, 0.5, 0.95, 0.5], [9.7, 1.8, 0.4, 0.45], [16.9, 0.9, 0.16, 0.3], [6.1, 0.14, 0.12, 0.3], [2.6, 0.08, 0.12, 0.3]], bloom: 0.55, contact: [1.4, 0.22], scatter: 0.16, tune: 2.5, knock: 0.55, click: 2.4, noise: 4, box: [[212, 0.05, 0.03], [391, 0.18, 0.026], [640, 0.5, 0.02], [1020, 0.8, 0.014], [1730, 1, 0.01], [2900, 1, 0.007], [4600, 0.8, 0.005], [7300, 0.6, 0.004]], out: 1 },
  // A thumb piano: steel tongues held under a bar on a wooden box. The first overtone sits near six times the note and is gone in a moment; the thumbnail's click and the box are half the character.
  kalimba: { modes: [[1, 1, 1.5, 0.5], [1.0014, 0.3, 1.1, 0.5], [5.9, 0.27, 0.65, 0.5], [16.4, 0.45, 0.25, 0.4], [3.1, 0.05, 0.3, 0.4]], bloom: 0, contact: [0.5, 0.07], scatter: 0.2, tune: 5, knock: 0.33, click: 0.9, noise: 2.2, box: [[196, 0.12, 0.04], [330, 0.4, 0.035], [560, 0.7, 0.03], [990, 0.5, 0.02], [1750, 0.4, 0.012], [3100, 0.25, 0.007]], out: 1 },
};
export class Struck {
  constructor(kind, sr, seed = 1) { this.K = BARS[kind]; this.kind = kind; this.sr = sr; this.r = rng(seed); this.seed = seed; this.q = []; this.bars = new Map(); this.F = new Float32Array(256); this.M = new Float32Array(256); this.sour = 0; this.hard = 1; this.idle = 1e9; this.taps = []; this.rows = this.box(); this.hp = new Biquad('hp', 90, 0.7, sr); }
  box() { const { sr, K } = this, r = rng(this.kind.length * 31), n = Math.round(sr * 0.16); return Array.from({ length: 4 }, () => { const o = new Float32Array(n); for (const [f0, a, d] of K.box) for (const s of [1, 1.17]) { const f = f0 * s * (1 + (r() - 0.5) * 0.05), k = Math.exp(-1 / (d * sr * (0.5 + 0.3 * r()))), w = TAU * f / sr, c = 2 * k * Math.cos(w); let y1 = 0, y2 = -Math.sin(w) * a * (0.6 + 0.8 * r()) / k; for (let i = 0; i < n; i++) { const y = c * y1 - k * k * y2; y2 = y1; y1 = y; o[i] += y; } } for (let i = 0, m = sr * 0.004; i < m; i++) o[i] += (r() * 2 - 1) * K.click * Math.exp(-6 * i / m); let p = 0; for (let i = 0; i < 24; i++) o[i] *= i / 24; for (const v of o) p = Math.max(p, Math.abs(v)); for (let i = 0; i < n; i++) o[i] *= (1 - i / n) / p; return o; }); }
  note(t, dur, m, vel, o = {}) { const e = { t: Math.round(t), m, vel, ...o }; let i = this.q.length; while (i && this.q[i - 1].t > e.t) i--; this.q.splice(i, 0, e); }
  hush(t) { this.q.length = 0; for (const b of this.bars.values()) b.stop = t; } // a hand laid flat on the bars
  cut(t) { while (this.q.length && this.q.at(-1).t >= t) this.q.pop(); }
  bar(m) { // each bar has its own small faults, the same every time it is played
    const { K, sr } = this; if (this.bars.has(m)) return this.bars.get(m); const r = rng(m * 7919 + this.kind.length), f0 = hz(m + gauss(r) * K.tune / 100), up = (m - 72) / 12, list = [];
    K.modes.forEach(([q, a, t, fall], i) => { const f = f0 * q * (i > 1 ? 1 + gauss(r) * 0.012 : 1); if (f > Math.min(15000, sr * 0.42)) return; const T = t * 2 ** (-fall * up) * (0.85 + 0.3 * r()), k = 10 ** (-3 / (T * sr)), w = TAU * f / sr; list.push({ w, c: 2 * k * Math.cos(w), k2: k * k, b: Math.sin(w) * a * (0.8 + 0.4 * r()) / (1 + (f / 8000) ** 2), k, y1: 0, y2: 0, i }); });
    if (K.bloom) { const k = 10 ** (-3 / (0.11 * sr)), w = list[0].w; list.push({ w, c: 2 * k * Math.cos(w), k2: k * k, b: -list[0].b * K.bloom, k, y1: 0, y2: 0, i: 0 }); } // the tube under the bar takes a moment to join in
    const b = { m, list, hits: [], live: false, stop: Infinity, f0 }; this.bars.set(m, b); return b;
  }
  blow(e) {
    const { K, sr, r } = this, b = this.bar(e.m), v = clamp(e.vel * (1 + gauss(r) * 0.04), 0.03, 1.2), up = (e.m - 72) / 12, tc = (K.contact[0] * (K.contact[1] / K.contact[0]) ** clamp(v)) / this.hard * 2 ** (-0.3 * up) * (0.92 + 0.16 * r()), n = Math.max(4, Math.round(tc * sr / 1000)), x = new Float32Array(n); let sum = 0, last = 0;
    for (let i = 0; i < n; i++) { const u = i / n, s = Math.sin(Math.PI * u ** 0.82) ** 1.6; x[i] = s; sum += s; } const amp = 0.07 + 0.93 * v ** 1.45, rough = new Float32Array(n); let mean = 0; for (let i = 0; i < n; i++) { const z = r() - 0.5; mean += rough[i] = (z - last) * Math.sin(Math.PI * (i + 0.5) / n) * K.noise * (0.4 + 0.8 * v) * Math.min(1, n / 12) / Math.sqrt(n); last = z; } for (let i = 0; i < n; i++) x[i] = (x[i] / sum + rough[i] - mean / n) * amp; // felt, yarn and wood are never quite smooth
    b.hits.push({ x, p: 0, t: e.t, w: b.list.map((l) => l.b * (l.i < 2 ? 1 + gauss(r) * 0.05 : Math.max(-0.4, 1 + gauss(r) * K.scatter)) * 2 ** ((e.cents ?? 0) / 1200)) }); b.live = true; b.stop = Infinity; b.quiet = 0;
    this.taps.push({ b: this.rows[Math.floor(r() * this.rows.length)], p: e.t, g: K.knock * (0.2 + 0.8 * v) * (0.7 + 0.6 * r()) });
  }
  tap(t, g) { this.taps.push({ b: this.rows[Math.floor(this.r() * this.rows.length)], p: Math.round(t), g }); }
  render(O, t0, n) {
    const { sr, F, M } = this; while (this.q.length && this.q[0].t < t0 + n) { this.blow(this.q.shift()); this.idle = 0; }
    if (this.idle > sr * 0.1) return false; M.fill(0, 0, n); let any = this.taps.length > 0;
    for (const b of this.bars.values()) { if (!b.live) continue; any = true; let i = 0, e = 0;
      while (i < n) { // blows are exact to the sample; between them the bar just rings
        const h = b.hits.find((z) => t0 + i >= z.t && z.p < z.x.length), next = Math.min(...b.hits.filter((z) => z.t > t0 + i).map((z) => z.t - t0), n), end = h ? Math.min(next, i + h.x.length - h.p, n) : next;
        if (h) for (let j = i; j < end; j++) F[j] = h.x[h.p++]; b.list.forEach((l, q) => { const { c, k2 } = l; let { y1, y2 } = l; if (!h && Math.abs(y1) + Math.abs(y2) < 1e-6) return; if (h) { const g = h.w[q]; for (let j = i; j < end; j++) { const y = c * y1 - k2 * y2 + F[j] * g; y2 = y1; y1 = y; M[j] += y; } } else for (let j = i; j < end; j++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; M[j] += y; } l.y1 = y1; l.y2 = y2; e += Math.abs(y1) + Math.abs(y2); }); i = end;
      }
      b.hits = b.hits.filter((z) => z.p < z.x.length); if (t0 + n > b.stop) { const g = Math.exp(-n / sr / 0.02); for (const l of b.list) { l.y1 *= g; l.y2 *= g; } } if (e < 2e-5 && !b.hits.length) { b.live = false; for (const l of b.list) l.y1 = l.y2 = 0; } }
    for (const h of this.taps) for (let i = Math.max(0, h.p - t0), p = t0 + i - h.p; i < n && p < h.b.length; i++, p++) M[i] += h.b[p] * h.g; this.taps = this.taps.filter((h) => t0 + n - h.p < h.b.length);
    this.hp.run(M, n); const g = this.K.out; for (let i = 0; i < n; i++) O[i] += M[i] * g; this.idle = any ? 0 : this.idle + n; return true;
  }
}
