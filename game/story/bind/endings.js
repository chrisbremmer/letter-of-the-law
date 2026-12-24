// Binders for lab/writing/endings.json: how a term ends, how it opens, and trust going up or down (CONTRACTS 8.3, tests/tale/BINDERS.md).
// Called by story/paper.js, and by whoever fills letters and gossip, with the c of story/claims.js.
//
// WHEN A LINE SPEAKS. "Now" is the night of c.week[1], a Sunday, and "last night" is that Sunday's supper. A week-opening line speaks on
//   the Monday c.week[0]: "last week" is the seven days before it, and nothing later is asked, but for that Monday morning itself.
// WHERE THE FACTS COME FROM
//   The chest     TREASURY.balance is written at dawn. A Sunday closes with END.purse, or with that dawn and what moved after it. Any other
//                 day closes with the next dawn. What moves in slot 3 may lie on either side of the balance, so on a Sunday with such a
//                 movement and no END nobody knows what is left, and the line is silent.
//   Purses        MONEY is counted at breakfast. What somebody "has" on Sunday night needs a count that evening (slot 9 to 11).
//   Town trust    TRUST has old and new for each person each Sunday. The town's is their average, or the row of person -1 if there is one.
//   Fines         `sum` is what somebody was fined, `paid` what the chest got. A `paid` that is no number gives no line.
//   Who lives by  STREET knows houses and not people, so HOUSE is asked as well wherever a line says "neighbours" or "of us".
//   A petition    `asks` is read as the shorthand of a ticket ("repeal obj=rat", "require own bucket amt=1i#household"). `answeredBy` alone
//                 does not say that this law is what they wanted: "asked for it" also needs the same kind of rule about the same thing.
//                 In any other form, the lines that need it stay silent.
// Lines that no record can prove are in DROPPED, at the end, each with its reason.
import { GOODS, SPOTS } from '../../sim/data.js';
import { fromShort, validateRule } from '../../clerk/rules.js';
import { OBJ } from '../../clerk/words.js';
import { ROSTER } from '../../data/roster.js';

const DUSK = [9, 11];                                    // the evening count of what everybody has
// "Below 15" is the script's condition. DESIGN section 8 ends a term below 25, so between the two these lines stay silent.
const MARK = 15;
const WON = ['survived', 'tolerated', 'missed'], ENDED = ['repeal', 'expire', 'suspend'], SHIP = -2, WILF = 6, BIG = 1e9, TINY = 1e-6;
const OUT = [-BIG, -TINY], IN = [TINY, BIG], MANY = { many: true };
const resident = (id) => Number.isInteger(id) && id >= 0 && id <= 202;
const players = (law) => /^L[1-9]/.test(law), crowns = (law) => /^C/.test(law);
const unique = (xs) => [...new Set(xs)];
/** A pair of numbers in `where` would be a range, so a pair says one of them twice. */
const listed = (xs) => (xs.length === 2 ? [...xs, xs[1]] : xs);
const best = (xs, key, n = 5) => [...xs].sort((a, b) => key(b) - key(a)).slice(0, n);
const top = (map, n) => best([...map], ([, v]) => v, n);

// ---- queries --------------------------------------------------------------------------------------------------------
const q = (k, where, get = 'count', of) => (of === undefined ? { k, where, get } : { k, where, get, of });
const sum = (k, where, of) => q(k, where, 'sum', of), last = (k, where, of) => q(k, where, 'last', of);
const first = (k, where, of) => q(k, where, 'first', of), distinct = (k, where, of) => q(k, where, 'distinct', of);
const minus = (a, b) => ({ get: 'minus', a, b }), over = (a, b) => ({ get: 'over', a, b });
const plus = (...xs) => xs.reduce((a, b) => ({ get: 'plus', a, b }));
const negative = (x) => minus(x, plus(x, x)), one = (x) => over(x, x), times = (a, b) => over(a, over(one(b), b));
/** Two sums that also differ in print: parts of a coin may round to the same words. */
const differ = (c, a, b) => (c.money(a).text !== c.money(b).text ? [] : false);
/** One field of one record. */
const its = (e, of) => first(e.k, e.ref ? { week: Number(e.ref.split(':')[1]), id: e.id } : { id: e.id }, of);

/** One candidate, if all of `when` holds. false in it: it cannot be shown. The fills are only made for what is true. */
const tell = (c, when, make) => { const all = when.flat(9);
  return all.every((w) => w && c.holds(w)) ? [{ ...make(), when: all }] : []; };
const KNOWN = new WeakMap();
const once = (c, key, read) => { const m = KNOWN.get(c) ?? KNOWN.set(c, new Map()).get(c);
  if (!m.has(key)) m.set(key, read()); return m.get(key); };
/** A line about the week: t has its first and last day, and the days of the term up to then. */
const weekly = (make) => (c) => { const t = once(c, 'time', () => { const base = c.ask({ get: 'term', where: {}, of: 'base' });
  return c.week && base !== null && { base, from: c.week[0], to: c.week[1], term: [base, c.week[1]], past: [0, c.week[1]] }; });
return t ? make(c, t) : []; };
/** A line about one law. The law was made by the magistrate, or was there before: a duty of the Crown is no law of theirs. */
const lawful = (make) => weekly((c, t) => (c.law?.id && !crowns(c.law.id) ? make(c, t, c.law.id) : []));

// ---- laws -----------------------------------------------------------------------------------------------------------
const lastOp = (law, d) => last('LAW', { law, d: [0, d] }, 'op');
const inForce = (c, law, d) => [c.is(q('LAW', { law, op: 'start', d: [0, d] }), '>=', 1),
  ENDED.map((op) => c.is(lastOp(law, d), '!=', op))];
/** A law is quoted as it was first typed, which will not do once its words were changed. */
const unchanged = (c, law, d) => c.is(q('LAW', { law, op: 'amend', d: [0, d] }), '==', 0);
/** Every law there had been by that day. live: those in force. when: that this is so. */
function book(c, d) {
  return once(c, `book${d}`, () => {
    const all = unique(c.all('LAW', { op: 'start', d: [0, d] }).map((e) => e.law)), op = new Map(all.map((x) => [x, c.ask(lastOp(x, d))]));
    const live = all.filter((x) => !ENDED.includes(op.get(x)));
    return { all, live, op, n: (ids) => distinct('LAW', { law: ids, op: 'start', d: [0, d] }, 'law'),
      when: [c.is(distinct('LAW', { op: 'start', d: [0, d] }, 'law'), '==', all.length),
        all.map((x) => (live.includes(x) ? ENDED.map((o) => c.is(lastOp(x, d), '!=', o)) : c.is(lastOp(x, d), '==', op.get(x))))] }; });
}
/** The rules as they stood that week. The book knows today's, and keeps the old ones. */
function rulesOf(c, d) {
  const week = c.ask({ get: 'term', where: { d }, of: 'week' }), old = (c.law.history ?? []).filter((h) => h.oldRules?.length);
  return old.find((h) => h.week > week)?.oldRules ?? (c.law.rules?.length ? c.law.rules : old.at(-1)?.oldRules ?? []);
}
const goodsOf = (r) => [r.obj ?? []].flat().flatMap((o) => OBJ[o]?.goods ?? []);
const COINS = { coin: 2, sixpence: 1 };                  // in engine coins

/** What the bounty has taken in: only one kind of thing, or null. */
function bounty(c, law, d) {
  const where = { law, act: 'surrender', d }, all = c.all('CLAIM', where), good = all[0]?.good;
  if (!GOODS[good] || GOODS[good].coin || GOODS[good].service) return null;
  return { all, good, where: { ...where, good }, item: (form) => c.good(all[0], 'good', form),
    when: [c.does('bounty'), c.is(q('CLAIM', where), '==', c.ask(q('CLAIM', { ...where, good })))] };
}
/** What the law pays for one: what somebody got, and a figure in the law. */
function rate(c, law, d) {
  const e = c.all('CLAIM', { law, act: 'surrender', d: [0, d] }).findLast((x) => x.paid > 0 && !x.owed); if (!e) return null;
  const each = over(its(e, 'paid'), its(e, 'n')), n = c.ask(each);
  return { e, each, n, when: [c.is(each, '==', n), c.is(last('LAW', { law, op: ['start', 'amend'], d: [0, d] }, 'amounts'), 'has', n),
    c.is(q('LAW', { law, op: 'amend', d: [e.d + 1, d] }), '==', 0)] };
}

// ---- money ----------------------------------------------------------------------------------------------------------
const dawn = (d) => first('TREASURY', { d }, 'balance'), moved = (d, s) => sum('TREASURY', { d, s }, 'sum');
/** What was in the chest as that day ended. */
function chest(c, d) {
  if (c.ask(q('END', { d }))) return last('END', { d }, 'purse');
  if (d % 7 !== 6 && c.ask(dawn(d + 1)) !== null) return dawn(d + 1);
  // before the balance or after it? Nobody can say, and this asks for a figure that is not there
  if (c.ask(q('TREASURY', { d, s: 3, sum: [-BIG, BIG] }))) return last('END', { d }, 'purse');
  return plus(dawn(d), moved(d, [4, 11]));
}
const owes = (c, t) => c.is(chest(c, t.to), '<', 0), empty = (c, t) => c.is(chest(c, t.to), '<=', 0);
/** Accounts that are no law on the notice board: the head tax, the poor money, and the fines for theft. LEDGER keeps them beside the laws. */
const CUSTOM = ['poll', 'relief', 'theft'];
/** What the laws have moved for somebody, everything added up. */
const net = (who, d, law) => (law ? sum('LEDGER', { who, d, law }, 'sum')
  : minus(sum('LEDGER', { who, d }, 'sum'), sum('LEDGER', { who, d, law: CUSTOM }, 'sum')));
const stood = (who, law, d) => last('LEDGER', { who, law, d: [0, d] }, 'total');
/** The same for everybody, for finding candidates: who -> coins. */
const nets = (c, d, law) => once(c, `net${d}|${law}`, () => { const m = new Map();
  for (const e of c.all('LEDGER', { d, ...(law && { law }) })) if (resident(e.who) && (law || !CUSTOM.includes(e.law))) m.set(e.who, (m.get(e.who) ?? 0) + e.sum);
  return m; });
const totals = (c, law, d) => new Map(c.all('LEDGER', { law, d: [0, d] }).filter((e) => resident(e.who)).map((e) => [e.who, e.total]));
/** Nobody has as much of it: everybody with a gain in any week is compared. */
function most(c, who, d) {
  const gain = { d, sum: IN }, all = unique(c.all('LEDGER', gain).map((e) => e.who));
  return [c.is(distinct('LEDGER', gain, 'who'), '==', all.length),
    all.filter((x) => x !== who).map((x) => c.is(minus(net(who, d), net(x, d)), '>', 0))];
}
/** The largest total that any one law has ever stood at for anybody, still standing. */
function topOfAll(c, t) {
  const all = { d: t.past }, max = c.ask(q('LEDGER', all, 'max', 'total')); if (!(max > 0)) return [];
  return c.all('LEDGER', { ...all, total: max }).filter((e) => resident(e.who)).map((e) => ({ who: e.who, law: e.law, e,
    q: stood(e.who, e.law, t.to), when: [c.is(q('LEDGER', all, 'max', 'total'), '==', max), c.is(stood(e.who, e.law, t.to), '==', max)] }));
}
/** The law was the largest payment out of the chest: every other law, and every other reason, took less. */
function dearest(c, t, law) {
  const out = { d: t.term, sum: OUT }, of = (where) => sum('TREASURY', { ...out, ...where }, 'sum'), groups = new Map();
  for (const e of c.all('TREASURY', out)) groups.set(e.law ? `L${e.law}` : `W${e.why}`, e.law ? { law: e.law } : { law: null, why: e.why });
  if (!groups.has(`L${law}`)) return [false];
  return [c.is(minus(of({}), plus(...[...groups.values()].map(of))), '==', 0),
    [...groups.values()].filter((g) => g.law !== law).map((g) => c.is(minus(of(g), of({ law })), '>', 0))];
}
const cash = (c, where) => c.all('FINE', where).every((e) => typeof e.paid === 'number');
/** Fines are paid in full, so that the sum in print is what the chest got. */
const inFull = (c, where) => [cash(c, where) ? [] : false, c.is(minus(sum('FINE', where, 'paid'), sum('FINE', where, 'sum')), '==', 0)];
/** Whoever was fined paid it: an owner may have paid for them, and then it cost them nothing. */
const ownPurse = (c, who, where) => c.is(minus(q('FINE', { ...where, who }), q('FINE', { ...where, who, payer: who })), '==', 0);
const byWho = (list, of) => { const m = new Map();
  for (const e of list) if (resident(e.who)) m.set(e.who, (m.get(e.who) ?? 0) + (of ? e[of] : 1)); return m; };

