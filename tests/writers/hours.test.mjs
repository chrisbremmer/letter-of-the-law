// node --test "tests/writers/hours.test.mjs"   Every line of game/story/bind/hours.js, twice over: a town in which it is true, with
// the very sentence it prints there, and for each clause a town in which only that clause fails, and the line stays away.
// The logs are small ones, written by the real recorder in the fields of CONTRACTS 7.3. Weeks 0 to 2 are days 14 to 34.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLog, createRecords } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import binders from '../../game/story/bind/hours.js';

addFrames(LINES);
const LAW = 'L1', MON = 21, SAT = 26, SUN = 27, WEEK = [21, 27];
const ODO = 1, MAGDA = 4, WILF = 6, JORY = 10, NED = 12, PEG = 13, CLEM = 17, OSBERT = 18, AGNES = 28, REUBEN = 29;
const SPOT = { 0: 10, 4: 9, 5: 9, 6: 9, 13: 11, 18: 11, 19: 11 }, OWNER = { 0: ODO, 4: MAGDA, 5: CLEM, 6: OSBERT, 13: 23, 18: AGNES,
  19: REUBEN };
const FIRM = Object.fromEntries(Object.entries(OWNER).map(([f, who]) => [who, Number(f)]));
const USUAL = { 9: [8, 9, 10, 11], 10: [3, 4, 5, 6, 7], 11: [4, 5, 6, 7, 8] };
const mask = (hours) => hours.reduce((m, h) => m | 1 << h, 0);
const days = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** A quiet town with one law. Everything in it may be changed before it is written down. */
function world(rule = {}, typed = 'Taverns must shut in the evening.') {
  const w = { typed, rules: [{ do: 'ban', act: 'open', who: ['tavernkeeper'], when: { hours: [20, 0] }, ...rule }], history: [], laws: [],
    recs: [], hours: {}, usual: {}, until: 34,
    firms: Object.keys(SPOT).map((f) => ({ firm: Number(f), op: 'open', paper: OWNER[f], purse: OWNER[f], fee: 0, spot: SPOT[f], staff: 2,
      d: 14 })) };
  w.laws.push({ law: LAW, op: 'start', typed, oldText: '', newText: typed, fine: 20, d: MON });
  /** This shop keeps these hours from that day on. */
  w.keep = (who, from, hours) => { (w.hours[who] ??= []).push([from, hours]); return w; };
  w.add = (kind, fields) => { w.recs.push([kind, fields]); return w; };
  /** Because of the law, a shop changes its hours on a day. */
  w.move = (who, d, hours, why = {}) => w.keep(who, d, hours).add('why',
    { who, act: 'shift', good: null, law: LAW, change: null, instead: 'open', gain: 9, per: 'day', first: false, d, s: 3, ...why });
  w.sell = (seller, d, slot, more = {}) => w.add('sale', { seller, buyer: JORY, made: 'ale', named: 'ale', n: 2, price: 4,
    spot: SPOT[FIRM[seller]], d, slot, ...more });
  w.visit = (who, keeper, d, slot) => w.add('visit', { who, firm: FIRM[keeper], fromSpot: 3, d, slot });
  w.fine = (who, d, s, more = {}) => w.add('fine', { who, payer: who, law: LAW, act: 'open', good: 'ale', sum: 20, paid: 20, spot: 9,
    by: WILF, days: 0, d, s, ...more });
  w.crime = (who, d, s = 10, act = 'open') => w.add('offence', { who, law: LAW, act, good: 'ale', seen: true, d, s });
  w.take = (who, d, total) => w.add('income', { who, source: 'takings', sum: total, d });
  w.wake = (who, keeper, d, s, home = 5) => w.add('woken', { who, home, firm: FIRM[keeper], d, s });
  w.amend = (d, more) => { w.laws.push({ law: LAW, op: 'amend', typed: 'More.', oldText: typed, newText: 'More.', fine: 20, d, ...more });
    w.history.push({ week: Math.floor((d - 21) / 7) + 1, op: 'amend', oldRules: w.rules, newRules: more.rules ?? w.rules });
      w.rules = more.rules ?? w.rules; return w; };
  w.alter = (kind, fits, change) => { w.recs = w.recs.flatMap(([k, f]) => (k === kind && fits(f)
    ? (change ? [[k, { ...f, ...change }]] : []) : [[k, f]])); return w; };
  return w;
}
const hoursOf = (w, who, d) => (w.hours[who] ?? []).filter(([from]) => from <= d).sort((a,
  b) => a[0] - b[0]).at(-1)?.[1] ?? USUAL[SPOT[FIRM[who]]];
function logOf(w) {
  const town = { day: 14, slot: 1, names: [] }, rec = createRecords(town, { strict: true });
  for (const f of w.firms) rec.firm(f);
  for (const { rules, ...l } of w.laws) rec.law({ s: 0, do: (rules ?? w.rules).map((r) => r.do), amounts: [], supplied: {}, endDay: null,
    ...l });
  for (let d = 14; d <= w.until; d++) for (const f of w.firms) if (f.op === 'open') {
    const now = hoursOf(w, OWNER[f.firm], d); if (w.uncounted?.(f.firm, d)) continue;
    rec.hours({ firm: f.firm, mask: mask(now), usual: mask(w.usual[OWNER[f.firm]] ?? USUAL[f.spot] ?? []), d, s: 3 });
    rec.job({ firm: f.firm, staff: w.alone ? 0 : 2, wage: 3, startSlot: now.length ? Math.min(...now) : 5, d, s: 3 }); }
  for (const [k, f] of w.recs) rec[k](f);
  return createLog([0, 1, 2].map((n) => rec.week(n)));
}
/** Every sentence a line can say of this town, each one checked by the claim's own check. */
function said(id, w, week = WEEK) {
  const log = logOf(w), law = { id: w.id ?? LAW, n: 1, typed: w.typed, rules: w.rules, history: w.history, laws: [], start: { day: MON },
    end: null };
  const c = binder(log, { law, days: week, speech: ['gossip', 'petition'].includes(LINES[id].kind) });
  return binders[id](c).map((x) => c.make(id, x)).filter(Boolean).map((made) => {
    assert.deepEqual(check(structuredClone(made), log), { ok: true, bad: [] }); return made; });
}

// ---- the clauses that many lines share: each spoils one of them -----------------------------------------------------------
const spoilLaw = {
  'the law was of another kind': (w) => { for (const l of w.laws) l.do = ['tax']; },
  'the law was struck out': (w) => { w.laws.push({ law: LAW, op: 'repeal', typed: 'No.', oldText: w.typed, newText: '', d: 21, s: 1 }); },
  'the law was only for some days': (w) => { for (const r of w.rules) r.when = { ...r.when, days: ['mon'] }; },
  'the log saw a change that the book did not': (w) => {
    w.laws.push({ law: LAW, op: 'amend', typed: 'x', oldText: '', newText: 'x', fine: w.laws.at(-1).fine, d: 21, s: 1 }); },
};
const nobodysShop = { 'the shop is another’s in all but name': (w) => { for (const f of w.firms) f.paper = 40; } };
const spoilMove = { ...spoilLaw, ...nobodysShop,
  'no law is logged as the cause': (w) => w.alter('why', () => true),
  'another law was the cause': (w) => w.alter('why', () => true, { law: 'L2' }),
  'it was a law just ended': (w) => w.alter('why', () => true, { change: 'repeal' }),
  'they kept that hour on the day before the law': (w) => {
    for (const k of Object.keys(w.hours)) w.hours[k].push([20, w.hours[k].at(-1)[1]]); },
  'it is their usual hour': (w) => { for (const k of Object.keys(w.hours)) w.usual[k] = w.hours[k].at(-1)[1]; },
};
const without = (kind, fits = () => true) => (w) => w.alter(kind, fits);
const but = (kind, fits, change) => (w) => w.alter(kind, fits, change);

// ---- the towns -------------------------------------------------------------------------------------------------------------
/** A tavern that shuts at the ban and opens again at h, since day d. It sold ale past that hour on the Sunday before the law. */
const shifted = ({ who = MAGDA, ban = [20, 0], h = 2, d = 22, act = 'open', more = {} } = {}) => {
  const w = world({ when: { hours: ban }, act, ...(act === 'sell' && { obj: 'ale' }), ...(act === 'noise' && { who: undefined }),
    ...more }), b = ban[0] / 2;
  return w.sell(who, 20, b).move(who, d, [h, ...USUAL[SPOT[FIRM[who]]].filter((x) => x < b)]); };
const comply = (w, who, b) => w.keep(who, MON, USUAL[9].filter((x) => x < b));
/** Two taverns: the first has the idea of h on d1, the second gets it from them on d2. */
const copying = ({ a = MAGDA, b = CLEM, ban = [20, 0], h = 2, d1 = 21, d2 = 24 } = {}) => shifted({ who: a, ban, h, d: d1 })
  .alter('why', () => true, { first: true }).move(b, d2, [h, 8, 9].filter((x) => x < ban[0] / 2)).add('idea',
    { scheme: 1, act: 'shift', good: null, who: a, from: -1, nth: 1, law: LAW, d: d1, s: 3 })
  .add('idea', { scheme: 1, act: 'shift', good: null, who: b, from: a, nth: 2, law: LAW, d: d2, s: 3 });
const spoilCopy = { ...spoilMove, 'the second had the idea alone': but('idea', (f) => f.nth === 2, { from: -1 }),
  'the first got it from somebody': but('idea', (f) => f.nth === 1, { from: JORY }),
  'another tavern had that hour before': (w) => w.keep(OSBERT, 21, [2, 6, 8]),
    'the first was not the first': but('why', (f) => f.first, { first: false }) };
