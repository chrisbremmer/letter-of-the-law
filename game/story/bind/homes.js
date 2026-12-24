// Binders for lab/writing/homes.json: sharing houses, moving house, and rent (CONTRACTS 8.3, tests/tale/BINDERS.md).
// Read by story/paper.js, and by the clerk for the lines about a draft. Each function returns every way its line is true that week.
//
// WHERE THE FACTS COME FROM
//   HOUSE is written only when a house changes, so a house today is its last HOUSE up to that day: `town(c, day)`.
//   Its `folk` is a list, and log.ask() cannot measure a list. `heads(e)` asks after each person in it and adds up the answers.
//   LAW.amounts is a list too. `figure()` reads it only when it holds the one amount of the rule, in engine coins, and asks for the sum of
//   that single record. log.ask() has no better question for a list; the answer comes as text ("010") and prints as the figure it is.
//   What a rule covers (a house, a street, rent) is in the LawRecord, as it stood that week. That it was in force comes from the log.
//   A tax in coins that has to be reckoned with is read from LEDGER: somebody who paid exactly the tax that week.
//   That the people of a house share its tax and its fine evenly is in no record. game/sim/homes.js, callAtHomes(), does it.
//   RENT is read as one row for each payer, holding that payer's own part of what was asked and paid.
//   A law of several rules gives no line: WHY, FINE, LEDGER and INSPECT name the law, never the rule.
//   A line that counts houses, or says "every", first asks whether each home of STREET has a HOUSE: `counted()`.
//
// Nine lines are not here, because no record can prove them: see DROPPED at the end.
import { SPOTS } from '../../sim/data.js';
import { money } from '../text.js';

// ---- the law --------------------------------------------------------------------------------------------------------
const COINS = { coin: 2, sixpence: 1 };                                          // engine coins, sixpence each
const LIVE = { cod_row: [1], net_lane: [2], hook_street: [3], well_lane: [4], bell_street: [5], chapel_rise: [6], hill: [5, 6] };
const cash = (r) => Boolean(COINS[r.amt?.unit]) && !r.amt.of && !r.amt.good && [undefined, 'week', 'person'].includes(r.amt.per);
/** Whom one amount is for. "Each street" and "each person" are other laws than "each house". */
const each = (r, ...ok) => [undefined, ...ok].includes(r.amt?.each);
const coins = (r) => r.amt.n * COINS[r.amt.unit];
/** No exceptions, no hours, nobody singled out. `who`: the one word for people that changes nothing. */
const plain = (r, who = 'everyone') => !['is', 'unless', 'if', 'after', 'when', 'that', 'for', 'about'].some((k) => r[k])
    && (!r.to || (r.do === 'tax' ? ['town'] : ['tenant', 'everyone']).includes(r.to.join()))
        && (!r.who || [who, 'everyone'].includes(r.who.join()));
const anywhere = (r) => !r.at || r.at.join() === 'town';
const byHouse = (r) => r.amt?.each === 'household' || r.who?.join() === 'household';
const streetsOf = (r) => (r.at ?? []).flatMap((w) => LIVE[w] ?? [null]);

const houseTax = (r) => r.do === 'tax' && r.act === 'live' && cash(r) && plain(r, 'household') && anywhere(r) && byHouse(r)
    && each(r, 'household') && r.amt.per !== 'person';
const limit = (r) => r.do === 'cap' && r.act === 'live' && r.amt?.unit === 'person' && !r.amt.per && each(r, 'household')
    && plain(r, 'household') && anywhere(r);
/** A tax that begins with the second person under a roof. */
const sharingTax = (r) => r.do === 'tax' && r.act === 'live' && cash(r) && anywhere(r) && plain({ ...r, if: null }) && r.if?.length === 1
  && each(r, 'household', 'person') && r.if[0].k === 'qty' && !['obj', 'of', 'per'].some((k) => r.if[0][k])
      && ((r.if[0].op === 'gt' && r.if[0].n === 1) || (r.if[0].op === 'gte' && r.if[0].n === 2));
const crowding = (r) => houseTax(r) || limit(r) || sharingTax(r);
/** A tax on living in one part of town. */
const areaTax = (r) => r.do === 'tax' && r.act === 'live' && cash(r) && plain(r, 'household') && streetsOf(r).length > 0
    && !streetsOf(r).includes(null) && each(r, 'household', 'person') && !(byHouse(r) && r.amt.per === 'person');
/** The same on one street, so that the place can be printed, and by the head. */
const streetTax = (r) => areaTax(r) && streetsOf(r).length === 1 && !byHouse(r);
const rentCap = (r) => r.do === 'cap' && r.act === 'rent' && cash(r) && r.amt.per !== 'person' && each(r) && plain(r) && anywhere(r)
    && (!r.obj || r.obj === 'house');

/** The rules as they stood in the week the line is about. The book knows only today, and keeps what was changed since. */
function rulesOf(c) {
  const week = c.ask({ get: 'term', where: { d: c.week[1] }, of: 'week' }), past = c.law.history ?? [];
  const later = past.find((h) => h.week > week), now = later ? later.oldRules : c.law.rules;
  return now?.length ? now : past.findLast((h) => h.week <= week && h.oldRules?.length)?.oldRules ?? [];
}
const lawLast = (c, of) => ({ k: 'LAW', where: { law: c.law.id, d: [0, c.week[1]] }, get: 'last', of });
const began = (c) => ({ k: 'LAW', where: { law: c.law.id, op: 'start', d: [0, c.week[1]] }, get: 'last', of: 'd' });
/** The law was in force at the end of the week. */
const stands = (c, r) => [c.does(r.do), ...['repeal', 'expire', 'suspend'].map((op) => c.is(lawLast(c, 'op'), '!=', op))];
const repealed = (c, r) => [c.does(r.do), c.is(lawLast(c, 'op'), '==', 'repeal')];
/** The law has been the same, without a break, since it began. For whatever is said of more than this week. */
const whole = (state) => (c, r) => [...state(c, r),
  c.is({ k: 'LAW', where: { law: c.law.id, op: ['amend', 'exempt', 'suspend', 'resume'], d: [0, c.week[1]] }, get: 'count' }, '==', 0)];
const binding = (state) => (test, make) => (c) => {
  if (!c.law || !c.week) return [];
  const [rule, ...more] = rulesOf(c); if (!rule || more.length || !test(rule)) return [];
  const always = state(c, rule); if (!always.every(c.holds)) return [];
  return make(c, rule).filter(Boolean).map((x) => ({ ...x, when: [...always, ...x.when] })).filter((x) => x.when.every(c.holds)); };
/** While such a law stands; the same, unchanged since it began; and once it is repealed. make gives candidates, or null for none. */
const under = binding(stands), since = binding(whole(stands)), after = binding(whole(repealed));

/** While the player writes: such a rule is on the sheet, the log has that very text as DRAFT, and there is no such law yet. */
const drafting = (test, make) => (c) => {
  const rule = c.law && c.week && c.law.rules.length === 1 && c.law.rules.find(test), draft = rule && c.all('DRAFT', { d: c.week }).at(-1);
  if (!draft || !(draft.d > 0)) return [];
  const always = [c.is(field(draft, 'typed'), '==', c.law.typed), c.is({ k: 'LAW', where: { law: c.law.id ?? '' }, get: 'count' }, '==',
      0)];
  return make(c, rule, draft).map((x) => ({ ...x, when: [...always, ...x.when] })).filter((x) => x.when.every(c.holds)); };

/** The one amount a law or a draft sets, from its own record: { q, when }, or null. n is that amount in the engine's measure. */
function figure(c, n, from = 'LAW') {
  const where = from === 'LAW' ? { law: c.law.id, op: ['start', 'amend'], d: [0, c.week[1]] } : { d: c.week };
  const e = c.all(from, where).at(-1); if (e?.amounts?.length !== 1 || e.amounts[0] !== n) return null;
  return { e, q: { k: from, where: { id: e.id }, get: 'sum', of: 'amounts' },
      when: [c.is({ k: from, where: { id: e.id }, get: 'last', of: 'amounts' }, 'has', n)] };
}
const minus = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b }), over = (a, b) => ({ get: 'over', a, b });
const negative = (q) => minus(q, plus(q, q));
/** Somebody who paid exactly one tax that week. LEDGER has it below zero. tax: the same as a sum to print. */
function onePaid(c, n) {
  const e = c.all('LEDGER', { law: c.law.id, d: c.week }).find((x) => x.sum === -n); if (!e) return null;
  const q = field(e, 'sum'); return { q, tax: negative(q), when: [c.is(q, '==', -n)] };
}
const field = (e, of) => ({ k: e.k, where: { id: e.id }, get: 'last', of });

