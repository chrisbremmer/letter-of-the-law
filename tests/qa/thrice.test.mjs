// node tools/heavy.mjs node --test tests/qa/thrice.test.mjs      The three-fold week of the determinism gate, on the real engine, with a small stand-in for the term.
import test from 'node:test'; import assert from 'node:assert/strict';
import { thrice } from '../gates/runs.mjs';
import * as E from '../../game/sim/engine.js';
import { createRecords } from '../../game/sim/records.js';
const RATS = { id: 'L0.1', statute: 'L0', effect: 'subsidy', on: { verb: ['surrender'], good: ['rat'] }, amount: 4 };

test('a sound week holds; a term that meddles, or never enacts, is caught', async () => {
  const start = () => { const t = E.makeTown({ seed: 5 }); t.enact([RATS]); t.run(1); return t; };
  const sealed = (t, more = () => {}) => async () => { t.rec = createRecords(t, { base: 7 }); t.enact([], [{ law: 'L0', change: 'repeal', laws: [RATS] }]); more(t); t.run(1); return { hash: t.hash() }; };
  const a = start(), r = await thrice(E, () => a, sealed(a)); assert.equal(r.fault, null); assert.match(r.hash, /^[0-9a-f]{8}$/);
  const b = start(), s = await thrice(E, () => b, sealed(b, (t) => { t.treasury += 50; })); assert.match(s.fault, /both forks moved/);
  const c = start(); assert.match((await thrice(E, () => c, async () => { c.run(1); return { hash: c.hash() }; })).fault, /no enact/);
});
