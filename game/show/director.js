// The week as a piece of theatre: where the camera goes, how fast the clock runs, and when it stops for a card (CONTRACTS 10.3).
// main.js makes one, calls frame(dt) before every picture, and turns onStop and onEnd into the game's `arrive` and `ended`.
// It chooses what to show, never what happens. It knows nothing of the game's screens.
//
// Every frame: the director sets clock, light and notices; staging puts people, loose animals, windows and boats where the record has them;
// gags add what must read with the sound off; the director marks who it is about; stage.apply() draws.
import * as routes from './routes.js';
import * as snapshots from './snapshot.js';
import { createStaging as makeStaging, ordinary } from './staging.js';
import { createGags, shares, slotOf, GAG_IDS } from './gags.js';
import { createLead, mark } from './lead.js';
import { choose, visible } from './sight.js';
import * as DATA from '../sim/data.js';
import { SITES, HOMES } from '../data/sites.js';
import { POSES } from '../stage/people.js';
import { PROPS } from '../stage/props.js';
import { ROSTER } from '../data/roster.js';
import { ground } from '../stage/layout.js';
import { EYE, FREE } from '../stage/eye.js';

const { ACTIONS } = DATA, SLOTS = 84, END = SLOTS - 0.001, { HIDDEN, CULPRIT, CHOSEN, BARE } = snapshots.MARKS;
// GOAL: how long a week should last with 0, 1, 2 or 3 stops, cards not counted
const LONGEST = 30, FIRST_MS = 9000, GOAL = [30000, 38000, 46000, 52000];
// SWEEP: how long the clock may run without anybody to look at. FACE: the last part of a stop, close to the one it is about
// LONG_ACT: how long one person is watched from further off. A street of doors has more to show
const SWEEP = 1400, FACE = 2500, LONG_ACT = 5000;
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

// The constable cries the law from the box on the square: the old magistrate has left by boat in the opening film.
const CRIER = [ROSTER.findIndex((r) => r.role === 'constable'), ROSTER.findIndex((r) => r.role === 'visitor' &&
  r.pro === 'he')].find((i) => i >= 0),
  BOX = { x: 14.4, z: 7 }, NAIL = { at: 4, x: -17.75, y: 2.42, z: -3.8, az: -0.1, el: 0.2 }, READ_MS = 1800, BOARD = { ...NAIL, d: 6.5 };
const POSE = Object.keys(POSES).findIndex((n) => /^crier$/i.test(n)), SCROLL = PROPS.indexOf('scroll');
// nobody has their portrait taken bent double, or from behind a stack of cages
const POSE_AT = (n) => Object.keys(POSES).indexOf(n), BENT = new Set(['feed', 'crouch', 'open', 'sweep', 'hammer',
  'fish'].map(POSE_AT)), UP = POSE_AT('stand'), SHRUG = POSE_AT('shrug'), IDLE = new Set([UP, POSE_AT('listen'), POSE_AT('queue')]),
  BARROW = PROPS.indexOf('barrow'), CART = GAG_IDS.indexOf('barrows');
/** Can somebody who stands here be seen from the front, from anywhere the camera may go? */
export const inView = visible;

// ---- the plan -----------------------------------------------------------------------------------------------------------
/** The building a person is at, as the record has it, or -1. */
function siteAt(play, slot, who) {
  const i = Math.min(SLOTS - 1, Math.floor(slot)) * play.P + who, at = play.at[i];
  if (play.spot[i] === 18) return 39;
  if (at >= 256) return play.firms.site[Math.min(SLOTS - 1, Math.floor(slot)) * (play.firms.site.length / SLOTS) + at - 256] ?? -1;
  return at >= 0 && at < HOMES.length ? HOMES[at].site : -1;
}
/** x and z are extra: the doorstep, for shots that have no fixed place of their own. place: a gag that stays put knows better. */
function focusOf(play, slot, who, spot, place) {
  if (place) return { who: undefined, spot, ...place };                          // no who, or the camera would follow them away from it
  const site = who >= 0 ? siteAt(play, slot, who) : SITES.find((s) => s.kind === 'landmark' && s.spot === spot)?.id ?? -1,
    d = SITES[site]?.door;
  return { who: who >= 0 ? who : undefined, spot, ...(d ? { x: d.x, z: d.z } : {}) };
}
/**
 * How well a deed tells itself in five seconds, without words. Only deeds with a person in them: a pile of hutches is no reason to stop.
 */
