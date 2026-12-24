// The week as a piece of theatre: where the camera goes, how fast the clock runs, and when it stops for a card (CONTRACTS 10.3).
// main.js makes one, calls frame(dt) before every picture, and turns onStop and onEnd into the game's `arrive` and `ended`.
// It chooses what to show, never what happens. It knows nothing of the game's screens.
//
// Every frame: the director sets clock, light and notices; staging puts people, loose animals, windows and boats where the record has them;
// gags add what must read with the sound off; the director marks who it is about; stage.apply() draws.
import * as routes from './routes.js';
import * as snapshots from './snapshot.js';
import { createStaging as makeStaging, ordinary } from './staging.js';
import { createGags, shares } from './gags.js';
import * as DATA from '../sim/data.js';
import { SITES, HOMES } from '../data/sites.js';
import { ROSTER } from '../data/roster.js';
import { ground } from '../stage/layout.js';

const { ACTIONS } = DATA, SLOTS = 84, END = SLOTS - 0.001, { HIDDEN, CULPRIT, CHOSEN } = snapshots.MARKS;
// GOAL: how long a week should last with 0, 1, 2 or 3 stops, cards not counted
const LONGEST = 30, FIRST_MS = 9000, GOAL = [30000, 38000, 46000, 52000];
// by spot
const SHOT = ['wide', 'quay', 'lane', 'lane', 'lane', 'lane', 'lane', 'stalls', 'stalls', 'close', 'lane', 'lane', 'granary', 'court',
  'quay', 'quay', 'lane', 'lane', 'arch', 'court'];
// what a pixel of dragging does to the camera: stage/camera.js
const DRAG = [0.0032, 0.0026];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** How dark it is, 0..1, at an hour of the day: golden by seven, dark by nine. */
export const darkness = (hour) => { const h = ((hour % 24) + 24) % 24;
  return h < 12 ? 1 - smooth((h - 4.2) / 2.6) : smooth((h - 17.5) / 3.5); };
const { hourAt } = snapshots;
/** The hour part of the way through a segment. However many days a sweep skips, the light passes through one night at most. */
export function hourIn(seg, k) {
  if (seg.kind !== 'sweep') return hourAt(seg.from + (seg.to - seg.from) * k);
  const nights = Math.floor(seg.to / 12) - Math.floor(seg.from / 12), a = hourAt(seg.from); let b = hourAt(seg.to);
  // to a later evening the light goes straight there: another turn of the clock would bring a second nightfall
  if (nights > 0 && !(b > 12 && darkness(b) >= 0.5 && (a < 12 || darkness(a) < 0.5))) b += 24;
  return (a + (b - a) * k) % 24;
}

// ---- in clear view -------------------------------------------------------------------------------------------------------
// Doors open behind awnings and behind the roofs of the street below. So the one a stop is about steps out to the nearest place that the
// camera can see. Boxes as kit.js and town.js build them: middle, turn, half width, half depth, height of the eaves, rise of the roof.
const BLOCKS = [...SITES.filter((s) => s.house).map(({ house: h }) => ({ x: h.x, z: h.z, yaw: h.yaw, w: h.w / 2 + 0.25, d: h.d / 2 + 0.3,
  top: ground(h.x, h.z) + 0.2 + 1.75 * (1 + 0.94 * (h.floors - 1)), rise: 0.62 * Math.max(h.w, h.d) })),
...SITES.flatMap((s) => s.stalls ?? []).map(([x, z, yaw]) => ({ x: x + Math.sin(yaw) * 0.95, z: z + Math.cos(yaw) * 0.95, yaw,
  w: 1.3, d: 0.95, top: ground(x, z) + 2.1, rise: 0 }))];
