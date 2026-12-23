// Runs the simulation against a clock and talks in messages. Used by the worker, and on the page if a worker cannot start.
import { createSim, N, FIELDS } from './sim-core.js';
const SLICE_MS = 8, POST_MS = 33, SAVE_MS = 1000;

export function createHost(post) {
  let sim, burn = 1, hz = 20, speed = 1, paused = true, acc = 0, last = 0, lastPost = 0, lastSave = 0, timer = 0, dirty = true;
  const pool = [], cost = { ticks: 0, ms: 0, worst: 0, dropped: 0, noBuffer: 0 };
  const save = () => { lastSave = performance.now(); post({ t: 'save', state: sim.save() }); };
  function send() {
    const buf = pool.pop();
    if (!buf) { cost.noBuffer++; return; } // the page is behind: skip this frame, never queue
    sim.write(buf); lastPost = performance.now(); dirty = false;
    post({ t: 'state', tick: sim.tick, buf }, [buf.buffer]);
  }
  function loop() {
    timer = 0;
    const now = performance.now();
    acc += Math.min(250, now - last) * hz * speed / 1000; last = now;
    while (acc >= 1) {
      const a = performance.now(); sim.step(); const d = performance.now() - a;
      acc--; cost.ticks++; cost.ms += d; if (d > cost.worst) cost.worst = d; dirty = true;
      // Too slow for this speed: run slower, never spiral, and stay responsive to Pause.
      if (performance.now() - now > SLICE_MS && acc >= 1) { const drop = Math.floor(acc); cost.dropped += drop; acc -= drop; break; }
    }
    if (dirty && performance.now() - lastPost >= POST_MS - 4) send();
    if (performance.now() - lastSave > SAVE_MS) save();
    if (!paused) timer = setTimeout(loop, 8);
  }
  return function onMessage(m) {
    switch (m.t) {
      case 'start':
        clearTimeout(timer); timer = 0; paused = true; acc = 0;
        burn = m.burn ?? burn; hz = m.hz ?? hz; sim = createSim(m.seed, burn);
        while (pool.length < 5) pool.push(new Float32Array(N * FIELDS));
        { let restored = false; if (m.state) try { sim.load(m.state); restored = true; } catch { /* a bad save means a fresh town */ }
          post({ t: 'ready', tick: sim.tick, restored }); }
        send(); break;
      case 'buf': pool.push(m.buf); break;
      case 'speed': speed = Math.min(16, Math.max(0.25, Number(m.speed) || 1)); break;
      case 'pause': if (!sim) break; paused = true; clearTimeout(timer); timer = 0; send(); save(); post({ t: 'paused', tick: sim.tick, hash: sim.hash() }); break;
      case 'resume': if (!sim || !paused) break; paused = false; last = performance.now(); loop(); break;
      case 'law': sim.enact(m.law); save(); break; // save at once, so a reload cannot lose a law
      case 'runTo': { const a = performance.now(), from = sim.tick; while (sim.tick < m.tick) sim.step(); send(); save();
        post({ t: 'ran', tick: sim.tick, hash: sim.hash(), tps: Math.round((sim.tick - from) / Math.max(0.001, performance.now() - a) * 1000) }); break; }
      case 'cost': post({ t: 'cost', ...cost }); Object.assign(cost, { ticks: 0, ms: 0, worst: 0, dropped: 0, noBuffer: 0 }); break;
    }
  };
}
