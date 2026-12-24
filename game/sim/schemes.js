// Ottilie Marsh reads the statute book as it stands, finds something it does not forbid, and sells it on Tuesday. Called by sim/term.js:
// study() looks for a scheme in copies of the town and changes nothing; sell() is the only function here that touches the real one.
// No law, good or trick is named below. She teaches a copy of the town everything a person could do, watches what the wording makes them
// do, and then tries the best of it again with a few clients. What the laws do not make worth doing she never sees.
//
// WHEN    From the second week (never the first), at block 0 of Tuesday, when Monday has been lived. At most one scheme a week, and never
//         one against the law she got round the week before: the player has one sheet a week, and gets that week to mend it.
// LEGAL   She sells nothing that has to be hidden, and nothing for which a client could be fined.
// PAYS    A copy that lives on from Tuesday lives the very week the town will live. So her clients' purses on Sunday, held against a copy
//         in which she stayed at home, are what the scheme will really bring them, her price already taken off.
// FAIR    She stays at home while the town is hungry, and drops a scheme that would cost the town half its chest in a week.
// REPLAY  A Deal is plain data and goes into the save. A replay calls sell() with it and never searches, so it is quick and exact.
import { ACTIONS, AX, NEEDS_IDEA } from './data.js';
import { forkTown } from './engine.js';
import { createRecords, createLog } from './records.js';
import { CAST } from '../data/roster.js';
import { binder, weekly } from '../story/claims.js';

export const FIRST_WEEK = 2, TUESDAY = 1;
/**
 * clients: doors she knocks on. purse: coins somebody must hold to be worth a knock. codes: acts in one scheme. least: coins a week
 * that make it worth her walk. share, dearest: her price, as a share of the gain she expects for them, in coins at most. unfed: the
 * share of the town without supper on one night, drain: the share of the chest lost, at which she stops (a loss
 * of `spare` coins stops nobody). proposals: of Claude's, a week.
 * look: days the copy lives in which everybody is clever. tries: sales tested, six days each, and six more for the copy without her. The
 * bill is counted in days lived, 3 + 6 + 6 x 2 at most, never in milliseconds, so a slow phone and a fast desk get the same town.
 */
export const LIMITS = Object.freeze({ clients: 4, purse: 8, codes: 3, least: 2, share: 0.25, dearest: 10, unfed: 1 / 20, drain: 0.5,
  spare: 60, proposals: 2, look: 3, tries: 2 });
const ME = CAST.OTTILIE;

// ---- what she may sell ----------------------------------------------------------------------------------------------------
/** Things done in the dark, or behind the constable's back. They are breaches, however well they pay. */
const CROOKED = new Set(['covert', 'hide', 'nightrun', 'steal']);
/** Everything else that takes an idea. What everybody does unprompted needs no lawyer. */
const HERS = ACTIONS.map((a, i) => NEEDS_IDEA[i] && !CROOKED.has(a));
/** Ways to come by a thing. Under a law that says one must have it they are plain obedience, and catching or making it is what a law that
 * pays for it was after. */
const GETS = new Set(['resell', 'gather', 'make', 'breed', 'surrender']), WORK = new Set(['gather', 'make', 'surrender']);
function obeys(law, act, good) {
  if (law.goodSet && !law.goodSet.has(good)) return false;
  if (law.on.verb.includes(act)) return law.effect === 'require' || law.effect === 'subsidy';
  return (law.effect === 'require' && GETS.has(act)) || (law.effect === 'subsidy' && WORK.has(act));
}
/** The law in force with this id, as the town's book holds it. The Crown's duties are not the player's words, so she leaves them alone. */
const statute = (town, id) => (/^C\d/.test(id) ? undefined : town.book.statutes.find((s) => s.news && s.id === id));
/** Is this open to everybody already, or has somebody in town had the idea by now? Then there is nothing to sell. */
const stale = (town, code) => town.common[code] === 1 || town.announced[code] === 1 || town.schemes.has(code);
const goodOf = (town, name) => (name === null ? 0 : town.names.indexOf(name));
const codeOf = (town, [act, good]) => AX[act] * town.NG + goodOf(town, good);

