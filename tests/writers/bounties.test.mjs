// node --test "tests/writers/bounties.test.mjs"   The lines of lab/writing/bounties.json, on small logs from the real recorder.
// Every bound line is printed twice from different weeks, word for word. Then its conditions are broken one at a time, and it must
// fall silent. SHOW=1 prints all sentences, for reading aloud. What the engine really writes is not tested here.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createLog, createRecords } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import binders from '../../game/story/bind/bounties.js';

addFrames(LINES);
const DROPPED = {
  'breeding-for-bounty-gossip-03': 'IDEA.from is also set for a rival or neighbour who was only watched, so "taught" is not proved',
  'breeding-for-bounty-gossip-08': 'the same for "told", and IDEA has only those who went on to do it, so "told nobody" is not proved',
  'breeding-for-bounty-clerk-01': 'DRAFT does not say what kind of rule is being written, nor what conditions it sets',
  'breeding-for-bounty-clerk-03': 'DRAFT does not say that a law is about to be repealed or amended, or which',
  'importing-for-bounty-headline-02': 'SHIP keeps its cargo as { good: n }, which no query can reach, and the hour it sold out has no good',
  'importing-for-bounty-caption-01': 'the same: how many the ship came in with',
  'importing-for-bounty-petition-01': 'the same: how many it brought, and that all were sold',
  'importing-for-bounty-petition-03': 'no record gives the street a shop stands on',
  'importing-for-bounty-clerk-01': 'DRAFT does not say what kind of rule is being written',
  'importing-for-bounty-notice-01': 'SHIP again: how many it brought, and that all were sold',
  'release-on-repeal-headline-06': 'nothing records which count the Echo last printed',
  'release-on-repeal-clerk-02': 'DRAFT does not say that a law is about to be repealed',
  'release-on-repeal-clerk-03': 'DRAFT does not say what kind of rule is being written',
  'release-on-repeal-notice-01': 'nothing records a price for the lot, or that all of them are on offer' };

// ---- a week in short: each call is a record ---------------------------------------------------------------------------
const NESSA = 0, ODO = 1, DORCAS = 2, IVO = 3, MAGDA = 4, LUSK = 5, WILF = 6, RUTH = 7, HECTOR = 8, LETTICE = 9, JORY = 10, OTTILIE = 11,
  NED = 12, PEG = 13;
const rec = (k, base) => ({ k, ...base });
const start = (d, o) => rec('LAW', { law: 'L1', op: 'start', d, s: 0, do: ['bounty'], typed: 'Two shillings for every rat.',
  newText: 'Two shillings for every rat.', amounts: [4], ...o });
const repeal = (d, o) => rec('LAW', { law: 'L1', op: 'repeal', d, s: 0, typed: 'Stop paying.', oldText: 'Two shillings for every rat.',
  newText: '', amounts: [], ...o });
const hold = (who, n, d = 27, o) => rec('HOLD', { who, good: 'rat', n, d, s: 11, ...o }),
  had = (who, n, d, o) => hold(who, n, d, { s: 0, ...o });
const claim = (who, n, d, o) => rec('CLAIM', { who, law: 'L1', good: 'rat', n, act: 'surrender', paid: n * 4, owed: 0, place: 1, d, s: 5,
  ...o });
const got = (who, d, o) => rec('SOURCE', { who, good: 'rat', d, s: 3, ...o });
const why = (who, d = 21, o) => rec('WHY', { who, act: 'breed', good: 'rat', law: 'L1', change: null, instead: 'idle', gain: 3, per: 'day',
  joint: false, first: false, scheme: null, d, s: 3, ...o });
const idea = (who, from, d, o) => rec('IDEA', { scheme: 'breed:rat', act: 'breed', good: 'rat', who, from, nth: 2, law: 'L1', d, s: 3,
  ...o });
const freed = (who, n, d = 21, o) => rec('RELEASE', { who, good: 'rat', n, spot: 3, home: 30 + who, d, s: 3, ...o });
const loose = (n, d = 27, o) => rec('LOOSE', { good: 'rat', n, when: 'dawn', law: null, d, s: 3, ...o });
const looseAt = (when, n, d, o) => loose(n, d, { when, law: 'L1', s: 0, ...o });
const sale = (seller, buyer, n, price, d, slot, o) => rec('SALE', { seller, buyer, made: 'rat', named: 'rat', n, price, d, slot, spot: 14,
  covert: false, law: null, ...o });
const house = (home, folk, d = 0) => rec('HOUSE', { home, folk, beds: 4, owner: 2, ask: 0, empty: false, shut: false, why: null,
  burnt: false, d, s: 3 });
const street = (home, n) => rec('STREET', { home, street: n, number: home, next: home + 1, d: 0, s: 0 });
const income = (who, source, sum, d) => rec('INCOME', { who, source, sum, d, s: 11 });
const coins = (who, sum, d) => rec('MONEY', { who, coins: sum, d, s: 4 });
const chest = (balance, d) => rec('TREASURY', { balance, d, s: 3 });
const supper = (d, ate = true) => rec('SUPPER', { who: ODO, ate, good: 'bread', from: 'self', giver: -9, nights: 0, d, s: 9 });
const DAYS = [21, 22, 23, 24, 25, 26, 27];

const logOf = (calls) => { const r = createRecords({ day: 0, slot: 1, names: [] }, { base: 7, strict: true });
  for (const { k, ...fields } of calls) r[k.toLowerCase()](fields);
  return createLog([0, 1, 2, 3].map((w) => r.week(w))); };
/** The law as the book has it. On purpose it names another good first: the binders must find the good in the log. */
const record = (law = 'L1') => ({ id: law, rules: [{ do: 'bounty' }], laws: [{ on: { verb: ['hold'], good: ['cake'] } },
  { on: { verb: ['surrender'], good: ['rat'] } }] });
const SPOKEN = ['gossip', 'petition'];
function say(id, calls, law) {
  const log = logOf(calls), c = binder(log, { law: record(law), days: [21, 27], speech: SPOKEN.includes(LINES[id].kind) }),
    before = failed.n;
  const made = binders[id](c).map((x) => c.make(id, x)).filter(Boolean);
  assert.equal(failed.n, before, `${id}: ${JSON.stringify(failed.last)}`);
  for (const m of made) assert.deepEqual(check(structuredClone(m), log), { ok: true, bad: [] });
  return { log, made, texts: made.map((m) => m.text) };
}

// ---- ways to spoil a week ---------------------------------------------------------------------------------------------
const like = (e, m) => Object.entries(m).every(([k, v]) => (Array.isArray(e[k]) ? String(e[k]) === String(v) : e[k] === v));
const but = (match, change) => (calls) => { assert.ok(calls.some((e) => like(e, match)), `nothing like ${JSON.stringify(match)}`);
  return calls.map((e) => (like(e, match) ? { ...e, ...change } : e)); };
const and = (...more) => (calls) => [...calls, ...more], without = (match) => (calls) => {
  const left = calls.filter((e) => !like(e, match)); assert.ok(left.length < calls.length); return left; };
const both = (...f) => (calls) => f.reduce((x, g) => g(x), calls);
const op = (what, d = 21, o) => rec('LAW', { law: 'L1', op: what, d, s: 1, typed: 'x', ...o });
// What every line of a kind has in common.
const NOT = { 'not a bounty': but({ k: 'LAW', law: 'L1' }, { do: ['subsidise'] }),
  'nobody was paid': but({ k: 'CLAIM', law: 'L1' }, { paid: 0, owed: 4 }) };
const RUNNING = { ...NOT, 'it has ended': and(op('expire')), 'it is set aside': and(op('suspend')) };
const GONE = { ...NOT, 'it has not ended': without({ k: 'LAW', op: 'repeal', law: 'L1' }),
  'another bounty runs': and(start(14, { law: 'L2' })), 'somebody still pays': and(claim(ODO, 2, 24, { law: 'L9' }),
  claim(ODO, 2, 24, { law: 'L9', good: 'cat' })) };
const DEARER = { 'the price was higher': (calls) => calls.map((e) => (e.k === 'SALE' ? { ...e, price: 99 } : e)),
  'the law was changed': and(op('amend', 21, { do: ['bounty'], amounts: [4] })),
  'the law names another sum': but({ k: 'LAW', op: 'start' }, { amounts: [9] }) };
const RATE = { 'the law names another sum': DEARER['the law names another sum'] };

