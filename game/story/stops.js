// What a week was about: up to three stops with their case cards, and the three lines of Sunday (CONTRACTS 8.6).
// stops() is called by sim/term.js in the worker at the end of seal(), sunday() by shell/game.js on the page. Both only read the log.
// A deed is one act on one good because of one law. DEEDS says how each is told, and a line whose proof fails is passed over for the next.
import { binder, fill } from './claims.js';
import { goodName, isPerson, pronouns, tradeName } from './text.js';
import { createLog } from '../sim/records.js';
import { GOODS } from '../sim/data.js';

const NAMED = 12, NESSA = 0, RESPECTED = new Set([5, 6, 7, 8]);                   // the vicar, the constable, his mother, the surveyor
const TOWN = 203, HUNGRY = TOWN / 20;                                             // more than this on one night, and nobody jokes
const DREAM = 160;                                                               // 80 shillings: nobody believes a sum above it
const NIGHT = new Set([0, 1, 2, 11]);
const SECRET = new Set(['hide', 'covert', 'nightrun']);
const FOOD = Object.keys(GOODS).filter((g) => GOODS[g].food);

// ---- small tools for the lines ---------------------------------------------------------------------------------------
/** Everything a line may ask about: x.e is the WHY record, x.w the days of the week, x.p the pronouns of whoever is on the card. */
function scene(log, law, days, e) {
  const c = binder(log, { law, days }), w = days, last = [w[0] - 7, w[0] - 1], { who, good } = e, does = c.law?.laws ?? [];
  const same = { act: e.act, good: e.good ?? null, law: e.law, change: e.change ?? null, d: w };
  const q = (k, where, get = 'count', of) => ({ k, where: { d: w, ...where }, get, ...(of && { of }) });
  return { c, e, w, last, who, good, q, same, p: pronouns(who), crowd: (where = {}, form = { unit: 'person' }) => c.count({ k: 'WHY',
    where: { ...same, ...where }, get: 'distinct', of: 'who' }, form), people: (k, where, of) => c.count(q(k, where, 'distinct', of),
    { unit: 'person' }), coins: (k, where, of) => c.money(q(k, where, 'sum', of)), lot: (k, where, of) => c.count(q(k, where, 'sum', of),
    { good }), first: (k, where) => c.all(k, { d: w, ...where })[0] ?? null, sets: (effect,
    verb) => does.some((l) => l.effect === effect && (!verb || l.on.verb.includes(verb))),
    pays: does.some((l) => l.effect === 'subsidy') };
}
const line = (frame, fills, when = [], refs = [], people = []) => ({ frame, fills, when, refs, people });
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
const back = (lent) => (lent.backSlot === undefined ? '' : lent.n > 1.01 ? 'them' : 'it');

