// node tools/heavy.mjs node lab/audio/best/check.mjs <chrome|webkit|firefox> [folder for WAVs]
// Renders every state with OfflineAudioContext and measures it, then runs the real thing in a live context. Exits 1 if anything fails.
import { chromium, webkit, firefox } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve } from '../../../tools/serve.mjs';
import { lufs, momentary, bands, truePeak, wav } from './measure.mjs';
const which = process.argv[2] ?? 'chrome', dir = process.argv[3], SR = 48000, fails = [], errors = [], out = { browser: which };
const must = (name, ok, got) => { if (!ok) fails.push(`${name}: ${JSON.stringify(got)}`); console.log(ok ? 'ok  ' : 'FAIL', name, got === undefined ? '' : JSON.stringify(got)); };
// OUT=none: run the live part without the machine's sound output, for a computer whose output is stuck. Chrome and Firefox use their own silent output. WebKit has none, so there an offline context is stepped along by the clock and stands in for the live one.
const none = process.env.OUT === 'none', launch = { chrome: () => chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', none ? '--disable-audio-output' : '--mute-audio'] }), webkit: () => webkit.launch(), firefox: () => firefox.launch({ firefoxUserPrefs: { 'media.autoplay.default': 0, ...(none ? { 'media.cubeb.force_null_context': true } : { 'media.volume_scale': '0.0' }) } }) };
const srv = await serve('.'), browser = await launch[which](), page = await browser.newPage();
if (none && which === 'webkit') await page.addInitScript(() => {
  const Off = window.OfflineAudioContext, P = Off.prototype;
  window.AudioContext = function () {
    const c = new Off(2, 48000 * 400, 48000), start = c.startRendering.bind(c), stop = (t) => P.suspend.call(c, t), go = () => P.resume.call(c), Q = 128 / 48000; let state = 'running', ran = 0, since = performance.now(), dead = false;
    const due = () => ran + (state === 'running' ? (performance.now() - since) / 1000 : 0), to = (s) => { if (state === s || dead) return; ran = due(); since = performance.now(); state = s; c.dispatchEvent(new Event('statechange')); };
    (async () => { let at = 4, hit = stop(at * Q); start(); await hit; ran = 0; since = performance.now(); while (!dead) { if (state !== 'running' || due() < at * Q) { await new Promise((r) => setTimeout(r, 4)); continue; } at += Math.max(4, Math.min(64, Math.floor(due() / Q) - at)); hit = stop(at * Q); go(); await hit; } })();
    Object.defineProperties(c, { startRendering: { value: undefined }, state: { get: () => state }, suspend: { value: async () => to('suspended') }, resume: { value: async () => to('running') }, close: { value: async () => { to('closed'); dead = true; } } });
    return c;
  };
}); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`${srv.url}/lab/audio/best/listen.html`); await page.mouse.click(5, 5); if (dir) await mkdir(dir, { recursive: true });

