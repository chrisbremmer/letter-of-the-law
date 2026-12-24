// node tools/heavy.mjs node tests/gates/determinism.mjs --runs 100              20 codes, 5 runs each: the same laws must give the same hash every week.
//   Then each week once more from a fork: with the recorder off, and without last week's book. The hash must not move.
// ... --browsers [--only chrome|webkit|firefox]      5 codes in Chrome, WebKit and Firefox against Node.
// ... --engine       the engine alone, with no term. Works before the term does, and never counts as the gate.
// Runs add up between calls: each call works for --cpu seconds, then says how far it got.
import { existsSync } from 'node:fs';
import { budget, fingerprint, ledger, needs, options, ROOT, save, TERM, verdict } from './lib.mjs';
import * as runs from './runs.mjs';
const o = options({ runs: 100, first: 2300, codes: 20, player: 'careless', cpu: 60, browsers: false, only: '', engine: false, fresh: false });

if (o.engine) await engineOnly(); else if (o.browsers) await inBrowsers(); else await inNode();

async function inNode() {
  if (!needs('determinism', TERM)) return;
  const L = ledger('determinism-runs', fingerprint(['game/sim/', 'game/clerk/', 'game/data/', 'tests/players/'])), B = budget(o.cpu), each = Math.ceil(o.runs / o.codes);
  if (o.fresh) for (const k of Object.keys(L.runs)) delete L.runs[k];
  const codes = Array.from({ length: o.codes }, (_, i) => o.first + i * 211), todo = codes.flatMap((c) => [...Array.from({ length: each }, (_, r) => `${c}/${r + 1}`), `${c}/fork`]);
  for (const k of todo) {
    if (L.has(k)) continue; if (B.over()) break; const [code, run] = k.split('/');
    try { L.put(k, run === 'fork' ? await forked(+code) : await runs.term(+code, o.player)); } catch (e) { L.put(k, { hashes: [], error: String(e?.stack ?? e).split('\n').slice(0, 3).join(' ') }); }
    L.save();
  }
  const bad = [], one = {}; let done = 0, forks = 0;
  for (const c of codes) {
    const mine = Object.entries(L.runs).filter(([k]) => k.startsWith(`${c}/`) && !k.endsWith('fork')).map(([, r]) => r), f = L.runs[`${c}/fork`]; done += mine.length;
    const broke = mine.find((r) => r.error) ?? (f?.error && f); if (broke) { bad.push(`${c}: ${broke.error}`); continue; }
    if (mine.length) { one[c] = mine[0]; const why = runs.compare(mine); if (why) bad.push(`${c}: ${why}`); }
    if (f) { forks++; for (const x of f.moved) bad.push(`${c}: ${x}`); if (mine.length && JSON.stringify(f.hashes) !== JSON.stringify(mine[0].hashes)) bad.push(`${c}: the term alone and the controller disagree`); }
  }
  const h = runs.hollow(one); if (h) bad.push(h); for (const b of bad.slice(0, 20)) console.log(`  ${b}`);
  const all = done === codes.length * each && forks === codes.length;
  verdict('determinism', bad.length ? 'FAIL' : all ? 'pass' : 'PARTIAL', `${done} of ${codes.length * each} runs, ${forks} of ${codes.length} towns replayed from forks, ${bad.length} faults`, { detail: { bad, player: o.player } });
}

/** One term straight through sim/term.js. Every week is lived three times: as it was, recorder off, and without town.was. */
async function forked(code) {
  const [{ createTerm }, { Town, forkTown }, { createHostClient }, { playTerm }, { playerOf }] = await Promise.all(['../../game/sim/term.js', '../../game/sim/engine.js', '../../game/shell/host-client.js', '../../game/shell/game.js', '../players/index.mjs'].map((f) => import(f)));
  // the sheets a player sealed, taken from the messages, so that the term gets exactly what the controller sent
  const sheets = [], host = createHostClient({ inline: true }), send = host.send;
  host.send = (op, args, t) => { if (op === 'seal') sheets.push(structuredClone(args.sheet)); return send(op, args, t); };
  await playTerm({ code, player: playerOf(o.player), check: false, host });
  const term = createTerm({ code, trials: false }), hashes = [], moved = []; await term.start();
  for (const [w, sheet] of sheets.entries()) { if (term.over) break; await term.monday(); const r = await runs.thrice({ Town, forkTown }, () => term.town, () => term.seal(sheet), term.outside); hashes.push(r.hash); if (r.fault) moved.push(`week ${w + 1}: ${r.fault}`); }
  return { hashes, moved };
}