// ---- houses and people ----------------------------------------------------------------------------------------------
/** Every house as it stood on a day: home -> its last HOUSE. */
const town = (c, day) => new Map(c.all('HOUSE', { d: [0, day] }).filter((e) => e.home !== undefined).map((e) => [e.home, e]));
const now = (c) => town(c, c.week[1]);
const stood = (c, e, day = c.week[1]) => c.is({ k: 'HOUSE', where: { home: e.home, d: [0, day] }, get: 'last' }, '==', `E${e.id}`);
const total = (qs) => (qs.length < 2 ? qs[0] : plus(total(qs.slice(0, qs.length >> 1)), total(qs.slice(qs.length >> 1))));
/** How many people were in these houses. Each of them is asked for by id. */
const heads = (...es) => total(es.flatMap((e) => e.folk.map((p) => ({ k: 'HOUSE', where: { id: e.id, folk: p }, get: 'count' }))));
/** Every home of the town has been written down by that day, so that a count of houses is a count of all of them. */
function counted(c, day = c.week[1]) {
  const homes = (k, where = {}) => ({ k, where, get: 'distinct', of: 'home' });
  return [c.is(homes('STREET'), '>', 0), c.is(minus(homes('STREET'), homes('HOUSE', { d: [0, day] })), '==', 0)];
}
const inside = (c, e, p) => c.is(field(e, 'folk'), 'has', p);
/** Whose house it is: the owner's, if the owner lives there, else that of whoever has lived in it longest. */
const hostOf = (e) => (e.folk.includes(e.owner) ? e.owner : e.folk[0]);
/** The same people as then, and nobody else. */
const sameFolk = (c, then, e) => [stood(c, e), ...then.folk.map((p) => inside(c, e, p)), c.is(minus(heads(e), heads(then)), '==', 0)];
const others = (e, ...who) => e.folk.filter((p) => !who.includes(p));
const owned = (homes, who) => ({ k: 'HOUSE', where: { id: [...homes.values()].map((e) => e.id), owner: who }, get: 'distinct',
    of: 'home' });
/** Nobody's house has this person in it now. */
const outside = (c, p) => c.is({ k: 'HOUSE', where: { id: [...now(c).values()].map((e) => e.id), folk: p }, get: 'count' }, '==', 0);
const role = (c, who, word) => c.is({ get: 'person', where: { who }, of: 'role' }, '==', word);
/** The homes on each side of this one in its row. */
const beside = (c, home) => [...c.all('STREET', { home }).map((e) => e.next).filter((x) => x >= 0),
    ...c.all('STREET', { next: home }).map((e) => e.home)];
const neighbours = (c, a, b) => c.is(plus({ k: 'STREET', where: { home: a, next: b }, get: 'count' },
    { k: 'STREET', where: { home: b, next: a }, get: 'count' }), '>=', 1);
const spotsOf = (streets) => streets.flatMap((s) => (s === 3 ? [3, 18] : [s]));                    // the arch is under Hook Street
const placeOf = (c, spot) => c.place({ get: 'place', where: { spot } }, { at: true });

/** That this law is why somebody moved. One move that day, so that it is this one. */
const because = (c, m) => [c.is({ k: 'WHY', where: { who: m.who, act: 'rehouse', law: c.law.id, change: null, d: m.d }, get: 'count' },
    '>=', 1),
  c.is({ k: 'MOVE', where: { who: m.who, d: m.d }, get: 'count' }, '==', 1)];
/** Those moves from one house to another that this law caused, in these days. */
const moved = (c, days = c.week, where = {}) => c.all('MOVE', { ...where, d: days })
  .filter((m) => m.from >= 0 && m.to >= 0 && m.from !== m.to && because(c, m).every(c.holds));
/** It was the last time they moved, so they are where it took them. */
const settled = (c, m) => c.is({ k: 'MOVE', where: { who: m.who, d: [0, c.week[1]] }, get: 'last' }, '==', `E${m.id}`);
const sinceBegan = (c) => [c.ask(began(c)), c.week[1]];
const was = (c, m, p) => c.is(field(m, 'already'), 'has', p);
/** Beasts somebody moved with: two or more of a kind at the last count of that day, and no fewer the evening before. */
const BEASTS = ['rat', 'cat', 'pig', 'hen', 'goose'];
function beasts(c, who, d) {
  const q = (good, day = d) => ({ k: 'HOLD', where: { who, good, d: day }, get: 'last', of: 'n' });
  const brought = (good) => c.is(minus(q(good, d - 1), q(good)), '>=', 0);
  return BEASTS.map((good) => ({ good, n: c.ask(q(good)) })).filter((x) => x.n >= 2 && c.holds(brought(x.good))).sort((a, b) => b.n - a.n)
    .map((x) => ({ ...x, item: c.count(q(x.good), { good: x.good }), when: [c.is(q(x.good), '>=', 2), brought(x.good)] }))[0] ?? null;
}
/** No other law that stands does any of these. The log cannot say what a limit is on, so every limit counts as one on houses. */
const unbound = (c, stops) => [...new Map(c.all('LAW', { d: [0, c.week[1]] }).map((e) => [e.law, e])).values()]
  .filter((e) => !['repeal', 'expire', 'suspend'].includes(e.op)).flatMap((e) => [c.is(field(e, 'do'), '!=', null),
    ...stops.map((k) => c.is({ k: 'LAW', where: { id: e.id, do: k }, get: 'count' }, '==', 0))]);
/** Houses whose owner moved out because of this law and left them to the lodger. */
const handedOver = (c) => moved(c).flatMap((m) => {
  const before = town(c, m.d - 1).get(m.from), then = town(c, m.d).get(m.from), e = now(c).get(m.from), friend = then?.owner;
  if (friend === m.who || !before?.folk.includes(m.who) || !before.folk.includes(friend) || !e) return [];
  return [{ m, e, friend, when: [...because(c, m), stood(c, before, m.d - 1), c.is(field(before, 'owner'), '==', m.who),
      inside(c, before, m.who),
    inside(c, before, friend), c.is(field(then, 'd'), '==', m.d), c.is(field(then, 'owner'), '==', friend),
        c.is(field(e, 'owner'), '==', friend),
    inside(c, e, friend), c.is({ k: 'HOUSE', where: { id: e.id, folk: m.who }, get: 'count' }, '==', 0)] }]; });

// ---- rent -----------------------------------------------------------------------------------------------------------
const rentOn = (r, of) => ({ k: 'RENT', where: { home: r.home, d: r.d }, get: 'sum', of });
/** What was asked was paid, no more and no less: no arrears in the figure. */
const inFull = (c, r) => c.is(minus(rentOn(r, 'paid'), rentOn(r, 'asked')), '==', 0);
/** The house as it was on the day of this rent. */
const let_ = (c, r) => town(c, r.d).get(r.home);
/** What the payer paid was the payer's own: as many payers that day as people in the house. */
const own = (c, r) => { const e = let_(c, r); return e?.folk.includes(r.payer) ? [stood(c, e, r.d), inside(c, e, r.payer),
  c.is(minus({ k: 'RENT', where: { home: r.home, d: r.d }, get: 'count' }, heads(e)), '==', 0)] : null; };
/** The same, and alone in the house: then a limit on the rent of a house is a limit on this rent. */
const alone = (c, r) => { const e = let_(c, r), w = own(c, r); return w && [...w, c.is(heads(e), '==', 1)]; };
const last = (c, where) => c.all('RENT', where).at(-1);
/** The landlord did this with rooms because of this law, by the day it is said to have happened. */
const scheme = (c, lord, act, day) => c.is({ k: 'WHY', where: { who: lord, act, good: 'lodging', law: c.law.id, change: null,
    d: [c.ask(began(c)), day] },
  get: 'count' }, '>=', 1);
/**
 * Houses that a landlord closed because of this law, with people in them. The rent man closes a house by day, and HOUSE says so next
 * morning.
 * WHY names the landlord and not the house, so there must be a WHY, of the day before, for every house of theirs shut that morning.
 */
function closed(c, days = sinceBegan(c)) {
  const seen = new Map(), out = [];
  for (const e of c.all('HOUSE', { d: [0, days[1]] })) {
    const before = seen.get(e.home); if (e.home === undefined) continue; seen.set(e.home, e);
    if (e.shut && !e.folk.length && before?.folk.length && !before.shut && before.owner === e.owner
        && !before.folk.includes(e.owner)) out.push({ lord: e.owner, home: e.home, e, before });
  }
  return out.flatMap((x) => {
    const why = c.all('WHY', { who: x.lord, act: 'vacate', law: c.law.id, change: null, d: x.e.d - 1 }).at(-1);
    if (!why || why.d < days[0]) return [];
    const same = out.filter((y) => y.lord === x.lord && y.e.d === x.e.d).length;
    return [{ ...x, why, when: [c.is({ k: 'WHY', where: { who: x.lord, act: 'vacate', law: c.law.id, change: null, d: why.d },
        get: 'count' }, '>=', same),
      c.is(field(x.before, 'owner'), '==', x.lord), c.is(heads(x.before), '>=', 1), c.is(field(x.e, 'shut'), '==', true),
          c.is(field(x.e, 'empty'), '==', true)] }]; });
}
/** Closed, empty ever since, and everybody who lived there has a roof. */
const emptied = (c, days) => { const homes = now(c); return closed(c, days).flatMap((x) => {
  const e = homes.get(x.home), roofs = x.before.folk.map((p) => [p, [...homes.values()].find((h) => h.folk.includes(p))]);
  if (roofs.some(([, h]) => !h)) return [];
  const rows = { k: 'HOUSE', where: { home: x.home, d: [x.e.d, c.week[1]] }, get: 'count' };
  return [{ ...x, when: [...x.when, stood(c, e), c.is(field(e, 'empty'), '==', true),
      c.is(minus(rows, { ...rows, where: { ...rows.where, empty: true } }), '==', 0),
      ...roofs.flatMap(([p, h]) => [stood(c, h), inside(c, h, p)])] }]; }); };

