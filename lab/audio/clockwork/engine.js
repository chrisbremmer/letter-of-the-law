// The conductor. Reads the score a bar at a time, sets the players' levels from the state of the town, and plays stingers.
// Every function takes the time it should act on, so the same code runs live and in an offline render.
import { TUNE, CHORDS, FORM, tuneOf, voice, near, hz, midi } from './score.js';
import { resample, rng } from './dsp.js';
const clamp = (v, d = 0) => (Number.isFinite(+v) ? Math.min(1, Math.max(0, +v)) : d);
const ramp = (x, a, b) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

// Where each player stands on the stage: [level, pan, hall send].
const LAYERS = { box: [0.27, 0.16, 0.3], tune: [0.5, 0.1, 0.2], string: [0.42, -0.3, 0.2], wood: [0.34, 0.38, 0.22], pad: [0.12, -0.12, 0.3], reed: [0.2, -0.22, 0.25], sly: [0.17, 0.5, 0.2], drum: [0.62, 0.04, 0.18], hand: [0.42, 0.42, 0.25], clock: [0.5, -0.05, 0.25], bell: [0.26, -0.4, 0.6] };
const GROUPS = ['music', 'ambience', 'stingers', 'ui'];
// Who plays in each quarter of the tune. Four casts, 192 bars, before one returns. Each entry: tune, follower, accompaniment.
const box = ['box', 0], str = ['string', -12], wod = ['wood', -12], ree = ['reed', -12];
const DAY = [
  [[[box], null, 'broken'], [[box], str, 'oom'], [[ree], null, 'broken'], [[box, str], ree, 'oom']],
  [[[str], null, 'oom'], [[str], box, 'broken'], [[box], str, 'broken'], [[box, wod], ree, 'oom']],
  [[[wod], null, 'broken'], [[ree], box, 'oom'], [[box], ree, 'broken'], [[str, wod], box, 'oom']],
  [[[], null, 'broken'], [[box], wod, 'oom'], [[str], null, 'broken'], [[box, ree], str, 'oom']],
];
const DUSK = [
  [[[ree], null, 'broken'], [[ree], str, 'oom'], [[str], null, 'broken'], [[ree], box, 'oom']],
  [[[str], null, 'broken'], [[ree], box, 'broken'], [[ree], null, 'oom'], [[str], ree, 'oom']],
];
const NIGHT = [[[box], [], [box], []], [[], [box], [str], [box]]]; // half the tune at a time: the listener remembers the rest
// A crisis: three casts, each quarter with its lead and one of three machines beneath it.
const CRISIS = [
  [[[ree], 0], [[ree, str], 1], [[str, ree], 0], [[ree, box], 2]],
  [[[str, box], 1], [[ree], 2], [[ree, wod], 1], [[box, str], 0]],
  [[[box, wod], 1], [[str, wod], 0], [[ree], 2], [[ree, wod], 1]],
];
// For each machine: the low figure in semitones above the bass (null rests), the drum, the block.
const MACHINES = [
  [[0, 0, 7, 0, 12, 7, 0, 7], [[0, 1], [3, 0.55], [4, 0.75], [6, 0.6], [7, 0.4]], [2, 6]],
  [[0, null, 0, 7, 0, null, 12, 7], [[0, 1], [2, 0.6], [3, 0.45], [4, 0.8], [7, 0.55]], [2, 5, 6]],
  [[0, 12, 0, 7, 12, 0, 7, 0], [[0, 1], [3, 0.7], [6, 0.8], [7, 0.4]], [1, 4, 6]],
];
const ARPS = [[0, 1, 2, 1, 2, 1], [0, 2, 1, 0, 1, 2], [2, 1, 0, 2, 1, 0], [0, 1, 2, 0, 1, 2]];

