// node tools/heavy.mjs node tests/gates/browsers.mjs --browser chrome|webkit|firefox [--phone]       The first five minutes, by hand, in a real browser.
//   Week 1 a ticket, at the speed a player sees. Week 2 a typed law, a reload in the middle of the week. Then as many weeks as --weeks asks.
//   Everything is pressed as a person presses it. A picture of every screen goes to tmp/gate-shots/.
// --weeks 5 plays the whole first term. --code 5100 --weeks 10 a long one. --claude gone|refuse|slow|junk|... puts a scene of tests/fake-claude.mjs in the page.
// --rate 4: how fast the later weeks are shown. --size 1440x900. One browser a call; `--summary` then reads all the results together.
import { mkdirSync } from 'node:fs';
import { fingerprint, isStub, load, machine, options, ROOT, STAGE, stubs, TELLING, TERM, verdict } from './lib.mjs';
import { hands, launch, ready, server, visit } from './journey.mjs';
import { playerOf } from '../players/index.mjs';

const o = options({ browser: 'chrome', phone: false, size: '1280x800', code: 1234, weeks: 2, rate: 4, claude: 'none', 'no-reload': false, summary: false });
const VIEWS = ['chrome', 'webkit', 'firefox', 'chrome-phone', 'webkit-phone'];
const nameOf = (v) => `browsers-${v}${o.claude === 'none' ? '' : `-${o.claude}`}`;
if (!['chrome', 'webkit', 'firefox'].includes(o.browser)) { console.error('--browser chrome, webkit or firefox'); process.exit(64); }
if (o.summary) summary(); else await play();

function summary() {
  const now = fingerprint(['game/']), got = VIEWS.map((v) => { const r = load(nameOf(v)); return { v, r: r?.print === now ? r : null, old: Boolean(r) }; }), none = got.filter((x) => !x.r).map((x) => x.v), all = got.filter((x) => x.r), bad = all.filter((x) => x.r.result === 'FAIL').map((x) => x.v), unsure = all.filter((x) => !['pass', 'FAIL'].includes(x.r.result)).map((x) => x.v);
  // the same decisions in the same town: every browser must tell the same story
  const n = Math.min(...all.map((x) => x.r.hashes?.length ?? 0)), same = all.every((x) => x.r.hashes.slice(0, n).join() === all[0].r.hashes.slice(0, n).join());
  for (const { v, r, old } of got) console.log(`  ${v.padEnd(14)} ${r ? `${r.result}: ${r.text}` : old ? 'out of date: the game has changed since' : 'not run yet'}`); if (!same) console.log('  the browsers disagree about the weeks');
  verdict('browsers', bad.length || !same ? 'FAIL' : none.length ? 'PARTIAL' : unsure.length ? 'NOT MEASURED' : 'pass', `${all.length} of ${VIEWS.length} views run${bad.length ? `, faults in ${bad.join(', ')}` : ''}${!same ? ', weeks differ' : n > 0 && Number.isFinite(n) ? `, the first ${n} weeks alike` : ''}`, { missing: stubs([...TERM, ...TELLING, ...STAGE]) });
}

