// The patterns of everyday laws, for plain.js: how people order, forbid, price, tax and pay, and the tails a law may have.
// A pattern is words, (a|b), an optional ?, and {slot} or {slot:name}. The function beside it says what was meant, or null for "not
// that".
// Money stays as it was typed, { m: { p: pence } }, until plain.js writes it down. A clause is { mode, rules, ... }: see settleOn in
// plain.js.
import { all, BEASTS, CATCH, GOODS, HELD, LEAST, MOST, OVER, POURED, TRADES, VERBS, WARES } from './plain-verbs.js';
import { each, HOUSE, kindOf, omit } from './plain-parts.js';
export { kindOf, VERBS };
export { DAYLIST, dayOf, PARTS, TIMES } from './plain-parts.js';
export { FILL, FREES, PEN, PRICED, SCOPES, TAILS } from './plain-tails.js';

// ---- how one of these is said in many ways -------------------------------------------------------------------------------------
export const ILLEGAL = '(illegal|forbidden|against the law|against the rules|a crime|an offence|not (allowed|permitted|ok|okay|legal)|' +
  'no longer (allowed|permitted|legal)|never allowed)';
export const BE = '(is|are|be|(is|are)? to be|(should|shall|must|will) be)', NOW = '(now|hereby|strictly|henceforth|totally|completely|absolutely)?';
export const DUTY = '(compulsory|mandatory|required|obligatory)', GETS =
  '(gets|get|receives|receive|earns|earn|is paid|are paid|is given|are given|(will|shall|should|must|can|is to|are to) (get|receive|earn|have|be paid|be given)|' +
  'wins|win|is owed|are owed|collects|collect|is rewarded with|are rewarded with|(is|are) to be paid)';

// ---- clauses --------------------------------------------------------------------------------------------------------------------------
export const FINED = ['evict', 'dismiss', 'steal', 'smuggle', 'hoard', 'fight', 'noise', 'insult', 'cheat', 'dump', 'mislabel', 'loiter', 'beg',
  'gamble', 'hide'], TRADED = ['sell', 'buy', 'own', 'make', 'import', 'export', 'rent', 'open', 'hire'];
export const LIMIT = (n, unit = 'item') => ({ n, unit });
/** One deed as a rule, for somebody who must, may not or may only do it. Null when the words do not go together. */
function rule(mode, who, v) {
  let m = mode; const r = { act: v.act, ...(v.obj && { obj: v.obj }), ...(v.that && { that: v.that }), ...(v.to && { to: v.to }),
    ...(v.at && { at: v.at }), ...(v.words && { words: v.words }), ...(v.quiet && { quiet: true }), ...(v.short && { short: true }), ...(v.age && { age: v.age }), ...(v.about && { about: v.about }) };
  if (v.bare) r.obj ??= 'goods'; for (const k of ['who', 'is', 'if', 'age', 'unless']) if (who[k]) r[k] = who[k];
  if (v.flip) { if (m === 'only' || m === 'may') return null; m = m === 'ban' ? 'must' : 'ban'; }
  if (v.landed && m === 'ban' && !all(v.obj, BEASTS)) r.act = 'import';
    if (r.act === 'loiter' && m === 'must' && who.who?.join() === 'guard') r.act = 'patrol';
  if (v.out) { if (m !== 'must') return null; m = 'ban'; }
  const l = v.lim, set = (how, n, unit) => { if (n < 0 || (how === 'floor' && n < 1)) return null; r.do = how;
    r.amt = LIMIT(n, unit ?? l?.unit); return r; }; let out = r;
  if (l) {
    if (m === 'ban') out = l.op === 'more' ? set('cap', l.n) : l.op === 'orMore' ? set('cap', l.n - 1) : l.op === 'less' ?
      set(r.act === 'own' ? 'require' : 'floor', l.n) : null;
    else if (m === 'must') out = l.op === 'least' || l.op === 'is' ? set('require', l.n) : l.op === 'most' || l.op === 'only' ?
      set('cap', l.n) : l.op === 'more' ? set('require', l.n + 1) : l.op === 'less' ? set('cap', l.n - 1) : null;
    else out = l.op === 'most' || l.op === 'only' || (m === 'only' && l.op === 'is') ? set('cap', l.n) : null;
    if (!out) return null;
  } else if (v.one && m === 'must' && who.each && r.act === 'own') { r.do = 'require'; r.amt = LIMIT(1); }
  if (who.each) { if (r.amt && r.act === 'own') r.amt.each = 'household';
    else if (r.act === 'own' && m === 'must') { r.do = 'require'; r.amt = { ...LIMIT(1), each: 'household' };
    } else if (r.act !== 'own') r.who = ['household']; }
  return { m, r: out };
}
/** Somebody, how, and what: the plain sentence. */
export function clause(mode, who, deeds, more = {}) {
  if (who.shop && deeds.some((v) => v.act === 'open' || v.act === 'goto')) return null;
  // a pig or a goose: he cannot tell which
  if ((mode === 'must' || mode === 'may') && deeds.some((v) => v.or)) return null;
  const l = deeds.map((v) => rule(mode, who, v)); if (l.includes(null) || new Set(l.map((x) => x.m)).size > 1) return null;
    const m = l[0].m, limits = l.some((x) => x.r.amt && (mode === 'may' || mode === 'only'));
  const till = deeds.some((v) => v.flip) && m === 'must'; const main = { mode: m, ...(till && { till }),
    ...(m === 'must' && deeds.some((v) => v.act === 'open' && !v.flip) && { opening: true }), rules: l.map((x) => x.r), subject:
    Boolean(who.who || who.is || who.if), limits, said: { mode, who }, closing:
    deeds.some((v) => v.flip || v.out || v.closing || v.act === 'home'), ...more };
  const v = deeds[0], rest = mode === 'only' && deeds.length === 1 && v.obj && v.obj !== 'goods' && !v.lim && !v.bare &&
    ['sell', 'buy', 'make', 'own', 'drink', 'eat'].includes(v.act);
  // "bakers may only sell bread": nothing else
  return rest ? [main, { ...main, rules: [{ do: 'ban', ...omit(l[0].r, 'obj'), obj: v.act === 'drink' ? 'drink' : 'goods', unless:
    [...(who.unless ?? []), { obj: v.obj }] }], mode: 'fix', plainOnly: true }] : main;
}
function speak({ subj: s, mode: m, dos }) {
  if (s.no) return m.m === 'ban' || m.m === 'only' || m.soft ? null : clause('ban', s, dos);
  if (s.only) return m.m === 'ban' || m.m === 'must' ? null : clause('ban', { unless: [omit(s.only, 'age')] }, dos, { alone: true });
  return clause(m.m, s, dos);
}
export const nobody = {}, ban = (c, dos, who = nobody) => clause('ban', who, dos);
/** A thing by itself, forbidden: animals and tools are kept, wares are sold, shops are open. */
export function banned(t) {
  const o = [].concat(t.obj), r = (act, more = {}) => ({ mode: 'ban', rules:
    [{ act, obj: t.obj, ...(t.that && { that: t.that }), ...more }] });
  if (t.state === 'dead') return null; if (t.that === 'loose') return all(o, BEASTS) ?
    { mode: 'ban', rules: [{ act: 'release', obj: t.obj }] } : null;
  if (all(o, new Set(['candle', 'lamp']))) return [{ ...r('own'), needs: 'notime' }, { ...r('light'), needs: 'time' }];
  if (o.join() === 'hat') return r('wear'); if (all(o, HELD)) return { ...r('own'), needs: 'notime' }; if (o.join() === 'fire') return r('light');
    if (all(o, POURED)) return [r('sell'), { ...r('drink'), needs: 'elsewhere' }]; if (all(o, WARES)) return r('sell');
  return o.join() === 'shop' ? r('open') : null;
}
/** "For every sack they bring in", when they pay: it comes in by sea. */
const landed = (t) => (all(t.obj, BEASTS) ? 'none' : 'import');
/** What is taxed when a thing is taxed: having it, or selling it. */
export const taxed = (t, how) => (how === 'none' ? null : how ? { act: how, obj: t.obj } : all(t.obj, new Set([...HELD, 'boat', 'house', 'cart'])) ?
  { act: 'own', obj: t.obj } : all(t.obj, WARES) || t.obj === 'goods' || t.obj === 'fire' ?
  { act: 'sell', obj: t.obj === 'fire' ? 'wood' : t.obj } : null);
