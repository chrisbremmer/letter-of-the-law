// Which word did they go round, and what would have stopped them? CONTRACTS 6.6. Runs in the worker, for sim/term.js and story/stops.js.
// guilty() relaxes one part of the law at a time and points at the words in the player's own sentence. patches() never guesses: it runs a
// better law for a week on a copy of last Monday's town, and offers it only if fewer people did the thing.
import { objs, parts, settle, validateRule } from '../clerk/rules.js';
import { OBJ, WHO } from '../clerk/words.js';
import { overlaps } from '../clerk/clerk.js';
import { hear } from '../clerk/offline/hear.js';
import { FIRMS, GOODS, RECIPES } from './data.js';
import { forkTown } from './engine.js';
import { runs } from './features.js';
import { factsOf, keepFacts, translate, translateAll } from './translate.js';

/** Acts of the log that are an act of the rule language under another name. Any other act is no way round a law, or cannot be forbidden. */
const SAYS = { swap: 'swap', gift: 'give', lend: 'lend', gather: 'catch', make: 'make', breed: 'breed', release: 'release', surrender: 'surrender', export: 'export', import: 'import',
  passoff: 'surrender', proxy: 'sell', steal: 'steal', sell: 'sell', buy: 'buy', resell: 'buy', falseReport: 'report' };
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
/** Whose trade it is to make this, in the words of the rules. */
function makers(good) {
  const c = RECIPES.find((x) => x.out === good), f = c && FIRMS.find((x) => x.tool === c.tool);
  return f ? Object.keys(WHO).find((w) => WHO[w].trade === f.trade) ?? null : null;
}
/** So many from each person in a week, and no more. */
const most = (r, n) => ({ do: 'cap', act: 'surrender', obj: structuredClone(r.obj), amt: { n, unit: 'item', per: 'week' } });
const perHouse = (r) => ({ ...structuredClone(r), amt: { ...r.amt, each: 'household' } });
/** For each part that could be at fault: [field, the law that would have covered it, the missing words if the hole is something unsaid,
 * the rule at fault if it is another one]. */
