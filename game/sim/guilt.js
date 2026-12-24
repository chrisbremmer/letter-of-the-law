// Which word did they go round, and what would have stopped them? CONTRACTS 6.6. Runs in the worker, for sim/term.js and story/stops.js.
// guilty() relaxes one part of the law at a time and points at the words in the player's own sentence. patches() never guesses: it runs a
// better law for a week on a copy of last Monday's town, and offers it only if fewer people did the thing.
import { objs, parts, settle, validateRule } from '../clerk/rules.js';
import { OBJ } from '../clerk/words.js';
import { overlaps } from '../clerk/clerk.js';
import { hear } from '../clerk/offline/hear.js';
import { GOODS } from './data.js';
import { forkTown } from './engine.js';
import { runs } from './features.js';
import { factsOf, keepFacts, translate, translateAll } from './translate.js';

/** Acts of the log that are an act of the rule language under another name. Any other act is no way round a law, or cannot be forbidden. */
const SAYS = { swap: 'swap', gift: 'give', lend: 'lend', gather: 'catch', make: 'make', breed: 'breed', release: 'release', surrender: 'surrender', export: 'export', import: 'import', steal: 'steal', sell: 'sell', buy: 'buy', resell: 'sell' };
/** Two sides of one bargain: a law on the one is not dodged by the other, only by what is dealt in. */
const DEAL = new Set(['sell', 'buy']), PAYS = new Set(['bounty', 'subsidise']);
const FORBIDS = new Set(['ban', 'cap', 'ration', 'tax', 'schedule', 'license']), PAPERS = new Set(['front', 'register']);

// ---- things ----------------------------------------------------------------------------------------------------------
const goodsOf = (o) => OBJ[o]?.goods ?? [], about = (r, good) => objs(r).some((o) => goodsOf(o).includes(good) || goodsOf(o).includes('*'));
const wordFor = (good) => Object.keys(OBJ).find((o) => goodsOf(o).join() === good);
const kin = (good) => (GOODS[good]?.kin ? Object.keys(GOODS).filter((g) => GOODS[g].kin === GOODS[good].kin && !GOODS[g].service) : []);
/** The one word for all goods of a kind, or their names. Null if they have none. */
function kindOf(good) {
  const k = kin(good); if (k.length < 2) return null; const one = Object.keys(OBJ).find((o) => goodsOf(o).length === k.length && k.every((g) => goodsOf(o).includes(g)));
  const names = k.map(wordFor); return one ?? (names.every(Boolean) ? names : null);
}

