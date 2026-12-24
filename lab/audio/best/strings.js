// Plucked strings: double bass, guitar, mandolin. One model, three sets of numbers.
// A string is a delay line that loses its high partials faster than its low ones. It vibrates in two planes that ring at slightly different rates
// (a mandolin course is two strings, so four). The wooden body is folded into the pluck: the finger's release, already filtered by the body, is what is fed in.
// Strings are real strings: a new note on a ringing string stops it first, a new note on another string lets it ring, a slur moves the finger and hardly plucks.
import { Biquad, TAU, clamp, fft, gauss, hz, rng } from './dsp.js';
const RING = 4096, MASK = RING - 1, BLOCK = 256;

// The numbers. open: the open strings. t60: [b1, b3] with 1/T60 = b1 + b3 f^2, f in Hz. stiff: inharmonicity. pos: where it is plucked, as a share of the open string.
// soft: [corner in Hz when played softly, when loud] for the finger or plectrum. low: named body modes [Hz, Q, level]; above them the modes are dense and random, spaced by gap.
export const KINDS = {
  bass: { open: [28, 33, 38, 43], span: 24, t60: [0.24, 1.2e-6], stiff: 1.6e-4, stages: 2, pos: 0.21, wide: 0.02, soft: [450, 6000], glide: 9, planes: [[1, 0, 1], [0.4, 6, 0.55]], prep: 0.011, stop: 0.26, knock: 0.05, scrape: 0.35,
    low: [[61, 9, 0.75], [98, 14, 1], [118, 16, 0.7], [164, 18, 0.8], [202, 18, 0.6], [236, 20, 0.7], [310, 20, 0.5]], from: 340, to: 5200, gap: 36, q: 20, knee: 1000, slope: 1.5, hill: [0, 0], direct: 0.7, lively: 0.5, out: 1 },
  guitar: { open: [40, 45, 50, 55, 59, 64], span: 21, t60: [0.5, 1.6e-8], stiff: 5e-5, stages: 1, pos: 0.178, wide: 0.025, soft: [700, 24000], glide: 5, planes: [[1, 0, 1], [0.42, 4.5, 0.55]], prep: 0.006, stop: 0.08, knock: 0.04, scrape: 0.3,
    low: [[99, 24, 1.4], [193, 30, 1.4], [231, 32, 0.8], [284, 32, 0.6], [384, 32, 0.7], [462, 34, 0.55], [538, 34, 0.6]], from: 590, to: 11000, gap: 48, q: 28, thump: [[104, 0.35], [196, 1]], box: 0.11, knee: 12000, slope: 0.8, hill: [0, 0], direct: 0.83, lively: 0.36, out: 1 },
  mandolin: { open: [55, 62, 69, 76], span: 15, t60: [0.8, 1e-8], stiff: 3e-5, stages: 1, pos: 0.14, wide: 0.02, soft: [650, 26000], glide: 7, planes: [[1, 0, 1], [0.35, 2.5, 0.62], [0.92, 2.2, 1.05], [0.3, 4.5, 0.62]], prep: 0.004, stop: 0.09, knock: 0.2, scrape: 0.5,
    low: [[206, 18, 1.6], [318, 22, 1.15], [423, 22, 1], [537, 24, 0.8], [648, 26, 0.8], [795, 26, 0.9], [930, 28, 1.1], [1070, 28, 1.2]], from: 1020, to: 14000, gap: 52, q: 24, thump: [[206, 1], [318, 0.6]], box: 0.13, knee: 14000, slope: 1.1, hill: [3700, 0.9], direct: 1.1, lively: 0.45, lift: 0.12, out: 1 },
};
// The ring of the body after a tap on the bridge.
export const BODIES = new Map();
export function body(kind, sr) {
  const id = kind + sr; if (BODIES.has(id)) return BODIES.get(id); const K = KINDS[kind], r = rng(kind.length * 7919 + 5), n = Math.round(sr * 0.11), o = new Float32Array(n), modes = K.low.map(([f, q, g], i) => [f, q, g * (i % 3 === 1 ? -1 : 1)]);
  for (let f = K.from; f < Math.min(K.to, sr * 0.42); f += K.gap * (0.35 + 1.3 * r()) * (1 + f / 9000)) modes.push([f, K.q * (0.7 + 0.6 * r()), gauss(r) * 0.62 / (1 + (f / K.knee) ** 2) ** (K.slope / 2) * (1 + K.hill[1] * Math.exp(-(((f - K.hill[0]) / 900) ** 2)))]);
  for (const [f, q, g] of modes) { const w = TAU * f / sr, k = Math.exp(-Math.PI * f / q / sr), c = 2 * k * Math.cos(w), k2 = k * k, a = g * Math.sqrt(f / q) / 12; let y1 = 0, y2 = -Math.sin(w) * a / k; for (let i = 0; i < n; i++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; o[i] += y; } } // equal peak height for equal level, whatever the Q
  // Then even it out. Real bodies have peaks and holes, but a maker works to avoid notes that die. Halve the holes, and pack the energy to the front so a pluck stays crisp.
  let N = 16384; while (N < n) N *= 2; /* 192 kHz needs more */ const re = new Float64Array(N), im = new Float64Array(N), sum = new Float64Array(N / 2 + 2); re.set(o); fft(re, im); const lg = new Float64Array(N / 2 + 1); for (let j = 0; j <= N / 2; j++) { const f = Math.max(1, j * sr / N), low = Math.min(1, f / K.low[0][0]) ** 3; lg[j] = 0.5 * Math.log(re[j] ** 2 + im[j] ** 2 + (K.direct * 0.3 * low) ** 2 / (1 + (f / K.knee) ** 2) ** K.slope + 1e-9); sum[j + 1] = sum[j] + lg[j]; }
  const flat = (j) => { const u = j * sr / N < 1200 ? 0.62 : 0.8, a = Math.floor(j * u), b = Math.min(N / 2, Math.ceil(j / u) + 1); return (sum[b + 1] - sum[a]) / (b + 1 - a); }; let ref = 0, cnt = 0; for (let j = Math.round(150 * N / sr); j < 2000 * N / sr; j++) { ref += lg[j]; cnt++; } ref /= cnt; for (let j = 0; j <= N / 2; j++) { const f = flat(j), v = f + (lg[j] - f) * K.lively * (j * sr / N < 1700 ? 0.3 : 1) - ref; /* low down, where a hole would swallow a note's first partial, even it out more */ re[j] = v; im[j] = 0; if (j && j < N / 2) { re[N - j] = v; im[N - j] = 0; } }
  // How loud will each note be on this body? A player leans on the weak ones and spares the strong ones: undo most of the difference from the neighbours.
  const size = Array.from({ length: 128 }, (_, m) => { const f0 = hz(m), fret = Math.max(0, m - (K.open.filter((q) => q <= m).at(-1) ?? m)), p = K.pos * 2 ** (fret / 12); let s = 1e-9; for (let k = 1; k < 9 && k * f0 < sr * 0.4; k++) s += (Math.exp(re[Math.round(k * f0 * N / sr)]) * Math.sin(Math.PI * k * p) / k) ** 2; return 10 * Math.log10(s); });
  const even = size.map((v, m) => { let a = 0, c = 0; for (let q = Math.max(0, m - 6); q <= Math.min(127, m + 6); q++) { a += size[q]; c++; } return 10 ** (clamp((a / c - v) * 0.7, -6, 6) / 20); });
  fft(re, im); for (let i = 0; i < N; i++) { re[i] = i === 0 || i === N / 2 ? re[i] / N : i < N / 2 ? 2 * re[i] / N : 0; im[i] = 0; } fft(re, im); for (let j = 0; j < N; j++) { const e = Math.exp(re[j]), a = im[j]; re[j] = e * Math.cos(a); im[j] = -e * Math.sin(a); } fft(re, im); for (let i = 0; i < n; i++) o[i] = re[i] / N * 32 * sr / 48000 /* equally loud at every sample rate */ * (i > n * 0.7 ? 0.5 + 0.5 * Math.cos(Math.PI * (i - n * 0.7) / (n * 0.3)) : 1);
  const kr = rng(99), knocks = Array.from({ length: 5 }, () => { const x = new Float32Array(n), m = Math.round(sr * 0.0025), h = Array.from({ length: m }, (_, i) => (kr() * 2 - 1) * Math.exp(-5 * i / m)); let e = 0; for (let j = 0; j < m; j++) for (let i = 1; i < n - j; i++) x[i + j] += o[i] * h[j]; for (const v of x) e = Math.max(e, Math.abs(v)); for (let i = 0; i < n; i++) x[i] /= e; return x; }); // a fingertip or plectrum against the wood and strings: noise, coloured by the same body
  const thump = new Float32Array(n); for (const [f, g] of K.thump ?? []) { const w = TAU * f / sr, k = Math.exp(-w / 30); let a = g; for (let i = 0; i < n; i++, a *= k) thump[i] += Math.sin(w * i) * a * Math.min(1, (n - i) / (n * 0.3)); } // the box itself, nudged by the hand: the air in the hole, then the top
  const b = { ir: o, knocks, even, thump }; BODIES.set(id, b); return b;
}
const phaseLp = (a, w) => Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w; // phase delay, in samples, of (1-a)/(1-a z^-1)
const phaseAp = (c, w) => { const s = Math.sin(w), k = Math.cos(w); return -(Math.atan2(-s, c + k) - Math.atan2(-c * s, 1 + c * k)) / w; }; // and of (c + z^-1)/(1 + c z^-1)

