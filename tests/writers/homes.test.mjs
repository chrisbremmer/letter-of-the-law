// node --test "tests/writers/homes.test.mjs"
// Every line bound in game/story/bind/homes.js, twice over: small logs in which it is true, with the exact sentences, and for each
// clause of its condition a log in which only that clause fails. The logs are written by the real recorder in strict mode, so a field
// that CONTRACTS 7.3 does not have is an error here.
//   SHOW=1 node tests/writers/homes.test.mjs   prints every sentence, for reading aloud
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRecords, createLog } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import { fromShort } from '../../game/clerk/rules.js';
import binders, { DROPPED } from '../../game/story/bind/homes.js';

addFrames(LINES);
const START = 28, WEEK = [28, 34];                                               // the law begins on Monday of week 2
// ---- laws -----------------------------------------------------------------------------------------------------------
const COINS = { coin: 2, sixpence: 1, person: 1 };
const law = (typed, short, more = {}) => { const rules = fromShort(short);
  return { id: 'L1', n: 1, typed, rules, laws: [], history: [], amounts: rules.filter((r) => r.amt).map((r) => r.amt.n * COINS[r.amt.unit]),
      fine: null, ...more }; };
const PER_HOUSE = (n = 3) => law(`Every house pays ${n} shillings a week`, `tax live amt=${n}c#household`);
const SHARING = law('Tax people who share a house', 'tax live amt=1c if=qty>1');
const AT_MOST = (n = 2, fine = 12) => law(`No more than ${n} to a house`, `cap live amt=${n}p`, { fine });
const STREET = (n = 2, at = 'hook_street') => law(`Everybody there pays ${n} shillings`, `tax live amt=${n}c at=${at}`);
const RENT_CAP = (n = 5) => law(`No rent above ${n} shillings a week`, `cap rent house amt=${n}c`);
const NO_EVICTION = law('Nobody may be put out', 'ban evict');
// ---- records --------------------------------------------------------------------------------------------------------
const lawOf = (l, op = 'start', d = START) => ['LAW', { d, s: 0, law: l.id, op, do: l.rules.map((r) => r.do), typed: l.typed, toWit: null,
    oldText: '', newText: l.typed,
  fine: l.fine, amounts: l.amounts, supplied: {}, endDay: null }];
const house = (home, folk, o = {}) => { const { d = 0, ...x } = o;
  return ['HOUSE', { d, s: 3, home, folk, beds: 4, owner: folk[0] ?? 2, ask: 24, empty: !folk.length, shut: false, why: null, burnt: false,
      ...x }]; };
const roofless = (who, d, is = true) => ['HOUSE', { d, s: 3, who, roofless: is }];
const because = (who, d, act = 'rehouse', o = {}) => ['WHY', { d, s: 3, who, act, good: act === 'rehouse' ? null : 'lodging', law: 'L1',
    change: null, instead: 'stay', gain: 3,
  per: 'week', joint: false, first: false, scheme: null, ...o }];
const move = (who, from, to, d, already = [], o = {}) => ['MOVE', { d, s: 3, who, from, to, fromSpot: 3, toSpot: 1, cost: 3, already,
    ...o }];
const moves = (...a) => [move(...a), because(a[0], a[3])];
const ledger = (who, sum, d = 34) => ['LEDGER', { d, s: 11, who, law: 'L1', sum, total: sum }];
const rent = (home, landlord, payer, d, asked, o = {}) => ['RENT', { d, s: 5, home, landlord, payer, form: 'rent', asked, paid: asked,
    owed: 0, ...o }];
const fine = (who, d, sum, by = -1, o = {}) => ['FINE', { d, s: 5, who, law: 'L1', act: 'share', good: null, sum, paid: sum, spot: 3, by,
    payer: who, days: 0, ...o }];
const row = (home, next, street = 3) => ['STREET', { d: 0, s: 3, home, street, number: home + 1, next }];
const hold = (who, good, n, d, s = 11) => ['HOLD', { d, s, who, good, n }];
const inspect = (home, d, s = 5) => ['INSPECT', { d, s, home, who: 0, law: 'L1', items: [], passed: false }];
const draft = (l) => ['DRAFT', { d: START, s: 0, goods: [], spots: [], hours: [], amounts: l.amounts, typed: l.typed }];
const breakfast = (n, d) => Array.from({ length: n }, (_, who) => ['MONEY', { d, s: 3, who, coins: 20 }]);

function logOf(rows) {
  const rec = createRecords({ day: 0, slot: 0, names: [] }, { base: 21, strict: true }), weeks = new Set();
  const all = [['TREASURY', { d: 0, s: 3, balance: 1600 }], ...rows].sort((a, b) => a[1].d - b[1].d || a[1].s - b[1].s);
  for (const [k, f] of all) { rec[k.toLowerCase()](f); weeks.add(Math.floor((f.d - 21) / 7) + 1); }
  return createLog([...weeks].sort((a, b) => a - b).map((w) => rec.week(w)));
}
const spoken = (id) => ['gossip', 'petition'].includes(LINES[id].kind);
/** Every claim that comes out of a scene, checked again as it would be on the page. */
function claims(id, { law: l, rows, week = WEEK }) {
  const log = logOf(rows), c = binder(log, { law: l, days: week, speech: spoken(id) }), before = failed.n;
  const made = binders[id](c).map((x) => c.make(id, x)).filter(Boolean);
  assert.equal(failed.n, before, `${id}: ${JSON.stringify(failed.last)}`);
  for (const x of made) { assert.deepEqual(check(structuredClone(x), log), { ok: true, bad: [] }); assert.ok(x.refs.length); }
  return made;
}

// ---- the lines ------------------------------------------------------------------------------------------------------
// scene(o) -> { law, rows, week? }. says: [o, sentences]. fails: clause -> o, or a change to the rows. Every scene is true but for that
// clause.
const CASES = {};
const line = (id, scene, says, fails, people) => { CASES[id] = { scene, says, fails, people }; };
const same = ([k, f], kind, where) => k === kind && Object.entries(where).every(([x, v]) => JSON.stringify(f[x]) === JSON.stringify(v));
const cut = (kind, where = {}) => (s) => { const rows = s.rows.filter((r) => !same(r, kind, where));
assert.notEqual(rows.length, s.rows.length, `nothing cut: ${kind}`); return { ...s, rows }; };
const alter = (kind, where, change) => (s) => { let n = 0; const rows = s.rows.map((r) => (same(r, kind, where)
    ? (n++, [r[0], { ...r[1], ...change }]) : r));
  assert.ok(n, `nothing altered: ${kind}`); return { ...s, rows }; };
const add = (...rows) => (s) => ({ ...s, rows: [...s.rows, ...rows] });
/** Every home in the scene has its row in STREET, as at the founding: then a count of houses is a count of all of them. */
const listed = (scene) => (o) => { const s = scene(o), has = (kind, h) => s.rows.some(([k, f]) => k === kind && f.home === h);
  const homes = [...new Set(s.rows.filter(([k]) => k === 'HOUSE').map(([, f]) => f.home))].filter((h) => h !== undefined);
  return add(...homes.filter((h) => !has('STREET', h)).map((h) => row(h, -1, 4)))(s); };
const under = (l) => (s) => ({ ...s, law: { ...l, id: 'L1' }, rows: s.rows.map((r) => (r[0] === 'LAW' && r[1].op === 'start' ? lawOf(l)
    : r)) });

const sharers = ({ folk = [0, 10, 11, 7, 8, 9], beds = 4, n = 3, payer = 12 } = {}) => { const l = PER_HOUSE(n);
  return { law: l, rows: [lawOf(l), house(0, folk, { beds }), house(1, [payer]), ledger(payer, -2 * n)] }; };
const notFull = { 'as many beds as people': { beds: 6 }, 'the tax is not by the house': under(law('x', 'tax live amt=3c')) };
const taxLaw = under(law('x', 'tax live amt=3c'));                                // by the head
line('crowding-gossip-01', sharers, [{}, { folk: [11, 1, 2], beds: 2 }], { ...notFull, 'nobody paid a whole tax': cut('LEDGER') });

const joined = ({ who = 8, friend = 0, day = 31, first = 28, stay = [who, friend, 1] } = {}) => { const l = PER_HOUSE();
  return { law: l, rows: [lawOf(l), house(0, [1]), house(5, [who]), house(6, [friend]), ...moves(friend, 6, 0, first, [1]),
      ...moves(who, 5, 0, day, [1, friend]),
    house(0, stay, { d: day, owner: 1 })] }; };
line('crowding-gossip-02', joined, [{}, { who: 13, friend: 10, day: 33, first: 30 }], { 'not because of the tax': cut('WHY', { who: 8 }),
  'the friend came for another reason': cut('WHY', { who: 0 }), 'the friend came later': { first: 32 },
      'the friend was not there': alter('MOVE', { who: 8 }, { already: [1] }),
  'the friend has left': { stay: [8, 1] }, 'taxed by the head': taxLaw });

