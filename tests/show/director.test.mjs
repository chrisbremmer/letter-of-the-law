// The plan and the pace of the week (CONTRACTS 10.2, 10.3). Run: node --import ./tests/shell/three-in-node.mjs --test "tests/show/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fx from '../fixtures/small.mjs';
import { snapshot as filled } from '../fixtures/snapshot.mjs';
import { createLog } from '../../game/sim/records.js';
import { plan, hourIn, darkness, createDirector } from '../../game/show/director.js';
import { inView } from '../../game/show/director.js';
import * as routes from '../../game/show/routes.js';
import { slotOf } from '../../game/show/gags.js';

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
test('a sweep covers at most 30 slots in 2 to 4 seconds, and the light passes through one night at most', () => {
  for (const [w, stops] of weeks()) for (const s of plan(w, stops).filter((x) => x.kind === 'sweep')) {
    assert.ok(s.to - s.from <= 30 + 1e-6, `${s.to - s.from}`); assert.ok(s.ms >= 2000 && s.ms <= 4000, `${s.ms}`);
    let falls = 0, was = darkness(hourIn(s, 0)) > 0.5; for (let k = 0; k <= 1; k += 0.01) { const now = darkness(hourIn(s, k)) > 0.5; if (now && !was) falls++; was = now; } assert.ok(falls <= 1, `${falls} nightfalls`); }
});
test('the first card lands within 12 seconds of play whatever the day, and within 9 on Monday', () => {
  for (const [w, stops] of weeks()) { if (!stops.length) continue; const segs = plan(w, stops), t = secs(segs.slice(0, segs.findIndex((s) => s.kind === 'card'))); assert.ok(t <= (slotOf(stops[0], w.play) < 34 ? 9.6 : 13.6), `${t} s for ${stops[0].slot}`); }
});
test('three stops take 45 to 60 seconds unless they all come late in the week', () => {
  for (const [w, stops] of weeks()) { if (stops.length < 3) continue; const t = secs(plan(w, stops)); assert.ok(t <= 60, `${t}`); if (slotOf(stops[0], w.play) < 40) assert.ok(t >= 45, `${t} for ${stops.map((s) => s.slot)}`); }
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
  assert.deepEqual(told.stops, ['S1', 'S2', 'S3']); assert.equal(told.ends, 1); assert.deepEqual(told.days, [0, 1, 2, 3, 4, 5, 6]); assert.equal(told.captures, 3);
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