/** All that these laws could possibly make worth doing: every act of hers, with every good they name and whatever passes for it. */
function reach(town) {
  const goods = new Set([0]), codes = [];
  for (const s of town.book.statutes) if (statute(town, s.id)) for (const l of s.laws)
    for (const g of l.goodSet ?? town.everything) for (const k of town.kin[g]) goods.add(k);
  ACTIONS.forEach((act, a) => { if (!HERS[a] || town.no.has(act)) return;
    for (const g of goods) if (!stale(town, a * town.NG + g)) codes.push(a * town.NG + g); });
  return codes;
}
const teach = (r, code) => { if (r.know[code]) return; r.know[code] = 2; r.from.set(code, ME); r.vs.fill(-1); };

// ---- one week in a copy of the town ----------------------------------------------------------------------------------------
/** What somebody could sell up for: goods at their ordinary price. */
const worth = (town, r) => r.stock.reduce((s, n, g) => s + n * town.G[g].base, r.money);
/** A copy lives for so many days, to Sunday at the latest, with the recorder on. A generator: it gives way after every
 * two hours, and says true when a day is over, as term.js does when it lives a week. */
function* trial(town, prepare, days = 7) {
  const t = forkTown(town), monday = t.day - t.day % 7, end = Math.min(monday + 7, town.day + days);
  t.rec = createRecords(t, { base: monday }); prepare(t); while (t.day < end) { t.stepSlot(); yield t.slot === 0; }
  const slice = t.rec.week(1), log = createLog([slice]); let unfed = 0;
  for (let d = town.day; d < end; d++) unfed = Math.max(unfed, log.ask({ k: 'SUPPER', where: { ate: 0, d }, get: 'count' }));
  return { log, unfed: unfed / t.n, chest: t.treasury, worth: (who) => worth(t, t.R[who]), part: (monday + 7 - town.day) / (end - town.day),
    why: slice.events.filter((e) => e.k === 'WHY' && e.change === null && HERS[AX[e.act]] && statute(town, e.law)),
    wrong: new Set(slice.events.filter((e) => e.k === 'OFFENCE').map((e) => e.who)) };
}
/** A gain as a week's worth. weekly() counts claims and sales. An exchange has records of its own; anything else happened once at least. */
function worthOf(e, seen) {
  if (e.per === 'once') return e.gain; const w = weekly(e, seen.log); if (e.per !== 'unit' && e.per !== 'block') return w ?? 0;
  const where = { a: e.who, ...(e.good && { gaveGood: e.good }) };
  const n = seen.log.ask(e.per === 'unit' ? { k: 'SWAP', where, get: 'sum', of: 'gaveN' } : { k: 'SWAP', where, get: 'count' });
  return (w ?? e.gain * Math.max(1, n ?? 0)) * seen.part;                  // a copy that lived for half a week counted half of them
}
/** Who did what because of which law, and what a week of it was worth to them:
 * { act, laws, goods: Map(name -> coins), who: Map(id -> coins) }[].
 * untold: leave out what the town knew before. She cannot sell people their own idea. */
function dodges(town, seen, untold = false) {
  const all = new Map(), add = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);
  for (const e of seen.why) {
    const good = goodOf(town, e.good); if (untold && stale(town, AX[e.act] * town.NG + good)) continue;
    if (statute(town, e.law).laws.some((l) => obeys(l, e.act, good))) continue;
    const gain = worthOf(e, seen); if (!(gain > 0)) continue; const key = `${e.act} ${e.law}`;
    if (!all.has(key)) all.set(key, { act: e.act, laws: [e.law], goods: new Map(), who: new Map() });
    add(all.get(key).goods, e.good, gain); add(all.get(key).who, e.who, gain);
  }
  // The same act, by the same people, because of two laws at once: that is one scheme, and the better one.
  const out = [], crowd = (x) => [...x.who.keys()].join();
  for (const x of all.values()) {
    const twin = out.find((y) => y.act === x.act && crowd(x) === crowd(y)); if (twin) twin.laws.push(...x.laws); else out.push(x);
  }
  return out;
}

