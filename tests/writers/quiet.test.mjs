// node --test "tests/writers/quiet.test.mjs"   Every line of game/story/bind/quiet.js: the exact words in two small towns or more, and for
// the clauses of its condition, towns in which one of them fails and the line stays away. The logs are made by the real recorder, strict,
// so no field is used that CONTRACTS 7.3 lacks. QUIET_SHOW=1 prints what was said, for reading aloud.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLog, createRecords } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import { translateAll } from '../../game/sim/translate.js';
import { DROPPED, EVERY as binders, HELD } from '../../game/story/bind/quiet.js';
addFrames(LINES);

// ---- a small town ---------------------------------------------------------------------------------------------------------
// Week 1 begins on day 21. The week looked at is week 2: Monday 28 to Sunday 34.
const [MON, TUE, WED, THU, FRI, SAT, SUN] = [28, 29, 30, 31, 32, 33, 34], PRIOR = MON - 7;
const [NESSA, ODO, DORCAS, IVO, MAGDA, LUSK, WILF, RUTH, HECTOR, LETTICE, JORY, OTTILIE, NED, PEG, LAVINIA] = Array.from({ length: 15 },
  (_, i) => i);
const days = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), mask = (...slots) => slots.reduce((m, h) => m | 1 << h, 0);
const from = (a, b) => mask(...days(a, b)), word = (good) => ({ hen: 'chicken' }[good] ?? good);          // the player's word for a good

class Town {
  /** law: { typed, rules, laws, start, ... } of L1, or null for a town whose only law, L0, ended on day `ended`. */
  constructor(law, { ended = PRIOR } = {}) {
    this.rows = []; this.week = [MON, SUN];
    // Somebody is counting: a theft long ago, under the engine's own order, which is not in the book
    this.put('OFFENCE', { who: 60, law: 'theft', act: 'steal', good: 'bread', seen: false, d: 10, s: 5 }).put('FINE',
      { who: 61, law: 'theft', act: 'steal', good: 'bread', sum: 25, paid: 25, by: WILF, d: 10, s: 5 });
    this.put('LAW', { law: 'L0', op: 'start', do: ['bounty'], typed: 'Four shillings a rat', newText: 'Four shillings a rat', d: 7,
      s: 0 }).put('LAW', { law: 'L0', op: 'repeal', d: Math.min(ended, law?.start ?? ended), s: 0 });
    if (!law) { this.law = null; return; }
    const { typed, rules, laws = [], start = PRIOR, fine = 24, amounts = [], history = [] } = structuredClone(law);
    this.law = { id: 'L1', n: 1, typed, rules, laws, history, start: { day: start }, end: null };
    this.put('LAW', { law: 'L1', op: 'start', do: rules.map((r) => r.do), typed, oldText: '', newText: typed, fine, amounts, d: start,
      s: 0 }); }
  put(k, f) { this.rows.push([k, f]); return this; }
  each(ds, k, f) { for (const d of ds) this.put(k, { d, ...(typeof f === 'function' ? f(d) : f) }); return this; }
  cut(k, f = () => true) { this.rows = this.rows.filter(([a, b]) => a !== k || !f(b)); return this; }
  fix(k, f, patch) { for (const r of this.rows) if (r[0] === k && f(r[1])) r[1] = { ...r[1], ...patch }; return this; }
  repeal(d = MON) { return this.put('LAW', { law: 'L1', op: 'repeal', d, s: 0 }); }
  /** The law is changed: new words, rules and figures. */
  amend(typed, rules, { d = MON, op = 'amend', amounts = [], fine = 24 } = {}) {
    const old = this.rows.findLast(([k, f]) => k === 'LAW' && f.law === 'L1')[1].newText, oldRules = this.law.rules;
    this.law.history.push({ week: (d - 21) / 7 + 1, op, oldText: old, newText: typed, oldRules, newRules: rules, text: typed });
    this.law.rules = rules;
    return this.put('LAW', { law: 'L1', op, do: rules.map((r) => r.do), typed, oldText: old, newText: typed, fine, amounts, d, s: 0 }); }
  fine(who, d, more = {}) { const sum = more.sum ?? 24;
  return this.put('FINE', { who, payer: who, law: 'L1', act: 'sell', good: null, sum, paid: sum, spot: 8, by: WILF, days: 0, d, s: 5,
    ...more }); }
  breach(who, d, more = {}) { return this.put('OFFENCE', { who, law: 'L1', act: 'sell', good: null, seen: false, d, s: 5, ...more }); }
  why(who, act, good, d, more = {}) { return this.put('WHY', { who, act, good, law: 'L1', change: null, instead: 'idle', gain: 3,
    per: 'unit', joint: false, first: false, d, s: 5, ...more }); }
  sell(seller, buyer, made, n, d, slot = 5, more = {}) { return this.put('SALE', { seller, buyer, made, named: made, n, price: 4, spot: 7,
    covert: 0, law: null, d, slot, ...more }); }
  hold(who, good, n, ds) { return this.each([ds].flat(), 'HOLD', { who, good, n, s: 11 }); }
  /** The town had supper on those days, all but the first `missed` of those from 100 up. */
  supper(ds, missed = 0) { for (const d of ds) for (let who = 0; who < 203; who++) { const ate = !(who >= 100 && who < 100 + missed);
    this.put('SUPPER', { who, ate, good: ate ? 'bread' : null, from: ate ? 'self' : null, giver: -9, nights: ate ? 0 : 1, d, s: 9 });
    } return this; }
  asks(who, asks, d, more = {}) { return this.put('PETITION', { who, problem: 'p', asks, d, s: 4, ...more }); }
  firm(firm, who, spot) { return this.put('FIRM', { firm, op: 'open', paper: who, purse: who, fee: 0, spot, d: 0, s: 0 }); }
  hours(firm, ds, m) { return this.each(ds, 'HOURS', { firm, mask: m, usual: m, s: 3 }); }
  /** What stands in a shop at the end of each day. Shops of other things are counted too, so that none is proved and not guessed. */
  stock(firm, good, n, ds) { return this.each([ds].flat(), 'STOCK', { firm, good, open: n, close: n, soldOutSlot: -1, s: 11 }); }
  walk(spot, ds, slots, more = {}) { for (const d of ds) for (const s of slots) this.put('PATROL', { spot, checked: 2, d, s, ...more });
    return this; }
  home(street, home, folk, d = 7) { return this.put('STREET', { home, street, number: home, next: -1, d: 0, s: 0 }).put('HOUSE',
    { home, folk, beds: 4, owner: DORCAS, ask: 9, empty: !folk.length, shut: false, burnt: false, d, s: 3 }); }
  log() { const rec = createRecords({ day: 0, slot: 0, names: [] }, { strict: true });
    for (const [k, f] of this.rows) rec[k.toLowerCase()](f);
    return createLog(Array.from({ length: 8 }, (_, i) => rec.week(i - 2))); }
}
function make(id, t) {
  const log = t.log(), c = binder(log, { law: t.law, days: t.week, speech: ['gossip', 'petition'].includes(LINES[id].kind) });
  return binders[id](c).map((x) => ({ x, claim: c.make(id, x), log })); }
const says = (id, t) => make(id, t).filter((m) => m.claim).map((m) => m.claim.text);

/** The frames have typewriter quotes; here they are the curly kind, which need no escaping. */
const plain = (s) => s && s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

const tested = new Set();
/** said: two or more [parameters, the words]. not: what is wrong, and a change that makes the first town so. who: people nobody names. */
function line(id, build, said, not, who) {
  tested.add(id);
  test(id, () => {
    assert.ok(said.length > 1 && Object.keys(not).length > 1);
    for (const [p, words] of said) {
      const all = make(id, build(...p));
      if (process.env.QUIET_SHOW) console.log(`${id}\n    ${all.map((m) => m.claim?.text ?? `FAILED ${JSON.stringify(failed.last)}`).join('\n    ')}`);
      assert.deepEqual(all.map((m) => plain(m.claim?.text ?? null)), [words].flat().map(plain));
      for (const m of all) { assert.deepEqual(check(structuredClone(m.claim), m.log), { ok: true, bad: [] });
        assert.ok(m.x.score > 0, 'score'); }
      if (who) assert.ok(who(...p).every((w) => all[0].claim.people.includes(w)), 'people'); }
    for (const [why, change] of Object.entries(not)) { const t = build(...said[0][0]); assert.equal(says(id, t).length > 0, true);
      change(t); assert.deepEqual(says(id, t), [], why); }
  });
}

// ---- laws, and what spoils them ---------------------------------------------------------------------------------------------
const engine = (effect, verb, good) => ({ id: 'L1.1', effect, on: { verb: [verb], ...(good && { good: [good].flat() }) } });
const NOISE = (more) => ({ typed: 'No noise after ten at night', rules: [{ do: 'ban', act: 'noise', when: { hours: [22, 6] } }],
  laws: [engine('ban', 'operate')], ...more });
const NOSELL = (good, more) => ({ typed: `Nobody may sell ${good}`, rules: [{ do: 'ban', act: 'sell', obj: word(good) }],
  laws: [engine('ban', 'sell', good)], ...more });
const NOSTEAL = (more) => ({ typed: 'No stealing', rules: [{ do: 'ban', act: 'steal' }], laws: [engine('ban', 'steal')], ...more });
const TAX = (good, more) => ({ typed: `A shilling on ${good}`,
  rules: [{ do: 'tax', act: 'sell', obj: word(good), amt: { n: 1, unit: 'coin', per: 'item' } }], laws: [engine('tax', 'sell', good)],
  ...more });
const OWN = (kind, good, n) => ({ do: kind, act: 'own', obj: word(good), amt: { n, unit: 'item', each: 'household' } });
const MUST = (good, n = 1, more) => ({ typed: `Every house must have ${n} ${good}`, rules: [OWN('require', good, n)],
  laws: [engine('require', 'hold', good)], amounts: [n], ...more });
