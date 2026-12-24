// The gate of the script: a line that no second reader has signed is never handed to the game.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LINES } from '../../game/story/lines.js';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const here = readdirSync(new URL('.', import.meta.url)), all = read('./reviewed.json'), signed = new Set(all.map((x) => x.id));

test('reviewed.json is the lists of the ten files together, each line once', () => {
  const lists = here.filter((f) => f.endsWith('.reviewed.json')).flatMap((f) => read(`./${f}`));
  const plain = (list) => list.map((x) => `${x.id} ${x.by}`).sort();
  assert.deepEqual(plain(all), plain(lists)); assert.equal(signed.size, all.length);
  for (const x of all) assert.ok(LINES[x.id] && x.by, x.id);
});

test('every line that the game can print is signed, every signed line is bound, and what is held back stays back', async () => {
  const files = readdirSync(new URL('../../game/story/bind/', import.meta.url)).filter((f) => f.endsWith('.js')), bound = [];
  for (const f of files) {
    const { default: binders, HELD = {} } = await import(`../../game/story/bind/${f}`); bound.push(...Object.keys(binders));
    for (const [id, why] of Object.entries(HELD)) { assert.ok(!binders[id] && !signed.has(id), id); assert.ok(why.length > 20, id); } }
  assert.equal(files.length, 10); assert.deepEqual(bound.sort(), [...signed].sort());
});