// ---- trust ----------------------------------------------------------------------------------------------------------
const SCALE = [0, 100];
/** Town trust as the week ended (new), or as the one before it did (old). */
const mood = (c, t, of) => (c.ask(q('TRUST', { who: -1, d: t.to, new: SCALE })) ? last('TRUST', { who: -1, d: t.to, new: SCALE }, of)
  : over(sum('TRUST', { d: t.to, new: SCALE }, of), q('TRUST', { d: t.to, new: SCALE })));
const own = (who, t, of) => last('TRUST', { who, d: t.to, new: SCALE }, of);
const turned = (c, t) => minus(mood(c, t, 'new'), mood(c, t, 'old'));
const rose = (c, t) => c.is(turned(c, t), '>', 0), fell = (c, t) => c.is(turned(c, t), '<', 0);
/** Counters are rounded down. The two figures must differ in print as well. */
const shown = (c, a, b) => { const hi = Math.floor(Math.max(c.ask(a), c.ask(b)) + TINY), [up, low] = c.ask(a) > c.ask(b) ? [a, b] : [b, a];
  return [c.is(up, '>=', hi), c.is(low, '<', hi - TINY)]; };
const thinks = (c, who, t, up = true) => c.is(minus(own(who, t, 'new'), own(who, t, 'old')), up ? '>' : '<', 0);
const opinions = (c, t) => new Map(c.all('TRUST', { d: t.to, new: SCALE }).filter((e) => resident(e.who)).map((e) => [e.who, e]));

// ---- offences: "none" is only true if somebody was counting ---------------------------------------------------------
const counted = (c) => c.is(q('OFFENCE', {}), '>', 0);
const clean = (c, who, d, law) => c.is(q('OFFENCE', { who, d, ...(law && { law }) }), '==', 0);

// ---- houses ---------------------------------------------------------------------------------------------------------
/** Every occupied house as it stood that day: { e, street, row }. */
const houses = (c, d) => once(c, `houses${d}`, () => {
  const rows = new Map(c.all('STREET', {}).map((e) => [e.home, e])), now = new Map();
  for (const e of c.all('HOUSE', { d: [0, d] })) if (Number.isInteger(e.home)) now.set(e.home, e);
  return [...now.values()].filter((e) => e.folk?.length && rows.has(e.home)).map((e) => ({ e, row: rows.get(e.home),
    street: rows.get(e.home).street })); });
const houseOf = (c, who, d) => houses(c, d).find((h) => h.e.folk.includes(who));
/** They live there, and the house stands on that street. */
const lives = (c, who, d) => { const h = houseOf(c, who, d);
  return h ? [c.is(last('HOUSE', { home: h.e.home, d: [0, d] }), '==', `E${h.e.id}`), c.is(its(h.e, 'folk'), 'has', who),
    c.is(first('STREET', { home: h.e.home }, 'street'), '==', h.street)] : [false]; };
/** Every home on that street has been counted, so "all" of them are known. */
const wholeStreet = (c, street, d) => { const homes = unique(c.all('STREET', { street }).map((e) => e.home));
  return c.is(distinct('HOUSE', { home: listed(homes), d: [0, d] }, 'home'), '==', homes.length); };
const evening = (who, good, d) => last('HOLD', { who, good, d, s: DUSK }, 'n');
const held = (who, good, d) => sum('HOLD', { who, good, d, s: DUSK }, 'n');

// ---- bread ----------------------------------------------------------------------------------------------------------
/** No bread from any hand on these days: none sold, none in a shop at opening or closing, none baked, landed or handed out by the town. */
const noBread = (c, from, to) => { const d = [from, to], n = to - from + 1, stock = { good: 'bread', d };
  return [c.is(q('SALE', { made: 'bread', d }), '==', 0), c.is(distinct('STOCK', stock, 'd'), '==', n),
    ['open', 'close'].map((x) => c.is(q('STOCK', stock, 'max', x), '==', 0)), c.is(distinct('LARDER', { d }, 'd'), '==', n),
    ['made', 'landed', 'handed'].map((x) => c.is(sum('LARDER', { food: 'bread', d }, x), '==', 0))]; };
const unfed = (d, more) => distinct('SUPPER', { ate: 0, d, ...more }, 'who');
/** The last loaf sold in town by that day, and that no bakery has had one since. */
function breadless(c, d) {
  const e = c.all('SALE', { made: 'bread', d: [0, d] }).at(-1); if (!e || e.d >= d) return null;
  return { e, gap: d - e.d, when: [c.is(last('SALE', { made: 'bread', d: [0, d] }, 'd'), '==', e.d), noBread(c, e.d + 1, d)] };
}
/** The lowest price asked in town on two days. Even the dearest shop is now below what the cheapest took then. */
function cheaper(c, good, then, now) {
  const at = (d) => ({ made: good, named: good, d }), asks = (d) => c.all('PRICE', at(d)).filter((e) => e.seller !== SHIP);
  const who = listed(unique([...asks(then), ...asks(now)].map((e) => e.seller))),
    low = (d) => q('PRICE', { ...at(d), seller: who }, 'min', 'price');
  return { before: low(then), after: low(now), refs: [...asks(now), ...asks(then)].slice(0, 4),
    when: [c.is(minus(low(then), q('PRICE', { ...at(now), seller: who }, 'max', 'price')), '>', 0), differ(c, low(then), low(now))] };
}

// ---- petitions ------------------------------------------------------------------------------------------------------
/** What was asked for, as shorthand: { words, is }. is: the condition that it says so. */
const asked = (c, p) => { const words = [p.asks ?? []].flat().filter((x) => typeof x === 'string');
  return words.map((x) => ({ words: x, is: c.is(its(p, 'asks'), Array.isArray(p.asks) ? 'has' : '==', x) })); };
const asksFor = (c, p, test) => asked(c, p).find((x) => test.test(x.words));
/** The rules it asks for. A repeal, or words that are no shorthand, ask for none. */
const wants = (c, p) => asked(c, p).flatMap((x) => { let rules = [];
  try { rules = fromShort(x.words).filter((r) => !validateRule(r).length); } catch { /* not shorthand */ }
  return rules.map((rule) => ({ rule, is: x.is })); });
/** This law is what they asked for: the same kind of rule, on the same act and the same thing. */
const askedFor = (c, p, d) => { const same = (a, b) => (a.length ? a.some((x) => b.includes(x)) : !b.length), now = rulesOf(c, d);
  const hit = wants(c, p).find(({ rule }) => now.some((r) => r.do === rule.do && (r.act ?? null) === (rule.act ?? null)
    && same(goodsOf(rule), goodsOf(r))));
  return hit ? [hit.is, c.is(its(p, 'answeredBy'), '==', c.law.id), c.does(hit.rule.do)] : false; };

// =====================================================================================================================
const won = (c, t) => c.is(q('END', { how: WON, d: t.to }), '==', 1);
const ends = (t, of) => last('END', { d: t.to }, of), end = (c, t) => c.all('END', { d: t.to });