export function createEngine(ctx, { seed = 1 } = {}) {
  const now0 = () => ctx.currentTime, buffers = {}, roots = {}, r = rng(seed), off = [];
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); off.push(g); return g; };
  const panner = (p, to) => { const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(to); off.push(s); return s; };
  // A soft-kneed curve is the last thing in the chain: whatever arrives, nothing above 0.95 leaves.
  const master = gain(1, ctx.destination), guard = ctx.createWaveShaper(), glue = ctx.createDynamicsCompressor(), sum = gain(1, glue); off.push(guard, glue);
  guard.connect(master); guard.curve = Float32Array.from({ length: 8193 }, (_, i) => { const x = (i / 4096 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); });
  const pre = gain(0.46, guard); glue.connect(pre); glue.threshold.value = -16; glue.knee.value = 12; glue.ratio.value = 3; glue.attack.value = 0.008; glue.release.value = 0.25;
  const room = ctx.createConvolver(), wetOut = gain(0.9, sum); off.push(room); room.connect(wetOut);
  const group = {}; for (const g of GROUPS) { const dry = gain(1, sum), wet = gain(1, room); group[g] = { dry, wet, v: 1 }; }
  const duck = { dry: gain(1, group.music.dry), wet: gain(1, group.music.wet) }, airDuck = { dry: gain(1, group.ambience.dry), wet: gain(1, group.ambience.wet) };
  const strip = (pan, send, to, v = 1) => { const p = panner(pan, to.dry), g = gain(v, p); if (send) { const s = gain(send, to.wet); p.connect(s); } return g; };
  const layer = {}; for (const [k, [v, p, s]] of Object.entries(LAYERS)) layer[k] = strip(p, s, duck, k === 'box' || k === 'tune' ? v : 0);
  const sting = strip(0, 0.35, group.stingers, 0.75), stingL = strip(-0.55, 0.35, group.stingers, 0.75), stingR = strip(0.55, 0.35, group.stingers, 0.75), ui = strip(0, 0.1, group.ui, 0.45), airDry = strip(0, 0, airDuck), airWet = strip(0, 0.35, airDuck);

  let live = 0, most = 0, started = 0; const log = []; let logging = false;
  // One struck, plucked or looped sound. `len` holds a looped reed for that long under a bellows-shaped envelope.
  function hit(key, when, { rate = 1, vol = 1, pan = 0, to, len = 0, attack = 0.05, release = 0.12, bend = 0, cut = 0, m = 0 }) {
    const b = buffers[key]; if (!b || !(vol > 0.0005)) return; when = Math.max(when, 0); if (logging && !m) log.push([+when.toFixed(4), key, 0, +vol.toFixed(3)]);
    let end = 0; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; s.connect(g); let tail = g;
    if (len) { s.loop = true; attack = Math.min(attack, len * 0.4); s.playbackRate.setValueAtTime(rate * 0.993, when); s.playbackRate.linearRampToValueAtTime(rate, when + attack * 1.4); // a reed starts flat, then speaks
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + attack); g.gain.linearRampToValueAtTime(vol * 0.82, when + len); g.gain.setTargetAtTime(0, when + len, release / 3); end = when + len + release * 2.2;
    } else { g.gain.value = vol; if (cut) { g.gain.setValueAtTime(vol, when + cut); g.gain.setTargetAtTime(0, when + cut, 0.025); end = when + cut + 0.2; } }
    if (bend) { s.playbackRate.setValueAtTime(rate, when); s.playbackRate.linearRampToValueAtTime(rate * 2 ** (bend / 12), when + 1.6); }
    if (pan) { tail = ctx.createStereoPanner(); tail.pan.value = pan; g.connect(tail); } tail.connect(to);
    live++; started++; most = Math.max(most, live); s.onended = () => { live--; s.disconnect(); g.disconnect(); tail.disconnect(); }; s.start(when); if (end) s.stop(end);
  }
  let flip = 0;
  function note(set, m, when, o) {
    const all = roots[set]; if (!all) return; const f = hz(m); let a = all[0], b = null; for (const x of all) { const d = Math.abs(x[2] - m); if (d < Math.abs(a[2] - m)) { b = a; a = x; } else if (x !== a && (!b || d < Math.abs(b[2] - m))) b = x; }
    if (!o.len && b && (flip ^= 1) && Math.abs(b[2] - m) <= 2) a = b; // two neighbours take turns, so a repeated note is never the same sound twice
    const own = Math.sin(m * 12.9898 + set.length * 78.2) * 4, cents = own + (r() - 0.5) * 3 + (o.cents ?? 0); // each tine and string has its own small, constant error
    if (logging) log.push([+when.toFixed(4), set, m, +(o.vol ?? 1).toFixed(3)]); hit(a[0], when, { ...o, m, rate: f / a[1] * 2 ** (cents / 1200) });
  }

  // --- what the town is like ---
  const S = { hour: 10, trust: 0.7, trouble: 0, dodge: 0, crisis: 0, sea: 0.5, rain: 0, market: null, tavern: null }; let day = 1, dusk = 0, night = 0, key = 'fair', cue = false;
  const lv = (k, v, t, glide) => layer[k].gain.setTargetAtTime(LAYERS[k][0] * v, t, glide);
  function setState(n = {}, t = now0(), glide = 0.7) {
    const was = S.hour; if (n.hour != null && Number.isFinite(+n.hour)) S.hour = ((+n.hour % 24) + 24) % 24;
    for (const k of ['trust', 'trouble', 'dodge', 'crisis', 'sea', 'rain']) if (n[k] != null) S[k] = clamp(n[k], S[k]); for (const k of ['market', 'tavern']) if (k in n) S[k] = n[k] == null ? null : clamp(n[k]);
    const h = S.hour, c = S.crisis, p = S.trouble; day = ramp(h, 5, 7.5) * (1 - ramp(h, 17, 19)); dusk = ramp(h, 17, 19) * (1 - ramp(h, 21, 22.5)); night = 1 - day - dusk;
    const up = 1 - night, poor = 1 - 0.75 * ramp(p, 0.3, 0.8); // when the money goes, the band is let go one by one
    lv('box', 1 + 0.2 * night + 0.1 * c, t, glide); lv('string', (0.95 + 0.05 * up) * (1 + 0.15 * c), t, glide); lv('wood', (0.15 + 0.85 * up) * (1 - (1 - poor) * 0.8) - 0.25 * c, t, glide);
    lv('pad', (0.25 + 0.75 * S.trust) * (0.8 + 0.5 * dusk) * poor * (1 + 0.5 * c), t, glide); lv('reed', (0.6 + 0.4 * up) * poor + 0.6 * c, t, glide); lv('sly', ramp(S.dodge, 0.1, 0.6), t, glide);
    lv('drum', up * poor * (0.55 + 0.45 * day) * (1 - 0.3 * c), t, glide); lv('hand', up * poor * 0.9 + 0.2 * c + 0.4 * S.dodge, t, glide); lv('clock', 0.55 + 0.45 * up + 0.5 * p + 0.5 * c, t, glide); lv('bell', 1, t, glide);
    beds(t, glide); const cross = (x) => (was < x && h >= x && h - was < 6) || (x === 0 && was > 18 && h < 6); if (n.hour != null) for (const x of [0, 6, 12, 18]) if (cross(x) && t - struck > 25) { strikeDue = x === 0 || x === 12 ? 4 : 2; struck = t; }
    const want = c > (key === 'foul' ? 0.4 : 0.55) ? 'foul' : S.trust < (key === 'wary' ? 0.45 : 0.35) ? 'wary' : 'fair'; cue = want !== key && want;
  }
  let struck = -99, strikeDue = 0;
  const bed = {}; const BEDS = { sea: () => 0.05 + 0.13 * S.sea, market: () => 0.17 * (S.market ?? ramp(S.hour, 6.5, 9) * (1 - ramp(S.hour, 15.5, 18.5)) * 0.7) * (1 - 0.5 * S.rain), tavern: () => 0.2 * (S.tavern ?? ramp(S.hour, 17, 19.5) * (1 - ramp(S.hour, 22, 23.8)) * 0.8), rain: () => 0.22 * S.rain, night: () => 0.17 * ramp(night, 0.2, 1) * (1 - S.rain) * (1 - 0.6 * S.crisis) };
  function beds(t, glide) { // a bed that has faded out is stopped, so silence costs nothing
    for (const k in BEDS) { const v = BEDS[k](); if (v > 0.001 && !bed[k] && buffers[k]) { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0; g.connect(airDry); s.buffer = buffers[k]; s.loop = true; s.connect(g); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(t, r() * 10); bed[k] = { s, g }; }
      if (!bed[k]) continue; bed[k].g.gain.setTargetAtTime(v > 0.001 ? v : 0, t, glide * 1.6); if (v <= 0.001) { bed[k].s.stop(t + glide * 12); delete bed[k]; } }
  }
  function addBank(bank) {
    for (const [k, b0] of Object.entries(bank)) { const b = k === 'hall' ? resample(b0, ctx.sampleRate) : b0, a = ctx.createBuffer(b.ch.length, b.ch[0].length, b.sr); b.ch.forEach((c, i) => a.copyToChannel(c, i)); buffers[k] = a; const q = /^([a-z]+)(\d\d)$/.exec(k); if (q && b0.root) (roots[q[1]] ??= []).push([k, b0.root, +q[2]]); }
    if (buffers.hall && !room.buffer) room.buffer = buffers.hall;
    setState({}, now0(), 0.4);
  }

  // --- the bar ---
  let bar = 0, pos = 0, next = 0, bpm = 116, padV = null, arpV = null, quiet = 0; const past = [];
  const target = () => 116 * day + 104 * dusk + 86 * night + (138 - (116 * day + 104 * dusk + 86 * night)) * ramp(S.crisis, 0.3, 0.9) - 8 * S.trouble * (1 - S.crisis) + 4 * S.dodge;
  function playBar(t0) {
    if (cue && (pos % 2 === 0 || S.crisis > 0.6)) { if (cue === 'foul' || key === 'foul') pos = 0; key = cue; cue = false; }
    const want = target(); bpm += Math.max(-7, Math.min(7, want - bpm)); // a flywheel: the works change speed, but never at once
    const Q = 30 / bpm, len = Q * 8, p = pos % FORM, cycle = Math.floor(pos / FORM), works = p >= 32, sec = p >> 3, ch = CHORDS[key][p], foul = key === 'foul', dark = night > 0.6 && !foul, hum = 0.006 + 0.006 * S.trouble;
    const at = (q) => t0 + q * Q + (r() + r() - 1) * hum, v = (x) => x * (0.88 + r() * 0.24), poor = S.trouble > 0.45 && !foul, mute = t0 < quiet;
    past.push([t0, len, bar, p]); if (past.length > 8) past.shift();
    // Tick, tock. When money runs short a tooth goes missing.
    if (buffers.tick) for (let b = 0; b < 4; b++) if (!(poor && b === 3 && pos % 2)) hit(b % 2 ? 'tock' : 'tick', t0 + b * 2 * Q, { vol: v(b === 0 ? 1 : 0.72), to: layer.clock });
    if (strikeDue) { for (let i = 0; i < strikeDue; i++) hit('bell67', t0 + i * 4 * Q, { vol: 0.8, to: layer.bell }); strikeDue = 0; }
    if (mute) { bar++; pos = 0; return len; }

    const cast = dark ? null : dusk > 0.5 ? DUSK[cycle % 2] : DAY[cycle % 4]; let [leads, follow, acc] = works ? [[], null, 'works'] : cast ? cast[sec] : [NIGHT[cycle % 2][sec], null, 'still'];
    const [riot, gear] = CRISIS[cycle % 3][sec % 4], machine = MACHINES[works ? (gear + 1) % 3 : gear]; if (foul) { leads = works ? [] : riot; follow = null; acc = 'alarm'; }
    if (dark && works) acc = 'still';
    const tune = tuneOf(key), soft = night > 0.5 && !foul;
    const sing = ([who, shift], notes, late, g, opt = {}) => { for (const n of notes) {
      const m = n.m + shift, t = at(n.at + late), d = n.len * Q, to = who === 'box' ? layer.box : who === 'reed' || who === 'sly' ? layer[who] : layer.tune, acc1 = n.at === 0 ? 1.1 : n.at % 2 ? 0.86 : 1;
      if (S.trouble > 0.7 && who === 'box' && n.m % 12 === (foul ? 10 : 11)) { hit('uiHover', t, { vol: 1.2, to: layer.box }); continue; } // the tine for B has been sold: only its pin clicks
      if (who === 'reed') note('reed', m, t, { vol: v(g * acc1), len: d * 0.92, attack: 0.05, to }); else if (who === 'sly') note('sly', m, t, { vol: v(g * acc1), len: Math.min(d * 0.5, 0.28), attack: 0.02, release: 0.07, to });
      else note(who === 'box' && soft ? 'soft' : who, m, t, { vol: v(g * acc1 * (who === 'wood' ? 0.75 : who === 'string' ? 0.95 : 0.8)), to, cents: poor && who === 'string' ? -14 * S.trouble : 0 });
      if (who === 'wood' && n.len >= 4) for (let q = 1; q < n.len * 2; q++) note('wood', m, at(n.at + late + q / 2), { vol: v(g * 0.3), to }); // wood cannot hold a note, so it rolls
      if (opt.free && who === 'box' && n.len >= 4 && r() < 0.3 && m + 12 <= 98) note('soft', m + 12, at(n.at + n.len - 2), { vol: v(g * 0.35), to });
    } };
    if (!works) {
      for (const [i, l] of leads.entries()) sing(l, tune[p], 0, i ? 0.55 : 1, { free: cycle > 0 || sec > 0 });
      if (!leads.length && p % 8 === 0) sing(dark ? ['box', 0] : box, tune[p], 0, 0.5); // a resting player still marks the first bar
      const before = p ? tune[p - 1] : pos ? tune[31] : null;
      // The second voice. Trusted, it obeys to the letter, one bar behind. Dodging, it plays every note as written, a quaver late and through its nose.
      if (before && !foul && S.dodge > 0.25) sing(['sly', dark ? -24 : -12], before, 1, 0.9);
      else if (before && follow && !foul && S.trust > 0.45 && !(poor && follow[0] === 'reed')) sing(follow, before, 0, 0.5 + 0.2 * S.trust);
      if (foul && p % 8 === 0 && !leads.includes(box)) sing(box, tune[p], 0, 0.9);
      if (foul && p % 8 === 4) sing(['wood', -24], tune[p], 0, 0.8);
    }

    // Accompaniment.
    const bass = (b, g, lo = 36) => note('string', near(ch[b].bass, lo), at(b * 2), { vol: v(g), to: layer.string, cents: poor ? -9 : 0 });
    const chordAt = (b) => (arpV = voice(ch[b].pcs, 52, 68, arpV));
    if (acc === 'broken' || acc === 'oom') {
      bass(0, 0.85); if (ch[2].bass !== ch[0].bass) bass(2, 0.75); else note('string', near((ch[2].bass + (ch[2].bass === ch[2].root ? 7 : 0)) % 12, 38), at(4), { vol: v(0.6), to: layer.string });
      if (acc === 'broken') { const A = ARPS[(p + cycle) % 4]; [1, 2, 3, 5, 6, 7].forEach((q, i) => note('string', chordAt(q >> 1)[A[i]], at(q), { vol: v(q % 2 ? 0.32 : 0.42), to: layer.string })); }
      else for (const q of [2, 6]) { const c = chordAt(q >> 1); note('wood', c[0], at(q), { vol: v(0.5), to: layer.wood }); note('wood', c[2], at(q), { vol: v(0.45), to: layer.wood }); if (r() < 0.7) note('string', c[1], at(q + 1), { vol: v(0.3), to: layer.string }); }
    } else if (acc === 'works') { // gears of three, five and seven teeth turn against the bar's eight; they line up again only every 105 quavers
      bass(0, 0.8); const g0 = (p - 32) * 8 + cycle * 37; for (let q = 0; q < 8; q++) { const c = voice(ch[q >> 1].pcs, 60, 76, null), g = g0 + q; if (g % 3 === 0) note('wood', c[(g / 3) % 3], at(q), { vol: v(0.75), to: layer.wood }); if (g % 5 === 0) note('string', c[(g / 5) % 3] - 12, at(q), { vol: v(0.7), to: layer.string }); if (g % 7 === 0 && p > 35) note('soft', c[(g / 7) % 3] + 24, at(q), { vol: v(0.5), to: layer.box }); }
      if (p % 4 === 0) hit('cog', at(0), { vol: 0.8, to: layer.drum }); if (p === 47) hit('wind', t0 + 4 * Q, { rate: 0.55 / Q / 2, vol: 0.9, to: layer.hand });
    } else if (acc === 'still') { bass(0, 0.75); const c = chordAt(0), g = [[2, 5], [3, 6], [1, 4], [3, 5]][(p % 2) + 2 * (cycle % 2)]; note('string', c[1], at(g[0]), { vol: v(0.4), to: layer.string }); note('string', chordAt(g[1] >> 1)[2], at(g[1]), { vol: v(0.36), to: layer.string }); if ((works || sec % 2) && r() < 0.6) note('soft', c[Math.floor(r() * 3)] + 24, at(4 + Math.floor(r() * 4)), { vol: v(0.4), to: layer.box }); }
    else { // alarm: a low hammering figure, and tremolo strings winding up the scale of the chord
      const lo = machine[0], turn = gear === 1 ? 2 : 1; for (let q = 0; q < 8; q++) { const c = ch[q >> 1]; if (lo[q] != null) note('wood', near(c.bass, 43) + (c.pcs.includes((c.bass + 7) % 12) || lo[q] !== 7 ? lo[q] : 12), at(q), { vol: v(q % 4 ? 0.55 : 0.85), cut: 0.35, to: layer.wood }); const u = voice(c.pcs, 55, 72, null); for (const h of [0, 0.5]) note('string', u[(q * turn + p + cycle) % 3], at(q + h), { vol: v(h ? 0.2 : 0.3) * (0.7 + 0.5 * (p % 4) / 3), cut: 0.14, to: layer.string }); }
      bass(0, 0.9, 31); if (ch[2] !== ch[0]) bass(2, 0.7, 31); if (p % 8 === 0) hit('bell67', at(0), { vol: 0.75, to: layer.bell }); if (p % 4 === 3) hit('wind', t0 + 4 * Q, { rate: 1.1, vol: 0.7, to: layer.hand });
    }
    if (S.dodge > 0.25 && !foul) { const c = ch[0], b0 = near(c.bass, 43); for (const [q, d] of [[0, 0], [3, 6], [4, 7], [7, -1]]) note('wood', b0 + d, at(q), { vol: v(q === 3 || q === 7 ? 0.4 : 0.6) * S.dodge, to: layer.sly }); if (p % 4 === 3) hit('slip', t0 + 4 * Q, { vol: 0.6 * S.dodge, rate: 1.1, to: layer.hand }); } // tiptoe, always through the crooked note
    if (poor) { for (const q of p % 2 ? [3] : [3, 6]) if (r() < 0.8) hit(r() < 0.5 ? 'coin' : 'coin2', at(q), { vol: v(0.22) * S.trouble, rate: 0.94 + r() * 0.1, to: layer.clock }); if (p % 4 === 2) hit('cog', at(5), { vol: 0.35, to: layer.clock, rate: 0.8 }); } // counting what is left

    // Bellows: one breath to each chord, in and out.
    if (!works || p % 8 > 3) for (let b = 0; b < 4;) { let e = b + 1; while (e < 4 && ch[e] === ch[b]) e++; padV = voice(ch[b].pcs, 55, 69, padV); const d = (e - b) * 2 * Q; for (const m of dark ? padV.slice(0, 2) : padV) note('reed', foul ? m - 12 : m, at(b * 2), { vol: v(0.75), len: d * 0.94, attack: foul ? 0.05 : 0.14 + 0.2 * night, release: 0.22, to: layer.pad }); b = e; }

    // Wooden percussion.
    if (foul) { for (const [q, g] of machine[1]) hit('skin', at(q), { vol: v(g), to: layer.drum }); for (const q of machine[2]) hit('block', at(q), { vol: v(0.7), rate: 0.8, to: layer.hand }); }
    else if (!dark) { const busy = day > 0.5; hit(busy ? 'crate' : 'skin', at(0), { vol: v(0.7), to: layer.drum }); if (!poor) hit('crate', at(4), { vol: v(0.42), rate: 1.12, to: layer.drum });
      const B = [[3, 6], [3, 6, 7], [2, 3, 6], [3, 5, 6]][(p + cycle) % 4]; for (const q of B) hit(q === 6 ? 'blockhi' : 'block', at(q), { vol: v(0.55), to: layer.hand }); if (busy && acc !== 'broken') for (const q of [1, 3, 5, 7]) hit('brush', at(q), { vol: v(0.5), to: layer.hand }); }
    if (p % 8 === 7 && !dark && !foul) hit('ratchet', t0 + 6 * Q, { rate: 0.0625 / (Q / 4), vol: 0.75, to: layer.hand }); // eight clicks geared exactly to the beat
    bar++; pos++; return len;
  }

  // --- the harbour's own events ---
  const later = { gull: 2.5, creak: 6, small: 4 };
  function events(t) {
    if (t >= later.gull) { if (night < 0.5 && buffers.gull0) hit(`gull${Math.floor(r() * 3)}`, t, { rate: 0.86 + r() * 0.26, vol: 0.05 + r() * 0.08, pan: r() * 1.6 - 0.8, to: airWet }); later.gull = t + 5 + r() * 13; }
    if (t >= later.creak) { hit('creak', t, { rate: 0.7 + r() * 0.4, vol: 0.05 + 0.07 * r(), pan: r() * 1.4 - 0.7, to: airWet }); later.creak = t + 9 + r() * 14; }
    if (t >= later.small) { const inn = BEDS.tavern() / 0.2, mk = BEDS.market() / 0.17, k = r(); if (k < inn * 0.8) hit('mug', t, { rate: 0.85 + r() * 0.3, vol: 0.1 + r() * 0.1, pan: r() - 0.2, to: airWet }); else if (k < mk) for (let i = 0; i < 3 + r() * 3; i++) hit('hammer', t + i * 0.42 + r() * 0.03, { rate: 0.95, vol: 0.05 + r() * 0.03, pan: -0.7, to: airWet }); else if (night > 0.4) hit('halyard', t, { rate: 0.8 + r() * 0.3, vol: 0.05 + r() * 0.06, pan: r() * 1.4 - 0.7, to: airWet }); later.small = t + 2.5 + r() * 7; }
  }
  function tick(t, ahead = 0.9) {
    if (!buffers.tick) return; if (next < t - 0.05) next = t + 0.08; // the page was held up: carry on from here, without a burst of late notes
    while (next < t + ahead) next += playBar(next); events(t + 0.05);
  }

  // --- stingers and interface ---
  const dip = (t, len, to = 0.3, up = 0.5) => { for (const [d, k] of [[duck, to], [airDuck, Math.min(1, to + 0.35)]]) for (const g of [d.dry, d.wet]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(k, t, 0.05); g.gain.setTargetAtTime(1, t + len, up); } };
  const seq = (set, text, t, unit, o) => { let q = 0; const bent = (m) => (key === 'foul' && !o.major && (m % 12 === 11 || m % 12 === 4) ? m - 1 : m); /* in a crisis the band is in G minor, so B and E are flat */ for (const w of text.split(' ')) { const [n, l] = w.split(':'); if (n !== 'r') for (const x of n.split('+')) note(set, bent(midi(x)), t + q * unit + (r() - 0.5) * 0.008, { to: sting, vol: 0.6, ...o, ...(o.hold ? { len: +l * unit * o.hold } : {}) }); q += +l; } return t + q * unit; };
  const STING = {
    // The stamp lands at once, under the player's hand. The motto answers it, and the bell agrees.
    seal(t) { dip(t, 2.2); hit('waxPress', t, { vol: 0.5, to: sting }); hit('stamp', t + 0.02, { vol: 1, to: sting }); const u = 0.15; seq('box', 'G5:3 D6:1 C#6:2 D6:2 G5:4', t + 0.34, u, { vol: 0.62 }); seq('string', 'G3:3 D4:1 C#4:2 D4:2 G2+D3+B3+G4:6', t + 0.34, u, { vol: 0.62 }); const e = t + 0.34 + 8 * u; hit('press', e - 0.17, { vol: 0.45, to: sting }); hit('bell67', e, { vol: 0.34, to: sting }); seq('reed', 'G3+B3+D4:6', e, u, { vol: 0.13, hold: 1 }); return 3.4; },
    // The motto stops on its crooked tooth. A door is tried. The last note does arrive, in the wrong place, very small.
    loophole(t) { dip(t, 2.3, 0.22); seq('sly', 'G3:3 D4:1 C#4:2', t, 0.15, { vol: 0.36, hold: 0.55 }); seq('wood', 'G3:3 D4:1 C#4:2', t, 0.15, { vol: 0.5 }); note('sly', midi('C#4'), t + 0.98, { vol: 0.3, len: 0.5, attack: 0.04, to: sting }); hit('spin', t + 0.95, { rate: 1.5, vol: 0.2, to: stingR }); hit('uiLatch', t + 1.6, { vol: 0.55, to: stingR }); note('box', midi('D7'), t + 1.95, { vol: 0.42, to: stingR }); note('soft', midi('G6'), t + 2.1, { vol: 0.4, to: stingR }); return 3; },
    // One neighbour tells the next: the motto enters six times, each sooner and further along the street.
    scheme(t) { dip(t, 2, 0.35); const W = [['wood', 'G3', stingL], ['string', 'D4', stingL], ['wood', 'G4', sting], ['string', 'A4', sting], ['wood', 'D5', stingR], ['box', 'G5', stingR]]; let a = t; W.forEach(([w, n, to], i) => { const b = midi(n), u = 0.105 - i * 0.008; [0, 7, 6, 7].forEach((d, k) => note(w, b + d, a + [0, 2, 3, 4][k] * u, { vol: 0.32 + i * 0.05, to })); hit('blockhi', a, { vol: 0.16, rate: 0.8 + i * 0.12, to }); a += 0.36 - i * 0.045; }); return 2.8; },
    // Down goes the lever; five coins into the box; the drawer shuts on a falling fourth.
    fine(t) { dip(t, 1.5, 0.4); hit('uiLatch', t, { vol: 0.6, to: sting }); for (let i = 0; i < 5; i++) hit(i % 2 ? 'coin2' : 'coin', t + 0.16 + i * 0.085 + r() * 0.02, { vol: 0.3 + 0.03 * i, rate: 1.06 - i * 0.035, to: i % 2 ? stingL : sting }); hit('drawer', t + 0.52, { vol: 0.8, to: sting }); note('wood', midi('D4'), t + 0.62, { vol: 0.5, to: sting }); note('wood', midi('G3'), t + 0.87, { vol: 0.65, to: sting }); note('string', midi('G2'), t + 0.87, { vol: 0.6, to: sting }); return 1.9; },
    // The canon, correct at last, over the whole band.
    win(t) { const u = 0.17, L = 'G5:3 D6:1 C#6:2 D6:2 G5:4 A5:2 B5:2 C6:3 E6:1 D6:2 F#6:2 G6:8'; dip(t, 7.6, 0.02, 1.2); quiet = t + 7.4; pos = 0; seq('box', L, t, u, { major: 1, vol: 0.6 }); seq('string', L.replace(/[56]/g, (d) => d - 1), t, u, { major: 1, vol: 0.5 }); seq('reed', 'G3+B3+D4:8 G3+B3+E4:4 G3+D4+F#4:4 G3+C4+E4:4 A3+C4+F#4:4 B3+D4+G4:9', t, u, { major: 1, vol: 0.15, hold: 0.95 });
      seq('string', 'G2:4 D3:4 E3:4 D3:4 C3:4 D3:4 G2+D3:8', t, u, { major: 1, vol: 0.7 }); seq('wood', 'r:8 G4:3 D5:1 C#5:2 D5:2 G4:4 A4:4 B4+D5+G5:4', t, u, { major: 1, vol: 0.42 }); for (const q of [0, 8, 16, 24]) hit('crate', t + q * u, { vol: 0.6, to: sting }); hit('ratchet', t + 22 * u, { rate: 0.0625 / (u / 4), vol: 0.4, to: stingR }); [0, 3, 6, 10].forEach((q, i) => { hit('bell67', t + (24 + q) * u, { vol: 0.32, rate: [1, 1.5, 1.26, 2][i], to: i % 2 ? stingR : stingL }); }); for (const [q, m] of [[26, 'D7'], [27, 'B6'], [28, 'G6'], [30, 'D7']]) note('box', midi(m), t + q * u, { vol: 0.34, to: sting }); return 8.4; },
    // The spring runs down. The motto slows, sags and stops one note short of home. The curtain lands instead.
    loss(t) { dip(t, 7.6, 0.02, 1.6); quiet = t + 7.4; pos = 0; let a = t + 0.1; [['G5', 0.42], ['D6', 0.2], ['C#6', 0.44], ['D6', 0.52], ['G5', 0.72], ['D6', 0.42], ['C#6', 0.9]].forEach(([n, d], i) => { const c = -i * i * 1.6; note('box', midi(n), a, { vol: 0.62 - i * 0.035, to: sting, cents: c, bend: i > 3 ? -0.25 * (i - 3) : 0 }); if (i % 2 === 0) hit(i % 4 ? 'tock' : 'tick', a, { vol: 0.4, to: sting }); a += d; });
      seq('string', 'G2+Bb3:5 Eb3+G3:5 C3+Eb4:4 D3+A3:4', t + 0.1, 0.2, { vol: 0.5 }); hit('slip', a - 0.2, { rate: 0.6, vol: 0.4, to: stingL }); hit('stamp', a + 1.5, { vol: 0.95, rate: 0.75, to: sting }); hit('skin', a + 1.5, { vol: 0.5, rate: 0.8, to: sting }); hit('bell67', a + 1.55, { vol: 0.34, rate: 0.5, to: sting }); return 8.4; },
    // Three sheets through the press to a chattering motto, then the bell on the boy's bicycle, or as near as brass allows.
    newspaper(t) { dip(t, 2.6, 0.25); const u = 0.1; for (let i = 0; i < 3; i++) { hit('press', t + i * 0.8 * 0.75, { vol: 0.75, to: i % 2 ? stingR : stingL }); hit('paperTurn', t + 0.1 + i * 0.6, { vol: 0.35, rate: 1.25, to: i % 2 ? stingL : stingR }); } seq('wood', 'G4:1 G4:1 G4:1 D5:1 C#5:1 C#5:1 D5:1 D5:1 G4:1 G4:1 A4:1 B4:1 D5:2 D5:1 G5:3', t + 0.17, u, { vol: 0.5 }); seq('string', 'G2:4 D3:4 E3:4 D3:3 G2+B3+G4:4', t + 0.17, u, { vol: 0.55 }); note('ding', 91, t + 1.67, { vol: 0.3, to: stingR }); note('ding', 91, t + 1.8, { vol: 0.26, to: stingR }); hit('paperOpen', t + 1.95, { vol: 0.5, to: sting }); return 3; },
    strike(t, o) { const n = Math.min(12, Math.max(1, Math.round(o.n ?? 1))); for (let i = 0; i < n; i++) hit('bell67', t + i * 1.4, { vol: 0.42, to: stingL }); return n * 1.4 + 2; },
  };
  const UI = { press: ['uiPress'], hover: ['uiHover', 0.3], latch: ['uiLatch'], deny: ['uiDeny', 0.9], key: ['uiKey', 0.5], open: ['paperOpen'], close: ['paperClose', 0.9], turn: ['paperTurn', 0.9], quill: ['quill', 0.55], wax: ['waxDrip'], melt: ['waxPress'], stamp: ['stamp', 1.2], coin: ['coin', 0.6], ratchet: ['ratchet', 0.7] };
  const lastAt = {};
  function play(name, o = {}, t = now0() + 0.005) {
    if (!buffers.tick) return 0; if (t - (lastAt[name] ?? -9) < (UI[name] ? 0.035 : 0.25)) return 0; lastAt[name] = t;
    if (STING[name]) return STING[name](t, o); const u = UI[name]; if (!u) return 0; hit(u[0], t, { vol: (u[1] ?? 0.8) * (0.9 + r() * 0.2) * clamp(o.vol ?? 1), rate: 0.96 + r() * 0.08, pan: Math.max(-1, Math.min(1, o.pan ?? 0)), to: ui }); return buffers[u[0]].duration;
  }
  function setVolume(g, v, t = now0()) { v = clamp(v, 1); const to = g === 'master' ? [master] : group[g] && [group[g].dry, group[g].wet]; if (!to) return false; for (const x of to) { x.gain.cancelScheduledValues(t); x.gain.setTargetAtTime(v * v, t, 0.03); } return true; } // squared, so half way sounds about half as loud
  return { addBank, setState, tick, play, setVolume, master, layer, sum,
    only(g) { for (const k of GROUPS) if (k !== g) { group[k].dry.gain.value = 0; group[k].wet.gain.value = 0; } }, // for measuring
    solo(k) { for (const l in layer) if (l !== k) layer[l].disconnect(); }, record(on) { logging = on; return log; },
    clock(t = now0()) { const b = past.findLast((x) => x[0] <= t); if (!b) return { bar: 0, beat: 0, bpm, form: 0 }; return { bar: b[2], beat: Math.min(3.999, (t - b[0]) / b[1] * 4), bpm: 240 / b[1], form: b[3] }; },
    stats: () => ({ voices: live, most, started, bar, key, bpm: +bpm.toFixed(1) }),
    dispose() { for (const n of off) { try { n.stop?.(); } catch { /* never started */ } n.disconnect(); } for (const k in bed) { bed[k].s.stop(); delete bed[k]; } for (const k in buffers) delete buffers[k]; for (const k in roots) delete roots[k]; } };
}
export const SOUNDS = { stingers: ['seal', 'loophole', 'scheme', 'fine', 'win', 'loss', 'newspaper', 'strike'], ui: ['press', 'hover', 'latch', 'deny', 'key', 'open', 'close', 'turn', 'quill', 'wax', 'melt', 'stamp', 'coin', 'ratchet'] };
