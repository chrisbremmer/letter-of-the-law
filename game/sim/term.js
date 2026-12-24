// A whole term of office: the prologue, the weeks, the statute book, and how it ends (CONTRACTS 6.4). It runs in the worker.
// Called by sim/worker.js, tools/bake-prologue.mjs, tests/gates and the headless players. Long work is written as generators, which
// yield true at the end of each day and false after every other two hours, so that the worker can let a typed law in between.
// Every law of the player is written to the log here, and only here are weeks counted: the engine is told what stands today, no more.
import { makeTown, forkTown } from './engine.js';
import { createRecords, createLog } from './records.js';
import { translate, translateAll, factsOf, keepFacts } from './translate.js';
import { runs, HAVE } from './features.js';
import { createPlayback, breadDays } from './playback.js';
import { guilty, patches as mending } from './guilt.js';
import { PROLOGUE, problemOf, orderFor, inheritedFor, crisisOf, isFirstTerm } from './problems.js';
import { GOODS, TOWN } from './data.js';
import { fromShort, changeFromShort, applyChange, validateRule, validateChange } from '../clerk/rules.js';
import { createClerk, overlaps } from '../clerk/clerk.js';
import { binder } from '../story/claims.js';
import { stops as tell } from '../story/stops.js';

/** Changes whenever the same laws could give another town. tests/term/version.mjs says if it is out of date, and writes it. */
export const SIM_VERSION = '2e8d6686';
const SLOTS = 84, PEN = { chest: 1600, bread: 5 }, WIN = { purse: 0, bread: 2, trust: 40 }, TOLERATED = 46, MISSED = 52, RUNOUT = 25;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clean = (l) => { const { untils, asLongAs, ...r } = l; return structuredClone(r); };

// ---- what moved a counter ------------------------------------------------------------------------------------------------
// The words for each reason in the log. {law} is the player's own words; the second line is for a law too long to quote.
const PURSE = {
  payment: ['Paid out under “{law}”', 'Paid out under a law'], tax: ['Collected under “{law}”', 'Collected under a law'],
  fine: ['Fines under “{law}”', 'Fines'], licence: ['Licences under “{law}”', 'Licences'], upkeep: ['Wages at the courthouse'],
  laws: ['Watching the laws'], bill: ['The Crown’s bill'], gaol: ['Gruel in the cells'], 'handed in': ['Goods handed in, and sold'],
  loan: ['A loan'], 'tax poll': ['The rates, which everybody pays'], 'payment relief': ['Relief for the poor'],
    'fine theft': ['Fines for theft'] };
const FEELING = {
  vermin: ['Rats and other vermin'], hunger: ['Missed suppers'], 'no work': ['No work'], 'lost work': ['Lost jobs'],
    ruin: ['Shops that failed'],
  eviction: ['Evictions'], 'no roof': ['Nights without a roof'], brawls: ['Brawls'], fire: ['Fires'], rent: ['Rents'],
  'sleepless nights': ['Sleepless nights'], 'short pay': ['Short pay'], 'false reports': ['False reports'],
  'fear of empty shelves': ['Fear of empty shelves'], 'empty treasury': ['An empty chest'],
    'a rich town hall': ['A full chest, and nothing done with it'],
  taxed: ['Paying under “{law}”', 'Taxes'], fined: ['Fines under “{law}”', 'Fines'],
  'fined friends': ['Friends fined under “{law}”',
    'Friends who were fined'],
  'paid by the town': ['Money from “{law}”', 'Money from the town'], 'fed by the town': ['Meals from the town'],
  'cleverer neighbours': ['Neighbours who got round “{law}”', 'Neighbours who got round a law'], time: ['Time, which passes'] };
const MADE = { bread: 'Bread baked', cake: 'Cakes baked', fish: 'Fish landed', grain: 'Grain brought in' };
const WASTE = { vermin: 'Eaten by rats', spoiled: 'Gone bad', fire: 'Lost to fire' };