class Loop {
  constructor() { this.b = new Float32Array(RING); this.lp = 0; this.x1 = this.y1 = this.x2 = this.y2 = 0; this.a = this.g = this.c = 0; this.D = 100; this.fix = 0; this.R = 20; this.rip = 0; this.G = 0; }
}
class Str {
  constructor(n) { this.loops = Array.from({ length: n }, () => new Loop()); this.w = 0; this.live = false; this.pend = []; this.m = 0; this.off = Infinity; this.hold = 1; this.exc = null; this.age = 0; this.bend = 0; this.bendK = 0; this.vib = 0; this.slide = 0; this.slideK = 0; this.quiet = 0; }
}

export class Strings {
  constructor(kind, sr, seed = 1) {
    this.K = KINDS[kind]; this.kind = kind; this.sr = sr; this.r = rng(seed); this.q = []; this.body = body(kind, sr); this.str = this.K.open.map(() => new Str(this.K.planes.length)); this.X = new Float32Array(BLOCK); this.M = new Float32Array(BLOCK); this.knocks = []; this.lastS = 1; this.sour = 0; this.bright = 1; this.press = 1 / (0.003 * sr); /* a damping hand is soft: it takes a few milliseconds to press */
    this.out = [new Biquad('hp', kind === 'bass' ? 36 : kind === 'guitar' ? 70 : 150, 0.7, sr)]; this.slack = this.str.map(() => gauss(this.r)); this.idle = 1e9;
  }
  // o: slur (move the finger, hardly pluck), scoop (slide in from this many semitones off), vib 0 to 1, mute 0 to 1, up (an up-stroke), cents
  note(t, dur, m, vel, o = {}) { const e = { t: Math.round(t), end: Math.round(t + dur), m, vel, ...o }; let i = this.q.length; while (i && this.q[i - 1].t > e.t) i--; this.q.splice(i, 0, e); }
  hush(t = 0) { this.q.length = 0; for (const s of this.str) { s.pend.length = 0; s.off = Math.min(s.off, t); } }
  cut(t) { while (this.q.length && this.q.at(-1).t >= t) this.q.pop(); for (const e of this.q) if (e.end > t) e.end = t; for (const s of this.str) { s.pend = s.pend.filter((e) => e.t < t); for (const e of s.pend) if (e.end > t) e.end = t; if (s.off > t) s.off = t; } }
  // Which string? A low position, not one that is still wanted, near the last one. A slur stays on its string.
  finger(e) {
    const { open, span } = this.K; let best = -1, d = 1e9; open.forEach((o, i) => { const fret = e.m - o, s = this.str[i], p = s.pend.at(-1); if (fret < 0 || fret > span) return; if (e.slur && i === this.lastS) { d = -1; best = i; return; } const until = p ? p.end : s.live ? s.off : 0, c = fret * 0.12 + (fret > 12 ? 1 : 0) + Math.abs(i - this.lastS) * 0.1 + (until > e.t + 0.02 * this.sr ? 4 : 0) - (i === this.lastS && (p ? p.m : s.m) === e.m ? 6 : 0); /* the same note again is played in the same place */ if (c < d) { d = c; best = i; } });
    if (best < 0) best = e.m < open[0] ? 0 : open.length - 1; return best;
  }
  // Tune the loop: how fast each partial dies, how sharp the high ones run, and what length is left for the delay line.
  tune(s, e, i) {
    const { K, sr, r } = this, f0 = hz(e.m), both = gauss(r) * 0.7 + (e.cents ?? 0), b1 = K.t60[0] * (f0 / hz(K.open[1])) ** 0.35, T = (f) => 1 / (b1 + K.t60[1] * f * f), B = K.stiff * 2 ** ((e.m - K.open[i]) / 6);
    s.loops.forEach((l, k) => {
      const [, det, rate] = K.planes[k], cents = both + gauss(r) * 0.12 + det * 0.5 * (this.kind === 'mandolin' && k > 1 ? 1 : 0.5) + this.sour * (this.slack[i] * 7 + (this.kind === 'mandolin' && k > 1 ? 13 * this.slack[(i + 1) % 4] : 0)), f = f0 * 2 ** (cents / 1200), w1 = TAU * f / sr, fh = Math.min(sr * 0.3, Math.max(f * 6, this.kind === 'bass' ? 1000 : 3500)), wh = TAU * fh / sr;
      const g1 = 10 ** (-3 / (T(f) * f * (rate === 1 ? 1 : 1 / rate))), want = 10 ** (-3 / (T(fh) * f)) / 10 ** (-3 / (T(f) * f)); const mag = (a, w) => (1 - a) / Math.sqrt(1 - 2 * a * Math.cos(w) + a * a); let lo = 0, hi = 0.97; for (let q = 0; q < 22; q++) { const a = (lo + hi) / 2; if (mag(a, wh) / mag(a, w1) > want) lo = a; else hi = a; } l.a = lo; l.g = Math.min(0.99995, g1 / mag(lo, w1));
      const n = Math.max(3, Math.min(10, Math.floor(sr * 0.3 / f))), sharp = Math.sqrt((1 + n * n * B) / (1 + B)) - 1, L = sr / f; lo = -0.93; hi = 0; for (let q = 0; q < 18; q++) { const c = (lo + hi) / 2, d = K.stages * (phaseAp(c, w1) - phaseAp(c, w1 * n)) / L; if (d > sharp) lo = c; else hi = c; } l.c = hi;
      l.fix = K.stages * phaseAp(l.c, w1) + phaseLp(l.a, w1); l.D = L; const loss = 1 - g1; l.rip = (r() < 0.5 ? -1 : 1) * loss * (0.25 + 0.3 * r()); l.R = Math.max(2, Math.round(L * (0.21 + 0.17 * r()))); l.g /= 1 + Math.abs(l.rip) * 0.5; l.G = l.g;
    });
    s.i = i; s.m = e.m;
  }
  // The pluck: a finger or plectrum lets go. Force on the bridge jumps, softened by the width and give of the finger, with a few tiny slips just before. Position leaves its notches in the spectrum.
  pluck(s, e) {
    const { K, sr, r, body: { ir, knocks, thump } } = this, v = e.vel * (e.up ? 0.88 : 1), fret = Math.max(0, e.m - K.open[s.i]), L = s.loops[0].D, pos = clamp((K.pos + gauss(r) * K.wide * 0.5) * 2 ** (fret / 12), 0.06, 0.48), gap = Math.max(1, Math.round(pos * L)), n = ir.length + gap + 8, x = new Float32Array(n);
    const slips = e.slur ? [[0, 1]] : [[0, 1], [Math.round(sr * (0.0003 + r() * 0.0006)), 0.25 * r()], [Math.round(sr * (0.0009 + r() * 0.0014)), -0.18 * r() * K.scrape], [Math.round(sr * (0.002 + r() * 0.002)), 0.12 * r() * K.scrape]]; for (const [d, g] of slips) for (let i = 0, m = Math.min(ir.length, n - d); i < m; i++) x[i + d] += ir[i] * g;
    const fc = Math.min(sr * 0.4, K.soft[0] * (K.soft[1] / K.soft[0]) ** clamp(v * 1.05 + gauss(r) * 0.05) * this.bright * (e.up ? 1.15 : 1) * (e.slur ? 0.6 : 1) * (e.mute ? 0.55 : 1) * (hz(e.m) / hz(K.open[1])) ** 0.25), k = 1 - Math.exp(-TAU * fc / sr), amp = (0.1 + 0.9 * v ** 1.3) * (e.slur ? 0.42 : 1) * (e.ring ?? 1) * (this.body.even[Math.round(e.m)] ?? 1) * (hz(e.m) / 440) ** (K.lift ?? 0); let y = 0, z = 0, u = 0; const leak = Math.exp(-TAU * 25 / sr), ik = TAU * 110 / sr;
    for (let i = 0; i < n; i++) { u = u * leak + x[i] * ik; y += (u - y) * k; z += (y - z) * k; x[i] = z * amp; } for (let i = n - 1; i >= gap; i--) x[i] -= x[i - gap]; { const f = Math.round(sr * 0.012); for (let i = 0; i < f; i++) x[n - 1 - i] *= i / f; }
    const turn = 0.42 + 0.2 * r(); s.exc = x; s.gains = K.planes.map(([g], q) => g * (q & 1 ? turn * 1.6 : 1) * (0.93 + 0.14 * r())); const turns = Math.round(sr * (0.0008 + (1 - v) * 0.0012 + r() * 0.0005) / L), gapS = Math.round(turns ? turns * L * (0.97 + 0.06 * r()) : sr * (0.00002 + r() * 0.00005)); s.late = K.planes.map((_, q) => (this.kind === 'mandolin' && (q > 1) !== !!e.up ? gapS : 0)); // the plectrum meets one string of the pair first. The gap is near a whole number of periods, or nearly none: at half a period it would cancel the note's own first partial
    s.p = 0; s.bend = -(K.glide * v * v) / 1200 * Math.LN2; s.bendK = Math.exp(-1 / (0.09 * sr)); if (e.scoop) { s.slide = e.scoop / 12 * Math.LN2; s.slideK = Math.exp(-1 / (0.02 * sr)); } s.vib = e.vib ?? 0; s.age = 0; s.hold = e.mute ? 10 ** (-3 * L / (sr * (0.5 - 0.32 * e.mute))) : 1; s.live = true;
    if (!e.slur && K.thump) this.knocks.push({ b: thump, p: -Math.round(r() * sr * 0.001), g: K.box * v ** 1.3 * (0.7 + 0.6 * r()) });
    if (!e.slur) this.knocks.push({ b: knocks[Math.floor(r() * knocks.length)], p: -Math.round(r() * sr * 0.001), g: K.knock * (0.12 + 0.88 * v) * (0.7 + 0.6 * r()) + (e.slap ? 0.09 : 0) });
  }
  one(s, M, t0, n) {
    const { sr, K, X } = this; let i = 0;
    while (i < n) {
      const t = t0 + i, e = s.pend[0]; let stop = n;
      if (e) { // the finger lands (and stops the string), then lets go
        const land = e.t - (e.slur ? 0 : Math.round(K.prep * sr)); if (t >= e.t) { const from = s.live && e.slur ? s.loops[0].D : 0; s.pend.shift(); this.tune(s, e, s.i ?? 0); this.pluck(s, e); if (from) { s.slide = Math.log(from / s.loops[0].D) * -1; s.slideK = Math.exp(-1 / (0.0035 * sr)); } else if (!e.scoop) s.slide = 0; s.off = e.end; s.stopped = false; continue; }
        if (t >= land) { if (s.live) s.hold = 10 ** (-3 * s.loops[0].D / (sr * 0.014)); stop = Math.min(stop, e.t - t0); } else stop = Math.min(stop, land - t0);
      }
      if (!s.live) { i = stop; continue; }
      if (t >= s.off && !s.stopped) { s.stopped = true; s.hold = Math.min(s.hold, 10 ** (-3 * s.loops[0].D / (sr * K.stop * (0.8 + 0.4 * this.r())))); } else if (t < s.off) stop = Math.min(stop, s.off - t0);
      const moving = Math.abs(s.slide) > 1e-5 || Math.abs(s.bend) > 2e-5 || s.vib > 0; if (moving) stop = Math.min(stop, i + (Math.abs(s.slide) > 1e-3 ? 12 : 48)); const len = stop - i;
      const wob = s.vib ? s.vib * 0.0042 * clamp((s.age / sr - 0.2) * 3) * Math.sin(s.age / sr * TAU * 5.2 + 0.7 * Math.sin(s.age / sr * 3.1)) : 0, bend = Math.exp(s.bend - s.slide - wob); let level = 0; const w0 = s.w;
      s.loops.forEach((l, k) => {
        const p0 = s.p - s.late[k], x = s.exc, g = s.gains[k]; let any = false; if (x && p0 < x.length) { any = true; for (let j = 0; j < len; j++) { const p = p0 + j; X[j] = p >= 0 && p < x.length ? x[p] * g : 0; } }
        const d = Math.max(3, l.D * bend - l.fix), k0 = Math.floor(d) - 1, f = d - k0, c0 = -(f - 1) * (f - 2) * (f - 3) / 6, c1 = f * (f - 2) * (f - 3) / 2, c2 = -f * (f - 1) * (f - 3) / 2, c3 = f * (f - 1) * (f - 2) / 6, b = l.b, to = l.g * s.hold, kg = this.press, ka = 1 - l.a, c = l.c, R = l.R, rip = l.rip, two = K.stages > 1; let { lp, x1, y1, x2, y2, G } = l, w = w0;
        for (let j = 0; j < len; j++) {
          w = (w + 1) & MASK; const q = w - k0; let v = b[q & MASK] * c0 + b[(q - 1) & MASK] * c1 + b[(q - 2) & MASK] * c2 + b[(q - 3) & MASK] * c3 + rip * b[(q + R) & MASK];
          let y = c * v + x1 - c * y1; x1 = v; y1 = y; if (two) { v = y; y = c * v + x2 - c * y2; x2 = v; y2 = y; }
          lp += (y - lp) * ka; G += (to - G) * kg; const o = lp * G + (any ? X[j] : 0) + 1e-20; b[w] = o; M[i + j] += o;
        }
        l.lp = lp; l.G = G; l.x1 = x1; l.y1 = y1; l.x2 = x2; l.y2 = y2; level = Math.max(level, Math.abs(b[w]), Math.abs(b[(w - 13) & MASK]), Math.abs(b[(w - 57) & MASK]));
      });
      s.w = (w0 + len) & MASK; s.p += len; s.age += len; s.bend *= s.bendK ** len; if (s.slide) { s.slide *= s.slideK ** len; if (Math.abs(s.slide) < 1e-5) s.slide = 0; }
      if (level < 3e-5 && (!s.exc || s.p > s.exc.length)) { if (++s.quiet > 20) { s.live = false; for (const l of s.loops) { l.b.fill(0); l.lp = l.x1 = l.y1 = l.x2 = l.y2 = 0; } } } else s.quiet = 0; i = stop;
    }
  }
  // Mono into O. Returns false once nothing is left to hear.
  render(O, t0, n) {
    const { K, sr, M } = this, ahead = Math.round(K.prep * sr) + 1; while (this.q.length && this.q[0].t - ahead < t0 + n) { const e = this.q.shift(), i = this.finger(e), s = this.str[i]; if (!s.live && !s.pend.length) s.i = i; s.i = i; s.pend.push(e); this.lastS = i; this.idle = 0; }
    if (this.idle > sr * 0.1) return false; M.fill(0, 0, n); let any = this.knocks.length > 0; for (const s of this.str) if (s.live || s.pend.length) { any = true; this.one(s, M, t0, n); }
    for (const h of this.knocks) for (let i = Math.max(0, -h.p), p = h.p + i; i < n && p < h.b.length; i++, p++) M[i] += h.b[p] * h.g; for (const h of this.knocks) h.p += n; this.knocks = this.knocks.filter((h) => h.p < h.b.length);
    for (const f of this.out) f.run(M, n); const g = K.out; for (let i = 0; i < n; i++) O[i] += M[i] * g; this.idle = any ? 0 : this.idle + n; return true;
  }
}
