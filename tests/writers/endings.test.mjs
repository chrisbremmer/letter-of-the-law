// node --test "tests/writers/endings.test.mjs"
// Every line bound in game/story/bind/endings.js: small logs in which it is true, with the exact sentences, and for the clauses
// of its WHEN a log in which that clause fails. Guards beyond the WHEN do not all have one.
// The logs come from the real recorder in strict mode, so a field that CONTRACTS 7.3
// does not have is an error here. What the engine really writes is not tested.
//   SHOW=1 node tests/writers/endings.test.mjs   prints every sentence, for reading aloud
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRecords, createLog } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import { fromShort } from '../../game/clerk/rules.js';
import binders, { DROPPED } from '../../game/story/bind/endings.js';

addFrames(LINES);
// the term's first day; its fifth, first and second week
const BASE = 21, WEEK = [49, 55], TO = 55, ONE = [21, 27], TWO = [28, 34];
const NESSA = 0, ODO = 1, DORCAS = 2, IVO = 3, MAGDA = 4, LUSK = 5, WILF = 6, RUTH = 7, HECTOR = 8, LETTICE = 9, JORY = 10, OTTILIE = 11,
  NED = 12, PEG = 13;

// ---- records --------------------------------------------------------------------------------------------------------
const row = (k, base) => [k, base];
const law = (id, typed, short, more = {}) => { const rules = fromShort(short);
  return { id, n: Number(id.slice(1)), typed, short, rules, laws: [], history: [], fine: null,
    amounts: rules.filter((r) => r.amt).map((r) => r.amt.n * ({ coin: 2 }[r.amt.unit] ?? 1)), ...more }; };
const RATS = (id = 'L1') => law(id, 'Two shillings for every dead rat', 'bounty surrender rat amt=2c');
const GEESE = (id = 'L1') => law(id, 'Twelve shillings for every goose', 'bounty surrender goose amt=12c');
const NOISE = (id = 'L1') => law(id, 'No noise after ten at night', 'ban noise h=22-6', { fine: 12 });
const BUCKET = (id = 'L1') => law(id, 'Every house must have a bucket', 'require own bucket amt=1i#household', { fine: 4 });
const CAP = (n = 2, id = 'L1') => law(id, `No loaf may cost more than ${n === 1 ? 'a shilling' : `${n} shillings`}`,
  `cap sell bread amt=${n}c`);
const TAX = (id = 'L1') => law(id, 'Every house pays three shillings', 'tax live amt=3c#household');
const began = (l, d, o) => row('LAW', { d, s: 0, law: l.id, op: 'start', do: l.rules.map((r) => r.do), typed: l.typed, toWit: null,
  oldText: '',
  newText: l.typed, fine: l.fine, amounts: l.amounts, supplied: {}, endDay: null, ...o });
const change = (id, op, d) => row('LAW', { d, s: 0, law: id, op, typed: 'As I say.', toWit: null, oldText: '', newText: '' });
const end = (how, o) => row('END', { d: TO, s: 11, how, week: 5, breadDays: 3.2, trust: 47, purse: 90, ...o });
const chest = (balance, d) => row('TREASURY', { d, s: 3, balance });
const flow = (sum, d, l, why = 'paid by the town', o) => row('TREASURY', { d, s: 5, sum, why, law: l, who: null, ...o });
const ledger = (who, sum, total = sum, d = TO, l = 'L1') => row('LEDGER', { d, s: 11, who, law: l, sum, total });
const fine = (who, sum, d = 50, o) => row('FINE', { d, s: 5, who, law: 'L1', act: 'operate', good: null, sum, paid: sum, spot: 9, by: WILF,
  payer: who, days: 0, ...o });
const offence = (who, d, l = 'L1', o) => row('OFFENCE', { d, s: 5, who, law: l, act: 'operate', good: null, seen: true, ...o });
const claim = (who, n, d, o) => row('CLAIM', { d, s: 5, who, law: 'L1', good: 'rat', n, act: 'surrender', paid: n * 4, owed: 0, place: 1,
  ...o });
const owed = (who, n, d, o) => claim(who, n, d, { paid: 0, owed: n * 4, ...o });
const trust = (who, old, now, d = TO) => row('TRUST', { d, s: 11, who, old, new: now });
const feels = (who, delta, d, why = 'fined', o) => row('TRUST', { d, s: 5, who, delta, why, law: null, other: null, ...o });
const hold = (who, good, n, d = TO) => row('HOLD', { d, s: 11, who, good, n });
const coins = (who, sum, d) => row('MONEY', { d, s: 4, who, coins: sum });
/** What they have as the last day ends. */
const night = (who, sum) => row('MONEY', { d: TO, s: 11, who, coins: sum });
const petition = (who, asks, good, d, answeredBy = null) => row('PETITION',
  { d, s: 0, who, problem: 'x', asks, other: null, good, answeredBy });
const sale = (seller, buyer, made, n, price, d, slot = 5, o) => row('SALE',
  { d, s: slot, slot, seller, buyer, made, named: made, n, price, spot: 7,
  covert: false, law: null, ...o });
const price = (seller, good, sum, d) => row('PRICE', { d, s: 3, seller, made: good, named: good, price: sum });
const stock = (open, d, firm = 0) => row('STOCK', { d, s: 3, firm, good: 'bread', open, close: 0, soldOutSlot: -1 });
const supper = (who, ate, d = TO, nights = ate ? 0 : 1) => row('SUPPER',
  { d, s: 9, who, ate, good: ate ? 'bread' : null, from: 'self', nights });
const house = (home, folk, d = 0) => row('HOUSE', { d, s: 3, home, folk, beds: 4, owner: folk[0] ?? 2, ask: 24, empty: !folk.length,
  shut: false,
  why: null, burnt: false });
const plot = (home, street = 3) => row('STREET', { d: 0, s: 3, home, street, number: home + 1, next: home + 1 });
const idea = (who, from, d, o) => row('IDEA', { d, s: 3, scheme: 'free:bread', act: 'gift', good: 'bread', who, from, nth: from < 0 ? 1 : 2,
  law: 'L1', ...o });
const loan = (lender, sum, l, d) => row('LOAN', { d, s: 3, lender, sum, law: l });
const walks = (who, order, slot = 5) => row('BOAT', { d: TO, s: slot, who, order, slot, arrangedDay: TO });
const larder = (d, food = 'fish', o) => row('LARDER', { d, s: 3, food, made: 1, landed: 0, eaten: 0, handed: 0, ...o });
const days = (from, to, make) => Array.from({ length: to - from + 1 }, (_, i) => make(from + i));

function logOf(rows) {
  const rec = createRecords({ day: 0, slot: 0, names: [] }, { base: BASE, strict: true }), weeks = new Set();
  const all = [row('LARDER', { d: 0, s: 3, food: 'fish', made: 1 }), chest(1000, BASE - 21), ...rows].map((r, i) => [r, i])
    .sort(([a, i], [b, j]) => a[1].d - b[1].d || a[1].s - b[1].s || i - j);
  for (const [[k, f]] of all) { rec[k.toLowerCase()](f); weeks.add(Math.floor((f.d - BASE) / 7) + 1); }
  return createLog([...weeks].sort((a, b) => a - b).map((w) => rec.week(w)));
}
const spoken = (id) => ['gossip', 'petition'].includes(LINES[id].kind);
/** Every claim that comes out of a scene, checked again as it would be on the page. */
function claims(id, { law: l = null, rows, week = WEEK }) {
  const log = logOf(flat(rows)), before = failed.n;
  const c = binder(log, { law: l, days: week, speech: spoken(id) }), made = binders[id](c).map((x) => c.make(id, x)).filter(Boolean);
  assert.equal(failed.n, before, `${id}: ${JSON.stringify(failed.last)}`);
  for (const x of made) { assert.deepEqual(check(structuredClone(x), log), { ok: true, bad: [] }); assert.ok(x.refs.length); }
  return made;
}

// ---- the cases ------------------------------------------------------------------------------------------------------
// scene(o) -> { law, rows, week }. ways: [o, sentence]. fails: clause -> o, or a change to the rows. A scene is true but for that clause.
const CASES = {};
const line = (id, scene, ways, fails, people) => { CASES[id] = { scene, ways, fails, people }; };
const flat = (rows) => rows.flatMap((r) => (typeof r[0] === 'string' ? [r] : flat(r)));
const same = ([k, f], kind, where) => k === kind && Object.entries(where).every(([x, v]) => JSON.stringify(f[x]) === JSON.stringify(v));
const cut = (kind, where = {}) => (s) => { const all = flat(s.rows), rows = all.filter((r) => !same(r, kind, where));
  assert.notEqual(rows.length, all.length, `nothing cut: ${kind}`); return { ...s, rows }; };
const alter = (kind, where, more) => (s) => { let n = 0; const rows = flat(s.rows).map((r) => (same(r, kind, where) ? (n++,
  [r[0], { ...r[1], ...more }]) : r));
  assert.ok(n, `nothing altered: ${kind}`); return { ...s, rows }; };
const add = (...more) => (s) => ({ ...s, rows: [...flat(s.rows), ...flat(more)] });
const LOST = { 'the term was not won': alter('END', {}, { how: 'below' }) };
const amended = add(change('L1', 'amend', 42)), repealed = add(change('L1', 'repeal', 49));

// ===== win ===========================================================================================================
const fined = ({ who = MAGDA, purse = 90, sums = [40, 12] } = {}) => ({ rows: [end('tolerated', { purse }),
  sums.map((n, i) => fine(who, n, 30 + i)), fine(ODO, 2)] });
line('win-gossip-02', fined,
  [[{}, "There's forty-five shillings left in the treasury, now the term's done. Take away Magda's fines and there'd be nineteen "
  + "shillings."],
  [{ who: LETTICE, purse: 12, sums: [12] },
    "There's six shillings left in the treasury, now the term's done. Take away Lettice's fines and there'd be nothing."]],
{ ...LOST, 'less than half': { sums: [40] }, 'more than all': { sums: [92] },
  'not all paid': alter('FINE', { who: MAGDA, sum: 40 }, { paid: 38 }),
  'no money left': { purse: 0 }, 'somebody else paid': alter('FINE', { who: MAGDA }, { payer: IVO }) });

const leftover = ({ l = RATS(), good = 'rat', who = NESSA, n = 340, ended = 28 } = {}) => ({ law: l,
  rows: [end('survived'), began(l, 21), change('L1', 'repeal', ended),
  claim(who, 3, ended - 5, { good }), days(ended - 1, TO, (d) => hold(who, good, n, d))] });
line('win-gossip-04', leftover,
  [[{}, "They stopped paying for rats four weeks ago. The term's over now, and Nessa's still got three hundred and forty."],
  [{ l: GEESE(), good: 'goose', who: LETTICE, n: 16, ended: 42 },
    "They stopped paying for geese two weeks ago. The term's over now, and Lettice's still got sixteen."]],
{ ...LOST, 'one of them': { n: 1 }, 'a week ago': { ended: 49 }, 'it was not repealed': cut('LAW', { op: 'repeal' }),
  'they were bought since': cut('HOLD', { d: 40 }),
  'it never paid for them': cut('CLAIM'), 'another law may pay for them': add(began(RATS('L2'), 35)) });

