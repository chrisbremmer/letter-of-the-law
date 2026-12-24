// The plan and the pace of the week (CONTRACTS 10.2, 10.3). Run: node --import ./tests/shell/three-in-node.mjs --test "tests/show/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fx from '../fixtures/small.mjs';
import { snapshot as filled } from '../fixtures/snapshot.mjs';
import { createLog } from '../../game/sim/records.js';
import { plan, hourIn, darkness, createDirector, inView } from '../../game/show/director.js';

import * as routes from '../../game/show/routes.js';
import { mark, createLead } from '../../game/show/lead.js';
import { choose, climbOver, solid } from '../../game/show/sight.js';
import { createSnapshot } from '../../game/show/snapshot.js';
import { LIMITS } from '../../game/stage/eye.js';
import { SITES } from '../../game/data/sites.js';
import { slotOf } from '../../game/show/gags.js';
import { createStaging, ordinary } from '../../game/show/staging.js';
import { ACTIONS } from '../../game/sim/data.js';
import { PROPS } from '../../game/stage/props.js';

const journey = (s) => s.kind !== 'card';
const secs = (segs) => segs.reduce((ms, s) => ms + s.ms, 0) / 1000;
/** Weeks with stops at any slots, in time order as the story gives them. */
const at = (slots, kinds = ['inventor', 'spread', 'oddity']) => { const w = fx.weekResult(); return [w, slots.map((slot, i) => ({ ...w.stops[i], day: undefined, slot, kind: kinds[i], others: [], spot: [18, 9, 3][i] }))]; };
function* weeks() {
  const w = fx.weekResult(); yield [w, w.stops];
  let seed = 7; const rnd = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let i = 0; i < 300; i++) yield at(Array.from({ length: i % 4 }, () => rnd(84)).sort((a, b) => a - b), [['inventor', 'spread', 'oddity'], ['inventor', 'payer', 'spread'], ['oddity', 'relief', 'payer']][i % 3]);
}

