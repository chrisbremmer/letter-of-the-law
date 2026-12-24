// The four players. Each has add-note calls stamped with an absolute sample time, and render(L, R, S, t0, n): stereo out, S is what the room hears.
import { Biquad, TAU, clamp, gauss, hz, rng, run, Noise, peakTo, tailFade, strike } from './dsp.js';
const insert = (q, e) => { let i = q.length; while (i && q[i - 1].t > e.t) i--; q.splice(i, 0, e); };
const trim = (q, t) => { while (q.length && q.at(-1).t >= t) q.pop(); for (const e of q) if (e.end > t) e.end = t; }; // the score changes at t: forget what was planned after it
const pans = (p) => [Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2, Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2];

// CLARINET. A bore is a set of resonances, so it is modelled as those: twelve air modes, driven by the flow through a reed that bends shut as the pressure across it rises.
// Everything heard follows from that: hollow low notes, fuller even harmonics over the break, a tone that opens as the player blows harder, and an attack in which each harmonic grows at its own pace.
const NM = 12, STEP = 32;
const K = { cut0: 1500, cut1: 3500, cut2: 5000, q: 27, qr0: 0.75, qr1: 0.4, qrh: 0.1, fr: 2300, str: 0.012, z0: 0.3, z1: 0.08, zr1: 0.1, zr2: 0.16, g0: 0.42, g1: 0.28, gr1: 0.05, gr2: 0.07, over: 0.14, nz: 0.06, hiss: 0.005, tilt: 1.2, roll: 2, out: 0.68, dir: 2.5, air: 0.006 };
const TUNE = {49:[-19.9,-9.3,25],50:[-20.7,-9.1,17],51:[-20.8,-8.3,27],52:[-13.9,-7.9,22],53:[-20.7,-7.8,18],54:[-22.3,-7.9,38],55:[-23.5,-7,26],56:[-21.6,-7.4,31],57:[-21.7,-7.5,23],58:[-20.7,-6.9,31],59:[-28.2,-6.1,36],60:[-32.1,-5.9,37],61:[-27.7,-4.7,24],62:[-35.5,-4.3,27],63:[-29.5,-4.7,34],64:[-29.3,-3,33],65:[-38.5,-3.6,18],66:[-31.6,-4.6,39],67:[-47.8,-3,49],68:[-44.1,-2,34],69:[-33.7,0.2,31],70:[-32.9,0.4,35],71:[-29.1,0.9,21],72:[-32.4,0.9,29],73:[-35,0.6,29],74:[-31,0,29],75:[-38,1.1,29],76:[-39.5,1.9,38],77:[-38.5,2.6,27],78:[-43.3,2.8,26],79:[-40.2,3.6,43],80:[-43.9,2.7,41],81:[-49.1,2.6,30],82:[-49.5,3.4,35],83:[-36.8,5.2,34],84:[-38.9,4.3,26],85:[-43.9,3.7,47],86:[-42.5,6.5,40],87:[-50.8,6.1,40],88:[-48.9,5.8,40]}; // for each note: how many cents, and how many dB, the bare model strays. Measured from the model itself
// The air column for a note: frequencies, damping, coupling and how strongly each resonance reaches the room.
// Below the break the tube sounds its first resonance. Above it the register key spoils that one and the tube sounds its second (a twelfth up); at the top, its third.
function bore(m, sr) {
  const f = hz(m), reg = m < 69 ? 0 : m < 83 ? 1 : 2, F = f / (2 * reg + 1), cut = K['cut' + reg], r = rng(m * 7919), w = new Float64Array(NM), a = new Float64Array(NM), c = new Float64Array(NM), g = new Float64Array(NM);
  for (let n = 0; n < NM; n++) {
    const odd = 2 * n + 1, x = odd * F / cut, spoilt = n < reg; // open holes stretch the upper resonances a little, and no two fingerings alike
    const fn = odd * F * (n === reg ? 1 : 1 + (n > reg ? K.str * Math.min(1, x) * Math.min(1.5, x) + (r() - 0.5) * 0.02 : 0.09)) ;
    w[n] = TAU * fn; a[n] = K.q * Math.sqrt(fn / 233) * (1 + 1.6 * x ** 3 / (1 + 0.35 * x ** 3)) * (spoilt ? 9 : 1);
    c[n] = 4 * F * 2 * (spoilt ? 0.22 : 1) / (1 + (x / 2.2) ** 4) / sr; // twice the half-coupling, per sample
    g[n] = ((n - reg) & 1 ? -1 : 1) * (fn / 1500) ** K.tilt / (1 + (fn / cut) ** 2) ** (K.roll / 2) * 10 ** ((r() - 0.5) * 3 / 20);
  }
  return { f, w, a, c, g, m, reg };
}
class Bank { constructor() { this.x = new Float64Array(NM); this.y = new Float64Array(NM); this.cr = new Float64Array(NM); this.ci = new Float64Array(NM); this.c = new Float64Array(NM); this.g = new Float64Array(NM); this.gt = new Float64Array(NM); this.gd = new Float64Array(NM); } }
export class Clarinet {
  constructor(sr, seed = 1, pan = 0.22) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.bores = {}; this.A = new Bank(); this.x = 1; this.dx = 0; this.from = this.to = null; this.k = 0; this.flow = this.lipNow = this.fl = this.li = 1; this.ready = 0; this.tk = 0; this.dg = this.dgT = 1;
    this.reed = 0; this.reedV = 0; this.wr = TAU * K.fr / sr; this.dr = 0.2; this.lip = 0; this.lipT = 0; this.lipK = 0; this.gam = 0; this.gamT = 0; this.gamK = 0.001; this.tongue = 0; this.tongueT = 0; this.tongueK = 0.01; this.touch = 0; this.damp = Math.exp(-1 / (0.001 * sr)); this.off = 0; this.on = false; this.age = 0; this.end = 0;
    this.vib = 0; this.vibA = 0; this.vibD = 0; this.vibR = 5; this.scoop = 0; this.cents = 0; this.push = 0; this.pop = 0; this.w1 = this.w2 = this.w3 = 0; this.h1 = this.h2 = 0; this.kh = 0.4; this.quiet = 1e9; this.gl = pans(pan)[0]; this.gr = pans(pan)[1]; this.sour = 0; this.last = 0; this.ns = new Noise(seed); this.W = new Float32Array(256); this.H = new Float32Array(256); this.M = new Float32Array(256);
    this.walk = new Float64Array(NM); this.wand = new Float64Array(NM); this.rest = 0; this.hp = new Biquad('hp', 120, 0.7, sr); this.hb = new Biquad('bp', 2800, 0.5, sr); this.eq = [new Biquad('pk', 1100, 0.8, sr, 0)]; this.level = 1; this.scale = 1;
  }
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }); }
  hush() { this.q.length = 0; this.off = 0; }
  cut(t) { trim(this.q, t); this.off = Math.min(this.off, t); }
  load(b, bank, cents) { const d = 2 ** (cents / 1200), sr = this.sr; for (let n = 0; n < NM; n++) { const e = Math.exp(-b.a[n] / sr), w = b.w[n] * d / sr; bank.cr[n] = e * Math.cos(w); bank.ci[n] = e * Math.sin(w); bank.c[n] = b.c[n]; bank.gt[n] = b.g[n]; } }
  start(e) {
    const r = this.r, sr = this.sr, slur = !!e.slur && this.on, b = this.bores[e.m] ??= bore(e.m, sr);
    if (!slur || this.to?.reg !== b.reg) this.dgT = 0.15; this.cents = gauss(r) * (2.5 + this.sour * 9) - this.sour * 6 + (e.cents ?? 0) - (TUNE[e.m]?.[0] ?? 0) - (TUNE[e.m]?.[2] ?? 0) * (e.vel - 0.6);
    this.k = 0; this.from = this.to ?? b; this.to = b; this.scoop = e.scoop ?? 0;
    if (this.from !== b) { // fingers: the air column stretches or shrinks to its new length while it goes on sounding. Over the break, the resonance in use stays in use and only its place in the row changes
      const shift = b.reg - this.from.reg, { x, y } = this.A; if (shift) {
        const p = this.from, z = { w: b.w.slice(), a: b.a.slice(), c: b.c.slice(), g: b.g.slice(), m: p.m, reg: b.reg }, ox = x.slice(), oy = y.slice(), ow = this.walk.slice(), oz = this.wand.slice(), og = this.A.g.slice(); for (let n = 0; n < NM; n++) this.rest += this.A.g[n] * x[n];
        for (let n = 0; n < NM; n++) { const j = n - shift, ok = j >= 0 && j < NM; x[n] = ok ? ox[j] : 0; y[n] = ok ? oy[j] : 0; this.walk[n] = ok ? ow[j] : 0; this.wand[n] = ok ? oz[j] : 0; this.A.g[n] = ok ? og[j] : 0; if (ok) this.rest -= og[j] * ox[j]; if (ok) for (const k of ['w', 'a', 'c', 'g']) z[k][n] = p[k][j]; } this.from = z;
      }
      this.x = 0; this.dx = 1 / (sr * (slur ? (e.m > this.from.m ? 0.009 : 0.014) * (0.8 + r() * 0.5) + (shift ? 0.004 : 0) : 0.006)); this.pop = slur ? 0.012 * (0.4 + r()) : 0;
    }
    const hi = e.m < 69 ? 0 : e.m < 83 ? 1 : 2; this.push = slur ? 0 : K.over * (1.2 - 0.9 * e.vel); this.gamT = K.g0 + K.g1 * e.vel + (hi ? K['gr' + hi] : 0) + gauss(r) * 0.008; this.lipT = (K.z0 + K.z1 * e.vel + (hi ? K['zr' + hi] : 0) + (hi === 1 ? Math.max(0, 74 - e.m) * 0.02 : 0)) * (1 + gauss(r) * 0.05); this.scale = (0.5 + 0.5 * e.vel) * clamp(1.1 - (e.m - 65) * 0.006, 0.8, 1.15) * 10 ** (-0.8 * (TUNE[e.m]?.[1] ?? 0) / 20);
    this.gamK = 1 / (sr * (slur ? 0.03 : 0.006)); if (!slur) { this.touch = this.tongue > 0.02 ? Math.round(sr * (0.0025 + r() * 0.002)) : 0; this.tongueT = 1; if (this.touch) this.tk = 0; this.tongueK = 1 / (sr * (0.0013 + 0.003 * (1 - e.vel) + r() * 0.0012)); this.ready = this.gamT * (0.86 + 0.1 * e.vel); if (!this.touch) this.gam = Math.max(this.gam, this.ready); } // the breath is already there behind the tongue
    if (!slur && this.quiet > sr * 0.03) this.lip = this.lipT; // the lips are set before the breath comes
    this.dr = this.wr * 2 * (K.qr0 - K.qr1 * e.vel + (hi ? K.qrh : 0)); this.off = e.end; this.age = 0; this.vibA = e.vib ?? 0; this.vibR = 4.9 + r() * 0.7; this.on = true; this.quiet = 0;
  }
  // Slow things, once every 32 samples: breath and lip that are never quite still, vibrato, fingers
  control() {
    const r = this.r, sr = this.sr, dt = STEP / sr, s = this.age / sr; this.w1 += ((r() - 0.5) - this.w1) * 0.02; this.w2 += ((r() - 0.5) - this.w2) * 0.004; this.w3 += ((r() - 0.5) - this.w3) * 0.05;
    this.vibD += (this.vibA * clamp((s - 0.24) * 3.2) * (1 + this.w2 * 12) - this.vibD) * 0.02; this.vib += TAU * dt * this.vibR * (1 + this.w2 * 3 + this.w1 * 0.8); const v = Math.sin(this.vib) * this.vibD;
    this.push *= 0.955; this.flow = 1 + this.push / Math.max(0.3, this.gamT) + this.w1 * 0.16 + this.w3 * 0.05 + v * 0.03; this.lipNow = 1 + v * 0.05 + this.w2 * 2.2;
    const cents = this.cents + v * 9 + this.w2 * 150 + this.w1 * 30 + this.scoop * 100 * Math.exp(-s / 0.04);
    for (let n = 0; n < NM; n++) { this.walk[n] += (r() - 0.5) * 0.056 - this.walk[n] * 0.012; this.wand[n] += (this.walk[n] - this.wand[n]) * 0.2; }
    if (this.x < 1) this.x = Math.min(1, this.x + this.dx * STEP);
    const x = this.x * this.x * (3 - 2 * this.x), A = this.A; this.kh = 1 - Math.exp(-this.from.w[NM - 1] * (this.to.w[NM - 1] / this.from.w[NM - 1]) ** x / sr); this.load(this.to, A, cents);
    if (x < 1 && this.from !== this.to) { const d = 2 ** (cents / 1200) / sr, p = this.from, q = this.to; for (let n = 0; n < NM; n++) { const e = Math.exp(-(p.a[n] + (q.a[n] - p.a[n]) * x) / sr), w = p.w[n] * (q.w[n] / p.w[n]) ** x * d; A.cr[n] = e * Math.cos(w); A.ci[n] = e * Math.sin(w); A.c[n] = p.c[n] + (q.c[n] - p.c[n]) * x; A.gt[n] = p.g[n] + (q.g[n] - p.g[n]) * x; } }
    for (let n = 0; n < NM; n++) A.gd[n] = (A.gt[n] * (1 + this.wand[n]) - A.g[n]) / STEP;
  }
  render(L, R, S, t0, n) {
    if (this.quiet > this.sr * 0.5 && !(this.q.length && this.q[0].t < t0 + n)) return;
    const { W, H, M, sr } = this; this.ns.fill(W, n); H.set(W); this.hb.run(H, n); let next = this.q.length ? this.q[0].t : Infinity; const kr = this.wr * this.wr;
    for (let i = 0; i < n; i++) {
      const t = t0 + i; while (t >= next) { this.start(this.q.shift()); next = this.q.length ? this.q[0].t : Infinity; }
      if (this.on && t >= this.off) { this.on = false; const soon = next - t < 0.07 * sr; this.tongueT = soon || this.age < 0.2 * sr ? 0 : 1; this.tongueK = 1 / (0.004 * sr); this.gamT = 0; this.gamK = 1 / (sr * (soon ? 0.2 : 0.024)); }
      if (this.to && this.k-- <= 0) { this.k = STEP - 1; this.control(); }
      this.age++; this.quiet = this.on ? 0 : this.quiet + 1; this.gam += (this.gamT - this.gam) * this.gamK; this.lip += (this.lipT - this.lip) * 0.0015; this.fl += (this.flow - this.fl) * 0.012; this.li += (this.lipNow - this.li) * 0.012; if (this.touch > 0) { this.touch--; this.tongue *= this.damp; if (this.gam < this.ready) this.gam += (this.ready - this.gam) * 0.012; } else { this.tk += (this.tongueK - this.tk) * 0.02; this.tongue += (this.tongueT - this.tongue) * this.tk; } this.pop *= 0.985;
      const { x, y, cr, ci, c, g, gd } = this.A; let V = 0, D = 0;
      for (let k = 0; k < NM; k++) { const a = x[k], b = y[k], u = cr[k] * a - ci[k] * b; y[k] = ci[k] * a + cr[k] * b; x[k] = u; V += u; D += c[k]; }
      // the reed: a springy tongue of cane with its own resonance, pushed shut by the pressure across it
      const dr = this.dr, gam = this.gam * this.fl, h = 1 + this.reed, open = 0.5 * (h + Math.sqrt(h * h + 0.0016)), z = this.lip * this.li * this.tongue * open, dp = gam - V, q = D * z, u0 = 0.5 * (Math.sqrt(q * q + 4 * Math.abs(dp) + 1e-9) * z - q * z), u1 = dp < 0 ? -u0 : u0, u = u1 * (1 + W[i] * K.nz) + this.pop * 0.02, p = V + D * u;
      this.reedV += kr * (p - gam - this.reed) - dr * this.reedV; this.reed += this.reedV;
      let o = 0; for (let k = 0; k < NM; k++) { x[k] += c[k] * u; g[k] += gd[k]; o += g[k] * x[k]; }
      const un = u1 * (1 + W[i] * K.air); this.h1 += (un - this.h1) * this.kh; this.h2 += (un - this.h1 - this.h2) * this.kh; this.dgT += (1 - this.dgT) * 0.002; this.dg += (this.dgT - this.dg) * 0.015; o += this.h2 * K.dir * this.dg + this.rest; this.rest *= 0.97; // above the last resonance the tube no longer holds the sound in, and the flow goes straight out
      this.level += (this.scale - this.level) * 0.002; M[i] = (o + H[i] * K.hiss * Math.abs(u)) * this.level;
    }
    this.hp.run(M, n); for (const f of this.eq) f.run(M, n); for (let i = 0; i < n; i++) { const o = M[i] * K.out; L[i] += o * this.gl; R[i] += o * this.gr; S[i] += o * 0.48; }
  }
}