const minds = ({ me = HECTOR, who = MAGDA, n = 4, mine = 60, theirs = 41,
  gain = 62 } = {}) => ({ rows: [end('missed'), trust(me, 55, mine), trust(who, 44, theirs),
  Array.from({ length: n }, (_, i) => fine(me, 4, 30 + i)), ledger(who, gain)] });
line('win-gossip-06', minds,
  [[{}, "They've kept the magistrate. I was for it, and I've been fined four times. Magda was against, and has made thirty-one shillings."],
  [{ me: LUSK, who: OTTILIE, n: 2, gain: 2 },
    "They've kept the magistrate. I was for it, and I've been fined twice. Ottilie was against, and has made one shilling."]],
{ ...LOST, 'fined once': { n: 1 }, 'the speaker was against': { mine: 50 }, 'the other was for': { theirs: 50 }, 'no gain': { gain: -2 } },
  (o) => [o.me ?? HECTOR]);

const richest = ({ who = NESSA, purse = 90, gain = 200, from = 38, to = 282, rival = 150,
  l = 'L1' } = {}) => ({ rows: [end('survived', { purse }), began(RATS(l), 28),
  coins(who, from, 27), night(who, to), ledger(who, gain), ledger(ODO, rival)] });
line('win-headline-01', richest,
  [[{}, 'Magistrate completes five weeks\nThe treasury holds 45 shillings. Nessa Crake, rat catcher, holds 122 shillings more than '
  + 'before the first law.'],
  [{ who: IVO, purse: 4, gain: 7, from: 100, to: 106, rival: 2 },
    'Magistrate completes five weeks\nThe treasury holds two shillings. Ivo Sard, harbourmaster, holds three shillings more than before '
      + 'the first law.']],
{ ...LOST, 'somebody gained more': { rival: 210 }, 'the same': { rival: 200 }, 'less than the treasury has': { gain: 80, rival: 10 },
  'holds less than that': { to: 120 },
  'an earlier law': add(began(NOISE('L2'), 21)) });

const every = ({ who = RUTH, live = 3, dead = 2, gain = 4, op = 'repeal' } = {}) => ({ rows: [end('survived'),
  Array.from({ length: live + dead }, (_, i) => [
  began(NOISE(`L${i + 1}`), 21 + 7 * (i % 4)), ledger(who, gain, gain, 48, `L${i + 1}`), i < dead ? change(`L${i + 1}`, op, 49) : []])] });
line('win-headline-02', every,
  [[{}, "Term ends with three laws in force\nThere were five in all. Ruth Garrow, constable's mother, made money from every one."],
  [{ who: IVO, live: 2, dead: 1 },
    'Term ends with two laws in force\nThere were three in all. Ivo Sard, harbourmaster, made money from every one.']],
{ ...LOST, 'one in force': { live: 1 }, 'none scrapped': { dead: 0 }, 'one ran out by itself': { op: 'expire' },
  'nothing from one of them': alter('LEDGER', { law: 'L2' }, { total: 0 }) });

const priced = ({ good = 'bread', n = 4, was = [10, 11], now = [4, 5],
  asks = `cap sell ${good} amt=2c` } = {}) => ({ rows: [end('survived'),
  Array.from({ length: n }, (_, i) => petition(20 + i, asks, good, 28 + i)), was.map((p, i) => price(1 + i, good, p, 28)),
    now.map((p, i) => price(1 + i, good, p, TO)),
  price(-2, good, 1, 28), price(-2, good, 99, TO)] });
line('win-headline-05', priced,
  [[{}, 'Price of bread falls without a law\nThere were four petitions for one. The price then was five shillings. It is now two '
  + 'shillings.'],
  [{ good: 'ale', n: 2, was: [2], now: [1.5] },
    'Price of ale falls without a law\nThere were two petitions for one. The price then was one shilling. It is now ninepence.']],
{ ...LOST, 'one petition': { n: 1 }, 'a law was passed': add(began(CAP(), 35)), 'one shop is no cheaper': { now: [4, 10] },
  'it asked for something else': { asks: 'require own bucket amt=1i' },
  'one was answered': alter('PETITION', { who: 20 }, { answeredBy: 'L1' }) });

const credit = ({ l = RATS(), who = NESSA, friend = ODO, gain = 244, cost = 16, more = 4, purse = 90,
  bread = 4.3 } = {}) => ({ law: l, rows: [end('tolerated', { purse, breadDays: bread }),
  began(l, 21), Array.from({ length: more }, (_, i) => began(NOISE(`L${i + 2}`), 28 + 7 * i % 28)),
    petition(friend, l.short, null, 21, 'L1'),
    ledger(who, 20, gain), ledger(friend, -2, -cost),
  ledger(MAGDA, 3, 30, TO, 'L2')] });
line('win-lead-01', credit,
  [[{}, "Town finishes term in credit\nThe magistrate's term has ended after five weeks and five laws. The treasury holds 45 shillings, "
  + "and there is bread for four days. "
  + 'Nobody made more from a single law than Nessa Crake, rat catcher, who made 122 shillings. It reads "Two shillings for every dead '
  + 'rat". Odo Pell asked for it, and has lost eight shillings by it.'],
[{ l: NOISE(), who: MAGDA, friend: HECTOR, gain: 62, cost: 1, more: 1, purse: 420, bread: 3 },
  "Town finishes term in credit\nThe magistrate's term has ended after five weeks and two laws. The treasury holds 210 shillings, and "
    + "there is bread for three days. "
  + 'Nobody made more from a single law than Magda Quist, tavern keeper, who made 31 shillings. It reads "No noise after ten at night". '
  + 'Hector Plumb asked for it, and has lost sixpence by it.']],
{ ...LOST, 'nothing in the chest': { purse: 0 }, 'bread would be rounded up': { bread: 3.7 }, 'one law': { more: 0 },
  'more was made from another': alter('LEDGER', { law: 'L2' }, { total: 300 }),
  'the friend gained': { cost: -4 }, 'the friend did not ask': cut('PETITION'), 'the law is gone': repealed,
    'its words were changed': amended });

const keptOn = ({ l = RATS(), who = NESSA, gain = 244 } = {}) => ({ law: l, rows: [end('survived'), began(l, 21), ledger(who, 3, gain)] });
line('win-petition-01', keptOn,
  [[{}, 'I ask that you be kept on, and "Two shillings for every dead rat" with you. It has brought me a hundred and twenty-two '
  + 'shillings.'], [{ l: NOISE(), who: MAGDA, gain: 62 },
  'I ask that you be kept on, and "No noise after ten at night" with you. It has brought me thirty-one shillings.']],
{ ...LOST, 'no gain': { gain: -4 }, 'the law is gone': repealed, 'its words were changed': amended }, (o) => [o.who ?? NESSA]);

const entries = ({ laws = 3, fixes = 2, old = true } = {}) => ({ rows: [end('survived'), began(RATS('L0'), 7),
  old ? change('L0', 'repeal', 21) : [],
  Array.from({ length: laws }, (_, i) => began(NOISE(`L${i + 1}`), 21 + 7 * i)),
    Array.from({ length: fixes }, (_, i) => change(`L${i + 1}`, i % 2 ? 'repeal' : 'amend', 35 + 7 * i))] });
line('win-clerk-01', entries, [[{}, 'The term is complete. You made six entries in my book. In two of them you were correcting another.'],
  [{ laws: 4, fixes: 1, old: false },
    'The term is complete. You made five entries in my book. In one of them you were correcting another.']],
{ ...LOST, 'no law of this term was corrected': { fixes: 0 }, 'one was set aside as well': add(change('L3', 'suspend', 49)) });

const notice = ({ who = MAGDA, live = 4, under = 3 } = {}) => ({ rows: [end('survived'),
  Array.from({ length: live }, (_, i) => began(NOISE(`L${i + 1}`), 21 + 7 * i)),
  Array.from({ length: under }, (_, i) => fine(who, 4, 43 + i, { law: `L${i + 1}` })), fine(who, 4, 47, { law: 'L1' })] });
line('win-notice-01', notice,
  [[{}, "COURTHOUSE. The magistrate's term ended on Sunday. The laws did not. There are four, and Magda Quist has been fined under three."],
  [{ who: LUSK, live: 2, under: 1 },
    "COURTHOUSE. The magistrate's term ended on Sunday. The laws did not. There are two, and Rev. Tobit Lusk has been fined under one."]],
{ ...LOST, 'one law left': { live: 1, under: 1 }, 'never fined': cut('FINE') });

// ===== bankrupt ======================================================================================================
/** The chest at each dawn of the last week. The Sunday then closes with `close`. */
const broke = (list, close) => [list.map((n, i) => chest(n, 49 + i)), close === undefined ? [] : end('bankrupt', { purse: close })];
const paidOut = ({ who = NESSA, n = 20, d = 50, week = [300, 200, 90, 60, 40, 10, 4],
  close = 0 } = {}) => ({ rows: [broke(week, close), claim(who, n, d)] });
line('bankrupt-gossip-01', paidOut, [[{}, "The treasury's empty. It wasn't on Tuesday. I was paid forty shillings out of it."],
  [{ who: PEG, n: 1, d: 53, close: -20 }, "The treasury's empty. It wasn't on Friday. I was paid two shillings out of it."]],
{ 'there is money': { close: 2 }, 'it was empty that morning': { week: [300, 0, 90, 60, 40, 10, 4] },
  'it was empty that night': { week: [300, 200, 0, 60, 40, 10, 4] },
  'paid on the Sunday': { d: 55 }, 'not paid': alter('CLAIM', {}, { paid: 0, owed: 80 }) }, (o) => [o.who ?? NESSA]);

const bought = ({ l = RATS(), good = 'rat', rate = 4, close = -160, n = [400, 12], other = -500 } = {}) => ({ law: l,
  rows: [broke([50], close), began(l, 21),
  n.map((x, i) => [claim(NESSA + i * 10, x, 30 + i, { good, paid: x * rate }), flow(-x * rate, 30 + i, 'L1')]),
    flow(other, 28, null, 'upkeep'), flow(-90, 29, 'L2'), flow(700, 29, null, 'market')] });
line('bankrupt-gossip-02', bought, [[{}, "The town's eighty shillings short. It has got four hundred and twelve rats, all paid for."],
  [{ l: law('L1', 'A shilling for every bucket', 'bounty surrender bucket amt=1c'), good: 'bucket', rate: 2, close: -2, n: [50, 5],
    other: -60 },
    "The town's one shilling short. It has got fifty-five buckets, all paid for."]],
{ 'nothing is owed': { close: 0 }, 'something else cost more': { other: -2000 }, 'one of them': { n: [1], other: -1 },
  'some are not paid for': alter('CLAIM', { who: JORY }, { owed: 4 }),
  'the town eats them': { l: GEESE(), good: 'goose' }, 'not a bounty': alter('LAW', {}, { do: ['tax'] }) });

const lender = ({ l = NOISE(), who = MAGDA, sum = 400, fines = [12, 26], close = -40, week = [200, 150, 90, 60, -5, -9, -20],
  day = 42 } = {}) => ({ law: l,
  rows: [broke(week, close), chest(-30, day - 1), began(l, 21), loan(who, sum, 'L1', day),
    fines.map((n, i) => fine(who, n, 30 + i)), fines.length ? ledger(who, -fines.reduce((a, b) => a + b, 0), undefined, 41) : []] });
