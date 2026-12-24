// What may follow an everyday law, or go before it: fines and jail, "except", "without a licence", sums, "from now on", "please".
// plain.js matches these around the sentences of plain-laws.js. A pattern is written as at the head of that file.
import { AGES, HOUSE, omit, each, daily } from './plain-parts.js';
import { all, LEAST, MOST, OVER, UNDER } from './plain-verbs.js';

const pen = (kind, more) => (notes, sum) => ({ kind, ...(more && more(notes, sum)) }), fined = (m) => ({ pen: { kind: 'fine', m } }),
  jail = (n) => ({ pen: { kind: 'jail', ...(n && { n }) } });
const spell = (n, w) => (w ? Math.round(n * w) : n);
export const PEN = [
  ['{money} (fine)? (if|when) (you|they|anyone|anybody|people) (do|does|did|are caught|get caught|are|disobey|break it)', ({ money }) => fined(money)],
  ['(a)? (fine|penalty) (of|is|:|will be|shall be|=)? {sum}', ({ sum }) => fined(sum)],
    ['(a)? {money} fine', ({ money }) => fined(money)], ['the (fine|penalty|punishment) (is|will be|shall be) {sum}',
    ({ sum }) => fined(sum)],
  ['(pay|pays|be fined|is fined|are fined|get fined|gets fined|fined|owe|owes|forfeit|lose|loses|must pay|will pay|has to pay|' +
    'have to pay|shall pay|(will|shall|must|should) be fined|(will|shall) get fined) (a fine of|a penalty of|up to)? {sum} (fine|' +
    'to the town|each time|every time|per time)?',
    ({ sum }) => fined(sum)],
  ['(face|faces|get|gets|risk|risks|receive|receives) (a fine of {sum}|a {money} fine)', ({ sum, money }) => fined(sum ?? money)],
  ['(go|goes|be sent|is sent|are sent|will go|must go|will be sent|shall go|off|straight) to (jail|prison)', () => jail()],
    ['(go|goes|be sent|is sent|are sent|will go|must go|will be sent|shall go)? (to)? (jail|prison) for (a|{n}) {span}',
    ({ n, span }) => jail(spell(n ?? 1, span))],
  ['(be|is|are|get|gets|will be|shall be|must be) (jailed|locked up|imprisoned|arrested|put in (jail|prison)|thrown in (jail|prison))',
    () => jail()], ['(be|is|are|get|gets|will be|shall be|must be) (jailed|locked up|imprisoned) for (a|{n}) {span}',
    ({ n, span }) => jail(spell(n ?? 1, span))],
  ['(gets|get|spend|spends|face|faces)? (a|{n}) {span} in (jail|prison)', ({ n, span }) => jail(spell(n ?? 1, span))],
    ['(jail|prison)', () => jail()],
  ['(be|is|are|get|gets|will be|shall be|must be) banished', () => ({ pen: { kind: 'banish' } })],
    ['(go|goes|be put|is put|are put) in the stocks', () => ({ pen: { kind: 'shame' } })],
    ['(go|goes|be put|is put|are put|spend|spends|sit|sits|stand|stands)? (a|{n}) {span} in the (stocks|pillory)', ({ n, span }) => ({ pen: { kind: 'shame', n: Math.min(28, spell(n ?? 1, span)) } })],
    ['(go|goes|be put|is put|are put|spend|spends|sit|sits|stand|stands)? in the (stocks|pillory) for (a|{n}) {span}', ({ n, span }) => ({ pen: { kind: 'shame', n: Math.min(28, spell(n ?? 1, span)) } })],
  ['(lose|loses|will lose) (their|his|the) job', () => ({ pen: { kind: 'dismiss' } })],
  [', (you|they|he)? (lose|loses|forfeit|forfeits) (it|them|the lot|everything)', () => ({ pen: { kind: 'seize' } })],
  ['(,)? (loses|lose|forfeits|forfeit) (it|them|the lot|everything)', () => ({ pen: { kind: 'seize' } })],
];
const FREE = [['(a|the|any)? licence', () => ({ free: {} })],
  ['(a|the|any)? licence ,? (costing|which costs|that costs|for|at|of|price|cost)? {money}', ({ money }) => ({ free: money })],
  ['(a)? {money} licence', ({ money }) => ({ free: money })]];
const EXC = '(except|except for|apart from|other than|besides|aside from|excluding|save|save for|bar|barring|but not|not including|' +
  'with the exception of|unless)';
