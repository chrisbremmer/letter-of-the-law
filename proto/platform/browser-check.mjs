// node proto/platform/browser-check.mjs   Chrome, WebKit and Firefox at once, about 75 s (one real 60 s wait each). Prints JSON.
import { chromium, webkit, firefox } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { createSim } from './sim-core.js';
import { seedOf } from './seed.js';

const srv = await serve('.'), base = `${srv.url}/proto/platform/index.html`, only = process.argv[2];
const ref = createSim(seedOf(1234)); while (ref.tick < 4000) ref.step(); const nodeHash = ref.hash();
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const MATHS = () => { const out = {}; for (const k of ['sin', 'cos', 'exp', 'log', 'pow', 'atan2', 'hypot', 'sqrt']) { let h = 0x811c9dc5; const f = new Float64Array(1), u = new Uint32Array(f.buffer); let s = 7; for (let i = 0; i < 200000; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const x = s / 4294967296 * 20 + 0.001; f[0] = k === 'pow' || k === 'atan2' || k === 'hypot' ? Math[k](x, 1.37) : Math[k](x); h = Math.imul(h ^ u[0], 0x01000193); h = Math.imul(h ^ u[1], 0x01000193); } out[k] = (h >>> 0).toString(16); } return out; };
async function check(name, type, opts) {
  const R = { pass: [], fail: [], facts: {} }, ok = (label, v, note) => { (v ? R.pass : R.fail).push(v ? label : `${label}: ${JSON.stringify(note)}`); };
  let browser;
  try {
    browser = await type.launch(opts); R.facts.version = browser.version();
    const open = async (url, { init, route } = {}) => {
      const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } }), page = await ctx.newPage(); page.errors = [];
      page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) page.errors.push(m.text()); }); page.on('pageerror', (e) => page.errors.push(String(e)));
      if (init) await page.addInitScript(init); if (route) await page.route(route, (r) => r.abort());
      await page.goto(base + url); await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }); return page;
    };
    // The real minute-long waits run beside everything else.
    const slow = (async () => { const p = await open('?noaudio&fake=slow#town-1'); await p.click('#ask'); await p.waitForFunction(() => window.__lab.answer, null, { timeout: 75000 }); const r = await p.evaluate(() => ({ a: __lab.answer, ph: __lab.phases, tick: __lab.tick, t: document.getElementById('clerk').textContent })); ok('60 s clerk answer arrives and town kept moving', r.a.ok && r.a.ms > 60000 && r.tick > 1000 && r.t.endsWith('rats.'), r); R.facts.slowPhases = r.ph.map((x) => `${x[0]} ${(x[1] / 1000).toFixed(1)}s`).join(', '); ok('slow page console clean', !p.errors.length, p.errors); await p.context().close(); })();

    const a = await open('#town-1234'); R.facts.mode = await a.evaluate(() => __lab.sim.stats.mode); ok('module worker', R.facts.mode === 'worker', R.facts.mode);
    ok('no sound before a click', await a.evaluate(() => [__lab.audio.state, __lab.audio.ctx.state].join()) === 'off,suspended');
    await a.click('#sound'); await nap(2500); const s1 = await a.evaluate(() => __lab.audio.stats()); ok('click starts sound', s1.state === 'running' && s1.seconds > 0.5 && s1.played > 10, s1); R.facts.audio = s1;
    await a.click('#mute'); await nap(600); const m1 = await a.evaluate(() => [__lab.audio.ctx.state, __lab.audio.ctx.currentTime]); await nap(500); const m2 = await a.evaluate(() => __lab.audio.ctx.currentTime); ok('mute suspends the audio thread', m1[0] === 'suspended' && m1[1] === m2, [m1, m2]);
    await a.click('#mute'); await nap(500); ok('unmute resumes', await a.evaluate(() => __lab.audio.ctx.state) === 'running');
    // Every instrument in every mood: the live clip above only reaches the first bars.
    const snd = await a.evaluate(async () => { const { renderOffline } = await import('./audio.js'), bank = await __lab.audio.bank, out = {}; for (const [k, mood] of Object.entries({ day: { bustle: 0.7 }, trouble: { tension: 1 }, night: { night: 1 } })) { const r = await renderOffline(bank, { seconds: 60, mood, bell: true, rate: 24000 }); let pk = 0; for (const v of r.out.getChannelData(0)) pk = Math.max(pk, Math.abs(v)); out[k] = [r.notes, +pk.toFixed(2)]; } return out; }); ok('all moods render, audible and unclipped', Object.values(snd).every(([n, pk]) => n > 100 && pk > 0.05 && pk < 1), snd);
    // Pause, speed, resume
    await a.click('#pause'); await nap(400); const t1 = await a.evaluate(() => __lab.log.at(-1)); await nap(500); const t2 = await a.evaluate(async () => (await __lab.sim.pause()).tick); ok('pause stops the town', t1.t === 'paused' && t1.tick === t2, [t1, t2]);
    await a.click('#pause'); for (const s of [1, 8]) { await a.click(`#s${s}`); const n = await a.evaluate(async () => { await __lab.sim.cost(); const t = performance.now(); await new Promise((r) => setTimeout(r, 2000)); const c = await __lab.sim.cost(); return c.ticks / ((performance.now() - t) / 1000); }); R.facts[`ticksPerSec${s}x`] = Math.round(n); ok(`speed ${s}x`, Math.abs(n / (20 * s) - 1) < 0.1, n); }
    // Law, then an immediate reload
    await a.click('#s1'); await a.click('#law'); await nap(80); const before = await a.evaluate(() => __lab.tick); await a.reload(); await a.waitForFunction(() => window.__ready === true);
    const back = await a.evaluate(async () => { await __lab.sim.pause(); return { r: __lab.ready, laws: __lab.saves.get(1234).state.laws.length }; }); ok('reload restores the run and the law just made', back.r.restored && back.r.tick >= before - 25 && back.laws === 1, [before, back]); R.facts.reloadLostTicks = Math.max(0, Math.round(before - back.r.tick));
    await a.evaluate(() => { location.hash = 'town-77'; }); await nap(400); ok('new hash opens another town', await a.evaluate(() => __lab.town.town === 77 && __lab.ready.tick === 0 && !__lab.ready.restored));
    await a.evaluate(() => { location.hash = 'town-1234'; }); await nap(400); ok('first run still there', await a.evaluate(() => __lab.ready.restored));
    ok('main page console clean', !a.errors.length, a.errors); await a.context().close();

    const d = await open('?noaudio#town-1234');
    const h = await d.evaluate(async (seed) => { __lab.sim.pause(); await __lab.sim.start({ seed }); return __lab.sim.runTo(4000); }, seedOf(1234)); ok('same town as node, byte for byte', h.hash === nodeHash, [h.hash, nodeHash]); R.facts.maxTicksPerSec = h.tps; R.facts.maths = await d.evaluate(MATHS); await d.context().close();

    const g = await open('?noaudio', { init: () => Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }) }); await nap(1300); const gs = await g.evaluate(() => [location.hash, __lab.persisted, __lab.tick]); ok('storage that throws: still plays, random town in the hash', /^#town-\d{4}$/.test(gs[0]) && gs[1] === false && gs[2] > 5 && !g.errors.length, [gs, g.errors]); await g.context().close();

    const w = await open('?noaudio#town-9', { route: '**/sim-worker.js' }); await nap(800); const ws = await w.evaluate(() => [__lab.sim.stats.mode, __lab.tick]); ok('worker blocked: runs on the page', ws[0] === 'inline' && ws[1] > 3, ws); R.facts.blockedWorkerConsole = w.errors.length; await w.context().close();

    const k = await open('?noaudio&fake=quick#town-5'); await k.waitForSelector('#cry:not([hidden])'); await k.click('#ask'); await k.waitForFunction(() => window.__lab.answer); await k.click('#cry'); await nap(300); const kr = await k.evaluate(() => ({ a: __lab.answer, c: __lab.cried, img: document.querySelectorAll('#clerk img').length, pwn: window.__pwned, snap: __lab.fake.takeSnapshot() })); ok('stream shown as text, never markup; crier speaks', kr.a.ok && kr.c?.ok && kr.img === 0 && !kr.pwn, { ...kr, snap: 0 });
    await k.context().close();
    const hot = await open('?noaudio&fake=quick', { init: `window.__hot = { data: ${JSON.stringify(kr.snap)} }` }); const hr = await hot.evaluate(() => [location.hash, __lab.ready]); ok('hot reload carries the run, even with no hash and no storage', hr[0] === '#town-5' && hr[1].restored && hr[1].tick === kr.snap.run.state.tick, [hr, kr.snap?.run?.state?.tick]); await hot.context().close();
    const n = await open('?noaudio&fake=gone#town-5'); await n.click('#ask'); await n.waitForFunction(() => window.__lab.answer); const nr = await n.evaluate(() => __lab.answer); ok('use() still silent: local reader after a second', nr.code === 'pending' && nr.ms < 1400, nr); R.facts.pendingMs = nr.ms; await n.context().close();
    const x = await open('?noaudio&fake=slow#town-5'); await x.click('#ask'); await x.waitForSelector('#stop:not([hidden])', { timeout: 20000 }); await x.click('#stop'); await nap(100); const xr = await x.evaluate(() => [__lab.answer, __lab.fake.log.aborted]); ok('the escape button appears and works', xr[0]?.code === 'cancelled' && xr[1] === 1, xr); await x.context().close();
    await slow;
  } catch (e) { R.fail.push(`crashed: ${String(e).slice(0, 600)}`); } finally { await browser?.close(); }
  return [name, R];
}
const all = [['chrome', chromium, { channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }], ['webkit', webkit, {}], ['firefox', firefox, {}]].filter((x) => !only || x[0] === only);
const res = Object.fromEntries(await Promise.all(all.map((x) => check(...x)))); await srv.close();
const maths = {}; for (const k of Object.keys(Object.values(res)[0].facts.maths ?? {})) maths[k] = new Set(Object.values(res).map((r) => r.facts.maths?.[k])).size === 1; for (const r of Object.values(res)) delete r.facts.maths;
console.log(JSON.stringify({ sameMathsInAllBrowsers: maths, ...res }, null, 1)); if (Object.values(res).some((r) => r.fail.length)) process.exitCode = 1;
