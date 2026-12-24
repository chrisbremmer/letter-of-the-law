// node tools/heavy.mjs node lab/economy/hunt/1-4/hunt.mjs <outfile> <first seed> <seeds> [law ids regex] [weeks]
import { writeFileSync, existsSync, readFileSync } from 'node:fs'; import { LAWS } from './laws.mjs'; import { go, read } from './lib.mjs';
const [file, from, seeds, re = '.*', weeks = 6] = process.argv.slice(2), out = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, t0 = Date.now();
for (const [id, text, laws] of [['none', 'no law', []], ...LAWS]) if (id === 'none' || new RegExp('^(' + re + ')$').test(id)) for (let s = +from; s < +from + +seeds; s++) {
  const k = id + '@' + s; if (out[k]) continue; if (Date.now() - t0 > 60000) { console.log('time, rerun to go on at', k); process.exit(3); }
  try { out[k] = read(go({ seed: s, laws, weeks: +weeks })); } catch (e) { out[k] = { crash: String(e.stack).split('\n').slice(0, 3).join(' | ').replace(/file:\S*\/lab/g, 'lab') }; } writeFileSync(file, JSON.stringify(out)); }
console.log('done', Object.keys(out).length);
