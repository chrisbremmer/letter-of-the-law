// The room: the pit of a small wooden theatre, 7.4 by 5.6 by 3.1 metres, with a curtain on one side. Each player sits somewhere in it.
// Seat: one player's direct sound and the first echoes off floor, walls and ceiling, worked out from where they sit. Hall: the wash that follows, about 0.55 s.
import { TAU, Biquad, rng } from './dsp.js';
const ROOM = [7.4, 5.6, 3.1], EARS = [[3.55, 1.5, 1.35], [3.85, 1.5, 1.35]], WALL = [0.74, 0.74, 0.42, 0.7, 0.5, 0.66]; // how much x0 x1 y0 (curtain) y1 floor ceiling give back
export class Seat {
  constructor(sr, [x, y, z], { gain = 1, send = 1 } = {}) {
    this.b = new Float32Array(4096); this.w = 0; this.quiet = 1e9; this.taps = []; this.gain = gain; const mid = [3.7, 1.5, 1.35], d0 = Math.hypot(x - mid[0], y - mid[1], z - mid[2]), a = Math.atan2(x - mid[0], y - mid[1]), p = Math.max(-1, Math.min(1, a / 1.25)); this.l = Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2 * gain; this.r = Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2 * gain; // one microphone for the direct sound, so nothing cancels in mono
    const im = []; for (let q = 0; q < 6; q++) { const s = [x, y, z], ax = q >> 1; s[ax] = q & 1 ? 2 * ROOM[ax] - s[ax] : -s[ax]; im.push([s, WALL[q]]); } for (const [i, j] of [[0, 3], [1, 3], [3, 4], [1, 5]]) { const s = [x, y, z]; for (const q of [i, j]) { const ax = q >> 1; s[ax] = q & 1 ? 2 * ROOM[ax] - s[ax] : -s[ax]; } im.push([s, WALL[i] * WALL[j]]); }
    for (const [s, g] of im) EARS.forEach((e, c) => { const d = Math.hypot(s[0] - e[0], s[1] - e[1], s[2] - e[2]), side = 1 + (c ? 1 : -1) * 0.55 * (s[0] - e[0]) / d; this.taps.push([Math.min(4000, Math.max(1, Math.round((d - d0) / 343 * sr))), 0.62 * g * d0 / d * side * gain, c]); }); this.send = send * gain * 0.4 * Math.min(1.5, d0 / 1.6); this.la = this.lb = 0; this.k = 1 - Math.exp(-TAU * 5200 / sr);
  }
  render(M, L, R, S, n, live) { // walls are softer than strings: the echoes lose their top
    if (live) this.quiet = 0; else if ((this.quiet += n) > 4096) return; const { b, l, r, send, k } = this; let w = this.w, { la, lb } = this; for (let i = 0; i < n; i++) { const x = live ? M[i] : 0; b[(w + i) & 4095] = x; L[i] += x * l; R[i] += x * r; S[i] += x * send; }
    const E = [Seat.A, Seat.B]; E[0].fill(0, 0, n); E[1].fill(0, 0, n); for (const [d, g, c] of this.taps) { const e = E[c]; let q = (w - d) & 4095; if (q + n <= 4096) for (let i = 0; i < n; i++) e[i] += b[q + i] * g; else for (let i = 0; i < n; i++) e[i] += b[(q + i) & 4095] * g; }
    for (let i = 0; i < n; i++) { la += (E[0][i] - la) * k + 1e-20; lb += (E[1][i] - lb) * k + 1e-20; L[i] += la; R[i] += lb; } this.la = la; this.lb = lb; this.w = (w + n) & 4095;
  }
}
Seat.A = new Float32Array(512); Seat.B = new Float32Array(512);
// Sixteen cross-fed delays. A room this size has thousands of resonances; too few of them, too far apart, is what makes a reverb ring like a pipe. Four of the delays drift a little, so none can settle.
const MS = [19.3, 21.1, 23.9, 25.7, 28.3, 30.1, 32.9, 35.3, 37.7, 40.1, 42.7, 45.1, 47.9, 50.3, 53.9, 57.7];
export class Hall {
  constructor(sr, rt = 0.55) {
    this.n = MS.map((m) => Math.round(m * sr / 1000)); this.b = MS.map((m, i) => new Float32Array(this.n[i] + (i < 4 ? 64 : 0))); this.p = new Int32Array(16); this.lp = new Float64Array(16); this.g = MS.map((m) => 10 ** (-3 * m / 1000 / rt)); this.v = new Float64Array(16); const r = rng(12); this.k = MS.map(() => 1 - Math.exp(-TAU * (3600 + 1600 * r()) / sr)); this.sr = sr;
    this.ap = [[3.7, 6.1, 9.7, 13.3], [4.3, 5.9, 10.3, 12.7]].map((s) => s.map((m) => ({ b: new Float32Array(Math.round(m * sr / 1000)), p: 0 }))); this.pre = new Float32Array(4096); this.pp = 0; this.pd = Math.round(sr * 0.009); this.ph = 0; this.low = new Biquad('hp', 130, 0.6, sr); this.t = new Float32Array(512); this.idle = 1e9;
  }
  render(S, L, R, n) { for (let i = 0; i < n; i += 512) { const m = Math.min(512, n - i); this.part(S.subarray(i, i + m), L.subarray(i, i + m), R.subarray(i, i + m), m); } } // any length
  part(S, L, R, n) {
    const { b, n: N, p, lp, g, k, v, ap, pre, t, pd } = this; let e = 0; for (let i = 0; i < n; i++) { t[i] = S[i]; e += Math.abs(S[i]); } if (e < 1e-7 * n) { if ((this.idle += n) > this.sr * 1.2) return; } else this.idle = 0; this.low.run(t, n); this.ph += n / this.sr; const mod = [0, 1, 2, 3].map((q) => 6 + 5 * Math.sin(this.ph * (0.61 + q * 0.23) * TAU + q)), m1 = mod.map(Math.floor), mf = mod.map((x, q) => x - m1[q]);
    for (let i = 0; i < n; i++) {
      pre[this.pp] = t[i]; const x = pre[(this.pp - pd) & 4095]; this.pp = (this.pp + 1) & 4095; let d0 = x, d1 = x; for (let c = 0; c < 2; c++) { let d = x; for (let q = 0; q < 4; q++) { const a = ap[c][q], z = a.b[a.p], y = z - 0.65 * d; a.b[a.p] = d + 0.65 * y; if (++a.p === a.b.length) a.p = 0; d = y; } if (c) d1 = d; else d0 = d; }
      let sum = 0; for (let q = 0; q < 16; q++) { const B = b[q], P = p[q]; let o; if (q < 4) { const M = B.length; let j = P - N[q] - m1[q]; if (j < 0) j += M; const h = j ? j - 1 : M - 1; o = B[j] + (B[h] - B[j]) * mf[q]; } else o = B[P]; const y = lp[q] + (o - lp[q]) * k[q]; lp[q] = y; const z = y * g[q]; v[q] = z; sum += z; }
      sum *= 0.125; const a0 = d0 * 0.25, a1 = d1 * 0.25; for (let q = 0; q < 16; q += 4) { b[q][p[q]] = v[q ^ 5] - sum - a0 + 1e-20; b[q + 1][p[q + 1]] = v[(q + 1) ^ 5] - sum - a1 + 1e-20; b[q + 2][p[q + 2]] = v[(q + 2) ^ 5] - sum + a0 + 1e-20; b[q + 3][p[q + 3]] = v[(q + 3) ^ 5] - sum + a1 + 1e-20; } for (let q = 0; q < 16; q++) if (++p[q] === b[q].length) p[q] = 0;
      L[i] += (v[0] - v[2] + v[4] - v[6] + v[8] - v[10] + v[12] - v[14]) * 0.62; R[i] += (v[1] - v[3] + v[5] - v[7] + v[9] - v[11] + v[13] - v[15]) * 0.62;
    }
  }
}
