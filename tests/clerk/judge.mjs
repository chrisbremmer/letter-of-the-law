// Is a reading right? Shared by everyday.mjs and plain.test.mjs. Strict on what a player would notice: the direction, the sum, the thing, who, where
// and when. Lenient on what nobody typed: the clerk's own six shillings, when a night ends, "tavern keepers" against "in the tavern".
import { readFileSync } from 'node:fs';
import { canon, changeFromShort, findLaws, fromShort, upgrade, validateChange, validateRule } from '../../game/clerk/rules.js';

const J = JSON.stringify, CHANGE = /^(?:repeal|suspend|amend|exempt) /, KEEPER = { tavern: 'tavernkeeper', bakery: 'baker', mill: 'miller' };
const DEEDS = new Set(['open', 'music', 'noise', 'gamble', 'work']);
/** "a ; b || c" -> [{ rules, changes }], or null for "?" */
export function gold(text) {
  if (text.trim() === '?') return null;
  return text.split('||').map((one) => { const o = { rules: [], changes: [] };
    for (const s of one.split(' ; ').map((x) => x.trim())) if (CHANGE.test(s)) o.changes.push(changeFromShort(s)); else o.rules.push(...fromShort(s)); return o; });
}
/** file: one of ours, or "lab:dev" or "lab:held-now", the practice laws with the readings that their labellers accept. Never held-final. */
export function load(file) {
  if (file.startsWith('lab:')) { const dir = file.slice(4); if (!['dev', 'held-now'].includes(dir)) throw new Error('that set is not for practice');
    const at = (f) => readFileSync(new URL(`../../lab/laws/${dir}/${f}`, import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    return (dir === 'dev' ? [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `dev-${k}`) : ['held-1', 'held-3', 'held-5']).flatMap((k) => { const seen = new Map(at(`${k}.labels.jsonl`).map((x) => [x.id, x.accept ?? []]));
      return at(`${k}.jsonl`).map(({ id, text }) => { const l = (seen.get(id) ?? []).map((a) => ({ rules: [].concat(a).filter((x) => x?.do).map(upgrade), changes: [].concat(a).filter((x) => x?.op) })); return { text, want: l.length ? l : null }; }); }); }
  return readFileSync(new URL(file, import.meta.url), 'utf8').split('\n').filter((l) => l.trim() && l[0] !== '#').map((l) => {
    const i = l.indexOf(' | '), text = l.slice(0, i), want = gold(l.slice(i + 3));
    for (const w of want ?? []) for (const e of [...w.rules.map((r) => (/"n":"\*"/.test(J(r)) ? [] : validateRule(r))), ...w.changes.map((c) => validateChange(c))]) if (e.length) throw new Error(`${text}: ${e}`);
    return { text, want }; });
}
function form(r0) {
  const r = canon(r0); for (const s of [r, ...(r.unless ?? [])]) {
    if (s.at?.length === 1 && KEEPER[s.at[0]] && (s !== r || DEEDS.has(r.act))) { s.who = [KEEPER[s.at[0]]]; delete s.at; }
    if (s.who?.join() === 'household' || s.who?.join() === 'everyone') delete s.who; }
  // a child is whoever is under twelve, in this office
  if (r.if?.length === 1 && r.if[0].k === 'age' && r.if[0].op === 'lt' && r.if[0].n === 12 && (!r.who || r.who.join() === 'child')) { r.who = ['child']; delete r.if; }
  if (r.act === 'open' && r.obj === 'shop') delete r.obj;
  if (r.act === 'open' && r.who?.join() === 'shopkeeper') delete r.who;
  if (r.act === 'open' && r.who?.join() === 'baker' && r.obj) delete r.obj;
  if (r.act === 'enter' && r.at?.join() === 'street') r.act = 'loiter';
  if (r.act === 'own' && r.amt?.unit === 'item') { if (r.do === 'require' && r.amt.n === 1) delete r.amt; else delete r.amt.each; }
  if (r.do === 'require' && r.amt?.per === 'day' && r.amt.unit === 'time') r.amt.unit = 'item';
  if (r.act === 'report' && r.about) r.about = { smuggler: 'smuggle', thief: 'steal' }[r.about] ?? r.about;
  if (r.act === 'rent') { r.obj ??= 'house'; if (r.amt?.per === 'week') delete r.amt.per; }
  if (r.who?.join() === 'rich' && r.do === 'tax' && r.act === 'earn') delete r.act;
  if (r.who?.join() === 'landlord' && ['rent', 'raise', 'evict'].includes(r.act)) delete r.who;
  if (r.who?.join() === 'employer' && ['pay', 'hire', 'dismiss'].includes(r.act)) delete r.who;
  if (r.act === 'loiter' && r.at?.join() === 'street' || r.act === 'leave' && r.at?.join() === 'home') { r.act = 'loiter'; delete r.at; }
  if (['smuggle', 'lend', 'swap'].includes(r.act) && r.obj === 'goods' || r.act === 'drink' && r.obj === 'drink') delete r.obj;
  return r;
}
const near = (a, b) => Math.min((a - b + 24) % 24, (b - a + 24) % 24);
/** Hours: each end within an hour of the other. A night that nobody ended may end from 4 to 8. */
const hours = (g, w) => J(g) === J(w) || (g && w && (near(g[0], w[0]) <= 1 || ([g, w].every((h) => h[0] <= 8 || h[0] >= 20) && h1(g, w))) && (near(g[1], w[1]) <= 1 || (g[1] >= 4 && g[1] <= 8 && w[1] >= 4 && w[1] <= 8)));
/** "Before noon": when the day starts was not said. */
const h1 = (g, w) => g[1] === w[1] && g[1] > 8 && g[1] < 20;
const star = (g, w) => (w === undefined || g === undefined ? g === w : Object.keys({ ...g, ...w }).every((k) => (k === 'n' && w.n === '*') || J(g[k]) === J(w[k])));
function sameRule(g0, w0) {
  const g = form(g0), w = form(w0), gh = g.when?.hours, wh = w.when?.hours; if (!hours(gh, wh)) return false;
  if (!star(g.amt, w.amt)) return false;
  if (!w.pen && J(g.pen) === J({ kind: 'fine', n: 6 })) delete g.pen;
  if (g.pen && w.pen && [].concat(g.pen)[0].kind === 'jail' && !w.pen.n) g.pen = w.pen;
  for (const r of [g, w]) { delete r.amt; if (r.when) { delete r.when.hours; if (!Object.keys(r.when).length) delete r.when; } }
  const flat = (v) => (Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, flat(v[k])]) : v), key = (r) => J(flat(r)); return key(g) === key(w);
}
const spread = (l) => l.flatMap((r) => (Array.isArray(r.obj) ? r.obj.map((obj) => ({ ...r, obj })) : [r]));
function sameChange(g, w, book) {
  const ids = (c) => findLaws(c.find, book).map((l) => l.id).join();
  return g.op === w.op && ids(g) === ids(w) && J(g.set ?? 0) === J(w.set ?? 0) && J(g.scope ?? 0) === J(w.scope ?? 0) && g.weeks === w.weeks;
}
/** Does this sheet say one of the things wanted? */
export function right(sheet, want, book = []) {
  if (!sheet || !want) return false; const g = spread(sheet.rules);
  return want.some((w0) => { const w = spread(w0.rules); return g.length === w.length && sheet.changes.length === w0.changes.length
    && w.every((x) => g.some((y) => sameRule(y, x))) && w0.changes.every((x) => sheet.changes.some((y) => sameChange(y, x, book))); });
}
