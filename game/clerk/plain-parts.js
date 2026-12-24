// The smaller patterns of the grammar of everyday laws, by the name of their slot: who is spoken to, may and must not, prices, shops, who
// gets paid.
// plain-laws.js builds its sentences from these, and plain.js matches them. A pattern is written as at the head of plain-laws.js.
import { all, BEASTS, LEAST, MOST, OVER, UNDER } from './plain-verbs.js';

export const omit = (o, ...ks) => { const q = { ...o }; for (const k of ks) delete q[k]; return q; };
export const each = { each: 'household' }, HOUSE = '(house|household|home|family|houses|households|homes|families)';
/** Words for a law that stands in the book, and the kinds of rule each can mean. */
export const kindOf = { taxes: ['tax'], bounties: ['bounty', 'subsidise'], rewards: ['bounty', 'subsidise'], licences: ['license'], bans: ['ban', 'schedule', 'cap', 'ration'], fines: null, tax: ['tax'], bounty: ['bounty', 'subsidise'], reward: ['bounty', 'subsidise'], ban:
  ['ban', 'schedule', 'cap', 'ration'], curfew: ['ban'], limit: ['cap', 'ration', 'schedule'], fine: null, law: null, rule: null, laws:
  null, rules: null, licence: ['license'], subsidy: ['subsidise', 'bounty'] };

/** A thing and how much of it. "more than a loaf" is more than one. */
const Q = (op) => ({ n, thing }) => (thing.obj === 'goods' && op !== 'is' ? null : { ...thing, lim: { op, n: n ?? 1, unit: 'item' } });
const QTY = [['{it}', ({ it }) => it], ['(any)? (more than|over) (a|{n}) {thing}', Q('more')],
  ['(less than|fewer than|under) {n} {thing}', Q('less')], [`${LEAST} (a|{n}) {thing}`, Q('least')],
  [`${MOST} (a|{n}) {thing}`, Q('most')],
  ['(only|just) (a|{n}) {thing}', Q('only')], ['{n} {thing}', Q('is')], ['{n} or more {thing}', Q('orMore')],
    ['{n} {thing} or more', Q('orMore')], ['{n} (single)? {thing} at most', Q('most')], ['{n} {thing} at least', Q('least')]];
