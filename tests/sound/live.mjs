// node tools/heavy.mjs node tests/sound/live.mjs [chrome|webkit|firefox]
// The real sound, the real cues, controller and director in a real page, with a stand-in worker and no picture. Levels are measured at the
// way out of the audio graph. Nobody hears anything: this says when there is sound, not whether it is good. Exits 1 if anything fails.
import { chromium, webkit, firefox } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const which = process.argv[2] ?? 'chrome', fails = [], errors = [];
const must = (name, ok, got) => { if (!ok) fails.push(name); console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify(got) ?? ''); };
const launch = { chrome: () => chromium.launch({ channel: 'chrome', args: ['--mute-audio'] }), webkit: () => webkit.launch(),
  firefox: () => firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } }) };
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js"}}</script>
<button style="width:300px;height:200px">go</button>`;
const srv = await serve('.'), browser = await launch[which](), page = await browser.newPage();
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
// The page runs this itself: whatever a test script sends in counts as a touch, and unlocks the sound.
const setup = async () => {
    const [{ createAudio }, { wire }, { createDirector }, { createGame }, { createSaves }, { fakeHost, fakeStore }] = await Promise.all(['/game/sound/audio.js',
      '/game/sound/cues.js', '/game/show/director.js', '/game/shell/game.js', '/game/shell/save.js', '/tests/shell/fake-host.mjs'].map((f) => import(f)));
    const ctx = new AudioContext(), probe = ctx.createAnalyser(); probe.fftSize = 2048; const real = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...x) { return real.call(this, d === ctx.destination ? probe : d, ...x); }; real.call(probe, ctx.destination);
    const audio = createAudio(ctx), heard = [], polls = [], buf = new Float32Array(2048), t0 = performance.now(), T = () => Math.round(performance.now() - t0);
    const play = audio.play; audio.play = (name, how) => { const s = play(name, how); heard.push({ t: T(), name, s, gain: how?.gain ?? 1 }); return s; };
    const saves = createSaves({ store: () => fakeStore(), hot: () => null }), game = createGame({ host: fakeHost(), saves, check: () => ({ ok: true, bad: [] }) }), screens = [], slips = [];
    let shown = null, last = null; const director = createDirector({ stage: { shot() {}, apply() {}, capture: async () => null }, staging: () => ({ fill() {} }), log: () => game.log, code: () => 1234,
      onStop: (s) => game.do({ do: 'arrive', stop: s.id }), onEnd: () => game.do('ended') });
    game.on((s) => { const from = last; last = s.screen; if (from === s.screen) return; screens.push({ t: T(), screen: s.screen }); if (s.screen === 'sealing') setTimeout(() => game.do('cried'), 2600);
      if (s.screen === 'playing') { if (shown === s.result) director.resume(); else { shown = s.result; director.play(s.result, s.stops); } } });
    await game.begin({ code: 1234 }); await game.do('loaded'); await audio.ready;
    const every = window.setInterval; window.setInterval = (fn, ms) => every(() => { const z = performance.now(); fn(); polls.push(performance.now() - z); }, ms);
    const off = wire(game, () => director, audio, { onError: (e) => slips.push(String(e)) }); window.setInterval = every;
    document.querySelector('button').addEventListener('click', () => { window.__clicked = T(); if (window.__do) game.do(window.__do); });
    let was = performance.now(); (function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, now - was) / 1000); was = now; director.frame(dt); if (game.state.screen === 'playing') game.at(director.slot); })(was);
    const levels = []; every(() => { probe.getFloatTimeDomainData(buf); levels.push({ t: T(), db: ctx.state === 'running' ? Math.round(10 * Math.log10(buf.reduce((s, v) => s + v * v, 0) / 2048 + 1e-12)) : -120 }); }, 25);
    Object.assign(window, { L: { ctx, audio, game, director, heard, polls, levels, screens, slips, off, T, real: ctx.resume.bind(ctx) } });
      setTimeout(() => { window.before = { ctx: ctx.state, touched: navigator.userActivation?.hasBeenActive, silent: levels.every((x) => x.db < -100) && heard.every((x) => !x.s) }; console.log('set'); }, 900);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), click = (what) => page.evaluate((w) => { window.__do = w; }, what).then(() => page.mouse.click(50, 50));
await page.route('**/sound-live', (r) => r.fulfill({ contentType: 'text/html', body: `${PAGE}<script type="module">(${setup})()</script>` }));
const set = page.waitForEvent('console', { predicate: (m) => m.text() === 'set', timeout: 60000 }); await page.goto(`${srv.url}/sound-live`);
try {
  await set; const before = await page.evaluate(() => window.before);
  const get = (fn, x) => page.evaluate(fn, x), top = (a, b) => get(([a, b]) => Math.max(...L.levels.filter((x) => x.t >= a && x.t < b).map((x) => x.db)), [a, b]);
  must('silent before the first touch', before.silent && before.ctx !== 'running', before);
  await click('write'); await wait(900); const first = await get(() => ({ clicked: window.__clicked, heard: L.heard.filter((x) => x.s), up: L.levels.find((x) => x.db > -60)?.t, state: L.ctx.state }));
  must('the first touch is heard', first.heard[0]?.name === 'paper' && first.up - first.clicked < 900, { ms: first.up - first.clicked, asked: first.heard[0]?.t - first.clicked });
  await get(() => L.audio.setVolume('ambience', 0)); await click({ do: 'ticket', i: 0 }); await wait(1300); await click('seal'); await page.waitForFunction(() => L.game.state.screen === 'card', null, { timeout: 40000 }); await wait(1300);
  const a = await get(() => ({ hush: L.heard.find((x) => x.name === 'loophole'), stamp: L.heard.find((x) => x.name === 'stamp'), card: L.screens.findLast((x) => x.screen === 'card').t }));
  must('the hush comes before the card, the stamp on it', a.hush?.s > 0 && a.hush.t < a.card - 3000 && Math.abs(a.stamp.t - a.card - 1185) < 120, { hushBeforeCard: a.card - a.hush?.t, stampAfterCard: a.stamp?.t - a.card });
  const quiet = Math.max(await top(a.hush.t + 2800, a.card - 30), await top(a.card + 800, a.stamp.t - 60)); must('the band is silent from the remark to the stamp, but for the paper', quiet < -65, { dB: quiet, for: a.stamp.t - a.hush.t - 2800 });
  await wait(2500); const back = await top(a.stamp.t + 1500, a.stamp.t + 3500); must('and it comes back', back > -45, { dB: back });
  // a hidden tab
  await get(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(700); const slept = await get(() => L.ctx.state);
  await get(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await wait(900); const t1 = await get(() => L.T()); must('a hidden tab sleeps and wakes', slept === 'suspended' && await get(() => L.ctx.state) === 'running' && await top(t1 - 300, t1 + 50) > -60, slept);
  // a phone call: the context stops by itself and will not start again until the call is over
  await get(() => { L.audio.setVolume('music', 0); }); await wait(400); await get(async () => { await L.ctx.suspend(); L.ctx.resume = () => new Promise(() => {}); L.mark = L.heard.length; });
  for (let i = 0; i < 6; i++) { await click(i % 2 ? 'close' : { do: 'open', panel: i % 4 ? 'person' : 'menu', id: i }); await wait(150); } await wait(2000);
  const t2 = await get(async () => { delete L.ctx.resume; const t = L.T(); await L.real(); return t; }); await wait(700); const burst = await top(t2, t2 + 650); must('nothing bursts out after a phone call', burst < -70, { asked: await get(() => L.heard.length - L.mark), dB: burst });
  await click('next'); await wait(300); const t3 = await get(() => L.T()); must('and the next touch sounds', await top(t3 - 320, t3 + 50) > -50, await get(() => L.heard.at(-1).name));
  const cost = await get(() => { const p = [...L.polls].sort((a, b) => a - b); return { n: p.length, median: +p[p.length >> 1].toFixed(2), p95: +p[Math.floor(p.length * 0.95)].toFixed(2), slips: L.slips, faults: L.game.stats.faults }; });
  must('looking costs next to nothing', cost.median < 0.6, cost); must('no failures', !cost.slips.length && !cost.faults.length && !errors.length, errors.slice(0, 4));
  console.log('info', JSON.stringify(await get(() => L.heard.filter((x) => x.gain).map((x) => `${x.t} ${x.name}${x.s ? '' : ' (dropped)'}`))));
} catch (e) { fails.push('stopped'); console.log('FAIL stopped:', e.message, errors.slice(0, 4)); }
await browser.close(); await srv.close(); process.exit(fails.length ? 1 : 0);
