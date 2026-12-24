// Binders for lab/writing/borders.json: moving past the boundary stone, smuggling, and trade at night. Called by story/paper.js, and for
// the clerk's lines by whoever reads the draft. Each returns the ways its line is true in the week c.week, or none (tests/tale/BINDERS.md).
//
// What the records are taken to mean, where CONTRACTS 7.3 leaves room:
//   FIRM   `open` is written once for every founding firm. On a move, `spot` is the new place, `from` the old one and `fee` what the
//          move cost. On a split, `firm` is the new firm and `from` the old. Every record gives spot, paper and purse as they then stand.
//   SALE   price is for one. spot 0 is past the stone.
//   LANDING  declared is false for a night boat, due is for the whole load. The lines speak of loads at slot 11; people land from slot 10
//          until slot 2 of the next day, so a line that counts them all proves that no more came.
//   HOURS  bit h of mask is slot h. HOLD: a row for every evening; whoever has none of a good may have no row.
// The log does not say whom, what and when a law covers. That is read from the book, and asBook() proves that the book never changed.
// smuggling-gossip-08 is not here: INCOME has takings, and not what a load cost, so nobody can say what it paid him.
// Eight more lines of the file are not here, because log.ask cannot reach into a list or a mask:
//   night-trade-headline-02, -caption-02, -petition-03, -notice-01   how many stood in a queue (QUEUE.order)
//   night-trade-headline-06                                          the hour a shop shut (HOURS.mask)
//   night-trade-clerk-01, -03, smuggling-clerk-01                    the hours and sums of a draft (DRAFT.hours, .amounts)
import { FIRMS, GOODS, RECIPES, SPOTS, TOWN, spotMask } from '../../sim/data.js';
import { ROSTER } from '../../data/roster.js';
import { isPerson } from '../text.js';

const STONE = 0, STALLS = 7, SHOPS = [9, 10, 11], IN_TOWN = SPOTS.slice(1).map((s) => s.id), RESIDENTS = 203, PEOPLE = 263;
const LUSK = 5, WILF = 6;
const YES = [true, 1], NO = [false, 0], ANY = 1e9, PENNY = 1 / 6;
/** Slots. Night is ten, midnight, two and four. The day a law forbids is six to six; "all day" is until ten at night. */
const TEN = 11, NIGHT = [11, 0, 1, 2], DAYLIGHT = [3, 4, 5, 6, 7, 8], ALL_DAY = [3, 10];
const residents = Array.from({ length: RESIDENTS }, (_, i) => i), resident = (id) => isPerson(id) && id < RESIDENTS;

// ---- queries --------------------------------------------------------------------------------------------------------
const q = (k, where, get, of) => ({ k, where, get, ...(of && { of }) });
const count = (k, where) => q(k, where, 'count'), sum = (k, where, of = 'n') => q(k, where, 'sum', of);
const distinct = (k, where, of) => q(k, where, 'distinct', of), last = (k, where, of) => q(k, where, 'last', of);
const minus = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b }), over = (a, b) => ({ get: 'over', a, b });
/** a times b, in the three sums the log knows. */
const product = (a, b) => over(a, over(over(b, b), b));
/** One field of one table row. */
const cell = (row, of) => q(row.k, { week: Number(row.ref.split(':')[1]), id: row.id }, 'first', of);
/** What these sales came to. */
const worth = (sales) => sales.map((e) => product(cell(e, 'n'), cell(e, 'price'))).reduce(plus);

const uniq = (list) => [...new Set(list)], since = (c, d) => [d, c.week[1]], ever = (c) => [0, c.week[1]];
const daysOf = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const before = (a, b) => a.d - b.d || a.s - b.s;
const compact = (list) => list.filter(Boolean);

// ---- the law --------------------------------------------------------------------------------------------------------
const ofLaw = (c, where, get, of) => q('LAW', { law: c.law.id, ...where }, get, of);
/** The day the law began, or null. */
const began = (c) => c.ask(ofLaw(c, { op: 'start', d: ever(c) }, 'last', 'd'));
/** In force: the last thing done to it was not its end. Laws change only on Mondays, so what holds on a Sunday held all week. */
const inForce = (c, day = c.week[1]) => {
  const op = ofLaw(c, { d: [0, day] }, 'last', 'op'), now = c.ask(op);
  return c.is(op, '==', ['start', 'amend', 'resume', 'exempt'].includes(now) ? now : 'start'); };
/** Not reworded by that week: what was typed first is still the law, and it has been the same law since it began. */
const asTyped = (c) => c.is(ofLaw(c, { op: ['amend', 'exempt'], d: ever(c) }, 'count'), '==', 0);
/** Never reworded, then or since, so what the book says today was so from the start. */
const asBook = (c) => c.is(ofLaw(c, { op: ['amend', 'exempt'] }, 'count'), '==', 0);
/** In force every week since it began. */
const unbroken = (c) => c.is(ofLaw(c, { op: ['suspend', 'resume', 'repeal', 'expire'], d: ever(c) }, 'count'), '==', 0);
const standing = (c, kind) => compact([kind && c.does(kind), inForce(c), asBook(c)]);

/** Every part of the law has one of these effects, on these verbs alone. */
const only = (c, effect, verbs) => c.law.laws.length > 0
  && c.law.laws.every((l) => l.effect === effect && l.on.verb.every((v) => verbs.includes(v)));
/** The one good that the law names, or null. */
const oneGood = (c) => { const all = uniq(c.law.laws.flatMap((l) => l.on.good ?? [null])); return all.length === 1 ? all[0] : null; };
const duty = (c) => (only(c, 'tax', ['import']) ? oneGood(c) : null);
const landBan = (c) => (only(c, 'ban', ['import']) ? oneGood(c) : null);
/** The slots a part of the law covers. It speaks of hours, and a part of two hours counts as the whole (sim/laws.js, hoursRead). */
const slotsOf = (l) => {
  if (!l.when) return daysOf([0, 11]);
  const a = Math.floor(l.when.from % 24 / 2), b = Math.ceil(l.when.to / 2) % 12;
  return a === b ? daysOf([0, 11]) : daysOf([0, 11]).filter((h) => (a < b ? h >= a && h < b : h >= a || h < b)); };
const STREETS = spotMask(['cod_row', 'net_lane', 'hook_street', 'well_lane', 'bell_street', 'chapel_rise']);
/** Whether this file can tell whom a part covers: no exceptions, days, quarter or street, and of people only trades and shopkeepers. */
/** It binds everybody, everywhere and always, down to the first one. */
const everybody = (l) => legible(l) && !l.who && !l.when && !l.spots && !l.over && !l.each;
const legible = (l) => !l.exempt && !l.days && !l.place && !(l.spots & STREETS)
  && Object.entries(l.who ?? {}).every(([k, v]) => k === 'trade' || (k === 'role' && v.every((x) => x === 'shopkeeper')));

// ---- firms ----------------------------------------------------------------------------------------------------------
const KIND = FIRMS.flatMap((k) => Array(k.n).fill(k));                               // the founding firms, by id (CONTRACTS 4.5)
const makes = (kind, good) => RECIPES.some((r) => r.tool === kind.tool && r.out === good);
const SERVES = ['bakery', 'tavern', 'boat'];                                           // those that count as shopkeepers in sim/features.js
const covers = (l, kind) => legible(l) && (!l.spots || (l.spots >> kind.spot & 1) === 1)
  && (!l.on.noise || (kind.loud ?? 0) >= l.on.noise)
  && (!l.who?.trade || l.who.trade.includes(kind.trade)) && (!l.who?.role || SERVES.includes(kind.kind))
  && (!l.on.good || l.on.good.some((g) => makes(kind, g)));
/** Every firm as the log knew it on that day: { id, kind, spot, paper, purse }. Null unless every founding firm is in the log. */
function census(c, day = c.week[1]) {
  const firms = new Map();
  for (const e of c.all('FIRM', { d: [0, day] })) {
    if (!firms.has(e.firm)) {
      const kind = e.op === 'split' ? firms.get(e.from)?.kind : e.op === 'open' ? KIND[e.firm] : null;
      if (!kind || (e.op === 'open' && e.spot !== kind.spot)) return null;
      firms.set(e.firm, { id: e.firm, kind }); }
    const f = firms.get(e.firm); for (const k of ['spot', 'paper', 'purse']) if (typeof e[k] === 'number') f[k] = e[k]; }
  return KIND.every((_, id) => firms.has(id)) ? [...firms.values()] : null;
}
const firmNow = (firm, of, day) => last('FIRM', { firm, d: [0, day] }, of);
const counted = (c, firms, day = c.week[1]) => c.is(distinct('FIRM', { d: [0, day] }, 'firm'), '==', firms.length);
const inside = (c, f, day = c.week[1]) => c.is(firmNow(f.id, 'spot', day), '==', f.spot);      // f.spot is not the stone
const outside = (c, f, day = c.week[1]) => c.is(firmNow(f.id, 'spot', day), '==', STONE);
const ownName = (c, f, day = c.week[1]) => ['purse', 'paper'].map((of) => c.is(firmNow(f.id, of, day), '==', f.purse));
/** If the law goes by trade, its owner has not changed trade to be out of its reach. */
const sameTrade = (c, ids) => (c.law.laws.some((l) => l.who?.trade)
  ? [c.is(count('WHY', { who: ids, act: 'register', d: ever(c) }), '==', 0), c.is(count('TRADE', { who: ids, d: ever(c) }), '==', 0)] : []);
/** A ruined firm may go to somebody of another trade, whom a law about its trade does not bind. */
const ofItsTrade = (c, f) => c.law.laws.every((l) => !l.who?.trade
  || l.who.trade.includes(f.kind.trade) === l.who.trade.includes(ROSTER[f.purse]?.trade));