export const SCOPES = [
  ...AGES.map(([p, f]) => [`((they|he|you|she) (are|is)|(people|those|anyone|anybody|everyone) (who (are|is))?|who (are|is)|aged) ${p}`, f]),
  ['(for|by|to)? {folk}', ({ folk }) => omit(folk, 'age')], ['(they|he|you|it|she) (are|is) {folk}', ({ folk }) => omit(folk, 'age')],
    ['(they|he|you|it|she) (are|is) {state}', ({ state }) => ({ is: [state] })],
  ['(if)? (it is)? {when}', ({ when: w }) => (w.time?.point ? null :
    { ...(w.days && { when: { days: w.days } }), ...(w.season && { when: { season: w.season } }), ...(w.time && { time: w.time }) })],
  ['(in|at|on) {where}', ({ where }) => ({ at: where })], ['the {inns}', ({ inns }) => inns],
    ['{it}', ({ it }) => (it.one || it.obj === 'shop' || it.obj === 'house' ? null : { obj: it.obj })],
  ['(with|they have|you have|he has) {free}', ({ free }) => free],
];
export const FREES = FREE;
const PRICE = [
  [`(for|at)? ${OVER} {sum}`, ({ sum }) => ({ op: 'over', m: sum })],
    [`(for|at)? ${UNDER} {sum}`, ({ sum }) => ({ op: 'under', m: sum })],
    [`(for|at)? ${MOST} {sum}`, ({ sum }) => ({ op: 'most', m: sum })],
  [`(for|at)? ${LEAST} {sum}`, ({ sum }) => ({ op: 'least', m: sum })],
    ['(for|at) {sum} or less', ({ sum }) => ({ op: 'most', m: sum })],
    ['(for|at) {sum} or more', ({ sum }) => ({ op: 'least', m: sum })],
    ['(for|at) (exactly|only|just)? {sum}', ({ sum }) => ({ op: 'is', m: sum })],
];
export const PRICED = PRICE;
const EACH = '(each|apiece|a (piece|loaf|pint|glass|sack)|per (loaf|pint|glass|sack|item|piece|sale)|for each one)';
export const TAILS = [
  // "the rest goes to the treasury": what is above the figure is taken
  ['(,)? (and|with|but)? (the|any|all)? (rest|surplus|excess|remainder|extra|more|anything (more|over|above|over that|above that)) (goes|go|going|is paid|is given|belongs|shall go|must go|is taken|will go) (to|by) (the)? (town|treasury|chest|poor|me|us|clerk|public purse)', () => ({ pen: { kind: 'seize' } })],
  ['{when}', ({ when: w }) => w], ['only {when}', ({ when: w }) => ({ ...w, only: true })],
    ['{when} only', ({ when: w }) => ({ ...w, only: true })],
  ['(in|at|on|inside) {where}', ({ where }) => ({ at: where })],
    ['only (in|at|on|inside) {where}', ({ where }) => ({ at: where, only: true })],
    ['(in|at|on) {where} only', ({ where }) => ({ at: where, only: true })],
  ['(in|at|on) {where} (and|but)? (nowhere else|not anywhere else|not elsewhere)', ({ where }) => ({ at: where, only: true })],
  ['{when} (and|but)? (at no other time|at no other times|on no other day|no other day|never otherwise)', ({ when: w }) => ({ ...w, only: true })],
  ['by {folk}', ({ folk }) => ({ by: folk })], ['only by {folk}', ({ folk }) => ({ by: folk, only: true })],
    ['by {folk} only', ({ folk }) => ({ by: folk, only: true })],
  ['to {folk}', ({ folk: f }) => (f.if || f.age || (f.who && f.is) ? null : { to: f.who ?? f.is })],
    ['only to {folk}', ({ folk: f }) => (f.if || f.age || (f.who && f.is) ? null : { to: f.who ?? f.is, only: true })],
  [`${EXC} {scope}`, ({ scope }) => ({ unless: [scope] })], [`${EXC} {scope:a} (and|or) {scope:b}`,
    ({ a, b }) => (Boolean(a.at) !== Boolean(b.at) ? null : { unless: [a, b] })],
    ['but {it}', ({ it }) => ({ unless: [{ obj: it.obj }], other: true })], ['not {scope}', ({ scope }) => ({ unless: [scope] })],
  ['without {free}', ({ free }) => ({ unless: [free] })],
  ['{price}', ({ price }) => ({ price })], [`{price} ${EACH}`, ({ price }) => ({ price })],
  ['{per}', ({ per }) => (per === 'day' ? null : { per })], ['(a|per|each|or) day', () => ({ per: 'day' })],
    ['(at least|no less than)? {often}', ({ often }) => ({ often })],
    ['(more than|over) {often}', ({ often }) => ({ often, over: true })],
    ['(at most|no more than|only) {often}', ({ often }) => ({ often, most: true })],
  ['(every|each) day', daily], ['daily', daily], ['every single day', daily],
    ['(every|each) (night|evening|morning)', () => ({ nightly: true })],
  ['(each|per (person|head|resident)|a (head|person)|for each person)', () => ({ each: 'person' })],
    [`(per|a|for each|for every|in each|in any|in one) ${HOUSE}`, () => ({ each: 'household' })],
  ['(or|or else|or they|or you|with|on pain of|under penalty of|punishable by|punished by|and|and they|otherwise|otherwise they)? {pen}',
    ({ pen: p }) => p],
  ['for (a|one|1|{n}) (week|weeks)', ({ n }) => ({ weeks: n ?? 1 })],
    ['for (a|{n}) (month|months)', ({ n }) => ({ weeks: (n ?? 1) * 4 })], ['this week', () => ({ weeks: 1 })],
    ['for (a|{n}) (year)', () => ({ weeks: 52 })],
  ['(and)? (whoever|anyone who) (reports|tells on) (it|them|one) (gets|earns) {money}', ({ money }) => ({ reward: money })],
    ['(with)? (a)? reward of {money} for reporting it', ({ money }) => ({ reward: money })],
  ['(please|thanks|thank you|lol|ok|okay|anymore|again|ever|ever again|forever|for ever|at all|whatsoever|period|always|now|from now on|' +
    'either|too|also|as well|or else|at any time|at all times|by law|any longer|full stop|haha|simple as|that is it|that is all|' +
    'no exceptions|until further notice|without exception|immediately|starting (now|today)|from today|as of today|' +
    'under any circumstances|anywhere|in (the)? (town|city)|in port verbatim|on (the|this) island|in this town|of any kind|around here|' +
    'everywhere)',
    // "you must say please" says what must be said
    (c, i, j, T) => (/^(?:please|thanks|thank|always|never)$/.test(T[i].w) && /^(?:say|says|saying|said|word|words)$/.test(T[i - 1]?.w ?? '') ? null : { fill: true })],
  ['(not|and not|rather than|instead of) {hour}', () => ({ fill: true })], ['{scope} (excepted|excluded|aside|exempted)', ({ scope }) => ({ unless: [scope] })],
  ['(by|from|out of) the (town|treasury|chest|town chest|town purse|public purse|clerk|court|magistrate)', () => ({ fill: true })],
  ['(a|per|for a|for each|for every) (loaf|pint|glass|sack|bottle|cup|piece|slice|item|jug|bucket|bag|barrel)', (c, i, j, T) => (T[i - 1]?.w[0] === '#' ? { fill: true } : null)],
  ['(on sight|wherever (they are)? (found|seen)|when (seen|found)|in peace|at will|if they (like|wish|want)|as they (please|like)|if possible|without fail|or whenever|wherever (they|he|it) (are|is|may be)|whoever (they|he|it) (are|is|may be)|whoever (sells|buys|does|makes|keeps|catches) (it|them))', () => ({ fill: true })],
  ['(and)? (then)? (handed|turned|brought|delivered) (in|over|to (me|us|the clerk|the town|the courthouse)) (dead)?', (c, i, j, T) => ({ dead: T[j - 1].w === 'dead' })], ['(dead|killed)', () => ({ dead: true })],
  ['until (the end of the month|next month)', () => ({ weeks: 4 })], ['until (the end of the week|next week)', () => ({ weeks: 1 })], ['(until (the end of the year|next year)|this year)', () => ({ weeks: 52 })],
  ['to (anyone|anybody|people|those|a child|children) (who (is|are))? (under|below|younger than) (the age of)? {n}', ({ n }) => (n <= 18 ? { to: ['child'], age: n } : null)],
  [',? (for|at|over) (lunch|dinner|supper|tea|breakfast|prayers|church)', () => ({ fill: true })],
  ['{why}', ({ why }) => ({ why })],
];
/** Said before the law, and no part of it. ask: this makes a question of it. */
export const FILL = [
  ['(please|ok|okay|right|so|well|hello|hi|hear ye|hey|and|also|now|listen|listen up|attention)', () => ({})],
    ['(new)? (law|rule|decree) (number)? {n}? (is|says)?', () => ({})],
    ['(my|the|a|our|this|first|new) (new|first|next|second)? (law|rule|decree) (is|says|is that|says that|states that|will be|shall be)?',
      () => ({})],
  ['(can|could|may) (we|you|i) (please)? (have a law that|make it so (that)?|say that|make a law that)?', () => ({ ask: true })],
    ['(i|we) (want|would like|wish|demand|command|order|decree|declare|say|think|rule|insist) (that|it so that)?', () => ({})],
    ['(i|we) (hereby|do hereby) (decree|declare|order|command) (that)?', () => ({})],
  ['(from now on|henceforth|from today|from this day (forth|on)|starting (now|today|tomorrow)|(from|as of|beginning) tomorrow|as of (today|now)|effective immediately|' +
    'by law|by order|by order of the (magistrate|town|law|court)|in this town|in port verbatim|officially)',
    () => ({})],
  ['(it is|it shall be|be it|it is hereby) (the law|decreed|ordered|declared|a rule|a law) (that)?', () => ({})],
    ['let it be (known|law|decreed) (that)?', () => ({})], ['(make it (a)? (law|rule|so)|make sure|ensure|see to it) (that)?',
    () => ({})], ['(there (should|must|ought to) be a (law|rule) (that|saying))', () => ({})],
  ['(a|the)? (swear|curse) (jar|box)', () => ({})], ['let us (just|all)? (have)?', () => ({ ask: true })], ['(we|you) (should|must|need to|have to|ought to) (just)?',
    () => ({ us: true })], ['(maybe|perhaps|i think|how about|what about|just|simply)', () => ({ ask: true })],
    ['the town (says|decrees|orders) (that)?', () => ({})],
];
