// Harmonium. Brass tongues swing through slots in a plate; the sound is the puffs of air they let by, not the tongue itself, which moves almost like a pendulum.
// So each reed here is a pendulum whose swing grows from nothing, and the tone is worked out from the size of the gap it leaves. A small swing hums, a wide one buzzes: attack, loudness and tone come out of the same motion.
import { Biquad, TAU, clamp, gauss, hz, rng } from './dsp.js';
const SN = 2048, SIN = Float32Array.from({ length: SN + 1 }, (_, i) => Math.sin(TAU * i / SN));
export class Harmonium {
  constructor(sr, seed = 1) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.sour = 0; this.leak = 0; this.sag = 0; this.air = 0; this.idle = 1e9; this.time = 0; this.M = new Float32Array(256); this.N = new Float32Array(256); this.z = seed | 0; this.wind = 0;
    this.box = [new Biquad('hp', 95, 0.7, sr), new Biquad('pk', 310, 1.6, sr, 3), new Biquad('pk', 560, 2.2, sr, -3), new Biquad('pk', 870, 2, sr, 3), new Biquad('pk', 1650, 1.8, sr, -4), new Biquad('pk', 2300, 2, sr, 2), new Biquad('lp', 5200, 0.6, sr)]; this.breath = [new Biquad('bp', 900, 0.4, sr), new Biquad('lp', 2600, 0.6, sr)];
  }
  note(t, dur, m, vel, o = {}) { const e = { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }; let i = this.q.length; while (i && this.q[i - 1].t > e.t) i--; this.q.splice(i, 0, e); }
  hush(t) { this.q.length = 0; for (const e of this.on) e.end = Math.min(e.end, t); }
  cut(t) { while (this.q.length && this.q.at(-1).t >= t) this.q.pop(); for (const e of [...this.q, ...this.on]) if (e.end > t) e.end = t; }
  start(e) {
    const { r, sr } = this, f = hz(e.m), own = rng(e.m * 131 + 7); // every reed has its own voice, always the same one
    e.reeds = [[1, 0, 1], [1, 0.9 + own() * 0.7, 0.62], [2, 0, 0.12]].map(([k, beat, g], i) => ({ p: r() * SN, f: (f * k + beat * (1 + this.sour)) * 2 ** ((gauss(own) * 1.6 + this.sour * 9 * gauss(own) + (e.cents ?? 0)) / 1200), g: g * (0.85 + 0.3 * own()), a: 0.012 + 0.03 * r(), x0: 0.16 + 0.16 * own(), w: 0.055 + f * k / 4600, grow: (5.2 + own() * 1.6) / (0.055 + 11 / (f * k + 60)) * (0.8 + 0.4 * r()), wait: Math.round(r() * 0.012 * sr) + (i ? Math.round(r() * 0.02 * sr) : 0), last: 0, d: 0, dt: 0 }));
    e.lev = 0.3 + 0.7 * e.vel; e.pal = 0; this.on.push(e);
  }
  render(O, t0, n) {
    while (this.q.length && this.q[0].t < t0 + n) { this.start(this.q.shift()); this.idle = 0; } if (this.idle > this.sr * 0.3) return false;
    const { sr, M, N, r } = this; M.fill(0, 0, n); this.time += n / sr; const T = this.time; this.wind += (gauss(r) * 0.35 - this.wind) * n / sr * 2.2; // the feet: slow strokes, never quite even
    const press = (1 + 0.07 * Math.sin(T * 4.1 + 1.3 * Math.sin(T * 0.63)) + 0.12 * this.wind) * (1 - 0.6 * this.sag) * (1 + this.leak * 0.14 * Math.sin(T * 23) * Math.sin(T * 2.7)); let flow = 0;
    for (const e of this.on) {
      const life = clamp((t0 - e.t) / (e.end - e.t)), goal = t0 >= e.end ? 0 : 1, sw = e.swell ? 0.72 + 0.4 * Math.sin(Math.PI * life ** 0.8) : 1, P = e.lev * press * sw; e.pal += (goal - e.pal) * (1 - Math.exp(-n / sr / (goal ? 0.012 : 0.022))); flow += e.pal * P;
      for (const d of e.reeds) {
        if (d.wait > 0) { d.wait -= n; continue; } const top = (0.55 + 0.75 * P) * (goal || e.pal > 0.3 ? 1 : 0.0), a0 = d.a; d.a += d.a * d.grow * (goal ? 0.4 + 0.8 * P : 0.5) * (1 - d.a / Math.max(0.02, top)) * n / sr * (goal ? 1 : 1.5); d.a = clamp(d.a, 0.004, 1.4); d.dt += (gauss(r) * 1.2 - d.dt) * 0.02; // it wanders by a cent or so
        const inc = d.f * (1 - 0.0035 * (1 - clamp(d.a / 0.6)) - 0.0016 * P - this.sag * 0.05 + d.dt * 0.00058) * SN / sr, da = (d.a - a0) / n, g = d.g * e.pal * P * 0.5 / (1 + d.f / 900), w2 = d.w * d.w, x0 = d.x0; let { p, last } = d, a = a0; if (!last) { const x = x0 + a * SIN[p | 0]; last = Math.sqrt(x * x + w2); }
        const k = g * sr / d.f * 0.16; for (let i = 0; i < n; i++) { const j = p | 0, x = x0 + a * (SIN[j] + (SIN[j + 1] - SIN[j]) * (p - j)), h = x > 0 ? x : -0.72 * x, s = Math.sqrt(h * h + w2); M[i] += (s - last) * k; last = s; a += da; p += inc; if (p >= SN) p -= SN; } d.p = p; d.last = last; // we hear changes in the flow
      }
    }
    this.on = this.on.filter((e) => t0 < e.end || e.pal > 0.0008); let z = this.z; for (let i = 0; i < n; i++) { z = (Math.imul(z, 1664525) + 1013904223) | 0; N[i] = z * 4.656612873e-10; } this.z = z; for (const f of this.breath) f.run(N, n); const h = Math.min(1.4, flow) * (0.012 + this.leak * 0.05) + this.air; for (let i = 0; i < n; i++) M[i] += N[i] * h;
    for (const f of this.box) f.run(M, n); for (let i = 0; i < n; i++) O[i] += M[i]; this.idle = this.on.length ? 0 : this.idle + n; return true;
  }
}