/** No breach, seen or not. Whoever is caught in the act is fined, and may have no OFFENCE. */
const keptBy = (c, who, d) => ['OFFENCE', 'FINE'].map((k) => c.is(count(k, { who, law: c.law.id, d }), '==', 0));

/** WHY: this person did it because of this law. Not when `joint`: then another law would have done as well. */
const because = (c, who, act, d) => [c.is(count('WHY', { who, act, law: c.law.id, change: null, d }), '>=', 1),
  c.is(count('WHY', { who, act, law: c.law.id, joint: YES, d }), '==', 0)];
/** Moves past the stone by owners who trade under their own name, so that "trader", seller and mover are one person. */
const moves = (c, d = ever(c)) => c.all('FIRM', { op: 'move', spot: STONE, d }).filter((e) => resident(e.purse) && e.paper === e.purse);
const movedFor = (c, e) => because(c, e.purse, 'relocate', e.d);
const still = (c, e) => [c.is(firmNow(e.firm, 'spot', c.week[1]), '==', STONE), ...ownName(c, { id: e.firm, purse: e.purse })];
/** For the lines that name nobody who moved: the law made at least one firm move. */
const madeMove = (c) => c.is(count('WHY', { act: 'relocate', law: c.law.id, change: null, d: ever(c) }), '>=', 1);
const soldThere = (e, d) => ({ seller: e.purse, spot: STONE, d });

// ---- goods and sales ------------------------------------------------------------------------------------------------
const plain = (e) => e.made === e.named;
const PIECES = ['bucket', 'rat', 'cat', 'pig', 'hen', 'goose'];
/** "bread", or "a hen" where one was bought. */
const some = (c, e, n) => c.good(e, 'made', PIECES.includes(e.made) && Math.round(c.ask(n)) === 1 ? { a: true } : {});
const many = (c, e, of = 'made') => c.good(e, of, { many: true });
/** One row for each different answer of `key`, the first. */
const firstOf = (rows, key) => [...new Map(rows.map((e) => [key(e), e]).reverse()).values()].reverse();
/** Comes only out of shops and off ships: not made at home, bred, or found out of doors, which no record counts. */
const shopMade = (good) => !GOODS[good].wild && !GOODS[good].live && !RECIPES.some((r) => r.out === good && r.home);
/** The ship brings it, and may offer it at the quay all day (carried() in sim/engine.js). */
const shipped = (good) => !(GOODS[good].food && GOODS[good].shelf < 30);
/** Nobody could have made it at home or in his own shop, or picked it up out of doors. */
const mustBuy = (firms, who, good) => shopMade(good) && !RECIPES.some((r) => r.out === good
  && firms.some((f) => (f.purse === who || f.paper === who) && f.kind.tool === r.tool));
/** Nobody gave or lent it, and it was not stolen or swapped for. */
const notGiven = (c, who, good, d) => [...[['a', 'gotGood'], ['b', 'gaveGood']].map(([side, of]) => ['SWAP', { [side]: who, [of]: good }]),
  ['GIFT', { to: who, good }], ['LEND', { to: who, good }], ['THEFT', { who, good }]]
  .map(([k, where]) => c.is(count(k, { ...where, d }), '==', 0));
/** Had none of it on any of these days, by somebody's count: neither at home nor in a shop of theirs. */
const hadNone = (c, firms, who, good, days) => [
  c.is(distinct('HOLD', { d: days }, 'd'), '==', days[1] - days[0] + 1), c.is(sum('HOLD', { who, good, d: days }), '==', 0),
  ...firms.filter((f) => f.purse === who || f.paper === who).flatMap((f) => [
    c.is(distinct('STOCK', { firm: f.id, good, d: days }, 'd'), '==', days[1] - days[0] + 1),
    ...['open', 'close'].map((of) => c.is(sum('STOCK', { firm: f.id, good, d: days }, of), '==', 0))])];

// ---- landings and income --------------------------------------------------------------------------------------------
/** Night loads: ten at night, not declared, two or more in each. */
const byNight = (c, good, where = {}) => ({ law: c.law.id, good, declared: NO, slot: TEN, n: [2, ANY], ...where });
const unpaid = (c, good, where) => byNight(c, good, { due: [PENNY, ANY], ...where });
/** Nothing else came in the dark that night, by the ones or after midnight, so that a count of `those` is a count of all. */
const noMore = (c, good, d, those, who = {}) => [
  c.is(minus(count('LANDING', { good, declared: NO, d, slot: [10, 11], ...who }), count('LANDING', those)), '==', 0),
  c.is(count('LANDING', { good, declared: NO, d: d + 1, slot: [0, 2], ...who }), '==', 0)];
const landings = (c, where) => c.all('LANDING', where).filter((e) => resident(e.who));
/** The one fine for one load: that night, or when the night's breaches are judged at dawn, and no other load it could be for. */
const fineFor = (c, e) => {
  const where = { who: e.who, law: c.law.id, good: e.good, d: [e.d, e.d + 1] }, [f] = c.all('FINE', where);
  if (!f || before(e, f) > 0) return null;
  return { f, when: [c.is(count('FINE', where), '==', 1),
    c.is(count('LANDING', { who: e.who, good: e.good, declared: NO, d: [e.d - 1, e.d + 1] }), '==', 1)] }; };
/** A week's worth: the sum over whole weeks, divided by the weeks that were counted. */
const weekly = (query, d) => over({ ...query, where: { ...query.where, d } }, distinct('TREASURY', { d }, 'week'));
const takings = (who, d) => sum('INCOME', { who, source: 'takings', d }, 'sum');
/** INCOME does not say what was sold, so a sum is "from it" only if his sales of it come to as much, and he sold nothing else. */
const allFrom = (c, who, good, d) => [c.is(count('SALE', { seller: who, made: good, d }), '>=', 1),
  c.is(minus(count('SALE', { seller: who, d }), count('SALE', { seller: who, made: good, d })), '==', 0)];
const addsUp = (c, who, good, d) => Math.abs(c.ask(takings(who, d))
  - c.all('SALE', { seller: who, made: good, d }).reduce((a, e) => a + e.n * e.price, 0)) < 0.05;

// ---- night ----------------------------------------------------------------------------------------------------------
const open = (mask, h) => (mask >> h & 1) === 1;
const maskOf = (firm, d) => last('HOURS', { firm, d }, 'mask');
/** The night slot at which the firm opened that day, with the proof, or null. The mask is a number, so the proof is that number itself. */
function opening(c, firm, d) {
  const now = c.ask(maskOf(firm, d)), eve = c.ask(maskOf(firm, d - 1)); if (now === null || eve === null) return null;
  const slot = NIGHT.find((h) => open(now, h) && !(h ? open(now, h - 1) : open(eve, 11)));
  return slot === undefined ? null : { slot, mask: now, when: [c.is(maskOf(firm, d), '==', now), c.is(maskOf(firm, d - 1), '==', eve)] }; }
/** A law that shuts shops says nothing to somebody who has none. */
const keepsShop = (c, e, l) => (census(c) ?? []).some((f) => f.purse === e.seller && f.paper === e.seller && f.spot === e.spot
  && covers(l, f.kind));
/** The law forbids sales like this one at all of these slots. The trade is the one the seller was founded with: see sameTrade(). */
const forbids = (c, e, slots, verbs = ['sell']) => c.law.laws.some((l) => l.effect === 'ban' && legible(l)
  && l.on.verb.some((v) => verbs.includes(v) && (v !== 'operate' || keepsShop(c, e, l)))
  && (!l.on.good || l.on.good.includes(e.named)) && (!l.spots || (l.spots >> e.spot & 1) === 1)
  && (!l.who?.trade || l.who.trade.includes(ROSTER[e.seller]?.trade)) && !l.who?.role && slots.every((h) => slotsOf(l).includes(h)));
const shuts = (c, f, slots) => ofItsTrade(c, f) && c.law.laws.some((l) => l.effect === 'ban' && l.on.verb.includes('operate')
  && covers(l, f.kind) && slots.every((h) => slotsOf(l).includes(h)));
const nightWork = (c, who) => because(c, who, ['shift', 'covert'], ever(c));
const buyers = (where) => distinct('SALE', where, 'buyer');
/** Everybody who bought there, sailors too, and the residents among them, for a line that one of them speaks. */
const shoppers = (c, where, not = []) => uniq(c.all('SALE', where).map((e) => e.buyer)).filter((id) => isPerson(id) && !not.includes(id));
const customers = (c, where, not) => shoppers(c, where, not).filter(resident);

// ---- the clerk's lines ----------------------------------------------------------------------------------------------
/** The sheet being read. c.law is then the LawRecord it would make, and nothing after the day before has happened yet. */
function draft(c, typed = c.law.typed) {
  const e = c.all('DRAFT', { d: c.week }).at(-1); if (!e) return null;
  return { e, eve: e.d - 1, when: [c.is(last('DRAFT', { d: c.week }, 'typed'), '==', typed)] }; }