// ---- the deeds -------------------------------------------------------------------------------------------------------
// charm: how good a story it is, 0 to 10.   gag: a name from show/gags.js.   at: the record that shows it, for the hour and the place.
// one: how a single person's case is told, the best way first.   many: the same for everybody who did it.   got: for Sunday.
const DEEDS = {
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
    size: (x) => x.c.ask(x.q('SOURCE', { who: x.who, good: x.good }, 'sum', 'born')),
    one: (x) => {
      const own = { who: x.who, good: x.good }, born = x.q('SOURCE', own, 'sum', 'born'), n = x.q('CLAIM', { ...own, act: 'surrender' },
        'sum', 'n');
      const cut = x.q('LAW', { law: x.e.law, op: 'amend' }), f = { born: x.c.count(born, { good: x.good }), n: x.c.count(n) };
      return [line('Bred {born} anyway. The town bought {n}.', f, [x.c.is(cut, '>=', 1), x.c.is(n, '>=', 1), x.c.is(born, '>=', 1)]),
        line('Bred {born} at home. The town bought {n}.', f, [x.c.is(n, '>=', 1), x.c.is(born, '>=', 1)]), line('Bred {born} at home.',
        { born: f.born }, [x.c.is(born, '>=', 1)])]; },
    many: (x) => [line('By Sunday, {n} had bred {good} for the town.', { n: x.crowd(), good: x.c.good(x.e, 'good') }, x.pays ? [] :
      [x.c.is(x.q('WHY'), '<', 0)])],
    got: (x) => {
      const n = x.q('CLAIM', { law: x.e.law, good: x.good }, 'sum', 'n');
      return [line('The town bought {n} for {sum}. {who} were breeding them.', { n: x.c.count(n, { good: x.good }), who: x.crowd(),
        sum: x.coins('CLAIM', { law: x.e.law, good: x.good }, 'paid') }, [...(x.pays ? [] : [x.c.is(n, '<', 0)]), x.c.is(n, '>=', 2)])];
        } },
  gather: { charm: 5, gag: null, at: (x) => x.e, size: (x) => (NIGHT.has(x.e.s) && x.e.instead === 'sleep' ? 6 : 0),
    one: (x) => [NIGHT.has(x.e.s) && x.e.instead === 'sleep' && line('Was out catching {good} at {hour}.', { good: x.c.good(x.e, 'good'),
      hour: x.c.hour(x.e, 's') })],
    many: (x) => [line('{n} got out of bed to catch {good}.', { n: x.crowd({ instead: 'sleep' }), good: x.c.good(x.e, 'good') },
      [x.c.is(x.q('WHY', { ...x.same, instead: 'sleep' }), '>=', 3)])],
    got: (x) => [line('{n} got out of bed to catch {good}.', { n: x.crowd({ instead: 'sleep' }), good: x.c.good(x.e, 'good') },
      [x.c.is(x.q('WHY', { ...x.same, instead: 'sleep' }), '>=', 3)])] },
  surrender: { charm: 4, gag: 'queue', at: (x) => x.first('CLAIM', { who: x.who, good: x.good, law: x.e.law }),
    size: (x) => x.c.ask(x.q('CLAIM', { who: x.who, good: x.good, law: x.e.law }, 'sum', 'n')),
    one: (x) => { const own = { who: x.who, good: x.good, law: x.e.law }, n = x.q('CLAIM', own, 'sum', 'n');
      return [line('Handed in {n}. The town paid {sum}.', { n: x.c.count(n, { good: x.good, a: true }), sum: x.coins('CLAIM', own,
        'paid') }, [x.c.is(n, '>=', 1)])]; },
    many: (x) => [line('{who} handed in {n}.', { who: x.people('CLAIM', { good: x.good, law: x.e.law }, 'who'), n: x.lot('CLAIM',
      { good: x.good, law: x.e.law }, 'n') })],
    got: (x) => { const own = { good: x.good, law: x.e.law };
      return [line('The town paid {sum} for {n}.', { sum: x.coins('CLAIM', own, 'paid'), n: x.lot('CLAIM', own, 'n') },
        [x.c.is(x.q('CLAIM', own, 'sum', 'n'), '>=', 2), x.c.is(x.q('CLAIM', own, 'sum', 'paid'), '>', 0)])]; } },
  resell: { charm: 8, gag: 'barrows', at: (x) => x.first('CLAIM', { who: x.who, good: x.good }),
    size: (x) => x.c.ask(x.q('CLAIM', { who: x.who, good: x.good }, 'sum', 'n')),
    one: (x) => {
      const paid = x.q('SALE', { buyer: x.who, made: x.good }, 'last', 'price'), own = { who: x.who, good: x.good, act: 'surrender' };
      const each = { get: 'over', a: x.q('CLAIM', own, 'sum', 'paid'), b: x.q('CLAIM', own, 'sum', 'n') };
      return [line('Bought {a} for {price}. Sold it to the town for {each}.', { a: x.c.good(x.e, 'good', { a: true }),
        price: x.c.money(paid), each: x.c.money(each) }, [x.c.is({ get: 'over', a: each, b: paid }, '>=', 1.5)])]; },
    many: (x) => [line('{n} bought {good} to sell to the town.', { n: x.crowd(), good: x.c.good(x.e, 'good', { many: true }) })],
    got: (x) => { const own = { good: x.good, act: 'surrender' };
      return [line('The town paid {sum} for {n}. {who} had bought theirs that week.', { sum: x.coins('CLAIM', own, 'paid'),
        n: x.lot('CLAIM', own, 'n'), who: x.crowd() }, [x.c.is(x.q('CLAIM', own, 'sum', 'n'), '>=', 2),
        x.c.is(x.q('WHY', x.same, 'distinct', 'who'), '>=', 2)])]; } },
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
      const l = loan(x); if (!l) return []; const mine = l.to === x.who, it = back(l), f = { n: x.c.count(l, 'n', { good: x.good,
        a: true }), who: x.c.name(l, mine ? 'from' : 'to') };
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
    size: (x) => x.c.ask(x.q('SWAP', { a: x.who, gaveGood: x.good }, 'sum', 'gaveN')),
    one: (x) => { const n = x.q('SWAP', { a: x.who, gaveGood: x.good }, 'sum', 'gaveN'), f = { good: x.c.good(x.e, 'good'),
      n: x.c.count(n, { good: x.good }) };
      return [line('Sold no {good}. Swapped {n}.', f, [x.c.is(x.q('SALE', { seller: x.who, made: x.good }), '==', 0), x.c.is(n, '>=',
        1)]), line('Swapped {n} instead of selling.', { n: f.n }, [x.c.is(n, '>=', 1)])]; },
    many: (x) => [line('{who} swapped {n} instead of selling.', { who: x.people('SWAP', { gaveGood: x.good }, 'a'), n: x.lot('SWAP',
      { gaveGood: x.good }, 'gaveN') })],
    got: (x) => DEEDS.swap.many(x) },
  covert: { charm: 8, gag: 'back door', at: (x) => x.first('SALE', { seller: x.who, made: x.good, covert: 1 }),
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
      const pair = (k, a, b, n) => x.c.count(x.q(k, a, 'sum', n), { good: x.good, a: true }), as = { d: x.w, made: x.good };
      const gift = away && x.first('GIFT', { from: away.to, to: x.who, good: x.good });
      return [other && line('Sold {n} to {who}. Bought {m} back.', { n: pair('SALE', { ...as, seller: x.who, buyer: other.buyer }, null,
        'n'), who: x.c.name(other, 'buyer'), m: x.c.count(x.q('SALE', { ...as, seller: other.buyer, buyer: x.who }, 'sum', 'n')) }, [],
        [other]),
      gift && line('Gave {n} to {who}. Was given {m} back.', { n: pair('GIFT', { from: x.who, to: away.to, good: x.good }, null, 'n'),
        who: x.c.name(away, 'to'), m: x.c.count(x.q('GIFT', { from: away.to, to: x.who, good: x.good }, 'sum', 'n')) }, [], [away]),
      away && x.pays && line('Gave {n} to {who}, for the reward.', { n: x.c.count(away, 'n', { good: x.good, a: true }),
        who: x.c.name(away, 'to') }, [], [away])]; },
    many: (x) => [line('{n} passed {good} back and forth between friends.', { n: x.crowd(), good: x.c.good(x.e, 'good') })],
    got: (x) => { const own = { law: x.e.law, good: x.good };
      return [line('The town paid {sum} for {n}. {who} were passing them between friends.',
      { sum: x.coins('CLAIM', own, 'paid'),
      n: x.lot('CLAIM', own, 'n'), who: x.crowd() }, [x.c.is(x.q('CLAIM', own, 'sum', 'n'), '>=', 2)])]; } },
  shift: { charm: 9, gag: 'dawn lamps', at: (x) => { const d = doors(x); return d ? { ...d.now, s: d.now.startSlot } : null; },
    one: (x) => { const d = doors(x);
      return [d && line(d.twelve ? 'Opened at {now}, not at {old}.' : d.now.startSlot < d.old.startSlot ?
        'Opened at {now}. Used to open at {old}.' : 'Opened at {now}, no longer at {old}.', d.f, [], [d.now, d.old])]; },
    many: (x) => [line('{n} changed their opening hours.', { n: x.crowd() })],
    got: (x) => {
      const d = doors(x), a = { k: 'WOKEN', where: { d: x.last }, get: 'count' }, b = x.q('WOKEN'), who = d && x.c.introduce(x.who);
      return [d && x.sets('ban', 'operate') && line('{who}, opened at {now}. Sleep was broken {b} times, against {a} the week before.',
        { who, now: d.f.now, a: x.c.count(a), b: x.c.count(b) }, [x.c.is(a, '>=', 2), x.c.is(b, '>=', 2)], [d.now]), d &&
        line('{who}, opened at {now}, not at {old}.', { who, ...d.f }, [], [d.now, d.old])]; } },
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
    many: (x) => [line('{n} put somebody else’s name over the door.', { n: x.crowd() })], got: (x) => DEEDS.front.many(x) },
  register: { charm: 10, gag: null, at: (x) => x.first('TRADE', { who: x.who }),
    one: (x) => { const t = trade(x); return [t && line(`Went to the courthouse, and came out ${t.a}.`, {}, t.when, [t.e])]; },
    many: (x) => [line('{n} changed trade at the courthouse.', { n: x.crowd() })], got: (x) => { const t = trade(x);
      return [t && line(`{who}, went to the courthouse and came out ${t.a}.`, { who: x.c.introduce(x.who) }, t.when, [t.e])]; } },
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
const others = (good) => Object.keys(GOODS).filter((g) => g !== good);
/** The loan behind a WHY. Whoever must have a thing borrows it, and whoever may not leaves it with a friend. */
const loan = (x) => { const l = x.c.all('LEND', { d: x.e.d, good: x.good }).filter((r) => (x.sets('require') ? r.to : r.from) === x.who);
  return l.find((r) => r.outSlot === x.e.s) ?? l[0] ?? null; };