// ---- choosing ----------------------------------------------------------------------------------------------------------------
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0), plain = (p) => JSON.stringify(p.pairs);
/** Whom she calls on: those with most to gain who can pay her, the better known first. Not herself, not the
 * constable, and nobody in the cells. */
function callOn(town, who) {
  const open = ([id]) => id !== ME && id !== town.constable && !(town.R[id].jail > 0) && town.R[id].money > LIMITS.purse;
  return [...who].filter(open).map(([id, gain]) => ({ id, gain, pull: gain * (town.R[id].named ? 1.5 : 1) }))
    .sort((a, b) => b.pull - a.pull || a.id - b.id);
}
/** One idea, or two that the same people used together, as something to sell. What the town has seen before is worth less to her. */
function plan(town, parts, sold) {
  const both = parts.length > 1, who = new Map(), pairs = [];
  for (const [id, gain] of parts[0].who) if (!both || parts[1].who.has(id)) who.set(id, gain + (both ? parts[1].who.get(id) : 0));
  const best = (goods) => [...goods].sort((a, b) => b[1] - a[1] || byText(String(a[0]), String(b[0]))).slice(0, both ? 1 : 2);
  for (const x of parts) for (const [good] of best(x.goods)) pairs.push([x.act, good]);
  const list = callOn(town, who), calls = list.slice(0, LIMITS.clients); if (!calls.length) return null;
  const total = calls.reduce((s, x) => s + x.gain, 0), laws = [...new Set(parts.flatMap((x) => x.laws))];
  const known = new Set([...town.schemes.values()].map((s) => s.act)), before = new Set(sold.flatMap((d) => d.pairs.map((p) => p[0])));
  const fresh = Math.max(...parts.map((x) => (before.has(x.act) ? 0.3 : known.has(x.act) ? 0.6 : 1)));
  const score = Math.sqrt(total) * fresh * (laws.length > 1 ? 1.5 : 1);
  return { pairs, laws, score, mean: total / calls.length, to: calls.map((x) => x.id),
    next: list.slice(calls.length, 2 * LIMITS.clients).map((x) => x.id) };
}
/** What the town's own cleverness suggests, best first. */
function plans(town, seen, sold, rested) {
  const parts = dodges(town, seen, true).filter((x) => !x.laws.every((l) => rested.has(l))), list = parts.map((x) => plan(town, [x], sold));
  parts.forEach((x, i) => parts.slice(i + 1).forEach((y) => {
    if (x.act !== y.act && [...x.who.keys()].filter((id) => y.who.has(id)).length > 1) list.push(plan(town, [x, y], sold)); }));
  return list.filter((p) => p && p.mean >= LIMITS.least).sort((a, b) => b.score - a.score || byText(plain(a), plain(b)));
}
const priceOf = (mean) => Math.max(1, Math.min(LIMITS.dearest, Math.floor(mean * LIMITS.share)));

/** Did it work? The clients must have done it because of a law in force, broken none for it, and have more on Sunday than without her. */
function verdict(town, deal, seen, without) {
  const acts = [...new Set(deal.pairs.map((p) => p[0]))], did = new Set(), used = new Set(), laws = new Map();
  for (const x of dodges(town, seen)) if (acts.includes(x.act)) for (const id of deal.to) if (x.who.has(id)) {
    did.add(id); used.add(x.act); for (const l of x.laws) laws.set(l, (laws.get(l) ?? 0) + 1); }
  const up = (id) => seen.worth(id) - without.worth(id), purse = deal.to.reduce((s, id) => s + up(id), 0);
  const lost = without.chest - seen.chest, caught = (id) => seen.wrong.has(id) && !without.wrong.has(id);
  const why = !did.size ? 'nobody could make it pay'
    : used.size < acts.length ? 'half of it was never needed'
    : seen.unfed > LIMITS.unfed ? 'the town would go hungry'
    : (seen.chest < 0 && without.chest >= 0) || lost > Math.max(LIMITS.spare, LIMITS.drain * without.chest) ? 'the town could not afford it'
    : did.size * 2 < deal.to.length ? 'too few of them could use it'
    : deal.to.some(caught) ? 'it is against the law'
    : purse <= 0 ? 'they would be no better off' : 'it pays';
  return { ok: why === 'it pays', why, harm: why.startsWith('the town'), purse: Math.round(purse * 10) / 10,
    happy: deal.to.filter((id) => did.has(id) && !caught(id) && up(id) > 0),
    laws: [...laws].sort((a, b) => b[1] - a[1] || byText(a[0], b[0])).map((x) => x[0]) };
}

