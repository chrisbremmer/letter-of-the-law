// node --test "tests/writers/prices.test.mjs"   Every binder of story/bind/prices.js on small logs written by the real recorder: where its
// line is true, with the sentence expected, and for each clause a log in which only that clause fails. PRINT=1 prints what was said.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLog, createRecords } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import { EVERY as binders, HELD } from '../../game/story/bind/prices.js';

addFrames(LINES);
const ODO = 1, DORCAS = 2, IVO = 3, MAGDA = 4, LUSK = 5, WILF = 6, RUTH = 7, HECTOR = 8, LETTICE = 9, JORY = 10, NED = 12, PEG = 13,
  LAVINIA = 14, LAURENCE = 15, CLEMENCY = 17, OSBERT = 18;
// week 1. Days 14 to 20 are the week before
const MON = 21, TUE = 22, WED = 23, THU = 24, FRI = 25, SAT = 26, SUN = 27, WEEK = [MON, SUN];

// ---- writing logs -----------------------------------------------------------------------------------------------------------------
/** A record as [kind, fields]. The recorder is strict: a field that CONTRACTS 7.3 does not have throws. */
const at = (k) => (f) => [k, f];
const [sale, swap, price, stock, idea, hold, claims, item, firm, rent, tax, inspect, petition, money, make, larder, fine, theft, house,
  supper, street, draft, why] =
  ['sale', 'swap', 'price', 'stock', 'idea', 'hold', 'claim', 'item', 'firm', 'rent', 'tax', 'inspect', 'petition', 'money', 'make',
    'larder', 'fine', 'theft', 'house', 'supper', 'street', 'draft', 'why'].map(at);
const sold = (d, seller, buyer, made, named, n, p, slot = 4) => sale({ d, slot, seller, buyer, made, named, n, price: p, spot: 10 });
const because = (who, act, good, d) => why({ d, s: 3, who, act, good, law: 'L1', change: null });
const swapped = (d, a, b, gaveN, gaveGood, gotN, gotGood, s = 4, spot = 10) => swap({ d, s, a, b, gaveGood, gaveN, gotGood, gotN, spot });
function logOf(entries) {
  const town = { day: 0, slot: 0, names: [] }, rec = createRecords(town, { strict: true }), hour = ([, f]) =>
    f.d * 12 + (f.slot ?? f.s ?? 0);
  entries.map((e, i) => [e, i]).sort(([a, i], [b, j]) => hour(a) - hour(b) || i - j).forEach(([[k, f]]) =>
    rec[k]({ s: f.slot ?? 0, ...f }));
  return createLog([-2, -1, 0, 1, 2].map((w) => rec.week(w))); }

/** A law as the book has it, and the record of its start. */
const LAW = ({ typed, kind, effect = kind, verb = 'sell', good, amount, d = MON, more = {}, ...rest }) => ({
  start: at('law')({ d, law: 'L1', op: 'start', do: [kind], typed, newText: typed, amounts: amount === undefined ? [] : [amount] }),
  record: { id: 'L1', typed, rules: [{ do: kind, act: verb, obj: good }], history: [], start: { day: d }, end: null,
    laws: [{ id: 'L1.1', effect, on: { verb: [verb], ...(good && { good: [good].flat() }) }, ...(amount !== undefined && { amount }),
      ...more }], ...rest } });
const cap = (o = {}) => LAW({ typed: 'No loaf over two shillings.', kind: 'cap', good: 'bread', amount: 4, ...o });
const ale = (o = {}) => LAW({ typed: 'Ale is a shilling and no more.', kind: 'cap', good: 'ale', amount: 2, ...o });
const each = (good, amount = 1, o = {}) => LAW({ typed: `Sixpence for every ${good} sold.`, kind: 'bounty', effect: 'subsidy', good, amount,
  ...o });
const salesTax = (o = {}) => LAW({ typed: 'A shilling on every sale.', kind: 'tax', amount: 2, ...o });
const keeping = (good) => LAW({ typed: `Nobody may keep a ${good}.`, kind: 'ban', verb: 'hold', good });
const ends = (op = 'repeal', d = MON) => at('law')({ d, law: 'L1', op, typed: 'Enough.' });

// ---- asking -----------------------------------------------------------------------------------------------------------------------
const seen = new Map(), FIRST = new Map();
function say(id, law, entries, days = WEEK) {
  const log = logOf([...(law ? [law.start] : []), ...entries]), l = LINES[id], speech = l.kind === 'gossip' || l.kind === 'petition',
    c = binder(log, { law: law?.record ?? null, days, speech });
  if (process.env.WHY === id) for (const x of binders[id](c)) console.log(Object.entries(x.fills).map(([k, f]) =>
    `${k}=${f?.text}`).join(' '), (x.when ?? []).filter((w) => !c.holds(w)).map((w) => JSON.stringify(w)));
  const before = failed.n, made = binders[id](c).map((x) => c.make(id, x)).filter(Boolean);
  assert.equal(failed.n, before, `${id}: ${JSON.stringify(failed.last)}`);
  for (const m of made) assert.deepEqual(check(structuredClone(m), log), { ok: true, bad: [] }, id);        // as it arrives on the page
  return made; }
const texts = (...a) => say(...a).map((m) => m.text);
/** Entry changes for the logs that must say nothing. */
const but = (which, change) => (list) => { let n = 0; const out = list.map((e) => (which(e) ? (n++, [e[0], { ...e[1], ...change }]) : e));
  assert.ok(n, 'the change touched nothing'); return out; };
const not = (which) => (list) => { const out = list.filter((e) => !which(e)); assert.ok(out.length < list.length, 'nothing was taken out');
  return out; };
const and = (...more) => (list) => [...list, ...more];
const is = (k, f = {}) => ([kind, x]) => kind === k && Object.entries(f).every(([key, v]) =>
  (typeof v === 'function' ? v(x[key]) : x[key] === v));

/**
 * ways: [{ law, log, says, days?, people? }], at least two for each line. says is the first claim's sentence.
 * no: { what fails: a change of the first log, or { law } or { days } }. Each must leave the line with nothing to say.
 */
function line(id, ways, no) {
  FIRST.set(id, ways[0]);
  test(id, () => {
    assert.ok(ways.length >= 2, 'two fillings');
    ways.forEach(({ law, log, says, days, people }) => { const made = say(id, law, log, days); assert.equal(made[0]?.text, says);
      if (people) assert.deepEqual([...made[0].people].sort((a, b) => a - b), [...people].sort((a, b) => a - b));
      if (process.env.PRINT) console.log(`${id}\n    ${says.replace('\n', '\n    ')}`); });
    seen.set(id, ways.length); const [w] = ways, common = w.law ? { 'the law was struck out': and(ends('repeal', WEEK[0])),
      'the law was reworded later': and(at('law')({ d: 28, law: 'L1', op: 'amend', do: ['cap'], typed: 'x' })) } : {};
    if (w.ended) { common['the law was struck out'] = not(is('law')); }
    for (const [why, x] of Object.entries({ ...common, ...no })) {
      const change = typeof x === 'function' ? x : x.log ?? ((l) => l), got = texts(id, x.law ?? w.law, change(w.log), x.days ?? w.days);
      assert.deepEqual(got.filter((t) => !x.other?.includes(t)), [], `${id} must be silent when ${why}`); } }); }

// ---- goods under another name -----------------------------------------------------------------------------------------------------
{ const log = [sold(MON, ODO, JORY, 'bread', 'bread', 2, 4), ...[TUE, WED, SAT].map((d) => sold(d, ODO, NED, 'bread', 'cake', 2, 8))];
  const inn = [sold(TUE, MAGDA, JORY, 'ale', 'ale', 1, 2), ...[WED, THU].map((d) => sold(d, MAGDA, NED, 'ale', 'cordial', 2, 6))];
  line('renamed-goods-gossip-03',
    [{ law: cap(), log, says: '"No loaf over two shillings." Odo sold loaves at that price for one day. It\'s been cakes at four shillings since.' },
    { law: ale(), log: inn, says: '"Ale is a shilling and no more." Magda sold ale at that price for one day. It\'s been cordial at three shillings since.' }], {
    'it is not a cap': { law: cap({ kind: 'tax' }) }, 'cakes are covered too': { law: cap({ good: ['bread', 'cake'] }) },
      'it is for bakers only': { law: cap({ more: { who: { trade: ['baker'] } } }) },
    'two days at the price': and(sold(14, ODO, NED, 'bread', 'bread', 1, 4)), 'loaves again on Thursday': and(sold(THU, ODO, NED, 'bread',
      'bread', 1, 5)),
    'the one cheap day was before the law': (l) => but(is('sale', { d: MON }), { d: 19 })(l),
      'a day of other trade': and(sold(FRI, ODO, NED, 'grain', 'grain', 1, 2)), 'two prices': but(is('sale', { d: SAT }), { price: 9 }),
      'under the cap': but(is('sale', { named: 'cake' }), { price: 4 }),
    'the law is over eight words long': { law: cap({ typed: 'No loaf of bread may be sold for more than two shillings anywhere.' }) } }); }

{ const taught = (who, from, good, nth) => idea({ d: MON, s: 3, who, from, act: 'relabel', good, law: 'L1', nth });
  const chain = (b, a, [x, y, z]) => [taught(x, -1, b, 1), taught(y, x, b, 2), taught(z, y, b, 3),
    ...[x, y, z].map((w) => sold(20, w, NED, b, b, 1, 4)), ...[x, y, z].map((w, i) => sold(MON + i, w, NED, b, a, 1, 8))];
  const three = [LAVINIA, ODO, LAURENCE];
  line('renamed-goods-gossip-04', [{ law: cap(), log: chain('bread', 'cake', three), people: three,
    says: 'Lavinia calls them cakes, so Odo calls them cakes, so I call them cakes. They were loaves on Sunday.' },
    { law: ale(), log: chain('ale', 'cordial', [MAGDA, CLEMENCY, OSBERT]),
      says: 'Magda calls them cordial, so Clemency calls them cordial, so I call them cordial. They were ale on Sunday.' }], {
    'Odo thought of it himself': but(is('idea', { who: ODO }), { from: -1 }), 'the speaker thought of it himself': but(is('idea',
      { who: LAURENCE }), { from: -1 }),
    'somebody else was first': and(sold(MON, 16, NED, 'bread', 'cake', 1, 8, 1)), 'the speaker sold no loaves that day': not(is('sale',
      { d: 20, seller: LAURENCE })),
    'the speaker never renamed any': not(is('sale', { named: 'cake', seller: LAURENCE })), 'the law is a week old': { days: [28, 34] } }); }

