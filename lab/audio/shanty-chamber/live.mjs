// node tools/heavy.mjs node lab/audio/shanty-chamber/live.mjs   Drives listen.html with a real AudioContext and the bake worker, in three browsers.
import { chromium, webkit, firefox } from 'playwright';
import assert from 'node:assert/strict';
import { serve } from '../../../tools/serve.mjs';
const srv = await serve('.'); let failed = 0;
for (const [name, type, options] of [['chrome', chromium, { channel: 'chrome', args: ['--mute-audio'] }], ['webkit', webkit, {}], ['firefox', firefox, {}]]) {
  let b; try {
    b = await type.launch(options); const p = await b.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    // Count intervals and watch the output level from outside the module.
    await p.addInitScript(() => { const live = window.timers = new Set(), set = window.setInterval, clear = window.clearInterval; window.setInterval = (...a) => { const id = set(...a); live.add(id); return id; }; window.clearInterval = (id) => { live.delete(id); clear(id); }; });
    await p.goto(`${srv.url}/lab/audio/shanty-chamber/listen.html`); const t0 = Date.now(); await p.click('#go'); // before the bake ends, as an eager player would
    await p.waitForFunction(() => document.getElementById('st').textContent === 'Playing', null, { timeout: 60000 }); const readyMs = Date.now() - t0;
    const r = await p.evaluate(async () => {
      const a = window.audio, ctx = a.desk.limiter.context, wait = (ms) => new Promise((f) => setTimeout(f, ms)), out = {}, probe = ctx.createAnalyser(); probe.fftSize = 8192; a.desk.limiter.connect(probe); const x = new Float32Array(8192), level = () => { probe.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); };
      out.timers = window.timers.size; await wait(3000); out.level = level(); out.position = a.info.position;
      for (const s of [null, undefined, {}, { hour: NaN, trust: 'x', treasury: Infinity, dodge: -4, crisis: 9, nonsense: 1 }, { hour: 23, crisis: 1, trust: 0.1, treasury: 0, dodge: 1 }]) a.setState(s);
      out.lengths = ['seal', 'loophole', 'scheme', 'fine', 'newspaper', 'click', 'quill'].map((n) => a.play(n)); out.unknown = [a.play('constructor'), a.play(), a.setVolume('nope', 1)]; await wait(1500); out.level2 = level(); out.voices = a.info.voices;
      const heavy = performance.now(); for (let i = 0; i < 50; i++) a.tick(); out.tickMs = (performance.now() - heavy) / 50;
      await a.suspend(); out.suspended = ctx.state; out.timersOff = window.timers.size; const v = a.info.voices; for (const n of ['click', 'seal', 'stamp']) a.play(n); out.saved = a.info.voices - v; await a.resume(); await wait(800); out.level3 = level(); out.timersOn = window.timers.size;
      a.play('win'); await wait(1500); a.play('loss'); await wait(500); a.dispose(); a.dispose(); await wait(1700); /* the probe sits before the master cut, so the hall tail has to drain first */ out.after = level(); out.timersEnd = window.timers.size; out.voicesEnd = a.info.voices; out.deadPlay = a.play('click'); return out; });
    console.log(name, JSON.stringify({ readyMs, ...r }), errors);
    assert.deepEqual(errors, []); assert.equal(r.timers, 1); assert.ok(r.level > 0.005 && r.level2 > 0.005 && r.level3 > 0.005, 'silent'); assert.ok(r.lengths.every((n) => n > 0)); assert.deepEqual(r.unknown, [0, 0, false]);
    assert.equal(r.suspended, 'suspended'); assert.equal(r.timersOff, 0); assert.equal(r.saved, 0); assert.equal(r.timersOn, 1); assert.equal(r.timersEnd, 0); assert.equal(r.voicesEnd, 0); assert.ok(r.after < 1e-4, 'still sounding after dispose'); assert.equal(r.deadPlay, 0); console.log(name, 'ok');
  } catch (e) { failed++; console.log(name, 'FAILED', e.message.slice(0, 600)); } finally { await b?.close(); }
}
await srv.close(); process.exit(failed ? 1 : 0);
