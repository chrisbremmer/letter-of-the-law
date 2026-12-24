// Two small word models and one scorer. Pure arithmetic on weights made by build.mjs.
import { canon, objs } from '../rules.mjs';
import { ACT } from '../words.mjs';
import { fall } from './audit.mjs';
import { gather, generate, features, kindOf, J, uniq } from './offer.mjs';

const STOP = new Set('the a an of and or is are be in on at to for it that this with by as i you your they their he she his her we my our them so'.split(' '));
/** Words, pairs and tags of a hearing, as features for the word models. */
export function wordsOf(H) {
  const f = new Set(), s = H.T.filter(x => !/^[.,;:!?]$/.test(x.w)).map(x => x.s); s.forEach((w, i) => { if (!STOP.has(w)) f.add(w); if (i) f.add(s[i - 1] + ' ' + w); }); f.add('^' + s[0]); f.add('^' + s[0] + ' ' + s[1]);
  for (const t of H.tags) if (t.seg !== 'why') { if (t.weak) continue; f.add(t.k === 'o' ? 'o:' + kindOf(t.v) : t.k + ':' + t.v); if (t.k === 'o') f.add('o:' + t.v); if (t.seg !== 'main' && t.k === 'm') f.add(t.seg + ':' + t.v); if (t.k === 'w') f.add('w'); if (t.k === 'p') f.add('p'); } for (const n of H.nums) { f.add('n:' + n.unit); if (n.cmp) f.add('n:' + n.cmp); if (n.per) f.add('per:' + n.per); } if (H.times.length) f.add('clock'); return [...f];
}
const soft = z => { const m = Math.max(...z), e = z.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };
/** M.words: feature -> [class, weight, ...] with the do classes first, then the act classes. */
export function priorOf(H, M) {
  const f = wordsOf(H).filter(k => M.words.has(k)), z = new Float64Array(M.classes.length), n = 1 / Math.sqrt(Math.max(4, f.length)); for (const k of [...f, '*']) { const w = M.words.get(k); if (w) for (let i = 0; i < w.length; i += 2) z[w[i]] += w[i + 1] * (k === '*' ? 1 : n); }
  const nd = M.nd, D = soft([...z.slice(0, nd)]), A = soft([...z.slice(nd)]), rank = (p, names) => names.map((c, i) => [c, p[i]]).sort((a, b) => b[1] - a[1]).map(x => x[0]), dn = M.classes.slice(0, nd), an = M.classes.slice(nd);
  return { do: Object.fromEntries(dn.map((c, i) => [c, D[i]])), act: Object.fromEntries(an.map((c, i) => [c, A[i]])), dos: rank(D, dn), acts: rank(A, an).slice(0, 5), count: (d, a, k) => M.count.get(`${d} ${a} ${k}`) };
}
const COMMON = new Set('do not that this with from have has are the and for you your they them their there when who what which than then too very just only also must shall should will can may more most such any every all each other own our out into about over under after before because between his her him she its been being was were get got one if so or by on in at of to an as is be it a we i my me us no'.split(' '));
function lay(H, M) { const P = priorOf(H, M), E = gather(H), con = H.T.filter(x => !x.num && x.w.length > 2 && !COMMON.has(x.w)); let k = 0; for (const x of con) { const i = H.T.indexOf(x); if (!H.tags.some(t => t.i <= i && t.j > i)) k++; } E.unk = con.length ? k / con.length : 0; return { P, E }; }
/** Two orders in one breath: cut where a new order begins. */
export function clauses(H) {
  const T = H.T, cut = [0], LAW = /^(?:must|shall|should|may|can|not|no|nobody|never|will|got)$/; for (let i = 2; i < T.length - 2; i++) { const w = T[i].w; if (/^[.;:!?]$/.test(w)) cut.push(i + 1); else if (/^(?:and|but|nor|or|,)$/.test(w) && H.seg[i + 1] !== 'pen' && H.seg[i + 1] !== 'exc' && T.slice(i + 1, i + 5).some((x, k, l) => LAW.test(x.w) && !l.slice(0, k).some(y => /^[.,;]$/.test(y.w))) && (T.slice(cut.at(-1), i).some(x => LAW.test(x.w)) || i - cut.at(-1) > 3 && H.tags.some(t => t.i >= cut.at(-1) && t.j <= i && (t.k === 'a' && !t.weak || t.k === 'm' && t.v === 'reward')))) cut.push(i + 1); }
  const out = []; cut.forEach((a, k) => { const b = cut[k + 1] ?? T.length; if (H.tags.filter(t => t.i >= a && t.j <= b && /[aow]/.test(t.k)).length) out.push([a, b]); }); return out.length > 1 ? out.slice(0, 4) : [];
}
function part(H, [a, b], prev) {                              // the hearing of one clause, with what "it" and "they" stand for taken from the clause before
  const mv = l => l.filter(t => t.i >= a && t.i < b).map(t => ({ ...t, i: t.i - a, j: Math.min(t.j, b) - a })), G = { text: H.text, T: H.T.slice(a, b), tags: mv(H.tags), nums: mv(H.nums), times: mv(H.times), seg: H.seg.slice(a, b), odd: [], whole: H.T.slice(a, b).map(x => x.w).join(' ') };
  if (prev) { const has = k => G.tags.some(t => t.k === k && !t.weak), lead = /^(?:they|he|she|it|them|must|shall|may|never|not|if|and|do)\b|\b(?:it|them|they|he|one)\b/.test(G.whole); for (const k of ['o', 'w']) if (!has(k) && (lead || k === 'o' && !G.tags.some(t => t.k === 'a'))) { const l = prev.tags.filter(t => t.k === k && !t.weak && t.seg !== 'exc').slice(0, 1); G.tags.push(...l.map(t => ({ ...t, i: 0, j: 1, seg: 'main' }))); } } return G;
}
export function weigh(H, M, R) {
  const { P, E } = lay(H, M), cs = generate(E, P); if (R) { const parts = clauses(H), tops = []; let prev = null; for (const p of parts) { const G = part(H, p, prev), L = lay(G, M), c = (L.E.light = true) && rank(generate(L.E, L.P).filter(c => c.rules && c.src !== 'lever' && c.src !== 'wish').map(c => (c.x = features(c, L.E, L.P), c)), R).slice(0, 3); if (c.length) { tops.push(c); prev = G; } }
    const seen = new Set(cs.map(c => J(c.rules ?? 0))); for (const l of tops) for (const c of l) if (!seen.has(J(c.rules))) { seen.add(J(c.rules)); cs.push({ rules: c.rules, src: 'part', use: c.use, guess: c.guess }); }
    if (tops.length > 1) for (let i = 0; i < tops.length; i++) for (let j = i + 1; j < tops.length; j++) for (const a of tops[i]) for (const b of tops[j]) join([a, b], tops.length); if (tops.length > 2) join(tops.map(l => l[0]), tops.length);
    function join(l, n) { const rules = uniqRules(l.flatMap(c => c.rules)); if (rules.length < 2 || rules.length > 4 || seen.has(J(rules))) return; seen.add(J(rules)); const x = Object.create(null); for (const c of l) for (const k in c.x) x[k] = (x[k] ?? 0) + c.x[k] / l.length; x['S:join'] = 1; x['jleft'] = n - l.length; x['jp'] = l.reduce((a, c) => a + Math.log(c.p + .01), 0); x['jsame'] = new Set(rules.map(r => r.do + r.act)).size < rules.length ? 1 : 0; cs.push({ rules, src: 'join', x }); } }
  for (const c of cs) c.x ??= features(c, E, P); cs.unk = E.unk; return { E, P, cs };
}
const uniqRules = l => { const s = new Set(); return l.filter(r => { const k = J(r); if (s.has(k)) return false; s.add(k); return true; }); };
export const total = (R, x) => { let s = 0; for (const k in x) { const w = R[k]; if (w !== undefined) s += w * x[k]; } return s; };
export function rank(cs, R) { const z = cs.map(c => total(R, c.x)); if (!z.length) return cs; const p = soft(z); let s = 0; cs.forEach((c, i) => { c.p = p[i] * (c.a ? fall(c.a) : 1); s += c.p; c.z = z[i]; }); if (s > 0) for (const c of cs) c.p /= s; return cs.sort((a, b) => b.p - a.p); }