/** A row of breeders in houses 40, 41, ... each with two rats or more. */
const breeders = (ids, o = {}) => ids.flatMap((who, i) => [why(who, 23, o), hold(who, 4 + i, 27, o.good && { good: o.good }),
  house(40 + i, [who]), street(40 + i, 3)]);
const CATS = { good: 'cat' }, GEESE = { good: 'goose' }, HENS = { good: 'hen' }, PIGS = { good: 'pig' }, BUCKETS = { good: 'bucket' },
  CLOTH = { good: 'cloth' };
const to = (o) => (calls) => calls.map((e) => (e.good === 'rat' ? { ...e, ...o } : e.made === 'rat' ? { ...e, made: o.good, named: o.good }
  : e));
const five = [NESSA, MAGDA, LUSK, HECTOR, JORY], six = [WILF, RUTH, LETTICE, OTTILIE, NED, PEG];

// id: [[week, sentence], [week, sentence], { what is broken: how }]
const B = 'breeding-for-bounty-', I = 'importing-for-bounty-', R = 'release-on-repeal-';
const CASES = {
  [`${B}gossip-05`]: [[[start(14), had(NESSA, 2, 14), got(NESSA, 16, { born: 40 }), claim(NESSA, 20, 19), claim(NESSA, 18, 26)],
    '"Two shillings for every rat." Nessa had two rats that day. Nessa has been paid for thirty-eight since.'],
  [to(HENS)([start(7, { typed: 'we will buy any hen' }), had(OTTILIE, 2, 7), got(OTTILIE, 16, { born: 9 }), claim(OTTILIE, 6, 26)]),
    '"we will buy any hen." Ottilie had two hens that day. Ottilie has been paid for six since.'],
  { ...RUNNING, 'it was changed': and(op('amend')), 'under two weeks': but({ d: 14 }, { d: 21 }),
    'three at first': but({ k: 'HOLD' }, { n: 3 }), 'paid for two': both(without({ n: 20 }), but({ k: 'CLAIM' }, { n: 2 })),
    'bought one': and(got(NESSA, 17, { bought: 1 })), 'caught one': and(got(NESSA, 17, { caught: 1 })),
      'stole one': and(got(NESSA, 17, { stolen: 1 })),
    'none were born': but({ k: 'SOURCE' }, { born: 0 }), 'still owed': but({ n: 18 }, { owed: 4 }),
      'too many words': but({ k: 'LAW' }, { typed: 'Two shillings to anybody at all who brings me a rat.' }),
    'a shout': but({ k: 'LAW' }, { typed: 'Bring me rats!' }) }],

  [`${B}gossip-06`]: [[[start(14), claim(NESSA, 2, 20), loose(9), hold(NESSA, 14)],
    'There are nine rats loose in the whole town. Nessa has fourteen at home.'],
  [to(GEESE)([start(14), claim(NESSA, 2, 20), loose(2), hold(DORCAS, 3), hold(NESSA, 1)]),
    'There are two geese loose in the whole town. Dorcas has three at home.'],
  { ...RUNNING, 'one loose': but({ k: 'LOOSE' }, { n: 1 }), 'as many loose': but({ k: 'LOOSE' }, { n: 14 }),
    'not an animal that lives wild': to(CATS) }],

  [`${B}gossip-09`]: [[[start(14), claim(NESSA, 2, 20), ...breeders([...five.slice(0, 4), WILF])],
    ['There are five houses breeding rats for the bounty. One of them is the vicar\'s.',
      'There are five houses breeding rats for the bounty. One of them is the constable\'s.']],
  [to(HENS)([start(14), claim(NESSA, 2, 20), ...breeders([...five.filter((x) => x !== LUSK), RUTH, IVO])]),
    'There are six houses breeding hens for the bounty. One of them is the harbourmaster\'s.'],
  { ...RUNNING, 'nobody of note': (calls) => calls.map((e) => (e.who === LUSK || e.who === WILF ? { ...e, who: e.who + 20 } : e)),
    'four houses': without({ k: 'WHY', who: HECTOR }),
    'another reason': but({ k: 'WHY' }, { law: 'L2' }) }],

  [`${B}gossip-10`]: [[[start(14), claim(ODO, 15, 23, HENS), income(ODO, 'takings', 38, 15), income(ODO, 'bounty', 60, 23)],
    'Odo the baker made nineteen shillings last week. This week it\'s thirty shillings, every penny of it from hens.'],
  [[start(14), claim(JORY, 11, 23), income(JORY, 'wages', 8, 15), income(JORY, 'rent', 2, 16), income(JORY, 'bounty', 44, 23)],
    'Jory the odd-job man made five shillings last week. This week it\'s twenty-two shillings, every penny of it from rats.'],
  { ...NOT, 'no work last week': but({ source: 'takings' }, { source: 'rent' }), 'work this week too': and(income(ODO, 'wages', 1, 24)),
    'other income': and(income(ODO, 'gift', 1, 24)),
    'other bounties': and(income(ODO, 'bounty', 5, 24)), 'more was paid than came in': but({ source: 'bounty' }, { sum: 50 }),
      'less than before': but({ source: 'takings' }, { sum: 60 }) }],

  [`${B}gossip-12`]: [[[start(7), claim(NESSA, 12, 13), hold(NESSA, 21, 12), hold(NESSA, 9, 13),
    got(NESSA, 18, { born: 12 }), hold(NESSA, 21)],
    'Nessa handed in all but nine rats two weeks ago. There are twenty-one again.'],
  [to(GEESE)([start(7), claim(LETTICE, 2, 7), hold(LETTICE, 5, 6), hold(LETTICE, 3, 7), got(LETTICE, 18, { born: 2 }), hold(LETTICE, 5)]),
    'Lettice handed in all but three geese three weeks ago. There are five again.'],
  { ...NOT, 'last week': but({ d: 13 }, { d: 18 }), 'one kept': but({ d: 13, k: 'HOLD' }, { n: 1 }),
    'one handed in': but({ k: 'CLAIM' }, { n: 1 }), 'fewer than before': but({ d: 27 }, { n: 20 }),
    'bought one': and(got(NESSA, 17, { bought: 1 })), 'caught one': and(got(NESSA, 17, { caught: 1 })),
      'stole one': and(got(NESSA, 17, { stolen: 1 })), 'none were born': but({ k: 'SOURCE' }, { born: 0 }) }],

  [`${B}gossip-13`]: [[[start(14), hold(HECTOR, 9, 20), claim(HECTOR, 9, 21), hold(HECTOR, 0, 21), claim(NESSA, 1, 21), hold(NESSA, 11, 21),
    got(NESSA, 22, { born: 8 }), claim(NESSA, 8, 25)],
    'Hector handed in all nine rats on Monday. Nessa kept eleven back, and has been paid sixteen shillings since.'],
  [[start(14), hold(NED, 17, 23), claim(NED, 17, 24), hold(NED, 0, 24), claim(PEG, 3, 24), hold(PEG, 2, 24),
    got(PEG, 25, { born: 1 }), claim(PEG, 1, 27)],
    'Ned handed in all seventeen rats on Thursday. Peg kept two back, and has been paid two shillings since.'],
  { ...NOT, 'one was kept': but({ k: 'HOLD', who: HECTOR, d: 21 }, { n: 1 }), 'only two': but({ k: 'CLAIM', who: HECTOR }, { n: 2 }),
    'the friend handed in none': but({ k: 'CLAIM', who: NESSA, d: 21 }, { n: 0 }),
    'the friend kept one': but({ k: 'HOLD', who: NESSA }, { n: 1 }), 'not paid since': but({ d: 25 }, { paid: 0 }),
      'bought one': and(got(NESSA, 23, { bought: 1 })), 'caught one': and(got(NESSA, 23, { caught: 1 })),
    'stole one': and(got(NESSA, 23, { stolen: 1 })), 'none were born': but({ k: 'SOURCE' }, { born: 0 }) }],

  [`${B}headline-01`]: [[[start(14), had(NESSA, 400, 14), had(-1, 400, 14), looseAt('lawStart', 79, 14), claim(NESSA, 1204, 20),
    hold(NESSA, 1700), hold(-1, 1700), loose(33)],
    'Town hands in 1,204 rats, has 1,733 left\nThere were 479 when the bounty began.'],
  [to(PIGS)([start(14), had(DORCAS, 31, 14), claim(DORCAS, 28, 20), hold(DORCAS, 45)]),
    'Town hands in 28 pigs, has 45 left\nThere were 31 when the bounty began.'],
  { ...RUNNING, 'it began next week': but({ d: 14 }, { d: 22 }), 'fewer now': but({ k: 'LOOSE', when: 'dawn' }, { n: -1300 }),
    'none at first': both(but({ d: 14, k: 'HOLD' }, { n: 0 }), but({ when: 'lawStart' }, { n: 0 })),
    'nine handed in': but({ k: 'CLAIM' }, { n: 9 }) }],

  [`${B}headline-02`]: [[[start(14), had(NESSA, 0, 14), house(46, [NESSA]), street(46, 3), got(NESSA, 15, { caught: 9 }),
    got(NESSA, 22, { born: 40 }), claim(NESSA, 41, 24), hold(NESSA, 8)],
    'Nessa Crake is paid for 41 rats\nThe rat catcher caught nine. The rest were born at home on Hook Street.'],
  [to(GEESE)([start(14), had(LUSK, 0, 14), house(60, [LUSK]), street(60, 6), got(LUSK, 15, { caught: 2 }), got(LUSK, 22, { born: 5 }),
    claim(LUSK, 7, 24), hold(LUSK, 0)]),
    'Rev. Tobit Lusk is paid for seven geese\nThe vicar caught two. The rest were born at home on Chapel Rise.'],
  { ...RUNNING, 'still owed': but({ k: 'CLAIM' }, { owed: 4 }), 'some at first': but({ k: 'HOLD', d: 14 }, { n: 1 }),
    'one caught': but({ d: 15 }, { caught: 1 }), 'one born': but({ k: 'CLAIM' }, { n: 10 }),
    'bought one': and(got(NESSA, 23, { bought: 1 })), 'stole one': and(got(NESSA, 23, { stolen: 1 })),
      'fewer born than handed in': but({ d: 22 }, { born: 31 }), 'moved house': and(house(47, [NESSA], 20)),
    'not an animal that lives wild': to(CATS) }],

  [`${B}headline-04`]: [[[start(14), claim(NESSA, 2, 20), why(NESSA, 21), got(NESSA, 22, { born: 1 }), got(MAGDA, 24, { born: 3 }),
    ...breeders(five)], 'Households breeding rats now number five\nOn Monday there was one. It was Nessa Crake\'s.'],
  [to(GEESE)([start(21), claim(OTTILIE, 2, 21), why(OTTILIE, 22), ...breeders(six)]),
    'Households breeding geese now number six\nOn Tuesday there was one. It was Ottilie Marsh\'s.'],
  { ...RUNNING, 'four houses': without({ k: 'WHY', who: JORY }), 'two on the first day': and(why(MAGDA, 21)),
    'somebody else had young': and(got(ODO, 20, { born: 1 })),
    'somebody has had young for no such reason': and(got(ODO, 26, { born: 1 })), 'it was last week': but({ d: 21 }, { d: 20 }) }],

  [`${B}headline-05`]: [[[start(14), claim(NESSA, 2, 20), looseAt('lawStart', 479, 14), loose(57), hold(NESSA, 1700), hold(-1, 1700)],
    'Fewer rats in streets since bounty\nThere are 57 loose, down from 479. Residents have 1,700 indoors.'],
  [to(GEESE)([start(14), claim(NESSA, 2, 20), looseAt('lawStart', 38, 14), loose(11), hold(NESSA, 40), hold(LUSK, 24)]),
    'Fewer geese in streets since bounty\nThere are eleven loose, down from 38. Residents have 64 indoors.'],
  { ...RUNNING, 'more loose': but({ when: 'lawStart' }, { n: 57 }), 'fewer indoors': but({ k: 'HOLD' }, { n: 57 }),
    'one loose': but({ when: 'dawn' }, { n: 1 }), 'counted after some were let go': but({ when: 'lawStart' }, { s: 3 }) }],

  [`${B}caption-02`]: [[[start(14), got(ODO, 3, { caught: 3 }), why(NESSA), got(NESSA, 16, { born: 50 }),
    claim(NESSA, 38, 24), hold(NESSA, 14)],
    'Nessa\'s rats: 14. Paid for, 38. Caught, none.'],
  [to(HENS)([start(14), got(ODO, 3, { bought: 1 }), why(OTTILIE), got(OTTILIE, 16, { born: 3 }), claim(OTTILIE, 2, 24), hold(OTTILIE, 2)]),
    'Ottilie\'s hens: two. Paid for, two. Caught, none.'],
  { ...RUNNING, 'another reason': but({ k: 'WHY' }, { change: 'repeal' }), 'owns one': but({ k: 'HOLD' }, { n: 1 }),
    'paid for one': but({ k: 'CLAIM' }, { n: 1 }), 'still owed': but({ k: 'CLAIM' }, { owed: 4 }),
    'caught one': and(got(NESSA, 23, { caught: 1 })), 'bought one': and(got(NESSA, 23, { bought: 1 })),
      'stole one': and(got(NESSA, 23, { stolen: 1 })), 'none were born': but({ k: 'SOURCE', who: NESSA }, { born: 0 }),
    'nobody was counting': without({ d: 3 }), 'caught one before the law': and(got(NESSA, 9, { caught: 1 })) }],

  [`${B}caption-04`]: [[[start(14), why(NESSA), claim(ODO, 3, 24), hold(NESSA, 14)],
    'The law pays two shillings each. Nessa Crake has 14 rats.'],
  [to(PIGS)([start(14, { amounts: [40] }), why(DORCAS), claim(DORCAS, 1, 24, { paid: 40 }), hold(DORCAS, 3)]),
    'The law pays 20 shillings each. Dorcas Tull has three pigs.'],
  { ...RUNNING, ...RATE, 'another reason': but({ k: 'WHY' }, { law: null }), 'owns one': but({ k: 'HOLD' }, { n: 1 }),
    'paid in part': but({ k: 'CLAIM' }, { paid: 8, owed: 4 }) }],

  [`${B}petition-01`]: [[[start(14), claim(ODO, 3, 20), why(NESSA), hold(NESSA, 14), income(NESSA, 'feed', 7, 22),
    income(NESSA, 'feed', 5, 24), ...noOthers(NESSA, 'rat')],
    'I ask for a larger bounty. I feed fourteen rats at my own expense, which is six shillings a week.'],
  [[start(14), claim(ODO, 3, 20, HENS), why(RUTH, 21, HENS), hold(RUTH, 2, 27, HENS), income(RUTH, 'feed', -1.7, 22),
    ...noOthers(RUTH, 'hen')],
    'I ask for a larger bounty. I feed two hens at my own expense, which is tenpence a week.'],
  { ...RUNNING, 'another reason': but({ k: 'WHY' }, { law: 'L2' }), 'owns one': but({ n: 14 }, { n: 1 }),
    'feed costs nothing': but({ k: 'INCOME' }, { sum: 0 }), 'keeps a pig as well': but({ good: 'pig', d: 25 }, { n: 1 }),
    'nobody counted the geese': without(GEESE) }],

  [`${B}petition-03`]: [[[start(14), claim(ODO, 3, 20), why(NESSA), why(JORY), hold(NESSA, 14), hold(JORY, 13)],
    'Before anyone counts the rats at my house, I wish it known that Nessa Crake has fourteen. I have only thirteen.'],
  [to(GEESE)([start(14), claim(ODO, 3, 20), why(LETTICE), why(LUSK), why(PEG), hold(LETTICE, 8), hold(LUSK, 2), hold(PEG, 8)]),
    'Before anyone counts the geese at my house, I wish it known that Lettice Dray has eight. I have only two.'],
  { ...RUNNING, 'the asker breeds none': without({ k: 'WHY', who: JORY }), 'the friend breeds none': without({ k: 'WHY', who: NESSA }),
    'owns one': but({ k: 'HOLD', who: JORY }, { n: 1 }), 'as many': but({ k: 'HOLD', who: JORY }, { n: 14 }) }],

  [`${B}petition-04`]: [[[start(14), why(NESSA), claim(NESSA, 38, 20), hold(NESSA, 14), hold(ODO, 0)],
    'Nessa Crake keeps fourteen rats and has been paid seventy-six shillings for others. I ask that it be stopped, or that I be sold two.'],
  [to(HENS)([start(14), why(LUSK), claim(LUSK, 1, 20, { paid: 24 }), hold(LUSK, 2), hold(MAGDA, 0)]),
    'Rev. Tobit Lusk keeps two hens and has been paid twelve shillings for others. I ask that it be stopped, or that I be sold two.'],
  { ...RUNNING, 'the friend breeds none': but({ k: 'WHY' }, { act: 'gather' }),
    'the friend has one': but({ k: 'HOLD', who: NESSA }, { n: 1 }), 'only somebody else was paid': but({ k: 'CLAIM' }, { who: PEG }),
    'the asker has one': but({ who: ODO }, { n: 1 }),
    'nobody counted': without({ who: ODO }) }],

  [`${B}clerk-02`]: [[[start(7), had(NESSA, 4, 7), had(LUSK, 1, 7), had(JORY, 3, 7), got(NESSA, 12, { born: 30 }),
    got(LUSK, 13, { born: 6 }), got(JORY, 13, { caught: 9 }), claim(NESSA, 25, 18), claim(LUSK, 3, 19), claim(JORY, 12, 19),
    hold(NESSA, 9), hold(LUSK, 4), hold(JORY, 0)],
    'I have paid for 40 rats in three weeks. At least 23 of them were younger than the law.'],
  [to(PIGS)([start(14), had(DORCAS, 1, 14), got(DORCAS, 20, { born: 2 }), claim(DORCAS, 3, 26), hold(DORCAS, 0)]),
    'I have paid for three pigs in two weeks. At least two of them were younger than the law.'],
  { ...RUNNING, 'it was changed': and(op('amend')), 'under two weeks': (calls) =>
    calls.map((e) => ({ ...e, d: e.d + 14 > 27 ? 27 : e.d + 14 })), 'still owed': but({ who: JORY, k: 'CLAIM' }, { owed: 4 }),
    'no more than they had': both(but({ n: 25 }, { n: 5 }), but({ n: 3, k: 'CLAIM' }, { n: 1 })),
    'nobody counted at the start': without({ k: 'HOLD' }), 'all bought some': and(got(NESSA, 12, { bought: 1 }),
      got(LUSK, 12, { bought: 1 })), 'all caught some': and(got(NESSA, 12, { caught: 1 }), got(LUSK, 12, { caught: 1 })),
    'all stole some': and(got(NESSA, 12, { stolen: 1 }), got(LUSK, 12, { stolen: 1 })),
      'too few were born': (calls) => calls.map((e) => (e.born ? { ...e, born: 1 } : e)) }],

  [`${I}gossip-05`]: [[[start(14), sale(-2, IVO, 70, 1.2, 15, 5), got(IVO, 15, { bought: 70 }), claim(IVO, 70, 16), hold(IVO, 0)],
    'Ivo has bought seventy rats since the bounty came in, and hasn\'t got one.'],
  [to(CLOTH)([start(14, { amounts: [32] }), sale(PEG, RUTH, 3, 26, 15, 5), got(RUTH, 15, { bought: 3 }), claim(RUTH, 4, 16, { paid: 128 }),
    hold(RUTH, 0)]),
    'Ruth has bought three bolts of cloth since the bounty came in, and hasn\'t got one.'],
  { ...RUNNING, ...DEARER, 'only two': both(but({ k: 'SOURCE' }, { bought: 2 }), but({ k: 'CLAIM' }, { n: 2, paid: 8 })),
    'kept some back': but({ k: 'CLAIM' }, { n: 69, paid: 276 }), 'has one': but({ k: 'HOLD' }, { n: 1 }) }],

  [`${I}gossip-06`]: [[[start(14), had(OTTILIE, 0, 14), got(NESSA, 3, { caught: 3 }), sale(-2, OTTILIE, 60, 1.2, 22, 5),
    got(OTTILIE, 22, { bought: 60 }), claim(OTTILIE, 53, 25)],
    'Ottilie has never caught rats, nor bred them. On Friday the courthouse paid Ottilie for fifty-three.'],
  [[start(14), had(DORCAS, 0, 14), got(NESSA, 3, { caught: 3 }), sale(MAGDA, DORCAS, 2, 2, 22, 5), got(DORCAS, 22, { bought: 2 }),
    claim(DORCAS, 2, 22)],
    'Dorcas has never caught rats, nor bred them. On Tuesday the courthouse paid Dorcas for two.'],
  { ...RUNNING, ...DEARER, 'paid for one': but({ k: 'CLAIM' }, { n: 1, paid: 4 }), 'still owed': but({ k: 'CLAIM' }, { owed: 4 }),
    'caught one long ago': and(got(OTTILIE, 9, { caught: 1 })), 'bred one': and(got(OTTILIE, 9, { born: 1 })),
    'stole one': and(got(OTTILIE, 9, { stolen: 1 })), 'nobody was counting': without({ d: 3 }),
      'had one at first': but({ k: 'HOLD' }, { n: 1 }), 'bought too few': but({ k: 'SOURCE', who: OTTILIE }, { bought: 52 }),
    'geese go to the granary': to(GEESE) }],

  [`${I}gossip-07`]: [[[start(14), claim(IVO, 9, 20), sale(-2, IVO, 20, 1.2, 8, 5), sale(-2, IVO, 180, 1.2, 15, 5),
    sale(-2, RUTH, 120, 1.2, 18, 5)],
    'The ship sold twenty rats here the week before the bounty. Last week it sold three hundred.'],
  [to(BUCKETS)([start(14, { amounts: [24] }), claim(IVO, 9, 20, { paid: 216 }), sale(-2, IVO, 2, 20, 8, 5), sale(-2, RUTH, 10, 20, 18, 5)]),
    'The ship sold two buckets here the week before the bounty. Last week it sold ten.'],
  { ...RUNNING, ...DEARER, 'one before': but({ d: 8 }, { n: 1 }), 'less than twice as many': but({ d: 8 }, { n: 151 }),
    'nine last week': both(but({ d: 8 }, { n: 4 }), but({ d: 15 }, { n: 5 }), but({ d: 18 }, { n: 4 })),
    'it began this week': but({ k: 'LAW' }, { d: 21 }), 'a neighbour sold them': but({ seller: -2 }, { seller: ODO }) }],

  [`${I}gossip-11`]: [[[start(21), had(NESSA, 400, 21), had(-1, 400, 21), looseAt('lawStart', 79, 21), sale(-2, IVO, 8, 1.2, 22, 5),
    claim(NESSA, 340, 21), claim(IVO, 300, 24)],
    'The courthouse has paid for six hundred and forty rats since Monday. There were four hundred and seventy-nine in the whole town that morning.'],
  [to(CATS)([start(21, { amounts: [12] }), had(NESSA, 19, 21), sale(-2, IVO, 8, 6, 22, 5), claim(IVO, 33, 24, { paid: 396 })]),
    'The courthouse has paid for thirty-three cats since Monday. There were nineteen in the whole town that morning.'],
  { ...RUNNING, ...DEARER, 'it began last week': but({ d: 21 }, { d: 14 }), 'none were counted': both(but({ k: 'HOLD' }, { n: 0 }),
    but({ k: 'LOOSE' }, { n: 0 })), 'no more than there were': but({ who: IVO, k: 'CLAIM' }, { n: 139, paid: 556 }),
    'still owed': but({ who: NESSA, k: 'CLAIM' }, { owed: 4 }), 'geese go to the granary': to(GEESE) }],

  [`${I}headline-01`]: [[[start(14), hold(IVO, 0, 24), hold(RUTH, 0, 24), sale(-2, IVO, 106, 1.2, 25, 4), sale(-2, RUTH, 100, 1.2, 25, 4),
    claim(IVO, 106, 25), claim(RUTH, 100, 25), hold(IVO, 0, 25), hold(RUTH, 0, 25)],
    'Town imports 206 rats\nThey landed on Friday. By noon the courthouse had paid 412 shillings for them.'],
  [[start(14), hold(IVO, 0, 21), sale(-2, IVO, 10, 1.2, 22, 4), claim(IVO, 10, 22, { s: 7 }), hold(IVO, 0, 22)],
    'Town imports ten rats\nThey landed on Tuesday. By four in the afternoon the courthouse had paid 20 shillings for them.'],
  { ...RUNNING, ...DEARER, 'nine': both(but({ buyer: IVO }, { n: 4 }), but({ buyer: RUTH }, { n: 5 }),
    but({ k: 'CLAIM', who: IVO }, { n: 4, paid: 16 }), but({ k: 'CLAIM', who: RUTH }, { n: 5, paid: 20 })),
    'one was kept': but({ k: 'CLAIM', who: IVO }, { n: 105, paid: 420 }), 'still owed': but({ k: 'CLAIM', who: IVO }, { owed: 4 }),
      'he had one': but({ k: 'HOLD', who: IVO, d: 24 }, { n: 1 }), 'late at night': but({ k: 'CLAIM', who: IVO }, { s: 11 }),
    'bought more from Magda': and(sale(MAGDA, IVO, 1, 1, 25, 4)), 'caught one': and(got(IVO, 25, { caught: 1 })),
      'bred one': and(got(IVO, 25, { born: 1 })), 'stole one': and(got(IVO, 25, { stolen: 1 })) }],

  [`${I}caption-03`]: [[[start(14), hold(IVO, 0, 21), sale(-2, IVO, 34, 1.25, 22, 4), claim(IVO, 34, 22), hold(IVO, 0, 22),
    sale(-2, IVO, 20, 1.25, 25, 4)],
    'Spent, 21 shillings. Got back, 68 shillings. Ivo is buying again.'],
  [to(CLOTH)([start(14, { amounts: [32] }), hold(OTTILIE, 0, 20), sale(PEG, OTTILIE, 2, 26, 21, 4), claim(OTTILIE, 2, 23, { paid: 64 }), hold(OTTILIE, 0, 23),
    sale(PEG, OTTILIE, 1, 26, 24, 4)]),
    'Spent, 26 shillings. Got back, 32 shillings. Ottilie is buying again.'],
  { ...RUNNING, ...DEARER, 'not so many handed in': but({ k: 'CLAIM' }, { n: 33, paid: 132 }), 'he had one': but({ k: 'HOLD', d: 21 }, { n: 1 }),
    'bought twice': and(sale(MAGDA, IVO, 1, 1, 22, 3)), 'handed in twice': and(claim(IVO, 1, 22)),
    'caught one': and(got(IVO, 22, { caught: 1 })), 'bred one': and(got(IVO, 22, { born: 1 })),
      'stole one': and(got(IVO, 22, { stolen: 1 })), 'paid no more than he spent': but({ k: 'CLAIM' }, { paid: 42 }),
      'not buying again': without({ d: 25 }),
    'paid before he bought': but({ k: 'CLAIM' }, { s: 3 }) }],

  [`${I}caption-04`]: [[[start(14), hold(IVO, 0, 21), sale(-2, IVO, 34, 1.25, 22, 4), claim(IVO, 34, 22, { s: 6 }), hold(IVO, 0, 22)],
    'Ivo Sard owned these rats for four hours.'],
  [to(BUCKETS)([start(14, { amounts: [24] }), hold(MAGDA, 0, 23), sale(-2, MAGDA, 2, 20, 24, 4), claim(MAGDA, 2, 24, { paid: 48, s: 5 }),
    hold(MAGDA, 0, 24)]),
    'Magda Quist owned these buckets for two hours.'],
  { ...RUNNING, ...DEARER, 'only one': both(but({ k: 'SALE' }, { n: 1 }), but({ k: 'CLAIM' }, { n: 1, paid: 4 })),
    'at once': but({ k: 'CLAIM' }, { s: 4 }), 'the day after': but({ k: 'CLAIM' }, { d: 23 }),
    'not the same number': but({ k: 'CLAIM' }, { n: 33, paid: 132 }),
    'he had one': but({ k: 'HOLD', d: 21 }, { n: 1 }), 'bought twice': and(sale(MAGDA, IVO, 1, 1, 22, 3)),
      'handed in twice': and(claim(IVO, 1, 22)), 'caught one': and(got(IVO, 22, { caught: 1 })), 'bred one': and(got(IVO, 22, { born: 1 })),
    'stole one': and(got(IVO, 22, { stolen: 1 })) }],

  [`${I}clerk-02`]: [[to(BUCKETS)([start(14, { amounts: [24] }), sale(-2, RUTH, 9, 20, 15, 4), claim(RUTH, 57, 16, { paid: 1368 }),
    claim(ODO, 40, 23, { paid: 960 })]), 'I have taken in 97 buckets. The law says what I pay, not where to put them.'],
  [to(CLOTH)([start(14, { amounts: [32] }), sale(PEG, RUTH, 9, 26, 15, 4), claim(RUTH, 10, 16, { paid: 320 })]),
    'I have taken in ten bolts of cloth. The law says what I pay, not where to put them.'],
  { ...RUNNING, ...DEARER, 'nine': both(but({ n: 57 }, { n: 5, paid: 120 }), but({ n: 40 }, { n: 4, paid: 96 })),
    'a law says who gets them': and(start(21, { law: 'L2', do: ['award'] })), 'they do not last': but(BUCKETS, HENS) }],

  [`${I}notice-02`]: [[[start(14), sale(-2, IVO, 40, 1.25, 25, 4), chest(300, 20), chest(90, 21), chest(-2, 26), chest(-5, 27),
    claim(IVO, 32, 25), claim(RUTH, 3, 26, { paid: 0, owed: 12 })],
    'No more rats can be paid for. The treasury is empty. The last payment was 64 shillings, to Ivo Sard, on Friday.'],
  [to(GEESE)([start(14, { amounts: [26] }), sale(LETTICE, OTTILIE, 2, 20, 22, 4), chest(9, 20), chest(0, 27),
    claim(OTTILIE, 1, 26, { paid: 26 }), claim(LETTICE, 1, 27, { paid: 0, owed: 26 })]),
    'No more geese can be paid for. The treasury is empty. The last payment was 13 shillings, to Ottilie Marsh, on Saturday.'],
  { ...RUNNING, ...DEARER, 'it ran out before': both(but({ d: 20 }, { balance: -9 }), but({ d: 21 }, { balance: -4 })),
    'there is money again': but({ k: 'TREASURY', d: 27 }, { balance: 1 }), 'somebody was paid later': and(claim(ODO, 1, 27, { law: 'L2' })),
    'nobody has been turned away': without({ who: RUTH }) }],

  [`${R}gossip-01`]: [[[start(14), claim(ODO, 2, 20), repeal(21), hold(NESSA, 24, 20), freed(NESSA, 24), hold(NESSA, 0, 21)],
    'The bounty went on Monday. So did Nessa\'s rats, all twenty-four of them.'],
  [to(GEESE)([start(14), claim(ODO, 2, 20), op('expire', 21, { s: 0 }), hold(LUSK, 3, 20), freed(LUSK, 3), hold(LUSK, 0, 21)]),
    'The bounty went on Monday. So did Tobit\'s geese, all three of them.'],
  { ...GONE, 'only two': but({ k: 'RELEASE' }, { n: 2 }), 'kept one': but({ k: 'HOLD', d: 21 }, { n: 1 }),
    'nobody counted': without({ k: 'HOLD' }), 'the day after': but({ k: 'RELEASE' }, { d: 22 }),
    'it ended a week earlier': but({ op: 'repeal' }, { d: 14, s: 1 }) }],

  [`${R}gossip-02`]: [[[start(14), claim(ODO, 2, 20), repeal(21), freed(NESSA, 14), house(30, [NESSA]), street(30, 3), street(50, 3), house(50, [ODO]),
    sale(-2, ODO, 3, 6, 22, 5, { made: 'cat', named: 'cat' })],
    'Nessa let fourteen rats go on Hook Street. Odo lives on Hook Street too, and has bought three cats.'],
  [[start(14), claim(ODO, 2, 20), repeal(21), freed(PEG, 3), house(43, [PEG]), street(43, 1), street(9, 1), house(9, [IVO, 90]),
    sale(OTTILIE, IVO, 1, 6, 22, 5, { made: 'cat', named: 'cat' }), sale(-2, IVO, 1, 6, 25, 5, { made: 'cat', named: 'cat' })],
    'Peg let three rats go on Cod Row. Ivo lives on Cod Row too, and has bought two cats.'],
  { ...GONE, 'only one rat': but({ k: 'RELEASE' }, { n: 1 }), 'only one cat': but({ k: 'SALE' }, { n: 1 }),
    'another street': but({ k: 'STREET', home: 50 }, { street: 4 }), 'moved house': and(house(51, [ODO], 25)),
    'bought them before': but({ k: 'SALE' }, { d: 20 }),
    'they were geese': but({ k: 'RELEASE' }, GEESE) }],

  [`${R}gossip-03`]: [[to(CATS)([start(14), claim(ODO, 2, 20), repeal(21), hold(LETTICE, 6, 20), freed(LETTICE, 5), hold(LETTICE, 1)]),
    'The bounty on cats ended on Monday. Lettice let five go and kept one.'],
  [to(CATS)([start(14), claim(ODO, 2, 20), op('expire', 21, { s: 0 }), hold(LUSK, 3, 20), freed(LUSK, 2, 23), hold(LUSK, 1)]),
    'The bounty on cats ended on Monday. Tobit let two go and kept one.'],
  { ...GONE, 'only one': but({ k: 'RELEASE' }, { n: 1 }), 'kept two': but({ k: 'HOLD', d: 27 }, { n: 2 }),
    'kept none': but({ k: 'HOLD', d: 27 }, { n: 0 }), 'rats': but(CATS, { good: 'rat' }),
    'it ended last week': but({ op: 'repeal' }, { d: 20.5 }) }],

  [`${R}gossip-05`]: [[[start(14), claim(NESSA, 11, 20), hold(NESSA, 13, 20), repeal(21), freed(NESSA, 13)],
    'Nessa got eleven rats to the courthouse before the bounty ended. The thirteen that missed it were let go on Monday.'],
  [[start(14), claim(NED, 2, 20), hold(NED, 2, 20), repeal(21), freed(NED, 2, 23)],
    'Ned got two rats to the courthouse before the bounty ended. The two that missed it were let go on Wednesday.'],
  { ...GONE, 'it ended a week earlier': but({ op: 'repeal' }, { d: 14, s: 1 }), 'only one handed in': but({ k: 'CLAIM' }, { n: 1 }),
    'the day before': but({ k: 'CLAIM' }, { d: 19 }), 'only one let go': both(but({ k: 'RELEASE' }, { n: 1 }),
    but({ k: 'HOLD' }, { n: 1 })), 'not all of them': but({ k: 'RELEASE' }, { n: 12 }),
    'geese go to the granary': to(GEESE) }],

  [`${R}gossip-07`]: [[[start(14), claim(ODO, 2, 20), idea(MAGDA, NESSA, 16), repeal(21), freed(NESSA, 14), freed(MAGDA, 21)],
    'It was Nessa who got Magda into rats. On Monday Nessa let fourteen go, and Magda twenty-one.'],
  [to(CATS)([start(14), claim(ODO, 2, 20), idea(WILF, RUTH, 16), repeal(21), freed(RUTH, 5, 22), freed(WILF, 2, 22)]),
    'It was Ruth who got Wilf into cats. On Tuesday Ruth let five go, and Wilf two.'],
  { ...GONE, 'only one': but({ who: NESSA, k: 'RELEASE' }, { n: 1 }), 'only one of hers': but({ who: MAGDA, k: 'RELEASE' }, { n: 1 }),
    'as many': but({ who: NESSA, k: 'RELEASE' }, { n: 21 }), 'another day': but({ who: NESSA, k: 'RELEASE' }, { d: 22 }),
    'her own idea': but({ k: 'IDEA' }, { from: -1 }) }],

  [`${R}gossip-08`]: [[[start(14), claim(ODO, 2, 20), asked(ODO, 21), repeal(21), freed(ODO, 11)],
    'It was Odo who asked for the bounty to be scrapped. Odo has let eleven rats go since.'],
  [to(CATS)([start(7), claim(ODO, 2, 13), asked(DORCAS, 14), repeal(14, { s: 0 }), freed(DORCAS, 3, 15), freed(DORCAS, 2, 24)]),
    'It was Dorcas who asked for the bounty to be scrapped. Dorcas has let five cats go since.'],
  { ...GONE, 'only one': but({ k: 'RELEASE' }, { n: 1 }), 'it ran out': but({ op: 'repeal' }, { op: 'expire' }),
    'somebody else asked': but({ k: 'PETITION' }, { who: PEG }), 'two asked': and(asked(PEG, 20)),
    'asked for something else': but({ k: 'PETITION' }, { asks: 'amend' }) }],

  [`${R}gossip-09`]: [[to(BUCKETS)([start(14, { amounts: [24] }), why(MAGDA, 18, { act: 'buy' }), got(MAGDA, 18, { bought: 14 }),
    claim(ODO, 1, 18), repeal(21), hold(MAGDA, 14)]),
    'Magda bought fourteen buckets for the bounty. The bounty ended on Monday. Magda has fourteen buckets.'],
  [to(CLOTH)([start(14), why(HECTOR, 18, { act: 'buy' }), got(HECTOR, 18, { bought: 3 }), op('expire', 21, { s: 0 }), hold(HECTOR, 3)]),
    'Hector bought three bolts of cloth for the bounty. The bounty ended on Monday. Hector has three bolts of cloth.'],
  { 'not a bounty': NOT['not a bounty'], 'it has not ended': without({ op: 'repeal' }),
      'another bounty runs': GONE['another bounty runs'],
    'somebody still pays': and(claim(ODO, 2, 24, { law: 'L9', ...BUCKETS })), 'only two': both(but({ k: 'SOURCE' }, { bought: 2 }),
    but({ k: 'HOLD' }, { n: 2 })), 'another reason': but({ k: 'WHY' }, { law: 'L2' }),
    'handed one in': and(claim(MAGDA, 1, 18, BUCKETS)), 'has one more': but({ k: 'HOLD' }, { n: 15 }),
      'they do not last': but(BUCKETS, HENS), 'it ended last week': but({ op: 'repeal' }, { d: 20 }) }],

  [`${R}gossip-11`]: [[[start(7, { law: 'L0' }), claim(NESSA, 9, 12, { law: 'L0' }), repeal(14, { law: 'L0' }), freed(NESSA, 14, 14),
    start(21), claim(NESSA, 5, 22), got(NESSA, 21, { caught: 17 })],
    'They\'ve brought the bounty back. Nessa let fourteen rats go when it ended, and has caught seventeen since Monday.'],
  [to(GEESE)([start(7, { law: 'L0' }), claim(LETTICE, 9, 12, { law: 'L0' }), repeal(14, { law: 'L0' }), freed(LETTICE, 5, 14), start(21),
    claim(LETTICE, 1, 22), got(LETTICE, 21, { caught: 2 })]),
    'They\'ve brought the bounty back. Lettice let five geese go when it ended, and has caught two since Monday.'],
  { ...RUNNING, 'the old one paid for something else': but({ law: 'L0', k: 'CLAIM' }, CATS),
    'it ran out': but({ law: 'L0', op: 'repeal' }, { op: 'expire' }), 'it was not a bounty': but({ law: 'L0', k: 'LAW' }, { do: ['ban'] }),
    'only one let go': but({ k: 'RELEASE' }, { n: 1 }), 'let go later': but({ k: 'RELEASE' }, { d: 15 }),
      'caught one': but({ k: 'SOURCE' }, { caught: 1 }), 'back last week': but({ law: 'L1', op: 'start' }, { d: 20 }),
    'replaced the same day': both(but({ op: 'repeal' }, { d: 21 }), but({ k: 'RELEASE' }, { d: 21 })) }],

  [`${R}gossip-12`]: [[[start(14), claim(ODO, 2, 19), sale(MAGDA, NESSA, 20, 0.9, 20, 5), repeal(21), coins(MAGDA, 40, 21),
    coins(MAGDA, 30, 27)],
    'I sold Nessa twenty rats for nine shillings on Sunday. The bounty was scrapped the day after. I\'ve still got the nine shillings.'],
  [to(BUCKETS)([start(14), claim(ODO, 2, 19), sale(RUTH, IVO, 2, 14, 20, 5), repeal(21), coins(RUTH, 28, 27)]),
    'I sold Ivo two buckets for fourteen shillings on Sunday. The bounty was scrapped the day after. I\'ve still got the fourteen shillings.'],
  { ...GONE, 'it ended a week earlier': but({ op: 'repeal' }, { d: 14, s: 1 }), 'only one': but({ k: 'SALE' }, { n: 1 }),
    'the day before': but({ k: 'SALE' }, { d: 19 }), 'it ran out': but({ op: 'repeal' }, { op: 'expire' }),
    'spent it, and earned more': but({ k: 'MONEY', d: 21 }, { coins: 17 }), 'spent it': but({ k: 'MONEY', d: 27 }, { coins: 17 }),
    'the ship sold them': but({ k: 'SALE' }, { seller: -2 }), 'for next to nothing': but({ k: 'SALE' }, { price: 0.04 }) }],

  [`${R}headline-01`]: [[[start(14), claim(ODO, 2, 20), repeal(21), looseAt('lawEnd', 57, 21), freed(NESSA, 700), freed(JORY, 583),
    freed(WILF, 2, 22), loose(1340, 22)],
    'Bounty ends, 1,283 rats released\nThey came from two houses. The number loose has gone from 57 to 1,340.'],
  [to(GEESE)([start(14), claim(ODO, 2, 20), repeal(21), looseAt('lawEnd', 40, 21), freed(NESSA, 2), freed(JORY, 1), freed(LUSK, 4),
    loose(47, 22)]),
    'Bounty ends, seven geese released\nThey came from three houses. The number loose has gone from 40 to 47.'],
  { ...GONE, 'one house': but({ who: JORY, k: 'RELEASE' }, { home: 30 }), 'no roof': but({ who: JORY, k: 'RELEASE' }, { home: -1 }),
    'fewer loose': but({ d: 22, k: 'LOOSE' }, { n: 57 }), 'counted after some were let go': but({ when: 'lawEnd' }, { s: 3 }),
    'one in all': both(but({ who: NESSA, k: 'RELEASE' }, { n: 0.5 }), but({ who: JORY, k: 'RELEASE' }, { n: 0.5 })),
      'it ended last week': but({ op: 'repeal' }, { d: 20.5 }) }],

  [`${R}headline-03`]: [[[start(7), claim(NESSA, 406, 10), repeal(14), looseAt('lawEnd', 57, 14), loose(1340),
    ...DAYS.map((d) => supper(d))],
    'Town saves 812 shillings a week by ending bounty\nThere were 57 rats loose when it ended. There are 1,340 now.'],
  [to(GEESE)([start(7), claim(LETTICE, 3, 10, { paid: 24 }), op('expire', 14, { s: 0 }), looseAt('lawEnd', 38, 14), loose(41),
    ...DAYS.map((d) => supper(d))]),
    'Town saves twelve shillings a week by ending bounty\nThere were 38 geese loose when it ended. There are 41 now.'],
  { ...GONE, 'it ended this week': but({ d: 14 }, { d: 21 }), 'not in force for a week': but({ op: 'start' }, { d: 8 }),
    'set aside for some of it': and(op('suspend', 9), op('resume', 10)), 'paid out earlier': but({ k: 'CLAIM' }, { d: 6 }),
    'fewer loose': but({ when: 'dawn' }, { n: 57 }),
    'somebody missed supper': but({ k: 'SUPPER', d: 24 }, { ate: false }), 'a night nobody counted': without({ k: 'SUPPER', d: 24 }) }],

  [`${R}caption-01`]: [[[start(14), claim(ODO, 2, 20), repeal(21), hold(NESSA, 14, 20), freed(NESSA, 14), hold(NESSA, 0, 21)],
    'The bounty ended on Monday. Nessa had 14 rats.'],
  [to(GEESE)([start(14), claim(ODO, 2, 20), op('expire', 21, { s: 0 }), hold(JORY, 2, 20), freed(JORY, 2), hold(JORY, 0, 21)]),
    'The bounty ended on Monday. Jory had two geese.'],
  { ...GONE, 'it ended a week earlier': but({ op: 'repeal' }, { d: 14, s: 1 }), 'only one': but({ k: 'RELEASE' }, { n: 1 }),
    'kept one': but({ k: 'HOLD', d: 21 }, { n: 1 }), 'the day after': but({ k: 'RELEASE' }, { d: 22 }) }],

  [`${R}caption-02`]: [[[start(14), claim(ODO, 2, 20), hold(NESSA, 14, 20), repeal(21), freed(NESSA, 14)],
    'On Sunday, Nessa\'s 14 rats were worth 28 shillings.'],
  [to(CATS)([start(14, { amounts: [14] }), claim(ODO, 2, 20, { paid: 28 }), hold(IVO, 6, 20), repeal(21), freed(IVO, 5)]),
    'On Sunday, Ivo\'s five cats were worth 35 shillings.'],
  { ...GONE, ...RATE, 'it ended a week earlier': but({ op: 'repeal' }, { d: 14, s: 1 }), 'only one': but({ k: 'RELEASE' }, { n: 1 }),
    'the day after': but({ k: 'RELEASE' }, { d: 22 }), 'had fewer on Sunday': but({ k: 'HOLD' }, { n: 13 }),
    'nobody was paid on Sunday': but({ k: 'CLAIM' }, { d: 19 }) }],

  [`${R}petition-02`]: [[[start(14), claim(ODO, 2, 20), repeal(21), freed(NESSA, 14), loose(1340)],
    'There are one thousand three hundred and forty rats loose in the town. I ask for a bounty on them. I know where fourteen of them used to live.'],
  [to(GEESE)([start(14), claim(ODO, 2, 20), repeal(21), freed(LUSK, 2, 24), loose(52)]),
    'There are fifty-two geese loose in the town. I ask for a bounty on them. I know where two of them used to live.'],
  { ...GONE, 'only one': but({ k: 'RELEASE' }, { n: 1 }), 'fewer loose than that': but({ k: 'LOOSE' }, { n: 13 }),
    'another ended later': and(start(14, { law: 'L2' }), repeal(28 - 5, { law: 'L2' })) }],
};
function noOthers(who, own) { return ['hen', 'pig', 'goose', 'rat', 'cat'].filter((g) => g !== own).flatMap((good) =>
  DAYS.map((d) => hold(who, 0, d, { good }))); }
