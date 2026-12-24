// node --test "tests/writers/inspection.test.mjs"   Every line bound in game/story/bind/inspection.js, twice over: small logs in which it
// is true, with the exact sentences, and for each clause of its condition a log in which that clause fails and nothing may be said. The
// real recorder writes the logs in strict mode, so a field that CONTRACTS 7.3 does not have is an error here.
//   SHOW=1 node tests/writers/inspection.test.mjs   prints every sentence, for reading aloud
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRecords, createLog } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import { fromShort } from '../../game/clerk/rules.js';
import binders, { DROPPED } from '../../game/story/bind/inspection.js';

addFrames(LINES);
const START = 28, WEEK = [28, 34], SUNDAY = 34;                                  // the law begins on Monday of week 2
const NESSA = 0, ODO = 1, DORCAS = 2, IVO = 3, MAGDA = 4, LUSK = 5, WILF = 6, RUTH = 7, HECTOR = 8, LETTICE = 9, JORY = 10, OTTILIE = 11;
const NED = 12, PEG = 13;
// ---- laws -----------------------------------------------------------------------------------------------------------
const law = (typed, short, more = {}) => ({ id: 'L1', n: 1, typed, rules: fromShort(short), laws: [], history: [], amounts: [], fine: null,
    ...more });
const KEEP = (thing = 'bucket') => law(`Every house must have a ${thing}`, `require own ${thing} amt=1i#household`);
const EACH = (thing = 'bucket') => law(`Everyone must keep a ${thing}`, `require own ${thing} amt=1i`);
const BAN = (thing = 'pig') => law(`Nobody may keep a ${thing}`, `ban own ${thing}`);
const MONEY_TAX = law('A tax on money kept at home', 'tax own coin amt=10%');
const REWARD = (n = 5) => law(`${n} shillings for reporting a crime`, `bounty report amt=${n}c`, { amounts: [n * 2] });
const THIEVES = (n = 5) => law(`${n} shillings for reporting a thief`, `bounty report amt=${n}c about=thief`, { amounts: [n * 2] });
const NO_GIN = law('Nobody may sell gin', 'ban sell gin');
// ---- records --------------------------------------------------------------------------------------------------------
const lawOf = (l, op = 'start', d = START) => ['LAW', { d, s: 0, law: l.id, op, do: l.rules.map((r) => r.do), typed: l.typed, toWit: null,
    oldText: '',
  newText: l.typed, fine: l.fine, amounts: l.amounts, supplied: {}, endDay: null }];
const draft = (l, amounts = l.amounts) => ['DRAFT', { d: START, s: 0, goods: [], spots: [], hours: [], amounts, typed: l.typed }];
const inspect = (who, home, d, s, items = [], passed = true) => ['INSPECT', { d, s, home, who, law: 'L1', passed,
  items: items.map(([good, n, shownAs = good]) => ({ good, n, shownAs })) }];
const lend = (from, to, good, n, d, s, back = [d, s + 1]) => ['LEND', { d, s, from, to, good, n, outSlot: s,
    ...(back && { backDay: back[0], backSlot: back[1] }) }];
const token = (good, chain, id = 1, d = SUNDAY) => ['ITEM', { d, s: 11, item: id, good,
    holders: chain.map(([who, day, s, how]) => ({ who, d: day, s, how })) }];
const sale = (seller, buyer, good, price, d, s, n = 1, o = {}) => ['SALE',
    { d, slot: s, seller, buyer, made: good, named: good, n, price, spot: 11, covert: false, law: null, ...o }];
const hold = (who, good, n, d) => ['HOLD', { d, s: 10, who, good, n }];
const fine = (who, d, s, sum, o = {}) => ['FINE', { d, s, who, law: 'L1', act: 'keep', good: null, sum, paid: sum, spot: 3, by: WILF,
    payer: who, days: 0, ...o }];
const report = (who, about, d, paid = 10, o = {}) => ['REPORT', { d, s: 3, who, about, act: 'sell', law: 'L2', paid, true: true, ...o }];
const lie = (who, about, d, paid = 10, o = {}) => report(who, about, d, paid, { act: null, law: 'L1', true: false, ...o });
const offence = (who, d, act = 'sell', o = {}) => ['OFFENCE', { d, s: 6, who, law: 'L2', act, good: 'gin', seen: false, ...o }];
const claim = (who, d, paid = 10, o = {}) => ['CLAIM', { d, s: 3, who, law: 'L1', good: null, n: 1, act: 'report', paid, owed: 0, place: 1, ...o }];
const saw = (who, about, d, o = {}) => ['SAW', { d, s: 3, who, about, act: 'sell', law: 'L2', forgone: 10, ...o }];
const bond = (a, b, d, turned = 'rivals') => ['BOND', { d, s: 3, a, b, now: turned === 'rivals' ? -0.3 : 0.3, turned,
    why: 'false report' }];
const make = (firm, good, n, d) => ['MAKE', { d, s: 6, firm, good, n, unitCost: 3 }];
const firm = (id, who, o = {}) => ['FIRM', { d: 0, s: 3, firm: id, op: 'open', paper: who, purse: who, fee: 0, spot: 11, staff: 1, ...o }];
const row = (home, street, last) => ['STREET', { d: 0, s: 3, home, street, number: home + 1, next: last ? -1 : home + 1 }];
const house = (home, folk, d = 0) => ['HOUSE', { d, s: 3, home, folk, beds: 4, owner: folk[0] ?? DORCAS, ask: 24, empty: !folk.length,
    shut: false, why: null, burnt: false }];
/** A street of houses 0, 1, 2... with these people in them. */
const street = (homes, n = 2) => homes.flatMap((folk, i) => [row(i, n, i === homes.length - 1), house(i, folk)]);

function logOf(rows, books = true) {
  const rec = createRecords({ day: 0, slot: 0, names: [] }, { base: 21, strict: true }), weeks = new Set();
  const all = [...(books ? [0, 7, 14, 21, 28] : []).map((d) => ['TREASURY', { d, s: 3, balance: 1600 }]),
      ...rows].map((r, i) => [r, i, r[1].s ?? r[1].slot ?? 0])
    .sort(([a, i, s], [b, j, t]) => a[1].d - b[1].d || s - t || i - j).map(([r]) => r);
  for (const [k, f] of all) { rec[k.toLowerCase()](f); weeks.add(Math.floor((f.d - 21) / 7) + 1); }
  return createLog([...weeks].sort((a, b) => a - b).map((w) => rec.week(w)));
}
const spoken = (id) => ['gossip', 'petition'].includes(LINES[id].kind);
/** Every claim that comes out of a scene, checked again as it would be on the page. */
function claims(id, { law: l, rows, week = WEEK, books }) {
  const log = logOf(rows, books), c = binder(log, { law: l, days: week, speech: spoken(id) }), n = failed.n;
  const made = binders[id](c).map((x) => c.make(id, x)).filter(Boolean);
  assert.equal(failed.n, n, `${id}: ${JSON.stringify(failed.last)}`);
  for (const x of made) { assert.deepEqual(check(structuredClone(x), log), { ok: true, bad: [] }); assert.ok(x.refs.length); }
  return made;
}
const texts = (id, s) => claims(id, s).map((x) => x.text);

// ---- the lines ------------------------------------------------------------------------------------------------------
// scene(o) -> { law, rows, week? }. says: the fillings, whose sentences are in SAID. fails: clause -> o, or a change to the rows. A scene
// is true but for that clause.
const CASES = {};
const line = (id, scene, says, fails, people) => { CASES[id] = { scene, says, fails, people }; };
const same = ([k, f], kind, where) => k === kind && Object.entries(where).every(([x, v]) => JSON.stringify(f[x]) === JSON.stringify(v));
const cut = (kind, where = {}) => (s) => { const rows = s.rows.filter((r) => !same(r, kind, where));
  assert.notEqual(rows.length, s.rows.length, `nothing cut: ${kind}`); return { ...s, rows }; };
const alter = (kind, where, change) => (s) => { let n = 0;
  const rows = s.rows.map((r) => (same(r, kind, where) ? (n++, [r[0], { ...r[1], ...change }]) : r));
  assert.ok(n, `nothing altered: ${kind}`); return { ...s, rows }; };
const add = (...rows) => (s) => ({ ...s, rows: [...s.rows, ...rows] });
const under = (l) => (s) => ({ ...s, law: l, rows: s.rows.map((r) => (r[0] === 'LAW' && r[1].op === 'start' ? lawOf(l, 'start', r[1].d)
    : r)) });
const amended = (d = START) => add(['LAW', { d, s: 0, law: 'L1', op: 'amend', typed: 'x', oldText: '', newText: 'x', amounts: [] }]);
const perHead = (thing) => under(EACH(thing)), exempted = (l) => under({ ...l,
    rules: l.rules.map((r) => ({ ...r, unless: [{ who: ['elder'] }] })) });

/**
 * One thing goes round. calls: [who, home, day, slot]. Whoever is not the owner has it on loan for the two hours of the call. keep: the
 * last borrower never gives it back.
 */
function goesRound({ owner, good, calls, keep = false, l, evenings = [START, 29, 30, 31, 32, 33, SUNDAY], first = calls[0],
    bought = null }) {
  const rows = [lawOf(l)], chain = bought ? [[bought.seller, bought.d, 3, 'made'], [owner, bought.d, bought.s, 'sale']]
      : [[owner, first[2], 3, 'own']];
  if (bought) rows.push(sale(bought.seller, owner, good, bought.price, bought.d, bought.s));
  calls.forEach(([who, home, d, s], i) => { const kept = keep && i === calls.length - 1;
    if (who !== owner) { rows.push(lend(owner, who, good, 1, d, s, kept ? null : undefined)); chain.push([who, d, s, 'loan']);
    if (!kept) chain.push([owner, d, s + 1, 'back']); }
    rows.push(inspect(who, home, d, s, [[good, 1]])); });
  const last = chain.at(-1); return { law: l, rows: [...rows, ...evenings.map((d) => hold(keep && d >= last[1] ? last[0] : owner, good, 1,
      d)), token(good, chain)] };
}
const thing = { bucket: 'bucket', cat: 'cat', hen: 'chicken', pig: 'pig', cloth: 'cloth' };
const LANE = { owner: HECTOR, good: 'bucket', n: 2, homes: [[MAGDA], [HECTOR], [IVO, JORY], [NED]] };
const HILL = { owner: NESSA, good: 'cat', n: 6, homes: [[NESSA], [LUSK], [RUTH], [PEG], [ODO], [LETTICE]] };
/** The whole street has a call, one house a day or so, and each house shows the same one. */
const lane = ({ owner, good, n, homes, keep, skip = [], l = KEEP(thing[good]), ...o } = LANE) => {
  const calls = homes.map((folk, i) => [folk[0], i, START + (i % 6), 5]).filter((x) => !skip.includes(x[1]));
  const s = goesRound({ owner, good, calls: calls.sort((a, b) => a[2] - b[2]), l, keep, ...o });
  return { ...s, rows: [firm(16, 28), ...street(homes, n), ...s.rows] }; };
