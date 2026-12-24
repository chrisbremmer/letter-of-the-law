// Shapes that people who had never met the clerk typed, and that his grammar had no place for: who has little or much, the rich and the
// poor, days a week, shops that never close, a minimum, a change to the reward that stands. For plain.js, written as in plain-laws.js.
// soft: he asks before it is a law, because he had to put something in the player's place, and the note says what.
import { all, BEASTS, HELD, WARES } from './plain-verbs.js';
import { doneFor, give, LIMIT, price, shut, tax } from './plain-laws.js';
import { HOUSE, omit } from './plain-parts.js';

const PAYING = ['bounty', 'subsidise'], KEEPS = '(own|owns|has|have|keep|keeps)', MUST = '(must|shall|should|will|has to|have to|needs to|need to|ought to)', TOLL = `${MUST}?`;
const soft = (d, ...notes) => (d && !Array.isArray(d) ? { ...d, soft: true, notes: [...(d.notes ?? []), ...notes] } : null);
const noted = (d, ...notes) => (d ? { ...d, notes: [...(d.notes ?? []), ...notes] } : null);
const fix = (r, more) => ({ mode: 'fix', rules: [r], ...more }), clean = (f) => omit(f ?? {}, 'age', 'each', 'every', 'no', 'only');
const owns = (t) => (typeof t.obj === 'string' && all(t.obj, new Set([...HELD, ...WARES, 'boat', 'house', 'cart', 'shop'])) ? [{ k: 'owns', obj: t.obj }] : null);
const GOODS = WARES, OWNED = new Set([...HELD, ...WARES, ...BEASTS, 'boat', 'house', 'cart', 'shop']);
const WEEKLY = 'You did not say how often. I have put every week.', RANK = 'I do not rank purses. I have put the rich, and the poor.';
/** So much for whoever keeps one of these. */
const keeper = (who, t, m, per) => { const c = owns(t); return c && m.p > 0 ? noted({ ...fix({ do: 'subsidise', ...clean(who), if: c, amt: { m, per: per ?? 'week' } }), spare: true }, ...(per ? [] : [WEEKLY])) : null; };
const under = (who, m, per) => { const g = give(clean(who), m); return g && noted({ ...g, inner: per ? [{ per }] : [{ per: 'week' }] }, ...(per ? [] : [WEEKLY])); };
/** Said outright: a note, and no question. */
const plainly = (c) => { if (!c) return c; const { soft: s, guess, ...x } = c; return x; };
/** From one purse to another. */
const across = (from, to, m, per, ...notes) => (m.p > 0 && to?.who && !to.is ? noted(fix({ do: 'tax', act: 'live', ...clean(from), amt: { m, per: per ?? 'week' }, to: to.who }, { subject: true }), ...(per ? [] : [WEEKLY]), ...notes) : null);
const purse = (from, to, pct) => (pct > 0 && pct <= 100 ? soft(fix({ do: 'tax', act: 'own', obj: 'coin', ...clean(from), amt: { n: pct, unit: 'pct', per: 'week' }, ...(to?.who && { to: to.who }) }, { subject: true }), 'I take it from what is in the purse on the day I call.') : null);
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** So many days of work in a week: he chooses which. */
const days = (who, n, least) => (n < 1 || n > 6 ? null : soft({ mode: least ? 'must' : 'ban', rules: [{ act: 'work', ...clean(who), when: { days: least ? WEEK.slice(0, n) : WEEK.slice(n) } }], whole: true, subject: true },
  least ? 'You did not say which days. I have taken the first ones of the week.' : 'You did not say which days they rest. I have taken the last ones of the week.'));
