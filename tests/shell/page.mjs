// node tools/heavy.mjs node tests/shell/page.mjs [chrome|webkit|firefox] [--shots]   The real page: loading, a week, reloads, and every way it can fail.
// Pictures go to tmp/w1-controller/. Works on stubs and on the real parts, because it only presses what the controller allows.
import { chromium, webkit, firefox } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { serve } from '../../tools/serve.mjs';
const kind = process.argv.slice(2).find((a) => !a.startsWith('-')) ?? 'chrome', shots = process.argv.includes('--shots'), out = 'tmp/w1-controller'; mkdirSync(out, { recursive: true });
const srv = await serve('.'), base = `${srv.url}/game/index.html`, bad = [], facts = {};
const ok = (what, v, note = '') => { if (!v) bad.push(`${what} ${JSON.stringify(note)}`); console.log(`${v ? 'ok  ' : 'FAIL'} ${what}`); };
const browser = kind === 'webkit' ? await webkit.launch() : kind === 'firefox' ? await firefox.launch() : await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, ...(kind === 'firefox' ? {} : { isMobile: true }) };
async function open(hash, { ctx, block, init, swap, view = { viewport: { width: 1280, height: 800 } }, wait = '__ready' } = {}) {
  ctx ??= await browser.newContext(view); const page = await ctx.newPage(); page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FAILED|net::/.test(m.text() + m.location().url)) page.errors.push(m.text()); }); page.on('pageerror', (e) => page.errors.push(String(e)));
  if (init) await page.addInitScript(init); if (block) await page.route(block, (r) => r.abort());
  if (lenient) await page.route('**/story/claims.js', (r) => r.fulfill({ contentType: 'text/javascript', body: lenient }));
  if (swap) await page.route(swap[0], (r) => r.fulfill({ contentType: 'text/javascript', body: swap[1] }));
  const t0 = Date.now(); await page.goto(base + hash, { waitUntil: 'commit' }); if (wait) await page.waitForFunction((w) => (w === '__ready' ? window.__ready === true : document.getElementById('curtain')?.classList.contains(w)), wait, { timeout: 90000 });
  page.ms = Date.now() - t0; page.ctx = ctx; return page;
}
const stub = (f) => /STUB\(1a\)/.test(readFileSync(f, 'utf8').slice(0, 300));
// The hand-made week does not pass the real claim checker, so until the real worker lands every claim is let through here.
const lenient = stub('game/sim/worker.js') && readFileSync('game/story/claims.js', 'utf8').replace(/export function check\([^)]*\) \{/, '$& return { ok: true, bad: [] };');
const state = (p) => p.evaluate(() => { const { screen, week, code, draft, stop, note, fault } = window.__game.state; return { screen, week, code, draft, stop, note, fault, weeks: window.__game.weeks.map((w) => w.hash) }; });
const act = (p, ...list) => p.evaluate(async (l) => { for (const a of l) await window.__game.do(a); return window.__game.state.screen; }, list);
const reaches = (p, screen) => p.waitForFunction((s) => window.__game.state.screen === s, screen, { timeout: 60000 }).then(() => true, () => false);
const jammed = (p) => p.evaluate(() => { const j = document.getElementById('jam'); return { shown: j.offsetHeight > 0, text: j.innerText, focus: document.activeElement?.id }; });

