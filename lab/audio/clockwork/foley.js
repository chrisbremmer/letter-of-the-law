// Interface sounds in wood, paper and wax, and the harbour's weather and people.
import { rng, buf, mode, biquad, filter, puff, peak, rms, ends, loop, noise, mix, TAU } from './dsp.js';
import { knock, ratchet } from './instruments.js';
const K = 44100;
// Paper: many small creases, each a click ringing in a stiff sheet, over the hiss of one surface on another.
function paper(sec, seed, { creases, hiss, shape, lo = 900, hi = 9000 }) {
  const r = rng(seed), b = buf(K, sec), o = b.ch[0]; puff(o, K, r, 0, sec * 0.95, hiss, { lo, hi: hi * 0.8, rise: 0.35, fall: 1.4 });
  for (let i = 0; i < creases; i++) { const u = r(), at = shape(u) * sec * 0.9; puff(o, K, r, at, 0.003 + r() * 0.009, (0.25 + r() ** 3) * 0.8, { lo: lo * (0.8 + r()), hi: hi * (0.5 + r() * 0.5), rise: 0.1, q: 1.2 }); mode(o, K, at, 260 + r() * 500, 0.04 * r(), 0.02); }
  return ends(peak(b, 0.7), 0.002, 0.04);
}
const add = (b, f) => { f(b.ch[0], rng(b.ch[0].length)); return ends(peak(b, 0.75), 0.0005, 0.03); };
export function foley(bank) {
  bank.uiPress = knock(K, 0.12, 31, [[540, 1, 0.055], [910, 0.4, 0.035], [1710, 0.2, 0.02]], [0.004, 0.4, 400, 4500]);
  bank.uiHover = knock(K, 0.05, 32, [[1480, 0.6, 0.02], [2300, 0.3, 0.014]], [0.003, 0.4, 1200, 6500]);
  bank.uiLatch = add(knock(K, 0.2, 33, [[760, 0.6, 0.04]], [0.004, 0.4, 600, 5000]), (o, r) => { mode(o, K, 0.07, 410, 1, 0.07); mode(o, K, 0.07, 1190, 0.4, 0.035); puff(o, K, r, 0.07, 0.005, 0.6, { lo: 400, hi: 5000, rise: 0.1 }); });
  bank.uiDeny = add(buf(K, 0.36), (o, r) => { for (const [t, f] of [[0, 210], [0.13, 178]]) { mode(o, K, t, f, 1, 0.1); mode(o, K, t, f * 2.4, 0.4, 0.05); puff(o, K, r, t, 0.012, 0.5, { lo: 120, hi: 1500, rise: 0.1 }); } });
  bank.uiKey = knock(K, 0.07, 34, [[980, 0.6, 0.026], [1730, 0.3, 0.016], [390, 0.4, 0.03]], [0.004, 0.5, 800, 6000]);
  bank.paperOpen = paper(0.42, 35, { creases: 34, hiss: 0.3, shape: (u) => u ** 0.8 });
  bank.paperClose = paper(0.3, 36, { creases: 22, hiss: 0.34, shape: (u) => u ** 1.6, lo: 700, hi: 6500 });
  bank.paperTurn = add(paper(0.62, 37, { creases: 30, hiss: 0.5, shape: (u) => u, lo: 600 }), (o, r) => puff(o, K, r, 0.44, 0.06, 1, { lo: 250, hi: 3500, rise: 0.15 }));
  bank.quill = add(buf(K, 0.34), (o, r) => { for (const [t, l, g] of [[0, 0.09, 0.8], [0.1, 0.05, 0.6], [0.17, 0.13, 1]]) for (let i = 0; i < l * 900; i++) puff(o, K, r, t + i / 900 + r() * 0.0006, 0.0016, g * (0.3 + r() * 0.7) * Math.sin((i / (l * 900)) * Math.PI), { lo: 2100, hi: 7800, rise: 0.2 }); });
  bank.waxDrip = add(buf(K, 0.3), (o, r) => { mode(o, K, 0, 300, 0.7, 0.05); mode(o, K, 0.012, 460, 0.5, 0.05); puff(o, K, r, 0.01, 0.25, 0.16, { lo: 2500, hi: 9000, rise: 0.08, fall: 3 }); });
  bank.waxPress = add(buf(K, 0.5), (o, r) => { puff(o, K, r, 0, 0.16, 0.5, { lo: 140, hi: 1100, rise: 0.5, fall: 1.2 }); for (let i = 0; i < 16; i++) mode(o, K, 0.02 + r() * 0.2, 280 + r() * 520, 0.13 * r(), 0.03); for (let i = 0; i < 12; i++) puff(o, K, r, 0.05 + r() * 0.3, 0.003, 0.2 * r(), { lo: 1800, hi: 7000, rise: 0.1 }); });
  bank.stamp = add(buf(K, 0.7), (o, r) => { for (const [f, a, t] of [[66, 0.9, 0.36], [104, 0.8, 0.26], [171, 0.8, 0.18], [296, 0.75, 0.12], [610, 0.5, 0.07], [1130, 0.25, 0.04]]) mode(o, K, 0.001, f, a, t); puff(o, K, r, 0, 0.025, 0.9, { lo: 60, hi: 2400, rise: 0.05 }); });
  bank.press = add(buf(K, 0.5), (o, r) => { for (const [f, a, t] of [[92, 1, 0.2], [148, 0.6, 0.14], [417, 0.3, 0.07], [1210, 0.15, 0.06]]) mode(o, K, 0.17, f, a, t); puff(o, K, r, 0, 0.17, 0.25, { lo: 500, hi: 3200, rise: 0.8 }); puff(o, K, r, 0.17, 0.02, 0.8, { lo: 100, hi: 3000, rise: 0.05 }); });
  bank.drawer = add(buf(K, 0.62), (o, r) => { for (let i = 0; i < 60; i++) puff(o, K, r, i * 0.0055 + r() * 0.002, 0.007, 0.2 + 0.15 * r(), { lo: 180, hi: 1300, rise: 0.2 }); for (const [f, a, t] of [[131, 1, 0.18], [243, 0.6, 0.12], [588, 0.3, 0.06]]) mode(o, K, 0.35, f, a, t); puff(o, K, r, 0.35, 0.015, 0.7, { lo: 150, hi: 2500, rise: 0.05 }); });
  bank.spin = ratchet(K, Array.from({ length: 24 }, (_, i) => 0.05 * i + 0.0021 * i * i), 38, 0.6);
}

