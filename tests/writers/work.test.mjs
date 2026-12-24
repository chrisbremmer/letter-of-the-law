// node --test "tests/writers/work.test.mjs"   Every binder of story/bind/work.js, on small logs written by the real recorder and read
// by the real createLog. Each line: two towns, with the exact sentence expected of them; then the first with one thing changed, where it
// must not run.
// SHOW=1 prints every sentence. The last test spoils the log in small ways and sees that no clause is idle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLog, createRecords } from '../../game/sim/records.js';
import { fromShort } from '../../game/clerk/rules.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import { EVERY as binders, HELD } from '../../game/story/bind/work.js';

addFrames(LINES);
const WEEK = [21, 27], ODO = 1, MAGDA = 4, JORY = 10, NED = 12, PEG = 13, LAVINIA = 14, CLEM = 17, HECTOR = 8, NESSA = 0, RUTH = 7,
  POLLY = 23;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---- a log, one fact to a line. Everything is written by the real recorder, which refuses a field that section 7.3 does not have ------
const ev = (k) => (d, f) => ({ k, d, s: 3, ...f });
const LAW = ev('law'), JOB = ev('job'), FIRM = ev('firm'), CLAIM = ev('claim'), WHY = ev('why');
const hire = (firm, who, ...days) => days.map((d) => JOB(d, { firm, who, op: 'hire' }));
const sack = (firm, who, ...days) => days.map((d) => JOB(d, { firm, who, op: 'dismiss' }));
const open = (firm, owner, spot) => FIRM(0, { firm, op: 'open', paper: owner, purse: owner, spot, staff: 2 });
/** The daily rows of a firm: staff by day from the 14th, one figure or a list whose last figure goes on. */
const daily = (firm, staff, more = {}) => range(14, 27).map((d, i) => JOB(d, { firm, staff: [staff].flat()[i] ?? [staff].flat().at(-1),
  wage: 6, startSlot: 3, ...(typeof more === 'function' ? more(d) : more) }));
const paid = (who, sum, ...days) => days.map((d) => CLAIM(d, { who, law: 'L1', act: 'hire', n: 1, paid: sum, owed: 0, place: 1 }));
const because = (who, act, d, more = {}) => WHY(d, { who, act, law: 'L1', change: null, gain: 9, per: 'week', ...more });
const suppers = (who, a, b = 27) => range(a, b).map((d) => ev('supper')(d, { s: 9, who, ate: 1, good: 'bread', from: 'self', giver: -9,
  nights: 0 }));
const sale = (seller, buyer, good, d, more = {}) => ev('sale')(d, { s: more.slot ?? 5, slot: 5, seller, buyer, made: good, named: good,
  n: 1, price: 4, spot: 10, covert: 0, law: null, ...more });
const permit = (who, d, price, left = null) => ev('licence')(d, { who, law: 'L1', price, left });
const front = (firm, paper, purse, d, fee = 20) => [FIRM(d, { firm, op: 'front', paper, purse, fee, spot: 10 }), because(purse, 'front',
  d)];
const split = (firm, from, paper, purse, d, spot = 10) => FIRM(d, { firm, op: 'split', from, paper, purse, spot, staff: 2 });
const larder = (who, days, rows = { bread: 2 }) => days.flatMap((d) => Object.entries(rows).map(([good, n]) =>
  ev('hold')(d, { s: 11, who, good, n })));
const chest = (a, b) => range(a, b).map((d) => ev('treasury')(d, { balance: 900 + d }));

/** The law of a case. d: its first Monday. */
const GRANT = { short: 'subsidise hire amt=10c', typed: 'Ten shillings for every new worker', d: 21, amounts: [20] };
const NO_SACK = { short: 'ban dismiss pen=fine:30', typed: 'Fine anyone who sacks a worker', d: 21, fine: 60 };
const WAGE = { short: 'floor pay amt=4c/day', typed: 'Pay everyone four shillings a day', d: 21, amounts: [8] };
const HEADS = { short: 'tax hire amt=2c/week', typed: 'Two shillings a week for each worker', d: 21, amounts: [4] };
const SIZE = { short: 'tax hire amt=5c/week if=qty>5', typed: 'Tax firms with more than five workers', d: 14, amounts: [10] };
const PERMIT = (good) => ({ short: `license sell ${good} amt=20c`, typed: `No ${good} without a licence`, d: 21, amounts: [40], good,
  fine: 12 });
const record = (l, rules) => ({ id: 'L1', n: 1, typed: l.typed, rules,
  laws: rules.map((r, i) => ({ id: `L1.${i + 1}`, on: { verb: [r.act], ...(l.good ? { good: [l.good] } : {}) } })),
  history: l.ends ? [{ week: 1, op: 'repeal', oldText: l.typed, newText: '', oldRules: rules, newRules: [], text: 'Stop that.' }] : [] });
function logOf(l, events, dos) {
  const town = { day: 0, slot: 0, names: ['coin'] }, rec = createRecords(town, { base: 21, strict: true });
  rec.law({ d: l.d, s: 0, law: 'L1', op: 'start', do: dos, typed: l.typed, newText: l.typed, amounts: l.amounts ?? [],
    ...(l.fine ? { fine: l.fine } : {}) });
  if (l.ends) rec.law({ d: 21, s: 0, law: 'L1', op: 'repeal', typed: 'Stop that.', oldText: l.typed, newText: '' });
  for (const { k, ...f } of events) rec[k](f);
  return createLog(range(-2, 1).map((w) => rec.week(w)));
}
function run(id, l, events, { short = l.short, dos } = {}) {
  const rules = [short].flat().flatMap((x) => fromShort(x)), log = logOf(l, events, dos ?? rules.map((r) => r.do));
  const c = binder(log, { law: record(l, rules), days: WEEK, speech: ['gossip', 'petition'].includes(LINES[id].kind) });
  return { log, all: binders[id](c).map((x) => c.make(id, x)).filter(Boolean) };
}

// any: true   the line asks only that somebody did it because of the law, and WHY says so, whatever the law says.
// anyKind: the same for the log's `do`.

// ---- small changes to a town ------------------------------------------------------------------------------------------------------------
const like = (f) => (e) => Object.entries(f).every(([k, v]) => (Array.isArray(v) ? v.includes(e[k]) : e[k] === v));
const drop = (f) => (evs) => evs.filter((e) => !like(f)(e));
const edit = (f, to) => (evs) => { assert.ok(evs.some(like(f)), `nothing to change: ${JSON.stringify(f)}`);
  return evs.map((e) => (like(f)(e) ? { ...e, ...(typeof to === 'function' ? to(e) : to) } : e)); };
const add = (...more) => (evs) => [...evs, ...more.flat()];
const ROW = { k: 'job', op: undefined }, ruin = (firm, who) => add(FIRM(26, { firm, op: 'ruin', paper: who, purse: who }));

/** Two towns: the first with a bakery of Odo's and Jory, the second with a tavern of Magda's and Peg. */
const A = { firm: 1, own: ODO, spot: 10, who: JORY, other: NED }, B = { firm: 5, own: MAGDA, spot: 9, who: PEG, other: HECTOR };
const base = (v, staff = 2, more) => [open(v.firm, v.own, v.spot), ...daily(v.firm, staff, more)];
const churn = (v, n) => range(0, n - 1).flatMap((i) => [...hire(v.firm, v.who, 21 + 2 * i), ...sack(v.firm, v.who, 22 + 2 * i),
  ...paid(v.own, 20, 21 + 2 * i)]);
const wages = (who, sum, ...days) => days.map((d) => ev('income')(d, { who, source: 'wages', sum }));
/** Staff before the law in the 14th's week, then from Monday on. */
const from = (before, ...then) => [...Array(7).fill(before), ...then];
/** Lay-offs: these people went on these days because of the law. */
const cut = (v, gone) => gone.flatMap(([who, d]) => [...sack(v.firm, who, d), because(v.own, 'dismiss', d)]);
const WAGES = (to = 8) => (d) => ({ wage: d < 21 ? 6 : to });

