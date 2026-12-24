// Binders for lab/writing/inspection.json: one bucket shown at many houses, false reports, and informers (CONTRACTS 8.3, BINDERS.md).
// Called by story/paper.js, and for the clerk's lines by whoever reads the draft. Each gives every way its line is true in the week c.week.
//
// WHAT THE RECORDS ARE TAKEN TO MEAN, where CONTRACTS 7.3 leaves room
//   INSPECT  one for each person asked. A house passes when nobody in it fails, and it is "every house" only if none stands uncalled at.
//   ITEM     a chain of holders. No query looks inside it, nor inside INSPECT.items, so both are read here from the whole record, and that
//            is in refs. "The same" always means one token, in the hands of whoever showed exactly one of that thing just then: `shown`.
//   LEND     without backDay the thing never came back. HOLD: whoever has none of a good may have no row, but a day has rows. It counts
//            what people keep and not what stands in their shops, so "the only one" and "the town has" ask STOCK as well.
//   REPORT   law is the law broken when a report is true, and the paying law or nothing when it is false. `act` may be nothing for a
//            false report: then the paying law says what was reported, and a report with neither is not known to be of theft.
//   BOND     what a feels for b. Whether b's feeling for a has turned as well is not said.
//   CLAIM    a reward is paid as a CLAIM with act 'report'. It says which law paid, and, by its number, what came first.
//   FINE     for a false report the act is 'falseReport'. No rule of the clerk's says that yet, so two lines wait for it.
// Beyond the records in each brief these ask HOLD, HOUSE, STREET, INSPECT, OFFENCE, SOURCE, SALE, STOCK, FIRM, MAKE, CLAIM, SAW and FINE.
// Every such question needs an answer above nothing, or counts rows first, so a record that is not written yet
// silences a line and never proves it. Two lines are not here: see DROPPED at the end.
import { FIRMS, GOODS, RECIPES } from '../../sim/data.js';
import { OBJ } from '../../clerk/words.js';
import { ROSTER } from '../../data/roster.js';
import { SITES } from '../../data/sites.js';
import { fill } from '../claims.js';

const YES = [true, 1], NO = [false, 0], PENNY = 1 / 6, PAID = [PENNY, 1e9], EVENING = [6, 11], WILF = 6;
const SP = { speech: true }, ONE = { one: true }, AT = { at: true }, SHORT = { short: true };
const RESIDENTS = Array.from({ length: 203 }, (_, i) => i), resident = (id) => Number.isInteger(id) && id >= 0 && id < 203;
const near = (a, b) => Math.abs(a - b) < 1e-3, uniq = (list) => [...new Set(list)], whole = (n) => near(n, Math.round(n));
const group = (list, key) => { const m = new Map();
  for (const x of list) { const k = key(x); if (m.has(k)) m.get(k).push(x); else m.set(k, [x]); }
  return [...m.values()]; };

// ---- queries --------------------------------------------------------------------------------------------------------
const q = (k, where, get = 'count', of) => ({ k, where, get, ...(of && { of }) });
const minus = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b }), over = (a, b) => ({ get: 'over', a, b });
const its = (e, of) => q(e.k, e.ref ? { week: Number(e.ref.split(':')[1]), id: e.id } : { id: e.id }, 'first', of);
const end = (c) => c.week[1], till = (c) => [0, c.week[1]], during = (c, e) => e.d >= c.week[0] && e.d <= c.week[1];
/** What they had of a good at the end of a day. No row is none, so ask `counting` as well. */
const evening = (who, good, d) => q('HOLD', { who, good, d, s: EVENING }, 'sum', 'n');
const counting = (c, d) => c.is(q('HOLD', { d, s: EVENING }), '>=', 1);
/** More than half of a are b. */
const most = (c, a, b) => c.is(minus(plus(b, b), a), '>', 0);
/** a is under half of b. */
const underHalf = (c, a, b) => c.is(minus(b, plus(a, a)), '>', 0);

// ---- the law --------------------------------------------------------------------------------------------------------
const LIVE = ['start', 'amend', 'resume', 'exempt'], COINS = { coin: 2, sixpence: 1 };
const ofLaw = (c, where, get, of) => q('LAW', { law: c.law.id, d: till(c), ...where }, get, of);
/** The rules as they stood that week. The book knows only today, and keeps what was changed since. */
function rulesOf(c) {
  const week = c.ask({ get: 'term', where: { d: end(c) }, of: 'week' }), past = c.law.history ?? [];
  const later = past.find((h) => h.week > week), now = later ? later.oldRules : c.law.rules;
  return now?.length ? now : past.findLast((h) => h.week <= week && h.oldRules?.length)?.oldRules ?? []; }
/** In force that week. Laws change only on Mondays, so what holds on Sunday held all week. */
const inForce = (c) => { const op = ofLaw(c, {}, 'last', 'op'), now = c.ask(op); return c.is(op, '==', LIVE.includes(now) ? now : 'start');
};
/** Never changed or set aside: then "since the law began" is one stretch under one wording, and the words typed are the words that hold. */
const steady = (c) => c.is(ofLaw(c, { op: ['amend', 'exempt', 'suspend', 'resume'] }), '==', 0);
const start = (c) => ofLaw(c, { op: 'start' }, 'last', 'd');
const since = (c) => { const d = c.ask(start(c)); return d === null ? null : [d, end(c)]; };
/** Such a law is in force: { rule, when, ...more }, or null. more: whatever test() makes of the rule. */
function under(c, test) {
  for (const rule of rulesOf(c)) { const more = test(rule); if (more) return { rule, ...more, when: [c.does(rule.do), inForce(c)] }; }
  return null; }
/** Such a law ended this week on day d. Its last week is `last`, and it stood for all of that. */
function stopped(c, test, ops = ['repeal']) {
  const day = ofLaw(c, { op: ops, d: c.week }, 'last', 'd'), d = c.ask(day), from = c.ask(start(c));
  if (d === null || from === null) return null;
  const week = c.ask({ get: 'term', where: { d }, of: 'week' }), old = c.law.history?.findLast((h) => h.week === week
      && h.oldRules?.length);
  for (const rule of old?.oldRules ?? c.law.rules) { const more = test(rule);
  if (more) return { rule, ...more, d, day, from, last: [d - 7, d - 1],
    refs: c.all('LAW', { law: c.law.id, op: ops, d }), when: [c.does(rule.do), c.is(day, '==', d), steady(c),
      ...ops.length > 1 ? [] : [c.is(ofLaw(c, {}, 'last', 'op'), '==', ops[0])], c.is(start(c), '<=', d - 7)] }; }
  return null; }

const NARROW = ['is', 'to', 'for', 'at', 'when', 'if', 'after', 'unless', 'that'];
/** For everybody, everywhere, always. */
const plain = (r) => !NARROW.some((k) => r[k] !== undefined && !(k === 'at' && `${r.at}` === 'town'))
  && (!r.who || ['everyone', 'household'].includes(`${r.who}`));
const goodsOf = (r) => uniq([r.obj ?? []].flat().flatMap((o) => OBJ[o]?.goods ?? []));
const carried = (g) => Boolean(GOODS[g]) && !GOODS[g].service && g !== 'coin';
/** The one thing the rule is about, if it is a thing with a door to be carried through. */
const thingOf = (r) => { const all = goodsOf(r); return all.length === 1 && carried(all[0]) ? all[0] : null; };
const keeps = (r) => ['own', 'hoard'].includes(r.act);
/** Everybody has to keep one of something. */
const keepOne = (r) => ['require', 'floor'].includes(r.do) && keeps(r) && plain(r) && thingOf(r) !== null
  && (!r.amt || (r.amt.unit === 'item' && r.amt.n === 1 && !r.amt.of && !r.amt.per
    && [undefined, 'person', 'household'].includes(r.amt.each)));
/** One to a house, and not one to a person. */
const perHouse = (r) => keepOne(r) && (r.amt?.each ?? `${r.who}`) === 'household';
const oneEach = (c) => under(c, (r) => keepOne(r) && { good: thingOf(r) });
const oneAHouse = (c) => under(c, (r) => perHouse(r) && { good: thingOf(r) });

/** What a rule pays for a report, in engine coins, or null. Either the report is what it pays for, or it names a reward beside the ban. */
function reward(r) {
  const a = r.act === 'report' && ['bounty', 'subsidise'].includes(r.do) ? r.amt : typeof r.reward === 'number'
      ? { n: r.reward, unit: 'coin' } : r.reward;
  return a && COINS[a.unit] && !a.good && !a.of && !['day', 'week', 'month', 'year'].includes(a.per) && a.n > 0 ? a.n * COINS[a.unit]
      : null; }
const paying = (r) => { const n = reward(r); return n !== null && { n }; };
/** The same for reports of theft and of nothing else. */
const thieves = (r) => ((r.act === 'report' && ['steal', 'thief'].includes(r.about)) || (r.act === 'steal' && r.do === 'ban')) && paying(r);
const pays = (c) => under(c, paying);

/**
 * No other law pays for reports from day d on. LAW does not say what a bounty is for, so any other must have paid for something, and never
 * for a report. A reward beside a ban shows only when it is paid, so no report may have been paid for either.
 */
function noOtherReward(c, d) {
  const kind = { do: ['bounty', 'subsidise'], d: till(c) }, ids = uniq(c.all('LAW', kind).map((e) => e.law));
  const last = (law) => q('LAW', { law, d: till(c) }, 'last', 'op');
  const live = ids.filter((x) => x !== c.law.id && LIVE.includes(c.ask(last(x))));
  return [c.is(q('LAW', kind, 'distinct', 'law'), '==', ids.length), c.is(q('REPORT', { d: [d, end(c)] }, 'sum', 'paid'), '==', 0),
    ...live.flatMap((law) => [c.is(q('CLAIM', { law, d: till(c) }), '>=', 1),
      c.is(q('CLAIM', { law, act: 'report', d: till(c) }), '==', 0)])];
}

/** While the player writes: the rule is on the sheet, DRAFT has that very text, and there is no such law yet. */
function drafting(c, test) {
  const rule = c.law.rules.find(test), e = rule && c.all('DRAFT', { d: c.week }).at(-1); if (!e) return null;
  return { rule, e, when: [c.is(its(e, 'typed'), '==', c.law.typed), c.is(q('LAW', { law: c.law.id ?? '' }), '==', 0)] }; }
