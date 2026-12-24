// Binders for lab/writing/prices.json: goods sold under another name, swaps instead of sales, and the same goods sold round and round.
// story/paper.js calls them with binder() of story/claims.js. Each gives every way its line is true in the week c.week (CONTRACTS 8.3).
// A figure or a condition that a query can hold is one. What no query can reach is tested here on whole records: a law's goods (LAW does
// not name them, so they come from the LawRecord), the holders of an ITEM, and the items of an INSPECT.
import { GOODS } from '../../sim/data.js';

const SP = { speech: true }, MANY = { many: true }, PENNY = 1 / 6, EVER = 1e6, SOME = [1e-6, 1e9];

// ---- records ----------------------------------------------------------------------------------------------------------------------
const kept = new WeakMap();
/** Every record of a kind up to the end of the week. Kept for as long as the binder lives: SALE is read by most of these lines. */
function rows(c, k) {
  if (!kept.has(c)) kept.set(c, new Map());
  const m = kept.get(c); if (!m.has(k)) m.set(k, c.all(k, { d: [0, c.week[1]] }));
  return m.get(k); }
const during = (e, [from, to]) => e.d >= from && e.d <= to;
const resident = (id) => Number.isInteger(id) && id >= 0 && id <= 202;
const total = (list, of = 'n') => list.reduce((s, e) => s + e[of], 0);
const group = (list, key) => { const m = new Map(); for (const e of list) { const k = key(e); if (m.has(k)) m.get(k).push(e);
  else m.set(k, [e]); }
  return [...m.values()]; };
const thing = (g) => Boolean(GOODS[g]) && !GOODS[g].service && g !== 'coin';         // a room is not carried home, and coin is money
const q = (k, where, get = 'count', of) => ({ k, where, get, ...(of && { of }) });
const less = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b });
/** "ale" and "cloth" where the sentence lets a mass word stand, since "glasses of cordial" three times over is no way to talk. But
 * "loaves". */
const MASS = new Set(['ale', 'gin', 'cordial', 'cloth', 'wood', 'grain']);
const goods = (c, e, field, form) => c.good(e, field, { ...(MASS.has(e[field]) ? {} : MANY), ...form });
const role = (id) => ({ get: 'person', where: { who: id }, of: 'role' });

// ---- the law ----------------------------------------------------------------------------------------------------------------------
const LIMITS = ['who', 'exempt', 'when', 'days', 'place', 'spots', 'over', 'limit', 'period', 'each'],
  COVER = ['ban', 'tax', 'cap', 'floor', 'license'];
/**
 * What the law covers with these effects and verbs. Only a rule for everybody, everywhere, at all hours counts as covering a good. A good
 * is free only if no rule of the law names it, for whatever act and however narrow the rule.
 */
function scope(c, effects, verbs) {
  const near = c.law.laws.filter((l) => l.on.verb.some((v) => verbs.includes(v)));
  const whole = near.filter((l) => effects.includes(l.effect) && !LIMITS.some((k) => l[k] !== undefined)),
    all = whole.some((l) => !l.on.good);
  // a ration on cake, or a rule on keeping it, names cake as well
  const named = new Set([...near.flatMap((l) => l.on.good ?? ['*']), ...c.law.laws.flatMap((l) => l.on.good ?? [])]);
  const covers = (g) => all || whole.some((l) => l.on.good.includes(g));
  return { any: whole.length > 0, all, covers, free: (g) => Boolean(GOODS[g]) && !named.has('*') && !named.has(g),
    amount: (g) => { const n = [...new Set(whole.filter((l) => !l.on.good || l.on.good.includes(g)).map((l) => l.amount))];
      return n.length === 1 ? n[0] ?? null : null; } };
}
const laws = (c, op, d = [0, c.week[1]]) => q('LAW', { law: c.law.id, op, d });
const begun = (c) => ({ ...laws(c, 'start'), get: 'first', of: 'd' });
/** In force this week, and in the words the book has now: LawRecord.laws is the law as it stands today. */
const stands = (c) => [c.is(laws(c, 'start'), '>=', 1), ...['repeal', 'expire', 'suspend'].map((op) =>
  c.is(q('LAW', { law: c.law.id, d: [0, c.week[1]] }, 'last', 'op'), '!=', op)), c.is(laws(c, ['amend', 'exempt'], [c.week[0] + 1, EVER]),
    '==', 0)];
/** Never changed or set aside: only then is "since the law began" one stretch of time under one wording. */
const unchanged = (c) => [c.is(laws(c, ['amend', 'exempt'], [0, EVER]), '==', 0), c.is(laws(c, ['suspend', 'resume']), '==', 0)];
const steady = (c) => [...stands(c), ...unchanged(c)];
/** Began this week, so that a day before it can be called by its weekday. */
const fresh = (c) => [...steady(c), c.is(begun(c), '==', c.week[0])];
/** The law ended this week, on day d. */
function end(c, ops) {
  const d = c.ask({ ...laws(c, ops, c.week), get: 'last', of: 'd' }); if (d === null) return null;
  const day = { ...laws(c, ops, c.week), get: 'last', of: 'd' };
  return { d, day, when: [c.is(day, '==', d), c.is(laws(c, 'start'), '>=', 1), ...unchanged(c)],
    refs: rows(c, 'LAW').filter((e) => e.law === c.law.id && e.d === d) }; }
/** The player's words, only where they are the whole of what was typed. The first sentence of two may be about something else. */
function quoted(c) {
  const f = c.typed(), all = String(c.ask(f.q) ?? '').trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '');
  return f.text === all ? f : { ...f, text: null }; }
/** The amount of a cap or a payment, as the log has it. */
const amounts = (c, n) => c.is(q('LAW', { law: c.law.id, d: [0, c.week[1]], amounts: n }), '>=', 1);
/** LAW holds its amounts in a list, and no query gives one of a list. So a cap is printed from a sale, or an offer, at exactly that
 * price. */
function capPrice(c, good, cap) {
  for (const k of ['SALE', 'PRICE']) { const x = q(k, { named: good, price: cap, d: [c.ask(begun(c)), c.week[1]] }, 'last', 'price');
    if (c.ask(x) === cap) return x; }
  return null; }

/** Every fill and clause is asked of the whole log, a millisecond each late in a long term, so only the likeliest ways are worked out. */
const top = (list, size, most = 8) => [...list].sort((a, b) => size(b) - size(a)).slice(0, most);
const best = (list) => top((list ?? []).filter(Boolean), (x) => x.score, 6);
const on = (make) => (c) => (c.law && c.week ? best(make(c)) : []);

// ---- goods under another name -----------------------------------------------------------------------------------------------------
/** Who sold goods made as b, which the law covers, as a, which it does not: one entry for each seller, b and a. */
function renamers(c, days, law = scope(c, COVER, ['sell', 'let'])) {
  const list = rows(c, 'SALE').filter((e) => during(e, days) && e.made !== e.named && resident(e.seller) && law.covers(e.made) &&
    law.free(e.named));
  return group(list, (e) => `${e.seller} ${e.made} ${e.named}`).map((l) => ({ list: l, e: l.at(-1), who: l[0].seller, b: l[0].made,
    a: l[0].named, n: total(l),
    sold: (d = days, get = 'sum', of = 'n') => q('SALE', { seller: l[0].seller, made: l[0].made, named: l[0].named, d }, get, of) })); }
/** Sales of a seller under a name, whatever the goods were made as. */
const as = (who, named, d, get, of) => q('SALE', { seller: who, named, d }, get, of);
/** "Their hens" are all renamed geese only if they sold no real hen, and no cat by that name either. */
const allOf = (c, who, b, a, d) => c.is(less(as(who, a, d), q('SALE', { seller: who, made: b, named: a, d })), '==', 0);
/** The one firm somebody owns and runs under their own name. STOCK and MAKE name a firm, not a person. */
function firmOf(c, who) {
  const mine = group(rows(c, 'FIRM'), (e) => e.firm).map((l) => l.at(-1)).filter((e) => e.purse === who);
    if (mine.length !== 1) return null;
  const { firm } = mine[0], last = (of) => q('FIRM', { firm, d: [0, c.week[1]] }, 'last', of);
  return { firm, when: [c.is(last('purse'), '==', who), c.is(last('paper'), '==', who), c.is(last('op'), '!=', 'ruin'),
    c.is(q('FIRM', { purse: who, d: [0, c.week[1]] }, 'distinct', 'firm'), '==', 1)] }; }
/** Somebody's shop holds none of it. HOLD counts what people keep themselves, and STOCK what stands in their shop. */
function bare(c, who, good, d) {
  const firms = [...new Set(rows(c, 'FIRM').filter((e) => e.purse === who).map((e) => e.firm))];
  return firms.length ? firms.map((firm) => c.is(q('STOCK', { firm, good, d, close: SOME }), '==', 0)) :
    [c.is({ get: 'person', where: { who }, of: 'owner' }, '!=', 1)]; }
/** Beasts or goods that the inspector was shown under another name, all that the household had of them. */
function shown(c) {
  const law = scope(c, COVER, ['hold']);
  return rows(c, 'INSPECT').filter((e) => during(e, c.week) && resident(e.who) && e.passed).flatMap((e) => (e.items ?? []).filter((x) =>
    x.good !== x.shownAs && x.n >= 2 && law.covers(x.good) && law.free(x.shownAs) &&
      e.items.filter((y) => y.good === x.good || y.shownAs === x.shownAs).length === 1)
    .map((x) => {
      const n = q('HOLD', { who: e.who, good: x.good, d: e.d }, 'last', 'n');                     // INSPECT's own figure is inside a list
      return { e, x, n, good: q('HOLD', { who: e.who, good: x.good, d: e.d }, 'last', 'good'),
        // what he was told is what he wrote down only if he let it pass
        when: [...stands(c), c.is(n, '==', x.n), c.is(n, '>=', 2), c.is(q('INSPECT', { id: e.id, passed: [true, 1] }), '==', 1)] }; })); }
/** The query for a good that is only named inside a list: any record of the log that has that good. */
const word = (c, good) => { for (const k of ['SALE', 'HOLD', 'PRICE']) { const x = q(k, { [k === 'HOLD' ? 'good' : 'made']: good }, 'first',
  k === 'HOLD' ? 'good' : 'made');
  if (c.ask(x) === good) return x; } return null; };