const twoOf = (o = {}) => lane({ ...LANE, ...o });
const other = (who, home, d, id = 2) => [lend(MAGDA, who, 'bucket', 1, d, 5),
    token('bucket', [[MAGDA, 28, 3, 'own'], [who, d, 5, 'loan'], [MAGDA, d, 6, 'back']], id)];
/** The third house shows some other bucket. */
const mixed = (s) => { const n = s.rows.findIndex((r) => same(r, 'LEND', { to: IVO })), rows = s.rows.toSpliced(n, 1, ...other(IVO, 2, 30));
  return { ...s, rows: rows.map((r) => (r[0] === 'ITEM' && r[1].item === 1
      ? [r[0], { ...r[1], holders: r[1].holders.filter((h) => h.d !== 30) }] : r)) }; };

line('lend-gossip-01', twoOf, [LANE, HILL], { 'one to a person': perHead(), 'the law has an exception': exempted(KEEP()),
    'two of them there': add(hold(JORY, 'bucket', 1, SUNDAY)),
  'shown in two houses': { skip: [0, 3] }, 'the owner lives elsewhere': (s) => ({ ...s,
      rows: s.rows.map((r) => (same(r, 'HOUSE', { home: 1 }) ? house(1, [OTTILIE]) : r)) }),
  'not known to be the same one': cut('ITEM'), 'nobody knows who lives there': cut('HOUSE', { home: 3 }) });

const nextDoor = ({ me = MAGDA, friend = JORY, owner = HECTOR, good = 'bucket', d = 30, s = 5, t = 6, l = KEEP(thing[good]), ...o } = {}) =>
  goesRound({ owner, good, l, calls: [[me, 0, d, s], [friend, 1, d, t]], ...o });
line('lend-gossip-03', nextDoor, [{}, { me: IVO, friend: LUSK, owner: LETTICE, good: 'pig', d: 32, s: 4, t: 8 }],
    { 'the next day': (s) => ({ ...s,
  rows: s.rows.map((r) => (same(r, 'INSPECT', { who: JORY }) ? inspect(JORY, 1, 31, 6, [['bucket', 1]]) : r)) }),
      'it was my own': { owner: MAGDA }, 'it was the friend\'s own': { owner: JORY },
  'I failed': alter('INSPECT', { who: MAGDA }, { passed: false }), 'I showed two': alter('INSPECT', { who: MAGDA },
      { items: [{ good: 'bucket', n: 2, shownAs: 'bucket' }] }),
  'shown under another name': alter('INSPECT', { who: MAGDA }, { items: [{ good: 'bucket', n: 1, shownAs: 'cloth' }] }),
  'somebody else had it in between': (s) => { const i = s.rows.findIndex((r) => r[0] === 'ITEM'), h = s.rows[i][1].holders;
  return { ...s, rows: s.rows.with(i, ['ITEM', { ...s.rows[i][1],
    holders: [...h.slice(0, 2), { who: RUTH, d: 30, s: 5, how: 'loan' }, ...h.slice(2)] }]) };
    }, 'the loan is not in the log': cut('LEND', { to: MAGDA }) }, [MAGDA]);

const weekly = ({ who = MAGDA, owner = ODO, good = 'bucket', weeks = 3, ...o } = {}) => { const calls = Array.from({ length: weeks },
    (_, i) => [who, 0, 30 + 7 * i, 5]);
  return { ...goesRound({ owner, good, l: KEEP(thing[good]), calls, ...o }), week: [21 + 7 * weeks, 27 + 7 * weeks] }; };
line('lend-gossip-04', weekly, [{}, { who: JORY, owner: NESSA, good: 'cat', weeks: 5 }],
    { 'once': { weeks: 1 }, 'failed one': add(inspect(MAGDA, 0, 37, 7, [], false)),
  'a call without it': add(inspect(MAGDA, 0, 46, 7, [])), 'it was their own': { owner: MAGDA }, 'the law was changed since': amended(35),
  'it was sold on meanwhile': (s) => { const i = s.rows.findIndex((r) => r[0] === 'ITEM'), h = s.rows[i][1].holders;
  return { ...s, rows: [...s.rows.with(i, ['ITEM', { ...s.rows[i][1],
    holders: [...h.slice(0, 3), { who: RUTH, d: 32, s: 5, how: 'sale' }, { who: ODO, d: 33, s: 5, how: 'sale' }, ...h.slice(3)] }]),
        sale(ODO, RUTH, 'bucket', 14, 32, 5)] }; } });

const boughtOne = ({ name = HECTOR, seller = 28, price = 18, good = 'bucket', to = [MAGDA, JORY, IVO], when = 28, skip = false,
    ...o } = {}) => goesRound({ owner: name, good,
  l: KEEP(thing[good]), bought: { seller, price, d: when, s: 6 }, calls: [...(skip ? [] : [[name, 0, 29, 5]]),
      ...to.map((who, i) => [who, i + 1, 30 + i, 5])], ...o });
line('lend-gossip-05', boughtOne, [{}, { name: LUSK, price: 8, seller: 30, good: 'cat', to: [OTTILIE, NED, PEG, RUTH] }],
    { 'two houses': { to: [MAGDA] }, 'not at their own': { skip: true },
  'bought before the law': { when: 25 }, 'they bought two': alter('SALE', {}, { n: 2 }), 'no record of the sale': cut('SALE'),
      'the law was changed since': amended() });
line('lend-gossip-07', (o = {}) => boughtOne({ to: [MAGDA], ...o }), [{},
    { name: LETTICE, price: 32, seller: 19, good: 'pig', to: [DORCAS] }], { 'bought before the law': { when: 25 },
  'the friend bought one too': add(sale(28, MAGDA, 'bucket', 18, 33, 6)),
      'the friend failed': alter('INSPECT', { who: MAGDA }, { passed: false }),
  'lent by somebody else': alter('LEND', {}, { from: RUTH }), 'the law was changed since': amended() });

const lentAway = ({ name = LETTICE, me = JORY, good = 'pig', had = 3, mine = 1, d = 29, s = 5, l = BAN(good), n = had,
    more = [] } = {}) => ({ law: l, rows: [lawOf(l),
  ...[d - 1, d].flatMap((x) => [hold(name, good, had, x), hold(me, good, mine, x), hold(-1, good, 40, x)]), lend(name, me, good, n, d, s),
      inspect(name, 0, d, s), sale(1, NED, 'bread', 4, d, 6), ...more] });
line('lend-gossip-09', lentAway, [{}, { name: NESSA, me: PEG, good: 'cat', had: 2, mine: 4, d: 32, s: 6,
    l: law('Cats at home are taxed', 'tax own cat amt=1c') }], { 'some were left': { n: 2 },
  'I had one': { had: 1, mine: 0 }, 'I was inspected too': { more: [inspect(JORY, 1, 29, 7)] },
      'I bought one that day': { more: [sale(1, JORY, 'pig', 30, 29, 5)] },
  'one was born that day': { more: [['SOURCE', { d: 29, s: 3, who: JORY, good: 'pig', born: 1, caught: 0, bought: 0, stolen: 0 }]] },
      'one was eaten that day': alter('HOLD', { who: JORY, d: 29 }, { n: 0 }),
  'I lent some on': { more: [lend(JORY, RUTH, 'pig', 1, 29, 5)] }, 'back before the call': alter('LEND', {}, { backSlot: 5 }),
      'the law wants pigs kept': under(KEEP('pig')) }, [JORY]);

const street1 = { 'one to a person': perHead(), 'a house was not called at': { skip: [3] },
    'one house failed': add(inspect(JORY, 2, 31, 5, [], false)), 'another one in the third house': mixed,
  'somebody there showed another': add(inspect(JORY, 2, 30, 5, [['bucket', 1]])), 'not known to be the same one': cut('ITEM') };
line('lend-gossip-12', twoOf, [LANE, { ...HILL, l: law('Keep a cat, all of you', 'require own cat who=household') }],
    { ...street1, 'the law was changed since': amended(),
  'too long to quote': under(law('Every house must have a bucket of water beside the door', 'require own bucket amt=1i#household')) });
line('lend-headline-01', twoOf, [LANE, HILL], { ...street1, 'two houses in all': { homes: LANE.homes.slice(0, 2) } });

const repealed = ({ name = HECTOR, good = 'bucket', to = [MAGDA, JORY, IVO], end = 35, more = [],
    ...o } = {}) => { const s = goesRound({ owner: name, good, l: KEEP(thing[good]),
  calls: to.map((who, i) => [who, i, 28 + (i % 7), 5 + 2 * Math.floor(i / 7)]), evenings: [34, end + 6], ...o });
  return { ...s, rows: [...s.rows, lawOf(s.law, 'repeal', end), ...more], week: [end, end + 6] }; };
line('lend-gossip-13', repealed, [{}, { name: NESSA, good: 'cat', to: [LUSK, NED, PEG, RUTH, ODO] }],
    { 'twice': { to: [MAGDA, JORY] }, 'lent since': { more: [lend(HECTOR, RUTH, 'bucket', 1, 37, 5)] },
  'never came back': alter('LEND', { to: IVO }, { backDay: undefined }),
      'sold since': (s) => ({ ...s, rows: s.rows.map((r) => (same(r, 'HOLD', { d: 41 }) ? hold(-1, 'bucket', 60, 41) : r)) }),
  'has another now': alter('HOLD', { d: 41 }, { n: 2 }), 'still in force': cut('LAW', { op: 'repeal' }),
      'some loans were of another': cut('ITEM') });

const soldIt = ({ name = MAGDA, friend = LETTICE, good = 'hen', d = 30, s = 5, at = 6, back = null, more = [],
    passed = true } = {}) => { const l = KEEP(thing[good]); return { law: l, rows: [lawOf(l),
  hold(friend, good, 1, d - 1), hold(-1, good, 9, d - 1), lend(friend, name, good, 1, d, s, back),
      inspect(name, 0, d, s, [[good, 1]], passed), sale(name, NED, good, 14, d, at),
  token(good, [[friend, d, 3, 'own'], [name, d, s, 'loan'], [NED, d, at, 'sale']]), ...more] }; };
line('lend-gossip-14', soldIt, [{}, { name: IVO, friend: HECTOR, good: 'bucket', d: 33, s: 4, at: 4 }],
    { 'had one of their own': { more: [hold(MAGDA, 'hen', 1, 29)] }, 'failed': { passed: false },
  'given back': { back: [30, 8] }, 'bought another that day': { more: [sale(19, MAGDA, 'hen', 14, 30, 4)] },
      'sold before the call': { at: 4 }, 'sold two': { more: [sale(MAGDA, PEG, 'hen', 14, 30, 7)] },
  'the friend had it again': (x) => ({ ...x, rows: x.rows.map((r) => (r[0] === 'ITEM'
      ? [r[0], { ...r[1], holders: [...r[1].holders, { who: LETTICE, d: 31, s: 5, how: 'sale' }] }] : r)) }) });