// PIZZICATO BASS. A plucked string in two planes that ring at different rates, into a wooden box. A hard pluck stretches the string, so it starts sharp and settles; harder still and it slaps the fingerboard.
const KB = { soft0: 0.0003, soft1: 0.0009, t1: 1.9, tk0: 0.55, tk1: 0.5, board: 0.62, tens: 0.011, body: 1, dry: 0.5 };
class Str { constructor() { this.b = new Float32Array(2048); this.w = 0; this.y = 0; } }
export class Bass {
  constructor(sr, seed = 2, pan = -0.2) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.v = [0, 1].map(() => ({ s: [new Str(), new Str()], live: 0, damp: 1, off: 0, L: [100, 100], a: 0.8, g: [0.99, 0.99], bend: 0, board: 9 })); this.turn = 0; [this.gl, this.gr] = pans(pan); this.sour = 0;
    this.body = [[62, 9, 0.5], [104, 11, 0.8], [148, 10, 0.45], [203, 12, 0.6], [262, 12, 0.45], [348, 10, 0.4], [455, 9, 0.42], [610, 6, 0.4], [870, 3, 0.7], [1450, 2, 0.75]].map(([f, q, g], i) => [new Biquad('bp', f, q, sr), g * (i & 1 ? -1 : 1)]);
    this.hp = new Biquad('hp', 52, 0.8, sr); this.top = new Biquad('lp', 4200, 0.6, sr); this.th = new Biquad('bp', 240, 0.6, sr); this.sk = new Biquad('bp', 1500, 0.8, sr); this.tk = 0; this.rub = 0; this.idle = 1e9; this.nz = new Noise(seed); [this.M, this.K, this.Y, this.Z, this.N] = [0, 0, 0, 0, 0].map(() => new Float32Array(256));
  }
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }); }
  hush() { this.q.length = 0; for (const v of this.v) v.off = 0; }
  cut(t) { trim(this.q, t); for (const v of this.v) v.off = Math.min(v.off, t); }
  start(e) {
    const sr = this.sr, r = this.r; for (const v of this.v) v.off = Math.min(v.off, e.t); this.turn ^= 1; const v = this.v[this.turn], f = hz(e.m + (gauss(r) * (3 + this.sour * 10)) / 100);
    const T1 = KB.t1 * (82 / f) ** 0.35 * (0.9 + r() * 0.2), T1k = KB.tk0 + KB.tk1 * e.vel, want = 10 ** (-3 / (T1k * f)) / 10 ** (-3 / (T1 * f)), w = TAU * 1000 / sr; let lo = 0, hi = 0.985;
    for (let i = 0; i < 24; i++) { const a = (lo + hi) / 2, h = (1 - a) / Math.sqrt(1 - 2 * a * Math.cos(w) + a * a); if (h > want) lo = a; else hi = a; }
    v.a = 1 - lo; const wf = TAU * f / sr, mag = (1 - lo) / Math.sqrt(1 - 2 * lo * Math.cos(wf) + lo * lo), ph = Math.atan2(lo * Math.sin(wf), 1 - lo * Math.cos(wf)) / wf;
    v.live = 1; v.damp = 1; v.off = e.end; v.bend = KB.tens * e.vel * e.vel * (e.slap ? 1.4 : 1); v.board = e.slap ? KB.board * 0.6 : KB.board; const pos = 0.14 + r() * 0.08, soft = Math.max(2, Math.round(sr * (KB.soft0 + (1 - e.vel) * KB.soft1) * (0.85 + r() * 0.3))), plane = 0.35 + r() * 0.25;
    v.s.forEach((s, k) => {
      const det = k ? 1.0007 + r() * 0.0008 : 1, L = sr / (f * det) - ph; v.L[k] = L; const N = Math.ceil(L) + 2, sh = new Float32Array(N), duty = Math.round(N * pos); for (let i = 0; i < N; i++) sh[i] = i < duty ? 1 - pos : -pos;
      for (let pass = 0; pass < 2; pass++) { let acc = 0; const c = sh.slice(); for (let i = -soft; i < N; i++) { acc += c[(i + N) % N]; if (i >= 0) sh[i] = acc / soft; acc -= i >= 0 ? c[(i - soft + N) % N] : 0; } }
      let mean = 0; for (const x of sh) mean += x / N; s.b.fill(0); for (let i = 0; i < N; i++) s.b[(s.w - i) & 2047] = (sh[i] - mean) * (k ? plane : 0.85) * (0.25 + 0.75 * e.vel); s.y = 0;
    });
    v.g = [10 ** (-3 / (T1 * f)) / mag, 10 ** (-3 / (T1 * 0.4 * f)) / mag].map((g) => Math.min(g, 0.9996)); this.tk = (0.35 + 0.5 * r()) * e.vel + (e.slap ? 0.8 : 0); this.idle = 0;
  }
  render(L, R, S, t0, n) {
    if (this.idle > this.sr * 0.5 && !(this.q.length && this.q[0].t < t0 + n + this.sr * 0.03)) return; let next = this.q.length ? this.q[0].t : Infinity; const { M, K, Y, Z, N, sr } = this, relK = Math.exp(-1 / (0.045 * sr)), bk = Math.exp(-1 / (0.16 * sr)), rk = 1 / (0.008 * sr);
    this.nz.fill(K, n); N.set(K); let any = false; for (let i = 0; i < n; i++) {
      const t = t0 + i; while (t >= next) { this.start(this.q.shift()); next = this.q.length ? this.q[0].t : Infinity; } let o = 0;
      for (let q = 0; q < 2; q++) { const v = this.v[q]; if (!v.live) continue; any = true; if (t >= v.off) { v.damp *= relK; if (v.damp < 1e-4) { v.live = 0; continue; } } v.bend *= bk; const lim = v.board;
        for (let k = 0; k < 2; k++) { const s = v.s[k], l = v.L[k] * (1 - v.bend), j = Math.floor(l), f = l - j, x = s.b[(s.w - j + 1) & 2047] * (1 - f) + s.b[(s.w - j) & 2047] * f; s.y += (x - s.y) * v.a; let y = s.y * v.g[k]; if (y > lim) y = lim + (y - lim) * 0.35; s.w = (s.w + 1) & 2047; s.b[s.w] = y + 1e-20; o += x * v.damp; } }
      M[i] = o; this.tk *= 0.9972; K[i] *= this.tk; this.rub += ((next - t < sr * 0.022 ? 1 : 0) - this.rub) * rk; N[i] *= this.rub; // the fingertip finds the string just before it pulls
    }
    this.th.run(K, n); this.sk.run(N, n); for (let i = 0; i < n; i++) M[i] += K[i] * 0.8 + N[i] * 0.035; this.top.run(M, n); for (let i = 0; i < n; i++) Y[i] = M[i] * KB.dry; for (const [f, g] of this.body) { Z.set(M); f.run(Z, n); for (let i = 0; i < n; i++) Y[i] += Z[i] * g * KB.body; } this.hp.run(Y, n);
    for (let i = 0; i < n; i++) { const y = Y[i] * 0.64; L[i] += y * this.gl; R[i] += y * this.gr; S[i] += y * 0.3; } this.idle = any ? 0 : this.idle + n;
  }
}