const SELLING = ['sell', 'let'];
const RENAMED = {
  'renamed-goods-gossip-03': on((c) => {
    const law = scope(c, ['cap'], ['sell']), S = c.ask(begun(c)), T = c.week[1];
    return S === null ? [] : top(renamers(c, [S, T], law), (x) => x.n).map(({ who, b, a, e }) => {
      const cap = law.amount(b), cheap = q('SALE', { seller: who, made: b, named: b, price: [0, cap] }, 'last', 'd'), D = c.ask(cheap);
        if (cap === null || D === null || D >= T) return null;
      const since = [D + 1, T], sold = (get, of) => q('SALE', { seller: who, made: b, named: a, d: since }, get, of),
        P = c.ask(sold('max', 'price')); if (P === null) return null;
      return { fills: { law: quoted(c), first: c.first(who), before: goods(c, e, 'made'), after: goods(c, e, 'named'),
        cost: c.money(sold('max', 'price'), SP) },
        when: [c.does('cap'), ...steady(c), amounts(c, cap),                                       // "a price cap is in force"
          c.is({ ...cheap, get: 'distinct' }, '==', 1), c.is(cheap, '>=', S),                      // "at that price for one day"
          c.is(q('SALE', { seller: who, made: b, named: b, price: cap, d: D }), '>=', 1),          // "at that price", not under it
          // "it's been cakes since", and nothing else
          c.is(as(who, b, since), '==', 0), c.is(q('SALE', { seller: who, made: b, d: since }, 'distinct', 'named'), '==', 1),
          // "every trading day since"
          c.is(less(q('SALE', { seller: who, d: since }, 'distinct', 'd'), sold('distinct', 'd')), '==', 0),
          // "at {cost}", and it prints as above the cap
          c.is(sold('min', 'price'), '==', P), c.is(sold('max', 'price'), '>=', cap + PENNY)],
        refs: [e, ...c.all('SALE', { seller: who, named: b, d: D }).slice(0, 1)], score: e.price - cap }; }); }),

  'renamed-goods-gossip-04': on((c) => {
    const T = c.week[1], idea = (who, good, from) => q('IDEA', { who, good, act: 'relabel', law: c.law.id, d: [0, T],
      ...(from !== undefined && { from }) });
    const ways = renamers(c, c.week), did = (id, x) => ways.some((y) => y.who === id && y.a === x.a && y.b === x.b);
    const taught = rows(c, 'IDEA').filter((e) => e.act === 'relabel' && e.law === c.law.id);
    return ways.flatMap((x) => taught.filter((i) => i.who === x.who && i.good === x.b && did(i.from, x)).flatMap((i) =>
      taught.filter((j) => j.who === i.from && j.good === x.b && did(j.from, x) && j.from !== x.who).map((j) => {
        const me = x.who, first = i.from, friend = j.from, three = [friend, first, me];
        const old = (who) => q('SALE', { seller: who, made: x.b, named: x.b, d: [c.week[0] - 7, c.week[0] - 1] });
        const D = rows(c, 'SALE').filter((e) => e.seller === friend && e.made === x.b && e.named === x.b && e.d < c.week[0] &&
          e.d >= c.week[0] - 7)
          .map((e) => e.d).filter((d) => three.every((id) => c.ask({ ...old(id), where: { ...old(id).where, d } }) > 0)).at(-1);
            if (D === undefined) return null;
        const that = (who) => q('SALE', { seller: who, made: x.b, named: x.b, d: D });
        return { fills: { friend: c.first(friend), first: c.first(first), after: goods(c, x.e, 'named'), before: goods(c, x.e, 'made'),
            day: c.day({ ...that(me), get: 'last', of: 'd' }) },
          when: [...fresh(c), c.is({ ...q('SALE', { made: x.b, named: x.a, d: [0, T] }, 'first', 'seller') }, '==', friend),      // "first"
            c.is(q('SALE', { made: x.b, named: x.a, d: [0, T] }, 'first', 'd'), '>=', c.week[0]),      // nobody's were cakes on {day}
            // "calls": the name they last went by
            ...three.map((id) => c.is(q('SALE', { seller: id, made: x.b, d: c.week }, 'last', 'named'), '==', x.a)),
            c.is(idea(first, x.b, friend), '>=', 1), c.is(idea(me, x.b, first), '>=', 1),      // "so {first} calls them", "so I call them"
            ...three.map((id) => c.is(q('SALE', { seller: id, made: x.b, named: x.a, d: c.week }), '>=', 1)),
            ...three.map((id) => c.is(that(id), '>=', 1))],                                        // "they were {before} on {day}"
          refs: [i, j, x.e], people: [me], score: x.n }; }))); }),

  'renamed-goods-gossip-05': on((c) => {
    const law = scope(c, ['cap'], ['sell']);
    const offers = rows(c, 'PRICE').filter((e) => during(e, c.week) && resident(e.seller) && law.covers(e.made) && law.free(e.named));
    return group(offers, (e) => `${e.seller} ${e.made} ${e.named}`).map((l) => {
      const { seller: who, made: b, named: a } = l[0], cap = law.amount(b), own = firmOf(c, who), price = cap === null ? null :
        capPrice(c, b, cap); if (!own || !price) return null;
      const s = rows(c, 'STOCK').filter((x) => x.firm === own.firm && x.good === b && during(x, c.week)).at(-1); if (!s) return null;
      const n = q('STOCK', { firm: own.firm, good: b, d: s.d }, 'last', 'close'), offer = (made, named) =>
        q('PRICE', { seller: who, made, named, d: s.d }, 'last', 'named');
      return { fills: { before: goods(c, s, 'good'), cost: c.money(price, SP), first: c.first(who), count: c.words(n),
        after: c.good(offer(b, a), MANY) },
        when: [c.does('cap'), ...steady(c), amounts(c, cap), ...own.when, c.is(n, '>=', 2),        // "has {count}"
          c.is(offer(b, a), '==', a), c.is(q('PRICE', { seller: who, named: b, d: s.d }), '==', 0),                     // "and no {before}"
          c.is({ ...q('PRICE', { seller: who, made: b, d: s.d }, 'distinct', 'named') }, '==', 1),                      // "all offered as"
          // no real {after}, which would add to the count
          c.is(q('STOCK', { firm: own.firm, good: a, d: s.d, close: SOME }), '==', 0)],
        refs: [s, ...c.all('PRICE', { seller: who, made: b, d: s.d })], score: s.close }; }); }),

  'renamed-goods-gossip-06': on((c) => asked(c, ['cap']).map(({ p, who, a, b, e, since }) => {
    const bought = q('SALE', { buyer: who, made: b, named: a, d: since }, 'sum', 'n');
    return { fills: { first: c.first(who), before: goods(c, e, 'made'), count: c.words(bought), after: c.good(e, 'named', MANY) },
      when: [c.does('cap'), ...steady(c), answered(c, who, b), c.is(bought, '>=', 2),
        c.is(less(q('SALE', { buyer: who, named: a, d: [p.d, c.week[1]] }, 'sum', 'n'), bought), '==', 0),      // and no real {after}
        c.is(q('SALE', { buyer: who, named: b, d: [p.d, c.week[1]] }), '==', 0)],                  // "none sold as {before}"
      refs: [p, e], score: c.ask(bought) }; })),

  'renamed-goods-gossip-08': on((c) => shown(c).filter(({ x }) => GOODS[x.good].kin === 'beast').flatMap(({ e, x, n, good, when }) => {
    const next = (h) => [h.next].flat(), after = word(c, x.shownAs), lives = (home) => q('HOUSE', { home, d: [0, c.week[1]] }, 'last',
      'folk');
    return rows(c, 'STREET').filter((h) => h.home === e.home || next(h).includes(e.home)).flatMap((wall) =>
      (wall.home === e.home ? next(wall) : [wall.home]).flatMap((home) => (c.ask(lives(home)) ?? []).filter((me) => resident(me) &&
        me !== e.who).map((me) => after && { fills: { count: c.words(n), after: c.good(after, MANY), first: c.first(e, 'who'),
        before: c.good(good, MANY) },
        // "next door", and both still live there
        when: [...when, c.is(lives(home), 'has', me), c.is(lives(e.home), 'has', e.who),
          c.is(q('STREET', { home: wall.home, next: wall.home === home ? e.home : home }), '>=', 1)],
        refs: [e, wall], people: [me], score: x.n }))); })),

  'renamed-goods-gossip-09': on((c) => boards(c).map(({ e, cap }) => {
    const deal = { home: e.home, landlord: e.landlord, payer: e.payer }, S = c.ask(begun(c));
    return { fills: { law: quoted(c), first: c.first(e, 'landlord'), cost: c.money(e, 'asked', SP) },
      // "used to let"
      when: [c.does('cap'), ...steady(c), amounts(c, cap), c.is(q('RENT', { ...deal, form: 'rent', d: [0, S - 1] }), '>=', 1),
        c.is(q('RENT', { payer: e.payer, form: ['rent', 'goods', 'quiet'], d: c.week }), '==', 0),      // "no rent at all now"
        c.is(q('RENT', { ...deal, d: [0, c.week[1]] }, 'last', 'asked'), '==', e.asked),
        c.is(q('RENT', { ...deal, d: [0, c.week[1]] }, 'last', 'form'), '==', 'board'),
          c.is(q('RENT', { ...deal, form: 'board', d: e.d }, 'last', 'asked'), '>=', cap + PENNY)],
      refs: [e], people: [e.payer], score: e.asked }; })),

  'renamed-goods-gossip-10': on((c) => {
    const T = c.week[1], week = rows(c, 'SALE').filter((e) => during(e, c.week)), ways = renamers(c, c.week);
    const clean = ways.filter(({ who, a, b, list }) => !week.some((e) => e.seller === who &&
      ((e.made !== b && e.named === a) || (e.named === b && e.d >= list[0].d))));
    return top(clean, (x) => x.n).map(({ who, a, b, list }) => {
      const D = list[0].d, honest = week.filter((e) => e.made === a && e.named === a && resident(e.seller) &&
        !ways.some((x) => x.who === e.seller && x.a === a));
      const [l] = top(group(honest, (e) => e.seller), (x) => total(x), 1); if (!l) return null;
      const friend = l[0].seller, always = q('SALE', { seller: friend, named: a, d: c.week }, 'distinct', 'made');
      return { fills: { after: c.good(list[0], 'named', MANY), friend: c.first(friend), first: c.first(who),
        before: c.good(list[0], 'made', MANY), day: c.day(list[0], 'd') },
        // "always {after}"
        when: [...stands(c), c.is(q('SALE', { seller: friend, made: a, named: a, d: c.week }), '>=', 1), c.is(always, '==', 1),
          // "were {before} until {day}": to the last day he traded before it
          c.is(less(q('SALE', { seller: who, d: [Math.max(0, D - 7), D - 1] }, 'last', 'd'),
            q('SALE', { seller: who, made: b, named: b, d: [Math.max(0, D - 7), D - 1] }, 'last', 'd')), '==', 0),
          c.is(as(who, b, [D, T]), '==', 0),
          c.is(q('SALE', { seller: who, made: b, named: a, d: [0, T] }, 'first', 'd'), '==', D), allOf(c, who, b, a, c.week)],
        refs: [list[0], l[0]], score: total(l) }; }); }),

  'renamed-goods-gossip-11': on((c) => {
    const pay = payment(c), S = c.ask(begun(c)); if (!pay || S === null) return [];
    const ways = rows(c, 'SALE').filter((e) => during(e, c.week) && e.made !== e.named && resident(e.seller) && pay.covers(e.named) &&
      pay.free(e.made));
    return group(ways, (e) => `${e.seller} ${e.made} ${e.named}`).map((l) => {
      const { seller: who, made: b, named: a } = l[0], paid = { who, law: c.law.id, good: a, d: c.week }, n = pay.amount(a);
      const each = { get: 'over', a: q('CLAIM', paid, 'sum', 'paid'), b: q('CLAIM', paid, 'sum', 'n') }, old = (g) =>
        q('SALE', { seller: who, made: g, named: g, d: [0, S - 1] });
      return n && { fills: { gain: c.money(each, SP), first: c.first(who), after: c.good(l[0], 'named', MANY),
        before: goods(c, l[0], 'made') },
        // "used to sell {before} as well"
        when: [c.does(pay.kind), ...steady(c), c.is(each, '==', n), amounts(c, n), c.is(old(a), '>=', 1), c.is(old(b), '>=', 1),
          // "every one under the name {after}"
          c.is(q('SALE', { seller: who, made: b, named: a, d: c.week }), '>=', 1), c.is(as(who, b, c.week), '==', 0),
          c.is(q('SALE', { seller: who, made: b, d: c.week }, 'distinct', 'named'), '==', 1),
          c.is(less(as(who, a, c.week, 'sum', 'n'), q('CLAIM', paid, 'sum', 'n')), '==', 0)],      // "for each": none went unpaid
        refs: [l.at(-1), ...c.all('CLAIM', paid).slice(0, 1)], score: total(l) }; }); }),

  'renamed-goods-gossip-13': on((c) => {
    const x = end(c, ['repeal']); if (!x) return [];
    return top(renamers(c, [x.d - 7, x.d - 1]), (y) => y.n).map(({ who, a, b, e, n }) => {
      const back = rows(c, 'SALE').find((y) => y.seller === who && y.made === b && y.named === b && y.d === x.d); if (!back) return null;
      const that = q('SALE', { seller: who, made: b, named: b, d: x.d }, 'first', 'slot');
      return { fills: { law: quoted(c), day: c.day(x.day), hour: c.hour(that, { short: true }), first: c.first(who),
        after: c.good(e, 'named', MANY), before: c.good(e, 'made', MANY) },
        when: [...x.when, c.is(that, '==', back.slot), c.is(q('SALE', { seller: who, made: b, named: a, d: [x.d - 7, x.d - 1] }), '>=', 1),
          c.is(q('SALE', { seller: who, made: b, named: b, d: [0, c.ask(begun(c)) - 1] }), '>=', 1),                    // "again"
          c.is(q('SALE', { seller: who, named: a, d: x.d, slot: [back.slot, 11] }), '==', 0), allOf(c, who, b, a, [x.d - 7, x.d - 1])],
        refs: [back, e, ...x.refs], score: n }; }); }),

  'renamed-goods-headline-01': on((c) => top(renamers(c, c.week), (x) => x.n).map(({ who, a, b, e, sold }) => {
    const last = q('SALE', { named: b, d: [0, c.week[1]] }, 'last', 'd'), D = c.ask(last), n = sold([D + 1, c.week[1]]);
      if (D === null || D < c.week[0] - 1) return null;
    return { fills: { before: goods(c, e, 'made'), day: c.day(last), name: c.name(who), trade: c.role(who), count: c.count(n),
      after: c.good(e, 'named', MANY) },
      when: [...stands(c), c.is(last, '==', D), c.is(n, '>=', 2),
        // "has since sold": {count} begins the day after, so none may have gone later on {day} itself
        c.is(q('SALE', { seller: who, made: b, named: a, d: D, slot: [c.ask({ ...last, of: 'slot' }), 11] }), '==', 0)],
      refs: [e, ...c.all('SALE', { named: b, d: D }).slice(-1)], score: c.ask(n) }; })),

  'renamed-goods-headline-03': on((c) => {
    // drink brewed at home is in no record
    const ways = renamers(c, c.week).filter(({ a, b }) => GOODS[a].kin === 'baked' && GOODS[b].kin === 'baked');
    return ways.map(({ who, a, b, e, sold }) => {
      const own = firmOf(c, who), all = q('SALE', { named: a, d: c.week }, 'sum', 'n'),
        made = q('MAKE', { good: a, d: c.week }, 'sum', 'n'); if (!own) return null;
      return { fills: { total: c.count(all), after: c.good(e, 'named', MANY), count: c.count(made), name: c.name(who), trade: c.role(who),
        before: c.good(e, 'made', MANY) },
        when: [...stands(c), ...own.when, c.is(made, '>=', 2), c.is(less(all, plus(made, made)), '>=', 0),      // "no more than half"
          // nobody baked any at home, which MAKE would miss
          c.is(less(q('LARDER', { food: a, d: c.week }, 'sum', 'made'), made), '<=', 0.01),
          // "the rest came from"
          c.is(less(all, made), '==', c.ask(sold())), c.is(q('SALE', { made: b, named: a, d: c.week }, 'distinct', 'seller'), '==', 1),
          c.is(less(q('MAKE', { firm: own.firm, good: b, d: c.week }, 'sum', 'n'), sold()), '>=', 0)],      // "who made them as"
        refs: [e, ...c.all('MAKE', { good: a, d: c.week }).slice(0, 2)], score: c.ask(all) }; }); }),

  'renamed-goods-headline-04': on((c) => {
    const ways = renamers(c, c.week);
    return group(rows(c, 'FINE').filter((e) => during(e, c.week) && e.law === c.law.id && resident(e.who) && SELLING.includes(e.act)),
      (e) =>
      `${e.who} ${e.good}`).flatMap((fined) => {
      const { who, good: b } = fined[0], job = c.ask(role(who)), others = Array.from({ length: 203 }, (_, i) => i).filter((i) =>
        i !== who && c.ask(role(i)) === job);
      return [...new Set(ways.filter((x) => x.b === b).map((x) => x.a))].map((a) => {
        const did = q('SALE', { seller: others, made: b, named: a, d: c.week }, 'distinct', 'seller'),
          e = ways.find((x) => x.b === b && x.a === a).e;
        const sum = q('FINE', { who, law: c.law.id, act: SELLING, good: b, d: c.week }, 'sum', 'sum');      // not for keeping some
        return { fills: { trade: c.role(who), before: goods(c, e, 'made'), name: c.name(who), fine: c.money(sum), count: c.count(did),
          after: goods(c, e, 'named') },
          when: [...stands(c), c.is(as(who, b, c.week), '>=', 1), c.is(as(others, b, c.week), '==', 0),      // "the only {trade}"
            c.is(sum, '>', 0), c.is(did, '==', others.length), c.is(did, '>=', 2), c.is(q('FINE', { who: others, d: c.week }), '==', 0)],
          refs: [fined.at(-1), e], score: others.length }; }); }); }),

  'renamed-goods-headline-08': on((c) => group(boards(c), ({ e }) => e.landlord).map((l) => {
    const { e, cap } = l[0], his = (get, of) => q('RENT', { landlord: e.landlord, form: 'board', d: c.week }, get, of);
    return { fills: { name: c.name(e, 'landlord'), cost: c.money(e, 'asked'), law: quoted(c), count: c.count(his('count')) },
      when: [c.does('cap'), ...steady(c), amounts(c, cap), c.is(his('count'), '>=', 2), c.is(his('min', 'paid'), '>', 0),
        c.is(his('min', 'asked'), '==', e.asked),
        c.is(his('max', 'asked'), '==', e.asked),
        // "the breakfasts sold this week"
        c.is(his('min', 'asked'), '>=', cap + PENNY), c.is(q('RENT', { form: 'board', d: c.week }, 'distinct', 'landlord'), '==', 1)],
      refs: l.map((x) => x.e), score: l.length }; })),

  'renamed-goods-caption-01': on((c) => top(renamers(c, c.week), (x) => x.n).map(({ who, a, b, e, n }) => {
    const old = q('SALE', { seller: who, made: b, named: b, d: [c.week[0] - 7, c.week[0] - 1] }, 'last', 'd');
    return { fills: { name: c.name(who), after: c.good(e, 'named', MANY), day: c.day(old), before: c.good(e, 'made', MANY) },
      when: [...fresh(c), c.is({ ...old, get: 'count' }, '>=', 1), c.is(q('SALE', { seller: who, made: b, named: a, d: c.week }), '>=', 1),
        // "on {day} they were {before}", all of them
        c.is(as(who, a, c.ask(old)), '==', 0), allOf(c, who, b, a, c.week)],
      refs: [e, ...c.all('SALE', old.where).slice(-1)], score: n }; })),

  'renamed-goods-caption-02': on((c) => shown(c).map(({ e, x, n, good, when }) => { const after = word(c, x.shownAs);
    return after && { fills: { hour: c.hour(e, 's', { short: true }), count: c.count(n), before: c.good(good, MANY),
      after: c.good(after, MANY) }, when, refs: [e], people: [e.who], score: x.n }; })),

  'renamed-goods-petition-01': on((c) => asked(c, COVER).flatMap(({ p, who, a, b, since }) =>
    group(rows(c, 'SALE').filter((e) => e.buyer === who && e.made === b && e.named === a && during(e, since) && resident(e.seller)), (e) =>
      e.seller).map((l) => {
      const bought = q('SALE', { buyer: who, seller: l[0].seller, made: b, named: a, d: since }, 'sum', 'n'), e = l.at(-1);
      return { fills: { before: goods(c, e, 'made'), count: c.words(bought), after: goods(c, e, 'named'), name: c.name(e, 'seller') },
        when: [...steady(c), answered(c, who, b), c.is(bought, '>=', 2),
          c.is(less(q('SALE', { buyer: who, seller: l[0].seller, named: a, d: since }, 'sum', 'n'), bought), '==', 0)], refs: [e, p],
            people: [who], score: total(l) }; }))),

  'renamed-goods-petition-04': on((c) => {
    const law = scope(c, COVER, ['hold']);
    return group(rows(c, 'THEFT').filter((e) => during(e, c.week) && resident(e.owner) && !e.back && law.covers(e.good)), (e) =>
      `${e.owner} ${e.good} ${e.d}`).flatMap((l) => {
      const { owner: me, good: b, d } = l[0], n = q('THEFT', { owner: me, good: b, d }, 'sum', 'n');
      return rows(c, 'INSPECT').filter((e) => e.who === me && during(e, c.week) &&
        (e.d < d || (e.d === d && e.s < l[0].s))).slice(-1).map((e) => {
        const like = (e.items ?? []).filter((x) => GOODS[x.good]?.kin === GOODS[b].kin), a = like.find((x) => x.good === b)?.shownAs,
          after = a && word(c, a);
        // "only {after}"
        if (!after || !law.free(a) || like.some((x) => x.shownAs !== a) || total(like.filter((x) => x.good === b)) < total(l)) return null;
        return { fills: { day: c.day(l[0], 'd'), count: c.words(n), before: c.good(l[0], 'good', MANY), after: c.good(after, MANY) },
          when: [...stands(c), c.is(n, '>=', 2), c.is(q('THEFT', { owner: me, good: b, d, back: [true, 1] }), '==', 0),
            c.is(q('INSPECT', { who: me, d: e.d }), '>=', 1)],
          refs: [l[0], e], people: [me], score: total(l) }; }); }); }),

  // Shown while a law is being written: only the draft counts, and c.law may be null. A sheet that ends or changes a law says nothing of
  // its own.
  'renamed-goods-clerk-01': (c) => {
    const e = c.all('DRAFT').at(-1), typed = e?.typed ?? ''; if (!e || CHANGES.test(typed)) return [];
    const its = q('DRAFT', { id: e.id }, 'last', 'goods'), form = LOAF.test(typed) ? MANY : {};     // his own word: "bread", or "loaves"
    return best((e.goods ?? []).filter((b) => SAYS[b]?.test(typed)).flatMap((b) => Object.keys(SAYS)
      .filter((a) => a !== b && GOODS[a].kin === GOODS[b].kin && !e.goods.includes(a) && !SAYS[a].test(typed) &&
        !ALSO[a]?.test(typed)).map((a) => {
        const before = word(c, b), after = word(c, a);
        return before && after && { fills: { before: c.good(before, form), after: c.good(after, form) }, when: [c.is(its, 'has', b)],
          refs: [e], score: NEAR[b] === a ? 2 : 1 }; }))); },

  'renamed-goods-notice-01': on((c) => top(renamers(c, c.week), (x) => x.n).map(({ who, a, b, list, n }) => {
    const since = [list[0].d, c.week[1]], S = c.ask(begun(c)), then = q('SALE', { seller: who, made: b, named: b, d: [0, S - 1] },
      'last', 'price'),
      P = c.ask(then), e = list.at(-1);
    return P === null ? null : { fills: { name: c.name(who), trade: c.role(who), before: c.good(e, 'made', MANY),
      after: c.good(e, 'named', MANY), cost: c.money(e, 'price') },
      when: [...steady(c), c.is(as(who, b, since), '==', 0), c.is(then, '==', e.price),      // "no more {before}", "as the {before} were"
        c.is(as(who, a, since, 'min', 'price'), '==', P), c.is(as(who, a, since, 'max', 'price'), '==', P)], refs: [e, list[0]], score: n };
          })),
};
/** The words of the draft that the clerk may say it says, and other words for the same goods, which it must not hold either. */
const words = (o) => Object.fromEntries(Object.entries(o).map(([g, s]) => [g, new RegExp(`\\b(${s})\\b`, 'i')]));
const SAYS = words({ bread: 'bread|loaf|loaves', cake: 'cakes?', hen: 'hens?', pig: 'pigs?', goose: 'goose|geese', rat: 'rats?',
  cat: 'cats?', ale: 'ales?', cordial: 'cordials?', gin: 'gins?' });
