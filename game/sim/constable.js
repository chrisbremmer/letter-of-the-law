// Wilf Garrow walks a beat, and sees only what is in front of him. Each Monday he goes where the newest law says; older laws get the hours
// that are left, and some get none. Whoever has learned his beat fears him where he is, and not where he is not.
// Off until somebody calls walk(true). It works through the hooks of sim/features.js; H.eye is asked by LawBook.breach() in sim/laws.js.
//
// The week's walk hangs on the constable himself, as `beat`: { live, spots, laws, odds, near }. It is made whole and never changed, so a
// fork may share it. The town's hash and chance never meet it. With no law but the standing order he still walks, and it changes nothing.
import DATA, { AX, SPOTS, CELLS, clamp } from './data.js';
import { H } from './features.js';

// Blocks in a week; blocks he works in a day; the odds without him, as breach() has them.
const WEEK = 84, DUTY = 8, FLAT = 0.4;
const SEES = { street: 0.9, quarter: 0.4, town: 0.15, asleep: 0.05 }, MOST = 0.95;     // before scaling; and no more than this after it
const PLAIN = 5;                                               // blocks a day for the newest law, if it names no hours
const ON_THE_BOOKS = 0.5, SURE = 0.7;                          // see scale() and reckons()
const KINDS = SPOTS.length + DATA.PLACES.length;               // the spots, then the quarters, for an act whose spot nobody knows

// Which street, or which open ground, a spot belongs to. The arch is part of the street above it.
const GROUND = SPOTS.map((s) => s.id), QUARTER = SPOTS.map((s) => s.quarter);
for (const s of DATA.SITES) if (s.spot) { GROUND[s.spot] = s.street || s.spot; QUARTER[s.spot] = s.quarter; }

/** A place code from laws.js as one number: the street the door is in, else the spot, else the quarter. */
const spotIn = (place) => (place >> 7 & 31) || (place >> 2 & 31) || SPOTS.length + (place & 3);
const isSpot = (x) => x > 0 && x < SPOTS.length;
/** Which row of `odds`. No hour given: row WEEK, for the hours when the inspector calls, on some day this week. */
const slotOf = (book, slot) => (slot < 0 ? WEEK : book.wd * 12 + slot);

// ---- where and when could this law be broken? -----------------------------------------------------------
const SHOP = new Set(['sell', 'swap', 'buy', 'make', 'work', 'operate', 'queue', 'steal', 'employ', 'hire', 'dismiss']);
const TRADE = new Set(['sell', 'swap', 'buy']), PORT = new Set(['import', 'export']);
const CALLS = new Set(['hold', 'dwell', 'reside', 'let', 'evict']);
const uniq = (a) => [...new Set(a)].sort((x, y) => x - y);
const firmsOf = (T, l) => T.F.filter((f) => !T.D.PLACES[f.at].outside && (l.goodSet === null || f.mine.some((c) => l.goodSet.has(c.out)))
  && !(l.on.noise && !((f.kind.loud || 0) >= l.on.noise)) && (l.placeIx < 0 || l.placeIx === f.at)
  && (!l.spots || T.book.within(l, f.place)));
const streets = (T) => uniq(T.H.map((x) => x.street).filter((s) => s > 0));

