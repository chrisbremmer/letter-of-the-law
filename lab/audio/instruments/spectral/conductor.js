// The conductor: reads the town's state at each bar line and tells four players what to do next. Then it mixes them into one stereo stream.
import { rng, gauss, clamp, Hall } from './dsp.js';
import { Clarinet, Bass, Accordion, Drum } from './instruments.js';
import { S, FORM, WARY, SOUR } from './score.js';
export const BLOCK = 128;
export const CALM = { hour: 12, trust: 0.7, trouble: 0, dodge: 0, crisis: 0, rain: 0, crowd: 0.5 };
// crisis may be 0 to 1, or a problem id such as 'rats', or null. Anything that is not a number is ignored, not guessed at.
export function clean(s = {}) { const o = {}; for (const k in CALM) if (s[k] !== undefined) { const v = k === 'crisis' && typeof s[k] === 'string' && !Number.isFinite(+s[k]) ? 1 : Number(s[k]); if (Number.isFinite(v)) o[k] = k === 'hour' ? ((v % 24) + 24) % 24 : clamp(v); } return o; }
export const dayness = (h) => clamp((h - 5) / 1.5) * clamp((22 - h) / 1.5); // 0 at night, 1 by day

export class Band {
  constructor(sr, seed = 1) {
    this.sr = sr; this.r = rng(seed); this.clar = new Clarinet(sr, seed + 1); this.bass = new Bass(sr, seed + 2); this.acc = new Accordion(sr, seed + 3); this.drum = new Drum(sr, seed + 4); this.hall = new Hall(sr, 0.85, false);
    this.send = new Float32Array(BLOCK); this.t = 0; this.nextBar = Math.round(sr * 0.15); this.state = { ...CALM }; this.chart = null; this.sec = 0; this.bar = 0; this.bpm = 112; this.log = null; this.prevUp = [57, 60, 65]; this.wander = 0; this.lag = { c: 0, b: 0, a: 0, d: 0 }; this.accLow = 0; this.free = false; this.gain = 1; this.on = {}; this.turn = false; this.barAt = 0; this.half = 0; this.bars = []; this.flags();
  }
  set(s) { Object.assign(this.state, clean(s)); this.flags(); const want = this.chartFor(this.state); this.turn = !!this.chart && want !== this.chart; }
  // Switches with a little stickiness, so a value resting on a threshold does not make the band dither.
  flags() { const s = this.state, on = this.on, g = (k, v, at) => { on[k] = v > at + (on[k] ? -0.02 : 0.02); }; g('crisis', s.crisis, 0.5); g('dodge', s.dodge, 0.5); g('lean', s.trouble, 0.37); g('broke', s.trouble, 0.7); g('wary', 1 - s.trust, 0.54); g('sour', 1 - s.trust, 0.67); }
  // A crisis breaks in, and lets go, at the next half bar: whatever was planned after that point is torn up.
  // Night and morning wait for the bar line. compose() does the rest.
  breakIn() {
    this.turn = false; const want = this.chartFor(this.state); if (want === this.chart || (want !== 'crisis' && this.chart !== 'crisis')) return;
    const lead = Math.round(0.03 * this.sr), at = [this.barAt, this.half].find((t) => t >= this.t + lead && t < this.nextBar); if (at === undefined) return;
    for (const p of [this.clar, this.bass, this.acc, this.drum]) p.cut(at - lead); if (this.log) for (let i = this.log.length - 1; i >= 0 && i > this.log.length - 200; i--) if (this.log[i].t * this.sr >= at - 1) this.log.splice(i, 1);
    this.bars = this.bars.filter((b) => b.t < at); this.nextBar = at;
  }
  chartFor(s) { if (this.on.crisis) return 'crisis'; const d = dayness(s.hour); return d < 0.5 ? 'night' : s.hour > 17.5 ? 'evening' : 'day'; }
  // The band stops for a stinger, then comes back in at the next phrase.
  rest(until) { for (const p of [this.clar, this.bass, this.acc, this.drum]) p.hush(this.t); this.nextBar = Math.max(this.t + 1, Math.round(until)); if (this.bar % 4) this.bar += 4 - this.bar % 4; }
  // One body each. A player drifts ahead or behind over several notes and is pulled back by the others; on top comes a small slip on every note.
  // The clarinet starts early because its reed takes a moment to speak, the accordion too. Drum and bass hold the time. All of it grows when the town (and so the band) stops pulling together.
  when(t, who) { const loose = 1 - clamp(this.state.trust / 0.4), own = { c: 0.007, b: 0.0032, a: 0.0055, d: 0.0024 }[who]; this.lag[who] = this.lag[who] * 0.86 + gauss(this.r) * own * 0.55; return t + ({ c: -0.021, b: -0.004, a: -0.012, d: 0 }[who] + this.lag[who] * (1 + loose) + gauss(this.r) * (own * 0.62 + 0.011 * loose)) * this.sr; }
  voicing(ch, lo = 55) { // the three or four closest notes to the last chord, so the hand barely moves
    const want = ch.pcs.length > 3 ? ch.pcs.filter((p, i) => i !== 2 || ch.pcs.length > 4).slice(0, 3) : ch.pcs, up = want.map((p) => { let best = 0, d = 99; for (let m = lo; m < lo + 14; m++) if (m % 12 === p) { const x = Math.min(...this.prevUp.map((q) => Math.abs(q - m))) + Math.abs(m - lo - 6) * 0.15; if (x < d) { d = x; best = m; } } return best; }).sort((a, b) => a - b); return (this.prevUp = up);
  }
  low(p) { let m = 34 + ((p - 34) % 12 + 12) % 12; return m > 44 ? m - 12 : m; } // Bb1 to G#2, plus A1
  compose() {
    const s = this.state, r = this.r, want = this.chartFor(s), sr = this.sr; let entered = false;
    if (want !== this.chart) { const was = this.chart; if (!(was === 'day' && want === 'evening') || this.bar % 4 === 0) { this.chart = want; this.sec = want === 'crisis' && was ? 1 : 0; this.bar = 0; entered = true; this.home = was === 'crisis'; } }
    let F = FORM[this.chart], [name, lead] = this.home ? ['OUT', 'c'] : F[this.sec]; if (this.bar >= S[name].chords.length) { this.bar = 0; if (this.home) this.home = false; this.sec = (this.sec + (this.last === 'OUT' ? 0 : 1)) % F.length; if (this.last === 'OUT') this.sec = 1; [name, lead] = F[this.sec]; }
    this.last = name; const piece = name, chart = this.chart, night = chart === 'night', crisis = chart === 'crisis', eve = chart === 'evening', sour = 1 - clamp((s.trust - 0.15) / 0.3); if (!crisis && this.on.wary) name = (this.on.sour ? SOUR : WARY)[name] ?? name;
    const sc = S[name], i = this.bar, laidOff = this.on.broke && !crisis; if (laidOff && piece === 'A2' && lead === 'a' && !night) lead = 'b'; const ch = sc.chords[i], tune = sc.tune[i], under = sc.under[i], bassTune = lead === 'b' ? tune.map((n) => ({ ...n, m: n.m && n.m - 24 })) : sc.canon && laidOff && i ? sc.tune[i - 1].map((n) => ({ ...n, m: n.m && n.m - 24 })) : sc.bassTune?.[i]; // with no accordionist, the bass has to do the obeying
    // tempo: glides, except that a crisis jumps
    const dawn = s.hour < 8 && !night, goal = crisis ? 138 : night ? 78 : (eve ? 101 : dawn ? 104 : 112) - s.trouble * 7 + s.trust * 3 + s.dodge * 2; this.bpm = entered || this.free ? goal : this.bpm + (goal - this.bpm) * 0.4; this.wander = this.wander * 0.7 + gauss(r) * 0.003;
    const beat = 60 / (this.bpm * (1 + this.wander)) * sr, e8 = beat / 2, sw = crisis ? 0 : (night ? 0.08 : eve ? 0.2 : 0.15) + gauss(r) * 0.018, T0 = this.nextBar, at = (e) => T0 + (Math.floor(e / 2) * 2 + (e % 2 >= 1 ? 1 + sw + (e % 2 - 1) * (1 - sw) : (e % 2) * (1 + sw))) * e8;
    const v = (x) => clamp(x * (1 + gauss(r) * 0.07)), ph = 0.92 + 0.08 * Math.sin(Math.PI * ((i % 4) + 0.5) / 4), lean = this.on.lean && !crisis, sly = this.on.dodge;
    const { clar, bass, acc, drum } = this; for (const p of [clar, bass, acc]) p.sour = sour * 0.8 + (crisis ? 0.1 : 0); acc.leak = clamp((s.trouble - 0.3) * 1.4); const note = (who, m, e, len) => this.log?.push({ who, m, bar: this.count, t: at(e) / sr, len: len * e8 / sr, sec: name, e });
    this.count = (this.count ?? -1) + 1; this.barAt = T0; this.half = Math.round(at(4)); this.bars.push({ t: T0, len: Math.round(4 * beat), n: this.count, bpm: +this.bpm.toFixed(1), chart, sec: name }); this.log?.push({ who: 'bar', t: T0 / sr, sec: name, lead, chart, i, bpm: this.bpm });
    // THE TUNE
    const lost = (n) => this.on.broke && !crisis && n?.m != null && n.m % 12 === 11; // the key for B natural has been sold: only its pad clicks
    const sing = (who, notes, gain, shift = 0, legato = false, plain = false) => {
      if (laidOff) who = 'c'; if (who === 'c' && piece === 'A3' && !night && (laidOff || this.on.wary) && i < 4) shift = -12; if (who === 'c' && night && /^[AWS][123]/.test(name)) shift = -12; // with the accordionist gone the clarinet covers; in hard times the last eight starts in the low register, then leaps back up for its climax
      notes.forEach((n, k) => {
        if (n.m === null) return; if (who === 'c' && lost(n)) { drum.hit(this.when(at(n.at), 'c'), 'key', v(0.5)); return; } const run8 = n.len === 1 ? notes.slice(0, k).reverse().findIndex((x) => x.len !== 1 || x.m === null) : 0, leap = k && notes[k - 1].m !== null ? n.m - notes[k - 1].m : 0, feel = plain || crisis ? 0 : (i % 4 === 0 && n.at === 0 ? 0.009 : 0) - Math.min(4, run8 < 0 ? k : run8) * 0.0035 + (leap > 4 && n.len > 1 ? 0.011 : 0); /* sits back on a new phrase, hurries through a run, leans on the top of a leap */ let m = n.m + shift, t = this.when(at(n.at), who) + feel * sr, end = at(n.at + n.len), prev = lost(notes[k - 1]) ? null : notes[k - 1], next = notes[k + 1], step = prev?.m != null && Math.abs(prev.m - n.m) <= 2; const strong = n.at % 4 === 0 ? 0.08 : n.at % 2 ? -0.07 : 0, rise = clamp((m - 60) / 40) * 0.12, vel = v((gain + strong + rise + (next?.m != null && next.m - n.m > 4 ? -0.04 : 0) + clamp(leap, 0, 9) * 0.009 + 0.05 * Math.sin(Math.PI * clamp((i % 4 + n.at / 8) / 3.4))) * ph);
        const len = end - t; note(who, m, n.at, n.len);
        if (who === 'a') return acc.note(t, len * (n.len > 1 && !legato && !night ? 0.8 : 0.96), m, vel, { reg: 'lead' });
        const slip = step && n.len === 1 && prev.len === 1, slur = prev?.m != null && (slip || legato || night || (n.len >= 2 && prev.len === 1 && r() < 0.6)); const joins = next && next.m !== null && (legato || night || next.len === 1 && n.len === 1);
        const orn = !plain && !crisis && !slur && n.len >= 2 && r() < (night ? 0.06 : 0.1 + 0.16 * s.trust), run = !plain && !crisis && !night && n.len >= 3 && r() < 0.35 * s.trust; const hold = joins ? len * 1.02 : len * (n.len >= 3 ? 0.9 : n.len === 2 && !night ? 0.62 + r() * 0.12 : 0.82), vib = n.len >= 3 ? (night ? 0.8 : 0.5) : 0;
        if (orn && !run) { const g = 0.045 * sr; clar.note(t - g, g, m - 1, vel * 0.8, { slur: false }); clar.note(t, hold, m, vel, { slur: true, vib }); } // a crushed note from below
        else if (run) { const u = 0.075 * sr, up = ch.at(-1).pcs.includes((m + 1) % 12) ? 1 : 2; clar.note(t, u, m, vel, { slur }); clar.note(t + u, u, m + up, vel * 0.85, { slur: true }); clar.note(t + 2 * u, hold - 2 * u, m, vel * 0.95, { slur: true, vib }); } // a turn on long notes
        else clar.note(t, hold, m, vel, { slur, vib, scoop: !plain && !slur && !crisis && n.len >= 2 && r() < 0.18 + sour * 0.25 ? -0.8 : 0 });
      });
    };
    const base = night ? 0.4 : crisis ? 0.9 : eve ? 0.62 : dawn ? 0.55 : 0.7, leg = !!sc.slur, inst = lead === 'a' ? 'a' : 'c';
    if (lead !== '-' && lead !== 'b') { if (sc.underLeads && laidOff) sing('c', [...under.filter((u) => !tune.some((n) => n.m !== null && n.at < u.at + u.len && u.at < n.at + n.len)), ...tune].filter((n) => n.m !== null).sort((x, y) => x.at - y.at), base); else if (sc.underLeads) { sing('a', under, base, 0, false); sing('c', tune, base * 0.85, 0, true); } else sing(inst, tune, base, 0, leg); if (lead === 't' && !laidOff) sing('a', tune, base * 0.62, -12, leg); }
    if (sc.canon && i && !laidOff) sing(inst === 'c' ? 'a' : 'c', sc.tune[i - 1], base * 0.8, -12, false, true); // to the letter: no ornaments
    if (bassTune) for (const n of bassTune) if (n.m !== null) { bass.note(this.when(at(n.at), 'b'), n.len * e8 * 0.9, n.m, v(0.95), { slap: n.at === 0 }); note('b', n.m, n.at, n.len); }
    // ACCORDION: off-beat stabs by day, a sustained inner line when trusted, a slow breath at night
    const out = lead === '-' && !night && !crisis ? 1.35 : 1; // with no tune to stay under, the others play out
    const half = (k) => ch[Math.min(k, ch.length - 1)], chop = (e, vel, len = 0.75) => { const c = half(e >= 4 ? 1 : 0), hand = [...this.voicing(c)]; if (crisis && hand[1] - hand[0] < 3) hand.push(hand.shift() + 12); /* open the hand: a low second under a fast band is only mud */ const t = this.when(at(e), 'a'), roll = (0.0015 + 0.004 * r()) * sr * (r() < 0.25 ? -1 : 1), hold = len * e8 * (0.9 + 0.2 * r()); /* a hand, not a switch: the fingers land one after another */ hand.forEach((m, q) => { acc.note(t + q * roll + gauss(r) * 0.0018 * sr, hold + gauss(r) * 0.006 * sr, m, v(vel * out) * (q === hand.length - 1 ? 1.08 : 0.95)); note('chord', m, e, len); }); };
    const stop = tune.some((n) => n.m === null && n.len === 4 && n.at > 0) && !sc.bassTune && !crisis && !night && name !== 'VAMP'; // the band stops dead where the tune does; only the dodge fills the hole
    if (night) { if (!laidOff) for (let k = 0; k < ch.length; k++) for (const m of this.voicing(ch[k], 53)) { acc.note(this.when(at(k * 4), 'a'), (8 / ch.length) * e8 * 0.97, m, v(0.07), { reg: 'pad', swell: true }); note('chord', m, k * 4, 8 / ch.length); } }
    else if (crisis) { const st = name.startsWith('OS') ? [[2, 0.5], [5, 0.45], [6, 0.5]] : i % 2 ? [[2, 0.5], [3, 0.4], [6, 0.55], [7, 0.4]] : [[2, 0.55], [6, 0.55]]; for (const [e, g] of st) chop(e, g, 0.55); if (lead === 'c' && !name.startsWith('OS')) for (const n of under) if (n.m !== null) { acc.note(at(n.at), n.len * e8 * 0.96, n.m - 12, 0.34, { reg: 'pad', swell: true }); note('u', n.m - 12, n.at, n.len); } }
    else if (!laidOff) { if (!(lean && i % 2)) for (const e of [2, 6]) if (!(stop && e > 4)) chop(e, (lead === 'a' ? 0.3 : 0.42) * ph * (dawn ? 0.75 : 1), eve ? 1 : 0.7 + r() * 0.15);
      if (lead === 'c' && !sc.underLeads && !sc.canon && s.trust > 0.5 && !lean && (this.sec > 1 || eve)) for (const n of under) if (n.m !== null) { acc.note(this.when(at(n.at), 'a'), n.len * e8 * 0.95, n.m - 12, v(0.3), { reg: 'pad', swell: n.len > 4 }); note('u', n.m - 12, n.at, n.len); } }
    else if (i % 4 === 0) acc.note(at(0), 5 * e8, this.voicing(ch[0])[1], 0.16, { reg: 'pad' }); // laid off: one wheeze from the doorway
    // CLARINET behind an accordion tune: fills the gaps
    if (inst === 'a' && lead === 'a' && !sc.underLeads && !sc.canon && !crisis && !laidOff && !night && !sly) { const c = half(1), pool = []; for (let m = 60; m < 80; m++) if (c.pcs.includes(m % 12)) pool.push(m); const near = Math.floor(r() * (pool.length - 3)), seq = r() < 0.5 ? [0, 1, 2] : [2, 1, 0]; if (i % 2 || r() < 0.3) seq.forEach((k, j) => { const e = 4 + j, m = pool[near + k], len = j === 2 ? 1.6 : 1; clar.note(this.when(at(e), 'c'), len * e8 * 0.98, m, v(0.42), { slur: j > 0 }); note('f', m, e, len); }); }
    if (crisis && lead === 'a') { const c = half(0), top = [74, 73, 76, 77, 75].find((m) => c.pcs.includes(m % 12)) ?? 74; for (let e = 0; e < 8; e += 4) { let t = at(e); const u = 0.068 * sr, n = Math.floor(3 * e8 / u); for (let k = 0; k < n; k++) clar.note(t + k * u, u * 1.05, top + (k & 1), 0.3 + 0.25 * k / n, { slur: k > 0 }); note('f', top, e, 3); } }
    // BASS
    const pluck = (m, e, len, vel, o) => { bass.note(this.when(at(e), 'b'), len * e8, m, v(vel * out), o); note('b', m, e, len); }, nextRoot = () => { const n = sc.chords[i + 1] ?? S[F[(this.sec + 1) % F.length][0]].chords[0]; return this.low(n[0].bass); };
    if (!bassTune) {
      const a = this.low(ch[0].bass), b = ch.length > 1 ? this.low(ch[1].bass) : (() => { const f = ch[0].pcs[2], q = this.low(f); return q; })();
      if (crisis) { for (let e = 0; e < 8; e++) { const lift = e === 3 || e === 7 ? 12 : 0, m = (e >= 4 && ch.length > 1 ? b : a) + (e === 6 && name.startsWith('OS') ? 1 : 0); pluck(m + lift > 48 ? m : m + lift, e, 0.8, e % 4 === 0 ? 0.95 : lift ? 0.7 : 0.55); } }
      else if (sly && !night) { const to = nextRoot(), dir = to >= b ? -1 : 1; [a, a + (r() < 0.5 ? 7 : 4 - (ch[0].pcs.includes((ch[0].root + 3) % 12) ? 1 : 0)), to + dir * 2, to + dir].forEach((m, k) => { if (!(stop && k > 1)) pluck(m > 48 ? m - 12 : m, k * 2, 0.7, k ? 0.6 : 0.8); }); } // tiptoe: short steps creeping up on the next root
      else if (night) { pluck(a, 0, 5, 0.55); if (r() < 0.6 && ch.length > 1) pluck(b, 4, 3.5, 0.45); else if (r() < 0.5) pluck(a + 7 > 46 ? a - 5 : a + 7, 4, 3.5, 0.38); }
      else { pluck(a, 0, 1.7, 0.85); if (!laidOff && !stop) pluck(b, 4, 1.7, 0.74); if (i % 4 === 3 && !stop && !lean) { const to = nextRoot(); pluck(to - 2 < 33 ? to + 2 : to - 2, 6, 0.9, 0.6); pluck(to - 1 < 33 ? to + 1 : to - 1, 7, 0.9, 0.66); } else if (r() < 0.2 && !lean && !stop) pluck(a + 12 > 50 ? a : a + 12, 7, 0.6, 0.45); }
    }
    // THE DODGE LAYER: somebody mutters the slither in the gaps
    if (sly && !crisis && !sc.canon) { const c = half(1), hi = c.pcs.map((p) => 60 + p).filter((m) => m > 61).sort((x, y) => x - y)[1] ?? 65; const clash = (l) => l.some((n) => n.m !== null && n.at + n.len > 5), cFree = lead === 'b' || !clash(tune) && !(laidOff && sc.underLeads && clash(under)) || lead === 'a' && !laidOff && !sc.underLeads; if ((i % 2 || stop) && (cFree || !laidOff)) { const who = cFree ? 'c' : 'a'; [2, 1, 0].forEach((k, j) => { const e = 5 + j, m = (who === 'c' ? hi : hi - 12) + k; if (who === 'c') clar.note(this.when(at(e), 'c'), e8 * (j === 2 ? 0.7 : 1), m, v(0.5), { slur: j > 0 }); else acc.note(this.when(at(e), 'a'), e8 * 0.7, m, v(0.3)); note('s', m, e, 1); }); } if (!stop) for (const e of [1, 3, 5]) drum.hit(this.when(at(e), 'd'), 'rim', v(0.2)); }
    // DRUM
    // The purse, counted aloud: eight coins, then seven, until a broke town is left counting one.
    if (s.trouble > 0.5 && !crisis && !night && this.sec % 2 === 0) for (let e = 0, left = Math.max(1, Math.round(8 - i * (0.35 + 0.7 * s.trouble))); e < left; e++) drum.hit(this.when(at(e), 'd'), 'coin', v(0.17));
    const D = (e, k, g) => { drum.hit(this.when(at(e), 'd'), k, v(g * out), this.low(ch[e >= 4 ? ch.length - 1 : 0].bass)); note('d', null, e, 0); };
    if (night) { drum.swirl(at(0), 4.4 * e8, 0.32); drum.swirl(at(4), 4.4 * e8, 0.26, -1); }
    else if (crisis) { for (const e of [0, 4]) D(e, 'low', 0.55); D(3, 'low', 0.3); for (let e = 0; e < 8; e++) D(e, e % 4 === 2 ? 'slap' : 'tap', e % 4 === 2 ? 0.8 : 0.36); if (i % 4 === 3) for (let k = 0; k < 6; k++) D(6 + k / 3, 'tap', 0.3 + k * 0.09); }
    else if (laidOff) { D(0, 'foot', 0.6); D(4, 'foot', 0.45); if (i % 2) D(6, 'rim', 0.4); }
    else { if (!lean) { drum.swirl(at(0), 2.3 * e8, 0.7); if (!stop) drum.swirl(at(4), 2.3 * e8, 0.62, -1); } D(2, 'tap', 0.62); if (!stop) { D(6, 'tap', 0.68); if (r() < 0.75) D(3, 'tap', 0.24); if (r() < 0.75) D(7, 'tap', 0.3); if (i % 8 === 7) { D(5, 'tap', 0.4); D(6.5, 'tap', 0.4); D(7, 'slap', 0.6); } } if (!dawn) { D(0, 'low', 0.3); if (!stop) D(4, 'low', 0.22); } if (lean) D(5, 'rim', 0.28); if (stop) D(4, 'rim', 0.5); }
    this.nextBar = Math.round(T0 + 4 * beat); this.bar++;
  }
  // Adds n (at most BLOCK) samples to L and R.
  block(L, R, n) {
    if (!this.free) { if (this.turn) this.breakIn(); } if (!this.free) while (this.nextBar < this.t + n + this.sr * 0.13) this.compose();
    const s = this.send.fill(0); this.clar.render(L, R, s, this.t, n); this.bass.render(L, R, s, this.t, n); this.acc.render(L, R, s, this.t, n); this.drum.render(L, R, s, this.t, n); this.hall.render(s, L, R, n); this.t += n;
    if (!this.free) { const g0 = this.gain, g1 = g0 + ((this.chart === 'crisis' ? 0.74 : this.chart === 'night' ? 1.4 : 1) - g0) * 0.004; for (let i = 0; i < n; i++) { const g = g0 + (g1 - g0) * i / n; L[i] *= g; R[i] *= g; } this.gain = g1; } // a crisis is busier, so it needs no extra volume; night is quieter, but not lost
  }
}
