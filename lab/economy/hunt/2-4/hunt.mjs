// node tools/heavy.mjs node lab/economy/hunt/2-4/hunt.mjs <outfile> <first seed> <seeds> [law ids regex] [weeks]   stops after 55 s; run again to go on
import { writeFileSync, existsSync, readFileSync } from 'node:fs'; import { LAWS } from './laws.mjs'; import { go, read } from './lib.mjs';
const [file, from, seeds, re = '.*', weeks = 6] = process.argv.slice(2), out = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, t0 = Date.now();
for (const [id, , laws] of [['none', '', []], ...LAWS]) if (id === 'none' || new RegExp('^(' + re + ')$').test(id)) for (let s = +from; s < +from + +seeds; s++) {
  const k = id + '@' + s; if (out[k]) continue; if (Date.now() - t0 > 55000) { console.log('more to do, at', k); process.exit(3); }
  try { out[k] = read(go({ seed: s, laws, weeks: +weeks })); } catch (e) { out[k] = { crash: String(e.stack).split('\n').slice(0, 3).join(' | ').replace(/file:\S*\/lab/g, 'lab') }; } writeFileSync(file, JSON.stringify(out)); }
console.log('done', Object.keys(out).length);
