// A whole term of office: the prologue, the weeks, the statute book, and how it ends (CONTRACTS 6.4). It runs in the worker.
// Called by sim/worker.js, tools/bake-prologue.mjs, tests/gates and the headless players. Long work is written as generators, which
// yield true at the end of each day and false after every other two hours, so that the worker can let a typed law in between.
// Every law of the player is written to the log here, and only here are weeks counted: the engine is told what stands today, no more.
import { makeTown, forkTown } from './engine.js';
import { createRecords, createLog, rerun } from './records.js';
import { translate, translateAll, factsOf, keepFacts } from './translate.js';
import { runs, HAVE } from './features.js';
import { createPlayback, breadDays } from './playback.js';
import { guilty, patching } from './guilt.js';
import { PROLOGUE, problemOf, orderFor, inheritedFor, crisisOf, answers, isFirstTerm, isShort } from './problems.js';
import { hear, letter as herLetter, sell, study, TUESDAY } from './schemes.js';
import { GOODS, TOWN } from './data.js';
import { fromShort, changeFromShort, applyChange, validateRule, validateChange } from '../clerk/rules.js';
import { createClerk, overlaps } from '../clerk/clerk.js';
import { OBJ } from '../clerk/words.js';
import { CAST } from '../data/roster.js';
import { binder } from '../story/claims.js';
import { gift, warningsOf, wordsThen } from './letters.js';
import { stops as tell } from '../story/stops.js';

/** Changes whenever the same laws could give another town. tests/term/version.mjs says if it is out of date, and writes it. */
export const SIM_VERSION = '27a42a11';
const SLOTS = 84, PEN = { chest: 1600, bread: 5 }, WIN = { purse: 0, bread: 2, trust: 40 }, TOLERATED = 46, MISSED = 52, RUNOUT = 25;
/** What Dorcas lends, and what she takes for it each Monday if there is no law she would rather be let off. The ship: loaves. */
const LOAN = 600, INTEREST = 40, RELIEF = 600;
/**
 * How much two weeks must differ before the law gets the credit or the blame. The same week lived twice under the same laws, with other
 * luck, differs in a street by 122 coins and 12 hours of sleep in the middle case. But the card names the worst of six streets, and the
 * worst of six by luck alone is above 40 hours in one week of five. No figure of 46 pairs of weeks passed these by luck.
 */
const CHANCE = { coin: 1000, sleep: 90, purse: 40 };
/**
 * What everybody thinks the less of a magistrate who hears the week's petition and writes nothing: in the town of the film, where the rats
 * do the rest, and in others. Each silent Monday straight after another costs a point more. One alone is forgiven.
 */
const UNHEARD = [2.5, 4];
/**
 * What everybody thinks of a sheet, in a five-week term: better of a law about the week's petition, whatever it says, and worse of one about
 * something else: in the town of the film, and in others. So a joke is free if it is about the trouble in hand, and a mend for last week is
 * paid for with this week's petition.
 */
const HEED = [{ yes: 1.5, no: -1 }, { yes: 1, no: -2 }];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clean = (l) => { const { untils, asLongAs, ...r } = l; return structuredClone(r); };

// ---- what moved a counter ------------------------------------------------------------------------------------------------
// The words for each reason in the log. {law} is the player's own words; the second line is for a law too long to quote.
const PURSE = {
  payment: ['Paid out under “{law}”', 'Paid out under a law'], tax: ['Collected under “{law}”', 'Collected under a law'],
  fine: ['Fines under “{law}”', 'Fines'], licence: ['Licences under “{law}”', 'Licences'], upkeep: ['Wages at the courthouse'],
  laws: ['Watching the laws'], bill: ['The Crown’s bill'], gaol: ['Gruel in the cells'], 'handed in': ['Goods handed in, and sold'],
  loan: ['Lent by Dorcas Tull'], interest: ['Interest to Dorcas Tull'], 'tax poll': ['The rates, which everybody pays'],
    'payment relief': ['Relief for the poor'],
    'fine theft': ['Fines for theft'] };
const FEELING = {
  vermin: ['Rats, geese and other pests'], hunger: ['Missed suppers'], 'no work': ['No work'], 'lost work': ['Lost jobs'],
    ruin: ['Shops that failed'],
  eviction: ['Evictions'], 'no roof': ['Nights without a roof'], brawls: ['Brawls'], fire: ['Fires'], rent: ['Rents'],
  'sleepless nights': ['Sleepless nights'], 'short pay': ['Short pay'], 'false reports': ['False reports'],
  'fear of empty shelves': ['Fear of empty shelves'], 'empty treasury': ['An empty chest'],
    'a rich town hall': ['A full chest, and nothing done with it'],
  taxed: ['Paying under “{law}”', 'Taxes'], fined: ['Fines under “{law}”', 'Fines'],
  'fined friends': ['Friends fined under “{law}”',
    'Friends who were fined'],
  'paid by the town': ['Money from “{law}”', 'Money from the town'], 'fed by the town': ['Meals from the town'],
  'cleverer neighbours': ['Neighbours who got round “{law}”', 'Neighbours who got round a law'], time: ['Time, which passes'],
  unheard: ['Nothing written on Monday'], heard: ['A law about Monday’s petition'], 'passed over': ['Monday’s petition, passed over'], punished: ['Punishments under “{law}”', 'Punishments'],
  'punished friends': ['Friends punished under “{law}”', 'Friends who were punished'],
  'punished rivals': ['Rivals who were punished'] };
const MADE = { bread: 'Bread baked', cake: 'Cakes baked', fish: 'Fish landed', grain: 'Grain brought in' };
const WASTE = { vermin: 'Eaten by rats', spoiled: 'Gone bad', fire: 'Lost to fire' };

