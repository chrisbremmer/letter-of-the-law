// node --test "tests/qa/*.test.mjs"      Do the gates notice what they are for? Every judge gets sound material once, and then a planted fault.
import test from 'node:test'; import assert from 'node:assert/strict';
import { clean, codesOf, EXIT, isStub, quantile, sorted, stubs } from '../gates/lib.mjs';
import { compare, hollow } from '../gates/runs.mjs';
import { judge, LIMITS, ruling } from '../gates/frames.mjs';
import { growth } from '../gates/weigh.mjs';
import { junk, markSheet, settle, sheetFaults } from '../gates/texts.mjs';
import { WRONG } from '../gates/journey.mjs';
import { validateChange, validateRule, needs } from '../../game/clerk/rules.js';
import { readings } from '../fixtures/readings.mjs';

const H = (...hashes) => ({ hashes });
test('determinism: alike, different, short, and hashes that prove nothing', () => {
  assert.equal(compare([H('a', 'b'), H('a', 'b')]), null); assert.match(compare([H('a', 'b', 'c'), H('a', 'b', 'c'), H('a', 'x', 'c')]), /run 3 .* week 2/);
  assert.match(compare([H('a', 'b'), H('a')]), /week 2/); assert.match(compare([H('a'), H('a', 'b')]), /week 2/); assert.equal(compare([H(), H()]), 'no weeks');
  assert.equal(hollow({ 1: H('a', 'b'), 2: H('c', 'd') }), null); assert.match(hollow({ 1: H('a', 'a'), 2: H('b', 'c') }), /different weeks/); assert.match(hollow({ 1: H('a', 'b'), 2: H('a', 'b') }), /share/);
});
const even = (ms, n = 600, at = '1 playing 4') => ({ gaps: Array(n).fill(ms), where: Array(n).fill(at) });
test('frames: a steady 60, a slow phone, one hitch, and too few frames', () => {
  assert.deepEqual(judge(even(16.7), LIMITS.desktop).over, []); assert.equal(judge(even(25), LIMITS.desktop).over.length, 2); assert.equal(judge(even(40), LIMITS.phone).over.length, 1); assert.deepEqual(judge(even(30), LIMITS.phone).over, []);
  const one = even(16.7); one.gaps[300] = 180; one.where[300] = '2 sealing '; const j = judge(one, LIMITS.hitch); assert.equal(j.over.length, 1); assert.deepEqual(j.worst[0], { ms: 180, at: '2 sealing ' }); assert.equal(j.parts.sealing.max, 180);
  assert.match(judge(even(16, 10), LIMITS.phone).over[0], /too few/); assert.equal(judge({ gaps: [], where: [] }, LIMITS.phone).over.length, 1);
  assert.equal(ruling([], true), 'pass'); assert.equal(ruling(['x'], true), 'PARTIAL'); assert.equal(ruling(['x'], false), 'FAIL');
});
const MB = 1048576, row = (term, page, more = {}) => ({ term, page: page * MB, worker: 20 * MB, dom: 900, textures: 30, buffers: 60, programs: 20, framebuffers: 8, vertexArrays: 40, ...more });
test('memory: level, growing, leaking on the card, and too small to matter', () => {
  assert.deepEqual(growth([row(1, 100), row(2, 104), row(3, 108)]).over, []); assert.match(growth([row(1, 100), row(2, 108), row(3, 130)]).over[0], /page in term 3.*30% more/); assert.match(growth([row(1, 100), row(2, 100, { textures: 60 })]).over[0], /textures/);
  assert.match(growth([row(1, 100), row(2, 100, { worker: 40 * MB })]).over[0], /worker/); assert.deepEqual(growth([row(1, 100), row(2, 100, { textures: 31 })]).over, []); assert.equal(growth([]).over.length, 1); assert.match(growth([row(1, 100, { worker: null }), row(2, 100, { worker: null })]).text, /could not weigh the worker/);
});
const tools = { validateRule, validateChange, runs: (r) => { const missing = needs(r); return { ok: !missing.length, missing }; } };
test('a reading: every fixture is sound or named, and planted faults are seen', () => {
  const r = structuredClone(readings().law); assert.deepEqual(sheetFaults(r, 'x', { ...tools, runs: () => ({ ok: true, missing: [] }) }), []);
  const broken = (fn) => { const c = structuredClone(r); fn(c); return sheetFaults(c, 'x', { ...tools, runs: () => ({ ok: true, missing: [] }) }).join(); };
  assert.match(broken((c) => { c.sheet = null; c.offers = []; }), /nothing to seal/); assert.match(broken((c) => { c.sheet.rules[0].do = 'abolish'; }), /not valid/); assert.match(broken((c) => { c.sheet.rules = []; c.sheet.changes = []; }), /empty sheet/);
  assert.match(broken((c) => { c.sheet.typed = ' '; }), /without words/); assert.match(broken((c) => { c.say = 'Paid to undefined.'; }), /broken words/); assert.match(sheetFaults(r, 'x', { ...tools, runs: () => ({ ok: false, missing: ['pen'] }) }).join(), /cannot run \(pen\)/); assert.match(sheetFaults(null, 'x', tools)[0], /no reading/);
});
test('strange texts: as many as asked, always the same, none too long', () => { const a = junk(400); assert.equal(a.length, 400); assert.deepEqual(a, junk(400)); assert.ok(new Set(a).size > 300); assert.ok(a.includes('')); assert.ok(a.some((t) => t.length === 400)); });
test('marks: agreement, dispute, a third voice, and gaps', () => {
  const m = (id, fair, enactable = true, refused = false) => ({ id, fair, enactable, refused });
  assert.deepEqual(settle(['a', 'b'], [[m('a', true), m('b', true)], [m('a', true), m('b', false)]]), { fair: 1, enactable: 1, refused: 0, disputed: 1, open: ['b'] });
  assert.deepEqual(settle(['a', 'b'], [[m('a', true), m('b', true)], [m('a', true), m('b', false)], [m('b', true)]]), { fair: 2, enactable: 2, refused: 0, disputed: 1, open: [] }); assert.deepEqual(settle(['a', 'z'], [[m('a', true)], [m('a', true)]]).open, ['z']);
  const s = markSheet({ id: 'i', text: 't', intent: 'w' }, readings().law); assert.ok(s.reading); assert.ok(!('sheet' in s));
});
test('small tools', () => {
  assert.deepEqual(codesOf('1234,2000-2002'), [1234, 2000, 2001, 2002]); assert.throws(() => codesOf('12')); assert.throws(() => codesOf('x')); assert.equal(quantile(sorted([3, 1, 2]), 0.5), 2); assert.equal(quantile(sorted([10, 9]), 1), 10); assert.equal(quantile([], 0.5), null);
  assert.ok(isStub('game/no/such.js')); assert.deepEqual(stubs(['no/such.js']), ['no/such.js']); assert.equal(EXIT.pass, 0); assert.ok(Object.entries(EXIT).every(([k, v]) => k === 'pass' || v > 0));
  assert.deepEqual(clean({ a: 'at /Users/somebody/x/y.js:3', b: 'http://127.0.0.1:5123/game/main.js' }), { a: 'at (local path)', b: 'game/main.js' });
  for (const t of ['Paid to undefined', 'NaN shillings', 'Please sign in', '[object Object]']) assert.ok(WRONG.test(t), t); for (const t of ['The law was signed in ink', 'Nobody sings', 'He logs wood', 'Rent is nullified']) assert.ok(!WRONG.test(t), t);
});