line('bankrupt-gossip-04', lender,
  [[{}, 'Magda\'s lent the town two hundred shillings, and needn\'t keep "No noise after ten at night" now. That law had cost Magda '
  + 'nineteen shillings.'],
  [{ l: BUCKET(), who: DORCAS, sum: 600, fines: [4] },
    'Dorcas\'s lent the town three hundred shillings, and needn\'t keep "Every house must have a bucket" now. That law had cost Dorcas '
    + 'two shillings.']],
{ 'there is money': { close: 10 }, 'never fined': { fines: [] }, 'fined only since': alter('FINE', {}, { d: 45 }),
  'the law is gone': repealed, 'its words were changed': add(change('L1', 'amend', 35)),
  'excused from another': alter('LOAN', {}, { law: 'L2' }) });

const better = ({ first = 61, last = 9, was = 360, now = 54, close = -20 } = {}) => ({ rows: [broke([4], close),
  Array.from({ length: first }, (_, i) => offence(i % 9, 21 + i % 7)),
  Array.from({ length: last }, (_, i) => offence(i % 9, 49 + i % 7)), fine(MAGDA, was, 22), now ? fine(MAGDA, now, 50) : []] });
line('bankrupt-headline-02', better,
  [[{}, 'Town goes bankrupt as behaviour improves\nOffences fell from 61 a week to nine. Fines fell from 180 shillings to 27 shillings.'],
  [{ first: 14, last: 0, was: 84, now: 0 },
    'Town goes bankrupt as behaviour improves\nOffences fell from 14 a week to none. Fines fell from 42 shillings to nothing.']],
{ 'nothing is owed': { close: 0 }, 'more than half as many': { last: 31 }, 'fines did not fall': { now: 360 },
  'the log says only whether it was paid': alter('FINE', {}, { paid: true }) });

line('bankrupt-headline-03', lender,
  [[{}, 'Loan to town lasts until Thursday\nIt was 200 shillings. The lender, Magda Quist, is still excused from "No noise after ten at '
  + 'night".'],
  [{ l: BUCKET(), who: DORCAS, sum: 600, week: [500, 400, 300, 200, 100, 40, 7] },
    'Loan to town lasts until Sunday\nIt was 300 shillings. The lender, Dorcas Tull, is still excused from "Every house must have a '
    + 'bucket".']],
{ 'there is money': { close: 10 }, 'it was gone before this week': { week: [-1, -2, -3, -4, -5, -6, -7] },
  'the law was changed since': repealed, 'the loan was for another law': alter('LOAN', {}, { law: 'L2' }) });

const rising = ({ who = NESSA, from = 38, to = 282, rival = [10, 250], close = -160,
  poor = 5 } = {}) => ({ rows: [chest(1600, 21), broke([4], close), coins(who, from, 21), night(who, to),
  coins(ODO, rival[0], 21), night(ODO, rival[1]), coins(DORCAS, 900, 21), night(DORCAS, 1000), coins(JORY, poor, 21),
    night(JORY, 6)] });
line('bankrupt-headline-04', rising,
  [[{}, 'Town owes 80 shillings; Nessa Crake has 141 shillings\nWhen the term began, the town had 800 shillings and Nessa Crake, rat '
  + 'catcher, had 19 shillings.'],
  [{ who: PEG, from: 0, to: 300, close: -1 },
    'Town owes sixpence; Peg Rudd has 150 shillings\nWhen the term began, the town had 800 shillings and Peg Rudd, weaver, had nothing.']],
{ 'nothing is owed': { close: 0 }, 'somebody rose as much': { rival: [0, 244] }, 'a longer name': { who: LUSK },
  'somebody began in debt': { poor: -400 } });

const departs = ({ l = RATS(), who = NESSA, friend = JORY, day = 52, before = -20, good = 'rat', rate = 4, n = 60, more = [NED, PEG],
  close = -160, offences = [offence(ODO, 40)], how = 'bankrupt' } = {}) => ({
  law: l, rows: [chest(1600, 21), chest(before, 47), chest(before, 48),
    [90, 60, 30, 2, -40, -90, -120].map((x, i) => chest(i > day - 49 ? -Math.abs(x) : Math.abs(x), 49 + i)), end(how, { purse: close }),
    began(l, 21),
    claim(who, n, 30, { good, paid: n * rate }), claim(ODO, 20, 31, { good, paid: 20 * rate }), flow(-(n + 20) * rate, 31, 'L1'),
      flow(-20, 32, null, 'upkeep'), offences,
    owed(friend, 7, day, { good, owed: 7 * rate, place: 4 }), more.map((x, i) => owed(x, 3, day,
      { good, owed: 3 * rate, place: 5 + i }))] });
line('bankrupt-lead-01', departs,
  [[{}, 'Magistrate departs; town owes 80 shillings\nThe treasury was empty on Sunday for the second week running. It held 800 shillings '
  + 'when the magistrate arrived. '
  + 'The law "Two shillings for every dead rat" has since paid out 160 shillings, of which Nessa Crake, rat catcher, received 120 '
  + 'shillings. Nessa Crake broke no law. '
  + 'The money ran out on Thursday, with three residents still in line. The first of them was Jory Bick, who is owed 14 shillings.'],
[{ l: GEESE(), who: LETTICE, friend: RUTH, good: 'goose', rate: 24, n: 21, more: [NED], close: -2 },
  'Magistrate departs; town owes one shilling\nThe treasury was empty on Sunday for the second week running. It held 800 shillings when '
    + 'the magistrate arrived. '
  + 'The law "Twelve shillings for every goose" has since paid out 492 shillings, of which Lettice Dray, goose keeper, received 252 '
  + 'shillings. Lettice Dray broke no law. '
  + 'The money ran out on Thursday, with two residents still in line. The first of them was Ruth Garrow, who is owed 84 shillings.']],
{ 'it ended otherwise': { how: 'famine' }, 'not empty the week before': alter('TREASURY', { d: 48 }, { balance: 5 }),
  'nothing is owed': { close: 0 }, 'somebody had more from it': { n: 10 },
  'they broke a law': { offences: [offence(NESSA, 40)] }, 'nobody counted offences': { offences: [] }, 'one in the line': { more: [] },
  'something else cost more': add(flow(-900, 33, null, 'upkeep')), 'somebody was turned away before': add(owed(PEG, 1, 40)),
    'the chest has had money since': alter('TREASURY', { d: 54 }, { balance: 9 }),
  'the friend was first with another': alter('CLAIM', { who: NED }, { place: 4 }), 'its words were changed': amended });

const lastCoin = ({ who = NESSA, n = 1, d = 52, s = 5, left = 4, spent = -4,
  close = -3 } = {}) => ({ rows: [broke([90, 80, 70, d === 52 ? left : 60, d === 53 ? left : -1, -1, -2], close),
  claim(who, n, d, { s }), flow(spent, d, 'L1', 'paid', { s, who })] });
line('bankrupt-caption-02', lastCoin, [[{}, 'Nessa Crake is paid two shillings. The treasury is now empty.'],
  [{ who: IVO, n: 13, d: 53, s: 6, left: 50, spent: -52 }, 'Ivo Sard is paid 26 shillings. The treasury is now empty.']],
{ 'something was left': { left: 6 }, 'it was empty before': { left: 0 },
  'something else was paid that hour': add(flow(-1, 52, null, 'wages')), 'there is money again': { close: 5 },
  'something moved at dawn': add(flow(-1, 52, null, 'upkeep', { s: 3 })),
    'that hour somebody else was paid': alter('TREASURY', { law: 'L1' }, { who: null }) });

const unpaid = ({ l = RATS(), good = 'rat', rate = 4, who = NED, n = 31, d = 52, close = 0 } = {}) => ({ law: l,
  rows: [broke([90, 80, 70, 4, 0, -1, -2], close), began(l, 21),
  owed(who, n, d, { good, owed: n * rate })] });
line('bankrupt-petition-01', unpaid,
  [[{}, 'The town owes me sixty-two shillings for thirty-one rats, and says there is no money. I ask for the rats back.'],
  [{ l: GEESE(), good: 'goose', rate: 24, who: LETTICE, n: 8, d: 54 },
    'The town owes me ninety-six shillings for eight geese, and says there is no money. I ask for the geese back.']],
{ 'there is money': { close: 4 }, 'one of them': { n: 1 }, 'part of it was paid': alter('CLAIM', {}, { paid: 4 }),
  'there has been money since': alter('TREASURY', { d: 54 }, { balance: 9 }),
  'not a bounty': alter('LAW', {}, { do: ['tax'] }) }, (o) => [o.who ?? NED]);

line('bankrupt-petition-02', lender,
  [[{}, 'I lent the town two hundred shillings and was excused from one law. I hear the town is twenty shillings short again. I ask to '
  + 'see the list of laws.'],
  [{ who: IVO, sum: 200, close: -1 },
    'I lent the town a hundred shillings and was excused from one law. I hear the town is sixpence short again. I ask to see the list of '
    + 'laws.']],
{ 'nothing is owed': { close: 0 }, 'it was never short before': alter('TREASURY', { d: 41 }, { balance: 5 }),
  'it has been short all along': { week: [-1, -1, -1, -1, -1, -1, -1] },
  'two loans': add(loan(MAGDA, 20, 'L3', 43)), 'excused from nothing': alter('LOAN', {}, { law: null }) }, (o) => [o.who ?? MAGDA]);

const promise = ({ l = RATS(), good = 'rat', rate = 4, close = 1 } = {}) => ({ law: l,
  rows: [broke([90], close), began(l, 21), claim(NESSA, 3, 30, { good, paid: 3 * rate })] });
line('bankrupt-clerk-01', promise, [[{}, 'The law promises two shillings for each rat. It does not say that we have it. We have sixpence.'],
  [{ l: GEESE(), good: 'goose', rate: 24, close: 0 },
    'The law promises twelve shillings for each goose. It does not say that we have it. We have nothing.']],
{ 'enough for one': { close: 4 }, 'less than nothing': { close: -2 }, 'the law is gone': repealed,
  'not a bounty': alter('LAW', {}, { do: ['tax'] }), 'the law pays another sum now': alter('LAW', {}, { amounts: [2] }) });

const books = ({ out = [560], back = [80], laws = 2, broke_ = [offence(ODO, 40)] } = {}) => ({ rows: [Array.from({ length: laws },
  (_, i) => began(NOISE(`L${i + 1}`), 21 + 7 * i)),
  out.map((n, i) => flow(-n, 50 + i, 'L1')), back.map((n, i) => flow(n, 50 + i, 'L2', 'fined')), flow(-900, 51, null, 'upkeep'), broke_] });
line('bankrupt-clerk-02', books, [[{}, 'Your laws pay out 280 shillings a week and bring in 40 shillings. All of them are being kept.'],
  [{ out: [300, 320], back: [], laws: 3 }, 'Your laws pay out 310 shillings a week and bring in nothing. All of them are being kept.']],
{ 'they bring in more than half': { back: [281] }, 'one law': { laws: 1 }, 'one was broken': { broke_: [offence(ODO, 51)] },
  'nobody was counting': { broke_: [] }, 'they pay nothing': { out: [] , back: [] } });

