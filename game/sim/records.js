// The one log of everything that happens in the town (CONTRACTS.md, section 7). The simulation writes it through town.rec.
// createRecords() is the real recorder, nullRecorder() the one that does nothing (forks, balance runs), and createLog() reads
// what either wrote, in the worker, on the page and in Node. Nothing here draws a random number or writes to the town.
//
// HOW TO CALL IT
//   rec.release({ who, good, n, spot, home })   Day and slot are stamped from town.day and town.slot. Pass d or s to override them.
//   rec.when('dawn') at the top of dawn(), rec.when() at its end.   In between, slot 0 is stamped 3; an hour set for one deal is kept.
//   rec.when('dusk') before endWeek(), rec.when() after it.         In between, slot 0 of a day is stamped as slot 11 of the day before.
//   if (rec.on) ...                             Around anything that costs work only to describe.
//   rec.listen(hear)                            hear(kind, fields, ref, d, s) after every write: the fields as the log keeps them, and
//                                               the day and slot they were stamped with. Where records add up, fields is what this call
//                                               added.
//                                               One listener at a time: sim/playback.js, during the week. rec.listen(null) ends it.
//   rec.set(id, { backDay, backSlot })          Completes an event later in the same week. After the week has been read it returns 0.
// A call returns the event's id (its ref is 'E' + id), or the whole ref of a table row ('SALE:4:1200'). 0: nothing was written.
// Goods may be names or the engine's numbers. The engine's own stranger ids (-10 and below) become 203 to 262.
// Laws are LawRecord ids ('L3'), acts are ACTIONS names, spots are numbers.
//
// LAW carries `do`, the kinds of rule in it (['bounty']). Give it with every start and amend. A repeal, or any other change that leaves it
// out, takes what the law last had, so the record of an ending still says what ended.
//
// SOME KINDS ADD UP, so call them at every movement, however small:
//   TREASURY  one event for each slot, reason and law. `who` is kept while only one person is behind it, then becomes null.
//             A call with `balance` is the dawn balance and stands alone.
//   TRUST     a change of 1 or more is an event of its own. Smaller ones make one event a day for each reason and law, with who -1.
//   LOSS LARDER INCOME SOURCE MAKE STOCK   one record a day for each key in MERGE below.
//             SOURCE counts by the day, so "since the law began" is a sum from that day on.
// LEDGER, END and a TRUST with `new` belong to the week that has just ended, and are stamped so even without when('dusk').
import { SPOTS } from './data.js';
import { ROSTER } from '../data/roster.js';

// Events: plain objects. The fields are those of section 7.3. @ marks a person, a list of people, or a list of { who, ... }.
const EVENTS = {
  LAW: 'law op do typed toWit oldText newText fine amounts supplied endDay', DRAFT: 'goods spots hours amounts typed',
  WHY: 'who@ act good law change instead gain per joint first scheme', IDEA: 'scheme act good who@ from@ nth law',
  LEDGER: 'who@ law sum total', TREASURY: 'balance sum why law who@', CLAIM: 'who@ law good n act paid owed place',
  RELEASE: 'who@ good n spot home', LOOSE: 'good n when law', TRUST: 'who@ old new delta why law other@', STREET: 'home street number next',
  PETITION: 'who@ problem asks other@ good answeredBy', SOURCE: 'who@ good born caught bought stolen',
  HOUSE: 'home folk beds owner@ ask empty shut why burnt who@ roofless', JOB: 'firm who@ op why staff wage startSlot daysWorked',
  FIRM: 'firm op paper@ purse@ fee spot from staff', RENT: 'home landlord@ payer@ form asked paid owed',
  MOVE: 'who@ from to fromSpot toSpot cost already@', OFFENCE: 'who@ law act good seen',
  FINE: 'who@ law act good sum paid spot by@ payer@ days', PATROL: 'spot checked', INSPECT: 'home who@ law items passed',
  REPORT: 'who@ about@ act law paid true', LEND: 'from@ to@ good n outSlot backDay backSlot', ITEM: 'item good holders@',
  SWAP: 'a@ b@ gaveGood gaveN gotGood gotN spot covert law', QUEUE: 'firm spot order@ turnedAway@',
  SHIP: 'cargo price sold buyers@ soldOutSlot', LANDING: 'who@ good n declared due law', MAKE: 'firm good n unitCost',
  TAX: 'who@ law good n sum', WOKEN: 'who@ home firm', LICENCE: 'who@ law price left', TRADE: 'who@ from to law',
  THEFT: 'who@ owner@ good n back', GIFT: 'from@ to@ good n', SAW: 'who@ about@ act law forgone', BOND: 'a@ b@ now turned why',
  LOAN: 'lender@ sum law', END: 'how week breadDays trust purse', BOAT: 'who@ order slot arrangedDay',
  RERUN: 'law who@ street measure with without' };

