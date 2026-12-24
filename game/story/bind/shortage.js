// Binders for lab/writing/shortage.json: hoarding, queues and hunger. Each finds every way its line is true in one week (CONTRACTS 8.3).
// Called by story/paper.js with the c of story/claims.js. The English condition of a line: node tools/pack-lines.mjs --show <id>
//
// WHEN A LINE SPEAKS. A line knows no hour of its own, so all of them speak as their week closes. "Today" and "now" are
// c.week[1], the Sunday; "last night" is that Sunday's supper. hunger-10 also says "this morning", so its night is the one before.
// WHAT A RECORD CANNOT BE ASKED. No query looks inside QUEUE.order or INSPECT.items. Who stood where is read from the whole record,
// which is in refs; every number still comes from a query, and crowd() counts a queue from SALE and QUEUE.turnedAway.
import { FIRMS, GOODS, RECIPES, ROUGH, TOWN } from '../../sim/data.js';
import { OBJ } from '../../clerk/words.js';
import { ROSTER } from '../../data/roster.js';

/** SUNSET is the hour the clerk reads for the word. */
const MANY = 1e9, EVENING = 11, SUNSET = 20, BAKERY = 10, SHIP = -2, HECTOR = 8;
const FOLK = Array.from({ length: 203 }, (_, i) => i), HOMES = [1, 2, 3, 4, 5, 6, 18], STALLS = [7, 8, ...HOMES];
const FOODS = Object.keys(GOODS).filter((g) => GOODS[g].food), SPOILS = ['bread', 'cake', 'fish'];
const resident = (id) => id >= 0 && id < FOLK.length, STRANGERS = Array.from({ length: 60 }, (_, i) => 203 + i);
const near = (a, b) => Math.abs(a - b) < 1e-4;
/** A stock of 3.4 loaves is three loaves to a customer. One of 3.7 would print as four, and one of 0.3 as "less than one". */
const clean = (x) => x === 0 || (x >= 0.5 && Math.floor(x + 1e-4) === Math.round(x));
const unique = (list) => [...new Set(list)];
const by = (list, key) => { const m = new Map();
  for (const x of list) { const k = key(x); if (m.has(k)) m.get(k).push(x); else m.set(k, [x]); }
  return [...m.values()]; };
const size = (rows) => rows.reduce((s, e) => s + e.n, 0);
const biggest = (list, n = 5) => [...list].sort((a, b) => size(b) - size(a)).slice(0, n);

// ---- queries ----------------------------------------------------------------------------------------------------------
const q = (k, where, get = 'count', of) => (of === undefined ? { k, where, get } : { k, where, get, of });
const sum = (k, where, of = 'n') => q(k, where, 'sum', of);
const minus = (a, b) => ({ get: 'minus', a, b }), over = (a, b) => ({ get: 'over', a, b });
const plus = (...list) => list.reduce((a, b) => ({ get: 'plus', a, b }));
/** The query language has no "times", so a is divided by one over b. b may not be nought. */
const times = (a, b) => over(a, over(over(b, b), b));
/** One field of one record. */
const its = (e, of) => q(e.k, e.ref ? { week: Number(e.ref.split(':')[1]), id: e.id } : { id: e.id }, 'first', of);
/** Two numbers in `where` are a range, except for people and places. This keeps two of them a list. */
const listed = (list) => (list.length === 2 ? [...list, list[1]] : list);
const hold = (who, good, d) => sum('HOLD', { who, good, d, s: EVENING });
const bought = (buyer, made, d, more) => sum('SALE', { buyer, made, d, ...more });
const sold = (seller, made, d, more) => sum('SALE', { seller, made, d, ...more });
const last = (c) => c.week[1];
const days = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const week = (c) => days(...c.week), within = (c, d) => d !== null && d >= c.week[0] && d <= c.week[1];

// ---- suppers ----------------------------------------------------------------------------------------------------------
/** Nobody in town missed supper on these days, and somebody was counting on each. */
const fed = (c, ...on) => unique(on).flatMap((d) => [c.is(q('SUPPER', { d }), '>=', 1), c.is(q('SUPPER', { d, ate: 0 }), '==', 0)]);
/** The whole family of hunger: two people or more went without that night. */
const hungry = (c, d) => c.is(q('SUPPER', { d, ate: 0 }), '>=', 2);

/** Suppers from a friend's store on those days, by people who had none the night before. */
function missedThenFed(c, d) {
  const none = new Set(c.all('SUPPER', { d: [c.week[0] - 1, last(c)], ate: 0 }).map((e) => `${e.who}|${e.d + 1}`));
  return c.all('SUPPER', { d, ate: 1, from: 'friend', who: FOLK }).filter((e) => resident(e.giver) && none.has(`${e.who}|${e.d}`));
}

// ---- the law ----------------------------------------------------------------------------------------------------------
const ENDED = ['repeal', 'expire', 'suspend'];
const lastOp = (law, d) => q('LAW', { law, d: [0, d] }, 'last', 'op');
const inForce = (c, d) => [c.is(q('LAW', { law: c.law.id, op: 'start', d: [0, d] }), '>=', 1),
  ...ENDED.map((op) => c.is(lastOp(c.law.id, d), '!=', op))];
const throughout = (c, from, to) => [...inForce(c, from), c.is(q('LAW', { law: c.law.id, op: ENDED, d: [from, to] }), '==', 0)];
const begun = (c) => c.ask(q('LAW', { law: c.law.id, op: 'start', d: [0, last(c)] }, 'last', 'd'));
const repealed = (c) => c.all('LAW', { law: c.law.id, op: 'repeal', d: c.week }).at(-1) ?? null;
/** The rules as they stood that week. The book knows them as they are today, and keeps the old ones in its history. */
function rulesOf(c) {
  if (!c.law) return [];
  const now = c.ask({ get: 'term', where: { d: last(c) }, of: 'week' }), old = (c.law.history ?? []).filter((h) => h.oldRules?.length);
  return old.find((h) => h.week > now)?.oldRules ?? (c.law.rules.length ? c.law.rules : old.at(-1)?.oldRules ?? []);
}
/** The law still says what was typed, and has been about the same thing since it began. c.typed() gives its first words for good. */
const asWritten = (c) => c.is(q('LAW', { law: c.law.id, op: 'amend', d: [0, last(c)] }), '==', 0);
const goodsOf = (rule) => [rule.obj ?? []].flat().flatMap((o) => OBJ[o]?.goods ?? []);
const NARROW = ['who', 'is', 'to', 'at', 'when', 'if', 'after', 'unless', 'that'];
/** For everybody, everywhere, always. `but` names what may be narrower. */
const forAll = (r, ...but) => NARROW.every((k) => r[k] === undefined || but.includes(k) || (k === 'who' && `${r.who}` === 'everyone'))
  && [undefined, 'person'].includes(r.amt?.each);
const limitsBuying = (r) => (r.do === 'ration' || (r.do === 'cap' && r.act === 'buy')) && r.amt?.unit === 'item';
const limitsKeeping = (r) => r.do === 'cap' && ['own', 'hoard'].includes(r.act) && r.amt?.unit === 'item';
const capsPrice = (r) => r.do === 'cap' && ['sell', 'buy'].includes(r.act) && ['coin', 'sixpence', 'pct'].includes(r.amt?.unit)
  && [undefined, 'item'].includes(r.amt.per);                                               // four shillings a week is no price
/** Any figure for how many, whoever it binds: what one may buy, sell or keep. */
const countsOut = (r) => r.amt?.unit === 'item' && goodsOf(r).includes('bread');
/** Everything the law says of this good passes the test, so a fine under it can be for nothing else. */
const only = (c, good, test) => rulesOf(c).every((r) => test(r) || !(goodsOf(r).includes(good) || [r.obj].flat().includes('goods')));
/** The law rations bread, and has no word about any other food. */
const onlyBread = (c) => rulesOf(c).some((r) => ration(r) && goodsOf(r).includes('bread')) && rulesOf(c).every((r) =>
  !goodsOf(r).some((g) => g !== 'bread' && (GOODS[g].food || limitsBuying(r))) && ![r.obj].flat().includes('goods'));
const ration = (r) => r.do === 'ration' && limitsBuying(r) && forAll(r);
const mealTicket = (r) => ration(r) && r.amt.per === 'day';
const breadCap = (r) => capsPrice(r) && goodsOf(r).includes('bread') && forAll(r, 'who') && (r.act === 'sell' || forAll(r))
  && ['', 'everyone', 'baker'].includes(`${r.who ?? ''}`);
const byWord = (c, word) => word.test(c.law.typed ?? '');
const fromSunset = (c) => (r) => limitsBuying(r) && forAll(r, 'when') && r.when?.hours?.[0] === SUNSET
  && Object.keys(r.when).length === 1 && byWord(c, /\b(sunset|sundown|dusk)\b/i);
/** Every rule of the law that passes the test, with each good it is about. */
const cases = (c, test) => rulesOf(c).filter(test).flatMap((rule) => goodsOf(rule).map((good) => ({ rule, good })));
const onBread = (c) => rulesOf(c).some((r) => goodsOf(r).includes('bread'));
/** The figure in a rule, in engine units, as the log has it that day: { n, when }, or null. */
function figure(c, { amt }, d) {
  const said = q('LAW', { law: c.law.id, d: [0, d] }, 'last', 'amounts'), list = c.ask(said); if (!Array.isArray(list)) return null;
  const want = amt.unit === 'coin' ? amt.n * 2 : amt.unit === 'pct' ? (list.length === 1 ? list[0] : NaN) : amt.n;
  const n = list.find((x) => near(x, want)); return n === undefined ? null : { n, when: [c.is(said, 'has', n)] };
}
/** Every cap on the price of bread in force that day, as { a, when }: a is the highest lawful price. */
const breadCaps = (c, d, test = breadCap) => rulesOf(c).filter(test).flatMap((rule) => {
  const f = figure(c, rule, d); return f ? [{ a: f.n, when: [c.does('cap'), ...inForce(c, d), ...f.when] }] : []; });
/** Somebody's asking price for bread that is the lawful one. The latest of those days. */
function lawful(c, a, from, to) {
  const e = c.all('PRICE', { made: 'bread', named: 'bread', d: [from, to], seller: FOLK }).findLast((p) => near(p.price, a));
  return e ? { e, q: its(e, 'price'), when: [c.is(its(e, 'price'), '==', a)] } : null;
}
/** No other law of these kinds is in force. Another law's goods are not in the log, so any such law is one too many. */
function noOther(c, d, kinds) {
  const when = [];
  for (const law of unique(c.all('LAW', { d: [0, d] }).map((e) => e.law))) {
    if (law === c.law.id) continue;
    const op = c.ask(lastOp(law, d)), does = c.ask(q('LAW', { law, d: [0, d] }, 'last', 'do'));
    if (does && !does.some((k) => kinds.includes(k))) continue;
    if (!ENDED.includes(op)) return null;
    when.push(c.is(lastOp(law, d), '==', op)); }
  return when;
}

