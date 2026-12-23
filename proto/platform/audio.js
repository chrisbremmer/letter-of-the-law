// Runtime audio. Baked samples plus a few gains, so the cost stays small. Nothing sounds before start(), which must run in a click.
import { SCORE, EIGHTH } from './score.js';
import { hz } from './audio-bake.js';
const BAR = EIGHTH * 6;
const clamp = (v) => Math.min(1, Math.max(0, Number(v) || 0));

const resample = (b, sr) => ({ sr, ch: b.ch.map((c) => { const o = new Float32Array(Math.floor(c.length * sr / b.sr)), k = b.sr / sr; for (let i = 0; i < o.length; i++) { const x = i * k, j = Math.floor(x); o[i] = c[j] + ((c[j + 1] ?? 0) - c[j]) * (x - j); } return o; }) });

export function buildGraph(ctx, bank, { reverb = true, seed = 1 } = {}) {
  const buffers = {};
  for (let [k, b] of Object.entries(bank)) {
    if (k === 'room' && b.sr !== ctx.sampleRate) b = resample(b, ctx.sampleRate); // a convolver refuses any other rate
    const a = ctx.createBuffer(b.ch.length, b.ch[0].length, b.sr); b.ch.forEach((c, i) => a.copyToChannel(c, i)); buffers[k] = a;
  }
  const roots = (p) => Object.entries(bank).filter(([k]) => k.startsWith(p)).map(([k, b]) => [k, b.root]);
  const sets = { pluck: roots('pluck'), celesta: roots('celesta'), reed: roots('reed') };
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const master = gain(1, ctx.destination), limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10; limit.knee.value = 6; limit.ratio.value = 8; limit.attack.value = 0.004; limit.release.value = 0.2; limit.connect(master);
  const duck = gain(1, limit), music = gain(0.8, duck), air = gain(1, duck), fx = gain(1, limit); let wet = null;
  if (reverb) { const c = ctx.createConvolver(); c.buffer = buffers.room; c.connect(gain(0.5, duck)); wet = c; }
  const sendOf = (node, v) => { if (wet) node.connect(gain(v, wet)); };
  sendOf(music, 0.22); sendOf(fx, 0.35);
  const bed = (k, v) => { const s = ctx.createBufferSource(); s.buffer = buffers[k]; s.loop = true; const g = gain(v, air); s.connect(g); s.start(0); return g; };
  const seaG = bed('sea', 0), murmurG = bed('murmur', 0);
  let r = seed >>> 0; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  let live = 0, peak = 0, played = 0;
  function play(key, when, { rate = 1, vol = 1, pan = 0, to = music, len = 0, attack = 0, release = 0.12 }) {
    when = Math.max(0, when); // humanised timing may fall just before zero, which start() refuses
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffers[key]; s.playbackRate.value = rate; s.connect(g);
    if (len) { s.loop = true; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + attack); g.gain.setValueAtTime(vol, Math.max(when + attack, when + len - release)); g.gain.linearRampToValueAtTime(0, when + len + 0.02); } else g.gain.value = vol;
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(to); } else g.connect(to);
    live++; played++; peak = Math.max(peak, live); s.onended = () => { live--; s.disconnect(); g.disconnect(); }; s.start(when); if (len) s.stop(when + len + 0.05);
  }
  function note(set, m, when, o) { const f = hz(m); let best = sets[set][0]; for (const e of sets[set]) if (Math.abs(Math.log2(e[1] / f)) < Math.abs(Math.log2(best[1] / f))) best = e; play(best[0], when, { ...o, rate: f / best[1] }); }

  let mood = { tension: 0, night: 0, bustle: 0.5, sea: 0.6 }, chart = 'fair', bar = 0, next = 0, gullAt = 3;
  function setMood(m, now = ctx.currentTime, glide = 1.5) {
    mood = { ...mood, ...m }; for (const k in mood) mood[k] = clamp(mood[k]);
    seaG.gain.setTargetAtTime(0.12 + mood.sea * 0.28, now, glide); murmurG.gain.setTargetAtTime(mood.bustle * (1 - mood.night * 0.85) * 0.42, now, glide);
  }
  function scoreBar(t0) {
    const i = bar % 16, pass = Math.floor(bar / 16) % 4;
    if (i % 4 === 0) chart = mood.tension > 0.5 ? 'foul' : 'fair'; // change key only at a phrase, so it sounds meant
    const S = SCORE[chart], c = S.chords[i], at = (e) => t0 + e * EIGHTH + (rnd() - 0.5) * 0.012, night = mood.night > 0.5, foul = chart === 'foul', v = () => 0.85 + rnd() * 0.3;
    note('pluck', c.bass, at(0), { vol: 0.45 * v() }); if (!night) note('pluck', c.bass + 7 > 50 ? c.bass - 5 : c.bass + 7, at(3), { vol: 0.32 * v() });
    const arp = night ? [[1, 0], [3, 1], [5, 2]] : foul ? [[1, 0], [2, 1], [4, 0], [5, 1]] : [[1, 0], [2, 1], [3, 2], [4, 1], [5, 0]];
    for (const [e, k] of arp) note('pluck', c.up[k], at(e), { vol: (e === 3 ? 0.3 : 0.23) * v(), pan: -0.25 });
    // The tune rests every fourth time round. A loop that never stops talking is the one people mute.
    if (pass !== 3 || foul) for (const n of S.tune[i]) {
      if (night) note('celesta', n.m + 12 > 93 ? n.m : n.m + 12, at(n.at), { vol: 0.24 * v(), pan: 0.2 });
      else if (pass === 1 || foul) note('reed', n.m - (foul ? 12 : 0), at(n.at), { vol: 0.3 * v(), pan: 0.2, len: n.len * EIGHTH * 0.93, attack: 0.04 });
      else note('pluck', n.m, at(n.at), { vol: 0.72 * v(), pan: 0.15 });
    }
    if (!night && (mood.bustle > 0.6 || pass === 3 || foul)) for (const n of S.under[i]) note('reed', n.m - (foul ? 12 : 0), at(n.at), { vol: 0.11, pan: -0.35, len: n.len * EIGHTH * 0.96, attack: 0.12, release: 0.2 });
    if (!night && mood.bustle > 0.6) { play('drum', at(0), { vol: 0.32 * v() }); play('drum', at(3), { vol: 0.16 * v(), rate: 1.25 }); for (const e of [2, 3, 5]) play('shaker', at(e), { vol: 0.2 * v(), pan: 0.4 }); }
    if (foul) play('drum', at(0), { vol: 0.35, rate: 0.7 });
    bar++;
  }
  function schedule(now, until) {
    if (next < now - 0.02) next = now + 0.06; // the page was held up: carry on from here instead of playing a burst of late notes
    while (next < until) { scoreBar(next); next += BAR; }
    while (gullAt < until) { if (gullAt >= now && mood.night < 0.6) play(`gull${Math.floor(rnd() * 3)}`, gullAt, { rate: 0.85 + rnd() * 0.3, vol: 0.07 + rnd() * 0.09, pan: rnd() * 1.6 - 0.8, to: fx }); gullAt = Math.max(gullAt, now) + 5 + rnd() * 14; }
  }
  setMood({}, 0, 0.01);
  return { setMood, schedule, master, duck,
    bell(times = 1, now = ctx.currentTime) { for (let i = 0; i < times; i++) play('bell', now + 0.02 + i * 1.5, { vol: 0.4, to: fx }); },
    stats: () => ({ live, peak, played }) };
}

