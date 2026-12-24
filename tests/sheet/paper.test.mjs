// The parts of ui/ that need no browser: which pictures a law gets, and whether the inks can be read on the paper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PICTURES, picture } from '../../game/ui/cards.js';
import { bookNow, readings, tickets } from '../fixtures/readings.mjs';
import { fromShort } from '../../game/clerk/rules.js';
import { OBJ } from '../../game/clerk/words.js';

test('the three first tickets can be told apart by their pictures alone', () => {
  const p = tickets().map((t) => picture(t.sheet, bookNow()));
  assert.deepEqual(p, [['rat', 'coin', 'crossed'], ['rat', 'coin'], ['house', 'cat']]);
});
test('every picture key is one that can be drawn, whatever the law', () => {
  const lines = ['ban noise h=20-0', 'bounty give food amt=1c', 'ban evict', 'ban insult', 'ban sell ale',
      'require own bucket amt=1i#household', 'tax sell drink amt=1s', 'license sell drink amt=20c'];
  for (const l of lines) for (const k of picture({ rules: fromShort(l) }, [])) assert.ok(PICTURES.includes(k), `${l}: ${k}`);
  for (const r of Object.values(readings())) for (const k of r.pictures) assert.ok(PICTURES.includes(k), k);
});
test('a thing the printer has no cut for still gives the law a picture', () => {
  for (const obj of Object.keys(OBJ)) assert.ok(picture({ rules: [{ do: 'ban', act: 'sell', obj }] }).length >= 2, obj);
});

const css = readFileSync(new URL('../../game/ui/style.css', import.meta.url), 'utf8');
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2),
    16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const token = (name) => new RegExp(`--${name}:(#[0-9a-f]{6})`).exec(css)[1];
test('every ink reads at 4.5 to 1 on the darkest part of the paper', () => {
  for (const ink of ['ink', 'ink2', 'red', 'red2', 'teal']) { const c = contrast(token(ink), token('shade'));
      assert.ok(c >= 4.5, `${ink}: ${c.toFixed(2)}`); }
  assert.ok(contrast('#fff6e2', token('red')) >= 4.5);
});
test('no text is set below 14 px', () => {
  for (const [, size] of css.matchAll(/font(?:-size)?:[^;{}]*?(\d*\.?\d+)rem/g)) assert.ok(Number(size) * 16 >= 14, `${size}rem`);
});