// ---- people, homes, shops ---------------------------------------------------------------------------------------------
/** What each resident bought of one good: [[row, ...], ...], one list for each buyer and day, or as `key` says. The biggest will do. */
const purses = (c, where, key = (e) => `${e.buyer}|${e.d}`, most = 40) =>
  biggest(by(c.all('SALE', where).filter((e) => resident(e.buyer)), key), most);
const keepers = (c, good, d, least) =>
  biggest(c.all('HOLD', { good, d, s: EVENING }).filter((e) => resident(e.who) && e.n >= least).map((e) => [e]));
/** The home somebody lived in on that day, and the proof that the record is its latest. */
function homeOf(c, who, d) {
  const e = c.all('HOUSE', { folk: who, d: [0, d] }).at(-1);
  return e ? { e, folk: e.folk, when: [c.is(q('HOUSE', { home: e.home, d: [0, d] }, 'last', 'id'), '==', e.id)] } : null;
}
/** No firm of theirs has any of these. HOLD is what people keep themselves: what stands in their shop is not in it. */
function noShop(c, who, goods) {
  const kind = ROSTER[who].owner && FIRMS.find((k) => k.trade === ROSTER[who].trade), own = RECIPES.filter((x) => x.tool === kind?.tool);
  if (own.some((x) => goods.includes(x.out) || Object.keys(x.ins).some((g) => goods.includes(g)))) return null;
  return [c.is(q('FIRM', { purse: who }), '==', 0), c.is(q('FIRM', { paper: who }), '==', 0)];
}
/** Two sums that print the same are no rise and no fall: prices move by parts of a penny. */
const apart = (c, a, b) => c.money(a).text !== c.money(b).text;
const wentWithout = (c, folk, d) => c.is(q('SUPPER', { d, who: folk, ate: 0 }), '==', folk.length);
/** No loaf was made in town on those days, in a bakery or in anybody's kitchen, and the town's food was counted on each. */
const noBaking = (c, from, to) => [c.is(q('LARDER', { d: [from, to] }, 'distinct', 'd'), '==', to - from + 1),
  c.is(sum('LARDER', { food: 'bread', d: [from, to] }, 'made'), '==', 0)];
const loaves = (d, more) => ({ good: 'bread', d, ...more });                                   // STOCK rows for bread are the bakeries
/** Every bakery had sold out by that hour, and baked no more. */
function allSoldOut(c, d, by = EVENING) {
  const n = c.ask(q('STOCK', loaves(d)));
  return [c.is(q('STOCK', loaves(d)), '>=', 1), c.is(q('STOCK', loaves(d, { soldOutSlot: [0, by] })), '==', n),
    c.is(q('STOCK', loaves(d, { close: [1, MANY] })), '==', 0)];
}

// ---- queues -----------------------------------------------------------------------------------------------------------
/** Everything sold in bakeries, by day and hour. Found once for each c: a town has some thousands of these. */
function overCounters(c, d, slot) {
  if (!c.counters) { c.counters = new Map();
    for (const e of c.all('SALE', { spot: BAKERY })) { const k = `${e.d}|${e.slot}`; if (c.counters.has(k)) c.counters.get(k).push(e);
      else c.counters.set(k, [e]); } }
  return c.counters.get(`${d}|${slot}`) ?? [];
}
const queues = (c, d, more) => c.all('QUEUE', { spot: BAKERY, d, ...more }).filter((e) => Array.isArray(e.order)
  && Array.isArray(e.turnedAway));
const inLine = (e) => unique([...e.order.map((o) => o.who), ...e.turnedAway]);
const outside = (e) => unique(e.order.filter((o) => o.since < e.s).map((o) => o.who));              // waiting before the doors opened
const opensDay = (c, e) => !c.all('QUEUE', { firm: e.firm, d: e.d }).some((x) => x.s < e.s);
/** How many of these people stood in these queues of one day. Those served are counted by what they bought, the others one by one. */
function crowd(c, es, ids) {
  const [{ d }] = es, shop = { d, spot: BAKERY, slot: listed(es.map((e) => e.s)) },
    got = new Set(es.flatMap((e) => overCounters(c, d, e.s)).map((e) => e.buyer));
  const served = ids.filter((id) => got.has(id)), rest = ids.filter((id) => !got.has(id)), id = es.map((e) => e.id);
  if (!ids.length || !rest.every((who) => es.some((e) => e.turnedAway.includes(who)))) return null;
  return plus(...(served.length ? [q('SALE', { ...shop, buyer: served }, 'distinct', 'buyer')] : []),
    ...rest.map((who) => q('QUEUE', { id, turnedAway: who }, 'distinct', 'spot')));
}
/** The whole family of queues: three people or more were waiting. */
function busy(c, d, e = null) {
  const at = e ?? queues(c, d).sort((x, y) => inLine(y).length - inLine(x).length)[0], n = at && crowd(c, [at], inLine(at));
  return n ? [c.is(n, '>=', 3)] : null;
}
/** One sale across that counter in those two hours, if all who were served had the same baker. */
function counter(c, e) {
  const who = e.order.filter((o) => o.got > 0).map((o) => o.who); if (!who.length) return null;
  const rows = overCounters(c, e.d, e.s).filter((r) => r.made === 'bread' && who.includes(r.buyer));
  return unique(rows.map((r) => r.seller)).length === 1 ? rows[0] : null;
}
/** Whose bakery it is: whoever has been its seller at every queue on record. */
function bakerOf(c, firm) {
  const rows = queues(c, [0, last(c)], { firm }).map((e) => counter(c, e)).filter(Boolean), r = rows.at(-1);
  if (!r || !resident(r.seller) || rows.some((x) => x.seller !== r.seller)) return null;
  return { who: r.seller, when: [c.is(its(r, 'seller'), '==', r.seller)], e: r };
}
/** Who had the last loaves of a bakery that day, in one visit, and who stood next in line. */
const lastLoaves = (c) => queues(c, c.week).flatMap((e) => {
  const i = e.order.findLastIndex((o) => o.got > 0), who = e.order[i]?.who, next = e.order[i + 1]?.who, sale = counter(c, e);
  if (!sale || !resident(who) || !resident(next) || who === next) return [];
  const shop = { seller: sale.seller, made: 'bread', spot: BAKERY, d: e.d }, all = c.all('SALE', shop);
  const rows = all.slice(all.findLastIndex((r) => r.buyer !== who || r.slot !== e.s) + 1); if (!rows.length) return [];
  // A ration turns people away too, so the shelf itself must have been empty.
  const bare = loaves(e.d, { firm: e.firm, soldOutSlot: e.s, close: [0, 0.99] });
  const when = [c.is(q('SALE', shop, 'last', 'buyer'), '==', who), c.is(q('SALE', shop, 'last', 'slot'), '==', e.s),
    c.is(q('STOCK', bare), '==', 1),
    c.is(sum('SALE', { ...shop, buyer: who, slot: e.s }), '==', size(rows))];             // and none of it earlier in that hour
  return [{ e, who, next, rows, when, took: { ...shop, buyer: who, slot: e.s } }]; });
const leftEmpty = (c, e, who) => c.is(q('QUEUE', { id: e.id, turnedAway: who }), '==', 1);
/** A bakery under a price cap as it opens, with fewer loaves than people outside. */
const openings = (c) => queues(c, c.week).flatMap((e) => {
  const ids = outside(e), n = crowd(c, [e], ids), sale = counter(c, e), stock = c.all('STOCK', loaves(e.d, { firm: e.firm })).at(-1);
  if (!n || !sale || !stock || !clean(stock.open) || !opensDay(c, e)) return [];
  return breadCaps(c, e.d).map(({ a, when }) => ({ e, n, sale, stock, score: ids.length, when: [...when, c.is(its(sale, 'price'), '==', a),
    c.is(its(stock, 'open'), '>=', 2), c.is(minus(n, its(stock, 'open')), '>', 0), ...fed(c, e.d)] })); });

// ---- prices -----------------------------------------------------------------------------------------------------------
/** What a resident paid before a cap began, and what the cap has made of it on the day `now`. */
const dearer = (c, from, now) => cases(c, (r) => capsPrice(r) && forAll(r)).flatMap(({ rule, good }) => {
  const start = begun(c), f = figure(c, rule, now), asked = q('PRICE', { made: good, d: now, seller: FOLK }, 'max', 'price');
  if (!f || !within(c, start)) return [];
  const first = c.all('PRICE', { made: good, d: now, seller: FOLK })[0]; if (!first) return [];
  // "Has brought it down": it had not come down before.
  const eve = q('PRICE', { made: good, d: start - 1, seller: FOLK }, 'min', 'price');
  return purses(c, { made: good, named: good, d: [start - from, start - 1], seller: FOLK },
    (e) => `${e.buyer}|${e.d}|${e.price}`).map((rows) => {
    const [e] = rows, n = bought(e.buyer, good, e.d, { price: e.price }); if (!apart(c, its(e, 'price'), asked)) return null;
    return { e, rows, good, n, asked, start, first, when: [c.does('cap'), ...inForce(c, now), ...f.when, c.is(n, '>=', 4),
      c.is(asked, '==', f.n), c.is(minus(its(e, 'price'), asked), '>', 0), c.is(eve, '>', f.n),
      c.is(q('PRICE', asked.where, 'min', 'price'), '==', f.n)] }; }).filter(Boolean); });