/** A noise law, and a tavern that now wakes people at h on the last night of the week. */
const noisy = ({ who = MAGDA, ban = [20, 0], h = 0, folk = [JORY, NED, PEG], home = 5 } = {}) => {
  const w = shifted({ who, ban, h, act: 'noise' }); for (const t of [MAGDA, CLEM, OSBERT]) if (t !== who) comply(w, t, ban[0] / 2);
  for (const f of folk) w.wake(f, who, h >= 9 ? SAT : SUN, h, home);
  return w.add('street', { home, street: home === 9 ? 5 : 2, number: 7, next: 6, d: 14, s: 3 }); };
const spoilNight = { ...spoilMove, 'another tavern was open in the quiet hours': (w) => w.keep(CLEM, SAT, [8, 9, 10, 11]),
  'somebody was woken in the quiet hours': (w) => w.wake(40, REUBEN, w.quietDay ?? SAT, 10),
    'it was another night': but('woken', () => true, { d: 24 }) };
/** Late opening: Magda goes on as before, and is fined. */
const lawless = ({ who = MAGDA, ban = [20, 0], nights = [22, 23, 24], sum = 20, more } = {}) => {
  const w = world({ when: { hours: ban } }); w.laws[0].fine = sum;
    for (const t of [MAGDA, CLEM, OSBERT]) if (t !== who) comply(w, t, ban[0] / 2);
  for (const d of nights) w.crime(who, d, ban[0] / 2).fine(who, d, ban[0] / 2, { sum, paid: sum, ...more }); return w; };
const unpaid = { 'one fine is still owed': (w) => { const i = w.recs.findIndex(([k]) => k === 'fine');
  w.recs[i] = ['fine', { ...w.recs[i][1], paid: 5 }]; } };
/** Only the late hours are kept, so that a day's takings are the takings of the offence. */
const onlyLate = (w, who, list, hours = [10, 11]) => { w.keep(who, MON, hours);
  for (const [d, total] of list) w.sell(who, d, hours[0]).take(who, d, total); return w; };
const raise = (w, to, d = 28) => { w.amend(d, { fine: to }); return w; };

