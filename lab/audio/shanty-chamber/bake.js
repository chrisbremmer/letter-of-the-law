// Every instrument and noise is computed here once, normally in a worker. Nothing is sampled or downloaded.
// A bank entry is { sr, ch: [Float32Array], f?: true pitch in Hz, loop?: [start, end] in samples, lag?: seconds until the note speaks }.
import { TAU, hz, rng, biquad, run, runLoop, kRms, scale, peak, samples, strike, puff, table, readTable } from './dsp.js';
const SR = 32000, LEVEL = 0.1; // every pitched note is levelled to the same loudness

// ---------- Resonant bodies: parallel modes [Hz, Q, level], plus some of the string heard directly ----------
const statistical = (seed, from, to, n, lvl) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => [from * (to / from) ** ((i + r() * 0.8) / n), 14 + r() * 14, lvl * (0.45 + r() * 1.1)]); };
const BODY = {
  violin: { direct: 0.26, top: 9500, modes: [[275, 11, 0.8], [460, 15, 0.7], [548, 15, 0.8], [2450, 3, 0.75], [3100, 4, 0.5], ...statistical(3, 680, 4600, 13, 0.4)] },
  viola: { direct: 0.2, top: 5600, modes: [[222, 11, 0.8], [365, 14, 0.75], [445, 14, 0.7], [1900, 3, 0.7], ...statistical(7, 540, 3800, 12, 0.4)] },
  cello: { direct: 0.22, top: 4600, modes: [[98, 9, 0.8], [176, 13, 0.8], [206, 13, 0.7], [1250, 3, 0.55], [2000, 3.5, 0.45], ...statistical(11, 270, 2900, 13, 0.4)] },
  harp: { direct: 0.55, top: 6500, modes: [[140, 6, 0.5], [262, 8, 0.45], [420, 9, 0.4], ...statistical(13, 600, 3000, 7, 0.22)] },
  case: { direct: 0.7, top: 3400, modes: [[182, 5, 0.35], [410, 6, 0.35], [930, 5, 0.3]] },        // harmonium cabinet
  box: { direct: 0.6, top: 8500, modes: [[640, 4, 0.3], [1150, 3.5, 0.45], [2500, 4, 0.5]] },       // concertina end plates
};
function through(x, name, sr) {
  const { direct, top, modes } = BODY[name], n = x.length, y = new Float64Array(n);
  for (let i = 0; i < n; i++) y[i] = x[i] * direct;
  for (const [f, q, g] of modes) { // band-pass resonator written out flat: this is the hottest loop in the bake
    const w = TAU * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0 * g, a1 = 2 * Math.cos(w) / a0, a2 = (al - 1) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) { const v = x[i], o = b * (v - x2) + a1 * y1 + a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] += o; }
  }
  const lp = biquad('lp', top, 0.65, sr), hp = biquad('hp', 45, 0.7, sr); for (let i = 0; i < n; i++) x[i] = hp(lp(y[i]));
  return x;
}

