// The clerk without Claude. Plain words in, up to three laws out, best first, with what was left out, and a sentence-builder already filled.
//   ready()                          once, at start, off the page's own thread. Then every read is quick
//   read(text, { have, book, week }) have: Set of engine features built, or null for all. book: [{ id, rules, text }]. week: a law for this week, for when nothing is understood
// Result: { status, offers, left, builder, say, reply }
//   status   sure | unsure | wish | change | stuck
//   offers   [{ rules | changes, lost, guesses, p }]. lost: plain sentences. guesses: what the clerk filled in. p: how likely this is the one, among these
//   left     [{ a, b, text }] the player's words that the first offer does not use, to strike out
//   builder  { rule, slots: [{ k, value, heard, a, b, alts }] } always a valid law
//   reply    the same in the shape Claude answers in, already through validateReply
import { applyChange, findLaws, fromShort, needs, objs, parts, settle, validateChange, validateReply, validateRule } from '../rules.mjs';
import { wishReply } from '../wishes.mjs';
import { hear, ready as openEars } from './hear.mjs';
import { copy, cover, useShort, J } from './offer.mjs';
import { pick, rank, weigh } from './model.mjs';
import { setSlot, slots, runs, tray } from './builder.mjs';
import { audit, tooHigh } from './audit.mjs';
import * as W from './weights.mjs';
const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-<=>?@^_{}';
let model = null;
export function MODEL() {
  if (model) return model; const at = new Map([...A].map((c, i) => [c, i])), words = new Map();
  for (const l of W.words.split('\n')) { const i = l.indexOf('\t'), s = l.slice(i + 1), w = []; for (let k = 0; k < s.length; k += 2) w.push(at.get(s[k]), (at.get(s[k + 1]) - 40) / 5); words.set(l.slice(0, i), w); }
  const cut = l => { const i = l.lastIndexOf(' '); return [l.slice(0, i), +l.slice(i + 1)]; };
  useShort(fromShort); openEars(W.known.split(' '));
  return model = { M: { classes: W.classes.split(' '), nd: W.nd, words, count: new Map(W.count.split('\n').map(cut)) }, R: Object.fromEntries(W.rank.split('\n').map(cut).map(([k, w]) => [k, w / 100])) };
}
const WARM = ['No one may sell bread or fish in the market after ten at night, except bakers. Fine: 10 coins.', 'pay 2 coins for every rat and geese must stay in the yard', 'be nice to each other', 'rent may not rise by more than a tenth', 'everyone must hop to work on fridays', 'if you steal you go to jail', 'the granary gives the poor a loaf a day', 'cancel the last law'];
export function ready() { MODEL(); for (let k = 0; k < 4; k++) for (const t of WARM) read(t); }

