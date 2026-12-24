// node tools/heavy.mjs node tests/show/film.mjs [out=tmp/film] [phone] [still] [mute] [at=0.3,1.2,...] [size=844x390] [live]
// The opening film as a contact sheet, taken from the page itself so that the paper in front of the stage is in it.
import { mkdir } from 'node:fs/promises';
import { loadavg } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const args = process.argv.slice(2), has = (n) => args.includes(n), val = (n, or) => args.find((a) => a.startsWith(`${n}=`))?.slice(n.length + 1) ?? or;
const out = val('out', 'tmp/film'), phone = has('phone'), at = val('at', '0.3,1.2,2.5,3,4,5.1,5.7,6.6,7.3,8.2,8.6,9.5,10,10.8,11.9,12.3,13.2,13.8,14.6,15.4').split(',').map(Number);
const file = `${out}${phone ? '-phone' : ''}${has('still') ? '-still' : ''}${has('mute') ? '-mute' : ''}.png`; await mkdir(path.dirname(file), { recursive: true });
const srv = await serve('.'), br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const [w, h] = phone ? [390, 844] : (val('size', '1280x800')).split('x').map(Number), page = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 1.5 : 1 });
  page.on('pageerror', (e) => console.log('ERROR', String(e.stack ?? e).slice(0, 700))); page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
  await page.goto(`${srv.url}/tests/show/opening.html?${phone ? 'phone&' : ''}${has('still') ? 'still&' : ''}${has('mute') ? 'mute' : ''}`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  if (has('live')) { console.log(loadavg()[0].toFixed(1), JSON.stringify(await page.evaluate(() => window.live()))); await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    await page.waitForTimeout(300); const t = await page.evaluate(async () => { const p = window.live(); await new Promise((r) => setTimeout(r, 1500)); return [p, performance.now()][1]; });
    await page.mouse.click(200, 300); await page.waitForFunction(() => window.film.over); console.log('tapped: gone after', Math.round(await page.evaluate(() => performance.now()) - t), 'ms', JSON.stringify(await page.evaluate(() => window.calls))); await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 }); }
  const pics = []; let last; for (const t of at) { last = await page.evaluate((T) => window.go(T), t); pics.push([`${last.t} s  ${last.shot}`, (await page.screenshot()).toString('base64')]); }
  console.log(JSON.stringify(await page.evaluate(() => window.go(99))));
  const cols = phone ? 7 : 4, sheet = await br.newPage({ viewport: { width: phone ? 1820 : 1960, height: 600 } });
  await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},1fr);gap:5px;color:#fff;font:14px sans-serif">${pics.map(([n, b]) =>
    `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${b}"><b style="position:absolute;left:0;bottom:0;background:#000a;padding:1px 6px">${n}</b></div>`).join('')}</body>`);
  await sheet.waitForTimeout(200); await sheet.screenshot({ path: file, fullPage: true }); console.log(file);
} finally { await br.close(); await srv.close(); }