function* relaxed(r, e, record) {
  const act = SAYS[e.act], own = about(r, e.good);
  if (PAYS.has(r.do)) {
    if (e.act === 'falseReport' && r.act === 'report' && !r.pen) yield ['pen', { ...structuredClone(r), pen: { kind: 'fine', n: 10 } }, 'a fine'];
    if (!own) return; const paid = r.act === 'surrender' || r.act === 'kill';
    if (paid && !r.that && (e.act === 'breed' || e.act === 'resell') && GOODS[e.good].wild && GOODS[e.good].live)
      yield ['obj', { ...structuredClone(r), that: 'loose' }, 'wild'];
    if (e.act === 'passoff' && !r.pen) yield ['pen', { ...structuredClone(r), pen: { kind: 'fine', n: 30 } }, 'a fine'];
    if (paid && (e.act === 'passoff' || (e.act === 'breed' && r.that))) yield ['amt', most(r, 5), 'how many'];
    if (paid && e.act === 'resell') for (const q of record.rules)
      if (q.do === 'cap' && q.act === 'surrender' && !q.amt.each && about(q, e.good)) yield ['amt', perHouse(q), 'per house', q];
    if (e.act === 'breed' || e.act === 'resell' || (e.act === 'release' && r.that)) yield ['act', alsoBan(r, act), null];
    // two friends sell each other the same loaf all week: then pay only those who make them
    if (e.act === 'circle' && !r.who) {
      const w = makers(e.good); if (w) yield ['who', { ...structuredClone(r), who: [w] }, `by ${WHO[w].many}`];
    }
    return; }
  // what this very law pays for is no way round the rest of it
  const pays = (p) => PAYS.has(p.do) && about(p, e.good) && (p.act === act || (p.act === 'surrender' && act === 'catch'));
  if (own && record.rules.some(pays)) return;
  // the counter takes only so many from each, and a friend hands in the rest
  if (r.do === 'cap' && r.act === 'surrender') {
    if (e.act !== 'proxy' || !own) return; if (!r.amt.each) yield ['amt', perHouse(r), 'per house'];
    yield ['act', alsoBan(r, 'sell'), null]; return; }
  if (!FORBIDS.has(r.do)) return;
  const near = (act === r.act && e.act !== 'proxy') || (DEAL.has(act) && DEAL.has(r.act)), k = kindOf(e.good);
  if (k && ((e.act === 'relabel' && own) || (near && !own && objs(r).some((o) => goodsOf(o).some((g) => kin(e.good).includes(g)))))) yield ['obj', { ...structuredClone(r), obj: k }, null];
  if (act && own && !near && r.obj !== undefined) yield ['act', alsoBan(r, act), null];
  if (PAPERS.has(e.act) && r.who) yield ['who', without(r, 'who'), null];
  if (e.act === 'relocate' && r.at) yield ['at', without(r, 'at'), null];
  // shut on the day it names is obedience; open at an hour it does not name is a way round
  if (e.act === 'shift' && r.when?.hours) yield ['when', without(r, 'when'), null];
}
/** What to write beside the caret when the law never named the act: "did not say swap". */
const unsaid = (field, rule) => (field === 'act' ? rule.act : null);
/** Does this ban stand in the book already, for everything the new one would name? */
const narrower = (a, b) => !b.who && !b.at && !b.when && [].concat(a.obj ?? []).every((o) => goodsOf(o).every((g) => about(b, g)));
/** Can the town run it? A gap whose mend it could not run is never circled. */
function covers(rule, record, book) {
  if (validateRule(rule).length || !runs(rule).ok) return false;
  if (rule.do === 'ban' && [record, ...book ?? []].some((l) => l.rules?.some((r) => r.do === 'ban' && r.act === rule.act && narrower(rule, r)))) return false;
  const x = translate(settle(rule).rule, { id: 'mend', facts: record.facts ?? {} }); return !x.absent && (x.laws.length > 0 || !record.facts);
}
const SAME = { wild: 'wild|stray|strays|feral|loose', 'per house': 'house|houses|household|households|family|families|home' };
/** Does the player's own sentence say so already, or the law that was made of it? Then it is no gap, whatever else went wrong. */
function says(record, rule, word) {
  if (word === 'how many') return record.rules.some((r) => r.do === 'cap' && r.act === rule.act && r.amt?.unit === 'item');
  return new RegExp(`\\b(${SAME[word] ?? word})\\b`, 'i').test(record.text ?? record.typed) || (!SAME[word] &&
    record.rules.some((r) => r.do === 'ban' && r.act === rule.act && overlaps(r, rule)));
}
/**
 * Which part of the player's sentence let this through, or null: for a change to the book, for plain obedience, and for a breach the law
 * already covers. from and to count letters in record.typed; with `omitted` they are both the place for the caret. Of a law whose words
 * were changed since, they are null, and `now` holds the words in force with places of their own: { text, from, to }.
 * book: the other laws in force, as the book keeps them, if the caller knows them. What one of them forbids is not missing from this one.
 */
export function guilty(event, record, book = null) {
  if (!event || event.change || !record?.typed || record.via === 'crown') return null; let at = null;
  const now = record.text && record.text !== record.typed ? record.text : null;
  const mark = (from, to, more) => ({ ...(now ? { from: null, to: null, now: { text: now, from, to } } : { from, to }), ...more });
  for (const [ruleIndex, r] of record.rules.entries()) for (const [field, wouldCover, missing, other] of relaxed(r, event, record)) {
    if (!covers(wouldCover, record, book)) continue; at ??= finder(now ?? record.typed);
    const thing = at.obj(r, event.good), hit = missing ? null : at[field](r, event.good), say = missing ?? unsaid(field, wouldCover);
    if (hit) return { ruleIndex, field, ...mark(hit[0], hit[1], { omitted: null, wouldCover }) };
    if (say && !says(record, wouldCover, say)) { const i = thing ? thing[0] : at.end();
      return { ruleIndex: other ? record.rules.indexOf(other) : ruleIndex, field, ...mark(i, i, { omitted: say, wouldCover }) }; } }
  return null;
}

