// Binders for lab/writing/quiet.json: laws that are kept, do nothing, are changed or struck out, the first day of one, and life with none.
// story/paper.js calls each with the c of story/claims.js. It returns every way its line is true in that week (tests/tale/BINDERS.md).
//
// WHAT IS TAKEN AS READ, where CONTRACTS 7.3 leaves room
//   When        Lines speak as their week closes: "now" is the Sunday, "last night" the night before it. Laws change only on Mondays, so a
//               weekday is printed only for a day of that week or of the week before. First-day lines speak of that Monday alone.
//   A breach    OFFENCE or FINE: the engine sees an act when it is done. What somebody has or is (own, live) is seen only when the
//               inspector calls, and a habit never, so "nobody broke it" is said of neither: see watched(). It also needs a log that
//               counts breaches. A law with two rules may run by half, and nothing in the log says so, so it must have one. Nobody notes
//               what sailors get away with, so "nobody" is not said of an act that is open to them: they buy, and land goods.
//   Dawn        A fine at daybreak is for a breach of the day before, so on a Monday it may belong to the older wording.
//   No law      Every law in the log has been repealed or has run out. The engine's standing order (theft, poll tax, relief) is not in
//               the book. But stealing is always forbidden, so no line says that it became so, or ceased to be.
//   The rules   LAW holds the wording and the figures, not whom, what and when. Those come from the statute book, for laws never
//               changed since.
//   Who lives where  HOUSE, since STREET knows only the homes. Whose shop it is: FIRM.
//   PETITION    asks is 'repeal' or a ticket's shorthand ("repeal obj=rat"), as in endings.js. Any other word for a change asks for no new
//               law, and no word at all proves nothing. There may be only one law that a petition against one could mean.
//   Sales       What the ship buys must be in SALE before "nobody sold any" can be said of a thing she takes.
//   HOLD        is what people keep. What stands in shops is in STOCK, so "more than anybody" and "has two" ask both.
//   An hour of closing  is the hour after the last sale, in a shop whose HOURS end there.
import { ACTIONS, GOODS, NEEDS_IDEA, spotMask } from '../../sim/data.js';
import { ACT, OBJ } from '../../clerk/words.js';
import { fill } from '../claims.js';

const EVER = 1e9, PENNY = 1 / 6, SHIP = -2, WILF = 6, RUTH = 7, SHOPS = [10, 11], TAVERN = 9;
const FOLK = Array.from({ length: 203 }, (_, i) => i), resident = (id) => Number.isInteger(id) && id >= 0 && id < FOLK.length;
const ENDED = ['repeal', 'expire'], LIVE = ['start', 'amend', 'resume', 'exempt'], CHANGES = ['amend', 'exempt', 'suspend', 'resume'];
// where a constable can be said to walk: streets, square, docks, fields
const WALKS = [1, 2, 3, 4, 5, 6, 7, 8, 14, 16];
const LATE = [10, 11], EARLY = [0, 2], YES = [true, 1], MANY = { many: true };
const uniq = (xs) => [...new Set(xs)], days = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
/** Two numbers in `where` are a range, so a list of two says one of them twice. */
const list = (xs) => (xs.length === 2 ? [...xs, xs[0]] : xs);
/** The best few. What is left out would be the same line about somebody else. */
const best = (xs, score, n = 8) => [...xs].sort((a, b) => score(b) - score(a)).slice(0, n);

// ---- queries ----------------------------------------------------------------------------------------------------------
const q = (k, where, get = 'count', of) => ({ k, where, get, ...(of && { of }) });
const sum = (k, where, of = 'n') => q(k, where, 'sum', of), distinct = (k, where, of) => q(k, where, 'distinct', of);
const last = (k, where, of) => q(k, where, 'last', of), first = (k, where, of) => q(k, where, 'first', of);
const minus = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b }), over = (a, b) => ({ get: 'over', a, b });
const its = (e, of) => first(e.k, e.ref ? { week: Number(e.ref.split(':')[1]), id: e.id } : { id: e.id }, of);
/** One more than a. some: a query whose answer is not nought. */
const next = (a, some) => plus(a, over(some, some));
const termWeek = (d) => ({ get: 'term', where: { d }, of: 'week' });
/** Whole weeks from a Monday to the end of a Sunday. */
const weeksFrom = (monday, sunday) => minus(termWeek(sunday + 1), termWeek(monday));
const till = (c) => [0, c.week[1]], held = (who, good, d, get = 'last') => q('HOLD', { who, good, d }, get, 'n');

// ---- conditions that many lines share -----------------------------------------------------------------------------------
/** Somebody was counting: without a single record of the kind, "none" would prove nothing. */
const counted = (c, kind, d = till(c)) => c.is(q(kind, { d }), '>=', 1);
const none = (c, query) => c.is(query, '==', 0);
const pin = (c, e, of) => c.is(its(e, of), '==', e[of]);

const ofLaw = (c, where, get, of) => q('LAW', { law: c.law.id, d: till(c), ...where }, get, of);
const began = (c) => ofLaw(c, { op: 'start' }, 'first', 'd'), startOf = (c) => c.ask(began(c));
const since = (c) => [c.is(began(c), '==', startOf(c))];
const stands = (c) => { const op = ofLaw(c, {}, 'last', 'op'), now = c.ask(op); return c.is(op, '==', LIVE.includes(now) ? now : 'start');
};
/** Never changed or set aside, up to today: so the book's rules are those of that week, and the first words are the law's words. */
const unchanged = (c) => none(c, ofLaw(c, { op: CHANGES, d: [0, EVER] }));
const steady = (c, kind) => [kind && c.does(kind), stands(c), unchanged(c), since(c)];
/** The magistrate wrote it: not the law that was here before, nor a duty of the Crown. */
const yours = (c) => /^L[1-9]/.test(c.law.id);
const fresh = (c) => c.is(began(c), '==', c.week[0]);
/** A law that has gone keeps its rules in the book, or in the last line of its history. */
const rulesOf = (c) => (c.law.rules?.length ? c.law.rules : (c.law.history ?? []).findLast((h) => h.oldRules?.length)?.oldRules ?? []);
const goodsOf = (r) => uniq([r.obj ?? []].flat().flatMap((o) => OBJ[o]?.goods ?? []));
const NARROW = ['who', 'is', 'to', 'at', 'when', 'if', 'after', 'unless', 'that'];
/** For everybody, everywhere, always. `but` names what may be narrower. */
const forAll = (r, ...but) => NARROW.every((k) => r[k] === undefined || but.includes(k)
  || (k === 'who' && ['everyone', 'household'].includes(`${r.who}`)));
const only = (c, test) => { const rules = rulesOf(c); return rules.length === 1 && test(rules[0]) ? rules[0] : null; };
const FORBIDS = ['ban', 'cap', 'floor', 'ration', 'license', 'schedule'], STATES = ['hold', 'dwell', 'reside', 'employ'];
/** Every breach of these rules is an act that the engine sees when it is done. */
const seen = (rules) => rules.length > 0 && rules.every((r) => FORBIDS.includes(r.do)
  && (r.act === undefined ? r.do === 'ration' : (ACT[r.act]?.verbs.length > 0 && !ACT[r.act].verbs.some((v) => STATES.includes(v)))));
/** And written down: the whole law runs, and none of it is open to sailors, whose breaches nobody notes. */
const ran = (c) => rulesOf(c).length === 1 && seen(rulesOf(c)) && c.law.laws.length > 0;
const watched = (c) => ran(c) && rulesOf(c).every((r) => r.act && !ACT[r.act].verbs.some((v) => ['buy', 'import'].includes(v)));
const stealing = (c) => rulesOf(c).some((r) => r.act === 'steal');
/** Nobody, or not these people, broke the law on those days. */
const kept = (c, d, who = {}) => [counted(c, 'OFFENCE'), counted(c, 'FINE'),
  none(c, q('OFFENCE', { law: c.law.id, d, ...who })), none(c, q('FINE', { law: c.law.id, d, ...who })),
  who.who !== undefined && none(c, q('FINE', { law: c.law.id, d, payer: who.who }))];              // behind somebody else's name

/** From day a to day b no other law was in force: each had ended by then, and no new one came. but: the one that may be. */
function alone(c, a, b = a, but = c.law.id) {
  const ids = uniq(c.all('LAW', { d: [0, b] }).map((e) => e.law)).filter((id) => id !== but);
  return [c.is(distinct('LAW', { d: [0, b] }, 'law'), '==', ids.length + (but === null ? 0 : 1)), ...ids.map((law) => {
    const op = last('LAW', { law, d: [0, a] }, 'op'), then = c.ask(op); return c.is(op, '==', ENDED.includes(then) ? then : 'repeal'); })];
}
/** Up to day d every other law in force only pays or charges: none that could forbid or demand the same thing. */
const PAYS = ['tax', 'subsidise', 'bounty', 'award', 'first'], BINDS = [...FORBIDS, 'require'];
function unbound(c, d) {
  const past = (law, more) => ({ law, d: [0, d], ...more }), ids = uniq(c.all('LAW', { d: [0, d] }).map((e) => e.law))
    .filter((id) => id !== c.law.id);
  return [none(c, minus(distinct('LAW', { d: [0, d] }, 'law'), plus(distinct('LAW', past(c.law.id), 'law'),
    distinct('LAW', { d: [0, d], law: list(ids) }, 'law')))), ids.map((law) => { const op = last('LAW', past(law), 'op'), then = c.ask(op);
    return ENDED.includes(then) ? c.is(op, '==', then)
      : [c.is(q('LAW', past(law, { do: PAYS })), '>=', 1), none(c, q('LAW', past(law, { do: BINDS })))]; })];
}
/** No law in force on any day of the week. */
const lawless = (c) => [counted(c, 'LAW'), alone(c, ...c.week, null)];
/** The figure in a rule, if it is the one figure of that LAW record, in the engine's measure. The list {n} is asked for as its sum. */
function figure(c, e, n) {
  return e?.amounts?.length === 1 && e.amounts[0] === n ? { q: sum('LAW', { id: e.id }, 'amounts'),
    when: c.is(its(e, 'amounts'), 'has', n) } : null; }
