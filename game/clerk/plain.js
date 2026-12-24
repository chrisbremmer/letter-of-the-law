// A careful grammar for everyday laws: "Every shop must close on Sunday", "tax beer 2s a pint", "nobody but bakers may sell bread".
// clerk.js asks it before the statistical reader. It is right or it is silent: every word of the text has a place in the reading, or is
// handed back as not used, or there is no reading at all. Two readings that both fit are both returned, and the player is asked.
// The patterns are in plain-laws.js, the words in plain-words.js. This file matches them, and turns what was heard into rules.
import { canon, findLaws, validateChange, validateRule } from './rules.js';
import { learn, PEOPLE, PLACES, STATES, THINGS, tokens, UNITS } from './plain-words.js';
import { DAYLIST, dayOf, FILL, FREES, LAWS, PARTS, PEN, PRICED, SCOPES, TAILS, TIMES, VERBS } from './plain-laws.js';

const J = JSON.stringify, uniq = (l) => [...new Set(l)], cat = (l) => l.flat();
let T = [], memo = new Map(), BOOK = [];
const words = new Set();

// ---- patterns ------------------------------------------------------------------------------------------------------------
// "(may|can) not {vp:do} more?" : words, (a|b), an optional ? after a word or group, and {slot} or {slot:name}.
function compile(src) {
  const t = src.match(/\{[^}]+\}|[()|?]|[^\s()|?{}]+/g) ?? []; let i = 0;
  const alt = () => { const o = [seq()]; while (t[i] === '|') { i++; o.push(seq()); } return o.length > 1 ? { alt: o } : o[0]; };
  const seq = () => { const o = []; while (i < t.length && t[i] !== '|' && t[i] !== ')') { let x;
    if (t[i] === '(') { i++; x = alt(); i++; } else if (t[i][0] === '{') { const [slot, as] = t[i++].slice(1, -1).split(':');
      x = { slot, as: as ?? slot }; }
    else { words.add(t[i]); x = { w: t[i++] }; }
    if (t[i] === '?') { i++; x = { opt: x }; } o.push(x); } return { seq: o }; };
  return alt();
}
/** Every way this pattern can be met from word i: [next word, what the slots caught]. */
function meet(p, i, c) {
  if (p.w !== undefined) return T[i]?.w === p.w ? [[i + 1, c]] : [];
  if (p.slot) return slot(p.slot, i).map(([j, v]) => [j, { ...c, [p.as]: v }]);
  if (p.opt) return [...meet(p.opt, i, c), [i, c]];
  if (p.alt) return p.alt.flatMap((q) => meet(q, i, c));
  let at = [[i, c]]; for (const q of p.seq) { at = at.flatMap(([j, d]) => meet(q, j, d)); if (!at.length) break; } return at;
}
/** The words a pattern can begin with, or null if that cannot be told from a word. */
function firsts(p) {
  if (p.w !== undefined) return [p.w]; if (p.slot) return null; if (p.opt) return null;
  if (p.alt) { const l = p.alt.map(firsts); return l.includes(null) ? null : l.flat(); }
  const o = []; for (const q of p.seq) { if (!q.opt) { const f = firsts(q); return f && [...o, ...f]; } const f = firsts(q.opt);
    if (!f) return null; o.push(...f); } return null;
}
const ready = (list) => list.map(([src, make]) => { const p = compile(src), f = firsts(p);
  return { p, make, src, first: f && new Set(f) }; });
/** Tries a list of patterns at word i: [next word, what each one makes of it]. A pattern that makes null of it has not been met. */
const attempt = (list, i) => list.flatMap(({ p, make, first }) => (first && !first.has(T[i]?.w) ? [] :
  meet(p, i, {}).flatMap(([j, c]) => {
  const v = make(c, i, j, T); return v === null || v === undefined ? [] : [[j, v]]; })));
function slot(name, i) {
  const k = `${name} ${i}`, had = memo.get(k); if (had) return had; memo.set(k, []);
  const seen = new Set(), o = SLOTS[name](i).filter(([j, v]) => { const q = `${j}${J(v)}`; return !seen.has(q) && seen.add(q); });
    memo.set(k, o); return o;
}

// ---- names of things, people and places ------------------------------------------------------------------------------------
function names(list) {
  const m = new Map(); for (const [key, l] of list) for (const name of l) { const w = name.split(' '); w.forEach((x) => words.add(x));
    if (!m.has(w[0])) m.set(w[0], []); m.get(w[0]).push([w, key, name]); } return m;
}
const spot = (m, i) => (m.get(T[i]?.w) ?? []).filter(([w]) => w.every((x, k) => T[i + k]?.w === x)).map(([w, key, name]) =>
  [i + w.length, key, name]);
