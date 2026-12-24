// node tools/heavy.mjs node tests/clerk/doubt.mjs [file ...]   How far the statistical reader can be believed: right and wrong first readings, by how
// sure it says it is, and by whether game/clerk/check.js finds a fault. SURE in clerk.js was chosen from this. The grammar takes no part.
import { read, ready } from '../../game/clerk/offline/index.js';
import { clean, faults, slippery } from '../../game/clerk/check.js';
import { load, right } from './judge.mjs';
import { ctx } from './help.mjs';

ready(); const files = process.argv.slice(2).filter((a) => a[0] !== '-'), show = process.argv.includes('--show'), EDGE = [0, 0.3, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95];
for (const file of files.length ? files : ['everyday.txt', 'lab:held-now', 'lab:dev']) {
  const rows = EDGE.map(() => ({ clean: [0, 0], faulty: [0, 0] })); let n = 0;
  for (const { text, want } of load(file)) {
    const r = read(text, { have: null, book: ctx.book }); if ((!r.rules.length && !r.changes.length) || r.read === 'wish') continue; n++;
    const ok = right({ rules: r.rules, changes: r.changes }, want, ctx.book), f = faults(r, text), good = clean(f) && !r.lost.length && !slippery(text), k = EDGE.findLastIndex((e) => r.conf >= e);
    rows[k][good ? 'clean' : 'faulty'][ok ? 0 : 1]++; if (show && !ok && good && r.conf >= 0.5) console.log(r.conf.toFixed(2), text, JSON.stringify(r.rules));
  }
  console.log(`${file}: ${n} read. sure from: without a fault, right/wrong; with one, right/wrong`); EDGE.forEach((e, k) => console.log(`  ${e.toFixed(2)}  ${rows[k].clean.join('/')}   ${rows[k].faulty.join('/')}`));
}