const emptyNext = ({ folk = [0, 1, 3], ask = 24, next = {}, prev = [], n = 3 } = {}) => { const l = PER_HOUSE(n);
  return { law: l, rows: [lawOf(l), row(0, 1), row(1, 2), row(2, -1), house(0, prev), house(1, folk), house(2, [], { ask, ...next }),
      house(9, [12]), ledger(12, -2 * n)] }; };
line('crowding-gossip-05', emptyNext, [{}, { folk: [5, 7, 8, 10, 11], ask: 30, n: 2 }],
    { 'only two of them': { folk: [0, 1] }, 'somebody next door': { next: { folk: [4], empty: false } },
  'somebody on the other side': { prev: [4] }, 'it is shut': { next: { shut: true } }, 'it burnt down': { next: { burnt: true } },
      'nobody paid a whole tax': cut('LEDGER'), 'taxed by the head': taxLaw });

const beastly = ({ who = 0, good = 'rat', n = 31, day = 28 } = {}) => { const l = PER_HOUSE();
  return { law: l, rows: [lawOf(l), house(0, [1]), house(5, [who]), ...moves(who, 5, 0, day, [1]), house(0, [1, who], { d: day }),
      hold(who, good, n, day - 1), hold(who, good, n, day)] }; };
line('crowding-gossip-11', beastly, [{}, { who: 9, good: 'goose', n: 4, day: 30 }, { who: 7, good: 'hen', n: 9, day: 32 }],
    { 'one animal': { n: 1 }, 'not because of the tax': cut('WHY'),
  'counted on another day': alter('HOLD', {}, { d: 27 }), 'the speaker was not there': alter('MOVE', {}, { already: [3] }),
      'taxed by the head': taxLaw }, [1]);

const fined = ({ folk = [4, 0, 1, 12, 13, 10], sum = 12, stay = folk, paid = sum, n = 2 } = {}) => { const l = AT_MOST(n, sum);
  return { law: l, rows: [lawOf(l), house(0, folk), fine(folk[0], 30, sum, -1, { paid }), house(0, stay, { d: 33 })] }; };
line('crowding-gossip-15', fined, [{}, { folk: [10, 11, 5, 9], sum: 4 }],
    { 'one of them has left': { stay: [4, 0, 1, 12, 13] }, 'it was not paid': { paid: 0 },
  'another sum than the law says': alter('FINE', {}, { sum: 10, paid: 10 }), 'fined under another law': alter('FINE', {}, { law: 'L2' }) });

const onward = ({ me = 1, host = 8, day = 31 } = {}) => { const l = PER_HOUSE();
  return { law: l, rows: [lawOf(l), house(0, [host]), house(1, [me]), house(2, [3]), ...moves(me, 1, 0, 28, [host]),
      ...moves(host, 0, 2, day, [3])] }; };
line('crowding-gossip-17', onward, [{}, { host: 11, day: 33 }], { 'I came for another reason': cut('WHY', { who: 1 }),
    'so did the host': cut('WHY', { who: 8 }), 'the same day': { day: 28 },
  'to an empty house': alter('MOVE', { who: 8 }, { already: [] }), 'from some other house': alter('MOVE', { who: 8 }, { from: 7 }),
      'taxed by the head': taxLaw }, [1]);

const lordly = ({ lord = 2, me = [10], day = 28, asked = 28, n = 6, later = [] } = {}) => { const l = PER_HOUSE(n);
  return { law: l, rows: [lawOf(l), house(0, me, { owner: lord }), house(5, [lord]), house(9, [12]), rent(0, lord, me[0], 25, asked),
      ...moves(lord, 5, 0, day, me),
    house(0, [...me, lord], { d: day, owner: lord }), ledger(12, -2 * n), ...later] }; };
line('crowding-gossip-18', lordly, [{}, { lord: 32, me: [10, 11], asked: 18, n: 3 }],
    { 'rent was charged since': { later: [rent(0, 2, 10, 32, 28)] }, 'not because of the tax': cut('WHY'),
  'less than a week ago': { day: 30 }, 'not the owner': alter('HOUSE', { home: 0 }, { owner: 33 }), 'no rent before': cut('RENT'),
      'nobody paid a whole tax': cut('LEDGER') }, [10]);

const crowds = ({ before = 12, later = 8, people = 203 } = {}) => { const l = PER_HOUSE(), at = Array.from({ length: before }, (_, i) => i);
  return { law: l, rows: [lawOf(l), ...at.map((h) => house(h, [h])), ...at.slice(later).map((h) => house(h, [], { d: 30 })),
      ...breakfast(203, 28), ...breakfast(people, 34)] }; };
line('crowding-headline-01', listed(crowds), [{}, { before: 78, later: 41 }], { 'fewer by less than a quarter': { later: 10 },
    'somebody has left town': { people: 202 }, 'nobody counted the people': cut('MONEY'), 'taxed by the head': taxLaw });

const constable = ({ folk = [6, 7, 10, 11, 12, 13], sum = 12, by = 6, other = [1, 2], n = 2, paid = sum } = {}) => { const l = AT_MOST(n,
    sum);
  return { law: l, rows: [lawOf(l), house(0, folk), house(1, other), house(2, [3]), fine(7, 30, sum, by, { paid }),
      house(0, folk, { d: 32, ask: 25 })] }; };
line('crowding-headline-03', listed(constable), [{}, { folk: [7, 6, 0], sum: 6 }],
    { 'another house over the limit': { other: [1, 2, 3] }, 'fined by somebody else': { by: 1 }, 'not paid': { paid: 0 },
  'within the limit': { n: 6 }, 'the constable lives elsewhere': { folk: [7, 10, 11] } });

const loners = ({ before = 2, later = 5, beds = 4, who = 11 } = {}) => { const l = SHARING, rows = [lawOf(l)];
  for (let h = 0; h < before; h++) rows.push(house(h, [40 + h], { beds: 2 })); for (let h = before; h < later;
  h++) rows.push(house(h, [40 + h, 80 + h], { beds: 2 }), house(h, [40 + h], { d: 30, beds: 2 }));
  rows.push(house(60, [who, 100], { beds }), house(60, [who], { d: 29, beds })); return { law: l, rows }; };
line('crowding-headline-07', listed(loners), [{}, { before: 12, later: 17, who: 8 }],
    { 'one before': { before: 1 }, 'up by less than half': { before: 5, later: 6 }, 'two beds': { beds: 2 },
    'a tax on every house': under(PER_HOUSE()) });

line('crowding-caption-01', sharers, [{}, { folk: [5, 1, 2, 3, 4], beds: 3 }], notFull);

const landlordMoves = ({ lord = 2, friend = 3, n = 9, day = 29, l = PER_HOUSE() } = {}) => ({ law: l,
    rows: [lawOf(l), house(0, [friend]), house(5, [lord]),
  ...Array.from({ length: n - 1 }, (_, i) => house(10 + i, [50 + i], { owner: lord })), ...moves(lord, 5, 0, day, [friend]),
      house(0, [friend, lord], { d: day }), house(5, [], { d: day, owner: lord })] });
line('crowding-caption-02', listed(landlordMoves), [{}, { lord: 34, friend: 13, n: 14, l: SHARING }],
    { 'one house': { n: 1 }, 'not because of the law': cut('WHY'), 'not a landlord': { lord: 8 },
  'the house is another\'s': alter('HOUSE', { home: 0 }, { owner: 33 }) });

const lodger = ({ me = 1, friend = 10, day = 29, heir = friend, before = [me, friend], l = PER_HOUSE() } = {}) => ({ law: l,
    rows: [lawOf(l), house(0, before, { owner: me }), house(1, [3]),
  ...moves(me, 0, 1, day, [3]), house(0, [friend], { d: day, owner: heir })] });
const lodgerFails = { 'not because of the law': cut('WHY'), 'it went to somebody else': { heir: 33 },
    'they were not a lodger': { before: [1] },
  'it was not the owner\'s': alter('HOUSE', { home: 0, d: 0 }, { owner: 33 }) };
line('crowding-caption-05', lodger, [{}, { friend: 0, day: 32, l: AT_MOST() }], lodgerFails, [1]);

const still = ({ folk = [0, 1, 10], came = folk, ended = 35 } = {}) => { const l = PER_HOUSE();
  return { law: l, week: [35, 41], rows: [lawOf(l), lawOf(l, 'repeal', ended), ...folk.map((p, i) => house(i + 1, [p])),
      ...came.flatMap((p, i) => moves(p, folk.indexOf(p) + 1, 0, 29 + i, [])),
    house(0, folk, { d: 33 })] }; };
line('crowding-caption-06', still, [{}, { folk: [0, 1, 10, 11, 12, 13] }],
    { 'two of them': { folk: [0, 1] }, 'one was there before': { came: [0, 1] }, 'one came for another reason': cut('WHY', { who: 1 }),
  'the law stands': cut('LAW', { op: 'repeal' }) });