const IT = names(THINGS), THEY = names(PEOPLE), WHERE = names(PLACES), SO = names(STATES);
const is = (i, ...l) => l.includes(T[i]?.w);
/** One after another, with "and", "or" and commas between. */
function many(one, i, most = 6) {
  const o = []; const go = (j, l) => { for (const [k, v] of one(j)) { const m = [...l, v]; o.push([k, m]); if (m.length >= most) continue;
    if (is(k, 'and', 'or', 'nor')) go(is(k + 1, 'no', 'any', 'the', 'a') ? k + 2 : k + 1, m), go(k + 1, m);
      else if (is(k, ',')) { go(k + 1, m); if (is(k + 1, 'and', 'or', 'nor')) go(k + 2, m); } } };
  go(i, []); return o;
}
const THAT = { stray: 'loose', loose: 'loose', stolen: 'stolen', smuggled: 'smuggled', unsold: 'unsold' };
/** A thing, without its article: { obj, that?, unit?, dead?, many }. */
function noun(i) {
  const that = THAT[T[i]?.w], dead = is(i, 'dead') && 'dead', live = is(i, 'live', 'living') && 'live', j = that || dead || live ?
    i + 1 : is(i, 'single', 'whole', 'pet') ? i + 1 : i;
  return spot(IT, j).map(([k, obj, name]) => [k, { obj, ...(that && { that }), ...((dead || live) && { state: dead || live }),
    ...(UNITS.has(name) && { unit: true }), ...(/s$|ves$|geese|fish|mice/.test(name) && { many: true }) }]);
}
const ones = (l) => { const o = uniq(l.map((x) => x.obj)); return o.length > 1 ? o : o[0]; };
/** Several things as one object of a law. Things of different kinds of "that" are not mixed. */
const things = (i) => many(noun, i).flatMap(([j, l]) => (l.some((x) => x.that !== l[0].that || x.state !== l[0].state) ||
  (l.length > 1 && l.some((x) => x.obj === 'goods')) ? []
  : [[j, { obj: ones(l), ...(l[0].that && { that: l[0].that }), ...(l[0].state && { state: l[0].state }),
    ...(l.length === 1 && { unit: l[0].unit, many: l[0].many }),
    ...(l.length > 1 && T.slice(i, j).some((t) => t.w === 'or') && { or: true }) }]]));
/** Somebody: { who } or { is } or { if }. No article. */
function folk(i) {
  const o = []; for (const [j, who] of spot(THEY, i)) o.push([j, { who: [who] }],
    ...(is(j, 'people', 'families') ? [[j + 1, { who: [who] }]] : []));
  for (const [j, s] of spot(SO, i)) { o.push([j, { is: [s] }]); if (is(j, 'people')) o.push([j + 1, { is: [s] }]);
    for (const [k, who] of spot(THEY, j)) o.push([k, { who: [who], is: [s] }]); }
  if (is(i, 'child', 'children') && is(i + 1, 'under', 'below') &&
    T[i + 2]?.w === '#') o.push([i + 3, T[i + 2].n >= 10 && T[i + 2].n <= 18 ? { who: ['child'], age: T[i + 2].n } :
    { if: [{ k: 'age', op: 'lt', n: T[i + 2].n }] }]);
  if (is(i, 'drunks')) o.push([i + 1, { is: ['drunk'] }]);
  return o;
}
const DET = ['the', 'its', 'all', 'every', 'each', 'any', 'a', 'our', 'my', 'your', 'these', 'those', 'their', 'his'];
const skipDet = (i) => (is(i, 'all') && is(i + 1, 'the', 'our') ? i + 2 : is(i, ...DET) ? i + 1 : i);
const join = (l) => { const o = {}; for (const x of l) for (const k of Object.keys(x)) {
  if (k === 'age') { if (o.age && o.age !== x.age) return null; o.age = x.age; } else o[k] = uniq([...(o[k] ?? []), ...x[k]]); }
  return l.length > 1 && Object.keys(o).filter((k) => k !== 'age').length > 1 ? null : o; };
/** "who sells gin", "caught stealing", "with a rat", "under 12", "with more than 100 shillings" */
const THOSE = ready([
  ['who (is|are) {folk}', ({ folk: f }) => f], ['who (is|are) {state}', ({ state }) => ({ is: [state] })],
    ['{state}', ({ state }) => ({ is: [state] })],
  ['who (is|are)? (under|below|younger than) {n}', ({ n }) => ({ if: [{ k: 'age', op: 'lt', n }] })],
  ['who (is|are)? (over|above|older than) {n}', ({ n }) => ({ if: [{ k: 'age', op: 'gt', n }] })],
  ['(who (has|have)|with) (more than|over) {money}', ({ money }) => (money.p % 12 ? null :
    { if: [{ k: 'wealth', op: 'gt', n: money.p / 12 }] })],
  ['(who (has|have)|with) (less than|under) {money}', ({ money }) => (money.p % 12 ? null :
    { if: [{ k: 'wealth', op: 'lt', n: money.p / 12 }] })],
]);