// ---- Offline. steps: [seconds, name or state or ['duck', on] or ['hold', name]]
const decode = (s) => { const q = Buffer.from(s, 'base64'); return new Float32Array(q.buffer.slice(q.byteOffset, q.byteOffset + q.length)); };
async function render(name, state, sec, steps = []) {
  const r = await page.evaluate(async ({ state, sec, steps, SR }) => {
    const { createAudio } = await import('./audio.js'), ctx = new OfflineAudioContext(2, sec * SR, SR), a = createAudio(ctx, { seed: 1 }); a.setState(state);
    a.prerender(sec, steps.map(([t, x]) => [t, (api, at) => typeof x === 'string' ? api.play(x, {}, at) : !Array.isArray(x) ? api.setState(x) : x[0] === 'duck' ? api.duck(x[1], 6, at) : api.play(x[1], { hold: true }, at), typeof x === 'string' || x[0] === 'hold']));
    const synth = a.stats().busyMs / sec / 10, t = performance.now(), o = await ctx.startRendering(), graph = (performance.now() - t) / sec / 10, enc = (f) => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
    return { cpu: +(synth + graph).toFixed(1), L: enc(o.getChannelData(0)), R: enc(o.getChannelData(1)) };
  }, { state, sec, steps, SR });
  const L = decode(r.L), R = decode(r.R); if (dir) await writeFile(`${dir}/${which}-${name}.wav`, wav(L, R, SR)); let clipped = 0, finite = true; for (let i = 0; i < L.length; i++) { if (Math.abs(L[i]) > 0.999 || Math.abs(R[i]) > 0.999) clipped++; if (!Number.isFinite(L[i] + R[i])) finite = false; }
  const m = momentary(L, R, SR), mean = (a, b) => { const v = m.filter((x) => x.t >= a && x.t < b - 0.4); return +(10 * Math.log10(v.reduce((s, x) => s + 10 ** (x.l / 10), 0) / v.length)).toFixed(1); };
  return { lufs: lufs(L, R, SR).I, peak: truePeak(L, R), cpu: r.cpu, clipped, finite, mean, m, L };
}
const STATES = { day: { hour: 11, trust: 0.75 }, evening: { hour: 19.5, trust: 0.75 }, night: { hour: 1, trust: 0.75 }, crisis: { hour: 14, trust: 0.3, crisis: 'rats' }, wary: { hour: 11, trust: 0.4 }, sour: { hour: 11, trust: 0.1 }, broke: { hour: 13, trust: 0.5, trouble: 1 }, dodge: { hour: 11, trust: 0.6, dodge: 1 }, rain: { hour: 11, trust: 0.75, rain: 1 } };
out.states = {}; if (!process.env.LIVE) for (const [k, s] of Object.entries(STATES)) { const r = await render(k, s, ['day', 'night', 'crisis'].includes(k) ? 45 : 24); out.states[k] = { lufs: r.lufs, peak: r.peak, cpu: r.cpu, bands: bands(r.L, SR) }; must(`${k} is level, unclipped`, r.finite && !r.clipped && r.peak < -3 && r.lufs > -22 && r.lufs < -16, { lufs: r.lufs, peak: r.peak, cpu: r.cpu }); }
if (!process.env.LIVE) { const d = STATES.day, plain = await render('plain', d, 16), low = await render('duck', d, 16, [[5, ['duck', true]], [11, ['duck', false]]]), drop = +(plain.mean(6, 10.5) - low.mean(6, 10.5)).toFixed(1), back = +(plain.mean(13.5, 16) - low.mean(13.5, 16)).toFixed(1); out.duckDb = drop; must('the crier gets 6 dB, and it comes back', Math.abs(drop - 6) < 0.7 && Math.abs(back) < 0.4, { drop, back }); }
if (!process.env.LIVE) { const r = await render('hold', STATES.dodge, 33, [[13, ['hold', 'loophole']], [17, 'fine'], [24, 'stamp']]), v = { before: r.mean(6, 13) /* the tune, not the introduction */, held: r.mean(20, 24), after: r.mean(26.5, 33) }; must('hold keeps the band silent until the stamp', v.before - v.held > 8 && Math.abs(v.after - v.before) < 3, v); }
if (!process.env.LIVE) { const one = await render('seal', STATES.day, 7, [[2, 'seal']]), six = await render('six', STATES.day, 7, [0, 1, 2, 3, 4, 5].map((i) => [2 + i * 0.03, 'seal'])), top = (r) => +Math.max(...r.m.map((x) => x.l)).toFixed(1); must('six seals in 150 ms sound like one', top(six) - top(one) < 0.5, { one: top(one), six: top(six) }); }
if (!process.env.LIVE) { const names = ['seal', 'loophole', 'scheme', 'fine', 'newspaper', 'win', 'loss']; const r = await render('jokes', STATES.day, 105, names.map((n, i) => [6 + i * 14, n])); out.stingers = Object.fromEntries(names.map((n, i) => { const t = 6 + i * 14; return [n, +(Math.max(...r.m.filter((x) => x.t >= t && x.t < t + [2.5, 2.1, 3.1, 1.5, 2.7, 7.6, 8.1][i] - 0.4 /* each one's rest, so the band coming back in is not counted */).map((x) => x.l)) - r.mean(t - 5, t)).toFixed(1)]; })); must('no stinger leaps out by more than 6 dB', Object.values(out.stingers).every((v) => v < 6), out.stingers); }

