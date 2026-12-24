// node lab/economy/hunt/2-6/table.mjs <outfile,outfile> [id regex]   what moved the same way on every seed, against the same town without the law
import { readFileSync } from 'node:fs'; import LAWS from './laws.mjs';
const [file, re = '.'] = process.argv.slice(2), D = Object.assign({}, ...file.split(',').map(f => JSON.parse(readFileSync(f)))), avg = a => a.reduce((x, y) => x + y, 0) / a.length, f = x => Math.round(x * 10) / 10;
for (const [id, text, , crisis] of LAWS) {
  if (!new RegExp(re).test(id)) continue; const ks = Object.keys(D).filter(k => k.startsWith(id + '@')), A = ks.map(k => D[k]); if (!A.length) continue;
  console.log(`\n## ${id}: ${text}`); if (A.some(a => a.crash)) { console.log('CRASH', A.map(a => a.crash)); continue; }
  const B = ks.map(k => D['none:' + (crisis || '') + '@' + k.split('@')[1]]), rows = [], g = (x, k) => x.o[k] || 0;
  console.log('over', A.map((a, i) => (a.over || '-') + '/' + (B[i].over || '-')).join(' '), '| treasury', A.map(a => Math.round(a.o['end.treasury'])).join(' '), 'vs', B.map(a => Math.round(a.o['end.treasury'])).join(' '), '| trust', A.map(a => Math.round(a.o['end.trust'])).join(' '), 'vs', B.map(a => Math.round(a.o['end.trust'])).join(' '), '| hungry', A.map(a => g(a, 'n.hungry')).join(' '), 'vs', B.map(a => g(a, 'n.hungry')).join(' '), A.flatMap(a => a.bad).length ? 'BAD ' + A.flatMap(a => a.bad) : '');
  for (const k of new Set([...A, ...B].flatMap(a => Object.keys(a.o)))) { const d = A.map((a, i) => g(a, k) - g(B[i], k)); if (!(d.every(x => x > 0) || d.every(x => x < 0))) continue; const on = avg(A.map(a => g(a, k))), off = avg(B.map(a => g(a, k))), big = Math.min(9, Math.abs(on - off) / (Math.abs(off) + 1e-9)); if (big < 0.25 || Math.abs(on - off) < (/price|wage|mood/.test(k) ? 0.3 : 2)) continue; rows.push([big, `${k} ${f(off)}>${f(on)}`]); }
  rows.sort((a, b) => b[0] - a[0]); console.log(rows.slice(0, 30).map(x => x[1]).join(' | ') || 'NOTHING MOVED');
  const sch = {}, why = {}, c = {}; A.forEach((a, i) => { for (const [k, v] of Object.entries(a.sch)) (sch[k] ||= A.map(() => 0))[i] = v; for (const [k, v] of Object.entries(a.why)) why[k] = (why[k] || 0) + v; for (const [k, v] of Object.entries(a.caught)) c[k] = (c[k] || 0) + v; });
  console.log('schemes', Object.entries(sch).map(([k, v]) => k + ' ' + v.join(',')).join('; ') || 'none', '| caught', JSON.stringify(c)); console.log('why', Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => v + 'x ' + k).join('; '));
}