export const tax = (what, a, who = {}, more = {}) => (what && (!a.m || a.m.p > 0) ?
  { mode: 'fix', rules: [{ do: 'tax', ...what, ...omit(who, 'each', 'no', 'only'), amt: a }], subject: Boolean(who.who), ...more } :
  null);
/** So much from everybody of a kind: a poll tax, once a week unless they say. */
export const poll = (who, a, notes = []) => (a.unit === 'pct' ? tax({ act: 'earn' }, a, who, { notes }) :
  tax({ act: 'live' }, a, who, { weekly: true, notes }));
export const earn = (act, t, m, who = {}, more = {}, about = null) => (m.p > 0 ?
  { mode: 'fix', rules: [{ do: 'bounty', act, ...(t && { obj: t.obj, ...(t.that && { that: t.that }) }), ...(about && { about }),
  ...omit(who, 'each'), amt: { m } }], subject: Boolean(who.who), ...more } : null);
/** Paid for a thing, without a word on how: it is handed in. A dead rat was killed. */
export const paidFor = (t, m, who, act) => earn(t.obj === 'fish' && act === 'import' ? 'catch' : act ?? (t.state === 'dead' ? 'kill' : 'surrender'), t, m, who);
export const doneFor = (v, m, who) => (v.lim || v.quiet || v.flip || ['goto', 'home'].includes(v.act) ? null :
  earn(v.act, v.obj && { obj: v.bare ? 'goods' : v.obj, that: v.that }, m, who, {}, v.about));
export const give = (who, m) => (m.p > 0 ? { mode: 'fix', rules: [{ do: 'subsidise', ...omit(who, 'each'), amt: { m } }] } : null);
const help = (t, n, who = {}) => (all(t.obj, new Set([...WARES, ...HELD])) ?
  { mode: 'fix', rules: [{ do: 'subsidise', act: 'buy', obj: t.obj, ...omit(who, 'each'), amt: { n, unit: 'pct' } }] } : null);
/** What a house gets on its table is given. A cat it gets is a cat it has to keep. */
const EATEN = new Set(['bread', 'fish', 'ale', 'food', 'meat', 'cheese', 'cake', 'grain', 'eggs', 'egg', 'soup', 'drink', 'wood', 'coal']);
const gift = (t, n, who) => ({ ...(BEASTS.has(t.obj) && { soft: 'I have none to hand out. The town can pay for one.' }), mode: 'fix', rules: [{ do: 'subsidise', obj: t.obj, ...omit(who, 'each'), amt:
  { ...LIMIT(n), ...(who.each && { each: 'household' }) } }] });
/** One of two readings, so that he asks which. */
const hard = ({ soft, ...c }) => c;
const mustKeep = (t, n) => ({ mode: 'fix', rules: [{ do: 'require', act: 'own', obj: t.obj, amt: { ...LIMIT(n ?? 1), each: 'household' } }] });
/** A price, a rent or a wage, held to a figure. x: { obj } | { rent } | { wage, who? } */
export function price(x, op, m, sure = true) {
  if (m.p === 0 && op !== 'is' && op !== 'most') return null;
    const r = x.rent ? { act: 'rent', obj: 'house' } : x.wage ? { act: x.who ? 'earn' : 'pay', ...(x.who && { who: x.who }) } :
    { act: 'sell', obj: x.obj };
  if (!x.rent && !x.wage && !all(x.obj, GOODS)) return null;
  const how = { over: ['floor', 6], under: ['cap', -6], most: ['cap', 0], least: ['floor', 0], is: [x.wage ? 'both' : 'cap', 0] }[op];
    const p = m.p + how[1]; if (p <= 0 && (p < 0 || op !== 'is') && op !== 'most') return null;
  const one = (d) => ({ do: d, ...r, amt: { m: { ...m, p } } });
    return sure ? { mode: 'fix', rules: how[0] === 'both' ? [one('floor'), one('cap')] : [one(how[0])], ...(x.wage && { waged: true }),
    subject: Boolean(x.who) } : null;
}
/** Against what it is today: 50 is half. up: a rise, so nobody may charge less. */
export const share = (x, n, up) => (n > 0 && n <= 1000 && (x.rent || x.wage || all(x.obj, GOODS)) ?
  { mode: 'fix', rules: [{ do: up ? 'floor' : 'cap', ...(x.rent ? { act: 'rent', obj: 'house' } : x.wage ? { act: 'pay' } :
  { act: 'sell', obj: x.obj }), amt: { n, unit: 'pct', of: 'now' } }] } : null);
const rise = (x, amt) => (x.wage ? null : { mode: 'fix', rules:
  [{ do: amt ? 'cap' : 'ban', act: 'raise', obj: x.rent ? 'house' : x.obj, ...(amt && { amt }) }] });
export const shut = (l, mode = 'ban') => ({ mode, rules: l.map((s) => ({ act: 'open', ...s })), closing: mode === 'ban' });
/** A place or a time said in the middle: "fighting in the street is illegal". */
export const within = (c, ...mids) => { const l = mids.filter(Boolean);
  return !c || !l.length ? c : Array.isArray(c) ? c.map((x) => ({ ...x, inner: l })) : { ...c, inner: l }; };
export const crime = { thief: { act: 'steal' }, smuggler: { act: 'smuggle' }, beggar: { act: 'beg' }, hoarder: { act: 'hoard', obj: 'goods' }, gambler: { act: 'gamble' }, cheat: { act: 'cheat' } };
export const punish = (dos, who, p) => { const c = clause('ban', who, dos); return c && !Array.isArray(c) ? { ...c, pen: p.pen } : null; };
/** "Anyone who sells cake pays a shilling": a trade is taxed, a crime is fined, and for the rest the player is asked. */
export function pays(dos, who, m, called) {
  const v = dos[0]; if (dos.length > 1 || v.lim || v.quiet || v.flip) return called ? punish(dos, who, { pen: { kind: 'fine', m } }) :
    null; const t = tax({ act: v.act, ...(v.obj && { obj: v.obj }), ...(v.at && { at: v.at }) }, { m }, who),
    f = punish(dos, who, { pen: { kind: 'fine', m } });
  if (called || FINED.includes(v.act)) return f; return TRADED.includes(v.act) ? t : [f, t].filter(Boolean);
}
export const amend = (find, set) => ({ change: { op: 'amend', find, set } }), strike = (find) => ({ change: { op: 'repeal', find } });
export const REPEAL = '(repeal|cancel|scrap|abolish|end|remove|undo|drop|revoke|delete|withdraw|get rid of|strike out|stop|no more|forget|lift|' +
  'do away with)',
  LAWWORD = '{lawword}';
export const X = '{priced}', WILL = '(must|should|shall|will|has to|have to|is to|are to)?',
  NEVER = '(may|must|can|should|shall|will) (not|never)|(is|are) not (allowed|permitted) to|(can|may) no longer',
  TOLL = '(must|shall|should|will|has to|have to|needs to|need to)?';
const EVERY = '(for|on)? {each}', TOWN = '(to the town|to the town chest|to the clerk|in tax|tax|to me)?';