const SHUT = (hours, who, more) => ({ typed: 'Everything must shut at night',
  rules: [{ do: 'ban', act: 'open', ...(who && { who: [who] }), when: { hours } }], laws: [engine('ban', 'operate')], ...more });

const gone = { 'the law was struck out': (t) => t.repeal() };
const kindOf = { 'the log has another kind of law': (t) => t.fix('LAW', (f) => f.law === 'L1', { do: ['award'] }) };
const strangers = { 'sailors may break it, and nobody writes that down': (t) => { t.law.rules = [{ do: 'ban', act: 'buy', obj: 'ale' }]; } };
const altered = { 'the law was changed since': (t) => t.put('LAW', { law: 'L1', op: 'amend', typed: 'x', newText: 'x', d: 35, s: 0 }) };
const older = { 'the law is not new': (t) => t.fix('LAW', (f) => f.law === 'L1', { d: PRIOR }) };
const broken = { 'somebody broke it unseen': (t) => t.breach(70, THU), 'a stranger was fined under it': (t) => t.fine(210, THU),
  'nobody counts breaches': (t) => t.cut('OFFENCE') };
const standing = { ...gone, ...altered };
const another = { 'another law is in force': (t) => t.put('LAW', { law: 'L2', op: 'start', do: ['ban'], typed: 'x', newText: 'x', d: PRIOR,
  s: 0 }),
  'another came this week': (t) => t.put('LAW', { law: 'L2', op: 'start', do: ['ban'], typed: 'x', newText: 'x', d: MON, s: 0 }),
  'the old bounty still stands': (t) => t.cut('LAW', (f) => f.law === 'L0' && f.op === 'repeal') };
const unseen = { 'half of the law cannot run': (t) => { t.law.rules = [...t.law.rules, { do: 'ban', act: 'sell', obj: 'ale', to: ['sailor'] }]; },
  'it is about what people own, which is seen only by inspectors': (t) => { t.law.rules = [OWN('cap', 'hen', 4)]; },
  'it is a habit nobody records': (t) => { t.law.rules = [{ do: 'ban', act: 'custom', words: 'whistle' }]; } };

/** The same asking, in the shorthand of a ticket. */
const short = (asks) => (t) => t.fix('PETITION', () => true, { asks });
/** The same town, where the law was the Crown's and not the player's. */
const crown = (t) => { t.law.id = 'C1'; t.rows.forEach(([, f]) => { if (f.law === 'L1') f.law = 'C1'; }); };
const noShip = { 'nobody writes down what the ship buys': (t) => t.cut('SALE', (f) => f.buyer === -2) };

// ===== law obeyed ============================================================================================================
line('law-obeyed-gossip-01', (who, good, ds) => { const t = new Town(NOISE()).fine(who, PRIOR + 2);
  for (const d of ds) t.sell(who, WILF, good, 2, d); return t; },
  [[[MAGDA, 'ale', [MON, TUE, WED, SAT]], 'The constable’s paid Magda for ale four times this week. Last week Magda was paying him.'],
    [[PEG, 'cloth', [TUE, THU, SUN]], 'The constable’s paid Peg for cloth three times this week. Last week Peg was paying him.']],
  { ...gone, 'the fine was not paid': (t) => t.fix('FINE', (f) => f.who === MAGDA, { paid: 0 }),
    'fined by somebody else': (t) => t.fix('FINE', (f) => f.who === MAGDA, { by: JORY }),
    'fined again this week': (t) => t.fine(MAGDA, SUN), 'paid somebody’s fine this week': (t) => t.fine(JORY, SUN, { payer: MAGDA }),
      'only two visits': (t) => t.cut('SALE', (f) => f.d < WED),
    'two visits in one day': (t) => t.sell(MAGDA, WILF, 'ale', 1, MON, 9), 'some went as cordial': (t) => t.fix('SALE', (f) => f.d === MON,
      { named: 'cordial' }), 'one was free': (t) => t.fix('SALE', (f) => f.d === MON, { price: 0 }),
    'the fine was the week before last': (t) => t.fix('FINE', (f) => f.who === MAGDA, { d: PRIOR - 2 }) }, () => [WILF]);

line('law-obeyed-gossip-04', (start, n) => { const t = new Town(NOISE({ start })); for (let i = 0; i < n; i++) t.fine(JORY, start + i);
  return t; },
  [[[PRIOR, 7], 'I gave that law a week. It’s had two weeks, and I’ve had seven fines.'],
    [[14, 2], 'I gave that law a week. It’s had three weeks, and I’ve had two fines.']],
  { ...gone, 'somebody else was fined': (t) => t.fine(MAGDA, SUN), 'only one fine': (t) => t.cut('FINE', (f) => f.d > PRIOR),
    'only one week': (t) => t.fix('LAW', (f) => f.law === 'L1', { d: MON }).fix('FINE', (f) => f.law === 'L1', { d: TUE }),
    'it was set aside for a while': (t) => t.put('LAW', { law: 'L1', op: 'suspend', d: PRIOR, s: 1 }).put('LAW',
      { law: 'L1', op: 'resume', d: MON, s: 0 }) }, () => [JORY]);

const tax = (t, who, good, sum, d) => t.put('TAX', { who, law: 'L1', good, n: 1, sum, d, s: 6 });
line('law-obeyed-gossip-07', (good, was, now, who) => tax(tax(tax(new Town(TAX(good)), who, good, was - 2, PRIOR), JORY, good, 2,
  PRIOR + 5), who, good, now, WED),
  [[['ale', 80, 18, LUSK],
    'The tax on ale brought in forty shillings the first week. This week it was nine shillings, and Tobit paid all of it.'],
    [['bucket', 9, 2, HECTOR],
    'The tax on buckets brought in four shillings and sixpence the first week. This week it was one shilling, and Hector paid all of it.']],
  { ...standing, ...kindOf, 'more than half is left': (t) => tax(t, LUSK, 'ale', 30, FRI), 'two people paid': (t) => tax(t, JORY, 'ale', 2,
    FRI), 'nothing was raised': (t) => t.cut('TAX', (f) => f.d >= MON),
    'this is the first week': (t) => t.fix('LAW', (f) => f.law === 'L1', { d: MON }), 'it taxed something else too': (t) => tax(t, JORY,
      'gin', 2, PRIOR) });

const theft = (t, who, owner, good, n, d, more) => t.put('THEFT', { who, owner, good, n, back: false, d, s: 1, ...more });
line('law-obeyed-gossip-08', (who, owner, good, n) => theft(theft(new Town(NOSTEAL({ start: PRIOR })), who, owner, good, 1, 15), who,
  owner, good, n - 1, 18).firm(2, owner, 10)
  .put('JOB', { firm: 2, who, op: 'hire', why: '', d: 23, s: 3 }).each(days(MON, SUN), 'JOB',
    { firm: 2, staff: 3, wage: 3, startSlot: 3, s: 3 }),
  [[[JORY, ODO, 'bread', 9], 'Jory’s stolen nothing since that law. Jory works for Odo now, who used to lose nine loaves a week.'],
    [[NED, OTTILIE, 'hen', 3], 'Ned’s stolen nothing since that law. Ned works for Ottilie now, who used to lose three hens a week.']],
  { 'was working there all along': (t) => t.fix('JOB', (f) => f.op === 'hire', { d: 12 }),
    'was caught at it again': (t) => t.fine(JORY, THU, { law: 'theft', act: 'steal' }),
    'the law is about cats': (t) => { t.law.rules[0].obj = 'cat'; },
    ...standing, ...kindOf, 'stole again': (t) => theft(t, JORY, MAGDA, 'ale', 1, 25),
    'only one was taken': (t) => t.cut('THEFT', (f) => f.d === 18), 'was taking back their own': (t) => t.fix('THEFT', () => true,
    { back: true }),
    'others stole there too': (t) => theft(t, NED, ODO, 'bread', 2, 16),
      'has left': (t) => t.put('JOB', { firm: 2, who: JORY, op: 'quit', why: '', d: WED, s: 3 }),
      'works for somebody else': (t) => t.fix('FIRM', () => true, { purse: MAGDA }),
    'draws no wage': (t) => t.fix('JOB', (f) => f.wage, { wage: 0 }),
      'the bakery was sold': (t) => t.put('FIRM', { firm: 2, op: 'ruin', paper: ODO, purse: ODO, spot: 10, d: WED, s: 3 }) });

line('law-obeyed-gossip-09', (good, typed, who, n, start = MON) => new Town(NOSELL(good, { typed, start })).sell(who, JORY, good, 1,
  18).sell(who, JORY, 'wood', 1, WED).hold(who, good, n, SUN).sell(ODO, -2, 'wood', 1, 9),
  [[['cat', 'No selling cats', NESSA, 9], '“No selling cats.” Nobody has, since Monday. Nessa’s got nine cats and can’t sell you one.'],
    [['bread', 'Nobody may sell bread.', ODO, 24, PRIOR],
    '“Nobody may sell bread.” Nobody has, since Monday. Odo’s got twenty-four loaves and can’t sell you one.']],
  { ...noShip, 'has more in the shop': (t) => t.firm(3, NESSA, 11).stock(3, 'cat', 5, SUN),
    'the law is a month old': (t) => t.fix('LAW', (f) => f.law === 'L1', { d: 7 }).cut('LAW', (f) => f.law === 'L0')
      .fix('SALE', (f) => f.d === 18, { d: 5 }),
    ...standing, ...kindOf, 'one was sold': (t) => t.sell(PEG, JORY, 'cat', 1, THU), 'one was sold as a cat': (t) => t.sell(PEG, JORY,
    'rat', 1, THU, 5, { named: 'cat' }), 'nobody counts sales': (t) => t.cut('SALE', (f) => f.d === WED),
    'never sold one': (t) => t.cut('SALE', (f) => f.d === 18), 'only one left': (t) => t.fix('HOLD', () => true, { n: 1 }),
      '"Nobody has" would not answer it': (t) => { t.law.typed = 'Cats are not for sale'; },
      'only at night': (t) => { t.law.rules[0].when = { hours: [20, 6] }; } });