try {
  if (shots) for (const [name, view] of [['curtain', { viewport: { width: 1440, height: 900 } }], ['curtain-phone', phone]]) {
    const p = await open('#town-1234', { view, block: '**/main.js', wait: null }); await p.waitForTimeout(1200); await p.evaluate(() => { window.__jam(null); document.querySelector('.rail i').style.transform = 'scaleX(.6)'; }); await p.waitForTimeout(2600); await p.screenshot({ path: `${out}/${name}.png` });
    await p.evaluate(() => window.__jam({ text: 'The town has stopped. Your laws are safe.', fresh() {} })); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}-jam.png` }); await p.ctx.close(); }

  let p = await open('#town-1234-test-skip'), s = await state(p); facts.ready = p.ms; facts.times = await p.evaluate(() => window.__stats.times); facts.mode = 'worker';
  ok('opens on Monday', s.screen === 'problem' && s.code === 1234, s); ok('the options leave the address', p.url().endsWith('#town-1234'), p.url());
  ok('the curtain rises', await p.waitForFunction(() => document.getElementById('curtain').classList.contains('gone'), null, { timeout: 20000 }).then(() => true, () => false));
  if (shots) { await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/monday.png` }); const f = await open('#town-1234-test-skip', { view: phone }); await f.waitForFunction(() => document.getElementById('curtain').classList.contains('gone')); await f.waitForTimeout(1500); facts.phone = await f.evaluate(() => window.__stats.times); await f.screenshot({ path: `${out}/monday-phone.png` }); await f.ctx.close(); }
  await act(p, 'write', { do: 'ticket', i: 0 }); p.evaluate(() => { window.__game.do('seal'); }); ok('the week plays, with nobody but main.js to say the crier is done', await reaches(p, 'playing'));
  await p.evaluate(() => window.__game.time.pause()); await act(p, { do: 'arrive', stop: 0 }); const was = await state(p); await p.close();
  p = await open('#town-1234-test-skip', { ctx: p.ctx }); s = await state(p); ok('reload on a card', s.screen === 'card' && s.screen === was.screen && s.stop === was.stop && s.week === was.week && s.weeks.join() === was.weeks.join() && !s.note, [was, s]);
  await act(p, 'next', 'ended', 'next', 'write', { do: 'type', text: 'No cake on Su' }); await p.goto('about:blank'); await p.close(); p = await open('#-test', { ctx: p.ctx }); s = await state(p);
  ok('half-typed words survive closing at once, and no code finds the last town', s.draft === 'No cake on Su' && s.code === 1234 && s.screen === 'writing', s);
  await p.evaluate(() => { location.hash = '#town-2222'; }); await p.waitForSelector('#ask:not([hidden])'); await p.waitForFunction(() => document.getElementById('curtain').classList.contains('gone')); await p.waitForTimeout(700);
  ok('the question is on top of everything', await p.evaluate(() => { const r = document.getElementById('ask-go').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id === 'ask-go'; })); if (shots) await p.screenshot({ path: `${out}/ask.png` }); await p.click('#ask-stay'); ok('staying puts the address back', p.url().endsWith('#town-1234'), p.url());
  await p.evaluate(() => { location.hash = '#town-2222'; }); await p.waitForSelector('#ask:not([hidden])'); await p.click('#ask-go'); await p.waitForFunction(() => window.__game.state.code === 2222 && window.__game.state.screen !== 'curtain'); ok('a friend\'s link opens another town', (await state(p)).screen === 'problem');
  ok('no errors so far', p.errors.length === 0 && await p.evaluate(() => window.__stats.errors === 0), [p.errors, await p.evaluate(() => window.__stats.bad.concat(window.__stats.faults))]); await p.ctx.close();

  p = await open('#town-1234-test-skip', { init: () => { window.Worker = function () { throw new DOMException('no', 'SecurityError'); }; } }); s = await state(p); ok('without a worker the page does the work', s.screen === 'problem', s);
  await act(p, 'write', { do: 'ticket', i: 1 }); p.evaluate(() => { window.__game.do('seal'); }); ok('and a week plays there', await reaches(p, 'playing')); await p.ctx.close();
  p = await open('#town-1234-test-skip', { init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } }); } }); ok('blocked storage plays on', (await state(p)).screen === 'problem'); await p.ctx.close();
  p = await open('#town-1234-test-skip', { init: () => { try { localStorage.setItem('lotl.v1.town-1234', 'zz|{"v":1'); } catch { /* about:blank */ } } }); s = await state(p); ok('a torn save starts anew and says so', s.screen === 'problem' && /could not be read/.test(s.note), s); await p.ctx.close();

  const STAGE = (render) => ['**/stage/stage.js', `export const createStage = async () => { const s = { whole: Promise.resolve(), lost: false, stats: {}, render() { ${render} }, pick: () => null, capture: async () => null, restore: async () => s };
    for (const k of ['apply', 'shot', 'drag', 'follow', 'print', 'setLoad', 'setInset', 'dispose']) s[k] = () => {}; return s; };`];
  p = await open('#town-1234-test-skip', { swap: ['**/show/director.js', 'export const createDirector = () => ({ slot: 0, play() { throw new Error("no show"); }, frame() {}, resume() {}, faster() {}, seek() {} });'] });
  await act(p, 'write', { do: 'ticket', i: 0 }); p.evaluate(() => { window.__game.do('seal'); }); ok('without a show the cards still come', await reaches(p, 'card')); await act(p, 'next'); ok('one after another', await p.waitForFunction(() => window.__game.state.stop === 1 && window.__game.state.screen === 'card').then(() => true, () => false)); await p.ctx.close();
  try {
    p = await open('#town-1234', { wait: 'jam', init: () => { window.__patience = 3; }, swap: [STAGE('')[0], STAGE('')[1].replace('async () => {', 'async () => { await new Promise((r) => { window.__arrive = r; });')] });
    const j = await jammed(p); ok('nothing comes and nothing fails: the recovery curtain', j.shown && /late/.test(j.text), j); if (shots) { await p.waitForTimeout(500); await p.screenshot({ path: `${out}/late.png` }); }
    await p.evaluate(() => window.__arrive()); ok('and it rises if the scenery comes after all', await p.waitForFunction(() => document.querySelector('#curtain.up:not(.jam)'), null, { timeout: 30000 }).then(() => true, () => false)); await p.ctx.close();
  } catch (e) { ok('nothing comes and nothing fails', false, String(e).split('\n')[0]); }
  p = await open('#town-1234-test-skip', { init: () => { const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); window.__worker = this; } }; } }); await act(p, 'write', { do: 'type', text: 'No cake' }); await p.waitForFunction(() => document.getElementById('curtain').classList.contains('gone'));
  await p.evaluate(() => window.__worker.onerror({ message: 'boom' })); { const j = await jammed(p); ok('a dead worker: the recovery curtain', j.shown && /town has stopped/i.test(j.text), j); if (shots) { await p.waitForTimeout(1800); await p.screenshot({ path: `${out}/stopped.png` }); } }
  await p.click('#jam-again'); await p.waitForFunction(() => window.__game.state.screen !== 'curtain' && !window.__game.state.fault); s = await state(p); ok('Try again brings back the same desk', s.screen === 'writing' && s.draft === 'No cake' && await p.waitForFunction(() => !document.querySelector('#curtain.jam') && document.querySelector('#curtain.up'), null, { timeout: 20000 }).then(() => true, () => false), s); await p.ctx.close();
  for (const [what, opt] of [['the scenery fails in every frame', { swap: STAGE('throw new Error("jammed")') }], ['the graphics are lost and do not come back', { swap: [STAGE('')[0], STAGE('s.lost = true;')[1].replace('restore: async () => s', 'restore: async () => { throw new Error("gone"); }')] }]]) {
    try { p = await open('#town-1234', { ...opt, wait: 'jam' }); const j = await jammed(p); ok(`${what}: the recovery curtain`, j.shown && j.focus === 'jam-again', j); await p.ctx.close(); } catch (e) { ok(`${what}: the recovery curtain`, false, String(e).split('\n')[0]); } }
  p = await open('#town-1234-test-skip'); await p.waitForFunction(() => document.getElementById('curtain').classList.contains('gone')); const drawn = await p.evaluate(() => window.__stats.frames);
  if (!stub('game/stage/stage.js')) {
    await p.evaluate(() => { const x = document.getElementById('stage').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 1500); });
    ok('graphics lost: the curtain falls', await p.waitForFunction(() => !document.getElementById('curtain').classList.contains('up'), null, { timeout: 20000 }).then(() => true, () => false));
    ok('and rises on the same town', await p.waitForFunction((n) => document.getElementById('curtain').classList.contains('gone') && window.__stats.frames > n + 5, drawn, { timeout: 60000 }).then(() => true, () => false), await jammed(p));
    if (shots) { await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/relit.png` }); }
  } await p.ctx.close();

  for (const [what, opt] of [['three.js does not arrive', { block: '**/three.module.js' }], ['main.js does not arrive', { block: '**/main.js' }], ['the simulation does not arrive', { block: '**/sim/{worker,term}.js' }],
    ['no WebGL', stub('game/stage/stage.js') ? { swap: ['**/stage/stage.js', 'export const createStage = async () => { throw new Error("Error creating WebGL context."); };'] } : { init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; } }]]) {
    try { p = await open('#town-1234', { ...opt, wait: 'jam' }); const j = await jammed(p); ok(`${what}: the recovery curtain, with a way on`, j.shown && j.text.length > 60 && j.focus === 'jam-again', j); await p.ctx.close(); }
    catch (e) { ok(`${what}: the recovery curtain`, false, String(e).split('\n')[0]); }
  }
} catch (e) { ok('the script itself', false, String(e?.stack ?? e).split('\n').slice(0, 4)); }
await browser.close(); await srv.close(); console.log(JSON.stringify(facts)); console.log(`${kind}: ${bad.length} failed`); for (const b of bad) console.log(b); process.exit(bad.length ? 1 : 0);
