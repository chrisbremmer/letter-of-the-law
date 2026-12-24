// node --test "tests/writers/borders.test.mjs"   Every line of game/story/bind/borders.js: true in two small towns, with the exact words, and
// silent when any one clause of its condition fails. The logs are made by the real recorder, strict, so no field is used that 7.3 lacks.
// BORDERS_SHOW=1 prints what was said, for reading aloud.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createLog, createRecords } from '../../game/sim/records.js';
import { FIRMS, GOODS } from '../../game/sim/data.js';
import { ROSTER } from '../../game/data/roster.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import binders from '../../game/story/bind/borders.js';
addFrames(LINES);

// ---- a small town ---------------------------------------------------------------------------------------------------
// Week 1 begins on day 21. The laws here begin on Monday 28, the week looked at is 28 to 34, unless a test says otherwise.
const NESSA = 0, ODO = 1, DORCAS = 2, IVO = 3, MAGDA = 4, LUSK = 5, WILF = 6, RUTH = 7, HECTOR = 8, JORY = 10, OTTILIE = 11, PEG = 13,
  LAVINIA = 14, LAURENCE = 15,
  VERITY = 16, CLEMENCY = 17, OSBERT = 18, POLLY = 23, AGNES = 28, REUBEN = 29;
const [MON, TUE, WED, THU, FRI, SAT, SUN] = [28, 29, 30, 31, 32, 33, 34], DAYS = [MON, TUE, WED, THU, FRI, SAT, SUN],
  PRIOR = DAYS.map((d) => d - 7);
const KIND = FIRMS.flatMap((k) => Array(k.n).fill(k)), taken = new Set();
const OWNER = KIND.map((k) => { const id = ROSTER.findIndex((p, i) => p.owner && p.trade === k.trade && !taken.has(i)); taken.add(id);
  return id; });
const firmOf = (who) => OWNER.indexOf(who), SHOPS = KIND.flatMap((k, i) => ([9, 10, 11].includes(k.spot) ? [i] : []));
const mask = (...slots) => slots.reduce((m, h) => m | (1 << h), 0), DAY = mask(3, 4, 5, 6, 7), BEYOND = 0;

class Town {
  constructor(law) {
    this.rows = []; this.days = [MON, SUN]; this.law = { id: 'L1', n: 1, rules: [], laws: [], history: [], start: { day: MON }, end: null,
      ...structuredClone(law) };
    OWNER.forEach((who, firm) => this.put('FIRM', { d: 0, s: 0, firm, op: 'open', spot: KIND[firm].spot, paper: who, purse: who, fee: 0,
      staff: [] }));
    this.put('LAW', { d: MON, s: 0, law: 'L1', op: 'start', do: law.kinds, typed: law.typed, newText: law.typed, oldText: '' }); }
  put(k, f) { this.rows.push([k, f]); return this; }
  cut(k, f = () => true) { this.rows = this.rows.filter(([a, b]) => a !== k || !f(b)); return this; }
  fix(k, f, patch) { for (const r of this.rows) if (r[0] === k && f(r[1])) r[1] = { ...r[1], ...patch }; return this; }
  why(who, act, d = MON, more = {}) { return this.put('WHY',
    { d, s: 3, who, act, good: null, law: 'L1', change: null, instead: 'stay', gain: 9, per: 'week', joint: false, first: true, ...more });
    }
  move(who, d = TUE) {
    const firm = firmOf(who), at = KIND[firm].spot; this.why(who, 'relocate', d);
    return this.put('FIRM', { d, s: 3, firm, op: 'move', spot: BEYOND, from: at, paper: who, purse: who, fee: 320, staff: [] }); }
  sell(seller, buyer, made, n, price, d, slot, spot = 7, more = {}) {
    return this.put('SALE', { d, slot, seller, buyer, made, named: made, n, price, spot, covert: 0, law: null, ...more }); }
  land(who, good, n, d, more = {}) { return this.put('LANDING',
    { d, s: 11, who, good, n, declared: false, due: n * 2, law: 'L1', ...more }); }
  fine(who, sum, d, more = {}) { return this.put('FINE',
    { d, s: 6, who, law: 'L1', act: 'sell', good: null, sum, paid: true, spot: 7, by: WILF, payer: who, days: 0, ...more }); }
  /** The town at large counted what everybody had, so somebody was counting. */
  count(days) { for (const d of days) this.put('HOLD', { d, s: 10, who: -1, good: 'rat', n: 50 }); return this; }
  weeks(...starts) { for (const a of starts) this.put('TREASURY', { d: a, s: 3, balance: 1600 }); return this; }
  log() {
    const rec = createRecords({ day: 0, slot: 0, names: Object.keys(GOODS) }, { strict: true });
    for (const [k, f] of this.rows) rec[k.toLowerCase()](f);
    return createLog(Array.from({ length: 9 }, (_, i) => rec.week(i - 2))); }
}
const make = (id, t) => {
  const log = t.log(), speech = ['gossip', 'petition'].includes(LINES[id].kind), c = binder(log, { law: t.law, days: t.days, speech });
  return binders[id](c).map((x) => ({ x, claim: c.make(id, x), log })); };
const says = (id, t) => make(id, t).filter((m) => m.claim).map((m) => m.claim.text);

const tested = new Set();
/** build(p) makes the town. said: two or more [p, words]. not: for each clause, a change that breaks it alone in the first town. */
function line(id, build, said, not) {
  tested.add(id);
  test(id, () => {
    for (const [p, text] of said) {
      const t = build(p), all = make(id, t);
        if (process.env.BORDERS_SHOW) console.log(`${id}\n    ${all.map((m) => m.claim?.text ?? 'FAILED').join('\n    ')}`);
      assert.deepEqual(all.map((m) => m.claim?.text ?? null), [text].flat());
      for (const m of all) { assert.deepEqual(check(structuredClone(m.claim), m.log), { ok: true, bad: [] });
        assert.ok(typeof m.x.score === 'number'); } }
    for (const [why, change] of Object.entries(not)) { const t = build(said[0][0]); change(t); assert.deepEqual(says(id, t), [], why); }
  });
}

// ---- laws -----------------------------------------------------------------------------------------------------------
const engine = (effect, verb, good, more = {}) => ({ id: 'L1.1', effect,
  on: { verb: [].concat(verb), ...(good && { good: [].concat(good) }) }, ...more });
const CAP = { typed: 'No loaf over two shillings', kinds: ['cap'], rules: [{ do: 'cap', act: 'sell', obj: 'bread' }],
  laws: [engine('cap', 'sell', 'bread', { amount: 4, fine: 10 })] };
const TRADE = (trade, typed) => ({ typed, kinds: ['tax'], rules: [{ do: 'tax', act: 'work', who: [trade] }],
  laws: [engine('tax', 'operate', null, { who: { trade: [trade] }, amount: 4 })] });
const BAKERS = TRADE('baker', 'Bakers pay ten shillings a week'), TAVERNS = TRADE('publican', 'Every tavern pays ten shillings');
const SHOPTAX = { typed: 'Shops pay five shillings a day', kinds: ['tax'],
  rules: [{ do: 'tax', act: 'open', amt: { n: 5, unit: 'coin', per: 'day' } }], laws: [engine('tax', 'operate', null, { amount: 2 })] };
const DUTY = (good, typed = `A shilling duty on ${good}`) => ({ typed, kinds: ['tax'],
  rules: [{ do: 'tax', act: 'import', obj: good, amt: { n: 1, unit: 'coin', per: 'item' } }],
  laws: [engine('tax', 'import', good, { amount: 2 })] });
const NOLAND = (good) => ({ typed: `Nobody may land ${good}`, kinds: ['ban'], rules: [{ do: 'ban', act: 'import', obj: good }],
  laws: [engine('ban', 'import', good)] });
const NOSELL = (good, typed = `Nobody may sell ${good}`,
  more = {}) => ({ typed, kinds: ['ban'], rules: [{ do: 'ban', act: 'sell', obj: good }], laws: [engine('ban', 'sell', good, more)] });
const SHUT = (from, to, typed = 'No shop may open from six to six') => ({ typed, kinds: ['ban'],
  rules: [{ do: 'ban', act: 'open', when: { hours: [from, to] } }], laws: [engine('ban', 'operate', null, { when: { from, to } })] });

/** What most lines share: the law ends that very week, was not what the binder thinks, or was changed afterwards. */
const ended = { 'the law had ended': (t) => t.put('LAW', { d: MON, s: 1, law: 'L1', op: 'repeal' }) };
const reworded = { ...ended, 'the law had said something else until then': (t) => t.put('LAW',
  { d: MON, s: 1, law: 'L1', op: 'amend', do: t.law.kinds, typed: 'Something else' }) };
const changed = { ...reworded, 'the law was changed later': (t) => t.put('LAW',
  { d: 35, s: 0, law: 'L1', op: 'amend', do: ['tax'], typed: 'x' }) };
const kind = { 'it was another kind of law': (t) => t.fix('LAW', (f) => f.op === 'start', { do: ['bounty'] }) };
const moved = { 'no law was the reason': (t) => t.cut('WHY', (f) => f.act === 'relocate'),
  'another law was the reason': (t) => t.fix('WHY', (f) => f.act === 'relocate', { law: 'L2' }) };
const alone = { 'another law would have done as well': (t) => t.fix('WHY', (f) => f.act === 'relocate', { joint: true }) };
const back = { 'came back': (t) => t.put('FIRM', { d: SUN, s: 3, firm: firmOf(ODO), op: 'back', spot: 10, from: 0, paper: ODO,
  purse: ODO }) };
const sold = { 'the business was sold': (t) => t.put('FIRM',
  { d: SUN, s: 3, firm: firmOf(ODO), op: 'ruin', spot: 0, paper: JORY, purse: JORY }) };
const unknown = { 'the log does not know every firm': (t) => t.cut('FIRM', (f) => f.firm === 20) };