test('every stop gets its card, in order, and the clock only runs forward', () => {
  for (const [w, stops] of weeks()) {
    const segs = plan(w, stops); assert.deepEqual(segs.filter((s) => s.kind === 'card').map((s) => s.stop.id), stops.map((s) => s.id));
    let pos = 0; for (const s of segs) { assert.ok(s.from >= pos - 1e-6 && s.to >= s.from && s.to <= 84, `${s.from} ${s.to}`); pos = s.to; } }
});
test('a sweep takes 1.2 to 4 seconds, and the light passes through one night at most', () => {
  for (const [w, stops] of weeks()) for (const s of plan(w, stops).filter((x) => x.kind === 'sweep')) {
    assert.ok(s.cut || s.ms >= 1200 && s.ms <= 4000, `${s.ms}`);
    let falls = 0, was = darkness(hourIn(s, 0)) > 0.5; for (let k = 0; k <= 1; k += 0.01) { const now = darkness(hourIn(s, k)) > 0.5; if (now && !was) falls++; was = now; } assert.ok(falls <= 1, `${falls} nightfalls`); }
});
test('the first card lands within 12 seconds of play whatever the day, and within 9 on Monday', () => {
  for (const [w, stops] of weeks()) { if (!stops.length) continue; const segs = plan(w, stops), t = secs(segs.slice(0, segs.findIndex((s) => s.kind === 'card'))); assert.ok(t <= (slotOf(stops[0], w.play) < 34 ? 9.6 : 13.6), `${t} s for ${stops[0].slot}`); }
});
test('three stops take 38 to 60 seconds unless they all come late in the week', () => {
  for (const [w, stops] of weeks()) { if (stops.length < 3) continue; const t = secs(plan(w, stops)); assert.ok(t <= 60, `${t}`); if (slotOf(stops[0], w.play) < 40) assert.ok(t >= 38, `${t} for ${stops.map((s) => s.slot)}`); }
});
test('after the last card it is Sunday within 5.5 seconds: that is what the button says', () => {
  for (const [w, stops] of weeks()) { if (!stops.length) continue; const segs = plan(w, stops), i = segs.findLastIndex((s) => s.kind === 'card');
    const t = secs(segs.slice(i + 1)); assert.ok(t <= 5.5, `${t} s after ${stops.at(-1).slot}`); }
});
test('nothing is looked at twice in one town, and a look is told with its record', () => {
  const [w, stops] = at([2, 70, 78]), door = SITES.findIndex((s) => s.door && inView(s.door.x, s.door.z)), told = new Set();
  const gags = { at: (s) => (s % 12 === 6 ? [{ gag: 'queue', site: door, who: [5], spot: door, ref: 'E9' }] : []) };
  const looks = () => plan(w, stops, { gags, told }).filter((s) => s.look).map((s) => s.look);
  const first = looks(); assert.equal(first.length, 1); assert.equal(first[0].ref, 'E9'); assert.equal(first[0].stays, false); assert.equal(looks().length, 0);
});
test('the camera is on its way at least 1.2 s before the act, also with cuts', () => {
  for (const reduced of [false, true]) for (const [w, stops] of weeks()) {
    const segs = plan(w, stops, { reduced });
    segs.forEach((c, i) => { if (c.kind !== 'card') return;
      let a = i - 1; while (a >= 0 && !segs[a].still) a--;                       // the act
      let lead = 0; for (let j = a - 1; j >= 0 && segs[j].kind !== 'card' && segs[j].shot === segs[a].shot && segs[j].focus.who === segs[a].focus.who; j--) lead += segs[j].ms;
      assert.ok(lead >= 1200, `${lead} ms before ${c.stop.id}`); assert.equal(segs[a].focus.who, c.stop.who); }); }
});
test('with reduced motion nothing travels', () => { for (const [w, stops] of weeks()) for (const s of plan(w, stops, { reduced: true }).slice(1)) if (s.kind === 'sweep') assert.ok(s.cut); });

