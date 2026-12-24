// node lab/economy/hunt/2-2/table.mjs <r.jsonl...> [-k regex]    one block per law, all seeds side by side, against the same town without it
import { readFileSync } from 'node:fs'; import { TRIALS } from './laws.mjs';
const a = process.argv.slice(2), k = a.indexOf('-k'), re = new RegExp(k >= 0 ? a.splice(k, 2)[1] : '.'), R = a.flatMap(f => readFileSync(f, 'utf8').split('\n').filter(Boolean).map(x => JSON.parse(x)));
const none = (c, s) => R.find(r => r.key === 'none' + (c ? '-' + c : '') && r.seed === s), last = x => x.at(-1), sum = x => x.reduce((p, q) => p + q, 0);
for (const T of TRIALS.filter(t => re.test(t.key))) {
  const rs = R.filter(r => r.key === T.key); if (!rs.length) continue; console.log(`\n## ${T.key}: ${T.text}  [expected: ${T.expect}]`);
  for (const r of rs) { if (r.crash) { console.log(r.seed, 'CRASH', r.crash); continue; } const z = none(T.crisis, r.seed), d = {};
    for (const key of new Set([...Object.keys(r.n), ...Object.keys(z.n)])) { const x = r.n[key] || 0, y = z.n[key] || 0; if (Math.abs(x - y) > 0.3 * Math.max(x, y) && Math.abs(x - y) >= (/rat|goose|hen|cat|bucket/.test(key) ? 6 : 25) && !/^(idle|steal:cloth|relabel)/.test(key)) d[key] = `${Math.round(y)}>${Math.round(x)}(${r.who[key] || 0}p)`; }
    console.log(`${r.seed} ${r.over || 'ok'} purse ${last(z.treasury)}>${last(r.treasury)} trust ${last(z.trust)}>${last(r.trust)} hungry ${sum(z.hungry)}>${sum(r.hungry)} work ${last(z.working)}>${last(r.working)} paid ${sum(r.paid)} fines ${sum(z.fines)}>${sum(r.fines)} jail ${r.jailed} | wild rat ${last(z.wild.rat)}>${last(r.wild.rat)} goose ${last(z.wild.goose)}>${last(r.wild.goose)} | home ${['rat', 'goose', 'hen', 'cat'].map(g => g + ' ' + last(z.stock[g]) + '>' + last(r.stock[g])).join(' ')}${r.odd.length ? ' ODD ' + r.odd : ''}`);
    console.log('   ', JSON.stringify(d).replace(/"/g, '')); console.log('    schemes', r.schemes.join(' | '), '|| fined', JSON.stringify(r.fined).replace(/"/g, ''));
    console.log('    cash', Object.entries(r.cash).filter(([, e]) => e[2]).map(([k, e]) => `${k} ${e.join('/')}`).join('; ')); }
}