// ---- better laws, each tried on the town ---------------------------------------------------------------------------------------
/** Laws worth a trial, most fitting first. Each is a whole rule for a sheet; a rule that overlaps the old one takes its place. */
function ideas(event, r, g, record) {
  const pen = r.pen ?? { kind: 'fine', n: 6 }, set = (o) => ({ ...structuredClone(r), ...o }), out = [], asked = g.wouldCover;
  const flat = (p) => p.kind === 'fine' && (p.unit ?? 'coin') === 'coin', limits = asked.do === 'cap' && asked.act === 'surrender';
  if (r.do === 'cap' && r.act === 'surrender')                              // a limit goes on the sheet together with the reward it belongs to
    return limits ? [[...record.rules.filter((q) => q !== r && PAYS.has(q.do)), asked], alsoBan(r, 'sell')] : [asked];
  if (PAYS.has(r.do)) {
    out.push(limits ? [set(), asked] : asked); if (g.field === 'obj') out.push([set(), most(r, 5)]);
    if (['breed', 'resell', 'passoff'].includes(event.act))
      out.push({ do: 'ban', act: event.act === 'resell' ? 'sell' : 'breed', obj: structuredClone(r.obj), pen: { kind: 'fine', n: 20 } });
    const less = half(!limits && PAYS.has(asked.do) ? asked : r); if (less) out.push(less);
    // what comes off a ship is sold by nobody who lives here, so it is the buyers who have to be told
    if (event.act === 'resell') out.push(noBuying(r));
  } else if (g.field === 'when') {
    const [a, b] = r.when.hours; out.push(asked); if ((b - a + 24) % 24 <= 18) out.push(set({ when: { ...r.when, hours: [(a + 22) % 24, (b + 2) % 24] } }));
  } else {
    out.push(asked); const p = asked.pen ?? pen; if (g.field === 'act' && flat(p) && p.n < 30) out.push({ ...asked, pen: { kind: 'fine', n: 30 } });
    if (event.act === 'resell') out.push(noBuying(r));
  }
  if (event.act === 'relabel' && r.do !== 'floor') out.push({ do: 'ban', act: 'mislabel', obj: wordFor(event.good) ?? structuredClone(r.obj), pen: { kind: 'fine', n: 20 } });
  else if (r.do === 'ban' && flat(pen) && pen.n < 200) out.push(set({ pen: { ...pen, n: Math.min(200, Math.max(20, pen.n * 5)) } }));
  // a new reward would take the place of the limit that goes with it
  const kept = record.rules.filter((q) => q !== r && q.do === 'cap' && q.act === 'surrender'), alone = (o) => !Array.isArray(o) && PAYS.has(o.do);
  return kept.length ? out.map((o) => (alone(o) ? [o, ...kept] : o)) : out;
}
/** The same reward at half the price: what stops a dodge may still cost more than the chest holds. */
const half = (r) => (r.amt?.unit !== 'coin' ? null : { ...structuredClone(r), amt: r.amt.n > 1 ? { ...r.amt, n: Math.floor(r.amt.n / 2) } : { ...r.amt, unit: 'sixpence' } });
const noBuying = (r) => ({ ...alsoBan(r, 'buy'), pen: { kind: 'fine', n: 20 } });
/** A rule without its fine, to tell whether two say the same. */
const bald = (r) => JSON.stringify({ ...r, pen: 0 });
/** The law in words, with its fine where that is what is new. */
const said = (r) => { const p = parts(r), n = r.pen?.n; return n && (r.do === 'bounty' || n !== 6) ? `${p.law} ${p.fine}` : p.law; };
/** How many people did it in the week just run. any: whatever it was done with, for an offer that nobody took up under that name. */
const count = (town, e, any = false) => {
  if (e.act === 'shift') return moved(town, e.who); const { who } = town.weeks.at(-1); if (!e.good || GOODS[e.good].coin) return who[e.act] ?? 0;
  return any ? Math.max(0, ...Object.keys(who).filter((k) => k.startsWith(`${e.act}:`)).map((k) => who[k])) : who[`${e.act}:${e.good}`] ?? 0;
};
/** Owners in this person's trade who keep hours that are not the hours of the trade. */
function moved(town, who) {
  const mine = town.F.find((f) => f.paper === who || f.purse === who)?.kind, odd = (f) => f.open.some((x, h) => x && !f.usual[h]);
  return new Set(town.F.filter((f) => (!mine || f.kind === mine) && odd(f)).map((f) => f.paper)).size;
}
/** The laws in force beside this one. A law made this week may have taken the place of an older one, which the town before still holds. */
function beside(before, record) {
  const rest = before.player.filter((l) => l.statute !== record.id); if (record.start?.day !== before.day) return rest;
  const same = (a, b) => a.effect === b.effect && a.on.verb.some((v) => b.on.verb.includes(v)) && (!a.on.good || !b.on.good || a.on.good.some((g) => b.on.good.includes(g)));
  const gone = new Set(rest.filter((l) => record.laws.some((n) => same(l, n))).map((l) => l.statute)); return rest.filter((l) => !gone.has(l.statute));
}
/**
 * At most two better laws, first the one that puts in what was circled, if it stops half of them, and then the best. One that would empty
 * the chest within a second week is offered only if nothing cheaper helps. `purse` is the chest on Sunday, in sixpences, as it was and with the mend.
 * before: a copy of the town as it stood before the seal, between two days; it is left as it was.
 * book: every engine law that was in force in the week that happened, if the caller knows it. Without it the book is worked out from
 * the town before and this law alone, so a second change on the same sheet would be missed. records: the other laws as the book keeps them.
 * It yields false after every two hours of a trial, for a page that has no worker.
 */
