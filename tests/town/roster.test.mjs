// The roster against the economy's own numbers, and against the rules for names and looks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROSTER, CAST } from '../../game/data/roster.js';
import { FIRMS, LETTING, IDLE_TRADE, VISITOR } from '../../lab/economy/data.mjs';

// The art file imports three.js, which Node does not have, so its plain tables are read from the text.
const art = readFileSync(new URL('../../docs/art/final/js/people.js', import.meta.url), 'utf8');
const [SKIN, HAIR, CLOTH, FACES] = ['SKIN', 'HAIR', 'CLOTH', 'FACES'].map((k) => new Function('return ' + art.match(new RegExp(`export const ${k} = (.*?);`))[1])());

const town = ROSTER.slice(0, 203), count = (l, f) => l.filter(f).length;
const near = (a, b) => { // edit distance of one or none
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } }
  return d + (a.length - i) + (b.length - j) <= 1;
};

test('203 residents and 24 strangers; the twelve keep their ids', () => {
  assert.equal(ROSTER.length, 227);
  assert.deepEqual(Object.values(CAST), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  for (const [k, id] of Object.entries(CAST)) assert.ok(ROSTER[id].name.toUpperCase().includes(k), k);
  assert.ok(ROSTER.slice(203).every((p) => p.trade === VISITOR)); assert.ok(!town.some((p) => p.trade === VISITOR));
});

test('trades and owners are what the engine founds for 203 people', () => {
  const scale = 203 / 200, lords = Math.round(LETTING.n * scale); let used = lords;
  for (const k of FIRMS) {
    const n = Math.round(k.n * scale), all = n * (k.crew + 1); used += all;
    assert.equal(count(town, (p) => p.trade === k.trade), all, k.trade);
    assert.equal(count(town, (p) => p.trade === k.trade && p.owner), n, k.trade + ' owners');
  }
  assert.equal(count(town, (p) => p.trade === LETTING.trade), lords);
  assert.equal(count(town, (p) => p.trade === IDLE_TRADE), 203 - used);
});

test('no two people share a name or nearly do, but for the Garrows and the Rudds', () => {
  const first = ROSTER.map((p) => p.name.split(' ')[0]), last = ROSTER.map((p) => p.name.split(' ')[1]), bad = [];
  for (let i = 0; i < 227; i++) for (let j = 0; j < i; j++) {
    if (near(first[i], first[j])) bad.push(`${first[i]}/${first[j]}`);
    if (near(last[i], last[j]) && !['Garrow', 'Rudd'].includes(last[i])) bad.push(`${last[i]}/${last[j]}`);
    if (first[i] === last[j] || last[i] === first[j]) bad.push(first[i]);
  }
  assert.deepEqual(bad, []);
  for (const p of ROSTER) { assert.match(p.name, /^[A-Z][a-z]+ [A-Z][a-z]+$/); assert.ok(p.name.length <= 20, p.name); }
});

test('every look is one makePerson can carve', () => {
  const HATS = ['tricorne', 'top', 'bowler', 'cap', 'knit', 'straw', 'sou', 'mob', 'scarf', 'wig', 'chef', 'beret'], HOLD = ['basket', 'loaf', 'broom', 'mug', 'staff', 'lamp', 'fish', 'rod', 'book', 'hammer'];
  for (const { name, role, pro, age, look: k } of ROSTER) {
    assert.ok(role && ['he', 'she'].includes(pro) && age >= 18, name);
    for (const c of ['top', 'bot', 'hatc', 'band', 'vest', 'shawl', 'scarf', 'apronc', 'collar', 'umb']) if (k[c]) assert.ok(k[c] in CLOTH, name + ' ' + c);
    if (k.hat) assert.ok(HATS.includes(k.hat), name); if (k.hold) assert.ok(HOLD.includes(k.hold), name + ' holds ' + k.hold);
    assert.ok(SKIN.includes(k.skin) && HAIR.includes(k.hair) && k.face in FACES, name);
    assert.ok(!(pro === 'she' && (k.beard || k.tache)), name);
    assert.ok(!([HAIR[4], HAIR[5]].includes(k.hair) && k.top === 'cream' && ['chef', 'mob', 'wig'].includes(k.hat) && [undefined, 'cream'].includes(k.hatc)), name + ' is white on white');
  }
});
