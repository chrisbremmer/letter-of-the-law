// Lives the weeks that tests/tale/consequences.mjs reads, and keeps them in a folder, so that the words can be tried again without the town.
// node tools/heavy.mjs node tests/tale/live-weeks.mjs <folder> <part> <parts> [laws file]
// laws-60.json: each law on two towns, and the second town lives a week more. A file whose laws name a `town`, such as laws-40.json:
// one week each, as the game plays it, with the trial weeks behind PAID FOR BY. A friend the clerk cannot help takes his first offer.
import { createTerm } from '../../game/sim/term.js';
import { createClerk } from '../../game/clerk/clerk.js';
import { runs } from '../../game/sim/features.js';
import { translate, factsOf } from '../../game/sim/translate.js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { serialize } from 'node:v8';

const [dir, part = 0, parts = 1, file = 'laws-60.json'] = process.argv.slice(2),
  LAWS = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
mkdirSync(dir, { recursive: true });
const jobs = LAWS.flatMap((law, i) => (law.town ? [[i, law.town, [law, ...(law.then ?? [])], true]]
  : [[i, 1234, [law]], [i, 2210, [law, LAWS[(i + 17) % LAWS.length]]]])).filter((x, n) => n % parts === Number(part));
for (const [i, code, laws, trials = false] of jobs) {
  const term = createTerm({ code, trials }), slices = term.start().prologue.slice(), weeks = [];
  const clerk = createClerk({ runs, translate, facts: () => factsOf(term.town) });
  for (const { text, rules } of laws) {
    if (term.over) break; const read = rules ? clerk.fromRules(rules, [], text, 'typed', term.ctx()) : clerk.read(text, term.ctx());
    const taken = read.sheet ? null : read.offers[0] ?? null, sheet = read.sheet ?? taken?.sheet;
    if (!sheet || (taken && !trials)) { console.log(`${code} cannot seal: ${text}`); break; }
    const result = term.seal({ ...sheet, typed: sheet.typed || text }), { week, days, book, play, log } = result; let paid = [];
    if (trials) { while (term.due) for (const x = term.trying(); !x.next().done;); const late = term.late;
      if (late) paid = late.stops.flatMap((s) => [s.card.up, s.card.paidBy]).filter(Boolean);
      if (late) log.events.push(...late.events.filter((e) => !log.events.some((o) => o.id === e.id))); }
    weeks.push({ week, days, book, play, log, text, status: read.status, say: read.say, offer: taken?.text ?? null, paid,
      left: (taken ?? read).left, typed: sheet.typed, toWit: sheet.toWit, rules: sheet.rules }); }
  writeFileSync(`${dir}/${String(i).padStart(2, '0')}-${code}.bin`, serialize({ code, i, slices, weeks })); }