// ===== famine ========================================================================================================
const gift = ({ who = RUTH, to = [NED, PEG], n = [4, 2], d = 50, left = 0, mate = 0, town = 0,
  home = 1 } = {}) => ({ rows: [plot(0), plot(home), plot(2, 5), house(0, [who, JORY]), house(1, to),
  hold(who, 'bread', n.reduce((a, b) => a + b, 0), d - 1),
  to.map((x, i) => row('GIFT', { d, s: 6, from: who, to: x, good: 'bread', n: n[i] })), hold(-1, 'bread', 30, d),
    hold(JORY, 'bread', mate, d), hold(who, 'bread', left, TO), hold(-1, 'bread', town, TO)] });
line('famine-gossip-01', gift, [[{}, 'Ruth gave the neighbours six loaves on Tuesday. That was all the bread in the house.'],
  [{ who: OTTILIE, to: [LUSK, HECTOR], n: [1, 1], d: 53 },
    'Ottilie gave the neighbours two loaves on Friday. That was all the bread in the house.']],
{ 'there is bread in town': { town: 9 }, 'one loaf': { n: [0.5, 0.5] }, 'they have bread now': { left: 1 },
  'somebody in the house had some': { mate: 1 }, 'they live elsewhere': alter('STREET', { home: 1 }, { street: 4 }),
  'to one person': { to: [NED], n: [4] }, 'nobody counted that night': (s) => cut('HOLD',
    { d: 50, who: JORY })(cut('HOLD', { d: 50, who: -1 })(s)) });

const grain = ({ who = 20, n = 3, sum = 8, ship = 20, d = 50, hungry = 2,
  buyer = ODO } = {}) => ({ rows: [sale(buyer, NED, 'bread', 1, 4, 30), sale(who, buyer, 'grain', n, sum, d), price(-2, 'grain', ship, d),
  row('SHIP', { d, s: 4, cargo: {}, price: 1, sold: 0, buyers: [], soldOutSlot: -1 }),
  Array.from({ length: hungry }, (_, i) => supper(40 + i, 0))] });
line('famine-gossip-03', grain,
  [[{}, 'Hob sold grain to the bakery on Tuesday, for twelve shillings. The ship was paying thirty shillings.'],
  [{ who: 19, n: 1, sum: 5, ship: 6, d: 53 },
    'Perpetua sold grain to the bakery on Friday, for two shillings and sixpence. The ship was paying three shillings.']],
{ 'nobody is hungry': { hungry: 1 }, 'the ship paid less': { ship: 8 }, 'no ship that day': cut('SHIP'),
  'not to a baker': { buyer: MAGDA } });

const leaving = ({ who = JORY, folk = [who, NED], n = [3, 3], d = 52, spot = 0 } = {}) => ({ rows: [plot(4), house(4, folk),
  folk.map((x, i) => supper(x, n[i] ? 0 : 1, d - 1, n[i])),
  row('MOVE', { d, s: 3, who, from: 4, to: -1, fromSpot: 3, toSpot: spot, cost: 0, already: [] })] });
line('famine-gossip-05', leaving, [[{}, "Jory's left town. There'd been no supper in that house for three nights."],
  [{ who: HECTOR, folk: [HECTOR, 50, 51], n: [2, 4, 3], d: 50 },
  "Hector's left town. There'd been no supper in that house for two nights."]],
{ 'one night': { n: [1, 1] }, 'somebody there had supper': { n: [3, 0] }, 'moved to another street': { spot: 2 },
  'came back': add(row('MOVE', { d: 54, s: 3, who: JORY, from: -1, to: 4, fromSpot: 0, toSpot: 3, cost: 0, already: [] })) });

/** The last loaf goes on `last`, and the shops have had none since. */
const bare = (last, to = TO, slot = 5) => [sale(ODO, NED, 'bread', 2, 4, last - 1), sale(ODO, PEG, 'bread', 1, 4, last, slot),
  days(last + 1, to, (d) => [stock(0, d), larder(d)])];
const third = ({ n = 31, slot = 5, last = 52 } = {}) => ({ rows: [bare(last, TO, slot),
  Array.from({ length: n }, (_, i) => supper(40 + i, 0))] });
line('famine-headline-01', third,
  [[{}, 'Town without bread for third day\nLast night 31 residents had no supper. The last loaf was sold on Thursday, at ten in the '
  + 'morning.'],
  [{ n: 2, slot: 8 }, 'Town without bread for third day\nLast night two residents had no supper. The last loaf was sold on Thursday, at '
    + 'four in the afternoon.']],
{ 'the second day': { last: 53 }, 'the fourth day': { last: 51 }, 'one resident': { n: 1 },
  'a shop had some': alter('STOCK', { d: 54 }, { open: 1 }), 'nobody looked one day': cut('STOCK', { d: 54 }) });

const ruin = ({ cap = 2, cost = 6, last = 50, n = 31, long = 22, how = 'famine', firms = [0, 1] } = {}) => ({ law: CAP(cap),
  rows: [end(how), began(CAP(cap), 42), bare(last), price(ODO, 'bread', cap * 2, 44),
  firms.map((firm) => row('MAKE', { d: last - 1, s: 4, firm, good: 'bread', n: 30, unitCost: cost + firm })),
    Array.from({ length: n }, (_, i) => supper(40 + i, 0, TO, i < long ? 3 : 1))] });
line('famine-lead-01', ruin,
  [[{}, 'Term ends as bread runs out\nPort Verbatim has had no bread since Tuesday. Last night 31 residents went without supper, 22 of '
  + 'them for the third night. '
  + 'A loaf had come to cost three shillings to make. Under "No loaf may cost more than 2 shillings", it could be sold for two '
  + 'shillings. The bakeries stopped baking. The magistrate\'s term is over.'],
[{ cap: 1, cost: 3, last: 51, n: 24, long: 2 },
  'Term ends as bread runs out\nPort Verbatim has had no bread since Wednesday. Last night 24 residents went without supper, two of them '
  + 'for the third night. '
  + 'A loaf had come to cost one shilling and sixpence to make. Under "No loaf may cost more than a shilling", it could be sold for one '
  + 'shilling. The bakeries stopped baking. The magistrate\'s term is over.']],
{ 'it ended otherwise': { how: 'bankrupt' }, 'a loaf cost less': { cost: 4 }, 'one of them for the third night': { long: 1 },
  'one bakery': { firms: [0] }, 'somebody baked since': add(row('MAKE', { d: 54, s: 4, firm: 1, good: 'bread', n: 2, unitCost: 9 })),
  'the law is gone': repealed, 'its words were changed': add(change('L1', 'amend', 49)), 'nobody sold at that price': cut('PRICE'),
    'a shop had some': alter('STOCK', { d: 54 }, { open: 1 }) });

const counter = ({ last = 52, day = TO } = {}) => ({ rows: [bare(last, day)] });
line('famine-caption-01', counter, [[{}, 'The bakery, Sunday morning. No bread since Thursday.'],
  [{ last: 50, day: 53 }, 'The bakery, Friday morning. No bread since Tuesday.']],
{ 'only since yesterday': { last: 54 }, 'more than a week': { last: 44 }, 'there was some': alter('STOCK', {}, { open: 3 }),
  'nobody looked': cut('STOCK', { d: 53 }) });

const lane = ({ street = 2, folk = [[NED, PEG], [JORY]], fed = [], last = 50,
  lives = street } = {}) => ({ rows: [bare(last), folk.map((f, i) => [plot(i, lives), house(i, f)]), plot(30, 5), house(30, [MAGDA]),
  supper(MAGDA, 0),
  folk.flat().map((x) => supper(x, fed.includes(x) ? 1 : 0))] });
line('famine-petition-01', lane,
  [[{}, 'There has been no bread since Tuesday. Last night three of us on Net Lane had no supper. I ask that grain be bought before '
  + 'anything else.'],
  [{ street: 6, folk: [[LUSK, 50, 51], [52, 53]], fed: [50], last: 52 },
    'There has been no bread since Thursday. Last night four of us on Chapel Rise had no supper. I ask that grain be bought before '
    + 'anything else.']],
{ 'one of them': { fed: [NED, PEG] }, 'a shop had some': alter('STOCK', { d: 54 }, { open: 1 }), 'only since yesterday': { last: 54 },
  'nobody lives there': cut('HOUSE') }, (o) => [o.folk ? LUSK : NED]);

const again = ({ who = PEG, last = 49, d = 53, sacks = 40, missed = 2, ship = 53,
  baker = ODO } = {}) => ({ rows: [bare(last, d - 1), row('SHIP', { d: ship, s: 4, cargo: { grain: sacks }, price: 1, sold: 1,
  buyers: [ODO], soldOutSlot: -1 }),
  row('LARDER', { d: ship, s: 3, food: 'grain', made: 0, landed: sacks, eaten: 0, handed: 0 }), sale(-2, baker, 'grain', 20, 3, ship, 4),
    sale(ODO, who, 'bread', 1, 4, d, 7), sale(ODO, JORY, 'bread', 1, 4, d, 8), sale(ODO, JORY, 'bread', 1, 4, TO, 8),
  Array.from({ length: missed }, (_, i) => supper(who, 0, d - 1 - i, missed - i))] });
line('famine-headline-03', again,
  [[{}, 'Bread on sale again after three days\nThe ship landed 40 sacks on Friday. The first loaf went to Peg Rudd, who had missed two '
  + 'suppers.'],
  [{ who: HECTOR, last: 47, d: 50, ship: 50, sacks: 12, missed: 3 },
    'Bread on sale again after two days\nThe ship landed twelve sacks on Tuesday. The first loaf went to Hector Plumb, who had missed '
    + 'three suppers.']],
{ 'one day without': { last: 51 }, 'missed one supper': { missed: 1 }, 'another baker had the grain': { baker: 14 },
  'some came by night': add(row('LANDING', { d: 53, s: 0, who: IVO, good: 'grain', n: 4, declared: false, due: 0, law: null })),
  'a shop had some': alter('STOCK', { d: 51 }, { open: 1 }), 'no ship': cut('SHIP') });

// ===== run out of town ===============================================================================================
const out = (o) => end('runout', { trust: 12, week: 5, ...o });
const OUSTED = { 'it ended otherwise': alter('END', {}, { how: 'below' }), 'trust was not below 15': alter('END', {}, { trust: 15 }) };
const guests = ({ who = NESSA, sums = [260, -16], here = [HECTOR, NED, who] } = {}) => ({ rows: [out(),
  sums.map((n, i) => [began(NOISE(`L${i + 1}`), 21 + 7 * i), ledger(who, n, n, TO, `L${i + 1}`)]), ledger(who, 900, 900, TO, 'L0'),
  here.map((x, i) => walks(x, i + 1))] });
line('run-out-of-town-gossip-03', guests,
  [[{}, 'Nessa came to the boat with the rest of us, to see the magistrate off. The laws had made Nessa a hundred and twenty-two '
  + 'shillings.'],
  [{ who: ODO, sums: [2] }, 'Odo came to the boat with the rest of us, to see the magistrate off. The laws had made Odo one shilling.']],
{ ...OUSTED, 'did not come': { here: [HECTOR, NED, JORY] }, 'lost by the laws': { sums: [10, -16] } }, () => [HECTOR]);

const loud = ({ l = NOISE(), n = 80, caught = 31, by = WILF, s = 11 } = {}) => ({ law: l,
  rows: [out(), began(l, 21), Array.from({ length: n }, (_, i) => walks(i + 20, i + 1, 11)),
  Array.from({ length: caught }, (_, i) => fine(i + 20, 12, TO, { s, by, spot: 14 }))] });