const split = ({ folk = [4, 0, 1, 3, 12, 13], me = [8] } = {}) => { const l = PER_HOUSE();
return { law: l, rows: [lawOf(l), house(0, folk), house(1, me), ledger(me[0], -6)] }; };
line('crowding-petition-01', split, [{}, { folk: [10, 11, 5] }], { 'two in the house': { folk: [4, 0] },
    'I do not live alone': { me: [8, 9] }, 'taxed by the head': taxLaw }, [8]);

const inspected = ({ folk = [0, 1, 3, 4, 5, 7], n = 2, day = 29 } = {}) => { const l = AT_MOST(n);
return { law: l, rows: [lawOf(l), house(0, folk), inspect(0, day)] }; };
line('crowding-petition-02', inspected, [{}, { folk: [0, 1, 3, 4, 5], n: 3, day: 32 }],
    { 'no more than allowed': { n: 6 }, 'nobody inspects it': cut('INSPECT'),
    'he comes about another law': alter('INSPECT', {}, { law: 'L2' }),
  'the law sets two figures': (s) => ({ ...s, rows: s.rows.map((r) => (r[0] === 'LAW' ? [r[0], { ...r[1], amounts: [2, 12] }] : r)) }) },
      [0]);

line('crowding-petition-03', lodger, [{}, { friend: 9, day: 31 }], { ...lodgerFails, 'a limit, not a tax': { l: AT_MOST() } }, [1]);

const nextDoor = ({ me = 1, friend = 12, since = 14, day = 29, to = 1, l = SHARING } = {}) => ({ law: l,
    rows: [lawOf(l), row(0, 1), row(1, 2), row(2, -1),
  house(0, [friend]), house(0, [friend, me], { d: since }), house(0, [friend, me], { d: 25, ask: 30 }), house(1, []), house(2, []),
      ...moves(me, 0, to, day, []), house(0, [friend], { d: day }), house(to, [me], { d: day })] });
line('crowding-petition-05', nextDoor, [{}, { friend: 5, since: 1, day: 30 }],
    { 'one week': { since: 21 }, 'not because of the law': cut('WHY'), 'two doors down': { to: 2 },
    'a tax on every house': { l: PER_HOUSE() },
  'the friend has gone too': alter('HOUSE', { home: 0, d: 29 }, { folk: [3] }) }, [1]);

const drafted = (l) => ({ big = [0, 1, 3, 4, 5, 7], lone = [8], wilf = [6, 9, 10], extra = [] } = {}) => ({ law: l,
    rows: [draft(l), house(0, big), house(1, lone), house(2, wilf), ...extra] });
const draftFails = { 'nothing is being written': cut('DRAFT'), 'something else is being written': alter('DRAFT', {}, { typed: 'No fish.' }),
    'it is a law already': (s) => add(lawOf(s.law))(s) };
line('crowding-clerk-01', listed((o = {}) => drafted(PER_HOUSE(o.n ?? 3))(o)), [{}, { n: 14, big: [0, 1, 3, 4] }],
    { ...draftFails, 'nobody lives alone': { lone: [8, 11] }, 'no house with three': { big: [0, 1], wilf: [6, 9] },
  'taxed by the head': (s) => ({ ...s, law: { ...s.law, rules: fromShort('tax live amt=3c') } }) });
line('crowding-clerk-02', listed((o = {}) => drafted(AT_MOST(o.n ?? 2))(o)),
    [{}, { n: 1, extra: [house(5, [20, 21]), house(6, [22, 23])] }],
    { ...draftFails, 'one house': { wilf: [6] },
  'it says who': (s) => ({ ...s, law: { ...s.law, rules: s.law.rules.map((r) => ({ ...r, who: ['tenant'] })) } }) });
line('crowding-clerk-03', (o = {}) => drafted(AT_MOST(o.n ?? 2))(o), [{}, { n: 1, wilf: [7, 6] }],
    { ...draftFails, 'few enough at home': { wilf: [7, 6] },
  'the constable is excepted': (s) => ({ ...s, law: { ...s.law, rules: s.law.rules.map((r) => ({ ...r,
      unless: [{ who: ['guard'] }] })) } }) }, [6]);

line('crowding-notice-02', sharers, [{}, { folk: [10, 1, 2], beds: 2, n: 14 }], { ...notFull, 'nobody paid a whole tax': cut('LEDGER'),
  'a limit is on the book': add(['LAW', { d: 28, s: 0, law: 'L2', op: 'start', do: ['cap'], typed: 'Two to a house', amounts: [2] }]) });

// ---- moving house
const back = ({ who = 8, n = 1, home = 5, cost = 3, away = 28, other = 1 } = {}) => { const l = STREET(n);
  return { law: l, week: [42, 48], rows: [lawOf(l), lawOf(l, 'repeal', 42), ...moves(who, 5, 0, away, [], { cost }),
      move(who, 0, home, 43, [], { fromSpot: 1, toSpot: 3, cost }), because(who, 43, 'rehouse', { change: 'repeal' }),
    ledger(other, -2 * n, 34), ledger(other, -2 * n, 41)] }; };
line('moving-house-gossip-03', back, [{}, { who: 11, n: 1, away: 36, cost: 4 }],
    { 'not because of the tax': cut('WHY'), 'moved somewhere else': { home: 7 }, 'the moving cost less': { n: 3 },
  'the law stands': cut('LAW', { op: 'repeal' }), 'nobody stayed and paid': cut('LEDGER', { d: 41 }),
      'came back before the end': alter('MOVE', { d: 43 }, { d: 40 }) });

const wanderer = ({ who = 10, houses = 5, friend = 4, day = 30, l = STREET(2, 'hill') } = {}) => { const n = houses - 1;
  return { law: l, rows: [lawOf(l), ...Array.from({ length: n }, (_, i) => moves(who, i, i + 1,
      day - (n - 1 - i) * (day - 28 >= n - 1 ? 1 : 0), i === n - 1 ? [friend] : [], { fromSpot: 5 })).flat(),
      house(n, [friend]), house(n, [friend, who], { d: day })] }; };
line('moving-house-gossip-05', wanderer, [{ houses: 3 }, { who: 12, houses: 4, friend: 13, day: 32 }],
    { 'two houses': { houses: 2 }, 'one move had another reason': (s) => cut('WHY',
    { d: 29 })(CASES['moving-house-gossip-05'].scene({ houses: 3 })),
  'nobody lived there': (s) => alter('MOVE', { d: 30 }, { already: [] })(CASES['moving-house-gossip-05'].scene({ houses: 3 })),
      'a tax on every house': (s) => under(PER_HOUSE())(CASES['moving-house-gossip-05'].scene({ houses: 3 })) });

const teacher = ({ first = 0, day = 28, pupils = [10, 11, 12], from = first, at = 'hook_street', spot = 3 } = {}) => { const l = STREET(2,
    at);
  return { law: l, rows: [lawOf(l), ...moves(first, 5, 0, day, [], { fromSpot: spot }),
      ...pupils.flatMap((p, i) => [...moves(p, 20 + i, 30 + i, day + 1 + i, [], { fromSpot: spot }),
    ['IDEA', { d: day + 1, s: 3, scheme: 7, act: 'rehouse', good: null, who: p, from, nth: i + 2, law: 'L1' }]])] }; };
line('moving-house-gossip-06', teacher, [{}, { first: 5, day: 30, pupils: [1, 3], at: 'chapel_rise', spot: 6 }],
    { 'only one more': { pupils: [10] }, 'one heard it elsewhere': alter('IDEA', { who: 11 }, { from: 3 }),
  'one of two had another reason': (s) => cut('WHY', { who: 11 })(cut('MOVE', { who: 12 })(s)),
      'the first had another reason': cut('WHY', { who: 0 }), 'one of two lived elsewhere': (s) => alter('MOVE', { who: 11 },
      { fromSpot: 4 })(cut('MOVE', { who: 12 })(s)) });

const noisy = ({ who = 8, nights = 6, to = 1, n = 2, home = 0 } = {}) => { const l = STREET(n, 'hill');
  return { law: l, rows: [lawOf(l), ...moves(who, 5, 0, 28, [], { fromSpot: 5, toSpot: to }), ledger(1, -2 * n),
      ...Array.from({ length: nights }, (_, i) => ['WOKEN', { d: 28 + i, s: 1, who, home, firm: 4 }])] }; };
line('moving-house-gossip-07', noisy, [{}, { who: 11, nights: 3, to: 4, n: 4 }],
    { 'two nights': { nights: 2 }, 'woken in another house': { home: 5 }, 'not because of the tax': cut('WHY'),
  'the new street is taxed too': { to: 6 }, 'nobody paid the tax': cut('LEDGER') });

const cheaper = ({ who = 0, before = 28, later = 16, spot = 3, at = 'hook_street', shut = [], owner = 2 } = {}) => { const l = STREET(2,
    at);
  return { law: l, week: [35, 41], rows: [lawOf(l), house(0, [1], { ask: before, owner }), rent(0, 2, 1, 25, before),
      house(0, shut, { d: 29, ask: before, owner }), move(who, 7, 0, 36, [], { fromSpot: 1, toSpot: spot }),
    house(0, [who], { d: 36, ask: later, owner })] }; };