// ---- Tuesday ---------------------------------------------------------------------------------------------------------------------
const nothing = (why, more = {}) => ({ deal: null, why, heard: [], tried: [], ...more });
/**
 * She reads the book and looks for something to sell. A generator that gives way as trial() does, so the worker can answer other
 * questions in between: study().next() until done, or finish(study(...)). It draws nothing from the town's chance and leaves no trace.
 *   week       of the term. sold: every Deal of this term so far, oldest first.
 *   proposals  live Claude's, each one to three [act, good] pairs. Tried first, by the same rules, and named in `heard`.
 *   alone      true: nothing but the proposals.
 * Returns { deal: Deal | null, why, heard: { pairs, adopted, why }[], tried: { pairs, to, why, purse }[] }.
 * Deal { week, by, pairs: [act, good | null][], laws: ids, to: ids, fee, gap, purse }: gap picks her words, purse is what the clients
 * have on Sunday, all together, beyond what they would have had.
 */
export function* study(town, { week, sold = [], proposals = [], alone = false }) {
  if (week < FIRST_WEEK) return nothing('it is her first week too');
  if (town.day % 7 !== TUESDAY || town.slot !== 0) return nothing('she only calls on Tuesdays');
  if (!town.book.statutes.some((s) => statute(town, s.id))) return nothing('there is no law to read');
  const heard = [], tried = [], rested = new Set(sold.filter((d) => d.week === week - 1).flatMap((d) => d.laws));
  const everybody = (codes) => (t) => { for (const r of t.R) if (r.id !== ME && r.id !== t.constable) for (const c of codes) teach(r, c); };
  let without = null, left = LIMITS.tries, deal = null; const harm = new Set();
  /** Sells it in a copy. If it paid for some of them only, she tries once more with those, or else with the next on her list. Sets deal. */
  function* test(p, again = true) {
    if (!left) return 'she ran out of time'; left--; without ??= yield* trial(town, () => {});
    const offer = { week, by: ME, pairs: p.pairs, laws: p.laws, to: p.to, fee: priceOf(p.mean) };
    const seen = yield* trial(town, (t) => sell(t, offer)), v = verdict(town, offer, seen, without);
    tried.push({ pairs: p.pairs, to: p.to, why: v.why, purse: v.purse });
    if (v.ok) deal = { ...offer, laws: v.laws, gap: gapOf(town, v.laws, p.pairs), purse: v.purse };
    else if (v.harm) p.pairs.forEach((x) => harm.add(x[0]));
    else if (again && v.happy.length < p.to.length && (v.happy.length || p.next.length))
      return yield* test({ ...p, to: v.happy.length ? v.happy : p.next }, false);
    return v.why;
  }
  for (const raw of proposals.slice(0, LIMITS.proposals)) {
    const pairs = readPairs(town, raw); let why = 'it is not something she can sell';
    if (deal) why = 'she had already found something';
    else if (pairs?.some((p) => stale(town, codeOf(town, p)))) why = 'the town has thought of it';
    else if (pairs) {
      const p = proposed(town, yield* trial(town, everybody(pairs.map((x) => codeOf(town, x))), LIMITS.look), pairs, rested);
      why = p ? yield* test(p) : 'nobody could make it pay';
    }
    heard.push({ pairs: pairs ?? [], adopted: why === 'it pays', why });
  }
  if (deal) return { deal, why: 'it pays', heard, tried };
  const codes = alone ? [] : reach(town); if (!codes.length) return nothing('there is nothing else to try', { heard, tried });
  const seen = yield* trial(town, everybody(codes), LIMITS.look);
  if (seen.unfed > LIMITS.unfed) return nothing('the town is hungry', { heard, tried });
  const list = plans(town, seen, sold, rested); if (!list.length) return nothing('she found no gap', { heard, tried });
  for (const p of list) {
    if (p.pairs.some((x) => harm.has(x[0]))) continue; if (!left) break;
    yield* test(p); if (deal) return { deal, why: 'it pays', heard, tried };
  }
  return nothing('nothing she tried would pay', { heard, tried });
}
/**
 * For the worker's `scheme` job, on a Monday: would she take up these pairs of Claude's? A copy gets the laws as they would be sealed and
 * lives Monday; then the same test as on Tuesday. A generator as well. Returns { adopted, why }.
 */