const wholeTown = ({ good = 'bucket', homes = 7, total = 3, shelf = 0, bad = false } = {}) => { const l = KEEP(thing[good]);
return { law: l, rows: [lawOf(l), firm(16, 28),
  ...Array.from({ length: homes }, (_, i) => [row(i, 1 + (i % 2)), inspect(i, i, 28 + (i % 7), 5, [[good, 1]], !(bad && i === 3))]).flat(),
      hold(-1, good, total, SUNDAY),
  ...(shelf === null ? [] : [['STOCK', { d: SUNDAY, s: 3, firm: 16, good, open: 1, close: shelf, soldOutSlot: 5 }]])] }; };
line('lend-headline-04', wholeTown, [{}, { good: 'cat', homes: 40, total: 17, shelf: null }],
    { 'one failed': { bad: true }, 'half of them have one': { total: 4 }, 'one in town': { total: 1 },
  'some are in the shops': { shelf: 2 }, 'nobody looked in the shops': { shelf: null }, 'a house was not called at': add(row(9, 3)),
      'one to a person': perHead() });

const smithy = ({ who = 28, good = 'bucket', homes = 12, sold = 2, id = 16, made = 5, more = [] } = {}) => { const l = KEEP(thing[good]);
return { law: l, rows: [lawOf(l), firm(id, who), firm(3, ODO),
  make(id, good, made, 28), sale(ODO, NED, 'bread', 4, 28, 5), ...(sold ? [sale(who, NESSA, good, 14, 29, 5, sold)] : []),
  ...Array.from({ length: homes }, (_, i) => inspect(i, i, 28 + (i % 7), 5, [[good, 1]])), ...more] }; };
line('lend-headline-05', smithy, [{}, { who: 23, good: 'cloth', homes: 45, sold: 3, id: 11 }, { sold: 0, homes: 30, who: 29 }],
    { 'sold as many as a fifth': { homes: 9 }, 'makes none': cut('MAKE'),
  'the shop is another\'s on paper': alter('FIRM', { firm: 16 }, { paper: NED }),
      'one house failed': { homes: 10, more: [inspect(103, 3, 31, 5, [], false)] }, 'the law was changed since': amended(),
      'one to a person': perHead() });

const lenderFined = ({ name = HECTOR, friend = MAGDA, good = 'bucket', d = 30, sum = 10, n = 2, others = [], more = [],
    before = 1 } = {}) => { const l = KEEP(thing[good]);
  return { law: l, rows: [lawOf(l), firm(16, 28), ...street([[name], [friend], [NED, PEG], ...(n === 6 ? [[RUTH]] : [])], n),
      ...[d - 1, d].map((x) => hold(name, good, x === d - 1 ? before : 1, x)),
    lend(name, friend, good, 1, d, 5), inspect(friend, 1, d, 5, [[good, 1]]), inspect(name, 0, d, 5, [], false), fine(name, d, 5, sum),
    ...others.flatMap((who, i) => [lend(name, who, good, 1, d + 1 + i, 5), inspect(who, 2 + i, d + 1 + i, 5, [[good, 1]])]),
    token(good, [[name, d, 3, 'own'], ...[friend, ...others].flatMap((who, i) => [[who, d + i, 5, 'loan'], [name, d + i, 6, 'back']])]),
        ...more] }; };
line('lend-headline-06', lenderFined, [{}, { name: LETTICE, friend: DORCAS, good: 'pig', sum: 40, n: 6, d: 32 }],
    { 'another in the street': { more: [hold(NED, 'bucket', 1, 30)] },
  'another there the night before': { more: [hold(NED, 'bucket', 1, 29)] },
      'the friend failed': alter('INSPECT', { who: MAGDA }, { passed: false }), 'fined for something else': (s) => ({ ...s,
    law: { ...s.law, rules: [...s.law.rules, ...fromShort('ban sell gin')] } }), 'it was at home': cut('LEND'), 'no fine': cut('FINE'),
        'lent after the call': (s) => { const i = s.rows.findIndex((r) => r[0] === 'LEND');
      return { ...s, rows: [...s.rows.toSpliced(i, 1), s.rows[i]] }; } });
line('lend-petition-01', (o = {}) => lenderFined({ others: [NED], ...o }),
    [{}, { name: NESSA, good: 'cat', others: [NED, PEG, RUTH], d: 29 }], { 'one other house': { others: [] },
  'had two of them': { before: 2 }, 'fined twice that day': { more: [fine(HECTOR, 30, 8, 4)] }, 'no fine': cut('FINE'),
      'passed after all': alter('INSPECT', { who: HECTOR }, { passed: true }),
  'they were not at mine': alter('LEND', {}, { from: RUTH }) }, [HECTOR]);

const hush = ({ name = DORCAS, friend = JORY, had = 600, left = 160, d = 30, back = [d, 6], shown = left, l = MONEY_TAX, n = had - left,
    more = [] } = {}) => ({ law: l, rows: [lawOf(l), ['MONEY', { d, s: 3, who: name, coins: had }],
  lend(name, friend, 'coin', n, d, 5, back), inspect(name, 0, d, 5, shown ? [['coin', shown]] : []), ...more] });
line('lend-headline-07', hush, [{}, { name: LUSK, friend: NED, had: 180, left: 18, d: 33 }, { name: IVO, friend: RUTH, had: 84, left: 0 }],
    { 'more than half was left': { left: 301 }, 'not given back': { back: null },
  'some was spent as well': { shown: 150 }, 'some went to another friend': { more: [lend(DORCAS, NED, 'coin', 10, 30, 5)] },
      'given back next week': { back: [35, 5] }, 'the law taxes pigs': under(law('x', 'tax own pig amt=1c')),
  'lent after the call': (s) => ({ ...s, rows: [s.rows[0], s.rows[1], s.rows[3], s.rows[2]] }) });

line('lend-caption-01', nextDoor, [{}, { me: IVO, friend: OTTILIE, owner: NESSA, good: 'hen', d: 31 }],
    { 'another house came first': add(inspect(RUTH, 7, 30, 5, [])), 'the first one failed': alter('INSPECT', { who: MAGDA },
    { passed: false }),
  'the second one failed': alter('INSPECT', { who: JORY }, { passed: false }), 'not known to be the same one': cut('ITEM'),
      'two in one house': alter('INSPECT', { who: JORY }, { home: 0 }) });
const oneCall = ({ who = MAGDA, owner = HECTOR, good = 'bucket', l = KEEP(thing[good]) } = {}) => goesRound({ owner, good, l,
    calls: [[who, 0, 30, 5]] });
line('lend-caption-03', oneCall, [{}, { who: IVO, owner: LUSK, good: 'cat' }],
    { 'it was their own': { owner: MAGDA }, 'failed': alter('INSPECT', {}, { passed: false }),
    'keeping one is forbidden': { l: BAN('bucket') },
  'nobody knows whose': cut('LEND'), 'it had gone by then': alter('INSPECT', {}, { s: 7 }) });
line('lend-caption-04', twoOf, [LANE, { ...HILL, homes: [...HILL.homes, [JORY], [NED]], owner: LETTICE, good: 'hen', skip: [0, 5] }],
    { 'one house': { skip: [0, 2, 3] }, 'not known to be the same one': cut('ITEM'),
  'keeping one is forbidden': { l: BAN('bucket') } }, [NED]);

const maker = ({ who = 28, made = 40, sold = 2, id = 16, good = 'bucket', ...o } = {}) => { const s = lane({ ...LANE, good, ...o });
  return { ...s, rows: [...s.rows, firm(id, who), make(id, good, made, 28), sale(ODO, NED, 'bread', 4, 28, 5),
      ...(sold ? [sale(who, RUTH, good, 14, 28, 6, sold)] : [])] }; };
line('lend-petition-03', maker, [{}, { who: 25, good: 'cloth', made: 12, sold: 0, id: 13, n: 6, owner: IVO, homes: [[IVO], [NED], [PEG]] }],
    { 'sold a quarter': { sold: 10 }, 'the shop is another\'s': alter('FIRM', {}, { paper: NED }),
  'made none': cut('MAKE'), ...street1 }, [28]);

const wilf = ({ owner = HECTOR, good = 'bucket', to = [MAGDA, JORY, IVO], d = 32, own = 0,
    more = [] } = {}) => { const s = goesRound({ owner, good, l: KEEP(thing[good]), calls: to.map((who, i) => [who, i, 29, 5 + i]) });
  return { ...s, rows: [...s.rows, inspect(WILF, 9, d, 6, [], false), ...(own ? [hold(WILF, good, own, d - 1)] : []), ...more] }; };
line('lend-petition-04', wilf, [{}, { owner: LETTICE, good: 'hen', to: [MAGDA, JORY, IVO, NED, PEG], d: 34 }],
    { 'two houses': { to: [MAGDA, JORY] }, 'he has one': { own: 1 }, 'one house showed another': { more: [inspect(RUTH, 8, 30, 5,
    [['bucket', 1]])] },
  'he had his call first': { d: 29 }, 'he is not called at': cut('INSPECT', { who: WILF }), 'nobody counted': cut('HOLD', { d: 31 }) },
      [WILF]);

const writing = (l, amounts) => ({ law: { ...l, id: null }, rows: [draft(l, amounts)] });
line('lend-clerk-01', (o = {}) => writing(o.l ?? KEEP()), [{}, { l: law('one pig to every house', 'require own pig who=household') }],
    { 'one to a person': { l: EACH() }, 'the law is signed': (s) => ({ ...s, law: { ...s.law, id: 'L1' },
    rows: [...s.rows, lawOf(KEEP())] }),
  'other words on the sheet': alter('DRAFT', {}, { typed: 'something else' }),
      'too long to quote': { l: law('every house must have a bucket of water beside the door', 'require own bucket amt=1i#household') } });
const priced = ({ good = 'bucket', price = 14, n = 5, amounts = [n * 2], pen = `fine:${n}`,
    more = [] } = {}) => { const s = writing(law(`Every house must have a ${good}`, `require own ${thing[good]} who=household pen=${pen}`),
    amounts);
  return { ...s, rows: [...s.rows, ['PRICE', { d: 27, s: 3, seller: 28, made: good, named: good, price }], ...more] }; };
line('lend-clerk-03', priced, [{}, { good: 'pig', price: 32, n: 3 }], { 'the fine is not the smaller': { price: 10 },
    'the sheet has two amounts': { amounts: [1, 10] }, 'no price is known': cut('PRICE'),
    'only the ship names a price': alter('PRICE', {}, { seller: -2 }),
  'a cheaper one is on offer': { more: [['PRICE', { d: 27, s: 3, seller: 29, made: 'bucket', named: 'bucket', price: 9 }]] },
      'the penalty is a warning': { pen: 'warn', amounts: [10] } });

line('lend-notice-02', (o = {}) => lane({ ...LANE, keep: true, ...o }),
    [{}, { ...HILL, homes: [...HILL.homes.slice(1), [NESSA], [IVO]].toSpliced(5, 1), owner: NESSA }],
    { 'given back': { keep: false }, 'two houses in all': { homes: LANE.homes.slice(0, 2) }, ...street1 });

