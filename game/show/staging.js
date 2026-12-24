// Who stands where, doing what and holding what, at every moment of the week (CONTRACTS 11). Called every frame by director.js.
// The PlayRecord says where everybody is in each slot; this file gives each of them a place of their own, and gets them there on foot.
// Whoever cannot walk it in time goes in at the nearest door and comes out of the one nearest to where they are going. Nobody pops.
// It never invents an act. What it adds: how idle people pass the time, and firms' hands carrying loads about in working hours.
import * as DATA from '../sim/data.js';
import { ROSTER } from '../data/roster.js';
import { SITES, HOMES } from '../data/sites.js';
import { ground } from '../stage/layout.js';
import { POSES, FACES } from '../stage/people.js';
import { PROPS } from '../stage/props.js';
import * as ROUTES from './routes.js';
import { MARKS, PEOPLE, STATE, addBeast, hourAt } from './snapshot.js';

const plain = (s) => s.toLowerCase().replace(/[^a-z]/g, ''), names = { pose: Object.keys(POSES), face: Object.keys(FACES), prop: PROPS };
/** The number of the first name that exists. The poses that cast is still adding have an old one to fall back on. */
const no = (list, ...want) => { for (const w of want) {
  const i = names[list].findIndex((x) => plain(x) === plain(w)); if (i >= 0) return i; } return 0; };
const pose = { stand: no('pose', 'stand'), listen: no('pose', 'listen'), talk: no('pose', 'talk'), laugh: no('pose', 'laugh'),
  whisper: no('pose', 'whisper'), shrug: no('pose', 'shrug'), point: no('pose', 'point'), cheer: no('pose', 'cheer'),
  sit: no('pose', 'sit'), queue: no('pose', 'queue'), hawk: no('pose', 'hawk'), sweep: no('pose', 'sweep'), hammer: no('pose', 'hammer'),
    fish: no('pose', 'fish'), sneak: no('pose', 'sneak'), aghast: no('pose', 'aghast'),
  handover: no('pose', 'hand over', 'give', 'talk'), carry: no('pose', 'carry', 'stand'), run: no('pose', 'run', 'stand'),
    crouch: no('pose', 'crouch', 'sweep'), feed: no('pose', 'feed', 'sweep'), open: no('pose', 'open', 'point'),
  holdup: no('pose', 'hold up', 'cheer'), paint: no('pose', 'paint', 'hammer'), push: no('pose', 'push', 'stand'),
    row: no('pose', 'row', 'fish'), shove: no('pose', 'shove', 'cheer') };
const face = { calm: no('face', 'calm'), glee: no('face', 'glee'), cross: no('face', 'cross'), worry: no('face', 'worry'),
  sly: no('face', 'sly') };
const GOODS = Object.keys(DATA.GOODS ?? {}).length ? Object.keys(DATA.GOODS) :
  ['coin', 'grain', 'bread', 'cake', 'fish', 'hen', 'pig', 'goose', 'rat', 'cat', 'ale', 'cordial', 'gin', 'wood', 'cloth', 'bucket',
  'lodging', 'board'];
const HELD = { coin: 'purse', grain: 'sack', bread: 'loaf', cake: 'loaf', fish: 'basket', hen: 'cage', pig: 'cage', goose: 'goose',
  rat: 'rat', cat: 'cage', ale: 'mug', cordial: 'mug', gin: 'mug', wood: 'log', cloth: 'cloth', bucket: 'bucket', lodging: 'bundle',
  board: 'bundle' };
const prop = Object.fromEntries(PROPS.map((n, i) => [n, i])), propOf = (good) => prop[HELD[GOODS[good]]] ?? 0;

/**
 * A row for every one of ACTIONS. place: in (home, unseen), idle, step (own doorstep), door (the door of `at`), firm (work), front (shop
 * door), counter, stall, tavern, ground (at the spot),
 * desk (the line at the Granary, or at Mr Tench's desk), docks, back, arch, cell, boat. pose and face are names; prop is a name, 'good'
 * (the thing itself) or 'trade'.
 */
const row = (place, p = 'stand', h = 'none', f = null, gag) => ({ place, pose: p, prop: h, face: f, ...(gag ? { gag } : {}) });
export const STAGING = {
  sleep: row('in'), home: row('in'), make: row('in'), hide: row('in', 'sneak', 'sack', 'sly'), idle: row('idle', 'talk'),
    work: row('firm', 'hawk', 'trade'),
  buy: row('counter', 'queue', 'basket'), queue: row('counter', 'queue', 'basket'), empty: row('counter', 'shrug', 'basket', 'worry'),
    sell: row('stall', 'hawk', 'good'),
  swap: row('door', 'handover', 'good', null, 'swap'), gift: row('door', 'handover', 'good', 'glee'),
    share: row('door', 'handover', 'loaf', 'glee'), lend: row('door', 'handover', 'good', 'sly', 'lend'),
  circle: row('door', 'handover', 'loaf', 'sly', 'round and round'), release: row('door', 'open', 'cage', null, 'single file'),
    breed: row('door', 'feed', 'basket', 'sly', 'hutches'),
  visit: row('tavern', 'sit', 'mug'), shift: row('tavern', 'sit', 'mug', null, 'dawn lamps'),
    brawl: row('tavern', 'shove', 'none', 'cross'), gather: row('ground', 'crouch', 'cage'),
  surrender: row('desk', 'queue', 'good', null, 'queue'), soup: row('desk', 'queue', 'bowl'), register: row('desk', 'queue', 'scroll'),
    permit: row('desk', 'queue', 'scroll'),
  passoff: row('desk', 'queue', 'good', 'sly'), proxy: row('door', 'handover', 'good', 'glee'),
  report: row('desk', 'point', 'none', 'cross'), falseReport: row('desk', 'point', 'none', 'sly', 'pointing queue'),
  export: row('docks', 'carry', 'crate'), import: row('docks', 'carry', 'barrel'), parcel: row('docks', 'carry', 'crate', 'sly'),
    nightrun: row('boat', 'row', 'lantern', 'sly', 'dark lanterns'),
  steal: row('front', 'sneak', 'sack', 'sly'), relabel: row('front', 'paint', 'brush', 'sly', 'signboard'),
    covert: row('back', 'whisper', 'lantern', 'sly', 'back door'), hoard: row('ground', 'carry', 'sack', 'worry'),
  resell: row('front', 'push', 'barrow', 'sly', 'barrows'), hire: row('front', 'point', 'none'),
    dismiss: row('front', 'point', 'bundle', 'cross', 'in and out'), quit: row('front', 'shrug', 'bundle', 'cross'),
  relocate: row('front', 'carry', 'signboard', null, 'procession'), reopen: row('front', 'carry', 'stool'),
    split: row('front', 'paint', 'brush', 'sly', 'chalk line'), front: row('front', 'stand', 'none', 'sly', 'new name'),
  underpay: row('front', 'shrug', 'purse', 'cross'), ruin: row('front', 'sit', 'bundle', 'worry'),
    rehouse: row('door', 'carry', 'bundle', null, 'faces'), vacate: row('door', 'hammer', 'none'),
  let: row('door', 'point', 'purse'), evict: row('door', 'point', 'bundle', 'cross'), shelter: row('door', 'handover', 'bundle'),
    burnt: row('door', 'aghast', 'bucket', 'worry'),
  hungry: row('step', 'sit', 'bowl', 'worry'), rough: row('arch', 'sit', 'bundle', 'worry'),
    caught: row('ground', 'aghast', 'none', 'cross'), jail: row('cell', 'stand', 'none', 'worry') };
const ROWS = DATA.ACTIONS.map((a) => { const r = STAGING[a] ?? STAGING.idle;
  return { act: a, place: r.place, pose: pose[r.pose] ?? 0, prop: r.prop === 'good' ? -1 : r.prop === 'trade' ? -2 : prop[r.prop] ?? 0,
  face: r.face ? face[r.face] : -1 }; });
