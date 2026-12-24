// What the simulation can do that the plain laws of laws.js cannot, and the hooks through which it does it.
// sim/engine.js and its siblings call H at fixed points; laws.js calls H.scope; the clerk asks runs() before it offers a rule.
// No good, trade or place is named here: a feature reads the law, never a list of cases.
import { needs } from '../clerk/rules.js';
import { OBJ, STATE } from '../clerk/words.js';
import { DOORS, GOODS, PLACES, RECIPES, SPOTS } from './data.js';
import { did as sentenced, dread, found, reaches, sentence, serve, suits, term as serving } from './penalties.js';
import * as habits from './habits.js';
import * as places from './whereabouts.js';
import * as dealings from './dealings.js';

const list = (s) => new Set(s.split(' ')), scopes = (r) => [r, ...(r.unless ?? [])], every = (r, test) => scopes(r).every(test), asks = (r, k) => scopes(r).some((s) => s.if?.some((c) => c.k === k));
/** Who can be told by a duty, and will act on it: tried in the real engine, act by act. Hiring, letting, breeding and evicting only brought fines. */
const DUTIES = list('work buy drink sell swap make give catch fish kill surrender release open export');
/** What people hold back from once they near a limit. A shop counts as well: sim/dealings.js. */
const LIMITS = list('work buy drink export catch fish make sell open');
/** Nobody here is called one of these, or everybody would have to guess who is. */
const outside = (at) => !at || at.every((w) => w === 'street' || w === 'town');
/** People known only by what they did before. */
const GROWN = 18, OLD = 60;
/** "Older than two days" is about what is sold; sixteen is a person. */
export const ofPeople = (r, c) => !r.obj || c.n >= 10;
/** What the firms make, and so what the town can buy to give away. */
const SINGLE = list('shop boat'), MADE = new Set(RECIPES.map((c) => c.out)), EMPTY = list('square granary courthouse church lockup');
const gift = (r) => r.amt?.unit === 'item' && !r.amt.good && !r.amt.each && !r.at && !r.when?.hours && r.amt.per !== 'month' && r.amt.per !== 'year' && !!r.obj && !Array.isArray(r.obj) && r.obj !== 'goods' && (!r.act || list('own buy give').has(r.act)) && (OBJ[r.obj].goods ?? []).some((g) => MADE.has(g) && !GOODS[g].live);
/** The counter stops taking them: so many from each person, or each house, in a day or a week. */
const quota = (r) => r.do === 'cap' && list('surrender kill').has(r.act) && r.amt?.unit === 'item' && r.amt.n >= 1 && !!r.obj && !r.amt.of && !r.at;
/** A reward for beasts caught out of doors, not for those bred at home. The clerk at the counter judges by looking: cashIn() in people.js. */
const wildOnly = (r) => r.that === 'loose' && ['bounty', 'subsidise'].includes(r.do) && list('surrender kill catch').has(r.act) && [].concat(r.obj ?? []).some((o) => OBJ[o].goods?.some((g) => GOODS[g]?.live && GOODS[g].wild));
const HOLDING = list('own hoard'), REPEATS = list('thief smuggler'), penalties = (r) => [].concat(r.pen ?? []);
/** Nobody could do it, so it would only bring fines: at a place where nobody has any business, or handing money about. Tried, two weeks on two seeds. */
const hopeless = (r) => (r.act === 'surrender' && [].concat(r.obj ?? []).includes('coin')) || !!r.at?.every((w) => EMPTY.has(w)) || (r.act === 'give' && [].concat(r.obj ?? []).includes('coin'));
/** To be out, or not to be at home: the one kind of whereabouts that translate.js can write down so far. */
const curfew = (r) => (r.do === 'require' ? r.act === 'attend' && r.at?.join() === 'home' && !r.amt : ['ban', 'schedule', 'license'].includes(r.do) && (r.act === 'loiter' ? outside(r.at) : r.act === 'enter' ? !!r.at && outside(r.at) : r.act === 'leave' && r.at?.join() === 'home'));
/** Things people do that change nothing else: forbidden, asked for, licensed, taxed or paid for in money. sim/habits.js */
const habit = (r) => habits.HABITS.includes(r.act) && !['floor', 'first'].includes(r.do) && !(r.do === 'cap' && !['item', 'time'].includes(r.amt.unit)) && !r.amt?.good && r.amt?.unit !== 'pct'
  && r.amt?.unit !== 'person' && !(r.do === 'require' && r.amt && !['item', 'time', 'hour'].includes(r.amt.unit)) && true;
