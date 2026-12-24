// The four players. Each has add-note calls stamped with an absolute sample time, and render(L, R, S, t0, n): stereo out, S is the send to the room.
// Spectral modelling: a note is a set of sines. Each has its own level path, set by pitch, by how hard the player works and by its own small wandering.
import { Biquad, TAU, clamp, gauss, hz, rng, run, Noise, peakTo, tailFade, strike, sines, Drift, hash, lin, Seat } from './dsp.js';
const insert = (q, e) => { let i = q.length; while (i && q[i - 1].t > e.t) i--; q.splice(i, 0, e); };
const trim = (q, t) => { while (q.length && q.at(-1).t >= t) q.pop(); for (const e of q) if (e.end > t) e.end = t; }; // the score changes at t: forget what was planned after it
const log2 = Math.log2, dBof = (v) => 20 * Math.log10(v), bump = (f, f0, w, g) => g * Math.exp(-((log2(f / f0) / w) ** 2)), arr = (n) => new Float64Array(n);
const grow = (e) => -10 * Math.log10(1 + 10 ** (-e / 10)); // an oscillation that grows by so many dB a second until it is full: straight up in dB, then a soft shoulder
const STEP = 64; // samples between new levels

// CLARINET. Below the break (concert A4) the even partials are weak, above it nearly normal; over about 1.5 kHz the tone holes stop holding the sound in and everything falls away.
// One number, how strongly the reed swings, moves every partial, and the high ones much further than the low. So attacks start dark and brighten, soft notes are mellow, and releases lose their top first.
export class Clarinet {
  constructor(sr, seed = 1, pan = 0.22) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.v = []; this.seat = new Seat(sr, 5.7, 4.1, 1.2, pan, 0.5); this.sour = 0; this.idle = 1e9; this.air = new Drift(3, this.r); this.pit = new Drift(2, this.r); this.nz = new Noise(seed); this.vib = 0; this.lastEnd = -1e9; this.sniff = null; this.taps = []; this.na = 0;
    [this.M, this.W, this.B] = [0, 0, 0].map(() => new Float32Array(256)); this.n1 = new Biquad('bp', 2600, 0.45, sr); this.n2 = new Biquad('bp', 800, 0.5, sr); this.n3 = new Biquad('hp', 130, 0.7, sr); this.n4 = new Biquad('lp', 4600, 0.6, sr); this.lastM = 0; this.same = 0;
    this.pads = Array.from({ length: 6 }, () => { const o = new Float32Array(Math.round(sr * 0.05)), r = this.r; strike(o, 6, sr, [[620, 0.6, 0.007], [1180, 0.5, 0.005], [1900, 0.35, 0.004], [3100, 0.2, 0.0025]].map(([f, a, d]) => [f * (0.85 + r() * 0.3), a * (0.6 + r() * 0.8), d]), 1, r); return peakTo(o, 1); });
  }
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }); }
  hush() { this.q.length = 0; for (const v of this.v) v.off = 0; }
  cut(t) { trim(this.q, t); for (const v of this.v) v.off = Math.min(v.off, t); }
  start(e) {
    const { sr, r } = this, old = this.v.find((v) => !v.let), slur = !!(e.slur && old), f = hz(e.m), K = Math.min(36, Math.floor(Math.min(10500, sr * 0.45) / f)), clarion = clamp((e.m - 67.5) / 2), long = (e.end - e.t) / sr;
    if (old) { old.let = 1; old.rate = slur ? 1000 + 400 * r() : 900; old.wait = slur ? 0.003 + 0.004 * r() : 0; } this.same = e.m === this.lastM ? this.same + 1 : 0;
    const v = { f, K, off: e.end, let: 0, fall: 0, age: 0, vel: e.vel, long, vibA: e.vib ?? 0, ph: arr(K), w: arr(K), a: arr(K), b: arr(K), s: arr(K), c: arr(K), jd: arr(K), j: new Drift(K, r) };
    // the played pitch: this fingering's own error, today's error, and a start that finds its place
    v.cents = hash(e.m, 3) * 4 + gauss(r) * (2.2 + this.sour * 9) - this.sour * 6 + (e.cents ?? 0); v.slide = e.scoop ? e.scoop * 100 : slur ? clamp(old.m - e.m, -2, 2) * (6 + 5 * r()) : -9 + gauss(r) * 7; v.st = e.scoop ? 0.045 : slur ? 0.011 : 0.022 + r() * 0.012; v.m = e.m; this.lastM = e.m;
    // the start: tongued notes grow at 900 to 1500 dB a second, harder tonguing faster; a finger only moves the swing from one tube length to the next
    const cross = slur && (old.m < 68.5) !== (e.m < 68.5); v.e0 = slur ? (cross ? -15 : -7) - 3 * r() : -30 - r() * 8; v.rate0 = (slur ? 1400 : 850 + 650 * e.vel) * (0.85 + 0.3 * r()) * clamp((f / 440) ** 0.25, 0.75, 1.3); v.acc = slur ? 0.02 : (0.05 + 0.12 * e.vel) * (0.5 + r()); v.chiff = slur ? 0.012 : (0.05 + 0.1 * e.vel) * (0.6 + 0.8 * r());
    v.swell = long > 0.42 ? 0.05 + 0.1 * r() : 0; v.lean = 0.25 + 0.5 * r(); v.sag = long > 0.25 ? 0.05 + 0.08 * r() : 0;  if (this.same) v.vel *= 0.93 + 0.1 * r();
    const mouth = gauss(r) * 0.6; for (let k = 0; k < K; k++) {
      const h = k + 1, x = h * f; let s = -1.6 * log2(h) - 10 * Math.log10(1 + (x / 1500) ** 5.8) + 10 * Math.log10(1 + (f / 1500) ** 5.8);
      if (h % 2 === 0) s -= (h === 2 ? 25 : 19 / (1 + (x / 1700) ** 2)) * (1 - clarion) + (h === 2 ? 14 : 4) * clarion * clamp((90 - e.m) / 16, 0.3, 1);
      if (h === 3) s -= 3 * clarion;
      if (k) s += (hash(e.m, h) + hash(e.m, h, 9)) * 2.6 + gauss(r) * 0.9 + mouth * bump(x, 2300, 0.7, 1.5) + bump(x, 3000, 0.45, 3); // each fingering has its own colour, and no two notes come out quite alike
      v.s[k] = s; v.c[k] = 1 + 0.62 * log2(h); v.ph[k] = r() * TAU; v.jd[k] = k ? 0.4 + 0.14 * Math.min(h, 9) : 0.25;
    }
    let P = 0, Q = 0; for (let k = 0; k < Math.min(K, 9); k++) { const x = lin(2 * (v.s[k] - 2.3 * (v.c[k] - 1))); P += x; Q += x * lin(2 * this.seat.level(f * (k + 1))); } v.base = 2.2 + (e.m - 62) * 0.02 - 6 * Math.log10(P) - clamp(8 * Math.log10(Q / P), -4, 3); // a player hears a note stick out, or the room swallow it, and evens it out
    this.v.push(v); this.taps.push({ b: this.pads[Math.floor(r() * 6)], p: -Math.floor(r() * 0.004 * sr), g: (slur ? 0.004 : 0.003) * (0.4 + r()) }); this.sniff = null;
  }
  render(L, R, S, t0, n) {
    const { sr, M, W, B, q } = this, on = q.length && q[0].t < t0 + n; if (this.idle > 9000 && !on && !(q.length && q[0].t < t0 + n + 0.4 * sr)) return; this.idle = this.v.length || on || this.sniff || this.taps.length ? 0 : this.idle + n;
    M.fill(0, 0, n); this.nz.fill(W, n); let p = 0;
    if (!this.sniff && !this.v.length && q.length && q[0].t - t0 < 0.36 * sr && q[0].t - t0 > 0.2 * sr && t0 - this.lastEnd > 0.25 * sr && this.lastEnd > 0) this.sniff = { a: t0, z: q[0].t - 0.07 * sr, g: 0.007 + 0.006 * this.r() }; // a breath before the phrase
    while (p < n) {
      while (q.length && q[0].t <= t0 + p) this.start(q.shift()); let e = Math.min(n, p + STEP); if (q.length && q[0].t < t0 + e) e = Math.max(p + 1, q[0].t - t0);
      const dt = (e - p) / sr, air = this.air.step(1.6, dt), pit = this.pit.step(4.5, dt); this.vib += TAU * (4.9 + air[2] * 0.35) * dt; const sv = Math.sin(this.vib); let na = 0;
      for (const v of this.v) {
        if (!v.let && t0 + p >= v.off) { v.let = 1; v.rate = v.long < 0.2 ? 560 : 330 + 120 * this.r(); this.lastEnd = t0 + p; }
        v.age += dt; if (v.let) { if (v.wait > 0) v.wait -= dt; else v.fall += v.rate * dt; } const u = clamp(v.age / v.long), vd = v.vibA * clamp((v.age - 0.28) * 2.6) * (1 + 0.25 * air[0]), g = grow(v.e0 + v.rate0 * v.age) - v.fall;
        const loud = clamp(v.vel * (1 + v.acc * Math.exp(-v.age / 0.06) + v.swell * Math.sin(Math.PI * u ** (0.5 / v.lean)) - v.sag * u) + 0.022 * air[0] + 0.009 * pit[0] + vd * 0.055 * sv, 0.02, 1.15), D = -dBof(0.2 + 0.8 * loud) - g;
        const cents = v.cents + v.slide * Math.exp(-v.age / v.st) + 2.1 * air[1] + 0.9 * pit[1] + vd * 6.5 * sv - 5 * (loud - 0.6), w1 = TAU * v.f * 2 ** (cents / 1200) / sr, y = v.j.step(3.2, dt);
        for (let k = 0; k < v.K; k++) { v.w[k] = w1 * (k + 1); const d = v.base + v.s[k] - Math.min(D * v.c[k], D + 46) + y[k] * v.jd[k]; v.b[k] = d < -80 ? 0 : lin(d); }
        sines(M, p, e, v.ph, v.w, v.a, v.b, v.K); const open = lin(Math.max(-60, g)); na += (0.005 + 0.008 * loud) * open + (v.let ? 0 : v.chiff * Math.exp(-v.age / 0.011)) * 0.5; v.done = v.let && D > 68;
      }
      this.v = this.v.filter((v) => !v.done); if (this.sniff) { const z = this.sniff, u = (t0 + e - z.a) / (z.z - z.a); if (u >= 1) this.sniff = null; else na += z.g * Math.sin(Math.PI * clamp(u) ** 1.7); }
      let g = this.na; const d = (na - g) / (e - p); for (let i = p; i < e; i++) { g += d; W[i] *= g; } this.na = na; p = e;
    }
    B.set(W); this.n1.run(W, n); this.n4.run(W, n); this.n2.run(B, n); for (let i = 0; i < n; i++) { const x = M[i]; M[i] = x + (W[i] * 1.4 + B[i] * 0.8) * (1 + clamp(x, -0.8, 1.5)); } // the reed lets air through in puffs, so the hiss beats with the note
    for (const c of this.taps) for (let i = 0; i < n; i++, c.p++) if (c.p >= 0 && c.p < c.b.length) M[i] += c.b[c.p] * c.g; if (this.taps.length) this.taps = this.taps.filter((c) => c.p < c.b.length);
    this.n3.run(M, n); for (let i = 0; i < n; i++) M[i] *= CLAR; this.seat.put(M, L, R, S, n);
  }
}
const CLAR = 0.134, BASS = 0.09, ACC = 0.092, DRUM = 0.61; // set from measured loudness

