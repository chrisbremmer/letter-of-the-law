// Binders for the script lines of lab/writing/bounties.json: breeding for a bounty, importing for one, and what is let go when it ends.
// Each finds the ways its line is true in c.week for c.law, and says how that is known. Called by story/paper.js; see BINDERS.md.
// Fourteen lines of the file are not here, because the log cannot prove them. tests/writers/bounties.test.mjs lists them, with the reasons.
import { GOODS } from '../../sim/data.js';

const MANY = { many: true }, SAY = { speech: true }, BIG = 1e9, ENDED = ['repeal', 'expire'], SHIP = -2, TOWN = -1,
  OFFICERS = [3, 5, 6, 11],
  STIPENDS = [0, 5, 6, 7, 8, 11];                  // paid from outside the town (CONTRACTS 4.3), and INCOME has no source for that
const LIVE = Object.keys(GOODS).filter((k) => GOODS[k].live);
const wild = (good) => Boolean(GOODS[good].live && GOODS[good].wild);
/** Things to eat, dead or alive, are handed in at the granary and all others at the courthouse (DOORS in sim/data.js). */
const atCourthouse = (good) => !GOODS[good].food;
const lasting = (good) => { const g = GOODS[good]; return !g.shelf && !g.live && !g.service && !g.coin; };
const resident = (id) => id >= 0 && id <= 202;
/** Everybody in HOLD who is not a resident: the town's total, the ship, nobody, and the sailors. */
const OTHERS = [TOWN, SHIP, -9, ...Array.from({ length: 60 }, (_, i) => 203 + i)];
/** Rules that could be a reason of their own to keep, breed or buy a thing. */
const REASONS = ['require', 'subsidise', 'award', 'first', 'license', 'ration', 'floor'];
const PAID = [0.01, BIG], FIRST_WEEK = 6;

// Sums on queries. The query language has no numbers of its own and no product, so a product is a division by the inverse.
const minus = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b }), over = (a, b) => ({ get: 'over', a, b });
const product = (a, b) => over(a, over(over(b, b), b)), next = (slot) => plus(slot, over(slot, slot));
const week = (d) => ({ get: 'term', where: { d }, of: 'week' });
const field = (e, of) => ({ k: e.k, where: e.ref ? { week: Number(e.ref.split(':')[1]), id: e.id } : { id: e.id }, get: 'first', of });