/** What somebody could have paid with that day. MONEY is counted at breakfast, so whatever came in after it is added. */
const means = (who, d) => plus(q('MONEY', { who, d }, 'max', 'coins'), sum('INCOME', { who, d, sum: [0, MANY] }, 'sum'));
/** The ship's price is in PRICE too: what it pays, which is about half. */
const cheapest = (d) => q('PRICE', { made: 'bread', d, seller: FOLK }, 'min', 'price');
/** A loaf costs more on day d than on any day of the week before. */
function risen(c, d, form) {
  const sunday = c.week[0] - 1, before = c.money(cheapest(sunday), form), after = c.money(cheapest(d), form), price = c.ask(cheapest(d));
  if (price === null || before.text === after.text) return null;
  return { before, after, price,
    when: [c.is(q('PRICE', { made: 'bread', d: [sunday - 6, sunday], seller: FOLK }, 'max', 'price'), '<', price)] };
}
/** The last day any bakery baked, and what a loaf cost to make on it. A weekday can only name one of the last six days. */
const cheapSince = (c, d, a, more = {}) => c.is(q('MAKE', { good: 'bread', d: [d, last(c)], unitCost: [0, a + 1e-4], ...more }), '==', 0);
function lastBaked(c, more = {}) {
  const baked = { good: 'bread', n: [0.01, MANY], ...more }, day = q('MAKE', { ...baked, d: [0, last(c)] }, 'last', 'd'), d = c.ask(day);
  return d === null ? null : { d, day, cost: q('MAKE', { ...baked, d }, 'min', 'unitCost'), refs: c.all('MAKE', { ...baked, d }),
    when: [c.is(day, '<=', last(c) - 2), c.is(day, '>=', last(c) - 6)] };
}
/** Homes on one street where nobody at all had supper last night. */
function bareHomes(c) {
  const d = last(c), missed = new Set(c.all('SUPPER', { d, ate: 0 }).map((e) => e.who)), now = new Map(), street = new Map();
  for (const e of c.all('HOUSE', { d: [0, d] })) if (e.home !== undefined) now.set(e.home, e);
  for (const e of c.all('STREET')) street.set(e.home, e.street);
  const bare = [...now.values()].filter((e) => e.folk?.length && e.folk.every((who) => missed.has(who)) && street.has(e.home));
  return by(bare, (e) => street.get(e.home)).map((homes) => {
    const home = homes.map((e) => e.home), at = { street: street.get(home[0]), home }, n = q('STREET', at, 'distinct', 'home');
    return { n, place: c.place(q('STREET', at, 'first', 'street'), { at: true }), refs: homes, score: homes.length,
      when: [c.is(n, '>=', 2), hungry(c, d), ...homes.flatMap((e) => [wentWithout(c, e.folk, d),
        c.is(q('HOUSE', { home: e.home, d: [0, d] }, 'last', 'id'), '==', e.id)])] }; });
}
const SPOKEN = { speech: true }, PLURAL = { many: true }, SHORT = { short: true };

/** Lines that cannot be proved, and why. */
export const DROPPED = {
  'hoarding-13': 'laws are sealed and begin on the same Monday, so the log never holds a ration that is still coming',
  'hunger-21': 'RERUN measures coin and sleep, never suppers, so who would have eaten without the law is unknown' };

