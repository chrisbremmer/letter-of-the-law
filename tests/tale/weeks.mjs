// Real weeks for the tale's tests, before term.js exists: the prologue, then one typed law a week, with the real clerk, engine and recorder.
// weeks({ seed, laws }) -> { log, results: [{ week, days, log, book, play, before, after }] }. A law that is null leaves the book alone.
import { makeTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';
import { translateAll, factsOf } from '../../game/sim/translate.js';
import { runs } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';
import { ACTIONS } from '../../game/sim/data.js';
import { fromShort, changeFromShort, applyChange } from '../../game/clerk/rules.js';
import { createClerk, overlaps } from '../../game/clerk/clerk.js';

const P = 263, BASE = 21;
export const CRISES = {
  rats: { id: 'rats', weeks: 9, loose: { rat: 200 }, dials: { room: { rat: 2 } } },
  noise: { id: 'noise', weeks: 3, dials: { din: 0.6, revel: 0.5 } }, sailors: { id: 'sailors', weeks: 3, dials: { crowd: 40, purse: 40, revel: 0.6 } },
  bread: { id: 'bread', weeks: 2, dials: { luck: { field: 0.5 }, world: { grain: 1.8 } } }, blaze: { id: 'blaze', weeks: 3, dials: { dry: 1 } } };

/** Where everybody is and what they do in each slot: as much of a PlayRecord as the tale reads. */
function playOf(town, firstDay) {
  const p = { P, slots: 84, firstDay, act: new Uint8Array(84 * P), spot: new Uint8Array(84 * P), cues: [] };
  for (let s = 0; s < 84; s++) { town.stepSlot();
    for (const r of town.R) { p.act[s * P + r.id] = Math.max(0, ACTIONS.indexOf(r.doing ?? '')); p.spot[s * P + r.id] = r.jail > 0 ? 19 : r.street; } }
  return p;
}
export function weeks({ seed = 53, code = 1234, laws, chest = 3400, problems = [], prologue = true }) {
  const town = makeTown({ seed }), rec = town.rec = createRecords(town, { base: BASE, strict: true });
  const L0 = { id: 'L0', n: 0, typed: 'Two shillings for every rat.', toWit: null, via: 'inherited', rules: fromShort('bounty surrender rat amt=2c'), facts: {}, week: -1,
    start: { day: 7 }, end: null, asleep: null, laws: [], engine: [], history: [], guilty: [] };
  let book = [];
  const engine = (l) => translateAll(l.rules, { id: l.id, facts: l.facts });
  const start = (l) => { const t = engine(l); l.laws = t.laws; l.rules = t.rules; l.facts = t.used;
    rec.law({ law: l.id, op: 'start', do: l.rules.map((r) => r.do), typed: l.typed, toWit: l.toWit, oldText: '', newText: l.toWit ?? l.typed, fine: null, amounts: [], endDay: null }); };
  if (prologue) { town.run(1); town.treasury = chest; town.startCrisis(CRISES.rats); book = [L0]; start(L0); town.enact(L0.laws); town.run(2); }
  else town.run(3);
  town.treasury = 1600; town.over = null; town.reseed(code);
  const clerk = createClerk({ runs, translate, facts: () => factsOf(town) }), all = [...book], results = [], slices = [-2, -1, 0].map((w) => rec.week(w));
  for (const [i, law] of laws.entries()) {
    const week = i + 1, day = town.day, changed = [], old = book.flatMap((l) => l.laws), live = () => book.filter((l) => !l.end);
    if (problems[i]) town.startCrisis(CRISES[problems[i]]);
    const asked = typeof law === 'string' ? clerk.read(law, { book: live(), problem: problems[i] ?? 'rats', week }) : null, s = asked?.sheet ?? asked?.offers[0]?.sheet
      ?? (law ? { typed: law.typed, toWit: null, rules: (law.rules ?? []).flatMap(fromShort), changes: (law.changes ?? []).map(changeFromShort), via: 'ticket' } : null);
    if (s) {
      const undo = (id, change) => changed.push({ law: id, change, laws: old });
      const end = (l, why) => { l.end = { day, why }; undo(l.id, 'repeal');
        l.history.push({ week, op: 'repeal', oldText: l.typed, newText: '', oldRules: l.rules, newRules: [], text: s.typed });
        rec.law({ law: l.id, op: 'repeal', typed: s.typed, toWit: s.toWit, oldText: l.typed, newText: '', endDay: day }); };
      for (const c of s.changes) { const a = applyChange(c, live()); if (!a.ok) continue;
        for (const id of a.touched) { const l = book.find((x) => x.id === id), now = a.book.find((x) => x.id === id); if (!now) { end(l, 'repeal'); continue; }
          const newRules = now.rules; l.history.push({ week, op: c.op, oldText: l.typed, newText: s.toWit ?? s.typed, oldRules: l.rules, newRules, text: s.typed });
          l.rules = newRules; const t = engine({ ...l, facts: {} }); l.laws = t.laws; undo(id, c.op);
          rec.law({ law: id, op: c.op, do: l.rules.map((r) => r.do), typed: s.typed, toWit: s.toWit, oldText: l.typed, newText: s.toWit ?? s.typed, endDay: null }); } }
      if (s.rules.length) {
        for (const l of live()) if (l.rules.some((r) => s.rules.some((q) => overlaps(q, r)))) end(l, 'replaced');
        const l = { id: `L${week}`, n: week, typed: s.typed, toWit: s.toWit, via: s.via, rules: s.rules, facts: factsOf(town), week, start: { day }, end: null, asleep: null, laws: [], engine: [], history: [], guilty: [] };
        start(l); book.push(l); all.push(l); }
      book = live(); town.enact(book.flatMap((l) => l.laws), changed); }
    const at = () => ({ purse: town.treasury, trust: town.trust() }), before = at(), play = playOf(town, day), slice = rec.week(week); slices.push(slice);
    results.push({ week, days: [day, day + 6], sheet: s, play, log: slice, book: structuredClone(all), before, after: at() }); }
  return { town, results, log: createLog(slices), slices };
}
