// The packed script lines: complete, faithful to lab/writing/, with every choosing rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { load, pack, records, shapeOf, unseen, FILES } from '../../tools/pack-lines.mjs';
import { addFrames, claim, fill as printed } from '../../game/story/claims.js';
import { LINES, ROWS, FAMILIES, LIMITS, PER_PERSON } from '../../game/story/lines.js';

const at = (file) => fileURLToPath(new URL(`../../${file}`, import.meta.url)), read = (file) => fs.readFileSync(at(file), 'utf8');
const source = load(), all = Object.values(LINES), contract = read('CONTRACTS.md');
const words = (s) => s.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const fill = (s, x) => s.replace(/\{(\w+)\}/g, (_, k) => x[k]);

test('the writing itself passes its own check', () => { execFileSync(process.execPath, [at('lab/writing/check.mjs')]); });

test('lines.js is what the packer makes today', () => assert.equal(read('game/story/lines.js'), pack(source)));

test('every line is there word for word, except the nine the contract drops', () => {
  const said = contract.match(/^\*\*Dropped: HEAR, 9 lines\.\*\*.*$/m)[0];
  const dropped = [...said.matchAll(/`([a-z-]+-\d\d)`/g)].map((m) => m[1]);
  assert.equal(dropped.length, 9);
  assert.deepEqual([...source.lines.keys()].filter((id) => !LINES[id]).sort(), dropped.sort());
  assert.equal(all.length, 591);
  for (const l of all) {
    const s = source.lines.get(l.id);
    assert.deepEqual([l.text, l.sub, l.kind, l.family, l.file], [s.text, s.sub ?? null, s.kind, s.family, s.file], l.id);
    assert.deepEqual([...l.slots].sort(), Object.keys(s.fills[0]).sort(), l.id);
  }
  assert.deepEqual(Object.keys(FAMILIES), FILES);
  assert.equal(Object.values(FAMILIES).flat().length, 37);
});

test('the records beside each line add up to the table in CONTRACTS 7.4', () => {
  const kinds = records(), built = new Set();
  for (const l of all) for (const k of l.needs) assert.ok(kinds[k], `${l.id} needs ${k}, which CONTRACTS 7.3 does not have`);
  for (const [group, title] of [['1', 'Wave 1'], ...['A', 'B', 'C', 'D', 'E'].map((g) => [g, `Group ${g}`])]) {
    for (const k in kinds) if (kinds[k].wave === group) built.add(k);
    const claimed = Number(contract.match(new RegExp(`^\\| ${title} \\| \\**(\\d+)\\** \\|$`, 'm'))[1]);
    assert.equal(all.filter((l) => l.needs.every((k) => built.has(k))).length, claimed, title);
  }
});

test('word limits are those of check.mjs, and the samples keep them', () => {
  const check = read('lab/writing/check.mjs'), list = check.match(/const WORDS = \{([^}]*)\}/)[1];
  for (const [, kind, n] of list.matchAll(/(\w+): (\d+)/g)) assert.equal(LIMITS[kind], Number(n), kind);
  const [, sub, lead, law] = check.match(/const SUB = (\d+), LEAD = (\d+), LAW = (\d+)/).map(Number);
  assert.deepEqual([LIMITS.sub, LIMITS.lead, LIMITS.law, PER_PERSON], [sub, lead, law, 3]);
  for (const l of all) for (const x of source.lines.get(l.id).fills) {
    assert.ok(words(fill(l.text, x)) <= l.most.text, l.id);
    if (l.sub) assert.ok(words(fill(l.sub, x)) <= l.most.sub, l.id);
  }
});

test('a slot marked as opening a sentence has a capital in every sample, and is used nowhere else in the line', () => {
  let n = 0;
  for (const l of all) for (const k of l.opens) {
    n++;
    for (const x of source.lines.get(l.id).fills) assert.match(x[k], /^[A-Z]/, `${l.id} {${k}}`);
    assert.equal(`${l.text} ${l.sub ?? ''}`.split(`{${k}}`).length, 2, `${l.id} uses {${k}} twice, so one fill cannot suit both`);
  }
  assert.ok(n >= 15);
});

test('claims.js puts a capital on the slots marked as opening a sentence, and on no others', () => {
  addFrames(LINES);
  for (const l of all) {
    const fills = Object.fromEntries(l.slots.map((k) => [k, printed('count', 24, null)])), made = claim(l.id, fills);
    const raised = l.slots.filter((k) => made.fills[k].text === 'Twenty-four' && !['name', 'first', 'friend', 'law'].includes(k));
    assert.deepEqual(raised.sort(), [...l.opens].sort(), l.id);
    assert.doesNotMatch(`${l.text} ${l.sub ?? ''}`.replace(/\{\w+\}/g, ''), /\d/, `${l.id}: check() rejects a figure in the fixed words`);
  }
});