export const LAWWORDS = kindOf;
export const LAWS = [
  // somebody must, may not, may only
  ['{subj} {mode} {dos}', speak],
  ['{subj} (is|are|should be|shall be|must be|will be) (forbidden from|not allowed|barred from) {doings}',
    ({ subj: s, doings }) => (s.no || s.only ? null : clause('ban', s, doings))],
  ['{subj} (do|does) not {dos}', ({ subj: s, dos }) => (s.no || s.only ? null : clause('ban', s, dos))],
    ['{subj} never {anys}', ({ subj: s, anys }) => (s.no || s.only ? null : clause('ban', s, anys))],
  ['{subj} (now)? {anys}', ({ subj: s, anys }) => (s.no ? clause('ban', s, anys) : s.only ?
    clause('ban', { unless: [omit(s.only, 'age')] }, anys, { alone: true }) : s.every ? clause('must', s, anys) : null)],
  ['{subj} (is|are)? (to be)? (allowed|permitted)? {doings}', ({ subj: s, doings }) => (s.no ? clause('ban', s, doings) : null)],
  ['{subj} (is|are)? (allowed)? {out}', ({ subj: s }) => (s.no ? clause('ban', s, [{ act: 'loiter', at: ['street'] }]) : null)],
    ['{subj} (home|indoors|inside|in)', ({ subj: s }) => (s.no || s.only ? null :
    clause('must', s, [{ act: 'home' }], { needs: 'time' }))],
  ['{subj} (is|are)? (allowed|permitted)? (in|at|on|into|inside) {where}',
    ({ subj: s, where }) => (s.no ? clause('ban', s, [{ act: 'goto', at: where }]) : s.only ?
    clause('ban', { unless: [omit(s.only, 'age')] }, [{ act: 'goto', at: where }], { alone: true }) : null)],
  ['{folk} (is|are|must be|shall be) (not (allowed|permitted)|forbidden|barred) (in|at|on|from|into|inside) {where}',
    ({ folk: f, where }) => clause('ban', f, [{ act: 'goto', at: where }])],
  ['(ban|bar) {folk} from {where}', ({ folk: f, where }) => clause('ban', f, [{ act: 'goto', at: where }])],
    ['keep {folk} (out of|off|away from) {where}', ({ folk: f, where }) => clause('ban', f, [{ act: 'goto', at: where }])],
  ['(ban|bar|stop|prevent|forbid) (people|anyone|everyone|{folk}) from {doings}',
    ({ folk: f, doings }) => clause('ban', f ?? nobody, doings)],
    ['stop (people|anyone|everyone|{folk}) {doings}', ({ folk: f, doings }) => clause('ban', f ?? nobody, doings)],
  ['do not (let|allow) (people|anyone|{folk}) (into|in|onto|on|inside|near) {where}',
    ({ folk: f, where }) => clause('ban', f ?? nobody, [{ act: 'goto', at: where }])],
    ['make {it} (illegal|forbidden|against the law)', ({ it }) => banned(it)],
    ['make {doings} (illegal|forbidden|against the law)', (c) => ban(c, c.doings)],
  ['do not (let|allow) (people|anyone|{folk}) (to)? {dos}', ({ folk: f, dos }) => clause('ban', f ?? nobody, dos)],
    ['let nobody {dos}', (c) => ban(c, c.dos)], ['make (sure)? (people|everyone|{folk}) {dos}',
    ({ folk: f, dos }) => clause('must', f ?? { every: true }, dos)],
  ['(do not|never) {dos}', (c) => ban(c, c.dos)],
    ['(stop|no|no more|ban|forbid|outlaw|prohibit|end|abolish|quit) (all|any|the)? {doings}', (c) => ban(c, c.doings)],
  [`(all|any)? {doings} {mid} {mid:m2}? ${BE}? ${NOW} ${ILLEGAL}`,
    ({ doings, mid, m2 }) => within(clause('ban', nobody, doings), mid, m2)],
    [`{doings} {mid} (is|are) (allowed|permitted|legal)`, ({ doings, mid }) => within(clause('may', nobody, doings), mid)],
  [`(it|this)? ${BE}? ${NOW} ${ILLEGAL} (for {subj})? to {dos}`,
    ({ subj: s, dos }) => (s?.no || s?.only ? null : clause('ban', s ?? nobody, dos))],
  [`(all|any)? {doings} ${BE}? ${NOW} ${ILLEGAL}`, (c) => ban(c, c.doings)],
    [`{doings} ${BE} ${DUTY}`, ({ doings }) => clause('must', nobody, doings)],
    [`{doings} ${BE} (allowed|permitted|legal)`, ({ doings }) => clause('may', nobody, doings)],
  [`{doings} ${BE} only (allowed|permitted|legal)`, ({ doings }) => clause('only', nobody, doings)],
  ['{subj} {mode} (have|get|find|hold) (a job|work|jobs|employment)',
    ({ subj: s, mode: m }) => (m.m === 'must' && !s.no && !s.only ? clause('must', s, [{ act: 'work' }]) : null)],
  // "and may not sell cake", "or buy ale", "nor"
  ['{mode} {dos}', ({ mode: m, dos }) => ({ follows: (d) => (d.said && !d.alone && !(d.said.who.no && m.m !== 'may') ?
    speak({ subj: d.said.who, mode: m, dos }) : null) })], ['{dos}',
    ({ dos }) => ({ bare: true, follows: (d) => (d.said && !d.alone ? clause(d.said.mode, d.said.who, dos) : null) })],
  ['{doings}', ({ doings }) => ({ bare: true, follows: (d) => (d.said?.mode === 'ban' && !d.alone ? clause('ban', d.said.who, doings) :
    null) })],
  // things
  [`(no|ban|forbid|outlaw|no more|prohibit) (all|any|the)? {thing} (allowed|permitted)?`, ({ thing }) => banned(thing)],
    [`(all|any)? {it} {mid}? ${BE}? ${NOW} ${ILLEGAL}`, ({ it, mid }) => within(banned(it), mid)],
  ['(ban|stop|end|forbid|outlaw) (the|all)? (sale|sales) of {it}', ({ it }) => ({ mode: 'ban', rules: [{ act: 'sell', obj: it.obj }] })],
    ['no (sale|sales) of {it}', ({ it }) => ({ mode: 'ban', rules: [{ act: 'sell', obj: it.obj }] })],
  ['(no|ban|stop|forbid) (all|the|any)? (import|imports) (of {it})?', ({ it }) =>
    ({ mode: 'ban', rules: [{ act: 'import', obj: it?.obj ?? 'goods' }] })],
  ['(no|ban|stop|forbid) (all|the|any)? (export|exports) (of {it})?', ({ it }) =>
    ({ mode: 'ban', rules: [{ act: 'export', obj: it?.obj ?? 'goods' }] })],
  ['no (more)? (eviction|evictions)', () => ({ mode: 'ban', rules: [{ act: 'evict' }] })],
  ['{subj} (must|should|shall|has to|have to|needs to|need to) (stay|keep|remain) (out of|away from|off) {where}',
    ({ subj: f, where }) => (f.no || f.only ? null : clause('ban', f, [{ act: 'goto', at: where }]))],
  ['(clean|sweep) (the)? (streets|street)', () => ({ mode: 'must', rules: [{ act: 'clean', obj: 'street' }] })],
  ['(nobody|no {folk}) (may|can|shall|should|must|will|is to) be (evicted|thrown out|{sacked})', ({ folk: f, sacked }) =>

        (f && !(sacked && f.who?.join() === 'worker' && !f.is && !f.if) ? null : { mode: 'ban', rules: [{ act: sacked ? 'dismiss' : 'evict' }] })],
  [`{folk} (${NEVER}) be {sacked}`, ({ folk: f }) =>
    (f.who?.join() === 'worker' && !f.is && !f.if ? { mode: 'ban', rules: [{ act: 'dismiss' }] } : null)],
  [`(tenants|families) (${NEVER}) be (evicted|thrown out)`, () => ({ mode: 'ban', rules: [{ act: 'evict' }] })],
  ['{it} (sales|sale) (is|are) (forbidden|illegal)', ({ it }) => ({ mode: 'ban', rules: [{ act: 'sell', obj: it.obj }] })],
  ['{it} {mode} be {made}', ({ it, mode: m, made }) => passive(m.m, it, made)],
    ['no (more)? {thing} (may|can|shall|must|should|will|is to|are to) be {made}', ({ thing, made }) => passive('ban', thing, made)],
    [`{it} (${NEVER}) be sold (for|at) (less than|under|below) {sum}`, ({ it, sum }) => price(it, 'least', sum)],
    ['no (more)? {thing} (is|are)? (to be)? {made}', ({ thing, made }) => passive('ban', thing, made)],
  ['no (more)? {thing} (may|can|shall|must|should|will|is to) leave (the)? (town|island|harbour|port)', ({ thing }) => leaves(thing)],
    [`{it} (${NEVER}) leave (the)? (town|island|harbour|port)`, ({ it }) => leaves(it)],
  [`{it} (must|should|shall|has to|have to) (stay|be kept|remain|be) (at home|indoors|inside|locked up|penned|shut in|in ` +
    `(their)? pens|tied up)`,
    ({ it }) => (all(it.obj, BEASTS) ? { mode: 'ban', rules: [{ act: 'release', obj: it.obj }] } : null)],
  [`{it} ${BE} ${DUTY}`, ({ it }) => (it.obj === 'hat' ? { mode: 'must', rules: [{ act: 'wear', obj: 'hat' }] } : all(it.obj, HELD) ?
    { mode: 'must', rules: [{ act: 'own', obj: it.obj }] } : null)],
  [`{it} (must|should|shall|has to|have to) (stay|remain|be kept) (on|in) (the)? (island|town|port|port verbatim)`,
    ({ it }) => leaves(it)], ['keep {it} (off|out of) the (street|streets|road|roads)',
    ({ it }) => (all(it.obj, BEASTS) ? { mode: 'ban', rules: [{ act: 'release', obj: it.obj, at: ['street'] }] } : null)],
  ['(whoever|anyone who) finds {thing} (can|may|gets to|should|shall) keep (it|them)', ({ thing }) => found(thing)],
    ['(whoever|anyone who) finds a {thing} (can|may|gets to|should|shall) keep (it|them)', ({ thing }) => found(thing)],
    ['{thing} (belong|belongs) to (whoever|anyone who) (finds|catches) (it|them|one)', ({ thing }) => found(thing)],
  [`(all|every)? {it} (must|should|shall|has to|have to|to)? (be)? (out|put out)`,
    ({ it }) => (all(it.obj, new Set(['fire', 'lamp', 'candle'])) ?
    { mode: 'ban', rules: [{ act: 'light', obj: it.obj }], closing: true, needs: 'time' } : null)],
  // days, trade, and what is done as a noun
  ['{days} (is|are) (a|the)? (day off|day of rest|rest day|holiday|holidays|for resting|days off)',
    ({ days }) => ({ mode: 'ban', rules: [{ act: 'work', when: { days } }], whole: true })],
  ['(all)? (trade|trading|selling|buying and selling|business) (must|should|shall|may|can|is to) (only)? (happen|be done|take place|be|' +
    'be held|go on) (only)? (in|at) {where}',
    ({ where }) => ({ mode: 'ban', rules: [{ act: 'sell', obj: 'goods', unless: [{ at: where }] }] })],
  [`{affair} ${BE}? ${NOW} only (allowed|permitted|legal)?`, ({ affair }) => ({ ...clause('only', nobody, [affair]) })],
    [`{affair} (is|are) (allowed|permitted|legal) only`, ({ affair }) => clause('only', nobody, [affair])],
  ['no rent', () => ({ mode: 'fix', rules: [{ do: 'cap', act: 'rent', obj: 'house', amt: { m: { p: 0 } } }], needs: 'weeks' })],
    ['{folk} (in bed|asleep|to bed)', ({ folk: f }) => clause('must', f, [{ act: 'sleep', closing: true }], { needs: 'time' })],
  // houses
  [`(a|one|{n}) {thing} (per|for each|in each) ${HOUSE} (maximum|at most|max|at the most|tops|and no more)`, ({ n, thing }) =>
    clause('ban', { ...each }, [{ act: 'own', obj: thing.obj, lim: { op: 'more', n: n ?? 1, unit: 'item' } }])],
  [`(a|one|{n}) {thing} (in|for|at|per) (every|each) ${HOUSE}`,
    ({ n, thing }, i, j, T) => (thing.obj === 'goods' || Array.isArray(thing.obj) ? null : BEASTS.has(thing.obj) && T.slice(i, j).some((x) => x.w === 'for') ?
    [mustKeep(thing, n), hard(gift(thing, n ?? 1, each))] : mustKeep(thing, n))],
  [`{homes} (gets|get|receives|receive|needs|need|has|have|with|:)? (a|one|its own|{n}) {thing}`,
    // whoever gets a loaf is given one. Of a cat or a bucket he asks: is it given, or must they see to it?
    ({ n, thing }, i, j, T) => (thing.obj === 'goods' ? null : !T.slice(i, j).some((x) => /^(?:gets?|receives?)$/.test(x.w)) ? mustKeep(thing, n) :
      EATEN.has(thing.obj) ? gift(thing, n ?? 1, each) : [hard(gift(thing, n ?? 1, each)), mustKeep(thing, n)])],
  ['(everyone|{folk}) (needs|need) (a|one|{n}) {thing}', ({ folk: f, n, thing }) =>
    ({ mode: 'fix', rules: [{ do: 'require', act: 'own', obj: thing.obj, ...f, ...(n && { amt: LIMIT(n) }) }] })],
  // shops, taverns, the market
  ['{shops} {closed}', ({ shops }) => shut(shops)], ['(close|shut) (down)? {shops} (down)?', ({ shops }) => shut(shops)],
    ['keep {shops} (closed|shut)', ({ shops }) => shut(shops)],
    ['keep {shops} open', ({ shops }) => ({ ...shut(shops, 'must'), till: true })],
  ['{shops} (must|should|shall|will|has to|have to) (be open|stay open|remain open|keep open)',
    ({ shops }) => ({ ...shut(shops, 'must'), needs: 'nopoint', till: true })],
    [`{shops} (${NEVER}) (close|shut|be closed|be shut)`, ({ shops }) => ({ ...shut(shops, 'must'), till: true })],
  [`{shops} (${NEVER}) (open|be open|stay open|trade|remain open)`, ({ shops }) => ({ ...shut(shops), closing: false })],
    ['{premises} (must|should|shall|will|has to|have to|needs to|need to) (be|stay|remain) open', ({ premises: p }) =>
      clause('must', p, [{ act: 'open' }])],
    ['{shops} (may|can|should|must|shall|will|is|are|is to|are to) only (be|stay)? (open|opens)',
    ({ shops }) => ({ ...shut(shops, 'only'), closing: false })],
    ['{shops} (only)? (open|opens)', ({ shops }, i, j) => ({ ...shut(shops, 'only'), closing: false, span: true })],
  ['{shops} (open|opens|start|starts) (only)? (at|from) {hour}', ({ shops, hour }) => ({ ...shut(shops, 'must'), rules: shut(shops, 'must').rules, opening: true, inner: [{ time: { from: hour } }] })],
  ['{shops} (must|should|shall|will|has to|have to) open', ({ shops }) => ({ ...shut(shops, 'must'), opening: true })],
  ['{shops} (is|are) (to be)? open', ({ shops }) => [{ ...shut(shops, 'only'), closing: false, span: true },
    { ...shut(shops, 'must'), needs: 'nopoint' }]], ['{shops} (may|can) (open|be open|trade)',
    ({ shops }) => ({ ...shut(shops, 'may'), closing: false })],
    ['no {shops} (may|can|shall|should|will|must|are to|is to)? (open|be open|stay open|trade|opening)?',
    ({ shops }) => ({ ...shut(shops), closing: false })],
  // out of doors, and quiet
  ['(there is|there will be|there shall be|there must be|set|impose|we need|start)? (a|the)? curfew (is|of|starts|begins|:|' +
    'for (everyone|{folk}))?',
    ({ folk: f }) => ({ ...clause('ban', f ?? nobody, [{ act: 'loiter', at: ['street'] }]), closing: true, needs: 'time' })],
    ['curfew (for|on) {folk}', ({ folk: f }) => ({ ...clause('ban', f, [{ act: 'loiter', at: ['street'] }]), closing: true, needs:
      'time' })],
    ['curfew {mid} for {folk}', ({ mid, folk: f }) =>
      (mid.at || mid.to || mid.unless ? null : within({ ...clause('ban', f, [{ act: 'loiter', at: ['street'] }]), closing: true, needs:
        'time' }, mid))],
    ['{folk} (is|are) not (allowed|permitted) {out}', ({ folk: f }) => clause('ban', f, [{ act: 'loiter', at: ['street'] }])],
    ['be (home|indoors|inside)', () => clause('must', nobody, [{ act: 'home' }])],
    ['no {out}', () => clause('ban', nobody, [{ act: 'loiter', at: ['street'] }])],
    ['no {folk} {out}', ({ folk: f }) => clause('ban', f, [{ act: 'loiter', at: ['street'] }])],
  ['no {folk} (allowed)? (in|at|on|inside|near) {where}', ({ folk: f, where }) => clause('ban', f, [{ act: 'goto', at: where }])],
  ['quiet hours (are|is|run|:)', () => ({ mode: 'ban', rules: [{ act: 'noise' }], needs: 'time' })],
    ['(quiet|silence|quiet time|quiet hours|peace and quiet)', () => ({ mode: 'ban', rules: [{ act: 'noise' }], needs: 'time' })],
    ['keep the (noise|racket|din) down', () => ({ mode: 'ban', rules: [{ act: 'noise' }], needs: 'time' })],
    ['no (loud)? (noise|noises)', () => ({ mode: 'ban', rules: [{ act: 'noise' }] })],
    [`(loud)? (noise|noises) ${BE}? ${NOW} ${ILLEGAL}`, () => ({ mode: 'ban', rules: [{ act: 'noise' }] })],
  ['(there shall be)? no (loud|live)? music', () => ({ mode: 'ban', rules: [{ act: 'music' }] })],
    ['(ban|stop) (loud)? (noise|{tune})', ({ tune }) => ({ mode: 'ban', rules: [{ act: tune ? 'music' : 'noise' }] })],
    [`music ${BE}? ${NOW} ${ILLEGAL}`, () => ({ mode: 'ban', rules: [{ act: 'music' }] })],
  ['(no|no more|ban|stop|end) (all)? {affair}', ({ affair }) => ({ mode: 'ban', rules: [affair] })],
    [`{affair} ${BE}? ${NOW} ${ILLEGAL}`, ({ affair }) => ({ mode: 'ban', rules: [affair] })],
  ['{subj} (may|can|shall|should|must|will|must not|may not|can not|shall not|should not|will not) (charge|ask|take) (more than|' +
    'over) {sum} (in|as|for)? rent',
    ({ subj: s, sum }, i, j, T) => (Boolean(s.no) === T.slice(i, j).some((t) => t.w === 'not') ? null :
    charge(s, false, sum, { rent: true }))],
  // so many and no more
  [`(${MOST}|only|just|a limit of|limit of|limit) (of)? {n} {thing}`,
    ({ n, thing }) => (thing.obj === 'goods' ? null : { mode: 'fix', rules:
    [{ do: 'cap', act: 'own', obj: thing.obj, amt: LIMIT(n) }] })],
    ['{n} {thing}', ({ n, thing }) => (thing.obj === 'goods' ? null :
    [{ mode: 'fix', rules: [{ do: 'cap', act: 'own', obj: thing.obj, amt: LIMIT(n) }], needs: 'share' },
    { ...gift(thing, n, {}), needs: 'share' }])],
  ['(limit|cap|restrict|keep) (the)? (working hours|hours of work|work|the working day|working day) (to|at) {n} (hours)?',
    ({ n }) => ({ mode: 'fix', rules: [{ do: 'cap', act: 'work', amt: LIMIT(n, 'hour') }], needs: 'per' })],
    ['(limit|restrict|ration|cap) {it} to {n} {thing}?', ({ it, n, thing }) => (it.obj === 'goods' || (thing && thing.obj !== it.obj) ?
    null : { mode: 'fix', rules: [{ do: 'cap', act: 'own', obj: it.obj, amt: LIMIT(n) }] })],
    ['(limit|restrict) (everyone|people|{folk}) to {n} {thing}',
    ({ folk: f, n, thing }) => ({ mode: 'fix', rules: [{ do: 'cap', act: 'own', obj: thing.obj, ...f, amt: LIMIT(n) }] })],
  ['(limit|restrict) {it} to {n} {thing}? (a|per) day', ({ it, n, thing }) => (it.obj === 'goods' || (thing && thing.obj !== it.obj) ?
    null : { mode: 'fix', rules: [{ do: 'ration', obj: it.obj, amt: { ...LIMIT(n), per: 'day' } }] })],
  [`(${MOST}|only) {n} hours (of work|work|working)?`, ({ n }) =>
    ({ mode: 'fix', rules: [{ do: 'cap', act: 'work', amt: LIMIT(n, 'hour') }], needs: 'per' })],
  // prices, rents and wages
  [`${X} (${NEVER}) (cost|be|be sold for|sell for|go for|be priced at|go|rise)? (${OVER}|{under}) {sum}`,
    ({ priced: x, under, sum }) => price(x, under ? 'least' : 'most', sum)],
    [`${X} (${NEVER}) (cost|be|be sold for) {sum} or (more|{under})`,
    ({ priced: x, under, sum }) => (under ? null : price(x, 'under', sum))],
  [`${X} (${NEVER}) exceed {sum}`, ({ priced: x, sum }) => price(x, 'most', sum)],
    [`${X} (${NEVER}) (fall|drop|go) (below|under) {sum}`, ({ priced: x, sum }) => price(x, 'least', sum)],
  [`${X} ${WILL} (cost|costs|be|is|are|be sold for|sell for|sells for|:)? {figure} (each|a loaf|a pint|per loaf|per pint|per sack|a sack)?`,
    ({ priced: x, figure: f }, i, j, T) => (T[i].w === 'pay' && T[i + 1].w[0] === '#' ? null : price(x, f.op, f.m))],
  [`${X} (may|can) (cost|be)? ${MOST} {sum}`, ({ priced: x, sum }) => price(x, 'most', sum)],
    [`(the)? (maximum|highest|top) ${X} (is|of|:|at|to be|should be|shall be|must be)? {sum}`,
    ({ priced: x, sum }) => price(x, 'most', sum)], [`(the)? (minimum|lowest) ${X} (is|of|:|at|to be|should be|shall be|must be)? {sum}`,
    ({ priced: x, sum }) => price(x, 'least', sum)],
  ['(the|a)? (maximum|highest|top) price (for|of|on) {it} (is|of|:|at|should be|shall be|must be)? {sum}',
    ({ it, sum }) => price(it, 'most', sum)],
    ['(the|a)? (minimum|lowest) price (for|of|on) {it} (is|of|:|at|should be|shall be|must be)? {sum}',
    ({ it, sum }) => price(it, 'least', sum)],
  [`${X} (is|are|shall be|will be|must be) (capped|limited) (at|to) {sum}`, ({ priced: x, sum }) => price(x, 'most', sum)],
  // "bosses may not pay less than", "landlords may not charge more than": the trade says which price it is
  [`{folk} (${NEVER}) (pay|give) (less than|under|below) {sum}`, ({ folk: f, sum }) =>
    (f.who?.join() === 'employer' && !f.is && !f.if ? price({ wage: true }, 'least', sum) : null)],
  ['nobody (may|can|shall|should|must|will) pay (their|the|a)? (workers|staff|worker) (less than|under|below) {sum}',
    ({ sum }) => price({ wage: true }, 'least', sum)],
  [`{folk} (${NEVER}) (charge|ask|take) (more than|over|above) {sum}`, ({ folk: f, sum }) =>
    (f.who?.join() === 'landlord' && !f.is && !f.if ? price({ rent: true }, 'most', sum) : null)],
  [`(cap|limit|keep|hold) ${X} (at|to|below|under) {sum}`, ({ priced: x, sum }) => price(x, 'most', sum)],
    [`(set|fix|make|put) ${X} (at|to|cost)? {figure}`, ({ priced: x, figure: f }) => price(x, f.op, f.m)],
    ['(a)? (price|rent) (cap|limit) (on|for|of) {it} (of|at|:) {sum}',
    ({ it, sum }) => price(it.obj === 'house' ? { rent: true } : it, 'most', sum)],
    ['rent (cap|limit) (of|at|:|is)? {sum}', ({ sum }) => price({ rent: true }, 'most', sum)],
  [`{subj} (may|can|shall|should|must|will) (charge|ask|take) (${OVER}|{under}) {sum} (for|per|a) ${X}`,
    ({ subj: s, under, sum, priced: x }) => (s.no ? charge(s, under, sum, x) : null)],
    [`{subj} (${NEVER}) (charge|ask|take) (${OVER}|{under}) {sum} (for|per|a) ${X}`,
    ({ subj: s, under, sum, priced: x }) => (s.no ? null : charge(s, under, sum, x))],
  [`{subj} (must|should|shall|may|can) (charge|ask) (${MOST}|{least}) {sum} (for|per|a) ${X}`,
    ({ subj: s, least, sum, priced: x }) => (s.no ? null : charge(s, least, sum, x))],
  ['nobody (may|can|shall|should|must|will) pay (more than|over) {sum} for {it}', ({ sum, it }) => price(it, 'most', sum)],
  ['(nobody|no {folk}) (may|can|shall|should|must|will|is to) (be paid|earn|be paid wages of|get|receive) (more than|over|{under}) {sum}',
    ({ folk: f, under, sum }) => wage(f, under ? 'least' : 'most', sum)],
  [`(everyone|{folk}) (must|should|shall|will|has to|have to|are to|is to) (be paid|earn|get paid|get|make|receive) ${LEAST} {sum}`,
    ({ folk: f, sum }) => wage(f, 'least', sum)], [`{folk} (${NEVER}) (be paid|earn|get paid) (${OVER}|{under}) {sum}`,
    ({ folk: f, under, sum }) => wage(f, under ? 'least' : 'most', sum)],
  [`(everyone|{folk}) (must|should|shall|have to|has to) pay (their|the|all|all their)? ` +
    `(workers|staff|men|a wage of|wages of)? ${LEAST} {sum}`,
    ({ folk: f, sum }) => (f && f.who?.join() !== 'employer' ? null : price({ wage: true }, 'least', sum))],
    [`pay (your|the|all|all your)? (workers|staff) ${LEAST} {sum}`, ({ sum }) => price({ wage: true }, 'least', sum)],
  [`(halve|half) ${X}`, ({ priced: x }) => share(x, 50)], [`(double) ${X}`, ({ priced: x }) => share(x, 200, true)],
    [`(triple) ${X}`, ({ priced: x }) => share(x, 300, true)],
    [`(cut|lower|reduce|drop) ${X} (by|in) {pct}`, ({ priced: x, pct }) => share(x, 100 - pct)],
    [`(raise|increase|put up) ${X} by {pct}`, ({ priced: x, pct }) => share(x, 100 + pct, true)],
  [`(freeze) ${X}`, ({ priced: x }) => rise(x)], [`${X} (freeze|freezes|is frozen|are frozen|must be frozen|frozen)`,
    ({ priced: x }) => rise(x)],
    [`${X} (must|should|shall|have to|has to)? (stay|stays|remain) (the same|as (it is|they are)|where they are)`,
    ({ priced: x }) => rise(x)],
  [`${X} (${NEVER}) (go up|rise|increase|be raised|be increased|be put up|go any higher|get (any)? higher)`, ({ priced: x }) => rise(x)],
    [`${X} (${NEVER}) (go up|rise|increase|be raised|be increased) (by)? (more than|over) {pct}`,
    ({ priced: x, pct }) => rise(x, { n: pct, unit: 'pct' })],
  ['no (more)? (rent|{it}|price)? (rises|rise|increases|increase|hikes|hike)',
    ({ it }, i, j, T) => rise(it ?? (T.some((t) => t.w === 'rent') ? { rent: true } : { obj: 'goods' }))],
    [`${X} (must|should|shall)? (is|are|be) (halved|half price)`, ({ priced: x }) => share(x, 50)],
  ['half price {thing}', ({ thing }) => help(thing, 50)],
    ['{it} (is|are|at|for|should be|must be|shall be) half price (for (everyone|{folk}))?', ({ it, folk: f }) => help(it, 50, f)],
  // free things
  ['free {thing} (for (everyone|all|{folk}))?', ({ thing, folk: f }) => help(thing, 100, f)],
    [`(make|give)? {it} (${BE})? free (for (everyone|all|{folk}))?`, ({ it, folk: f }) => help(it, 100, f)],
    ['give (everyone|{folk}) free {thing}', ({ folk: f, thing }) => help(thing, 100, f)],
    ['(everyone|{folk}) (gets|get|should get|must get|shall get|has|have) free {thing}', ({ folk: f, thing }) => help(thing, 100, f)],
  ['(everyone|{folk}|{homes}) (gets|get|should get|must get|shall get) (a|one|{n}) free {thing}',
    ({ folk: f, homes, n, thing }) => ({ ...gift(thing, n ?? 1, homes ? each : f ?? {}), needs: 'per' })],
  ['(everyone|{folk}) (gets|get|should get|must get|shall get) {thing} (for free|free)', ({ folk: f, thing }) => help(thing, 100, f)],
    ['the town (pays|must pay|will pay|shall pay) for (all|the)? {thing}', ({ thing }) => help(thing, 100)],
    ['the town (pays|must pay|will pay|shall pay) {pct} (of)? (the)? (price|cost) of {it}', ({ pct, it }) => help(it, pct)],
  ['give (everyone|{folk}|{homes}) (a|one|{n}) {thing}', ({ folk: f, homes, n, thing }) => gift(thing, n ?? 1, homes ? each : f ?? {})],
    ['(everyone|{folk}) (gets|get|is given|are given|receives|receive) (a|one|{n}) {thing}',
    ({ folk: f, n, thing }) => gift(thing, n ?? 1, f ?? {})],
  // paid by the town
  [`{pay}? {money} (reward|bounty)? ${EVERY} {how}?`, ({ pay, money, each: t, how }) => bounty(pay, money, t, how)],
    ['{pay}? (a)? (reward|bounty|prize) of {money} (for|on) (every|each|any|a|all)? {thing} {how}?',
    ({ pay, money, thing, how }) => bounty(pay, money, thing, how)],
    ['{pay}? (a)? {money} (reward|bounty) (for|on) (all|any|a)? {thing} {how}?',
    ({ pay, money, thing, how }) => bounty(pay, money, thing, how)],
  ['{money} per {thing}', ({ money, thing }) => (thing.obj === 'goods' || all(thing.obj, new Set(['rat', 'gull', 'goose'])) ? null :
    [paidFor(thing, money, {}), tax(taxed(thing), { m: money })].filter(Boolean))],
    ['(give|pay) (me|us|the town|the clerk) {money} (for|on) {each} {how}?',
    ({ money, each: t, how }) => tax(taxed(t, how), { m: money })],
    ['reward (is|of|:)? {money} for (a|an|any|each|every)? {thing}', ({ money, thing }) => paidFor(thing, money, {})],
    ['(a|the)? (bounty|reward) (on|for) {thing} (is|of|:) {money}', ({ thing, money }) => paidFor(thing, money, {})],
    ['{pay}? (a)? (reward|bounty)? (of)? {money} (reward|bounty)? for {doing}',
    ({ pay, money, doing }) => doneFor(doing, money, pay?.who)],
    ['{pay} {money} to {do}', ({ pay, money, do: v }) => (pay.who ? doneFor(v, money, pay.who) : null)],
  [`{whoever} ${GETS} (a reward of|a)? {money} (reward|from the town|for (it|each|each one|every one))?`,
    ({ whoever: w, money }) => (w.dos.length > 1 ? null : doneFor(w.dos[0], money, w.who))],
    ['(pay|give) {money} to {whoever}', ({ money, whoever: w }) => (w.dos.length > 1 ? null : doneFor(w.dos[0], money, w.who))],
    ['(pay|give) {whoever} {money}', ({ money, whoever: w }) => (w.dos.length > 1 ? null : doneFor(w.dos[0], money, w.who))],
  ['(pay|give) (everyone|{folk}) {money}', ({ folk: f, money }) => handout(f ?? {}, money)],
    ['(pay|give) {money} to (everyone|{folk})', ({ folk: f, money }) => handout(f ?? {}, money)],
    [`(everyone|{folk}) ${GETS} {money}`, ({ folk: f, money }) => handout(f ?? {}, money)],
    ['the town (pays|must pay|will pay|gives|must give|will give) (everyone|{folk}) {money}',
    ({ folk: f, money }) => give(f ?? {}, money)],
  ['{money} {per}? (for|to) {whoever}', ({ money, per, whoever: w }) => { const c = w.dos.length > 1 ? null :
    doneFor(w.dos[0], money, w.who); if (c && per) c.rules[0].amt.per = per; return c; }],
    ['give (some)? money to {folk}', ({ folk: f }) => ({ ...give(f, { p: 24 }), notes:
    ['You gave no figure. I have put two shillings a week.'], weekly: true })],
    ['give {folk} (some)? money', ({ folk: f }) => ({ ...give(f, { p: 24 }), notes:
    ['You gave no figure. I have put two shillings a week.'], weekly: true })],
  // taxes
  ['(tax|charge) {it} (at|by|of)? {levy} (a|per|on|for)? {each}?',
    ({ it, levy, each: t }) => (t && t.obj !== it.obj ? null : tax(taxed(it), levy))],
    ['{payer} (must|shall|should|will)? (pay|pays) (a|an)? {levy} (tax|toll|duty) (on|for) (all|every|each)? {taxed}',
    ({ payer: p, levy, taxed: t }) => (t.folk || t.pot || t.dos || !p.who ? null : tax(taxed(t.it, t.how), levy, p))],
    ['(tax|charge) {each} {levy}', ({ each: t, levy }) => tax(taxed(t), levy)],
    ['(put|place|charge|levy|add|there is|there shall be|there will be|introduce|set)? (a)? {levy} tax (on|for) (all|every|each)? {taxed}',
      ({ levy, taxed: t }) => toll(t, levy)],
  ['(put|place|charge|levy|add|there is|there shall be|there will be|introduce|set)? (a)? tax (of|:|at) {levy} (on|for) (all|every|' +
    'each)? {taxed}',
    ({ levy, taxed: t }) => toll(t, levy)],
    ['(put|place|charge|levy|add|introduce)? (a|the)? tax on (all|every|each)? {taxed} (of|at|is|:)? {levy}',
    ({ levy, taxed: t }) => toll(t, levy)], ['(a)? tax on {taxed} (,|:|of|at|is) {levy}', ({ taxed: t, levy }) => toll(t, levy)],
    ['{thing} tax (of|at|is|:)? {levy}', ({ thing, levy }) => tax(taxed(thing), levy)],
  ['(income|wage|wages) tax (of|at|is|:)? {levy}', ({ levy }) => (levy.unit === 'pct' ? tax({ act: 'earn' }, levy) : null)],
    ['tax (everyone|{folk}) (at|by)? {levy}', ({ folk: f, levy }) => poll(f ?? {}, levy)],
    ['tax {folk}', ({ folk: f }) => poll(f, { m: { p: 48 } }, ['You gave no figure. I have put four shillings a week.'])],
    ['(tax|put a tax on|a tax on) (all|every)? {thing}', ({ thing }) => tax(taxed(thing), { m: { p: 12 } }, {},
    { notes: ['You gave no figure. I have put one shilling.'] })],
  [`{whoever} {mid}? ${TOLL} (pay|pays|owes|owe) (the town)? (a tax of)? {money} ${TOWN} ` +
    `(each time|every time|for each|for every one|for it)?`,
    ({ whoever: w, mid, money }) => within(pays(w.dos, w.who, money, w.caught), mid)],
    [`{payer} ${TOLL} (pay|pays) (the town)? {money} ${TOWN}`, ({ payer: p, money }) => poll(p, { m: money })],
  [`{payer} ${TOLL} (pay|pays) (the town)? {money} ${TOWN} ${EVERY} {how}?`,
    ({ payer: p, money, each: t, how }) => tax(taxed(t, how === 'surrender' ? landed(t) : how), { m: money }, p)],
    [`{payer} ${TOLL} (pay|pays) (the town)? {money} ${TOWN} for {doing}`,
    ({ payer: p, money, doing: v }) => (v.lim ? null : tax({ act: v.act, ...(v.obj && { obj: v.obj }) }, { m: money }, p))],
  [`{payer} ${TOLL} (pay|pays) (a)? (tax of)? {pct} (tax)? (of|on) (their|the)? (rent|rents|{pots})`,
    ({ payer: p, pct, pots }) => tax(pots ? { act: 'earn' } : { act: 'rent', obj: 'house' }, { n: pct, unit: 'pct' }, p)],
    [`{payer} ${TOLL} (pay|pays) (a)? (tax of)? {pct} (tax)? on {it}`,
    ({ payer: p, pct, it }) => tax(taxed(it), { n: pct, unit: 'pct' }, p)],
  [`{payer} ${TOLL} (pay|pays) (a)? (tax of)? {pct} (tax)? of (their|the)? {rents}`,
    ({ payer: p, pct }) => tax({ act: 'rent', obj: 'house' }, { n: pct, unit: 'pct' }, p)],
    [`{payer} ${TOLL} (pay|pays) (a)? (tax of)? {pct} (their)? {rents}`,
    ({ payer: p, pct }) => tax({ act: 'rent', obj: 'house' }, { n: pct, unit: 'pct' }, p)],
  // licences
  ['(you|everyone|people|anyone|{folk}) (need|needs|must have|must get|must buy|require|requires) {free} (to {dos}|for {doings})',
    ({ folk: f, free, dos, doings }) => licence(f, free, dos ?? doings)],
    ['(a)? licence to {dos} (costs|is|must cost|shall cost) {money}', ({ dos, money }) => licence(null, { free: money }, dos)],
    ['(charge|ask) {money} for (a|the) licence to {dos}', ({ money, dos }) => licence(null, { free: money }, dos)],
    ['{doings} (needs|requires|need|require) {free}', ({ doings, free }) => licence(null, free, doings)],
  ['{premises} {mode}? (need|needs|require|requires|must have|has to have|have to have) {free}', ({ premises: p, mode: m, free }) =>
    (m || !p.who || p.who[0] !== 'tavernkeeper' ? null : licence(omit(p, 'shop'), free, [{ act: 'open' }]))],
  ['(a)? licence is (needed|required) (to {dos}|for {doings})', ({ dos, doings }) => licence(null, { free: {} }, dos ?? doings)],
    ['(a)? licence is (needed|required) to (open|run|keep) a (tavern|pub)',
    () => licence({ who: ['tavernkeeper'] }, { free: {} }, [{ act: 'open' }])],
  ['(a)? licence to open a (tavern|pub) (costs|is|must cost) {money}',
    ({ money }) => licence({ who: ['tavernkeeper'] }, { free: money }, [{ act: 'open' }])],
    ['{payer} (must|shall|should|have to|has to) (pay) {money} to {dos}', ({ payer: p, money, dos }) => licence(p, { free: money }, dos)],
  // punished
  ['{whoever} {mid}? {mid:m2}? {pen}', ({ whoever: w, mid, m2, pen: p }) => within(punish(w.dos, w.who, p), mid, m2)],
    ['{crook} {pen}', ({ crook, pen: p }) => punish([crime[crook]], {}, p)],
    ['if (you|anyone|someone|they|people) {anys} {mid}? (they|you|he|then you|then they)? {pen}',
    ({ anys, mid, pen: p }) => within(punish(anys, {}, p), mid)],
  ['(fine|punish) {whoever} {sum}?', ({ whoever: w, sum }) => (sum ? punish(w.dos, w.who, { pen: { kind: 'fine', m: sum } }) :
    clause('ban', w.who, w.dos))], ['fine (people|anyone|everyone|{folk}) {sum}? for {doings}',
    ({ folk: f, sum, doings }) => (sum ? punish(doings, f ?? {}, { pen: { kind: 'fine', m: sum } }) : clause('ban', f ?? {}, doings))],
    ['fine {crook} {sum}?', ({ crook, sum }) => (sum ? punish([crime[crook]], {}, { pen: { kind: 'fine', m: sum } }) :
    clause('ban', {}, [crime[crook]]))],
  ['(jail|lock up|arrest|imprison) (all)? {whoever}', ({ whoever: w }) => punish(w.dos, w.who, { pen: { kind: 'jail' } })],
    ['(jail|lock up|arrest|imprison) (all)? {crook}', ({ crook }) => punish([crime[crook]], {}, { pen: { kind: 'jail' } })],
    ['{dos} and (you|they) (will)? {pen}', ({ dos, pen: p }) => punish(dos, {}, p)],
    ['{doings} (is|will be|shall be) (punishable by|punished by|punished with) {pen}', ({ doings, pen: p }) => punish(doings, {}, p)],
  ['{doings} (means|carries|gets you|earns|costs|will cost|will cost you|costs you) (a fine of)? {sum}',
    ({ doings, sum }) => pays(doings, {}, sum)], ['{doings} (is|:)? (a)? {money} fine',
    ({ doings, money }) => punish(doings, {}, { pen: { kind: 'fine', m: money } })],
    ['{doings} (means|carries|gets you|earns) {pen}', ({ doings, pen: p }) => punish(doings, {}, p)],
    ['(the)? (fine|penalty) for {doings} (is|will be|shall be) {sum}',
    ({ doings, sum }) => punish(doings, {}, { pen: { kind: 'fine', m: sum } })],
    ['(a)? {money} fine for {doings}', ({ doings, money }) => punish(doings, {}, { pen: { kind: 'fine', m: money } })],
  // the book
  [`${REPEAL} (the|that|this|all|my|our)? ${LAWWORD} (about|on|against|for|of|that bans|that says no)? {it}?`,
    ({ lawword: k, it }) => strike({ ...kindFind(k), ...(it && { obj: it.obj }) })],
    [`${REPEAL} (the|that|this|all)? {thing} ${LAWWORD}`, ({ lawword: k, thing }) => strike({ ...kindFind(k), obj: thing.obj })],
    [`${REPEAL} (the)? curfew`, () => strike({ act: 'loiter' })],
  [`(the|that|this|our) ${LAWWORD} (about|on|against|for) {it} (is|are) (cancelled|repealed|scrapped|over|gone|ended|abolished|no more)`,
    ({ lawword: k, it }) => strike({ ...kindFind(k), obj: it.obj })],
  [`${REPEAL} (the)? ${LAWWORD} (about|on|against|for|of) {doings}`,
    ({ lawword: k, doings: d }) => (d.length > 1 ? null : strike({ ...kindFind(k), act: d[0].act,
    ...(d[0].obj && { obj: d[0].obj }) }))],
    ['(stop|no more|do not|quit|end) (paying|pay|payments|payment|rewards|reward) (for|on)? {it}',
    ({ it }) => strike({ do: ['bounty', 'subsidise'], obj: it.obj })],
    ['(stop|no more|do not|quit) (taxing|tax) (on)? {it}', ({ it }) => strike({ do: ['tax'], obj: it.obj })],
  ['(stop|do not) (paying|pay|give|giving) (money to)? {folk} (money)?',
    ({ folk: f }) => (f.who?.length === 1 ? strike({ do: ['bounty', 'subsidise'], who: f.who[0] }) : null)],
    ['(the town|we) (no longer|will not|does not|do not|must not) (pay|pays) for {it}',
    ({ it }) => strike({ do: ['bounty', 'subsidise'], obj: it.obj })],
  ['(make|set|change|raise|lower|increase|reduce|cut|drop) (the)? {lawword} (on|for)? {it}? (be|to|at|down to|up to)? {money}',
    ({ lawword: k, it, money }) => (kindOf[k] ? amend({ ...kindFind(k), ...(it && { obj: it.obj }) }, { amt: { m: money } }) : null)],
    ['(make|set|change|raise|lower|increase|reduce|cut|drop) (the)? {thing} {lawword} (be|to|at|down to|up to)? {money}',
    ({ lawword: k, thing, money }) => (kindOf[k] ? amend({ ...kindFind(k), obj: thing.obj }, { amt: { m: money } }) : null)],
  ['(halve|double|triple) (the)? {lawword} (on|for)? {it}?',
    ({ lawword: k, it }, i, j, T) => (kindOf[k] ? amend({ ...kindFind(k), ...(it && { obj: it.obj }) },
    { times: { halve: 0.5, double: 2, triple: 3 }[T[i].w] }) : null)],
    ['(halve|double|triple) (the)? {thing} {lawword}', ({ lawword: k, thing }, i, j, T) => (kindOf[k] ?
    amend({ ...kindFind(k), obj: thing.obj }, { times: { halve: 0.5, double: 2, triple: 3 }[T[i].w] }) : null)],
  ['{it} (is|are) (legal|allowed|permitted) again', ({ it }) => strike({ do: ['ban'], obj: it.obj })],
  // a habit in the player's own words, when they hold nothing that is ours
  ['{subj} {mode} {habit}', ({ subj: s, mode: m, habit: h }, i, j, T) => (s.only || (s.no && T.slice(i, i + 5).some((t) => /^(?:needs?|has|have)$/.test(t.w))) || m.m === 'only' || (m.m === 'may' && !s.no) ? null :
    { mode: s.no || m.m === 'ban' ? (s.no && (m.m === 'ban' || m.soft) ? 'no' : 'ban') : 'must', said: { mode: s.no || m.m === 'ban' ? 'ban' : 'must', who: s }, rules:
    [{ act: 'custom', ...omit(s, 'no', 'only', 'every', 'each', 'shop'), words: h.words }], subject: true, custom: true, ...(h.known && { known: true }),
    ...(h.ours && !h.known && { soft: true }) })],
];
export const kindFind = (k) => (kindOf[k] ? { do: kindOf[k] } : {});
function passive(mode, it, made) {
  const act = made; if (['breed', 'kill', 'release', 'feed'].includes(act) && !all(it.obj, CATCH)) return null;
    if (act === 'light' && !all(it.obj, new Set(['fire', 'lamp', 'candle']))) return null;
    if (act === 'clean' && it.obj !== 'street' && it.obj !== 'house' && it.obj !== 'shop') return null;
  if (['house', 'shop', 'street', 'boat'].includes(it.obj) && !['clean', 'build', 'repair'].includes(act)) return null;
    return { mode, rules: [{ act, obj: it.obj, ...(it.that && { that: it.that }) }], passive: true };
}
/** Finders keepers. */
const found = (t) => (all(t.obj, BEASTS) || t.that ? { mode: 'fix', rules:
  [{ do: 'award', obj: t.obj, that: t.that ?? 'loose', to: ['finder'] }] } : null);