/** The questions that many lines ask about one law in one week. `is` and `c` are the helpers of story/claims.js. */
function look(c) {
  const [from, to] = c.week, id = c.law.id, { is } = c, kept = new Map();
  const list = (k, where) => { const key = k + JSON.stringify(where); if (!kept.has(key)) kept.set(key, c.all(k, where));
    return kept.get(key); };
  const law = (where, get, of) => ({ k: 'LAW', where: { law: id, d: [0, to], ...where }, get, of });
  const began = law({ op: 'start' }, 'first', 'd'), ended = law({ op: ENDED }, 'last', 'd'), start = c.ask(began), end = c.ask(ended);
  const since = [start, to], claims = (where) => ({ law: id, act: 'surrender', ...where });
  const known = new Map();                                                    // the same condition serves many candidates of many lines
  const holds = (w) => { if (!w) return false; const key = JSON.stringify([w.q, w.op, w.value]);
    if (!known.has(key)) known.set(key, c.holds(w)); return known.get(key); };
  const v = { c, is, from, to, id, holds, list, law, began, ended, start, end, since,
    /** Sum of a field of CLAIM: what this law took in or paid out. who may be a list. */
    claimed: (good, d, of, who) => ({ k: 'CLAIM', where: claims({ good, d, ...(who !== undefined && { who }) }), get: 'sum', of }),
    /** How many were paid for. The town may also take things in and pay nothing for them. */
    paidFor: (good, d, who) => ({ k: 'CLAIM', where: claims({ good, d, paid: PAID, ...(who !== undefined && { who }) }), get: 'sum',
      of: 'n' }),
    claims: (good, d) => list('CLAIM', claims({ good, d })),
    paidWeek: (good) => [...new Set(v.claims(good, c.week).map((e) => e.who))],
    source: (who, good, of, d = since) => ({ k: 'SOURCE', where: { who, good, d }, get: 'sum', of }),
    /** None of these ways of coming by one: [is, is, ...]. */
    never: (who, good, ways, d) => ways.map((of) => is(v.source(who, good, of, d), '==', 0)),
    /** All the ways of coming by one that SOURCE knows, added up. */
    sources: (who, good, d) => ['born', 'caught', 'bought', 'stolen'].map((of) => v.source(who, good, of, d)).reduce(plus),
    /** Where all of them went that day: what they had the night before and got since was handed in, or is there in the evening. */
    allIn: (who, good, d) => is(minus(plus(v.evening(who, good, d - 1), v.sources(who, good, d)),
      plus({ k: 'CLAIM', where: { who, good, act: 'surrender', d }, get: 'sum', of: 'n' }, v.evening(who, good, d))), '==', 0),
    /** SOURCE has been counting this good since the town's first week. Without that, "never" and "none" prove nothing. */
    counted: (good) => is({ k: 'SOURCE', where: { good }, get: 'min', of: 'd' }, '<=', FIRST_WEEK),
    evening: (who, good, d = to) => ({ k: 'HOLD', where: { who, good, d, s: [9, 11] }, get: 'last', of: 'n' }),
    /** Who had how many as the law began, for finding candidates. */
    beginners: (good) => new Map(list('HOLD', { good, d: start, s: [0, 3] }).filter((e) => resident(e.who)).map((e) => [e.who, e.n])),
    atStart: (who, good) => ({ k: 'HOLD', where: { who, good, d: start, s: [0, 3] }, get: 'first', of: 'n' }),
    /** Who had how many that evening, for finding candidates. What is printed is always asked with evening(). */
    holders: (good, d = to) => new Map(list('HOLD', { good, d, s: [9, 11] }).filter((e) => resident(e.who)).map((e) => [e.who, e.n])),
    /** What all residents own. HOLD also keeps a total for the town, which must not be counted twice. */
    owned: (good, d, s) => { const all = { k: 'HOLD', where: { good, d, s }, get: 'sum', of: 'n' };
      return minus(all, { ...all, where: { ...all.where, who: TOWN } }); },
    residents: (good, d, s) => { const all = { k: 'HOLD', where: { good, d, s }, get: 'sum', of: 'n' };
      return minus(all, { ...all, where: { ...all.where, who: OTHERS } }); },
    /** HOLD is written as each law starts. Two laws on one Monday would count everybody twice. */
    countedOnce: (good, d, s) => { const all = { k: 'HOLD', where: { good, d, s } };
      return is(minus({ ...all, get: 'count' }, { ...all, get: 'distinct', of: 'who' }), '==', 0); },
    loose: (good, d = to) => ({ k: 'LOOSE', where: { good, d, when: 'dawn' }, get: 'last', of: 'n' }),
    /** Loose tonight: the last count, at dawn, less those caught during the day. Some let go that same dawn might be missing from it. */
    looseNow: (good) => minus(v.loose(good), { k: 'SOURCE', where: { good, d: to }, get: 'sum', of: 'caught' }),
    noneFreed: (good) => is({ k: 'RELEASE', where: { good, d: to }, get: 'count' }, '==', 0),
    /** As the law began or ended, before anything was let go: LOOSE writes that in slot 0, and releases are stamped 3. */
    looseAt: (good, when) => ({ k: 'LOOSE', where: { good, law: id, when, s: 0 }, get: 'last', of: 'n' }),
    pays: (good) => [c.does('bounty'), is({ k: 'CLAIM', where: claims({ good, d: [0, to], paid: PAID }), get: 'count' }, '>=', 1),
      // As it reads now, not only as it read before it was changed, and not while it is set aside.
      is(minus({ k: 'CLAIM', where: claims({ good, d: [0, to], paid: PAID }), get: 'last', of: 'd' },
        law({ op: ['start', 'amend'] }, 'last', 'd')), '>=', 0),
      is(law({ op: ['suspend', 'resume'] }, 'last', 'op'), '!=', 'suspend')],
    running: (good) => [...v.pays(good), is(law({ op: ENDED }, 'count'), '==', 0)],
    /** The bounty is the only rule of this law that could be the reason: WHY and IDEA name the law, not the rule. */
    onlyReason: () => is(law({ do: REASONS }, 'count'), '==', 0),
    unchanged: () => is(law({}, 'count'), '==', 1),
    gone: (good) => [...v.pays(good), ...v.noneLeft(good)],
    /** Every bounty there was has ended, and nobody has been paid for the thing since. */
    noneLeft: (good) => { const other = { k: 'LAW', where: { do: 'bounty', d: [0, to] } },
      laws = [...new Set(list('LAW', other.where).map((e) => e.law))];
      return [is({ ...other, get: 'distinct', of: 'law' }, '==', laws.length),
        ...laws.map((x) => is({ k: 'LAW', where: { law: x, op: ENDED, d: [0, to] }, get: 'count' }, '>=', 1)),
        is({ k: 'CLAIM', where: { act: 'surrender', good, d: [end, to] }, get: 'count' }, '==', 0)]; },
    thisWeek: () => is(ended, '>=', from),
    /** What the law pays for one, from a payment made in full, and checked against the figures in the law. */
    rate: (good, d = [0, to]) => { const e = v.claims(good, d).findLast((x) => x.paid > 0 && !x.owed); if (!e) return null;
      const q = over(field(e, 'paid'), field(e, 'n')), each = c.ask(q);
      return { q, each, e, when: [is(q, '==', each), is(law({ op: ['start', 'amend'] }, 'last', 'amounts'), 'has', each)] }; },
    /** That sum was the same for everybody: what was paid is the rate times the number. */
    flat: (good, d, r) => { const all = { k: 'CLAIM', where: claims({ good, d }), get: 'sum' },
      off = minus({ ...all, of: 'paid' }, product({ ...all, of: 'n' }, r.q));
      return [is({ k: 'CLAIM', where: claims({ good, d, owed: PAID }), get: 'count' }, '==', 0),
        is(off, '<=', 0.01), is(off, '>=', -0.01)]; },
    /** The family's own condition: the bounty is higher than the price paid. By one buyer it is his dearest, in the town the cheapest. */
    dearer: (good, where = {}, d = since) => { const r = v.rate(good); if (!r) return null;
      return [v.unchanged(), ...r.when, is({ k: 'SALE', where: { made: good, d, ...where }, get: where.buyer === undefined ? 'min' : 'max',
        of: 'price' }, '<', r.each)]; },
    released: (who, good, d) => ({ k: 'RELEASE', where: { ...(who !== null && { who }), good, d }, get: 'sum', of: 'n' }),
    /** All of them: as many as there were the night before, and none left in the evening. Without the first, some may have been sold. */
    allFreed: (who, good, d, n) => [is(minus(n, v.evening(who, good, d - 1)), '>=', 0), is(v.evening(who, good, d), '==', 0)],
    /** The law made the choice by itself. A choice that several laws would each have made (joint) is not counted. */
    why: (who, good, act = 'breed', d = [from, to]) => ({ act, good, law: id, change: null, joint: [false, null], d,
      ...(who !== null && { who }) }),
    breeds: (who, good) => [is({ k: 'WHY', where: v.why(who, good), get: 'count' }, '>=', 1), v.onlyReason()],
    breeders: (good) => [...new Set(list('WHY', v.why(null, good)).map((e) => e.who))],
    /** Homes, not people: those who breed for the bounty this week, still have a pair tonight, and the houses they live in now. */
    houses: (good) => { const own = v.holders(good), ids = v.breeders(good).filter((x) => own.get(x) >= 2), last = new Map();
      if (ids.length < 5) return null;
      for (const e of list('HOUSE', { d: [0, to] })) if (Number.isInteger(e.home)) last.set(e.home, e);
      const theirs = [...last.values()].filter((e) => e.folk?.some((x) => ids.includes(x)));
      const q = { k: 'HOUSE', where: { id: theirs.map((e) => e.id), folk: ids }, get: 'distinct', of: 'home' };
      const joint = { ...v.why(null, good), joint: true };
      /** One of the houses counted is this person's. */
      const has = (who) => is({ k: 'HOUSE', where: { id: theirs.map((e) => e.id), folk: who }, get: 'count' }, '>=', 1);
      return { ids, q, has, when: [is(q, '>=', 5), v.onlyReason(), is({ k: 'WHY', where: joint, get: 'count' }, '==', 0),
        is({ k: 'WHY', where: v.why(ids, good), get: 'distinct', of: 'who' }, '==', ids.length),
        is({ k: 'HOLD', where: { who: ids, good, d: to, s: [9, 11], n: [2, BIG] }, get: 'distinct', of: 'who' }, '==', ids.length),
        ...theirs.map((e) => is({ k: 'HOUSE', where: { home: e.home, d: [0, to] }, get: 'last', of: 'id' }, '==', e.id))] }; },
    /** The street of somebody who has had one home all along, and was never without it. */
    lives: (who) => { const at = { k: 'HOUSE', where: { folk: who, d: [0, to] } }, home = list('HOUSE', at.where).at(-1)?.home;
      const there = { k: 'HOUSE', where: { home: home ?? null, d: [0, to] }, get: 'count' };
      return { home, q: v.street(home), when: [is({ ...at, get: 'distinct', of: 'home' }, '==', 1),
        is(minus(there, { ...at, get: 'count' }), '==', 0)] }; },
    /** Had a home on that day. */
    housed: (who, d) => {
      const last = new Map(list('HOUSE', { d: [0, d] }).filter((e) => Number.isInteger(e.home)).map((e) => [e.home, e]));
      const home = [...last.values()].find((e) => e.folk?.includes(who))?.home;
      return is({ k: 'HOUSE', where: { home: home ?? null, d: [0, d] }, get: 'last', of: 'folk' }, 'has', who); },
    street: (home) => ({ k: 'STREET', where: { home: home ?? null }, get: 'first', of: 'street' }),
    /** "Two weeks ago" to the nearest week, counted from this Sunday night. */
    ago: (d) => minus(week(d % 7 <= 2 ? to + 1 : to), week(d)),
    age: () => minus(week(to + 1), week(start)) };
  // What the law has paid for so far. The first good a law names may stand in another of its rules, so c.law.good would not do.
  v.goods = [...new Set(list('CLAIM', claims({ d: [0, to] })).map((e) => e.good))].filter((g) => GOODS[g]);
  return v;
}
const looks = new WeakMap(), lookAt = (c) => { if (!looks.has(c)) looks.set(c, look(c)); return looks.get(c); };

