// Lives the weeks that tests/tale/consequences.mjs reads, and keeps them in a folder, so that the words can be tried again without the town.
// node tools/heavy.mjs node tests/tale/live-weeks.mjs <folder> <part> <parts>     sixty laws on two towns; the second town lives a week more
import { createTerm } from '../../game/sim/term.js';
import { createClerk } from '../../game/clerk/clerk.js';
import { runs } from '../../game/sim/features.js';
import { translate, factsOf } from '../../game/sim/translate.js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { serialize } from 'node:v8';

const [dir, part = 0, parts = 1] = process.argv.slice(2), LAWS = JSON.parse(readFileSync(new URL('laws-60.json', import.meta.url), 'utf8'));
mkdirSync(dir, { recursive: true });
const jobs = LAWS.flatMap((law, i) => [[i, 1234, [law]], [i, 2210, [law, LAWS[(i + 17) % LAWS.length]]]]).filter((x, n) => n % parts === Number(part));
for (const [i, code, laws] of jobs) {
  const term = createTerm({ code, trials: false }), slices = term.start().prologue.slice(), weeks = [];
  const clerk = createClerk({ runs, translate, facts: () => factsOf(term.town) });
  for (const { text, rules } of laws) {
    if (term.over) break; const read = rules ? clerk.fromRules(rules, [], text, 'typed', term.ctx()) : clerk.read(text, term.ctx());
    if (!read.sheet) { console.log(`${code} cannot seal: ${text}`); break; }
    const { week, days, book, play, log } = term.seal({ ...read.sheet, typed: text }); weeks.push({ week, days, book, play, log, text, status: read.status }); }
  writeFileSync(`${dir}/${String(i).padStart(2, '0')}-${code}.bin`, serialize({ code, i, slices, weeks })); }
