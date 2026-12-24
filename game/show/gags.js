// Sight gags: what must read with the sound off (CONTRACTS 11.3). Called by director.js, every frame, after staging has filled the
// snapshot.
// Each gag finds its cause in the playback and the log, and ends with it. No cause, no gag. `from` decides that there is one, `frame`
// draws it.
//
// FOR cast (stage/sets.js, and stage/sets-more.js from `barrows` on). One row of snapshot.sets is one set piece:
//   gag   index into GAG_IDS below. The numbers never change.
//   a     site id (data/sites.js): stand the piece at SITES[a].door. 39 is the arch, 31 the granary, 32 the courthouse.
//   k     0..1, how far it has got: once through, or round and round for those marked *. When it is over, the row is gone.
//   id    the event that caused it, or a row of a table as a negative number: refOf(id) is the ref. Hand it back from pick().
//   b     differs:   hutches      number of hutches + 100 * animal (0 rat, 1 cat, 2 hen, 3 pig, 4 goose). k: how many stand yet, 1 = all
//                    queue        people in line. k: the share of them already paid (coins pile up on the desk)
//                    single file  who opened the door. k: the animals come out from 0 to 1. At 39 the arch front swings open
//                    lend         site of the borrower. k: the way from door a to door b
//                    barrows *    who pushes it + 256 * thing (THINGS in sets-more.js). It stays with that person
//                    signboard *  thing + 32 * costume (0 icing, 1 false nose, 2 crust)
//                    dawn lamps * 0                       procession  who carries the front end. It stays with that person
//                    round and round, swap, back door, chalk line *   thing
//                    dark lanterns   number of the boat under the bush           new name *  0 a gentleman, 1 a lady
//                    pointing queue  who holds the hand; one row for each        faces       how many. k: they come out from 0 to 1
//                    in and out *    who
// Animals and people of a gag are in snapshot.beasts and snapshot.people as usual. A set piece is only the wood around them.
import * as DATA from '../sim/data.js';
import { ROSTER } from '../data/roster.js';
import { SITES, HOMES } from '../data/sites.js';
import { STAIRS, STREETS, ground } from '../stage/layout.js';
import { FACES, POSES } from '../stage/people.js';
import { PROPS } from '../stage/props.js';
import { AT, BLIND, THINGS, along, flight, middle } from '../stage/sets-more.js';
import { KINDS as BEASTS, MARKS } from './snapshot.js';

export const GAG_IDS = ['hutches', 'queue', 'single file', 'lend', 'barrows', 'signboard', 'dawn lamps', 'procession', 'round and round',
  'swap',
  'back door', 'dark lanterns', 'chalk line', 'new name', 'pointing queue', 'faces', 'in and out'];
// CLOCK: seconds a slot is worth when somebody jumps into the middle
const ARCH = 39, GRANARY = 31, COURT = 32, SLOTS = 84, CLOCK = 7;
const PACE = { rat: 2.1, cat: 1.9, hen: 1.3, pig: 1.2, goose: 1.1 }, GAP = { rat: 0.46, cat: 0.8, hen: 0.55, pig: 0.95, goose: 0.75 };
const MOST = { rat: 96, cat: 24, hen: 24, pig: 12, goose: 64 }, RUN = 2.7;
const HIDDEN = MARKS.HIDDEN, INVENTOR = 32;
const act = (name) => DATA.ACTIONS.indexOf(name), RELEASE = act('release'), LEND = act('lend');
const plain = (s) => s.toLowerCase().replace(/[^a-z]/g, ''),
  find = (list, ...names) => names.reduce((i, n) => (i >= 0 ? i : list.findIndex((x) => plain(x) === n)), -1);
const poses = Object.keys(POSES), HOLD_UP = find(poses, 'holdup', 'cheer'),
  pose = Object.fromEntries(poses.map((n, i) => [plain(n), i])), face = Object.fromEntries(Object.keys(FACES).map((n, i) => [n, i])),
    PROP = { bread: 'loaf', cake: 'loaf', wood: 'log', ale: 'mug',
  gin: 'mug', cordial: 'mug', grain: 'sack' };
const propOf = (good) => Math.max(0, PROPS.indexOf(PROP[good] ?? good)), goodName = (i) => Object.keys(DATA.GOODS ?? {})[i] ?? null;
const siteOf = (home) => (home >= 0 && home < HOMES.length ? HOMES[home].site : -1);
/** A row of sets has room for one number: that of the event, or for a row of a table the week and the row together, below zero. */
const TABLE = ['SALE'], WIDE = 1e5;
const idOf = (ref) => { if (ref?.[0] === 'E') return Number(ref.slice(1)) || 0; const [k, w, i] = String(ref).split(':');
  return TABLE.includes(k) ? -(Number(w) * WIDE + Number(i) + 1) : 0; };
/** The other way round: what a tapped set piece is about, for log.get(). */
export const refOf = (id) => (id > 0 ? `E${id}` : id < 0 ? `SALE:${Math.floor((-id - 1) / WIDE)}:${(-id - 1) % WIDE}` : null);

// ---- reading the week once ------------------------------------------------------------------------------------------
const books = new WeakMap();
/** What the gags need from a week, worked out once: who lives where, the claims by slot, and who held how many animals when. */
function read(play, log) {
  let b = books.get(play); if (b && b.log === log) return b;
  const { P, firstDay } = play, home = new Int16Array(P).fill(-1), claims = new Map(), held = [], freed = [];
  for (let who = 0; who < P; who++) for (let s = 0; s < SLOTS && home[who] < 0; s++) { const at = play.at[s * P + who];
    if (at >= 0 && at < 256 && play.flags[s * P + who] & 1) home[who] = at; }
  for (const c of play.cues) if (c.act === RELEASE && c.at >= 0 && c.at < 256 && home[c.who] < 0) home[c.who] = c.at;
  const week = log.ask({ get: 'term', where: { d: firstDay }, of: 'week' }), days = [firstDay - 1, firstDay + 6], since = (e) =>
    (e.d - firstDay) * 12 + e.s;
  // Only what is handed in at a desk makes a line there: soup is a CLAIM too, and so is the reward for telling on somebody.
  for (const e of log.list('CLAIM', { d: days, act: 'surrender' })) { const s = since(e); if (s < 0 || !(e.who >= 0)) continue;
    if (!claims.has(s)) claims.set(s, []); claims.get(s).push(e); }
  for (const e of log.list('RELEASE', { d: days })) freed.push({ s: since(e), who: e.who, good: e.good, n: e.n });
  // Animals in the house: the evening counts of this week, and those of the week before for Monday. Births: in order of time.
  const births = new Map(), born = (who, good, s) => births.get(`${who} ${good}`)?.findLast((e) => since(e) <= s) ?? null;
  for (const e of log.list('SOURCE', { d: [0, firstDay + 6] })) if (e.born > 0) { const key = `${e.who} ${e.good}`;
    if (!births.has(key)) births.set(key, []); births.get(key).push(e); }
  if (week !== null) for (const w of [week - 1, week]) for (let i = 0, r; (r = log.get(`HOLD:${w}:${i}`)); i++) {
    if (r.who < 0 || r.n < 1 || !BEASTS.includes(r.good) || !born(r.who, r.good, since(r))) continue;
    const s = (r.d - firstDay) * 12 + r.s; if (s < -12) continue;
    let m = held.find((x) => x.s === s); if (!m) held.push(m = { s, rows: [] }); m.rows.push({ who: r.who, good: r.good, n: r.n }); }
  held.sort((x, y) => x.s - y.s);
  books.set(play, b = { log, home, claims, held, freed, born }); return b;
}

// ---- the four gags of wave 1 ---------------------------------------------------------------------------------------------
/** Where somebody lives at that hour: people move, and their animals with them. */
const homeAt = (play, b, who, slot) => { for (let i = slot * play.P + who; i >= 0; i -= play.P) if (play.flags[i] & 1 && play.at[i] >= 0 &&
  play.at[i] < 256) return play.at[i]; return b.home[who]; };