function asked(who, d) { return rec('PETITION', { who, problem: 'rats', asks: 'repeal', other: null, good: 'rat', answeredBy: 'L1', d,
  s: 1 }); }

// ---- the tests --------------------------------------------------------------------------------------------------------
test('every line of the file is bound, or is on the list of the dropped', () => {
  const all = Object.values(LINES).filter((l) => l.file === 'bounties').map((l) => l.id);
  assert.deepEqual([...Object.keys(binders), ...Object.keys(DROPPED)].sort(), all.sort());
  assert.deepEqual(Object.keys(CASES).sort(), Object.keys(binders).sort());
  assert.equal(Object.keys(binders).length, 39); assert.equal(Object.keys(DROPPED).length, 14);
});

for (const [id, [one, two, spoils]] of Object.entries(CASES)) test(id, () => {
  for (const [calls, text] of [one, two]) { const { texts } = say(id, calls); assert.deepEqual(texts, [text].flat());
    if (process.env.SHOW) console.log(`${id}\n   ${texts.join('\n   ')}`); }
  const whole = say(id, one[0]).made[0], loose_ = new Set(whole.when.keys()), alone = new Set();
  for (const [what, spoil] of Object.entries(spoils)) {
    const { texts, log } = say(id, spoil(one[0])); assert.deepEqual(texts, [], `${id} is said although: ${what}`);
    const c = binder(log, { law: record(), days: [21, 27] }), broken = whole.when.map((w, i) => [w, i]).filter(([w]) =>
      !c.holds(w)).map(([, i]) => i);
    broken.forEach((i) => loose_.delete(i)); if (broken.length === 1) alone.add(broken[0]); }
  if (process.env.SHOW) for (const i of loose_) console.log(`   never broken: ${JSON.stringify(whole.when[i])}`);
  if (process.env.SHOW) for (const i of whole.when.keys()) if (!alone.has(i)
    && !loose_.has(i)) console.log(`   never broken alone: ${JSON.stringify(whole.when[i])}`);
});