const AT = Object.fromEntries(DATA.ACTIONS.map((a, i) => [a, i]));
// how a trade looks at work: the first pair of hands at the counter, everybody else's when the work is in the open
const TRADES = { bakery: ['hawk', 'loaf'], tavern: ['hawk', 'mug'], weaver: ['hawk', 'cloth'], smithy: ['hammer', 'hammer'],
  farm: ['sweep', 'hoe'], woodyard: ['hammer', 'none'], boat: ['fish', 'net'] };
const ONE = new Set(['open', 'handover', 'holdup'].map((k) => pose[k]));            // poses with a beginning and an end

const FLAG = { INSIDE: 1, DODGING: 8, BREAKING: 16, CAUGHT: 64 }, N = PEOPLE, WILF = 6, TAU = Math.PI * 2;
const { PLACES } = ROUTES, HERE = 0, GOING = 1, LEAVING = 2, IN = 3;
const hash = (i, k) => { let a = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d);
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296; };
const turn = (from, to, most) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
  return from + Math.max(-most, Math.min(most, d)); };
// ways from a door to a place, kept for good: neither ever moves
const known = new Map();

export function createStaging({ play, log = null, routes = ROUTES, look = ROSTER }) {
  const L = routes.lists(), EX = routes.exits(), P = play.P, firms = play.firms.open.length / play.slots,
    i16 = (v = 0) => new Int16Array(N).fill(v), f32 = () => new Float32Array(N);
  const X = f32(), Z = f32(), yaw = f32(), speed = f32(), pace = f32(), aside = f32(), toGo = f32(), wait = f32(), since = f32(),
    hands = i16(), mood = f32(), gain = f32();
  const state = new Uint8Array(N).fill(IN), goal = i16(-1), goalExit = i16(), exit = i16(), next = i16(-1), kind = i16(),
    fresh = new Uint8Array(N), step = i16(), done = new Uint8Array(N);
  const ways = new Array(N).fill(null), along = f32(), owner = new Int16Array(PLACES.n).fill(-1), busy = new Float32Array(EX.length),
    home = i16(-1), cue = i16(), moved = new Uint8Array(N), led = new Uint8Array(N), still0 = new Uint8Array(N), lentX = f32(),
      lentZ = f32(), saidX = f32(), saidZ = f32(), lastDoor = i16(-1);
  const exitOf = new Int16Array(SITES.length).fill(-1), backOf = new Int16Array(SITES.length).fill(-1);
    EX.forEach((e, i) => { if (e.back) backOf[e.site] = i; else exitOf[e.site] = i; });
  SITES.forEach((s, i) => { if (exitOf[i] < 0) exitOf[i] = routes.exitNear(s.door.x, s.door.z); });
  const spill = new Map(), lines = new Map(), byGroup = new Map(), cues = new Map();
    for (const c of play.cues) { const l = cues.get(c.slot); if (l) l.push(c.who); else cues.set(c.slot, [c.who]); }
  for (let i = 0; i < N; i++) for (let s = 0; s < play.slots && home[i] < 0; s++) {
    const at = play.at[s * P + i]; if (at >= 0 && at < 256) home[i] = at; }
  let now = -1, clock = 0, last = -1, rate = 0, left = 4, searches = 0, sinceSet = 9, asked = 0, first = true, stirred = true;

  // Sentences served out of doors, as the log has them: a board to hold before the courthouse, a broom at the Granary
  const punished = new Set(['shame', 'labour'].flatMap((kind) => (log?.list?.('SENTENCE', { kind, d: [play.firstDay - 7,
    play.firstDay + 6] }) ?? []).map((e) => `${kind} ${e.who}`)));
  const serves = (i, s) => { const c = s * P + i; return play.at[c] >= 0 ? '' : play.act[c] === AT.idle && play.spot[c] === 13 &&
    punished.has(`shame ${i}`) ? 'shame' : play.act[c] === AT.work && punished.has(`labour ${i}`) ? 'labour' : ''; };
  const siteOf = (at, s) => (at < 0 ? -1 : at < 256 ? HOMES[at].site : play.firms.site[s * firms + at - 256] ?? -1);
  /** Room for those the line itself cannot hold: open ground close to its end. */
  const spillOf = (site) => { let l = spill.get(site); if (l) return l;
    const q = L.queue[site], e = q.at(-1) ?? L.door[site][0], x = PLACES.x[e], z = PLACES.z[e], y = ground(x, z);
    l = L.stand.flat().map((p) => [Math.hypot(PLACES.x[p] - x, PLACES.z[p] - z) + Math.abs(ground(PLACES.x[p], PLACES.z[p]) - y) * 4,
      p]).filter((a) => a[0] < 5).sort((a, b) => a[0] - b[0]).map((a) => a[1]); spill.set(site, l); return l; };
  const free = (list, i) => { if (!list) return -1; for (const p of list) if (owner[p] < 0 || owner[p] === i) return p; return -1; };
  const take = (i, p) => { stirred = true; if (goal[i] >= 0 && owner[goal[i]] === i) owner[goal[i]] = -1; if (p >= 0) owner[p] = i;
    if (p !== goal[i]) { goal[i] = p; fresh[i] = 1; } };
  const nobody = [], crew = new Uint8Array(firms);

  // ---- where the record wants everybody in slot s ------------------------------------------------------------------------
  /** Lists a person may stand in, best first. Null: unseen, behind the door goalExit. A number: the site whose line they join. */
  function wants(i, s, h) {
    const c = s * P + i, a = play.act[c], r = ROWS[a], at = play.at[c], spot = play.spot[c], site = siteOf(at, s),
      dark = h < 3 || h === 11, hm = home[i] >= 0 ? HOMES[home[i]].site : -1;
    goalExit[i] = site >= 0 ? exitOf[site] : hm >= 0 && spot ? exitOf[hm] : exitOf[35];
      hands[i] = r.prop === -1 ? propOf(play.good[c]) : Math.max(0, r.prop);
    const street = L.stand[spot]?.length ? L.stand[spot] : L.stand[8];
    if (i === WILF && (a === AT.work || a === AT.idle) && at < 256 && !dark) {
      hands[i] = 0; return [L.stand[play.wilf[s]]?.length ? L.stand[play.wilf[s]] : L.stand[8]]; }
    switch (r.place) {
      case 'idle': if (dark || play.flags[c] & FLAG.INSIDE) return null; hands[i] = look[i]?.look.hold === 'basket' ? prop.basket : 0;
        return at >= 0 && hash(i, s >> 2) < 0.3 ? [L.step[site], street] : [street];
      case 'firm': {
        if (site < 0) return dark ? null : [street]; const open = play.firms.open[s * firms + at - 256], S = SITES[site],
          T = TRADES[S.trade] ?? TRADES.weaver; if (!open && dark) return null; hands[i] = prop[T[1]] ?? 0;
        if (S.kind === 'yard') return [L.work[site]]; if (S.kind === 'jetty') return dark ? null : [L.work[site], L.stand[15]];
        const k = crew[at - 256]++; return k < L.work[site].length ? [L.work[site]] : k < L.work[site].length + 3 && !dark ?
          [spillOf(site)] : null; }
      case 'counter': if (site < 0 || SITES[site].kind === 'house' && at < 256) return spot === 7 ? [L.queue[36]] : [street]; return site;
      case 'desk': return spot === 12 || r.act === 'soup' ? 31 : 32;
      case 'stall': return [L.work[36], L.stand[8]];
      case 'tavern': if (site < 0) return [L.seat[35]]; return h < 2 ? null : [L.seat[site], spillOf(site).slice(0, 4)];
      case 'docks': return [L.queue[37], L.stand[14]];
      case 'door': return site >= 0 ? [L.door[site], L.step[site], L.stand[SITES[site].spot]] : hm >= 0 ?
        [L.door[hm], L.step[hm], street] : [street];
      case 'step': return hm >= 0 ? [L.step[hm], L.stand[SITES[hm].spot]] : [L.stand[18], street];
      case 'front': return site >= 0 ? [L.door[site], L.work[site], L.step[site], spillOf(site)] : [street];
      case 'back': goalExit[i] = site >= 0 && backOf[site] >= 0 ? backOf[site] : goalExit[i];
        return site >= 0 ? [L.step[site], spillOf(site)] : [street];
      case 'arch': return [L.stand[18], L.step[39], L.stand[8]];
      case 'cell': goalExit[i] = exitOf[34]; return [L.door[34]];
      case 'boat': return [L.stand[15]];
      case 'ground': return [street];
      default: return null; }
  }
  /** What the log makes a point of is not hidden by a full house: such a person stands outside the building. */
  const inSight = (i, s) => { const site = siteOf(play.at[s * P + i], s), spot = play.spot[s * P + i];
    return [...(site >= 0 ? [L.step[site], spillOf(site)] : []), L.stand[spot]?.length ? L.stand[spot] : L.stand[8]]; };
  /** Gives everybody a place for slot s. Whoever may stay where they are, stays. */
  function assign(s, cut) { stirred = true;
    now = s; sinceSet = 0; const h = s % 12, order = []; crew.fill(0); for (const l of lines.values()) { l.was = l.who; l.who = []; }
    const lists = []; for (let i = 0; i < N; i++) {
      let w = wants(i, s, h); kind[i] = play.act[s * P + i];
      if (w === null && cues.get(s)?.includes(i) && ROWS[kind[i]].place !== 'in') w = inSight(i, s); done[i] = 0; lists[i] = null;
      if (w === null) { if (load[i] < 0 || play.act[s * P + i] !== AT.work || h < 3 || h > 9) take(i, -1); } else load[i] = -1;
      if (typeof w === 'number') {
        let l = lines.get(w); if (!l) lines.set(w, l = { who: [], was: [], served: 0, seat: [] }); l.who.push(i); }
      else if (w) { lists[i] = w; if (goal[i] < 0 || !w.some((x) => x?.includes(goal[i]))) { take(i, -1); order.push(i); } } }
    // the line: those already in it first, then in the order of the log
    const at = cues.get(s) ?? nobody; at.forEach((who, k) => { if (who < N) cue[who] = k + 1; });
    for (const [site, l] of lines) { l.who.sort((a, b) => (cue[a] || 999) - (cue[b] || 999) || (l.was.includes(b) - l.was.includes(a)) ||
      l.was.indexOf(a) - l.was.indexOf(b) || a - b); l.served = -1; l.site = site; serve(l, 0); }
    at.forEach((who) => { if (who < N) cue[who] = 0; });
    for (const i of order) { let p = -1; for (const l of lists[i]) if ((p = free(l, i)) >= 0) break; take(i, p); }
    for (let i = 0; i < N; i++) if (fresh[i] === 1) {
      fresh[i] = 2; wait[i] = cut ? 0 : (goal[i] < 0 || state[i] === HERE ? 0.05 : 0.35) + hash(i, s) * Math.min(1.3, left * 0.25); }
    for (let i = 0; i < N; i++) if (lists[i] === null) errand(i, true);
    temper(s);
  }
  /** The first `n` of a line have been dealt with: they step aside with what they came for, and the rest move up. */
  function serve(l, n) {
    if (n === l.served) return; const q = L.queue[l.site], over = spillOf(l.site), was = Math.max(0, l.served); l.served = n;
    for (const i of l.who) if (goal[i] >= 0 && q.includes(goal[i])) take(i, -1);
    const room = q.filter((p) => owner[p] < 0);                                    // the crew of a jetty stands where its line does
    l.who.forEach((i, k) => {
      if (k < n) { if (k >= was) { done[i] = 1; const r = ROWS[kind[i]];
        hands[i] = r.act === 'surrender' ? prop.purse : r.act === 'buy' ? propOf(play.good[now * P + i]) || prop.basket : hands[i];
          take(i, free(over, i)); } }
      else take(i, k - n < room.length ? room[k - n] : over.includes(goal[i]) ? goal[i] : free(over, i)); });
    for (const i of l.who) if (fresh[i] === 1) { fresh[i] = 2; wait[i] = Math.min(wait[i] > 0 ? wait[i] : 9, 0.05 + hash(i, n) * 0.4); }
  }
  /** Faces: richer than on Monday is glee, poorer or in worse temper is cross, round a law is sly. */
  function temper(s) { const d = Math.floor(s / 12);
    for (let i = 0; i < N; i++) { const a = play.money[i], b = play.money[Math.min(6, d) * P + i];
    gain[i] = b - a > Math.max(8, a * 0.15) ? 1 : a - b > Math.max(12, a * 0.3) ? -1 : 0; } }
  function faceOf(i) {
    const c = now * P + i, r = ROWS[kind[i]], f = play.flags[c]; if (f & FLAG.CAUGHT) return face.cross;
      if (f & (FLAG.DODGING | FLAG.BREAKING)) return face.sly; if (r.face >= 0) return r.face;
    return mood[i] < -2 ? face.cross : gain[i] > 0 || mood[i] > 2 ? face.glee : gain[i] < 0 ? face.worry : face.calm; }

  // ---- getting there ----------------------------------------------------------------------------------------------------------
  /** From one of the doors near a place to that place. The way back is the same one turned round. */
  function wayFrom(e, p) { const key = e * 4096 + p; let w = known.get(key);
    if (w === undefined) { searches++; w = routes.path(EX[e], { x: PLACES.x[p], z: PLACES.z[p] }, 26);
    if (w) w = routes.turned(routes.through(routes.turned(w), EX[e])); known.set(key, w); } return w; }
  const doorsBy = new Map();
  function doorFor(p, i, sweep) {
    const shut = !sweep && !busyAt(PLACES.x[p], PLACES.z[p]), shy1 = (e) => busyAt(EX[e].x, EX[e].z);
    let l = doorsBy.get(p); if (!l) { const x = PLACES.x[p], z = PLACES.z[p], y = ground(x, z), n = routes.exitNear(x, z);
      l = [n, ...EX.map((e, k) => [Math.hypot(e.x - x, e.z - z) + Math.abs(ground(e.x, e.z) - y) * 3, k]).filter((a) => a[1] !== n &&
        a[0] < 8 && !EX[a[1]].back).sort((a, b) => a[0] - b[0]).slice(0, 4).map((a) => a[1])]; doorsBy.set(p, l); }
    const k = left < 3 ? 0 : Math.floor(hash(i, now) * l.length);
      for (let j = 0; j < l.length; j++) { const e = l[(k + j) % l.length]; if (busy[e] <= clock && !(shut && shy1(e)) && wayFrom(e,
        p)) return e; }
    return shut && shy1(l[k]) ? -1 : l[k]; }
  /** How many more are waiting to come out of one door. */
  const queueAt = (e) => { let n = 0; for (let j = 0; j < N;
    j++) if (fresh[j] === 2 && state[j] === IN && goal[j] >= 0 && lastDoor[j] === e) n++; return n; };
  const set = (i, w, st) => { ways[i] = w; step[i] = 2; along[i] = 0; state[i] = st; let l = 0;
    for (let k = 2; k < w.length; k += 2) l += Math.hypot(w[k] - w[k - 2], w[k + 1] - w[k - 1]); return l; };
  const natural = (i) => 0.85 + hash(i, 3) * 0.35;
  /**
   * Would they walk through the very picture the camera is showing, on their way to somewhere else? Then they leave when it is over.
   * Whoever has business there, or is being led, goes at once.
   */
  function detained(i, sweep) {
    if (sweep || !lens || still0[i] || state[i] === IN) return false; const g = goal[i]; if (g >= 0 && busyAt(PLACES.x[g],
      PLACES.z[g])) return false;
    if (g < 0 && busyAt(EX[goalExit[i]].x, EX[goalExit[i]].z)) return true;
    const w = routes.wayOut({ x: X[i], z: Z[i] }); return busyAt(w[w.length - 2], w[w.length - 1]); }
  /** Sets off for `goal`. seconds: how long the walk may take. Sweeps are clockwork: short ways only, at a run. */
  function depart(i, sweep) { stirred = true;
    const g = goal[i], secs = Math.max(0.8, left - 0.4), v = natural(i), reach = sweep ? 5 : v * 1.25 * secs, out = state[i] !== IN,
      from = { x: X[i], z: Z[i] }; fresh[i] = 0; next[i] = g; let l = 0;
    if (g >= 0 && out) {
      const d = Math.hypot(PLACES.x[g] - X[i], PLACES.z[g] - Z[i]); let w = null;
      if (d < reach * 0.85) { searches++; w = routes.path(from, { x: PLACES.x[g], z: PLACES.z[g] }, Math.max(3, reach * 1.6));
        if (w && routes.lengthOf(w) > Math.max(1.5, reach)) w = null; }
      l = set(i, w ?? routes.wayOut(from), w ? GOING : LEAVING);
        if (!w) l += routes.lengthOf(routes.wayOut({ x: PLACES.x[g], z: PLACES.z[g] })) + 1.2 * v;
    } else if (g >= 0) {
      let e = exit[i]; const d = Math.hypot(PLACES.x[g] - EX[e].x, PLACES.z[g] - EX[e].z),
        shut = !sweep && busyAt(EX[e].x, EX[e].z) && !busyAt(PLACES.x[g], PLACES.z[g]); let w = d < reach * 0.8 && !shut ? wayFrom(e,
          g) : null;
        if (w && routes.lengthOf(w) > reach) w = null;
      if (!w) { e = doorFor(g, i, sweep); if (e < 0) { fresh[i] = 2; wait[i] = 0.4; return; } w = wayFrom(e,
        g) ?? routes.turned(routes.wayOut({ x: PLACES.x[g], z: PLACES.z[g] })); }
      lastDoor[i] = e; if (busy[e] > clock) { fresh[i] = 2; wait[i] = busy[e] - clock + 0.01; return; }
        busy[e] = clock + (sweep ? 0.05 : Math.max(0.07, Math.min(0.38, left * 0.35 / (1 + queueAt(e)))));
      l = set(i, w, GOING); X[i] = w[0]; Z[i] = w[1]; yaw[i] = Math.atan2(w[2] - w[0], w[3] - w[1]); exit[i] = e; speed[i] = v;
        aside[i] = 0;
    } else if (out) {
      const e = EX[goalExit[i]], d = Math.hypot(e.x - X[i], e.z - Z[i]); let w = null;
      if (d < reach * 0.8) { searches++; w = routes.path(from, e, reach * 1.6); if (w && routes.lengthOf(w) > reach) w = null; }
      l = set(i, w ? routes.through(w, e) : routes.wayOut(from), LEAVING);
    } else { exit[i] = goalExit[i]; return; }
    toGo[i] = l; pace[i] = sweep ? 6.5 + hash(i, 5) * 2.5 : Math.max(v, Math.min(secs < 2 ? 3.6 : 2.6, l / secs));
  }
  const settle = (i) => { stirred = true; state[i] = HERE; speed[i] = 0; since[i] = 0; ways[i] = null; };
  const ease = (i, x, z, most) => { const dx = x - X[i], dz = z - Z[i], d = Math.hypot(dx, dz), k = d > most ? most / d : 1;
    X[i] += dx * k; Z[i] += dz * k; };
  /** One frame of walking. */
  function walk(i, dt, sweep) {
    const w = ways[i], n = w.length; if (!sweep) { const v = natural(i),
      want = Math.max(v, Math.min(ROWS[kind[i]].place === 'idle' ? 3 : left < 1.6 ? 5 : 3.4, toGo[i] / Math.max(0.25, left - 0.45)));
      pace[i] += (want - pace[i]) * Math.min(1, dt * 3); }
    speed[i] += (pace[i] - speed[i]) * Math.min(1, dt * (sweep ? 20 : 7));
      let k = step[i], go = speed[i] * dt * (wide[i] ? 0.55 : 1), l = 0; toGo[i] = Math.max(0, toGo[i] - go);
    along[i] += go; for (;;) { l = Math.hypot(w[k] - w[k - 2], w[k + 1] - w[k - 1]); if (along[i] < l || k + 2 >= n) break; along[i] -= l;
      k += 2; } step[i] = k;
    const u = l ? Math.min(1, along[i] / l) : 1, bx = w[k - 2] + (w[k] - w[k - 2]) * u, bz = w[k - 1] + (w[k + 1] - w[k - 1]) * u,
      ends = k + 2 >= n;
    if (ends && u >= 1) {
      if (state[i] === GOING) { settle(i); return; }
      if (Math.hypot(bx - X[i], bz - Z[i]) > 0.1) { ease(i, bx, bz, speed[i] * dt * 1.35 + dt); return; }
      state[i] = IN; exit[i] = routes.exitNear(w[n - 4], w[n - 3]); ways[i] = null;
        if (next[i] >= 0) { fresh[i] = 2; wait[i] = sweep ? 0.03 : 0.15 + hash(i, now) * Math.min(0.5, left * 0.1); } return; }
    if (l > 0.02) yaw[i] = turn(yaw[i], Math.atan2(w[k] - w[k - 2], w[k + 1] - w[k - 1]), dt * (sweep ? 40 : 9));
    // keep left, and step round whoever is in the way; never off the ground that has been measured
    const near = Math.min(1, (k === 2 ? along[i] : 9) * 1.2, (ends ? l - along[i] : 9) * 1.2),
      want = (0.1 + hash(i, 9) * 0.1 + dodge[i]) * near; aside[i] += (want - aside[i]) * Math.min(1, dt * 5);
    const ax = Math.cos(yaw[i]) * aside[i], az = -Math.sin(yaw[i]) * aside[i]; let tx = bx + ax, tz = bz + az;
      if (!routes.walkable(tx, tz)) { aside[i] *= 0.5; tx = bx; tz = bz; }
    const ox = X[i], oz = Z[i], most = speed[i] * dt * 1.35 + dt * 0.5; ease(i, tx, tz, most);
      if (!routes.walkable(X[i], Z[i])) { X[i] = ox; Z[i] = oz; ease(i, bx, bz, most); }
  }
  // who is close to whom: squares of one unit, filled anew each frame
  const head = new Int16Array(64 * 40), after = new Int16Array(N), dodge = f32(), wide = new Uint8Array(N),
    square = (x, z) => Math.max(0, Math.min(63, Math.floor(x) + 31)) + 64 * Math.max(0, Math.min(39, Math.floor(z) + 22));
  function crowd() {
    head.fill(-1); for (let i = 0; i < N; i++) if (state[i] !== IN) { const q = square(X[i], Z[i]); after[i] = head[q]; head[q] = i; }
    for (let i = 0; i < N; i++) { dodge[i] = 0; wide[i] = 0; if (state[i] !== GOING && state[i] !== LEAVING) continue;
      const fx = Math.sin(yaw[i]), fz = Math.cos(yaw[i]);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let j = head[square(X[i] + a, Z[i] + b)]; j >= 0; j = after[j]) {
        if (j === i) continue; const dx = X[j] - X[i], dz = Z[j] - Z[i], f = dx * fx + dz * fz, s = dx * fz - dz * fx;
        if (f < 0.02 || f > 0.8 || Math.abs(s) > 0.42) continue;
        dodge[i] = (s > 0 ? -1 : 1) * Math.min(0.26, 0.44 - Math.abs(s));
          if (state[j] !== HERE && f < 0.45 && Math.cos(yaw[i] - yaw[j]) > 0.5) wide[i] = 1; } }
  }
  /** Strolls and errands are only there to fill the streets, so they keep away from whatever the camera is looking at. */
  const busyAt = (x, z) => lens !== null && Math.hypot(x - lens.x - Math.sin(lens.az) * 2, z - lens.z - Math.cos(lens.az) * 2) < 4.6;
  /** Idle people do not stand about all day: now and then one strolls to another corner of the same street. */
  function stroll(i) {
    if (ROWS[kind[i]].place !== 'idle' && i !== WILF || since[i] < 2 + hash(i, 11) * 9 || hash(i, 12) > 0.45 && i !== WILF) return;
      since[i] = 0; const l = L.stand[PLACES.spot[goal[i]]]; if (!l?.length || left < 3 || busyAt(X[i], Z[i])) return;
    for (let k = 0; k < 6; k++) { const p = l[Math.floor(hash(i, clock * 10 + k) * l.length)],
      d = Math.hypot(PLACES.x[p] - X[i], PLACES.z[p] - Z[i]);
      if (owner[p] < 0 && !busyAt(PLACES.x[p], PLACES.z[p]) && d > 1.2 && d < natural(i) * (left - 1) * 0.7) { take(i, p); fresh[i] = 2;
        wait[i] = 0; return; } } }

  /**
   * Those at work indoors fetch and carry for the firm, or a working day would leave the streets empty: out of a door with a load, a rest
   * in the
   * market or on the quay, and in again. The log says nothing of it and neither does the picture: no coin, no counter, no other person's
   * goods.
   * Whoever the log has something to say about stays where it says.
   */
  function errand(i, seat) {
    const s = now, h = s % 12; if (play.act[s * P + i] !== AT.work || goal[i] >= 0 || h < 3 || h > 9 || out >= MOST_OUT ||
      cues.get(s)?.includes(i) || busyAt(EX[exit[i]].x, EX[exit[i]].z)) return;
    if (seat ? hash(i, s >> 1) > 0.36 : since[i] < 1 + hash(i, 15) * 9 || hash(i, 16) > 0.8 || left < 3.5) return;
    since[i] = 0; const u = hash(i, Math.floor(clock * 7) + s), list = L.stand[u < 0.5 ? 8 : u < 0.65 ? 14 : u < 0.86 ? 1 : 3],
      from = u < 0.5 ? 0 : Math.floor(hash(i, s + 5) * list.length); let p = -1;                 // the square fills company by company
    for (let k = 0; k < list.length && p < 0; k++) { const q = list[(from + k) % list.length]; if (owner[q] < 0 && !busyAt(PLACES.x[q],
      PLACES.z[q])) p = q; }
    if (p < 0) return;
    take(i, p); fresh[i] = 2; wait[i] = seat ? hash(i, 17) * 0.8 : 0; load[i] = LOADS[Math.floor(hash(i, s) * LOADS.length)] ?? 0; out++; }
  /** Back to the firm: by its own door if there is time, by the nearest if not. */
  function back(i) { if (since[i] < 2.5 + hash(i, 18) * 6 || left < 3 || busyAt(X[i], Z[i]) || busyAt(EX[goalExit[i]].x,
    EX[goalExit[i]].z)) return; take(i, -1); fresh[i] = 2; wait[i] = 0; }
  const LOADS = [prop.sack, prop.crate, prop.basket, prop.bundle, prop.basket, 0, prop.barrel, prop.log], load = i16(-1), MOST_OUT = 52;
    let out = 0;

  // ---- animals ----------------------------------------------------------------------------------------------------------------
  // Rats and cats run from hole to hole along the house fronts; geese go about in flocks; hens and pigs keep to the yards.
  const MOST = [56, 20, 16, 8, 52], runs = [], beasts = Array.from({ length: 76 },
    (_, j) => ({ cat: j >= 56, run: -1, d: 0, back: false, rest: hash(j, 21) * 3, go: 0, j })), shown = [0, 0, 0, 0, 0];
  const HOLES = [31, 31, 0, 2, 3, 4, 5, 39, 40, 41, 42, 35, 11, 16, 17, 10, 18, 7, 9, 14, 23, 30];
  function rounds() { // a dozen or two short ways between doors, looked for two a frame
    if (runs.tried >= HOLES.length * 2) return; const t = (runs.tried = (runs.tried ?? 0) + 1) - 1, a = exitOf[HOLES[t % HOLES.length]],
      l = EX.map((e, k) => [Math.hypot(e.x - EX[a].x, e.z - EX[a].z), k]).filter((q) => q[0] > 2 && q[0] < 9 && !EX[q[1]].back &&
      Math.abs(ground(EX[q[1]].x, EX[q[1]].z) - ground(EX[a].x, EX[a].z)) < 0.7);
    if (!l.length) return; const b = l[Math.floor(hash(t, 31) * l.length)][1], w = routes.path(EX[a], EX[b], 24);
      if (w) { const p = routes.turned(routes.through(routes.turned(routes.through(w, EX[b])), EX[a]));
      runs.push({ p, len: routes.lengthOf(p) }); } }
  function scurry(o, dt, fast, sn, on) {
    const k = o.cat ? 1 : 0; if (o.run < 0) { o.rest -= dt * fast; if (!on || o.rest > 0 || !runs.length) return;
      o.run = Math.floor(hash(o.j, clock * 7) * runs.length) % runs.length; o.d = 0; o.back = hash(o.j, clock * 5) < 0.5; o.go = 1; }
    const r = runs[o.run]; o.go -= dt * fast; const still = o.go < 0;
      if (o.go < -(o.cat ? 4 : 0.5) * (0.4 + hash(o.j, Math.floor(o.d * 9)))) o.go = (o.cat ? 1.6 : 0.5) + hash(o.j,
      Math.floor(o.d * 7) + 3) * 1.4; const v = still ? 0 : (o.cat ? 0.9 : 1.9) * fast; o.d += v * dt;
    if (o.d >= r.len) { o.run = -1; o.rest = 0.3 + hash(o.j, clock * 3) * 3; return; }
    let d = o.back ? r.len - o.d : o.d, i = 2; const p = r.p;
      for (; i < p.length - 2; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (d <= l) break; d -= l; }
    const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) || 1, u = Math.min(1, d / l), dx = (p[i] - p[i - 2]) / l,
      dz = (p[i + 1] - p[i - 1]) / l, off = (hash(o.j, 41) - 0.5) * 0.3, x = p[i - 2] + dx * l * u - dz * off,
      z = p[i - 1] + dz * l * u + dx * off;
    addBeast(sn, k, x, z, Math.atan2(o.back ? -dx : dx, o.back ? -dz : dz) + (still && !o.cat ? Math.sin(clock * 5 + o.j) * 0.4 : 0), v,
      still ? (o.cat ? 2 : 1) : 0); }
  /** A flock goes round in step, each on their own share of the ring, so that nobody walks through anybody. of: how many share it. */
  /** A flock in front of the lens hides whoever the picture is about, so it moves over, all together, and comes back afterwards. */
  const shy = new Map(), over = { x: 0, z: 0 }; let lens = null, hasty = false, tick = 0;
  function moveOver(id, x, z) {
    let a = shy.get(id); if (!a) shy.set(id, a = { x: 0, z: 0, at: -1 }); if (a.at !== clock) { let X = 0, Z = 0; a.at = clock;
      if (lens) { const c = Math.cos(lens.az), s = Math.sin(lens.az), dx = x - lens.x, dz = z - lens.z, t = dx * s + dz * c,
        off = dx * c - dz * s;
        if (t > -1.2 && t < lens.far && Math.abs(off) < 1.7) for (const side of off < 0 ? [-1, 1] : [1, -1]) { const go = side * 1.8 - off;
          if (!routes.walkable(x + c * go, z - s * go)) continue; X = c * go; Z = -s * go; break; } }
      const dx = X - a.x, dz = Z - a.z, d = Math.hypot(dx, dz), k = hasty || d < 0.01 ? 1 : Math.min(1, tick * 1.6 / d);
      a.x += dx * k; a.z += dz * k; }
    over.x = x + a.x; over.z = z + a.z; return over; }
  function round(sn, k, j, of, cx, cz, R) { const q = clock * (k === 3 ? 0.1 : 0.14) + j * TAU / of + k * 2,
    r = R * (0.78 + 0.22 * Math.sin(j * 2.1 + clock * 0.21)), peck = Math.sin(clock * 0.7 + j * 1.9) > 0.45 ? 1 : 0;
    addBeast(sn, k, cx + Math.sin(q) * r, cz + Math.cos(q) * r * 0.85, Math.atan2(Math.cos(q), -Math.sin(q) * 0.85), 0.14, peck); }
  function herd(sn, s, dt, mode) {
    const at = s * 5, fast = mode === 'sweep' ? 3 : 1;
      for (let k = 0; k < 5; k++) { const n = Math.min(MOST[k], play.loose[at + k]); if (mode !== 'hold' || first) shown[k] = n; }
    sn.beasts.n = 0; if (runs.length < 44) { rounds(); rounds(); }
      if (mode === 'cut') { while (runs.length < 44 && (runs.tried ?? 0) < HOLES.length * 2) rounds();
      for (const o of beasts) if (runs.length) { o.run = o.j % runs.length; o.d = hash(o.j, 51) * runs[o.run].len; o.back = o.j % 2 === 0;
      o.go = hash(o.j, 52) - 0.3; } }
    for (const o of beasts) scurry(o, mode === 'cut' ? 0 : dt, fast, sn, o.cat ? o.j - 56 < shown[1] : o.j < shown[0]);
    const H = L.herd; for (let j = 0; j < shown[4]; j++) { const g = H[j % H.length], of = Math.ceil((shown[4] - j % H.length) / H.length);
      const at = moveOver(j % H.length, g.x, g.z);
      round(sn, 4, Math.floor(j / H.length), of, at.x, at.z, of < 3 ? 0.55 : 0.4 + of * 0.09); }
    for (const [k, sites] of [[2, [46, 47, 48]], [3, [47, 48, 46]]]) for (let j = 0; j < shown[k]; j++) {
      const p = L.work[sites[j % 3]], q = p[1 + (Math.floor(j / 3) % (p.length - 1))]; const at = moveOver(100 + q, PLACES.x[q],
        PLACES.z[q]);
        round(sn, k, j, 5, at.x, at.z, 0.42); }
  }

  // ---- houses and boats ----------------------------------------------------------------------------------------------------------
  const awake = new Uint8Array(64), asleep = new Uint8Array(64), open = new Uint8Array(64), smoke = new Uint8Array(64),
    glow = { windows: new Float32Array(64), lamp: new Float32Array(64), shutters: new Float32Array(64), smoke: new Float32Array(64) };
    let berth = -1, looked = -1;
  function look2(s) { // who is in, and which shops are open
    looked = s; awake.fill(0); asleep.fill(0); open.fill(0); smoke.fill(0); const h = s % 12;
    for (let i = 0; i < 203; i++) { const c = s * P + i, at = play.at[c];
      if (at < 0 || at > 255 || !(play.flags[c] & FLAG.INSIDE || ROWS[play.act[c]].place === 'in')) continue; const q = HOMES[at].site;
      if (play.act[c] === AT.sleep) asleep[q]++; else { awake[q]++; if (play.act[c] === AT.make || h === 3 || h === 9) smoke[q] = 150; } }
    for (let f = 0; f < firms; f++) if (play.firms.open[s * firms + f]) {
      const q = play.firms.site[s * firms + f]; if (q >= 64) continue; open[q] = 1;
      if (['bakery', 'smithy', 'tavern'].includes(SITES[q]?.trade)) smoke[q] = 220; } }
  function houses(sn, s, dt, mode) {
    if (looked !== s) look2(s); const d = Math.floor(s / 12), dark = sn.night > 0.35, o = sn.sites,
      k = mode === 'cut' || first ? 1 : Math.min(1, dt * (mode === 'sweep' ? 6 : 2.5)); o.state.fill(0);
    for (const h of HOMES) o.state[h.site] |= play.homes.state[d * 84 + h.id];
    for (let q = 0; q < SITES.length; q++) {
      const S = SITES[q], shop = S.trade !== null, lit = open[q] || awake[q] > 0, landmark = S.kind === 'landmark' && !shop;
      const w = lit ? (dark ? 235 : 60) : asleep[q] ? 10 : landmark ? (dark ? 60 : 30) : 0,
        l = open[q] ? 255 : !dark ? 0 : awake[q] ? 170 : landmark ? 130 : 45,
        sh = o.state[q] & (STATE.SHUT | STATE.BURNT) ? 255 : open[q] || awake[q] ? 0 : asleep[q] || shop ? 255 : 90;
      glow.windows[q] += (w - glow.windows[q]) * k; glow.lamp[q] += (l - glow.lamp[q]) * k;
        glow.shutters[q] += (sh - glow.shutters[q]) * k; glow.smoke[q] += (smoke[q] - glow.smoke[q]) * k * 0.6;
      o.windows[q] = glow.windows[q]; o.lamp[q] = glow.lamp[q]; o.shutters[q] = glow.shutters[q]; o.smoke[q] = glow.smoke[q]; } }
  // moorings: fishing boats at their berths, the fourth and the rowing boats where the final scene has them. The ship comes in round the
  // lighthouse
  const MOOR = [...SITES.filter((q) => q.berth).map((q) => [q.berth.x, q.berth.z, q.berth.yaw]), [-21.8, 7.4, -0.5], [1.3, 0.6, 1.57],
    [1.35, 9.2, 1.47], [-15.9, 1.4, 1.62], [18.2, 12.6, 0.08]], COURSE = [[-46, 15.2], [-22, 15], [-9, 11], [-3.6, 5.6]];
  function boats(sn, s, dt, mode) {
    const b = sn.boats, to = play.ship[s] ? 1 : 0; if (berth < 0 || mode === 'cut') berth = to;
      berth += Math.max(-1, Math.min(1, (to - berth) * 1e3)) * Math.min(Math.abs(to - berth), dt / (mode === 'sweep' ? 0.9 : 9));
    const u = berth * berth * (3 - 2 * berth), v = 1 - u, c = COURSE,
      at = (j) => v * v * v * c[0][j] + 3 * v * v * u * c[1][j] + 3 * v * u * u * c[2][j] + u * u * u * c[3][j],
      dx = 3 * (v * v * (c[1][0] - c[0][0]) + 2 * v * u * (c[2][0] - c[1][0]) + u * u * (c[3][0] - c[2][0])),
      dz = 3 * (v * v * (c[1][1] - c[0][1]) + 2 * v * u * (c[2][1] - c[1][1]) + u * u * (c[3][1] - c[2][1]));
    b.x[0] = at(0); b.z[0] = at(1); const near = Math.max(0, (u - 0.8) * 5); b.yaw[0] = Math.atan2(-dz, dx) * (1 - near) + 0.32 * near;
      b.lamp[0] = sn.night > 0.3 ? 220 : 0;
    MOOR.forEach((m, j) => { b.x[j + 1] = m[0]; b.z[j + 1] = m[1]; b.yaw[j + 1] = m[2] + Math.sin(clock * 0.4 + j) * 0.02;
      b.lamp[j + 1] = 0; }); }

  /**
   * Others may draw somebody elsewhere than staging put them. A gag runs a lender from door to door, wherever staging has her; show/lead.js
   * leads whoever a shot needs, and whoever stands in its way, up to four steps aside (led), counted from where staging has them.
   * Meanwhile life goes on here as if nothing
   * had
   * happened. When they stop, whoever was left far from their place walks on from there.
   * saidX, saidZ: what the last fill wrote. A lender is written where the gag left her, so that she does not flicker in its last frame.
   */
  function lent(p, i) {
    const x = p.x[i], z = p.z[i], d = Math.hypot(x - X[i], z - Z[i]);
    if (Math.abs(x - saidX[i]) + Math.abs(z - saidZ[i]) > 0.02) {
      moved[i] = state[i] !== IN && (d > 4.4 || !led[i]) ? 2 : 1; lentX[i] = x; lentZ[i] = z;
        return; }
    if (!moved[i]) return; moved[i] = 0; if (Math.hypot(lentX[i] - X[i], lentZ[i] - Z[i]) < 0.12) return;
    X[i] = lentX[i]; Z[i] = lentZ[i]; stirred = true;
    if (state[i] === IN) { exit[i] = routes.exitNear(X[i], Z[i]); return; }
    state[i] = HERE; ways[i] = null; fresh[i] = 2; wait[i] = 0; }

  // ---- every frame ---------------------------------------------------------------------------------------------------------------
  /** A guess at the seconds left in this slot, when the director does not say: from how fast the clock has been moving. */
  function gauge(slot, dt, plan) {
    if (dt > 0 && last >= 0) { const r = (slot - last) / dt; if (r > 0) rate += (r - rate) * (rate ? 0.3 : 1); } last = slot;
    left = plan?.left !== undefined ? plan.left / 1000 : rate > 0.01 ? Math.max(0.5, Math.min(9, (Math.floor(slot) + 1 - slot) / rate)) :
      4; }
  function fill(snapshot, slot, dt, mode = 'hold', plan = null) {
    const p = snapshot.people, sweep = mode === 'sweep', cut = mode === 'cut' || first,
      card = mode === 'hold' && plan?.to === slot && plan.left === undefined && Math.floor(slot) === slot && now === slot - 1,
      // a card lands when its slot is over, on the stroke of the next: everybody stays with what the card is about until the clock runs
      // again
      whole = card ? now : Math.max(0, Math.min(play.slots - 1, Math.floor(slot))); clock += dt; searches = 0; sinceSet += dt;
        gauge(slot, dt, plan);
    let s = whole, land = false; if (sweep && rate > 0) {
      const end = plan?.to === undefined ? play.slots - 1 : Math.min(play.slots - 1, Math.floor(plan.to));
        land = plan?.to !== undefined && (plan.to - slot) / rate < 1.3;
      s = land ? end : Math.min(end, whole + Math.ceil(rate * 0.5));
        if (!land && snapshot.night < 0.5) { const h = s % 12;
        if (h < 4 || h > 9) s = Math.max(0, Math.min(end, s - h + (h < 4 ? 5 : 8))); } }
    if (cut) { state.fill(IN); load.fill(-1); owner.fill(-1); goal.fill(-1); lines.clear(); moved.fill(0); } else for (let i = 0; i < N;
      i++) lent(p, i); still0.set(led); led.fill(0);
    if (cut || s !== now && (!sweep || land || sinceSet > 0.8)) assign(s, cut);
    if (!sweep && !card) for (const l of lines.values()) if (l.who.length && now === whole) serve(l,
      Math.min(Math.max(0, l.who.length - 2), Math.floor(Math.min(0.62, slot - whole) * Math.min(7, l.who.length * 1.3))));
    if (cut) for (let i = 0; i < N; i++) { fresh[i] = 0; wait[i] = 0; exit[i] = goalExit[i]; next[i] = -1; const g = goal[i];
      if (g >= 0) { settle(i); since[i] = 9 * hash(i, 13); X[i] = PLACES.x[g]; Z[i] = PLACES.z[g]; yaw[i] = PLACES.yaw[g]; } else {
      X[i] = EX[exit[i]].x; Z[i] = EX[exit[i]].z; } }
    crowd(); out = 0; for (let i = 0; i < N; i++) if (load[i] >= 0) { if (state[i] === IN && goal[i] < 0) load[i] = -1; else out++; }
      const most = sweep ? 4 : 2;
    for (let i = 0; i < N; i++) {
      since[i] += dt; if (fresh[i] === 2) { wait[i] -= dt; if (wait[i] <= 0 && (state[i] === IN || searches < most)) {
        if (detained(i, sweep)) wait[i] = 0.4; else depart(i, sweep); } }
      if (state[i] === GOING || state[i] === LEAVING) walk(i, dt, sweep);
        else if (state[i] === HERE && goal[i] >= 0) { ease(i, PLACES.x[goal[i]], PLACES.z[goal[i]], fresh[i] ? 0 : dt * 0.8);
        // nobody the camera needs goes for a stroll, and nobody sets off while a face fills the picture
        if (!sweep && !fresh[i] && !still0[i] && !plan?.quiet) { if (load[i] >= 0) back(i); else stroll(i); }
          } else if (state[i] === IN && !sweep && !fresh[i] && !plan?.quiet) errand(i);
    }
    // who stands with whom: only when somebody has come or gone
    if (stirred) { stirred = false; byGroup.clear();
      for (let i = 0; i < N; i++) if (state[i] === HERE && goal[i] >= 0) { const g = PLACES.group[goal[i]];
        if (g >= 0) { const l = byGroup.get(g); if (l) l.push(i); else byGroup.set(g, [i]); } } }
    for (let i = 0; i < N; i++) paint(p, i, dt, sweep);
    herd(snapshot, whole, dt, cut ? 'cut' : mode); houses(snapshot, whole, dt, cut ? 'cut' : mode);
      boats(snapshot, whole, dt, cut ? 'cut' : mode);
    const t = whole * 4; snapshot.chest = Math.max(0, Math.min(1, play.town[t] / 3200));
      snapshot.sacks = Math.max(0, Math.min(1, play.town[t + 1] / 8)); snapshot.signs.length = 0;
    if (log && asked < N && !cut) for (let k = 0; k < 2 && asked < N;
      k++, asked++) mood[asked] = log.ask({ k: 'TRUST', where: { who: asked, d: [play.firstDay, play.firstDay + 6] }, get: 'sum',
      of: 'delta' }) ?? 0;
    first = false;
  }
  /** Pose, hands, face and glance of one person. */
  function paint(p, i, dt, sweep) {
    p.x[i] = saidX[i] = moved[i] === 2 ? lentX[i] : X[i]; p.z[i] = saidZ[i] = moved[i] === 2 ? lentZ[i] : Z[i]; p.look[i] = -1;
      p.phase[i] = (clock * 0.4 + hash(i, 6)) % 1;
      if (state[i] === IN) { p.marks[i] = MARKS.HIDDEN; p.speed[i] = 0; p.prop[i] = 0; p.pose[i] = 0; return; }
    const r = ROWS[kind[i]], g = goal[i], still = state[i] === HERE;
      let ps = r.pose, h = load[i] >= 0 ? load[i] : hands[i], m = 0, to = g >= 0 ? PLACES.yaw[g] : yaw[i];
    p.face[i] = faceOf(i); p.speed[i] = still ? 0 : speed[i];
    if (!still) ps = r.act === 'steal' || r.act === 'covert' ? pose.sneak : h &&
      (h === prop.crate || h === prop.barrel || h === prop.sack) ? pose.carry : pose.stand;
    else if (g >= 0) {
      const group = PLACES.group[g], l = group >= 0 ? byGroup.get(group) : null,
        idle = r.place === 'idle' || done[i] || i === WILF || load[i] >= 0;
      if (r.place === 'tavern' && (group < 1000 || group >= 2000)) ps = pose.laugh;
        else if (r.place === 'tavern' && r.act === 'visit' && l) {
        const beat = Math.floor(clock / 3.3 + i * 0.7) % 5; if (beat === 0) p.look[i] = l[(l.indexOf(i) + 1) % l.length]; }
      else if (r.place === 'firm' && load[i] < 0 && group >= 2000) {
        ps = l.length > 1 && (Math.floor(clock / 3.1 + group) + i) % 3 === 0 ? pose.talk :
        i % 4 === 1 ? pose.sweep : pose.listen; if (ps === pose.sweep) h = prop.broom;
        else if (l.length > 1) p.look[i] = l[(l.indexOf(i) + 1) % l.length]; }
      else if (r.place === 'firm' && load[i] < 0) { const S = SITES[siteOf(play.at[now * P + i], now)], T = TRADES[S?.trade];
        ps = T ? pose[T[0]] : pose.stand; if (S?.kind === 'yard' && i % 3 === 0) { ps = pose.crouch; h = prop.basket; }
        if (S?.kind === 'jetty') h = i % 2 ? prop.net : 0; }
      else if (idle && l && l.length > 1) { const beat = Math.floor(clock / 2.9 + group * 0.37), say = l[beat % l.length],
        other = l[(beat + 1) % l.length]; ps = say === i ? (beat % 7 === 3 ? pose.point : pose.talk) : (beat + i) % 5 === 0 ? pose.laugh :
        (beat + i) % 9 === 4 ? pose.shrug : pose.listen; p.look[i] = say === i ? other : say; }
      else if (idle) { ps = hash(i, Math.floor(clock / 7 + i)) < 0.6 ? pose.stand : pose.listen;
        if (group >= 2000) to = (hash(i, g) - 0.5) * 1.7; }
      const term = punished.size ? serves(i, now) : '';
      if (term === 'shame') { ps = pose.stand; h = prop.signboard; p.face[i] = face.worry; p.look[i] = -1; }
        else if (term === 'labour') { ps = pose.sweep; h = prop.broom; p.face[i] = face.cross; p.look[i] = -1; }
      if (r.act === 'caught' && Math.hypot(X[WILF] - X[i], Z[WILF] - Z[i]) < 3) p.look[i] = WILF;
      const o = play.other[now * P + i]; if (o >= 0 && o < N && state[o] === HERE &&
        Math.hypot(X[o] - X[i], Z[o] - Z[i]) < 2) p.look[i] = o;
      yaw[i] = turn(yaw[i], to, dt * 6); if (ONE.has(ps)) p.phase[i] = Math.min(1, since[i] / 1.6);
    }
    if (sweep && still) p.look[i] = -1;
    if (i !== WILF && !h && nightNow > 0.55 && hash(i, 14) < 0.35) h = prop.lantern ?? 0; if (h && h === prop.lantern) m |= MARKS.LANTERN;
      if (r.act === 'shift' && hourAt(now) < 11) m |= MARKS.NIGHTCAP;
    p.yaw[i] = yaw[i]; p.pose[i] = ps; p.prop[i] = h; p.marks[i] = m;
  }
  let nightNow = 0; const run = (sn, slot, dt, mode, plan) => { nightNow = sn.night; lens = plan?.lens ?? null; hasty = mode === 'cut';
    tick = dt; fill(sn, slot, dt, mode, plan); };
  return { fill: run, home: (who) => (who < N ? home[who] : -1), led,
    /** Where somebody is, and the place they are on their way to, if they have one. */
    at: (who) => { const g = who < N ? goal[who] : -1; return { x: X[who], z: Z[who], hidden: state[who] === IN,
      goal: g >= 0 ? { x: PLACES.x[g], z: PLACES.z[g] } : null }; } };
}