/** DRAFT lists its amounts, and no query takes one out of a list. The sum of a list of one is that one. */
const onlyAmount = (c, e, n) => (e.amounts?.length === 1 && e.amounts[0] === n
  ? { q: q('DRAFT', { id: e.id }, 'sum', 'amounts'), when: [c.is(its(e, 'amounts'), 'has', n)] } : null);

// ---- the same thing, from hand to hand --------------------------------------------------------------------------------
const kept = new WeakMap();
const remember = (c, key, make) => { if (!kept.has(c)) kept.set(c, new Map());
  const m = kept.get(c); if (!m.has(key)) m.set(key, make()); return m.get(key); };
/** Every token with all who held it, in order. The log may hold a chain whole, or a piece for each week. */
const tokens = (c) => remember(c, 'tokens', () => {
  const m = new Map(), same = (x, y) => x && y && x.who === y.who && x.d === y.d && x.s === y.s;
  for (const e of c.all('ITEM', { d: till(c) })) {
    const t = m.get(e.item) ?? { item: e.item, good: e.good, chain: [], refs: [] }, more = (e.holders ?? []).filter((h) => h.d <= end(c));
    if (t.chain.every((x, i) => same(x, more[i]))) t.chain = more;
    else t.chain.push(...(same(t.chain.at(-1), more[0]) ? more.slice(1) : more));
    t.refs.push(e); m.set(e.item, t); }
  return [...m.values()]; });
const before = (h, e) => h.d < e.d || (h.d === e.d && h.s < e.s), together = (h, e) => h.d === e.d && h.s === e.s;
/** Every loan, by the two hours in which it went out, in which it came back, and by who had it. A chain can be long, and each link asks. */
const loans = (c) => remember(c, 'loans', () => {
  const out = new Map(), back = new Map(), to = new Map(), put = (m, k, l) => (m.has(k) ? m.get(k).push(l) : m.set(k, [l]));
  for (const l of c.all('LEND', {})) { put(out, `${l.good} ${l.d} ${l.outSlot}`, l); put(to, `${l.good} ${l.to}`, l);
    if (Number.isInteger(l.backDay)) put(back, `${l.good} ${l.backDay} ${l.backSlot}`, l); }
  const at = (m) => (good, h) => m.get(`${good} ${h.d} ${h.s}`) ?? [];
  return { out: at(out), back: at(back), to: (good, who) => to.get(`${good} ${who}`) ?? [] }; });
/**
 * Where in the chain the token was at the moment of an event, or -1. Things change hands in the same two hours as the call, so there the
 * loan's own number must show that it came before, or went after.
 */
function whereAt(c, t, e) {
  const sent = (from, to, h) => loans(c).out(t.good, h).filter((l) => l.to === to && (from === null || l.from === from));
  return t.chain.findIndex((h, i) => {
    const n = t.chain[i + 1], came = together(h, e) && sent(null, h.who, h), went = n && together(n, e) && sent(h.who, n.who, n);
    return (before(h, e) || (came && came.length > 0 && came.every((l) => l.id < e.id)))
      && (!n || before(e, n) || (went && went.length > 0 && went.every((l) => l.id > e.id))); }); }
/** It was in their hands on loan before the chain begins: then nobody can say from the chain whose it is. */
const onLoan = (c, h, good) => loans(c).to(good, h.who).some((l) => (l.d < h.d || (l.d === h.d && l.outSlot < h.s))
  && (!Number.isInteger(l.backDay) || l.backDay > h.d || (l.backDay === h.d && l.backSlot > h.s)));
/** Whose it was at each link. A loan and its return change nothing, a sale does, and anything else leaves it unknown from then on. */
const owners = (c, t) => remember(c, `owners ${t.item} ${t.good}`, () => { const L = loans(c), list = []; let own = null;
  t.chain.forEach((h, j) => { const p = t.chain[j - 1];
    if (!p) { const lent = L.out(t.good, h).filter((l) => l.to === h.who);
      own = lent.length > 1 || (!lent.length && onLoan(c, h, t.good)) ? null : lent[0]?.from ?? h.who;
    } else if (own !== null && !L.out(t.good, h).some((l) => l.from === p.who && l.to === h.who)
        && !L.back(t.good, h).some((l) => l.from === h.who && l.to === p.who)) {
      if (c.all('SALE', { seller: p.who, buyer: h.who, made: t.good, d: h.d, slot: h.s }).length) own = h.who;
      else if (own !== h.who) own = null; }
    list.push(own); });
  return list; });
const ownerAt = (c, t, i) => owners(c, t)[i] ?? null;
/** It has been theirs from chain[i] to this day. */
const stillTheirs = (c, t, i, who) => owners(c, t).every((own, j) => j < i || own === who);
const has = (e, good) => (e.items ?? []).filter((x) => x.good === good && x.n > 1e-6);
/**
 * Calls that somebody passed by showing one of the thing, where that one was a token: { e, t, i, owner }. They had one in all and the
 * token was in their hands, so the one they showed was the token.
 */
const shown = (c, good, days = c.week) => remember(c, `shown ${good} ${days}`, () =>
  c.all('INSPECT', { law: c.law.id, d: days, passed: YES }).filter((e) => resident(e.who) && e.home >= 0).flatMap((e) => {
    const x = has(e, good); if (x.length !== 1 || !near(x[0].n, 1) || x[0].shownAs !== good) return [];
    const had = tokens(c).filter((t) => t.good === good).map((t) => ({ e, t,
        i: whereAt(c, t, e) })).filter((y) => y.t.chain[y.i]?.who === e.who);
    return had.length === 1 ? [{ ...had[0], owner: ownerAt(c, had[0].t, had[0].i) }] : []; }));
const homesIn = (list) => q('INSPECT', { id: list.map((x) => x.e.id) }, 'distinct', 'home');
const item = (c, t) => c.good(t.refs[0], 'good', ONE);
const isToken = (c, t) => c.is(q('ITEM', { item: t.item, good: t.good, d: till(c) }), '>=', 1);
/** One loan of one thing, from this person to that, in the two hours of a call or the two before. */
const loanFor = (c, from, to, good, e) => c.all('LEND', { from, to, good, n: 1, d: e.d, outSlot: [e.s - 1, e.s] })[0] ?? null;
/** They bought the token themselves, one by itself: the sale, and where in the chain that was. */
function boughtIt(c, t, who, upTo) {
  for (let j = Math.min(upTo, t.chain.length - 1); j >= 0; j--) {
    const h = t.chain[j], p = t.chain[j - 1];
    if (h.who !== who || (p && loans(c).back(t.good, h).some((l) => l.from === who && l.to === p.who))) continue;
    const s = c.all('SALE', { buyer: who, made: t.good, named: t.good, d: h.d, slot: h.s, ...(p && { seller: p.who }) });
    if (s.length === 1 && s[0].n === 1) return { sale: s[0], j }; }
  return null; }

// ---- houses and streets -----------------------------------------------------------------------------------------------
const streets = (c) => group(c.all('STREET', {}), (e) => e.street).map((list) => ({ rec: list[0], street: list[0].street,
  homes: list.map((e) => e.home) })).filter((x) => x.homes.length >= 3);
/** Who lived in these houses on a day: { folk, when, heads }, or null if the log does not have every one of them. */
function lodgers(c, homes, day) {
  const last = new Map(); for (const e of c.all('HOUSE', { d: [0, day] })) if (homes.includes(e.home)) last.set(e.home, e);
  if (last.size !== uniq(homes).length) return null; const all = [...last.values()], folk = all.flatMap((e) => e.folk);
  const total = (l) => (l.length < 2 ? l[0] : plus(total(l.slice(0, l.length >> 1)), total(l.slice(l.length >> 1))));
  return { folk, heads: folk.length ? total(all.flatMap((e) => e.folk.map((p) => q('HOUSE', { id: e.id, folk: p })))) : null,
    when: all.map((e) => c.is(q('HOUSE', { home: e.home, d: [0, day] }, 'last'), '==', `E${e.id}`)) }; }
const made = (good) => RECIPES.filter((r) => r.out === good).map((r) => r.tool);
/** The kinds of shop that make the good, and so have it on their shelves. */
const SHOPS = (good) => FIRMS.filter((f) => made(good).includes(f.tool)).map((f) => f.kind);
/**
 * No shop has a whole one on its shelves at the end of day d. HOLD counts what people keep, and not what their shops do. A shop that was
 * shut that day has no row, so each is asked for its last one. near: only some shops matter.
 */
function bareShelves(c, good, d, near = () => true) {
  if (!made(good).length) return [];
  const ids = (k) => c.all(k, { good, d: [0, d] }).map((e) => e.firm), firms = uniq([...ids('STOCK'), ...ids('MAKE')]).filter(near);
  return [c.is(q('FIRM', { d: [0, d] }), '>=', 1),
    ...firms.map((firm) => c.is(q('STOCK', { firm, good, d: [0, d] }, 'last', 'close'), '<', 1))]; }
/** The same for one street: shops that stand there, or may since they moved, and shops of those who live there. */
const bareStreet = (c, good, d, street, folk) => bareShelves(c, good, d, (firm) => {
  const own = c.all('FIRM', { firm, d: [0, d] });
  return !own.length || own.some((e) => e.op === 'move') || folk.includes(own.at(-1).purse) || folk.includes(own.at(-1).paper)
    || SITES.some((x) => x.street === street && SHOPS(good).includes(x.trade)); });
/** Every house of a street passed this week, each with the same one, and nobody there showed another. */
const oneForAll = (c, good) => streets(c).map(({ rec, street, homes }) => {
  const calls = { law: c.law.id, home: homes, d: c.week }, list = shown(c, good).filter((x) => homes.includes(x.e.home)), [first] = list;
  if (!first || list.some((x) => x.t !== first.t) || first.owner === null || list.some((x) => x.owner !== first.owner)) return null;
  if (c.all('INSPECT', calls).some((e) => has(e, good).length && !list.some((x) => x.e === e))) return null;
  return { rec, homes, list, t: first.t, owner: first.owner, count: homesIn(list), when: [isToken(c, first.t),
    c.is(q('STREET', { street }), '==', homes.length), c.is(q('INSPECT', { ...calls, passed: NO }), '==', 0),
    c.is(homesIn(list), '==', homes.length)] }; }).filter(Boolean);
