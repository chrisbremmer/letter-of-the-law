// createAudio(ctx): the live score, stingers, interface sounds and harbour. See NOTES.md for the state it listens to.
import { hz, rng } from './dsp.js';
import { createBand } from './score.js';
const clamp = (v, d = 0) => { const n = Number(v ?? d); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : d; };
const mix = (a, b, u) => a + (b - a) * u, ramp = (x, a, b) => clamp((x - a) / (b - a));

// Seats on the stage: [pan, tone (low-pass Hz), hall send]
const SEATS = { lead: [-0.12, 12000, 0.34], bass: [0.1, 1900, 0.16], chop: [0.34, 7000, 0.26], pad: [-0.3, 2600, 0.3], glow: [0.24, 3600, 0.42], harp: [-0.42, 8000, 0.4], purse: [0.5, 7000, 0.3], sly: [-0.5, 10000, 0.24], crisis: [0, 3000, 0.3], perc: [0.04, 6000, 0.2] };
const LEVEL = { fiddle: 0.62, cello: 0.72, ens: 0.5, conc: 0.55, harm: 0.5, pizz: 0.6, harp: 0.5, foot: 0.5, brush: 0.085, drum: 0.6, ratchet: 0.1, coin: 0.05, bell: 0.16 };
const RELEASE = { fiddle: 0.09, cello: 0.12, ens: 0.16, conc: 0.06, harm: 0.2, pizz: 0.12, harp: 0.3 };
const JITTER = { fiddle: 0.011, cello: 0.012, ens: 0.014, conc: 0.008, harm: 0.012, pizz: 0.007, harp: 0.008 }; // seconds, one standard deviation
const TAKES = { foot: 3, brush: 3, drum: 3, ratchet: 4, coin: 3, hover: 3, click: 3, page: 2, quill: 4, gull: 4, creak: 2, mug: 3, crate: 3 };
const FX = { hover: 0.17, click: 0.3, toggle: 0.26, refuse: 0.34, open: 0.3, close: 0.28, page: 0.26, quill: 0.12, tear: 0.26, wax: 0.4, stamp: 0.5, curtain: 0.22, gears: 0.24, coin: 0.16 };
export const STINGERS = ['seal', 'loophole', 'scheme', 'fine', 'win', 'loss', 'newspaper'];
export const INTERFACE = Object.keys(FX);
const RATE = 0.12; // seconds between scheduler visits