// ACCORDION. Each steel reed swings through its slot and lets the bellows out in two unequal puffs a cycle; the sound is how fast that flow changes. A weak swing never clears the slot and stays mellow; a full one snaps shut and buzzes.
// Reeds work in pairs tuned a hair apart, and every reed that is open feeds on the same bellows.
const KA = { gap: 0.07, rest: 0.46, sig: 0.34, box: 0.7 };
export class Accordion {
  constructor(sr, seed = 3, pan = -0.42) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.leak = 0; this.sour = 0; this.air = 0; this.sag = 0; this.tail = 1e9; [this.gl, this.gr] = pans(pan);
    this.P = 0.9; this.V = 0; this.w = 0; this.w2 = 0; this.dir = 0; this.turned = 0; this.t = 0; this.keys = {};
    this.box = [new Biquad('hp', 190, 0.7, sr), new Biquad('pk', 950, 0.9, sr, 6), new Biquad('pk', 1900, 1.6, sr, -3), new Biquad('pk', 3000, 0.9, sr, 7), new Biquad('lp', 6800, 0.6, sr)]; this.an = new Biquad('bp', 1900, 0.5, sr);
    this.ck = Array.from({ length: 6 }, () => { const o = new Float32Array(Math.round(sr * 0.06)), j = () => 0.9 + this.r() * 0.2; strike(o, 0, sr, [[210 * j(), 0.6, 0.012], [520 * j(), 0.5, 0.007], [1180 * j(), 0.35, 0.005], [2350 * j(), 0.14, 0.003]], 1, this.r); for (let i = 0; i < 40; i++) o[i] *= i / 40; return o; });
    this.clicks = []; this.M = new Float32Array(256); this.W = new Float32Array(256); this.nz = new Noise(seed);
  }
  // reg: 'chop' short stab, 'lead' singing with tremolo reeds, 'pad' slow and soft
  note(t, dur, m, vel, o = {}) { insert(this.q, { t: Math.round(t), end: Math.round(t + dur), m, vel, reg: 'chop', ...o }); }
  hush(t) { this.q.length = 0; for (const v of this.on) v.end = Math.min(v.end, t); }
  cut(t) { trim(this.q, t); for (const v of this.on) v.end = Math.min(v.end, t); }
  // No two reeds are filed alike, and pulling the bellows sounds a different set from pushing them
  key(m, dir, k) { return this.keys[`${m},${dir},${k}`] ??= (() => { const r = rng(m * 131 + dir * 17 + k * 7 + 5); return { rest: KA.rest * (0.75 + r() * 0.5), gap: KA.gap * (0.8 + r() * 0.5) * clamp((262 / hz(m)) ** 0.8, 0.3, 1.2), g: 0.88 + r() * 0.24, cents: (r() - 0.5) * 5, beat: 0.8 + r() * 0.4 }; })(); }
  start(e) {
    const r = this.r, f = hz(e.m); if (!this.on.length && this.t - this.turned > this.sr * (1.5 + r())) { this.dir ^= 1; this.turned = this.t; } // the bellows turn round in a rest
    const beat = e.reg === 'lead' ? 2.6 : e.reg === 'pad' ? 1.2 : 1.8, set = e.reg === 'lead' ? [[1, 0, 1], [1, 1, 0.72], [0.5, 0, 0.3]] : [[1, 0, 1], [1, 1, 0.6]];
    e.reeds = set.map(([k, up, g], i) => { const s = this.key(e.m, this.dir, i), a = r() * TAU, fr = (f * k + up * beat * s.beat * (1 + this.sour * 1.6)) * 2 ** ((s.cents + gauss(r) * (0.6 + this.sour * 8)) / 1200); return { c: Math.cos(a), s: Math.sin(a), f: fr, a: 0.06 + 0.05 * r(), rest: s.rest, gap: s.gap, g: g * s.g, y: 0, first: true }; });
    e.v = 0; e.press = 0; e.at = e.reg === 'pad' ? 0.09 : e.reg === 'lead' ? 0.014 : 0.007; e.rel = e.reg === 'pad' ? 0.07 : 0.016; e.lev = (0.2 + 0.8 * e.vel) * clamp(1.1 - (e.m - 60) * 0.012, 0.7, 1.25) * (e.reg === 'pad' ? 1.2 : 1); this.on.push(e);
    if (e.reg !== 'pad') this.clicks.push({ b: this.ck[Math.floor(r() * 6)], p: -Math.floor(r() * 60), g: (0.03 + e.vel * 0.05) * (0.6 + r() * 0.8) });
  }
  render(L, R, S, t0, n) {
    this.t = t0; while (this.q.length && this.q[0].t < t0 + n) this.start(this.q.shift()); if (!this.on.length && !this.clicks.length && this.tail > this.sr * 0.3) return;
    const { M, W, sr, r } = this, dt = n / sr; M.fill(0, 0, n); this.nz.fill(W, n);
    // an arm on a leather bag: it never pushes quite evenly, and more open reeds let it down a little
    this.w += (r() - 0.5 - this.w) * dt * 14; this.w2 += (r() - 0.5 - this.w2) * dt * 3; let want = 0; for (const e of this.on) want += e.lev; const load = 1 - 0.03 * Math.min(5, this.on.length), arm = load * (1 + this.w * 0.5 + this.w2 * 0.9) * (1 + this.leak * 0.22 * this.w * 6) * (1 - this.sag * 0.25);
    this.V += ((arm - this.P) * 900 - this.V * 38) * dt; this.P += this.V * dt; const bell = clamp(this.P, 0.3, 1.5); let open = 0;
    for (const e of this.on) {
      const s = Math.max(0, Math.min(n, e.t - t0)), age = Math.max(0, (t0 - e.t) / sr), up = t0 + s < e.end;
      const goal = e.lev * bell * (e.reg === 'chop' ? 0.78 + 0.42 * Math.exp(-age * 14) : e.swell ? 0.65 + 0.5 * clamp((t0 - e.t) / (e.end - e.t)) : 0.94 + 0.2 * Math.exp(-age * 9)); e.press += (goal - e.press) * (e.press ? 1 - Math.exp(-dt / 0.03) : 1);
      const v0 = e.v, v1 = v0 + ((up ? 1 : 0) - v0) * (1 - Math.exp(-dt / (up ? e.at : e.rel))), p = Math.max(0.02, e.press), sq = Math.sqrt(p); e.v = v1; open += v1 * p;
      for (const d of e.reeds) {
        const sig = d.f * KA.sig * Math.sqrt(Math.min(1.4, p + 0.35)) * v1, top = 0.02 + 1.22 * sq, a0 = d.a; d.a = Math.max(0.02, a0 + a0 * (sig * (1 - (a0 / top) ** 2) - (1 - v1) * d.f * 0.05) * dt); if (d.a > top * 1.1) d.a = top * 1.1;
        const w = TAU * d.f * (1 + 0.004 * (1 - Math.min(1, a0 / top)) - 0.0016 * p * Math.sqrt(262 / d.f) - this.sag * 0.075) / sr, cw = Math.cos(w), sw = Math.sin(w), k = sr / (TAU * d.f) * d.g * sq, da = (d.a - a0) / n, dv = (v1 - v0) / n, g2 = d.gap * d.gap; let { c, s: q, y } = d, a = a0, v = v0;
        for (let i = s; i < n; i++) { const t = c * cw - q * sw; q = q * cw + c * sw; c = t; a += da; v += dv; const x = d.rest + a * q, u = 0.76 * Math.sqrt(x * x + g2) + 0.24 * x; if (d.first) { y = u; d.first = false; } M[i] += (u - y) * k * v + W[i] * u * v * sq * 0.004; y = u; }
        const z = 1.5 - 0.5 * (c * c + q * q); d.c = c * z; d.s = q * z; d.y = y;
      }
    }
    this.on = this.on.filter((e) => t0 + n < e.end || e.v > 0.002); this.tail = this.on.length || this.clicks.length ? 0 : this.tail + n;
    for (const c of this.clicks) for (let i = 0; i < n; i++, c.p++) if (c.p >= 0 && c.p < c.b.length) M[i] += c.b[c.p] * c.g * 3; this.clicks = this.clicks.filter((c) => c.p < c.b.length);
    const hiss = Math.min(1, open) * (0.012 + this.leak * 0.05) + this.air; this.an.run(W, n); for (let i = 0; i < n; i++) M[i] = M[i] * 0.2 + W[i] * hiss; for (const f of this.box) f.run(M, n);
    for (let i = 0; i < n; i++) { const o = M[i] * 0.62 * KA.box; L[i] += o * this.gl; R[i] += o * this.gr; S[i] += o * 0.55; }
  }
}