/** To give something to the hungry, the poor, or anybody the register can point out. */
const alms = (r) => r.act === 'give' && !!r.to && (r.do === 'require' || r.do === 'bounty') && !r.for && !r.at && every(r, (s) => s === r || !s.to) && r.to.every((x) => reaches(r, x, ROLE_NAMES) && !['town', 'informer', 'finder', 'guard'].includes(x)) && !['pct', 'hour', 'person', 'time'].includes(r.amt?.unit) && (r.do === 'require' || ![].concat(r.obj ?? []).includes('coin'));
/** What can be told about a person from the register and the accounts. */
const STATES = list('idle homeless in_debt hungry');
const everyday = (r) => [].concat(r.obj ?? []).some((o) => OBJ[o].goods === null || OBJ[o].goods.length > 0);
/** Entering, being about, gathering, turning up and sleeping, as far as somebody sees it. Nobody sees who goes into a house. */
const whereabouts = (r) => { const a = r.amt?.unit, home = r.at?.includes('home');
  if (r.act === 'sleep') return ['ban', 'schedule', 'license', 'require'].includes(r.do) && !home && (!a || a === 'hour' || r.do === 'license');
  if (!list('enter loiter gather attend').has(r.act)) return false; if (home) return r.act === 'gather' && r.do === 'cap' && r.at.length === 1;
  if (r.do === 'require' || (r.act === 'attend' && r.do === 'subsidise')) return r.act !== 'gather' && !!r.at && !outside(r.at) && !r.at.includes('street') && a !== 'person';
  return r.do !== 'floor' && r.do !== 'first' && (r.do !== 'cap' || (a === 'person' && r.amt.n > 0)); };
/**
 * Features that have passed the four proofs of lab/clerk/ENGINE.md in the real engine: code -> (rule) => can this rule's use of it run?
 * A feature may be built for some cases only, so each entry judges the whole rule. Add a line here last, after its test passes: tests/law/features.test.mjs.
 */