// ---------- Held notes: an attack followed by a loop that is periodic by construction, so there is no seam to hide ----------
// Pitch, vibrato, bellows and noise all complete whole cycles inside the loop.
function held({ f, body, players = 1, attack = 0.45, loop = 1.25, spectrum, rise, bright, vib = 0, vibRate = 5.3, scoop = 0, wobble = 0.05, hiss = 0, hissBand = [2600, 0.8], slip = 0, onset = 0, spread = 5, ranks = [[1, 1, 0]] }, seed) {
  const sr = SR, r = rng(seed), A = Math.round(attack * sr), L = Math.round(loop * sr), N = A + L, G = 32, x = new Float32Array(N + G), sec = L / sr;
  const base = Math.round(f * sec);
  for (let p = 0; p < players; p++) for (const [mult, level, beat] of ranks) {
    const cyc = base * mult + beat + (players > 1 ? Math.round((p - (players - 1) / 2) * f * mult * sec * spread * 0.000578) : 0);
    const fr = cyc / sec, top = Math.min(110, Math.floor(sr * 0.44 / fr)), mk = (soft) => table(Array.from({ length: Math.max(1, top) }, (_, i) => spectrum(i + 1, fr * (i + 1)) * (soft ? Math.exp(-i * 0.55) : 1)));
    const full = mk(false), dull = mk(true), V = Math.max(1, Math.round((vibRate + (p - (players - 1) / 2) * 0.7) * sec)), D = vib * (0.85 + 0.3 * r()) * 0.000578 * fr / (TAU * V / sec);
    const vp = r() * TAU, w1 = r() * TAU, w2 = r() * TAU, w3 = r() * TAU, p0 = r(), late = players > 1 ? r() * 0.03 : 0, gain = level / Math.sqrt(players);
    const noise = new Float32Array(L); for (let i = 0; i < L; i++) noise[i] = r() * 2 - 1; runLoop(noise, biquad('bp', ...hissBand, sr));
    for (let i = 0; i < N + G; i++) {
      const t = i / sr - late; if (t < 0) continue;
      const u = i / L, grown = Math.min(1, Math.max(0, (t - 0.12) / 0.3)), ph = cyc * u + p0 + D * grown * grown * (3 - 2 * grown) * Math.cos(TAU * V * u + vp) - scoop * Math.exp(-t / 0.035);
      const env = 1 - Math.exp(-((t / rise) ** 1.6)), tone = 1 - Math.exp(-t / bright), am = 1 + wobble * (0.55 * Math.sin(TAU * u + w1) + 0.45 * Math.sin(TAU * 3 * u + w2) + 0.35 * Math.sin(TAU * 7 * u + w3));
      const fph = ph - Math.floor(ph), d = readTable(dull, fph), s = d + (readTable(full, fph) - d) * tone;
      const grit = noise[i % L] * (hiss * (1 - slip + slip * 3 * (fph < 0.25 ? 1 - fph * 4 : 0)) + onset * Math.exp(-t / 0.045)); // the bow lets go once a cycle, and the noise comes with it
      x[i] += (s * env * am + grit * Math.min(1, t / 0.008)) * gain;
    }
  }
  through(x, body, sr);
  for (let i = 0; i < G; i++) x[N + i] = x[A + i]; // guard samples for the interpolator
  scale(x, LEVEL / kRms(x, A, N, sr));
  let lag = 0; const w = Math.round(sr * 0.012); for (let i = 0, e = 0; i < A; i++) { e += (x[i] * x[i] - e) / w; if (e > 0.25 * LEVEL * LEVEL * 0.6) { lag = i / sr; break; } }
  return { sr, ch: [x], f: base / sec, loop: [A, N], lag };
}
const near = (f, c, w) => Math.exp(-((Math.log2(f / c) / w) ** 2));
const bowed = (n, f) => (1 / n) / Math.sqrt(1 + (f / 5200) ** 2) * (1 - 0.55 * near(n, 9, 0.22));                          // Helmholtz motion, bow near one ninth of the string
const freeReed = (n, f) => Math.abs(Math.sin(Math.PI * n * 0.37)) / n ** 0.82 * (1 + 0.9 * near(f, 2300, 0.6)) / (1 + (f / 6500) ** 2.2);
const softReed = (n, f) => Math.abs(Math.sin(Math.PI * n * 0.42)) / n ** 1.15 / (1 + (f / 2400) ** 2);

const fiddle = (m) => held({ f: hz(m), body: 'violin', spectrum: bowed, rise: 0.045, bright: 0.06, vib: 17, vibRate: 5.5, scoop: 0.12, wobble: 0.07, hiss: 0.05, slip: 0.7, onset: 0.22 }, 100 + m);
const cello = (m) => held({ f: hz(m), body: 'cello', spectrum: bowed, rise: 0.06, bright: 0.08, vib: 14, vibRate: 4.8, scoop: 0.1, wobble: 0.07, hiss: 0.05, hissBand: [1500, 0.8], slip: 0.7, onset: 0.2 }, 200 + m);
const ensemble = (m) => held({ f: hz(m), body: m < 55 ? 'cello' : 'viola', players: 3, spectrum: bowed, rise: 0.09, bright: 0.12, vib: 11, vibRate: 5, scoop: 0.06, wobble: 0.08, hiss: 0.045, hissBand: [1800, 0.8], slip: 0.6, onset: 0.12 }, 300 + m);
const concertina = (m) => { const b = held({ f: hz(m), body: 'box', spectrum: freeReed, rise: 0.022 + 0.02 * Math.max(0, 72 - m) / 17, bright: 0.035, vib: 1.2, vibRate: 1.4, scoop: 0.05, wobble: 0.06, hiss: 0.035, hissBand: [3400, 0.6], onset: 0.05 }, 400 + m); strike(b.ch[0], SR, 0, [[1450, 1, 0.02], [2700, 0.6, 0.014], [420, 0.7, 0.03]], 0.05); return b; };
const harmonium = (m) => held({ f: hz(m), body: 'case', spectrum: softReed, rise: 0.1, bright: 0.12, vib: 1, vibRate: 0.7, scoop: 0.08, wobble: 0.09, hiss: 0.05, hissBand: [1300, 0.5], ranks: [[1, 1, 0], [1, 0.6, m > 55 ? 1 : 0], [2, 0.22, 0]] }, 500 + m);