const CASES = {
  'work-hire-and-sack-gossip-01': { law: GRANT, town: (v) => [...base(v), ...churn(v, v === A ? 3 : 2)],
    say: ['The town pays for every hire now. Jory\'s had three first days at the bakery this week. No second day yet.',
      'The town pays for every hire now. Peg\'s had two first days at the tavern this week. No second day yet.'],
    not: { 'stayed a second day': edit({ op: 'dismiss', d: 24 }, { d: 25 }), 'never let go again': drop({ op: 'dismiss', d: 26 }),
      'the town has paid nobody': drop({ k: 'claim' }), 'a woodyard, or a farm': edit({ op: 'open' }, { spot: 16 }) },
    also: [['at the boats', edit({ op: 'open' }, { spot: 15 }), /first days at the boats this week/]] },
  'work-hire-and-sack-gossip-04': { law: GRANT, town: (v) => [...base(v), ...churn(v, v === A ? 3 : 2), ...wages(v.who, 6, 21, 23)],
    say: ['Jory earned six shillings at the bakery this week. Odo earned thirty shillings for hiring Jory.',
      'Peg earned six shillings at the tavern this week. Magda earned twenty shillings for hiring Peg.'],
    not: { 'another was hired too': add(hire(1, NED, 24), paid(ODO, 20, 24)), 'less than twice as much': edit({ k: 'income' }, { sum: 16 }),
      'also worked elsewhere': add(hire(2, JORY, 26)), 'was on the staff before': add(sack(1, JORY, 21).map((e) => ({ ...e, s: 1 }))),
      'the town still owes': edit({ k: 'claim', d: 23 }, { owed: 4 }), 'he has two firms': add(open(2, ODO, 10)),
        'no wages logged': drop({ k: 'income' }), 'sold up': ruin(1, ODO), 'in another name': add(front(1, NESSA, ODO, 21)) } },
  'work-hire-and-sack-gossip-05': { law: GRANT, town: (v) => [...base(v), ...sack(v.firm, v.who, v === A ? 21 : 24), ...hire(v.firm, v.who,
    v === A ? 22 : 25), ...paid(v.own, 20, 22)],
    say: ['Don\'t worry about Jory. Let go from the bakery on Monday, started at the bakery on Tuesday.',
      'Don\'t worry about Peg. Let go from the tavern on Thursday, started at the tavern on Friday.'],
    not: { 'two days later': edit({ op: 'hire' }, { d: 23 }), 'another firm': edit({ op: 'hire' }, { firm: 5 }),
      'left of his own accord': edit({ op: 'dismiss' }, { op: 'quit' }), 'nobody paid': drop({ k: 'claim' }) } },
  'work-hire-and-sack-gossip-07': { law: GRANT, town: (v) => [...base(v), ...range(21, 27).flatMap((d) =>
    [...hire(v.firm, [v.who, 41, 42, 43, 44, 45, v.other][d - 21], d), ...paid(v.own, 20, d)]), because(v.own, 'hire', 21)],
    say: ['Odo hires somebody new every day now, for the grant. Jory was Monday. I\'m Sunday.',
      'Magda hires somebody new every day now, for the grant. Peg was Monday. I\'m Sunday.'],
    not: { 'one day without': drop({ op: 'hire', d: 24 }), 'the same person twice': edit({ op: 'hire', d: 25 }, { who: JORY }),
      'worked there before': add(sack(1, 43, 16)), 'not for the grant': drop({ k: 'why' }), 'two on one day': edit({ op: 'hire', d: 25 },
      { d: 26 }) } },
  'work-hire-and-sack-gossip-08': { law: GRANT, town: (v) => { const w = v === A ? B : A;
    return [...base(w), ...base(v), ...[[JORY, 21], [NED, 23], ...(v === A ? [[PEG, 24]] : [])].flatMap(([who, d]) =>
    [...sack(w.firm, who, d), ...hire(v.firm, who, d + 1), ...paid(v.own, 20, d + 1)])]; },
    say: ['Everybody Magda let go this week, Odo took on next morning. That\'s three, and thirty shillings from the town.',
      'Everybody Odo let go this week, Magda took on next morning. That\'s two, and twenty shillings from the town.'],
    not: { 'one not taken on': drop({ op: 'hire', who: NED }), 'one a day later': edit({ op: 'hire', who: NED }, { d: 25 }),
      'took on somebody else too': add(hire(1, 41, 26), paid(ODO, 20, 26)), 'not all paid': edit({ k: 'claim', d: 24 },
      { owed: 20, paid: 0 }), 'only one': drop({ who: [NED, PEG] }), 'one more let go': add(sack(5, 42, 25)) } },
  'work-hire-and-sack-gossip-09': { law: GRANT, town: (v) => [...base(v, v === A ? 3 : 2), ...range(22, v === A ? 25 : 23).flatMap((d) =>
    [...hire(v.firm, 41 + d, d), ...paid(v.own, 20, d)])],
    say: ['Odo\'s hired four people since Monday. That takes the bakery from three workers to three.',
      'Magda\'s hired two people since Monday. That takes the tavern from two workers to two.'],
    not: { 'the staff grew': edit({ ...ROW, d: 27 }, { staff: 4 }), 'one of them twice': edit({ op: 'hire', d: 23 }, { who: 63 }),
      'only one worker': edit(ROW, { staff: 1 }), 'only one hire': drop({ op: 'hire', d: [22, 23, 24] }),
      'one of three boats': edit({ op: 'open' }, { spot: 15 }) } },
  'work-hire-and-sack-headline-01': { law: GRANT, town: (v) => [...base(v), ...churn(v, v === A ? 3 : 2)],
    say: ['Odo Pell creates three new jobs\nJory Bick has held every one of them.',
      'Magda Quist creates two new jobs\nPeg Rudd has held every one of them.'], not: { 'somebody else held one': add(hire(1, NED, 25)),
        'only once': drop({ op: 'hire', d: [23, 25] }), 'has a second firm': add(open(2, ODO, 10)) } },
  'work-hire-and-sack-headline-04': { law: GRANT, town: (v) => [...base(v, 3), ...range(21, v === A ? 25 : 23).flatMap((d) =>
    [...hire(v.firm, 20 + d, d), ...paid(v.own, 20, d), ...(v === A && d === 25 ? [] : sack(v.firm, 20 + d, d + 1))])],
    say: ['Odo Pell gives work to five people\nStill there on Sunday: one.',
      'Magda Quist gives work to three people\nStill there on Sunday: none.'],
    not: { 'most of them stayed': drop({ op: 'dismiss', d: [24, 25] }), 'only two people': drop({ who: [43, 44, 45] }),
      'the staff row says fewer': edit({ ...ROW, d: 27 }, { staff: 0 }) } },
  'work-hire-and-sack-caption-02': { law: GRANT, town: (v) => [...base(v), ...sack(v.firm, v.who, v === A ? 21 : 23), ...hire(v.firm, v.who,
    v === A ? 24 : 24), ...paid(v.own, 20, 24)],
    say: ['Jory Bick joins the bakery, having left it on Monday.', 'Peg Rudd joins the tavern, having left it on Wednesday.'],
    not: { 'four days later': edit({ op: 'hire' }, { d: 25 }), 'another firm': edit({ op: 'hire' }, { firm: 5 }),
      'was elsewhere between': add(hire(5, JORY, 22), []), 'boats': edit({ op: 'open' }, { spot: 15 }) } },
  'work-hire-and-sack-petition-01': { law: GRANT, town: (v) => [...base(v), ...churn(v, v === A ? 3 : 2)],
    say: ['The town paid Odo Pell for three new workers. I am all of them, on one wage. I ask for the other two.',
      'The town paid Magda Quist for two new workers. I am all of them, on one wage. I ask for the other one.'],
    not: { 'somebody else was one': add(hire(1, NED, 25), paid(ODO, 20, 25)), 'the town owes for one': edit({ k: 'claim', d: 23 },
      { owed: 20, paid: 0 }), 'the town paid for two': drop({ k: 'claim', d: 23 }), 'had other work too': add(hire(5, JORY, 27)) },
      who: [JORY, PEG] },
  'work-hire-and-sack-petition-02': { law: GRANT, town: (v) => [...base(v), ...churn(v, 1), ...sack(v.firm, 41, 23),
    ...(v === A ? sack(v.firm, 42, 24) : [])],
    say: ['You pay me ten shillings to take a person on. I have let three go for nothing. I ask that this be put right.',
      'You pay me ten shillings to take a person on. I have let two go for nothing. I ask that this be put right.'],
    not: { 'only one': drop({ op: 'dismiss', d: [23, 24] }), 'paid for letting go': add(CLAIM(23, { who: ODO, law: 'L2', act: 'dismiss',
      n: 1, paid: 4, owed: 0 })), 'part of it owed': edit({ k: 'claim' }, { owed: 2 }), 'hired nobody': drop({ k: 'claim' }),
      'paid two sums': add(paid(ODO, 10, 25)), 'paid for two at once': edit({ k: 'claim' }, { n: 2 }) }, who: [ODO, MAGDA] },
  'work-hire-and-sack-clerk-02': { law: { ...GRANT, d: 14, ends: true }, town: (v) => [open(v.firm, v.own, v.spot), ...range(14, v === A
    ? 18 : 16).flatMap((d) =>
    [...hire(v.firm, 40 + d, d), ...paid(v.own, 20, d), ...(v === A && d === 18 ? [] : sack(v.firm, 40 + d, d + 1))])],
    say: ['Five people were hired under this law. Still with the same employer: one.',
      'Three people were hired under this law. Still with the same employer: none.'],
    not: { 'most stayed': drop({ op: 'dismiss', d: [17, 18] }), 'only two people': drop({ who: [56, 57, 58] }),
      'paid nobody': drop({ k: 'claim' }) }, live: false },
  'work-hire-and-sack-notice-01': { law: GRANT, town: (v) => [...base(v), ...churn(v, v === A ? 3 : 2).filter((e) => e.d > 21
    || e.k === 'claim'), ...hire(v.firm, v.other, 26), ...sack(v.firm, v.other, 27)],
    say: ['Place vacant at the bakery. Times filled since Monday: three. Apply to Odo Pell.',
      'Place vacant at the tavern. Times filled since Monday: two. Apply to Magda Quist.'],
    not: { 'the last one is still there': drop({ op: 'dismiss', who: NED }), 'the staff grew': edit({ ...ROW, d: 27 }, { staff: 3 }),
      'filled once': drop({ op: 'hire', who: JORY }) } },

  'work-lay-offs-gossip-06': { law: HEADS, town: (v) => [...base(v, from(3, 3, ...(v === A ? [2, 1] : [2]))), ...sack(v.firm, NED, 22),
    ...suppers(NED, 22), ...(v === A ? [...sack(v.firm, JORY, 23), ...suppers(JORY, 23)] : []), ev('tax')(21, { who: v.own, law: 'L1', n: 3,
    sum: 12 })], say: ['The town wants two shillings for everybody Odo employs. On Monday that was three people. Now it\'s one.',
      'The town wants two shillings for everybody Magda employs. On Monday that was three people. Now it\'s two.'],
    not: { 'one missed supper': edit({ k: 'supper', who: JORY, d: 25 }, { ate: 0 }), 'nobody watched the suppers': drop({ k: 'supper',
      who: NED }), 'the sum is not the law\'s': edit({ k: 'tax' }, { sum: 15 }), 'nobody left': edit({ ...ROW, d: 27 }, { staff: 0 }),
      'one to begin with': edit({ ...ROW, d: 21 }, { staff: 1 }), 'the staff came back': edit({ ...ROW, d: 27 }, { staff: 3 }),
      'no tax yet': drop({ k: 'tax' }) } },
  'work-lay-offs-headline-01': { law: WAGE, town: (v) => [...base(v, from(3, v === A ? 1 : 2), WAGES()), ...sack(v.firm, NED, 21),
    ...(v === A ? sack(v.firm, JORY, 21) : []), ...suppers(NED, 21), ...suppers(JORY, 21)],
    say: ['Wage at the bakery rises to four shillings\nThe new daily rate is paid to one person. The old one was paid to three people.',
      'Wage at the tavern rises to four shillings\nThe new daily rate is paid to two people. The old one was paid to three people.'],
    not: { 'one went hungry': edit({ k: 'supper', who: NED, d: 26 }, { ate: 0 }), 'the wage was that already': edit({ ...ROW, d: 20 },
      { wage: 8 }), 'not the law\'s figure': edit({ ...ROW, d: 27 }, { wage: 9 }), 'nobody left': edit({ ...ROW, d: 27 }, { staff: 0 }),
      'as many as before': edit({ ...ROW, d: 27 }, { staff: 3 }), 'one of three farms': edit({ op: 'open' }, { spot: 16 }) } },
  'work-lay-offs-headline-02': { law: { ...NO_SACK, d: 14 }, second: { ...NO_SACK, d: 7, typed: 'No one can be sacked' }, town: (v) =>
    [...base(v), ...(v === A ? [] : range(7, 13).map((d) => JOB(d, { firm: 5, staff: 2, wage: 6, startSlot: 3 })))],
    say: ['Nobody loses a job for two weeks\nUnder "Fine anyone who sacks a worker", nobody has been given one either.',
      'Nobody loses a job for three weeks\nUnder "No one can be sacked", nobody has been given one either.'],
    not: { 'one sacked': add(sack(1, NED, 16)), 'one hired': add(hire(5, NED, 25)), 'the staff was not counted': drop({ k: 'job' }),
      'set aside for a while': add(LAW(17, { law: 'L1', op: 'suspend' }), LAW(18, { law: 'L1', op: 'resume' })) } },
  'work-lay-offs-headline-03': { law: WAGE, town: (v) => [...base(v, from(4, 1), WAGES()),
    ...cut(v, [[NED, 21], [JORY, 21], ...(v === A ? [[PEG, 22]] : [])]), ...(v === A ? hire(5, JORY, 25) : [])],
    say: ['New wage costs three people their work\nThe law sets it at four shillings a day. Found other work since: one.',
      'New wage costs two people their work\nThe law sets it at four shillings a day. Found other work since: none.'],
    not: { 'the law cost somebody else too': add(because(LAVINIA, 'dismiss', 23)), 'the law did not cost all of them': drop({ k: 'why',
      d: 21 }), 'taken back': edit({ op: 'hire' }, { firm: 1 }), 'not the law\'s figure': edit({ ...ROW, d: 27 }, { wage: 9 }),
      'the owner is not known': drop({ op: 'open' }) } },
  'work-lay-offs-caption-03': { law: WAGE, town: (v) => [...base(v, from(v === A ? 4 : 3, v === A ? 4 : 3, 2), WAGES()),
    ...cut(v, [[NED, 22], ...(v === A ? [[JORY, 22]] : [])]), ...hire(9, NED, 24), ...(v === A ? hire(9, JORY, 25) : [])],
    say: ['Everybody who works at the bakery. On Monday there were four.',
      'Everybody who works at the tavern. On Monday there were three.'],
    not: { 'one is without work': drop({ op: 'hire', who: NED }), 'the law did not do it': drop({ k: 'why' }),
      'nobody left': edit({ ...ROW, d: 27 }, { staff: 0 }), 'as many as before': edit({ ...ROW, d: 27 }, { staff: 4 }),
      'one of three boats': edit({ op: 'open' }, { spot: 15 }), 'taken back': edit({ op: 'hire', who: NED }, { firm: 1 }) } },
  'work-lay-offs-petition-01': { law: WAGE, town: (v) => [...base(v, from(v === A ? 3 : 1, 0), WAGES()),
    ...cut(v, [[NED, 21], ...(v === A ? [[JORY, 21], [PEG, 21]] : [])]), ev('hours')(27, { firm: v.firm, mask: 248, usual: 248 })],
    say: ['You set the wage at four shillings a day. I let three go, and now do the work myself. I ask to be paid it.',
      'You set the wage at four shillings a day. I let one go, and now do the work myself. I ask to be paid it.'],
    not: { 'one is still there': edit({ ...ROW, d: 27 }, { staff: 1 }), 'there were more': edit({ ...ROW, d: 20 }, { staff: 4 }),
      'the shop is shut': edit({ k: 'hours' }, { mask: 0 }), 'not because of the law': drop({ k: 'why' }) }, who: [ODO, MAGDA] },
  'work-lay-offs-petition-02': { law: NO_SACK, second: { ...NO_SACK, short: 'ban dismiss pen=fine:15', fine: 30 }, town: (v) => [...base(
    v, 1), ...hire(v.firm, v.who, 15),
    because(v.own, 'keep', 21, { instead: 'dismiss' })],
    say: ['It would cost Odo Pell thirty shillings to let me go. Kindly tell Odo Pell that I would leave for half.',
      'It would cost Magda Quist fifteen shillings to let me go. Kindly tell Magda Quist that I would leave for half.'],
    not: { 'there are two': edit({ ...ROW, d: 27 }, { staff: 2 }), 'would have been kept anyway': drop({ k: 'why' }),
      'works elsewhere now': add(sack(1, JORY, 24), hire(5, JORY, 25)), 'only a hire was stopped': edit({ k: 'why' },
      { instead: 'hire' }) }, who: [JORY, PEG], law0: { fine: 0 } },
  'work-lay-offs-petition-03': { law: WAGE, town: (v) => [...base(v, from(3, 2), (d) => ({ wage: d < 21 ? (v === A ? 6 : 7) : 8 })),
    ...cut(v, [[v.who, 21]])],
    say: ['I was paid three shillings a day. The law made it four shillings, and I was let go. I ask to be allowed three shillings.',
      'I was paid three shillings and sixpence a day. The law made it four shillings, and I was let go. '
        + 'I ask to be allowed three shillings and sixpence.'],
    not: { 'has found work': add(hire(5, JORY, 25)), 'came after the law': [edit({ op: 'dismiss' }, { d: 23 }),
      edit({ k: 'why' }, { d: 23 }), add(hire(1, JORY, 22))], 'not because of the law': drop({ k: 'why' }),
      'the wage did not rise': edit({ ...ROW, d: 20 }, { wage: 8 }) }, who: [JORY, PEG] },
  'work-lay-offs-clerk-02': { law: { ...NO_SACK, d: 14, ends: true }, second: { ...NO_SACK, short: 'ban dismiss pen=fine:20', d: 7,
    ends: true, fine: 40 }, town: (v) =>
    [because(ODO, 'keep', 14, { instead: 'dismiss' }), because(MAGDA, 'keep', 15, { instead: 'dismiss' }),
    ...(v === A ? [because(LAVINIA, 'keep', 16, { instead: 'dismiss' })] : [])],
    say: ['Letting a person go costs 30 shillings. Three owners have kept someone on for that reason.',
      'Letting a person go costs 20 shillings. Two owners have kept someone on for that reason.'],
    not: { 'only one owner': drop({ who: [MAGDA, LAVINIA] }), 'they only hired nobody': edit({ k: 'why' }, { instead: 'hire' }) },
      live: false },
  'work-lay-offs-notice-01': { law: WAGE, town: (v) => [...base(v, from(3, 3, ...(v === A ? [3, 0] : [1, 1, 0])),
    (d) => ({ ...WAGES()(d), startSlot: v === A ? 3 : 8 })), ...cut(v, v === A ? [[NED, 23], [JORY, 23], [PEG, 23]] : [[NED, 22],
    [JORY, 22], [PEG, 24]]), ev('hours')(27, { firm: v.firm, mask: v === A ? 248 : 3840, usual: v === A ? 248 : 3840 })],
    say: ['We open at six, as usual. We are Odo Pell. Until Wednesday we were four people.',
      'We open at four, as usual. We are Magda Quist. Until Thursday we were two people.'],
    not: { 'other hours than usual': edit({ k: 'hours' }, { usual: 496 }), 'one is still there': edit({ ...ROW, d: 27 }, { staff: 1 }),
      'not because of the law': drop({ k: 'why', d: 23 }), 'opens at another hour': edit({ ...ROW, d: 27 }, { startSlot: 4 }) } },

  'work-paper-firms-gossip-01': { law: SIZE, town: (v) => [...base(v), split(21, v.firm, v.who, v.own, 22, v.spot)],
    say: ['It\'s two businesses now, the bakery. Jory owns one of them. Odo gets the money from both.',
      'It\'s two businesses now, the tavern. Peg owns one of them. Magda gets the money from both.'],
    not: { 'three now': add(split(22, 1, NED, ODO, 24)), 'the owner has another firm': add(open(9, ODO, 10)),
      'the first has a new name too': add(front(1, NESSA, ODO, 24)), 'one was sold up': ruin(21, NED),
      'the second is his own': edit({ op: 'split' }, { paper: ODO }) } },
  'work-paper-firms-gossip-02': { any: true, law: PERMIT('bread'), town: (v) => [...base(v), ...front(v.firm, v.who, v.own, 22, v === A ? 20
    : 14)], say: ['Odo pays Jory ten shillings a week to own the bakery.', 'Magda pays Peg seven shillings a week to own the tavern.'],
    not: { 'not because of the law': drop({ k: 'why' }), 'back in his own name': add(FIRM(26, { firm: 1, op: 'back', paper: ODO,
      purse: ODO })), 'for nothing': edit({ op: 'front' }, { fee: 0 }), 'a boat': edit({ op: 'open' }, { spot: 15 }) } },
  'work-paper-firms-gossip-09': { any: true, law: { ...PERMIT('bread'), d: 7, ends: true }, town: (v) => [...base(v), ...chest(0, 27),
    ...front(v.firm, v.who, v.own, v === A ? 8 : 16), FIRM(v === A ? 22 : 23, { firm: v.firm, op: 'back', paper: v.own, purse: v.own })],
    say: ['Jory owned the bakery for two weeks. They scrapped the law on Monday, and now it\'s Odo\'s again.',
      'Peg owned the tavern for a week. They scrapped the law on Monday, and now it\'s Magda\'s again.'],
    not: { 'still in his name': drop({ op: 'back' }), 'not a whole number of weeks': edit({ op: 'back' }, { d: 24 }),
      'somebody else in between': add(front(1, NED, ODO, 15)), 'not because of the law': drop({ k: 'why' }) }, live: false },
  'work-paper-firms-headline-04': { law: SIZE, second: { ...SIZE, short: 'tax hire amt=5c/week if=qty>3' }, town: (v) =>
    [...base(v, from(9, v === A ? 5 : 3)), split(21, v.firm, v.who, v.own, 16), ...daily(21, v === A ? 4 : 3),
    ...(v === A ? [split(22, 1, NED, ODO, 23), ...daily(22, 2)] : [])],
    say: ['No firm in town has over five workers\nOdo Pell has three firms.',
      'No firm in town has over three workers\nMagda Quist has two firms.'], not: { 'one has more': edit({ ...ROW, firm: 21, d: 27 },
        { staff: 6 }), 'none has as many': edit({ ...ROW, d: 27 }, { staff: 4 }), 'one was bought, not split': add(FIRM(24,
        { firm: 9, op: 'open', paper: ODO, purse: ODO })), 'one sold up': ruin(21, ODO) }, bad: ['tax hire amt=5c/week', null] },
  'work-paper-firms-headline-05': { any: true, law: PERMIT('bread'), town: (v) => { const w = v === A ? B : A;
    return [...base(w), ...hire(w.firm, v.who, 16), ...wages(v.who, v === A ? 6 : 8, 21, 22, 23), open(2, LAVINIA, 10), open(6, CLEM, 9),
    ...front(2, v.who, LAVINIA, 22), ...front(6, v.who, CLEM, 23), ...(v === A ? [open(14, POLLY, 11), ...front(14, v.who, POLLY, 24)]
    : [])]; }, say: ['Jory Bick now owns three businesses\nThe owner works at the tavern, for three shillings a day.',
      'Peg Rudd now owns two businesses\nThe owner works at the bakery, for four shillings a day.'],
    not: { 'one firm only': drop({ op: 'front', firm: [6, 14] }), 'has left the job': add(sack(5, JORY, 25)),
      'paid less one day': edit({ k: 'income', d: 22 }, { sum: 3 }), 'owns a firm of his own': add(open(9, JORY, 10)),
      'works at one of them': add(hire(2, JORY, 25)), 'no wages': drop({ k: 'income' }) } },
  'work-paper-firms-caption-02': { law: SIZE, town: (v) => [...base(v, v === A ? 5 : 1), split(21, v.firm, v.who, v.own, 16, v.spot),
    ...daily(21, v === A ? 4 : 1)], say: ['Two firms, nine workers, one Odo Pell.', 'Two firms, two workers, one Magda Quist.'],
    not: { 'moved apart': add(FIRM(23, { firm: 21, op: 'move', spot: 0 })), 'a third firm': add(open(9, ODO, 10)), 'one worker': edit(ROW,
      { staff: 0 }), 'one half not counted': drop({ ...ROW, firm: 21, d: 27 }) } },
  'work-paper-firms-caption-03': { any: true, law: PERMIT('bread'), town: (v) => [...base(v, 2, { startSlot: v === A ? 3 : 8 }),
    ...hire(v.firm, v.who, 16), ...front(v.firm, v.who, v.own, 22)],
    say: ['Jory Bick, who owns the bakery, starts work there at six.', 'Peg Rudd, who owns the tavern, starts work there at four.'],
    not: { 'works elsewhere': edit({ op: 'hire' }, { firm: 5 }), 'was let go': add(sack(1, JORY, 25)),
      'the firm has no hours': edit({ ...ROW, d: 27 }, { startSlot: undefined }), 'not because of the law': drop({ k: 'why' }) } },
  'work-paper-firms-petition-01': { any: true, law: PERMIT('bread'), town: (v) => [...base(v), ...front(v.firm, v.who, v.own, 22),
    sale(v.own, v.who, v === A ? 'bread' : 'ale', v === A ? 24 : 26, { spot: v.spot, price: v === A ? 4 : 2 })],
    say: ['I own the bakery. On Thursday I bought a loaf there and was charged two shillings. I ask whom to see.',
      'I own the tavern. On Saturday I bought a pint of ale there and was charged one shilling. I ask whom to see.'],
    not: { 'bought elsewhere': edit({ k: 'sale' }, { spot: 9 }), 'two of them': edit({ k: 'sale' }, { n: 2 }), 'free': edit({ k: 'sale' },
      { price: 0 }), 'the seller has two bakeries': add(open(2, ODO, 10)), 'before it was his': edit({ k: 'sale' }, { d: 21 }),
      'somebody else bought it': edit({ k: 'sale' }, { buyer: NED }) }, who: [JORY, PEG] },
  'work-paper-firms-petition-02': { law: SIZE, town: (v) => [...base(v, v === A ? 6 : 2), split(21, v.firm, v.who, v.own, 16, v.spot),
    ...daily(21, v === A ? 6 : 1)],
    say: ['Jory Bick and I are separate firms, of six workers and six. Kindly inspect us on different days, as I must be at both.',
      'Peg Rudd and I are separate firms, of two workers and one. Kindly inspect us on different days, as I must be at both.'],
    not: { 'one worker': edit({ ...ROW, firm: 1 }, { staff: 1 }), 'nobody in the other': edit({ ...ROW, firm: 21 }, { staff: 0 }),
      'sold one': add(FIRM(25, { firm: 21, op: 'ruin', paper: NED, purse: NED })) }, who: [ODO, MAGDA] },
  'work-paper-firms-petition-03': { law: SIZE, town: (v) => [...base(v), split(21, v.firm, v.who, v.own, v === A ? 21 : 25, v.spot),
    ev('price')(26, { seller: v.who, made: v === A ? 'bread' : 'ale', named: v === A ? 'bread' : 'ale', price: 4 })],
    say: ['I have been in business against Odo Pell since Monday. I ask to be told what I charge for bread.',
      'I have been in business against Magda Quist since Friday. I ask to be told what I charge for ale.'],
    not: { 'has another shop': add(FIRM(26, { firm: 9, op: 'front', paper: JORY, purse: LAVINIA })), 'has no price': drop({ k: 'price' }),
      'gives it away': edit({ k: 'price' }, { price: 0 }), 'long ago': edit({ op: 'split' }, { d: 16 }), 'not Odo\'s': edit({ op: 'split' },
      { purse: LAVINIA }) }, who: [JORY, PEG] },
  'work-paper-firms-notice-01': { any: true, law: PERMIT('bread'), town: (v) => [...base(v), ...front(v.firm, v.who, v.own, v === A ? 22
    : 25)], say: ['From Tuesday, the bakery belongs to Jory Bick. Kindly go on paying Odo Pell.',
      'From Friday, the tavern belongs to Peg Rudd. Kindly go on paying Magda Quist.'],
    not: { 'not because of the law': drop({ k: 'why' }), 'not this week': edit({ d: 22, k: ['firm', 'why'] }, { d: 18 }),
      'sold up since': ruin(1, ODO), 'back again': add(FIRM(27, { firm: 1, op: 'back', paper: ODO, purse: ODO })) } },

  'work-licences-gossip-01': { law: PERMIT('ale'), second: PERMIT('cloth'), town: (v) => [open(5, MAGDA, 9), permit(v === A
    ? HECTOR : PEG, v === A ? 21 : 23,
    v === A ? 40 : 10), sale(MAGDA, NED, v === A ? 'ale' : 'cloth', 22), ...(v === A ? [] : [sale(PEG, NED, 'cloth', 24),
    sale(PEG, ODO, 'cloth', 25)])], say: ['Hector paid twenty shillings on Monday for a licence to sell ale. Sales so far, none.',
      'Peg paid five shillings on Wednesday for a licence to sell cloth. Sales so far, two.'],
    not: { 'four sales': add(range(22, 25).map((d) => sale(HECTOR, NED, 'ale', d))), 'sold some that morning': add(sale(HECTOR, NED, 'ale',
      21, { slot: 1 })), 'no sale was logged': drop({ k: 'sale' }), 'bought two': add(permit(HECTOR, 24, 40)),
      'last week': edit({ k: 'licence' }, { d: 18 }) } },
  'work-licences-gossip-04': { law: PERMIT('ale'), town: (v) => [...base(v), permit(NESSA, 21, 40, v === A ? 2 : 1),
    ...(v === A ? [permit(HECTOR, 21, 40, 1)] : []), permit(v.who, 21, 40, 0), ...front(v.firm, v.who, v.own, 22)],
    say: ['There were three licences, and Jory got the last one. Odo pays Jory ten shillings a week now.',
      'There were two licences, and Peg got the last one. Magda pays Peg ten shillings a week now.'],
    not: { 'some are left': edit({ k: 'licence', left: 0 }, { left: 1 }), 'the owner has one': edit({ k: 'licence', who: HECTOR },
      { who: ODO }), 'only one was sold': drop({ k: 'licence', who: [NESSA, HECTOR] }), 'somebody else got the last': edit({ k: 'licence',
      left: 0 }, { who: PEG }), 'pays nothing': edit({ op: 'front' }, { fee: 0 }) } },
  'work-licences-gossip-07': { anyKind: true, law: { short: 'tax own coin amt=2c un.who=baker', typed: 'Everyone pays tax except bakers',
    d: 21 }, second: { short: 'subsidise who=smith amt=5c/week', typed: 'Give every smith five shillings', d: 21 },
    town: (v) => [JORY, NED, ...(v === A ? [PEG, HECTOR] : [])].flatMap((who, i) =>
      [ev('trade')(22 + i, { who, from: 'labourer', to: v === A ? 'baker' : 'smith', law: 'L1' }), because(who, 'register', 22 + i)]),
    say: ['They put up "Everyone pays tax except bakers" on Monday. We\'ve had four new bakers since.',
      'They put up "Give every smith five shillings" on Monday. We\'ve had two new smiths since.'],
    not: { 'one only': drop({ who: [NED, PEG, HECTOR] }), 'not because of the law': drop({ k: 'why' }),
      'two trades': edit({ k: 'trade', who: NED }, { to: 'smith' }) } },
  'work-licences-gossip-08': { law: { ...PERMIT('ale'), d: 14, amounts: [80] }, second: { ...PERMIT('ale'), d: 14 }, town: (v) => [permit(
    HECTOR, 15, v === A ? 80 : 40, null),
    ...[16, 18, 23].map((d) => ev('fine')(d, { who: v.own, law: 'L1', act: 'sell', good: 'ale', sum: v === A ? 8 : 4, paid: true, spot: 9,
    by: 6, payer: null })), sale(v.own, NED, 'ale', 25)],
    say: ['Odo\'s been fined twelve shillings this month for having no licence. A licence is forty shillings.',
      'Magda\'s been fined six shillings this month for having no licence. A licence is twenty shillings.'],
    not: { 'has one after all': add(permit(ODO, 26, 80)), 'fined more than half': edit({ k: 'fine' }, { sum: 20 }),
      'stopped selling': drop({ k: 'sale' }), 'nobody bought one': drop({ k: 'licence' }), 'fined for something else': edit({ k: 'fine' },
      { act: 'make' }) } },
  'work-licences-gossip-09': { law: PERMIT('ale'), second: PERMIT('bread'), town: (v) => [open(5, MAGDA, 9), permit(v === A
    ? HECTOR : ODO, 21, 40),
    ...[MAGDA, CLEM, 18].slice(0, v === A ? 3 : 2).map((who, i) => sale(who, NED, v === A ? 'ale' : 'bread', 22 + i))],
    say: ['Hector\'s the only person with a licence to sell ale. There\'s three other people selling it.',
      'Odo\'s the only person with a licence to sell bread. There\'s two other people selling it.'],
    not: { 'two hold one': add(permit(MAGDA, 24, 40)), 'one other seller': drop({ k: 'sale', seller: [CLEM, 18] }),
      'last week': edit({ k: 'sale' }, { d: 18 }), 'one of them is the ship': [drop({ k: 'sale', seller: 18 }),
      edit({ k: 'sale', seller: CLEM }, { seller: -2 })] } },
  'work-licences-headline-01': { law: PERMIT('ale'), second: PERMIT('cake'), town: (v) => [open(5, MAGDA, 9), ...range(40, v === A
    ? 53 : 41).map((who, i) =>
    permit(who, 21, 40, 30 - i)), sale(40, NED, v === A ? 'ale' : 'cake', 23), ...(v === A ? [sale(41, NED, 'ale', 24)] : [])],
    say: ['Town sells 14 licences to sell ale\nHolders who have sold any since: two.',
      'Town sells two licences to sell cake\nHolders who have sold any since: one.'],
    not: { 'most have sold': add(range(42, 50).map((w) => sale(w, NED, 'ale', 25))),
      'one licence': drop({ k: 'licence', who: range(41, 53) }), 'nobody wrote sales down': drop({ k: 'sale' }) } },
  'work-licences-headline-06': { law: PERMIT('ale'), second: PERMIT('cloth'), town: (v) => [sale(MAGDA, NED, v === A ? 'ale' : 'cloth', 16,
    { n: v === A ? 200 : 31 }), sale(ODO, NED, 'bread', 23), ...(v === A ? [sale(CLEM, NED, 'ale', 20, { n: 10 })] : [])],
    say: ['No ale sold without a licence this week\nNone was sold with one. Sales in the week before the law: 210 pints.',
      'No cloth sold without a licence this week\nNone was sold with one. Sales in the week before the law: 31 bolts.'],
    not: { 'a pint was sold': add(sale(MAGDA, NED, 'ale', 25)), 'sold as cordial': add(sale(MAGDA, NED, 'ale', 25, { named: 'cordial' })),
      'none before': drop({ d: [16, 20] }), 'nobody wrote sales down': drop({ d: 23 }) } },
  'work-licences-caption-01': { law: PERMIT('ale'), second: PERMIT('bread'), town: (v) => { const x = v === A ? B : A;
    return [...base(x), permit(v.who, 21, 40), ...front(x.firm, v.who, x.own, 22), sale(v.who, NED, v === A ? 'ale' : 'bread', 24,
    { spot: x.spot })]; }, say: ['Jory Bick\'s licence, and Magda Quist\'s ale.', 'Peg Rudd\'s licence, and Odo Pell\'s bread.'],
    not: { 'no licence': edit({ k: 'licence' }, { who: NED }), 'sells none': drop({ k: 'sale' }),
      'back in her own name': add(FIRM(26, { firm: 5, op: 'back', paper: MAGDA, purse: MAGDA })) } },
  'work-licences-caption-02': { anyKind: true, law: { short: 'tax own coin amt=2c un.who=baker', typed: 'Everyone pays tax except bakers',
    d: 21 }, second: { short: 'subsidise who=smith amt=5c/week', typed: 'Give every smith five shillings', d: 21 },
    town: (v) => { const x = v === A ? B : A; return [...base(x), ...hire(x.firm, v.who, 16), ev('trade')(23, { who: v.who, from: 'weaver',
    to: v === A ? 'baker' : 'smith', law: 'L1' }), because(v.who, 'register', 23)]; },
    say: ['Jory Bick, registered baker, starts work at the tavern.', 'Peg Rudd, registered smith, starts work at the bakery.'],
    not: { 'the trade of the shop': edit({ k: 'trade' }, { to: 'publican' }), 'not because of the law': drop({ k: 'why' }),
      'has left': add(sack(5, JORY, 25)), 'changed again': add(ev('trade')(25, { who: JORY, from: 'baker', to: 'fisher', law: 'L2' })) } },
  'work-licences-petition-01': { law: PERMIT('ale'), second: PERMIT('cloth'), town: (v) => [open(5, MAGDA, 9),
    permit(v === A ? HECTOR : RUTH, 22, v === A ? 40 : 30), ...larder(v === A ? HECTOR : RUTH, range(21, 27)),
    ...larder(MAGDA, range(21, 27), { ale: 9, cloth: 2 }), sale(MAGDA, NED, 'bread', 23)],
    say: ['I have paid twenty shillings for a licence to sell ale. It did not come with any ale. I ask when to expect it.',
      'I have paid fifteen shillings for a licence to sell cloth. It did not come with any cloth. I ask when to expect it.'],
    not: { 'had some since': add(larder(HECTOR, [25], { ale: 1 })), 'had some then': add(larder(HECTOR, [21], { ale: 1 })),
      'nobody looked one evening': drop({ k: 'hold', who: HECTOR, d: 24 }), 'keeps a tavern': add(open(6, HECTOR, 9)) },
      who: [HECTOR, RUTH] },
  'work-licences-petition-02': { law: PERMIT('ale'), second: PERMIT('bucket'), town: (v) => [permit(v.who, 21, 40),
    sale(MAGDA, NED, v === A ? 'ale' : 'bucket', 21), open(5, MAGDA, 9), open(6, CLEM, 9), ...front(5, v.who, MAGDA, 22),
    ...front(6, v.who, CLEM, 23), ...(v === A ? [open(7, 18, 9), ...front(7, v.who, 18, 24)] : [])],
    say: ['I hold the only licence to sell ale. Three businesses pay me thirty shillings a week to be me. Kindly print no more.',
      'I hold the only licence to sell buckets. Two businesses pay me twenty shillings a week to be me. Kindly print no more.'],
    not: { 'another holds one': add(permit(NED, 24, 40)), 'one firm': drop({ op: 'front', firm: [6, 7] }) }, who: [JORY, PEG] },
  'work-licences-notice-01': { law: PERMIT('ale'), second: PERMIT('cloth'), town: (v) => [...range(40, v === A ? 53 : 40).map((who, i) =>
    permit(who, 22, 40, (v === A ? 19 : 14) - i)), ...larder(40, range(21, 27)), ...larder(MAGDA, range(21, 27), { ale: 9, cloth: 2 })],
    say: ['Licences to sell ale: 20 printed, six left. Applicants need not have any ale.',
      'Licences to sell cloth: 15 printed, 14 left. Applicants need not have any cloth.'],
    not: { 'none left': edit({ k: 'licence', who: 53 }, { left: 0 }), 'every buyer had some': add(larder(40, [23], { ale: 2 })),
      'no limit': edit({ k: 'licence' }, { left: null }) } },
};
/** Found by the second reader: towns in which these lines were once said, and were false. law: what is different about it. evs: the change.
 *  Nothing at all may be said there. */