// Tables: bulky facts in columns. word: a string or null, stored as a number into a list. who: a person, -9 if none.
// slot and spot: -1 if none. The others are numbers, 0 if none. true and false are kept as 1 and 0.
const TABLES = {
  SUPPER: 'who:who ate:u8 good:word from:word giver:who nights:u16', MONEY: 'who:who coins:f32', HOLD: 'who:who good:word n:f32',
  LOSS: 'good:word n:f32 why:word', LARDER: 'food:word made:f32 landed:f32 eaten:f32 handed:f32',
  SALE: 'slot:i8 seller:who buyer:who made:word named:word n:f32 price:f32 spot:i8 covert:u8 law:word',
  PRICE: 'seller:who made:word named:word price:f32', STOCK: 'firm:u8 good:word open:f32 close:f32 soldOutSlot:i8',
  HOURS: 'firm:u8 mask:u16 usual:u16', INCOME: 'who:who source:word sum:f32',
  VISIT: 'who:who firm:u8 slot:i8 fromSpot:i8', SLEEP: 'who:who slot:i8 spot:i8' };
const ARRAYS = { who: Int16Array, u8: Uint8Array, i8: Int8Array, u16: Uint16Array, f32: Float32Array };
const EMPTY = { who: -9, i8: -1, word: null, u8: 0, u16: 0, f32: 0 };
const split = (s) => s.split(' ');
const COLUMNS = Object.fromEntries(Object.entries(TABLES).map(([k, s]) => {
  const cols = split(s).map((c) => c.split(':'));
  return [k, [['d', 'u16'], ...(cols.some(([f]) => f === 'slot') ? [] : [['s', 'u8']]), ...cols]]; }));

/** Every kind and its fields. Tests use it; nothing in play needs it. */
export const FIELDS = { ...Object.fromEntries(Object.entries(EVENTS).map(([k, s]) => [k, split(s.replaceAll('@', ''))])),
  ...Object.fromEntries(Object.entries(TABLES).map(([k, s]) => [k, split(s).map((c) => c.split(':')[0])])) };
const KINDS = Object.keys(FIELDS);
const marked = (specs, mark) => Object.entries(specs)
  .map(([k, s]) => [k, split(s).filter((c) => c.endsWith(mark)).map((c) => c.slice(0, -mark.length))]);
const PEOPLE = Object.fromEntries([...marked(EVENTS, '@'), ...marked(TABLES, ':who')]);

// key: what makes two calls of one day the same record. add: fields that add up. Any other field takes its latest value.
const MERGE = {
  LOSS: { key: ['good', 'why'], add: ['n'] }, LARDER: { key: ['food'], add: ['made', 'landed', 'eaten', 'handed'] },
  INCOME: { key: ['who', 'source'], add: ['sum'] }, SOURCE: { key: ['who', 'good'], add: ['born', 'caught', 'bought', 'stolen'] },
  MAKE: { key: ['firm', 'good'], add: ['n'] }, STOCK: { key: ['firm', 'good'], add: [] } };
const FLOW = { key: ['s', 'why', 'law'], add: ['sum'] }, MOOD = { key: ['why', 'law'], add: ['delta'] };