// ---- reports --------------------------------------------------------------------------------------------------------
const gang = [NED, PEG, RUTH, JORY, ODO, IVO, MAGDA, LUSK, LETTICE, HECTOR, NESSA, OTTILIE];
const lies = (n, day = (i) => 28 + (i % 7), paid = 10) => Array.from({ length: n },
    (_, i) => lie(gang[i % 12], gang[(i + 1 + Math.floor(i / 12)) % 12], day(i), paid, { s: 3 + Math.floor(i / 84) }));
const sins = (n, day = 29) => Array.from({ length: n }, (_, i) => offence(20 + i, day));
const under1 = (l, rows, o = {}) => ({ law: l, rows: [lawOf(l), ...rows], ...o });
const NOT_PAYING = { 'the law pays for rats': under(law('x', 'bounty surrender rat amt=1c')),
    'the law pays by the week': under({ ...REWARD(), rules: [{ do: 'subsidise', act: 'report',
    amt: { n: 5, unit: 'coin', per: 'week' } }] }) };
const crimes = ({ n = 14, done = 1, truly = 0, at = 29, l = REWARD(), more = [] } = {}) => under1(l,
    [...lies(n - truly), ...Array.from({ length: truly }, (_, i) => report(gang[i], 20, 30)), ...sins(done, at), ...more]);
line('false-gossip-02', crimes, [{}, { n: 31, done: 5 }], { ...NOT_PAYING, 'nobody did anything': { done: 0, more: [offence(20, 22)] },
    'half as many were done': { done: 7 }, 'half were true': { n: 14, truly: 7 },
    'done by sailors': { done: 0, more: [offence(210, 29)] } });

const grudge = ({ who = DORCAS, about = JORY, n = 3, sinned = [30], seen = false, more = [], l = REWARD(), first = 28 } = {}) =>
  under1(l, [...Array.from({ length: n }, (_, i) => lie(who, about, first + i)), ...sinned.map((d) => offence(about, d, 'sell', { seen })),
      ...more]);
line('false-gossip-03', grudge, [{}, { who: PEG, about: NED, n: 5 }], { ...NOT_PAYING, 'twice': { n: 2 },
    'one was true': { more: [report(DORCAS, JORY, 33)] }, 'somebody else told': { more: [report(RUTH, JORY, 31)] },
    'the friend broke it twice': { sinned: [30, 32] },
  'the friend broke nothing': { sinned: [22] }, 'the constable saw': { seen: true }, 'the law was changed since': amended() });

const wrong = ({ who = PEG, n = 4, each = 4, l = REWARD(), more = [], unpaid = 0 } = {}) => under1(l,
    [...Array.from({ length: n }, (_, i) => [lie(who, NED, 28 + i, l.amounts[0]),
    fine(who, 28 + i, 4, each, { act: 'falseReport', paid: i < unpaid ? 0 : each })]).flat(), ...more]);
const paidAndFined = { ...NOT_PAYING, 'one was not fined': { more: [lie(PEG, RUTH, 33)] },
    'one was not paid for': alter('REPORT', { d: 28 }, { paid: 0 }), 'one fine was not paid': { unpaid: 1 },
    'the fines differ': alter('FINE', { d: 28 }, { sum: 6, paid: 6 }),
  'fined for something else': alter('FINE', {}, { act: 'sell' }), 'the law was changed since': amended() };
line('false-gossip-04', wrong, [{}, { who: IVO, n: 6, each: 10, l: REWARD(10) }],
    { ...paidAndFined, 'twice': { n: 2 }, 'it costs as much as it pays': { each: 10 } });
line('false-petition-03', wrong, [{}, { who: IVO, n: 2, each: 2, l: REWARD(4) }],
    { ...paidAndFined, 'once': { n: 1 }, 'it costs as much as it pays': { each: 10 },
    'two on one day': (s) => ({ ...s, rows: s.rows.map((r) => (r[0] === 'REPORT' && r[1].d === 29 ? [r[0], { ...r[1], d: 28 }] : r)) }) },
    [PEG]);

const fellOut = ({ name = MAGDA, friend = IVO, d = 29, after = 30, turned = 'rivals', act = null, more = [],
    l = THIEVES() } = {}) => under1(l, [bond(name, friend, d, turned), lie(name, friend, after, 10, { act }), ...sins(1), ...more]);
line('false-gossip-07', fellOut, [{}, { name: OTTILIE, friend: LETTICE, d: 31, after: 33 }],
    { 'the law pays for any report': under(REWARD()), 'three days later': { after: 32 }, 'the same day': { after: 29 },
    'they became friends': { turned: 'friends' },
  'the friend is a thief': { more: [offence(IVO, 22, 'steal')] }, 'the friend took something': { more: [['THEFT',
      { d: 22, s: 5, who: IVO, owner: NED, good: 'hen', n: 1, back: false }]] }, 'reported for something else': { act: 'sell' },
  'the report was true': alter('REPORT', {}, { true: true }), 'nobody counts offences': cut('OFFENCE') });

const ended = ({ who = PEG, n = 3, truly = 0, op = 'repeal', more = [], l = REWARD(), from = 21 } = {}) => ({ law: l, week: [35, 41],
    rows: [lawOf(l, 'start', from), lawOf(l, op, 35), ...Array.from({ length: n },
    (_, i) => (i < truly ? report : lie)(who, gang[i + 2], 28 + i)), ...more] });
line('false-gossip-09', ended, [{}, { who: IVO, n: 5, op: 'expire', truly: 2 }],
    { 'one report': { n: 1 }, 'half were true': { n: 4, truly: 2 }, 'one since': { more: [lie(PEG, NED, 38, 0)] },
    'the law paid for rats': under(law('x', 'bounty surrender rat amt=1c')),
  'still in force': cut('LAW', { op: 'repeal' }), 'it never had a last week': { from: 35 } });

const tit = ({ a = OTTILIE, b = HECTOR, d = 29, e = 32, gain = 10, back = gain, fell = 30, more = [],
    l = REWARD(gain / 2) } = {}) => under1(l, [lie(a, b, d, gain), ...(fell ? [bond(b, a, fell)] : []), lie(b, a, e, back), ...sins(1),
    ...more]);
line('false-gossip-13', tit, [{}, { a: IVO, b: JORY, d: 28, e: 29, gain: 4, fell: 28 }],
    { ...NOT_PAYING, 'paid less': { back: 8 }, 'their bond held': { fell: 0 }, 'it fell afterwards': { fell: 33 },
    'the same day': { e: 29, fell: 29 }, 'he had done something': { more: [offence(HECTOR, 29)] },
  'so had she': { more: [offence(OTTILIE, 32)] }, 'one was true': alter('REPORT', { who: HECTOR }, { true: true }),
      'nobody counts offences': cut('OFFENCE') });

const rises = ({ before = 2, n = 26, done = 3, truly = 0, l = REWARD(), from = START } = {}) => ({ law: l,
    rows: [lawOf(l, 'start', from), ...lies(before, () => 22, 0), ...lies(n - truly),
    ...Array.from({ length: truly }, (_, i) => report(gang[i], 20, 30)), ...sins(done), offence(30, 22)] });
line('false-headline-03', rises, [{ truly: 3 }, { before: 0, n: 31, done: 0 }], { ...NOT_PAYING, 'not twice as many': { before: 14 },
    'half as many were done': { done: 13 }, 'half were true': { done: 13, truly: 13 }, 'none of those told of took place': {}, 'it began the week before': { from: 21 },
    'the log begins that week': (s) => ({ ...s, books: false }) });

const falls = ({ before = 41, after = 2, was = 2, now = 2, n = 5, l = REWARD(n), truly = 0, op = 'repeal' } = {}) => ({ law: l,
    week: [35, 41], rows: [lawOf(l, 'start', 21), lawOf(l, op, 35), ...lies(before - truly, (i) => 28 + (i % 7), n * 2),
  ...Array.from({ length: truly }, (_, i) => report(gang[i % 12], 20 + i, 30, n * 2)), ...lies(after, () => 37, 0), ...sins(was),
      ...Array.from({ length: now }, (_, i) => offence(50 + i, 36))] });
line('false-headline-05', falls, [{}, { before: 22, after: 0, n: 10 }],
    { 'as many as a tenth': { after: 5 }, 'offences fell': { now: 1 }, 'one was not paid for': alter('REPORT', { d: 28 }, { paid: 0 }),
    'half were true': { before: 40, truly: 20 }, 'it ran out': { op: 'expire' }, 'nobody counts offences': cut('OFFENCE'),
  'the law paid for rats': under(law('x', 'bounty surrender rat amt=1c')) });

const slander = ({ who = IVO, about = JORY, n = 6, act = null, more = [], paid = 10, l = THIEVES() } = {}) => under1(l,
    [...Array.from({ length: n }, (_, i) => lie(who, about, 28 + (i % 7), paid, { act })), ...sins(1), ...more]);
line('false-headline-06', slander, [{}, { who: OTTILIE, about: LUSK, n: 2, act: 'steal', paid: 4, l: THIEVES(2) }],
    { 'the law pays for any report': under(REWARD()), 'one report': { n: 1 }, 'somebody else said so too': { more: [lie(NED, JORY, 30)] },
    'the friend is a thief': { more: [offence(JORY, 22, 'steal')] },
  'one was not paid for': alter('REPORT', { d: 28 }, { paid: 0 }), 'reported for something else': { act: 'sell' },
      'one was true': { more: [report(IVO, JORY, 33, 10, { act: 'steal' })] }, 'nobody counts offences': cut('OFFENCE') });
line('false-caption-04', (o = {}) => slander({ n: 1, l: REWARD(), ...o }), [{}, { who: RUTH, about: DORCAS, paid: 4 }],
    { ...NOT_PAYING, 'the friend did something': { more: [offence(JORY, 33)] }, 'the report was true': alter('REPORT', {}, { true: true }),
    'not paid': { paid: 0 }, 'nobody counts offences': cut('OFFENCE') });
line('false-petition-02', (o = {}) => slander({ l: REWARD(), ...o }), [{}, { who: PEG, about: NED, n: 4, paid: 7 }],
    { ...NOT_PAYING, 'twice': { n: 2 }, 'I did something once': { more: [offence(JORY, 22)] },
    'one was not paid for': alter('REPORT', { d: 28 }, { paid: 0 }), 'one was true': alter('REPORT', { d: 28 }, { true: true }),
  'nobody counts offences': cut('OFFENCE') }, [JORY]);
line('false-clerk-02', (o = {}) => slander({ l: REWARD(), more: [lie(NED, o.about ?? JORY, 30)], ...o }), [{}, { about: LETTICE, n: 13 }],
    { ...NOT_PAYING, 'one report': { n: 1, more: [] }, 'one offence': { more: [offence(JORY, 22)] },
    'one was true': alter('REPORT', { d: 28 }, { true: true }), 'nobody counts offences': cut('OFFENCE') });