function spotsOf(T, l) {
  const goods = l.goodSet === null ? T.goods : [...l.goodSet], out = [];
  if (l.spots) for (const s of SPOTS) if (l.spots >> s.id & 1) {
    if (s.quarter >= 0) out.push(s.id); else for (const f of T.F) if (f.spot === s.id) out.push(spotIn(f.place)); }
  if (!out.length) for (const v of l.on.verb) {
    if (PORT.has(v)) out.push(spotIn(T.quay));
    else if (v === 'surrender') out.push(...goods.map((g) => spotIn(T.counter[g])));
    else if (v === 'report') out.push(spotIn(T.desk));
    else if (v === 'gather') for (const g of goods) {
      if (T.grounds[g] >= 0) out.push(spotIn(T.grounds[g])); else if (T.G[g].wild) out.push(...streets(T)); }
    else if (SHOP.has(v)) { out.push(...firmsOf(T, l).map((f) => spotIn(f.place))); if (TRADE.has(v)) out.push(spotIn(T.stalls)); }
    else out.push(...streets(T)); }
  const here = uniq(out).filter((x) => isSpot(x) && (l.placeIx < 0 || QUARTER[x] === l.placeIx));
  return here.length ? here : streets(T).filter((x) => l.placeIx < 0 || QUARTER[x] === l.placeIx);
}
const within = (l, h) => (l.from < l.to ? h >= l.from && h < l.to : h >= l.from || h < l.to);
/** The hours a law names, or else the hours at which people do such things. */
function hoursOf(T, l) {
  const at = new Uint8Array(WEEK), on = (v, d, h) => {
    if (PORT.has(v)) return T.D.TOWN.shipDays.includes(d) && h >= 3 && h <= 8;
    if (CALLS.has(v)) return h >= 4 && h <= 8;
    if (SHOP.has(v)) { const fs = firmsOf(T, l); return fs.length ? fs.some((f) => f.usual[h]) : h >= 3 && h <= 9; }
    return h >= 3 && h <= 9; };
  for (let d = 0; d < 7; d++) if (!l.days || l.days.includes(d)) for (let h = 0; h < 12; h++) {
    if (l.when ? within(l, h) : l.on.verb.some((v) => on(v, d, h))) at[d * 12 + h] = 1; }
  return at;
}
/** What each statute asks of him, the newest first. named: it gives hours of its own, so he keeps to them all. */
function asks(T, statutes) {
  const since = (s) => s.laws.reduce((m, l) => Math.max(m, l.since), -1);
  return statutes.slice().sort((a, b) => since(b) - since(a) || b.bit - a.bit).map((s) => {
    const need = new Uint8Array(WEEK); for (const l of s.laws) hoursOf(T, l).forEach((x, i) => { need[i] |= x; });
    return { id: s.id, spots: uniq(s.laws.flatMap((l) => spotsOf(T, l))), need, named: s.laws.every((l) => l.when) }; });
}

// ---- the walk --------------------------------------------------------------------------------------------
/** The four blocks in a row when he is least missed. He gives up his night for a new law about the night, and for nothing less. */
function bed(T, list) {
  const cost = Array.from(T.D.SLEEPY, (s) => 1 - s);
  list.forEach((a, rank) => { for (let i = 0; i < WEEK; i++) if (a.need[i]) cost[i % 12] += (a.named ? 4 : 1) / (1 + 3 * rank) / 7; });
  let best = 0, least = 1e9;
  for (let from = 0; from < 12; from++) {
    let c = 0; for (let i = 0; i < 12 - DUTY; i++) c += cost[(from + i) % 12]; if (c < least - 1e-9) { least = c; best = from; } }
  return best;
}
function plan(T, statutes) {
  const list = asks(T, statutes), from = bed(T, list), spots = new Int8Array(WEEK).fill(-1), laws = new Array(WEEK).fill(null);
  const home = T.R[T.constable].street, all = streets(T), i0 = Math.max(0, all.indexOf(home));
  const round = [...all.slice(i0), ...all.slice(0, i0), spotIn(T.stalls)];
  const week = Math.floor(T.day / 7), step = list.map(() => week); let own = week;  // each week the same doors, in another order
  for (let d = 0; d < 7; d++) {
    let free = []; for (let h = 0; h < 12; h++) if ((h - from + 12) % 12 >= 12 - DUTY) free.push(h);
    list.forEach((a, rank) => {
      const can = free.filter((h) => a.need[d * 12 + h]), most = rank ? Math.floor(free.length / 2) : a.named ? DUTY : PLAIN;
      const n = Math.min(can.length, most);
      for (let i = 0; i < n; i++) {
        const at = d * 12 + can[Math.floor(i * can.length / n)]; laws[at] = a.id; spots[at] = a.spots[step[rank]++ % a.spots.length]; }
      free = free.filter((h) => laws[d * 12 + h] === null); });
    for (const h of free) spots[d * 12 + h] = round[own++ % round.length];
  }
  return { list, spots, laws };
}
/** A spot for each block of the week from Monday's midnight, -1 asleep. */
export const beat = (town, statutes) => plan(town, statutes).spots;

