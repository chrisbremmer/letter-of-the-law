// Every sound is computed here, once, in a worker. No DOM and no Web Audio, so node can run and inspect it too.
const TAU = Math.PI * 2;
function rng(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const buf = (sr, sec, ch = 1) => ({ sr, ch: Array.from({ length: ch }, () => new Float32Array(Math.round(sr * sec))) });
function level(b, peak) { let m = 1e-9; for (const c of b.ch) for (const v of c) m = Math.max(m, Math.abs(v)); for (const c of b.ch) for (let i = 0; i < c.length; i++) c[i] *= peak / m; return b; }
function loudness(b, rms) { let s = 0, n = 0; for (const c of b.ch) for (const v of c) { s += v * v; n++; } const k = rms / Math.sqrt(s / n); for (const c of b.ch) for (let i = 0; i < c.length; i++) c[i] *= k; return b; }
function fades(b, inS, outS) { for (const c of b.ch) { const a = inS * b.sr, z = outS * b.sr, n = c.length; for (let i = 0; i < a; i++) c[i] *= i / a; for (let i = 0; i < z; i++) c[n - 1 - i] *= i / z; } return b; }
// Make a seamless loop: fold the tail over the head with an equal-power crossfade.
function loop(b, sec) { const n = Math.round(sec * b.sr); b.ch = b.ch.map((c) => { const m = c.length - n, o = c.slice(0, m); for (let i = 0; i < n; i++) { const u = i / n * Math.PI / 2; o[i] = c[i] * Math.sin(u) + c[m + i] * Math.cos(u); } return o; }); return b; }
function biquad(type, f, q, sr) {
  const w = TAU * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, k = { lp: [(1 - c) / 2, 1 - c, (1 - c) / 2], hp: [(1 + c) / 2, -1 - c, (1 + c) / 2], bp: [al, 0, -al] }[type];
  const [b0, b1, b2] = k.map((v) => v / a0), a1 = -2 * c / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
function through(b, ...fs) { for (const c of b.ch) { const g = fs.map((f) => biquad(...f, b.sr)); for (let i = 0; i < c.length; i++) c[i] = g.reduce((v, h) => h(v), c[i]); } return b; }

// Nylon-string pluck: Karplus-Strong with a soft finger, a pluck position and a small wooden body.
function pluck(freq, sec, bright, seed) {
  const sr = 32000, b = buf(sr, sec), o = b.ch[0], r = rng(seed), per = sr / freq - 0.5, L = Math.floor(per), frac = per - L, d = new Float32Array(L + 1);
  let lp = 0; for (let i = 0; i <= L; i++) { lp += (r() * 2 - 1 - lp) * bright; d[i] = lp; }
  const pos = Math.max(1, Math.round(L * 0.18)), src = d.slice(); for (let i = 0; i <= L; i++) d[i] = src[i] - src[(i + pos) % (L + 1)];
  let m = 0; for (const v of d) m += v; m /= d.length; for (let i = 0; i <= L; i++) d[i] -= m;
  const damp = Math.pow(0.001, 1 / (freq * sec * 0.8)); let p = 0, prev = 0;
  for (let i = 0; i < o.length; i++) { // the ring holds L+1 samples: read the two oldest for a fractional delay
    const a = d[p], q = d[(p + 1) % (L + 1)], x = q + (a - q) * frac; o[i] = x; d[p] = (x + prev) * 0.5 * damp; prev = x; p = (p + 1) % (L + 1);
  }
  const dry = o.slice(), b1 = biquad('bp', 118, 3, sr), b2 = biquad('bp', 235, 4, sr), top = biquad('lp', 5200, 0.7, sr);
  for (let i = 0; i < o.length; i++) o[i] = top(dry[i]) + b1(dry[i]) * 0.5 + b2(dry[i]) * 0.35;
  return fades(level(b, 0.9), 0.001, 0.15);
}
function celesta(freq) {
  const sr = 32000, b = buf(sr, 2), o = b.ch[0];
  for (const [k, a, t] of [[1, 1, 0.55], [2, 0.12, 0.35], [4.02, 0.28, 0.16], [10.1, 0.05, 0.04]]) if (freq * k < 14000) for (let i = 0; i < o.length; i++) o[i] += a * Math.exp(-i / sr / t) * Math.sin(TAU * freq * k * i / sr);
  return fades(level(b, 0.8), 0.002, 0.3);
}
// Concertina: two reeds two beats a second apart. Whole hertz, so one second loops perfectly.
function reed(hz) {
  const sr = 32000, b = buf(sr, 1), o = b.ch[0];
  for (const [d, g] of [[0, 1], [2, 0.75]]) for (let k = 1; k * (hz + d) < 7500; k++) {
    const f = k * (hz + d), a = g / k ** 1.15 * (1 / (1 + (f / 2300) ** 2) + 0.35 * Math.exp(-(((f - 1100) / 500) ** 2))) * (k % 2 ? 1 : 0.7), ph = k * k * 0.7 + d;
    for (let i = 0; i < o.length; i++) o[i] += a * Math.sin(TAU * f * i / sr + ph);
  }
  return level(b, 0.7);
}
function bell() { // harbour bell: hum, prime, minor third, fifth, octave and above, each split in two so it shimmers
  const sr = 32000, b = buf(sr, 6), o = b.ch[0], f0 = 392, r = rng(5);
  for (const [k, a, t] of [[0.5, 0.5, 3.2], [1, 0.8, 2.2], [1.19, 0.6, 1.6], [1.5, 0.3, 1.1], [2, 1, 1.3], [2.52, 0.35, 0.7], [3.01, 0.4, 0.55], [4.1, 0.3, 0.35], [5.4, 0.2, 0.2], [6.8, 0.15, 0.12]])
    for (const s of [-0.6, 0.6]) { const w = TAU * (f0 * k + s) / sr, p = r() * TAU; for (let i = 0; i < o.length; i++) o[i] += a * Math.exp(-i / sr / t) * Math.sin(w * i + p); }
  for (let i = 0; i < 200; i++) o[i] += (r() - 0.5) * 2 * (1 - i / 200);
  return fades(level(b, 0.9), 0.001, 1);
}
function drum() { const sr = 32000, b = buf(sr, 0.5), o = b.ch[0], r = rng(8); let p = 0, l = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; p += TAU * (78 + 60 * Math.exp(-t * 40)) / sr; l += (r() * 2 - 1 - l) * 0.25; o[i] = Math.sin(p) * Math.exp(-t * 11) + l * Math.exp(-t * 45) * 0.8; } return fades(level(b, 0.9), 0.001, 0.05); }
function shaker() { const sr = 32000, b = buf(sr, 0.14), o = b.ch[0], r = rng(9); for (let i = 0; i < o.length; i++) { const t = i / sr; o[i] = (r() * 2 - 1) * Math.min(1, t / 0.012) * Math.exp(-t * 38); } through(b, ['hp', 4800, 0.7], ['lp', 9500, 0.7]); return fades(level(b, 0.6), 0.002, 0.02); }

// The sea: a low body plus separate waves that swell, break with a hiss, and drain. Waves wrap, so the loop has no edge.
function sea() {
  const sr = 24000, sec = 24, x = 1.5, b = buf(sr, sec + x, 2), r = rng(11);
  b.ch.forEach((c) => { let br = 0; for (let i = 0; i < c.length; i++) { br = br * 0.996 + (r() * 2 - 1) * 0.06; c[i] = br; } }); through(b, ['hp', 45, 0.7], ['lp', 420, 0.6]); loop(b, x); loudness(b, 0.05);
  const wash = buf(sr, sec, 2); wash.ch.forEach((c) => { for (let i = 0; i < c.length; i++) c[i] = r() * 2 - 1; });
  const n = wash.ch[0].length, swells = [[0.5, 5.2, 1, -0.4], [6.1, 4.4, 0.65, 0.5], [10.4, 6, 0.95, 0.1], [16, 4.8, 0.7, -0.6], [20, 5.6, 0.85, 0.35]];
  const env = [new Float32Array(n), new Float32Array(n)];
  for (const [at, len, g, pan] of swells) for (let i = 0; i < len * sr; i++) { const u = i / (len * sr), e = g * (u < 0.3 ? (u / 0.3) ** 2.2 : ((1 - u) / 0.7) ** 1.8), j = (Math.round(at * sr) + i) % n; env[0][j] += e * (1 - pan * 0.5); env[1][j] += e * (1 + pan * 0.5); }
  wash.ch.forEach((c, s) => { let y = c[n - 1]; const hp = biquad('hp', 260, 0.7, sr); for (let i = 0; i < n; i++) { const e = env[s][i]; y += (c[i] - y) * (0.05 + 0.3 * Math.min(1, e)); c[i] = hp(y) * e; } });
  loudness(wash, 0.05); b.ch.forEach((c, s) => { for (let i = 0; i < c.length; i++) c[i] += wash.ch[s][i]; });
  return b;
}
// Market murmur: a dozen invented voices with syllables, pitch and vowels, blurred together. No words.
function murmur() {
  const sr = 16000, sec = 14, x = 1, b = buf(sr, sec + x, 2), r = rng(21), V = [[700, 1150], [480, 1750], [320, 2150], [500, 950], [350, 800], [600, 1500]];
  for (let v = 0; v < 13; v++) {
    const f0 = v % 2 ? 105 + r() * 45 : 175 + r() * 70, pan = r(), far = 0.4 + r() * 0.6, n = b.ch[0].length; let i = Math.floor(r() * sr), ph = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, F1 = 500, F2 = 1500;
    while (i < n) {
      const words = 3 + Math.floor(r() * 8), tune = 0.92 + r() * 0.2;
      for (let s = 0; s < words && i < n; s++) {
        const [a, c] = V[Math.floor(r() * V.length)], len = Math.floor(sr * (0.11 + r() * 0.13)), g = (0.5 + r() * 0.5) * far, hiss = r() < 0.35 ? 0.25 : 0.02;
        for (let k = 0; k < len && i < n; k++, i++) {
          const u = k / len, f = f0 * tune * (1.08 - 0.16 * (s + u) / words) * (1 + 0.012 * Math.sin(i / 480)); ph += f / sr; if (ph > 1) ph--;
          const glottis = ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) - 0.63 : -0.3, e = Math.sin(Math.PI * u) ** 0.7 * g, src = (glottis + (r() - 0.5) * hiss * (u < 0.25 ? 3 : 0.5)) * e;
          F1 += (a - F1) * 0.002; F2 += (c - F2) * 0.002;
          const r1 = 0.965, r2 = 0.955, o1 = src + 2 * r1 * Math.cos(TAU * F1 / sr) * y1 - r1 * r1 * y2, o2 = src + 2 * r2 * Math.cos(TAU * F2 / sr) * z1 - r2 * r2 * z2; y2 = y1; y1 = o1; z2 = z1; z1 = o2;
          const w = o1 * 0.08 + o2 * 0.05; b.ch[0][i] += w * (1 - pan * 0.8); b.ch[1][i] += w * (0.2 + pan * 0.8);
        }
      }
      i += Math.floor(sr * (0.3 + r() * 1.6));
    }
  }
  return loudness(loop(through(b, ['hp', 170, 0.7], ['lp', 2600, 0.6]), x), 0.08);
}
// Herring gull: a voiced cry that leaps up, sags, and roughens at the peak.
function gull(kind) {
  const sr = 32000, r = rng(40 + kind), long = kind === 0, notes = long ? [[0, 0.62, 1]] : Array.from({ length: 3 + kind }, (_, i) => [i * 0.27, 0.23 - i * 0.012, 1 - i * 0.11]), b = buf(sr, notes.at(-1)[0] + notes.at(-1)[1] + 0.1), o = b.ch[0];
  for (const [at, len, g] of notes) { let ph = 0; const base = (long ? 820 : 900) * (0.97 + r() * 0.06) * (0.85 + g * 0.15); for (let i = 0; i < len * sr; i++) {
    const u = i / (len * sr), f = base * (u < 0.22 ? 0.78 + 0.62 * Math.sin(u / 0.22 * Math.PI / 2) : 1.4 - 0.55 * ((u - 0.22) / 0.78) ** 1.4); ph += TAU * f / sr;
    let s = 0; for (let k = 1; k <= 7; k++) { const h = f * k; if (h < 12000) s += Math.sin(ph * k) * (0.25 / k + Math.exp(-(((h - 2500) / 1100) ** 2))); }
    const e = Math.min(1, u / 0.06) * Math.min(1, (1 - u) / 0.35), rough = 1 - 0.35 * Math.exp(-(((u - 0.35) / 0.2) ** 2)) * (0.5 + 0.5 * Math.sin(TAU * 62 * i / sr));
    o[Math.floor(at * sr) + i] += s * e * rough * g; } }
  return fades(level(b, 0.7), 0.002, 0.03);
}
function room(sec) { // reverb tail that darkens as it fades: narrow stone streets
  const sr = 32000, b = buf(sr, sec, 2), r = rng(77); for (const c of b.ch) { let y = 0; for (let i = 0; i < c.length; i++) { const t = i / sr; y += (r() * 2 - 1 - y) * (0.08 + 0.55 * Math.exp(-t * 4)); c[i] = y * Math.exp(-t * 6.9 / sec) * Math.min(1, t / 0.008); } for (const [ms, g] of [[11, 0.5], [19, 0.4], [31, 0.35], [43, 0.25]]) c[Math.round((ms + r() * 4) * 32)] += g; } return fades(b, 0, 0.1);
}
export const midi = (name) => { const [, l, a, o] = /^([A-G])([#b]?)(\d)$/.exec(name); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + (Number(o) + 1) * 12; };
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export function bake(phone = false) {
  const bank = {};
  for (const m of [38, 43, 48, 53, 58, 63, 68, 73, 78, 83]) bank[`pluck${m}`] = Object.assign(pluck(hz(m), m < 50 ? 2.4 : m < 70 ? 1.9 : 1.3, m < 50 ? 0.35 : 0.5, m), { root: hz(m) });
  for (const m of [72, 79, 86]) bank[`celesta${m}`] = Object.assign(celesta(hz(m)), { root: hz(m) });
  for (const f of [220, 294, 392, 523, 698]) bank[`reed${f}`] = Object.assign(reed(f), { root: f + 0.86 });
  Object.assign(bank, { bell: bell(), drum: drum(), shaker: shaker(), sea: sea(), murmur: murmur(), gull0: gull(0), gull1: gull(1), gull2: gull(2), room: room(phone ? 0.9 : 1.7) });
  return bank;
}