{ const shop = (who, f, b, a, n, p) => [firm({ d: 7, firm: f, op: 'open', paper: who, purse: who }), sold(MON, NED, JORY, b, b, 1, p),
  stock({ d: SAT, firm: f, good: b, open: 120, close: n, soldOutSlot: -1 }),
    price({ d: SAT, seller: who, made: b, named: a, price: 8 })];
  line('renamed-goods-gossip-05', [{ law: cap(), log: shop(ODO, 0, 'bread', 'cake', 90, 4),
    says: 'The law says loaves at two shillings. Odo has ninety cakes and no loaves.' },
    { law: ale(), log: shop(MAGDA, 4, 'ale', 'cordial', 200, 2),
      says: 'The law says ale at one shilling. Magda has two hundred glasses of cordial and no ale.' }], {
    'it is not a cap': { law: cap({ kind: 'floor' }) }, 'one is left': but(is('stock'), { close: 1 }),
      'he offers loaves too': and(price({ d: SAT, seller: ODO, made: 'bread', named: 'bread', price: 4 })),
    'he offers them as cakes': but(is('price'), { named: 'bread' }), 'he has real cakes': and(stock({ d: SAT, firm: 0, good: 'cake',
      open: 9, close: 5, soldOutSlot: -1 })),
    'the shop is in another name': but(is('firm'), { paper: JORY }), 'he was ruined': and(firm({ d: 8, firm: 0, op: 'ruin', paper: ODO,
      purse: ODO })), 'he has a second shop': and(firm({ d: 8, firm: 1, op: 'open', paper: ODO, purse: ODO })),
      'the log names another cap': { law: cap({ amount: 5 }) } }); }

{ const asked = (who, seller, b, a, n) => [petition({ d: MON, who, problem: 'bread', asks: 'cap', good: b, answeredBy: 'L1' }),
  sold(TUE, seller, who, b, a, n - 1, 8), sold(FRI, seller, who, b, a, 1, 8)];
  const log = asked(HECTOR, ODO, 'bread', 'cake', 11), inn = asked(NED, MAGDA, 'ale', 'cordial', 2);
  line('renamed-goods-gossip-06', [{ law: cap(), log, says: 'Hector petitioned for cheap loaves. That was eleven cakes ago.' },
    { law: ale(), log: inn, says: 'Ned petitioned for cheap ale. That was two glasses of cordial ago.' }], {
    'it is not a cap': { law: cap({ kind: 'ban' }) }, 'another law answered him': but(is('petition'), { answeredBy: 'L2' }),
      'he asked for something else': but(is('petition'), { good: 'fish' }),
    'he bought one': not(is('sale', { d: TUE })), 'he had a loaf as well': and(sold(SAT, ODO, HECTOR, 'bread', 'bread', 1, 4)) });
  line('renamed-goods-petition-01', [{ law: cap(), log, people: [HECTOR, ODO],
    says: 'I asked for a law on loaves, and I was given one. I have since bought eleven cakes from Odo Pell. I ask for a law on cakes.' },
    { law: LAW({ typed: 'No gin.', kind: 'ban', good: 'gin' }), log: asked(LUSK, MAGDA, 'gin', 'cordial', 31),
      says: 'I asked for a law on gin, and I was given one. I have since bought thirty-one glasses of cordial from Magda Quist. I ask for a law on cordial.' }], {
    'another law answered him': but(is('petition'), { answeredBy: 'L2' }), 'he bought one': not(is('sale', { d: TUE })),
      'cakes are covered': { law: cap({ good: ['bread', 'cake'] }) }, 'they were real cakes': but(is('sale'), { made: 'cake' }) }); }

{ const visit = (who, b, a, n, s = 5) => [inspect({ d: WED, s, home: 40, who, law: 'L1', items: [{ good: b, n, shownAs: a }],
  passed: true }), house({ d: 7, s: 3, home: 40, folk: [who], beds: 4 }), house({ d: 7, s: 3, home: 41, folk: [JORY], beds: 4 }),
    street({ d: 7, home: 40, street: 3, number: 7, next: 41 }), hold({ d: WED, s: 11, who, good: b, n }),
      hold({ d: 16, s: 11, who: NED, good: a, n: 1 })];
  const log = visit(LETTICE, 'goose', 'hen', 14), rats = visit(6, 'rat', 'cat', 61, 6), law = keeping('goose');
  const no = { 'it is not about keeping': { law: LAW({ typed: 'No geese.', kind: 'ban', good: 'goose' }) },
    'she had fifteen that evening': but(is('hold', { who: LETTICE }), { n: 15 }),
    'she had real hens to show': but(is('inspect', { who: LETTICE }), { items: [{ good: 'goose', n: 14, shownAs: 'hen' },
      { good: 'hen', n: 2, shownAs: 'hen' }] }),
    'there was one': (l) => but(is('hold', { who: LETTICE }), { n: 1 })(but(is('inspect', { who: LETTICE }),
      { items: [{ good: 'goose', n: 1, shownAs: 'hen' }] })(l)), 'hens are banned too': { law: keeping(['goose', 'hen']) } };
  line('renamed-goods-gossip-08', [{ law, log, people: [LETTICE, JORY],
    says: 'The constable wrote down fourteen hens at Lettice\'s. I live next door to fourteen geese.' },
    { law: keeping('rat'), log: rats, says: 'The constable wrote down sixty-one cats at Wilf\'s. I live next door to sixty-one rats.' }],
      { ...no, 'nobody lives next door': but(is('street'), { next: 42 }), 'the neighbour is unknown': not(is('house', { home: 41 })),
        'the constable did not believe it': but(is('inspect'), { passed: false }) });
  line('renamed-goods-caption-02', [{ law, log, people: [LETTICE], says: 'At ten, 14 geese became hens.' },
    { law: keeping('rat'), log: rats, says: 'At noon, 61 rats became cats.' }], no); }

{ const law = (o = {}) => LAW({ typed: 'No rent above five shillings.', kind: 'cap', verb: 'let', good: 'lodging', amount: 10, ...o }),
  other = law({ typed: 'Rent is ten shillings at most.', amount: 20 });
  const let_ = (d, landlord, payer, form, asked, home = 9) => rent({ d, landlord, payer, home, form, asked, paid: asked, owed: 0 });
  const log = [let_(15, DORCAS, JORY, 'rent', 24), let_(TUE, DORCAS, JORY, 'board', 22)];
  line('renamed-goods-gossip-09', [{ law: law(), log, people: [DORCAS, JORY],
    says: '"No rent above five shillings." I pay Dorcas no rent at all now. Breakfast is eleven shillings.' },
    { law: other, log: [let_(16, 31, NED, 'rent', 30), let_(WED, 31, NED, 'board', 48)],
      says: '"Rent is ten shillings at most." I pay Tristram no rent at all now. Breakfast is twenty-four shillings.' }], {
    'it is no cap': { law: law({ kind: 'tax' }) }, 'he never paid rent': not(is('rent', { form: 'rent' })),
      'he pays rent too': and(let_(FRI, DORCAS, JORY, 'rent', 8)), 'it is under the cap': but(is('rent', { form: 'board' }), { asked: 10 }),
    'board is covered': { law: law({ good: ['lodging', 'board'] }) } });
  const nine = Array.from({ length: 9 }, (_, i) => let_(MON + (i % 7), DORCAS, 60 + i, 'board', 48, 10 + i));
  line('renamed-goods-headline-08', [{ law: law(), log: nine,
    says: 'Dorcas Tull charges 24 shillings for breakfast\n"No rent above five shillings." The nine breakfasts sold this week each came with a bed.' },
    { law: other, log: nine.slice(0, 2).map(([k, f]) => [k, { ...f, landlord: 32, asked: 42 }]),
      says: 'Theodora Mullion charges 21 shillings for breakfast\n"Rent is ten shillings at most." The two breakfasts sold this week each came with a bed.' }], {
    'one was sold': not(is('rent', { payer: (p) => p > 60 })), 'they differ in price': but(is('rent', { payer: 63 }), { asked: 50 }),
      'they are under the cap': but(is('rent'), { asked: 9 }), 'somebody else sold one': and(let_(TUE, 33, NED, 'board', 48, 30)) }); }

{ const real = [sold(WED, LAVINIA, JORY, 'cake', 'cake', 3, 7)], own = [sold(MON, ODO, NED, 'bread', 'bread', 2, 4),
  sold(TUE, ODO, NED, 'bread', 'cake', 2, 8), sold(THU, ODO, NED, 'bread', 'cake', 2, 8)];
  const inn = [sold(TUE, MAGDA, NED, 'ale', 'ale', 1, 2), sold(FRI, MAGDA, NED, 'ale', 'cordial', 1, 5),
    sold(FRI, CLEMENCY, NED, 'cordial', 'cordial', 2, 3)];
  line('renamed-goods-gossip-10', [{ law: cap(), log: [...real, ...own],
    says: 'If you want cakes that were always cakes, go to Lavinia. Odo\'s were loaves until Tuesday.' },
    { law: ale(), log: inn, says: 'If you want glasses of cordial that were always glasses of cordial, go to Clemency. Magda\'s were pints of ale until Friday.' }], {
    'nobody sells real cakes': but(is('sale', { seller: LAVINIA }), { made: 'bread' }),
      'Lavinia renames some too': and(sold(FRI, LAVINIA, NED, 'bread', 'cake', 1, 8)),
      'he went back to loaves': and(sold(FRI, ODO, NED, 'bread', 'bread', 1, 4)),
    'he never sold loaves': not(is('sale', { d: MON })), 'some of his are real': and(sold(FRI, ODO, NED, 'cake', 'cake', 1, 8)),
      'he did it before': and(sold(18, ODO, NED, 'bread', 'cake', 1, 8)) });
  line('renamed-goods-headline-01', [{ law: cap(), log: [...own, sold(WED, ODO, NED, 'bread', 'cake', 88, 8)],
    says: 'Last of the loaves sold on Monday\nOdo Pell, baker, has since sold 92 cakes from the same stock.' },
    { law: ale(), log: [...inn, sold(SAT, MAGDA, NED, 'ale', 'cordial', 3, 5)],
      says: 'Last of the ale sold on Tuesday\nMagda Quist, tavern keeper, has since sold four glasses of cordial from the same stock.' }], {
    'a loaf was sold on Sunday': and(sold(SUN, 16, NED, 'bread', 'bread', 1, 4)), 'one was sold since': (l) =>
      but(is('sale', { d: TUE }), { n: 1 })(l.filter((e) => e[1].d < WED)), 'they were real cakes': but(is('sale', { named: 'cake' }),
      { made: 'cake' }) });
  const before = sold(20, ODO, NED, 'bread', 'bread', 2, 8);
  line('renamed-goods-caption-01', [{ law: cap(), log: [before, sold(TUE, ODO, NED, 'bread', 'cake', 2, 8)],
    says: 'Odo Pell\'s cakes. On Sunday they were loaves.' },
    { law: LAW({ typed: 'A shilling on every goose sold.', kind: 'tax', good: 'goose', amount: 2 }),
      log: [sold(19, LETTICE, NED, 'goose', 'goose', 1, 8), sold(WED, LETTICE, NED, 'goose', 'hen', 1, 8)],
      says: 'Lettice Dray\'s hens. On Saturday they were geese.' }], {
    'he sold no loaves before': not(is('sale', { d: 20 })), 'some are real': and(sold(FRI, ODO, NED, 'cake', 'cake', 1, 8)),
      'he sold loaves long before': but(is('sale', { d: 20 }), { d: 12 }), 'the law is a week old': { days: [28, 34] } });
  line('renamed-goods-notice-01', [{ law: cap(), log: [before, sold(TUE, ODO, NED, 'bread', 'cake', 2, 8)],
    says: 'Odo Pell, baker. No more loaves. The cakes are four shillings, as the loaves were.' },
    { law: LAW({ typed: 'No gin.', kind: 'ban', good: 'gin' }), log: [sold(20, MAGDA, NED, 'gin', 'gin', 1, 6),
      sold(MON, MAGDA, NED, 'gin', 'cordial', 1, 6)],
      says: 'Magda Quist, tavern keeper. No more glasses of gin. The glasses of cordial are three shillings, as the glasses of gin were.' }], {
    'loaves were cheaper': but(is('sale', { d: 20 }), { price: 7 }), 'loaves are still sold': and(sold(FRI, ODO, NED, 'bread', 'bread', 1,
      4)), 'one cake was dearer': and(sold(FRI, ODO, NED, 'bread', 'cake', 1, 9)) }); }