const SLOTS = {
  thing: (i) => things(i),
  /** With or without an article, that adds nothing. "a" is remembered: "must own a cat" is one cat. */
  it: (i) => [...things(i), ...(is(i, 'the', 'its', 'any', 'their', 'his', 'your', 'our', 'my', 'some', 'more', 'all', 'these', 'those',
    'enough') ? things(i + 1) : []),
    ...(is(i, 'any', 'all') && is(i + 1, 'more', 'the', 'their', 'of') ? things(i + 2) : []),
      ...(is(i, 'a', 'an') ? things(i + 1).map(([j, v]) => [j, { ...v, one: true }]) : [])],
  each: (i) => (is(i, 'every', 'each', 'any', 'a', 'an', 'per') ?
    things(i + (is(i + 1, 'single') ? 2 : 1)).filter(([, v]) => !v.many || v.obj === 'fish') : []),
  folk: (i) => many((j) => folk(skipDet(j)), i).flatMap(([j, l]) => { const v = join(l); return v ? [[j, v]] : []; }),
  folk1: (i) => folk(i),
  state: (i) => spot(SO, i).map(([j, s]) => [j, s]),
  where: (i) => many((j0) => { const j = j0 > i && is(j0, 'in', 'at', 'on') ? j0 + 1 : j0;
    return spot(WHERE, is(j, 'the', 'a', 'any', 'every', 'our') ? j + 1 : j); }, i).map(([j, l]) => [j, uniq(l)]),
  n: (i) => (T[i]?.w === '#' ? [[i + 1, T[i].n]] : []),
  money: (i) => (T[i]?.w === '#money' ? [[i + 1, { p: T[i].p, ...(T[i].abroad && { abroad: true }) }]] : []),
  /** A bare figure is so many shillings, where nothing else would do. */
  sum: (i) => (T[i]?.w === '#money' ? SLOTS.money(i) : T[i]?.w === '#' && !is(i + 1, 'percent') ? [[i + 1, { p: T[i].n * 12 }]] :
    is(i, 'nothing') || is(i, 'free') ? [[i + 1, { p: 0 }]] : []),
  pct: (i) => (T[i]?.w === '#pct' ? [[i + 1, T[i].n]] : is(i, 'half') ? [[i + 1, 50]] : is(i, 'a') &&
    is(i + 1, 'third', 'quarter', 'tenth', 'fifth') ? [[i + 2, { third: 33, quarter: 25, tenth: 10, fifth: 20 }[T[i + 1].w]]] : []),
  per: (i) => attempt(PER, i), when: (i) => attempt(TIME, i), hour: (i) => clock(i),
  /** "anyone who": what follows is a deed. */
  those: (i) => (is(i, 'anyone', 'everyone', 'people', 'those', 'whoever', 'someone', 'all') ?
    (is(i + 1, 'people', 'those') ? attempt(THOSE, i + 2) : attempt(THOSE, i + 1)) : []),
  do: (i) => deeds(0, i), doing: (i) => deeds(2, i), dos: (i) => several(i, (j) => slot('do', j)), doings:
    (i) => several(i, (j) => slot('doing', j)), anys: (i) => several(i, (j) => [...slot('do', j), ...deeds(1, j)]),
  price: (i) => attempt(PRICES, i), pen: (i) => attempt(PENS, i), scope: (i) => attempt(SCOPE, i), free: (i) => attempt(LICENCE, i),
    days: (i) => dayList(i),
  shops: (i) => many((j) => slot('shop1', j), i, 3),
  why: (i) => { if (!is(i, 'because', 'since') && !(is(i, 'so') && is(i + 1, 'that', 'people', 'we', 'they', 'the'))) return [];
    let j = i + 1; while (T[j] && !/^[.;!]$/.test(T[j].w)) j++; return j - i < 2 ? [] : [[j, [T[i].a, T[j - 1].b]]]; },
  /** Words that are none of ours, for a habit. */
  habit: (i) => habit(i),
};
const PRICES = ready(PRICED), PENS = ready(PEN), SCOPE = ready(SCOPES), LICENCE = ready(FREES), ONEDAY = ready([[DAYLIST.one, () => 1]]),
  SPAN = ready(DAYLIST.range.map((x) => [x, (c) => c]));
for (const [k, l] of Object.entries(PARTS)) { const p = ready(l); SLOTS[k] = (i) => attempt(p, i); }
SLOTS.d1 = SLOTS.d2 = (i) => oneDay(i);
const PER = ready(TIMES.per), TIME = ready(TIMES.when), TAIL = ready(TAILS), LAW = ready(LAWS);

/** One day by name, and lists of them: "on Mondays and Fridays", "monday to friday". */
const oneDay = (i) => attempt(ONEDAY, i).map(([j]) => { let k = i; while (!dayOf([T[k].w])) k++; return [j, dayOf([T[k].w])]; });
const dayList = (i) => [...many(oneDay, i, 7).map(([j, l]) => [j, uniq(l)]),
  ...attempt(SPAN, i).flatMap(([j, { d1, d2 }]) => { const w = DAYLIST.WEEK, a = w.indexOf(d1), b = w.indexOf(d2);
  return a < 0 || b < 0 || a === b ? [] : [[j, a === 0 && b === 4 ? ['weekday'] :
    Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, k) => w[(a + k) % 7])]]; })];
/** Several deeds: "buying or selling bread", "sell gin or ale". A deed that names nothing takes the thing of the one after it. */
const several = (i, one) => many(one, i, 3).map(([j, l]) => [j,
  l.map((v, k) => (v.bare && l[k + 1]?.obj && !l[k + 1].bare ? { act: v.act, obj: l[k + 1].obj } : v)).map((v) => (l.length > 1 &&
  T.slice(i, j).some((t) => t.w === 'or') ? { ...v, or: true } : v))]);

// ---- what people do ------------------------------------------------------------------------------------------------------------
const VOWEL = /[aeiou]/,
  DOUBLE = /^(?:chat|hit|run|let|shut|put|sit|bet|swap|stop|drop|cut|rob|rub|hug|beg|get|set|chop|ship|nap|clap|skip|hop|dig|swim|spit)$/;