// BRUSHED DRUM. Wire fans landing on a calf head with snares under it, circles stirred on it, the rim, a soft beater on a low drum tuned like a kettledrum, and a shoe on the boards.
// Each hit is a set of struck modes. Playing it back never repeats: a softer hit is duller as well as quieter, and the hand lands somewhere slightly different.
const WIDE = { tap: 5200, slap: 7000, rim: 6000, low: 900, foot: 1200, key: 5000, coin: 9000 }; // how bright a full stroke is, in Hz; a gentle one is well under half that
const SETS = {}; // the struck sounds are made once for each sample rate and shared: every stinger brings its own band, and they all hit the same drum
export class Drum {
  constructor(sr, seed = 4) {
    this.sr = sr; this.r = rng(seed); this.q = []; this.on = []; this.sw = []; const made = SETS[sr]; this.nz = new Noise(seed); this.A = new Float32Array(256); this.B = new Float32Array(256); this.n1 = new Biquad('hp', 1700, 0.6, sr); this.n2 = new Biquad('lp', 5600, 0.6, sr); this.n3 = new Biquad('bp', 900, 0.8, sr); this.rough = 0; this.slow = 0; this.rk = 1 - Math.exp(-TAU * 90 / sr); this.sk = 1 - Math.exp(-TAU * 7 / sr); [this.gl, this.gr] = pans(0.42);
    if (made) { this.low = made.low; this.hits = made.hits; return; } this.hits = {}; const own = this.r; this.r = rng(4);
    this.low = Array.from({ length: 12 }, (_, i) => [0, 1].map(() => this.make('low', 440 * 2 ** ((38 + i - 69) / 12)))); // one for each semitone from D2, so the beater can agree with the bass
    for (const [k, c] of [['tap', 7], ['slap', 5], ['rim', 5], ['foot', 4], ['key', 4], ['coin', 4]]) this.hits[k] = Array.from({ length: c }, () => this.make(k)); SETS[sr] = { low: this.low, hits: this.hits }; this.r = own;
  }
  make(k, f0) {
    const { sr, r } = this, o = new Float32Array(Math.round(sr * (k === 'low' ? 0.9 : k === 'tap' || k === 'slap' ? 0.4 : 0.28))), jit = (v, j) => v * (1 + (r() - 0.5) * j);
    if (k === 'tap' || k === 'slap') {
      const slap = k === 'slap', w = slap ? 70 : 46, sp = (slap ? 0.0022 : 0.0034) * sr, at0 = Math.round(sp * 2.5), z = new Float32Array(o.length), head = new Float32Array(o.length), wire = new Float32Array(o.length), n = o.length;
      // the wires arrive over a few milliseconds, then a few drag and lift
      for (let j = 0; j < w; j++) { const late = j > w * 0.72, at = Math.max(0, Math.round(late ? at0 + r() ** 2 * sr * (slap ? 0.09 : 0.06) : at0 + gauss(r) * sp)), g = (0.3 + r() * 0.7) * (late ? 0.16 : 1); for (let i = 0; i < sr * 0.004 && at + i < n; i++) z[at + i] += (r() * 2 - 1) * g * Math.exp(-i / (sr * 0.0006)); }
      const spot = r(), modes = [[1, 0.9, 0.045], [1.59, 0.7, 0.05], [2.14, 0.42, 0.034], [2.3, 0.34, 0.03], [2.65, 0.34, 0.03], [2.92, 0.26, 0.024], [3.5, 0.24, 0.02], [4.06, 0.18, 0.018], [4.8, 0.12, 0.015]].map(([f, a, d], i) => [182 * jit(f, 0.012), a * (0.55 + 0.9 * Math.abs(Math.cos(i * 2.1 + spot * 2))), jit(d, 0.2) * (slap ? 1.15 : 0.8)]); strike(head, at0, sr, modes, 1, r);
      // the snares under the drum rattle for as long as the head moves
      let e = 0; for (let i = 0; i < n; i++) { e = Math.max(e * Math.exp(-1 / (sr * (slap ? 0.042 : 0.026))), i >= at0 && i < at0 + sr * 0.004 ? (i - at0) / (sr * 0.004) : 0); wire[i] = (r() * 2 - 1) * e * (0.6 + 0.4 * Math.abs(head[i])); } run(wire, new Biquad('hp', 1900, 0.6, sr), new Biquad('pk', 4200, 0.8, sr, 5), new Biquad('lp', 8500, 0.6, sr)); run(z, new Biquad('hp', 700, 0.6, sr), new Biquad('lp', 9000, 0.6, sr));
      const soft = Math.round(sr * 0.0022); for (let i = 0; i < soft; i++) head[at0 + i] *= i / soft; for (let i = 0; i < n; i++) o[i] = head[i] * (slap ? 0.62 : 0.4) + z[i] * (slap ? 0.7 : 1) + wire[i] * (slap ? 0.75 : 0.8);
    } else if (k === 'rim') strike(o, 2, sr, [[395, 0.55, 0.016], [830, 0.5, 0.012], [1120, 1, 0.012], [1730, 0.8, 0.009], [2790, 0.45, 0.006], [4100, 0.2, 0.004], [182, 0.25, 0.04]].map(([f, a, d]) => [jit(f, 0.03), jit(a, 0.5), jit(d, 0.2)]), 1, r);
    else if (k === 'low') { strike(o, 4, sr, [[0.86, 0.3, 0.05], [1, 1, 0.24], [1.5, 0.8, 0.22], [1.98, 0.66, 0.19], [2.44, 0.55, 0.17], [2.9, 0.48, 0.15], [3.4, 0.42, 0.13], [3.9, 0.36, 0.12], [4.6, 0.42, 0.1], [5.4, 0.42, 0.09], [6.5, 0.4, 0.08], [7.9, 0.38, 0.07], [9.6, 0.36, 0.06], [11.8, 0.33, 0.05], [14.3, 0.3, 0.045], [17.5, 0.26, 0.04], [22, 0.22, 0.035]].map(([x, a, d]) => [f0 * jit(x, 0.004), jit(a, 0.4), d]), 1, r); for (let i = 0; i < sr * 0.03; i++) o[i] += (r() * 2 - 1) * 1.1 * Math.exp(-i / (sr * 0.007)); run(o, new Biquad('lp', 3400, 0.6, sr)); }
    else if (k === 'key') strike(o, 2, sr, [[760, 0.7, 0.009], [1530, 0.6, 0.006], [2380, 0.25, 0.004]].map(([f, a, d]) => [jit(f, 0.05), jit(a, 0.4), d]), 1, r); // a clarinet pad closing on nothing
    else if (k === 'coin') strike(o, 2, sr, [[2350, 0.5, 0.05], [3550, 0.35, 0.035], [5400, 0.15, 0.02], [700, 0.5, 0.01]].map(([f, a, d]) => [jit(f, 0.07), jit(a, 0.5), d]), 1, r);
    else { strike(o, 3, sr, [[87, 1, 0.032], [131, 0.7, 0.026], [233, 0.5, 0.02], [395, 0.3, 0.015], [720, 0.12, 0.008]].map(([f, a, d]) => [jit(f, 0.06), jit(a, 0.4), d]), 1, r); run(o, new Biquad('lp', 900, 0.6, sr)); } // a leather sole, not a stick
    const soft = Math.round(sr * ({ foot: 0.004, rim: 0.0008, key: 0.0008, coin: 0.0006, low: 0.003 }[k] ?? 0)); for (let i = 0; i < soft; i++) o[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / soft); // wood and leather give a little, so an exposed hit starts without a click
    return tailFade(peakTo(o, { tap: 0.5, slap: 0.7, rim: 0.42, low: 0.95, foot: 0.8, key: 0.4, coin: 0.4 }[k]), Math.round(sr * 0.05));
  }
  hit(t, kind, vel, m = 41) { insert(this.q, { t: Math.round(t), kind, vel, m }); } // m: the bass note, for 'low'
  swirl(t, dur, vel, dir = 1) { this.sw.push({ t: Math.round(t), dur: Math.round(dur), vel, dir }); }
  cut(t) { trim(this.q, t); this.sw = this.sw.filter((s) => s.t < t); }
  hush(t) { this.q.length = 0; this.sw = []; for (const h of this.on) if (h.t > t) h.p = 1e9; }
  render(L, R, S, t0, n) {
    while (this.q.length && this.q[0].t < t0 + n) {
      const e = this.q.shift(), r = this.r, set = e.kind === 'low' ? this.low[((e.m - 38) % 12 + 12) % 12] : this.hits[e.kind]; let i = Math.floor(r() * set.length); if (set[i] === this.prev) i = (i + 1) % set.length; this.prev = set[i];
      e.b = set[i]; e.p = 0; e.step = e.kind === 'low' ? 1 : 1 + (r() - 0.5) * 0.05; e.a = 1 - Math.exp(-TAU * WIDE[e.kind] * (0.22 + 0.9 * clamp(e.vel)) * (0.85 + r() * 0.3) / this.sr); e.y = e.z = 0; this.on.push(e);
    }
    for (const e of this.on) { const g = e.vel, b = e.b, end = b.length - 1; let { p, y, z } = e; for (let i = Math.max(0, e.t - t0); i < n && p < end; i++, p += e.step) { const j = p | 0; y += (b[j] + (b[j + 1] - b[j]) * (p - j) - y) * e.a; z += (y - z) * e.a; const x = (y * 1.7 - z * 0.7) * g; L[i] += x * this.gl; R[i] += x * this.gr; S[i] += x * 0.45; } e.p = p; e.y = y; e.z = z; } this.on = this.on.filter((e) => e.p < e.b.length - 1);
    if (this.sw.length) { // a stirred brush: wires skipping over the grain of the skin, brighter as the hand speeds up
      this.nz.fill(this.A, n); this.B.set(this.A); this.n1.run(this.A, n); this.n2.run(this.A, n); this.n3.run(this.B, n); let { rough, slow } = this;
      for (let i = 0; i < n; i++) { const t = t0 + i; let a = 0, p = 0; for (const s of this.sw) { const u = (t - s.t) / s.dur; if (u > 0 && u < 1) { const e = Math.sin(Math.PI * u ** 0.75) ** 1.4 * s.vel; a += e; p += s.dir * e * Math.cos(Math.PI * u); } } const w = this.r() * 2 - 1; rough += (w - rough) * this.rk; slow += (w - slow) * this.sk; const g = clamp(0.8 + rough * 6 + slow * 14, 0.15, 1.9), x = (this.A[i] * (0.55 + 0.6 * a) + this.B[i] * 0.6) * a * g * 0.17, q = 0.28 + (a ? p / a : 0) * 0.3; L[i] += x * (1 - q); R[i] += x * (1 + q); S[i] += x * 0.25; }
      this.rough = rough; this.slow = slow; this.sw = this.sw.filter((s) => t0 + n < s.t + s.dur);
    }
  }
}