function inBlock(x, y, z) {
  for (const b of BLOCKS) {
    const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 9 || y > b.top + b.rise) continue;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), u = Math.abs(dx * c - dz * s) / b.w, v = Math.abs(dx * s + dz * c) / b.d;
    if (u < 1 && v < 1 && y < b.top + b.rise * (1 - Math.min(u, v))) return true; }
  return false;
}
/** Can the camera see head and chest of somebody here? Two lines of sight, as in the shots of stage/camera.js: the face, and the act. */
export function inView(x, z) {
  const y0 = ground(x, z), steep = z < -6 && y0 < 8.4 ? 1 : 0;
  for (const [az, el, far] of [[-0.14, 0.26 + 0.2 * steep, 9], [-0.21, 0.34 + 0.3 * steep, 18]]) {
    const dx = Math.sin(az) * Math.cos(el), dy = Math.sin(el), dz = Math.cos(az) * Math.cos(el);
    for (const up of [0.55, 1.15]) for (let d = 0.3; d < far; d += 0.3) {
      const X = x + dx * d, Y = y0 + up + dy * d, Z = z + dz * d; if (Y < ground(X, Z) || inBlock(X, Y, Z)) return false; } }
  return true;
}
/** The nearest place in view that can be reached in a straight line, away from other people, or null. */
export function vantage(x, z, people, who) {
  let best = null, cost = Infinity; const y = ground(x, z);
  for (let i = 0; i < 160; i++) {
    const far = 0.4 + 0.4 * Math.floor(i / 16), a = i * Math.PI / 8, X = x + Math.sin(a) * far, Z = z + Math.cos(a) * far;
    let c = far + Math.max(0, z - Z) * 3;                                        // not back into the doorway
    if (c >= cost || Math.abs(ground(X, Z) - y) > 0.3) continue;
    for (let j = 0; people && j < people.n; j++) if (j !== who && !(people.marks[j] & HIDDEN)) {
      const dx = people.x[j] - X, dz = people.z[j] - Z; if (Math.abs(dx) < 0.6 && dz > -0.6 && dz < 1.8) c += 1; }
    let out = false, free = true;                                                // the first stride may lead over the doorstep
    for (let d = 0.2; d <= far + 0.01 && free; d += 0.2) {
      const ok = routes.walkable(x + Math.sin(a) * d, z + Math.cos(a) * d); out ||= ok; free = ok || (!out && d < 1.3); }
    if (free && out && c < cost && inView(X - 0.25, Z) && inView(X + 0.25, Z)) { cost = c; best = { x: X, z: Z }; } }
  if (best) return best;
  // a garden behind a tall house: the nearest spot that the camera can see into from somewhere else
  const seen = angleFor('face', x, z); if (seen[2] < 5) return null;
  for (let ring = 1; ring < 5; ring++) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, X = x + Math.sin(a) * ring, Z = z + Math.cos(a) * ring; let free = Math.abs(ground(X, Z) - y) <= 0.3;
    for (let d = 0.5; d <= ring && free; d += 0.5) free = routes.walkable(x + Math.sin(a) * d, z + Math.cos(a) * d);
    if (!free) continue; const c = angleFor('face', X, Z)[2]; if (c < 5 && c + ring * 0.3 < cost) { cost = c + ring * 0.3; best = { x: X, z: Z }; } }
  return best;
}

// Shots that go all the way to their subject, as stage/camera.js has them: turn, height, distance, and how much higher they stand behind
// other houses. Roofs and trees stand in the way of some, so the camera walks round until it can see.
const ANGLES = { lane: [[-0.22, 0.42, 17, 0.36], [-0.18, 0.5, 31, 0.3]], face: [[-0.14, 0.26, 7.6, 0.2], [-0.14, 0.3, 14.2, 0.2]] };
const TURNS = [0, 0.14, -0.14, 0.28, -0.28, 0.42, -0.42, 0.56, -0.56], LIFTS = [0, 0.12, 0.24, 0.36, 0.5, 0.6];
/** How far to turn and lift the camera so that it sees whoever stands here: [turn, lift], in radians. The least that will do.
 * Third comes what is still in the way: under 5, face and hands are seen. */
export function angleFor(name, x, z, phone = false) {
  const shot = ANGLES[name]?.[phone ? 1 : 0]; if (!shot) return null;
  const y0 = ground(x, z), hid = z < -6 && y0 < 8.4 ? 1 : z < -12 ? 0.8 : 0, [az0, base, far, steep] = shot, el0 = base + steep * hid;
  let best = null, cost = Infinity;
  for (const lift of LIFTS) for (const turn of TURNS) {
    const az = az0 + turn, el = el0 + lift; let c = Math.abs(turn) * 1.6 + lift * 2; if (c >= cost || az > 0.42 || az < -0.7 || el > 1.021) continue;
    const dx = Math.sin(az) * Math.cos(el), dy = Math.sin(el), dz = Math.cos(az) * Math.cos(el);
    // the face and the hands must be seen; what stands beside them ought to be
    for (const [side, up, price] of [[0, 1.15, 9], [0, 0.45, 5], [-0.7, 0.9, 1.2], [0.7, 0.9, 1.2], [-1.5, 0.7, 0.5], [1.5, 0.7, 0.5]]) {
      const X0 = x + side * Math.cos(az), Z0 = z - side * Math.sin(az);
      for (let d = 0.5; d <= far; d += 0.45) { const X = X0 + dx * d, Y = y0 + up + dy * d, Z = Z0 + dz * d; if (Y > y0 + 14) break;
        if (Y < ground(X, Z) || inBlock(X, Y, Z)) { c += price * (d > far - 3 ? 1.5 : 1); break; } }
      if (c >= cost) break; }
    if (c < cost) { cost = c; best = [turn, lift, cost]; } }
  return best;
}