line('law-obeyed-headline-01', (who, n) => { const t = new Town(NOISE()).supper([SUN]); for (let i = 0; i < n; i++) t.fine(who, PRIOR + i);
  return t; },
  [[[MAGDA, 6],
    'Law kept by all 203 residents\nThis includes Magda Quist, tavern keeper, who was fined six times for breaking it last week.'],
    [[LUSK, 3],
    'Law kept by all 203 residents\nThis includes Rev. Tobit Lusk, vicar, who was fined three times for breaking it last week.']],
  { ...standing, ...broken, ...unseen, 'fined only twice': (t) => t.cut('FINE', (f) => f.d > PRIOR + 1),
    'not everybody was counted': (t) => t.cut('SUPPER', (f) => f.who === 9) });

line('law-obeyed-headline-03', (who, start, d) => new Town(NOISE({ start })).asks(who, 'noise', start - 1, { answeredBy: 'L1' }).asks(who,
  'repeal', d),
  [[[MAGDA, 14, TUE],
    'Law enters week three without a breach\nMagda Quist, tavern keeper, petitioned for it, and on Tuesday petitioned against it.'],
    [[DORCAS, 7, SUN],
    'Law enters week four without a breach\nDorcas Tull, landlord, petitioned for it, and on Sunday petitioned against it.']],
  { ...strangers, 'it was the law struck out that morning': (t) => t.fix('LAW', (f) => f.law === 'L0' && f.op === 'repeal', { d: MON })
      .fix('PETITION', (f) => f.asks === 'repeal', { d: MON }),
    'it was another law, by its name': (t) => t.fix('PETITION', (f) => f.asks === 'repeal', { asks: 'repeal obj=rat' }),
    'the first petition was to have one struck out': (t) => t.fix('PETITION', (f) => f.answeredBy, { asks: 'repeal obj=rat' }),
    'nobody knows what was asked': (t) => t.fix('PETITION', (f) => f.answeredBy, { asks: null }),
    ...standing, ...broken, ...unseen, ...another, 'it is the second week': (t) => t.fix('LAW', (f) => f.law === 'L1', { d: PRIOR }),
    'asked for another law': (t) => t.fix('PETITION', (f) => f.answeredBy, { answeredBy: 'L2' }),
    'it was somebody else who was against it': (t) => t.fix('PETITION', (f) => f.asks === 'repeal', { who: ODO }),
      'asked for something else': (t) => t.fix('PETITION', (f) => f.asks === 'repeal', { asks: 'ban' }) });

const CAP = (n) => ({ typed: `No loaf over ${n} shillings`, rules: [{ do: 'cap', act: 'sell', obj: 'bread', amt: { n, unit: 'coin' } }],
  laws: [engine('cap', 'sell', 'bread')], amounts: [2 * n], start: MON });
const price = (t, seller, p, d) => t.put('PRICE', { seller, made: 'bread', named: 'bread', price: p, d, s: 3 });
line('law-obeyed-headline-04', (was, now, missed) => price(price(price(new Town(CAP(now / 2)), ODO, was, 27), LAVINIA, was + 1, 27), ODO,
  now, SUN).supper([24], missed).supper([21, 22, 23, 25, 26, 27, ...days(MON, SUN)]).why(JORY, 'buy', 'rat', 9, { law: 'L0' }),
  [[[10, 6, 31],
    'Law works\nBread has gone from five shillings to three shillings. Last week 31 people went without supper. This week nobody did.'],
    [[8, 6, 2],
    'Law works\nBread has gone from four shillings to three shillings. Last week two people went without supper. This week nobody did.']],
  { ...standing, ...kindOf, ...broken, 'a baker still asks the old price': (t) => price(t, LAVINIA, 10, SUN),
    'a baker found a way round it': (t) => t.why(ODO, 'relabel', 'bread', WED), 'nobody asks why': (t) => t.cut('WHY'),
    'a loaf was sold as cake': (t) => t.sell(ODO, JORY, 'bread', 1, THU, 5, { named: 'cake' }),
    'most were not counted one night': (t) => t.cut('SUPPER', (f) => f.d === WED && f.who > 3),
    'most were not counted one night last week': (t) => t.cut('SUPPER', (f) => f.d === 25 && f.who > 3),
    'it limits what one customer may spend': (t) => { t.law.rules[0].amt.per = 'person'; },
    'somebody went without': (t) => t.put('SUPPER', { who: 5, ate: false, d: WED, s: 9 }),
      'one night was not counted': (t) => t.cut('SUPPER', (f) => f.d === WED), 'only one went without last week': (t) => t.cut('SUPPER',
      (f) => f.d === 24 && f.who > 100) });

line('law-obeyed-petition-02', (spot, start, last, nights) => { const t = new Town(NOISE({ start })).walk(spot, nights,
  [10, 11]).walk(spot, [nights[0] + 1], [0, 1]); return last ? t.breach(MAGDA, last) : t; },
  [[[2, MON, null, [MON, TUE, THU, SAT, SUN]],
    'Nobody has broken the law since Monday. I have walked Net Lane on five nights to make sure. I ask for another law.'],
    [[14, PRIOR, TUE, [WED, THU, FRI]],
      'Nobody has broken the law since Tuesday. I have walked the docks on three nights to make sure. I ask for another law.']],
  { ...strangers, 'a thief was seen': (t) => t.breach(NED, WED, { law: 'theft', act: 'steal' }),
    'a thief was caught': (t) => t.fine(NED, WED, { law: 'theft', act: 'steal' }),
    ...standing, ...another, ...unseen, ...older, 'fined under it since': (t) => t.fine(210, SUN),
    'broken since, with too few nights left': (t) => t.breach(70, SAT), 'nobody counts breaches': (t) => t.cut('OFFENCE'),
    'only two nights': (t) => t.cut('PATROL', (f) => f.d > TUE),
    'one more night, but only in the small hours': (t) => t.walk(2, [SAT], [0]) }, () => [WILF]);

line('law-obeyed-clerk-02', (who, ds) => new Town(NOISE({ start: MON })).asks(who, 'noise', 27, { answeredBy: 'L1' }).walk(3, ds,
  [4]).fine(who, WED),
  [[[DORCAS, days(MON, SUN)], 'The constable looked 14 times this week and found one breach. It was Dorcas Tull, who asked for the law.'],
    [[HECTOR, [MON, TUE, WED]],
    'The constable looked six times this week and found one breach. It was Hector Plumb, who asked for the law.']],
  { 'saw a thief': (t) => t.breach(MAGDA, FRI, { law: 'theft', seen: true }),
    'saw a second one by the same person': (t) => t.breach(DORCAS, SAT, { seen: true }),
    'asked for another to be struck out': short('repeal obj=rat'),
    ...standing, ...another, 'found another breach': (t) => t.fine(MAGDA, FRI, { law: 'theft' }),
    'saw another breach': (t) => t.breach(MAGDA, FRI, { seen: true }), 'looked four times': (t) => t.cut('PATROL', (f) => f.d > TUE),
    'did not ask for it': (t) => t.fix('PETITION', () => true, { who: ODO }), 'asked for it to go': (t) => t.fix('PETITION', () => true,
      { asks: 'repeal' }), 'fined for something else': (t) => t.fix('FINE', (f) => f.d === WED, { law: 'theft' }) }, () => [WILF]);

// ===== law does nothing ========================================================================================================
const AT = (good, at) => ({ typed: `No ${good} here`, rules: [{ do: 'ban', act: 'own', obj: word(good), at: [at] }],
  laws: [engine('ban', 'hold', good)], start: MON });
line('law-does-nothing-gossip-01', (good, at, street, who, d) => new Town(AT(good, at)).home(street, 4, [who, 50]).home(street, 5,
  [51]).hold(-1, 'rat', 9, days(20, SUN)).hold(who, good, 1, d - 1).stock(9, 'wood', 40, days(20, SUN)).put('SUPPER', { who, ate: true, good, from: 'self', giver: -9,
  nights: 0, d, s: 9 }),
  [[['hen', 'net_lane', 2, PEG, 22], 'You can’t keep hens on Net Lane now. Nobody there’s got any. Peg ate the last one on Tuesday.'],
    [['fish', 'cod_row', 1, NED, 27], 'You can’t keep fish on Cod Row now. Nobody there’s got any. Ned ate the last one on Sunday.']],
  { 'ate one that evening and sold the last next day': (t) => t.fix('SUPPER', () => true, { d: 21 }),
    'a shop has some': (t) => t.stock(2, 'hen', 6, days(20, SUN)), 'nobody counts the shops': (t) => t.cut('STOCK'),
    'only hoarding is forbidden': (t) => { t.law.rules[0].act = 'hoard'; },
    ...standing, ...kindOf, ...older, 'a neighbour has one': (t) => t.hold(51, 'hen', 1, WED),
    'a neighbour had one too': (t) => t.hold(51, 'hen', 1, 21), 'had two': (t) => t.fix('HOLD', (f) => f.who === PEG, { n: 2 }),
    'somebody gave it to them': (t) => t.fix('SUPPER', () => true, { from: 'friend' }),
    'nobody counted one evening': (t) => t.cut('HOLD', (f) => f.d === THU), 'a home nobody knows about': (t) => t.put('STREET',
      { home: 6, street: 2, number: 6, next: -1, d: 0, s: 0 }), 'somebody moved in with one': (t) => t.put('HOUSE',
      { home: 5, folk: [51, 52], d: TUE, s: 3 }).hold(52, 'hen', 1, WED),
    'it covers the whole town': (t) => { delete t.law.rules[0].at; } });