const LEAVING = {
  'leaving-town-limits-gossip-01': (c) => moves(c, c.week).map((e) => {
    const fines = { who: e.purse, law: c.law.id }, fine = q('FINE', { ...fines, d: [0, e.d] }, 'first', 'sum'),
      cost = q('FIRM', { id: e.id }, 'first', 'fee');
    return {
      fills: { name: c.name(e.purse), trade: c.role(e.purse), cost: c.money(cost), fine: c.money(fine) },
      when: [...movedFor(c, e), inForce(c),
        c.is(cost, '==', TOWN.moveFirm),                                                 // the fixed price of a move, and no other fee
        // once, before it
        c.is(count('FINE', { ...fines, d: [0, e.d - 1] }), '==', 1), c.is(count('FINE', { ...fines, d: [0, e.d] }), '==', 1),
        c.is(over(cost, fine), '>=', 2)],
      refs: [e, ...c.all('FINE', { ...fines, d: [0, e.d] })], score: 1 }; }),

  'leaving-town-limits-gossip-02': (c) => c.all('PETITION', { answeredBy: c.law.id }).flatMap((p) => moves(c).flatMap((e) => {
    if (!resident(p.who) || p.who === e.purse) return [];
    const walks = c.all('SALE', { ...soldThere(e, c.week), buyer: p.who }).filter((x) => plain(x) && x.d >= e.d);
    return firstOf(walks, (x) => `${x.d} ${x.made}`).map((x) => {
      const n = sum('SALE', { ...soldThere(e, x.d), buyer: p.who, made: x.made });
      return { fills: { first: c.first(e.purse), friend: c.first(p.who), day: c.day(x, 'd'), item: some(c, x, n) },
        when: [...movedFor(c, e), c.is(count('PETITION', { who: p.who, answeredBy: c.law.id }), '>=', 1),        // "{friend}'s law"
          c.is(n, '>=', 1), c.is(firmNow(e.firm, 'spot', x.d), '==', STONE)],                                     // "walked out there"
        refs: [x, e, p], score: c.ask(n) }; }); })),

  'leaving-town-limits-gossip-04': (c) => {
    const [l] = c.law.laws, good = oneGood(c), firms = census(c);
    if (!only(c, 'cap', ['sell', 'swap', 'buy']) || c.law.laws.length > 1 || !good || !legible(l) || l.when || l.who || l.spots
      || !firms) return [];
    // On a ship day some may be for sale aboard, whoever has sold out
    return moves(c).flatMap((e) => daysOf(c.week).filter((d) => d >= e.d && !(shipped(good) && TOWN.shipDays.includes(d % 7))).map((d) => {
      const there = census(c, d), makers = there.filter((f) => makes(f.kind, good)), town = makers.filter((f) => f.spot !== STONE),
        ids = town.map((f) => f.id);
      const price = { made: good, d }, sellers = uniq(town.flatMap((f) => [f.purse, f.paper])),
        out = uniq(makers.filter((f) => f.spot === STONE).map((f) => f.purse));
      const left = { firm: e.firm, good, d }, [shelf] = c.all('STOCK', left),
        high = q('PRICE', { ...price, seller: sellers }, 'max', 'price');
      const theirs = q('PRICE', { ...price, seller: e.purse, named: good }, 'max', 'price'), rows = c.all('PRICE', price);
      if (!ids.length || !shelf || sellers.includes(e.purse)
        || rows.some((x) => ![...sellers, ...out, -2].includes(x.seller) || !plain(x))) return null;
      return { fills: { item: c.good(shelf, 'good', { a: true }), after: c.money(high), cost: c.money(theirs), first: c.first(e.purse),
          count: c.words(q('STOCK', left, 'last', 'close')) },
        when: [...standing(c, 'cap'), madeMove(c), counted(c, there, d), ...town.map((f) => inside(c, f, d)),
          c.is(firmNow(e.firm, 'spot', d), '==', STONE),
          // "costs {after}, by law"
          c.is(high, '==', l.amount), c.is(q('PRICE', { ...price, seller: sellers }, 'min', 'price'), '==', l.amount),
          c.is(distinct('PRICE', price, 'seller'), '==', uniq(rows.map((x) => x.seller)).length),
          c.is(count('STOCK', { firm: ids, good, d }), '==', ids.length), c.is(q('STOCK', { firm: ids, good, d }, 'max', 'close'), '<', 1),
          c.is(q('STOCK', { firm: ids, good, d }, 'max', 'soldOutSlot'), '>=', 0),  // "nobody has one"
          c.is(q('STOCK', left, 'last', 'close'), '>=', 2), c.is(minus(theirs, high), '>=', PENNY),  // a higher price
          // and nobody else had any to sell
          c.is(minus(count('SALE', { made: good, spot: IN_TOWN, d }),
            count('SALE', { made: good, spot: IN_TOWN, d, seller: sellers })), '==', 0),
          // nobody hungry, and every one of them asked every night
          c.is(distinct('SUPPER', { d: c.week, who: residents }, 'who'), '==', RESIDENTS),
          c.is(count('SUPPER', { d: c.week, who: residents }), '==', 7 * RESIDENTS),
          c.is(distinct('SUPPER', { d: c.week }, 'd'), '==', 7), c.is(count('SUPPER', { d: c.week, ate: 0 }), '==', 0)],
        refs: [shelf, e], score: shelf.close }; })); },

  // A law about one place, or some days, does not apply to him in his bed
  'leaving-town-limits-gossip-06': (c) => (c.law.laws.some((l) => l.when || l.days || l.spots || l.place)
    || c.law.rules.some((r) => r.when || r.at) ? [] : moves(c).map((e) => {
    const bed = c.all('HOUSE', { folk: e.purse, d: ever(c) }).at(-1), days = daysOf(c.week).filter((d) => d >= e.d);
    const masks = days.map((d) => c.ask(maskOf(e.firm, d))); if (!bed || !masks.some((m) => m > 0)) return null;
    if (masks.some((m) => m === null || NIGHT.some((h) => open(m, h)))) return null;                           // sells only by day
    return { fills: { name: c.name(e.purse), law: c.typed(), first: c.first(e.purse) },
      when: [...movedFor(c, e), ...still(c, e), ...standing(c), ...days.map((d, i) => c.is(maskOf(e.firm, d), '==', masks[i])),
        c.is(last('HOUSE', { home: bed.home, d: ever(c) }, 'folk'), 'has', e.purse),                                  // "sleeps in town"
        c.is(count('HOUSE', { who: e.purse, roofless: YES, d: since(c, bed.d) }), '==', 0),
        // "sells", and only by day
        c.is(count('SALE', soldThere(e, c.week)), '>=', 1),
        c.is(count('SALE', { seller: e.purse, d: c.week, slot: [...NIGHT, 10] }), '==', 0)],
      refs: [e, bed], score: 1 }; })),

  'leaving-town-limits-gossip-08': (c) => {
    const forShops = (r) => (r.who || r.at) && (r.who ?? ['shopkeeper']).every((w) => w === 'shopkeeper')
      && (r.at ?? ['shop']).every((w) => w === 'shop');
    const firms = census(c); if (!c.law.rules.length || !c.law.rules.every(forShops) || !firms) return [];
    const fetched = c.all('SALE', { spot: STONE, d: c.week }).filter((x) => resident(x.buyer) && plain(x));
    return firstOf(fetched, (x) => `${x.buyer} ${x.made}`).map((x) => {
      const who = x.buyer, mine = { buyer: who, made: x.made, d: c.week }, theirs = { seller: who, made: x.made, d: c.week, spot: IN_TOWN };
      const buys = c.all('SALE', { ...mine, spot: STONE }), sells = c.all('SALE', theirs);
      if (!sells.length || before(buys.at(-1), sells[0]) >= 0) return null;
      if (sells.some((s) => c.law.laws.some((l) => l.spots >> s.spot & 1))) return null;                     // a stall may be a shop by law
      const gain = minus(worth(sells), worth(buys)), n = sum('SALE', { ...mine, spot: STONE });
      return { fills: { law: c.typed(), friend: c.first(who), count: c.words(n), item: many(c, x), gain: c.money(gain) },
        when: [...standing(c), madeMove(c), counted(c, firms),  // "isn't a shop"
          ...['purse', 'paper'].map((k) => c.is(count('FIRM', { [k]: who, d: ever(c) }), '==', 0)),
          // those, and no others
          c.is(n, '>=', 2), c.is(count('SALE', { ...mine, spot: IN_TOWN }), '==', 0), c.is(minus(n, sum('SALE', theirs)), '==', 0),
          ...['TAX', 'FINE'].map((k) => c.is(count(k, { who, good: x.made, d: c.week }), '==', 0)), c.is(gain, '>=', PENNY)],
        refs: [sells[0], ...buys], score: c.ask(gain) }; }); },

  'leaving-town-limits-gossip-09': (c) => moves(c).flatMap((e) => {
    const his = c.all('SALE', { ...soldThere(e, c.week), buyer: WILF }).filter((x) => x.d >= e.d && plain(x));
    return firstOf(his, (x) => `${x.d} ${x.made}`).map((x) => {
      const n = sum('SALE', { ...soldThere(e, x.d), buyer: WILF, made: x.made }), then = { ...soldThere(e, x.d), slot: x.slot };
      // "I saw him": somebody was there
      const [me] = customers(c, then, [WILF, e.purse]); if (me === undefined) return null;
      return { fills: { day: c.day(x, 'd'), first: c.first(e.purse), count: c.words(n), item: many(c, x) },
        when: [...movedFor(c, e), c.is(n, '>=', 2), c.is(count('SALE', { ...then, buyer: me }), '>=', 1),
          c.is(firmNow(e.firm, 'spot', x.d), '==', STONE)],
        refs: [x, e], people: [WILF, me], score: c.ask(n) }; }); }),

  'leaving-town-limits-gossip-11': (c) => moves(c, c.week).map((e) => ({
    fills: { law: c.typed(), name: c.name(e.purse), first: c.first(e.purse), day: c.day(e, 'd') },
    // "asked for that one"
    when: [...movedFor(c, e), ...still(c, e), c.is(count('PETITION', { who: e.purse, answeredBy: c.law.id }), '>=', 1),
      c.is(count('SALE', soldThere(e, since(c, e.d))), '>=', 1)],                                                                // "traded"
    refs: [e, ...c.all('PETITION', { who: e.purse, answeredBy: c.law.id })], score: 1 })),

  // "Every shop in town" and "There is one" are about all the shops there are, so the law must cover every kind of shop.
  'leaving-town-limits-headline-01': (c) => {
    const firms = census(c), shops = firms?.filter((f) => SHOPS.includes(f.kind.spot)); if (!firms || !c.law.laws.every(legible)) return [];
    const left = shops.filter((f) => f.spot !== STONE), gone = shops.filter((f) => f.spot === STONE), [f] = left;
    if (left.length !== 1 || !shops.every((x) => ofItsTrade(c, x) && c.law.laws.some((l) => covers(l, x.kind)))) return [];
    const n = distinct('FIRM', { firm: gone.map((x) => x.id), op: 'move', spot: STONE, d: ever(c) }, 'firm');
    return [{ fills: { count: c.count(n) },
      when: [...standing(c), madeMove(c), counted(c, firms), inside(c, f), ...gone.map((x) => outside(c, x)), c.is(n, '==', gone.length),
        c.is(n, '>=', 2),
        ...ownName(c, f), ...sameTrade(c, uniq(shops.map((x) => x.purse))),
        ...keptBy(c, f.purse, c.week)],  // "keeps the law"
      refs: c.all('FIRM', { firm: gone.map((x) => x.id), op: 'move', spot: STONE, d: ever(c) }).reverse(), people: [f.purse],
        score: gone.length }]; },

  'leaving-town-limits-headline-02': (c) => moves(c).map((e) => {
    const days = daysOf(since(c, e.d + 1)), each = days.map((d) => buyers(soldThere(e, d))); if (days.length < 2) return null;
    const all = since(c, e.d + 1), average = over(each.reduce(plus), distinct('SALE', soldThere(e, all), 'd'));
    return { fills: { trade: c.role(e.purse), count: c.count(average), name: c.name(e.purse), law: c.typed() },
      // two or more, every day since
      when: [...movedFor(c, e), ...still(c, e), inForce(c), asTyped(c), ...each.map((n) => c.is(n, '>=', 2))],
      refs: [e, ...c.all('SALE', soldThere(e, all)).slice(0, 3)], score: c.ask(average) }; }),

  'leaving-town-limits-headline-03': (c) => {
    const [r] = c.law.rules, daily = c.law.rules.length === 1 && r.do === 'tax' && r.act === 'open' && r.amt?.per === 'day'
      && (r.who ?? ['shopkeeper']).every((w) => w === 'shopkeeper') && (r.at ?? ['shop']).every((w) => w === 'shop'); if (!daily) return [];
    const week = (d) => sum('TAX', { law: c.law.id, d }, 'sum'), now = week(c.week), then = week([c.week[0] - 7, c.week[0] - 1]);
    // Only bakeries and workshops are counted: a tavern, a farm or a boat may be a firm and not a shop.
    const gone = { op: 'move', spot: STONE, from: [10, 11], d: c.week }, n = distinct('FIRM', gone, 'firm');
    return [{ fills: { gain: c.money(now), before: c.money(then), count: c.count(n) },
      // a whole week of each
      when: [...standing(c, 'tax'), madeMove(c), c.is(ofLaw(c, { op: 'start', d: [0, c.week[0] - 7] }, 'count'), '>=', 1),
        inForce(c, c.week[0] - 1),
        c.is(over(now, then), '<=', 0.5), c.is(n, '>=', 2)],
      refs: [...c.all('FIRM', gone), ...c.all('TAX', { law: c.law.id, d: c.week }).slice(-1)], score: c.ask(n) }]; },

  'leaving-town-limits-headline-06': (c) => {
    const good = oneGood(c); if (!only(c, 'ban', ['hold']) || !good || !c.law.laws.every(everybody)) return [];
    return c.all('FINE', { law: c.law.id, good, d: c.week }).filter((f) => resident(f.who)).map((f) => {
      const mine = { buyer: f.who, made: good, spot: STONE, d: [c.week[0], f.d] }, buys = c.all('SALE', mine), n = sum('SALE', mine);
      if (!buys.length || before(buys.at(-1), f) >= 0) return null;
      return { fills: { item: c.good(f, 'good', { many: true }), name: c.name(f.who), count: c.count(n), fine: c.money(f, 'sum') },
        when: [...standing(c, 'ban'), madeMove(c), c.is(n, '>=', 2), c.is(q('FINE', { id: f.id }, 'first', 'spot'), '>', STONE),
          c.is(count('FINE', { who: f.who, law: c.law.id, d: c.week }), '==', 1),  // "the fine"
          c.is(count('SALE', { seller: f.who, made: good, d: [c.week[0], f.d] }), '==', 0),  // still had them
          c.is(minus(q('HOLD', { who: f.who, good, d: buys.at(-1).d }, 'last', 'n'), n), '>=', 0)],  // "brought them home"
        refs: [f, ...buys], score: f.sum }; }); },

  'leaving-town-limits-caption-01': (c) => {
    const firms = census(c); if (!firms || !c.law.laws.every(legible)) return [];
    const under = firms.filter((f) => c.law.laws.some((l) => covers(l, f.kind))), gone = under.filter((f) => f.spot === STONE);
    return under.filter((f) => f.spot !== STONE && f.paper === f.purse && resident(f.purse)).map((f) => {
      const here = { seller: f.purse, spot: f.spot, d: c.week }, others = under.filter((x) => x !== f && x.spot === f.spot);
      const [sale] = c.all('SALE', here); if (others.length || !sale || !gone.length || !under.every((x) => ofItsTrade(c, x))) return null;
      const free = uniq(firms.filter((x) => !under.includes(x)).flatMap((x) => [x.purse, x.paper])), all = { spot: f.spot, d: c.week };
      return { fills: { place: c.place(sale, 'spot', { at: true }), name: c.name(f.purse) },
        when: [...standing(c), madeMove(c), counted(c, firms), ...under.map((x) => (x.spot === STONE ? outside : inside)(c, x)),
          ...ownName(c, f),
          ...sameTrade(c, uniq(under.map((x) => x.purse))), c.is(count('SALE', here), '>=', 1),  // still trading
          c.is(minus(count('SALE', all), count('SALE', { ...all, seller: uniq([f.purse, ...free]) })), '==', 0),  // and nobody else there
          ...keptBy(c, f.purse, ever(c))],  // "being kept"
        refs: [sale, ...c.all('FIRM', { firm: gone[0].id, op: 'move' })], score: gone.length }; }); },

  'leaving-town-limits-caption-02': (c) => moves(c).map((e) => {
    const [sale] = c.all('SALE', soldThere(e, since(c, Math.max(e.d, c.week[0])))); if (!sale) return null;
    return { fills: { name: c.name(e.purse) },
      when: [...movedFor(c, e), ...still(c, e), inForce(c), c.is(count('SALE', soldThere(e, c.week)), '>=', 1)], refs: [sale, e],
        score: 1 }; }),

  'leaving-town-limits-petition-01': (c) => moves(c).map((e) => {
    const week = daysOf([e.d - 7, e.d - 1]), on = (d) => ({ seller: e.purse, spot: IN_TOWN, d });
    const daily = week.map((d) => shoppers(c, on(d), [e.purse])).reduce((a, b) => a.filter((id) => b.includes(id)));
    if (!daily.length) return null;
    const old = distinct('SALE', { ...on([e.d - 7, e.d - 1]), buyer: daily }, 'buyer');
    const came = distinct('SALE', { ...soldThere(e, since(c, Math.max(e.d, c.week[0]))), buyer: daily }, 'buyer');
    return { fills: { after: c.words(came), before: c.words(old), count: c.words(minus(old, came)) },
      // daily, all of them
      when: [...movedFor(c, e), ...still(c, e), inForce(c),
        ...week.map((d) => c.is(buyers({ ...on(d), buyer: daily }), '==', daily.length)),
        // still come, and nobody came who has stopped
        c.is(came, '>=', 2), c.is(minus(distinct('SALE', { ...soldThere(e, since(c, e.d)), buyer: daily }, 'buyer'), came), '==', 0),
        c.is(minus(old, came), '>=', 1)],
      refs: [e], people: [e.purse], score: c.ask(came) }; }),

  // Whoever else is called a baker must have left too, or "the only baker" is not true. A bakery's men are bakers, so it never says that.
  'leaving-town-limits-petition-02': (c) => {
    const firms = census(c); if (!firms) return [];
    return firms.filter((f) => SHOPS.includes(f.kind.spot) && f.spot !== STONE && f.paper === f.purse && resident(f.purse)).map((f) => {
      const same = firms.filter((x) => x !== f && x.kind === f.kind), role = ROSTER[f.purse].role;
      const peers = ROSTER.flatMap((p, id) => (p.role === role && id !== f.purse ? [id] : []));
      const e = moves(c).find((x) => peers.includes(x.purse) && same.some((y) => y.id === x.firm) && [...movedFor(c, x)].every(c.holds));
      if (!e || same.some((x) => x.spot !== STONE) || !peers.every((id) => same.some((x) => x.purse === id))) return null;
      return { fills: { law: c.typed(), trade: c.role(f.purse) },
        when: [...movedFor(c, e), inForce(c), asTyped(c), counted(c, firms), inside(c, f), ...ownName(c, f),
          ...same.map((x) => outside(c, x)),
          ...same.map((x) => c.is(firmNow(x.id, 'purse', c.week[1]), '==', x.purse))],
        refs: [e], people: [f.purse], score: same.length }; }); },

  'leaving-town-limits-petition-03': (c) => {
    const firms = census(c); if (!firms) return [];
    return moves(c, c.week).map((e) => {
      const kind = firms.find((f) => f.id === e.firm).kind, back = { op: 'move', spot: STONE, d: since(c, e.d) },
        stayed = firms.filter((f) => f.kind === kind && f.spot !== STONE && !c.all('FIRM', { ...back, firm: f.id }).length),
        owners = stayed.map((f) => f.purse);
      if (uniq(owners).length !== owners.length || owners.includes(e.purse) || !stayed.length) return null;
      const n = distinct('FIRM', { firm: stayed.map((f) => f.id), d: ever(c) }, 'firm');
      return { fills: { day: c.day(e, 'd'), law: c.typed(), count: c.words(n) },
        when: [...movedFor(c, e), ...still(c, e), inForce(c), asTyped(c), counted(c, firms), c.is(n, '>=', 2),
          ...stayed.flatMap((f) => [inside(c, f), inside(c, { ...f, spot: c.ask(firmNow(f.id, 'spot', e.d)) || f.spot }, e.d),
            c.is(count('FIRM', { ...back, firm: f.id }), '==', 0)]),                                                          // "stayed"
          ...stayed.map((f) => c.is(firmNow(f.id, 'purse', c.week[1]), '==', f.purse))],                                     // "my rivals"
        refs: [e], people: [e.purse], score: stayed.length }; }); },

  'leaving-town-limits-clerk-01': (c) => {
    const now = draft(c), firms = now && census(c, now.eve);
    // A law on what bakers own or drink describes people, and not shops
    const trading = ['operate', 'sell', 'swap', 'make', 'work', 'hire', 'dismiss', 'employ'];
    if (!firms || !c.law.laws.length) return [];
    if (!c.law.laws.every((l) => legible(l) && !l.spots && l.on.verb.every((v) => trading.includes(v)))) return [];
    const kinds = uniq(c.law.laws.flatMap((l) => l.who?.trade ?? [null])),
      under = firms.filter((f) => SHOPS.includes(f.kind.spot) && f.kind.trade === kinds[0]);
    const near = under.filter((f) => f.spot !== STONE), far = under.filter((f) => f.spot === STONE);
    if (kinds.length !== 1 || !near.length || !under.every((f) => ofItsTrade(c, f))) return [];
    const ids = (list) => distinct('FIRM', { firm: list.map((f) => f.id), d: [0, now.eve] }, 'firm');
    return [{ fills: { total: c.count(ids(under)), count: c.count(ids(near)) },
      when: [...now.when, c.is(count('WHY', { act: 'relocate', d: [0, now.eve] }), '>=', 1), counted(c, firms, now.eve),
        ...near.map((f) => inside(c, f, now.eve)), ...far.map((f) => outside(c, f, now.eve)),
        c.is(ids(near), '>=', 2), c.is(minus(ids(under), plus(ids(near), ids(near))), '>=', 0)],  // as many outside as in
      refs: [now.e, ...c.all('FIRM', { firm: far.map((f) => f.id), op: 'move', d: [0, now.eve] })], score: far.length }]; },

  'leaving-town-limits-clerk-02': (c) => {
    const now = draft(c), firms = now && census(c, now.eve), [r] = c.law.rules, good = oneGood(c); if (!firms || !good) return [];
    if (c.law.rules.length !== 1 || r.do !== 'ban' || r.act !== 'sell' || r.at?.length !== 1
      || Object.keys(r).some((k) => !['do', 'act', 'obj', 'at', 'pen', 'reward', 'weeks'].includes(k))) return [];
    const spots = SPOTS.filter((s) => spotMask(r.at) >> s.id & 1).map((s) => s.id), named = r.at[0] === 'market' ? STALLS
      : SPOTS.find((s) => s.key === r.at[0])?.id;
    const there = { made: good, named: good, spot: spots, d: [0, now.eve] }, sale = c.all('SALE', there).at(-1);
    if (!sale || sale.spot !== named) return [];
    const sellers = uniq(c.all('SALE', there).map((e) => e.seller)), theirs = sellers.map((id) => firms.filter((f) => f.purse === id));
    // the sellers have moved
    if (theirs.some((list) => !list.length || list.some((f) => f.spot !== STONE))) return [];
    return [{ fills: { item: c.good(last('SALE', there, 'made')), place: c.place(last('SALE', there, 'spot'), { at: true }),
      day: c.day(last('SALE', there, 'd')) },
      when: [...now.when, c.is(last('DRAFT', { d: c.week }, 'goods'), 'has', good),
        c.is(last('DRAFT', { d: c.week }, 'spots'), 'has', named),
        c.is(count('WHY', { act: 'relocate', d: [0, now.eve] }), '>=', 1), counted(c, firms, now.eve),
        c.is(distinct('SALE', there, 'seller'), '==', sellers.length),
        ...theirs.flat().flatMap((f) => [outside(c, f, now.eve), c.is(firmNow(f.id, 'purse', now.eve), '==', f.purse)]),
        // of anything at all, two days ago, and "on Friday" is last Friday
        c.is(count('SALE', { spot: spots, d: [sale.d + 1, now.eve] }), '==', 0),
        c.is(last('SALE', there, 'd'), '<=', now.e.d - 2), c.is(last('SALE', there, 'd'), '>=', now.e.d - 6)],
      refs: [now.e, sale], people: sellers.filter(isPerson), score: 1 }]; },

  'leaving-town-limits-notice-01': (c) => {
    const start = began(c), priced = c.law.laws.length
      && c.law.laws.every((l) => ['cap', 'floor'].includes(l.effect) && l.on.verb.includes('sell'));
    if (!priced || !(start >= c.week[0])) return [];                                                       // "before Monday" is this Monday
    return moves(c, c.week).map((e) => {
      const at = (made, d) => last('PRICE', { seller: e.purse, made, named: made, d }, 'price');
      const old = uniq(c.all('PRICE', { seller: e.purse, d: start - 1 }).filter(plain).map((x) => x.made)); if (!old.length) return null;
      const change = old.map((made) => minus(at(made, c.week[1]), at(made, start - 1)));
      return { fills: { name: c.name(e.purse), trade: c.role(e.purse), place: c.place(e, 'from'),
        day: c.day(ofLaw(c, { op: 'start', d: ever(c) }, 'last', 'd')) },
        when: [...movedFor(c, e), ...still(c, e), ...standing(c),  // the same, to the penny
          ...change.flatMap((x) => [c.is(x, '<', PENNY / 2), c.is(x, '>', -PENNY / 2)]),
          c.is(minus(count('PRICE', { seller: e.purse, d: c.week[1] }),
            old.map((made) => count('PRICE', { seller: e.purse, d: c.week[1], made, named: made })).reduce(plus)), '==', 0)],
        refs: [e, ...c.all('PRICE', { seller: e.purse, d: c.week[1] })], score: 1 }; }); },
};

