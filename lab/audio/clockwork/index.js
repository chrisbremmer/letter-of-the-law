// const audio = createAudio(ctx);  await audio.ready (optional);  resume from a click: audio.resume()
// setState({ hour: 0-24, trust, trouble, dodge, crisis, sea, rain, market, tavern: 0-1 })   play(name)   setVolume(group, 0-1)
import { createEngine, SOUNDS } from './engine.js';
import { bakeInWorker } from './bake.js';
export { SOUNDS };
export function createAudio(ctx, { phone = false, seed = 1 } = {}) {
  const e = createEngine(ctx, { seed }); let dead = false, timer = 0, busy = 0, worst = 0, wait = [];
  const flush = () => { if (first || ctx.state !== 'running') return; for (const w of wait) if (performance.now() - w.at < 1500) e.play(w.name, w.o); wait = []; };
  const step = () => { if (dead || ctx.state !== 'running') return; flush(); const a = performance.now(); e.tick(ctx.currentTime, globalThis.document?.hidden ? 2.6 : 0.9); /* a hidden tab wakes us only once a second */ const d = performance.now() - a; busy += d; worst = Math.max(worst, d); };
  let first; const ready = new Promise((ok) => { first = ok; });
  const job = bakeInWorker({ phone }, (bank) => { e.addBank(bank); if (first) { first(true); first = null; step(); } });
  timer = setInterval(step, 120); ctx.addEventListener?.('statechange', step);
  return {
    ready, complete: job.done,
    setState(s) { if (!dead) e.setState(s ?? {}); },
    play(name, o) { if (dead) return 0; if (first || ctx.state !== 'running') { if (wait.length < 8) wait.push({ name, o, at: performance.now() }); else wait = wait.slice(-7).concat({ name, o, at: performance.now() }); return 0; } return e.play(name, o); }, // returns its length in seconds. Asked for while asleep, it waits 1.5 s for the context to wake, then is forgotten
    setVolume(group, v) { return !dead && e.setVolume(group, v); }, // master, music, ambience, stingers, ui
    clock: () => e.clock(), // { bar, beat, bpm }: drive the town's gears from this and they turn in time
    resume: () => (dead ? Promise.resolve() : ctx.resume()),
    suspend: () => (dead ? Promise.resolve() : ctx.suspend()), // stops all audio work, not just the sound
    stats: () => ({ ...e.stats(), pageMs: +busy.toFixed(1), worstMs: +worst.toFixed(2) }),
    dispose() { if (dead) return; dead = true; clearInterval(timer); ctx.removeEventListener?.('statechange', step); job.cancel(); e.dispose(); }, // the context belongs to the caller and is left open
  };
}
// Renders the same engine offline. cues: [[seconds, { state } or { play }]]. Notes are added second by second, as they are live, so the timing is a fair estimate of cost.
export async function renderOffline(bank, { seconds = 60, cues = [], rate = 48000, seed = 1, only = null, layer = null } = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), e = createEngine(ctx, { seed }), log = e.record(true), todo = [...cues].sort((a, b) => a[0] - b[0]); let page = 0;
  const run = (t) => { const a = performance.now(); while (todo.length && todo[0][0] <= t + 1e-6) { const [w, c] = todo.shift(); if (c.state) e.setState(c.state, w, w === 0 ? 0.01 : 0.7); if (c.play) e.play(c.play, c, w); } e.tick(t); page += performance.now() - a; };
  e.addBank(bank); if (only) e.only(only); if (layer) e.solo(layer);
  run(0); for (let t = 0.25; t < seconds; t += 0.25) ctx.suspend(t).then(() => { run(t); ctx.resume(); });
  const t0 = performance.now(), out = await ctx.startRendering(), ms = performance.now() - t0; return { out, ms, page, log, stats: e.stats() };
}
