// The chairs in the pit. First chair carries the tune, second chair accompanies and answers, then bass and drum. What is played in a chair depends on the state of the town (see conductor.js).
// Each has note() calls stamped with an absolute sample time, and render(L, R, S, t0, n): stereo out, S is the send to the room.
import { rng } from './dsp.js';
import { Strings } from './strings.js';
import { Struck } from './struck.js';
import { Drum as Kit } from './percussion.js';
import { Seat } from './room.js';
// where they sit (metres), how loud each one is from there, how much of it the room gets, and the peak above which the hand eases off. Set by measurement
export const PIT = {
  mandolin: [(sr, s) => new Strings('mandolin', sr, s), [3.25, 3.0, 1.1], 0.6, 1, 0.42], solo: [(sr, s) => new Strings('guitar', sr, s), [3.45, 2.8, 0.9], 1.0, 1, 0.25], kalimba: [(sr, s) => new Struck('kalimba', sr, s), [3.95, 2.7, 0.6], 0.3, 1, 0.3],
  guitar: [(sr, s) => new Strings('guitar', sr, s), [4.75, 3.1, 0.9], 0.9, 1, 0.3], marimba: [(sr, s) => new Struck('marimba', sr, s), [2.35, 3.5, 0.9], 0.19, 1, 0.3], doorway: [(sr, s) => new Strings('guitar', sr, s), [0.4, 5.3, 1.0], 0.6, 2.6, 0.3],
  bass: [(sr, s) => new Strings('bass', sr, s), [3.3, 3.7, 0.8], 0.18, 0.5, 0.32], drum: [(sr, s) => new Kit(sr, s), [4.3, 3.9, 0.7], 1.25, 0.9, 0.3],
};
const M = new Float32Array(512);
// A player's hand (and a microphone a few feet off) rounds off the tallest peaks of a pluck. Looks 2 ms ahead, so nothing is cut: the note is only leaned on for a moment.
class Hand {
  constructor(sr, top) { this.b = new Float32Array(Math.round(sr * 0.002)); this.p = 0; this.top = top; this.peak = 0; this.g = 1; this.fall = Math.exp(-1 / (0.045 * sr)); this.k = 1 - Math.exp(-1 / (0.0004 * sr)); this.up = 1 - Math.exp(-1 / (0.02 * sr)); this.left = 0; }
  run(x, n, live) { if (live) this.left = this.b.length; else if (this.left <= 0) return false; else this.left -= n; const { b, top, fall, k, up } = this; let { p, peak, g } = this; for (let i = 0; i < n; i++) { const v = x[i], a = Math.abs(v); peak = a > peak * fall ? a : peak * fall; const to = peak > top ? (top / peak) ** 0.75 : 1; g += (to - g) * (to < g ? k : up); x[i] = b[p] * g; b[p] = v; if (++p === b.length) p = 0; } this.p = p; this.peak = peak; this.g = g; return true; }
}
export class Chair {
  constructor(sr, seed, use) { this.sr = sr; this.seed = seed; this.use = use; this.r = rng(seed); this.in = {}; this._sour = 0; }
  get(name) { return (this.in[name] ??= (() => { const [make, at, gain, send, top] = PIT[name], p = make(this.sr, this.seed + name.length * 17); p.sour = this._sour; return { p, hand: new Hand(this.sr, top / gain), seat: new Seat(this.sr, at, { gain, send }) }; })()).p; } // fetched from its case the first time it is needed
  set sour(v) { this._sour = v; for (const k in this.in) this.in[k].p.sour = v; }
  get sour() { return this._sour; }
  hush(t = 0) { for (const k in this.in) this.in[k].p.hush(t); }
  cut(t) { for (const k in this.in) this.in[k].p.cut(t); }
  // o.on: which instrument. o.shake: hold a long note the way players of plucks and mallets do, by striking it again and again
  note(t, dur, m, vel, o = {}) {
    const p = this.get(o.on ?? this.use); if (!o.shake) return p.note(t, dur, m, vel, o); const { r, sr } = this, rate = o.shake * (0.94 + 0.12 * r()), n = Math.max(2, Math.floor(dur / sr * rate)); let a = t;
    for (let k = 0; k < n; k++) { const u = k / n, step = sr / rate * (1 + 0.07 * (r() - 0.5) + (k & 1 ? -0.035 : 0.035)) * (1.1 - 0.16 * Math.sin(Math.PI * u)), b = a + step, v = k ? vel * (0.5 + 0.3 * Math.sin(Math.PI * u ** 0.8) + (k & 1 ? -0.05 : 0.04)) : vel; p.note(a, k === n - 1 ? Math.max(step, t + dur - a) : step, m, v, { ...o, up: k & 1, slur: k ? false : o.slur, scoop: k ? 0 : o.scoop, vib: 0 }); a = b; }
  }
  render(L, R, S, t0, n) { for (const k in this.in) { const { p, hand, seat } = this.in[k]; M.fill(0, 0, n); const live = hand.run(M, n, p.render(M, t0, n)); seat.render(M, L, R, S, n, live); } }
}
export class Drums extends Chair { constructor(sr, seed) { super(sr, seed, 'drum'); this.kit = this.get('drum'); } hit(...a) { this.kit.hit(...a); } swirl(...a) { this.kit.swirl(...a); } }