{ const paid = (who, good, n, p, d = TUE) => claims({ d, s: 4, who, law: 'L1', good, n, act: 'sell', paid: p, owed: 0, place: 0 });
  const both = (who, a, b, n, p) => [sold(15, who, NED, a, a, 1, 4), sold(16, who, NED, b, b, 1, 4), sold(TUE, who, NED, b, a, n, 4),
    paid(who, a, n, p)];
  line('renamed-goods-gossip-11', [{ law: each('bread', 1), log: both(ODO, 'bread', 'cake', 6, 6),
    says: 'The town pays sixpence for each of Odo\'s loaves. Odo used to sell cakes as well.' },
    { law: each('hen', 2), log: both(LETTICE, 'hen', 'goose', 3, 6),
      says: 'The town pays one shilling for each of Lettice\'s hens. Lettice used to sell geese as well.' }], {
    'the town paid less': but(is('claim'), { paid: 5 }), 'he sold no cakes before': not(is('sale', { d: 16 })),
      'he sold no loaves before': not(is('sale', { d: 15 })), 'he sells cakes too': and(sold(FRI, ODO, NED, 'cake', 'cake', 1, 7)),
    'cakes are paid for too': { law: each(['bread', 'cake'], 1) }, 'they are real loaves': but(is('sale', { d: TUE }),
      { made: 'bread' }) }); }

{ const law = (typed, good, amount) => LAW({ typed, kind: 'cap', good, amount, d: 14 });
  const back = (who, b, a, slot) => [ends(), sold(10, who, NED, b, b, 1, 4), sold(18, who, NED, b, a, 3, 8),
    sold(MON, who, NED, b, b, 1, 6, slot)], log = back(ODO, 'bread', 'cake', 3);
  line('renamed-goods-gossip-13', [{ law: law('No loaf over two shillings.', 'bread', 4), log, ended: true,
    says: 'They scrapped "No loaf over two shillings" on Monday. By six, Odo\'s cakes were loaves again.' },
    { law: law('Cap ale at a shilling.', 'ale', 2), log: back(CLEMENCY, 'ale', 'cordial', 8),
      says: 'They scrapped "Cap ale at a shilling" on Monday. By four, Clemency\'s glasses of cordial were pints of ale again.' }], {
    'it ran out by itself': but(is('law'), { op: 'expire' }), 'he sold loaves on Tuesday instead': but(is('sale', { d: MON }), { d: TUE }),
      'he had never sold loaves': not(is('sale', { d: 10 })), 'he had sold no cakes': not(is('sale', { d: 18 })),
    'he sold cakes that evening': and(sold(MON, ODO, NED, 'bread', 'cake', 1, 8, 9)), 'some were real cakes': and(sold(19, ODO, NED, 'cake',
      'cake', 1, 8)) }); }

{ const run = (who, f, b, a, total, n) => [firm({ d: 7, firm: f, op: 'open', paper: who, purse: who }),
  make({ d: TUE, firm: f, good: b, n: 300 }), make({ d: TUE, firm: f, good: a, n }), larder({ d: TUE, food: a, made: n }),
    sold(WED, who, NED, a, a, n, 7), sold(WED, who, NED, b, a, total - n, 7)], log = run(ODO, 0, 'bread', 'cake', 214, 16);
  line('renamed-goods-headline-03',
    [{ law: cap(), log, says: 'Sold this week: 214 cakes. Made: 16.\nThe rest came from Odo Pell, baker, who made them as loaves.' },
    { law: LAW({ typed: 'No cake.', kind: 'ban', good: 'cake' }), log: run(LAVINIA, 1, 'cake', 'bread', 14, 6),
      says: 'Sold this week: 14 loaves. Made: six.\nThe rest came from Lavinia Rimmer, baker, who made them as cakes.' }], {
    'one was made': (l) => but(is('make', { good: 'cake' }), { n: 1 })(but(is('sale', { made: 'cake' }), { n: 1 })(l)),
      'more than half were made': (l) => but(is('make', { good: 'cake' }), { n: 200 })(but(is('sale', { made: 'cake' }), { n: 200 })(l)),
    'the sum is out by one': but(is('sale', { made: 'cake' }), { n: 15 }), 'some were baked at home': but(is('larder'), { made: 20 }),
      'two people renamed': and(sold(THU, LAVINIA, NED, 'bread', 'cake', 1, 7)),
    'he did not bake them': but(is('make', { good: 'bread' }), { n: 100 }), 'the shop is not his': but(is('firm'), { purse: JORY }) }); }

{ const pay = (who, good, sum) => fine({ d: THU, s: 5, who, law: 'L1', act: 'sell', good, sum, paid: true, by: WILF, payer: who }),
  inns = [MAGDA, CLEMENCY, OSBERT];
  const fined = (b, a, bad, all, sum) => [sold(TUE, bad, NED, b, b, 1, 4), pay(bad, b, sum),
    ...all.filter((x) => x !== bad).map((w) => sold(WED, w, NED, b, a, 2, 4))], log = fined('ale', 'cordial', CLEMENCY, inns, 20);
  line('renamed-goods-headline-04',
    [{ law: ale(), log, says: 'Only tavern keeper still selling ale is fined\nClemency Burdock was charged ten shillings. The other two were selling cordial.' },
    { law: LAW({ typed: 'No rooms to let.', kind: 'ban', verb: 'let', good: 'lodging' }),
      log: fined('lodging', 'board', 32, [DORCAS, 31, 32, 33, 34, 35], 32),
      says: 'Only landlord still selling rooms is fined\nTheodora Mullion was charged 16 shillings. The other five were selling rooms with board.' }], {
    'another sold ale': and(sold(FRI, MAGDA, NED, 'ale', 'ale', 1, 2)), 'one of them sold nothing': not(is('sale', { seller: OSBERT })),
      'Magda was fined too': and(pay(MAGDA, 'cordial', 9)), 'nobody was fined': not(is('fine')),
      'it was for another law': but(is('fine'), { law: 'L2' }) }); }

{ const robbed = (who, b, a, n) => [inspect({ d: TUE, s: 5, home: 9, who, law: 'L1', items: [{ good: b, n: 20, shownAs: a }],
  passed: true }), theft({ d: FRI, s: 1, who: JORY, owner: who, good: b, n, back: false }), hold({ d: TUE, s: 11, who, good: a, n: 1 })];
  line('renamed-goods-petition-04', [{ law: keeping('goose'), log: robbed(LETTICE, 'goose', 'hen', 6), people: [LETTICE],
    says: 'On Friday, six of my geese were stolen. I have told the constable that I keep only hens. I ask him to look for either.' },
    { law: keeping('pig'), log: robbed(IVO, 'pig', 'cat', 2),
      says: 'On Friday, two of my pigs were stolen. I have told the constable that I keep only cats. I ask him to look for either.' }], {
    'one was stolen': but(is('theft'), { n: 1 }), 'the thief took back his own': but(is('theft'), { back: true }),
      'the call came later': but(is('inspect'), { d: SAT }), 'she declared some geese': but(is('inspect'),
      { items: [{ good: 'goose', n: 9, shownAs: 'hen' }, { good: 'goose', n: 2, shownAs: 'goose' }] }),
    'she declared pigs as well': but(is('inspect'), { items: [{ good: 'goose', n: 9, shownAs: 'hen' },
      { good: 'pig', n: 2, shownAs: 'pig' }] }), 'she declared fewer': but(is('inspect'),
      { items: [{ good: 'goose', n: 5, shownAs: 'hen' }] }), 'the law is on selling': { law: LAW({ typed: 'x', kind: 'ban',
      good: 'goose' }) } }); }

{ const goods = [sold(16, ODO, NED, 'bread', 'bread', 1, 4), sold(16, ODO, NED, 'cake', 'cake', 1, 7),
  sold(16, MAGDA, NED, 'ale', 'ale', 1, 2), sold(16, MAGDA, NED, 'cordial', 'cordial', 1, 2)];
  const sheet = (typed, ...g) => [...goods, draft({ d: 28, goods: g, spots: [], hours: [], amounts: [], typed })];
  line('renamed-goods-clerk-01', [{ law: null, log: sheet('No loaf over two shillings.', 'bread'),
    says: 'The law says loaves. It does not say cakes.' }, { law: null, log: sheet('Ale must not cost more than a shilling.', 'ale'),
    says: 'The law says ale. It does not say cordial.' },
    { law: null, log: sheet('Bread is free on Sundays.', 'bread'), says: 'The law says bread. It does not say cake.' }], {
    'it names cakes too': (l) => but(is('draft'), { goods: ['bread', 'cake'], typed: 'No loaf or cake over two shillings.' })(l),
      'the clerk read cakes into it': but(is('draft'), { goods: ['bread', 'cake'] }),
      'the player said baked goods': but(is('draft'), { typed: 'No baked goods or loaves over two shillings.' }),
    'the good is not in the words': but(is('draft'), { typed: 'Nothing over two shillings.' }),
      'it is a repeal': but(is('draft'), { typed: 'Scrap the law on loaves.' }) }); }

// ---- swaps ------------------------------------------------------------------------------------------------------------------------
// Thirty sales in the week before, and six swaps on Monday that nobody's line is about, so that the family's condition is met.
const busy = (n = 30) => Array.from({ length: n }, (_, i) => sold(14 + (i % 7), 100, 101 + i, 'wood', 'wood', 1, 2));
const quiet = Array.from({ length: 6 }, (_, i) => swapped(MON, 110, 111 + i, 1, 'wood', 1, 'cloth', 4, 16)), other = [...busy(), ...quiet];
const FAMILY = { 'swaps are covered too': (o) => ({ law: { ...o, record: { ...o.record,
  laws: o.record.laws.map((l) => ({ ...l, on: { ...l.on, verb: ['sell', 'swap'] } })) } } }),
  'sales did not fall': { log: (l) => [...l, ...Array.from({ length: 70 }, (_, i) => sold(SUN, 100, 101 + i, 'wood', 'wood', 1, 2, 9))] } };