/** A line about one good at a time. make(v, good, c, is) gives candidates; those whose conditions fail are left out. */
const forGood = (make, fits = () => true) => (c) => {
  if (!c.law || !c.week) return [];
  const v = lookAt(c); if (v.start === null) return [];
  return v.goods.filter(fits).flatMap((good) => [make(v, good, c, c.is)].flat()).filter((x) => x?.when.every(v.holds)); };
/** The first twelve that are true, best first: a town of breeders need not all be tried. `fills` is a getter, read only for those. */
const pick = (v, items, rank, make) => {
  const out = []; for (const x of items.map((i) => [rank(i), i]).sort((a, b) => b[0] - a[0])) {
    const y = make(x[1]); if (y?.when.every(v.holds)) out.push({ score: x[0], ...y }); if (out.length === 12) break; }
  return out; };
/** Records of one person on one day, as one: { who, d, n, refs }. */
const grouped = (events) => { const by = new Map(); for (const e of events) { const key = `${e.who} ${e.d}`, x = by.get(key);
  if (x) { x.n += e.n; x.refs.push(e); } else by.set(key, { who: e.who, d: e.d, n: e.n, refs: [e] }); } return [...by.values()]; };
const things = (c, e, of = 'good') => c.good(e, of, MANY);
const itemOf = (v, good) => things(v.c, v.claims(good, [0, v.to])[0]);