const SMUGGLING = {
  // "Of them" is only true if the seller had no others: none the evening before, none made, and none bought, swapped or landed since.
  'smuggling-gossip-01': (c) => {
    const good = duty(c), firms = census(c); if (!good || !firms) return [];
    return firstOf(landings(c, unpaid(c, good, { d: c.week })), (e) => `${e.who} ${e.d}`).flatMap((e) => {
      if (!mustBuy(firms, e.who, good) || !hadNone(c, firms, e.who, good, [e.d - 1, e.d - 1]).every(c.holds)) return [];
      const n = sum('LANDING', unpaid(c, good, { who: e.who, d: e.d })),
        sold = { seller: e.who, made: good, named: good, d: since(c, e.d) };
      return customers(c, sold, [e.who]).map((me) => {
        const bed = c.all('HOUSE', { folk: me, d: ever(c) }).at(-1); if (!bed || bed.folk.includes(e.who)) return null;
        const others = bed.folk.filter((id) => id !== me); if (!mustBuy(firms, me, good)) return null;
        const bought = sum('SALE', { ...sold, buyer: me }), end = c.week[1], d = since(c, e.d);
        if (c.ask(bought) < 2) return null;
        return { fills: { first: c.first(e.who), count: c.words(n), item: c.good(e, 'good', { many: true }), day: c.day(e, 'd'),
          after: c.words(bought) },
          when: [...standing(c, 'tax'), c.is(n, '>=', 4), c.is(bought, '>=', 2), c.is(minus(n, bought), '>=', 0),
            ...hadNone(c, firms, e.who, good, [e.d - 1, e.d - 1]), c.is(count('SALE', { buyer: e.who, made: good, d }), '==', 0),
            c.is(minus(count('LANDING', { who: e.who, good, d }), count('LANDING', unpaid(c, good, { who: e.who, d: e.d }))), '==', 0),
            ...notGiven(c, e.who, good, d), ...notGiven(c, me, good, d),
            // "only": nobody else in the house bought any
            c.is(last('HOUSE', { home: bed.home, d: ever(c) }, 'folk'), 'has', me),
            c.is(count('SALE', { ...sold, buyer: others }), '==', 0),
            // "are in my house": had none before, got none elsewhere, and has as many as were bought
            ...hadNone(c, firms, me, good, [e.d - 1, e.d - 1]), c.is(count('LANDING', { who: me, good, d }), '==', 0),
            c.is(minus(count('SALE', { buyer: me, made: good, d }), count('SALE', { ...sold, buyer: me })), '==', 0),
            c.is(minus(last('HOLD', { who: me, good, d: end }, 'n'), bought), '>=', 0)],
          refs: [e, ...c.all('SALE', { ...sold, buyer: me })], people: [me], score: c.ask(n) }; }); }); },

  'smuggling-gossip-04': (c) => {
    const good = duty(c); if (!good) return [];
    return firstOf(landings(c, { good, declared: YES, law: c.law.id, d: c.week }), (e) => `${e.who} ${e.d}`).map((e) => {
      const mine = { who: e.who, good, law: c.law.id, d: e.d }, all = { who: e.who, good, d: e.d },
        day = { ...mine, declared: YES, slot: ALL_DAY },
        night = unpaid(c, good, mine);
      return { fills: { first: c.first(e.who), before: c.words(sum('LANDING', day)), item: c.good(e, 'good', { many: true }),
        day: c.day(e, 'd'), count: c.words(sum('LANDING', night)) },
        when: [...standing(c, 'tax'), c.is(sum('LANDING', day), '>=', 2), c.is(sum('LANDING', night), '>=', 2),
          // "the other": there were no more
          c.is(minus(count('LANDING', all), plus(count('LANDING', day), count('LANDING', night))), '==', 0),
          ...noMore(c, good, e.d, night, { who: e.who }),
          // "to the penny"
          c.is(sum('TAX', mine, 'sum'), '>', 0), c.is(minus(sum('TAX', mine, 'sum'), sum('LANDING', day, 'due')), '==', 0)],
        refs: [...c.all('LANDING', night), e, ...c.all('TAX', mine)], score: c.ask(sum('LANDING', night)) }; }); },

  'smuggling-gossip-07': (c) => {
    const good = only(c, 'ban', ['export']) ? oneGood(c) : null, start = began(c), [l] = c.law.laws;
    if (!good || start === null || c.law.laws.length > 1 || !everybody(l) || !shopMade(good)) return [];
    const made = sum('MAKE', { good, d: since(c, start) }), left = sum('STOCK', { good, d: c.week[1] }, 'close'),
      [x] = c.all('MAKE', { good, d: since(c, start) });
    return x ? [{ fills: { item: c.good(x, 'good', { many: true }), total: c.words(made), after: c.words(left) },
      when: [...standing(c, 'ban'), unbroken(c), c.is(made, '>=', 10), c.is(left, '>=', 2), c.is(minus(made, plus(left, left)), '>=', 0),
        // every shop that made some was looked into
        c.is(minus(distinct('STOCK', { good, d: c.week[1] }, 'firm'), distinct('MAKE', { good, d: since(c, start) }, 'firm')), '>=', 0),
        // "sold none here": every sale of it was past the stone
        c.is(minus(count('SALE', { made: good, d: since(c, start) }),
          count('SALE', { made: good, spot: STONE, d: since(c, start) })), '==', 0)],
      refs: [ofLawRef(c, 'start'), ...c.all('STOCK', { good, d: c.week[1] })], score: c.ask(made) }] : []; },

  'smuggling-gossip-10': (c) => {
    const good = duty(c); if (!good) return [];
    return uniq(c.all('LANDING', unpaid(c, good, { d: c.week })).map((e) => e.d)).flatMap((d) => {
      const that = unpaid(c, good, { d }), had = (who) => sum('LANDING', { ...that, who }), all = uniq(landings(c, that).map((e) => e.who));
      const [top, me, ...rest] = all.sort((a, b) => c.ask(had(b)) - c.ask(had(a)) || a - b), n = distinct('LANDING', that, 'who');
      if (me === undefined) return [];
      return [{ fills: { day: c.day(q('LANDING', that, 'first', 'd')), count: c.words(n), friend: c.first(top) },
        when: [...standing(c, 'tax'), c.is(n, '>=', 3), c.is(n, '==', all.length), ...noMore(c, good, d, that),  // "the most"
          ...[me, ...rest].map((id) => c.is(minus(had(top), had(id)), '>', 0)),
          c.is(had(me), '>=', 2)],
        refs: [...c.all('LANDING', { ...that, who: top }), ...c.all('LANDING', { ...that, who: me })], people: [me], score: all.length }];
          }); },

  'smuggling-gossip-11': (c) => {
    const good = landBan(c), start = began(c); if (!good || !start) return [];
    return firstOf(landings(c, byNight(c, good, { d: c.week })), (e) => e.who).map((e) => {
      const was = weekly(sum('LANDING', { who: e.who, good }), [0, start - 1]),
        now = weekly(sum('LANDING', byNight(c, good, { who: e.who })), since(c, start));
      return { fills: { first: c.first(e.who), before: c.words(was), item: c.good(e, 'good', { many: true }), after: c.words(now) },
        when: [...standing(c, 'ban'), unbroken(c), c.is(was, '>=', 2), c.is(over(now, was), '>=', 2),
          // no other loads since
          c.is(minus(count('LANDING', { who: e.who, good, d: since(c, start) }),
            count('LANDING', byNight(c, good, { who: e.who, d: since(c, start) }))), '==', 0),
          c.is(over(sum('LANDING', byNight(c, good, { who: e.who, d: c.week })), was), '>=', 2)],  // and still does
        refs: [e], score: c.ask(now) }; }); },

  'smuggling-headline-02': (c) => {
    const good = duty(c), firms = census(c); if (!good || !firms || !shopMade(good)) return [];
    const prior = [c.week[0] - 7, c.week[0] - 1];
    return firstOf(c.all('SALE', { made: good, d: c.week }).filter((e) => resident(e.seller) && plain(e)), (e) => e.seller).map((e) => {
      const n = sum('SALE', { seller: e.seller, made: good, d: c.week });
      return { fills: { item: many(c, e), name: c.name(e.seller), trade: c.role(e.seller), count: c.count(n) },
        when: [...standing(c, 'tax'), c.is(count('TAX', { law: c.law.id, good, d: c.week }), '==', 0),
          c.is(count('LANDING', { good, declared: YES, d: c.week }), '==', 0),
          c.is(sum('MAKE', { good, d: c.week }), '==', 0), ...hadNone(c, firms, e.seller, good, prior), c.is(n, '>=', 2)],
        refs: [e], score: c.ask(n) }; }); },

  'smuggling-headline-03': (c) => {
    const good = duty(c); if (!good) return [];
    return landings(c, unpaid(c, good, { d: c.week })).map((e) => {
      const x = fineFor(c, e); if (!x) return null;
      return { fills: { fine: c.money(x.f, 'sum'), name: c.name(e.who), trade: c.role(e.who), count: c.count(e, 'n'),
        item: c.good(e, 'good', { many: true }), cost: c.money(e, 'due') },
        when: [...standing(c, 'tax'), ...x.when, c.is(over(q('LANDING', { id: e.id }, 'first', 'due'),
          q('FINE', { id: x.f.id }, 'first', 'sum')), '>=', 2)],
        refs: [x.f, e], score: e.due - x.f.sum }; }); },

  'smuggling-headline-04': (c) => {
    const good = duty(c) ?? landBan(c); if (!good) return [];
    return landings(c, byNight(c, good, { d: c.week })).flatMap((e) => {
      const x = fineFor(c, e); if (!x) return [];
      return c.all('REPORT', { who: e.who, law: c.law.id, true: YES, d: [0, e.d - 1] }).filter((r) => resident(r.about)
        && r.about !== e.who).map((r) => ({
        fills: { gain: c.money(r, 'paid'), fine: c.money(x.f, 'sum'), name: c.name(e.who), friend: c.name(r.about), item: c.good(e, 'good'),
          day: c.day(e, 'd') },
        when: [...standing(c, duty(c) ? 'tax' : 'ban'), ...x.when, c.is(q('REPORT', { id: r.id }, 'first', 'paid'), '>', 0),
          c.is(q('FINE', { id: x.f.id }, 'first', 'sum'), '>', 0),
          c.is(count('LANDING', byNight(c, good, { who: r.about, d: [0, r.s < TEN ? r.d - 1 : r.d] })), '>=', 1)],  // it was smuggling
        refs: [x.f, r, e], score: r.d })); }); },

  'smuggling-headline-07': (c) => {
    if (!only(c, 'tax', ['import', 'export']) && !only(c, 'ban', ['import', 'export'])) return [];
    const paid = { law: c.law.id, true: YES, paid: [PENNY, ANY], d: c.week }, n = count('REPORT', paid);
    return uniq(c.all('REPORT', paid).map((r) => r.about)).filter(resident).map((id) => {
      const his = count('REPORT', { ...paid, about: id });
      return { fills: { count: c.count(n), name: c.name(id), trade: c.role(id), after: c.count(his) },
        when: [...standing(c), c.is(n, '>=', 3), c.is(his, '>=', 2), c.is(minus(n, his), '>=', 1)],
          refs: c.all('REPORT', { ...paid, about: id }), score: c.ask(his) }; }); },

  'smuggling-caption-01': (c) => { const good = duty(c); return !good ? [] : landings(c, unpaid(c, good, { d: c.week })).map((e) => ({
    fills: { name: c.name(e.who), count: c.count(e, 'n'), item: c.good(e, 'good', { many: true }) }, when: standing(c, 'tax'), refs: [e],
      score: e.n })); },

  'smuggling-caption-04': (c) => {
    const good = duty(c) ?? landBan(c); if (!good) return []; const n = distinct('LANDING', byNight(c, good, { d: c.week }), 'who');
    return firstOf(landings(c, byNight(c, good, { d: c.week })),
      (e) => e.who).flatMap((e) => c.all('IDEA', { act: 'nightrun', good, law: c.law.id, who: e.who, d: [c.week[0], e.d] })
      .filter((i) => resident(i.from) && before(i, e) <= 0).map((i) => ({
        fills: { friend: c.name(i.from), name: c.name(e.who), day: c.day(i, 'd'), count: c.count(n) },
        when: [...standing(c, duty(c) ? 'tax' : 'ban'), c.is(n, '>=', 3),
          c.is(minus(distinct('LANDING', { good, declared: NO, d: c.week }, 'who'), n), '==', 0)], refs: [e, i], score: c.ask(n) }))); },

  'smuggling-petition-01': (c) => {
    const good = duty(c), start = began(c); if (!good || !start) return []; const then = [start - 7, start - 1], now = since(c, start);
    return firstOf(landings(c, unpaid(c, good, { d: c.week })), (e) => e.who).map((e) => {
      const was = takings(e.who, then), is = weekly(takings(e.who), now),
        fills = { item: c.good(e, 'good'), before: c.money(was), after: c.money(is) };
      if (fills.before.text === fills.after.text || ![then, now].every((d) => addsUp(c, e.who, good, d))) return null;
      return { fills, when: [...standing(c, 'tax'), c.is(was, '>', 0), c.is(minus(is, was), '>', 0), ...allFrom(c, e.who, good, then),
        ...allFrom(c, e.who, good, now),
          // "never cost me a penny"
          ...[['TAX', 'who'], ['FINE', 'who'], ['FINE', 'payer']]
            .map(([k, by]) => c.is(count(k, { [by]: e.who, law: c.law.id }), '==', 0))],
        refs: [e], people: [e.who], score: c.ask(minus(is, was)) }; }); },

  'smuggling-petition-02': (c) => {
    if (duty(c) !== 'gin' && landBan(c) !== 'gin') return []; const kind = duty(c) ? 'tax' : 'ban';
    // Sunday's load may still be fined on Monday
    return landings(c, byNight(c, 'gin', { d: [c.week[0], c.week[1] - 1] })).flatMap((e) => {
      const x = fineFor(c, e); if (!x) return [];
      return landings(c, (duty(c) ? unpaid : byNight)(c, 'gin', { d: e.d })).filter((o) => o.who !== e.who).map((o) => ({
        fills: { fine: c.money(x.f, 'sum'), day: c.day(e, 'd'), friend: c.name(o.who),
          count: c.words(sum('LANDING', byNight(c, 'gin', { who: o.who, d: e.d }))), item: c.good(o, 'good', { many: true }) },
        when: [...standing(c, kind), ...x.when, c.is(q('FINE', { id: x.f.id }, 'first', 'sum'), '>', 0),
          c.is(count('FINE', { who: o.who, law: c.law.id, d: since(c, e.d) }), '==', 0)],  // "and was not"
        refs: [x.f, o, e], people: [e.who], score: o.n })); }); },

  'smuggling-petition-03': (c) => {
    const good = duty(c); if (!good) return []; const taxed = { law: c.law.id, good, d: c.week },
      sales = { made: good, named: good, d: c.week };
    return uniq(c.all('TAX', taxed).map((e) => e.who)).filter(resident).map((me) => {
      const mine = q('SALE', { ...sales, seller: me }, 'min', 'price'), p = c.ask(mine); if (p === null) return null;
      const less = { ...sales, price: [0, p - PENNY / 2] }, who = uniq(c.all('SALE', less).map((e) => e.seller)).filter(isPerson);
      const n = distinct('SALE', { ...less, seller: [...who, me] }, 'seller');
      return { fills: { cost: c.money(sum('TAX', { ...taxed, who: me }, 'sum')), item: c.good(c.all('TAX', taxed)[0], 'good'),
        count: c.words(n) },
        when: [...standing(c, 'tax'), c.is(distinct('TAX', taxed, 'who'), '==', 1), c.is(sum('TAX', { ...taxed, who: me }, 'sum'), '>', 0),
          c.is(mine, '==', p), c.is(n, '>=', 2)],
        refs: [...c.all('TAX', taxed), ...c.all('SALE', less).slice(0, 3)], people: [me], score: who.length }; }); },

  'smuggling-petition-04': (c) => {
    const good = duty(c); if (!good) return []; const paid = { law: c.law.id, true: YES, paid: [PENNY, ANY], d: [0, c.week[0] - 1] };
    return uniq(c.all('REPORT', paid).map((r) => r.who)).filter(resident).map((me) => {
      const mine = { ...paid, who: me }, n = distinct('REPORT', mine, 'about'), low = q('REPORT', mine, 'min', 'paid');
      return { fills: { count: c.words(n), gain: c.money(low) },
        when: [...standing(c, 'tax'), c.is(n, '>=', 2),
          c.is(minus(count('REPORT', mine), n), '==', 0),  // as many people as reports, and no others
          c.is(minus(count('REPORT', { who: me, law: c.law.id, d: ever(c) }), n), '==', 0),
          c.is(minus(q('REPORT', mine, 'max', 'paid'), low), '==', 0),  // "at {gain} each"
          c.is(count('LANDING', { good, declared: NO, d: c.week }), '==', 0)],  // "This week there were none"
        refs: c.all('REPORT', mine).reverse(), people: [me], score: c.ask(n) }; }); },

  'smuggling-clerk-02': (c) => {
    const good = duty(c), h = c.law.history.at(-1), now = h && draft(c, h.text); if (!good || !now || h.op !== 'amend') return [];
    const [was, is] = [h.oldRules, h.newRules], [a, b] = [was[0]?.amt, is[0]?.amt], rest = (r) => JSON.stringify({ ...r, amt: null });
    if (was.length !== 1 || is.length !== 1 || rest(was[0]) !== rest(is[0])) return [];                          // nothing else is changed
    // "raises"
    if (!a || !b || a.unit !== b.unit || (a.per ?? '') !== (b.per ?? '') || (a.of ?? '') !== (b.of ?? '') || !(b.n > a.n)) return [];
    const then = { made: good, d: [now.e.d - 7, now.eve] }, list = uniq(c.all('SALE', then).map((e) => e.seller)).filter(isPerson);
    const n = distinct('SALE', { ...then, seller: list }, 'seller'),
      paid = distinct('TAX', { law: c.law.id, good, who: list, d: then.d }, 'who');
    return [{ fills: { item: c.good(q('SALE', then, 'first', 'made')), total: c.count(n), count: c.count(paid) },
      when: [...now.when, c.does('tax'), inForce(c, now.eve), c.is(n, '>=', 2), c.is(minus(n, plus(paid, paid)), '>=', 0)],
      refs: [now.e, ...c.all('SALE', then).slice(-3)], score: list.length }]; },

  'smuggling-notice-01': (c) => {
    const good = duty(c); if (!good) return []; const all = { law: c.law.id, d: ever(c) };
    const got = sum('TAX', all, 'sum'), fines = sum('FINE', { ...all, paid: YES }, 'sum'), f = c.all('FINE', { ...all, paid: YES }).at(-1);
    return f ? [{ fills: { item: c.good(f, 'good'), gain: c.money(got), fine: c.money(fines) },
      when: [...standing(c, 'tax'), c.is(fines, '>', 0), c.is(minus(fines, plus(got, got)), '>=', 0)],
        refs: [f, ...c.all('TAX', all).slice(-1)], score: c.ask(fines) }] : []; },
};
const ofLawRef = (c, op) => c.ask(ofLaw(c, { op, d: ever(c) }, 'last'));

