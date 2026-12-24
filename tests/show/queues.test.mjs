// Who was served while others waited: the right shop, even when it stands in somebody else's name, or its owner has two of them in one street.
import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, BOOKS } from '../record/count.mjs';
import { makeTown } from '../../game/sim/engine.js';
test('a queue at a shop in another name still shows who was served', () => {
  const a = audit(makeTown({ seed: 8 }).run(1), BOOKS['crew tax']), log = a.log;
  const lent = log.list('FIRM').filter((e) => e.paper >= 0 && e.paper !== e.purse).map((e) => e.firm);
  const lines = log.list('QUEUE').filter((e) => lent.includes(e.firm)); assert.ok(lines.length, 'no such queue in this week');
  assert.ok(lines.some((e) => e.order.some((x) => x.got > 0)), 'nobody served'); assert.deepEqual(a.bad.filter((b) => /QUEUE/.test(JSON.stringify(b))), []);
});