// ---------- Plucked strings: a travelling wave in a delay line (Karplus-Strong), two polarisations, plucked off-centre, into a body ----------
function pluck(m, { ring, soft, place = 0.17, body, nail = 0.35 }, seed) {
  const f = hz(m), sr = SR, r = rng(seed), out = samples(sr, Math.min(2.2, ring * 1.05));
  for (const [cents, level, decay] of [[0, 1, 1], [1.6, 0.45, 1.5]]) {
    const per = sr / (f * 2 ** (cents / 1200)), damp = 0.5, want = per - damp, N = Math.floor(want - 0.1), d = want - N, C = (1 - d) / (1 + d), line = new Float32Array(N);
    let lp = 0; for (let i = 0; i < N * 2; i++) { lp += (r() * 2 - 1 - lp) * soft; line[i % N] = lp; }
    const src = line.slice(), off = Math.max(1, Math.round(N * place)); let mean = 0; for (let i = 0; i < N; i++) { line[i] = src[i] - src[(i + off) % N]; mean += line[i] / N; }
    let e = 0; for (let i = 0; i < N; i++) { line[i] -= mean; e += line[i] ** 2 / N; } e = 1 / Math.sqrt(e);
    const g = Math.pow(0.001, 1 / (f * ring * decay)); let p = 0, prev = 0, ax = 0, ay = 0;
    for (let i = 0; i < out.length; i++) { const v = line[p]; out[i] += v * e * level; const s = (v + prev) * damp * g; prev = v; const y = C * s + ax - C * ay; ax = s; ay = y; line[p] = y; p = (p + 1) % N; }
  }
  through(out, body, sr);
  puff(out, sr, 0, 0.012, (u) => (1 - u) ** 2, [biquad('bp', 1900, 0.8, sr)], peak(out) * nail, r); // fingertip
  const n = out.length, z = Math.round(sr * 0.08); for (let i = 0; i < z; i++) out[n - 1 - i] *= i / z; for (let i = 0; i < 24; i++) out[i] *= i / 24;
  return { sr, ch: [scale(out, LEVEL * 1.6 / kRms(out, 0, Math.round(sr * 0.25), sr))], f, lag: 0 };
}

// ---------- Struck things ----------
const one = (sec, draw, seed, level = 0.5, sr = SR) => { const x = samples(sr, sec), r = rng(seed); draw(x, r, sr); const z = Math.min(x.length, Math.round(sr * 0.02)); for (let i = 0; i < z; i++) x[x.length - 1 - i] *= i / z; return { sr, ch: [scale(x, level / (peak(x) || 1))], lag: 0 }; };
const WOOD = (f, t = 0.09) => [[f, 1, t], [f * 1.62, 0.6, t * 0.75], [f * 2.71, 0.45, t * 0.55], [f * 4.1, 0.28, t * 0.35], [f * 5.9, 0.16, t * 0.25]];
const BELL = (f, t) => [[f * 0.5, 0.45, t], [f * 0.503, 0.2, t], [f, 0.8, t * 0.6], [f * 1.189, 0.6, t * 0.55], [f * 1.193, 0.25, t * 0.5], [f * 1.5, 0.3, t * 0.35], [f * 2, 0.7, t * 0.4], [f * 2.52, 0.2, t * 0.2], [f * 3.01, 0.22, t * 0.16], [f * 4.17, 0.14, t * 0.1], [f * 5.4, 0.07, t * 0.06]];
const COIN = (f, t = 0.32) => [[f, 0.7, t], [f * 1.004, 0.4, t], [f * 1.58, 0.8, t * 0.8], [f * 2.24, 0.6, t * 0.6], [f * 2.93, 0.35, t * 0.4]];
const fall = (k) => (u) => (1 - u) ** k;
const swell = (a, k = 1.5) => (u) => (u < a ? u / a : ((1 - u) / (1 - a)) ** k);
// Paper is a crowd of tiny creases: many clicks of very uneven size over a soft rush of air.
function paper(x, sr, at, dur, env, amp, r, { density = 900, tone = 4200 } = {}) {
  const y = new Float32Array(Math.round(dur * sr)); for (let i = 0; i < y.length; i++) if (r() < density / sr) y[i] = (r() < 0.5 ? -1 : 1) * r() ** 5 * 9;
  run(y, biquad('bp', tone, 0.55, sr)); const f = biquad('bp', tone * 0.55, 0.5, sr);
  for (let i = 0; i < y.length; i++) { const j = Math.round(at * sr) + i; if (j < x.length) x[j] += (y[i] + f(r() * 2 - 1) * 0.28) * env(i / y.length) * amp; }
}
function press(x, sr, at, amp, r) { strike(x, sr, at, [[62, 1, 0.22], [104, 0.8, 0.16], [171, 0.5, 0.1], [262, 0.25, 0.07]], amp, r); puff(x, sr, at, 0.05, fall(2), [biquad('lp', 700, 0.7, sr)], amp * 0.7, r); }