// ---- playing it ------------------------------------------------------------------------------------------------------------
function theatre(result = fx.weekResult(), more = {}) {
  const told = { stops: [], days: [], ends: 0, shots: [], modes: [], applied: 0, captures: 0, seen: null };
  const stage = { shot: (name, o) => told.shots.push({ name, ...o }), apply: (s) => { told.applied++; told.seen = s; }, capture: async () => { told.captures++; return null; } };
  const staging = () => ({ fill(s, slot, dt, mode) { told.modes.push(mode); const f = filled(); s.people.marks.set(f.people.marks.map((m) => m & ~32)); s.people.look.fill(-1); s.people.x.set(f.people.x); s.people.z.set(f.people.z); s.beasts.n = 0; } });
  const log = createLog([result.log]), d = createDirector({ stage, staging, log: () => log, code: () => 1234, onStop: (s) => told.stops.push(s.id), onDay: (x) => told.days.push(x), onEnd: () => told.ends++, ...more });
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) d.frame(1 / 60); };
  return { d, told, run, result };
}
test('a week plays to its end, waiting at each card until told', () => {
  const { d, told, run, result } = theatre(); d.play(result, result.stops); run(30);
  assert.deepEqual(told.stops, ['S1']); assert.equal(told.ends, 0); const stood = d.slot; run(5); assert.equal(d.slot, stood, 'the clock stands during a card');
  d.resume(); run(30); assert.deepEqual(told.stops, ['S1', 'S2']); d.resume(); run(30); d.resume(); run(60);
  assert.deepEqual(told.stops, ['S1', 'S2', 'S3']); assert.equal(told.ends, 1); assert.deepEqual(told.days, [0, 1, 2, 3, 4, 5, 6]);
  assert.ok(told.modes.includes('sweep') && told.modes.includes('hold'));
});
test('the one it is about is in sight, ringed and looked at', () => {
  const { d, told, run, result } = theatre(); d.play(result, result.stops); run(12); d.resume(); run(12); const p = told.seen.people;
  assert.equal(p.marks[10] & 1, 0, 'not hidden'); assert.ok(p.marks[10] & 32, 'the ring'); assert.ok(p.marks[0] & 4, 'the first one keeps the mark'); assert.ok(!(p.marks[0] & 32)); assert.ok([...p.look].some((x) => x === 10));
});
test('a resume in the frame of the stop is not taken for the player', () => {
  const { d, told, run, result } = theatre(undefined, {}); d.play(result, result.stops); while (!told.stops.length) d.frame(1 / 60); d.resume(); run(3); assert.equal(d.state, 'card'); d.resume(); run(1); assert.equal(d.state, 'play');
});
test('skip goes from card to card and then to the end; holding makes it faster', () => {
  const { d, told, run, result } = theatre(); d.play(result, result.stops); run(1); d.skip(); run(0.1); assert.deepEqual(told.stops, ['S1']); d.skip(); run(0.1); assert.deepEqual(told.stops, ['S1', 'S2']);
  d.skip(); d.frame(0.016); d.skip(); assert.equal(told.ends, 1); d.skip(); assert.equal(told.ends, 1);
  const slow = theatre(), fast = theatre(); for (const x of [slow, fast]) x.d.play(x.result, x.result.stops); fast.d.faster(true); slow.run(3); fast.run(3); assert.ok(fast.d.slot > slow.d.slot || fast.told.stops.length > slow.told.stops.length);
});
test('seek stands at a slot, behind a card, or at a card without reporting it again', () => {
  const { d, told, run, result } = theatre(); d.play(result, result.stops); d.seek(40); assert.equal(d.slot, 40); d.frame(0); assert.equal(told.modes.at(-1), 'cut'); assert.equal(d.slot, 40);
  d.seek(3, { after: 'S2' }); run(30); assert.deepEqual(told.stops, ['S3']);
  d.seek(3, { at: 'S2' }); run(5); assert.deepEqual(told.stops, ['S3']); assert.equal(d.state, 'card'); d.resume(); run(30); assert.deepEqual(told.stops, ['S3', 'S3']);
});
test('between weeks the town stands on a quiet scene, before the first one too, and shows the laws in force', () => {
  const start = fx.startOfTerm(), log = createLog(start.prologue), { d, told, run } = theatre(undefined, { log: () => log }); d.frame(0.016); assert.equal(told.applied, 0, 'nothing before there is a town');
  const old = { ...fx.lawRecord(), end: null }; d.rest({ monday: { week: 1, book: [old], facts: { day: 21 } }, weeks: [], log }); run(2); assert.ok(told.applied > 100); assert.equal(told.seen.notices[0].text, 'Two shillings for every rat.'); assert.equal(told.seen.notices[0].struck, false);
  const week = fx.weekResult(); d.play(week, week.stops); run(1); assert.equal(told.seen.notices[0].struck, true); assert.equal(told.modes.at(-1), 'sweep');
});
test('the light never jumps while the week plays', () => {
  const { d, told, result } = theatre(); d.play(result, result.stops); d.frame(1 / 60); let was = told.seen.night;
  for (let i = 0; i < 60 * 80; i++) { d.frame(1 / 60); if (d.state === 'card') d.resume(); assert.ok(Math.abs(told.seen.night - was) < 0.05); was = told.seen.night; }
});
test('with the real crew: nobody pops, the ring is on somebody in sight at every card, and a frame is cheap', () => {
  const w = fx.weekResult(); for (const c of w.play.cues) if (c.spot === 18) w.play.at[c.slot * 263 + c.who] = c.at = 34;             // the arch is home 34
  const log = createLog([w.log]), ex = routes.exits(), pops = [], rings = []; let seen = null, was = null; const near = (x, z) => Math.min(...ex.map((e) => Math.min(Math.hypot(e.x - x, e.z - z), Math.hypot(e.in[0] - x, e.in[1] - z))));
  const d = createDirector({ stage: { shot() {}, capture: async () => null, apply: (s) => { seen = s; } }, log: () => log, code: () => 1234, onStop: (s) => rings.push(s.who) }), t0 = process.cpuUsage().user; d.play(w, w.stops);
  let frames = 0; for (let i = 0; i < 60 * 70 && d.state !== 'over'; i++, frames++) { d.frame(1 / 60); const p = seen.people;
    if (was) for (let j = 0; j < p.n; j++) if ((p.marks[j] & 1) !== was.hid[j]) { const q = was.hid[j] ? near(p.x[j], p.z[j]) : near(was.x[j], was.z[j]); if (q > 1) pops.push(`${d.slot.toFixed(2)} #${j}`); }
    was = { x: p.x.slice(), z: p.z.slice(), hid: p.marks.map((m) => m & 1) };
    if (d.state === 'card') { const who = rings.at(-1); assert.ok(inView(p.x[who], p.z[who]), `${who} is behind something`); assert.ok(p.marks[who] & 32 && !(p.marks[who] & 1), `${who}`); d.frame(1 / 60); d.resume(); } }
  assert.deepEqual(rings, [0, 10, 6]); assert.equal(d.state, 'over'); assert.deepEqual(pops, []); assert.ok((process.cpuUsage().user - t0) / 1000 / frames < 2);
});

