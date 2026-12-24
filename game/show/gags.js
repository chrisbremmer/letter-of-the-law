// Sight gags: what must read with the sound off (CONTRACTS 11.3). Called by director.js, every frame, after staging has filled the
// snapshot.
// Each gag finds its cause in the playback and the log, and ends with it. No cause, no gag. `from` decides that there is one, `frame`
// draws it.
// Wave 1 has hutches, queue, single file and lend.
//
// FOR cast (stage/sets.js). One row of snapshot.sets is one set piece:
//   gag   index into GAG_IDS below. The numbers never change.
//   a     site id (data/sites.js): stand the piece at SITES[a].door. 39 is the arch, 31 the granary, 32 the courthouse.
//   k     0..1, how far it has got. When it is over, the row is gone.
//   id    the event that caused it. Hand it back from pick().
//   b     differs:   hutches      number of hutches + 100 * animal (0 rat, 1 cat, 2 hen, 3 pig, 4 goose). k: how many stand yet, 1 = all
//                    queue        people in line. k: the share of them already paid (coins pile up on the desk)
//                    single file  who opened the door. k: the animals come out from 0 to 1. At 39 the arch front swings open
//                    lend         site of the borrower. k: the way from door a to door b
// Animals and people of a gag are in snapshot.beasts and snapshot.people as usual. A set piece is only the wood around them.
import * as DATA from '../sim/data.js';
import { SITES, HOMES } from '../data/sites.js';
import { STAIRS, STREETS, ground } from '../stage/layout.js';
import { POSES } from '../stage/people.js';
import { PROPS } from '../stage/props.js';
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
const poses = Object.keys(POSES), HOLD_UP = find(poses, 'holdup', 'cheer'), PROP = { bread: 'loaf', cake: 'loaf', wood: 'log', ale: 'mug',
  gin: 'mug', cordial: 'mug', grain: 'sack' };
const propOf = (good) => Math.max(0, PROPS.indexOf(PROP[good] ?? good)), goodName = (i) => Object.keys(DATA.GOODS ?? {})[i] ?? null;
const siteOf = (home) => (home >= 0 && home < HOMES.length ? HOMES[home].site : -1), idOf = (ref) => Number(ref.slice(1)) || 0;

// ---- reading the week once ------------------------------------------------------------------------------------------
const books = new WeakMap();
/** What the gags need from a week, worked out once: who lives where, the claims by slot, and who held how many animals when. */
function read(play, log) {
  let b = books.get(play); if (b && b.log === log) return b;
  const { P, firstDay } = play, home = new Int16Array(P).fill(-1), claims = new Map(), held = [], freed = [];
  for (let who = 0; who < P; who++) for (let s = 0; s < SLOTS && home[who] < 0; s++) { const at = play.at[s * P + who];
    if (at >= 0 && at < 256 && play.flags[s * P + who] & 1) home[who] = at; }
  for (const c of play.cues) if (c.act === RELEASE && c.at >= 0 && c.at < 256 && home[c.who] < 0) home[c.who] = c.at;
  // Ids run on without gaps, so one known event of the week leads to all the others.
  const week = log.ask({ get: 'term', where: { d: firstDay }, of: 'week' }),
    some = week === null ? null : log.ask({ k: 'TREASURY', where: { week }, get: 'first', of: 'id' });
  const take = (e) => {
    const s = (e.d - firstDay) * 12 + e.s;
    if (e.k === 'CLAIM' && s >= 0 && e.who >= 0) { if (!claims.has(s)) claims.set(s, []); claims.get(s).push(e); }
    if (e.k === 'RELEASE') freed.push({ s, who: e.who, good: e.good, n: e.n }); };
  if (some !== null) for (const step of [-1, 1]) for (let id = step < 0 ? some : some + 1, e;
    (e = log.get(`E${id}`)) && (e.d >= firstDay - 1 && e.d < firstDay + 7); id += step) take(e);
  // Animals in the house: the evening counts of this week, and those of the week before for Monday.
  const bred = new Map(), born = (who, good) => { const key = `${who} ${good}`;
    if (!bred.has(key)) bred.set(key, log.ask({ k: 'SOURCE', where: { who, good }, get: 'sum', of: 'born' })); return bred.get(key); };
  if (week !== null) for (const w of [week - 1, week]) for (let i = 0, r; (r = log.get(`HOLD:${w}:${i}`)); i++) {
    if (r.who < 0 || r.n < 1 || !BEASTS.includes(r.good) || !(born(r.who, r.good) > 0)) continue;
    const s = (r.d - firstDay) * 12 + r.s; if (s < -12) continue;
    let m = held.find((x) => x.s === s); if (!m) held.push(m = { s, rows: [] }); m.rows.push({ who: r.who, good: r.good, n: r.n }); }
  held.sort((x, y) => x.s - y.s);
  books.set(play, b = { log, home, claims, held, freed }); return b;
}