// ---- past the boundary stone ----------------------------------------------------------------------------------------
line('leaving-town-limits-gossip-01', ([who, sum]) => new Town(CAP).move(who).fine(who, sum, MON), [
  [[ODO, 12],
    'Odo Pell, the baker, paid a hundred and sixty shillings to move past the boundary stone, where the law stops. The fine was six shillings.'],
  [[AGNES, 2],
    'Agnes Mallory, the blacksmith, paid a hundred and sixty shillings to move past the boundary stone, where the law stops. The fine was one shilling.'],
], { ...ended, ...moved, ...alone, 'fined twice': (t) => t.fine(ODO, 12, MON, { s: 8 }), 'never fined': (t) => t.cut('FINE'),
  'fined after it': (t) => t.fix('FINE', () => true, { d: WED }),
  'too dear a fine': (t) => t.fix('FINE', () => true, { sum: 161 }),
    'fee is not the price of the move': (t) => t.fix('FIRM', (f) => f.op === 'move', { fee: 30 }) });

test('a line that comes out too long is dropped: a tavern keeper is one word more than a baker', () => {
  const t = new Town(CAP).move(MAGDA).fine(MAGDA, 12, MON), [m] = make('leaving-town-limits-gossip-01', t); assert.ok(m.x);
    assert.equal(m.claim, null); });

const asked = (t, who) => t.put('PETITION', { d: MON, s: 0, who, problem: 'bread', asks: 'cap', other: -9, good: 'bread',
  answeredBy: 'L1' });
line('leaving-town-limits-gossip-02', ([who, friend, good, n, d]) => asked(new Town(CAP).move(who), friend).sell(who, friend, good, n, 6, d,
  5, BEYOND), [
  [[ODO, DORCAS, 'bread', 2, THU],
    'Odo moved past the boundary stone to get away from Dorcas\'s law. Dorcas walked out there on Thursday, for bread.'],
  [[AGNES, HECTOR, 'bucket', 1, SAT],
    'Agnes moved past the boundary stone to get away from Hector\'s law. Hector walked out there on Saturday, for a bucket.'],
], { ...moved, ...alone, 'it answered nobody': (t) => t.fix('PETITION', () => true, { answeredBy: null }),
  'bought in town': (t) => t.fix('SALE', () => true, { spot: 10 }),
  'bought before the move': (t) => t.fix('SALE', () => true, { d: MON }),
    'somebody else bought': (t) => t.fix('SALE', () => true, { buyer: JORY }) });

const capped = ([who, good, cap, price, left]) => {
  const t = new Town({ ...CAP, laws: [engine('cap', 'sell', good, { amount: cap })] }).move(who), kindOf = KIND[firmOf(who)];
  OWNER.forEach((o, firm) => { if (KIND[firm] !== kindOf) return; const out = o === who;
    t.put('STOCK', { d: THU, s: 11, firm, good, open: 20, close: out ? left : 0.4, soldOutSlot: out ? -1 : 6 }).put('PRICE',
      { d: THU, seller: o, made: good, named: good, price: out ? price : cap }); });
  for (const d of DAYS) for (let id = 0; id < 203; id++) t.put('SUPPER',
    { d, s: 9, who: id, ate: 1, good: 'bread', from: 'self', giver: -9, nights: 0 });
  return t; };
line('leaving-town-limits-gossip-04', capped, [
  [[ODO, 'bread', 4, 6, 60],
    'In town a loaf costs two shillings, by law, and nobody has one. Past the boundary stone it\'s three shillings, and Odo has sixty.'],
  [[AGNES, 'bucket', 6, 10, 2],
    'In town a bucket costs three shillings, by law, and nobody has one. Past the boundary stone it\'s five shillings, and Agnes has two.'],
], { ...changed, ...kind, ...moved, ...unknown, 'one shop had some': (t) => t.fix('STOCK', (f) => f.firm === firmOf(VERITY), { close: 3 }),
  'nobody sold out': (t) => t.fix('STOCK', () => true, { soldOutSlot: -1 }),
  'one shop was not counted': (t) => t.cut('STOCK', (f) => f.firm === firmOf(VERITY)),
    'only one left': (t) => t.fix('STOCK', (f) => f.firm === 0, { close: 1 }),
  'cheaper out there': (t) => t.fix('PRICE', (f) => f.seller === ODO, { price: 3 }),
    'one in town sells below the cap': (t) => t.fix('PRICE', (f) => f.seller === VERITY, { price: 3 }),
  'a stall sells it too': (t) => t.put('PRICE', { d: THU, seller: JORY, made: 'bread', named: 'bread', price: 4 }),
  'somebody sold his own that evening': (t) => t.sell(JORY, RUTH, 'bread', 1, 4, THU, 9),
  'nobody asked one man on one night': (t) => t.cut('SUPPER', (f) => f.who === 70 && f.d === MON),
  'somebody went hungry': (t) => t.fix('SUPPER', (f) => f.who === 70 && f.d === MON, { ate: 0 }),
    'nobody counted suppers': (t) => t.cut('SUPPER') });

const housed = (t, who, home = 5) => t.put('HOUSE',
  { d: 0, s: 3, home, folk: [who, 99], beds: 4, owner: DORCAS, ask: 24, empty: false, shut: false, why: null, burnt: false });
line('leaving-town-limits-gossip-06', ([who, law]) => { const t = housed(new Town(law).move(who), who).sell(who, RUTH, 'bread', 1, 6, FRI, 5, BEYOND);
  DAYS.forEach((d) => t.put('HOURS', { d, firm: firmOf(who), mask: DAY, usual: DAY })); return t; }, [
  [[ODO, CAP], 'Odo Pell sleeps in town and sells past the boundary stone. "No loaf over two shillings" applies to Odo all night.'],
  [[MAGDA, TAVERNS],
    'Magda Quist sleeps in town and sells past the boundary stone. "Every tavern pays ten shillings" applies to Magda all night.'],
], { ...changed, ...moved, ...alone, ...back, ...sold, 'opens at night': (t) => t.fix('HOURS', (f) => f.d === FRI, { mask: mask(11) }),
  'sells after dark all the same': (t) => t.sell(ODO, RUTH, 'bread', 1, 6, FRI, 11, 7), 'has sold nothing there': (t) => t.cut('SALE'),
  'never opens': (t) => t.fix('HOURS', () => true, { mask: 0 }),
  'no home in the log': (t) => t.cut('HOUSE'), 'moved out': (t) => t.put('HOUSE', { d: WED, s: 3, home: 5, folk: [99] }),
    'has no roof': (t) => t.put('HOUSE', { d: WED, s: 3, who: ODO, roofless: true }),
  'the law sets hours': (t) => { t.law.laws[0].when = { from: 6, to: 18 }; },
    'the law is about one place': (t) => { t.law.laws[0].spots = mask(7); },
    'hours not logged': (t) => t.cut('HOURS', (f) => f.d === FRI) });

const FORSHOPS = (good, typed) => ({ typed, kinds: ['ban'], rules: [{ do: 'ban', act: 'sell', obj: good, who: ['shopkeeper'] }],
  laws: [engine('ban', 'sell', good, { who: { role: ['shopkeeper'] } })] });
line('leaving-town-limits-gossip-08', ([who, from, good, n, paid, got, typed]) => new Town(FORSHOPS(good, typed)).move(from).sell(from, who,
  good, n, paid, THU, 4, BEYOND).sell(who, NESSA, good, 1, got, THU, 6).sell(who, RUTH, good, n - 1, got, FRI, 6), [
  [[JORY, ODO, 'bread', 9, 4, 5, 'No shop may sell bread'],
    '"No shop may sell bread." Jory isn\'t a shop. Jory fetched nine loaves from past the boundary stone and made four shillings and sixpence.'],
  [[RUTH + 1, POLLY, 'cloth', 2, 18, 20, 'Shops may not sell cloth'],
    '"Shops may not sell cloth." Hector isn\'t a shop. Hector fetched two bolts of cloth from past the boundary stone and made two shillings.'],
], { ...changed, ...moved, ...unknown, 'only one': (t) => t.fix('SALE', (f) => f.spot === BEYOND, { n: 1 }),
  'at a loss': (t) => t.fix('SALE', (f) => f.spot !== BEYOND, { price: 3 }),
  'has some left': (t) => t.cut('SALE', (f) => f.buyer === RUTH),
    'bought some in town too': (t) => t.sell(LAVINIA, JORY, 'bread', 1, 4, MON, 6, 10),
    'keeps a shop': (t) => t.put('FIRM', { d: TUE, s: 4, firm: 6, op: 'front', spot: 9, paper: JORY, purse: OSBERT }),
  'sold before fetching': (t) => t.fix('SALE', (f) => f.buyer === NESSA, { d: WED }),
    'a stall is a shop by this law, and he sold at one': (t) => { t.law.rules[0] = { do: 'ban', act: 'sell', obj: 'bread', at: ['shop'] };
      t.law.laws = [engine('ban', 'sell', 'bread', { spots: mask(7, 10, 11) })]; },
    'a fine ate some of it': (t) => t.fine(JORY, 4, FRI, { good: 'bread', law: 'L2' }),
    'the law is not for shops alone': (t) => { t.law.rules[0].at = ['town']; } });

line('leaving-town-limits-gossip-09', ([who, good, n, d]) => new Town(CAP).move(who).sell(who, WILF, good, n, 6, d, 5, BEYOND).sell(who,
  RUTH, good, 1, 6, d, 5, BEYOND), [
  [[ODO, 'bread', 2, WED],
    'Wilf can\'t fine anyone past the boundary stone. I saw him out there on Wednesday, at Odo\'s. He bought two loaves.'],
  [[MAGDA, 'ale', 3, SAT],
    'Wilf can\'t fine anyone past the boundary stone. I saw him out there on Saturday, at Magda\'s. He bought three pints of ale.'],
], { ...moved, ...alone, 'only one': (t) => t.fix('SALE', (f) => f.buyer === WILF, { n: 1 }),
  'in town': (t) => t.fix('SALE', () => true, { spot: 10 }), 'before the move': (t) => t.fix('SALE', () => true, { d: MON }),
  'nobody saw him': (t) => t.cut('SALE', (f) => f.buyer === RUTH),
    'another customer': (t) => t.fix('SALE', (f) => f.buyer === WILF, { buyer: JORY }) });