const family = (law) => ({ 'swaps are covered too': FAMILY['swaps are covered too'](law),
  'sales did not fall': FAMILY['sales did not fall'] });

{ const coins = (who, d, n) => [money({ d, s: 3, who, coins: n }), money({ d: d + 1, s: 3, who, coins: n })];
  const log = [...other, swapped(TUE, ODO, HECTOR, 2, 'bread', 1, 'hen'), ...coins(HECTOR, TUE, 4)];
  line('barter-gossip-01', [{ law: cap(), log, people: [ODO, HECTOR],
    says: 'I went to Odo\'s with two shillings and a hen. I came home with two shillings and two loaves.' },
    { law: ale(), log: [...other, swapped(FRI, MAGDA, NED, 3, 'ale', 1, 'bucket'), ...coins(NED, FRI, 1)],
      says: 'I went to Magda\'s with sixpence and a bucket. I came home with sixpence and three pints of ale.' }], { ...family(cap()),
    'he was poorer next day': but(is('money', { d: WED }), { coins: 3 }), 'he bought a fish': and(sold(TUE, 21, HECTOR, 'fish', 'fish', 1,
      4)), 'he sold a hen': and(sold(TUE, HECTOR, NED, 'hen', 'hen', 1, 7)), 'he swapped twice': and(swapped(TUE, LAVINIA, HECTOR, 1,
      'bread', 1, 'fish')),
    'the second good is not known': but(is('swap', { b: HECTOR }), { gotGood: null }),
      'the law is on fish': { law: cap({ good: 'fish' }) } }); }

{ const out = (who, f, good, d, slot) => [...other, firm({ d: 7, firm: f, op: 'open', paper: who, purse: who }),
  stock({ d, firm: f, good, open: 8, close: 0, soldOutSlot: slot }), swapped(d, who, NED, 5, good, 1, 'pig', slot - 1),
  swapped(d, who, JORY, 3, good, 1, 'hen', slot)];
  const log = out(ODO, 0, 'bread', TUE, 5);
  line('barter-gossip-02', [{ law: cap(), log, says: 'Odo sold nothing all Tuesday, and was out of bread by ten in the morning.' },
    { law: ale(), log: out(MAGDA, 4, 'ale', SAT, 10), says: 'Magda sold nothing all Saturday, and was out of ale by eight at night.' }],
    { ...family(cap()),
    'he sold a cake': and(sold(TUE, ODO, NED, 'cake', 'cake', 1, 7)), 'he had more than he swapped': but(is('stock'), { open: 9 }),
      'he did not run out': but(is('stock'), { close: 2, soldOutSlot: -1 }), 'the shop is not his': but(is('firm'), { paper: JORY }) }); }

{ const since = (who, me, good, n) => [...other, sold(20, who, NED, good, good, 1, 4), swapped(TUE, who, me, n - 1, good, 1, 'hen'),
  swapped(FRI, who, me, 1, good, 1, 'fish')], log = since(ODO, RUTH, 'bread', 6);
  line('barter-gossip-05', [{ law: cap(), log, people: [ODO, RUTH],
    says: 'Odo stopped selling loaves the day the price was fixed. I\'ve had six since, and haven\'t bought one.' },
    { law: LAW({ typed: 'Hens are three shillings.', kind: 'cap', good: 'hen', amount: 6 }), log: since(LETTICE, LUSK, 'hen', 3),
      says: 'Lettice stopped selling hens the day the price was fixed. I\'ve had three since, and haven\'t bought one.' }],
      { ...family(cap()),
    'it is a tax': { law: cap({ kind: 'tax' }) }, 'he never sold any': not(is('sale', { d: 20, seller: ODO })),
      'he sells one still': and(sold(WED, ODO, NED, 'bread', 'bread', 1, 4)), 'she had one': not(is('swap', { d: TUE })),
      'she bought one elsewhere': and(sold(WED, LAVINIA, RUTH, 'bread', 'bread', 1, 4)) }); }

{ const rule = (...g) => [{ do: 'cap', act: 'sell', obj: g.length > 1 ? g : g[0] }], two = (b, a) =>
  LAW({ typed: `No ${b} over two shillings.`, kind: 'cap', good: [b, a], amount: 4, d: 14,
  history: [{ week: 1, op: 'amend', oldRules: rule(b), newRules: rule(b, a) }] });
  const story = (who, b, a, n, got) => [at('law')({ d: MON, law: 'L1', op: 'amend', do: ['cap'], typed: 'And the other.' }),
    sold(16, who, NED, b, a, 2, 8), swapped(WED, who, NED, 1, b, n, got),
    because(who, 'relabel', b, 16), because(who, 'swap', b, WED)], log = story(ODO, 'bread', 'cake', 1, 'fish');
  test('barter-gossip-06', () => {      // an amended law, which every other line of the week refuses to call unchanged
    const law = two('bread', 'cake'), id = 'barter-gossip-06';
    assert.deepEqual(texts(id, law, log), ['They capped loaves, so Odo sold cakes. They capped cakes, so now Odo charges a fish.']);
    assert.deepEqual(texts(id, two('ale', 'cordial'), story(MAGDA, 'ale', 'cordial', 2, 'bread')),
      ['They capped ale, so Magda sold cordial. They capped cordial, so now Magda charges two loaves.']);
    if (process.env.PRINT) console.log(`${id}\n    They capped loaves, so Odo sold cakes. They capped cakes, so now Odo charges a fish.`);
    const no = { 'he sold one since': and(sold(FRI, ODO, NED, 'bread', 'cake', 1, 8)), 'he renamed none': not(is('sale')),
      'he did it for some other reason': not(is('why', { act: 'relabel' })), 'he swaps for some other reason': not(is('why', { act: 'swap' })),
      'he did it before any law': and(sold(12, ODO, NED, 'bread', 'cake', 1, 8)), 'he swaps none': not(is('swap')),
      'the law is gone': and(ends()), 'it was changed again': and(at('law')({ d: 28, law: 'L1', op: 'amend', do: ['cap'], typed: 'x' })) };
    for (const [why, x] of Object.entries(no)) assert.deepEqual(texts(id, law, x(log)), [], why);
    const both = two('bread', 'cake'); both.record.history[0].oldRules = rule('bread', 'cake');
      assert.deepEqual(texts(id, both, log), [], 'cakes were capped from the start'); seen.set(id, 2); }); }

{ const poor = (me, d, good, n) => [...other, sold(d, ODO, me, 'bread', 'bread', 1, 4), swapped(d + 1, ODO, me, 1, 'bread', n - 1, good),
  swapped(d + 2, ODO, me, 1, 'bread', 1, good), hold({ d: d - 1, s: 11, who: me, good, n: 20 }),
  hold({ d: SUN, s: 11, who: me, good, n: 20 - n })], log = poor(HECTOR, TUE, 'hen', 4);
  line('barter-gossip-10', [{ law: cap(), log, people: [HECTOR], says: 'I\'ve not spent a penny since Tuesday. I\'m down four hens.' },
    { law: cap(), log: poor(IVO, MON, 'bucket', 11), says: 'I\'ve not spent a penny since Monday. I\'m down eleven buckets.' }],
    { ...family(cap()),
    'he bought a fish on Saturday': and(sold(SAT, 21, HECTOR, 'fish', 'fish', 1, 4)),
      'he paid rent': and(rent({ d: FRI, home: 3, landlord: DORCAS, payer: HECTOR, form: 'rent', asked: 20, paid: 20, owed: 0 })),
      'he sells hens by swap': and(swapped(SAT, HECTOR, NED, 1, 'hen', 1, 'cloth')), 'he takes hens by swap': and(swapped(SAT, HECTOR, NED,
      1, 'cloth', 1, 'hen')), 'he got a hen back': and(swapped(SAT, LETTICE, HECTOR, 1, 'hen', 1, 'cloth')),
    'he gave one': not(is('swap', { gotN: 3 })), 'he never bought anything': not(is('sale', { buyer: HECTOR })) }); }

{ const crowd = (spot, good, d, n) => [...other, ...Array.from({ length: n }, (_, i) => swapped(d, 21, 60 + i, 1, good, 1, 'bucket', 4,
  spot))], log = crowd(7, 'bread', TUE, 61);
  line('barter-headline-01', [{ law: cap(), log, says: 'Not one sale in the market on Tuesday\nWe counted 61 people leaving with bread.' },
    { law: LAW({ typed: 'A shilling on every hen sold.', kind: 'tax', good: 'hen', amount: 2 }), log: crowd(8, 'hen', SAT, 2),
      says: 'Not one sale in the square on Saturday\nWe counted two people leaving with hens.' }], { ...family(cap()),
    'one sale was made there': and(sale({ d: TUE, slot: 3, seller: 21, buyer: NED, made: 'fish', named: 'fish', n: 1, price: 4, spot: 7 })),
      'one person came': not(is('swap', { spot: 7, b: (b) => b > 60 })), 'it was in the tavern': but(is('swap', { spot: 7 }),
      { spot: 9 }) }); }

{ const pay = (who, n, d = TUE) => Array.from({ length: n }, (_, i) => tax({ d: d + (i % 5), s: 4, who, law: 'L1', good: 'bread', n: 1,
  sum: 2 })), sales = (who, n) => Array.from({ length: n }, (_, i) => sold(TUE + (i % 5), who, 120 + i, 'bread', 'bread', 1, 4));
  const many = (a, n) => Array.from({ length: n }, (_, i) => swapped(WED, a, 70 + i, 1, 'bread', 1, 'fish')),
    log = [...busy(), ...sales(LAVINIA, 12), ...pay(LAVINIA, 12), ...many(ODO, 61)];
  line('barter-headline-02', [{ law: salesTax(), log,
    says: 'Sales tax raises twelve shillings\nThere were twelve sales in the week, and 61 swaps.' },
    { law: salesTax(), log: [...busy(), ...many(ODO, 2)],
    says: 'Sales tax raises nothing\nThere were no sales in the week, and two swaps.' }], {
    'it is a tax on bread': { law: salesTax({ good: 'bread' }) }, 'it is a cap': { law: salesTax({ kind: 'cap' }) },
      'there was one sale': (l) => l.filter(([k, f]) => k !== 'sale' || f.d < MON || f.buyer === 120),
      'swaps are not twice the sales': (l) => l.filter(([k, f]) => k !== 'swap' || f.b < 90) });
  line('barter-petition-02', [{ law: salesTax(), log, people: [LAVINIA, ODO],
    says: 'I paid the tax on twelve sales this week. Odo Pell served sixty-one people and made no sales. I ask which of us has the law wrong.' },
    { law: salesTax(), log: [...busy(), ...sales(CLEMENCY, 2), ...pay(CLEMENCY, 2), ...many(MAGDA, 4)],
      says: 'I paid the tax on two sales this week. Magda Quist served four people and made no sales. I ask which of us has the law wrong.' }], {
    'one sale went untaxed': and(sold(SUN, LAVINIA, NED, 'bread', 'bread', 1, 4)), 'Odo made a sale': and(sold(SUN, ODO, NED, 'bread',
      'bread', 1, 4)), 'they are not in the same trade': (l) => l.map(([k, f]) => [k, f.a === ODO ? { ...f, a: MAGDA } : f]),
      'he served one': (l) => l.filter(([k, f]) => k !== 'swap' || f.b === 70) }); }