function effects(b) {
  // Percussion for the music
  for (let k = 0; k < 3; k++) b[`foot${k}`] = one(0.4, (x, r, sr) => { strike(x, sr, 0, [[88, 1, 0.16], [142, 0.7, 0.12], [233, 0.4, 0.08], [377, 0.25, 0.05]], 1, r); puff(x, sr, 0, 0.02, fall(3), [biquad('lp', 1500, 0.7, sr)], 0.5, r); }, 700 + k);
  for (let k = 0; k < 3; k++) b[`drum${k}`] = one(0.9, (x, r, sr) => { const f = 74; for (let i = 0, p = 0; i < x.length; i++) { const t = i / sr; p += f * (1 + 0.14 * Math.exp(-t / 0.03)) / sr; x[i] += Math.sin(TAU * p) * Math.exp(-t / 0.13) * Math.min(1, t / 0.002); } strike(x, sr, 0, [[f * 1.59, 0.45, 0.35], [f * 2.14, 0.3, 0.24], [f * 2.65, 0.2, 0.18], [f * 3.5, 0.12, 0.1]], 1, r); puff(x, sr, 0, 0.018, fall(2), [biquad('bp', 900, 0.6, sr)], 0.6, r); }, 710 + k);
  for (let k = 0; k < 3; k++) b[`brush${k}`] = one(0.16, (x, r, sr) => puff(x, sr, 0, 0.15, swell(0.18, 2.4), [biquad('bp', 3600, 0.5, sr)], 1, r), 720 + k, 0.35);
  for (let k = 0; k < 4; k++) b[`ratchet${k}`] = one(0.12, (x, r, sr) => { strike(x, sr, 0, WOOD(1250 + k * 170, 0.035), 1, r); strike(x, sr, 0.011, WOOD(1700 + k * 130, 0.02), 0.35, r); }, 730 + k);
  for (let k = 0; k < 3; k++) b[`coin${k}`] = one(0.5, (x, r, sr) => { strike(x, sr, 0, COIN(2350 + k * 310), 1, r); strike(x, sr, 0.045 + k * 0.012, COIN(2500 + k * 260, 0.2), 0.4, r); }, 740 + k);
  b.bell = one(4.2, (x, r, sr) => { strike(x, sr, 0, BELL(hz(62), 4.2), 1); puff(x, sr, 0, 0.012, fall(2), [biquad('bp', 2600, 0.7, sr)], 0.25, r); }, 750); b.bell.f = hz(62);
  b.handbell = one(1.8, (x, r, sr) => { strike(x, sr, 0, [[hz(86), 1, 1.7], [hz(86) * 1.003, 0.4, 1.6], [hz(86) * 2.76, 0.35, 0.5], [hz(86) * 5.2, 0.12, 0.16]], 1); }, 751); b.handbell.f = hz(86);

  // Interface: wood, paper and wax
  for (let k = 0; k < 3; k++) b[`hover${k}`] = one(0.07, (x, r, sr) => strike(x, sr, 0, WOOD(1500 + k * 90, 0.022), 1, r), 760 + k, 0.4);
  for (let k = 0; k < 3; k++) b[`click${k}`] = one(0.2, (x, r, sr) => { strike(x, sr, 0, WOOD(620 + k * 35, 0.06), 1, r); strike(x, sr, 0.028, WOOD(430 + k * 20, 0.05), 0.45, r); puff(x, sr, 0, 0.006, fall(2), [biquad('lp', 5000, 0.7, sr)], 0.5, r); }, 770 + k);
  b.toggle = one(0.26, (x, r, sr) => { strike(x, sr, 0, WOOD(540, 0.05), 0.7, r); strike(x, sr, 0.075, WOOD(810, 0.06), 1, r); }, 780);
  b.refuse = one(0.42, (x, r, sr) => { for (const [t, f, a] of [[0, 215, 1], [0.15, 190, 0.85]]) { strike(x, sr, t, WOOD(f, 0.1), a, r); strike(x, sr, t, WOOD(f * 2.4, 0.07), a * 0.5, r); } }, 781);
  b.open = one(0.75, (x, r, sr) => { paper(x, sr, 0, 0.42, swell(0.35), 1, r); paper(x, sr, 0.3, 0.4, swell(0.15, 2), 0.7, r, { tone: 3300, density: 600 }); }, 782);
  b.close = one(0.5, (x, r, sr) => { paper(x, sr, 0, 0.3, swell(0.6), 0.8, r, { tone: 3500 }); strike(x, sr, 0.3, WOOD(260, 0.05), 0.35, r); }, 783);
  for (let k = 0; k < 2; k++) b[`page${k}`] = one(0.6, (x, r, sr) => { puff(x, sr, 0, 0.4, swell(0.55, 2), [biquad('bp', 1700 + k * 300, 0.6, sr)], 0.8, r); paper(x, sr, 0.12, 0.42, swell(0.5, 2), 0.9, r, { density: 500 }); }, 784 + k);
  for (let k = 0; k < 4; k++) b[`quill${k}`] = one(0.2, (x, r, sr) => { const a = 0.05 + r() * 0.05; puff(x, sr, 0, a, swell(0.4), [biquad('bp', 3900 + r() * 900, 1.4, sr)], 1, r); puff(x, sr, a + 0.012, 0.06, swell(0.3), [biquad('bp', 3000 + r() * 700, 1.4, sr)], 0.7, r); strike(x, sr, 0, WOOD(900, 0.015), 0.12, r); }, 790 + k, 0.4);
  b.tear = one(0.7, (x, r, sr) => paper(x, sr, 0, 0.62, swell(0.75, 1.2), 1, r, { density: 2600, tone: 3700 }), 795);
  b.wax = one(0.9, (x, r, sr) => { for (let i = 0; i < 9; i++) puff(x, sr, 0.02 + i * 0.045 + r() * 0.02, 0.03, swell(0.2, 2), [biquad('bp', 500 + r() * 500, 2, sr)], 0.3, r); press(x, sr, 0.5, 0.6, r); strike(x, sr, 0.5, WOOD(560, 0.05), 0.5, r); paper(x, sr, 0.62, 0.2, swell(0.2, 2), 0.25, r, { density: 500, tone: 2100 }); }, 796); // drips, then the soft push
  b.stamp = one(0.75, (x, r, sr) => { press(x, sr, 0, 1, r); strike(x, sr, 0.004, WOOD(330, 0.09), 0.5, r); strike(x, sr, 0.002, WOOD(690, 0.07), 0.85, r); paper(x, sr, 0.16, 0.4, swell(0.15, 2), 0.13, r, { density: 700, tone: 2400 }); }, 797);
  b.curtain = one(1.6, (x, r, sr) => { puff(x, sr, 0, 1.5, swell(0.4), [biquad('bp', 900, 0.5, sr), biquad('lp', 2600, 0.7, sr)], 1, r); for (let i = 0; i < 14; i++) strike(x, sr, 0.1 + i * 0.085 + r() * 0.03, WOOD(980 + r() * 500, 0.03), 0.16, r); }, 798);
  b.gears = one(1.1, (x, r, sr) => { for (let i = 0; i < 13; i++) strike(x, sr, 0.02 + i * 0.078 + r() * 0.005, WOOD(i % 2 ? 1180 : 960, 0.04), 0.5 + 0.5 * Math.sin(i / 12 * Math.PI), r); }, 799);
  b.printing = one(1.0, (x, r, sr) => { for (const [t, f, a] of [[0, 240, 1], [0.17, 410, 0.5], [0.34, 240, 0.9], [0.51, 410, 0.5]]) { strike(x, sr, t, WOOD(f, 0.09), a, r); press(x, sr, t, a * 0.4, r); } paper(x, sr, 0.55, 0.4, swell(0.4, 2), 0.6, r); }, 800);
  b.wheeze = one(4, (x, r, sr) => { // a harmonium running out of wind: pitch and tone sag together
    const y = new Float32Array(x.length); for (const [m, a] of [[38, 1], [45, 0.8], [50, 0.9], [53, 0.8]]) { const f = hz(m), t = table(Array.from({ length: 24 }, (_, i) => softReed(i + 1, f * (i + 1)))); let p = r(); for (let i = 0; i < y.length; i++) { const u = i / y.length; p += f * 2 ** (-(u ** 2.2) * (3.4 + m % 3 * 0.5) / 12) / sr; y[i] += readTable(t, p) * a * Math.min(1, i / sr / 0.15) * (1 - u) ** 1.1; } }
    through(y, 'case', sr); const k = peak(y); for (let i = 0; i < y.length; i++) x[i] += y[i] / k; puff(x, sr, 0.4, 3.4, swell(0.55), [biquad('bp', 1100, 0.6, sr)], 0.22, r);
  }, 801); b.wheeze.f = hz(38);

  // Single sounds for the harbour
  for (let k = 0; k < 4; k++) b[`gull${k}`] = one(k === 3 ? 2.4 : 1.0 + k * 0.35, (x, r, sr) => {
    const calls = k === 3 ? 6 : 1 + k; let at = 0.02;
    for (let c = 0; c < calls; c++) {
      const d = k === 3 ? 0.26 - c * 0.015 : 0.42 - k * 0.06, f0 = 760 + r() * 160, up = 1.65 + r() * 0.2, n = Math.round(d * sr), s0 = Math.round(at * sr); let p = 0;
      for (let i = 0; i < n; i++) { const u = i / n, bend = u < 0.22 ? 1 + (up - 1) * Math.sin(u / 0.22 * Math.PI / 2) : up - (up - 0.92) * ((u - 0.22) / 0.78) ** 1.4; p += f0 * bend * (1 + 0.012 * Math.sin(TAU * 47 * i / sr)) / sr; const e = Math.min(1, u / 0.06) * (1 - u) ** 0.8; let v = 0; for (let h = 1; h < 8; h++) v += Math.sin(TAU * p * h) * [0, 0.55, 1, 0.75, 0.4, 0.3, 0.16, 0.08][h]; if (s0 + i < x.length) x[s0 + i] += (v + (r() * 2 - 1) * 0.35) * e * (1 - c * 0.09); }
      at += d + 0.05 + r() * 0.05;
    }
    run(x, biquad('lp', 5200, 0.7, sr), biquad('hp', 600, 0.7, sr));
  }, 810 + k);
  for (let k = 0; k < 2; k++) b[`creak${k}`] = one(1.4, (x, r, sr) => { let t = 0.03; while (t < 1.2) { strike(x, sr, t, [[310 + k * 60, 1, 0.035], [540, 0.7, 0.03], [890, 0.6, 0.02], [1500, 0.35, 0.012]], Math.sin(t / 1.25 * Math.PI) * (0.6 + r() * 0.4), r); t += 0.006 + 0.016 * Math.abs(Math.cos(t * 2.3 + k)) + r() * 0.002; } }, 820 + k); // rope and timber sticking and slipping
  for (let k = 0; k < 3; k++) b[`mug${k}`] = one(0.4, (x, r, sr) => { strike(x, sr, 0, [[1650 + k * 210, 1, 0.16], [2720 + k * 160, 0.6, 0.1], [4300, 0.4, 0.06]], 1, r); strike(x, sr, 0.01, WOOD(300, 0.06), 0.5, r); }, 830 + k);
  for (let k = 0; k < 3; k++) b[`crate${k}`] = one(0.5, (x, r, sr) => { strike(x, sr, 0, WOOD(170 + k * 45, 0.12), 1, r); strike(x, sr, 0.09 + k * 0.02, WOOD(240 + k * 30, 0.08), 0.5, r); puff(x, sr, 0, 0.05, fall(2), [biquad('lp', 1200, 0.7, sr)], 0.5, r); }, 840 + k);
  b.owl = one(1.7, (x, r, sr) => { for (const [t, d] of [[0.02, 0.28], [0.52, 0.16], [0.74, 0.8]]) { let p = 0; const n = Math.round(d * sr), s = Math.round(t * sr); for (let i = 0; i < n; i++) { const u = i / n; p += 372 * (1 + 0.05 * Math.sin(u * Math.PI) - 0.03 * u) / sr; x[s + i] += (Math.sin(TAU * p) + 0.12 * Math.sin(TAU * 2 * p) + (r() - 0.5) * 0.1) * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.7; } } run(x, biquad('lp', 1400, 0.7, sr)); }, 850);
}