/** For each line: towns with the sentence each must print, the week if it is not week 1, and what spoils the first of those towns. */
const CASES = {
  'sh-gossip-01': { towns: [
    [() => shifted(),
      'The law says Magda has to shut at eight at night. It doesn\'t mention four in the morning, so that\'s when Magda opens.'],
    [() => shifted({ who: OSBERT, ban: [22, 6], h: 6 }),
      'The law says Osbert has to shut at ten at night. It doesn\'t mention noon, so that\'s when Osbert opens.']],
  spoil: { ...spoilMove, 'was not seen open past the hour': without('sale'), 'still opens in the forbidden hours': (w) => w.keep(MAGDA, 25,
    [2, 8, 9, 10]), 'shuts earlier than the law asks': (w) => w.keep(MAGDA, 22, [2, 8]),
    'the law ends at that very hour': (w) => { w.rules[0].when.hours = [20, 4]; } } },
  'sh-gossip-02': { towns: [
    [() => comply(comply(shifted({ d: 21 }), CLEM, 10), OSBERT, 10).visit(JORY, MAGDA, 23, 2).visit(NED, MAGDA, 24, 2).sell(MAGDA, 23, 2)
      .sell(MAGDA, 24, 2, { buyer: NED }),
      'You can\'t get a drink at eight at night now. You can get one at four in the morning. Ned and I have both checked.'],
    [() => comply(comply(shifted({ who: CLEM, ban: [22, 6], h: 7, d: 21 }), MAGDA, 11), OSBERT, 11).visit(PEG, CLEM, 23, 7).visit(WILF,
      CLEM, 26, 7).sell(CLEM, 23, 7, { buyer: PEG }).sell(CLEM, 26, 7, { buyer: WILF }), 'You can\'t get a drink at ten at night now. You can get one at two in the afternoon. Wilf and I have both checked.']]
    .map(([f, s]) => [() => { const w = f();
      for (const who of [MAGDA, CLEM, OSBERT]) if (!w.recs.some(([k, x]) => k === 'why' && x.who === who)) w.add('why',
      { who, act: 'shift', law: LAW, change: null, d: 21, s: 3 }); return w; }, s]),
  spoil: { ...spoilLaw, ...nobodysShop, 'one tavern shut for reasons of its own': without('why', (f) => f.who === OSBERT),
    'one tavern was open then, once': (w) => { w.keep(OSBERT, 24, [8, 9, 10]).keep(OSBERT, 25, [8, 9]); },
    'somebody else sold a drink then': (w) => w.sell(JORY, 23, 10, { spot: 3, made: 'gin', named: 'gin' }),
      'only one of them looked': without('visit', (f) => f.who === NED), 'one of them is the keeper': but('visit', (f) => f.who === NED,
      { who: MAGDA }),
    'a tavern has gone out of business': (w) => { w.firms.push({ firm: 6, op: 'ruin', paper: OSBERT, purse: OSBERT, d: 22 }); },
      'nobody sold a drink then before the law': without('sale') } },
  'sh-gossip-03': { towns: [
    [() => shifted({ ban: [18, 0] }).visit(NED, MAGDA, 24, 2).sell(MAGDA, 24, 2, { buyer: NED }).add('sleep',
      { who: NED, d: 24, slot: 1, spot: 1 }).add('sleep', { who: NED, d: 24, slot: 3, spot: 1 }),
      'The law shuts the taverns every evening. Ned got up at four in the morning, had a drink at Magda\'s and went back to bed.'],
    [() => shifted({ who: CLEM, ban: [18, 6], h: 6 }).visit(JORY, CLEM, 25, 6).sell(CLEM, 25, 6, { buyer: JORY }).add('sleep',
      { who: JORY, d: 25, slot: 5, spot: 1 }).add('sleep', { who: JORY, d: 25, slot: 7, spot: 1 }),
      'The law shuts the taverns every evening. Jory got up at noon, had a drink at Clemency\'s and went back to bed.']],
  spoil: { ...spoilMove, 'was up already': without('sleep', (f) => f.slot === 1), 'stayed up': without('sleep', (f) => f.slot === 3),
    'slept on another day': but('sleep', (f) => f.slot === 3, { d: 25 }), 'came another hour': but('visit', () => true, { slot: 8 }),
    'had no drink': without('sale', (f) => f.d === 24), 'the evening begins before the law does': (w) => { w.rules[0].when.hours = [20, 0];
      } } },
  'sh-gossip-04': { towns: [
    [() => { const w = shifted({ ban: [18, 0] }); for (const x of [30, 31]) w.visit(x, MAGDA, 20, 9); w.visit(30, MAGDA, 20, 10);
      for (const x of [30, 31, 32]) w.visit(x, MAGDA, SAT, 2); return w; },
      'Magda used to get two in of an evening. Evenings got banned. There were three of us at four in the morning.'],
    [() => { const w = shifted({ who: OSBERT, ban: [18, 6], h: 5 }); for (const x of days(30, 43)) w.visit(x, OSBERT, 20, 10);
      for (const x of days(30, 60)) w.visit(x, OSBERT, SAT, 5); return w; },
      'Osbert used to get fourteen in of an evening. Evenings got banned. There were thirty-one of us at ten in the morning.']],
  spoil: { ...spoilMove, 'fewer came than before': without('visit', (f) => f.d === SAT && f.who > 30),
    'one came of an evening': without('visit', (f) => f.d === 20 && f.who === 31),
    'nobody came yesterday': but('visit', (f) => f.d === SAT, { d: 24 }),
    'only sailors came': but('visit', (f) => f.d === SAT, { who: 210 }),
      'only the late evening is banned': (w) => { w.rules[0].when.hours = [22, 0]; } } },
  'sh-gossip-05': { towns: [
    [() => copying(), 'Clemency got the idea of opening at four in the morning from Magda. Magda got it from the notice.'],
    [() => copying({ a: CLEM, b: OSBERT, ban: [22, 6], h: 6, d1: 22, d2: 26 }),
      'Osbert got the idea of opening at noon from Clemency. Clemency got it from the notice.']],
  spoil: { ...spoilCopy, 'they open at another hour': (w) => w.keep(CLEM, 24, [3, 8, 9]) } },
  'sh-gossip-06': { towns: [
    [() => noisy(), 'Lovely and quiet from eight at night to midnight, just as the law wants. I was woken at midnight.'],
    [() => noisy({ who: CLEM, ban: [22, 4], h: 2, folk: [NED] }),
      'Lovely and quiet from ten at night to four in the morning, just as the law wants. I was woken at four in the morning.']],
  spoil: { ...spoilNight, 'nobody but a sailor was woken': but('woken', () => true, { who: 210 }),
    'the noise began before the law': without('sale'), 'the noise came from elsewhere': but('woken', () => true, { firm: 18 }) } },
  'sh-gossip-10': { towns: [
    [() => amended(), 'Magda was opening the tavern at four in the morning, so they changed the law to stop it. Now it\'s noon.', [28, 34]],
    [() => amended({ who: CLEM, first: 0, ban: [20, 4], second: 2 }),
      'Clemency was opening the tavern at midnight, so they changed the law to stop it. Now it\'s four in the morning.', [28, 34]]],
  spoil: { ...without2(spoilMove, 'the log saw a change that the book did not', 'they kept that hour on the day before the law',
    'it is their usual hour', 'another law was the cause'),
    'the change left that hour alone': (w) => { w.rules = [{ ...w.rules[0], when: { hours: [20, 0] } }]; },
      'they still open then': (w) => w.keep(MAGDA, 28, [2, 6, 8, 9]), 'the new hour is an old one': (w) => w.keep(MAGDA, 26, [2, 6, 8, 9]),
    'the new hour is forbidden too': (w) => { w.rules = [{ ...w.rules[0], when: { hours: [20, 14] } }]; } } },
  'sh-gossip-13': { towns: [
    [() => alone(shifted().visit(JORY, MAGDA, 24, 2)),
      'Magda opens at four in the morning now, to keep the law. I looked in on Thursday. That made two of us.'],
    [() => alone(shifted({ who: OSBERT, ban: [22, 6], h: 5 }).visit(PEG, OSBERT, 26, 5)),
      'Osbert opens at ten in the morning now, to keep the law. I looked in on Saturday. That made two of us.']],
  spoil: { ...spoilMove, 'somebody else was there': (w) => w.visit(NED, MAGDA, 24, 2),
    'it was the keeper': but('visit', () => true, { who: MAGDA }), 'it was a sailor': but('visit', () => true, { who: 230 }),
    'it was before the change': but('visit', () => true, { d: 21 }) } },
  'sh-gossip-15': { towns: [
    [() => relay(),
      'The law shuts the taverns at eight at night. Magda opens again at four in the morning. When Magda shuts, Clemency opens.'],
    [() => relay({ a: CLEM, b: OSBERT, ban: [22, 4], h: 5, k: 6 }),
      'The law shuts the taverns at ten at night. Clemency opens again at ten in the morning. When Clemency shuts, Osbert opens.']],
  spoil: { ...spoilMove, 'the other opens an hour later': (w) => w.keep(CLEM, 23, [5, 8]),
    'the other moved for reasons of their own': without('why', (f) => f.who === CLEM),
    'a third stays open': (w) => w.keep(OSBERT, 21, [8, 9, 10]),
    'they did not shut at that hour': (w) => w.keep(MAGDA, 22, [2, 8]), 'nobody saw them open then before': without('sale') } },
  'sh-headline-01': { towns: [
    [() => inStep(),
      'Evening ban kept by every tavern\nAll three were shut at eight at night. All three were open at four in the morning.'],
    [() => inStep({ ban: [18, 6], h: 6 }),
      'Evening ban kept by every tavern\nAll three were shut at six in the evening. All three were open at noon.']],
  spoil: { ...spoilMove, 'one opened late one night': (w) => { w.keep(CLEM, 24, [2, 8, 9, 10]).keep(CLEM, 25, [2, 8, 9]); },
    'one keeps another hour': (w) => w.keep(CLEM, 21, [3, 8, 9]), 'one moved for reasons of its own': without('why', (f) => f.who === CLEM),
    'there are only two': (w) => { w.firms = w.firms.filter((f) => f.firm !== 6); },
      'the ban begins in the afternoon': (w) => { w.rules[0].when.hours = [16, 0]; },
      'one day was not counted': (w) => { w.uncounted = (f, d) => f === 5 && d === 24; } } },
  'sh-headline-03': { towns: [
    [() => noisy({ ban: [18, 0], h: 2 }),
      'Quiet evening on Net Lane\nNobody broke the noise law. Magda Quist, tavern keeper, opened at four in the morning and woke three residents.'],
    [() => noisy({ who: OSBERT, ban: [18, 0], h: 1, home: 9, folk: days(30, 45) }),
      'Quiet evening on Bell Street\nNobody broke the noise law. Osbert Ingleby, tavern keeper, opened at two in the morning and woke 16 residents.']],
  spoil: { ...spoilNight, 'somebody broke the law': (w) => w.crime(REUBEN, SAT), 'one was woken': without('woken', (f) => f.who !== JORY),
    'it is a law about the afternoon': (w) => { w.rules[0].when.hours = [14, 0]; }, 'nobody knows the street': without('street') } },
  'sh-headline-04': { towns: [
    [() => shifted({ act: 'sell' }).sell(MAGDA, SAT, 2, { n: 3 }).sell(MAGDA, SAT, 2, { n: 2 }).sell(ODO, SAT, 3,
      { made: 'bread', named: 'bread' }),
      'Tavern sells five pints by six in the morning\nThe tavern is Magda Quist\'s. Selling ale after eight at night is still an offence.'],
    [() => shifted({ who: CLEM, act: 'sell', ban: [22, 0], h: 1 }).sell(CLEM, SAT, 1, { n: 41 }).sell(ODO, SAT, 2,
      { made: 'bread', named: 'bread' }),
      'Tavern sells 41 pints by four in the morning\nThe tavern is Clemency Burdock\'s. Selling ale after ten at night is still an offence.']],
  spoil: { ...spoilMove, 'one pint': (w) => w.alter('sale', (f) => f.d === SAT && f.n === 3).alter('sale', (f) => f.d === SAT && f.n === 2
    && f.seller === MAGDA, { n: 1 }), 'it was gin': but('sale', (f) => f.d === SAT && f.seller === MAGDA, { made: 'gin' }),
    'it was another day': but('sale', (f) => f.d === SAT && f.seller === MAGDA, { d: 24 }),
      'the law is about cake': (w) => { w.rules[0].obj = 'cake'; }, 'some of it was forbidden': (w) => { w.rules[0].when.hours = [20, 2];
      }, 'no ale was sold after the hour before': but('sale', (f) => f.d === 20, { made: 'gin' }) } },
  'sh-headline-05': { towns: [
    [() => outlived(),
      'Tavern hours outlive the law\nThe ban ended on Monday. Magda Quist still opens at four in the morning, and three people came yesterday.', [28, 34]],
    [() => outlived({ who: OSBERT, ban: [22, 6], h: 6, folk: days(30, 48) }),
      'Tavern hours outlive the law\nThe ban ended on Monday. Osbert Ingleby still opens at noon, and 19 people came yesterday.',
      [28, 34]]],
  spoil: { ...without2(spoilMove, 'the law was struck out', 'the log saw a change that the book did not', 'the law was only for some days',
    'they kept that hour on the day before the law', 'it is their usual hour'),
    'it is in force': (w) => { w.laws.pop(); }, 'they missed a day': (w) => w.keep(MAGDA, 30, [8, 9]).keep(MAGDA, 31, [2, 8, 9]),
      'one came': without('visit', (f) => f.who !== 30), 'they came the day before': but('visit', () => true, { d: 32 }) } },
  'sh-headline-06': { towns: [
    [() => copying(),
      'Second tavern discovers four in the morning\nClemency Burdock opened then on Thursday. Magda Quist had the hour alone for three days.'],
    [() => copying({ a: OSBERT, b: MAGDA, h: 1, d1: 22, d2: 27 }),
      'Second tavern discovers two in the morning\nMagda Quist opened then on Sunday. Osbert Ingleby had the hour alone for five days.']],
  spoil: { ...spoilCopy, 'they were third': but('idea', (f) => f.nth === 2, { nth: 3 }),
    'the first has given it up': (w) => w.keep(MAGDA, 26, [8, 9]) } },
  'sh-headline-08': { towns: [
    [() => hammering(),
      'Daytime hammering stopped\nAgnes Mallory, smith, now hammers at four in the morning, as the law allows. Last night it woke three residents.'],
    [() => hammering({ who: REUBEN, other: AGNES, h: 11, folk: days(30, 60) }),
      'Daytime hammering stopped\nReuben Quarles, smith, now hammers at ten at night, as the law allows. Last night it woke 31 residents.']],
  spoil: { ...spoilMove, 'the other smithy hammers by day': (w) => w.keep(REUBEN, 24, [6]),
    'one was woken': without('woken', (f) => f.who !== JORY), 'it was another night': but('woken', () => true, { d: 24 }),
    'it was a weaver': but('woken', () => true, { firm: 13 }),
    'they hammered by day at first': (w) => w.keep(AGNES, 21, [5]),
      'the law is about the evening': (w) => { w.rules[0].when.hours = [18, 0]; } } },
  'sh-caption-01': { towns: [
    [() => shifted({ h: 0, d: 21 }).sell(MAGDA, 22, 0), 'The law stops at midnight. Magda Quist starts.'],
      [() => shifted({ who: OSBERT, ban: [22, 6], h: 3 }).sell(OSBERT, 22, 3), 'The law stops at six in the morning. Osbert Ingleby starts.']],
  spoil: { ...spoilMove, 'they start later': (w) => w.keep(MAGDA, 22, [1, 8, 9]),
    'they never stopped': (w) => w.keep(MAGDA, 21, [8, 9, 10, 11]) } },
  'sh-caption-02': { towns: [
    [() => shifted().sell(MAGDA, 22, 2), 'Closed by law. Open by four in the morning.'],
      [() => shifted({ who: CLEM, ban: [22, 6], h: 7 }).sell(CLEM, 22, 7), 'Closed by law. Open by two in the afternoon.']],
  spoil: { ...spoilMove, 'it is not closed': (w) => w.keep(MAGDA, 22, [2, 8, 9, 10]),
    'it never opened late': (w) => w.keep(MAGDA, 20, [7, 8, 9]), 'the law is about the morning': (w) => { w.rules[0].when.hours = [8, 14];
    } } },
  'sh-caption-05': { towns: [
    [() => shifted().sell(MAGDA, 22, 2), '"Taverns must shut in the evening". It is four in the morning.'],
    [() => { const w = shifted({ ban: [20, 6], h: 6 }).sell(MAGDA, 22, 6); w.typed = w.laws[0].typed = 'no drinking at night!!'; return w; },
      '"no drinking at night!!". It is noon.']],
  spoil: { ...spoilMove, 'the log has other words': (w) => { w.laws[0].typed = 'Something else.'; },
    'the law is longer': (w) => { w.typed = w.laws[0].typed = 'Taverns must be shut in the evening, please.'; },
    'it opened then once before': (w) => w.keep(MAGDA, 15, [2, 8]).keep(MAGDA, 16, [8, 9, 10, 11]),
    'it is open against the law too': (w) => w.keep(MAGDA, 22, [2, 8, 9, 10]) } },
  'sh-petition-01': { towns: [
    [() => rivals(),
      'I was first to open at four in the morning. Now Clemency Burdock does it too, quite legally. I ask for a law against four in the morning, beginning with Clemency Burdock.'],
    [() => rivals({ a: CLEM, b: OSBERT, h: 1 }),
      'I was first to open at two in the morning. Now Osbert Ingleby does it too, quite legally. I ask for a law against two in the morning, beginning with Osbert Ingleby.']],
  spoil: { ...spoilCopy, 'takings rose': but('income', (f) => f.d >= 24, { sum: 90 }),
    'they were copied too late to tell': (w) => { w.alter('idea', (f) => f.nth === 2, { d: 27 }).alter('why', (f) => f.who === CLEM,
    { d: 27 }).keep(CLEM, 24, [8, 9]).keep(CLEM, 27, [2, 8, 9]); },
    'the rival breaks the law': (w) => w.keep(CLEM, 25, [2, 8, 9, 10]) } },
  'sh-petition-03': { towns: [
    [() => commuter(),
      'Your law moved Magda Quist\'s tavern to four in the morning. I start work at six in the morning. I ask you to move work as well.'],
    [() => commuter({ who: OSBERT, ban: [22, 6], h: 3, firm: 18 }),
      'Your law moved Osbert Ingleby\'s tavern to six in the morning. I start work at eight in the morning. I ask you to move work as well.']],
  spoil: { ...spoilMove, 'went once': without('visit', (f) => f.d === 25), 'has no work': without('job'),
    'did no work this week': but('job', () => true, { daysWorked: 0 }), 'starts later': (w) => w.keep(ODO, 14, [4, 5, 6]) } },
  'sh-petition-04': { towns: [
    [() => earlyBread(),
      'The tavern now empties at six in the morning, which is when I open. I have sold five loaves to people walking home. I ask you not to improve the law.'],
    [() => earlyBread({ ban: [20, 4], h: 4, n: 14 }),
      'The tavern now empties at ten in the morning, which is when I open. I have sold thirty-one loaves to people walking home. I ask you not to improve the law.']],
  spoil: { ...spoilLaw, ...nobodysShop, 'one tavern stays open': (w) => w.keep(OSBERT, 22, [2, 3, 8, 9]),
    'the tavern shut then before the law': (w) => { for (const t of [MAGDA, CLEM, OSBERT]) w.keep(t, 20, [2, 8, 9]); },
    'the bakery opens later': (w) => w.keep(ODO, 14, [4, 5]),
    'they had not been in the tavern': without('visit'), 'they came from a tavern the day before': but('visit', () => true, { d: 22 }),
      'they bought cake': but('sale', (f) => f.made === 'bread', { made: 'cake' }),
      'one loaf': (w) => w.alter('sale', (f) => f.buyer === NED).alter('sale', (f) => f.buyer === JORY && f.seller === ODO, { n: 1 }),
    'no law was the cause': without('why', (f) => f.who === MAGDA) } },
  'sh-clerk-02': { towns: [
    [() => evening(), 'You wrote "evening". I have taken it to end at midnight. So has Magda Quist.'],
      [() => evening({ who: CLEM, ban: [18, 0] }), 'You wrote "evening". I have taken it to end at midnight. So has Clemency Burdock.']],
  spoil: { ...spoilMove, 'they wrote an hour': (w) => { w.typed = w.laws[0].typed = 'Taverns must shut at eight in the evening.'; },
    'they wrote "night"': (w) => { w.typed = w.laws[0].typed = 'Taverns must shut at night.'; },
    'the draft was read otherwise': but('draft', () => true, { hours: [20, 2] }),
    'there was no draft': without('draft'), 'they open at two': (w) => w.keep(MAGDA, 22, [1, 8, 9]) } },
  'sh-clerk-04': { towns: [
    [() => shifted(), 'Magda Quist opened at four in the morning. The law you passed on Monday is being kept in full.'],
      [() => shifted({ who: OSBERT, ban: [22, 6], h: 6 }),
      'Osbert Ingleby opened at noon. The law you passed on Monday is being kept in full.']],
  spoil: { ...spoilMove, 'somebody broke it': (w) => w.crime(CLEM, 24),
    'they break it themselves': (w) => w.keep(MAGDA, 25, [2, 8, 9, 10]) } },
  'sh-notice-01': { towns: [
    [() => shifted(),
      'This tavern shuts at eight at night, by order of the magistrate. It opens at four in the morning, by order of Magda Quist.'],
    [() => shifted({ who: OSBERT, ban: [22, 6], h: 6 }),
      'This tavern shuts at ten at night, by order of the magistrate. It opens at noon, by order of Osbert Ingleby.']],
  spoil: { ...spoilMove, 'was not seen open past the hour': without('sale'),
    'shuts earlier than the law asks': (w) => w.keep(MAGDA, 22, [2, 8]), 'stays open': (w) => w.keep(MAGDA, 22, [2, 8, 9, 10]) } },
  'sh-notice-02': { towns: [
    [() => priced(shifted({ act: 'sell', ban: [18, 0] }), MAGDA, 4, 6),
      'Breakfast is served here from four in the morning. Breakfast is three shillings a pint. Magda Quist, tavern keeper.'],
    [() => priced(shifted({ who: CLEM, act: 'sell', ban: [18, 6], h: 4 }), CLEM, 4, 5),
      'Breakfast is served here from eight in the morning. Breakfast is two shillings and sixpence a pint. Clemency Burdock, tavern keeper.']],
  spoil: { ...spoilMove, 'it is not breakfast time': (w) => w.keep(MAGDA, 22, [1, 8]), 'no price was asked': without('price'),
    'the law leaves half the evening': (w) => { w.rules[0].when.hours = [20, 0]; },
    'the law is about gin': (w) => { w.rules[0].obj = 'gin'; } } },
  'sh-notice-03': { towns: [
    [() => noisy({ h: 2 }),
      'Noise at eight at night is an offence and should be reported here. Noise at four in the morning is lawful and should not.'],
    [() => noisy({ who: CLEM, ban: [22, 2], h: 1 }),
      'Noise at ten at night is an offence and should be reported here. Noise at two in the morning is lawful and should not.']],
  spoil: { ...spoilMove, 'one was woken': without('woken', (f) => f.who !== JORY),
    'it was another night': but('woken', () => true, { d: 24 }), 'that hour is forbidden too': (w) => { w.rules[0].when.hours = [20, 6];
    } } },

  // ===== a fine as a fee ===================================================================================================
  'ff-gossip-04': { towns: [
    [() => lateIdea(),
      'It\'s ten shillings if you\'re caught opening late, and thirty-one shillings if you open. Magda worked that out on Tuesday. Clemency took till Friday.'],
    [() => lateIdea({ a: OSBERT, b: MAGDA, sum: 4, take: [[22, 30], [23, 36], [24, 44]], d2: 26 }),
      'It\'s two shillings if you\'re caught opening late, and eighteen shillings if you open. Osbert worked that out on Tuesday. Magda took till Saturday.']],
  spoil: { ...spoilLaw, ...nobodysShop, 'the fine is more than they take': but('income', () => true, { sum: 12 }),
    'they sold by day too': (w) => { for (const d of [22, 23, 24]) w.sell(MAGDA, d, 8); },
    'two nights are not enough to go by': without('income', (f) => f.d === 23),
    'the second had the idea alone': but('idea', (f) => f.nth === 2, { from: -1 }),
      'the first had opened late before': (w) => w.keep(MAGDA, 21, [10, 11]), 'the second had opened late before': (w) => w.keep(CLEM, 23,
      [9, 10]).keep(CLEM, 24, [8]).keep(CLEM, 25, [9, 10]), 'nobody was fined': without('fine') } },
  'ff-gossip-06': { towns: [
    [() => informer(),
      'I reported Magda on Tuesday for opening late. The fine was ten shillings. There were three of us in there the night after.'],
    [() => informer({ who: CLEM, d: 24, sum: 5, folk: [NED, ...days(30, 45)] }),
      'I reported Clemency on Thursday for opening late. The fine was two shillings and sixpence. There were seventeen of us in there the night after.']],
  spoil: { ...spoilLaw, ...nobodysShop, 'it was another offence': but('report', () => true, { act: 'sell' }),
    'the report was false': but('report', () => true, { true: false }), 'they were not fined': without('fine'),
    'somebody else had them fined': but('fine', () => true, { by: WILF }),
    'they shut the night after': (w) => w.keep(MAGDA, 23, [8, 9]), 'the speaker stayed away': without('visit', (f) => f.who === NED),
      'nobody else came': without('visit', (f) => f.who !== NED), 'more came after midnight': (w) => w.visit(50, MAGDA, 24, 0) } },
  'ff-gossip-12': { towns: [
    [() => afterHours(),
      'There were twenty of us in Magda\'s after hours, and one fine, ten shillings. That\'s sixpence each. Nobody\'s asked me for mine.'],
    [() => afterHours({ who: CLEM, sum: 20, folk: days(30, 34) }),
      'There were five of us in Clemency\'s after hours, and one fine, ten shillings. That\'s two shillings each. Nobody\'s asked me for mine.']],
  spoil: { ...spoilLaw, ...nobodysShop, 'it does not divide': (w) => w.visit(90, MAGDA, 23, 10),
    'a customer was fined': (w) => w.fine(31, 23, 10), 'the speaker was fined that week': (w) => w.fine(30, 25, 5),
    'they came by day': but('visit', () => true, { slot: 8 }),
    'more came after midnight': (w) => w.visit(90, MAGDA, 24, 0), 'the fine was for the afternoon': but('fine', () => true, { s: 7 }) } },
  'ff-gossip-15': { towns: [
    [() => reward(), 'Ned reported Magda on Tuesday and got five shillings for it. It all went over Magda\'s bar on Thursday.'],
      [() => reward({ who: OSBERT, by: PEG, paid: 6, d: 22, spent: 26, n: 3, price: 2 }),
      'Peg reported Osbert on Tuesday and got three shillings for it. It all went over Osbert\'s bar on Saturday.']],
  spoil: { ...nobodysShop, 'was paid nothing': but('report', () => true, { paid: 0 }),
    'the report was false': but('report', () => true, { true: false }), 'nobody was fined': without('fine'),
    'spent less': but('sale', () => true, { n: 2 }), 'spent it the same day': but('sale', () => true, { d: 22 }),
    'spent it elsewhere': but('sale', () => true, { seller: CLEM }), 'somebody else spent it': but('sale', () => true, { buyer: PEG }) } },
  'ff-headline-02': { towns: [
    [() => lawless({ nights: [22, 24, 26] }),
      'New law raises 30 shillings\nMagda Quist, tavern keeper, paid all of it and broke the law again yesterday.'],
      [() => lawless({ who: OSBERT, nights: [24, 26], sum: 21 }),
      'New law raises 21 shillings\nOsbert Ingleby, tavern keeper, paid all of it and broke the law again yesterday.']],
  spoil: { ...without2(spoilLaw, 'the law was of another kind', 'the law was only for some days'), ...unpaid,
    'somebody else paid some': (w) => w.fine(CLEM, 23, 10), 'yesterday was peaceful': without('offence', (f) => f.d === SAT),
    'yesterday was the first time': without('offence', (f) => f.d !== SAT), 'the law is not new': (w) => { w.laws[0].d = 14; } } },
  'ff-headline-04': { towns: [
    [() => debt(),
      'Tavern keeper settles debt to town\nIt was ten shillings. Magda Quist took 31 shillings the same night, and was fined ten shillings again on Wednesday.'],
    [() => debt({ who: CLEM, d: 25, sum: 4, took: 36 }),
      'Tavern keeper settles debt to town\nIt was two shillings. Clemency Burdock took 18 shillings the same night, and was fined two shillings again on Saturday.']],
  spoil: { ...spoilLaw, ...nobodysShop, 'the first is not paid': but('fine', (f) => f.d === 22, { paid: 5 }),
    'the second is a day later': but('fine', (f) => f.d === 23, { d: 24 }),
    'the second is for more': but('fine', (f) => f.d === 23, { sum: 30 }), 'some was taken by day': (w) => w.sell(MAGDA, 22, 8),
    'some was taken after midnight': (w) => w.sell(MAGDA, 23, 0),
    'took nothing': without('income') } },
  'ff-headline-06': { towns: [
    [() => deterred(),
      'Late opening ends\nAt ten shillings, Magda Quist was fined three times. At 40 shillings, the tavern shut at eight at night.',
      [28, 34]],
    [() => deterred({ who: OSBERT, ban: [22, 0], sum: 10, to: 60, nights: [21, 22, 23, 24, 25] }),
      'Late opening ends\nAt five shillings, Osbert Ingleby was fined five times. At 30 shillings, the tavern shut at ten at night.',
      [28, 34]]],
  spoil: { ...without2(spoilLaw, 'the law was struck out', 'the log saw a change that the book did not'), ...nobodysShop, ...unpaid,
    'the fine came down': (w) => { w.laws[1].fine = 10; }, 'two fines': without('fine', (f) => f.d === 22),
    'opened late once since': (w) => w.keep(MAGDA, 30, [8, 9, 10]).keep(MAGDA, 31, [8, 9]),
    'shuts earlier than that': (w) => w.keep(MAGDA, 29, [7, 8]),
      'a day was not counted': (w) => { w.uncounted = (f, d) => f === 4 && d === 31; } } },
  'ff-headline-08': { towns: [
    [() => rich(),
      'Most fined resident is also richest\nMagda Quist, tavern keeper, paid three fines this week and has 412 shillings left.'],
      [() => rich({ who: AGNES, nights: [22, 23], coins: 576 }),
      'Most fined resident is also richest\nAgnes Mallory, blacksmith, paid two fines this week and has 288 shillings left.']],
  spoil: { ...unpaid, 'somebody was fined as often': (w) => { for (const d of [21, 22, 23]) w.fine(CLEM, d, 5); },
    'somebody is as rich': but('money', (f) => f.who === 9, { coins: 824 }), 'the purses were not counted as the week ended': but('money',
    () => true, { s: 3 }), 'somebody was not counted': without('money', (f) => f.who === 77),
    'one fine': without('fine', (f) => f.d !== 22) } },
  'ff-headline-11': { towns: [
    [() => capped(), 'Illegally priced bread sells out\nOdo Pell, baker, was fined ten shillings for the price and sold all 61.'],
      [() => capped({ good: 'cake', price: 9, cap: 4, n: 13, sum: 24 }),
      'Illegally priced cake sells out\nOdo Pell, baker, was fined twelve shillings for the price and sold all 13.']],
  spoil: { ...without2(spoilLaw, 'the law was only for some days'), ...nobodysShop,
    'one loaf went at the lawful price': (w) => w.sell(ODO, 23, 6, { made: 'bread', named: 'bread', n: 1, price: 4 }),
    'some was left': but('stock', () => true, { soldOutSlot: -1 }), 'nobody looked at the shelf': without('stock'),
    'nine loaves': but('sale', () => true, { n: 3 }),
    'somebody went hungry': (w) => w.add('supper', { who: 77, ate: false, nights: 1, d: 25, s: 9 }),
      'a night was not counted': without('supper', (f) => f.d === 25),
      'the fine was for something else': but('fine', () => true, { act: 'make' }),
      'the fine was for cake': but('fine', () => true, { good: 'cake' }) } },
  'ff-caption-01': { towns: [
    [() => again(), 'Magda Quist pays ten shillings, then opens.'],
      [() => again({ who: OSBERT, sum: 80 }), 'Osbert Ingleby pays 40 shillings, then opens.']],
  spoil: { ...spoilLaw, ...nobodysShop, ...unpaid, 'they were open all along': (w) => w.keep(MAGDA, 21, [0, 1, 9, 10, 11]),
    'they stay shut': (w) => w.keep(MAGDA, 21, [0, 8, 9]), 'they opened before they were fined': but('fine', () => true, { s: 11 }) } },
  'ff-caption-02': { towns: [
    [() => lawless(), 'Fine number three. Same offence, same tavern keeper.'],
      [() => lawless({ who: AGNES, nights: days(14, 27), more: { good: 'bucket' } }), 'Fine number 14. Same offence, same blacksmith.']],
  spoil: { ...unpaid, 'one was for something else': but('fine', (f) => f.d === 22, { act: 'sell' }),
    'only one': without('fine', (f) => f.d !== 24), 'somebody else pays': but('fine', () => true, { payer: 40 }) } },
  'ff-caption-03': { towns: [
    [() => onlyLate(lawless({ nights: [23] }), MAGDA, [[23, 62]]), 'Fined ten shillings. Took 31 shillings.'],
    [() => { const w = world({ act: 'sell', obj: 'cake', when: undefined, who: undefined }).sell(ODO, 23, 4,
      { made: 'cake', named: 'cake' }).take(ODO, 23, 36); return w.fine(ODO, 23, 4, { act: 'sell', good: 'cake', sum: 4, paid: 4 }); },
      'Fined two shillings. Took 18 shillings.']],
  spoil: { ...without2(spoilLaw, 'the law was of another kind'), ...nobodysShop, 'took less': but('income', () => true, { sum: 19 }),
    'some of it was lawful': (w) => w.sell(MAGDA, 23, 8), 'took it another day': but('income', () => true, { d: 24 }) } },
  'ff-caption-05': { towns: [
    [() => raise(lawless(), 40).sell(MAGDA, 28, 10), 'The fine is now 20 shillings. Magda Quist is open.', [28, 34]],
      [() => raise(lawless({ who: CLEM, ban: [22, 6], sum: 4 }), 6).sell(CLEM, 28, 11), 'The fine is now three shillings. Clemency Burdock is open.',
      [28, 34]]],
  spoil: { ...without2(spoilLaw, 'the law was struck out', 'the log saw a change that the book did not'), ...nobodysShop, ...unpaid,
    'the fine came down': (w) => { w.laws[1].fine = 10; }, 'they were never fined': without('fine'),
    'they have shut': (w) => w.keep(MAGDA, 28, [8, 9]) } },
  'ff-caption-06': { towns: [
    [() => raise(lawless(), 80).keep(MAGDA, 28, [8, 9]), 'The fine is now 40 shillings. Magda Quist is shut.', [28, 34]],
      [() => raise(lawless({ who: OSBERT, ban: [22, 6] }), 240).keep(OSBERT, 30, [8, 9, 10]),
      'The fine is now 120 shillings. Osbert Ingleby is shut.', [28, 34]]],
  spoil: { ...without2(spoilLaw, 'the law was struck out', 'the log saw a change that the book did not'), ...nobodysShop, ...unpaid,
    'the fine came down': (w) => { w.laws[1].fine = 10; }, 'fined once': without('fine', (f) => f.d !== 22),
    'had shut before the rise': (w) => w.keep(MAGDA, 26, [8, 9]), 'is still open': (w) => w.keep(MAGDA, 28, [8, 9, 10]) } },
  'ff-petition-01': { towns: [
    [() => lawless({ nights: [22, 24, 27] }),
      'I have been fined ten shillings on three nights this week. I ask to pay for the whole month together.'],
      [() => lawless({ who: CLEM, sum: 5, nights: days(22, 27) }),
      'I have been fined two shillings and sixpence on six nights this week. I ask to pay for the whole month together.']],
  spoil: { 'one was for more': but('fine', (f) => f.d === 24, { sum: 30 }), 'one night': without('fine', (f) => f.d !== 27),
    'an informer had them fined': but('fine', () => true, { by: NED }), 'it was by day': but('fine', () => true, { s: 5 }),
    'has stopped': without('offence', (f) => f.d === SUN) } },
  'ff-petition-02': { towns: [
    [() => debt({ keep: true }),
      'I shut at eight at night, as the law asks. Magda Quist pays ten shillings, stays open and takes thirty-one shillings. Raise the fine, please, or tell me where to pay it.'],
    [() => debt({ keep: true, who: OSBERT, sum: 4, took: 36 }),
      'I shut at eight at night, as the law asks. Osbert Ingleby pays two shillings, stays open and takes eighteen shillings. Raise the fine, please, or tell me where to pay it.']],
  spoil: { ...spoilLaw, ...nobodysShop, 'took less than the fine': but('income', () => true, { sum: 19 }),
    'the fine is owed': but('fine', () => true, { paid: 1 }),
    'nobody shuts at that hour': (w) => { for (const t of [CLEM, OSBERT]) w.keep(t, 21, [7, 8]); },
    'they all opened late once': (w) => { for (const t of [CLEM, OSBERT]) w.keep(t, 25, [8, 9, 10]); },
    'some was taken by day': (w) => w.sell(MAGDA, 22, 8), 'nobody bought at that hour': but('sale', (f) => f.d === 22, { slot: 11 }) } },
  'ff-petition-05': { towns: [
    [() => aRat(),
      'I am fined two shillings a week for keeping "a rat". I have twenty-four, and it is still two shillings. I ask you not to touch the word "a".', [28, 34]],
    [() => aRat({ good: 'goose', typed: 'Nobody may keep a goose at home.', sum: 10, n: 8 }),
      'I am fined five shillings a week for keeping "a goose". I have eight, and it is still five shillings. I ask you not to touch the word "a".', [28, 34]]],
  spoil: { ...without2(spoilLaw, 'the law was struck out', 'the law was only for some days'), ...unpaid,
    'the law says "rats"': (w) => { w.typed = w.laws[0].typed = 'Nobody may keep rats.'; },
    'one week went by': without('fine', (f) => f.d === 24), 'has one': but('hold', () => true, { n: 1 }),
    'the fine grew': but('fine', (f) => f.d === 31, { sum: 8, paid: 8 }) } },
  'ff-petition-06': { towns: [
    [() => racket(),
      'Magda Quist has been fined three times for noise. The treasury has the fines and Magda Quist has the takings. I have the noise. I ask for a share of either.'],
    [() => racket({ who: AGNES, nights: days(21, 26) }),
      'Agnes Mallory has been fined six times for noise. The treasury has the fines and Agnes Mallory has the takings. I have the noise. I ask for a share of either.']],
  spoil: { ...without2(spoilLaw, 'the law was only for some days'), ...nobodysShop, ...unpaid,
    'two fines': without('fine', (f) => f.d === 22), 'took less than the fines': but('income', () => true, { sum: 50 }),
    'nobody was woken': without('woken'), 'it was another law': (w) => { w.rules[0].act = 'open'; } } },
  'ff-petition-07': { towns: [
    [() => { const w = lawless({ nights: [22, 24, 27] }); w.typed = w.laws[0].typed = 'No noise at night.'; return w; },
      'The notice says "No noise at night", then ten shillings. I took that for the price and have paid it three times. If I am wrong, I ask for some back.'],
    [() => { const w = lawless({ who: CLEM, sum: 24, nights: days(22, 27) }); w.typed = w.laws[0].typed = 'taverns shut by eight';
      return w; },
      'The notice says "taverns shut by eight", then twelve shillings. I took that for the price and have paid it six times. If I am wrong, I ask for some back.']],
  spoil: { ...without2(spoilLaw, 'the law was of another kind', 'the law was only for some days'), ...unpaid,
    'the fine is in the law': (w) => { w.typed = w.laws[0].typed = 'No noise. Fine ten shillings.'; },
    'the law is longer': (w) => { w.typed = w.laws[0].typed = 'There must be no noise at night.'; },
    'two fines': without('fine', (f) => f.d === 22),
    'one was for less': but('fine', (f) => f.d === 24, { sum: 5, paid: 5 }), 'has stopped': without('offence', (f) => f.d === SUN) } },
  'ff-clerk-02': { towns: [
    [() => lawless(), 'Magda Quist has broken this law three times and owes nothing.'],
      [() => lawless({ who: 5, nights: days(14, 24) }), 'Rev. Tobit Lusk has broken this law eleven times and owes nothing.']],
  spoil: { ...unpaid, 'got away with it once': (w) => w.crime(MAGDA, 25),
    'twice': (w) => w.alter('fine', (f) => f.d === 22).alter('offence', (f) => f.d === 22),
    'somebody else pays': but('fine', (f) => f.d === 22, { payer: 40 }) } },
  'ff-notice-01': { towns: [
    [() => lawless(), 'Fines paid this week: three. Persons paying them: one.'],
      [() => { const w = lawless({ nights: days(21, 27) }); for (const d of days(21, 27)) w.fine(CLEM, d, 10); return w; },
      'Fines paid this week: 14. Persons paying them: two.']],
  spoil: { ...unpaid, 'one each': (w) => w.alter('fine', (f) => f.d === 23, { payer: 40, who: 40 }).alter('fine', (f) => f.d === 24,
    { payer: 41, who: 41 }), 'one fine': without('fine', (f) => f.d !== 22) } },
};