const winning = {
  'win-gossip-02': weekly((c, t) => { const left = ends(t, 'purse');
    return top(byWho(c.all('FINE', { d: t.term }), 'sum'), 12).flatMap(([who, n]) => { const where = { who, payer: who, d: t.term },
      fines = sum('FINE', where, 'paid');
    return tell(c, [won(c, t), c.is(left, '>', 0), inFull(c, where), ownPurse(c, who, { d: t.term }),
      c.is(fines, '>', 0),
      c.is(minus(plus(fines, fines), left), '>=', 0), c.is(minus(left, fines), '>=', 0)],                       // half of it, and not more
    () => ({ fills: { total: c.money(left), first: c.first(who), after: c.money(minus(left, fines)) },
      refs: [...end(c, t), ...c.all('FINE', where)], score: n })); }); }),

  'win-gossip-04': lawful((c, t, law) => { const b = bounty(c, law, t.past), e = c.all('LAW', { law, op: 'repeal', d: t.past }).at(-1);
    if (!b || !e) return [];
    // whatever else pays for things, however it began
    const { good } = b, other = { do: ['bounty', 'subsidise', 'award'], d: t.past }, laws = unique(c.all('LAW', other).map((x) => x.law));
    const ago = minus({ get: 'term', where: { d: t.to + 1 }, of: 'week' }, { get: 'term', where: { d: e.d }, of: 'week' });
    const own_ = c.all('HOLD', { good, d: t.to, s: DUSK }).filter((x) => resident(x.who) && x.n >= 2);
    return best(own_, (x) => x.n, 12).flatMap(({ who, n }) => { const since = { who, good, d: [e.d - 1, t.to], s: DUSK };
      return tell(c, [won(c, t), b.when, c.is(lastOp(law, t.to), '==', 'repeal'), c.is(its(e, 'd'), '==', e.d), c.is(ago, '>=', 2),
        c.is(sum('CLAIM', { ...b.where, d: [e.d - 7, e.d - 1] }, 'paid'), '>', 0),              // until then they did pay
        c.is(distinct('LAW', other, 'law'), '==', laws.length),                  // no other bounty pays for them now
        laws.map((x) => c.is(q('LAW', { law: x, op: ['repeal', 'expire'], d: t.past }), '>=', 1)),
        c.is(evening(who, good, t.to), '>=', 2), c.is(distinct('HOLD', since, 'd'), '==', t.to - e.d + 2),      // "still": every evening
        c.is(minus(q('HOLD', since, 'min', 'n'), evening(who, good, t.to)), '>=', 0)],                 // and never fewer: none is new
      () => ({ fills: { item: b.item(MANY), weeks: c.weeks(ago), first: c.first(who), count: c.words(evening(who, good, t.to)) },
        refs: [e, ...c.all('HOLD', { who, good, d: t.to, s: DUSK })], score: n })); }); }),

  'win-gossip-06': weekly((c, t) => { const mind = opinions(c, t), gains = nets(c, t.term);
    const fans = best([...byWho(c.all('FINE', { d: t.term }))].filter(([x, n]) => n >= 2 && mind.get(x)?.new > 50), ([, n]) => n, 3);
    const foes = top(new Map([...gains].filter(([x, n]) => n > 0 && mind.get(x)?.new < 50)), 3);
    return fans.flatMap(([me, n]) => foes.flatMap(([who]) => tell(c, [won(c, t), c.is(own(me, t, 'new'), '>', 50),
      c.is(q('FINE', { who: me, d: t.term }), '>=', 2), c.is(own(who, t, 'new'), '<', 50), c.is(net(who, t.term), '>', 0)],
    () => ({ fills: { count: c.times(q('FINE', { who: me, d: t.term })), first: c.first(who), gain: c.money(net(who, t.term)) },
      refs: [...c.all('FINE', { who: me, d: t.term }), ...c.all('LEDGER', { who, d: t.term }), ...end(c, t)], people: [me], score: n }))));
        }),

  'win-headline-01': weekly((c, t) => { const start = c.all('LAW', { op: 'start', d: t.term }).find((e) => players(e.law));
    if (!start) return [];
    return top(nets(c, t.term), 1).flatMap(([who]) => { const left = ends(t, 'purse'), gain = net(who, t.term);
      const before = last('MONEY', { who, d: start.d - 1 }, 'coins'), now = last('MONEY', { who, d: t.to, s: DUSK }, 'coins'),
        more = minus(now, before);
      return tell(c, [won(c, t), c.is(gain, '>', 0), most(c, who, t.term), c.is(minus(gain, left), '>', 0), c.is(minus(more, left), '>', 0),
        c.is(q('LAW', { law: start.law, op: 'start', d: start.d }), '==', 1),
        c.is(q('LAW', { op: 'start', law: book(c, t.to).all.filter(players), d: [t.base, start.d - 1] }), '==', 0)],     // "the first law"
      () => ({ fills: { weeks: c.weeks(ends(t, 'week')), total: c.money(left), name: c.name(who), trade: c.role(who), gain: c.money(more) },
        refs: [...c.all('LEDGER', { who, d: t.to }), ...end(c, t), start], score: c.ask(more) })); }); }),

  'win-headline-02': weekly((c, t) => { const b = book(c, t.to), dead = b.all.filter((x) => !b.live.includes(x));
    if (b.live.length < 2 || !dead.length) return [];
    return [...nets(c, t.past).keys()].filter((who) => b.all.every((x) => c.all('LEDGER', { who, law: x }).at(-1)?.total > 0)).slice(0, 5)
      .flatMap((who) => tell(c, [won(c, t), b.when, c.is(b.n(b.live), '>=', 2), dead.map((x) => c.is(lastOp(x, t.to), '==', 'repeal')),
        b.all.map((x) => c.is(stood(who, x, t.to), '>', 0))],
      () => ({ fills: { count: c.count(b.n(b.live)), total: c.count(b.n(b.all)), name: c.name(who), trade: c.role(who) },
        refs: [...b.all.map((x) => c.all('LEDGER', { who, law: x }).at(-1)), ...end(c, t)], score: b.all.length }))); }),

  'win-headline-05': weekly((c, t) => { const about = new Map();
    for (const p of c.all('PETITION', { d: t.past })) {
      const a = GOODS[p.good] && wants(c, p).find(({ rule: r }) => ['cap', 'floor'].includes(r.do) && ['sell', 'buy'].includes(r.act)
        && ['coin', 'sixpence', 'pct'].includes(r.amt.unit) && goodsOf(r).includes(p.good)); if (!a) continue;
      about.set(p.good, [...about.get(p.good) ?? [], { p, a }]); }
    return [...about].flatMap(([good, all]) => { const { p } = all[0], fell_ = cheaper(c, good, p.d, t.to);
      const n = q('PETITION', { id: listed(all.map((x) => x.p.id)), good, answeredBy: null });
      return tell(c, [won(c, t), all.map((x) => x.a.is), c.is(n, '>=', 2), c.is(n, '==', all.length), fell_.when,
        // LAW does not say of what, so there may be none at all but those that pay for things handed in, and none of these was
        c.is(q('LAW', { do: ['ban', 'require', 'tax', 'subsidise', 'cap', 'floor', 'ration', 'schedule', 'license', 'first'] }), '==', 0),
        c.is(q('CLAIM', { good }), '==', 0)],
      () => ({ fills: { item: c.good(p, 'good'), count: c.count(n), before: c.money(fell_.before), after: c.money(fell_.after) },
        refs: [...all.map((x) => x.p), ...fell_.refs], score: all.length })); }); }),

  'win-lead-01': lawful((c, t, law) => { const mine = book(c, t.to).all.filter(players), days = ends(t, 'breadDays'),
    whole = Math.floor(c.ask(days) ?? 0);
    const passed = distinct('LAW', { law: mine, op: 'start', d: t.term }, 'law');
    return topOfAll(c, t).filter((x) => x.law === law && players(law)).flatMap((x) => c.all('PETITION', { answeredBy: x.law })
      .filter((p) => p.who !== x.who && resident(p.who)).flatMap((p) => tell(c, [won(c, t), c.is(ends(t, 'purse'), '>', 0), x.when,
        c.is(passed, '>=', 2), c.is(days, '>=', Math.max(2, whole)), c.is(days, '<', whole + 0.5),              // so it is not rounded up
        inForce(c, x.law, t.to), unchanged(c, x.law, t.to), askedFor(c, p, t.to),
          c.is(stood(p.who, x.law, t.to), '<', 0)],
      () => ({ fills: { weeks: c.weeks(ends(t, 'week')), count: c.count(passed), total: c.money(ends(t, 'purse')), after: c.count(days),
        name: c.name(x.who), trade: c.role(x.who), gain: c.money(x.q), law: c.typed(x.law), friend: c.name(p.who),
        cost: c.money(negative(stood(p.who, x.law, t.to))) }, refs: [x.e, p, ...end(c, t)], score: x.e.total })))); }),

  'win-petition-01': lawful((c, t, law) => top(totals(c, law, t.to), 5).flatMap(([who, n]) => tell(c, [won(c, t), inForce(c, law, t.to),
    unchanged(c, law, t.to), c.is(stood(who, law, t.to), '>', 0)],
  () => ({ fills: { law: c.typed(), gain: c.money(stood(who, law, t.to)) }, refs: [c.all('LEDGER', { who, law }).at(-1), ...end(c, t)],
    people: [who], score: n })))),

  'win-clerk-01': weekly((c, t) => { const b = book(c, t.to), mine = b.all.filter(players), yours = b.all.filter((x) => !crowns(x));
    const all = q('LAW', { law: yours, op: ['start', 'amend', 'repeal'], d: t.term });
    const again = q('LAW', { law: mine, op: ['amend', 'repeal'], d: t.term });
    return tell(c, [won(c, t), c.is(again, '>=', 1), c.is(q('LAW', { law: yours, op: ['suspend', 'exempt'], d: t.term }), '==', 0)],
      () => ({ fills: { count: c.count(all), total: c.count(again) }, refs: [...c.all('LAW', again.where), ...end(c, t)], score: 1 })); }),

  'win-notice-01': weekly((c, t) => { const b = book(c, t.to); if (b.live.length < 2) return [];
    const under = new Map(); for (const e of c.all('FINE', { law: b.live, d: t.past })) if (resident(e.who)) under.set(e.who,
      (under.get(e.who) ?? new Set()).add(e.law));
    return best([...under], ([, laws]) => laws.size).flatMap(([who, laws]) => { const n = distinct('FINE', { who, law: b.live, d: t.past },
      'law');
      return tell(c, [won(c, t), b.when, c.is(b.n(b.live), '>=', 2), c.is(n, '>=', 1)],
        () => ({ fills: { day: c.day(ends(t, 'd')), count: c.count(b.n(b.live)), name: c.name(who), total: c.count(n) },
          refs: [...c.all('FINE', { who, law: b.live }), ...end(c, t)], score: laws.size })); }); }),
};

// ---------------------------------------------------------------------------------------------------------------------
/** Everybody whom this law left unpaid, and with what. */
const unpaid = (c, law, d, more) => c.all('CLAIM', { law, d, owed: IN, ...more }).filter((e) => resident(e.who));
/** The town took a loan and let the lender off a law, which stands as it did. */
const lent = (c, t) => c.all('LOAN', { d: t.term }).filter((e) => resident(e.lender) && e.law);