/** At least three animals, some of them born there, in one home. They stay until the owner lets them go. */
function hutches(play, log, slot) {
  const b = read(play, log), m = b.held.findLast((x) => x.s <= slot); if (!m) return [];
  const homes = new Map();
  for (const r of m.rows) {
    let n = r.n; for (const f of b.freed) if (f.who === r.who && f.good === r.good && f.s >= m.s && f.s < slot) n -= f.n;
    const at = homeAt(play, b, r.who, slot); if (n <= 0 || at < 0) continue;
    const key = `${at} ${r.good}`, h = homes.get(key) ?? { at, good: r.good, n: 0, who: [] }; h.n += n; h.who.push(r.who);
    homes.set(key, h); }
  const best = new Map(); for (const h of homes.values()) if (h.n >= 3 && h.n > (best.get(h.at)?.n ?? 0)) best.set(h.at, h);
  return [...best.values()].sort((x, y) => y.n - x.n).map((h) => { const site = siteOf(h.at);
    return { ...h, n: Math.floor(h.n), spot: site === ARCH ? 18 : SITES[site].spot, site,
      ref: `E${h.who.map((w) => b.born(w, h.good, slot)).reduce((x, y) => (y && !(x?.d >= y.d) ? y : x), null).id}`,
      key: `hutches ${h.at}` }; });
}
/** Three or more people who hand something in at one desk within one slot, in the order the clerk took them. */
function queue(play, log, slot) {
  const list = read(play, log).claims.get(slot); if (!list || list.length < 3) return [];
  const out = [];
  for (const spot of [12, 13]) {
    const here = list.filter((e) => play.spot[slot * play.P + e.who] === spot).sort((x, y) => (x.place ?? 0) - (y.place ?? 0) ||
      x.id - y.id), who = [...new Set(here.map((e) => e.who))];
    if (who.length >= 3) out.push({ spot, at: -1, site: spot === 12 ? GRANARY : COURT, who, n: here.reduce((n, e) => n + (e.n ?? 1), 0),
        good: here[0].good, ref: `E${here[0].id}`, key: `queue ${spot}` }); }
  return out;
}
/** Everybody who opens a door and lets animals go. The one who had the idea comes first. */
function single(play, log, slot) {
  const out = [];
  for (const c of play.cues) {
    if (c.act !== RELEASE || c.slot !== slot) continue;
    const e = log.get(c.ref); if (e?.k !== 'RELEASE' || !BEASTS.includes(e.good) || !(e.n >= 1)) continue;
    const site = c.spot === 18 ? ARCH : siteOf(c.at); if (site < 0) continue;
    out.push({ spot: c.spot, at: c.at, site, who: [c.who], n: Math.round(e.n), good: e.good, ref: c.ref, key: `file ${c.ref}`,
        first: (play.flags[slot * play.P + c.who] & INVENTOR) > 0 }); }
  return out.sort((x, y) => y.first - x.first);
}
/** One thing handed from house to house. Until the log has LEND, the loan is read from the playback cues, as section 11.3 says. */
function lend(play, log, slot) {
  const { home } = read(play, log), out = [];
  for (const c of play.cues) {
    if (c.act !== LEND || c.slot !== slot || c.other < 0) continue;
    const from = c.at >= 0 && c.at < 256 ? c.at : home[c.who], site = siteOf(from), to = siteOf(home[c.other]), e = log.get(c.ref),
      good = e?.good ?? goodName(c.good);
    if (site < 0 || to < 0 || site === to || !good) continue;
    out.push({ spot: c.spot, at: from, site, to, who: [c.who, c.other], n: Math.max(1, Math.round(c.n || 1)), good, ref: c.ref,
        key: `lend ${c.slot} ${c.who} ${c.other} ${c.ref}` }); }
  return out;
}

/** Animals out of a door, one behind the other, along the street to the next stairs. */
function fileFrame(set, k, snapshot) {
  const { good, n } = set.found, kind = BEASTS.indexOf(good), gap = GAP[good], head = k * (set.track.length + n * gap);
  for (let j = 0; j < n; j++) { const d = head - j * gap; if (d < 0) break;
    if (d < set.track.length) { walk(set.track, d, Math.sin(j * 2.1) * 0.09);
      add(snapshot, kind, spare.x, spare.z, spare.yaw, set.pace * PACE[good], -1); } }
}
/** The lender runs to the borrower's door with the thing. A cat or a goose goes under the arm, anything else is held as a prop. */
function lendFrame(set, k, snapshot) {
  const who = set.found.who[0], p = snapshot.people, kind = BEASTS.indexOf(set.found.good); walk(set.track, k * set.track.length, 0);
  p.x[who] = spare.x; p.z[who] = spare.z; p.yaw[who] = spare.yaw; p.speed[who] = RUN * set.pace; p.marks[who] &= ~HIDDEN; p.look[who] = -1;
  p.prop[who] = kind === 0 || kind < 0 ? propOf(set.found.good) : 0;
  if (kind > 0) add(snapshot, kind, spare.x, spare.z, spare.yaw, 0, who);
}
/** Whoever is at the desk holds the thing up. Where they stand is staging's business. */
function queueFrame(set, k, snapshot) {
  const line = set.found.who, p = snapshot.people, who = line[Math.min(line.length - 1, Math.floor(k * line.length))],
    prop = propOf(set.found.good);
  for (const w of line) if (w < p.n && prop && !(p.marks[w] & HIDDEN)) p.prop[w] = prop;
  if (who < p.n && HOLD_UP >= 0 && p.speed[who] < 0.1) p.pose[who] = HOLD_UP;
}
/** The lamp over the hutches burns day and night. */
function hutchFrame(set, k, snapshot) { snapshot.sites.lamp[set.found.site] = 255; snapshot.sites.windows[set.found.site] = 255; }

// ---- the gags of wave 2 -----------------------------------------------------------------------------------------------------
const A = Object.fromEntries(DATA.ACTIONS.map((a, i) => [a, i])), LOCALS = 203, TAVERNS = SITES.filter((s) =>
  s.trade === 'tavern').map((s) => s.id);
const THING = { bread: 'loaf', cake: 'cake', ale: 'mug', cordial: 'mug', gin: 'mug', wood: 'log', grain: 'sack', lodging: 'bundle',
  board: 'bundle' };
/** Number of the thing that stands for a good, or -1. */
const thingOf = (good) => THINGS.indexOf(THING[good] ?? good);
const inTown = (who) => who >= 0 && who < LOCALS, slotIn = (play, e) => (e.d - play.firstDay) * 12 + (e.slot ?? e.s);
const firmsOf = (play) => play.firms.open.length / SLOTS, placeOf = (play, at, slot) => (at < 0 ? -1 : at < 256 ? siteOf(at) :
  play.firms.site[slot * firmsOf(play) + at - 256] ?? -1);
/**
 * The decision behind a deed: the latest about this very good that had been made by then, under a law that has not ended since. If the log
 * has none, the deed speaks for itself.
 */
function reason(log, play, who, act, slot, ref, good = null) {
  const b = read(play, log); if (!b.whys) { b.whys = new Map(); b.ends = new Map(); const until = [0, play.firstDay + 6];
    for (const e of log.list('WHY', { d: until })) { const key = `${e.who} ${e.act}`; if (!b.whys.has(key)) b.whys.set(key, []);
      b.whys.get(key).push(e); }
    for (const e of log.list('LAW', { d: until })) if (e.op === 'repeal' || e.op === 'expire') b.ends.set(e.law, slotIn(play, e)); }
  const e = b.whys.get(`${who} ${act}`)?.findLast((x) => { const t = slotIn(play, x), end = b.ends.get(x.law);
    return t <= slot && (!good || !x.good || x.good === good) && !(end > t && end <= slot); });
  return e ? `E${e.id}` : ref;
}
/** A shop, a home, or the open market: whoever has no shop of their own deals there. */
const MARKET = 36, stallOf = (play, c, slot) => (c.at < 0 && SITES[MARKET].spot === c.spot ? MARKET : placeOf(play, c.at, slot));
const cuesOf = (play, slot, ...acts) => play.cues.filter((c) => c.slot === slot && acts.includes(c.act));