/** [does, doing, done] for a plain verb. The others are written out in plain-laws.js. */
function forms(v) {
  const e = v.endsWith('e'), y = /[^aeiou]y$/.test(v), d = DOUBLE.test(v) ? v + v.at(-1) : v;
  return [y ? `${v.slice(0, -1)}ies` : /(?:s|sh|ch|x|z)$/.test(v) ? `${v}es` : `${v}s`,
    `${e && !v.endsWith('ee') ? v.slice(0, -1) : d}ing`, e ? `${v}d` : y ? `${v.slice(0, -1)}ied` : `${d}ed`];
}
/** One list for each form: to sell, sells, selling, sold. */
const DEEDS = [0, 1, 2, 3].map((f) => ready(VERBS.flatMap(([verbs, rest, make, only]) => verbs.split(' ').flatMap((v) => {
  const [base, ...odd] = v.split(':'), l = odd.length ? odd[0].split('/') : forms(base), form = [base, ...l][f];
    if (!form || (only && !only.includes(f))) return [];
  return [[`${form} ${rest}`, (c, i, j) => make({ ...c, verb: base }, i, j)]]; }))));
const deeds = (f, i) => attempt(DEEDS[f], i);
const OURS = new Set([...THINGS, ...PEOPLE, ...PLACES].flatMap(([, l]) => l)),
  LIGHT = new Set('a an the their his her your our my on in at to of with and or one like up down for every each all'.split(' '));
const VERB = new Set(VERBS.flatMap(([l]) => l.split(' ').map((v) => v.split(':')[0])));
/** A habit holds nothing that a law could take hold of, or it would only look obeyed. */
function habit(i) {
  const o = []; let ours = false; if (VERB.has(T[i]?.w) || is(i, 'be', 'not', 'get', 'only')) return o;
    for (let j = i; j < T.length && j - i < 8 && !T[j].stop; j++) { const w = T[j].w;
    if (/^#(?:money|pct|hour)/.test(w) || is(j, 'not', 'unless', 'except', 'without', 'only', 'if', 'pay', 'more', 'less', 'be',
    'nobody', 'no')) break;
    if (OURS.has(w) && w !== 'magistrate') ours = true; if (j - i > 0 || !LIGHT.has(w)) o.push([j + 1, { a: T[i].a, b: T[j].b, ours }]); }
  return o;
}

// ---- hours ---------------------------------------------------------------------------------------------------------------------
const SET = { noon: 12, midday: 12, midnight: 0, dawn: 6, sunrise: 6, sunup: 6, daybreak: 6, dusk: 18, sunset: 18, sundown: 18,
  nightfall: 20, dark: 20, lunch: 12, lunchtime: 12 };
const HALF = { morning: 'a', afternoon: 'p', evening: 'p', night: 'p' };
/** A time of day: { h, sure }. Eight o'clock may be either, until it is known what happens then. */
function clock(i) {
  if (is(i, 'the') && is(i + 1, 'dark')) i++; const t = T[i], o = []; if (!t) return o;
    if (SET[t.w] !== undefined) return [[i + 1, { h: SET[t.w], sure: true }]];
  const twelve = (h, half) => ({ h: (h % 12) + (half === 'p' ? 12 : 0), sure: true });
  if (t.w === '#hour') return [[i + 1, { ...(t.half ? twelve(t.h, t.half) : t.h > 12 || t.h === 0 ? { h: t.h % 24, sure: true } :
    { h: t.h }), ...(t.m && { m: t.m }) }]];
  if (is(i, 'half') && is(i + 1, 'past') && T[i + 2]?.w === '#' && T[i + 2].n <= 12) return [[i + 3, { h: T[i + 2].n, m: 30 }]];
  if (t.w !== '#' || t.n < 1 || t.n > 24) return o;
  if (t.n > 12) return [[i + 1, { h: t.n % 24, sure: true }]];
  let j = is(i + 1, 'oclock') ? i + 2 : i + 1; o.push([j, { h: t.n }]);
  if (is(j, 'in') && is(j + 1, 'the') && HALF[T[j + 2]?.w]) o.push([j + 3, twelve(t.n, HALF[T[j + 2].w])]);
  if (is(j, 'at') && is(j + 1, 'night')) o.push([j + 2, t.n < 5 || t.n === 12 ? twelve(t.n, 'a') : twelve(t.n, 'p')]);
  return o;
}
const LATE = new Set(['noise', 'music', 'loiter', 'fight', 'drink', 'gamble', 'sleep', 'gather', 'home']),
  POURED = new Set(['ale', 'gin', 'wine', 'drink']);
const away = (a, b) => (b - a + 24) % 24 || 24;
/** The hours a law covers, each way the words allow: [[from, to], ...]. t: { from?, to? }, late: is this a thing of the evening? */
function hoursOf(t, r, only) {
  const late = LATE.has(r.act) || (r.act === 'open' && (r.who?.[0] === 'tavernkeeper' || r.at?.[0] === 'tavern')),
    pour = [].concat(r.obj ?? []).some((o) => POURED.has(o));
  const both = (x) => (x.sure ? [x.h] : [x.h % 12, (x.h % 12) + 12]), round = (h, x, up) => (x.m && up ? (h + 1) % 24 : h);
  if (t.set) return [t.set]; const { from, to } = t;
  if (from && to) {
    let l = both(from).flatMap((a) => both(to).map((b) => [a, b])).filter(([a, b]) => a !== b);
      if (from.sure && to.sure) return l.map(([a, b]) => [round(a, from), round(b, to, true)]);
    if (from.sure || to.sure) l = l.sort((x, y) => away(...x) - away(...y)).slice(0, 1);
    else { const day = l.filter(([a]) => (from.h % 12 >= 5 ? a < 12 : a >= 12)), night = l.filter(([a]) => a >= 12 || from.h === 12),
      pick = (q) => q.sort((x, y) => away(...x) - away(...y))[0];
      l = late ? [pick(night)] : pour ? [pick(day), pick(night)] : [pick(day)]; }
    return l.map(([a, b]) => [round(a, from), round(b, to, true)]);
  }
  if (from?.early) { const h = from.sure || from.h > 11 ? from.h : from.h >= 5 ? from.h : from.h + 12; return [[h, h < 18 ? 18 : 0]]; }
  if (from) { const h = from.h % 12, l = from.sure ? [from.h] : from.h >= 5 && from.h < 12 ? [h + 12] : from.h === 12 ?
    (late ? [0] : [12]) : late ? [h] : [h + 12]; return l.map((a) => [round(a, from), a === 6 ? 20 : a > 0 && a < 6 ? 8 : 6]); }
  const h = to.h % 12, l = to.sure ? [to.h] : (late || pour) && h >= 3 && h < 9 ? [h + 12, h] : h >= 4 ? [h] : [h + 12];
  return l.map((b) => [b > 0 && b <= 8 ? 0 : b === 0 ? 20 : 6, round(b, to, true)]).filter(([a, b]) => a !== b && (!only || b));
}