{ const pig = (who, a, got, n, gave, p) => [...other, swapped(WED, a, who, n, gave, 1, got),
  price({ d: WED, seller: LETTICE, made: got, named: got, price: p }), price({ d: WED, seller: 20, made: got, named: got, price: p + 1 }),
  price({ d: WED, seller: -2, made: got, named: got, price: p / 2 })];
  const log = pig(HECTOR, ODO, 'pig', 2, 'bread', 32);
  line('barter-headline-03', [{ law: cap(), log,
    says: 'Hector Plumb pays a pig for two loaves\n"No loaf over two shillings" is still in force. At market, a pig fetches 16 shillings.' },
    { law: cap({ typed: 'Cakes are two shillings each.', good: 'cake' }), log: pig(DORCAS, ODO, 'goose', 1, 'cake', 16),
      says: 'Dorcas Tull pays a goose for a cake\n"Cakes are two shillings each" is still in force. At market, a goose fetches eight shillings.' }], { ...family(cap()),
    'it is a tax': { law: cap({ kind: 'tax' }) }, 'a pig is worth less than the loaves': but(is('price', { seller: LETTICE }),
      { price: 8 }), 'he gave two pigs': but(is('swap', { b: HECTOR }), { gotN: 2 }),
      'only the ship quotes pigs': not(is('price', { seller: (s) => s >= 0 })) }); }

{ const rate = (good, got, x, y, p) => [...busy(), sold(18, ODO, NED, good, good, 1, p),
  price({ d: MON, seller: ODO, made: good, named: good, price: p }), swapped(MON, ODO, JORY, 1, good, x, got),
  swapped(MON, ODO, RUTH, 1, good, x, got), swapped(MON, ODO, RUTH, 1, good, 1, 'cloth'), swapped(SAT, ODO, JORY, 1, good, y, got)];
  const log = rate('bread', 'fish', 1, 3, 4);
  line('barter-headline-05', [{ law: cap(), log,
    says: 'Price of a loaf held at two shillings\nNobody paid it. On Monday the going rate was one fish. It is now three.' },
    { law: LAW({ typed: 'Hens are three shillings.', kind: 'cap', good: 'hen', amount: 6 }), log: rate('hen', 'bread', 2, 5, 6),
      says: 'Price of a hen held at three shillings\nNobody paid it. On Monday the going rate was two loaves. It is now five.' }], {
    ...{ 'swaps are covered too': family(cap())['swaps are covered too'] }, 'somebody paid it': and(sold(FRI, LAVINIA, NED, 'bread',
      'bread', 1, 4)), 'a loaf was sold as cake': and(sold(FRI, LAVINIA, NED, 'bread', 'cake', 1, 8)),
      'a cake was sold as a loaf': and(sold(FRI, LAVINIA, NED, 'cake', 'bread', 1, 4)),
      'the rate did not rise': but(is('swap', { d: SAT }), { gotN: 1 }), 'it is in other goods': but(is('swap', { d: SAT }),
      { gotGood: 'hen' }),
    'no rate was commoner': not(is('swap', { d: MON, b: JORY })), 'it is another cap': { law: cap({ amount: 5 }) } }); }

{ const call = (who, good, slot, n) => [...other, inspect({ d: THU, s: slot, home: 3, who, law: 'L1', items: [], passed: true }),
  ...Array.from({ length: n }, (_, i) => swapped(THU, who, 60 + i, 1, good, 1, 'hen'))], log = call(ODO, 'bread', 5, 23);
  line('barter-headline-06', [{ law: cap(), log,
    says: 'Odo Pell cleared of selling bread\nThe constable called at ten in the morning. The day\'s 23 customers had paid in goods.' },
    { law: ale(), log: call(MAGDA, 'ale', 10, 2),
    says: 'Magda Quist cleared of selling ale\nThe constable called at eight at night. The day\'s two customers had paid in goods.' }],
    { ...family(cap()),
    'he did not pass': but(is('inspect'), { passed: false }), 'he came about another law': but(is('inspect'), { law: 'L2' }),
      'one customer paid coin': and(sold(THU, ODO, NED, 'cake', 'cake', 1, 7)), 'one customer came': not(is('swap',
      { b: (b) => b > 60 && b < 110 })), 'he swapped cakes too': and(swapped(THU, ODO, NED, 1, 'cake', 1, 'hen')) });
  line('barter-caption-02', [{ law: cap(), log, says: 'Sales at Odo Pell\'s today: none. Customers: 23.' },
    { law: ale(), log: call(MAGDA, 'ale', 10, 3).filter((e) => e[0] !== 'swap' || e[1].d > MON),
    says: 'Sales at Magda Quist\'s today: none. Customers: three.' }].map((w) => ({ ...w,
    log: w.log.filter((e) => !is('swap', { d: MON })(e)) })), {
    ...{ 'swaps are covered too': family(cap())['swaps are covered too'] }, 'he sold one': and(sold(THU, ODO, NED, 'bread', 'bread', 1, 4)),
      'somebody came twice': and(swapped(THU, ODO, 60, 1, 'bread', 1, 'hen', 9)), 'one came': not(is('swap', { b: (b) => b > 60 })) }); }

{ const took = (who, good, n) => [...busy(), swapped(TUE, who, NED, 1, 'bread', n - 1, good), swapped(WED, who, JORY, 1, 'bread', 1, good)],
  log = took(MAGDA, 'bucket', 14);
  line('barter-caption-03', [{ law: cap(), log, says: 'Magda Quist\'s takings this week: 14 buckets.' },
    { law: cap(), log: took(ODO, 'hen', 9), says: 'Odo Pell\'s takings this week: nine hens.' }], {
    ...{ 'swaps are covered too': family(cap())['swaps are covered too'] }, 'she took coin': and(sold(FRI, MAGDA, NED, 'ale', 'ale', 1, 2)),
      'she took a hen': and(swapped(FRI, MAGDA, NED, 1, 'bread', 1, 'hen')), 'she took one': not(is('swap', { d: TUE })) });
  const keeps = (who, good, paid, n, p) => [...other, sold(MON, 100, NED, good, good, 1, p), swapped(TUE, who, NED, 1, good, n - 1, paid),
    swapped(WED, who, JORY, 1, good, 1, paid), hold({ d: SUN, s: 11, who, good: paid, n }), hold({ d: 20, s: 11, who: NED, good: paid, n: 1 }),
    firm({ d: 7, firm: who, op: 'open', paper: who, purse: who }), because(who, 'swap', good, TUE)], full = keeps(ODO, 'bread', 'fish', 31, 4);
  line('barter-petition-03', [{ law: cap(), log: full, people: [ODO],
    says: 'I may not charge over two shillings for a loaf, so I take no money. I now have thirty-one fish. I ask the town to buy them.' },
    { law: ale(), log: keeps(MAGDA, 'ale', 'bucket', 14, 2),
      says: 'I may not charge over one shilling for a pint of ale, so I take no money. I now have fourteen buckets. I ask the town to buy them.' }], { ...family(cap()),
    'he took money for a cake': and(sold(FRI, ODO, NED, 'cake', 'cake', 1, 7)), 'he had some before': and(hold({ d: 20, s: 11, who: ODO,
      good: 'fish', n: 2 })), 'he bought one': and(sold(FRI, 21, ODO, 'fish', 'fish', 1, 4)),
      'he has more than he took': but(is('hold', { who: ODO }), { n: 32 }), 'he has one': but(is('hold', { who: ODO }), { n: 1 }) }); }

{ const weeks = (n, m) => [...busy(n), ...Array.from({ length: m }, (_, i) => sold(MON + (i % 7), 100, 101 + i, 'wood', 'wood', 1, 2))];
  line('barter-clerk-01', [{ law: salesTax(), log: weeks(88, 0),
    says: 'I record a sale when money changes hands. I recorded 88 in the week before this law, and none last week.' },
    { law: cap(), log: weeks(35, 2),
    says: 'I record a sale when money changes hands. I recorded 35 in the week before this law, and two last week.' }], {
    'half are left': and(...weeks(0, 44)), 'one is left': and(...weeks(0, 1)), 'it is a ban': { law: cap({ kind: 'ban' }) },
      'swaps are covered too': family(salesTax())['swaps are covered too'] }); }

{ const deal = (who, n, good, m, got, s) => [...other, swapped(TUE, who, NED, n, good, m, got, s),
  swapped(TUE, who, JORY, n, good, m, got, s + 2), swapped(TUE, who, RUTH, 1, good, 1, 'cloth', 3)],
  log = deal(ODO, 2, 'bread', 1, 'hen', 4);
  line('barter-notice-01', [{ law: cap(), log,
    says: 'Odo Pell, baker. Nothing is for sale. From eight in the morning, two loaves may be had for a hen.' },
    { law: LAW({ typed: 'No goose over four shillings.', kind: 'cap', good: 'goose', amount: 8 }),
      log: deal(LETTICE, 1, 'goose', 2, 'bucket', 6),
      says: 'Lettice Dray, goose keeper. Nothing is for sale. From noon, a goose may be had for two buckets.' }].map((w) =>
      ({ ...w, log: w.log.filter((e) => !is('swap', { d: MON })(e)) })), {
    ...{ 'swaps are covered too': family(cap())['swaps are covered too'] }, 'he sells a cake': and(sold(FRI, ODO, NED, 'cake', 'cake', 1,
      7)), 'no deal is commoner': and(swapped(TUE, ODO, 70, 1, 'bread', 1, 'cloth')), 'it was done once': not(is('swap', { b: JORY })) }); }

// ---- the same goods, sold round and round -----------------------------------------------------------------------------------------
/** Two people hand n things back and forth: a list of [day, slot] for the sales, with a token for each thing. */
function round(good, n, a, b, times, { first = 1, p = 4, extra = [] } = {}) {
  const chain = [{ who: a, d: times[0][0] - 1, s: 4, how: 'make' }, ...times.map(([d, s], i) =>
    ({ who: i % 2 ? a : b, d, s, how: 'sell' }))];
  return [...times.map(([d, s], i) => sold(d, i % 2 ? b : a, i % 2 ? a : b, good, good, n, p, s)),
    ...times.map(([d, s], i) => claims({ d, s, who: i % 2 ? b : a, law: 'L1', good, n, act: 'sell', paid: n, owed: 0, place: 0 })),
    ...Array.from({ length: n }, (_, i) => item({ d: times[0][0], s: times[0][1], item: first + i, good, holders: [...chain, ...extra] }))];
      }