const TELLS = { signboard: 34, 'round and round': 32, procession: 32, queue: 30, 'new name': 30, 'back door': 28, 'in and out': 27,
  lend: 26,
  'pointing queue': 26, swap: 24, 'chalk line': 22, barrows: 16 };
/**
 * The most telling daylight slot between two others, for a look round on the way: somebody with a name does something that the log has,
 * where
 * the camera can see it. Null if there is no such thing: then the week goes on without a look.
 */
function lookBetween(play, gags, lo, hi, mid, seen, told) {
  let best = null, top = -Infinity;
  for (let s = Math.ceil(lo); s <= hi; s++) {
    const h = s % 12; if (h < 4 || h > 8) continue;
    for (const f of gags?.at(s) ?? []) {
      const worth = (TELLS[f.gag] ?? 0) - Math.abs(s - mid) * 0.6; if (!TELLS[f.gag] || worth <= top || seen.has(f.gag + f.site) ||
        told.has(f.ref) || !(f.who[0] >= 0)) continue;
      const d = Number.isFinite(f.x) && Number.isFinite(f.z) ? f : SITES[f.site]?.door; if (!d || !visible(d.x, d.z)) continue;
      top = worth; best = { slot: s, f, d }; } }
  if (!best) return null; const { slot, f, d } = best; seen.add(f.gag + f.site); told.add(f.ref);
  return { type: 'look', from: slot, to: slot + 0.9, spot: f.spot, who: f.who[0], place: { x: d.x, z: d.z }, look: { gag: f.gag,
    who: f.who[0], ref: f.ref, stays: Number.isFinite(f.x) } };
}

/**
 * plan(week, stops) -> Segment[]. A pure function, so that tests can read the whole week without a stage.
 * Beyond the contract, a segment may have `cut` (jump there, no journey) and `still` (what somebody does, just before the card about it).
 * One stop: the camera arrives, the act happens, the camera goes to the face, the card lands. The act of the spread is a street of doors.
 * Shots: `act` and `hero` stand wherever show/lead.js finds a clear view; the others are places in stage/camera.js.
 * look: { gag, who, ref } on a hold between stops, what somebody is seen doing there and the record of it.
 */