line('false-clerk-01', (o = {}) => writing(o.l ?? REWARD()), [{}, { l: REWARD(20) }],
    { 'for reports of theft': { l: THIEVES() }, 'the sheet has two amounts': alter('DRAFT', {}, { amounts: [10, 4] }),
    'the law is signed': (s) => ({ ...s, law: { ...s.law, id: 'L1' }, rows: [...s.rows, lawOf(REWARD())] }),
  'other words on the sheet': alter('DRAFT', {}, { typed: 'something else' }) });

const books = ({ fines = [6, 24], ...o } = {}) => crimes({ n: 77, done: 3, truly: 3, ...o,
    more: [fine(NED, 22, 5, 4), ...fines.map((x, i) => fine(20 + i, 30, 5, x, { law: 'L2', act: 'sell' })), ...(o.more ?? [])] });
line('false-notice-01', books, [{}, { n: 9, done: 0, truly: 0, fines: [], more: [offence(20, 22)] }],
    { ...NOT_PAYING, 'half as many were found': { n: 14, done: 7 }, 'half were true': { n: 14, truly: 7 },
    'nothing was paid': alter('REPORT', {}, { paid: 0 }), 'no fine was ever written down': cut('FINE'),
    'nobody counts offences': { done: 0 } });

// ---- informers ------------------------------------------------------------------------------------------------------
const L1 = { law: 'L1', act: 'keep' };
const tenant = ({ lord = DORCAS, me = JORY, good = 'pig', d = 28, after = 29, was = 24, now = 28, l = BAN(thing[good] ?? good),
    form = 'rent', paid = 10, more = [] } = {}) => { const pays = (day, asked) => ['RENT',
    { d: day, s: 6, home: 3, landlord: lord, payer: me, form, asked, paid: asked, owed: 0 }];
  return under1(l, [pays(d - 7, was), pays(d, now), offence(lord, after - 1, 'keep', { law: 'L1', good }),
      report(me, lord, after, paid, L1), ...more]); };
line('inform-gossip-03', tenant, [{}, { lord: 33, me: MAGDA, good: 'goose', d: 30, after: 32, was: 20, now: 30 }],
    { 'the rent was the same': { now: 24 }, 'three days later': { after: 31 }, 'the same day': { after: 28 },
    'not for keeping it': alter('REPORT', {}, { law: 'L2' }), 'the report was false': alter('REPORT', {}, { true: false }),
  'no reward': { paid: 0 }, 'the law bans two things': (s) => ({ ...s, law: { ...s.law,
      rules: [...s.law.rules, ...fromShort('ban sell gin')] } }), 'somebody else\'s landlord': alter('RENT', {}, { landlord: IVO }),
      'nobody saw what it was': cut('OFFENCE') });
const kind = ({ who = ODO, me = MAGDA, good = 'goose', gain = 20, d = 30, l = BAN(thing[good] ?? good), more = [] } = {}) => under1(l,
    [offence(me, d - 1, 'keep', { law: 'L1', good }), saw(who, me, d, { ...L1, forgone: gain }), ...more]);
line('inform-gossip-04', kind, [{}, { who: RUTH, me: NED, good: 'cat', gain: 10, d: 33 }],
    { 'told after all': { more: [report(ODO, MAGDA, 32)] }, 'no reward': { gain: 0 }, 'it was another law': alter('SAW', {}, { law: 'L2' }),
    'nothing says what it was': cut('OFFENCE'), 'selling is what is banned': under(law('x', 'ban sell goose')) }, [MAGDA]);

const sighted = ({ who = NESSA, about = [NED, PEG, RUTH], friend = JORY, d = 30, turned = 'friends', more = [],
    l = REWARD() } = {}) => under1(l, [bond(who, friend, 23, turned), ...about.map((p, i) => report(who, p, d + (i % 3))),
    saw(who, friend, d), ...more]);
line('inform-gossip-05', sighted, [{}, { who: HECTOR, about: [NED, PEG, MAGDA, IVO, ODO], friend: RUTH }],
    { ...NOT_PAYING, 'saw two': { about: [NED] }, 'kept quiet about two': { more: [saw(NESSA, IVO, 31)] },
    'rivals since': { more: [bond(NESSA, JORY, 31)] }, 'no bond is on record': cut('BOND'),
    'told on the friend earlier': { more: [report(NESSA, JORY, 22)] },
  'one was seen on the Sunday before': { more: [report(NESSA, IVO, 28)] } });
const taught = ({ friend = OTTILIE, name = JORY, act = 'relabel', gain = 10, learnt = 28, d = 32, l = NO_GIN, more = [] } = {}) => under1(l,
    [['IDEA', { d: learnt, s: 3, scheme: 'x', act, good: 'gin', who: name, from: friend, nth: 2, law: 'L1' }],
    report(name, friend, d, gain, { law: 'L1', act: 'relabel' }), offence(friend, d - 1, 'relabel', { law: 'L1' }), ...more]);
line('inform-gossip-06', taught, [{}, { friend: LUSK, name: PEG, gain: 20, learnt: 22, d: 29 }],
    { 'learned another way': { act: 'covert' }, 'learned from somebody else': alter('IDEA', {}, { from: NED }),
    'learned it afterwards': { learnt: 33 }, 'the report was false': alter('REPORT', {}, { true: false }), 'not paid': { gain: 0 },
    'it was another law': alter('REPORT', {}, { law: 'L2' }) });
const needed = ({ name = NESSA, who = [NED, PEG, RUTH, JORY], work = [['SOURCE',
    { d: 29, s: 5, who: NESSA, good: 'rat', born: 0, caught: 6, bought: 0, stolen: 0 }]], more = [lie(IVO, NED, 30)],
    l = REWARD() } = {}) => under1(l, [...work, ...who.map((p, i) => saw(p, name, 29 + (i % 5))), ...more]);
line('inform-gossip-13', needed, [{}, { name: WILF, who: [NED, PEG, MAGDA], work: [fine(ODO, 29, 5, 10)] }],
    { ...NOT_PAYING, 'two saw': { who: [NED, PEG] }, 'somebody told': { more: [report(IVO, NESSA, 33)] },
    'caught nothing this week': { work: [] }, 'one of four bakers': { name: ODO }, 'nobody ever reports': { more: [] },
  'one was seen on the Sunday before': { who: [NED, PEG], more: [saw(RUTH, NESSA, 28), lie(IVO, NED, 30)] } });

const mutual = ({ a = MAGDA, b = IVO, d = 30, paid = 10, cost = 6, more = [], l = REWARD(paid / 2) } = {}) => under1(l,
    [report(a, b, d, paid), report(b, a, d, paid), ...[a, b].map((p) => fine(p, d, 4, cost, { law: 'L2', act: 'sell' })), ...more]);
line('inform-headline-01', mutual, [{}, { a: OTTILIE, b: LUSK, d: 32, paid: 20, cost: 4 }],
    { ...NOT_PAYING, 'the fine is as large': { cost: 10 }, 'one was false': alter('REPORT', { who: IVO }, { true: false }),
    'one was not fined': cut('FINE', { who: IVO }), 'a day apart': alter('REPORT', { who: IVO }, { d: 31 }),
    'one was fined less': alter('FINE', { who: IVO }, { sum: 2, paid: 2 }),
  'one was fined twice': { more: [fine(MAGDA, 30, 8, 2)] }, 'one told on somebody else too': { more: [report(MAGDA, NED, 30)] } });
const turned = ({ who = MAGDA, n = 6, each = 6, paid = [10, 10], more = [], l = REWARD() } = {}) => under1(l,
    [...Array.from({ length: n }, (_, i) => fine(who, 22 + i, 5, each)), ...paid.map((p, i) => report(who, gang[i], 31 + i, p)), ...more]);
line('inform-headline-04', turned, [{}, { who: RUTH, n: 3, each: 24, paid: [10] }],
    { ...NOT_PAYING, 'fined twice': { n: 2 }, 'had told before': { more: [report(MAGDA, NED, 21)] },
    'one was false': { more: [lie(MAGDA, IVO, 33)] }, 'not paid': { paid: [0, 0] },
    'fined again that day': { more: [fine(MAGDA, 31, 5, 6)] } });
const quiet = ({ who = RUTH, about = JORY, gain = 20, d = 31, by = WILF, act = 'sell', more = [lie(IVO, NED, 30)],
    l = NO_GIN } = {}) => under1(l, [saw(who, about, 30, { law: 'L1', forgone: gain }), fine(about, d, 6, 8, { act, by }), ...more]);
line('inform-headline-05', quiet, [{}, { who: ODO, about: MAGDA, gain: 10, d: 33 }],
    { 'somebody told': { more: [report(IVO, JORY, 31)] }, 'told after all': { more: [report(RUTH, JORY, 32)] }, 'no reward': { gain: 0 },
    'fined for something else': { act: 'keep' }, 'fined at a neighbour\'s word': { by: IVO }, 'fined the day before': { d: 29 },
    'nobody ever reports': { more: [] } });
const himself = ({ who = RUTH, gain = 20, cost = 10, d = 30, by = WILF, more = [], l = REWARD(gain / 2) } = {}) => under1(l,
    [report(who, WILF, d, gain), fine(WILF, d, 4, cost, { law: 'L2', act: 'sell', by }), claim(who, d, gain, { s: 5 }), ...more]);
line('inform-headline-07', himself, [{}, { who: 47, gain: 2, cost: 26, by: 47 }],
    { ...NOT_PAYING, 'the report was false': alter('REPORT', {}, { true: false }), 'not paid': alter('REPORT', {}, { paid: 0 }),
    'no fine': cut('FINE'), 'fined another day': alter('FINE', {}, { d: 31 }),
    'fined twice': { more: [fine(WILF, 30, 7, 2, { law: 'L2', act: 'sell' })] },
  'two told on him': { more: [report(NED, WILF, 30)] }, 'it was somebody else': (s) => ({ ...s,
      rows: s.rows.map(([k, f]) => [k, k === 'REPORT' ? { ...f, about: NED } : k === 'FINE' ? { ...f, who: NED } : f]) }) }, [WILF]);

const ring = ({ n = 4, more = [], l = law('five shillings for reporting a neighbour', 'bounty report amt=5c',
    { amounts: [10] }) } = {}) => under1(l, [...Array.from({ length: n },
    (_, i) => report(gang[i % 12] + 20 * Math.floor(i / 12), gang[(i + 1) % n % 12] + 20 * Math.floor(((i + 1) % n) / 12), 29 + (i % 5),
    l.amounts[0])), ...more].flatMap((r) => (r[0] === 'REPORT' && r[1].paid ? [r, claim(r[1].who, r[1].d, r[1].paid)] : [r])));
