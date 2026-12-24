// The orchestra: steel comb, gut strings, wooden bars, bellows and reeds, bells, and the clock's own works.
import { rng, buf, mode, modes, biquad, body, puff, peak, ends, filter, TAU, loop, noise } from './dsp.js';
import { hz } from './score.js';
const SR = 32000;
const CASE = [[290, 5, 0.5], [520, 6, 0.4], [870, 6, 0.3], [1430, 7, 0.2]]; // resonances of a small pine box

// Comb tine: a clamped-free steel bar (modes 1 : 6.27 : 17.55) plucked by a pin. The damper brushes it just before.
function tine(m, hard, seed) {
  const f = hz(m), r = rng(seed), T = 3.4 * (784 / f) ** 0.55, b = buf(SR, Math.min(3, T * 0.8)), o = b.ch[0], v = () => 0.85 + r() * 0.3, at = 0.004;
  mode(o, SR, at, f, 1, T); mode(o, SR, at, f * 1.0009, 0.35, T * 0.7); // the comb couples each tine weakly to itself
  modes(o, SR, at, f, [[2.003, 0.055 * v(), T * 0.35], [3.01, 0.02 * v(), T * 0.2], [6.267, (hard ? 0.32 : 0.09) * v(), 0.4], [17.55, hard ? 0.05 : 0.008, 0.09]]);
  const k = buf(SR, 0.06); puff(k.ch[0], SR, r, 0, 0.012, hard ? 0.5 : 0.16, { lo: 900, hi: 7500, rise: 0.3 }); body(k, CASE, 0.35); for (let i = 0; i < k.ch[0].length; i++) o[i] += k.ch[0][i];
  mode(o, SR, at, 310 + r() * 30, hard ? 0.09 : 0.04, 0.09); mode(o, SR, at, 640 + r() * 40, hard ? 0.05 : 0.02, 0.06); // the box it is screwed to
  return ends(peak(b, 0.8), 0.001, 0.35);
}
// Gut string: stiff-string partials, weighted by where the finger plucks, in two planes that die at different speeds.
function string(m, seed) {
  const f = hz(m), r = rng(seed), T = 3.2 * (110 / f) ** 0.45, b = buf(SR, Math.min(3, T * 0.85)), o = b.ch[0], B = 0.00012, pos = 0.19 + r() * 0.03;
  for (let n = 1; n < 60; n++) {
    const fn = f * n * Math.sqrt(1 + B * n * n); if (fn > 7000) break;
    const a = Math.sin(n * Math.PI * pos) / n * Math.exp(-fn / 2600) * (0.9 + r() * 0.2), t = 1 / (1 / T + fn * fn * 5e-7 + fn * 6e-4);
    mode(o, SR, 0, fn, a, t); mode(o, SR, 0, fn * 1.0007, a * 0.4, t * 1.8);
  }
  puff(o, SR, r, 0, 0.018, 0.12, { lo: 300, hi: 3200, rise: 0.15 });
  return ends(peak(body(b, [[105, 3, 0.5], [212, 4, 0.55], [405, 5, 0.35], [760, 5, 0.25]]), 0.8), 0.002, 0.3);
}
// Wooden bar over a tube, modes tuned 1 : 4 : 10 as a marimba maker does, struck with a hard-felt mallet.
function woodbar(m, seed) {
  const f = hz(m), r = rng(seed), T = 1.05 * (196 / f) ** 0.6, b = buf(SR, Math.min(1.3, T * 1.2)), o = b.ch[0];
  modes(o, SR, 0, f, [[1, 1, T], [1.002, 0.3, T * 0.6], [3.98, 0.3, T * 0.28], [10.1, 0.12, T * 0.09], [6.3, 0.04, 0.05]]);
  puff(o, SR, r, 0, 0.014, 0.4, { lo: 180, hi: 2600, rise: 0.12 }); mode(o, SR, 0, 480 + r() * 60, 0.08, 0.05);
  return ends(peak(b, 0.8), 0.001, 0.06);
}
// Free reed on a bellows. Two tongues beat slowly; the breath that drives them leaks past. Loops after two seconds.
function reed(m, { sly = false, seed = 1 } = {}) {
  const sec = 2, snap = (f) => Math.round(f * sec) / sec, f = snap(hz(m)), det = snap(hz(m) * 1.0035) - f || 0.5, r = rng(seed), b = buf(SR, sec), o = b.ch[0];
  const F = sly ? [[480, 130, 1.5], [1180, 260, 0.9], [2500, 500, 0.25]] : [[620, 330, 0.8], [1500, 600, 0.35], [2900, 900, 0.12]];
  for (const [d, g] of sly ? [[0, 1]] : [[0, 1], [det, 0.7]]) for (let k = 1; k * f < 6500; k++) {
    const fk = k * (f + d), form = F.reduce((s, [c, w, a]) => s + a * Math.exp(-(((fk - c) / w) ** 2)), 0.25 / (1 + (fk / 1400) ** 2)), a = g * form / k ** (sly ? 0.55 : 0.9) * (sly && k % 2 === 0 ? 0.45 : 1) * (0.9 + r() * 0.2), ph = k * k * 0.9 + d * 3, w = TAU * fk / SR;
    let s1 = Math.sin(ph - w), s2 = Math.sin(ph - 2 * w); const c = 2 * Math.cos(w); for (let i = 0; i < o.length; i++) { const y = c * s1 - s2; s2 = s1; s1 = y; o[i] += a * y; }
  }
  peak(b, 1); const air = filter(noise(buf(SR, sec + 0.3), r), ['bp', 1700, 0.6], ['hp', 350, 0.7]); loop(air, 0.3); peak(air, sly ? 0.05 : 0.075);
  for (let i = 0; i < o.length; i++) o[i] += air.ch[0][i] * (0.75 + 0.25 * Math.sin(TAU * f * i / SR)); // the tongue chops the air it passes
  peak(b, 0.7); return { ...b, root: f + (sly ? 0 : det * 0.4), loop: true };
}
// Cast bell: hum, prime, minor third, fifth, octave and upward. Each partial is a close pair, so it throbs.
function bell(f, size, seed) {
  const r = rng(seed), b = buf(SR, size * 5), o = b.ch[0];
  for (const [k, a, t] of [[0.5, 0.5, 7], [1, 0.55, 5], [1.19, 0.5, 3.6], [1.5, 0.22, 2.4], [2, 0.8, 3], [2.52, 0.25, 1.5], [3.01, 0.35, 1.3], [4.1, 0.24, 0.8], [5.43, 0.16, 0.45], [6.8, 0.1, 0.3], [8.2, 0.06, 0.2]])
    for (const s of [-1, 1]) mode(o, SR, 0.001, f * k * (1 + s * (0.0004 + r() * 0.0005)), a * (s > 0 ? 0.6 : 1), t * size);
  puff(o, SR, r, 0, 0.02, 0.5, { lo: 700, hi: 5000, rise: 0.05 });
  return ends(peak(b, 0.85), 0.001, size * 1.5);
}
// Unpitched pieces: [frequency, level, ring time] lists for a knocked body, plus contact noise.
export function knock(sr, sec, seed, list, hit, extra) { const r = rng(seed), b = buf(sr, sec), o = b.ch[0]; for (const [f, a, t] of list) mode(o, sr, 0.001, f * (0.985 + r() * 0.03), a, t); if (hit) puff(o, sr, r, 0, hit[0], hit[1], { lo: hit[2], hi: hit[3], rise: 0.08 }); extra?.(o, r); return ends(peak(b, 0.8), 0.0005, Math.min(0.03, sec / 4)); }
const pawl = (o, sr, r, at, g) => { mode(o, sr, at, 1750 + r() * 350, 0.5 * g, 0.022); mode(o, sr, at, 3300 + r() * 500, 0.35 * g, 0.014); mode(o, sr, at, 620 + r() * 60, 0.6 * g, 0.05); mode(o, sr, at, 940 + r() * 60, 0.3 * g, 0.04); puff(o, sr, r, at, 0.006, 0.6 * g, { lo: 900, hi: 7000, rise: 0.1 }); };
export function ratchet(sr, clicks, seed, level = 0.7) { const r = rng(seed), b = buf(sr, clicks.at(-1) + 0.12); clicks.forEach((t, i) => pawl(b.ch[0], sr, r, t, 0.65 + 0.35 * Math.sin(i * 2.1) ** 2)); return ends(peak(b, level), 0.0005, 0.02); }
const steps = (n, gap) => { let t = 0; return Array.from({ length: n }, (_, i) => { const a = t; t += gap(i / n); return a; }); };

