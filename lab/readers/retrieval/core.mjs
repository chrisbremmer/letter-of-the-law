// Finds candidate laws for a text and lists the evidence for and against each. The weights that turn evidence into odds are learned offline (train.mjs).
import { fromShort, validateRule, canon, V } from '../../../proto/compiler/rules.mjs';
import { parseClause, clauses } from './parse.mjs';

const PET = /^(cat|dog|gull|pig|chicken|goat|horse|animal|rat)$/, CRIME = { smuggler: 'smuggle', thief: 'steal', beggar: 'beg' };
const uniq = a => [...new Set(a)];

// ---- the library of examples
export function packBank(lines, keepAll) {                                       // at build time: features only, no text, so the page does no parsing to get ready
  const dict = new Map(), rows = new Map(), feats = lines.map(l => parseClause(clauses(l.split(' | ')[0]).sents.join(' , ')).feats), df = {}; for (const f of feats) for (const k in f) df[k] = (df[k] ?? 0) + 1;
  lines.forEach((l, i) => { const [, r] = l.split(' | '), f = feats[i], ids = Object.keys(f).filter(k => df[k] > 1 || !k.includes('_')).map(k => { if (!dict.has(k)) dict.set(k, dict.size); return dict.get(k) * 10 + Math.min(9, Math.round(f[k] * 9)); }).sort((a, b) => a - b); let p = 0; const line = ids.map(x => { const d = x - p; p = x; return d.toString(36); }).join(' ') + '|' + r; rows.set(keepAll ? line + '|' + i : line, 1); });
  return { n: lines.length, keys: [...dict.keys()].join(' '), df: [...dict.keys()].map(k => df[k]).join(' '), rows: [...rows.keys()].join('\n') };
}
export function openBank(d) {
  const keys = d.keys.split(' '), df = {}; d.df.split(' ').forEach((n, i) => { df[keys[i]] = +n; }); const N = d.n, idf = k => Math.log((N + 1) / ((df[k] ?? 0) + 0.5)), w = keys.map(idf), inv = new Map(), L = keys.map(k => { const l = []; inv.set(k, l); return l; }), memo = new Map();
  const ex = d.rows.split('\n').map((l, i) => { const [f, r] = l.split('|'); let p = 0, len = 0; for (const t of f ? f.split(' ') : []) { p += parseInt(t, 36); const k = Math.floor(p / 10), v = p % 10 / 9 * w[k]; len += v * v; L[k].push(i, v); } let rules = memo.get(r); if (!rules) memo.set(r, rules = r === '-' ? [] : fromShort(r)); return { rules, len: Math.sqrt(len) || 1 }; });
  return { ex, idf, inv };
}
export function search(B, f, skip, n = 30) {
  const sc = new Float32Array(B.ex.length); let len = 0;
  for (const k in f) { const v = f[k] * B.idf(k); len += v * v; const l = B.inv.get(k); if (l) for (let j = 0; j < l.length; j += 2) sc[l[j]] += v * l[j + 1]; }
  len = Math.sqrt(len) || 1; const out = [];
  for (let i = 0; i < sc.length; i++) if (sc[i] > 0) { const e = B.ex[i]; if (skip && skip(e)) continue; const s = sc[i] / (len * e.len); if (out.length < n || s > out.at(-1)[0]) { let j = out.length; while (j && out[j - 1][0] < s) j--; out.splice(j, 0, [s, e]); if (out.length > n) out.pop(); } }
  return out;
}