line('run-out-of-town-gossip-04', loud,
  [[{}, "There were eighty of us seeing the magistrate off, and Wilf fined thirty-one. There's still a law on noise."],
  [{ n: 40, caught: 1 }, "There were forty of us seeing the magistrate off, and Wilf fined one. There's still a law on noise."]],
{ ...OUSTED, 'nobody was fined': { caught: 0 }, 'somebody else fined them': { by: -1 }, 'at another hour': { s: 4 },
  'the law is gone': repealed, 'another kind of law': { l: BUCKET() } }, () => [20, WILF]);

const crowd = ({ who = LUSK, n = 180, times = 6, slot = 3 } = {}) => ({ rows: [out(),
  Array.from({ length: n }, (_, i) => walks(i ? 20 + i : who, i + 1, slot + (i ? 1 : 0))),
  Array.from({ length: times }, (_, i) => fine(who, 12, 30 + i))] });
line('run-out-of-town-headline-01', crowd,
  [[{}, 'Residents see magistrate off\nFirst on the quay, at six, was Rev. Tobit Lusk, vicar, fined six times this term. Another 179 '
  + 'followed.'],
  [{ who: MAGDA, n: 9, times: 2, slot: 5 },
    'Residents see magistrate off\nFirst on the quay, at ten, was Magda Quist, tavern keeper, fined twice this term. Another eight '
    + 'followed.']],
{ ...OUSTED, 'fined once': { times: 1 }, 'two came first': alter('BOAT', { order: 2 }, { order: 1 }),
  'somebody came at an earlier hour': alter('BOAT', { order: 3 }, { slot: 2 }), 'one other': { n: 2 } });

const loyal = ({ fans = [NESSA, 60, 61], n = 40, who = fans[0], gain = 244, absent = 0,
  extra = [] } = {}) => ({ rows: [out(), fans.map((x) => trust(x, 60, 58)), Array.from({ length: n }, (_, i) => trust(100 + i, 20, 9)),
  Array.from({ length: n - absent }, (_, i) => walks(100 + i, i + 1)), extra.map((x) => walks(x, 90)), ledger(who, gain)] });
line('run-out-of-town-headline-02', loyal,
  [[{}, 'Magistrate keeps support of three\nThe other 40 came to the boat. The three include Nessa Crake, rat catcher, who has made 122 '
  + 'shillings.'],
  [{ fans: [MAGDA, 60], n: 12, gain: 62 },
    'Magistrate keeps support of two\nThe other twelve came to the boat. The two include Magda Quist, tavern keeper, who has made 31 '
    + 'shillings.']],
{ ...OUSTED, 'one supporter': { fans: [NESSA] }, 'somebody stayed away': { absent: 1 }, 'a supporter came': { absent: 1, extra: [60] },
  'no gain': { gain: -2 }, 'at fifty exactly': alter('TRUST', { who: NESSA }, { new: 50 }) });

const procession = ({ l = NOISE(), who = LUSK, friend = MAGDA, times = 6, gain = 62, n = 90, here = [who, friend] } = {}) => ({ law: l,
  rows: [out(), began(l, 21), Array.from({ length: times }, (_, i) => fine(who, 12, 30 + i)), ledger(friend, 2, gain),
  here.map((x, i) => walks(x, i + 1)), Array.from({ length: n - 2 }, (_, i) => walks(50 + i, i + 3))] });
line('run-out-of-town-lead-01', procession,
  [[{}, 'Town walks magistrate to the boat\nThe magistrate left Port Verbatim on Sunday, after five weeks, in the boat the last one '
  + 'used. We counted 90 residents on the quay. '
  + 'Rev. Tobit Lusk, vicar, had been fined six times under one law, and came. Magda Quist had made 31 shillings from the same law, and '
  + 'came too. The law reads "No noise after ten at night". It is still in force.'],
[{ l: BUCKET(), who: PEG, friend: 28, times: 2, gain: 132, n: 61 },
  'Town walks magistrate to the boat\nThe magistrate left Port Verbatim on Sunday, after five weeks, in the boat the last one used. We '
  + 'counted 61 residents on the quay. '
  + 'Peg Rudd, weaver, had been fined twice under one law, and came. Agnes Mallory had made 66 shillings from the same law, and came '
  + 'too. The law reads "Every house must have a bucket". It is still in force.']],
{ ...OUSTED, 'fined once': { times: 1 }, 'the friend lost': { gain: -2 }, 'the friend stayed at home': { here: [LUSK] },
  'so did the other': { here: [MAGDA] }, 'the law is gone': repealed, 'its words were changed': amended });

line('run-out-of-town-caption-01', ({ week = 5 } = {}) => ({ rows: [out({ week })] }),
  [[{}, 'The rowing boat. Last used five weeks ago, by a magistrate.'],
  [{ week: 2 }, 'The rowing boat. Last used two weeks ago, by a magistrate.']], OUSTED);

const harmless = ({ laws = [TAX('L1'), RATS('L2')] } = {}) => ({ rows: [out(), laws.map((l, i) => began(l, 21 + 7 * i))] });
line('run-out-of-town-clerk-01', harmless, [[{}, 'There are two laws in force. Your departure is not an offence under any of them.'],
  [{ laws: [TAX('L1'), RATS('L2'), GEESE('L3')] }, 'There are three laws in force. Your departure is not an offence under any of them.']],
{ ...OUSTED, 'one law': { laws: [TAX('L1')] }, 'one of them forbids something': { laws: [TAX('L1'), RATS('L2'), NOISE('L3')] } });

// ===== week opening ==================================================================================================
const arrival = ({ who = RUTH, good = 'bucket', n = [5, 4], slot = 4, d = 21, week = ONE } = {}) => ({ week,
  rows: [began(RATS('L0'), 7), n.map((x) => sale(28, who, good, x, 14, d, slot))] });
line('week-opening-gossip-01', arrival, [[{}, "There's a new magistrate come, and no new law yet. Ruth bought nine buckets this morning."],
  [{ who: NESSA, good: 'cat', n: [2] }, "There's a new magistrate come, and no new law yet. Nessa bought two cats this morning."]],
{ 'one of them': { n: [1] }, 'a law was passed': add(began(NOISE(), 21)), 'the old one was scrapped': add(change('L0', 'repeal', 21)),
  'in the afternoon': { slot: 7 }, 'something to eat': { good: 'bread' }, 'the second week': { week: TWO, d: 28 } });

const early = ({ who = NESSA, l = RATS('L0'), good = 'rat', n = 40, s = 3, d = 21, week = ONE } = {}) => ({ law: l, week,
  rows: [began(l, 7), claim(who, n, d, { s, law: 'L0', good }), claim(who, 2, d, { s: 8, law: 'L0', good })] });
line('week-opening-gossip-02', early,
  [[{}, "New magistrate's here. The old notice is still up, so Nessa was at the courthouse by six with forty rats."],
  [{ who: JORY, l: law('L0', 'A shilling for every bucket', 'bounty surrender bucket amt=1c'), good: 'bucket', n: 2, s: 5 },
    "New magistrate's here. The old notice is still up, so Jory was at the courthouse by ten with two buckets."]],
{ 'one of them': { n: 1 }, 'the notice came down': add(change('L0', 'repeal', 21)), 'in the afternoon': { s: 7 },
  'geese go to the granary': { l: GEESE('L0'), good: 'goose' }, 'the second week': { week: TWO, d: 28 },
  'the law is new': alter('LAW', {}, { d: 21 }) });

const turns = ({ me = RUTH, who = HECTOR, mine = -8, theirs = -12, third_ = DORCAS, more = [] } = {}) => ({ week: [35, 41],
  rows: [began(NOISE('L1'), 21), began(BUCKET('L2'), 28), ledger(me, mine, mine, 34, 'L2'), ledger(who, theirs, theirs, 34, 'L1'),
  ledger(third_, 5, 5, 34, 'L2'), more] });
line('week-opening-gossip-03', turns,
  [[{}, "Last week's law cost me four shillings. The one before cost Hector six shillings. It's not been Dorcas's turn yet."],
  [{ me: PEG, who: NED, mine: -1, theirs: -4, third_: IVO },
    "Last week's law cost me sixpence. The one before cost Ned two shillings. It's not been Ivo's turn yet."]],
{ 'it cost the speaker nothing': { mine: 2 }, 'nor the other': { theirs: 2 }, 'two laws last week': { more: [began(TAX('L3'), 28)] },
  'no law last week': alter('LAW', { law: 'L2' }, { d: 22 }) }, (o) => [o.me ?? RUTH]);

const herd = ({ good = 'hen', who = HECTOR, owner = LETTICE, street = 2, n = 6, other = 0,
  asks = `ban own ${good === 'hen' ? 'chicken' : good}` } = {}) => ({ week: TWO,
  rows: [petition(who, asks, good, 28), plot(0, street), plot(1, street), plot(2, street === 5 ? 4 : 5), house(0, [owner]),
  house(1, [NED, PEG]), house(2, [who]),
  hold(owner, good, n, 27), hold(NED, good, other, 27)] });
line('week-opening-gossip-04', herd,
  [[{}, "There's a petition gone in about the hens on Net Lane. Hector wrote it. Lettice owns them all."],
  [{ good: 'pig', who: RUTH, owner: BUTCHER(), street: 5, n: 2 },
  "There's a petition gone in about the pigs on Bell Street. Ruth wrote it. Perpetua owns them all."]],
{ 'one of them': { n: 1 }, 'a neighbour has one': { other: 1 }, 'the owner signed': add(petition(LETTICE, 'x', 'hen', 28)),
  'it asks for no law': { asks: 'repeal obj=hen' }, 'some run wild': { good: 'goose' } });
function BUTCHER() { return 19; }

const regrets = ({ who = ODO, l = law('L1', 'No loaf over two shillings', 'cap sell bread amt=2c'), good = 'bread', d = 28,
  asks = `repeal obj=${good}`, by = 'L1' } = {}) => ({ law: l, week: TWO,
  rows: [began(l, 21), petition(who, l.short, good, 21, by), petition(who, asks, good, d)] });
line('week-opening-gossip-06', regrets,
  [[{}, 'Odo was at the courthouse on Monday, asking them to scrap "No loaf over two shillings". Last week Odo was there asking for it.'],
  [{ who: PEG, l: BUCKET(), good: 'bucket' },
    'Peg was at the courthouse on Monday, asking them to scrap "Every house must have a bucket". Last week Peg was there asking for it.']],
{ 'asked for something else': { asks: 'cap sell bread amt=1c' }, 'it was not their law': { by: 'L2' },
  'another law may be meant': add(began(NOISE('L2'), 21)), 'its words were changed': add(change('L1', 'amend', 27)),
  'the law is older': alter('LAW', {}, { d: 14 }) });

const fifth = ({ who = IVO, live = 5, under = 2, gain = 52 } = {}) => ({ week: WEEK,
  rows: [Array.from({ length: live }, (_, i) => began(NOISE(`L${i + 1}`), 21 + (i % 4) * 7)),
  Array.from({ length: under }, (_, i) => [fine(who, 4, 44 + i, { law: `L${i + 1}` }), ledger(who, -4, -4, 48, `L${i + 1}`)]),
  under < live ? ledger(who, gain, gain, 48, `L${live}`) : []] });