line('moving-house-gossip-08', cheaper, [{}, { who: 7, before: 24, later: 14, spot: 5, at: 'bell_street' }],
    { 'not cheaper': { later: 28 }, 'never empty': { shut: [3] }, 'not let before': cut('RENT'),
  'it is their own': { owner: 0 }, 'on another street': { spot: 4 } });

const thinned = ({ before = 8, later = 2, at = 'hook_street', street = 3 } = {}) => { const l = STREET(2, at),
    at2 = Array.from({ length: before }, (_, i) => i);
  return { law: l, rows: [lawOf(l), ...at2.flatMap((h) => [row(h, h + 1 < before ? h + 1 : -1, street), house(h, [h])]),
      ...at2.slice(later).map((h) => house(h, [], { d: 30 }))] }; };
line('moving-house-headline-01', thinned, [{}, { before: 40, later: 19, at: 'chapel_rise', street: 6 }],
    { 'one left': { later: 1 }, 'fewer by less than a quarter': { later: 7 }, 'a tax on every house': under(PER_HOUSE()) });

const exchange = ({ a = 0, b = 10, at = 'hook_street', spot = 3, to = 5, paid = b } = {}) => { const l = STREET(2, at);
  return { law: l, rows: [lawOf(l), ...moves(a, 5, 0, 29, [], { fromSpot: spot }), move(b, 0, to, 30, [], { fromSpot: 1, toSpot: spot }),
      ['TAX', { d: 28, s: 5, who: a, law: 'L1', good: null, n: 1, sum: 4 }],
          ['TAX', { d: 32, s: 5, who: paid, law: 'L1', good: null, n: 1, sum: 4 }]] }; };
line('moving-house-headline-02', exchange, [{}, { a: 11, b: 9, at: 'net_lane', spot: 2 }],
    { 'to some other house': { to: 6 }, 'the friend has not paid': { paid: 3 }, 'not because of the tax': cut('WHY'),
  'the first still pays': add(['TAX', { d: 33, s: 5, who: 0, law: 'L1', good: null, n: 1, sum: 4 }]) });

const author = ({ who = 2, n = 2, day = 29, at = 'bell_street', spot = 5, asks } = {}) => { const l = STREET(n, at);
  return { law: l, rows: [['PETITION', { d: 28, s: 0, who, problem: 'unpaid', asks: asks ?? l.typed, other: -9, good: null,
      answeredBy: 'L1' }], lawOf(l), ...moves(who, 5, 0, day, [], { fromSpot: spot }), ledger(1, -2 * n)] }; };
line('moving-house-headline-04', author, [{}, { who: 11, n: 4, day: 28, at: 'well_lane', spot: 4 }],
  { 'asked for something else': { asks: 'Mend the harbour wall' }, 'lived elsewhere': { spot: 4 }, 'not because of the tax': cut('WHY'),
      'nobody paid the tax': cut('LEDGER'), 'answered by another law': alter('PETITION', {}, { answeredBy: 'L2' }) });

const nextWithBeasts = ({ who = 0, good = 'rat', n = 31, tax = 4, next = 1,
    old = [who] } = {}) => { const l = law('Tax the houses on Hook Street', `tax live amt=${tax}c#household at=hook_street`);
  return { law: l, rows: [lawOf(l), row(0, next), row(1, -1), house(0, old), house(1, [3]), ...moves(who, 0, 1, 29, [3], { toSpot: 3 }),
      house(1, [3, who], { d: 29 }), hold(who, good, n, 28), hold(who, good, n, 29), ledger(12, -2 * tax)] }; };
line('moving-house-caption-01', nextWithBeasts, [{}, { who: 9, good: 'pig', n: 6, tax: 6 }],
    { 'one animal': { n: 1 }, 'not next door': { next: -1 }, 'not because of the tax': cut('WHY'), 'nothing saved': { old: [0, 1, 7] },
    'nobody paid the tax': cut('LEDGER') });

const followed = ({ me = 8, day = 28, after = 3, at = 'hook_street', spot = 3, to = 1 } = {}) => { const l = STREET(2, at);
  return { law: l, rows: [lawOf(l), ...moves(me, 5, 0, day, [], { fromSpot: spot, toSpot: 2 }),
      ...Array.from({ length: after }, (_, i) => move(20 + i, 40 + i, 60 + i, day + 1 + (i % 3), [], { fromSpot: spot, toSpot: to }))] }; };
line('moving-house-petition-01', followed, [{}, { me: 11, day: 30, after: 19, at: 'bell_street', spot: 5 }],
    { 'only one more': { after: 1 }, 'to another part of town': { to: 5 }, 'I had another reason': cut('WHY') }, [8]);

const taken = ({ who = 0, host = 4, more = [1, 3], day = 30 } = {}) => { const l = STREET(2, 'hill');
  return { law: l, rows: [lawOf(l), house(0, [host, ...more]), ...moves(who, 5, 0, day, [host, ...more], { fromSpot: 6 }),
      house(0, [host, ...more, who], { d: day })] }; };
line('moving-house-notice-01', taken, [{}, { who: 11, host: 1, more: [12, 13, 10] }],
    { 'two of them': { more: [] }, 'not because of the tax': cut('WHY'), 'a tax on every house': under(PER_HOUSE()),
  'the host has gone': alter('HOUSE', { d: 30 }, { folk: [20, 21, 0], owner: 20 }) });

const scattered = ({ n = 2, now: into = [[20, 21], [22]], text = 'Tax the hill', back: home = [] } = {}) => { const l = law(text,
    'tax live amt=2c at=hill');
  return { law: l, week: [35, 41], rows: [lawOf(l), lawOf(l, 'repeal', 35),
      ...Array.from({ length: n }, (_, i) => [house(i, [i]), ...moves(i, i, 50 + i, 29, [], { fromSpot: 5 }),
      house(i, [...(into[i] ?? []), ...(home.includes(i) ? [i] : [])], { d: 30 })]).flat()] }; };
line('moving-house-notice-02', scattered, [{}, { n: 19, into: null, now: Array.from({ length: 19 },
    (_, i) => [30 + i, 60 + i].slice(0, i < 3 ? 2 : 1)), text: 'Everyone on the hill pays 2 shillings' }],
  { 'one of them': { n: 1 }, 'one is back': { back: [0] }, 'one other person': { now: [[20]] },
      'one had another reason': cut('WHY', { who: 0 }), 'the law stands': cut('LAW', { op: 'repeal' }),
    'too long to quote': { text: 'Everybody who lives up on the hill must pay two shillings' } });

// ---- rent
const LANDLORD = { owner: 2 };
const goodsRent = ({ lord = 2, me = 10, before = 10, later = 20, act = 'swap', folk = [me], also = [] } = {}) => { const l = RENT_CAP(5);
  return { law: l, rows: [lawOf(l), house(0, folk, { owner: lord }), rent(0, lord, me, 25, before), because(lord, 32, act),
      rent(0, lord, me, 32, later, { form: 'goods' }), ...also] }; };
line('rent-gossip-02', goodsRent, [{}, { lord: 34, before: 8, later: 18 }],
    { 'the goods are worth less': { later: 9 }, 'not because of the law': cut('WHY'), 'for another reason': { act: 'covert' },
  'it never was in money': cut('RENT', { d: 25 }), 'others pay with me': { folk: [10, 11] },
      'arrears are in the figure': alter('RENT', { d: 25 }, { asked: 6 }), 'some still in money': { also: [rent(0, 2, 10, 33, 2)] } },
      [10]);

const quiet = ({ lord = 2, me = 10, n = 5, later = 28, form = 'quiet', folk = [me] } = {}) => { const l = RENT_CAP(n);
  return { law: l, rows: [lawOf(l), house(0, folk, { owner: lord }), rent(0, lord, me, 32, later, { form })] }; };
line('rent-gossip-03', quiet, [{}, { lord: 34, n: 4, later: 18 }], { 'within the limit': { later: 10 }, 'openly': { form: 'rent' },
    'I do not live alone': { folk: [10, 11] }, 'another sort of law': under(NO_EVICTION) }, [10]);

const shutOut = ({ lord = 2, friend = 10, host = [7, 1, 12, 13], beds = 3, day = 29, moved: when = day } = {}) => { const l = RENT_CAP();
  return { law: l, rows: [lawOf(l), house(0, [friend], { owner: lord }), house(1, host, { beds }), because(lord, day, 'vacate'),
      house(0, [], { d: day + 1, owner: lord, shut: true }),
    move(friend, 0, 1, when, host), house(1, [...host, friend], { d: when, beds })] }; };
