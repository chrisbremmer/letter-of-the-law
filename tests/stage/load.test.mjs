// How a machine that cannot keep up is made to do less: at the start by a few pictures against the clock, later by main.js.
// Run: node --import ./tests/stage/mini-three.mjs --test "tests/stage/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startLoad, stepDown } from '../../game/stage/stage.js';

test('a machine that can is never made to do less, and one that cannot starts light', () => {
  assert.deepEqual([4, 14, 20].map(startLoad), [0, 0, 0]); assert.deepEqual([25, 40, 60, 900].map(startLoad), [1, 2, 3, 3]);
});

test('main.js counts from nothing, wherever the stage began', () => {
  assert.deepEqual([stepDown(0, 0, 1), stepDown(1, 1, 2), stepDown(2, 2, 3)], [1, 2, 3], 'an ordinary machine');
  assert.equal(stepDown(1, 0, 1), 2, 'began at 1 and is still slow'); assert.equal(stepDown(2, 1, 2), 3); assert.equal(stepDown(3, 0, 1), 3);
  assert.equal(stepDown(2, 0, 0), 0, 'the menu says Full'); assert.equal(stepDown(3, 3, 2), 2, 'the menu says Lighter');
  assert.equal(stepDown(1, 0, 3), 3, 'the menu says Lightest');
});

test('shedding load never asks for a new shader: compiling one stops a slow phone for a tenth of a second', () => {
  const post = readFileSync(new URL('../../game/stage/post.js', import.meta.url), 'utf8'), ease = /\n  ease\(n\) \{([\s\S]*?)\n  \}/.exec(post)[1];
  assert.doesNotMatch(ease, /defines|needsUpdate|RawShaderMaterial/); assert.match(ease, /uDt/);
});
