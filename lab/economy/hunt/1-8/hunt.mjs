// node lab/economy/hunt/1-8/hunt.mjs [regex] [weeks=8] [seeds=4] [first=1801]   each law against the same town without it; writes tmp/hunt-1-8/
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs'; import { validate } from '../../laws.mjs'; import { LAWS } from './laws.mjs';
const OUT = new URL('../../../../tmp/hunt-1-8/', import.meta.url), WARM = 2; mkdirSync(OUT, { recursive: true });
export function town(seed, steps, weeks = 8, without = []) { const t = makeTown(data, { seed, standing, without }); t.run(WARM); for (let w = 0; w < weeks; w++) { const s = steps.find(s => s[0] === w); if (s) t.enact(s[1]); t.run(1); } return t; }
const slim = t => { const kinds = {}, instead = {}; for (const e of t.log) { kinds[e.kind] = (kinds[e.kind] || 0) + 1; if (e.laws) { const k = e.kind + ' ' + (e.did ? [e.did.act, e.did.good, e.did.as && 'as ' + e.did.as, e.did.covert && 'quietly'].filter(Boolean).join(' ') : e.act + ' ' + (e.good || '')) + ' <- ' + e.laws.map(l => l.law).join('+'); instead[k] = (instead[k] || 0) + 1; } }
  return { weeks: t.weeks.slice(WARM), kinds, why: instead, over: t.over, schemes: [...t.schemes.values()].map(s => ({ act: s.act, good: s.good, by: t.R[s.by].name, day: s.day, n: s.followers.length })) }; };
const run = process.argv[1]?.endsWith('hunt.mjs');
if (run) {
  const re = new RegExp(process.argv[2] || '.'), weeks = +process.argv[3] || 8, n = +process.argv[4] || 4, from = +process.argv[5] || 1801, seeds = Array.from({ length: n }, (_, i) => from + i), mean = a => a.reduce((x, y) => x + y, 0) / a.length, f = x => Math.round(x * 10) / 10;
  const calmFile = new URL(`calm-${from}-${n}-${weeks}.json`, OUT), calm = existsSync(calmFile) ? JSON.parse(readFileSync(calmFile)) : seeds.map(s => slim(town(s, [], weeks))); writeFileSync(calmFile, JSON.stringify(calm));
  for (const c of LAWS.filter(c => re.test(c.id))) {
    const bad = c.steps.flatMap(s => s[1].flatMap(l => validate(l, data))); if (bad.length) { console.log('## ' + c.id, 'REFUSED by the validator:', bad.join(', ')); continue; }
    const res = []; let crash; for (const s of seeds) try { res.push(slim(town(s, c.steps, weeks))); } catch (e) { crash = s + ' ' + e.stack.split('\n').slice(0, 3).join(' '); } writeFileSync(new URL(c.id + '.json', OUT), JSON.stringify(res));
    console.log('\n## ' + c.id + ' | ' + c.say); if (crash) { console.log('CRASH', crash); continue; }
    const pack = (r, g) => { const o = {}; for (const w of r.weeks) for (const [k, v] of Object.entries(g(w))) o[k] = (o[k] || 0) + v / r.weeks.length; return o; };
    const num = w => ({ ...w.n, treasury_end: 0, WOKEN: w.woken, FINES: w.fines, PAID: w.paid, TAX: w.tax, WORKING: w.working, ROUGH: w.rough, 'wild rat': w.wild.rat, 'at home rat': w.stock.rat, poor: w.poor, money: w.money, rents: w.rents });
    const A = res.map(r => pack(r, num)), B = calm.map(r => pack(r, num)), keys = [...new Set([...A, ...B].flatMap(Object.keys))];
    const rows = keys.map(k => { const a = A.map(x => x[k] || 0), b = B.map(x => x[k] || 0), d = a.map((x, i) => x - b[i]), up = d.filter(x => x > 0).length, ma = mean(a), mb = mean(b); return { k, ma, mb, same: up === n || d.filter(x => x < 0).length === n, z: Math.abs(ma - mb) / (Math.sqrt(mb + 4) + 0.08 * mb) }; }).filter(r => r.same && r.z > 1.2).sort((a, b) => b.z - a.z).slice(0, 26);
    console.log('per week, law (no law): ' + rows.map(r => `${r.k} ${f(r.ma)} (${f(r.mb)})`).join('; '));
    console.log('trust end ' + res.map((r, i) => f(r.weeks.at(-1).trust) + '/' + f(calm[i].weeks.at(-1).trust)).join(' ') + ' | treasury end ' + res.map((r, i) => Math.round(r.weeks.at(-1).treasury) + '/' + Math.round(calm[i].weeks.at(-1).treasury)).join(' ') + ' | over ' + res.map(r => r.over || '-').join(' '));
    console.log('schemes: ' + res.map(r => r.schemes.map(s => `${s.act} ${s.good || ''} ${s.by} d${s.day}+${s.n}`).join(', ') || 'none').join(' || '));
    const why = {}; for (const r of res) for (const [k, v] of Object.entries(r.why)) (why[k] ||= [0, 0])[0] += v, why[k][1]++; console.log('why (total, seeds): ' + Object.entries(why).sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([k, v]) => `${k} ${v[0]}/${v[1]}`).join('; ') || 'nothing');
  }
}