// ---- which kind of law the cue words point to, 0 to 1
function force(p) {
  const f = {}, up = (d, v) => { if (v > (f[d] ?? 0)) f[d] = v; }, c = p.cue, u = x => p.amts.some(a => a.unit === x), money = u('coin') || u('pct'), any = p.amts.length > 0, act = v => p.acts.some(a => a.v === v), s = p.s;
  if (p.lic) up('license', 1);
  if (c.RATION) up('ration', 1);
  if (c.TAX || c.FEE) up('tax', any ? 1 : 0.5);
  if (any && p.cx) { up('cap', 1); if (u('item') && p.amts.some(a => a.per)) up('ration', 0.8); }
  if (any && p.mn) { up('floor', 1); if (!money) up('require', 0.8); }
  if (u('item') && !p.cx && !p.mn) { if (p.amts.some(a => a.per) && !p.must) up('ration', 0.6); up('cap', 0.3); if (c.GET || c.FREE || p.town) up('subsidise', 1); }
  if (money) {
    if (c.BOUNTY || /AMTC (?:for|to) (?:each|every|any|anyone|whoever|the|a) /.test(s) || /\b(?:for|to) (?:each|every|any)\b.*AMTC/.test(s) && !c.TAX) up('bounty', 1);
    if (/\b(whoever|who|anyone|children|person)\b.*(?:\$?get|gets|receive|receives|be paid|is paid|earns?)\b.*AMTC/.test(s) || /\bbrings?\b.*\b(gets?|receives?)\b/.test(s)) up('bounty', 0.9);
    if (c.GET || c.SUB || p.town || c.FREE) up('subsidise', 0.8); if (/^\W*pay\b/.test(s)) { up('subsidise', 0.6); up('bounty', 0.6); }
    if (c.PAY && !p.town && !p.neg) up('tax', 0.7); if (act('sell') && !p.cx && !p.mn && !c.TAX) up('cap', 0.8); if (act('sell') && !p.neg && /\bcosts?\b/.test(s)) up('tax', 0.3); if (act('hire') && !p.cx) up('floor', 0.7); if (p.must && act('give')) up('require', 0.8);
  }
  if (!money && (c.GET || c.FREE || c.SUB) && !p.neg) up('subsidise', 0.8); if (c.FREE && !p.neg) up('cap', 0.5);
  if (p.only && p.when) up('schedule', 0.9); if (p.when && act('open') && !p.neg && !p.closing) up('schedule', 0.9);
  if (!any || p.amts.every(a => a.unit === 'hour' || a.unit === 'item') && !p.cx && !p.mn) { if (p.neg) up('ban', 1); if (p.closing) up('ban', 0.9); if (p.only) up('ban', 0.8); }
  if (p.exempt) up('ban', 0.5); if (p.pen) up('ban', p.must ? 0.5 : 0.9); if (p.who.some(w => CRIME[w.v])) up('ban', 0.6);
  if (p.must && !p.neg) up('require', p.cx || p.mn || c.TAX || money ? 0.4 : 1);
  if (!p.must && !p.neg && !any && !p.closing && !p.lic) up('require', 0.5);
  return f;
}
// Verbs the text means without saying.
function implied(p, d) {
  const o = [], s = p.s, ob = p.obj.map(x => x.v), at = p.at.map(x => x.v), money = p.amts.some(a => a.unit === 'coin' || a.unit === 'pct');
  if (p.outside && !at.some(a => a !== 'home' && a !== 'street')) o.push(['leave', { at: ['home'], nowhat: 1 }]);
  if (p.keptin && (d === 'ban' || d === 'require')) { if (ob.some(x => PET.test(x))) o.push(['own', { conf: ['home'] }]); else if (ob.length) o.push([ob.includes('weapon') || ob.includes('tool') ? 'carry' : 'own', { asban: 1 }]); }
  if (ob.length && at.length && d === 'require') o.push([ob.includes('rubbish') ? 'dump' : 'own', { conf: at }]);
  if (d === 'require' && /\b(wages?|paid|pay|hire)\b/.test(s) && !money) o.push(['hire', { floor1: 1 }]);
  if (ob.includes('fish') && p.amts.some(a => a.unit === 'pct')) o.push(['fish', { noat: 1 }]);
  for (const w of p.who) if (d === 'subsidise' && ob.some(x => PET.test(x))) o.push(['own', { asreq: 1 }]);
  if (p.fixed && d === 'cap' && ob.length) o.push(['sell', { fix: 1 }]);
  if (p.acts.some(x => x.v === 'sell') && p.who.some(w => w.prep === 'to')) o.push(['buy', { to: 1 }]);
  if (/\bboats?\b/.test(s) && /\blamp|lantern\b/.test(s)) o.push(['light']);
  if (ob.some(x => PET.test(x)) && p.acts.some(x => x.v === 'enter') && at.length) o.push(d === 'ban' ? ['own', { asban: 1 }] : ['own']);
  if (p.at.some(x => x.v === 'school') && !p.neg) o.push(['attend']);
  if (p.acts.some(x => x.v === 'hire') && has1(p, 'child')) o.push(['work']);
  if (p.cue.PAY && money && (d === 'tax' || d === 'require')) o.push(['give', { asreqn: 1, noobj: 1 }]);
  if (d === 'tax') o.push(['earn', { noobj: 1 }]);
  if (p.roam) o.push(ob.length ? ['own', at.length ? {} : { at: ['street'] }] : ['loiter']);
  for (const w of p.who) if (CRIME[w.v]) o.push([CRIME[w.v], { nowho: 1 }]);
  if (ob.some(x => PET.test(x)) && at.length) o.push(['own']);
  if (ob.includes('boat')) { if (p.when?.weather || /\b(leave|depart|sail|go out)\b/.test(s)) o.push(['leave', { at: ['harbour'], noobj: 1 }]); if (/\b(back|return|in the harbour|dock)\b/.test(s)) o.push(['moor']); if (d === 'tax') o.push(['moor']); }
  if (!ob.length && at.length) { if (d === 'ban' || d === 'tax' || d === 'license') o.push(['enter']); if (d === 'require') o.push(['attend']); if (d === 'schedule' || p.closing) o.push(['open']); }
  if (/\b(home|house)\b/.test(s) && p.when && !p.neg && d === 'require') o.push(['attend', { at: ['home'] }]);
  if (d === 'tax' && !ob.length && !at.length) o.push(['earn']);
  for (const x of ob) {
    if (d === 'bounty') o.push([PET.test(x) ? 'kill' : /house|shop|boat/.test(x) ? 'build' : 'make']);
    if (d === 'cap' || d === 'floor' || d === 'tax') o.push([money ? (x === 'house' ? (d === 'tax' ? 'own' : 'rent') : PET.test(x) || x === 'hat' ? 'own' : 'sell') : 'own'], ['buy']);
    if (d === 'ban') o.push(/^(ale|wine|milk)$/.test(x) ? ['drink'] : x === 'weapon' ? ['carry'] : ['own'], ['sell']); if (d === 'require') o.push(x === 'hat' ? ['wear'] : x === 'lamp' || x === 'candle' ? ['light'] : x === 'rat' ? ['kill'] : ['own']);
    if (d === 'subsidise') o.push(['buy']); if (d === 'license') o.push(['own']); if (/lamp|candle/.test(x)) o.push(['light']);
  }
  if (/\b(wages?|paid|pay)\b/.test(s) && p.who.some(w => w.v === 'worker' || w.v === 'employer')) o.push(['hire']);
  if (d === 'cap' && p.amts.some(a => a.unit === 'person')) o.push(['gather']);
  if (d === 'subsidise' && !ob.length) o.push([null]); if (d === 'subsidise' || d === 'ration') o.push([null]);
  return o;
}
const NOOBJ = new Set('noise gamble gather enter leave loiter beg marry fight gossip sleep attend earn pray petition music insult hire fire report work teach evict steal smuggle moor light open'.split(' '));
const groupOf = (p, list, i0) => {                                        // things joined by "and", "or" or a comma belong together
  const g = [list[i0]]; for (let i = i0 + 1; i < list.length; i++) { const mid = p.tk.slice(list[i - 1].i + 1, list[i].i).map(t => t.w).filter(w => !/^(the|a|an|any|loud|in|at|of|for|to|not|all|on|worker|plays?|or)$/.test(w)); if (mid.length <= 2 && mid.every(w => /^(and|or|nor|,)$/.test(w)) && (mid.length || list === p.acts && /ing$/.test(p.tk[list[i].i].w) && /ing$/.test(p.tk[list[i - 1].i].w) || list[i].i === list[i - 1].i)) g.push(list[i]); else break; } return g; };