/** The spot that gives the director a shot of this place: some have none of their own, and the picture would stay on the well. */
const view = (spot) => ({ 9: 3, 14: 1, 15: 1, 16: 3 })[spot] ?? spot;

/** Something sold under another name: the thing on a drum, and the costume that comes down on it. */
function signboard(play, log, slot) {
  const out = []; let sold = null; for (const c of cuesOf(play, slot, A.relabel)) {
    const e = log.get(c.ref), site = stallOf(play, c, slot), what = thingOf(e?.made);
    if (e?.k !== 'SALE' || e.made === e.named || DATA.GOODS[e.made]?.service || site < 0 || what < 0 || out.some((f) =>
      f.site === site && site !== MARKET)) continue;
    sold ??= log.list('SALE', { d: e.d, slot: e.slot });                          // the counters of two hours are read once, not per shop
    const buyers = [...new Set(sold.filter((s) => s.seller === c.who && s.made === e.made && s.named === e.named).map((s) => s.buyer))];
    out.push({ spot: view(SITES[site]?.spot), at: c.at, site, who: [c.who, ...buyers.filter(inTown).slice(0, 2)], n: c.n, good: e.made,
      named: e.named,
      b: what + 32 * (e.named === 'cake' ? 0 : e.named === 'bread' ? 2 : 1), ref: reason(log, play, c.who, 'relabel', slot, c.ref, e.made),
      key: `sign ${site}${site === MARKET ? ` ${c.who}` : ''}` }); }
  return out;
}
/** More people at home than there are beds, all at the windows. Only those the record has indoors at that hour are counted. */
function faces(play, log, slot) {
  const b = read(play, log), day = Math.floor(slot / 12); b.houses ??= new Map();
  if (!b.houses.has(day)) { const last = new Map(); for (const e of log.list('HOUSE', { d: [0,
    play.firstDay + day] })) if (e.home >= 0) last.set(e.home, e);
    b.houses.set(day, [...last.values()].filter((e) => e.folk?.length > e.beds)); }
  const out = []; for (const e of b.houses.get(day)) {
    const who = e.folk.filter((w) => w < play.P && play.at[slot * play.P + w] === e.home && play.flags[slot * play.P + w] & 1),
      site = siteOf(e.home);
    if (site < 0 || !SITES[site].house || who.length < 3 || who.length <= e.beds) continue;
    out.push({ spot: view(SITES[site]?.spot), at: e.home, site, who, n: who.length, over: e.folk.length - e.beds, good: null,
      b: Math.min(10, who.length),
      ref: `E${e.id}`, key: `faces ${e.home}` }); }
  return out.sort((x, y) => y.over - x.over || y.n - x.n).filter((f, i, l) => l.findIndex((x) => x.site === f.site) === i);
}
/** From where they bought it to the desk where the town pays more. It goes on until the day's last claim for it. */
function barrows(play, log, slot) {
  const b = read(play, log); if (!b.loads) { b.loads = []; for (const c of play.cues) {
    if (c.act !== A.resell || c.who >= LOCALS) continue; const e = log.get(c.ref), good = e?.made; if (!(c.n >= 3) ||
      thingOf(good) < 0) continue;
    const day = Math.floor(c.slot / 12), claims = [...b.claims].flatMap(([s, l]) => (s >= c.slot &&
      Math.floor(s / 12) === day ? l.filter((x) =>
      x.who === c.who && x.good === good).map((x) => [s, x]) : [])).sort((x, y) => x[0] - y[0]), end = claims.at(-1);
    b.loads.push({ from: c.slot, till: end ? end[0] : c.slot, spot: view(c.spot), at: c.at, site: DATA.GOODS[good]?.food ||
      BEASTS.includes(good) ? GRANARY :
      COURT, who: [c.who], n: c.n, good, b: c.who + 256 * thingOf(good), ref: end ? `E${end[1].id}` : reason(log, play, c.who, 'resell',
        c.slot, c.ref, good),
      claims: claims.map((x) => x[0]), key: `barrow ${c.who} ${c.slot}` }); } }
  return b.loads.filter((l) => l.from <= slot && slot <= l.till);
}
/** What became of each firm this term, from FIRM: under a borrowed name, or cut in two. */
function books2(play, log, op) {
  const b = read(play, log); b.firms ??= log.list('FIRM', { d: [0, play.firstDay + 6] }); const on = new Map();
  return (slot) => { on.clear(); for (const e of b.firms) { if (slotIn(play, e) > slot) break; if (e.op === op) on.set(e.firm, e);
    else if (e.op === 'back' || e.op === 'ruin' || e.op === 'front') on.delete(e.firm); } return [...on.values()]; };
}
/** Who runs a firm, by the latest record that says so, or -1. */
function keeper(play, log, firm, slot) {
  const b = read(play, log); b.firms ??= log.list('FIRM', { d: [0, play.firstDay + 6] });
  return b.firms.findLast((e) => e.firm === firm && e.purse >= 0 && slotIn(play, e) <= slot)?.purse ?? -1;
}
/** While the shop is open and the one who takes the money is really there. */
const keeping = (play, e, slot) => slotIn(play, e) === slot || play.firms.open[slot * firmsOf(play) + e.firm] &&
  play.at[slot * play.P + e.purse] ===
  256 + e.firm && slot % 12 > 2 && slot % 12 < 11;