line('leaving-town-limits-gossip-11', ([who, law, d]) => asked(new Town(law).move(who, d), who).sell(who, RUTH, 'bread', 1, 6, SUN, 5,
  BEYOND), [
  [[ODO, CAP, TUE], '"No loaf over two shillings." Odo Pell asked for that one. Odo\'s traded past the boundary stone since Tuesday.'],
  [[MAGDA, TAVERNS, FRI],
    '"Every tavern pays ten shillings." Magda Quist asked for that one. Magda\'s traded past the boundary stone since Friday.'],
], { ...moved, ...alone, ...back, ...sold, 'somebody else asked': (t) => t.fix('PETITION', () => true, { who: DORCAS }),
  'has sold nothing there': (t) => t.cut('SALE') });

const SHOPLAW = { typed: 'Every shop pays five shillings a day', kinds: ['tax'], rules: [{ do: 'tax', act: 'open' }],
  laws: [engine('tax', 'operate', null, { amount: 2 })] };
const lastShop = ([who]) => { const t = new Town(SHOPLAW);
  SHOPS.forEach((f, i) => { if (OWNER[f] !== who) t.move(OWNER[f], DAYS[i % 7]); }); return t; };
const exodus = { 'the last one broke it': (t) => t.put('OFFENCE',
  { d: WED, s: 5, who: ODO, law: 'L1', act: 'sell', good: 'bread', seen: false }),
  'the last one was caught at it': (t) => t.fine(ODO, 4, WED) };
line('leaving-town-limits-headline-01', lastShop, [
  [[ODO], 'Every shop in town now keeps the law\nThere is one. The other 13 have moved past the boundary stone.'],
  [[AGNES], 'Every shop in town now keeps the law\nThere is one. The other 13 have moved past the boundary stone.'],
], { ...changed, ...moved, ...unknown, ...exodus, 'two are left': (t) => t.cut('FIRM', (f) => f.op === 'move'
  && f.firm === firmOf(LAVINIA)), 'a new one opened': (t) => t.put('FIRM',
  { d: FRI, s: 3, firm: 21, op: 'split', from: 0, spot: 10, paper: JORY, purse: ODO }),
  'none is left': (t) => t.move(ODO), 'the law covers bakers only': (t) => { t.law.laws = BAKERS.laws; },
    'the shop goes by another name': (t) => t.put('FIRM', { d: SUN, s: 3, firm: 0, op: 'front', spot: 10, paper: JORY, purse: ODO }) });

const followed = ([who, law, n]) => { const t = new Town(law).move(who, WED);
  [THU, FRI, SAT, SUN].forEach((d, i) => { for (let j = 0; j < n + (i % 2); j++) t.sell(who, 60 + j, 'bread', 1, 6, d, 5, BEYOND); });
  return t; };
line('leaving-town-limits-headline-02', followed, [
  [[ODO, CAP, 31],
    'Baker leaves town, followed daily by 32\nOdo Pell now sells past the boundary stone, where "No loaf over two shillings" does not apply.'],
  [[MAGDA, TAVERNS, 2],
    'Tavern keeper leaves town, followed daily by three\nMagda Quist now sells past the boundary stone, where "Every tavern pays ten shillings" does not apply.'],
], { ...reworded, ...moved, ...alone, ...back, ...sold, 'one customer on Friday': (t) => t.cut('SALE', (f) => f.d === FRI && f.buyer !== 60),
  'nobody on Sunday': (t) => t.cut('SALE', (f) => f.d === SUN),
  'only one day since': (t) => t.fix('FIRM', (f) => f.op === 'move', { d: SAT }).fix('WHY', () => true, { d: SAT }) });

const taxed = ([then, now, gone]) => { const t = new Town(SHOPTAX).fix('LAW', () => true, { d: 21 });
  gone.forEach((who, i) => t.move(who, DAYS[i]));
  t.put('TAX', { d: 23, s: 4, who: ODO, law: 'L1', good: null, n: 1, sum: then });
    if (now) t.put('TAX', { d: WED, s: 4, who: VERITY, law: 'L1', good: null, n: 1, sum: now }); return t; };
line('leaving-town-limits-headline-03', taxed, [
  [[184, 0, [ODO, LAVINIA, POLLY]],
    'Shop tax raises nothing\nIt raised 92 shillings the week before. Since then three shops have moved past the boundary stone.'],
  [[70, 34, [AGNES, REUBEN]],
    'Shop tax raises 17 shillings\nIt raised 35 shillings the week before. Since then two shops have moved past the boundary stone.'],
], { ...changed, ...moved, 'it raised more than half': (t) => t.put('TAX', { d: WED, s: 4, who: 9, law: 'L1', sum: 93 }),
  'one shop moved': (t) => t.cut('FIRM', (f) => f.op === 'move' && f.purse !== ODO),
  'two moved, and one is a tavern': (t) => t.cut('FIRM', (f) => f.op === 'move' && f.purse !== ODO).move(MAGDA),
  'it began this week': (t) => t.fix('LAW', () => true, { d: MON }), 'it is not by the day': (t) => { t.law.rules[0].amt.per = 'week'; },
    'it is a tax on taverns': (t) => { t.law.rules[0].at = ['tavern']; }, 'it is not a tax': (t) => t.fix('LAW', () => true, { do: ['ban'] }) });

const NOHAVE = (good, typed) => ({ typed, kinds: ['ban'], rules: [{ do: 'ban', act: 'own', obj: good }],
  laws: [engine('ban', 'hold', good)] });
line('leaving-town-limits-headline-06', ([who, from, good, n, sum]) => new Town(NOHAVE(good, 'No')).move(from).sell(from, who, good, n, 6,
  WED, 5, BEYOND).put('HOLD', { d: WED, s: 10, who, good, n }).fine(who, sum, FRI, { good, act: 'hoard', spot: 4 }), [
  [[HECTOR, ODO, 'bread', 2, 2],
    'Loaves lawful as far as boundary stone\nHector Plumb bought two on the far side and brought them home. The fine was one shilling.'],
  [[OTTILIE, AGNES, 'bucket', 14, 24],
    'Buckets lawful as far as boundary stone\nOttilie Marsh bought 14 on the far side and brought them home. The fine was twelve shillings.'],
], { ...changed, ...kind, ...moved, 'only one': (t) => t.fix('SALE', () => true, { n: 1 }),
  'bought in town': (t) => t.fix('SALE', () => true, { spot: 10 }), 'bought after the fine': (t) => t.fix('SALE', () => true, { d: SAT }),
  'fined twice': (t) => t.fine(HECTOR, 2, SAT, { good: 'bread' }),
  'had sold them': (t) => t.sell(HECTOR, RUTH, 'bread', 1, 9, THU, 5),
    'fined past the stone': (t) => t.fix('FINE', () => true, { spot: 0 }),
    'they never came home': (t) => t.cut('HOLD'), 'it is unlawful for bakers only': (t) => { t.law.laws[0].who = { trade: ['baker'] }; },
    'three are lawful': (t) => { t.law.laws[0].over = 3; }, 'the ban is on selling': (t) => { t.law.laws[0].on.verb = ['sell']; } });

const lastBaker = ([who, law, gone]) => { const t = new Town(law); gone.forEach((g, i) => t.move(g, DAYS[i]));
  return t.sell(who, RUTH, KIND[firmOf(who)].kind === 'bakery' ? 'bread' : 'ale', 1, 4, SAT, 5, KIND[firmOf(who)].spot); };
line('leaving-town-limits-caption-01', lastBaker, [
  [[ODO, BAKERS, [LAVINIA, LAURENCE, VERITY]], 'At the bakery, the law is being kept by Odo Pell.'],
  [[OSBERT, TAVERNS, [MAGDA, CLEMENCY]], 'At the tavern, the law is being kept by Osbert Ingleby.'],
], { ...changed, ...moved, ...unknown, ...exodus,
  'somebody else sells there': (t) => t.sell(JORY, RUTH, 'bread', 1, 4, SAT, 5, 10),
  'an odd-job man has bought it, and is no baker by law': (t) => t.put('FIRM',
    { d: MON, s: 3, firm: 0, op: 'ruin', spot: 10, paper: JORY, purse: JORY }).fix('SALE', () => true, { seller: JORY }),
  'two bakeries are left': (t) => t.cut('FIRM', (f) => f.op === 'move'
  && f.purse === LAVINIA), 'it sells nothing': (t) => t.cut('SALE'),
  'the shop is his in name only': (t) => t.put('FIRM', { d: SUN, s: 3, firm: 0, op: 'front', spot: 10, paper: JORY, purse: ODO }),
    'he is no longer registered as a baker': (t) => t.why(ODO, 'register') });

line('leaving-town-limits-caption-02', ([who, law, good]) => new Town(law).move(who).sell(who, RUTH, good, 1, 6, FRI, 5, BEYOND), [
  [[ODO, CAP, 'bread'], 'The law ends at this stone. Odo Pell\'s counter starts here.'],
    [[MAGDA, TAVERNS, 'ale'], 'The law ends at this stone. Magda Quist\'s counter starts here.'],
], { ...ended, ...moved, ...alone, ...back, ...sold, 'sold nothing there': (t) => t.cut('SALE'),
  'sold in town': (t) => t.fix('SALE', () => true, { spot: 10 }) });

const regulars = ([who, old, come]) => { const t = new Town(CAP).move(who, WED), spot = KIND[firmOf(who)].spot;
  for (let j = 0; j < old; j++) { for (let d = 23; d < WED; d++) t.sell(who, 60 + j, 'bread', 1, 4, d, 5, spot);
    if (j < come) t.sell(who, 60 + j, 'bread', 1, 6, FRI, 5, BEYOND); }
  // one who came now and then, and one who is new
  return t.sell(who, 190, 'bread', 1, 4, 25, 5, spot).sell(who, 191, 'bread', 1, 6, FRI, 5, BEYOND); };
line('leaving-town-limits-petition-01', regulars, [
  [[ODO, 60, 9],
    'I moved past the boundary stone to escape your law. Nine of my sixty daily customers followed. I ask you to send the other fifty-one.'],
  [[MAGDA, 12, 11],
    'I moved past the boundary stone to escape your law. Eleven of my twelve daily customers followed. I ask you to send the other one.'],
], { ...ended, ...moved, ...alone, ...back, ...sold, 'one followed': (t) => t.cut('SALE', (f) => f.spot === BEYOND && f.buyer > 60),
  'all followed': (t) => { for (let j = 9; j < 60; j++) t.sell(ODO, 60 + j, 'bread', 1, 6, SAT, 5, BEYOND); },
  'none came every day': (t) => t.cut('SALE', (f) => f.d === 27) });

