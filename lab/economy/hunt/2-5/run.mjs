// node tools/heavy.mjs node lab/economy/hunt/2-5/run.mjs <from> <to> [seeds=4] [first=2501] [weeks=6]
// Each law and the same town without it. One JSON line per law and seed goes to tmp/hunt-2-5/. The engine is only watched, never changed.
import { appendFileSync, mkdirSync } from 'node:fs';
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs'; import { TRY } from './laws.mjs';
const [from, to, seeds, first, weeks] = [0, TRY.length, 4, 2501, 6].map((d, i) => Number(process.argv[2 + i] ?? d) || (i ? d : 0)), dir = new URL('../../../../tmp/hunt-2-5/', import.meta.url); mkdirSync(dir, { recursive: true });
const IN = new Set(['sleep', 'idle', 'home', 'make', 'jail']), LATE = new Set([10, 11, 0, 1, 2]);
export function watch({ seed, laws, weeks = 6, crisis }) {
  const t = makeTown(data, { seed, n: 200, standing }); t.run(2); if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws);
  const z = t.z = { out: Array(12).fill(0), asleep: Array(12).fill(0), pub: Array(12).fill(0), tired: 0, bored: 0, caught: {}, fines: new Map(), nightOut: 0, slots: 0, noisy: Array(12).fill(0), noisyNoPub: 0 };
  const p0 = t.punish; t.punish = function (r, p, g, a, verb) { const m = p.money, o = p0.call(this, r, p, g, a, verb), l = this.book.laws[a.main]; if (l && l.i >= this.book.base) { const k = verb + ':' + r.trade; (z.caught[k] ||= [0, 0])[0]++; z.caught[k][1] += Math.round(m - p.money); z.fines.set(p.id, (z.fines.get(p.id) || 0) + m - p.money); } return o; };
  const op = t.openShops; t.openShops = function (h) { const o = op.call(this, h); if (z.on) for (let p = 0; p < 3; p++) if (this.noisy[p]) { z.noisy[h]++; if (!this.F.some(f => f.open[h] && f.kind.loud && f.at === p)) z.noisyNoPub++; } return o; };
  for (let i = 0; i < weeks * 84; i++) { const h = t.slot; z.on = i >= (weeks - 4) * 84; t.stepSlot(); if (!z.on) continue; z.slots++; for (const r of t.R) { z.tired += r.fatigue / 200; z.bored += r.bored / 200; if (r.doing === 'sleep') z.asleep[h]++; if (!IN.has(r.doing)) { z.out[h]++; if (LATE.has(h)) z.nightOut++; } if (r.doing === 'visit') z.pub[h]++; } }
  return t;
}
const pick = t => { const z = t.z, d = z.slots / 12, w = t.weeks.slice(-4), av = f => w.reduce((s, x) => s + f(x), 0) / 4, n = {}, r1 = x => Math.round(x * 100) / 100; for (const x of w) for (const [k, v] of Object.entries(x.n)) n[k] = r1((n[k] || 0) + v / 4); const F = [...z.fines.entries()].sort((a, b) => b[1] - a[1]);
  return { over: t.over, n, m: { woken: av(x => x.woken), wokenPer100: 100 * av(x => x.woken) / Math.max(1, av(x => x.n.sleep || 0)), rowdy: av(x => x.rowdy), nightOut: z.nightOut / d, tired: z.tired / z.slots, bored: z.bored / z.slots, noisyNoPub: z.noisyNoPub / d * 7, trust: w.at(-1).trust, treasury: w.at(-1).treasury, working: av(x => x.working), hungry: av(x => x.n.hungry || 0), poor: av(x => x.poor), fines: av(x => x.fines), tax: av(x => x.tax), paid: av(x => x.paid), jailed: av(x => x.jailed), ale: av(x => x.price.ale), importsGin: av(x => x.imports.gin), wage: av(x => x.wage), rats: 0 },
    pub: z.pub.map(x => Math.round(x / d)), out: z.out.map(x => Math.round(x / d)), asleep: z.asleep.map(x => Math.round(x / d)), noisy: z.noisy.map(x => r1(x / d)), mood: w.reduce((o, x) => { for (const [k, v] of Object.entries(x.mood)) o[k] = r1((o[k] || 0) + v / 4); return o; }, {}),
    caught: z.caught, fined: F.length, top: F.slice(0, 3).map(([i, m]) => `${t.R[i].name} (${t.R[i].trade}) ${Math.round(m)}`), pubs: t.F.filter(f => f.kind.venue).map(f => `${[...f.open].flatMap((x, h) => x ? [h * 2] : []).join(',')}@${t.D.PLACES[f.at].name} ${t.R[f.purse].name}${f.paper !== f.purse ? ' as ' + t.R[f.paper].name : ''} ${Math.round(t.R[f.purse].money)}d`), smith: w.at(-1).open.smithy,
    schemes: [...t.schemes.values()].map(x => ({ act: x.act, good: x.good, by: t.R[x.by].name, day: x.day, n: x.followers.length + 1 })) }; };
const memo = {};
if (process.argv[1].endsWith('2-5/run.mjs')) for (let i = from; i < Math.min(to, TRY.length); i++) for (let s = first; s < first + seeds; s++) {
  const c = TRY[i], k = (c.crisis || '') + s; let row;
  try { memo[k] ??= pick(watch({ seed: s, laws: [], weeks, crisis: c.crisis })); row = { id: c.id, seed: s, on: pick(watch({ seed: s, laws: c.laws, weeks, crisis: c.crisis })), off: memo[k] }; }
  catch (e) { row = { id: c.id, seed: s, crash: String(e.stack).split('\n').slice(0, 3).join(' | ') }; }
  appendFileSync(new URL(`runs-${first}.jsonl`, dir), JSON.stringify(row) + '\n');
}