line('rent-gossip-07', shutOut, [{}, { friend: 13, host: [4, 1, 12, 3, 5], beds: 4, day: 32 }],
    { 'room to spare': { beds: 5 }, 'the day after': { moved: 30 }, 'not because of the law': cut('WHY'),
    'not shut': alter('HOUSE', { home: 0, d: 30 }, { shut: false }) }, [2]);

const both = ({ lord = 2, day = 29, s = 6, at = s, home = 0 } = {}) => { const l = RENT_CAP();
return { law: l, rows: [lawOf(l), rent(0, lord, 10, day, 10, { s }), inspect(home, day, at)] }; };
line('rent-gossip-08', both, [{}, { lord: 34, day: 32, s: 4 }], { 'at another hour': { at: 5 }, 'at another house': { home: 1 },
    'about another law': alter('INSPECT', {}, { law: 'L2' }) }, [10]);

const cheeky = ({ lord = 2, me = 10, before = 16, later = 26, sum = 10, n = 5, slot = 5, folk = [me] } = {}) => { const l = RENT_CAP(n);
  return { law: l, week: [35, 41], rows: [lawOf(l), house(0, folk, { owner: lord }), rent(0, lord, me, 32, before),
      fine(lord, 32, sum, -1, { act: 'let', s: slot }), rent(0, lord, me, 39, later)] }; };
line('rent-gossip-11', cheeky, [{}, { lord: 34, before: 14, later: 24, sum: 2 }],
    { 'less now': { later: 14 }, 'fined at another hour': { slot: 6 }, 'fined for something else': alter('FINE', {}, { act: 'evict' }),
    'I do not live alone': { folk: [10, 11] },
  'two rents in that hour': add(rent(1, 2, 12, 32, 30)) }, [10]);

const kindly = ({ lord = 32, n = 10, paid = 8, weeks = 2, last: end = paid, l = RENT_CAP(n), skip = -1 } = {}) => ({ law: l,
    week: [28 + 7 * (weeks - 1), 34 + 7 * (weeks - 1)], rows: [lawOf(l), house(0, [10], { owner: lord }),
  ...Array.from({ length: weeks }, (_, i) => i).filter((i) => i !== skip).map((i) => rent(0, lord, 10, 30 + 7 * i, i === weeks - 1 ? end
      : paid))] });
line('rent-gossip-12', kindly, [{}, { lord: 34, n: 8, paid: 10, weeks: 6 }],
    { 'one week': { weeks: 1 }, 'as much as the law allows': { paid: 20 }, 'more this week': { last: 10 },
    'a week without': { weeks: 3, skip: 1 } }, [10]);

const allKeep = ({ lords = [2, 31, 32, 33], n = 5, less = [2, 31], odd = 2 * n } = {}) => { const l = RENT_CAP(n);
  return { law: l, rows: [lawOf(l), ...lords.flatMap((p, i) => [house(i, [40 + i], { owner: p }),
      rent(i, p, 40 + i, 25, less.includes(p) ? 2 * n - 3 : 2 * n + 6),
      rent(i, p, 40 + i, 32, i ? 2 * n : odd)])] }; };
line('rent-headline-02', listed(allKeep), [{}, { lords: [2, 31, 32, 33, 34, 35], n: 14, less: [2, 31, 32, 33, 34] }],
    { 'two landlords': { lords: [2, 31] }, 'one charges more': { odd: 14 }, 'one charges less': { odd: 8 },
    'one was cheaper before': { less: [31] },
  'one is paid in goods': alter('RENT', { landlord: 31, d: 32 }, { form: 'goods' }) });

const relief = ({ me = 2, lord = 32, own = 9, before = 22, now: later = 10, n = 5 } = {}) => { const l = RENT_CAP(n);
  return { law: l, rows: [lawOf(l), house(0, [me], { owner: lord }), ...Array.from({ length: own },
      (_, i) => house(10 + i, [50 + i], { owner: me })), rent(0, lord, me, 25, before), rent(0, lord, me, 32, later)] }; };
line('rent-headline-03', listed(relief), [{}, { me: 34, lord: 2, own: 14, before: 24, n: 8, now: 16 }],
    { 'one house': { own: 1 }, 'the rent was within the limit': { before: 9, now: 9 }, 'the cut went past the limit': { now: 8 },
    'not a landlord': { me: 8 } });

const vacated = ({ lord = 2, folk = [10], before = 28, n = 2, day = 30, roof = true, again = [], l = RENT_CAP(n) } = {}) => ({ law: l,
    rows: [lawOf(l), house(0, folk, { owner: lord }), house(1, [3]), rent(0, lord, folk[0], 25, before),
  because(lord, day, 'vacate'), house(0, [], { d: day + 1, owner: lord, shut: true }), house(1, roof ? [3, ...folk] : [3], { d: day + 1 }),
      ...again] });
const vacatedFails = { 'somebody has no roof': { roof: false }, 'not because of the law': cut('WHY'),
    'somebody lives there again': { again: [house(0, [12], { d: 33, ...LANDLORD, shut: false })] },
    'not shut': alter('HOUSE', { home: 0, d: 31 }, { shut: false }),
  'another sort of law': { l: NO_EVICTION } };
line('rent-headline-04', vacated, [{}, { lord: 34, before: 18, n: 1 }],
    { ...vacatedFails, 'the rent was within the limit': { before: 4 }, 'arrears are in the figure': alter('RENT', {}, { asked: 20 }) },
    [10]);

const homeless = ({ lord = 2, homes = [[10, 11], [12]], n = 2, day = 30, found = [], whys = homes.length } = {}) => { const l = RENT_CAP(n);
  return { law: l, rows: [lawOf(l), ...homes.flatMap((folk, i) => [house(i, folk, { owner: lord }),
      house(i, [], { d: day + 1, owner: lord, shut: true }), ...folk.map((p) => roofless(p, day + 1))]),
    ...Array.from({ length: whys }, () => because(lord, day, 'vacate')), ...found.map((p) => roofless(p, 33, false))] }; };
line('rent-headline-05', homeless, [{}, { lord: 32, homes: [[10, 11, 12, 13], [0, 1, 3, 4, 5], [7, 8, 9, 20, 21]], n: 1 }],
    { 'one house': { homes: [[10, 11, 12]] }, 'only one still outside': { found: [10, 11] },
    'one house was shut for another reason': { whys: 1 }, 'not a landlord': { lord: 8 } });

line('rent-caption-02', vacated, [{}, { n: 1, day: 28 }], vacatedFails, [2]);

const board = ({ lord = 2, me = [10, 11], price = 22, other = price, form = 'board', n = 5, call = 0 } = {}) => { const l = RENT_CAP(n);
  return { law: l, rows: [lawOf(l), because(lord, 30, 'relabel'), ...me.flatMap((p, i) => [house(i, [p], { owner: lord }),
      rent(i, lord, p, 31, i ? other : price, { form: i ? form : 'board' })]), inspect(call, 32)] }; };
line('rent-petition-01', board, [{}, { me: [10, 11, 12, 13, 0], price: 16 }],
    { 'one tenant': { me: [10] }, 'one pays rent': { form: 'rent' }, 'at two prices': { other: 26 }, 'within the limit': { price: 9 },
    'the constable called elsewhere': { call: 9 }, 'not because of the law': cut('WHY') }, [2]);

line('rent-petition-02', listed(relief), [{}, { me: 34, lord: 2, own: 14 }],
    { 'one house': { own: 1 }, 'not a tenant': cut('RENT', { d: 32 }),
    'with an exception': under(law('x', 'cap rent house amt=5c who=landlord')) }, [2]);

const upTo = ({ before = 6, now: later = 10, n = 5, folk = [10], day = 25 } = {}) => { const l = RENT_CAP(n);
  return { law: l, rows: [lawOf(l), house(0, folk, LANDLORD), rent(0, 2, 10, day, before), rent(0, 2, 10, 32, later)] }; };
line('rent-petition-03', upTo, [{}, { before: 12, now: 20, n: 10 }], { 'it was no less before': { before: 10 },
    'not the limit now': { now: 9 }, 'I do not live alone': { folk: [10, 11] }, 'that was long ago': { day: 11 } }, [10, 2]);

const outside = ({ lord = 2, me = 10, day = 28, found = [] } = {}) => { const l = RENT_CAP();
  return { law: l, rows: [lawOf(l), house(0, [me], { owner: lord }), house(1, [3]), because(lord, day, 'vacate'),
      house(0, [], { d: day + 1, owner: lord, shut: true }), roofless(me, day + 1), ...found, house(1, [3], { d: 34, ask: 25 })] }; };
line('rent-petition-05', outside, [{}, { lord: 34, day: 31 }], { 'one night': { day: 33 },
    'found a roof since': { found: [roofless(10, 32, false)] }, 'not because of the law': cut('WHY'),
    'nobody has looked today': cut('HOUSE', { home: 1, d: 34 }) }, [10]);