// ---- the plan -----------------------------------------------------------------------------------------------------------
/** The building a person is at, as the record has it, or -1. */
function siteAt(play, slot, who) {
  const i = Math.min(SLOTS - 1, Math.floor(slot)) * play.P + who, at = play.at[i];
  if (play.spot[i] === 18) return 39;
  if (at >= 256) return play.firms.site[Math.min(SLOTS - 1, Math.floor(slot)) * (play.firms.site.length / SLOTS) + at - 256] ?? -1;
  return at >= 0 && at < HOMES.length ? HOMES[at].site : -1;
}
/** x and z are extra: the doorstep, for shots that have no fixed place of their own. */
function focusOf(play, slot, who, spot) {
  const site = who >= 0 ? siteAt(play, slot, who) : SITES.find((s) => s.kind === 'landmark' && s.spot === spot)?.id ?? -1,
    d = SITES[site]?.door;
  return { who: who >= 0 ? who : undefined, spot, ...(d ? { x: d.x, z: d.z } : {}) };
}
/** The most telling daylight slot between two others, for a look round on the way. gags may be left out: then any street will do. */
function lookBetween(play, gags, lo, hi, mid, seen) {
  let best = null, top = -Infinity;
  for (let s = Math.ceil(lo); s <= hi; s++) {
    const h = s % 12; if (h < 4 || h > 8) continue;
    const found = gags?.at(s).find((f) => !seen.has(f.gag + f.site)) ?? null,
      worth = (found ? { queue: 30, lend: 26, hutches: 20, 'single file': 18 }[found.gag] ?? 10 : 0) - Math.abs(s - mid);
    if (worth > top) { top = worth; best = { slot: s, found }; } }
  if (!best) return null;
  const f = best.found; if (f) seen.add(f.gag + f.site);
  const spot = f ? f.spot : [8, 1, 3][seen.size % 3]; if (!f) seen.add(`plain ${seen.size}`);
  return { type: 'look', from: best.slot, to: best.slot + 0.9, spot, who: f && f.gag !== 'queue' ? f.who[0] : -1 };
}

/**
 * plan(week, stops) -> Segment[]. A pure function, so that tests can read the whole week without a stage.
 * Beyond the contract, a segment may have `cut` (jump there, no journey) and `still` (take the newspaper's picture when it ends).
 * One stop: the camera arrives, the act happens, the camera goes to the face, the card lands. The stop about the spread stays wide instead.
 */
