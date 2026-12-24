// Loads every labelled law this reader may see, in version 2 words. Never opens lab/laws/held-final. For training and scoring only.
import fs from 'node:fs';
import { changeFromShort, fromShort, upgrade, validateRule } from '../rules.mjs'; import { thin } from './match.mjs';
const at = f => new URL(f, import.meta.url), read = f => fs.readFileSync(at(f), 'utf8'), jl = f => read(f).trim().split('\n').map(l => JSON.parse(l));
const table = f => read(f).split('\n').filter(l => l && l[0] !== '#').map(l => l.split(' | ').map(x => x.trim().replace(/\s*\|$/, '').trim()));
const alt = (s, v) => v === 'c' ? { changes: s.split('||').map(x => changeFromShort(x)) } : { accept: s.split('||').map(x => x.trim()).filter(x => / /.test(x)).map(fromShort), theme: s.split('||').map(x => x.trim()).filter(x => !/^\w+ .*(?:=|\w+$)/.test(x) || !/^(?:ban|require|tax|subsidise|bounty|cap|floor|ration|schedule|license|award|first)\b/.test(x))[0] };
const V2 = new Map(); for (const [f, p] of [['../reexpress.txt', 'dev-'], ['./gold2.txt', 'dev-'], ['../reexpress-held.txt', '']]) for (const [id, v, s = ''] of table(f)) V2.set(p + id, { v, ...(v === 'x' ? {} : v === 'w' ? wish(s) : alt(s, v)) });
function wish(s) { const p = s.split('||').map(x => x.trim()); return { theme: p[0], accept: p.slice(1).map(fromShort) }; }
/** set: 1-8 for the dev writers, 'held-1' and so on, or a file of extra laws. -> [{ w, id, text, v, accept, theme?, changes? }] v is the verdict: = ~ h w c x */
export function load(w) {
  if (typeof w === 'number' || /^held-[135]$/.test(w)) { const f = typeof w === 'number' ? `../../laws/dev/dev-${w}` : `../../laws/held-now/${w}`, L = new Map(jl(`${f}.labels.jsonl`).map(x => [x.id, x]));
    return jl(`${f}.jsonl`).map(t => { const acc = (L.get(t.id).accept ?? []).map(a => [].concat(a).map(upgrade)), g = V2.get(t.id) ?? {}; return { w, id: t.id, text: t.text, v: acc.length ? '=' : g.v ?? 'x', theme: g.theme, changes: g.changes, accept: thin([...acc, ...(g.accept ?? [])]) }; }); }
  return read(EXTRA[w]).split('\n').filter(l => l.includes(' | ') && l[0] !== '#' && !l.startsWith('//')).flatMap((l, i) => {
    const [text, g] = l.split(' | '); if (/\(\w*\|/.test(text) || /\(.*\|/.test(l.slice(0, 40))) return []; const o = { w, id: `${w}-${i + 1}`, text, v: '=', accept: [], changes: undefined };
    for (const s of g.split(' || ').map(x => x.trim())) { if (s === '-' || !s) continue; if (s.startsWith('wish ')) { o.v = 'w'; o.theme = s.slice(5); continue; } if (/^(?:repeal|suspend|amend|exempt) /.test(s)) { (o.changes ??= []).push(changeFromShort(s)); o.v = 'c'; continue; }
      try { const r = fromShort(s.replace(/=\*-(\d)/, '=0-$1').replace(/(\d)-\*/, '$1-6').replace('*-*', '20-6').replace(/\*/g, '2')); for (const x of r) for (const k of ['act', 'obj']) if (x[k] === '-') delete x[k]; if (!r.some(x => validateRule(x).length)) o.accept.push(r); } catch { /* a v1 form v2 has no word for */ } }
    o.accept = thin(o.accept); return o.accept.length || o.changes || o.theme ? [o] : []; });
}
export const EXTRA = { extra: '../../readers/learned/extra.txt', extra2: '../../readers/learned/extra2.txt', extra3: '../../readers/learned/extra3.txt', extra4: '../../readers/learned/extra4.txt', bank: '../../readers/retrieval/bank.txt', own: '../../readers/final/own.txt', own2: '../../readers/final/own2.txt', own3: '../../readers/final/own3.txt', check: '../../readers/final/check.txt', more: './more.txt' };
export const DEV = [1, 2, 3, 4, 5, 6, 7, 8], HELD = ['held-1', 'held-3', 'held-5'];