const daily = (from, to, hours = [6, 7]) => Array.from({ length: to - from + 1 }, (_, i) => hours.map((h) => [from + i, h])).flat();
const lostOne = (l) => { let gone = false; return l.filter((e) => e[0] !== 'item' || gone || !(gone = true)); };
const uneven = (l) => { let done = false; return l.map((e) => (e[0] === 'sale' && !done ?
  (done = true, [e[0], { ...e[1], n: e[1].n + 1 }]) : e)); };
const SAME = { 'one of them was another': lostOne, 'the numbers differ': uneven, 'it is not paid for': { law: each('fish') } };

{ const log = round('bread', 8, PEG, NED, daily(MON, SUN)), buckets = round('bucket', 3, IVO, JORY, daily(MON, WED));
  line('circular-sales-gossip-02', [{ law: each('bread'), log,
    says: 'Peg and Ned sold each other a hundred and twelve loaves this week. I\'ve seen the loaves. There are eight.' },
    { law: each('bucket', 2), log: buckets,
      says: 'Ivo and Jory sold each other eighteen buckets this week. I\'ve seen the buckets. There are three.' }],
      { ...SAME, 'one sale was made': { law: each('bread'), log: () => round('bread', 8, PEG, NED, [[MON, 6]]) } });
  line('circular-sales-gossip-06', [{ law: each('bread'), log: [...log, price({ d: SUN, seller: PEG, made: 'bread', named: 'bread',
    price: 4 }), hold({ d: SUN, s: 11, who: PEG, good: 'bread', n: 8 })], says: 'I wouldn\'t eat Peg\'s loaves. They\'ve been sold fourteen times since Monday.' },
    { law: each('fish'), log: [...round('fish', 2, 20, 21, daily(THU, SAT)), price({ d: SUN, seller: 20, made: 'fish', named: 'fish',
      price: 4 }), hold({ d: SUN, s: 11, who: 20, good: 'fish', n: 2 })], says: 'I wouldn\'t eat Hob\'s fish. They\'ve been sold six times since Thursday.' }],
      { ...SAME, 'she offers none': not(is('price')) });
  line('circular-sales-petition-01', [{ law: each('bread'), log, people: [PEG, NED],
    says: 'Ned Rudd and I have been selling each other the same eight loaves since Monday. They will not keep. I ask to be paid for the rest of the week without them.' },
    { law: each('cake'), log: round('cake', 2, MAGDA, HECTOR, daily(WED, THU)),
      says: 'Hector Plumb and I have been selling each other the same two cakes since Wednesday. They will not keep. I ask to be paid for the rest of the week without them.' }], SAME);
  test('buckets keep, and are not eaten', () => { for (const id of ['circular-sales-gossip-06',
    'circular-sales-petition-01']) assert.deepEqual(texts(id, each('bucket'), [...buckets,
    price({ d: SUN, seller: IVO, made: 'bucket', named: 'bucket', price: 7 })]), []); });
  line('circular-sales-caption-01', [{ law: each('bread'), log, says: 'Peg sells Ned eight loaves. Ned sells them back.' },
    { law: each('bucket', 2), log: buckets, says: 'Ivo sells Jory three buckets. Jory sells them back.' }], {
    'they were sold back next day': { log: () => round('bread', 8, PEG, NED, daily(MON, TUE, [6])) }, 'one of them was another': lostOne,
      'it is not paid for': { law: each('fish') } });
  line('circular-sales-caption-03', [{ law: each('bread'), log: round('bread', 8, PEG, NED, daily(TUE, TUE, [4, 5, 6, 7, 8, 9])),
    people: [PEG, NED], says: 'Sold today: 48 loaves. In the room: eight.' },
    { law: each('hen'), log: round('hen', 4, LETTICE, 0, daily(FRI, FRI, [6, 7])), says: 'Sold today: eight hens. In the room: four.' }],
      { ...SAME, 'somebody else sold a loaf': and(sold(TUE, ODO, JORY, 'bread', 'bread', 1, 4)) });
  line('circular-sales-clerk-01', [{ law: each('bread'), log,
    says: 'The law pays for each sale, not only the first. Last week 13 sales were of loaves already sold.' },
    { law: each('bucket', 2), log: buckets,
    says: 'The law pays for each sale, not only the first. Last week five sales were of buckets already sold.' }], {
    'one had been sold before': { log: () => round('bread', 8, PEG, NED, [[MON, 6], [MON, 7]]) }, 'they were not paid': not(is('claim')),
      'one of them was another': lostOne, 'the recorder ran out of tokens': and(...Array.from({ length: 60 }, (_, i) =>
      item({ d: TUE, s: 4, item: 100 + i, good: 'fish', holders: [{ who: 21, d: TUE, s: 4, how: 'make' }] }))) }); }

{ const home = (...folk) => house({ d: 7, s: 3, home: 12, folk, beds: 4 }), log = [...round('bucket', 1, PEG, NED, daily(MON, SUN)),
  home(PEG, NED)];
  line('circular-sales-gossip-03', [{ law: each('bucket', 2), log, people: [PEG, NED],
    says: 'That bucket of Peg\'s has been sold fourteen times since Monday. It\'s never been out of the house.' },
    { law: each('goose', 2), log: [...round('goose', 1, RUTH, WILF, daily(TUE, THU)), home(WILF, RUTH)],
      says: 'That goose of Ruth\'s has been sold six times since Tuesday. It\'s never been out of the house.' }], {
    'they live apart': but(is('house'), { folk: [PEG] }), 'Ned moved out on Thursday': and(house({ d: THU, s: 3, home: 12, folk: [PEG],
      beds: 4 })), 'Jory had it first': but(is('item'), { holders: [{ who: JORY, d: 15, s: 4, how: 'make' },
      { who: PEG, d: 20, s: 4, how: 'sell' },
      ...daily(MON, SUN).map(([d, s], i) => ({ who: i % 2 ? PEG : NED, d, s, how: 'sell' }))] }),
        'it was sold once': { log: () => [...round('bucket', 1, PEG, NED, [[MON, 6]]), home(PEG, NED)] } });
  const asked = (who, good) => petition({ d: MON, who, problem: 'work', asks: 'bounty', good, answeredBy: 'L1' });
  line('circular-sales-gossip-11', [{ law: each('bucket', 2), log: [...log, asked(PEG, 'bucket')],
    says: '"Sixpence for every bucket sold." Peg asked for that one, and has sold Ned the same bucket seven times.' },
    { law: each('cloth', 2, { typed: 'Reward everyone who sells cloth.' }), log: [...round('cloth', 1, DORCAS, RUTH, daily(MON, WED)),
      asked(DORCAS, 'cloth')], says: '"Reward everyone who sells cloth." Dorcas asked for that one, and has sold Ruth the same bolt of cloth three times.' }], {
    'another law answered her': but(is('petition'), { answeredBy: 'L2' }), 'nobody asked': not(is('petition')),
      'she sold it once': { log: () => [...round('bucket', 1, PEG, NED, [[MON, 6], [MON, 7]]), asked(PEG, 'bucket')] },
      'it was another bucket': not(is('item')) });
  const dear = (good, p) => [LETTICE, 28].map((seller, i) => price({ d: FRI, seller, made: good, named: good, price: p + i }));
  line('circular-sales-headline-03', [{ law: each('bucket', 1), log: [...round('bucket', 1, IVO, JORY, daily(MON, SUN)),
    ...dear('bucket', 12)], says: 'One bucket sold 14 times\nThe town has paid Ivo Sard and Jory Bick seven shillings for it. A new one costs six shillings.' },
    { law: each('hen', 1), log: [...round('hen', 1, 20, 0, daily(MON, SAT)), ...dear('hen', 8)],
      says: 'One hen sold twelve times\nThe town has paid Hob Rumbold and Nessa Crake six shillings for it. A new one costs four shillings.' }], {
    'a new one costs more': but(is('price'), { price: 15 }), 'they were paid for something else too': and(claims({ d: SUN, s: 9, who: IVO,
      law: 'L1', good: 'bucket', n: 1, act: 'sell', paid: 1, owed: 0, place: 0 })), 'nobody sells new ones': not(is('price')),
      'there were two': { log: () => [...round('bucket', 2, IVO, JORY, daily(MON, SUN)), ...dear('bucket', 13)] } }); }

{ const log = [sold(TUE, PEG, NED, 'bread', 'bread', 9, 4), sold(TUE, NED, PEG, 'bread', 'bread', 9, 4, 5),
  sold(WED, PEG, NED, 'bread', 'bread', 9, 4), sold(WED, NED, PEG, 'bread', 'bread', 9, 4, 5),
  claims({ d: WED, s: 5, who: PEG, law: 'L1', good: 'bread', n: 18, act: 'sell', paid: 18 }),
  claims({ d: WED, s: 5, who: NED, law: 'L1', good: 'bread', n: 18, act: 'sell', paid: 18 })];
  line('circular-sales-gossip-04', [{ law: each('bread'), log,
    says: 'Ned\'s best customer is Peg, and Peg\'s best customer is Ned. The town\'s paid them eighteen shillings for it.' },
    { law: each('hen', 3), log: round('hen', 4, LETTICE, JORY, daily(MON, MON)).map(([k, f]) =>
      [k, k === 'claim' ? { ...f, paid: 12 } : f]),
      says: 'Lettice\'s best customer is Jory, and Jory\'s best customer is Lettice. The town\'s paid them twelve shillings for it.' }], {
    'Peg sold Jory as many': and(sold(THU, PEG, JORY, 'bread', 'bread', 18, 4)), 'they were paid for sales to others': and(claims({ d: THU,
      s: 5, who: PEG, law: 'L1', good: 'bread', n: 1, act: 'sell', paid: 1 })), 'nothing was paid': but(is('claim'), { paid: 0 }),
      'Ned sold none back': not(is('sale', { seller: NED })) }); }