// ---- which deeds there were -------------------------------------------------------------------------------------------
const FIRMS_TOO = ['sell', 'operate', 'make', 'employ', 'hire', 'work', 'swap', 'let', 'import', 'export'];
const plainDeed = (g) => DEEDS[g.act].charm < 5;
const DOINGS = new Set(['shift', 'relocate', 'split', 'front', 'register', 'permit', 'hire', 'dismiss', 'pay', 'underpay', 'rehouse',
  'falseReport']);
/** Is the act about what the law says? The town is one web, so everything has a little to do with everything. */
function near(e, law, laws) {
  const goods = new Set(law.flatMap((l) => l.on.good ?? []));
  const kin = (g) => goods.has(g) || (e.act === 'relabel' && [...goods].some((k) => GOODS[k].kin === GOODS[g]?.kin));
  if (e.good) return goods.size ? kin(e.good) : !laws.some((l) => l.on.good?.includes(e.good));
  return !DOINGS.has(e.act) || !goods.size || law.some((l) => l.on.verb.some((v) => FIRMS_TOO.includes(v) || v === 'report'));
}
/** The engine laws of a record. A law that was struck out keeps the last it had. */
const ruled = (law) => law?.laws ?? [];

function groupsOf(log, book, days, seen) {
  const groups = new Map(), byId = new Map(book.map((l) => [l.id, l])), live = book.filter((l) => !l.end).flatMap(ruled);
  for (const e of log.list('WHY', { d: days })) {
    const law = byId.get(e.law); if (!law || !DEEDS[e.act] || !near(e, ruled(law), live.filter((l) => !ruled(law).includes(l)))) continue;
    const key = `${e.act} ${e.good ?? ''} ${e.law} ${e.change ?? ''}`, g = groups.get(key) ?? { key,
      dodge: `${e.act} ${e.good ?? ''}`.trim(), law, change: e.change ?? null, act: e.act, list: [], who: new Set(), gain: 0 };
    if (!g.who.has(e.who)) g.list.push(e); g.who.add(e.who); g.gain = Math.max(g.gain, e.gain ?? 0); groups.set(key, g); }
  const mine = (g) => log.list('LAW', { law: g.law.id, d: days }).length > 0;
  for (const g of groups.values()) {
    const n = g.who.size, old = seen.has(g.dodge) ? 8 : 0;
    // the law the player has just written comes first, and the one they found here last
    g.score = DEEDS[g.act].charm + Math.min(4, Math.sqrt(n) * 0.5) + Math.min(3, g.gain / 12) + (mine(g) ? 5 :
      0) - (g.law.via === 'inherited' && !mine(g) ? 5 : 0) - old
      - (plainDeed(g) ? 8 : 0); }
  return [...groups.values()].sort((a, b) => b.score - a.score || (a.key < b.key ? -1 : 1));
}