/** The three things that moved Purse, Bread and Trust most in a week, each a checked claim. Bread is counted in loaves. */
export function causesOf(log, days, book) {
  const cause = (law, lines, sum, refs, { who = -1, by = 1 } = {}) => {
    const c = binder(log, { law, days }), n = log.ask(sum); if (!n || !refs.length) return null;
    for (const line of lines) {
      const claim = c.make('cause', { fills: line.includes('{law}') ? { law: law ? wordsThen(c, law.id, days) : null } : {},
        when: [c.is(sum, '==', n)], refs }, line);
      if (claim) return { text: claim.text, who, amount: n * by, claim }; }
    return null; };
  const heaviest = (list) => list.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount) || (a.text < b.text ? -1 : 1));
  const flows = (k, field, words, by) => {
    const groups = new Map();
    for (const e of log.list(k, { d: days })) { if (e[field] === undefined || (k === 'TRUST' && e.new !== undefined)) continue;
      const key = `${e.why}|${e.law ?? ''}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(e); }
    return heaviest([...groups.values()].flatMap((list) => {
      const { why, law = null } = list[0], record = book.find((l) => l.id === law) ?? null, lines = words[`${why} ${law}`] ?? words[why];
        if (!lines) return [];
      const top = [...list].sort((a, b) => Math.abs(b[field]) - Math.abs(a[field]) || a.id - b.id).slice(0, 6),
        one = new Set(list.map((e) => e.who ?? -1));
      return cause(record, record || lines.length < 2 ? lines : lines.slice(1), { k, where: { d: days, why, law: law ?? null }, get: 'sum',
        of: field },
        top, { by, who: one.size === 1 ? top[0].who ?? -1 : -1 }) ?? []; }));
  };
  const purse = flows('TREASURY', 'sum', PURSE, 1), all = flows('TRUST', 'delta', FEELING, 1 / 203);
  // Time heals everybody a little every day. It is given only when there is nothing else to say.
  const time = all.filter((x) => x.text === FEELING.time[0]), trust = [...all.filter((x) => !time.includes(x)), ...time];
  const came = [], went = [], foods = Object.keys(GOODS).filter((g) => GOODS[g].food && !GOODS[g].live);
  for (const food of foods) for (const of of ['made', 'landed', 'eaten']) {
    const rows = log.list('LARDER', { d: days, food }).filter((r) => r[of] > 0), sign = of === 'eaten' ? -1 : 1, line = of === 'made' ?
      MADE[food] ?? 'Food made'
      : of === 'landed' ? 'Food off the ships' : { bread: 'Bread eaten', cake: 'Cake eaten', fish: 'Fish eaten' }[food] ?? 'Food eaten';
    const x = cause(null, [line], { k: 'LARDER', where: { d: days, food }, get: 'sum', of }, rows.slice(0, 7),
      { by: sign * GOODS[food].food }); if (x) (sign > 0 ? came : went).push(x); }
  const waste = foods.flatMap((good) => Object.keys(WASTE).flatMap((why) => cause(null, [WASTE[why]],
    { k: 'LOSS', where: { d: days, good, why }, get: 'sum', of: 'n' },
    log.list('LOSS', { d: days, good, why }).slice(0, 7), { by: -GOODS[good].food }) ?? []));
  // One thing that came in, one that was eaten and one that was wasted say more than three catches of fish.
  const bread = [came, went, waste].flatMap((l) => heaviest(l).slice(0, 1));
  return { purse: purse.slice(0, 3), bread, trust: trust.slice(0, 3) };
}

const minus = (a, b) => ({ get: 'minus', a, b });

// ---- the term ------------------------------------------------------------------------------------------------------------------
export function createTerm({ code, history = [], without = [], trials = true }) {
  if (!Number.isInteger(code) || code < 1000 ||
    code > 9999) throw new Error('createTerm: a town code has four digits, and starts with 1 to 9');
  const first = isFirstTerm(code), short = isShort(code), of = short ? 5 : 10, base = first ? 21 : 7, order = orderFor(code);
  const town = makeTown({ seed: first ? PROLOGUE.seed : code, without }), rec = town.rec = createRecords(town, { base });
  const log = createLog(), prologue = [], results = [], sundays = [], pending = [], mended = new Map();
  let book = [], week = 0, now = null, before = null, lived = [], over = null, next = 1, started = false, busy = false;
  let mail = [], loan = null, ship = false, famines = 0, deals = [], ideas = [], again = null;     // again: last week's laws tried without
  const clerk = createClerk({ runs, translate, facts: () => factsOf(town) });

  // ---- the statute book ---------------------------------------------------------------------------------------------------------
  const live = () => book.filter((l) => !l.end && l.via !== 'crown');
  const standing = (list = book) => list.filter((l) => !l.end && !l.asleep && l.via !== 'crown').flatMap((l) => l.laws);
  const wordsOf = (l) => l.text ?? l.typed;
  /** Puts rules into a record, as engine laws. until: when each of them ends, or null. */
  function put(l, rules, facts, untils) {
    const t = translateAll(rules, { id: l.id, facts });
    if (!t.laws.length && !t.absent) throw new Error(`I cannot put that into the book. ${t.left[0] ?? ''}`.trim());
    Object.assign(l, { rules: t.rules, laws: t.laws, engine: t.laws.map((x) => x.id), facts: structuredClone(keepFacts(t.used, l.facts)),
      untils }); return l;
  }
  const untilsOf = (rules) => rules.map((r) => (r.weeks ? town.day + 7 * r.weeks : null));
  const coins = (a) => (a && Number.isFinite(a.n) ? (a.unit === 'coin' ? a.n * 2 : a.n) : null);
  const fineOf = (rules) => { const p = [].concat(rules.find((r) => r.pen)?.pen ?? []).find((x) => x.kind === 'fine');
    return p && Number.isFinite(p.n) ? (p.unit === 'sixpence' ? p.n : p.n * 2) : null; };
  const lawRecord = (l, op, more) => rec.law({ law: l.id, op, typed: l.typed, toWit: l.toWit, oldText: '', newText: '',
    fine: fineOf(l.rules),
    amounts: l.rules.map((r) => coins(r.amt)).filter((n) => n !== null), endDay: null, ...more });
  const kinds = (l) => l.rules.map((r) => r.do);
  function record(id, n, { typed, toWit = null, via }, rules, facts) {
    const l = { id, n, typed, toWit, via, rules: [], facts: {}, week, start: { day: town.day }, end: null, asleep: null, engine: [],
      laws: [], bit: null,
      history: [], guilty: [], text: typed };
    return put(l, rules, facts, untilsOf(rules));
  }
  /** Says what the engine should know of it: its laws as they were before, so that people can say why they stopped. */
  const undone = (l, change) => ({ law: l.id, change, laws: l.laws, asleep: !!l.asleep, today: l.start.day === town.day });

  /**
   * What a sheet does to the book, worked out on a copy. Nothing is changed until all of it is known to work.
   * Returns the new book, the changes for the engine, and the records to write.
   */
  function plan(sheet) {
    const list = book.map((l) => ({ ...l, history: l.history.slice(), guilty: l.guilty.slice() })), changed = [], write = [],
      touched = new Set(), today = factsOf(town);
    const player = () => list.filter((l) => !l.end && l.via !== 'crown'), { typed, toWit = null } = sheet, said = { typed, toWit };
    const note = (l, op, old, newText) => l.history.push({ week, op, oldText: wordsOf(old), newText, oldRules: old.rules,
      newRules: op === 'repeal' ? [] : l.rules, text: typed });
    const strike = (l, why) => { const old = { ...l }; changed.push(undone(l, 'repeal')); l.end = { day: town.day, why }; l.asleep = null;
      note(l, 'repeal', old, '');
      write.push(() => lawRecord(l, 'repeal', { ...said, oldText: wordsOf(old), endDay: town.day })); };
    const alter = (l, op, rules, facts, untils) => {
      const old = { ...l }, amend = op === 'amend' || op === 'exempt'; changed.push(undone(l, 'amend')); put(l, rules, facts, untils);
        if (amend) l.text = toWit ?? typed;
      note(l, op, old, wordsOf(l)); write.push(() => lawRecord(l, op, { ...said, do: kinds(l), oldText: wordsOf(old),
        newText: wordsOf(l) })); };
    for (const c of sheet.changes ?? []) {
      const a = applyChange(c, player().map(({ id, rules }) => ({ id, rules })));
        if (!a.ok) throw new Error(`That change cannot be made: ${a.errors[0]}`);
      for (const id of a.touched) {
        const l = list.find((x) => x.id === id), to = a.book.find((x) => x.id === id); touched.add(id);
        if (!to) { strike(l, 'repeal'); continue; }
        if (c.op === 'suspend') { const old = { ...l }; changed.push(undone(l, 'suspend'));
          l.asleep = { untilDay: town.day + 7 * c.weeks }; note(l, 'suspend', old, wordsOf(l));
          write.push(() => lawRecord(l, 'suspend', { ...said, oldText: wordsOf(l), newText: wordsOf(l), endDay: l.asleep.untilDay }));
            continue; }
        if (c.op === 'repeal') { const keep = l.rules.map((r) => to.rules.includes(r));
          alter(l, 'amend', to.rules, l.facts, l.untils.filter((u, i) => keep[i])); continue; }
        // A new amount is measured by today's town. Everything else in the law keeps the figures of the day it was sealed.
        const fresh = c.op === 'amend' && c.set.amt;
        alter(l, c.op, to.rules, fresh ? today : keepFacts(l.facts, today), to.rules.map((r, i) => (c.set?.weeks &&
          !same(r, l.rules[i]) ? town.day + 7 * r.weeks : l.untils[i]))); }
    }
    if (sheet.rules?.length) {
      const l = record(`L${next}`, next, sheet, sheet.rules, today);
      if (!sheet.keepBoth) for (const old of player()) {
        if (old.asleep || touched.has(old.id)) continue; const keep = old.rules.map((r) => !l.rules.some((q) => overlaps(q, r)));
        if (keep.every((k) => !k)) strike(old, 'replaced');
          else if (keep.some((k) => !k)) alter(old, 'amend', old.rules.filter((r, i) => keep[i]), old.facts,
          old.untils.filter((u, i) => keep[i])); }
      list.push(l); write.push(() => { lawRecord(l, 'start', { ...said, do: kinds(l), newText: typed }); draft(l); });
    }
    return { list, changed, write };
  }
  /** What the sheet on the desk spoke of, for lines about people who heard of it early. */
  function draft(l) {
    const uniq = (a) => [...new Set(a)], spots = [];
    for (const x of l.laws) if (x.spots) for (let s = 0; s < 31; s++) if ((x.spots >>> s) & 1) spots.push(s);
    rec.draft({ goods: uniq(l.laws.flatMap((x) => x.on.good ?? [])), spots: uniq(spots),
      hours: uniq(l.rules.flatMap((r) => r.when?.hours ?? [])),
      amounts: l.rules.map((r) => coins(r.amt)).filter((n) => n !== null), typed: l.typed });
  }
  /** What the engine is told: today's book, and for every law that changed, the book as it would be without that change. */
  function told(list, changed) {
    const at = (c) => list.flatMap((l) => (l.id === c.law ? c.laws : standing([l])));
    // a law first set down today has never been obeyed, so its ending explains nothing, and nor does that of a law that was asleep
    return changed.filter((c) => !c.today && !c.asleep).map((c) => ({ law: c.law, change: c.change, laws: at(c) }));
  }
  function enact(changed) {
    town.enact(standing(), told(book, changed));
    for (const l of book) if (!l.end) l.bit = town.book.statute(l.id)?.bit ?? l.bit;
  }

  // ---- Mondays --------------------------------------------------------------------------------------------------------------------
  /** Everything that happens before anybody writes: laws run out or come back, and this week's trouble begins. */
  function openWeek() {
    week++; const day = town.day, p = problemOf(order[week - 1]); ideas = [];
    if (loan && !loan.law) { town.chest(-INTEREST, 'interest', null, CAST.DORCAS); town.R[CAST.DORCAS].money += INTEREST;
      now.purse = town.treasury; }
    for (const l of live()) {
      if (l.asleep && day >= l.asleep.untilDay) { l.asleep = null;
        lawRecord(l, 'resume', { do: kinds(l), oldText: wordsOf(l), newText: wordsOf(l) }); }
      const due = l.untils.map((u) => u !== null && day >= u); if (!due.some(Boolean)) continue;
      const old = { ...l }; pending.push(undone(l, 'expire'));
      if (due.every(Boolean)) { l.end = { day, why: 'expire' }; l.asleep = null; } else put(l, l.rules.filter((r, i) => !due[i]), l.facts,
        l.untils.filter((u, i) => !due[i]));
      l.history.push({ week, op: 'expire', oldText: wordsOf(old), newText: l.end ? '' : wordsOf(l), oldRules: old.rules,
        newRules: l.end ? [] : l.rules, text: '' });
      lawRecord(l, l.end ? 'expire' : 'amend', { do: l.end ? undefined : kinds(l), oldText: wordsOf(old), newText: l.end ? '' : wordsOf(l),
        endDay: l.end ? day : null }); }
    for (const l of book) if (l.via === 'crown' && !l.end && day >= l.asLongAs) { l.end = { day, why: 'expire' };
      lawRecord(l, 'expire', { oldText: l.typed, endDay: day }); }
    if (!first && week === 1) inherit();
    const c = crisisOf(p, code); if (c) town.startCrisis(c);
    if (c?.duty) { const rules = fromShort(p.crown.short), l = { ...record(`C${1 + book.filter((x) => x.via === 'crown').length}`, 0,
      { typed: p.crown.typed, via: 'crown' }, rules, factsOf(town)), laws: c.duty,
      engine: c.duty.map((x) => x.id), asLongAs: day + 7 * c.weeks }; book.push(l);
        lawRecord(l, 'start', { do: kinds(l), newText: l.typed }); }
    const who = p.petitioner(town, log);
    desk = { p, who, petition: rec.petition({ who, problem: p.id, asks: lineOf(p, who), good: null, answeredBy: null }), line: lineOf(p,
      who) };
  }
  let desk = null;
  /** The same law, whatever the fine for breaking it, and whether it stands. */
  const standsAs = (r) => live().some((l) => !l.asleep && l.rules.some((x) => ['do', 'act', 'obj', 'who', 'at', 'when', 'that'].every((k) =>
    same(x[k] ?? null, r[k] ?? null)) && x.amt?.n === r.amt?.n && x.amt?.unit === r.amt?.unit));
  /** What the petitioner says. Some lines speak of a law, or of the speaker, and are only true while that is so. */
  /**
   * The ready-made way out: a law that pays people, and last week took so much that the chest cannot stand another such week or two. None
   * of a week's own tickets ends it, and whoever came to learn the game may not think of ending a law they did not write.
   */
  function leaking() {
    if (week < 2) return []; const last = { d: [town.day - 7, town.day - 1], why: 'payment', sum: [-1e9, 0] }, sums = new Map();
    for (const e of log.list('TREASURY', last)) if (e.law) sums.set(e.law, (sums.get(e.law) ?? 0) - e.sum);
    const [id, sum] = [...sums].filter(([k]) => live().some((l) => l.id === k && !l.asleep)).sort((a, b) => b[1] - a[1] ||
      (a[0] < b[0] ? -1 : 1))[0] ?? [];
    // whoever owes cannot get back above nothing in a week on the rates alone, so then the way out brings some money as well
    const owes = short && now.purse < 0 && !live().some((l) => l.rules.some((r) => r.do === 'tax' && r.act === 'live')),
      dues = owes ? ['tax live amt=2c/week exp=1'] : [], also = owes ? ' Everybody pays two shillings, once.' : '';
    // and there is a second: a law that has been mended may cost little from now on, and deserve to stand
    const alone = owes ? [{ text: also.trim(), short: dues, signer: CAST.WILF }] : [];
    if (!id || sum < 200 || sum < now.purse * 0.7) return alone;
    const l = live().find((x) => x.id === id), [r] = l.rules, thing = l.rules.length === 1 && r.do === 'bounty' && OBJ[[].concat(r.obj)[0]];
    const said = String(l.typed ?? '').replace(/[.!\s]+$/, ''), named = said && said.length <= 44 ? `Strike out “${said}”.` : null;
    return [{ text: (thing ? `Stop paying for ${thing.many}.` : named ?? 'Strike out the law that empties the chest.') + also,
      short: [`repeal id=${id}`, ...dues],
      signer: CAST.DORCAS, law: id }, ...alone];
  }
  /** The better laws found for last week's stops. A law that empties the chest is not mended by better words that go on paying. */
  const affordable = () => { const law = leaking()[0]?.law, stops = results.at(-1)?.stops ?? [];
    return [...mended.values()].flat().filter((m) => !law || stops.find((s) => s.id === m.stop)?.law !== law); };
  /** Everything that may be pinned to the desk this week, the likeliest first. */
  const ready = (p) => { const own = p.tickets.concat(p.spare), out = leaking(); 
    return [...out, ...own.filter((t) => t.text !== out[0]?.text)]; };
  const lineOf = (p, who) => p.lines?.find((x) => (x.when ? x.when(town,
    who) : fromShort(x.law).every((r) => live().some((l) => !l.asleep &&
    l.rules.some((y) => y.do === r.do && y.act === r.act && same(y.obj, r.obj))))))?.line ?? p.line;
  function inherit() {
    const { typed, short } = inheritedFor(code), rules = fromShort(short), t = translateAll(rules, { id: 'L0', facts: factsOf(town) });
    if (!t.laws.length) throw new Error(`The inherited law does not run: ${typed}`);
    const l = record('L0', 0, { typed, via: 'inherited' }, rules, factsOf(town)); book.push(l);
      lawRecord(l, 'start', { do: kinds(l), newText: typed }); enact([]);
  }
  function monday() {
    if (over) throw new Error('monday: the term is over'); if (!week) throw new Error('monday: the prologue has not run');
    settle(); const { p, who } = desk, isChange = (s) => /^(repeal|suspend|amend|exempt) /.test(s), ctx = { book: live(), problem: p.id,
      week };
    // A ticket the book has no use for any more, or that cannot run yet, is left out.
    const tickets = [], partly = []; for (const t of ready(p)) { if (tickets.length === 3) break;
      const rules = t.short.filter((s) => !isChange(s)).flatMap(fromShort), changes = t.short.filter(isChange).map(changeFromShort);
      // nor is one offered that says what the book says already
      if (rules.length && !changes.length && rules.every(standsAs)) continue;
      const r = clerk.fromRules(rules, changes, t.text, 'ticket', ctx);
      // nor one that promises to end a law there is not
      if (r.sheet && (r.sheet.changes?.length ?? 0) < changes.length) continue;
      // and one that would lose a clause stands back for one that says all it says
      if (r.sheet) (r.left.length ? partly : tickets).push({ text: t.text, sheet: r.sheet, left: r.left, signer: t.signer }); }
    tickets.push(...partly.slice(0, 3 - tickets.length));
    return { week, of, late: late(), problem: { id: p.id, title: p.title, petitioner: who, line: desk.line, spot: p.spot, tickets,
      isNew: true },
      counters: structuredClone(now), book: book.map(clean), mend: affordable(), facts: factsOf(town) };
  }

  // ---- the week ----------------------------------------------------------------------------------------------------------------------
  const counters = (days) => ({ purse: town.treasury, bread: breadDays(town), trust: town.trust(), causes: causesOf(log, days, book) });
  const starving = () => town.weeks.at(-1).starving >= Math.ceil(town.n / 10);
  /** How it ends this Sunday, or null. The engine has an opinion of its own (town.over), and is not asked. */
  function judge({ purse, bread, trust }) {
    sundays.push({ purse, trust }); const last = sundays.slice(-2), twice = (f) => last.length === 2 && last.every(f);
    if (twice((x) => x.purse < 0)) return 'bankrupt'; if (starving() && (famines++ > 0 || week === of)) return 'famine';
    if (twice((x) => x.trust < RUNOUT)) return 'runout'; if (week < of) return null; if (purse < WIN.purse || bread < WIN.bread ||
      trust < WIN.trust) return 'below';
    return trust >= MISSED ? 'missed' : trust >= TOLERATED ? 'tolerated' : 'survived';
  }
  /**
   * Sunday evening, when the term goes on. In five weeks Dorcas Tull lends once, when the chest is first found empty, and a ship comes
   * once, when a tenth of the town is hungry. Then the letters, for as long as something can still be done about it. stood: the book of
   * the week. Returns the week's log again if anything was added to it.
   */
  function sunday(days, was, stood, sheeted, asker) {
    const at = { d: days[1], s: 11 }, hungry = starving(); mail = []; let slice = null;
    if (short && !loan && now.purse < 0) {
      const l = resented(days); loan = { law: l?.id ?? null, week }; rec.when('dusk'); town.chest(LOAN, 'loan', null, CAST.DORCAS);
        rec.when();
      sundays.at(-1).purse = town.treasury;           // a debt that was paid is no longer one of the two that end a term
     
      const id = rec.loan({ lender: CAST.DORCAS, sum: LOAN, law: loan.law, ...at }); if (l) excuse(l, at); mail.push({ kind: 'loan',
        id }); }
    if (short && !ship && hungry) {
      ship = true; town.store[town.names.indexOf('bread')] += RELIEF; rec.larder({ food: 'bread', landed: RELIEF, ...at });
      mail.push({ kind: 'ship', id: rec.ship({ cargo: { bread: RELIEF }, price: 0, sold: 0, buyers: [], soldOutSlot: -1, ...at }) }); }
    if (mail.length) { slice = rec.week(week); log.add(slice); }
    const late = { ...now }; now = counters(days); mail = mail.map((x) => gift(log, days, x)).filter(Boolean);
    const warned = warningsOf({ log, days, book, now: late, was, left: of - week, famine: hungry && !mail.some((l) => l.kind === 'ship'),
      lent: mail.some((l) => l.kind === 'loan'),
      asker: sheeted ? null : asker });
    mail.push(...warned);
    const deal = deals.at(-1), hers = deal?.week === week && herLetter(deal, log, stood, days); if (hers) mail.push(hers);
    return slice;
  }
  /** The law that has cost the landlords most in taxes and fines, by the accounts, and that can be written so as to leave them out. */
  function resented(days) {
    const cost = new Map(), lords = town.R.filter((r) => r.trade === 'landlord').map((r) => r.id);
    for (const e of log.list('LEDGER', { d: days, who: lords })) if (e.total < 0) cost.set(e.law, (cost.get(e.law) ?? 0) - e.total);
    for (const [id] of [...cost].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
      const l = live().find((x) => x.id === id && !x.asleep); if (l && spared(l)) return l; }
    return null;
  }
  const spared = (l) => { const a = applyChange(changeFromShort(`exempt id=${l.id} scope.who=landlord`), [{ id: l.id, rules: l.rules }]);
    return a.ok && a.book[0].rules.every((r) => runs(r).ok) ? a.book[0].rules : null; };
  function excuse(l, at) {
    const old = { ...l }; pending.push(undone(l, 'amend')); put(l, spared(l), l.facts, l.untils);
    l.history = [...l.history, { week, op: 'exempt', oldText: wordsOf(old), newText: wordsOf(l), oldRules: old.rules, newRules: l.rules,
      text: '' }];
    lawRecord(l, 'exempt', { do: kinds(l), oldText: wordsOf(old), newText: wordsOf(l), ...at });
  }
  /** sheet: { typed, toWit, rules, changes, via, keepBoth }, as the clerk gives it. Throws before anything is changed. */
  function check(sheet) {
    if (sheet === null) return; const bad = (why) => { throw new Error(`seal: ${why}`); };
    if (typeof sheet !== 'object' || typeof sheet.typed !== 'string' || !sheet.typed.trim()) bad('a sheet needs words');
    const { rules = [], changes = [] } = sheet; if (!Array.isArray(rules) || !Array.isArray(changes) || rules.length > 4 ||
      changes.length > 2) bad('too much on one sheet');
    if (!rules.length && !changes.length) bad('nothing on the sheet');
    for (const r of rules) { const E = validateRule(r); if (E.length) bad(E[0]);
      if (!runs(r).ok) bad(`cannot run yet: ${runs(r).missing.join(' ')}`); }
    for (const c of changes) { const E = validateChange(c); if (E.length) bad(E[0]); }
  }
  /** saved: this week as history() gave it, when a save is replayed. What Ottilie did is then done again, not thought of again. */
  function* sealing(sheet, saved = null) {
    if (over) throw new Error('seal: the term is over'); if (!week) throw new Error('seal: the prologue has not run');
      if (busy) throw new Error('seal: a week is running');
    check(sheet); const p = sheet && plan(sheet), day = town.day, days = [day, day + 6], start = now; settle(); busy = true;
    before = forkTown(town); mended.clear();
    if (p) { book = p.list; if (sheet.rules?.length) next++; for (const w of p.write) w();
      // a ready-made law was written for whoever stood at the desk, so it is an answer to them
      if (sheet.via === 'ticket') rec.set(desk.petition, { answeredBy: sheet.rules?.length ? `L${next - 1}` : p.changed[0].law }); }
    const changed = [...pending.splice(0), ...(p ? p.changed : [])], stood = told(book, changed); enact(changed); lived = standing();
    // whoever mends a law that stopped somebody last week was listening too, only to somebody else
    const carded = p?.changed.some((c) => results.at(-1)?.stops?.some((s) => s.law === c.law)), heard = !p ? null : answers(desk.p.id, `${sheet.typed} ${sheet.toWit ?? ''}`, [...(sheet.rules ?? []),
      ...p.changed.flatMap((c) => p.list.find((l) => l.id === c.law)?.history.at(-1)?.oldRules ?? [])]) || (carded && 'mended');
    if (p) heed(town, heard); else unheard(town, week);
    const tape = createPlayback(town), daily = { purse: new Float32Array(7), bread: new Float32Array(7), trust: new Float32Array(7) };
    for (let s = 1; s <= SLOTS; s++) { tape.step();
      if (s % 12 === 0) { const i = s / 12 - 1; daily.purse[i] = town.treasury; daily.bread[i] = breadDays(town);
        daily.trust[i] = town.trust(); }
      if (s === 12 * TUESDAY) {
        const known = saved?.heard || saved?.schemes?.length, all = known ? saved.schemes
          : [(yield* study(town, { week, sold: deals, proposals: ideas })).deal];
        for (const d of all) if (d && sell(town, d)) deals.push({ ...d, week }); }
      yield s % 12 === 0; }
    const play = tape.finish(), hash = town.hash(), how = judge({ purse: town.treasury, bread: daily.bread[6], trust: daily.trust[6] });
    if (how) rec.end({ how, week, breadDays: daily.bread[6], trust: town.trust(), purse: town.treasury });
    let slice = rec.week(week); log.add(slice); now = counters(days); const after = structuredClone(now); mail = [];
    if (how) over = { how, week, counters: after };
    const cards = tell({ log, week, book, play, guilt: guilty, seen: results.flatMap((r) => r.stops) });
    for (const s of cards) if (s.guilt) book.find((l) => l.id === s.law).guilty.push({ stop: s.id, ...s.guilt, text: sheet?.typed ?? '',
      week });
    const were = book.map(clean); if (!over) slice = sunday(days, start, were, !!p, desk.who) ?? slice;
    const result = { week, days, hash, play, log: slice, book: were, stops: cards, before: start, after, daily, over, ms: 0 };
    again = { week, days, slice, changed: stood, laws: lived,
      then: { rec, R: town.R.map(({ id, money }) => ({ id, money })) },              // purses on Sunday, before Monday touches one
      due: trials ? aside(cards, were) : [], events: [] };
    results.push({ ...result, play: null, log: null, sheet, heard, reruns: again.events, excused: loan?.week === week ? loan.law : null });
      busy = false; if (!over) openWeek();
    return result;
  }

  // ---- the week without the law --------------------------------------------------------------------------------------------------
  /** The laws whose cards want an UP and a PAID FOR BY: three at most, each with whoever is first on a card because of it. */
  const aside = (cards, stood) => [...new Set(cards.filter((s) => s.law && !s.change).map((s) => s.law))].filter((id) => stood.some((l) =>
    l.id === id && l.laws.length && l.via !== 'crown')).slice(0, 3).map((law) => ({ law, who: cards.find((s) => s.law === law).who }));
  function unheard(t, w) {
    let n = 0; while (results.some((r) => r.week === w - 1 - n && !r.sheet)) n++;
    for (const r of t.R) t.feel(r, -UNHEARD[first ? 0 : 1] - n, 'unheard');
  }
  function heed(t, heard) { if (!short || heard === 'mended') return; const { yes, no } = HEED[first ? 0 : 1];
    for (const r of t.R) t.feel(r, heard ? yes : no, heard ? 'heard' : 'passed over'); }
  /** What was done to the town from outside in that week, for a copy that is to live it: Ottilie's calls, and a Monday without a word. */
  const visits = (w) => { const all = deals.filter((d) => d.week === w), was = results.find((r) => r.week === w);
    return (copy, day) => { if (day === 1) { if (was?.sheet) heed(copy, was.heard); else unheard(copy, w); } if (day === TUESDAY + 1) for (const d of all) sell(copy, d); }; };
  /** Lives last week once more without the next law on the list, writes what differed, and returns the cards that can now say more. */
  function* trying() {
    const x = again, job = x?.due[0]; if (!job) return [];
    const it = rerun({ town: x.then, copy: forkTown(before), slice: x.slice, law: job.law, who: job.who, onDay: visits(x.week),
      laws: x.laws.filter((l) => l.statute !== job.law), changed: x.changed.map((c) => ({ ...c,
        laws: c.laws.filter((l) => l.statute !== job.law) })) });
    for (;;) { const step = it.next(); if (again !== x) return []; if (!step.done) { yield step.value; continue; } x.due.shift();
      return written(step.value); }
  }
  /** New RERUN records are part of the log from here on. */
  function written(refs) {
    log.add(rec.week(again.week)); again.events.push(...refs.map((r) => log.get(r)));
    // what a law cost a street is said once: under every card of the week it reads like a stamp
    const r = results.at(-1), better = [], said = new Set(r.stops.map((s) => s.card.paidBy?.text).filter(Boolean));
    r.stops = r.stops.map((s) => { const card = s.change ? null : balance(s, r); if (!card) return s;
      if (card.paidBy !== s.card.paidBy) { if (said.has(card.paidBy.text)) card.paidBy = s.card.paidBy; else said.add(card.paidBy.text); }
      if (card.up === s.card.up && card.paidBy === s.card.paidBy) return s;
      const n = { ...s, card }; better.push(n); return n; });
    return better;
  }
  /** UP and PAID FOR BY from the two weeks, or null if they say nothing worth a line. */
  function balance(stop, r) {
    const at = { law: stop.law, d: r.days[1] }, c = binder(log, { law: r.book.find((l) => l.id === stop.law), days: r.days });
    const its = (where, of) => ({ k: 'RERUN', where: { ...at, ...where }, get: 'first', of }), rows = log.list('RERUN', at);
      if (!rows.length) return null;
    const gain = minus(its({ who: stop.who }, 'with'), its({ who: stop.who }, 'without')), mine = rows.filter((e) => e.who === stop.who);
    const up = mine.length && !stop.card.up ? c.make('card.up', { fills: { sum: c.money(gain) }, when: [c.is(gain, '>=', CHANCE.purse)],
      refs: mine },
      '{sum} more than in the same week without it') : null;
    const worst = rows.filter((e) => e.street).map((e) => ({ e, lost: (e.without - e.with) / CHANCE[e.measure] })).sort((a,
      b) => b.lost - a.lost || a.e.id - b.e.id)[0];
    let paid = null; if (worst?.lost >= 1) { const { e } = worst, one = { street: e.street, measure: e.measure }, less = minus(its(one,
      'without'), its(one, 'with'));
      paid = c.make('card.paid', { fills: { street: c.street(e, 'street'), n: e.measure === 'sleep' ? c.count(less,
        { unit: 'hour' }) : c.money(less) },
        when: [c.is(less, '>', 0)], refs: [e] }, e.measure === 'sleep' ? '{street}, {n} of sleep' : '{street}, {n}'); }
    return up || paid ? { ...stop.card, up: up ?? stop.card.up, paidBy: paid ?? stop.card.paidBy } : null;
  }
  /** Whoever asks for Monday, for the end or for the next seal gets a log that holds every record it will ever hold. */
  function settle() { while (again?.due.length) drain(trying()); }
  /** The records written after the week went out, for the page's own log. */
  const late = () => (again?.events.length ? { week: again.week, events: structuredClone(again.events),
    stops: structuredClone(results.at(-1).stops) } : null);

  // ---- before the player came ------------------------------------------------------------------------------------------------
  function* starting() {
    if (started) throw new Error('start: once only'); started = true;
    function* days(n) { for (let s = 1; s <= n * 12; s++) { town.stepSlot(); yield s % 12 === 0; } }
    if (first) {                                      // the same two bad weeks as in the opening film: tools/bake-prologue.mjs
      const { chest, credit, loose, room, bounty } = PROLOGUE; week = -2; town.treasury = chest; town.credit = credit; yield* days(7);
      week = -1; town.startCrisis({ id: 'rats', weeks: problemOf('rats').weeks, loose, dials: { room } }); inherit();
      if (book[0].laws[0].amount !== bounty) throw new Error('PROLOGUE.bounty and the inherited law differ'); yield* days(14);
      Object.assign(town, { treasury: PEN.chest, credit: TOWN.credit, over: null, lastRevolt: false }); town.book.broke = false;
    } else yield* days(7);
    const short = PEN.bread - breadDays(town);
      if (short > 0) town.store[town.names.indexOf('grain')] += Math.ceil(short * town.n / GOODS.grain.food);
    if (first) town.reseed(code);
    for (let w = first ? -2 : 0; w <= 0; w++) { const slice = rec.week(w); log.add(slice); prologue.push(slice); }
    week = 0; now = counters([town.day - 7, town.day - 1]); openWeek();
  }
  /** All of it, and then the weeks of a save, one after the other. */
  function* booting() {
    yield* starting(); const weeks = [];
    for (const h of history) { if (over) break; let sheet = h.sheet ?? null; try { check(sheet); if (sheet) plan(sheet);
      } catch { sheet = null; }
      const r = yield* sealing(sheet, h); weeks.push(r);
      // Only the last week is still tried without its laws, and only if the save does not say how that went.
      if (h.reruns || weeks.length < history.length) again.due = []; if (h.reruns?.length) r.log = saidAgain(h.reruns); }
    return { simVersion: SIM_VERSION, have: [...HAVE], prologue, weeks };
  }
  /** RERUN records out of a save. Anything may be in there, so only their own fields are taken. */
  function saidAgain(events) {
    const refs = events.slice(0, 48).filter((e) => e && typeof e === 'object' && /^L\d+$/.test(e.law) && Number.isFinite(e.with) &&
      Number.isFinite(e.without))
      .map(({ law, who = null, street = null, measure, with: a,
        without }) => `E${rec.rerun({ law, who, street, measure, with: a, without, d: again.days[1], s: 11 })}`);
    written(refs); return rec.week(again.week);
  }
  const drain = (g, onDay) => { let n = 0; for (;;) { const x = g.next(); if (x.done) return x.value; if (x.value) onDay?.(++n); } };

  /** Forbidding everybody to sell bread does stop bakers from calling cake bread. It also left the town with a day of food. */
  const starves = (r) => r.do === 'ban' && r.act === 'sell' && !r.who && !r.at && !r.when && !r.if?.length && [].concat(r.obj ?? []).some((o) =>
    ['bread', 'food'].includes(o));
  /** Two better laws for a stop whose clause had a hole, each tried for a week on a copy of last Monday's town. Only once each. */
  function* mending(stopId) {
    if (mended.has(stopId)) return mended.get(stopId);
    const last = results.at(-1), stop = last?.stops.find((x) => x.id === stopId); if (!stop) throw new Error('patches: no such stop');
    const event = stop.card.did.refs.map((r) => log.get(r)).find((e) => e?.k === 'WHY'), l = last.book.find((x) => x.id === stop.law);
    const out = !stop.guilt || !event || !l || over ? [] : (yield* patching(before, event, l, { book: lived,
      onDay: visits(last.week) })).filter((m) => !m.sheet.rules.some(starves)).map((m) => ({ ...m, stop: stopId }));
    mended.set(stopId, out); return out;
  }
  const patches = (stopId) => drain(mending(stopId));
  const ending = () => { if (!over) throw new Error('ending: the term is not over'); settle(); return { ...structuredClone(over),
    late: late() }; };
  /** Would Ottilie take up these pairs of Claude's under this sheet? If so she tries them first on Tuesday. */
  function* scheme({ pairs, sheet = null }) {
    check(sheet); const p = sheet && plan(sheet), list = p ? p.list : book, w = week;
    const x = yield* hear(town, { week, sold: deals, pairs, laws: standing(list), changed: told(list, [...pending, ...(p ?
      p.changed : [])]) });
    if (x.adopted && w === week && ideas.length < 2) ideas.push(structuredClone(pairs)); return x;
  }
  return {
    start: (onDay) => drain(booting(), onDay), monday, seal: (sheet = null) => drain(sealing(sheet)), patches, mending, ending,
    resign() { if (over) return ending(); if (!week || busy) throw new Error('resign: not in the middle of a week');
      settle(); rec.end({ how: 'resigned', week, breadDays: now.bread, trust: now.trust, purse: now.purse, d: town.day, s: 3 });
      // that Monday never becomes a week, so the page gets its few records with the ending
      const slice = rec.week(week); log.add(slice); over = { how: 'resigned', week, counters: structuredClone(now), log: slice };
        return ending(); },
    /** Sunday's post, in the order it should be read. */
    letters: () => structuredClone(mail),
    // for the worker, which wants to breathe between two days
    // outside(week): what came to the town that week from outside its own rules, as onDay(copy, day), for a copy that is to live it again
    outside: visits, booting, sealing, trying, scheme, get due() { return again?.due.length ?? 0; }, get late() { return late(); },
    days: (first ? 21 : 7) + 7 * history.length,
    history: () => results.map((r) => ({ sheet: r.sheet, schemes: deals.filter((d) => d.week === r.week), heard: true,
      excused: r.excused, reruns: structuredClone(r.reruns) })),
    /** The book as the clerk reads it, without what the player may not touch. */
    // with the week's own tickets, for whoever types what nobody can read
    ctx: () => ({ book: live(), problem: desk ? { id: desk.p.id, tickets: ready(desk.p) } : first ? 'rats' : null,
      week: Math.max(1, week) }),
    get town() { return town; }, get before() { return before; }, get log() { return log; }, get book() { return book;
      }, 
    get week() { return week; }, get over() { return over; }, code, base, of };
}