const amend = (it, more, note) => (typeof it.obj === 'string' ? soft({ change: { op: 'amend', find: { do: PAYING, obj: it.obj }, ...more } }, note) : null);
const HERE = 'I look at where it is handed in. I was not there when it was caught.', OWN = 'I pay whoever caught it. The old reward gives way.', ONCE = 'I do not remember faces. I can pay on one day of the week, and I have put Saturday.';
const POOREST = '(the)? poorest {n:n2}? (people|persons|households|families|person)?', RICHEST = '(the)? richest {n}? (people|persons|households|families|person)?', EVER = '(all day and night|allday|all day|day and night|night and day|at all times|all night|all hours|round the clock|around the clock|always|all the time)';
const least = (who, n, it, per) => (per && n > 0 && typeof it.obj === 'string' ? fix({ do: 'require', act: all(it.obj, new Set(['ale', 'gin', 'wine', 'drink', 'cordial'])) ? 'drink' : 'buy', obj: it.obj, ...clean(who), amt: { ...LIMIT(n), per } }, { subject: true }) : null);
export const ODD = [
  ['(nobody|{folk}) (may|must|can|shall|should) (not)? sell {thing} under (a|the)? (false|wrong|another) (name|names)', ({ folk: f, thing: t }, i, j, T) => (T[i].w !== 'nobody' && !T.slice(i, j).some((x) => x.w === 'not') ? null : { mode: 'ban', rules: [{ act: 'mislabel', obj: t.obj, ...clean(f) }] })],
  [`(all)? (the)? (market (sellers|traders)|(sellers|traders|people selling|stalls|stallholders|everyone selling) (in|at) the market) ${TOLL} (pay|pays) ({money}|{pct}) (tax)? (for|of|on)? (everything|anything|all|each thing|what|whatever)? (that)? (they)? (sell)?`, ({ money, pct }) => (money || pct ? fix({ do: 'tax', act: 'sell', obj: 'goods', at: ['market'], amt: money ? { m: money } : { n: pct, unit: 'pct' } }, { subject: true }) : null)],
  // "bakers must give leftover bread to the hungry": what is left over he cannot see
  [`({folk}|everyone|people)? ${MUST}? (give|gives|share|shares) (their|the|any|all)? (leftover|leftovers|spare|extra|unsold|old)? {thing} (to|with) (the|people who are)? hungry (people)?`, ({ folk: f, thing: t }, i, j, T) => {
    if (!all(t.obj, GOODS)) return null; const spare = T.slice(i, j).find((x) => /^(?:leftovers?|spare|extra|unsold|old)$/.test(x.w))?.w;
    return noted(fix({ do: 'require', act: 'give', obj: t.obj, ...clean(f), to: ['hungry'] }, { subject: true }), ...(spare ? [`I cannot tell what is ${spare}. It may be any of it.`] : [])); }],
  // "anyone who owns a rat must also own a cat"
  [`(anyone|everyone|people|those|whoever|every house|every household) (who|that|with)? (owns|own|has|have|keeps|keep)? {it:a} ${MUST} (also)? (own|have|keep) (also)? {it:b} (as well|too)?`, ({ a, b }) => (all(a.obj, OWNED) && all(b.obj, OWNED) && a.obj !== b.obj && !Array.isArray(a.obj) ?
    fix({ do: 'require', act: 'own', obj: b.obj, if: [{ k: 'owns', obj: a.obj }] }, { subject: true }) : null)],
  // "all bread belongs to the crown"
  ['(all)? (of)? {thing} (belongs to|belong to|is the property of|are the property of) (me|us|the town|the crown|the king|the queen|the magistrate|the mayor|the state)', ({ thing: t }) => (all(t.obj, OWNED) || all(t.obj, GOODS) ?
    noted({ mode: 'ban', rules: [{ act: 'own', obj: t.obj }], pen: { kind: 'seize' } }, 'Whoever keeps any has it taken. It comes to the town.') : null)],
  ['(subsidise|support) {thing} (by|with|at)? {money} (a|per|each|for each|for every)? {thing:u}?', ({ thing: t, money }) => (all(t.obj, GOODS) ? noted(fix({ do: 'bounty', act: 'sell', obj: t.obj, amt: { m: money } }), 'I pay the seller, for each one sold.') : null)],
  [`(everyone|people|nobody|you|{folk}) (may|can|must|should|shall)? (only)? work (for)? (at most|no more than|only|up to|a maximum of|more than) {n} days (a|per|each|every) week`, ({ folk: f, n }, i, j, T) => { const l = T.slice(i, j).map((t) => t.w), no = l[0] === 'nobody' || l.includes('not');
    return n > 0 && n < 7 && l.includes('than') && !l.includes('no') && !no ? null : fix({ do: 'cap', act: 'work', ...clean(f), amt: { n, unit: 'time', per: 'week' } }); }],
  // he cannot see what comes in, only what is in the purse
  [`(anyone|everyone|people|those|whoever) (who|that)? (earn|earns|make|makes) (more than|over) {money} {per}? ${TOLL} (give|gives|pay|pays|share|shares|donate|donates) (away)? {pct} (of (it|that|this|(the|their)? (money|wages|pay)))? (to {folk})?`,
    ({ money, pct, folk: f }) => (money.p % 12 || (f && !f.who) ? null : { ...soft(fix({ do: 'tax', act: 'earn', if: [{ k: 'wealth', op: 'gt', n: money.p / 12 }], amt: { n: pct, unit: 'pct' }, ...(f && { to: f.who }) }), 'I take it from each wage. Who earns so much I judge by the purse, and not by the week.') })],
  // "anyone richer than 200 coins gives half away", "everyone with over a hundred shillings must give the poor a tenth of it"
  ...[['{those}', ({ those: w }) => w], ['the rich', () => ({ who: ['rich'] })], ['(everyone|people)', () => ({})]].flatMap(([p, who]) => { const pay = `${p} ${TOLL} (give|gives|pay|pays|share|shares|donate|donates|hand|hands|lose|loses)`, OF = '(of)? (it|that|this|(the|their|his)? (money|coin|coins|wealth|fortune|purse|shillings)|what (they|he) (have|has|own|owns))?';
    const take = (c, to) => (who(c) ? { ...purse(who(c), to ?? { who: ['poor'] }, c.pct ?? 50), soft: false } : null);
    return [[`${pay} (away)? {pct} ${OF} (away)? to {folk}`, (c) => (c.folk.who ? take(c, c.folk) : null)], [`${pay} {folk} {pct} ${OF}`, (c) => (c.folk.who ? take(c, c.folk) : null)],
      [`${pay} (away)? {pct} ${OF} (away)?`, (c, i, j, T) => (T.slice(i, j).some((t) => t.w === 'away') ? noted(take(c), 'You did not say to whom. I have put the poor.') : null)]]; }),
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
  [`(everyone|{folk}) ${TOLL} (give|gives|hand|bring) (me|us|the town) all (of)? (their|there|his|the) (money|coins|cash|coin|wealth)`, ({ folk: f }) => plainly(purse(f, null, 100))],
  ['(all)? (of)? (the|their|everyones|your|peoples)? (money|coins|cash|wealth) (goes|go|belongs|must go|shall go|is given|must be given) to (me|us|the town|the magistrate)', () => plainly(purse({}, null, 100))],
  [`no house (may|must|can|shall|should) (hold|be let to|contain|have|house|be home to) (more than|over) {n} (people|persons|tenants|person)`, ({ n }) => fix({ do: 'cap', act: 'live', amt: { ...LIMIT(n, 'person'), each: 'household' } })],
  [`(take|seize|confiscate) (all|{pct})? (of)? (the)? (money|wealth|cash|coins) (of|from) {folk} (and give it to {folk:to})?`, ({ folk: f, to, pct }) => purse(f, to, pct ?? 100)],

  // ---- days of work, hours of business --------------------------------------------------------------------------------------------
  [`(everyone|{subj}) ${MUST} (work|be at work) (for)? (at least|a minimum of)? {n} days (a|per|each|every|in the|out of) week`, ({ subj: s, n }) => (s?.no || s?.only ? null : days(s, n, true))],
  [`(nobody|{subj}) (may|must|can|shall|should|will)? (not)? (work|works) (for)? (more than|over) {n} days (a|per|each|every|in the) week`, ({ subj: s, n }) => (s && !s.no ? null : days(omit(s ?? {}, 'no'), n))],
  ['(a|the)? {n} (day|days) (work|working)? week (for (everyone|{folk}|all))?', ({ n, folk: f }) => days(f, n)], ['(the)? (work|working)? week (is|has|shall be|must be|should be) {n} days (long)?', ({ n }) => days({}, n)],
  [`{shops} never (closes|close|shuts|shut|closed)`, ({ shops }) => ({ ...shut(shops, 'must'), till: true, spare: true })],
  [`{shops} (is|are|stay|stays|remain|remains|must be|should be|shall be|must stay|must remain|has to be|have to be|has to stay|have to stay)? (always open|open ${EVER})`, ({ shops }) => ({ ...shut(shops, 'must'), till: true, spare: true })],
  [`(keep|leave) {shops} (always)? open ${EVER}?`, ({ shops }) => ({ ...shut(shops, 'must'), till: true })],

  // ---- at least so many, everybody's own goose ----------------------------------------------------------------------------------------
  ['(a)? (minimum|minimum of|at least) (of)? {n} {thing} {per} (each|for (everyone|{folk}|all)|per person)?', ({ n, thing: t, per, folk: f }) => least(f, n, t, per)],
  ['{n} {thing} {per} (minimum|at least|or more|is compulsory|is mandatory|compulsory|mandatory) (for (everyone|{folk}|all)|each)?', ({ n, thing: t, per, folk: f }) => least(f, n, t, per)],

  // ---- wages -------------------------------------------------------------------------------------------------------------------------
  [`(pay|give) {folk} (double|twice|triple) (pay|wages|the money|as much|the wages|their wages|what they get now)?`, ({ folk: f }, i, j, T) => wages(f, T.slice(i, j).some((x) => x.w === 'triple') ? 300 : 200)],
  [`(double|triple) (the)? (wages|pay|wage|earnings) (of|for) {folk}`, ({ folk: f }, i, j, T) => wages(f, T[i].w === 'triple' ? 300 : 200)], [`(double|triple) (the)? {folk} (wages|pay|wage)`, ({ folk: f }, i, j, T) => wages(f, T[i].w === 'triple' ? 300 : 200)],
  [`{folk} ${TOLL} (get|gets|earn|earns|be paid|are paid|is paid|receive) (double|twice|triple) (pay|wages|as much|the pay|the wages|the money)?`, ({ folk: f }, i, j, T) => wages(f, T.slice(i, j).some((x) => x.w === 'triple') ? 300 : 200)],

  // ---- the reward that stands ----------------------------------------------------------------------------------------------------------
  ['only pay (the)? (bounty|reward)? (for|on) {it} (that (are|is|were))? (caught|killed|found|taken|handed in|brought in|from)? (in|at|on|from) {where}', ({ it, where }) => amend(it, { set: { at: where } }, HERE)],
  ['(the)? (bounty|reward) (is|shall be|should be|must be)? only (paid|payable|given|good|pays)? (for|on) {it} (that (are|is|were))? (caught|killed|found|taken|handed in|brought in|from)? (in|at|on|from) {where}', ({ it, where }) => amend(it, { set: { at: where } }, HERE)],
  ['(only)? {it} (that (are|is|were))? (caught|killed|found|from) (in|at|on|from) {where} (only)? count', ({ it, where }) => amend(it, { set: { at: where } }, HERE)],
  ['(only pay|(the)? (bounty|reward) (is|shall be|should be|must be)? only (paid|payable|given|pays)?|only pay (the)? (bounty|reward)) (for|on)? {it} (that)? (you|they|people|he|the person) (have|has)? (caught|catch|killed|kill|catches|kills) (yourself|yourselves|themselves|himself|theirself|personally|your self|them selves)?', ({ it }) => amend(it, { act: 'catch' }, OWN)],
  ['(you|people|anyone|everyone|{folk}) (may|can|must|should|shall) (only)? (claim|collect|get|have) (the)? {it}? (bounty|reward) (only)? (once|{n} time|{n} times)? {per}?', ({ it }) => (it ? amend(it, { set: { when: { days: ['sat'] } } }, ONCE) : null)],
  ['(one|a single|{n}) {it}? (bounty|reward|claim) (per|for each|for every|a) (person|head) {per}?', ({ it }) => (it ? amend(it, { set: { when: { days: ['sat'] } } }, ONCE) : null)],

  // ---- penned, stolen twice over, rubbish -----------------------------------------------------------------------------------------------
  [`(all|every|each)? {it} ${MUST}? (be|stay|is|are)? (kept|locked|locked up|shut|shut up|held|penned|penned up)? (in|inside) (a|the|their|its|an)? (pen|pens|cage|cages|coop|coops|yard|yards|kennel|kennels|sty|stable|stables|enclosure) (at night|overnight|after dark|day and night)?`, ({ it }) => (all(it.obj, BEASTS) ? { mode: 'ban', rules: [{ act: 'release', obj: it.obj }] } : null)],
  [`(theft|stealing|thieves|anyone who steals|anyone caught stealing|a thief) ${TOLL} (is|are|be)? (punished|fined|punishable|pay|pays|pay back|pays back|repay|repays|give back)? (with|by)? (a)? (fine)? (of)? (double|twice|triple|{pct}) (of)? (what|the value|the price|the amount|it)? (of)? (what)? (was|is|they|he|the goods|were)? (stolen|stole|took|taken|steal)?`, ({ pct }, i, j, T) => (j - i < 3 ? null : { mode: 'ban', rules: [{ act: 'steal' }], pen: { kind: 'fine', n: pct ?? (T.slice(i, j).some((x) => x.w === 'triple') ? 300 : 200), unit: 'pct' } })],
  ['(pay|give) {money} (for|per) (each|every|a)? (bag|bags|sack|sacks|cart|load|piece|pile|bucket) of {it} (collected|picked up|cleared|handed in|brought in|removed|gathered|cleaned up)? ((from|off|in) {where})?', ({ money, it }) => (it.obj === 'rubbish' ? soft(doneFor({ act: 'clean', obj: 'street' }, money, {}), 'I do not count bags. I pay whoever cleans the street.') : null)],
  ['(false|fake|untrue|lying|wrong) (reports|report|accusations|reporting) (is|are|will be|shall be|must be)? (a crime|illegal|banned|forbidden|fined|punished|punishable)?', () => ({ mode: 'ban', rules: [{ act: 'custom', words: 'make a false report' }], custom: true, known: true })],
  ['(nobody|{subj}) (may|must|can|shall|should)? (not)? (make|file|give|hand in) (a|any)? (false|fake|untrue) (reports|report|accusations|accusation)', ({ subj: s }) => (s?.only ? null : { mode: 'ban', rules: [{ act: 'custom', words: 'make a false report' }], custom: true, known: true })],
  // ---- each one above so many, breeders, a price put at a figure ----------------------------------------------------------------------------
  [`(everyone|anyone|people|those|{folk}) (who|that|with|having) ${KEEPS}? (more than|over|at least) {n} {thing} ${TOLL} (pay|pays|owe|owes) (the town)? {money} (tax)? {per}? (for|per|on)? (each|every|any|the)? (extra|additional|other|further|surplus|one)? {thing:t2}? (above|over|beyond)? ({n:n2}|that|this)? {per:p2}?`, ({ folk: f, n, thing: t, money, per, p2 }) => many(f, n, t, money, per ?? p2)],
  ['tax (anyone|everyone|people|{folk})? (who|that|with|having)? ' + KEEPS + '? (more than|over) {n} {thing} {money} {per}?', ({ folk: f, n, thing: t, money, per }) => many(f, n, t, money, per)],
  ['(double|triple|raise|increase) (the)? tax (on|for) {folk} ((who|that|with) ' + KEEPS + '? (more than|over) {n} {thing})?', ({ folk: f, n, thing: t }) => (t ? soft(many(f, n, t, { p: 24 }, 'week'), 'There is no tax to raise. I have put two shillings a week.') : soft(tax({ act: 'live' }, { m: { p: 24 }, per: 'week' }, clean(f)), 'There is no tax to raise. I have put two shillings a week.'))],
  [`fine (any|all|the)? {thing} (breeders|breeder|sellers|seller|hoarders|hoarder|smugglers|smuggler|thieves|thief|killers|owners|owner|keepers|keeper) {money}`, ({ thing: t, money }, i, j, T) => trade(t, T.slice(i, j), money)],
  [`(any|all|the|a)? {thing} (breeders|breeder|sellers|seller|hoarders|hoarder|smugglers|smuggler|thieves|thief|killers|owners|owner|keepers|keeper) ${TOLL} (pay|pays|are fined|is fined|be fined|get fined|owe) (a fine of)? {money}`, ({ thing: t, money }, i, j, T) => trade(t, T.slice(i, j), money)],
  [`(lower|cut|reduce|drop|bring|set|fix|cap|keep|hold|limit|raise|increase|put|make) (down|up)? {priced} (down|up)? (to|at) {money} {per}?`, ({ priced: x, money, per }, i, j, T) => { const up = /^(?:raise|increase)$/.test(T[i].w), d = price(x, x.wage || up ? 'least' : 'most', money); return d && (per ? { ...d, inner: [{ per }] } : d); }],
  [`(everyone|{folk}) ${TOLL} (pay|pays) (a)? {money} {per}? (a)? (tax|in tax|as tax|as a tax|in taxes|of tax)`, ({ folk: f, money, per }) => noted(tax({ act: 'live' }, { m: money, per: per ?? 'week' }, clean(f)), ...(per ? [] : [WEEKLY]))],
  ['tax (the|all|every|each|any)? (tavern|pub|inn|taverns|pubs|inns) (by|at)? ({pct}|{money} {per}?)', ({ pct, money, per }) => (pct ? tax({ act: 'earn' }, { n: pct, unit: 'pct' }, { who: ['tavernkeeper'] }) : tax({ act: 'live' }, { m: money, per: per ?? 'week' }, { who: ['tavernkeeper'] }))],
  // ---- those who have none ----
  [`(everyone|anyone|people|those|households|{folk}) (who|that|with|without)? (own|owns|have|has|keep|keeps|with|without)? (no|a|an|any)? {thing} ${TOLL} (pay|pays|owe|owes) (the town)? {money} {per}?`, ({ folk: f, thing: t, money, per }, i, j, T) => { const w = T.slice(i, j).map((x) => x.w); if (!w.includes('no') && !w.includes('without')) return null; return typeof t.obj === 'string' ? noted(tax({ act: 'live' }, { m: money, per: per ?? 'week' }, { ...clean(f), if: [{ k: 'owns', obj: t.obj, op: 'lt', n: 1 }] }), ...(per ? [] : [WEEKLY])) : null; }],
  // ---- a full purse, and a tax with no more said ----
  ['(nobody|no {folk}) (may|can|shall|should|must|is to|is allowed to) (hold|have|own|keep|possess|be worth) (more than|over|above) {money} (at once|at a time|at any time|in total|in cash|each)?', ({ folk: f, money: m }) => (m.p >= 12 && m.p % 12 === 0 ? { mode: 'fix', rules: [{ do: 'cap', act: 'own', obj: 'coin', ...clean(f), amt: { n: m.p / 12, unit: 'coin' } }], spare: true } : null)],
  ['(a|the|only|more)? (tax|taxes) (for|on) (the)? {folk} (only|alone)?', ({ folk: f }) => soft(tax({ act: 'live' }, { m: { p: 12 }, per: 'week' }, clean(f)), 'You gave no figure. I have put one shilling a week.')],
  // ---- a second order that leans on the first -------------------------------------------------------------------------------------------
  ['(use|spend|give|share|pass|hand) (the|that|this|all)? (money|proceeds|rest|takings|tax|coins|income|it|fines) (raised|collected|from it)? (to|on|for|among|with|between) (pay|help|feed|support)? (for)? {folk}', ({ folk: f }) => ({ follows: () => (f.who || f.is ? soft(under(clean(f), { p: 12 }, 'week'), 'I cannot tie one purse to the other. I have put a shilling a week.') : null) })],
  ['(use|spend|give) (the|that|this|all)? (money|proceeds|takings|tax|coins|income|it|fines) (to|on|for) (pay|hire|fund)? (for)? {thing} (catchers|catcher|killers|hunters|hunting|catching)', ({ thing: t }) => ({ follows: () => (all(t.obj, BEASTS) ? soft(doneFor({ act: 'catch', obj: t.obj }, { p: 12 }, {}), 'I pay whoever catches one. You did not say how much. I have put a shilling.') : null) })],
  ['(landlords|{folk}) (pay|pays|must pay|shall pay|will pay|should pay|cover the cost|cover|foot the bill) (for)? (it|that|this)?', ({ folk: f }, i, j, T) => ({ follows: () => soft(tax({ act: 'live' }, { m: { p: 12 }, per: 'week' }, f ? clean(f) : { who: ['landlord'] }), 'You did not say how much. I have put a shilling a week.') })],
  [`no house (may|must|can|shall|should) (be|go|stand|remain) without (a|an|any|some|its)? {thing}`, ({ thing: t }) => (all(t.obj, new Set([...HELD, 'water'])) ? fix({ do: 'require', act: 'own', obj: t.obj === 'water' ? 'bucket' : t.obj, amt: { ...LIMIT(1), each: 'household' } }) : null)],
];
const TRADE = { breed: 'breed', sell: 'sell', hoard: 'hoard', smuggl: 'smuggle', thie: 'steal', kill: 'kill', owner: 'own', keep: 'own' };
/** "Rat breeders": whoever breeds rats. */
function trade(t, words, m) { const w = words.map((x) => x.w).find((x) => /^(?:breed|sell|hoard|smuggl|thie|kill|owner|keep)/.test(x)), act = TRADE[Object.keys(TRADE).find((k) => w?.startsWith(k))]; return act ? { mode: 'ban', rules: [{ act, obj: t.obj }], pen: { kind: 'fine', m } } : null; }
function many(f, n, t, m, per) { return typeof t.obj === 'string' && m.p > 0 ? soft(fix({ do: 'tax', act: 'own', obj: t.obj, ...clean(f), if: [{ k: 'owns', obj: t.obj, op: 'gt', n }], amt: { m, per: per ?? 'week' } }), 'I count all of them, and not only the ones above your figure.') : null; }
function rich(m, pct) { return m.p % 12 || pct <= 0 || pct > 100 ? null : soft({ mode: 'fix', rules: [{ do: 'tax', act: 'earn', if: [{ k: 'wealth', op: 'gt', n: m.p / 12 }], amt: { n: pct, unit: 'pct' } }] }, 'I look at what is in the purse, not at what came in this week.'); }
function wages(f, n) { return f.who?.length === 1 && !f.is ? { mode: 'fix', rules: [{ do: 'floor', act: 'earn', who: f.who, amt: { n, unit: 'pct', of: 'now' } }], subject: true } : null; }