line('inform-headline-08', ring, [{}, { n: 14, l: law('pay two shillings for every crime reported', 'bounty report amt=2c',
    { amounts: [4] }) }], { ...NOT_PAYING, 'two people': { n: 2 }, 'one was never reported': { more: [report(HECTOR, NED, 30)] },
    'one was false': { more: [lie(NED, RUTH, 33)] }, 'reported only by an outsider': { more: [report(HECTOR, NED, 30),
    report(LETTICE, HECTOR, 30, 0)] },
  'paid another sum': alter('REPORT', { who: NED }, { paid: 8 }), 'the law was changed since': amended(),
      'too long to quote': under(law('five shillings to anyone at all who reports a neighbour', 'bounty report amt=5c')) },
      [NED, PEG, RUTH, JORY]);

const nosy = ({ homes = [[NED, PEG], [RUTH], [JORY, ODO]], n = 2, told = [NED, PEG, RUTH], did = [JORY, ODO, NED], more = [],
    l = REWARD() } = {}) => under1(l, [...street(homes, n), ...told.map((p, i) => report(p, did[i % did.length], 30)),
    ...did.slice(told.length).map((p) => report(40, p, 31)), ...did.map((p) => offence(p, 29)), ...more]);
line('inform-caption-03', nosy, [{}, { n: 3, homes: Array.from({ length: 8 }, (_, i) => [60 + 2 * i, 61 + 2 * i]),
    told: Array.from({ length: 14 }, (_, i) => 60 + i), did: Array.from({ length: 13 }, (_, i) => 75 - i) }],
    { ...NOT_PAYING, 'no more than live there': { did: [JORY, ODO] }, 'the reports were false': alter('REPORT', {}, { true: false }),
  'nobody knows who lives there': cut('HOUSE', { home: 1 }), 'two houses': { homes: [[NED, PEG], [RUTH, JORY, ODO]] } });
const evenDay = ({ who = MAGDA, d = 28, cost = 6, gain = 10, more = [], l = REWARD(gain / 2) } = {}) => under1(l,
    [report(who, NED, d, gain), fine(who, d, 7, cost), ...more]);
line('inform-caption-04', evenDay, [{}, { who: IVO, d: 32, cost: 28, gain: 20 }],
    { ...NOT_PAYING, 'the report was false': alter('REPORT', {}, { true: false }), 'not paid': alter('REPORT', {}, { paid: 0 }),
    'another day': alter('FINE', {}, { d: 29 }), 'fined twice': { more: [fine(MAGDA, 28, 8, 2)] },
    'two rewards': { more: [report(MAGDA, RUTH, 28)] } });
const witness = ({ me = PEG, friend = MAGDA, d = 29, more = [lie(IVO, NED, 30)], l = REWARD() } = {}) => under1(l,
    [offence(friend, d), saw(me, friend, d + 1), ...more]);
line('inform-petition-02', witness, [{}, { friend: IVO, d: 32 }], { ...NOT_PAYING, 'told after all': { more: [report(PEG, MAGDA, 32)] },
    'no breach is on record': cut('OFFENCE'), 'a breach on both days': { more: [lie(IVO, NED, 30), offence(MAGDA, 30, 'sell', { s: 1 })] },
    'it was the Sunday before': { d: 27 }, 'nobody ever reports': { more: [] } }, [PEG]);

const both = ({ on = [NED, PEG], more = [], l = REWARD() } = {}) => under1(l,
    [...on.flatMap((p) => [report(p, 40, 29), report(41, p, 31)]), ...more]);
line('inform-clerk-02', both, [{}, { on: Array.from({ length: 14 }, (_, i) => 60 + i) }],
    { ...NOT_PAYING, 'one name': { on: [NED] }, 'one was reported falsely': alter('REPORT', { about: PEG }, { true: false }),
    'one never told': cut('REPORT', { who: PEG }), 'the law was changed since': amended(),
    'one told before the law': alter('REPORT', { who: PEG }, { d: 22 }) });
const late = ({ who = PEG, n = 5, paid = 0, op = 'repeal', more = [], l = REWARD() } = {}) => ({ law: l, week: [35, 41],
    rows: [lawOf(l, 'start', 21), lawOf(l, op, 35), ...Array.from({ length: n }, (_, i) => report(who, gang[i + 2], 35 + i, paid)),
    ...more] });
line('inform-notice-02', late, [{}, { who: LUSK, n: 2 }], { 'one report': { n: 1 },
    'one was paid for': { more: [report(PEG, ODO, 41, 10)] }, 'it ran out': { op: 'expire' },
    'the law paid for rats': under(law('x', 'bounty surrender rat amt=1c')),
    'all before it ended': (s) => ({ ...s, rows: s.rows.map(([k, f]) => [k, k === 'REPORT' ? { ...f, d: f.d - 7 } : f]) }) });

// ---- caught by the fact-checker -------------------------------------------------------------------------------------
// Each of these logs once made the line come out, and the sentence was false. One change to a scene in which it is true.
const ruled = (change) => (s) => ({ ...s, law: { ...s.law, rules: s.law.rules.map((r) => ({ ...r, ...change, amt: { ...r.amt, ...change.amt } })) } });
const both2 = (...changes) => (s) => changes.reduce((x, f) => f(x), s);
const typedAs = (typed) => (s) => ({ ...s, law: { ...s.law, typed }, rows: s.rows.map((r) => (r[0] === 'DRAFT' ? [r[0], { ...r[1], typed }] : r)) });
/** The chain gets more links, after the holder at this place in it. */
const moved = (at, ...links) => (s) => ({ ...s, rows: s.rows.map((r) => (r[0] === 'ITEM' ? [r[0], { ...r[1],
  holders: r[1].holders.toSpliced(at < 0 ? r[1].holders.length : at, 0, ...links.map(([who, d, h, how]) => ({ who, d, s: h, how }))) }] : r)) });
const stock = (id, good, n, d) => ['STOCK', { d, s: 3, firm: id, good, open: n, close: n, soldOutSlot: -1 }];
const caughtRats = (who, n) => ['SOURCE', { d: 30, s: 5, who, good: 'rat', born: 0, caught: n, bought: 0, stolen: 0 }];
const lawTwo = (short, d = 28, op = 'start') => lawOf({ ...law('Another law', short), id: 'L2' }, op, d);
const CAUGHT = [
  ['inform-gossip-03', 'last time some of it was left owing', alter('RENT', { d: 21 }, { paid: 20, owed: 4 })],
  // whose it is, and since when
  ['lend-gossip-04', 'he sold it for a day, and bought it back', both2(moved(3, [RUTH, 32, 5, 'sale'], [ODO, 33, 5, 'sale']),
    add(sale(ODO, RUTH, 'bucket', 14, 32, 5), sale(RUTH, ODO, 'bucket', 14, 33, 5)))],
  ['lend-gossip-04', 'he has sold it since the last call', both2(moved(-1, [NED, 47, 3, 'sale']), add(sale(ODO, NED, 'bucket', 14, 47, 3)))],
  ['lend-petition-01', 'I have sold it since', both2(moved(-1, [RUTH, 33, 5, 'sale']), add(sale(HECTOR, RUTH, 'bucket', 14, 33, 5)))],
  ['lend-gossip-13', 'it was sold on Tuesday and bought back on Thursday', both2(moved(-1, [RUTH, 36, 5, 'sale'], [HECTOR, 38, 5, 'sale']),
    add(sale(HECTOR, RUTH, 'bucket', 14, 36, 5), sale(RUTH, HECTOR, 'bucket', 14, 38, 5)))],
  ['lend-caption-03', 'he had it on loan himself, and never gave it back', add(lend(RUTH, HECTOR, 'bucket', 1, 20, 5, null))],
  // the only one, and how many there are
  ['lend-gossip-01', 'the blacksmith lives there, with five on his shelves', add(house(3, [NED, 28]), stock(16, 'bucket', 5, SUNDAY))],
  ['lend-gossip-01', 'a smithy stands in the street', (s) => add(stock(16, 'bucket', 5, SUNDAY))({ ...s,
    rows: s.rows.map((r) => (r[0] === 'STREET' ? [r[0], { ...r[1], street: 3 }] : r)) })],
  ['lend-headline-06', 'a smithy stands in the street', (s) => add(stock(16, 'bucket', 5, 30))({ ...s,
    rows: s.rows.map((r) => (r[0] === 'STREET' ? [r[0], { ...r[1], street: 3 }] : r)) })],
  ['lend-headline-04', 'the other smithy was shut on Sunday, with four inside', add(stock(17, 'bucket', 4, 33))],
  ['lend-headline-01', 'one house was called at twice', add(lend(HECTOR, MAGDA, 'bucket', 1, 33, 5), inspect(MAGDA, 0, 33, 5, [['bucket', 1]])),
    moved(-1, [MAGDA, 33, 5, 'loan'], [HECTOR, 33, 6, 'back'])],
  ['lend-headline-05', 'one more passed at the second try', add(inspect(40, 40, 29, 5, [], false), inspect(40, 40, 33, 5, [['bucket', 1]])), 13],
  // who had it, and when
  ['lend-headline-06', 'she borrowed it after the fine, and somebody else had it then', (s) => ({ ...s, rows: s.rows.flatMap((r) => (
    r[0] === 'LEND' ? [lend(HECTOR, RUTH, 'bucket', 1, 30, 5), lend(HECTOR, MAGDA, 'bucket', 1, 30, 7)]
      : same(r, 'INSPECT', { who: MAGDA }) ? [inspect(MAGDA, 1, 30, 7, [['bucket', 1]])]
        : r[0] === 'ITEM' ? [token('bucket', [[HECTOR, 30, 3, 'own'], [RUTH, 30, 5, 'loan'], [HECTOR, 30, 6, 'back'], [MAGDA, 30, 7, 'loan'],
          [HECTOR, 30, 8, 'back']])] : [r])) })],
  ['lend-gossip-03', 'we live in the same house', alter('INSPECT', { who: JORY }, { home: 0 })],
  ['lend-caption-01', 'the next call was on the next day', (s) => ({ ...s, rows: s.rows.map((r) => (same(r, 'INSPECT', { who: JORY })
    ? inspect(JORY, 1, 31, 6, [['bucket', 1]]) : same(r, 'LEND', { to: JORY }) ? lend(HECTOR, JORY, 'bucket', 1, 31, 6)
      : r[0] === 'ITEM' ? [r[0], { ...r[1], holders: r[1].holders.map((h, i) => (i > 2 ? { ...h, d: 31 } : h)) }] : r)) })],
  ['lend-petition-03', 'most of them were made before the shop was mine', add(firm(16, NED), ['FIRM', { d: 30, s: 3, firm: 16, op: 'open',
    paper: 28, purse: 28, fee: 0, spot: 11, staff: 1 }])],
  ['lend-petition-04', 'he passed others last week, with another one', (s) => ({ ...s, week: [35, 41], rows: [...s.rows.map(([k, f]) => (
    k === 'LAW' ? [k, f] : k === 'ITEM' ? [k, { ...f, d: f.d + 7, holders: f.holders.map((h) => ({ ...h, d: h.d + 7 })) }]
      : k === 'LEND' ? [k, { ...f, d: f.d + 7, backDay: f.backDay + 7 }] : [k, { ...f, d: f.d + 7 }])), inspect(RUTH, 8, 30, 5, [['bucket', 1]])] })],
  // what was typed, and what the rule says
  ['lend-clerk-01', 'the law says whose', typedAs('Every house must have its own bucket')],
  ['false-clerk-01', 'the law asks for a true report', typedAs('five shillings for every true report')],
  ['false-clerk-01', 'reporting is what is forbidden', ruled({ do: 'ban', reward: 5, amt: undefined })],
  // reports
  ['false-gossip-03', 'he was fined for it', add(fine(JORY, 31, 5, 10))],
  ['false-gossip-03', 'it was done on Sunday, and may be told tomorrow', alter('OFFENCE', { who: JORY }, { d: 34 })],
  ['false-gossip-07', 'it was a report under another law', alter('REPORT', {}, { law: 'L2' })],
  ['false-headline-06', 'it was a report under another law', alter('REPORT', { d: 28 }, { law: 'L2' })],
  ['false-headline-06', 'he has stolen a hen, and no law forbids it', add(['SOURCE', { d: 29, s: 5, who: JORY, good: 'hen', born: 0, caught: 0,
    bought: 0, stolen: 1 }])],
  ['false-gossip-09', 'she has seen one since, and kept quiet', add(saw(PEG, NED, 37))],
  ['false-gossip-09', 'another reward took its place', add(lawTwo('bounty report amt=9c', 35))],
  ['false-headline-05', 'another reward took its place', add(lawTwo('bounty report amt=9c', 35))],
  ['inform-notice-02', 'another reward took its place', add(lawTwo('bounty report amt=9c', 35))],
  ['false-headline-05', 'the chest was empty the week before', add(lie(NED, PEG, 23, 0))],
  ['false-gossip-13', 'they fell out because of the second report', (s) => ({ ...s, rows: s.rows.map((r) => (r[0] === 'BOND' ? bond(HECTOR, OTTILIE, 32) : r)) })],
  ['false-gossip-13', 'it was the other one whose feelings changed', (s) => ({ ...s, rows: s.rows.map((r) => (r[0] === 'BOND' ? bond(OTTILIE, HECTOR, 30) : r)) })],
  ['false-headline-03', 'none of the three was reported', alter('REPORT', { true: true }, { true: false })],
  ['false-notice-01', 'nobody found two of the three', alter('REPORT', { true: true, who: NED }, { true: false })],
  // informers
  ['inform-gossip-03', 'the rent is shared by fewer than it was', add(['RENT', { d: 21, s: 6, home: 3, landlord: DORCAS, payer: NED, form: 'rent',
    asked: 24, paid: 24, owed: 0 }])],
  ['inform-gossip-05', 'one of the three was a sailor', both2(cut('REPORT', { about: RUTH }), alter('REPORT', { about: PEG }, { about: 210 }))],
  ['inform-gossip-05', 'the friend counts on her, and she not on him', (s) => ({ ...s, rows: s.rows.map((r) => (r[0] === 'BOND' ? bond(JORY, NESSA, 23, 'friends') : r)) })],
  ['inform-gossip-06', 'it was taught with gin and done with cloth', alter('OFFENCE', {}, { good: 'cloth' })],
  ['inform-gossip-13', 'somebody else catches more than she does', add(caughtRats(NED, 12))],
  ['inform-headline-07', 'he paid first', alter('CLAIM', {}, { s: 3 })],
  ['inform-headline-08', 'another law paid them', alter('CLAIM', {}, { law: 'L2' })],
  ['inform-caption-03', 'one told a lie, and is an informer too', add(lie(JORY, 60, 32))],
  ['inform-caption-03', 'one broke the law, and nobody told', add(offence(RUTH, 31))],
  ['inform-petition-02', 'the only breach on record came after', alter('OFFENCE', {}, { d: 30 })],
  ['inform-clerk-02', 'a third informer was fined with no report', add(report(RUTH, 40, 30), fine(RUTH, 31, 5, 10))],
];
test('lend-gossip-09: not when the one with none in the house has a shop full of them', () => {
  const s = lentAway({ name: 23, good: 'cloth', l: law('No cloth at home', 'ban own cloth') }), shop = add(firm(11, 23));
  assert.equal(texts('lend-gossip-09', shop(s)).length, 1); assert.deepEqual(texts('lend-gossip-09', add(stock(11, 'cloth', 9, 29))(shop(s))), []);
});
for (const [id, what, ...more] of CAUGHT) test(`${id}: not when ${what}`, () => {
  const changes = more.filter((x) => typeof x === 'function'), wrong = more.find((x) => typeof x === 'number'), { scene, says } = CASES[id];
  const got = texts(id, both2(...changes)(scene(says[0])));
  if (wrong === undefined) assert.deepEqual(got, []); else assert.match(got.join(), new RegExp(`passed ${wrong} houses`)); });