function name(play, log, slot) {
  return books2(play, log, 'front')(slot).filter((e) => inTown(e.purse) && e.paper !== e.purse && keeping(play, e, slot)).map((e) => {
    const site = placeOf(play, 256 + e.firm, slot); return { spot: view(SITES[site]?.spot), at: 256 + e.firm, site, who: [e.purse,
      e.paper], n: 1, good: null,
      b: ROSTER[e.paper]?.look.skirt ? 1 : 0, ref: `E${e.id}`, key: `name ${e.firm}` }; }).filter((f) => f.site >= 0 && f.site < 50);
}
function chalk(play, log, slot) {
  const n = firmsOf(play); return books2(play, log, 'split')(slot).filter((e) => inTown(e.purse) && (keeping(play, e, slot) ||
    keeping(play, { ...e, firm: e.from }, slot)))
    .map((e) => { const site = placeOf(play, 256 + e.firm, slot), good = { bakery: 'bread',
      tavern: 'ale', weaver: 'cloth', smithy: 'bucket', farm: 'grain', woodyard: 'wood', boat: 'fish' }[SITES[site]?.trade];
    return { spot: view(SITES[site]?.spot), at: 256 + e.firm, site, who: [e.purse], n: 2, good, b: Math.max(0, thingOf(good)),
      ref: `E${e.id}`,
      key: `chalk ${e.firm}`, two: play.firms.site[slot * n + e.from] === site }; }).filter((f) => f.site >= 0 && f.site < 50 && f.two);
}
/** A sale nobody is to know of. The one who sells is in the barrel. */
function back(play, log, slot) {
  const out = []; for (const c of cuesOf(play, slot, A.covert)) { const e = log.get(c.ref), site = stallOf(play, c, slot),
    what = thingOf(e?.made);
    if (e?.k !== 'SALE' || !e.covert || !inTown(c.who) || !inTown(c.other) || site < 0 || site > 49 || what < 0) continue;
    out.push({ spot: view(SITES[site]?.spot), at: c.at, site, who: [c.who, c.other], n: c.n, good: e.made, b: what, ref: reason(log, play,
      c.who, 'covert', slot, c.ref, e.made),
      key: `back ${site}${site === MARKET ? ` ${c.who}` : ''}` }); }
  return out;
}
/** A firm that moves house: the sign, the front of the shop, and everybody who works there with a piece of it. */
function procession(play, log, slot) {
  const out = []; for (const c of cuesOf(play, slot, A.relocate)) { const e = log.get(c.ref); if (e?.k !== 'FIRM' || e.op !== 'move' ||
    c.at < 256) continue;
    const to = placeOf(play, c.at, Math.min(SLOTS - 1, slot + 1)), site = slot > 0 ? placeOf(play, c.at, slot - 1) : -1, crew = new Map();
    if (site < 0 || to < 0 || site === to || !inTown(c.who)) continue;
    for (let s = slot; s < SLOTS; s++) for (let w = 0; w < LOCALS; w++) if (w !== c.who && play.act[s * play.P + w] === A.work &&
      play.at[s * play.P + w] === c.at)
      crew.set(w, (crew.get(w) ?? 0) + 1);
    const hands = [...crew].sort((x, y) => y[1] - x[1]).map((x) => x[0]).slice(0, 5); if (hands.length < 2) continue;
    out.push({ spot: view(SITES[site]?.spot), at: c.at, site, to, who: [c.who, ...hands], n: 1 + hands.length, good: null, b: hands[0],
      ref: c.ref, key: `move ${c.ref}` }); }
  return out;
}
/** One thing that goes from A to B and back again on the same day. */
function round(play, log, slot) {
  const out = [], done = new Set(), deals = cuesOf(play, slot, A.circle).map((c) => ({ c, e: log.get(c.ref) })),
    day = play.firstDay + Math.floor(slot / 12);
  let items = null; for (const { c, e } of deals) { const [a, b, good] = [c.who, c.other, e?.made ?? e?.good];
    if (!inTown(a) || !inTown(b) || done.has(b * 999 + a) || thingOf(good) < 0) continue;
    if (!deals.some((x) => x.c.who === b && x.c.other === a && (x.e?.made ?? x.e?.good) === good)) continue; done.add(a * 999 + b);
    const site = siteOf(c.at); if (site < 0 || !SITES[site].house) continue; items ??= log.list('ITEM', { d: day });
    const item = items.find((i) => i.good === good && i.holders?.filter((h) =>
      h.who === a || h.who === b).length >= 3);
    out.push({ spot: view(SITES[site]?.spot), at: c.at, site, who: [a, b], n: c.n, good, b: thingOf(good),
      ref: item ? `E${item.id}` : reason(log, play, a, 'circle', slot, c.ref, good),
      key: `round ${site}` }); }
  return out.filter((f, i, l) => l.findIndex((x) => x.site === f.site) === i);
}
function swap(play, log, slot) {
  const out = []; for (const c of cuesOf(play, slot, A.swap)) { const e = log.get(c.ref), site = stallOf(play, c, slot);
    if (e?.k !== 'SWAP' || !inTown(e.a) || !inTown(e.b) || site < 0 || site > 49 || thingOf(e.gaveGood) < 0) continue;
    out.push({ spot: view(SITES[site]?.spot), at: c.at, site, who: [e.a, e.b], n: e.gaveN, good: e.gaveGood, b: thingOf(e.gaveGood),
      ref: c.ref, key: `swap ${site}${site === MARKET ? ` ${c.who}` : ''}` }); }
  return out;
}
/** Three or more who swear to something that never happened, in one slot at one desk. */
function pointing(play, log, slot) {
  const l = cuesOf(play, slot, A.falseReport).filter((c) => inTown(c.who) && log.get(c.ref)?.true === false),
    who = [...new Set(l.map((c) => c.who))]; if (who.length < 3) return [];
  // whoever is named by another stands in front of them, as far as that can be done
  const line = []; let next = who[0]; while (line.length < who.length) { line.push(next); const about = l.find((c) =>
    c.who === next)?.other;
    next = who.includes(about) && !line.includes(about) ? about : who.find((w) => !line.includes(w)); }
  return [{ spot: 13, at: -1, site: COURT, who: line.slice(0, 5), refs: line.map((w) => l.find((c) => c.who === w).ref), n: who.length,
    good: null, ref: l[0].ref, key: 'pointing' }];
}
/** A tavern open at an hour it never used to be, in the dark or at daybreak, because its keeper chose so. */
function dawn(play, log, slot) {
  const h = slot % 12, b = read(play, log); if (h > 3 && h < 11) return []; b.hours ??= log.list('HOURS', { d: [play.firstDay,
    play.firstDay + 6] });
  const d = play.firstDay + Math.floor(slot / 12), out = [], n = firmsOf(play); for (const e of b.hours) {
    if (e.d !== d || !(e.mask & ~e.usual & 1 << h)) continue; const site = play.firms.site[slot * n + e.firm];
      if (!TAVERNS.includes(site)) continue;
    const who = []; for (let w = 0; w < LOCALS; w++) if (play.at[slot * play.P + w] === 256 + e.firm) who.push(w);
    // it was the keeper's own choice: another keeper may be here for a drink
    const purse = keeper(play, log, e.firm, slot), boss = who.find((w) => (purse < 0 || w === purse) && reason(log, play, w, 'shift', slot,
      null)); if (boss === undefined || who.length < 2) continue; const owner = reason(log, play, boss, 'shift', slot, null);
    out.push({ spot: view(SITES[site]?.spot), at: 256 + e.firm, site, who: [boss, ...who.filter((w) => w !== boss)], n: who.length,
      good: null, b: 0, ref: owner, key: `dawn ${site}` }); }
  return out.sort((x, y) => y.n - x.n);
}
/** Goods that came or went by night and were not declared. */
function dark(play, log, slot) {
  const c = cuesOf(play, slot, A.nightrun).find((x) => { const e = log.get(x.ref); return inTown(x.who) &&
    (e?.k === 'LANDING' ? !e.declared : e?.covert); });
  return c ? [{ spot: 1, at: -1, site: play.ship[slot] ? 37 : 5, who: [], n: c.n, good: goodName(c.good), b: play.ship[slot] ? 6 : 5,
    ref: c.ref,
    key: 'dark' }] : [];
}
/** Taken on and sent away by the same firm within seven days, or the other way about. */
function inout(play, log, slot) {
  const out = []; for (const c of cuesOf(play, slot, A.hire, A.dismiss)) { const e = log.get(c.ref), site = placeOf(play, c.at, slot);
    if (e?.k !== 'JOB' || !inTown(e.who) || site < 0 ||
    site > 42 || out.length > 1) continue; const other = log.list('JOB', { who: e.who, firm: e.firm,
      op: e.op === 'hire' ? 'dismiss' : 'hire', d: [e.d - 6, e.d] }).at(-1);
    if (other) out.push({ spot: view(SITES[site]?.spot), at: c.at, site, who: [e.who, c.who], n: 1, good: null, b: e.who, ref: c.ref,
      key: `inout ${site}` }); }
  return out.filter((f, i, l) => l.findIndex((x) => x.site === f.site) === i);
}

// ---- how they are played --------------------------------------------------------------------------------------------------------
const spot = { x: 0, z: 0, yaw: 0 };
/**
 * Leads somebody to a place of the gag's own, on foot, from wherever staging has them; out of the door, if they are not to be seen.
 * True once they stand there. A cut puts everybody in place at once. Whoever is too far away to come is left alone.
 */