// ---- cards --------------------------------------------------------------------------------------------------------------
const known = (id) => (id < NAMED ? 4 + (id === NESSA ? 2 : 0) : 0) + (RESPECTED.has(id) ? 1 : 0);
/** The first of several lines that holds, as a checked claim. */
function tell(x, id, lines, more = []) {
  for (const l of lines.filter(Boolean)) { const made = x.c.make(id, { fills: l.fills, when: l.when, refs: [...l.refs, ...more],
    people: [x.who, ...l.people].filter(isPerson) }, l.frame); if (made) return made; }
  return null;
}
/** UP: what the law itself paid this person, else what the shop took, else what they reckoned on. */
function up(x, deed) {
  const own = { who: x.who, law: x.e.law }, sum = x.q('LEDGER', own, 'last', 'sum'), all = x.q('LEDGER', own, 'last', 'total'),
    his = x.p.his, c = x.c;
  if (x.e.change) return tell(x, 'card.up', [line('{sum}, while you paid', { sum: c.money(all) }, [c.is(all, '>=', 1)], c.all('LEDGER',
    { ...own, d: x.w }))]);
  const takes = { get: 'minus', a: x.q('INCOME', { who: x.who, source: 'takings' }, 'sum', 'sum'), b: { k: 'INCOME', where: { who: x.who,
    source: 'takings', d: x.last }, get: 'sum', of: 'sum' } };
  const owed = x.q('CLAIM', own, 'sum', 'owed'), claims = x.c.all('CLAIM', { ...own, d: x.w }).filter((e) => e.owed > 0);
  const l = deed === 'lend' && loan(x)?.to === x.who, price = x.q('SALE', { made: x.good }, 'min', 'price'), earns = ['shift',
    'relocate', 'front', 'split', 'relabel', 'covert', 'swap'].includes(deed);
  const gain = { k: 'WHY', where: { id: x.e.id }, get: 'first', of: 'gain' };
  const PER = { day: 'a day', week: 'a week' }[x.e.per], sums = ['shift', 'relocate', 'split', 'front', 'register', 'pay', 'underpay',
    'hire', 'dismiss'].includes(deed);
  return tell(x, 'card.up', [line('{sum}, paid by the town', { sum: c.money(sum) }, [c.is(sum, '>=', 0.5)], c.all('LEDGER',
    { ...own, d: x.w })), claims.length > 0 && line('{sum}, which the town still owes', { sum: c.money(owed) }, [c.is(owed, '>=', 1)],
    claims.slice(0, 6)), l && line('{sum}, the price of {a}', { sum: c.money(price), a: c.good(x.e, 'good', { a: true }) },
    [c.is(price, '>', 0)], [x.e]), earns && line('{sum} more in the till than last week', { sum: c.money(takes) },
    [c.is(takes, '>=', 4)], c.all('INCOME', { who: x.who, source: 'takings', d: x.w }).slice(-1)), sums && PER &&
    line(`{sum} ${PER}, by ${his} own sums`, { sum: c.money(x.e, 'gain') }, [c.is(gain, '>=', 1), c.is(gain, '<=', DREAM)], [x.e])]);
}
/** The player's own words, with the guilty part marked. A change prints the words that made it, and a ticket the clerk's. */
function wordsOf(law, change, week, guilt) {
  const plain = (text) => ({ text, from: null, to: null, omitted: null }), last = law.history.findLast((h) => h.week === week && h.text);
  if (change || last) return plain(last?.text ?? law.text ?? law.typed);
  if (law.text && law.text !== law.typed) return plain(law.text);                  // changed in an earlier week
  if (law.via === 'offer' && law.toWit) return plain(law.toWit);
  return { text: law.typed, from: guilt?.from ?? null, to: guilt?.to ?? null, omitted: guilt?.omitted ?? null };
}
function placeOf(play, days, at, who) {
  if (Number.isInteger(at.spot) && at.spot >= 0) return at.spot;
  const i = ((at.d - days[0]) * 12 + at.s) * play.P + who, s = play.spot[i]; return s ?? 8;
}

/**
 * Up to three stops, in the order they happen. week: its number. play: the PlayRecord, for days and places.
 * seen: the `dodge` of every stop so far this term, an extra field of a stop, such as 'relabel cake'. Whole stops do too,
 * and then the people in them are spared as well. guilt(event, record): guilty().
 */