const BUILT = {
  scope: () => true,
  name: (r) => every(r, (s) => !s.that) && ((r.act === 'mislabel' && r.do === 'ban') || (r.act === 'smuggle' && ['ban', 'schedule', 'license'].includes(r.do)) || (r.act === 'lend' && (r.do === 'ban' || (r.do === 'cap' && r.amt.unit === 'pct')))),
  property: (r) => HOLDING.has(r.act) && [].concat(r.obj).every((o) => o === 'house') && (r.do === 'ban' || r.do === 'cap' || r.do === 'tax') || (r.do === 'cap' && r.amt.n >= 1 && SINGLE.has([].concat(r.obj).join())),
  streets: (r) => every(r, (s) => !s.after),
  each: (r) => r.amt?.each === 'household' && (list('own hoard live').has(r.act) || quota(r)),
  relative: (r) => r.amt?.unit !== 'item' && r.obj !== 'goods',
  raise: (r) => r.act === 'raise' && (r.do === 'ban' || r.do === 'cap') && r.amt?.unit !== 'time' && r.obj !== 'goods' && every(r, (s) => !s.after),
  duty: (r) => alms(r) || (habits.HABITS.includes(r.act) && habit(r)) || whereabouts(r) || (DUTIES.has(r.act) && !hopeless(r) && r.amt?.unit !== 'coin' && r.amt?.unit !== 'sixpence' && !r.amt?.of) || curfew(r),
  strays: (r) => every(r, (s) => !s.that || (s === r && wildOnly(r))) && (r.act === 'release' || wildOnly(r)),
  gauge: (r) => (r.do !== 'cap' || r.amt.unit === 'coin' || r.amt.unit === 'sixpence' || LIMITS.has(r.act) || HOLDING.has(r.act) || quota(r) || (r.act === 'sell' && r.amt.per === 'person')) && every(r, (s) => !s.if || s.if.every((c) => (s === r && weighed(r, c)) || known(r, s, c))),
  be: (r) => (r.act === 'hire' && r.do === 'cap' && r.amt.unit === 'person') || curfew(r) || whereabouts(r) || (r.act === 'fight' && habit(r)),
  custom: (r) => habit(r),
  state: (r) => (r.act !== 'carry' && every(r, (s) => (s.is ?? []).concat(s.to ?? []).every((x) => !(x in STATE) || STATES.has(x)))) || (r.act === 'work' && r.do === 'ban' && r.is?.join() === 'unpaid') || (r.act === 'carry' && every(r, (s) => s === r || !s.obj) && !r.is && (!everyday(r) || (r.do === 'ban' && !!r.at && r.at.every((w) => EMPTY.has(w)))) && habit(r)),
  sentence: (r) => penalties(r).every((p) => suits(r, p)),
  ladder: (r) => (r.act === 'work' && r.do === 'cap' && ['week', undefined].includes(r.amt.per) && penalties(r).length < 2) || (penalties(r).length > 1 || r.amt?.unit === 'time') && (r.amt?.unit !== 'time' || habit(r) || whereabouts(r)) && every(r, (s) => !s.who?.some((w) => REPEATS.has(w))),
  purse: (r) => r.do !== 'award' && !(r.do === 'tax' && r.to && !r.to.every((x) => x === 'town') && !reaches(r, r.to, ROLE_NAMES)) && penalties(r).every((p) => !p.to || reaches(r, p.to, ROLE_NAMES)),
  kind: (r) => (r.do !== 'subsidise' || gift(r)) && (!r.amt?.good || (r.do === 'bounty' && r.amt.unit === 'item' && MADE.has(OBJ[r.amt.good].goods?.[0]) && OBJ[r.amt.good].goods.length === 1)) && !r.for && !r.reward?.good && penalties(r).every((p) => suits(r, p)),
  age: (r) => every(r, (s) => !s.if || s.if.every((c) => c.k !== 'age' || ofPeople(r, c))),
  cost: (r) => (r.amt.of === 'wage' ? r.act === 'rent' && r.amt.unit === 'pct' : r.obj !== 'goods'),
  wages: (r) => r.do !== 'require' || !!r.amt || r.act === 'pay',
  other: (r) => alms(r) || (r.do === 'tax' && !!r.to && !r.about && every(r, (s) => s === r || !s.to)) || every(r, (s) => !s.to && !s.for) && r.do === 'bounty' && r.act === 'report' && ['hoard', 'smuggle', 'own', 'steal', 'sell', 'work', 'open'].includes(r.about),
};
/** Conditions that translate.js writes down as a limit: "if more than two are bought in a day" is a ration, "if it costs more than" a cap. */
const weighed = (r, c) => c.k === 'wealth' || (r.do === 'ban' && !r.amt && !c.obj && !c.of && ((c.k === 'qty' && c.op[0] === 'g' && !!r.obj && LIMITS.has(r.act)) || (c.k === 'price' && list('sell buy swap rent').has(r.act))));
/** Conditions that are facts about a person, or about the town: a gate that opens and shuts the whole law. */
const known = (r, s, c) => c.k === 'owns' || c.k === 'hours' || c.k === 'licensed' || c.k === 'age' || c.k === 'wealth'
  || ((c.k === 'stock' || (c.k === 'price' && !!(c.obj ?? r.obj))) && !c.of && (s === r || (r.unless.filter((x) => x.if?.some((y) => y.k === 'stock' || y.k === 'price')).length === 1 && Object.keys(s).length === 1 && s.if.length === 1)))
  || (c.k === 'qty' && s === r && c.op[0] === 'g' && !c.obj && !c.per && list('tax bounty').has(r.do) && list('kill surrender sell buy export import').has(r.act));