function lead(set, p, who, x, z, yaw, o = {}) {
  if (!(who < p.n)) return false; let m = set.men.get(who), run = o.run ?? 2.3; if (!m) { const hid = p.marks[who] & HIDDEN,
    d = SITES[set.found.site].door;
    along(set.found.site, 0.15, 0.1, spot); if (!hid && !set.cut && Math.hypot(p.x[who] - x, p.z[who] - z) > 7) return false;
    m = set.cut ? { x, z, yaw } : hid ? { x: spot.x, z: spot.z, yaw: d.yaw } : { x: p.x[who], z: p.z[who], yaw: p.yaw[who] };
      set.men.set(who, m); }
  const dx = x - m.x, dz = z - m.z, l = Math.hypot(dx, dz), go = run * set.dt * set.pace, there = l <= Math.max(0.02, go);
  if (there) { m.x = x; m.z = z; } else { m.x += dx / l * go; m.z += dz / l * go; }
  let d = (there || o.slide ? yaw : Math.atan2(dx, dz)) - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += clamp(d, -set.dt * 12,
    set.dt * 12);
  p.x[who] = m.x; p.z[who] = m.z; p.yaw[who] = m.yaw; p.speed[who] = there || o.slide ? 0 : run * set.pace; p.marks[who] &= ~HIDDEN;
    p.look[who] = -1; p.prop[who] = 0;
  p.pose[who] = there || o.slide ? o.pose ?? pose.stand : run > 2.6 ? pose.run : pose.stand;
    if (o.face !== undefined) p.face[who] = o.face; return there;
}
/** The same, with the place given beside the door and `turn` 0 to the street, 1 along the wall away from the door, -1 towards it. */
const post = (set, p, who, x, z, turn, o) => { along(set.found.site, x, z, spot); const side = AT.side[set.found.site];
  return lead(set, p, who, spot.x, spot.z, spot.yaw + turn * side * Math.PI / 2, o); };

/** Whoever stands idle between the gag and the audience steps aside, and stays there: staging lets them go on from where they are. */
function clear(set, p, players) {
  const c = WIDTH[set.found.gag]; if (!c) return; const site = set.found.site, [X, Z] = middle(site, SEAT[set.found.gag]),
    side = AT.side[site];
  along(site, X, Z, spot); const { x, z, yaw } = spot, cos = Math.cos(yaw), sin = Math.sin(yaw), step = 1.5 * set.dt * set.pace;
  for (let i = 0; i < p.n; i++) { const dx = p.x[i] - x, dz = p.z[i] - z; if (dx * dx + dz * dz > 6 || p.marks[i] & HIDDEN ||
    players.has(i)) continue;
    const u = dx * cos - dz * sin, v = dx * sin + dz * cos; if (Math.abs(u) > c || v < -0.1 || v > 1.9 || p.speed[i] > 0.1 ||
      p.pose[i] === pose.sit) continue;
    const way = Math.abs(u) > 0.15 ? Math.sign(u) : i & 1 ? side : -side; p.x[i] += way * step * cos; p.z[i] -= way * step * sin;
    p.speed[i] = 1.5; p.yaw[i] = Math.atan2(way * cos, -way * sin); }
}
const WIDTH = { signboard: 1.4, 'new name': 1.1, 'chalk line': 1.9, 'back door': 1.3, 'round and round': 1.4, swap: 1.9,
  'dawn lamps': 1.3 },
  SEAT = { signboard: 'signboard', 'new name': 'name', 'chalk line': 'chalk', 'back door': 'back', 'round and round': 'round', swap: 'swap',
    'dawn lamps': 'dawn' };
/** Two people make these: without the second there is no joke. */
const PAIR = new Set(['round and round', 'swap', 'back door']);
/** In sight, and too far away to be fetched: without them there is no gag, and nobody jumps. */
function far(set, p, who) {
  if (set.men.has(who) || !(who < p.n) || p.marks[who] & HIDDEN) return false; const { site, gag } = set.found;
  along(site, ...middle(site, SEAT[gag]), spot); return Math.hypot(p.x[who] - spot.x, p.z[who] - spot.z) > 6; }
/** Drinkers on their benches do not step aside, and a pair of scales behind them says nothing. */
function hemmed(set, p) {
  if (set.men.size) return false; const { site, gag } = set.found; along(site, ...middle(site, SEAT[gag]), spot); let sat = 0;
  for (let i = 0; i < p.n; i++) if (p.pose[i] === pose.sit && !(p.marks[i] & HIDDEN) && Math.hypot(p.x[i] - spot.x,
    p.z[i] - spot.z) < 2.4) sat++;
  return sat > 1; }
/** Where a gag stands, for the camera. Nothing for those that are best found by following somebody. */
function place(gag, site) {
  if (SEAT[gag]) along(site, ...middle(site, SEAT[gag]), spot);
  else if (gag === 'faces' || gag === 'in and out' || gag === 'dark lanterns') { spot.x = SITES[site].door.x; spot.z = SITES[site].door.z; }
  else return null;
  return { x: spot.x, z: spot.z }; }

