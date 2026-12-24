// How near one law is to another, 0 to 1. For training and scoring only; the page never loads it.
import { canon, sameLaw } from '../rules.mjs';
const G = { ban: 'n', cap: 'c', ration: 'c', floor: 'f', require: 'f', tax: 't', subsidise: 's', bounty: 's', license: 'l', schedule: 'n', award: 'a', first: '1' };
const KIN = [['own', 'hoard'], ['kill', 'catch', 'surrender'], ['enter', 'loiter', 'attend', 'gather'], ['work', 'open'], ['noise', 'music'], ['leave', 'loiter', 'attend', 'enter'], ['drink', 'buy', 'sell'], ['make', 'sell'], ['own', 'carry', 'wear'], ['release', 'own'], ['pay', 'earn', 'work', 'hire'], ['live', 'gather'], ['give', 'return', 'surrender'], ['rent', 'raise'], ['moor', 'enter'], ['work', 'patrol'], ['fish', 'catch', 'work'], ['cheat', 'mislabel'], ['steal', 'accept'], ['export', 'smuggle'], ['report', 'show'], ['sell', 'open'], ['light', 'own'], ['repair', 'clean'], ['insult', 'fight', 'gossip'], ['help', 'give'], ['sleep', 'attend'], ['carry', 'enter']];
const kin = (a, b) => a === b ? 1 : KIN.some(k => k.includes(a) && k.includes(b)) ? .75 : 0;
const L = x => x === undefined ? [] : [].concat(x), key = JSON.stringify, set = (a, b) => { const A = L(a), B = L(b); if (!A.length && !B.length) return 1; if (!A.length || !B.length) return 0; const n = A.filter(x => B.includes(x)).length; return n ? (n / A.length + n / B.length) / 2 : 0; };
const KO = [['bread', 'cake', 'food', 'goods'], ['ale', 'gin', 'drink', 'wine', 'goods'], ['fish', 'food', 'goods'], ['grain', 'flour', 'food', 'goods'], ['chicken', 'goose', 'animal'], ['animal', 'dog', 'cat', 'pig'], ['bucket', 'water'], ['rubbish', 'fish'], ['lamp', 'candle', 'fire'], ['goods', 'boat'], ['cloth', 'goods'], ['roof', 'house'], ['meat', 'food', 'goods'], ['coin', 'goods']];
const obj = (a, b) => { const s = set(a, b); if (s) return s; if (!L(a).length && !L(b).length) return 1; if (!L(a).length || !L(b).length) return .55; if ([['ale', 'drink'], ['food', 'goods'], ['bread', 'food'], ['grain', 'food'], ['bucket', 'water'], ['candle', 'fire'], ['lamp', 'fire']].some(k => k.includes(L(a)[0]) && k.includes(L(b)[0]))) return .85; return KO.some(k => L(a).some(x => k.includes(x)) && L(b).some(x => k.includes(x))) ? .6 : 0; };
const hrs = h => { const s = new Set(); if (h) for (let i = h[0]; i !== h[1]; i = (i + 1) % 24) s.add(i); return s; };
const hours = (a, b) => { if (!a && !b) return 1; if (!a || !b) return .3; if (key(a) === key(b)) return 1; const A = hrs(a), B = hrs(b), n = [...A].filter(x => B.has(x)).length, u = A.size + B.size - n; return n / u; };
const exc = r => { const u = {}; for (const s of r.unless ?? []) for (const k of Object.keys(s)) u[k] = L(u[k]).concat(L(s[k])); return u; };
// People and places a law need not name, because the deed already does.
const GOES = { landlord: ['rent', 'raise', 'evict', 'repair'], employer: ['pay', 'hire', 'dismiss', 'earn'], worker: ['work', 'pay'], household: ['own', 'clean', 'light'], baker: ['make'], miller: ['make', 'cheat', 'raise', 'sell'], tavernkeeper: ['cheat', 'open'], guard: ['patrol', 'search', 'work'], fisher: ['fish'], merchant: ['show'], sailor: ['moor'], owner: ['release'] };
function plain(r) {
  if (r.amt?.each === 'household') { delete r.amt.each; r.who ??= ['household']; } if (r.who?.length === 1 && (GOES[r.who[0]] ?? []).includes(r.act) && !(r.who[0] === 'worker' && r.do === 'ban')) delete r.who; if (r.act === 'patrol') r.act = 'work', delete r.who; if (r.who?.join() === 'labourer' && r.act !== 'custom') r.who = ['worker']; if (r.who?.join() === 'docker,labourer') r.who = ['worker'];
  if (r.who?.join() === 'docker') { r.who = ['worker']; r.at ??= ['docks']; if (r.at.join() === 'docks' && r.act === 'work') delete r.who; } if (r.if?.length) { const k = r.if.find(c => c.k === 'age' && c.op[0] === 'l' && c.n <= 18); if (k && (!r.who || r.who.join() === 'child')) { r.who = ['child']; r.if = r.if.filter(c => c !== k); if (!r.if.length) delete r.if; } }
  if (r.do === 'require' && r.amt?.n === 1 && !r.amt.per && (r.amt.unit === 'item' || r.amt.unit === 'time')) delete r.amt; if (['own', 'release'].includes(r.act) && ['goose', 'chicken', 'animal', 'pig'].includes(r.obj) && r.do === 'ban' && r.at) r.act = 'release'; if (r.act === 'own' && r.do === 'ban' && r.unless?.length === 1 && r.unless[0].at?.join() === 'home') { r.act = 'release'; delete r.unless; } if (r.act === 'sell' && r.at?.join() === 'market') delete r.at; if (r.act === 'open' && r.at?.join() === 'tavern' && r.who?.join() === 'tavernkeeper') delete r.who; return r;
}
const memo = new WeakMap(), form = r => { let f = memo.get(r); if (!f) memo.set(r, f = plain(canon(r))); return f; };
export function near(g0, w0) {
  const g = form(g0), w = form(w0); let s = 1; const lose = (x, k) => { s *= 1 - k * (1 - x); };
  const dg = g.do === 'cap' && g.amt?.n === 0 && !g.amt.of ? 'n' : G[g.do], dw = w.do === 'cap' && w.amt?.n === 0 && !w.amt.of ? 'n' : G[w.do];
  const lic = r => r.unless?.some(u => u.if?.some(c => c.k === 'licensed')); if (dg !== dw) { if (!(dg + dw === 'fs' || dg + dw === 'sf' || dg + dw === 'cn' || dg + dw === 'nc')) return 0; s *= .5; } if (!!lic(g) !== !!lic(w)) s *= .5;
  if (g.act !== w.act) { if (!g.act || !w.act) { if (!(['buy', 'sell', 'own', 'give', 'pay'].includes(g.act ?? w.act))) return 0; s *= .85; } else { const k = kin(g.act, w.act); if (!k) return 0; s *= k; } }
  if (g.act === 'custom') s *= .97; lose(obj(g.obj, w.obj), 1); const wh = set(g.who, w.who); lose(L(g.who).length && L(w.who).length ? wh : Math.max(wh, .6), .6); lose(set(g.is, w.is), .4); lose(set(g.to, w.to), .35); const at = set(g.at, w.at); lose(at, .4); lose(g.that === w.that ? 1 : 0, .3);
  lose(hours(g.when?.hours, w.when?.hours), .5); lose(set(g.when?.days, w.when?.days), .5); lose(g.when?.season === w.when?.season && g.when?.weather === w.when?.weather ? 1 : 0, .4);
  const a = g.amt, b = w.amt; if (a || b) { if (!a || !b) s *= b && b.n === 1 ? .9 : .6; else { if (a.unit !== b.unit || (a.of ?? '') !== (b.of ?? '')) s *= .5; else if (a.n !== b.n) s *= a.n && b.n && Math.max(a.n / b.n, b.n / a.n) <= 2 && b.n < 12 && w.do !== 'cap' ? .85 : .6; if ((a.per ?? '') !== (b.per ?? '')) s *= .94; if (a.good !== b.good) s *= .6; if (a.each !== b.each) s *= .95; } }
  const gi = key((g.if ?? []).filter(c => c.k !== 'licensed').map(c => c.k)), wi = key((w.if ?? []).filter(c => c.k !== 'licensed').map(c => c.k)); if (gi !== wi) s *= .75; if (!!g.after !== !!w.after) s *= .85; if (g.for !== w.for) s *= .6;
  const ug = exc(g), uw = exc(w); for (const k of new Set([...Object.keys(ug), ...Object.keys(uw)])) if (k !== 'if') { const x = k === 'when' ? (ug.when && uw.when ? 1 : 0) : set(ug[k], uw[k]); lose(x, .35); }
  const pk = r => L(r.pen)[0]; if (pk(w) && pk(g)?.kind !== pk(w).kind) s *= .92; else if (pk(w)?.n && pk(g)?.n !== pk(w).n) s *= .96; if (!pk(w) && pk(g)) s *= .93; return s;
}
// one rule about bread and grain is the same as two rules
const spread = rs => rs.flatMap(r => Array.isArray(r.obj) ? r.obj.map(o => ({ ...r, obj: o })) : [r]);
export function nearLaw(got, want) {
  if (got.length === want.length && !got.some(r => want.some(q => kin(form(r).act, form(q).act) || !form(r).act || !form(q).act))) return 0; if (sameLaw(got, want)) return 1; const g = got.length === want.length ? got : spread(got), w = got.length === want.length ? want : spread(want); let t = 0;
  const used = new Set(); for (const x of w) { let b = 0, bi = -1; g.forEach((y, i) => { if (used.has(i)) return; const s = near(y, x); if (s > b) { b = s; bi = i; } }); used.add(bi); t += b; } const extra = Math.max(0, g.length - w.length); return t / w.length * (extra ? .85 ** extra : 1);
}
const loose = rs => key(rs.map(r => { const c = canon(r); if (c.when?.hours) c.when = { ...c.when, hours: [c.when.hours[0], 0] }; return c; }));
/** Drop readings that differ only in when the night ends. */
export const thin = acc => { const seen = new Set(), o = []; for (const a of acc) { const k = loose(a); if (!seen.has(k)) { seen.add(k); o.push(a); } } return o.slice(0, 24); };
export const best = (rules, accept) => accept.reduce((m, a) => Math.max(m, nearLaw(rules, a)), 0);