/** Codes of the features built, for the prompt and the builder. */
export const HAVE = Object.freeze(Object.keys(BUILT));
/** Looked up at people's own doors: such a law may name a street or a quarter, never a building. Anything else cannot be told to be done "at home". */
const INSIDE = list('granary tavern bakery courthouse church shop market square'), AT_DOOR = list('own hoard live breed release evict rent'), KEPT = list('own hoard live'), BROAD = new Set(['town', 'home', ...PLACES.map((p) => p.name), SPOTS[DOORS.ship[1]].key]);
/** What the one constable does like anybody else. He makes, sells and breeds nothing, and his work is his beat. */
const BYSTANDER = list('drink buy own hoard live rent enter loiter gather attend sleep leave steal');
/** Asked of people, but not one thing they could keep or hand over: a sort of goods to keep ("have food"), or something the town holds no stock of. */
const vague = (r) => r.do === 'require' && !!r.act && [].concat(r.obj ?? []).some((o) => { const g = OBJ[o]?.goods; return (HOLDING.has(r.act) && (o === 'goods' || g?.length > 1)) || (r.act === 'give' && o !== 'goods' && g === null); });
/** What needs() does not know: the town's constable is one man with a post, and some acts have no whereabouts. */
function astray(r) {
  const o = []; if (r.who?.includes('guard') && r.act && !habits.HABITS.includes(r.act) && !BYSTANDER.has(r.act) && !(r.do === 'require' && r.act === 'work' && H.eye !== null)) o.push('patrol'); if (curfew(r) || !r.act || habits.HABITS.includes(r.act)) return o;
  if (vague(r)) o.push('duty');
  if (HOLDING.has(r.act) && ['ban', 'cap', 'tax', 'schedule', 'license'].includes(r.do) && scopes(r).every((s) => !s.at || s.at.every((w) => w === 'street' || INSIDE.has(w)) || s.at.every((w) => BROAD.has(w) || w.includes('_')))) return o;
  for (const s of scopes(r)) for (const w of s.at ?? []) if (AT_DOOR.has(r.act) ? !(BROAD.has(w) || w.includes('_') || (w === 'street' && !KEPT.has(r.act))) : w === 'home') { o.push('be'); return o; } return o;
}
/** Would this rule do in the town what it says on paper? missing: the feature codes it still lacks. */
/** Nobody here is under eighteen. Whatever a law says about children, it touches nobody, and that is all there is to say about it. */
export const childless = (r) => !!r.who?.every((w) => w === 'child') || !!(r.if?.some((c) => c.k === 'age' && ofPeople(r, c) && (c.op === 'lt' ? c.n <= GROWN : c.op === 'lte' && c.n < GROWN)));
export const runs = (rule) => { if (childless(rule)) return { ok: true, missing: [] }; const missing = [...new Set([...needs(rule).filter((f) => !(BUILT[f] && BUILT[f](rule))), ...astray(rule)])]; return { ok: !missing.length, missing }; };

// ---- scope: exceptions that name things, hours and places, and what people are to each other ----------------
const ROLES = {
  employer: (t, r) => r.firm >= 0 && t.F[r.firm].staff.length > 0,
  shopkeeper: (t, r) => r.firm >= 0 && !!t.F[r.firm].retail,
  worker: (t, r) => r.job >= 0,
  tenant: (t, r) => r.house >= 0 && t.H[r.house].owner >= 0 && t.H[r.house].owner !== r.id,
  owner: (t, r) => r.lets > 0,
  merchant: (t, r) => r.firm >= 0,
  guard: (t, r) => r.id === t.constable,
  priest: (t, r) => r.role === 'vicar',
  adult: (t, r) => r.age >= GROWN,
  elder: (t, r) => r.age >= OLD,
};
export const ROLE_NAMES = Object.freeze(Object.keys(ROLES));
/** Is this person any of these today? Strangers never are, and nor is anybody while no town stands behind the book. */
export const plays = (town, who, roles) => town !== null && who.id >= 0 && roles.some((k) => ROLES[k](town, who));

