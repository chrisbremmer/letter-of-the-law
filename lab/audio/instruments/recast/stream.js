// The worker's whole job: turn the band and the air into short stereo chunks. Neighbouring chunks overlap by a tiny linear fade, so a join is exact.
import { Band, BLOCK } from './conductor.js';
import { Ambience } from './ambience.js';
export const OVER = 64, GAIN = { music: 0.91, ambience: 2.2 }; // set from measured loudness
class Pipe { // keeps the last OVER samples of one chunk to start the next
  constructor(src, gain) { this.src = src; this.gain = gain; this.keep = [new Float32Array(OVER), new Float32Array(OVER)]; this.first = true; }
  take(n, L, R) {
    L.fill(0); R.fill(0); const from = this.first ? 0 : OVER, total = n + OVER; for (let i = from; i < total; i += BLOCK) { const k = Math.min(BLOCK, total - i); this.src.block(L.subarray(i, i + k), R.subarray(i, i + k), k); }
    [L, R].forEach((c, q) => { for (let i = from; i < total; i++) { const x = c[i] * this.gain; c[i] = x; } if (!this.first) for (let i = 0; i < OVER; i++) c[i] = this.keep[q][i] * (i / OVER); this.keep[q].set(c.subarray(n, total)); for (let i = 0; i < OVER; i++) c[n + i] *= 1 - i / OVER; }); this.first = false;
  }
}
export class Stream {
  constructor(sr, seed) { this.sr = sr; this.band = new Band(sr, seed); this.air = new Ambience(sr, seed + 50); this.music = new Pipe(this.band, GAIN.music); this.ambience = new Pipe(this.air, GAIN.ambience); }
  set(s) { this.band.set(s); this.air.set(s); }
  rest(until) { this.band.rest(until); }
  chunk(n) { const c = Array.from({ length: 4 }, () => new Float32Array(n + OVER)); this.music.take(n, c[0], c[1]); this.ambience.take(n, c[2], c[3]); return c; }
}