/** Smaller patterns, by the name of their slot. */
const YEARS = '(years old|years of age|years)?', OLD = (op, n) => ({ k: 'age', op, n });
/** An age, after "who is", "aged" or nothing: "over 16", "65 or older", "between 16 and 65". */
export const AGES = [
  [`(aged)? (under|below|younger than) (the age of)? {n} ${YEARS}`, ({ n }) => ({ if: [OLD('lt', n)] })], [`(aged)? (over|above|older than) (the age of)? {n} ${YEARS}`, ({ n }) => ({ if: [OLD('gt', n)] })],
  [`(aged)? {n} (years old|years of age|years)? (or|and) (over|older|above|up|upwards)`, ({ n }) => ({ if: [OLD('gte', n)] })], [`(aged)? {n} ${YEARS} (or|and) (under|younger|below)`, ({ n }) => ({ if: [OLD('lte', n)] })],
  [`(between|aged|aged between|from) (the ages of)? {n} (and|to) {n:m} ${YEARS}`, ({ n, m }) => (m > n ? { if: [OLD('gte', n), OLD('lte', m)] } : null)],
  [`(over|above|older than) {n} (and|but) (under|below|younger than) {n:m}`, ({ n, m }) => (m > n ? { if: [OLD('gt', n), OLD('lt', m)] } : null)],
];
export const PARTS = {
  often: [['once {per}', ({ per }) => ({ n: 1, per })], ['twice {per}', ({ per }) => ({ n: 2, per })],
    ['{n} (time|times) {per}', ({ n, per }) => ({ n, per })], ['(every|each) (week|month)', (c, i, j, T) => ({ n: 1, per: T[i + 1].w })]],
  mid: [['{when}', ({ when: w }) => w], ['(in|at|on|inside) {where}', ({ where }) => ({ at: where })],
    ['without {free}', ({ free }) => ({ unless: [free] })], ['to {folk}',
    ({ folk: f }) => (f.if || f.age || (f.who && f.is) ? null : { to: f.who ?? f.is })]],
  subj: [
    ['nobody (at all|in (the)? town|here)?', () => ({ no: true })],
      ['(no|not a) (single)? {folk}', ({ folk: f }) => ({ no: true, ...f })], [`no ${HOUSE}`, () => ({ no: true, ...each })],
    ['nobody {thoseat}', ({ thoseat: f }) => ({ no: true, ...f })], ['(everyone|all)', () => ({ every: true })],
      ['(anyone|people|all of you|you all|we|they|you|(all)? neighbours|neighbour)', () => ({})], ['{folk}', ({ folk: f }) => f], ['{homes}', () => ({ ...each })],
      ['{premises}', ({ premises: p }) => p], ['no {premises}', ({ premises: p }) => ({ no: true, ...p })],
      ['only {premises}', ({ premises: p }) => ({ only: p })],
    ['(only|just) {folk}', ({ folk: f }) => ({ only: f })], ['{folk} (only|alone)', ({ folk: f }) => ({ only: f })],
      ['nobody (but|except|except for|other than|apart from|besides|save) {folk}', ({ folk: f }) => ({ only: f })],
      ['(everyone|people|anyone) (but|except|except for|other than|apart from|besides|save) {folk}',
      ({ folk: f }) => ({ every: true, unless: [omit(f, 'age')] })],
    ['{those}', ({ those: f }) => f], ['{folk} (who (is|are)|if) {state}', ({ folk: f, state }) => (f.is ? null : { ...f, is: [state] })],
  ],
  premises: [['{shop1}', ({ shop1: s }) => (s.obj ? { who: ['shopkeeper'], shop: true } : s.who ? { ...s, shop: true } : null)]],
  payer: [['{premises}', ({ premises: p }) => omit(p, 'shop')], ['(everyone|people|each person|you all|you|we|they|all of you)', () => ({})],
    ['{folk}', ({ folk: f }) => omit(f, 'age')], ['{those}', ({ those: f }) => f], [HOUSE, () => null]],
  mode: [
    ['(must|shall|should|will|ought to|better|had better) (always|now|all|each|also)?', () => ({ m: 'must' })],
      ['(has|have) (got)? to (always|all)?', () => ({ m: 'must', soft: true })], ['(needs|need) to', () => ({ m: 'must', soft: true })],
      ['(is|are) (required|obliged|ordered|forced|expected|supposed) to', () => ({ m: 'must', soft: true })],
      ['(is|are)? to', () => ({ m: 'must' })],
    ['(must|may|can|should|shall|will|could|would) (not|never) (ever|again|be allowed to|be permitted to|be able to)?',
      () => ({ m: 'ban' })], ['(is|are) (not|no longer|never) (allowed|permitted|supposed|able|legally allowed) to (ever)?',
      () => ({ m: 'ban' })], ['(is|are) forbidden to', () => ({ m: 'ban' })], ['(can|may|must) no longer', () => ({ m: 'ban' })],
      ['(is|are) not to', () => ({ m: 'ban' })],
    ['(may|can|could)', () => ({ m: 'may' })], ['(is|are|shall be|will be) (allowed|permitted|free) to', () => ({ m: 'may' })], ['(is|are) compulsory to', () => ({ m: 'must' })],
      ['(may|can|must|should|shall|will) only (ever)?', () => ({ m: 'only' })],
      ['(is|are) only (allowed|permitted) to', () => ({ m: 'only' })],
  ],
  homes: [['(every|each|any|all) (single)? (house|household|home|family|houses|households|homes|families)', () => ({ ...each })],
    ['(houses|households|homes|families)', () => ({ ...each })], ['(a|the) (house|household|home|family)', () => ({ ...each })]],
  thoseat: [...AGES.map(([p, f]) => [`(who (is|are))? ${p}`, f]),
    ['who (is|are) {state}', ({ state }) => ({ is: [state] })]],
  out: [['(out|outside|outdoors|out of doors|going out|on the (street|streets)|on the streets|out and about|out (on|in) the (street|' +
    'streets))',
    () => ({})]],
  sacked: [['(sacked|fired|dismissed|laid off)', () => true]], under: [[UNDER, () => true]], least: [[LEAST, () => true]],
  q: QTY, ask: [['more', () => true]], tune: [['music', () => true]], pots: [['(wages|wage|income|earnings|pay|profit|profits|takings|salary|gains|winnings)', () => true]],
    rents: [['(rent|rents)', () => true]],
  season: [['(spring|summer|autumn|winter)', (c, i, j, T) => T[i].w], ['fall', () => 'autumn']], span:
    [['(day|days)', () => 0], ['(week|weeks)', () => 7], ['(night|nights)', () => 0], ['(month|months)', () => 30]],
  made: [['(handed in|handed over|turned in)', () => 'surrender'], ['sold (off)?', () => 'sell'], ['(bought|purchased)', () => 'buy'],
    ['(made|produced|baked|brewed)', () => 'make'], ['(kept|owned|held)', () => 'own'], ['(hoarded|stockpiled)', () => 'hoard'],
    ['(bred|farmed)', () => 'breed'], ['killed', () => 'kill'], ['(let loose|released|let out)', () => 'release'],
    ['(imported|brought in by (sea|ship|boat)|(brought|let|allowed|shipped) (into|to|onto) (the)? (town|island|port|harbour)|landed)',
    () => 'import'],
    ['(exported|shipped out|sent away|taken off the island|sent abroad)', () => 'export'], ['smuggled', () => 'smuggle'],
      ['stolen', () => 'steal'], ['(harmed|hurt|touched|hunted|slaughtered)', () => 'kill'], ['(caught|trapped)', () => 'catch'], ['(drunk|served)', () => 'drink'], ['lit', () => 'light'], ['(cleaned|swept)', () => 'clean'],
      ['fed', () => 'feed'], ['given away', () => 'give'], ['swapped', () => 'swap'], ['repaired', () => 'repair'],
      ['worn', () => 'wear']],
  how: [['(they|he|you|people|that (they|you|is|are)|which is)? (handed in|turned in|brought (in|to (me|us|the (courthouse|town|' +
    'clerk)))|delivered|hand in|bring (in|me|us)?|deliver)',
    () => 'surrender'], ['(they|you|people|that (they|you|is|are))? (killed|kill)', () => 'kill'],
    ['(they|you|people|that (they|you|is|are))? (caught|catch)', () => 'catch'], ['(stolen)', () => 'steal'],
      ['(given|given away|given to the poor)', () => 'give'],
    ['(they|you|people|that (they|you|is|are))? (sold|sell)', () => 'sell'],
      ['(they|you|people|that (they|you|is|are))? (made|make|baked|bake|brewed|brew|produce|produced)', () => 'make'],
      ['(they|you|people|that (they|you|is|are))? (own|keep|have|owned|kept)', () => 'own'],
      ['(they|you|people|that (they|you|is|are))? (bought|buy)', () => 'buy'],
      ['(they|you|people|that (they|you|is|are))? (imported|import|landed|land)', () => 'import']],
  figure: [[`${MOST} {sum}`, ({ sum }) => ({ op: 'most', m: sum })], [`${LEAST} {sum}`, ({ sum }) => ({ op: 'least', m: sum })],
    [`${UNDER} {sum}`, ({ sum }) => ({ op: 'under', m: sum })], [`${OVER} {sum}`, ({ sum }) => ({ op: 'over', m: sum })],
    ['{sum} or (less|under|cheaper)', ({ sum }) => ({ op: 'most', m: sum })], ['{sum} or more', ({ sum }) => ({ op: 'least', m: sum })],
    ['{sum} (at most|maximum|at the most|tops)', ({ sum }) => ({ op: 'most', m: sum })],
    ['{sum} (at least|minimum)', ({ sum }) => ({ op: 'least', m: sum })],
    ['(exactly|only|just)? {sum}', ({ sum }) => ({ op: 'is', m: sum })]],
  levy: [['{money}', ({ money }) => ({ m: money })], ['{pct}', ({ pct }) => ({ n: pct, unit: 'pct' })],
    ['{n} (each)?', ({ n }) => ({ m: { p: n * 12 } })], [', {money}', ({ money }) => ({ m: money })], [', {pct}', ({ pct }) => ({ n: pct, unit: 'pct' })]],
  priced: [['(the|a)? (price|cost|prices) of {it}', ({ it }) => (it.obj === 'house' ? null : { obj: it.obj })],
    ['(all)? prices', () => ({ obj: 'goods' })], ['(the|all|every)? {thing} (price|prices)', ({ thing }) => ({ obj: thing.obj })],
    ['(the|all|their|your|my)? (rent|rents)', () => ({ rent: true })],
    ['the rent of (a|any|every)? (house|houses|home)', () => ({ rent: true })], ['(house|a house) (rent|rents)', () => ({ rent: true })],
    ['(the|all)? (wage|wages|pay)', () => ({ wage: true })],
    ['{it}', ({ it }) => (['house', 'shop', 'goods', 'coin', 'street'].includes(it.obj) ? null : { obj: it.obj })]],
  taxed: [['{thing} (sales|sale|sold)', ({ thing }) => ({ it: thing, how: 'sell' })],
    ['{thing}', ({ thing }) => (thing.obj === 'goods' || thing.obj === 'house' ? null : { it: thing })],
    ['(everything|goods|things|anything|everything that is) sold', () => ({ it: { obj: 'goods' }, how: 'sell' })],
    ['(all)? sales', () => ({ it: { obj: 'goods' }, how: 'sell' })], ['imports', () => ({ it: { obj: 'goods' }, how: 'import' })],
    ['exports', () => ({ it: { obj: 'goods' }, how: 'export' })],
    ['{thing} {madeof}', ({ thing, madeof }) => ({ it: thing, how: madeof })], ['(the)? (rent|rents)', () => ({ pot: 'rent' })],
      ['(wages|income|earnings)', () => ({ pot: 'wage' })], ['{folk}', ({ folk }) => ({ folk })],
      ['{doings}', ({ doings }) => ({ dos: doings })], ['(houses|house)', () => ({ it: { obj: 'house' } })]],
  madeof: [['(imported|brought in|landed)', () => 'import'], ['(exported|shipped out)', () => 'export'],
    ['(kept|owned|people (own|keep|have))', () => 'own'], ['bought', () => 'buy'], ['(made|baked|brewed)', () => 'make']],
  pay: [['(pay|give|offer)', () => ({})], ['(pay|give|offer) (people|anyone|everyone)', () => ({})],
    ['(pay|give) {folk}', ({ folk: f }) => ({ who: f })], ['(the town|we|i) (will|shall|must|should)? (pay|pays|give|gives|offers)',
    () => ({})], ['the town (will|shall|must|should)? (pay|pays|give|gives) (people|anyone|everyone)', () => ({})],
    ['the town (will|shall|must|should)? (pay|pays|give|gives) {folk}', ({ folk: f }) => ({ who: f })],
    ['(everyone|people|anyone) (gets|get|earns|is paid)', () => ({})],
    ['{folk} (gets|get|earn|are paid)', ({ folk: f }) => ({ who: f })]],
  whoever: [
    ['(anyone|everyone|whoever|people|someone|those|he|all those) (who|that)? {anys}',
      ({ anys }, i, j, T) => (T[i].w === 'whoever' || T[i + 1].w === 'who' || T[i + 1].w === 'that' ? { dos: anys, who: {} } : null)],
      ['(anyone|everyone|whoever|people) (who (is|are|gets) )?(caught|found|seen|spotted) {doings}',
      ({ doings }) => ({ dos: doings, who: {}, caught: true })],
    ['{folk} who {anys}', ({ folk: f, anys }) => ({ dos: anys, who: omit(f, 'age') })],
      ['(anyone|people) {doings}', ({ doings }) => ({ dos: doings, who: {} })],
      ['{folk} (who are)? caught {doings}', ({ folk: f, doings }) => ({ dos: doings, who: f, caught: true })],
    ['(anyone|people|everyone|whoever) (caught|found|seen)? with {q}',
      ({ q }, i, j, T) => (T.slice(i, j).some((t) => ['caught', 'found', 'seen'].includes(t.w)) ?
      { dos: [{ act: 'own', obj: q.obj, ...(q.lim && { lim: q.lim }) }], who: {}, caught: true } : q.lim ? null :
      { dos: [{ act: 'own', obj: q.obj }], who: {} })],
  ],
  crook: [['(all|every|a|any)? (thief|thieves|robber|robbers|burglars)', () => 'thief'], ['(all|every|a|any)? (hoarder|hoarders)', () => 'hoarder'], ['(all|every|a|any)? (gambler|gamblers)', () => 'gambler'],
    ['(all|every|a|any)? (cheat|cheats|swindler|swindlers)', () => 'cheat'],
    ['(all|every|a|any)? (smuggler|smugglers)', () => 'smuggler'], ['(all|every|a|any)? (beggar|beggars)', () => 'beggar']],
  affair: [['school', () => ({ act: 'goto', at: ['school'] })], ['(loud)? music', () => ({ act: 'music' })], ['(loud)? (noise|noises|shouting and singing)', () => ({ act: 'noise' })],
    ['(work|working|labour)', () => ({ act: 'work' })], ['(trade|trading|business)', () => ({ act: 'sell', obj: 'goods' })],
    ['(evictions|eviction)', () => ({ act: 'evict' })], ['(theft|thefts|robbery|burglary)', () => ({ act: 'steal' })],
    ['(fights|brawls|violence)', () => ({ act: 'fight' })], ['(loans)', () => ({ act: 'lend' })],
    ['dancing and music', () => ({ act: 'music' })], ['(singing|songs)', () => ({ act: 'custom', words: 'sing' })],
    ['{animal} (farms|farming|breeding)', ({ animal }) => ({ act: 'breed', obj: animal.obj })],
    ['(rubbish|litter) in (the)? (street|streets)', () => ({ act: 'dump', obj: 'rubbish', at: ['street'] })],
    ['(grain|{thing}) exports', ({ thing }) => ({ act: 'export', obj: thing?.obj ?? 'grain' })],
    ['(gin|{thing}) imports', ({ thing }) => ({ act: 'import', obj: thing?.obj ?? 'gin' })],
    ['(sackings|firings)', () => ({ act: 'dismiss' })]],
  animal: [['{thing}', ({ thing }) => (all(thing.obj, BEASTS) ? thing : null)]],
  lawword: Object.keys(kindOf).map((k) => [k, () => k]),
  shop1: [['(the|all|every|each|any|all the)? (shops|shop|stores|store)', () => ({ obj: 'shop' })],
    ['(the|all|every|each|any|all the)? (taverns|tavern|pubs|pub|inns|inn|bars)', () => ({ who: ['tavernkeeper'] })],
    ['(the)? (market|markets)', () => ({ at: ['market'] })],
    ['(the|all|every)? (bakery|bakeries|bakers shop)', () => ({ who: ['baker'] })], ['(the)? docks', () => ({ at: ['docks'] })],
    ['(everything|all)', () => ({})], ['(the)? loophole', () => ({ who: ['tavernkeeper'] })]],
  closed: [['(must|should|shall|will|has to|have to|is to|are to|ought to|need to)? (all)? (be|stay|remain|keep)? (closed|shut)',
    () => ({})], ['(must|should|shall|will|has to|have to|is to|are to|ought to|need to)? (all)? (close|closes|shut|shuts) (down|up)?',
    () => ({})], ['(is|are) (to be|to stay)? (closed|shut)', () => ({})]],
  inns: [['(tavern|taverns|pub|pubs|inn|inns)', () => ({ who: ['tavernkeeper'] })], ['(bakery|bakeries)', () => ({ who: ['baker'] })],
    ['(market)', () => ({ at: ['market'] })]],
};

