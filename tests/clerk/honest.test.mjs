// The honesty of the clerk: what goes on the sheet as sure accounts for every word that carries meaning, in the law or in his remark. Over
// every sentence that lies in tests/clerk, the fresh ones included. honest.mjs does the comparing, and does not ask his own check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runs } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';
import { clerkWith, ctx } from './help.mjs';
import { silent, texts, told, unbound } from './honest.mjs';

const town = clerkWith(runs, translate), read = (t) => town.read(t, ctx);

test('no word is lost in silence', () => {
  const bad = []; let sure = 0;
  for (const t of texts()) { const r = read(t); if (!r.sheet) continue; sure++; const l = [...silent(t, r), ...unbound(t, r)];
    if (l.length) bad.push(`${t}: ${l}`); }
  assert.ok(sure > 800, `${sure} sure`); assert.deepEqual(bad, []);
});
test('the check itself sees a word that is gone', () => {
  const r = { parts: [{ law: 'No one may sell gin.', fine: 'Fine: six shillings.' }], left: [], guesses: [], say: '' };
  assert.deepEqual(silent('Nobody may sell gin to sailors', r), ['sailors']);
    assert.deepEqual(unbound('Nobody may sell gin unless they are ill', r), ['exception']);
  assert.deepEqual(unbound('Nobody may sell gin if it rains', r), ['condition']); assert.deepEqual(silent('Nobody may sell gin', r), []);
});
test('a gift is no duty, and a nap has its hours', () => {
  const cat = read('everyone gets a cat'); assert.equal(cat.sheet, null); assert.equal(cat.offers[0].sheet.rules[0].do, 'subsidise');
  const nap = read('naps are mandatory'); assert.match(told(nap), /two in the afternoon/);
    assert.ok(nap.guesses.some((g) => /nap/i.test(g)));
});
test('a second clause never turns round', () => {
  for (const t of ['nobody may shout or spit', 'nobody may run or spit in the tavern', 'no hopping or skipping',
    'kids may not run or shout', 'no shouting and no spitting']) { const r = read(t);
    for (const s of [r.sheet, ...r.offers.map((o) => o.sheet)].filter(Boolean)) if (r.sheet === s ||
      r.offers[0]?.sheet === s) assert.ok(s.rules.every((q) => q.do === 'ban'), `${t}: ${JSON.stringify(s.rules)}`); }
});
