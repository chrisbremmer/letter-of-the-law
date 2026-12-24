// Shared by the clerk's tests: a clerk on the fixture town, and the checks every reading must pass.
import assert from 'node:assert/strict';
import { createClerk } from '../../game/clerk/clerk.js';
import { needs, validateChange, validateRule } from '../../game/clerk/rules.js';
import { monday } from '../fixtures/readings.mjs';

/** runs() as if these features were built, whatever sim/features.js says today. */
export const runsWith = (...have) => (rule) => { const missing = needs(rule).filter((f) => !have.includes(f)); return { ok: !missing.length, missing }; };
export const M = monday();
export const ctx = { book: M.book, problem: M.problem, week: 1 };
// The translator's own tests are law's. This one lets every rule through, so that the clerk is tested alone.
export const passAll = (rule, { facts }) => ({ laws: [], rule, left: [], figures: [], absent: '', used: facts });
export const clerkWith = (runs, translate = passAll) => createClerk({ runs, translate, facts: () => M.facts });

const STATUS = ['law', 'most', 'wish', 'change', 'nothing'], LISTS = ['parts', 'figures', 'guesses', 'left', 'pictures', 'offers', 'did'];
/** Everything section 5.3 promises about any reading of any text. */
export function sound(r, typed, runs) {
  const at = String(JSON.stringify(typed)).slice(0, 90);
  assert.ok(STATUS.includes(r.status), at); for (const k of LISTS) assert.ok(Array.isArray(r[k]), `${k}: ${at}`); for (const k of ['gap', 'absent', 'say']) assert.equal(typeof r[k], 'string', `${k}: ${at}`);
  assert.ok(r.sheet || r.offers.length, `nothing to seal: ${at}`); assert.equal(r.sheet === null, r.status === 'wish' || r.status === 'nothing', at);
  assert.ok(r.typed.length <= 400 && String(typed ?? '').startsWith(r.typed), at); assert.ok(r.offers.length <= 3 && r.did.length <= 3, at);
  assert.ok(r.say.split(/\s+/).length <= 60 && !/undefined|null|NaN|\[object/.test(JSON.stringify([r.say, r.parts, r.left, r.guesses, r.figures, r.offers.map((o) => o.text)])), at);
  const texts = r.offers.map((o) => o.text); assert.equal(new Set(texts).size, texts.length, `twice the same: ${at}`);
  for (const s of [r.sheet, ...[...r.offers, ...r.did].map((o) => { assert.ok(o.text, at); return o.sheet; })]) {
    if (!s) continue;
    assert.ok(s.rules.length + s.changes.length > 0, `an empty sheet: ${at}`); assert.ok(typeof s.typed === 'string' && s.typed.trim(), `a law with no words: ${at}`); assert.equal(s.keepBoth, false);
    for (const x of s.rules) { assert.deepEqual(validateRule(x), [], at); assert.ok(runs(x).ok, `${at} offers what cannot run: ${JSON.stringify(x)}`); }
    for (const c of s.changes) assert.deepEqual(validateChange(c), [], at);
  }
}
