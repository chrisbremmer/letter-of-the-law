// node lab/economy/hunt/2-7/table.mjs [regex] [-v]   compares stored results with the no-law town of the same seed
import { readFileSync, existsSync } from 'node:fs'; import { TRIALS } from './laws.mjs'; import { SEEDS } from './hunt.mjs';
const get = (i, s) => { const f = `tmp/hunt-2-7/${i}-${s}.json`; return existsSync(f) ? JSON.parse(readFileSync(f)) : null; }, re = new RegExp(process.argv[2] || '.'), v = process.argv.includes('-v'), r1 = x => Math.round(x * 10) / 10;
for (const [id, text] of TRIALS.filter(t => re.test(t[0]))) {
  const S = SEEDS.filter(s => get(id, s)); if (!S.length) continue; const A = S.map(s => get(id, s)), B = S.map(s => get('base', s)); console.log(`\n## ${id}: ${text}`); const ok = A.filter(a => !a.crash); for (const a of A) if (a.crash) console.log('CRASH', a.crash); if (ok.length < S.length) continue;
  const same = A.map((a, i) => a.state === B[i].state); if (same.some(x => x)) console.log('IDENTICAL residents on seeds', S.filter((s, i) => same[i]).join());
  if (A.some(a => a.bad.length)) console.log('BAD', A.flatMap(a => a.bad).slice(0, 5));
  const row = (k, f) => console.log(' ', k.padEnd(9), A.map((a, i) => f(a) + ' (' + f(B[i]) + ')').join('  ')); row('over', a => a.over || '-'); row('treasury', a => a.treasury.at(-1)); row('trust', a => a.trust.at(-1)); row('working', a => a.working.at(-1)); row('rough', a => a.rough); row('permits', a => a.permits + '/f' + a.fronts); row('money', a => a.money.join('/'));
  const keys = [...new Set([...A, ...B].flatMap(a => Object.keys(a.n)))], d = keys.map(k => { const a = A.map(x => x.n[k] || 0), b = B.map(x => x.n[k] || 0), up = a.filter((x, i) => x > b[i] * 1.5 + 1).length, dn = a.filter((x, i) => x < b[i] / 1.5 - 1).length; return { k, a, b, w: Math.max(up, dn) }; }).filter(x => x.w >= Math.min(3, S.length));
  console.log('  changed a week:', d.map(x => `${x.k} ${x.a.map(r1).join('/')} (${x.b.map(r1).join('/')})`).join('; ') || 'nothing on 3 seeds');
  const tot = {}; for (const a of A) for (const [k, l] of Object.entries(a.laws)) for (const q in l) if (l[q]) (tot[k + '.' + q] ||= A.map(() => 0))[A.indexOf(a)] = Math.round(l[q]); for (const k in tot) if (/^(l|m|b|d)\./.test(k)) console.log('   ', k, tot[k].join(' '));
  for (const k of new Set(A.flatMap(a => Object.keys(a.fines)))) if (!k.startsWith('theft')) console.log('    caught', k, A.map(a => a.fines[k] ? `${a.fines[k].n}(${a.fines[k].people}p, broke ${a.fines[k].broke})` : 0).join(' '));
  console.log('  schemes:', A.map(a => a.schemes.join(', ') || '-').join('\n           '));
  const c = {}; for (const a of A) for (const [k, n] of Object.entries(a.causes)) (c[k] ||= A.map(() => 0))[A.indexOf(a)] = n; console.log('  causes:', Object.entries(c).sort((x, y) => y[1].reduce((p, q) => p + q) - x[1].reduce((p, q) => p + q)).slice(0, v ? 30 : 9).map(([k, n]) => k + ' ' + n.join('/')).join('; '));
}