// ---- more towns: function declarations, so that the table above may stand first ---------------------------------------------
function alone(w) { w.alone = true; return w; }
function without2(spoils, ...names) { return Object.fromEntries(Object.entries(spoils).filter(([k]) => !names.includes(k))); }
function amended({ who = MAGDA, first = 2, ban = [20, 8], second = 6 } = {}) {
  const w = shifted({ who, h: first }); return w.amend(28, { rules: [{ ...w.rules[0], when: { hours: ban } }] }).keep(who, 28,
    [second, 8, 9]); }
function priced(w, who, before, after, d = 20) { return w.add('price',
  { seller: who, made: 'ale', named: 'ale', price: before, d, s: 3 }).add('price',
  { seller: who, made: 'ale', named: 'ale', price: after, d: SUN, s: 3 }); }
function relay({ a = MAGDA, b = CLEM, ban = [20, 0], h = 2, k = 4 } = {}) {
  const w = shifted({ who: a, ban, h }); w.hours[a] = [[22, [...days(h, k - 1), ...USUAL[9].filter((x) => x < ban[0] / 2)]]];
  for (const t of [MAGDA, CLEM, OSBERT]) if (t !== a) comply(w, t, ban[0] / 2); return w.move(b, 23, [k, 8]); }
function inStep({ ban = [20, 0], h = 2 } = {}) { const w = shifted({ ban, h, d: 21 });
  for (const t of [CLEM, OSBERT]) w.move(t, 21, [h, ...USUAL[9].filter((x) => x < ban[0] / 2)]); return w; }