/**
 * Does law l still hold for this event once its list of exceptions is read? ctx: { book, place, good, slot }.
 * good is -1 when only the person is asked about. An exception for a thing, an hour or a spot then frees nobody.
 */
function scope(l, who, ctx) {
  const { book, place, good, slot } = ctx;
  for (const e of l.lets) {
    if (!book.fits(e, who, place)) continue;
    if (e.narrow && good < 0) continue;
    if (e.goodSet !== null && !e.goodSet.has(good)) continue;
    if (e.spots && !book.within(e, place)) continue;
    if (e.clock && (book.anytime || slot < 0 || !book.inTime(e, slot))) continue;
    return false;
  }
  return true;
}

// ---- each: one count for everybody under a roof -----------------------------------------------------------------
/** What this person's cupboard would show an inspector under that name. */
const shown = (town, r, g) => { let q = 0; for (const k of town.kin[g]) if ((r.tag?.[k] ?? k) === g) q += town.held(r, k); return q; };
/** What the others in the house have of it. */
export function household(town, who, g) {
  if (town === null || who.id < 0 || !(who.house >= 0)) return 0;
  let q = 0; for (const i of town.H[who.house].folk) if (i !== who.id) q += shown(town, town.R[i], g); return q;
}
/**
 * The inspector counts the house once, and one person answers: whoever has most of the thing, or the first in the house if nobody has any.
 * Returns the errand without the laws that count by the house, for the usual look at each person.
 */
function call(town, r, mask) {
  const B = town.book, [mine, rest] = B.part(mask, B.shared); if (mine === null) return rest;
  const folk = r.house >= 0 ? town.H[r.house].folk.map((i) => town.R[i]) : [r];
  for (let g = 0; g < town.NG; g++) {
    if (!B.near('hold', g)) continue;
    let who = folk[0], most = shown(town, who, g); for (const f of folk) { const q = shown(town, f, g); if (q > most) { most = q; who = f; } }
    if (who === r) town.commit('hold', r, g, g, most, town.unit(g), B.home(r), 0, 0, r, 0, mine);
  }
  return rest;
}

// ---- duty: who was told to do something, and has not -------------------------------------------------------------
/** What a shop does under one name, its hands have done as well. Goods are shared out among them; the door is open for them all. */
const SHARED = new Set(['make', 'sell', 'swap', 'import', 'export']), WHOLE = new Set(['operate']);
/** How much of duty l this person did in the days just reckoned: their own count, or their part of what the firm they work for did. */
export function done(town, l, r) {
  const own = l.last.get(r.id) || 0, f = r.job >= 0 ? town.F[r.job] : null; if (f === null) return own; let part = 0;
  if (l.on.verb.some((v) => WHOLE.has(v))) part = 1; else if (l.on.verb.some((v) => SHARED.has(v))) part = 1 / (1 + f.staff.length);
  return own + part * (l.last.get(f.paper) || 0);
}
/** The reckoning of a duty that is counted, for the free and for those in the cells alike. People are found out as often as anybody else who breaks a law. */
function duty(town, l) {
  if (l.shut || dealings.nobodyNeedy(town, l)) return true; const B = town.book; B.now = null; B.teller = -9; const good = l.goodSet ? [...l.goodSet][0] : 0;
  for (const r of town.R) {
    const home = B.home(r); if (!B.covers(l, r, home) || done(town, l, r) >= l.limit - 1e-9) continue;
    const p = 0.4 * l.enforce * B.load; town.crimes += p; if (town.rnd() < p) town.punish(r, r, good, { fine: l.fine, key: l.key }, l.on.verb[0], home);
  }
  return true;
}

