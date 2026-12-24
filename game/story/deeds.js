// What people do because of a law, and how each deed is told: on a case card, for a crowd, and on Sunday. Used by stops.js and own.js.
// A deed is one act on one good because of one law, read from a WHY record. A line whose proof fails is passed over for the next.
import { binder, fill } from './claims.js';
import { goodName, isPerson, plural, pronouns, tradeName } from './text.js';
import { GOODS } from '../sim/data.js';

const NIGHT = new Set([0, 1, 2, 11]);

// ---- small tools for the lines ---------------------------------------------------------------------------------------
/** Everything a line may ask about: x.e is the WHY record, x.w the days of the week, x.p the pronouns of whoever is on the card. */
export function scene(log, law, days, e, week = days) {
  const c = binder(log, { law, days }), w = days, last = [w[0] - 7, w[0] - 1], { who, good } = e, does = c.law?.laws ?? [];
  const same = { act: e.act, good: e.good ?? null, law: e.law, change: e.change ?? null, d: w };
  const q = (k, where, get = 'count', of) => ({ k, where: { d: w, ...where }, get, ...(of && { of }) });
  return { c, e, w, week, last, who, good, q, same, p: pronouns(who), crowd: (where = {}, form = { unit: 'person' }) => c.count({ k: 'WHY',
    where: { ...same, ...where }, get: 'distinct', of: 'who' }, form), people: (k, where, of) => c.count(q(k, where, 'distinct', of),
    { unit: 'person' }), coins: (k, where, of) => c.money(q(k, where, 'sum', of)), lot: (k, where, of) => c.count(q(k, where, 'sum', of),
    { good }), first: (k, where) => c.all(k, { d: w, ...where })[0] ?? null, sets: (effect,
    verb) => does.some((l) => l.effect === effect && (!verb || l.on.verb.includes(verb))),
    pays: does.some((l) => l.effect === 'subsidy'), kind: does.find((l) => l.kind)?.kind ?? null,
    free: does.some((l) => l.effect === 'subsidy' && l.percent >= 100) };
}
/**
 * The scene of one card, and the record it stands on. What a card counts it counts up to its own day: on Monday nobody can have been fined
 * five times. So it waits for the day by which a good part of the count is in, a deed's `share`, and leaves the rest of the week untold.
 */
export function moment(log, law, days, e, deed) {
  const x = scene(log, law, days, e), rows = deed?.tally?.(x) ?? [],
    upTo = (d) => (d >= days[1] ? x : scene(log, law, [days[0], d], e, days));
  if (!rows.length) { const at = deed?.at(x) ?? e; return { x: upTo(Math.max(at.d, e.d)), at }; }
  let left = rows.reduce((n, r) => n + (r.n ?? 1), 0) * (deed.share ?? 0.34); const enough = rows.find((r) => (left -= r.n ?? 1) <= 1e-9);
  const day = Math.max((enough ?? rows.at(-1)).d, e.d), at = rows.findLast((r) => r.d <= day) ?? rows[0];
  return { x: upTo(day), at };
}
export const line = (frame, fills, when = [], refs = [], people = []) => ({ frame, fills, when, refs, people });
/** What somebody would otherwise have been, and what they were instead, for the acts that fill a day. */
const ELSE = { sleep: 'asleep', visit: 'at the tavern', gather: 'out catching {good}', surrender: 'handing in {good}',
  sell: 'at a stall', buy: 'at the shops', idle: 'at leisure', home: 'at home', work: 'at work' };
const WAS = { sleep: 'Was asleep', work: 'Was at work', idle: 'Was at leisure', visit: 'Was at the tavern',
  home: 'Was drinking at home' };
const WERE = { sleep: 'in bed', work: 'at work', idle: 'at leisure', visit: 'at the tavern', home: 'drinking at home' };
const dayPart = {
  // the good is the law's: whoever stayed in bed did not catch rats
  good: (x) => (['gather', 'surrender'].includes(x.e.instead) ? x.c.law.good && { good: x.c.good({ k: 'WHY', get: 'last', of: 'good',
    where: { law: x.e.law, good: x.c.law.good, d: [0, x.w[1]] } }) } : {}),
  one: (x) => { const f = dayPart.good(x);
    return [ELSE[x.e.instead] && f && line(`${WAS[x.e.act]} at {hour}. Would have been ${ELSE[x.e.instead]}.`,
      { hour: x.c.hour(x.e, 's'), ...f })]; },
  many: (x) => { const f = dayPart.good(x), here = { ...x.same, instead: x.e.instead };
    return [ELSE[x.e.instead] && f && line(`{n} were ${WERE[x.e.act]}, and not ${ELSE[x.e.instead]}.`,
      { n: x.crowd({ instead: x.e.instead }), ...f }, [x.c.is({ ...x.q('WHY', here, 'distinct', 'who') }, '>=', 2)])]; } };

/** How many changed their hours, and what became of everybody else under the same law. */
function hours(x) {
  const n = x.crowd(), two = x.c.is(x.q('WHY', x.same, 'distinct', 'who'), '>=', 2),
    off = x.q('OFFENCE', { law: x.e.law }, 'distinct', 'who'),
    paid = x.q('FINE', { law: x.e.law }, 'distinct', 'payer');
  return [line('{n} changed their opening hours. {m} broke the law, and {f} were fined.', { n, m: x.c.count(off, { unit: 'person' }),
    f: x.c.count(paid) }, [two, x.c.is(off, '>=', 2), x.c.is(paid, '>=', 2)]), line('{n} changed their opening hours.', { n }, [two])];
}
/** The shops somebody owns. The page has no records from before the first week, so there a stop's card tells which shop it was. */
const shopsOf = (x) => [...new Set([...x.c.all('FIRM', { purse: x.who, d: [0, x.w[1]] }).map((f) => f.firm), ...(x.shops ?? [])])];
/** The daily rows of the shop whose opening hour changed, now and before, and the two hours in words. */
function doors(x) {
  for (const firm of shopsOf(x)) {
    const row = (d) => x.c.all('JOB', { firm, d }).filter((j) => j.startSlot !== undefined && j.staff !== undefined);
    const now = row(x.e.d)[0], old = row([x.w[0] - 7, x.e.d - 1]).at(-1);
    if (!now || !old || now.startSlot === old.startSlot) continue;
    const twelve = Math.abs(now.startSlot - old.startSlot) === 6;                      // six in the evening, no longer at six
    return { now, old, twelve, f: { now: x.c.hour(now, 'startSlot'), old: x.c.hour(old, 'startSlot', twelve ? {} : { short: true }) } }; }
  return null;
}
/**
 * A law may pay in pints. The CLAIM has only what they are worth, so the pints are counted from the town's gifts (GIFT, from -1). When the
 * shops run dry the town pays in coins, and then no line may say that it was all ale.
 */