async function play() {
  const view = `${o.browser}${o.phone ? '-phone' : ''}`, missing = stubs([...TERM, ...TELLING, ...STAGE]), faults = [], facts = { machine: machine(), weeks: [] }, shots = `tmp/gate-shots/${view}`; mkdirSync(new URL(`${shots}/`, ROOT), { recursive: true });
  const plan = [{ type: 'ticket', i: 0 }, { type: 'text', text: 'No noise after ten at night' }, { type: 'none' }, { type: 'ticket', i: 1 }]; const srv = await server(), browser = await launch(o.browser); let page = null, hashes = [];
  const print = fingerprint(['game/']), fake = isStub('game/sim/worker.js');                      // the stub always answers with week 1 and forgets the past
  const bad = (what) => { faults.push(what); console.log(`  FAULT ${what}`); };
  const open = async (hash, ctx) => { const t0 = Date.now(), p = await visit(browser, o.browser, `${srv.url}/game/index.html${hash}`, { size: o.size, phone: o.phone, claude: o.claude, ctx }); const jam = await ready(p); if (jam) throw new Error(jam); p.took = Date.now() - t0; return p; };
  const seen = new Set();
  try {
    page = await open(`#town-${o.code}-test`); let h = hands(page); facts.readyMs = page.took; facts.bytesAtReady = page.bytes || null;
    /** Each screen, the first time: a picture, no words that should not be there, nothing wider than the window. */
    const look = async (screen) => {
      const w = await h.wrong(); if (w) bad(`${screen}: these words are on the screen: "${w}"`);
      if (seen.has(screen)) return; seen.add(screen); if (screen !== 'playing') await page.waitForTimeout(700);
      const wide = await page.evaluate(() => { const list = [...document.querySelectorAll('.leaf.down, .leaf.down button, #bill')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.left < -2 || r.right > innerWidth + 2); }); return list.slice(0, 3).map((el) => `${el.tagName} ${String(el.className).slice(0, 30)}`); });
      if (wide.length) bad(`${screen}: runs off the side: ${wide.join(', ')}`); await page.screenshot({ path: new URL(`${shots}/${String(seen.size).padStart(2, '0')}-${screen}.png`, ROOT).pathname.replaceAll('%20', ' ') });
    };
    for (let w = 0; w < o.weeks; w++) {
      const start = Date.now(), d = plan[w % plan.length]; if (w) await h.rate(o.rate); await h.write(d, look);
      if (w === 1 && !o['no-reload']) { // the player's phone rings
        let s = await h.on('playing', 'card'); const was = s.hashes.join(), ctx = page.ctx, before = page.faults; page.leaving = true; await page.close();
        page = await open('#-test', ctx); page.faults.unshift(...before); h = hands(page); s = await h.state(); facts.reloadMs = page.took;
        if (s.code !== o.code || (!fake && (s.week !== 2 || s.hashes.join() !== was)) || !['playing', 'card'].includes(s.screen)) bad(`reload in week 2: expected the same week, found ${JSON.stringify({ ...s, hashes: s.hashes.length })}`);
        await h.rate(o.rate); }
      const s = await h.watch(look); if (!s.stops) bad(`week ${w + 1}: no card at all`); if (w === 0) facts.stats = await page.evaluate(() => ({ firstConsequenceMs: window.__stats.firstConsequenceMs, afterSealMs: window.__stats.afterSealMs }));
      facts.weeks.push({ did: d.type, cards: s.stops, seconds: Math.round((Date.now() - start) / 1000) }); hashes = s.hashes; const next = await h.onwards(look); if (next.screen === 'ending') { facts.how = next.how; break; }
      if (next.week !== w + 2 && !fake) bad(`after week ${w + 1} comes week ${next.week}`);
    }
    const end = await page.evaluate(() => ({ stats: { errors: window.__stats.errors, badClaims: window.__stats.badClaims, bad: window.__stats.bad, faults: window.__stats.faults, tier: window.__stats.tier, times: window.__stats.times }, claims: window.__game.checkClaims() }));
    facts.end = end; if (end.stats.errors) bad(`the page counted ${end.stats.errors} errors: ${[...end.stats.faults, ...end.stats.bad].slice(0, 3).join(' | ')}`); if (end.stats.badClaims || end.claims.bad.length) bad(`${end.stats.badClaims + end.claims.bad.length} claims that the log does not bear out`);
    if (o.phone && end.stats.tier !== 'phone') bad(`the phone viewport got the ${end.stats.tier} tier`);
  } catch (e) { bad(String(e?.message ?? e).split('\n')[0]); if (page) await page.screenshot({ path: new URL(`${shots}/99-stopped.png`, ROOT).pathname.replaceAll('%20', ' ') }).catch(() => {}); }
  for (const f of new Set(page?.faults ?? [])) bad(f); await browser.close(); await srv.close();
  // the same decisions without a page
  if (!isStub('game/sim/term.js') && hashes.length) { const { playTerm } = await import('../../game/shell/game.js'), r = await playTerm({ code: o.code, player: playerOf(`script:${JSON.stringify(Array.from({ length: hashes.length }, (_, i) => plan[i % plan.length]))}`), weeks: hashes.length, check: false });
    if (r.hashes.join() !== hashes.join()) bad('the weeks are not the ones Node gets from the same laws'); else facts.node = 'same'; }
  const st = facts.stats, first = st?.afterSealMs != null ? `, first card ${(st.afterSealMs / 1000).toFixed(1)} s after the seal` : '';
  verdict(nameOf(view), faults.length ? 'FAIL' : missing.length ? 'NOT MEASURED' : 'pass', `${facts.weeks.length} weeks by hand, ${seen.size} screens, ready in ${((facts.readyMs ?? 0) / 1000).toFixed(1)} s${facts.machine.busy ? ' on a busy machine' : ''}${first}, ${faults.length} faults`, { missing, detail: { print, faults, facts, hashes, screens: [...seen], shots } });
}
