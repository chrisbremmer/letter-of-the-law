// node tools/heavy.mjs node tests/gates/memory.mjs --terms 3        Does the page grow from term to term? A scripted player, one page, Chrome.
// After each term it collects rubbish, then weighs the JavaScript heap of the page and of the worker, and counts what is held on the graphics card.
// Terms 2 and 3 are compared with term 1: at most 10% more. The show runs at --rate, or not at all with --fast.
import { machine, options, STAGE, stubs, TERM, verdict } from './lib.mjs';
import { launch, ready, server, visit } from './journey.mjs';
import { glCounter, growth, scales } from './weigh.mjs';

const o = options({ terms: 3, weeks: 5, rate: 12, fast: false, player: 'careless', code: 1500, phone: false }), missing = stubs([...TERM, ...STAGE]);
const srv = await server(), browser = await launch('chrome', []), rows = []; let stopped = null, faults = [];
try {
  const page = await visit(browser, 'chrome', `${srv.url}/game/index.html#town-${o.code}-test-skip`, { phone: o.phone, init: [glCounter] }); const jam = await ready(page); if (jam) throw new Error(jam); faults = page.faults; page.setDefaultTimeout(400000);
  await page.waitForFunction(() => window.__stats.times.whole !== undefined, null, { timeout: 120000 });
  const weigher = await scales(page);
  const weigh = async (term, ended) => { const w = await weigher(), gl = await page.evaluate(() => ({ ...window.__gl })), dom = await page.evaluate(() => document.querySelectorAll('*').length);
    rows.push({ term, ended, ...w, dom, ...gl }); console.log(`  ${JSON.stringify(rows.at(-1))}`); };
  await weigh(0, null);
  for (let t = 1; t <= o.terms; t++) {
    const how = await page.evaluate(async ([code, name, weeks, rate, fast]) => { const { playerOf } = await import('/tests/players/index.mjs'); if (window.__game.state.code !== code) await window.__game.seed(code); window.__game.time.rate(rate); const r = await window.__game.play(playerOf(name), { fast, weeks }); return { how: r.ending?.how ?? null, weeks: r.weeks.length }; }, [o.code + (t - 1) * 7, o.player, o.weeks, o.rate, o.fast]);
    await weigh(t, `${how.how ?? 'cut short'} after ${how.weeks}`); }
} catch (e) { stopped = String(e?.message ?? e).split('\n')[0]; } finally { await browser.close(); await srv.close(); }
const g = growth(rows.filter((r) => r.term > 0)); for (const x of g.over) console.log(`  grew: ${x}`);
verdict('memory', stopped ? 'FAIL' : missing.length ? 'NOT MEASURED' : g.over.length ? 'FAIL' : rows.length < 4 ? 'PARTIAL' : 'pass', stopped ? `stopped: ${stopped}` : `${rows.length - 1} terms${o.fast ? ' without the show' : ''}, ${g.text}`, { missing, detail: { rows, growth: g, faults, machine: machine() } });