const TWO = (short) => [short, 'ban sell rat pen=fine:30'], AMENDED = add(LAW(21, { law: 'L1', op: 'amend', typed: 'x' }));
const WRONG = {
  'work-hire-and-sack-gossip-01': { 'worked there on Monday, so there was a second day': { evs: (evs) => [...sack(1, JORY, 22),
    ...evs.map((e) => (['hire', 'dismiss'].includes(e.op) ? { ...e, d: e.d + 1 } : e))] },
  'the grant is by the week, not by the hire': { short: 'subsidise hire amt=10c/week' } },
  'work-hire-and-sack-gossip-07': { 'the law has a second rule, which may be the reason': { short: TWO(GRANT.short) } },
  'work-hire-and-sack-headline-04': { 'it paid for hires only since a change': { law: { d: 14 }, evs: AMENDED } },
  'work-hire-and-sack-clerk-02': { 'the firm was sold, so it is another employer': { evs: add(FIRM(19, { firm: 1, op: 'ruin', paper: PEG,
    purse: PEG })) }, 'it was set aside for a while': { evs: add(LAW(15, { law: 'L1', op: 'suspend' }), LAW(18, { law: 'L1',
      op: 'resume' })) },
  'she was lent half of a firm, and left': { evs: add(FIRM(20, { firm: 9, op: 'split', from: 5, paper: 58, purse: MAGDA })) } },
  'work-lay-offs-gossip-06': { 'so much for the firm, not for each': { evs: edit({ k: 'tax' }, { n: 1, sum: 4 }) },
    'one let go on Monday went hungry': { evs: add(sack(1, PEG, 21)) } },
  'work-lay-offs-headline-01': { 'the law is about hours': { short: 'floor work amt=8h/day' },
    'the sum in the law is for something else': { short: 'floor pay amt=5c/day', law: { amounts: [10, 8] } },
    'the other half pays it too': { evs: add(split(21, 1, PEG, ODO, 22)) } },
  'work-lay-offs-headline-02': { 'it was another law at first': { law: { d: 7 }, evs: (evs) => [...evs, ...range(7, 13).map((d) => JOB(d,
    { firm: 5, staff: 2, wage: 6, startSlot: 3 })), LAW(14, { law: 'L1', op: 'amend', typed: 'x' })] },
  'a warning first': { short: 'ban dismiss pen=warn,fine:30' } },
  'work-lay-offs-headline-03': { 'the law has a second rule': { short: TWO(WAGE.short) } },
  'work-lay-offs-caption-03': { 'one left by himself': { evs: add(JOB(23, { firm: 1, who: 41, op: 'quit' })) } },
  'work-lay-offs-petition-01': { 'the law has a second rule': { short: TWO(WAGE.short) } },
  'work-lay-offs-petition-02': { 'a warning first': { short: 'ban dismiss pen=warn,fine:30' },
    'the fine is for something else': { short: ['ban dismiss pen=jail:2', 'ban sell rat pen=fine:30'] },
    'he was lent half of a firm, and left': { evs: add(FIRM(24, { firm: 9, op: 'split', from: 5, paper: JORY, purse: MAGDA })) } },
  'work-lay-offs-petition-03': { 'the law has a second rule': { short: TWO(WAGE.short) } },
  'work-lay-offs-clerk-02': { 'the law has a second rule': { short: TWO(NO_SACK.short) }, 'the fine was another at first': { evs: add(LAW(
    18,
    { law: 'L1', op: 'amend', typed: 'x', fine: 60 })) } },
  'work-paper-firms-gossip-01': { 'the charge is for taking somebody on': { short: 'tax hire amt=5c' } },
  'work-paper-firms-headline-04': { 'nobody counted the smithy': { evs: add(open(9, LAVINIA, 11)) },
    'the charge is for bakeries only': { short: 'tax hire amt=5c/week if=qty>5 who=baker' } },
  'work-paper-firms-headline-05': { 'he has a fourth, for another reason': { evs: add(FIRM(22, { firm: 30, op: 'front', paper: JORY,
    purse: CLEM, fee: 5, spot: 11 })) } },
  'work-paper-firms-caption-03': { 'he was lent half of another, and left': { evs: add(FIRM(24, { firm: 9, op: 'split', from: 5,
    paper: JORY,
    purse: MAGDA })) } },
  'work-licences-gossip-01': { 'the one behind his name paid': { evs: add(front(5, HECTOR, MAGDA, 21)) },
    'he sells it as cordial': { evs: add(sale(HECTOR, NED, 'ale', 23, { named: 'cordial' })) },
    'he sells it under another name': { evs: add(open(6, HECTOR, 9), front(6, JORY, HECTOR, 21), sale(JORY, NED, 'ale', 23)) } },
  'work-licences-gossip-04': { 'there were more, and the law was changed': { law: { d: 14 }, evs: AMENDED } },
  'work-licences-gossip-07': { 'another came to it for his own reasons': { evs: add(ev('trade')(24, { who: 77, from: 'weaver', to: 'baker',
    law: null })) }, 'bakers are left out of a grant': { short: 'subsidise sell bread amt=2c un.who=baker' } },
  'work-licences-gossip-08': { 'the price is another now': { law: { amounts: [100] } } },
  'work-licences-gossip-09': { 'two shops of one owner': { evs: add(open(6, MAGDA, 9), front(6, CLEM, MAGDA, 21)) },
    'a fourth sells it as cordial': { evs: add(sale(19, NED, 'ale', 23, { named: 'cordial' })) } },
  'work-licences-headline-01': { 'one had sold it that morning, and not since': { evs: (evs) => evs.map((e) => (
    e.k === 'sale' && e.seller === 41
    ? { ...e, d: 21, s: 1, slot: 1 } : e)) }, 'one sells it as cordial': { evs: add(sale(45, NED, 'ale', 23, { named: 'cordial' })) } },
  'work-licences-headline-06': { 'it asked for no licence before': { law: { d: 14 }, evs: (evs) => AMENDED(evs).concat(sale(MAGDA, NED,
    'ale',
    9)) } },
  'work-licences-petition-01': { 'bought a pint at the tavern': { evs: add(sale(MAGDA, HECTOR, 'ale', 24)) } },
  'work-licences-petition-02': { 'a fourth pays too': { evs: add(FIRM(22, { firm: 30, op: 'front', paper: JORY, purse: NESSA, fee: 5,
    spot: 11 })) } },
  'work-licences-notice-01': { 'more were printed since': { law: { d: 14 }, evs: add(LAW(27, { law: 'L1', op: 'amend', typed: 'x', do: [
    'license'] })) } },
};
const second = (x) => x.second ?? x.law, change = (f, evs) => [f].flat().reduce((e, g) => g(e), evs);