export function stops({ log, week, book, play, guilt = () => null, seen = [] }) {
  const no = typeof week === 'number' ? week : week.week, days = [play.firstDay, play.firstDay + 6], out = [], used = new Set(),
    before = [...seen];
  const old = new Set(before.map((s) => s?.dodge ?? s)), met = (id) => before.filter((s) => s?.who === id).length * 2.5;
  const grave = hungry(log, days), groups = groupsOf(log, book, days, old), blame = (e, l) => { try { return e.change ? null :
    guilt(e, l) ?? null; } catch { return null; } };
  const wrong = (e) => SECRET.has(e.act) || banned(book, e) || log.ask({ k: 'OFFENCE', where: { who: e.who, act: e.act,
    good: e.good ?? null, d: days }, get: 'count' }) > 0;
  const add = (kind, g, e, x, card, more = {}) => {
    const deed = DEEDS[g.act], at = more.at ?? deed.at(x) ?? e, found = kind === 'payer' ? null : blame(e, g.law); used.add(e.who);
    out.push({ id: `W${no}S${out.length + 1}`, kind, slot: at.s, day: at.d, who: e.who, spot: placeOf(play, days, at, e.who),
      gag: deed?.gag ?? null, law: g.law.id, change: g.change, legal: !wrong(e), guilt: found, card: { ...card, words: wordsOf(g.law,
      g.change, no, found), paidBy: null }, spreadCount: null, others: [], thread: g.law.via === 'crown' ? 'grey' : kind === 'relief' ?
      'green' : 'red', dodge: g.dodge, ...more.set }); };
  const fresh = new Set(log.list('LAW', { d: days }).map((e) => e.law));
  const inventor = (g) => {
    const list = g.list.filter((e) => !used.has(e.who)), idea = list.find((e) => e.first && e.scheme !== null && e.scheme !== undefined),
      deed = DEEDS[g.act];
    const rank = (e) => known(e.who) - met(e.who) + Math.min(4, Math.sqrt(Math.max(0, deed.size?.(scene(log, g.law, days,
      e)) ?? 0))) + Math.min(2, (e.gain ?? 0) / 20);
    const order = list.length > 40 ? [...list].sort((a, b) => known(b.who) - known(a.who) || b.gain - a.gain).slice(0, 40) : list,
      scored = order.map((e) => [rank(e), e]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).map((s) => s[1]);
    for (const e of [idea, ...scored.slice(0, 5)].filter(Boolean)) {
      const x = scene(log, g.law, days, e), did = tell(x, 'card.did', deed.one(x), [e]); if (!did) continue;
      const who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })], [did.refs[0]]);
        return { e, x, card: { who, did, up: up(x, g.act) } }; }
    return null; };
  const spread = (g, after) => {
    const list = g.list.filter((e) => !used.has(e.who)).sort((a, b) => known(b.who) - met(b.who) - known(a.who) + met(a.who) ||
      b.gain - a.gain || a.id - b.id), n = g.who.size; if (n < 3 || !list.length) return;
    // the crowd is shown after whoever began it, with somebody the player knows in front
    const views = list.slice(0, 12).map((o) => { const y = scene(log, g.law, days, o); return { o, y, at: DEEDS[g.act].at(y) ?? o }; }),
      time = (a) => a.d * 12 + a.s;
    const { o: e, y: x, at } = views.find((v) => time(v.at) >= after) ?? views.reduce((a, b) => (time(b.at) > time(a.at) ? b : a));
    if (time(at) < after) return; const did = tell(x, 'card.did', DEEDS[g.act].many(x), g.list.slice(0, 12)); if (!did) return;
    const who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })], [e]);
    add('spread', g, e, x, { who, did, up: up(x, g.act) }, { at, set: { spreadCount: steps(did),
      others: g.list.filter((o) => o.who !== e.who).map((o) => o.who) } }); };
  if (!grave) {
    for (const g of groups.slice(0, 12)) {
      if (out.length >= 3) break; if (out.some((s) => s.dodge === g.dodge || s.dodge.split(' ')[0] === g.act)) continue;
      if (out.length && (g.score < 5 || plainDeed(g))) continue;
      const f = inventor(g); if (!f) continue;
      add(plainDeed(g) ? 'oddity' : 'inventor', g, f.e, f.x, f.card); if (out.length === 1) spread(g, out[0].day * 12 + out[0].slot); }
  }
  // the law just written is never left out for the sake of the old one, even when all it did was sell buckets
  const own = groups.find((g) => plainDeed(g) && fresh.has(g.law.id) && g.score > -4), f = own && !grave && out.length < 3 &&
    !out.some((s) => fresh.has(s.law)) && inventor(own);
  if (f) add('oddity', own, f.e, f.x, f.card);
  if (out.length < 3) payer(log, book, days, grave, add, used, out.length ? old : new Set());
  if (!out.length && !grave) relief(log, book, days, add);
  return out.sort((a, b) => (a.day - b.day) * 12 + a.slot - b.slot);
}
const VERBS = { breed: ['breed', 'hold', 'keep'], resell: ['buy', 'sell', 'surrender'], gather: ['gather', 'hold'],
  surrender: ['surrender', 'sell'], buy: ['buy', 'hold'], swap: ['swap'], relocate: ['operate'], shift: [] };
/** Whether a ban in force forbids the deed itself, with no hour, place or number in it that might have let it through. */
const banned = (book, e) => e.good && book.filter((l) => !(l.end && l.end.day <= e.d) &&
  l.start.day <= e.d).flatMap(ruled).some((l) => l.effect === 'ban' && l.over === undefined
  && Object.keys(l.on).every((k) => k === 'verb' || k === 'good') && l.on.good?.includes(e.good) &&
    l.on.verb.some((v) => VERBS[e.act]?.includes(v)));
/** How the spread is counted up on the card: one, a few, and the number the card says. */
const steps = (did) => { const n = Object.values(did.fills).find((f) => f.form?.unit === 'person').value; return n < 3 ? [n] :
  [1, Math.max(2, Math.round(Math.sqrt(n))), n]; };
/** True if more than one in twenty went without supper on any night of the week. */
const hungry = (log, days) => { for (let d = days[0]; d <= days[1];
  d++) if (log.ask({ k: 'SUPPER', where: { d, ate: 0 }, get: 'count' }) > HUNGRY) return true; return false; };

