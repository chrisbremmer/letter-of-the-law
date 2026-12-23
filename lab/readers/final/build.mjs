// Trains the panel. Nothing here runs in the game. Reads lab/laws/dev and own.txt (plus the library and the two authors' practice laws).
//   node lab/readers/final/build.mjs fold <group>   retrain the two learning readers without that group, save their opinions of it (about 60 s)
//   node lab/readers/final/build.mjs cv             train the weigher on every other group, print the leave-one-group-out table
//   node lab/readers/final/build.mjs write          retrain on everything (after every fold has run) and write weights.mjs and data.mjs
import fs from 'node:fs';
import { fit as fitL, extra } from '../learned/train.mjs';
import { learn as fitR } from '../retrieval/train.mjs';
import { packBank, openBank } from '../retrieval/core.mjs';
import { bankLines } from '../retrieval/bank.mjs';
import { load, fair, WRITERS } from './score.mjs';
import { front, panel, evidence, score } from './combine.mjs';
import { settle } from './settle.mjs';
const TMP = new URL('../../../tmp/reader-fix/folds/', import.meta.url), here = f => new URL(f, import.meta.url);
export const GROUPS = [...WRITERS, 'own', 'own2', 'own3', 'held1', 'held3', 'held5'];
const P = s => front(s).text, cut = (o, k, d) => Object.fromEntries(Object.entries(o).filter(([, v]) => Math.abs(v) >= k).map(([a, v]) => [a, +v.toFixed(d)]));
// rule -> shorthand, with an open value ("*") filled in, for the example bank
const U = { coin: 'c', pct: '%', item: 'i', hour: 'h', person: 'p' }, OP = { gte: '>=', lte: '<=', gt: '>', lt: '<' }, star = (x, d) => x === '*' ? d : x;
const iff = l => l.map(c => c.k + (c.obj ? ':' + c.obj : '') + (c.op ? OP[c.op] + c.n : '')).join(',');
const scope = (s, p) => [s.who && `${p}who=${s.who}`, s.at && `${p}at=${s.at}`, s.when?.hours && `${p}h=${star(s.when.hours[0], 20)}-${star(s.when.hours[1], 6)}`, s.when?.days && `${p}d=${s.when.days}`, s.when?.season && `${p}s=${s.when.season}`, s.when?.weather && `${p}w=${s.when.weather}`, s.if && `${p}if=${iff(s.if)}`].filter(Boolean);
export const short = rs => rs.map(r => [r.do, r.act ?? '-', r.obj, r.amt && `amt=${star(r.amt.n, 5)}${U[r.amt.unit]}${r.amt.per ? '/' + r.amt.per : ''}`, ...scope(r, ''), ...(r.unless ?? []).flatMap(s => scope(s, 'un.')), r.pen && `pen=${r.pen.kind}${r.pen.n ? ':' + r.pen.n : ''}`, r.reward && `rew=${r.reward}`, r.weeks && `exp=${r.weeks}`].filter(Boolean).join(' ')).join('; ');

function base(groups) {
  const laws = groups.flatMap(load).map(t => ({ ...t, text: P(t.text) }));
  const M = fitL([...laws.map(t => ({ ...t, declineOk: t.dec })), ...extra().map(t => ({ ...t, text: P(t.text) }))]);
  const lines = [...bankLines().filter(l => !/\| \d$/.test(l)).map(l => { const i = l.indexOf(' | '); return P(l.slice(0, i)).replace(/\|/g, ' ') + l.slice(i); }), ...laws.map(t => `${t.text.replace(/[|\n]/g, ' ')} | ${t.dec || !t.accept.length ? '-' : short(t.accept[0])} | ${t.w}`)];
  const B = openBank(packBank(lines, true)); B.ex.forEach((e, i) => { const [text, , w] = lines[i].split(' | '); e.text = text; e.w = w; });
  const w = fitR(laws.map(t => ({ w: t.w, id: t.id, text: t.text, ok: t.accept, dec: t.dec })), B, 2);
  return { L: { W: cut(M.W, 0.03, 2), B: cut(M.B, 0.01, 2) }, w: cut(w, 0.004, 2), data: packBank(lines) };
}
const open = m => ({ L: m.L, R: { bank: openBank(m.data), w: m.w } });
export const opinions = (laws, M) => laws.map(t => { const p = panel(t.text, M), cs = evidence(p); return { id: t.id, w: t.w, dec: t.dec, text: t.text, bad: p.bad, cut: p.cut.length, pool: p.cs.some(c => fair(c.rules, t)), cs: cs.map(c => ({ x: c.x, y: fair(c.rules, t) ? 1 : 0, k: c.k, rules: c.rules })) }; });

