// A real week, from the engine: town 1234, week 1, sealed with the third ticket, "Stop paying. Every house must keep a cat." See make.mjs.
// Every call gives fresh objects, because the worker transfers `play` and callers may change what they get.
// Do not write its numbers or event ids into a test: they change whenever the simulation does. Work them out from the log.
import { ROSTER } from '../../game/data/roster.js';
import { real } from './real.mjs';
const copy = (x) => structuredClone(x);

export const NAMES = ROSTER.slice(0, 12).map((r) => r.name);
export const weekResult = () => copy(real.week);
export const logSlice = () => copy(real.week.log);
export const playRecord = () => copy(real.week.play);
export const stops = () => copy(real.week.stops);
/** The inherited bounty, struck out this Monday. */
export const lawRecord = () => copy(real.week.book.find((l) => l.id === 'L0'));

// ---- the messages around the week -------------------------------------------------------------------------------------
/** What `boot` answers: three prologue weeks of log, and no weeks played. */
export const startOfTerm = () => copy(real.start);
export const facts = () => copy(real.monday.facts);
export const countersNow = () => copy(real.monday.counters);
export const about = (who = 0) => { if (!real.about[who]) throw new Error(`about: nobody lives here as ${who}`); return copy(real.about[who]); };
/** A real end of a real term. how: survived, bankrupt or resigned. */
export const endingOf = (how = 'survived') => { if (!real.endings[how]) throw new Error(`endingOf: no term was played to “${how}”`); return copy(real.endings[how]); };

/** Not a fixture but a tool: a Claim (CONTRACTS 8.1) with words of the caller's own. Each fill is [text, as, value, query]. */
export const claim = (line, text, fills = {}, refs = [], when = []) => ({
  line, text, when, refs, fills: Object.fromEntries(Object.entries(fills).map(([k, [t, as, value, q]]) => [k, { text: t, as, value, q }])) });
