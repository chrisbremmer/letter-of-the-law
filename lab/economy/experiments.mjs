// node lab/economy/experiments.mjs [seeds=3] [weeks=6] [first seed=101] [only] [--bare]   each law against the same town without it
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CASES } from './cases.mjs'; import { play as run, WARM } from './run.mjs';
// --bare takes away every action that exists mainly to get round a rule: what is left is worth more as evidence of emergence.
export const DODGES = ['relabel', 'swap', 'covert', 'hide', 'register', 'split', 'lend', 'falseReport', 'front'];
const bare = isMainThread ? process.argv.includes('--bare') : workerData.bare, play = o => run({ ...o, without: bare ? DODGES : [] });
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, f = x => Math.round(x * 10) / 10;
const read = (c, t) => { const w = t.weeks.slice(WARM), s = c.first ? w.slice(0, c.first) : c.all ? w : w.slice(-(c.last || 3)), v = s.map(c.m); return c.all ? v.reduce((a, b) => a + b, 0) : mean(v); };
if (isMainThread) {
  const [seeds, weeks, from] = [Number(process.argv[2]) || 3, Number(process.argv[3]) || 6, Number(process.argv[4]) || 101], jobs = CASES.map((c, i) => i).filter(i => !process.argv[5] || process.argv[5].startsWith('--') || new RegExp(process.argv[5]).test(CASES[i].id)).filter(i => !bare || 'AB'.includes(CASES[i].grade)), res = {}; let next = 0;
  await Promise.all([0].map(() => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { seeds, weeks, from, bare } }), feed = () => next < jobs.length ? w.postMessage(jobs[next++]) : (w.terminate(), ok()); w.on('message', m => { res[m.i] = m; feed(); }); w.on('error', no); feed(); })));
  console.log(`${seeds} seeds from ${from}, ${WARM} calm weeks then ${weeks} under the law${bare ? ', dodge actions removed' : ''}; hit = at least twice the no-law town and clearly above zero\n`);
  console.log('| Law and response | Grade | No law | With law | Seeds hit | Measured |\n|---|---|---|---|---|---|'); for (const i of jobs) { const c = CASES[i], r = res[i]; console.log(`| ${c.id} | ${c.grade} | ${r.off} | ${r.on} | ${r.hit}/${seeds} | ${c.unit} |`); }
} else {
  const { seeds, weeks, from } = workerData, memo = {}, S = Array.from({ length: seeds }, (_, i) => i + from), calm = s => memo[s] ??= play({ seed: s, weeks });
  parentPort.on('message', i => { const c = CASES[i], a = [], b = []; for (const s of S) { a.push(read(c, play({ ...c, seed: s, weeks }))); b.push(read(c, c.vs?.length ? play({ seed: s, weeks, laws: c.vs }) : calm(s))); }
    const hit = a.filter((x, k) => c.less ? x < b[k] * 0.75 : c.by ? x - b[k] >= c.by : x > 2 * b[k] && x - b[k] >= 1).length; parentPort.postMessage({ i, on: f(mean(a)), off: f(mean(b)), hit }); });
}
