// Shapes that people who had never met the clerk typed, and that his grammar had no place for: who has little or much, the rich and the
// poor, days a week, shops that never close, a minimum, a change to the reward that stands. For plain.js, written as in plain-laws.js.
// soft: he asks before it is a law, because he had to put something in the player's place, and the note says what.
import { all, BEASTS, HELD, WARES } from './plain-verbs.js';
import { doneFor, give, LIMIT, shut, tax } from './plain-laws.js';
import { HOUSE, omit } from './plain-parts.js';

const PAYING = ['bounty', 'subsidise'], KEEPS = '(own|owns|has|have|keep|keeps)', MUST = '(must|shall|should|will|has to|have to|needs to|need to|ought to)', TOLL = `${MUST}?`;
const soft = (d, ...notes) => (d && !Array.isArray(d) ? { ...d, soft: true, notes: [...(d.notes ?? []), ...notes] } : null);
const noted = (d, ...notes) => (d ? { ...d, notes: [...(d.notes ?? []), ...notes] } : null);
const fix = (r, more) => ({ mode: 'fix', rules: [r], ...more }), clean = (f) => omit(f ?? {}, 'age', 'each', 'every', 'no', 'only');
const owns = (t) => (typeof t.obj === 'string' && all(t.obj, new Set([...HELD, ...WARES, 'boat', 'house', 'cart', 'shop'])) ? [{ k: 'owns', obj: t.obj }] : null);
const WEEKLY = 'You did not say how often. I have put every week.', RANK = 'I do not rank purses. I have put the rich, and the poor.';
/** So much for whoever keeps one of these. */
const keeper = (who, t, m, per) => { const c = owns(t); return c && m.p > 0 ? noted(fix({ do: 'subsidise', ...clean(who), if: c, amt: { m, per: per ?? 'week' } }), ...(per ? [] : [WEEKLY])) : null; };
const under = (who, m, per) => { const g = give(clean(who), m); return g && noted({ ...g, inner: per ? [{ per }] : [{ per: 'week' }] }, ...(per ? [] : [WEEKLY])); };
/** From one purse to another. */
const across = (from, to, m, per, ...notes) => (m.p > 0 && to?.who && !to.is ? noted(fix({ do: 'tax', act: 'live', ...clean(from), amt: { m, per: per ?? 'week' }, to: to.who }, { subject: true }), ...(per ? [] : [WEEKLY]), ...notes) : null);
const purse = (from, to, pct) => (pct > 0 && pct <= 100 ? soft(fix({ do: 'tax', act: 'own', obj: 'coin', ...clean(from), amt: { n: pct, unit: 'pct', per: 'week' }, ...(to?.who && { to: to.who }) }, { subject: true }), 'I take it every week, from what is in the purse on the day I call.') : null);
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** So many days of work in a week: he chooses which. */
const days = (who, n, least) => (n < 1 || n > 6 ? null : soft({ mode: least ? 'must' : 'ban', rules: [{ act: 'work', ...clean(who), when: { days: least ? WEEK.slice(0, n) : WEEK.slice(n) } }], whole: true, subject: true },
  least ? 'You did not say which days. I have taken the first ones of the week.' : 'You did not say which days they rest. I have taken the last ones of the week.'));
