// The honest check: the shipped reader on the two writers held back from learning (4 and 8). node check.mjs [learn] [-v]
import { load, grade, tally, HELD, LEARN } from './grade.mjs';
import { read } from './reader.mjs';
const set = process.argv.includes('learn') ? LEARN : HELD, laws = load(set), out = grade(read, laws);
for (const w of set) console.log(w, JSON.stringify(tally(out.filter(o => o.t.w === w))));
console.log('all', JSON.stringify(tally(out)), `always declining would score ${(laws.filter(t => t.dec).length / laws.length * 100).toFixed(1)}%`);
const un = out.filter(o => o.g === 'wrong' || o.g === 'surewrong' || o.g === 'needless'); console.log('unsure or declined, but a fair reading was among the taps:', un.filter(o => o.r.alternatives.some(a => o.t.ok.length && load && tapFair(a, o.t))).length, 'of', un.length);
import { fair as tapFair } from './grade.mjs';
if (process.argv.includes('-v')) for (const o of un) console.log(`${o.t.id} [${o.g} ${o.r.p.toFixed(2)}] ${o.t.text}\n    got ${JSON.stringify(o.r.rules)}\n    want ${JSON.stringify(o.t.ok[0] ?? '-')}`);