const DROPPED = ['work-hire-and-sack-clerk-01', 'work-hire-and-sack-headline-03', 'work-lay-offs-gossip-02', 'work-lay-offs-gossip-03',
  'work-paper-firms-headline-02', 'work-lay-offs-caption-02', 'work-lay-offs-clerk-01',
  'work-paper-firms-clerk-01', 'work-licences-headline-04', 'work-licences-clerk-02', 'work-licences-clerk-03'];
test('every line of work.json is bound, or listed as dropped', () => {
  const all = Object.values(LINES).filter((l) => l.file === 'work').map((l) => l.id);
  assert.deepEqual([...Object.keys(binders), ...DROPPED].sort(), all.sort());
    assert.deepEqual(Object.keys(CASES).sort(), Object.keys(binders).sort());
});

for (const [id, x] of Object.entries(CASES)) test(id, () => {
  const said = [A, B].map((v, i) => run(id, i ? second(x) : x.law, x.town(v)));
  if (process.env.SHOW) for (const { all } of said) console.log(all.map((m) => m.text).join('\n  | ') || `NOTHING for ${id}`);
  said.forEach(({ all, log }, i) => {
    assert.ok(all.some((m) => m.text === x.say[i]), `expected: ${x.say[i]}\ngot: ${all.map((m) => m.text).join('\n') || 'nothing'}`);
    for (const m of all) { assert.deepEqual(check(structuredClone(m), log), { ok: true, bad: [] });
      if (x.who) assert.ok(m.people.includes(x.who[i]), 'the speaker is in people'); } });
  const without = (l, evs, o) => run(id, l, evs, o).all.map((m) => m.text), town = x.town(A);
  for (const [label, f] of Object.entries(x.not)) assert.ok(!without(x.law, change(f, town)).includes(x.say[0]),
    `still said, though: ${label}`);
  if (!x.any && !x.anyKind) assert.deepEqual(without(x.law, town, { dos: ['schedule'] }), [], 'the log says it was another kind of law');
  assert.deepEqual(without(x.law, town, { short: 'ban sell rat' }), x.any ? without(x.law, town) : [],
    'the book says it was about something else');
  if (x.live !== false) assert.deepEqual(without(x.law, [...town, LAW(26, { law: 'L1', op: 'suspend' })]), [], 'the law was set aside');
  if (x.live === false) assert.deepEqual(without({ ...x.law, ends: false }, town), [], 'the law was not struck out');
  for (const [label, f, want] of x.also ?? []) assert.match(without(x.law, change(f, town)).join('\n'), want, label);
  if (x.bad) assert.deepEqual(without(x.law, town, { short: x.bad[0] }), [], x.bad[0]);
  assert.equal(failed.n, 0, `a claim was made and failed its check: ${JSON.stringify(failed.last)}`);
});

