// node tools/heavy.mjs node tests/gates/term.mjs --code 1234 --player thoughtful --print      One term, told in plain text.
// The quickest way to see whether a change made the town funnier. The real controller, clerk, simulation and stories; no picture.
// --player nothing | careless | thoughtful | "repeat:ban export grain" | 'script:[{"type":"ticket","i":0},{"type":"text","text":"No cake"}]'   --weeks n   --stubs: go ahead although parts are stubs
// Without --print it only checks that a term runs to its end, that every claim is true, and that nothing went wrong on the way.
import { needs, options, stubs, TELLING, TERM, verdict } from './lib.mjs';
import { playerOf, won } from '../players/index.mjs';
import { createGame, drive } from '../../game/shell/game.js';
import { createHostClient } from '../../game/shell/host-client.js';
import { createSaves } from '../../game/shell/save.js';
import { check } from '../../game/story/claims.js';
import { breadDays, purse, trust, nameOf } from '../../game/story/text.js';

const o = options({ code: 1234, player: 'thoughtful', print: false, weeks: 10, stubs: false });
const say = (t = '') => { if (o.print) console.log(t); }, three = (c) => `Purse ${purse(c.purse)}, Bread ${breadDays(c.bread)}, Trust ${trust(c.trust)}`;
const because = (c) => { for (const k of ['purse', 'bread', 'trust']) for (const x of c.causes?.[k] ?? []) say(`      ${k}: ${x.text}${Number.isFinite(x.amount) ? ` (${x.amount > 0 ? '+' : ''}${k === 'purse' ? `${(x.amount / 2).toFixed(1)}s` : x.amount.toFixed(1)})` : ''}`); };

/** Prints each screen as it goes by. The controller's state is all it reads. */
function tell(game) {
  let was = {}, reading = null;
  return game.on((s) => {
    if (s.reading && s.reading !== was.reading) reading = s.reading;
    if (s.screen === 'problem' && s.monday !== was.monday) {
      const m = s.monday; say(`\nWEEK ${m.week} of ${m.of}.  ${m.problem.title}${m.problem.isNew ? '' : ' (still going on)'}.  ${three(m.counters)}`); say(`  ${nameOf(m.problem.petitioner)}: "${m.problem.line}"`);
      say(`  In force: ${m.book.filter((l) => !l.end).map((l) => `${l.id} "${l.typed}"${l.asleep ? ' (set aside)' : ''}`).join('; ') || 'nothing'}`); say(`  Tickets: ${m.problem.tickets.map((t) => `"${t.text}"`).join('  ')}`); reading = null; }
    if (s.screen === 'sealing' && was.screen !== 'sealing') {
      if (!reading?.sheet || was.screen === 'writing') say('  LEFT ALONE.'); else { const r = reading; say(`  SEALED: "${r.sheet.typed}"${r.sheet.toWit ? `  to wit: ${r.sheet.toWit}` : ''}   [${r.status}, ${r.source}]`);
        for (const p of r.parts) say(`    ${[p.law, p.fine, p.informer, p.ends].filter(Boolean).join(' ')}`); for (const x of [...r.figures, ...r.guesses]) say(`    ${x}`); for (const x of r.left) say(`    Left out: ${x}`); if (r.say) say(`    Mr Tench: ${r.say}`); } }
    if (s.screen === 'playing' && was.screen === 'sealing') { for (const c of s.stops) { const k = c.card; say(`  * ${k.who.text}. ${k.did.text}${k.up ? ` Up: ${k.up.text}.` : ''}${k.paidBy ? ` Paid for by: ${k.paidBy.text}.` : ''}  ${c.legal ? 'PERFECTLY LEGAL' : 'AGAINST THE LAW'} [${c.kind}, ${c.law ?? 'no law'}${c.change ? ` ${c.change}` : ''}]`); }
      if (!s.stops.length) say('  (no stops this week)'); }
    if (s.screen === 'sunday' && was.screen !== 'sunday') { const t = s.sunday; say(`  SUNDAY.  ${three(s.result.after)}`); say(`    What you wrote: ${(typeof t.wrote === 'string' ? t.wrote : t.wrote?.text) || 'nothing'}`); say(`    What you got: ${t.got?.text ?? '(no line)'}`); say(`    Who did best: ${t.best?.text ?? '(no line)'}`); if (t.person) say(`    ${t.person.text}`); because(s.result.after); }
    if (s.screen === 'letters') for (const l of s.letters) if (s.letters !== was.letters) say(`  LETTER (${l.kind}): ${l.text}`);
    if (s.screen === 'ending' && was.screen !== 'ending') say(`\nTHE END: ${s.ending.how}.  ${three(s.ending.counters)}`);
    was = s;
  });
}
const missing = stubs([...TERM, ...TELLING]);
if (o.stubs || needs('term', TERM)) {
  if (missing.length && o.print) say(`Stubs in this run, so read it with care: ${missing.join(' ')}`);
  const host = createHostClient({ inline: true }), game = createGame({ host, saves: createSaves({ store: () => null, hot: () => null }) }); tell(game); let out = null, crash = null;
  try { game.do('loaded'); await game.begin({ code: o.code }); if (game.state.fault) throw new Error(`no town: ${game.state.fault.text}`); out = await drive(game, playerOf(o.player), { weeks: o.weeks, fast: true }); }
  catch (e) { crash = String(e?.stack ?? e).split('\n').slice(0, 4).join(' '); }
  const bad = [...game.stats.bad]; for (const c of game.claims) { const r = check(c, game.log); if (!r.ok) bad.push(`${c.line}: ${r.bad[0]}`); }
  for (const b of bad.slice(0, 12)) console.log(`  untrue: ${b}`); for (const f of game.stats.faults.slice(0, 12)) console.log(`  fault: ${f}`); if (crash) console.log(`  stopped: ${crash}`);
  const cut = out && !out.ending, clear = out && !bad.length && !game.stats.errors, n = out?.weeks.length ?? 0;
  const text = `town ${o.code}, ${o.player}: ${n} weeks, ${out?.ending ? `${out.ending.how} (${won(out.ending) ? 'won' : 'lost'})` : crash ? 'crashed' : 'stopped early, as asked'}, ${out?.stops.length ?? 0} cards, ${game.claims.length} claims, ${bad.length} untrue, ${game.stats.errors} faults`;
  verdict('term', missing.length ? 'NOT MEASURED' : !clear ? 'FAIL' : cut ? 'PARTIAL' : 'pass', text, { missing, keep: !missing.length, detail: { crash, bad, faults: game.stats.faults, term: out && { ...out, laws: out.laws.map((l) => l.typed), stops: out.stops.map((s) => `${s.card.who.text}. ${s.card.did.text}`) } } });
}