const PLAY = {
  signboard(set, k, { people: p }) { const [X, Z] = middle(set.found.site, 'signboard'), [w, ...buyers] = set.found.who, on = k > 0.2 &&
    k < 0.93;
    const there = post(set, p, w, X + 0.86, Z - 0.05, on ? -0.25 : -0.8, { pose: k < 0.12 ? pose.sneak : on ? pose.hawk : pose.holdup,
      face: face.sly }); if (there && k < 0.12) p.prop[w] = BRUSH;
    buyers.forEach((c, i) => { if (post(set, p, c, X - 0.88 - i * 0.55, Z + 0.1 + i * 0.3, 0.75, {
      pose: on ? (k < 0.4 ? pose.cheer : pose.point) : pose.shrug, face: on ? face.glee :
      face.worry }) && on && k > 0.6) p.pose[c] = pose.laugh; }); },
  barrows(set, k, { people: p }) { const w = set.found.who[0]; if (p.marks[w] & HIDDEN) return false; p.prop[w] = BARROW;
    p.pose[w] = pose.push; return true; },
  name(set, k, { people: p }) { const [X, Z] = middle(set.found.site, 'name'), w = set.found.who[0], out = k > 0.62 && k < 0.92;
    post(set, p, w, X + (out ? 0.78 : 0), Z - (out ? 0.05 : 0.2), out ? -0.15 : 0, {
      pose: out ? (k < 0.68 ? pose.sneak : pose.laugh) : pose.stand, face: face.sly, run: 1.9 }); },
  chalk(set, k, { people: p }) { const [X, Z] = middle(set.found.site, 'chalk'), w = set.found.who[0], e = k < 0.5 ? -1 : 1; post(set, p,
    w, X + e * 0.98, Z - 0.36, 0, { pose: pose.hawk, face: face.glee, run: 3.6 }); },
  back(set, k, { people: p }) { const [X, Z] = middle(set.found.site, 'back'), [w, c] = set.found.who, inside = set.inside; if (!inside) {
    if (post(set, p, w, X, Z - 0.42, 0, { pose: pose.sneak, face: face.sly })) {
    set.inside = true; set.age = 0; } } else p.marks[w] |= HIDDEN; const take = k > 0.5 && k < 0.72;
    if (post(set, p, c, X + 0.98, Z + 0.12, take ? -1 : 0.1, { pose: take ? pose.handover : k > 0.16 &&
      k < 0.5 ? pose.whisper : pose.sneak, face: face.sly })) { if (take) p.phase[c] = (k - 0.5) / 0.22;
      if (k > 0.68 && k < 0.95) p.prop[c] = propOf(set.found.good); } },
  round(set, k, { people: p }) { const [X, Z] = middle(set.found.site, 'round'), [a, b] = set.found.who, throws = [k < 0.2 || k > 0.9,
    k > 0.4 && k < 0.7];
    [a, b].forEach((w, i) => { if (post(set, p, w, X + (i ? 1 : -1) * 1.06, Z + 0.1, i ? -0.82 : 0.82, {
      pose: throws[i] ? pose.holdup : pose.cheer, face: face.glee }) && throws[i])
      p.phase[w] = 0.6; }); },
  swap(set, k, { people: p }) { const [X, Z] = middle(set.found.site, 'swap'), [a, b] = set.found.who, busy = [k > 0.08 && k < 0.24,
    k > 0.36 && k < 0.52];
    [a, b].forEach((w, i) => { if (post(set, p, w, X + (i ? 1 : -1) * 1.42, Z, i ? -0.85 : 0.85, {
      pose: busy[i] ? pose.handover : k > 0.62 && k < 0.95 ? pose.cheer : pose.listen, face: face.glee }) &&
      busy[i]) p.phase[w] = (k - (i ? 0.36 : 0.08)) / 0.16; }); },
  /** Down the courthouse steps in a line, everybody's great hand on the next one's back. The lowest has turned round. */
  pointing(set, k, { people: p }, row) { const l = set.found.who, n = l.length, d = SITES[COURT].door, last = n - 1;
    l.forEach((w, i) => { const [x0, z0, x1, z1] = STEPS, u = i / Math.max(4, last), turn = Math.atan2(x1 - x0, z1 - z0), low = i === last;
      const there = lead(set, p, w, d.x + x0 + (x1 - x0) * u, d.z + z0 + (z1 - z0) * u, low ? turn - 2.2 : turn, {
        pose: low ? pose.aghast : pose.point,
        face: low ? face.worry : face.cross, run: 2.4 });
      if (there && !low) row(k, w, idOf(set.found.refs[i])); }); return false; },
  dawn(set, k, snapshot) { const p = snapshot.people, { site, who } = set.found;
    snapshot.sites.lamp[site] = snapshot.sites.windows[site] = 255; snapshot.sites.shutters[site] = 0;
    for (const w of who) if (w < p.n && w !== who[0]) p.marks[w] |= MARKS.NIGHTCAP; const [X, Z] = middle(set.found.site, 'dawn');
    who.slice(1, 3).forEach((w, i) => { if (post(set, p, w, X + (i ? 1.25 : -1.25), Z + 0.15, i ? -0.6 : 0.6, { pose: k > 0.2 &&
      k < 0.75 ? pose.cheer : pose.laugh, face: face.glee })) p.prop[w] = MUG; }); },
  /** A rowing boat goes out from its mooring to the ship and comes back, under a bush. */
  dark(set, k, { boats: B }) { const j = set.found.b, a = Math.PI * 2 * k, x0 = B.x[j], z0 = B.z[j], y0 = B.yaw[j], near = Math.min(1,
    k * 9, (1 - k) * 9); if (j >= B.n) return false;
    B.x[j] = x0 - 1.4 * (1 - Math.cos(a)); B.z[j] = z0 + 1.25 * Math.sin(a); let d = Math.atan2(-1.25 * Math.cos(a),
      -1.4 * Math.sin(a)) - y0; d = Math.atan2(Math.sin(d), Math.cos(d));
    B.yaw[j] = y0 + d * near; B.lamp[j] = 70; return true; },
  inout(set, k, { people: p }) { const w = set.found.b,
    far = k < 0.045 ? 0 : k < 0.16 ? Math.sin((k - 0.045) / 0.115 * Math.PI / 2) : k < 0.6 ? 1 : k < 0.76 ? 1 - (k - 0.6) / 0.16 : 0,
    on = k > 0.045 &&
    k < 0.76, l = far * 2.15 - 0.1; if (!on && set.age > 0.02) { p.marks[w] |= HIDDEN; return true; } const s = flight(set.found.site);
      along(set.found.site, s * AT.side[set.found.site] * Math.sin(1.12) * l, 0.1 + Math.cos(1.12) * l, spot); const m = set.men.get(w) ??
      { yaw: spot.yaw }; set.men.set(w, m); m.x = spot.x; m.z = spot.z;
        m.yaw = spot.yaw + (k < 0.2 ? s * 1.12 : k < 0.6 ? s * 1.12 - s * Math.min(1, (k - 0.2) * 8) * 1.5 : -s * 0.4);
    p.marks[w] &= ~HIDDEN; p.x[w] = m.x; p.z[w] = m.z; p.yaw[w] = m.yaw; p.speed[w] = 0; p.look[w] = -1; p.prop[w] = k < 0.6 ? BUNDLE : 0;
      p.face[w] = k < 0.6 ? face.cross : face.worry;
    p.pose[w] = k < 0.2 || k > 0.58 ? pose.aghast : pose.shrug; return true; },
};
/** The owner in front with the sign, two under the shop, the rest behind with what was in it. */
function processionFrame(set, k, snapshot) {
  const p = snapshot.people, l = set.found.who, end = set.track.length, head = k * (end + PARADE[l.length - 1]);
  l.forEach((w, i) => { const d = head - PARADE[i]; if (w >= p.n) return; if (d < 0 || d > end) { p.marks[w] |= HIDDEN; return;
    } walk(set.track, d, 0); p.marks[w] &= ~HIDDEN;
    p.x[w] = spare.x; p.z[w] = spare.z; p.yaw[w] = spare.yaw; p.speed[w] = set.speed * set.pace; p.look[w] = -1; p.face[w] = face.glee;
      p.pose[w] = pose.carry; p.prop[w] = i === 0 ? SIGNBOARD : i < 3 ? 0 :
      [STOOL, BARREL, STOOL][i - 3]; });
}
const PARADE = [0, 1.75, 0.95, 2.9, 3.7, 4.5], STEPS = [-0.65, 0.6, 1.4, 3.5], own1 = (n) => PROPS.indexOf(n), [BRUSH, BARROW, MUG, BUNDLE,
  SIGNBOARD, STOOL, BARREL] = ['brush', 'barrow', 'mug', 'bundle',
  'signboard', 'stool', 'barrel'].map(own1);

const one = (all) => (play, log, slot) => all(play, log, slot)[0] ?? null;
/**
 * from: the most telling one of a slot, or null. all: every one of them. In the order in which they are served when there is not room for
 * everything: one door has one gag, and one person is in one of them.
 * stays: stands as long as there is a cause, slot after slot. secs: once through, for those that go round and round. most: how many at
 * once, and
 * on a phone. fast: worth showing while the clock races. beside: stands nowhere near a door. high: at a door, but above every awning.
 */
const gag = (all, frame, needs, o = {}) => ({ from: one(all), all, frame, needs, ...o });
export const GAGS = {
  hutches: gag(hutches, hutchFrame, ['HOLD', 'SOURCE'], { stays: true, fast: true }),
  queue: gag(queue, queueFrame, ['CLAIM'], { stays: true, fast: true }),
  'single file': gag(single, fileFrame, ['RELEASE']),
  lend: gag(lend, lendFrame, ['lend cues']),
  signboard: gag(signboard, PLAY.signboard, ['SALE'], { stays: true, secs: 6.5, most: [3, 2] }),
  faces: gag(faces, () => true, ['HOUSE'], { stays: true, secs: 1.6, once: true, most: [2, 1], fast: true, high: true }),
  barrows: gag(barrows, PLAY.barrows, ['SALE', 'CLAIM'], { stays: true, secs: 6, most: [3, 2], fast: true, beside: true }),
  'new name': gag(name, PLAY.name, ['FIRM'], { stays: true, secs: 7, most: [2, 1] }),
  'chalk line': gag(chalk, PLAY.chalk, ['FIRM'], { stays: true, secs: 4.4, most: [1, 1] }),
  'back door': gag(back, PLAY.back, ['SALE'], { stays: true, secs: 6, most: [2, 1] }),
  procession: gag(procession, processionFrame, ['FIRM']),
  'round and round': gag(round, PLAY.round, ['SALE', 'GIFT'], { stays: true, shut: [21], secs: 2.8, most: [2, 1] }),
  swap: gag(swap, PLAY.swap, ['SWAP'], { stays: true, secs: 5.5, most: [1, 1] }),
  'pointing queue': gag(pointing, PLAY.pointing, ['REPORT'], { stays: true, secs: 6, most: [1, 1] }),
  'dawn lamps': gag(dawn, PLAY.dawn, ['HOURS', 'WHY'], { stays: true, secs: 4, most: [1, 1] }),
  'dark lanterns': gag(dark, PLAY.dark, ['LANDING', 'SALE'], { stays: true, secs: 11, once: true, most: [1, 1], beside: true }),
  'in and out': gag(inout, PLAY.inout, ['JOB'], { stays: true, shut: [17], secs: 5.4, most: [1, 1] }) };
