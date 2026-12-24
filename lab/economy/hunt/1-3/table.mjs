// node lab/economy/hunt/1-3/table.mjs <out dir> [crisis|none]   means over seeds, only the columns that differ from the untouched-law town; "same" = seeds with a hash identical to a law that touches nothing
import { readFileSync } from 'node:fs'; const [dir, cr = 'none'] = process.argv.slice(2), rows = readFileSync(`${dir}/runs-${cr}.jsonl`, 'utf8').trim().split('\n').map(l => JSON.parse(l)), ids = [...new Set(rows.map(r => r.id))];
const base = Object.fromEntries(rows.filter(r => r.id === 'null-a').map(r => [r.seed, r])), num = Object.keys(base[Object.keys(base)[0]]).filter(k => !['id', 'seed', 'hash', 'over', 'schemes'].includes(k)), mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10;
console.log('null-a means:', num.map(k => k + ' ' + mean(Object.values(base).map(r => r[k]))).join(', '));
for (const id of ids) {
  const R = rows.filter(r => r.id === id), ok = R.filter(r => !r.crash), same = ok.filter(r => r.hash === base[r.seed]?.hash).length; if (R.length > ok.length) console.log(id, 'CRASH', R.find(r => r.crash).crash);
  const diff = num.map(k => { const a = ok.map(r => r[k]), b = ok.map(r => base[r.seed][k]), d = a.map((x, i) => x - b[i]), up = d.filter(x => x > 0).length, dn = d.filter(x => x < 0).length, A = mean(a), B = mean(b); return (up === ok.length || dn === ok.length) && Math.abs(A - B) > 0.12 * Math.max(4, Math.abs(B)) ? `${k} ${B}->${A}` : ''; }).filter(Boolean);
  console.log(`${id} [${ok.length}] same ${same} ${ok.filter(r => r.over).map(r => r.over).join('/')} | ${diff.join(', ')} | ${ok.map(r => r.schemes.filter(s => !/^(gather|sell|make|export|resell)/.test(s)).join(' ') || '-').join(' ; ')}`);
}