// Sea: a low body, and separate waves that swell, break and drain away over shingle. Waves wrap round the loop.
function sea() {
  const sr = 24000, sec = 23, r = rng(51), b = loop(filter(noise(buf(sr, sec + 2, 2), r), ['lp', 190, 0.6], ['hp', 45, 0.7]), 2); rms(b, 0.5);
  const n = b.ch[0].length, swell = [new Float32Array(n), new Float32Array(n)];
  for (const [at, len, g, pan] of [[0.8, 5.6, 1, -0.4], [6.3, 4.6, 0.6, 0.5], [10.2, 6.4, 0.95, 0.15], [15.6, 4.9, 0.7, -0.55], [19.1, 5.8, 0.85, 0.4]]) for (let i = 0; i < len * sr; i++) { const u = i / (len * sr), e = g * (u < 0.32 ? (u / 0.32) ** 2.4 : ((1 - u) / 0.68) ** 1.9), j = (Math.round(at * sr) + i) % n; swell[0][j] += e * (1 - pan * 0.5); swell[1][j] += e * (1 + pan * 0.5); }
  const w = noise(buf(sr, sec, 2), r); w.ch.forEach((c, s) => { let y = 0; const hp = biquad('hp', 320, 0.6, sr); for (let i = -4000; i < n; i++) { const k = (i + n) % n, e = swell[s][k]; y += (c[k] - y) * (0.05 + 0.3 * Math.min(1, e)); const v = hp(y) * e; if (i >= 0) c[i] = v; } });
  b.ch.forEach((c, s) => { for (let i = 0; i < n; i++) c[i] *= 0.55 + 0.45 * Math.min(1, swell[s][i]); }); rms(b, 0.09); rms(w, 0.09); return rms(mix(b, w), 0.12);
}
// A crowd with no words: glottal pulses through moving vowel formants, a dozen people at different distances.
function crowd(seed, people, { lp, sec = 17, laugh = 0 }) {
  const sr = 16000, x = 1.2, b = buf(sr, sec + x, 2), r = rng(seed), V = [[690, 1100], [460, 1800], [310, 2200], [520, 920], [360, 780], [610, 1480]], n = b.ch[0].length;
  for (let v = 0; v < people; v++) {
    const low = v % 2, f0 = low ? 98 + r() * 45 : 170 + r() * 75, pan = r(), far = 0.35 + r() * 0.65; let i = Math.floor(r() * sr * 1.5), ph = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, F1 = 500, F2 = 1500;
    while (i < n) {
      const ha = r() < laugh, count = ha ? 4 + Math.floor(r() * 4) : 3 + Math.floor(r() * 9), tune = ha ? 1.35 : 0.9 + r() * 0.22;
      for (let s = 0; s < count && i < n; s++) {
        const [a, c] = ha ? V[0] : V[Math.floor(r() * V.length)], len = Math.floor(sr * (ha ? 0.17 : 0.1 + r() * 0.14)), g = (0.5 + r() * 0.5) * far, hiss = ha ? 0.5 : r() < 0.35 ? 0.3 : 0.03, open = ha ? 0.55 : 1;
        for (let k = 0; k < len && i < n; k++, i++) {
          const u = k / len, f = f0 * tune * (1.1 - 0.2 * (s + u) / count); ph += f / sr; if (ph > 1) ph--;
          const e = u < open ? Math.sin(Math.PI * u / open) ** 0.7 * g : 0, src = ((ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) - 0.63 : -0.3) + (r() - 0.5) * hiss * (u < 0.25 ? 3 : 0.6)) * e;
          if ((i & 15) === 0) { F1 += (a - F1) * 0.035; F2 += (c - F2) * 0.035; } const o1 = src + 1.93 * Math.cos(TAU * F1 / sr) * y1 - 0.9312 * y2, o2 = src + 1.91 * Math.cos(TAU * F2 / sr) * z1 - 0.912 * z2; y2 = y1; y1 = o1; z2 = z1; z1 = o2;
          const w = o1 * 0.08 + o2 * 0.05; b.ch[0][i] += w * (1 - pan * 0.8); b.ch[1][i] += w * (0.2 + pan * 0.8);
        }
      }
      i += Math.floor(sr * (0.3 + r() * 2));
    }
  }
  return rms(loop(filter(b, ['hp', 160, 0.7], ['lp', lp, 0.6]), x), 0.1);
}
function rain() { // a fine hiss, and drops that each find a slate, a barrel or a puddle
  const sr = 24000, sec = 13, r = rng(61), b = filter(noise(buf(sr, sec + 1, 2), r), ['hp', 900, 0.5], ['lp', 7000, 0.5]); rms(b, 0.05);
  for (let i = 0; i < 520; i++) { const c = b.ch[i % 2], t = r() * (sec + 0.8), g = 0.05 + 0.3 * r() ** 4, kind = r(), f = kind < 0.6 ? 1500 + r() * 2600 : kind < 0.85 ? 420 + r() * 500 : 900 + r() * 500; mode(c, sr, t, f, g, kind < 0.6 ? 0.02 : 0.06); puff(c, sr, r, t, 0.004, g, { lo: 800, hi: 9000, rise: 0.1 }); }
  return rms(loop(b, 1), 0.1);
}
function nightAir() { // crickets in the wall, each with its own rate, over still air
  const sr = 24000, sec = 19, r = rng(71), b = buf(sr, sec, 2), n = b.ch[0].length;
  for (const [f, rate, pan, g] of [[4150, 1.37, 0.15, 1], [4480, 1.13, 0.85, 0.7], [3890, 0.79, 0.55, 0.5]]) { const count = Math.round(sec * rate); for (let c = 0; c < count; c++) { if (r() < 0.12) continue; const t0 = (c + r() * 0.08) / count * sec, lvl = g * (0.7 + r() * 0.3); for (let p = 0; p < 3; p++) { const s = Math.round((t0 + p * 0.042) * sr), len = Math.round(0.03 * sr); for (let i = 0; i < len; i++) { const y = Math.sin(TAU * f * (1 - 0.01 * i / len) * i / sr) * Math.sin(Math.PI * i / len) ** 2 * (0.7 + 0.3 * Math.sin(i * 0.35)) * lvl; b.ch[0][(s + i) % n] += y * (1 - pan); b.ch[1][(s + i) % n] += y * pan; } } } }
  rms(b, 0.02); const air = rms(loop(filter(noise(buf(sr, sec + 1.5, 2), r), ['bp', 380, 0.4]), 1.5), 0.05); return rms(mix(b, air), 0.06);
}
function gull(kind) {
  const sr = 32000, r = rng(80 + kind), long = kind === 0, cries = long ? [[0, 0.7, 1]] : Array.from({ length: 3 + kind }, (_, i) => [i * 0.26, 0.22 - i * 0.012, 1 - i * 0.12]), b = buf(sr, cries.at(-1)[0] + cries.at(-1)[1] + 0.1), o = b.ch[0];
  for (const [at, len, g] of cries) { let ph = 0; const base = (long ? 800 : 880) * (0.96 + r() * 0.08) * (0.86 + g * 0.14); for (let i = 0; i < len * sr; i++) {
    const u = i / (len * sr), f = base * (u < 0.2 ? 0.76 + 0.62 * Math.sin(u / 0.2 * Math.PI / 2) : 1.38 - 0.52 * ((u - 0.2) / 0.8) ** 1.3) * (1 + 0.006 * (r() - 0.5)); ph += TAU * f / sr; let s = 0; for (let k = 1; k <= 7; k++) s += Math.sin(ph * k) * (0.22 / k + Math.exp(-(((f * k - 2500) / 1000) ** 2)));
    s += (r() - 0.5) * 0.35; const e = Math.min(1, u / 0.05) * Math.min(1, (1 - u) / 0.4), rough = 1 - 0.4 * Math.exp(-(((u - 0.35) / 0.2) ** 2)) * (0.5 + 0.5 * Math.sin(TAU * 58 * i / sr)); o[Math.floor(at * sr) + i] += s * e * rough * g; } }
  return ends(peak(b, 0.7), 0.002, 0.04);
}
function creak() { // a hull leaning on its rope: stick and slip, exciting wet oak
  const sr = 32000, r = rng(90), b = buf(sr, 1.3), o = b.ch[0]; let t = 0.02; while (t < 1.1) { const u = t / 1.1, g = Math.sin(Math.PI * u); mode(o, sr, t, 330 + 60 * u, 0.4 * g, 0.03); mode(o, sr, t, 780 + 90 * u, 0.3 * g, 0.02); mode(o, sr, t, 1650, 0.12 * g, 0.012); t += 1 / (34 + 38 * Math.sin(Math.PI * u * 0.8)) * (0.85 + r() * 0.3); } return ends(peak(b, 0.6), 0.005, 0.1);
}
export function weather(bank) {
  Object.assign(bank, { sea: sea(), market: crowd(52, 14, { lp: 2900 }), tavern: crowd(53, 9, { lp: 950, sec: 15, laugh: 0.22 }), rain: rain(), night: nightAir(), gull0: gull(0), gull1: gull(1), gull2: gull(2), creak: creak() });
  bank.halyard = knock(32000, 0.7, 54, [[1190, 0.6, 0.5], [2760, 0.4, 0.3], [4310, 0.2, 0.16], [505, 0.2, 0.1]], [0.003, 0.3, 900, 6000]);
  bank.mug = knock(32000, 0.25, 55, [[1020, 0.6, 0.12], [2240, 0.4, 0.08], [190, 0.8, 0.09]], [0.006, 0.4, 200, 4000]);
  bank.hammer = knock(32000, 0.35, 56, [[640, 0.7, 0.1], [2050, 0.5, 0.2], [3370, 0.25, 0.12], [160, 0.5, 0.1]], [0.005, 0.5, 300, 5000]);
}