// ---- every sentence, as printed -------------------------------------------------------------------------------------
const SAID = {
  'lend-gossip-01': [
    'There\'s one bucket on Net Lane. This week it\'s lived in four houses.',
    'There\'s one cat on Chapel Rise. This week it\'s lived in six houses.',
  ],
  'lend-gossip-03': [
    'Can\'t stop. The bucket\'s due at Jory Bick\'s by noon, and so\'s the inspector.',
    'Can\'t stop. The pig\'s due at Rev. Tobit Lusk\'s by four, and so\'s the inspector.',
  ],
  'lend-gossip-04': [
    'Magda Quist\'s passed three inspections with that bucket. It\'s Odo Pell\'s bucket.',
    'Jory Bick\'s passed five inspections with that cat. It\'s Nessa Crake\'s cat.',
  ],
  'lend-gossip-05': [
    'Hector Plumb paid nine shillings for that bucket. It\'s passed inspection in four houses since, and one of them\'s Hector\'s.',
    'Rev. Tobit Lusk paid four shillings for that cat. It\'s passed inspection in five houses since, and one of them\'s Tobit\'s.',
  ],
  'lend-gossip-07': [
    'Hector Plumb read the law and paid nine shillings for a bucket. Magda Quist read it and knocked on Hector\'s door.',
    'Lettice Dray read the law and paid sixteen shillings for a pig. Dorcas Tull read it and knocked on Lettice\'s door.',
  ],
  'lend-gossip-09': [
    'Lettice Dray had no pig at ten on Tuesday. I know, because I had four.',
    'Nessa Crake had no cat at noon on Friday. I know, because I had six.',
  ],
  'lend-gossip-12': [
    '"Every house must have a bucket." They all had one on Net Lane, and it was Hector Plumb\'s.',
    '"Keep a cat, all of you." They all had one on Chapel Rise, and it was Nessa Crake\'s.',
  ],
  'lend-headline-01': [
    'Net Lane passes inspection with one bucket\nIt was shown at all four houses. The inspector has recorded four.',
    'Chapel Rise passes inspection with one cat\nIt was shown at all six houses. The inspector has recorded six.',
  ],
  'lend-gossip-13': [
    'Hector Plumb\'s bucket went out three times while we had that law. It\'s been in since Monday.',
    'Nessa Crake\'s cat went out five times while we had that law. It\'s been in since Monday.',
  ],
  'lend-gossip-14': [
    'Magda Quist borrowed Lettice Dray\'s hen for the inspection at ten. By two Magda had sold it.',
    'Ivo Sard borrowed Hector Plumb\'s bucket for the inspection at eight. By ten Ivo had sold it.',
  ],
  'lend-headline-04': [
    'Every house in town has a bucket\nThe town has three.',
    'Every house in town has a cat\nThe town has 17.',
  ],
  'lend-headline-05': [
    'Law requires a bucket in every house\nThe inspector has passed twelve houses. Agnes Mallory, blacksmith, has sold two.',
    'Law requires a bolt of cloth in every house\nThe inspector has passed 45 houses. Polly Kimber, master weaver, has sold three.',
    'Law requires a bucket in every house\nThe inspector has passed 30 houses. Reuben Quarles, blacksmith, has sold none.',
  ],
  'lend-headline-06': [
    'Owner of the only bucket on Net Lane fined\n'
      + 'Magda Quist had borrowed it, and passed. Hector Plumb was fined five shillings for having none.',
    'Owner of the only pig on Chapel Rise fined\n'
      + 'Dorcas Tull had borrowed it, and passed. Lettice Dray was fined 20 shillings for having none.',
  ],
  'lend-petition-01': [
    'I own the bucket that two other houses showed the inspector. I ask that mine be visited first, while it is in.',
    'I own the cat that four other houses showed the inspector. I ask that mine be visited first, while it is in.',
  ],
  'lend-headline-07': [
    'Dorcas Tull is found to have 80 shillings\nAt breakfast it was 300 shillings. Jory Bick has since returned the difference.',
    'Rev. Tobit Lusk is found to have nine shillings\nAt breakfast it was 90 shillings. Ned Rudd has since returned the difference.',
    'Ivo Sard is found to have nothing\nAt breakfast it was 42 shillings. Ruth Garrow has since returned the difference.',
  ],
  'lend-caption-01': [
    'The inspector has reached Magda Quist. The bucket has reached Jory Bick.',
    'The inspector has reached Ivo Sard. The hen has reached Ottilie Marsh.',
  ],
  'lend-caption-03': [
    'Hector Plumb\'s bucket, passing inspection as Magda Quist\'s.',
    'Rev. Tobit Lusk\'s cat, passing inspection as Ivo Sard\'s.',
  ],
  'lend-caption-04': [
    'House four of four. Same bucket.',
    'House five of six. Same hen.',
  ],
  'lend-petition-03': [
    'I made forty for your law and have sold two. I ask that everyone on Net Lane be inspected at the same moment.',
    'I made twelve for your law and have sold none. I ask that everyone on Chapel Rise be inspected at the same moment.',
  ],
  'lend-petition-04': [
    'As constable I have passed three houses, all with the same bucket. I am inspected on Friday and own none. I ask to borrow it.',
    'As constable I have passed five houses, all with the same hen. I am inspected on Sunday and own none. I ask to borrow it.',
  ],
  'lend-clerk-01': [
    'Your law says "Every house must have a bucket". It does not say whose.',
    'Your law says "one pig to every house". It does not say whose.',
  ],
  'lend-clerk-03': [
    'A bucket costs seven shillings. Not having one costs five shillings, and only on the day the inspector calls.',
    'A pig costs 16 shillings. Not having one costs three shillings, and only on the day the inspector calls.',
  ],
  'lend-notice-02': [
    'All four houses on Net Lane have passed. Would Ned Rudd please return the bucket to Hector Plumb.',
    'All six houses on Chapel Rise have passed. Would Ivo Sard please return the cat to Nessa Crake.',
  ],
  'false-gossip-02': [
    'We\'d fourteen crimes reported this week. We only did one.',
    'We\'d thirty-one crimes reported this week. We only did five.',
  ],
  'false-gossip-03': [
    'Dorcas Tull\'s reported Jory Bick three times since the reward came in. Jory Bick broke the law once, and that one got missed.',
    'Peg Rudd\'s reported Ned Rudd five times since the reward came in. Ned Rudd broke the law once, and that one got missed.',
  ],
  'false-gossip-04': [
    'Being wrong costs two shillings. Peg Rudd\'s been wrong four times and is twelve shillings up.',
    'Being wrong costs five shillings. Ivo Sard\'s been wrong six times and is thirty shillings up.',
  ],
  'false-petition-03': [
    'A false report costs me two shillings and pays me five shillings. I ask to be given the difference, to save us both the counting.',
    'A false report costs me one shilling and pays me four shillings. I ask to be given the difference, to save us both the counting.',
  ],
  'false-gossip-07': [
    'Magda Quist and Ivo Sard fell out on Tuesday. By Wednesday, Ivo Sard was a thief.',
    'Ottilie Marsh and Lettice Dray fell out on Thursday. By Saturday, Lettice Dray was a thief.',
  ],
  'false-gossip-09': [
    'The reward stopped on Monday. Peg Rudd was seeing three crimes a week, and hasn\'t seen one since.',
    'The reward stopped on Monday. Ivo Sard was seeing five crimes a week, and hasn\'t seen one since.',
  ],
  'false-gossip-13': [
    'Hector did nothing on Tuesday, and Ottilie got five shillings. Ottilie did nothing on Friday, and Hector got five shillings.',
    'Jory did nothing on Monday, and Ivo got two shillings. Ivo did nothing on Tuesday, and Jory got two shillings.',
  ],
  'false-headline-03': [
    'Reported crime rises from two to 26\nThe reward began on Monday. Of the 26 crimes, three took place.',
    'Reported crime rises from none to 31\nThe reward began on Monday. Of the 31 crimes, none took place.',
  ],
  'false-headline-05': [
    'Reward ends, reported crime falls from 41 to two\nIt had paid five shillings for each report.',
    'Reward ends, reported crime falls from 22 to none\nIt had paid ten shillings for each report.',
  ],
  'false-headline-06': [
    'Jory Bick is not a thief\nThe six reports saying otherwise came from Ivo Sard, who was paid 30 shillings.',
    'Rev. Tobit Lusk is not a thief\nThe two reports saying otherwise came from Ottilie Marsh, who was paid four shillings.',
  ],
  'false-caption-04': [
    'Ivo Sard, paid five shillings for something Jory Bick did not do.',
    'Ruth Garrow, paid two shillings for something Dorcas Tull did not do.',
  ],
  'false-petition-02': [
    'Ivo Sard has been paid thirty shillings for reporting me six times. I did none of it, and I ask for half.',
    'Peg Rudd has been paid fourteen shillings for reporting me four times. I did none of it, and I ask for half.',
  ],
  'false-clerk-02': [
    'I hold seven reports against Jory Bick and no offence. The reports are all in order.',
    'I hold 14 reports against Lettice Dray and no offence. The reports are all in order.',
  ],
  'false-clerk-01': [
    'You offer five shillings for a report. A mistaken report is also a report.',
    'You offer 20 shillings for a report. A mistaken report is also a report.',
  ],
  'false-notice-01': [
    'Rewards paid this week, 385 shillings. Fines collected, 15 shillings. Reports received, 77. Offences found, three.',
    'Rewards paid this week, 45 shillings. Fines collected, nothing. Reports received, nine. Offences found, none.',
  ],
  'inform-gossip-03': [
    'Dorcas Tull put Jory Bick\'s rent up on Monday. By Tuesday the constable knew about Dorcas Tull\'s pig.',
    'Gideon Scattergood put Magda Quist\'s rent up on Wednesday. By Friday the constable knew about Gideon Scattergood\'s goose.',
  ],
  'inform-gossip-04': [
    'Odo Pell saw me with the goose and said nothing. The reward\'s ten shillings.',
    'Ruth Garrow saw me with the cat and said nothing. The reward\'s five shillings.',
  ],
  'inform-gossip-05': [
    'Nessa Crake saw four of us break the law and reported three. The other one was Nessa\'s friend Jory Bick.',
    'Hector Plumb saw six of us break the law and reported five. The other one was Hector\'s friend Ruth Garrow.',
  ],
  'inform-gossip-06': [
    'Ottilie Marsh taught Jory Bick the way round the law. On Friday Jory reported Ottilie Marsh for using it, and got five shillings.',
    'Rev. Tobit Lusk taught Peg Rudd the way round the law. On Tuesday Peg reported Rev. Tobit Lusk for using it, and got ten shillings.',
  ],
  'inform-gossip-13': [
    'Four of us saw Nessa Crake break the law, and nobody\'s told. Nessa\'s the only rat catcher we\'ve got.',
    'Three of us saw Wilf Garrow break the law, and nobody\'s told. Wilf\'s the only constable we\'ve got.',
  ],
  'inform-headline-01': [
    'Ivo Sard and Magda Quist report each other\nBoth were right. Each is two shillings better off.',
    'Rev. Tobit Lusk and Ottilie Marsh report each other\nBoth were right. Each is eight shillings better off.',
  ],
  'inform-headline-04': [
    'Magda Quist, fined six times, turns informer\nThe fines came to 18 shillings. The rewards so far come to ten shillings.',
    'Ruth Garrow, fined three times, turns informer\nThe fines came to 36 shillings. The rewards so far come to five shillings.',
  ],
  'inform-headline-05': [
    'Ruth Garrow keeps quiet about Jory Bick\nThe reward was ten shillings. The constable caught Jory Bick without help on Thursday.',
    'Odo Pell keeps quiet about Magda Quist\nThe reward was five shillings. The constable caught Magda Quist without help on Saturday.',
  ],
  'inform-headline-07': [
    'Ruth Garrow reports the constable to the constable\n'
      + 'Constable Garrow fined himself five shillings. He then paid Ruth Garrow ten shillings.',
    'Harold Gathercole reports the constable to the constable\n'
      + 'Constable Garrow fined himself 13 shillings. He then paid Harold Gathercole one shilling.',
  ],
  'inform-headline-08': [
    'Law rewards four people, all of them guilty\n'
      + 'The law is "five shillings for reporting a neighbour". Each was reported by another of them.',
    'Law rewards 14 people, all of them guilty\n'
      + 'The law is "pay two shillings for every crime reported". Each was reported by another of them.',
  ],
  'inform-caption-03': [
    'Net Lane. Informers, three. Offenders, three. Residents, five.',
    'Hook Street. Informers, 14. Offenders, 13. Residents, 16.',
  ],
  'inform-caption-04': [
    'Magda Quist: fined three shillings, rewarded five shillings, both on Monday.',
    'Ivo Sard: fined 14 shillings, rewarded ten shillings, both on Friday.',
  ],
  'inform-petition-02': [
    'I saw Magda Quist break the law on Tuesday, and I have told nobody. I ask what that pays.',
    'I saw Ivo Sard break the law on Friday, and I have told nobody. I ask what that pays.',
  ],
  'inform-clerk-02': [
    'I keep one list of informers and one of offenders. So far two names are on both.',
    'I keep one list of informers and one of offenders. So far 14 names are on both.',
  ],
  'inform-notice-02': [
    'The reward for reports ended on Monday. Peg Rudd has handed in five since, and may have them back.',
    'The reward for reports ended on Monday. Rev. Tobit Lusk has handed in two since, and may have them back.',
  ],
};