function outlived({ who = MAGDA, ban = [20, 0], h = 2, folk = [30, 31, 32] } = {}) {
  const w = shifted({ who, ban, h }); w.laws.push({ law: LAW, op: 'repeal', typed: 'Let them open.', oldText: w.typed, newText: '',
    d: 28 }); w.history.push({ week: 2, op: 'repeal', oldRules: w.rules, newRules: [] });
  for (const x of folk) w.visit(x, who, 33, h); return w; }
function hammering({ who = AGNES, other = REUBEN, h = 2, folk = [JORY, NED, PEG] } = {}) {
  const w = world({ act: 'noise', who: undefined, when: { hours: [6, 18] } }, 'No noise by day.').keep(other, 21, []).keep(who, 21,
    []).move(who, 22, [h]);
  for (const f of folk) w.wake(f, who, h >= 9 ? SAT : SUN, h); return w; }
function rivals(o) { const w = copying(o), a = o?.a ?? MAGDA; for (const d of days(21, 27)) w.take(a, d, d < 24 ? 60 : 30); return w; }
function commuter({ who = MAGDA, ban = [20, 0], h = 2, firm = 0 } = {}) { return shifted({ who, ban, h }).visit(JORY, who, 24,
  h).visit(JORY, who, 25, h).add('job', { who: JORY, firm, daysWorked: 5, d: SUN, s: 11 }); }