/**
 * A plain working day, seven times over, for the Monday before the first seal, when there is no week to show yet. It holds no cue, no
 * animal and no claim:
 * people of each trade at their work, some shopping, the rest about the streets. The same for everybody who opens the same town.
 */
export function ordinary(code = 0) {
  const P = 263, slots = 84, n = slots * P, F = DATA.FIRMS.flatMap((f) => Array(f.n).fill(f)), nf = F.length, left = {};
    for (const s of SITES) if (s.trade) (left[s.trade] ??= []).push(s.id); const site = F.map((f) => left[f.kind].shift());
  const p = { P, slots, firstDay: 0, act: new Uint8Array(n), spot: new Uint8Array(n), at: new Int16Array(n).fill(-1),
    good: new Uint8Array(n).fill(255), other: new Int16Array(n).fill(-9), flags: new Uint16Array(n),
    money: new Float32Array(7 * P).fill(40),
    ship: new Uint8Array(slots), wilf: new Uint8Array(slots), cues: [],
      firms: { open: new Uint8Array(slots * nf), site: new Uint8Array(slots * nf), sign: new Uint8Array(slots * nf),
      queue: new Uint8Array(slots * nf) },
    homes: { folk: new Uint8Array(588).fill(2), state: new Uint8Array(588), animals: new Uint8Array(588) },
      loose: new Uint16Array(slots * 5), town: new Float32Array(slots * 4) };
  const crew = F.map((f, k) => ROSTER.slice(0, 203).flatMap((r, i) => (r.trade === f.trade ? [i] : [])).filter((_,
    j) => j % f.n === k - F.findIndex((x) => x.kind === f.kind))), job = new Int16Array(P).fill(-1);
    crew.forEach((l, f) => l.forEach((i) => { job[i] = f; }));
  for (let s = 0; s < slots; s++) {
    const h = s % 12, night = h < 3 || h === 11; p.wilf[s] = [8, 3, 1, 14, 4, 5][(s + code) % 6]; p.town.set([1600, 5, 60, 0], s * 4);
      F.forEach((f, k) => { p.firms.site[s * nf + k] = site[k];
      p.firms.open[s * nf + k] = f.kind === 'tavern' ? h >= 7 && h < 11 : h >= 3 && h <= 8; });
    for (let i = 0; i < P; i++) {
      const c = s * P + i, u = hash(i * 13 + s, code), hm = HOMES[(i * 37 + 5) % 84],
        put = (a, spot, at, flags = 0) => { p.act[c] = AT[a]; p.spot[c] = spot; p.at[c] = at; p.flags[c] = flags; };
      if (night) { put('sleep', i < 203 ? SITES[hm.site].spot : 0, i < 203 ? hm.id : -1, 3); continue; }
      const f = job[i], quota = f >= 0 && crew[f].indexOf(i) < 9,
        shop = (k) => { const l = F.flatMap((x, j) => (x.kind === k ? [j] : [])); return l[Math.floor(hash(i, 17) * l.length)]; };
      if (quota && p.firms.open[s * nf + f] && i !== WILF) put('work',
        { tavern: 9, bakery: 10, weaver: 11, smithy: 11, boat: 15 }[F[f].kind] ?? 16, 256 + f);
      else if (h >= 3 && h <= 7 && u < 0.17) put('buy', 10, 256 + shop('bakery'));
        else if (h >= 7 && u < 0.3) put('visit', 9, 256 + shop('tavern'));
      else if (u > 0.82) put('home', SITES[hm.site].spot, hm.id, 1);
        else { const spot = [SITES[hm.site].spot, SITES[hm.site].spot, 8, 8, 14, 1][Math.floor(hash(i, s >> 1) * 6)] || 8;
        put('idle', spot === 18 ? 8 : spot, spot === SITES[hm.site].spot && i < 203 ? hm.id : -1); } } }
  return p;
}