/** The calls at which a house passed: nobody asked there in those two hours failed. */
const passedCalls = (c, days) => group(c.all('INSPECT', { law: c.law.id, d: days }).filter((e) => e.home >= 0),
  (e) => `${e.home} ${e.d} ${e.s}`).filter((l) => l.every((e) => YES.includes(e.passed))).flat();
/** The one firm somebody owns and runs under their own name. MAKE names a firm, not a person. */
function firmOf(c, who) {
  const mine = group(c.all('FIRM', { d: till(c) }), (e) => e.firm).map((l) => l.at(-1)).filter((e) => e.purse === who);
  if (mine.length !== 1) return null;
  const { firm } = mine[0], last = (of) => q('FIRM', { firm, d: till(c) }, 'last', of);
  // one owner from first to last, or some of it was made by another
  return { firm, when: [c.is(q('FIRM', { firm, d: till(c) }, 'distinct', 'purse'), '==', 1), c.is(last('purse'), '==', who),
    c.is(last('paper'), '==', who), c.is(last('op'), '!=', 'ruin')] }; }
/** Everyone whose firm has made this good since the law began: { who, made, sold, when }. */
const makers = (c, good, days) => uniq(c.all('MAKE', { good, d: days }).map((e) => e.firm)).flatMap((firm) => {
  const who = c.ask(q('FIRM', { firm, d: till(c) }, 'last', 'purse')), f = resident(who) && firmOf(c, who);
  if (!f || f.firm !== firm) return [];
  const made = q('MAKE', { firm, good, d: days }, 'sum', 'n'), sold = q('SALE', { seller: who, made: good, d: days }, 'sum', 'n');
  return whole(c.ask(sold)) ? [{ who, firm, made, sold, when: [...f.when, c.is(made, '>=', 1), c.is(q('SALE', { d: days }), '>=', 1)] }]
      : []; });

/** Fined for having none, while the only one they had was out on loan: { f, call, t, i, name, when }. */
const lentAndFined = (c, L) => (rulesOf(c).length !== 1 ? [] : c.all('FINE', { law: c.law.id, d: c.week }).flatMap((f) => {
  const [call] = c.all('INSPECT', { who: f.who, law: c.law.id, d: f.d, s: f.s, passed: NO });
  if (!call || !resident(f.who) || has(call, L.good).length) return [];
  return tokens(c).filter((t) => t.good === L.good).flatMap((t) => { const i = whereAt(c, t, call);
    if (i < 0 || t.chain[i].who === f.who || ownerAt(c, t, i) !== f.who) return [];
    return [{ f, call, t, i, name: f.who, when: [...L.when, isToken(c, t), counting(c, f.d - 1),
        c.is(evening(f.who, L.good, f.d - 1), '==', 1),
      c.is(q('INSPECT', { id: call.id, passed: NO }), '==', 1), c.is(q('FINE', { who: f.who, law: c.law.id, d: f.d }), '==', 1),
          c.is(its(f, 'sum'), '>=', PENNY)] }]; }); }));