const bankruptcy = {
  'bankrupt-gossip-01': weekly((c, t) => best(c.all('CLAIM', { d: [t.from, t.to - 1], paid: IN }).filter((e) => resident(e.who)),
    (e) => e.paid)
    .flatMap((e) => { const got = sum('CLAIM', { who: e.who, d: e.d }, 'paid');
      return tell(c, [empty(c, t), c.is(dawn(e.d), '>', 0), c.is(chest(c, e.d), '>', 0), c.is(got, '>', 0)],    // "it wasn't", all that day
        () => ({ fills: { day: c.day(e, 'd'), gain: c.money(got) }, refs: [e], people: [e.who], score: e.paid })); })),

  'bankrupt-gossip-02': lawful((c, t, law) => { const b = bounty(c, law, t.term);
    // the town hands food out again, and drink goes off: then it has not "got" it
    if (!b || !lasting(b.good)) return [];
    // all it ever took in, under any law, and not only what this one paid for this term
    const got = { good: b.good, act: 'surrender', d: t.past }, n = sum('CLAIM', got, 'n'), claims = c.all('CLAIM', got);
    return tell(c, [owes(c, t), b.when, dearest(c, t, law), c.is(n, '>=', 2), c.is(sum('CLAIM', got, 'owed'), '==', 0),
      c.is(q('CLAIM', { ...got, paid: IN }), '==', claims.length)],                                         // "all paid for"
    () => ({ fills: { cost: c.money(negative(chest(c, t.to))), count: c.words(n), item: b.item(MANY) },
      refs: b.all.slice(-20).reverse(), score: c.ask(n) })); }),

  'bankrupt-gossip-04': lawful((c, t, law) => lent(c, t).filter((e) => e.law === law).flatMap((e) => {
    const eve = e.d - (e.d % 7) - 1, all = { law, d: [0, eve] }, where = { ...all, who: e.lender }, cost = sum('FINE', where, 'paid');
    return tell(c, [empty(c, t), c.is(its(e, 'law'), '==', law), inForce(c, law, t.to), unchanged(c, law, t.to), inFull(c, where),
      c.is(cost, '>', 0), ownPurse(c, e.lender, all), c.is(q('FINE', { ...where, d: [eve + 1, e.d] }), '==', 0),
      c.is(plus(sum('LEDGER', where, 'sum'), cost), '==', 0)],                   // fines were all it had cost, by the last account
    () => ({ fills: { first: c.first(e, 'lender'), total: c.money(e, 'sum'), law: c.typed(), fine: c.money(cost) },
      refs: [e, ...c.all('FINE', where)], score: c.ask(cost) })); })),

  'bankrupt-headline-02': weekly((c, t) => { const early = [t.base, t.base + 6]; if (t.from <= t.base) return [];
    const n = (d) => q('OFFENCE', { d }), paid = (d) => sum('FINE', { d }, 'paid');
    return tell(c, [owes(c, t), cash(c, {}) ? [] : false, c.is(n(early), '>=', 2),
      c.is(minus(n(early), plus(n(c.week), n(c.week))), '>=', 0), c.is(minus(paid(early), paid(c.week)), '>', 0),
      differ(c, paid(early), paid(c.week))],
    () => ({ fills: { count: c.count(n(early)), total: c.count(n(c.week)), before: c.money(paid(early)), after: c.money(paid(c.week)) },
      refs: [...c.all('OFFENCE', { d: c.week }), ...c.all('OFFENCE', { d: early }).slice(0, 5), ...c.all('TREASURY', { d: t.to })],
      score: c.ask(n(early)) })); }),

  'bankrupt-headline-03': lawful((c, t, law) => lent(c, t).filter((e) => e.law === law).flatMap((e) =>
    c.all('TREASURY', { d: c.week, balance: IN }).filter((x) => x.d >= e.d).slice(-1).flatMap((x) => tell(c, [owes(c, t),
      c.is(dawn(x.d), '>', 0), c.is(chest(c, x.d), '<', 0),                       // it lasted until that day, and has been gone since
      c.is(q('TREASURY', { d: [x.d + 1, t.to], balance: [0, BIG] }), '==', 0),
      // it had not been spent before and other money come in, nor was there a second loan
      c.is(q('TREASURY', { d: [e.d + 1, x.d], balance: [-BIG, 0] }), '==', 0), c.is(q('LOAN', { d: [e.d, t.to] }), '==', 1),
      c.is(its(e, 'law'), '==', law), inForce(c, law, t.to), unchanged(c, law, t.to),
      c.is(q('LAW', { law, d: [e.d + 1, t.to] }), '==', 0)],                      // nothing was changed since: "still excused"
    () => ({ fills: { day: c.day(x, 'd'), total: c.money(e, 'sum'), name: c.name(e, 'lender'), law: c.typed() }, refs: [e, x],
      score: 1 }))))),

  'bankrupt-headline-04': weekly((c, t) => { const had = new Map(c.all('MONEY', { d: t.base }).reverse().map((e) => [e.who, e.coins]));
    const night = { d: t.to, s: DUSK }, now = c.all('MONEY', night).filter((e) => resident(e.who) && had.has(e.who));
    return best(now, (e) => e.coins - had.get(e.who), 1).filter((e) => ROSTER[e.who].name.split(' ').length === 2 && !ROSTER[e.who].title)
      .flatMap((e) => { const start = (who) => first('MONEY', { who, d: t.base }, 'coins'),
        have = (who) => last('MONEY', { who, ...night }, 'coins');
        const up = (who) => minus(have(who), start(who)), n = c.ask(up(e.who)); if (!(n > 0)) return [];
        // Whoever has less than that today cannot have gained as much, so only the others are compared.
        const rich = unique(c.all('MONEY', { ...night, coins: [n, BIG] }).map((x) => x.who)).filter((x) => x !== e.who);
        return tell(c, [owes(c, t), c.is(q('MONEY', { d: t.base }, 'min', 'coins'), '>=', 0),
          c.is(minus(distinct('MONEY', { d: t.base }, 'who'), distinct('MONEY', night, 'who')), '<=', 0),        // nobody was left out
          c.is(distinct('MONEY', { ...night, coins: [n, BIG] }, 'who'), '==', rich.length + 1),
          rich.map((x) => c.is(minus(up(e.who), up(x)), '>', 0)), c.is(dawn(t.base), '>', 0)],
        () => ({ fills: { cost: c.money(negative(chest(c, t.to))), name: c.name(e.who), after: c.money(have(e.who)),
          total: c.money(dawn(t.base)),
          trade: c.role(e.who), before: c.money(start(e.who)) }, refs: [e, ...c.all('TREASURY', { d: t.to })], score: n })); }); }),

  'bankrupt-lead-01': lawful((c, t, law) => { const line = unpaid(c, law, t.term), day = line[0]?.d; if (!(day >= t.from)) return [];
    const got = (who) => sum('CLAIM', { who, law, d: t.term }, 'paid'), all = sum('CLAIM', { law, d: t.term }, 'paid');
    const paid = byWho(c.all('CLAIM', { law, d: t.term, paid: IN }), 'paid'), left = { law, d: day, owed: IN },
      place = q('CLAIM', left, 'min', 'place');
    const front = line.filter((e) => e.d === day && e.place === c.ask(place)), [f] = front,
      owed = (d) => sum('CLAIM', { who: f.who, d }, 'owed');
    return top(paid, 1).filter(([who]) => who !== f.who).flatMap(([who]) => tell(c, [c.is(q('END', { how: 'bankrupt', d: t.to }), '==', 1),
      owes(c, t), c.is(chest(c, t.to - 7), '<', 0), dearest(c, t, law), unchanged(c, law, t.to), c.is(dawn(t.base), '>', 0),
      c.is(distinct('CLAIM', { law, d: t.term, paid: IN }, 'who'), '==', paid.size),
      [...paid.keys()].filter((x) => x !== who).map((x) => c.is(minus(got(who), got(x)), '>', 0)), counted(c), clean(c, who, t.past),
      // nobody was turned away before
      c.is(q('CLAIM', { d: [t.base, day - 1], owed: IN }), '==', 0), c.is(chest(c, day), '<=', 0),
      // It ran out that day and not before: there was money at dawn, or on credit the town was still paying, and it has paid nobody since.
      c.ask(dawn(day)) > 0 ? c.is(dawn(day), '>', 0) : c.is(q('CLAIM', { d: [day - 1, day], paid: IN, owed: 0 }), '>=', 1),
      day < t.to ? c.is(q('CLAIM', { d: [day + 1, t.to], paid: IN }), '==', 0) : [],
      // nor can have been paid since
      c.is(q('TREASURY', { d: [day + 1, t.to], balance: IN }), '==', 0),
      c.is(distinct('CLAIM', left, 'who'), '>=', 2),
      // residents, and no sailors
      c.is(distinct('CLAIM', left, 'who'), '==', unique(line.filter((e) => e.d === day).map((e) => e.who)).length),
      c.is(q('CLAIM', { ...left, place: f.place }), '==', 1),
      c.is(its(f, 'place'), '==', c.ask(place)), c.is(minus(owed(t.term), owed(day)), '==', 0)],
    () => ({ fills: { cost: c.money(negative(chest(c, t.to))), before: c.money(dawn(t.base)), law: c.typed(), total: c.money(all),
      name: c.name(who),
      trade: c.role(who), gain: c.money(got(who)), day: c.day(f, 'd'), count: c.count(distinct('CLAIM', left, 'who')),
        friend: c.name(f.who),
      after: c.money(owed(day)) }, refs: [f, ...end(c, t), ...c.all('CLAIM', { who, law, d: t.term }).slice(-5)], score: c.ask(all) })));
        }),

  'bankrupt-caption-02': weekly((c, t) => c.all('CLAIM', { d: c.week, paid: IN }).filter((e) => e.s >= 4 &&
    resident(e.who)).flatMap((e) => {
    const at = { d: e.d, s: e.s }, before = e.s > 4 ? plus(dawn(e.d), moved(e.d, [4, e.s - 1])) : dawn(e.d),
      got = sum('CLAIM', { ...at, who: e.who }, 'paid');
    return tell(c, [empty(c, t), c.is(q('TREASURY', { d: e.d, s: 3, sum: [-BIG, BIG] }), '==', 0), c.is(before, '>', 0),
      // nothing else moved that hour
      c.is(plus(before, sum('TREASURY', at, 'sum')), '<=', 0), c.is(q('TREASURY', at), '==', 1),
      c.is(last('TREASURY', at, 'who'), '==', e.who), c.is(plus(sum('TREASURY', at, 'sum'), got), '==', 0)],
    () => ({ fills: { name: c.name(e.who), gain: c.money(got) }, refs: [e, ...c.all('TREASURY', at)], score: e.d * 12 + e.s })); })),

  'bankrupt-petition-01': lawful((c, t, law) => { const b = bounty(c, law, t.term); if (!b) return [];
    return top(byWho(unpaid(c, law, t.term, { paid: 0 }), 'owed'), 5).flatMap(([who, owed]) => { const mine = { ...b.where, who, owed: IN };
      const from = c.all('CLAIM', mine)[0].d;
      return tell(c, [empty(c, t), b.when, c.is(sum('CLAIM', mine, 'n'), '>=', 2), c.is(sum('CLAIM', mine, 'paid'), '==', 0),
        from < t.to ? c.is(q('TREASURY', { d: [from + 1, t.to], balance: IN }), '==', 0) : []],                 // and still owes it
      () => ({ fills: { gain: c.money(sum('CLAIM', mine, 'owed')), count: c.words(sum('CLAIM', mine, 'n')), item: b.item(MANY) },
        refs: c.all('CLAIM', mine), people: [who], score: owed })); }); }),

  'bankrupt-petition-02': weekly((c, t) => lent(c, t).flatMap((e) => tell(c, [owes(c, t), c.is(q('LOAN', { lender: e.lender }), '==', 1),
    c.is(q('TREASURY', { d: [e.d - 7, e.d], balance: OUT }), '>=', 1),           // short before the loan, not short with it, "short again"
    c.is(q('TREASURY', { d: [e.d, t.to], balance: IN }), '>=', 1), c.is(its(e, 'law'), '!=', null)],
  () => ({ fills: { total: c.money(e, 'sum'), cost: c.money(negative(chest(c, t.to))) }, refs: [e, ...c.all('TREASURY', { d: t.to })],
    people: [e.lender], score: 1 })))),

  'bankrupt-clerk-01': lawful((c, t, law) => { const r = rate(c, law, t.to), left = chest(c, t.to); if (!r || !GOODS[r.e.good]) return [];
    return tell(c, [c.does('bounty'), inForce(c, law, t.to), r.when, c.is(left, '>=', 0), c.is(minus(r.each, left), '>', 0),
      differ(c, r.each, left)],
      () => ({ fills: { gain: c.money(r.each), item: c.good(r.e, 'good', { one: true }), total: c.money(left) },
        refs: [...c.all('TREASURY', { d: t.to }).slice(-1), ...c.all('LAW', { law, op: 'start' })], score: 1 })); }),

  'bankrupt-clerk-02': weekly((c, t) => { const b = book(c, t.to), yours = b.all.filter((x) => !crowns(x)),
    where = { law: yours, d: c.week };
    const out = negative(sum('TREASURY', { ...where, sum: OUT }, 'sum')), back = sum('TREASURY', { ...where, sum: IN }, 'sum');
    return tell(c, [b.when, c.is(b.n(b.live.filter((x) => !crowns(x))), '>=', 2), c.is(out, '>', 0),
      c.is(minus(out, plus(back, back)), '>=', 0),
      counted(c), c.is(q('OFFENCE', { d: c.week }), '==', 0)],
    () => ({ fills: { cost: c.money(out), gain: c.money(back) }, refs: best(c.all('TREASURY', where), (e) => -e.sum), score: c.ask(out) }));
      }),

};

// ---- hunger, told plainly -------------------------------------------------------------------------------------------
const hungry = (c, d) => { const all = unique(c.all('SUPPER', { ate: 0, d }).map((e) => e.who));
  return all.every(resident) ? [c.is(unfed(d), '>=', 2), c.is(unfed(d), '==', all.length)] : false; };
