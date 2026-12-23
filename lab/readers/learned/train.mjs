// Build step. node lab/readers/learned/train.mjs [cv|final]
//   cv    = leave one training writer out at a time (dev-4 and dev-7 are never touched)
//   final = train on the six writers and write weights.mjs
import fs from 'node:fs';
import { load, fair, TRAIN } from './score.mjs';
import { fromShort, sameRule, validateRule } from '../../../proto/compiler/rules.mjs';
import { TESTS } from '../../../proto/compiler/testlaws.mjs';
import { parse, clauses } from './parse.mjs';
import { candidates, readings, vdot, sig } from './model.mjs';
const here = f => new URL(f, import.meta.url);
export function extra() {
  const lib = fs.readFileSync(here('../../../proto/compiler/library.txt'), 'utf8').trim().split('\n').map(l => l.split(' | ')).map(([text, s], i) => ({ id: 'lib' + i, w: 'lib', text, accept: [fromShort(s)], declineOk: false }));
  const t = TESTS.map((t, i) => ({ id: 't' + i, w: 'old', text: t.law, accept: t.gold.filter(g => g !== '-').map(g => fromShort(g)), declineOk: t.declineOk }));
  const own = (fs.readFileSync(here('extra.txt'), 'utf8').trim() + '\n' + fs.readFileSync(here('extra2.txt'), 'utf8').trim() + '\n' + fs.readFileSync(here('extra3.txt'), 'utf8').trim() + '\n' + fs.readFileSync(here('extra4.txt'), 'utf8').trim()).split('\n').map((l, i) => { const [text, g] = l.split(' | '); return { id: 'x' + i, w: 'own' + i % 3, text, accept: g === '-' ? [] : g.split(' || ').map(x => fromShort(x)), declineOk: g === '-' }; });
  const bad = []; for (const l of own) for (const a of l.accept) for (const r of a) { const e = validateRule(r); if (e.length) bad.push(l.text + ' ' + e); }
  if (bad.length) throw Error(bad.join('\n'));
  return [...lib, ...t, ...own];
}
let seed = 7; const rnd = () => (seed = seed * 1103515245 + 12345 & 0x7fffffff) / 0x7fffffff;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cache = new Map();
function examples(law) {                                  // clauses of a law whose right reading is among the candidates
  if (cache.has(law.id)) return cache.get(law.id);
  const ex = [], { whole, parts } = clauses(law.text);
  if (law.accept.length) {
    const c = candidates(parse(whole)); c.forEach(x => x.y = fair(x.rules, law)); if (c.some(x => x.y) && c.some(x => !x.y)) ex.push(c);
    if (parts.length > 1) { let par = null; for (const t of parts.slice(0, 7)) { const p = parse(t, par); if (p.who.length || p.obj.length) par = p; const c = candidates(p); c.forEach(x => x.y = fair(x.rules, law) || law.accept.some(a => a.length > 1 && x.rules.every(r => a.some(w => { try { return sameRule(r, w); } catch { return false; } })))); if (c.some(x => x.y) && c.some(x => !x.y)) ex.push(c); } }
  }
  cache.set(law.id, ex); return ex;
}
export function trainA(laws, { epochs = 14, lr = 0.25, l2 = 0.0015, l2w = 0.012 } = {}) {
  seed = 7; const W = {}, G = {}, E = laws.flatMap(l => examples(l).map(c => ({ c, k: l.w === 'lib' ? 0.6 : 1 })));
  for (let e = 0; e < epochs; e++) for (const { c, k } of shuffle(E.slice())) {
    let mx = -1e9, my = -1e9; const s = c.map(x => { let t = 0; for (const q of x.f) t += W[q] ?? 0; if (t > mx) mx = t; if (x.y && t > my) my = t; return t; });
    let z = 0, zy = 0; s.forEach((t, i) => { z += Math.exp(t - mx); if (c[i].y) zy += Math.exp(t - my); });
    const g = {}; c.forEach((x, i) => { const d = (x.y ? Math.exp(s[i] - my) / zy : 0) - Math.exp(s[i] - mx) / z; if (Math.abs(d) > 1e-4) for (const q of x.f) g[q] = (g[q] ?? 0) + d; });
    for (const q in g) { const w = W[q] ?? 0, h = k * g[q] - (q[0] === 'w' && q[1] === ':' ? l2w : l2) * w; G[q] = (G[q] ?? 0.5) + h * h; W[q] = w + lr * h / Math.sqrt(G[q]); }
  }
  return W;
}
export function trainB(rows, { epochs = 40, lr = 0.15, l2 = 0.004, l2w = 0.05 } = {}) {      // rows: { v, y, k }
  seed = 11; const B = {}, G = {};
  for (let e = 0; e < epochs; e++) for (const { v, y, k } of shuffle(rows.slice())) { const d = (y - sig(vdot(B, v))) * k; for (const q in v) { const w = B[q] ?? 0, h = d * v[q] - (q[0] === 'W' ? l2w : l2) * w; G[q] = (G[q] ?? 0.5) + h * h; B[q] = w + lr * h / Math.sqrt(G[q]); } }
  return B;
}
export const rowsB = (laws, W) => laws.flatMap(l => { const { out } = readings(l.text, W); return out.map(o => ({ v: o.v, y: fair(o.rules, l) ? 1 : 0, k: (l.w === 'lib' ? 0.3 : 1) / Math.sqrt(out.length) })); });
export function fit(laws, opt = {}) {                     // B learns from readings made by an A that has not seen the law
  const ws = [...new Set(laws.map(l => l.w))], rows = [];
  for (const w of ws) { const W = trainA(laws.filter(l => l.w !== w), opt.a); rows.push(...rowsB(laws.filter(l => l.w === w), W)); }
  return { W: trainA(laws, opt.a), B: trainB(rows, opt.b) };
}
export const best = (text, M) => { const { out } = readings(text, M.W); for (const o of out) o.q = sig(vdot(M.B, o.v)); return out.sort((a, b) => b.q - a.q); };
export const util = (rows, t) => { const n = { fair: 0, declined: 0, needless: 0, wrong: 0 }; for (const r of rows) n[r.q < t ? (r.l.declineOk ? 'declined' : 'needless') : r.ok ? 'fair' : 'wrong']++; return n; };
const pack = (W, min) => Object.fromEntries(Object.entries(W).filter(([, v]) => Math.abs(v) >= min).map(([k, v]) => [k, Math.round(v * 100) / 100]));
export const tally = rows => { const n = { fair: 0, declined: 0, needless: 0, wrong: 0, sure: 0, sureWrong: 0 }; for (const { l, r } of rows) { const ok = r.rules.length && fair(r.rules, l); n[r.status === 'decline' ? (l.declineOk ? 'declined' : 'needless') : ok ? 'fair' : 'wrong']++; if (r.status === 'sure') { n.sure++; if (!ok) n.sureWrong++; } } return n; };
export const OFFER = 0.45, SURE = 0.78;                   // chosen on the leave-one-writer-out run below, never on dev-4 or dev-7
if (process.argv[1]?.endsWith('learned/train.mjs')) {
  const { decide } = await import('./reader.mjs');
  const t0 = Date.now(), dev = load(TRAIN), ex = extra(), mode = process.argv[2] ?? 'cv';
  if (mode === 'cv') {
    let cov = 0, readable = 0; const Ms = {}, rows = [];
    for (const l of dev) if (l.accept.length) { readable++; const { whole, parts } = clauses(l.text); if ([whole, ...parts].some(t => candidates(parse(t)).some(c => fair(c.rules, l)))) cov++; }
    console.log(`right reading reachable from a single clause: ${cov}/${readable}`);
    for (const w of TRAIN) { const M = fit([...dev.filter(l => l.w !== w), ...ex]); Ms[w] = [pack(M.W, 0.03), pack(M.B, 0.01)]; }
    for (const [o, s] of [[0.35, 0.6], [0.38, 0.65], [0.42, 0.7], [OFFER, SURE], [0.46, 0.75], [0.5, 0.8]]) console.log(o, s, JSON.stringify(tally(dev.map(l => ({ l, r: decide(l.text, ...Ms[l.w], o, s) })))));
    for (const l of dev) { const r = decide(l.text, ...Ms[l.w], OFFER, SURE), o = r.top; rows.push({ id: l.id, text: l.text, q: r.q, st: r.status, ok: !!(o && fair(o.rules, l)), d: l.declineOk, n: l.accept.length, rules: o?.rules, how: o?.how }); }
    console.log(`readable laws whose best guess is right: ${rows.filter(r => r.ok).length}/${readable}; seconds ${(Date.now() - t0) / 1000 | 0}`);
    fs.writeFileSync(here('../../../tmp/reader-learned/cv.json'), JSON.stringify(rows));
  } else {
    const M = fit([...dev, ...ex]), W = pack(M.W, 0.03), B = pack(M.B, 0.01);
    fs.writeFileSync(here('weights.mjs'), `// Written by train.mjs from ${dev.length} dev laws (writers ${TRAIN.join(', ')}) and ${ex.length} others. Do not edit.\nexport const OFFER = ${OFFER}, SURE = ${SURE};\nexport const A = ${JSON.stringify(W)};\nexport const B = ${JSON.stringify(B)};\n`);
    console.log(`weights: A ${Object.keys(W).length}, B ${Object.keys(B).length}; build ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
}