async function engineOnly() {
  const whole = needs('determinism-engine', ['sim/engine.js', 'sim/laws.js', 'sim/people.js', 'sim/firms.js', 'sim/homes.js', 'sim/talk.js', 'sim/cast.js', 'sim/data.js'], { file: 'determinism-engine' }); if (!whole) return;
  if (existsSync(new URL('tmp/town-port/BUSY', ROOT))) return void verdict('determinism-engine', 'NOT MEASURED', 'the engine is being ported at this moment (tmp/town-port/BUSY)', { keep: false });
  const seeds = [11, 22, 33, 44], out = {}, bad = []; let n = 0;
  for (const [i, s] of seeds.entries()) { const list = []; for (let r = 0; r < 2; r++) { list.push({ hashes: await runs.engine(s, 3, i) }); n++; } out[s] = list[0]; const why = runs.compare(list); if (why) bad.push(`seed ${s}: ${why}`); }
  const h = runs.hollow(out); if (h) bad.push(h);
  if (o.browsers) await everywhere(async (page, kind) => { for (const [i, s] of seeds.entries()) { const got = await page.evaluate(async ([a, b]) => (await import('/tests/gates/runs.mjs')).engine(a, 3, b), [s, i]); n++;
    const why = runs.compare([out[s], { hashes: got }]); console.log(`  ${kind} seed ${s}: ${why ? 'DIFFERS' : 'same'}`); if (why) bad.push(`${kind}, seed ${s}: ${why}`); } });
  for (const b of bad) console.log(`  ${b}`);
  verdict('determinism-engine', bad.length ? 'FAIL' : 'pass', `the engine alone, ${n} runs${o.browsers ? ', Node against the browsers' : ''}, ${bad.length} faults. Not the gate itself`, { detail: { hashes: out, bad } });
}
async function inBrowsers() {
  if (!needs('determinism-browsers', TERM)) return;
  const codes = Array.from({ length: 5 }, (_, i) => o.first + i * 211), here = {}, bad = []; let n = 0;
  for (const c of codes) here[c] = await runs.term(c, o.player); const h = runs.hollow(here); if (h) bad.push(h);
  await everywhere(async (page, kind) => { for (const c of codes) { const got = await page.evaluate(async ([a, b]) => (await import('/tests/gates/runs.mjs')).term(a, b), [c, o.player]); n++;
    const why = runs.compare([here[c], got]); console.log(`  ${kind} ${c}: ${why ? 'DIFFERS' : 'same'}`); if (why) bad.push(`${kind}, town ${c}: ${why}`); } });
  save('determinism-browsers-hashes', here); for (const b of bad) console.log(`  ${b}`);
  verdict('determinism-browsers', bad.length ? 'FAIL' : o.only ? 'PARTIAL' : 'pass', `${n} terms in ${o.only || 'Chrome, WebKit and Firefox'} against Node, ${bad.length} differ`, { detail: { bad } });
}
/** A bare page on the repo's own server in each browser, one after the other. */
async function everywhere(fn) {
  const { launch, server } = await import('./journey.mjs'), srv = await server();
  try { for (const kind of o.only ? [o.only] : ['chrome', 'webkit', 'firefox']) { const b = await launch(kind); try {
    const page = await b.newPage(); await page.route('**/bare.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>bare</title>' })); await page.goto(`${srv.url}/bare.html`); await fn(page, kind);
  } finally { await b.close(); } } } finally { await srv.close(); }
}