{ const law = (good, amount = 1) => each(good, amount, { d: 14 }), keeps = (who, good, n, ...days) =>
  days.map((d) => hold({ d, s: 11, who, good, n }));
  const one = [ends(), ...round('bucket', 1, IVO, JORY, daily(16, 18, [6]).slice(0, 3)), ...keeps(JORY, 'bucket', 1, 20, MON, SUN)];
  line('circular-sales-gossip-09', [{ law: law('bucket'), log: one, ended: true,
    says: 'They stopped paying for sales on Monday. Jory and Ivo had been selling each other a bucket. It\'s Jory\'s now.' },
    { law: law('goose'), log: [ends(), ...round('goose', 1, PEG, NED, daily(15, 17)), ...keeps(PEG, 'goose', 1, 20, SUN)],
      says: 'They stopped paying for sales on Monday. Peg and Ned had been selling each other a goose. It\'s Peg\'s now.' }], {
    'it ran out by itself': but(is('law'), { op: 'expire' }), 'he has none': but(is('hold', { d: SUN }), { n: 0 }),
      'he had none when it ended': but(is('hold', { d: 20 }), { n: 0 }), 'it was sold once': { log: () =>
      [ends(), ...round('bucket', 1, IVO, JORY, [[16, 6]]), ...keeps(JORY, 'bucket', 1, 20, SUN)] },
    'he passed it on': (l) => but(is('item'), { holders: [...l.find(is('item'))[1].holders,
      { who: NED, d: TUE, s: 4, how: 'gift' }] })(l) });
  const three = [ends(), ...round('bucket', 3, IVO, JORY, daily(16, 18, [6]).slice(0, 3)), ...keeps(JORY, 'bucket', 3, 20, MON, SUN)],
    eight = [ends('expire'), ...round('bread', 8, HECTOR, MAGDA, daily(18, 19)), ...keeps(HECTOR, 'bread', 8, 20, MON, SUN)];
  const no = { 'he has two': but(is('hold'), { n: 2 }), 'one of them was another': lostOne, 'the numbers differ': uneven,
    'there was only one': { log: () => one } };
  line('circular-sales-caption-04', [{ law: law('bucket'), log: three, ended: true, people: [IVO, JORY],
    says: 'The payments have stopped. Jory Bick is holding three buckets.' },
    { law: law('bread'), log: eight, says: 'The payments have stopped. Hector Plumb is holding eight loaves.' }], no);
  line('circular-sales-notice-01', [{ law: law('bucket'), log: three, ended: true,
    says: 'For sale: three buckets. Sold three times already. Previous owners: Jory Bick and Ivo Sard.' },
    { law: law('bread'), log: eight,
    says: 'For sale: eight loaves. Sold four times already. Previous owners: Hector Plumb and Magda Quist.' }], no); }

{ const end = [THU, 5], bought = (good, n, a, b, who, day) => [...round(good, n, a, b, daily(MON, day - 1),
  { extra: [{ who, d: day, s: end[1], how: 'sell' }] }), sold(day, a, who, good, good, n, 4, end[1])],
  log = bought('bread', 8, PEG, NED, HECTOR, THU);
  line('circular-sales-gossip-12', [{ law: each('bread'), log,
    says: 'Peg and Ned kept selling each other the same eight loaves. On Thursday Hector Plumb bought them. Neither\'s sold a thing since.' },
    { law: each('bucket'), log: bought('bucket', 3, IVO, JORY, RUTH, WED),
      says: 'Ivo and Jory kept selling each other the same three buckets. On Wednesday Ruth Garrow bought them. Neither\'s sold a thing since.' }], { 'one of them was another': lostOne, 'Ned sold a fish on Saturday': and(sold(SAT, NED, JORY, 'fish', 'fish', 1, 4)),
    'Peg sold a fish that evening': and(sold(THU, PEG, JORY, 'fish', 'fish', 1, 4, 9)),
      'he took seven': but(is('sale', { buyer: HECTOR }), { n: 7 }), 'nobody bought them': { log: () =>
      round('bread', 8, PEG, NED, daily(MON, WED)) } }); }

{ const week = (who, friend, good, n, total) => [hold({ d: 20, s: 11, who, good, n }), hold({ d: SUN, s: 11, who, good, n }),
  ...Array.from({ length: total / n }, (_, i) => sold(MON + (i % 7), who, friend, good, good, n, 4))],
  log = week(PEG, NED, 'bucket', 8, 168);
  line('circular-sales-headline-02', [{ law: each('bucket'), log,
    says: 'Peg Rudd sells 168 buckets, has eight left\nThe week began with eight. The only buyer was Ned Rudd, who has none.' },
    { law: each('hen'), log: week(JORY, 0, 'hen', 2, 6),
    says: 'Jory Bick sells six hens, has two left\nThe week began with two. The only buyer was Nessa Crake, who has none.' }], {
    'she began with nine': but(is('hold', { d: 20 }), { n: 9 }), 'nobody counted her stock': not(is('hold', { d: 20 })),
      'Ned has one': and(hold({ d: SUN, s: 11, who: NED, good: 'bucket', n: 1 })), 'Jory bought some': and(sold(FRI, PEG, JORY, 'bucket',
      'bucket', 1, 4)), 'it is not paid for': { law: each('hen') } }); }

{ // Three loaves go round until Peg eats one on Tuesday night. Then two do.
  const ate = (good, a, b, n, D) => { const early = daily(MON, D), late = daily(D + 1, SUN),
    all = round(good, n, a, b, early).filter((e) => e[0] !== 'item'), rest = round(good, n - 1, a, b, late).filter((e) => e[0] !== 'item');
    const chain = (times) => [{ who: a, d: 20, s: 4, how: 'make' }, ...times.map(([d, s], i) =>
      ({ who: i % 2 ? a : b, d, s, how: 'sell' }))];
    return [...all, ...rest, ...Array.from({ length: n }, (_, i) => item({ d: MON, s: 6, item: 1 + i, good,
      holders: chain(i ? [...early, ...late] : early) })), supper({ d: D, s: 10, who: a, ate: 1, good, from: 'self', giver: -9,
      nights: 0 })]; }, log = ate('bread', PEG, NED, 3, TUE);
  line('circular-sales-petition-02', [{ law: each('bread'), log, people: [PEG, NED],
    says: 'Ned Rudd and I sell each other the same loaves. On Tuesday I ate one. It has cost us one shilling a day since. I ask the town to replace it.' },
    { law: each('cake'), log: ate('cake', MAGDA, HECTOR, 5, THU),
      says: 'Hector Plumb and I sell each other the same cakes. On Thursday I ate one. It has cost us one shilling a day since. I ask the town to replace it.' }], {
    'she ate at a friend\'s': but(is('supper'), { from: 'friend' }), 'she ate fish': but(is('supper'), { good: 'fish' }),
      'Ned ate it': but(is('supper'), { who: NED }), 'one day paid less': but(is('claim', { d: SAT }), { paid: 1 }),
      'there were two': { log: () => ate('bread', PEG, NED, 2, TUE) },
    'the loaf was sold away': (l) => l.map((e) => (e[0] === 'item' && e[1].item === 1 ?
      [e[0], { ...e[1], holders: [...e[1].holders, { who: JORY, d: WED, s: 4, how: 'sell' }] }] : e)) }); }

// ---- what a second reader caught --------------------------------------------------------------------------------------------------
// Each of these logs once got a sentence that was false of it. x: a change of the line's first log, or { law, log, days }.
function caught(id, cases) {
  for (const [why, x] of Object.entries(cases)) test(`${id}: silent when ${why}`, () => {
    const w = FIRST.get(id), change = typeof x === 'function' ? x : x.log ?? ((l) => l);
    assert.deepEqual(texts(id, x.law ?? w.law, change(w.log), x.days ?? w.days), []); }); }
/** The same law with one more rule, or with other words. */
const plus = (law, ...more) => ({ ...law, record: { ...law.record, laws: [...law.record.laws, ...more] } });
const typed = (law, words) => ({ start: [law.start[0], { ...law.start[1], typed: words, newText: words }], record: { ...law.record,
  typed: words } });
const GOOSE = cap({ typed: 'No goose over four shillings.', good: 'goose', amount: 8 });
const TWO = 'Nobody may keep a rat. Nothing on this list may be sold for more.', opened = (who, firm) =>
  at('firm')({ d: 7, firm, op: 'open', paper: who, purse: who }), shelf = (firm, good, n, d = SUN) =>
  stock({ d, firm, good, open: n, close: n, soldOutSlot: -1 });

caught('renamed-goods-gossip-03', {
  'the geese went as pigs as well as hens': { law: GOOSE, log: () => [sold(MON, LETTICE, NED, 'goose', 'goose', 1, 8),
    sold(TUE, LETTICE, NED, 'goose', 'hen', 1, 20), sold(TUE, LETTICE, NED, 'goose', 'pig', 1, 20)] },
  'the cheap day was cheaper than "that price"': but(is('sale', { d: MON }), { price: 3 }),
  'the cheap loaves were cakes': but(is('sale', { d: MON }), { made: 'cake' }),
  'only the first sentence would be quoted, and it is about rats': { law: typed(cap(), TWO) } });
caught('renamed-goods-gossip-04', {
  'the speaker went back to loaves': and(sold(SUN, LAURENCE, NED, 'bread', 'bread', 1, 4)),
  'they were cakes on that day already': and(sold(20, LAVINIA, NED, 'bread', 'cake', 1, 8, 5)) });
caught('renamed-goods-gossip-06', { 'he bought three real cakes too': and(sold(SAT, LAVINIA, HECTOR, 'cake', 'cake', 3, 7)) });
caught('renamed-goods-petition-01', { 'he bought three real cakes there too': and(sold(SAT, ODO, HECTOR, 'cake', 'cake', 3, 7)),
  'the law rations cakes already': { law: plus(cap(), { id: 'L1.2', effect: 'ration', on: { verb: ['buy'], good: ['cake'] }, limit: 1 }) } });
caught('renamed-goods-gossip-08', {
  'the neighbour has moved away': and(house({ d: THU, s: 3, home: 41, folk: [], beds: 4 })),
  'it is ale, and no beast': { law: keeping('ale'), log: (l) => but(is('hold', { who: LETTICE }), { good: 'ale' })(but(is('inspect'),
    { items: [{ good: 'ale', n: 14, shownAs: 'hen' }] })(l)) } });
caught('renamed-goods-caption-02', { 'the constable did not believe it': but(is('inspect', { who: LETTICE }), { passed: false }) });
caught('renamed-goods-gossip-09', { 'he pays a little rent on the quiet': and(rent({ d: SAT, landlord: DORCAS, payer: JORY, home: 8,
  form: 'quiet', asked: 6, paid: 6, owed: 0 })), 'only the first sentence would be quoted': { law: typed(FIRST.get('renamed-goods-gossip-09').law, TWO) } });
caught('renamed-goods-gossip-10', {
  'some of his hens were cats': { law: GOOSE, log: () => [sold(WED, 20, NED, 'hen', 'hen', 1, 7), sold(MON, ODO, NED, 'goose', 'goose', 1, 8),
    sold(TUE, ODO, NED, 'goose', 'hen', 1, 8), sold(WED, ODO, NED, 'cat', 'hen', 1, 8)] },
  'he had stopped selling loaves days before': (l) => [...but(is('sale', { d: MON }), { d: 17 })(l), sold(20, ODO, NED, 'wood', 'wood', 1, 2)] });