const LINES = {
  // ---- hoarding -------------------------------------------------------------------------------------------------------
  'hoarding-02': (c) => cases(c, ration).filter((x) => x.good === 'bread').flatMap(() => {
    const d = begun(c); if (!within(c, d)) return [];
    return purses(c, { made: 'bread', d }).map((rows) => {
      const who = rows[0].buyer, n = bought(who, 'bread', d), home = homeOf(c, who, d); if (!home) return null;
      return { fills: { first: c.first(who), count: c.words(n) }, refs: [rows[0], home.e], score: size(rows),
        when: [c.does('ration'), ...inForce(c, d), c.is(n, '>=', 5), ...home.when,
          c.is(q('HOUSE', { id: home.e.id, folk: [...FOLK, ...STRANGERS].filter((x) => x !== who) }), '==', 0), ...fed(c, d)] }; }); }),

  // "All bought while there was": nothing in the house when the law began, and every evening since explained by what was bought and sold.
  'hoarding-06': (c) => cases(c, (r) => limitsBuying(r) && forAll(r)).flatMap(({ rule, good }) => {
    const end = repealed(c), from = begun(c), to = last(c),
      others = noOther(c, to, ['ration', 'cap', 'ban', 'license']); if (!end || !others) return [];
    return keepers(c, good, to, 5).map(([e]) =>
      ({ score: e.n, refs: [e, end, ...c.all('SALE', { buyer: e.who, made: good, d: [from, end.d] })],
      fills: { first: c.first(e.who), count: c.words(hold(e.who, good, to)), item: c.good(e, 'good', PLURAL) },
      when: [c.does(rule.do), ...inForce(c, from), c.is(lastOp(c.law.id, to), '==', 'repeal'), ...others,
        // no births, catches or loans either: one born and one eaten on the same day leave the evening's figure as it was
        ...['born', 'caught', 'stolen'].map((how) => c.is(sum('SOURCE', { who: e.who, good, d: [from, to] }, how), '==', 0)),
        c.is(q('LEND', { to: e.who, good, d: [from, to] }), '==', 0), c.is(q('SUPPER', { giver: e.who, good, d: [from, to] }), '==', 0),
        asWritten(c), c.is(q('LAW', { law: c.law.id, op: 'suspend' }), '==', 0), c.is(hold(e.who, good, to), '>=', 5),
          c.is(hold(e.who, good, from - 1), '==', 0),
        c.is(q('HOLD', { good, d: [from - 1, to], s: EVENING }, 'distinct', 'd'), '==', to - from + 2),
        ...days(from, to).map((d) => c.is(minus(minus(hold(e.who, good, d), hold(e.who, good, d - 1)),
          minus(bought(e.who, good, d), sold(e.who, good, d))), '==', 0)),
        c.is(bought(e.who, good, [end.d, to]), '==', 0), ...fed(c, to)] })); }),

  'hoarding-07': (c) => {
    if (!onlyBread(c)) return [];
    return FOODS.filter((g) => g !== 'bread').flatMap((good) => purses(c, { made: good, named: good, d: c.week }).map((rows) => {
      const [e] = rows, n = bought(e.buyer, good, e.d, { named: good }); if (size(rows) < 4) return null;
      return { fills: { first: c.first(e.buyer), day: c.day(e, 'd'), count: c.words(n), item: c.good(e, 'made', PLURAL) },
        refs: rows, score: size(rows),
        when: [c.does('ration'), ...inForce(c, e.d), c.is(bought(e.buyer, 'bread', e.d), '==', 0), c.is(n, '>=', 4), ...fed(c, e.d)] }; }));
          },

  // "Exactly that": the law is one figure for one thing. "Left over": no more than he has bought by it.
  'hoarding-10': (c) => (rulesOf(c).length === 1 && goodsOf(rulesOf(c)[0]).length === 1
    ? cases(c, mealTicket) : []).flatMap(({ rule, good }) => {
    const to = last(c), f = figure(c, rule, to), start = begun(c), day = (d) => bought(HECTOR, good, d);
    if (!f || start === null) return [];
    let from = to + 1; while (from > start && near(c.ask(day(from - 1)), f.n)) from--;
    const run = { buyer: HECTOR, made: good, d: [from, to] }, n = q('SALE', run, 'distinct', 'd'), left = hold(HECTOR, good, to);
    const [e] = c.all('HOLD', { who: HECTOR, good, d: to, s: EVENING }); if (!e || from > to) return [];
    return [{ fills: { law: c.typed(), count: c.words(n), total: c.words(left), item: c.good(e, 'good', PLURAL) },
      refs: [e, ...c.all('SALE', run)],
      people: [HECTOR], score: to - from + 1, when: [c.does('ration'), ...throughout(c, from, to), ...f.when,
        asWritten(c),
        c.is(n, '>=', 3), c.is(left, '>=', 4), c.is(minus(sum('SALE', run), left), '>=', 0),
        ...days(from, to).map((d) => c.is(day(d), '==', f.n)), ...fed(c, to)] }]; }),

  'hoarding-12': (c) => cases(c, (r) => r.do === 'cap' && r.act === 'sell' && r.amt?.unit === 'item' && forAll(r, 'who', 'at')
    && (`${r.who}` === 'shopkeeper' || `${r.at}` === 'shop')).filter((x) => !SPOILS.includes(x.good)
    && only(c, x.good, (r) => r.act === 'sell' && (`${r.who}` === 'shopkeeper' || `${r.at}` === 'shop'))).flatMap(({ rule, good }) =>
    purses(c, { made: good, seller: SHIP, d: c.week }).map((rows) => {
      const [e] = rows, n = bought(e.buyer, good, e.d, { seller: SHIP }), f = figure(c, rule, e.d),
        others = noOther(c, e.d, ['ration', 'cap']); if (!f || !others) return null;
      return { fills: { first: c.first(e.buyer), day: c.day(e, 'd'), count: c.words(n),
        item: c.good(e, 'made', PLURAL) }, score: size(rows),
        refs: [...rows, ...c.all('SHIP', { d: e.d })], when: [c.does('cap'), ...inForce(c, e.d), ...f.when,
          c.is(q('SHIP', { d: e.d }), '>=', 1), ...others,
          c.is(hold(e.buyer, good, e.d), '>=', c.ask(n)),                                     // "walked home with": not for a firm's store
          c.is(n, '>=', 4), c.is(n, '>', f.n), ...fed(c, e.d)] }; })),

  // How many were over the limit is what was held the evening before, less the limit. The same number must be what was sold.
  'hoarding-14': (c) => cases(c, (r) => limitsKeeping(r) && forAll(r))
    .filter((x) => only(c, x.good, limitsKeeping)).flatMap(({ rule, good }) =>
    c.all('FINE', { law: c.law.id, good, d: c.week }).filter((e) => resident(e.who)).map((e) => {
      const f = figure(c, rule, e.d), had = hold(e.who, good, e.d - 1), extra = f && c.ask(had) - f.n; if (!f || extra < 2) return null;
      const later = c.all('SALE', { seller: e.who, made: good, d: [e.d, last(c)], spot: STALLS })
        .filter((r) => r.d > e.d || r.slot > e.s), rows = [];
      while (size(rows) < extra && later.length) rows.push(later.shift());
      if (!rows.length) return null;
      const n = plus(...rows.map((r) => its(r, 'n'))), gain = plus(...rows.map((r) => times(its(r, 'n'), its(r, 'price')))),
        early = { slot: [0, e.s] }; if (!apart(c, gain, its(e, 'sum'))) return null;
      return { fills: { first: c.first(e.who), fine: c.money(e, 'sum', SPOKEN), count: c.words(n), item: c.good(e, 'good', PLURAL),
        gain: c.money(gain, SPOKEN) },
        refs: [e, ...rows], score: extra, when: [c.does('cap'), ...inForce(c, e.d), ...f.when, c.is(n, '>=', 2),
          c.is(had, '==', f.n + c.ask(n)),
          c.is(q('SALE', { d: e.d }), '>=', 1), c.is(bought(e.who, good, e.d, early), '==', 0),
            c.is(sold(e.who, good, e.d, early), '==', 0),
          c.is(minus(minus(hold(e.who, good, e.d), had), minus(bought(e.who, good, e.d), sold(e.who, good, e.d))), '==', 0),
          c.is(minus(gain, its(e, 'sum')), '>', 0), ...fed(c, e.d, rows.at(-1).d)] }; })),

  'hoarding-16': (c) => cases(c, fromSunset(c)).flatMap(({ rule, good }) => {
    const d = begun(c); if (!within(c, d)) return [];
    const before = days(1, Math.floor(d / 7)).map((k) => d - 7 * k).filter((x) => c.ask(q('SALE', { d: x })) > 0);
    if (before.length < 2) return [];
    const ashore = (where) => minus(sum('SALE', { made: good, ...where }), plus(sum('SALE', { made: good, seller: SHIP, ...where }),
      sum('SALE', { made: good, buyer: SHIP, seller: FOLK, ...where })));
    const total = ashore({ d, slot: [0, SUNSET / 2 - 1] }),
      usual = over(ashore({ d: listed(before) }), q('SALE', { d: listed(before) }, 'distinct', 'd'));
    const rows = c.all('SALE', { made: good, d, slot: [0, SUNSET / 2 - 1] }); if (!rows.length) return [];
    return [{ fills: { item: c.good(rows[0], 'made', PLURAL), day: c.day(rows[0], 'd'), total: c.count(total), count: c.count(usual) },
      refs: biggest(rows.map((e) => [e])).flat(),
      score: c.ask(total), when: [c.does(rule.do), ...inForce(c, d), c.is(usual, '>=', 1),
        c.is(minus(total, plus(usual, usual)), '>', 0), ...fed(c, d)] }]; }),

  'hoarding-17': (c) => (onBread(c) ? lastLoaves(c) : []).map(({ e, who, next, rows, when, took }) => ({
    fills: { count: c.count(sum('SALE', took)), name: c.name(who), trade: c.role(who), hour: c.hour(rows[0], 'slot', SHORT),
      day: c.day(e, 'd'), friend: c.name(next) },
    refs: [...rows, e], score: size(rows), when: [...inForce(c, e.d), ...when, c.is(sum('SALE', took), '>=', 4),
      leftEmpty(c, e, next), ...fed(c, e.d)] })),

  'hoarding-18': (c) => (onBread(c) ? week(c) : []).map((d) => {
    const shut = sum('STOCK', loaves(d), 'close'), home = sum('HOLD', { good: 'bread', d, s: EVENING, who: FOLK }), left = c.ask(shut);
    const rows = c.all('STOCK', loaves(d)); if (!rows.length || !clean(left)) return null;
    if (Math.round(left + c.ask(home)) !== Math.round(left) + Math.round(c.ask(home))) return null;            // the figures must add up
    return { fills: { count: c.count(plus(shut, home)), day: c.day(rows[0], 'd'), before: c.count(shut), after: c.count(home) },
      refs: rows, score: c.ask(home),
      when: [...inForce(c, d), c.is(q('STOCK', loaves(d)), '>=', 1), c.is(home, '>=', Math.max(2, 5 * left)), ...fed(c, d)] }; }),

  'hoarding-19': (c) => cases(c, (r) => limitsKeeping(r) && forAll(r)).flatMap(({ rule, good }) => {
    const calls = c.all('INSPECT', { law: c.law.id, d: c.week }), f = figure(c, rule, last(c)), when = [], from = [],
      refs = []; if (!f) return [];
    for (const e of calls) {
      const shown = size((e.items ?? []).filter((x) => x.good === good)),
        out = { from: e.who, to: FOLK, good, d: e.d, outSlot: [e.s - 1, e.s] };
      if (from.includes(e.who) || shown > f.n || !(c.ask(sum('LEND', out)) > f.n - shown)) continue;
      from.push(e.who); refs.push(...c.all('LEND', out), e); when.push(c.is(sum('LEND', out), '>', f.n - shown)); }
    if (!refs.length) return [];
    const called = q('INSPECT', { law: c.law.id, d: c.week }, 'distinct', 'who'),
      lent = q('LEND', { from, good, d: c.week }, 'distinct', 'from');
    return [{ fills: { item: c.good(refs[0], 'good', PLURAL), total: c.count(called), count: c.count(lent) }, refs, score: from.length,
      when: [c.does('cap'), ...throughout(c, ...c.week), ...f.when,
        c.is(q('INSPECT', { law: c.law.id, d: c.week, passed: [true, 1] }), '==', calls.length),
        c.is(q('INSPECT', { d: c.week }), '==', calls.length),                                // he called on nobody for another law
        c.is(q('FINE', { law: c.law.id, d: c.week }), '==', 0), c.is(q('OFFENCE', { law: c.law.id, d: c.week, seen: [true, 1] }), '==', 0),
        c.is(lent, '>=', 2), ...when, ...fed(c, ...week(c))] }]; }),

  // The news of the Monday on which the cap began, so that the weekday can only be one of the six before it.
  'hoarding-20': (c) => { const start = c.law && begun(c);
    return (start ? dearer(c, 6, start) : []).map(({ e, rows, n, asked, first, when }) => ({ refs: [first, ...rows], score: size(rows),
      fills: { item: c.good(e, 'made', PLURAL), after: c.money(asked), before: c.money(e, 'price'), day: c.day(e, 'd'),
        name: c.name(e.buyer),
        trade: c.role(e.buyer), count: c.count(n) }, when: [...when, ...fed(c, e.d, start)] })); },

  'hoarding-21': (c) => cases(c, ration).filter((x) => x.good === 'bread').flatMap(() => {
    const start = begun(c); if (!within(c, start)) return [];
    return purses(c, { made: 'bread', d: start - 1 }).flatMap((rows) => days(start, Math.min(last(c), start + 2)).map((d) => {
      const who = rows[0].buyer, n = bought(who, 'bread', start - 1),
        ate = { d, giver: who, good: 'bread', from: 'friend', ate: 1, who: FOLK };
      const guests = q('SUPPER', ate, 'distinct', 'who'), seen = c.all('SUPPER', ate); if (!seen.length) return null;
      return { fills: { name: c.name(who), total: c.count(guests), trade: c.role(who), count: c.count(n), day: c.day(seen[0], 'd') },
        refs: [seen[0], ...rows], score: seen.length, when: [c.does('ration'), ...inForce(c, d), c.is(n, '>=', 3), c.is(guests, '>=', 2),
          c.is(minus(n, guests), '>=', 0), c.is(q('SALE', { d: [start, d] }), '>=', 1), c.is(bought(who, 'bread', [start, d]), '==', 0),
          ...allSoldOut(c, d, 9), ...fed(c, d)] }; })); }),

  'hoarding-22': (c) => {
    if (!onlyBread(c)) return [];
    const was = c.week.map((d) => d - 7);
    return FOODS.filter((g) => g !== 'bread').map((good) => {
      const sales = (d) => sum('SALE', { made: good, named: good, d }), rows = c.all('SALE', { made: good, named: good, d: c.week });
      if (!rows.length) return null;
      return { fills: { item: c.good(rows[0], 'made', PLURAL), before: c.count(sales(was)), after: c.count(sales(c.week)) },
        score: c.ask(sales(c.week)),
        refs: biggest(rows.map((e) => [e])).flat(), when: [c.does('ration'), ...throughout(c, ...c.week),
          c.is(q('OFFENCE', { law: c.law.id, d: c.week }), '==', 0),
          c.is(sales(was), '>=', 1), c.is(minus(sales(c.week), plus(sales(was), sales(was))), '>=', 0), ...fed(c, ...week(c))] }; }); },

  'hoarding-24': (c) => (onBread(c) ? week(c) : []).flatMap((d) => {
    const shut = sum('STOCK', loaves(d), 'close'), rows = c.all('STOCK', loaves(d)); if (!rows.length || !clean(c.ask(shut))) return [];
    return keepers(c, 'bread', d, 5).map(([e]) =>
      ({ fills: { name: c.name(e.who), count: c.count(hold(e.who, 'bread', d)), before: c.count(shut) }, refs: [e, ...rows],
      score: e.n, when: [...inForce(c, d), c.is(q('STOCK', loaves(d)), '>=', 1), c.is(hold(e.who, 'bread', d), '>=', 5), c.is(shut, '<', 5),
        ...fed(c, d)] })); }),

  // What each has at the call is last evening's store, less or plus the loan. Neither traded before the call, and all was back by evening.
  'hoarding-25': (c) => cases(c, (r) => limitsKeeping(r) && forAll(r)).flatMap(({ rule, good }) =>
    c.all('INSPECT', { law: c.law.id, d: c.week }).map((e) => {
    const loans = c.all('LEND', { from: e.who, good, d: e.d }), [l] = loans, f = figure(c, rule, e.d);
    if (!f || loans.length !== 1 || !resident(l.to)) return null;
    const had = (who) => hold(who, good, e.d - 1), before = minus(had(e.who), its(l, 'n')), after = plus(had(l.to), its(l, 'n'));
    if (!near(size((e.items ?? []).filter((x) => x.good === good)), c.ask(before))) return null;
    return { fills: { name: c.name(e.who), before: c.count(before), item: c.good(l, 'good', PLURAL), friend: c.name(l.to),
      after: c.count(after) }, refs: [l, e], score: l.n,
      when: [c.does('cap'), ...inForce(c, e.d), ...f.when, c.is(its(l, 'n'), '>=', 2), c.is(its(l, 'outSlot'), '>=', e.s - 1),
        c.is(its(l, 'outSlot'), '<=', e.s),
        c.is(q('LEND', { to: l.to, good, d: e.d }), '==', 1), c.is(q('LEND', { from: l.to, good, d: e.d }), '==', 0),
        c.is(q('LEND', { to: e.who, good, d: e.d }), '==', 0), c.is(before, '<=', f.n), c.is(before, '!=', 1),
          c.is(minus(after, before), '>', 0),
        c.is(q('SALE', { d: e.d }), '>=', 1),
          ...[e.who, l.to].flatMap((who) => [c.is(bought(who, good, e.d), '==', 0), c.is(sold(who, good, e.d), '==', 0),
          c.is(minus(hold(who, good, e.d), had(who)), '==', 0)]), ...fed(c, e.d)] }; })),

  'hoarding-27': (c) => cases(c, fromSunset(c)).flatMap(({ rule, good }) => {
    const d = begun(c); if (!within(c, d)) return [];
    return purses(c, { made: good, d }).map((rows) => {
      const who = rows[0].buyer, n = bought(who, good, d), at = q('SALE', { buyer: who, made: good, d }, 'last', 'slot');
      return { fills: { name: c.name(who), hour: c.hour(at, { dawn: true }), count: c.count(n), item: c.good(rows[0], 'made', PLURAL) },
        refs: [...rows].reverse(), score: size(rows),
        when: [c.does(rule.do), ...inForce(c, d), c.is(at, '<', SUNSET / 2), c.is(n, '>=', 5), c.is(sold(who, good, d), '==', 0),
          ...fed(c, d)] }; }); }),

  'hoarding-28': (c) => (c.law ? dearer(c, 7, last(c)) : []).map(({ e, rows, good, n, asked, first, when }) =>
    ({ people: [e.buyer], refs: [...rows, first], score: size(rows),
    fills: { count: c.words(n), item: c.good(e, 'made', PLURAL), before: c.money(e, 'price', SPOKEN), after: c.money(asked, SPOKEN) },
    when: [...when, c.is(hold(e.buyer, good, last(c)), '>=', 1),
      c.is(bought(e.buyer, good, [e.d + 1, last(c)]), '==', 0),                               // still some of those, and not of others
      ...fed(c, last(c))] })),

  // {before} is what the next best customer took home today.
  'hoarding-29': (c) => {
    const limited = rulesOf(c).filter((r) => limitsBuying(r) || limitsKeeping(r) || capsPrice(r)), d = last(c), others = limited.length
      && noOther(c, d, ['ration', 'cap', 'ban', 'license']);
    if (!others) return [];
    return by(c.all('SALE', { d }), (e) => e.made).filter(([e]) => !GOODS[e.made].service
      && only(c, e.made, () => false))
      .flatMap((sales) => biggest(by(sales.filter((e) => resident(e.buyer)), (e) => e.buyer), 2).map((rows) => {
        const [e] = rows, n = bought(e.buyer, e.made, d),
          [other] = sales.filter((x) => x.buyer !== e.buyer && x.n >= 1 && x.n < size(rows)).sort((x, y) => y.n - x.n);
        return other ? { fills: { item: c.good(e, 'made', PLURAL), before: c.words(its(other, 'n')), count: c.words(n) }, people: [e.buyer],
          refs: [...rows, other], score: size(rows),
          when: [...inForce(c, d), ...others, c.is(n, '>=', 4), c.is(minus(n, its(other, 'n')), '>=', 1), ...fed(c, d)] } : null; })); },

  'hoarding-30': (c) => cases(c, (r) => limitsKeeping(r) && forAll(r))
    .filter((x) => only(c, x.good, limitsKeeping)).flatMap(({ rule, good }) =>
    c.all('FINE', { law: c.law.id, good, d: c.week }).filter((e) => resident(e.who)).map((e) => {
      const f = figure(c, rule, e.d), n = hold(e.who, good, e.d); if (!f) return null;
      return { fills: { fine: c.money(e, 'sum', SPOKEN), count: c.words(n), item: c.good(e, 'good', PLURAL) }, people: [e.who],
        refs: [e], score: c.ask(n),
        when: [c.does('cap'), ...inForce(c, e.d), ...f.when, c.is(n, '>=', 4), c.is(n, '>', f.n),
          c.is(minus(n, hold(e.who, good, e.d - 1)), '==', 0),
          c.is(hold(e.who, good, last(c)), '>=', 1), ...fed(c, e.d)] }; })),

  // Their trade is as it was at the founding: they never signed the register again, and no bakery took them on.
  'hoarding-31': (c) => (rulesOf(c).some((r) => capsPrice(r) && goodsOf(r).includes('bread') && `${r.who}` !== 'baker')
    ? [] : week(c)).flatMap((d) => breadCaps(c, d, (r) => breadCap(r) && `${r.who}` === 'baker').flatMap(({ a, when }) =>
    by(c.all('SALE', { made: 'bread', named: 'bread', d, seller: FOLK }).filter((e) => ROSTER[e.seller].trade !== 'baker'
      && e.spot !== BAKERY), (e) => `${e.seller}|${e.price}`)
      .map((rows) => { const [e] = rows, n = sold(e.seller, 'bread', d, { named: 'bread', price: e.price }),
        bakeries = listed(unique(c.all('STOCK', loaves([0, d])).map((x) => x.firm)));
        return { fills: { count: c.words(n), after: c.money(e, 'price', SPOKEN), trade: c.role(e.seller) }, people: [e.seller],
          refs: rows, score: size(rows),
          when: [...when, c.is(n, '>=', 3), c.is(its(e, 'price'), '>', a + 1e-4), c.is(q('TRADE', { who: e.seller }), '==', 0),
            c.is(q('JOB', { who: e.seller, op: 'hire', firm: bakeries }), '==', 0), ...fed(c, d)] }; }))),

  'hoarding-32': (c) => (rulesOf(c).some((r) => ['own', 'hoard'].includes(r.act)) ? [] : cases(c, (r) => limitsBuying(r)
    && forAll(r))).flatMap(({ rule, good }) =>
    keepers(c, good, last(c), 5).map(([e]) => { const n = hold(e.who, good, last(c)),
      others = noOther(c, last(c), ['cap', 'ban', 'license']); if (!others) return null;           // another law may limit keeping
      return { fills: { name: c.name(e.who), count: c.count(n), item: c.good(e, 'good', PLURAL) }, refs: [e], score: e.n,
        when: [c.does(rule.do), ...inForce(c, last(c)), ...others, c.is(n, '>=', 5), ...fed(c, last(c))] }; })),

  'hoarding-35': (c) => unique(rulesOf(c).flatMap(goodsOf)).flatMap((good) =>
    c.all('PRICE', { made: good, named: good, d: last(c), seller: FOLK }).flatMap((now) =>
    purses(c, { buyer: now.seller, made: good, d: [last(c) - 6, last(c)] }, (e) => `${e.d}|${e.price}`).map((rows) => {
      const [e] = rows, n = bought(now.seller, good, e.d, { price: e.price }),
        shop = noShop(c, now.seller, [good]); if (!shop || !apart(c, its(e, 'price'), its(now, 'price'))) return null;
      return { fills: { count: c.count(n), item: c.good(e, 'made', PLURAL), day: c.day(e, 'd'), before: c.money(e, 'price'),
        after: c.money(now, 'price'), name: c.name(now.seller) },
        refs: [now, ...rows], score: size(rows), when: [...inForce(c, last(c)), c.is(n, '>=', 3),
          c.is(minus(its(now, 'price'), its(e, 'price')), '>', 0),
          c.is(minus(hold(now.seller, good, last(c)), n), '>=', 0),
          ...shop,                                                      // those he bought, and not what his shop makes
          ...(e.d < last(c) ? [c.is(bought(now.seller, good, [e.d + 1, last(c)]), '==', 0)] : []), ...fed(c, last(c))] }; }))),

  'hoarding-36': (c) => cases(c, mealTicket).filter((x) => ['bread', 'cake'].includes(x.good)
    && goodsOf(x.rule).length === 1).flatMap(({ rule, good }) => {
    const d = last(c), f = figure(c, rule, d); if (!f) return [];
    return queues(c, d).flatMap((e) => unique(e.turnedAway).filter(resident).map((who) => {
      const baker = bakerOf(c, e.firm), here = { spot: BAKERY, seller: baker?.who }; if (!baker) return null;     // "back" to that shop
      const n = bought(who, good, d), rows = c.all('SALE', { buyer: who, made: good, d }); if (!rows.length) return null;
      return { fills: { before: c.count(n), item: c.good(rows[0], 'made', PLURAL), name: c.name(who) }, refs: [e, ...rows], score: e.s,
        when: [c.does('ration'), ...inForce(c, d), ...f.when, c.is(n, '>=', 2), c.is(n, '==', f.n), leftEmpty(c, e, who),
          ...baker.when, c.is(bought(who, good, d, here), '==', f.n),
          c.is(q('SALE', { buyer: who, made: good, d }, 'last', 'slot'), '<', e.s), ...fed(c, d)] }; })); }),

  // ---- queues ---------------------------------------------------------------------------------------------------------
  'queues-01': (c) => (cases(c, ration).some((x) => x.good === 'bread') ? queues(c, c.week) : []).map((e) => {
    const early = e.order.find((o) => o.since === e.s - 1 && resident(o.who)), [open] = c.all('HOURS', { firm: e.firm, d: e.d }),
      left = c.all('STOCK', loaves(e.d, { firm: e.firm })).at(-1);
    const crowded = busy(c, e.d, e);
    if (!early || !open || !left || !clean(left.close) || !crowded || !(open.mask >> e.s & 1) || open.mask & ((1 << e.s) - 1)) return null;
    return { fills: { first: c.first(early.who), day: c.day(e, 'd'), count: c.words(its(left, 'close')) },
      refs: [e, left, open], score: left.close,
      when: [c.does('ration'), ...inForce(c, e.d), c.is(its(open, 'mask'), '==', open.mask), c.is(its(left, 'close'), '>=', 3), ...crowded,
        ...fed(c, e.d)] }; }),

  // Nobody has had to wait longer than the two hours before the doors opened: the hour is that of the opening, less one block.
  'queues-02': (c) => rulesOf(c).flatMap((r) => {
    const [a, b] = r.when?.hours ?? [], hour = r.do === 'schedule' ? a : r.do === 'ban' && (a === 0 || a > b) ? b : 0;
    const shops = r.act === 'open' && forAll(r, 'when', 'at', 'who') && Object.keys(r.when ?? {}).length === 1
      && ['', 'bakery', 'shop'].includes(`${r.at ?? ''}`)
      && ['', 'everyone', 'baker', 'shopkeeper'].includes(`${r.who ?? ''}`), all = shops && hour >= 4 ? queues(c, c.week) : [],
        e = all.filter((x) => x.d === all.at(-1).d)[0];
    if (!e || e.s * 2 !== hour) return [];
    if (Math.min(...all.filter((x) => x.d === e.d).flatMap((x) => x.order.map((o) => o.since))) !== e.s - 1) return [];
    const crowded = busy(c, e.d, e), opened = its(e, 's'); if (!crowded) return [];
    return [{ fills: { law: c.typed(), before: c.hour(minus(opened, over(opened, opened)), SHORT) }, refs: [e], score: e.order.length,
      when: [c.does(r.do), ...inForce(c, e.d), asWritten(c), c.is(opened, '==', hour / 2), ...crowded, ...fed(c, e.d)] }]; }),

  'queues-04': (c) => queues(c, c.week).flatMap((e) => {
    const sale = counter(c, e), crowded = busy(c, e.d, e), shop = { made: 'bread', spot: BAKERY, d: e.d }; if (!sale || !crowded) return [];
    return breadCaps(c, e.d).flatMap(({ when }) => by(c.all('SALE', { made: 'bread', named: 'bread', d: e.d, spot: HOMES, seller: FOLK }),
      (r) => `${r.seller}|${r.spot}`).map(([r]) => {
      const home = homeOf(c, r.seller, e.d); if (!home || !apart(c, its(r, 'price'), its(sale, 'price'))) return null;
      return {
      fills: { before: c.money(sale, 'price', SPOKEN), after: c.money(r, 'price', SPOKEN), first: c.first(r.seller) },
        refs: [r, e, sale], score: r.price,
      when: [...when, ...home.when,                                                           // "back door": sold in their own street
        c.is(q('STREET', { home: home.e.home, street: r.spot === ROUGH ? 3 : r.spot }), '>=', 1),
        c.is(minus(q('SALE', shop, 'max', 'price'), its(sale, 'price')), '==', 0),
        c.is(minus(q('SALE', shop, 'min', 'price'), its(sale, 'price')), '==', 0),
        c.is(minus(its(r, 'price'), its(sale, 'price')), '>', 0), ...crowded, c.is(q('QUEUE', { d: e.d, spot: r.spot }), '==', 0),
          ...fed(c, e.d)] }; })); }),

  'queues-06': (c) => (c.law && byWord(c, /\b(a|per) head\b/i) ? cases(c, (r) => limitsBuying(r)
    && forAll(r)) : []).flatMap(({ rule, good }) =>
    by(c.all('SALE', { made: good, d: c.week, buyer: FOLK }), (e) => `${e.d}|${e.slot}|${e.spot}`).filter((rows) =>
      rows.length >= 3).flatMap((rows) => {
      const { d, slot, spot } = rows[0], f = figure(c, rule, d), at = { d, slot, spot, made: good }; if (!f) return [];
      const full = by(rows, (e) => e.buyer).filter((own) => near(size(own), f.n)).map((own) =>
        ({ who: own[0].buyer, e: own[0], home: homeOf(c, own[0].buyer, d) }));
      return by(full.filter((x) => x.home),
        (x) => x.home.e.id).map((all) => { const n = q('SALE', { ...at, buyer: all.map((x) => x.who) }, 'distinct', 'buyer');
        return { fills: { law: c.typed(), first: c.first(all[0].who), count: c.words(n) }, people: all.map((x) => x.who),
          refs: [...all.map((x) => x.e), all[0].home.e], score: all.length,
          when: [c.does(rule.do), ...inForce(c, d), asWritten(c), ...f.when, c.is(n, '>=', 3), ...all[0].home.when,
            ...all.map((x) => c.is(sum('SALE', { ...at, buyer: x.who }), '==', f.n)), ...fed(c, d)] }; }); })),

  'queues-07': (c) => queues(c, c.week).flatMap((e) => {
    const ids = outside(e), n = crowd(c, [e], ids), sale = counter(c, e), me = ids.find(resident), start = c.law && begun(c);
    if (!n || !sale || me === undefined || !start) return [];
    const [old] = c.all('PRICE', { made: 'bread', seller: sale.seller, d: start - 1 });
    if (!old || !apart(c, its(old, 'price'), its(sale, 'price'))) return [];
    return breadCaps(c, e.d).map(({ a, when }) => ({ people: [me], refs: [e, old, sale], score: ids.length,
      fills: { before: c.money(old, 'price', SPOKEN), cost: c.money(sale, 'price', SPOKEN), count: c.words(n),
        hour: c.hour(e, 's', SHORT) },
      when: [...when, asWritten(c), c.is(its(sale, 'price'), '==', a),
        c.is(minus(its(old, 'price'), its(sale, 'price')), '>', 0), c.is(n, '>=', 3),
        c.is(q('QUEUE', { spot: BAKERY, d: [start - 7, start - 1] }), '==', 0), ...fed(c, e.d)] })); }),

  'queues-08': (c) => (onBread(c) ? lastLoaves(c) : []).map(({ e, who, next, rows, when }) => {
    // The evening's store, and what was eaten out of it at supper.
    const n = plus(hold(next, 'bread', e.d), q('SUPPER', { d: e.d, giver: next, good: 'bread', from: ['self', 'friend'] }));
    const crowded = busy(c, e.d, e);
    return crowded && { fills: { first: c.first(who), day: c.day(e, 'd'), friend: c.first(next), count: c.words(n) },
      refs: [rows.at(-1), e], score: c.ask(n),
      when: [...inForce(c, e.d), ...when, leftEmpty(c, e, next), c.is(bought(next, 'bread', e.d), '==', 0),
        c.is(sold(next, 'bread', e.d), '==', 0),
        c.is(n, '>=', 3), ...crowded,
        ...fed(c, e.d)] }; }),

  'queues-12': (c) => queues(c, c.week).flatMap((e) => {
    const n = crowd(c, [e], outside(e)), sale = counter(c, e), start = c.law && begun(c),
      [stock] = c.all('STOCK', loaves(e.d, { firm: e.firm })); if (!n || !sale || !stock || !start || !opensDay(c, e)) return [];
    const record = Math.max(2, ...queues(c, [0, last(c)], { firm: e.firm }).filter((x) => x.id !== e.id).map((x) =>
      inLine(x).length));                                                                     // "never such a queue": all who stood in it
    const took = (d) => sum('INCOME', { who: sale.seller, source: 'takings', d }, 'sum'), was = e.d - 7 * Math.ceil((e.d - start + 1) / 7),
      less = minus(took(was), took(e.d));
    return breadCaps(c, e.d).map(({ when }) =>
      ({ fills: { first: c.first(sale.seller), hour: c.hour(stock, 'soldOutSlot', SHORT), cost: c.money(less, SPOKEN) }, refs: [e, stock],
      score: outside(e).length,
      when: [...when, asWritten(c), c.is(n, '>', record), c.is(its(stock, 'soldOutSlot'), '>=', 0), c.is(its(stock, 'close'), '<', 1),
        c.is(q('INCOME', { who: sale.seller, source: 'takings', d: e.d }), '>=', 1),
        c.is(less, '>=', 1), ...fed(c, e.d)] })); }),

  'queues-14': (c) => by(queues(c, c.week), (e) => e.d).flatMap((es) => {
    const [{ d }] = es, all = { made: 'bread', d }, total = sum('SALE', { ...all, spot: BAKERY }), shut = sum('STOCK', loaves(d), 'close');
    // Customers are all who bought there that day, in a queue or not, and all who were sent away. Nobody came for something else.
    const sales = c.all('SALE', { d, spot: BAKERY }), got = new Set(sales.map((e) => e.buyer)),
      away = unique(es.flatMap((e) => e.turnedAway)),
      came = new Set([...sales.filter((e) => e.made === 'bread').map((e) => e.buyer), ...away]);
    if (!sales.length || ![...got, ...es.flatMap(inLine)].every((who) => came.has(who))) return [];
    const n = plus(q('SALE', { d, spot: BAKERY }, 'distinct', 'buyer'), ...away.filter((who) => !got.has(who)).map((who) =>
      q('QUEUE', { id: es.map((e) => e.id), turnedAway: who }, 'distinct', 'spot')));
    // What was there and was not sold: eaten by the baker, or by rats.
    const lost = minus(plus(sum('STOCK', loaves(d), 'open'), sum('MAKE', { good: 'bread', d })), total);
    return breadCaps(c, d).map(({ a, when }) => ({ fills: { day: c.day(es[0], 'd'), total: c.count(total), count: c.count(n) },
      refs: es, score: c.ask(n),
      when: [...when, c.is(q('OFFENCE', { law: c.law.id, d }), '==', 0), c.is(q('SALE', all, 'max', 'price'), '<=', a + 1e-4),
        c.is(minus(sum('SALE', all), sum('SALE', { ...all, named: 'bread' })), '==', 0),
        c.is(q('STOCK', loaves(d)), '>=', 1), c.is(shut, '<', 1), c.is(lost, '<', 1), c.is(lost, '>', -1), c.is(total, '>=', 2),
          c.is(minus(n, total), '>', 0), ...fed(c, d)] })); }),

  'queues-17': (c) => { const end = c.law && repealed(c); if (!end) return [];
    const es = queues(c, end.d - 1, { s: [0, 5] }), n = es.length && crowd(c, es, unique(es.flatMap(inLine))), d = end.d - 1;
    const sale = es.map((e) => counter(c, e)).find(Boolean), all = { made: 'bread', spot: BAKERY, d, slot: [0, 5] },
      now = sale && c.all('PRICE', { made: 'bread', seller: sale.seller, d: last(c) }).at(-1);
    if (!n || !now || !apart(c, its(sale, 'price'), its(now, 'price'))) return [];
    return breadCaps(c, d).map(({ a, when }) =>
      ({ fills: { day: c.day(end, 'd'), count: c.count(n), before: c.money(sale, 'price'), after: c.money(now, 'price') },
      refs: [end, ...es, now], score: c.ask(n),
      when: [...when, c.is(q('LAW', { id: end.id, op: 'repeal' }), '==', 1), c.is(its(sale, 'price'), '==', a), c.is(n, '>=', 3),
        c.is(q('SALE', all, 'min', 'price'), '==', a), c.is(q('SALE', all, 'max', 'price'), '==', a),
        c.is(q('QUEUE', { spot: BAKERY, d: [end.d, last(c)] }), '==', 0),
        c.is(minus(cheapest(last(c)), its(sale, 'price')), '>', 0),                           // nobody still asks the old price
        c.is(minus(its(now, 'price'), its(sale, 'price')), '>', 0), ...fed(c, d, last(c))] })); },

  'queues-21': (c) => openings(c).map(({ e, n, sale, stock, when, score }) => ({
    fills: { cost: c.money(sale, 'price'), total: c.count(stock, 'open'), count: c.count(n) }, refs: [e, stock], when, score })),

  'queues-22': (c) => (onBread(c) ? lastLoaves(c) : []).flatMap(({ e, who, next, when }) => { const crowded = busy(c, e.d, e);
    if (!crowded) return [];
    return by(c.all('SALE', { buyer: next, d: e.d, slot: e.s }).filter((r) => r.made !== 'bread' && !GOODS[r.made].service),
      (r) => r.made).map((rows) => { const n = bought(next, rows[0].made, e.d, { slot: e.s });
      return { fills: { name: c.name(who), friend: c.name(next), count: c.count(n), item: c.good(rows[0], 'made', PLURAL) },
        refs: [e, ...rows], score: size(rows),
        when: [...inForce(c, e.d), ...when, c.is(n, '>=', 2), ...crowded, ...fed(c, e.d)] }; }); }),

  'queues-25': (c) => { const all = queues(c, c.week, { s: [3, 5] }), to = last(c);
    return breadCaps(c, to).flatMap(({ a, when }) => { const cost = lawful(c, a, ...c.week); if (!cost) return [];
      return unique(all.flatMap((e) => e.turnedAway)).filter(resident).map((who) => {
        const es = all.filter((e) => e.turnedAway.includes(who)), on = unique(es.map((e) => e.d)),
          n = q('QUEUE', { spot: BAKERY, s: [3, 5], d: c.week, turnedAway: who }, 'distinct', 'd');
        const crowded = busy(c, es[0].d, [...es].sort((x, y) => inLine(y).length - inLine(x).length)[0]); if (!crowded) return null;
        return { fills: { cost: c.money(cost.q, SPOKEN), count: c.words(n) }, people: [who], refs: [...es, cost.e], score: on.length,
          when: [...when, ...throughout(c, ...c.week), ...cost.when, c.is(n, '>=', 2), c.is(bought(who, 'bread', c.week), '==', 0),
            c.is(q('SALE', { d: c.week }), '>=', 1),
            ...es.map((e) => c.is(q('STOCK', loaves(e.d, { firm: e.firm, soldOutSlot: [0, e.s] })), '==', 1)), ...crowded,
              ...fed(c, ...on)] }; }); }); },

  'queues-26': (c) => openings(c).filter((x) => resident(x.sale.seller)).map(({ e, n, sale, stock, when, score }) => ({
    fills: { day: c.day(e, 'd'), total: c.words(its(stock, 'open')), count: c.words(n) }, people: [sale.seller],
      refs: [e, stock], when, score })),

  'queues-28': (c) => (onBread(c) && !rulesOf(c).some((r) => limitsBuying(r) || countsOut(r)) ? week(c) : []).flatMap((d) => {
    const visits = (who) => q('SALE', { buyer: who, made: 'bread', spot: BAKERY, d }, 'distinct', 'slot'), crowded = busy(c, d);
    if (!crowded) return [];
    const all = purses(c, { made: 'bread', spot: BAKERY, d }, undefined, MANY).map((rows) =>
      ({ e: rows[0], who: rows[0].buyer, n: unique(rows.map((r) => r.slot)).length,
        shops: unique(rows.map((r) => `${r.slot}|${r.seller}`)).length })).filter((x) => x.n >= 2 && x.n === x.shops);   // one shop an hour
    all.sort((a, b) => b.n - a.n);
    return all.slice(0, 5).flatMap((x) => all.filter((me) => me.n < x.n).slice(0, 5).map((me) =>
      ({ fills: { friend: c.name(x.who), count: c.words(visits(x.who)), day: c.day(x.e, 'd'), before: c.words(visits(me.who)) },
      people: [me.who], refs: [x.e, me.e], score: x.n, when: [...inForce(c, d), c.is(visits(me.who), '>=', 2),
        c.is(minus(visits(x.who), visits(me.who)), '>', 0), ...crowded, ...fed(c, d)] }))); }),

  'queues-31': (c) => (rulesOf(c).length && rulesOf(c).every((r) => r.do === 'require' && r.act === 'open' && r.when?.hours
    && (['bakery', 'shop'].includes(`${r.at}`) || (`${r.who}` === 'baker' && r.at === undefined)))
    ? c.all('STOCK', loaves(c.week)) : []).filter((e) => e.open <= 5 && clean(e.open)).map((e) => ({
    fills: { day: c.day(e, 'd'), total: c.count(e, 'open', { good: 'bread' }) }, refs: [e], score: 5 - e.open,
    when: [c.does('require'), ...inForce(c, e.d), c.is(its(e, 'open'), '<=', 5), c.is(q('HOURS', { firm: e.firm, d: e.d }, 'last', 'mask'),
      '>', 0), ...fed(c, e.d)] })),

  'queues-32': (c) => (rulesOf(c).some((r) => limitsBuying(r) || countsOut(r)) ? [] : week(c)).flatMap((d) => {
    const shop = { made: 'bread', spot: BAKERY, d }, [e] = c.all('SALE', shop),
      at = e && queues(c, d).find((x) => x.s === e.slot && x.order[0]?.who === e.buyer), crowded = at && busy(c, d, at);
    if (!crowded || !resident(e.buyer)) return [];
    const n = sum('SALE', { ...shop, buyer: e.buyer, slot: e.slot });
    return breadCaps(c, d).map(({ when }) =>
      ({ fills: { day: c.day(e, 'd'), name: c.name(e.buyer), count: c.count(n) }, refs: [e, at], score: c.ask(n),
      when: [...when, c.is(q('SALE', shop, 'first', 'buyer'), '==', e.buyer),
        c.is(q('SALE', { spot: BAKERY, d }, 'first', 'buyer'), '==', e.buyer), c.is(n, '>=', 4), ...crowded, ...fed(c, d)] })); }),

  // Speaks on the Sunday, of the week after it: nothing is bound until that week is in the log.
  'queues-33': (c) => breadCaps(c, last(c)).map(({ a, when }) => {
    const d = last(c), cost = lawful(c, a, d, d), next = q('STOCK', loaves([d + 1, d + 6], { open: [1, MANY] }), 'first', 'd'),
      [e] = c.all('STOCK', loaves([d + 1, d + 6], { open: [1, MANY] }));             // a week on is another Sunday
    return cost && e ? { fills: { cost: c.money(cost.q), day: c.day(next) }, refs: [e, ...c.all('STOCK', loaves(d))], score: e.d - d,
      when: [...when, ...cost.when,
      c.is(q('STOCK', loaves(d, { soldOutSlot: [0, EVENING] })), '>=', 1), c.is(q('STOCK', loaves(d, { close: [1, MANY] })), '==', 0),
        c.is(q('STOCK', loaves([d + 1, e.d]), 'distinct', 'd'), '==', e.d - d),               // none was baked and sold before that day
        ...(e.d > d + 1 ? [{ close: [1, MANY] }, { soldOutSlot: [0, EVENING] }] : []).map((x) =>
          c.is(q('STOCK', loaves([d + 1, e.d - 1], x)), '==', 0)),
        ...fed(c, d)] } : null; }),

  // ---- hunger ---------------------------------------------------------------------------------------------------------
  'hunger-02': (c) => {
    const to = last(c), had = [{ open: [1, MANY] }, { close: [1, MANY] }, { soldOutSlot: [0, 11] }],
      days = had.map((x) => c.ask(q('STOCK', loaves([0, to], x), 'last', 'd'))), d = Math.max(...days);
    if (!d) return []; const since = q('STOCK', loaves([0, to], had[days.indexOf(d)]), 'last', 'd'),
      from = c.all('STOCK', loaves(d, had[days.indexOf(d)]));
    return bareHomes(c).map((x) =>
      ({ fills: { day: c.day(since), count: c.words(x.n), place: x.place }, refs: [...from, ...x.refs], score: x.score,
      when: [c.is(since, '<', to), c.is(since, '>=', to - 6), c.is(q('SALE', { made: 'bread', d: [d + 1, to] }), '==', 0),
        ...noBaking(c, d + 1, to),
        c.is(q('STOCK', loaves([d + 1, to]), 'distinct', 'd'), '==', to - d),
        ...had.map((x) => c.is(q('STOCK', loaves([d + 1, to], x)), '==', 0)), ...x.when] })); },

  'hunger-03': (c) => by(c.all('SALE', { d: c.week, seller: FOLK, spot: STALLS }).filter((e) => e.made !== 'bread'
    && !GOODS[e.made].service), (e) => `${e.seller}|${e.d}|${e.made}`).map((rows) => {
    const [e] = rows, own = { made: e.made, spot: STALLS, seller: e.seller, d: e.d };
    if (!c.holds(c.is(q('SUPPER', { d: e.d - 1, ate: 0, who: e.seller }), '==', 1))) return null;
    const home = homeOf(c, e.seller, e.d - 1); if (!home || !clean(size(rows)) || !c.holds(wentWithout(c, home.folk, e.d - 1))) return null;
    const bread = c.all('SALE', { buyer: e.seller, made: 'bread', d: e.d }).at(-1); if (!bread) return null;
    return { fills: { first: c.first(e.seller), item: c.count(sum('SALE', own), { good: e.made, a: true, speech: true }),
      day: c.day(e, 'd') }, refs: [e, bread, home.e], score: home.folk.length,
      when: [hungry(c, e.d - 1), ...home.when, wentWithout(c, home.folk, e.d - 1),
        c.is(minus(its(bread, 'slot'), q('SALE', own, 'last', 'slot')), '>', 0)] }; }),

  'hunger-04': (c) => { const d = last(c), up = risen(c, d, SPOKEN); if (!up) return [];
    return c.all('SUPPER', { d, ate: 0 }).filter((e) => resident(e.who)).map((e) =>
      ({ fills: { before: up.before, after: up.after, first: c.first(e.who) },
      refs: [e, ...c.all('MONEY', { who: e.who, d })], score: e.nights,
      when: [...up.when, hungry(c, d), c.is(its(e, 'ate'), '==', 0), c.is(means(e.who, d), '<', up.price)] })); },

  'hunger-06': (c) => c.all('STOCK', loaves(c.week, { soldOutSlot: [0, 9] })).flatMap((s) =>
    c.all('SUPPER', { d: s.d, ate: 0, who: FOLK }).map((e) => {
    const past = { who: e.who, op: ['hire', 'dismiss', 'quit'], d: [0, s.d] }, now = { ...past, d: [0, last(c)] };        // "works", still
    return { fills: { first: c.first(e.who), hour: c.hour(s, 'soldOutSlot', SHORT), day: c.day(s, 'd') }, refs: [e, s], score: e.nights,
      when: [c.is(q('JOB', past, 'last', 'op'), '==', 'hire'), c.is(q('JOB', past, 'last', 'firm'), '==', s.firm),
        c.is(q('JOB', now, 'last', 'op'), '==', 'hire'), c.is(q('JOB', now, 'last', 'firm'), '==', s.firm),
        c.is(its(s, 'close'), '<', 1), hungry(c, s.d)] }; })),

  'hunger-07': (c) => missedThenFed(c, last(c)).map((e) => {
    const n = q('SUPPER', { who: e.who, d: e.d - 1, ate: 0 }, 'last', 'nights');
    return { fills: { first: c.first(e.who), count: c.words(n), friend: c.first(e.giver) },
      refs: [e, ...c.all('SUPPER', { who: e.who, d: e.d - 1 })], score: c.ask(n) ?? 0,
      when: [c.is(n, '>=', 2), hungry(c, e.d - 1)] }; }),

  'hunger-08': (c) => { const start = onBread(c) ? begun(c) : null, to = last(c); if (start === null) return [];
    const all = queues(c, [start, to], { s: [0, 5] });
    return unique(all.flatMap((e) => e.turnedAway)).filter(resident).map((who) => {
      const n = q('QUEUE', { spot: BAKERY, s: [0, 5], d: [start, to], turnedAway: who }, 'distinct', 'd'),
        missed = q('SUPPER', { who, ate: 0, d: [start, to] });
      // Somebody served on another of those mornings queued more often than the log can count.
      if (unique(all.filter((e) => inLine(e).includes(who)).map((e) => e.d)).length !== c.ask(n)) return null;
      return { fills: { first: c.first(who), count: c.words(n), total: c.words(missed) },
        refs: [...all.filter((e) => e.turnedAway.includes(who)), ...c.all('SUPPER', missed.where)], score: c.ask(n) + c.ask(missed),
        when: [...inForce(c, to), asWritten(c), c.is(n, '>=', 2), c.is(missed, '>=', 2),
          c.is(q('SUPPER', { d: [start, to], ate: 0 }, 'max', 'd'),
          '>=', c.week[0])] }; }); },

  'hunger-09': (c) => week(c).map((d) => { const n = q('SUPPER', { d, ate: 0 }), rows = c.all('STOCK', loaves(d));
    if (!rows.length) return null;
    return { fills: { day: c.day(rows[0], 'd'), hour: c.hour(q('STOCK', loaves(d), 'max', 'soldOutSlot'), SHORT), count: c.count(n) },
      refs: [...rows, ...c.all('SUPPER', { d, ate: 0 })], score: c.ask(n),
      when: [...allSoldOut(c, d, 9), hungry(c, d)] }; }),

  // The ship keeps to its weekdays. The day is read from its call a week before the one that is due.
  'hunger-10': (c) => { const d = last(c), n = q('SUPPER', { d: d - 1, ate: 0, nights: 2 }), stock = sum('STOCK', loaves(d), 'open'),
    rows = c.all('STOCK', loaves(d));
    const due = days(d + 1, d + 7).find((x) => TOWN.shipDays.includes(x % 7)); if (!rows.length || !clean(c.ask(stock))) return [];
    return [{ fills: { count: c.count(n), total: c.count(stock, { noun: true }), day: c.day(q('SHIP', { d: due - 7 }, 'last', 'd')) },
      refs: [...c.all('SUPPER', n.where), ...rows], score: c.ask(n),
      when: [c.is(n, '>=', 2), c.is(stock, '!=', 1), c.is(q('STOCK', loaves(d)), '>=', 1),
        ...(Math.round(c.ask(stock)) === 1 ? [c.is(stock, '>=', 2)] : [])] }]; },

  'hunger-11': (c) => week(c).map((d) => { const up = risen(c, d); if (!up) return null;
    const who = c.all('SUPPER', { d, ate: 0, who: FOLK }).map((e) =>
      e.who).filter((id) => { const has = c.ask(means(id, d)); return has !== null && has < up.price; });
    const n = q('SUPPER', { d, ate: 0, who }), rows = c.all('SUPPER', n.where); if (!who.length) return null;
    return { fills: { before: up.before, after: up.after, day: c.day(rows[0], 'd'), count: c.count(n) }, refs: rows, score: who.length,
      when: [...up.when, c.is(n, '>=', 2), c.is(q('MONEY', { d, who }, 'distinct', 'who'), '==', who.length),
        ...who.map((id) => c.is(means(id, d), '<', up.price))] }; }),

  'hunger-12': (c) => { const d = last(c), baked = c.law && lastBaked(c), n = q('SUPPER', { d, ate: 0 });
    return (baked ? breadCaps(c, d) : []).map(({ a, when }) => { const cost = lawful(c, a, ...c.week);
      return cost && { fills: { day: c.day(baked.day), cost: c.money(cost.q), count: c.count(n) },
        refs: [...baked.refs, cost.e, ...c.all('SUPPER', n.where)], score: c.ask(n),
        when: [...when, ...cost.when, ...baked.when, c.is(baked.cost, '>', a + 1e-4), cheapSince(c, baked.d + 1, a),
        ...noBaking(c, baked.d + 1, d),
          hungry(c, d)] }; }); },

  'hunger-13': (c) => by(c.all('SUPPER', { d: c.week, ate: 1, from: 'friend' }).filter((e) => resident(e.giver)),
    (e) => `${e.giver}|${e.d}`).filter((rows) => rows.length >= 2).map((rows) => {
    const [{ giver, d }] = rows, n = q('SUPPER', { d, ate: 1, from: 'friend', giver }, 'distinct', 'who');
    return { fills: { name: c.name(giver), count: c.count(n), trade: c.role(giver), day: c.day(rows[0], 'd'),
      after: c.count(q('SUPPER', { d, ate: 0 }), { unit: 'resident' }) }, refs: rows, score: rows.length,
      when: [c.is(n, '>=', 2), hungry(c, d)] }; }),

  // Grain landed is in LARDER, day by day. SHIP says that the ship called, and that she had so much aboard.
  'hunger-14': (c) => { const missed = (d) => q('SUPPER', { d, ate: 0 }), was = c.week.map((d) => d - 7);
    return c.all('SHIP', { d: c.week }).map((e) => { const landed = sum('LARDER', { food: 'grain', d: e.d }, 'landed');
      if (!(c.ask(landed) <= (e.cargo?.grain ?? 0))) return null;
      return { fills: { before: c.count(missed(was)), after: c.count(missed(c.week)), total: c.count(landed), day: c.day(e, 'd') },
        refs: [e, ...c.all('LARDER', { food: 'grain', d: e.d })], score: c.ask(landed),
        when: [...[was, c.week].map((d) => c.is(q('SUPPER', { d }, 'distinct', 'd'), '==', 7)), c.is(missed(c.week), '>=', 2),
          c.is(over(missed(c.week), missed(was)), '<=', 0.75), c.is(landed, '>=', 2)] }; }); },

  'hunger-15': (c) => { const to = last(c); return c.all('SUPPER', { d: to, ate: 0, who: FOLK }).map((e) => {
    const day = q('SUPPER', { who: e.who, ate: 1, d: [0, to] }, 'last', 'd'), d = c.ask(day); if (d === null) return null;
    return { fills: { name: c.name(e.who), trade: c.role(e.who), day: c.day(day) }, refs: [e], score: to - d,
      when: [c.is(day, '<=', to - 2), c.is(day, '>=', to - 6), c.is(q('SUPPER', { who: e.who, ate: 0, d: [d + 1, to] }), '==', to - d),
        hungry(c, to)] }; }); },

  'hunger-16': (c) => missedThenFed(c, c.week).map((e) => ({
    fills: { name: c.name(e.who), day: c.day(e, 'd'), friend: c.name(e.giver) },
      refs: [e, ...c.all('SUPPER', { who: e.who, d: e.d - 1 })], score: 1,
    when: [c.is(q('SUPPER', { who: e.who, d: e.d - 1, ate: 0 }), '==', 1), hungry(c, e.d - 1)] })),

  // Out of work: the last the log has of them is leaving a job. Somebody it has never seen in one may be anything.
  'hunger-17': (c) => { const d = last(c), loaf = cheapest(d);
    return c.all('SUPPER', { d, ate: 0, who: FOLK }).flatMap((e) => ['dismiss', 'quit'].map((op) => {
    const past = { who: e.who, op: ['hire', 'dismiss', 'quit'], d: [0, d] }, coins = q('MONEY', { who: e.who, d }, 'last', 'coins');
    if (!apart(c, loaf, coins)) return null;
    return { fills: { cost: c.money(loaf, SPOKEN), before: c.money(coins, SPOKEN), count: c.words(its(e, 'nights')) }, people: [e.who],
      refs: [e, ...c.all('JOB', past).slice(-1)], score: e.nights,
      when: [c.is(its(e, 'nights'), '>=', 2), c.is(q('JOB', past, 'last', 'op'), '==', op), c.is(coins, '>=', 0),
        // "I have": nothing has come in or gone out since breakfast
        c.is(q('INCOME', { who: e.who, d }), '==', 0), c.is(q('SALE', { buyer: e.who, d }), '==', 0),
        c.is(minus(loaf, coins), '>', 0), hungry(c, d)] }; })); },

  'hunger-18': (c) => by(queues(c, c.week), (e) => `${e.firm}|${e.d}`).map((es) => {
    const [{ firm, d }] = es, away = unique(es.flatMap((e) => e.turnedAway)), baker = bakerOf(c, firm),
      n = away.length ? crowd(c, es, away) : null, [grain] = c.all('STOCK', { firm, good: 'grain', d });
    if (!baker || !n || !grain) return null;
    return { fills: { day: c.day(es[0], 'd'), count: c.words(n) }, people: [baker.who], refs: [grain, ...es], score: away.length,
      when: [...baker.when, c.is(n, '>=', 2), c.is(its(grain, 'open'), '<', 1), c.is(its(grain, 'close'), '<', 1),
      c.is(sum('MAKE', { firm, good: 'bread', d }), '==', 0), c.is(q('SALE', { d, spot: BAKERY, seller: baker.who }), '==',
        0), hungry(c, d)] }; }),

  'hunger-19': (c) => by(c.all('SUPPER', { d: c.week, ate: 1, from: 'friend', who: FOLK }).filter((e) => resident(e.giver)),
    (e) => `${e.giver}|${e.who}`).filter((rows) => rows.length >= 2).map((rows) => {
    const [{ giver, who }] = rows, d = last(c), n = q('SUPPER', { who, giver, from: 'friend', ate: 1, d: c.week }),
      shop = noShop(c, giver, FOODS); if (!shop) return null;
    return { fills: { friend: c.name(who), count: c.words(n) }, people: [giver], refs: rows, score: rows.length,
      when: [c.is(n, '>=', 2), c.is(q('HOLD', { d, s: EVENING, good: FOODS }), '>=', 1),
        c.is(sum('HOLD', { who: giver, d, s: EVENING, good: FOODS }), '==', 0),
        ...shop, hungry(c, d)] }; }),

  'hunger-20': (c) => { const d = last(c), n = q('SUPPER', { d, ate: 0 });
    return breadCaps(c, d).flatMap(({ a, when }) => unique(c.all('MAKE', { good: 'bread', d: [0, d] }).map((e) => e.firm)).map((firm) => {
      const baked = lastBaked(c, { firm }), baker = bakerOf(c, firm), cost = lawful(c, a, ...c.week);
      if (!baked || !baker || !cost) return null;
      const lawfully = c.money(cost.q, SPOKEN), before = c.money(baked.cost, SPOKEN); if (lawfully.text === before.text) return null;
      return { fills: { cost: lawfully, before, count: c.words(n) }, people: [baker.who], refs: [...baked.refs, cost.e], score: c.ask(n),
        when: [...when, ...inForce(c, baked.d + 1), ...cost.when, ...baked.when, ...baker.when, c.is(baked.cost, '>', a),
          cheapSince(c, baked.d + 1, a, { firm }),
          hungry(c, d)] }; })); },

  'hunger-24': (c) => bareHomes(c).map((x) =>
    ({ fills: { count: c.count(x.n), place: x.place }, refs: x.refs, when: x.when, score: x.score })),
};