line('law-does-nothing-gossip-04', (good, most, who, n) =>
  new Town({ ...MUST(good, most), typed: 'x', rules: [OWN('cap', good, most)] }).hold(who, good, n, SUN).hold(JORY, good, 1, SUN).hold(-1,
  good, 99, SUN).stock(9, 'wood', 40, SUN),
  [[['hen', 20, LETTICE, 11], 'The law says twenty hens at most. Lettice’s got more than anybody, and that’s eleven.'],
    [['bread', 100, LUSK, 60], 'The law says a hundred loaves at most. Tobit’s got more than anybody, and that’s sixty.']],
  { 'a shop has more': (t) => t.stock(2, 'hen', 60, SUN), 'nobody counts the shops': (t) => t.cut('STOCK'),
    'it is so many for a street': (t) => { t.law.rules[0].amt.each = 'street'; },
    ...standing, ...kindOf, 'somebody has as many': (t) => t.hold(PEG, 'hen', 11, SUN),
    'at the limit': (t) => t.fix('HOLD', (f) => f.who === LETTICE, { n: 20 }), 'only one': (t) => t.fix('HOLD', (f) => f.who === LETTICE,
    { n: 1 }), 'the log has another figure': (t) => t.fix('LAW', (f) => f.law === 'L1', { amounts: [30] }),
    'the log has two figures': (t) => t.fix('LAW', (f) => f.law === 'L1', { amounts: [20, 5] }) });

const BOUNTY = (good, n, more) => ({ typed: `${n} shillings for a ${good}`,
  rules: [{ do: 'bounty', act: 'surrender', obj: word(good), amt: { n, unit: 'coin', per: 'item' } }],
  laws: [engine('subsidy', 'surrender', good)], amounts: [2 * n], start: MON, ...more });
line('law-does-nothing-gossip-07', (good, n, a, b, p, d) => new Town(BOUNTY(good, n)).put('CLAIM',
  { who: 9, law: 'L0', good: 'rat', n: 3, act: 'surrender', paid: 24, owed: 0, place: 1, d: 9, s: 5 }).sell(a, b, good, 1, d, 5,
  { price: p }),
  [[['pig', 4, PEG, DORCAS, 38, TUE],
    'The town pays four shillings for a pig now. Peg sold one to Dorcas on Tuesday, for nineteen shillings.'],
    [['bread', 1, ODO, IVO, 5, SUN],
    'The town pays one shilling for a loaf now. Odo sold one to Ivo on Sunday, for two shillings and sixpence.']],
  { ...standing, ...kindOf, 'one was handed in': (t) => t.put('CLAIM', { who: 9, law: 'L1', good: 'pig', n: 1, act: 'surrender', paid: 8,
    owed: 0, place: 1, d: WED, s: 5 }), 'nobody counts claims': (t) => t.cut('CLAIM'), 'for less than twice as much': (t) => t.fix('SALE',
    () => true, { price: 15 }),
    'sold two': (t) => t.fix('SALE', () => true, { n: 2 }), 'sold as something else': (t) => t.fix('SALE', () => true, { named: 'goose' }),
      'before the offer': (t) => t.fix('SALE', () => true, { d: 26 }), 'to the ship': (t) => t.fix('SALE', () => true, { buyer: -2 }) });

line('law-does-nothing-headline-01', (typed, at, spot, start, ds) =>
  new Town(NOISE({ typed, start, rules: [{ do: 'ban', act: 'noise', at: [at] }] })).walk(spot, ds, [4, 5]),
  [[['No noise in the church', 'church', 17, PRIOR, days(PRIOR, SUN)],
    'Law finds nobody to stop\n“No noise in the church” is two weeks old. Visits by the constable: 14. Fines: none.'],
    [['No noise on Net Lane', 'net_lane', 2, 14, [15, 30]],
    'Law finds nobody to stop\n“No noise on Net Lane” is three weeks old. Visits by the constable: two. Fines: none.']],
  { ...strangers, 'it is a law for the night, and he came by day': (t) => { t.law.rules[0].when = { hours: [22, 6] }; },
    'he fined a thief there': (t) => t.fine(NED, WED, { law: 'theft', spot: 17 }),
    ...standing, ...broken, ...another, ...unseen, 'it is a week old': (t) => t.fix('LAW', (f) => f.law === 'L1', { d: MON }),
    'went twice in a day': (t) => t.walk(17, [WED], [9]), 'stayed past midnight': (t) => t.walk(17, [WED], days(6, 11)).walk(17, [THU],
    days(0, 3)), 'only went once': (t) => t.cut('PATROL', (f) => f.d > PRIOR),
    'went somewhere else': (t) => t.fix('PATROL', () => true, { spot: 3 }) });

line('law-does-nothing-headline-02', (good, who, d) => tax(new Town(TAX(good, { start: MON })), LUSK, 'x', 4, 9).fix('TAX', () => true,
  { law: 'L0' }).sell(who, JORY, good, 1, d).sell(who, JORY, 'wood', 1, WED).sell(ODO, -2, 'wood', 1, 9),
  [[['cat', NESSA, 23],
    'New tax raises nothing\nIt is charged on sales of cats. Nessa Crake made the last one on Wednesday, before the tax began.'],
    [['bread', ODO, 27],
    'New tax raises nothing\nIt is charged on sales of bread. Odo Pell made the last one on Sunday, before the tax began.']],
  { ...noShip, 'only bakers pay it': (t) => { t.law.rules[0].who = ['baker']; },
    'another was sold as a cat after that': (t) => t.sell(PEG, JORY, 'rat', 1, 25, 5, { named: 'cat' }),
    ...standing, ...kindOf, 'it raised something': (t) => tax(t, JORY, 'cat', 2, WED), 'one was sold': (t) => t.sell(NESSA, JORY, 'cat', 1,
    SAT), 'one was sold as a cat': (t) => t.sell(NESSA, JORY, 'rat', 1, SAT, 5, { named: 'cat' }),
    'the last was weeks ago': (t) => t.fix('SALE', (f) => f.d === 23, { d: 19 }),
    'two people sold one that hour': (t) => t.sell(PEG, JORY, 'cat', 1, 23), 'nobody counts taxes': (t) => t.cut('TAX'),
      'nobody counts sales': (t) => t.cut('SALE', (f) => f.d === WED), 'the last was sold by a stranger': (t) => t.sell(205, JORY, 'cat',
      1, 26) });

const shop = (t, who, spot, ds, m, at) => t.firm(2, who, spot).hours(2, ds, m).sell(who, JORY, 'bread', 1, SUN, at - 1, { spot }).sell(50,
  51, 'ale', 1, 15, 11, { spot: 9 }).sell(50, 51, 'ale', 1, 15, 0, { spot: 9 });
line('law-does-nothing-caption-02', (hours, who, at) => shop(new Town(SHUT(hours, 'shopkeeper')), who, 10, days(14, SUN), from(2, at - 1),
  at),
  [[[[22, 6], ODO, 8], 'Shops must shut by ten. Odo Pell, baker, shuts at four.'],
    [[[0, 6], LAVINIA, 9], 'Shops must shut by midnight. Lavinia Rimmer, baker, shuts at six.']],
  { 'bought the shop on Tuesday': (t) => t.fix('FIRM', () => true, { purse: PEG, paper: PEG }).put('FIRM',
      { firm: 2, op: 'open', paper: ODO, purse: ODO, spot: 10, d: TUE, s: 3 }),
    ...standing, ...kindOf, 'shut later one day': (t) => t.fix('HOURS', (f) => f.d === 25, { mask: from(2, 9) }),
    'shuts an hour before the limit, no more': (t) => t.fix('HOURS', () => true, { mask: from(2, 10) }),
    'has been counted for a week only': (t) => t.cut('HOURS', (f) => f.d < MON),
    'has sold it': (t) => t.put('FIRM', { firm: 2, op: 'sell', paper: ODO, purse: PEG, spot: 10, d: WED, s: 3 }),
      'made no sale in the last hours': (t) => t.cut('SALE', (f) => f.seller === ODO),
      'the law is for bakers': (t) => { t.law.rules[0].who = ['baker']; },
      'only on Sundays': (t) => { t.law.rules[0].when = { hours: [22, 6], days: [6] }; } });

line('law-does-nothing-petition-01', (who, other) => new Town(NOISE({ start: MON })).asks(who, 'noise', 26,
  { other, answeredBy: 'L1' }).why(JORY, 'buy', 'rat', 9, { law: 'L0' }),
  [[[DORCAS, MAGDA], 'I asked for this law, and it has changed nothing since Monday. I ask for it again, with Magda Quist written in.'],
    [[ODO, LUSK], 'I asked for this law, and it has changed nothing since Monday. I ask for it again, with Rev. Tobit Lusk written in.']],
  { ...strangers, 'it only sets a limit, and the act goes on under it': (t) => { t.law.rules = [{ do: 'cap', act: 'sell', obj: 'ale',
      amt: { n: 2, unit: 'coin' } }]; },
    'asked for another to be struck out': short('repeal obj=rat'),
    ...standing, ...broken, ...unseen, ...older, 'somebody did something because of it': (t) => t.why(ODO, 'hide', 'ale', WED),
    'nobody asks why': (t) => t.cut('WHY'), 'asked for another law': (t) => t.fix('PETITION', () => true, { answeredBy: 'L2' }),
    'asked about nobody': (t) => t.fix('PETITION', () => true, { other: null }) }, (who) => [who]);