// ---------- Beds: noise loops that wrap round, so they join by construction ----------
const wrapAdd = (x, y, at) => { for (let i = 0; i < y.length; i++) x[(at + i) % x.length] += y[i]; };
const noiseLoop = (n, r) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; };
const bed = (sr, ch, k) => { const s = Math.sqrt(ch.reduce((a, c) => a + kRms(c, 0, c.length, sr) ** 2, 0) / ch.length); ch.forEach((c) => scale(c, k / s)); return { sr, ch, loop: [0, ch[0].length] }; };
function sea(sec, waves, seed) {
  const sr = 16000, n = Math.round(sec * sr), r = rng(seed), ch = [0, 1].map(() => scale(runLoop(noiseLoop(n, r), biquad('lp', 260, 0.6, sr), biquad('hp', 60, 0.6, sr)), 0.9));
  for (let w = 0; w < waves; w++) {
    const at = Math.round((w + 0.25 + r() * 0.5) / waves * n), len = 6 + r() * 2.5, big = 0.6 + r() * 0.4, side = 0.3 + r() * 0.4;
    ch.forEach((c, k) => { const y = new Float32Array(Math.round(len * sr)); let lo = 0, a = 0, h = 0; const pan = Math.sqrt(k ? side : 1 - side);
      for (let i = 0; i < y.length; i++) { const u = i / y.length, v = r() * 2 - 1, open = u < 0.38 ? 0.02 + 0.2 * (u / 0.38) ** 2 : 0.22 * (1 - (u - 0.38) / 0.62) ** 1.5 + 0.02; a += (v - a) * open; lo += (a - lo) * open * 1.4; h += (v - h) * 0.5; const e = u < 0.38 ? (u / 0.38) ** 2 : ((1 - u) / 0.62) ** 1.7, wash = u > 0.36 ? Math.min(1, (u - 0.36) / 0.05) * ((1 - u) / 0.64) ** 2.6 : 0; y[i] = (lo * e * 1.6 + (v - h) * wash * 0.055) * big * pan; }
      wrapAdd(c, y, at); });
  }
  return bed(sr, ch, 0.05);
}
// Wordless talk: buzzing throats, syllables and moving vowels, heard from across a square.
function babble(sec, voices, seed, low, dark) {
  const sr = 16000, n = Math.round(sec * sr), r = rng(seed), ch = [new Float32Array(n), new Float32Array(n)], V = [[730, 1090], [270, 2290], [570, 840], [440, 1020], [530, 1840], [660, 1720]];
  for (let v = 0; v < voices; v++) {
    const f0 = (r() < 0.5 ? 118 : 205) * (0.85 + r() * 0.35) * low, side = 0.15 + r() * 0.7, loud = 0.4 + r() * 0.6; let t = r() * 2;
    while (t < sec - 0.1) {
      const words = 3 + Math.floor(r() * 9);
      for (let w = 0; w < words && t < sec - 0.1; w++) {
        const d = 0.09 + r() * 0.15, m = Math.round(d * sr), y = new Float32Array(m + 400), [a, c] = V[Math.floor(r() * 6)], F = [biquad('bp', a, 7, sr), biquad('bp', c, 9, sr)], f = f0 * (1.12 - 0.22 * w / words + r() * 0.12); let p = 0;
        for (let i = 0; i < y.length; i++) { p += f / sr; const saw = i < m ? (1 - 2 * (p % 1)) * Math.sin(Math.PI * i / m) ** 0.6 + (i < 260 ? (r() - 0.5) * 0.5 : 0) : 0; y[i] = F[0](saw) + F[1](saw) * 0.5; }
        ch.forEach((o, k) => { const g = loud * Math.sqrt(k ? side : 1 - side), s = Math.round(t * sr); for (let i = 0; i < y.length; i++) o[(s + i) % n] += y[i] * g; });
        t += d + 0.015 + r() * 0.04;
      }
      t += 0.4 + r() * 2.2;
    }
  }
  ch.forEach((c) => runLoop(c, biquad('lp', dark, 0.6, sr), biquad('hp', 140, 0.7, sr)));
  return bed(sr, ch, 0.05);
}
function rain(sec, seed) {
  const sr = 32000, n = Math.round(sec * sr), r = rng(seed), ch = [0, 1].map(() => { const x = scale(runLoop(noiseLoop(n, r), biquad('hp', 900, 0.5, sr), biquad('lp', 6500, 0.5, sr)), 0.1);
    for (let d = 0; d < sec * 75; d++) { const y = new Float32Array(1400), f = 900 + r() ** 2 * 4200; strike(y, sr, 0, [[f, 1, 0.012 + r() * 0.02], [f * 1.7, 0.4, 0.01]], 0.05 + r() ** 4 * 0.75); wrapAdd(x, y, Math.floor(r() * n)); } return x; });
  return bed(sr, ch, 0.05);
}
function lapping(sec, seed) { // water under a jetty, with a few distant crickets
  const sr = 16000, n = Math.round(sec * sr), r = rng(seed), ch = [0, 1].map(() => scale(runLoop(noiseLoop(n, r), biquad('lp', 200, 0.6, sr), biquad('hp', 60, 0.6, sr)), 0.25));
  for (let i = 0; i < sec * 1.6; i++) { const at = Math.floor(r() * n), side = r(), f = 260 + r() * 420, d = 0.18 + r() * 0.35, y = new Float32Array(Math.round(d * sr)); let p = 0; const g = biquad('bp', f * 1.6, 2.5, sr); for (let j = 0; j < y.length; j++) { const u = j / y.length; p += f * (1 + 0.5 * u) / sr; y[j] = (Math.sin(TAU * p) * 0.16 + g(r() * 2 - 1) * 0.5) * Math.sin(Math.PI * u) ** 2; } ch.forEach((c, k) => wrapAdd(c, scale(y.slice(), Math.sqrt(k ? side : 1 - side)), at)); }
  for (let v = 0; v < 2; v++) { const f = 4100 + v * 330, side = 0.2 + v * 0.6; for (let t = v * 0.4; t < sec - 0.5; t += 0.95 + r() * 1.1) for (let c = 0; c < 3; c++) { const y = new Float32Array(Math.round(0.035 * sr)); for (let j = 0; j < y.length; j++) y[j] = Math.sin(TAU * f * j / sr) * Math.sin(Math.PI * j / y.length) * 0.022; ch.forEach((x, k) => wrapAdd(x, scale(y.slice(), Math.sqrt(k ? side : 1 - side)), Math.round((t + c * 0.055) * sr))); } }
  return bed(sr, ch, 0.05);
}