export function plan(week, stops, { reduced = false, gags = null } = {}) {
  const play = week.play, seen = new Set(), parts = shares(stops.slice(0, 3), play), count = parts.length;
  // 1. the moments worth stopping at, in order
  const beats = [];
  if (!count || parts[0].from > 4) beats.push({ type: 'open', from: 2.2, to: 3.6, spot: 8, who: -1 });
  else beats.push({ type: 'open', from: Math.min(2.2, Math.max(0, parts[0].from - 0.8)), to: parts[0].from, spot: parts[0].stop.spot,
      who: parts[0].stop.who });
  for (const p of parts) beats.push({ type: 'stop', from: p.from, to: Math.min(END, p.to), spot: p.stop.spot, who: p.stop.who, part: p });
  const last = beats.at(-1), day7 = Math.max(76, last.to);
  beats.push({ type: 'close', from: day7, to: Math.min(END, day7 + 1), spot: 8, who: -1 });
  // 2. looks round on the way: where a journey would be too long, then while the week is still too short. Never before the first stop,
  // which must come soon
  const early = count ? 1 : 0,
    length = () => beats.reduce((ms, b, i) => ms + ({ open: 2200, stop: 6800, look: 5500, close: 5000 })[b.type] + (i &&
      b.from - beats[i - 1].to > 0.01 ? 3000 : 0), 0);
  for (let guard = 0; guard < 12; guard++) {
    let at = -1, gap = 0; for (let i = early + 1; i < beats.length; i++) { const g = beats[i].from - beats[i - 1].to;
      if (g > gap) { gap = g; at = i; } }
    if (at < 0 || gap < 14 || (gap <= LONGEST && length() > GOAL[count] - 4000)) break;
    const a = beats[at - 1].to, z = beats[at].from, tight = gap > LONGEST,
      lo = Math.max(a + 5, tight && gap <= 2 * LONGEST ? z - LONGEST : a + 5), hi = Math.min(z - 5, tight ? a + LONGEST - 1 : z - 5);
    const look = lookBetween(play, gags, lo, hi, gap > 2 * LONGEST ? a + 28 : (a + z) / 2, seen); if (!look) break;
    beats.splice(at, 0, look); }
  // 3. segments. flex: how far a hold may be stretched or cut to reach the goal
  const out = [], flex = []; let pos = beats[0].from, spent = 0, shot = '';
  const put = (kind, from, to, ms, name, focus, more = {}) => {
    const seg = { kind, from, to, ms: Math.round(ms), shot: name, focus, ...more };
    seg.night = [darkness(hourIn(seg, 0)), darkness(hourIn(seg, 1))]; out.push(seg);
    if (kind !== 'card') { spent += seg.ms; pos = to; shot = name + focus.who + focus.spot; } return seg; };
  const flexible = (seg, min, max) => { flex.push({ seg, min, max }); return seg; };
  /** The journey to a beat. The camera leaves with it and is there before it ends. True if there was one. */
  const go = (to, name, focus, quick) => {
    // a stop earlier than the last one: a plain cut
    if (to < pos - 0.01) { put('sweep', to, to, reduced ? 600 : 300, name, focus, { cut: true }); return true; }
    if (to - pos < 0.01) return false;
    if (reduced) { put('sweep', pos, to, 600, name, focus, { cut: true }); return true; }
    const legs = Math.ceil((to - pos) / LONGEST), step = (to - pos) / legs;
    for (let i = 0; i < legs; i++) put('sweep', pos, i === legs - 1 ? to : pos + step, quick ? 2000 : clamp(2300 + step * 50, 2400, 3800),
      name, focus);
    return true; };
  for (const [i, b] of beats.entries()) {
    const focus = focusOf(play, b.type === 'open' ? b.to : b.from, b.who, b.spot), name = SHOT[b.spot] ?? 'play';
    if (b.type === 'open') { put('sweep', b.from, b.to, 2200, parts.length && b.who >= 0 ? name : 'play', focus); continue; }
    if (b.type === 'look') { go(b.from, name, focus); flexible(put('hold', b.from, b.to, 5000, name, focus), 4000, 8000); continue; }
    if (b.type === 'close') { go(b.from, 'play', focus); flexible(put('hold', b.from, b.to, 4600, 'play', focus), 4000, 6500); continue; }
    const { stop, cue } = b.part, first = i === 1, spread = stop.kind === 'spread' || stop.others?.length > 2 && stop.kind !== 'inventor',
      came = go(b.from, name, focus, first), there = first && !came;
    // the camera arrives before the act: section 10.3
    put('hold', b.from, cue, reduced ? 1300 : there ? 500 : came ? 800 : 2000, name, focus);
    const room = first ? clamp(FIRST_MS - spent, 4400, 6300) : 6300, more = { stop: undefined, still: true };
    if (spread) { const seg = put('hold', cue, b.to, room, name, focus, more); if (!first) flexible(seg, 5000, 8500); } else {
      const act = Math.max(2400, room - 2500), mid = cue + (b.to - cue) * act / (act + 2500),
        seg = put('hold', cue, mid, act, name, focus, more); if (!first) flexible(seg, 3200, 6000);
      put('hold', mid, b.to, room - act, 'face', focus); }
    put('card', b.to, b.to, 0, shot.startsWith('face') ? 'face' : name, focus, { stop });
  }
  let need = GOAL[count] - spent; for (let round = 0; round < 3 && Math.abs(need) > 200; round++) {
    const open = flex.filter((f) => (need > 0 ? f.seg.ms < f.max : f.seg.ms > f.min));
    for (const f of open) { const ms = Math.round(clamp(f.seg.ms + need / open.length, f.min, f.max)); spent += ms - f.seg.ms;
      f.seg.ms = ms; } need = GOAL[count] - spent; }
  for (const s of out) if (s.kind === 'hold') delete s.stop;
  return out;
}

