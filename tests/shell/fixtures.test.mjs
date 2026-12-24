// node --test "tests/shell/*.test.mjs"   The hand-made fixtures keep to the contract, and the stubs pass them through the worker's messages.
import { createLog } from '../../game/sim/records.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { validateChange, validateRule } from '../../game/clerk/rules.js';
import { logSlice, playRecord, weekResult } from '../fixtures/week.mjs';
import { monday, readings } from '../fixtures/readings.mjs';
import { snapshot } from '../fixtures/snapshot.mjs';

const sheetOk = (s) => { for (const r of s.rules) assert.deepEqual(validateRule(r), [], JSON.stringify(r)); for (const c of s.changes) assert.deepEqual(validateChange(c), []); assert.ok(s.rules.length + s.changes.length); };
test('one reading of each status, all of them sealable', () => {
  const all = readings(); assert.deepEqual(Object.keys(all), ['law', 'most', 'wish', 'change', 'nothing']);
  for (const [status, r] of Object.entries(all)) {
    assert.equal(r.status, status); assert.equal(r.sheet === null, status === 'wish' || status === 'nothing'); assert.ok(r.sheet || r.offers.length);
    if (r.sheet) { sheetOk(r.sheet); assert.ok(r.parts[0].law); } for (const o of [...r.offers, ...r.did]) { sheetOk(o.sheet); assert.ok(o.text); }
  }
  assert.equal(monday().problem.tickets.length, 3); monday().problem.tickets.forEach((o) => sheetOk(o.sheet));
});
test('the week agrees with its own log', () => {
  const w = weekResult(), ev = logSlice().events, freed = ev.filter((e) => e.k === 'RELEASE'), ids = new Set(ev.map((e) => e.id)), log = createLog([w.log]);
  assert.equal(ids.size, ev.length); assert.equal(freed[0].who, 0);
  // the numbers that the second card prints, counted again in the log
  const said = w.stops.find((x) => x.kind === 'spread').card.did.fills, first = freed.filter((e) => e.d === w.stops[0].day);
  assert.equal(new Set(first.map((e) => e.who)).size, said.who.value); assert.equal(first.reduce((n, e) => n + e.n, 0), said.n.value);
  assert.equal(w.stops.length, 3);
  for (const ref of [...w.stops.flatMap((s) => Object.values(s.card).flatMap((c) => c?.refs ?? [])), ...w.play.cues.map((c) => c.ref)]) assert.ok(/^E\d+$/.test(ref) ? ids.has(Number(ref.slice(1))) : log.get(ref), ref);   // else SALE:week:row
  assert.equal(w.play.act.length, 84 * 263); assert.equal(w.play.flags[3 * 263] & 512, 512);
  assert.notEqual(playRecord().act.buffer, playRecord().act.buffer);
});
test('the snapshot has the lengths of section 10.4', () => {
  const s = snapshot(); assert.equal(s.people.x.length, 227); assert.equal(s.beasts.x.length, 220); assert.equal(s.sites.windows.length, 64); assert.equal(s.sets.k.length, 24);
  assert.ok([...s.people.x, ...s.people.z].every(Number.isFinite));
});
test('everything survives being posted from a worker', () => { structuredClone([weekResult(), monday(), readings(), snapshot()]); });