const toLet = ({ lord = 2, street = 5, beds = 4, n = 5, after = 22, form = 'board', o = {} } = {}) => { const l = RENT_CAP(n);
  return { law: l, rows: [lawOf(l), row(0, -1, street), house(0, [], { owner: lord, beds, ...o }), because(lord, 30, 'relabel'),
      rent(4, lord, 10, 31, after, { form })] }; };
line('rent-notice-01', toLet, [{}, { lord: 31, street: 1, beds: 3, n: 7, after: 28 }],
    { 'somebody lives there': { o: { folk: [3], empty: false } }, 'it is shut': { o: { shut: true } },
    'it burnt down': { o: { burnt: true } }, 'no board': { form: 'rent' },
  'board within the limit': { after: 10 }, 'not because of the law': cut('WHY') });

// ---- the tests ------------------------------------------------------------------------------------------------------
const texts = (id, scene) => [...new Set(claims(id, scene).map((x) => x.text))];
if (process.env.SHOW) for (const [id, { scene, says }] of Object.entries(CASES)) {
  console.log(`'${id}': ${JSON.stringify(says.map((o) => texts(id, scene(o)).join(' | ')), null, 2)},`);
}
/** What each scene says, word for word. A line break parts a headline from the line below it. */
const SAID = {
  'crowding-gossip-01': [
    'We each save two shillings and sixpence a week on the house tax, living at Nessa Crake\'s. There are six of us and four beds.',
    'We each save two shillings a week on the house tax, living at Ottilie Marsh\'s. There are three of us and two beds.',
  ],
  'crowding-gossip-02': [
    'Hector Plumb the retired surveyor has moved in with Nessa, to share the tax. Nessa only moved in there on Monday.',
    'Peg Rudd the weaver has moved in with Jory, to share the tax. Jory only moved in there on Wednesday.',
  ],
  'crowding-gossip-05': [
    'There are three of us in here and nobody next door. Next door would be fifteen shillings a week, with the tax.',
    'There are five of us in here and nobody next door. Next door would be seventeen shillings a week, with the tax.',
  ],
  'crowding-gossip-11': [
    'We took Nessa Crake in on Monday, to split the house tax. Nessa came with thirty-one rats.',
    'We took Lettice Dray in on Wednesday, to split the house tax. Lettice came with four geese.',
    'We took Ruth Garrow in on Friday, to split the house tax. Ruth came with nine hens.',
  ],
  'crowding-gossip-15': [
    'It\'s six shillings if there are too many of you in a house. There are six at Magda Quist\'s, so that\'s one shilling each.',
    'It\'s two shillings if there are too many of you in a house. There are four at Jory Bick\'s, so that\'s sixpence each.',
  ],
  'crowding-gossip-17': [
    'I moved in with Hector Plumb, to share the tax. On Thursday Hector moved in with somebody else, to share the tax.',
    'I moved in with Ottilie Marsh, to share the tax. On Saturday Ottilie moved in with somebody else, to share the tax.',
  ],
  'crowding-gossip-18': [
    'Dorcas Tull, our landlord, has moved in with us and saves three shillings a week in tax. We\'ve stopped paying rent. It was fourteen shillings.',
    'Theodora Mullion, our landlord, has moved in with us and saves two shillings a week in tax. We\'ve stopped paying rent. It was nine shillings.',
  ],
  'crowding-headline-01': [
    'House tax falls on eight houses\nOn Monday, when it was announced, twelve were occupied. Nobody has left town.',
    'House tax falls on 41 houses\nOn Monday, when it was announced, 78 were occupied. Nobody has left town.',
  ],
  'crowding-headline-03': [
    'Limit on lodgers obeyed at all houses but one\nIt holds six people. One is Wilf Garrow, constable, who fined it six shillings and paid one shilling.',
    'Limit on lodgers obeyed at all houses but one\nIt holds three people. One is Wilf Garrow, constable, who fined it three shillings and paid one shilling.',
  ],
  'crowding-headline-07': [
    'Tax on sharing leaves six living alone\nBefore the law there were two. Ottilie Marsh, lawyer, now has four beds.',
    'Tax on sharing leaves 18 living alone\nBefore the law there were twelve. Hector Plumb, retired surveyor, now has four beds.',
  ],
  'crowding-caption-01': [
    'House of Nessa Crake: six people, four beds, one tax.',
    'House of Rev. Tobit Lusk: five people, three beds, one tax.',
  ],
  'crowding-caption-02': [
    'Dorcas Tull owns nine houses. This one is Ivo Sard\'s.',
    'Keziah Tuckwell owns 14 houses. This one is Peg Rudd\'s.',
  ],
  'crowding-caption-05': [
    'The lodger, Jory Bick. Since Tuesday, the owner.',
    'The lodger, Nessa Crake. Since Friday, the owner.',
  ],
  'crowding-caption-06': [
    'The law ended on Monday. Still living here: three.',
    'The law ended on Monday. Still living here: six.',
  ],
  'crowding-petition-01': [
    'At Magda Quist\'s the house tax is split between six. I live alone and pay all of mine. I ask to be sent five people.',
    'At Jory Bick\'s the house tax is split between three. I live alone and pay all of mine. I ask to be sent two people.',
  ],
  'crowding-petition-02': [
    'The law allows two to a house. We are six. I ask you to make it six before Tuesday, when the constable comes.',
    'The law allows three to a house. We are five. I ask you to make it five before Friday, when the constable comes.',
  ],
  'crowding-petition-03': [
    'I left my house on Tuesday, to avoid the tax. It now belongs to Jory Bick, my lodger. I ask for it back, untaxed.',
    'I left my house on Thursday, to avoid the tax. It now belongs to Lettice Dray, my lodger. I ask for it back, untaxed.',
  ],
  'crowding-petition-05': [
    'I lived with Ned Rudd for two weeks, until the tax on sharing. I now live next door. I ask permission for a door.',
    'I lived with Rev. Tobit Lusk for four weeks, until the tax on sharing. I now live next door. I ask permission for a door.',
  ],
  'crowding-clerk-01': [
    'A house with one person in it pays three shillings. So does the house with six.',
    'A house with one person in it pays 14 shillings. So does the house with four.',
  ],
  'crowding-clerk-02': [
    'Today two houses hold more than two. You have not said who is to leave.',
    'Today four houses hold more than one. You have not said who is to leave.',
  ],
  'crowding-clerk-03': [
    'This covers every house, including the constable\'s. There are three people in it. You allow two.',
    'This covers every house, including the constable\'s. There are two people in it. You allow one.',
  ],
  'crowding-notice-02': [
    'LODGER WANTED, to share a tax of three shillings. There are six of us and four beds. Apply to Nessa Crake.',
    'LODGER WANTED, to share a tax of 14 shillings. There are three of us and two beds. Apply to Jory Bick.',
  ],
  'moving-house-gossip-03': [
    'Hector Plumb moved out over the tax and saved two shillings. It\'s been scrapped, so Hector\'s moved back. The moving came to three shillings.',
    'Ottilie Marsh moved out over the tax and saved one shilling. It\'s been scrapped, so Ottilie\'s moved back. The moving came to four shillings.',
  ],
  'moving-house-gossip-05': [
    'Jory Bick the odd-job man has lived in three houses since that law came in. This week it\'s Magda\'s.',
    'Ned Rudd the porter has lived in four houses since that law came in. This week it\'s Peg\'s.',
  ],
  'moving-house-gossip-06': [
    'Nessa moved on Monday, to get out of the tax on Hook Street. There\'ve been three more since, and Nessa told every one of them.',
    'Tobit moved on Wednesday, to get out of the tax on Chapel Rise. There\'ve been two more since, and Tobit told every one of them.',
  ],
  'moving-house-gossip-07': [
    'Hector Plumb\'s living on Cod Row now, to save two shillings a week in tax. Hector\'s been woken six nights out of seven.',
    'Ottilie Marsh\'s living on Well Lane now, to save four shillings a week in tax. Ottilie\'s been woken three nights out of seven.',
  ],
  'moving-house-gossip-08': [
    'There\'s a house on Hook Street that was fourteen shillings a week till they taxed living there. Nessa Crake\'s just taken it at eight shillings.',
    'There\'s a house on Bell Street that was twelve shillings a week till they taxed living there. Ruth Garrow\'s just taken it at seven shillings.',
  ],
  'moving-house-headline-01': [
    'Everyone living on Hook Street to pay weekly tax\nThere were eight of them on Monday. There are now two.',
    'Everyone living on Chapel Rise to pay weekly tax\nThere were 40 of them on Monday. There are now 19.',
  ],
  'moving-house-headline-02': [
    'Two residents exchange houses\nNessa Crake, rat catcher, no longer pays the tax on Hook Street. Jory Bick does.',
    'Two residents exchange houses\nOttilie Marsh, lawyer, no longer pays the tax on Net Lane. Lettice Dray does.',
  ],
  'moving-house-headline-04': [
    'Tax saves its author two shillings a week\nDorcas Tull, landlord, asked for a tax on Bell Street. Dorcas Tull lived there until Tuesday.',
    'Tax saves its author four shillings a week\nOttilie Marsh, lawyer, asked for a tax on Well Lane. Ottilie Marsh lived there until Monday.',
  ],
  'moving-house-caption-01': [
    'Nessa Crake and 31 rats move next door. Tax saved: two shillings.',
    'Lettice Dray and six pigs move next door. Tax saved: three shillings.',
  ],
  'moving-house-petition-01': [
    'I moved on Monday to avoid the tax on Hook Street. Since then three others have followed. I ask to tax anyone arriving after Monday.',
    'I moved on Wednesday to avoid the tax on Bell Street. Since then nineteen others have followed. I ask to tax anyone arriving after Wednesday.',
  ],
  'moving-house-notice-01': [
    'Owing to the tax, Nessa Crake, rat catcher, now lives at Magda Quist\'s. There are four of us. Kindly say who you want.',
    'Owing to the tax, Ottilie Marsh, lawyer, now lives at Odo Pell\'s. There are five of us. Kindly say who you want.',
  ],
  'moving-house-notice-02': [
    'Repealed: "Tax the hill". It moved two residents. Their old houses now hold three other people.',
    'Repealed: "Everyone on the hill pays 2 shillings". It moved 19 residents. Their old houses now hold 22 other people.',
  ],
  'rent-gossip-02': [
    'I used to pay Dorcas Tull five shillings a week in money. Now I pay in anything but, and it comes to ten shillings.',
    'I used to pay Keziah Tuckwell four shillings a week in money. Now I pay in anything but, and it comes to nine shillings.',
  ],
  'rent-gossip-03': [
    'My rent\'s five shillings if the constable asks. It\'s fourteen shillings if Dorcas Tull does.',
    'My rent\'s four shillings if the constable asks. It\'s nine shillings if Keziah Tuckwell does.',
  ],
  'rent-gossip-07': [
    'Jory\'s house was closed on Tuesday, over the rent law. Ruth Garrow had four people and three beds, and took Jory in.',
    'Peg\'s house was closed on Friday, over the rent law. Magda Quist had five people and four beds, and took Peg in.',
  ],
  'rent-gossip-08': [
    'Dorcas Tull comes for the rent at noon on Tuesday. The constable comes at noon on Tuesday, about the rent.',
    'Keziah Tuckwell comes for the rent at eight on Friday. The constable comes at eight on Friday, about the rent.',
  ],
  'rent-gossip-11': [
    'Dorcas Tull was fined five shillings for charging me eight shillings a week. I\'m paying thirteen shillings now.',
    'Keziah Tuckwell was fined one shilling for charging me seven shillings a week. I\'m paying twelve shillings now.',
  ],
  'rent-gossip-12': [
    'The law lets Theodora Mullion charge me ten shillings a week. For two weeks now, Theodora has taken four shillings.',
    'The law lets Keziah Tuckwell charge me eight shillings a week. For six weeks now, Keziah has taken five shillings.',
  ],
  'rent-headline-02': [
    'Rent law kept by every landlord in town\nAll four charge the legal limit, five shillings. Before the law, two of them charged less.',
    'Rent law kept by every landlord in town\nAll six charge the legal limit, 14 shillings. Before the law, five of them charged less.',
  ],
  'rent-headline-03': [
    'Rent limit brings relief to landlord\nDorcas Tull, who owns nine houses, rents from Theodora Mullion and is saving six shillings a week.',
    'Rent limit brings relief to landlord\nKeziah Tuckwell, who owns 14 houses, rents from Dorcas Tull and is saving four shillings a week.',
  ],
  'rent-headline-04': [
    'Empty house complies with rent limit\nDorcas Tull, landlord, used to let it for 14 shillings a week. The limit is two shillings.',
    'Empty house complies with rent limit\nKeziah Tuckwell, landlord, used to let it for nine shillings a week. The limit is one shilling.',
  ],
  'rent-headline-05': [
    'Three residents are without a roof\nDorcas Tull, landlord, closed their houses after rent was limited to two shillings a week.',
    'Fourteen residents are without a roof\nTheodora Mullion, landlord, closed their houses after rent was limited to one shilling a week.',
  ],
  'rent-caption-02': [
    'Empty since Wednesday. Highest rent allowed: two shillings.',
    'Empty since Monday. Highest rent allowed: one shilling.',
  ],
  'rent-petition-01': [
    'I ask the constable to stop calling about the rent. There is none. My two tenants pay board, at eleven shillings.',
    'I ask the constable to stop calling about the rent. There is none. My five tenants pay board, at eight shillings.',
  ],
  'rent-petition-02': [
    'I own nine houses and rent one from Theodora Mullion. The rent limit is too low. I ask that it apply only to Theodora Mullion.',
    'I own fourteen houses and rent one from Dorcas Tull. The rent limit is too low. I ask that it apply only to Dorcas Tull.',
  ],
  'rent-petition-03': [
    'I paid three shillings until your law said no more than five shillings. I now pay five shillings. I ask for no further help.',
    'I paid six shillings until your law said no more than ten shillings. I now pay ten shillings. I ask for no further help.',
  ],
  'rent-petition-05': [
    'Dorcas Tull closed my house on Monday, because of the rent limit. I have slept outside for six nights. I ask for a room.',
    'Keziah Tuckwell closed my house on Thursday, because of the rent limit. I have slept outside for three nights. I ask for a room.',
  ],
  'rent-notice-01': [
    'TO LET, on Bell Street. Beds: four. Rent: five shillings, by law. Board: eleven shillings, by arrangement. Apply to Dorcas Tull.',
    'TO LET, on Cod Row. Beds: three. Rent: seven shillings, by law. Board: 14 shillings, by arrangement. Apply to Tristram Dunnock.',
  ],
};