// ---- crowding -------------------------------------------------------------------------------------------------------
/** Occupied houses with more people than beds. */
const full = (c) => [...now(c).values()].filter((e) => e.folk.length > e.beds && e.beds >= 2)
  .map((e) => ({ e, host: hostOf(e), when: [stood(c, e), inside(c, e, hostOf(e)), c.is(minus(heads(e), field(e, 'beds')), '>', 0)] }));

const crowdingLines = {
  'crowding-gossip-01': under(houseTax, (c, rule) => { const paid = onePaid(c, coins(rule)); if (!paid) return [];
    return full(c).flatMap(({ e, host, when }) => others(e, host).map((speaker) => ({
      fills: { gain: c.money(minus(over(paid.q, heads(e)), paid.q)), name: c.name(host), count: c.words(heads(e)),
          total: c.words(field(e, 'beds')) },
      when: [...paid.when, ...when, inside(c, e, speaker)],                      // a whole tax, less a share of one
      refs: [e], people: [speaker], score: e.folk.length }))); }),

  'crowding-gossip-02': under(houseTax, (c) => { const homes = now(c), all = moved(c);
    return all.flatMap((m) => all.filter((f) => f.to === m.to && f.d < m.d && f.who !== m.who
        && m.already?.includes(f.who)).map((f) => { const e = homes.get(m.to);
      return e && { fills: { name: c.name(m.who), trade: c.role(m.who), friend: c.first(f.who), day: c.day(f, 'd') },
        when: [...because(c, m), ...because(c, f), was(c, m, f.who), c.is(field(m, 'to'), '==', f.to), stood(c, e), inside(c, e, m.who),
            inside(c, e, f.who), settled(c, m), settled(c, f)],
        refs: [m, f], score: 1 }; })); }),

  'crowding-gossip-05': under(houseTax, (c, rule) => { const homes = now(c), paid = onePaid(c, coins(rule)); if (!paid) return [];
    return [...homes.values()].filter((e) => e.folk.length >= 3).flatMap((e) => { const next = beside(c, e.home).map((h) => homes.get(h)),
        x = next[0];
      if (!next.length || next.some((y) => !y || y.folk.length)) return [];      // "nobody next door", on either side
      const free = next.flatMap((y) => [neighbours(c, e.home, y.home), stood(c, y), c.is(field(y, 'empty'), '==', true)]);
      return e.folk.map((speaker) => ({ fills: { count: c.words(heads(e)), cost: c.money(minus(field(x, 'ask'), paid.q)) },
        when: [...paid.when, stood(c, e), inside(c, e, speaker), c.is(heads(e), '>=', 3), ...free, c.is(field(x, 'shut'), '==', false),
          c.is(field(x, 'burnt'), '==', false), c.is(field(x, 'ask'), '>', 0), c.is(field(x, 'owner'), '>=', 0),
          // nobody pays rent to themselves
          ...e.folk.map((p) => c.is(field(x, 'owner'), '!=', p)), ...unbound(c, ['cap', 'floor', 'ban'])],
        refs: [e, x], people: [speaker], score: e.folk.length })); }); }),

  'crowding-gossip-11': under(houseTax, (c) => { const homes = now(c);
    return moved(c).flatMap((m) => { const e = homes.get(m.to), b = beasts(c, m.who, m.d);
    return !e || !b ? [] : (m.already ?? []).filter((p) => e.folk.includes(p)).map((speaker) => ({
      fills: { name: c.name(m.who), day: c.day(m, 'd'), first: c.first(m.who), item: b.item },
      when: [...because(c, m), was(c, m, speaker), stood(c, e), inside(c, e, speaker), inside(c, e, m.who), ...b.when], refs: [m, e],
          people: [speaker], score: b.n })); }); }),

  'crowding-gossip-15': under(limit, (c, rule) => { const homes = now(c); return c.all('FINE', { law: c.law.id, d: c.week }).map((f) => {
    const then = [...town(c, f.d).values()].find((e) => e.folk.includes(f.who)), e = then && homes.get(then.home),
        fine = lawLast(c, 'fine');
    if (!e?.folk.length) return null; const host = hostOf(e);
    return { fills: { fine: c.money(fine), count: c.words(heads(e)), name: c.name(host),
        after: c.money(over(field(f, 'paid'), heads(then))) },
      when: [c.is(field(f, 'sum'), '==', c.ask(fine)), c.is(field(f, 'paid'), '==', f.sum), stood(c, then, f.d), inside(c, then, f.who),
          c.is(heads(then), '>=', 2), c.is(heads(then), '>', rule.amt.n),
        ...sameFolk(c, then, e), inside(c, e, host)],
      refs: [f, e], people: then.folk, score: e.folk.length }; }); }),

  'crowding-gossip-17': under(houseTax, (c) => { const all = moved(c); return all.flatMap((m) => all
    .filter((f) => f.who !== m.who && f.from === m.to && f.d > m.d && m.already?.includes(f.who) && f.already?.length
        && !f.already.includes(m.who)).map((f) => ({
      fills: { name: c.name(f.who), day: c.day(f, 'd'), first: c.first(f.who) },
      when: [...because(c, m), was(c, m, f.who), ...because(c, f), c.is(field(f, 'from'), '==', m.to), was(c, f, f.already[0]),
        c.is({ k: 'MOVE', where: { id: f.id, already: m.who }, get: 'count' }, '==', 0)],                       // "somebody else"
      refs: [f, m], people: [m.who], score: f.d - m.d }))); }),

  'crowding-gossip-18': since(houseTax, (c, rule) => { const homes = now(c), paid = onePaid(c, coins(rule)); if (!paid) return [];
    return moved(c, sinceBegan(c)).flatMap((m) => { const e = homes.get(m.to), old = town(c, m.d - 1).get(m.from),
        then = town(c, m.d).get(m.to);
      const r = last(c, { home: m.to, d: [0, m.d - 1] }), paying = r && let_(c, r);                     // the last they paid, in any form
      if (!e || !old?.folk.includes(m.who) || !then || !paying) return [];
      const saves = minus(over(paid.q, heads(e)), over(paid.q, heads(old)));     // a share of the tax there, less a share of it here
      return others(e, m.who).filter((p) => then.folk.includes(p) && paying.folk.includes(p)).map((speaker) => ({
        fills: { name: c.name(m.who), gain: c.money(saves), before: c.money(rentOn(r, 'paid')) },
        when: [...because(c, m), ...paid.when, c.is(field(then, 'owner'), '==', m.who), c.is(field(e, 'owner'), '==', m.who), stood(c, e),
            inside(c, e, m.who),
          inside(c, e, speaker), inside(c, then, speaker), was(c, m, speaker), stood(c, paying, r.d), inside(c, paying, speaker),
          c.is(field(r, 'form'), '==', 'rent'), c.is(field(r, 'landlord'), '==', m.who), stood(c, old, m.d - 1), c.is(saves, '>', 0),
              c.is(field(r, 'd'), '>=', m.d - 7),
              c.is(rentOn(r, 'paid'), '>', 0), inFull(c, r),
          c.is(field(m, 'd'), '<=', c.week[1] - 6),                              // a week has gone by, and with it a rent day
          c.is({ k: 'RENT', where: { home: m.to, d: [m.d, c.week[1]] }, get: 'count' }, '==', 0)],
        refs: [m, r], people: [speaker], score: 2 })); }); }),

  'crowding-headline-01': since(houseTax, (c) => { const start = c.ask(began(c)), lived = (homes) => ({ k: 'HOUSE',
    where: { id: [...homes.values()].filter((e) => e.folk.length).map((e) => e.id) }, get: 'distinct', of: 'home' });
    if (!(start > 0)) return [];
    // MONEY has a row for everybody in town, each breakfast. Those who were there on the first day are looked for by name on the last.
    const all = [...new Set(c.all('MONEY', { d: start }).map((x) => x.who))];
    const before = lived(town(c, start - 1)), later = lived(now(c)), people = (d) => ({ k: 'MONEY', where: { d, who: all },
        get: 'distinct', of: 'who' });
    return [{ fills: { after: c.count(later), day: c.day(began(c)), before: c.count(before) },
      when: [...counted(c, start - 1), c.is(later, '>=', 2), c.is(over(later, before), '<=', 0.75), c.is(people(start), '>', 0),
        c.is(minus(people(c.week[1]), people(start)), '==', 0)],
      refs: c.all('LAW', { law: c.law.id, op: 'start' }), score: 1 }]; }),

  'crowding-headline-03': under(limit, (c, rule) => { const homes = [...now(c).values()],
        full_ = homes.filter((e) => e.folk.length > rule.amt.n), e = full_[0];
    const most = figure(c, rule.amt.n); if (full_.length !== 1 || !most) return [];
    return c.all('FINE', { law: c.law.id, d: c.week }).filter((f) => e.folk.includes(f.by) && e.folk.includes(f.who)).map((f) => {
      const then = town(c, f.d).get(e.home); if (!then?.folk.includes(f.by) || !then.folk.includes(f.who)) return null;
      return { fills: { count: c.count(heads(e)), name: c.name(f.by), fine: c.money(f, 'sum'),
          cost: c.money(over(field(f, 'paid'), heads(then))) },
        when: [...most.when, ...counted(c), role(c, f.by, 'constable'), stood(c, then, f.d), ...sameFolk(c, then, e),
            inside(c, then, f.who),
            inside(c, then, f.by),
          c.is(field(f, 'paid'), '==', f.sum), c.is(field(f, 'sum'), '>', 0), c.is(heads(e), '>', rule.amt.n),
          ...homes.filter((x) => x !== e && x.folk.length).map((x) => c.is(heads(x), '<=', rule.amt.n))],      // "all houses but one"
        refs: [f, e], people: e.folk, score: 3 }; }); }),

  'crowding-headline-07': since(sharingTax, (c) => { const start = c.ask(began(c)); if (!(start > 0)) return [];
    const single = (homes) => [...homes.values()].filter((e) => e.folk.length === 1), before = single(town(c, start - 1)),
        here = single(now(c));
    const n = (list) => ({ k: 'HOUSE', where: { id: list.map((e) => e.id) }, get: 'distinct', of: 'home' }),
        most = Math.max(0, ...here.map((e) => e.beds));
    return here.filter((e) => e.beds === most).map((e) => ({
      fills: { count: c.count(n(here)), before: c.count(n(before)), name: c.name(e.folk[0]), trade: c.role(e.folk[0]),
          total: c.count(field(e, 'beds')) },
      when: [...counted(c, start - 1), c.is(n(before), '>=', 2), c.is(over(n(here), n(before)), '>=', 1.5), stood(c, e),
          inside(c, e, e.folk[0]),
          c.is(heads(e), '==', 1),
        c.is(field(e, 'beds'), '>=', 3), c.is({ k: 'HOUSE', where: { id: here.map((x) => x.id) }, get: 'max', of: 'beds' }, '==', most)],
      refs: [e, ...c.all('LAW', { law: c.law.id, op: 'start' })], score: 1 })); }),

  'crowding-caption-01': under(houseTax, (c) => full(c).map(({ e, host, when }) => ({
    fills: { name: c.name(host), count: c.count(heads(e)), total: c.count(field(e, 'beds')) }, when, refs: [e], score: e.folk.length }))),

  'crowding-caption-02': under(crowding, (c) => { const homes = now(c); return moved(c).flatMap((m) => { const e = homes.get(m.to);
    if (!e || !e.folk.includes(e.owner)) return [];
    return [{ fills: { name: c.name(m.who), total: c.count(owned(homes, m.who)), friend: c.name(e.owner) },
      when: [...because(c, m), ...counted(c), c.is(owned(homes, m.who), '>=', 2), role(c, m.who, 'landlord'), stood(c, e),
          inside(c, e, m.who),
          inside(c, e, e.owner), was(c, m, e.owner),
        c.is(field(e, 'owner'), '!=', m.who)], refs: [m, e], score: c.ask(owned(homes, m.who)) }]; }); }),

  'crowding-caption-05': under(crowding, (c) => handedOver(c).map(({ m, e, friend, when }) => ({
    fills: { friend: c.name(friend), day: c.day(m, 'd') }, when, refs: [e, m], people: [m.who], score: 2 }))),

  'crowding-caption-06': after(crowding, (c) => { const ended = lawLast(c, 'd');
    return [...now(c).values()].filter((e) => e.folk.length >= 3).flatMap((e) => {
    const came = e.folk.map((p) => c.all('MOVE', { who: p, d: [0, c.week[1]] }).at(-1));
    if (came.some((m) => !m || m.to !== e.home || m.from < 0)) return [];
    return [{ fills: { day: c.day(ended), count: c.count(heads(e)) },
      when: [c.is(ended, '>=', c.week[0]), stood(c, e), c.is(heads(e), '>=', 3),
          ...came.flatMap((m) => [...because(c, m), c.is(field(m, 'to'), '==', e.home)])],
      refs: [e, ...came], people: e.folk, score: e.folk.length }]; }); }),

  'crowding-petition-01': under(houseTax, (c, rule) => { const homes = [...now(c).values()],
        most = Math.max(...homes.map((e) => e.folk.length));
    if (most < 3) return [];
    const big = homes.filter((e) => e.folk.length === most);
        return homes.filter((e) => e.folk.length === 1).map((mine, i) => { const e = big[i % big.length], host = hostOf(e);
      return { fills: { friend: c.name(host), count: c.words(heads(e)), after: c.words(minus(heads(e), heads(mine))) },
        when: [stood(c, e), inside(c, e, host), c.is(heads(e), '>=', 3), stood(c, mine), c.is(heads(mine), '==', 1),
          // "all of mine"
          c.is({ k: 'LEDGER', where: { who: mine.folk[0], law: c.law.id, d: c.week }, get: 'sum', of: 'sum' }, '==', -coins(rule))],
        refs: [mine, e], people: [mine.folk[0]], score: most }; }); }),

  'crowding-petition-02': under(limit, (c, rule) => { const homes = town(c, c.week[0]), late = now(c), most = figure(c, rule.amt.n);
    if (!most) return [];
    return c.all('INSPECT', { law: c.law.id, d: [c.week[0] + 1, c.week[1]] }).flatMap((x) => { const e = homes.get(x.home);
    return !e ? [] : e.folk.map((me) => ({
      fills: { total: c.words(most.q), count: c.words(heads(e)), day: c.day(x, 'd') },
      when: [...most.when, stood(c, e, c.week[0]), inside(c, e, me), c.is(heads(e), '>', rule.amt.n),
          ...sameFolk(c, e, late.get(e.home)), c.is(field(x, 'home'), '==', e.home)],                        // "we are", all that week
      refs: [x, e], people: [me], score: e.folk.length })); }); }),

  'crowding-petition-03': under(houseTax, (c) => handedOver(c).map(({ m, e, friend, when }) => ({
    fills: { day: c.day(m, 'd'), friend: c.name(friend) }, when, refs: [m, e], people: [m.who], score: 3 }))),

  'crowding-petition-05': under(sharingTax, (c) => { const homes = now(c);
    return moved(c).filter((m) => beside(c, m.from).includes(m.to)).flatMap((m) => {
    const old = homes.get(m.from), here = homes.get(m.to), past = c.all('HOUSE', { home: m.from, d: [0, m.d - 1] });
    if (!old || !here) return [];
    return old.folk.flatMap((friend) => { const gap = past.findLastIndex((e) => !e.folk.includes(friend) || !e.folk.includes(m.who)),
        first = past[gap + 1];
      if (!first) return [];
      // then the weeks of the term would be one more than the weeks they had
      if (m.d % 7 < first.d % 7) return [];
      const weekOf = (d) => ({ get: 'term', where: { d }, of: 'week' });
      const days = { home: m.from, d: [first.d, m.d - 1] }, rows = { k: 'HOUSE', where: days, get: 'count' },
          span = minus(field(m, 'd'), field(first, 'd'));
      const both = [friend, m.who].map((p) => c.is(minus(rows, { ...rows, where: { ...days, folk: p } }), '==', 0));
      return [{ fills: { friend: c.name(friend), weeks: c.weeks(minus(weekOf(m.d), weekOf(first.d))) },
        when: [...because(c, m), ...both, c.is(span, '>=', 14), stood(c, old), inside(c, old, friend), stood(c, here),
            inside(c, here, m.who),
          neighbours(c, m.from, m.to)], refs: [m, first], people: [m.who], score: 2 }]; }); }); }),

  'crowding-clerk-01': drafting(houseTax, (c, rule, draft) => { const homes = [...town(c, draft.d - 1).values()],
        cost = figure(c, coins(rule), 'DRAFT');
    const lone = homes.find((e) => e.folk.length === 1), big = homes.reduce((a, e) => (e.folk.length > (a?.folk.length ?? 0) ? e : a),
        null);
    if (!cost || !lone || !(big.folk.length >= 3)) return [];
    return [{ fills: { cost: c.money(cost.q), count: c.count(heads(big)) }, refs: [big, lone, draft], score: big.folk.length,
      when: [...cost.when, ...counted(c, draft.d - 1), stood(c, lone, draft.d - 1), c.is(heads(lone), '==', 1), stood(c, big, draft.d - 1),
          c.is(heads(big), '>=', 3)] }]; }),

  'crowding-clerk-02': drafting(limit, (c, rule, draft) => { const over_ = [...town(c,
        draft.d - 1).values()].filter((e) => e.folk.length > rule.amt.n);
    const most = figure(c, rule.amt.n, 'DRAFT'), n = { k: 'HOUSE', where: { id: over_.map((e) => e.id) }, get: 'distinct', of: 'home' };
    if (!most || rule.who) return [];
    return [{ fills: { count: c.count(n), total: c.count(most.q) }, refs: [...over_, draft], score: over_.length,
      when: [...most.when, ...counted(c, draft.d - 1), c.is(n, '>=', 2), ...over_.map((e) => c.is(heads(e), '>', rule.amt.n))] }]; }),

  'crowding-clerk-03': drafting(limit, (c, rule, draft) => { const most = figure(c, rule.amt.n, 'DRAFT'); if (!most) return [];
    return [...town(c, draft.d - 1).values()].flatMap((e) => e.folk.filter((p) => c.holds(role(c, p, 'constable'))).map((wilf) => ({
      fills: { count: c.count(heads(e)), total: c.count(most.q) }, refs: [e, draft], people: [wilf], score: e.folk.length,
      when: [...most.when, role(c, wilf, 'constable'), stood(c, e, draft.d - 1), inside(c, e, wilf), c.is(heads(e), '>', rule.amt.n)] })));
      }),

  'crowding-notice-02': under(houseTax, (c, rule) => { const paid = onePaid(c, coins(rule)); if (!paid) return [];
    return full(c).map(({ e, host, when }) => ({ fills: { cost: c.money(paid.tax), count: c.count(heads(e)),
        total: c.count(field(e, 'beds')), name: c.name(host) },
      when: [...paid.when, ...when, ...unbound(c, ['cap', 'ban', 'ration', 'license'])], refs: [e], people: e.folk,
          score: e.folk.length })); }),
};

