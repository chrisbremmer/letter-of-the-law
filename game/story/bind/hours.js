// Binders for lab/writing/hours.json: shifted hours (sh) and fines taken for a price (ff). tests/tale/BINDERS.md says how they work.
// story/paper.js calls each one with the c of story/claims.js. Make that c with `speech` for gossip and petitions.
//
// WHERE THE FACTS COME FROM
//   Whose shop it is    FIRM: owner, name on the board and spot, as they stood on the last day of the week. Spot 9 is a tavern.
//   When it is open     HOURS holds a mask, bit h for slot h, and a query cannot look inside one. So masks are read here, and the
//                       condition asks for the very mask, or counts the days with one of the masks that have that bit.
//   An hour in print    A mask cannot be printed either. The hour is asked of a record that has it: JOB's startSlot (the first hour a
//                       shop opens), a SALE made in that hour, or whoever was woken or came in then.
//   The hours of a law  LAW does not hold them, so they are read from the rules in the statute book, as they stood that week. The log
//                       must have seen the same number of changes as the book.
// "Now" and "today" are the last day of the week, a Sunday; "yesterday" is the Saturday; "last night" is the night between them.
//
// Not bound: ff-gossip-05 (RERUN is a week without the law, not without the offence), ff-clerk-04 (said while the law is written, when
// only DRAFT exists, and DRAFT does not say which amount the clerk supplied; INCOME has days, not nights), sh-headline-09 (PATROL says
// "the tavern", and there are three), sh-headline-11 (no record of who was on time), sh-petition-02 (PETITION does not say which hour
// was asked for). Taken out by the second reader: ff-gossip-13 (gossip sums up the week, and "it's only Thursday" is false on Sunday);
// sh-gossip-12, ff-gossip-09 and ff-notice-02 (each gives a reason for the price of ale, and no record says why a price changed: it
// drifts every day by itself).
import { CAST } from '../../data/roster.js';
import { goodName, hour, quote } from '../text.js';

const TAVERN = 9, BAKERY = 10, WORKSHOP = 11, RESIDENTS = 203, PLENTY = 1e9;
const STREETS = [1, 2, 3, 4, 5, 6], EVENING = [9, 10];                                  // six to ten, as the clerk reads "evening"
const DRINKS = ['ale', 'gin', 'cordial'], ODD = [2, 4, 5, 3, 1, 1, 2, 2, 1, 0, 0, 1];      // ODD: how strange an hour is for a drink
const bit = (mask, h) => (mask >> h & 1) === 1;
const back = (h) => (h + 11) % 12;
/** A list for `where`. A pair of numbers would be taken for a range, so a pair says one of them twice. */
const list = (xs) => (xs.length === 2 ? [...xs, xs[0]] : xs);
/** How many came to that shop, without its keeper: VISIT is who was there, and may hold whoever keeps it. */
const guests = (t, where) => ({ get: 'minus', a: distinct('VISIT', { firm: t.firm, ...where }, 'who'),
  b: distinct('VISIT', { firm: t.firm, ...where, who: t.who }, 'who') });
const isResident = (id) => id >= 0 && id < RESIDENTS;
const flat = (xs) => xs.flat().filter(Boolean);
const uniq = (xs) => [...new Set(xs)];

// ---- the log, asked in the ways these lines need ---------------------------------------------------------------------
const count = (k, where) => ({ k, where, get: 'count' });
const sum = (k, where, of) => ({ k, where, get: 'sum', of });
const distinct = (k, where, of) => ({ k, where, get: 'distinct', of });
const last = (k, where, of) => ({ k, where, get: 'last', of });
const first = (k, where, of) => ({ k, where, get: 'first', of });
const end = (c) => c.week[1];
/** The condition that a query gives what it gives now, provided that is something. */
const pin = (c, q) => { const v = c.ask(q); return v === null ? c.is(q, '==', NaN) : c.is(q, '==', v); };

const KNOWN = new WeakMap();                              // c -> what was already read for it
const once = (c, key, read) => { const m = KNOWN.get(c) ?? KNOWN.set(c, new Map()).get(c); if (!m.has(key)) m.set(key, read());
  return m.get(key); };
/** HOURS of one shop on one day: the row, or undefined. */
const hoursOn = (c, firm, d) => once(c, 'hours', () => new Map(c.all('HOURS', {}).map((r) => [`${r.firm} ${r.d}`, r]))).get(`${firm} ${d}`);
const open = (c, firm, d, h) => bit(hoursOn(c, firm, d)?.mask ?? 0, h);
/** All masks in the log with any of these hours in them. */
const masks = (c, hours) => list(uniq(c.all('HOURS', {}).map((r) => r.mask)).filter((m) => hours.some((h) => bit(m, h))));
const daysOpen = (c, firm, from, to, hours) => count('HOURS', { firm, d: [from, to], mask: masks(c, hours) });
const maskOn = (c, firm, d) => pin(c, last('HOURS', { firm, d }, 'mask'));
/** Did it open at h that day, having been shut before? At midnight the hour before belongs to the day before. */
const opens = (c, firm, d, h) => open(c, firm, d, h) && !open(c, firm, h ? d : d - 1, back(h)) && Boolean(hoursOn(c, firm, h ? d : d - 1));
const opensProof = (c, firm, d, h) => [maskOn(c, firm, d), h === 0 && maskOn(c, firm, d - 1)];
/** Shuts at h: open in the block before, and not in this one. */
const shuts = (c, firm, d, h) => h > 0 && open(c, firm, d, h - 1) && !open(c, firm, d, h);

/** The shops at one kind of spot, each with one owner who is also the name on the board, and still trading. */
function shops(c, spot) {
  const upTo = [0, end(c)];
  return once(c, `shops ${spot}`, () => uniq(c.all('FIRM', { spot, d: upTo }).map((e) => e.firm)).map((firm) => {
    const is = (of) => last('FIRM', { firm, d: upTo }, of), who = c.ask(is('purse'));
    return { firm, who, spot, proof: [c.is(is('paper'), '==', who), c.is(is('purse'), '==', who), c.is(is('spot'), '==', spot),
      // it never moved, perhaps past the stone, and its owner has no other shop whose sales could be taken for these
      c.is(count('FIRM', { firm, op: ['ruin', 'move'], d: upTo }), '==', 0),
      c.is(distinct('FIRM', { purse: who, d: upTo }, 'firm'), '==', 1)] };
  }).filter((t) => isResident(t.who) && t.proof.every((w) => c.holds(w))));
}
const taverns = (c) => shops(c, TAVERN);
const howManyTaverns = (c) => distinct('FIRM', { spot: TAVERN, d: [0, end(c)] }, 'firm');
/** Every tavern there has been, with the proof that none is missing, or nothing if one has gone or cannot be told. */
const allTaverns = (c) => { const all = taverns(c), known = c.is(howManyTaverns(c), '==', all.length);
  return all.length && c.holds(known) ? { all, proof: [known, ...all.flatMap((t) => t.proof)] } : null; };
const shopOf = (c, who) => [TAVERN, BAKERY, WORKSHOP].flatMap((s) => shops(c, s)).find((t) => t.who === who);

/** Every bakery, tavern and workshop there has been, whoever owns it and in whatever name. */
const anyShop = (c) => list(uniq(c.all('FIRM', { spot: [TAVERN, BAKERY, WORKSHOP], d: [0, end(c)] }).map((e) => e.firm)));
/** A sale over that counter in that hour, and not on the quiet, asked for the hour. */
const saleAt = (t, d, h, more = {}) => first('SALE', { seller: t.who, spot: t.spot, d, slot: h, covert: 0, ...more }, 'slot');
/** The shop was open in that hour, and the log has a sale to print it from. A sale alone could be one at the back door. */
const wasOpen = (c, t, d, h) => [c.is(saleAt(t, d, h), '==', h), c.is(daysOpen(c, t.firm, d, d, [h]), '==', 1)];
/** A sale in that very hour: the first ref of a caption is the moment it is shown at, and HOURS and WHY are stamped daybreak. */
const moment = (c, t, d, h) => c.all('SALE', { seller: t.who, spot: t.spot, d, slot: h, covert: 0 })[0];
/** Nothing of the kind was broken. OFFENCE is written by sin(), which may be only for those not caught: the rest have a FINE. */
const unbroken = (c, where) => ['OFFENCE', 'FINE'].map((k) => c.is(count(k, where), '==', 0));
/** No law at all was broken by whoever keeps it. */
const lawful = (c, t, from, to) => unbroken(c, { who: t.who, d: [from, to] });
/** A record that says the shop was open from h that day. */
const openedAt = (c, t, d, h) => { const job = first('JOB', { firm: t.firm, d }, 'startSlot');
  return c.ask(job) === h ? job : saleAt(t, d, h); };

// ---- the law, as it stood that week -----------------------------------------------------------------------------------
const law = (c, where = {}) => ({ law: c.law.id, d: [0, end(c)], ...where });
const began = (c) => c.ask(first('LAW', law(c, { op: 'start' }), 'd'));
const termWeek = (c, d) => c.ask({ get: 'term', where: { d }, of: 'week' });
/** The book keeps the old rules beside every change. The first change after that week therefore has the rules of that week. */
function rulesIn(c, week) {
  const later = (c.law.history ?? []).find((h) => h.week > week && h.oldRules && h.op !== 'start');
  return later ? later.oldRules : c.law.rules;
}
/** In force all week, and changed as often as the book says it was. unchanged: never changed at all. */
const inForce = (c, { unchanged = true } = {}) => {
  const week = termWeek(c, end(c)), n = (c.law.history ?? []).filter((h) => h.op === 'amend' && h.week <= week).length;
  return [c.is(count('LAW', law(c, { op: 'start', d: [0, c.week[0]] })), '==', 1),
    c.is(count('LAW', law(c, { op: ['repeal', 'expire', 'suspend', 'exempt'] })), '==', 0),
    c.is(count('LAW', law(c, { op: 'amend' })), '==', unchanged ? 0 : n)]; };
