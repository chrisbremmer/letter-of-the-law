// node tools/heavy.mjs node lab/economy/hunt/2-2/trace.mjs <outdir> key:seed ...    [weeks=5]    whole log and every event of the animal verbs, one JSON per run
import { writeFileSync } from 'node:fs'; import { town } from './hunt.mjs'; import { TRIALS } from './laws.mjs'; import { Town } from '../../engine.mjs';
const [, , out, ...jobs] = process.argv, BEASTS = ['rat', 'goose', 'hen', 'cat', 'pig'], V = ['surrender', 'import', 'breed', 'gather', 'release', 'gift', 'sell', 'hold', 'lend', 'buy'];
let pass = null; const circle = Town.prototype.circle, prepare = Town.prototype.prepare;                    // watched from outside: who ended up with what
Town.prototype.circle = function (r) { const b = r.friends.map(j => this.R[j].stock.slice()), a = r.stock.slice(); circle.call(this, r); if (pass) r.friends.forEach((j, k) => { for (let g = 1; g < this.NG; g++) { const d = this.R[j].stock[g] - b[k][g]; if (d > 0 && a[g] - r.stock[g] === d) pass.push([this.day, this.names[g], r.id, j, d]); } }); };
Town.prototype.prepare = function (r, m) { const n = this.trace?.length || 0; prepare.call(this, r, m); if (this.trace) { for (let i = n; i < this.trace.length; i++) if (this.trace[i][3] === r.id) this.trace[i].push('before inspection'); if (r.tag) for (const g in r.tag) pass?.push([this.day, 'shown as', r.id, this.names[g], this.names[r.tag[g]], r.stock[g]]); } };
for (const job of jobs) {
  const [key, seed, weeks = 5] = job.split(':'), T = TRIALS.find(t => t.key === key); pass = []; const t = town(+seed, T.laws, T.crisis, +weeks, { trace: (v, g) => V.includes(v) && BEASTS.includes(g) });
  writeFileSync(`${out}/${key}-${seed}.json`, JSON.stringify({ hash: t.hash(), people: t.R.map(r => ({ name: r.name, trade: r.trade, firm: r.firm, honesty: r.honesty, daring: r.daring, wit: r.wit, sums: [...r.sums], money: Math.round(r.money), friends: r.friends, stock: Object.fromEntries(BEASTS.map(b => [b, r.stock[t.names.indexOf(b)]])) })), log: t.log, trace: t.trace, pass, weeks: t.weeks, schemes: [...t.schemes.values()], laws: t.book.laws.map(l => ({ key: l.key, issued: l.issued })) }));
  console.log(key, seed, t.hash(), t.over);
}
