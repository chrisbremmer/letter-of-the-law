// Page side of the simulation: owns the worker, and turns ~30 state posts a second into smooth motion at any frame rate.
import { createHost } from './sim-host.js';
import { N, FIELDS } from './sim-core.js';

export function createSimClient({ onSave = () => {}, onMessage = () => {}, inline = false, hz = 20 } = {}) {
  let speed = 1, playing = false, head = 0, epoch = 0, worker = null, alive = false, host = null;
  const ring = [], waits = [], queue = [], out = new Float32Array(N * FIELDS);
  const stats = { mode: 'worker', posts: 0, starved: 0, frames: 0, handlerWorstMs: 0 };
  const receive = (m) => {
    const a = performance.now();
    alive = true;
    if (m.t === 'state') {
      stats.posts++; ring.push(m);
      if (ring.length > 4) send({ t: 'buf', buf: ring[0].buf }, [ring.shift().buf.buffer]);
    } else if (m.t === 'save') onSave(m.state);
    else if (m.t === 'ready') { while (ring.length) send({ t: 'buf', buf: ring[0].buf }, [ring.shift().buf.buffer]); head = m.tick; }
    for (let i = waits.length - 1; i >= 0; i--) if (waits[i].t === m.t) waits.splice(i, 1)[0].ok(m);
    onMessage(m);
    stats.handlerWorstMs = Math.max(stats.handlerWorstMs, performance.now() - a);
  };
  function goInline() { // same messages, same results, on the page's own thread
    stats.mode = 'inline'; worker?.terminate(); worker = null;
    host = createHost((m) => queueMicrotask(() => receive(m)));
    queue.splice(0).forEach((m) => host(m));
  }
  const send = (m, tr) => { if (host) return host(m); if (!alive) queue.push(m); worker.postMessage(m, tr ?? []); };
  if (inline) goInline();
  else try {
    worker = new Worker(new URL('./sim-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => receive(e.data);
    worker.onerror = (e) => { e.preventDefault(); if (!alive) goInline(); else onMessage({ t: 'crashed' }); };
  } catch { goInline(); }
  const wait = (t) => new Promise((ok) => waits.push({ t, ok }));
  // Hidden tab: stop the town. It keeps battery and stops a week passing unseen.
  const vis = () => { if (playing) send({ t: document.hidden ? 'pause' : 'resume' }); };
  document.addEventListener('visibilitychange', vis);
  return {
    stats,
    start(opts) { epoch++; const r = wait('ready'); send({ t: 'start', hz, ...opts }); if (playing) send({ t: 'resume' }); return r; },
    pause() { playing = false; const r = wait('paused'); send({ t: 'pause' }); return r; },
    resume() { playing = true; if (!document.hidden) send({ t: 'resume' }); },
    setSpeed(s) { speed = s; send({ t: 'speed', speed: s }); },
    law(law) { send({ t: 'law', law }); },
    runTo(tick) { const r = wait('ran'); send({ t: 'runTo', tick }); return r; },
    cost() { const r = wait('cost'); send({ t: 'cost' }); return r; },
    // Call once per frame. Plays back slightly in the past, so there is nearly always a next state to move towards.
    frame(dtMs) {
      if (!ring.length) return null;
      stats.frames++;
      const newest = ring.at(-1).tick, rate = hz * speed, lag = Math.max(1.5, rate * 0.075);
      if (playing) {
        head += Math.min(dtMs, 100) / 1000 * rate;
        const err = newest - lag - head;
        if (Math.abs(err) > rate * 0.5 + 4) head = newest - lag; else head += err * 0.04; // drift gently, jump only when lost
        if (head > newest) { head = newest; stats.starved++; }
      } else head = Math.min(newest, head + Math.min(dtMs, 100) / 1000 * rate); // on pause, coast to the last true state
      let k = ring.length - 1; while (k > 0 && ring[k].tick > head) k--;
      const A = ring[k], B = ring[Math.min(k + 1, ring.length - 1)], span = B.tick - A.tick;
      const u = span > 0 ? Math.min(1, Math.max(0, (head - A.tick) / span)) : 1;
      for (let i = 0; i < out.length; i += FIELDS) {
        for (let j = 0; j < 4; j++) out[i + j] = A.buf[i + j] + (B.buf[i + j] - A.buf[i + j]) * u;
        out[i + 4] = B.buf[i + 4];
      }
      return { tick: head, data: out };
    },
    destroy() { document.removeEventListener('visibilitychange', vis); worker?.terminate(); },
  };
}
