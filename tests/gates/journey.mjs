// A pair of hands on the real page, for browsers.mjs, week-fps.mjs and memory.mjs. It presses what a person can see and press, and nothing else:
// a button that is covered, missing or outside the screen is a fault here, though __game.do would have got past it.
import { chromium, webkit, firefox } from 'playwright';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { serve } from '../../tools/serve.mjs';
import { HERE, isStub } from './lib.mjs';
import { pageScript } from '../fake-claude.mjs';

export const server = () => serve(HERE);
export const launch = (kind, args = []) => (kind === 'webkit' ? webkit.launch() : kind === 'firefox' ? firefox.launch()
  : chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...args] }));
export const PHONE = '390x844';

/** The same lock as tools/shot.mjs: one page at a time while frames are being measured. */
export async function gpu() {
  const LOCK = path.join(os.tmpdir(), 'lotl-gpu.lock'), t0 = Date.now();
  for (;;) {
    try { await mkdir(LOCK); await writeFile(path.join(LOCK, 'pid'), String(process.pid)); return () => rm(LOCK, { recursive: true, force: true }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    let alive = true; try { process.kill(Number(await readFile(path.join(LOCK, 'pid'), 'utf8')), 0); }
    catch (e) { alive = e.code === 'EPERM' || Date.now() - (await stat(LOCK).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs < 3000; }
    if (!alive) await rm(LOCK, { recursive: true, force: true });
    if (Date.now() - t0 > 480000) throw new Error('the graphics lock was busy for 8 minutes'); await new Promise((r) => setTimeout(r, 400));
  }
}

/**
 * Opens the game in a new, empty browser context. claude: a scene of tests/fake-claude.mjs, 'none' for a visitor who is not signed in.
 * page.faults collects console errors, page errors, failed requests and answers of 400 and up. page.bytes counts what came over the network.
 */
export async function visit(browser, kind, url, { size = '1280x800', phone = false, cpu = 0, claude = 'none', init = [], ctx = null } = {}) {
  const [width, height] = (phone ? PHONE : size).split('x').map(Number);
  ctx ??= await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, ...(phone ? { hasTouch: true, ...(kind === 'firefox' ? {} : { isMobile: true }) } : {}) });
  const page = await ctx.newPage(); Object.assign(page, { faults: [], bytes: 0, phone, ctx, cdp: null });
  const own = (u) => !/favicon\.ico$/.test(u);
  page.on('console', (m) => { if (m.type() === 'error' && own(m.location().url)) page.faults.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => page.faults.push(`page: ${e?.message ?? e}`));
  page.on('requestfailed', (r) => { if (own(r.url()) && !page.leaving) page.faults.push(`request: ${r.url()} ${r.failure()?.errorText}`); });
  page.on('response', async (r) => { if (r.status() >= 400 && own(r.url())) page.faults.push(`answer ${r.status()}: ${r.url()}`); });
  if (kind === 'chrome') { page.cdp = await ctx.newCDPSession(page); if (cpu) await page.cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.cdp.send('Network.enable'); page.cdp.on('Network.loadingFinished', (e) => { page.bytes += e.encodedDataLength; }); }
  if (claude !== 'none') await page.addInitScript(pageScript(claude)); for (const s of init) await page.addInitScript(s);
  // The hand-made week of the stubs does not pass the real claim checker, so while the worker is a stub every claim is let through.
  if (isStub('game/sim/worker.js')) { const body = readFileSync(new URL('../../game/story/claims.js', import.meta.url), 'utf8').replace(/export function check\([^)]*\) \{/, '$& return { ok: true, bad: [] };');
    await page.route('**/story/claims.js', (r) => r.fulfill({ contentType: 'text/javascript', body })); }
  await page.goto(url, { waitUntil: 'commit' }); return page;
}

const VISIBLE = `(el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; }`;
/** Words nobody should ever read in the game. */
export const WRONG = /undefined|\bNaN\b|\[object|\bnull\b|TypeError|ReferenceError|sign ?in\b|log ?in\b|signed out|not_granted|session_expired/i;

export function hands(page, { wait = 90000 } = {}) {
  const state = () => page.evaluate(() => { const s = window.__game?.state; return s && { screen: s.screen, week: s.week, of: s.of, code: s.code, stop: s.stop, stops: s.stops.length, slot: s.slot, busy: s.busy, fault: s.fault,
    how: s.ending?.how ?? null, sheet: Boolean(s.reading?.sheet), status: s.reading?.status ?? null, hashes: window.__game.weeks.map((w) => w.hash) }; });
  /** Waits until the game is on one of these screens, and nothing is busy. A fault in the game ends the wait at once. */
  async function on(...screens) {
    await page.waitForFunction((l) => { const s = window.__game?.state; return s && (s.fault || (l.includes(s.screen) && !s.busy)); }, screens, { timeout: wait, polling: 100 })
      .catch(async () => { throw new Error(`waited ${wait / 1000} s for ${screens.join(' or ')}, still on ${JSON.stringify(await state().catch(() => null))}`); });
    const s = await state(); if (s.fault) throw new Error(`the game stopped: ${s.fault.op}: ${s.fault.text}`); return s;
  }
  /** Presses the first visible match, with a finger on a phone and a mouse elsewhere. Playwright refuses if something covers it. */
  async function press(selector) {
    const all = page.locator(selector); await all.first().waitFor({ state: 'attached', timeout: wait });
    for (let i = 0, n = await all.count(); i < n; i++) { const one = all.nth(i); if (!(await one.evaluate(new Function(`return ${VISIBLE}`)()).catch(() => false))) continue;
      const box = await one.boundingBox(); await (page.phone ? one.tap({ timeout: 20000 }) : one.click({ timeout: 20000 })); return box; }
    throw new Error(`nothing to press: ${selector}`);
  }
  const act = () => press('.leaf.down .act');
  const words = () => page.evaluate(() => document.getElementById('ui').innerText);
  /** Text that must not be on the screen, or null. */
  const wrong = async () => { const t = await words(), m = WRONG.exec(t); return m ? t.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ') : null; };
  async function type(text) { await press('#draft'); await page.keyboard.type(text, { delay: 12 }); }
  /** From Monday's problem to the seal, as a person would. d: a Decision of section 16.2. look(screen) is called on every sheet on the way. */
  async function write(d, look = async () => {}) {
    // a new player sees the film first, and goes from it straight to the pen
    const first = await on('opening', 'problem', 'writing'); await look(first.screen);
    if (first.screen === 'opening') { await press('#film button'); await page.waitForFunction(() => !document.getElementById('film'), null, { timeout: wait, polling: 50 }); }
    if (first.screen === 'problem') await act();
    await on('writing'); if (first.screen !== 'writing') await look('writing');
    if (d.type === 'none') { await press('.leaf.down .idle .link'); return; }
    if (d.type === 'ticket') await press(`.leaf.down .tickets .ticket >> nth=${d.i}`); else { await type(d.text); await press('#read'); }
    let s = await on('reading', 'change', 'offers'); await look(s.screen);
    if (s.screen === 'offers') { await press('.leaf.down .offers .ticket'); s = await on('reading', 'change'); await look(s.screen); }
    await press('#seal'); if (await page.evaluate(() => window.__game.state.screen === 'sealing')) await look('sealing');
  }
  /** Watches the week to Sunday, turning over each card. */
  async function watch(look = async () => {}) {
    for (;;) { const s = await on('playing', 'card', 'sunday'); if (s.screen === 'playing') { await look('playing'); await on('card', 'sunday'); continue; }
      await look(s.screen); if (s.screen === 'sunday') return s; await act(); await page.waitForFunction((n) => window.__game.state.stop > n || window.__game.state.screen !== 'card', s.stop, { timeout: wait }); }
  }
  /** From Sunday to the next Monday, through any letters, or to the end. */
  async function onwards(look = async () => {}) {
    let s = await on('sunday'); await act();
    for (;;) { s = await on('letters', 'problem', 'ending'); await look(s.screen); if (s.screen !== 'letters') return s; const n = await page.evaluate(() => window.__game.state.letters.length); await act();
      await page.waitForFunction((k) => window.__game.state.screen !== 'letters' || window.__game.state.letters.length < k, n, { timeout: wait }); }
  }
  return { state, on, press, act, words, wrong, type, write, watch, onwards, rate: (x) => page.evaluate((r) => window.__game.time.rate(r), x) };
}
export const ready = (page, ms = 120000) => page.waitForFunction(() => window.__ready === true || document.getElementById('curtain')?.classList.contains('jam'), null, { timeout: ms, polling: 50 })
  .then(() => page.evaluate(() => { const j = document.querySelector('#curtain.jam'); return j ? `recovery curtain: ${j.innerText.replace(/\s+/g, ' ').slice(0, 110)} [${(window.__stats?.faults ?? ['before main.js']).slice(0, 2).join(' | ')}]` : null; }));
