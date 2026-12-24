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
// SENTENCE is every punishment but a plain fine, which is FINE; a fine paid in goods is both. kind: fine warn jail seize banish shame
// labour close dismiss. It says what was imposed. Whoever got it is shown serving it by sim/playback.js, from the resident's own state.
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
//
// QUEUE is called once a day for each shop, and kept as one record for each two hours in which somebody waited there: see queue().
//
// THREE THINGS NOBODY CALLS, because the recorder sees them for itself (it reads the town, and never writes to it):
//   LARDER.used      what the ovens and the other kitchens took to make what MAKE says they made.
//   INCOME shopping  what somebody paid for their own basket that day, taken out of `cost`. A SALE always stands beside it. Dealing stays
//                    `cost`: ingredients, goods bought to sell on, smuggled loads, rent, and whatever was swapped.
//   ITEM             the same bucket, from hand to hand: see tokens() below.
// VISIT and SLEEP are written by sim/playback.js, for the weeks it plays. RERUN: rerun(), at the end of this file, for sim/term.js.
// LEDGER, END and a TRUST with `new` belong to the week that has just ended, and are stamped so even without when('dusk').
import { SPOTS, AX } from './data.js';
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
  SHIP: 'cargo good brought price sold buyers@ soldOutSlot', LANDING: 'who@ good n declared due law', MAKE: 'firm good n unitCost',
  TAX: 'who@ law good n sum', WOKEN: 'who@ home firm', LICENCE: 'who@ law price left', TRADE: 'who@ from to law',
  THEFT: 'who@ owner@ good n back', GIFT: 'from@ to@ good n', SAW: 'who@ about@ act law forgone', BOND: 'a@ b@ now turned why',
  LOAN: 'lender@ sum law', END: 'how week breadDays trust purse', BOAT: 'who@ order slot arrangedDay',
  SENTENCE: 'who@ law act good kind n worth spot by@ payer@', RERUN: 'law who@ street measure with without' };