// ---- what he sees ------------------------------------------------------------------------------------------
const sees = (at, x) => (at < 0 ? SEES.asleep : isSpot(x) && GROUND[x] === GROUND[at] ? SEES.street
  : (isSpot(x) ? QUARTER[x] : x - SPOTS.length) === QUARTER[at] ? SEES.quarter : SEES.town);
/**
 * One factor for the week, so that the average stays at FLAT and only the where and when change. Half the average is taken over the whole
 * town, house by house, and half over the places and hours of the laws in force: with either alone, a law about one street would be watched
 * twice as well as one about all of them, or no better than if he stayed in bed. Blocks count by how many people are awake.
 */
function scale(T, p) {
  const awake = Array.from(T.D.SLEEPY, (s) => 1 - 0.95 * s), cells = new Map(), add = (raw, w) => cells.set(raw, (cells.get(raw) ?? 0) + w);
  let sum = 0; for (let i = 0; i < WEEK; i++) sum += awake[i % 12];
  const town = (p.list.length ? 1 - ON_THE_BOOKS : 1) / (sum * T.H.length);
  for (let i = 0; i < WEEK; i++) for (const x of T.H) add(sees(p.spots[i], x.street || SPOTS.length + x.at), awake[i % 12] * town);
  for (const a of p.list) {
    let all = 0; for (let i = 0; i < WEEK; i++) if (a.need[i]) all += awake[i % 12]; if (!all) continue;
    for (let i = 0; i < WEEK; i++) if (a.need[i]) for (const x of a.spots) {
      add(sees(p.spots[i], x), awake[i % 12] / all / a.spots.length / p.list.length * ON_THE_BOOKS); } }
  const mean = (k) => { let s = 0, w = 0; for (const [raw, n] of cells) { s += n * Math.min(MOST, raw * k); w += n; } return s / w; };
  let k = 1; for (let i = 0; i < 12; i++) k *= FLAT / mean(k); return Math.min(k, 2.2);
}
/** Everything about this week's walk, made on Monday and then only read. */
function set(T) {
  const p = plan(T, T.book.statutes.filter((s) => s.news)), k = scale(T, p), odds = new Float64Array((WEEK + 1) * KINDS); let near = 0;
  for (let x = 0; x < KINDS; x++) {
    let s = 0, n = 0; for (let i = 0; i < WEEK; i++) {
      const o = odds[i * KINDS + x] = Math.min(MOST, sees(p.spots[i], x) * k); if (i % 12 >= 4 && i % 12 <= 8) { s += o; n++; } }
    odds[WEEK * KINDS + x] = s / n; }
  for (const at of p.spots) if (at > 0) near |= 1 << GROUND[at];
  return Object.freeze({ live: p.list.length > 0, spots: p.spots, laws: p.laws, near, odds, asleep: SEES.asleep * k });
}
/** The odds that an open breach at this spot is seen, in this block of today. A constable in the lock-up sees what a sleeping one does. */
export function chance(town, spot, slot) {
  const c = town.R[town.constable], b = c?.beat; if (!b?.live) return FLAT;
  return c.jail > 0 ? b.asleep : b.odds[slotOf(town.book, slot) * KINDS + spot];
}
/**
 * How far somebody reckons with his beat, from 0, the odds everybody grew up with, to SURE. The quick have it by Tuesday, his neighbours on
 * it soon after, most of the town by Sunday. Nobody stakes a fine on it altogether: he has been late before.
 */
const reckons = (T, r, b) => (r.id < 0 ? 0 : clamp(0.8 * (r.wit + 0.1 * T.book.wd + (b.near >> r.street & 1 ? 0.2 : 0)) - 0.3, 0, SURE));