const FOR = { keep: 'keeping {good}', sell: 'selling {good}', breed: 'breeding {good}', surrender: 'handing in {good}',
  gather: 'catching {good}', swap: 'swapping {good}', buy: 'buying {good}', open: 'being open', work: 'working',
  import: 'landing {good}', export: 'shipping {good}', make: 'making {good}', let: 'letting a room', lend: 'lending {good}' };
/** Whoever paid the most in fines, or in a hungry week, whoever went without for longest. */
function payer(log, book, days, grave, add, used, old) {
  const byId = new Map(book.map((l) => [l.id, l]));
  if (grave) {
    const law = book.findLast((l) => !l.end && l.via !== 'inherited' && ruled(l).some((r) => r.on.good?.some((g) => FOOD.includes(g))));
      if (!law) return;
    const worst = log.list('SUPPER', { d: days, ate: 0 }).sort((a, b) => b.nights - a.nights || known(b.who) - known(a.who) ||
      a.who - b.who)[0], e = { ...worst, act: 'hungry', law: law.id }, x = scene(log, law, days, e);
    const n = x.q('SUPPER', { who: e.who, ate: 0 }), did = tell(x, 'card.did', [line('Went without supper on {n}.',
      { n: x.c.count(n, { unit: 'night' }) })], [worst]), who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })],
      [worst]);
    if (did && who) add('payer', { act: 'hungry', law, change: null, dodge: 'hungry' }, e, x, { who, did, up: null },
      { at: worst, set: { legal: true, thread: 'grey' } });
    return; }
  const sums = new Map(), fines = log.list('FINE', { d: days }).filter((f) => isPerson(f.payer) && byId.has(f.law) &&
    !old.has(`fined ${f.law}`) && !used.has(f.payer) && f.paid > 0);
  for (const f of fines) { const k = `${f.payer} ${f.law}`, s = sums.get(k) ?? { f, sum: 0 }; s.sum += f.paid; sums.set(k, s); }
  const best = [...sums.values()].sort((a, b) => b.sum / 12 + known(b.f.payer) - a.sum / 12 - known(a.f.payer) || a.f.id - b.f.id)[0];
    if (!best) return;
  const { f } = best, law = byId.get(f.law), e = { ...f, who: f.payer }, x = scene(log, law, days, e), own = { payer: f.payer,
    law: f.law }, sum = x.coins('FINE', own, 'paid');
  const dear = x.c.law.kinds.includes('cap') && { let: 'asking too much rent', sell: 'asking too much for {good}' }[f.act];
  const few = x.c.law.laws.some((l) => l.effect === 'require' && l.limit > 1) ? 'having too few {good}' : 'having no {one}';
  const doing = f.act === 'make' && GOODS[f.good]?.wild ? 'catching {good}' : FOR[f.act];             // nobody makes a fish
  const why = dear || (!x.sets('require') ? doing : f.act === 'keep' ? few : doing && `not ${doing}`), n = x.q('FINE', own), fills = { sum,
    ...(why?.includes('{good}') && { good: x.c.good(f, 'good') }), ...(why?.includes('{one}') && { one: x.c.good(f, 'good',
    { one: true }) }) };
  const did = tell(x, 'card.did', [why && line(`Was fined {times} for ${why}. Paid {sum}.`, { ...fills, times: x.c.times(n) },
    [x.c.is(n, '>=', 2)]), why && line(`Was fined {sum} for ${why}.`, fills), line('Paid {sum} in fines.', { sum })], [f]);
  const who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })], [f]);
  if (did && who) add('payer', { act: 'fined', law, change: null, dodge: `fined ${law.id}` }, e, x, { who, did, up: null },
    { at: f, set: { legal: false } });
}

/** A law that everybody kept, and nobody had to do anything about. */
function relief(log, book, days, add) {
  const law = book.findLast((l) => !l.end && l.start.day === days[0]), all = law ? log.list('INSPECT', { d: days, law: law.id }) : [];
  if (all.length < 10 || !all.every((i) => i.passed)) return;
  const i = all.toSorted((a, b) => known(b.who) - known(a.who) || a.id - b.id).find((v) => isPerson(v.who)),
    e = { ...i, act: 'inspected' }, x = scene(log, law, days, e);
  const n = x.q('INSPECT', { law: law.id }), failed = x.q('INSPECT', { law: law.id, passed: false });
  const did = tell(x, 'card.did', [line('Was inspected, and passed. So was everybody else.', {}, [x.c.is(failed, '==', 0),
    x.c.is(n, '>=', 10)])], [i]);
  const who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })], [i]);
  if (did && who) add('relief', { act: 'inspected', law, change: null, dodge: 'inspected' }, e, x, { who, did, up: null }, { at: i });
}