// Tables: bulky facts in columns. word: a string or null, stored as a number into a list. who: a person, -9 if none.
// slot and spot: -1 if none. The others are numbers, 0 if none. true and false are kept as 1 and 0.
const TABLES = {
  SUPPER: 'who:who ate:u8 good:word from:word giver:who nights:u16', MONEY: 'who:who coins:f32', HOLD: 'who:who good:word n:f32',
  LOSS: 'good:word n:f32 why:word', LARDER: 'food:word made:f32 landed:f32 eaten:f32 handed:f32 used:f32',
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
  LOSS: { key: ['good', 'why'], add: ['n'] }, LARDER: { key: ['food'], add: ['made', 'landed', 'eaten', 'handed', 'used'] },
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
  let nextId = 1, part = null, hear = null, bill = null, counters = { d: -1, sales: [] };        // counters: what the shops sold today
  const served = new WeakMap();                                              // how many customers of a counter have been written down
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
    const [d, s] = stamp(k, fields); let f = fields; if (items !== null) items.look(k, f, d, s);
    if (k === 'PRICE' && 'good' in f) f = { seller: -2, made: f.good, named: f.good, price: f.price };      // what the ship pays
    f = clean(k, f);
    if (k === 'LAW') {
      if (f.do?.length) doing.set(f.law, f.do);
      else if (f.op === 'start' || f.op === 'amend') doing.delete(f.law);        // new rules nobody described: never the old ones
      else if (doing.has(f.law)) f.do = [...doing.get(f.law)]; }
    if (k === 'SHIP' && f.good === undefined) {                                // no query can look into a cargo
      const [good, brought] = Object.entries(f.cargo ?? {})[0] ?? []; if (good !== undefined) Object.assign(f, { good, brought }); }
    if (k === 'SALE') { bill = basket(f) ? { who: f.buyer, sum: -f.n * f.price } : null;
      counter(d, s, f.seller, f.buyer, f.made, f.n); }
    if (k === 'SWAP') counter(d, s, f.a, f.b, f.gaveGood, f.gaveN);
    if (k === 'INCOME') {
      if (f.source === 'cost' && bill !== null && bill.who === f.who && bill.sum === f.sum) f.source = 'shopping';
      if (f.sum < 0) bill = null; }
    let m = MERGE[k], hour = s;
    if (k === 'TREASURY' && f.balance === undefined) m = FLOW;
    if (k === 'TRUST' && f.new === undefined) {
      if (!f.delta) return 0;
      if (Math.abs(f.delta) < 1) { m = MOOD; f.who = -1; delete f.other; hour = 11; } }
    const id = keep(k, f, m, d, s, hour); if (hear !== null) hear(k, f, COLUMNS[k] ? id : `E${id}`, d, hour);
    if (k === 'MAKE') kitchen(f);
    if (items !== null) items.moved(k, f, id, d, hour);
    return id;
  }
  /** Bought by day, for themselves. The town deals in ingredients at dawn, and what is bought to be sold on is no shopping. */
  function basket({ buyer, made }) {
    const a = town.R?.[buyer]?.act; return part !== 'dawn' && buyer >= 0 && made !== 'lodging' && a !== AX.resell && a !== AX.nightrun; }
  /** What went into the oven, by the recipe that was used. */
  function kitchen({ firm, good, n }) {
    const way = town.F?.[firm]?.mine.find((c) => town.names[c.out] === good); if (!way) return;
    for (const [i, k] of way.ins) if (town.G[i].food) write('LARDER', { food: i, used: n * k }); }
  /**
   * Which counter was it? A SALE names the owner, and one owner may have two shops in one street, or a shop in somebody else's name. But the
   * town counts the customers of each counter, so it is the one that has just served one more.
   */
  function counter(d, s, seller, buyer, made, n) {
    if (part === 'dawn' || !(seller >= 0) || !town.offers) return;
    const o = town.offers.find((x) => x.f && x.served > (served.get(x) ?? 0) && town.names[x.g] === made && person(x.by.id) === seller);
    if (!o) return; served.set(o, o.served); if (counters.d !== d) counters = { d, sales: [] };
    counters.sales.push([s, { firm: o.f.id, buyer, n }]);
  }
  /**
   * The town tells a shop's whole day at midnight: who found no place at the counter, when first, and what they got in the end. The day's
   * sales say when that was. So each record is one line as it stood in two hours: those served, in that order, and then those who were not.
   * since is earlier than the hour only for who was turned away in the two hours before. Nobody knows where the others had been meanwhile.
   */
  function queue(fields) {
    const { firm, spot, order } = fields; if (!town.F?.[firm] || fields.s !== undefined) return write('QUEUE', fields);
    const came = new Map(order.map((x) => [person(x.who), x.since]));
    const sold = counters.d !== town.day ? [] : counters.sales.filter(([, x]) => x.firm === firm);
    const waited = (who, s) => came.get(who) === s - 1, hours = new Set(came.values()); let id = 0;
    for (const [s, x] of sold) if (waited(x.buyer, s)) hours.add(s);
    for (const s of [...hours].sort((a, b) => a - b)) {
      const line = new Map(), away = [...came.keys()].filter((who) => came.get(who) === s);
      for (const [at, x] of sold) if (at === s) { const y = line.get(x.buyer); if (y) y.got += x.n;
        else line.set(x.buyer, { who: x.buyer, since: waited(x.buyer, s) ? s - 1 : s, got: x.n }); }
      for (const who of away) line.set(who, { who, since: s, got: 0 });
      id = write('QUEUE', { firm, spot, order: [...line.values()], turnedAway: away, s }); }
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

  const items = town.book && town.R ? tokens(town, () => part === 'dawn', weekOf, (d, s, f) => {
    const id = write('ITEM', { ...f, d, s }); return at(weekOf(d)).events.findLast((e) => e.id === id); }) : null;
  const rec = { on: true,
    when(name = null) { part = name; },
    listen(fn) { hear = fn; },
    set(id, fields) {
      if (items !== null && fields.backDay !== undefined) items.back(id, fields.backDay, fields.backSlot);
      for (const x of weeks.values()) {
        const e = !x.read && x.events.findLast((y) => y.id === id); if (e) { Object.assign(e, clean(e.k, fields)); return id; } }
      return 0; },
    /** A copy, always. Records written later (RERUN) are in the next copy; log.add() puts it in place of the first. */
    week(w) {
      const x = weeks.get(w); if (!x) return { week: w, events: [], tables: {} };
      x.read = true;
      return structuredClone({ week: w, events: x.events, tables: x.packed ? x.tables : pack(x.tables) }); } };
  for (const k of KINDS) rec[k.toLowerCase()] = k === 'QUEUE' ? queue : (fields) => write(k, fields);
  return rec;
}

