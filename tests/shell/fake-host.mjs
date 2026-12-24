// A stand-in for the simulation worker, built on the hand-made fixtures. It keeps the promises of CONTRACTS section 9 that the controller relies on:
// a town rebuilt from the same sheets gives the same hashes, monday follows the last seal, and the last of `of` weeks is over.
import { about, endingOf, startOfTerm, weekResult } from '../fixtures/week.mjs';
import { monday, readings } from '../fixtures/readings.mjs';
const sum = (s) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h.toString(16); };

export function fakeHost({ of = 5, salt = '', gate = null, overAt = of } = {}) {
  const hears = new Set(), calls = []; let sheets = [], code = 0, fail = {};
  /** The same real week again and again, with ids and days of its own each time, as the log of a term has them. */
  const week = (sheet) => { sheets.push(structuredClone(sheet)); const n = sheets.length, ids = (n - 1) * 1e6, days = (n - 1) * 7;
    const later = (x) => { if (Array.isArray(x)) return x.map(later); if (typeof x === 'string') return x.replace(/^E(\d+)$/, (_, i) => `E${+i + ids}`).replace(/^([A-Z]+):1:/, `$1:${n}:`);
      if (!x || typeof x !== 'object' || ArrayBuffer.isView(x)) return x; const o = {}; for (const [k, v] of Object.entries(x)) o[k] = k === 'id' && Number.isInteger(v) && !('text' in x) ? v + ids : k === 'd' || k === 'day' ? (Array.isArray(v) ? v.map((y) => y + days) : Number.isInteger(v) ? v + days : later(v)) : later(v); return o; };
    const w = weekResult(), play = w.play; if (n > 1) { w.log.events = later(w.log.events); w.stops = later(w.stops); play.firstDay += days; w.days = w.days?.map?.((d) => d + days) ?? w.days; }
    w.week = w.log.week = n; w.hash = sum(`${code}${salt}${JSON.stringify(sheets)}`); w.over = n >= overAt ? endingOf() : null; return w; };
  const OPS = {
    boot: ({ code: c, history = [] }) => { code = c; sheets = []; return { ...startOfTerm(), simVersion: `fake${salt}`, weeks: history.map((h) => week(h.sheet)) }; },
    monday: () => ({ ...monday(), week: sheets.length + 1, of }), seal: ({ sheet }) => week(sheet), about: ({ who }) => about(who), letters: () => [], patches: () => [{ stop: 'W1S1', text: 'Nobody may let a rat go.', was: 13, now: 0,
      sheet: readings().most.sheet }], ending: () => endingOf(), resign: () => endingOf('resigned'), warm: () => null, history: () => null,
    read: ({ text }) => { const r = readings(), key = /nice/.test(text) ? 'wish' : /shilling$/.test(text) ? 'change' : text ? 'law' : 'nothing'; const v = { ...r[key], typed: text }; if (v.sheet) v.sheet = { ...v.sheet, typed: text }; return v; },
    rules: ({ rules, changes, text, via }) => ({ ...(changes.length ? readings().change : readings().law), did: [], typed: text, source: via, sheet: { typed: text, toWit: null, rules, changes, via, keepBoth: false } }) };
  // the sentence-builder and the answer of live Claude: one word changed, one reading of his own
  OPS.choices = ({ rule, slot }) => [{ value: rule.act, text: slot, tile: 'law', ok: true, on: true }, { value: 'sell', text: 'sell', tile: 'tag', ok: true }];
  OPS.change = ({ rule, slot, value }) => { const r = { ...rule, [slot]: value }; return { rule: r, moved: [], reading: OPS.rules({ rules: [r], changes: [], text: '', via: 'builder' }) }; };
  OPS.take = ({ text }) => ({ ...readings().law, typed: text, source: 'claude', sheet: { ...readings().law.sheet, typed: text, via: 'claude' } });
  return { calls, mode: 'fake', fail: (op, times = 1) => { fail[op] = times; }, push: (m) => hears.forEach((fn) => fn(m)), on: (fn) => { hears.add(fn); return () => hears.delete(fn); }, restarts: 0, restart() { this.restarts++; }, dispose() {},
    async send(op, args = {}) {
      calls.push({ op, args: structuredClone(args) }); if (gate) await gate(op, args); else await null;
      if (fail[op] > 0) { fail[op]--; throw new Error(`${op} broke`); }
      if (!OPS[op]) throw new Error(`unknown op: ${op}`); return OPS[op](args);
    } };
}
/** localStorage, in a Map. */
export function fakeStore(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, map: m };
}