line('leaving-town-limits-petition-02', ([, law, gone]) => { const t = new Town(law); gone.forEach((g, i) => t.move(g, DAYS[i])); return t;
  }, [
  [[OSBERT, TAVERNS, [MAGDA, CLEMENCY]],
    'I ask that "Every tavern pays ten shillings" be kept, for the good of the town. I am the only tavern keeper left in it.'],
  [[REUBEN, TRADE('smith', 'No hammering before noon'), [AGNES]],
    'I ask that "No hammering before noon" be kept, for the good of the town. I am the only blacksmith left in it.'],
], { ...reworded, ...moved, ...alone, ...unknown, 'one more is left': (t) => t.cut('FIRM', (f) => f.op === 'move' && f.purse === CLEMENCY),
  'one came back': (t) => t.put('FIRM', { d: SUN, s: 3, firm: 4, op: 'back', spot: 9, paper: MAGDA, purse: MAGDA }),
  'one lost his tavern and is still in town': (t) => t.put('FIRM',
    { d: SUN, s: 3, firm: 5, op: 'ruin', spot: 0, paper: JORY, purse: JORY }),
    'the shop is in another name': (t) => t.put('FIRM', { d: SUN, s: 3, firm: 6, op: 'front', spot: 9, paper: JORY, purse: OSBERT }) });
test('a baker never calls himself the only baker: his men are bakers too', () => {
  const t = new Town(BAKERS).move(LAVINIA).move(LAURENCE).move(VERITY); assert.deepEqual(says('leaving-town-limits-petition-02', t), []);
    });

line('leaving-town-limits-petition-03', ([who, law, d]) => new Town(law).move(who, d), [
  [[ODO, CAP, MON], 'I left town on Monday to escape "No loaf over two shillings". Three of my rivals stayed. I ask you to enforce it.'],
  [[MAGDA, TAVERNS, THU],
    'I left town on Thursday to escape "Every tavern pays ten shillings". Two of my rivals stayed. I ask you to enforce it.'],
], { ...reworded, ...moved, ...alone, ...back, ...sold, ...unknown,
  'one rival stayed': (t) => t.move(LAVINIA).move(VERITY).cut('WHY', (f) => f.who !== ODO),
  'one of them is his too': (t) => t.put('FIRM', { d: SUN, s: 3, firm: 1, op: 'ruin', spot: 10, paper: ODO, purse: ODO }) });

const drafted = (t, more = {}) => { t.cut('LAW').put('DRAFT',
  { d: MON, s: 0, goods: [], spots: [], hours: [], amounts: [], typed: t.law.typed, ...more }); return t; };
const gone = (t, list) => { list.forEach((who, i) => t.move(who, 21 + i)); return t; };
const read = { 'it is not the sheet being read': (t) => t.fix('DRAFT', () => true, { typed: 'Something else' }),
  'there is no draft': (t) => t.cut('DRAFT'), 'nobody moved for a law': (t) => t.cut('WHY'), ...unknown };
line('leaving-town-limits-clerk-01', ([law, list]) => gone(drafted(new Town(law)), list), [
  [[BAKERS, [ODO, LAVINIA]], 'This applies inside the boundary stone. Of the four shops it describes, two are inside.'],
  [[TRADE('weaver', 'Weavers pay a shilling'), [23, 24, 25]],
    'This applies inside the boundary stone. Of the five shops it describes, two are inside.'],
], { ...read, 'more are inside': (t) => t.cut('FIRM', (f) => f.op === 'move' && f.purse === ODO),
  'one is inside': (t) => t.move(VERITY, 24), 'an odd-job man owns one, and is no baker by law': (t) => t.put('FIRM',
    { d: 24, s: 3, firm: firmOf(VERITY), op: 'ruin', spot: 10, paper: JORY, purse: JORY }),
  'it is about cats, and not shops': (t) => { t.law.laws[0].on.verb = ['hold']; }, 'it names no trade': (t) => { delete t.law.laws[0].who; } });

const NOTHERE = (good, at) => ({ typed: `No ${good} at the ${at}`, kinds: ['ban'], rules: [{ do: 'ban', act: 'sell', obj: good, at: [at] }],
  laws: [engine('ban', 'sell', good)] });
line('leaving-town-limits-clerk-02', ([who, good, at, spot, d]) => gone(drafted(new Town(NOTHERE(good, at)),
  { goods: [good], spots: [spot] }).sell(who, RUTH, good, 1, 4, d, 5, spot), [who]).fix('FIRM', (f) => f.op === 'move', { d: 27 }), [
  [[ODO, 'bread', 'bakery', 10, 26], 'This forbids the sale of bread at the bakery. The last sale there was on Saturday.'],
  [[MAGDA, 'ale', 'tavern', 9, 22], 'This forbids the sale of ale at the tavern. The last sale there was on Tuesday.'],
], { ...read, 'sold there yesterday': (t) => t.sell(ODO, RUTH, 'bread', 1, 4, 27, 5, 10),
  'cake was sold there yesterday': (t) => t.sell(ODO, RUTH, 'cake', 1, 4, 27, 1, 10),
  'it forbids only some of it': (t) => { t.law.rules[0].if = [{ k: 'qty', op: 'gt', n: 3 }]; }, 'a week ago or more': (t) => t.fix('SALE', () => true, { d: 21 }),
  'a seller is still in town': (t) => t.sell(VERITY, RUTH, 'bread', 1, 4, 24, 5, 10),
  'the draft is about something else': (t) => t.fix('DRAFT', () => true, { goods: ['cake'] }),
    'and somewhere else': (t) => t.fix('DRAFT', () => true, { spots: [9] }), 'it is no ban': (t) => { t.law.rules[0].do = 'tax'; } });

const priced = ([who, law, goods]) => { const t = new Town(law).move(who, TUE);
  goods.forEach(([g, p]) => { for (const d of [27, SUN]) t.put('PRICE',
  { d, seller: who, made: g, named: g, price: d === 27 ? p : p + 0.05 }); }); return t; };
const NOALE = { typed: 'Ale at a shilling, no more', kinds: ['cap'], rules: [{ do: 'cap', act: 'sell' }],
  laws: [engine('cap', 'sell', 'ale', { amount: 2 })] };
line('leaving-town-limits-notice-01', priced, [
  [[ODO, CAP, [['bread', 6], ['cake', 9]]],
    'Odo Pell, baker, has moved from the bakery to the far side of the boundary stone. Prices are as they were before Monday.'],
  [[MAGDA, NOALE, [['ale', 3]]],
    'Magda Quist, tavern keeper, has moved from the tavern to the far side of the boundary stone. Prices are as they were before Monday.'],
], { ...changed, ...moved, ...alone, ...back, ...sold,
  'cake is dearer': (t) => t.fix('PRICE', (f) => f.d === SUN && f.made === 'cake', { price: 10 }),
  'cake is cheaper': (t) => t.fix('PRICE', (f) => f.d === SUN && f.made === 'cake', { price: 8 }),
  'sells bread as cake, and dearer': (t) => t.put('PRICE', { d: SUN, seller: ODO, made: 'bread', named: 'cake', price: 12 }),
  'sells something new': (t) => t.put('PRICE', { d: SUN, seller: ODO, made: 'grain', named: 'grain', price: 2 }),
    'no price from before': (t) => t.cut('PRICE', (f) => f.d === 27), 'it is no price law': (t) => { t.law.laws[0].effect = 'tax'; },
  'it began a week earlier': (t) => t.fix('LAW', () => true, { d: 21 }) });

// ---- smuggling ------------------------------------------------------------------------------------------------------
const paid = { 'it was declared': (t) => t.fix('LANDING', () => true, { declared: true }) },
  byDay = { 'it came by day': (t) => t.fix('LANDING', () => true, { s: 5 }) };
line('smuggling-gossip-01', ([who, me, good, n, mine, d]) => new Town(DUTY(good)).land(who, good, n, d).sell(who, me, good, mine, 3, d + 1,
  6).put('HOUSE', { d: 0, s: 3, home: 5, folk: [me, 99], beds: 4, owner: DORCAS }).count([d - 1]).put('HOLD', { d: SUN, s: 10, who: me, good, n: mine }), [
  [[JORY, RUTH, 'gin', 30, 6, TUE],
    'Jory landed thirty glasses of gin on Tuesday night and paid no duty. I\'d have reported it, only six of them are in my house.'],
  [[NESSA, HECTOR, 'cloth', 4, 2, FRI],
    'Nessa landed four bolts of cloth on Friday night and paid no duty. I\'d have reported it, only two of them are in my house.'],
], { ...changed, ...kind, ...paid, ...byDay, ...unknown, 'only three': (t) => t.fix('LANDING', () => true, { n: 3 }),
  'bought one': (t) => t.fix('SALE', () => true, { n: 1 }), 'bought more than he landed': (t) => t.fix('SALE', () => true, { n: 31 }),
  'he had some before': (t) => t.put('HOLD', { d: MON, s: 10, who: JORY, good: 'gin', n: 1 }),
    'nobody counted before': (t) => t.cut('HOLD', (f) => f.who === -1), 'he bought some': (t) => t.sell(DORCAS, JORY, 'gin', 1, 3, WED, 5),
    'he landed more by day': (t) => t.land(JORY, 'gin', 2, WED, { s: 5 }),
  'he swapped for some': (t) => t.put('SWAP', { d: WED, s: 5, a: DORCAS, b: JORY, gaveGood: 'gin', gaveN: 1, gotGood: 'bread', gotN: 1,
    spot: 3, covert: false }), 'he was given one': (t) => t.put('GIFT', { d: WED, s: 5, from: DORCAS, to: JORY, good: 'gin', n: 1 }),
  'her lodger bought one too': (t) => t.sell(JORY, 99, 'gin', 1, 3, WED, 6), 'nobody knows where she lives': (t) => t.cut('HOUSE'),
  'she had some before': (t) => t.put('HOLD', { d: MON, s: 10, who: RUTH, good: 'gin', n: 1 }),
    'she bought some elsewhere': (t) => t.sell(DORCAS, RUTH, 'gin', 1, 3, WED, 5), 'she landed some': (t) => t.land(RUTH, 'gin', 2, WED),
    'she has drunk one': (t) => t.fix('HOLD', (f) => f.who === RUTH, { n: 5 }) });

