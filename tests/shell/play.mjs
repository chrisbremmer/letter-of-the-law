// Plays the game in a real browser with real presses, and keeps a picture of every screen in tmp/w2-plug/<name>/.
// node tools/heavy.mjs node tests/shell/play.mjs <name> [--phone] [--side] [--size WxH] [--code n] [--text "a|b"] [--pick i] [--weeks n] [--browser chrome] [--opt -skip] [--film] [--claude scene] [--quiet] [--rate n] [--do file.mjs] [--dir folder for the pictures]
// --do: a module whose default(page, tools) runs instead of the plain weeks.
import { mkdirSync, rmSync } from 'node:fs';
import { hands, launch, ready, server, visit } from '../../tests/gates/journey.mjs';
import { readFileSync } from 'node:fs';
const a = process.argv.slice(2), name = a.shift(), o = { size: '1440x900', code: '1234', weeks: '1', browser: 'chrome', opt: '', claude: 'none' };
for (let i = 0; i < a.length; i++) { const k = a[i].slice(2); o[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; }
const dir = `${o.dir ?? "tmp/w2-plug"}/${name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const srv = await server(), b = await launch(o.browser), t0 = Date.now(); let n = 0, page;
const log = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...x);
const shot = async (w) => { await page.screenshot({ path: `${dir}/${String(++n).padStart(2, '0')}-${w}.png` }); log('shot', n, w); };
const url = `${srv.url}/${o.at || "game"}/index.html#town-${o.code}-test${o.opt === true ? '' : o.opt}`;
try {
  page = await visit(b, o.browser, url, { size: o.size, phone: Boolean(o.phone), claude: o.claude });
  if (o.patch) { const [file, old, fresh] = o.patch.split('|||'), body = readFileSync(file, 'utf8'); if (!body.includes(old)) throw new Error('nothing to patch');
    await page.route(`**/${file}*`, (r) => r.fulfill({ contentType: 'text/javascript', body: body.replaceAll(old, fresh) })); await page.reload(); page.faults.length = 0; log('PATCHED', file); }
  if (o.side) { await page.setViewportSize({ width: 844, height: 390 }); await page.reload(); }
  const jam = await ready(page, 90000); log('ready', jam); const h = hands(page, { wait: 80000 });
  if (o.do) await (await import(`../../${o.do}`)).default(page, { h, log, shot, o, url, b, srv });
  else {
  if (o.film) for (const t of [0.4, 1.2, 3, 3, 2, 3, 2, 1.2, 1, 0.8]) { await page.waitForTimeout(t * 1000); await shot(`film-${await page.evaluate(() => __game.state.screen)}`); }
  for (let w = 0; w < Number(o.weeks); w++) {
    const p = w ? 'w' + (w + 1) + '-' : ''; if (w && o.rate) await h.rate(Number(o.rate));
    const look = async (s) => { const x = await h.wrong(); if (x) log('WRONG WORDS', s, x); if (o.quiet) return; await page.waitForTimeout(s === 'playing' ? 2500 : 1500); await shot(p + s); };
    const text = [].concat(String(o.text ?? '').split('|'))[w];
    await h.write(text === 'none' ? { type: 'none' } : text ? { type: 'text', text } : { type: 'ticket', i: Number(o.pick ?? 0) }, look); const t = Date.now();
    const s = await h.watch(look); log('week took', (Date.now() - t) / 1000, 'cards', s.stops);
    const e = await h.onwards(look); if (e.screen === 'ending') break;
  } }
} catch (e) { log('STOPPED', String(e.stack ?? e.message).split('\n').slice(0, 4).join(' ')); process.exitCode = 1; await shot('stopped').catch(() => {}); }
const st = await page.evaluate(() => ({ screen: __game.state.screen, errors: __stats.errors, bad: __stats.bad, badClaims: __stats.badClaims, faults: __stats.faults, times: __stats.times, first: __stats.afterSealMs, tier: __stats.tier })).catch(String);
log(JSON.stringify(st)); log('console', JSON.stringify([...new Set(page.faults)]));
if (page.faults.length || st.errors || st.badClaims) { log('FAULTS: not a clean run'); process.exitCode = 1; } await b.close(); await srv.close();