const GOODS = new Set(['good', 'made', 'named', 'food', 'gaveGood', 'gotGood']);
const person = (x) => {
  if (typeof x === 'number') return x <= -10 ? 203 + ((-10 - x) % 60) : x < -2 ? -9 : x;       // -3 is the engine's "any customer"
  return Array.isArray(x) ? x.map((y) => (y && typeof y === 'object' ? { ...y, who: person(y.who) } : person(y))) : x; };

/** The recorder that does nothing. Same calls, no work, no memory. */
export function nullRecorder() {
  const rec = { on: false, when() {}, set: () => 0, listen() {}, week: (w) => ({ week: w, events: [], tables: {} }) };
  for (const k of KINDS) rec[k.toLowerCase()] = () => 0;
  return rec;
}

/**
 * base: the day week 1 starts on (term.base): 21 in a five-week town, 7 in a ten-week one.
 * strict: for tests. A field that section 7.3 does not list throws, so a slip in the port shows at once.
 */
export function createRecords(town, { base = 21, strict = false } = {}) {
  const weeks = new Map();                                  // week -> { events, tables, open: Map of records still adding up, read }
  const doing = new Map();                                  // law -> the kinds of rule it was last said to hold
  let nextId = 1, part = null, hear = null;
  const weekOf = (d) => Math.floor((d - base) / 7) + 1;
  const at = (w) => {
    let x = weeks.get(w); if (x) return x;
    weeks.set(w, x = { events: [], tables: {}, open: new Map(), read: false, packed: false });
    // Weeks well past are packed into typed arrays. The last two stay open: playback and reruns still write to them.
    for (const [v, y] of weeks) if (v < w - 1 && !y.packed) { y.tables = pack(y.tables); y.open.clear(); y.packed = true; }
    return x; };

  function stamp(k, f) {
    const d = f.d ?? town.day, s = f.s ?? f.slot ?? town.slot; if (f.d !== undefined || f.s !== undefined || town.slot !== 0) return [d, s];
    if (part === 'dawn') return [d, f.slot ?? 3];
    const ended = k === 'LEDGER' || k === 'END' || (k === 'TRUST' && f.new !== undefined);
    return part === 'dusk' || (ended && d % 7 === 0 && d > 0) ? [d - 1, f.slot ?? 11] : [d, s];
  }
  function clean(k, fields) {
    const f = {}, table = COLUMNS[k] !== undefined;
    for (const name in fields) {
      let v = fields[name]; if (v === undefined || name === 'd' || name === 's') continue;
      if (strict && !FIELDS[k].includes(name)) throw new Error(`records: ${k} has no field ${name}`);
      if (v && typeof v === 'object') v = structuredClone(v);                 // the town goes on changing its lists
      f[name] = GOODS.has(name) && typeof v === 'number' && !(k === 'LARDER' && name === 'made')
        ? (v > 0 ? town.names[v] ?? null : null)
        : PEOPLE[k].includes(name) ? person(v) : table && typeof v === 'boolean' ? Number(v) : v;
    }
    return f;
  }
  function write(k, fields) {
    const [d, s] = stamp(k, fields); let f = fields;
    if (k === 'PRICE' && 'good' in f) f = { seller: -2, made: f.good, named: f.good, price: f.price };      // what the ship pays
    f = clean(k, f);
    if (k === 'LAW') {
      if (f.do?.length) doing.set(f.law, f.do);
      else if (f.op === 'start' || f.op === 'amend') doing.delete(f.law);        // new rules nobody described: never the old ones
      else if (doing.has(f.law)) f.do = [...doing.get(f.law)]; }
    let m = MERGE[k], hour = s;
    if (k === 'TREASURY' && f.balance === undefined) m = FLOW;
    if (k === 'TRUST' && f.new === undefined) {
      if (!f.delta) return 0;
      if (Math.abs(f.delta) < 1) { m = MOOD; f.who = -1; delete f.other; hour = 11; } }
    const id = keep(k, f, m, d, s, hour); if (hear !== null) hear(k, f, COLUMNS[k] ? id : `E${id}`, d, hour);
    return id;
  }
  /** m: what makes two calls the same record, or nothing. */
  function keep(k, f, m, d, s, hour) {
    const w = weekOf(d), x = at(w); if (!m) return add(x, w, k, d, hour, f);
    const key = `${k}|${d}|${m.key.map((c) => (c === 's' ? s : f[c] ?? '')).join('|')}`, old = x.open.get(key);
    if (old === undefined) { const id = add(x, w, k, d, hour, f); x.open.set(key, COLUMNS[k] ? id : x.events.at(-1)); return id; }
    if (COLUMNS[k]) {
      const t = x.tables[k], row = Number(old.slice(old.lastIndexOf(':') + 1));
      for (const c in f) if (!m.key.includes(c) && t.col[c]) t.col[c][row] = m.add.includes(c) ? t.col[c][row] + f[c] : f[c];
      return old; }
    if (m === FLOW && old.who !== f.who) f.who = null;
    for (const c in f) if (!m.key.includes(c)) old[c] = m.add.includes(c) ? (old[c] ?? 0) + f[c] : f[c];
    return old.id;
  }
  function add(x, w, k, d, s, f) {
    const cols = COLUMNS[k]; if (!cols) { const id = nextId++; x.events.push({ id, k, d, s, ...f }); return id; }
    if (x.packed) { x.tables = unpack(x.tables); x.packed = false; }
    const t = x.tables[k] ??= { n: 0, col: Object.fromEntries(cols.map(([c]) => [c, []])) };
    for (const [c, type] of cols) t.col[c].push(c === 'd' ? d : c === 's' || c === 'slot' ? s : f[c] ?? EMPTY[type]);
    return `${k}:${w}:${t.n++}`;
  }

  const rec = { on: true,
    when(name = null) { part = name; },
    listen(fn) { hear = fn; },
    set(id, fields) {
      for (const x of weeks.values()) {
        const e = !x.read && x.events.findLast((y) => y.id === id); if (e) { Object.assign(e, clean(e.k, fields)); return id; } }
      return 0; },
    /** A copy, always. Records written later (RERUN) are in the next copy; log.add() puts it in place of the first. */
    week(w) {
      const x = weeks.get(w); if (!x) return { week: w, events: [], tables: {} };
      x.read = true;
      return structuredClone({ week: w, events: x.events, tables: x.packed ? x.tables : pack(x.tables) }); } };
  for (const k of KINDS) rec[k.toLowerCase()] = (fields) => write(k, fields);
  return rec;
}