export function* hear(town, { week, sold = [], pairs, laws, changed = [] }) {
  if (town.slot !== 0 || town.day % 7 !== 0) return { adopted: false, why: 'she only listens on Mondays' };
  const t = forkTown(town); t.enact(laws, changed);
  while (t.day === town.day) { t.stepSlot(); yield t.slot === 0; }
 
  const x = yield* study(t, { week, sold, proposals: [pairs], alone: true });
  return { adopted: Boolean(x.deal), why: x.heard[0]?.why ?? x.why };
}
/** Runs a study to its end at once. */
export function finish(steps) { for (;;) { const x = steps.next(); if (x.done) return x.value; } }

/** Claude's pairs, or anybody's: one to three acts that she may sell, with goods the town knows. Anything else: null. */
export function readPairs(town, raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > LIMITS.codes) return null; const out = [];
  for (const p of raw) {
    if (!Array.isArray(p) || typeof p[0] !== 'string') return null;
    const [act, thing] = p, good = thing === undefined || thing === 'coin' ? null : thing;
    if (!Object.hasOwn(AX, act) || !HERS[AX[act]] || town.no.has(act)) return null;
    if (good !== null && !(typeof good === 'string' && town.names.includes(good))) return null;
    if (!out.some((q) => q[0] === act && q[1] === good)) out.push([act, good]);
  }
  return out;
}
/** Claude's pairs as a plan, if anybody in the copy used them. The pairs stay as he gave them. */
function proposed(town, seen, pairs, rested) {
  const acts = new Set(pairs.map((p) => p[0]));
  const parts = dodges(town, seen, true).filter((x) => acts.has(x.act) && !x.laws.every((l) => rested.has(l)));
  if (!parts.length) return null;
  const p = plan(town, parts.slice(0, 2), []) ?? plan(town, parts.slice(0, 1), []); return p && { ...p, pairs };
}

// ---- the sale --------------------------------------------------------------------------------------------------------------------
/**
 * She calls on her clients. At block 0 of Tuesday, on the real town, on any copy that is to live that week (a patch tried out, a RERUN),
 * and on a replay. Records: IDEA for her, nth 1, and her fees under INCOME, as 'gift', the
 * word firms.js has for a fee. Each client who then does it gets IDEA with `from` her, and
 * WHY with the law; those the town writes by itself. A deal from a save may hold anything, so all of it is checked. False: not sold.
 */
export function sell(town, deal) {
  const pairs = readPairs(town, deal?.pairs), to = [].concat(deal?.to ?? []);
  if (!pairs || !to.length || to.length > LIMITS.clients) return false;
  if (new Set(to).size < to.length || !to.every((id) => Number.isInteger(id) && id >= 0 && id < town.n && id !== ME)) return false;
  if (!(Number.isInteger(deal.fee) && deal.fee >= 0 && deal.fee <= LIMITS.dearest)) return false;
  const laws = [].concat(deal.laws ?? []).filter((id) => statute(town, id)), me = town.R[ME], { rec } = town;
  for (const p of pairs) {
    const code = codeOf(town, p), [act, good] = p;
    if (!me.know[code]) { me.know[code] = 2; me.from.set(code, -1); me.vs.fill(-1); }
    if (laws.length && !town.schemes.has(code)) {                          // hers from now on, even if the law is mended and nobody uses it
      town.schemes.set(code, { code, act, good, laws, by: ME, day: town.day, followers: [] });
      if (rec.on) rec.idea({ scheme: code, act, good, who: ME, from: -1, nth: 1, law: laws[0] }); }
    for (const id of to) teach(town.R[id], code);
  }
  for (const id of to) {
    const r = town.R[id], fee = Math.min(deal.fee, Math.max(0, r.money)); if (!(fee > 0)) continue;
    r.money -= fee; me.money += fee;
    if (rec.on) { rec.income({ who: id, source: 'cost', sum: -fee }); rec.income({ who: ME, source: 'gift', sum: fee }); }
  }
  return true;
}