line('week-opening-headline-02', fifth,
  [[{}, 'Week opens with five laws in force\nLast week Ivo Sard, harbourmaster, was fined under two of them and made 26 shillings from '
  + 'the rest.'],
  [{ who: MAGDA, live: 3, under: 1, gain: 2 },
    'Week opens with three laws in force\nLast week Magda Quist, tavern keeper, was fined under one of them and made one shilling from '
    + 'the rest.']],
{ 'two laws': { live: 2, under: 1 }, 'not fined': { under: 0 }, 'no gain from the rest': { gain: -2 }, 'fined under all': { under: 5 } });

const stocked = ({ who = RUTH, good = 'bucket', n = [40, 21], d = 25, asked_ = 26, asks = `require own ${good} amt=1i#household`,
  left = 61 } = {}) => ({ week: TWO, rows: [n.map((x) => sale(28, who, good, x, 14, d)), petition(who, asks, good, asked_),
  hold(who, good, left, 27)] });
line('week-opening-headline-03', stocked,
  [[{}, "Petitioner asks for a bucket in every house\nThe petition came on Saturday from Ruth Garrow, constable's mother, who had bought "
  + "61 on Friday."],
  [{ who: NESSA, good: 'cat', n: [14], d: 23, left: 14, asked_: 28 },
    'Petitioner asks for a cat in every house\nThe petition came on Monday from Nessa Crake, rat catcher, who had bought 14 on '
    + 'Wednesday.']],
{ 'two of them': { n: [2] }, 'sold again': { left: 2 }, 'bought the same day': { asked_: 25 },
  'it asks for another thing': { asks: 'ban own bucket' }, 'not for every house': { asks: 'require own bucket amt=1i' } });

const lucky = ({ who = OTTILIE, gains = [30, 40, 18], old = -4 } = {}) => ({ week: WEEK,
  rows: [old ? [began(TAX('L1'), 21), ledger(who, old, old, 27, 'L1')] : [],
  gains.map((n, i) => [began(NOISE(`L${i + 2}`), 28 + 7 * i), ledger(who, n, n, 48, `L${i + 2}`)])] });
line('week-opening-petition-01', lucky,
  [[{}, 'I ask for a law this week. I do not mind which. The last three have brought me forty-four shillings between them.'],
  [{ who: IVO, gains: [2, 4], old: 0 },
    'I ask for a law this week. I do not mind which. The last two have brought me three shillings between them.']],
{ 'one law': { gains: [30] }, 'the last one cost them': { gains: [30, 40, -2] } }, (o) => [o.who ?? OTTILIE]);

const soldOut = ({ who = LETTICE, good = 'goose', d = 25, had = 7, left = 0, others = 3 } = {}) => ({ week: TWO,
  rows: [hold(who, good, had, d - 1), sale(who, JORY, good, 7, 12, d), days(d, 27, (x) => hold(who, good, left, x)),
  hold(JORY, good, others, 27), hold(-1, good, left + others, 27)] });
line('week-opening-petition-02', soldOut,
  [[{}, 'I ask for a law against geese. I would have asked before, but I only sold mine on Friday.'],
  [{ who: 19, good: 'pig', d: 27, had: 2, others: 1 },
  'I ask for a law against pigs. I would have asked before, but I only sold mine on Sunday.']],
{ 'some are left': { left: 1 }, 'nobody else has any': { others: 0 }, 'a week before': { d: 20 }, 'they were never theirs': { had: 0 } },
  (o) => [o.who ?? LETTICE]);

const inherits = ({ l = RATS('L0'), who = NESSA, sum = 80, total = 90, more = [], week = ONE } = {}) => ({ law: l, week,
  rows: [began(l, 7), ledger(who, 10, 10, 20 - 7, 'L0'), ledger(who, sum, total, week[0] - 1, 'L0'), more] });
line('week-opening-petition-03', inherits,
  [[{}, 'You are new, and will want to look round first. I ask you to begin with something other than "Two shillings for every dead '
  + 'rat". It brings me forty shillings a week.'],
  [{ l: NOISE('L0'), who: MAGDA, sum: 62 },
    'You are new, and will want to look round first. I ask you to begin with something other than "No noise after ten at night". It '
    + 'brings me thirty-one shillings a week.']],
{ 'nothing last week': { sum: 0 }, 'the second week': { week: TWO }, 'its words were changed': { more: [change('L0', 'amend', 14)] },
  'it is gone': { more: [change('L0', 'repeal', 14)] } }, (o) => [o.who ?? NESSA]);

const handover = ({ l = RATS('L0'), good = 'rat', rate = 4, who = NESSA, mine = 91, others = [30, 19], more = [], week = ONE,
  looked = 20 } = {}) => ({ law: l, week, rows: [began(l, 7), days(14, looked, (d) => chest(900, d)),
  claim(who, mine, 15, { law: 'L0', good, paid: mine * rate }),
  others.map((n, i) => claim(20 + i, n, 16, { law: 'L0', good, paid: n * rate })),
    flow(-(mine + others.reduce((a, b) => a + b, 0)) * rate, 16, 'L0'), more] });
line('week-opening-clerk-01', handover,
  [[{}, 'You inherit "Two shillings for every dead rat". It costs us 40 shillings a day. Nessa Crake collects 26 shillings.'],
  [{ l: GEESE('L0'), good: 'goose', rate: 24, who: LETTICE, mine: 7, others: [6, 1] },
    'You inherit "Twelve shillings for every goose". It costs us 24 shillings a day. Lettice Dray collects twelve shillings.']],
{ 'somebody collects as much': { others: [91] }, 'another old law': { more: [began(NOISE('C1'), 14)] },
  'its words were changed': { more: [change('L0', 'amend', 14)] }, 'a day was not counted': { looked: 19 },
  'the second week': { week: TWO } });

const shortest = ({ l = law('L1', 'No goats', 'ban own pig'), n = [31, 8, 5], old = 0,
  long = 'No noise after ten at night' } = {}) => ({ law: l, week: WEEK,
  rows: [began(l, 21), began({ ...NOISE('L2'), typed: long }, 28), began(BUCKET('L3'), 35),
  n.map((x, i) => Array.from({ length: x }, (_, j) => ledger(j, 2, 2, 48, `L${i + 1}`))),
    Array.from({ length: old }, (_, j) => ledger(j, 2, 2, 20, 'L0'))] });
line('week-opening-clerk-02', shortest, [[{}, 'Your shortest law is "No goats". It takes up 31 of the 44 entries in my book.'],
  [{ l: law('L1', 'Everyone must have a job', 'ban own pig'), n: [22, 10, 8], old: 20 },
  'Your shortest law is "Everyone must have a job". It takes up 22 of the 60 entries in my book.']],
{ 'another has more': { n: [31, 32, 5] }, 'another is as short': { long: 'No noise' }, 'one is gone': add(change('L3', 'repeal', 42)),
  'one was changed': add(change('L2', 'amend', 42)) });

const pile = ({ good = 'rat', who = NESSA, mine = 5, others = 4, answered = 0 } = {}) => ({ week: TWO,
  rows: [Array.from({ length: mine }, (_, i) => petition(who, 'x', good, 21 + i, i < answered ? 'L1' : null)),
  Array.from({ length: others }, (_, i) => petition(20 + i, 'x', good, 24)), petition(who, 'x', 'gin', 22)] });
line('week-opening-notice-01', pile,
  [[{}, 'COURTHOUSE. Petitions about rats will be heard on Monday. We have nine. Nessa Crake need not send any more.'],
  [{ good: 'bread', who: HECTOR, mine: 2, others: 0 },
    'COURTHOUSE. Petitions about bread will be heard on Monday. We have two. Hector Plumb need not send any more.']],
    { 'one each': { mine: 1 }, 'they were answered': { mine: 3, answered: 2 } });

// ===== trust =========================================================================================================
const up = (from = 48, to = 51) => [trust(70, from, to), trust(71, from, to)],
  ROSE = { 'trust did not rise': (s) => add(trust(72, 90, 1))(s) }, FELL = { 'trust did not fall': (s) => add(trust(72, 1, 99))(s) };
const cheerful = ({ me = HECTOR, who = MAGDA, mine = [2, 2], theirs = [38],
  now = 62 } = {}) => ({ rows: [up(), trust(me, 60, now), mine.map((n) => fine(me, n, 50)), theirs.map((n) => fine(who, n, 51))] });
line('trust-rising-gossip-01', cheerful,
  [[{}, "I've no complaints about the magistrate this week. I was fined two shillings. Magda was fined nineteen shillings."],
  [{ me: PEG, who: NESSA, mine: [1], theirs: [20] },
    "I've no complaints about the magistrate this week. I was fined sixpence. Nessa was fined ten shillings."]],
{ ...ROSE, 'the speaker thinks less': { now: 59 }, 'the other was fined less': { theirs: [2] }, 'the speaker was not fined': { mine: [] } },
  (o) => [o.me ?? HECTOR]);

const culprit = ({ l = NOISE(), who = MAGDA, on = [30, 40, 50], other = [], more = [] } = {}) => ({ law: l,
  rows: [up(), began(l, 21), on.map((d) => offence(who, d)), other.map((d) => offence(ODO, d)), more] });
line('trust-rising-gossip-04', culprit, [[{}, 'Nobody\'s broken "No noise after ten at night" since Tuesday. It was only ever Magda.'],
  [{ l: BUCKET(), who: JORY, on: [44, 54] }, 'Nobody\'s broken "Every house must have a bucket" since Saturday. It was only ever Jory.']],
{ ...ROSE, 'somebody else broke it too': { other: [31] }, 'once only': { on: [50] }, 'broken today': { on: [50, 55] },
  'weeks ago': { on: [30, 47] }, 'the law is gone': repealed, 'its words were changed': amended });

const loaves = ({ who = PEG, was = [8, 9], now = [4, 5], one = [1], many = [2, 1], cause = [began(CAP(2), 49)] } = {}) => ({ law: CAP(2),
  rows: [up(), cause, was.map((p, i) => price(1 + i * 13, 'bread', p, 48)), now.map((p, i) => price(1 + i * 13, 'bread', p, TO)),
  one.map((n) => sale(ODO, who, 'bread', n, 8, 45)), many.map((n) => sale(ODO, who, 'bread', n, 4, 52))] });
line('trust-rising-gossip-06', loaves,
  [[{}, "A loaf was four shillings last week and it's two shillings now. Peg bought one last week. This week it was three."],
  [{ who: JORY, was: [5], now: [4], many: [1, 1], cause: [began(CAP(1), 42), change('L1', 'repeal', 49)] },
    "A loaf was two shillings and sixpence last week and it's two shillings now. Jory bought one last week. This week it was two."]],
{ ...ROSE, 'one shop is no cheaper': { now: [4, 8] }, 'bought two last week': { one: [1, 1] }, 'bought one this week': { many: [1] },
  'the law is old': { cause: [began(CAP(2), 35)] } });

const restful = ({ from = 48.2, to = 51.6, more = [], start = 42 } = {}) => ({ rows: [up(from, to), began(NOISE(), start), more] });
line('trust-rising-headline-02', restful,
  [[{}, 'Magistrate passes no law; trust reaches 51\nNothing was amended or scrapped either. Last week there was a new law, and trust '
  + 'was 48.'],
  [{ from: 19, to: 24 },
    'Magistrate passes no law; trust reaches 24\nNothing was amended or scrapped either. Last week there was a new law, and trust was '
    + '19.']],
{ ...ROSE, 'the figures print the same': { from: 51.1 }, 'one was scrapped': { more: [change('L1', 'repeal', 49)] },
  'one was passed': { more: [began(BUCKET('L2'), 49)] }, 'none the week before': { start: 35 } });

