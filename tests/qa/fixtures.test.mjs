// node tools/heavy.mjs node --test tests/qa/fixtures.test.mjs      The baked week keeps to CONTRACTS.md, and everything it prints is true of its own log.
// A failure here after a change in game/ means: bake again (tests/fixtures/make.mjs), and if it still fails, somebody broke the contract.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as fx from '../fixtures/week.mjs';
import { bookNow, monday, readings, tickets } from '../fixtures/readings.mjs';
import { snapshot } from '../fixtures/snapshot.mjs';
import { pack, unpack } from '../fixtures/pack.mjs';
import { createSnapshot } from '../../game/show/snapshot.js';
import { createLog } from '../../game/sim/records.js';
import { check } from '../../game/story/claims.js';
import { SIM_VERSION } from '../../game/sim/term.js';
import { ACTIONS, SPOTS } from '../../game/sim/data.js';

const week = fx.weekResult(), log = createLog([...fx.startOfTerm().prologue, week.log]), P = 263, SLOTS = 84;
/** Every Claim in a value, wherever it stands. */
const claims = (x, out = []) => { if (!x || typeof x !== 'object' || ArrayBuffer.isView(x)) return out;
  if (typeof x.text === 'string' && Array.isArray(x.refs) && x.fills) out.push(x); else for (const v of Object.values(x)) claims(v, out); return out; };

test('fresh or stale', (t) => { const v = fx.startOfTerm().simVersion; assert.match(v, /^[0-9a-f]{8}$/);
  if (v !== SIM_VERSION) t.diagnostic(`STALE: baked by simulation ${v}, and it is now ${SIM_VERSION}. Run tests/fixtures/make.mjs`); });
test('every printed claim is true of the log, and every ref opens', () => {
  const all = claims([week.stops, week.before, week.after]); assert.ok(all.length >= 20, `${all.length}`);
  for (const c of all) { assert.deepEqual(check(c, log), { ok: true, bad: [] }, c.text); for (const r of c.refs) assert.ok(log.get(r), `${r} in “${c.text}”`); }
});
test('WeekResult: the fields of section 9', () => {
  for (const k of ['week', 'days', 'hash', 'play', 'log', 'book', 'stops', 'before', 'after', 'daily', 'over', 'ms']) assert.ok(k in week, k);
  assert.equal(week.week, 1); assert.deepEqual(week.days, [21, 27]); assert.match(week.hash, /^[0-9a-f]{8}$/); assert.equal(week.over, null);
  for (const k of ['purse', 'bread', 'trust']) { assert.equal(week.daily[k].length, 7); assert.ok(Math.abs(week.daily[k][6] - week.after[k]) < 0.01, k); assert.equal(week.before[k], monday().counters[k]);
    assert.ok(week.before.causes[k].length && week.after.causes[k].length); }
});
test('PlayRecord: the lengths of section 10.1, and numbers that mean something', () => {
  const p = week.play, n = SLOTS * P; assert.deepEqual([p.P, p.slots, p.firstDay], [P, SLOTS, 21]);
  for (const k of ['act', 'spot', 'at', 'good', 'other', 'flags']) assert.equal(p[k].length, n, k); for (const k of ['open', 'site', 'sign', 'queue']) assert.equal(p.firms[k].length, SLOTS * 21, k);
  for (const k of ['folk', 'state', 'animals']) assert.equal(p.homes[k].length, 7 * 84, k); assert.deepEqual([p.money.length, p.ship.length, p.wilf.length, p.loose.length, p.town.length], [7 * P, SLOTS, SLOTS, SLOTS * 5, SLOTS * 4]);
  assert.ok(p.act.every((a) => a < ACTIONS.length) && p.spot.every((s) => s < SPOTS.length)); assert.ok(p.cues.length); for (const c of p.cues) assert.ok(log.get(c.ref), c.ref);
});
test('three stops, in order of time, each one happening on stage', () => {
  assert.equal(week.stops.length, 3); assert.equal(new Set(week.stops.map((s) => s.id)).size, 3); const at = (s) => (s.day - 21) * 12 + s.slot; assert.deepEqual(week.stops.map(at), week.stops.map(at).sort((a, b) => a - b));
  for (const s of week.stops) { assert.ok(week.book.some((l) => l.id === s.law)); assert.ok(s.card.who && s.card.did && s.card.words.text); assert.ok(week.play.cues.some((c) => (c.who === s.who || c.other === s.who) && c.slot === at(s)), `${s.id} has a cue`); }
});
test('a reading of each status; the wish and the refusal have offers instead of a sheet', () => {
  for (const [k, r] of Object.entries(readings())) { assert.equal(r.status, k); assert.equal(r.sheet === null, k === 'wish' || k === 'nothing'); assert.ok(r.sheet || r.offers.length);
    for (const f of ['typed', 'parts', 'figures', 'guesses', 'left', 'gap', 'absent', 'pictures', 'say', 'offers', 'did', 'same', 'source']) assert.ok(f in r, `${k}.${f}`); }
  assert.equal(tickets().length, 3); assert.deepEqual(bookNow().map((l) => [l.id, l.end]), [['L0', null]]); assert.equal(fx.lawRecord().end.day, 21);
});
test('the snapshot has the layout of show/snapshot.js, with rats in it', () => {
  const shape = (x) => (ArrayBuffer.isView(x) ? `${x.constructor.name} ${x.length}` : x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
  const s = snapshot(); assert.deepEqual(shape({ ...s, thread: null }), shape(createSnapshot())); assert.ok(s.beasts.n > 0); assert.ok([...s.people.x, ...s.people.z, ...s.beasts.x.subarray(0, s.beasts.n)].every(Number.isFinite)); assert.ok(s.notices.length);
});
test('nobody shares anything: a caller may change what it gets', () => {
  fx.weekResult().play.act.fill(9); fx.weekResult().stops.length = 0; assert.deepEqual(fx.weekResult(), week); assert.notEqual(fx.playRecord().act.buffer, fx.playRecord().act.buffer);
  const x = { a: Float32Array.of(1.5, -2), b: [1, null, 'x'], c: { d: new Uint16Array(3) } }; assert.deepEqual(unpack(JSON.stringify(pack(x))), x); assert.throws(() => pack({ a: NaN }));
});
