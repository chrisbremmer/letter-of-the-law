// The opening film (DESIGN.md, section 2): fifteen seconds in which a sensible law goes wrong, and the stranger watching gets the pen.
// main.js makes it on the screen `opening` and calls frame() instead of the director's. What it stages was simulated: the figures and the
// people are those of data/prologue.json (tools/bake-prologue.mjs). It makes no sound and has no menu, and any tap goes on to the pen.
//
// HOW TO CALL IT
//   const facts = await loadFacts();                      then createStage(canvas, { tier, first: firstOf(facts) })
//   const film = createOpening({ stage, facts, root, reduced, sheet, onCover, onEnd });
//   film.frame(dt)   every frame, before stage.render(dt), until film.over
//   onCover()        blank paper hides the whole picture. Now report 'ended' to the game, let the director rest, and cut the camera.
//   sheet()          the box of the writing sheet as it will lie, { left, top, width, height }: the blank paper shrinks into it
//   onEnd()          it has taken itself off the page
// It is moved by the clock it is given and by nothing else, so a test or a contact sheet can stop it at any moment.
import { ACTIONS } from '../sim/data.js';
import { ROSTER } from '../data/roster.js';
import { SITES } from '../data/sites.js';
import { POSES, FACES } from '../stage/people.js';
import { PROPS } from '../stage/props.js';
import { count, figures, introduce } from '../story/text.js';
import { MARKS, PEOPLE, addBeast, createSnapshot, hourAt } from './snapshot.js';
import { createStaging, ordinary } from './staging.js';

const NESSA = 0, ARCH = 39, GRANARY = 31, SHIP = 0, QUEUE = 1, HUTCHES = 0, DOOR = 2, IDEAS = 16;
/**
 * The old magistrate. All 227 bodies belong to the player's town and he is none of them, so he borrows a visitor's, who comes ashore only
 * in the sailors' weeks. Until data/roster.js has a 'former magistrate', that body is dressed here, before the stage carves it.
 */
const known = ROSTER.findIndex((r) => r.role === 'former magistrate');
export const MAGISTRATE = known >= 0 ? known : ROSTER.findIndex((r) => r.role === 'visitor' && r.pro === 'he');
if (known < 0) ROSTER[MAGISTRATE].look = { coat: 1, top: 'black', bot: 'black', ruff: 1, hat: 'wig', face: 'proud', nose: 'big',
  style: 'short', stout: 1.34, scale: 1.1, skin: 0xf3c8a2, hair: 0xf4efe6 };

/** When each shot begins, in seconds. */
export const CUTS = { notice: 0, queue: 2.6, arch: 5.2, town: 8.3, pram: 9.6, boat: 12 };
/** Then blank paper rises, it hides everything, the pen lands, the paper shrinks into the sheet, the end. */
export const PAPER = { rise: 13.4, covered: 13.95, pen: 14.2, hand: 15.1, end: 15.7 };
const NAMES = Object.keys(CUTS), STARTS = Object.values(CUTS), NAILS = [0.55, 0.78, 1.01];
const PATIENCE = 3;                          // how long the first shot waits, at most, for the last bodies to be carved

/** The camera of each shot: where it starts, where it goes, at what,
  and in how long. slot: the time of day. clear: nobody else may be here. */
const SHOTS = {
  notice: { from: 'face', to: 'face', focus: { x: 14.4, z: 7.3 }, slot: 4.2, clear: [14.4, 9.5, 5, 3.6] },
  queue: { from: 'granary', to: 'face', focus: { x: -13.7, z: -3 }, tall: -1.55, ms: 2600, slot: 17.2, clear: [-13.5, -2.6, 8, 1.8] },
  arch: { from: 'face', to: 'face', focus: { x: 18.35, z: -1.4 }, tall: -0.3, slot: 23, night: true, clear: [18.4, -1, 1.6, 1.8] },
  town: { from: 'wide', to: 'wide', focus: null, slot: 23.4, night: true, clear: [99, 0, 0, 0] },
  pram: { from: 'face', to: 'face', focus: { x: -14.3, z: -3 }, tall: -1.35, slot: 28.2, clear: [-13.5, -2.6, 8, 1.8] },
  boat: { from: 'face', to: 'face', focus: { x: -5.2, z: 7.6 }, slot: 29.5, clear: [-5, 8, 5, 2.4] } };

const index = (list) => Object.fromEntries(list.map((name, i) => [name, i]));
const pose = index(Object.keys(POSES)), face = index(Object.keys(FACES)), prop = index(PROPS);
const upright = () => innerWidth / innerHeight < 0.9;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), smooth = (u) => u * u * (3 - 2 * u);
const hash = (i, k = 0) => { const a = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return a - Math.floor(a); };
const sum = (list) => list.reduce((a, x) => a + x, 0);

/** Somewhere on a way of corners [x, z, x, z...], d units along it. Writes into `spot`; `over` once the way has ended. */
const spot = { x: 0, z: 0, yaw: 0, over: false };
function along(way, d) {
  for (let i = 2; i < way.length; i += 2) {
    const dx = way[i] - way[i - 2], dz = way[i + 1] - way[i - 1], long = Math.hypot(dx, dz);
    if (d > long && i < way.length - 2) { d -= long; continue; }
    const u = clamp(d / long); spot.over = d > long; spot.yaw = Math.atan2(dx, dz);
    spot.x = way[i - 2] + dx * u; spot.z = way[i - 1] + dz * u; return;
  }
}

