// The soundtrack of Letter of the Law: a small pit band, the harbour air, and the sounds of the desk.
//   createAudio(ctx) -> { ready, setState, play, setVolume, duck, clock, suspend, resume, dispose }
//   setState({ hour 0-24, trust, trouble, dodge, rain, crowd: 0-1, crisis: 0-1 or a problem id or null })
//   play(name, { hold, gain, pan }) returns the length in seconds, or 0 if it did not play. { hold: true } keeps the band silent until play('stamp').
//   duck(true) while the crier speaks, duck(false) after.
// The band plays in a worker. The page only queues finished chunks, so a slow frame does not disturb it.
import { Stream, OVER } from './stream.js';
import { bake, modeOf, NAMES, RESTS } from './foley.js';
import { BLOCK, CALM, clean } from './conductor.js';
export { NAMES };
export const GROUPS = ['master', 'music', 'ambience', 'stingers', 'ui'];
const HOLD = 25; // longest silence, in seconds, that { hold: true } keeps if no stamp ever comes
const RELEASES = new Set(['stamp', 'seal', 'newspaper', 'win', 'loss']); // the scene has moved on: these end a hold
const AGAIN = { stinger: 0.6, ui: 0.035 }; // the same sound asked for again within this many seconds is the same event
const AHEAD = 0.8, HIDDEN = 1.7, WAKE = 1.5; // seconds of music queued; the same in a hidden tab, whose timers run once a second; how long a sound may wait for the context to start