// Weeks in which an earlier version of a binder printed something false. [line, what was false, how the first case is changed, what may
// be said now: nothing, unless a true sentence is given].
const amended = (d = 21) => op('amend', d, { s: 0, do: ['bounty'], amounts: [4], newText: 'Two shillings for every cat.' });
const free = (who, n, d) => claim(who, n, d, { paid: 0, owed: 0 });
const LIES = [
  // every line about a bounty in force
  [`${B}gossip-10`, 'she has a stipend, which is in no record', (calls) => calls.map((e) => (e.who === ODO ? { ...e, who: NESSA } : e))],
  [`${I}headline-01`, 'some of them were a present', but({ k: 'HOLD', who: IVO, d: 25 }, { n: 5 })],
  [`${I}caption-03`, 'some of them were a present', but({ k: 'HOLD', d: 22 }, { n: 5 })],
  [`${I}caption-04`, 'some of them were a present', but({ k: 'HOLD', d: 22 }, { n: 5 })],
  [`${R}gossip-02`, 'the number in the record is no house of hers', but({ k: 'HOUSE', home: 30 }, { folk: [PEG] })],
  [`${B}gossip-06`, 'the bounty was moved to cats, and nobody has been paid for a rat since', and(amended())],
  [`${B}gossip-06`, 'set aside, and then changed while it was', and(op('suspend', 14), amended())],
  [`${B}gossip-06`, 'nine loose at dawn, five of them caught that day', and(got(NESSA, 27, { caught: 5 })),
    'There are four rats loose in the whole town. Nessa has fourteen at home.'],
  [`${B}gossip-06`, 'eight were let go on Sunday, perhaps after the count', and(freed(PEG, 8, 27))],
  [`${B}gossip-05`, 'the town took five for nothing', and(free(NESSA, 5, 25)),
    '"Two shillings for every rat." Nessa had two rats that day. Nessa has been paid for thirty-eight since.'],
  [`${B}gossip-09`, 'the vicar and the constable have no house', (calls) => calls.map((e) => (e.k === 'HOUSE'
    && (e.folk.includes(LUSK) || e.folk.includes(WILF)) ? { ...e, folk: [e.folk[0] + 100] } : e))
    .concat([20, 21, 22].flatMap((who, i) => [why(who, 23), hold(who, 4), house(60 + i, [who])]))],
  [`${B}gossip-09`, 'a sixth breeds for this law or another', and(why(PEG, 22, { joint: true }))],
  [`${B}gossip-09`, 'the same law makes every house keep rats', but({ k: 'LAW' }, { do: ['bounty', 'require'] })],
  [`${B}gossip-12`, 'sold five that day as well', but({ k: 'HOLD', d: 12 }, { n: 26 })],
  [`${B}gossip-12`, 'most of the new ones were a present', but({ k: 'SOURCE' }, { born: 1 })],
  [`${B}gossip-13`, 'sold three that day as well', but({ k: 'HOLD', d: 20 }, { n: 12 })],
  [`${B}gossip-13`, 'paid for the old ones, not for young', but({ k: 'SOURCE' }, { born: 1 })],
  [`${B}headline-01`, 'one caught on Sunday was counted loose and at home', and(got(NESSA, 27, { caught: 20 })),
    'Town hands in 1,204 rats, has 1,713 left\nThere were 479 when the bounty began.'],
  [`${B}headline-01`, 'two laws began that day, and everybody was counted twice', and(had(NESSA, 400, 14), had(-1, 400, 14))],
  [`${B}headline-02`, 'caught three more after the last was handed in',
    both(but({ k: 'HOLD', d: 27 }, { n: 11 }), and(got(NESSA, 25, { caught: 3 })))],
  [`${B}headline-02`, 'ten of them were a present', but({ k: 'HOLD', d: 27 }, { n: 18 })],
  [`${B}headline-02`, 'she slept rough from Tuesday', and(house(46, [], 22))],
  [`${B}headline-04`, 'she had no house on Monday', (calls) => calls.map((e) => (e.k === 'HOUSE'
    && e.folk[0] === NESSA ? { ...e, d: 23 } : e))],
  [`${B}headline-04`, 'another had been breeding since before the law', and(got(ODO, 9, { born: 3 }))],
  [`${B}headline-05`, 'a sailor has some of them', and(hold(210, 300)),
    'Fewer rats in streets since bounty\nThere are 57 loose, down from 479. Residents have 1,700 indoors.'],
  [`${B}caption-02`, 'caught ten the day before the bounty', and(got(NESSA, 13, { caught: 10 }))],
  [`${B}caption-02`, 'paid for those she had at first', but({ k: 'SOURCE', who: NESSA }, { born: 1 })],
  [`${B}caption-04`, 'it pays others another sum', and(claim(PEG, 3, 23, { paid: 6 }))],
  [`${B}clerk-02`, 'ten of Nessa\'s were a present, and old', both(but({ k: 'HOLD', who: NESSA, d: 27 }, { n: 19 }),
    but({ k: 'HOLD', who: LUSK, d: 27 }, { n: 7 }))],
  [`${I}gossip-06`, 'the courthouse took them for nothing', both(but({ who: OTTILIE, k: 'CLAIM' }, { paid: 0 }), and(claim(NESSA, 2, 23)))],
  [`${I}gossip-06`, 'some went to an older bounty, so not all were bought', and(claim(OTTILIE, 9, 10, { law: 'L0' }))],
  [`${I}gossip-06`, 'counting began in the second week', but({ d: 3 }, { d: 12 })],
  [`${I}gossip-11`, 'the courthouse paid nothing for ten of them', and(free(NESSA, 10, 25)),
    'The courthouse has paid for six hundred and forty rats since Monday. There were four hundred and seventy-nine in the whole town that morning.'],
  [`${I}gossip-11`, 'everybody was counted twice', and(had(NESSA, 50, 21))],
  [`${R}gossip-01`, 'sold six that day', but({ k: 'HOLD', d: 20 }, { n: 30 })],
  [`${R}gossip-03`, 'sold four and let five go', but({ k: 'HOLD', d: 20 }, { n: 10 })],
  [`${R}gossip-05`, 'she had already got thirty there', and(claim(NESSA, 30, 17))],
  [`${R}gossip-08`, 'he asked for another law about rats to go', but({ k: 'PETITION' }, { answeredBy: 'L5' })],
  [`${R}gossip-09`, 'the same law made every house keep a bucket', (calls) => calls.map((e) => (e.k === 'LAW'
    ? { ...e, do: ['bounty', 'require'] } : e))],
  [`${R}gossip-09`, 'bought them before the bounty gave a reason to', both(but({ k: 'SOURCE' }, { d: 15 }))],
  [`${R}gossip-11`, 'another bounty on rats ran all the while', and(start(7, { law: 'L3' }), claim(PEG, 4, 17, { law: 'L3' }))],
  [`${R}headline-01`, 'one house was not known', and(freed(PEG, 5, 21, { home: null }))],
  [`${R}caption-01`, 'sold six that day', but({ k: 'HOLD', d: 20 }, { n: 20 })],
  [`${R}caption-02`, 'it paid others another sum', and(claim(PEG, 3, 20, { paid: 6, s: 4 }))],
  [`${R}petition-02`, 'forty were caught that day', and(got(ODO, 27, { caught: 40 })),
    'There are one thousand three hundred rats loose in the town. I ask for a bounty on them. I know where fourteen of them used to live.'],
];
for (const [id, what, change, ...now] of LIES) test(`${id} is not fooled: ${what}`, () =>
  assert.deepEqual(say(id, change(CASES[id][0][0])).texts, now));