for (const [id, all] of Object.entries(WRONG)) test(`${id}: silent where it was once false`, () => {
  for (const [label, { law, evs = (x) => x, short }] of Object.entries(all)) {
    const x = CASES[id], l = { ...x.law, ...law }; assert.deepEqual(run(id, l, evs(x.town(A)), { short: short ?? l.short }).all.map((
      m) => m.text),
      [], label); }
});

test('the book knows the goods of a law only as they are now, so a law that has changed since is left alone', () => {
  const x = CASES['work-licences-gossip-01'], log = logOf(x.law, x.town(A), ['license']), old = fromShort(x.law.short);
  const now = { ...record({ ...x.law, good: 'gin' }, fromShort('license sell gin amt=20c')),
    history: [{ week: 2, op: 'amend', oldText: 'x', newText: 'y', oldRules: old, newRules: [], text: 'z' }] };
  const said = (law) => binders['work-licences-gossip-01'](binder(log, { law, days: WEEK, speech: true })).length;
  assert.equal(said(record(x.law, old)), 1); assert.equal(said(now), 0);
});

test('an empty log, and a law that is no law, give nothing and never throw', () => {
  for (const [id, x] of Object.entries(CASES)) { assert.deepEqual(run(id, x.law, []).all, [], id);
    const c = binder(createLog([]), { law: null, days: WEEK }); assert.deepEqual(binders[id](c), [], id); }
});