// PIZZICATO BASS. A plucked string: every partial has its own strength (where and how the finger pulls, what the body likes) and its own fading time, the high ones short.
// The string swings two ways at slightly different rates, so a note fades fast, then slowly. It starts a little sharp, with a knock from the box and a finger leaving the string.
const wood = (f) => bump(f, 63, 0.3, 5) + bump(f, 104, 0.32, 6) + bump(f, 176, 0.3, 4) + bump(f, 255, 0.28, 3) + bump(f, 410, 0.4, 3) + bump(f, 700, 0.35, 2) - 10 * Math.log10(1 + (52 / f) ** 4) - 10 * Math.log10(1 + (f / 1250) ** 2.4);
export class Bass {
  constructor(sr, seed = 2, pan = -0.2) { this.sr = sr; this.r = rng(seed); this.q = []; this.v = []; this.seat = new Seat(sr, 3.7, 2.6, 0.9, pan, 0.2); this.sour = 0; this.idle = 1e9; this.M = new Float32Array(256); this.hits = []; this.hp = new Biquad('hp', 36, 0.7, sr); }
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }); }
  hush() { this.q.length = 0; for (const v of this.v) v.off = 0; }
  cut(t) { trim(this.q, t); for (const v of this.v) v.off = Math.min(v.off, t); }
  start(e) {
    const { sr, r } = this, f = hz(e.m), N = Math.min(26, Math.floor(3600 / f)), two = Math.min(10, N), K = N + two, B = 1.3e-4; for (const v of this.v) { v.off = Math.min(v.off, e.t); v.quick = 1; }
    const v = { f, K, N, off: e.end, age: 0, vel: e.vel, ph: arr(K), w: arr(K), a: arr(K), b: arr(K), l: arr(K), k: arr(K), on: arr(K), x: arr(K), damp: 0 };
    v.cents = hash(e.m, 5) * 4 + gauss(r) * (3 + this.sour * 10); v.up = (5 + 13 * e.vel ** 2) * (0.7 + 0.6 * r()); // a stopped string on a bare fingerboard is never quite in tune
    const at = 0.2 + r() * 0.09, soft = (760 + 1700 * e.vel ** 1.5 + (e.slap ? 700 : 0)) * (0.8 + 0.4 * r()), turn = 0.55 + 0.3 * r();
    for (let i = 0; i < K; i++) {
      const slow = i >= N, h = slow ? i - N + 1 : i + 1, x = h * f * Math.sqrt(1 + B * h * h), body = wood(x), T = (1 / (0.2 + x / 640 + (x / 1500) ** 2)) * (1 + 0.3 * hash(e.m, h, 4)) * (1 - 0.012 * clamp(body, 0, 12)) * (0.9 + 0.2 * r());
      v.l[i] = lin(dBof(Math.max(0.15, Math.abs(Math.sin(Math.PI * h * at))) / Math.sin(Math.PI * at) / h ** 0.8) + body - 4.3 * (x / soft) ** 1.25 + (hash(e.m, h, 7) + gauss(r) * 0.5) * 2.4 + (1.2 + 4 * Math.min(h, 6) / 6) * -dBof(0.25 + 0.75 * e.vel) * -0.5) * (0.5 + 0.5 * e.vel) * (slow ? 0.34 * (1 - turn) * 2 : 1);
      v.k[i] = 6.908 / (slow ? T * 2.1 : T); v.w[i] = x * (slow ? 1 + (0.18 + 0.2 * r()) / x : 1); v.ph[i] = (slow ? 1 : 0) + Math.PI * (h % 2) + 0.4 * (r() - 0.5); v.on[i] = 1 / (0.0022 + 0.0035 / Math.sqrt(h) + 0.0012 * (1 - e.vel));
    }
    this.v.push(v); const o = new Float32Array(Math.round(sr * 0.22)), z = 3 + Math.round(r() * 20); strike(o, z, sr, [[61, 0.5, 0.05], [104, 0.8, 0.045], [178, 0.7, 0.03], [262, 0.5, 0.022], [415, 0.35, 0.014], [690, 0.18, 0.009]].map(([q, a, d]) => [q * (0.98 + 0.04 * r()), a * 0.12, d]), e.vel, r); // the box
    const len = Math.round(sr * 0.05), t1 = (e.slap ? 0.006 : 0.0045) * sr, y = new Float32Array(len); for (let i = 0; i < len; i++) y[i] = (r() * 2 - 1) * Math.min(1, i / 40) * Math.exp(-i / t1); run(y, new Biquad('lp', 900 + 1700 * e.vel + (e.slap ? 1500 : 0), 0.7, sr), new Biquad('hp', 180, 0.6, sr)); for (let i = 0; i < len; i++) o[z + i] += y[i] * (0.09 + 0.16 * e.vel + (e.slap ? 0.3 : 0)); // the finger
    if (e.slap) strike(o, z + Math.round(sr * 0.004), sr, [[540, 0.16, 0.01], [1250, 0.12, 0.006], [2300, 0.07, 0.004]], e.vel, r); this.hits.push({ b: tailFade(o, 400), p: 0 });
  }
  render(L, R, S, t0, n) {
    const { sr, M, q } = this, on = q.length && q[0].t < t0 + n; if (this.idle > 9000 && !on) return; this.idle = this.v.length || on || this.hits.length ? 0 : this.idle + n; M.fill(0, 0, n); let p = 0;
    while (p < n) {
      while (q.length && q[0].t <= t0 + p) { this.start(q.shift()); this.hits.at(-1).p = -p; } let e = Math.min(n, p + STEP); if (q.length && q[0].t < t0 + e) e = Math.max(p + 1, q[0].t - t0); const dt = (e - p) / sr;
      for (const v of this.v) {
        v.age += dt; if (t0 + p >= v.off) v.damp += dt; const tune = TAU / sr * 2 ** ((v.cents + v.up * Math.exp(-v.age / 0.09)) / 1200); let top = 0;
        for (let i = 0; i < v.K; i++) { const h = i >= v.N ? i - v.N + 1 : i + 1; v.x[i] = v.w[i] * tune; const b = v.l[i] * (1 - Math.exp(-v.age * v.on[i])) * Math.exp(-v.age * v.k[i] - v.damp * (v.quick ? 90 : 26 + 9 * h)); v.b[i] = b < 1e-4 ? 0 : b; if (b > top) top = b; }
        sines(M, p, e, v.ph, v.x, v.a, v.b, v.K); v.done = v.age > 0.05 && top < 1e-3;
      } this.v = this.v.filter((v) => !v.done); p = e;
    }
    for (const c of this.hits) for (let i = 0; i < n; i++, c.p++) if (c.p >= 0 && c.p < c.b.length) M[i] += c.b[c.p]; if (this.hits.length) this.hits = this.hits.filter((c) => c.p < c.b.length);
    this.hp.run(M, n); for (let i = 0; i < n; i++) M[i] *= BASS; this.seat.put(M, L, R, S, n);
  }
}