// ---------- A small hall: separate early reflections, then a tail whose treble dies first ----------
export function hall(sr) {
  const r = rng(77), n = Math.round(sr * 0.98), bands = [[250, 0.7, 'lp', 1.15, 0.5], [900, 0.6, 'bp', 1.15, 1], [2600, 0.6, 'bp', 0.9, 0.8], [6000, 0.6, 'bp', 0.5, 0.45]];
  const ch = [0, 1].map((k) => {
    const x = new Float32Array(n);
    for (const [f, q, type, t60, g] of bands) { const flt = biquad(type, f, q, sr); for (let i = 0; i < n; i++) { const t = i / sr; x[i] += flt(r() * 2 - 1) * g * Math.exp(-6.91 * t / t60) * Math.min(1, Math.max(0, (t - 0.014) / 0.03)); } }
    let e = 0; for (const v of x) e += v * v; scale(x, 0.9 / Math.sqrt(e));
    for (const [ms, a] of [[11, 0.3], [17, -0.24], [23, 0.2], [31, 0.17], [38, -0.14], [47, 0.12], [59, 0.1]]) x[Math.round((ms * (k ? 1.07 : 0.96) + r()) / 1000 * sr)] += a;
    const z = Math.round(sr * 0.3); for (let i = 0; i < z; i++) x[n - 1 - i] *= (i / z) ** 2;
    return x;
  });
  return { sr, ch };
}