test('a record that is not written yet silences every line that asks for it', () => {
  for (const [id, x] of Object.entries(CASES)) {
    const town = x.town(A), m = run(id, x.law, town).all.find((y) => y.text === x.say[0]),
      asked = new Set([...JSON.stringify(m.when).matchAll(/"k":"([A-Z]+)"/g)].map((y) => y[1].toLowerCase()));
    asked.delete('law'); assert.ok(asked.size || id === 'work-lay-offs-headline-02', id);
    for (const k of asked) assert.ok(!run(id, x.law, town.filter((e) => e.k !== k)).all.some((y) => y.text === x.say[0]),
      `${id} is said without ${k}`);
  }
});

test('no clause is idle: each can be made false by some small change to the log', () => {
  const idle = [];
  for (const [id, x] of Object.entries(CASES)) {
    const town = x.town(A), shops = [...new Set(town.map((e) => e.firm).filter((f) => f !== undefined))],
      people = [...new Set(town.filter((e) => e.op).map((e) => e.who).filter((w) => w !== undefined))].slice(0, 8);
    const { all } = run(id, x.law, town), m = all.find((y) => y.text === x.say[0]), rules = fromShort(x.law.short).map((r) => r.do);
    const spoiled = [...Object.values(x.not).map((f) => change(f, town)), ...town.map((_, i) => town.filter((__, j) => j !== i)),
      [...town, LAW(26, { law: 'L1', op: 'suspend' })], ...town.flatMap((e, i) => Object.keys(e).filter((k) => typeof e[k] === 'number'
        && !['d', 's'].includes(k)).flatMap((k) => [1, -1].map((n) => town.map((y, j) => (i === j ? { ...e, [k]: e[k] + n } : y))))),
      ...town.map((e) => [...town, e]), ...[...new Set(town.map((e) => e.k))].map((k) => town.filter((e) => e.k !== k)),
      ...people.flatMap((who) => [town.filter((e) => e.who === who || e.op !== 'hire'), ...shops.flatMap((firm) =>
        [[...town, ...hire(firm, who, 27)], [...hire(firm, who, 21), ...town], [...town, ...sack(firm, who, 27)]])]),
      ...town.filter((e) => e.k === 'licence').map((e) => [...town, sale(e.who, NED, x.law.good, 25)]),
      ...[...new Set(town.flatMap((e) => (e.k === 'licence' ? [e.who] : e.k === 'sale' ? [e.seller] : [])))].concat(people).filter((
        w) => w >= 0)
        .flatMap((who) => [[...town, FIRM(20, { firm: 70, op: 'split', from: 71, paper: who, purse: 61 })],
          [...town, FIRM(20, { firm: 70, op: 'front', paper: 61, purse: who })], [...town, FIRM(20, { firm: 70, op: 'ruin', paper: 61,
            purse: who })],
          [...town, FIRM(20, { firm: 70, op: 'front', paper: who, purse: 61 })]]),
      ...shops.map((firm) => [...town, FIRM(20, { firm: 70, op: 'split', from: firm, paper: 61, purse: 61 })]),
      ...['amend', 'resume'].map((op) => [LAW(20, { law: 'L1', op, typed: 'x' }), ...town]),
      ...(x.law.good ? town.filter((e) => e.k === 'sale').flatMap((e) => [21, 17, 25].flatMap((d) => [{ made: x.law.good, named: 'gin' },
        { made: 'gin', named: x.law.good }].flatMap((as) => [e.seller, ...people, ...town.filter((y) => y.k === 'licence').map((
          y) => y.who)]
          .map((who) => [...town, sale(who, NED, 'gin', d, as)])))) : []),
      ...town.filter((e) => e.k === 'licence').flatMap((e) => [[...town, sale(e.who, NED, x.law.good, e.d, { slot: 1 })],
        [...town, sale(NED, e.who, x.law.good, 25)]]),
      ...town.filter((e) => e.k === 'trade').map((e) => [...town, { ...e, who: 77 }]),
      ...shops.flatMap((firm) => [20, 26].map((d) => [...town, FIRM(d, { firm, op: 'ruin', paper: 60, purse: 60 })])),
        town.filter((e) => e.op !== 'dismiss'), town.filter((e) => e.op !== 'hire')];
    const alone = new Set(), ever = new Set();
    for (const [evs, l, dos] of [...spoiled.map((y) => [y, x.law, rules]), [town, x.law, ['schedule']], [town, { ...x.law, d: x.law.d - 7 },
      rules], ...(x.law.ends ? [[town, { ...x.law, ends: false }, rules]] : []), [town, { ...x.law, fine: undefined, amounts: [] },
      rules]]) {
      const log = logOf(l, evs, dos), c = binder(log, {}), no = m.when.flatMap((w, i) => (c.holds(w) ? [] : [i]));
        no.forEach((i) => ever.add(i)); if (no.length === 1) alone.add(no[0]); }
    m.when.forEach((w, i) => { if (!ever.has(i)) idle.push(`${id}: ${JSON.stringify(w)}`);
      else if (process.env.SHOW && !alone.has(i)) console.log(`never alone: ${id}: ${JSON.stringify(w)}`); });
  }
  assert.deepEqual(idle, []);
});