const freed = ({ l = NOISE(), who = [MAGDA, LUSK, JORY], now = 55, d = 49 } = {}) => ({ law: l,
  rows: [up(), began(l, 21), who.map((x) => [fine(x, 4, 40), trust(x, 40, now)]), fine(ODO, 4, 40), trust(ODO, 40, 30),
  change('L1', 'repeal', d)] });
line('trust-rising-headline-03', freed,
  [[{}, 'Magistrate wins over three residents\nEach of them had been fined under "No noise after ten at night". It was scrapped on '
  + 'Monday.'],
  [{ l: BUCKET(), who: [HECTOR, RUTH] },
    'Magistrate wins over two residents\nEach of them had been fined under "Every house must have a bucket". It was scrapped on Monday.']],
{ ...ROSE, 'one of them': { who: [MAGDA] }, 'they think less': { now: 39 }, 'scrapped before': { d: 42 },
  'its words were changed': amended });

const down = () => up(55, 41);
const turning = ({ l = NOISE(), who = RUTH, d = 49, sum = 6, old = 54, now = 47, hurt = -6, more = [] } = {}) => ({ law: l,
  rows: [down(), began(l, 21), trust(who, old, now), fine(who, sum, d), feels(who, hurt, d, 'fined', { law: 'L1' }), ledger(who, -sum),
  more] });
line('trust-falling-gossip-01', turning,
  [[{}, 'I\'d nothing against the magistrate until Monday. That was when "No noise after ten at night" cost me three shillings.'],
  [{ l: BUCKET(), who: HECTOR, sum: 2, old: 51, now: 44, hurt: -7 },
    'I\'d nothing against the magistrate until Monday. That was when "Every house must have a bucket" cost me one shilling.']],
{ ...FELL, 'against already': { old: 50 }, 'still for': { now: 51 }, 'it would have turned anyway': { hurt: -2 },
  'it cost something on another day': { more: [fine(RUTH, 2, 52)] }, 'the law cost more than that day did': alter('LEDGER', {},
  { sum: -9 }), 'its words were changed': amended }, (o) => [o.who ?? RUTH]);

const honest = ({ me = RUTH, who = MAGDA, cost = -22, gain = 62, laws = 3,
  mine = [] } = {}) => ({ rows: [down(), Array.from({ length: 4 }, (_, i) => began(NOISE(`L${i + 1}`), 21 + 7 * i)), ledger(me, cost),
  ledger(who, gain), Array.from({ length: laws }, (_, i) => offence(who, 40 + i, `L${i + 1}`)), mine] });
line('trust-falling-gossip-05', honest,
  [[{}, "I've kept every law they've put up, and I'm eleven shillings down. Magda's broken three of them, and is thirty-one shillings up."],
  [{ me: HECTOR, who: PEG, cost: -2, gain: 1, laws: 2 },
    "I've kept every law they've put up, and I'm one shilling down. Peg's broken two of them, and is sixpence up."]],
{ ...FELL, 'the speaker broke one': { mine: [offence(RUTH, 30)] }, 'the speaker gained': { cost: 2 }, 'the other lost': { gain: -2 },
  'one law': { laws: 1 } }, (o) => [o.me ?? RUTH]);

const confidence = ({ l = NOISE(), street = 3, folk = [[LUSK, 50], [51], [52, 53]], who = LUSK, d = 50, spared = [],
  mood = 30 } = {}) => ({ law: l, rows: [down(), began(l, 21), petition(who, l.short, null, 20, 'L1'),
  folk.map((f, i) => [plot(i, street), house(i, f), trust(f[0], 50, mood), spared.includes(i) ? [] : fine(f[0], 4, i ? 40 : d)]),
  plot(40, 1), house(40, [ODO])] });
line('trust-falling-headline-03', confidence,
  [[{}, 'Magistrate loses confidence of Hook Street\nAll three households were fined under one law. Rev. Tobit Lusk, who asked for it, '
  + 'was fined on Tuesday.'],
  [{ street: 2, folk: [[PEG], [51], [52], [54]], who: PEG, d: 53 },
    'Magistrate loses confidence of Net Lane\nAll four households were fined under one law. Peg Rudd, who asked for it, was fined on '
    + 'Friday.']],
{ ...FELL, 'one house was not': { spared: [1] }, 'two households': { folk: [[LUSK], [51]] },
  'the petitioner lives elsewhere': alter('PETITION', {}, { who: ODO }), 'that street thinks better': { mood: 60 },
  'another law': alter('PETITION', {}, { answeredBy: 'L2' }) });

const copied = ({ l = CAP(2), who = NESSA, gain = 80, sad = HECTOR, cost = 6, n = 31, bad = [offence(MAGDA, 40, 'L2')], from = -1,
  d = 49 } = {}) => ({ law: l, rows: [down(), began(l, d), idea(who, from, 50, { nth: 1 }),
  Array.from({ length: n }, (_, i) => idea(40 + i, who, 51 + i % 4)), ledger(who, gain), ledger(sad, -cost), bad] });
line('trust-falling-lead-01', copied,
  [[{}, 'Trust in magistrate falls to 41\nTrust in the magistrate fell this week from 55 to 41. The law "No loaf may cost more than 2 '
  + 'shillings" took effect on Monday. '
  + 'Nessa Crake, rat catcher, found a way to keep it and be 40 shillings better off. By Sunday 31 other residents were keeping it in '
  + 'the same way. Hector Plumb has also kept it, and is three shillings worse off.'],
[{ l: BUCKET(), who: IVO, gain: 2, sad: PEG, cost: 1, n: 2 },
  'Trust in magistrate falls to 41\nTrust in the magistrate fell this week from 55 to 41. The law "Every house must have a bucket" took '
  + 'effect on Monday. '
  + 'Ivo Sard, harbourmaster, found a way to keep it and be one shilling better off. By Sunday two other residents were keeping it in '
  + 'the same way. Peg Rudd has also kept it, and is sixpence worse off.']],
{ ...FELL, 'one copied it': { n: 1 }, 'they learned it from somebody': { from: 60 }, 'it broke the law': { bad: [offence(NESSA, 51)] },
  'so did a copier': { bad: [offence(41, 51)] }, 'the friend broke it': { bad: [offence(HECTOR, 51)] }, 'nobody was counting': { bad: [] },
  'no gain': { gain: -2 }, 'the friend gained': { cost: -4 }, 'an older law': { d: 42 },
    'its words were changed': add(change('L1', 'amend', 49)) });

const dear = ({ l = { ...TAX(), fine: 2 }, cost = 14, n = 6, idle = 0 } = {}) => ({ law: l,
  rows: [down().map((r) => [r[0], { ...r[1], who: r[1].who - 50 }]), began(l, 21),
  Array.from({ length: n }, (_, i) => [trust(80 + i, 50, 40), ledger(80 + i, -cost)]), ledger(20, -cost), ledger(21, -cost),
  Array.from({ length: idle }, (_, i) => trust(120 + i, 50, 40)), fine(MAGDA, 2, 50), offence(MAGDA, 50), trust(MAGDA, 50, 40),
  ledger(MAGDA, -200)] });
line('trust-falling-caption-01', dear, [[{}, 'To keep the law, seven shillings. To break it, one shilling.'],
  [{ l: { ...TAX(), fine: 1 }, cost: 4 }, 'To keep the law, two shillings. To break it, sixpence.']],
{ ...FELL, 'the fine is higher': { cost: 2 }, 'most paid nothing': { idle: 100 }, 'no fine': { l: TAX() }, 'the law is gone': repealed });

const taught = ({ who = JORY, from = IVO, act = 'relabel', good = 'bread', fines = [],
  learned = 45 } = {}) => ({ rows: [down(), idea(who, from, learned, { act: 'relabel', good }), fine(who, 6, 50, { act, good }), fines] });
line('trust-falling-caption-02', taught, [[{}, 'Jory Bick, fined. Ivo Sard, who showed Jory how, was not.'],
  [{ who: LUSK, from: OTTILIE, good: 'gin' }, 'Rev. Tobit Lusk, fined. Ottilie Marsh, who showed Tobit how, was not.']],
{ ...FELL, 'fined for something else': { act: 'steal' }, 'so was the friend': { fines: [fine(IVO, 2, 40)] },
  'thought of it alone': { from: -1 }, 'learned it later': { learned: 51 } });

const secret = ({ l = CAP(2), folk = [[HECTOR], [40, 41], [42]], wise = [40, 41], bad = [offence(MAGDA, 40, 'L2')],
  street = 4 } = {}) => ({ law: l, rows: [down(), began(l, 21), folk.map((f, i) => [plot(i, street), house(i, f)]),
  wise.map((x) => idea(x, 90, 50)), idea(90, -1, 49), bad] });
line('trust-falling-petition-02', secret,
  [[{}, 'I have two neighbours with a way round "No loaf may cost more than 2 shillings", and none will show me. I ask you to ban it or '
  + 'have it taught.'],
  [{ l: BUCKET(), folk: [[RUTH], [40, 41, 42], [43]], wise: [40, 41, 42, 43] },
    'I have four neighbours with a way round "Every house must have a bucket", and none will show me. I ask you to ban it or have it '
    + 'taught.']],
{ ...FELL, 'one neighbour': { wise: [40] }, 'everybody knows': { wise: [HECTOR, 40, 41, 42] },
  'it is not lawful': { bad: [offence(40, 51)] }, 'nobody was counting': { bad: [] }, 'the law is gone': repealed,
  'its words were changed': amended, 'nobody lives there': cut('HOUSE') }, (o) => [o.folk ? RUTH : HECTOR]);