/** Written by the player: not what they found, and not the Crown's. */
const isPlayers = (c) => /^L[1-9]/.test(c.law.id);
/** Does any rule of the law, or the player's own wording, name this hour? */
const names = (c, h) => rulesIn(c, termWeek(c, end(c))).some((r) => r.when?.hours?.some((x) => x % 24 === h * 2))
  || new RegExp(`\\b(${hour(h, { short: true })}|${h * 2}|${h % 6 * 2 || 12})\\b`, 'i').test(c.law.typed);
/** No other law could forbid the same thing: each has been struck out, or never held a ban of any kind. */
const noOtherBan = (c) => uniq(c.all('LAW', { d: [0, end(c)] }).map((e) => e.law)).filter((id) => id !== c.law.id).map((id) => {
  const of = { law: id, d: [0, end(c)] }, over = c.is(last('LAW', of, 'op'), '==', 'repeal'); return c.holds(over) ? over
    : c.is(count('LAW', { ...of, do: ['ban', 'schedule', 'license'] }), '==', 0); });

const MORE = ['is', 'if', 'after', 'unless', 'to'];       // a rule with any of these does not hold for everybody at every such hour
const only = (words, allowed) => words === undefined || [words].flat().some((w) => allowed.includes(w));
/**
 * The hours in which these rules forbid one of these acts: { do, from, to, slots }, all in slots. Null unless one plain rule says so.
 * tavern: it must hold for taverns. Leave it out for somebody who was fined, whom it plainly holds for.
 */
function forbidden(rules, acts, { tavern = false, good = null } = {}) {
  const mine = rules.filter((r) => ['ban', 'schedule'].includes(r.do) && acts.includes(r.act)); if (mine.length !== 1) return null;
  const [r] = mine, w = r.when ?? {}; if (MORE.some((k) => r[k] !== undefined) || w.days || w.season || w.weather || !w.hours) return null;
  if (tavern && !(only(r.who, ['everyone', 'tavernkeeper']) && only(r.at, ['town', 'tavern']))) return null;
  if (tavern && r.act === 'open' && r.obj !== undefined) return null;
  if (good && !(r.obj !== undefined && only(r.obj, [good, DRINKS.includes(good) ? 'drink' : good]))) return null;
  let [from, to] = w.hours.map((h) => h % 24); if (from % 2 || to % 2 || from === to) return null;
  if (r.do === 'schedule') [from, to] = [to, from];
  const slots = []; for (let s = from / 2; s !== to / 2; s = (s + 1) % 12) slots.push(s);
  return { do: r.do, from: from / 2, to: to / 2, slots };
}
/** The hours in which that week's law keeps taverns shut, or keeps ale unsold, or keeps the town quiet. With `proof`. */
function curfew(c, kind = 'open', opt) {
  if (!c.law || !c.week || began(c) === null) return null;
  const rules = rulesIn(c, termWeek(c, end(c))), hrs = kind === 'open' ? forbidden(rules, ['open'], { tavern: true })
    : kind === 'ale' ? forbidden(rules, ['sell'], { tavern: true, good: 'ale' })
      : kind === 'noise' ? (rules.some((r) => r.act === 'music' || (r.act === 'noise' && (r.who || r.at))) ? null
        : forbidden(rules, ['noise'])) : forbidden(rules, ['open']);
  if (!hrs) return null;
  const proof = [c.does(hrs.do), ...inForce(c, opt)]; return proof.every((w) => c.holds(w)) ? { ...hrs, proof } : null;
}
const allEvening = (hrs) => EVENING.every((s) => hrs.slots.includes(s));
const startsLate = (hrs) => hrs.from >= 9;
/** How far into the night an hour is, counted from six in the evening. */
const intoNight = (h) => (h + 3) % 12;

/**
 * The hours a shop took up because of the law: { h, day, when, hour, why, score }. h is an hour it opens at, having been shut before.
 * It is not a usual hour, not one it kept on the day before the law, not a forbidden one, and the log has the law as the cause on the
 * day it was taken up. now: still so on every day since, and `day` is the last of the week. Else `day` is that first day, in the week.
 */
function moves(c, t, hrs, { now = true, upTo = end(c) } = {}) {
  const from = began(c), out = [];
  for (const why of c.all('WHY', { who: t.who, act: 'shift', law: c.law.id, change: null, d: now ? [from, upTo] : c.week })) {
    for (let h = 0; h < 12; h++) {
      // Laws begin on a Monday. A shop that was open until midnight on the Sunday first opens at midnight on the Tuesday.
      const day = now ? upTo : h === 0 && !opens(c, t.firm, why.d, 0) && why.d < end(c) ? why.d + 1 : why.d;
      if (!opens(c, t.firm, day, h) || !(h ? opens(c, t.firm, why.d, h) : open(c, t.firm, why.d, 0)) || hrs.slots.includes(h)) continue;
      const when = flat([t.proof, opensProof(c, t.firm, day, h), pin(c, last('HOURS', { firm: t.firm, d: day }, 'usual')),
        c.is(daysOpen(c, t.firm, from - 1, why.d - 1, [h]), '==', 0), c.is(count('HOURS', { firm: t.firm, d: from - 1 }), '==', 1),
        c.is(daysOpen(c, t.firm, why.d, day, [h]), '==', day - why.d + 1),
        c.is(count('WHY', { who: t.who, act: 'shift', law: c.law.id, change: null, d: why.d }), '>=', 1)]);
      if (bit(hoursOn(c, t.firm, day).usual, h) || !when.every((w) => c.holds(w)) || out.some((m) => m.h === h && m.day === day)) continue;
      out.push({ h, day, since: why.d, why, when, hour: openedAt(c, t, day, h), score: ODD[h], refs: [why, hoursOn(c, t.firm, day)] }); } }
  return out;
}
/** Shut in all the forbidden hours of these days. */
const keeps = (c, t, hrs, from, to) => c.is(daysOpen(c, t.firm, from, to, hrs.slots), '==', 0);
/** Every tavern and every hour it took up because of the law, as make(t, move) tells it. */
const moved = (c, hrs, make, opt) => (hrs ? taverns(c).flatMap((t) => moves(c, t, hrs, opt).flatMap((m) => make(t, m) ?? [])) : [])
  .filter((x) => x.when.every((w) => c.holds(w)));
const told = (c, xs) => xs.filter((x) => x && x.when.every((w) => c.holds(w)));

// ---- noise ----------------------------------------------------------------------------------------------------------
/** What makes a noise when it is open: taverns, and workshops that are not a weaver's. Null if it cannot be told whose one is. */
function loud(c) {
  const all = [];
  for (const spot of [TAVERN, WORKSHOP]) {
    const known = shops(c, spot); if (known.length !== c.ask(distinct('FIRM', { spot, d: [0, end(c)] }, 'firm'))) return null;
    all.push(...known.filter((t) => spot === TAVERN || c.ask({ get: 'person', where: { who: t.who }, of: 'trade' }) !== 'weaver')); }
  return all;
}
const isSmith = (c, t) => c.is({ get: 'person', where: { who: t.who }, of: 'trade' }, '==', 'smith');
/** Nothing loud ran, and nobody was woken, in the forbidden hours that began on day d. */
function quiet(c, hrs, d) {
  const noisy = loud(c); if (!noisy) return null;
  const cut = hrs.slots.indexOf(0), parts = cut > 0 ? [[d, hrs.slots.slice(0, cut)], [d + 1, hrs.slots.slice(cut)]] : [[d, hrs.slots]];
  return parts.flatMap(([day, slots]) => [...noisy.flatMap((t) => [...t.proof, c.is(count('HOURS', { firm: t.firm, d: day }), '==', 1),
    c.is(daysOpen(c, t.firm, day, day, slots), '==', 0)]), c.is(count('WOKEN', { d: day, s: list(slots) }), '==', 0)]);
}
/** Those woken last night by a shop that took up that hour because of the law: { e, t, m, woken, night }. night: the day it began. */
function wokenLastNight(c, hrs) {
  const night = end(c) - 1, out = [];
  for (const t of loud(c) ?? []) for (const m of moves(c, t, hrs)) {
    const d = m.h <= 2 ? night + 1 : m.h >= 9 ? night : null; if (d === null || m.since > d) continue;
    // residents only: a sailor is not one, and it must have opened in that hour on that night too
    const at = { firm: t.firm, d, s: m.h }, folk = c.all('WOKEN', at).filter((w) => isResident(w.who)), [e] = folk;
    if (e && opens(c, t.firm, d, m.h)) out.push({ e, t, m: { ...m, when: [...m.when, ...flat(opensProof(c, t.firm, d, m.h))] }, night,
      woken: distinct('WOKEN', { ...at, who: list(uniq(folk.map((w) => w.who))) }, 'who') }); }
  return out;
}

// ---- fines ----------------------------------------------------------------------------------------------------------
/** Fines of one person who pays for themself, and the proof that all of them were paid in full. */
const fines = (who, where) => ({ who, payer: who, ...where });
const settled = (c, where) => { const owed = c.ask(sum('FINE', where, 'sum'));
  // A night in the cells is a FINE of nothing: that is not paid.
  return [c.is(count('FINE', { ...where, sum: [-PLENTY, 1e-6] }), '==', 0),
    c.is(sum('FINE', where, 'sum'), '==', owed), c.is(sum('FINE', where, 'paid'), '==', owed)]; };
const fined = (c, where) => uniq(c.all('FINE', where).filter((e) => e.who === e.payer && isResident(e.who)).map((e) => e.who));
const costs = (c, e) => c.is(first('FINE', { id: e.id }, 'sum'), '>', 0);
/** Somebody is written down as having paid each of that week's fines. One without a payer would be left out of a count of them. */
const allNamed = (c) => c.is(count('FINE', { d: c.week, payer: [null, -1, -2, -9] }), '==', 0);
/** The only fine they had that day, so that what is printed is all it cost them. */
const oneFine = (c, e) => c.is(count('FINE', { who: e.who, d: e.d }), '==', 1);
/** The day's takings, where every sale of that day fits `where`: INCOME has the sum, but not the hour. */
function takings(c, who, d, where) {
  const all = count('SALE', { seller: who, d }), n = c.ask(all); if (!n) return null;
  return { q: sum('INCOME', { who, source: 'takings', d }, 'sum'),
    when: [c.is(all, '==', n), c.is(count('SALE', { seller: who, d, ...where }), '==', n)] };
}
/** The takings of a night: all sales of the day after six, and none after midnight. */
const nightly = (c, t, d) => { const x = d < end(c) ? takings(c, t.who, d, { spot: t.spot, slot: [9, 11] }) : null;
  return x && { ...x, when: [...x.when, c.is(count('SALE', { seller: t.who, d: d + 1, slot: [0, 2] }), '==', 0)] }; };