const amend = (it, more, note) => (typeof it.obj === 'string' ? soft({ change: { op: 'amend', find: { do: PAYING, obj: it.obj }, ...more } }, note) : null);
const HERE = 'I look at where it is handed in. I was not there when it was caught.', OWN = 'I pay whoever caught it. The old reward gives way.', ONCE = 'I do not remember faces. I can pay on one day of the week, and I have put Saturday.';
const POOREST = '(the)? poorest {n:n2}? (people|persons|households|families|person)?', RICHEST = '(the)? richest {n}? (people|persons|households|families|person)?', EVER = '(all day and night|allday|all day|day and night|night and day|at all times|all night|all hours|round the clock|around the clock|always|all the time)';
const least = (who, n, it, per) => (per && n > 0 && typeof it.obj === 'string' ? fix({ do: 'require', act: all(it.obj, new Set(['ale', 'gin', 'wine', 'drink', 'cordial'])) ? 'drink' : 'buy', obj: it.obj, ...clean(who), amt: { ...LIMIT(n), per } }, { subject: true }) : null);
export const ODD = [
  // ---- who has a cat, or nothing -------------------------------------------------------------------------------------------------
  [`(give|pay) {money} {per}? to (every|each|any|all|the)? (${HOUSE}|{folk}|anyone|everyone|people|those|whoever)? (that|who|which|with) ${KEEPS}? (a|an|any|at least one)? {thing}`, ({ money, per, folk: f, thing: t }, i, j, T) => keeper(T.slice(i, j).some((x) => /^(?:house|home|famil)/.test(x.w)) ? { who: ['household'] } : f, t, money, per)],
  [`(every|each|any|all|the)? (${HOUSE}|{folk}|anyone|everyone|people|those|whoever) (that|who|which|with) ${KEEPS}? (a|an|any|at least one)? {thing} (gets|get|receives|receive|earns|is paid|are paid) {money} {per}?`, ({ folk: f, thing: t, money, per }, i, j, T) => keeper(T.slice(i, j).some((x) => /^(?:house|home|famil)/.test(x.w)) ? { who: ['household'] } : f, t, money, per)],
  ['(give|pay) {money} {per}? to {those}', ({ money, per, those: w }) => under(w, money, per)], ['(give|pay) {those} {money} {per}?', ({ money, per, those: w }) => under(w, money, per)],
  ['{those} (gets|get|receives|receive|is given|are given|is paid|are paid|should get|must get|shall get) {money} {per}?', ({ money, per, those: w }) => under(w, money, per)],
  ['tax (any|all|the)? (income|incomes|earnings|wages|wage|pay|salaries|money) (over|above|of more than|more than|of over) {sum} {per}? (at|by)? {pct}', ({ sum: m, pct }) => rich(m, pct)],
  ['(a)? {pct} (tax|levy)? on (any|all|the)? (income|incomes|earnings|wages|wage|pay|salaries|money|anything) (over|above|of more than|more than|of over) {sum} {per}?', ({ sum: m, pct }) => rich(m, pct)],

  // ---- from the rich to the poor -----------------------------------------------------------------------------------------------------
  [`${RICHEST} ${TOLL} (pay|pays|give|gives) {money} {per}? (each)? to ${POOREST}`, ({ money, per }) => soft(across({ who: ['rich'] }, { who: ['poor'] }, money, per), RANK)],
  [`${RICHEST} ${TOLL} (pay|pays|give|gives) {money} {per}? (each)?`, ({ money, per }) => soft(noted(tax({ act: 'live' }, { m: money, per: per ?? 'week' }, { who: ['rich'] })), RANK)],
  [`(give|pay) ${POOREST} {money} {per}? (each)?`, ({ money, per }) => soft(under({ who: ['poor'] }, money, per), RANK)], [`(give|pay) {money} {per}? to ${POOREST}`, ({ money, per }) => soft(under({ who: ['poor'] }, money, per), RANK)],
  [`{folk} ${TOLL} (pay|pays|give|gives) {folk:to} {money} {per}?`, ({ folk: f, to, money, per }) => across(f, to, money, per)], [`{folk} ${TOLL} (pay|pays|give|gives) {money} {per}? to {folk:to}`, ({ folk: f, to, money, per }) => across(f, to, money, per)],
  [`{folk} ${TOLL} (give|gives|pay|pays|hand|share|donate|donates) (away)? {pct} (of)? (all)? (their|there|his|its|the) (money|wealth|cash|coins|coin|purse|fortune|savings) (to|with) ({folk:to}|(the)? town|me|us|everyone|charity)`, ({ folk: f, to, pct }) => purse(f, to, pct)],
  [`{folk} ${TOLL} (give|gives|hand|share|donate|donates) (away)? {pct} (of)? (all)? (their|there|his|its|the) (money|wealth|cash|coins|coin|purse|fortune|savings) (away|over)?`, ({ folk: f, pct }) => purse(f, null, pct)],
  [`(everyone|{folk}) ${TOLL} (give|gives|hand|bring) (me|us|the town) all (of)? (their|there|his|the) (money|coins|cash|coin|wealth)`, ({ folk: f }) => purse(f, null, 100)],
  [`(take|seize|confiscate) (all|{pct})? (of)? (the)? (money|wealth|cash|coins) (of|from) {folk} (and give it to {folk:to})?`, ({ folk: f, to, pct }) => purse(f, to, pct ?? 100)],

  // ---- days of work, hours of business --------------------------------------------------------------------------------------------
  [`(everyone|{subj}) ${MUST} (work|be at work) (for)? (at least|a minimum of)? {n} days (a|per|each|every|in the|out of) week`, ({ subj: s, n }) => (s?.no || s?.only ? null : days(s, n, true))],
  [`(nobody|{subj}) (may|must|can|shall|should|will)? (not)? (work|works) (for)? (more than|over) {n} days (a|per|each|every|in the) week`, ({ subj: s, n }) => (s && !s.no ? null : days(omit(s ?? {}, 'no'), n))],
  ['(a|the)? {n} (day|days) (work|working)? week (for (everyone|{folk}|all))?', ({ n, folk: f }) => days(f, n)], ['(the)? (work|working)? week (is|has|shall be|must be|should be) {n} days (long)?', ({ n }) => days({}, n)],
  [`{shops} never (closes|close|shuts|shut|closed)`, ({ shops }) => ({ ...shut(shops, 'must'), till: true })],
  [`{shops} (is|are|stay|stays|remain|remains|must be|should be|shall be|must stay|must remain|has to be|have to be|has to stay|have to stay)? (always open|open ${EVER})`, ({ shops }) => ({ ...shut(shops, 'must'), till: true })],
  [`(keep|leave) {shops} (always)? open ${EVER}?`, ({ shops }) => ({ ...shut(shops, 'must'), till: true })],

  // ---- at least so many, everybody's own goose ----------------------------------------------------------------------------------------
  ['(a)? (minimum|minimum of|at least) (of)? {n} {thing} {per} (each|for (everyone|{folk}|all)|per person)?', ({ n, thing: t, per, folk: f }) => least(f, n, t, per)],
  ['{n} {thing} {per} (minimum|at least|or more|is compulsory|is mandatory|compulsory|mandatory) (for (everyone|{folk}|all)|each)?', ({ n, thing: t, per, folk: f }) => least(f, n, t, per)],
  [`(everyone|every person|{folk}|(every|each) ${HOUSE}) (gets|get|receives|receive|is given|are given|should get|must get|shall get|should have|deserves) (a|an|one|their own|its own|some) (free)? {thing}`, ({ folk: f, thing: t }) => (all(t.obj, BEASTS) ? soft(fix({ do: 'subsidise', act: 'buy', obj: t.obj, ...clean(f), amt: { n: 100, unit: 'pct' } }), 'I have none to hand out. The town can pay the whole price of one.') : null)],
  ['(a)? free {thing} for (everyone|all|{folk}|every {folk}|every ' + HOUSE + ')', ({ folk: f, thing: t }) => (all(t.obj, BEASTS) ? soft(fix({ do: 'subsidise', act: 'buy', obj: t.obj, ...clean(f), amt: { n: 100, unit: 'pct' } }), 'I have none to hand out. The town can pay the whole price of one.') : null)],

  // ---- wages -------------------------------------------------------------------------------------------------------------------------
  [`(pay|give) {folk} (double|twice|triple) (pay|wages|the money|as much|the wages|their wages|what they get now)?`, ({ folk: f }, i, j, T) => wages(f, T.slice(i, j).some((x) => x.w === 'triple') ? 300 : 200)],
  [`(double|triple) (the)? (wages|pay|wage|earnings) (of|for) {folk}`, ({ folk: f }, i, j, T) => wages(f, T[i].w === 'triple' ? 300 : 200)], [`(double|triple) (the)? {folk} (wages|pay|wage)`, ({ folk: f }, i, j, T) => wages(f, T[i].w === 'triple' ? 300 : 200)],
  [`{folk} ${TOLL} (get|gets|earn|earns|be paid|are paid|is paid|receive) (double|twice|triple) (pay|wages|as much|the pay|the wages|the money)?`, ({ folk: f }, i, j, T) => wages(f, T.slice(i, j).some((x) => x.w === 'triple') ? 300 : 200)],

  // ---- the reward that stands ----------------------------------------------------------------------------------------------------------
  ['only pay (the)? (bounty|reward)? (for|on) {it} (that (are|is|were))? (caught|killed|found|taken|handed in|brought in|from)? (in|at|on|from) {where}', ({ it, where }) => amend(it, { set: { at: where } }, HERE)],
  ['(the)? (bounty|reward) (is|shall be|should be|must be)? only (paid|payable|given|good|pays)? (for|on) {it} (that (are|is|were))? (caught|killed|found|taken|handed in|brought in|from)? (in|at|on|from) {where}', ({ it, where }) => amend(it, { set: { at: where } }, HERE)],
  ['(only)? {it} (that (are|is|were))? (caught|killed|found|from) (in|at|on|from) {where} (only)? count', ({ it, where }) => amend(it, { set: { at: where } }, HERE)],
  ['(only pay|(the)? (bounty|reward) (is|shall be|should be|must be)? only (paid|payable|given|pays)?|only pay (the)? (bounty|reward)) (for|on)? {it} (that)? (you|they|people|he|the person) (have|has)? (caught|catch|killed|kill|catches|kills) (yourself|yourselves|themselves|himself|theirself|personally)?', ({ it }) => amend(it, { act: 'catch' }, OWN)],
  ['(you|people|anyone|everyone|{folk}) (may|can|must|should|shall) (only)? (claim|collect|get|have) (the)? {it}? (bounty|reward) (only)? (once|{n} time|{n} times)? {per}?', ({ it }) => (it ? amend(it, { set: { when: { days: ['sat'] } } }, ONCE) : null)],
  ['(one|a single|{n}) {it}? (bounty|reward|claim) (per|for each|for every|a) (person|head) {per}?', ({ it }) => (it ? amend(it, { set: { when: { days: ['sat'] } } }, ONCE) : null)],

  // ---- penned, stolen twice over, rubbish -----------------------------------------------------------------------------------------------
  [`(all|every|each)? {it} ${MUST}? (be|stay|is|are)? (kept|locked|locked up|shut|shut up|held|penned|penned up)? (in|inside) (a|the|their|its|an)? (pen|pens|cage|cages|coop|coops|yard|yards|kennel|kennels|sty|stable|stables|enclosure)`, ({ it }) => (all(it.obj, BEASTS) ? { mode: 'ban', rules: [{ act: 'release', obj: it.obj }] } : null)],
  [`(theft|stealing|thieves|anyone who steals|anyone caught stealing|a thief) ${TOLL} (is|are|be)? (punished|fined|punishable|pay|pays|pay back|pays back|repay|repays|give back)? (with|by)? (a)? (fine)? (of)? (double|twice|triple|{pct}) (of)? (what|the value|the price|the amount|it)? (of)? (what)? (was|is|they|he|the goods|were)? (stolen|stole|took|taken|steal)?`, ({ pct }, i, j, T) => (j - i < 3 ? null : { mode: 'ban', rules: [{ act: 'steal' }], pen: { kind: 'fine', n: pct ?? (T.slice(i, j).some((x) => x.w === 'triple') ? 300 : 200), unit: 'pct' } })],
  ['(pay|give) {money} (for|per) (each|every|a)? (bag|bags|sack|sacks|cart|load|piece|pile|bucket) of {it} (collected|picked up|cleared|handed in|brought in|removed|gathered|cleaned up)? ((from|off|in) {where})?', ({ money, it }) => (it.obj === 'rubbish' ? soft(doneFor({ act: 'clean', obj: 'street' }, money, {}), 'I do not count bags. I pay whoever cleans the street.') : null)],
  ['(false|fake|untrue|lying|wrong) (reports|report|accusations|reporting) (is|are|will be|shall be|must be)? (a crime|illegal|banned|forbidden|fined|punished|punishable)?', () => ({ mode: 'ban', rules: [{ act: 'custom', words: 'make a false report' }], custom: true, known: true })],
  ['(nobody|{subj}) (may|must|can|shall|should)? (not)? (make|file|give|hand in) (a|any)? (false|fake|untrue) (reports|report|accusations|accusation)', ({ subj: s }) => (s?.only ? null : { mode: 'ban', rules: [{ act: 'custom', words: 'make a false report' }], custom: true, known: true })],
  // ---- a second order that leans on the first -------------------------------------------------------------------------------------------
  ['(use|spend|give|share|pass|hand) (the|that|this|all)? (money|proceeds|rest|takings|tax|coins|income|it|fines) (raised|collected|from it)? (to|on|for|among|with|between) (pay|help|feed|support)? (for)? {folk}', ({ folk: f }) => ({ follows: () => (f.who || f.is ? soft(under(clean(f), { p: 12 }, 'week'), 'I cannot tie one purse to the other. I have put a shilling a week.') : null) })],
  ['(landlords|{folk}) (pay|pays|must pay|shall pay|will pay|should pay|cover the cost|cover|foot the bill) (for)? (it|that|this)?', ({ folk: f }, i, j, T) => ({ follows: () => soft(tax({ act: 'live' }, { m: { p: 12 }, per: 'week' }, f ? clean(f) : { who: ['landlord'] }), 'You did not say how much. I have put a shilling a week.') })],
  [`no house (may|must|can|shall|should) (be|go|stand|remain) without (a|an|any|some|its)? {thing}`, ({ thing: t }) => (all(t.obj, new Set([...HELD, 'water'])) ? fix({ do: 'require', act: 'own', obj: t.obj === 'water' ? 'bucket' : t.obj, amt: { ...LIMIT(1), each: 'household' } }) : null)],
];
function rich(m, pct) { return m.p % 12 || pct <= 0 || pct > 100 ? null : soft({ mode: 'fix', rules: [{ do: 'tax', act: 'earn', if: [{ k: 'wealth', op: 'gt', n: m.p / 12 }], amt: { n: pct, unit: 'pct' } }] }, 'I look at what is in the purse, not at what came in this week.'); }
function wages(f, n) { return f.who?.length === 1 && !f.is ? { mode: 'fix', rules: [{ do: 'floor', act: 'earn', who: f.who, amt: { n, unit: 'pct', of: 'now' } }], subject: true } : null; }