// ---- logs that used to print something false ----------------------------------------------------------------------------
// Each is a scene that is true, changed in one thing that makes its sentence a lie.
const two = (...fs) => (s) => fs.reduce((x, f) => f(x), s);
const LIES = [
  ['win-gossip-02', 'Ivo paid one of her fines, so without them there would be less', add(fine(MAGDA, 10, 33, { payer: IVO }))],
  ['win-gossip-04', 'the law had been set aside a fortnight before it was scrapped', two(() => leftover({ ended: 42 }),
    alter('CLAIM', {}, { d: 23 }), add(change('L1', 'suspend', 28)))],
  ['win-gossip-04', 'most of them were bred since', alter('HOLD', { d: 40 }, { n: 12 })],
  ['win-gossip-04', 'another law came to pay for them later', add(began(TAX('L2'), 28),
    row('LAW', { d: 35, s: 0, law: 'L2', op: 'amend', do: ['bounty'], typed: 'Pay for rats', toWit: null, oldText: '', newText: '' }))],
  ['win-headline-01', 'the money was counted at breakfast, and spent after it', two(cut('MONEY', { s: 11 }),
    add(coins(NESSA, 38, 28), coins(NESSA, 282, TO), sale(ODO, NESSA, 'cloth', 20, 10, TO, 6)))],
  ['win-gossip-06', 'it was poor money, and no law', alter('LEDGER', {}, { law: 'relief' })],
  ['win-headline-01', 'it was poor money, and no law', alter('LEDGER', { sum: 200 }, { law: 'relief' })],
  ['win-headline-05', 'they asked for a law on the price of grain', { asks: 'cap sell grain amt=2c' }],
  ['win-headline-05', 'a law pays bakers to sell cheaply', add(began(law('L1', 'x', 'subsidise sell bread amt=1c'), 35))],
  ['win-headline-05', 'both prices read the same', { was: [2.02], now: [1.98] }],
  ['win-headline-05', 'the town bought it by law', add(claim(NED, 2, 40, { good: 'bread' }))],
  ['win-lead-01', 'he asked for another law, and got this one', alter('PETITION', {}, { asks: 'ban noise h=22-6' })],
  ['win-lead-01', 'somebody made more from the law before the term', add(ledger(IVO, 400, 400, 20, 'L0'))],
  ['bankrupt-gossip-01', 'money came in at dawn on Sunday, and the balance may have been taken before it',
    two(() => paidOut({ week: [300, 200, 90, 60, 40, 10, 0] }), cut('END'), add(flow(50, TO, null, 'market', { s: 3 })))],
  ['bankrupt-gossip-02', 'another law took in rats that nobody paid for', add(owed(NED, 9, 40, { law: 'L2' }))],
  ['bankrupt-gossip-02', 'gin goes off', { l: law('L1', 'x', 'bounty surrender gin amt=2c'), good: 'gin' }],
  ['bankrupt-gossip-04', 'Ivo paid one of the fines', alter('FINE', { d: 31 }, { payer: IVO })],
  ['bankrupt-gossip-04', 'a tax under the same law cost her more', alter('LEDGER', {}, { sum: -90 })],
  ['bankrupt-headline-02', 'the fines print the same', { was: 50.2, now: 50 }],
  ['bankrupt-headline-03', 'the loan was spent long ago, and this was other money', add(chest(-5, 45))],
  ['bankrupt-headline-03', 'there was a second loan', add(loan(IVO, 100, 'L2', 50))],
  ['bankrupt-headline-04', 'the money was counted at breakfast, and spent after it', two((x) => ({ ...x, rows: flat(x.rows).map(([k, f]) =>
    [k, k === 'MONEY' && f.s === 11 ? { ...f, s: 4 } : f]) }), add(sale(ODO, NESSA, 'cloth', 20, 10, TO, 6)))],
  ['bankrupt-headline-04', 'somebody with more was not counted that evening', two(cut('MONEY', { s: 11, who: NESSA }),
    add(coins(NESSA, 282, TO)))],
  ['bankrupt-lead-01', 'the chest had been empty since Monday, and nobody had come',
    (s) => [49, 50, 51, 52].reduce((x, d) => alter('TREASURY', { d }, { balance: -30 })(x), s)],
  ['bankrupt-lead-01', 'others were still paid afterwards', add(claim(DORCAS, 1, 54))],
  ['bankrupt-lead-01', 'one of those in the line is a sailor', add(owed(210, 3, 52, { place: 9 }))],
  ['bankrupt-lead-01', 'she broke a law before the term', add(offence(NESSA, 12))],
  ['bankrupt-clerk-01', 'the two sums print the same', { close: 3.98 }],
  ['bankrupt-clerk-01', 'the law was changed since, and four is another figure in it', add(row('LAW', { d: 42, s: 0, law: 'L1', op: 'amend',
    do: ['bounty'], typed: 'A shilling a rat, four a day', toWit: null, oldText: '', newText: '', amounts: [2, 4] }))],
  ['famine-gossip-01', 'the house had ten, and ate the rest', alter('HOLD', { d: 49 }, { n: 10 })],
  ['famine-gossip-01', 'they bought more that day', add(sale(ODO, JORY, 'bread', 2, 4, 50))],
  ['famine-gossip-03', 'he bakes for somebody else, and bought his supper', cut('SALE', { made: 'bread' })],
  ['famine-gossip-03', 'the two sums print the same', { sum: 8, ship: 8.01 }],
  ['famine-headline-01', 'the town hands out loaves', add(larder(54, 'bread', { made: 0, handed: 200 }))],
  ['famine-headline-01', 'a bakery has bread again, and has sold none yet', alter('STOCK', { d: TO }, { close: 40 })],
  ['famine-headline-01', 'one of those without supper is a sailor', add(supper(210, 0))],
  ['famine-lead-01', 'the town hands out loaves', add(larder(54, 'bread', { made: 0, handed: 200 }))],
  ['famine-lead-01', 'the cost and the price print the same', { cost: 4.02 }],
  ['famine-lead-01', 'the law is only for what sailors are charged',
    (s) => ({ ...s, law: law('L1', s.law.typed, 'cap sell bread amt=2c to=sailor') })],
  ['famine-caption-01', 'bread was landed', add(larder(54, 'bread', { made: 0, landed: 9 }))],
  ['famine-petition-01', 'the town hands out loaves', add(larder(54, 'bread', { made: 0, handed: 200 }))],
  ['famine-headline-03', 'by Sunday there was none again', cut('SALE', { made: 'bread', d: TO })],
  ['famine-headline-03', 'the town had handed out loaves', add(larder(51, 'bread', { made: 0, handed: 200 }))],
  ['run-out-of-town-gossip-04', 'they were fined at the tavern', alter('FINE', {}, { spot: 9 })],
  ['run-out-of-town-gossip-04', 'the law is about music', { l: law('L1', 'No music after ten', 'ban music h=22-6') }],
  ['run-out-of-town-gossip-04', 'fined at an hour at which somebody else walked',
    two(() => loud({ caught: 1, s: 5 }), add(walks(150, 81, 5)))],
  ['run-out-of-town-headline-02', 'a sailor came, and one resident did not', { absent: 1, extra: [210] }],
  ['run-out-of-town-lead-01', 'some on the quay were sailors', add(walks(210, 91))],
  ['run-out-of-town-caption-01', 'smugglers have rowed since', add(row('WHY', { d: 40, s: 11, who: IVO, act: 'nightrun', good: 'gin' }))],
  ['week-opening-gossip-04', 'the petition is about Hook Street', { asks: 'ban own chicken at=hook_street' }],
  ['week-opening-gossip-04', 'there are hens on other streets', add(hold(HECTOR, 'hen', 3, 27))],
  ['week-opening-gossip-04', 'it asks in plain words that the hens be left alone', { asks: 'Leave the hens be' }],
  ['week-opening-gossip-04', 'it asks for buckets', { asks: 'require own bucket amt=1i#household' }],
  ['week-opening-gossip-04', 'it comes on Thursday', alter('PETITION', {}, { d: 31 })],
  ['week-opening-gossip-04', 'one house was never counted', add(plot(9, 2))],
  ['week-opening-gossip-06', 'last week the petition was for another law', alter('PETITION', { d: 21 }, { asks: 'ban own pig' })],
  ['week-opening-headline-02', 'a law ran out this morning', add(change('L4', 'expire', 49))],
  ['week-opening-headline-03', 'it asks for buckets on one street', { asks: 'require own bucket amt=1i#household at=hook_street' }],
  ['week-opening-headline-03', 'it asks for three in every house', { asks: 'require own bucket amt=3i#household' }],
  ['week-opening-headline-03', 'it is a petition about cats', alter('PETITION', {}, { asks: 'require own cat amt=1i#household' })],
  ['week-opening-headline-03', 'it came last Monday, not today', two(() => stocked({ d: 18, asked_: 21 }))],
  ['week-opening-clerk-02', 'a law ran out this morning', add(change('L3', 'expire', 49))],
  ['week-opening-clerk-02', 'the shortest is not theirs', (s) => ({ ...s, law: { ...s.law, id: 'L0' },
    rows: flat(s.rows).map(([k, f]) => [k, f.law === 'L1' ? { ...f, law: 'L0' } : f]) })],
  ['trust-rising-gossip-06', 'both prices read the same', { was: [4.02], now: [3.98] }],
  ['trust-rising-gossip-06', 'the cap is on gin', (s) => ({ ...s, law: law('L1', 'x', 'cap sell gin amt=2c; ban export bread') })],
  ['trust-falling-gossip-01', 'something else had turned them the day before', { d: 50, more: [feels(RUTH, -6, 49, 'hunger')] }],
  ['trust-falling-gossip-01', 'something else turned them the same day', { more: [feels(RUTH, -6, 49, 'hunger')] }],
  ['trust-falling-headline-03', 'one house on the street was never counted', add(plot(8, 3))],
  ['trust-falling-headline-03', 'he had asked for another law', alter('PETITION', {}, { asks: 'ban own pig' })],
  ['trust-falling-caption-01', 'nobody was counting who broke it', cut('OFFENCE')],
  ['trust-falling-caption-01', 'the cost and the fine print the same', { l: { ...TAX(), fine: 13.9 } }],
  ['trust-falling-caption-02', 'he learned it after the fine, the same day',
    two(() => taught({ learned: 50 }), alter('IDEA', {}, { s: 9 }))],
  ['trust-falling-petition-02', 'those who know are in the same house', { folk: [[HECTOR, 40, 41]] }],
];

// ---- the tests ------------------------------------------------------------------------------------------------------
const FILE = Object.values(LINES).filter((l) => l.file === 'endings').map((l) => l.id);
test('every line of the file is bound, or dropped with a reason, and every bound line has its cases', () => {
  assert.deepEqual([...Object.keys(binders), ...Object.keys(DROPPED)].sort(), [...FILE].sort());
  assert.deepEqual(Object.keys(CASES).sort(), Object.keys(binders).sort());
  for (const why of Object.values(DROPPED)) assert.ok(why.length > 20); });

for (const [id, { scene, ways, fails, people }] of Object.entries(CASES)) test(id, () => {
  assert.ok(ways.length >= 2, 'at least two fillings');
  for (const [o, text] of ways) { const made = claims(id, scene(o)), hit = made.find((x) => x.text === text);
    if (process.env.SHOW) console.log(`${hit ? '  ' : '! '}${id}\n     ${(hit ?? made[0])?.text ?? '(nothing)'}`);
    assert.ok(hit, `wanted: ${text}\n   got: ${made.map((x) => x.text).join('\n        ') || 'nothing'}`);
    for (const who of people?.(o) ?? []) assert.ok(hit.people?.includes(who), `${who} is involved, and is not in people`); }
  for (const [clause, o] of Object.entries(fails)) { const made = claims(id, typeof o === 'function' ? o(scene()) : scene(o));
    assert.deepEqual(made.map((x) => x.text), [], `${clause}: it should fall silent`); } });

test('a town with an empty log, and a law that did nothing, give no line and no error', () => {
  for (const id of Object.keys(binders)) for (const l of [null, RATS()]) {
    assert.deepEqual(claims(id, { law: l, rows: l ? [began(l, 21)] : [] }), [], id); } });

for (const [id, what, o] of LIES) test(`${id} is not fooled: ${what}`, () => {
  const { scene } = CASES[id], s = typeof o === 'function' ? o(scene()) : scene(o);
  assert.deepEqual(claims(id, s).map((x) => x.text), []); });

test('every line bound here has been read against its condition by somebody who did not write it', () => {
  const signed = JSON.parse(readFileSync(new URL('./endings.reviewed.json', import.meta.url), 'utf8'));
  assert.deepEqual(signed.map((x) => x.id).sort(), Object.keys(binders).sort());
  for (const x of signed) assert.equal(x.by, 'factcheck-endings'); });