if (process.env.SHOW) for (const [id, { scene, says }] of Object.entries(CASES)) {
  let out; try { out = says.map((o) => texts(id, scene(o)).join(' | ')); } catch (e) { out = [e.message]; }
  console.log(`${id}\n${out.map((x) => `    ${x.replaceAll('\n', ' // ')}`).join('\n')}`); }
else {
  test('every line of inspection.json is bound here, or is listed with the reason why not', () => {
    const mine = Object.values(LINES).filter((l) => l.file === 'inspection').map((l) => l.id).sort();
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
    const wrong = Object.entries(fails).filter(([, f]) => texts(id, typeof f === 'function' ? f(scene())
        : scene(f)).length).map(([clause]) => clause);
    assert.deepEqual(wrong, [], 'still said although');
    const s = scene(); if (LINES[id].draft || s.rows.some(([k, f]) => k === 'LAW' && ['repeal', 'expire'].includes(f.op))) return;
    for (const op of ['repeal', 'expire', 'suspend']) assert.deepEqual(texts(id, add(lawOf(s.law, op, (s.week ?? WEEK)[0]))(s)), [],
        `still said after ${op}`);
  });
  test('the law is judged as it stood in that week, whatever the book says now', () => {
    const s = oneCall(), now = fromShort('ban sell gin'), changed = (week) => ({ ...s,
        law: { ...s.law, rules: now, history: [{ week, op: 'amend', oldRules: s.law.rules, newRules: now }] } });
    assert.equal(texts('lend-caption-03', changed(3)).length, 1); assert.deepEqual(texts('lend-caption-03', changed(2)), []);
  });
  test('a repealed law may have lost its rules: the history has them', () => {
    for (const s of [repealed(), ended()]) { const old = { ...s, law: { ...s.law, rules: [],
        history: [{ week: 3, op: 'repeal', oldRules: s.law.rules, newRules: [] }] } };
      const id = s.law.rules[0].do === 'bounty' ? 'false-gossip-09' : 'lend-gossip-13'; assert.deepEqual(texts(id, old), texts(id, s)); }
  });
  test('a chain that comes in weekly pieces is one chain', () => {
    const s = weekly(), [, e] = s.rows.find((r) => r[0] === 'ITEM'), pieces = [30, 37,
        44].map((d) => ['ITEM', { ...e, d: d + 4, holders: e.holders.filter((h) => h.d <= d && h.d > d - 7) }]);
    assert.deepEqual(texts('lend-gossip-04', { ...s, rows: [...s.rows.filter((r) => r[0] !== 'ITEM'), ...pieces] }),
        texts('lend-gossip-04', s));
  });
  test('every line bound here has been read against its condition by somebody who did not write it', () => {
    const signed = JSON.parse(readFileSync(new URL('./inspection.reviewed.json', import.meta.url), 'utf8'));
    assert.deepEqual(signed.map((x) => x.id).sort(), Object.keys(binders).sort());
    for (const x of signed) assert.equal(x.by, 'factcheck-inspection');
  });
  test('no law, no week, or an empty log: no line and no error', () => {
    for (const [id, bind] of Object.entries(binders)) {
      assert.deepEqual(bind(binder(createLog([]), { days: WEEK })), [], id);
      assert.deepEqual(bind(binder(createLog([]), { law: KEEP() })), [], id);
      for (const l of [KEEP(), EACH(), BAN(), MONEY_TAX, REWARD(), THIEVES(), NO_GIN]) for (const more of [[], [lawOf(l, 'repeal', 28)]])
        assert.deepEqual(claims(id, { law: l, rows: [lawOf(l, 'start', 21), ...more] }), [], id); }
  });
}