const breeding = {
  'breeding-for-bounty-gossip-05': forGood((v, good, c, is) => { const law = c.typed(); if (!law.text || /[!?]$/.test(law.text)) return [];
    return pick(v, grouped(v.claims(good, v.since)).filter((x, i, all) => v.beginners(good).get(x.who) === 2
      && all.findIndex((y) => y.who === x.who) === i),
      (x) => c.ask(v.claimed(good, v.since, 'n', x.who)), ({ who, refs }) => { const n = v.paidFor(good, v.since, who);
        return { get fills() { return { law, first: c.first(who), item: things(c, refs[0]), count: c.words(n) }; },
          when: [...v.running(good), v.unchanged(), is(v.age(), '>=', 2), is(v.atStart(who, good), '==', 2), is(n, '>', 2),
            is(v.claimed(good, v.since, 'owed', who), '==', 0), ...v.never(who, good, ['bought', 'caught', 'stolen']),
              is(v.source(who, good, 'born'), '>=', 1)],
          refs }; }); }, (g) => GOODS[g].live),

  'breeding-for-bounty-gossip-06': forGood((v, good, c, is) => {
    const loose = v.looseNow(good), n = c.ask(loose); if (n === null) return [];
    return pick(v, [...v.holders(good)].filter(([, own]) => own > n), ([, own]) => own, ([who]) => { const own = v.evening(who, good);
      return { get fills() { return { before: c.words(loose), item: itemOf(v, good), first: c.first(who), after: c.words(own) }; },
        when: [...v.running(good), is(loose, '>=', 2), is(minus(own, loose), '>=', 1), v.noneFreed(good)],
        refs: [...v.list('HOLD', { good, d: v.to, s: [9, 11] }).filter((e) => e.who === who),
          ...v.list('LOOSE', { good, d: v.to, when: 'dawn' })] }; }); }, wild),

  'breeding-for-bounty-gossip-09': forGood((v, good, c) => { const all = v.houses(good); if (!all) return [];
    return OFFICERS.filter((x) => all.ids.includes(x)).map((who) => ({
      get fills() { return { count: c.words(all.q), item: itemOf(v, good), trade: c.role(who) }; },
        when: [...v.running(good), ...v.breeds(who, good), all.has(who), ...all.when],
      refs: v.list('WHY', v.why(null, good)).filter((e) => e.who === who), score: 1 })); }, (g) => GOODS[g].live),

  'breeding-for-bounty-gossip-10': forGood((v, good, c, is) => pick(v, v.paidWeek(good).filter((x) => !STIPENDS.includes(x)),
    (who) => c.ask(v.claimed(good, c.week, 'paid', who)),
    (who) => { const income = (source, d) => ({ k: 'INCOME', where: { who, source, d }, get: 'sum', of: 'sum' }),
      last = [v.from - 7, v.from - 1];
      const work = ['takings', 'wages'], before = income([...work, 'bounty', 'rent', 'gift'], last), after = income('bounty', c.week);
      const apart = minus(after, v.claimed(good, c.week, 'paid', who));
      return { get fills() { return { first: c.first(who), trade: c.role(who), before: c.money(before, SAY), after: c.money(after, SAY),
        item: itemOf(v, good) }; },
        when: [...v.pays(good), is(income(work, last), '>', 0), is(income([...work, 'rent', 'gift'], c.week), '==', 0),
          is(apart, '<=', 0.01), is(apart, '>=', -0.01), is(minus(after, before), '>=', 1)],
        refs: v.claims(good, c.week).filter((e) => e.who === who) }; }), (g) => GOODS[g].live),

  'breeding-for-bounty-gossip-12': forGood((v, good, c, is) => { const now = v.holders(good);
    return pick(v, grouped(v.claims(good, v.since)).filter((x) => { const left = v.holders(good, x.d).get(x.who);
      return left >= 2 && now.get(x.who) >= left + x.n && v.holders(good, x.d - 1).get(x.who) <= left + x.n; }),
      (x) => now.get(x.who), ({ who, d, refs }) => { const left = v.evening(who, good, d), handed = v.claimed(good, d, 'n', who),
        again = v.evening(who, good);
        return { get fills() { return { first: c.first(who), count: c.words(left), item: things(c, refs[0]), weeks: c.weeks(v.ago(d), SAY),
          total: c.words(again) }; },
          when: [...v.pays(good), is(v.ago(d), '>=', 2), is(left, '>=', 2), is(handed, '>=', 2),
            v.allIn(who, good, d), is(minus(again, plus(left, handed)), '>=', 0),
            is(minus(v.source(who, good, 'born', [d + 1, v.to]), minus(again, left)), '>=', 0),       // by breeding, not by a present
            ...v.never(who, good, ['bought', 'caught', 'stolen'], [d, v.to])], refs };
              }); }, (g) => GOODS[g].live),

  'breeding-for-bounty-gossip-13': forGood((v, good, c, is) => {
    const gain = (who, d) => v.claimed(good, [d + 1, v.to], 'paid', who), pairs = [0, 1, 2, 3, 4, 5].flatMap((i) => {
      const d = v.from + i, had = v.holders(good, d), that = grouped(v.claims(good, d));
      const all = that.filter((x) => x.n >= 3 && had.get(x.who) === 0).sort((a, b) => b.n - a.n); if (!all.length) return [];
      return that.filter((x) => had.get(x.who) >= 2).map((x, j) => ({ ...x, first: all[j % all.length], gain: c.ask(gain(x.who, d)) })); });
    return pick(v, pairs.filter((x) => x.gain > 0), (x) => x.gain, ({ who, d, first, refs }) => ({
      get fills() { return { first: c.first(first.who), count: c.words(v.claimed(good, d, 'n', first.who)), item: things(c, first.refs[0]),
        day: c.day(first.refs[0], 'd'), friend: c.first(who), total: c.words(v.evening(who, good, d)), gain: c.money(gain(who, d), SAY) };
          },
      when: [...v.pays(good), is(v.claimed(good, d, 'n', first.who), '>=', 3), is(v.claimed(good, d, 'n', who), '>=', 1),
        is(gain(who, d), '>', 0), ...v.never(who, good, ['bought', 'caught', 'stolen'], [d, v.to]),
        // as many born since as handed in since, so that it was not the ones kept back that were paid for
        is(minus(v.source(who, good, 'born', [d + 1, v.to]), v.claimed(good, [d + 1, v.to], 'n', who)), '>=', 0),
        v.allIn(first.who, good, d), is(v.evening(first.who, good, d), '==', 0),
          is(v.evening(who, good, d), '>=', 2)],
      refs: [...v.claims(good, [d + 1, v.to]).filter((e) => e.who === who), ...refs, ...first.refs] })); }, (g) => GOODS[g].live),

  'breeding-for-bounty-headline-01': forGood((v, good, c, is) => {
    // Kinds that do not live wild are never counted loose, because the town has none loose.
    const all = (held, loose) => (wild(good) ? plus(held, loose) : held), count = v.claimed(good, v.since, 'n');
    const now = all(v.owned(good, v.to, [9, 11]), v.looseNow(good)), then = all(v.owned(good, v.start, 0), v.looseAt(good, 'lawStart'));
    return { get fills() { return { count: c.count(count), item: itemOf(v, good), after: c.count(now), before: c.count(then) }; },
      when: [...v.running(good), is(v.began, '<=', v.to - 6), is(then, '>', 0), is(minus(now, then), '>=', 1), is(count, '>=', 10),
        v.countedOnce(good, v.start, 0), v.countedOnce(good, v.to, [9, 11]), v.noneFreed(good)],
      refs: v.claims(good, v.since).slice(-20), score: c.ask(count) }; }, (g) => GOODS[g].live),

  'breeding-for-bounty-headline-02': forGood((v, good, c, is) => pick(v, v.paidWeek(good).filter((x) => v.beginners(good).get(x) === 0),
    (who) => c.ask(v.claimed(good, v.since, 'n', who)),
    (who) => { const count = v.paidFor(good, v.since, who), caught = v.source(who, good, 'caught'), home = v.lives(who);
      const last = { k: 'SOURCE', where: { who, good, caught: [0.01, BIG], d: v.since }, get: 'last', of: 'd' }, day = c.ask(last) ?? v.to;
      return { get fills() { return { name: c.name(who), count: c.count(count), item: itemOf(v, good), trade: c.role(who),
        before: c.count(caught),
        place: c.place(home.q, { at: true }) }; },
        when: [...v.running(good), is(v.claimed(good, v.since, 'owed', who), '==', 0), is(v.atStart(who, good), '==', 0),
          is(caught, '>=', 2), is(minus(count, caught), '>=', 2),
          ...v.never(who, good, ['bought', 'stolen']), is(minus(v.source(who, good, 'born'), minus(count, caught)), '>=', 0), ...home.when,
          // Oldest first, as in section 7.5: all they caught are among those handed in. And no more came or went than SOURCE knows of.
          is(last, '==', day), is(minus(count, v.sources(who, good, [v.start, day])), '>=', 0),
          is(minus(v.sources(who, good, v.since), plus(v.claimed(good, v.since, 'n', who), v.evening(who, good))), '>=', 0)],
        refs: v.claims(good, c.week).filter((e) => e.who === who) }; }), wild),

  'breeding-for-bounty-headline-04': forGood((v, good, c, is) => { const all = v.houses(good), ever = v.why(null, good, 'breed', [0, v.to]);
    if (!all) return [];
    const events = v.list('WHY', ever), e = events[0], bred = (d, who) => ({ k: 'SOURCE',
      where: { good, born: [1, BIG], d, ...(who !== undefined && { who }) }, get: 'distinct', of: 'who' });
    const then = [v.start, e.d], for_ = [...new Set(events.map((x) => x.who))];
    return { get fills() { return { item: things(c, e), count: c.count(all.q), day: c.day(e, 'd'), name: c.name(e, 'who') }; },
      when: [...v.running(good), ...all.when, is(field(e, 'd'), '>=', v.from),
        is({ k: 'WHY', where: { act: 'breed', good, d: then }, get: 'distinct', of: 'who' }, '==', 1),
        v.housed(e.who, e.d),                                                                 // it was a household
        is(minus(bred([0, e.d]), bred([0, e.d], e.who)), '==', 0),                            // nobody else had ever had young by that day
        // and nobody has had any since for some other reason
        is(minus(bred(v.since), bred(v.since, for_)), '==', 0)],
      refs: events.slice(0, 20), score: all.ids.length }; }, (g) => GOODS[g].live),

  'breeding-for-bounty-headline-05': forGood((v, good, c, is) => { const now = v.looseNow(good), then = v.looseAt(good, 'lawStart'),
    indoors = v.residents(good, v.to, [9, 11]);
    return { get fills() { return { item: itemOf(v, good), after: c.count(now), before: c.count(then), total: c.count(indoors) }; },
      when: [...v.running(good), is(now, '>=', 2), is(minus(then, now), '>=', 1), is(minus(indoors, now), '>=', 1),
        v.countedOnce(good, v.to, [9, 11]), v.noneFreed(good)],
      refs: [...v.list('LOOSE', { good, d: v.to, when: 'dawn' }), ...v.list('LOOSE', { good, law: v.id, when: 'lawStart' })], score: 1 }; },
        wild),

  'breeding-for-bounty-caption-02': forGood((v, good, c, is) => pick(v, v.paidWeek(good).filter((x) => v.holders(good).get(x) >= 2),
    (who) => c.ask(v.claimed(good, v.since, 'n', who)),
    (who) => { const own = v.evening(who, good), paid = v.paidFor(good, v.since, who);
      return { get fills() { return { first: c.first(who), item: itemOf(v, good), count: c.count(own), total: c.count(paid) }; },
        when: [...v.running(good), ...v.breeds(who, good), is(own, '>=', 2), is(paid, '>=', 2),
          is(v.claimed(good, v.since, 'owed', who), '==', 0),
          // "Caught, none" is said of all her animals, so of the time before the law too. What was paid for was born since.
          v.counted(good), ...v.never(who, good, ['caught'], [0, v.to]), ...v.never(who, good, ['bought', 'stolen']),
          is(minus(v.source(who, good, 'born'), paid), '>=', 0)],
        refs: v.claims(good, c.week).filter((e) => e.who === who) }; }), (g) => GOODS[g].live),

  'breeding-for-bounty-caption-04': forGood((v, good, c, is) => { const r = v.rate(good, c.week), own = v.holders(good); if (!r) return [];
    return pick(v, v.breeders(good), (who) => own.get(who) ?? 0, (who) => ({
      get fills() { return { gain: c.money(r.q), name: c.name(who), count: c.count(v.evening(who, good)), item: itemOf(v, good) }; },
      when: [...v.running(good), ...r.when, ...v.flat(good, c.week, r), ...v.breeds(who, good), is(v.evening(who, good), '>=', 2)],
      refs: v.list('WHY', v.why(null, good)).filter((e) => e.who === who) })); }, (g) => GOODS[g].live),

  'breeding-for-bounty-petition-01': forGood((v, good, c, is) => { const others = LIVE.filter((g) => g !== good), own = v.holders(good);
    return pick(v, v.breeders(good).filter((who) => own.get(who) >= 2), (who) => own.get(who), (who) => {
      const sum = { k: 'INCOME', where: { who, source: 'feed', d: c.week }, get: 'sum', of: 'sum' };
      const cost = c.ask(sum) < 0 ? minus(minus(sum, sum), sum) : sum;                        // a cost may be kept as a minus
      const more = { k: 'HOLD', where: { who, good: others, d: c.week, s: [9, 11] } };
      return { get fills() { return { count: c.words(v.evening(who, good)), item: itemOf(v, good), cost: c.money(cost, SAY) }; },
        // Feed is one sum for all a person's animals, so there must be no others: counted on every evening, and none each time.
        when: [...v.running(good), ...v.breeds(who, good), is(cost, '>', 0.2), is(v.evening(who, good), '>=', 2),
          is({ ...more, get: 'max', of: 'n' }, '==', 0), is({ ...more, get: 'count' }, '==', 7 * others.length)],
        refs: v.list('WHY', v.why(null, good)).filter((e) => e.who === who), people: [who] }; }); }, (g) => GOODS[g].live),

  'breeding-for-bounty-petition-03': forGood((v, good, c, is) => { const own = v.holders(good),
    all = v.breeders(good).filter((x) => own.get(x) >= 2).sort((a, b) => own.get(a) - own.get(b));
    // Each points at whoever has only just more: that is the neighbour one would think of.
    return pick(v, all.map((who) => [who, all.find((x) => own.get(x) >= own.get(who) + 1)]).filter(([, x]) => x !== undefined),
      ([who]) => own.get(who), ([who, friend]) => {
      const mine = v.evening(who, good), theirs = v.evening(friend, good);
      return { get fills() { return { item: itemOf(v, good), friend: c.name(friend), total: c.words(theirs), count: c.words(mine) }; },
        when: [...v.running(good), ...v.breeds(who, good), ...v.breeds(friend, good), is(mine, '>=', 2), is(minus(theirs, mine), '>=', 1)],
        refs: v.list('WHY', v.why(null, good)).filter((e) => e.who === who || e.who === friend), people: [who] }; }); },
          (g) => GOODS[g].live),

  'breeding-for-bounty-petition-04': forGood((v, good, c, is) => { const own = v.holders(good),
    without = [...own].filter(([, n]) => n === 0).map(([who]) => who); if (!without.length) return [];
    return pick(v, v.breeders(good).map((friend, i) => [friend, without[i % without.length]]),
      ([friend]) => c.ask(v.claimed(good, v.since, 'paid', friend)), ([friend, who]) => {
      const gain = v.claimed(good, v.since, 'paid', friend);
      return { get fills() { return { friend: c.name(friend), count: c.words(v.evening(friend, good)), item: itemOf(v, good),
        gain: c.money(gain, SAY) }; },
        when: [...v.running(good), ...v.breeds(friend, good), is(v.evening(friend, good), '>=', 2), is(gain, '>=', 1),
          is(v.evening(who, good), '==', 0)],
        refs: v.claims(good, v.since).filter((e) => e.who === friend).slice(-20), people: [who] }; }); }, (g) => GOODS[g].live),

  'breeding-for-bounty-clerk-02': forGood((v, good, c, is) => {
    // Whoever only bred: what they handed in, less what they had at first, was born since. Added up over them it is a safe minimum.
    const had = v.beginners(good), sum = (who, of) => c.ask(v.source(who, good, of));
    const ids = [...new Set(v.claims(good, v.since).map((e) => e.who))].filter((who) => {
      const handed = c.ask(v.claimed(good, v.since, 'n', who)), more = handed - had.get(who);
      return more > 0 && c.ask(v.evening(who, good)) === had.get(who) + sum(who, 'born') - handed
        && ['bought', 'caught', 'stolen'].every((of) => sum(who, of) === 0); });
        if (!ids.length) return [];
    const count = v.paidFor(good, v.since), night = { k: 'HOLD', where: { who: ids, good, d: v.to, s: [9, 11] } },
      first = { k: 'HOLD', where: { who: ids, good, d: v.start, s: [0, 3] } };
    const young = minus(v.paidFor(good, v.since, ids), { ...first, get: 'sum', of: 'n' });
    return { get fills() { return { count: c.count(count), item: itemOf(v, good), weeks: c.weeks(v.age()), total: c.count(young) }; },
      when: [...v.running(good), v.unchanged(), is(v.age(), '>=', 2), is(young, '>=', 2), is(v.claimed(good, v.since, 'owed'), '==', 0),
        is({ ...first, get: 'distinct', of: 'who' }, '==', ids.length), is({ ...first, get: 'count' }, '==', ids.length),
        ...v.never(ids, good, ['bought', 'caught', 'stolen']), is(minus(v.source(ids, good, 'born'), young), '>=', 0),
        // None came as presents: what they had and what was born is what they handed in and what they have.
        is({ ...night, get: 'count' }, '==', ids.length), is(minus(plus({ ...first, get: 'sum', of: 'n' }, v.source(ids, good, 'born')),
          plus(v.claimed(good, v.since, 'n', ids), { ...night, get: 'sum', of: 'n' })), '==', 0)],
      refs: v.claims(good, v.since).filter((e) => ids.includes(e.who)).slice(-20), score: c.ask(young) }; }, (g) => GOODS[g].live),
};