// ---- the hooks -----------------------------------------------------------------------------------------------
/**
 * When an act is really done, the odds are his. While somebody is only thinking of it, they are what that person believes.
 * He reports himself.
 * The standing order is everybody's business and keeps its old odds, so a law that touches nobody makes no thieves.
 */
function eye(book, l, who, brain, slot, place) {
  const T = book.town; if (T === null || l.i < book.base) return 1;
  const b = T.R[T.constable]?.beat; if (b === undefined || !b.live) return 1;
  if (who.id === T.constable) return 1 / FLAT; const his = chance(T, spotIn(place), slot) / FLAT; if (book.telling) return his;
  return 1 + (his - 1) * reckons(T, brain, b);
}
function dawn(T) { const c = T.R[T.constable]; if (c !== undefined && (T.book.wd === 0 || c.beat === undefined)) c.beat = set(T); }
/** On duty he may stop for bread, and nothing else; off duty he sleeps. It is put down to the standing order, not to a law. */
const BUSY = { gain: -1000, pen: 0, bit: 0 }, TIRED = { gain: 20, pen: 0, bit: 0 };
function term(T, r, act, good, slot) {
  if (r.id !== T.constable) return null; const b = r.beat; if (b === undefined || !b.live) return null;
  if (b.spots[slotOf(T.book, slot)] >= 0) return act === AX.buy || act === AX.queue ? null : BUSY; return act === AX.sleep ? TIRED : null;
}
/** Recorder -> { id, n, at }: his line for this block, how much he has looked at, and where he stands. */
const notes = new WeakMap();
function slot(T, h) {
  if (!T.rec.on) return; const c = T.R[T.constable], b = c?.beat; if (b === undefined) return;
  const last = notes.get(T.rec); if (last !== undefined && last.n) T.rec.set(last.id, { checked: last.n });
  const at = c.jail > 0 ? CELLS : b.spots[slotOf(T.book, h)];
  notes.set(T.rec, { id: T.rec.patrol({ spot: at, checked: 0, d: T.day, s: h }), n: 0, at: c.jail > 0 ? -1 : at });
}
/**
 * An act he sees with his own eyes, about which some law of the magistrate's has a word to say.
 * The day's last block is written as it goes, because nothing comes after Sunday's.
 */
function did(T, r, verb, good, qty, ctx) {
  if (!T.rec.on || r.id === T.constable) return; const p = notes.get(T.rec); if (p === undefined || p.at < 0) return;
  const x = spotIn(ctx.place); if (!isSpot(x) || GROUND[x] !== GROUND[p.at]) return;
  if (T.book.list(verb, ctx.label)?.some((l) => l.i >= T.book.base)) { p.n++; if (T.slot === 11) T.rec.set(p.id, { checked: p.n }); }
}

const both = { dawn: (a, b) => (T) => { a(T); b(T); }, slot: (a, b) => (T, h) => { a(T, h); b(T, h); },
  did: (a, b) => (...x) => { a(...x); b(...x); },
  term: (a, b) => (T, ...x) => { const p = a(T, ...x), q = b(T, ...x); if (p === null || q === null) return p ?? q;
    T.book.bits |= 1 << q.bit; return { gain: p.gain + q.gain, pen: p.pen + q.pen, bit: p.bit }; },
  eye: (a, b) => (...x) => a(...x) * b(...x) };
const mine = { dawn, slot, term, did, eye }; let before = null;
/** The switch, for every town in this program. Hooks that are there already go on working beside it. */
export function walk(on) {
  if (on === (before !== null)) return;
  if (!on) { Object.assign(H, before); before = null; return; }
  if (!('eye' in H)) throw new Error('constable: sim/features.js and sim/laws.js have no H.eye yet, so nobody would look where he walks');
  before = Object.fromEntries(Object.keys(mine).map((k) => [k, H[k]]));
  for (const k in mine) H[k] = H[k] === null ? mine[k] : both[k](H[k], mine[k]);
}