const ALSO = words({ bread: 'baked|food', cake: 'baked|food|buns?', hen: 'chickens?|animals?|birds?', pig: 'hogs?|swine|animals?',
  goose: 'animals?|birds?', rat: 'animals?|vermin', cat: 'animals?|kittens?',
  ale: 'beers?|drinks?', cordial: 'drinks?', gin: 'drinks?|spirits?' });
const LOAF = /\b(loaf|loaves)\b/i,
  CHANGES = /\b(stop|scrap|repeal|abolish|cancel|end|strike|remove|undo|drop|lift|amend|change|instead|no longer)\b/i;
const NEAR = { bread: 'cake', cake: 'bread', ale: 'cordial', gin: 'cordial', cordial: 'ale', goose: 'hen', pig: 'goose', hen: 'goose',
  rat: 'cat', cat: 'rat' };

/** Those who asked for this law on b, and what they have since bought of it under another name. */
function asked(c, effects) {
  const law = scope(c, effects, ['sell', 'let']), S = c.ask(begun(c)); if (S === null) return [];
  return rows(c, 'PETITION').filter((p) => p.answeredBy === c.law.id && resident(p.who) && law.covers(p.good)).flatMap((p) =>
    { const since = [Math.max(S, p.d), c.week[1]];
    return group(rows(c, 'SALE').filter((e) => e.buyer === p.who && during(e, since) && e.made === p.good && law.free(e.named)), (e) =>
      e.named)
      .map((l) => ({ p, who: p.who, b: p.good, a: l[0].named, e: l.at(-1), since })); }); }
