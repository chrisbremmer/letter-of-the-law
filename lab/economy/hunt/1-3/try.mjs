// node tools/heavy.mjs node lab/economy/hunt/1-3/try.mjs <out dir> [first seed=1301] [seeds=4] [crisis|none] [id pattern]   one process, one JSON line per run
import { appendFileSync, existsSync, readFileSync } from 'node:fs'; import { TRIALS, NULLS } from './laws.mjs'; import { watch, measure } from './watch.mjs'; import { validate } from '../../laws.mjs'; import data from '../../data.mjs';
const [dir, from = 1301, seeds = 4, cr = 'none', pat = '.'] = process.argv.slice(2), file = `${dir}/runs-${cr}.jsonl`, done = new Set(existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').map(l => { const j = JSON.parse(l); return j.id + j.seed; }) : []), t0 = Date.now();
const all = [{ id: 'no-law', laws: [] }, { id: 'null-a', laws: [NULLS[0]] }, { id: 'null-b', laws: [NULLS[1]] }, ...TRIALS];
for (const c of all) for (const l of c.laws) { const p = validate(l, data); if (p.length) console.log('INVALID', c.id, p.join()); }
for (const c of all) if (new RegExp(pat).test(c.id)) for (let s = +from; s < +from + +seeds; s++) {
  if (done.has(c.id + s)) continue; if (Date.now() - t0 > 65000) { console.log('time is up, run again'); process.exit(0); }
  let m; try { m = measure(watch({ seed: s, laws: c.laws, without: c.without, crisis: cr === 'none' ? undefined : cr })); } catch (e) { m = { crash: String(e.stack).split('\n').slice(0, 2).join(' ').replace(/\(?file:.*\/lab/, 'lab') }; }
  appendFileSync(file, JSON.stringify({ id: c.id, seed: s, ...m }) + '\n');
}
console.log('finished', cr);