export function inKind(x, own) {
  if (!x.kind) return null; const who = own.who === undefined ? {} : { to: own.who }, brought = x.q('CLAIM', own, 'sum', 'n');
  const q = x.q('GIFT', { from: -1, good: x.kind.good, ...who }, 'sum', 'n'), due = x.c.ask(brought) * x.kind.n;
  return { lot: x.c.count(q, { good: x.kind.good }), some: x.c.is(q, '>=', 1), all: x.c.is(q, '>=', due - 0.01),
    ran: x.c.is(q, '<', due - 0.01),
    good: x.c.good({ get: 'first', k: 'GIFT', where: { d: x.w, from: -1, good: x.kind.good }, of: 'good' }) }; }
/** What the town did with what was brought to it. Half of it may be owed still: then the sum that was paid is no price for the lot. */
const settled = (x, own, tail = '', more = {}, when = []) => {
  const n = x.lot('CLAIM', own, 'n'), sum = x.coins('CLAIM', own, 'paid'), owed = x.coins('CLAIM', own, 'owed'),
    has = (of, op, v) => x.c.is(x.q('CLAIM', own, 'sum', of), op, v), two = has('n', '>=', 2);
  const k = inKind(x, own);
  if (k) return [line(`The town gave {lot} for {n}.${tail}`, { lot: k.lot, n, ...more }, [two, k.some, k.all, ...when]),
    line(`The town gave {lot} for {n}, and coins when it ran out.${tail}`,
      { lot: k.lot, n, ...more }, [two, k.some, k.ran, ...when])];
  return [line(`The town took {n}, paid {sum} and owes {owed}.${tail}`, { n, sum, owed, ...more }, [two, has('owed', '>=', 1),
    has('paid', '>=', 1), ...when]), line(`The town took {n}, and owes {owed} for them.${tail}`, { n, owed, ...more }, [two,
    has('owed', '>=', 1), has('paid', '<', 1), ...when]), line(`The town paid {sum} for {n}.${tail}`, { n, sum, ...more }, [two,
    has('paid', '>=', 1), has('owed', '<', 1), ...when])]; };
const back = (lent) => (lent.backSlot === undefined ? '' : lent.n > 1.01 ? 'them' : 'it');

/** One person did it, so Sunday says who. */
const alone = (x) => x.c.ask(x.q('WHY', x.same, 'distinct', 'who')) === 1;
const were = (x) => (alone(x) ? 'was' : 'were');

/** The first of several lines that holds, as a checked claim. */
export function tell(x, id, lines, more = []) {
  for (const l of lines.filter(Boolean)) { const made = x.c.make(id, { fills: l.fills, when: l.when, refs: [...l.refs, ...more],
    people: [x.who, ...l.people].filter(isPerson) }, l.frame); if (made) return made; }
  return null;
}