export function plan(week, stops, { reduced = false, gags = null, told = new Set() } = {}) {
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
    length = () => beats.reduce((ms, b, i) => ms + ({ open: 2200, stop: 6800, look: 5000, close: 5000 })[b.type] + (i &&
      b.from - beats[i - 1].to > 0.01 ? 2200 : 0), 0);
  for (let guard = 0; guard < 12; guard++) {
    let at = -1, gap = 0; for (let i = early + 1; i < beats.length - early; i++) { const g = beats[i].from - beats[i - 1].to;
      if (g > gap) { gap = g; at = i; } }
    if (at < 0 || gap < 14 || (gap <= LONGEST && length() > GOAL[count] - 4000)) break;
    const a = beats[at - 1].to, z = beats[at].from, tight = gap > LONGEST,
      lo = Math.max(a + 5, tight && gap <= 2 * LONGEST ? z - LONGEST : a + 5), hi = Math.min(z - 5, tight ? a + LONGEST - 1 : z - 5);
    const look = lookBetween(play, gags, lo, hi, gap > 2 * LONGEST ? a + 28 : (a + z) / 2, seen, told); if (!look) break;
    beats.splice(at, 0, look); }
  // 3. segments. flex: how far a hold may be stretched or cut to reach the goal
  const out = [], flex = []; let pos = beats[0].from, spent = 0;
  const put = (kind, from, to, ms, name, focus, more = {}) => {
    const seg = { kind, from, to, ms: Math.round(ms), shot: name, focus, ...more };
    seg.night = [darkness(hourIn(seg, 0)), darkness(hourIn(seg, 1))]; out.push(seg);
    if (kind !== 'card') { spent += seg.ms; pos = to; } return seg; };
  const flexible = (seg, min, max) => { flex.push({ seg, min, max }); return seg; };
  /** The journey to a beat. The camera leaves with it and is there before it ends. True if there was one. */
  const go = (to, name, focus, quick, more = {}) => {
    // a stop earlier than the last one: a plain cut
    if (to < pos - 0.01) { put('sweep', to, to, reduced ? 600 : 300, name, focus, { ...more, cut: true }); return true; }
    if (to - pos < 0.01) return false;
    if (reduced) { put('sweep', pos, to, 600, name, focus, { ...more, cut: true }); return true; }
    // however many days go by with nothing to see, they go by quickly, and with one night at most
    put('sweep', pos, to, quick ? 2000 : SWEEP, name, focus, more);
    return true; };
  for (const [i, b] of beats.entries()) {
    const focus = focusOf(play, b.type === 'open' ? b.to : b.from, b.who, b.spot, b.type === 'look' ? null : b.place);
    if (b.type === 'open') { put('sweep', b.from, b.to, 2200, parts.length && b.who >= 0 ? 'act' : 'play', focus); continue; }
    if (b.type === 'look') { if (b.place) Object.assign(focus, b.place); go(b.from, 'act', focus);
      flexible(put('hold', b.from, b.to, 4600, 'act', focus, { look: b.look }), 3600, 6000); continue; }
    if (b.type === 'close') { go(b.from, 'play', focus);
      const seg = put('hold', b.from, b.to, count ? 3400 : 4600, 'play', focus); if (!count) flexible(seg, 4000, 7900); continue; }
    const { stop, cue } = b.part, first = i === 1, spread = stop.kind === 'spread' || stop.others?.length > 2 && stop.kind !== 'inventor',
      road = spread ? { street: true } : {}, came = go(b.from, 'act', focus, first, road), there = first && !came;
    // the camera arrives before the act: section 10.3
    put('hold', b.from, cue, reduced ? 1300 : there ? 500 : came ? (first ? 800 : 1300) : 2000, 'act', focus, road);
    const room = first ? clamp(FIRST_MS - spent, 4400, 6300) : 6300, more = { stop: undefined, still: true };
    const act = Math.max(2400, room - FACE), mid = cue + (b.to - cue) * act / (act + FACE),
      seg = put('hold', cue, mid, act, 'act', focus, { ...more, ...road });
    if (!first) flexible(seg, spread ? 4600 : 3400, spread ? 7900 : LONG_ACT);
    const last = put('hold', mid, b.to, room - act, 'hero', focus); if (!first) flexible(last, 2400, 3000);
    put('card', b.to, b.to, 0, 'hero', focus, { stop });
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
    problem = () => null, onStop = () => {}, onDay = () => {}, onEnd = () => {}, onLook = () => {} }) {
  const ask = (x) => (typeof x === 'function' ? x() : x);
  let told = new Set(), town = null;                                         // looks round already had, in this town
  // state: dark rest play card over
  let snap = null, segs = [], at = 0, ms = 0, slot = 0, state = 'dark', fresh = false, cut = false, quick = 1, hurry = false, day = -1;
  let crew = null, gags = null, play = null, stops = [], about = null, shown = '', week = 0, light = -1, cried = null;
  // ahead tells staging where this segment is going. lead: who stands where for the camera. real: thread.js runs a director without a
  // stage,
  // which must not aim the camera
  const ahead = { to: 0, left: 0 }, lead = createLead({ phone: () => ask(phone) }), real = 'drag' in stage, was = { x: null, z: null },
    held = new Set(), open = new Set(), skip = new Set(),
    street = { of: null, list: [] };

  /** Everything that belongs to one week's playback. */
  function load(record, book, w, theStops, firstDay) {
    snap ??= snapshots.createSnapshot(); play = record; stops = theStops; week = w; const l = ask(log);
    crew = typeof staging === 'function' ? staging({ play, log: l, routes, look: ROSTER }) : staging;
    gags = createGags({ play, log: l, routes, stops, phone: ask(phone) }); lead.forget(); open.clear(); street.of = null; cried = null;
    const weather = snapshots.weatherFor(ask(code), week, ask(problem)); snap.weather = weather.kind; snap.rain = weather.rain;
    snap.notices = postings(book, firstDay);
  }
  /** What hangs on the walls: laws in force, newest first, and for one week those that ended this Monday. */
  const postings = (book, today) => book.filter((l) => !l.asleep && (l.end ? l.end.day === today : l.start.day <= today))
    .sort((a, b) => b.n - a.n).slice(0, 6)
    .map((l) => ({ law: l.id, toWit: l.toWit ?? null, struck: Boolean(l.end),
      text: l.history?.findLast((h) => h.op !== 'repeal' && h.newText)?.newText ?? l.typed }));

  routes.lists();                                                            // measures the town: 0.2 s, now, behind the curtain
  const seg = () => segs[at];
  function aim(name, focus, time, now) {
    const key = `${name} ${focus?.who} ${focus?.spot}`; if (key === shown && !now) return;
    shown = key; const calm = now || ask(reduced);
    // from the street that caught on to the one who began it: a cut, they may live at the other end of town
    const list = doorsNow(name), leap = calm || (name === 'hero' && real && segs[at - 1]?.street && copies().length > 0);
    if (FREE.has(name) && real) { let to = whereabouts(focus);
      // on the way there: aim at the place they will step out to, not at the door
      if (seg()?.kind === 'sweep' && focus?.who >= 0) to = mark(to.x, to.z, lead.wood(snap)) ?? to;
      if (list) lead.street(list.map((c) => c.door), snap); else lead.aim(name, to.x, to.z, snap, { who: focus?.who ?? -1 });
      if (!leap) lead.depart(name); }
    stage.shot(name, { focus, ms: time, cut: leap }); }
  /** The doors this part of the stop goes along, or null. */
  function doorsNow(name) { const s = seg(); if (!s?.street || name !== 'act') return null; const l = copies(); return l.length ? l : null;
    }
  /** Where the one to look at is, or will be when they come out of the door. */
  function whereabouts(f) {
    const p = snap.people, who = f?.who ?? -1; if (who >= 0 && who < p.n && !(p.marks[who] & HIDDEN) && seg()?.kind !== 'sweep') return {
      x: p.x[who], z: p.z[who] };
    const d = f?.x !== undefined ? f : (SITES.find((s) => s.spot === f?.spot &&
      s.kind === 'landmark') ?? SITES.find((s) => s.spot === f?.spot) ?? SITES[35]).door;
    return { x: d.x, z: d.z }; }
  /** Those who did the same thing in the same slot as the one this stop is about, and live in one street. */
  function copies() {
    const stop = segs.slice(at).find((x) => x.kind === 'card')?.stop; if (street.of === stop) return street.list; street.of = stop;
      street.list = [];
    if (!stop?.others?.length) return street.list; const when = Math.floor(slotOf(stop, play)), mine = siteAt(play, when, stop.who),
      home = SITES[mine]?.door; if (!home) return street.list;
    const others = new Set(stop.others), list = [];
    for (const f of gags.at(when)) { const w = f.who[0], door = SITES[f.site]?.door;
      if (!others.has(w) || !door || f.site === mine || f.site === 39 || list.some((c) => c.who === w)
        || list.filter((c) => c.site === f.site).length > 2 || !visible(door.x + Math.sin(door.yaw) * 0.7,
          door.z + Math.cos(door.yaw) * 0.7)) continue;
      const c = choose(door.x + Math.sin(door.yaw) * 0.7, door.z + Math.cos(door.yaw) * 0.7, { d: 9.5, from: { az: -0.2, el: 0.26 } });
      list.push({ who: w, site: f.site, door, y: ground(door.x, door.z), cost: Math.min(12, c.cost) }); }
    // the street with most of them, and the most doors: that is what "it has caught on" looks like
    let best = [], most = 0; for (const d of list) { const l = list.filter((c) => Math.abs(c.y - d.y) < 0.5 &&
      Math.abs(c.door.z - d.door.z) < 2.5
      && Math.abs(c.door.x - d.door.x) < 8.5), n = Math.min(7, l.length) + new Set(l.map((c) => c.site)).size * 1.5 - l.reduce((t,
        c) => t + c.cost, 0) / l.length * 0.5;
      if (n > most && l.length > 1) { most = n; best = l; } }
    return street.list = best.slice(0, 7).sort((a, b) => a.door.x - b.door.x || a.who - b.who); }
  function begin(i) {
    at = i; ms = 0; const s = seg(); if (!s) { finish(); return; }
    if (s.cut) cut = true;
    const next = segs.slice(i).find((x) => x.kind === 'card');
    about = next && s.kind !== 'sweep' && next.focus.who === s.focus.who ? next.stop : null;
    aim(s.shot, s.focus, s.shot === 'hero' ? 1900 : s.kind === 'sweep' ? s.ms + 700 : 2300, s.cut === true);
    if (s.look && state === 'play') onLook({ ...s.look, slot: s.from, ms: s.ms });
    if (s.kind === 'card') { state = 'card'; slot = Math.min(END, s.from); fresh = true; onStop(s.stop); }
  }
  function finish() { if (state === 'over') return; state = 'over'; about = null; slot = END; onEnd(); }

  function advance(dt) {
    fresh = false; quick += ((hurry ? 3.2 : 1) - quick) * Math.min(1, dt * 6); let left = dt * 1000 * quick;
    while (state === 'play' && left > 0) {
      const s = seg(), rest = s.ms - ms; if (left < rest) { ms += left; break; }
      left -= rest; slot = Math.min(END, s.to);
      begin(at + 1); }
    if (state === 'play') { const s = seg(), k = s.cut ? 1 : s.ms ? ms / s.ms : 1; slot = Math.min(END, s.from + (s.to - s.from) * k); }
    const today = Math.floor(slot / 12); if (state !== 'rest' && today !== day) { day = today; onDay(today); }
  }
  /** What the shot is about is in sight, ringed and looked at. Everybody already seen getting round a law keeps the mark. */
  function point(dt) {
    const p = snap.people, s = seg(), playing = state === 'play' || state === 'card', who = about?.who ?? -1,
      sweep = s?.kind === 'sweep' && !s.cut,
      // towards the end of a journey the one it leads to comes out already
      free = playing && FREE.has(s?.shot), one = who >= 0 ? who : free && sweep && ms > s.ms * 0.6 && towards(s) ? s.focus.who ?? -1 : -1,
        hour = Math.max(0, Math.min(SLOTS - 1,
        state === 'card' ? Math.ceil(slot) - 1 : Math.floor(slot)));
    // 1: the arch stands wide open while its hutches are what the card is about (stage/fixtures.js)
    if (who >= 0 && gags.at(hour).some((f) => f.gag === 'hutches' && f.site === 39 && f.who.includes(who))) snap.sites.shutters[39] = 1;
    if (playing) for (const x of stops) if (x.who >= 0 && x.who < p.n && shownYet(x)) p.marks[x.who] |= CULPRIT;
    // the doors of a street that has caught on: whoever has opened theirs steps out, with the same mark
    const near = playing && who >= 0 && about?.others?.length ? copies() : [], row = playing ? doorsNow(s.shot) : null;
    if (!near.length) open.clear();
    // one after another, as the camera comes by: the record has them all doing it within these two hours
    const acting = s?.kind === 'hold' && s.still, k = row && acting ? Math.min(1, ms / s.ms / 0.86) * (near.length - 0.7) : 0;
    if (near.length && (acting || state === 'card' || s?.shot === 'hero')) near.forEach((c, i) => { if (!row ||
      k >= i - 0.25) open.add(c.who); });
    for (const c of near) {
      if (!open.has(c.who)) continue; lead.star(snap, crew, c.who, { on: true, site: c.site, held: held.has(c.who), sweep, cut,
        extra: true }, dt);
      p.marks[c.who] |= CULPRIT; }
    for (const [j, a] of lead.aside) if (!a.way && j !== one && !open.has(j)) lead.star(snap, crew, j, { on: false, sweep, cut }, dt);
    let place = null; if (one >= 0 && one < p.n) {
      place = lead.star(snap, crew, one, { on: true, site: siteAt(play, hour, one), held: held.has(one), sweep, cut,
        face: s.shot === 'hero' }, dt);
      if (who === one && s.shot === 'hero' && p.speed[who] < 0.2) { if (BENT.has(p.pose[who])) p.pose[who] = UP; facing(p, who);
        if (p.prop[who] === BARROW || pushes(who)) p.yaw[who] = EYE.hero.az + 0.95; }
      // somebody who has nothing in hand and nothing to do says so
      if (who === one && s.kind !== 'sweep' && p.speed[who] < 0.2 && !p.prop[who] && IDLE.has(p.pose[who]) && !held.has(who) &&
        (s.shot === 'hero' || (s.still && ms > 900))) p.pose[who] = SHRUG;
      if (!(p.marks[one] & HIDDEN) && who === one) { p.marks[who] |= CHOSEN | BARE; const x = p.x[who], z = p.z[who];
        for (let j = 0; j < p.n; j++) {
          if (j === who || p.look[j] >= 0 || p.marks[j] & HIDDEN || p.speed[j] > 0.2) continue;
          const dx = p.x[j] - x, dz = p.z[j] - z; if (dx * dx + dz * dz < 36) p.look[j] = who; } } }
    if (!free || !real) { if (!(state === 'rest' && cried)) lead.home(snap, crew, dt, sweep, cut, open); return; }
    // the camera keeps up, and whoever stands in between makes room
    const other = s.look?.who ?? -1; if (other >= 0 && !(p.marks[other] & HIDDEN) && (held.has(other) || !s.look.stays))
      place = { x: p.x[other], z: p.z[other] };
    if (row) lead.along(k); else if (place) lead.follow(snap, s.shot, place.x, place.z, dt, { who: s.focus?.who ?? -1, cut });
    // on the card nothing is dearer than the face: then even a gag's customers step aside, if they are not on their way
    const close = s.shot === 'hero'; skip.clear(); for (const w of held) if (!close || p.speed[w] > 0.2) skip.add(w);
    if (!close) for (const w of open) skip.add(w); if (one >= 0) skip.add(one);
    if (sweep) lead.home(snap, crew, dt, sweep, cut, skip); else lead.room(snap, crew, EYE[s.shot], close ? 0.62 : 0.75, skip,
      dt, sweep, cut);
  }
  /**
   * The sealing: he reads it out, whoever is near turns to him, then the words themselves, on the Granary wall. Nothing else
   * happens in the town.
   */
  function crying(dt) {
    const p = snap.people, was = cried.ms; cried.ms += dt * 1000;
    if (CRIER !== undefined) { p.x[CRIER] = BOX.x; p.z[CRIER] = BOX.z; p.yaw[CRIER] = -0.12; p.speed[CRIER] = 0; p.marks[CRIER] = 0;
      p.look[CRIER] = -1;
      if (POSE >= 0) p.pose[CRIER] = POSE; if (SCROLL >= 0) p.prop[CRIER] = SCROLL;
      for (let j = 0; j < p.n; j++) { if (j === CRIER || p.marks[j] & HIDDEN || p.speed[j] > 0.2) continue; const dx = BOX.x - p.x[j],
        dz = BOX.z - p.z[j];
        if (dx * dx + dz * dz < 80) { p.look[j] = CRIER; p.yaw[j] = Math.atan2(dx, dz); } } }
    if (!real) return;
    // whoever stands before the wall has stepped aside by the time the camera gets there
    lead.room(snap, crew, BOARD, 1.2, skip, dt, false, false);
    if (was < 0) { const a = Object.assign(EYE.act, { x: BOX.x, y: ground(BOX.x, BOX.z) + 1.25, z: BOX.z + 0.3, d: 7.4, fov: 30, ap: 0.24,
      az: -0.2, el: 0.22 });
      const c = choose(a.x, a.z, { d: a.d, from: a, wide: ask(phone) ? 0.24 : 0.62 }); a.az = c.az; a.el = c.el; stage.shot('act', {
        ms: 900, cut: true }); }
    if (was < READ_MS && cried.ms >= READ_MS) { Object.assign(EYE.hero, { x: NAIL.x - (ask(phone) ? 0.22 : 0), y: NAIL.y, z: NAIL.z, d: 6.5,
      fov: ask(phone) ? 16 : 12, ap: 0.1,
      az: NAIL.az, el: NAIL.el }); stage.shot('hero', { ms: 900, cut: true }); } }
  /**
   * On a card they look at the audience. A look goes to a person, by number, so somebody who is indoors, and not drawn, lends theirs:
   * for this one picture their place is where the lens is. back() returns it before staging looks at it again.
   */
  const lent = { who: -1, x: 0, z: 0 };
  function facing(p, who) {
    if (!real || !EYE.now.at) return; let j = p.n - 1; while (j >= 0 && (!(p.marks[j] & HIDDEN) || lead.aside.has(j) || held.has(j))) j--;
    if (j < 0) return; lent.who = j; lent.x = p.x[j]; lent.z = p.z[j]; p.x[j] = EYE.now.x; p.z[j] = EYE.now.z; p.look[who] = j; }
  function back(p) { if (lent.who < 0) return; p.x[lent.who] = lent.x; p.z[lent.who] = lent.z; lent.who = -1; }
  /** Is there a barrow with a tower of cages in front of them? (gags.js says how a row of sets is read) */
  const pushes = (who) => { const q = snap.sets; for (let i = 0; i < q.n; i++) if (q.gag[i] === CART && q.b[i] % 256 === who) return true;
    return false; };
  /** Does this journey lead to a stop, and not to a look round? */
  const towards = (s) => { for (let i = at + 1; i < segs.length; i++) if (segs[i].kind !== 'sweep') return !segs[i].look &&
    segs[i].focus.who === s.focus.who; return false; };
  const shownYet = (stop) => {
    for (let i = 0; i <= at && i < segs.length; i++) if (segs[i].kind === 'card' && segs[i].stop === stop) return true;
    return false; };

  /** What the flocks keep out of: the ground between the camera and the one it looks at. */
  const cone = { x: 0, z: 0, az: 0, far: 0 }, lens = (s) => { const reads = state === 'rest' && cried;
    if (!real || !(reads || ((state === 'play' || state === 'card') && FREE.has(s?.shot)))) return null;
    const e = EYE[reads ? 'act' : s.shot]; cone.x = e.x; cone.z = e.z; cone.az = e.az; cone.far = e.d; return cone; };

  function frame(dt) {
    if (state === 'dark') return;
    if (state === 'play') advance(dt); else fresh = false;
    const s = seg(), moving = state === 'play' && s.kind === 'sweep' && !s.cut, mode = cut ? 'cut' : moving ? 'sweep' : 'hold',
      hour = state === 'play' ? hourIn(s, s.cut ? 1 : s.ms ? ms / s.ms : 1) : hourAt(slot), want = darkness(hour);
    // no flash, even at a cut
    snap.t += dt; snap.slot = slot; snap.hour = hour; light = light < 0 ? want : light + clamp(want - light, -1.7 * dt, 1.7 * dt);
    snap.night = light;
    ahead.to = slot; ahead.left = undefined; ahead.lens = lens(s); ahead.quiet = state === 'card' || (state === 'play' &&
      s.shot === 'hero');
    if (state === 'play') { let j = at, time = s.ms - ms;
      if (s.kind === 'hold') while (segs[j + 1]?.kind === 'hold' && segs[j + 1].from === segs[j].to) time += segs[++j].ms;
      ahead.to = segs[j].to; ahead.left = time / quick; }
    const p = snap.people; back(p); const x = was.x ??= new Float32Array(p.n), z = was.z ??= new Float32Array(p.n);
    crew.fill(snap, slot, dt, mode, ahead); x.set(p.x); z.set(p.z); gags.fill(snap, slot, dt, state === 'card' ? 'card' : mode);
    // whoever a gag has put somewhere is in the middle of something: nobody leads them away from it
    held.clear(); for (let i = 0; i < p.n; i++) if (Math.abs(p.x[i] - x[i]) + Math.abs(p.z[i] - z[i]) > 0.02) held.add(i);
    point(dt); if (state === 'rest' && cried) crying(dt); if (real) lead.crowd(snap, dt); cut = false;
    stage.apply(snap);
  }

  return {
    get slot() { return slot; }, get snapshot() { return snap; }, get segments() { return segs; }, get state() { return state; },
    /**
     * The record behind the trick this person is in the middle of, or null. A queue or a face is no trick: there the person matters more.
     */
    trick: (who) => (gags?.at(Math.floor(Math.max(0, Math.min(END, slot)))) ?? []).find((f) => !['queue', 'faces'].includes(f.gag)
      && f.who.includes(who))?.ref ?? null,
    /** Plays a WeekResult from Monday, before dawn. */
    play(result, list) {
      if (town !== ask(code)) { town = ask(code); told = new Set(); }
      const cold = state === 'dark', read = cried?.ms >= READ_MS; load(result.play, result.book, result.week, list, result.play.firstDay);
      segs = plan(result, list, { reduced: ask(reduced), phone: ask(phone), gags, told });
      // from the notice on the wall straight to Monday morning: a cut, not a flight
      if (read && segs[0]?.kind === 'sweep') segs[0] = { ...segs[0], cut: true, ms: Math.min(900, segs[0].ms) };
      state = 'play'; day = -1; shown = ''; quick = 1; cut = cold || ask(reduced); if (cold) light = -1; slot = segs[0].from; begin(0); },
    frame,
    /** The law is sealed: words is what the player wrote. Only between the weeks, and until the week is played. */
    cry(words) { if (state !== 'rest' || !words) return; cried = { ms: -1 };
      const l = snap.notices.slice(0, 5); while (l.length < NAIL.at) l.push(null); l.splice(NAIL.at, 0, { law: null, toWit: null,
        struck: false, text: String(words) });
      snap.notices = l; },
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