line('smuggling-gossip-04', ([who, good, day, night, d]) => new Town(DUTY(good)).land(who, good, day, d,
  { s: 5, declared: true }).put('TAX', { d, s: 5, who, law: 'L1', good, n: day, sum: day * 2 }).land(who, good, night, d), [
  [[MAGDA, 'gin', 2, 30, TUE],
    'Magda declared two glasses of gin on Tuesday and paid the duty to the penny. The other thirty came in after dark.'],
  [[IVO, 'grain', 3, 4, FRI],
    'Ivo declared three sacks of grain on Friday and paid the duty to the penny. The other four came in after dark.'],
], { ...changed, ...kind, 'more came after midnight': (t) => t.land(MAGDA, 'gin', 4, WED, { s: 1 }),
  'more came that no law was noted for': (t) => t.land(MAGDA, 'gin', 4, TUE, { s: 6, law: null }), 'declared one': (t) => t.fix('LANDING', (f) => f.declared, { n: 1 }),
  'one by night': (t) => t.fix('LANDING', (f) => !f.declared, { n: 1 }), 'paid less': (t) => t.fix('TAX', () => true, { sum: 3 }),
  'paid nothing': (t) => t.cut('TAX'),
  'nothing by night': (t) => t.cut('LANDING', (f) => !f.declared),
    'on another day': (t) => t.fix('LANDING', (f) => !f.declared, { d: WED }),
    'more came by day, undeclared': (t) => t.land(MAGDA, 'gin', 4, TUE, { s: 6 }) });

const NOSHIP = (good) => ({ typed: `No ${good} may leave the town`, kinds: ['ban'], rules: [{ do: 'ban', act: 'export', obj: good }],
  laws: [engine('ban', 'export', good)] });
line('smuggling-gossip-07', ([good, firm, total, left]) => new Town(NOSHIP(good)).put('MAKE',
  { d: TUE, s: 5, firm, good, n: total - 4, unitCost: 3 }).put('MAKE', { d: FRI, s: 5, firm, good, n: 4, unitCost: 3 })
  .put('STOCK', { d: SUN, s: 11, firm, good, open: left, close: left, soldOutSlot: -1 }), [
  [['cloth', 13, 40, 3],
    'Nobody\'s allowed to ship bolts of cloth out. We\'ve made forty since the ban and sold none here. There\'s three left.'],
  [['bucket', 18, 31, 2],
    'Nobody\'s allowed to ship buckets out. We\'ve made thirty-one since the ban and sold none here. There\'s two left.'],
], { ...changed, ...kind, 'made nine': (t) => t.fix('MAKE', () => true, { n: 4.5 }),
  'one left': (t) => t.fix('STOCK', () => true, { close: 1 }), 'more than half left': (t) => t.fix('STOCK', () => true, { close: 21 }),
  'sold one here': (t) => t.sell(POLLY, RUTH, 'cloth', 1, 9, WED, 5, 11),
  'sold one, nobody knows where': (t) => t.sell(POLLY, RUTH, 'cloth', 1, 9, WED, 5, -1),
  'one shop was not counted': (t) => t.put('MAKE', { d: TUE, s: 5, firm: 14, good: 'cloth', n: 4, unitCost: 3 }),
  'three may be shipped': (t) => { t.law.laws[0].over = 3; }, 'others may ship it': (t) => { t.law.laws[0].who = { trade: ['weaver'] }; },
    'the ban is on landing': (t) => { t.law.laws[0].on.verb = ['import']; } });

line('smuggling-gossip-10', ([good, d, loads]) => { const t = new Town(DUTY(good)); loads.forEach(([who, n]) => t.land(who, good, n, d));
  return t; }, [
  [['gin', TUE, [[IVO, 9], [JORY, 4], [NESSA, 2]]],
    'I went down to the quay on Tuesday night to see who was dodging the duty. There were three of us. Ivo had the most.'],
  [['grain', FRI, [[NESSA, 2], [MAGDA, 12], [JORY, 2], [60, 3]]],
    'I went down to the quay on Friday night to see who was dodging the duty. There were four of us. Magda had the most.'],
], { ...changed, ...kind, ...paid, ...byDay, 'a fourth came after midnight': (t) => t.land(60, 'gin', 3, WED, { s: 0 }),
  'a fourth had one bottle': (t) => t.land(60, 'gin', 1, TUE), 'there were two': (t) => t.cut('LANDING', (f) => f.who === NESSA),
  'two had the most': (t) => t.fix('LANDING', (f) => f.who === JORY, { n: 9 }) });
test('the speaker at the quay was there, and is not the one named', () => {
  const t = new Town(DUTY('gin')).land(IVO, 'gin', 9, TUE).land(JORY, 'gin', 4, TUE).land(NESSA, 'gin', 2, TUE);
    assert.deepEqual(make('smuggling-gossip-10', t)[0].claim.people, [IVO, JORY]); });

line('smuggling-gossip-11', ([who, good, was, now]) => new Town(NOLAND(good)).weeks(14, 21, MON).land(who, good, was, 15,
  { s: 5, declared: true, law: null }).land(who, good, was, 25, { s: 5, declared: true, law: null }).land(who, good, now, TUE), [
  [[MAGDA, 'gin', 9, 31], 'Magda landed nine glasses of gin a week when it was allowed. Since the ban it\'s thirty-one.'],
    [[IVO, 'grain', 2, 4], 'Ivo landed two sacks of grain a week when it was allowed. Since the ban it\'s four.'],
], { ...changed, ...kind, ...byDay, 'some came after midnight': (t) => t.land(MAGDA, 'gin', 5, WED, { s: 0 }),
  'it was set aside for a time': (t) => t.put('LAW', { d: MON, s: 1, law: 'L1', op: 'suspend' }).put('LAW', { d: MON, s: 2, law: 'L1',
    op: 'resume' }), 'less than twice as many': (t) => t.fix('LANDING', (f) => f.d === TUE, { n: 17 }),
  'one a week before': (t) => t.fix('LANDING', (f) => f.d < MON, { n: 1 }), 'nobody counted the weeks': (t) => t.cut('TREASURY'),
  'it is a duty': (t) => { t.law.laws[0].effect = 'tax'; } });

line('smuggling-headline-02', ([who, good, n]) => { const t = new Town(DUTY(good)).count(PRIOR).sell(who, RUTH, good, n, 3, WED, 6);
  if (firmOf(who) >= 0) PRIOR.forEach((d) => t.put('STOCK', { d, s: 11, firm: firmOf(who), good, open: 0, close: 0, soldOutSlot: -1 }));
  return t; }, [
  [[MAGDA, 'gin', 9], 'No glasses of gin declared at the quay\nMagda Quist, tavern keeper, sold nine this week.'],
    [[NESSA, 'cloth', 14], 'No bolts of cloth declared at the quay\nNessa Crake, rat catcher, sold 14 this week.'],
], { ...changed, ...kind, ...unknown, 'some was taxed': (t) => t.put('TAX',
  { d: TUE, s: 5, who: ODO, law: 'L1', good: 'gin', n: 1, sum: 2 }),
  'some was declared': (t) => t.land(ODO, 'gin', 2, TUE, { s: 5, declared: true }),
  'some was made': (t) => t.put('MAKE', { d: TUE, s: 5, firm: 4, good: 'gin', n: 3, unitCost: 1 }),
  'sold one': (t) => t.fix('SALE', () => true, { n: 1 }),
    'had some at home': (t) => t.put('HOLD', { d: 24, s: 10, who: MAGDA, good: 'gin', n: 1 }),
    'had some in the shop': (t) => t.fix('STOCK', (f) => f.d === 24, { close: 2 }),
    'nobody looked in the shop': (t) => t.cut('STOCK', (f) => f.d === 24),
    'nobody counted one evening': (t) => t.cut('HOLD', (f) => f.d === 24) });

const caught = ([who, good, n, due, sum, d]) => new Town(DUTY(good)).land(who, good, n, d, { due }).fine(who, sum, d + 1, { good, s: 3 });
line('smuggling-headline-03', caught, [
  [[MAGDA, 'gin', 30, 24, 4, TUE],
    'Smuggler fined two shillings\nMagda Quist, tavern keeper, landed 30 glasses of gin by night. The duty would have been twelve shillings.'],
  [[IVO, 'grain', 14, 12, 6, FRI],
    'Smuggler fined three shillings\nIvo Sard, harbourmaster, landed 14 sacks of grain by night. The duty would have been six shillings.'],
], { ...changed, ...kind, ...paid, ...byDay, 'the duty was less than twice the fine': (t) => t.fix('FINE', () => true, { sum: 13 }),
  'one bottle': (t) => t.fix('LANDING', () => true, { n: 1 }), 'not fined': (t) => t.cut('FINE'),
  'fined twice': (t) => t.fine(MAGDA, 4, WED, { good: 'gin', s: 8 }),
  'fined for another load': (t) => t.land(MAGDA, 'gin', 5, MON), 'fined before it': (t) => t.fix('FINE', () => true, { d: TUE, s: 5 }) });