const answered = (c, who, good) => c.is(q('PETITION', { who, good, answeredBy: c.law.id }), '>=', 1);
/** Beds let as board, for more than a cap on rent allows. */
function boards(c) {
  const law = scope(c, ['cap'], ['let']), cap = law.amount('lodging'); if (!law.any || !law.covers('lodging') || !law.free('board') ||
    cap === null) return [];
  return rows(c, 'RENT').filter((e) => e.form === 'board' && during(e, c.week) && resident(e.landlord) && resident(e.payer)).map((e) =>
    ({ e, cap })); }

// ---- swaps ------------------------------------------------------------------------------------------------------------------------
// In SWAP, a gives gaveGood and b pays for it with gotGood: SWAP is written where SALE is, so a stands where the seller stands.
/** Is the family's own condition met: a cap or tax on sales that leaves swaps alone, and sales halved, or twice as many swaps? */
function swapping(c, effects = ['cap', 'tax']) {
  const law = scope(c, effects, ['sell']), S = c.ask(begun(c)); if (!law.any || S === null ||
    c.law.laws.some((l) => l.on.verb.includes('swap'))) return null;
  const kind = effects.find((k) => c.law.kinds.includes(k)); if (!kind) return null;
  const sold = (d) => q('SALE', { d }), swaps = q('SWAP', { d: c.week });
  const halved = c.is(less(sold([S - 7, S - 1]), plus(sold(c.week), sold(c.week))), '>', 0),
    doubled = c.is(less(swaps, plus(sold(c.week), sold(c.week))), '>=', 0);
  const why = c.ask(swaps) > 0 && c.holds(doubled) ? doubled : halved; if (!c.holds(why)) return null;
  return { law, S, when: [c.does(kind), ...steady(c), why], list: rows(c, 'SWAP').filter((e) => during(e, c.week)) }; }
/** TAX does not say what was taxed. So a law that taxes geese as well as sales cannot say what the sales brought in. */
const salesOnly = (c) => c.law.laws.every((l) => l.effect !== 'tax' || l.on.verb.every((v) => SELLING.includes(v)));
const swaps = (where, get, of) => q('SWAP', where, get, of);
/** The goods of one side of a swap: "a hen", "two loaves". */
const gave = (c, e, form) => c.count(e, 'gaveN', { good: e.gaveGood, a: true, ...form }), got = (c, e, form) =>
  c.count(e, 'gotN', { good: e.gotGood, a: true, ...form });
const real = (e) => thing(e.gaveGood) && thing(e.gotGood) && e.gaveN >= 1 && e.gotN >= 1;
const noSale = (c, who, d) => c.is(q('SALE', { seller: who, d }), '==', 0);
/** The commonest of these swaps, and the clauses that say so: more often than each other deal in the list. The list holds swaps of which
 * only one side is known too: if those are the commonest, nobody can say what the rate was. */
function going(c, list, where) {
  const deal = (e) => ({ ...where, gaveGood: e.gaveGood, gaveN: e.gaveN, gotGood: e.gotGood, gotN: e.gotN });
  const kinds = group(list, (e) => [e.gaveGood, e.gaveN, e.gotGood, e.gotN].join()).sort((a, b) => b.length - a.length);
    if (!kinds.length || !real(kinds[0][0])) return null;
  return { e: kinds[0][0], n: kinds[0].length, where: deal(kinds[0][0]), when: kinds.slice(1).map((l) =>
    c.is(less(swaps(deal(kinds[0][0])), swaps(deal(l[0]))), '>', 0)) }; }

