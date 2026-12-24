// node tools/heavy.mjs node tests/show/thread-film.mjs [out=tmp/thread] [phone] [still] [stop=1] [code=1234] [size=1280x800] "laws=a|b"
// Walks one thread by keyboard on the real page and lays the pictures side by side. Says whether the week is as it was afterwards.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const args = process.argv.slice(2), has = (n) => args.includes(n), val = (n, or) => args.find((a) => a.startsWith(`${n}=`))?.slice(n.length + 1) ?? or;
const phone = has('phone'), still = has('still'), out = val('out', 'tmp/thread'), file = `${out}${phone ? '-phone' : ''}${still ? '-still' : ''}.png`;
await mkdir(path.dirname(file), { recursive: true });
const srv = await serve('.'), br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const [w, h] = phone ? [390, 844] : val('size', '1280x800').split('x').map(Number);
  const page = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, reducedMotion: still ? 'reduce' : 'no-preference' });
  page.on('pageerror', (e) => console.log('ERROR', String(e.stack ?? e).slice(0, 700))); page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
  const q = new URLSearchParams({ code: val('code', '1234'), laws: val('laws', 'Stop paying for rats.'), ...(val('stop') && { stop: val('stop') }), ...(phone && { phone: '' }), ...(still && { still: '' }) });
  await page.goto(`${srv.url}/tests/show/thread.html?${q}`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await page.evaluate(() => { window.manual = true; window.run(2500); }); const pics = [], snap = async (name) => pics.push([name, (await page.screenshot()).toString('base64')]);
  await snap('the card'); console.log('offer', JSON.stringify(await page.evaluate(() => window.offer))); if (!await page.evaluate(() => window.offer)) process.exit(1);
  const was = await page.evaluate(() => { document.getElementById('pull').focus(); window.eye = () => { const p = stage.project(stop.who); return `${p.x | 0}, ${p.y | 0}`; }; window.stood = window.eye(); return window.photo(); });
  if (phone) await page.tap('#pull'); else await page.keyboard.press('Enter');
  const steps = await page.evaluate(() => window.offer.steps);
  for (let i = 0; i < steps; i++) {
    if (!still && i < 2) { await page.evaluate(() => window.run(450)); await snap(`step ${i + 1}, leaving`); await page.evaluate(() => window.run(2800)); } else await page.evaluate((x) => window.run(x), still ? 100 : 3300);
    await page.waitForTimeout(250); await snap(`step ${i + 1}`);
    console.log(await page.evaluate(() => { const s = thread.chain.steps[thread.step], p = stage.project(s.who); return `${s.who} at ${s.place.x.toFixed(1)}, ${s.place.z.toFixed(1)} on paper ${p.x | 0}, ${p.y | 0} seen ${s.seen}`; }));
    if (i < steps - 1) { if (phone) await page.tap('.thread .act'); else await page.keyboard.press(i % 2 ? 'ArrowRight' : 'Enter'); } }
  await page.keyboard.press('Escape'); const now = await page.evaluate(() => window.photo()); await page.evaluate(() => window.run(100));
  console.log('the resident of the card on paper, before and after:', await page.evaluate(() => `${window.stood} | ${window.eye()}`));
  for (const k of Object.keys(was)) if (was[k] !== now[k]) { let at = 0; while (was[k][at] === now[k][at]) at++; console.log('DIFFERS', k, String(was[k]).slice(at - 40, at + 40), '|', String(now[k]).slice(at - 40, at + 40)); }
  console.log('same week afterwards:', JSON.stringify(was) === JSON.stringify(now), 'on:', await page.evaluate(() => window.thread.on)); await page.waitForTimeout(300); await snap('afterwards');
  const cols = phone ? 5 : 3, sheet = await br.newPage({ viewport: { width: 1900, height: 600 } });
  await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},1fr);gap:5px;color:#fff;font:14px sans-serif">${pics.map(([n, b]) =>
    `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${b}"><b style="position:absolute;left:0;top:0;background:#000a;padding:1px 6px">${n}</b></div>`).join('')}`);
  await sheet.waitForTimeout(200); await sheet.screenshot({ path: file, fullPage: true }); console.log(file);
} finally { await br.close(); await srv.close(); }
