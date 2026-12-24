// What the simulation can do that the plain laws of laws.js cannot, and the hooks through which it does it.
// sim/engine.js and its siblings call H at fixed points; laws.js calls H.scope; the clerk asks runs() before it offers a rule.
// No good, trade or place is named here: a feature reads the law, never a list of cases.
import { needs } from '../clerk/rules.js';

/**
 * Features that have passed the four proofs of lab/clerk/ENGINE.md in the real engine: code -> (rule) => can this rule's use of it run?
 * A feature may be built for one case only, so each entry judges the whole rule. Add a line here last, after its test passes.
 */
const BUILT = {};
/** Codes of the features built, for the prompt and the builder. */
export const HAVE = Object.freeze(Object.keys(BUILT));
/** Would this rule do in the town what it says on paper? missing: the feature codes it still lacks. */
export const runs = (rule) => { const missing = needs(rule).filter((f) => !(BUILT[f] && BUILT[f](rule))); return { ok: !missing.length, missing }; };

// ---- scope: exceptions that name things, hours and places, and what people are to each other ----------------
const ROLES = {
  employer: (t, r) => r.firm >= 0 && t.F[r.firm].staff.length > 0,
  shopkeeper: (t, r) => r.firm >= 0 && !!t.F[r.firm].retail,
  worker: (t, r) => r.job >= 0,
  tenant: (t, r) => r.house >= 0 && t.H[r.house].owner >= 0 && t.H[r.house].owner !== r.id,
  owner: (t, r) => r.lets > 0,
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

/**
 * The hooks. null means no feature needs it, so a caller writes `if (H.term !== null) ...` and pays one comparison.
 * `town` is always the Town, `r` a resident or stranger, `good` a number, `place` a place code from laws.js where().
 */
export const H = {
  found: null,        // (town)  after founding
  dawn: null,         // (town)  in dawn(), after the book's newDay()
  slot: null,         // (town, h)  first thing in stepSlot(), after dawn
  term: null,         // (town, r, act, good, slot, place) -> null | { gain, pen, bit }  in put() of choose(). gain is added to the act, pen to what is feared; set B.bits |= 1 << bit
  did: null,          // (town, r, verb, good, qty, ctx)  end of commit(), also when no law mentions the verb. ctx: { label, price, slot, place, covert, payer }
  price: null,        // (town, who, good, ask) -> ask  before deal() describes a sale, in rentDay(), and for a wage (good 0)
  other: null,        // (town, verb, a, b)  a did it, b is the second person: take(), supper(), hiring, rentDay()
  sentence: null,     // (town, r, payer, law, step) -> bool  in punish(), before the fine. law from B.law(a.key); true: handled, take no fine
  scope,              // (l, who, ctx) -> bool  called by laws.js alone, for laws whose exceptions are a list
  call,               // (town, r, errand) -> errand  in callOn(), for each person due, after everyone has prepared and before anyone is inspected. Only when B.shared is not null
  duty: null,         // (town, l) -> bool  first thing in settleDuty(). true: it has found and fined whoever is short
};