export const leaves = (t) => (all(t.obj, WARES) ? { mode: 'ban', rules: [{ act: 'export', obj: t.obj }] } : null);
function charge(s, under, sum, x) { if (s.only || s.is || s.if) return null; const p = price(x, under ? 'least' : 'most', sum);
  if (p && s.who && !(x.rent && s.who.join() === 'landlord')) p.rules.forEach((r) => { r.who = s.who; }); return p; }
function wage(f, op, m) { if (f && (f.is || f.if || f.age || f.who?.length > 1)) return null;
  return !f || f.who[0] === 'worker' ? price({ wage: true }, op, m) : TRADES.has(f.who[0]) ? price({ wage: true, who: f.who }, op, m) :
  null; }
export function bounty(pay, m, t, how) {
  const who = pay?.who ?? {}; if (how) return paidFor(t, m, who, how); const o = [].concat(t.obj);
    if (o.includes('goods') || o.includes('house') || o.includes('shop')) return null;
  if (who.who && !all(o, BEASTS) && t.state !== 'dead') return ['make', 'sell', 'surrender'].map((a) => paidFor(t, m, who, a));
    return paidFor(t, m, who);
}
/** Money for a trade may come from the town or from the employer. For the poor there is nobody else. */
export const handout = (f, m) => (f.who?.some((w) => TRADES.has(w)) ?
  (f.who.join() === 'worker' ? [price({ wage: true }, 'least', m), give(f, m)] :
  [give(f, m), price({ wage: true, who: f.who }, 'least', m)].filter(Boolean)) : give(f, m));
function toll(t, levy) { return t.folk ? poll(t.folk, levy) : t.dos ?
  (t.dos.length > 1 || t.dos[0].lim || t.dos[0].quiet ? null :
  tax({ act: t.dos[0].act, ...(t.dos[0].obj && { obj: t.dos[0].obj }) }, levy)) : t.pot ?
  tax(t.pot === 'rent' ? { act: 'rent', obj: 'house' } : { act: 'earn' }, levy) : tax(taxed(t.it, t.how), levy); }
const licence = (f, free, dos) => { const c = clause('ban', f ?? {}, dos);
  return !c || Array.isArray(c) ? null : { ...c, licence: free.free }; };