// ---- the same bucket (section 7.5) ----------------------------------------------------------------------
// Goods are counts in the town, so the log numbers some of them: only goods that a law in force names, and at most MOST in a week. A thing
// gets a number when it is lent, or sold to somebody who may sell it on: a friend in a private deal, a dealer, or anyone who has sold the
// like before. It goes with whoever is handed the good, the oldest first. What somebody eats, wears out or hands in is an unnumbered one
// for as long as they have one, so no chain ever says more than the counts do. One ITEM for each thing and week in which it moved, starting
// with the last holder of the week before.
// how: own (had it already), sale, swap, gift, loan, back, and gone, with who -9: used up or out of sight.
const MOST = 64, CIRCLE = 6, FOLK = 203;
function tokens(town, dawn, weekOf, open) {
  const live = [], bought = new Map(), lent = new Map(), sold = new Set(); let nextItem = 1, laws = null, names = new Set(), seen = -1;
  let week = null, used = 0;                                              // used: how many moved this week
  const { G, R } = town, number = new Map(town.names.map((x, i) => [x, i]));
  const named = (g) => {
    if (town.book.laws !== laws) { laws = town.book.laws;
      names = new Set(laws.filter((l) => l.i >= town.book.base && l.goodSet).flatMap((l) => [...l.goodSet])); }
    return names.has(g) && !G[g].coin && !G[g].service; };
  const local = (who) => who >= 0 && who < FOLK, stock = (who, g) => (local(who) ? R[who].stock[g] : 0);
  const mine = (who, g) => live.filter((t) => t.who === who && t.g === g);
  // A private deal is settled at dawn and stamped noon, so for that morning the log has the thing still where it was.
  const after = (t, d, s) => t.last !== null && (t.last.d > d || (t.last.d === d && t.last.s > s));
  const makes = (who, g) => town.F.some((f) => f.purse === who && f.mine.some((c) => c.out === g));

  function link(t, who, how, d, s) {
    if (after(t, d, s)) ({ d, s } = t.last);
    const w = weekOf(d), good = town.names[t.g]; if (w !== week) { week = w; used = 0; }
    if (t.week !== w) { t.week = w; used++; t.event = open(d, s, { item: t.item, good, holders: t.last ? [t.last] : [] }); }
    t.last = { who, d, s, how }; t.event.holders.push({ ...t.last }); t.who = who;
    if (!local(who)) live.splice(live.indexOf(t), 1); }
  /** Is there a number left? A thing that no law has named for a week makes way. */
  function room(w) {
    const moved = w === week ? used : 0, free = () => moved + live.filter((t) => t.week !== w && t.week !== null).length < MOST;
    if (free()) return true;
    for (const t of [...live]) if (t.week < w - 1 && !named(t.g)) live.splice(live.indexOf(t), 1); return free(); }
  /** They have n of it: numbered things beyond that are gone, their own first, and what was lent to them last. */
  function settle(who, g, n, d, s) {
    if (!local(who)) return; const all = mine(who, g), have = Math.floor(n + 1e-6), b = bought.get(`${who} ${g}`);
    if (all.length > have) { const rank = (t) => (t.last.how === 'loan' ? 1 : 0);
      for (const t of all.sort((x, y) => rank(x) - rank(y) || y.item - x.item).slice(0, all.length - have)) link(t, -9, 'gone', d, s); }
    if (b && (b.n = Math.min(b.n, have - Math.min(all.length, have))) < 1) bought.delete(`${who} ${g}`); }
  /** n of them go from one to the other. make: number those that have none. shop: from the shelves, not from the seller's own cupboard. */
  function pass(from, to, g, n, how, d, s, { make = false, shop = false } = {}) {
    const all = shop ? [] : mine(from, g).filter((t) => !after(t, d, s)).slice(0, n);
    for (const t of all) link(t, to, how, d, s);
    const b = shop ? undefined : bought.get(`${from} ${g}`);
    while (make && all.length < n && room(weekOf(d))) {
      const t = { item: nextItem++, g, who: from, week: null, last: null, event: null }; live.push(t);
      // They bought it, and have had it ever since: then the chain begins with that sale.
      if (b?.n >= 1) { b.n--; t.last = { who: from, d: b.d, s: b.s, how: 'sale' }; }
      else if (local(from)) t.last = { who: from, d, s, how: 'own' };
      link(t, to, how, d, s); all.push(t); }
    return all; }
  /** Somebody gets something from somebody. moved: the giver's cupboard is lighter already. The taker's is always fuller already. */
  function deal(from, to, good, amount, how, d, s, moved) {
    const g = number.get(good), n = Math.floor(amount + 1e-6), circle = dawn() && s === CIRCLE; if (!(g > 0) || n < 1) return;
    if (!named(g) && !live.some((t) => t.g === g)) return;
    if (dawn() && !circle) return;                                        // firms deal among themselves, out of their own stores
    const shop = !circle && (!local(from) || makes(from, g)), key = `${to} ${g}`;
    if (!shop) settle(from, g, stock(from, g) + (moved ? n : 0), d, s); settle(to, g, stock(to, g) - n, d, s);
    const on = local(to) && how !== 'gift' && (circle || R[to].act === AX.resell || sold.has(key)), make = on && named(g);
    const t = pass(from, to, g, n, how, d, s, { make, shop });
    if (local(from)) sold.add(`${from} ${g}`);
    if (local(to) && how === 'sale' && t.length < n && named(g) && !(G[g].food && !G[g].live)) bought.set(key, { d, s, n: n - t.length });
  }
  const PARTIES = { SALE: ['seller', 'buyer'], SWAP: ['a', 'b'], GIFT: ['from', 'to'], LEND: ['from', 'to'] };
  return {
    /** Before a record is written, once in every two hours: has anybody less than the log thinks? Whoever is in mid-deal waits. */
    look(k, f, d, s) {
      const now = town.day * 24 + town.slot * 2 + (dawn() ? 1 : 0); if (now === seen || k === 'ITEM') return; seen = now;
      if (!live.length && !bought.size) return; const busy = (PARTIES[k] ?? []).map((c) => f[c]);
      const held = new Set([...live.map((t) => `${t.who} ${t.g}`), ...bought.keys()]);
      for (const key of held) { const [who, g] = key.split(' ').map(Number);
        if (!busy.includes(who)) settle(who, g, stock(who, g), d, dawn() ? 3 : s); }
      for (const [id, x] of lent) if (x.d < town.day - 1) lent.delete(id); },
    /** After it: hands change. */
    moved(k, f, id, d, s) {
      if (k === 'SALE') deal(f.seller, f.buyer, f.made, f.n, 'sale', d, s, dawn() || f.buyer === -2);
      else if (k === 'SWAP') deal(f.a, f.b, f.gaveGood, f.gaveN, 'swap', d, s, dawn());
      else if (k === 'GIFT') { if (dawn()) deal(f.from, f.to, f.good, f.n, 'gift', d, s, true); }                // a supper is eaten
      else if (k === 'LEND') { const g = number.get(f.good), n = Math.floor(f.n + 1e-6); if (!(g > 0) || n < 1 || !named(g)) return;
        const h = f.outSlot; settle(f.from, g, stock(f.from, g) + n, d, h); settle(f.to, g, stock(f.to, g) - n, d, h);
        lent.set(id, { from: f.from, to: f.to, g, n, d, list: pass(f.from, f.to, g, n, 'loan', d, h, { make: true }) }); }
      else if ((k === 'RELEASE' || (k === 'CLAIM' && f.act === 'surrender')) && live.length) {
        const g = number.get(f.good); if (g > 0) settle(f.who, g, stock(f.who, g), d, s); } },
    /** The whole of a loan has just gone home. */
    back(id, d, s) {
      const x = lent.get(id); if (!x) return; lent.delete(id); const { from, to, g, n } = x;
      settle(to, g, stock(to, g) + n, d, s); settle(from, g, stock(from, g) - n, d, s);
      const same = x.list.filter((t) => t.who === to && live.includes(t)), more = mine(to, g).filter((t) => !same.includes(t));
      for (const t of [...same, ...more].slice(0, x.list.length)) link(t, from, 'back', d, s); } };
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

// ---- the week without the law (section 8.6) ---------------------------------------------------------------
/**
 * Runs last week again on a copy that never had the law, and writes RERUN: coins for the actor, coins and hours of sleep for each street.
 *   town     the real one, at the end of that week and before the next begins. rec is town.rec.
 *   copy     forkTown(before), where `before` is the town as it stood that Monday, before enact(). It is used up.
 *   slice    result.log of that week, played through sim/playback.js: it has SLEEP.
 *   law      its LawRecord id. laws, changed: what enact() is to be told, without it.
 *   who      whose purse to compare, or null.   onDay(copy, day)   at block 0 of each day, 1 to 7: whatever came from outside that week.
 * A generator, like the rest of term: it yields true at the end of a day and false after every other two hours. Returns the refs.
 * with and without are sums over everybody who lived in that street on the Monday, in both weeks the same people: coins are the change in
 * their purses, sleep the hours in bed less two for every night in which something woke them.
 */
export function* rerun({ town, copy, slice, law, laws, changed = [], who = null, onDay = null }) {
  const P = copy.R.length, was = Float64Array.from(copy.R, (r) => r.money);
  const street = copy.R.map((r) => copy.H[r.house]?.street ?? null);
  const slept = [new Float64Array(P), new Float64Array(P)], d = copy.day + 6;
  const beds = slice.tables.SLEEP; if (!beds) throw new Error('rerun: that week was not played back, so nobody knows who slept');
  for (let i = 0; i < beds.n; i++) if (beds.who[i] >= 0 && beds.who[i] < P) slept[0][beds.who[i]] += 2;
  for (const e of slice.events) if (e.k === 'WOKEN') slept[0][e.who] -= 2;
  copy.rec = { ...nullRecorder(), on: true, woken: (e) => { slept[1][e.who] -= 2; return 0; } };        // the only thing we want to hear
  copy.enact(laws, changed);
  for (let s = 0; s < 84; s++) {
    if (s % 12 === 0) onDay?.(copy, s / 12 + 1); copy.stepSlot(); for (const r of copy.R) if (r.act === AX.sleep) slept[1][r.id] += 2;
    yield s % 12 === 11; }
  const refs = [], put = (f) => refs.push(`E${town.rec.rerun({ law, who: null, street: null, ...f, d, s: 11 })}`);
  const coins = [town, copy].map((t) => t.R.map((r) => r.money - was[r.id]));
  if (who !== null) put({ who, measure: 'coin', with: coins[0][who], without: coins[1][who] });
  for (const x of new Set(street)) { if (!x) continue; const sum = (of) => of.reduce((n, v, i) => n + (street[i] === x ? v : 0), 0);
    put({ street: x, measure: 'coin', with: sum(coins[0]), without: sum(coins[1]) });
    put({ street: x, measure: 'sleep', with: sum(slept[0]), without: sum(slept[1]) }); }
  return refs;
}
