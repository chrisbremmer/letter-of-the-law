// Learns the weights from the learning writers, and scores itself leave-one-writer-out. node train.mjs [-v] [--write]
import fs from 'node:fs';
import { packBank, openBank, readings } from './core.mjs';
const buildBank = lines => { const B = openBank(packBank(lines, true)); B.ex.forEach((e, i) => { const [text, , w] = lines[i].split(' | '); e.text = text; e.w = w; }); return B; };
import { load, LEARN, fair, tally } from './grade.mjs';
import { decide } from './decide.mjs';
import { START } from './start.mjs';
import { fromShort } from '../../../proto/compiler/rules.mjs';
import { bankLines } from './bank.mjs';
const rowsFor = (laws, B, w, own) => laws.map(t => { const { out } = readings(t.text, B, w, own ? e => e.w === String(t.w) || e.text === t.text : null); const good = out.map((o, i) => i === out.length - 1 ? t.dec : fair(o.rules, t)); return { t, out, good, reach: good.slice(0, -1).some(Boolean) }; });
function fit(rows, w0, { l2 = +(process.env.L2 ?? 0.02), it = 250, lr = 0.25 } = {}) {
  const w = { ...w0 }, G = {}; const R = rows.map(r => { let y = r.good.map(g => g ? 1 : 0); if (!y.some(Boolean)) { y = y.map(() => 0); y[y.length - 1] = 0.35; } return { X: r.out.map(o => Object.entries(o.f)), y }; });
  for (let e = 0; e < it; e++) { const g = {};
    for (let ri = 0; ri < R.length; ri++) { const { X, y } = R[ri], R0 = rows; const s = X.map(x => x.reduce((a, [k, v]) => a + (w[k] ?? 0) * v, 0)), m = Math.max(...s), ex = s.map(v => Math.exp(v - m)), Z = ex.reduce((a, b) => a + b), P = ex.reduce((a, b, i) => a + b * (y[i] > 0), 0) || 1e-12, wt = Math.max(...y) * (R0[ri]?.t.wt ?? 1); X.forEach((x, i) => { const d = wt * ((y[i] > 0 ? ex[i] / P : 0) - ex[i] / Z); if (Math.abs(d) > 1e-6) for (const [k, v] of x) g[k] = (g[k] ?? 0) + d * v; }); }
    for (const k in g) { const d = g[k] / R.length - l2 * ((w[k] ?? 0) - (START[k] ?? 0)) * (/&|act:/.test(k) ? 1 : 0.3); G[k] = (G[k] ?? 0) * 0.95 + d * d * 0.05; w[k] = (w[k] ?? 0) + lr * d / (Math.sqrt(G[k]) + 0.02) * 0.15; } }
  return w;
}
// The prototype library and its nonsense list also teach, at a lower weight. They are never scored here.
const P = f => fs.readFileSync(new URL('../../../proto/compiler/' + f, import.meta.url), 'utf8').trim().split('\n'), LW = +(process.env.LW ?? 0.3);
const EXTRA = [...P('library.txt').map(l => { const [text, r] = l.split(' | '); return { w: 'x', id: 'lib', text, ok: [fromShort(r)], dec: false, wt: LW }; }), ...P('nonsense.txt').map(text => ({ w: 'x', id: 'non', text, ok: [], dec: true, wt: LW }))].filter(() => LW > 0);
export function learn(laws, B, rounds = 2) { let w = START; laws = [...laws, ...EXTRA]; for (let i = 0; i < rounds; i++) w = fit(rowsFor(laws, B, w, true), w); return w; }
if (import.meta.url.endsWith(process.argv[1]?.split('/').pop())) {
  const v = process.argv.includes('-v'), T0 = Date.now(), B = buildBank(bankLines()), laws = load(LEARN), res = []; let reach = 0, n = 0;
  console.log('bank', B.ex.length, Date.now() - T0, 'ms');
  for (const h of LEARN) { const w = learn(laws.filter(t => t.w !== h), B), mine = rowsFor(laws.filter(t => t.w === h), B, w, true);
    const o = mine.map(r => { const d = decide(r.out); const g = d.status === 'decline' ? (r.t.dec ? 'declined' : 'needless') : fair(d.rules, r.t) ? 'fair' : d.status === 'sure' ? 'surewrong' : 'wrong'; return { t: r.t, r: d, g, reach: r.reach, row: r }; });
    for (const x of o) if (x.t.ok.length) { n++; reach += x.reach; } res.push(...o); console.log(h, JSON.stringify(tally(o))); }
  console.log('all', JSON.stringify(tally(res)), `reachable ${reach}/${n}`, Date.now() - T0, 'ms');
  fs.mkdirSync(new URL('../../../tmp/reader-retrieval/', import.meta.url), { recursive: true });
  fs.writeFileSync(new URL('../../../tmp/reader-retrieval/cv.json', import.meta.url), JSON.stringify(res.map(x => ({ id: x.t.id, g: x.g, p: x.r.p, pd: x.r.pd, dec: x.t.dec, shaky: x.r.shaky, fair: x.r.top.length > 0 && fair(x.r.top, x.t) }))));
  if (v) for (const x of res) if (!/^(fair|declined)$/.test(x.g)) { console.log(`${x.t.id.slice(4)} [${x.g}${x.reach ? '' : x.t.ok.length ? ' UNREACH' : ' D'} p=${x.r.p.toFixed(2)} pd=${x.r.pd.toFixed(2)}] ${x.t.text}\n      got ${JSON.stringify(x.r.top).replace(/"/g, '')}\n      want ${JSON.stringify(x.t.ok[0] ?? '-').replace(/"/g, '')}`); }
  if (process.argv.includes('--write')) { const w = learn(laws, B, 3); fs.writeFileSync(new URL('./weights.mjs', import.meta.url), '// Learned by train.mjs from the learning writers only.\nexport default ' + JSON.stringify(Object.fromEntries(Object.entries(w).filter(([, x]) => Math.abs(x) > 0.004).map(([k, x]) => [k, +x.toFixed(2)]))) + ';\n'); console.log('wrote', Object.keys(w).length); }
}
