// node tools/heavy.mjs node lab/economy/hunt/2-3/hunt.mjs <outfile> [first seed] [seeds] [law ids regex] [weeks]   stops after 80 s; run again to go on
import { writeFileSync, existsSync, readFileSync } from 'node:fs'; import { LAWS } from './laws.mjs'; import { town, read } from './lib.mjs';
const [file, from = 2301, seeds = 4, re = '.*', weeks = 6] = process.argv.slice(2), out = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, t0 = Date.now();
for (let s = +from; s < +from + +seeds; s++) for (const [id, , laws, crisis, then] of [['none', '', []], ['r-none', '', [], 'rents'], ...LAWS]) {
  if (!/none$/.test(id) && !new RegExp('^(' + re + ')$').test(id)) continue; const k = id + '@' + s; if (out[k]) continue;
  if (Date.now() - t0 > 80000) { console.log('time; next', k); process.exit(3); }
  try { out[k] = read(town({ seed: s, laws, crisis, then, weeks: +weeks })); } catch (e) { out[k] = { crash: String(e.stack).split('\n').slice(0, 3).join(' | ').replace(/file:\S*\/lab/g, 'lab') }; } writeFileSync(file, JSON.stringify(out)); }
console.log('done', Object.keys(out).length);