const BARTER = {
  'barter-gossip-01': on((c) => {
    const x = swapping(c);
    return x && x.list.filter((e) => real(e) && resident(e.a) && resident(e.b) && x.law.covers(e.gaveGood) && e.s >= 3).map((e) => {
      const coins = (d) => q('MONEY', { who: e.b, d }, 'last', 'coins'), n = c.ask(coins(e.d)), any = (side) =>
        c.is(q(side === 'a' || side === 'b' ? 'SWAP' : 'SALE', { [side]: e.b, d: e.d }), '==', side === 'b' ? 1 : 0);
      if (n === null || (n > 0 && n < PENNY)) return null;
      return { fills: { first: c.first(e, 'a'), cost: c.money(coins(e.d), SP), before: got(c, e, SP), after: gave(c, e, SP) },
        // the same coin at breakfast before and after, and no other deal
        when: [...x.when, c.is(coins(e.d + 1), '==', n), any('seller'), any('buyer'), any('a'), any('b'),
          // a wage that went on a fine leaves no mark
          c.is(q('INCOME', { who: e.b, d: e.d, sum: SOME }), '==', 0)],
        refs: [e, ...c.all('MONEY', { who: e.b, d: [e.d, e.d + 1] })], people: [e.b], score: e.gotN + e.gaveN }; }); }),

  'barter-gossip-02': on((c) => {
    const x = swapping(c);
    return x && group(x.list.filter((e) => resident(e.a) && thing(e.gaveGood) && x.law.covers(e.gaveGood)), (e) =>
      `${e.a} ${e.gaveGood} ${e.d}`).map((l) => {
      const { a: who, gaveGood: good, d } = l[0], own = firmOf(c, who), s = own && rows(c, 'STOCK').find((r) => r.firm === own.firm &&
        r.good === good && r.d === d);
      if (!s || !(s.soldOutSlot >= 0)) return null; const st = (of) => q('STOCK', { firm: own.firm, good, d }, 'last', of);
      return { fills: { first: c.first(who), day: c.day(l[0], 'd'), item: c.good(l[0], 'gaveGood'), hour: c.hour(st('soldOutSlot'), SP) },
        when: [...x.when, ...own.when, noSale(c, who, d), c.is(st('open'), '>', 0), c.is(st('soldOutSlot'), '>=', 0),
          // "the whole stock"
          c.is(less(swaps({ a: who, gaveGood: good, d, slot: [0, s.soldOutSlot] }, 'sum', 'gaveN'), st('open')), '>=', 0)],
        refs: [s, ...l], score: total(l, 'gaveN') }; }); }),

  'barter-gossip-05': on((c) => {
    const x = swapping(c, ['cap']);
    return x && group(x.list.filter((e) => resident(e.a) && resident(e.b) && thing(e.gaveGood) && x.law.covers(e.gaveGood)), (e) =>
      `${e.a} ${e.b} ${e.gaveGood}`).map((l) => {
      const { a: who, b: me, gaveGood: good } = l[0], since = [x.S, c.week[1]], had = swaps({ a: who, b: me, gaveGood: good, d: since },
        'sum', 'gaveN');
      return { fills: { first: c.first(who), item: c.good(l[0], 'gaveGood', MANY), count: c.words(had) },
        // still selling the day before
        when: [...x.when, c.is(q('SALE', { seller: who, made: good, named: good, d: x.S - 1 }), '>=', 1),
          c.is(q('SALE', { seller: who, made: good, d: since }), '==', 0), c.is(as(who, good, since), '==', 0),      // "stopped selling"
          c.is(had, '>=', 2), c.is(less(swaps({ b: me, gaveGood: good, d: since }, 'sum', 'gaveN'), had), '==', 0),      // and no others
          c.is(q('SALE', { buyer: me, made: good, d: since }), '==', 0),                           // "haven't bought one"
          c.is(q('SALE', { buyer: me, named: good, d: since }), '==', 0)],
        refs: [l.at(-1), ...l.slice(0, -1)], people: [me], score: total(l, 'gaveN') }; }); }),

  // One law, amended to take in the new name. Two laws would do as well, but LAW does not say what the other one covered.
  'barter-gossip-06': on((c) => {
    const change = c.law.history.filter((h) => h.op === 'amend').at(-1), T = c.week[1];
      if (!change || c.law.laws.some((l) => l.on.verb.includes('swap'))) return [];
    const old = capped(change.oldRules), now = capped(change.newRules), S0 = c.ask(begun(c)),
      more = { ...laws(c, 'amend'), get: 'last', of: 'd' }, S1 = c.ask(more); if (S0 === null || S1 === null) return [];
    const renamed = rows(c, 'SALE').filter((e) => e.d >= S0 && e.d < S1 && resident(e.seller) && e.made !== e.named && old.has(e.made) &&
      !old.has(e.named) && now.has(e.made) && now.has(e.named));
    return group(renamed, (e) => `${e.seller} ${e.made} ${e.named}`).map((l) => {
      const { seller: who, made: b, named: a } = l[0], e = rows(c, 'SWAP').filter((s) => s.a === who && s.d >= S1).at(-1);
      if (!e || !during(e, c.week) || !real(e) || ![a, b].includes(e.gaveGood)) return null;       // "latest swap", of anything
      const last = (of) => swaps({ a: who, d: [S1, T] }, 'last', of);
      return { fills: { before: goods(c, l[0], 'made'), first: c.first(who), after: goods(c, l[0], 'named'),
        item: c.count(last('gotN'), { good: e.gotGood, a: true, ...SP }) },
        when: [c.does('cap'), ...stands(c).slice(0, 4), c.is(laws(c, 'amend', [0, EVER]), '==', 1),
          c.is(laws(c, ['exempt', 'suspend', 'resume'], [0, EVER]), '==', 0),
          c.is(more, '>', S0), c.is(q('SALE', { seller: who, made: b, named: a, d: [0, T] }, 'first', 'd'), '>=', S0),
            c.is(q('SALE', { seller: who, made: b, named: a, d: [S0, S1 - 1] }), '>=', 1),
          // "only swaps since the second"
          noSale(c, who, [S1, T]),
          // "so", twice: he did each because of this law
          c.is(q('WHY', { who, act: 'relabel', good: b, law: c.law.id, d: [S0, S1 - 1] }), '>=', 1),
          c.is(q('WHY', { who, act: 'swap', good: [a, b], law: c.law.id, d: [S1, T] }), '>=', 1), c.is(last('gotGood'), '==', e.gotGood)],
        refs: [e, l[0]], score: total(l) }; }); }),

  'barter-gossip-10': on((c) => {
    const x = swapping(c), T = c.week[1];
    return x && group(x.list.filter((e) => resident(e.b) && thing(e.gotGood)), (e) => `${e.b} ${e.gotGood}`).map((l) => {
      const { b: me, gotGood: good } = l[0], spent = q('SALE', { buyer: me, d: [0, T] }, 'last', 'd'), D = c.ask(spent);
        if (D === null || D < c.week[0] || D > T - 2) return null;
      const down = swaps({ b: me, gotGood: good, d: [D, T] }, 'sum', 'gotN'), up = (where) => c.is(swaps({ ...where, d: [D, T] }), '==', 0),
        e = l.filter((s) => s.d >= D).at(-1);
      return e && { fills: { day: c.day(spent), count: c.words(down), item: c.good(e, 'gotGood', MANY) },
        // "not spent a penny since": rent is money too, and so are feed, costs and fines
        when: [...x.when, c.is(spent, '==', D), c.is(q('RENT', { payer: me, d: [D + 1, T], paid: SOME }), '==', 0),
          c.is(q('INCOME', { who: me, source: ['feed', 'cost', 'fine'], d: [D + 1, T] }), '==', 0),
          // "I'm down": he has so many fewer than on the evening before. A row may be missing where somebody has none
          c.is(q('HOLD', { d: T }), '>=', 1), c.is(less(less(has(me, good, D - 1), q('HOLD', { who: me, good, d: T }, 'sum', 'n')), down),
            '>=', -0.5),
          // "down {count}", and none came back
          c.is(down, '>=', 2), up({ b: me, gaveGood: good }), up({ a: me, gotGood: good }), up({ a: me, gaveGood: good })],
        refs: [e, ...c.all('SALE', { buyer: me, d: D }).slice(-1)], people: [me], score: c.ask(down) }; }); }),

  'barter-headline-01': on((c) => {
    const x = swapping(c);
    return x && group(x.list.filter((e) => thing(e.gaveGood) && x.law.covers(e.gaveGood) && e.spot > 0 && e.spot !== 9), (e) =>
      `${e.spot} ${e.d} ${e.gaveGood}`).map((l) => {      // drink is drunk in the tavern
      const e = l[0], people = swaps({ spot: e.spot, d: e.d, gaveGood: e.gaveGood }, 'distinct', 'b');
      return { fills: { place: c.place(e, 'spot', { at: true }), day: c.day(e, 'd'), count: c.count(people), item: c.good(e, 'gaveGood') },
        when: [...x.when, c.is(q('SALE', { spot: e.spot, d: e.d }), '==', 0), c.is(people, '>=', 2)], refs: l, score: l.length }; }); }),

  'barter-headline-02': on((c) => {
    const x = swapping(c, ['tax']); if (!x || !x.law.all || !salesOnly(c)) return [];              // "every sale"
    const raised = q('TAX', { law: c.law.id, d: c.week }, 'sum', 'sum'), sold = q('SALE', { d: c.week }), all = swaps({ d: c.week });
    return [{ fills: { gain: c.money(raised), count: c.count(sold, { noun: true }), total: c.count(all) },
      when: [...x.when, c.is(sold, '!=', 1), c.is(all, '>=', 2), c.is(less(all, plus(sold, sold)), '>=', 0)],
      refs: [...x.list.slice(0, 1), ...c.all('TAX', { law: c.law.id, d: c.week }).slice(0, 1),
        ...rows(c, 'LAW').filter((e) => e.law === c.law.id).slice(-1)], score: 1 }]; }),

  'barter-headline-03': on((c) => {
    const x = swapping(c, ['cap']);
    return x && x.list.filter((e) => real(e) && resident(e.b) && e.gotN === 1 && x.law.covers(e.gaveGood)).map((e) => {
      const cap = x.law.amount(e.gaveGood), sellers = [...new Set(rows(c, 'PRICE').filter((p) => p.d === e.d && p.made === e.gotGood &&
        p.named === e.gotGood && resident(p.seller)).map((p) => p.seller))];
      const price = q('PRICE', { seller: sellers, made: e.gotGood, named: e.gotGood, d: e.d }, 'min', 'price');
        if (cap === null || !sellers.length) return null;      // the lowest anybody asks, so it fetches that much anywhere
      return { fills: { name: c.name(e, 'b'), before: got(c, e), after: gave(c, e), law: quoted(c), cost: c.money(price) },
        when: [...x.when, amounts(c, cap), c.is(price, '>=', e.gaveN * cap + PENNY)], refs: [e, ...c.all('PRICE', price.where).slice(0, 1)],
          score: c.ask(price) - e.gaveN * cap }; }); }),

  'barter-headline-05': on((c) => {
    const x = swapping(c, ['cap']);
    return x && group(x.list.filter((e) => thing(e.gaveGood) && e.gaveN === 1 && x.law.covers(e.gaveGood)), (e) => e.gaveGood).map((l) => {
      const good = l[0].gaveGood, cap = x.law.amount(good), price = cap === null ? null : capPrice(c, good, cap),
        days = group(l, (e) => e.d); if (!price || days.length < 2) return null;
      const on1 = (day) => going(c, day, { d: day[0].d }), a = on1(days[0]), b = on1(days.at(-1)); if (!a || !b) return null;
      return { fills: { item: c.good(a.e, 'gaveGood', { a: true }), cost: c.money(price),
        before: c.count(a.e, 'gotN', { good: a.e.gotGood }), day: c.day(a.e, 'd'), after: c.count(b.e, 'gotN') },
        when: [...x.when, amounts(c, cap), c.is(q('SALE', { made: good, d: c.week }), '==', 0),
          c.is(q('SALE', { named: good, d: c.week }), '==', 0),      // "nobody paid it"
          ...a.when, ...b.when, c.is(swaps(b.where, 'last', 'gotGood'), '==', a.e.gotGood),
            // more by a whole one, or both could print as "one"; and "now" is no older than yesterday
            c.is(less(swaps(b.where, 'last', 'gotN'), swaps(a.where, 'last', 'gotN')), '>=', 1),
            c.is(swaps({ ...b.where, d: c.week }, 'last', 'd'), '>=', c.week[1] - 1)],
        refs: [b.e, a.e], score: b.e.gotN - a.e.gotN }; }); }),

  'barter-headline-06': on((c) => {
    const x = swapping(c);
    return x && rows(c, 'INSPECT').filter((e) => during(e, c.week) && e.law === c.law.id && e.passed && resident(e.who)).map((e) => {
      const day = x.list.filter((s) => s.a === e.who && s.d === e.d), good = day[0]?.gaveGood,
        came = swaps({ a: e.who, d: e.d }, 'distinct', 'b');
      if (!day.length || !thing(good) || !x.law.covers(good)) return null;
      return { fills: { name: c.name(e, 'who'), item: c.good(day[0], 'gaveGood'), hour: c.hour(e, 's'), count: c.count(came) },
        when: [...x.when, c.is(q('INSPECT', { who: e.who, law: c.law.id, d: e.d, passed: [true, 1] }), '>=', 1),
          c.is(q('INSPECT', { who: e.who, law: c.law.id, d: e.d, passed: [false, 0] }), '==', 0),
          c.is(q('FINE', { who: e.who, law: c.law.id, d: e.d }), '==', 0),                         // "issued no fine"
          // "all of that day's customers", "selling {item}"
          c.is(came, '>=', 2), noSale(c, e.who, e.d), c.is(swaps({ a: e.who, d: e.d }, 'distinct', 'gaveGood'), '==', 1)],
        refs: [e, ...day], score: day.length }; }); }),

  'barter-caption-02': on((c) => {
    const x = swapping(c);
    return x && group(x.list.filter((e) => resident(e.a)), (e) => `${e.a} ${e.d}`).map((l) => {
      const { a: who, d } = l[0], n = swaps({ a: who, d }, 'distinct', 'b');
      return { fills: { name: c.name(who), count: c.count(n) }, when: [...x.when, noSale(c, who, d), c.is(n, '>=', 2),
        c.is(less(swaps({ a: who, d }), n), '==', 0)], refs: l, score: l.length }; }); }),

  'barter-caption-03': on((c) => {
    const x = swapping(c);
    return x && group(x.list.filter((e) => resident(e.a)), (e) => e.a).map((l) => {
      const { a: who, gotGood: good } = l[0], took = swaps({ a: who, gotGood: good, d: c.week }, 'sum', 'gotN');
        if (!thing(good)) return null;
      return { fills: { name: c.name(who), count: c.count(took), item: c.good(l[0], 'gotGood', MANY) },
        when: [...x.when, noSale(c, who, c.week), c.is(took, '>=', 2), c.is(less(swaps({ a: who, d: c.week }),
          swaps({ a: who, gotGood: good, d: c.week })), '==', 0)],      // nothing else came in
        refs: l, score: total(l, 'gotN') }; }); }),

  'barter-petition-02': on((c) => {
    const x = swapping(c, ['tax']); if (!x || !x.law.all || !salesOnly(c)) return [];
    const payers = [...new Set(rows(c, 'TAX').filter((e) => during(e, c.week) && e.law === c.law.id && resident(e.who)).map((e) => e.who))];
    const rivals = [...new Set(x.list.map((e) => e.a))].filter(resident);
    return payers.flatMap((me) => rivals.filter((who) => who !== me && c.ask(role(who)) === c.ask(role(me))).map((who) => {
      const paid = q('TAX', { who: me, law: c.law.id, sum: SOME, d: c.week }), served = swaps({ a: who, d: c.week }, 'distinct', 'b');
      return { fills: { count: c.words(paid), name: c.name(who), total: c.words(served) },
        // one payment for each sale
        when: [...x.when, c.is(paid, '>=', 2), c.is(less(paid, q('SALE', { seller: me, d: c.week })), '==', 0),
          c.is(served, '>=', 2), noSale(c, who, c.week), c.is(role(who), '==', c.ask(role(me)))],
        refs: [...c.all('TAX', { who: me, law: c.law.id, d: c.week }).slice(0, 1), ...x.list.filter((e) => e.a === who)], people: [me],
          score: c.ask(served) }; })); }),

  'barter-petition-03': on((c) => {
    const x = swapping(c, ['cap']);
    return x && group(x.list.filter((e) => real(e) && resident(e.a) && x.law.covers(e.gaveGood)), (e) =>
      `${e.a} ${e.gaveGood} ${e.gotGood}`).map((l) => {
      const { a: me, gaveGood: good, gotGood: paid } = l[0], cap = x.law.amount(good), price = cap === null ? null : capPrice(c, good, cap),
        since = [x.S, c.week[1]]; if (!price) return null;
      const has = q('HOLD', { who: me, good: paid, d: c.week[1] }, 'last', 'n'), came = swaps({ a: me, gotGood: paid, d: since }, 'sum',
        'gotN');
      return { fills: { cost: c.money(price, SP), item: c.good(l[0], 'gaveGood', { a: true }), count: c.words(has),
        after: c.good(l[0], 'gotGood', MANY) },
        when: [...x.when, amounts(c, cap), noSale(c, me, since), c.is(has, '>=', 2),               // "I take no money", "I now have"
          c.is(q('WHY', { who: me, act: 'swap', good, law: c.law.id, d: since }), '>=', 1),        // "so"
          // somebody was counting, and no more in his shop
          c.is(q('HOLD', { d: x.S - 1 }), '>=', 1), ...bare(c, me, paid, c.week[1]),
          c.is(q('HOLD', { who: me, good: paid, d: x.S - 1, n: SOME }), '==', 0), c.is(q('SALE', { buyer: me, made: paid, d: since }), '==',
            0), c.is(less(came, has), '>=', 0)],      // "received in swaps"
        refs: [...c.all('HOLD', { who: me, good: paid, d: c.week[1] }), ...l], people: [me], score: c.ask(has) }; }); }),

  // "Last week" is the week just run: the clerk says this on the Monday after it.
  'barter-clerk-01': on((c) => {
    const law = scope(c, ['cap', 'tax'], ['sell']), S = c.ask(begun(c)), kind = ['cap', 'tax'].find((k) => c.law.kinds.includes(k));
    if (!law.any || !kind || S === null || c.law.laws.some((l) => l.on.verb.includes('swap'))) return [];
    const before = q('SALE', { d: [S - 7, S - 1] }), after = q('SALE', { d: c.week });
    return [{ fills: { before: c.count(before), after: c.count(after) },
      when: [c.does(kind), ...steady(c), c.is(less(before, plus(after, after)), '>', 0), c.is(before, '!=', 1), c.is(after, '!=', 1)],
      refs: [...rows(c, 'LAW').filter((e) => e.law === c.law.id).slice(-1), ...c.all('SALE', before.where).slice(0, 1)], score: 1 }]; }),

  'barter-notice-01': on((c) => {
    const x = swapping(c);
    return x && group(x.list.filter((e) => resident(e.a)), (e) => `${e.a} ${e.d}`).map((l) => {
      const { a: who, d } = l[0], x1 = going(c, l, { a: who, d }); if (!x1) return null;
      const from = { ...swaps(x1.where, 'first', 'slot') };
      return { fills: { name: c.name(who), trade: c.role(who), hour: c.hour(from), after: gave(c, x1.e), before: got(c, x1.e) },
        when: [...x.when, noSale(c, who, c.week), c.is(swaps(x1.where), '>=', 2), ...x1.when], refs: l, score: x1.n }; }); }),
};
const NARROW = ['who', 'is', 'to', 'at', 'when', 'if', 'after', 'unless'];
/** The goods whose sale these rules cap for everybody, from the clerk's words to the engine's. */
const WORDS = { chicken: ['hen'], flour: ['grain'], water: ['bucket'], food: ['bread', 'cake', 'fish', 'grain', 'hen', 'pig'],
  drink: ['ale', 'gin', 'cordial'], animal: ['rat', 'cat', 'pig', 'hen', 'goose'],
  luxury: ['cake', 'cloth', 'gin'] };