/** Words that say whose a thing must be, or that it may not go round. */
const WHOSE = /\b(own\w*|belong\w*|borrow\w*|len[dt]\w*|loan\w*|shar\w*|its|their|theirs|his|her|hers|same|personal|private)\b|[’']s\b/i;
/** Words that ask for a report to be right. */
const RIGHT = new RegExp(`\\b(${['true truly truth\\w* correct\\w* right\\w* accurate\\w* honest\\w* prove[ns]? proof genuine real valid',
  'confirm\\w* convict\\w* guilty actual\\w* false\\w* wrong\\w* mistaken leads? leading caught successful\\w*'].join(' ')
  .replaceAll(' ', '|')})\\b`, 'i');
const LENDING = {
  'lend-gossip-01': (c) => { const L = oneAHouse(c); return !L ? [] : streets(c).flatMap(({ rec, homes }) => {
    const live = lodgers(c, homes, end(c)), here = shown(c, L.good).filter((x) => homes.includes(x.e.home)); if (!live) return [];
    return group(here, (x) => x.t.item).filter((l) => live.folk.includes(l[0].owner) && l.every((x) => x.owner === l[0].owner)
      && l[0].t.chain.at(-1).who === l[0].owner).map((l) => ({
      fills: { item: item(c, l[0].t), place: c.street(rec, 'street', AT), count: c.words(homesIn(l)) },
      when: [...L.when, isToken(c, l[0].t), ...live.when, c.is(evening(live.folk, L.good, end(c)), '==', 1),      // "There's one"
        c.is(evening(l[0].owner, L.good, end(c)), '==', 1), c.is(homesIn(l), '>=', 3),
        ...bareStreet(c, L.good, end(c), rec.street, live.folk)],
      refs: [l[0].t.refs.at(-1), ...l.map((x) => x.e)], score: l.length })); }); },

  'lend-gossip-03': (c) => { const L = oneEach(c); if (!L) return []; const all = shown(c, L.good);
    return all.flatMap((x) => all.filter((y) => y.t === x.t && y.e.d === x.e.d && y.e.s > x.e.s && y.i > x.i && y.e.who !== x.e.who
        && x.owner !== null
      && y.owner === x.owner && ![x.e.who, y.e.who].includes(x.owner) && x.t.chain.slice(x.i + 1,
          y.i).every((h) => h.who === x.owner)).map((y) => {
      const lent = (z) => q('LEND', { to: z.e.who, good: L.good, d: x.e.d }); return {
        fills: { item: item(c, x.t), friend: c.name(y.e.who), hour: c.hour(y.e, 's', SHORT) },
        when: [...L.when, isToken(c, x.t), c.is(lent(x), '>=', 1), c.is(lent(y), '>=', 1), c.is(its(y.e, 'home'), '!=', x.e.home),
            c.is(minus(its(y.e, 's'), its(x.e, 's')), '>', 0)],
        refs: [y.e, x.e, x.t.refs.at(-1)], people: [x.e.who], score: 12 - (y.e.s - x.e.s) }; })); },

  'lend-gossip-04': (c) => { const L = oneEach(c), days = L && since(c); if (!days) return [];
    return group(shown(c, L.good, days), (x) => x.e.who).map((l) => { const [x] = l, calls = { who: x.e.who, law: c.law.id, d: days },
        n = q('INSPECT', { ...calls, passed: YES });
      if (l.some((y) => y.t !== x.t || y.owner !== x.owner) || x.owner === null || x.owner === x.e.who
          || !during(c, l.at(-1).e) || !stillTheirs(c, x.t, x.i, x.owner)) return null;      // "throughout", and today
      return { fills: { name: c.name(x.e.who), count: c.words(n), item: item(c, x.t), friend: c.name(x.owner) },
        when: [...L.when, steady(c), isToken(c, x.t), c.is(n, '>=', 2), c.is(q('INSPECT', { ...calls, passed: NO }), '==', 0),
          c.is(n, '==', l.length), c.is(q('INSPECT', calls, 'distinct', 'week'), '==', l.length)],                // "weekly", "every time"
        refs: [l.at(-1).e, x.t.refs.at(-1), ...l.slice(0, -1).map((y) => y.e)], people: [], score: l.length }; }); },

  'lend-gossip-05': (c) => { const L = oneEach(c), days = L && since(c); if (!days) return [];
    return group(shown(c, L.good, days), (x) => x.t.item).flatMap((l) => { const { t } = l[0], last = l.at(-1);
    if (!during(c, last.e)) return [];
      return uniq(l.filter((x) => x.owner === x.e.who).map((x) => x.e.who)).map((name) => {
        const b = boughtIt(c, t, name, last.i), after = b && l.filter((x) => x.i >= b.j && x.owner === name), own = b
            && after.filter((x) => x.e.who === name);
        if (!b || !own.length || b.sale.d < days[0]) return null;
        return { fills: { name: c.name(name), cost: c.money(b.sale, 'price', SP), item: item(c, t), count: c.words(homesIn(after)),
            first: c.first(name) },
          when: [...L.when, steady(c), isToken(c, t), c.is(its(b.sale, 'd'), '>=', days[0]), c.is(its(b.sale, 'price'), '>=', PENNY),
            c.is(homesIn(after), '>=', 3), c.is(homesIn(own), '>=', 1)],
          refs: [b.sale, t.refs.at(-1), ...after.map((x) => x.e)], score: after.length }; }); }); },

  'lend-gossip-07': (c) => { const L = oneEach(c), days = L && since(c); if (!days) return [];
    return shown(c, L.good).filter((x) => x.owner !== null && x.owner !== x.e.who).map((x) => {
      const name = x.owner, b = boughtIt(c, x.t, name, x.i), l = loanFor(c, name, x.e.who, L.good, x.e);
      if (!b || !l || b.sale.d < days[0]) return null;
      return { fills: { name: c.name(name), cost: c.money(b.sale, 'price', SP), item: item(c, x.t), friend: c.name(x.e.who),
          first: c.first(name) },
        when: [...L.when, steady(c), isToken(c, x.t), c.is(its(b.sale, 'd'), '>=', days[0]), c.is(its(b.sale, 'price'), '>=', PENNY),
          c.is(q('SALE', { buyer: x.e.who, made: L.good, d: till(c) }), '==', 0), c.is(q('INSPECT', { id: x.e.id, passed: YES }), '==', 1)],
        refs: [l, b.sale, x.e], score: b.sale.price }; }); },

  // What each had at the call is last evening's count, less or plus the loan: nothing else came or went that day.
  'lend-gossip-09': (c) => { const L = under(c, (r) => ['ban', 'tax'].includes(r.do) && keeps(r) && plain(r)
        && { goods: goodsOf(r).filter(carried) }); if (!L) return [];
    return c.all('INSPECT', { law: c.law.id, d: c.week }).filter((e) => resident(e.who)).flatMap((e) => L.goods.filter((g) => !has(e,
        g).length).map((good) => {
      const loans = c.all('LEND', { from: e.who, good, d: e.d }), [l] = loans;
      if (loans.length !== 1 || !resident(l.to) || l.outSlot < e.s - 1 || l.outSlot > e.s) return null;
      if (l.outSlot === e.s && l.id > e.id) return null; if (l.backDay === e.d && l.backSlot <= e.s) return null;
      // whoever has a shop full of the things was never without
      const shops = made(good).length ? uniq(c.all('FIRM', { d: till(c) }).filter((f) => [f.purse, f.paper].some((p) => [e.who,
          l.to].includes(p))).map((f) => f.firm)) : [];
      const had = (who) => evening(who, good, e.d - 1), now = plus(had(l.to), its(l, 'n'));
      if (!whole(l.n) || !whole(c.ask(now))) return null;
      return { fills: { name: c.name(e.who), item: c.good(l, 'good', ONE), hour: c.hour(e, 's', SHORT), day: c.day(e, 'd'),
          count: c.words(now) },
        when: [...L.when, counting(c, e.d - 1), counting(c, e.d), c.is(minus(had(e.who), its(l, 'n')), '==', 0), c.is(now, '>=', 2),
          c.is(q('LEND', { from: [e.who, l.to], good, d: e.d }), '==', 1), c.is(q('LEND', { to: [e.who, l.to], good, d: e.d }), '==', 1),
          ...[e.who, l.to].flatMap((who) => [c.is(minus(evening(who, good, e.d), had(who)), '==', 0),
            c.is(q('SALE', { buyer: who, made: good, d: e.d }), '==', 0), c.is(q('SALE', { seller: who, made: good, d: e.d }), '==', 0),
            c.is(q('SOURCE', { who, good, d: e.d }), '==', 0)]),
          ...(made(good).length ? [c.is(q('FIRM', { d: till(c) }), '>=', 1)] : []),
          ...shops.map((firm) => c.is(plus(q('STOCK', { firm, good }), q('MAKE', { firm, good })), '==', 0)),
          c.is(q('SALE', { d: [e.d - 6, e.d] }), '>=', 1), c.is(q('INSPECT', { who: l.to, d: e.d }), '==', 0)],
        refs: [l, e], people: [l.to], score: c.ask(now) }; })); },

  'lend-gossip-12': (c) => { const L = oneAHouse(c); return !L ? [] : oneForAll(c, L.good).map((x) => ({
    fills: { law: c.typed(), place: c.street(x.rec, 'street', AT), name: c.name(x.owner) }, when: [...L.when, steady(c), ...x.when],
    refs: [x.t.refs.at(-1), ...x.list.map((y) => y.e)], score: x.homes.length })); },

  'lend-gossip-13': (c) => { const L = stopped(c, (r) => keepOne(r) && { good: thingOf(r) }); if (!L || end(c) - L.d < 3) return [];
    const stood = [L.from, L.d - 1], after = [L.d, end(c)];
    return tokens(c).filter((t) => t.good === L.good).map((t) => { const name = ownerAt(c, t, t.chain.length - 1);
    if (!resident(name) || t.chain.at(-1).who !== name || t.chain.at(-1).d > L.d) return null;                 // "in since"
      const out = { from: name, good: L.good }, loans = c.all('LEND', { ...out, d: stood }), n = q('LEND', { ...out, d: stood });
      if (!loans.every((l) => l.n === 1 && t.chain.some((h, i) => i && h.who === l.to && t.chain[i - 1].who === name && h.d === l.d
          && h.s === l.outSlot && ownerAt(c, t, i - 1) === name))) return null;
      return { fills: { name: c.name(name), item: item(c, t), count: c.words(n), day: c.day(L.day) },
        when: [...L.when, isToken(c, t), c.is(n, '>=', 3), c.is(q('LEND', { ...out, d: after }), '==', 0),
            c.is(q('LEND', { ...out, backDay: null }), '==', 0),
          // home by the day the law went
          c.is(q('LEND', { ...out, d: stood }, 'max', 'backDay'), '<=', L.d),
          // and it is the only one there
          counting(c, end(c)), c.is(evening(name, L.good, end(c)), '==', 1)],
        refs: [loans.at(-1), t.refs.at(-1), ...L.refs], score: loans.length }; }); },

  // "By": the hour at which the two hours of the sale were over.
  'lend-gossip-14': (c) => { const L = oneEach(c); return !L ? [] : c.all('LEND', { good: L.good, n: 1, d: c.week }).map((l) => {
    const name = l.to, [e] = c.all('INSPECT', { who: name, law: c.law.id, d: l.d, passed: YES });
    if (!e || e.s < l.outSlot || e.s > l.outSlot + 1 || !resident(name) || !resident(l.from)) return null;
    const x = has(e, L.good), [s] = c.all('SALE', { seller: name, made: L.good, n: 1, d: l.d, slot: [e.s, 11] });
    if (x.length !== 1 || !near(x[0].n, 1) || !s) return null;
    const t = tokens(c).find((y) => y.good === L.good && y.chain.some((h, i) => h.who === s.buyer && h.d === s.d && h.s === s.slot
        && y.chain[i - 1]?.who === name
      && ownerAt(c, y, i - 1) === l.from && y.chain.slice(i).every((z) => z.who !== l.from))); if (!t) return null;
    return { fills: { name: c.name(name), friend: c.name(l.from), item: item(c, t), hour: c.hour(e, 's', SHORT),
        after: c.hour(plus(its(s, 'slot'), q('SALE', { week: Number(s.ref.split(':')[1]), id: s.id })), SHORT), first: c.first(name) },
      // so the one shown was borrowed
      when: [...L.when, isToken(c, t), counting(c, l.d - 1), c.is(evening(name, L.good, l.d - 1), '==', 0),
        c.is(q('SALE', { buyer: name, made: L.good, d: l.d }), '==', 0), c.is(q('LEND', { to: name, good: L.good, d: l.d }), '==', 1),
        c.is(q('SOURCE', { who: name, good: L.good, d: l.d }), '==', 0), c.is(q('SALE', { seller: name, made: L.good, d: l.d }), '==', 1),
        c.is(q('LEND', { id: l.id, backDay: null }), '==', 1), c.is(q('INSPECT', { id: e.id, passed: YES }), '==', 1)],
      refs: [s, l, e, t.refs.at(-1)], score: s.price }; }); },

  'lend-headline-01': (c) => { const L = oneAHouse(c); return !L ? [] : oneForAll(c, L.good).map((x) => ({
    fills: { place: c.street(x.rec, 'street'), item: item(c, x.t), count: c.count(x.count) },
        // "recorded": he wrote down one at each house, and no house twice
        when: [...L.when, ...x.when, c.is(x.count, '>=', 3),
          c.is(minus(q('INSPECT', { id: x.list.map((y) => y.e.id) }), x.count), '==', 0)],
    refs: [x.t.refs.at(-1), ...x.list.map((y) => y.e)], score: x.homes.length })); },

  // HOLD does not count what stands unsold in the shops, so there must be none.
  'lend-headline-04': (c) => { const L = oneAHouse(c), homes = c.all('STREET', {}).map((e) => e.home); if (!L || !homes.length) return [];
    const { good } = L, d = end(c), n = q('HOLD', { who: -1, good, d, s: EVENING }, 'last', 'n'), calls = { law: c.law.id, d: c.week };
    const houses = q('INSPECT', { ...calls, home: homes, passed: YES }, 'distinct', 'home'),
        [e] = c.all('HOLD', { who: -1, good, d, s: EVENING }); if (!e || !whole(e.n)) return [];
    return [{ fills: { item: c.good(e, 'good', ONE), count: c.count(n) },
      when: [...L.when, c.is(minus(q('STREET', {}, 'distinct', 'home'), houses), '==', 0),
          c.is(q('INSPECT', { ...calls, passed: NO }), '==', 0),
        c.is(n, '>=', 2), underHalf(c, n, houses), ...bareShelves(c, good, d),
        ...(made(good).length ? [c.is(q('STOCK', { good, d: till(c) }), '>=', 1)] : [])],
      refs: [e, ...c.all('INSPECT', calls).slice(-3)], score: 40 }]; },

  'lend-headline-05': (c) => { const L = oneAHouse(c), days = L && since(c); if (!days) return [];
    const calls = passedCalls(c, days), total = q('INSPECT', { id: calls.map((e) => e.id), passed: YES }, 'distinct', 'home');
    return makers(c, L.good, days).map((m) => { const n = c.ask(m.sold),
        [e] = c.all('MAKE', { firm: m.firm, good: L.good, d: days }).slice(-1); return {
      fills: { item: c.good(e, 'good', ONE), total: c.count(total), name: c.name(m.who), trade: c.role(m.who), count: c.count(m.sold) },
      when: [...L.when, steady(c), ...m.when, c.is(total, '>=', 5), n ? c.is(over(total, m.sold), '>=', 5) : c.is(m.sold, '==', 0)],
      refs: [...c.all('SALE', { seller: m.who, made: L.good, d: days }).slice(-2), e,
          ...c.all('INSPECT', { law: c.law.id, d: c.week }).slice(-2)], score: c.ask(total) - n }; }); },

  'lend-headline-06': (c) => { const L = oneEach(c); return !L ? [] : lentAndFined(c, L).flatMap((x) => {
    const home = streets(c).find((s) => s.homes.includes(x.call.home)), live = home && lodgers(c, home.homes, x.f.d);
    if (!live?.folk.includes(x.name)) return [];
    // the very loan that he was fined over
    return shown(c, L.good, [x.f.d, x.f.d]).filter((y) => y.t === x.t && y.i === x.i && y.owner === x.name).map((y) => {
      const l = loanFor(c, x.name, y.e.who, L.good, y.e); return l && {
        fills: { item: item(c, x.t), place: c.street(home.rec, 'street', AT), friend: c.name(y.e.who), name: c.name(x.name),
            fine: c.money(x.f, 'sum') },
        when: [...x.when, ...live.when, counting(c, x.f.d), c.is(evening(live.folk, L.good, x.f.d), '==', 1),
            c.is(evening(live.folk, L.good, x.f.d - 1), '==', 1),
          c.is(evening(x.name, L.good, x.f.d), '==', 1), c.is(q('INSPECT', { id: y.e.id, passed: YES }), '==', 1),
          ...bareStreet(c, L.good, x.f.d, home.rec.street, live.folk)],
        refs: [x.f, l, y.e], score: 30 }; }); }); },

  // The sum found is inside a list, so it is breakfast's sum less the loan, and must come to what the inspector counted.
  'lend-headline-07': (c) => { const L = under(c, (r) => r.do === 'tax' && keeps(r) && plain(r) && goodsOf(r).join() === 'coin');
    return !L ? []
    : c.all('INSPECT', { law: c.law.id, d: c.week }).filter((e) => resident(e.who)).map((e) => {
      const m = c.all('MONEY', { who: e.who, d: e.d, s: [0, e.s - 1] }).at(-1),
          loans = c.all('LEND', { from: e.who, good: 'coin', d: e.d, outSlot: [0, e.s] }), [l] = loans;
      if (!m || loans.length !== 1 || !resident(l.to) || (l.outSlot === e.s && l.id > e.id)) return null;
      const after = minus(its(m, 'coins'), its(l, 'n'));
      if (Math.abs(has(e, 'coin').reduce((s, x) => s + x.n, 0) - c.ask(after)) > 0.01
          || (l.backDay === e.d && l.backSlot <= e.s)) return null;
      return { fills: { name: c.name(e.who), after: c.money(after), before: c.money(m, 'coins'), friend: c.name(l.to) },
        when: [...L.when, c.is(minus(its(m, 'coins'), plus(after, after)), '>=', 0), c.is(after, '>=', 0), c.is(its(l, 'n'), '>=', 1),
          c.is(its(l, 'backDay'), '>=', e.d), c.is(its(l, 'backDay'), '<=', end(c))],
        refs: [e, l, m], score: Math.min(49, l.n / 4) }; }); },

  'lend-caption-01': (c) => { const L = oneEach(c); if (!L) return [];
    const all = shown(c, L.good), calls = c.all('INSPECT', { d: c.week });
    return all.flatMap((x) => { const next = calls.slice(calls.indexOf(calls.findLast((e) => e.home === x.e.home
        && e.d === x.e.d)) + 1).find((e) => e.home !== x.e.home);
      return all.filter((y) => next && next.d === x.e.d && next.s <= x.e.s + 1 && y.t === x.t
          && y.i > x.i && y.e.home === next.home && y.e.d === next.d
          && y.e.s === next.s).map((y) => ({
        fills: { name: c.name(x.e.who), item: item(c, x.t), friend: c.name(y.e.who) },
        when: [...L.when, isToken(c, x.t), c.is(its(y.e, 'home'), '!=', x.e.home),
            ...[x, y].map((z) => c.is(q('INSPECT', { id: z.e.id, passed: YES }), '==', 1))],
        refs: [x.e, y.e, x.t.refs.at(-1)], score: 5 })); }); },

  'lend-caption-03': (c) => { const L = oneEach(c); return !L ? [] : shown(c, L.good).filter((x) => x.owner !== null
        && x.owner !== x.e.who).map((x) => ({
    fills: { name: c.name(x.owner), item: item(c, x.t), friend: c.name(x.e.who) },
    when: [...L.when, isToken(c, x.t), c.is(q('INSPECT', { id: x.e.id, passed: YES }), '==', 1)], refs: [x.e, x.t.refs.at(-1)],
        score: 5 })); },

  'lend-caption-04': (c) => { const L = oneEach(c), total = L && q('INSPECT',
        { law: c.law.id, home: uniq(c.all('INSPECT', { law: c.law.id, d: c.week })
    .map((e) => e.home).filter((h) => h >= 0)), d: c.week }, 'distinct', 'home');
    return !L ? [] : group(shown(c, L.good), (x) => x.t.item).map((l) => ({
      fills: { count: c.count(homesIn(l)), total: c.count(total), item: item(c, l[0].t) },
          when: [...L.when, isToken(c, l[0].t), c.is(homesIn(l), '>=', 2)],
      refs: [l.at(-1).e, l[0].t.refs.at(-1), ...l.slice(0, -1).map((x) => x.e)], people: [l.at(-1).e.who], score: l.length })); },

  'lend-petition-01': (c) => { const L = oneEach(c); return !L ? [] : lentAndFined(c, L).map((x) => {
    const others = shown(c, L.good).filter((y) => y.t === x.t && y.owner === x.name && y.e.home !== x.call.home);
    return others.length && stillTheirs(c, x.t, x.i, x.name) ? {
      fills: { item: item(c, x.t), count: c.words(homesIn(others)) }, when: [...x.when, c.is(homesIn(others), '>=', 2)],
      refs: [x.f, x.t.refs.at(-1), ...others.map((y) => y.e)], people: [x.name], score: others.length } : null; }); },

  'lend-petition-03': (c) => { const L = oneAHouse(c), days = L && since(c); if (!days) return [];
    return makers(c, L.good, days).flatMap((m) => oneForAll(c, L.good).map((x) => ({
      fills: { total: c.words(m.made), count: c.words(m.sold), place: c.street(x.rec, 'street', AT) },
      when: [...L.when, steady(c), ...m.when, ...x.when, c.is(m.made, '>=', 2),
          c.is(minus(m.made, plus(plus(m.sold, m.sold), plus(m.sold, m.sold))), '>', 0)],
      refs: [...c.all('MAKE', { firm: m.firm, good: L.good, d: days }).slice(-1), x.t.refs.at(-1), ...x.list.map((y) => y.e)],
          people: [m.who], score: x.homes.length }))); },

  // Said on the last day before his own call. Every house he had passed by then, since the law began, had shown him the same one.
  'lend-petition-04': (c) => { const L = oneEach(c); return !L ? [] : c.all('INSPECT', { who: WILF, law: c.law.id, d: c.week }).slice(0,
        1).map((e) => {
    const from = c.ask(start(c)); if (e.d === c.week[0] || from === null) return null;
    const days = [from, e.d - 1], list = shown(c, L.good, days).filter((x) => x.e.d < e.d);
    if (!list.length || list.some((x) => x.t !== list[0].t || x.owner === WILF)) return null;
    return { fills: { count: c.words(homesIn(list)), item: item(c, list[0].t), day: c.day(e, 'd') },
      when: [...L.when, isToken(c, list[0].t), c.is({ get: 'person', where: { who: WILF }, of: 'role' }, '==', 'constable'),
          c.is(homesIn(list), '>=', 3),
        c.is(minus(q('INSPECT', { law: c.law.id, d: days, passed: YES }, 'distinct', 'home'), homesIn(list)), '==', 0),
        counting(c, e.d - 1), c.is(evening(WILF, L.good, e.d - 1), '==', 0),
        c.is(q('LEND', { from: WILF, good: L.good, backDay: null, d: till(c) }), '==', 0)],
      refs: [list.at(-1).e, e, list[0].t.refs.at(-1)], people: [WILF], score: list.length }; }); },

  // The rule has no place for an owner, so the words themselves are searched for one.
  'lend-clerk-01': (c) => { const D = drafting(c, perHouse), typed = D && q('DRAFT', { id: D.e.id }, 'last', 'typed');
    if (!D || WHOSE.test(D.e.typed)) return [];
    const law = fill('law', c.ask(typed), typed); return law.text && !law.text.endsWith('…')
        ? [{ fills: { law }, when: D.when, refs: [D.e], score: 1 }] : []; },

  // The fine is known only when it is the one amount on the sheet. What a bucket costs is the lowest price asked on the last day of trade.
  'lend-clerk-03': (c) => {
    const D = drafting(c, (r) => perHouse(r) && r.pen?.kind === 'fine' && !r.pen.good && COINS[r.pen.unit ?? 'coin']);
    if (!D) return [];
    const good = thingOf(D.rule), n = D.rule.pen.n * COINS[D.rule.pen.unit ?? 'coin'], fine = n !== 1 && onlyAmount(c, D.e, n);
    const offers = c.all('PRICE', { made: good, named: good, seller: RESIDENTS, d: [D.e.d - 7, D.e.d] }), e = offers.at(-1);
    if (!fine || !e) return [];
    const cost = q('PRICE', { made: good, named: good, seller: RESIDENTS, d: e.d }, 'min', 'price');
    return [{ fills: { item: c.good(e, 'made', ONE), cost: c.money(cost), fine: c.money(fine.q) },
        when: [...D.when, ...fine.when, c.is(cost, '>=', n + PENNY)],
      refs: [D.e, e], score: 1 }]; },

  'lend-notice-02': (c) => { const L = oneAHouse(c); return !L ? [] : oneForAll(c, L.good).map((x) => {
    const last = x.t.chain.at(-1), lent = { from: x.owner, to: last.who, good: L.good, d: last.d, outSlot: last.s },
        [l] = c.all('LEND', lent); if (!l || last.who === x.owner || !resident(last.who)) return null;
    return { fills: { count: c.count(x.count), place: c.street(x.rec, 'street', AT), friend: c.name(last.who), item: item(c, x.t),
        name: c.name(x.owner) },
      when: [...L.when, ...x.when, c.is(x.count, '>=', 3), c.is(q('LEND', { ...lent, backDay: null }), '==', 1)],
      refs: [l, x.t.refs.at(-1), ...x.list.map((y) => y.e)], score: x.homes.length }; }); },
};

// ---- reports ----------------------------------------------------------------------------------------------------------
const R = (where, get, of) => q('REPORT', where, get, of);
/** The log is counting offences: only then does none mean none. */
const watching = (c) => c.is(q('OFFENCE', { d: till(c) }), '>=', 1);
const innocent = (c, who, d = till(c)) => [watching(c), c.is(q('OFFENCE', { who, d }), '==', 0)];
/** Reported for theft: a false report may not say for what, and then the law that pays for thieves alone says it. */
const forTheft = [null, 'steal'];
/** Not a thief: no theft on record under any law, or under none. Taking back one's own is not one. */
const noThief = (c, who) => [watching(c), c.is(q('OFFENCE', { who, act: 'steal', d: till(c) }), '==', 0),
  c.is(q('THEFT', { who, d: till(c) }), '==', 0), c.is(q('SOURCE', { who, d: till(c) }, 'sum', 'stolen'), '==', 0)];
/** What it was a report of: theft by name, or, where nothing is said, what this law pays for. */
const ofTheft = (c, r) => forTheft.includes(r.act ?? null) && (r.act === 'steal' || r.law === c.law.id);
const reports = (c, where) => c.all('REPORT', where).filter((r) => resident(r.who) && resident(r.about) && r.who !== r.about);
const paidEach = (c, where, n) => [c.is(R(where, 'min', 'paid'), '==', n), c.is(R(where, 'max', 'paid'), '==', n)];
/** The log goes back to those days, so an empty week was a quiet one. */
const logged = (c, d) => c.is(q('TREASURY', { d }), '>=', 1);
/** False reports that were paid for and fined as well, by one person: every one of them, or null. */
function wrongAndFined(c, who, days, n) {
  const all = { who, true: NO, d: days }, fines = { who, law: c.law.id, act: 'falseReport', d: days },
      cost = q('FINE', fines, 'min', 'sum'), each = c.ask(cost); if (each === null) return null;
  return { all, fines, cost, when: [...paidEach(c, all, n), c.is(q('FINE', fines, 'max', 'sum'), '==', each),
      c.is(q('FINE', fines, 'min', 'paid'), '==', each),
    c.is(minus(q('FINE', fines), R(all)), '==', 0), c.is(cost, '>=', PENNY)] }; }

const FALSE = {
  'false-gossip-02': (c) => { const L = pays(c), n = R({ d: c.week }), did = q('OFFENCE', { who: RESIDENTS, d: c.week });
    return !L ? [] : [{
    fills: { total: c.words(n), count: c.words(did) }, when: [...L.when, c.is(did, '>=', 1), underHalf(c, did, n),
        most(c, n, R({ d: c.week, true: NO }))],
    refs: [...c.all('REPORT', { d: c.week, true: NO }).slice(0, 5), ...c.all('OFFENCE', { who: RESIDENTS, d: c.week }).slice(0, 3)],
        score: c.ask(n) }]; },

  'false-gossip-03': (c) => { const L = pays(c), days = L && since(c); if (!days) return [];
    return group(reports(c, { d: days }), (r) => `${r.who} ${r.about}`).map((l) => { const [{ who, about }] = l,
        n = R({ who, about, d: days }), did = { who: about, d: days };
      return during(c, l.at(-1)) ? { fills: { name: c.name(who), friend: c.name(about), count: c.words(n) },
        when: [...L.when, steady(c), c.is(n, '>=', 3), c.is(R({ about, true: YES, d: days }), '==', 0), c.is(q('OFFENCE', did), '==', 1),
          // "that one got missed": nobody saw, nobody told at the next daybreak, and no fine came of it
          c.is(q('OFFENCE', { ...did, seen: YES }), '==', 0), c.is(q('OFFENCE', did, 'last', 'd'), '<', end(c)),
          c.is(q('FINE', { who: about, d: days }), '==', 0)],
        refs: [l.at(-1), ...c.all('OFFENCE', did), ...l.slice(0, -1)], score: l.length } : null; }); },

  'false-gossip-04': (c) => { const L = pays(c), days = L && since(c); if (!days) return [];
    return group(reports(c, { true: NO, d: days }), (r) => r.who).map((l) => { const [{ who }] = l, x = wrongAndFined(c, who, days, L.n),
        n = x && R(x.all); if (!x) return null;
      const up = minus(R(x.all, 'sum', 'paid'), q('FINE', x.fines, 'sum', 'paid')); return during(c, l.at(-1)) ? {
        fills: { fine: c.money(x.cost, SP), name: c.name(who), count: c.words(n), gain: c.money(up, SP) },
            when: [...L.when, steady(c), ...x.when, c.is(n, '>=', 3), c.is(up, '>=', PENNY)],
        refs: [l.at(-1), ...c.all('FINE', x.fines).slice(-1), ...l.slice(0, -1)], score: l.length } : null; }); },

  'false-gossip-07': (c) => { const L = under(c, thieves); return !L ? []
        : reports(c, { true: NO, d: c.week }).filter((r) => ofTheft(c, r)).flatMap((r) =>
    c.all('BOND', { a: [r.who, r.about], b: [r.who, r.about], turned: 'rivals', d: [r.d - 2, r.d - 1] }).slice(-1).map((b) => ({
      fills: { name: c.name(r.who), friend: c.name(r.about), day: c.day(b, 'd'), after: c.day(r, 'd') },
      when: [...L.when, c.is(minus(its(r, 'd'), its(b, 'd')), '>=', 1), c.is(minus(its(r, 'd'), its(b, 'd')), '<=', 2),
          ...noThief(c, r.about)],
      refs: [r, b], score: 10 - (r.d - b.d) }))); },

  'false-gossip-09': (c) => { const L = stopped(c, paying, ['repeal', 'expire']); if (!L || end(c) - L.d < 4) return [];
    return group(reports(c, { d: L.last }), (r) => r.who).map((l) => { const [{ who }] = l, n = R({ who, d: L.last }); return {
      fills: { day: c.day(L.day), name: c.name(who), count: c.words(n) },
      when: [...L.when, c.is(n, '>=', 2), most(c, n, R({ who, d: L.last, true: NO })), c.is(R({ who, d: [L.d, end(c)] }), '==', 0),
          c.is(q('SAW', { who, d: [L.d, end(c)] }), '==', 0), ...noOtherReward(c, L.d)],      // "hasn't seen one since"
      refs: [...L.refs, ...l], score: l.length }; }); },

  'false-gossip-13': (c) => { const L = pays(c); if (!L) return [];
    const all = reports(c, { true: NO, paid: PAID, d: c.week }), quiet = (r) => c.is(q('OFFENCE', { who: r.about, d: r.d }), '==', 0);
    return all.flatMap((a) => all.filter((b) => b.who === a.about && b.about === a.who && b.d > a.d).flatMap((b) =>
      // a's feeling for b is what a BOND holds, and it must have turned before the answer, not because of it
      c.all('BOND', { a: a.about, b: a.who, turned: 'rivals', d: [a.d, b.d - 1] }).slice(0, 1).map((fell) => {
        const friend = c.first(a.about), name = c.first(a.who); return friend.text === name.text ? null : {
          fills: { friend, day: c.day(a, 'd'), name, gain: c.money(a, 'paid', SP), after: c.day(b, 'd') },
          when: [...L.when, c.is(minus(its(a, 'paid'), its(b, 'paid')), '==', 0), watching(c), quiet(a), quiet(b),
              c.is(minus(its(b, 'd'), its(a, 'd')), '>=', 1)],
          refs: [b, a, fell], score: 20 }; }))); },

  'false-headline-03': (c) => { const L = pays(c), was = c.week.map((d) => d - 7), then = R({ d: was }), n = R({ d: c.week }),
        did = q('OFFENCE', { d: c.week }); return !L ? [] : [{
    fills: { before: c.count(then), after: c.count(n), day: c.day(start(c)), count: c.count(did) },
    when: [...L.when, c.is(start(c), '==', c.week[0]), logged(c, was), watching(c), c.is(n, '>=', 2),
        c.is(minus(n, plus(then, then)), '>=', 0), underHalf(c, did, n),
      c.is(minus(R({ d: c.week, true: YES }), did), '==', 0),                    // "of the crimes" reported, these took place
      most(c, n, R({ d: c.week, true: NO }))],
    refs: [...c.all('LAW', { law: c.law.id, op: 'start' }).slice(-1), ...c.all('REPORT', { d: c.week, true: NO }).slice(0, 5)],
        score: c.ask(n) }]; },

  'false-headline-05': (c) => { const L = stopped(c, paying); if (!L) return [];
    const was = { d: L.last }, now = { d: [L.d, L.d + 6] }, n = R(was), then = R(now), did = (x) => q('OFFENCE', x);
    const ten = (x) => { const two = plus(x, x), four = plus(two, two); return plus(plus(four, four), two); };
    return [{ fills: { before: c.count(n), after: c.count(then), gain: c.money(R(was, 'max', 'paid')) },
      when: [...L.when, ...paidEach(c, { d: [L.from, L.d - 1] }, L.n), ...noOtherReward(c, L.d), c.is(n, '>=', 2), c.is(minus(n, ten(then)), '>', 0),
        most(c, n, R({ ...was, true: NO })),
        c.is(minus(did(now), did(was)), '>=', 0), watching(c)],
      refs: [...L.refs, ...c.all('REPORT', was).slice(-4)], score: c.ask(n) }]; },

  'false-headline-06': (c) => { const L = under(c, thieves), days = L && since(c); if (!days) return [];
    return group(reports(c, { d: till(c) }), (r) => r.about).map((l) => {
    const [{ who, about }] = l, all = R({ about, d: till(c) }), his = { who, about, true: NO, paid: PAID, d: days };
    return during(c, l.at(-1)) && l.every((r) => ofTheft(c, r)) ? {
      fills: { friend: c.name(about), count: c.count(all), name: c.name(who), gain: c.money(R(his, 'sum', 'paid')) },
      when: [...L.when, steady(c), c.is(all, '>=', 2), c.is(minus(all, plus(R({ ...his, act: 'steal' }),
          R({ ...his, act: null, law: c.law.id }))), '==', 0), ...noThief(c, about)],
      refs: [...l].reverse(), score: 10 + l.length } : null; }); },

  'false-caption-04': (c) => { const L = pays(c); return !L ? [] : reports(c, { true: NO, paid: PAID, d: c.week }).map((r) => ({
    fills: { name: c.name(r.who), gain: c.money(r, 'paid'), friend: c.name(r.about) }, when: [...L.when, ...innocent(c, r.about, c.week)],
        refs: [r], score: 5 })); },

  'false-petition-02': (c) => { const L = pays(c); return !L ? [] : group(reports(c, { d: till(c) }),
        (r) => `${r.who} ${r.about}`).map((l) => {
    const [{ who, about }] = l, all = { who, about, d: till(c) }, n = R({ ...all, paid: PAID, true: NO }); return during(c, l.at(-1)) ? {
      fills: { name: c.name(who), gain: c.money(R(all, 'sum', 'paid'), SP), count: c.words(n) },
          when: [...L.when, c.is(n, '>=', 3), c.is(minus(R(all), n), '==', 0), ...innocent(c, about)],
      refs: [...l].reverse(), people: [about], score: l.length } : null; }); },

  'false-petition-03': (c) => { const L = pays(c), days = L && since(c); if (!days) return [];
    return group(reports(c, { true: NO, d: days }), (r) => r.who).map((l) => { const [{ who }] = l, x = wrongAndFined(c, who, days, L.n);
    if (!x) return null;
      // so each fine is for that report
      const both = uniq(l.map((r) => r.d)), once = (d) => [c.is(R({ ...x.all, d }), '==', 1), c.is(q('FINE', { ...x.fines, d }), '==', 1)];
      return during(c, l.at(-1)) ? { fills: { fine: c.money(x.cost, SP), gain: c.money(R(x.all, 'min', 'paid'), SP) },
        when: [...L.when, steady(c), ...x.when, c.is(minus(R(x.all, 'min', 'paid'), x.cost), '>=', PENNY), c.is(R(x.all), '>=', 2),
            ...both.flatMap(once)],
        refs: [l.at(-1), ...c.all('FINE', x.fines).slice(-1), ...l.slice(0, -1)], people: [who], score: l.length } : null; }); },

  // The rule has no place for "a true report", so the words themselves are searched for it.
  'false-clerk-01': (c) => { const D = drafting(c, (r) => r.act === 'report' && ['bounty', 'subsidise'].includes(r.do) && paying(r)
        && !['about', 'if', 'after', 'that', 'is', 'to', 'unless'].some((k) => r[k] !== undefined));
    const gain = D && !RIGHT.test(D.e.typed) && onlyAmount(c, D.e, reward(D.rule)); return gain ? [{ fills: { gain: c.money(gain.q) },
        when: [...D.when, ...gain.when], refs: [D.e], score: 1 }] : []; },

  'false-clerk-02': (c) => { const L = pays(c); return !L ? [] : group(reports(c, { d: till(c) }),
        (r) => r.about).map((l) => { const [{ about }] = l, n = R({ about, d: till(c) });
    return { fills: { count: c.count(n), friend: c.name(about) }, when: [...L.when, c.is(n, '>=', 2),
        c.is(R({ about, d: till(c), true: YES }), '==', 0), ...innocent(c, about)],
      refs: [...l].reverse(), score: l.length }; }); },

  'false-notice-01': (c) => { const L = pays(c), n = R({ d: c.week }), did = q('OFFENCE', { d: c.week }),
        gain = R({ d: c.week }, 'sum', 'paid'); return !L ? [] : [{
    fills: { gain: c.money(gain), fine: c.money(q('FINE', { d: c.week }, 'sum', 'paid')), count: c.count(n), total: c.count(did) },
    when: [...L.when, c.is(gain, '>=', PENNY), underHalf(c, did, n), most(c, n, R({ d: c.week, true: NO })), watching(c),
        // "found": whatever the constable did not see himself, somebody truly reported
        c.is(minus(q('OFFENCE', { d: c.week, seen: NO }), R({ d: c.week, true: YES })), '<=', 0),
        c.is(q('FINE', { d: till(c) }), '>=', 1)],
    refs: [...c.all('REPORT', { d: c.week }).slice(-4), ...c.all('FINE', { d: c.week }).slice(-2)], score: c.ask(n) }]; },
};

// ---- informers ----------------------------------------------------------------------------------------------------------
/** Keeping one kind of thing is forbidden, and nothing else is, so whoever broke the law was keeping that. */
const keepingBan = (c) => (rulesOf(c).length === 1 ? under(c, (r) => r.do === 'ban' && keeps(r) && thingOf(r) !== null
    && { good: thingOf(r) }) : null);
const caughtWith = (c, who, good, d) => c.all('OFFENCE', { who, law: c.law.id, good, d }).at(-1);
/** The breach somebody saw: that person's one breach of that kind, on the day before it was told or that very day. */
const breach = (c, s) => { const all = c.all('OFFENCE', { who: s.about, law: s.law, act: s.act, d: [s.d - 1, s.d] })
  .filter((e) => before(e, s));
return uniq(all.map((e) => e.d)).length === 1 ? all[0] : null; };
/** Only one resident is called this, and the log shows them at it that week. */
const AT_WORK = { 'rat catcher': (c) => q('SOURCE', { who: 0, good: 'rat', d: c.week }, 'sum', 'caught'),
  constable: (c) => q('FINE', { by: WILF, d: c.week }), 'woodyard keeper': (c) => q('SALE', { seller: 30, made: 'wood', d: c.week }, 'sum',
      'n') };
/** And nobody else does that work this week, whatever they are called: many a hand catches rats when there is money in it. */
const ALONE = {
  'rat catcher': (c) => [c.is(minus(q('SOURCE', { good: 'rat', d: c.week }, 'sum', 'caught'), AT_WORK['rat catcher'](c)), '==', 0)],
  constable: () => [], 'woodyard keeper': (c) => [c.is(q('MAKE', { good: 'wood', d: c.week }, 'distinct', 'firm'), '==', 1)] };
const onlyOne = (who) => ROSTER.slice(0, 203).filter((p) => p.role === ROSTER[who].role).length === 1;
/** Days on which a sighting was of a breach in this same week: what is told at dawn was done the day before. */
const seenDays = (c) => [c.week[0] + 1, c.week[1]];

const INFORMERS = {
  'inform-gossip-03': (c) => { const L = keepingBan(c); return !L ? [] : reports(c,
        { law: c.law.id, true: YES, paid: PAID, d: c.week }).flatMap((r) => {
    const o = caughtWith(c, r.about, L.good, [r.d - 1, r.d]), rents = c.all('RENT', { landlord: r.about, payer: r.who, d: [0, r.d - 1] }),
        now = rents.at(-1), was = rents.at(-2);
    if (!o || !was || now.d < r.d - 2 || now.home !== was.home) return [];
    return [{ fills: { friend: c.name(r.about), name: c.name(r.who), day: c.day(now, 'd'), after: c.day(r, 'd'),
        item: c.good(o, 'good', ONE) },
      when: [...L.when, c.is(minus(its(now, 'asked'), its(was, 'asked')), '>=', 1), c.is(minus(its(r, 'd'), its(now, 'd')), '>=', 1),
        // nothing was left over from last time, which might be asked for now
        c.is(its(was, 'owed'), '==', 0),
        // each pays a share, so it also goes up when somebody moves out: as many must have paid as before
        c.is(minus(...[now, was].map((x) => q('RENT', { home: x.home, landlord: r.about, d: x.d }, 'distinct', 'payer'))), '==', 0),
        c.is(minus(its(r, 'd'), its(now, 'd')), '<=', 2), c.is(its(now, 'form'), '==', 'rent'), c.is(its(was, 'form'), '==', 'rent')],
      refs: [r, now, was, o], score: now.asked - was.asked }]; }); },

  'inform-gossip-04': (c) => { const L = keepingBan(c); return !L ? [] : c.all('SAW',
        { law: c.law.id, forgone: PAID, d: c.week }).map((s) => {
    const o = resident(s.about) && resident(s.who) && caughtWith(c, s.about, L.good, [s.d - 1, s.d]); return o ? {
      fills: { name: c.name(s.who), item: c.good(o, 'good', ONE), gain: c.money(s, 'forgone', SP) },
          when: [...L.when, c.is(R({ who: s.who, about: s.about, d: till(c) }), '==', 0)],
      refs: [s, o], people: [s.about], score: s.forgone } : null; }); },

  'inform-gossip-05': (c) => { const L = pays(c), d = seenDays(c);
    return !L ? [] : group(c.all('SAW', { d: c.week }).filter((s) => resident(s.who) && resident(s.about)), (s) => s.who).map((l) => {
    const [{ who, about: friend }] = l, told = R({ who, about: RESIDENTS, true: YES, d }, 'distinct', 'about'),
        hush = q('SAW', { who, d }, 'distinct', 'about');
    const last = (of) => q('BOND', { a: [who, friend], b: [who, friend], d: till(c) }, 'last', of); return {
      fills: { name: c.name(who), count: c.words(plus(told, hush)), total: c.words(told), first: c.first(who), friend: c.name(friend) },
      when: [...L.when, c.is(hush, '==', 1), c.is(told, '>=', 2), c.is(R({ who, about: friend, d: till(c) }), '==', 0),
          // "whom they count as a friend": their own feeling, and nothing has turned between the two since
          c.is(q('BOND', { a: who, b: friend, d: till(c) }, 'last', 'turned'), '==', 'friends'), c.is(last('turned'), '==', 'friends'),
        ...['REPORT', 'SAW'].map((k) => c.is(q(k, { who, d: c.week[0] }), '==', 0))],
      refs: [l[0], ...c.all('REPORT', { who, true: YES, d }), ...c.all('BOND',
          { a: [who, friend], b: [who, friend], d: till(c) }).slice(-1)], score: 20 + c.ask(told) }; }); },

  // REPORT does not say with what, so the breach it tells of is looked up: it must be the very thing that was taught.
  'inform-gossip-06': (c) => reports(c, { law: c.law.id, true: YES, paid: PAID, d: c.week }).flatMap((r) =>
    c.all('IDEA', { who: r.who, from: r.about, law: c.law.id, act: r.act, d: [0, r.d] }).filter((i) => before(i, r)).slice(-1).map((i) => {
      const did = { who: r.about, law: r.law, act: r.act, d: [r.d - 1, r.d] }; return {
        fills: { friend: c.name(r.about), name: c.name(r.who), day: c.day(r, 'd'), first: c.first(r.who), gain: c.money(r, 'paid', SP) },
        when: [inForce(c), c.is(q('IDEA', { id: i.id, from: r.about, who: r.who }), '==', 1),
          c.is(q('REPORT', { id: r.id, true: YES, act: i.act }), '==', 1), c.is(q('OFFENCE', did), '>=', 1),
          c.is(minus(q('OFFENCE', did), q('OFFENCE', { ...did, good: i.good ?? null })), '==', 0)],
        refs: [r, i, ...c.all('OFFENCE', did).slice(-1)], score: 25 }; })),

  'inform-gossip-13': (c) => { const L = pays(c), d = seenDays(c);
    return !L ? [] : uniq(c.all('SAW', { d }).map((s) => s.about)).filter((p) => resident(p) && onlyOne(p)
        && AT_WORK[ROSTER[p].role]).map((p) => {
    const n = q('SAW', { about: p, who: RESIDENTS, d }, 'distinct', 'who'); return {
      fills: { count: c.words(n), name: c.name(p), trade: c.role(p), first: c.first(p) },
      when: [...L.when, c.is(n, '>=', 3), c.is(R({ about: p, d: c.week }), '==', 0), c.is(R({ d: till(c) }), '>=', 1),
          c.is(AT_WORK[ROSTER[p].role](c), '>=', 1), ...ALONE[ROSTER[p].role](c)],
      refs: c.all('SAW', { about: p, d }), score: 20 + c.ask(n) }; }); },

  'inform-headline-01': (c) => { const L = pays(c); if (!L) return []; const all = reports(c, { true: YES, paid: PAID, d: c.week });
    return all.flatMap((a) => all.filter((b) => a.who < b.who && b.who === a.about && b.about === a.who && b.d === a.d).map((b) => {
      const alone = (r) => [c.is(R({ who: r.who, d: r.d }), '==', 1), c.is(q('FINE', { who: r.who, d: r.d }), '==', 1),
          c.is(q('FINE', { who: r.about, law: r.law, act: r.act, d: r.d }), '==', 1)];
      const up = (r) => minus(its(r, 'paid'), q('FINE', { who: r.who, d: r.d }, 'sum', 'paid')); return {
        fills: { name: c.name(a.who), friend: c.name(b.who), gain: c.money(up(a)) },
            when: [...L.when, ...alone(a), ...alone(b), c.is(up(a), '>=', PENNY), c.is(minus(up(a), up(b)), '==', 0),
          ...[a, b].map((r) => c.is(q('FINE', { who: r.who, d: r.d }, 'sum', 'paid'), '>=', PENNY))],
        refs: [a, b, ...c.all('FINE', { who: [a.who, b.who], d: a.d })], score: 30 }; })); },

  'inform-headline-04': (c) => { const L = pays(c); return !L ? [] : uniq(reports(c, { d: c.week }).map((r) => r.who)).map((who) => {
    const [r] = c.all('REPORT', { who }), fines = { who, d: [0, r.d - 1] }, n = q('FINE', fines),
        won = R({ who, d: till(c) }, 'sum', 'paid'); return during(c, r) ? {
      fills: { name: c.name(who), count: c.count(n), fine: c.money(q('FINE', fines, 'sum', 'sum')), gain: c.money(won) },
      when: [...L.when, c.is(R({ who }, 'first', 'd'), '==', r.d), c.is(n, '>=', 3), c.is(q('FINE', { who, d: r.d }), '==', 0),
          c.is(won, '>=', PENNY), c.is(R({ who, true: NO, d: till(c) }), '==', 0)],
      refs: [r, ...c.all('FINE', fines).reverse()], score: 20 + c.ask(n) } : null; }); },

  'inform-headline-05': (c) => c.all('SAW', { law: c.law.id, forgone: PAID, d: c.week }).filter((s) => resident(s.who)
        && resident(s.about)).flatMap((s) =>
    c.all('FINE', { who: s.about, law: s.law, act: s.act, by: WILF, d: [s.d, end(c)] }).slice(0, 1).map((f) => ({
      fills: { name: c.name(s.who), friend: c.name(s.about), gain: c.money(s, 'forgone'), day: c.day(f, 'd') },
      when: [inForce(c), c.is(q('FINE', { id: f.id, by: WILF, act: s.act }), '==', 1), c.is(R({ about: s.about, d: till(c) }), '==', 0),
          c.is(R({ d: till(c) }), '>=', 1)],
      refs: [s, f], score: 15 }))),

  // He is the only constable, so a fine of his that follows a report is one he wrote out himself, whoever it is set down to.
  // "Then paid": CLAIM is the payment, and it must stand after the fine. An engine that pays first never gets this line.
  'inform-headline-07': (c) => { const L = pays(c); return !L ? [] : reports(c,
        { about: WILF, true: YES, paid: PAID, d: c.week }).flatMap((r) => {
    const fine = { who: WILF, law: r.law, act: r.act, d: r.d, by: [WILF, r.who] }, [f] = c.all('FINE', fine),
        [z] = c.all('CLAIM', { who: r.who, law: c.law.id, act: 'report', d: r.d });
    if (!f || !z || !before(f, z) && !together(f, z)) return [];
    return [{
      fills: { name: c.name(r.who), fine: c.money(f, 'sum'), gain: c.money(z, 'paid') },
      when: [...L.when, c.is({ get: 'person', where: { who: WILF }, of: 'role' }, '==', 'constable'), c.is(q('FINE', fine), '==', 1),
          c.is(minus(...[z, f].map((x) => its(x, together(f, z) ? 'id' : 's'))), '>', 0),
          c.is(minus(its(z, 'paid'), its(r, 'paid')), '==', 0),
          c.is(R({ about: WILF, d: r.d }), '==', 1), c.is(R({ who: r.who, d: r.d }), '==', 1), c.is(its(f, 'sum'), '>=', PENNY)],
      refs: [r, f, z], people: [WILF], score: 45 }]; }); },

  'inform-headline-08': (c) => { const L = pays(c); if (!L) return [];
    const all = { true: YES, paid: PAID, d: c.week }, who = uniq(c.all('REPORT',
        { paid: PAID, d: c.week }).map((r) => r.who)).filter(resident);
    const n = R({ paid: PAID, d: c.week }, 'distinct', 'who'); return who.length < 3 ? [] : [{
      fills: { count: c.count(n), law: c.typed() },
      when: [...L.when, steady(c), c.is(n, '>=', 3), c.is(n, '==', who.length), c.is(R({ paid: PAID, true: NO, d: c.week }), '==', 0),
          // by this law, whose words are quoted, and not by another that pays as much
          ...paidEach(c, { paid: PAID, d: c.week }, L.n),
          c.is(q('CLAIM', { law: c.law.id, act: 'report', d: c.week }, 'distinct', 'who'), '==', who.length),
          c.is(q('CLAIM', { act: 'report', d: c.week }, 'distinct', 'law'), '==', 1),
        ...who.map((p) => c.is(R({ about: p, who: who.filter((x) => x !== p), true: YES, d: c.week }), '>=', 1))],
      refs: c.all('REPORT', all), people: who, score: 20 + who.length }]; },

  'inform-caption-03': (c) => { const L = pays(c); return !L ? [] : streets(c).map(({ rec, homes }) => { const live = lodgers(c, homes,
        end(c)); if (!live?.folk.length) return null;
    const told = R({ who: live.folk, true: YES, d: c.week }, 'distinct', 'who'),
        did = R({ about: live.folk, true: YES, d: c.week }, 'distinct', 'about'),
        known = c.all('REPORT', { true: YES, d: c.week }).map((r) => r.about), rest = live.folk.filter((p) => !known.includes(p)); return {
      fills: { place: c.street(rec, 'street'), count: c.count(told), total: c.count(did), after: c.count(live.heads) },
      // whoever told a lie has informed as well, and whoever broke the law and was not told on is an offender too
      when: [...L.when, ...live.when, c.is(told, '>=', 1), c.is(did, '>=', 1), c.is(R({ who: live.folk, true: NO, d: c.week }), '==', 0),
        watching(c), ...(rest.length ? [c.is(q('OFFENCE', { who: rest, d: c.week }), '==', 0)] : []),
        c.is(minus(plus(told, did), live.heads), '>', 0)],
      refs: c.all('REPORT', { who: live.folk, true: YES, d: c.week }), people: [], score: c.ask(told) }; }); },

  'inform-caption-04': (c) => { const L = pays(c); return !L ? [] : reports(c,
        { true: YES, paid: PAID, d: c.week }).flatMap((r) => { const fine = { who: r.who, d: r.d }, [f] = c.all('FINE', fine);
    return !f ? [] : [{
    fills: { name: c.name(r.who), fine: c.money(f, 'sum'), gain: c.money(r, 'paid'), day: c.day(r, 'd') },
    when: [...L.when, c.is(q('FINE', fine), '==', 1), c.is(R({ who: r.who, d: r.d }), '==', 1), c.is(its(f, 'sum'), '>=', PENNY)],
        refs: [f, r], score: 8 }]; }); },

  // SAW is written at dawn, for what was done the day before. So the day is that of the breach itself.
  'inform-petition-02': (c) => { const L = pays(c); return !L ? [] : c.all('SAW', { d: c.week }).filter((s) => resident(s.who)
        && resident(s.about)).map((s) => { const o = breach(c, s); return o && during(c, o) ? {
    fills: { friend: c.name(s.about), day: c.day(o, 'd') }, when: [...L.when, c.is(R({ who: s.who, about: s.about, d: till(c) }), '==', 0),
        c.is(R({ d: till(c) }), '>=', 1)],
    refs: [s, o], people: [s.who], score: s.forgone ?? 0 } : null; }); },

  'inform-clerk-02': (c) => { const L = pays(c), days = L && since(c); if (!days) return [];
    const did = new Set(c.all('REPORT', { true: YES, d: days }).map((r) => r.about));
    const both = uniq(c.all('REPORT', { d: days }).map((r) => r.who)).filter((p) => resident(p) && did.has(p)),
        others = uniq(c.all('REPORT', { d: days }).map((r) => r.who)).filter((p) => resident(p) && !did.has(p)),
        n = R({ who: both, d: days }, 'distinct', 'who'); return both.length < 2 ? [] : [{
      fills: { count: c.count(n) }, when: [...L.when, steady(c), c.is(n, '>=', 2),
          c.is(minus(R({ about: both, true: YES, d: days }, 'distinct', 'about'), n), '==', 0),
          // whoever was fined with no report is on the list of offenders too
          ...(others.length ? [c.is(q('FINE', { who: others, d: days }), '==', 0)] : [])],
      refs: c.all('REPORT', { who: both, d: days }).slice(-6), score: both.length }]; },

  'inform-notice-02': (c) => { const L = stopped(c, paying); return !L ? []
        : group(reports(c, { d: [L.d, end(c)] }), (r) => r.who).map((l) => { const [{ who }] = l, n = R({ who, d: [L.d, end(c)] }); return {
    fills: { day: c.day(L.day), name: c.name(who), count: c.count(n) },
        when: [...L.when, c.is(n, '>=', 2), c.is(R({ who, d: [L.d, end(c)] }, 'sum', 'paid'), '==', 0),
          ...noOtherReward(c, L.d)],
    refs: [...l].reverse().concat(L.refs), score: l.length }; }); },
};

/** Lines of inspection.json that are not bound, and what is missing. */
export const DROPPED = {
  'inform-gossip-08': 'BOND is written only when a bond changes sides. No record says how many friends anybody had to begin with.',
  'inform-clerk-01': 'DRAFT lists its amounts in one field. No query takes the reward and the fine out of it, nor says which is which.' };

/** Nothing can be said without a law and a week. The best dozen ways are plenty. */
const ready = (make) => (c) => (c.law && c.week ? make(c).filter((x) => x
    && x.when.every(c.holds)).sort((a, b) => b.score - a.score).slice(0, 12) : []);
export default Object.fromEntries(Object.entries({ ...LENDING, ...FALSE, ...INFORMERS }).map(([id, make]) => [id, ready(make)]));
