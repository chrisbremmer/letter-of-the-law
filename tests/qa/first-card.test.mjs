// node tools/heavy.mjs node --import ./tests/shell/three-in-node.mjs --test tests/qa/first-card.test.mjs
// The baked week, which is what new players see first: at every card, is the one it is about in the picture, or behind a roof?
import test from 'node:test'; import assert from 'node:assert/strict';
import { startOfTerm, weekResult } from '../fixtures/week.mjs';
import { createLog } from '../../game/sim/records.js';
import { createDirector, inView } from '../../game/show/director.js';
import { createStaging } from '../../game/show/staging.js';

test('at every card of the real first week, whoever it is about can be seen', () => {
  const w = weekResult(), log = createLog([...startOfTerm().prologue, w.log]), lost = []; let seen, stop, cards = 0;
  const d = createDirector({ stage: { shot() {}, capture: async () => null, apply: (s) => { seen = s; } }, staging: createStaging, log: () => log, code: () => 1234, onStop: (s) => { stop = s; } });
  d.play(w, w.stops);
  for (let i = 0; i < 60 * 90 && d.state !== 'over'; i++) { d.frame(1 / 60); if (d.state !== 'card') continue;
    cards++; const p = seen.people, k = stop.who; if (p.marks[k] & 1 || !inView(p.x[k], p.z[k])) lost.push(`${stop.card.who.text}, spot ${stop.spot}`); d.frame(1 / 60); d.resume(); }
  assert.equal(cards, w.stops.length); assert.deepEqual(lost, []);
});