/** The same c, which remembers what it has been told: many ways of one line, and many lines, ask the same thing. */
const wise = new WeakMap();
function remembering(c) {
  if (wise.has(c)) return wise.get(c);
  const told = new Map(), once = (f) => (x) => { const k = JSON.stringify(x); if (!told.has(k)) told.set(k, f(x)); return told.get(k); };
  const mine = { ...c, ask: once(c.ask), holds: once(c.holds) }; wise.set(c, mine); return mine;
}
/** Each binder gives only what is true, most telling first. story/claims.js asks everything again. */
// Bound and tested, but not printed: no second reader could sign them, for the reasons given. Taken out of the default export, which is all
// that the game reads. When the log can prove one, delete its entry here and sign it.
export const HELD = {
  'hunger-14': 'bakers land grain by an order of their own, so LARDER.landed is not what the ship brought',
};
const signedOnly = (all) => Object.fromEntries(Object.entries(all).filter(([id]) => !HELD[id]));
/** Every line, those held back too. For the tests. */
export const EVERY = Object.fromEntries(Object.entries(LINES).map(([id, find]) => [id, (given) => { const c = remembering(given);
  return (c.week ? find(c) : []).filter((x) => x && x.when.every((w) => c.holds(w))).sort((a, b) => b.score - a.score); }]));
export default signedOnly(EVERY);