// ---- moving house ---------------------------------------------------------------------------------------------------
/** People this law moved off its streets and onto others, in these days. */
const fled = (c, rule, days = c.week) => { const taxed = spotsOf(streetsOf(rule));
  return moved(c, days).filter((m) => taxed.includes(m.fromSpot) && !taxed.includes(m.toSpot)).map((m) => ({ m, when: [...because(c, m),
    c.is({ k: 'MOVE', where: { id: m.id, fromSpot: taxed }, get: 'count' }, '==', 1),
        c.is({ k: 'MOVE', where: { id: m.id, toSpot: taxed }, get: 'count' }, '==', 0)] })); };
const oneOf = (list, k, of) => ({ k, where: { id: list.map((e) => e.id) }, get: 'distinct', of });
/** Homes on a street, from the founding. */
const onStreet = (c, street) => c.all('STREET', { street }).map((e) => e.home);

const movingLines = {
  'moving-house-gossip-03': after(streetTax, (c, rule) => { const start = c.ask(began(c)), ended = c.ask(lawLast(c, 'd')),
        paid = c.all('LEDGER', { law: c.law.id, d: [start, ended - 1] });
    return fled(c, rule, [start, ended - 1]).flatMap(({ m, when }) => { const back = c.all('MOVE', { who: m.who, d: c.week }).at(-1),
        days = [m.d, ended - 1];
      if (!back || back.d < ended || back.to !== m.from) return [];
      // What staying would have cost: somebody who paid that tax, whole, in every one of those weeks.
      const weeks = Math.ceil((ended - m.d) / 7), sums = (who) => ({ k: 'LEDGER', where: { who, law: c.law.id, d: days }, get: 'sum',
          of: 'sum' }), full_ = -coins(rule);
      const stayed = [...new Set(paid.map((x) => x.who))].find((p) => { const own_ = paid.filter((x) => x.who === p && x.d >= m.d);
      return p !== m.who && own_.length === weeks && own_.every((x) => x.sum === full_); });
      if (stayed === undefined) return []; const saved = minus(sums(m.who), sums(stayed)),
          cost = plus(field(m, 'cost'), field(back, 'cost'));
      return [{ fills: { name: c.name(m.who), gain: c.money(saved), first: c.first(m.who), cost: c.money(cost) },
        when: [...when, c.is(sums(stayed), '==', full_ * weeks), c.is(saved, '>', 0), c.is(minus(cost, saved), '>', 0),
            c.is(field(back, 'to'), '==', m.from),
          // "so"
          c.is({ k: 'WHY', where: { who: m.who, act: 'rehouse', law: c.law.id, change: 'repeal', d: back.d }, get: 'count' }, '>=', 1),
          c.is(field(back, 'd'), '>=', ended), c.is({ k: 'MOVE', where: { who: m.who, d: [m.d, c.week[1]] }, get: 'count' }, '==', 2)],
        refs: [back, m], score: 2 }]; }); }),

  'moving-house-gossip-05': under(areaTax, (c) => { const all = c.all('MOVE', { d: sinceBegan(c) });
    return [...new Set(all.map((m) => m.who))].flatMap((who) => {
    const mine = all.filter((m) => m.who === who), end = mine.at(-1), e = now(c).get(end.to), here = e ? [hostOf(e), ...e.folk] : [];
    const friend = here.find((p) => p !== who && e.folk.includes(p) && end.already?.includes(p));
    if (mine.length < 2 || end.d < c.week[0] || friend === undefined) return [];
    if (mine.some((m, i) => m.from < 0 || m.to < 0 || (i && m.from !== mine[i - 1].to))) return [];
    const tos = { k: 'MOVE', where: { who, d: sinceBegan(c) }, get: 'distinct', of: 'to' },
        first = { k: 'MOVE', where: { id: mine[0].id }, get: 'count' };
    const n = mine.some((m) => m.to === mine[0].from) ? tos : plus(tos, first);  // the house they began in, unless they came back to it
    return [{ fills: { name: c.name(who), trade: c.role(who), count: c.words(n), friend: c.first(friend) },
      when: [...mine.flatMap((m) => because(c, m)), c.is(n, '>=', 3), was(c, end, friend), c.is(field(end, 'd'), '>=', c.week[0]),
          stood(c, e), inside(c, e, who), inside(c, e, friend)],
      refs: mine.toReversed(), score: mine.length }]; }); }),

  'moving-house-gossip-06': under(streetTax, (c, rule) => { const all = fled(c, rule); return all.flatMap(({ m, when }) => {
    const later = all.filter((x) => x.m.d > m.d), told = later.map((x) => c.is({ k: 'IDEA',
        where: { who: x.m.who, act: 'rehouse', law: c.law.id, from: m.who, d: [0, x.m.d] }, get: 'count' }, '>=', 1));
    return !later.length ? [] : [{ fills: { first: c.first(m.who), day: c.day(m, 'd'), place: placeOf(c, streetsOf(rule)[0]),
        count: c.words(oneOf(later.map((x) => x.m), 'MOVE', 'who')) },
      when: [...when, ...later.flatMap((x) => x.when), ...told, c.is(oneOf(later.map((x) => x.m), 'MOVE', 'who'), '>=', 2)],
      refs: [m, ...later.map((x) => x.m)], people: later.map((x) => x.m.who), score: later.length }]; }); }),

  'moving-house-gossip-07': since(areaTax, (c, rule) => { const paid = byHouse(rule) ? null : onePaid(c, coins(rule)); if (!paid) return [];
    return fled(c, rule, sinceBegan(c)).filter(({ m }) => m.d <= c.week[0] && m.toSpot >= 1 && m.toSpot <= 6).map(({ m, when }) => {
      const nights = { k: 'WOKEN', where: { who: m.who, home: m.to, d: c.week }, get: 'distinct', of: 'd' };
      return { fills: { name: c.name(m.who), place: placeOf(c, m.toSpot), gain: c.money(paid.tax), first: c.first(m.who),
          count: c.words(nights) },
        when: [...paid.when, ...when, c.is(nights, '>=', 3), c.is({ k: 'MOVE', where: { who: m.who }, get: 'last' }, '==', `E${m.id}`)],
        refs: [...c.all('WOKEN', nights.where), m], score: c.ask(nights) }; }); }),

  'moving-house-gossip-08': since(streetTax, (c, rule) => { const start = c.ask(began(c)), spots = spotsOf(streetsOf(rule));
    if (!(start > 0)) return [];
    return c.all('MOVE', { d: c.week }).filter((m) => spots.includes(m.toSpot)).flatMap((m) => {
      const then = town(c, start - 1).get(m.to), here = town(c, m.d).get(m.to),
          gap = c.all('HOUSE', { home: m.to, empty: true, d: [start, m.d] }).at(-1), e = now(c).get(m.to);
      const r = last(c, { home: m.to, d: [start - 7, start - 1] });
      if (!r || !then?.folk.length || !here || !gap || !e || here.owner === m.who || then.folk.includes(then.owner)) return [];
      return [{ fills: { place: placeOf(c, streetsOf(rule)[0]), before: c.money(rentOn(r, 'asked')), name: c.name(m.who),
          after: c.money(field(here, 'ask')) },
        when: [stood(c, then, start - 1), c.is(field(then, 'empty'), '==', false),
            c.is(field(r, 'form'), '==', 'rent'), inFull(c, r), c.is(minus(rentOn(r, 'asked'), field(then, 'ask')), '==', 0),
            ...unbound(c, ['cap', 'floor', 'ban']), settled(c, m), c.is(field(here, 'owner'), '>=', 0),
          c.is(field(gap, 'empty'), '==', true), c.is({ k: 'MOVE', where: { id: m.id, toSpot: spots }, get: 'count' }, '==', 1),
              stood(c, here, m.d), inside(c, here, m.who),
          c.is(field(here, 'owner'), '!=', m.who), c.is(heads(here), '==', 1), stood(c, e), inside(c, e, m.who),
              c.is(minus(field(then, 'ask'), field(here, 'ask')), '>', 0)],
        refs: [m, here, gap], score: 1 }]; }); }),

  'moving-house-headline-01': since(streetTax, (c, rule) => { const start = c.ask(began(c)), homes = onStreet(c, streetsOf(rule)[0]);
    if (!(start > 0) || !homes.length || rule.who?.join() === 'household') return [];
    const on = (day) => { const all = town(c, day); return homes.map((h) => all.get(h)).filter((e) => e?.folk.length);
    }, before = on(start - 1), here = on(c.week[1]);
    if (!before.length || !here.length) return [];
    return [{ fills: { place: placeOf(c, streetsOf(rule)[0]), before: c.count(heads(...before)), day: c.day(began(c)),
        after: c.count(heads(...here)) },
      when: [...counted(c, start - 1), c.is(heads(...here), '>=', 2), c.is(over(heads(...here), heads(...before)), '<=', 0.75)],
      refs: c.all('LAW', { law: c.law.id, op: 'start' }), score: 1 }]; }),

  'moving-house-headline-02': under(streetTax, (c, rule) => fled(c, rule).flatMap(({ m, when }) => c.all('MOVE',
        { from: m.to, to: m.from, d: c.week }).filter((f) => f.who !== m.who).map((f) => {
    const tax = (who, d, end = c.week[1]) => ({ k: 'TAX', where: { who, law: c.law.id, d: [d, end] }, get: 'count' });
    return { fills: { name: c.name(m.who), trade: c.role(m.who), place: placeOf(c, streetsOf(rule)[0]), friend: c.name(f.who) },
      when: [...when, c.is(field(f, 'from'), '==', m.to), c.is(field(f, 'to'), '==', m.from), c.is(tax(f.who, f.d), '>=', 1),
          c.is(tax(m.who, m.d), '==', 0), c.is(tax(m.who, 0, m.d - 1), '>=', 1), settled(c, m), settled(c, f)],     // "no longer"
      refs: [m, f], score: 3 }; }))),

  'moving-house-headline-04': since(streetTax, (c, rule) => { const paid = onePaid(c, coins(rule)); if (!paid) return [];
    return fled(c, rule).flatMap(({ m, when }) => c.all('PETITION', { who: m.who, answeredBy: c.law.id, d: [0, m.d] }).map((p) => ({
      fills: { gain: c.money(paid.tax), name: c.name(m.who), trade: c.role(m.who), place: placeOf(c, streetsOf(rule)[0]),
          day: c.day(m, 'd') },
      when: [...paid.when, ...when, settled(c, m), c.is({ k: 'MOVE', where: { who: m.who, d: [p.d, m.d] }, get: 'count' }, '==', 1),
        c.is(field(p, 'asks'), '==', c.ask({ k: 'LAW', where: { law: c.law.id, op: 'start' }, get: 'last',
          of: 'typed' })), c.is(field(p, 'answeredBy'), '==', c.law.id)],
      refs: [m, p], score: 3 }))); }),

  'moving-house-caption-01': under((r) => areaTax(r) && byHouse(r), (c, rule) => { const paid = onePaid(c, coins(rule));
    if (!paid) return [];
    return moved(c).filter((m) => m.already?.length && beside(c, m.from).includes(m.to)
        && spotsOf(streetsOf(rule)).includes(m.fromSpot)).flatMap((m) => {
      const old = town(c, m.d - 1).get(m.from), here = town(c, m.d).get(m.to), b = beasts(c, m.who, m.d);
      if (!b || !old?.folk.includes(m.who) || !here?.folk.includes(m.who)) return [];
      const saves = minus(over(paid.q, heads(here)), over(paid.q, heads(old)));  // a share of the tax there, less a share of it here
      return [{ fills: { name: c.name(m.who), item: b.item, gain: c.money(saves) },
        when: [...paid.when, ...because(c, m), neighbours(c, m.from, m.to),
            ...['fromSpot', 'toSpot'].map((k) => c.is({ k: 'MOVE', where: { id: m.id, [k]: spotsOf(streetsOf(rule)) }, get: 'count' }, '==',
                1)),
          stood(c, old, m.d - 1), inside(c, old, m.who), stood(c, here, m.d), inside(c, here, m.who), ...b.when, c.is(saves, '>', 0)],
              refs: [m], score: b.n }]; }); }),

  'moving-house-petition-01': under(streetTax, (c, rule) => { const taxed = spotsOf(streetsOf(rule));
    return fled(c, rule).flatMap(({ m, when }) => {
    const part = SPOTS.filter((s) => s.quarter === SPOTS[m.toSpot]?.quarter).map((s) => s.id);
    const n = { k: 'MOVE', where: { d: [m.d + 1, c.week[1]], fromSpot: taxed, toSpot: part.filter((s) => !taxed.includes(s)) },
        get: 'distinct', of: 'who' };
    return m.d >= c.week[1] ? [] : [{ fills: { day: c.day(m, 'd'), place: placeOf(c, streetsOf(rule)[0]), count: c.words(n) },
      when: [...when, settled(c, m), c.is(n, '>=', 2), c.is({ ...n, where: { ...n.where, who: m.who } }, '==', 0)],
          refs: [m, ...c.all('MOVE', n.where)],
          people: [m.who], score: c.ask(n) }]; }); }),

  'moving-house-notice-01': under(areaTax, (c) => { const homes = now(c); return moved(c).flatMap((m) => { const e = homes.get(m.to);
    if (!e || !e.folk.includes(m.who)) return [];
    const host = m.already?.includes(hostOf(e)) ? hostOf(e) : null; if (host === null) return [];
    return [{ fills: { name: c.name(m.who), trade: c.role(m.who), friend: c.name(host), count: c.count(heads(e)) },
      when: [...because(c, m), was(c, m, host), stood(c, e), inside(c, e, m.who), inside(c, e, host), c.is(heads(e), '>=', 3)],
          refs: [m, e], people: e.folk, score: e.folk.length }]; }); }),

  'moving-house-notice-02': after(areaTax, (c) => { const ended = c.ask(lawLast(c, 'd')), homes = now(c); if (ended < c.week[0]) return [];
    const all = moved(c, [c.ask(began(c)), ended - 1]), left = (p) => all.filter((m) => m.who === p).map((m) => homes.get(m.from));
    const gone = [...new Set(all.map((m) => m.who))].filter((p) => left(p).every((e) => e && !e.folk.includes(p))),
        moves = all.filter((m) => gone.includes(m.who));
    if (!gone.length || moves.length !== all.length) return [];                  // one who came back was moved by it too
    const old = [...new Set(moves.map((m) => homes.get(m.from)))],
        fresh = old.map((e) => ({ ...e, folk: others(e, ...gone) })).filter((e) => e.folk.length);
    if (!fresh.length) return [];
    return [{ fills: { law: c.typed(), count: c.count(oneOf(moves, 'MOVE', 'who')), total: c.count(heads(...fresh)) },
      when: [...moves.flatMap((m) => because(c, m)), c.is(oneOf(moves, 'MOVE', 'who'), '>=', 2), c.is(heads(...fresh), '>=', 2),
          ...old.map((e) => stood(c, e)),
        ...moves.map((m) => c.is({ k: 'HOUSE', where: { id: homes.get(m.from).id, folk: m.who }, get: 'count' }, '==', 0))],
      refs: [c.all('LAW', { law: c.law.id }).at(-1), ...moves], score: gone.length }]; }),
};