// ---- between the weeks -----------------------------------------------------------------------------------------------------
/**
 * Before the first week there is a log but no playback. An ordinary working day stands in for it, and the log adds what it knows of the
 * last day:
 * the loose animals, Nessa Crake at home in the arch, and the longest line at the Granary desk.
 */
function quietWeek(log, code) {
  const p = ordinary(code), { P } = p, today = log.ask({ k: 'TREASURY', get: 'max', of: 'd' }) ?? 6, act = (a) => ACTIONS.indexOf(a),
    last = (today % 7) * 12; p.firstDay = today - (today % 7);
  const loose = snapshots.KINDS.map((good) => log.ask({ k: 'LOOSE', where: { good }, get: 'last', of: 'n' }) ?? 0),
    balance = log.ask({ k: 'TREASURY', where: { d: today }, get: 'last', of: 'balance' }) ?? 0;
  const breeds = log.ask({ k: 'SOURCE', where: { who: 0 }, get: 'sum', of: 'born' }) > 0;
  for (let s = 0; s < SLOTS; s++) {
    p.loose.set(loose, s * 5); p.town.set([balance, 5, 60, 0], s * 4); const c = s * P, day = s % 12 > 2 && s % 12 < 11; p.spot[c] = 18;
    p.at[c] = 34; p.act[c] = act(day ? (breeds ? 'breed' : 'idle') : 'sleep'); p.flags[c] = day ? 0 : 3; }
  let most = 0, line = null;
  for (let h = 4; h <= 8; h++) { const where = { act: 'surrender', d: today, s: h }, n = log.ask({ k: 'CLAIM', where, get: 'count' });
    if (n > most) { most = n; line = where; } }
  for (let i = 1; i <= Math.min(most, 16); i++) {
    const e = log.get(log.ask({ k: 'CLAIM', where: line, get: 'nth', n: i })), c = (last + e.s) * P + e.who; if (e.who < 0) continue;
    p.act[c] = act('surrender'); p.spot[c] = 12; p.at[c] = -1; p.good[c] = Object.keys(DATA.GOODS ?? {}).indexOf(e.good) & 255;
    p.flags[c] = 128 | 256; }
  return p;
}

// ---- the director -------------------------------------------------------------------------------------------------------------
/**
 * staging: createStaging, or something with fill(). reduced and phone: a value or a function.
 * log, code and problem: functions, asked at the start of every week.
 */
