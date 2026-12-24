// The four players. Each has add-note calls stamped with an absolute sample time, and render(L, R, S, t0, n): stereo out, S is the send to the hall.
import { Biquad, TAU, clamp, gauss, hz, rng, run, Noise, peakTo, tailFade, strike } from './dsp.js';
const insert = (q, e) => { let i = q.length; while (i && q[i - 1].t > e.t) i--; q.splice(i, 0, e); };
const trim = (q, t) => { while (q.length && q.at(-1).t >= t) q.pop(); for (const e of q) if (e.end > t) e.end = t; }; // the score changes at t: forget what was planned after it
const pans = (p) => [Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2, Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2];

// CLARINET. A cylindrical bore (a delay line), closed at the reed and open at the bell, blown through a reed that shuts as the pressure rises.
// The odd harmonics, the woody low register and the soft start all come from the model, not from a waveform.
export class Clarinet {
  constructor(sr, seed = 1, pan = 0.22) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.dl = new Float32Array(2048); this.w = 0; this.lpA = 1 - Math.exp(-TAU * 2300 / sr); this.y = 0; this.D0 = this.D1 = 100; this.x = 1; this.xr = 1 / (0.007 * sr);
    this.breath = 0; this.target = 0; this.rate = 0.002; this.off = 0; this.vib = 0; this.vibA = 0; this.vibT = 0; this.age = 0; this.gain = 0; this.gainT = 0; this.scoop = 0; this.on = false; this.chiff = 0; this.drift = 0; this.tone = 0;
    this.eq = [new Biquad('hp', 130, 0.7, sr), new Biquad('pk', 1500, 0.8, sr, 5), new Biquad('pk', 420, 0.9, sr, 1.5), new Biquad('lp', 6800, 0.7, sr)]; this.nz = new Biquad('bp', 3100, 0.7, sr); this.quiet = 1e9; [this.gl, this.gr] = pans(pan); this.sour = 0; this.seedA = 0.3; this.gate = 1; this.res = 0; this.last = 0; this.gk = 1 / (0.003 * sr); this.rk = Math.exp(-1 / (0.0016 * sr)); this.ns = new Noise(seed); [this.W, this.A, this.M] = [0, 0, 0].map(() => new Float32Array(256));
  }
  // Loop length for a pitch: half a wave, less the phase delay of the bell's low-pass and the write/read sample.
  bore(f) { this.lpA = 1 - Math.exp(-TAU * Math.max(2600, f * 4.4) / this.sr); const w = TAU * f / this.sr, a = 1 - this.lpA, ph = Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)); return this.sr / f / 2 - ph / w - 1; }
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }); }
  hush() { this.q.length = 0; this.off = 0; }
  cut(t) { trim(this.q, t); this.off = Math.min(this.off, t); }
  start(e) {
    const slur = e.slur && this.on, cents = gauss(this.r) * (2.2 + this.sour * 9) - this.sour * 6 + (e.cents ?? 0); this.D0 = slur ? this.D1 : this.bore(hz(e.m + cents / 100)); this.D1 = this.bore(hz(e.m + cents / 100)); this.x = slur ? 0 : 1;
    if (!slur) { const n = Math.ceil(this.D1) + 2; for (let i = 0; i < n; i++) this.dl[(this.w - i) & 2047] = this.dl[(this.w - i) & 2047] * 0.2 + this.seedA; this.chiff = 0.5 + e.vel * 0.6; this.gate = 0; this.res = this.last; this.breath *= 0.3; } this.scoop = e.scoop ?? 0; this.m = e.m;
    this.target = 0.6 + 0.2 * e.vel; this.rate = 1 / ((slur ? 0.03 : 0.012 + (1 - e.vel) * 0.02) * this.sr); this.gainT = (0.22 + 0.78 * e.vel) * clamp(1.12 - (e.m - 62) * 0.011, 0.7, 1.25); this.off = e.end; this.age = 0; this.vibA = e.vib ?? 0; this.on = true; this.quiet = 0;
  }
  render(L, R, S, t0, n) {
    if (this.quiet > this.sr * 0.4 && !(this.q.length && this.q[0].t < t0 + n)) return;
    const { dl, eq, sr, W, A, M } = this; this.ns.fill(W, n); A.set(W); this.nz.run(A, n); const vibInc = TAU * 5.1 / sr; let next = this.q.length ? this.q[0].t : Infinity;
    for (let i = 0; i < n; i++) {
      const t = t0 + i; while (t >= next) { this.start(this.q.shift()); next = this.q.length ? this.q[0].t : Infinity; }
      if (this.on && t >= this.off) { this.target = 0; this.rate = 1 / (0.022 * sr); this.on = false; }
      this.age++; this.quiet = this.on ? 0 : this.quiet + 1;
      this.breath += (this.target - this.breath) * this.rate; this.gain += (this.gainT - this.gain) * 0.0025; this.chiff *= 0.9992;
      this.vibT += (this.vibA * clamp((this.age / sr - 0.22) * 4) - this.vibT) * 0.0005; this.vib += vibInc; if (this.vib > TAU) this.vib -= TAU; const v = Math.sin(this.vib) * this.vibT;
      const white = W[i], air = A[i]; this.drift += (white * 0.02 - this.drift) * 0.0004;
      const p = this.breath * (1 + white * 0.022 + v * 0.05 + this.drift), bend = 1 + v * 0.0022 + this.scoop * 0.0595 * Math.exp(-this.age / sr / 0.035);
      let d = this.D1 * bend, k = Math.floor(d), f = d - k, x = this.dl[(this.w - k) & 2047] * (1 - f) + dl[(this.w - k - 1) & 2047] * f;
      if (this.x < 1) { d = this.D0; k = Math.floor(d); f = d - k; x = x * this.x + (1 - this.x) * (dl[(this.w - k) & 2047] * (1 - f) + dl[(this.w - k - 1) & 2047] * f); this.x += this.xr; } // a finger lifts: the old length fades into the new
      this.y += (x - this.y) * this.lpA; const back = -0.95 * this.y, dp = back - p, reed = clamp(0.5 - 0.6 * dp, -1, 1); this.w = (this.w + 1) & 2047; dl[this.w] = p + dp * reed + 1e-20;
      let o = this.y * 0.55 + (x - this.y) * 2.4; o += o * o * 0.28 - 0.02; this.tone += (o - this.tone) * (0.25 + 0.6 * this.gain); o = this.tone; // softer playing is darker
      o += air * this.breath * (0.018 + this.chiff * 0.07); this.gate += (1 - this.gate) * this.gk; this.res *= this.rk; M[i] = this.last = o * this.gain * 0.3 * this.gate + this.res; // the tongue stops the old note in a millisecond or two, without a click
    } for (const f of eq) f.run(M, n); for (let i = 0; i < n; i++) { const o = M[i]; L[i] += o * this.gl; R[i] += o * this.gr; S[i] += o * 0.5; }
  }
}