line('smuggling-headline-04', ([who, friend, law, good, gain, sum, d]) => new Town(law).land(friend, good, 5, MON).put('REPORT',
  { d: MON, s: 11, who, about: friend, act: 'nightrun', law: 'L1', paid: gain, true: true }).land(who, good, 4, d).fine(who, sum, d + 1,
  { good, s: 3 }), [
  [[IVO, MAGDA, DUTY('gin'), 'gin', 10, 8, FRI],
    'Informer paid five shillings, fined four shillings\nIvo Sard reported Magda Quist for smuggling gin, and was caught landing some on Friday.'],
  [[ODO, NESSA, NOLAND('grain'), 'grain', 20, 2, WED],
    'Informer paid ten shillings, fined one shilling\nOdo Pell reported Nessa Crake for smuggling grain, and was caught landing some on Wednesday.'],
], { ...changed, ...kind, 'the report was false': (t) => t.fix('REPORT', () => true, { true: false }),
  'the report was not paid': (t) => t.fix('REPORT', () => true, { paid: 0 }),
  'it was only smuggled after the report': (t) => t.fix('REPORT', () => true, { s: 5 }),
  'the report came after': (t) => t.fix('REPORT', () => true, { d: SAT }), 'not fined': (t) => t.cut('FINE'),
  'the other never landed any': (t) => t.cut('LANDING', (f) => f.who === MAGDA),
    'fined for another load': (t) => t.land(IVO, 'gin', 5, THU) });

line('smuggling-headline-07', ([who, n, his, law]) => { const t = new Town(law);
  for (let i = 0; i < n; i++) t.put('REPORT', { d: DAYS[i % 7], s: 6, who: 60 + i, about: i < his ? who : 100 + i, act: 'nightrun',
  law: 'L1', paid: 10, true: true }); return t; }, [
  [[IVO, 9, 7, DUTY('gin')], 'Reward paid for nine smugglers\nIvo Sard, harbourmaster, was seven of them.'],
    [[POLLY, 14, 13, NOSHIP('cloth')], 'Reward paid for 14 smugglers\nPolly Kimber, master weaver, was 13 of them.'],
], { ...changed, 'two reports': (t) => t.cut('REPORT', (f) => f.who > 61),
  'all were him': (t) => t.fix('REPORT', () => true, { about: IVO }),
  'he was one': (t) => t.fix('REPORT', (f) => f.who > 60, { about: 100 }).fix('REPORT', (f) => f.who === 62, { about: 101 }).fix('REPORT',
  (f) => f.who > 62, { paid: 0 }), 'they were false': (t) => t.fix('REPORT', () => true, { true: false }),
  'nobody was paid': (t) => t.fix('REPORT', () => true, { paid: 0 }),
    'it is no smuggling law': (t) => { t.law.laws[0].on.verb = ['sell']; } });

line('smuggling-caption-01', ([who, good, n]) => new Town(DUTY(good)).land(who, good, n, TUE), [
  [[MAGDA, 'gin', 9], 'Magda Quist is not declaring nine glasses of gin.'],
    [[IVO, 'grain', 14], 'Ivo Sard is not declaring 14 sacks of grain.'],
], { ...changed, ...kind, ...paid, ...byDay, 'only one': (t) => t.fix('LANDING', () => true, { n: 1 }),
  'no duty was due': (t) => t.fix('LANDING', () => true, { due: 0 }),
  'another good': (t) => t.fix('LANDING', () => true, { good: 'cloth' }) });

line('smuggling-caption-04', ([who, friend, law, good, n]) => { const t = new Town(law).put('IDEA',
  { d: MON, s: 3, scheme: 7, act: 'nightrun', good, who, from: friend, nth: 2, law: 'L1' }).land(who, good, 5, TUE);
  for (let i = 1; i < n; i++) t.land(60 + i, good, 3, WED); return t; }, [
  [[ODO, MAGDA, DUTY('gin'), 'gin', 5], 'Magda Quist taught Odo Pell this on Monday. Five do it now.'],
    [[JORY, IVO, NOLAND('cloth'), 'cloth', 14], 'Ivo Sard taught Jory Bick this on Monday. Fourteen do it now.'],
], { ...changed, ...kind, ...byDay, 'one more came after midnight': (t) => t.land(90, 'gin', 3, THU, { s: 0 }),
  'it was the trick to another law': (t) => t.fix('IDEA', () => true, { law: 'L2' }), 'two do it': (t) => t.cut('LANDING', (f) => f.who > 61),
  'he thought of it': (t) => t.fix('IDEA', () => true, { from: -1 }), 'he learned it later': (t) => t.fix('IDEA', () => true, { d: FRI }),
  'he learned something else': (t) => t.fix('IDEA', () => true, { act: 'covert' }) });

const content = ([who, good, was, now]) => { const t = new Town(DUTY(good)).weeks(21, MON).land(who, good, 4, TUE);
  for (const [d, sum] of [[24, was], [SAT, now]]) t.sell(who, RUTH, good, 4, sum / 4, d, 5).put('INCOME',
  { d, s: 5, who, source: 'takings', sum }); return t; };
line('smuggling-petition-01', content, [
  [[MAGDA, 'gin', 18, 60],
    'Please keep the duty on gin. It has never cost me a penny. I took nine shillings a week before it and thirty shillings since.'],
  [[JORY, 'cloth', 12, 16],
    'Please keep the duty on cloth. It has never cost me a penny. I took six shillings a week before it and eight shillings since.'],
], { ...changed, ...kind, ...paid, ...byDay, 'paid it once': (t) => t.put('TAX',
  { d: WED, s: 5, who: MAGDA, law: 'L1', good: 'gin', n: 1, sum: 2 }), 'was fined': (t) => t.fine(MAGDA, 2, WED),
  'paid the fine of another': (t) => t.fine(JORY, 4, WED, { payer: MAGDA }),
  'took some of it from the ship': (t) => t.fix('SALE', (f) => f.d === SAT, { price: 6 }), 'earns less': (t) => t.fix('INCOME', (f) => f.d === SAT, { sum: 18 }).fix('SALE', (f) => f.d === SAT, { price: 4.5 }), 'earned nothing before': (t) => t.cut('INCOME', (f) => f.d === 24),
  'sold ale before': (t) => t.sell(MAGDA, RUTH, 'ale', 1, 2, 24, 5, 9),
    'sells ale now': (t) => t.sell(MAGDA, RUTH, 'ale', 1, 2, SAT, 5, 9) });

line('smuggling-petition-02', ([who, friend, law, n, sum, d]) => new Town(law).land(who, 'gin', 3, d).fine(who, sum, d + 1,
  { good: 'gin', s: 3 }).land(friend, 'gin', n, d), [
  [[JORY, MAGDA, DUTY('gin'), 9, 10, TUE],
    'I was fined five shillings for landing gin on Tuesday night. Magda Quist landed nine glasses of gin beside me and was not. I ask for fairness.'],
  [[NESSA, IVO, NOLAND('gin'), 2, 4, FRI],
    'I was fined two shillings for landing gin on Friday night. Ivo Sard landed two glasses of gin beside me and was not. I ask for fairness.'],
], { ...changed, ...kind, 'so was she': (t) => t.fine(MAGDA, 4, WED, { good: 'gin' }), 'not fined': (t) => t.cut('FINE'),
  'she owed nothing': (t) => t.fix('LANDING', (f) => f.who === MAGDA, { due: 0 }), 'she landed one': (t) => t.fix('LANDING', (f) => f.who === MAGDA, { n: 1 }),
  'another night': (t) => t.fix('LANDING', (f) => f.who === MAGDA, { d: THU }),
  'by day': (t) => t.fix('LANDING', (f) => f.who === MAGDA, { s: 5 }),
  'she declared it': (t) => t.fix('LANDING', (f) => f.who === MAGDA, { declared: true }) });

line('smuggling-petition-03', ([who, good, sum, price, others]) => { const t = new Town(DUTY(good)).put('TAX',
  { d: TUE, s: 5, who, law: 'L1', good, n: 4, sum }).sell(who, RUTH, good, 1, price, WED, 6);
  for (let i = 0; i < others; i++) t.sell(60 + i, HECTOR, good, 1, price - 1, THU, 6); return t; }, [
  [[MAGDA, 'gin', 8, 6, 9], 'I paid four shillings duty on gin. Nine others sell it for less than I do. I ask how they manage.'],
    [[NESSA, 'cloth', 28, 24, 2], 'I paid fourteen shillings duty on cloth. Two others sell it for less than I do. I ask how they manage.'],
], { ...changed, ...kind, 'somebody else paid': (t) => t.put('TAX', { d: TUE, s: 5, who: ODO, law: 'L1', good: 'gin', n: 1, sum: 2 }),
  'one other': (t) => t.cut('SALE', (f) => f.seller > 60), 'they ask as much': (t) => t.fix('SALE', () => true, { price: 6 }),
  'sells none': (t) => t.cut('SALE', (f) => f.seller === MAGDA) });

line('smuggling-petition-04', ([who, n, gain]) => { const t = new Town(DUTY('gin')).fix('LAW', () => true, { d: 14 });
  for (let i = 0; i < n; i++) t.put('REPORT', { d: 15 + (i % 12), s: 11, who, about: 60 + i, act: 'nightrun', law: 'L1', paid: gain,
  true: true }); return t; }, [
  [[HECTOR, 9, 10], 'I have reported nine smugglers, at five shillings each. This week there were none. I ask you to raise the duty.'],
    [[WILF, 14, 4], 'I have reported fourteen smugglers, at two shillings each. This week there were none. I ask you to raise the duty.'],
], { ...changed, ...kind, 'a tenth was not paid for': (t) => t.put('REPORT', { d: MON, s: 11, who: HECTOR, about: 90, act: 'nightrun', law: 'L1', paid: 0,
    true: true }), 'one report': (t) => t.cut('REPORT', (f) => f.about > 60),
  'one was paid less': (t) => t.fix('REPORT', (f) => f.about === 60, { paid: 4 }),
  'the same man twice': (t) => t.fix('REPORT', (f) => f.about === 60, { about: 61 }),
  'there was one this week': (t) => t.land(ODO, 'gin', 4, WED), 'they were false': (t) => t.fix('REPORT', () => true, { true: false }) });

const raise = ([good, sellers, payers]) => { const t = new Town(DUTY(good)).fix('LAW', () => true, { d: 21 }), rule = t.law.rules[0],
  more = { ...rule, amt: { ...rule.amt, n: 4 } };
  t.law.history = [{ week: 2, op: 'amend', oldText: '', newText: '', oldRules: [rule], newRules: [more], text: 'Make it four shillings' }];
    t.put('DRAFT', { d: MON, s: 0, goods: [good], spots: [], hours: [], amounts: [8], typed: 'Make it four shillings' });
  for (let i = 0; i < sellers; i++) t.sell(60 + i, RUTH, good, 1, 3, 24, 6);
    for (let i = 0; i < payers; i++) t.put('TAX', { d: 23, s: 5, who: 60 + i, law: 'L1', good, n: 1, sum: 2 }); return t; };