/** The last change of the law, if it raised the fine: { e, day, before, after, when }. */
function raised(c) {
  if (!c.law || !c.week) return null;
  const e = c.all('LAW', law(c, { op: 'amend' })).at(-1); if (!e) return null;
  const before = last('LAW', { law: c.law.id, d: [0, e.d - 1] }, 'fine'), after = first('LAW', { id: e.id }, 'fine'), old = c.ask(before);
  return { e, day: e.d, before, after, old, when: [c.is(before, '>', 0), pin(c, before), c.is(after, '>', old)] };
}
/** The hours in which the law forbids opening late, whoever it is for: it begins in the evening. */
const lateHours = (c, opt) => { const hrs = curfew(c, 'late', opt); return hrs && startsLate(hrs) ? hrs : null; };
const breaking = (c, who) => c.is(count('OFFENCE', { who, law: c.law.id, d: end(c) }), '>=', 1);
const exact = (coins) => Number.isInteger(coins) || (coins < 10 && Number.isInteger(Math.round(coins * 6e6) / 1e6));
const ale = (t, d) => last('PRICE', { seller: t.who, made: 'ale', named: 'ale', d }, 'price');
/** One claim for each person whom the law has fined, for as long as make() has something to say. */
const eachFined = (c, where, make) => (c.law && c.week ? told(c, fined(c, { law: c.law.id, d: [0, end(c)], ...where }).map(make)) : []);