// PIZZICATO BASS. A plucked string in two planes that ring at slightly different rates, into a wooden box. The starting shape is the force a finger-pulled string puts on the bridge.
class Bow { constructor() { this.b = new Float32Array(2048); this.w = 0; this.y = 0; } }
export class Bass {
  constructor(sr, seed = 2, pan = -0.2) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.v = [0, 1].map(() => ({ s: [new Bow(), new Bow()], live: 0, damp: 1, dampT: 1, off: 0, L: [100, 100], a: 0.8, g: [0.99, 0.99], vel: 0 })); this.turn = 0; [this.gl, this.gr] = pans(pan); this.sour = 0;
    this.body = [[74, 5, 0.5], [103, 7, 0.75], [168, 6, 0.7], [226, 9, 0.45], [345, 8, 0.4], [520, 7, 0.32], [810, 5, 0.25]].map(([f, q, g]) => [new Biquad('bp', f, q, sr), g]); this.hp = new Biquad('hp', 38, 0.7, sr); this.top = new Biquad('lp', 3400, 0.6, sr); this.th = new Biquad('lp', 420, 0.7, sr); this.tk = 0; this.idle = 1e9; this.nz = new Noise(seed); [this.M, this.K, this.Y, this.Z] = [0, 0, 0, 0].map(() => new Float32Array(256));
  }
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }); }
  hush() { this.q.length = 0; for (const v of this.v) v.off = 0; }
  cut(t) { trim(this.q, t); for (const v of this.v) v.off = Math.min(v.off, t); }
  start(e) {
    const sr = this.sr; for (const v of this.v) v.off = Math.min(v.off, e.t); this.turn ^= 1; const v = this.v[this.turn], f = hz(e.m + (gauss(this.r) * (3 + this.sour * 10)) / 100);
    const T1 = 2.5 * (82 / f) ** 0.3, T1k = 0.3 + 0.2 * e.vel, want = 10 ** (-3 / (T1k * f)) / 10 ** (-3 / (T1 * f)), w = TAU * 1000 / sr; let lo = 0, hi = 0.985;
    for (let i = 0; i < 24; i++) { const a = (lo + hi) / 2, h = (1 - a) / Math.sqrt(1 - 2 * a * Math.cos(w) + a * a); if (h > want) lo = a; else hi = a; }
    v.a = 1 - lo; const wf = TAU * f / sr, mag = (1 - lo) / Math.sqrt(1 - 2 * lo * Math.cos(wf) + lo * lo), ph = Math.atan2(lo * Math.sin(wf), 1 - lo * Math.cos(wf)) / wf;
    v.live = 1; v.damp = 1; v.dampT = 1; v.off = e.end; v.vel = e.vel; const pos = 0.17 + this.r() * 0.06, soft = Math.round(sr * (0.0011 + (1 - e.vel) * 0.0013));
    v.s.forEach((s, k) => {
      const det = k ? 1.0009 : 1, L = sr / (f * det) - ph; v.L[k] = L; const N = Math.ceil(L) + 2, sh = new Float32Array(N), duty = Math.round(N * pos); for (let i = 0; i < N; i++) sh[i] = i < duty ? 1 - pos : -pos;
      for (let pass = 0; pass < 2; pass++) { let acc = 0; const c = sh.slice(); for (let i = -soft; i < N; i++) { acc += c[(i + N) % N]; if (i >= 0) { sh[i] = acc / soft; } acc -= i >= 0 ? c[(i - soft + N) % N] : 0; } }
      let mean = 0; for (const x of sh) mean += x / N; s.b.fill(0); for (let i = 0; i < N; i++) s.b[(s.w - i) & 2047] = (sh[i] - mean) * (k ? 0.45 : 0.8) * (0.25 + 0.75 * e.vel); s.y = 0;
    });
    v.g = [10 ** (-3 / (T1 * f)) / mag, 10 ** (-3 / (T1 * 0.45 * f)) / mag].map((g) => Math.min(g, 0.9995)); this.tk = 0.5 * e.vel + (e.slap ? 0.9 : 0); this.idle = 0;
  }
  render(L, R, S, t0, n) {
    if (this.idle > this.sr * 0.5 && !(this.q.length && this.q[0].t < t0 + n)) return; let next = this.q.length ? this.q[0].t : Infinity; const relK = Math.exp(-1 / (0.028 * this.sr));
    this.nz.fill(this.K, n); let any = false; for (let i = 0; i < n; i++) {
      const t = t0 + i; while (t >= next) { this.start(this.q.shift()); next = this.q.length ? this.q[0].t : Infinity; } let o = 0;
      for (let q = 0; q < 2; q++) { const v = this.v[q]; if (!v.live) continue; any = true; if (t >= v.off) v.damp *= relK; if (v.damp < 1e-4) { v.live = 0; continue; }
        for (let k = 0; k < 2; k++) { const s = v.s[k], l = v.L[k], j = Math.floor(l), f = l - j, x = s.b[(s.w - j + 1) & 2047] * (1 - f) + s.b[(s.w - j) & 2047] * f; s.y += (x - s.y) * v.a; s.w = (s.w + 1) & 2047; s.b[s.w] = s.y * v.g[k] + 1e-20; o += x * v.damp; } }
      this.M[i] = o; this.tk *= 0.9965; this.K[i] *= this.tk;
    } const { M, K, Y, Z } = this; this.th.run(K, n); for (let i = 0; i < n; i++) M[i] += K[i] * 1.1; this.top.run(M, n); for (let i = 0; i < n; i++) Y[i] = M[i] * 0.55; for (const [f, g] of this.body) { Z.set(M); f.run(Z, n); for (let i = 0; i < n; i++) Y[i] += Z[i] * g; } this.hp.run(Y, n);
    for (let i = 0; i < n; i++) { const y = Y[i] * 0.5; L[i] += y * this.gl; R[i] += y * this.gr; S[i] += y * 0.2; } this.idle = any ? 0 : this.idle + n;
  }
}