const importing = {
  'importing-for-bounty-gossip-05': forGood((v, good, c, is) => pick(v, [...new Set(v.claims(good, v.since).map((e) => e.who))]
    .filter((x) => v.holders(good).get(x) === 0),
    (who) => c.ask(v.source(who, good, 'bought')), (who) => {
    const bought = v.source(who, good, 'bought'), less = v.dearer(good, { buyer: who });
    return less && { get fills() { return { first: c.first(who), count: c.words(bought), item: itemOf(v, good) }; },
      when: [...v.running(good), is(bought, '>=', 3), is(minus(v.claimed(good, v.since, 'n', who), bought), '>=', 0),
        is(v.evening(who, good), '==', 0), ...less],
      refs: v.claims(good, v.since).filter((e) => e.who === who).slice(-20) }; })),

  'importing-for-bounty-gossip-06': forGood((v, good, c, is) => pick(v, grouped(v.claims(good, c.week))
    .filter((x) => v.beginners(good).get(x.who) === 0), (x) => x.n, ({ who, d, refs }) => {
    const run = [0, v.to], ever = { k: 'CLAIM', where: { act: 'surrender', good, d: run, who }, get: 'sum', of: 'n' },
      less = v.dearer(good, { buyer: who }), n = v.paidFor(good, d, who);
    return less && { get fills() { return { first: c.first(who), item: things(c, refs[0]), day: c.day(refs[0], 'd'),
      count: c.words(n) }; },
      when: [...v.running(good), is(n, '>=', 2), is(v.claimed(good, d, 'owed', who), '==', 0),
        ...v.never(who, good, ['caught', 'born', 'stolen'], run),
        v.counted(good), is(v.atStart(who, good), '==', 0), is(minus(v.source(who, good, 'bought', run), ever), '>=', 0), ...less],
      refs }; }),
          (g) => wild(g) && atCourthouse(g)),

  'importing-for-bounty-gossip-07': forGood((v, good, c, is) => { const last = [v.from - 7, v.from - 1],
    sold = (d) => ({ k: 'SALE', where: { seller: SHIP, made: good, d }, get: 'sum', of: 'n' });
    const before = sold([v.start - 7, v.start - 1]), after = sold(last), less = v.dearer(good, { seller: SHIP }, last);
    return less && { get fills() { return { before: c.words(before), item: itemOf(v, good), after: c.words(after) }; },
      when: [...v.running(good), is(v.began, '<=', v.from - 7), is(before, '>=', 2), is(after, '>=', 10),
        is(minus(after, plus(before, before)), '>=', 0), ...less],
      refs: v.list('SALE', { seller: SHIP, made: good, d: last }).slice(0, 20), score: c.ask(after) }; }),

  'importing-for-bounty-gossip-11': forGood((v, good, c, is) => {
    // Animals only: firms and the town store hold other goods that HOLD does not count.
    const held = v.owned(good, v.start, 0), then = wild(good) ? plus(held, v.looseAt(good, 'lawStart')) : held,
      paid = v.paidFor(good, v.since), less = v.dearer(good);
    return less && { get fills() { return { after: c.words(paid), item: itemOf(v, good), day: c.day(v.began), before: c.words(then) }; },
      when: [...v.running(good), is(v.began, '>=', v.from), is(then, '>=', 1), is(minus(paid, then), '>=', 1),
        v.countedOnce(good, v.start, 0),
        is(v.claimed(good, v.since, 'owed'), '==', 0), ...less],
      refs: v.claims(good, v.since).slice(-20), score: c.ask(paid) }; }, (g) => GOODS[g].live && atCourthouse(g)),

  'importing-for-bounty-headline-01': forGood((v, good, c, is) => [0, 1, 2, 3, 4, 5,
    6].map((i) => { const d = v.from + i, rows = v.list('SALE', { seller: SHIP, made: good, d });
    const ids = [...new Set(rows.map((e) => e.buyer))], less = v.dearer(good, { buyer: ids }, d);
      if (!rows.length || !less || !ids.every(resident)) return null;
    const sale = { k: 'SALE', where: { seller: SHIP, made: good, d }, get: 'sum', of: 'n' },
      slot = { ...v.claimed(good, d, 's', ids), get: 'last' };
    return { get fills() { return { count: c.count(sale), item: things(c, rows[0], 'made'), day: c.day(rows[0], 'd'),
      hour: c.hour(next(slot)),
      cost: c.money(v.claimed(good, d, 'paid', ids)) }; },
      when: [...v.running(good), is(sale, '>=', 10), is(minus(sale, v.claimed(good, d, 'n', ids)), '==', 0),
        is(minus(sale, v.paidFor(good, d, ids)), '==', 0),
        is(v.claimed(good, d, 'owed', ids), '==', 0), is(slot, '<=', 10),
        // The same ones: the buyers had none the night before, and came by no others that day.
        is({ k: 'HOLD', where: { who: ids, good, d: d - 1, s: [9, 11], n: 0 }, get: 'distinct', of: 'who' }, '==', ids.length),
        is({ k: 'HOLD', where: { who: ids, good, d, s: [9, 11], n: 0 }, get: 'distinct', of: 'who' }, '==', ids.length),
        is(minus({ ...sale, where: { buyer: ids, made: good, d } }, sale), '==', 0), ...v.never(ids, good, ['caught', 'born', 'stolen'], d),
          ...less],
      refs: [...rows, ...v.claims(good, d).filter((e) => ids.includes(e.who))], score: c.ask(sale) }; }),
        (g) => wild(g) && atCourthouse(g)),

  'importing-for-bounty-caption-03': forGood((v, good, c, is) => pick(v, v.list('SALE',
    { made: good, d: c.week }).filter((e) => resident(e.buyer)), (e) => e.n, (e) => {
    const who = e.buyer, bought = v.list('SALE', { made: good, d: c.week }).filter((x) => x.buyer === who),
      paid = v.claims(good, [e.d, v.to]).find((x) => x.who === who); if (!paid) return null;
    const again = bought.find((x) => x.d > paid.d), span = [e.d, paid.d], cost = product(field(e, 'n'), field(e, 'price')),
      less = v.dearer(good, { buyer: who }); if (!again || !less) return null;
    if (c.money(cost).text === c.money(paid, 'paid').text) return null;                       // rounded, the two could read the same
    return { get fills() { return { cost: c.money(cost), gain: c.money(paid, 'paid'), first: c.first(who) }; },
      when: [...v.running(good), ...sameOnes(v, who, good, e, paid, span),
      is(minus(field(paid, 'paid'), cost), '>=', 0.5), is(field(again, 'd'), '>', paid.d), ...less], refs: [again, paid, e] }; })),

  'importing-for-bounty-caption-04': forGood((v, good, c, is) => pick(v, v.list('SALE',
    { made: good, d: c.week }).filter((e) => resident(e.buyer) && e.n >= 2), (e) => e.n, (e) => {
    const who = e.buyer, paid = v.claims(good, e.d).find((x) => x.who === who), less = v.dearer(good, { buyer: who });
      if (!paid || !less) return null;
    const blocks = minus(field(paid, 's'), field(e, 'slot'));                                 // of two hours each
    return { get fills() { return { name: c.name(who), item: things(c, e, 'made'), count: c.count(plus(blocks, blocks)) }; },
      when: [...v.running(good), ...sameOnes(v, who, good, e, paid, e.d), is(field(e, 'n'), '>=', 2), is(blocks, '>=', 1), ...less],
        refs: [paid, e] }; })),

  'importing-for-bounty-clerk-02': forGood((v, good, c, is) => { const total = v.claimed(good, v.since, 'n'), less = v.dearer(good);
    return less && { get fills() { return { total: c.count(total), item: itemOf(v, good) }; },
      when: [...v.running(good), is(total, '>=', 10), is({ k: 'LAW', where: { do: 'award', d: [0, v.to] }, get: 'count' }, '==', 0),
        ...less],
      refs: v.claims(good, v.since).slice(-20), score: c.ask(total) }; }, lasting),

  'importing-for-bounty-notice-02': forGood((v, good, c, is) => { const e = v.claims(good, c.week).findLast((x) => x.paid > 0),
    less = v.dearer(good); if (!e || !less) return null;
    const chest = (d, get) => ({ k: 'TREASURY', where: { d }, get, of: 'balance' }),
      paid = { k: 'CLAIM', where: { good, act: 'surrender', paid: [0.01, BIG], d: [0, v.to] }, get: 'last', of: 'id' };
    return { get fills() { return { item: things(c, e), gain: c.money(e, 'paid'), name: c.name(e, 'who'), day: c.day(e, 'd') }; },
      when: [...v.running(good), is(chest([v.from - 1, v.from], 'max'), '>', 0), is(chest(c.week, 'last'), '<=', 0), is(paid, '==', e.id),
        // The town buys on credit for a while. "No more" is true once somebody has come after that and got nothing.
        is({ k: 'CLAIM', where: { good, act: 'surrender', law: v.id, paid: 0, owed: [0.01, BIG],
          id: v.claims(good, [e.d, v.to]).filter((x) => x.id > e.id).map((x) => x.id) }, get: 'count' }, '>=', 1), ...less],
      refs: [e, ...v.claims(good, [e.d, v.to]).filter((x) => x.id > e.id)], score: 1 }; }),
};
/** What was handed in is what was bought: as many, none before, and none from anywhere else in between. */
function sameOnes(v, who, good, bought, paid, span) {
  const { is } = v, only = (k, where) => is({ k, where: { ...where, d: span }, get: 'count' }, '==', 1);
  return [is(minus(field(paid, 'n'), field(bought, 'n')), '==', 0), is(v.evening(who, good, bought.d - 1), '==', 0),
    is(v.evening(who, good, paid.d), '==', 0),
    only('SALE', { buyer: who, made: good }), only('CLAIM', { who, good, act: 'surrender' }),
      ...v.never(who, good, ['caught', 'born', 'stolen'], span),
    is(minus(field(paid, 'd'), field(bought, 'd')), '>=', 0), is(minus(plus(inBlocks(paid), field(paid, 's')),
      plus(inBlocks(bought), field(bought, 'slot'))), '>', 0)];
}
/** The day of a record in blocks of two hours: d times twelve, by adding. */
function inBlocks(e) { const d = field(e, 'd'), x2 = plus(d, d), x4 = plus(x2, x2); return plus(x4, plus(x4, x4)); }