// ---- Sunday ---------------------------------------------------------------------------------------------------------------
/** What you wrote, what you got, who did best out of it, and whose opinion of you changed most. history: the weeks before this one. */
export function sunday(week, history = []) {
  const { days, book } = week, log = createLog([...history.map((w) => w.log), week.log]), plain = hungry(log, days);
  const wrote = log.list('LAW', { d: days[0] }).filter((e) => e.typed && e.op !== 'expire').at(-1)?.typed ?? null;
  return { wrote, got: plain ? famine(log, days, book) : gotOf(log, week, days), best: plain ? null : bestOf(log, week, days),
    person: moved(log, week, days), plain };
}
const nobody = (law, d) => ({ id: 0, k: 'WHY', who: -1, act: '', good: null, law, d, s: 0 });
function famine(log, days, book) {
  const x = scene(log, book[0] ?? null, days, nobody(null, days[0])), row = log.list('SUPPER', { d: days, ate: 0 })[0];
  return tell(x, 'sunday.got', [line('{n} went without supper at least once this week.', { n: x.people('SUPPER', { ate: 0 }, 'who') },
    [], [row])]);
}
function gotOf(log, week, days) {
  const groups = groupsOf(log, week.book, days, new Set()), fresh = new Set(log.list('LAW', { d: days }).map((e) => e.law));
  const first = week.stops?.find((s) => fresh.has(s.law) && s.kind === 'spread')?.dodge;
  const worth = (g) => (g.dodge === first ? 200 : 0) + (fresh.has(g.law.id) && DEEDS[g.act].charm > 2 ? 100 : 0) + g.score;
  const stopOf = (e, g) => week.stops?.find((s) => s.who === e.who && s.dodge === g.dodge && s.kind !== 'spread');
  const cast = (e, g) => (stopOf(e, g) ? 1 : 0), shops = (e, g) => stopOf(e,
    g)?.card.did.refs.map((f) => log.get(f)?.firm).filter(Number.isInteger) ?? [];
  let alone = null;
  // where people spent their afternoon is not what anybody got from a law
  for (const g of groups.filter((o) => DEEDS[o.act].charm > 2).sort((a, b) => worth(b) - worth(a)).slice(0, 10)) 
    for (const e of [...g.list].sort((a, b) => cast(b, g) - cast(a, g)).slice(0, 4)) {
    const x = scene(log, g.law, days, e); x.shops = shops(e, g);
    const made = tell(x, 'sunday.got', DEEDS[g.act].got(x), g.list.slice(0, 12)); if (!made) continue;
    if (!made.text.startsWith('One person')) return made;
    if (fresh.has(g.law.id)) alone ??= made;                    // what one person did is news only when nobody did anything else
    break; }
  if (alone) return alone;
  const x = scene(log, null, days, nobody(null, days[0])), purse = log.list('TREASURY',
    { d: days }).filter((t) => t.balance !== undefined);
  const fines = x.q('FINE', { paid: [0.01, 1e9] });
  const visits = x.q('INSPECT', {}, 'distinct', 'home'), failed = x.q('INSPECT', { passed: false });
  return tell(x, 'sunday.got', [
    line('{n} were paid, {sum} in all.', { n: x.c.count(fines, { unit: 'fine' }), sum: x.coins('FINE', {}, 'paid') },
      [x.c.is(fines, '>=', 2)], log.list('FINE', { d: days }).slice(0, 12)),
    line('The inspector called at {n}. Everybody passed.', { n: x.c.count(visits, { unit: 'house' }) }, [x.c.is(visits, '>=', 2),
      x.c.is(failed, '==', 0)], log.list('INSPECT', { d: days }).slice(0, 12)),
    purse.length > 1 && line('The chest held {a} on Monday and {b} on Sunday.', { a: x.c.money(purse[0], 'balance'),
      b: x.c.money(purse.at(-1), 'balance') }, [], [purse.at(-1), purse[0]])]);
}
/** Whoever did best out of the book: by this week's law, by the one it ended, by their own reckoning, or behind a counter. */
function bestOf(log, week, days) {
  const book = new Map(week.book.map((l) => [l.id, l])), fresh = new Set(log.list('LAW', { d: days }).map((e) => e.law));
  const rows = log.list('LEDGER', { d: days }).filter((e) => book.has(e.law)), lines = [];
  const top = (list, of) => list.sort((a, b) => b[of] + known(b.who) - a[of] - known(a.who) || a.id - b.id)[0];
  const add = (e, make) => e && lines.push([e, make]);
  const paid = (of, start, end) => (x, e) => {
    const own = { who: e.who, law: e.law, d: [0, days[1]] }, f = { who: x.c.introduce(e.who), sum: x.c.money(e, of) };
    return [line(`{who}. ${start} ${x.p.him} {sum} for {good}${end}.`, { ...f, good: x.c.good(x.q('CLAIM', own, 'last', 'good')) },
      [x.c.is(x.q('CLAIM', own, 'distinct', 'good'), '==', 1)], [e]), line(`{who}. ${start} ${x.p.him} {sum}${end}.`, f, [], [e])]; };
  const town = paid('sum', 'The town paid', ''), old = paid('total', 'The old law paid', ' before it ended');
  add(top(rows.filter((e) => fresh.has(e.law) && e.sum >= 1), 'sum'), town);
  add(top(rows.filter((e) => fresh.has(e.law) && e.sum === 0 && e.total >= 2), 'total'), old);
  const cast = new Set((week.stops ?? []).map((s) => s.who)), before = { source: 'takings', d: [days[0] - 7, days[0] - 1] };
  add(top(rows.filter((e) => cast.has(e.who) && e.sum >= 16), 'sum'), town);
  for (const s of (week.stops ?? []).filter((t) => t.card.up && t.kind !== 'spread'))
    add(log.list('WHY', { d: days, who: s.who, law: s.law }).find((w) => w.gain <= DREAM &&
      w.gain * ({ day: 7, week: 1 }[w.per] ?? 0) >= 20),
      (x, e) => [line(`{who}: {sum} ${e.per === 'day' ? 'a day' : 'a week'}, by ${x.p.his} own sums.`, { who: x.c.introduce(e.who),
      sum: x.c.money(e, 'gain') }, [], [e])]);
  add(top(rows.filter((e) => e.sum >= 4), 'sum'), town);
  const tills = new Map();
  for (const e of log.list('INCOME', { d: days, source: 'takings' })) if (isPerson(e.who))
    tills.set(e.who, { ...e, sum: (tills.get(e.who)?.sum ?? 0) + e.sum });
  const till = (e, where) => ({ k: 'INCOME', where: { who: e.who, source: 'takings', d: days, ...where }, get: 'sum', of: 'sum' });
  // read once: a question for each till takes a tenth of a second on a phone
  const last = new Map(); for (const e of log.list('INCOME', before)) last.set(e.who, (last.get(e.who) ?? 0) + e.sum);
  const grown = [...tills.values()].map((e) => ({ ...e, more: e.sum - (last.get(e.who) ?? 0) }));
  const traded = (e) => (last.get(e.who) ?? 0) >= 2;
  add(top(grown.filter((e) => e.more >= 20 && traded(e)), 'more'),
    (x, e) => [line('{who}. Took in {sum}, against {old} the week before.', { who: x.c.introduce(e.who), sum: x.c.money(till(e)),
    old: x.c.money(till(e, before)) }, [], [e])]);
  add(top(grown, 'sum'), (x, e) => [line('{who}. Took in {sum} this week.', { who: x.c.introduce(e.who), sum: x.c.money(till(e)) }, [],
    [e])]);
  for (const [e, make] of lines) {
    const x = scene(log, book.get(e.law) ?? null, days, e), made = tell(x, 'sunday.best', make(x, e)); if (made) return made; }
  return null;
}
/** Why somebody thinks better or worse of you, where one record gives a reason that a person would give. */
const REASON = {
  fined: (x, he) => { const f = x.first('FINE', { payer: x.who }); return f && [`${he} paid {sum} in fines.`,
    { sum: x.coins('FINE', { payer: x.who }, 'paid') }, f]; },
  taxed: (x, he) => { const t = x.first('TAX', { who: x.who }); return t && [`${he} paid {sum} in tax.`,
    { sum: x.coins('TAX', { who: x.who }, 'sum') }, t]; },
  'paid by the town': (x, he) => { const l = x.first('CLAIM', { who: x.who }); return l && [`The town paid ${x.p.him} {sum}.`,
    { sum: x.coins('CLAIM', { who: x.who }, 'paid') }, l]; },
  hunger: (x, he) => { const s = x.first('SUPPER', { who: x.who, ate: 0 }), n = x.q('SUPPER', { who: x.who, ate: 0 });
    return s && [`${he} went without supper on {when}.`, { when: x.c.ask(n) > 1 ? x.c.count(n, { unit: 'night' }) : x.c.day(s, 'd') },
      s]; },
  'sleepless nights': (x, he) => { const s = x.first('WOKEN', { who: x.who }); return s && [`${he} was woken {n}.`,
    { n: x.c.times(x.q('WOKEN', { who: x.who })) }, s]; },
  'lost work': (x, he) => [`${he} lost ${x.p.his} job.`, {}, null], eviction: (x, he) => [`${he} was turned out of ${x.p.his} house.`,
    {}, null], 'no roof': (x, he) => [`${he} has no house.`, {}, null],
  'false reports': (x, he) => [`Somebody reported ${x.p.him}, and it was not true.`, {}, null], 'short pay': (x,
    he) => [`${he} was paid short.`, {}, null],
  rent: (x, he) => { const r = x.first('RENT', { payer: x.who }); return r && [`${he} paid {sum} in rent.`,
    { sum: x.c.money(r, 'paid') }, r]; } };