const LISTS = { fiddle: [fiddle, 57, 81, 4], cello: [cello, 47, 67, 4], ens: [ensemble, 38, 73, 5], conc: [concertina, 55, 83, 4], harm: [harmonium, 38, 73, 5] };
const list = (name) => { const [make, lo, hi, step] = LISTS[name], b = {}; for (let m = lo; m <= hi; m += step) b[`${name}:${m}`] = make(m); return b; };
// In the order the game needs them: the pen and the buttons first, then the band, then the harbour.
export const bakeParts = (hallRate = 48000) => [
  ['effects', () => { const b = { hall: hall(hallRate) }; effects(b); return b; }],
  ['plucked', () => { const b = {};
    for (let m = 36; m <= 86; m += 5) b[`pizz:${m}`] = pluck(m, { ring: Math.max(0.45, 1.5 - (m - 36) * 0.022), soft: 0.16 + (m - 36) * 0.009, nail: 0.12 + (m - 36) * 0.004, body: m < 55 ? 'cello' : 'violin' }, 600 + m);
    for (let m = 50; m <= 86; m += 6) b[`harp:${m}`] = pluck(m, { ring: Math.max(1.3, 3 - (m - 50) * 0.045), soft: 0.4, place: 0.3, body: 'harp' }, 650 + m);
    return b; }],
  ['reeds', () => ({ ...list('conc'), ...list('harm') })],
  ['strings', () => ({ ...list('fiddle'), ...list('cello'), ...list('ens') })],
  ['sea', () => ({ seaA: sea(17.3, 3, 901), seaB: sea(23.9, 3, 902) })],
  ['town', () => ({ market: babble(13.7, 13, 903, 1, 2600), tavern: babble(11.3, 9, 904, 0.85, 1100), rain: rain(7.9, 905), night: lapping(14.9, 906) })],
];
export const bake = (hallRate) => Object.assign({}, ...bakeParts(hallRate).map(([, make]) => make()));