line('law-does-nothing-clerk-01', (rule, kind, f) => new Town({ ...NOISE({ start: MON }), rules: [{ do: 'ban', ...rule }] }).sell(ODO,
  JORY, 'bread', 1, 12).sell(ODO, -2, 'wood', 1, 9).put(kind, f),
  [[[{ act: 'sell', obj: 'pig' }, 'SALE', { seller: ODO, buyer: PEG, made: 'bread', named: 'bread', n: 1, price: 4, d: WED, slot: 3 }],
    'This was forbidden on Monday. Nobody has done it since. Nobody had done it before.'],
    [[{ act: 'release', obj: 'pig' }, 'RELEASE', { who: PEG, good: 'cat', n: 1, spot: 2, home: 4, d: 12, s: 3 }],
      'This was forbidden on Monday. Nobody has done it since. Nobody had done it before.']],
  { ...noShip, 'it was forbidden all along': (t) => { t.law.rules[0] = { do: 'ban', act: 'steal', obj: 'pig' };
      theft(t, NED, ODO, 'bread', 1, 12); },
    'friends share it at supper': (t) => { t.law.rules[0] = { do: 'ban', act: 'give', obj: 'bread' };
      t.put('GIFT', { from: ODO, to: PEG, good: 'wood', n: 1, d: 12, s: 5 }).put('SUPPER', { who: PEG, ate: true, good: 'bread',
        from: 'friend', giver: ODO, nights: 0, d: WED, s: 9 }); },
    ...standing, ...broken, ...older, ...kindOf, 'done long before': (t) => t.sell(PEG, JORY, 'pig', 1, 9),
    'done under another name': (t) => t.sell(PEG, JORY, 'rat', 1, THU, 5, { named: 'pig' }), 'nobody counts it': (t) => t.cut('SALE'),
    'an act with no record of its own': (t) => { t.law.rules[0].act = 'hoard'; },
    'only on the docks': (t) => { t.law.rules[0].at = ['docks']; } });

// ===== amended =================================================================================================================
const RULE = { do: 'ban', act: 'sell', obj: 'ale' }, unsettled = { ...gone, 'changed twice': (t) => t.amend('x', [RULE], { d: MON }),
  'changed last week': (t) => t.fix('LAW', (f) => f.op !== 'start' && f.law === 'L1', { d: PRIOR }) };
line('amended-gossip-02', (a, b, who, sum) => new Town(NOSELL('ale', { typed: a })).put('LEDGER',
  { who, law: 'L1', sum: 2, total: 2, d: 27, s: 11 }).amend(b, [RULE])
  .why(who, 'sell', 'ale', WED, { change: 'amend' }).fine(who, WED, { sum, good: 'ale' }).put('LEDGER', { who, law: 'L1', sum: -sum, total: 0, d: SUN,
    s: 11 }),
  [[['No selling ale', 'No selling gin', MAGDA, 62], 'They changed one word of that law on Monday. It’s cost Magda thirty-one shillings.'],
    [['No ale after ten', 'No ale after nine', LUSK, 16], 'They changed one word of that law on Monday. It’s cost Tobit eight shillings.']],
  { 'the fine came at dawn, for the Sunday before': (t) => t.fix('FINE', (f) => f.law === 'L1', { d: MON, s: 3 }),
    'fined over something else': (t) => t.fix('FINE', (f) => f.law === 'L1', { good: 'gin' }),
    ...unsettled, 'two words were changed': (t) => t.fix('LAW', (f) => f.op === 'amend', { newText: 'No buying gin' }),
    'a word was added': (t) => t.fix('LAW', (f) => f.op === 'amend', { newText: 'No selling gin here' }),
    'they would have done it anyway': (t) => t.cut('WHY'), 'the old wording moved them': (t) => t.fix('WHY', () => true, { change: null }),
    'fined for something else': (t) => t.fix('FINE', (f) => f.law === 'L1', { act: 'hide' }),
      'gained by it as well': (t) => t.fix('LEDGER', (f) => f.d === SUN, { sum: -20 }), 'the old wording cost them too': (t) =>
      t.fix('LEDGER', (f) => f.d === 27, { sum: -9 }), 'last week was not counted': (t) => t.cut('LEDGER', (f) => f.d === 27) });

const letGo = (who) => (t) => t.amend(`No selling ale, except ${who}s`, [{ ...RULE, unless: [{ who: [who] }] }], { op: 'exempt' });
const swear = (t, who, was, to, d, s) => t.put('TRADE', { who, from: was, to, law: 'L1', d, s });
line('amended-gossip-03', (let_, who, was, to, s) => swear(letGo(let_)(new Town(NOSELL('ale'))), who, was, to, MON, s),
  [[['baker', IVO, 'harbourmaster', 'baker', 2], 'They let bakers off that law on Monday. Ivo’s been a baker since four in the morning.'],
    [['tavernkeeper', NED, 'fisher', 'publican', 3], 'They let publicans off that law on Monday. Ned’s been a publican since daybreak.']],
  { 'only half of the law lets them off': (t) => { t.law.history[0].newRules.push({ do: 'ban', act: 'sell', obj: 'gin' }); },
    ...unsettled, 'was one already': (t) => t.fix('TRADE', () => true, { from: 'baker' }), 'a day later': (t) => t.fix('TRADE', () => true,
    { d: TUE }), 'has changed again': (t) => swear(t, IVO, 'baker', 'smith', WED, 4),
    'chose another trade': (t) => t.fix('TRADE', () => true, { to: 'smith' }),
    'two trades were let off': (t) => { t.law.history[0].newRules[0].unless.push({ who: ['smith'] }); },
      'bakers were let off before': (t) => { t.law.history[0].oldRules = t.law.history[0].newRules; },
      'only bakers on Net Lane': (t) => { t.law.history[0].newRules[0].unless[0].at = ['net_lane']; } });

const wordings = (n, me, ds) => { const t = new Town(NOISE({ start: 7 }));
for (let i = 1; i < n; i++) t.amend(`No noise, wording ${i + 1}`, NOISE().rules, { d: 7 + 7 * i }); for (const d of ds) t.breach(me, d);
return t; };
const NAMES = 'Nessa Odo Dorcas Ivo Magda Tobit Wilf Ruth Hector Lettice Jory Ottilie'.split(' '),
  ways = (n, me) => NAMES.filter((x, i) => i !== me).map((x) =>
  `They’ve written that law ${n} ways now. ${x}’s kept every one. I kept the second.`);
line('amended-gossip-06', wordings, [[[4, MAGDA, [8, 22, 30]], ways('four', MAGDA)], [[3, NED, [9, 23, 25]], ways('three', NED)]],
  { 'broken through somebody else’s name': (t) => { for (let i = 0; i < 12; i++) if (i !== MAGDA) t.fine(60, 17, { payer: i }); },
    'one wording is not in the book': (t) => { t.law.history.pop(); },
    ...gone, 'the speaker broke the second': (t) => t.breach(MAGDA, 15), 'the speaker was fined under the second': (t) => t.fine(MAGDA,
    16), 'fined on the Monday after': (t) => t.fine(MAGDA, 21), 'the speaker kept the third': (t) => t.cut('OFFENCE', (f) => f.d === 22),
    'nobody but the speaker kept it': (t) => { for (let i = 0; i < 12; i++) t.breach(i, 17); },
    'two wordings were the same': (t) => t.fix('LAW', (f) => f.d === 21 && f.law === 'L1', { newText: 'No noise, wording 2' }),
      'nobody counts fines': (t) => t.cut('FINE'),
      'one wording was about what people own': (t) => { t.law.history[0].newRules = [OWN('cap', 'cat', 3)]; } }, (n, me) => [me]);

const more = (good, a, b) => new Town(MUST(good, a)).amend(`Every house must have ${b} ${good}`, [OWN('require', good, b)],
  { amounts: [b] });
const figures = { 'the log has another figure': (t) => t.fix('LAW', (f) => f.op === 'amend', { amounts: [9] }),
  'the old figure is not in the log': (t) => t.fix('LAW', (f) => f.op === 'start', { amounts: [] }),
  'it asks for less than before': (t) => { const [h] = t.law.history; [h.oldRules, h.newRules] = [h.newRules, h.oldRules]; } };
line('amended-caption-01', (good, a, b, who) => more(good, a, b).hold(who, good, a, SUN).hold(PEG, good, b, SUN),
  [[['bucket', 2, 3, HECTOR], 'The law now says three buckets. Hector Plumb has two.'],
    [['cat', 1, 2, DORCAS], 'The law now says two cats. Dorcas Tull has one.']],
  { 'has a shop full of them': (t) => t.firm(3, HECTOR, 11).stock(3, 'bucket', 30, SUN),
    'has a shop, and nobody counts what is in it': (t) => t.firm(3, HECTOR, 11),
    ...unsettled, ...figures, 'has bought another': (t) => t.fix('HOLD', (f) => f.who === HECTOR, { n: 3 }),
    'nobody counts': (t) => t.cut('HOLD'), 'the thing changed too': (t) => { t.law.history[0].newRules[0].obj = 'cat'; } });

line('amended-petition-01', (good, a, b, who) => more(good, a, b).why(who, 'buy', good, 23).sell(40, who, good, a, 23),
  [[['bucket', 2, 3, HECTOR],
    'The law said two buckets, and I bought them. It now says three buckets. I ask to be told the next number today.'],
    [['hen', 3, 4, LUSK], 'The law said three hens, and I bought them. It now says four hens. I ask to be told the next number today.']],
  { ...unsettled, ...figures, 'bought one more': (t) => t.sell(40, HECTOR, 'bucket', 1, 24),
    'bought for another reason': (t) => t.cut('WHY'), 'bought before the law': (t) => t.fix('SALE', () => true, { d: 19 }) },
    (good, a, b, who) => [who]);

