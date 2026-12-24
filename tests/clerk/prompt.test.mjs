// The acts that live Claude is told of are the acts that some law can use in the town as it is built. The engine is asked, not the list of features.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePrompt, UNRUN } from '../../game/clerk/prompt.js';
import { fromShort, settle, validateRule } from '../../game/clerk/rules.js';
import { ACT } from '../../game/clerk/words.js';
import { HAVE, runs } from '../../game/sim/features.js';

const THINGS = ['bread', 'rat', 'house', 'coin', 'rubbish', 'street', 'goose', 'fish', 'goods', 'fire', 'cloth', 'boat', 'shop'];
const SHAPES = [(a) => `ban ${a}`, (a) => `ban ${a} at=tavern`, (a) => `require ${a}`, (a) => `require ${a} at=market`, (a) => `tax ${a} amt=1c`, (a) => `bounty ${a} amt=1c`, (a) => `subsidise ${a} amt=1c`,
  (a) => `cap ${a} amt=2i/day`, (a) => `cap ${a} amt=2c`, (a) => `floor ${a} amt=2c`, (a) => `cap ${a} amt=2h/day`, (a) => `cap ${a} amt=2p`, (a) => `license ${a} amt=1c`];
/** Is there one law with this act that the town obeys? */
function used(act) {
  const g = ACT[act].goods, things = g === '-' ? [''] : [...(g === '' ? [''] : []), ...THINGS.map((x) => ` ${x}`)];
  return SHAPES.some((s) => things.some((o) => { try { const [r] = fromShort(s(act + o)); return !validateRule(r).length && runs(settle(r).rule).ok; } catch { return false; } }));
}
test('the acts in the prompt are the acts that run', () => {
  const told = new Set(makePrompt(HAVE).split('\n').filter((l) => /^act, (?:needs|never|either)/.test(l)).flatMap((l) => l.split(': ')[1].split(' ')));
  assert.ok(told.size > 25, `${told.size} acts`);
  for (const a of Object.keys(ACT)) if (a !== 'custom') assert.equal(told.has(a), used(a), `${a}: in the prompt ${told.has(a)}, runs ${used(a)}`);
  for (const a of UNRUN) assert.ok(ACT[a] && !used(a), `${a} runs now: take it off UNRUN`);
  assert.doesNotMatch(makePrompt(HAVE), /insult accept/);
});