export function createAudio({ phone = false } = {}) {
  let ctx = null, g = null, wanted = false, muted = false, timer = 0, mood = {}, busyMs = 0, worst = 0, bakeMs = 0, buildMs = 0, starting = null;
  // Baking starts at load, so the first click is answered at once. It falls back to the page's thread if a worker cannot run.
  const bank = new Promise((ok, no) => {
    const local = () => import('./audio-bake.js').then((m) => ok(m.bake(phone)), no);
    try { const w = new Worker(new URL(`./audio-worker.js${phone ? '?phone' : ''}`, import.meta.url), { type: 'module' });
      w.onmessage = (e) => { w.terminate(); if (e.data.bank) { bakeMs = e.data.ms; ok(e.data.bank); } else local(); }; w.onerror = (e) => { e.preventDefault(); w.terminate(); local(); }; } catch { local(); }
  });
  const tick = () => { if (ctx?.state !== 'running') return; const a = performance.now(); g.schedule(ctx.currentTime, ctx.currentTime + 1.2); const d = performance.now() - a; busyMs += d; worst = Math.max(worst, d); };
  const wake = () => { if (ctx && wanted && !muted && !document.hidden) ctx.resume().catch(() => {}); };
  // The first AudioContext on a page can block it for a third of a second. So it is made here, during loading, and kept
  // suspended; the click only resumes it. Call createAudio() before the first scene is shown.
  const make = () => { if (!ctx) try { ctx = new AudioContext({ latencyHint: 'balanced' }); ctx.suspend().catch(() => {}); } catch { ctx = null; } };
  make();
  const build = bank.then((b) => { make(); if (!ctx) return false; const a = performance.now(); g = buildGraph(ctx, b); g.setMood(mood, 0, 0.05); buildMs = performance.now() - a; return true; }).catch(() => false);
  const api = {
    get state() { return !wanted ? 'off' : muted ? 'muted' : ctx?.state ?? 'off'; }, get muted() { return muted; },
    start() { // in the click handler. Safe to call on every click: it also revives a context iOS has interrupted.
      wanted = true; make(); wake();
      return starting ??= build.then((ok) => { if (!ok) return false; g.master.gain.value = muted ? 0 : 1; timer = setInterval(tick, 100); tick(); ctx.addEventListener('statechange', tick); return true; });
    },
    setMood(m) { mood = { ...mood, ...m }; g?.setMood(m); },
    bell(n) { if (!muted) g?.bell(n); },
    duck(on) { g?.duck.gain.setTargetAtTime(on ? 0.3 : 1, ctx.currentTime, 0.15); }, // under the town crier
    mute(on) { // muted means suspended: no audio work at all
      muted = on; if (!g) return; g.master.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.04);
      if (on) setTimeout(() => { if (muted) ctx.suspend().catch(() => {}); }, 250); else wake();
    },
    stats: () => ({ state: api.state, bakeMs: Math.round(bakeMs), buildMs: +buildMs.toFixed(1), scheduleMs: +busyMs.toFixed(1), worstMs: +worst.toFixed(2), ...g?.stats(), bankMB: api.mb, seconds: +(ctx?.currentTime ?? 0).toFixed(1), rate: ctx?.sampleRate }),
    bank, get ctx() { return ctx; }, get graph() { return g; },
  };
  bank.then((b) => { api.mb = +(Object.values(b).reduce((s, x) => s + x.ch.length * x.ch[0].length * 4, 0) / 1e6).toFixed(1); }, () => {});
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); });
  return api;
}
// Renders the same graph as fast as it can: seconds of work per second of sound is the audio thread's load.
export async function renderOffline(bank, { seconds = 27, mood = {}, reverb = true, rate = 48000, bell = false } = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), g = buildGraph(ctx, bank, { reverb });
  g.setMood(mood, 0, 0.01); g.schedule(0, seconds); if (bell) g.bell(2, 1);
  const t = performance.now(), out = await ctx.startRendering();
  return { out, ms: performance.now() - t, notes: g.stats().played };
}
