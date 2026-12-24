// The conductor: reads the town's state at each bar line and tells four players what to do next. Then it mixes them into one stereo stream.
import { rng, gauss, clamp } from './dsp.js';
import { Hall } from './room.js';
import { Chair, Drums } from './instruments.js';
import { S, FORM, WARY, SOUR } from './score.js';
export const BLOCK = 128;
export const CALM = { hour: 12, trust: 0.7, trouble: 0, dodge: 0, crisis: 0, rain: 0, crowd: 0.5 };
// crisis may be 0 to 1, or a problem id such as 'rats', or null. Anything that is not a number is ignored, not guessed at.
export function clean(s = {}) { const o = {}; for (const k in CALM) if (s[k] !== undefined) { const v = k === 'crisis' && typeof s[k] === 'string' && !Number.isFinite(+s[k]) ? 1 : Number(s[k]); if (Number.isFinite(v)) o[k] = k === 'hour' ? ((v % 24) + 24) % 24 : clamp(v); } return o; }
export const dayness = (h) => clamp((h - 5) / 1.5) * clamp((22 - h) / 1.5); // 0 at night, 1 by day

const NIGHT = 0.25, INNER = 0.42; // how hard the guitar plays its slow night chords, and its held inner line
export class Band {
  constructor(sr, seed = 1) {
    this.sr = sr; this.r = rng(seed); this.first = new Chair(sr, seed + 1, 'mandolin'); this.bass = new Chair(sr, seed + 2, 'bass'); this.second = new Chair(sr, seed + 3, 'guitar'); this.drum = new Drums(sr, seed + 4); this.drift = { c: 0, b: 0, a: 0, d: 0 }; this.hall = new Hall(sr);
    this.send = new Float32Array(BLOCK); this.t = 0; this.nextBar = Math.round(sr * 0.15); this.state = { ...CALM }; this.chart = null; this.sec = 0; this.bar = 0; this.bpm = 112; this.log = null; this.prevUp = [57, 60, 65]; this.wander = 0; this.accLow = 0; this.free = false; this.gain = 1; this.on = {}; this.turn = false; this.barAt = 0; this.half = 0; this.bars = []; this.flags();
  }
  set(s) { Object.assign(this.state, clean(s)); this.flags(); const want = this.chartFor(this.state); this.turn = !!this.chart && want !== this.chart; }
  // Switches with a little stickiness, so a value resting on a threshold does not make the band dither.
  flags() { const s = this.state, on = this.on, g = (k, v, at) => { on[k] = v > at + (on[k] ? -0.02 : 0.02); }; g('crisis', s.crisis, 0.5); g('dodge', s.dodge, 0.5); g('lean', s.trouble, 0.37); g('broke', s.trouble, 0.7); g('wary', 1 - s.trust, 0.54); g('sour', 1 - s.trust, 0.67); }
  // A crisis breaks in, and lets go, at the next half bar: whatever was planned after that point is torn up.
  // Night and morning wait for the bar line. compose() does the rest.
  breakIn() {
    this.turn = false; const want = this.chartFor(this.state); if (want === this.chart || (want !== 'crisis' && this.chart !== 'crisis')) return;
    const lead = Math.round(0.03 * this.sr), at = [this.barAt, this.half].find((t) => t >= this.t + lead && t < this.nextBar); if (at === undefined) return;
    for (const p of [this.first, this.bass, this.second, this.drum]) p.cut(at - lead); if (this.log) for (let i = this.log.length - 1; i >= 0 && i > this.log.length - 200; i--) if (this.log[i].t * this.sr >= at - 1) this.log.splice(i, 1);
    this.bars = this.bars.filter((b) => b.t < at); this.nextBar = at;
  }
  chartFor(s) { if (this.on.crisis) return 'crisis'; const d = dayness(s.hour); return d < 0.5 ? 'night' : s.hour > 17.5 ? 'evening' : 'day'; }
  // The band stops for a stinger, then comes back in at the next phrase.
  rest(until) { for (const p of [this.first, this.bass, this.second, this.drum]) p.hush(this.t); this.nextBar = Math.max(this.t + 1, Math.round(until)); if (this.bar % 4) this.bar += 4 - this.bar % 4; }
  // Human time. Each player leans a little early or late for several notes on end, as people do, and only then jitters from note to note. The tune sits a hair ahead, the bass a hair behind.
  // All of it widens when the town (and so the band) stops pulling together.
  when(t, who) { const loose = 1 + 1.4 * (1 - clamp(this.state.trust / 0.4)), d = (this.drift[who] = this.drift[who] * 0.88 + gauss(this.r) * 0.0046 * loose); return t + ({ c: -0.006, b: 0.003, a: 0.002, d: 0 }[who] + d + gauss(this.r) * 0.0036 * loose) * this.sr; }
  voicing(ch, lo = 55) { // the three or four closest notes to the last chord, so the hand barely moves
    const want = ch.pcs.length > 3 ? ch.pcs.filter((p, i) => i !== 2 || ch.pcs.length > 4).slice(0, 3) : ch.pcs, up = want.map((p) => { let best = 0, d = 99; for (let m = lo; m < lo + 14; m++) if (m % 12 === p) { const x = Math.min(...this.prevUp.map((q) => Math.abs(q - m))) + Math.abs(m - lo - 6) * 0.15; if (x < d) { d = x; best = m; } } return best; }).sort((a, b) => a - b); return (this.prevUp = up);
  }
  low(p) { let m = 34 + ((p - 34) % 12 + 12) % 12; return m > 44 ? m - 12 : m; } // Bb1 to G#2, plus A1
  compose() {
    const s = this.state, r = this.r, want = this.chartFor(s), sr = this.sr; let entered = false;
    if (want !== this.chart) { const was = this.chart; if (!(was === 'day' && want === 'evening') || this.bar % 4 === 0) { this.chart = want; this.sec = want === 'crisis' && was ? 1 : 0; this.bar = 0; entered = true; this.home = was === 'crisis'; } }
    let F = FORM[this.chart], [name, lead] = this.home ? ['OUT', 'c'] : F[this.sec]; if (this.bar >= S[name].chords.length) { this.bar = 0; if (this.home) this.home = false; this.sec = (this.sec + (this.last === 'OUT' ? 0 : 1)) % F.length; if (this.last === 'OUT') this.sec = 1; [name, lead] = F[this.sec]; }
    this.last = name; const piece = name, chart = this.chart, night = chart === 'night', crisis = chart === 'crisis', eve = chart === 'evening', sour = 1 - clamp((s.trust - 0.15) / 0.3); if (!crisis && this.on.wary) name = (this.on.sour ? SOUR : WARY)[name] ?? name;
    const sc = S[name], i = this.bar, laidOff = this.on.broke && !crisis; if (laidOff && piece === 'A2' && lead === 'a' && !night) lead = 'b'; const ch = sc.chords[i], tune = sc.tune[i], under = sc.under[i], bassTune = lead === 'b' ? tune.map((n) => ({ ...n, m: n.m && n.m - 24 })) : sc.canon && laidOff && i ? sc.tune[i - 1].map((n) => ({ ...n, m: n.m && n.m - 24 })) : sc.bassTune?.[i]; // with nobody else left, the bass has to do the obeying
    // tempo: glides, except that a crisis jumps
    const dawn = s.hour < 8 && !night, goal = crisis ? 138 : night ? 78 : (eve ? 101 : dawn ? 104 : 112) - s.trouble * 7 + s.trust * 3 + s.dodge * 2; this.bpm = entered || this.free ? goal : this.bpm + (goal - this.bpm) * 0.4; this.wander = this.wander * 0.7 + gauss(r) * 0.003;
    const arch = crisis ? 0 : [0.004, 0.007, 0.001, -0.014][i % 4]; /* phrases push on, then breathe */ const beat = 60 / (this.bpm * (1 + this.wander + arch)) * sr, e8 = beat / 2, sw = crisis ? 0 : night ? 0.08 : eve ? 0.2 : 0.15, T0 = this.nextBar, at = (e) => T0 + (Math.floor(e / 2) * 2 + (e % 2 >= 1 ? 1 + sw + (e % 2 - 1) * (1 - sw) : (e % 2) * (1 + sw))) * e8;
    const v = (x) => clamp(x * (1 + gauss(r) * 0.07)), ph = 0.92 + 0.08 * Math.sin(Math.PI * ((i % 4) + 0.5) / 4), lean = this.on.lean && !crisis, sly = this.on.dodge;
    const { first, bass, second, drum } = this; for (const p of [first, bass, second]) p.sour = sour * 0.8 + (crisis ? 0.1 : 0);
    // WHO HOLDS WHAT. By day a mandolin has the tune and a marimba answers; in the evening a guitar answers; at night a guitar has the tune. When the money is gone so are they, and one busker with a thumb piano is left.
    const inst1 = first.use = laidOff ? 'kalimba' : night ? 'solo' : 'mandolin', inst2 = eve && !sc.canon ? 'guitar' : 'marimba'; const note = (who, m, e, len) => this.log?.push({ who, m, bar: this.count, t: at(e) / sr, len: len * e8 / sr, sec: name, e });
    this.count = (this.count ?? -1) + 1; this.barAt = T0; this.half = Math.round(at(4)); this.bars.push({ t: T0, len: Math.round(4 * beat), n: this.count, bpm: +this.bpm.toFixed(1), chart, sec: name }); this.log?.push({ who: 'bar', t: T0 / sr, sec: name, lead, chart, i, bpm: this.bpm });
    // THE TUNE
    const lost = (n) => this.on.broke && !crisis && n?.m != null && n.m % 12 === 11; // the thumb piano has lost its tine for B natural: the thumb hits bare wood, and nothing rings
    const sing = (who, notes, gain, shift = 0, legato = false, plain = false) => {
      if (laidOff) who = 'c'; if (who === 'c' && piece === 'A3' && !night && (laidOff || this.on.wary) && i < 4) shift = -12; if (who === 'c' && night && /^[AWS][123]/.test(name)) shift = -12; // with the second chair empty the first covers; in hard times the last eight starts in the low register, then leaps back up for its climax. Every octave is the written one
      notes.forEach((n, k) => {
        if (n.m === null) return; if (who === 'c' && lost(n)) { drum.hit(this.when(at(n.at), 'c'), 'key', v(0.5)); return; } let m = n.m + shift, t = this.when(at(n.at), who), end = at(n.at + n.len), prev = lost(notes[k - 1]) ? null : notes[k - 1], next = notes[k + 1], step = prev?.m != null && Math.abs(prev.m - n.m) <= 2; const strong = n.at % 4 === 0 ? 0.08 : n.at % 2 ? -0.07 : 0, rise = clamp((m - 60) / 40) * 0.12, vel = v((gain + strong + rise) * ph);
        const len = end - t; note(who, m, n.at, n.len);
        if (who === 'a') { const pull = inst2 === 'guitar' && step && n.len === 1 && r() < 0.4; return second.note(t, len * (n.len > 1 && !legato && !night ? 0.86 : 0.98), m, inst2 === 'guitar' ? clamp(vel * 1.3) : vel, { on: inst2, slur: pull, vib: n.len >= 3 ? 0.6 : 0, shake: inst2 === 'marimba' && len > (night ? 1.1 : 0.72) * sr ? (night ? 8.5 : 10.5) : 0 }); }
        const slip = step && n.len === 1 && prev.len === 1, slur = prev?.m != null && (slip ? r() < 0.4 : legato && r() < 0.35); const joins = next && next.m !== null && (legato || night || next.len === 1 && n.len === 1);
        const orn = !plain && !crisis && !slur && n.len >= 2 && r() < (night ? 0.06 : 0.1 + 0.16 * s.trust), run = !plain && !crisis && !night && n.len >= 3 && r() < 0.35 * s.trust; const hold = joins ? len * 1.02 : len * (n.len >= 3 ? 0.96 : n.len === 2 && !night ? 0.78 + r() * 0.14 : 0.92), shake = inst1 === 'mandolin' && len > 0.6 * sr && (crisis || r() < 0.85) ? (crisis ? 14.5 : eve ? 11.5 : 12.8) : 0; // a mandolin holds a long note by trembling on it
        if (orn && !run) { const g = 0.045 * sr; first.note(t - g, g, m - 1, vel * 0.8, { slur: false }); first.note(t, hold, m, vel, { slur: false, shake }); } // a crushed note from below
        else if (run) { const u = 0.075 * sr, up = ch.at(-1).pcs.includes((m + 1) % 12) ? 1 : 2; first.note(t, u, m, vel, { slur }); first.note(t + u, u, m + up, vel * 0.85, { slur: true }); first.note(t + 2 * u, hold - 2 * u, m, vel * 0.95, { slur: true }); } // a turn on long notes
        else first.note(t, hold, m, vel, { slur, shake, vib: night && n.len >= 3 ? 0.5 : 0, scoop: !plain && !slur && !crisis && n.len >= 2 && r() < 0.12 + sour * 0.2 ? -1 : 0 });
      });
    };
    const base = night ? 0.4 : crisis ? 0.9 : eve ? 0.62 : dawn ? 0.55 : 0.7, leg = !!sc.slur, inst = lead === 'a' ? 'a' : 'c';
    if (lead !== '-' && lead !== 'b') { if (sc.underLeads && laidOff) sing('c', [...under.filter((u) => !tune.some((n) => n.m !== null && n.at < u.at + u.len && u.at < n.at + n.len)), ...tune].filter((n) => n.m !== null).sort((x, y) => x.at - y.at), base); else if (sc.underLeads) { sing('a', under, base, 0, false); sing('c', tune, base * 0.85, 0, true); } else sing(inst, tune, base, 0, leg); if (lead === 't' && !laidOff) sing('a', tune, base * 0.62, -12, leg); }
    if (sc.canon && i && !laidOff) sing(inst === 'c' ? 'a' : 'c', sc.tune[i - 1], base * 0.8, -12, false, true); // to the letter: no ornaments
    if (bassTune) for (const n of bassTune) if (n.m !== null) { bass.note(this.when(at(n.at), 'b'), n.len * e8 * 0.9, n.m, v(0.95), { slap: n.at === 0 }); note('b', n.m, n.at, n.len); }
    // SECOND CHAIR: off-beat guitar chords by day, its thumb holding an inner line when the town trusts you; at night one slow chord, let ring
    const half = (k) => ch[Math.min(k, ch.length - 1)], chop = (e, vel, len = 0.75) => { const c = half(e >= 4 ? 1 : 0), hand = [...this.voicing(c)]; if (crisis && hand[1] - hand[0] < 3) hand.push(hand.shift() + 12); /* open the hand: a low second under a fast band is only mud */ hand.sort((x, y) => x - y); const up = e % 4 === 2 && r() < 0.35, t = this.when(at(e), 'a'), gap = (crisis ? 0.0045 : 0.0065 + 0.004 * r()) * sr; (up ? [...hand].reverse() : hand).forEach((m, k) => { second.note(t + k * gap * (0.8 + 0.4 * r()), len * e8, m, v(vel) * (1 - k * 0.05), { on: 'guitar', up }); note('chord', m, e, len); }); /* a strum: one string after another */ };
    const stop = tune.some((n) => n.m === null && n.len === 4 && n.at > 0) && !sc.bassTune && !crisis && !night && name !== 'VAMP'; // the band stops dead where the tune does; only the dodge fills the hole
    if (night) { if (!laidOff) for (let k = 0; k < ch.length; k++) { const t = this.when(at(k * 4), 'a'), g = v(NIGHT); this.voicing(ch[k], 53).forEach((m, q) => { second.note(t + q * (0.016 + 0.008 * r()) * sr, (8 / ch.length) * e8 * 0.97, m, g * (1 - 0.06 * q), { on: 'guitar' }); note('chord', m, k * 4, 8 / ch.length); }); } }
    else if (crisis) { const st = name.startsWith('OS') ? [[2, 0.5], [5, 0.45], [6, 0.5]] : i % 2 ? [[2, 0.5], [3, 0.4], [6, 0.55], [7, 0.4]] : [[2, 0.55], [6, 0.55]]; for (const [e, g] of st) chop(e, g, 0.55); if (lead === 'c' && !name.startsWith('OS')) for (const n of under) if (n.m !== null) { second.note(at(n.at), n.len * e8 * 0.96, n.m - 12, 0.3, { on: 'marimba', shake: 11.5 }); note('u', n.m - 12, n.at, n.len); } }
    else if (!laidOff) { if (!(lean && i % 2)) for (const e of [2, 6]) if (!(stop && e > 4)) chop(e, (lead === 'a' ? 0.36 : 0.42) * ph * (dawn ? 0.75 : 1), eve ? 1 : 0.7 + r() * 0.15);
      if (lead === 'c' && !sc.underLeads && !sc.canon && s.trust > 0.5 && !lean && (this.sec > 1 || eve)) for (const n of under) if (n.m !== null) { second.note(this.when(at(n.at), 'a'), n.len * e8 * 0.95, n.m - 12, v(INNER), { on: 'guitar' }); note('u', n.m - 12, n.at, n.len); } }
    else if (i % 4 === 0) second.note(at(0), 5 * e8, this.voicing(ch[0])[1], 0.4, { on: 'doorway' }); // laid off: the guitarist plucks one note from the doorway
    // FIRST CHAIR behind the second's tune: fills the gaps
    if (inst === 'a' && lead === 'a' && !sc.underLeads && !sc.canon && !crisis && !laidOff && !night && !sly) { const c = half(1), pool = []; for (let m = 60; m < 80; m++) if (c.pcs.includes(m % 12)) pool.push(m); const near = Math.floor(r() * (pool.length - 3)), seq = r() < 0.5 ? [0, 1, 2] : [2, 1, 0]; if (i % 2 || r() < 0.3) seq.forEach((k, j) => { const e = 4 + j, m = pool[near + k], len = j === 2 ? 1.6 : 1; first.note(this.when(at(e), 'c'), len * e8 * 0.98, m, v(0.42), { slur: j > 0 }); note('f', m, e, len); }); }
    if (crisis && lead === 'a') { const c = half(0), top = [74, 73, 76, 77, 75].find((m) => c.pcs.includes(m % 12)) ?? 74; for (let e = 0; e < 8; e += 4) { let t = at(e); const u = 0.068 * sr, n = Math.floor(3 * e8 / u); for (let k = 0; k < n; k++) first.note(t + k * u, u * 1.05, top + (k & 1), 0.3 + 0.25 * k / n, { slur: k > 0 }); note('f', top, e, 3); } }
    // BASS
    const pluck = (m, e, len, vel, o) => { bass.note(this.when(at(e), 'b'), len * e8, m, v(vel), o); note('b', m, e, len); }, nextRoot = () => { const n = sc.chords[i + 1] ?? S[F[(this.sec + 1) % F.length][0]].chords[0]; return this.low(n[0].bass); };
    if (!bassTune) {
      const a = this.low(ch[0].bass), b = ch.length > 1 ? this.low(ch[1].bass) : (() => { const f = ch[0].pcs[2], q = this.low(f); return q; })();
      if (crisis) { for (let e = 0; e < 8; e++) { const lift = e === 3 || e === 7 ? 12 : 0, m = (e >= 4 && ch.length > 1 ? b : a) + (e === 6 && name.startsWith('OS') ? 1 : 0); pluck(m + lift > 48 ? m : m + lift, e, 0.8, e % 4 === 0 ? 0.95 : lift ? 0.7 : 0.55); } }
      else if (sly && !night) { const to = nextRoot(), dir = to >= b ? -1 : 1; [a, a + (r() < 0.5 ? 7 : 4 - (ch[0].pcs.includes((ch[0].root + 3) % 12) ? 1 : 0)), to + dir * 2, to + dir].forEach((m, k) => { if (!(stop && k > 1)) pluck(m > 48 ? m - 12 : m, k * 2, 0.7, k ? 0.6 : 0.8); }); } // tiptoe: short steps creeping up on the next root
      else if (night) { pluck(a, 0, 5, 0.55); if (r() < 0.6 && ch.length > 1) pluck(b, 4, 3.5, 0.45); else if (r() < 0.5) pluck(a + 7 > 46 ? a - 5 : a + 7, 4, 3.5, 0.38); }
      else { pluck(a, 0, 1.7, 0.85); if (!laidOff && !stop) pluck(b, 4, 1.7, 0.74); if (i % 4 === 3 && !stop && !lean) { const to = nextRoot(); pluck(to - 2 < 33 ? to + 2 : to - 2, 6, 0.9, 0.6); pluck(to - 1 < 33 ? to + 1 : to - 1, 7, 0.9, 0.66); } else if (r() < 0.2 && !lean && !stop) pluck(a + 12 > 50 ? a : a + 12, 7, 0.6, 0.45); }
    }
    // THE DODGE LAYER: somebody mutters the slither in the gaps
    if (sly && !crisis && !sc.canon) { const c = half(1), hi = c.pcs.map((p) => 60 + p).filter((m) => m > 61).sort((x, y) => x - y)[1] ?? 65; const clash = (l) => l.some((n) => n.m !== null && n.at + n.len > 5), cFree = lead === 'b' || !clash(tune) && !(laidOff && sc.underLeads && clash(under)) || lead === 'a' && !laidOff && !sc.underLeads; if ((i % 2 || stop) && (cFree || !laidOff)) { const who = cFree ? 'c' : 'a'; [2, 1, 0].forEach((k, j) => { const e = 5 + j, m = (who === 'c' ? hi : hi - 12) + k; if (who === 'c') first.note(this.when(at(e), 'c'), e8 * (j === 2 ? 0.7 : 1), m, v(0.5), { slur: j > 0 }); else second.note(this.when(at(e), 'a'), e8 * 0.9, m, v(0.45), { on: 'guitar', slur: j > 0 }); note('s', m, e, 1); }); } if (!stop) for (const e of [1, 3, 5]) drum.hit(this.when(at(e), 'd'), 'rim', v(0.2)); }
    // DRUM
    // The purse, counted aloud: eight coins, then seven, until a broke town is left counting one.
    if (s.trouble > 0.5 && !crisis && !night && this.sec % 2 === 0) for (let e = 0, left = Math.max(1, Math.round(8 - i * (0.35 + 0.7 * s.trouble))); e < left; e++) drum.hit(this.when(at(e), 'd'), 'coin', v(0.17));
    const D = (e, k, g) => { drum.hit(this.when(at(e), 'd'), k, v(g), this.low(ch[e >= 4 ? ch.length - 1 : 0].bass)); note('d', null, e, 0); };
    if (night) { if (r() < 0.9) drum.swirl(this.when(at(0), 'd'), (4 + r()) * e8, v(0.3)); if (r() < 0.6) drum.swirl(this.when(at(4), 'd'), (3.6 + r()) * e8, v(0.25), -1); }
    else if (crisis) { for (const e of [0, 4]) D(e, 'low', 0.55); D(3, 'low', 0.3); for (let e = 0; e < 8; e++) D(e, e % 4 === 2 ? 'slap' : 'tap', e % 4 === 2 ? 0.8 : 0.36); if (i % 4 === 3) for (let k = 0; k < 6; k++) D(6 + k / 3, 'tap', 0.3 + k * 0.09); }
    else if (laidOff) { D(0, 'foot', 0.6); D(4, 'foot', 0.45); if (i % 2) D(6, 'rim', 0.4); }
    else { if (!lean) { // the brush changes its stroke from strain to strain, and sometimes rests
        const way = this.sec % 3, sw = (e, d, g, dir) => { if (r() < 0.86 && !(stop && e > 2)) drum.swirl(this.when(at(e), 'd'), d * (0.9 + 0.25 * r()) * e8, v(g), dir); }; if (way === 0) { sw(0, 2.2, 0.7, 1); sw(4, 2.2, 0.6, -1); } else if (way === 1) sw(i % 2 ? 3.5 : 0, 4, 0.55, i % 2 ? -1 : 1); else { sw(0, 1.8, 0.62, 1); if (i % 2) sw(5, 2.4, 0.6, -1); } } D(2, 'tap', 0.62); if (!stop) { D(6, 'tap', 0.68); if (r() < 0.75) D(3, 'tap', 0.24); if (r() < 0.75) D(7, 'tap', 0.3); if (i % 8 === 7) { D(5, 'tap', 0.4); D(6.5, 'tap', 0.4); D(7, 'slap', 0.6); } } if (!dawn) { D(0, 'low', 0.3); if (!stop) D(4, 'low', 0.22); } if (lean) D(5, 'rim', 0.28); if (stop) D(4, 'rim', 0.5); }
    this.nextBar = Math.round(T0 + 4 * beat); this.bar++;
  }
  // Adds n (at most BLOCK) samples to L and R.
  block(L, R, n) {
    if (!this.free) { if (this.turn) this.breakIn(); } if (!this.free) while (this.nextBar < this.t + n + this.sr * 0.13) this.compose();
    const s = this.send.fill(0); this.first.render(L, R, s, this.t, n); this.bass.render(L, R, s, this.t, n); this.second.render(L, R, s, this.t, n); this.drum.render(L, R, s, this.t, n); this.hall.render(s, L, R, n); this.t += n;
    if (!this.free) { const g0 = this.gain, g1 = g0 + ((this.chart === 'crisis' ? 0.78 : this.chart === 'night' ? 2.3 : this.chart === 'evening' ? 1.05 : 1.12) - g0) * 0.004; for (let i = 0; i < n; i++) { const g = g0 + (g1 - g0) * i / n; L[i] *= g; R[i] *= g; } this.gain = g1; } // a crisis is busier, so it needs no extra volume; night is quieter, but not lost
  }
}