function earlyBread({ ban = [20, 0], h = 2, n = 2 } = {}) {
  const w = world({ when: { hours: ban } }).keep(ODO, 14, days(h + 1, 7)); for (const t of [MAGDA, CLEM, OSBERT]) w.move(t, 22, [h, 8, 9]);
  return w.visit(JORY, MAGDA, 24, h).visit(NED, CLEM, 25, h).visit(PEG, CLEM, 25, h).sell(ODO, 24, h + 1,
    { made: 'bread', named: 'bread', n }).sell(ODO, 25, h + 1, { made: 'bread', named: 'bread', buyer: NED, n: n + 1 })
    .sell(ODO, 25, h + 1, { made: 'bread', named: 'bread', buyer: 77, n: 9 }).sell(ODO, 25, h + 1,
      { made: 'bread', named: 'bread', buyer: NED, n: n > 2 ? 2 : 0 }); }
function evening({ who = MAGDA, ban = [20, 0] } = {}) { return shifted({ who, ban, h: 0 }).add('draft',
  { goods: [], spots: [], hours: ban, amounts: [], typed: 'Taverns must shut in the evening.', d: 21, s: 0 }); }
function lateIdea({ a = MAGDA, b = CLEM, sum = 20, take = [[22, 40], [23, 62], [24, 70]], d2 = 25 } = {}) {
  const w = world(); w.laws[0].fine = sum; for (const t of [MAGDA, CLEM, OSBERT]) comply(w, t, 10);
  w.keep(a, 22, [10, 11]).keep(b, d2, [9, 10]); for (const [d, total] of take) w.sell(a, d, 10).take(a, d, total);
  return w.fine(a, 22, 10, { sum, paid: sum }).add('idea', { scheme: 1, act: 'shift', who: a, from: -1, nth: 1, law: LAW, d: 22,
    s: 3 }).add('idea', { scheme: 1, act: 'shift', who: b, from: a, nth: 2, law: LAW, d: d2, s: 3 }); }