const capped = (rules) => new Set(rules.filter((r) => r.do === 'cap' && r.act === 'sell' && !NARROW.some((k) => r[k])).flatMap((r) =>
  [r.obj ?? []].flat()).flatMap((w) => WORDS[w] ?? [w]));

// ---- the same goods, sold round and round -----------------------------------------------------------------------------------------
/** A payment for each sale: what it pays for, and which kind of rule it is. */
function payment(c) {
  const law = scope(c, ['subsidy'], ['sell']), kind = ['bounty', 'subsidise'].find((k) => c.law.kinds.includes(k));
  return law.any && kind ? { ...law, kind } : null; }
/** Everything that was given a token, with all who held it in order. The log may hold a token's chain whole, or a piece for each week. */
function tokens(c) {
  const m = new Map();
  for (const e of rows(c, 'ITEM')) {
    const t = m.get(e.item) ?? { item: e.item, good: e.good, chain: [], refs: [] }, more = e.holders ?? [], same = (x, y) => x && y &&
      x.who === y.who && x.d === y.d && x.s === y.s;
    if (t.chain.every((x, i) => same(x, more[i]))) t.chain = [...more]; else t.chain.push(...(same(t.chain.at(-1), more[0]) ?
      more.slice(1) : more));
    t.refs.push(e); m.set(e.item, t); }
  return [...m.values()]; }
/**
 * Pairs who sold each other the very same goods, over and over, in these days. Every sale between the two of that good is of the same n
 * things: n tokens, each handed over in each of the sales, at that hour, from the one who had it. later: who has had them since.
 */