test('a slip in FACTS.md stops the packer, and never drops a choosing rule in silence', () => {
  const facts = read('lab/writing/FACTS.md');
  const slip = (from, to, why) => {
    const bad = facts.replace(from, () => to); assert.notEqual(bad, facts, from); assert.throws(() => load(bad), why, to); };
  slip('`queues-22` |', '`queues-2` |', /not a line id/);
  slip('`queues-22` |', 'queues-22 |', /only line ids in backticks/);
  slip('`queues-22` |', '`queues-08` |', /names a line twice/);
  slip('| The last loaf |', '|The last loaf|', /cannot read the row/);
  slip('is a customer * |', 'is a customer* |', /cannot read the row/);
  slip('`rent-headline-05` `rent-petition-05` `work', '`rent-headline-5` `rent-petition-05` `work', /neither a family nor a line/);
  slip('of `hunger` and `famine`', 'of `hunger` and `famines`', /neither a family nor a line/);
  slip(', and `rent-headline-05`', ', and', /rent-headline-05 is told plainly/);
  slip('**Runs only on a day when nobody', '**Only on a day when nobody', /disagree about a day/);
  slip('- CLAIM, SOURCE, HOLD:', '- CLAIM, SAUCE, HOLD:', /needs SAUCE/);
});

test('the brief says what shape each slot takes, and who is meant but not named', () => {
  const shape = (id, k) => shapeOf(k, source.lines.get(id).fills.map((f) => f[k]));
  assert.match(shape('circular-sales-gossip-03', 'item'), /^one good, bare/);
  assert.match(shape('circular-sales-gossip-09', 'item'), /^one good, with "a"/);
  assert.match(shape('importing-for-bounty-gossip-05', 'item'), /^more than one/);
  assert.match(shape('release-on-repeal-gossip-02', 'place'), /with its "on"/);
  assert.equal(shape('release-on-repeal-gossip-01', 'first'), 'first name');
  assert.equal(shape('release-on-repeal-notice-01', 'name'), 'full name');
  for (const l of all) for (const k of l.slots) assert.ok(shape(l.id, k), `${l.id} {${k}}`);
  const meant = (id) => unseen(source.lines.get(id));
  assert.deepEqual([meant('release-on-repeal-gossip-01'), meant('release-on-repeal-gossip-12'), meant('rent-petition-04')],
    [[], ['the speaker'], ['the petitioner']]);
});

test('rows of lines that clash', () => {
  const table = read('lab/writing/FACTS.md').split('### Never two')[1].split('\n## ')[0]
    .split('\n').filter((l) => /^\| .*`/.test(l));
  assert.equal(source.rows.length, table.length);
  assert.equal(source.rows.filter((r) => r.once).length, table.filter((l) => / \* \|/.test(l)).length);
  for (const [i, r] of ROWS.entries()) {
    assert.ok(r.ids.length > 1, r.point);
    for (const id of r.ids) assert.ok(LINES[id].rows.includes(i));
  }
  assert.equal(all.reduce((n, l) => n + l.rows.length, 0), ROWS.reduce((n, r) => n + r.ids.length, 0));
  const row = (point) => ROWS.find((r) => r.point === point);
  assert.deepEqual([row('The last loaf').once, row('The constable is a customer').once], [false, true]);
  assert.equal(row('Nobody told them'), undefined, 'all three of its lines were dropped');
});

test('plain lines, fed families, lead stories and the clerk\'s drafts', () => {
  const ids = (key) => all.filter((l) => l[key]).map((l) => l.id);
  const extra = ['rent-headline-05', 'rent-petition-05', 'work-lay-offs-headline-03', 'work-lay-offs-petition-03'];
  assert.deepEqual(ids('plain').sort(), all.filter((l) => ['hunger', 'famine'].includes(l.family)).map((l) => l.id).concat(extra).sort());
  assert.deepEqual([...new Set(all.filter((l) => l.fed).map((l) => l.family))], ['hoarding', 'queues']);
  assert.equal(ids('lead').length, 6);
  assert.equal(ids('draft').length, 37);
  assert.ok(all.filter((l) => l.draft).every((l) => l.kind === 'clerk'));
});

test('it is small', () => assert.ok(gzipSync(read('game/story/lines.js')).length < 32000));

// The worked example of BINDERS.md runs in claims.test.mjs, on the real log and helpers.