// ---- columns -------------------------------------------------------------------------------------------
// Packed Columns: { n: rows, d, s, <field>: array }. `n` is the number of rows, so the field n is stored as `amount`.
// A column of words is { of: [words], at: numbers into it }. Read them through log.get and log.ask, not by hand.
const stored = (c) => (c === 'n' ? 'amount' : c);
function pack(tables) {
  const out = {};
  for (const [k, t] of Object.entries(tables)) {
    const p = out[k] = { n: t.n };
    for (const [c, type] of COLUMNS[k]) {
      if (type !== 'word') { p[stored(c)] = ARRAYS[type].from(t.col[c]); continue; }
      const of = [...new Set(t.col[c])], index = new Map(of.map((v, i) => [v, i]));
      p[stored(c)] = { of, at: (of.length > 255 ? Uint16Array : Uint8Array).from(t.col[c], (v) => index.get(v)) }; } }
  return out;
}
const unpack = (tables) => Object.fromEntries(Object.entries(tables).map(([k, p]) => [k, { n: p.n,
  col: Object.fromEntries(COLUMNS[k].map(([c]) => [c, Array.from({ length: p.n }, (_, i) => cell(p, c, i))])) }]));
/** One cell. Plain arrays do as well, which the hand-made fixtures use. */
function cell(p, c, i) { const col = p[stored(c)]; return col === undefined ? undefined : col.of ? col.of[col.at[i]] : col[i]; }