line('amended-petition-02', (let_, who, was, to, d) => letGo(let_)(swear(new Town(NOSELL('ale')), who, was, to, d, 4)),
  [[['baker', ODO, 'baker', 'fisher', 24], 'You have let bakers off your law. I was a baker until Thursday. I ask that it be counted.'],
    [['tavernkeeper', MAGDA, 'publican', 'farmer', 27],
    'You have let publicans off your law. I was a publican until Sunday. I ask that it be counted.']],
  { 'only half of the law lets them off': (t) => { t.law.history[0].newRules.push({ do: 'ban', act: 'sell', obj: 'gin' }); },
    'it was never the magistrate’s': crown,
    ...unsettled, 'has gone back': (t) => swear(t, ODO, 'fisher', 'baker', TUE, 4), 'left it on the Monday': (t) => t.fix('TRADE',
    () => true, { d: MON }), 'left it long ago': (t) => t.fix('TRADE', () => true, { d: 20 }),
    'was in another trade': (t) => t.fix('TRADE', () => true, { from: 'smith' }),
    'two trades were let off': (t) => { t.law.history[0].newRules[0].unless.push({ who: ['smith'] }); } }, (a, who) => [who]);

const cheaper = (a, b) => new Town({ ...CAP(a), start: PRIOR }).amend(CAP(b).typed, CAP(b).rules, { amounts: [2 * b] });
line('amended-notice-01', (t, n) => { t = t(); for (let i = 0; i < n; i++) t.fine(20 + i, 22 + i % 5); return t; },
  [[[() => more('bucket', 2, 3), 2],
    'COURTHOUSE. From Monday, for "two buckets" read "three buckets". The two people fined under the first may be fined again under the second.'],
    [[() => cheaper(4, 3), 14],
      'COURTHOUSE. From Monday, for "four shillings" read "three shillings". The 14 people fined under the first may be fined again under the second.']],
  { 'fined at dawn when an older wording had just gone': (t) => t.fix('LAW', (f) => f.law === 'L1' && f.op === 'start', { d: 14 })
      .fix('LAW', (f) => f.law === 'L1' && f.op === 'amend', { d: MON }).put('LAW', { law: 'L1', op: 'amend', do: ['require'], typed: 'x',
        newText: 'x', oldText: 'x', fine: 24, amounts: [2], d: PRIOR, s: 0 }).fine(60, PRIOR, { s: 3 }),
    ...unsettled, ...figures, 'one person was fined': (t) => t.fix('FINE', (f) => f.law === 'L1', { who: 20 }),
    'fined at dawn on the Monday': (t) => t.fine(30, MON, { s: 3 }),
    'the rule changed too': (t) => { t.law.history[0].newRules[0].do = 'cap'; } });

// ===== repealed ================================================================================================================
const ended = (law, d = MON) => new Town(law).repeal(d),
  still = { 'the law still stands': (t) => t.cut('LAW', (f) => f.law === 'L1' && f.op === 'repeal'),
  'it ran out instead': (t) => t.fix('LAW', (f) => f.law === 'L1' && f.op === 'repeal', { op: 'expire' }),
  'it was struck out last week': (t) => t.fix('LAW', (f) => f.law === 'L1' && f.op === 'repeal', { d: MON - 1 }),
    'it had been changed': (t) => t.put('LAW', { law: 'L1', op: 'amend', typed: 'x', newText: 'x', d: 24, s: 0 }).put('LAW',
    { law: 'L1', op: 'repeal', d: MON, s: 0 }) };
line('repealed-gossip-02', (who, good, ns) => { const t = ended(NOSELL(good)).sell(30, who, good, 1, 18).why(who, 'idle', good, 23,
  { instead: 'buy' }).hold(JORY, 'rat', 1, days(PRIOR, 27)); ns.forEach((n, i) => t.sell(30, who, good, n, MON + i)); return t; },
  [[[LUSK, 'ale', [4, 5, 5]], 'Tobit gave up ale for that law. They scrapped it on Monday. Tobit’s had fourteen since.'],
    [[HECTOR, 'cake', [3]], 'Hector gave up cake for that law. They scrapped it on Monday. Hector’s had three since.']],
  { 'had a cellar full': (t) => t.hold(LUSK, 'ale', 12, 23), 'nobody counts cellars': (t) => t.cut('HOLD'),
    'brewed it at home': (t) => t.fix('WHY', () => true, { act: 'make' }),
    'was given some at supper': (t) => t.put('SUPPER', { who: LUSK, ate: true, good: 'ale', from: 'friend', giver: ODO, nights: 0, d: 24, s: 9 }),
    ...still, 'bought some while it lasted': (t) => t.sell(30, LUSK, 'ale', 1, 25), 'never bought it before': (t) => t.cut('SALE',
    (f) => f.d === 18), 'has had only two since': (t) => t.cut('SALE', (f) => f.d >= MON && f.n !== 4).fix('SALE', (f) => f.d >= MON,
    { n: 2 }),
    'would not have bought it anyway': (t) => t.fix('WHY', () => true, { instead: 'idle' }) });

line('repealed-gossip-03', (hours, who, late, n, at) => shop(ended(SHUT(hours, 'tavernkeeper')), who, 9, days(MON, SUN), from(5, at - 1),
  at).hours(2, days(PRIOR, PRIOR + n - 1), late).hours(2, days(PRIOR + n, 27), from(5, 8)),
  [[[[22, 6], MAGDA, from(5, 11), 6, 10],
    'You had to shut by ten, and Magda was open past it six nights. That law’s gone. Magda shuts at eight.'],
    [[[0, 6], MAGDA, from(5, 11) | 1, 2, 11],
    'You had to shut by midnight, and Magda was open past it two nights. That law’s gone. Magda shuts at ten.']],
  { 'it was somebody else’s tavern then': (t) => t.fix('FIRM', () => true, { purse: PEG, paper: PEG }).put('FIRM',
      { firm: 2, op: 'open', paper: MAGDA, purse: MAGDA, spot: 9, d: MON, s: 3 }),
    ...still, 'open past it one night': (t) => t.fix('HOURS', (f) => f.d > PRIOR && f.d < MON, { mask: from(5, 8) }),
    'shut later one night since': (t) => t.fix('HOURS', (f) => f.d === THU, { mask: from(5, 10) }),
    'one night was not counted': (t) => t.cut('HOURS', (f) => f.d === THU),
    'has sold the tavern': (t) => t.put('FIRM', { firm: 2, op: 'sell', paper: MAGDA, purse: PEG, spot: 9, d: WED, s: 3 }),
      'the law was for shops': (t) => { t.law.rules[0].who = ['shopkeeper']; }, 'made no sale in the last hours': (t) => t.cut('SALE',
      (f) => f.seller === MAGDA) });

line('repealed-headline-03', (who, start, sums, n) => { const t = ended(NOISE({ start }));
  sums.forEach((sum, i) => t.put('LEDGER', { who, law: 'L1', sum, total: 0, d: start + 6 + 7 * i, s: 11 }));
  for (let i = 0; i < n; i++) t.asks(who, 'repeal', start + 1 + i); return t; },
  [[[ODO, 14, [30, 46], 4], 'Repeal costs Odo Pell 19 shillings a week\nThe baker had petitioned against the law four times.'],
    [[MAGDA, PRIOR, [62], 3],
    'Repeal costs Magda Quist 31 shillings a week\nThe tavern keeper had petitioned against the law three times.']],
  { ...still, 'only asked twice': (t) => t.cut('PETITION', (f) => f.d > 16),
    'two were against the law before it': (t) => { let n = 0; t.fix('PETITION', () => n++ < 2, { d: 14 }); },
    'they were about something else': short('repeal obj=rat'), 'the law cost them money': (t) => t.fix('LEDGER', () => true,
    { sum: -5 }), 'one week was not counted': (t) => t.cut('LEDGER', (f) => f.d === 20),
    'there was another law to be against': another['another law is in force'],
    'asked once more that morning': (t) => t.asks(ODO, 'repeal', MON) });

const bought = (good, who, ns, more = {}) => { const t = ended(MUST(good, ns.reduce((a, b) => a + b))).why(who, 'buy', good, 22);
ns.forEach((n, i) => t.sell(40, who, good, n, 22 + i, 5, more)); return t.hold(who, good, ns.reduce((a, b) => a + b), days(MON, SUN)); };
const unstocked = { ...still, 'the law asked for one': (t) => { t.law.rules[0].amt.n = 1; },
  'had none left one evening': (t) => t.cut('HOLD', (f) => f.d === THU).hold(JORY, 'rat', 1, THU),
  'sold them, and bought others': (t) => t.sell(HECTOR, 40, 'bucket', 11, TUE).sell(40, HECTOR, 'bucket', 11, WED), 'has sold one since': (t) => t.fix('HOLD', (f) => f.d === SAT, { n: 1 }),
  'nobody counted one evening': (t) => t.cut('HOLD', (f) => f.d === THU), 'had bought one before': (t) => t.sell(40, HECTOR, 'bucket', 1,
  12), 'bought only one': (t) => t.cut('SALE').sell(40, HECTOR, 'bucket', 1, 22), 'bought for another reason': (t) => t.cut('WHY') };
line('repealed-caption-01', bought, [[['bucket', HECTOR, [5, 6]], 'Bought for the law: eleven buckets. The law ended on Monday.'],
  [['cat', LUSK, [2]], 'Bought for the law: two cats. The law ended on Monday.']], unstocked, (good, who) => [who]);
line('repealed-petition-01', bought, [[['bucket', HECTOR, [5, 6], { price: 14 }],
  'I bought eleven buckets for your law, at seven shillings each, and you have ended it. I ask for another law with buckets in it.'],
  [['pig', DORCAS, [3], { price: 28 }],
  'I bought three pigs for your law, at fourteen shillings each, and you have ended it. I ask for another law with pigs in it.']],
  { 'it was never the magistrate’s': crown,
    ...unstocked, 'one cost more': (t) => t.fix('SALE', (f) => f.n === 6, { price: 15 }),
    'they were free': (t) => t.fix('SALE', () => true, { price: 0 }) }, (good, who) => [who]);