/** The three things that moved Purse, Bread and Trust most in a week, each a checked claim. Bread is counted in loaves. */
export function causesOf(log, days, book) {
  const cause = (law, lines, sum, refs, { who = -1, by = 1 } = {}) => {
    const c = binder(log, { law, days }), n = log.ask(sum); if (!n || !refs.length) return null;
    for (const line of lines) {
      const claim = c.make('cause', { fills: line.includes('{law}') ? { law: law ? c.typed(law.id) : null } : {},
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

// ---- the term ------------------------------------------------------------------------------------------------------------------
export function createTerm({ code, history = [], without = [] }) {
  if (!Number.isInteger(code) || code < 1000 ||
    code > 9999) throw new Error('createTerm: a town code has four digits, and starts with 1 to 9');
  const first = isFirstTerm(code), of = first ? 5 : 10, base = first ? 21 : 7, order = orderFor(code);
  const town = makeTown({ seed: first ? PROLOGUE.seed : code, without }), rec = town.rec = createRecords(town, { base });
  const log = createLog(), prologue = [], results = [], sundays = [], pending = [], mended = new Map();
  let book = [], week = 0, now = null, before = null, lived = [], over = null, next = 1, started = false, busy = false;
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
  function enact(changed) {
    const at = (c) => book.flatMap((l) => (l.id === c.law ? c.laws : standing([l])));
    // a law first set down today has never been obeyed, so its ending explains nothing, and nor does that of a law that was asleep
    town.enact(standing(), changed.filter((c) => !c.today && !c.asleep).map((c) => ({ law: c.law, change: c.change, laws: at(c) })));
    for (const l of book) if (!l.end) l.bit = town.book.statute(l.id)?.bit ?? l.bit;
  }

  // ---- Mondays --------------------------------------------------------------------------------------------------------------------
  /** Everything that happens before anybody writes: laws run out or come back, and this week's trouble begins. */
  function openWeek() {
    week++; const day = town.day, p = problemOf(order[week - 1]);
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
    desk = { p, who, petition: rec.petition({ who, problem: p.id, asks: p.line, good: null, answeredBy: null }) };
  }
  let desk = null;
  function inherit() {
    const { typed, short } = inheritedFor(code), rules = fromShort(short), t = translateAll(rules, { id: 'L0', facts: factsOf(town) });
    if (!t.laws.length) throw new Error(`The inherited law does not run: ${typed}`);
    const l = record('L0', 0, { typed, via: 'inherited' }, rules, factsOf(town)); book.push(l);
      lawRecord(l, 'start', { do: kinds(l), newText: typed }); enact([]);
  }
  function monday() {
    if (over) throw new Error('monday: the term is over'); if (!week) throw new Error('monday: the prologue has not run');
    const { p, who } = desk, isChange = (s) => /^(repeal|suspend|amend|exempt) /.test(s), ctx = { book: live(), problem: p.id, week };
    // A ticket the book has no use for any more, or that cannot run yet, is left out.
    const tickets = p.tickets.flatMap((t) => {
      const r = clerk.fromRules(t.short.filter((s) => !isChange(s)).flatMap(fromShort), t.short.filter(isChange).map(changeFromShort),
        t.text, 'ticket', ctx);
      return r.sheet ? [{ text: t.text, sheet: r.sheet, left: r.left, signer: t.signer }] : []; });
    return { week, of, problem: { id: p.id, title: p.title, petitioner: who, line: p.line, spot: p.spot, tickets, isNew: true },
      counters: structuredClone(now), book: book.map(clean), mend: [...mended.values()].flat(), facts: factsOf(town) };
  }

  // ---- the week ----------------------------------------------------------------------------------------------------------------------
  const counters = (days) => ({ purse: town.treasury, bread: breadDays(town), trust: town.trust(), causes: causesOf(log, days, book) });
  const starving = () => town.weeks.at(-1).starving >= Math.ceil(town.n / 10);
  /** How it ends this Sunday, or null. The engine has an opinion of its own (town.over), and is not asked. */
  function judge({ purse, bread, trust }) {
    sundays.push({ purse, trust }); const last = sundays.slice(-2), twice = (f) => last.length === 2 && last.every(f);
    if (twice((x) => x.purse < 0)) return 'bankrupt'; if (starving()) return 'famine'; if (twice((x) => x.trust < RUNOUT)) return 'runout';
    if (week < of) return null; if (purse < WIN.purse || bread < WIN.bread || trust < WIN.trust) return 'below';
    return trust >= MISSED ? 'missed' : trust >= TOLERATED ? 'tolerated' : 'survived';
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
  function* sealing(sheet) {
    if (over) throw new Error('seal: the term is over'); if (!week) throw new Error('seal: the prologue has not run');
      if (busy) throw new Error('seal: a week is running');
    check(sheet); const p = sheet && plan(sheet), day = town.day, days = [day, day + 6], start = now; busy = true;
    before = forkTown(town); mended.clear();
    if (p) { book = p.list; if (sheet.rules?.length) next++; for (const w of p.write) w();
      // a ready-made law was written for whoever stood at the desk, so it is an answer to them
      if (sheet.via === 'ticket') rec.set(desk.petition, { answeredBy: sheet.rules?.length ? `L${next - 1}` : p.changed[0].law }); }
    enact([...pending.splice(0), ...(p ? p.changed : [])]); lived = standing();
    const tape = createPlayback(town), daily = { purse: new Float32Array(7), bread: new Float32Array(7), trust: new Float32Array(7) };
    for (let s = 1; s <= SLOTS; s++) { tape.step();
      if (s % 12 === 0) { const i = s / 12 - 1; daily.purse[i] = town.treasury; daily.bread[i] = breadDays(town);
        daily.trust[i] = town.trust(); }
      yield s % 12 === 0; }
    const play = tape.finish(), hash = town.hash(), how = judge({ purse: town.treasury, bread: daily.bread[6], trust: daily.trust[6] });
    if (how) rec.end({ how, week, breadDays: daily.bread[6], trust: town.trust(), purse: town.treasury });
    const slice = rec.week(week); log.add(slice); now = counters(days); if (how) over = { how, week, counters: structuredClone(now) };
    const cards = tell({ log, week, book, play, guilt: guilty, seen: results.flatMap((r) => r.stops.map((s) => s.dodge)) });
    for (const s of cards) if (s.guilt) book.find((l) => l.id === s.law).guilty.push({ stop: s.id, ...s.guilt, text: sheet?.typed ?? '',
      week });
    const result = { week, days, hash, play, log: slice, book: book.map(clean), stops: cards, before: start, after: structuredClone(now),
      daily, over, ms: 0 };
    results.push({ ...result, play: null, sheet }); busy = false; if (!over) openWeek();
    return result;
  }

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
      } catch { sheet = null; } weeks.push(yield* sealing(sheet)); }
    return { simVersion: SIM_VERSION, have: [...HAVE], prologue, weeks };
  }
  const drain = (g, onDay) => { let n = 0; for (;;) { const x = g.next(); if (x.done) return x.value; if (x.value) onDay?.(++n); } };

  /** Two better laws for a stop whose clause had a hole, each tried for a week on a copy of last Monday's town. Only once each. */
  function patches(stopId) {
    if (mended.has(stopId)) return mended.get(stopId);
    const last = results.at(-1), stop = last?.stops.find((x) => x.id === stopId); if (!stop) throw new Error('patches: no such stop');
    const event = stop.card.did.refs.map((r) => log.get(r)).find((e) => e?.k === 'WHY'), l = last.book.find((x) => x.id === stop.law);
    const out = !stop.guilt || !event || !l || over ? [] : mending(before, event, l, { book: lived }).map((m) => ({ ...m, stop: stopId }));
    mended.set(stopId, out); return out;
  }
  const ending = () => { if (!over) throw new Error('ending: the term is not over'); return structuredClone(over); };
  return {
    start: (onDay) => drain(booting(), onDay), monday, seal: (sheet = null) => drain(sealing(sheet)), patches, ending,
    resign() { if (over) return ending(); if (!week || busy) throw new Error('resign: not in the middle of a week');
      over = { how: 'resigned', week, counters: structuredClone(now) }; return ending(); },
    /** The bank, the ship and the warnings before a loss are wave 2. Until then nobody writes. */
    letters: () => [],
    // for the worker, which wants to breathe between two days
    booting, sealing, days: (first ? 21 : 7) + 7 * history.length,
    history: () => results.map((r) => ({ sheet: r.sheet, schemes: [], excused: null })),
    /** The book as the clerk reads it, without what the player may not touch. */
    ctx: () => ({ book: live(), problem: desk?.p.id ?? (first ? 'rats' : null), week: Math.max(1, week) }),
    get town() { return town; }, get before() { return before; }, get log() { return log; }, get book() { return book;
      }, 
    get week() { return week; }, get over() { return over; }, code, base, of };
}