// ---- words in the player's sentence -------------------------------------------------------------------------------------
/** hear() counts letters after accents are taken off. This counts them as typed. */
function asTyped(text, n) { let seen = 0, i = 0; for (const c of text) { if (seen >= n) break; seen += c.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').length; i += c.length; } return i; }
function finder(typed) {
  const h = hear(typed), main = (x) => x.seg !== 'pen' && x.seg !== 'why', span = (x) => (x ? [asTyped(typed, h.T[x.i].a), asTyped(typed, h.T[(x.j2 ?? x.j) - 1].b)] : null);
  const tag = (k, test) => { const l = h.tags.filter((t) => t.k === k && main(t) && test(t.v)); return span(l.find((t) => !t.weak) ?? l[0]); };
  return { obj: (r, good) => tag('o', (v) => objs(r).includes(v)) ?? tag('o', (v) => goodsOf(v).includes(good)),
    act: (r) => tag('a', (v) => v === r.act) ?? (DEAL.has(r.act) ? tag('a', (v) => DEAL.has(v)) : null),
    who: (r) => tag('w', (v) => r.who.includes(v)), at: (r) => tag('p', (v) => r.at.includes(v)),
    when: () => span(h.times.find(main)) ?? tag('h', () => true) ?? tag('d', () => true),
    end: () => typed.replace(/[\s.!?;:,]+$/, '').length };
}

// ---- the parts of a law, one at a time --------------------------------------------------------------------------------------
const without = (r, k) => { const o = structuredClone(r); delete o[k]; return o; };
/** A ban on this act too, with everything else the law says of people, places and hours. */
const alsoBan = (r, act) => { const o = { do: 'ban', act, obj: structuredClone(r.obj) }; for (const k of ['who', 'at', 'when', 'pen']) if (r[k]) o[k] = structuredClone(r[k]); return o; };
/** [field, the law that would have covered it, the missing words if the hole is something unsaid] for each part that could be at fault. */
function* relaxed(r, e) {
  const act = SAYS[e.act], own = about(r, e.good);
  if (PAYS.has(r.do)) { if (r.act === 'surrender' && own && !r.that && (e.act === 'breed' || e.act === 'resell')) yield ['obj', { ...structuredClone(r), that: 'loose' }, 'wild']; return; }
  if (!FORBIDS.has(r.do)) return;
  const near = act === r.act || (DEAL.has(act) && DEAL.has(r.act)), k = kindOf(e.good);
  if (k && ((e.act === 'relabel' && own) || (near && !own && objs(r).some((o) => goodsOf(o).some((g) => kin(e.good).includes(g)))))) yield ['obj', { ...structuredClone(r), obj: k }, null];
  if (act && own && !near && r.obj !== undefined) yield ['act', alsoBan(r, act), null];
  if (PAPERS.has(e.act) && r.who) yield ['who', without(r, 'who'), null];
  if (e.act === 'relocate' && r.at) yield ['at', without(r, 'at'), null];
  if (e.act === 'shift' && r.when) yield ['when', without(r, 'when'), null];
}
/** What to write beside the caret when the law never named the act: "did not say swap". */
const unsaid = (field, rule) => (field === 'act' ? rule.act : null);
/**
 * Which part of the player's sentence let this through, or null: for a change to the book, for plain obedience, and for a breach the law
 * already covers. from and to count letters in record.typed; with `omitted` they are both the place for the caret.
 */
export function guilty(event, record) {
  if (!event || event.change || !record?.typed || record.via === 'crown') return null; let at = null;
  for (const [ruleIndex, r] of record.rules.entries()) for (const [field, wouldCover, missing] of relaxed(r, event)) {
    if (validateRule(wouldCover).length) continue; at ??= finder(record.typed);
    const thing = at.obj(r, event.good), hit = missing ? null : at[field](r, event.good), say = missing ?? unsaid(field, wouldCover);
    if (hit) return { ruleIndex, field, from: hit[0], to: hit[1], omitted: null, wouldCover };
    if (say) { const i = thing ? thing[0] : at.end(); return { ruleIndex, field, from: i, to: i, omitted: say, wouldCover }; } }
  return null;
}

// ---- better laws, each tried on the town ---------------------------------------------------------------------------------------
/** Laws worth a trial, most fitting first. Each is a whole rule for a sheet; a rule that overlaps the old one takes its place. */
function ideas(event, r, g) {
  const out = [], pen = r.pen ?? { kind: 'fine', n: 6 };
  if (PAYS.has(r.do)) {
    out.push(g.wouldCover, { do: 'ban', act: event.act === 'breed' ? 'breed' : 'sell', obj: structuredClone(r.obj), pen: { kind: 'fine', n: 20 } });
    if (r.amt?.unit === 'coin' && r.amt.n > 1) out.push({ ...structuredClone(r), amt: { ...r.amt, n: Math.floor(r.amt.n / 2) } }); else if (r.amt?.unit === 'coin') out.push({ ...structuredClone(r), amt: { ...r.amt, n: 1, unit: 'sixpence' } });
  } else if (g.field === 'when') {
    if (r.when.hours) { const [a, b] = r.when.hours, long = (b - a + 24) % 24; if (long <= 18) out.push({ ...structuredClone(r), when: { ...r.when, hours: [(a + 22) % 24, (b + 2) % 24] } }); }
  } else out.push(g.wouldCover);
  if (r.do === 'ban' && pen.kind === 'fine' && (pen.unit ?? 'coin') === 'coin' && pen.n < 200) out.push({ ...structuredClone(r), pen: { ...pen, n: Math.min(200, Math.max(20, pen.n * 5)) } });
  return out;
}
/** How many people did it in the week just run. */
const count = (town, e) => town.weeks.at(-1).who[e.good && !GOODS[e.good].coin ? `${e.act}:${e.good}` : e.act] ?? 0;
/** The laws in force beside this one. A law made this week may have taken the place of an older one, which the town before still holds. */
function beside(before, record) {
  const rest = before.player.filter((l) => l.statute !== record.id); if (record.start?.day !== before.day) return rest;
  const same = (a, b) => a.effect === b.effect && a.on.verb.some((v) => b.on.verb.includes(v)) && (!a.on.good || !b.on.good || a.on.good.some((g) => b.on.good.includes(g)));
  const gone = new Set(rest.filter((l) => record.laws.some((n) => same(l, n))).map((l) => l.statute)); return rest.filter((l) => !gone.has(l.statute));
}
/**
 * At most two better laws, best first. before: a copy of the town as it stood before the seal, between two days; it is left as it was.
 * book: every engine law that was in force in the week that happened, if the caller knows it. Without it the book is worked out from
 * the town before and this law alone, so a second change on the same sheet would be missed.
 */
export function patches(before, event, record, { book = null, onDay = null } = {}) {
  const g = guilty(event, record); if (!g) return []; const others = book ? book.filter((l) => l.statute !== record.id) : beside(before, record), facts = factsOf(before), old = record.rules[g.ruleIndex];
  const week = (laws) => { const t = forkTown(before); t.enact(laws); if (onDay === null) t.run(1); else for (let k = 0; k < 84; k++) { if (k % 12 === 0) onDay(t, k / 12 + 1); t.stepSlot(); } return count(t, event); };
  const was = week([...others, ...record.laws]); if (!was) return [];
  const tried = [];
  for (const idea of ideas(event, old, g)) {
    if (validateRule(idea).length || !runs(idea).ok) continue; const rule = settle(idea).rule, x = translate(rule, { id: 'mend', facts }); if (!x.laws.length || x.absent) continue;
    // What the seal would do with it: rules it overlaps go, and the rest of the law stands.
    const left = record.rules.filter((r) => !overlaps(rule, r)), stay = left.length === record.rules.length ? record.laws : translateAll(left, { id: record.id, facts: keepFacts(record.facts, facts) }).laws;
    const now = week([...others, ...stay, ...x.laws]); if (now >= was) continue; const text = parts(x.rule).law;
    tried.push({ stop: null, text, sheet: { typed: text, toWit: null, rules: [x.rule], changes: [], via: 'mend', keepBoth: false }, was, now });
  }
  return tried.sort((a, b) => a.now - b.now).slice(0, 2);
}