export function createAudio(ctx, { seed = 1, hall = true, bank = null, manual = false, state: first = {}, destination = ctx.destination } = {}) {
  const r = rng(seed * 7919 + 13), bufs = {}, sets = {}, alive = new Set(), log = [];
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const glide = (p, v, tau = 0.6, t = ctx.currentTime) => p.setTargetAtTime(v, t, tau);

  // ---- Desk. The limiter only touches rare peaks; the curve after it makes going over full scale impossible.
  const master = gain(1, destination), ceiling = ctx.createWaveShaper(), limiter = ctx.createDynamicsCompressor(), sum = gain(1, limiter);
  ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); });
  Object.entries({ threshold: -7, knee: 4, ratio: 12, attack: 0.003, release: 0.18 }).forEach(([k, v]) => { limiter[k].value = v; });
  limiter.connect(gain(0.68, ceiling)); ceiling.connect(master); // 0.68 undoes the gain the browser's compressor adds by itself
  const BASE = { master: 1, music: 1.42, ambience: 1.4, stingers: 1.3, interface: 1.85 };
  const vol = Object.fromEntries(['music', 'ambience', 'stingers', 'interface'].map((k) => [k, gain(BASE[k], sum)])), volume = { master: 1, music: 1, ambience: 1, stingers: 1, interface: 1 };
  const duck = gain(1, vol.music), hush = gain(1, duck), wetVol = {}; // each group's reverb obeys the same volume, duck and hush as its dry sound
  let room = null, wetDuck = null, wetHush = null, far = null;
  if (hall) { room = ctx.createConvolver(); room.normalize = false; room.channelCount = 1; room.channelCountMode = 'explicit'; room.connect(sum); wetVol.music = gain(BASE.music, room); wetDuck = gain(1, wetVol.music); wetHush = gain(1, wetDuck); wetVol.ambience = gain(BASE.ambience, room); far = gain(0.6, wetVol.ambience); vol.stingers.connect(gain(0.3, room)); vol.interface.connect(gain(0.08, room)); }
  const seat = {};
  for (const [k, [pan, tone, send]] of Object.entries(SEATS)) {
    const input = ctx.createBiquadFilter(), level = gain(1), p = ctx.createStereoPanner(); input.type = 'lowpass'; try { input.frequency.automationRate = 'k-rate'; } catch { /* Firefox decides for itself */ } input.frequency.value = tone; input.Q.value = -3; p.pan.value = pan;
    input.connect(level); level.connect(p); p.connect(hush); if (room) level.connect(gain(send, wetHush)); seat[k] = { input, level: level.gain, tone: input.frequency };
  }
  const stage = gain(1, vol.stingers), hand = gain(1, vol.interface), air = gain(1, vol.ambience);

  // ---- Notes
  function add(entries) {
    for (const [k, b] of Object.entries(entries)) {
      const a = ctx.createBuffer(b.ch.length, b.ch[0].length, b.sr); b.ch.forEach((c, i) => a.copyToChannel(c, i));
      if (k === 'hall') { if (room) room.buffer = a; continue; }
      bufs[k] = { ...b, ch: null, a }; const [name, m] = k.split(':'); if (m) (sets[name] ??= []).push([Number(m), bufs[k]]);
    }
  }
  function source(b, out, t, level, rate = 1, skip = 0) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b.a; s.playbackRate.value = rate; g.gain.value = level; s.connect(g); g.connect(out);
    if (b.loop) { s.loop = true; s.loopStart = b.loop[0] / b.sr; s.loopEnd = b.loop[1] / b.sr; }
    const v = { s, g, done: false }; alive.add(v); s.onended = () => { v.done = true; alive.delete(v); s.disconnect(); g.disconnect(); };
    const when = Math.max(ctx.currentTime, t); if (skip) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level, when + 0.012); } s.start(when, skip); return v;
  }
  const gauss = () => (r() + r() + r() - 1.5) * 1.15;
  const drift = {}; // each player is a cent or two out, and wanders
  function note(out, inst, m, t, v, dur = null) {
    const set = sets[inst]; if (!set) return null;
    const near = set.filter(([k]) => Math.abs(k - m) <= 3.6), [, b] = near.length ? near[Math.floor(r() * near.length)] : set.reduce((a, c) => (Math.abs(c[0] - m) < Math.abs(a[0] - m) ? c : a)); // neighbouring takes alternate, so a repeated note is never the same twice
    drift[inst] = clamp(((drift[inst] ?? 0.5) + (r() - 0.5) * 0.3)); const cents = (drift[inst] - 0.5) * (b.loop ? 5 : 3) + gauss() * 1.2;
    const spic = inst === 'ens' && dur !== null && dur < 0.35; // a short stroke comes off a moving bow: skip the slow start, or the note is over before it speaks
    const n = source(b, out, spic ? t : t - Math.min(b.lag, 0.07), v * LEVEL[inst], hz(m) / b.f * 2 ** (cents / 1200), spic ? 0.13 : 0); n.inst = inst; n.m = m;
    if (dur !== null) let_go(n, t + dur);
    return n;
  }
  function let_go(n, t) { const e = Math.max(ctx.currentTime, t), z = RELEASE[n.inst] ?? 0.1, p = n.g.gain; p.setValueAtTime(p.value, e); p.setTargetAtTime(0, e, z / 2.5); n.s.stop(e + z * 2.4); }
  function hit(out, name, t, level, rate = 1) { const k = TAKES[name] ? `${name}${Math.floor(r() * TAKES[name])}` : name, b = bufs[k]; return b ? source(b, out, t, level, rate * (1 + gauss() * 0.012)) : null; }

  // ---- What the town is like
  const band = createBand(seed); let state = { hour: 10, trust: 0.7, treasury: 0.8, dodge: 0, crisis: 0, rain: 0, bustle: null, tavern: null, ...first }, mood, pos = -8, clock = 0, tempo = 88, held = { pad: new Map(), glow: new Map() }, ready = false, dead = false, timer = 0, now = { root: 2, minor: false, voices: [57, 62, 66] }, quietUntil = 0;
  function read() {
    const h = ((Number(state.hour) || 0) % 24 + 24) % 24, night = Math.max(ramp(h, 19, 21), 1 - ramp(h, 5, 7)), sun = 1 - night, crisis = clamp(state.crisis), trust = clamp(state.trust, 0.7), broke = ramp(1 - clamp(state.treasury, 0.8), 0.45, 0.9), sly = clamp(state.dodge);
    const bustle = clamp(state.bustle ?? sun * (0.45 + 0.4 * Math.exp(-(((h - 11) / 3) ** 2)))), tavern = clamp(state.tavern ?? ramp(h, 17, 20) * (1 - ramp(h, 23, 24)));
    const gloom = 0.62 * (1 - trust) + 0.45 * broke, was = mood?.mode; const mode = crisis > 0.5 ? 'dire' : gloom > (was === 'wry' ? 0.36 : 0.44) ? 'wry' : 'fair'; // a little stickiness, so it does not flicker
    return { mode, night, bustle, trust, broke, sly, crisis, tavern, rain: clamp(state.rain), hour: h };
  }
  const beds = {}; let wanted = {};
  function settle(tau = 0.8) {
    const m = mood, c = m.crisis, n = m.night, L = { lead: mix(mix(1, 1.05, n), 0.78, c), bass: mix(1, 0.8, n), chop: mix(0.5, 0.8, c), pad: mix(0.3, 0.33, n) + 0.05 * m.trust, glow: mix(0.24, 0.3, n) + 0.12 * ramp(m.trust, 0.6, 1), harp: n * 0.52, purse: 0.62 * m.broke, sly: 0.62 * m.sly, crisis: 1.65 * c, perc: mix(0.55 + 0.4 * m.bustle, 1, c) * mix(1, 0.5, n * (1 - c)) };
    const soft = mix(1, 0.8, n * (1 - c)); for (const [k, v] of Object.entries(L)) glide(seat[k].level, v * soft, tau);
    glide(seat.lead.tone, mix(12000, 4200, n * (1 - c)), tau); glide(seat.glow.tone, mix(3600, 2000, n * (1 - c)), tau); glide(seat.pad.tone, mix(2600, 1700, n) + 900 * c, tau);
    const A = { seaA: 0.3 + 0.1 * c, seaB: 0.26 + 0.14 * c, market: 0.34 * m.bustle * (1 - n) * (1 - 0.5 * c) * (1 - 0.6 * m.rain), tavern: 0.3 * m.tavern, rain: 0.42 * m.rain, night: 0.3 * n * (1 - m.rain) };
    wanted = A; for (const [k, v] of Object.entries(A)) if (beds[k]) glide(beds[k].g.gain, v, Math.max(tau, 1.2));
  }

  // ---- Scheduler: half a bar at a time
  const swing = (b, s) => { const i = Math.floor(b), f = b - i; return i + (f < 0.5 ? f * 2 * s : s + (f - 0.5) * 2 * (1 - s)); };
  function half() {
    const m = mood, x = band.next(pos, m), goal = mix(mix(88 + 8 * m.bustle, 72, m.night), 108, m.crisis) - 5 * m.broke * (1 - m.crisis); tempo += (goal - tempo) * 0.35;
    const beat = 60 / (tempo * (x.lastBar && x.half ? 0.94 - 0.05 * m.night : 1)), feel = mix(mix(0.6, 0.55, m.night), 0.51, m.crisis), T = clock, at = (b) => T + swing(b, feel) * beat;
    now = { root: x.chord.root, minor: x.chord.name.endsWith('m'), voices: x.voices, mode: m.mode };
    if (T >= quietUntil) {
      for (const n of x.notes) {
        const lvl = n.bus === 'purse' ? m.broke : n.bus === 'sly' ? m.sly : n.bus === 'crisis' ? m.crisis : 1; if (lvl < 0.04) continue;
        const t = at(n.t) + gauss() * (JITTER[n.inst] ?? 0.004) + (n.bus === 'lead' ? 0.006 : 0), out = seat[n.bus].input, v = n.v * (1 + gauss() * 0.06);
        if (LEVEL[n.inst] && sets[n.inst]) note(out, n.inst, n.m, t, v, at(n.t + n.d) - at(n.t)); else hit(out, n.inst, t, v * LEVEL[n.inst], n.inst === 'bell' ? hz(n.m) / hz(62) : 1);
        if (manual) log.push({ ...n, t, end: t + at(n.t + n.d) - at(n.t) });
      }
      for (const [k, inst] of [['pad', 'harm'], ['glow', 'ens']]) { const want = new Set(x.holds[k]), h = held[k]; for (const [p, n] of h) if (!want.has(p)) { let_go(n, T + 0.02); if (manual) n.e.end = T; h.delete(p); } for (const p of want) if (!h.has(p)) { const n = note(seat[k].input, inst, p, T + r() * 0.02, 0.8); if (n) { h.set(p, n); if (manual) log.push(n.e = { bus: k, inst, m: p, t: T, end: 1e9, v: 0.8 }); } } }
      pos++;
    } else dropHeld(T);
    clock += 2 * beat;
  }
  function dropHeld(t) { for (const h of Object.values(held)) { for (const n of h.values()) { let_go(n, t); if (n.e) n.e.end = t; } h.clear(); } }

  // ---- The harbour: chance sounds over the beds
  const next = { gull: 2, crate: 3, mug: 1, creak: 4, owl: 14, buoy: 6, coin: 5 };
  const wander = {}; // spare panners, reused
  function harbour(t) {
    const m = mood, day = 1 - m.night, chance = { gull: [day * (1 - 0.7 * m.rain), 7, 0.05], crate: [m.bustle * day, 5, 0.09], coin: [m.bustle * day, 9, 0.025], mug: [m.tavern, 2.6, 0.03], creak: [0.35 + 0.65 * m.night, 11, 0.04], owl: [m.night * (1 - m.rain) * (1 - m.crisis), 38, 0.03], buoy: [m.night, 13, 0.02] };
    for (const [k, [amount, gap, level]] of Object.entries(chance)) if (t >= next[k]) {
      if (next[k] > 0 && amount > 0.08) { const p = wander[k] ??= (() => { const q = ctx.createStereoPanner(), dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = k === 'mug' ? 2200 : 4200; q.connect(dull); dull.connect(air); if (far) dull.connect(far); return q; })(); p.pan.setValueAtTime(r() * 1.6 - 0.8, t); hit(p, k === 'buoy' ? 'bell' : k, t + 0.02, level * (0.5 + r() * 0.8) * (0.5 + 0.5 * amount), k === 'buoy' ? 0.94 : 0.9 + r() * 0.2); }
      next[k] = t - Math.log(1 - r() * 0.95) * gap / Math.max(0.25, amount) + 0.4;
    }
    for (const b of Object.values(beds)) if (t > b.turn) { b.s.playbackRate.setTargetAtTime(0.94 + r() * 0.12, t, 3); b.turn = t + 9 + r() * 9; } // beds change speed a little, so they never line up again
  }
  const phase = rng(seed + 99);
  function tendBeds(t) { // only the loops that can be heard are running
    for (const [k, v] of Object.entries(wanted)) {
      const b = beds[k], loud = v > 0.002;
      if (loud && !b && bufs[k]) { const s = ctx.createBufferSource(), g = gain(0, air); s.buffer = bufs[k].a; s.loop = true; s.connect(g); s.start(t, phase() * s.buffer.duration); beds[k] = { s, g, turn: t + 4 + r() * 8, idle: 0 }; glide(g.gain, v, 1); }
      else if (b && loud) b.idle = 0;
      else if (b) { b.idle ||= t; if (t - b.idle > 9) { b.s.stop(); b.s.disconnect(); b.g.disconnect(); delete beds[k]; } }
    }
  }

  function tick() {
    if (dead || !ready) return;
    const t = ctx.currentTime, ahead = globalThis.document?.hidden ? 1.7 : 0.45; if (clock < t) clock = t + 0.08; // after a stall, carry on from now rather than rush to catch up
    while (clock < t + ahead) half();
    tendBeds(t); harbour(t);
  }

  // ---- Stingers. Short ones are built on the chord sounding now, so they cannot clash with it. Long ones stop the band.
  let last = {};
  const both = (a, b, fn) => { fn(a.gain); if (b) fn(b.gain); };
  const under = (depth, sec, t) => both(duck, wetDuck, (p) => { p.cancelScheduledValues(t); p.setTargetAtTime(depth, t, 0.05); p.setTargetAtTime(1, t + sec, 0.45); });
  const say = (inst, m, t, d, v) => note(stage, inst, m, t, v, d);
  const LINES = {
    seal(t) { // wax, stamp, and the opening fifth held up like a finished document
      hit(stage, 'stamp', t, 0.8); under(0.3, 1.5, t); const d = 50 + (now.root + 10) % 12; hit(stage, 'bell', t + 0.13, 0.2, hz(d) / hz(62));
      for (const [i, m, v] of [['harm', d - 12, 0.8], ['harm', d - 5, 0.8], ['ens', d, 1], ['ens', d + 7, 0.95], ['fiddle', d + 12, 1], ['conc', d + 12, 0.6], ['conc', d + 19, 0.7]]) say(i, m, t + 0.16, 1.35, v); return 2.2; },
    loophole(t) { // the law's own first bar, plucked; then copied out with one letter changed
      under(0.3, 1.75, t); const d = 62 + ((now.root + 10) % 12 > 6 ? (now.root + 10) % 12 - 12 : (now.root + 10) % 12), third = now.minor ? 3 : 4;
      [[0, 0], [7, 0.17], [5, 0.44], [third, 0.55]].forEach(([k, a]) => say('pizz', d + k, t + a, 0.3, 0.95)); [[0, 0.9], [7, 1.05], [5, 1.3], [third === 4 ? 3 : 4, 1.42]].forEach(([k, a], i) => say('conc', d + k + 12, t + a, i === 3 ? 0.5 : 0.12, 0.68)); hit(stage, 'ratchet', t + 1.42, 0.2); return 2.1; },
    scheme(t) { // a round: each neighbour takes up the figure sooner than the last
      under(0.35, 2.3, t); const d = 50 + (now.root + 10) % 12, third = now.minor ? 3 : 4; let a = 0;
      [0, 12, 7, 12, 19, 24].forEach((up, i) => { const s = 0.15 - i * 0.012; [0, 7, 5, third].forEach((k, j) => { if (up % 12 === 7) k = [0, 5, 5 + third, 5][j]; const m = d + up + k; if (m < 88) say('pizz', m, t + a + j * s, 0.25, 0.5 + i * 0.07); }); hit(stage, 'ratchet', t + a, 0.08 + i * 0.02); a += 0.42 - i * 0.045; }); say('conc', d + 12, t + a, 0.4, 0.7); say('conc', d + 19, t + a, 0.4, 0.7); return 2.8; },
    fine(t) { // three coins into a wooden box, and a small official sigh
      under(0.45, 0.95, t); [0, 0.13, 0.3].forEach((a, i) => { hit(stage, 'coin', t + a, 0.26 - i * 0.03, 1 - i * 0.05); hit(stage, 'crate', t + a + 0.05, 0.12, 1.5); }); const d = 62 + (now.root + 10) % 12; say('harm', d + 7, t + 0.42, 0.26, 1.1); say('harm', d + (now.minor ? 3 : 4), t + 0.7, 0.5, 1.1); return 1.4; },
    newspaper(t) { // the press, a handbell in the street, a flourish
      under(0.3, 2.0, t); hit(stage, 'printing', t, 0.42); hit(stage, 'printing', t + 0.68, 0.36, 1.03); [0, 0.14, 0.28].forEach((a) => hit(stage, 'handbell', t + 1.35 + a, 0.09, hz(74 + (now.root + 10) % 12) / hz(86))); const d = 62 + (now.root + 10) % 12, third = now.minor ? 3 : 4;
      [[0, 1.35, 0.13], [7, 1.5, 0.22], [5, 1.74, 0.1], [third, 1.86, 0.14], [0, 2.02, 0.5]].forEach(([k, a, l]) => say('conc', d + k, t + a, l, 1)); say('conc', d + 7, t + 2.02, 0.5, 0.7); return 2.9; },
    win(t) { // the last line of the tune with everyone in, and the bells
      const b = 0.6, T = t + 0.35; stop(t, 9.2);
      const mel = [[62, 0, 1], [69, 1, 1.5], [67, 2.5, 0.5], [66, 3, 1], [67, 4, 1], [72, 5, 1.5], [71, 6.5, 0.5], [74, 7, 1], [76, 8, 1.5], [74, 9.5, 0.5], [72, 10, 1], [76, 11, 1], [74, 12, 3.2]];
      for (const [m, a, d] of mel) { say('fiddle', m, T + a * b, d * b * 0.96, 1.05); say('conc', m + 12 > 86 ? m : m + 12, T + a * b, d * b * 0.92, 0.5); say('cello', m - 12, T + a * b, d * b * 0.96, 0.8); }
      for (const [a, d, bass, ...v] of [[0, 4, 38, 57, 62, 66], [4, 2, 48, 55, 60, 64], [6, 2, 43, 55, 62, 67], [8, 2, 48, 55, 60, 64], [10, 2, 45, 57, 60, 64], [12, 3.4, 38, 57, 62, 66]]) { say('pizz', bass, T + a * b, 1, 1.2); if (d >= 3) say('pizz', bass + 7, T + (a + 2) * b, 1, 1); say('harm', bass + (bass < 43 ? 12 : 0), T + a * b, d * b, 0.6); for (const m of v) { say('ens', m, T + a * b, d * b * 0.98, 0.62); } hit(stage, 'drum', T + a * b, 0.3); }
      for (const [a, k] of [[8, 1], [12, 1], [13, 0.75], [14, 1.0]]) hit(stage, 'bell', T + a * b, 0.13, k); hit(stage, 'handbell', T + 12 * b, 0.05, 1); return 9.6; },
    loss(t) { // the same call, minor and slowing, until the harmonium runs out of wind
      const T = t + 0.4; stop(t, 9.6); hit(stage, 'drum', t + 0.05, 0.45, 0.8);
      [[62, 0, 0.8], [69, 0.85, 1.3], [67, 2.2, 0.5], [65, 2.75, 1.05], [64, 3.95, 1.1], [62, 5.2, 1.4]].forEach(([m, a, d]) => { say('cello', m - 12, T + a, d, 1.1); if (a > 2) say('fiddle', m, T + a, d, 0.5); });
      [[0, 2.1, 50, 57, 65], [2.2, 1.65, 46, 58, 62], [3.95, 1.15, 45, 57, 61]].forEach(([a, d, ...v]) => v.forEach((m) => say('ens', m, T + a, d, 0.6))); hit(stage, 'wheeze', T + 5.15, 0.3); hit(stage, 'bell', T + 5.2, 0.12, 0.5); hit(stage, 'refuse', T + 8.5, 0.1, 0.7); return 9.8; },
  };
  function stop(t, sec) { both(hush, wetHush, (p) => { p.cancelScheduledValues(t); p.setTargetAtTime(0, t, 0.12); p.setTargetAtTime(1, t + sec - 0.2, 0.05); }); quietUntil = t + sec; pos = -4; band.reset(); }

  const api = {
    // Resolves when everything is baked. Interface sounds and stingers work earlier, as their parts arrive.
    ready: null,
    setState(s) { s ??= {}; for (const k of Object.keys(state)) if (k in s) state[k] = s[k]; const was = mood; mood = read(); settle(was ? 0.8 : 0.01); if (ready && mood.crisis > 0.5 && was.crisis <= 0.5) { hit(stage, 'drum', ctx.currentTime + 0.01, 0.4, 0.85); hit(stage, 'bell', ctx.currentTime + 0.01, 0.12); } return api; },
    // Plays a stinger or an interface sound now. Returns its length in seconds, or 0 if it cannot play.
    play(name) {
      if (dead || (!manual && ctx.state !== 'running' && !waking)) return 0; const t = ctx.currentTime + 0.005; // while muted, sounds are dropped rather than saved up if (t - (last[name] ?? -9) < 0.04) return 0;
      if (Object.hasOwn(LINES, name)) { if (!sets.fiddle || !sets.conc) return 0; last[name] = t; return LINES[name](t); }
      if (!Object.hasOwn(FX, name)) return 0; const n = hit(hand, name, t, FX[name] * (0.9 + r() * 0.2), 0.97 + r() * 0.06); if (!n) return 0; last[name] = t; return n.s.buffer.duration;
    },
    setVolume(group, v) { if (!Object.hasOwn(volume, group)) return false; volume[group] = clamp(v, 1); const k = volume[group] ** 1.6 * BASE[group]; glide((group === 'master' ? master : vol[group]).gain, k, 0.03); if (wetVol[group]) glide(wetVol[group].gain, k, 0.03); return true; },
    async suspend() { clearInterval(timer); timer = 0; if (ctx.state === 'running') await ctx.suspend(); },
    async resume() { if (dead) return; waking = true; try { await ctx.resume(); } finally { waking = false; } start(); tick(); },
    dispose() { if (dead) return; dead = true; clearInterval(timer); worker?.terminate(); globalThis.document?.removeEventListener('visibilitychange', tick); for (const v of alive) { v.s.onended = null; try { v.s.stop(); } catch { /* never started */ } v.s.disconnect(); v.g.disconnect(); } alive.clear(); for (const b of Object.values(beds)) { b.s.stop(); b.s.disconnect(); } master.disconnect(); for (const k of Object.keys(bufs)) delete bufs[k]; for (const k of Object.keys(sets)) delete sets[k]; },
    get info() { return { ready, voices: alive.size, tempo, mode: mood.mode, position: pos, loaded: Object.keys(bufs).length }; },
    tick, log, desk: { limiter, seat }, // for the measuring rig
  };
  let waking = false; const start = () => { if (!timer && !manual && ready && !dead) timer = setInterval(tick, RATE * 1000); };
  mood = read(); settle(0.01);

  let worker = null;
  api.ready = (async () => {
    if (bank) add(bank);
    else await new Promise((done) => {
      const inPage = async () => { const { bakeParts } = await import('./bake.js'); for (const [, make] of bakeParts(ctx.sampleRate)) { if (dead) return; add(make()); await new Promise((f) => setTimeout(f)); } done(); };
      try { worker = new Worker(new URL('./bake-worker.js', import.meta.url), { type: 'module' }); } catch { inPage(); return; }
      worker.onmessage = (e) => { if (dead) return; if (e.data) add(e.data); else { worker.terminate(); worker = null; done(); } };
      worker.onerror = () => { worker.terminate(); worker = null; inPage(); };
      worker.postMessage(ctx.sampleRate);
    });
    if (dead) return api; clock = ctx.currentTime + 0.3; ready = true; settle(0.01);
    if (!manual) { start(); globalThis.document?.addEventListener('visibilitychange', tick); } tick(); return api;
  })();
  return api;
}