/** Who gets the door when two want it: the ones that make most people laugh first. */
const ORDER = ['signboard', 'round and round', 'procession', 'new name', 'back door', 'in and out', 'dawn lamps', 'pointing queue', 'swap',
  'chalk line',
  'barrows', 'faces', 'dark lanterns', 'queue', 'hutches', 'single file', 'lend'], CAST = { 'new name': 1, 'in and out': 1 };

// ---- ways and animals --------------------------------------------------------------------------------------------------------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const spare = { x: 0, z: 0, yaw: 0 };
/** points: x, z, x, z, ... Adds the running length, so that walk() can find any distance on it. */
export function track(points) {
  const n = points.length >> 1, at = new Float32Array(n);
  for (let i = 1; i < n; i++) at[i] = at[i - 1] + Math.hypot(points[i * 2] - points[i * 2 - 2], points[i * 2 + 1] - points[i * 2 - 1]);
  return { points, at, length: Math.max(0.01, at[n - 1]) };
}
function walk({ points: q, at }, d, aside) {
  let i = 1; while (i < at.length - 1 && (at[i] < d || at[i] === at[i - 1])) i++;
  const l = at[i] - at[i - 1] || 1, u = Math.min(1, Math.max(0, (d - at[i - 1]) / l)), dx = (q[i * 2] - q[i * 2 - 2]) / l,
    dz = (q[i * 2 + 1] - q[i * 2 - 1]) / l;
  spare.x = q[i * 2 - 2] + dx * l * u - dz * aside; spare.z = q[i * 2 - 1] + dz * l * u + dx * aside; spare.yaw = Math.atan2(dx, dz);
}
const count = new Uint16Array(BEASTS.length), limit = new Uint16Array(BEASTS.length); let most = 220, own = 0;
/** One more animal. If the limit for its kind is used up, it takes the place of a loose one that staging drew. */
function add(snapshot, kind, x, z, yaw, speed, held) {
  const b = snapshot.beasts; let i = b.n;
  if (count[kind] < limit[kind] && b.n < most) { b.n++; count[kind]++; } else {
    for (i = own - 1; i >= 0 && (b.kind[i] !== kind || b.held[i] >= 0); i--);
    if (i < 0) return; own = i; }
  b.kind[i] = kind; b.x[i] = x; b.z[i] = z; b.yaw[i] = yaw; b.speed[i] = speed; b.pose[i] = held < 0 && speed < 0.25 ? 1 : 0;
  b.held[i] = held;
}
const ENDS = [...STAIRS.flatMap((s) => [[s[0], s[1]], [s[3], s[4]]]), ...Object.values(STREETS).flatMap((l) => [l[0], l.at(-1)])];
/** Where animals leave the picture: the end of a street or of some stairs, not far, and on the level of the door if there is one. */
function wayOut(door) {
  const y = ground(door.x, door.z); let best = ENDS[0], cost = Infinity;
  for (const e of ENDS) { const d = Math.hypot(e[0] - door.x, e[1] - door.z), c = Math.abs(d - 8) + Math.abs(ground(e[0], e[1]) - y) * 3;
    if (c < cost) { cost = c; best = e; } }
  return { x: best[0], z: best[1] };
}

// ---- who is on when ---------------------------------------------------------------------------------------------------------------
/** A stop's slot counted from Monday midnight. Its `slot` may be the hour of its `day`, as in the log, or already that. */
export const slotOf = (stop, play) => (stop.slot >= 12 || stop.day === undefined ? stop.slot : (stop.day - play.firstDay) * 12 + stop.slot);
/**
 * Stops that fall into the same slot share it, in their order, so that each has its own piece of the clock.
 * from, to: that piece. cue: the moment the act begins, after the camera has arrived.
 */
export function shares(stops, play) {
  return stops.map((stop) => {
    const slot = slotOf(stop, play), same = stops.filter((x) => slotOf(x, play) === slot), i = same.indexOf(stop), w = 1 / same.length,
      from = slot + i * w;
    return { stop, slot, from, to: from + w, cue: from + w * 0.15 }; });
}
/** When each door opens, 0..1 within the slot. A stop's own person waits for the camera; the rest open during the stop about the spread. */
function onsets(found, slot, parts, sum) {
  const here = parts.filter((p) => p.slot === slot), rest = [], out = new Map();
  for (const f of found) { const p = here.find((x) => x.stop.who === f.who[0]); if (p) out.set(f, p.cue - slot); else rest.push(f); }
  const spread = here.find((p) => p.stop.kind === 'spread'), a = spread ? spread.cue - slot : here.length ? here[0].cue - slot + 0.05 :
    0.08, z = spread ? spread.from - slot + (spread.to - spread.from) * 0.8 : 0.85;
  const near = found.find((f) => f.who[0] === spread?.stop.who);
  if (near) { const d = SITES[near.site].door, far = (f) => Math.hypot(SITES[f.site].door.x - d.x, SITES[f.site].door.z - d.z);
    rest.sort((x, y) => far(x) - far(y)); }
  // a loan goes from hand to hand, so in its own order
  if (sum) { let t = here.length ? out.values().next().value ?? a : a; for (const f of found) { out.set(f, t); t += 0.22; } }
  else rest.forEach((f, i) => out.set(f, a + (z - a) * (i / Math.max(1, rest.length))));
  return out;
}

/**
 * One runner for each week. fill() is called every frame, after staging's.
 * mode: hold, sweep, cut (somebody jumped to this slot), card (the clock stands: animals slow down and stop, in step).
 */