export function createAudio(ctx, { seed = 1, worker = true, ahead = AHEAD } = {}) {
  const sr = ctx.sampleRate, N = Math.round(sr * 0.2 / BLOCK) * BLOCK, offline = typeof ctx.startRendering === 'function';
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };

  // Groups -> crier's duck -> master -> limiter -> out
  const out = gain(1, ctx.destination), trim = gain(0.59, out), limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -7; limit.knee.value = 4; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.16; limit.connect(trim);
  const master = gain(1, limit), speech = gain(1, master), bus = { master, music: gain(1, speech), ambience: gain(1, speech), stingers: gain(1, speech), ui: gain(1, speech) }, stop = gain(1, bus.music);

  let state = { ...CALM }, dead = false, paused = false, wakeUntil = 0, timer = 0;
  let w = null, local = null, base = null, sent = 0, got = 0, inFlight = 0, busy = 0, late = 0, cushion = 0, bars = [], gap = [0, 0]; // gap: from when until when the band is resting
  let heldUntil = 0, sting = null, sour = false, waiting = null; // sting: the one stinger allowed to sound. waiting: the one sound that may wait for the context to start
  const bank = {}, pool = [], live = new Set(), last = {};
  let markReady; const ready = new Promise((ok) => { markReady = ok; });
  const time = (k) => base + k * N / sr;

  function shot({ name, ch }) { const b = ctx.createBuffer(2, ch[0].length, sr); ch.forEach((c, i) => b.copyToChannel(c, i)); (bank[name] ??= []).push(b); }

  // ---- The band: ask for chunks, queue them, stay a little ahead
  function place(ch, news = []) {
    const k = got++; inFlight--; if (dead) return;
    if (base === null) base = offline ? 0 : ctx.currentTime + 0.08;
    let at = time(k);
    if (!offline && at < ctx.currentTime + 0.01) { late++; cushion = Math.min(0.9, cushion + 0.3); base += ctx.currentTime + 0.06 - at; at = time(k); } // held up: slide on from now, and plan further ahead
    for (const b of news) { while (bars.length && bars.at(-1).t >= b.t) bars.pop(); bars.push(b); } if (bars.length > 16) bars.splice(0, bars.length - 16);
    for (const [c, to] of [[0, stop], [2, bus.ambience]]) {
      const b = pool.pop() ?? ctx.createBuffer(2, N + OVER, sr), s = ctx.createBufferSource(); b.copyToChannel(ch[c], 0); b.copyToChannel(ch[c + 1], 1);
      s.buffer = b; s.connect(to); s.start(at); live.add(s); s.onended = () => { s.disconnect(); live.delete(s); if (!dead && pool.length < 24) pool.push(b); };
    }
  }
  function tick() {
    if (dead || paused || (!offline && ctx.state !== 'running')) return;
    const lead = Math.max(ahead + cushion, globalThis.document?.hidden ? HIDDEN : 0);
    while (inFlight < 10 && (base === null ? sent < 4 : time(sent) < ctx.currentTime + lead)) {
      if (!w && !local) return; sent++; inFlight++;
      if (w) w.postMessage({ type: 'chunk', n: N, id: sent }); else { chunk(); if (!offline) break; }
    }
  }
  function chunk() { const t = performance.now(), c = local.chunk(N); busy += performance.now() - t; place(c, local.band.bars.splice(0)); }
  function inPage() { // no worker: do the same work on the page, in small pieces
    if (local || dead) return; w = null; sent = got; inFlight = 0; local = new Stream(sr, seed); local.set(state);
    const it = bake(sr); (function next() { if (dead) return; const { value, done } = it.next(); if (done) return; if (value?.ready) markReady(true); else if (value) shot(value); setTimeout(next, value ? 30 : 5); })();
  }
  if (offline) local = new Stream(sr, seed);
  else {
    if (worker && typeof Worker === 'function') try {
      w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      w.onerror = (e) => { e.preventDefault?.(); w?.terminate(); w = null; for (const k in bank) delete bank[k]; inPage(); };
      w.onmessage = ({ data: m }) => { if (dead) return; if (m.type === 'chunk') { busy = m.busy; place(m.ch, m.bars); } else if (m.type === 'shot') shot(m); else if (m.type === 'baked') markReady(true); else if (m.type === 'hello') tick(); };
      w.postMessage({ type: 'init', sr, seed, state });
    } catch { w = null; }
    if (!w) setTimeout(inPage, 0);
    timer = setInterval(tick, 100); ctx.addEventListener?.('statechange', tick); globalThis.document?.addEventListener?.('visibilitychange', tick);
  }
  const send = (m) => { if (w) w.postMessage(m); else if (local) m.type === 'state' ? local.set(m.state) : local.rest(m.until); };

  // ---- The band stops at `when` and comes back on a phrase, `rest` seconds later
  function rest(when, seconds) {
    if (base === null) return; const queued = time(sent), back = Math.max(when + seconds, queued), g = stop.gain;
    gap = [when, back]; send({ type: 'rest', until: Math.round((back - base) * sr) });
    g.cancelScheduledValues(when); g.setTargetAtTime(0, when, 0.035); g.setTargetAtTime(1, Math.max(when + 0.3, queued - 0.02), 0.01);
  }

  const pause = (ms) => new Promise((r) => setTimeout(r, ms)), open = (v) => { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(v, ctx.currentTime, 0.03); };

  const api = {
    ready,
    setState(s) {
      if (dead) return; const c = clean(s); let news = false; for (const k in c) if (c[k] !== state[k]) news = true; if (!news) return;
      Object.assign(state, c); sour = state.trust < (sour ? 0.48 : 0.44); send({ type: 'state', state: c });
    },
    play(name, { gain: g = 1, pan = 0, hold = false } = {}, when = ctx.currentTime) {
      if (dead || paused || !Object.hasOwn(bank, name) || (!offline && ctx.state !== 'running' && performance.now() > wakeUntil)) return 0; // while silent, sounds are dropped, not saved up
      const stinger = RESTS[name], seconds = bank[name][0].duration; if (when - (last[name]?.at ?? -9) < (stinger ? AGAIN.stinger : AGAIN.ui) && (!stinger || sting?.name === name)) return seconds;
      const set = bank[stinger ? modeOf(name, state.crisis > 0.5 ? 'crisis' : sour ? 'sour' : '') : name] ?? bank[name]; // the band's key, if that version is ready
      let i = Math.floor(Math.random() * set.length); if (set.length > 1 && i === last[name]?.i) i = (i + 1) % set.length; last[name] = { at: when, i };

      const s = ctx.createBufferSource(), v = ctx.createGain(); let p = null; s.buffer = set[i]; v.gain.value = Number.isFinite(+g) ? Math.min(2, Math.max(0, +g)) : 1; s.connect(v);
      const to = stinger ? bus.stingers : bus.ui; if (pan) { p = ctx.createStereoPanner(); p.pan.value = Math.min(1, Math.max(-1, +pan || 0)); v.connect(p).connect(to); } else v.connect(to);
      live.add(s); s.onended = () => { s.disconnect(); v.disconnect(); p?.disconnect(); live.delete(s); if (sting?.s === s) sting = null; };
      if (!stinger) s.playbackRate.value = 0.97 + Math.random() * 0.06;
      s.start(when);
      if (!offline && ctx.state !== 'running') { // still waking, or held by a phone call: only the newest sound waits, and only while the tap is fresh, so nothing bursts out later
        const halt = (x) => { try { x.stop(); } catch { /* already over */ } }; if (waiting) halt(waiting); waiting = s;
        setTimeout(() => { if (waiting !== s) return; waiting = null; if (!dead && ctx.state !== 'running') halt(s); }, Math.max(0, wakeUntil - performance.now()));
      }

      const release = heldUntil > when && RELEASES.has(name); if (release) heldUntil = 0;
      if (stinger) { // one stinger at a time: the new one takes the stage
        if (sting) { sting.v.gain.setTargetAtTime(0, when, 0.03); try { sting.s.stop(when + 0.25); } catch { /* already over */ } }
        sting = { s, v, name }; if (hold) heldUntil = when + HOLD; rest(when, Math.max(stinger, heldUntil - when));
      } else if (release) rest(when, 0.9);
      return seconds;
    },
    // The crier is speaking: everything else steps back 6 dB.
    duck(on = true, db = 6, when = ctx.currentTime) { if (dead) return; const g = speech.gain, to = on ? 10 ** (-Math.min(40, Math.max(0, Number.isFinite(+db) ? +db : 6)) / 20) : 1; g.cancelScheduledValues(when); g.setTargetAtTime(to, when, on ? 0.06 : 0.35); },
    setVolume(group, v) { if (dead || !Object.hasOwn(bus, group) || !Number.isFinite(+v)) return false; bus[group].gain.setTargetAtTime(Math.min(1.5, Math.max(0, +v)), ctx.currentTime, 0.03); return true; },
    // Where the band is, for anything on stage that should turn in time. playing is false while it rests, so the gears can stop too.
    clock(t = ctx.currentTime) { const now = base === null ? -1 : (t - base) * sr, b = bars.findLast((x) => x.t <= now); if (!b || dead) return { playing: false, bar: 0, beat: 0, bpm: 0 }; const beat = (now - b.t) / b.len * 4; return { playing: beat < 4.02 && !(t >= gap[0] && t < gap[1]) && !paused && (offline || ctx.state === 'running'), bar: b.n, beat: Math.min(3.999, beat), bpm: b.bpm }; },
    async suspend() { if (dead || paused) return; paused = true; wakeUntil = 0; open(0); await pause(90); if (paused && !dead) await Promise.race([ctx.suspend?.(), pause(1000)]); },
    async resume() {
      if (dead) return; paused = false; wakeUntil = performance.now() + WAKE * 1000; open(1);
      await Promise.race([ctx.resume?.(), pause(1000)]); tick(); // without a tap a browser may leave this waiting for ever. If the context starts later, 'statechange' starts the band
    },
    dispose() { // the context belongs to the caller and is left as it is
      if (dead) return; dead = true; clearInterval(timer); ctx.removeEventListener?.('statechange', tick); globalThis.document?.removeEventListener?.('visibilitychange', tick); w?.terminate();
      for (const s of live) { s.onended = null; try { s.stop(); } catch { /* not started */ } s.disconnect(); } live.clear(); pool.length = 0; bars = []; for (const k in bank) delete bank[k];
      for (const g of [...Object.values(bus), stop, speech, limit, trim, out]) g.disconnect(); w = local = sting = null;
    },
    // For tests: fills an OfflineAudioContext. steps: [[seconds, fn(api, at), needsSounds], ...] run on the chunk that reaches them.
    prerender(seconds, steps = []) {
      if (steps.some(([, , sounds]) => sounds)) for (const s of bake(sr)) if (s?.ch) shot(s);
      const q = [...steps]; base = 0; while (time(got) < seconds) { while (q.length && q[0][0] <= time(got)) { const [at, fn] = q.shift(); fn(api, at); } sent++; inFlight++; chunk(); }
    },
    stats: () => ({ busyMs: busy, seconds: got * N / sr, late, nodes: live.size, stinging: !!sting, held: heldUntil > ctx.currentTime, mode: w ? 'worker' : 'page', sounds: Object.keys(bank).length }), log() { return local ? (local.band.log ??= []) : []; },
  };
  return api;
}
