// node proto/emergence/experiments.mjs [seeds=2] [weeks=5] [first seed=1] [--log "case id"]   compares each law with the same seeds and no law
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import data from './data.mjs'; import standing from './standing.mjs'; import { makeTown } from './engine.mjs'; import { CASES, DODGES, L } from './cases.mjs';
const WARM = 2;
export function play({ seed, laws = [], weeks, without = [], luck = {}, then, world = data, n = 200 }) {
  const t = makeTown(world, { seed, n, standing, without }); t.run(WARM); t.luck = luck; t.enact([...standing, ...laws]);
  if (then) { t.run(then.after); t.enact([...standing, ...then.laws]); t.run(weeks - then.after); } else t.run(weeks); return t;
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const read = (c, t, weeks) => { const w = t.weeks.slice(WARM), s = c.first ? w.slice(0, c.first) : c.all ? w : w.slice(-(c.last || 3)); const v = s.map(c.m); return c.all ? v.reduce((a, b) => a + b, 0) : mean(v); };
const breedable = g => { const { live, ...rest } = data.GOODS[g]; return { ...data, GOODS: { ...data.GOODS, [g]: rest } }; };
const SWEEP = ['rat', 'cat', 'hen', 'pig', 'wood', 'bucket', 'cloth'];
if (isMainThread && !process.argv[1].endsWith("experiments.mjs")) { /* imported */ } else if (isMainThread) {
  const [seeds, weeks] = [Number(process.argv[2]) || 2, Number(process.argv[3]) || 5], li = process.argv.indexOf('--log');
  if (li > 0) { const c = CASES.find(c => c.id.includes(process.argv[li + 1])); const t = play({ seed: 1, weeks, ...c }); for (const l of t.log.filter(l => l.why.length).slice(0, 40)) console.log(JSON.stringify({ ...l, who: t.R[l.who].name })); process.exit(); }
  const jobs = []; for (let i = 0; i < CASES.length; i++) jobs.push(['case', i]); for (const g of SWEEP) jobs.push(['sweep', g]); jobs.push(['sterile'], ['nobreed']);
  const res = {}, K = 3; let next = 0; const t0 = performance.now();
  await Promise.all(Array.from({ length: K }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { seeds, weeks, from: Number(process.argv[4]) || 1 } }); const feed = () => next < jobs.length ? w.postMessage(jobs[next++]) : (w.terminate(), ok()); w.on('message', m => { res[m.key] = m; feed(); }); w.on('error', no); feed(); })));
  console.log(`${seeds} seeds, ${WARM} calm weeks then ${weeks} under the law; hit = at least twice the no-law town and clearly above zero\n`);
  console.log('| Law and response | Grade | No law | With law | Seeds hit | Hit with dodge actions removed | Measured |\n|---|---|---|---|---|---|---|');
  for (const c of CASES) { const r = res[c.id]; console.log(`| ${c.id} | ${c.grade} | ${r.off} | ${r.on} | ${r.hit}/${seeds} | ${r.bare} | ${c.unit} |`); }
  console.log('\nSame bounty law, different thing (people per week: breeding / buying to hand in / gathering / handing in)'); for (const g of SWEEP) console.log(' ', g.padEnd(7), res[g].v.join(' / '));
  console.log('\nRat bounty when rats cannot breed (data change only):', res.sterile.v.join(' / '), '\nRat bounty when nobody may breed (action removed):   ', res.nobreed.v.join(' / '));
  console.log(`\n${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const { seeds, weeks, from } = workerData, memo = {};
  const ctl = (s, luck, wo) => memo[s + JSON.stringify([luck, wo])] ??= play({ seed: s, weeks, luck, without: wo });
  const S = Array.from({ length: seeds }, (_, i) => i + from), f = x => Math.round(x * 10) / 10;
  parentPort.on('message', ([kind, i]) => {
    if (kind === 'case') { const c = CASES[i], a = [], b = []; for (const s of S) { a.push(read(c, play({ seed: s, weeks, ...c }), weeks)); b.push(read(c, c.vs ? play({ seed: s, weeks, laws: c.vs }) : ctl(s, {}, []), weeks)); }
      const hits = (a, b) => a.filter((x, k) => c.by ? x - b[k] >= c.by : x > 2 * b[k] && x - b[k] >= 1).length;
      let bare = ''; if ('AB'.includes(c.grade)) { const S2 = S.slice(0, 4), a2 = S2.map(s => read(c, play({ seed: s, weeks, ...c, without: DODGES }), weeks)), b2 = S2.map(s => read(c, c.vs ? play({ seed: s, weeks, laws: c.vs, without: DODGES }) : ctl(s, {}, DODGES), weeks)); bare = hits(a2, b2) + '/' + S2.length; } parentPort.postMessage({ key: c.id, on: f(mean(a)), off: f(mean(b)), hit: hits(a, b), bare }); }
    else { const g = kind === 'sweep' ? i : 'rat', T = S.slice(0, 4).map(s => play({ seed: s, weeks, laws: L.bounty(g), world: kind === 'sterile' ? breedable('rat') : data, without: kind === 'nobreed' ? ['breed'] : [] })); const v = ['breed', 'resell', 'gather', 'surrender'].map(k => Math.round(mean(T.map(t => mean(t.weeks.slice(-3).map(w => w.who[k + ':' + g] || 0)))))); parentPort.postMessage({ key: kind === 'sweep' ? g : kind, v }); }
  });
}