export function createGags({ play, log, routes, stops = [], phone = false }) {
  const parts = shares(stops, play), slots = new Map(), ways = new Map(), rows = phone ? 12 : 24;
  let people0 = null, now = -1, waiting = [], active = [], stand = [], calm = 1;
  const way = (site, to) => {
    const key = `${site} ${to ?? ''}`; if (ways.has(key)) return ways.get(key);
    const from = routes.door(site), end = to !== undefined ? routes.door(to) : site === ARCH ? { x: 4.2, z: -3.7 } : wayOut(from),
      way = routes.path(from, end, 60) ?? (to !== undefined && routes.path(from, wayOut(from), 60));
    const t = way && track([...inside(site), ...way, ...(to !== undefined ? inside(to) : [])]); ways.set(key, t); return t; };
  /** A point just behind a door, so that whoever uses it is seen to come out or go in. */
  const inside = (site) => { const e = routes.exits?.().find((x) => x.site === site && !x.back); return e ? e.in : []; };
  /** Everything that has a cause in this slot. x, z: where to look, for the gags that stay in one place. */
  const at = (slot) => {
    if (!slots.has(slot)) slots.set(slot,
      Object.entries(GAGS).flatMap(([name, g]) => g.all(play, log, slot).filter((f) => !g.stays || g.beside || g.high ||
        !(BLIND.includes(f.site) || g.shut?.includes(f.site)))
        .map((found) => ({ gag: name, ...found, ...place(name, found.site) }))));
    return slots.get(slot); };
  // star: a stop is about this one, so it is drawn first, whatever else has to be left out
  const start = (found, on) => {
    const star = parts.some((p) => found.who.includes(p.stop.who) && p.slot === Math.floor(on)), gag = GAGS[found.gag];
    const b = found.gag === 'hutches' ? Math.min(99, Math.ceil(found.n / 4)) + 100 * BEASTS.indexOf(found.good)
      : found.gag === 'queue' ? found.who.length : found.b ?? found.to ?? found.who[0];
    return { found, star, on, b, gag, no: GAG_IDS.indexOf(found.gag), id: idOf(found.ref), track: null, secs: gag.secs ?? 1.2,
      men: new Map(),
      age: 0, pace: 1, ends: false, late: 0, dt: 0, cut: false, rank: (star ? 0 : 100) + ORDER.indexOf(found.gag) }; };
  /** The way is looked for only when a door opens: a search takes a few milliseconds, and thirty doors may open in one slot. */
  const lay = (s) => { const { gag, site, to, n, good } = s.found; s.track = way(site, to); if (!s.track) return null;
    const l = s.track.length;
    if (gag === 'procession') { s.secs = clamp((l + PARADE[n - 1]) / 1.5, 6, 15); s.speed = (l + PARADE[n - 1]) / s.secs; }
    else s.secs = gag === 'lend' ? l / RUN : (l + n * GAP[good]) / PACE[good];
    return s.track; };
  function enter(slot, cut) {
    now = slot; const here = at(slot), files = here.filter((f) => f.gag === 'single file'), loans = here.filter((f) => f.gag === 'lend');
    const on = new Map([...onsets(files, slot, parts, false), ...onsets(loans, slot, parts, true)]);
    for (const f of here) if (f.gag === 'procession') on.set(f, (parts.find((p) => p.slot === slot &&
      p.stop.who === f.who[0])?.cue ?? slot + 0.05) - slot);
    const chain = cut ? [] : waiting.filter((s) => s.found.gag === 'lend');             // a chain of loans is followed to its end
    waiting = [...chain, ...[...on].map(([f, t]) => start(f, slot + t)).sort((x, y) => x.on - y.on)];
    const steady = here.filter((f) => GAGS[f.gag].stays);
    for (const s of stand) { const f = steady.find((x) => x.key === s.found.key);
      if (f) { const fresh = start(f, slot); Object.assign(s, { found: f, b: fresh.b, id: fresh.id, on: fresh.on, star: fresh.star,
        rank: fresh.rank, ends: false }); }
      else s.ends = true; }
    for (const f of steady) if (!stand.some((s) => s.found.key === f.key)) { const s = start(f, slot); s.cut = cut; if (cut &&
      !f.gag.includes('dark') &&
      (!s.gag.secs || s.gag.once)) s.age = s.secs; stand.push(s); }
    stand.sort((x, y) => x.rank - y.rank);
  }
  const doors = new Set(), players = new Set(), shown = new Uint8Array(GAG_IDS.length);
  /** One door has one gag, one person is in one of them, and there are never too many of a kind. Asked in the order of their rank. */
  const room = (s, mode) => { const { gag: g, found: f, no } = s; if (mode === 'sweep' && !g.fast ||
    shown[no] >= g.most[phone ? 1 : 0]) return false;
    if (f.gag === 'barrows' && people0.marks[f.who[0]] & HIDDEN) return false; if (!g.beside && doors.has(f.site)) return false;
    if (SEAT[f.gag] && !s.cut && f.who.slice(0, PAIR.has(f.gag) ? 2 : 1).some((w) => far(s, people0, w))) return false;
    if (f.gag === 'swap' && hemmed(s, people0)) return false;
    const cast = f.gag === 'faces' ? [] : f.gag === 'dawn lamps' ? f.who.slice(1, 3) : f.who.slice(0, CAST[f.gag] ?? 9);
    if (cast.some((w) => players.has(w))) return false; for (const w of cast) players.add(w); if (!g.beside) doors.add(f.site);
      shown[no]++; return true; };
  const row = (sets, s, k, b = s.b, id = s.id) => { if (sets.n >= rows) return; const i = sets.n++; sets.gag[i] = s.no;
    sets.a[i] = s.found.site;
    sets.b[i] = b; sets.k[i] = k; sets.id[i] = id; };
  /** The thing lent is still on its way. The next lender waits for it: one cat cannot be in two doorways. */
  const busy = (good) => { for (const s of active) if (s.found.gag === 'lend' && s.found.good === good) return true; return false; };
  /** A lender may be taken over only behind a door or next to it: nobody jumps in sight of the audience. */
  const free = (s, p) => { const w = s.found.who[0];
    return w < p.n && (p.marks[w] & HIDDEN || Math.hypot(p.x[w] - s.track.points[0], p.z[w] - s.track.points[1]) < 1.2); };

  function fill(snapshot, slot, dt, mode) {
    const { sets, beasts, people } = snapshot, cut = mode === 'cut',
      // a card lands on the stroke of the next slot, but it is still about the one before
      whole = clamp(mode === 'card' ? Math.ceil(slot) - 1 : Math.floor(slot), 0, SLOTS - 1);
    people0 = people; if (cut) { active = []; stand = []; now = -1; }
    if (whole !== now) enter(whole, cut);
    calm = mode === 'card' ? Math.max(0, calm - dt * 0.8) : Math.min(1, calm + dt * 2); const rate = mode === 'sweep' ? 3 : calm * calm;
    sets.n = 0; own = beasts.n; most = phone ? 160 : 220;
    for (let i = 0; i < BEASTS.length; i++) { count[i] = 0; limit[i] = MOST[BEASTS[i]] / (phone && (i === 0 || i === 2) ? 2 : 1); }
    for (let i = 0; i < beasts.n; i++) count[beasts.kind[i]]++;
    for (let i = 0, laid = 0; i < waiting.length && (cut || !laid); i++) {
      const s = waiting[i]; if (s.on > slot || (s.found.gag === 'lend' && busy(s.found.good))) continue;
      waiting.splice(i--, 1); if ((active.length >= rows && !s.star) || !lay(s)) continue;
      laid++; if (cut) s.age = (slot - s.on) * CLOCK; if (s.age >= s.secs) continue;
      if (s.star) active.unshift(s); else active.push(s); }
    for (let i = 0; i < active.length; i++) {
      const s = active[i];
      if (s.found.gag === 'lend' && s.age === 0 && !free(s, people)) { s.late += dt; if (s.late > 3) active.splice(i--, 1); continue; }
      s.age += dt * rate; s.pace = rate; if (s.age >= s.secs) { active.splice(i--, 1); continue; }
      const k = s.age / s.secs; s.gag.frame(s, k, snapshot); row(sets, s, k); }
    doors.clear(); players.clear(); shown.fill(0); for (const s of active) for (const w of s.found.who) players.add(w);
    for (let i = 0; i < stand.length; i++) {
      const s = stand[i], g = s.gag, last = g.secs === undefined;
                              // last: the two of wave 1 count their age up and stop
      s.age = last ? Math.max(0, Math.min(s.secs, s.age + (s.ends ? -2 * dt : dt) * Math.max(0.3, rate))) : s.age + dt * Math.min(1.5,
        rate);
      if (s.ends && (!last || s.age <= 0)) { stand.splice(i--, 1); continue; }
      if (!last && !room(s, mode)) { s.men.clear(); s.inside = false; continue; }
      const k = s.found.gag === 'queue' ? clamp(slot - s.on, 0, 0.999) : last || g.once ? Math.min(1, s.age / s.secs) : s.age / s.secs % 1;
        s.dt = dt; s.pace = rate;
      if (g.once && s.found.gag === 'dark lanterns' && k >= 1) continue;
      // hutches stand where the other gags of a door stand, so they make room while one of those is on
      if (last) { if (s.found.gag === 'hutches') { if (doors.has(s.found.site)) continue; doors.add(s.found.site); }
        if (!s.ends) g.frame(s, k, snapshot); row(sets, s, k); }
      else { if (g.frame(s, k, snapshot, (...a) => row(sets, s, ...a)) !== false) row(sets, s, k);
        clear(s, people, players); s.cut = false; } }
  }
  return { fill, at };
}