export default {
  // ===== shifted hours ===================================================================================================
  'sh-gossip-01': (c) => {
    // the law names `to`
    const hrs = curfew(c); return moved(c, hrs, (t, m) => (names(c, m.h) || !shuts(c, t.firm, m.day, hrs.from) ? null : {
      fills: { first: c.first(t.who), before: c.hour(saleAt(t, began(c) - 1, hrs.from)), hour: c.hour(m.hour) },
      // the ban, the hour it leaves out, the law as cause
      when: [...hrs.proof, ...m.when, saysSo(c),                                            // the words that do not mention {hour}
        ...wasOpen(c, t, began(c) - 1, hrs.from),                                           // open past {before} until that law
        keeps(c, t, hrs, m.since, m.day)],                                                  // shuts at {before} now
      refs: m.refs, score: m.score })); },

  'sh-gossip-02': (c) => {
    const hrs = curfew(c) ?? curfew(c, 'ale'), every = hrs && allTaverns(c); if (!every) return [];
    const { all, proof } = every, was = began(c) - 1, late = all.filter((t) => open(c, t.firm, was, hrs.from));
    const sold = first('SALE', { seller: late.map((t) => t.who), spot: TAVERN, d: was, slot: hrs.from, covert: 0 }, 'slot'),
      firm = all.map((t) => t.firm);
    const shut = [...hrs.proof, ...proof, c.is(sold, '==', hrs.from), c.is(count('HOURS', { firm, d: c.week }), '==', 7 * all.length),
      c.is(count('HOURS', { firm, d: c.week, mask: masks(c, [hrs.from]) }), '==', 0),       // no tavern was open at {before} this week
      c.is(count('SALE', { made: DRINKS, d: c.week, slot: hrs.from }), '==', 0),            // nor was a drink sold anywhere else
      // the law did it
      ...late.map((t) => c.is(count('WHY', { who: t.who, act: ['shift', 'open'], law: c.law.id, change: null,
        d: [began(c), end(c)] }), '>=', 1))];
    if (!late.length || !shut.every((w) => c.holds(w))) return [];
    const byHour = new Map(); for (const v of c.all('VISIT', { firm, d: c.week }))
      if (!hrs.slots.includes(v.slot) && isResident(v.who) && !all.some((t) => t.who === v.who)) byHour.set(v.slot,
        [...(byHour.get(v.slot) ?? []), v]);
    return told(c, [...byHour].map(([h, visits]) => {
      const you = visits[0], friend = visits.find((v) => v.who !== you.who); if (!friend) return null;
      // each was there, and each was served; and a tavern still opens then
      const drinks = { seller: all.map((t) => t.who), spot: TAVERN, made: DRINKS, d: c.week, slot: h, covert: 0 };
      const been = (v) => [c.is(count('VISIT', { who: v.who, firm, d: c.week, slot: h }), '>=', 1),
        c.is(count('SALE', { ...drinks, buyer: v.who }), '>=', 1)];
      return { fills: { before: c.hour(sold), hour: c.hour(friend, 'slot'), friend: c.first(friend, 'who') },
        when: [...shut, ...been(you), ...been(friend),
          c.is(count('HOURS', { firm, d: end(c), mask: masks(c, [h]) }), '>=', 1),
          c.is(first('VISIT', { firm, d: you.d, slot: h, who: you.who }, 'who'), '!=', friend.who)],
        refs: [friend, you], people: [you.who], score: ODD[h] }; })); },

  'sh-gossip-03': (c) => {
    const hrs = curfew(c); return !hrs || !allEvening(hrs) ? [] : moved(c, hrs, (t, m) => (m.h < 1 || m.h > 10 ? null
      : c.all('VISIT', { firm: t.firm, slot: m.h, d: [Math.max(m.since, c.week[0]), m.day] }).filter((v) => isResident(v.who)).map((v) => ({
        fills: { friend: c.first(v, 'who'), hour: c.hour(v, 'slot'), first: c.first(t.who) },
        when: [...hrs.proof, ...m.when, keeps(c, t, hrs, m.since, m.day),
          c.is(first('VISIT', { firm: t.firm, d: v.d, slot: m.h, who: v.who }, 'who'), '!=', t.who),
          // up, and back to bed: in a house, and not in the cells or under the arch
          ...[m.h - 1, m.h + 1].map((slot) => c.is(count('SLEEP', { who: v.who, d: v.d, slot, spot: STREETS }), '>=', 1)),
          // "had a drink"
          c.is(count('SALE', { seller: t.who, buyer: v.who, spot: t.spot, made: DRINKS, d: v.d, slot: m.h }), '>=', 1)],
        refs: [v, ...m.refs], score: m.score })))); },

  'sh-gossip-04': (c) => {
    const hrs = curfew(c); return !hrs || !allEvening(hrs) ? [] : moved(c, hrs, (t, m) => {
      const day = end(c) - 1, before = guests(t, { d: began(c) - 1, slot: EVENING });
      const now = guests(t, { d: day, slot: m.h }), you = c.all('VISIT', { firm: t.firm, d: day, slot: m.h }).find((v) => isResident(v.who)
        && v.who !== t.who);
      return !you || m.since > day ? null : { fills: { first: c.first(t.who), before: c.count(before), count: c.count(now),
        hour: c.hour(you, 'slot') },
        when: [...hrs.proof, ...m.when, keeps(c, t, hrs, m.since, m.day), c.is(before, '>=', 2), c.is(now, '>=', c.ask(before)),
          pin(c, before),
          // one of "us"
          c.is(count('VISIT', { who: you.who, firm: t.firm, d: day, slot: m.h }), '>=', 1)],
        refs: [you, ...m.refs], people: [you.who], score: c.ask(now) - c.ask(before) }; }); },

  'sh-gossip-05': (c) => copied(c, (f) => ({
    fills: { first: c.first(f.t.who), hour: c.hour(f.m.hour), friend: c.first(f.by.who) }, when: f.when, refs: [f.idea, f.source],
      score: f.m.score })),

  'sh-gossip-06': (c) => {
    // The hour the quiet ends has to come from the log, so this is told only of somebody woken in that very hour.
    const hrs = curfew(c, 'noise'); return !hrs ? []
      : told(c, wokenLastNight(c, hrs).filter((x) => x.m.h === hrs.to && startsLate(hrs)).map(({ e, t, m, night }) => {
      const still = quiet(c, hrs, night), was = saleAt(t, began(c) - 1, hrs.from); return still && isResident(e.who) && {
        fills: { before: c.hour(was), after: c.hour(e, 's'), hour: c.hour(e, 's') },
        when: [...hrs.proof, ...m.when, c.is(was, '==', hrs.from), ...still, c.is(first('WOKEN', { id: e.id }, 's'), '==', hrs.to)],
        refs: [e, ...m.refs], people: [e.who], score: m.score }; })); },

  'sh-gossip-10': (c) => {
    const hrs = curfew(c, 'open', { unchanged: false }), change = hrs && c.all('LAW', law(c, { op: 'amend' })).at(-1);
      if (!change) return [];
    const old = forbidden(rulesIn(c, termWeek(c, change.d) - 1), ['open'], { tavern: true }), day = change.d - 1;
    // "to stop it": the change did nothing but forbid more hours, and that was one of them. What else it was for, nobody can say.
    const rest = (rules) => JSON.stringify(rules.map((r) => ({ ...r, when: { ...r.when, hours: null } })));
    if (!old || !old.slots.every((h) => hrs.slots.includes(h)) || rest(rulesIn(c, termWeek(c, change.d) - 1))
      !== rest(rulesIn(c, termWeek(c, change.d)))) return [];
    return told(c, taverns(c).flatMap((t) => moves(c, t, old, { upTo: day }).filter((m) => hrs.slots.includes(m.h)).flatMap((m) =>
      Array.from({ length: 12 }, (_, h) => h).filter((h) => opens(c, t.firm, end(c), h) && !hrs.slots.includes(h)
        && !open(c, t.firm, day, h)).map((h) => ({
        fills: { first: c.first(t.who), before: c.hour(openedAt(c, t, day, m.h)), hour: c.hour(openedAt(c, t, end(c), h)) },
        when: [...hrs.proof, ...m.when, c.is(count('LAW', { id: change.id, op: 'amend' }), '==', 1),
          keeps(c, t, hrs, change.d, end(c)), ...flat(opensProof(c, t.firm, end(c), h)), c.is(daysOpen(c, t.firm, day, day, [h]), '==', 0)],
        refs: [hoursOn(c, t.firm, end(c)), m.why, change], score: ODD[h] }))))); },

  'sh-gossip-13': (c) => {
    const hrs = curfew(c); return moved(c, hrs,
      (t, m) => c.all('VISIT', { firm: t.firm, slot: m.h, d: [Math.max(m.since, c.week[0]), m.day] })
      .filter((v) => isResident(v.who) && v.who !== t.who).map((v) => ({
        fills: { first: c.first(t.who), hour: c.hour(v, 'slot'), day: c.day(v, 'd') },
        when: [...hrs.proof, ...m.when, keeps(c, t, hrs, m.since, m.day),
          c.is(count('VISIT', { firm: t.firm, slot: m.h, d: v.d, who: v.who }), '>=', 1),
          c.is(guests(t, { slot: m.h, d: v.d }), '==', 1),                                               // nobody else came
          c.is(last('JOB', { firm: t.firm, d: v.d }, 'staff'), '==', 0)],                                // and nobody works there
        refs: [v, ...m.refs], people: [v.who], score: m.score }))); },

  'sh-gossip-15': (c) => {
    const hrs = curfew(c), every = hrs && allTaverns(c); if (!every) return [];
    const { all, proof } = every, was = began(c) - 1, day = end(c), shut = all.map((t) => keeps(c, t, hrs, day, day));
    return moved(c, hrs, (t, m) => {
      // "opens again"
      if (!shuts(c, t.firm, day, hrs.from)) return null;
      // the hour {first} shuts
      let h = m.h; while (h < 12 && open(c, t.firm, day, h)) h++; if (h > 11) return null;
      return all.filter((f) => f !== t).flatMap((f) => moves(c, f, hrs).filter((x) => x.h === h).map((x) => ({
        fills: { before: c.hour(saleAt(t, was, hrs.from)), first: c.first(t.who), hour: c.hour(m.hour), friend: c.first(f.who) },
        when: [...hrs.proof, ...proof, ...shut, ...m.when, ...x.when, ...wasOpen(c, t, was, hrs.from)],
        refs: [...m.refs, ...x.refs], score: m.score }))); }); },

  'sh-headline-01': (c) => {
    // "Evening ban": it begins in the evening, and not at ten at night
    const hrs = curfew(c), every = hrs && startsLate(hrs) && hrs.from <= EVENING[1] && allTaverns(c);
    if (!every || every.all.length < 3) return [];
    const { all, proof } = every, each = all.map((t) => moves(c, t, hrs)),
      sold = first('SALE', { spot: TAVERN, seller: all.map((t) => t.who), d: began(c) - 1, slot: hrs.from, covert: 0 }, 'slot');
    return told(c, each[0].map((m) => { const same = each.map((ms) => ms.find((x) => x.h === m.h)); return same.every(Boolean) && {
      fills: { count: c.count(howManyTaverns(c)), before: c.hour(sold), hour: c.hour(m.hour) },
      when: [...hrs.proof, ...proof, ...same.flatMap((x) => x.when), ...all.map((t) => keeps(c, t, hrs, ...c.week)),
        c.is(sold, '==', hrs.from),
        // counted every day
        ...all.map((t) => c.is(count('HOURS', { firm: t.firm, d: c.week }), '==', 7))],
      refs: same.flatMap((x) => x.refs), people: all.map((t) => t.who), score: m.score }; })); },

  'sh-headline-03': (c) => {
    // "Evening": the ban takes in some of it, and all of it was quiet, the hours before the ban too.
    const hrs = curfew(c, 'noise'); return !hrs || !startsLate(hrs) || hrs.from > EVENING[1] ? []
      : told(c, wokenLastNight(c, hrs).filter((x) => !EVENING.includes(x.m.h) && intoNight(x.m.h) > intoNight(hrs.from))
        .map(({ e, t, m, night, woken }) => {
      const still = quiet(c, { slots: uniq([...EVENING, ...hrs.slots]) }, night),
        street = first('STREET', { home: e.home }, 'street'); return still && {
        fills: { place: c.place(street, { at: true }), name: c.name(t.who), trade: c.role(t.who), hour: c.hour(e, 's'),
          count: c.count(woken) },
        when: [...hrs.proof, ...m.when, ...still, ...unbroken(c, { law: c.law.id, d: [night, night + 1] }),
          c.is(woken, '>=', 2)],
        refs: [e, ...m.refs], score: c.ask(woken) }; })); },

  'sh-headline-04': (c) => {
    const hrs = curfew(c, 'ale'), day = c.week && end(c) - 1; return moved(c, hrs, (t, m) => {
      if (m.h > 3 || m.since > day) return null;
      // {hour}: when it has shut again
      let h = m.h; while (h < 5 && open(c, t.firm, day, h)) h++;
      const early = Array.from({ length: h }, (_, i) => i),
        pints = sum('SALE', { seller: t.who, spot: t.spot, made: 'ale', d: day, slot: [0, h - 1] }, 'n');
      // somebody else's sale, for the hour
      const by = first('SALE', { d: day, slot: h }, 'slot'), was = saleAt(t, began(c) - 1, hrs.from, { made: 'ale' });
      return early.some((s) => hrs.slots.includes(s)) ? null
        : { fills: { count: c.count(pints), hour: c.hour(by), name: c.name(t.who), before: c.hour(was) },
        when: [...hrs.proof, ...m.when, c.is(pints, '>=', 2), c.is(was, '==', hrs.from), maskOn(c, t.firm, day), c.is(by, '==', h)],
        refs: [...m.refs, c.all('SALE', { seller: t.who, d: day, slot: [0, h - 1] })[0]].filter(Boolean), score: c.ask(pints) }; }); },

  'sh-headline-05': (c) => {
    const e = c.law && c.week && c.all('LAW', law(c, { op: 'repeal', d: c.week })).at(-1); if (!e || began(c) === null) return [];
    const old = forbidden(rulesIn(c, termWeek(c, e.d) - 1), ['open'], { tavern: true }), day = end(c); if (!old || day - e.d < 1) return [];
    return told(c, taverns(c).flatMap((t) => moves(c, t, old, { upTo: e.d - 1 }).filter((m) => opens(c, t.firm, day, m.h)).map((m) => {
      const seen = last('VISIT', { firm: t.firm, d: day - 1, slot: m.h }, 'slot'), came = guests(t, { d: day - 1 }); return {
        fills: { day: c.day(e, 'd'), name: c.name(t.who), hour: c.hour(seen), count: c.count(came) },
        when: [c.does(old.do), c.is(count('LAW', law(c, { op: 'repeal' })), '==', 1),
          c.is(count('LAW', law(c, { op: ['amend', 'exempt', 'suspend'] })), '==', 0),
          ...m.when, c.is(daysOpen(c, t.firm, e.d, day, [m.h]), '==', day - e.d + 1), ...flat(opensProof(c, t.firm, day, m.h)),
          c.is(came, '>=', 2)],                                                                  // every day since, at least two days
        refs: [hoursOn(c, t.firm, day), e, m.why], score: c.ask(came) }; }))); },

  'sh-headline-06': (c) => copied(c, (f) => { const alone = daysOpen(c, f.by.firm, f.source.d, f.idea.d - 1, [f.m.h]); return {
    fills: { hour: c.hour(f.m.hour), name: c.name(f.t.who), day: c.day(f.idea, 'd'), friend: c.name(f.by.who), count: c.count(alone) },
    when: [...f.when, c.is(first('IDEA', { id: f.idea.id }, 'nth'), '==', 2), c.is(alone, '>=', 2),
      c.is(alone, '==', f.idea.d - f.source.d),
      // "alone": no bakery or workshop was open then either
      c.is(daysOpen(c, anyShop(c), f.source.d, f.idea.d - 1, [f.m.h]), '==', f.idea.d - f.source.d)],
    refs: [f.idea, f.source], score: f.m.score }; }),

  'sh-headline-08': (c) => {
    const hrs = curfew(c, 'noise'), DAY = [3, 4, 5, 6, 7, 8];
      if (!hrs || startsLate(hrs) || hrs.from < 3 || hrs.to > 9 || hrs.to <= hrs.from) return [];
    const smiths = shops(c, WORKSHOP).filter((t) => c.holds(isSmith(c, t))),
      stopped = smiths.flatMap((t) => [...t.proof, c.is(daysOpen(c, t.firm, ...c.week, DAY), '==', 0),
        c.is(count('HOURS', { firm: t.firm, d: c.week }), '==', 7)]);
    return told(c, wokenLastNight(c, hrs).filter((x) => smiths.includes(x.t)).map(({ e, t, m, woken }) => ({
      fills: { name: c.name(t.who), hour: c.hour(e, 's'), count: c.count(woken) },
      // "Daytime hammering stopped"
      when: [...hrs.proof, ...m.when, isSmith(c, t), keeps(c, t, hrs, began(c), m.day), ...lawful(c, t, end(c) - 1, end(c)),
        c.is(daysOpen(c, t.firm, began(c) - 1, began(c) - 1, DAY), '==', 1), ...stopped, c.is(woken, '>=', 2)],
      refs: [e, ...m.refs], score: c.ask(woken) }))); },

  'sh-caption-01': (c) => { const hrs = curfew(c); return moved(c, hrs, (t, m) => { const now = moment(c, t, m.day, m.h);
    return m.h !== hrs.to || !now ? null : { fills: { hour: c.hour(now, 'slot'), name: c.name(t.who) }, when: [...hrs.proof, ...m.when],
      refs: [now, ...m.refs], score: m.score }; },
      { now: false }); },

  'sh-caption-02': (c) => { const hrs = curfew(c); return !hrs || !startsLate(hrs) ? [] : moved(c, hrs, (t, m) => {
    const now = moment(c, t, m.day, m.h); return now && { fills: { hour: c.hour(now, 'slot') },
      when: [...hrs.proof, ...m.when, keeps(c, t, hrs, m.day, m.day),
        c.is(daysOpen(c, t.firm, began(c) - 1, began(c) - 1, hrs.slots), '==', 1)],
      refs: [now, ...m.refs], people: [t.who], score: m.score }; }, { now: false }); },

  'sh-caption-05': (c) => {
    const hrs = curfew(c) ?? curfew(c, 'noise') ?? curfew(c, 'ale'); if (!hrs || !isPlayers(c) || !brief(c)) return [];
    return moved(c, hrs, (t, m) => { const now = moment(c, t, m.day, m.h); return now && {
      fills: { law: c.typed(), hour: c.hour(now, 'slot') },
      // lawfully, and never before the law
      when: [...hrs.proof, ...m.when, keeps(c, t, hrs, m.day, m.day), ...lawful(c, t, m.day, m.day), saysSo(c),
        c.is(daysOpen(c, t.firm, 0, began(c) - 1, [m.h]), '==', 0)],
      refs: [now, ...m.refs], people: [t.who], score: m.score }; }, { now: false }); },

  'sh-petition-01': (c) => copied(c, (f) => {
    // Takings of as many days before the copy as after it, two at least.
    const n = Math.min(end(c) - f.idea.d + 1, f.idea.d - f.source.d); if (n < 2) return null;
    const over = (a) => sum('INCOME', { who: f.by.who, source: 'takings', d: [a, a + n - 1] }, 'sum'), before = c.ask(over(f.idea.d - n));
    return { fills: { hour: c.hour(f.m.hour), friend: c.name(f.t.who) },
      // "quite legally"
      when: [...f.when, c.is(over(f.idea.d - n), '==', before), c.is(over(f.idea.d), '<', before),
        keeps(c, f.t, curfew(c), f.idea.d, end(c)), ...lawful(c, f.t, f.idea.d, end(c)),
        // "first": it does not say first tavern, so no bakery or workshop may have had the hour
        c.is(daysOpen(c, anyShop(c), 0, f.source.d - 1, [f.m.h]), '==', 0),
        c.is(daysOpen(c, anyShop(c), f.source.d, f.source.d, [f.m.h]), '==', 1)],
      refs: [f.idea, f.source], people: [f.by.who], score: before - c.ask(over(f.idea.d)) }; }),

  'sh-petition-03': (c) => {
    const hrs = curfew(c); return !hrs || !isPlayers(c) ? [] : moved(c, hrs, (t, m) => {
      // a morning hour
      if (m.h < 2 || m.h > 5) return null;
      const came = c.all('VISIT', { firm: t.firm, slot: m.h, d: [Math.max(m.since, c.week[0]), m.day] }).map((v) => v.who);
      return uniq(came).filter((who) => isResident(who) && who !== t.who).map((who) => {
        const job = c.all('JOB', { who, d: c.week }).findLast((e) => e.daysWorked > 0); if (!job) return null;
        const starts = last('JOB', { firm: job.firm, d: m.day }, 'startSlot'); return {
          fills: { name: c.name(t.who), hour: c.hour(m.hour), after: c.hour(starts) },
          when: [...hrs.proof, ...m.when, c.is(starts, '==', m.h + 1), c.is(count('JOB', { id: job.id, firm: job.firm, who }), '==', 1),
            c.is(first('JOB', { id: job.id }, 'daysWorked'), '>=', 1),
            // still at that one place, and it does open then today: a shop that is shut has a startSlot all the same
            c.is(count('JOB', { who, op: ['dismiss', 'quit'], d: c.week }), '==', 0),
            c.is(distinct('JOB', { who, d: c.week }, 'firm'), '==', 1),
            ...flat(opensProof(c, job.firm, m.day, m.h + 1)), c.is(daysOpen(c, job.firm, m.day, m.day, [m.h + 1]), '==', 1),
            c.is(distinct('VISIT', { who, firm: t.firm, slot: m.h, d: [Math.max(m.since, c.week[0]), m.day] }, 'd'), '>=', 2)],
          refs: [...m.refs, job], people: [who], score: came.filter((x) => x === who).length }; }).filter(Boolean); }); },

  'sh-petition-04': (c) => {
    // Which tavern is nearest is not in the log. If every tavern shuts at that hour, the nearest one does.
    const hrs = curfew(c) ?? curfew(c, 'ale'), every = hrs && allTaverns(c); if (!every) return [];
    const { all, proof } = every, was = began(c) - 1, day = end(c), firm = all.map((t) => t.firm);
    return told(c, shops(c, BAKERY).map((b) => {
      const starts = last('JOB', { firm: b.firm, d: day }, 'startSlot'), h = c.ask(starts);
      if (!(h >= 1) || !opens(c, b.firm, day, h)) return null;
      if (!all.every((t) => shuts(c, t.firm, day, h) && !shuts(c, t.firm, was, h))) return null;
      const days = [], when = []; for (let d = c.week[0]; d <= day; d++) {
        if (!all.every((t) => shuts(c, t.firm, d, h)) || !open(c, b.firm, d, h)) continue;
        const inside = new Set(c.all('VISIT', { firm, d, slot: h - 1 }).map((v) => v.who));
        const buyer = uniq(c.all('SALE', { seller: b.who, spot: b.spot, made: 'bread', d,
          slot: h }).map((s) => s.buyer)).filter((x) => inside.has(x) && isResident(x) && x !== b.who
          && !all.some((t) => t.who === x)); if (!buyer.length) continue;
        days.push(sum('SALE', { seller: b.who, spot: b.spot, made: 'bread', d, slot: h, buyer }, 'n'));
        when.push(c.is(distinct('VISIT', { firm, d, slot: h - 1, who: buyer }, 'who'), '==', buyer.length), maskOn(c, b.firm, d),
          ...all.map((t) => maskOn(c, t.firm, d))); }
      if (!days.length) return null; const loaves = days.reduce((a, b2) => ({ get: 'plus', a, b: b2 }));
      return { fills: { hour: c.hour(starts), count: c.count(loaves) },
        when: [...hrs.proof, ...proof, ...b.proof, ...when, c.is(loaves, '>=', 2), c.is(starts, '==', h), maskOn(c, b.firm, day),
          ...all.flatMap((t) => [maskOn(c, t.firm, was), maskOn(c, t.firm, day),
          // because of the law
          c.is(count('WHY', { who: t.who, act: ['shift', 'open'], law: c.law.id, change: null, d: [began(c), day] }), '>=', 1)])],
        refs: [c.all('SALE', { seller: b.who, made: 'bread', d: c.week, slot: h })[0], ...all.map((t) => hoursOn(c, t.firm, day))],
          people: [b.who], score: c.ask(loaves) }; })); },

  'sh-clerk-02': (c) => {
    const hrs = curfew(c) ?? curfew(c, 'noise') ?? curfew(c, 'ale'); if (!hrs || hrs.to !== 0 || !isPlayers(c)) return [];
    const typed = c.law.typed, timed = rulesIn(c, termWeek(c, end(c))).filter((r) => r.when?.hours), [rule] = timed;
      if (timed.length !== 1 || !/\bevening\b/i.test(typed) || NAMES_HOUR.test(typed)) return [];
    return told(c, [...taverns(c), ...shops(c, WORKSHOP),
      ...shops(c, BAKERY)].flatMap((t) => moves(c, t, hrs).filter((m) => m.h === 0).map((m) => ({
      // read to end at midnight
      fills: { name: c.name(t.who) }, when: [...hrs.proof, ...m.when, saysSo(c),
        c.is(last('DRAFT', { typed }, 'hours'), 'has', rule.when.hours[1])],
      refs: m.refs, score: m.score })))); },

  // "passed on Monday": this week's Monday, and not one a month ago.
  'sh-clerk-04': (c) => { const hrs = curfew(c); return !hrs || !isPlayers(c) || began(c) !== c.week[0] ? [] : moved(c, hrs, (t, m) => ({
    fills: { name: c.name(t.who), hour: c.hour(m.hour), day: c.day(first('LAW', law(c, { op: 'start' }), 'd')) },
    // "kept in full"
    when: [...hrs.proof, ...m.when, keeps(c, t, hrs, m.since, m.day), ...unbroken(c, { law: c.law.id, d: [0, end(c)] })],
    refs: m.refs, score: m.score })); },

  'sh-notice-01': (c) => {
    // "by order of the magistrate": not the Crown's, nor what was here before
    const hrs = curfew(c); return !hrs || !isPlayers(c) ? [] : moved(c, hrs, (t, m) => { const was = saleAt(t, began(c) - 1, hrs.from);
      return !shuts(c, t.firm, m.day, hrs.from) ? null : {
      fills: { before: c.hour(was), hour: c.hour(m.hour), name: c.name(t.who) },
      when: [...hrs.proof, ...m.when, c.is(was, '==', hrs.from), keeps(c, t, hrs, m.since, m.day)], refs: m.refs, score: m.score }; }); },

  'sh-notice-02': (c) => {
    const hrs = curfew(c, 'ale'); return !hrs || !allEvening(hrs) ? [] : moved(c, hrs, (t, m) => (m.h < 2 || m.h > 5 ? null : {
      fills: { hour: c.hour(m.hour), cost: c.money(ale(t, m.day)), name: c.name(t.who), trade: c.role(t.who) },
      when: [...hrs.proof, ...m.when, c.is(ale(t, m.day), '>', 0)], refs: m.refs, score: m.score })); },

  'sh-notice-03': (c) => {
    const hrs = curfew(c, 'noise'); return !hrs ? [] : told(c, wokenLastNight(c, hrs).map(({ e, t, m, woken }) => {
      const was = saleAt(t, began(c) - 1, hrs.from); return { fills: { before: c.hour(was), hour: c.hour(e, 's') },
        when: [...hrs.proof, ...m.when, c.is(was, '==', hrs.from), c.is(woken, '>=', 2),
          ...lawful(c, t, end(c) - 1, end(c)), ...noOtherBan(c)], refs: [e, ...m.refs], score: c.ask(woken) }; }));
          },

  // ===== a fine as a fee =================================================================================================
  'ff-gossip-04': (c) => {
    const hrs = lateHours(c); if (!hrs) return []; const from = began(c), fee = last('LAW', law(c), 'fine');
    const did = (t, e) => [...t.proof, c.is(daysOpen(c, t.firm, e.d, e.d, hrs.slots), '==', 1),
      c.is(count('HOURS', { firm: t.firm, d: [from, e.d] }), '==', e.d - from + 1),
      // the first late opening
      c.is(daysOpen(c, t.firm, from, e.d - 1, hrs.slots), '==', 0)];
    return told(c, c.all('IDEA', { act: 'shift', law: c.law.id, d: [from, end(c)] }).filter((e) => e.from >= 0).map((copy) => {
      const a = c.all('IDEA', { act: 'shift', law: c.law.id, who: copy.from, d: [from, copy.d - 1] })[0], t = a && shopOf(c, a.who),
        f = shopOf(c, copy.who);
      if (!t || !f || a.d < c.week[0] || copy.d < c.week[0]) return null; const nights = [];             // days of this week
      for (let d = a.d; d <= end(c); d++) { const x = takings(c, t.who, d, { spot: t.spot, slot: list(hrs.slots) });
        if (x && x.when.every((w) => c.holds(w))) nights.push({ d, x, v: c.ask(x.q) }); }
      if (nights.length < 3) return null; const mid = nights.toSorted((x, y) => x.v - y.v || x.d - y.d)[nights.length >> 1],
        d = list(nights.map((x) => x.d));
      const as = (range) => count('INCOME', { who: t.who, source: 'takings', d, sum: range }), half = Math.ceil(nights.length / 2);
      return { fills: { fine: c.money(fee), gain: c.money(mid.x.q), first: c.first(t.who), day: c.day(a, 'd'), friend: c.first(f.who),
        after: c.day(copy, 'd') },
        when: [...hrs.proof, ...did(t, a), ...did(f, copy), ...nights.flatMap((x) => x.x.when), c.is(fee, '>', 0),
          c.is(mid.x.q, '>', c.ask(fee)),
          // "ordinary": half took no less, half no more
          c.is(as([0, mid.v]), '>=', half), c.is(as([mid.v, PLENTY]), '>=', half),
          c.is(count('FINE', { law: c.law.id, act: 'open', sum: c.ask(fee), d: [0, end(c)] }), '>=', 1)],
        refs: [a, copy], score: mid.v - c.ask(fee) }; })); },

  'ff-gossip-06': (c) => {
    const hrs = lateHours(c); return !hrs ? [] : told(c, c.all('REPORT', { law: c.law.id, act: 'open', true: true, d: c.week }).map((e) => {
      const t = taverns(c).find((x) => x.who === e.about), slot = list(hrs.slots.filter((s) => s >= 9)), next = e.d + 1;
        if (!t || !isResident(e.who) || next >= end(c)) return null;
      const fee = { who: t.who, law: c.law.id, act: 'open', by: e.who, d: e.d }, there = { firm: t.firm, d: next, slot },
        came = guests(t, there); return {
        fills: { first: c.first(t.who), day: c.day(e, 'd'), fine: c.money(first('FINE', fee, 'sum')), count: c.count(came) },
        when: [...hrs.proof, ...t.proof, c.is(count('REPORT', { id: e.id, about: t.who }), '==', 1), c.is(count('FINE', fee), '==', 1),
          c.is(first('FINE', fee, 'sum'), '>', 0),
          c.is(came, '>=', 2),
          c.is(daysOpen(c, t.firm, next, next, slot), '==', 1), c.is(count('VISIT', { ...there, who: e.who }), '>=', 1),
          // nobody came later that night
          c.is(count('VISIT', { firm: t.firm, d: next + 1, slot: [0, 2] }), '==', 0)],
        refs: [e, c.all('FINE', fee)[0], c.all('VISIT', { ...there, who: e.who })[0]].filter(Boolean), people: [e.who],
          score: c.ask(came) }; })); },

  'ff-gossip-12': (c) => {
    const hrs = lateHours(c); return !hrs ? []
      : told(c, taverns(c).flatMap((t) => c.all('FINE', fines(t.who, { law: c.law.id, act: 'open', d: c.week })).map((e) => {
      const there = { firm: t.firm, d: e.d, slot: list(hrs.slots.filter((s) => s >= 9)) }, came = guests(t, there), n = c.ask(came),
        pence = e.sum * 6 / n;
      const you = c.all('VISIT', there).find((v) => isResident(v.who) && v.who !== t.who);
      // exact in pence, as it is printed
      if (!you || e.s < 9 || !hrs.slots.includes(e.s) || e.d >= end(c) || !Number.isInteger(pence) || !exact(e.sum) || !(e.sum > 0)
        || (pence >= 60 && pence % 6)) return null;
      return { fills: { count: c.count(came), first: c.first(t.who), fine: c.money(e, 'sum'),
        cost: c.money({ get: 'over', a: first('FINE', { id: e.id }, 'sum'), b: came }) },
        when: [...hrs.proof, ...t.proof, c.is(came, '>=', 2), c.is(count('FINE', { d: e.d }), '==', 1),
          c.is(count('VISIT', { ...there, who: you.who }), '>=', 1),
          c.is(first('FINE', { id: e.id }, 's'), '==', e.s),
            ...['VISIT', 'FINE'].map((k) => c.is(count(k, { ...(k === 'VISIT' ? { firm: t.firm } : { spot: t.spot }), d: e.d + 1,
            s: [0, 2] }), '==', 0)),
            c.is(count('FINE', { who: you.who, d: c.week }), '==', 0)],                    // one fine, and not mine
        refs: [e, you], people: [you.who], score: n }; }))); },

  'ff-gossip-15': (c) => (!c.law || !c.week ? [] : told(c, c.all('REPORT', { law: c.law.id, true: true, d: c.week }).flatMap((e) => {
    const t = taverns(c).find((x) => x.who === e.about), got = e.paid; if (!t || !isResident(e.who) || !(got > 0)) return [];
    const fee = { who: t.who, law: c.law.id, d: [e.d, end(c)] }, out = [];
    for (let d = e.d + 1; d <= end(c); d++) {
      const bought = { buyer: e.who, seller: t.who, spot: t.spot, d }, rows = c.all('SALE', bought); if (!rows.length) continue;
      // so many, none for less
      const least = Math.min(...rows.map((r) => r.price)), n = sum('SALE', { ...bought, price: [least, PLENTY] }, 'n');
      out.push({ fills: { friend: c.first(e.who), first: c.first(t.who), day: c.day(e, 'd'), gain: c.money(e, 'paid'),
        after: c.day(rows[0], 'd') },
        when: [...t.proof, c.is(first('REPORT', { id: e.id }, 'about'), '==', t.who), c.is(count('FINE', fee), '>=', 1),
          c.is(n, '>=', got / least)],
        refs: [e, rows[0]], score: got }); }
    return out.slice(0, 1); }))),

  'ff-headline-02': (c) => eachFined(c, { d: c.week }, (who) => {
    // A law that also taxes, licenses or pays out raises some other sum.
    if (!c.law.kinds.every((k) => PLAIN.includes(k))) return null;
    const all = { law: c.law.id, d: [0, end(c)] }, raisedBy = sum('FINE', all, 'paid'); return {
      fills: { gain: c.money(raisedBy), name: c.name(who), trade: c.role(who) },
      // "New law"
      when: [c.is(first('LAW', law(c, { op: 'start' }), 'd'), '>=', c.week[0]), ...inForce(c),
        ...PAYING.map((k) => c.is(count('LAW', law(c, { do: k })), '==', 0)), c.is(raisedBy, '>', 0),
        ...settled(c, fines(who, all)),
        c.is(sum('FINE', fines(who, all), 'paid'), '==', c.ask(raisedBy)), c.is(count('OFFENCE', { who, law: c.law.id, d: end(c) - 1 }),
          '>=', 1),
        c.is(count('OFFENCE', { who, law: c.law.id, d: [0, end(c) - 2] }), '>=', 1)],          // "again"
      refs: c.all('FINE', fines(who, all)).slice(-1), score: c.ask(raisedBy) }; }),

  'ff-headline-04': (c) => { const hrs = lateHours(c); return !hrs ? [] : told(c, taverns(c).flatMap((t) =>
    c.all('FINE', fines(t.who, { law: c.law.id, act: 'open', d: [c.week[0], end(c) - 1], s: [9, 11] })).map((e) => {
      const again = c.all('FINE', fines(t.who, { law: c.law.id, act: 'open', d: e.d + 1, sum: e.sum }))[0], took = nightly(c, t, e.d);
        return again && took && {
        fills: { fine: c.money(e, 'sum'), name: c.name(t.who), gain: c.money(took.q), day: c.day(again, 'd') },
        when: [...hrs.proof, ...t.proof, ...took.when, c.is(first('FINE', { id: e.id }, 'paid'), '==', e.sum), c.is(took.q, '>', 0),
          // "settles debt", and "it was {fine}": nothing else was owed
          costs(c, e), oneFine(c, e), ...settled(c, { payer: t.who, d: [0, e.d] }),
          c.is(count('FINE', { id: again.id, sum: e.sum, d: e.d + 1 }), '==', 1),
            c.is({ get: 'person', where: { who: t.who }, of: 'role' }, '==', 'tavern keeper')],
        refs: [e, again], score: c.ask(took.q) }; }))); },

  'ff-headline-06': (c) => {
    const up = raised(c), hrs = up && lateHours(c, { unchanged: false }), every = hrs && allTaverns(c); if (!every) return [];
    // "Late opening ends": everybody's
    const ended = [...every.proof, ...unbroken(c, { law: c.law.id, d: [up.day, end(c)] }),
      ...every.all.map((t) => keeps(c, t, hrs, up.day, end(c)))];
    return told(c, every.all.map((t) => {
      const old = fines(t.who, { law: c.law.id, act: 'open', sum: up.old, d: [0, up.day - 1] }),
        e = c.all('SALE', { seller: t.who, spot: t.spot, d: [0, up.day - 1], slot: hrs.from, covert: 0 }).at(-1);
      return e && shuts(c, t.firm, end(c), hrs.from)
        && { fills: { before: c.money(up.before), name: c.name(t.who), count: c.count(count('FINE', old)), after: c.money(up.after),
        hour: c.hour(e, 'slot') },
        when: [...hrs.proof, ...up.when, ...ended, c.is(count('FINE', old), '>=', 3), ...settled(c, old), maskOn(c, t.firm, end(c)),
          // seen shut on every day since
          c.is(count('HOURS', { firm: t.firm, d: [up.day, end(c)] }), '==', end(c) - up.day + 1)],
        refs: [up.e, ...c.all('FINE', old).slice(-1)], score: c.ask(count('FINE', old)) }; })); },

  'ff-headline-08': (c) => {
    // The purses as the week ended are counted only when a law begins that Monday, before anybody is up. Without that there is no line.
    if (!c.week) return []; const at = { d: end(c) + 1, s: 0 }, richest = { k: 'MONEY', where: at, get: 'max', of: 'coins' },
      top = c.ask(richest); if (top === null) return [];
    return told(c, c.all('MONEY', { ...at, coins: [top, PLENTY] }).filter((r) => isResident(r.who)).map(({ who }) => {
      const mine = fines(who, { d: c.week }), n = c.ask(count('FINE', mine)),
        rows = c.all('FINE', { d: c.week }), payers = uniq(rows.map((e) => e.payer)), others = uniq(rows.map((e) => e.who));
      if (uniq(c.all('MONEY', at).map((r) => r.who).filter(isResident)).length !== RESIDENTS) return null; return {
        fills: { name: c.name(who), trade: c.role(who), count: c.count(count('FINE', mine)),
          gain: c.money(last('MONEY', { ...at, who }, 'coins')) },
        when: [c.is(count('FINE', mine), '>=', 2), ...settled(c, mine), c.is(distinct('MONEY', at, 'who'), '>=', RESIDENTS),
          c.is(count('MONEY', { ...at, coins: [top, PLENTY] }), '==', 1),
            c.is(distinct('FINE', { d: c.week }, 'payer'), '==', payers.length),
          ...payers.filter((p) => p !== who).map((p) => c.is(count('FINE', { payer: p, d: c.week }), '<', n)),
          // "most fined": whoever paid for them
          allNamed(c),
          c.is(distinct('FINE', { d: c.week }, 'who'), '==', others.length),
          ...others.filter((p) => p !== who).map((p) => c.is(count('FINE', { who: p, d: c.week }), '<', n))],
        refs: c.all('FINE', mine).slice(-1), score: n }; })); },

  'ff-headline-11': (c) => {
    if (!c.law || !c.week) return []; const caps = rulesIn(c, termWeek(c, end(c))).filter((r) => ['sell', 'buy'].includes(r.act));
      if (caps.length !== 1 || caps[0].do !== 'cap' || caps[0].when || caps[0].at
        || ![undefined, 'item'].includes(caps[0].amt?.per)) return [];
    const [r] = caps, each = { coin: 2, sixpence: 1 }[r.amt?.unit];
      if (!each || r.amt.of || MORE.some((k) => r[k] !== undefined)) return [];
    const most = r.amt.n * each; return told(c, c.all('FINE', { law: c.law.id, act: 'sell', d: c.week }).map((e) => {
      const t = shopOf(c, e.who); if (!t || !only(r.obj, [e.good]) || r.obj === undefined) return null;
      const sold = { seller: t.who, spot: t.spot, made: e.good, d: e.d }, n = sum('SALE', sold, 'n'); return e.sum > 0 && {
        fills: { item: c.good(e, 'good'), name: c.name(t.who), trade: c.role(t.who), fine: c.money(e, 'sum'), count: c.count(n) },
        when: [c.does('cap'), ...inForce(c), ...t.proof, c.is(n, '>=', 10),
          c.is(sum('SALE', { ...sold, named: e.good }, 'n'), '==', c.ask(n)), costs(c, e),
          c.is(sum('SALE', { ...sold, price: [most + 1e-6, PLENTY] }, 'n'), '==', c.ask(n)),
          // "sold all"
          c.is(last('STOCK', { firm: t.firm, good: e.good, d: e.d }, 'soldOutSlot'), '>=', 0),
          c.is(distinct('SUPPER', { d: c.week }, 'd'), '==', 7), c.is(count('SUPPER', { d: c.week, ate: 0 }), '==', 0)],
        refs: [e, c.all('SALE', sold)[0]].filter(Boolean), score: c.ask(n) }; })); },

  'ff-caption-01': (c) => { const hrs = curfew(c, 'late');
    return !hrs ? [] : told(c, c.all('FINE', { law: c.law.id, act: 'open', d: c.week }).flatMap((e) => {
    const t = e.who === e.payer && shopOf(c, e.who); if (!t) return [];
    return hrs.slots.filter((h) => h > e.s && h > 0 && open(c, t.firm, e.d, h) && !open(c, t.firm, e.d, h - 1)).map(() => ({
      fills: { name: c.name(t.who), fine: c.money(e, 'sum') },
        when: [...hrs.proof, ...t.proof, c.is(first('FINE', { id: e.id }, 'paid'), '==', e.sum), costs(c, e),
        c.is(first('FINE', { id: e.id }, 's'), '==', e.s), maskOn(c, t.firm, e.d)], refs: [e, hoursOn(c, t.firm, e.d)], score: e.sum }));
          })); },

  'ff-caption-02': (c) => eachFined(c, { d: c.week }, (who) => {
    // Shown at its first ref, the last fine of that day.
    const e = c.all('FINE', fines(who, { law: c.law.id, d: c.week })).at(-1), all = fines(who, { law: c.law.id, d: [0, e.d] }),
      n = count('FINE', { ...all, act: e.act, good: e.good ?? null });
    return { fills: { count: c.count(n), trade: c.role(who) },
      when: [c.is(n, '>=', 2), c.is(count('FINE', { who, law: c.law.id, d: [0, e.d] }), '==', c.ask(n)), ...settled(c, all)],
      refs: [e], people: [who], score: c.ask(n) }; }),

  'ff-caption-03': (c) => (!c.law || !c.week ? [] : told(c, c.all('FINE', { law: c.law.id, act: ['open', 'sell'], d: c.week }).map((e) => {
    const rules = rulesIn(c, termWeek(c, end(c))), hrs = forbidden(rules, [e.act]), timed = rules.some((r) => r.when),
      t = e.who === e.payer && shopOf(c, e.who);
    if (!t || (e.act === 'open' && !hrs) || (timed && !hrs) || rules.some((r) => MORE.some((k) => r[k] !== undefined))
      || rules.some((r) => r.do !== 'ban' && r.do !== 'schedule')
      // a law about some other place is not what this shop was fined for
      || rules.some((r) => r.at && !only(r.at, ['town', 'shop', 'tavern', 'bakery'])))
      return null;
    const took = takings(c, t.who, e.d, { spot: t.spot, ...(hrs && { slot: list(hrs.slots) }),
      ...(e.act === 'sell' && { made: e.good }) }); return took && {
      fills: { fine: c.money(e, 'sum'), gain: c.money(took.q) },
      when: [...inForce(c), ...t.proof, ...took.when, c.is(took.q, '>', e.sum), c.is(first('FINE', { id: e.id }, 'act'), '==', e.act),
        costs(c, e), oneFine(c, e)],
      refs: [e], people: [t.who], score: c.ask(took.q) }; }))),

  'ff-caption-05': (c) => {
    const up = raised(c), hrs = up && lateHours(c, { unchanged: false }); return !hrs ? [] : told(c, taverns(c).map((t) => {
      const old = fines(t.who, { law: c.law.id, act: 'open', sum: up.old, d: [0, up.day - 1] }); let d = Math.max(up.day, c.week[0]);
      while (d < end(c) && !hrs.slots.some((h) => open(c, t.firm, d, h))) d++;
      const now = hrs.slots.filter((h) => open(c, t.firm, d, h)).map((h) => moment(c, t, d, h)).find(Boolean);
      return now && { fills: { after: c.money(up.after), name: c.name(t.who) },
        when: [...hrs.proof, ...up.when, ...t.proof, c.is(count('FINE', old), '>=', 1), ...settled(c, old),
          maskOn(c, t.firm, d), c.is(daysOpen(c, t.firm, d, d, hrs.slots), '==', 1)],
        refs: [now, hoursOn(c, t.firm, d), up.e], score: c.ask(count('FINE', old)) }; })); },

  'ff-caption-06': (c) => {
    const up = raised(c), hrs = up && lateHours(c, { unchanged: false }); return !hrs ? [] : told(c, taverns(c).map((t) => {
      const old = fines(t.who, { law: c.law.id, act: 'open', sum: up.old, d: [0, up.day - 1] }), twice = c.all('FINE', old)[1];
        let d = up.day;
      while (d < end(c) && hrs.slots.some((h) => open(c, t.firm, d, h))) d++;
      if (!twice || d < c.week[0] || !hoursOn(c, t.firm, d)) return null;
      return { fills: { after: c.money(up.after), name: c.name(t.who) },
        when: [...hrs.proof, ...up.when, ...t.proof, c.is(count('FINE', old), '>=', 2), ...settled(c, old),
          // open late every day until this one
          c.is(daysOpen(c, t.firm, twice.d, d - 1, hrs.slots), '==', d - twice.d), keeps(c, t, hrs, d, d),
          // and at daybreak, when its first ref is stamped
          c.is(daysOpen(c, t.firm, d, d, [3]), '==', 0)],
        refs: [hoursOn(c, t.firm, d), up.e], score: c.ask(count('FINE', old)) }; })); },

  'ff-petition-01': (c) => eachFined(c, { by: CAST.WILF, d: c.week }, (who) => {
    const all = fines(who, { law: c.law.id, d: c.week }), e = c.all('FINE', all).at(-1),
      nights = distinct('FINE', { ...all, by: CAST.WILF, s: [9, 11] }, 'd'); return {
      fills: { fine: c.money(e, 'sum'), count: c.count(nights) },
      when: [costs(c, e), c.is(nights, '>=', 2),
        c.is(count('FINE', { ...all, by: CAST.WILF, s: [9, 11], sum: e.sum }), '==', c.ask(count('FINE', all))),
        // one a night, all alike
        c.is(count('FINE', all), '==', c.ask(nights)), breaking(c, who)], refs: [e], people: [who], score: c.ask(nights) }; }),

  'ff-petition-02': (c) => {
    // The law must hold for the petitioner as well: one about a single street asks nothing of a tavern on another.
    const hrs = curfew(c), all = hrs && startsLate(hrs) ? taverns(c) : [];
      return told(c, all.flatMap((t) => c.all('FINE', fines(t.who, { law: c.law.id, act: 'open', d: c.week, s: [9, 11] })).flatMap((e) => {
      const took = nightly(c, t, e.d), at = saleAt(t, e.d, hrs.from); if (!took) return [];
      return all.filter((p) => p !== t && shuts(c, p.firm, e.d, hrs.from) && shuts(c, p.firm, end(c), hrs.from)).map((p) => ({
        fills: { before: c.hour(at), name: c.name(t.who), fine: c.money(e, 'sum'), gain: c.money(took.q) },
        when: [...hrs.proof, ...t.proof, ...p.proof, ...took.when, c.is(took.q, '>', e.sum), costs(c, e), oneFine(c, e),
          c.is(first('FINE', { id: e.id }, 'paid'), '==', e.sum), c.is(at, '==', hrs.from),
          // I obey, all week
          c.is(count('HOURS', { firm: p.firm, d: c.week }), '==', 7), keeps(c, p, hrs, ...c.week), maskOn(c, p.firm, e.d),
            maskOn(c, p.firm, end(c)),
            c.is(daysOpen(c, t.firm, e.d, e.d, [hrs.from]), '==', 1)],
        refs: [e, hoursOn(c, p.firm, e.d)], people: [p.who], score: c.ask(took.q) })); }))); },

  'ff-petition-05': (c) => {
    if (!c.law || !c.week || !isPlayers(c)) return []; const rules = rulesIn(c, termWeek(c, end(c))), fee = last('LAW', law(c), 'fine'),
      weeks = termWeek(c, end(c)) - termWeek(c, began(c) ?? end(c)) + 1;
    if (rules.length !== 1 || rules[0].do !== 'ban' || !['own', 'hoard'].includes(rules[0].act) || weeks < 2) return [];
    return eachFined(c, { act: 'keep', d: c.week }, (who) => {
      const mine = fines(who, { law: c.law.id, d: [0, end(c)] }), { good } = c.all('FINE', mine).at(-1),
        one = good && goodName(good, { one: true });
      // the player's own "a"
      if (!one || !new RegExp(`\\ba ${one}\\b`, 'i').test(c.law.typed)) return null;
      const has = last('HOLD', { who, good, d: end(c) }, 'n');
        return { fills: { fine: c.money(fee), item: c.good(c.all('FINE', mine).at(-1), 'good', { one: true }), count: c.count(has) },
        // every week
        when: [c.does('ban'), ...inForce(c), saysSo(c), c.is(fee, '>', 0),
          c.is(distinct('FINE', { ...mine, sum: c.ask(fee), act: 'keep', good }, 'week'), '==', weeks),
          c.is(count('FINE', mine), '==', weeks), ...settled(c, mine), c.is(has, '>=', 2)], refs: c.all('FINE', mine).slice(-1),
            people: [who], score: c.ask(has) }; }); },

  'ff-petition-06': (c) => {
    const hrs = c.law && c.week && c.law.rules.length > 0
      && rulesIn(c, termWeek(c, end(c))).every((r) => r.act === 'noise');
      return !hrs ? [] : eachFined(c, {}, (who) => {
      const mine = fines(who, { law: c.law.id, d: [0, end(c)] }), t = shopOf(c, who),
        e = t && c.all('WOKEN', { firm: t.firm, d: c.week }).find((w) => isResident(w.who) && w.who !== who);
      const took = sum('INCOME', { who, source: 'takings', d: [began(c), end(c)] }, 'sum'), cost = sum('FINE', mine, 'sum'); return e && {
        fills: { name: c.name(who), count: c.count(count('FINE', mine)) },
        when: [c.does(rulesIn(c, termWeek(c, end(c)))[0].do), ...inForce(c), ...t.proof, c.is(count('FINE', mine), '>=', 3),
          ...settled(c, mine), c.is(took, '>', c.ask(cost)),
          // it wakes only its own part of town
          c.is(count('WOKEN', { id: e.id, firm: t.firm, who: e.who }), '==', 1)],
        refs: [c.all('FINE', mine).at(-1), e], people: [e.who], score: c.ask(count('FINE', mine)) }; }); },

  'ff-petition-07': (c) => (!c.law || !isPlayers(c) || !brief(c) || /\d|fine|shilling|pence|penny|penal|\bpay/i.test(c.law.typed) ? []
    : eachFined(c, { d: c.week }, (who) => {
    const fee = last('LAW', law(c), 'fine'), mine = fines(who, { law: c.law.id, d: [0, end(c)] });
      return { fills: { law: c.typed(), fine: c.money(fee), count: c.count(count('FINE', mine)) },
      when: [...inForce(c), saysSo(c), c.is(fee, '>', 0),
        c.is(count('FINE', { ...mine, sum: c.ask(fee) }), '==', c.ask(count('FINE', mine))), c.is(count('FINE', mine), '>=', 3),
        ...settled(c, mine),
        breaking(c, who)], refs: c.all('FINE', mine).slice(-1), people: [who], score: c.ask(count('FINE', mine)) }; })),

  'ff-clerk-02': (c) => eachFined(c, {}, (who) => {
    const mine = { who, law: c.law.id, d: [0, end(c)] }, n = c.ask(count('OFFENCE', mine));
      return { fills: { name: c.name(who), count: c.count(count('OFFENCE', mine)) },
      when: [c.is(count('OFFENCE', mine), '>=', 3), c.is(count('FINE', fines(who, mine)), '==', n), c.is(count('FINE', mine), '==', n),
        // each fine is for one of those very offences, and not for others that were never written down
        ...c.all('FINE', mine).map((e) => c.is(count('OFFENCE', { who, law: c.law.id, act: e.act, d: e.d, s: e.s, seen: [true, 1] }),
          '==', c.ask(count('FINE', { who, law: c.law.id, act: e.act, d: e.d, s: e.s })))),
        // "owes nothing", for this law or any other
        ...settled(c, mine), ...settled(c, { payer: who, d: [0, end(c)] })],
      refs: c.all('FINE', mine).slice(-1), score: n }; }),

  'ff-notice-01': (c) => {
    if (!c.week) return []; const all = { d: c.week }, n = count('FINE', all), people = distinct('FINE', all, 'payer'); return told(c, [{
      fills: { count: c.count(n), total: c.count(people) }, when: [c.is(n, '>=', 2), ...settled(c, all), c.is(n, '>', c.ask(people)),
        c.is(people, '>=', 1), allNamed(c)],
      refs: c.all('FINE', all).slice(-1), people: uniq(c.all('FINE', all).map((e) => e.payer).filter(isResident)), score: c.ask(n) }]); },
};

