// node tools/heavy.mjs node --import ./tests/shell/three-in-node.mjs tests/fixtures/make.mjs [--check]
// Bakes real.json.gz: the first week of town 1234 as the game itself makes it, from the real term, clerk, staging, gags and director.
// Run it again when the simulation, the clerk, the stops or the show changes. --check only says whether the file is out of date.
// The law is the third ticket, because its week has three stops; "Stop paying for rats." alone has two, in every town that shares the prologue.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createTerm } from '../../game/sim/term.js';
import { createLog } from '../../game/sim/records.js';
import { translate, factsOf } from '../../game/sim/translate.js';
import { runs } from '../../game/sim/features.js';
import { createClerk } from '../../game/clerk/clerk.js';
import { fromShort } from '../../game/clerk/rules.js';
import { createDirector } from '../../game/show/director.js';
import { createStaging } from '../../game/show/staging.js';
import { pack } from './pack.mjs';

export const CODE = 1234, TYPED = { law: 'No noise after eight at night.', wish: 'be nice to each other', change: 'make it one shilling', nothing: 'asdf qwer' };
/** Half a law. The reader on the page asks rather than leave words out, so this one comes as live Claude's reply, through clerk.take(). */
const MOST = { typed: 'No one may breed rats, or be rude to a cat', reply: { read: 'nearest', rules: fromShort('ban breed rat'), lost: ['or be rude to a cat'] } };
const file = new URL('real.json.gz', import.meta.url);

function bake() {
  const begun = () => { const term = createTerm({ code: CODE }); return { term, start: term.start() }; };
  const { term, start } = begun(), monday = term.monday(), about = Array.from({ length: 203 }, (_, who) => term.town.about(who));
  const clerk = createClerk({ runs, translate, facts: () => factsOf(term.town) }), readings = {};
  for (const status of ['law', 'most', 'wish', 'change', 'nothing']) {
    const text = TYPED[status] ?? MOST.typed, r = status === 'most' ? clerk.take(MOST.reply, text, term.ctx()) : clerk.read(text, term.ctx()); if (r.status !== status) throw new Error(`“${text}” is read as ${r.status}, not ${status}`);
    readings[status] = r; }
  const week = { ...term.seal(monday.problem.tickets[2].sheet) };                 // ms is always 0 here: only the worker keeps time
  // Which laws end well changes with the balance, so several short plans are tried. A plan is the ticket for each week, or null.
  const endings = { resigned: term.resign() }, end = (...plan) => { const { term: t } = begun(); let r;
    for (let i = 0; !t.over; i++) { const n = plan[i] ?? null; r = t.seal(n === null ? null : t.monday().problem.tickets[n]?.sheet ?? null); } endings[r.over.how] ??= r.over; };
  end(); for (const plan of [[2], [0], [0, 2], [2, 2], [2, 0], [0, 0], [2, null, 0], [1, 2]]) if (!endings.survived) end(...plan);
  for (const how of ['survived', 'bankrupt']) if (!endings[how]) throw new Error(`no plan ended as ${how}: ${Object.keys(endings)}`);
  return { code: CODE, start, monday, about, readings, week, endings, snapshot: picture(start, week) };
}
/** The snapshot of the moment the first card opens, as the stage is given it. */
function picture(start, week) {
  let seen = null, there = false; const log = createLog([...start.prologue, week.log]),
    d = createDirector({ stage: { shot() {}, apply(s) { seen = s; }, capture: async () => null }, staging: createStaging, log: () => log,
      code: () => CODE, problem: () => 'rats', onStop: () => { there = true; } });
  d.play(week, week.stops); for (let i = 0; i < 60 * 60 && !there; i++) d.frame(1 / 60);
  if (!there) throw new Error('no card within a minute'); return structuredClone(seen);
}
const text = JSON.stringify(pack(bake())), made = gzipSync(text, { level: 9 });
if (process.argv.includes('--check')) {
  const { gunzipSync } = await import('node:zlib'); let old = ''; try { old = gunzipSync(readFileSync(file), {}).toString(); } catch { /* none yet */ }
  console.log(old === text ? 'fixtures: up to date' : 'fixtures: OUT OF DATE'); process.exitCode = old === text ? 0 : 1;
} else { writeFileSync(file, made); console.log(`real.json.gz: ${Math.round(made.length / 1024)} KB, ${Math.round(text.length / 1024)} KB unpacked`); }