line('smuggling-clerk-02', raise, [
  [['gin', 9, 1], 'This raises the duty on gin. Last week nine people sold it, and one paid.'],
    [['grain', 14, 0], 'This raises the duty on grain. Last week 14 people sold it, and none paid.'],
], { ...kind, 'the duty had ended': (t) => t.put('LAW', { d: 21, s: 1, law: 'L1', op: 'repeal' }),
  'more than half paid': (t) => { for (let i = 1; i < 5; i++) t.put('TAX',
  { d: 23, s: 5, who: 60 + i, law: 'L1', good: 'gin', n: 1, sum: 2 }); },
  'one sold it': (t) => t.cut('SALE', (f) => f.seller > 60).cut('TAX'),
  'it was a duty on cloth': (t) => { t.law.history[0].oldRules = [{ ...t.law.rules[0], obj: 'cloth' }]; },
  'it lowers the duty': (t) => { t.law.history[0].newRules[0].amt.n = 0.5; },
  'the unit is not the same': (t) => { t.law.history[0].newRules[0].amt.unit = 'pct'; },
    'it is another sheet': (t) => t.fix('DRAFT', () => true, { typed: 'Something else' }) });

line('smuggling-notice-01', ([good, got, fines]) => { const t = new Town(DUTY(good));
  if (got) t.put('TAX', { d: TUE, s: 5, who: ODO, law: 'L1', good, n: 4, sum: got });
  return t.fine(MAGDA, fines - 2, WED, { good }).fine(IVO, 2, FRI, { good }).fine(JORY, 50, FRI, { good, paid: false }); }, [
  [['gin', 8, 124],
    'Duty on gin is payable at the quay. Duty received to date: four shillings. Fines received for not paying it: 62 shillings.'],
    [['cloth', 0, 36],
    'Duty on cloth is payable at the quay. Duty received to date: nothing. Fines received for not paying it: 18 shillings.'],
], { ...changed, ...kind, 'the duty raised more than half as much': (t) => t.put('TAX',
  { d: FRI, s: 5, who: ODO, law: 'L1', good: 'gin', n: 4, sum: 56 }),
  'no fine was paid': (t) => t.fix('FINE', () => true, { paid: false }) });

// ---- trade at night -------------------------------------------------------------------------------------------------
const NOW = SHUT(6, 18), quiet = { covert: 1 };
const asleep = (t, who, slot) => { for (const d of PRIOR) for (let id = 0; id < 263; id++) if (id !== who) t.put('SLEEP',
  { d, slot, who: id, spot: 3 }); return t; };
const shifted = { 'no law was the reason': (t) => t.cut('WHY'),
  'another law would have done as well': (t) => t.fix('WHY', () => true, { joint: true }) };
line('night-trade-gossip-04', ([who, good, n, slot]) => { const t = asleep(new Town(NOW).why(who, 'shift'), who, slot);
  for (let i = 0; i < n; i++) t.sell(who, 60 + i, good, 1, 4, THU, slot, KIND[firmOf(who)].spot); return t; }, [
  [[ODO, 'bread', 19, 2], 'There\'s nineteen of us up at four in the morning, for bread. Before the law it was just Odo.'],
    [[AGNES, 'bucket', 3, 1], 'There\'s three of us up at two in the morning, for buckets. Before the law it was just Agnes.'],
], { ...reworded, ...shifted, 'two others': (t) => t.cut('SALE', (f) => f.buyer > 61),
  'somebody else was up': (t) => t.cut('SLEEP', (f) => f.who === 80 && f.d === 24),
  'he slept too': (t) => t.put('SLEEP', { d: 24, slot: 2, who: ODO, spot: 3 }), 'nobody looked': (t) => t.cut('SLEEP'),
  'by day': (t) => t.fix('SALE', () => true, { slot: 5 }) });

const backdoor = ([who, good, n, d]) => { const t = new Town(NOSELL(good)).why(who, 'covert').sell(who, RUTH, good, 1, 4, 24, 5,
  KIND[firmOf(who)].spot); for (let i = 0; i < n; i++) t.sell(who, 60 + i, good, 1, 4, d, 11, KIND[firmOf(who)].spot, quiet); return t; };
line('night-trade-gossip-09', backdoor, [
  [[MAGDA, 'ale', 9, MON], 'I never knew Magda\'s had a back door until the ban. There were nine of us at it on Monday.'],
    [[ODO, 'bread', 2, FRI], 'I never knew Odo\'s had a back door until the ban. There were two of us at it on Friday.'],
], { ...changed, ...kind, ...shifted, 'one more came for cordial': (t) => t.sell(MAGDA, 90, 'cordial', 1, 4, MON, 11, 9, quiet), 'one customer': (t) => t.cut('SALE', (f) => f.buyer > 60),
  'sold openly': (t) => t.fix('SALE', () => true, { covert: 0 }),
  'had done it before': (t) => t.fix('SALE', (f) => f.d === 24, { covert: 1 }),
  'nobody was counting before': (t) => t.cut('SALE', (f) => f.d === 24),
  'the ban is on something else': (t) => { t.law.laws[0].on.good = ['gin']; } });

const DARK = (good) => NOSELL(good, `No ${good} after dark`, { when: { from: 20, to: 6 } });
line('night-trade-gossip-12', ([who, good, n, slot]) => new Town(DARK(good)).why(who, 'covert').sell(who, LUSK, good, n, 4, WED, slot,
  KIND[firmOf(who)].spot, quiet).sell(who, RUTH, good, 1, 4, WED, slot, KIND[firmOf(who)].spot, quiet), [
  [[ODO, 'cake', 2, 11], 'No cakes after dark, says the law. Reverend Lusk left Odo\'s back door at ten at night with two.'],
    [[MAGDA, 'ale', 6, 0], 'No pints of ale after dark, says the law. Reverend Lusk left Magda\'s back door at midnight with six.'],
], { ...changed, ...kind, ...shifted, 'only one': (t) => t.fix('SALE', (f) => f.buyer === LUSK, { n: 1 }),
  'openly': (t) => t.fix('SALE', () => true, { covert: 0 }), 'by day': (t) => t.fix('SALE', () => true, { slot: 5 }),
  'another customer': (t) => t.fix('SALE', (f) => f.buyer === LUSK, { buyer: JORY }),
  'the only customer': (t) => t.cut('SALE', (f) => f.buyer === RUTH),
  'the law forbids it by day too': (t) => { delete t.law.laws[0].when; } });

const nightshop = ([who, good, n, slot, d = THU]) => { const t = new Town(NOW).why(who, 'shift'), firm = firmOf(who);
  for (const x of [27, ...DAYS]) t.put('HOURS', { d: x, firm, mask: x === 27 ? DAY : mask(slot), usual: DAY });
  for (let i = 0; i < n; i++) t.sell(who, 60 + i, good, 1, 4, d, slot, KIND[firm].spot); return t; };
line('night-trade-headline-01', nightshop, [
  [[MAGDA, 'ale', 31, 0], 'The tavern shut all day, as required\nMagda Quist opened at midnight and served 31.'],
    [[ODO, 'bread', 2, 2], 'The bakery shut all day, as required\nOdo Pell opened at four in the morning and served two.'],
    [[AGNES, 'bucket', 3, 11], 'The workshop shut all day, as required\nAgnes Mallory opened at ten at night and served three.'],
], { ...changed, ...kind, ...shifted, ...unknown, 'the law is on noise, and it makes little': (t) => { t.law.laws[0].on.noise = 9; }, 'one customer': (t) => t.cut('SALE', (f) => f.buyer > 60),
  'one sale by day': (t) => t.sell(MAGDA, RUTH, 'ale', 1, 3, THU, 8, 9),
  'open by day': (t) => t.fix('HOURS', (f) => f.d === THU, { mask: mask(0, 9) }),
  'open since ten': (t) => t.fix('HOURS', (f) => f.d === WED, { mask: mask(11) }),
  'hours not logged': (t) => t.cut('HOURS', (f) => f.d === THU),
  'the law lets it open by day': (t) => { t.law.laws[0].when = { from: 6, to: 12 }; },
    'it has moved out': (t) => t.put('FIRM', { d: SUN, s: 3, firm: 4, op: 'move', spot: 0, from: 9, paper: MAGDA, purse: MAGDA }) });

const busy = ([law, was, now, n]) => { const t = new Town(law).why(ODO, 'shift');
  for (let i = 0; i < n; i++) t.sell(ODO, 60 + i, 'bread', 1, 4, 24, was, 10).sell(ODO, 60 + i, 'bread', 1, 4, THU, now, 10);
  return t.sell(ODO, RUTH, 'bread', 9, 4, 24, 4, 10).sell(ODO, RUTH, 'bread', 9, 4, THU, 8, 10); };
line('night-trade-headline-03', busy, [
  [[NOW, 6, 2, 4], 'Town\'s busiest hour is now four in the morning\nBefore "No shop may open from six to six", it was noon.'],
    [[SHUT(6, 20, 'Shops must shut in daylight'), 9, 11, 2],
    'Town\'s busiest hour is now ten at night\nBefore "Shops must shut in daylight", it was six in the evening.'],
], { ...reworded, 'no law was the reason': (t) => t.cut('WHY'),
  'a tie': (t) => { for (let i = 0; i < 3; i++) t.sell(ODO, 80 + i, 'bread', 1, 4, FRI, 8, 10); },
  'a tie before': (t) => { for (let i = 0; i < 3; i++) t.sell(ODO, 80 + i, 'bread', 1, 4, 25, 4, 10); },
  'it was night before': (t) => t.fix('SALE', (f) => f.d === 24 && f.slot === 6, { slot: 1 }),
  'it is day now': (t) => t.fix('SALE', (f) => f.d === THU && f.slot === 2, { slot: 7 }) });