function informer({ who = MAGDA, d = 22, sum = 20, folk = [NED, 30, 31] } = {}) {
  const w = lawless({ who, nights: [], sum }).add('report', { who: NED, about: who, act: 'open', law: LAW, paid: 0, true: true, d,
    s: 3 }).fine(who, d, 3, { by: NED, sum, paid: sum });
  for (const x of folk) w.visit(x, who, d + 1, 10); return w; }
function afterHours({ who = MAGDA, sum = 20, folk = days(30, 49) } = {}) { const w = lawless({ who, sum, nights: [23] });
  for (const x of folk) w.visit(x, who, 23, 10); return w; }
function reward({ who = MAGDA, by = NED, paid = 10, d = 22, spent = 24, n = 3, price = 4 } = {}) {
  return lawless({ who, nights: [d] }).add('report', { who: by, about: who, act: 'open', law: LAW, paid, true: true, d, s: 3 }).sell(who,
    spent, 9, { buyer: by, n, price }); }
function debt({ who = MAGDA, d = 22, sum = 20, took = 62 } = {}) { return onlyLate(lawless({ who, nights: [d, d + 1], sum }), who,
  [[d, took]]); }
function deterred({ who = MAGDA, ban = [20, 0], sum = 20, to = 80,
  nights } = {}) { return raise(lawless({ who, ban, sum, ...(nights && { nights }) }), to).sell(who, 23, ban[0] / 2).keep(who, 28,
  USUAL[9].filter((x) => x < ban[0] / 2)); }
function rich({ who = MAGDA, nights = [22, 23, 24], coins = 824 } = {}) { const w = lawless({ who, nights }).fine(CLEM === who ? ODO
  : CLEM, 25, 10); for (const x of days(0, 202)) w.add('money', { who: x, coins: x === who ? coins : 50 + x, d: 28, s: 0 }); return w; }
function capped({ good = 'bread', price = 6, cap = 2, n = 61, sum = 20 } = {}) {
  const w = world({ do: 'cap', act: 'sell', who: undefined, when: undefined, obj: good, amt: { n: cap, unit: 'coin', per: 'item' } }),
    row = { made: good, named: good, price };
  w.sell(ODO, 23, 4, { ...row, n: n - 5 }).sell(ODO, 23, 5, { ...row, n: 5 }).fine(ODO, 23, 4,
    { act: 'sell', good, sum, paid: sum }).add('stock', { firm: 0, good, open: n, close: 0.2, soldOutSlot: 5, d: 23 });
  for (const d of days(21, 27)) for (const who of [1, 2, 77]) w.add('supper', { who, ate: true, good: 'bread', from: 'self', nights: 0, d,
    s: 9 }); return w; }
function again({ who = MAGDA, sum = 20 } = {}) { return lawless({ who, ban: [20, 4], sum, nights: [] }).keep(who, 21,
  [0, 9, 10, 11]).keep(who, 21, [0, 10, 11]).fine(who, 23, 0, { sum, paid: sum }); }
function aRat({ good = 'rat', typed = 'No keeping a rat.', sum = 4, n = 24 } = {}) {
  const w = world({ act: 'own', obj: good, who: undefined, when: undefined }, typed); w.laws[0].fine = sum;
  for (const d of [24, 31]) w.fine(JORY, d, 5, { act: 'keep', good, sum, paid: sum, spot: 1 });
    return w.add('hold', { who: JORY, good, n, d: 34, s: 11 }); }
function racket({ who = MAGDA, nights = [22, 23, 24] } = {}) { const w = lawless({ who, nights }); w.rules[0].act = 'noise';
  w.rules[0].who = undefined; return w.take(who, 22, 400).wake(NED, who, 24, 10); }

// ---- the tests ---------------------------------------------------------------------------------------------------------------
const NOT_BOUND = ['ff-gossip-05', 'ff-clerk-04', 'sh-headline-09', 'sh-headline-11', 'sh-petition-02',
  'sh-gossip-12', 'ff-gossip-09', 'ff-gossip-13', 'ff-notice-02'];
test('every line of the file is bound, or is one of the nine that cannot be proved', () => {
  const file = Object.values(LINES).filter((l) => l.file === 'hours').map((l) => l.id);
  assert.deepEqual(Object.keys(binders).sort(), file.filter((id) => !NOT_BOUND.includes(id)).sort());
    assert.deepEqual(Object.keys(CASES).sort(), Object.keys(binders).sort());
});

for (const [id, { towns, spoil }] of Object.entries(CASES)) test(id, () => {
  const before = failed.n;
  for (const [town, sentence, week] of towns) assert.ok(said(id, town(), week).some((x) => x.text === sentence),
    `wanted: ${sentence}\n   got: ${said(id, town(), week).map((x) => x.text).join('\n        ') || 'nothing'}`);
  const [town, sentence, week] = towns[0], first = sentence.split(' ')[0];
  for (const [why, change] of Object.entries(spoil)) { const w = town(); change(w); const left = said(id, w, week).map((x) => x.text);
    assert.deepEqual(left.filter((x) => x === sentence), [], `${why}, and it still says: ${first}...`); }
  assert.equal(failed.n, before, `a claim that fails its own check: ${JSON.stringify(failed.last)}`);
});

test('a keeper who is written down in the tavern is not one of the guests', () => {
  const keeps = { 'sh-gossip-04': [[20, 9], [SAT, 2]], 'sh-gossip-13': [[24, 2]], 'ff-gossip-06': [[23, 10]], 'ff-gossip-12': [[23, 10]],
    'sh-headline-05': [[33, 2]] };
  for (const [id, at] of Object.entries(keeps)) {
    const [town, sentence, week] = CASES[id].towns[0], w = town(); for (const [d, slot] of at) w.visit(MAGDA, MAGDA, d, slot);
    assert.ok(said(id, w, week).some((x) => x.text === sentence), id); }
});

test('nothing is said without a law, a week or a log', () => {
  for (const [id, bind] of Object.entries(binders)) for (const o of [{}, { days: WEEK }]) assert.deepEqual(bind(binder(createLog([]), o)),
    [], id);
});

test('people whom no slot names are in the claim', () => {
  const who = (id) => { const [town, sentence, week] = CASES[id].towns[0];
    return said(id, town(), week).find((x) => x.text === sentence).people; };
  assert.deepEqual(who('sh-gossip-02'), [NED, JORY]); assert.deepEqual(who('sh-petition-01'), [CLEM, MAGDA]);
    assert.deepEqual(who('sh-petition-04'), [ODO]);
  assert.deepEqual(who('ff-petition-05'), [JORY]); assert.deepEqual(who('ff-petition-06'), [MAGDA, NED]);
    assert.ok(who('ff-petition-02').includes(CLEM));
});

// ---- caught by the second reader: each of these towns once had the line said of it, and in each of them it is false --------------
const town = (id, n = 0) => CASES[id].towns[n][0]();
/** The same law under another id: L0 was here before the player, and C1 is the Crown's. */
const renamed = (id) => (w) => { w.id = id; for (const l of w.laws) if (l.law === LAW) l.law = id;
  w.recs = w.recs.map(([k, f]) => [k, f.law === LAW ? { ...f, law: id } : f]); };
const another = (id, more) => (w) => { w.laws.push({ law: id, op: 'start', typed: 'x', oldText: '', newText: 'x', fine: 0,
  d: 21, ...more }); };
