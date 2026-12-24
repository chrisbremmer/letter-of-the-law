// node tools/heavy.mjs node lab/economy/hunt/1-5/run.mjs <from> <to> [seeds=5] [first=511] [weeks=6]
// Plays each law and the same town without it; writes one JSON line per law and seed to tmp/hunt-1-5/.
import { appendFileSync, mkdirSync } from 'node:fs';
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs'; import { WARM } from '../../run.mjs'; import { TRY } from './laws.mjs';
const [from, to, seeds, first, weeks] = [0, TRY.length, 5, 511, 6].map((d, i) => Number(process.argv[2 + i] ?? d)), dir = new URL('../../../../tmp/hunt-1-5/', import.meta.url); mkdirSync(dir, { recursive: true });
export const read = t => t.weeks.slice(WARM).map(w => { const { n, who, mood, open, ...r } = w; const o = { n, who, mood, open }; for (const k of ['woken', 'rowdy', 'trust', 'treasury', 'fines', 'tax', 'paid', 'working', 'poor', 'starving', 'price', 'imports', 'stock', 'money', 'broke']) o[k] = r[k]; return o; });
/** As play() in run.mjs, but looks at everybody every two hours in the last four weeks. */
export function watch({ seed, laws, weeks = 6, crisis }) {
  const t = makeTown(data, { seed, n: 200, standing }), z = { tired: 0, bored: 0, asleep: new Array(12).fill(0), k: 0 }; t.run(WARM); if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws);
  for (let i = 0; i < weeks * 84; i++) { const h = t.slot; t.stepSlot(); if (i < (weeks - 4) * 84) continue; z.k++; for (const r of t.R) { z.tired += r.fatigue / 200; z.bored += r.bored / 200; if (r.doing === 'sleep') z.asleep[h]++; } }
  t.z = { tired: z.tired / z.k, bored: z.bored / z.k, asleep: z.asleep.map(x => Math.round(x / 28)) }; return t;
}
const memo = {};
for (let i = from; i < Math.min(to, TRY.length); i++) for (let s = first; s < first + seeds; s++) {
  const c = TRY[i], k = (c.crisis || '') + s; let row;
  try {
    const go = laws => { const t = watch({ seed: s, laws, weeks, crisis: c.crisis }), R = t.R; return { over: t.over, w: read(t), ...t.z,
      pubs: t.F.filter(f => f.kind.venue).map(f => ({ own: R[f.purse].name, purse: Math.round(R[f.purse].money), paper: R[f.paper].name, at: t.D.PLACES[f.at].name, open: [...f.open].flatMap((x, h) => x ? [h * 2] : []), staff: f.staff.length })),
      schemes: [...t.schemes.values()].map(x => ({ act: x.act, good: x.good, by: R[x.by].name, day: x.day, n: x.followers.length + 1, laws: x.laws })), kinds: t.log.reduce((a, e) => (a[e.kind] = (a[e.kind] || 0) + 1, a), {}) }; };
    memo[k] ??= go([]); row = { id: c.id, seed: s, on: go(c.laws), off: memo[k] };
  } catch (e) { row = { id: c.id, seed: s, crash: String(e.stack).split('\n').slice(0, 3).join(' | ') }; }
  appendFileSync(new URL(`runs-${first}.jsonl`, dir), JSON.stringify(row) + '\n');
}
