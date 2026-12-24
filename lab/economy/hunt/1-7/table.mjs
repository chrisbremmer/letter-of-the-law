// node lab/economy/hunt/1-7/table.mjs [idpart] : each trial against its own no-law town, seed by seed
import { readFileSync, existsSync } from 'node:fs'; import { TRIALS } from './laws.mjs';
const dir = process.argv[3] || 'tmp/hunt-1-7', S = (process.argv[4] || '701,702,703,704').split(','), rd = f => existsSync(f) ? JSON.parse(readFileSync(f)) : null, base = S.map(s => rd(`${dir}/base-${s}.json`));
for (const [id, text] of TRIALS) {
  if (process.argv[2] && !id.includes(process.argv[2])) continue; const R = S.map(s => rd(`${dir}/${id}-${s}.json`)), ix = S.map((_, i) => i).filter(i => R[i] && base[i]); if (!ix.length) continue;
  console.log(`\n== ${id}: ${text}`); const bad = ix.filter(i => R[i].crash); if (bad.length) { console.log('CRASH', bad.map(i => S[i] + ' ' + R[i].crash.split('\n').slice(0, 2).join(' '))); continue; }
  const show = (k, f) => console.log(' ', k.padEnd(9), ix.map(i => `${Math.round(f(base[i]))}>${Math.round(f(R[i]))}`).join('  ')); for (const k of ['treasury', 'trust', 'tax', 'paid', 'fines', 'hungry', 'rough', 'working']) show(k, x => x[k]); if (ix.some(i => R[i].over)) console.log('  over', ix.map(i => R[i].over || '-').join(' '));
  const keys = [...new Set(ix.flatMap(i => [...Object.keys(R[i].n), ...Object.keys(base[i].n)]))].map(k => { const d = ix.map(i => ((R[i].n[k] || 0) - (base[i].n[k] || 0))), z = ix.map(i => d[i === undefined ? 0 : ix.indexOf(i)] / (15 + (base[i].n[k] || 0) + (R[i].n[k] || 0))); return { k, same: z.every(v => v > 0.12) || z.every(v => v < -0.12), z: Math.abs(z.reduce((a, b) => a + b, 0)), t: ix.map(i => `${Math.round(base[i].n[k] || 0)}>${Math.round(R[i].n[k] || 0)}`).join(' ') }; }).filter(x => x.same).sort((a, b) => b.z - a.z).slice(0, 9);
  for (const x of keys) console.log('   *', x.k.padEnd(18), x.t);
  for (const i of ix) { const r = R[i]; console.log(`  [${S[i]}]`, 'touch', JSON.stringify(r.touch), 'breach', JSON.stringify(r.breach), 'fine', JSON.stringify(r.fine), '\n     permits', r.permits.length, r.permits.slice(0, 5).join('; '), '\n     schemes', r.schemes.join('; '), '\n     causes', Object.entries(r.causes).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => k + ' x' + v).join('; ')); }
}
