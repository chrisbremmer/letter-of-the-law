// Where a thread shows somebody: hours at more than one place, so that a wood which the camera cannot reach is not the only choice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moments } from '../../game/show/thread.js';
test('no more than two of the hours to try are at the same place', () => {
  const P = 1, slots = 84, spot = new Int8Array(slots).fill(16), flags = new Uint8Array(slots); for (let d = 0; d < 7; d++) spot[d * 12 + 8] = 7;
  const play = { P, slots, firstDay: 7, spot, flags, cues: [] }, l = moments({ who: 0, day: 3, hour: 4 }, { slot: 5, day: 7 }, play);
  assert.ok(l.length >= 3); assert.equal(l.filter((s) => spot[s] === 16).length, 2); assert.ok(l.some((s) => spot[s] === 7));
});
