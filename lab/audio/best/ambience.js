// Harbour air, made live, so there is no loop to notice: sea, gulls, market, tavern, rain and night.
import { Biquad, TAU, clamp, gauss, hz, rng, run, Noise, strike, peakTo, tailFade } from './dsp.js'; import { Hall } from './room.js';
import { BLOCK, CALM, clean, dayness } from './conductor.js';
const V = [[700, 1150], [480, 1750], [320, 2150], [500, 950], [350, 800], [600, 1500]]; // vowels
class Talker { // a voice with pitch, syllables and vowels, and no words
  constructor(sr, r, i) { Object.assign(this, { sr, r, f0: i % 2 ? 100 + r() * 40 : 170 + r() * 70, pan: 0.15 + r() * 0.7, far: 0.4 + r() * 0.6, wait: Math.floor(r() * 2 * sr), left: 0, k: 0, len: 1, ph: 0, y1: 0, y2: 0, z1: 0, z2: 0, F1: 500, F2: 1500, a: 500, c: 1500, g: 0, tune: 1, words: 1, c1: 0, c2: 0 }); }
  tick() {
    const { sr, r } = this; if (this.wait > 0) { this.wait--; if (this.y1 * this.y1 + this.z1 * this.z1 < 1e-9) return 0; } else if (this.k >= this.len) { if (this.left <= 0) { if (this.words) { this.words = 0; this.wait = Math.floor(sr * (0.4 + r() * 2.2)); } this.left = this.words = 2 + Math.floor(r() * 8); this.tune = 0.9 + r() * 0.25; } this.left--; this.k = 0; this.len = Math.floor(sr * (0.1 + r() * 0.13)); this.g = (0.5 + r() * 0.5) * this.far; [this.a, this.c] = V[Math.floor(r() * 6)]; }
    let src = 0; if (this.wait <= 0) { const u = this.k++ / this.len; this.ph += this.f0 * this.tune * (1.06 - 0.16 * (1 - this.left / this.words)) / sr; if (this.ph > 1) this.ph--; src = ((this.ph < 0.6 ? Math.sin(Math.PI * this.ph / 0.6) - 0.63 : -0.3) + (r() - 0.5) * (u < 0.2 ? 0.5 : 0.08)) * Math.sin(Math.PI * u) * this.g; }
    if (!(this.k & 31)) { this.F1 += (this.a - this.F1) * 0.06; this.F2 += (this.c - this.F2) * 0.06; this.c1 = 1.93 * Math.cos(TAU * this.F1 / sr); this.c2 = 1.91 * Math.cos(TAU * this.F2 / sr); }
    const y = src + this.c1 * this.y1 - 0.9312 * this.y2, z = src + this.c2 * this.z1 - 0.912 * this.z2; this.y2 = this.y1; this.y1 = y; this.z2 = this.z1; this.z1 = z; return y * 0.08 + z * 0.05;
  }
}
export function gull(sr, r, long) { // a cry that leaps up, sags, and roughens at the top
  const N = long ? [[0, 0.6, 1]] : Array.from({ length: 3 + Math.floor(r() * 3) }, (_, i) => [i * (0.25 + r() * 0.04), 0.21, 1 - i * 0.12]), o = new Float32Array(Math.round(sr * (N.at(-1)[0] + 0.75))), base = (long ? 760 : 850) * (0.92 + r() * 0.18);
  for (const [at, len, g] of N) { let ph = 0; for (let i = 0; i < len * sr; i++) { const u = i / (len * sr), f = base * (u < 0.22 ? 0.78 + 0.6 * Math.sin(u / 0.22 * Math.PI / 2) : 1.38 - 0.55 * ((u - 0.22) / 0.78) ** 1.4); ph += TAU * f / sr; let s = 0; for (let k = 1; k <= 6; k++) { const h = f * k; if (h < 10000) s += Math.sin(ph * k) * (0.3 / k + Math.exp(-(((h - 2300) / 1000) ** 2))); } o[Math.floor(at * sr) + i] += s * g * Math.min(1, u / 0.07) * Math.min(1, (1 - u) / 0.35) * (1 - 0.35 * Math.exp(-(((u - 0.35) / 0.2) ** 2)) * (0.5 + 0.5 * Math.sin(TAU * 61 * i / sr))); } }
  return run(peakTo(o, 0.5), new Biquad('lp', 4200, 0.6, sr));
}
export class Ambience {
  constructor(rate, seed = 9) {
    const sr = this.sr = rate / 2; this.la = this.lb = 0; this.vp = 0; this.e = [0, 0]; this.want = {}; this.nz = new Noise(seed); [this.hl, this.hr, this.A, this.B, this.C, this.D] = [0, 0, 0, 0, 0, 0].map(() => new Float32Array(BLOCK / 2)); const r = this.r = rng(seed); this.t = 0; this.state = { ...CALM }; this.hall = new Hall(sr, 1.1); this.send = new Float32Array(BLOCK / 2); this.lv = { sea: 0.5, market: 0, tavern: 0, rain: 0, night: 0 }; this.shots = []; this.due = { gull: 2.5, knock: 1, mug: 2, bell: 14, creak: 5, lap: 1, owl: 25 }; this.deep = [0, 0]; this.waves = []; this.nextWave = 0; this.cut = [0, 0]; this.first = true;
    this.f = { d0: new Biquad('lp', 380, 0.6, sr), d1: new Biquad('lp', 380, 0.6, sr), h0: new Biquad('hp', 95, 0.7, sr), h1: new Biquad('hp', 95, 0.7, sr), w0: new Biquad('hp', 300, 0.7, sr), w1: new Biquad('hp', 300, 0.7, sr), r0: new Biquad('bp', 3600, 0.35, sr), r1: new Biquad('bp', 4100, 0.35, sr), rl: new Biquad('lp', 520, 0.7, sr), tl: new Biquad('lp', 640, 0.7, sr), tl2: new Biquad('lp', 900, 0.7, sr), ml: new Biquad('hp', 210, 0.7, sr), mr: new Biquad('hp', 210, 0.7, sr) };
    this.div = Math.max(1, Math.round(sr / 12000)); this.talk = Array.from({ length: 9 }, (_, i) => new Talker(sr / this.div, r, i)); this.vL = this.vR = this.pL = this.pR = 0; this.cr = [4150, 4490, 3870].map((f, i) => ({ f, ph: 0, at: i * 0.31, per: 0.78 + i * 0.17, pan: [0.2, 0.75, 0.55][i], a: [1, 0.6, 0.45][i] }));
  }
  set(s) { Object.assign(this.state, clean(s)); }
  shot(b, g, pan, wet = 0.5) { this.shots.push({ b, g, l: 1 - pan, r: pan, wet, p: 0 }); }
  events(dt) {
    const { sr, r, lv, due: d } = this, s = this.state, day = dayness(s.hour), mk = (sec, m, v = 1) => { const o = new Float32Array(Math.round(sr * sec)); strike(o, 1, sr, m, v, r); const k = Math.round(sr * 0.001); for (let i = 0; i < k; i++) o[i] *= i / k; return tailFade(o, Math.round(sr * 0.02)); }, on = (k, lo, hi) => { if ((d[k] -= dt) > 0) return false; d[k] = lo + r() * (hi - lo); return true; };
    if (on('gull', 5, 17) && day > 0.4 && s.rain < 0.6) this.shot(gull(sr, r, r() < 0.4), 0.05 + r() * 0.07, r(), 1.3);
    if (on('knock', 1.2, 6) && lv.market > 0.1) this.shot(mk(0.2, [[190 + r() * 120, 0.6, 0.03], [520 + r() * 200, 0.4, 0.018], [1300, 0.15, 0.008]]), lv.market * (0.05 + r() * 0.06), r(), 0.8); // crates
    if (on('mug', 0.8, 5) && lv.tavern > 0.1) this.shot(mk(0.35, r() < 0.6 ? [[1650 + r() * 500, 0.3, 0.05], [3900, 0.16, 0.03], [420, 0.4, 0.015]] : [[95, 1, 0.05], [160, 0.7, 0.04], [260, 0.3, 0.02]]), lv.tavern * (0.05 + r() * 0.06), 0.25 + r() * 0.3, 0.8); // mugs and boots
    if (on('lap', 0.5, 3.2)) { const o = new Float32Array(Math.round(sr * 0.16)), f0 = 260 + r() * 380; let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; ph += TAU * f0 * (1 + t * 5) / sr; o[i] = Math.sin(ph) * Math.exp(-t * 34) * Math.min(1, t / 0.006); } this.shot(o, 0.02 + r() * 0.03, r(), 0.4); } // water against the quay
    if (on('creak', 5, 16)) { const o = new Float32Array(Math.round(sr * 0.6)); let p = 0; const f = 28 + r() * 22; for (let k = 0; p < o.length * 0.8; k++) { strike(o, p, sr, [[310, 0.3, 0.01], [690, 0.4, 0.008], [1240, 0.2, 0.005]], Math.sin(Math.PI * p / (o.length * 0.8)), r); p += Math.round(sr / (f * (1 + 0.5 * p / o.length) * (0.95 + r() * 0.1))); } this.shot(o, 0.02 + lv.night * 0.02, r(), 0.8); } // a boat pulling on its rope
    if (on('bell', 16, 40) && lv.night > 0.4) this.shot(mk(4, [[523, 0.5, 0.9], [622, 0.18, 0.7], [1046, 0.3, 0.4], [1409, 0.12, 0.25]]), 0.022, 0.8, 1.8); // buoy, F and friends: C, E flat, C
    if (on('owl', 25, 60) && lv.night > 0.6 && s.rain < 0.3) { const o = new Float32Array(Math.round(sr * 1.6)); for (const [at, l] of [[0, 0.32], [0.62, 0.16], [0.86, 0.6]]) { let ph = 0; for (let i = 0; i < l * sr; i++) { const u = i / (l * sr); ph += TAU * 349 * (1 + 0.03 * Math.sin(Math.PI * u) + 0.008 * Math.sin(TAU * 6 * u)) / sr; o[Math.floor(at * sr) + i] += (Math.sin(ph) + 0.12 * Math.sin(2 * ph) + (r() - 0.5) * 0.08) * Math.sin(Math.PI * u) ** 0.6; } } this.shot(o, 0.02, 0.15, 2); }
  }
  // Works at half the sample rate (nothing out here lives above 11 kHz) and doubles up at the end.
  block(L, R, n) {
    const h = n >> 1, l = this.hl.fill(0), q = this.hr.fill(0); this.half(l, q, h); let a = this.la, b = this.lb;
    for (let i = 0; i < h; i++) { L[2 * i] += (a + l[i]) * 0.5; L[2 * i + 1] += l[i]; R[2 * i] += (b + q[i]) * 0.5; R[2 * i + 1] += q[i]; a = l[i]; b = q[i]; } this.la = a; this.lb = b;
  }
  half(L, R, n) {
    const { sr, f, lv, A, B, C, D } = this, s = this.state, day = dayness(s.hour), dt = n / sr, k = this.first ? 1 : 1 - Math.exp(-dt / 1.6); this.first = false; const late = s.hour > 12 ? s.hour : s.hour + 24, eve = clamp((late - 16.5) / 2) * clamp((26 - late) / 1.5);
    const quiet = 1 - 0.55 * s.crisis, want = this.want; want.sea = 0.75 + 0.25 * (1 - day) + 0.5 * s.crisis; want.market = day * clamp((19 - s.hour) / 2) * s.crowd * (1 - 0.6 * s.rain) * quiet; want.tavern = eve * (0.35 + 0.65 * s.crowd) * quiet; want.rain = s.rain; want.night = (1 - day) * (1 - 0.8 * s.rain); for (const q in want) lv[q] += (want[q] - lv[q]) * k;
    this.events(dt); const S = this.send.fill(0), T = this.t / sr;
    while (this.nextWave < T + dt) { this.waves.push({ t: this.nextWave, len: 4 + this.r() * 3, g: 0.45 + this.r() * 0.55, pan: 0.25 + this.r() * 0.5 }); this.nextWave += 2.8 + this.r() * 4.2; } if (this.waves[0] && this.waves[0].t + this.waves[0].len < T) this.waves.shift();
    let e0 = 0, e1 = 0; for (const w of this.waves) { const u = (T - w.t) / w.len; if (u <= 0 || u >= 1) continue; const e = w.g * (u < 0.32 ? (u / 0.32) ** 2.2 : ((1 - u) / 0.68) ** 1.8); e0 += e * (1.4 - w.pan * 0.8); e1 += e * (0.6 + w.pan * 0.8); }
    this.nz.fill(A, n); this.nz.fill(B, n); const sea = (o, x, i, e, fd, fh, fw) => { // a dark body of water, plus waves that open up as they break, then drain
      let d = this.deep[i], y = this.cut[i]; const c = 0.09 + 0.36 * Math.min(1, e), ep = this.e[i], de = (e - ep) / n; for (let j = 0; j < n; j++) { d = d * 0.994 + x[j] * 0.07; y += (x[j] - y) * c; C[j] = d; D[j] = y * (ep + de * j); } this.deep[i] = d; this.cut[i] = y; this.e[i] = e; fd.run(C, n); fh.run(C, n); fw.run(D, n); for (let j = 0; j < n; j++) o[j] += (C[j] * 0.03 + D[j] * 0.06) * lv.sea; };
    sea(L, A, 0, e0, f.d0, f.h0, f.w0); sea(R, B, 1, e1, f.d1, f.h1, f.w1);
    if (lv.rain > 0.005) { const g = lv.rain; C.set(A); f.r0.run(C, n); for (let j = 0; j < n; j++) L[j] += C[j] * 0.026 * g; C.set(B); f.r1.run(C, n); for (let j = 0; j < n; j++) R[j] += C[j] * 0.026 * g; C.set(B); f.rl.run(C, n); for (let j = 0; j < n; j++) { L[j] += C[j] * 0.018 * g; R[j] += C[j] * 0.018 * g; } if (this.r() < g * 40 * dt) this.drop(); }
    if (lv.market > 0.01 || lv.tavern > 0.01) { // voices, made at a third of the rate again
      C.fill(0); D.fill(0); let { vL, vR, pL, pR, vp: p } = this; const V = this.div; for (let j = 0; j < n; j++) { if (p === 0) { pL = vL; pR = vR; vL = vR = 0; for (const v of this.talk) { const o = v.tick(); vL += o * (1 - v.pan); vR += o * v.pan; } } const u = (++p) / V; C[j] = pL + (vL - pL) * u; D[j] = pR + (vR - pR) * u; if (p === V) p = 0; } Object.assign(this, { vL, vR, pL, pR, vp: p });
      f.ml.run(C, n); f.mr.run(D, n); const m = lv.market * 0.07; for (let j = 0; j < n; j++) { L[j] += C[j] * m; R[j] += D[j] * m; S[j] += (C[j] + D[j]) * (lv.market * 0.03 + lv.tavern * 0.006); C[j] += D[j]; } if (lv.tavern > 0.01) { f.tl.run(C, n); f.tl2.run(C, n); const g = lv.tavern * 0.05; for (let j = 0; j < n; j++) { L[j] += C[j] * g * 1.2; R[j] += C[j] * g * 0.8; } } // the tavern is the same crowd through a wall
    }
    if (lv.night > 0.02) for (const c of this.cr) { let t = (T + c.at) % c.per; const w = TAU * c.f / sr, g = c.a * 0.004 * lv.night; if (t > 0.15 && t + dt < c.per) continue; for (let j = 0; j < n; j++, t += 1 / sr) { if (t >= c.per) t -= c.per; const u = t / 0.034; if (u < 4) { c.ph += w; if (c.ph > TAU) c.ph -= TAU; const o = Math.sin(c.ph) * Math.sin(Math.PI * (u % 1)) ** 2 * g; L[j] += o * (1 - c.pan) * 2; R[j] += o * c.pan * 2; S[j] += o * 0.5; } } }
    for (const x of this.shots) { const { b, l, r } = x; let p = x.p; const g = x.g * 1.4, wet = x.wet * x.g, m = Math.min(n, b.length - p); for (let i = 0; i < m; i++, p++) { const v = b[p]; L[i] += v * l * g; R[i] += v * r * g; S[i] += v * wet; } x.p = p; } if (this.shots.length) this.shots = this.shots.filter((x) => x.p < x.b.length); this.hall.render(S, L, R, n); this.t += n;
  }
  drop() { if (this.shots.length > 24) return; const r = this.r, f = 900 + r() * 2600; const o = new Float32Array(Math.round(this.sr * 0.05)); strike(o, 0, this.sr, [[f, 0.7, 0.006], [f * 1.7, 0.3, 0.003], [230, 0.4, 0.008]], 0.3 + r() * 0.7, r); this.shot(o, 0.022, r(), 0.3); } // single drops on slates and barrels
}