function moved(log, week, days) {
  const cards = new Set((week.stops ?? []).map((s) => s.who)), rows = log.list('TRUST',
    { d: days[1] }).filter((e) => e.new !== undefined && isPerson(e.who) && Math.abs(e.new - e.old) >= 2);
  const size = (e) => Math.abs(e.new - e.old) + known(e.who) + (cards.has(e.who) ? 3 : 0);
  let dumb = null;
  for (const e of rows.sort((a, b) => size(b) - size(a) || a.id - b.id).slice(0, 12)) {
    const x = scene(log, null, days, { ...nobody(null, days[0]), who: e.who }), less = e.new < e.old, sums = new Map();
    for (const t of log.list('TRUST', { d: days, who: e.who })) if (t.delta) sums.set(t.why, (sums.get(t.why) ?? 0) + t.delta);
    const why = [...sums].filter(([k, v]) => v < 0 === less && REASON[k]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0];
    const r = why && REASON[why](x, x.p.he.charAt(0).toUpperCase() + x.p.he.slice(1)); if (!r) { dumb ??= [x, less, e]; continue; }
    const made = opinion(x, less, e, ` ${r[0]}`, r[1], [x.first('TRUST', { who: e.who, why }), r[2], e]); if (made) return made; }
  return dumb && opinion(...dumb, '', {}, [dumb[2]]);
}
const opinion = (x, less, e, why, fills, refs) => tell(x, 'sunday.person',
  [line(`{who}, thinks ${less ? 'less' : 'better'} of you than on Monday.${why}`, { who: x.c.introduce(e.who), ...fills },
  [x.c.is({ k: 'TRUST', where: { id: e.id }, get: 'count' }, '==', 1)], refs.filter(Boolean))]);