const AT_NIGHT = {
  'night-trade-gossip-04': (c) => {
    const start = began(c); if (!start) return []; const then = [start - 7, start - 1];
    // "just {first}": everybody else, 262 people, slept there and then on each of the seven nights
    const alone = (slot) => [c.is(count('SLEEP', { slot, d: then }), '==', 7 * (PEOPLE - 1)),
      c.is(distinct('SLEEP', { slot, d: then }, 'who'), '==', PEOPLE - 1)];
    const quiet = NIGHT.filter((slot) => alone(slot).every(c.holds)); if (!quiet.length) return [];
    const late = c.all('SALE', { d: c.week, slot: [...quiet, -1, -2] })        // two alone would be read as a range
      .filter((e) => resident(e.seller) && plain(e));
    return firstOf(late, (e) => `${e.seller} ${e.slot} ${e.d} ${e.made}`).map((e) => {
      const up = { seller: e.seller, slot: e.slot, d: e.d, made: e.made }, who = shoppers(c, up, [e.seller]), me = who.find(resident);
      if (who.length < 3 || me === undefined) return null;
      const n = buyers({ ...up, buyer: who });
      return { fills: { count: c.words(n), hour: c.hour(e, 'slot'), item: c.good(e, 'made'), first: c.first(e.seller) },
        when: [...nightWork(c, e.seller), inForce(c), asTyped(c), c.is(n, '>=', 3), ...alone(e.slot),
          c.is(count('SLEEP', { who: e.seller, slot: e.slot, d: then }), '==', 0)],
        refs: [e], people: [me], score: c.ask(n) }; }); },

  'night-trade-gossip-09': (c) => {
    const start = began(c); if (!start) return [];
    return firstOf(c.all('SALE', { covert: 1, spot: SHOPS, d: c.week }).filter((e) => resident(e.seller) && plain(e)
      && forbids(c, e, [e.slot])), (e) => `${e.seller} ${e.d} ${e.made}`).map((e) => {
      const back = { seller: e.seller, covert: 1, spot: SHOPS }, n = buyers({ ...back, d: e.d, made: e.made }),
        [me] = customers(c, { ...back, d: e.d, made: e.made }, [e.seller]);
      return me === undefined ? null : { fills: { first: c.first(e.seller), count: c.words(n), day: c.day(e, 'd') },
        when: [...standing(c, 'ban'), ...because(c, e.seller, 'covert', ever(c)), ...sameTrade(c, [e.seller]), c.is(n, '>=', 2),
          c.is(minus(buyers({ ...back, d: e.d }), n), '==', 0),  // all who were at that door, for whatever
          c.is(count('SALE', { seller: e.seller, spot: SHOPS, d: [0, start - 1] }), '>=', 1),  // somebody was counting, and
          c.is(count('SALE', { seller: e.seller, covert: 1, d: [0, start - 1] }), '==', 0)],  // "never knew"
        refs: [e], people: [me], score: c.ask(n) }; }); },

  'night-trade-gossip-12': (c) => firstOf(c.all('SALE', { buyer: LUSK, covert: 1, spot: SHOPS, slot: NIGHT, d: c.week })
    .filter((e) => resident(e.seller) && plain(e) && forbids(c, e, NIGHT) && [4, 5, 6, 7, 8].every((h) => !forbids(c, e, [h]))),
      (e) => `${e.seller} ${e.d} ${e.slot} ${e.made}`).map((e) => {
    const n = sum('SALE', { buyer: LUSK, seller: e.seller, covert: 1, d: e.d, slot: e.slot, made: e.made });
    return { fills: { item: many(c, e), first: c.first(e.seller), hour: c.hour(e, 'slot'), count: c.words(n) },
      when: [...standing(c, 'ban'), ...sameTrade(c, [e.seller]), c.is(n, '>=', 2), ...because(c, e.seller, 'covert', ever(c)),
        c.is(buyers({ seller: e.seller, covert: 1, d: c.week }), '>=', 2)],  // two or more customers
      refs: [e], people: [LUSK], score: c.ask(n) }; }),

  'night-trade-headline-01': (c) => (census(c) ?? []).filter((f) => SHOPS.includes(f.spot) && f.paper === f.purse && resident(f.purse)
    && shuts(c, f, DAYLIGHT))
    .flatMap((f) => daysOf(c.week).map((d) => {
      const at = opening(c, f.id, d); if (!at || daysOf(ALL_DAY).some((h) => open(at.mask, h))
        || (at.slot === TEN && d === c.week[1])) return null;
      const here = { seller: f.purse, spot: f.spot }, served = { ...here, d, slot: at.slot === TEN ? TEN : [at.slot, 2] },
        n = buyers(served), [e] = c.all('SALE', { ...served, slot: at.slot });
      return e ? { fills: { place: c.place(e, 'spot'), name: c.name(f.purse), hour: c.hour(e, 'slot'), count: c.count(n) },
        when: [...standing(c, 'ban'), ...nightWork(c, f.purse), ...ownName(c, f), inside(c, f), ...sameTrade(c, [f.purse]), ...at.when,
          c.is(n, '>=', 2),
          c.is(count('SALE', { seller: f.purse, d, slot: ALL_DAY }), '==', 0),  // "shut all day"
          ...(at.slot === TEN ? [c.is(count('SALE', { seller: f.purse, d: d + 1, slot: [0, 2] }), '==', 0)] : [])],  // and all are counted
        refs: [e, ...c.all('HOURS', { firm: f.id, d })], score: c.ask(n) } : null; })),

  'night-trade-headline-03': (c) => {
    const start = began(c); if (!start) return []; const then = [start - 7, start - 1],
      at = (d, slot) => count('SALE', { spot: IN_TOWN, d, slot });
    const top = (d) => { const n = daysOf([0, 11]).map((h) => c.ask(at(d, h))); return n.indexOf(Math.max(...n)); };
    const now = top(c.week), was = top(then);
    if (!NIGHT.includes(now) || !(was >= 3 && was <= 9)) return [];
    const most = (d, h) => daysOf([0, 11]).filter((x) => x !== h).map((x) => c.is(minus(at(d, h), at(d, x)), '>', 0));
    const hour = (d, h) => c.hour(q('SALE', { spot: IN_TOWN, d, slot: h }, 'first', 'slot'));
    return [{ fills: { hour: hour(c.week, now), law: c.typed(), before: hour(then, was) },
      when: [inForce(c), asTyped(c), c.is(count('WHY', { act: ['shift', 'covert'], law: c.law.id, change: null, d: ever(c) }), '>=', 1),
        ...most(c.week, now), ...most(then, was)],
      refs: c.all('SALE', { spot: IN_TOWN, d: c.week, slot: now }).slice(0, 5), score: c.ask(at(c.week, now)) }]; },

  'night-trade-headline-04': (c) => c.all('REPORT', { law: c.law.id, true: YES, d: c.week }).filter((r) => resident(r.who)
    && resident(r.about)).map((r) => {
    const e = c.all('SALE', { seller: r.about, buyer: r.who, slot: NIGHT, n: 1, d: [r.d - 6, r.d] })
      .filter((x) => plain(x) && before(x, r) < 0 && forbids(c, x, [x.slot], ['sell', 'operate'])
        && c.law.laws.every((l) => l.when && l.on.verb.every((v) => ['sell', 'swap', 'buy', 'operate'].includes(v))))
      .at(-1); if (!e) return null;
    return { fills: { name: c.name(r.who), friend: c.name(r.about), item: c.good(e, 'made', { a: true }), hour: c.hour(e, 'slot'),
      cost: c.money(e, 'price') },
      when: [...standing(c, 'ban'), ...sameTrade(c, [r.about]), c.is(ofLaw(c, { op: 'start', d: [0, e.d] }, 'count'), '>=', 1),
        c.is(buyers({ seller: r.about, slot: NIGHT, d: [r.d - 6, r.d] }), '>=', 2), c.is(cell(e, 'price'), '>=', PENNY)],
      refs: [r, e], score: 1 }; }),

  'night-trade-caption-03': (c) => {
    const start = began(c); if (start === null) return [];
    return firstOf(c.all('SALE', { slot: NIGHT, d: c.week }).filter((e) => resident(e.seller)
      && forbids(c, e, DAYLIGHT, ['sell', 'operate'])), (e) => `${e.seller} ${e.d} ${e.slot}`).map((e) => ({
      fills: { name: c.name(e.seller), hour: c.hour(e, 'slot') },
      when: [...standing(c, 'ban'), ...sameTrade(c, [e.seller]), ...nightWork(c, e.seller),
        c.is(buyers({ seller: e.seller, d: e.d, slot: e.slot }), '>=', 2),
        c.is(count('SALE', { seller: e.seller, slot: ALL_DAY, d: since(c, start) }), '==', 0)],  // "nothing by day"
      refs: [e], score: c.ask(buyers({ seller: e.seller, d: e.d, slot: e.slot })) })); },

  'night-trade-caption-04': (c) => (census(c) ?? []).filter((f) => SHOPS.includes(f.spot) && f.paper === f.purse && resident(f.purse))
    .flatMap((f) => firstOf(c.all('SALE', { seller: f.purse, spot: f.spot, covert: 1, d: c.week }),
      (e) => `${e.d} ${e.slot}`).filter((e) => shuts(c, f, [e.slot])).map((e) => {
      const mask = c.ask(maskOf(f.id, e.d)); if (mask === null || open(mask, e.slot)) return null;
      return { fills: { name: c.name(f.purse) },
        when: [...standing(c, 'ban'), ...ownName(c, f), inside(c, f), ...sameTrade(c, [f.purse]),
          ...because(c, f.purse, ['shift', 'covert'], ever(c)),
          c.is(maskOf(f.id, e.d), '==', mask), c.is(buyers({ seller: f.purse, covert: 1, d: e.d, slot: e.slot }), '>=', 2),
          c.is(count('SALE', { seller: f.purse, spot: f.spot, covert: 0, d: e.d, slot: e.slot }), '==', 0)],  // none by the front
        refs: [e, ...c.all('HOURS', { firm: f.id, d: e.d })], score: c.ask(buyers({ seller: f.purse, covert: 1, d: e.d, slot: e.slot })) };
          })),

  // The hour is that of a sale, because HOURS holds only a mask. The mask proves that this was the opening hour.
  'night-trade-petition-02': (c) => {
    const start = began(c); if (!start) return []; const then = [start - 7, start - 1];
    return (census(c) ?? []).filter((f) => SHOPS.includes(f.kind.spot) && f.paper === f.purse && resident(f.purse)).map((f) => {
      const at = opening(c, f.id, c.week[1]), e = at && c.all('SALE', { seller: f.purse, d: c.week[1], slot: at.slot })[0];
      if (!e) return null;
      const eve = maskOf(f.id, start - 1), old = c.ask(eve); if (old === null || open(old, at.slot)) return null;
      const more = minus(takings(f.purse, c.week), takings(f.purse, then));
      return { fills: { hour: c.hour(e, 'slot'), gain: c.money(more) },
        // "has me opening": it was shut at that hour before
        when: [inForce(c), asTyped(c), c.is(eve, '==', old), ...because(c, f.purse, 'shift', ever(c)), ...ownName(c, f),
          ...at.when, c.is(more, '>=', 4),  // two shillings
          c.is(count('INCOME', { who: f.purse, source: 'takings', d: then }), '>=', 1),
          c.is(buyers({ seller: f.purse, d: c.week[1], slot: NIGHT }), '>=', 2)],
        refs: [...c.all('HOURS', { firm: f.id, d: c.week[1] }), e], people: [f.purse], score: c.ask(more) }; }); },
};

/** Nothing can be said without a law and a week. Whatever a condition rules out is gone before paper.js sees it. */
const ready = (make) => (c) => (c.law && c.week ? compact(make(c)).filter((x) => x.when.every(c.holds)) : []);
export default Object.fromEntries(Object.entries({ ...LEAVING, ...SMUGGLING, ...AT_NIGHT }).map(([id, make]) => [id, ready(make)]));