// Not signed: the ship's sales by night may be in no record; "got her into it" may be a neighbour who only watched; and RELEASE.home must be
// a house, which needs a log from the real engine.
test('a line is signed by a second reader, or is known to wait for one', () => {
  const signed = JSON.parse(readFileSync(new URL('./bounties.reviewed.json', import.meta.url), 'utf8')).map((x) => x.id);
  const waiting = [`${I}gossip-07`, `${R}gossip-07`, `${R}headline-01`];
  assert.deepEqual([...signed, ...waiting].sort(), Object.keys(binders).sort());
});

test('a petitioner or speaker who is not named is still counted', () => {
  const people = (id, i = 0) => say(id, CASES[id][i][0]).made[0].people;
  assert.deepEqual(people(`${B}petition-01`), [NESSA]); assert.deepEqual(people(`${B}petition-03`), [NESSA, JORY]);
    assert.deepEqual(people(`${B}petition-04`), [NESSA, ODO]);
  assert.deepEqual(people(`${R}gossip-12`), [NESSA, MAGDA]); assert.deepEqual(people(`${R}petition-02`), [NESSA]);
});

test('no law, no week or an empty log: nothing is said, and nothing throws', () => {
  for (const id of Object.keys(binders)) for (const o of [{}, { law: record() }, { law: record(), days: [21, 27] }, { days: [21, 27] }])
    assert.deepEqual(binders[id](binder(createLog([]), o)), [], id);
});