/** What a loaf cost to make, by the last bakery accounts there are, and that nobody has baked since. */
function lastBatch(c, t) {
  const e = c.all('MAKE', { good: 'bread', n: IN, d: t.past }).at(-1); if (!e) return null;
  const on = { good: 'bread', n: IN, d: e.d };
  return { e, cost: q('MAKE', on, 'min', 'unitCost'), when: [c.is(q('MAKE', { good: 'bread', n: IN, d: [e.d + 1, t.to] }), '==', 0)] };
}
const famine = {
  'famine-gossip-01': weekly((c, t) => { const gifts = c.all('GIFT', { good: 'bread', d: c.week });
    return unique(gifts.map((e) => `${e.from} ${e.d}`)).map((x) => x.split(' ').map(Number)).flatMap(([who, d]) => {
      const mine = { from: who, d, good: 'bread' }, to = unique(gifts.filter((e) => e.from === who && e.d === d).map((e) => e.to));
      const h = resident(who) && houseOf(c, who, d); if (!h) return [];
      const near = (x) => { const y = houseOf(c, x, d); return y && y.street === h.street && y !== h; };
      // bread has run out in the town
      return tell(c, [c.is(last('HOLD', { who: -1, good: 'bread', d: t.to }, 'n'), '<', 1),
        // as much as the whole house had the night before, and none came in that day: so nobody there ate or sold any of it
        c.is(minus(sum('HOLD', { who: listed(h.e.folk), good: 'bread', d: d - 1, s: DUSK }, 'n'), sum('GIFT', mine, 'n')), '==', 0),
        c.is(q('SALE', { made: 'bread', buyer: listed(h.e.folk), d }), '==', 0),
        c.is(q('GIFT', { good: 'bread', to: listed(h.e.folk), d }), '==', 0),
        c.is(sum('GIFT', mine, 'n'), '>=', 2), to.length >= 2 && to.every(near) ? to.map((x) => lives(c, x, d)) : false, lives(c, who, d),
        c.is(q('HOLD', { good: 'bread', d, s: DUSK }), '>=', 1), h.e.folk.map((x) => c.is(held(x, 'bread', d), '==', 0)),
        c.is(held(who, 'bread', t.to), '==', 0)],                                                               // the house, and then now
      () => ({ fills: { first: c.first(who), count: c.words(sum('GIFT', mine, 'n')), day: c.day(first('GIFT', mine, 'd')) },
        refs: c.all('GIFT', mine), people: to, score: c.ask(sum('GIFT', mine, 'n')) })); }); }),

  'famine-gossip-03': weekly((c, t) => c.all('SALE', { made: 'grain', d: c.week }).filter((e) => resident(e.seller) &&
    ROSTER[e.buyer]?.role === 'baker')
    .flatMap((e) => { const ship = last('PRICE', { seller: SHIP, made: 'grain', d: e.d }, 'price'), n = its(e, 'n');
      return tell(c, [hungry(c, t.to), c.is({ get: 'person', where: { who: e.buyer }, of: 'role' }, '==', 'baker'),
        c.is(q('SHIP', { d: e.d }), '>=', 1),
        c.is(q('SALE', { seller: e.buyer, made: 'bread', d: t.past }), '>=', 1),  // a baker with a bakery, not a hand buying supper
        c.is(minus(ship, its(e, 'price')), '>', 0),
        differ(c, times(n, ship), times(n, its(e, 'price')))],                   // the same sacks, at the ship's price
      () => ({ fills: { first: c.first(e, 'seller'), day: c.day(e, 'd'), cost: c.money(times(n, its(e, 'price'))),
        gain: c.money(times(n, ship)) },
        refs: [e], people: [e.buyer], score: (c.ask(ship) - e.price) * e.n })); })),

  'famine-gossip-05': weekly((c, t) => c.all('MOVE', { d: c.week, toSpot: 0 }).filter((m) => resident(m.who)).flatMap((m) => {
    const h = houses(c, m.d - 1).find((x) => x.e.home === m.from); if (!h?.e.folk.includes(m.who)) return [];
    const that = { who: listed(h.e.folk), d: m.d - 1, ate: 0 }, nights = q('SUPPER', that, 'min', 'nights');
    return tell(c, [c.is(q('MOVE', { who: m.who, d: [m.d, t.to] }), '==', 1), lives(c, m.who, m.d - 1),
      h.e.folk.map((x) => c.is(its(h.e, 'folk'), 'has', x)),
      c.is(distinct('SUPPER', that, 'who'), '==', h.e.folk.length), c.is(nights, '>=', 2)],                     // nobody in that house
    () => ({ fills: { first: c.first(m.who), count: c.words(nights) }, refs: [m], score: c.ask(nights) })); })),

  // the third day, and not the fourth
  'famine-headline-01': weekly((c, t) => { const b = breadless(c, t.to); if (b?.gap !== 3) return [];
    return tell(c, [b.when, c.is(last('SALE', { made: 'bread', d: t.past }, 'd'), '==', t.to - 3), hungry(c, t.to)],
      () => ({ fills: { count: c.count(unfed(t.to)), day: c.day(b.e, 'd'), hour: c.hour(b.e, 'slot') }, refs: [b.e], people: [],
        score: c.ask(unfed(t.to)) })); }),

  'famine-lead-01': lawful((c, t, law) => { const made = lastBatch(c, t), b = breadless(c, t.to);
    const rule = rulesOf(c, t.to).find((r) => r.do === 'cap' && ['sell', 'buy'].includes(r.act) && COINS[r.amt?.unit] && !r.amt.of &&
      goodsOf(r).includes('bread')
      && !['when', 'at', 'if', 'after', 'unless', 'is', 'to', 'that', 'for'].some((k) => r[k])
      && (!r.who || r.who.some((x) => ['everyone', 'baker'].includes(x))) && [undefined, 'item'].includes(r.amt.per));
    if (!made || !b || b.gap > 6 || !rule) return [];
    const cap = rule.amt.n * COINS[rule.amt.unit], start = c.ask(last('LAW', { law, op: 'start', d: t.past }, 'd'));
    const e = c.all('PRICE', { made: 'bread', named: 'bread', price: cap, d: [start, t.to] }).at(-1), third = unfed(t.to, { nights: 3 });
    return !e ? [] : tell(c, [c.is(q('END', { how: 'famine', d: t.to }), '==', 1), c.does('cap'), inForce(c, law, t.to),
      unchanged(c, law, t.to),
      c.is(last('LAW', { law, d: t.past, op: 'start' }, 'amounts'), 'has', cap), c.is(its(e, 'price'), '==', cap), b.when, made.when,
      c.is(q('MAKE', { good: 'bread', n: IN, d: [b.e.d + 1, t.to] }), '==', 0),          // none was baked after the last was sold
      c.is(minus(made.cost, its(e, 'price')), '>', 0), differ(c, made.cost, its(e, 'price')),
      c.is(distinct('MAKE', { good: 'bread', n: IN, d: [start, t.to] }, 'firm'), '>=', 2),
      hungry(c, t.to), c.is(third, '>=', 2)],
    () => ({ fills: { day: c.day(b.e, 'd'), count: c.count(unfed(t.to)), total: c.count(third), after: c.money(made.cost), law: c.typed(),
      cost: c.money(e, 'price') }, refs: [...end(c, t), made.e, b.e, e], score: 1 })); }),

  'famine-caption-01': weekly((c, t) => [t.to, t.to - 1, t.to - 2, t.to - 3].flatMap((d) => { const b = breadless(c, d);
    return !b || b.gap < 2 || b.gap > 6 ? [] : tell(c, [b.when, c.is(q('STOCK', { good: 'bread', d }, 'max', 'open'), '==', 0)],
      () => ({ fills: { day: c.day(first('STOCK', { good: 'bread', d }, 'd')), before: c.day(b.e, 'd') },
        refs: [...c.all('STOCK', { good: 'bread', d }), b.e],
        score: d - t.from })); })),

  'famine-petition-01': weekly((c, t) => { const b = breadless(c, t.to); if (!b || b.gap < 2 || b.gap > 6) return [];
    const none = new Set(c.all('SUPPER', { ate: 0, d: t.to }).map((e) => e.who));
    return [1, 2, 3, 4, 5, 6].flatMap((street) => { const here = houses(c, t.to).filter((h) => h.street === street);
      const us = here.flatMap((h) => h.e.folk.filter((x) => none.has(x))), n = unfed(t.to, { who: listed(us) });
        if (us.length < 2) return [];
      return tell(c, [b.when, us.map((x) => lives(c, x, t.to)), c.is(n, '>=', 2)],
        () => ({ fills: { day: c.day(b.e, 'd'), count: c.words(n), place: c.place(first('STREET', { home: here[0].e.home }, 'street'),
          { at: true }) },
          refs: [...c.all('SUPPER', { ate: 0, d: t.to, who: listed(us) }), b.e], people: [us[0]], score: us.length })); }); }),

  'famine-headline-03': weekly((c, t) => { const all = c.all('SALE', { made: 'bread', d: t.past }),
    i = all.findIndex((e, j) => j && e.d >= t.from
      && e.d - all[j - 1].d >= 3); if (i < 0) return [];
    const e = all[i], was = all[i - 1], gap = { good: 'bread', d: [was.d + 1, e.d - 1] },
      missed = q('SUPPER', { who: e.buyer, ate: 0, d: [t.base, e.d - 1] });
    const ship = c.all('SHIP', { d: [was.d + 1, e.d] }).at(-1); if (!ship || !resident(e.buyer)) return [];
    const sacks = sum('LARDER', { food: 'grain', d: ship.d }, 'landed');
    return tell(c, [noBread(c, ...gap.d), c.is(q('SALE', { made: 'bread', d: t.to }), '>=', 1),              // and is on sale still
      ship.d < t.to - 6 ? false : c.is(its(ship, 'd'), '==', ship.d),
      c.is(first('SALE', { made: 'bread', d: e.d }, 'buyer'), '==', e.buyer),
      // that baker had the ship's grain
      c.is(q('SALE', { made: 'grain', seller: SHIP, buyer: e.seller, d: [ship.d, e.d] }), '>=', 1),
      c.is(q('LANDING', { good: 'grain', d: ship.d }), '==', 0), c.is(sacks, '>=', 2), c.is(missed, '>=', 2)],
    () => ({ fills: { count: c.count(distinct('STOCK', gap, 'd')), total: c.count(sacks), day: c.day(ship, 'd'), name: c.name(e, 'buyer'),
      after: c.count(missed) }, refs: [e, ship], score: 1 })); }),
};

// ---------------------------------------------------------------------------------------------------------------------
const ousted = (c, t) => [c.is(q('END', { how: 'runout', d: t.to }), '==', 1), c.is(ends(t, 'trust'), '<', MARK)];
const came = (t, more) => distinct('BOAT', { d: [t.from, t.to + 1], ...more }, 'who'), 
  aboard = (c, t) => c.all('BOAT', { d: [t.from, t.to + 1] }).filter((e) => resident(e.who));

const ON_THE_WAY = [1, 2, 3, 4, 5, 6, 7, 8, 14, 15];          // the streets, the square and the quay: not the tavern
/** Residents only: a sailor may come and look, and is not one of them. */
const locals = (c, t) => c.is(came(t), '==', unique(aboard(c, t).map((e) => e.who)).length);

const boat = {
  'run-out-of-town-gossip-03': weekly((c, t) => { const mine = book(c, t.to).all.filter(players),
    here = new Set(aboard(c, t).map((e) => e.who)); if (here.size < 2) return [];
    return top(new Map([...byWho(c.all('LEDGER', { law: mine, d: t.term }), 'sum')].filter(([x]) => here.has(x))), 5).flatMap(([who, n]) =>
      tell(c, [ousted(c, t), c.is(came(t, { who }), '==', 1), c.is(came(t), '>=', 3), c.is(net(who, t.term, mine), '>', 0)],
        () => ({ fills: { first: c.first(who), gain: c.money(net(who, t.term, mine)) },
          people: [...here].filter((x) => x !== who).slice(0, 1),
          refs: [...aboard(c, t).filter((e) => e.who === who), ...c.all('LEDGER', { who, law: mine, d: t.term })], score: n }))); }),

  'run-out-of-town-gossip-04': lawful((c, t, law) => { const walk = aboard(c, t); if (!walk.length) return [];
    const quiet = rulesOf(c, t.to).some((r) => ['ban', 'schedule'].includes(r.do) && r.act === 'noise');
    const where = { law, by: WILF, who: listed(unique(walk.map((e) => e.who))), d: walk[0].d,
      s: listed(unique(walk.map((e) => e.slot ?? e.s))), spot: ON_THE_WAY };
    return !quiet ? [] : tell(c, [ousted(c, t), inForce(c, law, t.to), c.is(came(t), '>=', 2), c.is(q('FINE', where), '>=', 1),
      // each at the hour at which they walked
      c.all('FINE', where).map((f) => c.is(q('BOAT', { who: f.who, d: f.d, slot: f.s }), '>=', 1))],
      () => ({ fills: { count: c.words(came(t)), total: c.words(distinct('FINE', where, 'who')) }, refs: [...c.all('FINE', where), walk[0]],
        people: [walk.map((e) => e.who).find((x) => x !== WILF), WILF], score: 1 })); }),    // "us": the speaker walked too

  'run-out-of-town-headline-01': weekly((c, t) => { const at = { d: [t.from, t.to + 1] }, [e] = best(aboard(c, t), (x) => -x.order, 1);
    if (!resident(e?.who)) return [];
    const fines = q('FINE', { who: e.who, d: t.term }), rest = minus(came(t), came(t, { who: e.who }));
    return tell(c, [ousted(c, t), c.is(q('BOAT', at, 'min', 'order'), '==', e.order), c.is(q('BOAT', { ...at, order: e.order }), '==', 1),
      c.is(q('BOAT', at, 'min', 'slot'), '==', e.slot ?? e.s), c.is(fines, '>=', 2), c.is(rest, '>=', 2)],
    () => ({ fills: { hour: c.hour(e, 'slot', { short: true }), name: c.name(e.who), trade: c.role(e.who), total: c.times(fines),
      count: c.count(rest) },
      refs: [e, ...c.all('FINE', { who: e.who, d: t.term })], score: c.ask(fines) })); }),

  'run-out-of-town-headline-02': weekly((c, t) => { const all = opinions(c, t), LOYAL = [50 + TINY, 100];
    const fans = [...all.values()].filter((e) => e.new > 50).map((e) => e.who),
      n = distinct('TRUST', { who: listed(fans), d: t.to, new: LOYAL }, 'who');
    const people = (range) => minus(distinct('TRUST', { d: t.to, new: range }, 'who'),
      distinct('TRUST', { d: t.to, new: range, who: -1 }, 'who'));
    const rest = [...all.keys()].filter((x) => !fans.includes(x)); if (fans.length < 2 || !rest.length) return [];
    return top(new Map([...nets(c, t.term)].filter(([x]) => fans.includes(x))), 3).flatMap(([who, gain]) => tell(c, [ousted(c, t),
      c.is(n, '>=', 2), c.is(minus(people(LOYAL), n), '==', 0), c.is(came(t, { who: listed(fans) }), '==', 0),
      c.is(minus(people(SCALE), plus(n, came(t))), '==', 0), c.is(came(t), '>=', 2),
      c.is(came(t, { who: listed(rest) }), '==', rest.length),                            // "the other", all of them
      c.is(own(who, t, 'new'), '>', 50), c.is(net(who, t.term), '>', 0)],
    () => ({ fills: { count: c.count(n), total: c.count(came(t)), name: c.name(who), trade: c.role(who), gain: c.money(net(who, t.term)) },
      refs: [all.get(who), ...end(c, t), ...c.all('LEDGER', { who, d: t.to })], score: gain }))); }),

  'run-out-of-town-lead-01': lawful((c, t, law) => { const here = new Set(aboard(c, t).map((e) => e.who)), sums = totals(c, law, t.to);
    const fined = best([...byWho(c.all('FINE', { law, d: t.past }))].filter(([x, n]) => n >= 2 && here.has(x)), ([, n]) => n, 2);
    const glad = top(new Map([...sums].filter(([x, n]) => n > 0 && here.has(x))), 3);
    return fined.flatMap(([who, n]) => glad.filter(([x]) => x !== who).flatMap(([friend]) => tell(c, [ousted(c, t), inForce(c, law, t.to),
      unchanged(c, law, t.to), c.is(q('FINE', { who, law, d: t.past }), '>=', 2), c.is(stood(friend, law, t.to), '>', 0),
      c.is(came(t, { who }), '==', 1), c.is(came(t, { who: friend }), '==', 1), locals(c, t)],
    () => ({ fills: { day: c.day(first('BOAT', { d: [t.from, t.to + 1] }, 'd')), weeks: c.weeks(ends(t, 'week')), count: c.count(came(t)),
      name: c.name(who),
      trade: c.role(who), total: c.times(q('FINE', { who, law, d: t.past })), friend: c.name(friend),
        gain: c.money(stood(friend, law, t.to)), law: c.typed() },
      refs: [...aboard(c, t).filter((e) => e.who === who), ...c.all('FINE', { who, law }), ...end(c, t)], score: n })))); }),

  // The last magistrate was rowed out as this one's first week began (DESIGN section 2), so the boat has lain there for the weeks served.
  'run-out-of-town-caption-01': weekly((c, t) => tell(c, [ousted(c, t), c.is(ends(t, 'week'), '>=', 2),
    c.is(q('WHY', { act: 'nightrun', d: t.term }), '==', 0)],                    // the smugglers row too, and in what nobody wrote down
    () => ({ fills: { weeks: c.weeks(ends(t, 'week')) }, refs: end(c, t), score: 1 }))),

  // Other laws' words are not in the log, only their kinds. So every law in force must be of a kind that forbids nobody anything.
  'run-out-of-town-clerk-01': weekly((c, t) => { const b = book(c, t.to), MILD = ['tax', 'subsidise', 'bounty', 'award'];
    const does = (law) => last('LAW', { law, d: t.past }, 'do');
    return tell(c, [ousted(c, t), b.when, c.is(b.n(b.live), '>=', 2), b.live.map((x) => { const kinds = c.ask(does(x));
      return kinds?.length && kinds.every((k) => MILD.includes(k)) ? kinds.map((k) => c.is(does(x), 'has', k)) : false; })],
    () => ({ fills: { count: c.count(b.n(b.live)) }, refs: [...b.live.map((x) => c.all('LAW', { law: x, op: 'start' })[0]), ...end(c, t)],
      score: 1 })); }),
};

