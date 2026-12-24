// node tools/heavy.mjs node lab/economy/hunt/2-8/try.mjs [regex] [weeks=8] [seeds=4] [first=2801]   each law against the same town without it
// A run stops when the town falls, and is compared with the same weeks of the calm town. Writes tmp/hunt-2-8/<law>.json
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs'; import { validate } from '../../laws.mjs'; import { LAWS } from './laws.mjs';
const OUT = new URL('../../../../tmp/hunt-2-8/', import.meta.url), WARM = 2;
export function town(seed, steps, weeks = 8, { without = [], each } = {}) { const t = makeTown(data, { seed, standing, without }); t.run(WARM); for (let w = 0; w < weeks && !t.over; w++) { const s = steps.find(s => s[0] === w); if (s) t.enact(s[1]); if (each) each(t, w); t.run(1); } return t; }
const did = e => e.did ? [e.did.act, e.did.good, e.did.as && 'as ' + e.did.as, e.did.covert && 'quietly'].filter(Boolean).join(' ') : [e.act, e.good].filter(Boolean).join(' ');
const slim = t => { const why = {}, kinds = {}; for (const e of t.log) { kinds[e.kind] = (kinds[e.kind] || 0) + 1; if (e.laws) { const k = did(e) + ' <- ' + e.laws.map(l => l.law).join('+'); why[k] = (why[k] || 0) + 1; } }
  return { weeks: t.weeks.slice(WARM), kinds, why, over: t.over, schemes: [...t.schemes.values()].map(s => ({ act: s.act, good: s.good, by: t.R[s.by].name, day: s.day, n: s.followers.length })) }; };
if (process.argv[1]?.endsWith('try.mjs')) {
  mkdirSync(OUT, { recursive: true }); const re = new RegExp(process.argv[2] || '.'), weeks = +process.argv[3] || 8, n = +process.argv[4] || 4, from = +process.argv[5] || 2801, seeds = Array.from({ length: n }, (_, i) => from + i), mean = a => a.reduce((x, y) => x + y, 0) / a.length, f = x => Math.round(x * 10) / 10;
  const file = new URL(`calm-${from}-${n}-${weeks}.json`, OUT), calm = existsSync(file) ? JSON.parse(readFileSync(file)) : seeds.map(s => slim(town(s, [], weeks))); writeFileSync(file, JSON.stringify(calm));
  for (const c of LAWS.filter(c => re.test(c.id))) {
    console.log('\n## ' + c.id + ' | ' + c.say); const bad = c.steps.flatMap(s => s[1].flatMap(l => validate(l, data))); if (bad.length) { console.log('REFUSED by the validator:', bad.join(', ')); continue; }
    const res = []; for (const s of seeds) try { res.push(slim(town(s, c.steps, weeks))); } catch (e) { console.log('CRASH', s, e.stack.split('\n').slice(0, 3).join(' ').replace(/file:\S*\/lab/g, 'lab')); } if (res.length < n) continue; writeFileSync(new URL(c.id + '.json', OUT), JSON.stringify(res));
    const num = w => ({ ...w.n, WOKEN: w.woken, FINES: w.fines, PAID: w.paid, TAX: w.tax, WORKING: w.working, HOMELESS: w.rough, POOR: w.poor, JAILED: w.jailed, 'wild rat': w.wild.rat, 'wild goose': w.wild.goose, 'home rat': w.stock.rat, 'home bucket': w.stock.bucket, 'price bread': w.price.bread, 'price fish': w.price.fish, MONEY: w.money, RENT: w.rents });
    const pack = ws => { const o = {}; for (const w of ws) for (const [k, v] of Object.entries(num(w))) o[k] = (o[k] || 0) + (v || 0) / ws.length; return o; };
    // one block of numbers for each version of the statute book, so an amendment shows
    c.steps.forEach(([a], i) => { const b = c.steps[i + 1]?.[0] ?? weeks; if (c.steps.length > 5) { if (i) return; } const cut = (r, m) => r.weeks.slice(a, Math.min(c.steps.length > 5 ? weeks : b, m)), idx = res.map((r, j) => j).filter(j => res[j].weeks.length > a); if (!idx.length) return console.log(`weeks ${a}-${b}: no town left`);
      const A = idx.map(j => pack(cut(res[j], 99))), B = idx.map(j => pack(cut(calm[j], res[j].weeks.length))), keys = [...new Set([...A, ...B].flatMap(Object.keys))];
      const rows = keys.map(k => { const x = A.map(o => o[k] || 0), y = B.map(o => o[k] || 0), d = x.map((v, i) => v - y[i]), ma = mean(x), mb = mean(y), same = d.every(v => v > 0) || d.every(v => v < 0); return { k, ma, mb, same, z: Math.abs(ma - mb) / (Math.sqrt(mb + 4) + 0.08 * mb) }; }).filter(r => r.same && r.z > 1).sort((p, q) => q.z - p.z).slice(0, 24);
      console.log(`weeks ${a}-${c.steps.length > 5 ? weeks : b} (${idx.length} towns), per week, law (no law): ` + (rows.map(r => `${r.k} ${f(r.ma)} (${f(r.mb)})`).join('; ') || 'nothing moved on every seed')); });
    const last = (r, k) => Math.round(r.weeks.at(-1)[k]); console.log('trust ' + res.map((r, i) => `${last(r, 'trust')}/${Math.round(calm[i].weeks[r.weeks.length - 1].trust)}`).join(' ') + ' | treasury ' + res.map((r, i) => `${last(r, 'treasury')}/${Math.round(calm[i].weeks[r.weeks.length - 1].treasury)}`).join(' ') + ' | ended ' + res.map(r => r.over ? `${r.over} wk${r.weeks.length}` : '-').join(', '));
    console.log('schemes: ' + res.map(r => r.schemes.map(s => `${s.act} ${s.good || ''} ${s.by} d${s.day}+${s.n}`).join(', ') || 'none').join(' || '));
    const why = {}; for (const r of res) for (const [k, v] of Object.entries(r.why)) (why[k] ||= [0, 0])[0] += v, why[k][1]++; console.log('why (times/seeds): ' + (Object.entries(why).sort((a, b) => b[1][0] - a[1][0]).slice(0, 16).map(([k, v]) => `${k} ${v[0]}/${v[1]}`).join('; ') || 'nothing'));
  }
}