export function hall(sr, sec) { // about forty seats: eight early echoes off wood and plaster, then a tail that loses its treble first
  const b = buf(sr, sec, 2), r = rng(77);
  b.ch.forEach((c, s) => { let l1 = 0, l2 = 0; for (let i = 0; i < c.length; i++) { const t = i / sr, x = r() * 2 - 1; l1 += (x - l1) * 0.09; l2 += (x - l2) * 0.42; c[i] = (l1 * 1.5 * Math.exp(-6.9 * t / (sec * 1.05)) + (l2 - l1) * 0.6 * Math.exp(-6.9 * t / (sec * 0.6))) * Math.min(1, (t / 0.02) ** 2); }
    for (const [ms, g] of [[7, 0.6], [11.3, -0.5], [16.1, 0.45], [21.7, 0.4], [27.9, -0.32], [34.1, 0.28], [43, 0.2], [55, -0.15]]) { const i0 = Math.round((ms + (s ? 1.7 : 0) + r()) * sr / 1000); for (let k = 0; k < 12; k++) c[i0 + k] += g * Math.exp(-k / 3); } });
  filter(b, ['hp', 140, 0.7]); return ends(b, 0, 0.1);
}

export function orchestra(bank, phone = false) { // a phone gets fewer, further-stretched notes
  const k = phone ? 2 : 1;
  for (let m = 74; m <= 98; m += 3 * k) { bank[`box${m}`] = { ...tine(m, true, m), root: hz(m) }; bank[`soft${m}`] = { ...tine(m, false, m + 200), root: hz(m) }; }
  for (let m = 31; m <= 82; m += 3 * k) bank[`string${m}`] = { ...string(m, m), root: hz(m) };
  for (let m = 36; m <= 84; m += 4) bank[`wood${m}`] = { ...woodbar(m, m), root: hz(m) };
  for (let m = 43; m <= 83; m += 5) bank[`reed${m}`] = reed(m, { seed: m });
  for (let m = 43; m <= 79; m += 6) bank[`sly${m}`] = reed(m, { sly: true, seed: m });
  bank.bell67 = { ...bell(hz(67), 1, 3), root: hz(67) }; bank.ding91 = { ...bell(hz(91), 0.42, 4), root: hz(91) };
  const K = 44100, P = (n, ...a) => { bank[n] = knock(K, ...a); };
  P('tick', 0.09, 1, [[2350, 0.5, 0.03], [3720, 0.35, 0.02], [5600, 0.2, 0.012], [690, 0.5, 0.05], [1120, 0.3, 0.035]], [0.004, 0.5, 1200, 9000]);
  P('tock', 0.1, 2, [[1720, 0.5, 0.032], [2900, 0.3, 0.02], [430, 0.7, 0.06], [810, 0.35, 0.04]], [0.005, 0.45, 800, 7000]);
  P('block', 0.2, 3, [[860, 1, 0.12], [1330, 0.4, 0.07], [2470, 0.25, 0.035]], [0.004, 0.5, 500, 5000]);
  P('blockhi', 0.16, 4, [[1240, 1, 0.09], [1930, 0.4, 0.05], [3480, 0.22, 0.03]], [0.003, 0.5, 700, 6000]);
  P('crate', 0.45, 5, [[74, 1, 0.34], [118, 0.6, 0.22], [187, 0.4, 0.14], [312, 0.22, 0.08], [540, 0.12, 0.05]], [0.02, 0.5, 60, 1400]);
  P('skin', 0.8, 6, [[62, 1, 0.7], [99, 0.45, 0.4], [142, 0.4, 0.28], [201, 0.32, 0.2], [334, 0.2, 0.1]], [0.03, 0.45, 60, 900]);
  P('brush', 0.16, 7, [], null, (o, r) => { for (let i = 0; i < 26; i++) puff(o, K, r, 0.004 + (i / 26) ** 1.4 * 0.11 + r() * 0.004, 0.012, Math.sin(i / 26 * Math.PI) * 0.6 + 0.1, { lo: 2600, hi: 8200, rise: 0.2 }); });
  P('coin', 0.5, 8, [[3110, 0.6, 0.35], [4270, 0.5, 0.28], [5890, 0.35, 0.2], [7630, 0.2, 0.12], [9350, 0.1, 0.08]], [0.002, 0.4, 2000, 9000]);
  P('coin2', 0.45, 9, [[2790, 0.6, 0.3], [3930, 0.55, 0.26], [5410, 0.3, 0.17], [8120, 0.18, 0.1]], [0.002, 0.4, 2000, 9000]);
  P('cog', 0.3, 10, [[205, 0.9, 0.16], [388, 0.5, 0.1], [655, 0.3, 0.07], [1480, 0.14, 0.05], [2260, 0.1, 0.06]], [0.012, 0.4, 150, 3000]);
  bank.ratchet = ratchet(K, steps(8, () => 0.0625), 11); bank.wind = ratchet(K, steps(14, (u) => 0.055 + 0.05 * u), 12); bank.slip = ratchet(K, steps(17, (u) => 0.09 - 0.074 * u), 13);
}