const releasing = {
  'release-on-repeal-gossip-01': released((v, good, c, is, { who, d, refs }) => { const n = v.released(who, good, d);
    return { get fills() { return { day: c.day(v.ended), first: c.first(who), item: things(c, refs[0]), count: c.words(n) }; },
      when: [is(v.ended, '==', d), is(n, '>=', 3), ...v.allFreed(who, good, d, n)], refs }; }),

  'release-on-repeal-gossip-02': released((v, good, c, is, { who, d, refs }) => { const since = [d, v.to], home = refs[0].home,
    at = v.street(home), street = c.ask(at); if (street === null) return [];
    const buyers = [...new Set(v.list('SALE', { made: 'cat', d: since }).map((e) => e.buyer))].filter((x) => resident(x) && x !== who);
    return buyers.map((friend) => { const lives = v.lives(friend), cats = { k: 'SALE', where: { buyer: friend, made: 'cat', d: since },
      get: 'sum', of: 'n' };
      return { get fills() { return { first: c.first(who), count: c.words(v.released(who, good, d)), place: c.place(at, { at: true }),
        friend: c.first(friend), total: c.words(cats) }; },
        when: [is(v.released(who, good, d), '>=', 2), is(cats, '>=', 2), is(minus(lives.q, at), '==', 0), ...lives.when,
          is({ k: 'HOUSE', where: { home: home ?? null, d: [0, d] }, get: 'last', of: 'folk' }, 'has', who),
          is({ k: 'RELEASE', where: { who, good, d, home }, get: 'count' }, '==', refs.length)],
        refs: [...refs, ...v.list('SALE', { made: 'cat', d: since }).filter((e) => e.buyer === friend)] }; }); }, (g) => g === 'rat'),

  'release-on-repeal-gossip-03': released((v, good, c, is, { who, refs }) => { const n = v.released(who, good, [v.end, v.to]);
    return { get fills() { return { day: c.day(v.ended), first: c.first(who), count: c.words(n) }; },
      when: [v.thisWeek(), is(n, '>=', 2), is(v.evening(who, good), '==', 1),                            // and none went any other way
        is(minus(plus(n, v.evening(who, good)), v.evening(who, good, v.end - 1)), '>=', 0)], refs }; }, (g) => g === 'cat'),

  'release-on-repeal-gossip-05': released((v, good, c, is, { who, d, refs }) => { const last = v.end - 1,
    brought = v.claimed(good, last, 'n', who), n = v.released(who, good, d);
    return { get fills() { return { first: c.first(who), total: c.words(brought), item: things(c, refs[0]), count: c.words(n),
      day: c.day(refs[0], 'd') }; },
      when: [v.thisWeek(), is(brought, '>=', 2), is(n, '>=', 2), is(minus(n, v.evening(who, good, last)), '==', 0),
        is(minus(v.claimed(good, v.since, 'n', who), brought), '==', 0)],                         // not some on other days as well
      refs: [...refs, ...v.claims(good, last).filter((e) => e.who === who)] }; }, atCourthouse),

  'release-on-repeal-gossip-07': released((v, good, c, is, { who, d, refs }) =>
    v.list('IDEA', { act: 'breed', good, who, law: v.id }).filter((e) => e.from >= 0).map((e) => {
    const own = v.released(who, good, d), theirs = v.released(e.from, good, d);
    return { get fills() { return { friend: c.first(e, 'from'), first: c.first(e, 'who'), item: things(c, e), day: c.day(refs[0], 'd'),
      total: c.words(theirs), count: c.words(own) }; },
      when: [is(own, '>=', 2), is(theirs, '>=', 2), is(minus(own, theirs), '!=', 0)],
        refs: [...refs, e, ...v.list('RELEASE', { who: e.from, good, d })] }; })),

  'release-on-repeal-gossip-08': released((v, good, c, is, { who, refs }) => { const n = v.released(who, good, [v.end, v.to]),
    asked = { asks: 'repeal', good, d: [v.start, v.end] };
    return { get fills() { return { first: c.first(who), count: c.words(n), item: things(c, refs[0]) }; },
      when: [is(n, '>=', 2), is(v.law({ op: 'repeal' }, 'count'), '>=', 1), is({ k: 'PETITION', where: { ...asked, who, answeredBy: v.id },
        get: 'count' }, '>=', 1),                                               // this law, not another about the same thing
        is({ k: 'PETITION', where: asked, get: 'distinct', of: 'who' }, '==', 1)],
          refs: [...refs, ...v.list('PETITION', { ...asked, who })] }; }),

  'release-on-repeal-gossip-09': bought((v, good, c, is, who) => { const n = v.source(who, good, 'bought', [v.start, v.end - 1]),
    why = v.why(who, good, ['buy', 'import', 'resell'], v.since),
    first = { k: 'SOURCE', where: { who, good, bought: [0.01, BIG], d: v.since }, get: 'first', of: 'd' };
    return { get fills() { return { first: c.first(who), count: c.words(n), item: things(c, v.list('SOURCE', { good, d: v.since })[0]),
      day: c.day(v.ended) }; },
      when: [v.thisWeek(), is(n, '>=', 3), is({ k: 'WHY', where: why, get: 'count' }, '>=', 1), v.onlyReason(),
        is(minus(first, { k: 'WHY', where: why, get: 'first', of: 'd' }), '>=', 0),               // none before there was that reason
        is(v.claimed(good, [0, v.to], 'n', who), '==', 0),
        is(minus(v.evening(who, good), n), '==', 0)],
      refs: v.list('WHY', why) }; }),

  // Here the law is the new bounty, begun this week, and the one that ended is another.
  'release-on-repeal-gossip-11': forGood((v, good, c, is) => { const old = v.list('LAW',
    { do: 'bounty', op: 'repeal', d: [0, v.start] }).filter((e) => e.law !== v.id).at(-1); if (!old) return [];
    const paid = { k: 'CLAIM', where: { law: old.law, act: 'surrender', good, d: [0, old.d - 1] }, get: 'count' };
    return pick(v, grouped(v.list('RELEASE', { good, d: old.d })), (x) => x.n,
      ({ who, refs }) => { const caught = v.source(who, good, 'caught'), n = v.released(who, good, old.d);
      return { get fills() { return { first: c.first(who), count: c.words(n), item: things(c, refs[0]), total: c.words(caught),
        day: c.day(v.began) }; },
        when: [...v.running(good), is(v.began, '>=', v.from), is(paid, '>=', 1), is(minus(v.began, field(old, 'd')), '>=', 7),
          is(n, '>=', 2), is(caught, '>=', 2),
          // "Back" means that nobody was paid for them in between.
          is({ k: 'CLAIM', where: { act: 'surrender', good, paid: PAID, d: [old.d, v.start - 1] }, get: 'count' }, '==', 0)], refs }; }); },
            wild),

  'release-on-repeal-gossip-12': ending((v, good, c, is) => pick(v, v.list('SALE',
    { made: good, d: v.end - 1 }).filter((e) => resident(e.buyer) && resident(e.seller) && e.n >= 2), (e) => e.n, (e) => {
    const cost = product(field(e, 'n'), field(e, 'price')), sum = c.ask(cost);
    return { get fills() { return { first: c.first(e, 'buyer'), count: c.words(field(e, 'n')), item: things(c, e, 'made'),
      cost: c.money(cost, SAY),
      day: c.day(e, 'd') }; },
      when: [...v.gone(good), v.thisWeek(), is(v.law({ op: 'repeal' }, 'last', 'd'), '==', e.d + 1), is(cost, '>=', 1),
        is({ k: 'MONEY', where: { who: e.seller, d: [v.end, v.to] }, get: 'min', of: 'coins' }, '>=', sum),
        is({ k: 'MONEY', where: { who: e.seller, d: v.to }, get: 'last', of: 'coins' }, '>=', sum)], refs: [e], people: [e.seller] }; })),

  'release-on-repeal-headline-01': ending((v, good, c, is) => { const freed = { k: 'RELEASE', where: { good, d: v.end } },
    n = v.released(null, good, v.end);
    // the first count after they were out
    const homes = { ...freed, get: 'distinct', of: 'home' }, before = v.looseAt(good, 'lawEnd'), after = v.loose(good, v.end + 1);
    return { get fills() { return { count: c.count(n), item: itemOf(v, good), total: c.count(homes), before: c.count(before),
      after: c.count(after) }; },
      when: [...v.gone(good), v.thisWeek(), is(n, '>=', 2), is(homes, '>=', 2),
        is({ ...freed, where: { ...freed.where, home: [-1, null] }, get: 'count' }, '==', 0), is(minus(after, before), '>=', 1)],
      refs: v.list('RELEASE', freed.where), score: c.ask(n) }; }, wild),

  'release-on-repeal-headline-03': ending((v, good, c, is) => { const last = [v.end - 7, v.end - 1], before = v.looseAt(good, 'lawEnd'),
    now = v.looseNow(good);
    const gain = { k: 'CLAIM', where: { law: v.id, d: last }, get: 'sum', of: 'paid' };
    return { get fills() { return { gain: c.money(gain), before: c.count(before), item: itemOf(v, good), after: c.count(now) }; },
      when: [...v.gone(good), is(v.ended, '<=', v.to - 7), is(v.began, '<=', v.end - 7),
        is(v.law({ op: ['suspend', 'resume'] }, 'count'), '==', 0), is(gain, '>=', 1),
        is(minus(now, before), '>=', 1), v.noneFreed(good), is({ k: 'SUPPER', where: { d: c.week }, get: 'distinct', of: 'd' }, '==', 7),
          is({ k: 'SUPPER', where: { d: c.week, ate: 0 }, get: 'count' }, '==', 0)],
      refs: [...v.list('LOOSE', { good, d: v.to, when: 'dawn' }), ...v.claims(good, last).slice(-20)], score: 1 }; }, wild),

  'release-on-repeal-caption-01': released((v, good, c, is, { who, d, refs }) => { const n = v.released(who, good, d);
    return { get fills() { return { day: c.day(v.ended), first: c.first(who), count: c.count(n), item: things(c, refs[0]) }; },
      when: [is(v.ended, '==', d), is(n, '>=', 2), ...v.allFreed(who, good, d, n)], refs }; }),

  'release-on-repeal-caption-02': released((v, good, c, is, { who, d, refs }) => { const last = v.end - 1, r = v.rate(good, last),
    n = v.released(who, good, d); if (!r) return null;
    return { get fills() { return { day: c.day(r.e, 'd'), first: c.first(who), count: c.count(n), item: things(c, refs[0]),
      gain: c.money(product(n, r.q)) }; },
      when: [is(v.ended, '==', d), ...r.when, ...v.flat(good, last, r), is(n, '>=', 2),
        is(minus(v.evening(who, good, last), n), '>=', 0)], refs }; }),

  'release-on-repeal-petition-02': released((v, good, c, is, { who, refs }) => { const n = v.released(who, good, [v.end, v.to]),
    now = v.looseNow(good);
    return { get fills() { return { after: c.words(now), item: things(c, refs[0]), count: c.words(n) }; },
      when: [is(n, '>=', 2), is(minus(now, n), '>=', 0), v.noneFreed(good),
        is({ k: 'LAW', where: { do: 'bounty', op: ENDED, d: [0, v.to] }, get: 'max',
        of: 'd' }, '==', v.end)], refs, people: [who] }; }, wild),
};
/** A line about a bounty that has ended. */
function ending(make, fits = () => true) { return forGood((v, good, c, is) => (v.end === null ? [] : make(v, good, c, is)), fits); }
/** One person's animals let go on one day of this week, after the end: x is { who, d, n, refs }. The first twelve, as in pick(). */
function released(make, fits = () => true) {
  return ending((v, good, c, is) => { const gone = v.gone(good), out = []; if (!gone.every(v.holds)) return out;
    for (const x of grouped(v.list('RELEASE', { good, d: [Math.max(v.from, v.end), v.to] })).sort((a, b) => b.n - a.n)) {
      for (const y of [make(v, good, c, is, x)].flat()) if (y?.when.every(v.holds)) out.push({ score: x.n, ...y,
        when: [...gone, ...y.when] });
      if (out.length >= 12) break; }
    return out; }, (g) => GOODS[g].live && fits(g)); }