// ---- reading -------------------------------------------------------------------------------------------
// A pair of numbers in `where` is a range, except in these fields, where it means "one of these two".
const IDS = new Set(['home', 'firm', 'spot', 'fromSpot', 'toSpot', 'next', 'item', 'id']);
const isId = (k, field) => IDS.has(field) || PEOPLE[k]?.includes(field)
  || ((k === 'MOVE' || k === 'FIRM') && (field === 'from' || field === 'to'));
const fits = (v, want, id) => {
  if (Array.isArray(v)) return v.some((x) => fits(x, want, id));                  // a list in the record: one of them is enough
  if (!Array.isArray(want)) return (v ?? null) === want;
  if (want.length === 2 && !id && typeof want[0] === 'number' && typeof want[1] === 'number') return v >= want[0] && v <= want[1];
  return want.includes(v ?? null); };
const inOrder = (a, b) => a.d - b.d || a.s - b.s || a.id - b.id;

/**
 * The log of a term. Give it slices from rec.week(), in any order. A slice of a week it already has replaces the old one.
 *
 * ask({ k, where, get, of }) is the only way to derive a figure:
 *   get    count, sum, distinct, first, last, max, min, nth (with n: 1 for the first). first, last and nth go by day, slot, id.
 *   where  equality, a list, or [from, to]. `week` works in every record, and `s` and `slot` are the same thing.
 *          A field that holds a list, such as LAW's `do` or HOUSE's `folk`, fits when anything in it does: { do: 'bounty' }.
 *   of     a field. Records that do not have it are passed over. first, last and nth without `of` give the record's ref.
 *   { get: 'minus' | 'plus' | 'over', a, b } on two queries, and the fixed facts:
 *   { get: 'person', where: { who }, of: 'name' }, { get: 'place', where: { spot }, of: 'name' },
 *   { get: 'term', where: { d }, of: 'week' },
 *   { get: 'law', where: { law }, of } with of: text (as it stands, or last stood), start, end, or any field of LAW, latest first.
 * Without `of`, person and place give back the id, for a fill whose value is an id.
 * Nothing found: count, sum and distinct give 0, all else null.
 */