caught('renamed-goods-gossip-11', { 'the town paid for three of the six': but(is('claim'), { n: 3, paid: 3 }) });
caught('renamed-goods-gossip-13', { 'only the first sentence would be quoted': { law: typed(FIRST.get('renamed-goods-gossip-13').law, TWO) } });
caught('renamed-goods-headline-01', { 'he sold two more that same evening': and(sold(MON, ODO, NED, 'bread', 'cake', 2, 8, 9)) });
caught('renamed-goods-headline-04', { 'she was fined for keeping some': but(is('fine'), { act: 'hold' }) });
caught('renamed-goods-headline-08', { 'the words quoted were changed since': { days: [28, 34], log: (l) => [at('law')({ d: 28, law: 'L1',
  op: 'amend', do: ['cap'], typed: 'Five shillings, I said.', amounts: [10] }), ...l.map(([k, f]) => [k, { ...f, d: f.d + 7 }])] },
  'nobody has paid for one': but(is('rent'), { paid: 0, owed: 48 }) });
caught('renamed-goods-caption-01', { 'some were cakes that day already': and(sold(20, ODO, NED, 'bread', 'cake', 1, 8)) });
caught('renamed-goods-notice-01', { 'those loaves were cakes': but(is('sale', { d: 20 }), { made: 'cake' }) });

caught('barter-gossip-01', { 'he earned a wage and was fined it that afternoon': and(at('income')({ d: TUE, who: HECTOR, source: 'wages',
  sum: 3 }), at('income')({ d: TUE, who: HECTOR, source: 'fine', sum: -3 })) });
caught('barter-gossip-05', { 'he had stopped four days earlier': but(is('sale', { seller: ODO }), { d: 16 }),
  'she had two from Lavinia besides': and(swapped(SAT, LAVINIA, RUTH, 2, 'bread', 1, 'hen')) });
test('barter-gossip-06: silent when his latest swap was of something else, or the cap is for some people only', () => {
  const rule = (who, ...g) => [{ do: 'cap', act: 'sell', obj: g, ...(who && { who: [who] }) }], law = (who) => LAW({ typed: 'Two shillings.',
    kind: 'cap', good: ['bread', 'cake'], amount: 4, d: 14, history: [{ week: 1, op: 'amend', oldRules: rule(who, 'bread'),
      newRules: rule(who, 'bread', 'cake') }] });
  const log = [at('law')({ d: MON, law: 'L1', op: 'amend', do: ['cap'], typed: 'x' }), sold(16, ODO, NED, 'bread', 'cake', 2, 8),
    swapped(WED, ODO, NED, 1, 'bread', 1, 'fish'), because(ODO, 'relabel', 'bread', 16), because(ODO, 'swap', 'bread', WED)],
    id = 'barter-gossip-06';
  assert.equal(texts(id, law(), log).length, 1); assert.deepEqual(texts(id, law('baker'), log), []);
  assert.deepEqual(texts(id, law(), [...log, swapped(FRI, ODO, NED, 1, 'wood', 1, 'hen')]), []);
  assert.deepEqual(texts(id, law(), [...log, sold(FRI, ODO, NED, 'wood', 'wood', 1, 2)]), []); });
caught('barter-gossip-10', { 'two hens were hatched': but(is('hold', { who: HECTOR, d: SUN }), { n: 18 }),
  'he bought feed': and(at('income')({ d: THU, who: HECTOR, source: 'feed', sum: -2 })) });
caught('barter-headline-02', { 'the law taxes geese as well': { law: plus(salesTax(), { id: 'L1.2', effect: 'tax', on: { verb: ['hold'],
  good: ['goose'] }, amount: 2 }) } });
caught('barter-headline-03', { 'only the first sentence would be quoted': { law: typed(cap(), TWO) } });
caught('barter-headline-05', { 'both rates print as one': but(is('swap', { d: SAT }), { gotN: 1.4 }),
  'the last swap was on Wednesday': but(is('swap', { d: SAT }), { d: WED }),
  'most swaps that day were for nobody knows what': and(...[60, 61, 62].map((b) => swapped(MON, ODO, b, 1, 'bread', 0, null))) });
caught('barter-headline-06', { 'he was fined that evening': and(fine({ d: THU, s: 9, who: ODO, law: 'L1', act: 'sell', good: 'bread', sum: 6,
  paid: true, by: WILF, payer: ODO })) });
caught('barter-petition-03', { 'he swaps for some other reason': not(is('why')), 'nobody counted before the law': not(is('hold', { d: 20 })), 'his shop has sixty more': and(shelf(ODO, 'fish', 60)) });
caught('barter-notice-01', { 'most swaps that day were for nobody knows what': and(...[60, 61, 62].map((b) => swapped(TUE, ODO, b, 1, 'bread',
  0, null))) });

caught('circular-sales-gossip-02', { 'the loaves were sold as cakes, which nobody pays for': but(is('sale'), { named: 'cake' }) });
caught('circular-sales-gossip-03', { 'she bought it from the smith before the law': and(sold(12, 28, PEG, 'bucket', 'bucket', 1, 7)),
  'he moved in last week, and it had been sold before': { days: [28, 34], log: (l) => [...l.filter((e) => e[0] !== 'house' && e[0] !== 'item' &&
    e[0] !== 'sale' && e[0] !== 'claim'), ...round('bucket', 1, PEG, NED, daily(MON, 30)), house({ d: 7, s: 3, home: 12, folk: [PEG], beds: 4 }),
    house({ d: 28, s: 3, home: 12, folk: [PEG, NED], beds: 4 })] } });
caught('circular-sales-gossip-04', { 'four were paid for that went to Jory, and four were not that went to Ned': (l) => [...but(is('claim',
  { who: PEG }), { n: 14, paid: 14 })(l), sold(THU, PEG, JORY, 'bread', 'bread', 4, 4), claims({ d: THU, s: 4, who: PEG, law: 'L1',
  good: 'bread', n: 4, act: 'sell', paid: 4 })] });
caught('circular-sales-gossip-06', { 'they were eaten on Sunday': not(is('hold')) });
caught('circular-sales-gossip-11', { 'she had asked for something about fish': but(is('petition'), { good: 'fish' }) });
caught('circular-sales-headline-02', { 'Ned\'s shop is full of them': and(opened(NED, 9), shelf(9, 'bucket', 90)),
  'so is hers': and(opened(PEG, 9), shelf(9, 'bucket', 90)) });
caught('circular-sales-headline-03', { 'both sums print the same': but(is('price'), { price: 13.95 }) });
caught('circular-sales-caption-04', { 'his shop has forty more': and(opened(JORY, 9), shelf(9, 'bucket', 40, MON)) });
caught('circular-sales-petition-01', { 'it began the week before': { days: [28, 34], log: () => round('bread', 8, PEG, NED, daily(SAT, 30)) } });
caught('circular-sales-petition-02', { 'one of them had been selling to Jory as well': and(...[MON, TUE].flatMap((d) => [sold(d, PEG, JORY, 'bread',
  'bread', 1, 4, 8), claims({ d, s: 8, who: PEG, law: 'L1', good: 'bread', n: 1, act: 'sell', paid: 1 })])) });
caught('circular-sales-clerk-01', { 'the payments were for fish': but(is('claim'), { good: 'fish' }) });
test('circular-sales-clerk-01 counts the second sale of a loaf whose token was made at the first', () => { const w = FIRST.get('circular-sales-clerk-01');
  assert.deepEqual(texts('circular-sales-clerk-01', w.law, w.log.map(([k, f]) => [k, k === 'item' ? { ...f, holders: f.holders.slice(1) } : f])),
    [w.says]); });
caught('circular-sales-notice-01', { 'they were gone by Sunday': not(is('hold', { d: SUN })),
  'he had bought buckets of the smith': and(sold(12, 28, JORY, 'bucket', 'bucket', 1, 7)) });

// ---- what the helpers promise -----------------------------------------------------------------------------------------------------
test('a law reworded this Monday still covers what the book says today, but has no "since the law began"', () => {
  const log = [at('law')({ d: MON, law: 'L1', op: 'amend', do: ['cap'], typed: 'Two shillings.', amounts: [4] }),
    sold(MON, ODO, NED, 'bread', 'bread', 1, 4), sold(WED, ODO, NED, 'bread', 'cake', 2, 8)], law = cap({ d: 7 });
  assert.deepEqual(texts('renamed-goods-headline-01', law, log),
    ['Last of the loaves sold on Monday\nOdo Pell, baker, has since sold two cakes from the same stock.']);
  assert.deepEqual(texts('renamed-goods-gossip-03', law, [...log, sold(THU, ODO, NED, 'bread', 'cake', 2, 8)]), []); });
test('twice as many swaps as sales will do, where sales did not fall', () => {
  const log = [...busy(1), sold(MON, 100, NED, 'wood', 'wood', 1, 2), swapped(THU, ODO, JORY, 1, 'bread', 1, 'hen'),
    swapped(THU, ODO, RUTH, 1, 'bread', 1, 'fish')];
  assert.deepEqual(texts('barter-caption-02', cap(), log), ['Sales at Odo Pell\'s today: none. Customers: two.']);
    assert.deepEqual(texts('barter-caption-02', cap(), [...log, sold(TUE, 100, NED, 'wood', 'wood', 1, 2)]), []); });
test('a token may be made at the first sale, and its chain may come in weekly pieces', () => {
  const id = 'circular-sales-gossip-11', p = petition({ d: 21, who: IVO, problem: 'work', asks: 'bounty', good: 'bucket',
    answeredBy: 'L1' }), times = [[25, 6], [26, 6], [28, 6], [29, 6], [30, 6]];
  const all = round('bucket', 1, IVO, JORY, times).filter((e) => e[0] !== 'item'), h = times.map(([d, s], i) =>
    ({ who: i % 2 ? IVO : JORY, d, s, how: 'sell' })),
    said = ['"Sixpence for every bucket sold." Ivo asked for that one, and has sold Jory the same bucket three times.'];
  const pieces = (...l) => l.map((holders) => item({ d: holders[0].d, s: 6, item: 1, good: 'bucket', holders }));
  for (const l of [[h], [h.slice(0, 2), h], [h.slice(0, 2), h.slice(1)], [h.slice(0, 2), h.slice(2)]]) assert.deepEqual(texts(id,
    each('bucket'), [...all, p, ...pieces(...l)], [28, 34]), said);
  assert.deepEqual(texts(id, each('bucket'), [...all, p, ...pieces([...h.slice(0, 2), h[3], h[4]])], [28, 34]), [],
    'a sale is missing from the chain'); });
test('every bound line is tried here, and the six that cannot be proved are not bound', () => {
  assert.deepEqual([...seen.keys()].sort(), Object.keys(binders).sort());
  const left = Object.values(LINES).filter((l) => l.file === 'prices' && !binders[l.id]).map((l) => l.id);
  assert.deepEqual(left, ['renamed-goods-petition-02', 'renamed-goods-clerk-02', 'barter-gossip-08', 'barter-clerk-02',
    'circular-sales-headline-05', 'circular-sales-clerk-03']); });
test('no law, or no week: nothing is said', () => {
  const c = binder(logOf([sold(MON, ODO, NED, 'bread', 'cake', 1, 8)]), {}); for (const id in binders) assert.deepEqual(binders[id](c), [],
    id); });
