// Real weeks for the tale's tests and for reading: a whole term with the real clerk, engine, recorder and stops.
// play({ code, laws }) -> { term, log, weeks: [{ result, sunday, sheet }] }. A law that is null, or that the clerk cannot read, leaves the book alone.
// trials: live each week again without its laws, as the game does for PAID FOR BY. That takes three times as long.
import { createTerm } from '../../game/sim/term.js';
import { createClerk } from '../../game/clerk/clerk.js';
import { runs } from '../../game/sim/features.js';
import { translate, factsOf } from '../../game/sim/translate.js';
import { sunday } from '../../game/story/stops.js';

// A law may also be { text, rules }, for a reading that the test must be sure of.
export function play({ code = 1234, laws, trials = false }) {
  const term = createTerm({ code, trials }), weeks = []; term.start();
  const clerk = createClerk({ runs, translate, facts: () => factsOf(term.town) });
  for (const typed of laws) {
    if (term.over) break;
    const read = !typed ? null : typed.rules ? clerk.fromRules(typed.rules, [], typed.text, 'typed', term.ctx()) : clerk.read(typed, term.ctx());
    const sheet = read?.sheet ?? null, result = term.seal(sheet);
    weeks.push({ result, sheet, status: read?.status ?? 'left alone', sunday: sunday(result, weeks.map((w) => w.result)) }); }
  return { term, log: term.log, weeks };
}