// ---- the four gags of wave 1 ---------------------------------------------------------------------------------------------
/** At least three animals, some of them born there, in one home. They stay until the owner lets them go. */
function hutches(play, log, slot) {
  const b = read(play, log), m = b.held.findLast((x) => x.s <= slot); if (!m) return [];
  const homes = new Map();
  for (const r of m.rows) {
    let n = r.n; for (const f of b.freed) if (f.who === r.who && f.good === r.good && f.s >= m.s && f.s < slot) n -= f.n;
    const at = b.home[r.who]; if (n <= 0 || at < 0) continue;
    const key = `${at} ${r.good}`, h = homes.get(key) ?? { at, good: r.good, n: 0, who: [] }; h.n += n; h.who.push(r.who);
    homes.set(key, h); }
  const best = new Map(); for (const h of homes.values()) if (h.n >= 3 && h.n > (best.get(h.at)?.n ?? 0)) best.set(h.at, h);
  return [...best.values()].sort((x, y) => y.n - x.n).map((h) => { const site = siteOf(h.at);
    return { ...h, n: Math.floor(h.n), spot: site === ARCH ? 18 : SITES[site].spot, site,
      ref: log.ask({ k: 'SOURCE', where: { who: h.who, good: h.good }, get: 'last' }), key: `hutches ${h.at}` }; });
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

const one = (all) => (play, log, slot) => all(play, log, slot)[0] ?? null;
/** from: the most telling one of a slot, or null. all: every one of them. */
export const GAGS = {
  hutches: { from: one(hutches), all: hutches, frame: hutchFrame, needs: ['HOLD', 'SOURCE'] },
  queue: { from: one(queue), all: queue, frame: queueFrame, needs: ['CLAIM'] },
  'single file': { from: one(single), all: single, frame: fileFrame, needs: ['RELEASE'] },
  lend: { from: one(lend), all: lend, frame: lendFrame, needs: ['lend cues'] } };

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
  let now = -1, waiting = [], active = [], stand = [], calm = 1;
  const way = (site, to) => {
    const key = `${site} ${to ?? ''}`; if (ways.has(key)) return ways.get(key);
    const from = routes.door(site), end = to !== undefined ? routes.door(to) : site === ARCH ? { x: 4.2, z: -3.7 } : wayOut(from),
      way = routes.path(from, end, 60);
    const t = way && track([...inside(site), ...way, ...(to !== undefined ? inside(to) : [])]); ways.set(key, t); return t; };
  /** A point just behind a door, so that whoever uses it is seen to come out or go in. */
  const inside = (site) => { const e = routes.exits?.().find((x) => x.site === site && !x.back); return e ? e.in : []; };
  /** Everything that has a cause in this slot. */
  const at = (slot) => {
    if (!slots.has(slot)) slots.set(slot,
      Object.entries(GAGS).flatMap(([name, g]) => g.all(play, log, slot).map((found) => ({ gag: name, ...found }))));
    return slots.get(slot); };
  // star: a stop is about this one, so it is drawn first, whatever else has to be left out
  const start = (found, on) => {
    const star = parts.some((p) => p.stop.who === found.who[0] && p.slot === Math.floor(on));
    const b = found.gag === 'hutches' ? Math.min(99, Math.ceil(found.n / 4)) + 100 * BEASTS.indexOf(found.good)
      : found.gag === 'queue' ? found.who.length : found.to ?? found.who[0];
    return { found, star, on, b, gag: GAGS[found.gag], no: GAG_IDS.indexOf(found.gag), id: idOf(found.ref), track: null, secs: 1.2,
      age: 0, pace: 1, ends: false, late: 0 }; };
  /** The way is looked for only when a door opens: a search takes a few milliseconds, and thirty doors may open in one slot. */
  const lay = (s) => { const { gag, site, to, n, good } = s.found; s.track = way(site, to);
    if (s.track) s.secs = gag === 'lend' ? s.track.length / RUN : (s.track.length + n * GAP[good]) / PACE[good]; return s.track; };
  function enter(slot, cut) {
    now = slot; const here = at(slot), files = here.filter((f) => f.gag === 'single file'), loans = here.filter((f) => f.gag === 'lend');
    const on = new Map([...onsets(files, slot, parts, false), ...onsets(loans, slot, parts, true)]);
    const chain = cut ? [] : waiting.filter((s) => s.found.gag === 'lend');             // a chain of loans is followed to its end
    waiting = [...chain, ...[...on].map(([f, t]) => start(f, slot + t)).sort((x, y) => x.on - y.on)];
    const steady = here.filter((f) => f.gag === 'hutches' || f.gag === 'queue');
    for (const s of stand) { const f = steady.find((x) => x.key === s.found.key);
      if (f) { const fresh = start(f, slot); s.found = f; s.b = fresh.b; s.id = fresh.id; s.on = fresh.on; } else s.ends = true; }
    for (const f of steady) if (!stand.some((s) => s.found.key === f.key)) { const s = start(f, slot); if (cut) s.age = s.secs;
      stand.push(s); }
  }
  const row = (sets, s, k) => { if (sets.n >= rows) return; const i = sets.n++; sets.gag[i] = s.no; sets.a[i] = s.found.site;
    sets.b[i] = s.b; sets.k[i] = k; sets.id[i] = s.id; };
  /** The thing lent is still on its way. The next lender waits for it: one cat cannot be in two doorways. */
  const busy = (good) => { for (const s of active) if (s.found.gag === 'lend' && s.found.good === good) return true; return false; };
  /** A lender may be taken over only behind a door or next to it: nobody jumps in sight of the audience. */
  const free = (s, p) => { const w = s.found.who[0];
    return w < p.n && (p.marks[w] & HIDDEN || Math.hypot(p.x[w] - s.track.points[0], p.z[w] - s.track.points[1]) < 1.2); };

  function fill(snapshot, slot, dt, mode) {
    const { sets, beasts, people } = snapshot, cut = mode === 'cut',
      // a card lands on the stroke of the next slot, but it is still about the one before
      whole = clamp(mode === 'card' ? Math.ceil(slot) - 1 : Math.floor(slot), 0, SLOTS - 1);
    if (cut) { active = []; stand = []; now = -1; }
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
    for (let i = 0; i < stand.length; i++) {
      const s = stand[i]; s.age = Math.max(0, Math.min(s.secs, s.age + (s.ends ? -2 * dt : dt) * Math.max(0.3, rate)));
      if (s.ends && s.age <= 0) { stand.splice(i--, 1); continue; }
      const k = s.found.gag === 'queue' ? clamp(slot - s.on, 0, 0.999) : s.age / s.secs; if (!s.ends) s.gag.frame(s, k, snapshot);
      row(sets, s, k); }
  }
  return { fill, at };
}