/** One person who bought a lasting thing for a bounty now ended. Nobody need have been paid for it, so WHY says what the bounty was on. */
function bought(make) {
  return (c) => { if (!c.law || !c.week) return [];
    const v = lookAt(c); if (v.start === null || v.end === null) return [];
    const whys = v.list('WHY', { act: ['buy', 'import', 'resell'], law: v.id, change: null, d: v.since }).filter((e) => GOODS[e.good]
      && lasting(e.good));
    return [...new Map(whys.map((e) => [`${e.who} ${e.good}`, e])).values()].map((e) => { const x = make(v, e.good, c, c.is, e.who);
      return { score: 1, ...x, when: [c.does('bounty'), ...v.noneLeft(e.good), ...x.when] };
        }).filter((x) => x.when.every(v.holds)); }; }

// Bound and tested, but not printed: no second reader could sign them, for the reasons given. Taken out of the default export, which is all
// that the game reads. When the log can prove one, delete its entry here and sign it.
export const HELD = {
  'release-on-repeal-gossip-07': 'IDEA.from may be a neighbour who was only watched, and who got nobody into anything',
};
const signedOnly = (all) => Object.fromEntries(Object.entries(all).filter(([id]) => !HELD[id]));
/** Every line, those held back too. For the tests. */
export const EVERY = { ...breeding, ...importing, ...releasing };
export default signedOnly(EVERY);
