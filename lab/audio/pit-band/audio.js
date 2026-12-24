// createAudio(ctx): a tiny pit band for Letter of the Law. The band plays in a worker; the page only queues finished chunks.
// setState({ hour 0-24, trust, trouble, dodge, crisis, rain, crowd: all 0-1 }), play(name), setVolume(group, v), suspend(), resume(), dispose().
// play('loophole', { hold: true }) keeps the band silent until play('stamp').
import { Stream, OVER } from './stream.js';
import { bake, NAMES, RESTS } from './foley.js';
import { BLOCK, CALM, clean } from './conductor.js';
export { NAMES };
const HOLD = 25; // seconds of silence kept by play(name, { hold: true }) if no stamp ever comes
export const GROUPS = ['master', 'music', 'ambience', 'stingers', 'ui'];
export function createAudio(ctx, { seed = 1, worker = true, ahead = 1.4 } = {}) {
  const sr = ctx.sampleRate, N = Math.round(sr * 0.4 / BLOCK) * BLOCK, offline = typeof ctx.startRendering === 'function', gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const out = gain(1, ctx.destination), limit = ctx.createDynamicsCompressor(); limit.threshold.value = -7; limit.knee.value = 4; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.16;
  const trim = gain(0.59, out); limit.connect(trim); const master = gain(1, limit), bus = { master, music: gain(1, master), ambience: gain(1, master), stingers: gain(1, master), ui: gain(1, master) }, duck = gain(1, bus.music);
  let state = { ...CALM }, w = null, local = null, dead = false, paused = false, timer = 0, base = null, sent = 0, got = 0, inFlight = 0, busy = 0, late = 0, held = false, bakedOk; const bank = {}, pool = [], live = new Set(), lastAt = {};
  const baked = new Promise((ok) => { bakedOk = ok; }), shot = (s) => { const b = ctx.createBuffer(2, s.ch[0].length, sr); s.ch.forEach((c, i) => b.copyToChannel(c, i)); (bank[s.name] ??= []).push(b); };
  const time = (k) => base + k * N / sr;
  function place(ch) { // queue one chunk, re-using buffers that have finished
    const k = got++; inFlight--; if (dead) return; if (base === null) base = offline ? 0 : ctx.currentTime + 0.08; let at = time(k); if (!offline && at < ctx.currentTime + 0.01) { late++; base += ctx.currentTime + 0.06 - at; at = time(k); } // held up: slide on, never burst
    [[0, duck], [2, bus.ambience]].forEach(([c, to]) => { const b = pool.pop() ?? ctx.createBuffer(2, N + OVER, sr); b.copyToChannel(ch[c], 0); b.copyToChannel(ch[c + 1], 1); const s = ctx.createBufferSource(); s.buffer = b; s.connect(to); s.start(at); live.add(s); s.onended = () => { s.disconnect(); live.delete(s); if (!dead && pool.length < 12) pool.push(b); }; });
  }
  function tick() { if (dead || paused || (!offline && ctx.state !== 'running')) return; const need = () => base === null ? sent < 3 : time(sent) < ctx.currentTime + ahead; while (inFlight < 4 && need()) { sent++; inFlight++; if (w) w.postMessage({ type: 'chunk', n: N, id: sent }); else if (local) { const t = performance.now(), c = local.chunk(N); busy += performance.now() - t; place(c); if (!offline) break; } else { sent--; inFlight--; break; } } }
  function inPage() { if (local || dead) return; w = null; sent = got; inFlight = 0; local = new Stream(sr, seed); local.set(state); const it = bake(sr); (function next() { if (dead) return; const { value, done } = it.next(); if (done) return bakedOk(true); shot(value); offline ? next() : setTimeout(next, 30); })(); }
  if (worker && !offline && typeof Worker === 'function') try {
    w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onerror = (e) => { e.preventDefault?.(); w?.terminate(); if (!got) inPage(); };
    w.onmessage = ({ data: m }) => { if (dead) return; if (m.type === 'chunk') { busy = m.busy; place(m.ch); } else if (m.type === 'shot') shot(m); else if (m.type === 'baked') bakedOk(true); else if (m.type === 'hello') tick(); }; w.postMessage({ type: 'init', sr, seed, state });
  } catch { w = null; }
  if (!w && !offline) setTimeout(inPage, 0); if (offline) { local = new Stream(sr, seed); }
  if (!offline) { timer = setInterval(tick, 120); ctx.addEventListener?.('statechange', tick); }
  const send = (m) => { if (w) w.postMessage(m); else if (local) m.type === 'state' ? local.set(m.state) : local.rest(m.until); };
  const api = {
    ready: baked,
    setState(s) { const c = clean(s); let news = false; for (const k in c) if (c[k] !== state[k]) news = true; if (!news) return; Object.assign(state, c); send({ type: 'state', state: c }); },
    play(name, { gain: g = 1, pan = 0, hold = false } = {}, when = ctx.currentTime) {
      const set = bank[name]; if (!set || dead || paused) return false; let i = Math.floor(Math.random() * set.length); if (set.length > 1 && i === lastAt[name]) i = (i + 1) % set.length; lastAt[name] = i;
      const s = ctx.createBufferSource(), v = ctx.createGain(), sting = RESTS[name]; let rest = sting; if (hold && sting) { rest = HOLD; held = true; } else if (held && name === 'stamp') { rest = 0.9; held = false; } else if (sting) held = false; s.buffer = set[i]; v.gain.value = g; if (!sting) s.playbackRate.value = 0.97 + Math.random() * 0.06; s.connect(v); const to = sting ? bus.stingers : bus.ui; let p = null; if (pan) { p = ctx.createStereoPanner(); p.pan.value = pan; v.connect(p).connect(to); } else v.connect(to);
      live.add(s); s.onended = () => { s.disconnect(); v.disconnect(); p?.disconnect(); live.delete(s); }; s.start(when);
      if (rest && base !== null) { const queued = time(sent), back = Math.max(when + rest, queued); send({ type: 'rest', until: Math.round((back - base) * sr) }); const d = duck.gain; d.cancelScheduledValues(when); d.setTargetAtTime(0, when, 0.035); d.setTargetAtTime(1, Math.max(when + 0.3, queued - 0.02), 0.01); } // the band stops for the gag, then comes back in on a phrase
      return true;
    },
    setVolume(group, v) { const g = bus[group]; if (!g || !Number.isFinite(+v)) return false; g.gain.setTargetAtTime(Math.min(1.5, Math.max(0, +v)), ctx.currentTime, 0.03); return true; },
    async suspend() { if (dead || paused) return; paused = true; out.gain.setTargetAtTime(0, ctx.currentTime, 0.02); await new Promise((r) => setTimeout(r, 90)); if (paused && !dead) await ctx.suspend?.(); },
    async resume() { if (dead) return; paused = false; await ctx.resume?.(); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(1, ctx.currentTime, 0.03); tick(); },
    dispose() { if (dead) return; dead = true; clearInterval(timer); ctx.removeEventListener?.('statechange', tick); w?.terminate(); for (const s of live) { try { s.stop(); } catch { /* not started */ } s.disconnect(); } live.clear(); pool.length = 0; for (const k in bank) delete bank[k]; for (const g of [...Object.values(bus), duck, limit, trim, out]) g.disconnect(); w = local = null; }, // the context belongs to the caller
    // For tests: fills an OfflineAudioContext. steps: [[seconds, fn], ...] run on the chunk that reaches them.
    prerender(seconds, steps = []) { if (steps.some(([, , needsBank]) => needsBank)) for (const s of bake(sr)) shot(s); const q = [...steps]; base = 0; while (time(got) < seconds) { while (q.length && q[0][0] <= time(got)) { const [at, fn] = q.shift(); fn(api, at); } sent++; inFlight++; const t = performance.now(), c = local.chunk(N); busy += performance.now() - t; place(c); } },
    stats: () => ({ busyMs: busy, seconds: got * N / sr, late, nodes: live.size, mode: w ? 'worker' : 'page' }), log() { return local ? (local.band.log ??= []) : []; },
  };
  return api;
}