// ---- from what was heard to rules ----------------------------------------------------------------------------------------------
/** A sum in the rule language. The clerk keeps his books in sixpences and says so. */
function sum(m, notes) {
  const six = Math.ceil(m.p / 6);
    if (m.p % 6) notes.add(`I keep the books in sixpences. I have put ${six === 1 ? 'sixpence' : six % 2 ? `${six} sixpences` : six === 2 ? 'a shilling' : `${six / 2} shillings`}.`);
  if (m.abroad) notes.add('I keep the books in shillings.'); return six % 2 ? { n: six, unit: 'sixpence' } : { n: six / 2, unit: 'coin' };
}
const omit = (o, ...ks) => { const q = { ...o }; for (const k of ks) delete q[k]; return q; };
/**
 * Puts the tails of a clause (when, where, unless, the fine) on what it says, and decides what "only" belongs to.
 * d: { mode: ban | must | may | only | fix, rules, ... }. Returns every list of rules that the words allow.
 */
function settleOn(d, tails, notes) {
  if (d.mode === 'no') return []; const only = d.mode === 'only' || (d.mode === 'may' && tails.some((t) => t.only)),
    g = { unless: [], days: null };
  for (const t of [...(d.inner ?? []), ...tails]) {
    if (t.only && !only) return []; if (t.fill || t.why) continue;
    for (const [k, v] of Object.entries(t)) { if (k === 'only') continue; if (k === 'unless') { g.unless.push(...v); continue; }
      if (g[k] !== undefined && g[k] !== null) return []; g[k] = v; }
  }
  if (g.nightly && !g.time) return []; if (g.by && (d.mode === 'fix' || !d.passive || d.subject)) return [];
  // must open by eight: from eight on. May not shut before six: open until the evening
  if (d.opening && g.time && !g.time.set && !(g.time.from && g.time.to)) g.time = { from:
    { ...(g.time.from ?? g.time.to), early: true } };
  if (d.till && g.time?.to && !g.time.from) g.time = { to: { ...g.time.to,
    ...(!g.time.to.sure && g.time.to.h < 12 && { h: g.time.to.h + 12, sure: true }) } };
  if (g.other && d.rules.some((r) => r.obj !== 'goods')) return []; if (d.whole && (g.days || g.time)) return [];
  if (d.closing && g.time?.to && !g.time.from) g.time = { from: g.time.to };
    if (g.time?.from?.point || (g.time?.point && !d.closing)) return [];
  const need = { elsewhere: g.at && !['tavern', 'market'].includes(g.at[0]), time: g.time, per: g.per || g.daily, share: g.each || g.per,
    nopoint: !g.time?.point, weeks: g.weeks, notime: !g.time }[d.needs ?? ''];
  if (d.needs && !need) return []; if (d.plainOnly && (g.time || g.days || g.at || g.to || g.price)) return [];
    if (d.span && !(g.time || g.days)) return [];
  if (g.per && d.limits === undefined && g.per === 'week' && !d.rules.every((r) => r.amt)) return [];
  const what = only ? ['days', 'time', 'at', 'to', 'by'].filter((k) => g[k] &&
    (tails.some((t) => t.only) ? tails.some((t) => t.only && t[k]) : true)) : [];
  if ((d.mode === 'may' && !only && !d.limits) || (only && !what.length && !d.limits && !d.alone && !g.price)) return [];
  let out = [[]];
  for (const r0 of d.rules) {
    const alts = finish(structuredClone(r0), d, g, only && !d.limits && !d.alone ? what : [], notes); if (!alts.length) return [];
    out = out.flatMap((l) => alts.map((a) => [...l, ...a]));
  }
  return out;
}
const PLACED = new Set(['tavern', 'bakery']);
function finish(r, d, g, what, notes) {
  if (r.amt?.m) { const { m, ...rest } = r.amt; if (m.p <= 0 && r.do !== 'cap') return [];
    r.amt = { ...(m.p ? sum(m, notes) : { n: 0, unit: 'coin' }), ...rest }; }
  if (r.habit) { r.words = d.text.slice(...r.habit).toLowerCase().replace(/[’`]/g, "'").trim(); delete r.habit; }
  const put = (k, v) => { if (r[k] !== undefined) return false; r[k] = v; return true; };
  if (d.mode === 'may' || d.mode === 'only') r.do ??= 'ban'; else if (d.mode !== 'fix') r.do ??= d.mode === 'must' ? 'require' : 'ban';
  if (r.act === 'home') { if (r.do === 'require' ) { r.do = 'ban'; r.act = 'loiter'; r.at = ['street']; } else return []; }
  if (r.act === 'goto') { r.act = r.do === 'require' ? 'attend' : 'enter';
    if (r.at?.join() === 'street') { if (r.do === 'require') return []; r.act = 'loiter'; } }
  if (r.act === 'noise' && r.quiet) { if (r.do !== 'require') return []; r.do = 'ban'; } delete r.quiet;
  if (d.weekly && r.amt && !g.per && !g.daily) { r.amt.per = 'week';
    if (!d.notes?.length) notes.add('You did not say how often. I have put every week.'); }
  if (d.licence) { if (r.do !== 'ban') return []; r.do = 'license'; if (d.licence.p) r.amt = sum(d.licence, notes); }
  if (g.each) { const a = r.amt; if (a?.unit === 'item' && !a.each) { if (g.each === 'household') a.each = 'household'; } else return [];
    }
  if (g.per) { if (!r.amt || r.amt.per || r.amt.of) return [];
    if (g.per === 'day' && r.act === 'work' && r.amt.unit !== 'hour') return [];
    if (r.act === 'sell' && r.amt.unit !== 'item' && r.do !== 'tax' && r.do !== 'bounty') return []; r.amt = { ...r.amt, per: g.per }; }
  if (g.daily) { if (r.do === 'require' && r.amt === undefined &&
    ['buy', 'sell', 'make', 'drink', 'give', 'catch', 'kill'].includes(r.act) && r.obj) r.amt = { n: 1, unit: 'time', per: 'day' };
    else if (r.amt && !r.amt.per && !r.amt.of && ['cap', 'ration', 'require', 'floor', 'subsidise'].includes(r.do) &&
      r.amt.unit === 'item') r.amt.per = 'day'; }
  if (g.often) { if (r.amt || g.per || g.daily) return []; const { n, per } = g.often, amt = { n, unit: 'time', per };
    if (r.do === 'require' && !g.over && !g.most) r.amt = amt;
      else if ((r.do === 'ban' && g.over) || (g.most && (d.mode === 'may' || d.mode === 'only'))) { r.do = 'cap'; r.amt = amt;
      } else return []; }
  if (r.act === 'work' && r.amt?.unit === 'hour' && !r.amt.per) { r.amt = { ...r.amt, per: 'day' };
    notes.add('You did not say in what time. I have put in a day.'); }
  if (g.price) { if (r.act !== 'sell' && r.act !== 'buy' && r.act !== 'rent') return []; const f = priced(r, g.price, d.mode, notes);
    if (!f) return []; r = f; }
  if (g.to && !what.includes('to')) { if (!put('to', g.to)) return []; }
  if (g.by && !what.includes('by')) { for (const k of Object.keys(g.by)) if (!put(k, g.by[k])) return []; }
  if (g.at && !what.includes('at')) { if (r.act === 'open' && !r.who && !r.at && g.at.length === 1 && PLACED.has(g.at[0])) r.who =
    [g.at[0] === 'tavern' ? 'tavernkeeper' : 'baker']; else if (!put('at', g.at)) return []; }
  if (r.do === 'ban' && r.act === 'own' && r.at?.length && g.beside) return [];
  const un = [...(r.unless ?? []), ...g.unless.map((u) => ({ ...u }))], late = [];
  for (const k of what) if (k === 'at') un.push({ at: g.at }); else if (k === 'to') un.push({ to: g.to });
    else if (k === 'by') un.push(g.by);
  const p = d.pen ?? g.pen; if (d.pen && g.pen) return []; if (p) { r.pen = penOf(p, notes); if (!r.pen) return []; }
    if (g.reward) r.reward = sumOr(g.reward, notes); if (g.weeks) { if (r.weeks) return []; r.weeks = g.weeks; }
  if (r.age) { notes.add('A child is anybody under 12, in this office.'); delete r.age; }
  if (g.season) r.when = { ...r.when, season: g.season }; let days = g.days, alts = [r];
  if (what.includes('days') || what.includes('time')) {
    if (r.do !== 'ban') return [];
    const hs = what.includes('time') ? (g.time.from && !g.time.to ? hoursOf({ to: g.time.from }, r, true).map((h) => ['ban', h]) :
      g.time.to && !g.time.from ? hoursOf({ from: g.time.to }, r, true).map((h) => ['ban', h])
      : hoursOf(g.time, r, true).map((h) => ['schedule', h])) : [['schedule', null]];
    alts = hs.map(([how, h]) => ({ ...r, do: how, when: { ...r.when, ...(h && { hours: h }), ...(days && { days }) } })); days = null;
    if (g.time && !what.includes('time')) return [];
  } else if (g.time) { alts = hoursOf(g.time, r).map((h) => ({ ...r, when: { ...r.when, hours: h } })); if (!alts.length) return []; }
  if (days) alts = alts.map((x) => ({ ...x, when: { ...x.when, days } }));
  const outs = alts.map((x) => { const u = un.map((s) => { if (!s.time) return s; const h = hoursOf(s.time, x)[0];
    return { ...omit(s, 'time'), when: { ...s.when, hours: h } }; });
    if (u.some((s) => s.free)) { if (x.do !== 'ban' || u.length > 1) return null; const f = u[0].free;
      return { ...x, do: 'license', ...(f.p && { amt: sum(f, notes) }) }; }
    return u.length ? { ...x, unless: u } : x; });
  return outs.includes(null) ? [] : outs.map((x) => [x, ...late]);
}
/** "for more than 2 shillings", after a ban or an order. */
function priced(r, { op, m }, mode, notes) {
  const amt = sum(m, notes), step = (n) => { const six = (amt.unit === 'coin' ? amt.n * 2 : amt.n) + n;
    return six % 2 ? { n: six, unit: 'sixpence' } : { n: six / 2, unit: 'coin' }; }, act = r.act === 'rent' ? 'rent' : 'sell';
  const as = (how, a) => ({ ...omit(r, 'do', 'amt'), do: how, act: r.who?.[0] && r.act === 'buy' ? 'buy' : act, amt: a }),
    no = mode === 'ban';
  if (r.amt) return null;
  if (no) return op === 'over' ? as('cap', amt) : op === 'under' ? as('floor', amt) : op === 'least' ?
    (m.p < 6 ? null : as('cap', step(-1))) : null;
  if (mode !== 'must' && mode !== 'only' && mode !== 'may') return null;
  return op === 'most' ? as('cap', amt) : op === 'least' ? as('floor', amt) : op === 'under' ? (m.p < 12 ? null : as('cap', step(-1))) :
    op === 'over' ? as('floor', step(1)) : op === 'is' && (m.p === 0 || mode === 'must') ? as('cap', amt) : null;
}
/** A fine, or something worse. */
function penOf({ m, ...p }, notes) { if (!m) return p; if (m.p <= 0) return null; const a = sum(m, notes);
  return { ...p, n: a.n, ...(a.unit !== 'coin' && { unit: a.unit }) }; }
const sumOr = (m, notes) => { const a = sum(m, notes); return a.unit === 'coin' ? a.n : a; };

// ---- a whole text ----------------------------------------------------------------------------------------------------------------
const STOP = new Set(['.', ',', ';', ':', '!', '(', ')']), AND = new Set(['and', 'but', 'also', 'then', 'plus', 'or', 'nor']);
const past = (i) => { while (T[i] && STOP.has(T[i].w)) i++; return i; };
const TOO_MANY = 60;
/** The tails from word i: every way to go on until the clause ends. */
function tailsFrom(i, depth = 0) {
  const o = [[i, []]]; if (depth > 6 || i >= T.length) return o;
    const from = uniq([i, past(i), is(past(i), 'and', 'but') ? past(i) + 1 : i]);
  for (const j of from) for (const [k, v] of slotTail(j)) for (const [e, l] of tailsFrom(k, depth + 1)) {
    if (o.length > TOO_MANY) return o; o.push([e, [v, ...l]]); }
  return o;
}
const slotTail = (i) => { const k = `tail ${i}`; if (!memo.has(k)) memo.set(k, attempt(TAIL, i)); return memo.get(k); };
/** Every complete reading of the text from word i on: lists of clauses. */
function clauses(i, last, depth) {
  const o = []; if (depth > 3) return o;
  const heads = [[i, []]]; for (const [j, v] of slotTail(i)) if (!v.pen && !v.why) { const k = past(j); heads.push([k, [v]]);
    for (const [m, w] of slotTail(k)) if (!w.pen && !w.why) heads.push([past(m), [v, w]]); }
  for (const [h, lead] of heads) for (const [j, d] of lawsAt(h, last, is(i - 1, 'but'))) for (const [k, l] of tailsFrom(j)) {
    if (o.length > TOO_MANY) return o; const c = { d, tails: [...lead, ...l] }, e = past(k); if (e >= T.length) { o.push([c]); continue; }
    if (e === k && !AND.has(T[k].w)) continue; const next = AND.has(T[e].w) ? (AND.has(T[e + 1]?.w) ? e + 2 : e + 1) : e;
    for (const rest of clauses(next, d, depth + 1)) o.push([c, ...rest]);
  }
  return o;
}
/** What a clause can say from word i. last: the clause before, for "and may not sell cake", which has no subject of its own. */
function lawsAt(i, last, but) {
  const l = attempt(LAW, i).flatMap(([j, v]) => (Array.isArray(v) ? v : [v]).map((d) => [j, d]));
    if (!last) return l.filter(([, d]) => !d.follows);
  return l.flatMap(([j, d]) => { if (!d.follows) return [[j, d]]; if (but && d.bare) return []; const v = d.follows(last);
    return v ? [[j, v]] : []; });
}
/** "No noise and no drinking after ten": is the noise forbidden all day? Both ways are kept, and the player is asked. */
function shared(list) {
  const last = list.at(-1), own = last.tails.filter((t) => t.time || t.days || t.season || t.at);
    if (list.length < 2 || !own.length || list.some((c) => c.d.change || c.d.mode !== 'ban' || c.d.subject)) return [list];
  if (list.slice(0, -1).some((c) => c.tails.some((t) => !t.fill && !t.why))) return [list];
    return [list.map((c) => (c === last ? c : { ...c, tails: [...c.tails, ...own] })), list];
}
const same = (a, b) => J(a.rules.map(canon)) === J(b.rules.map(canon)) && J(a.changes) === J(b.changes);

/**
 * The laws this text can be, if the grammar has a place for every word of it: { options: [{ rules, changes, left, guesses }], say }, or
  * null.
 * One option: that is what it says. More: it can be read more than one way. left: the player's own words, not used. say: 'noLaw' when it
 * speaks of a law that the book does not hold.
 */
export function plain(text, { book = [] } = {}) {
  const t = tokens(text); if (!t?.length || t.length > 60) return null; T = t; memo = new Map(); BOOK = book;
  const asked = T.at(-1).w === '?'; while (T.at(-1) && (STOP.has(T.at(-1).w) || T.at(-1).w === '?')) T = T.slice(0, -1);
  if (T.some((x) => x.w === '?')) return null;
  let i = past(0), begged = false; for (let k = 0; k < 6; k++) { const hit = attempt(FILLS, i).sort((a, b) => b[0] - a[0])[0];
    if (!hit) break; begged ||= hit[1].ask; i = past(hit[0]); }
  if (asked && !begged) return null; if (i >= T.length) return null;
  const options = []; let say = ''; const all = clauses(i, null, 0), least = Math.min(...all.map((l) => l.length));
  for (const list of all.filter((l) => l.length === least || l.every((c) => !c.d.said)).flatMap(shared)) {
    let alts = [{ rules: [], changes: [], left: [], notes: new Set() }];
    for (const { d, tails } of list) {
      const left = tails.filter((x) => x.why).map((x) => text.slice(...x.why).trim());
      if (d.change) { const notes = new Set(), c = tails.some((x) => !x.fill && !x.why) ? null : inBook(d.change, notes);
        if (!c) { alts = []; break; }
        if (c.missing) say = 'noLaw'; alts = alts.map((a) =>
          ({ ...a, changes: [...a.changes, c], left: [...a.left, ...left], notes: new Set([...a.notes, ...notes]), missing: a.missing ||
          c.missing })); continue; }
      const notes = new Set(d.notes ?? []), ways = settleOn({ ...d, text }, tails, notes);
      alts = alts.flatMap((a) => ways.map((r) => ({ ...a, rules: [...a.rules, ...r], left: [...a.left, ...left], notes:
        new Set([...a.notes, ...notes]) })));
    }
    // a fine at the end speaks for the clauses before it
    const fine = list.length > 1 && list.at(-1).tails.find((x) => x.pen)?.pen;
    for (const a of alts) {
      if (a.missing) { continue; } if (fine) for (const r of a.rules) if (!r.pen && FINED.has(r.do)) r.pen = penOf(fine, a.notes);
      for (const r of a.rules) if (r.pen && !FINED.has(r.do)) delete r.pen, a.bad = true;
      const rules = a.rules.map(tidy); if (a.bad || rules.length > 4 || a.changes.length > 2 ||
        rules.some((r) => validateRule(r).length) || a.changes.some((c) => validateChange(c).length)) continue;
      const o = { rules, changes: a.changes, left: uniq(a.left), guesses: [...a.notes], own: rules.some((r) => r.act === 'custom') };
        if (o.rules.length + o.changes.length && !options.some((x) => same(x, o))) options.push(o);
    }
  }
  // the player's own words are kept only when nothing of ours will do
  if (options.some((o) => !o.own)) for (let k = options.length; k--;) if (options[k].own) options.splice(k, 1);
  // "brush their teeth twice a day": twice a day is no part of the habit when it can be a count
  const said = options.map((o) => o.own && o.rules.length === 1 && o.rules[0].words);
    if (options.length > 1 && said.every(Boolean)) { const least = said.reduce((a, b) => (b.length < a.length ? b : a));
    if (said.every((w) => w.startsWith(least))) for (let k = options.length; k--;) if (said[k] !== least) options.splice(k, 1); }
  return options.length ? { options: options.map((o) => omit(o, 'own')), say: '' } : say ? { options: [], say } : null;
}
const FINED = new Set(['ban', 'require', 'cap', 'floor', 'ration', 'schedule', 'license']);
/** Key order and leavings. */
function tidy(r0) {
  const r = { ...r0 }; for (const k of Object.keys(r)) if (r[k] === undefined || (Array.isArray(r[k]) && !r[k].length)) delete r[k];
  if (r.do === 'cap' && r.amt?.unit === 'item' && r.amt.per && ['buy', 'own', 'drink'].includes(r.act) && r.obj &&
    r.amt.per !== 'item') { if (r.act !== 'drink') { r.do = 'ration'; delete r.act; } }
  if (r.at?.join() === 'town') delete r.at; if (r.who?.join() === 'everyone') delete r.who; return r;
}
/** The law in the book that this speaks of: "scrap the tax on gin", "double the bounty". missing: there is none. */
function inBook({ op, find, set }, notes) {
  const { do: kinds, ...rest } = find, tries = kinds ? kinds.map((k) => ({ do: k, ...rest })) : Object.keys(rest).length ? [rest] :
    BOOK.length === 1 ? [{ id: BOOK[0].id }] : []; if (!tries.length) return BOOK.length ? null : { missing: true };
  const f = tries.find((x) => findLaws(x, BOOK).length); if (!f) return { missing: true }; if (!set) return { op, find: f };
  const old = findLaws(f, BOOK).flatMap((l) => l.rules).find((r) => (!f.do || r.do === f.do) && r.amt)?.amt;
    if (!old || !['coin', 'sixpence'].includes(old.unit)) return null;
  const amt = set.amt ? sum(set.amt.m, notes) : sum({ p: Math.max(6, (old.unit === 'coin' ? old.n * 12 : old.n * 6) * set.times) },
    notes); return { op, find: f, set: { amt: { ...omit(old, 'n', 'unit'), ...amt } } };
}
const FILLS = ready(FILL);
learn(words);
export const heardWords = () => [...words];