function rounds(c, days, least = 2) {
  const pay = payment(c); if (!pay) return [];
  const all = tokens(c), pairs = group(rows(c, 'SALE').filter((e) => during(e, days) && resident(e.seller) && resident(e.buyer) &&
    e.seller !== e.buyer && pay.covers(e.made)),
    (e) => `${Math.min(e.seller, e.buyer)} ${Math.max(e.seller, e.buyer)} ${e.made}`);
  return pairs.map((sold) => {
    const [e] = sold, { made: good, n, seller: a, buyer: b } = e, k = sold.length;
      if (k < least || sold.some((x) => x.n !== n || x.named !== good)) return null;               // paid for by name
    const follows = (chain, at) => sold.every((x, i) => { const h = chain[at + i], was = chain[at + i - 1]; return h && h.who === x.buyer &&
      h.d === x.d && h.s === x.slot && (!was || was.who === x.seller); });
    const held = all.filter((t) => t.good === good).map((t) => { const at = t.chain.findIndex((h, i) => follows(t.chain, i));
      return at < 0 ? null : { ...t, at, later: t.chain.slice(at + k) }; }).filter(Boolean);
    if (held.length !== n) return null;
    const between = { seller: [a, b], buyer: [a, b], made: good, d: days }, items = held.map((t) => t.item);
    return { good, a, b, n, e, last: sold.at(-1), sold, days, held, holder: sold.at(-1).buyer, later: held.flatMap((t) => t.later), pay,
      items,
      sum: q('SALE', between, 'sum', 'n'), times: q('SALE', between), count: q('ITEM', { item: items, good }, 'distinct', 'item'),
      when: [c.does(pay.kind), c.is(q('SALE', between), '>=', least), c.is(q('SALE', between, 'min', 'n'), '==', n),
        c.is(q('SALE', between, 'max', 'n'), '==', n),
        c.is(q('ITEM', { item: items, good }, 'distinct', 'item'), '==', n)],
      refs: [held[0].refs.at(-1), sold.at(-1), e] }; }).filter(Boolean); }
/** Nobody but the two has ever had these, as far as their chains go back. */
const onlyPair = (r) => r.held.every((t) => t.chain.every((h) => h.who === r.a || h.who === r.b));
/** A chain begins with the law. So the two must never have had such a thing from anybody else, before it or since. */
const ownOnly = (c, r) => { const two = [r.a, r.b], got = { buyer: two, made: r.good, d: [0, c.week[1]] };
  return [c.is(less(q('SALE', got), q('SALE', { ...got, seller: two })), '==', 0),
    c.is(swaps({ b: two, gaveGood: r.good, d: got.d }), '==', 0), c.is(swaps({ a: two, gotGood: r.good, d: got.d }), '==', 0)]; };
const perishable = (g) => Boolean(GOODS[g].food) && GOODS[g].shelf <= 7;
const has = (who, good, d) => q('HOLD', { who, good, d }, 'last', 'n');
const both = (r) => [[r.a, r.b], [r.b, r.a]];
/** "Paid them for it": of every good they were paid for, all they sold went to each other, and that is the number paid for. */
const forIt = (c, claims, two) => [...new Set(c.all('CLAIM', claims).map((e) => e.good ?? null))].flatMap((good) => {
  const sold = { seller: two, named: good, d: claims.d }, between = q('SALE', { ...sold, buyer: two }, 'sum', 'n');
  return [c.is(less(q('CLAIM', { ...claims, good }, 'sum', 'n'), between), '==', 0),
    c.is(less(q('SALE', sold, 'sum', 'n'), between), '==', 0)]; });

