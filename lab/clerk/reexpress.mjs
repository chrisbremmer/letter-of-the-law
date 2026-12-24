// node lab/clerk/reexpress.mjs [--print] [--all] [--held]   check every re-expressed law against the validator, and count what fits and what the engine must have
import fs from 'node:fs'; import { FEATURES, applyChange, changeFromShort, clashes, describe, describeChange, fromShort, needs, upgrade, validateChange, validateReply } from './rules.mjs'; import { WISHES, wishReply } from './wishes.mjs';
const args = process.argv.slice(2), print = args.includes('--print'), file = args.find(a => a[0] !== '-') ?? new URL(args.includes('--held') ? './reexpress-held.txt' : './reexpress.txt', import.meta.url), dir = new URL('../laws/', import.meta.url), text = new Map(), lab = new Map();
const sets = [1, 2, 3, 4, 5, 6, 7, 8].map(i => `dev/dev-${i}`).concat(['held-now/held-1', 'held-now/held-3', 'held-now/held-5']);
for (const i of sets) for (const [f, m] of [['', text], ['.labels', lab]]) for (const l of fs.readFileSync(new URL(`${i}${f}.jsonl`, dir), 'utf8').trim().split('\n')) { const x = JSON.parse(l); m.set(x.id.replace('dev-', ''), x); }
const rows = fs.readFileSync(file, 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const [id, v, short, lost] = l.split('|').map(x => x.trim()); return { id, v, short, lost }; });
const n = {}, bad = [], use = new Map(); let long = 0, laws = 0, routed = 0;
for (const r of rows) {
  n[r.v] = (n[r.v] ?? 0) + 1; const t = text.get(r.id); if (!t) { bad.push(`${r.id}: no such law`); continue; } if (lab.get(r.id).accept.length) bad.push(`${r.id}: version 1 could say this`); let out = '', f = [];
  try {
    if (r.v === 'x') { const w = wishReply(t.text); out = w ? `(refused, with offers: ${w.theme})` : '(refused)'; }
    else if (r.v === 'w') { const w = WISHES.find(w => w.id === r.short), got = wishReply(t.text); if (!w) bad.push(`${r.id}: no theme ${r.short}`); else { f = [...new Set(w.offers.slice(0, 1).flatMap(o => o.rules.flatMap(needs)))]; const v = validateReply({ read: 'wish', offers: w.offers }); if (!v.ok) bad.push(r.id + v.errors); } routed += got?.theme === r.short; out = `(offers: ${r.short}${got?.theme === r.short ? '' : `, but the cue words say ${got?.theme ?? 'nothing'}`})`; }
    else if (r.v === 'c') { const c = changeFromShort(r.short), e = validateChange(c); if (e.length) bad.push(r.id + e); out = describeChange(c, [{ id: 'a', text: 'Nobody may keep a goose', rules: fromShort('ban own goose pen=fine:6') }, { id: 'b', text: 'No fighting', rules: fromShort('ban fight pen=fine:6') }]); }
    else {
      const rules = fromShort(r.short), rep = { read: r.lost ? 'nearest' : 'exact', rules, ...(r.lost && { lost: [r.lost] }) }, v = validateReply(rep); if (!v.ok) bad.push(`${r.id}: ${v.errors}`); if (r.v === '=' && r.lost || r.v === '~' && !r.lost) bad.push(`${r.id}: verdict and loss disagree`);
      const c = clashes(rules); if (c.length) bad.push(`${r.id}: ${c}`); f = [...new Set(rules.flatMap(needs))]; out = rules.map(describe).join(' '); for (const x of rules) { laws++; if (describe({ ...x, pen: undefined, reward: undefined }).split(/\s+/).length > 25) long++; }
    }
  } catch (e) { bad.push(`${r.id}: ${e.message}`); }
  if (r.v !== 'x' && r.v !== 'c') use.set(r.id, f); if (print) console.log(`${r.id} ${r.v} ${t.text.slice(0, 150)}\n      ${out}${r.lost ? ` [lost: ${r.lost}]` : ''}  {${f.join(' ')}}`);
}
const N = rows.length, pc = x => `${x} (${Math.round(1000 * x / N) / 10}%)`, k = v => n[v] ?? 0;
console.log(`${N} laws. whole ${pc(k('='))}, nearest ${pc(k('~'))}, change to the book ${pc(k('c'))}, habit ${pc(k('h'))}, wish with offers ${pc(k('w'))}, refused ${pc(k('x'))}`);
console.log(`a rule or change of their own: ${pc(k('=') + k('~') + k('c'))}; with habits ${pc(k('=') + k('~') + k('c') + k('h'))}; something to enact ${pc(N - k('x'))}`);
console.log(`cue words alone find the right theme for ${routed} of ${k('w')} wishes. Read-backs over 25 words, without the penalty: ${long} of ${laws}`);
// what to build first: at each step, the feature that lets most of these laws run once it and everything before it exist
if (args.includes('--all')) { const seen = new Set(rows.map(r => r.id)); let k = 0; for (const [id, l] of lab) if (!id.startsWith('held') && !seen.has(id) && l.accept.length) { let b = null; for (const a of l.accept) { const f = [...new Set([].concat(a).flatMap(x => needs(upgrade(x))))]; if (!b || f.length < b.length) b = f; } use.set(id, b); k++; } console.log(`plus ${k} dev laws version 1 could already say, each by its least demanding accepted reading`); }
const have = new Set(), left = () => [...use].filter(([, f]) => f.every(x => have.has(x))).length; console.log(`run in today's engine: ${left()} of ${use.size}`); const steps = [];
while (have.size < Object.keys(FEATURES).length) { let best = null, bs = -1; for (const f of Object.keys(FEATURES)) if (!have.has(f)) { have.add(f); const s = left() + 0.01 * [...use].filter(([, x]) => x.includes(f)).length; have.delete(f); if (s > bs) { bs = s; best = f; } } if (![...use.values()].some(x => x.includes(best))) break; have.add(best); steps.push(`${best} ${left()}`); }
console.log(`greedy order, with laws running after each: ${steps.join(', ')}`); console.log(`uses: ${Object.keys(FEATURES).map(f => `${f} ${[...use.values()].filter(x => x.includes(f)).length}`).join(', ')}`);
console.log(bad.length ? `PROBLEMS ${bad.length}\n${bad.join('\n')}` : 'every rule passes the validator'); process.exitCode = bad.length ? 1 : 0;
