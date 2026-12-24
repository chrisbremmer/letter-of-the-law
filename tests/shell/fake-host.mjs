// A stand-in for the simulation worker, built on the hand-made fixtures. It keeps the promises of CONTRACTS section 9 that the controller relies on:
// a town rebuilt from the same sheets gives the same hashes, monday follows the last seal, and the last of `of` weeks is over.
import { about, endingOf, startOfTerm, weekResult } from '../fixtures/week.mjs';
import { monday, readings } from '../fixtures/readings.mjs';
const sum = (s) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h.toString(16); };

export function fakeHost({ of = 5, salt = '', gate = null, overAt = of } = {}) {
  const hears = new Set(), calls = []; let sheets = [], code = 0, fail = {};
  const week = (sheet) => { sheets.push(structuredClone(sheet)); const w = weekResult(), n = sheets.length, shift = (n - 1) * 1000;
    w.log.events.forEach((e) => { e.id += shift; }); w.week = w.log.week = n; w.hash = sum(`${code}${salt}${JSON.stringify(sheets)}`); w.over = n >= overAt ? endingOf() : null;
    w.stops.forEach((s) => { for (const c of Object.values(s.card)) if (c?.refs) c.refs = c.refs.map((x) => x.replace(/^E(\d+)$/, (_, i) => `E${+i + shift}`)); }); return w; };
  const OPS = {
    boot: ({ code: c, history = [] }) => { code = c; sheets = []; return { ...startOfTerm(), simVersion: `fake${salt}`, weeks: history.map((h) => week(h.sheet)) }; },
    monday: () => ({ ...monday(), week: sheets.length + 1, of }), seal: ({ sheet }) => week(sheet), about: ({ who }) => about(who), letters: () => [], patches: () => [{ stop: 'S1', text: 'Nobody may let a rat go.', was: 13, now: 0,
      sheet: readings().most.sheet }], ending: () => endingOf(), resign: () => endingOf('resigned'), warm: () => null, history: () => null,
    read: ({ text }) => { const r = readings(), key = /nice/.test(text) ? 'wish' : /shilling$/.test(text) ? 'change' : text ? 'law' : 'nothing'; const v = { ...r[key], typed: text }; if (v.sheet) v.sheet = { ...v.sheet, typed: text }; return v; },
    rules: ({ rules, changes, text, via }) => ({ ...(changes.length ? readings().change : readings().law), did: [], typed: text, source: via, sheet: { typed: text, toWit: null, rules, changes, via, keepBoth: false } }) };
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