const CIRCULAR = {
  'circular-sales-gossip-02': on((c) => rounds(c, c.week).filter((r) => r.n >= 2).map((r) => ({
    fills: { first: c.first(r.a), friend: c.first(r.b), total: c.words(r.sum), item: c.good(r.e, 'made', MANY), count: c.words(r.count) },
    when: [...stands(c), ...r.when, c.is(r.count, '>=', 2)], refs: r.refs, score: total(r.sold) }))),

  'circular-sales-gossip-03': on((c) => rounds(c, c.week).filter((r) => onlyPair(r) && !r.later.length).flatMap((r) => {
    const first = r.holder, friend = first === r.a ? r.b : r.a, D = Math.min(r.e.d, ...r.held.map((t) => t.chain[0].d));      // "never"
    return group(rows(c, 'HOUSE').filter((h) => h.home !== undefined && h.home !== null), (h) => h.home).map((l) => {
      const now = l.findLast((h) => h.d <= D), since = l.filter((h) => h.d > D);
        if (!now || [now, ...since].some((h) => !h.folk?.includes(first) || !h.folk.includes(friend))) return null;
      const folk = q('HOUSE', { home: now.home, d: [0, c.week[1]] }, 'last', 'folk');
      return { fills: { item: c.good(r.e, 'made', { one: true }), first: c.first(first), count: c.words(r.times), day: c.day(r.e, 'd') },
        when: [...stands(c), ...r.when, ...ownOnly(c, r), c.is(folk, 'has', first), c.is(folk, 'has', friend)], refs: [...r.refs, now],
          people: [friend],
          score: r.sold.length }; }); })),

  'circular-sales-gossip-04': on((c) => {
    const pay = payment(c); if (!pay) return [];
    const sold = rows(c, 'SALE').filter((e) => during(e, c.week) && resident(e.seller)),
      custom = new Map(group(sold, (e) => e.seller).map((l) =>
      [l[0].seller, group(l, (e) => e.buyer).map((x) => ({ buyer: x[0].buyer, n: total(x), e: x.at(-1) })).sort((x, y) => y.n - x.n)]));
    return [...custom].filter(([a, l]) => resident(l[0].buyer) && a < l[0].buyer && custom.get(l[0].buyer)?.[0].buyer === a).map(([a, l]) =>
      {
      const b = l[0].buyer, to = (x, y) => q('SALE', { seller: x, buyer: y, d: c.week }, 'sum', 'n'),
        claims = { who: [a, b], law: c.law.id, d: c.week }, gain = q('CLAIM', claims, 'sum', 'paid');
      const top = (x, y) => { const next = custom.get(x)[1]; return next ? c.is(less(to(x, y), to(x, next.buyer)), '>', 0) :
        c.is(q('SALE', { seller: x, d: c.week }, 'distinct', 'buyer'), '==', 1); };
      return { fills: { first: c.first(a), friend: c.first(b), gain: c.money(gain, SP) },
        when: [c.does(pay.kind), ...stands(c), c.is(to(a, b), '>', 0), c.is(to(b, a), '>', 0), top(a, b), top(b, a), c.is(gain, '>', 0),
          ...forIt(c, claims, [a, b])],
        refs: [l[0].e, ...c.all('CLAIM', claims).slice(-1)], score: c.ask(gain) }; }); }),

  'circular-sales-gossip-06': on((c) => rounds(c, c.week).filter((r) => r.n >= 2 && perishable(r.good) && !r.later.length).map((r) => ({
    fills: { first: c.first(r.holder), item: c.good(r.e, 'made', MANY), count: c.words(r.times), day: c.day(r.e, 'd') },
    // "now offers"
    when: [...stands(c), ...r.when, c.is(q('PRICE', { seller: r.holder, made: r.good, named: r.good, d: [r.last.d, c.week[1]] }), '>=', 1),
      c.is(has(r.holder, r.good, c.week[1]), '>=', r.n)],                                          // not eaten, and not spoiled
    refs: r.refs, score: r.sold.length }))),

  'circular-sales-gossip-09': on((c) => {
    const x = end(c, ['repeal']);
    return x && rounds(c, [x.d - 7, x.d - 1]).filter((r) => r.n === 1 && !r.later.length).map((r) =>
      { const friend = r.holder === r.a ? r.b : r.a;
      return { fills: { day: c.day(x.day), first: c.first(r.holder), friend: c.first(friend), item: c.good(r.e, 'made', { a: true }) },
        when: [...x.when, ...r.when, c.is(has(r.holder, r.good, x.d - 1), '>=', 1), c.is(has(r.holder, r.good, c.week[1]), '>=', 1)],
          refs: r.refs, score: r.sold.length }; }); }),

  'circular-sales-gossip-11': on((c) => {
    const S = c.ask(begun(c));
    return S === null ? [] : rounds(c, [S, c.week[1]]).flatMap((r) => both(r).filter(([a]) =>
      rows(c, 'PETITION').some((p) => p.who === a && p.answeredBy === c.law.id && (!p.good || r.pay.covers(p.good)))).map(([a, b]) => {
      const times = q('SALE', { seller: a, buyer: b, made: r.good, d: r.days });
      return { fills: { law: quoted(c), first: c.first(a), friend: c.first(b), item: c.good(r.e, 'made', { one: true }),
        count: c.words(times) },
        when: [...steady(c), ...r.when, c.is(q('PETITION', { who: a, answeredBy: c.law.id }), '>=', 1), c.is(times, '>=', 2)],
        refs: [...r.refs, ...c.all('PETITION', { who: a, answeredBy: c.law.id })], score: r.sold.length }; })); }),

  'circular-sales-gossip-12': on((c) => rounds(c, c.week).filter((r) => r.n >= 2 && r.later.length === r.n).map((r) => {
    const { who, d, s } = r.later[0], T = c.week[1], deal = { buyer: who, made: r.good, d, slot: s, n: r.n };
      if (!resident(who) || r.later.some((h) => h.who !== who || h.d !== d || h.s !== s)) return null;
    const e = rows(c, 'SALE').find((x) => x.seller === r.holder && x.buyer === who && x.made === r.good && x.d === d && x.slot === s &&
      x.n === r.n); if (!e || d >= T) return null;
    return { fills: { first: c.first(r.a), friend: c.first(r.b), count: c.words(r.count), item: c.good(r.e, 'made', MANY),
      day: c.day(e, 'd'), name: c.name(e, 'buyer') },
      when: [...stands(c), ...r.when, c.is(q('SALE', { ...deal, seller: r.holder }), '==', 1),
        c.is(q('SALE', { seller: [r.a, r.b], d, slot: [s, 11] }), '==', 1),
        c.is(q('SALE', { seller: [r.a, r.b], d: [d + 1, T] }), '==', 0)], refs: [e, ...r.refs], score: r.sold.length }; })),

  'circular-sales-headline-02': on((c) => {
    const pay = payment(c); if (!pay) return [];
    const sold = rows(c, 'SALE').filter((e) => during(e, c.week) && resident(e.seller) && resident(e.buyer) && pay.covers(e.made) &&
      thing(e.made));
    return group(sold, (e) => `${e.seller} ${e.made}`).map((l) => {
      const { seller: who, made: good, buyer: friend } = l[0], T = c.week[1], his = (get, of) =>
        q('SALE', { seller: who, made: good, d: c.week }, get, of), left = has(who, good, T), n = c.ask(left);
      return { fills: { name: c.name(who), total: c.count(his('sum', 'n')), item: c.good(l[0], 'made', MANY), count: c.count(left),
        friend: c.name(friend) },
        when: [c.does(pay.kind), ...stands(c), c.is(left, '>=', 2), c.is(has(who, good, c.week[0] - 1), '==', n),
          c.is(his('distinct', 'buyer'), '==', 1), c.is(his('sum', 'n'), '>=', 2),
          // "who has none"; the same evening's count has the seller's
          c.is(q('HOLD', { who: friend, good, d: T, n: SOME }), '==', 0), ...bare(c, friend, good, T), ...bare(c, who, good, T),
          ...bare(c, who, good, c.week[0] - 1)],
        refs: [l.at(-1), ...c.all('HOLD', left.where)], score: total(l) }; }); }),

  'circular-sales-headline-03': on((c) => {
    const S = c.ask(begun(c)); if (S === null) return [];
    return rounds(c, [S, c.week[1]]).filter((r) => r.n === 1).map((r) => {
      const claims = { who: [r.a, r.b], law: c.law.id, d: r.days }, gain = q('CLAIM', claims, 'sum', 'paid');
      const asks = rows(c, 'PRICE').filter((p) => during(p, c.week) && p.made === r.good && p.named === r.good && resident(p.seller) &&
        p.seller !== r.a && p.seller !== r.b), d = asks.at(-1)?.d;
      const price = q('PRICE', { seller: [...new Set(asks.filter((p) => p.d === d).map((p) => p.seller))], made: r.good, named: r.good, d },
        'min', 'price'); if (!asks.length) return null;
      return { fills: { item: c.good(r.e, 'made', { one: true }), count: c.count(r.times), name: c.name(r.a), friend: c.name(r.b),
        gain: c.money(gain), cost: c.money(price) },
        when: [...steady(c), ...r.when, ...forIt(c, claims, [r.a, r.b]), c.is(less(q('CLAIM', claims, 'sum', 'n'), r.times), '==', 0),
          c.is(less(gain, price), '>=', PENNY)], refs: [...r.refs, ...c.all('CLAIM', claims).slice(-1)], score: r.sold.length }; }); }),

  'circular-sales-caption-01': on((c) => days(c).flatMap((d) => rounds(c, [d, d]).filter((r) => r.n >= 2).map((r) => ({
    fills: { name: c.first(r.a), friend: c.first(r.b), count: c.count(r.e, 'n'), item: c.good(r.e, 'made', MANY) },
    when: [...stands(c), ...r.when, c.is(q('SALE', { seller: r.b, buyer: r.a, made: r.good, d }), '>=', 1)],
      refs: [r.e, r.sold[1], ...r.refs], score: r.n })))),

  'circular-sales-caption-03': on((c) => days(c).flatMap((d) => rounds(c, [d, d]).filter((r) => r.n >= 2).map((r) => ({
    fills: { total: c.count(r.sum), item: c.good(r.e, 'made', MANY), count: c.count(r.count) },
    // "sold today": nobody else sold any
    when: [...stands(c), ...r.when, c.is(less(q('SALE', { made: r.good, d }, 'sum', 'n'), r.sum), '==', 0)],
    refs: r.refs, people: [r.a, r.b], score: total(r.sold) })))),

  'circular-sales-caption-04': on((c) => {
    const x = end(c, ['repeal', 'expire']);
    return x && rounds(c, [x.d - 7, x.d - 1]).filter((r) => r.n >= 2 && !r.later.length).map((r) => ({
      fills: { name: c.name(r.holder), count: c.count(has(r.holder, r.good, x.d)), item: c.good(r.e, 'made', MANY) },
      when: [...x.when, ...r.when, c.is(has(r.holder, r.good, x.d), '==', r.n), ...bare(c, r.holder, r.good, x.d)], refs: r.refs,
        people: [r.a, r.b], score: r.n })); }),

  'circular-sales-petition-01': on((c) => rounds(c, c.week).filter((r) => r.n >= 2 && perishable(r.good) && !r.later.length).flatMap((r) =>
    both(r).map(([me, friend]) => ({
    fills: { friend: c.name(friend), count: c.words(r.count), item: c.good(r.e, 'made', MANY), day: c.day(r.e, 'd') },
    // "since {day}": it began then, and not the week before
    when: [...stands(c), ...r.when, c.is(r.count, '>=', 2), c.is(q('SALE', { seller: [r.a, r.b], buyer: [r.a, r.b], made: r.good,
      d: [Math.max(0, r.e.d - 7), r.e.d - 1] }), '==', 0)], refs: r.refs, people: [me], score: r.n })))),

  'circular-sales-petition-02': on((c) => days(c).slice(0, -1).flatMap((D) => {
    const [W, T] = c.week, after = rounds(c, [D + 1, T], 1);
    return rounds(c, [W, D]).filter((r) => r.n >= 3 && GOODS[r.good].food).flatMap((r) => both(r).map(([me, friend]) => {
      const rest = after.find((x) => x.good === r.good && [x.a, x.b].sort().join() === [me, friend].sort().join() && x.n === r.n - 1 &&
        x.items.every((i) => r.items.includes(i))); if (!rest) return null;
      const gone = r.held.find((t) => !rest.items.includes(t.item)), ate = { who: me, good: r.good, from: 'self', d: D };
        if (gone.later.length || r.holder !== me) return null;
      const paid = (d) => q('CLAIM', { who: [me, friend], law: c.law.id, good: r.good, d }, 'sum', 'paid'), was = c.ask(paid(D)),
        now = c.ask(paid(D + 1)), span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
      return { fills: { friend: c.name(friend), item: c.good(r.e, 'made', MANY), day: c.day(q('SUPPER', ate, 'last', 'd')),
        cost: c.money(less(paid(D), paid(D + 1)), SP) },
        when: [...stands(c), ...r.when, ...rest.when, c.is(q('SUPPER', { ...ate, ate: [1, 255] }), '>=', 1),      // "I ate one"
          // "a day since": the same every day
          ...span(r.e.d, D).map((d) => c.is(paid(d), '==', was)), ...span(D + 1, T).map((d) => c.is(paid(d), '==', now)),
          c.is(less(paid(D), paid(D + 1)), '>=', PENNY),
          // and not because one of them had been selling to somebody else as well
          c.is(less(q('SALE', { seller: [me, friend], named: r.good, d: [r.e.d, T] }), q('SALE', { seller: [me, friend],
            buyer: [me, friend], named: r.good, d: [r.e.d, T] })), '==', 0)],
        refs: [...c.all('SUPPER', ate), ...r.refs], people: [me], score: was - now }; })); })),

  'circular-sales-clerk-01': on((c) => {
    const pay = payment(c), S = c.ask(begun(c)); if (!pay || S === null) return [];
    const all = tokens(c), paid = new Set(rows(c,
      'CLAIM').filter((e) => e.law === c.law.id).map((e) => `${e.who} ${e.good} ${e.d} ${e.s}`)),
      week = c.ask({ get: 'term', where: { d: c.week[0] }, of: 'week' });
    const sale = (from, to) => rows(c, 'SALE').some((e) => e.d >= S && e.seller === from.who && e.buyer === to.who && e.d === to.d &&
      e.slot === to.s);
    // a token may be made at a sale, and then its chain begins with the buyer
    const came = (h, good) => rows(c, 'SALE').some((e) => e.d >= S && e.buyer === h.who && e.d === h.d && e.slot === h.s &&
      e.made === good);
    const used = (e) => all.filter((t) => t.good === e.made && t.chain.some((h, i) => i > 0 && h.who === e.buyer && h.d === e.d &&
      h.s === e.slot && t.chain[i - 1].who === e.seller
      && (t.chain.slice(1, i).some((x, j) => sale(t.chain[j], x)) || came(t.chain[0], t.good)))).length;      // sold before, under this law
    const list = rows(c, 'SALE').filter((e) => during(e, c.week) && pay.covers(e.made) &&
      paid.has(`${e.seller} ${e.named} ${e.d} ${e.slot}`) &&
      used(e) >= e.n);
    return group(list, (e) => e.made).map((l) => { const n = q('SALE', { week, id: l.map((e) => e.id) });
      return { fills: { count: c.count(n), item: goods(c, l[0], 'made') },
        // at 64 tokens the recorder stops counting
        when: [c.does(pay.kind), ...steady(c), c.is(n, '>=', 2), c.is(q('ITEM', { d: c.week }, 'distinct', 'item'), '<', 64)],
        refs: [l.at(-1), ...c.all('ITEM', { good: l[0].made }).slice(-1)], score: l.length }; }); }),

  'circular-sales-notice-01': on((c) => {
    const x = end(c, ['repeal', 'expire']), S = c.ask(begun(c));
    return x && rounds(c, [S, x.d - 1]).filter((r) => r.n >= 2 && onlyPair(r) && !r.later.length).map((r) =>
      // on the last evening: loaves may be gone by then
      { const left = has(r.holder, r.good, c.week[1]);
      return { fills: { count: c.count(left), item: c.good(r.e, 'made', MANY), total: c.count(r.times), name: c.name(r.holder),
        friend: c.name(r.holder === r.a ? r.b : r.a) },
        when: [...x.when, ...r.when, c.is(left, '==', r.n), ...ownOnly(c, r)], refs: r.refs, score: r.sold.length }; }); }),
};
const days = (c) => Array.from({ length: c.week[1] - c.week[0] + 1 }, (_, i) => c.week[0] + i);

// Bound and tested, but not printed: no second reader could sign them, for the reasons given. Taken out of the default export, which is all
// that the game reads. When the log can prove one, delete its entry here and sign it.
export const HELD = {
  'circular-sales-clerk-01': 'an exact count of sales needs a token for every one of them, and the engine writes no ITEM rows',
};
const signedOnly = (all) => Object.fromEntries(Object.entries(all).filter(([id]) => !HELD[id]));
/** Every line, those held back too. For the tests. */
export const EVERY = { ...RENAMED, ...BARTER, ...CIRCULAR };
export default signedOnly(EVERY);