export function createDirector({ stage, staging = makeStaging, reduced = false, phone = false, log = () => null, code = () => 0,
    problem = () => null, onStop = () => {}, onDay = () => {}, onEnd = () => {} }) {
  const ask = (x) => (typeof x === 'function' ? x() : x), stills = new Map();
  // state: dark rest play card over
  let snap = null, segs = [], at = 0, ms = 0, slot = 0, state = 'dark', fresh = false, cut = false, quick = 1, hurry = false, day = -1;
  // tells staging where this segment is going
  // how the camera has been turned out of its shot to see past a roof, where that was worked out, and where it is going
  const lean = { az: 0, el: 0, x: NaN, z: NaN, to: [0, 0], name: '' };
  let crew = null, gags = null, play = null, stops = [], about = null, shown = '', week = 0, light = -1; const ahead = { to: 0, left: 0 };

  /** Everything that belongs to one week's playback. */
  function load(record, book, w, theStops, firstDay) {
    snap ??= snapshots.createSnapshot(); play = record; stops = theStops; week = w; const l = ask(log);
    crew = typeof staging === 'function' ? staging({ play, log: l, routes, look: ROSTER }) : staging;
    gags = createGags({ play, log: l, routes, stops, phone: ask(phone) });
    const weather = snapshots.weatherFor(ask(code), week, ask(problem)); snap.weather = weather.kind; snap.rain = weather.rain;
    snap.notices = postings(book, firstDay);
  }
  /** What hangs on the walls: laws in force, newest first, and for one week those that ended this Monday. */
  const postings = (book, today) => book.filter((l) => !l.asleep && (l.end ? l.end.day === today : l.start.day <= today))
    .sort((a, b) => b.n - a.n).slice(0, 6)
    .map((l) => ({ law: l.id, toWit: l.toWit ?? null, struck: Boolean(l.end),
      text: l.history?.findLast((h) => h.op !== 'repeal' && h.newText)?.newText ?? l.typed }));

  const aside = new Map();
  routes.lists();                                                            // measures the town: 0.2 s, now, behind the curtain
  const seg = () => segs[at];
  function aim(name, focus, time, now) {
    const key = `${name} ${focus?.who} ${focus?.spot}`; if (key === shown && !now) return;
    shown = key; stage.shot(name, { focus, ms: time, cut: now || ask(reduced) });
    Object.assign(lean, { az: 0, el: 0, x: NaN, z: NaN, to: [0, 0], name }); look(0); }
  /** Keeps the subject in sight. It moves the camera as a finger would, so whoever drags the stage still has the last word. */
  function look(dt) {
    if (!ANGLES[lean.name]) return; const f = seg()?.focus, p = snap?.people, who = f?.who ?? -1; if (!f) return;
    const there = who >= 0 && p && !(p.marks[who] & HIDDEN), x = there ? p.x[who] : f.x, z = there ? p.z[who] : f.z; if (x === undefined) return;
    const fresh = Number.isNaN(lean.x);
    if (fresh || Math.hypot(x - lean.x, z - lean.z) > 0.8 && !(there && p.speed[who] > 2.5)) { lean.x = x; lean.z = z;
      lean.to = angleFor(lean.name, x, z, ask(phone)) ?? [0, 0]; }
    const k = fresh || cut || ask(reduced) ? 1 : Math.min(1, dt * 1.8), az = (lean.to[0] - lean.az) * k, el = (lean.to[1] - lean.el) * k;
    if (Math.abs(az) + Math.abs(el) < 1e-4) return; lean.az += az; lean.el += el; stage.drag?.(-az / DRAG[0], el / DRAG[1]); }
  function begin(i) {
    at = i; ms = 0; const s = seg(); if (!s) { finish(); return; }
    if (s.cut) cut = true;
    const next = segs.slice(i).find((x) => x.kind === 'card');
    about = next && s.kind !== 'sweep' && next.focus.who === s.focus.who ? next.stop : null;
    aim(s.shot, s.focus, Math.max(2400, s.kind === 'sweep' ? s.ms : 0), s.cut === true);
    if (s.kind === 'card') { state = 'card'; slot = Math.min(END, s.from); picture(s.stop); fresh = true; onStop(s.stop); }
  }
  function finish() { if (state === 'over') return; state = 'over'; about = null; slot = END; onEnd(); }
  /** The newspaper's picture of a stop, kept as a small file. If the stage cannot give one, the paper has the scene set again. */
  function picture(stop) {
    const key = `${week} ${stop.id}`; if (stills.has(key)) return; stills.set(key, null);
    Promise.resolve(stage.capture(640, 400)).then(async (bitmap) => {
      if (!bitmap) return; const c = new OffscreenCanvas(bitmap.width, bitmap.height); c.getContext('2d').drawImage(bitmap, 0, 0);
      bitmap.close?.(); stills.set(key, await c.convertToBlob({ type: 'image/jpeg', quality: 0.82 }));
    }).catch(() => stills.delete(key));
  }

  function advance(dt) {
    fresh = false; quick += ((hurry ? 3.2 : 1) - quick) * Math.min(1, dt * 6); let left = dt * 1000 * quick;
    while (state === 'play' && left > 0) {
      const s = seg(), rest = s.ms - ms; if (left < rest) { ms += left; break; }
      left -= rest; slot = Math.min(END, s.to);
      if (s.still) { const next = segs.slice(at).find((x) => x.kind === 'card'); if (next) picture(next.stop); }
      begin(at + 1); }
    if (state === 'play') { const s = seg(), k = s.cut ? 1 : s.ms ? ms / s.ms : 1; slot = Math.min(END, s.from + (s.to - s.from) * k); }
    const today = Math.floor(slot / 12); if (state !== 'rest' && today !== day) { day = today; onDay(today); }
  }
  /**
   * The one this is about comes out of the door, steps into clear view, gets the ring, and is looked at. x and z of an entry in `aside` say
   * how far they stand from where staging has them: it grows and shrinks at a walk, so nobody jumps.
   */
  function star(who, on, dt) {
    const p = snap.people, i = Math.max(0, Math.min(SLOTS - 1, state === 'card' ? Math.ceil(slot) - 1 : Math.floor(slot)));
    let a = aside.get(who); if (!on && !a) return;
    if (!a) aside.set(who, a = { x: 0, z: 0, tx: 0, tz: 0, bx: NaN, bz: NaN, turn: 0 });
    if (p.marks[who] & HIDDEN) {
      const site = siteAt(play, i, who), d = on && site >= 0 ? SITES[site].door : null; if (!d && !(Math.hypot(a.x, a.z) > 0.1)) return;
      p.x[who] = d ? d.x : a.bx; p.z[who] = d ? d.z : a.bz; p.yaw[who] = d ? d.yaw : 0; p.speed[who] = 0; p.marks[who] &= ~HIDDEN; }
    const x = p.x[who], z = p.z[who], still = p.speed[who] < 0.2;
    if (!on) a.tx = a.tz = 0;
    else if (still && Math.hypot(x - a.bx, z - a.bz) > 0.5 || Number.isNaN(a.bx)) {
      const v = still && !inView(x, z) ? vantage(x, z, p, who) : null; a.tx = v ? v.x - x : 0; a.tz = v ? v.z - z : 0; }
    if (still || !on) { a.bx = x; a.bz = z; }
    const dx = a.tx - a.x, dz = a.tz - a.z, far = Math.hypot(dx, dz), pace = seg()?.kind === 'sweep' ? 8 : 1.7,
      step = cut ? far : Math.min(far, dt * pace);
    if (far > 0.01) { a.x += dx / far * step; a.z += dz / far * step; }
    p.x[who] += a.x; p.z[who] += a.z;
    if (still && far > 0.05 && !cut) { p.yaw[who] = Math.atan2(dx, dz); p.speed[who] = pace; }
    else if (still && a.x * a.x + a.z * a.z > 0.05) p.yaw[who] = -0.15;            // towards the audience
    // for the card they turn round, three quarters to the audience: a face says more than the back of a hat
    const shown = on && still && far <= 0.05 && (state === 'card' || seg()?.shot === 'face'); a.turn += ((shown ? 1 : 0) - a.turn) * (cut ? 1 : Math.min(1, dt * 4));
    if (a.turn > 0.02 && p.speed[who] < 0.2) { const front = lean.az - 0.14, off = Math.atan2(Math.sin(p.yaw[who] - front), Math.cos(p.yaw[who] - front));
      if (Math.abs(off) > 0.5) p.yaw[who] = front + off + (Math.sign(off) * 0.5 - off) * a.turn; }
    if (!on && far <= 0.01 && a.turn <= 0.02) aside.delete(who);
  }
  /** Everybody already seen getting round a law keeps the mark. */
  function point(dt) {
    const p = snap.people, who = about?.who ?? -1;
    // 1: the arch stands wide open while its hutches are what the card is about (stage/fixtures.js)
    if (who >= 0 && gags.at(Math.floor(Math.min(END, slot))).some((f) => f.gag === 'hutches' && f.site === 39 && f.who.includes(who))) snap.sites.shutters[39] = 1;
    if (state === 'play' || state === 'card') {
      for (const s of stops) if (s.who >= 0 && s.who < p.n && shownYet(s)) p.marks[s.who] |= CULPRIT; }
    for (const s of stops) if (s.who >= 0 && s.who < p.n && s.who !== who) star(s.who, false, dt);
    if (who < 0 || who >= p.n) return;
    star(who, true, dt); if (p.marks[who] & HIDDEN) return;
    p.marks[who] |= CHOSEN; const x = p.x[who], z = p.z[who];
    for (let j = 0; j < p.n; j++) {
      if (j === who || p.look[j] >= 0 || p.marks[j] & HIDDEN || p.speed[j] > 0.2) continue;
      const dx = p.x[j] - x, dz = p.z[j] - z; if (dx * dx + dz * dz < 36) p.look[j] = who; }
  }
  const shownYet = (stop) => {
    for (let i = 0; i <= at && i < segs.length; i++) if (segs[i].kind === 'card' && segs[i].stop === stop) return true;
    return false; };

  function frame(dt) {
    if (state === 'dark') return;
    if (state === 'play') advance(dt); else fresh = false;
    const s = seg(), moving = state === 'play' && s.kind === 'sweep' && !s.cut, mode = cut ? 'cut' : moving ? 'sweep' : 'hold',
      hour = state === 'play' ? hourIn(s, s.cut ? 1 : s.ms ? ms / s.ms : 1) : hourAt(slot), want = darkness(hour);
    // no flash, even at a cut
    snap.t += dt; snap.slot = slot; snap.hour = hour; light = light < 0 ? want : light + clamp(want - light, -1.7 * dt, 1.7 * dt);
    snap.night = light;
    ahead.to = slot; ahead.left = undefined;
    if (state === 'play') { let j = at, time = s.ms - ms;
      if (s.kind === 'hold') while (segs[j + 1]?.kind === 'hold' && segs[j + 1].from === segs[j].to) time += segs[++j].ms;
      ahead.to = segs[j].to; ahead.left = time / quick; }
    crew.fill(snap, slot, dt, mode, ahead); gags.fill(snap, slot, dt, state === 'card' ? 'card' : mode); point(dt); if (state === 'play' || state === 'card') look(dt); cut = false;
    stage.apply(snap);
  }

  return {
    get slot() { return slot; }, get snapshot() { return snap; }, get segments() { return segs; }, get state() { return state; },
    /** 'week stopId' -> Blob, the pictures taken so far. Null while one is being made. */
    stills,
    /** Plays a WeekResult from Monday, before dawn. */
    play(result, list) {
      const cold = state === 'dark'; load(result.play, result.book, result.week, list, result.play.firstDay);
      segs = plan(result, list, { reduced: ask(reduced), phone: ask(phone), gags });
      state = 'play'; day = -1; shown = ''; quick = 1; cut = cold || ask(reduced); if (cold) light = -1; slot = segs[0].from; begin(0); },
    frame,
    /** Goes on after a card. A call in the same frame as onStop does nothing: the card has only just been asked for. */
    resume() { if (state !== 'card' || fresh) return; state = 'play'; begin(at + 1); },
    /** To the next card at once, or to the end. */
    skip() { if (state === 'card') { state = 'play'; begin(at + 1); } if (state !== 'play') return;
      const i = segs.findIndex((s, j) => j >= at && s.kind === 'card'); cut = true; if (i < 0) finish();
      else { aim(segs[i].shot, segs[i].focus, 0, true); begin(i); } },
    faster(on) { hurry = on === true; },
    /**
     * Jumps to a slot of this week. After a reload, better: { at: stop.id } stands at that card without reporting it again,
     * { after: stop.id } goes on behind it.
     */
    seek(to, { after, at: card } = {}) {
      if (state === 'dark' || state === 'rest') return;
      const i = segs.findIndex((s) => s.kind === 'card' && s.stop.id === (after ?? card)); cut = true; shown = ''; light = -1;
      state = 'play';
      if (i >= 0 && after !== undefined) { begin(i + 1); if (seg()) slot = seg().from; return; }
      if (i >= 0) { const s = segs[i]; at = i; state = 'card'; slot = Math.min(END, s.from); about = s.stop; aim(s.shot, s.focus, 0, true);
        return; }
      let j = segs.findIndex((s) => s.kind !== 'card' && !s.cut && to >= s.from && to < s.to);
      if (j < 0) j = segs.findLastIndex((s) => s.kind !== 'card'); const s = segs[j]; slot = clamp(to, 0, END);
      begin(j); ms = s.to > s.from ? clamp((to - s.from) / (s.to - s.from), 0, 1) * s.ms : 0; aim(s.shot, s.focus, 0, true); },
    /** The town between two weeks: last Sunday morning, standing still in time. `play` may bring a record of the week before the first. */
    rest({ monday, weeks = [], log: given, play: record }) {
      const last = weeks.at(-1), cold = state === 'dark', l = given ?? ask(log); if (!l) return;
      load(record ?? last?.play ?? quietWeek(l, ask(code)), monday?.book ?? last?.book ?? [], monday?.week ?? 1, [],
        monday?.facts?.day ?? Infinity);
      const sunday = Math.floor((SLOTS - 1) / 12) * 12; let best = sunday + 4, top = -1;
      for (let s = best; s <= sunday + 8; s++) {
        const worth = gags.at(s).reduce((n, f) => n + (f.gag === 'queue' ? 5 + f.who.length : 1), 0);
        if (worth > top) { top = worth; best = s; } }
      state = 'rest'; segs = []; at = 0; about = null; slot = best + 0.3; cut = cold; shown = ''; if (cold) light = -1; },
  };
}