const has1 = (p, v) => p.who.some(w => w.v === v);
const og0 = (a, p) => p.if?.find(c => c.k === 'owns' && c.obj) && /^(give|sell|own|lend)$/.test(a) ? p.if.find(c => c.k === 'owns').obj : a === 'make' ? (p.who.some(w => w.v === 'baker') ? 'bread' : p.who.some(w => w.v === 'miller') ? 'flour' : null) : a === 'drink' && p.amts.some(x => x.unit === 'item') ? 'ale' : a === 'build' && p.at.length ? 'house' : null;
export function candidates(p, near) {
  const F = p.force = force(p), direct = p.acts, plans = new Map();
  const plan = (d, a, x = {}, src, sim = 0) => { const k = `${d}|${a}|${x.at ?? ''}|${x.nowho ?? ''}${x.noat ?? ''}${x.noobj ?? ''}|${x.obj ?? ''}|${x.conf ?? ''}${x.asban ?? ''}${x.floor1 ? 'f' : ''}${x.fix ? 'x' : ''}${x.asreq ? 'r' : ''}${x.asreqn ? 'n' : ''}${x.to ? 't' : ''}`; const q = plans.get(k); if (q) { q.sim = Math.max(q.sim, sim); if (src > q.src) q.src = src; } else plans.set(k, { d, a, x, src, sim }); };
  for (const d in F) if (F[d] >= 0.3) { for (const a of direct) plan(d, a.v, {}, a.weak ? 0.6 : a.noun ? 0.8 : 1); for (const [a, x] of implied(p, d)) plan(d, a, x, 0.5); }
  const has = (l, v) => l.some(x => x.v === v);
  for (const [sim, e] of near.slice(0, 14)) for (const r of e.rules.slice(0, 2)) {
    const x = {}; if (r.at && !r.at.some(a => has(p.at, a)) && !p.at.length) { if (r.act === 'leave' || r.act === 'attend' && r.at[0] === 'home' ) x.at = r.at; } if (!r.at && p.at.length && sim > 0.25) x.noat = 1; if (!r.who && p.who.length && sim > 0.35) x.nowho = 1;
    if (!r.obj && p.obj.length && r.act && !NOOBJ.has(r.act)) x.noobj = 1; if (r.obj === 'goods' && !p.obj.length) x.obj = 'goods';
    plan(r.do, r.act ?? null, x, 0.3, sim);
  }
  const out = [], seen = new Set();
  const subj = p.who.filter(w => !w.prep && w.v !== 'everyone'), other = p.who.filter(w => w.prep && w.v !== 'everyone'), all = p.who.filter(w => w.v !== 'everyone');
  const simBy = {}, simDo = {}; let simDec = 0;
  for (const [s, e] of near) { if (!e.rules.length) simDec = Math.max(simDec, s); for (const r of e.rules) { const k = `${r.do}|${r.act ?? null}`; simBy[k] = Math.max(simBy[k] ?? 0, s); simDo[r.do] = Math.max(simDo[r.do] ?? 0, s); } }
  p.simDec = simDec; p.simTop = near[0]?.[0] ?? 0; p.simLaw = near.find(n => n[1].rules.length)?.[0] ?? 0;
  for (const { d, a, x, src } of plans.values()) {
    // groups of people
    const ws = [[]]; if (!x.nowho) { if (subj.length) { ws.push(groupOf(p, subj, 0)); if (subj.length > 1) ws.push([subj[0]], [subj.at(-1)]); } for (const o of other) ws.push([o]); }
    // things
    let os = [[]]; const objs = p.obj; if (objs.length && !x.noobj) { os = NOOBJ.has(a) || d === 'subsidise' ? [[]] : []; objs.forEach((o, i) => { const g = groupOf(p, objs, i); if (g.length > 1 && g.length < 5) os.push(g); os.push([o]); }); if (!a || a === 'own' || a === 'sell' || a === 'buy' || a === 'hoard') { } }
    else if (x.obj || a && /^(sell|buy|hoard|own|carry|import|export|dump|make)$/.test(a)) os = [[{ v: x.obj ?? (a === 'dump' ? 'rubbish' : 'goods'), inv: 1 }]];
    const ats = [[]]; if (x.at) ats[0] = x.at.map(v => ({ v, inv: 1 })); else if (p.at.length && !x.noat) { ats.push(groupOf(p, p.at, 0)); if (p.at.length > 1) ats.push([p.at.at(-1)], [p.at[0]]); }
    const need = d === 'cap' || d === 'floor' || d === 'tax' || d === 'subsidise' || d === 'bounty' || d === 'ration';
    let ams = [null]; if (p.amts.length) { ams = p.amts.slice(0, 3); if (!need) ams = [...ams, null]; } else if (d === 'bounty') ams = [{ n: 2, unit: 'coin', inv: 1 }]; else if (d === 'subsidise') ams = [{ n: 1, unit: 'item', inv: 1, ...(p.every && { per: p.every }) }]; else if (d === 'tax') ams = [{ n: 10, unit: 'pct', inv: 1 }]; else if (d === 'cap' && (p.cue.FREE && a === 'sell' || p.exempt)) ams = [{ n: 0, unit: 'coin' }];
    if (p.cue.FREE && d === 'cap' && !p.amts.length) ams = [{ n: 0, unit: 'coin' }];
    const ifs = p.if ? (p.softif ? [p.if, null] : [p.if, null]) : [null];
    if (x.floor1) ams = [{ n: 1, unit: 'coin', inv: 1 }]; if (x.asreq) ams = [null]; if (x.to) { ws.length = 0; for (const o of other) if (o.prep === 'to') ws.push(groupOf(p, p.who, p.who.indexOf(o)).filter(w => w.v !== 'everyone')); } const D = x.conf || x.asban ? 'ban' : x.floor1 ? 'floor' : x.asreq || x.asreqn ? 'require' : d;
    if (og0(a, p) && !objs.length) os = [[{ v: og0(a, p), inh: 1 }]];
    const acts2 = direct.length > 1 && a ? (() => { const i = direct.findIndex(q => q.v === a); if (i < 0) return [[a]]; const g = groupOf(p, direct, i); return g.length > 1 && g.length < 5 ? [g.map(q => q.v), [a]] : [[a]]; })() : [[a]];
    for (const ac of acts2) for (const wg of ws) for (const og of os) for (const ag of ats) for (const am of ams) for (const ic of ifs) {
      if (need && !am) continue;
      const rules = [];
      for (const act of ac) for (const o of og.length ? og : [null]) {
        const r = { do: D }; if (act) r.act = act; if (o) r.obj = o.v; if (o && NOOBJ.has(act) && !(act === 'light' || act === 'steal' || act === 'smuggle' || act === 'open' || act === 'work')) { if (og.length) { rules.length = 0; break; } }
        if (am) { r.amt = { n: am.n, unit: am.unit, ...(am.per && { per: am.per }) }; if (d === 'ration' && !am.per) r.amt.per = 'week'; if (d === 'cap' && am.unit === 'coin' && act === 'sell') delete r.amt.per; }
        if (d === 'cap' && p.amts.length && am?.cmp && /^(over|above|more|exceed|beyond)/.test(am.cmp) === false && /\bor more\b/.test(p.s)) r.amt.n--;
        if (wg.length) r.who = uniq(wg.map(w => w.v)); if (x.conf) { if (ag.length) { rules.length = 0; break; } r.unless = [{ at: x.conf }]; } if (ag.length) r.at = uniq(ag.map(w => w.v)); if (ic) r.if = ic; if (p.when) r.when = p.when;
        if (p.unless.length) r.unless = [...(r.unless ?? []), ...p.unless]; if (p.pen) r.pen = p.pen; if (p.weeks) r.weeks = p.weeks;
        if (d === 'license') { if (r.unless) { r.unless = r.unless.filter(s => !s.if); if (!r.unless.length) delete r.unless; } }
        if (r.act === 'clean' && !r.obj && r.at?.length === 1 && r.at[0] === 'street') { r.obj = 'street'; delete r.at; } rules.push(r); if (x.fix) rules.push({ ...structuredClone(r), do: 'floor' });
      }
      if (d === 'ban' && p.when?.season && p.when?.weather && rules.length === 1) { const r = rules[0], { season, weather, ...rest } = p.when; rules.splice(0, 1, { ...r, when: { ...rest, season } }, { ...r, when: { ...rest, weather } }); }
      // "only bakers may" and "only in the market" turn a ban inside out
      const vars = [rules];
      if (p.only && d === 'ban') { vars.length = 0; for (const f of ['who', 'at', 'when']) if (rules[0]?.[f]) vars.push(rules.map(r => { const q = { ...r, unless: [...(r.unless ?? []), { [f]: r[f] }] }; delete q[f]; return q; })); if (rules[0]?.at && rules[0].when) vars.push(rules.map(r => { const q = { ...r, unless: [{ at: r.at, when: r.when }] }; delete q.at; delete q.when; return q; })); vars.push(rules); }
      const onlyAt = p.only ? p.tk.findIndex(t => t.w === 'only' || t.w === 'solely') : -1, near2 = f => { const L = f === 'who' ? p.who : f === 'at' ? p.at : p.tk.filter(t => t.w === 'WHEN'); let b = 99; for (const x of L) { const d = x.i > onlyAt ? x.i - onlyAt : 2 + onlyAt - x.i; if (d < b) b = d; } return b; };
      const bestOnly = p.only ? ['who', 'at', 'when'].sort((a, b) => near2(a) - near2(b))[0] : null;
      vars.forEach((rs, vi) => {
        if (rs.some(r => r.unless?.some(u => ['who', 'at'].some(k => u[k] && r[k] && Object.keys(u).length === 1 && u[k].join() === r[k].join())))) return;
        if (rs.some(r => r.do === 'require' && r.act === 'give') && wg.some(w => /^(to|for|from)$/.test(w.prep))) return;
        if (!rs.length || rs.length > 4 || rs.some(r => validateRule(r).length)) return;
        const key = JSON.stringify(rs.map(canon)); if (seen.has(key)) return; seen.add(key);
        out.push({ rules: structuredClone(rs), key, f: evidence(p, { d, a, src, ac, wg, og, ag, am, ic, F, x, inv: vars.length > 1 && vi < vars.length - 1, onlyok: vars.length > 1 && vi < vars.length - 1 && rs[0].unless?.at(-1)?.[bestOnly] !== undefined }, simBy, simDo) });
      });
      if (out.length > 700) return out;
    }
  }
  return out;
}
const cut1 = (p, list, used) => used.length > 0 && !used[0].inv && list.some((_, i) => { const g = groupOf(p, list, i); return g.length > used.length && used.every(u => g.includes(u)); });
function evidence(p, c, simBy, simDo) {
  const f = {}, on = (k, v = 1) => { if (v) f[k] = v; }, { d, a, wg, og, ag, am } = c, n = k => p.amts.filter(x => x.unit === k).length;
  on('force', c.F[d] ?? 0); on('noforce', c.F[d] === undefined); on('do:' + d); on('src', c.src); on(`src1`, c.src === 1); on('sim', simBy[`${d}|${a}`] ?? 0); on('simdo', simDo[d] ?? 0); on('simfar', Math.max(0, p.simLaw - (simBy[`${d}|${a}`] ?? 0)));
  for (const q in p.cue) if (/NEG|MUST|MAY|ONLY|TAX|FEE|GET|PAY|FREE|BOUNTY|EACH|TREASURY|OVER|UNDER/.test(q)) on(`${d}&${q}`); if (p.pen) on(`${d}&pen`); if (p.when) on(`${d}&when`); if (p.closing) on(`${d}&close`); if (p.cx) on(`${d}&cx`); if (p.mn) on(`${d}&mn`); if (p.exempt) on(`${d}&exempt`);
  const strong = p.acts.filter(x => !x.weak && !x.noun && !x.price); on('actdrop', Math.min(3, strong.filter(x => !c.ac.includes(x.v)).length)); on('actdropw', Math.min(3, p.acts.filter(x => (x.weak || x.noun || x.price) && !c.ac.includes(x.v)).length)); on('noact', !a); if (a) on('act:' + a, 0.5); on('actfirst', strong.length > 0 && a === strong[0].v); on('actgroup', c.ac.length > 1);
  const who = p.who.filter(w => w.v !== 'everyone'), used = wg.length; on('whodrop', Math.min(2, who.filter(w => !w.prep).length - wg.filter(w => !w.prep).length)); on('whodropprep', Math.min(2, who.filter(w => w.prep).length - wg.filter(w => w.prep).length)); on('whogroup', used > 1);
  for (const w of wg) { on('who:' + (w.prep || 'subj')); if (w.inh) on('whoinh'); const v = p.acts.find(x => x.v === a); if (v && !w.prep && w.i > v.i) on('whoafter'); if (w.prep === 'to' || w.prep === 'for') { on('who2&' + d); if (a === 'buy' || a === 'work') on('who2&' + a); if (a === 'sell') on('who2&sell'); } if (/^(smuggler|thief)$/.test(w.v)) on('whocrime'); }
  if (a === 'work' && p.acts.some(x => x.v === 'hire') && wg.some(w => w.v === 'child')) on('childwork'); if (a === 'hire' && wg.some(w => w.v === 'worker')) on('hireworker'); if (a === 'evict' && wg.some(w => w.v === 'tenant' || w.v === 'household')) on('evictten');
  if ((d === 'cap' || d === 'tax') && a === 'sell' && who.length && !used) on('sellnowho');
  const inv = og.some(o => o.inv); on('objinv', inv); on('objinvban', inv && d === 'ban'); on('objdrop', Math.min(3, p.obj.length - (inv ? 0 : og.length))); on('objgroup', og.length > 1); on('objinh', og.some(o => o.inh)); if (og.length && !inv && a) { const v = p.acts.find(x => x.v === a); if (v) { on('objbefore', og[0].i < v.i); on('objfar', Math.abs(og[0].i - v.i) > 5); } on('objfirst', og[0] === p.obj[0]); }
  on('atinv', ag.some(o => o.inv)); on('atdrop', Math.min(2, p.at.filter(x => !x.soft).length - ag.filter(o => !o.inv && !o.soft).length)); on('atdropsoft', p.at.some(x => x.soft) && !ag.some(o => o.soft)); if (ag.length) { on('at&' + d); } else if (p.at.length) on('noat&' + d); on('attown', ag.some(x => x.v === 'town'));
  on('amtinv', !!am?.inv); on('amtdrop', Math.min(2, p.amts.length - (am && !am.inv ? 1 : 0))); on('amtbare', !!am?.bare); on('perguess', !!am?.perg); if (am) { on(`${d}&${am.unit}`); on('unit:' + am.unit + (a ? (/(sell|buy|own|hire|work|rent)/.test(a) ? '&' + a : '') : '')); }
  on('ifdrop', !!p.if && !c.ic); on('ifsoft', !!p.softif && !!c.ic); on('ifuse', !!c.ic); on('unlessuse', p.unless.length > 0); on('exc', !!p.exc); on('onlyinv', !!c.inv); on('onlynear', !!c.onlyok); on('freeitem', d === 'cap' && !!p.cue.FREE && p.amts.length > 0); on('asreqn', !!c.x.asreqn); on('onlyplain', p.only && d === 'ban' && !c.inv); on('guess', Math.min(2, p.guess.length));
  on('conf', !!c.x.conf); on('asban', !!c.x.asban); on('fix', !!c.x.fix); on('floor1', !!c.x.floor1); on('asreq', !!c.x.asreq); on('whosplit', cut1(p, p.who, wg)); on('objsplit', cut1(p, p.obj, og)); on('atsplit', cut1(p, p.at, ag)); on('actsplit', c.ac.length > 0 && cut1(p, p.acts, p.acts.filter(x => c.ac.includes(x.v)))); on('petenter', a === 'enter' && p.obj.some(o => PET.test(o.v))); on('soldto', !!c.x.to); on('nrules', c.ac.length * Math.max(1, og.length) - 1); on('penreq', !!p.pen && d === 'require');
  return f;
}
// Reasons to give up on a clause.
function doubts(p) {
  const f = {}, on = (k, v = 1) => { if (v) f[k] = v; }; const n = Math.max(3, p.tk.length);
  on('?odd', Math.min(3, p.odd.length)); on('?odd1', p.odd.length > 0); on('?unk', Math.min(4, p.unk.length)); on('?unkr', Math.min(1, 5 * p.unk.length / n)); for (const k in p.oddk) on('?odd:' + k); on('?rel', p.rel); on('?cond', Math.min(2, p.cond)); on('?exc', !!p.exc); on('?big', !!p.big); on('?num', !!p.num); on('?excl', !!p.excl); on('?amtunk', !!p.amtunk);
  on('?dec', p.simDec); on('?decwin', Math.max(0, p.simDec - p.simLaw)); on('?lawwin', Math.max(0, p.simLaw - p.simDec)); on('?noact', !p.acts.length); on('?nocue', !Object.keys(p.cue).length); on('?bare', !p.acts.length && !p.obj.length && !p.at.length); on('?len', Math.min(2, n / 20)); on('?guess', Math.min(2, p.guess.length));
  return f;
}
const dot = (w, f) => { let s = 0; for (const k in f) s += (w[k] ?? 0) * f[k]; return s; };
const addTo = (o, f, m) => { for (const k in f) o[k] = (o[k] ?? 0) + f[k] * m; };