const COINS = { coin: 2, sixpence: 1 }, coins = (r) => (COINS[r.amt?.unit] && !r.amt.of && !r.amt.good ? r.amt.n * COINS[r.amt.unit]
  : null);
const wording = (c, upTo = c.week[1]) => c.all('LAW', { law: c.law.id, op: ['start', 'amend'], d: [0, upTo] }).at(-1);
/** "Own so many of these": the good, if it is one good, and the number. */
const quota = (r, kind) => (r?.do === kind && ['own', 'hoard'].includes(r.act) && r.amt?.unit === 'item' && forAll(r)
  && [undefined, 'household', 'person'].includes(r.amt.each)
  && goodsOf(r).length === 1
  ? { good: goodsOf(r)[0], n: r.amt.n } : null);

/** Fines that somebody paid in full, for themself. */
const settled = (f) => (f.payer ?? f.who) === f.who && f.sum > 0 && !f.days && (f.paid === true || f.paid === f.sum);
const byPerson = (rows, of = 'who') => uniq(rows.map((e) => e[of])).filter(resident).map((who) =>
  ({ who, rows: rows.filter((e) => e[of] === who) }));

/** Goods that a ship takes away (carried() in sim/engine.js). Somebody must be writing down what she buys. */
const shipped = (good) => !GOODS[good]?.coin && !GOODS[good]?.service && !(GOODS[good]?.food && GOODS[good].shelf < 30);
const exports = (c, goods, side = 'buyer') => goods.some(shipped) && c.is(q('SALE', { [side]: SHIP, d: till(c) }), '>=', 1);
/** Whatever shops this person has, or lends a name to, hold none of the good that evening. */
function shopless(c, who, good, d) {
  const at = (of) => ({ [of]: who, d: till(c) }),
    firms = uniq(['purse', 'paper'].flatMap((of) => c.all('FIRM', at(of)).map((e) => e.firm)));
  if (!firms.length) return ['purse', 'paper'].map((of) => none(c, q('FIRM', at(of))));
  return [counted(c, 'STOCK', [d, d]), none(c, q('STOCK', { firm: firms, good, d, close: [1e-6, EVER] }))];
}

/** Whoever owns a firm, in name and in fact, on the last day of the week, and has from day `since` on. */
function boss(c, firm, since = c.week[1]) {
  const is = (of) => last('FIRM', { firm, d: till(c) }, of), who = c.ask(is('purse')), later = { firm, d: [since, c.week[1]] };
  const owned = ['purse', 'paper'].map((of) => [c.is(last('FIRM', { firm, d: [0, since] }, of), '==', who),
    none(c, minus(q('FIRM', later), q('FIRM', { ...later, [of]: [who, null] })))]);
  if (!resident(who) || !owned.flat().every((w) => c.holds(w))) return null;
  return { who, spot: c.ask(is('spot')), when: [owned, c.is(is('purse'), '==', who), c.is(is('paper'), '==', who),
    c.is(is('spot'), '==', c.ask(is('spot'))), none(c, q('FIRM', { firm, op: 'ruin', d: till(c) }))] };
}
const bit = (mask, h) => (mask >> h & 1) === 1;
/** Open past midnight. A baker may begin at four, but a tavern open at that hour has not gone home. */
const small = (mask, tavern) => (tavern ? [0, 1, 2] : [0]).some((h) => bit(mask, h));
/** The slot at which a day's trade ends, or null for a shop shut all day or open past midnight. */
const closing = (mask, tavern) => (!mask || small(mask, tavern) ? null : days(0, 11).findLast((h) => bit(mask, h)) + 1);
const maskList = (rows) => list(uniq(rows.map((r) => r.mask)));
/** The hour at which a shop shuts, for printing: the one after a sale it made in its last two hours. */
const shutsAt = (b, h, d) => { const sale = last('SALE', { seller: b.who, spot: b.spot, slot: h - 1, d }, 'slot');
  return { q: next(sale, q('SALE', sale.where)), when: (c) => c.is(sale, '==', h - 1) }; };
/** The slot from which a rule keeps shops of this kind shut for the night, or null. */
function curfew(r, tavern) {
  const w = r.when ?? {}, who = tavern ? ['everyone', 'tavernkeeper'] : ['everyone', 'shopkeeper'],
    at = ['town', tavern ? 'tavern' : 'shop'];
  if (r.act !== 'open' || !['ban', 'schedule'].includes(r.do) || !forAll(r, 'who', 'at', 'when') || !w.hours
    || Object.keys(w).length > 1) return null;
  if ((r.who && !r.who.some((x) => who.includes(x))) || (r.at && !r.at.some((x) => at.includes(x)))
    || (r.obj && `${r.obj}` !== 'shop')) return null;
  const [from, to] = r.do === 'ban' ? w.hours : [w.hours[1], w.hours[0]], h = from % 24;
  return h % 2 || to % 2 || !(h >= 16 || h === 0) || to > 12 || h === to ? null : h / 2;
}
/** An hour the law names, in print. LAW does not hold it, so it is asked of a sale made in that hour, as hours.js does. */
const hourOf = (slot) => first('SALE', { slot }, 'slot');

/** The nights on which the constable was at a spot, from the evening of day x on: { n, rows, when }. */
function nights(c, spot, x) {
  const y = x + 1;                                                 // the small hours belong to the night before
  const at = (s, a) => ({ spot, s, d: [a, c.week[1]] }), dates = (where) => uniq(c.all('PATROL', where).map((e) => e.d));
  const late = dates(at(LATE, x)), early = dates(at(EARLY, y));
  const rest = (from, but) => list(days(from, c.week[1]).filter((d) => !but.includes(d)));
  const [where, other, free] = early.every((d) => late.includes(d - 1)) ? [at(LATE, x), at(EARLY, y), rest(y, late.map((d) => d + 1))]
    : late.every((d) => early.includes(d + 1)) ? [at(EARLY, y), at(LATE, x), rest(x, early.map((d) => d - 1))] : [];
  return where ? { n: distinct('PATROL', where, 'd'), rows: c.all('PATROL', where),
    when: free.length ? none(c, q('PATROL', { ...other, d: free })) : null } : null;
}
/** Everybody who lived on a street at any time from day a to day b, from the last HOUSE of each home by then and every change since. */
function streetFolk(c, street, a, b) {
  const homes = uniq(c.all('STREET', { street }).map((e) => e.home)); if (!homes.length) return null;
  const then = homes.map((home) => c.all('HOUSE', { home, d: [0, a] }).at(-1)), later = c.all('HOUSE', { home: homes, d: [a + 1, b] });
  if (then.some((e) => !e)) return null;
  return { then: uniq(then.flatMap((e) => e.folk)), folk: uniq([...then, ...later].flatMap((e) => e.folk)),
    when: [c.is(distinct('STREET', { street }, 'home'), '==', homes.length),
      then.map((e) => c.is(last('HOUSE', { home: e.home, d: [0, a] }, 'id'), '==', e.id)),
      c.is(q('HOUSE', { home: homes, d: [a + 1, b] }), '==', later.length)] };
}
const STREET = { cod_row: 1, net_lane: 2, hook_street: 3, well_lane: 4, bell_street: 5, chapel_rise: 6 };
/** Every resident had supper or went without, so somebody counted all of them that night, or on each night from a to b. */
const everyNight = (c, a, b) => days(a, b).map((d) => everybody(c, d).when);
const everybody = (c, d) => { const n = distinct('SUPPER', { who: FOLK, d }, 'who'); return { n, when: c.is(n, '==', FOLK.length) }; };
/** What a petition asks, word for word. For a new law: it says something, and nothing about changing or ending an old one. */
const asksOf = (p) => [p.asks ?? []].flat().filter((x) => typeof x === 'string' && x.trim());
const forLaw = (p) => asksOf(p).length > 0 && !asksOf(p).some((x) => /^(repeal|amend|suspend|exempt|resume|expire)\b/i.test(x));
const said = (c, p) => asksOf(p).map((x) => c.is(its(p, 'asks'), Array.isArray(p.asks) ? 'has' : '==', x));
/** Against this law: whatever the shorthand says of the law it means is so of this one. */
const against = (c, p) => asksOf(p).some((x) => /^repeal\b/i.test(x) && [...x.matchAll(/\b(do|act|obj|id)=([\w,|+]+)/g)].every(([, k, v]) =>
  v.split(/\W/).every((w) => (k === 'id' ? w === c.law.id : rulesOf(c).some((r) => [r[k] ?? []].flat().includes(w))))));
/** So many petitions ask for just these things: { d, who? }, and the ones that were read. */
const onlyThese = (c, where, rows) => none(c,
  minus(q('PETITION', where), q('PETITION', { ...where, asks: list(uniq(rows.flatMap(asksOf))) })));
const petitionsFor = (c) => c.all('PETITION', { answeredBy: c.law.id, d: [0, startOf(c)] }).filter((p) => resident(p.who) && forLaw(p));
const askedFor = (c, p) => [pin(c, p, 'answeredBy'), said(c, p)];