// ---- her letter ------------------------------------------------------------------------------------------------------------------
// What the wording left open, in her words. {good} {named} are filled from the log, {law} is what the player typed. A law that pays for a
// thing, or asks for one, is got round differently from a law that limits it, so those have frames of their own.
const GAPS = {
  relabel: 'Your law covers {good}. It does not mention {named}.',
  'relabel.typed': 'You wrote "{law}." You did not write {named}.',
  'relabel.pay': 'Your law pays for {named}. It has not met my clients\' {good}.',
  swap: 'Your law is about selling. My clients no longer sell {good}. They exchange it.',
  lend: 'Your law asks who has {good}. My clients have lent theirs to friends.',
  'lend.money': 'Your law asks who has the money. My clients have lent theirs to friends.',
  'lend.house': 'Your law asks who has the house. My clients have lent theirs to friends.',
  'lend.require': 'Your law says what a house must have. It does not say whose.',
  breed: 'Your law pays for {good}. It does not ask where they come from.',
  resell: 'Your law pays for {good}. They can be bought for less.',
  circle: 'Your law pays for every sale of {good}. My clients have sold the same one twice.',
  falseReport: 'Your law pays for a report. It does not ask for a true one.',
  shift: 'Your law keeps certain hours. My clients now keep the others.',
  'shift.any': 'Your law does not say when. My clients have changed their hours.',
  register: 'Your law goes by trade. A change of trade costs sixpence.',
  front: 'Your law goes by the name over the door. My clients have changed the name.',
  split: 'Your law counts heads in a firm. It does not count firms.',
  relocate: 'Your law goes by the address. My clients have moved.',
  parcel: 'Your law goes by the load. My clients now send small ones.',
  rehouse: 'Your law goes by the house. My clients have moved in with friends.',
  quit: 'Your law helps those without work. My clients have resigned.',
  other: 'I have read your law twice. It forbids less than it says.',
};
const TAILS = ['I have told {count}. My fees came to {sum}.', 'This was news to {count}. I am {sum} better off.',
  'I explained this to {count}, for {sum} in all.'];
/** What a law must be like for the words above to be true of it. Without that, she says no more than `other`. */
const FITS = {
  swap: (l) => l.on.verb.includes('sell') || l.on.verb.includes('let'), shift: (l) => l.when, 'shift.any': (l) => !l.when,
  breed: (l) => l.effect === 'subsidy', resell: (l) => l.effect === 'subsidy', circle: (l) => l.effect === 'subsidy',
  falseReport: (l) => l.effect === 'subsidy', quit: (l) => l.effect === 'subsidy', register: (l) => l.who?.trade, front: (l) => l.who,
  relocate: (l) => l.place || l.spots, 'lend.require': (l) => l.effect === 'require' };