// ACCORDION. Pairs of steel reeds tuned a hair apart, one bellows feeding them all. Every reed is an object: its own colour and its own tuning error, the same each time its button is pressed.
// Harder bellows: louder, brighter, a little flat. A reed starts from rest, so its deep partials come first. Buttons clack, the pallet lets out a puff, the bellows turn.
const box = (f) => bump(f, 480, 0.5, 2.5) + bump(f, 1150, 0.35, -2.5) + bump(f, 1900, 0.4, 2) + bump(f, 3100, 0.35, -2) + bump(f, 4200, 0.3, 2) - 10 * Math.log10(1 + (230 / f) ** 3);
export class Accordion {
  constructor(sr, seed = 3, pan = -0.42) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.seat = new Seat(sr, 2.6, 4, 1, pan, 0.42); this.leak = 0; this.sour = 0; this.air = 0; this.sag = 0; this.bel = new Drift(2, this.r); this.bt = 0; this.turn = 0; this.whoosh = 0; this.limit = 4 * sr; this.idle = 1e9; this.M = new Float32Array(256); this.W = new Float32Array(256); this.nz = new Noise(seed); this.an = new Biquad('bp', 1700, 0.45, sr); this.na = 0; this.clicks = []; const r = this.r;
    this.cks = Array.from({ length: 6 }, () => { const o = new Float32Array(Math.round(sr * 0.06)), b = 0.85 + r() * 0.3; strike(o, 8, sr, [[310, 0.4, 0.011], [660, 0.5, 0.007], [1430, 0.35, 0.0045], [2700, 0.18, 0.003]].map(([f, a, d]) => [f * b * (0.96 + 0.08 * r()), a, d]), 1, r); return o; });
  }
  // reg: 'chop' short stab, 'lead' singing with tremolo reeds, 'pad' slow and soft
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, reg: 'chop', ...o }); }
  hush(t) { this.q.length = 0; for (const v of this.on) v.end = Math.min(v.end, t); }
  cut(t) { trim(this.q, t); for (const v of this.on) v.end = Math.min(v.end, t); }
  start(e) {
    const { sr, r } = this, f = hz(e.m), beat = (e.reg === 'lead' ? 2.6 : e.reg === 'pad' ? 1.3 : 1.7) * (f / 400) ** 0.35, set = e.reg === 'lead' ? [[1, 0, 0], [1, 1, -4], [0.5, 0, -12]] : [[1, 0, 0], [1, 1, -5.5]];
    if (e.t - this.turn > this.limit) { this.turn = e.t; this.limit = (3.2 + 3 * r()) * sr; this.whoosh = 1; } // the arm changes direction between two notes
    e.reeds = set.map(([oct, up, g], i) => {
      const x = f * oct, K = Math.min(oct < 1 ? 20 : 26, Math.floor(8800 / x)), d = { K, oct, late: i ? 0.002 + 0.007 * r() : 0, f: (x + up * beat * (1 + this.sour * 1.6)) * 2 ** ((hash(e.m, i, 21) * 2.2 + gauss(r) * (0.5 + this.sour * 8)) / 1200), ph: arr(K), w: arr(K), a: arr(K), b: arr(K), s: arr(K), c: arr(K), jd: arr(K), j: new Drift(K, r) };
      for (let k = 0; k < K; k++) { const h = k + 1, z = h * x; d.s[k] = g - 3.6 * log2(h) - 10 * Math.log10(1 + (z / 2900) ** 5) + box(z) + (k ? (hash(e.m, h, 30 + i) + hash(e.m, h, 40 + i)) * 3.6 : 0); d.c[k] = 1 + 0.26 * log2(h); d.ph[k] = r() * TAU; d.jd[k] = 0.18 + 0.05 * Math.min(h, 10); } return d;
    });
    e.lev = -dBof(clamp((0.2 + 0.8 * e.vel) * clamp(1.1 - (e.m - 60) * 0.012, 0.7, 1.25), 0.02, 1.2)); e.fall = 0; e.age = 0; e.rate = (e.reg === 'pad' ? 210 : e.reg === 'lead' ? 760 : 1000) * (0.8 + 0.4 * r()) * clamp((f / 350) ** 0.35, 0.7, 1.35); e.e0 = e.reg === 'pad' ? -24 : -22 - 8 * r(); e.rel = (e.reg === 'pad' ? 95 : 300) * (0.8 + 0.4 * r()) * clamp((f / 350) ** 0.3, 0.75, 1.3); e.puff = e.reg === 'pad' ? 0.004 : 0.016 + 0.02 * e.vel; e.p0 = 0.9 + 0.2 * r();
    this.on.push(e); if (e.reg !== 'pad') this.clicks.push({ b: this.cks[Math.floor(r() * 6)], p: -Math.floor(r() * 0.004 * sr), g: (0.05 + e.vel * 0.07) * (0.6 + 0.8 * r()) });
  }
  render(L, R, S, t0, n) {
    const { sr, M, W, q } = this, on = q.length && q[0].t < t0 + n; if (this.idle > 9000 && !on && !this.air) return; this.idle = this.on.length || on || this.clicks.length ? 0 : this.idle + n; M.fill(0, 0, n); this.nz.fill(W, n); let p = 0;
    while (p < n) {
      while (q.length && q[0].t <= t0 + p) this.start(q.shift()); let e = n; if (q.length && q[0].t < t0 + e) e = Math.max(p + 1, q[0].t - t0); const dt = (e - p) / sr, bel = this.bel.step(1.1, dt); this.bt += dt; this.whoosh *= Math.exp(-dt / 0.07);
      const press = 1 + 0.045 * bel[0] - 0.3 * this.whoosh - 0.012 * this.on.length, flutter = this.leak * 0.16 * Math.sin(this.bt * 27) * Math.sin(this.bt * 3.1); let sum = 0, puff = 0;
      for (const v of this.on) {
        v.age += dt; if (t0 + p >= v.end) { if (!v.let) { v.let = 1; if (v.reg !== 'pad') this.clicks.push({ b: this.cks[Math.floor(this.r() * 6)], p: 0, g: 0.025 + 0.03 * this.r() }); } v.fall += v.rel * dt; }
        const u = clamp((t0 + p - v.t) / (v.end - v.t)), shape = v.reg === 'chop' ? 0.76 + 0.42 * Math.exp(-v.age / 0.075) : v.swell ? 0.62 + 0.5 * u : v.reg === 'lead' ? 0.97 + 0.14 * Math.exp(-v.age / 0.1) + 0.07 * Math.sin(Math.PI * u) : 1;
        const P = Math.max(0.05, press * v.p0 * (1 + flutter) * shape), slow = (1 - this.sag * 0.12) * TAU / sr; let top = 0; puff += v.puff * Math.exp(-v.age / 0.016);
        for (const d of v.reeds) {
          const g = grow(v.e0 + v.rate * Math.max(0, v.age - d.late)) - v.fall, D = v.lev - dBof(P) - g, y = d.j.step(2.2, dt), w1 = d.f * slow * 2 ** ((-7 * (lin(-Math.max(0, D)) - 0.4) * clamp(400 / d.f, 0.4, 1.6) - 10 * Math.exp(-v.age / 0.02) + 0.6 * bel[1] + 0.9 * y[0]) / 1200);
          for (let k = 0; k < d.K; k++) { const x = d.s[k] - D * d.c[k] + y[k] * d.jd[k]; d.w[k] = w1 * (k + 1); d.b[k] = x < -76 ? 0 : lin(x); if (d.b[k] > top) top = d.b[k]; } sines(M, p, e, d.ph, d.w, d.a, d.b, d.K); sum += d.b[0] * 0.5;
        } v.done = v.let && (top < 1.5e-3 || v.fall > 70);
      }
      this.on = this.on.filter((v) => !v.done); const na = Math.min(1, sum) * (0.011 + this.leak * 0.05) + this.air + puff + 0.03 * this.whoosh, d = (na - this.na) / (e - p); let g = this.na; for (let i = p; i < e; i++) { g += d; W[i] *= g; } this.na = na; p = e;
    }
    this.an.run(W, n); for (let i = 0; i < n; i++) M[i] += W[i] * (1.6 + 0.8 * clamp(M[i], -1, 1));
    for (const c of this.clicks) for (let i = 0; i < n; i++, c.p++) if (c.p >= 0 && c.p < c.b.length) M[i] += c.b[c.p] * c.g; if (this.clicks.length) this.clicks = this.clicks.filter((c) => c.p < c.b.length);
    for (let i = 0; i < n; i++) M[i] *= ACC; this.seat.put(M, L, R, S, n);
  }
}