export const L2 = 0.2;
export function weigh(laws, l2 = L2) {                        // plain logistic regression: how likely is this reading to be fair?
  const rows = laws.flatMap(l => l.cs.map(c => [Object.entries(c.x), c.y])), W = {}, G = {};
  for (let e = 0; e < 400; e++) { const g = {}; for (const [x, y] of rows) { let s = 0; for (const [q, v] of x) s += (W[q] ?? 0) * v; const d = (y - 1 / (1 + Math.exp(-s))) / rows.length; for (const [q, v] of x) g[q] = (g[q] ?? 0) + d * v; }
    for (const q in g) { const h = g[q] - (q === 'bias' ? 0 : l2 * 0.05 * (W[q] ?? 0)); G[q] = (G[q] ?? 0) * 0.95 + h * h * 0.05; W[q] = (W[q] ?? 0) + 0.03 * h / (Math.sqrt(G[q]) + 1e-3); } }
  return W;
}
export function table(out) { const n = { laws: out.length, fair: 0, declined: 0, needless: 0, wrong: 0, surewrong: 0, sure: 0 }; for (const { l, r } of out) { const ok = r.best?.y, g = r.status === 'decline' ? (l.dec ? 'declined' : 'needless') : ok ? 'fair' : r.status === 'sure' ? 'surewrong' : 'wrong'; n[g]++; if (r.status === 'sure') n.sure++; } return { ...n, good: `${((n.fair + n.declined) / out.length * 100).toFixed(1)}%` }; }
export const folds = () => GROUPS.map(g => JSON.parse(fs.readFileSync(new URL(`${g}.json`, TMP), 'utf8')));

if (process.argv[1]?.endsWith('final/build.mjs')) {
  const [mode, h] = process.argv.slice(2), T = Date.now(); fs.mkdirSync(TMP, { recursive: true });
  if (mode === 'fold') { const m = base(GROUPS.filter(g => String(g) !== h)); fs.writeFileSync(new URL(`${h}.json`, TMP), JSON.stringify(opinions(load(h), open(m)))); fs.writeFileSync(new URL(`${h}.model`, TMP), JSON.stringify(m)); }
  if (mode === 'again') for (const g of GROUPS) { const m = JSON.parse(fs.readFileSync(new URL(`${g}.model`, TMP), 'utf8')); fs.writeFileSync(new URL(`${g}.json`, TMP), JSON.stringify(opinions(load(g), open(m)))); }   // front end or evidence changed, readers not retrained
  if (mode === 'cv' || mode === 'again') { const F = folds(), all = F.flatMap((mine, i) => { const W = weigh(F.filter((_, j) => j !== i).flat()); return mine.map(l => ({ l, r: settle(l.cs, c => score(W, c.x), l.cut, l.bad) })); });
    for (const g of GROUPS) console.log(String(g).padEnd(5), JSON.stringify(table(all.filter(o => o.l.w === g)))); console.log('dev  ', JSON.stringify(table(all.filter(o => typeof o.l.w === 'number')))); 
    if (h === '-v') for (const { l, r } of all) { const ok = r.best?.y; if (r.status === 'decline' ? !l.dec : !ok) console.log(`${l.id} [${r.status} ${r.p.toFixed(2)}${l.cs.some(c => c.y) ? ' HAD IT' : l.pool ? ' in pool' : ''}] ${l.text}\n     => ${P(l.text)}\n     got ${r.best ? short(r.best.rules) : '-'}`); } }
  if (mode === 'write') { const m = base(GROUPS), W = cut(weigh(folds().flat()), 0.005, 2), top = `// Written by build.mjs from ${GROUPS.join(', ')}. Do not edit.\n`;
    fs.writeFileSync(here('weights.mjs'), `${top}export const PANEL = ${JSON.stringify(W)};\nexport const LEARNED = ${JSON.stringify(m.L)};\nexport const RETRIEVAL = ${JSON.stringify(m.w)};\n`); fs.writeFileSync(here('data.mjs'), `${top}export default ${JSON.stringify(m.data)};\n`); }
  console.log(mode, h ?? '', ((Date.now() - T) / 1000).toFixed(0), 's');
}
