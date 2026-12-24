// A copy of the town has the same future and shares nothing with the original. Every field must be copied on purpose: the first test
// fails when somebody adds one to Town, a resident, a firm or a home and forgets forkTown().
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTown, forkTown } from '../../game/sim/engine.js';

const LAWS = [{ id: 'L0', statute: 'L0', effect: 'subsidy', on: { verb: ['surrender'], good: ['rat'] }, amount: 4 }, { id: 'L1', statute: 'L1', effect: 'require', on: { verb: ['hold'], good: ['bucket'] }, limit: 1, fine: 40, when: { from: 20, to: 24 } },
  { id: 'L2', statute: 'L2', effect: 'license', on: { verb: ['sell'], good: ['ale'] }, amount: 20, fine: 30 }], RATS = { id: 'rats', weeks: 9, loose: { rat: 200 }, dials: { room: { rat: 2 } } };
/** A busy town: laws in force and just ended, a problem running, and, on some mornings, things out on loan. */
function busy(seed) { const t = makeTown({ seed }); t.run(1); t.startCrisis(RATS); t.enact(LAWS); t.run(1); t.enact(LAWS.slice(1), [{ law: 'L0', change: 'repeal', laws: LAWS }]); t.run(2 / 7); return t; }
const towns = [1, 2, 3, 4].map(busy);
/** Everything reachable, by path. Shared tables that never change are left out by name. */
const FIXED = new Set(['D', 'G', 'recipes', 'standing', 'player', 'anyone', 'kin', 'names', 'trades', 'kind', 'mine', 'makes', 'rec',
  'no', 'larders', 'isLarder', 'wilds', 'lives', 'treats', 'goods', 'everything', 'counter', 'grounds', 'skip', 'announced']);
function shared(a, b, path, out, seen = new Set()) {
  if (a === null || typeof a !== 'object' || seen.has(a) || Object.isFrozen(a)) return; seen.add(a); if (a === b) { out.push(path); return; } if (b === null || typeof b !== 'object') return;
  if (a instanceof Map) { for (const [k, v] of a) shared(v, b.get(k), `${path}<${typeof k === 'object' ? '?' : k}>`, out, seen); return; } if (ArrayBuffer.isView(a) || a instanceof Set) return;
  for (const k of Object.keys(a)) if (!FIXED.has(k)) shared(a[k], b[k], Array.isArray(a) ? `${path}[]` : `${path}.${k}`, out, seen);
}

test('a copy has every field', () => {
  for (const t of towns) { const c = forkTown(t), missing = (x, y, what) => assert.deepEqual(Object.keys(x).filter((k) => !(k in y)), [], what);
    missing(t, c, 'the town'); t.R.forEach((r, i) => missing(r, c.R[i], r.name)); t.F.forEach((f, i) => missing(f, c.F[i], 'firm ' + i)); t.H.forEach((x, i) => missing(x, c.H[i], 'home ' + i)); missing(t.book, c.book, 'the law book'); }
});
test('a copy shares no list with the original', () => {
  const out = []; shared(towns[0], forkTown(towns[0]), 'town', out); const own = [...new Set(out)].filter((p) => !/^town\.(book|was\[\]\.book)\./.test(p) && !['town.was[].laws', 'town.weeks[]'].includes(p));                  // laws and past weeks are never changed, only replaced assert.deepEqual(own, []);
});
test('a copy lives the same week, and does not disturb the original', () => {
  for (const t of towns) { const before = t.hash(), c = forkTown(t); assert.equal(c.hash(), before); c.run(1); assert.equal(t.hash(), before); t.run(1); assert.equal(t.hash(), c.hash()); }
});
test('no copying in the middle of a day', () => { const t = towns[0]; t.stepSlot(); assert.throws(() => forkTown(t)); });