line('repealed-petition-02', (who, n, sum) => { const t = ended(NOISE()); for (let i = 0; i < n; i++) t.fine(who, PRIOR + i, { sum });
  return t; },
  [[[MAGDA, 6, 6], 'I paid six fines under the law you have ended, eighteen shillings in all. I ask to keep the notice.'],
    [[NED, 3, 24], 'I paid three fines under the law you have ended, thirty-six shillings in all. I ask to keep the notice.']],
  { 'paid somebody else’s as well': (t) => t.fine(JORY, 24, { payer: MAGDA }),
    ...still, 'one was not paid': (t) => t.fix('FINE', (f) => f.d === 22, { paid: 2 }), 'somebody else paid one': (t) => t.fix('FINE',
    (f) => f.d === 22, { payer: LUSK }), 'only two': (t) => t.cut('FINE', (f) => f.d > 22) }, (who) => [who]);

line('repealed-notice-01', (law) => ended(law()),
  [[[NOISE],
  'COURTHOUSE. "No noise after ten at night." From Monday this is no longer the law. Residents may stop keeping it, or carry on.'],
  [[() => MUST('bucket', 1, { typed: 'Every house must have a bucket' })],
  'COURTHOUSE. "Every house must have a bucket." From Monday this is no longer the law. Residents may stop keeping it, or carry on.']],
  { ...still, 'another law took its place': (t) => t.put('LAW', { law: 'L2', op: 'start', do: ['ban'], typed: 'x', newText: 'x', d: MON,
    s: 0 }), 'nobody could keep it or not': (t) => { t.law.rules = BOUNTY('rat', 2).rules; },
    'stealing stays forbidden': (t) => { t.law.rules = [{ do: 'ban', act: 'steal' }]; },
    'another law may say the same': another['another law is in force'] });

// ===== first day ===============================================================================================================
const day1 = (who, more = {}) => { const t = new Town(NOISE({ start: MON }));
who.forEach((x, i) => t.fine(x, MON, { s: 5 + i % 3, ...(more[x] ?? {}) })); return t; };
line('first-day-gossip-03', day1, [[[[MAGDA, RUTH]],
  'The constable fined two people the day that law came in. One was his mother. She paid twelve shillings.'],
  [[[RUTH, ...days(20, 32)], { [RUTH]: { sum: 6, paid: 6 } }],
  'The constable fined fourteen people the day that law came in. One was his mother. She paid three shillings.']],
  { ...standing, ...older, 'his mother was not fined': (t) => t.fix('FINE', (f) => f.who === RUTH, { who: PEG }),
    'she could not pay': (t) => t.fix('FINE', (f) => f.who === RUTH, { paid: 3 }),
    'he paid it for her': (t) => t.fix('FINE', (f) => f.who === RUTH, { payer: WILF }),
    'she was the only one': (t) => t.cut('FINE', (f) => f.who === MAGDA),
    'he fined somebody else for theft that day': (t) => t.fine(NED, MON, { law: 'theft' }), 'somebody else fined her': (t) => t.fix('FINE',
      (f) => f.who === RUTH, { by: JORY }) }, () => [WILF, RUTH]);

line('first-day-headline-01', (s, who, sum) => day1([WILF, ...who], { [WILF]: { s, sum, paid: sum } }),
  [[[0, days(20, 33), 6],
    'Constable is first fined under new law\nMr Garrow caught himself at midnight on Monday, and paid three shillings. He has fined 14 others since.'],
    [[5, [RUTH, MAGDA], 24],
    'Constable is first fined under new law\nMr Garrow caught himself at ten on Monday, and paid twelve shillings. He has fined two others since.']],
  { 'he fined more people on Tuesday': (t) => t.fine(NED, TUE),
    ...standing, ...older, 'somebody was fined before him': (t) => { t.rows.splice(4, 0,
    ['FINE', { who: 9, payer: 9, law: 'L1', act: 'noise', sum: 2, paid: 2, by: WILF, d: MON, s: 0 }]); },
    'he did not pay': (t) => t.fix('FINE', (f) => f.who === WILF, { paid: 0 }),
    'one other': (t) => t.cut('FINE', (f) => f.who > 20 && f.who < 50),
    'somebody else caught him': (t) => t.fix('FINE', (f) => f.who === WILF, { by: JORY }), 'he fined another for theft': (t) => t.fine(NED,
      MON, { law: 'theft' }) }, () => [WILF]);

line('first-day-headline-02', (law, slot, n) => { const t = new Town(law({ start: MON })).supper([MON]);
  for (let who = 0; who < n; who++) t.put('SLEEP', { who, slot, spot: 2, d: MON }); return t; },
  [[[NOSTEAL, 0, 188],
    'New law obeyed throughout the town\n“No stealing.” At midnight, 203 residents were keeping it, 188 of them asleep.'],
    [[NOISE, 11, 104],
    'New law obeyed throughout the town\n“No noise after ten at night.” At ten, 203 residents were keeping it, 104 of them asleep.']],
  { 'half of the law cannot run': unseen['half of the law cannot run'],
    ...standing, ...older, ...unseen, 'somebody broke it at that hour': (t) => t.breach(NED, MON, { s: 0 }),
    'fined at that hour': (t) => t.fine(210, MON, { s: 0 }), 'half were awake': (t) => t.cut('SLEEP', (f) => f.who > 100),
    'not everybody was counted': (t) => t.cut('SUPPER', (f) => f.who === 9), 'nobody counts breaches': (t) => t.cut('OFFENCE') });

line('first-day-headline-03', (street, folk, s, end) => { const t = new Town(NOISE({ start: MON })).home(street, 4,
  folk.slice(0, 3)).home(street, 5, folk.slice(3)).home(6, 9, [LUSK]).walk(street, [MON], [s, s + 1]);
  folk.forEach((x, i) => t.fine(x, MON, { s: i ? end - 1 : s })); return t; },
  [[[2, days(20, 24), 4, 5],
    'Five fined on law’s first day\nThe constable began on Net Lane at eight. By ten he had fined everybody who lives there.'],
    [[3, days(40, 61), 3, 6],
    'Twenty-two fined on law’s first day\nThe constable began on Hook Street at six. By noon he had fined everybody who lives there.']],
  { 'he had begun somewhere else': (t) => t.walk(5, [MON], [2]),
    ...standing, ...older, 'one was not fined': (t) => t.cut('FINE', (f) => f.who === 22), 'so was somebody from elsewhere': (t) =>
    t.fine(LUSK, MON), 'four live there': (t) => t.fix('HOUSE', (f) => f.home === 5, { folk: [23] }).cut('FINE', (f) => f.who === 24),
    'fined one before he went there': (t) => t.fix('FINE', (f) => f.who === 20, { s: 2 }),
    'he was never seen there': (t) => t.cut('PATROL'), 'one home is unknown': (t) => t.put('STREET',
      { home: 11, street: 2, number: 9, next: -1, d: 0, s: 0 }), 'somebody else fined one': (t) => t.fix('FINE', (f) => f.who === 22,
      { by: JORY }) }, () => [WILF]);

line('first-day-notice-01', (law) => new Town(law()),
  [[[() => NOISE({ start: MON })],
  'COURTHOUSE. "No noise after ten at night." This starts at midnight today. Breaking it before midnight is free. After midnight it is twelve shillings.'],
  [[() => NOSELL('cake', { start: MON, fine: 6 })],
    'COURTHOUSE. "Nobody may sell cake." This starts at midnight today. Breaking it before midnight is free. After midnight it is three shillings.']],
  { 'it was never free': (t) => { t.law.rules = [{ do: 'ban', act: 'steal' }]; },
    'the first time is a warning': (t) => { t.law.rules[0].pen = [{ kind: 'warn' }, { kind: 'fine', n: 12, unit: 'coin' }]; },
    'there was another ban, with the lock-up for it': (t) => t.put('LAW', { law: 'L2', op: 'start', do: ['ban'], fine: null, typed: 'x',
      newText: 'x', d: 14, s: 0 }),
    ...altered, ...older, 'there is no fine': (t) => t.fix('LAW', (f) => f.law === 'L1', { fine: 0 }),
    'it began at eight': (t) => t.fix('LAW', (f) => f.law === 'L1', { s: 4 }), 'there was another law, with a fine': (t) => t.put('LAW',
    { law: 'L2', op: 'start', do: ['ban'], fine: 4, typed: 'x', newText: 'x', d: 14, s: 0 }),
    'nobody could break it': (t) => { t.law.rules = BOUNTY('rat', 2).rules; } });

// ===== ordinary life ===========================================================================================================
const lawful = { 'a law is in force': another['another law is in force'], 'a law came on Monday': another['another came this week'],
  'the old bounty still stands': another['the old bounty still stands'] };
line('ordinary-life-gossip-03', (ended_, spot, s, d) => new Town(null, { ended: ended_ }).walk(spot, [d - 1, d], [s]),
  [[[PRIOR, 2, 0, SUN], 'The constable walked Net Lane at midnight again last night. There’s not been a law for two weeks.'],
    [[14, 14, 11, SAT], 'The constable walked the docks at ten again last night. There’s not been a law for three weeks.']],
  { ...lawful, 'not the night before': (t) => t.cut('PATROL', (f) => f.d === SAT),
    'not last night': (t) => t.cut('PATROL', (f) => f.d === SUN), 'an hour later the night before': (t) => t.fix('PATROL',
    (f) => f.d === SAT, { s: 1 }), 'the last law ended this week': (t) => t.fix('LAW', (f) => f.op === 'repeal', { d: MON }) },
    () => [WILF]);

const line9 = (t, n, d) => t.put('QUEUE', { firm: 2, spot: 10,
  order: days(30, 29 + n).map((who, i) => ({ who, since: 3 + i / 100, got: 1 })), turnedAway: [], d, s: 4 }).each(days(30, 29 + n), 'SALE',
  (who) => ({ seller: ODO, buyer: who, made: 'bread', named: 'bread', n: 1, price: 4, spot: 10, d, slot: 4 }));
