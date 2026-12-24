// The port against the engine it came from. With the lab's own founding and no law, both must be in the same state after every block.
// Under laws they differ on purpose: faults were mended and laws now see spots, not quarters (list: section 6.3 of CONTRACTS.md, and ROUND2.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import lab from '../../lab/economy/data.mjs'; import standing from '../../lab/economy/standing.mjs';
import { makeTown as labTown } from '../../lab/economy/engine.mjs';
import { makeTown } from '../../game/sim/engine.js'; import DATA from '../../game/sim/data.js';
import { plain } from './plain.mjs'; import { digest } from './digest.mjs';

for (const seed of [7, 8]) test(`a town with no law is the lab's town, block by block (seed ${seed})`, () => {
  const a = labTown(lab, { seed, n: 203, standing }), b = makeTown({ seed, n: 203, standing, data: { ...DATA, NAMES: lab.NAMES, SURNAMES: lab.SURNAMES, found: plain } });
  assert.equal(digest(a), digest(b), 'at the founding'); for (let i = 0; i < 252; i++) { a.stepSlot(); b.stepSlot(); assert.equal(digest(b), digest(a), `day ${a.day}, block ${a.slot}`); }
});
