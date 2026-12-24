// node tools/heavy.mjs node lab/economy/hunt/2-6/hunt.mjs <outfile> [first seed=2601] [seeds=4] [weeks=5] [back]   saves as it goes; exit 3 means run again to continue
import { writeFileSync, existsSync, readFileSync } from 'node:fs'; import LAWS from './laws.mjs'; import { go, read } from './lib.mjs';
const [file, from = 2601, seeds = 4, weeks = 5, back] = process.argv.slice(2), out = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, t0 = Date.now(), jobs = [];
for (const c of [undefined, ...new Set(LAWS.map(l => l[3]).filter(Boolean))]) jobs.push(['none:' + (c || ''), '', [], c]); jobs.push(...(back ? LAWS.slice().reverse() : LAWS));
for (const [id, , laws, crisis] of jobs) for (let s = +from; s < +from + +seeds; s++) {
  const k = id + '@' + s; if (out[k]) continue; if (Date.now() - t0 > 60000) { console.log('go on at', k); process.exit(3); }
  try { out[k] = read(go({ seed: s, laws, weeks: +weeks, crisis })); } catch (e) { out[k] = { crash: String(e.stack).split('\n').slice(0, 3).join(' | ').replace(/file:\S*\/lab/g, 'lab') }; } writeFileSync(file, JSON.stringify(out)); }
console.log('done', Object.keys(out).length);