// ---- the deeds -------------------------------------------------------------------------------------------------------
// charm: how good a story it is, 0 to 10.   gag: a name from show/gags.js.   at: the record that shows it, for the hour and the place.
// one: how a single person's case is told, the best way first.   many: the same for everybody who did it.   got: for Sunday.
export const DEEDS = {
  release: { charm: 9, gag: 'single file', at: (x) => x.first('RELEASE', { who: x.who, good: x.good }),
    size: (x) => x.c.ask(x.q('RELEASE', { who: x.who, good: x.good }, 'sum', 'n')),
    one: (x) => {
      const n = x.q('RELEASE', { who: x.who, good: x.good }, 'sum', 'n'), sold = { k: 'CLAIM', where: { who: x.who, good: x.good,
        law: x.e.law, act: 'surrender' }, get: 'sum', of: 'n' };
      return [line('Sold the town {sold} {good}. Let the other {n} go at daybreak.', { sold: x.c.count(sold), good: x.c.good(x.e,
        'good'), n: x.c.count(n) }, [x.c.is(sold, '>=', 2), x.c.is(n, '>=', 2)]), line('Let {n} go at daybreak.',
        { n: x.c.count(n, { good: x.good, a: true }) })]; },
    many: (x) => [line('{who} let {n} go.', { who: x.people('RELEASE', { good: x.good, d: x.e.d }, 'who'), n: x.lot('RELEASE',
      { good: x.good, d: x.e.d }, 'n') })],
    got: (x) => {
      const loose = (get) => x.q('LOOSE', { good: x.good, when: 'dawn' }, get, 'n');
      return [line('{who} let {n} go. On Monday there were {a} loose in the town, and on Sunday {b}.', {
        who: x.people('RELEASE', { good: x.good, d: x.e.d }, 'who'),
        n: x.lot('RELEASE', { good: x.good, d: x.e.d }, 'n'), a: x.c.count(loose('first')), b: x.c.count(loose('last')) },
      [x.c.is(loose('last'), '>=', 2)])]; } },
  breed: { charm: 9, gag: 'hutches', at: (x) => x.first('SOURCE', { who: x.who, good: x.good }),
    tally: (x) => x.c.all('SOURCE', { d: x.w, who: x.who, good: x.good }).filter((r) => r.born > 0).map((r) => ({ ...r, n: r.born })),
    size: (x) => x.c.ask(x.q('SOURCE', { who: x.who, good: x.good }, 'sum', 'born')),
    one: (x) => {
      const own = { who: x.who, good: x.good }, born = x.q('SOURCE', own, 'sum', 'born'), n = x.q('CLAIM', { ...own, act: 'surrender' },
        'sum', 'n');
      const cut = x.q('LAW', { law: x.e.law, op: 'amend' }), f = { born: x.c.count(born, { good: x.good }), n: x.c.count(n) };
      const k = inKind(x, { ...own, law: x.e.law });
      return [line('Bred {born} anyway. The town bought {n}.', f, [x.c.is(cut, '>=', 1), x.c.is(n, '>=', 1), x.c.is(born, '>=', 1)]),
        k && line('Bred {born} at home. The town gave {lot}.', { born: f.born, lot: k.lot }, [k.some, k.all, x.c.is(born, '>=', 1)]),
        line('Bred {born} at home. The town bought {n}.', f, [x.c.is(n, '>=', 1), x.c.is(born, '>=', 1)]), line('Bred {born} at home.',
        { born: f.born }, [x.c.is(born, '>=', 1)])]; },
    many: (x) => [line('By {day}, {n} had bred {good} for the town.', { day: x.c.day(x.q('WHY', x.same, 'last', 'd')), n: x.crowd(),
      good: x.c.good(x.e, 'good') }, x.pays ? [] :
      [x.c.is(x.q('WHY'), '<', 0)])],
    got: (x) => {
      const n = x.q('CLAIM', { law: x.e.law, good: x.good }, 'sum', 'n');
      return x.pays && x.c.ask(n) >= 2 ? settled(x, { law: x.e.law, good: x.good }, ` {who} ${were(x)} breeding them.`, { who: x.crowd() })
        : []; } },
  gather: { charm: 5, gag: null, at: (x) => x.e, size: (x) => (NIGHT.has(x.e.s) && x.e.instead === 'sleep' ? 6 : 0),
    one: (x) => [NIGHT.has(x.e.s) && x.e.instead === 'sleep' && line('Was out catching {good} at {hour}.', { good: x.c.good(x.e, 'good'),
      hour: x.c.hour(x.e, 's') })],
    many: (x) => [line('{n} got out of bed to catch {good}.', { n: x.crowd({ instead: 'sleep' }), good: x.c.good(x.e, 'good') },
      [x.c.is(x.q('WHY', { ...x.same, instead: 'sleep' }), '>=', 3)])],
    got: (x) => [line('{n} got out of bed to catch {good}.', { n: x.crowd({ instead: 'sleep' }), good: x.c.good(x.e, 'good') },
      [x.c.is(x.q('WHY', { ...x.same, instead: 'sleep' }), '>=', 3)])] },
  surrender: { charm: 4, gag: 'queue', at: (x) => x.first('CLAIM', { who: x.who, good: x.good, law: x.e.law }),
    tally: (x) => x.c.all('CLAIM', { d: x.w, who: x.who, good: x.good, law: x.e.law }),
    size: (x) => x.c.ask(x.q('CLAIM', { who: x.who, good: x.good, law: x.e.law }, 'sum', 'n')),
    one: (x) => { const own = { who: x.who, good: x.good, law: x.e.law }, n = x.q('CLAIM', own, 'sum', 'n');
      const f = { n: x.c.count(n, { good: x.good, a: true }) }, sum = x.coins('CLAIM', own, 'paid'), owed = x.coins('CLAIM', own, 'owed');
      const all = x.c.is(n, '>=', 1), due = x.q('CLAIM', own, 'sum', 'owed'), paid = x.q('CLAIM', own, 'sum', 'paid');
      const k = inKind(x, own); if (k) return [line('Handed in {n}. The town gave {lot}.', { ...f, lot: k.lot }, [all, k.some, k.all]),
        line('Handed in {n}.', f, [all])];
      return [line('Handed in {n}. The town paid {sum}.', { ...f, sum }, [all, x.c.is(due, '<', 1), x.c.is(paid, '>', 0)]),
        line('Handed in {n}. Was paid {sum}. Is owed {owed}.', { ...f, sum, owed }, [all, x.c.is(due, '>=', 1), x.c.is(paid, '>=', 1)]),
        line('Handed in {n}. The town owes {owed}.', { ...f, owed }, [all, x.c.is(due, '>=', 1)])]; },
    many: (x) => [line('{who} handed in {n}.', { who: x.people('CLAIM', { good: x.good, law: x.e.law }, 'who'), n: x.lot('CLAIM',
      { good: x.good, law: x.e.law }, 'n') })],
    got: (x) => { const own = { good: x.good, law: x.e.law };
      return settled(x, own); } },
  /** The town asked for wild ones. The clerk looks at some of what is handed in, and writes an OFFENCE each time, seen or not. */
  passoff: { charm: 10, gag: 'hutches', at: (x) => x.first('OFFENCE', { who: x.who, act: 'passoff', seen: true }) ??
      x.first('CLAIM', { who: x.who, good: x.good }),
    size: (x) => (x.first('OFFENCE', { who: x.who, act: 'passoff', seen: true }) ? 8 : 0),
    one: (x) => {
      const own = { who: x.who, good: x.good, act: 'passoff' }, fine = x.q('FINE', own, 'sum', 'sum'), good = x.c.good(x.e, 'good');
      const caught = x.q('OFFENCE', { ...own, seen: true }), born = x.q('SOURCE', { who: x.who, good: x.good }, 'sum', 'born');
      const yes = x.c.is(caught, '>=', 1), no = x.c.is(caught, '==', 0);
      return [line('Passed bred {good} off as wild. Caught. Fined {sum}.', { good, sum: x.c.money(fine) }, [yes, x.c.is(fine, '>=', 1)]),
        line('Passed bred {good} off as wild. The clerk looked twice.', { good }, [yes]),
        line('Bred {born} at home. Handed them in as wild.', { born: x.c.count(born, { good: x.good }) }, [no, x.c.is(born, '>=', 2)]),
        line('Passed bred {good} off as wild. Nobody looked twice.', { good }, [no])]; },
    many: (x) => { const seen = x.q('OFFENCE', { act: 'passoff', good: x.good, seen: true }, 'distinct', 'who');
      const good = x.c.good(x.e, 'good');
      return [line('{n} passed bred {good} off as wild. The clerk caught {m}.', { n: x.crowd(), good, m: x.c.count(seen) },
        [x.c.is(seen, '>=', 1)]), line('{n} passed bred {good} off as wild.', { n: x.crowd(), good })]; },
    got: (x) => DEEDS.passoff.many(x) },
  proxy: { charm: 9, gag: 'queue', at: (x) => x.first('SALE', { seller: x.who, made: x.good }), one: (x) => {
      const s = x.first('SALE', { seller: x.who, made: x.good }); if (!s || !isPerson(s.buyer)) return [];
      return [line('Had more than the limit. Sold {n} to {who}.', { n: x.c.count(s, 'n', { good: x.good, a: true }),
        who: x.c.name(s, 'buyer') }, [], [s], [s.buyer])]; },
    many: (x) => [line('{n} had a friend hand in the rest of their {good}.', { n: x.crowd(), good: x.c.good(x.e, 'good') })],
    got: (x) => DEEDS.proxy.many(x) },
  resell: { charm: 8, gag: 'barrows', at: (x) => x.first('CLAIM', { who: x.who, good: x.good }),
    tally: (x) => x.c.all('CLAIM', { d: x.w, who: x.who, good: x.good, act: 'surrender' }),
    size: (x) => x.c.ask(x.q('CLAIM', { who: x.who, good: x.good }, 'sum', 'n')),
    one: (x) => {
      const paid = x.q('SALE', { buyer: x.who, made: x.good }, 'last', 'price'), own = { who: x.who, good: x.good, act: 'surrender' };
      // the price is what one claim brought that was paid in full, not the money of a week over all of it, owed or not
      const claims = x.c.all('CLAIM', { d: x.w, ...own }), full = claims.findLast((e) => e.paid > 0 && !(e.owed > 0) && e.n > 0);
      const of = (e, field) => ({ k: 'CLAIM', where: { id: e.id }, get: 'first', of: field }), f = { a: x.c.good(x.e, 'good', { a: true }),
        price: x.c.money(paid) };
      const each = full && { get: 'over', a: of(full, 'paid'), b: of(full, 'n') }, due = x.q('CLAIM', own, 'sum', 'owed');
      return [full && line('Bought {a} for {price}. Sold it to the town for {each}.', { ...f, each: x.c.money(each) },
        [x.c.is({ get: 'over', a: each, b: paid }, '>=', 1.5)], [full]), claims.length > 0 &&
        line('Bought {a} for {price}. The town owes {sum}.', { ...f, sum: x.c.money(due) }, [x.c.is(due, '>=', 1),
        x.c.is(paid, '>', 0)], [claims.at(-1)])]; },
    many: (x) => [line('{n} bought {good} to sell to the town.', { n: x.crowd(), good: x.c.good(x.e, 'good', { many: true }) })],
    got: (x) => { const own = { good: x.good, act: 'surrender' };
      return settled(x, own, ' {who} had bought theirs that week.', { who: x.crowd() }, [x.c.is(x.q('WHY', x.same, 'distinct', 'who'), '>=',
        2)]); } },
  buy: { charm: 4, gag: null, at: (x) => x.first('SALE', { buyer: x.who, made: x.good }), one: (x) => {
      const sale = x.first('SALE', { buyer: x.who, made: x.good }), a = sale && { a: x.c.count(sale, 'n', { good: x.good, a: true }),
        price: x.c.money(sale, 'price') };
      const own = { who: x.who, good: x.good, law: x.e.law, act: 'buy' }, one = sale &&
        [x.c.is({ k: 'SALE', where: { week: Number(sale.ref.split(':')[1]), id: sale.id }, get: 'first', of: 'n' }, '==', 1)];
      if (x.sets('require')) return [sale && isPerson(sale.seller) && line('Bought {a} from {seller}, for {price}.',
        { ...a, seller: x.c.name(sale, 'seller') }, one, [sale]), sale?.seller === -2 && line('Bought {a} off the ship, for {price}.', a,
        one, [sale]), sale && line('Bought {a}.', { a: a.a }, [], [sale])];
      return [x.pays && line('Bought {n}. The town paid {sum}.', { n: x.c.count(x.q('CLAIM', own, 'sum', 'n'), { good: x.good,
        a: true }), sum: x.coins('CLAIM', own, 'paid') }, [x.c.is(x.q('CLAIM', own), '>=', 1)])]; },
    many: (x) => [x.sets('require') && line('{n} bought {a} before the inspector came.', { n: x.crowd(), a: x.c.good(x.e, 'good',
      { a: true }) }), x.pays && line('{n} bought {good}, and the town paid.', { n: x.people('CLAIM', { good: x.good, law: x.e.law,
      act: 'buy' }, 'who'), good: x.c.good(x.e, 'good') })],
    got: (x) => {
      const lent = x.q('LEND', { good: x.good }, 'distinct', 'to');
      return [x.sets('require') && line('{n} bought {a}. {m} borrowed one for the inspector.', { n: x.crowd(), a: x.c.good(x.e, 'good',
        { a: true }), m: x.c.count(lent) }, [x.c.is(lent, '>=', 2)]), x.sets('require') &&
        line('{n} bought {a} before the inspector came.', { n: x.crowd(), a: x.c.good(x.e, 'good', { a: true }) }), x.pays &&
        line('{n} bought {good}, and the town paid {sum}.', { n: x.people('CLAIM', { good: x.good, law: x.e.law, act: 'buy' }, 'who'),
        good: x.c.good(x.e, 'good'), sum: x.coins('CLAIM', { good: x.good, law: x.e.law, act: 'buy' }, 'paid') })]; } },
  lend: { charm: 10, gag: 'lend', at: (x) => loan(x), one: (x) => {
      const l = loan(x); if (!l) return []; const mine = l.to === x.who, cash = (l.good ?? 'coin') === 'coin';
      const it = back(l) && (cash ? 'it' : back(l));
      const f = { n: cash ? x.c.money(l, 'n') : x.c.count(l, 'n', { good: x.good, a: true }), who: x.c.name(l, mine ? 'from' : 'to') };
      const passed = [x.c.is(x.q('INSPECT', { who: x.who, law: x.e.law, d: l.d, passed: true }), '>=', 1)], had = it ?
        [x.c.is({ k: 'LEND', where: { id: l.id }, get: 'first', of: 'backDay' }, '>=', l.d)] : [];
      return mine ? [it && line(`Borrowed {n} from {who}. Passed inspection. Gave ${it} back.`, f, [...passed, ...had], [l]), it &&
        line(`Borrowed {n} from {who} for the inspector. Gave ${it} back.`, f, had, [l]),
        line('Borrowed {n} from {who} for the inspector.', f, [], [l])]
        : [it && line(`Left {n} with {who}. Passed inspection. Took ${it} back.`, f, [...passed, ...had], [l]),
          line('Left {n} with {who} while the inspector called.', f, [], [l])]; },
    many: (x) => [loan(x)?.to === x.who ? line('{n} borrowed {a} for the inspector.', { n: x.crowd(), a: x.c.good(x.e, 'good',
      { a: true }) })
      : line('{n} left {good} with friends while the inspector called.', { n: x.crowd(), good: x.c.good(x.e, 'good', { many: true }) })],
    got: (x) => {
      const bought = x.q('WHY', { law: x.e.law, good: x.good, act: 'buy' }, 'distinct', 'who'), a = x.c.good(x.e, 'good', { a: true });
      return [loan(x)?.to === x.who && line('{m} bought {a}. {n} borrowed one for the inspector.',
        { m: x.c.count(bought, { unit: 'person' }), a, n: x.crowd() }, [x.c.is(bought, '>=', 1)]), ...DEEDS.lend.many(x)]; } },
  relabel: { charm: 10, gag: 'signboard', at: (x) => x.first('SALE', { seller: x.who, made: x.good, named: others(x.good) }) ?? x.e,
    tally: (x) => x.c.all('SALE', { d: x.w, seller: x.who, made: x.good, named: others(x.good) }),
    size: (x) => x.c.ask(x.q('SALE', { seller: x.who, made: x.good, named: others(x.good) }, 'sum', 'n')),
    one: (x) => {
      const s = x.first('SALE', { seller: x.who, made: x.good, named: others(x.good) }), n = s && x.q('SALE', { seller: x.who,
        made: x.good, named: s.named }, 'sum', 'n');
      if (s && GOODS[x.good].service) return [line('Called the rent {named}. Took {sum} for it.', { named: x.c.good(s, 'named'),
        sum: x.coins('RENT', { landlord: x.who, form: s.named }, 'paid') }, [], [s])];
      if (s) return [line('Called the {made} {named}. Sold {n}.', { made: x.c.good(s, 'made'), named: x.c.good(s, 'named'),
        n: x.c.count(n) }, [x.c.is(n, '>=', 2)], [s])];
      const call = x.first('INSPECT', { who: x.who, law: x.e.law, d: x.e.d }), fine = x.first('FINE', { who: x.who, law: x.e.law,
        d: x.e.d });
      // a list inside a record cannot be asked for, so the two names are read from it and stand in the fixed words
      const shown = call?.items?.find((i) => i.good !== i.shownAs), a = (good) => fill('good', good, null, { a: true }).text;
        if (!shown) return [];
      const some = shown.n > 1.01, said = some ? `Showed the inspector some ${goodName(shown.good, { many: true })}, and called them `
        + `${goodName(shown.shownAs, { many: true })}.`
        : `Showed the inspector ${a(shown.good)}, and called it ${a(shown.shownAs)}.`;
      return [call.passed && line(`${said} Passed.`, {}, [x.c.is({ k: 'INSPECT', where: { id: call.id, passed: true }, get: 'count' },
        '==', 1)], [call]), fine && line(`${said} Was fined {sum}.`, { sum: x.c.money(fine, 'sum') }, [], [fine, call]), line(said, {},
        [], [call])]; },
    many: (x) => { const s = x.first('SALE', { made: x.good, named: others(x.good) }), all = s && { made: x.good, named: s.named };
      if (!s || GOODS[x.good].service) return [];
      return [line('{who} sold {n} {made} under the name of {named}.', { who: x.people('SALE', all, 'seller'),
        n: x.c.count(x.q('SALE', all, 'sum', 'n')), made: x.c.good(s, 'made'), named: x.c.good(s, 'named') }, [], [s])]; },
    got: (x) => { const s = x.first('SALE', { made: x.good, named: others(x.good) }), all = s && { made: x.good, named: s.named };
      if (!s || GOODS[x.good].service) return [];
      const plain = x.q('SALE', { made: x.good, named: x.good });
      return [line('Not one {one} was sold. {n} were, under the name of {named}.', { one: x.c.good(s, 'made', { one: true }),
        n: x.c.count(x.q('SALE', all, 'sum', 'n')), named: x.c.good(s, 'named') }, [x.c.is(plain, '==', 0)], [s]),
        line('{n} {made} were sold under the name of {named}.', { n: x.c.count(x.q('SALE', all, 'sum', 'n')), made: x.c.good(s, 'made'),
        named: x.c.good(s, 'named') }, [x.c.is(x.q('SALE', all, 'sum', 'n'), '>=', 2)], [s])]; } },
  swap: { charm: 7, gag: 'swap', at: (x) => x.first('SWAP', { a: x.who, gaveGood: x.good }),
    tally: (x) => x.c.all('SWAP', { d: x.w, a: x.who, gaveGood: x.good }).map((r) => ({ ...r, n: r.gaveN })),
    size: (x) => x.c.ask(x.q('SWAP', { a: x.who, gaveGood: x.good }, 'sum', 'gaveN')),
    one: (x) => { const n = x.q('SWAP', { a: x.who, gaveGood: x.good }, 'sum', 'gaveN'), f = { good: x.c.good(x.e, 'good'),
      n: x.c.count(n, { good: x.good }) };
      return [line('Sold no {good}. Swapped {n}.', f, [x.c.is(x.q('SALE', { seller: x.who, made: x.good }), '==', 0), x.c.is(n, '>=',
        1)]), line('Swapped {n} instead of selling.', { n: f.n }, [x.c.is(n, '>=', 1)])]; },
    many: (x) => [line('{who} swapped {n} instead of selling.', { who: x.people('SWAP', { gaveGood: x.good }, 'a'), n: x.lot('SWAP',
      { gaveGood: x.good }, 'gaveN') })],
    got: (x) => [alone(x) && line('{who}, swapped {n} instead of selling.', { who: x.c.introduce(x.who), n: x.lot('SWAP',
      { a: x.who, gaveGood: x.good }, 'gaveN') }), ...DEEDS.swap.many(x)] },
  covert: { charm: 8, gag: 'back door', at: (x) => x.first('SALE', { seller: x.who, made: x.good, covert: 1 }),
    tally: (x) => x.c.all('SALE', { d: x.w, seller: x.who, made: x.good, covert: 1 }),
    one: (x) => { const n = x.q('SALE', { seller: x.who, made: x.good, covert: 1 }, 'sum', 'n');
      return [line('Sold {n} at the back door.', { n: x.c.count(n, { good: x.good, a: true }) }, [x.c.is(n, '>=', 1)])]; },
    many: (x) => { const n = x.q('SALE', { made: x.good, covert: 1 }, 'sum', 'n');
      return [line('{who} sold {n} at the back door.', { who: x.people('SALE', { made: x.good, covert: 1 }, 'seller'), n: x.c.count(n,
        { good: x.good }) }, [x.c.is(n, '>=', 1)])]; },
    got: (x) => DEEDS.covert.many(x) },
  circle: { charm: 9, gag: 'round and round', at: (x) => x.first('SALE', { seller: x.who, made: x.good }) ?? x.first('GIFT',
    { from: x.who, good: x.good }),
    one: (x) => {
      const sold = x.c.all('SALE', { d: x.w, seller: x.who, made: x.good }), other = sold.find((s) => isPerson(s.buyer) &&
        x.first('SALE', { seller: s.buyer, buyer: x.who, made: x.good })), away = x.first('GIFT', { from: x.who, good: x.good });
      const forIt = (s) => x.q('CLAIM', { who: s.buyer, d: s.d, s: s.s, good: x.good, law: x.e.law, act: 'buy' }),
        paidFor = x.pays && sold.find((s) => isPerson(s.buyer) && x.c.ask(forIt(s)) >= 1);
      const pair = (k, a, b, n) => x.c.count(x.q(k, a, 'sum', n), { good: x.good, a: true }), as = { d: x.w, made: x.good };
      const gift = away && x.first('GIFT', { from: away.to, to: x.who, good: x.good });
      return [other && line('Sold {n} to {who}. Bought {m} back.', { n: pair('SALE', { ...as, seller: x.who, buyer: other.buyer }, null,
        'n'), who: x.c.name(other, 'buyer'), m: x.c.count(x.q('SALE', { ...as, seller: other.buyer, buyer: x.who }, 'sum', 'n')) }, [],
        [other]),
      gift && line('Gave {n} to {who}. Was given {m} back.', { n: pair('GIFT', { from: x.who, to: away.to, good: x.good }, null, 'n'),
        who: x.c.name(away, 'to'), m: x.c.count(x.q('GIFT', { from: away.to, to: x.who, good: x.good }, 'sum', 'n')) }, [], [away]),
      // the friend is the one with the right to it
      paidFor && line(`Sold {n} to {who}. The town paid${x.free ? '' : ' part of the price'}.`, { n: x.c.count(paidFor, 'n', { good: x.good,
        a: true }), who: x.c.name(paidFor, 'buyer') }, [x.c.is(forIt(paidFor), '>=', 1)], [paidFor]),
      sold.length > 0 && isPerson(sold[0].buyer) && x.pays && line(`The town paid ${x.free ? 'for' : 'towards'} {n}. Sold {m} to {who}.`,
        { n: x.c.count(x.q('CLAIM', { who: x.who, good: x.good, law: x.e.law, act: 'buy' }, 'sum', 'n'), { good: x.good, a: true }),
          m: x.c.count(x.q('SALE', { ...as, seller: x.who, buyer: sold[0].buyer }, 'sum', 'n')), who: x.c.name(sold[0], 'buyer') },
        [x.c.is(x.q('CLAIM', { who: x.who, good: x.good, law: x.e.law, act: 'buy' }, 'sum', 'n'), '>=', 1)], [sold[0]]),
      away && x.pays && line('Gave {n} to {who}, for the reward.', { n: x.c.count(away, 'n', { good: x.good, a: true }),
        who: x.c.name(away, 'to') }, [], [away])]; },
    many: (x) => [line('{n} passed {good} back and forth between friends.', { n: x.crowd(), good: x.c.good(x.e, 'good') })],
    got: (x) => { const own = { law: x.e.law, good: x.good };
      return settled(x, own, ` {who} ${were(x)} passing them between friends.`, { who: x.crowd() }); } },
  shift: { charm: 9, gag: 'dawn lamps', at: (x) => { const d = doors(x); return d ? { ...d.now, s: d.now.startSlot } : null; },
    one: (x) => { const d = doors(x);
      return [d && line(d.twelve ? 'Opened at {now}, not at {old}.' : d.now.startSlot < d.old.startSlot ?
        'Opened at {now}. Used to open at {old}.' : 'Opened at {now}, no longer at {old}.', d.f, [], [d.now, d.old])]; },
    many: (x) => [line('{n} changed their opening hours.', { n: x.crowd() })],
    got: (x) => {
      const d = doors(x), a = { k: 'WOKEN', where: { d: x.last }, get: 'count' }, b = x.q('WOKEN'), who = d && x.c.introduce(x.who);
      return [d && x.sets('ban', 'operate') && line('{who}, opened at {now}. Sleep was broken {b} times, against {a} the week before.',
        { who, now: d.f.now, a: x.c.count(a), b: x.c.count(b) }, [x.c.is(a, '>=', 2), x.c.is(b, '>=', 2)], [d.now]), d &&
        line('{who}, opened at {now}, not at {old}.', { who, ...d.f }, [], [d.now, d.old]), ...hours(x)]; } },
  relocate: { charm: 9, gag: 'procession', at: (x) => x.first('FIRM', { purse: x.who, op: 'move' }),
    one: (x) => { const m = x.first('FIRM', { purse: x.who, op: 'move' }); if (!m || m.from === m.spot) return [];
      return [m.spot === 0 ? line('Moved the whole business past {spot}.', { spot: x.c.place(m, 'spot') }, [], [m]) :
        line('Moved the business from {from} to {spot}.', { from: x.c.place(m, 'from'), spot: x.c.place(m, 'spot') }, [], [m])]; },
    many: () => [], got: (x) => { const m = x.first('FIRM', { purse: x.who, op: 'move' });
      return [m && m.from !== m.spot && line(`{who}, moved the business ${m.spot === 0 ? 'past' : 'to'} {spot}.`,
        { who: x.c.introduce(x.who), spot: x.c.place(m, 'spot') }, [], [m])]; } },
  split: { charm: 9, gag: 'chalk line', at: (x) => x.first('FIRM', { purse: x.who, op: 'split' }),
    one: (x) => { const m = x.first('FIRM', { purse: x.who, op: 'split' });
      return [m && line('Made two shops of one. The second is in {paper}’s name.', { paper: x.c.name(m, 'paper') }, [], [m])]; },
    many: (x) => [line('{n} made two shops of one.', { n: x.crowd() })], got: (x) => DEEDS.split.many(x) },
  front: { charm: 9, gag: 'new name', at: (x) => x.first('FIRM', { purse: x.who, op: 'front' }),
    one: (x) => { const m = x.first('FIRM', { purse: x.who, op: 'front' });
      return [m && line('Put {paper}’s name over the door. Kept the takings.', { paper: x.c.name(m, 'paper') }, [], [m])]; },
    many: (x) => [line('{n} put somebody else’s name over the door.', { n: x.crowd() })], got: (x) => {
      const m = x.first('FIRM', { purse: x.who, op: 'front' }); return [alone(x) && m && line('{who}, put {paper}’s name over the door.',
        { who: x.c.introduce(x.who), paper: x.c.name(m, 'paper') }, [], [m]), ...DEEDS.front.many(x)]; } },
  register: { charm: 10, gag: null, at: (x) => x.first('TRADE', { who: x.who }),
    one: (x) => { const t = trade(x); return [t && line(`Went to the courthouse, and came out ${t.a}.`, {}, t.when, [t.e])]; },
    many: (x) => [became(x), line('{n} changed trade at the courthouse.', { n: x.crowd() })], got: (x) => { const t = trade(x);
      return [became(x), t && line(`{who}, went to the courthouse and came out ${t.a}.`,
        { who: x.c.introduce(x.who) }, t.when, [t.e])]; } },
  /** A landlord who may not let, or not for enough. The people in the room are in the TRUST records, with who turned them out. */
  vacate: { charm: 8, gag: null, at: (x) => x.first('TRUST', { why: 'eviction', other: x.who, law: x.e.law }),
    size: (x) => x.c.ask(out(x, { other: x.who })),
    one: (x) => [line('Turned {n} out, rather than let to them.', { n: x.c.count(out(x, { other: x.who }), { unit: 'person' }) },
      [x.c.is(out(x, { other: x.who }), '>=', 1)])],
    many: (x) => [line('{who} turned {n} out of their rooms.', { who: x.crowd(), n: x.c.count(out(x)) }, [x.c.is(out(x), '>=', 2)])],
    got: (x) => [line('{who} turned {n} out, rather than let to them.', { who: x.crowd(), n: x.c.count(out(x), { unit: 'person' }) },
      [x.c.is(out(x), '>=', 1)])] },
  permit: { charm: 5, gag: null, at: (x) => x.first('LICENCE', { who: x.who }),
    one: (x) => { const l = x.first('LICENCE', { who: x.who, law: x.e.law }), n = { k: 'LICENCE', where: { law: x.e.law,
      d: [0, x.w[1]] }, get: 'count' }, f = l && { price: x.c.money(l, 'price') };
      return [l?.left === 0 && line('Bought the only licence, for {price}.', f, [x.c.is(n, '==', 1)], [l]), l &&
        line('Bought a licence, for {price}.', f, [], [l])]; },
    many: (x) => [line('{n} bought a licence.', { n: x.crowd() })],
    got: (x) => { const own = { law: x.e.law }; return [line('{n} were sold, for {sum}.', { n: x.c.count(x.q('LICENCE', own),
      { unit: 'licence' }), sum: x.coins('LICENCE', own, 'price') }, [x.c.is(x.q('LICENCE', own), '>=', 2)])]; } },
  falseReport: { charm: 10, gag: 'pointing queue', at: (x) => x.first('REPORT', { who: x.who, true: false }),
    one: (x) => { const r = x.first('REPORT', { who: x.who, true: false });
      return [r && line('Reported {about}, for {paid}. It was not true.', { about: x.c.name(r, 'about'), paid: x.c.money(r, 'paid') },
      [x.c.is(x.q('REPORT', { who: x.who, true: false }, 'sum', 'paid'), '>', 0)], [r])]; },
    many: (x) => [line('{n} reported somebody who had done nothing.', { n: x.crowd() })],
    got: (x) => { const f = x.q('REPORT', { true: false }), all = x.q('REPORT', {}), n = { n: x.c.count(all, { unit: 'report' }) };
      return [line('{n} were made. None of them was true.', n, [x.c.is(all, '>=', 2), x.c.is({ get: 'minus', a: all, b: f }, '==', 0)]),
        line('{n} were made. {m} of them were not true.', { ...n, m: x.c.count(f) }, [x.c.is(f, '>=', 2), x.c.is(all, '>=', 2)])]; } },
  nightrun: { charm: 9, gag: 'dark lanterns', at: (x) => x.first('SALE', { covert: 1, made: x.good, seller: [-2, x.who],
    buyer: [-2, x.who] }),
    one: (x) => { const s = x.first('SALE', { covert: 1, made: x.good, seller: [-2, x.who], buyer: [-2, x.who] }); if (!s) return [];
      const f = { n: x.c.count(s, 'n', { good: x.good, a: true }), hour: x.c.hour(s, 'slot') };
        return [line(s.seller === -2 ? 'Brought {n} ashore at {hour}.' : 'Took {n} out to the ship at {hour}.', f, [], [s])]; },
    many: (x) => [line('{n} moved {good} by night.', { n: x.crowd(), good: x.c.good(x.e, 'good') })],
      got: (x) => DEEDS.nightrun.many(x) },
  hide: { charm: 7, gag: null, at: (x) => x.e, one: (x) => [line('Hid the {good} while the inspector called.',
    { good: x.c.good(x.e, 'good') })],
    many: (x) => [line('{n} hid their {good} from the inspector.', { n: x.crowd(), good: x.c.good(x.e, 'good') })],
      got: (x) => DEEDS.hide.many(x) },
  rehouse: { charm: 5, gag: 'faces', at: (x) => x.first('MOVE', { who: x.who }),
    one: (x) => { const m = x.first('MOVE', { who: x.who }); return [m && line('Moved from {from} to {to}.',
      { from: x.c.place(m, 'fromSpot'), to: x.c.place(m, 'toSpot') }, [], [m])]; },
    many: (x) => [line('{n} moved house.', { n: x.crowd() })], got: (x) => DEEDS.rehouse.many(x) },
  ...Object.fromEntries(['pay', 'underpay'].map((act) => [act, { charm: 7, gag: null, at: (x) => x.e, one: (x) => {
      for (const firm of shopsOf(x)) {
        const of = (d) => x.c.all('JOB', { firm, d }).filter((j) => j.wage !== undefined).at(-1), now = of(x.e.d),
          old = of([x.w[0] - 7, x.e.d - 1]);
        if (now?.staff > 0 && old && Math.abs(now.wage - old.wage) > 0.3) return [line(now.wage < old.wage ?
          'Cut the wage from {old} to {now}.' : 'Raised the wage from {old} to {now}.', { old: x.c.money(old, 'wage'),
          now: x.c.money(now, 'wage') }, [], [now, old])]; }
      return []; },
    many: (x) => [line('{n} changed what they pay.', { n: x.crowd() })], got: (x) => DEEDS.pay.many(x) }])),
  ...Object.fromEntries(['hire', 'dismiss'].map((act) => [act, { charm: 6, gag: 'in and out', at: (x) => x.e, one: (x) => {
      const firms = shopsOf(x), on = x.q('JOB', { firm: firms, op: 'hire' }), off = x.q('JOB', { firm: firms, op: 'dismiss' });
      const f = { on: x.c.count(on, { unit: 'person' }), off: x.c.count(off) }; if (!firms.length) return [];
      return [line('Took on {on}. Let {off} go.', f, [x.c.is(on, '>=', 1), x.c.is(off, '>=', 1)]), act === 'hire' ? line('Took on {on}.',
        { on: f.on }, [x.c.is(on, '>=', 1)])
        : line('Let {off} go.', { off: x.c.count(off, { unit: 'person' }) }, [x.c.is(off, '>=', 1)])]; },
    many: (x) => [line(act === 'hire' ? '{n} took somebody on.' : '{n} let somebody go.', { n: x.crowd() })],
      got: (x) => DEEDS[act].many(x) }])),
  export: { charm: 5, gag: null, at: (x) => x.first('SALE', { seller: x.who, buyer: -2, made: x.good }),
    one: (x) => { const n = x.q('SALE', { seller: x.who, buyer: -2, made: x.good }, 'sum', 'n');
      return [x.e.instead === 'sell' && line('Sold {n} to the ship instead.', { n: x.c.count(n, { good: x.good, a: true }) },
      [x.c.is(n, '>=', 1)])]; },
    many: (x) => [line('{n} sold {good} to the ship instead.', { n: x.crowd({ instead: 'sell' }), good: x.c.good(x.e, 'good') })],
      got: (x) => DEEDS.export.many(x) },
  ...Object.fromEntries(['work', 'sleep', 'idle', 'visit', 'home'].map((act) => [act, { charm: 2, gag: null, at: (x) => x.e,
    one: dayPart.one, many: dayPart.many, got: dayPart.many }])),
};
/** The trade somebody registered, as fixed words, with the condition that makes them true. */
const trade = (x) => { const e = x.first('TRADE', { who: x.who }), word = e && tradeName(e.to);
  return e && { e, a: `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`, when: [x.c.is({ k: 'TRADE', where: { id: e.id }, get: 'first',
    of: 'to' }, '==', e.to)] }; };
/** Three or more who all came out of the courthouse with the same new trade. */
const became = (x) => { const e = x.first('TRADE', { law: x.e.law }), all = x.q('TRADE', { law: x.e.law }, 'distinct', 'who'),
  same = e && x.q('TRADE', { law: x.e.law, to: e.to }, 'distinct', 'who');
  return e && line(`{n} went to the courthouse and came out ${plural(tradeName(e.to))}.`, { n: x.c.count(all, { unit: 'person' }) },
    [x.c.is(all, '>=', 2), x.c.is({ get: 'minus', a: all, b: same }, '==', 0)], [e]); };
/** Those whom landlords turned out because of the law. */
const out = (x, where = {}) => x.q('TRUST', { why: 'eviction', law: x.e.law, ...where }, 'distinct', 'who');
const others = (good) => Object.keys(GOODS).filter((g) => g !== good);
/** The loan behind a WHY. Whoever must have a thing borrows it, and whoever may not leaves it with a friend. */
export const loan = (x) => { const l = x.c.all('LEND', { d: x.e.d, good: x.good }).filter((r) => (x.sets('require') ? r.to
  : r.from) === x.who);
  return l.find((r) => r.outSlot === x.e.s) ?? l[0] ?? null; };