// ACCORDION. Pairs of steel reeds tuned a hair apart, one bellows feeding them all. Harder bellows: louder, brighter, a little flat. Buttons clack, air leaks.
const TN = 1024; let TABLES = null;
function tables() {
  if (TABLES) return TABLES; const r = rng(31), jag = Array.from({ length: 70 }, () => 0.72 + r() * 0.56); TABLES = [];
  for (let z = 0; z < 14; z++) { const f = hz(40 + z * 4 + 2); TABLES.push([1.5, 0.6].map((tilt) => { const o = new Float32Array(TN + 1); for (let k = 1; k <= 64 && k * f < 8200; k++) { const a = jag[k] * k ** -tilt / (1 + (k * f / 4600) ** 2), p = 0.6 * k * k; for (let i = 0; i <= TN; i++) o[i] += a * Math.sin(TAU * k * i / TN + p); } let e = 0; for (const x of o) e += x * x; e = Math.sqrt(e / TN); for (let i = 0; i <= TN; i++) o[i] /= e; return o; })); } return TABLES;
}
export class Accordion {
  constructor(sr, seed = 3, pan = -0.42) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.tab = tables(); this.leak = 0; this.sour = 0; this.bel = 0; this.bt = 0; this.air = 0; [this.gl, this.gr] = pans(pan); this.sag = 0;
    this.box = [new Biquad('hp', 170, 0.7, sr), new Biquad('pk', 540, 1.2, sr, 3), new Biquad('pk', 1700, 1.6, sr, 2.5), new Biquad('pk', 2900, 1.4, sr, -4), new Biquad('lp', 6500, 0.7, sr)]; this.an = new Biquad('bp', 1500, 0.5, sr); this.ck = new Float32Array(Math.round(sr * 0.05)); const m = [[640, 0.5, 0.006], [1480, 0.35, 0.004], [2650, 0.2, 0.003]]; strike(this.ck, 0, sr, m, 1, this.r); this.clicks = []; this.mono = new Float32Array(256); this.W = new Float32Array(256); this.nz = new Noise(seed); this.tail = 0;
  }
  // reg: 'chop' short stab, 'lead' singing with tremolo reeds, 'pad' slow and soft
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, reg: 'chop', ...o }); }
  hush(t) { this.q.length = 0; for (const v of this.on) v.end = Math.min(v.end, t); }
  cut(t) { trim(this.q, t); for (const v of this.on) v.end = Math.min(v.end, t); }
  start(e) {
    const f = hz(e.m), z = clamp(Math.round((e.m - 42) / 4), 0, 13), beat = e.reg === 'lead' ? 2.6 : e.reg === 'pad' ? 1.3 : 1.7, set = e.reg === 'lead' ? [[1, 0, 0.62], [1, 1, 0.5], [0.5, 0, 0.16]] : [[1, 0, 0.62], [1, 1, 0.45]];
    e.reeds = set.map(([k, up, g]) => ({ ph: this.r() * TN, inc: (f * k + up * beat * (1 + this.sour * 1.6)) * 2 ** ((gauss(this.r) * (1.6 + this.sour * 8)) / 1200) * TN / this.sr, g, z: k < 1 ? Math.max(0, z - 3) : z })); e.env = 0; e.wob = this.r() * TAU;
    e.at = e.reg === 'pad' ? 0.16 : e.reg === 'lead' ? 0.028 : 0.014; e.rel = e.reg === 'pad' ? 0.14 : 0.03; e.lev = (0.2 + 0.8 * e.vel) * clamp(1.1 - (e.m - 60) * 0.012, 0.7, 1.25); this.on.push(e); if (e.reg !== 'pad') this.clicks.push({ p: -Math.floor(this.r() * 60), g: 0.05 + e.vel * 0.06 });
  }
  render(L, R, S, t0, n) {
    while (this.q.length && this.q[0].t < t0 + n) this.start(this.q.shift()); if (!this.on.length && !this.clicks.length && this.tail > this.sr * 0.3) return;
    const M = this.mono.fill(0, 0, n), sr = this.sr; this.bt += n / sr; let sum = 0;
    const press = 1 + 0.06 * Math.sin(this.bt * 1.9) + 0.04 * Math.sin(this.bt * 5.3 + 1), flutter = this.leak * 0.16 * Math.sin(this.bt * 27) * Math.sin(this.bt * 3.1);
    for (const e of this.on) {
      const s = Math.max(0, e.t - t0), age = (t0 - e.t) / sr, goal = t0 + s >= e.end ? 0 : e.lev * press * (1 + flutter) * (e.reg === 'chop' ? 0.75 + 0.45 * Math.exp(-Math.max(0, age) * 14) : e.swell ? 0.65 + 0.5 * clamp((t0 - e.t) / (e.end - e.t)) : 1);
      const k = 1 - Math.exp(-n / sr / (goal ? e.at * 0.6 : e.rel)), e0 = e.env, e1 = e0 + (goal - e0) * k, de = (e1 - e0) / n, br = clamp(e1 * 1.05), slow = 1 - (e1 * 0.0012) - this.sag * 0.12; e.env = e1; sum += e1;
      for (const d of e.reeds) { const [a, b] = this.tab[d.z], inc = d.inc * slow; let ph = d.ph, g = e0; for (let i = s; i < n; i++) { const j = ph | 0, f = ph - j; const x = a[j] + (a[j + 1] - a[j]) * f, y = b[j] + (b[j + 1] - b[j]) * f; M[i] += (x + (y - x) * br) * g * d.g; g += de; ph += inc; if (ph >= TN) ph -= TN; } d.ph = ph; }
    }
    this.on = this.on.filter((e) => t0 + n < e.end || e.env > 0.0004); this.tail = this.on.length || this.clicks.length ? 0 : this.tail + n;
    for (const c of this.clicks) for (let i = 0; i < n; i++, c.p++) if (c.p >= 0 && c.p < this.ck.length) M[i] += this.ck[c.p] * c.g; this.clicks = this.clicks.filter((c) => c.p < this.ck.length);
    const an = Math.min(1, sum) * (0.012 + this.leak * 0.05) + this.air; const b = this.box;
    const W = this.an.run(this.nz.fill(this.W, n), n); for (let i = 0; i < n; i++) M[i] = M[i] * 0.2 + W[i] * an; for (const f of b) f.run(M, n); for (let i = 0; i < n; i++) { const o = M[i] * 0.62; L[i] += o * this.gl; R[i] += o * this.gr; S[i] += o * 0.42; }
  }
}