const CAN = new WeakMap(), can = r => { let c = CAN.get(r); if (!c) { const q = canon(r), s = { ...q }; delete s.amt; delete s.pen; delete s.weeks; CAN.set(r, c = { q, strip: J(s), core: `${q.do === 'ration' ? 'cap' : q.do} ${q.act ?? '-'} ${[].concat(q.obj ?? '-').join()}` }); } return c; }, core = r => can(r).core, FAM = { ration: 'cap', floor: 'require', bounty: 'subsidise' };
/** How much of a second offer is worth, beside one already made: 0 the same law again, 1 a different idea. */
export function fresh(a, b, K) {
  if (a.changes || b.changes) return a.changes && b.changes ? 0 : 1; const x = a.rules, y = b.rules; if (x.length !== y.length) return x.some(r => y.some(q => core(r) === core(q))) ? K.part : 1; let same = 0; x.forEach((r, i) => { if (core(r) === core(y[i])) same++; });
  if (same < x.length) { const r = can(x[0]).q, q = can(y[0]).q; return r.act === q.act && J(r.obj) === J(q.obj) && (FAM[r.do] ?? r.do) === (FAM[q.do] ?? q.do) ? K.fam : r.act === q.act && r.do === q.do ? K.obj : 1; }
  if (x.every((r, i) => can(r).strip === can(y[i]).strip)) { const m = can(x[0]).q.amt, n = can(y[0]).q.amt; return m && n && (m.unit !== n.unit || m.of !== n.of) ? K.fig : 0; } return K.scope;
}
export const KEEP = { part: .5, fam: .8, obj: .7, fig: .5, scope: .45, own: 2, unk: .34, sure: .9 };
/** The three best, no two alike. When the clerk is out of his depth the third is the player's own words, kept as a habit. */
export function pick(cs, n = 3, K = KEEP) { const out = []; const pool = cs.slice(0, 80); while (out.length < n) { let b = null, bs = 0; for (const c of pool) { if (c.p <= bs) break; if (out.includes(c)) continue; let s = c.p; for (const o of out) s *= fresh(c, o, K); if (s > bs) { bs = s; b = c; } } if (!b) break; out.push(b); }
  if (out.length === n && K.own > 0 && !out.some(c => c.rules?.[0].act === 'custom')) { const h = cs.find(c => c.rules?.length === 1 && c.rules[0].act === 'custom' && c.src === 'habit'); if (h && (out[n - 1].p < K.own * (h.p + .02) || cs.unk >= K.unk && out[0].p < K.sure)) out[n - 1] = h; } return out; }
export { uniq, objs, ACT };
