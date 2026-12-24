// node tools/heavy.mjs node tests/gates/bots.mjs --player nothing|careless|thoughtful --codes 6000-6299       Win rates against QUALITY.md, table 1.
// ... --player repeat --screen 20     every ticket and every noun-shelf law, sealed every week in 20 towns; then the best ten in all the codes.
// 300 terms take far longer than a minute. Each call works for --cpu seconds, keeps what it has, and says PARTIAL. Call it again until it is done.
// A change to the simulation, the clerk, the data, the stories or the players throws the kept terms away.
import { budget, codesOf, fingerprint, ledger, needs, options, stubs, TELLING, TERM, verdict } from './lib.mjs';
import { playerOf, won } from '../players/index.mjs';

const o = options({ player: 'thoughtful', codes: '6000-6299', cpu: 60, screen: 20, weeks: 10, top: 10 });
// Ten-week terms. The five-week figure for `thoughtful` is only a guide: that gate is played by fresh agents.
const WANT = { nothing: [0, 5], careless: [15, 35], thoughtful: [50, 75] };
const SEEN = ['game/sim/', 'game/clerk/', 'game/data/', 'game/story/', 'tests/players/'], pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);

const inRange = ([lo, hi], x) => x >= lo && x <= hi;
async function play(playTerm, code, player) {
  try { const r = await playTerm({ code, player: playerOf(player), weeks: o.weeks, check: true });
    return { how: r.ending?.how ?? 'cut short', weeks: r.weeks.length, last: r.weeks.at(-1) ?? null, laws: r.laws.length, families: r.families, claims: r.claims.total, untrue: r.claims.bad.slice(0, 3), refusals: r.refusals, ms: r.ms };
  } catch (e) { return { how: 'crashed', error: String(e?.stack ?? e).split('\n').slice(0, 3).join(' ') }; }
}
const tally = (runs) => { const ends = {}; for (const r of runs) ends[r.how] = (ends[r.how] ?? 0) + 1; return ends; };

if (needs(`bots-${o.player}`, TERM)) {
  const { playTerm } = await import('../../game/shell/game.js'), soft = stubs(TELLING), codes = codesOf(o.codes), B = budget(o.cpu);
  if (o.player === 'repeat') await repeats(playTerm, codes, B, soft); else await one(playTerm, codes, B, soft);
}

async function one(playTerm, codes, B, soft) {
  const file = `bots-${o.player}`, L = ledger(`${file}-runs`, fingerprint(SEEN)); if (L.dropped) console.log(`  the game has changed: ${L.dropped} kept terms were thrown away`);
  for (const c of codes) { if (L.has(c)) continue; if (B.over()) break; L.put(c, await play(playTerm, c, o.player)); L.save(); }
  const runs = codes.filter((c) => L.has(c)).map((c) => L.runs[c]), wins = runs.filter((r) => won(r)).length, crashed = runs.filter((r) => r.error), untrue = runs.reduce((n, r) => n + (r.untrue?.length ?? 0), 0);
  const p = pct(wins, runs.length), towns = {}; for (const r of runs) for (const f of r.families ?? []) towns[f] = (towns[f] ?? 0) + 1;
  for (const r of crashed.slice(0, 5)) console.log(`  crashed: ${r.error}`); console.log(`  ends: ${JSON.stringify(tally(runs))}`);
  const usual = Object.entries(towns).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]); console.log(`  acts blamed on a law in 3 towns or more: ${usual.length}. ${usual.slice(0, 16).map(([f, n]) => `${f} ${n}`).join(', ')}`);
  const range = WANT[o.player], done = runs.length === codes.length, guide = codes[0] < 5000;
  const result = crashed.length ? 'FAIL' : !done || guide || !range ? 'PARTIAL' : inRange(range, p) ? 'pass' : 'FAIL';
  verdict(file, result, `${p}% won (${wins} of ${runs.length}${done ? '' : `, ${codes.length - runs.length} to go`})${range ? `, wanted ${range[0]} to ${range[1]}%` : ''}${guide ? ', five-week towns: a guide only' : ''}, ${crashed.length} crashed, ${untrue} untrue claims`,
    { missing: soft, detail: { ends: tally(runs), families: Object.fromEntries(usual), crashed: crashed.map((r) => r.error) } });
}

/** Which single law wins on its own? First all of them in a few towns, then the best in every town. */
async function repeats(playTerm, codes, B, soft) {
  const [{ PROBLEMS }, { NOUNS, shelf }, { fromShort, validateRule }, { runs: can }] = await Promise.all(['../../game/sim/problems.js', '../../game/clerk/shelf.js', '../../game/clerk/rules.js', '../../game/sim/features.js'].map((f) => import(f)));
  const all = new Set(PROBLEMS.flatMap((p) => p.tickets.map((t) => [].concat(t.short).join(' ; ')))); for (const n of NOUNS) for (const s of shelf(n)) all.add(s.short);
  const isChange = (s) => /^(repeal|suspend|amend|exempt) /.test(s), runnable = [...all].filter((s) => s.split(' ; ').filter((x) => !isChange(x)).every((x) => { try { return fromShort(x).every((r) => !validateRule(r).length && can(r).ok); } catch { return false; } }));
  const L = ledger('bots-repeat-runs', fingerprint(SEEN)), key = (s, c) => `${s} @${c}`, few = codes.slice(0, o.screen);
  const run = async (list, towns) => { for (const s of list) for (const c of towns) { if (L.has(key(s, c))) continue; if (B.over()) return false; L.put(key(s, c), await play(playTerm, c, `repeat:${s}`)); L.save(); } return true; };
  const rate = (s, towns) => { const r = towns.map((c) => L.runs[key(s, c)]).filter(Boolean); return { law: s, n: r.length, won: pct(r.filter(won).length, r.length), crashed: r.filter((x) => x.error).length }; };
  let done = await run(runnable, few); const screened = runnable.map((s) => rate(s, few)).sort((a, b) => b.won - a.won || (a.law < b.law ? -1 : 1)), best = screened.slice(0, o.top).map((x) => x.law);
  if (done) done = await run(best, codes); const last = done ? best.map((s) => rate(s, codes)).sort((a, b) => b.won - a.won) : [];
  for (const x of (done ? last : screened).slice(0, 10)) console.log(`  ${x.won}% of ${x.n}: ${x.law}`); const crashed = screened.reduce((n, x) => n + x.crashed, 0), top = last[0]?.won ?? null;
  verdict('bots-repeat', crashed ? 'FAIL' : !done ? 'PARTIAL' : top > 40 ? 'FAIL' : 'pass', done ? `the best single law won ${top}% of ${codes.length}, wanted at most 40%: ${last[0].law}` : `${Object.keys(L.runs).length} terms so far, ${runnable.length} laws to screen in ${few.length} towns, ${crashed} crashed`,
    { missing: soft, detail: { laws: runnable.length, cannotRun: all.size - runnable.length, screened, last } });
}