/** How sure the scorer must be of its first law before the clerk reads it out as the law. Set on writers it had not seen. */
export const SURE = { p: .8, gap: .5 };
const PLAIN = new Set('a an the and or but of in on at to for by with from as is are be been being was were am do does did not no nor so than that this these those it its he she they them their his her him you your we our us i my me who whom whose which what when where while if then there here all any each every some such only just also too very really please shall should must may can could would will might have has had got get gets one ones up out off over under into about own more most less same other another hereby henceforth law laws rule illegal legal allowed permitted required forbidden banned ban everyone everybody anyone anybody nobody people person persons residents town island coin coins shilling shillings fine fined pay pays paid cost costs now ok okay right well because cuz until unless except make made let them again ever never always keep keeps start starts % percent also from get am pm o clock else someone somebody there theres'.split(' '));
/** The stretches of the player's words that this law leaves out. */
function leftOut(H, E, cand) {
  const T = H.T, used = new Uint8Array(T.length), tagged = new Uint8Array(T.length); if (cand.changes || cand.src === 'wish') return [];
  for (const r of cand.rules) { for (const [i, ok] of cover(r, E, cand.use)) { tagged[i] = 1; if (ok) used[i] = 1; } if (r.act === 'custom') { const w = new Set(r.words.split(' ')); T.forEach((x, i) => { if (w.has(x.w)) used[i] = 1; }); } if (r.pen) T.forEach((x, i) => { if (H.seg[i] === 'pen') used[i] = 1; }); if (r.unless) T.forEach((x, i) => { if (H.seg[i] === 'exc' && !tagged[i]) used[i] = 1; }); }
  const F = new Set((JSON.stringify(cand.rules).match(/\d+/g) ?? []).map(Number)); for (const n of H.nums) if (F.has(n.n)) for (let i = n.i; i < (n.j ?? n.i + 1); i++) used[i] = 1; T.forEach((x, i) => { if (x.aside) used[i] = 1; if (H.seg[i] === 'why') used[i] = 1; });
  for (const t of H.tags) if (t.k === 'm') for (let i = t.i; i < t.j; i++) if (!tagged[i]) used[i] = 1; for (const t of H.times) if (cand.rules.some(r => r.when?.hours || r.unless?.some(u => u.when?.hours))) for (let i = t.i; i < t.j; i++) used[i] = 1;
  if (cand.rules.some(r => r.if?.some(c => c.k === 'stock')) && E.cond.some(c => c.short)) T.forEach((x, i) => { if (/^(?:shortage|famine|short|scarce|starving|runs?|low|enough)$/.test(x.w)) used[i] = 1; });
  // an arrest is only in the law if a penalty is
  if (!cand.rules.some(r => r.pen)) T.forEach((x, i) => { if (/^(?:arrest|arrests|arrested|jail|jailed|punish|punished)$/.test(x.w)) used[i] = 0; });
  const out = []; let from = -1, to = -1; const end = () => { if (from >= 0) { const a = T[from].a, b = T[to].b; out.push({ a, b, text: H.text.slice(a, b) }); } from = -1; };
  T.forEach((x, i) => { if (/^[.;:!?]$/.test(x.w)) return end(); if (/^[,()"]$/.test(x.w)) return; if (used[i]) return end(); if (PLAIN.has(x.w) && !x.num) return; if (from < 0) from = i; to = i; }); end(); return out;
}
const clean = s => s.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
const cutTo = (t, n) => t.length > n ? t.slice(0, n - 4).replace(/\s+\S*$/, '') + ' …' : t;
/** What this offer changes, worst first, in at most `room` lines. Whatever will not fit is counted, never dropped in silence. */
function losses(left, told, room = 4) {
  const T = told.map(x => x.text), q = left.map(x => clean(x.text)).filter(Boolean); if (!T.length && !q.length) return ['I have used every word I know.'];
  const keep = q.length ? Math.min(T.length, Math.max(1, room - Math.min(q.length, 2))) : Math.min(T.length, room), out = T.slice(0, keep), n = room - out.length, over = T.length - keep;
  if (q.length <= n) out.push(...q.map(t => `It leaves out “${cutTo(t, 90)}”.`)); else if (n > 0) { out.push(...q.slice(0, n - 1).map(t => `It leaves out “${cutTo(t, 90)}”.`)); const rest = q.slice(n - 1), two = rest.slice(0, 2).map(t => `“${cutTo(t, 36)}”`), more = rest.length - two.length; out.push(`It leaves out ${more ? `${two.join(', ')} and ${more} more ${more === 1 ? 'piece' : 'pieces'}` : two.join(' and ')}.`); }
  if (over > 0 && out.length) { const l = out.length - 1, s = `${out[l].replace(/\.$/, '')}, and ${over} other ${over === 1 ? 'thing' : 'things'}.`; out[l] = s.length <= 120 ? s : out[l]; } return out;
}
/** The changes to tell, once the ones already told by a quotation are taken out; and the quotations not already told by a change. */
function tell(H, E, c, rules) {
  const told = audit(H, E, rules, c), used = new Set(told.flatMap(x => x.used)), left = leftOut(H, E, c).filter(x => { const I = H.T.map((t, i) => i).filter(i => H.T[i].a >= x.a && H.T[i].b <= x.b && !/^[,()"%]$/.test(H.T[i].w) && !PLAIN.has(H.T[i].w)); return !I.length || I.some(i => !used.has(i)); });
  // the player's own phrase says more than the bare figure in it
  return { told: told.filter(x => x.k !== 'figure' || !x.used.every(i => left.some(l => H.T[i].a >= l.a && H.T[i].b <= l.b && l.b - l.a > H.T[i].b - H.T[i].a + 2))), left };
}

/** Bring a law within what the engine can run, saying what went. Null if nothing would do. */
function fitTo(r0, have) {
  if (runs(r0, have)) return { rule: r0, notes: [] }; let r = copy(r0); const notes = [], lack = q => needs(q).filter(f => !have.has(f)).length;
  const step = (f, note) => { if (!lack(r)) return; const q = copy(r); f(q); if (J(q) !== J(r) && !validateRule(q).length && lack(q) < lack(r)) { r = q; notes.push(note); } };
  step(q => { if (q.pen) q.pen = { kind: 'fine', n: 6 }; }, 'I can only fine, for now. I have put six shillings.'); step(q => { if (q.pen?.to) delete q.pen.to; }, 'Fines go to the town, for now.');
  step(q => { if (q.amt?.good) q.amt = { n: 1, unit: 'coin' }; }, 'I cannot hand out goods, for now. I have put one shilling.'); step(q => { if (q.amt?.of) q.amt = { n: 2, unit: 'coin' }; }, 'I cannot measure against today, for now. I have put two shillings.'); step(q => { if (q.amt?.each) delete q.amt.each; }, 'I count each person, not each house.');
  step(q => { if (q.when) { delete q.when.season; delete q.when.weather; if (!Object.keys(q.when).length) delete q.when; } }, 'I cannot wait for the weather. It holds every day.'); step(q => { delete q.unless; }, 'I have had to leave out the exception.'); step(q => { delete q.at; }, 'It holds everywhere, not only there.'); step(q => { delete q.if; }, 'I have had to leave out the condition.'); step(q => { delete q.after; }, 'It holds at all times, not only afterwards.'); step(q => { delete q.is; }, 'It covers everybody, whatever state they are in.'); step(q => { delete q.to; }, 'It does not say who receives.'); step(q => { delete q.that; }, 'It covers all of them.'); step(q => { delete q.who; }, 'It covers everybody.');
  return lack(r) ? null : { rule: r, notes };
}
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], say = n => COUNT[n] ?? String(n);
const guessOf = (c, r) => !c.guess || !r.amt ? [] : [r.amt.unit === 'coin' ? `The figure of ${say(r.amt.n)} ${r.amt.n === 1 ? 'shilling' : 'shillings'} is mine.` : `The figure of ${say(r.amt.n)}${r.amt.unit === 'pct' ? ' percent' : ''} is mine.`];

/** Things said to the book, not to the town: "make it two", "not on the docks", "no curfew this week". */
function toBook(H, E, book) {
  const t = H.whole.replace(/ [.!]$/, ''), out = [], last = book.at(-1)?.rules[0], n = H.nums[0], add = c => { if (!validateChange(c).length) out.push({ changes: [c], src: 'book', p: 1 }); };
  if (last && n && /^(?:no )?(?:actually |sorry |please |now )*(?:make|change|set|put|raise|lower|increase|cut) (?:it|that|the fine|the price|the limit|the reward|the amount|the tax)\b/.test(t)) { if (/^\S* ?\S* ?the fine/.test(t) || !last.amt && last.pen) add({ op: 'amend', find: { last: true }, set: { pen: { kind: 'fine', n: Math.round(n.n) } } }); else if (last.amt) add({ op: 'amend', find: { last: true }, set: { amt: { ...last.amt, n: Math.round(n.n), ...(n.unit === 'pct' && last.amt.unit !== 'pct' ? { unit: 'pct' } : {}) } } }); }
  if (last && /^(?:but |and |oh )*(?:not|except|unless|apart from|but not) /.test(t) && !E.acts.some(a => !a.weak && !H.tags.some(q => q.k === 'p' && q.i === a.i)) && H.T.length < 12) { const s = {}, w = H.tags.filter(x => x.k === 'w' && !x.weak).map(x => x.v), p = H.tags.filter(x => x.k === 'p' && !x.weak).map(x => x.v), o = H.tags.filter(x => x.k === 'o' && !x.weak).map(x => x.v), d = H.tags.filter(x => x.k === 'd').map(x => x.v); if (w.length) s.who = [...new Set(w)].slice(0, 6); else if (p.length) s.at = [...new Set(p)].slice(0, 6); else if (d.length) s.when = { days: [...new Set(d)].slice(0, 7) }; else if (o.length) s.obj = o[0]; if (Object.keys(s).length) add({ op: 'exempt', find: { last: true }, scope: s }); }
  const wk = /\bthis week\b|\bfor (?:a|1|one) week\b/.test(t) ? 1 : /\bfor (\d+) weeks?\b/.test(t) ? Math.min(52, +t.match(/\bfor (\d+) weeks?\b/)[1]) : 0;
  if (wk && /^(?:no|suspend|pause|lift|skip|forget|stop) /.test(t)) for (const f of [...E.objs.filter(o => o.v !== 'goods').map(o => ({ obj: o.v })), ...E.acts.map(a => ({ act: a.v }))]) if (findLaws(f, book).length) { add({ op: 'suspend', find: f, weeks: wk }); break; }
  return out;
}
const same = (a, b) => J(a.rules ?? a.changes) === J(b.rules ?? b.changes);

/** The builder's opening position: the first law, with each slot marked as heard or filled in, and other values the words suggest. */
function build(rule, H, E, have) {
  const T = H.T, span = (k, vs) => { const t = H.tags.find(t => t.k === k && vs.includes(t.v)); return t && { a: T[t.i].a, b: T[t.j - 1].b }; }, vals = (k, seg) => [...new Set(H.tags.filter(t => t.k === k && !t.weak && t.seg !== 'why' && (!seg || t.seg === seg)).map(t => t.v))];
  const heard = { who: () => rule.who && span('w', rule.who), is: () => rule.is && span('s', rule.is), act: () => span('a', [rule.act]), obj: () => rule.obj && span('o', objs(rule)), to: () => rule.to && (span('w', rule.to) ?? span('s', rule.to)), at: () => rule.at && span('p', rule.at), when: () => { if (!rule.when) return; const t = H.times[0] ?? H.tags.find(t => 'dhyx'.includes(t.k)); return t && { a: T[t.i].a, b: T[t.j - 1].b }; }, amt: () => { const n = rule.amt && H.nums.find(n => n.n === rule.amt.n || rule.amt.unit === 'pct'); return n && { a: T[n.i].a, b: T[(n.j ?? n.i + 1) - 1].b }; }, pen: () => { const i = H.seg.indexOf('pen'), j = H.seg.lastIndexOf('pen'); return i >= 0 ? { a: T[i].a, b: T[j].b } : undefined; }, do: () => { const t = H.tags.find(t => t.k === 'm' && ['neg', 'ban', 'must', 'max', 'min', 'reward', 'licence', 'tax', 'free'].includes(t.v)); return t && { a: T[t.i].a, b: T[t.j - 1].b }; } };
  const other = { who: () => vals('w').map(w => [w]), act: () => vals('a'), obj: () => vals('o'), at: () => vals('p').map(p => [p]), is: () => vals('s').map(s => [s]), do: () => ['ban', 'require'] };
  return { rule, slots: slots(rule).map(k => { const h = heard[k]?.(), alts = (other[k]?.() ?? []).filter(v => J(v) !== J(rule[k])).filter(v => { const s = setSlot(rule, k, v, 8); return s && runs(s.rule, have); }).slice(0, 4); return { k, value: rule[k], heard: !!h, ...(h && { a: h.a, b: h.b }), alts }; }) };
}
const HOME = () => ({ do: 'ban', act: 'noise', when: { hours: [22, 6] }, pen: { kind: 'fine', n: 6 } });

export function read(text, { have = null, book = [], week = null } = {}) {
  try { return reading(String(text ?? ''), have, book, week); } catch { const r = week ?? HOME(); return { status: 'stuck', offers: [], left: [], builder: { rule: r, slots: slots(r).map(k => ({ k, value: r[k], heard: false, alts: [] })) }, say: NOTHING, reply: { read: 'decline', rules: [], offers: [], say: NOTHING } }; }
}
const FIRM = 'It is firm. I need to know what it is about.', ALLOWS = 'Nothing forbids that now. I can write what people must do, or what they may not.', NOTHING = 'I can make nothing of this. Here is a law for you to alter.', NOLAW = 'I find no law like that in the book.';
function reading(text, have, book, week) {
  const { M, R } = MODEL(), H = hear(text); if (!H.T.some(x => /[a-z0-9]/i.test(x.w))) return stuck();
  const { E, cs } = weigh(H, M, R); rank(cs, R); const unk = cs.unk; let missed = false;
  // only what can be run, and only changes that would touch something
  let pool = []; for (const c of cs.slice(0, 120)) { if (c.changes) { if (c.changes.some(x => validateChange(x).length)) continue; if (!book.length || !c.changes.some(x => findLaws(x.find, book).length)) { if (c.p > .3) missed = true; continue; } if (!c.changes.every(x => applyChange(x, book).ok)) continue; pool.push(c); continue; }
    if (!have) { pool.push(c); continue; } const f = c.rules.map(r => fitTo(r, have)); if (f.some(x => !x)) continue; const rules = f.map(x => x.rule), notes = f.flatMap(x => x.notes), k = J(rules); if (!pool.some(p => J(p.rules) === k)) pool.push({ ...c, rules, notes, p: c.p * .6 ** notes.length }); }
  if (pool.some(c => c.changes)) missed = false; pool.sort((a, b) => b.p - a.p); const told = new Set(); pool = pool.filter((c, i) => { if (!c.rules || i > 60) return true; const k = c.rules.map(r => parts(r).law).join(' '); return !told.has(k) && told.add(k); }); pool.unk = unk; let best = pick(pool); const direct = book.length ? toBook(H, E, book) : []; if (direct.length) best = [...direct, ...best.filter(c => !direct.some(d => same(c, d)))].slice(0, 3);
  if (missed && book.length && !direct.length) best = [...book.slice(-3).reverse().map(l => ({ changes: [{ op: 'repeal', find: { id: l.id } }], src: 'book', p: .3 }))].filter(c => !c.changes.some(x => validateChange(x).length)).slice(0, 3);
  const named = H.tags.some(t => /[aowpst]/.test(t.k) && !t.weak), order = H.tags.some(t => t.k === 'm' && /^(?:neg|ban|must|max|min|licence|reward)$/.test(t.v)); const wish = wishReply(text, have);
  const body = H.T.filter(x => /[a-z]/.test(x.w) && !PLAIN.has(x.w)).length; if (order && !named && !body && !H.nums.length && !wish && !direct.length && !best.some(c => c.changes)) return stuck(FIRM);
  if (!best.length || !named && !order && !wish && !direct.length && !best.some(c => c.changes)) return stuck();
  // what no law can do is said first, with what a law can do beside it
  const missing = c => { if (c.src === 'wish') return false; const cue = pool.find(q => q.src === 'wish' && q.wish?.id === wish.theme)?.wish?.cues, l = leftOut(H, E, c).map(x => x.text).join(' | '); return !!cue && new RegExp(cue, 'i').test(l) || !!cue && (H.text.match(new RegExp(cue, 'i'))?.[0].split(/\s+/) ?? []).some(w => w.length > 3 && l.includes(w)); };
  if (wish && !best.some(c => c.changes) && !(wish.theme === 'weather' && !tooHigh(H))) { const no = wish.reply.read === 'decline', poor = c => c.src !== 'wish' && (no ? c.rules[0].act === 'custom' || audit(H, E, c.rules, c).reduce((s, x) => s + x.w, 0) + Math.min(3, leftOut(H, E, c).length) >= 2 : best.some(x => x.src !== 'wish') && best.filter(x => x.src !== 'wish').every(missing)), w = pool.filter(c => c.src === 'wish' && c.wish?.id === wish.theme).slice(0, 2); if (poor(best[0]) && w.length > 1) { const rest = best.filter(c => !w.some(x => same(x, c))); best = [...w, ...rest.slice(0, 1)]; best[0] = { ...best[0], p: Math.max(best[0].p, best[2]?.p ?? 0) }; } }
  if (wish && best.length && !best.some(c => c.src === 'wish') && !best.some(c => c.changes) && (best[0].p < .5 || unk >= .34)) { const w = pool.find(c => c.src === 'wish'); if (w) best = [...best.slice(0, 2), w]; }
  const offers = best.map(c => { if (c.changes) return { changes: c.changes, lost: ['It leaves the rest of the book alone.'], guesses: [], p: c.p, src: c.src }; const s = c.rules.map(settle), { told, left: l } = tell(H, E, c, c.rules), rules = s.map(x => x.rule), notes = c.notes ?? [], lost = c.src === 'wish' ? [...(c.lost ?? ['It leaves the rest of the wish alone.']).slice(0, 2), ...told.filter(x => x.k === 'pen').map(x => x.text)] : [...notes.slice(0, 3), ...losses(l, told, Math.max(1, 4 - notes.length)).filter((x, i, a) => !(notes.length && /^I have used/.test(x)))]; return { rules, sound: !told.length, lost: lost.slice(0, 4), guesses: [...new Set([...s.flatMap(x => x.guesses), ...c.rules.flatMap(r => guessOf(c, r))])], p: c.p, src: c.src, left: l }; }); // the page strikes out `left`
  const top = offers[0], gap = top.p - (offers[1]?.p ?? 0), isWish = !!wish && !(wish.theme === 'weather' && !tooHigh(H)) && (top.src === 'wish' || top.p < SURE.p && offers.some(o => o.src === 'wish')), left = top.left ?? [];
  const spoken = order || H.tags.some(t => t.k === 'a' && !t.weak) || top.rules?.[0].act === 'custom', status = top.changes ? 'change' : isWish ? 'wish' : spoken && top.sound && !left.length && top.p >= SURE.p && gap >= SURE.gap && !best[0].notes?.length ? 'sure' : 'unsure', base = offers.find(o => o.rules)?.rules[0] ?? week ?? HOME(), talk = missed && !direct.length ? NOLAW : isWish ? wish.reply.say : E.mood?.m === 'may' && !top.changes && !H.seg.includes('pen') ? ALLOWS : undefined;
  const bare = o => ({ ...(o.rules ? { rules: o.rules } : { changes: o.changes }), lost: o.lost }), exact = status === 'sure' || status === 'change'; let reply = isWish && offers.length > 1 ? { read: 'wish', rules: [], offers: offers.map(bare), say: wish.reply.say } : { read: exact ? 'exact' : 'nearest', ...(top.rules ? { rules: top.rules } : { rules: [], changes: top.changes }), ...(exact ? {} : { lost: top.lost }), offers: offers.slice(1).map(bare), ...(talk && { say: talk }) }; if (!validateReply(reply).ok) reply = null;
  for (const o of offers) { delete o.left; delete o.src; delete o.sound; } return { status, offers, left, builder: build(base, H, E, have), ...(talk && { say: talk }), reply };
  function stuck(say = NOTHING) { const rule = week ?? HOME(); return { status: 'stuck', offers: [], left: [], builder: build(rule, H, { objs: [], acts: [] }, have), say, reply: { read: 'decline', rules: [], offers: [], say } }; }
}
export { setSlot, tray, slots };