// ---- Live: the worker, a real context, and everything a page can do to it
const liveRun = page.evaluate(async () => {
  const step = (s) => { window.__step = s; };
  const { createAudio, NAMES } = await import('./audio.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, ctx = new AudioContext(), probe = ctx.createAnalyser(); probe.fftSize = 8192;
  const real = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...x) { return real.call(this, d === ctx.destination ? probe : d, ...x); }; real.call(probe, ctx.destination);
  const buf = new Float32Array(8192), level = () => { probe.getFloatTimeDomainData(buf); return Math.round(10 * Math.log10(buf.reduce((s, v) => s + v * v, 0) / 8192 + 1e-12)); }, until = async (f, ms) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(15); return Math.round(performance.now() - t); };
  // Before the first tap: the opening runs in silence, and nothing it asks for may burst out later
  await ctx.suspend(); const t0 = performance.now(), a = createAudio(ctx); a.setState({ hour: 11, trust: 0.6 }); await a.ready; o.readyMs = Math.round(performance.now() - t0); await wait(100); o.playsWhileAsleep = ['loophole', 'win', 'seal'].filter((n) => a.play(n)).length;
  step('first tap'); const tap = a.resume(); o.firstTapPlays = a.play('tap') > 0; await tap; o.firstSoundMs = await until(() => level() > -45, 4000); await wait(1500); o.playing = level(); o.mode = a.stats().mode;
  // The gears' clock, and how soon a crisis is heard
  step('clock and crisis'); const c0 = a.clock(); await wait(500); const c1 = a.clock(); o.clock = { ...c1, beatsIn500ms: +((c1.bar - c0.bar) * 4 + c1.beat - c0.beat).toFixed(2) };
  o.crisisMs = []; for (let i = 0; i < 4; i++) { a.setState({ crisis: 'rats' }); o.crisisMs.push(await until(() => a.clock().bpm > 125, 6000)); await wait(300 + i * 370); a.setState({ crisis: null }); await until(() => a.clock().bpm < 125, 6000); await wait(500 + i * 410); }
  // Stingers replace one another; the band rests; the gears stop
  step('stingers'); o.sounds = Object.fromEntries(NAMES.map((n) => [n, +a.play(n).toFixed(1)])); a.play('loss'); await wait(400); o.restingClock = a.clock().playing; a.play('newspaper'); await wait(500); o.silentAfterBad = [a.play('nope'), a.play('constructor'), a.setVolume('nope', 1), a.setVolume('music', NaN)]; a.setState(); a.setState({ hour: 'x', trust: NaN, junk: 1 }); a.duck(true); a.duck(false); await wait(4500); o.bandBack = a.clock().playing;
  // A page that freezes for half a second, five times
  step('freezes'); const lateBefore = a.stats().late; for (let i = 0; i < 5; i++) { const z = performance.now(); while (performance.now() - z < 500); await wait(400); } o.lateAfterFreezes = a.stats().late - lateBefore; o.levelAfterFreezes = level();
  const s0 = a.stats(), z0 = ctx.currentTime; await wait(4000); const s1 = a.stats(); o.workerPct = +((s1.busyMs - s0.busyMs) / (ctx.currentTime - z0) / 10).toFixed(1); o.nodes = s1.nodes; o.sets = s1.sounds;
  step('quick suspend and resume'); a.suspend(); a.resume(); a.suspend(); a.resume(); await wait(700); o.endsRunning = [ctx.state, level()]; step('resume then suspend'); a.resume(); a.suspend(); await wait(500); o.endsSuspended = ctx.state; const got = a.stats().seconds; await wait(700); o.idleWhileSuspended = a.stats().seconds === got; step('resume after suspend'); await a.resume(); await wait(600); o.levelBack = level();
  step('storm'); for (let i = 0; i < 200; i++) { a.setState({ hour: i % 24, crisis: i & 1, trust: Math.random(), dodge: Math.random(), trouble: Math.random() }); if (i % 5 === 0) a.play(NAMES[i % NAMES.length]); await wait(5); } await wait(9000); o.afterStorm = level();
  step('dispose'); a.play('win'); await wait(500); a.dispose(); a.dispose(); await wait(400); o.afterDispose = level(); a.setState({ hour: 3 }); a.play('tap'); a.duck(); a.clock(); a.setVolume('music', 1); await a.suspend(); await a.resume(); o.contextLeftAlone = ctx.state; o.nodesLeft = a.stats().nodes;
  step('close'); const b = createAudio(ctx); b.dispose(); await wait(300); AudioNode.prototype.connect = real;
  // No worker: the same work on the page
  step('no worker'); const W = window.Worker; window.Worker = class { constructor() { throw new Error('blocked'); } }; const f = createAudio(ctx); /* the same context: WebKit wants a fresh tap for a new one */ await f.resume(); await f.ready; await wait(2500); const s = f.stats(); o.noWorker = { mode: s.mode, seconds: s.seconds, late: s.late, tap: f.play('tap') > 0 }; f.dispose(); step('a context that may not start'); const c2 = new AudioContext(), g = createAudio(c2), z = performance.now(); await g.resume(); await g.suspend(); o.neverHangs = Math.round(performance.now() - z); g.dispose(); await ctx.close(); await c2.close(); window.Worker = W; return o;
});
out.live = await Promise.race([liveRun, new Promise((r) => setTimeout(r, 120000, null))]); if (!out.live) { console.log('FAIL the live run hung at:', await page.evaluate(() => window.__step)); await browser.close(); await srv.close(); process.exit(1); }
const L = out.live; must('silent before the first tap, and the tap itself plays', L.playsWhileAsleep === 0 && L.firstTapPlays, [L.playsWhileAsleep, L.firstTapPlays]); must('first sound', L.firstSoundMs < 1500, L.firstSoundMs); must('plays from the worker', L.mode === 'worker' && L.playing > -40, [L.mode, L.playing]);
must('clock runs at the tempo', L.clock.playing && Math.abs(L.clock.beatsIn500ms - L.clock.bpm / 120) < 0.2, L.clock); must('a crisis is heard within 2.6 s', Math.max(...L.crisisMs) < 2600, L.crisisMs); must('every sound plays', Object.values(L.sounds).every((v) => v > 0)); must('gears stop for a gag and start again', !L.restingClock && L.bandBack, [L.restingClock, L.bandBack]); must('nonsense is refused', L.silentAfterBad.every((v) => !v), L.silentAfterBad);
must('half-second freezes', L.lateAfterFreezes === 0 && L.levelAfterFreezes > -45, [L.lateAfterFreezes, L.levelAfterFreezes]); must('suspend and resume end in the state last asked for', L.endsRunning[0] === 'running' && L.endsSuspended === 'suspended' && L.idleWhileSuspended && L.levelBack > -45, [L.endsRunning, L.endsSuspended, L.idleWhileSuspended, L.levelBack]); must('recovers from a storm of changes', L.afterStorm > -45, L.afterStorm);
must('dispose is silent and leaves the context alone', L.afterDispose < -90 && L.nodesLeft === 0 && L.contextLeftAlone === 'running', [L.afterDispose, L.nodesLeft, L.contextLeftAlone]); must('works without a worker', L.noWorker.mode === 'page' && L.noWorker.seconds > 2 && L.noWorker.tap, L.noWorker); must('resume and suspend always come back', L.neverHangs < 3500, L.neverHangs); console.log('info ready ms', L.readyMs, 'worker % of a core', L.workerPct, 'live nodes', L.nodes, 'sound sets', L.sets);
must('no console errors', !errors.length, errors); if (dir) await writeFile(`${dir}/${which}.json`, JSON.stringify(out, null, 1)); await browser.close(); await srv.close(); console.log(fails.length ? `${fails.length} failed` : 'all passed'); process.exitCode = fails.length ? 1 : 0;