// ---- strays: a ban on letting beasts loose is kept in silence, so the log has to ask -------------------------------
/** The hook of every block: sentences being served, and then the log. */
const slot = (town, h) => { serve(town, h); dealings.slot(town, h); places.slot(town, h); habits.slot(town, h); kept(town, h); };
/** Early each morning, for the log alone: who would have turned beasts out but for a law, and fed them another week instead? Asked once a week. */
function kept(town, h) {
  const B = town.book; if (h !== 1 || !town.rec.on || !B.any('release')) return; const bits = B.bits, stamp = town.stamp, told = (town.notes.kept ??= new Map()), week = (town.day / 7) | 0; town.stamp = ++town.serial;
  for (const g of town.lives) if (B.near('release', g)) for (const r of town.R) {
    const G = town.G[g], n = r.stock[g], q = G.hunts ? n - 1 : n, k = r.id * town.NG + g; if (q < 1 || told.get(k) === week) continue;
    /** What turning them out is worth, as letGo() in people.js reckons it. */
    const gain = () => {
      const keep = town.V(r, g) - town.feed(g) * 14 + (g === r.fond ? r.fondness : 0), a = town.way('release', r, g, q, town.street[g], 0).a, hold = town.book.near('hold', g) ? town.holdCost(r, g, n) - town.holdCost(r, g, n - q) : 0;
      return town.herd(r, g) > 0 ? -1e3 : (G.food ? -Math.max(G.base, keep) : -keep) * q + a.money + a.push - a.penalty + hold; };
    B.bits = 0; const now = gain(); if (now > 0) continue;
    const laws = town.because({ r, act: 'keep', good: g, per: 'once', choice: now, value: 0, bits: B.bits, key: (x) => x > 0, again: gain, worth: () => now, tell: () => 'release', lapsed: false });
    if (laws.length) { told.set(k, week); town.tellWhy(r, 'keep', g, laws, 'once'); }
  }
  B.bits = bits; town.stamp = stamp;
}

/** Sentences, habits and whereabouts, all of which have something to say about every act. */
const term = (town, r, act, good, h, place) => {
  dealings.term(town); const a = both(serving(town, r, act, good, h, place), habits.term(town, r, act, good, h, place), town.book); return both(a, places.term(town, r, act, h), town.book); };
const both = (a, b, B) => { if (a === null || b === null) return a ?? b; B.bits |= 1 << a.bit; return { gain: a.gain + b.gain, pen: a.pen + b.pen, bit: b.bit }; };
const did = (town, r, verb, good, qty, ctx) => { sentenced(town, r, verb); habits.did(town, r, verb, ctx.place); places.did(town, r, verb, ctx.place); dealings.did(town, r, verb, good, qty, ctx); };

/**
 * The hooks. null means no feature needs it, so a caller writes `if (H.term !== null) ...` and pays one comparison.
 * `town` is always the Town, `r` a resident or stranger, `good` a number, `place` a place code from laws.js where().
 */
export const H = {
  found,              // (town)  after founding
  dawn: dealings.dawn,         // (town)  in dawn(), after the book's newDay()
  slot,               // (town, h)  first thing in stepSlot(), after dawn
  term,               // (town, r, act, good, slot, place) -> null | { gain, pen, bit }  in put() of choose(). gain is added to the act, pen to what is feared; set B.bits |= 1 << bit
  did,                // (town, r, verb, good, qty, ctx)  end of commit(), also when no law mentions the verb. ctx: { label, price, slot, place, covert, payer }
  eye: null,          // (book, l, who, brain, slot, place) -> number  in breach() of laws.js: times the flat odds of being seen. sim/constable.js
  price: dealings.price,   // (town, who, good, ask) -> ask  before deal() describes a sale, in rentDay(), and for a wage (good 0)
  other: dealings.other,   // (town, verb, a, b)  a did it, b is the second person: take(), supper(), hiring, rentDay()
  sentence,           // (town, r, payer, law, step) -> bool  in punish(), before the fine. law from B.law(a.key); true: handled, take no fine
  scope,              // (l, who, ctx) -> bool  called by laws.js alone, for laws whose exceptions are a list
  call,               // (town, r, errand) -> errand  in callOn(), for each person due, after everyone has prepared and before anyone is inspected. Only when B.shared is not null
  dread,              // (book, l, who, brain) -> coins  in sting() of laws.js: what the penalty of a law with `pen` is worth avoiding
  duty,               // (town, l) -> bool  first thing in settleDuty(). true: it has found and fined whoever is short
};
