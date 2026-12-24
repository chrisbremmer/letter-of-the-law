// Who stands where for the camera. The one a shot is about steps out to a place that can be seen; whoever stands in the line of sight
// makes room; and the camera's own two shots (`act` and `hero` in stage/eye.js) are aimed so that nothing hides a face.
// Called by director.js, after staging and gags have put everybody where the record has them. Nobody goes further than four steps,
// everybody walks, and everybody goes back: it moves people about on their own street, it never says they were somewhere else.
import * as routes from './routes.js';
import { MARKS } from './snapshot.js';
import { SITES } from '../data/sites.js';
import { ROSTER } from '../data/roster.js';
import { ground } from '../stage/layout.js';
import { EYE, FREE } from '../stage/eye.js';
import { PROPS } from '../stage/props.js';
import { POSES } from '../stage/people.js';
import { GAG_IDS } from './gags.js';
import { choose, climbOver } from './sight.js';

const { HIDDEN } = MARKS, SIT = Object.keys(POSES).indexOf('sit'), REACH = 4, TOWER = GAG_IDS.indexOf('barrows'), PUSHED = ['barrow', 'pram'].map((n) => PROPS.indexOf(n));
// how far each shot stands off, best first
const FAR = { act: [10.5, 8.5, 12.5], hero: [6.5, 7] };
// places that have been chosen by eye: by site, where to stand, and from where it looks best. The arch: beside the way the animals take
const CHOSEN = { 39: { x: 16.9, z: -1, az: -0.48, el: 0.1, far: [8.5, 9.5, 7.5], room: 1.15, beside: 0.6 } };
const LENS = { act: 30, hero: 28 };
// how large a head is on a card, as a share of the picture's height: the lens is chosen for it, or children would be specks
const HEAD = 0.185, lens = (name, d, k) => (name === 'hero' ? 360 / Math.PI * Math.atan(0.55 * k / (2 * HEAD * d)) : LENS.act);
// from how high the eyes can still be seen under each hat (stage/people.js), with a little to spare for a nod
const BRIM = { cap: 0.2, sou: 0.22, straw: 0.36, tricorne: 0.36 }, brimOf = (who) => BRIM[ROSTER[who]?.look?.hat] ?? 0.55;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** The set pieces of a door stand beside it and along the wall: two posts, one on either hand. */
function wood(snapshot, out) {
  const { sets, people: p } = snapshot; let was = -1;
  for (let i = 0; i < sets.n; i++) {
    // a tower of cages on a barrow is taller than the one who pushes it, and goes where they go
    if (sets.gag[i] === TOWER) { const w = sets.b[i] % 256, y = ground(p.x[w], p.z[w]); if (!(p.marks[w] & HIDDEN)) out.push([
      p.x[w] + Math.sin(p.yaw[w]) * 0.85, p.z[w] + Math.cos(p.yaw[w]) * 0.85, 0.45, y, y + 2.2]); continue; }
    const d = SITES[sets.a[i]]?.door; if (!d || sets.a[i] === was) continue; was = sets.a[i];
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw), y = ground(d.x, d.z);
    for (const side of [-1.25, 1.25]) out.push([d.x + c * side + s * 0.1, d.z - s * side + c * 0.1, 0.6, y, y + 1.35]); }
  return out;
}
/** In the rain some open an umbrella, and an umbrella hides three people. */
const brolly = (snap, j) => snap.rain > 0.3 && ROSTER[j]?.look?.umb;
/** Can somebody walk there in a straight line? The first stride may lead over the doorstep. */
export function straight(x, z, X, Z) {
  const far = Math.hypot(X - x, Z - z); let out = false;
  for (let d = 0.2; d <= far + 0.01; d += 0.2) { const k = Math.min(1, d / far), ok = routes.walkable(x + (X - x) * k, z + (Z - z) * k);
    out ||= ok; if (!ok && (out || d > 1.3)) return false; }
  return out || far < 0.2;
}
/** The best place near x, z to be seen from in front, or null if where they are will do. posts: what stands about. */
export function mark(x, z, posts = [], people = null, who = -1) {
  for (const k in CHOSEN) { const c = CHOSEN[k], d = SITES[k].door; if (Math.hypot(d.x - x, d.z - z) < 2.2 && Math.abs(ground(c.x,
    c.z) - ground(x, z)) < 0.4 && straight(x, z, c.x, c.z)) return { x: c.x, z: c.z, far: Math.hypot(c.x - x, c.z - z) }; }
  const y = ground(x, z), rate = (X, Z, far) => {
    let c = far * 0.45; for (const [a, b, r] of posts) { const d = Math.hypot(a - X, b - Z) - r; if (d < 0.35) c += 3; }
    if (people) for (let j = 0; j < people.n; j++) if (j !== who && !(people.marks[j] & HIDDEN)) {
      const d = Math.abs(people.x[j] - X) + Math.abs(people.z[j] - Z); if (d < 0.75) c += 1.6; }
    return c; };
  let best = null, cost = Infinity;
  for (let i = -1; i < 144; i++) {
    const far = i < 0 ? 0 : 0.5 + 0.44 * Math.floor(i / 16), a = i * Math.PI / 8, X = x + Math.sin(a) * far, Z = z + Math.cos(a) * far;
    let c = rate(X, Z, far); if (c >= cost || far > REACH || Math.abs(ground(X, Z) - y) > 0.3) continue;
    if (i < 0 ? !routes.walkable(x, z) : !straight(x, z, X, Z)) continue;
    c += choose(X, Z, { quick: true, d: FAR.act[0] }).cost; if (c < cost) { cost = c; best = { x: X, z: Z, far }; } }
  return best && best.far > 0 ? best : null;
}