line('ordinary-life-gossip-08', (law, n, d) => line9(new Town(law), n, d),
  [[[null, 9, TUE], 'There’s no law about queuing. There were nine of us at Odo’s on Tuesday, and we queued.'],
  [[NOISE(), 31, FRI], 'There’s no law about queuing. There were thirty-one of us at Odo’s on Friday, and we queued.']],
  { 'nobody knows who came first': (t) => { for (const o of t.rows.find(([k]) => k === 'QUEUE')[1].order) delete o.since; },
    ...lawful, 'one was turned away': (t) => t.fix('QUEUE', () => true, { turnedAway: [70] }),
    'one pushed in': (t) => { t.rows.find(([k]) => k === 'QUEUE')[1].order[3].since = 9; },
    'one got nothing': (t) => { t.rows.find(([k]) => k === 'QUEUE')[1].order[3].got = 0; },
    'eight people': (t) => { t.rows.find(([k]) => k === 'QUEUE')[1].order.pop(); },
    'there was another queue there that day': (t) => t.put('QUEUE', { firm: 2, spot: 10, order: [], turnedAway: [], d: TUE, s: 7 }),
      'one of the sales is missing': (t) => t.cut('SALE', (f) => f.buyer === 33) }, (law, n) => [29 + n]);
test('ordinary-life-gossip-08 is not said under a law about queues', () => { const t = line9(new Town(NOISE()), 9, TUE);
  assert.equal(says('ordinary-life-gossip-08', t).length, 1); t.law.rules = [{ do: 'require', act: 'queue' }];
  assert.deepEqual(says('ordinary-life-gossip-08', t), []); });

line('ordinary-life-headline-02', (n, fined = 0) => { const t = new Town(null, { ended: MON });
  for (let i = 0; i < fined; i++) t.fine(70 + i, PRIOR + i % 7, { law: 'L0' });
  for (let i = 0; i < n; i++) t.breach(20 + i, PRIOR + i % 7, { law: 'L0' }); return t; },
  [[[31], 'Offences fall from 31 to none\nThe last law was repealed on Monday.'],
    [[5, 20], 'Offences fall from 25 to none\nThe last law was repealed on Monday.']],
  { 'some of those fined at dawn were counted before': (t) => t.fine(20, 25, { law: 'L0', s: 3 }),
    ...lawful, 'a thief was seen': (t) => t.breach(NED, WED, { law: 'theft' }),
    'a thief was fined': (t) => t.fine(NED, WED, { law: 'theft' }), 'only four last week': (t) => t.cut('OFFENCE', (f) => f.who > 23
    && f.who < 60), 'the law ran out': (t) => t.fix('LAW', (f) => f.op === 'repeal', { op: 'expire' }),
    'it was struck out the week before': (t) => t.fix('LAW', (f) => f.op === 'repeal', { d: PRIOR }) });

line('ordinary-life-headline-03', (who, other) => new Town(null).asks(who, 'noise', WED, { other }),
  [[[DORCAS, MAGDA], 'Dorcas Tull asks for a law\nThe town has none at present. The landlord would like one about Magda Quist.'],
  [[HECTOR, LETTICE],
  'Hector Plumb asks for a law\nThe town has none at present. The retired surveyor would like one about Lettice Dray.']],
  { 'asked for one to go, in so many words': short('repeal obj=rat'), 'nobody knows what was asked': short(null),
    ...lawful, 'asked last week': (t) => t.fix('PETITION', () => true, { d: 26 }), 'asked for one to go': (t) => t.fix('PETITION',
    () => true, { asks: 'repeal' }), 'asked about nobody': (t) => t.fix('PETITION', () => true, { other: null }),
    'asked about themself': (t) => t.fix('PETITION', () => true, { other: DORCAS }) });

line('ordinary-life-headline-05', (p, workers, who, n) => { let t = new Town(null).supper(days(MON, SUN));
  for (const d of days(MON, SUN)) t = price(price(price(t, ODO, p, d), 14, p, d), 15, p + 1, d);
  t.firm(2, 20, 10).each(days(20, 19 + workers), 'JOB', (x) => ({ who: x, daysWorked: 6, d: SUN, s: 11 }));
  for (let i = 0; i < n; i++) t.asks(who, 'ban', MON + i, { problem: `p${i}` }); return t; },
  [[[6, 96, HECTOR, 6],
    'Week passes without a law\nA loaf was three shillings. Ninety-six people went to work. Hector Plumb, retired surveyor, asked for six laws.'],
    [[8, 61, ODO, 2],
    'Week passes without a law\nA loaf was four shillings. Sixty-one people went to work. Odo Pell, baker, asked for two laws.']],
  { 'one was to have a law changed': (t) => t.fix('PETITION', (f) => f.d === TUE, { asks: 'amend obj=rat set.amt=1c' }),
    'most were not counted one night': (t) => t.cut('SUPPER', (f) => f.d === WED && f.who > 3),
    ...lawful, 'somebody went without supper': (t) => t.put('SUPPER', { who: 5, ate: false, d: WED, s: 9 }),
    'one night was not counted': (t) => t.cut('SUPPER', (f) => f.d === WED),
    'no price was usual': (t) => t.fix('PRICE', (f) => f.seller === 14, { price: 9 }), 'nobody worked': (t) => t.cut('JOB'),
    'only the hands were counted, not the owners': (t) => t.fix('FIRM', () => true, { purse: ODO, paper: ODO }),
    'asked for the same thing twice': (t) => t.fix('PETITION', () => true, { problem: 'p' }), 'one was to have a law struck out': (t) =>
      t.fix('PETITION', (f) => f.d === TUE, { asks: 'repeal' }) });

line('ordinary-life-caption-01', (who, start, open) => { const t = new Town(null).firm(2, ODO, 10).put('JOB',
  { firm: 2, who, op: 'hire', why: '', d: 2, s: 3 });
  for (const d of days(PRIOR, SUN)) if (open(d)) t.put('JOB', { firm: 2, staff: 3, wage: 6, startSlot: start, d, s: 3 });
  for (const d of [27, SUN]) t.put('JOB', { who, daysWorked: days(d - 6, d).filter(open).length, d, s: 11 }); return t; },
  [[[ODO, 2, () => true], 'No law requires this. Odo Pell, baker, starts work at four.'],
    [[LAVINIA, 4, (d) => d % 7 !== 2], 'No law requires this. Lavinia Rimmer, baker, starts work at eight.']],
  { ...lawful, 'missed a day': (t) => t.fix('JOB', (f) => f.daysWorked && f.d === 27, { daysWorked: 6 }),
    'began later one day last week': (t) => t.fix('JOB', (f) => f.startSlot && f.d === 23, { startSlot: 3 }),
    'has left': (t) => t.put('JOB', { firm: 2, who: ODO, op: 'quit', why: '', d: SAT, s: 3 }),
    'came last week': (t) => t.fix('JOB', (f) => f.op, { d: 22 }) });

line('ordinary-life-notice-01', (who, own, others, d) => { const t = new Town(null);
  for (let i = 0; i < own; i++) t.asks(who, 'ban', d + i % 2); for (let i = 0; i < others; i++) t.asks(30 + i, 'ban', d + 1); return t; },
  [[[HECTOR, 11, 3, MON], 'COURTHOUSE. There are no laws at present. Petitions for one, since Monday: 14. From Hector Plumb: eleven.'],
    [[PEG, 2, 1, FRI], 'COURTHOUSE. There are no laws at present. Petitions for one, since Friday: three. From Peg Rudd: two.']],
  { 'one was against a law, in so many words': (t) => t.asks(50, 'repeal obj=rat', SAT),
    ...lawful, 'only half are theirs': (t) => { for (let i = 0; i < 8; i++) t.asks(50 + i, 'ban', SAT); },
    'one was against a law': (t) => t.asks(50, 'repeal', SAT), 'two petitions in all': (t) => { let n = 0;
    t.cut('PETITION', () => n++ > 1); } });

test('a petition against the law may be written in shorthand, as on a ticket', () => {
  const asked = (asks) => says('law-obeyed-headline-03', new Town(NOISE({ start: 14 })).asks(MAGDA, 'noise', 13, { answeredBy: 'L1' })
    .asks(MAGDA, asks, TUE)).length;
  assert.deepEqual(['repeal act=noise', 'repeal id=L1', 'repeal last', 'repeal id=L0', 'repeal act=sell', 'amend act=noise'].map(asked),
    [1, 1, 1, 0, 0, 0]); });
test('translate really does leave a law half running, with nothing in the log to say so', () => {
  const rules = [NOISE().rules[0], { do: 'ban', act: 'sell', obj: 'ale', to: ['sailor'] }], x = translateAll(rules, { id: 'L1' });
  assert.equal(x.rules.length, 2); assert.ok(x.laws.length > 0 && x.laws.every((l) => !l.on.verb.includes('sell')));
  const t = new Town(NOISE()).supper([SUN]); for (const d of [21, 22, 23]) t.fine(MAGDA, d);
  assert.equal(says('law-obeyed-headline-01', t).length, 1); t.law.rules = x.rules; t.law.laws = x.laws;
  assert.deepEqual(says('law-obeyed-headline-01', t), []); });

// ===== the whole file ==========================================================================================================
test('every line of quiet.json is bound and tested, or dropped with a reason', () => {
  const FAMILIES = /^(law-obeyed|law-does-nothing|amended|repealed|first-day|ordinary-life)-/,
    all = Object.keys(LINES).filter((id) => FAMILIES.test(id)).sort();
  assert.deepEqual([...Object.keys(binders), ...Object.keys(DROPPED)].sort(), all);
  assert.deepEqual([...tested].sort(), Object.keys(binders).sort());
  for (const why of Object.values(DROPPED)) assert.ok(why.length > 20);
});
test('an empty town, and a week that is not there, say nothing', () => {
  const empty = createLog([]);
  for (const law of [null, new Town(NOISE()).law]) for (const week of [null, [MON, SUN]]) { const c = binder(empty, { law, days: week });
    for (const id in binders) assert.deepEqual(binders[id](c), [], id); }
});