/** This week's amendment: its record, the one before, the rules on each side. Null if there was not exactly one. */
function amendment(c, ops = ['amend']) {
  const all = c.all('LAW', { law: c.law.id, d: c.week }), e = all[0],
    h = (c.law.history ?? []).find((x) => x.week === c.ask(termWeek(c.week[0])));
  if (all.length !== 1 || !ops.includes(e.op) || e.d !== c.week[0] || !h) return null;
  const old = wording(c, e.d - 1); if (!old) return null;
  return { e, h, old, was: h.oldRules ?? [], now: h.newRules ?? [], when: [c.is(q('LAW', { law: c.law.id, d: c.week }), '==', 1),
    pin(c, e, 'op'), stands(c),
    none(c, ofLaw(c, { op: ['suspend', ...ENDED] }))] };
}
/** The rule that both wordings have, with one figure changed: { a, b }, or null. */
function refigured({ was, now }) {
  const bare = (r) => JSON.stringify({ ...r, amt: { ...r.amt, n: 0 } });
  return was.length === 1 && now.length === 1 && was[0].amt && now[0].amt && bare(was[0]) === bare(now[0]) && was[0].amt.n !== now[0].amt.n
    ? { a: was[0], b: now[0] } : null;
}
const wordsOf = (s) => String(s ?? '').toLowerCase().match(/[\p{L}\p{N}’']+/gu) ?? [];
const TRADES = { baker: 'baker', farmer: 'farmer', fisher: 'fisher', tavernkeeper: 'publican', smith: 'smith', weaver: 'weaver' };
/** The one trade that this week's change lets off, in the engine's word, or null. */
function letOff(c) {
  const m = amendment(c, ['amend', 'exempt']); if (!m) return null;
  const scopes = (rules) => rules.flatMap((r) => r.unless ?? []).map((x) => JSON.stringify(x)), old = scopes(m.was);
  const added = uniq(scopes(m.now).filter((x) => !old.includes(x))).map((x) => JSON.parse(x)), [x] = added;
  const all = added.length === 1 && m.now.every((r) => scopes([r]).includes(JSON.stringify(x)));                     // off every rule of it
  const trade = all && Object.keys(x).join() === 'who' && x.who.length === 1 ? TRADES[x.who[0]] : null;
  return trade ? { ...m, trade } : null;
}
/** The register's own word for a trade. The `good` printer has no such words, and `role` would print somebody's. This one prints any. */
const tradeWord = (c, e, of) => fill('law', c.ask(its(e, of)), its(e, of));

/** The law was struck out this week, never having been changed: { e, S, R, when }, its first day and the day it ended. */
function struck(c) {
  const e = c.all('LAW', { law: c.law.id, op: 'repeal', d: c.week }).at(-1), S = startOf(c); if (!e || S === null || S >= e.d) return null;
  return { e, S, R: e.d, when: [c.is(ofLaw(c, {}, 'last', 'op'), '==', 'repeal'), pin(c, e, 'd'), since(c), unchanged(c)] };
}
/** What people bought because a law that has just gone told them to, never having bought one before, and still have. */
function stocked(c) {
  const x = struck(c), want = x && quota(only(c, () => true), 'require'); if (!want) return [];
  // More than the law asked for was not bought for the law
  const { good } = want, why = { act: 'buy', good, law: c.law.id, change: null, d: [x.S, x.R - 1] };
  return byPerson(c.all('WHY', why)).map(({ who, rows }) => {
    const sales = { buyer: who, made: good, d: [x.S, x.R - 1] }, n = sum('SALE', sales), own = c.all('SALE', sales);
    return { who, good, own, sales, n, x, e: rows[0], when: [c.does('require'), x.when, c.is(q('WHY', { who, ...why }), '>=', 1),
      c.is(n, '>=', 2), c.is(n, '<=', want.n), none(c, q('SALE', { seller: who, made: good, d: [x.S, c.week[1]] })),
      none(c, q('SALE', { ...sales, d: [0, x.S - 1] })),
      c.is(distinct('HOLD', { who, good, d: [x.R, c.week[1]] }, 'd'), '==', c.week[1] - x.R + 1),
      c.is(minus(held(who, good, [x.R, c.week[1]], 'min'), n), '>=', 0)] };                                  // still has them
  }).filter((b) => b.own.length);
}
/** The first day of a law, with nothing else for the constable to fine people for. */
const firstDay = (c) => { const by = { by: WILF, d: startOf(c) };
return { mine: { ...by, law: c.law.id }, all: by, when: [stands(c), unchanged(c), fresh(c)] }; };

// ===== lines about a law ===================================================================================================
const lawful = {
  'law-obeyed-gossip-01': (c) => {
    const [a] = c.week, was = { law: c.law.id, by: WILF, d: [a - 7, a - 1] };
    return byPerson(c.all('FINE', was).filter((f) => settled(f) && f.who !== WILF)).flatMap(({ who, rows: [f] }) => {
      const sales = c.all('SALE', { seller: who, buyer: WILF, d: c.week }).filter((e) => !['coin', 'lodging', 'board'].includes(e.made));
      return uniq(sales.map((e) => e.made)).map((made) => {
        const w = { seller: who, buyer: WILF, made, d: c.week }, visits = distinct('SALE', w, 'd');
        return { fills: { first: c.first(who), item: c.good(sales.find((e) => e.made === made), 'made'), count: c.count(visits) },
          when: [stands(c), pin(c, f, 'paid'), pin(c, f, 'by'), none(c, q('FINE', { who, d: c.week })),
            none(c, q('FINE', { payer: who, d: c.week })),
            // one visit a day, so the days are the visits
            c.is(visits, '>=', 3), none(c, minus(q('SALE', w), visits)),
            none(c, minus(q('SALE', w), q('SALE', { ...w, named: made }))), c.is(q('SALE', w, 'min', 'price'), '>', 0)],
          refs: [...sales.filter((e) => e.made === made), f], people: [WILF], score: c.ask(visits) }; }); }); },

  'law-obeyed-gossip-04': (c) => { const mine = { law: c.law.id, d: till(c) }, rows = c.all('FINE', mine), who = rows[0]?.who;
    if (!resident(who)) return []; const n = q('FINE', { ...mine, who }), age = weeksFrom(startOf(c), c.week[1]);
    return { fills: { weeks: c.weeks(age), count: c.count(n) },
      when: [stands(c), since(c), none(c, ofLaw(c, { op: 'suspend' })), c.is(age, '>=', 2), c.is(n, '>=', 2),
        c.is(distinct('FINE', mine, 'who'), '==', 1)],
      refs: rows, people: [who], score: rows.length }; },

  'law-obeyed-gossip-07': (c) => {
    const r = only(c, (x) => x.do === 'tax' && goodsOf(x).length === 1), S = startOf(c); if (!r) return [];
    const good = goodsOf(r)[0], tax = (d) => ({ law: c.law.id, d }), was = sum('TAX', tax([S, S + 6]), 'sum'),
      now = sum('TAX', tax(c.week), 'sum');
    const rows = c.all('TAX', tax(c.week)), who = rows[0]?.who; if (!resident(who)) return [];
    return { fills: { item: c.good(rows[0], 'good'), before: c.money(was), after: c.money(now), first: c.first(who) },
      when: [steady(c, 'tax'), c.is(began(c), '<', c.week[0]), c.is(now, '>=', PENNY), c.is(minus(was, plus(now, now)), '>', 0),
        c.is(distinct('TAX', tax(c.week), 'who'), '==', 1), none(c, minus(q('TAX', tax(till(c))), q('TAX', { ...tax(till(c)), good })))],
      refs: [...rows, ...c.all('TAX', tax([S, S + 6]))], score: c.ask(was) - c.ask(now) }; },

  'law-obeyed-gossip-08': (c) => {
    const S = startOf(c), eve = [S - 7, S - 1], bans = rulesOf(c).filter((r) => r.do === 'ban' && r.act === 'steal' && forAll(r));
    const caught = (who) => ({ who, act: 'steal', d: [S + 1, c.week[1]] });              // a fine on the Monday is for the Sunday
    const taken = c.all('THEFT', { d: eve }).filter((e) => !e.back && resident(e.who) && resident(e.owner)
      && bans.some((r) => !r.obj || goodsOf(r).includes(e.good)));
    return uniq(taken.map((e) => `${e.who} ${e.owner} ${e.good}`)).flatMap((key) => {
      const rows = taken.filter((e) => `${e.who} ${e.owner} ${e.good}` === key), [{ who, owner, good }] = rows;
      const job = (of) => last('JOB', { who, op: ['hire', 'dismiss', 'quit'], d: till(c) }, of), firm = c.ask(job('firm')),
        b = firm === null ? null : boss(c, firm);
      if (b?.who !== owner) return [];
      const theft = { who, owner, good, d: eve }, n = sum('THEFT', theft);
      return { fills: { first: c.first(who), friend: c.first(owner), count: c.count(n), item: c.good(rows[0], 'good', MANY) },
        when: [steady(c, 'ban'), c.is(n, '>=', 2), none(c, q('THEFT', { ...theft, back: YES })),
          // all that {friend} lost that week
          none(c, minus(sum('THEFT', { owner, good, d: eve }), n)),
          none(c, q('THEFT', { who, d: [S, c.week[1]] })), none(c, q('OFFENCE', caught(who))), none(c, q('FINE', caught(who))),
          // "now": not when the things went
          c.is(job('op'), '==', 'hire'), c.is(job('d'), '>', rows.at(-1).d), c.is(job('firm'), '==', firm), b.when,
          c.is(last('JOB', { firm, op: null, who: null, d: c.week[1] }, 'wage'), '>', 0)],
        refs: [...rows, ...c.all('JOB', { who, op: 'hire' }).slice(-1)], score: c.ask(n) }; }); },

  'law-obeyed-gossip-09': (c) => {
    const r = only(c, (x) => x.do === 'ban' && x.act === 'sell' && forAll(x) && goodsOf(x).length === 1), S = startOf(c);
    // "Nobody has" must answer it
    if (!r || !/^(no selling|(nobody|no[ -]one) (may|can|shall|must|should|is to|is allowed to) sell)\b/i.test(c.law.typed)) return [];
    const good = goodsOf(r)[0], [, to] = c.week, now = c.all('HOLD', { good, d: to }).filter((e) => resident(e.who) && e.n >= 2);
    const sellers = new Set(c.all('SALE', { made: good, d: [0, S - 1] }).map((e) => e.seller));
    return best(now.filter((e) => sellers.has(e.who)), (e) => e.n).map((e) => ({
      fills: { law: c.typed(), day: c.day(began(c)), first: c.first(e.who), count: c.count(held(e.who, good, to)),
        item: c.good(e, 'good', MANY) },
      when: [steady(c, 'ban'), c.is(began(c), '>=', c.week[0] - 7), counted(c, 'SALE', c.week), exports(c, [good]),
        shopless(c, e.who, good, to), none(c, q('SALE', { made: good, d: [S, to] })),
        none(c, q('SALE', { named: good, d: [S, to] })),
        c.is(q('SALE', { seller: e.who, made: good, d: [0, S - 1] }), '>=', 1), c.is(held(e.who, good, to), '>=', 2)],
      refs: [e, ...c.all('LAW', { law: c.law.id, op: 'start' })], score: e.n })); },

  'law-obeyed-headline-01': (c) => { const [a, to] = c.week, all = everybody(c, to); if (!ran(c)) return [];
    return byPerson(c.all('FINE', { law: c.law.id, d: [a - 7, a - 1] })).filter((x) => x.rows.length >= 3).map(({ who, rows }) => {
      const n = q('FINE', { who, law: c.law.id, d: [a - 7, a - 1] });
      return { fills: { total: c.count(all.n), name: c.name(who), trade: c.role(who), count: c.count(n) },
        when: [steady(c), all.when, kept(c, c.week), c.is(began(c), '<', a), c.is(n, '>=', 3)], refs: rows, score: rows.length }; }); },

  'law-obeyed-headline-03': (c) => { const S = startOf(c), age = weeksFrom(S, c.week[1]); if (!watched(c)) return [];
    return petitionsFor(c).flatMap((p) => c.all('PETITION', { who: p.who, d: c.week }).filter((x) => against(c, x)).slice(-1).map((x) => ({
      fills: { count: c.count(age), name: c.name(p.who), trade: c.role(p.who), day: c.day(x, 'd') },
      when: [steady(c), c.is(age, '>=', 3), kept(c, [S, c.week[1]]), askedFor(c, p), said(c, x),
        alone(c, x.d - 1, c.week[1])],                                       // nor one struck out that very morning
      refs: [x, p], score: 40 }))); },

  'law-obeyed-headline-04': (c) => {
    const r = only(c, (x) => x.do === 'cap' && ['sell', 'buy'].includes(x.act) && coins(x) && goodsOf(x).includes('bread') && forAll(x)
      && [undefined, 'item'].includes(x.amt.per)),
      S = startOf(c);
    if (!r) return []; const [a, to] = c.week, loaf = (d, get) => q('PRICE', { made: 'bread', seller: FOLK, d }, get, 'price');
    // the cheapest then and the dearest now, so that every loaf has come down by as much
    const was = loaf(S - 1, 'min'), now = loaf(to, 'max'), missed = (d) => distinct('SUPPER', { who: FOLK, ate: 0, d }, 'who');
    return { fills: { before: c.money(was), after: c.money(now), count: c.count(missed([a - 7, a - 1])) },
      // no dodge
      when: [steady(c, 'cap'), kept(c, [S, to]), counted(c, 'WHY'),
        none(c, q('WHY', { law: c.law.id, act: ACTIONS.filter((x, i) => NEEDS_IDEA[i]) })),
        c.is(minus(was, now), '>=', PENNY), c.is(missed([a - 7, a - 1]), '>=', 2), none(c, missed(c.week)), everyNight(c, a - 7, to),
          none(c, minus(q('SALE', { made: 'bread', d: [S, to] }), q('SALE', { made: 'bread', named: 'bread', d: [S, to] })))],
      refs: [...c.all('LAW', { law: c.law.id, op: 'start' }), ...c.all('PRICE', loaf(to).where), ...c.all('PRICE', loaf(S - 1).where)],
        score: 49 }; },

  'law-obeyed-petition-02': (c) => {
    const [a, to] = c.week, S = startOf(c); if (!watched(c)) return [];
    const x = ['OFFENCE', 'FINE'].flatMap((k) => c.all(k, { law: c.law.id, d: c.week }).slice(-1)).sort((m, n) => n.d - m.d)[0];
    if (!x && S !== a) return [];                                                                 // "since Monday" is this week's
    const D = x ? x.d + 1 : S;                                                                    // the first day without a breach
    return WALKS.flatMap((spot) => { const w = nights(c, spot, D); return !w?.rows.length ? [] : {
      fills: { day: x ? c.day(x, 'd') : c.day(began(c)), place: c.place(w.rows[0], 'spot'), count: c.count(w.n) },
      // "the law": stealing is against it too
      when: [steady(c), alone(c, ...c.week), kept(c, [D, to]), ['OFFENCE', 'FINE'].map((k) => none(c, q(k, { d: [D, to] }))),
        c.is(w.n, '>=', 3), w.when], refs: w.rows, people: [WILF],
        score: c.ask(w.n) }; }); },

  'law-obeyed-clerk-02': (c) => {
    const fines = c.all('FINE', { by: WILF, d: c.week }), [f] = fines, looks = sum('PATROL', { d: c.week }, 'checked');
    if (fines.length !== 1) return [];
    const p = petitionsFor(c).find((e) => e.who === f.who), found = { seen: YES, d: c.week }; if (!p) return [];
    const same = { ...found, who: f.who, law: c.law.id, act: f.act, d: [f.d - 1, f.d] };              // seen first, and fined the next dawn
    return { fills: { count: c.count(looks), name: c.name(f.who) },
      when: [steady(c), alone(c, ...c.week), c.is(looks, '>=', 5), c.is(q('FINE', { by: WILF, d: c.week }), '==', 1),
        c.is(its(f, 'law'), '==', c.law.id),
        none(c, minus(q('OFFENCE', found), q('OFFENCE', same))), c.is(q('OFFENCE', found), '<=', 1), askedFor(c, p)],
      refs: [f, p], people: [WILF], score: 30 }; },

  'law-does-nothing-gossip-01': (c) => {
    const r = only(c, (x) => x.do === 'ban' && x.act === 'own' && forAll(x, 'at') && x.at?.length === 1
      && goodsOf(x).length === 1);
    const street = r && STREET[r.at[0]], S = startOf(c), [, to] = c.week; if (!street || S !== c.week[0]) return [];
    const good = goodsOf(r)[0], owned = c.all('HOLD', { good, d: [S - 8, S - 1] }).filter((e) => resident(e.who) && e.n > 0);
    for (const h of days(S - 8, S - 1).reverse()) {                                             // the last evening on which there was one
      const on = streetFolk(c, street, h, to); if (!on) return [];
      const [e, ...more] = owned.filter((x) => x.d === h && on.then.includes(x.who)); if (!e) continue;
      // Eaten after that count: what went at supper before it was not the last
      const meal = { who: e.who, good, ate: 1, from: 'self' }, rest = on.folk.filter((id) => id !== e.who),
        m = c.all('SUPPER', { ...meal, d: [h, h + 1] }).find((x) => x.d > e.d || x.s > e.s);
      if (more.length || !m) return [];
      return { fills: { item: c.good(e, 'good', MANY), place: c.street(first('STREET', { street }, 'street'), { at: true }),
        first: c.first(e.who), day: c.day(m, 'd') },
        when: [steady(c, 'ban'), fresh(c), on.when, c.is(held(e.who, good, h), '==', 1), none(c, held(rest, good, h, 'sum')),
          none(c, held(on.folk, good, [h + 1, to], 'sum')), c.is(distinct('HOLD', { d: [h, to] }, 'd'), '==', to - h + 1),
          // and none in the shops, some of which stand there
          c.is(distinct('STOCK', { d: [h + 1, to] }, 'd'), '==', to - h),
          ['open', 'close'].map((of) => none(c, sum('STOCK', { good, d: [h + 1, to] }, of))),
          pin(c, e, 's'), pin(c, m, 's'), c.is(q('SUPPER', { ...meal, d: m.d }), '==', 1), c.is(its(m, 'd'), '<', S)],
        refs: [m, e], score: 30 }; }
    return []; },

  'law-does-nothing-gossip-04': (c) => {
    const want = quota(only(c, () => true), 'cap'), most = want && figure(c, wording(c), want.n), [, to] = c.week; if (!most) return [];
    const { good, n } = want, e = best(c.all('HOLD', { good, d: to }).filter((x) => resident(x.who)), (x) => x.n, 1)[0]; if (!e) return [];
    const mine = held(e.who, good, to);
    return { fills: { total: c.count(most.q), item: c.good(e, 'good', MANY), first: c.first(e.who), count: c.count(mine) },
      when: [steady(c, 'cap'), most.when, counted(c, 'STOCK', [to, to]),
        none(c, sum('STOCK', { good, d: to }, 'close')), c.is(mine, '>=', 2), c.is(mine, '<=', n - 1),
        none(c, minus(held(FOLK, good, to, 'max'), mine)),
        c.is(distinct('HOLD', { who: FOLK, good, d: to, n: [e.n - 0.5, EVER] }, 'who'), '==', 1)],                      // more than anybody
      refs: [e], score: n - e.n }; },

  'law-does-nothing-gossip-07': (c) => {
    const r = only(c, (x) => x.do === 'bounty' && ['surrender', 'kill'].includes(x.act) && forAll(x)
      && [undefined, 'item'].includes(x.amt.per));
    const pays = r && coins(r), most = pays && figure(c, wording(c), pays); if (!most) return [];
    return c.all('SALE', { made: goodsOf(r), n: 1, d: [Math.max(startOf(c), c.week[0]), c.week[1]] })
      .filter((e) => resident(e.seller) && resident(e.buyer) && e.price >= 2 * pays).map((e) => ({
        fills: { gain: c.money(most.q), item: c.good(e, 'made', { one: true }), first: c.first(e.seller), friend: c.first(e.buyer),
          day: c.day(e, 'd'), after: c.money(e, 'price') },
        when: [steady(c, 'bounty'), most.when, counted(c, 'CLAIM'), none(c, q('CLAIM', { law: c.law.id })), c.is(its(e, 'n'), '==', 1),
          c.is(its(e, 'named'), '==', e.made), c.is(its(e, 'price'), '>=', 2 * pays)], refs: [e], score: e.price / pays })); },

  'law-does-nothing-headline-01': (c) => {
    const r = only(c, (x) => x.at && forAll(x, 'at')), S = startOf(c), [, to] = c.week; if (!r || !watched(c)) return [];
    const mask = spotMask(r.at), spot = list(days(1, 19).filter((i) => bit(mask, i))); if (!spot.length) return [];
    const at = (d) => ({ spot, d }), rows = c.all('PATROL', at([S, to])), on = uniq(rows.map((e) => e.d)), age = weeksFrom(S, to),
      n = distinct('PATROL', at([S, to]), 'd');
    // A stay of some hours is one visit, so there may be one stay a day, and none that goes on past midnight.
    if (on.some((d) => rows.some((e) => e.d === d && e.s === 11) && rows.some((e) => e.d === d + 1 && e.s === 0))) return [];
    return { fills: { law: c.typed(), weeks: c.weeks(age), count: c.count(n) },
      when: [steady(c), c.is(age, '>=', 2), alone(c, S, to), kept(c, [S, to]), none(c, q('FINE', at([S, to]))), c.is(n, '>=', 2),
        ...on.map((d) => c.is(minus(minus(q('PATROL', at(d), 'max', 's'), q('PATROL', at(d), 'min', 's')), distinct('PATROL', at(d), 's')),
          '==', -1))],
      refs: rows, people: [WILF], score: on.length }; },

  'law-does-nothing-headline-02': (c) => {
    const r = only(c, (x) => x.do === 'tax' && x.act === 'sell' && forAll(x) && goodsOf(x).length === 1), S = startOf(c),
      good = r && goodsOf(r)[0];
    const e = r && c.all('SALE', { made: good, d: till(c) }).at(-1); if (!e || !resident(e.seller)) return [];
    return { fills: { item: c.good(e, 'made'), name: c.name(e.seller), day: c.day(e, 'd') },
      when: [steady(c, 'tax'), fresh(c), counted(c, 'TAX'), none(c, q('TAX', { law: c.law.id })), counted(c, 'SALE', c.week),
        none(c, q('SALE', { made: good, d: [S, c.week[1]] })), none(c, q('SALE', { named: good, d: [S, c.week[1]] })),
          c.is(its(e, 'd'), '>=', S - 7),
        exports(c, [good]), none(c, q('SALE', { named: good, d: [e.d + 1, S] })), c.is(its(e, 'named'), '==', good),
        c.is(last('SALE', { made: good, d: till(c) }, 'seller'), '==', e.seller),
          c.is(distinct('SALE', { made: good, d: e.d, slot: e.slot }, 'seller'), '==', 1)],
      refs: [e, ...c.all('LAW', { law: c.law.id, op: 'start' })], score: 30 }; },

  'law-does-nothing-caption-02': (c) => {
    const r = only(c, () => true), h = r && curfew(r, false), limit = h || 12; if (h === null) return [];
    return uniq(c.all('FIRM', { spot: SHOPS, d: till(c) }).map((e) => e.firm)).flatMap((firm) => {
      const rows = c.all('HOURS', { firm, d: till(c) }), at = closing(rows.at(-1)?.mask), b = rows.length && boss(c, firm, rows[0].d);
      if (!b || !SHOPS.includes(b.spot)) return [];
      if (at === null || at >= limit || rows.some((x) => closing(x.mask) !== at)) return [];                  // two hours earlier, or more
      const shut = shutsAt(b, at, till(c)), every = { firm, d: till(c) };
      return { fills: { hour: c.hour(hourOf(h), { short: true }), name: c.name(b.who), trade: c.role(b.who),
        before: c.hour(shut.q, { short: true }) },
        when: [steady(c, r.do === 'schedule' ? 'schedule' : 'ban'), b.when, shut.when(c), c.is(hourOf(h), '==', h),
          c.is(distinct('HOURS', every, 'd'), '>=', 8),
          none(c, minus(q('HOURS', every), q('HOURS', { ...every, mask: maskList(rows) }))),
            c.is(last('HOURS', { firm }, 'd'), '>=', c.week[1])],
        refs: [rows.at(-1), ...c.all('LAW', { law: c.law.id, op: 'start' })], score: limit - at }; }); },

  'law-does-nothing-petition-01': (c) => { const S = startOf(c);
    // Under a limit the act goes on, and {friend} may have done it. Only a ban covers nothing but breaches.
    if (!watched(c) || rulesOf(c)[0].do !== 'ban') return [];
    return petitionsFor(c).filter((p) => resident(p.other) && p.other !== p.who).map((p) => ({
      fills: { day: c.day(began(c)), friend: c.name(p, 'other') },
      when: [steady(c), fresh(c), askedFor(c, p), kept(c, [S, c.week[1]]), counted(c, 'WHY'), none(c, q('WHY', { law: c.law.id }))],
      refs: [p, ...c.all('LAW', { law: c.law.id, op: 'start' })], people: [p.who], score: 30 })); },

  'law-does-nothing-clerk-01': (c) => {
    const r = only(c, (x) => x.do === 'ban' && forAll(x) && !x.amt), goods = r && list(goodsOf(r)), d = till(c); if (!r) return [];
    const trade = goods.length && ['made', 'named'].map((of) => q('SALE', { [of]: goods, d })), some = goods.length ? { good: goods } : {};
    // Every way in which the act would be in the log, whoever did it. An act that has no record of its own proves nothing.
    // Stealing was always forbidden. Whoever feeds a friend gives, and the ship buys and sells.
    const ways = { sell: trade, buy: trade, release: [q('RELEASE', { ...some, d })],
      lend: [q('LEND', { ...some, d })],
      give: [q('GIFT', { ...some, d }), q('SUPPER', { from: 'friend', ...some, d })],
      report: [q('REPORT', { d })], dismiss: [q('JOB', { op: 'dismiss', d })] }[r.act];
    return !ways ? [] : { fills: { day: c.day(began(c)) },
      when: [steady(c, 'ban'), fresh(c), kept(c, d),
        ['sell', 'buy'].includes(r.act) && exports(c, goods, r.act === 'sell' ? 'buyer' : 'seller'),
        ways.flatMap((w) => [counted(c, w.k), none(c, w)])],
        refs: c.all('LAW', { law: c.law.id, op: 'start' }), score: 20 }; },

  'amended-gossip-02': (c) => {
    const m = amendment(c), [a] = c.week, was = wordsOf(m?.e.oldText), now = wordsOf(m?.e.newText);
    if (!m || was.length !== now.length || was.filter((w, i) => w !== now[i]).length !== 1) return [];
    const why = { law: c.law.id, change: 'amend', d: c.week }, mine = (who) => ({ who, law: c.law.id });
    return byPerson(c.all('WHY', why)).map(({ who, rows }) => {
      // Fined for the very thing the change made them do, and moved by the law in no other way
      const act = uniq(rows.map((e) => e.act)), pair = (e) => `${e.act} ${e.good ?? ''}`,
        fines = c.all('FINE', { ...mine(who), d: c.week }),
        cost = sum('FINE', { ...mine(who), act: list(act), good: list(uniq(rows.map((e) => e.good ?? null))), d: c.week }, 'sum'),
        total = last('LEDGER', { ...mine(who), d: c.week }, 'sum');
      if (!fines.every((f) => rows.some((e) => pair(e) === pair(f)))) return null;
      return { fills: { day: c.day(m.e, 'd'), first: c.first(who), cost: c.money(cost) },
        when: [m.when, pin(c, m.e, 'oldText'), pin(c, m.e, 'newText'), act.map((x) => c.is(q('WHY', { ...why, who, act: x }), '>=', 1)),
          c.is(cost, '>=', PENNY), none(c, q('FINE', { ...mine(who), d: a, s: [0, 3] })),
          none(c, plus(total, cost)), counted(c, 'LEDGER', [a - 7, a - 1]),
            none(c, q('LEDGER', { ...mine(who), d: [0, a - 1], sum: [-EVER, -1e-6] }))],
        refs: [m.e, ...rows, ...c.all('FINE', { ...mine(who), d: c.week })], score: c.ask(cost) }; }); },

  'amended-gossip-03': (c) => { const m = letOff(c); if (!m) return [];
    return c.all('TRADE', { law: c.law.id, to: m.trade, d: m.e.d }).filter((e) => resident(e.who) && e.from
      && e.from !== m.trade).map((e) => ({
      fills: { trade: tradeWord(c, e, 'to'), day: c.day(m.e, 'd'), first: c.first(e.who), hour: c.hour(e, 's', { dawn: true }) },
      when: [m.when, pin(c, e, 'to'), c.is(its(e, 'from'), '!=', m.trade), c.is(last('TRADE', { who: e.who, d: till(c) }, 'id'), '==',
        e.id)],
      refs: [e, m.e], score: 20 })); },

  'amended-gossip-06': (c) => {
    const all = c.all('LAW', { law: c.law.id, d: till(c) }), starts = all.map((e) => e.d), [, to] = c.week, S = starts[0];
    if (all.length < 3) return [];
    const rules = (c.law.history ?? []).flatMap((h) => [h.oldRules ?? [], h.newRules ?? []]);
    if (rules.length !== 2 * (all.length - 1) || !rules.every((r) => r.length === 1 && seen(r))) return [];
    const forms = distinct('LAW', { law: c.law.id, d: till(c), op: ['start', 'amend', 'exempt'] }, 'newText'),
      broke = c.all('OFFENCE', { law: c.law.id, d: [S, to] });
    const spans = starts.map((d, i) => [d, (starts[i + 1] ?? to + 1) - 1]), within = (e, [x, y]) => e.d >= x && e.d <= y;
    // Sunday's breaches are judged at Monday's dawn, so a fine on the Monday after may still be for the second wording.
    const second = [spans[1][0], Math.min(to, spans[1][1] + 1)];
    const me = best(byPerson(broke).filter((x) => spans.every((s, i) => x.rows.some((e) => within(e, s)) === (i !== 1))),
      (x) => x.rows.length, 1)[0]; if (!me) return [];
    return days(0, 11).filter((id) => id !== me.who).map((id) => ({ fills: { count: c.count(forms), first: c.first(id) },
      when: [c.is(ofLaw(c, {}), '==', all.length), c.is(forms, '==', all.length), c.is(forms, '>=', 3), kept(c, [S, to], { who: id }),
        spans.map((d, i) => (i === 1 ? none(c, q('OFFENCE', { who: me.who, law: c.law.id, d }))
          : c.is(q('OFFENCE', { who: me.who, law: c.law.id, d }), '>=', 1))),
        none(c, q('FINE', { who: me.who, law: c.law.id, d: second }))],
      refs: [...me.rows, ...all], people: [me.who], score: id === 8 ? 20 : 10 })); },

  'amended-caption-01': (c) => {
    const m = amendment(c), x = m && refigured(m), was = x && quota(x.a, 'require'), now = x && quota(x.b, 'require');
    if (!was || !now || now.n <= was.n) return [];
    const { good } = was, said = figure(c, m.e, now.n), old = figure(c, m.old, was.n), [, to] = c.week; if (!said || !old) return [];
    return best(c.all('HOLD', { good, d: to }).filter((e) => resident(e.who) && e.n === was.n), (e) => -e.who).map((e) => ({
      fills: { after: c.count(said.q, { good }), name: c.name(e.who), before: c.count(held(e.who, good, to)) },
      when: [m.when, c.does('require'), said.when, old.when, c.is(held(e.who, good, to), '==', was.n), shopless(c, e.who, good, to)],
        refs: [e, m.e],
        score: 12 - Math.min(11, e.who) })); },

  'amended-petition-01': (c) => {
    const m = amendment(c), x = m && refigured(m), was = x && quota(x.a, 'require'), now = x && quota(x.b, 'require');
    if (!was || !now || now.n <= was.n || was.n < 2) return [];
    const { good } = was, said = figure(c, m.e, now.n), old = figure(c, m.old, was.n), d = [m.old.d, m.e.d - 1];
    if (!said || !old) return [];
    const why = { act: 'buy', good, law: c.law.id, change: null, d };
    return byPerson(c.all('WHY', why)).map(({ who, rows }) => { const n = sum('SALE', { buyer: who, made: good, d }); return {
      fills: { before: c.count(n, { good }), after: c.count(said.q, { good }) },
      when: [m.when, c.does('require'), said.when, old.when, c.is(q('WHY', { ...why, who }), '>=', 1), c.is(n, '==', was.n)],
      refs: [m.e, ...rows, ...c.all('SALE', { buyer: who, made: good, d })], people: [who], score: 20 }; }); },

  'amended-petition-02': (c) => { const m = yours(c) && letOff(c); if (!m) return [];
    // "until Monday" would be this one
    return c.all('TRADE', { from: m.trade, d: [m.e.d - 6, m.e.d - 1] }).filter((e) => resident(e.who)).map((e) => ({
      fills: { trade: tradeWord(c, e, 'from'), day: c.day(e, 'd') },
      when: [m.when, pin(c, e, 'from'), c.is(its(e, 'to'), '!=', m.trade), c.is(last('TRADE', { who: e.who, d: till(c) }, 'id'), '==',
        e.id)],
      refs: [e, m.e], people: [e.who], score: 20 })); },

  'amended-notice-01': (c) => {
    const m = amendment(c), x = m && refigured(m); if (!x || !forAll(x.a)) return [];
    const { a, b } = x, item = a.amt.unit === 'item' && goodsOf(a).length === 1 ? goodsOf(a)[0] : null, cash = coins(a) !== null;
    const up = b.amt.n > a.amt.n, stricter = { require: up, floor: up, cap: !up, ration: !up }[a.do];
    if (!stricter || (!item && !cash)) return [];
    const size = (r) => (cash ? coins(r) : r.amt.n), was = figure(c, m.old, size(a)), now = figure(c, m.e, size(b));
    if (!was || !now) return [];
    const show = (f) => (cash ? c.money(f.q) : c.count(f.q, { good: item })), under = { law: c.law.id, d: [m.old.d, m.e.d - 1] },
      n = distinct('FINE', under, 'who');
    return { fills: { day: c.day(m.e, 'd'), before: show(was), after: show(now), count: c.count(n) },
      // A fine at Monday's dawn is for a breach of the Sunday, and nobody could say under which wording.
      when: [m.when, c.does(a.do), was.when, now.when, c.is(n, '>=', 2), none(c, q('FINE', { law: c.law.id, d: m.e.d, s: [0, 3] })),
        m.old.op !== 'start' && none(c, q('FINE', { law: c.law.id, d: m.old.d, s: [0, 3] }))],
      refs: [m.e, ...c.all('FINE', under)], score: c.ask(n) }; },

  'repealed-gossip-02': (c) => { const x = struck(c); if (!x) return [];
    const why = { law: c.law.id, change: null, instead: 'buy', act: ['idle', 'sleep', 'work'], d: [x.S, x.R - 1] };
    return c.all('WHY', why).filter((e) => e.good && resident(e.who)).map((e) => {
      const buys = (d) => ({ buyer: e.who, made: e.good, d }), now = buys([x.R, c.week[1]]), n = sum('SALE', now);
      return { fills: { first: c.first(e.who), item: c.good(e, 'good'), day: c.day(x.e, 'd'), count: c.count(n) },
        when: [x.when, pin(c, e, 'instead'), c.is(q('SALE', buys([0, x.S - 1])), '>=', 1), none(c, q('SALE', buys([x.S, x.R - 1]))),
          // nor had any from elsewhere
          c.is(distinct('HOLD', { d: [x.S, x.R - 1] }, 'd'), '==', x.R - x.S), none(c, held(e.who, e.good, [x.S, x.R - 1], 'sum')),
          none(c, q('SUPPER', { who: e.who, good: e.good, d: [x.S, x.R - 1] })),
          c.is(n, '>=', 3)],
        refs: [...c.all('SALE', now), e, x.e], score: c.ask(n) }; }); },

  'repealed-gossip-03': (c) => { const x = struck(c), r = x && only(c, () => true); if (!r) return [];
    return uniq(c.all('FIRM', { spot: [TAVERN, ...SHOPS], d: till(c) }).map((e) => e.firm)).flatMap((firm) => {
      const b = boss(c, firm, x.S), bar = b?.spot === TAVERN, h = b && curfew(r, bar), limit = h || 12; if (!b || h === null) return [];
      const past = c.all('HOURS', { firm, d: [x.S, x.R - 1] }), now = { firm, d: [x.R, c.week[1]] }, rows = c.all('HOURS', now),
        at = closing(rows.at(-1)?.mask, bar);
      // A night runs on past midnight. Where the limit is earlier, whoever was open in the small hours must have been open late as well.
      const late = past.filter((e) => (h === 0 ? bit(e.mask, 0) : days(h, 11).some((i) => bit(e.mask, i))));
      if (h !== 0 && past.some((e) => small(e.mask, bar) && e.d > x.S && !late.some((y) => y.d === e.d - 1))) return [];
      if (!late.length || at === null || at >= limit || rows.some((e) => closing(e.mask, bar) !== at)) return [];
      const n = q('HOURS', { firm, d: [x.S, x.R - 1], mask: maskList(late) }), shut = shutsAt(b, at, now.d);
      return { fills: { before: c.hour(hourOf(h), { short: true }), first: c.first(b.who), count: c.count(n),
        after: c.hour(shut.q, { short: true }) },
        when: [x.when, c.does(r.do), b.when, c.is(hourOf(h), '==', h), c.is(n, '>=', 2), shut.when(c),
          c.is(q('HOURS', { ...now, mask: maskList(rows) }), '==', c.week[1] - x.R + 1)],
        refs: [rows.at(-1), ...late, x.e], score: late.length }; }); },

  'repealed-headline-03': (c) => { const x = struck(c); if (!x) return []; const d = [x.S, x.R - 1];
    // One that came on the law's first morning was against the law before it
    const asked = c.all('PETITION', { d: [x.S + 1, x.R] }).filter((p) => against(c, p));
    return byPerson(asked).filter((p) => p.rows.length >= 3).map(({ who, rows }) => {
      const weeks = distinct('LEDGER', { law: c.law.id, d }, 'week'), gain = over(sum('LEDGER', { who, law: c.law.id, d }, 'sum'), weeks),
        asks = list(uniq(rows.flatMap(asksOf).filter((w) => /^repeal\b/i.test(w)))),
        n = q('PETITION', { who, asks, d: [x.S + 1, x.R - 1] });
      return { fills: { name: c.name(who), gain: c.money(gain), trade: c.role(who), count: c.count(n) },
        when: [x.when, none(c, minus(weeks, weeksFrom(x.S, x.R - 1))), c.is(gain, '>=', PENNY), c.is(n, '>=', 3), alone(c, ...d),
          // one that came that morning would make it more
          none(c, q('PETITION', { who, asks, d: x.R }))],
        refs: [x.e, ...rows, ...c.all('LEDGER', { who, law: c.law.id, d })], score: c.ask(gain) }; }); },

  'repealed-caption-01': (c) => stocked(c).map((b) =>
    ({ fills: { count: c.count(b.n), item: c.good(b.own[0], 'made', MANY), day: c.day(b.x.e, 'd') },
    when: b.when, refs: [b.e, ...b.own, b.x.e], people: [b.who], score: c.ask(b.n) })),

  'repealed-petition-01': (c) => (yours(c) ? stocked(c) : []).map((b) =>
    ({ fills: { count: c.count(b.n), item: c.good(b.own[0], 'made', MANY), cost: c.money(b.own[0], 'price') },
    // "each"
    when: [b.when, none(c, minus(q('SALE', b.sales, 'max', 'price'), q('SALE', b.sales, 'min', 'price'))),
      c.is(its(b.own[0], 'price'), '>', 0)],
    refs: [b.e, ...b.own, b.x.e], people: [b.who], score: c.ask(b.n) })),

  'repealed-petition-02': (c) => { const x = struck(c); if (!x) return []; const under = { law: c.law.id, d: till(c) };
    return byPerson(c.all('FINE', under)).filter((p) => p.rows.length >= 3 && p.rows.every(settled)).map(({ who, rows }) => {
      const n = q('FINE', { ...under, who }), total = sum('FINE', { ...under, who }, 'sum');
      return { fills: { count: c.count(n), total: c.money(total) }, when: [x.when, c.is(n, '>=', 3), rows.map((f) => pin(c, f, 'paid')),
        none(c, minus(q('FINE', { ...under, payer: who }), q('FINE', { ...under, who, payer: who })))],
        refs: [...rows, x.e],
        people: [who], score: rows.length }; }); },

  'repealed-notice-01': (c) => { const x = struck(c); if (!x || !rulesOf(c).every((r) => [...FORBIDS, 'require'].includes(r.do))) return [];
    // Nothing in its place, and no other law that could say the same. Stealing stays forbidden whatever is struck out.
    if (stealing(c)) return [];
    return { fills: { law: c.typed(), day: c.day(x.e, 'd') }, when: [x.when, none(c, q('LAW', { op: 'start', d: x.R })), unbound(c, x.R)],
      refs: [x.e], score: 10 }; },

  'first-day-gossip-03': (c) => { const { mine, all, when } = firstDay(c), her = c.all('FINE', { ...mine, who: RUTH }),
    n = distinct('FINE', mine, 'who');
    return !her.length || !her.every(settled) ? []
      : { fills: { count: c.count(n), fine: c.money(sum('FINE', { ...mine, who: RUTH }, 'sum')) },
      when: [when, c.is(n, '>=', 2), none(c, minus(distinct('FINE', all, 'who'), n)), her.map((f) => pin(c, f, 'paid'))],
      refs: [...her, ...c.all('FINE', mine)], people: [WILF, RUTH], score: 49 }; },

  'first-day-headline-01': (c) => { const { mine, all, when } = firstDay(c), rows = c.all('FINE', { law: c.law.id }), [f] = rows;
  if (f?.who !== WILF || !settled(f)) return [];
    const n = minus(distinct('FINE', mine, 'who'), distinct('FINE', { ...mine, who: WILF }, 'who'));
    return { fills: { hour: c.hour(f, 's', { short: true }), day: c.day(f, 'd'), fine: c.money(f, 'sum'), count: c.count(n) },
      when: [when, c.is(first('FINE', { law: c.law.id }, 'who'), '==', WILF), c.is(its(f, 'by'), '==', WILF), pin(c, f, 'paid'),
        c.is(its(f, 'd'), '==', c.week[0]), c.is(n, '>=', 2),
        // "since": still so on the Sunday
        none(c, minus(distinct('FINE', { by: WILF, d: c.week }, 'who'), distinct('FINE', all, 'who'))),
        none(c, minus(distinct('FINE', all, 'who'), distinct('FINE', mine, 'who')))], refs: rows.filter((e) => e.d === f.d),
          people: [WILF], score: 49 }; },

  'first-day-headline-02': (c) => { const S = startOf(c), all = everybody(c, S); if (S !== c.week[0] || !ran(c)) return [];
    const asleep = (slot) => distinct('SLEEP', { who: FOLK, d: S, slot }, 'who'),
      slot = best(uniq(c.all('SLEEP', { d: S }).map((e) => e.slot)), (s) => c.ask(asleep(s)), 1)[0];
    return slot === undefined ? [] : { fills: { law: c.typed(), hour: c.hour(first('SLEEP', { d: S, slot }, 'slot'), { short: true }),
      count: c.count(all.n), total: c.count(asleep(slot)) },
      when: [steady(c), fresh(c), all.when, counted(c, 'OFFENCE'), counted(c, 'FINE'),
        none(c, q('OFFENCE', { law: c.law.id, d: S, s: slot })), none(c, q('FINE', { law: c.law.id, d: S, s: slot })),
        c.is(minus(plus(asleep(slot), asleep(slot)), all.n), '>', 0)], refs: [...c.all('LAW', { law: c.law.id, op: 'start' }),
          ...c.all('SLEEP', { d: S, slot }).slice(0, 5)], score: 20 }; },

  'first-day-headline-03': (c) => { const { mine, when } = firstDay(c), d = c.week[0], fines = c.all('FINE', mine),
    n = distinct('FINE', mine, 'who'), fined = new Set(fines.map((f) => f.who));
    return fined.size < 5 ? [] : Object.values(STREET).flatMap((street) => {
      const on = streetFolk(c, street, d, d), walk = { spot: street, d }, end = { ...mine, who: on && list(on.then) };
      if (!on || on.then.length !== fined.size || !on.then.every((id) => fined.has(id))) return [];
      return { fills: { count: c.count(n), place: c.street(first('STREET', { street }, 'street'), { at: true }),
        before: c.hour(first('PATROL', walk, 's'), { short: true }),
        // a fine may come at any time in its two hours
        after: c.hour(next(last('FINE', end, 's'), n), { short: true }) },
        when: [when, on.when, c.is(n, '>=', 5), c.is(distinct('FINE', end, 'who'), '==', on.then.length), c.is(n, '==', on.then.length),
          c.is(distinct('FINE', { d }, 'who'), '==', on.then.length),
          c.is(first('PATROL', { d, spot: days(0, 19) }, 'spot'), '==', street),                          // his day began there
          c.is(minus(first('FINE', mine, 's'), first('PATROL', walk, 's')), '>=', 0)], refs: [...fines, ...c.all('PATROL', walk)],
            people: [WILF], score: 49 }; }); },

  'first-day-notice-01': (c) => { const e = c.all('LAW', { law: c.law.id, op: 'start', d: c.week })[0];
  if (!e || !rulesOf(c).every((r) => [...FORBIDS, 'require'].includes(r.do))) return [];
    // "Before noon it is free": so on the day before, no law was in force that anybody could break. Stealing was never free.
    // The first breach costs that fine, whatever was done.
    const pens = rulesOf(c).map((r) => r.pen);
    if (stealing(c) || pens.some((p) => p && (Array.isArray(p) || p.kind !== 'fine'))
      || uniq(pens.map((p) => JSON.stringify(p))).length > 1) return [];
    return { fills: { law: c.typed(), hour: c.hour(e, 's', { short: true }), fine: c.money(e, 'fine') },
      when: [fresh(c), unchanged(c), c.is(its(e, 's'), '==', 0), c.is(its(e, 'fine'), '>=', PENNY),
        unbound(c, e.d - 1)], refs: [e], score: 10 }; },
};

// ===== lines about a town without laws ======================================================================================
const lawlessLines = {
  'ordinary-life-gossip-03': (c) => {
    const end = c.all('LAW', { d: till(c) }).at(-1), [, to] = c.week; if (!end || !ENDED.includes(end.op)) return [];
    // "last night", late or past midnight
    const age = weeksFrom(end.d, to), at = (s) => (LATE.includes(s) ? to - 1 : to);
    return uniq([0, 1, 2, ...LATE].flatMap((s) => c.all('PATROL', { s, d: at(s), spot: WALKS }))).map((e) => ({
      fills: { place: c.place(e, 'spot'), hour: c.hour(e, 's', { short: true }), weeks: c.weeks(age) },
      when: [alone(c, end.d, to, null), c.is(last('LAW', { d: till(c) }, 'd'), '==', end.d), c.is(age, '>=', 2),
        c.is(q('PATROL', { spot: e.spot, s: e.s, d: e.d - 1 }), '>=', 1)],                                          // "again"
      refs: [e, ...c.all('PATROL', { spot: e.spot, s: e.s, d: e.d - 1 }), end], people: [WILF], score: 20 - (e.s + 2) % 12 })); },

  'ordinary-life-gossip-08': (c) => {
    // Nobody's law, or one law that is plainly about something else
    const free = !c.law ? [lawless(c)] : watched(c) && !c.law.rules.some((r) => r.act === 'queue')
      && !c.law.laws.some((l) => l.on?.verb?.includes('queue'))
      ? [steady(c), alone(c, ...c.week)] : null; if (!free) return [];
    return c.all('QUEUE', { d: c.week }).filter((e) => Array.isArray(e.order) && e.order.length >= 9
      && !e.turnedAway?.length).flatMap((e) => {
      const ids = uniq(e.order.map((o) => o.who)), shop = { spot: e.spot, d: e.d, slot: e.s, buyer: list(ids) },
        seller = c.ask(first('SALE', shop, 'seller'));
      const me = ids.findLast((id) => resident(id) && id !== seller), served = { ...shop, seller }, n = distinct('SALE', served, 'buyer');
      // order is the order of serving: nobody in it may have come later than the next
      if (!resident(seller) || me === undefined || e.order.some((o, i) => !(o.got > 0) || !Number.isFinite(o.since)
        || (i && o.since < e.order[i - 1].since))) return [];
      return { fills: { count: c.count(n), first: c.first(seller), day: c.day(e, 'd') },
        when: [free, c.is(n, '==', ids.length), c.is(n, '>=', 9), c.is(q('QUEUE', { firm: e.firm, d: e.d }), '==', 1),
          c.is(distinct('SALE', shop, 'seller'), '==', 1)],
        refs: [e, ...c.all('SALE', served)], people: [me], score: ids.length }; }); },

  'ordinary-life-headline-02': (c) => {
    const [a] = c.week, end = c.all('LAW', { d: till(c) }).at(-1), before = { d: [a - 7, a - 1] },
      was = plus(q('OFFENCE', before), q('FINE', before));       // OFFENCE has only what went unpunished
    if (end?.op !== 'repeal') return [];
    return { fills: { before: c.count(was), day: c.day(end, 'd') },
      when: [lawless(c), c.is(last('LAW', { d: till(c) }, 'op'), '==', 'repeal'), c.is(its(end, 'd'), '==', a), c.is(was, '>=', 5),
        none(c, q('FINE', { ...before, s: 3 })),                                            // punished at dawn: in OFFENCE as well
        none(c, q('OFFENCE', { d: c.week })), none(c, q('FINE', { d: c.week }))],
      refs: [end, ...c.all('OFFENCE', before), ...c.all('FINE', before)], score: 40 }; },

  'ordinary-life-headline-03': (c) => c.all('PETITION', { d: c.week }).filter((p) => resident(p.who) && resident(p.other)
    && p.who !== p.other && forLaw(p))
    .map((p) => ({ fills: { name: c.name(p, 'who'), trade: c.role(p, 'who'), friend: c.name(p, 'other') },
      when: [lawless(c), said(c, p)], refs: [p], score: 30 })),

  'ordinary-life-headline-05': (c) => {
    const loaves = { made: 'bread', named: 'bread', seller: FOLK, d: c.week }, rows = c.all('PRICE', loaves),
      pence = (e) => Math.round(e.price * 6);
    const [usual] = best(uniq(rows.map(pence)), (p) => rows.filter((e) => pence(e) === p).length, 1),
      e = rows.findLast((x) => pence(x) === usual); if (!e) return [];
    const same = q('PRICE', { ...loaves, price: [(usual - 0.5) * PENNY, (usual + 0.4999) * PENNY] }),
      work = distinct('JOB', { who: FOLK, daysWorked: [1, 7], d: c.week }, 'who'),
      // Owners work too. If JOB has the days of none of them, it counts only the hands.
      owners = list(uniq(c.all('FIRM', { d: till(c) }).map((x) => x.purse).filter(resident)));
    return byPerson(c.all('PETITION', { d: c.week })).filter((p) => p.rows.length >= 2 && p.rows.every(forLaw))
      .map(({ who, rows: asked }) => {
      const n = distinct('PETITION', { who, d: c.week }, 'problem');
      return { fills: { cost: c.money(e, 'price'), total: c.count(work), name: c.name(who), trade: c.role(who), count: c.count(n) },
        when: [lawless(c), everyNight(c, ...c.week), none(c, q('SUPPER', { ate: 0, d: c.week })),
          // "usual": more often than not, to the penny
          c.is(minus(plus(same, same), q('PRICE', loaves)), '>', 0),
          c.is(work, '>=', 2), c.is(q('JOB', { who: owners, daysWorked: [1, 7], d: c.week }), '>=', 1), c.is(n, '>=', 2),
            none(c, minus(q('PETITION', { who, d: c.week }), n)),
            onlyThese(c, { who, d: c.week }, asked)],
        refs: [...asked, e], score: 25 + asked.length }; }); },

  'ordinary-life-caption-01': (c) => {
    const [a, to] = c.week, plain = { op: null, who: null }, starts = new Map(), jobs = new Map();
    for (const e of c.all('JOB', { ...plain, d: [a - 7, to] })) starts.set(e.firm, uniq([...(starts.get(e.firm) ?? []), e.startSlot]));
    for (const e of c.all('JOB', { op: ['hire', 'dismiss', 'quit'], d: till(c) })) jobs.set(e.who, e);
    const hands = byPerson(c.all('JOB', { d: c.week, daysWorked: [1, 7] })).map(({ who, rows }) =>
      ({ who, e: rows.at(-1), firm: jobs.get(who)?.op === 'hire' ? jobs.get(who).firm : null }));
    return best(hands.filter((x) => starts.get(x.firm)?.length === 1 && starts.get(x.firm)[0] >= 0),
      (x) => 100 - 4 * starts.get(x.firm)[0] - x.who / 60).map(({ who, e, firm }) => {
      const own = (of) => last('JOB', { who, op: ['hire', 'dismiss', 'quit'], d: till(c) }, of), rows = (d) => ({ ...plain, firm, d }),
        h = last('JOB', rows(to), 'startSlot');
      // each day that the shop opened
      const every = (d) => none(c, minus(last('JOB', { who, d, daysWorked: [1, 7] }, 'daysWorked'), distinct('JOB', rows(d), 'd')));
      return { fills: { name: c.name(who), trade: c.role(who), hour: c.hour(h, { short: true }) },
        when: [lawless(c), c.is(own('op'), '==', 'hire'), c.is(own('firm'), '==', firm), c.is(own('d'), '<', a - 7), every(c.week),
          every([a - 7, a - 1]),
          ...['min', 'max'].map((get) => none(c, minus(q('JOB', rows([a - 7, to]), get, 'startSlot'), h)))],
        refs: [e, ...c.all('JOB', rows(to))], score: 12 - c.ask(h) }; }); },

  'ordinary-life-notice-01': (c) => {
    const all = c.all('PETITION', { d: c.week }), n = q('PETITION', { d: c.week }); if (!all.every(forLaw)) return [];
    return byPerson(all).filter((p) => 2 * p.rows.length > all.length).map(({ who, rows }) => { const own = q('PETITION',
      { who, d: c.week });
      return { fills: { day: c.day(first('PETITION', { d: c.week }, 'd')), count: c.count(n), name: c.name(who), total: c.count(own) },
        when: [lawless(c), c.is(n, '>=', 3), c.is(minus(plus(own, own), n), '>', 0), onlyThese(c, { d: c.week }, all)],
        refs: [...rows, ...all], score: rows.length }; }); },
};

/** Lines of quiet.json that are not here, and what is missing. Nine more wait for HEAR, which will not be built. */
const SIDE = 'PETITION.asks has no agreed words for ',
  THEFT = 'The engine’s standing order always fines a thief, so there is always a law against stealing.';
const WAGE = 'The constable is paid from outside the town (CONTRACTS 4.3), so no record has his wage.',
  TAKINGS = 'INCOME shows that takings fell, not that the law did it.';
export const DROPPED = {
  'law-obeyed-gossip-06': 'No record says who was out of doors, only who was in a shop.',
  'law-obeyed-headline-02': WAGE, 'ordinary-life-clerk-02': WAGE,
  'law-obeyed-caption-01': 'No record says who was left standing in the street when a tavern shut.',
  'law-obeyed-petition-01': TAKINGS, 'first-day-petition-02': TAKINGS,
  'law-does-nothing-headline-03': THEFT, 'ordinary-life-gossip-06': THEFT, 'ordinary-life-caption-03': THEFT,
    'ordinary-life-petition-02': THEFT,
  'amended-gossip-04': `${SIDE}a larger fine.`, 'repealed-gossip-07': `${SIDE}keeping a law.`,
    'ordinary-life-petition-01': `${SIDE}a closing hour, nor a field for the hour.`,
  'amended-gossip-07': 'No record says whom, or which dodge, a change was meant to stop.',
  'amended-headline-02': 'No query counts words, and LAW does not hold the added ones by themselves.',
  'amended-clerk-01': 'No query counts words, and DRAFT does not say which law it changes.',
  'first-day-gossip-04': 'A law is signed on the Monday it begins, so nobody can have known of it the day before.',
  'first-day-caption-02': 'No record says who had occasion to break a law and did not.',
  'ordinary-life-headline-01': 'JOB says who is on the staff each day and how many days each worked, not how many were at work on one day.',
};

/** A binder, with its conditions laid flat, and without the ways that are not true. */
const tidy = (make, aboutLaw) => (c) => (!c.week || (aboutLaw && (!c.law || startOf(c) === null)) ? []
  : [make(c) ?? []].flat().filter(Boolean))
  .map((x) => ({ ...x, when: x.when.flat(Infinity).filter(Boolean) })).filter((x) => x.when.every((w) => c.holds(w)));
// Bound and tested, but not printed: no second reader could sign them, for the reasons given. Taken out of the default export, which is all
// that the game reads. When the log can prove one, delete its entry here and sign it.
export const HELD = {
  'law-obeyed-clerk-02': 'the engine writes no PATROL rows, and what `checked` counts is not laid down',
};
const signedOnly = (all) => Object.fromEntries(Object.entries(all).filter(([id]) => !HELD[id]));
/** Every line, those held back too. For the tests. */
export const EVERY = Object.fromEntries([[lawful, true], [lawlessLines, false]].flatMap(([lines, aboutLaw]) =>
  Object.entries(lines).map(([id, make]) => [id, tidy(make, aboutLaw)])));
export default signedOnly(EVERY);