// ---- Monday, before anything is signed ------------------------------------------------------------------------------
const MORNING = [3, 5];
/** t.eve: the Sunday before. t.gone: the week that has just ended. */
const monday = (make) => weekly((c, t) => make(c, { ...t, eve: t.from - 1, gone: [t.from - 7, t.from - 1], past: [0, t.from - 1] }));
const newcomer = (c, t) => c.is({ get: 'term', where: { d: t.from }, of: 'week' }, '==', 1);
/** There from before the term, and nobody has touched it, this Monday included. */
const inherits = (c, t, law) => [c.is(q('LAW', { law, op: 'start', d: [0, t.base - 1] }), '==', 1), inForce(c, law, t.from),
  unchanged(c, law, t.from)];
/** A law that ran out, or came back, this very morning is not as the book had it last night. */
const settled = (c, t) => c.is(q('LAW', { op: ['expire', 'resume'], d: t.from }), '==', 0);
/** Who lost by a law, most first. */
const losers = (c, law, d) => top(new Map([...totals(c, law, d)].filter(([, n]) => n < 0).map(([x, n]) => [x, -n])), 3).map(([x]) => x);
/** Something to keep, not to eat or drink. */
const lasting = (good) => { const g = GOODS[good]; return Boolean(g) && !g.food && g.kin !== 'drink' && !g.service && !g.coin; };

const opening = {
  'week-opening-gossip-01': monday((c, t) => { const at = { d: t.from, slot: MORNING }, seen = new Map();
    for (const e of c.all('SALE', at)) if (resident(e.buyer) && lasting(e.made)) { const k = `${e.buyer} ${e.made}`;
      seen.set(k, [...seen.get(k) ?? [], e]); }
    return best([...seen.values()], (es) => es.reduce((n, e) => n + e.n, 0)).flatMap((es) => { const [e] = es,
      n = sum('SALE', { ...at, buyer: e.buyer, made: e.made }, 'n');
      return tell(c, [newcomer(c, t), c.is(q('LAW', { d: [t.base, t.from] }), '==', 0), c.is(n, '>=', 2)],
        () => ({ fills: { first: c.first(e, 'buyer'), count: c.words(n), item: c.good(e, 'made', MANY) }, refs: es, score: c.ask(n) })); });
          }),

  // food goes to the granary
  'week-opening-gossip-02': lawful((c, t, law) => { const b = bounty(c, law, [0, t.from]); if (!b || GOODS[b.good].food) return [];
    return c.all('CLAIM', { ...b.where, d: t.from, s: MORNING }).filter((e) => resident(e.who)).flatMap((e) => {
      const n = sum('CLAIM', { ...b.where, who: e.who, d: t.from, s: e.s }, 'n');
      return tell(c, [newcomer(c, t), b.when, inherits(c, t, law), c.is(n, '>=', 2),
        c.is(first('CLAIM', { who: e.who, law, d: t.from }), '==', `E${e.id}`)],
        () => ({ fills: { first: c.first(e.who), hour: c.hour(e, 's', { short: true }), count: c.words(n), item: c.good(e, 'good', MANY) },
          refs: [e],
          score: c.ask(n) })); }); }),

  'week-opening-gossip-03': monday((c, t) => { const all = c.all('LAW', { op: 'start', d: t.past }).filter((e) => players(e.law)),
    b = all.at(-1), a = all.at(-2);
    if (!a || b.d < t.gone[0] || a.d === b.d) return [];
    const cost = (who, law) => negative(stood(who, law, t.eve)), hurt = new Set(c.all('LEDGER', { d: t.past, sum: OUT }).map((e) => e.who));
    const spared = [...totals(c, b.law, t.eve), ...totals(c, a.law, t.eve)].map(([x]) => x).filter((x) => x < 12 && !hurt.has(x))[0]
      ?? Array.from({ length: 12 }, (_, i) => i).find((x) => !hurt.has(x)); if (spared === undefined) return [];
    return losers(c, b.law, t.eve).flatMap((me) => losers(c, a.law, t.eve).filter((x) => x !== me).flatMap((who) => tell(c, [
      c.is(q('LAW', { op: 'start', law: b.law, d: t.gone }), '==', 1), c.is(q('LAW', { op: 'start', d: t.gone }), '==', 1),
      // "the one before", and none between
      c.is(q('LAW', { op: 'start', d: [a.d, t.eve] }), '==', 2),
      c.is(cost(me, b.law), '>', 0), c.is(cost(who, a.law), '>', 0), c.is(q('LEDGER', { who: spared, d: t.past, sum: OUT }), '==', 0)],
    () => ({ fills: { cost: c.money(cost(me, b.law)), first: c.first(who), fine: c.money(cost(who, a.law)), friend: c.first(spared) },
      refs: [c.all('LEDGER', { who: me, law: b.law, d: t.past }).at(-1), c.all('LEDGER', { who, law: a.law, d: t.past }).at(-1)],
        people: [me],
      score: c.ask(cost(me, b.law)) })))); }),

  // Only beasts that never run wild here: nobody knows how many loose rats and geese are on a street.
  // A petition that names no street is about all there are, so then the owner must have every one in town.
  'week-opening-gossip-04': monday((c, t) => c.all('PETITION', { d: t.from }).filter((p) => resident(p.who) && GOODS[p.good]?.live &&
    !GOODS[p.good].wild)
    .flatMap((p) => { const { good } = p, a = wants(c, p).find(({ rule }) => goodsOf(rule).join() === good), at = a?.rule.at,
      hold = { good, d: t.eve, s: DUSK, n: IN },
      holders = minus(distinct('HOLD', hold, 'who'), distinct('HOLD', { ...hold, who: -1 }, 'who')),
      own_ = new Map(c.all('HOLD', { good, d: t.eve, s: DUSK, n: IN }).map((e) => [e.who, e]));
      return [1, 2, 3, 4, 5, 6].filter((x) => a && (!at || at.join() === SPOTS[x].key)).flatMap((street) => {
        const here = houses(c, t.eve).filter((h) => h.street === street), folk = here.flatMap((h) => h.e.folk);
        const owners = folk.filter((x) => own_.has(x)), [who] = owners; if (owners.length !== 1 || who === p.who) return [];
        const others = listed(folk.filter((x) => x !== who));
        return tell(c, [a.is, wholeStreet(c, street, t.eve), at ? [] : c.is(holders, '==', 1), c.is(evening(who, good, t.eve), '>=', 2),
          lives(c, who, t.eve), folk.map((x) => lives(c, x, t.eve)),
          c.is(sum('HOLD', { who: others, good, d: t.eve, s: DUSK }, 'n'), '==', 0),
            c.is(distinct('PETITION', { good, who, d: t.from }, 'who'), '==', 0)],
        () => ({ fills: { item: c.good(p, 'good', MANY), place: c.place(first('STREET', { home: houseOf(c, who, t.eve).e.home }, 'street'),
          { at: true }),
          first: c.first(p.who), friend: c.first(who) }, refs: [p, own_.get(who)], score: own_.get(who).n })); }); })),

  'week-opening-gossip-06': lawful((c, t, law) => { const gone = [t.from - 7, t.from - 1], live = book(c, t.from - 1).live;
    return c.all('PETITION', { answeredBy: law, d: gone }).filter((p) => resident(p.who)).flatMap((p) => c.all('PETITION',
      { who: p.who, d: t.from })
      .flatMap((r) => { const a = asksFor(c, r, /^repeal\b/), named = a && new RegExp(`\\b${law}\\b`).test(a.words);
        if (!a || !(named || (r.good && r.good === p.good && live.length === 1))) return [];                    // which law is meant
        return tell(c, [askedFor(c, p, t.from - 1), settled(c, t), a.is, c.is(its(r, 'good'), '==', r.good ?? null),
          book(c, t.from - 1).when,
          c.is(q('LAW', { law, op: 'start', d: gone }), '==', 1), unchanged(c, law, t.from - 1), inForce(c, law, t.from - 1)],
        () => ({ fills: { first: c.first(p.who), day: c.day(r, 'd'), law: c.typed() }, refs: [r, p], score: 1 })); })); }),

  'week-opening-headline-02': monday((c, t) => { const b = book(c, t.eve); if (b.live.length < 3) return [];
    const under = new Map(); for (const e of c.all('FINE', { law: b.live, d: t.gone })) if (resident(e.who)) under.set(e.who,
      (under.get(e.who) ?? new Set()).add(e.law));
    return [...under].flatMap(([who, laws]) => { const rest = b.live.filter((x) => !laws.has(x)), gain = net(who, t.gone, rest);
      if (!rest.length) return [];
      const fines = distinct('FINE', { who, law: b.live, d: t.gone }, 'law');
      return tell(c, [b.when, settled(c, t), c.is(b.n(b.live), '>=', 3), c.is(fines, '>=', 1),
        c.is(q('FINE', { who, law: rest, d: t.gone }), '==', 0),
        c.is(gain, '>', 0)],
        () => ({ fills: { count: c.count(b.n(b.live)), name: c.name(who), trade: c.role(who), total: c.count(fines), gain: c.money(gain) },
          refs: [...c.all('FINE', { who, d: t.gone }), ...c.all('LEDGER', { who, law: rest, d: t.gone })], score: c.ask(gain) })); }); }),

  'week-opening-headline-03': monday((c, t) => c.all('PETITION', { d: [t.from - 6, t.from] }).filter((p) => resident(p.who) &&
    lasting(p.good)).flatMap((p) => {
    // one for each house, of this thing, and for every house there is
    const a = wants(c, p).find(({ rule: r }) => r.do === 'require' && r.act === 'own' && goodsOf(r).join() === p.good && r.amt?.n === 1
      && r.amt.unit === 'item' && r.amt.each === 'household'
      && !['who', 'is', 'at', 'when', 'if', 'after', 'unless', 'that'].some((k) => r[k]));
    if (!a) return [];
    return unique(c.all('SALE', { buyer: p.who, made: p.good, d: [p.d - 6, p.d - 1] }).map((e) => e.d)).flatMap((d) => {
      const on = { buyer: p.who, made: p.good, d }, n = sum('SALE', on, 'n');
      // and holds more than two still
      return tell(c, [a.is, c.is(n, '>', 2), c.is(evening(p.who, p.good, t.eve), '>', 2)],
        () => ({ fills: { item: c.good(p, 'good', { a: true }), before: c.day(p, 'd'), name: c.name(p.who), trade: c.role(p.who),
          count: c.count(n),
          day: c.day(first('SALE', on, 'd')) }, refs: [p, ...c.all('SALE', on)], score: c.ask(n) })); }); })),

  'week-opening-petition-01': monday((c, t) => { const all = c.all('LAW',
    { op: 'start', d: t.past }).filter((e) => players(e.law)).reverse();
    return [...nets(c, t.past).keys()].map((who) => { const stop = all.findIndex((e) => !(c.ask(stood(who, e.law, t.eve)) > 0));
      return { who, laws: (stop < 0 ? all : all.slice(0, stop)).map((e) => e.law) }; }).filter((x) => x.laws.length >= 2)
      .map((x) => ({ ...x, gain: plus(...x.laws.map((y) => stood(x.who, y, t.eve))) })).sort((x,
        y) => c.ask(y.gain) - c.ask(x.gain)).slice(0, 5)
      .flatMap(({ who, laws, gain }) => { const n = distinct('LAW', { op: 'start', law: laws, d: t.past }, 'law');
        const since = c.ask(q('LAW', { op: 'start', law: laws }, 'min', 'd'));
        // the last so many
        return tell(c, [c.is(n, '>=', 2), c.is(distinct('LAW', { op: 'start', d: [since, t.eve] }, 'law'), '==', laws.length),
          laws.map((x) => c.is(stood(who, x, t.eve), '>', 0))],
        () => ({ fills: { count: c.words(n), gain: c.money(gain) }, refs: laws.map((x) => c.all('LEDGER',
          { who, law: x, d: t.past }).at(-1)), people: [who],
          score: c.ask(gain) })); }); }),

  'week-opening-petition-02': monday((c, t) => { const sold = new Map();
    for (const e of c.all('SALE', { d: t.gone })) if (resident(e.seller) &&
      (lasting(e.made) || GOODS[e.made]?.live || e.made === 'gin')) sold.set(`${e.seller} ${e.made}`, e);
    return best([...sold.values()], (e) => e.d, 40).flatMap((e) => { const { seller: who, made: good, d } = e,
      all = { good, d: t.eve, s: DUSK, n: IN };
      // the last of them
      return tell(c, [c.is(evening(who, good, d - 1), '>=', 1), c.is(sum('HOLD', { who, good, d: [d, t.eve], s: DUSK }, 'n'), '==', 0),
        c.is(last('SALE', { seller: who, made: good, d: t.gone }, 'd'), '==', d),
          c.is(minus(q('HOLD', all), q('HOLD', { ...all, who: listed([-1, who]) })), '>=', 1)],
      () => ({ fills: { item: c.good(e, 'made'), day: c.day(e, 'd') }, refs: [e], people: [who], score: d - t.gone[0] })); }).slice(0, 5);
        }),

  'week-opening-petition-03': lawful((c, t, law) => { const gone = [t.from - 7, t.from - 1];
    return top(nets(c, gone, law), 5).flatMap(([who, n]) => tell(c, [newcomer(c, t), inherits(c, t, law),
      c.is(net(who, gone, law), '>', 0)],
      () => ({ fills: { law: c.typed(), gain: c.money(net(who, gone, law)) }, refs: c.all('LEDGER', { who, law, d: gone }), people: [who],
        score: n }))); }),

  'week-opening-clerk-01': lawful((c, t, law) => { const gone = [t.from - 7, t.from - 1], b = book(c, t.from - 1);
    if (b.live.length !== 1) return [];
    const days = distinct('TREASURY', { d: gone, balance: [-BIG, BIG] }, 'd'),
      out = negative(sum('TREASURY', { law, d: gone, sum: OUT }, 'sum'));
    const paid = byWho(c.all('CLAIM', { law, d: gone, paid: IN }), 'paid'), got = (who) => sum('CLAIM', { who, law, d: gone }, 'paid');
    return top(paid, 1).flatMap(([who]) => tell(c, [newcomer(c, t), b.when, settled(c, t), inherits(c, t, law), c.is(days, '==', 7),
      c.is(minus(out, got(who)), '>=', 0),
      c.is(distinct('CLAIM', { law, d: gone, paid: IN }, 'who'), '==', paid.size),
        [...paid.keys()].filter((x) => x !== who).map((x) => c.is(minus(got(who), got(x)), '>', 0))],
    // both by the day
    () => ({ fills: { law: c.typed(), cost: c.money(over(out, days)), name: c.name(who), gain: c.money(over(got(who), days)) },
      refs: [...c.all('LAW', { law, op: 'start' }), ...c.all('CLAIM', { who, law, d: gone })], score: 1 }))); }),

  'week-opening-clerk-02': lawful((c, t, law) => { const b = book(c, t.from - 1),
    typed = (x) => last('LAW', { law: x, op: 'start', d: t.past }, 'typed');
    const long = (x) => String(c.ask(typed(x)) ?? '').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length,
      rows = (x) => q('LEDGER', { law: x, d: [0, t.from - 1] });
    const others = b.live.filter((x) => x !== law); if (b.live.length < 3 || !players(law) || !b.live.includes(law) ||
      others.some((x) => long(x) <= long(law))) return [];
    return tell(c, [b.when, settled(c, t), c.is(b.n(b.live), '>=', 3), b.live.map((x) => [unchanged(c, x, t.from - 1),
      c.is(typed(x), '==', c.ask(typed(x)))]),
      others.map((x) => c.is(minus(rows(law), rows(x)), '>', 0))],
    () => ({ fills: { law: c.typed(), count: c.count(rows(law)), total: c.count(q('LEDGER', { d: [0, t.from - 1] })) },
      refs: c.all('LEDGER', { law, d: [0, t.from - 1] }).slice(-20), score: 1 })); }),

  'week-opening-notice-01': monday((c, t) => { const about = new Map();
    for (const p of c.all('PETITION', { d: [0, t.from], answeredBy: null })) if (GOODS[p.good]) about.set(p.good,
      [...about.get(p.good) ?? [], p]);
    return [...about].flatMap(([good, all]) => { const wait = { good, d: [0, t.from], answeredBy: null };
      return top(byWho(all), 2).flatMap(([who, n]) => tell(c, [c.is(q('PETITION', wait), '>=', 2),
        c.is(q('PETITION', { ...wait, who }), '>=', 2)],
        // The magistrate hears petitions on the first day of each week, and at no other time (CONTRACTS 4.1 and 6.4).
        () => ({ fills: { item: c.good(all[0], 'good'), day: c.day({ get: 'term', where: {}, of: 'base' }),
          count: c.count(q('PETITION', wait)), name: c.name(who) },
          refs: all.filter((p) => p.who === who), score: n }))); }); }),
};