test('every line of homes.json is bound here, or is listed with the reason why not', () => {
  const mine = Object.values(LINES).filter((l) => l.file === 'homes').map((l) => l.id).sort();
  assert.deepEqual([...Object.keys(binders), ...Object.keys(DROPPED)].sort(), mine);
  assert.deepEqual(Object.keys(CASES).sort(), Object.keys(binders).sort(), 'each has its scenes');
  for (const [id, { says, fails }] of Object.entries(CASES)) { assert.ok(says.length >= 2, id);
  assert.ok(Object.keys(fails).length >= 2, id); }
});

for (const [id, { scene, says, fails, people }] of Object.entries(CASES)) test(id, () => {
  assert.deepEqual(says.map((o) => texts(id, scene(o)).join(' | ')), SAID[id]);
  assert.equal(new Set(SAID[id]).size, SAID[id].length, 'the fillings differ');
  if (people) assert.ok(claims(id, scene()).some((x) => people.every((p) => x.people.includes(p))),
      'people who are involved and not named');
  for (const [clause, f] of Object.entries(fails)) assert.deepEqual(texts(id, typeof f === 'function' ? f(scene()) : scene(f)), [],
      `still said although: ${clause}`);
  if (LINES[id].draft || scene().rows.some(([k, f]) => k === 'LAW' && f.op === 'repeal')) return;
  const { law: l, week = WEEK } = scene();
  for (const op of ['repeal', 'expire', 'suspend']) assert.deepEqual(texts(id, add(lawOf(l, op, week[0]))(scene())), [],
      `still said after ${op}`);
});

test('a move or a scheme that an ended law explains is not one that this law caused', () => {
  let n = 0;
  for (const [id, { scene }] of Object.entries(CASES)) if (scene().rows.some(([k]) => k === 'WHY')) { n++;
  assert.deepEqual(texts(id, alter('WHY', {}, { change: 'repeal' })(scene())), [], id); }
  assert.ok(n > 20);
});

test('two moves on one day: the log cannot say which of them the law caused', () => {
  const s = add(move(8, 0, 9, 31))(joined()); assert.deepEqual(texts('crowding-gossip-02', s), []);
});

test('a law is judged as it stood in that week, whatever the book says now', () => {
  const s = sharers(), changed = { ...s.law, rules: fromShort('tax live amt=3c'),
      history: [{ week: 3, op: 'amend', oldRules: s.law.rules, newRules: fromShort('tax live amt=3c') }] };
  assert.equal(texts('crowding-caption-01', { ...s, law: changed }).length, 1);
  assert.deepEqual(texts('crowding-caption-01', { ...s, law: { ...changed, history: [{ ...changed.history[0], week: 2 }] } }), [],
      'amended this Monday');
});

test('a tax with an exception, or on part of the town, is not a tax on every house', () => {
  for (const short of ['tax live amt=3c#household at=hill', 'tax live amt=3c#household who=landlord', 'tax live amt=50%#household']) {
    let l; try { l = law('x', short); } catch { continue; }                      // not every shorthand can be written
    assert.deepEqual(texts('crowding-caption-01', under(l)(sharers())), [], short); }
  const l = PER_HOUSE(), but = { ...l, rules: l.rules.map((r) => ({ ...r, unless: [{ who: ['elder'] }] })) };
  assert.deepEqual(texts('crowding-caption-01', under(but)(sharers())), []);
});

