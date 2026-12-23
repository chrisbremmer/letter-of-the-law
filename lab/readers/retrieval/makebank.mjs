// Writes bank.txt: the prototype library, the learning writers' laws (with an accepted reading, or "-"), and the hand-written templates. Held-back writers are left out.
import fs from 'node:fs';
import { load, LEARN } from './grade.mjs';
const U = { coin: 'c', pct: '%', item: 'i', hour: 'h', person: 'p' }, OP = { gte: '>=', lte: '<=', gt: '>', lt: '<' };
const iff = l => l.map(c => c.k + (c.obj ? ':' + c.obj : '') + (c.op ? OP[c.op] + c.n : '')).join(',');
const scope = (s, p) => [s.who && `${p}who=${s.who}`, s.at && `${p}at=${s.at}`, s.when?.hours && `${p}h=${s.when.hours.join('-')}`, s.when?.days && `${p}d=${s.when.days}`, s.when?.season && `${p}s=${s.when.season}`, s.when?.weather && `${p}w=${s.when.weather}`, s.if && `${p}if=${iff(s.if)}`].filter(Boolean);
export const short = rs => rs.map(r => [r.do, r.act ?? '-', r.obj, r.amt && `amt=${r.amt.n}${U[r.amt.unit]}${r.amt.per ? '/' + r.amt.per : ''}`, ...scope(r, ''), ...(r.unless ?? []).flatMap(s => scope(s, 'un.')), r.pen && `pen=${r.pen.kind}${r.pen.n ? ':' + r.pen.n : ''}`, r.reward && `rew=${r.reward}`, r.weeks && `exp=${r.weeks}`].filter(Boolean).join(' ')).join('; ');
const clean = s => s.replace(/[|\n]/g, ' ');
const lib = fs.readFileSync(new URL('../../../proto/compiler/library.txt', import.meta.url), 'utf8').trim().split('\n').map(l => l + ' | lib');
const dev = load(LEARN).map(t => `${clean(t.text)} | ${t.dec || !t.ok.length ? '-' : short(t.ok[0])} | ${t.w}`);
fs.writeFileSync(new URL('./bank.txt', import.meta.url), [...lib, ...dev].join('\n') + '\n');