export function patches(...a) { const it = patching(...a); for (;;) { const x = it.next(); if (x.done) return x.value; } }
export function* patching(before, event, record, { book = null, records = null, onDay = null } = {}) {
  const g = guilty(event, record, records); if (!g) return []; const facts = factsOf(before), tried = [];
  const others = book ? book.filter((l) => l.statute !== record.id) : beside(before, record), old = record.rules[g.ruleIndex];
  const week = function* (laws) {
    const t = forkTown(before); t.enact(laws);
    for (let k = 0; k < 84; k++) { if (onDay && k % 12 === 0) onDay(t, k / 12 + 1); t.stepSlot(); yield false; } return t; };
  const lived = yield* week([...others, ...record.laws]), any = count(lived, event) === 0, was = count(lived, event, any); if (!was) return [];
  const less = half(g.wouldCover), cheap = less && bald(less);
  const same = (a, b) => a.length === b.length && a.every((r, i) => bald(r) === bald(b[i]));
  for (const idea of ideas(event, old, g, record)) {
    const rules = [].concat(idea); if (rules.some((r) => validateRule(r).length || !runs(r).ok)) continue;
    const x = translateAll(rules.map((r) => settle(r).rule), { id: 'mend', facts }); if (!x.laws.length || x.absent) continue;
    // Not the same thing twice, unless it takes a harder fine to stop them.
    const text = x.rules.map(said).join(' '); if (tried.some((m) => same(m.sheet.rules, x.rules) && (m.fits === 0 || m.text === text))) continue;
    // What the seal would do with it: rules it overlaps go, and the rest of the law stands.
    const left = record.rules.filter((r) => !x.rules.some((n) => overlaps(n, r)));
    const stay = left.length === record.rules.length ? record.laws
      : translateAll(left, { id: record.id, facts: keepFacts(record.facts, facts) }).laws;
    const then = yield* week([...others, ...stay, ...x.laws]), now = count(then, event, any); if (now > was * 0.8) continue;     // one in 68 fewer is luck, not a mend
    const fits = rules.some((r) => bald(r) === bald(g.wouldCover) || bald(r) === cheap) && now * 2 <= was ? 0 : 1;
    const sheet = { typed: text, toWit: null, rules: x.rules, changes: [], via: 'mend', keepBoth: false };
    tried.push({ fits, stop: null, text, sheet, was, now, purse: { was: lived.treasury, now: then.treasury } });
  }
  const lasts = tried.filter((m) => 2 * m.purse.now >= before.treasury);     // it could pay for another week like that one
  return (lasts.length ? lasts : tried).sort((a, b) => a.fits - b.fits || a.now - b.now).slice(0, 2).map(({ fits, ...m }) => m);
}