// ---- rent -----------------------------------------------------------------------------------------------------------
/** This week's rents, one for each house and payer, the latest where there are several. */
const thisWeek = (c, where = {}) => [...new Map(c.all('RENT', { d: c.week }).map((r) => [`${r.home} ${r.payer}`, r])).values()]
  .filter((r) => Object.entries(where).every(([k, v]) => [v].flat().includes(r[k])));
/** What this payer paid the same landlord for the same house, the last time before a day. */
const beforeThat = (c, r, d, where = {}) => last(c, { home: r.home, landlord: r.landlord, payer: r.payer, d: [0, d - 1], ...where });
/** A tenant, not the owner under another name. */
const tenant = (c, r) => c.is(field(r, 'payer'), '!=', r.landlord);
const started = (c) => c.ask(began(c));
/** Everything this landlord let this week went under one form of words. */
const nothingBut = (c, lord, form) => { const all = { k: 'RENT', where: { landlord: lord, d: c.week }, get: 'count' };
  return c.is(minus(all, { ...all, where: { ...all.where, form } }), '==', 0); };

const rentLines = {
  'rent-gossip-02': since(rentCap, (c) => thisWeek(c, { form: 'goods' }).map((r) => { const first = c.all('RENT',
        { home: r.home, payer: r.payer, form: 'goods', d: [started(c), r.d] })[0];
    const old = beforeThat(c, r, first.d, { form: 'rent' }), mine = own(c, r), then = old && own(c, old); if (!mine || !then) return null;
    return { fills: { name: c.name(r.landlord), before: c.money(old, 'paid'), after: c.money(r, 'paid') },
      when: [...mine, ...then, inFull(c, old), inFull(c, r), tenant(c, r), scheme(c, r.landlord, 'swap', r.d),
          c.is(field(r, 'form'), '==', 'goods'), c.is(field(old, 'form'), '==', 'rent'),
        c.is(field(old, 'paid'), '>', 0), c.is(minus(field(r, 'paid'), field(old, 'paid')), '>', 0),
        c.is({ k: 'RENT', where: { home: r.home, payer: r.payer, form: ['rent', 'board', 'quiet'], d: [first.d, c.week[1]] },
          get: 'count' }, '==', 0)],                                             // board, and rent on the quiet, are money too
      refs: [r, old], people: [r.payer], score: r.paid - old.paid }; })),

  'rent-gossip-03': under(rentCap, (c, rule) => { const most = figure(c, coins(rule));
    return !most ? [] : thisWeek(c, { form: 'quiet' }).map((r) => { const mine = alone(c, r);
    return mine && { fills: { before: c.money(most.q), after: c.money(r, 'asked'), name: c.name(r.landlord) },
      when: [...most.when, ...mine, tenant(c, r), c.is(field(r, 'form'), '==', 'quiet'), c.is(field(r, 'asked'), '>', coins(rule))],
      refs: [r], people: [r.payer], score: r.asked }; }); }),

  'rent-gossip-07': under(rentCap, (c) => closed(c, c.week).flatMap((x) => x.before.folk.flatMap((p) => c.all('MOVE',
        { who: p, d: x.why.d }).flatMap((m) => {
    // Both on one day. If the engine finds people a bed only at the next dawn, this line stays silent.
    const e = town(c, m.d).get(m.to), then = town(c, m.d - 1).get(m.to), host = then?.folk.length ? hostOf(then) : -1;
    if (!e || !m.already?.includes(host) || ![x.home, -1, -9].includes(m.from)) return [];                 // -1: put out first, then lodged
    if (new Set(m.already).size !== then.folk.length) return [];                 // "had {count} people": at that moment
    return [{ fills: { friend: c.first(p), day: c.day(x.why, 'd'), name: c.name(host), count: c.words(heads(then)),
        total: c.words(field(then, 'beds')) },
      when: [...x.when, inside(c, x.before, p), c.is(field(m, 'd'), '==', x.why.d), ...then.folk.map((q) => was(c, m, q)),
          stood(c, then, m.d - 1),
          inside(c, then, host), c.is(heads(then), '>=', 2),
        c.is(minus(heads(then), field(then, 'beds')), '>=', 0), c.is(field(then, 'beds'), '>=', 2), stood(c, e, m.d), inside(c, e, p)],
      refs: [m, x.e, x.why], people: [x.lord], score: e.folk.length }]; })))),

  'rent-gossip-08': under(rentCap, (c) => thisWeek(c).flatMap((r) => c.all('INSPECT',
        { home: r.home, law: c.law.id, d: r.d, s: r.s }).map((x) => ({
    fills: { name: c.name(r.landlord), hour: c.hour(r, 's', { short: true }), day: c.day(r, 'd') },
    when: [tenant(c, r), c.is(field(x, 'home'), '==', r.home), c.is(field(x, 'd'), '==', r.d), c.is(field(x, 's'), '==', r.s)],
    refs: [r, x], people: [r.payer], score: 1 })))),

  'rent-gossip-11': since(rentCap, (c, rule) => thisWeek(c, { form: ['rent', 'quiet', 'board',
        'goods'] }).flatMap((r) => { const mine = alone(c,
        r);
    return !mine ? [] : c.all('FINE', { who: r.landlord, law: c.law.id, d: [started(c), r.d - 1] }).slice(-1).flatMap((f) => {
      const old = last(c, { landlord: r.landlord, d: f.d, s: f.s }), then = old && old.home === r.home && old.payer === r.payer
          && alone(c, old); if (!then) return [];
      return [{ fills: { name: c.name(r.landlord), fine: c.money(f, 'sum'), before: c.money(old, 'asked'), after: c.money(r, 'paid') },
        // The fine names no house. It was for this rent if it is the only one that landlord took in those two hours.
        when: [...mine, ...then, tenant(c, r), c.is({ k: 'RENT', where: { landlord: r.landlord, d: f.d, s: f.s }, get: 'count' }, '==', 1),
            c.is(field(old, 'd'), '==', f.d),
          c.is(field(f, 'act'), '==', 'let'), c.is(field(old, 'asked'), '>', coins(rule)), c.is(field(f, 'sum'), '>', 0),
              c.is(field(r, 'paid'), '==', r.asked),
              c.is(minus(field(r, 'paid'), field(old, 'asked')), '>', 0)],
        refs: [r, f, old], people: [r.payer], score: r.paid - old.asked }]; }); })),

  'rent-gossip-12': since(rentCap, (c, rule) => { const most = figure(c, coins(rule)), start = started(c);
    return !most ? [] : thisWeek(c, { form: 'rent' }).map((r) => {
    const q = (get, of, d = [start, c.week[1]]) => ({ k: 'RENT', where: { home: r.home, payer: r.payer, landlord: r.landlord, form: 'rent',
        d }, get, of }), n = (c.week[1] + 1 - start) / 7;
    const rows = c.all('RENT', q('count').where), all = rows.map((x) => alone(c, x)), low = c.ask(q('min', 'paid')),
        high = c.ask(q('max', 'paid'));
    // the same in print every week, which is closer than to the shilling
    if (all.some((x) => !x) || money(low) !== money(high)) return null;
    return { fills: { name: c.name(r.landlord), cost: c.money(most.q), weeks: c.weeks(q('distinct', 'week')), first: c.first(r.landlord),
        before: c.money(r, 'paid') },
      when: [...most.when, ...all.flat(), ...rows.map((x) => inFull(c, x)), tenant(c, r), c.is(q('distinct', 'week'), '==', n),
          c.is(q('distinct', 'week'), '>=', 2), c.is({ k: 'RENT', where: { home: r.home, d: [start, c.week[1]] }, get: 'count' }, '==', n),
        c.is(q('max', 'paid'), '<', coins(rule)), c.is(minus(q('max', 'paid'), q('min', 'paid')), '<=', 1), c.is(q('min', 'paid'), '>', 0)],
      refs: [r], people: [r.payer], score: n }; }); }),

  // A limit is on the rent of a house, so what its people were asked that day is added up. No landlord may be missing from RENT.
  'rent-headline-02': since(rentCap, (c, rule) => { const most = coins(rule), limits = figure(c, most), start = started(c),
        rows = c.all('RENT', { d: c.week }), days = [start - 7, start - 1], old = c.all('RENT', { d: days });
        if (!limits || !rows.length) return [];
    const all = { k: 'RENT', where: { d: c.week }, get: 'count' }, lords = { ...all, get: 'distinct', of: 'landlord' };
    const low = (r) => c.is(rentOn(r, 'asked'), '<', most), theirs = (p) => old.filter((r) => r.landlord === p);
    const less = [...new Set(rows.map((r) => r.landlord))].filter((p) => theirs(p).length && theirs(p).every((r) => c.holds(low(r))));
    const owners = [...new Set([...now(c).values()].filter((e) => e.folk.length && e.owner >= 0
        && !e.folk.includes(e.owner)).map((e) => e.owner))];
    const n = { k: 'RENT', where: { landlord: less, d: days }, get: 'distinct', of: 'landlord' };
    return [{ fills: { count: c.count(lords), cost: c.money(rentOn(rows.at(-1), 'asked')), total: c.count(n) },
      when: [...limits.when, ...counted(c), c.is(lords, '>=', 3), ...rows.map((r) => c.is(rentOn(r, 'asked'), '==', most)),
          c.is(minus(all, { ...all, where: { d: c.week, form: 'rent' } }), '==', 0),
        ...owners.map((p) => c.is({ ...all, where: { landlord: p, d: c.week } }, '>=', 1)),
        ...less.flatMap((p) => theirs(p).map(low)), c.is(n, '>=', 2)],
      refs: rows, score: 3 }]; }),

  'rent-headline-03': since(rentCap, (c, rule) => { const homes = now(c), most = figure(c, coins(rule));
    return !most ? [] : thisWeek(c, { form: 'rent' }).map((r) => {
    const old = beforeThat(c, r, started(c), { form: 'rent' }), mine = alone(c, r), then = old && alone(c, old);
    if (!mine || !then) return null; const saves = minus(field(old, 'asked'), field(r, 'asked'));
    return { fills: { name: c.name(r.payer), total: c.count(owned(homes, r.payer)), friend: c.name(r.landlord), gain: c.money(saves) },
      when: [...most.when, ...mine, ...then, tenant(c, r), role(c, r.payer, 'landlord'), ...counted(c),
          c.is(owned(homes, r.payer), '>=', 2),
          c.is(field(old, 'd'), '>=', started(c) - 7),
        c.is(field(old, 'asked'), '>', coins(rule)), c.is(field(r, 'asked'), '==', coins(rule)), c.is(saves, '>', 0)],
      refs: [r, old], score: 3 }; }); }),

  'rent-headline-04': since(rentCap, (c, rule) => { const most = figure(c, coins(rule));
    return !most ? [] : emptied(c).map((x) => { const r = last(c, { home: x.home, d: [0, x.why.d] });
    return r && { fills: { name: c.name(x.lord), before: c.money(rentOn(r, 'paid')), cost: c.money(most.q) },
      when: [...most.when, ...x.when, role(c, x.lord, 'landlord'), c.is(field(r, 'landlord'), '==', x.lord),
          c.is(field(r, 'form'), '==', 'rent'), inFull(c, r),
          c.is(rentOn(r, 'paid'), '>', coins(rule))],
      refs: [x.e, x.why, r], people: x.before.folk, score: 2 }; }); }),

  'rent-headline-05': since(rentCap, (c, rule) => { const most = figure(c, coins(rule)), all = most ? closed(c) : [];
    return [...new Set(all.map((x) => x.lord))].flatMap((lord) => {
    const mine = all.filter((x) => x.lord === lord), out = (p) => ({ k: 'HOUSE', where: { who: p, d: [0, c.week[1]] }, get: 'last',
        of: 'roofless' });
    const cold = [...new Set(mine.flatMap((x) => x.before.folk))]
      .filter((p) => c.ask(out(p)) === true && c.holds(outside(c, p))),
        theirs = mine.filter((x) => x.before.folk.some((p) => cold.includes(p)));
    if (cold.length < 2 || theirs.length < 2) return [];                         // "their houses": more than one
    const n = { k: 'HOUSE', where: { who: cold, roofless: true, d: [Math.min(...theirs.map((x) => x.why.d)), c.week[1]] }, get: 'distinct',
        of: 'who' };
    return [{ fills: { count: c.count(n), name: c.name(lord), cost: c.money(most.q) },
      when: [...most.when, ...theirs.flatMap((x) => x.when), role(c, lord, 'landlord'), c.is(n, '>=', 2),
          ...cold.flatMap((p) => [c.is(out(p), '==', true), outside(c, p)]),
        ...cold.map((p) => inside(c, theirs.find((x) => x.before.folk.includes(p)).before, p))],
      refs: [...theirs.map((x) => x.why), ...c.all('HOUSE', n.where)], people: cold, score: cold.length }]; }); }),

  'rent-caption-02': under(rentCap, (c, rule) => { const most = figure(c, coins(rule)); return !most ? [] : emptied(c, c.week).map((x) => ({
    fills: { day: c.day(x.why, 'd'), cost: c.money(most.q) }, when: [...most.when, ...x.when], refs: [x.e, x.why], people: [x.lord],
        score: 1 })); }),

  'rent-petition-01': since(rentCap, (c, rule) => [...new Set(thisWeek(c,
        { form: 'board' }).map((r) => r.landlord))].flatMap((lord) => { const rows = thisWeek(c, { landlord: lord });
    const each = rows.map((r) => own(c, r)), homes = [...new Set(rows.map((r) => r.home))],
        calls = { k: 'INSPECT', where: { home: homes, law: c.law.id, d: sinceBegan(c) }, get: 'count' };
    // "My tenants": all who live in a house of theirs, and each has paid.
    const all = [...now(c).values()].filter((e) => e.owner === lord && !e.folk.includes(lord)).flatMap((e) => e.folk);
    if (all.some((p) => !rows.some((r) => r.payer === p)) || each.some((x) => !x)
        || new Set(rows.map((r) => money(r.asked))).size > 1) return [];
    const q = (get, of) => ({ k: 'RENT', where: { landlord: lord, d: c.week }, get, of });
    return [{ fills: { count: c.words(q('distinct', 'payer')), after: c.money(rows[0], 'asked') },
      when: [scheme(c, lord, 'relabel', c.week[1]), nothingBut(c, lord, 'board'), ...each.flat(), ...rows.map((r) => inFull(c, r)),
          ...all.map((p) => c.is({ ...q('count'), where: { landlord: lord, payer: p, d: c.week } }, '>=', 1)),
              c.is(q('distinct', 'payer'), '>=', 2),
          c.is(q('min', 'asked'), '>', coins(rule)),
        c.is(minus(q('max', 'asked'), q('min', 'asked')), '<=', 1), c.is(calls, '>=', 1)],
      refs: [...c.all('INSPECT', calls.where), ...rows], people: [lord], score: rows.length }]; })),

  'rent-petition-02': under(rentCap, (c) => { const homes = now(c);
    return thisWeek(c, { form: 'rent' }).map((r) => { const e = let_(c, r), here = homes.get(r.home);
    return e?.folk.includes(r.payer) && {
    fills: { total: c.words(owned(homes, r.payer)), friend: c.name(r.landlord) },
    when: [tenant(c, r), role(c, r.payer, 'landlord'), ...counted(c), c.is(owned(homes, r.payer), '>=', 2), stood(c, here),
        inside(c, here, r.payer), stood(c, e, r.d), inside(c, e, r.payer),
        c.is(field(r, 'landlord'), '>=', 0)],
    refs: [r], people: [r.payer], score: 3 }; }); }),

  'rent-petition-03': since(rentCap, (c, rule) => { const most = figure(c, coins(rule));
    return !most ? [] : thisWeek(c, { form: 'rent' }).map((r) => {
    const old = beforeThat(c, r, started(c), { form: 'rent' }), mine = alone(c, r), then = old && alone(c, old); return mine && then && {
      fills: { before: c.money(old, 'paid'), after: c.money(r, 'paid') },
      when: [...most.when, ...mine, ...then, inFull(c, old), tenant(c, r), c.is(field(old, 'd'), '>=', started(c) - 7),
          c.is(field(old, 'paid'), '>', 0), c.is(field(old, 'paid'), '<', coins(rule)),
        c.is(field(r, 'paid'), '==', coins(rule)), inFull(c, r),
        ...['min', 'max'].map((get) => c.is({ k: 'RENT', where: { home: r.home, payer: r.payer, d: [started(c), c.week[1]] }, get,
            of: 'paid' },
          '==', coins(rule)))],                                                  // "until your law": from its first rent day
      refs: [r, old], people: [r.payer, r.landlord], score: r.paid - old.paid }; }); }),

  'rent-petition-05': under(rentCap, (c) => closed(c, c.week).flatMap((x) => x.before.folk.map((p) => { const rows = c.all('HOUSE',
        { who: p, d: [x.why.d, c.week[1]] }), r = rows[0];
    if (rows.length !== 1 || !r.roofless) return null; const today = { k: 'HOUSE', where: { d: [0, c.week[1]] }, get: 'max', of: 'd' },
        nights = minus(today, field(x.why, 'd'));
    return { fills: { friend: c.name(x.lord), day: c.day(x.why, 'd'), count: c.words(nights) },
      when: [...x.when, inside(c, x.before, p), role(c, x.lord, 'landlord'), c.is(field(r, 'roofless'), '==', true),
          c.is(field(r, 'd'), '<=', x.why.d + 1), outside(c, p),
        c.is({ k: 'HOUSE', where: { who: p, d: [x.why.d, c.week[1]] }, get: 'count' }, '==', 1), c.is(today, '==', c.week[1]),
            c.is(nights, '>=', 2)],
      refs: [x.why, r, x.e], people: [p], score: c.ask(nights) }; }))),

  'rent-notice-01': since(rentCap, (c, rule) => { const most = figure(c, coins(rule));
    return !most ? [] : [...now(c).values()].filter((e) => !e.folk.length && e.owner >= 0).flatMap((e) => {
    const street = c.all('STREET', { home: e.home })[0], r = thisWeek(c, { landlord: e.owner, form: 'board' }).at(-1);
    return !street || !r ? [] : [{
      fills: { place: c.street(street, 'street', { at: true }), total: c.count(field(e, 'beds')), cost: c.money(most.q),
          after: c.money(rentOn(r, 'asked')), name: c.name(e.owner) },
      when: [...most.when, stood(c, e), c.is(field(e, 'empty'), '==', true), c.is(field(e, 'shut'), '==', false),
          c.is(field(e, 'burnt'), '==', false),
        c.is(field(r, 'form'), '==', 'board'), c.is(field(r, 'landlord'), '==', e.owner), c.is(rentOn(r, 'asked'), '>', coins(rule)),
            inFull(c, r),
            scheme(c, e.owner, 'relabel', r.d)],
      refs: [e, r], score: 2 }]; }); }),
};

/** Lines of homes.json that are not bound, and what is missing. */
export const DROPPED = {
  'moving-house-gossip-09': 'No record says on which street a firm stands, so nobody can be shown to work where the tax is.',
  'moving-house-clerk-01': 'DRAFT does not say which law it changes, nor that it repeals one.',
  'moving-house-clerk-02': 'DRAFT does not say which law it changes.',
  'rent-clerk-01': 'DRAFT does not say which law it changes.',
  'rent-clerk-02': 'DRAFT does not say which law it changes.',
  'rent-clerk-03': 'DRAFT does not say which law it changes.',
  'rent-gossip-09': 'RENT does not say whether `owed` is one payer’s part or the debt of the house, so a debt shared by two could be printed double.',
  'rent-petition-04': 'As rent-gossip-09: the sum owed by a house of two or more cannot be told.',
  'rent-headline-07': 'No record says that somebody was evicted, so "nobody was" cannot be shown.' };

export default { ...crowdingLines, ...movingLines, ...rentLines };