line('night-trade-headline-04', ([who, friend, good, slot, price]) => new Town(DARK(good)).sell(friend, who, good, 1, price, WED, slot,
  KIND[firmOf(friend)].spot, quiet).sell(friend, RUTH, good, 2, price, THU, slot, KIND[firmOf(friend)].spot, quiet).put('REPORT',
  { d: THU, s: 5, who, about: friend, act: 'sell', law: 'L1', paid: 4, true: true }), [
  [[HECTOR, MAGDA, 'ale', 0, 6],
    'Witness to night trading comes forward\nHector Plumb saw Magda Quist sell a pint of ale at midnight. Hector Plumb paid three shillings for it.'],
    [[PEG, ODO, 'bread', 2, 4],
    'Witness to night trading comes forward\nPeg Rudd saw Odo Pell sell a loaf at four in the morning. Peg Rudd paid two shillings for it.'],
], { ...changed, ...kind, 'the report may be about noise': (t) => { t.law.laws[0].on.verb = ['sell', 'work']; },
  'the report was false': (t) => t.fix('REPORT', () => true, { true: false }), 'bought two': (t) => t.fix('SALE', (f) => f.buyer === HECTOR, { n: 2 }),
  'bought by day': (t) => t.fix('SALE', (f) => f.buyer === HECTOR, { slot: 5 }),
  'bought nothing': (t) => t.cut('SALE', (f) => f.buyer === HECTOR),
  'bought after reporting': (t) => t.fix('SALE', (f) => f.buyer === HECTOR, { d: FRI }),
  'reported somebody else': (t) => t.fix('REPORT', () => true, { about: CLEMENCY }),
  'for breaking another law': (t) => t.fix('REPORT', () => true, { law: 'L2' }),
    'the only customer': (t) => t.cut('SALE', (f) => f.buyer === RUTH),
    'the hour was allowed': (t) => { t.law.laws[0].when = { from: 2, to: 6 }; } });

line('night-trade-caption-03', ([who, good, slot]) => new Town(NOW).why(who, 'shift').sell(who, 60, good, 1, 4, THU, slot,
  KIND[firmOf(who)].spot).sell(who, 61, good, 1, 4, THU, slot, KIND[firmOf(who)].spot), [
  [[MAGDA, 'ale', 0], 'Magda Quist sells nothing by day. It is midnight.'],
    [[ODO, 'bread', 2], 'Odo Pell sells nothing by day. It is four in the morning.'],
], { ...changed, ...kind, ...shifted, 'sold one by day': (t) => t.sell(MAGDA, RUTH, 'ale', 1, 3, TUE, 8, 9),
  'one customer': (t) => t.cut('SALE', (f) => f.buyer === 61), 'it is day': (t) => t.fix('SALE', () => true, { slot: 5 }),
  'the law allows it by day': (t) => { t.law.laws[0].when = { from: 6, to: 12 }; } });

line('night-trade-caption-04', ([who, good, slot, law]) => nightshop([who, good, 3, slot]).fix('HOURS', (f) => f.d >= MON,
  { mask: 0 }).fix('SALE', () => true, quiet).fix('LAW', () => true, { typed: law.typed }), [
  [[MAGDA, 'ale', 5, NOW], 'Magda Quist\'s front door is shut, by law. This is the back.'],
    [[ODO, 'bread', 7, NOW], 'Odo Pell\'s front door is shut, by law. This is the back.'],
], { ...changed, ...kind, ...shifted, ...unknown, 'the front is open': (t) => t.fix('HOURS', () => true, { mask: DAY }),
  'sold openly': (t) => t.fix('SALE', () => true, { covert: 0 }),
  'one of them by the front': (t) => t.sell(MAGDA, RUTH, 'ale', 1, 4, THU, 5, 9), 'one customer': (t) => t.cut('SALE', (f) => f.buyer > 60),
  'the law lets it open then': (t) => { t.law.laws[0].when = { from: 12, to: 18 }; }, 'hours not logged': (t) => t.cut('HOURS') });

line('night-trade-petition-02', ([who, good, slot, was, now]) => nightshop([who, good, 3, slot, SUN]).put('INCOME',
  { d: 24, s: 5, who, source: 'takings', sum: was }).put('INCOME', { d: THU, s: 5, who, source: 'takings', sum: now }), [
  [[MAGDA, 'ale', 0, 60, 102],
    'Your law has me opening at midnight. My takings are up twenty-one shillings a week. I ask to be compensated.'],
    [[ODO, 'bread', 2, 80, 84],
    'Your law has me opening at four in the morning. My takings are up two shillings a week. I ask to be compensated.'],
], { ...reworded, ...shifted, ...unknown, 'up by less than two shillings': (t) => t.fix('INCOME', (f) => f.d === THU, { sum: 63 }),
  'takings not logged before': (t) => t.cut('INCOME', (f) => f.d === 24),
  'opens by day': (t) => t.fix('HOURS', (f) => f.d === SUN, { mask: DAY }), 'opened then before the law': (t) => t.fix('HOURS', (f) => f.d === 27, { mask: mask(0) }), 'one customer': (t) => t.cut('SALE', (f) => f.buyer > 60) });

// ---- false sentences once caught, each in a town of its own ----------------------------------------------------------
const silent = (why, id, build) => test(`${id} is silent: ${why}`, () => assert.deepEqual(says(id, build()), []));
silent('a ship is in, with buckets aboard', 'leaving-town-limits-gossip-04', () => {
  const t = capped([AGNES, 'bucket', 6, 10, 2]); for (const k of ['STOCK', 'PRICE']) t.fix(k, () => true, { d: FRI }); return t; });
silent('more had followed at first', 'leaving-town-limits-petition-01', () => {
  const t = regulars([ODO, 12, 9]); for (let j = 0; j < 3; j++) t.sell(ODO, 60 + j, 'bread', 1, 6, 37, 5, BEYOND); t.days = [35, 41]; return t; });
silent('he may have caught the fish himself', 'smuggling-gossip-01', () => new Town(DUTY('fish')).land(JORY, 'fish', 9, TUE).sell(JORY, RUTH,
  'fish', 4, 3, WED, 6).put('HOUSE', { d: 0, s: 3, home: 5, folk: [RUTH], beds: 4, owner: DORCAS }).count([MON]).put('HOLD',
  { d: SUN, s: 10, who: RUTH, good: 'fish', n: 4 }));
silent('ale is brewed at home, and nobody counts that', 'smuggling-gossip-07', () => new Town(NOSHIP('ale')).put('MAKE',
  { d: TUE, s: 5, firm: 4, good: 'ale', n: 40, unitCost: 1 }).put('STOCK', { d: SUN, s: 11, firm: 4, good: 'ale', open: 3, close: 3 }));
silent('ale is brewed at home, and nobody counts that', 'smuggling-headline-02', () => new Town(DUTY('ale')).count(PRIOR).sell(NESSA, RUTH,
  'ale', 9, 3, WED, 6));
const hawker = () => new Town(SHUT(18, 6, 'No shop may open after dark')).why(JORY, 'covert').sell(JORY, RUTH, 'ale', 1, 4, WED, 0)
  .sell(JORY, HECTOR, 'ale', 1, 4, WED, 0).put('REPORT', { d: THU, s: 5, who: RUTH, about: JORY, act: 'sell', law: 'L1', paid: 4, true: true });
silent('the law shuts shops, and he has none', 'night-trade-headline-04', hawker);
silent('the law shuts shops, and he has none', 'night-trade-caption-03', () => { const t = hawker(); t.law.laws = NOW.laws; return t; });
test('a rival who left and came back did not stay', () => {
  const t = new Town(CAP).move(ODO, MON).move(LAVINIA, TUE).put('FIRM',
    { d: SAT, s: 3, firm: firmOf(LAVINIA), op: 'back', spot: 10, from: 0, paper: LAVINIA, purse: LAVINIA });
  assert.deepEqual(says('leaving-town-limits-petition-03', t).filter((x) => x.includes('Monday')),
    ['I left town on Monday to escape "No loaf over two shillings". Two of my rivals stayed. I ask you to enforce it.']); });
test('sailors are customers and sellers too', () => {
  const t = regulars([MAGDA, 12, 11]); for (let d = 23; d < WED; d++) t.sell(MAGDA, 210, 'ale', 1, 4, d, 5, 9);
  assert.match(says('leaving-town-limits-petition-01', t)[0], /Eleven of my thirteen daily customers .* the other two\./);
  const u = new Town(DUTY('gin')).put('TAX', { d: TUE, s: 5, who: MAGDA, law: 'L1', good: 'gin', n: 4, sum: 8 });
  for (const [who, price] of [[MAGDA, 6], [60, 5], [61, 5], [210, 5]]) u.sell(who, RUTH, 'gin', 1, price, WED, 6);
  assert.match(says('smuggling-petition-03', u)[0], /Three others sell it for less/); });

// ---- the file as a whole --------------------------------------------------------------------------------------------
const DROPPED = ['smuggling-gossip-08', 'smuggling-clerk-01', 'night-trade-headline-02', 'night-trade-headline-06', 'night-trade-caption-02',
  'night-trade-petition-03', 'night-trade-clerk-01', 'night-trade-clerk-03', 'night-trade-notice-01'];
test('every line of the file is bound and tested, or dropped by name', () => {
  const ids = JSON.parse(readFileSync(new URL('../../lab/writing/borders.json', import.meta.url),
    'utf8')).map((l) => l.id).filter((id) => LINES[id]);
  assert.deepEqual([...Object.keys(binders), ...DROPPED].sort(), ids.sort());
    assert.deepEqual([...tested].sort(), Object.keys(binders).sort()); });
test('no claim was made that failed its own check', () => assert.equal(failed.n, 0, JSON.stringify(failed.last)));
test('without a law, a week or a record, nothing is said', () => {
  const t = new Town(CAP), log = t.log();
  for (const [id, bind] of Object.entries(binders)) {
    assert.deepEqual(bind(binder(log, { days: [MON, SUN] })), [], id); assert.deepEqual(bind(binder(log, { law: t.law })), [], id);
    for (const law of [CAP, BAKERS, SHOPTAX, DUTY('gin'), NOLAND('gin'), NOSELL('ale'), NOW]) assert.deepEqual(says(id, new Town(law)), [],
      id); } });