// ---- two shapes that several lines share --------------------------------------------------------------------------------
const PLAIN = ['ban', 'schedule', 'require', 'cap', 'floor', 'ration'],
  PAYING = ['tax', 'license', 'subsidise', 'bounty', 'award', 'first'];
const NAMES_HOUR = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight|midday|o.?clock)\b/i;
const brief = (c) => c.law.typed.trim().split(/\s+/).length <= 6
  && [...c.law.typed.trim()].length <= 60 && !quote(c.law.typed).endsWith('…');
/** The words in the book are the words in the log, and nobody has changed them. */
const saysSo = (c) => c.is(last('LAW', law(c, { op: 'start' }), 'typed'), '==', c.law.typed);
/**
 * One tavern keeper had the idea of an hour from the law, first of all, and another got it from them:
 * { t: who copied, m: their move, idea, by: the first, source: the first idea, when }.
 */
function copied(c, make) {
  const hrs = curfew(c); if (!hrs) return []; const all = taverns(c), day = end(c), upTo = [began(c), day],
    bars = list(uniq(c.all('FIRM', { spot: TAVERN, d: [0, day] }).map((e) => e.firm)));
  return told(c, all.flatMap((t) => c.all('IDEA', { who: t.who, act: 'shift', law: c.law.id, d: upTo }).flatMap((idea) => {
    const by = all.find((x) => x.who === idea.from),
      source = by && c.all('IDEA', { who: by.who, act: 'shift', law: c.law.id, from: -1, nth: 1, d: [upTo[0], idea.d - 1] })[0];
    if (!source || idea.d < c.week[0]) return [];
    return moves(c, t, hrs).filter((m) => m.since === idea.d).flatMap((m) => moves(c, by, hrs).filter((x) => x.h === m.h
      && x.since === source.d).map((x) => make({ t, m, idea, by, source,
      when: [...hrs.proof, ...m.when, ...x.when, c.is(first('IDEA', { id: idea.id }, 'from'), '==', by.who),
        c.is(first('IDEA', { id: source.id }, 'nth'), '==', 1),
        c.is(first('WHY', { who: by.who, act: 'shift', law: c.law.id, d: source.d }, 'first'), '==', true),
        // No tavern had the hour before, under any law and in anybody's name, and until the copy only the first one had it.
        c.is(daysOpen(c, bars, 0, source.d - 1, [m.h]), '==', 0),
        c.is(daysOpen(c, bars, source.d, idea.d - 1, [m.h]), '==', idea.d - source.d),
        c.is(daysOpen(c, by.firm, source.d, idea.d - 1, [m.h]), '==', idea.d - source.d),
        c.is(count('HOURS', { firm: by.firm, d: upTo }), '==', day - upTo[0] + 1)] }))); })));
}