export function createOpening({ stage, facts, root = document.body, reduced = false, sheet = null, onCover = () => {}, onEnd = () => {} }) {
  const calm = typeof reduced === 'function' ? reduced() : reduced, snap = createSnapshot(), p = snap.people;
  // Two wigs in one picture would be two magistrates.
  const bald = (c) => ROSTER[c.who]?.look.hat !== 'wig', before = facts.queue.before.order.filter(bald);
  const after = facts.queue.after.order.filter(bald), crowd = before.slice(12, 22).map((c) => c.who);
  // The honest days: up to the one on which somebody first thought of breeding rats.
  const quiet = Math.max(1, facts.days.findIndex((d) => d >= facts.breeders.order[0].d)), caught = sum(facts.handed.slice(0, quiet));
  const others = facts.breeders.n - 1, most = Math.max(...facts.nessa.kept);

  // Everybody else goes about an ordinary working week. Those who act in the film are at home in it.
  const cast = new Set([NESSA, MAGISTRATE, ...before.map((c) => c.who), ...after.map((c) => c.who)]), play = ordinary(1000);
  for (let s = 0; s < play.slots; s++) {
    play.loose[s * 5] = Math.round(facts.loose[0] ?? 0);
    for (const who of cast) { const i = s * play.P + who; play.act[i] = ACTIONS.indexOf('home'); play.at[i] = -1; play.flags[i] = 1; }
  }
  const town = createStaging({ play }), away = new Uint8Array(PEOPLE), ahead = { to: 0, left: 9000 };
  // Who else breeds rats, one to a door, a step outside it.
  const doors = new Map(facts.doors.map((d) => [d.site, d.n])), keepers = [];
  for (const b of facts.breeders.order.slice(1)) {
    if (!doors.has(b.site) || !SITES[b.site] || keepers.length === IDEAS || keepers.some((k) => k.site === b.site)) continue;
    const { x, z, yaw } = SITES[b.site].door, c = Math.cos(yaw) * 0.35, s = Math.sin(yaw) * 0.35;
    keepers.push({ who: b.who, site: b.site, x: x - c + s, z: z + s + c, yaw });
  }

  // ---- the paper things in front of the stage ---------------------------------------------------------------------------
  const layer = document.createElement('div'); layer.id = 'film'; layer.innerHTML = `<style>${CSS}</style>${ART}`;      // constants only
  layer.setAttribute('role', 'group'); layer.setAttribute('aria-label', `Opening film. ${facts.law.typed}`);
  const el = Object.fromEntries([...layer.querySelectorAll('[data-as]')].map((e) => [e.dataset.as, e])), last = new Map();
  /** The page is touched only where something has changed. */
  function style(name, key, value) {
    const k = `${name}.${key}`; if (last.get(k) !== value) { last.set(k, value); el[name].style[key] = value; }
  }
  function write(name, text) { if (last.get(name) !== text) { last.set(name, text); el[name].textContent = text; } }
  const show = (name, on) => style(name, 'visibility', on ? 'inherit' : 'hidden');
  const move = (name, x, y, turn = 0, size = 1, unit = 'px') => style(name, 'transform',
    `translate(${x.toFixed(1)}${unit},${y.toFixed(1)}${unit}) rotate(${turn.toFixed(2)}deg) scale(${size.toFixed(3)})`);
  const [, sum1, sum2] = /^(\w+ \w+) (.*)$/.exec(facts.law.typed); write('law', sum1); write('law2', sum2); root.append(layer);

  // ---- the clock ---------------------------------------------------------------------------------------------------------
  let t = 0, waited = 0, shot = -1, rate = 1, light = 0, push = false, covered = false, over = false, whole = !stage.whole, box = null;
  Promise.resolve(stage.whole).then(() => { whole = true; }, () => { whole = true; });
  const since = () => t - STARTS[shot];
  /** 0 before a, 1 after b. With reduced motion a thing is simply there from a on. */
  const line01 = (a, b, x = t) => (calm ? (x >= a ? 1 : 0) : clamp((x - a) / (b - a))), ramp = (a, b, x) => smooth(line01(a, b, x));

  // ---- people and animals -----------------------------------------------------------------------------------------------
  /** One actor, this frame. Whoever is not put somewhere is where staging has them. */
  function put(who, x, z, yaw, does, { hand = 0, mood = face.calm, speed = 0, phase = 0 } = {}) {
    p.x[who] = x; p.z[who] = z; p.yaw[who] = yaw; p.pose[who] = does; p.prop[who] = hand; p.face[who] = mood; p.speed[who] = speed;
    p.look[who] = -1; p.phase[who] = phase; p.marks[who] = 0;
  }
  const rat = (x, z, yaw, speed = 0, sits = 0, by = -1) => addBeast(snap, 0, x, z, yaw, calm ? 0 : speed, sits, by);
  const held = (by) => rat(0, 0, 0, 0, 0, by);
  function set(gag, a, b, k) { const s = snap.sets, i = s.n++; s.gag[i] = gag; s.a[i] = a; s.b[i] = b; s.k[i] = k; s.id[i] = 0; }
  /** A rat with somewhere to go: from (x0, z0) at second `from` to a place of its own, and then about there. */
  function scamper(i, from, x0, z0, x1, z1) {
    const s = since() - from, dx = x1 - x0, dz = z1 - z0; if (s < 0) return;
    const u = calm ? 1 : clamp(s * 2.6 / Math.max(0.2, Math.hypot(dx, dz)));
    if (u < 1) return void rat(x0 + dx * u, z0 + dz * u, Math.atan2(dx, dz), 2.6);
    const q = s * (0.7 + hash(i, 3)) + i, r = calm ? 0 : 0.07;
    rat(x1 + Math.sin(q) * r, z1 + Math.cos(q * 1.3) * r, i * 2.4 + (calm ? 0 : q * 0.6), 0.2, i % 3 === 0 ? 1 : 0);
  }

  const LINE = SITES[GRANARY].queue, [X, Z] = LINE[0], STEP = LINE[1][0] - X, DESK = { x: -16.25, z: -3.35 }, WEST = -Math.PI / 2;
  const LEAVE = [X, Z, X - 0.25, Z + 0.75, X - 3.2, Z + 1.25, X - 9, Z + 1.3];
  /** The line at the Granary. Every `beat` seconds the first is paid and goes, and the others move up. dress() puts one who still waits. */
  function queue(order, beat, dress) {
    const u = calm ? Math.floor(since() / beat) : since() / beat, n = Math.floor(u), moved = calm ? n : n + smooth(clamp((u - n) * 2 - 1));
    for (let k = 0; k < order.length && k - moved <= LINE.length + 3; k++) {
      const { who } = order[k], place = k - moved;
      if (place >= 0) { dress(who, k, X + place * STEP, Z + (hash(who) - 0.5) * 0.16, place, moved !== n); continue; }
      const d = Math.max(0, u - k - 0.5) * beat * 1.7; along(LEAVE, d);
      if (spot.over || calm) p.marks[who] = MARKS.HIDDEN;
      else put(who, spot.x, spot.z, spot.yaw, d > 0.8 ? pose.stand : pose.cheer, { hand: prop.purse, mood: face.glee, speed: 1.7 });
    }
    return u;
  }

  const SCENES = {
    /** The law. He reads it out where the crier stands, and is pleased with it. There are rats. */
    notice() {
      const s = since(), does = [pose.listen, pose.aghast, pose.listen, pose.cheer];
      put(MAGISTRATE, 14.4, 7, -0.12, pose.crier, { hand: prop.scroll, mood: face.glee });
      crowd.forEach((who, i) => {                                              // to his left and right: nobody stands in front of him
        const a = (i % 2 ? 1 : -1) * (0.95 + (i >> 1) * 0.3), r = 1.35 + (i % 3) * 0.3;
        const x = 14.4 + Math.sin(a) * r * 1.15, z = 7.05 + Math.cos(a) * r;
        put(who, x, z, Math.atan2(14.4 - x, 7 - z), does[i % 4], { mood: i % 4 === 1 ? face.worry : face.calm }); });
      for (let i = 0; i < 16; i++) {
        const q = (calm ? 0 : s) * (0.9 + hash(i) * 0.7) + i * 2.2, r = 0.9 + hash(i, 2) * 1.7, c = Math.cos(q), d = Math.sin(q);
        rat(14.4 + d * r * 1.5, 8 + c * r * 0.55, Math.atan2(c * 1.5, -d * 0.55), 1.6); }
    },
    /** It works. Everybody brings a rat by the tail, and he pays with pleasure. */
    queue() {
      const u = queue(before, 0.7, (who, k, x, z, place, going) => put(who, x, z, WEST,
        going ? pose.stand : place < 0.01 ? pose.holdup : pose.queue,
        { hand: prop.rat, mood: k % 3 ? face.calm : face.glee, speed: going ? 1.1 : 0 }));
      put(MAGISTRATE, DESK.x, DESK.z, 1.25, pose.handover, { hand: prop.purse, mood: face.glee, phase: calm ? 0.5 : u % 1 });
      set(QUEUE, GRANARY, before.length, clamp(0.2 + u * 0.16));
    },
    /** Then Nessa Crake thinks. Two rats, six, and then all she has room for. */
    arch() {
      const s = since(), u = line01(0.25, 0.8, s); set(DOOR, ARCH, NESSA, 1);
      if (s > 1.9) set(HUTCHES, ARCH, Math.ceil(most / 4), line01(1.9, 2.6, s));
      if (u > 0) put(NESSA, 18.45 - u * 0.8, -2.15 + u * 0.75, u < 1 ? -0.8 : 0.3, u < 1 ? pose.stand : pose.feed,
        { hand: prop.bowl, mood: face.sly, speed: u < 1 ? 1.7 : 0 });
      for (let i = 0; i < most; i++) {
        const a = i * 2.4, r = 0.17 + Math.sqrt(i) * 0.19, x = 17.95 + Math.sin(a) * r, z = -0.55 + Math.cos(a) * r * 0.75;
        if (i < 2) scamper(i, 0.55, 18.55, -2.1, x, z); else scamper(i, i < 6 ? 1.75 : 2.2 + i * 0.04, 17.95, -0.55, x, z); }
    },
    /** And she is not the only one who can count. */
    town() {
      const s = since();
      facts.doors.slice(0, 14).forEach((d, i) => {
        snap.sites.windows[d.site] = 240; snap.sites.lamp[d.site] = 220;
        if (s > i * 0.05) set(HUTCHES, d.site, Math.min(4, Math.ceil(d.n / 4)), line01(i * 0.05, i * 0.05 + 0.33, s)); });
      for (const [i, k] of keepers.entries())
        put(k.who, k.x, k.z, k.yaw, pose.feed, { hand: i % 2 ? prop.bowl : prop.lantern, mood: face.sly });
    },
    /** The same line and the same desk, two weeks later. She is there at daybreak, before everybody else. */
    pram() {
      const s = since(), n = Math.min(40, sum(after.map((c) => c.n)));
      queue(after, 2.6, (who, k, x, z, place, going) => {
        const mood = who === NESSA || k % 3 ? face.glee : face.sly;
        if (who === NESSA) put(who, x + 0.6, z, WEST, going ? pose.stand : pose.push, { hand: prop.pram, mood, speed: going ? 0.8 : 0 });
        else put(who, x + (place > 0.2 ? 0.55 : 0), z, WEST, pose.queue, { hand: k % 2 ? prop.cage : prop.rat, mood });
        if (who === NESSA || k % 2) held(who); });
      put(MAGISTRATE, DESK.x, DESK.z, 0.55, s < 0.5 ? pose.stand : pose.aghast, { mood: face.worry });
      for (let i = 0; i < n; i++) {
        const q = (calm ? 0 : s) * (0.8 + hash(i, 2)) + i, x = -14.6 + hash(i) * 6.4 + Math.sin(q) * 0.25;
        rat(x, -2.25 + hash(i, 5) * 0.55, Math.cos(q) > 0 ? 1.6 : -1.6, 0.5, i % 4 === 0 ? 1 : 0); }
      set(QUEUE, GRANARY, after.length, 0);
    },
    /** He leaves. He was not asked. Aboard the ship: stage/ has people at sea stand as high as the quay, too high for a rowing boat. */
    boat() {
      const s = calm ? 0.6 : since(), x = -4.6 - s * 0.75, z = 7.6 + s * 0.35, b = snap.boats;
      b.x[SHIP] = x; b.z[SHIP] = z; b.yaw[SHIP] = Math.PI - 0.4;   // so turned, the sails leave the sun on his face
      put(MAGISTRATE, x, z + 0.6, -0.1, pose.stand, { hand: prop.bundle, mood: face.worry });
    } };

  // ---- a shot begins ------------------------------------------------------------------------------------------------------
  function look(name, now) {
    // `tall`: how far to move over in an upright picture, which is narrow: the desk must be in it too
    const c = SHOTS[name], focus = c.focus && { x: c.focus.x + (upright() ? c.tall ?? 0 : 0), z: c.focus.z };
    stage.shot(now && !calm ? c.from : c.to, now ? { focus, cut: true } : { focus, ms: c.ms });
  }
  function begin(i) {
    const name = NAMES[shot = i], c = SHOTS[name], [x, z, w, d] = c.clear; look(name, true); push = !calm && c.from !== c.to;
    if (name === 'arch') stage.drag(...(upright() ? [60, 150] : [180, 20]));             // round the awning of the next stall
    // the notice hangs where the writing sheet will lie, so the picture makes room for it
    const r = name === 'notice' && el.notice.parentNode.getBoundingClientRect();
    stage.setInset(!r ? {} : upright() ? { bottom: Math.max(0, innerHeight - r.top) } : { right: Math.max(0, innerWidth - r.left) });
    snap.slot = c.slot; snap.hour = hourAt(c.slot); fill(0, 'cut');
    for (let who = 0; who < PEOPLE; who++) away[who] = cast.has(who) || Math.abs(p.x[who] - x) < w && Math.abs(p.z[who] - z) < d ? 1 : 0;
  }
  function fill(dt, mode) { ahead.to = snap.slot + 1; town.fill(snap, snap.slot, dt, mode, ahead); }

  // ---- what lies in front ------------------------------------------------------------------------------------------------
  const PAGES = {
    /** Down it comes, and three blows of the hammer. */
    notice() {
      const u = ramp(0.1, 0.42), hit = calm ? 0 : sum(NAILS.map((n) => Math.sin(clamp((t - n) / 0.12) * Math.PI)));
      move('notice', 0, (u - 1) * 120 + hit * 0.5, (u - 1) * 9 + 0.6 + hit * 0.7, 1, 'dvh');
      NAILS.forEach((n, i) => show(`nail${i}`, t > n));
    },
    /** Rats in, money out: one coin of the picture is a shilling. */
    tally(name, s) {
      const n = Math.floor(caught * (calm ? 1 : line01(0.3, 2.5, s))), { kept, chest, settings, law } = facts;
      style('ratside', 'display', name === 'pram' ? 'none' : 'flex'); style('coinside', 'display', name === 'town' ? 'none' : 'flex');
      write('rats', figures(name === 'town' ? Math.round(kept[0] + (kept.at(-1) - kept[0]) * line01(0.1, 1, s)) : n));
      const coins = name === 'pram' ? settings.chest + (chest.end - settings.chest) * line01(0, 1.1, s) : n * law.each;
      write('coins', figures(Math.round(coins / 2)));
    },
    /** What one rat brings; then what two would. */
    thought(name, s) {
      const q = stage.project(NESSA), size = 0.4 + 0.6 * ramp(0.9, 1.1, s);
      style('thought', 'left', `${q.x.toFixed(0)}px`); style('thought', 'top', `${q.y.toFixed(0)}px`);
      style('thought', 'transform', `translate(${upright() ? -50 : -86}%,-104%) scale(${size.toFixed(3)})`);
      style('tail', 'transform', upright() ? 'translate(-90px)' : 'none'); show('one', s < 1.75); show('many', s >= 1.75);
    },
    /** The first thought again, over one door after another. */
    ideas(name, s) {
      for (let i = 0; i < IDEAS; i++) {
        const from = 0.12 + i * 0.045, q = keepers[i] && s > from ? stage.project(keepers[i].who) : null;
        show(`idea${i}`, Boolean(q?.visible));
        if (q?.visible) move(`idea${i}`, q.x, q.y, 0, 0.3 + 0.7 * ramp(from, from + 0.18, s)); }
    },
    chest(name, s) { move('chest', 0, 0, -104 * ramp(0.15, 0.7, s)); },
    coin(name, s) {
      const x = (1 - (1 - line01(0.8, 2.2, s)) ** 2) * (upright() ? -13 : -46); move('coin', x, 0, x * 7.4, 1, 'dvh');
    },
  };
  /** Which of them are on the screen, and when, counted from the start of the shot. */
  const ON = { notice: ['notice', 0], tally: ['queue town pram', 0], thought: ['arch', 0.9], ideas: ['town', 0],
    chest: ['pram', 0], coin: ['pram', 0.8] };
  function caption(name, s) {
    if (t > PAPER.covered) return t > PAPER.pen && t < PAPER.hand ? 'You, for instance.' : '';
    if (name === 'arch') return `${introduce(NESSA)}, does the sum.`;
    if (name === 'town') return `So ${others === 1 ? 'does' : 'do'} ${count(others, 'neighbour')}.`;
    if (name === 'pram') return s > 0.7 ? 'The law was a complete success.' : '';
    return name === 'boat' ? 'The town needs a new magistrate.' : '';
  }
  function front() {
    const name = NAMES[shot], s = since();
    for (const what in ON) { const on = ON[what][0].includes(name) && s >= ON[what][1]; show(what, on); if (on) PAGES[what](name, s); }
    const text = caption(name, s), page = t > PAPER.covered; write('caption', text); show('caption', text !== '');
    style('caption', 'background', page ? 'none' : ''); style('caption', 'boxShadow', page ? 'none' : '');     // a slip of its own
    const paper = t >= PAPER.rise; show('paper', paper); show('skip', !paper); show('pen', page); show('blot', t > PAPER.pen);
    if (paper) hand();
  }
  /** Blank paper, one large pen, and then both go to where the player will write. */
  function hand() {
    const w = innerWidth, h = innerHeight, f = calm ? 0 : ramp(PAPER.hand, PAPER.end), fall = line01(PAPER.covered, PAPER.pen) ** 2,
      later = t - PAPER.pen;
    if (!covered) style('paper', 'transform', `translateY(${((1 - ramp(PAPER.rise, PAPER.covered)) * 104).toFixed(2)}%)`);
    if (f > 0 && box) style('paper', 'clipPath', `inset(${[box.top, w - box.left - box.width, h - box.top - box.height, box.left]
      .map((v) => `${Math.max(0, v * f).toFixed(1)}px`).join(' ')})`);
    const x = box ? (box.left + 40 - w * 0.5) * f : 0, y = box ? (box.top + box.height * 0.5 - h * 0.62) * f : 0,
      seen = clamp((1 - f) * 10).toFixed(2);
    const wobble = calm || later < 0 ? 0 : Math.sin(later * 26) * 5 * Math.exp(-later * 7);
    move('pen', x, y - (1 - fall) * h * 1.1, 24 + wobble, 1 - f * 0.86);
    move('blot', x, y, 0, (1 - f) * (0.6 + 0.4 * line01(0, 0.17, later)));
    style('paper', 'opacity', seen); style('pen', 'opacity', seen);
  }

  // ---- every frame ----------------------------------------------------------------------------------------------------------
  function frame(dt) {
    if (over) return; dt = clamp(dt, 0, 0.1); t += dt * rate;
    if (!whole && rate === 1 && t > CUTS.queue - 0.05 && waited < PATIENCE && shot <= 0) { waited += dt; t = CUTS.queue - 0.05; }
    if (!covered) {
      if (push) { push = false; look(NAMES[shot], false); }                    // a move starts one frame after its cut, or there is no cut
      let i = STARTS.length - 1; while (STARTS[i] > t) i--; if (shot < 0 || i !== shot && t < PAPER.rise) begin(i);
      const name = NAMES[shot], night = SHOTS[name].night ? 1 : 0; if (name === 'arch' && !calm) stage.drag(-9 * dt, -3 * dt);
      light += clamp(night - light, -1.7 * dt, 1.7 * dt);                       // it never flashes: day and night take their time
      snap.night = light; snap.t += dt; snap.sets.n = 0;
      fill(dt, 'hold'); for (let who = 0; who < PEOPLE; who++) if (away[who]) p.marks[who] = MARKS.HIDDEN;
      SCENES[name](); snap.chest = name === 'pram' ? facts.chest.end / facts.settings.chest : 1; stage.apply(snap);
    }
    front();
    if (!covered && t >= PAPER.covered) { covered = true; stage.setInset({}); onCover(); }
    if (!box && t >= PAPER.hand) {
      const r = sheet?.(); box = r && r.width > 40 && r.height > 40 ? r : { left: 0, top: 0, width: innerWidth, height: innerHeight }; }
    if (t >= PAPER.end) finish();
  }
  function finish() { if (over) return; if (!covered) { covered = true; stage.setInset({}); onCover(); } dispose(); onEnd(); }
  function dispose() { over = true; removeEventListener('keydown', key); layer.remove(); }
  /** On to the pen, in about a second. A second tap does not wait for it. */
  function skip() { if (over) return; if (t < PAPER.rise) { t = PAPER.rise; rate = 2; } else if (rate > 1) finish(); else rate = 2; }
  function key(e) { if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab' || e.key === 'Shift') return; e.preventDefault(); skip(); }
  layer.addEventListener('click', skip); addEventListener('keydown', key);
  return { frame, skip, dispose, snapshot: snap, get t() { return t; }, get covered() { return covered; }, get over() { return over; },
    get shot() { return NAMES[shot]; } };
}
/** Who must be carved before the first frame: whoever stands near the lens. For createStage({ first }). */
export const firstOf = (facts) => [MAGISTRATE, NESSA, ...[facts.queue.before, facts.queue.after].flatMap((q) => q.order.map((c) => c.who))];
/** The facts, from the file. Without them there is no film: if this fails, go straight to the pen. */
export async function loadFacts() {
  const r = await fetch(new URL('../data/prologue.json', import.meta.url)); if (!r.ok) throw new Error('no prologue'); return r.json();
}

// ---- printed things ---------------------------------------------------------------------------------------------------------
// Cut in ink on paper like the pictures of ui/cards.js, but larger, with gold as a second colour. Constants only: nothing a player wrote.
const INK = '#2b1c15', W = '#f8efd8', G = '#d9a23a';
const ROUND = 'stroke-linecap="round" stroke-linejoin="round"', round = (x, y, r, w, f = W) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${INK}" stroke-width="${w}"/>`;
const ink = (d, w = 2.4, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${ROUND}/>`;
const cut = (d, f = INK, w = 0) => `<path d="${d}" fill="${f}"${w ? ` stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"` : ''}/>`;
const place = (x, y, k, body, more = '') => `<g transform="translate(${x} ${y}) scale(${k})" ${more}>${body}</g>`;
const svg = (box, body, more = '') => `<svg viewBox="${box}" ${more} aria-hidden="true">${body}</svg>`;
/** A rat, 160 by 100, looking right. */
const RAT = ink('M46 78C20 88 2 74 9 56s14-22 3-34', 5)
  + cut('M40 80C30 46 58 26 90 30c13 2 21 6 27 11 0-13 15-17 19-7 2 6-1 11-5 13l23 16c5 4 3 10-3 11l-24 6c-6 2-12 2-20 2z')
  + ink('M62 82l-5 9h13M110 82l-3 9h13', 4) + `<circle cx="136" cy="57" r="3.4" fill="${W}"/><circle cx="126" cy="38" r="5" fill="${W}"/>`
  + ink('M50 72c0-18 10-30 26-34M62 75c0-14 8-24 21-28M74 77c1-11 7-18 17-21M87 78c1-8 5-13 13-15M99 79c1-5 4-8 9-9', 2.2, W)
  + ink('M150 70l12-5M151 73l13 1M149 76l11 6', 1.6);
const COIN = round(0, 0, 24, 3.4, G) + `<circle r="17.5" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="2 3"/>`
  + cut('M-11 8l-3-17 8 7 6-11 6 11 8-7-3 17z') + ink('M-14-17c5-4 11-6 17-5', 2.4, W);
/** The old magistrate, 100 by 118. The wig is what everybody knows him by. */
const JUDGE = cut('M16 118c0-20 12-28 34-28s34 8 34 28z')
  + cut('M50 3C27 3 15 18 14 38 4 43 3 54 9 61 2 68 3 80 11 85c-5 9 1 20 13 20 8 0 12-5 12-12h28c0 7 4 12 '
    + '12 12 12 0 18-11 13-20 8-5 9-17 2-24 6-7 5-18-5-23C85 18 73 3 50 3z', W, 3)
  + cut('M31 40c0-13 8-18 19-18s19 5 19 18v18c0 14-9 23-19 23s-19-9-19-23z', '#efc9a4', 2.4)
  + ink('M50 4v17M42 6c-7 4-11 10-12 18M58 6c7 4 11 10 12 18M33 11c-7 6-10 14-11 23M67 11c7 6 10 14 11 23', 1.7)
  + ink('M11 60c5-6 15-5 16 1s-9 7-9 1M89 60c-5-6-15-5-16 1s9 7 9 1M12 83c5-6 15-5 16 1s-9 7-9 1M88 83c-5-6-15-5-16 1s9 7 9 1'
    + 'M16 40c4-4 11-3 11 2s-7 5-7 1M84 40c-4-4-11-3-11 2s7 5 7 1', 2)
  + ink('M35 41l11 4M65 41l-11 4', 3.4) + `<circle cx="42" cy="49" r="2.4" fill="${INK}"/><circle cx="58" cy="49" r="2.4" fill="${INK}"/>`
  + ink('M50 47c-4 6-6 10-2 13 2 1 4 0 5-1', 2.4) + ink('M42 71c5-5 11-5 16 0', 2.8) + cut('M41 88h18l5 24H36z', W, 2.4)
  + ink('M46 91l-3 19M50 91v19M54 91l3 19', 1.5);
const ARROW = cut('M0-6h34v-13l24 19-24 19V6H0z', '#9c2a1d');
const NAIL = `<circle r="7.5" fill="#6d6257" stroke="${INK}" stroke-width="2.4"/>` + ink('M-3-3l4-1', 2.2, W);
const heap = (list) => list.map(([x, y]) =>
  `<ellipse cx="${x}" cy="${y}" rx="19" ry="8" fill="${G}" stroke="${INK}" stroke-width="2.6"/>`).join('');
const NOTICE = svg('0 0 300 380', `<path d="M4 7l292-4 1 370-290 5z" fill="${W}"/>` + ink('M14 16h272v348H14z', 4)
  + ink('M21 23h258v334H21z', 1.4)
  + place(94, 30, 1.12, JUDGE) + ink('M36 104h42M222 104h42M36 110h42M222 110h42', 2) + place(26, 176, 0.92, RAT)
  + place(168, 226, 0.6, ARROW)
  + place(228, 212, 0.86, COIN) + place(252, 240, 0.86, COIN)
  + `<g class="words" text-anchor="middle"><text data-as="law" x="150" y="308" textLength="232" lengthAdjust="spacingAndGlyphs"></text>`
  + `<text data-as="law2" x="150" y="342" class="low"></text></g>`
  + [[22, 22], [278, 20], [150, 15]].map(([x, y], i) => place(x, y, 1, NAIL, `data-as="nail${i}"`)).join(''), 'data-as="notice"');
const CLOUD = cut('M34 100C12 100 4 82 14 68 2 52 14 32 34 34 40 12 66 6 82 18c14-14 40-14 50 2 20-10 44 0 46 18 '
  + '22 0 32 22 20 38 10 16-2 34-22 32-12 14-34 14-44 4-14 12-40 10-48-4-16 8-40 6-50-8z', W, 3.4);
const TAIL = round(196, 128, 9, 3) + round(212, 146, 5.5, 2.6);
/** One rat, two coins: the law, as people think of it. */
const BOUNTY = place(28, 36, 0.5, RAT) + place(114, 64, 0.42, ARROW) + place(152, 56, 0.56, COIN) + place(168, 72, 0.56, COIN);
const HEART = cut('M0 9C-14-1-9-12-3-9-1-8 0-6 0-5 0-6 1-8 3-9 9-12 14-1 0 9z', '#9c2a1d');
const THOUGHT = svg('0 -2 226 158', CLOUD
  + `<g data-as="one">${BOUNTY}</g><g data-as="many">${place(36, 17, 0.32, RAT)}${place(102, 30, 0.85, HEART)}`
  + `<g transform="translate(168 17) scale(-.32 .32)">${RAT}</g>`
  + [[20, 60], [46, 60], [72, 60], [33, 80], [59, 80]].map(([x, y]) => place(x, y, 0.22, RAT)).join('') + place(108, 82, 0.4, ARROW)
  + place(136, 52, 0.6, heap([[22, 78], [58, 78], [40, 68], [22, 68], [58, 66], [40, 56], [24, 54], [50, 46]]))
  + `</g><g data-as="tail">${TAIL}</g>`, 'data-as="thought"');
// tipped to the left about its lower left corner. The lid hangs open
const CHEST = svg('0 0 220 190', cut('M22 74C10 40 14 14 30 2l168 0c12 14 16 38 4 72z', '#7d5230', 4)
  + ink('M34 10c-9 18-8 40 0 60M58 6c-8 20-8 44 0 66M164 6c8 20 8 44 0 66M190 10c8 18 7 40-2 60', 2.4)
  + cut('M12 76c8-14 188-14 198 0v22H12z', '#160d09', 4) + ink('M24 88c10-7 26-9 44-10', 2, '#5a4030')
  + cut('M10 94h202l-9 90H19z', '#a56b3c', 4) + ink('M15 122h192M18 152h186', 2)
  + cut('M36 94h20l3 90H42zM166 94h20l-6 90h-17z', '#4d453c', 2.6) + cut('M94 90h34v34H94z', G, 3)
  + cut('M111 98a6 6 0 0 1 3 11l2 10h-10l2-10a6 6 0 0 1 3-11z'), 'data-as="chest"');
const PEN = svg('0 0 130 560', cut('M66 470C20 400 2 270 22 140 32 70 60 20 104 2c18 60 26 170 8 270-12 70-28 140-40 200z', W, 4)
  + cut('M104 2c18 60 26 170 8 270-12 70-28 140-40 200C70 330 76 130 104 2z', '#9db7c4', 0) + ink('M104 2C76 130 66 330 64 500', 5)
  + ink('M30 170l46 28M24 220l46 28M24 270l44 28M28 320l40 26M36 370l32 22M46 416l22 16M116 120l-32 34M120 180l-40 36M116 240l-42 36'
    + 'M108 296l-36 32M98 352l-28 26', 1.8)
  + cut('M56 470h18l3 34-10 54h-4l-10-54z', G, 3.4) + ink('M65 512v40', 2.4)
  + `<circle cx="65" cy="510" r="3.4" fill="${INK}"/>`, 'data-as="pen"');
const BLOT = svg('-60 -40 120 80', cut('M-30 4C-46-4-34-20-18-14-14-32 10-30 12-16 30-26 46-8 34 2 50 12 34 28 20 18 12 34'
  + '-10 32-12 18-26 28-42 16-30 4zM44-20a5 5 0 1 0 1 0zM-48 18a4 4 0 1 0 1 0z'), 'data-as="blot"');
const ART = `<div class="post">${NOTICE}</div>${THOUGHT}<div data-as="ideas">`
  + Array.from({ length: IDEAS }, (_, i) => svg('0 -2 226 158', CLOUD + TAIL + BOUNTY, `class="idea" data-as="idea${i}"`)).join('')
  + `</div><div data-as="tally" class="tally"><span data-as="ratside">${svg('0 0 170 100', RAT)}<b data-as="rats"></b></span>`
  + `<span data-as="coinside">${svg('-28 -28 56 56', COIN)}<b data-as="coins"></b></span></div>`
  + `<div class="till">${CHEST}${svg('-28 -28 56 56', COIN, 'data-as="coin"')}</div><div data-as="paper"></div>${BLOT}${PEN}`
  + '<p data-as="caption" role="status"></p><button type="button" data-as="skip">Skip the film</button>';
const CSS = `#film{position:fixed;inset:0;z-index:30;overflow:hidden;cursor:pointer;touch-action:manipulation;user-select:none;
-webkit-user-select:none;color:${INK};-webkit-tap-highlight-color:#0000}
#film>[data-as],#film .post>*,#film .till>*{visibility:hidden}#film svg{display:block;overflow:visible}
#film .post{position:absolute;right:max(26px,5vw);top:50%;height:min(84dvh,64vw);aspect-ratio:300/380;transform:translateY(-50%)}
#film .post svg{width:100%;height:100%;filter:drop-shadow(0 2px 2px #0006) drop-shadow(0 18px 26px #0007);transform-origin:50% 4%}
#film text{font:400 30px "Holtwood One SC",Rockwell,Georgia,serif;fill:#9c2a1d}
#film text.low{font:italic 700 30px "Old Standard TT",Georgia,serif;fill:${INK}}
#film [data-as=thought]{position:absolute;width:min(46dvh,62vw);transform-origin:86% 104%;filter:drop-shadow(0 6px 10px #0006)}
#film .idea{position:absolute;left:0;top:0;width:min(15dvh,24vw);margin:max(-11dvh,-17vw) 0 0 max(-13dvh,-20vw);transform-origin:86% 104%}
#film .tally{position:absolute;left:max(20px,3vw);top:max(18px,3dvh);display:flex;gap:1.4rem;align-items:center;
padding:.5rem 1.2rem .4rem .9rem;background:${W};box-shadow:0 2px 3px #0005,0 12px 24px #0005;transform:rotate(-.5deg)}
#film .tally span{display:flex;align-items:center;gap:.5rem}#film .tally [data-as=ratside]{display:flex}
#film .tally svg{height:min(7.4dvh,58px)}
#film .tally b{font:400 min(5.4dvh,42px)/1 "Holtwood One SC",Rockwell,Georgia,serif;font-variant-numeric:tabular-nums;min-width:2.4em}
#film .till{position:absolute;right:5vw;bottom:max(13dvh,88px);width:min(27dvh,40vw)}#film .till>*{filter:drop-shadow(0 8px 10px #0007)}
#film [data-as=chest]{width:100%;transform-origin:8% 97%}#film [data-as=coin]{position:absolute;width:24%;left:-34%;bottom:0}
#film [data-as=paper]{position:absolute;inset:0;
background:repeating-linear-gradient(90deg,#0000 0 21px,#8a6a3a0f 21px 22px),radial-gradient(130% 80% at 22% 0,#fffaf0 0,#f5ead0 46%,
#e4d3ab 100%);box-shadow:0 -10px 30px #0008}
#film [data-as=pen]{position:absolute;height:88dvh;left:50%;bottom:38dvh;margin-left:-10.2dvh;transform-origin:50% 100%;
filter:drop-shadow(-14px 10px 8px #0004)}
#film [data-as=blot]{position:absolute;width:min(20dvh,30vw);left:50%;top:62dvh;margin:max(-6.7dvh,-10vw) 0 0 max(-10dvh,-15vw)}
#film p{position:absolute;left:50%;bottom:max(4dvh,22px);transform:translateX(-50%) rotate(.3deg);margin:0;width:max-content;max-width:88vw;
box-sizing:border-box;
padding:.28em .8em .34em;background:${W};box-shadow:0 2px 3px #0005,0 12px 24px #0005;text-align:center;text-wrap:balance;
font:italic 400 clamp(21px,3.4dvh,34px)/1.2 "Old Standard TT",Georgia,serif}
#film button{position:absolute;right:max(14px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));min-width:72px;
min-height:48px;padding:.1em .9em .16em;border:0;background:${W};color:${INK};cursor:pointer;transform:rotate(.5deg);
box-shadow:0 2px 3px #0005,0 10px 20px #0005;font:italic 400 clamp(20px,2.6dvh,24px)/1 "Old Standard TT",Georgia,serif;
text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}
#film button:focus-visible{outline:3px solid #17646a;outline-offset:3px}
@media (max-aspect-ratio:9/10){#film .post{right:50%;top:auto;bottom:9dvh;height:min(50dvh,104vw);transform:translateX(50%)}
#film .till{right:5vw;bottom:max(16.5dvh,128px);width:min(19dvh,44vw)}
#film .tally{top:72px;gap:.9rem;padding:.4rem .9rem .3rem .7rem}#film .tally svg{height:38px}#film .tally b{font-size:27px;
min-width:2.3em}}`;