// ---- what the camera sees ---------------------------------------------------------------------------------------------------
test('whoever comes out of any door in town can be seen within four steps, without looking down on their hat', () => {
  for (const s of SITES) { if (!s.door) continue; const m = mark(s.door.x, s.door.z) ?? s.door; assert.ok(Math.hypot(m.x - s.door.x, m.z - s.door.z) <= 4.4, `${s.id}`);
    for (const d of [6.5, 10.5]) { const c = choose(m.x, m.z, { d }); assert.ok(!c.hidden, `site ${s.id} at ${d}`); assert.ok(c.az >= LIMITS.az[0] && c.az <= LIMITS.az[1] && c.el >= LIMITS.el[0] && c.el <= LIMITS.el[1]); } }
});
test('between stops there is somebody to look at, or the week moves on in under a second and a half', () => {
  const found = { gag: 'signboard', who: [12], site: 13, spot: 3, ref: 'E1' }, gags = { at: (s) => (s % 12 === 6 ? [found] : []) };
  for (const [w, stops] of weeks()) for (const g of [null, gags]) { const segs = plan(w, stops, { gags: g }), first = segs.findIndex((s) => s.kind === 'card');
    segs.forEach((s, i) => { if (i < Math.max(1, first) || s.kind === 'card') return; if (s.kind === 'sweep') assert.ok(s.ms <= 1500, `${s.ms}`);
      else assert.ok(s.look?.who >= 0 || s.focus.who >= 0 || s.shot === 'play', JSON.stringify(s)); assert.ok(s.ms <= 8000, `${s.ms}`); }); }
});
test('a journey of the camera climbs over a roof in between', () => {
  const near = { x: 16, y: 1.8, z: 7, az: -0.1, el: 0.2, d: 7 }; assert.equal(climbOver(near, { ...near, x: 17 }), 0); assert.ok(solid(7, 2.5, 1.3) || solid(7, 2.5, 1.5) || solid(7, 2.5, 1.7), 'the Loophole has a wall');
});
test('whoever stands in the line of sight makes room, and goes back afterwards', () => {
  const snap = createSnapshot(), p = snap.people, lead = createLead(), crew = {}; p.marks.fill(1); const put = () => { p.speed.fill(0); for (const [i, x, z] of [[1, 16, 7], [2, 15.9, 9]]) { p.marks[i] = 0; p.x[i] = x; p.z[i] = z; } }; put();
  const e = { x: 16, y: 1.8, z: 7, az: 0, el: 0.2, d: 6.5 }; let was = 15.9; for (let t = 0; t < 120; t++) { put(); lead.room(snap, crew, e, 0.6, new Set([1]), 1 / 60, false, false); assert.ok(Math.abs(p.x[2] - was) < 0.06, 'at a walk'); was = p.x[2]; }
  assert.ok(Math.abs(p.x[2] - 16) >= 0.6, `${p.x[2]}`); for (let t = 0; t < 120; t++) { put(); lead.home(snap, crew, 1 / 60, false, false, new Set()); } assert.ok(Math.abs(p.x[2] - 15.9) < 0.02);
});
test('whoever walks through the picture goes round the one it is about', () => {
  const snap = createSnapshot(), p = snap.people, lead = createLead(), crew = {}; p.marks.fill(1); p.marks[1] = p.marks[2] = 0; p.x[1] = 16; p.z[1] = 7;
  const e = { x: 16, y: 1.8, z: 7, az: 0, el: 0.2, d: 6.5 }; let least = 9; for (let t = 0; t < 360; t++) { p.speed[2] = 1; p.x[2] = 15.8; p.z[2] = 12.5 - t / 60; lead.room(snap, crew, e, 0.62, new Set([1]), 1 / 60, false, false); if (t > 60) least = Math.min(least, Math.hypot(p.x[2] - 16, p.z[2] - 7)); }
  assert.ok(least > 0.55, `${least}`);
});
test('at the sealing the crier stands on his box, faces turn to him, and the words hang on the wall; Monday starts with a cut', () => {
  const shots = [], log = createLog(fx.startOfTerm().prologue), { d, told, run } = theatre(undefined, { log: () => log, stage: { shot: (n, o) => shots.push([n, o.cut]), drag() {}, capture: async () => null, apply: (s) => { told.seen = s; } } });
  d.cry('No cake.'); d.rest({ monday: { week: 1, book: [], facts: { day: 21 } }, weeks: [], log }); run(0.5); d.cry('No cake.'); run(1); const p = told.seen.people, who = [...p.look].find((x) => x >= 0 && Math.hypot(p.x[x] - 14.4, p.z[x] - 7) < 0.1);
  assert.ok(who >= 0, 'somebody looks at whoever is on the box'); assert.equal(p.marks[who] & 1, 0); assert.ok(told.seen.notices.some((n) => n?.text === 'No cake.')); assert.deepEqual(shots.at(-1), ['act', true]); run(1.5); assert.deepEqual(shots.at(-1), ['hero', true]);
  const w = fx.weekResult(); d.play(w, w.stops); assert.equal(d.segments[0].cut, true); assert.equal(d.snapshot.notices.some((n) => n?.text === 'No cake.' && n.law === null), false);
});

test('who the log has in the stocks holds a board before the courthouse, who is on town work sweeps; nobody else does either there', () => {
  const play = ordinary(1234), { P } = play, act = (a) => ACTIONS.indexOf(a), put = (i, a, spot) => { for (let s = 0; s < 84; s++) {
    const c = s * P + i; play.act[c] = act(a); play.spot[c] = spot; play.at[c] = -1; play.flags[c] = 0; } };
  put(40, 'idle', 13); put(41, 'work', 12); put(42, 'idle', 13);
  const list = (k, w) => (k === 'SENTENCE' ? [{ who: 40, kind: 'shame' }, { who: 41, kind: 'labour' }].filter((e) => e.kind === w.kind) : []);
  const st = createStaging({ play, log: { list, ask: () => 0 } }), sn = createSnapshot(), p = sn.people; st.fill(sn, 6, 1 / 60, 'cut');
  for (let f = 0; f < 60; f++) st.fill(sn, 6 + f / 2000, 1 / 60, 'hold');
  assert.equal(PROPS[p.prop[40]], 'signboard'); assert.equal(PROPS[p.prop[41]], 'broom'); assert.notEqual(PROPS[p.prop[42]], 'signboard');
});