// ---- trust ----------------------------------------------------------------------------------------------------------
/** Everybody's fines that week, in coins. */
const fines = (who, t, more) => sum('FINE', { who, d: [t.from, t.to], ...more }, 'sum');
const rising = {
  'trust-rising-gossip-01': weekly((c, t) => { const paid = byWho(c.all('FINE', { d: c.week }), 'sum');
    const glad = [...paid].filter(([x, n]) => n > 0 && c.ask(own(x, t, 'new')) > c.ask(own(x, t, 'old'))).slice(0, 5);
    return glad.flatMap(([me, n]) => top(new Map([...paid].filter(([x, m]) => x !== me && m > n)),
      2).flatMap(([who, m]) => tell(c, [rose(c, t),
      thinks(c, me, t), c.is(fines(me, t), '>', 0), c.is(minus(fines(who, t), fines(me, t)), '>', 0)],
    () => ({ fills: { fine: c.money(fines(me, t)), first: c.first(who), cost: c.money(fines(who, t)) },
      refs: [...c.all('FINE', { who: me, d: c.week }), ...c.all('FINE', { who, d: c.week })], people: [me], score: m - n })))); }),

  'trust-rising-gossip-04': lawful((c, t, law) => { const e = c.all('OFFENCE', { law, d: t.past }).at(-1), all = { law, d: t.past };
    if (!resident(e?.who) || e.d < t.to - 6 || e.d >= t.to) return [];           // a weekday means the last one of that name
    return tell(c, [rose(c, t), inForce(c, law, t.to), unchanged(c, law, t.to), c.is(last('OFFENCE', all, 'd'), '==', e.d),
      // "only ever" wants more than one
      c.is(distinct('OFFENCE', all, 'who'), '==', 1), c.is(q('OFFENCE', all), '>=', 2)],
    () => ({ fills: { law: c.typed(), day: c.day(e, 'd'), first: c.first(e.who) }, refs: [e, ...c.all('OFFENCE', all).slice(0, 5)],
      score: 1 })); }),

  'trust-rising-gossip-06': lawful((c, t, law) => { const eve = t.from - 1, down = cheaper(c, 'bread', eve, t.to);
    const on = (rules, kind) => rules.some((r) => goodsOf(r).includes('bread') && (!kind || r.do === kind)),
      about = on([...rulesOf(c, eve), ...rulesOf(c, t.to)]), before = byWho([]), now = byWho([]);
    if (!about) return [];
    for (const e of c.all('SALE', { made: 'bread', d: [t.from - 7, t.to] })) if (resident(e.buyer)) { const m = e.d < t.from ? before : now;
      m.set(e.buyer, (m.get(e.buyer) ?? 0) + e.n); }
    const n = (who, d) => sum('SALE', { buyer: who, made: 'bread', d }, 'n');
    // under a law,
    const capped = on(rulesOf(c, t.to), 'cap');
    const cause = [capped && [c.does('cap'), ...inForce(c, law, t.to).flat(),
      c.is(q('LAW', { law, op: ['start', 'amend'], d: c.week }), '>=', 1)],
      // or after one
      [c.is(q('LAW', { law, op: 'repeal', d: c.week }), '>=', 1)]].find((w) => w && w.every((x) => c.holds(x)));
    if (!cause) return [];
    return best([...now].filter(([x, m]) => m >= 2 && before.get(x) === 1),
      ([, m]) => m).flatMap(([who, m]) => tell(c, [rose(c, t), cause, down.when,
      c.is(n(who, [t.from - 7, eve]), '==', 1), c.is(n(who, c.week), '>=', 2)],
    () => ({ fills: { before: c.money(down.before), after: c.money(down.after), first: c.first(who), count: c.words(n(who, c.week)) },
      refs: [...c.all('SALE', { buyer: who, made: 'bread', d: c.week }), ...down.refs], score: m }))); }),

  'trust-rising-headline-02': weekly((c, t) => { const gone = [t.from - 7, t.from - 1],
    start = c.all('LAW', { op: 'start', d: gone }).filter((e) => players(e.law));
    const now = mood(c, t, 'new'), was = mood(c, t, 'old'); if (!start.length) return [];
    return tell(c, [rose(c, t), shown(c, now, was), c.is(q('LAW', { d: c.week }), '==', 0),
      c.is(q('LAW', { law: start[0].law, op: 'start', d: gone }), '==', 1)],
      () => ({ fills: { after: c.trust(now), before: c.trust(was) }, refs: start, score: 1 })); }),

  'trust-rising-headline-03': lawful((c, t, law) => { const e = c.all('LAW', { law, op: 'repeal', d: c.week }).at(-1); if (!e) return [];
    const all = unique(c.all('FINE', { law, d: [0, e.d] }).map((x) => x.who)).filter(resident).filter((x) => c.ask(own(x, t,
      'new')) > c.ask(own(x, t, 'old')));
    const n = distinct('FINE', { law, who: listed(all), d: [0, e.d] }, 'who');
    return tell(c, [rose(c, t), c.is(lastOp(law, t.to), '==', 'repeal'), unchanged(c, law, t.to), c.is(n, '>=', 2),
      c.is(n, '==', all.length),
      all.map((x) => thinks(c, x, t))],
    () => ({ fills: { count: c.count(n), law: c.typed(), day: c.day(e, 'd') },
      refs: [e, ...c.all('FINE', { law, who: listed(all) }).slice(0, 20)],
      people: all, score: all.length })); }),

};