// ---- hours and days: { time } { days } { season } --------------------------------------------------------------------------------
const DAYS = { monday: 'mon', mondays: 'mon', tuesday: 'tue', tuesdays: 'tue', wednesday: 'wed', wednesdays: 'wed', thursday: 'thu',
  thursdays: 'thu', friday: 'fri', fridays: 'fri',
  saturday: 'sat', saturdays: 'sat', sunday: 'sun', sundays: 'sun', sabbath: 'sun', weekend: 'weekend', weekends: 'weekend', weekday:
    'weekday', weekdays: 'weekday' };
const DAY = `(${Object.keys(DAYS).join('|')}|market (day|days)|(festival|feast) (day|days)|festivals|holy (day|days))`;
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const dayOf = (w) => DAYS[w[0]] ?? (w[0] === 'market' ? 'market_day' : w[0] === 'holy' ? 'holy_day' : /^fe/.test(w[0]) ?
  'festival' : null);
const at = (from, to) => () => ({ time: { set: [from, to] } });
export const daily = () => ({ daily: true });
export const TIMES = {
  per: [['(a|an|per|each|every|or)? day', () => 'day'], ['daily', () => 'day'], ['(a|per|each|every) week', () => 'week'],
    ['weekly', () => 'week'], ['(a|per|each|every) month', () => 'month'], ['monthly', () => 'month'],
    ['(a|per|each|every) year', () => 'year']],
  when: [
    ['(until|till)? late (at night)?', at(20, 0)], ['allday', () => ({ time: { all: true } })], ['at all times', () => ({ time: { all: true } })], ['(when|if|while|whenever) (it is|there is|it)? (rains|raining|rain|wet)', () => ({ weather: 'rain' })],
    ['(in|during) (the)? (rain|storm|snow)', (c, i, j, T) => ({ weather: T[j - 1].w })],
    ['(when|if|while|whenever) (there is|it is|it)? (a)? (storm|stormy|snows|snowing|snow)', (c, i, j, T) => ({ weather: /^sn/.test(T[j - 1].w) ? 'snow' : 'storm' })],
    ['(all|through|throughout) (the)? night long', at(20, 6)],
    ['(after|from|past|beyond) {hour}', ({ hour }) => ({ time: { from: hour } })],
      ['from {hour} (on|onwards)', ({ hour }) => ({ time: { from: hour } })],
      ['(before|until|earlier than) {hour}', ({ hour }) => ({ time: { to: hour } })],
    ['later than {hour}', ({ hour }) => ({ time: { from: hour } })],
      ['(at|by) {hour}', ({ hour }) => ({ time: { from: hour, point: true } })],
    ['(between|from)? (the hours of)? {hour:a} (and|to|until|through|,)? {hour:b}', ({ a, b }) => ({ time: { from: a, to: b } })],
    ['after {hour:a} (and|or) before {hour:b}', ({ a, b }) => ({ time: { from: a, to: b } })],
      ['before {hour:b} (and|or) after {hour:a}', ({ a, b }) => ({ time: { from: a, to: b } })],
    ['(at|by|during the|in the|each|every|all|through the)? night', at(20, 6)],
      ['(by day|during the day|in the day|in the daytime|during the daytime|during daylight)', at(6, 20)], ['overnight', at(20, 6)],
    ['(at|over|during) (lunch|lunchtime|dinnertime|midday)', at(12, 13)], ['(in the|during the|every|each) (morning|mornings)', at(6, 12)],
      ['(in the|during the|every|each) (afternoon|afternoons)', at(12, 18)],
      ['(in the|during the|every|each) (evening|evenings)', at(18, 22)],
    ['(in|during|over) (the)? {season}', ({ season }) => ({ season })],
    ['{days} (morning|mornings)', ({ days }) => ({ days, time: { set: [6, 12] } })],
      ['{days} (afternoon|afternoons)', ({ days }) => ({ days, time: { set: [12, 18] } })],
      ['{days} (evening|evenings)', ({ days }) => ({ days, time: { set: [18, 22] } })],
    ['{days} (night|nights)', ({ days }) => ({ days, time: { set: [20, 6] } })],
    ['{days}', ({ days }) => ({ days })],
  ],
};
/** Days are read by a slot of their own, because they come in lists. */
export const DAYLIST = { one: `(on|at|during|over)? (the|a|any|every|each|all)? ${DAY}`, range: ['(from)? {d1} to {d2}'], WEEK, DAY };