export function createLead({ phone = () => false } = {}) {
  // by person. x, z: how far they are from where staging has them, tx, tz: how far they should be; bx, bz: where that was worked out
  const aside = new Map(), posts = [], soft = [];
  let shot = '', about = -1, spot = null, solved = { x: NaN, z: NaN }, wait = 0, space = 0;
  const walk = (snap, crew, who, on, dt, pace, cut) => {
    const p = snap.people, a = aside.get(who), dx = a.tx - a.x, dz = a.tz - a.z, far = Math.hypot(dx, dz), step = cut ? far : Math.min(far,
      dt * pace),
      still = p.speed[who] < 0.2;
    if (far > 0.01) { a.x += dx / far * step; a.z += dz / far * step; }
    p.x[who] += a.x; p.z[who] += a.z; if (crew.led && who < crew.led.length) crew.led[who] = 1;
    if (still && far > 0.05 && !cut) { p.yaw[who] = Math.atan2(dx, dz); p.speed[who] = pace; } return far; };
  const entry = (who) => { let a = aside.get(who); if (!a) aside.set(who, a = { x: 0, z: 0, tx: 0, tz: 0, bx: NaN, bz: NaN, turn: 0,
    way: false, side: 0 });
    return a; };

  /**
   * The one a shot is about, or somebody who does the same (extra). Comes out of the door if indoors, and steps to where they can be seen.
   * site: the building the record has them in, or -1. held: a gag is moving them this very moment, so nobody else may.
   * Returns the place they are on their way to, or null.
   */
  function star(snap, crew, who, { on, site = -1, held = false, face = false, sweep = false, cut = false, extra = false }, dt) {
    const p = snap.people; let a = aside.get(who); if (!on && !a) return null; a ??= entry(who); a.way = false;
    if (p.marks[who] & HIDDEN) {
      const d = on && site >= 0 ? SITES[site].door : null; if (!d && !(Math.hypot(a.x, a.z) > 0.1)) { if (!on) aside.delete(who);
        return null; }
      p.x[who] = d ? d.x : a.bx; p.z[who] = d ? d.z : a.bz; p.yaw[who] = d ? d.yaw : 0; p.speed[who] = 0; p.marks[who] &= ~HIDDEN; }
    const goal = p.speed[who] >= 0.2 ? crew.at?.(who).goal : null, x = goal?.x ?? p.x[who], z = goal?.z ?? p.z[who];
    if (!on || held) a.tx = a.tz = 0;
    else if ((goal || p.speed[who] < 0.2) && !(Math.hypot(x - a.bx, z - a.bz) < 0.5)) {
      const m = mark(x, z, wood(snap, []), p, who); a.tx = m ? m.x - x : 0; a.tz = m ? m.z - z : 0; a.bx = x; a.bz = z; }
    const still = p.speed[who] < 0.2, far = walk(snap, crew, who, on, dt, sweep ? 8 : 1.9, cut);
    // for the card they turn round, three quarters to the audience: a face says more than the back of a hat
    const front = EYE[shot === 'hero' ? 'hero' : 'act'].az, to = on && !held && far <= 0.05 && (face || extra || Math.hypot(a.x,
      a.z) > 0.2) ? 1 : 0;
    a.turn += (to - a.turn) * (cut ? 1 : Math.min(1, dt * 4));
    if (a.turn > 0.02 && still && far <= 0.05) {
      // what is pushed stands in front of them: they turn far enough aside for it not to hide them
      const off = turnTo(front, p.yaw[who]), load = PUSHED.includes(p.prop[who]), most = load ? 1.25 : face ? 0.35 : 0.8,
        best = (Math.sign(off) || 1) * clamp(Math.abs(off), load ? 0.95 : 0, most);
      if (best !== off) p.yaw[who] = front + off + (best - off) * a.turn; }
    if (!on && far <= 0.01 && a.turn <= 0.02) aside.delete(who);
    return held ? { x: p.x[who], z: p.z[who] } : { x: x + a.tx, z: z + a.tz };
  }

  /**
   * Whoever stands idle between the lens and the subject goes a step to the side, and comes back afterwards.
   * Whoever walks by goes round the picture: along the same street, a little further over.
   */
  /** The nearest free ground outside the picture that j can walk straight to, or null. */
  function beside(p, j, e, wide, reach) {
    const sx = Math.sin(e.az), sz = Math.cos(e.az), x = p.x[j], z = p.z[j], y = ground(x, z),
      side = Math.sign((x - e.x) * sz - (z - e.z) * sx) || 1;
    let best = null, cost = Infinity;
    for (let r = 0.4; r < 3.3; r += 0.35) { if (r >= cost) break; for (let i = 0; i < 16; i++) {
      const X = x + Math.sin(i * Math.PI / 8) * r, Z = z + Math.cos(i * Math.PI / 8) * r, dx = X - e.x, dz = Z - e.z, t = dx * sx + dz * sz,
        off = dx * sz - dz * sx, c = r + (off * side < 0 ? 0.5 : 0);
      if (c >= cost || (t > -0.5 && t < reach && Math.abs(off) < wide + 0.1) || Math.hypot(dx, dz) < 0.7) continue;
      if (Math.abs(ground(X, Z) - y) > 0.4 || !straight(x, z, X, Z)) continue;
      let free = true; for (let q = 0; q < p.n && free; q++) if (q !== j && !(p.marks[q] & HIDDEN)) { const o = aside.get(q),
        k = o && (q < j || !o.way) ? 1 : 0; // moved already in this picture, or not yet
        if (Math.hypot(p.x[q] + (o ? o.tx - k * o.x : 0) - X, p.z[q] + (o ? o.tz - k * o.z : 0) - Z) < 0.5) free = false; }
      if (free) { cost = c; best = { x: X, z: Z }; } } }
    return best;
  }
  function room(snap, crew, e, wide0, skip, dt, sweep, cut) {
    const close = e === EYE.hero;
    const wide1 = Math.max(wide0, space), p = snap.people, sx = Math.sin(e.az), sz = Math.cos(e.az), cut0 = e.d * Math.cos(e.el);
    for (let j = 0; j < p.n; j++) {
      const a = aside.get(j); if (p.marks[j] & HIDDEN) { if (a?.way) aside.delete(j); continue; } if (skip.has(j) ||
        (a && !a.way && !close)) continue;
      const dx = p.x[j] - e.x, dz = p.z[j] - e.z, t = dx * sx + dz * sz, off = dx * sz - dz * sx,
        wide = wide1 + (brolly(snap, j) ? 0.5 : 0), idle = p.speed[j] < 0.2;
      if (!idle) { if (a && !a.way) continue; const near = t > -0.7 && t < cut0 && Math.abs(off) < wide + 0.1; if (!near && !a) continue;
        const b = a ?? entry(j);
        b.way = true; b.bx = b.bz = NaN; b.tx = b.tz = 0; if (!near) b.side = 0;
        else { b.side ||= Math.sign(off) || 1; for (const side of [b.side, -b.side]) { const go = side * (wide + 0.1) - off,
          X = p.x[j] + sz * go,
          Z = p.z[j] - sx * go; if (!routes.walkable(X, Z) || Math.abs(ground(X, Z) - ground(p.x[j], p.z[j])) > 0.4) continue;
          b.tx = X - p.x[j]; b.tz = Z - p.z[j]; b.side = side; break; } }
        if (walk(snap, crew, j, true, dt, sweep ? 6 : 2.6, cut) < 0.01 && !near) aside.delete(j); continue; }
      // in front of them, or in the very same place
      const inWay = (t > 0.35 && t < cut0 && Math.abs(off) < wide - t * 0.02) || (close && dx * dx + dz * dz < 0.36);
      // nobody is pulled off a stool; whoever sits before a face is left out of this one picture
      if (p.pose[j] === SIT) { if (close && inWay && Math.abs(off) < 0.5) p.marks[j] |= HIDDEN; continue; }
      // somebody else who did the same has been given a place already: another one, then
      if (a && !a.way) { if (close && inWay && !(Math.hypot(a.tx - a.x, a.tz - a.z) > 0.05)) { const q = beside(p, j, e, wide, cut0);
        if (q) { a.tx = a.x + q.x - p.x[j]; a.tz = a.z + q.z - p.z[j]; } } continue; }
      if (inWay && !(a && Math.hypot(p.x[j] - a.bx, p.z[j] - a.bz) < 0.4)) {
        const b = entry(j), q = beside(p, j, e, wide, cut0); b.way = true; b.bx = p.x[j]; b.bz = p.z[j]; b.stuck = !q;
        b.tx = q ? q.x - p.x[j] : 0; b.tz = q ? q.z - p.z[j] : 0; }
      if (inWay) { const b = aside.get(j);
        // wedged in a crowd, and between the lens and a face: left out of this one picture
        if (b.stuck && close && Math.abs(off) < 0.5) p.marks[j] |= HIDDEN;
        walk(snap, crew, j, true, dt, sweep ? 6 : 1.8, cut); }
      else if (a) { const near = Math.hypot(p.x[j] - a.bx, p.z[j] - a.bz) < 0.4; if (!near || !inWay) a.tx = a.tz = 0;
        if (walk(snap, crew, j, true, dt, sweep ? 6 : 1.8, cut) < 0.01 && !a.tx && !a.tz) aside.delete(j); } }
  }
  /** The front row is aimed at the fullest company on the square, wherever the record has people just now. */
  let looked = 0; function crowd(snap, dt) {
    looked -= dt; if (looked > 0) return; looked = 2; const p = snap.people, on = []; let best = 0, x = 0, z = 0;
    for (let j = 0; j < p.n; j++) if (!(p.marks[j] & HIDDEN) && p.x[j] > 9 && p.x[j] < 24.5 && p.z[j] > -1.5 && p.z[j] < 9.7) on.push(j);
    for (const i of on) { let n = 0, sx = 0, sz = 0; for (const j of on) { const d = Math.hypot(p.x[j] - p.x[i], p.z[j] - p.z[i]);
      if (d < 2.4) { n += 1 - d * 0.15; sx += p.x[j]; sz += p.z[j]; } }
      if (n > best) { best = n; const l = on.filter((j) => Math.hypot(p.x[j] - p.x[i], p.z[j] - p.z[i]) < 2.4); x = sx / l.length;
        z = sz / l.length; } }
    if (best < 2) return; const e = EYE.close, c = choose(x, z, { d: 11, from: { az: -0.17, el: 0.25 }, wide: phone() ? 0.24 : 0.62 });
    Object.assign(e, { x, z, y: ground(x, z) + 0.9, az: c.az, el: c.el, d: phone() ? 12.5 : 11, on: true }); }
  /** Everybody goes back to where they were. */
  function home(snap, crew, dt, sweep, cut, skip) {
    for (const [j, a] of aside) { if (!a.way || skip.has(j)) continue; if (snap.people.marks[j] & HIDDEN) { aside.delete(j); continue; }
      a.tx = a.tz = 0; if (walk(snap, crew, j, false, dt, sweep ? 6 : 1.4, cut) < 0.01) aside.delete(j); } }

  /** On a narrow screen the wide shot of a chosen place looks a little past the person, at what comes out of the door beside them. */
  function place(e, name, x, z) {
    const c = name === 'act' && phone() ? Object.values(CHOSEN).find((q) => Math.hypot(q.x - x, q.z - z) < 0.6) : null, by = c?.beside ?? 0;
    e.x = x + Math.cos(e.az) * by; e.z = z - Math.sin(e.az) * by; }
  /** Aims one of the two free shots at x, z. */
  function aim(name, x, z, snap, { who = -1, keep = false } = {}) {
    const e = EYE[name], k = who >= 0 ? ROSTER[who]?.look?.scale ?? 1 : 1, p = snap?.people,
      small = phone();
    posts.length = soft.length = 0; if (snap) wood(snap, posts);
    if (p) for (let j = 0; j < p.n; j++) if (j !== who && !(p.marks[j] & HIDDEN) && p.speed[j] < 0.2 && Math.hypot(p.x[j] - x,
      p.z[j] - z) < 9) {
      const y = ground(p.x[j], p.z[j]), wet = brolly(snap, j); soft.push([p.x[j], p.z[j], wet ? 0.75 : 0.3, y, y + (wet ? 2 : 1.4),
        name === 'hero' ? 1.5 : 0.6]); }
    const set = Object.values(CHOSEN).find((c) => Math.hypot(c.x - x, c.z - z) < 0.6), from = set ?? (keep ? { az: e.az,
      el: e.el } : name === 'hero' ? {
      az: EYE.act.az, el: Math.min(0.2, EYE.act.el) } : { az: -0.16, el: 0.24 });
    let best = null; for (const [i, d] of (set && name === 'act' ? set.far : FAR[name]).entries()) {
      const c = choose(x, z, { d, fov: lens(name, d, k), from, wide: small ? 0.24 : 0.62, posts, soft, scale: k, hold: keep && !set ? 6 : 1,
        brim: who >= 0 ? brimOf(who) : undefined, low: name === 'hero' ? 0.1 : undefined }); c.cost += i * 0.9;
        c.d = d;
      if (!best || c.cost < best.cost) best = c; }
    Object.assign(e, { x, z, y: ground(x, z) + (name === 'hero' ? 0.74 * k : 0.95), az: best.az, el: best.el, d: best.d,
      fov: lens(name, best.d, k), ap: name === 'hero' ? 0.3 : 0.2 });
    place(e, name, x, z); solved = { x, z }; shot = name; space = set?.room ?? 0; about = who; spot = best; wait = 0; return best;
  }
  /**
   * A street that has caught on: the camera goes along it from door to door, on a track. doors: { x, z, yaw }, one for each person, in
   * order.
   * along(k) puts it k doors down the street; between two of them it is on its way.
   */
  let track = []; function street(doors, snap) {
    let from = { az: -0.2, el: 0.26 }; posts.length = 0; if (snap) wood(snap, posts);
    track = doors.map((o) => { const m = mark(o.x, o.z, posts), x = m?.x ?? o.x, z = m?.z ?? o.z; let best = null;
      for (const [i, d] of [9.5, 8, 11.5].entries()) { const c = choose(x, z, { d, from, wide: phone() ? 0.24 : 0.62, posts });
        c.cost += i * 0.9; if (!best || c.cost < best.cost) best = { ...c, x, z, d, y: ground(x, z) + 0.95 }; }
      if (best.hidden) Object.assign(best, from); from = { az: (best.az - 0.2) / 2, el: (best.el + 0.26) / 2 }; return best; }); along(0); }
  function along(k) {
    if (!track.length) return; const i = Math.min(track.length - 1, Math.floor(k)), a = track[i], b = track[Math.min(track.length - 1,
      i + 1)],
      u = Math.min(1, k - i), e = u * u * (3 - 2 * u); for (const n of ['x', 'y', 'z', 'az', 'el',
        'd']) EYE.act[n] = a[n] + (b[n] - a[n]) * e;
    EYE.act.fov = LENS.act; EYE.act.ap = 0.2; solved = { x: EYE.act.x, z: EYE.act.z }; shot = 'act'; space = 0; }
  /** Before the camera leaves: how high it has to climb on the way. */
  function depart(name) {
    const n = EYE.now, e = EYE[name]; EYE.climb = n.at && FREE.has(name) ? climbOver({ x: n.tx, y: n.ty, z: n.tz, az: n.az, el: n.el,
      d: n.d }, e) : 0; }
  /** While the shot is on: keeps up with whoever it is about, and looks for another place if they end up elsewhere. */
  function follow(snap, name, x, z, dt, opt) {
    wait += dt; const e = EYE[name], far = Math.hypot(x - solved.x, z - solved.z);
    if (opt.cut || (far > 0.7 && wait > 2.4)) return aim(name, x, z, snap, { ...opt, keep: !opt.cut });
    place(e, name, x, z); return null; }
  return { star, room, home, crowd, aim, street, along, depart, follow, aside, wood: (snap) => wood(snap, []), get result() { return spot;
    }, get about() { return about; },
    forget() { aside.clear(); solved = { x: NaN, z: NaN }; shot = ''; } };
}