/** Which words suit: one key for each act, two at most. ids: the laws it gets round. */
function gapOf(town, ids, pairs) {
  const laws = ids.flatMap((id) => statute(town, id).laws), acts = [...new Set(pairs.map((p) => p[0]))].slice(0, 2);
  return acts.map((a) => {
    const g = goodOf(town, pairs.find((p) => p[0] === a)[1]); let key = a;
    if (a === 'relabel') key = laws.some((l) => l.effect !== 'subsidy' && (!l.goodSet || l.goodSet.has(g))) ? a : 'relabel.pay';
    else if (a === 'shift' && !laws.some(FITS.shift)) key = 'shift.any';
    else if (a === 'lend' && laws.every((l) => l.effect === 'require')) key = 'lend.require';
    else if (a === 'lend' && (!g || town.G[g].service)) key = g ? 'lend.house' : 'lend.money';
    return GAPS[key] && (!FITS[key] || laws.some(FITS[key])) ? key : 'other'; });
}
/**
 * For term.letters(), once the week is over: { kind: 'scheme', from, text, claim }, or null if her clients never used it, or if the log
 * cannot prove a word of it. book: the LawRecords in force that week. days: [Monday, Sunday] of the week she sold it.
 */
export function letter(deal, log, book, days) {
  const tuesday = days[0] + TUESDAY, d = [tuesday, days[1]];
  const to = (id) => binder(log, { law: book.find((l) => l.id === id), days, speech: true });
  if (!deal.laws.every((id) => book.some((l) => l.id === id))) return null; const all = to(deal.laws[0]);
  /** One act: what it says, what fills it, what proves it. Null when no client did it for this law. */
  const part = (key, i) => {
    const act = key === 'other' ? deal.pairs[Math.min(i, deal.pairs.length - 1)][0] : key.split('.')[0], fills = {};
    const where = { act, law: deal.laws, d, change: null, who: deal.to };
    const refs = log.list('WHY', where), one = refs[0]; if (!one) return null;
    const { law } = one, c = to(law), wrote = String(book.find((l) => l.id === law).typed ?? '').toLowerCase();
    let frame = GAPS[key] ?? GAPS.other; const good = c.good(one, 'good');
    if (act === 'relabel') {
      const sale = { made: one.good, law, d }, other = log.list('SALE', sale).map((x) => x.named).filter((x) => x && x !== one.good);
      fills.named = c.good({ k: 'SALE', where: { ...sale, named: other }, get: 'first', of: 'named' });
      const said = other.length && wrote.includes(String(fills.named.text ?? '').toLowerCase());
      if (key === 'relabel' && said) frame = GAPS.other;
      else if (key === 'relabel' && !i && c.typed().text) { fills.law = c.typed(); frame = GAPS['relabel.typed']; }
    }
    if (frame.includes('{good}')) fills.good = good; if (!frame.includes('{named}')) delete fills.named;
    const slots = Object.fromEntries(Object.entries(fills).map(([k, f]) => [k + (i || ''), f]));
    return { frame: frame.replace(/\{(\w+)\}/g, (_, k) => `{${k}${i || ''}}`), slots, refs,
      when: c.is({ k: 'WHY', where: { ...where, law }, get: 'count' }, '>=', 1) };
  };
  const parts = deal.gap.map(part); if (!parts.length || parts.includes(null)) return null;
  const told = { k: 'IDEA', where: { from: ME, act: deal.pairs.map((p) => p[0]), d }, get: 'distinct', of: 'who' };
  const fees = { k: 'INCOME', where: { who: ME, source: 'gift', d: tuesday }, get: 'sum', of: 'sum' };
  const hers = log.ask(fees) <= deal.fee * deal.to.length;                 // more, if somebody else paid her a fee that day
  const fills = Object.assign({ count: all.count(told, { unit: 'person' }), sum: all.money(fees) }, ...parts.map((p) => p.slots));
  const own = log.list('IDEA', { who: ME, law: deal.laws, d: tuesday, from: -1 }).slice(0, 1);
  const frame = `${parts.map((p) => p.frame).join(' ')} ${!hers ? 'I explained this to {count}.'
    : parts.length > 1 ? 'My fees came to {sum}.' : TAILS[deal.week % TAILS.length]}`;
  for (const k of ['count', 'sum']) if (!frame.includes(`{${k}}`)) delete fills[k];
  const claim = all.make('letter.scheme', { fills, when: [...parts.map((p) => p.when), all.is(told, '>=', 1)],
    refs: [...own, ...parts.flatMap((p) => p.refs)], people: [ME, ...deal.to] }, frame);
  return claim && { kind: 'scheme', from: ME, text: claim.text, claim };
}
