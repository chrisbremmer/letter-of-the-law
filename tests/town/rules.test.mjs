// Rules the simulation must never break: it names no good, trade or place, so any law reads the same to it, and it uses only arithmetic
// that every browser does alike.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import DATA, { SPOTS } from '../../game/sim/data.js';

const read = (f) => readFileSync(new URL(`../../game/sim/${f}.js`, import.meta.url), 'utf8'), bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const src = ['engine', 'people', 'firms', 'homes', 'talk'].map(read).map(bare).join('\n'), all = src + bare(read('cast')) + bare(read('data'));
test('the engine names no good, tool, trade or place', () => {
  const words = [...Object.keys(DATA.GOODS).filter((g) => g !== 'coin'), ...DATA.RECIPES.map((r) => r.tool), ...DATA.FIRMS.flatMap((f) => [f.kind, f.trade]), DATA.LETTING.trade, DATA.IDLE_TRADE, DATA.VISITOR, ...DATA.PLACES.map((p) => p.name), ...SPOTS.map((s) => s.key)].filter(Boolean);
  const strings = [...src.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]); const fields = [...src.matchAll(/\.([a-z_]+)\b/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(words)].filter((w) => strings.includes(w)), []); assert.deepEqual([...new Set(Object.keys(DATA.GOODS))].filter((w) => fields.includes(w) && w !== 'coin'), []);
});
test('only + - * / and sqrt, and no clock or outside chance', () => {
  assert.deepEqual([...new Set([...all.matchAll(/Math\.(\w+)/g)].map((m) => m[1]))].filter((f) => !['sqrt', 'floor', 'ceil', 'trunc', 'round', 'abs', 'min', 'max', 'imul'].includes(f)), []);
  assert.ok(!/\*\*|\bDate\b|\bperformance\b|localeCompare/.test(all));
});
