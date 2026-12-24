// The chairs in the pit. First chair carries the tune, second chair accompanies and answers, then bass and drum. What is played in a chair depends on the state of the town (see conductor.js).
// Each has note() calls stamped with an absolute sample time, and render(L, R, S, t0, n): stereo out, S is the send to the room.
import { rng } from './dsp.js';
import { Strings } from './strings.js';
import { Struck } from './struck.js';
import { Harmonium } from './reeds.js';
import { Drum as Kit } from './percussion.js';
import { Seat } from './room.js';
// where they sit (metres), and how loud each one is from there, set by measurement
export const PIT = {
  mandolin: [(sr, s) => new Strings('mandolin', sr, s), [3.25, 3.0, 1.1], 0.97, 1], musicbox: [(sr, s) => new Struck('musicbox', sr, s), [3.6, 2.6, 0.9], 0.47, 1.1], toy: [(sr, s) => new Struck('toy', sr, s), [3.95, 2.7, 0.5], 0.3, 1],
  guitar: [(sr, s) => new Strings('guitar', sr, s), [4.75, 3.1, 0.9], 0.51, 1], marimba: [(sr, s) => new Struck('marimba', sr, s), [2.35, 3.5, 0.9], 0.22, 1], harmonium: [(sr, s) => new Harmonium(sr, s), [1.9, 3.7, 0.7], 0.28, 1.1], doorway: [(sr, s) => new Harmonium(sr, s), [0.4, 5.3, 1.0], 0.3, 2.6],
  bass: [(sr, s) => new Strings('bass', sr, s), [3.3, 3.7, 0.8], 0.22, 0.5], drum: [(sr, s) => new Kit(sr, s), [4.3, 3.9, 0.7], 1.5, 0.9],
};
const M = new Float32Array(512);
export class Chair {
  constructor(sr, seed, use) { this.sr = sr; this.seed = seed; this.use = use; this.r = rng(seed); this.in = {}; this._sour = 0; }
  get(name) { return (this.in[name] ??= (() => { const [make, at, gain, send] = PIT[name], p = make(this.sr, this.seed + name.length * 17); p.sour = this._sour; return { p, seat: new Seat(this.sr, at, { gain, send }) }; })()).p; } // fetched from its case the first time it is needed
  set sour(v) { this._sour = v; for (const k in this.in) this.in[k].p.sour = v; }
  get sour() { return this._sour; }
  hush(t = 0) { for (const k in this.in) this.in[k].p.hush(t); }
  cut(t) { for (const k in this.in) this.in[k].p.cut(t); }
  // o.on: which instrument. o.shake: hold a long note the way players of plucks and mallets do, by striking it again and again
  note(t, dur, m, vel, o = {}) {
    const p = this.get(o.on ?? this.use); if (!o.shake) return p.note(t, dur, m, vel, o); const { r, sr } = this, rate = o.shake * (0.94 + 0.12 * r()), n = Math.max(2, Math.floor(dur / sr * rate)); let a = t;
    for (let k = 0; k < n; k++) { const u = k / n, step = sr / rate * (1 + 0.07 * (r() - 0.5) + (k & 1 ? -0.035 : 0.035)) * (1.1 - 0.16 * Math.sin(Math.PI * u)), b = a + step, v = k ? vel * (0.5 + 0.3 * Math.sin(Math.PI * u ** 0.8) + (k & 1 ? -0.05 : 0.04)) : vel; p.note(a, k === n - 1 ? Math.max(step, t + dur - a) : step, m, v, { ...o, up: k & 1, slur: k ? false : o.slur, scoop: k ? 0 : o.scoop, vib: 0 }); a = b; }
  }
  render(L, R, S, t0, n) { for (const k in this.in) { const { p, seat } = this.in[k]; M.fill(0, 0, n); const live = p.render(M, t0, n); seat.render(M, L, R, S, n, live); } }
}
export class Drums extends Chair { constructor(sr, seed) { super(sr, seed, 'drum'); this.kit = this.get('drum'); } hit(...a) { this.kit.hit(...a); } swirl(...a) { this.kit.swirl(...a); } }