const falling = {
  'trust-falling-gossip-01': lawful((c, t, law) => { const week = nets(c, c.week, law);
    return [...opinions(c, t).values()].filter((e) => e.old > 50 && e.new < 50 && week.get(e.who) < 0).flatMap(({ who }) => {
      const days = unique([...c.all('FINE', { who, law, d: c.week }), ...c.all('TAX', { who, law, d: c.week })].map((e) => e.d));
        if (days.length !== 1) return [];
      // TRUST keeps a small change without a name, so nobody knows how it stood on any morning but Monday's, when Sunday's figure holds.
      if (days[0] !== t.from) return [];
      const [d] = days, that = sum('TRUST', { who, d }, 'delta'), on = { who, law, d },
        cost = negative(net(who, c.week, law)), hurt = sum('TRUST', on, 'delta'),
        day = [...c.all('FINE', on), ...c.all('TAX', on)];
      return tell(c, [fell(c, t), cash(c, on) ? [] : false, c.is(own(who, t, 'old'), '>', 50), c.is(own(who, t, 'new'), '<', 50),
        c.is(minus(plus(own(who, t, 'old'), that), hurt), '>', 50),               // nor had anything else done it that day
        c.is(minus(own(who, t, 'new'), hurt), '>', 50),                           // but for what the law did that day, it would be above
        c.is(cost, '>', 0), c.is(minus(cost, plus(sum('FINE', on, 'paid'), sum('TAX', on, 'sum'))), '==', 0), unchanged(c, law, t.to)],
      () => ({ fills: { day: c.day(its(day[0], 'd')), law: c.typed(), cost: c.money(cost) }, refs: [...day, ...c.all('TRUST', on)],
        people: [who], score: -week.get(who) })); }); }),

  'trust-falling-gossip-05': weekly((c, t) => { const sums = nets(c, t.term), broke = new Map(), mine = book(c, t.to).all.filter(players);
    for (const e of c.all('OFFENCE', { d: t.term })) broke.set(e.who, (broke.get(e.who) ?? new Set()).add(e.law));
    const good = best([...sums].filter(([x, n]) => n < 0 && !broke.has(x)), ([, n]) => -n, 3), up = (who) => net(who, t.term);
    const bad = best([...broke].filter(([x, laws]) => [...laws].filter(players).length >= 2 && sums.get(x) > 0), ([x]) => sums.get(x), 3);
    return good.flatMap(([me, n]) => bad.flatMap(([who]) => { const laws = distinct('OFFENCE', { who, law: mine, d: t.term }, 'law');
      return tell(c, [fell(c, t), clean(c, me, [0, t.to]), c.is(up(me), '<', 0), c.is(laws, '>=', 2), c.is(up(who), '>', 0)],
        () => ({ fills: { cost: c.money(negative(up(me))), first: c.first(who), count: c.words(laws), gain: c.money(up(who)) },
          refs: [...c.all('OFFENCE', { who, law: mine, d: t.term }), ...c.all('LEDGER', { who, d: t.to }),
            ...c.all('LEDGER', { who: me, d: t.to })], people: [me],
          score: -n })); })); }),

  'trust-falling-headline-03': lawful((c, t, law) => [1, 2, 3, 4, 5, 6].flatMap((street) => { const here = houses(c,
    t.to).filter((h) => h.street === street);
    const all = c.all('FINE', { law, d: t.past }), fined = new Set(all.map((e) => e.who));
      if (here.length < 3 || !here.every((h) => h.e.folk.some((x) => fined.has(x)))) return [];
    const one_ = here.map((h) => h.e.folk.find((x) => fined.has(x))), n = distinct('HOUSE', { id: listed(here.map((h) => h.e.id)) },
      'home');
    const folk = listed(here.flatMap((h) => h.e.folk)), then = { who: folk, d: t.to, new: SCALE };
    return c.all('PETITION', { answeredBy: law }).filter((p) => folk.includes(p.who)).flatMap((p) => c.all('FINE',
      { who: p.who, law, d: c.week }).slice(-1)
      .flatMap((f) => tell(c, [fell(c, t), c.is(n, '>=', 3), wholeStreet(c, street, t.to), one_.map((x) => [lives(c, x, t.to),
        c.is(q('FINE', { who: x, law, d: t.past }), '>=', 1)]),
        askedFor(c, p, t.to), lives(c, p.who, t.to), c.is(q('FINE', { who: p.who, law, d: f.d }), '>=', 1),
        // it is their confidence that fell
        c.is(minus(sum('TRUST', then, 'new'), sum('TRUST', then, 'old')), '<', 0)],
      () => ({ fills: { place: c.street(first('STREET', { home: here[0].e.home }, 'street')), count: c.count(n), name: c.name(p.who),
        day: c.day(f, 'd') },
        refs: [f, p, ...all.filter((e) => one_.includes(e.who)).slice(0, 20)], score: here.length })))); })),

  'trust-falling-lead-01': lawful((c, t, law) => { const start = c.all('LAW', { law, op: 'start', d: c.week })[0]; if (!start) return [];
    const sums = totals(c, law, t.to), ideas = c.all('IDEA', { law, d: c.week }), knew = new Set(ideas.map((e) => e.who)),
      now = mood(c, t, 'new'), was = mood(c, t, 'old');
    return ideas.filter((e) => e.from === -1 && e.nth === 1 && sums.get(e.who) > 0).flatMap((e) => { const same = { scheme: e.scheme, law,
      d: c.week };
      const crowd = unique(ideas.filter((x) => x.scheme === e.scheme).map((x) => x.who)),
        n = minus(distinct('IDEA', same, 'who'), distinct('IDEA', { ...same, who: e.who }, 'who'));
      const sad = losers(c, law, t.to).find((x) => !knew.has(x) && c.holds(clean(c, x, t.past, law))); if (sad === undefined) return [];
      return tell(c, [crowd.every(resident) ? [] : false, fell(c, t), shown(c, now, was), unchanged(c, law, t.to), inForce(c, law, t.to),
        c.is(its(e, 'from'), '==', -1),
        c.is(n, '>=', 2),
        // they all kept it
        c.is(stood(e.who, law, t.to), '>', 0), counted(c), crowd.map((x) => clean(c, x, t.past, law)), clean(c, sad, t.past, law),
        c.is(q('IDEA', { law, who: sad }), '==', 0), c.is(stood(sad, law, t.to), '<', 0)],
      () => ({ fills: { before: c.trust(was), after: c.trust(now), law: c.typed(), day: c.day(start, 'd'), name: c.name(e.who),
        trade: c.role(e.who),
        gain: c.money(stood(e.who, law, t.to)), count: c.count(n), friend: c.name(sad), cost: c.money(negative(stood(sad, law, t.to))) },
        refs: [e, start, ...ideas.filter((x) => x.scheme === e.scheme && x !== e)], score: crowd.length })); }); }),

  // LEDGER holds only what the law itself moved, so the cost is an average over everybody who kept it, those included who paid nothing.
  'trust-falling-caption-01': lawful((c, t, law) => { const bad = new Set([...c.all('OFFENCE', { law, d: c.week }),
    ...c.all('FINE', { law, d: c.week })].map((e) => e.who));
    const kept = listed([...opinions(c, t).keys()].filter((x) => !bad.has(x))),
      fine = last('LAW', { law, op: ['start', 'amend'], d: t.past }, 'fine'); if (!kept.length) return [];
    const cost = over(negative(net(kept, c.week, law)), distinct('TRUST', { who: kept, d: t.to, new: SCALE }, 'who'));
    return tell(c, [fell(c, t), inForce(c, law, t.to), c.is(fine, '>', 0), c.is(minus(cost, fine), '>', 0), differ(c, cost, fine),
      counted(c),
      ['OFFENCE', 'FINE'].map((k) => c.is(q(k, { law, d: c.week, who: kept }), '==', 0))],
    () => ({ fills: { cost: c.money(cost), fine: c.money(fine) }, refs: [c.all('LAW', { law, op: ['start', 'amend'] }).at(-1),
      ...best(c.all('LEDGER', { law, d: c.week }), (e) => -e.sum)],
      score: 1 })); }),

  'trust-falling-caption-02': weekly((c, t) => c.all('FINE', { d: c.week }).filter((f) => resident(f.who)).flatMap((f) => c.all('IDEA',
    { who: f.who, act: f.act, d: [0, f.d] })
    .filter((e) => resident(e.from) && (e.d < f.d || e.s <= f.s) && (e.good ?? null) === (f.good ?? null)).slice(-1).flatMap((e) => tell(c,
      [fell(c, t), c.is(its(f, 'act'), '==', e.act),
      c.is(its(f, 'good'), '==', f.good ?? null), c.is(its(e, 'from'), '==', e.from), c.is(q('FINE', { who: e.from, d: t.past }), '==', 0)],
    () => ({ fills: { name: c.name(f.who), friend: c.name(e, 'from'), first: c.first(f.who) }, refs: [f, e], score: f.sum }))))),

  'trust-falling-petition-02': lawful((c, t, law) => { const know = new Set(c.all('IDEA', { law, d: t.past }).map((e) => e.who));
    return [1, 2, 3, 4, 5, 6].flatMap((street) => { const here = houses(c, t.to).filter((h) => h.street === street);
      // Whoever has the most to envy speaks. Those they live with are no neighbours.
      const [best_] = best(here.flatMap((h) => h.e.folk.filter((x) => !know.has(x)).slice(0, 1).map((me) => ({ me,
        wise: here.filter((y) => y !== h).flatMap((y) => y.e.folk.filter((x) => know.has(x))) }))), (x) => x.wise.length, 1);
      const { me, wise = [] } = best_ ?? {}, n = distinct('IDEA', { law, who: listed(wise), d: t.past }, 'who');
      return wise.length < 2 || me === undefined ? [] : tell(c, [fell(c, t), inForce(c, law, t.to), unchanged(c, law, t.to),
        c.is(n, '>=', 2), wise.map((x) => lives(c, x, t.to)),
        // a legal way
        lives(c, me, t.to), c.is(q('IDEA', { law, who: me }), '==', 0), counted(c), wise.map((x) => clean(c, x, t.past, law))],
      () => ({ fills: { count: c.words(n), law: c.typed() }, refs: c.all('IDEA', { law, who: listed(wise) }), people: [me],
        score: wise.length })); }); }),
};

export const DROPPED = {
  'win-caption-02': 'OFFENCE ends with the law, and no record says that somebody still keeps one that was scrapped.',
  'bankrupt-gossip-05': 'TAX does not say where it was paid, so nobody can be shown to have taken it to the courthouse.',
  'bankrupt-gossip-06': 'CLAIM has a place in line and the hour of the claim, and not the hour at which somebody joined the line.',
  'bankrupt-notice-01': 'It promises that claims will be paid when there is money. The engine never pays what it once left owing.',
  'famine-clerk-01': 'Days of bread are in the log once, in END. A week earlier there is no such figure, nor one to work it out from.',
  'run-out-of-town-petition-01': 'It is written before the walk, and BOAT is only written during it. Nor does LAW hold the hour of a law.',
  'week-opening-headline-01': 'The new magistrate takes over the morning the last one leaves, so no day was without one.',
  'week-opening-lead-01': 'Neither the length of the term nor the days of bread on its first morning is in the log.',
  'trust-rising-gossip-03': 'JOB has the hour at which a shop starts, and not the hour at which anybody came in.',
  'trust-rising-headline-04': 'What a way round a law has cost is not recorded. LEDGER has only what the law itself moved.',
  'trust-rising-petition-01': 'TRUST adds up small changes without a name, so on no single day is it known whether an opinion rose.',
  'trust-falling-headline-01': 'TRUST does not say how many people gave a reason, nor which neighbour they had in mind.',
  'trust-rising-clerk-01': 'No reason in TRUST is the end of a law: feel() has fines, taxes, payments and the like.',
  'trust-falling-clerk-01': 'The losing mark is in no record, and in the game it is 25 on two Sundays running, not one figure on one '
    + 'day.' };

export default { ...winning, ...bankruptcy, ...famine, ...boat, ...opening, ...rising, ...falling };