// ---- caught by the fact-checker -------------------------------------------------------------------------------------
// Each of these logs once made the line come out, and the sentence was false. One change to a scene in which it is true.
const ruled = (...rules) => (s) => ({ ...s, law: { ...s.law, rules } });
const reruled = (change) => (s) => ({ ...s, law: { ...s.law, rules: s.law.rules.map((r) => ({ ...r, ...change,
    amt: { ...r.amt, ...change.amt } })) } });
const secondRule = (short) => (s) => ({ ...s, law: { ...s.law, rules: [...s.law.rules, ...fromShort(short)] } });
const amended = (d) => (s) => add(lawOf(s.law, 'amend', d))(s);
const CAUGHT = [
  // what the rule says
  ['crowding-clerk-01', 'the tax is for each person in the house', reruled({ amt: { per: 'person' } })],
  ['crowding-clerk-01', 'the sheet also taxes the second person', secondRule('tax live amt=1c if=qty>1')],
  ['crowding-caption-01', 'one tax for a whole street', reruled({ who: ['household'], amt: { each: 'street' } })],
  ['crowding-petition-02', 'the limit is for a street', reruled({ amt: { each: 'street' } })],
  ['crowding-clerk-03', 'the limit is for a street', reruled({ amt: { each: 'street' } })],
  ['crowding-headline-07', 'the tax is on a second cat', reruled({ if: [{ k: 'qty', op: 'gt', n: 1, obj: 'cat' }] })],
  ['moving-house-headline-01', 'one sum for the whole street', reruled({ amt: { each: 'street' } })],
  ['crowding-caption-01', 'the tax goes to the tenants', reruled({ to: ['tenant'] })],
  ['rent-gossip-12', 'the limit is for sailors', reruled({ to: ['sailor'] })],
  ['rent-headline-04', 'the limit is for each person', reruled({ amt: { per: 'person' } })],
  // people
  ['crowding-gossip-02', 'the friend went away, and came back since for another reason',
      add(move(0, 0, 6, 29), move(0, 6, 0, 30, [1]))],
  ['crowding-gossip-11', 'the rats were bought after the move', alter('HOLD', { d: 27 }, { n: 0 })],
  ['moving-house-caption-01', 'the rats were bought after the move', alter('HOLD', { d: 28 }, { n: 0 })],
  ['crowding-gossip-17', 'he moved in with me again', alter('MOVE', { who: 8 }, { already: [1] })],
  ['crowding-gossip-18', 'the speaker came after the rent had stopped',
      (s) => alter('HOUSE', { home: 0, d: 0 }, { folk: [1] })(add(house(0, [10], { d: 27, owner: 2 }))(s))],
  ['crowding-gossip-18', 'they had been paying board since', add(rent(0, 2, 10, 27, 40, { form: 'board' }))],
  ['crowding-headline-01', 'one has left town and a sailor has come', (s) => alter('MONEY', { d: 34, who: 202 }, { who: 210 })(s)],
  ['crowding-gossip-05', 'the house next door is their own', alter('HOUSE', { home: 2 }, { owner: 1 })],
  ['crowding-gossip-05', 'a limit on rent is on the book', add(['LAW', { d: 28, s: 0, law: 'L2', op: 'start', do: ['cap'],
      typed: 'Rents of 5s', amounts: [10] }])],
  ['crowding-gossip-15', 'no more people than the law allows', reruled({ amt: { n: 6 } })],
  ['crowding-petition-01', 'I have paid nothing', cut('LEDGER')],
  ['crowding-petition-02', 'two have left since Monday', add(house(0, [0, 1, 3, 4], { d: 31 }))],
  ['crowding-petition-03', 'I am back in it as a lodger', add(house(0, [10, 1], { d: 33 }))],
  ['crowding-headline-03', 'one house was never counted', add(row(77, -1))],
  ['crowding-clerk-02', 'one house was never counted', add(row(77, -1))],
  // moving
  ['moving-house-gossip-03', 'came back for another reason', cut('WHY', { change: 'repeal' })],
  ['moving-house-gossip-05', 'the friend has gone since', add(house(2, [10], { d: 33 }))],
  ['moving-house-gossip-06', 'told about another law', alter('IDEA', {}, { law: 'L2' })],
  ['moving-house-headline-02', 'never paid the tax at all', cut('TAX', { who: 0 })],
  ['moving-house-headline-02', 'moved out again', add(move(0, 0, 44, 33))],
  ['moving-house-headline-04', 'moved back the same week', add(move(2, 0, 5, 32))],
  ['moving-house-headline-04', 'asked before living there',
    (s) => add(move(2, 60, 5, 24))(alter('PETITION', {}, { d: 20 })(s))],
  ['moving-house-petition-01', 'I have moved on since', add(move(8, 0, 70, 33, [], { fromSpot: 2, toSpot: 5 }))],
  ['moving-house-gossip-08', 'it was let at another figure', alter('RENT', {}, { asked: 20, paid: 20 })],
  ['moving-house-notice-02', 'it moved three, and one is back', add(house(90, [40]), ...moves(40, 90, 91, 29, [], { fromSpot: 5 }),
      house(90, [40], { d: 32 }))],
  ['moving-house-headline-01', 'the law was another one when it was announced', amended(28)],
  // rent
  ['rent-gossip-02', 'some of it is paid in money on the quiet', add(rent(0, 2, 10, 33, 6, { form: 'quiet' }))],
  ['rent-gossip-03', 'and openly, later that week', add(rent(0, 2, 10, 34, 10))],
  ['rent-gossip-07', 'two had left that morning', alter('MOVE', { who: 10 }, { already: [7, 1] })],
  ['rent-gossip-07', 'the friend came from somewhere else', alter('MOVE', { who: 10 }, { from: 8 })],
  ['rent-gossip-12', 'something was paid on the quiet as well', add(rent(0, 32, 10, 31, 12, { form: 'quiet' }))],
  ['rent-gossip-12', 'taken twice in one week', add(rent(0, 32, 10, 32, 8))],
  ['rent-headline-02', 'two in one house pay the limit each', add(rent(0, 2, 60, 32, 10))],
  ['rent-headline-02', 'one landlord has not called', add(house(70, [71], { owner: 36 }))],
  ['rent-headline-04', 'it had been let as board since', add(rent(0, 2, 10, 29, 3, { form: 'board' }))],
  ['rent-caption-02', 'shut the day before, for another reason', alter('HOUSE', { home: 0, d: 31 }, { d: 30 })],
  ['rent-caption-02', 'lived in for a day since', add(house(0, [12], { d: 32, owner: 2 }), house(0, [], { d: 33, owner: 2, shut: true }))],
  ['rent-headline-05', 'one of them has a bed again', add(house(7, [10, 11], { d: 33 }))],
  ['rent-petition-05', 'I have a bed again', add(house(7, [10], { d: 30 }))],
  ['rent-petition-01', 'a tenant has not paid', add(house(50, [51], { owner: 2 }))],
  ['rent-petition-02', 'I have moved out since', add(house(0, [44], { d: 33, owner: 32 }))],
  ['rent-petition-03', 'the old rent went on under the law', (s) => ({ ...s, week: [35, 41],
      rows: [...s.rows, rent(0, 2, 10, 39, 10)].map((r) => (r[0] === 'RENT' && r[1].d === 32 ? rent(0, 2, 10, 32, 6) : r)) })],
  ['rent-petition-03', 'the figure holds arrears', alter('RENT', { d: 32 }, { asked: 7 })],
];
for (const [id, what, change] of CAUGHT) test(`${id}: not when ${what}`, () => {
  const { scene, says } = CASES[id]; assert.deepEqual(texts(id, change(scene(says[0]))), []);
});

test('board is given for the whole house, not for one of two who share it', () => {
  const s = add(rent(4, 2, 11, 31, 22, { form: 'board' }))(toLet()); assert.match(texts('rent-notice-01', s).join(), /Board: 22 shillings/);
});

test('every line bound here has been read against its condition by somebody who did not write it', () => {
  const signed = JSON.parse(readFileSync(new URL('./homes.reviewed.json', import.meta.url), 'utf8'));
  assert.deepEqual(signed.map((x) => x.id).sort(), Object.keys(binders).sort());
  for (const x of signed) assert.equal(x.by, 'factcheck-homes');
});

test('no law, no week, or an empty log: no line and no error', () => {
  for (const [id, bind] of Object.entries(binders)) {
    assert.deepEqual(bind(binder(createLog([]), { days: WEEK })), [], id);
    assert.deepEqual(bind(binder(createLog([]), { law: PER_HOUSE() })), [], id);
    for (const l of [PER_HOUSE(), SHARING, AT_MOST(), STREET(), RENT_CAP(), NO_EVICTION]) for (const more of [[], [lawOf(l, 'repeal', 28)]])
      assert.deepEqual(claims(id, { law: l, rows: [lawOf(l, 'start', 21), ...more] }), [], id); }
});