const inJail = but('fine', () => true, { sum: 0, paid: 0, days: 2 });
const hidden = (w) => { w.firms.find((f) => f.firm === 6).paper = 40; w.keep(OSBERT, 14, [2, 8, 9]); };
const elsewhere = (w) => w.add('offence', { who: MAGDA, law: 'L2', act: 'open', good: null, seen: false, d: SUN, s: 2 });
// line, what is wrong, how the town differs, and then: the lie if it is not the first sentence of CASES, the week, the town.
const CAUGHT = [
  ['sh-gossip-01', 'the tavern was shut before too, and sold at the back door',
    (w) => w.alter('sale', () => true, { covert: true }).keep(MAGDA, 20, [8, 9])],
  ['sh-gossip-01', 'another rule of the law names that hour',
    (w) => w.rules.push({ do: 'require', act: 'work', when: { hours: [4, 12] } })],
  ['sh-gossip-01', 'the tavern has moved, and may be past the stone',
    (w) => w.firms.push({ firm: 4, op: 'move', paper: MAGDA, purse: MAGDA, spot: 9, d: 15 })],
  ['sh-gossip-02', 'they went and got nothing', without('sale', (f) => f.d > 20)],
  ['sh-gossip-02', 'nobody opens then any more', (w) => w.keep(MAGDA, 26, [8, 9])],
  ['sh-gossip-02', 'one tavern had no such reason until next week', but('why', (f) => f.who === OSBERT, { d: 29 })],
  ['sh-gossip-03', 'slept under the arch', but('sleep', () => true, { spot: 18 })],
  ['sh-gossip-13', 'two hands were at work there', (w) => { w.alone = false; }],
  ['sh-headline-03', 'the taverns were loud until the ban began', (w) => { w.rules[0].when.hours = [20, 0]; w.keep(CLEM, 21, [8, 9]); }],
  ['sh-headline-03', 'one of those woken was a sailor', (w) => w.wake(210, MAGDA, SUN, 2), /woke four residents/],
  ['sh-gossip-10', 'the change was about something else as well', (w) => { w.rules = [...w.rules, { do: 'tax', act: 'sell', obj: 'ale',
    amt: { n: 1, unit: 'coin' } }]; }],
  ['sh-headline-01', 'the ban begins at ten at night',
    (w) => { w.rules[0].when.hours = [22, 0]; w.recs = w.recs.concat([MAGDA, CLEM, OSBERT]
    .map((x) => ['sale', { seller: x, buyer: JORY, made: 'ale', named: 'ale', n: 1, price: 4, spot: 9, d: 20, slot: 11 }])); },
    /Evening ban[^]*ten at night/],
  ['sh-headline-06', 'the bakery was open then', (w) => w.keep(ODO, 14, [2, 3, 4, 5])],
  ['sh-headline-06', 'a tavern in another name had the hour first', hidden],
  ['sh-petition-01', 'the bakery was open then', (w) => w.keep(ODO, 14, [2, 3, 4, 5])],
  ['sh-petition-01', 'a tavern in another name had the hour first', hidden],
  ['sh-petition-01', 'a third had the hour a week before', (w) => w.keep(OSBERT, 14, [2, 8]).keep(OSBERT, 16, USUAL[9])],
  ['sh-petition-01', 'the rival breaks another law',
    (w) => w.add('offence', { who: CLEM, law: 'L2', act: 'open', good: null, seen: true, d: 25, s: 2 })],
  ['sh-headline-08', 'nobody counted the other smithy', (w) => { w.uncounted = (f, d) => f === 19 && d === 24; }],
  ['sh-notice-03', 'another law was broken by it', elsewhere],
  ['sh-notice-03', 'another law has a ban in it', another('L2', { do: ['ban'] })],
  ['sh-notice-03', 'the law has a rule for taverns alone',
    (w) => w.rules.push({ do: 'ban', act: 'noise', who: ['tavernkeeper'], when: { hours: [2, 6] } })],
  ['sh-caption-05', 'another law was broken by it', (w) => elsewhere(w).alter('offence', () => true, { d: 22 })],
  ['sh-petition-03', 'it is not your law', renamed('L0')],
  ['sh-notice-01', 'the magistrate did not order it', renamed('C1')],
  ['sh-petition-03', 'they went last week',
    (w) => w.alter('job', () => true, { d: 34 }).alter('visit', (f) => f.d === 25, { d: 33 }), null, [28, 34]],
  ['sh-petition-03', 'they have left that shop', (w) => w.add('job', { firm: 0, who: JORY, op: 'quit', why: 'x', d: 26, s: 3 })],
  ['sh-petition-03', 'the shop is shut today',
    (w) => w.keep(ODO, SUN, []), /start work at ten in the morning/, WEEK, () => commuter({ h: 4 })],
  ['sh-petition-04', 'the bakery is shut today',
    (w) => w.keep(ODO, SUN, []), /empties at ten in the morning/, WEEK, () => town('sh-petition-04', 1)],
  ['sh-petition-04', 'one of them was a sailor',
    (w) => w.alter('visit', (f) => f.who === NED, { who: 210 }).alter('sale', (f) => f.buyer === NED,
    { buyer: 210 })],
  ['sh-petition-04', 'one of them keeps the tavern', (w) => w.alter('visit', (f) => f.who === NED, { who: CLEM }).alter('sale',
    (f) => f.buyer === NED, { buyer: CLEM })],
  ['sh-clerk-04', 'it was passed on another Monday', () => {}, null, [28, 34]],
  ['sh-clerk-04', 'somebody was caught, and only the fine is on record', (w) => w.fine(CLEM, 24, 10)],
  ['sh-headline-03', 'somebody was caught, and only the fine is on record', (w) => w.fine(REUBEN, SAT, 10)],
  ['sh-petition-01', 'the rival was caught at it', (w) => w.fine(CLEM, 25, 2, { law: 'L2' })],
  ['ff-clerk-02', 'the offences are others, that nobody saw', but('offence', () => true, { seen: false, s: 11 })],
  ['ff-gossip-04', 'those were days of last week', () => {}, null, [28, 34]],
  ['ff-gossip-06', 'they went to the cells instead', inJail, /The fine was nothing/],
  ['ff-headline-02', 'the law taxes as well', (w) => w.rules.push({ do: 'tax', act: 'sell', obj: 'ale', amt: { n: 1, unit: 'coin' } })],
  ['ff-headline-04', 'there were two fines that night', (w) => w.fine(MAGDA, 22, 11)],
  ['ff-headline-04', 'another fine is still owed', (w) => w.fine(MAGDA, 21, 5, { law: 'L2', paid: 0 })],
  ['ff-headline-04', 'the takings may be those of a second tavern',
    (w) => w.firms.push({ firm: 7, op: 'split', paper: MAGDA, purse: MAGDA, spot: 9, d: 15 })],
  ['ff-headline-06', 'another tavern still opens late', (w) => w.keep(CLEM, 28, [8, 9, 10])],
  ['ff-headline-08', 'somebody was fined more, and friends paid',
    (w) => { for (const p of [60, 61, 62, 63]) w.fine(50, 23, 5, { payer: p }); }],
  ['ff-headline-11', 'the cap is for some hours only', (w) => { w.rules[0].when = { hours: [18, 20] }; }],
  ['ff-headline-11', 'the cap is on a week', (w) => { w.rules[0].amt.per = 'week'; }],
  ['ff-headline-11', 'the law forbids selling at that hour too',
    (w) => w.rules.push({ do: 'ban', act: 'sell', obj: 'bread', when: { hours: [6, 10] } })],
  ['ff-headline-11', 'some went as cake', (w) => w.sell(ODO, 23, 5, { made: 'bread', named: 'cake', n: 3, price: 6 }), /sold all 64/],
  ['ff-caption-01', 'they went to the cells instead', inJail, /pays nothing/],
  ['ff-caption-03', 'they were fined twice', (w) => w.fine(MAGDA, 23, 11)],
  ['ff-caption-06', 'it is open at daybreak, when this is shown', (w) => w.keep(MAGDA, 28, [3, 8, 9])],
  ['ff-notice-01', 'nobody wrote down who paid the other',
    (w) => w.fine(50, 25, 5, { payer: undefined }), /four. Persons paying them: one/],
  ['ff-petition-02', 'the law is about one street', (w) => { w.rules[0].at = ['cod_row']; }],
  ['ff-petition-02', 'there were two fines that night', (w) => w.fine(MAGDA, 22, 11)],
  ['ff-petition-02', 'the petitioner shuts earlier now', (w) => { for (const t of [CLEM, OSBERT]) w.keep(t, 26, [7, 8]); }],
  ['ff-petition-05', 'one week it was for a cat', but('fine', (f) => f.d === 24, { good: 'cat' })],
  ['ff-clerk-02', 'they owe a fine under another law', (w) => w.fine(MAGDA, 25, 5, { law: 'L2', paid: 0 })],
];
for (const [id, what, change, lie, week, make] of CAUGHT) test(`${id}: not when ${what}`, () => {
  const [first, sentence, usual] = CASES[id].towns[0], w = (make ?? first)(); change(w);
  const left = said(id, w, week ?? usual).map((x) => x.text);
  assert.deepEqual(left.filter((x) => (lie ? lie.test(x) : x === sentence)), []);
});

test('a caption with an hour in it is shown at that hour', () => {
  for (const id of ['sh-caption-01', 'sh-caption-02', 'sh-caption-05', 'ff-caption-05']) for (const [make, , week] of CASES[id].towns) {
    const w = make(), log = logOf(w), made = said(id, w, week); assert.ok(made.length, id);
    for (const x of made) { const e = log.get(x.refs[0]); assert.equal(e.k, 'SALE', id);
      if (x.fills.hour) assert.equal(e.slot, x.fills.hour.value, id); } }
});

test('every line that is signed is bound, and every line that is bound is signed by somebody who did not write it', () => {
  const signed = JSON.parse(readFileSync(new URL('./hours.reviewed.json', import.meta.url), 'utf8'));
  assert.deepEqual(signed.map((x) => x.id).sort(), Object.keys(binders).sort());
  for (const x of signed) assert.equal(x.by, 'factcheck-hours');
});