// BRUSHED DRUM. Wire fans landing on a calf head, circles stirred on it, the rim, a soft beater on a low drum tuned like a kettledrum, and a shoe on the boards.
export class Drum {
  constructor(sr, seed = 4) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.sw = []; this.hits = {}; this.nz = new Noise(seed); this.A = new Float32Array(256); this.B = new Float32Array(256); this.n1 = new Biquad('hp', 1500, 0.6, sr); this.n2 = new Biquad('lp', 5200, 0.6, sr); this.n3 = new Biquad('bp', 900, 0.8, sr); [this.gl, this.gr] = pans(0.42);
    this.low = Array.from({ length: 12 }, (_, i) => [0, 1].map(() => this.make('low', 440 * 2 ** ((38 + i - 69) / 12)))); // one for each semitone from D2, so the beater can agree with the bass
    for (const [k, c] of [['tap', 6], ['slap', 4], ['rim', 4], ['foot', 3], ['key', 3], ['coin', 3]]) this.hits[k] = Array.from({ length: c }, () => this.make(k));
  }
  make(k, f0) {
    const { sr, r } = this, o = new Float32Array(Math.round(sr * (k === 'low' ? 0.7 : 0.28))), head = (f, a, d) => [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.5].map((x, i) => [f * x * (1 + (r() - 0.5) * 0.02), a / (1 + i * 0.7), d / (1 + i * 0.35)]);
    if (k === 'tap' || k === 'slap') { const w = k === 'tap' ? 26 : 44, sp = (k === 'tap' ? 0.0035 : 0.006) * sr; const z = new Float32Array(o.length); for (let j = 0; j < w; j++) { const at = Math.max(0, Math.round(sp * 2 + gauss(r) * sp)), g = 0.3 + r() * 0.7; for (let i = 0; i < sr * 0.005 && at + i < z.length; i++) z[at + i] += (r() * 2 - 1) * g * Math.exp(-i / (sr * 0.0009)); }
      for (let i = 0; i < z.length; i++) z[i] += (r() * 2 - 1) * 0.5 * Math.exp(-i / (sr * (k === 'tap' ? 0.022 : 0.05))) * Math.min(1, i / (sr * 0.004)); run(z, new Biquad('hp', 900, 0.6, sr), new Biquad('lp', 6800, 0.6, sr)); strike(o, Math.round(sp), sr, head(196, 0.42, 0.045), k === 'tap' ? 0.8 : 1.5, r); for (let i = 0; i < o.length; i++) o[i] = o[i] * 0.5 + z[i] * 0.5; }
    else if (k === 'rim') { strike(o, 2, sr, [[410, 0.5, 0.012], [1120, 1, 0.011], [1730, 0.8, 0.008], [2790, 0.45, 0.005], [4100, 0.2, 0.003]].map(([f, a, d]) => [f * (1 + (r() - 0.5) * 0.03), a, d]), 1, r); }
    else if (k === 'low') { strike(o, 4, sr, [1, 1.5, 1.98, 2.44, 2.9].map((x, i) => [f0 * x, 1 / (1 + i * 0.8), 0.16 / (1 + i * 0.4)]), 1, r); for (let i = 0; i < sr * 0.03; i++) o[i] += (r() * 2 - 1) * 0.1 * Math.exp(-i / (sr * 0.006)); run(o, new Biquad('lp', 900, 0.6, sr)); }
    else if (k === 'key') strike(o, 2, sr, [[760, 0.7, 0.009], [1530, 0.6, 0.006], [2380, 0.25, 0.004]].map(([f, a, d]) => [f * (1 + (r() - 0.5) * 0.04), a, d]), 1, r); // a clarinet pad closing on nothing
    else if (k === 'coin') { strike(o, 2, sr, [[2350, 0.5, 0.05], [3550, 0.35, 0.035], [5400, 0.15, 0.02], [700, 0.5, 0.01]].map(([f, a, d]) => [f * (1 + (r() - 0.5) * 0.06), a, d]), 1, r); }
    else { strike(o, 3, sr, [[87, 1, 0.032], [131, 0.7, 0.026], [233, 0.5, 0.02], [395, 0.3, 0.015], [720, 0.12, 0.008]].map(([f, a, d]) => [f * (1 + (r() - 0.5) * 0.05), a, d]), 1, r); run(o, new Biquad('lp', 900, 0.6, sr)); } // a leather sole, not a stick
    const soft = Math.round(sr * ({ foot: 0.004, rim: 0.0008, key: 0.0008, coin: 0.0006 }[k] ?? 0)); for (let i = 0; i < soft; i++) o[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / soft); // wood and leather give a little, so an exposed hit starts without a click
    return tailFade(peakTo(o, { tap: 0.5, slap: 0.7, rim: 0.42, low: 0.95, foot: 0.8, key: 0.4, coin: 0.4 }[k]), Math.round(sr * 0.03));
  }
  hit(t, kind, vel, m = 41) { insert(this.q, { t: Math.round(t), kind, vel, m }); } // m: the bass note, for 'low'
  swirl(t, dur, vel, dir = 1) { this.sw.push({ t: Math.round(t), dur: Math.round(dur), vel, dir }); }
  cut(t) { trim(this.q, t); this.sw = this.sw.filter((s) => s.t < t); }
  hush(t) { this.q.length = 0; this.sw = []; for (const h of this.on) if (h.t > t) h.p = 1e9; }
  render(L, R, S, t0, n) {
    while (this.q.length && this.q[0].t < t0 + n) { const e = this.q.shift(), set = e.kind === 'low' ? this.low[((e.m - 38) % 12 + 12) % 12] : this.hits[e.kind]; e.b = set[Math.floor(this.r() * set.length)]; e.p = Math.min(0, t0 - e.t); this.on.push(e); }
    for (const e of this.on) { const g = e.vel; for (let i = Math.max(0, e.t - t0); i < n && e.p < e.b.length; i++, e.p++) { const x = (e.p < 0 ? 0 : e.b[e.p]) * g; L[i] += x * this.gl; R[i] += x * this.gr; S[i] += x * 0.38; } } this.on = this.on.filter((e) => e.p < e.b.length);
    if (this.sw.length) { this.nz.fill(this.A, n); this.B.set(this.A); this.n1.run(this.A, n); this.n2.run(this.A, n); this.n3.run(this.B, n); for (let i = 0; i < n; i++) { const t = t0 + i; let a = 0, p = 0; for (const s of this.sw) { const u = (t - s.t) / s.dur; if (u > 0 && u < 1) { const e = Math.sin(Math.PI * u ** 0.75) ** 1.4 * s.vel; a += e; p += s.dir * e * Math.cos(Math.PI * u); } } const x = (this.A[i] + this.B[i] * 0.5) * a * 0.16, q = 0.28 + (a ? p / a : 0) * 0.3; L[i] += x * (1 - q); R[i] += x * (1 + q); S[i] += x * 0.25; } this.sw = this.sw.filter((s) => t0 + n < s.t + s.dur); }
  }
}
