// Open a page in a real browser; screenshot it, run script in it, collect errors, measure frame times.
// node tools/shot.mjs <path> [--root .] [--out tmp/x.png] [--size 1440x900] [--dpr 1] [--phone]
//   [--uncapped] (no vsync, shows headroom) [--wait ms] [--eval "js"] [--fps seconds] [--cpu 4] [--browser chrome|webkit|firefox]
// Waits up to 30 s for window.__ready === true. --fps takes an exclusive GPU lock, so numbers stay comparable.
import { chromium, webkit, firefox } from 'playwright';
import { mkdir, rm, stat, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { serve } from './serve.mjs';
import { takeSlot } from './heavy.mjs';

const argv = process.argv.slice(2), page0 = argv.shift(), o = {};
for (let i = 0; i < argv.length; i++) { const k = argv[i].replace(/^--/, ''); o[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
if (!page0) { console.error('usage: node tools/shot.mjs <path> [options]'); process.exit(2); }

const LOCK = path.join(os.tmpdir(), 'lotl-gpu.lock');
async function lock() {
  const t0 = Date.now();
  for (;;) {
    try { await mkdir(LOCK); await writeFile(path.join(LOCK, 'pid'), String(process.pid)); return; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    let alive = true;
    try { process.kill(Number(await readFile(path.join(LOCK, 'pid'), 'utf8')), 0); }
    catch (e) { const age = Date.now() - (await stat(LOCK).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs; alive = e.code === 'EPERM' || age < 3000; }
    if (!alive) await rm(LOCK, { recursive: true, force: true });
    if (Date.now() - t0 > 240000) throw new Error('GPU lock busy for 4 minutes');
    await new Promise((r) => setTimeout(r, 300));
  }
}
let held = false, browser, srv, release;
const result = { errors: [] };
try {
  if (o.fps) { await lock(); held = true; }
  release = await takeSlot(); // at most two heavy jobs across the project
  srv = await serve(o.root ?? '.');
  const [w, h] = (o.phone ? '390x844' : o.size ?? '1440x900').split('x').map(Number);
  const kind = o.browser ?? 'chrome';
  browser = kind === 'webkit' ? await webkit.launch() : kind === 'firefox' ? await firefox.launch()
    : await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...(o.uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(o.dpr ?? (o.phone ? 2 : 1)), ...(o.phone && kind !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) result.errors.push(m.text()); });
  page.on('pageerror', (e) => result.errors.push(String(e)));
  if (o.cpu && kind === 'chrome') await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(o.cpu) });
  const t0 = Date.now();
  await page.goto(`${srv.url}/${page0.replace(/^\//, '')}`);
  result.ready = await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).then(() => true, () => false);
  result.readyMs = Date.now() - t0;
  if (o.eval) result.eval = await page.evaluate(o.eval);
  await page.waitForTimeout(Number(o.wait ?? 500));
  if (o.fps) { const load = os.loadavg()[0], cores = os.cpus().length; result.machine = { load: +load.toFixed(1), cores, busy: load > cores }; if (load > cores) result.warning = 'Machine is busy with other work: treat these frame times as a floor and measure again later before recording a gate.'; }
  if (o.fps) result.fps = await page.evaluate((secs) => new Promise((done) => {
    const d = []; let last = performance.now(); const end = last + secs * 1000;
    requestAnimationFrame(function f(t) { const n = performance.now(); d.push(n - last); last = n; if (n < end) return requestAnimationFrame(f);
      d.shift(); d.sort((a, b) => a - b); const q = (p) => +d[Math.min(d.length - 1, Math.floor(d.length * p))].toFixed(1);
      done({ frames: d.length, avgFps: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1), p50ms: q(.5), p95ms: q(.95), p99ms: q(.99), maxMs: q(1) }); });
  }), Number(o.fps === true ? 5 : o.fps));
  result.gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) : null; });
  if (o.out) { await mkdir(path.dirname(o.out), { recursive: true }); await page.screenshot({ path: o.out }); result.out = o.out; }
} catch (e) { result.fatal = String(e); process.exitCode = 1; }
finally { await browser?.close(); await srv?.close(); if (held) await rm(LOCK, { recursive: true, force: true }); await release?.(); }
console.log(JSON.stringify(result, null, 1));