// BRUSHED DRUM. Every hit is made as it is played, so no two are the same, and a harder hit is brighter, not only louder. Wire fans landing on a calf head, circles stirred on it, the rim, a soft beater on a low drum tuned like a kettledrum, and a shoe on the boards.
const TOP = { tap: 0.5, slap: 0.7, rim: 0.42, low: 0.95, foot: 0.8, key: 0.4, coin: 0.4 }, SOFT = { foot: 0.004, rim: 0.0006, key: 0.0008, coin: 0.0006 };
export class Drum {
  constructor(sr, seed = 4) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.sw = []; this.nz = new Noise(seed); this.A = new Float32Array(256); this.B = new Float32Array(256); this.M = new Float32Array(256); this.W = new Float32Array(256); this.n1 = new Biquad('hp', 2100, 0.6, sr); this.n2 = new Biquad('lp', 6800, 0.6, sr); this.n3 = new Biquad('bp', 950, 0.6, sr); this.seat = new Seat(sr, 6.6, 2.7, 0.9, 0.42, 0.38); this.idle = 1e9; this.grit = new Drift(2, this.r);
  }
  make(k, vel, f0) {
    const { sr, r } = this, sec = { low: 0.6, tap: 0.24, slap: 0.3, foot: 0.2, coin: 0.3 }[k] ?? 0.1, o = new Float32Array(Math.round(sr * sec)), hard = clamp(vel), off = 0.94 + 0.12 * r(), any = (x) => 1 + (r() - 0.5) * x;
    if (k === 'tap' || k === 'slap') { // a fan of wires arrives over several milliseconds, drags, and wakes the head and the snares under it
      const slap = k === 'slap', w = (slap ? 40 : 20) + Math.round(r() * 10), sp = (slap ? 0.0045 : 0.0042) * (1.25 - 0.45 * hard) * sr, z = new Float32Array(o.length), at0 = Math.round(sp * 1.6), nz = this.nz.fill(new Float32Array(o.length), o.length);
      for (let j = 0; j < w; j++) { const at = Math.max(0, Math.round(at0 + gauss(r) * sp)), g = (0.25 + r() ** 2) * 0.9, d = sr * (0.0004 + 0.0008 * r()), m = Math.min(z.length - at, Math.round(d * 6)); for (let i = 0; i < m; i++) z[at + i] += nz[(at * 7 + i) % nz.length] * g * Math.exp(-i / d); }
      const d1 = sr * (slap ? 0.045 : 0.02 + 0.012 * r()), d2 = sr * (0.075 + 0.03 * r()), s2 = (slap ? 0.16 : 0.09) * (0.4 + hard); for (let i = 0; i < z.length; i++) z[i] += nz[i] * (0.42 * Math.exp(-i / d1) + s2 * Math.exp(-i / d2)) * Math.min(1, i / at0);
      run(z, new Biquad('hp', 420, 0.6, sr), new Biquad('pk', 1350 * any(0.3), 1, sr, 3), new Biquad('lp', 3600 + 5200 * hard, 0.6, sr)); strike(o, at0, sr, [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.5].map((x, i) => [188 * off * x * any(0.02), (0.42 * any(0.7)) / (1 + i * (1 - 0.45 * hard)), 0.05 / (1 + i * 0.35)]), slap ? 1.3 : 0.75, r); for (let i = 0; i < o.length; i++) o[i] = o[i] * 0.5 + z[i] * 0.62;
    } else if (k === 'rim') { strike(o, 2, sr, [[398, 0.5, 0.012], [1105, 1, 0.012], [1710, 0.75, 0.008], [2790, 0.5 * (0.4 + hard), 0.005], [4150, 0.3 * hard, 0.003]].map(([f, a, d]) => [f * off * any(0.02), a * any(0.5), d * any(0.3)]), 1, r); }
    else if (k === 'low') { let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; ph += TAU * f0 * (1 + 0.05 * hard * Math.exp(-t / 0.03)) / sr; o[i] = Math.sin(ph) * Math.exp(-t / 0.15) * Math.min(1, t / 0.004); } strike(o, 4, sr, [1.5, 1.98, 2.44, 2.9, 3.6].map((x, i) => [f0 * x * any(0.02), (0.5 * any(0.6)) / (1 + i * (1.2 - 0.5 * hard)), 0.1 / (1 + i * 0.4)]), 1, r); for (let i = 0; i < sr * 0.03; i++) o[i] += (r() * 2 - 1) * 0.12 * Math.min(1, i / 60) * Math.exp(-i / (sr * 0.005)); run(o, new Biquad('lp', 500 + 900 * hard, 0.6, sr)); }
    else if (k === 'key') strike(o, 2, sr, [[760, 0.7, 0.009], [1530, 0.6, 0.006], [2380, 0.25, 0.004]].map(([f, a, d]) => [f * off * any(0.03), a * any(0.4), d]), 1, r); // a clarinet pad closing on nothing
    else if (k === 'coin') strike(o, 2, sr, [[2350, 0.5, 0.05], [3550, 0.35, 0.035], [5400, 0.15, 0.02], [700, 0.5, 0.01]].map(([f, a, d]) => [f * off * any(0.02), a * any(0.6), d * any(0.4)]), 1, r);
    else { strike(o, 3, sr, [[87, 1, 0.032], [131, 0.7, 0.026], [233, 0.5, 0.02], [395, 0.3, 0.015], [720, 0.12, 0.008]].map(([f, a, d]) => [f * off * any(0.03), a * any(0.4), d]), 1, r); run(o, new Biquad('lp', 900, 0.6, sr)); } // a leather sole, not a stick
    const soft = Math.round(sr * (SOFT[k] ?? 0)); for (let i = 0; i < soft; i++) o[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / soft); // wood and leather give a little, so an exposed hit starts without a click
    return tailFade(peakTo(o, TOP[k]), Math.round(sr * 0.03));
  }
  hit(t, kind, vel, m = 41) { insert(this.q, { t: Math.round(t), kind, vel, m }); } // m: the bass note, for 'low', so the beater agrees with the bass
  swirl(t, dur, vel, dir = 1) { this.sw.push({ t: Math.round(t), dur: Math.round(dur), vel, dir }); }
  cut(t) { trim(this.q, t); this.sw = this.sw.filter((s) => s.t < t); }
  hush(t) { this.q.length = 0; this.sw = []; for (const h of this.on) if (h.t > t) h.p = 1e9; }
  render(L, R, S, t0, n) {
    while (this.q.length && this.q[0].t < t0 + n) { const e = this.q.shift(); e.b = this.make(e.kind, e.vel, 440 * 2 ** ((38 + ((e.m - 38) % 12 + 12) % 12 - 69) / 12)); e.p = 0; this.on.push(e); }
    const busy = this.on.length || this.sw.some((s) => s.t < t0 + n); if (!busy && this.idle > 9000) return; this.idle = busy ? 0 : this.idle + n; const { M, sr } = this; M.fill(0, 0, n);
    for (const e of this.on) for (let i = Math.max(0, e.t - t0); i < n && e.p < e.b.length; i++, e.p++) M[i] += e.b[e.p] * e.vel; if (this.on.length) this.on = this.on.filter((e) => e.p < e.b.length);
    if (this.sw.length) { // the brush stirred on the head: faster is louder and brighter, and the wires catch as they go
      const { A, B, W } = this; this.nz.fill(A, n); B.set(A); this.n1.run(A, n); this.n2.run(A, n); this.n3.run(B, n); const old = this.gr ?? 1, y = this.grit.step(24, n / sr), to = this.gr = clamp(1 + 0.3 * y[0] + 0.12 * y[1], 0.3, 1.9);
      for (let i = 0; i < n; i++) { const t = t0 + i; let a = 0, p = 0; for (const s of this.sw) { const u = (t - s.t) / s.dur; if (u > 0 && u < 1) { const e = Math.sin(Math.PI * u ** 0.75) ** 1.4 * s.vel; a += e; p += s.dir * e * Math.cos(Math.PI * u); } } const x = (A[i] * (0.55 + 0.75 * a) + B[i] * 0.7) * a * (old + (to - old) * i / n) * 0.16, q = (a ? p / a : 0) * 0.25; W[i] = x * q; M[i] += x; }
      for (let i = 0; i < n; i++) { L[i] -= W[i] * DRUM; R[i] += W[i] * DRUM; } this.sw = this.sw.filter((s) => t0 + n < s.t + s.dur);
    } for (let i = 0; i < n; i++) M[i] *= DRUM; this.seat.put(M, L, R, S, n);
  }
}
