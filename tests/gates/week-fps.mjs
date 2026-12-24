// node tools/heavy.mjs node tests/gates/week-fps.mjs [--size 2560x1440] [--weeks 1]         Frame times while a whole week plays, in Chrome.
// ... --phone --cpu 4        the phone gate: phone viewport, processor four times slower. The slowdown does not reach the worker.
// ... --hitch                three weeks, from the first tap to Sunday, and only the longest gap counts. --no-worker runs the simulation on the page.
// Holds the graphics lock of tools/shot.mjs. On a busy machine a miss is PARTIAL: measure again when it is quiet.
import { machine, options, STAGE, stubs, TELLING, TERM, verdict } from './lib.mjs';
import { gpu, hands, launch, ready, server, visit } from './journey.mjs';
import { judge, LIMITS, recorder, ruling } from './frames.mjs';

const o = options({ size: '2560x1440', phone: false, cpu: 0, weeks: 1, code: 1234, hitch: false, 'no-worker': false });
const weeks = o.hitch ? Math.max(3, o.weeks) : o.weeks, limits = o.hitch ? LIMITS.hitch : o.phone ? LIMITS.phone : LIMITS.desktop, missing = stubs([...TERM, ...TELLING, ...STAGE]);
const file = `week-fps${o.phone ? '-phone' : ''}${o.cpu ? `-cpu${o.cpu}` : ''}${o.hitch ? '-hitch' : ''}${o['no-worker'] ? '-no-worker' : ''}`, before = machine();
const free = await gpu(), srv = await server(), browser = await launch('chrome'); let got = null, facts = {}, stopped = null;
try {
  const page = await visit(browser, 'chrome', `${srv.url}/game/index.html#town-${o.code}-test-skip${o.phone ? '' : '-high'}`, { size: o.size, phone: o.phone, cpu: o.cpu, init: o['no-worker'] ? [() => { window.Worker = function () { throw new DOMException('no', 'SecurityError'); }; }] : [] });
  const jam = await ready(page); if (jam) throw new Error(jam); await page.waitForFunction(() => document.getElementById('curtain').classList.contains('gone')); const h = hands(page, { wait: 150000 }); await h.on('problem');
  await page.evaluate(recorder);                                  // from here on every frame counts
  for (let w = 0; w < weeks; w++) { await h.write({ type: 'ticket', i: w % 3 }); await h.watch(); if (w + 1 < weeks && (await h.onwards()).screen === 'ending') break; }
  got = await page.evaluate(() => window.__frames.take()); facts = await page.evaluate(() => ({ stage: window.__stats.stage, times: window.__stats.times, weekMs: window.__game.weeks.map((w) => w.ms) })); facts.faults = page.faults;
} catch (e) { stopped = String(e?.message ?? e).split('\n')[0]; } finally { await browser.close(); await srv.close(); await free(); }
const after = machine(), busy = before.busy || after.busy;
if (!got) verdict(file, 'FAIL', `stopped before Sunday: ${stopped}`, { missing, detail: { facts } });
else {
  const j = judge(got, limits); for (const [k, v] of Object.entries(j.parts)) console.log(`  ${k.padEnd(9)} ${JSON.stringify(v)}`); console.log(`  longest: ${j.worst.slice(0, 5).map((x) => `${x.ms} ms (week, screen, slot: ${x.at})`).join('; ')}`);
  const r = missing.length ? 'NOT MEASURED' : ruling(j.over, busy), a = j.all;
  verdict(file, r, `${o.phone ? 'phone' : o.size}${o.cpu ? `, ${o.cpu}x slower` : ''}, ${a.frames} frames: median ${a.p50}, p95 ${a.p95}, p99 ${a.p99}, longest ${a.max} ms${j.over.length ? `. Missed: ${j.over.join('; ')}` : ''}${busy ? `. Machine busy (load ${after.load} on ${after.cores} cores)` : ''}`, { missing, detail: { ...j, facts, machine: { before, after } } });
}