// All readings of a whole text worth comparing. The last one is always "decline".
export function readings(text, B, w, skip) {
  const { sents, fine } = clauses(text), cache = new Map(); let cost = 0;
  const one = (s, ctx) => { const k = s + (ctx?.who?.map(x => x.v) ?? '') + '/' + (ctx?.obj?.map(x => x.v) ?? '') + '/' + (ctx?.at?.map(x => x.v) ?? '') + (ctx?.acts?.[0].v ?? '') + JSON.stringify(ctx?.when ?? ''); if (cache.has(k)) return cache.get(k);
    const p = parseClause(s, ctx), near = search(B, p.feats, skip), c = candidates(p, near); for (const x of c) { x.s = dot(w, x.f); x.p = p; } c.sort((a, b) => b.s - a.s); const r = { p, c: c.slice(0, 14), near, d: doubts(p) }; cache.set(k, r); return r; };
  const whole = one(sents.join(' , '));
  const segs = []; const add = (parts, tag) => { if (parts.length) segs.push({ parts, tag }); };
  add([whole], 'whole');
  const chain = list => { let ctx = {}; const o = []; let carryIf = null; for (const x of list) { const r = one(x, ctx); const p = r.p;
    if (!p.acts.length && !p.obj.length && !p.at.length && (p.if || p.unless.length || p.when) && list.length > 1) { carryIf = p; if (o.length) { o.at(-1).carry = p; carryIf = null; } continue; }
    if (p.acts.length && !p.acts[0].inh) ctx = { ...ctx, acts: p.acts.slice(0, 1) }; if (p.when) ctx = { ...ctx, when: p.when }; const it = { ...r }; if (carryIf) { it.carry = carryIf; carryIf = null; } o.push(it); const sw = p.who.filter(q => !q.prep && !q.inh); if (sw.length) ctx = { ...ctx, who: sw }; if (p.obj.length && !p.obj[0].inh) ctx = { ...ctx, obj: [p.obj[0]] }; if (p.at.length && !p.at[0].inh) ctx = { ...ctx, at: [p.at[0]] }; } return o; };
  const A = sents.length > 1 ? chain(sents) : [], C = fine.flat().length > sents.length ? chain(fine.flat()) : [];
  for (const [L, t] of [[A, 'sents'], [C, 'fine']]) if (L.length) { const good = L.filter(x => x.c.length && (x.p.acts.length || x.p.obj.length || x.p.outside)); if (good.length && good.length <= 4) add(good, t); if (L.length > 1) L.slice(0, 4).forEach((x, i) => x.c.length && add([x], i ? 'later' : 'first')); if (good.length > 2) add(good.slice(0, 2), t); }
  const every = C.length ? C : A.length ? A : [whole], out = [], seen = new Map();
  const load = p => 1 + p.acts.length + p.odd.length + 0.5 * p.unk.length + p.amts.length + p.obj.length * 0.5, total = every.reduce((s, x) => s + load(x.p), 0);
  for (const { parts, tag } of segs) {
    let beams = [{ rules: [], f: {}, s: 0, ps: [] }];
    for (const x of parts) { const nx = []; const k = parts.length > 1 ? 5 : 14; for (const b of beams) for (const c of x.c.slice(0, k)) { let rs = c.rules; if (x.carry) { rs = structuredClone(rs); for (const r of rs) { if (x.carry.if && !r.if) r.if = x.carry.if; if (x.carry.unless.length && !r.unless) r.unless = x.carry.unless; else if (x.carry.when && !r.when && !x.carry.unless.length) r.when = x.carry.when; } if (rs.some(r => validateRule(r).length)) continue; }
      if (b.rules.length + rs.length > 4) continue; const f = { ...b.f }; addTo(f, c.f, 1 / parts.length); nx.push({ rules: [...b.rules, ...rs], f, s: b.s + c.s, ps: [...b.ps, c.p] }); } nx.sort((a, b) => b.s - a.s); beams = nx.slice(0, 12); }
    for (const b of beams) { if (!b.rules.length) continue; const f = b.f; if (parts.length > 1) f['seg:multi'] = 1; f['seg:' + tag] = 1; if (every.length > 1) { const cov = parts.reduce((s, x) => s + load(x.p), 0) / total; if (tag === 'whole') f['seg:unsplit'] = 1; else if (cov < 1) { f['seg:left'] = 1 - cov; const lost = every.filter(x => !parts.includes(x) && !parts.some(y => y.p === x.p) && x.c.length && (x.p.acts.length || x.p.obj.length) && (x.p.neg || x.p.must || x.p.amts.length)).length; if (lost) f['seg:leftlaw'] = Math.min(2, lost); } }
      const key = JSON.stringify(b.rules.map(canon)); const sc = dot(w, f), q = seen.get(key); if (q) { if (sc > q.s) { q.f = f; q.s = sc; q.ps = b.ps; } } else { const r = { rules: b.rules, f, s: sc, key, ps: b.ps }; seen.set(key, r); out.push(r); } }
  }
  const df = { '?': 1 }; const ds = every.map(x => x.d); const tot = {}; for (const d of [whole.d, ...ds]) for (const k in d) tot[k] = Math.max(tot[k] ?? 0, d[k]); Object.assign(df, tot); if (every.length > 2) df['?many'] = Math.min(3, every.length - 2); if (!out.length) df['?none'] = 1;
  out.sort((a, b) => b.s - a.s); out.length = Math.min(out.length, 60);
  out.push({ rules: [], f: df, s: dot(w, df), key: '-' });
  return { out, whole, every };
}