export function createLog(slices = []) {
  const weeks = new Map(); let sorted = [], byId = new Map();
  const add = (slice) => {
    const kinds = new Map();
    for (const e of slice.events) { const l = kinds.get(e.k); if (l) l.push(e); else kinds.set(e.k, [e]); }
    for (const e of weeks.get(slice.week)?.events ?? []) byId.delete(e.id);
    for (const e of slice.events) byId.set(e.id, e);
    weeks.set(slice.week, { week: slice.week, events: slice.events, tables: slice.tables, kinds });
    sorted = [...weeks.values()].sort((a, b) => a.week - b.week); };
  slices.forEach(add);

  const row = (p, k, week, i) => {
    const r = { k, ref: `${k}:${week}:${i}`, id: i }; for (const [c] of COLUMNS[k]) r[c] = cell(p, c, i);
    r.s ??= r.slot ?? 0; return r; };
  /** The records that fit, as { d, s, id, v }: v is the field asked for, or the ref. Table rows are not built unless needed. */
  function find({ k, where = {}, of }) {
    const out = [], tests = Object.entries(where).map(([c, want]) => [c, want, isId(k, c)]), table = COLUMNS[k];
    for (const x of sorted) {
      const p = table && x.tables[k], list = table ? null : x.kinds.get(k); if (!p && !list) continue;
      const time = (c) => c === 's' || c === 'slot', hour = p && (p.slot ? 'slot' : 's');
      const value = p ? (i, c) => (c === 'week' ? x.week : c === 'id' ? i : time(c) ? cell(p, hour, i) ?? 0 : cell(p, c, i))
        : (i, c) => (c === 'week' && k !== 'END' ? x.week : c === 'slot' ? list[i].slot ?? list[i].s : list[i][c]);
      for (let i = 0, n = p ? p.n : list.length; i < n; i++) {
        if (!tests.every(([c, want, id]) => fits(value(i, c), want, id))) continue;
        const ref = p ? `${k}:${x.week}:${i}` : `E${list[i].id}`, v = of === undefined ? ref : value(i, of);
        if (v !== undefined) out.push({ d: value(i, 'd'), s: p ? value(i, 's') : list[i].s, id: p ? i : list[i].id, v }); } }
    return out;
  }
  const FIXED = {
    person: ({ who }, of) => (of ? ROSTER[who]?.[of] ?? null : who),
    place: ({ spot }, of) => (of ? SPOTS[spot]?.[of] ?? null : spot),
    term: ({ d }, of) => {
      const x = sorted.find((y) => y.events.length); if (!x) return null;
      const base = Math.floor(x.events[0].d / 7) * 7 - (x.week - 1) * 7;
      return of === 'base' ? base : of === 'week' && d !== undefined ? Math.floor((d - base) / 7) + 1 : null; },
    law: ({ law }, of) => {
      const all = sorted.flatMap((x) => x.kinds.get('LAW') ?? []).filter((y) => y.law === law).sort(inOrder), e = all.at(-1);
      if (!e) return null;
      if (of === 'text') return e.newText || e.oldText || e.typed;
      if (of === 'start') return all.find((y) => y.op === 'start')?.d ?? null;
      if (of === 'end') return e.op === 'repeal' || e.op === 'expire' ? e.d : null;
      return all.findLast((y) => y[of] !== undefined && y[of] !== null)?.[of] ?? null; } };

  function ask(q) {
    if (FIXED[q.get]) return FIXED[q.get](q.where ?? {}, q.of);
    if (q.get === 'minus' || q.get === 'plus' || q.get === 'over') {
      const a = ask(q.a), b = ask(q.b); if (typeof a !== 'number' || typeof b !== 'number') return null;
      return q.get === 'minus' ? a - b : q.get === 'plus' ? a + b : b ? a / b : null; }
    const all = find(q);
    if (q.get === 'count') return all.length;
    if (q.get === 'last') return all.sort(inOrder).at(-1)?.v ?? null;
    if (q.get === 'first' || q.get === 'nth') return all.sort(inOrder)[q.get === 'nth' ? q.n - 1 : 0]?.v ?? null;
    const values = all.map((x) => x.v).filter((v) => v !== null);
    if (q.get === 'distinct') return new Set(values).size;
    if (q.get === 'sum') return values.reduce((a, v) => a + v, 0);
    if (!values.length) return null;
    if (q.get === 'max') return values.reduce((a, v) => (v > a ? v : a));
    return q.get === 'min' ? values.reduce((a, v) => (v < a ? v : a)) : null;
  }

  /** An event, or a table row as an object with the same id k d s, and its ref. */
  function get(ref) {
    if (ref[0] === 'E' && !ref.includes(':')) return byId.get(Number(ref.slice(1))) ?? null;
    const [k, w, i] = ref.split(':'), p = COLUMNS[k] && weeks.get(Number(w))?.tables[k];
    return p && Number(i) < p.n ? row(p, k, Number(w), Number(i)) : null; }

  return { add, ask, get,
    /** Every record that fits, whole, by day, slot and id. where: as in ask(). Table rows come as log.get() gives them. */
    list: (k, where) => find({ k, where }).sort(inOrder).map((x) => get(x.v)),
    /** ledger: what each law has moved for them in all. made and lost: the same, added up. items: what they had a part in, in order. */
    person(id) {
      const ledger = {}; let made = 0, lost = 0; const items = [];
      const all = sorted.flatMap((x) => x.events).sort(inOrder);
      for (const e of all) {
        if (e.k === 'LEDGER') { if (e.who === id) ledger[e.law] = e.total; continue; }
        if (e.k === 'TREASURY' || e.k === 'STREET') continue;
        const has = (v) => v === id || (Array.isArray(v) && v.some((y) => y === id || y?.who === id));
        if (PEOPLE[e.k]?.some((c) => has(e[c]))) items.push(e); }
      for (const v of Object.values(ledger)) if (v > 0) made += v; else lost -= v;
      return { ledger, made, lost, items }; } };
}
