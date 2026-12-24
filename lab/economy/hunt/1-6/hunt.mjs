// node tools/heavy.mjs node lab/economy/hunt/1-6/hunt.mjs [from=0] [to=all] [first seed=601] [seeds=4] [weeks=5]
// Each law against the same seeded town without it. Prints every weekly number that moved the same way on every seed.
import CASES from './laws.mjs'; import { play, WARM } from '../../run.mjs';
const [from = 0, to = CASES.length, s0 = 601, seeds = 4, weeks = 5] = process.argv.slice(2).map(Number), memo = {};
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, r = x => Math.round(x * 10) / 10;
const flat = t => { const o = {}, add = (k, v) => { o[k] = (o[k] || 0) + v / weeks; };
  for (const w of t.weeks.slice(WARM)) { for (const k of ['treasury', 'trust', 'working', 'money', 'poor', 'rough', 'tax', 'paid', 'fines', 'billed', 'rowdy', 'woken', 'rent', 'wage']) add(k, w[k]); for (const [k, v] of Object.entries(w.n)) add('n.' + k, v); for (const [k, v] of Object.entries(w.who)) add('who.' + k, v); for (const k of ['cloth', 'gin', 'grain', 'bread', 'bucket', 'wood']) { add('street.' + k, w.street[k]); add('imports.' + k, w.imports[k]); } for (const [k, v] of Object.entries(w.mood)) add('mood.' + k, v);
    for (const k of Object.keys(w.open)) add('away.' + k, w.open[k].filter(s => s.endsWith('beyond')).length); }
  o['end.treasury'] = t.weeks.at(-1).treasury; return o; };
for (const c of CASES.slice(from, to)) {
  const A = [], B = [], over = [], sch = {}, why = {}, caught = {}; let err = '';
  for (let s = s0; s < s0 + seeds; s++) {
    const key = s + (c.crisis || ''); const b = memo[key] ??= (t => ({ o: flat(t), over: t.over }))(play({ seed: s, weeks, crisis: c.crisis })); let t;
    try { t = play({ seed: s, weeks, crisis: c.crisis, laws: c.laws }); } catch (e) { err += s + ': ' + e.message + ' '; continue; }
    A.push(flat(t)); B.push(b.o); over.push((t.over || '-') + '/' + (b.over || '-'));
    for (const x of t.schemes.values()) { const k = x.act + ':' + x.good; (sch[k] ||= []).push(1 + x.followers.length); }
    for (const e of t.log) { if (e.kind === 'caught') caught[e.act] = (caught[e.act] || 0) + 1; if (['cause', 'discover', 'copy'].includes(e.kind)) { const i = e.laws[0]?.instead, k = `${e.did ? Object.values(e.did).join(' ') : e.act + ' ' + (e.good || e.to || '')} <- ${i ? Object.values(i).filter(Boolean).join(' ') : '?'}`.replace(/[\d.]{4,}/g, '#'); why[k] = (why[k] || 0) + 1; } }
  }
  console.log(`\n## ${c.id}${err ? ' CRASH ' + err : ''}\nover law/none: ${over.join(' ')} | end treasury ${A.map(a => Math.round(a['end.treasury'])).join(' ')} vs ${B.map(a => Math.round(a['end.treasury'])).join(' ')}`);
  const keys = [...new Set([...A, ...B].flatMap(Object.keys))], rows = [];
  for (const k of keys) { const d = A.map((a, i) => (a[k] || 0) - (B[i][k] || 0)); if (!(d.every(x => x > 0) || d.every(x => x < 0))) continue; const on = avg(A.map(a => a[k] || 0)), off = avg(B.map(a => a[k] || 0)), big = Math.abs(on - off) / (Math.abs(off) + 1e-9); const min = /street|wage|mood/.test(k) ? 0.3 : 2; if (big < 0.25 || Math.abs(on - off) < min) continue; rows.push([big > 9 ? 9 : big, `${k} ${r(off)}>${r(on)}`]); }
  rows.sort((a, b) => b[0] - a[0]); console.log(rows.slice(0, 34).map(x => x[1]).join(' | ') || 'NOTHING MOVED');
  console.log('schemes(people per seed):', Object.entries(sch).map(([k, v]) => k + ' ' + v.join(',')).join('; ') || 'none'); console.log('caught:', JSON.stringify(caught));
  console.log('why:', Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => v + 'x ' + k).join('; '));
}
