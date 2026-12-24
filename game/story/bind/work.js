// Binders for lab/writing/work.json: hiring for a grant, lay-offs, firms in a borrowed name, licences. CONTRACTS 8.3 and BINDERS.md.
// story/paper.js calls each with the c of story/claims.js. It returns every way its line is true that week, and a clause for each word.
// Beyond the records in each brief these ask FIRM, CLAIM, WHY, SUPPER, STOCK, HOURS, PRICE, HOLD, SALE, INCOME and TAX. Every such question
// needs an answer above nothing, or counts rows first, so a record that is not written yet silences a line and never proves it.
// Taken as read from section 7.3:
//   FIRM   an 'open' for each firm at the founding, with paper, purse and spot; a 'split' has the new half as firm and the old one as from.
//   JOB    op is absent on the daily rows (firm staff wage startSlot), of which each firm has one a day. staff is a number.
//   WHY    instead is a word: act 'keep' with instead 'dismiss' (somebody kept).
import { isPerson } from '../text.js';

const said = { speech: true }, LEFT = ['dismiss', 'quit'], OPS = ['hire', ...LEFT];
const monday = (c) => c.week[0], now = (c) => c.week[1], till = (c) => [0, c.week[1]];
const minus = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b }), over = (a, b) => ({ get: 'over', a, b });
/** Each x turned into a candidate. Those that are null or not true are left out. */
const each = (c, xs, make) => xs.map(make).filter((x) => x && x.when.every(c.holds));
const row = (x) => ({ week: Number(x.ref.split(':')[1]), id: x.id });                       // one row of a table, for a query
const uniq = (xs) => [...new Set(xs)];

// ---- the law ----------------------------------------------------------------------------------------------------------
const start = (c) => ({ get: 'law', where: { law: c.law.id }, of: 'start' });
const latest = (c, of) => ({ k: 'LAW', where: { law: c.law.id, op: ['start', 'amend'], d: till(c) }, get: 'last', of });
const LIVE = ['start', 'amend', 'resume', 'exempt'];
const NARROW = ['is', 'to', 'at', 'when', 'if', 'after', 'unless', 'that', 'for', 'about'];
/** For everybody, everywhere, always: "every hire", "anybody". */
const plain = (r) => !NARROW.some((k) => r[k] !== undefined) && [r.who ?? []].flat().every((w) => w === 'everyone' || w === 'employer');
/** The rules as they stood in the week the line is about: a later change is undone. ended: as they stood until that week's Monday. */
function rulesThen(c, ended) {
  const w = c.ask({ get: 'term', where: { d: monday(c) }, of: 'week' }),
    later = (c.law.history ?? []).filter((h) => h.oldRules && h.week > (ended ? w - 1 : w));
  const next = later.sort((a, b) => a.week - b.week)[0];
  return next ? next.oldRules : c.law.rules;
}
/** It says nothing else, so whatever was done because of the law was done because of this. */
const alone = (c) => rulesThen(c).length === 1;
/** Never changed and never set aside: what it says now it has said on every day since it began. */
const steady = (c) => c.is({ k: 'LAW', where: { law: c.law.id, op: ['amend', 'suspend', 'resume', 'exempt'], d: till(c) }, get: 'count' },
  '==', 0);
/** A sum of money in a rule, in coins, or null: eight hours a day is no wage. */
const COINS = { coin: 2, sixpence: 1 }, sumOf = (a) => (COINS[a?.unit ?? 'coin'] && a?.n > 0 ? a.n * COINS[a.unit ?? 'coin'] : null);
/** The one and only penalty of a rule, if it is a fine in money. A warning first, or a dearer second time, is another law. */
const fineOf = (r) => (r.pen && [r.pen].flat().length === 1 && [r.pen].flat()[0].kind === 'fine' ? sumOf([r.pen].flat()[0]) : null);
const find = (rules, { does, act, narrow, test = () => true }) =>
  rules.find((r) => does.includes(r.do) && act.includes(r.act) && (narrow || plain(r)) && test(r));
/** The law is in force this week and has such a rule: { rule, when }, or null. No rule asked for: whatever it says, if a WHY ties it. */
function under(c, want) {
  if (!c.law) return null;
  const op = { k: 'LAW', where: { law: c.law.id, d: till(c) }, get: 'last', of: 'op' }, last = c.ask(op);
  const rule = want ? find(rulesThen(c), want) : null; if (want?.only && !alone(c)) return null;
  return (rule || !want) && LIVE.includes(last) ? { rule, when: [...(rule ? [c.does(rule.do)] : []), c.is(op, '==', last)] } : null;
}
/** The law was struck out this week, and had such a rule: { from, to, when }, its first and last day. */
function struck(c, want) {
  const where = c.law && { law: c.law.id, op: 'repeal', d: c.week }, e = where && c.all('LAW', where)[0], from = e && c.ask(start(c));
  const rule = e && want && find(rulesThen(c, true), want); if (!e || from === null || (want && !rule)) return null;
  const when = [...(rule ? [c.does(rule.do)] : []), c.is({ k: 'LAW', where, get: 'last', of: 'd' }, '==', e.d), c.is(start(c), '==', from)];
  return { e, rule, from, to: e.d - 1, when };
}
const fresh = (c) => c.is(start(c), '==', monday(c));
// A grant by the week, or by the person, is paid once a week however many are hired (sim/translate.js, due).
const GRANT = { does: ['bounty', 'subsidise'], act: ['hire'],
  test: (r) => !r.amt?.each && [undefined, 'item', 'sale'].includes(r.amt?.per) };
const SACK = { does: ['ban'], act: ['dismiss'], test: (r) => !r.amt && fineOf(r) !== null };
const WAGE = { does: ['floor'], act: ['pay', 'earn', 'work', 'hire'], test: (r) => r.amt?.per === 'day' && sumOf(r.amt) !== null };
const PERIODS = ['day', 'week', 'month', 'year'];
/** By size: so much a week for each worker, or for every firm above a number. A charge for taking somebody on is not one. */
const SIZE = { does: ['tax'], act: ['hire'], narrow: true, test: (r) => PERIODS.includes(r.amt?.per) || above(r) !== null };
/** So much for any firm with more than a number of workers, and no other condition. */
const OVER = { ...SIZE, test: (r) => above(r) >= 1 && plain({ ...r, if: undefined }) };
/** The fine for a dismissal: what the rule says, and what the log says it was. */
const fine = (c, l) => c.is(latest(c, 'fine'), '==', fineOf(l.rule));
const claims = (c, where, get = 'count', of) => ({ k: 'CLAIM', where: { law: c.law.id, act: 'hire', d: c.week, ...where }, get, of });
const paidTo = (c, who) => c.all('CLAIM', claims(c, { who }).where);
/** The town has paid them for so many hires, and owes nothing. */
const paidFor = (c, who, n) => [c.is(claims(c, { who }, 'sum', 'n'), '==', n), c.is(claims(c, { who }, 'sum', 'owed'), '==', 0)];
/** A law pays for each hire, and has paid for one this week. */
const grant = (c) => { const l = under(c, GRANT); return l && { ...l, when: [...l.when, c.is(claims(c, {}, 'sum', 'paid'), '>', 0)] }; };
/** A binder that runs only when there is such a law, and is handed it as l. */
const given = (law, bind) => (c) => { const l = law(c); return l ? bind(c, l) : []; };
/** Because of the law: somebody's WHY, this week unless said otherwise. */
const why = (c, where) => ({ k: 'WHY', where: { law: c.law.id, change: null, d: c.week, ...where }, get: 'count' });

// ---- firms and those in them --------------------------------------------------------------------------------------------
const job = (where, get = 'count', of) => ({ k: 'JOB', where, get, of });
const DAILY = { op: null, who: null };                                                   // the row each firm has each day
const staff = (firm, d) => job({ ...DAILY, firm, d }, 'last', 'staff');
const wage = (firm, d) => job({ ...DAILY, firm, d }, 'last', 'wage');
const lastJob = (c, where, of = 'op') => job({ op: OPS, d: till(c), ...where }, 'last', of);
/** Still on that firm's staff: nothing later says otherwise. */
const worksAt = (c, who, firm) => [c.is(lastJob(c, { who }), '==', 'hire'), c.is(lastJob(c, { who }, 'firm'), '==', firm),
  ...unmoved(c, who, firm)];
/** JOB does not say everything: a firm made two shares out its staff, and whoever is lent a half, or buys a firm, leaves his place for it.
 *  So "still there" needs that none of this has happened to them. */
const unmoved = (c, who, firm) => [c.is(firms(c, { firm, op: ['open', 'split'] }, 'count'), '>=', 1),  // FIRM is being written
  c.is(firms(c, { op: 'split', from: firm }, 'count'), '==', 0),
  c.is(firms(c, { op: ['split', 'ruin'], paper: who }, 'count'), '==', 0), c.is(firms(c, { op: 'ruin', purse: who }, 'count'), '==', 0)];
const sacked = (c, firm, d = c.week) => ({ ...(firm === undefined ? {} : { firm }), op: 'dismiss', d });
const rowDay = (c, firm, d) => c.day(job({ ...DAILY, firm, d }, 'last', 'd'));
const firms = (c, where, get, of) => ({ k: 'FIRM', where: { d: till(c), ...where }, get, of });
const paper = (c, firm) => firms(c, { firm }, 'last', 'paper'), purse = (c, firm) => firms(c, { firm }, 'last', 'purse');
const founded = (c, firm) => firms(c, { firm, op: ['open', 'split'] }, 'last', 'spot');
const neverSold = (c, firm) => c.is(firms(c, { firm, op: 'ruin' }, 'count'), '==', 0);
/** Whoever owns the firm in name and in fact, and no other: { id, when }. */
function boss(c, firm) {
  const id = c.ask(purse(c, firm)); if (!isPerson(id)) return null;
  return { id, when: [c.is(purse(c, firm), '==', id), c.is(paper(c, firm), '==', id), neverSold(c, firm), sole(c, id)] };
}
const sole = (c, id) => c.is(firms(c, { purse: id }, 'distinct', 'firm'), '==', 1);
/** What the firm is called: "the bakery", by the spot where it was founded: { fill, when }, or null. Boats and fields are many firms' and
 *  stand only behind "at" or "from" (loose); there a farm is known from the woodyard by its grain. */
function called(c, firm, loose) {
  const q = founded(c, firm), spot = c.ask(q);
  if (![9, 10, 11, ...(loose ? [15, 16] : [])].includes(spot)) return null;
  const grain = { k: 'STOCK', where: { firm, good: 'grain', d: till(c) }, get: 'count' };
  return { fill: c.place(q), when: spot === 16 ? [c.is(grain, '>=', 1)] : [] };
}
const hired = (c, where) => ({ op: 'hire', d: c.week, ...where });
const byFirm = (c, op = 'hire') => uniq(c.all('JOB', { op, d: c.week }).map((e) => e.firm));
/** The law, and not the season, cost them their place: as many reasons that day as people let go. Holds for an owner of one firm. */
const blamed = (c, x, who) => c.is(minus(why(c, { who, act: 'dismiss', d: x.d }), job(sacked(c, x.firm, x.d))), '>=', 0);
/** Supper on every night since. Counts the suppers, so a table that is missing proves nothing. */
const fed = (c, { who, d }) =>
  c.is({ k: 'SUPPER', where: { who, ate: 1, d: [d, now(c)] }, get: 'distinct', of: 'd' }, '==', now(c) - d + 1);
/** The law names this sum, in its own words. */
const inLaw = (c, sum) => c.is(latest(c, 'amounts'), 'has', sum);

/** One person hired again and again by one firm: { who, firm, n, last }. */
const repeats = (c) => byFirm(c).flatMap((firm) => {
  const all = c.all('JOB', hired(c, { firm })), one = (who) => { const own = all.filter((e) => e.who === who);
    return { who, firm, own, n: own.length, last: own.at(-1) }; };
  return uniq(all.map((e) => e.who)).map(one).filter((x) => x.n >= 2); });
/** Began the week without a place, and had this one and no other: so one wage a day. */
const onePlace = (c, who) => [c.is(job({ who, op: OPS, d: c.week }, 'first', 'op'), '==', 'hire'),
  c.is(job({ who, op: OPS, d: c.week }, 'distinct', 'firm'), '==', 1)];
/** Every hire of theirs this week was this one person, and the town paid the owner for each. */
const onlyThem = (c, x, owner) => [c.is(minus(job(hired(c, { firm: x.firm })), job(hired(c, { firm: x.firm, who: x.who }))), '==', 0),
  ...paidFor(c, owner, x.n)];

const hiring = {
  'work-hire-and-sack-gossip-01': given(grant, (c, l) => each(c, repeats(c), (x) => { const at = called(c, x.firm, true);
    return at && { fills: { friend: c.first(x.who), count: c.words(job(hired(c, { firm: x.firm, who: x.who }))), place: at.fill },
      when: [...l.when, ...at.when, c.is(job(hired(c, { firm: x.firm, who: x.who })), '>=', 2),
        c.is(job({ who: x.who, firm: x.firm, op: OPS, d: c.week }, 'first', 'op'), '==', 'hire'),  // was not there when the week began
        // "no second day", each time
        ...x.own.map((e) => c.is(job({ who: x.who, firm: x.firm, op: LEFT, d: e.d + 1, s: [0, 3] }), '>=', 1))],
      refs: [x.last, ...x.own.slice(0, -1)], score: x.n }; })),

  'work-hire-and-sack-gossip-04': given(grant, (c, l) => each(c, repeats(c).concat(singles(c)), (x) => {
    const at = called(c, x.firm, true), own = boss(c, x.firm); if (!at || !own) return null;
    const earned = { k: 'INCOME', where: { who: x.who, source: 'wages', d: c.week }, get: 'sum', of: 'sum' },
      drawn = claims(c, { who: own.id }, 'sum', 'paid');
    return { fills: { friend: c.first(x.who), cost: c.money(earned, said), place: at.fill, first: c.first(own.id),
      gain: c.money(drawn, said) },
      when: [...l.when, ...at.when, ...own.when, ...onlyThem(c, x, own.id),
        ...onePlace(c, x.who), c.is(earned, '>', 0), c.is(over(drawn, earned), '>=', 2)],
      refs: [...paidTo(c, own.id), x.last], score: x.n }; })),

  'work-hire-and-sack-gossip-05': given(grant, (c, l) => c.each('JOB', hired(c), (e) => {
    const out = { who: e.who, firm: e.firm, op: 'dismiss', d: e.d - 1 }, x = c.all('JOB', out).at(-1), at = x && called(c, e.firm, true);
    return at && { fills: { friend: c.first(e.who), place: at.fill, before: c.day(x, 'd'), after: c.day(e, 'd') },
      when: [...l.when, ...at.when, c.is(job(out), '>=', 1)], refs: [e, x] }; })),

  'work-hire-and-sack-gossip-07': given(grant, (c, l) => byFirm(c).flatMap((firm) => {
    const all = c.all('JOB', hired(c, { firm })), own = boss(c, firm), me = all.at(-1); if (!own || !alone(c)) return [];
    const q = (get, of) => job(hired(c, { firm }), get, of);
    return each(c, all.slice(0, -1), (e) => ({
      fills: { first: c.first(own.id), friend: c.first(e.who), before: c.day(e, 'd'), after: c.day(me, 'd') },
      when: [...l.when, ...own.when, c.is(q('count'), '==', 7), c.is(q('distinct', 'd'), '==', 7), c.is(q('distinct', 'who'), '==', 7),
        c.is(job({ firm, who: all.map((x) => x.who), op: OPS, d: [0, monday(c) - 1] }), '==', 0),  // "somebody new"
        c.is(why(c, { who: own.id, act: 'hire' }), '>=', 1)],  // "for the grant"
      refs: [me, e], people: [me.who], score: e.who < 12 ? 1 : 0 })); })),

  'work-hire-and-sack-gossip-08': (c) => { const l = grant(c); if (!l) return [];
    return byFirm(c, 'dismiss').flatMap((firm) => each(c, byFirm(c).filter((f) => f !== firm), (to) => {
      const gone = c.all('JOB', sacked(c, firm)), a = boss(c, firm), b = boss(c, to), out_ = (get, of) => job(sacked(c, firm), get, of);
      return a && b && { fills: { friend: c.first(a.id), first: c.first(b.id), count: c.words(out_('distinct', 'who')),
        gain: c.money(claims(c, { who: b.id }, 'sum', 'paid'), said) },
        when: [...l.when, ...a.when, ...b.when, c.is(out_('distinct', 'who'), '>=', 2), c.is(out_('count'), '==', gone.length),
          ...gone.map((x) => c.is(job({ who: x.who, firm: to, op: 'hire', d: x.d + 1, s: [0, 3] }), '==', 1)),  // every one, next morning
          c.is(job(hired(c, { firm: to })), '==', gone.length),  // and nobody else, so the money is for them
          ...paidFor(c, b.id, gone.length)],
        refs: [...paidTo(c, b.id), ...gone], score: gone.length }; })); },

  'work-hire-and-sack-gossip-09': given(grant, (c, l) => each(c, byFirm(c), (firm) => {
    const own = boss(c, firm), at = called(c, firm), since = { firm, op: 'hire', d: [monday(c) + 1, now(c)] };
    const was = staff(firm, monday(c)), is = staff(firm, now(c));
    return own && at && { fills: { first: c.first(own.id), count: c.words(job(since)), day: rowDay(c, firm, monday(c)),
      before: c.words(was), place: at.fill, after: c.words(is) },
      when: [...l.when, ...own.when, c.is(job(since), '>=', 2), c.is(minus(job(since), job(since, 'distinct', 'who')), '==', 0),
        c.is(minus(was, is), '==', 0), c.is(is, '>=', 2)],
      refs: c.all('JOB', since), score: c.ask(job(since)) }; })),

  'work-hire-and-sack-headline-01': given(grant, (c, l) => each(c, repeats(c), (x) => {
    const own = boss(c, x.firm), all = job(hired(c, { firm: x.firm }));
    return own && { fills: { name: c.name(own.id), count: c.count(all), friend: c.name(x.who) },
      when: [...l.when, ...own.when, c.is(all, '>=', 2), c.is(minus(all, job(hired(c, { firm: x.firm, who: x.who }))), '==', 0)],
        refs: x.own, score: x.n }; })),

  'work-hire-and-sack-headline-04': (c) => { const l = grant(c), from = l && c.ask(start(c));
    return !l || from === null ? [] : each(c, byFirm(c), (firm) => {
    const own = boss(c, firm), since = { firm, op: 'hire', d: [from, now(c)] }, all = c.all('JOB', since),
      kept = stayed(c, uniq(all.map((e) => e.who)), { firm });
    const many = job(since, 'distinct', 'who'), left = job({ ...since, who: kept.ids }, 'distinct', 'who');
    return own && { fills: { name: c.name(own.id), count: c.count(many), day: rowDay(c, firm, now(c)), after: c.count(left) },
      when: [...l.when, ...own.when, c.is(start(c), '==', from), steady(c), c.is(many, '>=', 3), c.is(over(left, many), '<=', 0.5),
        ...kept.when,
        c.is(minus(staff(firm, now(c)), left), '>=', 0)], refs: [...all].reverse(), score: all.length }; }); },

  'work-hire-and-sack-caption-02': given(grant, (c, l) => c.each('JOB', hired(c), (e) => {
    const gone = { who: e.who, firm: e.firm, op: 'dismiss', d: [e.d - 3, e.d - 1] }, x = c.all('JOB', gone).at(-1),
      at = x && called(c, e.firm);
    return at && { fills: { friend: c.name(e.who), place: at.fill, day: c.day(x, 'd') },
      when: [...l.when, c.is(job(gone, 'last', 'd'), '==', x.d), c.is(job({ who: e.who, op: OPS, d: [x.d, e.d - 1] }, 'last', 'op'), '==',
        'dismiss')], refs: [e, x] }; })),

  'work-hire-and-sack-petition-01': given(grant, (c, l) => each(c, repeats(c), (x) => { const own = boss(c, x.firm); if (!own) return null;
    const paid = claims(c, { who: own.id }, 'sum', 'n');
    return { fills: { name: c.name(own.id), count: c.words(paid), after: c.words(minus(paid, job(hired(c, { firm: x.firm }), 'distinct',
      'who'))) },  // less one: all are one person
      when: [...l.when, ...own.when, ...onlyThem(c, x, own.id), c.is(paid, '>=', 2),
        ...onePlace(c, x.who)],
      refs: [...paidTo(c, own.id), ...x.own], people: [x.who], score: x.n }; })),

  'work-hire-and-sack-petition-02': given(grant, (c, l) => each(c, byFirm(c, 'dismiss'), (firm) => { const own = boss(c, firm);
    if (!own || rulesThen(c).some((r) => GRANT.does.includes(r.do) && r.act === 'dismiss')) return null;
    const gone = (get, of) => job(sacked(c, firm), get, of), pay = (get) => claims(c, { who: own.id }, get, 'paid'),
      one_ = c.ask(pay('last'));
    return { fills: { gain: c.money(pay('last'), said), count: c.words(gone('distinct', 'who')) },
      when: [...l.when, ...own.when, c.is(gone('distinct', 'who'), '>=', 2), c.is(claims(c, { who: own.id }, 'max', 'n'), '==', 1),
        c.is(pay('max'), '==', one_), c.is(pay('min'), '==', one_), c.is(claims(c, { who: own.id }, 'sum', 'owed'), '==', 0),
        c.is({ k: 'CLAIM', where: { who: own.id, act: 'dismiss', d: till(c) }, get: 'count' }, '==', 0)],  // "for nothing"
      refs: [...c.all('JOB', sacked(c, firm)), ...paidTo(c, own.id)], people: [own.id], score: c.ask(gone('count')) }; })),

  'work-hire-and-sack-clerk-02': (c) => { const l = struck(c, GRANT); if (!l) return [];
    const since = { op: 'hire', d: [l.from, l.to] }, all = c.all('JOB', since), kept = stayed(c, uniq(all.map((e) => e.who)), {}, l.to);
    const many = job(since, 'distinct', 'who'), left = job({ ...since, who: kept.ids }, 'distinct', 'who');
    return each(c, [0], () => ({ fills: { count: c.count(many), after: c.count(left) },
      when: [...l.when, steady(c), c.is({ k: 'CLAIM', where: { law: c.law.id, act: 'hire', d: [l.from, l.to] }, get: 'count' }, '>=', 1),
        c.is(many, '>=', 3), c.is(over(left, many), '<=', 0.5), ...kept.when], refs: [l.e, ...all] })); },

  'work-hire-and-sack-notice-01': given(grant, (c, l) => each(c, byFirm(c), (firm) => {
    const own = boss(c, firm), at = called(c, firm, true), since = { firm, op: 'hire', d: [monday(c) + 1, now(c)] },
      all = c.all('JOB', since), x = all.at(-1);
    return own && at && x && { fills: { place: at.fill, day: rowDay(c, firm, monday(c)), count: c.count(job(since)), name: c.name(own.id) },
      when: [...l.when, ...at.when, ...own.when, c.is(job(since), '>=', 2), c.is(job(since, 'last', 'who'), '==', x.who),
        c.is(lastJob(c, { who: x.who, firm }), '==', 'dismiss'), c.is(minus(staff(firm, now(c)), staff(firm, monday(c))), '<=', 0)],
      refs: [...all].reverse(), score: all.length }; })),
};
/** As repeats(), for those hired once. */
function singles(c) { return byFirm(c).flatMap((firm) => { const all = c.all('JOB', hired(c, { firm }));
  return all.filter((e) => all.every((x) => x === e || x.who !== e.who)).map((e) => ({ who: e.who, firm, own: [e], n: 1, last: e })); }); }
/** Which of these people have not left again: { ids, when }, with one clause for each of them. by: hired by then. */
function stayed(c, people, where, by) {
  const q = (who) => lastJob(c, { who, ...where }), day = (who) => lastJob(c, { who }, 'd');
  const ids = people.filter((who) => c.ask(q(who)) === 'hire' && (by === undefined || c.ask(day(who)) <= by));
  return { ids, when: people.flatMap((who) => (!ids.includes(who) ? c.ask(q(who)) === 'hire'
    ? c.is(day(who), '>', by) : c.is(q(who), '!=', 'hire')
    : [c.is(q(who), '==', 'hire'), ...(by === undefined ? [] : [c.is(day(who), '<=', by)]), ...sameBoss(c, who)])) };
}
/** At the firm that hired them last, and it has not been sold. */
function sameBoss(c, who) { const firm = c.ask(lastJob(c, { who }, 'firm'));
  return [c.is(lastJob(c, { who }, 'firm'), '==', firm), neverSold(c, firm), ...unmoved(c, who, firm)]; }
/** Every firm that was ever opened or split off has its row that day, so what is said of all firms leaves none out. */
const everyFirm = (c, d) => { const known = { k: 'FIRM', where: { d: [0, d] }, get: 'distinct', of: 'firm' };
  return [c.is(known, '>', 0), c.is(minus(job({ ...DAILY, d }, 'distinct', 'firm'), known), '==', 0)]; };

// ---- lay-offs --------------------------------------------------------------------------------------------------------------
/** A lowest wage that began this Monday, and what the firm pays now: the law's own figure. */
const raised = (c, l, firm, d = now(c)) => [...l.when, fresh(c), c.is(wage(firm, d), '==', sumOf(l.rule.amt)), inLaw(c, sumOf(l.rule.amt)),
  c.is(minus(wage(firm, d), wage(firm, monday(c) - 1)), '>', 0)];
/** Nobody goes for less than a fine, and one owner has kept the only worker for that reason: { firm, who, own, when }. */
const onlyOne = (c) => c.all('JOB', { ...DAILY, d: now(c), staff: 1 }).map(({ firm }) => {
  const own = boss(c, firm), who = c.ask(lastJob(c, { firm }, 'who')); return own && isPerson(who) ? { firm, who, own,
    when: [...own.when, c.is(staff(firm, now(c)), '==', 1), ...worksAt(c, who, firm),
      c.is(why(c, { who: own.id, act: 'keep', instead: 'dismiss' }), '>=', 1)] } : null; }).filter(Boolean);

const layoffs = {
  'work-lay-offs-gossip-06': given((c) => under(c, { ...SIZE, narrow: false, test: (r) => r.amt?.per === 'week'
    && sumOf(r.amt) !== null }), (c, l) =>
    each(c, byFirm(c, 'dismiss'), (firm) => {
    const own = boss(c, firm), was = staff(firm, monday(c)), is = staff(firm, now(c)); if (!own) return null;
    const gone = c.all('JOB', sacked(c, firm)), bill = c.all('TAX', { who: own.id, law: c.law.id, d: c.week }).at(-1);
    if (!bill) return null;
    const heads = { k: 'TAX', where: { id: bill.id }, get: 'last', of: 'n' };
    const due = (of) => ({ k: 'TAX', where: { who: own.id, law: c.law.id, d: c.week }, get: 'sum', of }), head = over(due('sum'), due('n'));
    return { fills: { cost: c.money(head, said), first: c.first(own.id), day: rowDay(c, firm, monday(c)),
      before: c.words(was), after: c.words(is) },
      when: [...l.when, ...own.when, c.is(head, '==', sumOf(l.rule.amt)), inLaw(c, sumOf(l.rule.amt)),
        c.is(heads, '>=', 2), c.is(minus(heads, staff(firm, bill.d)), '==', 0),  // "for everybody": by the head, not by the firm
        c.is(was, '>=', 2), c.is(is, '>=', 1), c.is(minus(is, was), '<', 0),
        ...gone.map((x) => fed(c, x))],  // "nobody" cannot be printed
      refs: [...gone, ...c.all('TAX', due('sum').where)], score: gone.length }; })),

  'work-lay-offs-headline-01': given((c) => under(c, WAGE), (c, l) => each(c, byFirm(c, 'dismiss'), (firm) => {
    const at = called(c, firm), was = staff(firm, monday(c) - 1), is = staff(firm, now(c)), gone = c.all('JOB', sacked(c, firm)),
      one = { unit: 'person' };
    return at && { fills: { place: at.fill, gain: c.money(wage(firm, now(c))), after: c.count(is, one), before: c.count(was, one) },
      when: [...raised(c, l, firm), c.is(is, '>=', 1), c.is(minus(is, was), '<', 0), ...gone.map((x) => fed(c, x)),
        c.is(firms(c, { op: 'split', from: firm }, 'count'), '==', 0)],  // or the other half is paid the new rate too
      refs: gone, score: gone.length }; })),

  'work-lay-offs-headline-02': (c) => { const l = under(c, SACK), from = l && c.ask(start(c)); if (!l || from === null) return [];
    const span = [from, now(c)], held = job({ ...DAILY, d: span }, 'distinct', 'week');  // weeks in which the staff was counted
    return each(c, [0], () => ({ fills: { weeks: c.weeks(held), law: c.typed() },
      when: [...l.when, fine(c, l), c.is(start(c), '==', from), c.is(held, '==', (now(c) + 1 - from) / 7), c.is(held, '>=', 2), steady(c),
        c.is(job({ op: 'dismiss', d: span }), '==', 0), c.is(job({ op: 'hire', d: span }), '==', 0)],
      refs: c.all('LAW', { law: c.law.id, op: 'start' }) })); },

  'work-lay-offs-headline-03': (c) => { const l = under(c, { ...WAGE, only: true }); if (!l) return [];
    const all = c.all('JOB', { op: 'dismiss', d: c.week }).map((x) => ({ ...x, own: boss(c, x.firm) }));
    const gone = all.filter((x) => x.own && c.holds(blamed(c, x, x.own.id))), a = gone[0]; if (!a) return [];
    const ids = uniq(gone.map((x) => x.who)), lost = { op: 'dismiss', d: c.week, who: ids, firm: uniq(gone.map((x) => x.firm)) };
    const back = ids.filter((who) => c.ask(lastJob(c, { who })) === 'hire');
    const found = job({ op: 'hire', d: c.week, who: back }, 'distinct', 'who');
    return each(c, [0], () => ({ fills: { count: c.count(job(lost, 'distinct', 'who')), gain: c.money(wage(a.firm, now(c))),
      total: c.count(found) },
      when: [...raised(c, l, a.firm), c.is(job(lost, 'distinct', 'who'), '>=', 2),
        c.is(minus(why(c, { act: 'dismiss' }), job(lost)), '==', 0),  // the law cost nobody else
        ...gone.flatMap((x) => [...x.own.when, blamed(c, x, x.own.id)]),
        ...ids.map((who) => c.is(lastJob(c, { who }), back.includes(who) ? '==' : '!=', 'hire')),
        ...gone.map((x) => c.is(job({ who: x.who, firm: x.firm, op: 'hire', d: [x.d, now(c)] }), '==', 0))],  // "other work"
      refs: gone.map((x) => x.id), people: ids, score: ids.length })); },

  'work-lay-offs-caption-03': given((c) => under(c, WAGE) ?? under(c, SIZE), (c, l) => each(c, byFirm(c, 'dismiss'), (firm) => {
    const own = boss(c, firm), at = called(c, firm), was = staff(firm, monday(c)), is = staff(firm, now(c)),
      gone = c.all('JOB', sacked(c, firm, [monday(c) + 1, now(c)]));
    return own && at && { fills: { place: at.fill, day: rowDay(c, firm, monday(c)), before: c.count(was) },
      when: [...l.when, ...own.when, c.is(is, '>=', 1), c.is(was, '>=', 2), c.is(minus(is, was), '<', 0),
        // the law, and nothing else, took those who are missing; and nobody is new
        c.is(job(sacked(c, firm, [monday(c) + 1, now(c)])), '>=', 1),
        c.is(job({ firm, op: ['quit', 'hire'], d: [monday(c) + 1, now(c)] }), '==', 0),
        ...gone.flatMap((x) => [blamed(c, x, own.id), c.is(lastJob(c, { who: x.who }), '==', 'hire'),
          c.is(lastJob(c, { who: x.who }, 'firm'), '!=', firm)])],
      refs: gone, people: gone.map((x) => x.who), score: gone.length }; })),

  'work-lay-offs-petition-01': given((c) => under(c, { ...WAGE, only: true }), (c, l) => each(c, byFirm(c, 'dismiss'), (firm) => {
    const own = boss(c, firm), gone = c.all('JOB', sacked(c, firm)), out_ = job(sacked(c, firm), 'distinct', 'who');
    return own && { fills: { gain: c.money(wage(firm, now(c)), said), count: c.words(out_) },
      when: [...raised(c, l, firm), ...own.when, c.is(minus(staff(firm, monday(c) - 1), out_), '==', 0), c.is(staff(firm, now(c)), '==', 0),
        c.is(job({ firm, op: 'hire', d: c.week }), '==', 0), ...gone.map((x) => blamed(c, x, own.id)),
        c.is({ k: 'HOURS', where: { firm, d: now(c) }, get: 'last', of: 'mask' }, '>', 0)],  // open, with nobody else to open it
      refs: gone, people: [own.id], score: gone.length }; })),

  'work-lay-offs-petition-02': given((c) => under(c, SACK), (c, l) => each(c, onlyOne(c), (x) => ({
    fills: { name: c.name(x.own.id), fine: c.money(latest(c, 'fine'), said) },
    when: [...l.when, ...x.when, fine(c, l)],
    refs: [...c.all('WHY', why(c, { who: x.own.id, act: 'keep', instead: 'dismiss' }).where),
      ...c.all('JOB', { firm: x.firm, who: x.who, op: 'hire', d: till(c) })], people: [x.who] }))),

  'work-lay-offs-petition-03': given((c) => under(c, { ...WAGE, only: true }), (c, l) => c.each('JOB', sacked(c), (x) => {
    const own = boss(c, x.firm), old = wage(x.firm, monday(c) - 1);
    return own && { fills: { before: c.money(old, said), gain: c.money(wage(x.firm, now(c)), said) },
      when: [...raised(c, l, x.firm), c.is(old, '>', 0), ...own.when, blamed(c, x, own.id),
        c.is(job({ who: x.who, op: 'hire', d: [monday(c), x.d] }), '==', 0),  // was paid the old wage
        c.is(lastJob(c, { who: x.who }), '==', 'dismiss')], refs: [x], people: [x.who] }; })),

  'work-lay-offs-clerk-02': (c) => { const l = struck(c, SACK); if (!l || rulesThen(c, true).length !== 1) return [];
    const kept = { ...why(c, { act: 'keep', instead: 'dismiss', d: [l.from, l.to] }), get: 'distinct', of: 'who' };
    return each(c, [0], () => ({ fills: { fine: c.money(latest(c, 'fine')), count: c.count(kept) },
      when: [...l.when, fine(c, l), steady(c), c.is(kept, '>=', 2)],
      refs: [l.e, ...c.all('WHY', kept.where)], people: uniq(c.all('WHY', kept.where).map((e) => e.who)) })); },

  'work-lay-offs-notice-01': given((c) => under(c, WAGE) ?? under(c, SIZE), (c, l) => each(c, byFirm(c, 'dismiss'), (firm) => {
    const own = boss(c, firm), x = c.all('JOB', sacked(c, firm)).at(-1);
    const was = plus(staff(firm, x.d - 1), firms(c, { firm }, 'distinct', 'purse'));  // and the owner
    const hours = (of) => ({ k: 'HOURS', where: { firm, d: now(c) }, get: 'last', of }), mask = c.ask(hours('mask')),
      first = job({ ...DAILY, firm, d: now(c) }, 'last', 'startSlot'), h = c.ask(first);
    if (!own || h === null || !(mask >> h & 1) || mask >> (h + 11) % 12 & 1) return null;  // it opens then, and not before
    return { fills: { hour: c.hour(first, { short: true }), name: c.name(own.id), day: c.day(x, 'd'), before: c.count(was) },
      when: [...l.when, ...own.when, blamed(c, x, own.id), c.is(job(sacked(c, firm), 'last', 'd'), '==', x.d),
        c.is(staff(firm, x.d - 1), '>=', 1), c.is(staff(firm, x.d), '==', 0), c.is(staff(firm, now(c)), '==', 0),
        c.is(hours('mask'), '==', mask), c.is(minus(hours('mask'), hours('usual')), '==', 0)],
      refs: [x, ...c.all('HOURS', { firm, d: now(c) })], score: c.ask(was) ?? 0 }; })),
};

// ---- one firm, two names -----------------------------------------------------------------------------------------------------
const holds = (c, firm, name, owner) => [c.is(paper(c, firm), '==', name), c.is(purse(c, firm), '==', owner), neverSold(c, firm)];
const lent = (e) => e.paper !== e.purse && isPerson(e.paper) && isPerson(e.purse);
/** Firms that trade in a friend's name today because of this law: the FIRM event, with its when. */
const fronts = (c) => c.all('FIRM', { op: 'front', d: till(c) }).filter(lent)
  .map((e) => ({ ...e, when: [...holds(c, e.firm, e.paper, e.purse), c.is(firms(c, { firm: e.firm, op: 'front' }, 'last', 'd'), '==', e.d),
    c.is(why(c, { who: e.purse, act: 'front', d: e.d }), '>=', 1)] })).filter((e) => e.when.every(c.holds));
/** Firms made two and still so, the profits of both going to one: the FIRM event, firm the new half and from the old. */
const splits = (c, where) => c.all('FIRM', { op: 'split', d: till(c), ...where }).filter(lent)
  .map((e) => ({ ...e, when: [...holds(c, e.firm, e.paper, e.purse), ...holds(c, e.from, e.purse, e.purse)] }))
  .filter((e) => e.when.every(c.holds));
/** The size above which the law charges: "with more than five workers". */
function above(r) { const x = [r.if ?? []].flat().find((y) => y.k === 'qty' && !y.obj && ['gt', 'gte'].includes(y.op));
  return x ? (x.op === 'gt' ? x.n : x.n - 1) : null; }

const names = {
  'work-paper-firms-gossip-01': given((c) => under(c, SIZE), (c, l) => each(c, splits(c), (e) => { const at = called(c, e.firm);
    return at && { fills: { place: at.fill, friend: c.first(e.paper), first: c.first(e.purse) },
      when: [...l.when, ...e.when, c.is(firms(c, { op: 'split', from: [e.firm, e.from] }, 'count'), '==', 1),
        c.is(firms(c, { purse: e.purse }, 'distinct', 'firm'), '==', 2)],  // two, not three
      refs: [e.id] }; })),

  'work-paper-firms-gossip-02': given(under, (c, l) => each(c, fronts(c), (e) => {
    const at = called(c, e.firm), fee = firms(c, { id: e.id }, 'last', 'fee');
    return at && { fills: { first: c.first(e.purse), friend: c.first(e.paper), gain: c.money(fee, said), place: at.fill },
      when: [...l.when, ...e.when, c.is(fee, '>', 0)], refs: [e.id], score: e.fee }; })),

  'work-paper-firms-gossip-09': given((c) => struck(c), (c, l) => c.each('FIRM', { op: 'back', d: [l.e.d, l.e.d + 7] }, (b) => {
    const e = c.all('FIRM', { firm: b.firm, op: 'front', d: [0, b.d - 1] }).at(-1), at = e && called(c, b.firm);
    if (!at || (b.d - e.d) % 7) return null;
    // the days in a week, as the chest was counted
    const day = (id) => firms(c, { id }, 'last', 'd'), days = { k: 'TREASURY', where: { d: [e.d, e.d + 6] }, get: 'distinct', of: 'd' };
    return { fills: { friend: c.first(e.paper), place: at.fill, weeks: c.weeks(over(minus(day(b.id), day(e.id)), days), said),
      day: c.day(l.e, 'd'), first: c.first(e.purse) },
      when: [...l.when, ...holds(c, b.firm, e.purse, e.purse), c.is(days, '==', 7), c.is(over(minus(day(b.id), day(e.id)), days), '>=', 1),
        c.is(minus(day(b.id), { k: 'LAW', where: { id: l.e.id }, get: 'last', of: 'd' }), '<=', 7),
        c.is(firms(c, { firm: b.firm, op: ['front', 'back'], d: [e.d, b.d - 1] }, 'count'), '==', 1),
        c.is(why(c, { who: e.purse, act: 'front', d: e.d }), '>=', 1)], refs: [b, e, l.e] }; })),

  'work-paper-firms-headline-04': given((c) => under(c, OVER), (c, l) => {
    const always = (id, f) => [c.is(purse(c, f), '==', id), neverSold(c, f)];
    const size = above(l.rule), most = job({ ...DAILY, d: now(c) }, 'max', 'staff');
    return each(c, uniq(splits(c).map((e) => e.purse)), (id) => { const own = firms(c, { purse: id }, 'distinct', 'firm');
      return { fills: { count: c.count(most), name: c.name(id), total: c.count(own) },
        when: [...l.when, c.is(most, '==', size), ...everyFirm(c, now(c)), c.is(own, '>=', 2),
          c.is(minus(own, firms(c, { op: 'split', purse: id }, 'count')), '==', 1),
          ...uniq(c.all('FIRM', { purse: id, d: till(c) }).map((e) => e.firm)).flatMap((f) => always(id, f))],
        refs: c.all('FIRM', { op: 'split', purse: id, d: till(c) }), score: c.ask(own) }; }); }),

  'work-paper-firms-headline-05': given(under, (c, l) => each(c, uniq(fronts(c).map((e) => e.paper)), (id) => {
    const held = fronts(c).filter((e) => e.paper === id), theirs = held.map((e) => e.firm), work = c.ask(lastJob(c, { who: id }, 'firm'));
    const at = work !== null && called(c, work); if (!at) return null;
    const since = c.all('JOB', { who: id, firm: work, op: 'hire', d: till(c) }).at(-1); if (!since) return null;
    const mine = firms(c, { op: 'front', paper: id, firm: theirs }, 'distinct', 'firm');
    const drawn = { who: id, source: 'wages', d: [Math.max(since.d, monday(c)), now(c)] };
    const pay = (get, of = 'sum') => ({ k: 'INCOME', where: drawn, get, of }), daily = c.ask(pay('last'));
    return { fills: { friend: c.name(id), count: c.count(mine), place: at.fill, cost: c.money(pay('last')) },
      when: [...l.when, ...held.flatMap((e) => e.when), c.is(mine, '>=', 2),
        c.is(firms(c, { paper: id }, 'distinct', 'firm'), '==', held.length),  // and no more, for whatever reason
        c.is(firms(c, { op: ['open', 'split'], paper: id }, 'count'), '==', 0), ...worksAt(c, id, work),
        ...theirs.map((f) => c.is(lastJob(c, { who: id }, 'firm'), '!=', f)), c.is(pay('distinct', 'd'), '>=', 2),
        c.is(pay('max'), '==', daily), c.is(pay('min'), '==', daily), c.is(pay('min'), '>', 0)],  // the same every day
      refs: [...held.map((e) => e.id), since], score: held.length }; })),

  'work-paper-firms-caption-02': given((c) => under(c, SIZE), (c, l) => each(c, splits(c), (e) => {
    const rows = { ...DAILY, firm: [e.firm, e.from], d: now(c) }, both = job(rows, 'sum', 'staff');
    const spot = (firm) => firms(c, { firm }, 'last', 'spot');
    return { fills: { count: c.count(both), name: c.name(e.purse) },
      when: [...l.when, ...e.when, c.is(firms(c, { purse: e.purse }, 'distinct', 'firm'), '==', 2), c.is(job(rows), '==', 2),
        c.is(both, '>=', 2), c.is(minus(spot(e.firm), spot(e.from)), '==', 0)], refs: [e.id], score: c.ask(both) }; })),

  'work-paper-firms-caption-03': given(under, (c, l) => each(c, fronts(c), (e) => {
    const at = called(c, e.firm), opens = job({ ...DAILY, firm: e.firm, d: now(c) }, 'last', 'startSlot');
    return at && { fills: { friend: c.name(e.paper), place: at.fill, hour: c.hour(opens, { short: true }) },
      when: [...l.when, ...e.when, ...worksAt(c, e.paper, e.firm), c.is(staff(e.firm, now(c)), '>=', 1), c.is(opens, '>=', 0)],
      refs: [e.id, ...c.all('JOB', { who: e.paper, firm: e.firm, op: 'hire', d: till(c) })] }; })),

  'work-paper-firms-petition-01': given(under, (c, l) => fronts(c).flatMap((e) => { const at = called(c, e.firm); if (!at) return [];
    const spot = c.ask(founded(c, e.firm)), since = [Math.max(e.d, monday(c)), now(c)];
    const bought = c.all('SALE', { buyer: e.paper, seller: [e.paper, e.purse], spot, n: 1, d: since });
    return each(c, bought.filter((x) => x.made === x.named && (x.d > e.d || x.s >= e.s)), (x) => ({
      fills: { place: at.fill, day: c.day(x, 'd'), item: c.good(x, 'named', { a: true }), cost: c.money(x, 'price', said) },
      // so it was this firm's
      when: [...l.when, ...e.when, sole(c, e.purse), c.is(firms(c, { paper: e.paper }, 'distinct', 'firm'), '==', 1),
        c.is({ k: 'SALE', where: { ...row(x), buyer: e.paper, spot, n: 1 }, get: 'count' }, '==', 1),
        c.is({ k: 'SALE', where: row(x), get: 'last', of: 'price' }, '>', 0)],
      refs: [x, e.id], people: [e.paper, e.purse], score: x.price })); })),

  'work-paper-firms-petition-02': given((c) => under(c, SIZE), (c, l) => each(c, splits(c), (e) => {
    const mine = staff(e.from, now(c)), theirs = staff(e.firm, now(c));
    return { fills: { friend: c.name(e.paper), before: c.words(mine), after: c.words(theirs) },
      when: [...l.when, ...e.when, c.is(mine, '>=', 2), c.is(theirs, '>=', 1)], refs: [e.id], people: [e.purse], score: c.ask(mine) }; })),

  'work-paper-firms-petition-03': given((c) => under(c, SIZE), (c, l) => splits(c, { d: c.week }).flatMap((e) => {
    const priced = (get, where) => ({ k: 'PRICE', where: { seller: e.paper, d: [e.d, now(c)], ...where }, get, of: 'named' });
    return each(c, uniq(c.all('PRICE', priced('last').where).map((p) => p.named)), (good) => ({
      fills: { name: c.name(e.purse), day: c.day(firms(c, { id: e.id }, 'last', 'd')), item: c.good(priced('last', { named: good })) },
      when: [...l.when, ...e.when, c.is(firms(c, { paper: e.paper }, 'distinct', 'firm'), '==', 1),
        c.is(priced('last', { named: good, price: [0.01, 1e9] }), '==', good)],
      refs: [e.id, ...c.all('PRICE', priced('last', { named: good }).where).slice(-1)], people: [e.paper] })); })),

  'work-paper-firms-notice-01': given(under, (c, l) => each(c, fronts(c).filter((e) => e.d >= monday(c)), (e) => {
    const at = called(c, e.firm), day = c.day(firms(c, { id: e.id }, 'last', 'd'));
    return at && { fills: { day, place: at.fill, friend: c.name(e.paper), name: c.name(e.purse) },
      when: [...l.when, ...e.when], refs: [e.id] }; })),
};

// ---- licences -------------------------------------------------------------------------------------------------------------------
const papers = (c, where, get = 'count', of) => ({ k: 'LICENCE', where: { law: c.law.id, d: till(c), ...where }, get, of });
const issued = (c) => c.all('LICENCE', papers(c, {}).where);
const sales = (good, where, get = 'count', of) => ({ k: 'SALE', where: { named: good, ...where }, get, of });
/** Somebody was writing sales down that week, so none of a good means none. */
const watched = (c) => c.is({ k: 'SALE', where: { d: c.week }, get: 'count' }, '>=', 1);
/** Whatever was sold as this good was this good, and none of it went under another name. So "ale" counts all the ale. */
const honest = (good, where) => { const both = sales(good, { made: good, ...where });
  return [{ op: '==', value: 0, q: minus(sales(good, where), both) },
    { op: '==', value: 0, q: minus({ k: 'SALE', where: { made: good, ...where }, get: 'count' }, both) }]; };
const LENT = ['front', 'split'];
/** Firms are being written down, so that none in another's name means none. */
const register = (c) => c.is(firms(c, { op: 'open' }, 'count'), '>=', 1);
/** Not the name over somebody else's shop. The town sells to the name, and the one behind it pays. */
const ownMoney = (c, who) => c.is(firms(c, { op: LENT, paper: who }, 'count'), '==', 0);
/** No shop of theirs trades in another's name, where their sales would be written down. */
const ownName = (c, who) => c.is(firms(c, { op: LENT, purse: who }, 'count'), '==', 0);
/** The one kind of licence in the law, and the law says today what it said that week, for the book knows its goods only as they are now. */
const oneKind = (c) => { const r = rulesThen(c);
  return r.filter((x) => x.do === 'license').length === 1 && (r === c.law.rules || JSON.stringify(r) === JSON.stringify(c.law.rules)); };
/** A licence is needed to sell one good, by everybody: { good, item, when }. from: the record that prints its name. */
function licence(c, from = 'SALE') {
  const l = under(c, { does: ['license'], act: ['sell'] }), goods = l && uniq(c.law.laws.flatMap((x) => x.on.good ?? []));
  if (!l || goods.length !== 1 || !oneKind(c)) return null; const [good] = goods;
  const d = till(c), q = from === 'SALE' ? sales(good, { d }, 'last', 'named') : { k: from, where: { good, d }, get: 'last', of: 'good' };
  return { ...l, good, item: (form) => c.good(q, form) };
}
/** Had none of it on any evening of those days, though what they had was written down each time. */
const none = (c, who, good, days) => [c.is({ k: 'HOLD', where: { who, d: days }, get: 'distinct', of: 'd' }, '==', days[1] - days[0] + 1),
  c.is({ k: 'HOLD', where: { who, good, d: days }, get: 'sum', of: 'n' }, '==', 0)];
/** The law favours this trade: it pays them, or frees them from what it asks of others. */
const favours = (c, trade) => {
  const word = trade === 'publican' ? 'tavernkeeper' : trade, one = (who) => [who ?? []].flat().join() === word;
  return rulesThen(c).some((r) => (['subsidise', 'bounty'].includes(r.do) ? one(r.who)      // left out of a grant is no favour
    : !['award', 'first'].includes(r.do) && (r.unless ?? []).some((s) => one(s.who)))); };
/** Whose firms stand at each spot, and what is counted in a measure: neither food nor fuel. */
const TRADES = { 9: ['publican'], 10: ['baker'], 11: ['weaver', 'smith'], 15: ['fisher'], 16: ['farmer', 'woodcutter'] };
const MEASURE = { ale: 'pint', gin: 'glass', cordial: 'glass', cloth: 'bolt', bucket: 'bucket', cat: 'cat', rat: 'rat' };

const licences = {
  'work-licences-gossip-01': given((c) => licence(c), (c, l) => c.each('LICENCE', { law: c.law.id, d: c.week }, (e) => {
    const since = sales(l.good, { seller: e.who, d: [e.d, now(c)] }), before = sales(l.good, { seller: e.who, d: e.d, slot: [0, e.s - 1] });
    return { fills: { first: c.first(e.who), cost: c.money(e, 'price', said), day: c.day(e, 'd'), item: l.item(), count: c.words(since) },
      when: [...l.when, watched(c), c.is(since, '<=', 3), c.is(papers(c, { who: e.who }), '==', 1), c.is(before, '==', 0),
        register(c), ownMoney(c, e.who), ownName(c, e.who), ...honest(l.good, { seller: e.who, d: [e.d, now(c)] })],
      refs: [e, ...c.all('SALE', since.where)], score: 3 - c.ask(since) }; })),

  'work-licences-gossip-04': (c) => { const l = under(c, { does: ['license'], act: ['sell', 'open', 'make'] }), x = l && issued(c).at(-1);
    return !x || x.left !== 0 || !oneKind(c) ? [] : each(c, fronts(c).filter((e) => e.paper === x.who), (e) => {
    const fee = firms(c, { id: e.id }, 'last', 'fee');
    return { fills: { total: c.words(papers(c, {})), friend: c.first(e.paper), first: c.first(e.purse), gain: c.money(fee, said) },
      when: [...l.when, ...e.when, steady(c), c.is(papers(c, {}, 'last', 'left'), '==', 0),
        c.is(papers(c, {}, 'last', 'who'), '==', e.paper),
        c.is(papers(c, {}), '>=', 2), c.is(papers(c, { who: e.purse }), '==', 0), c.is(fee, '>', 0)],
      refs: [e.id, x], score: e.fee }; }); },

  'work-licences-gossip-07': given(under, (c, l) => {
    const all = c.all('TRADE', { law: c.law.id, d: c.week }), because = (who) => why(c, { who, act: 'register' });
    const ids = uniq(all.map((e) => e.who)).filter((who) => c.holds(c.is(because(who), '>=', 1)));
    const moved = (get, of) => ({ k: 'TRADE', where: { law: c.law.id, d: c.week, who: ids }, get, of });
    return each(c, [0], () => favours(c, c.ask(moved('last', 'to'))) && ({ fills: { law: c.typed(), day: c.day(start(c)),
      count: c.words(moved('distinct', 'who')), trade: c.good(moved('last', 'to')) },  // a trade prints as it stands
      when: [...l.when, fresh(c), c.is(moved('distinct', 'who'), '>=', 2), c.is(moved('distinct', 'to'), '==', 1),
        c.is(minus({ k: 'TRADE', where: { to: c.ask(moved('last', 'to')), d: c.week }, get: 'distinct', of: 'who' },
          moved('distinct', 'who')), '==', 0),  // everybody new to that trade came because of the law
        ...ids.map((who) => c.is(because(who), '>=', 1))], refs: c.all('TRADE', moved().where), people: ids })); }),

  'work-licences-gossip-08': (c) => { const l = licence(c), month = [now(c) - 27, now(c)]; if (!l || rulesThen(c).length !== 1) return [];
    return each(c, uniq(c.all('FINE', { law: c.law.id, act: 'sell', d: month }).map((e) => e.who)), (who) => {
    const fined = (get, of) => ({ k: 'FINE', where: { who, law: c.law.id, act: 'sell', d: month }, get, of });
    const price = papers(c, {}, 'last', 'price'), first = c.ask(fined('first', 'd'));
    return isPerson(who) && { fills: { first: c.first(who), fine: c.money(fined('sum', 'sum'), said), cost: c.money(price, said) },
      when: [...l.when, c.is(papers(c, { who }), '==', 0), inLaw(c, c.ask(price)), c.is(fined('count'), '>=', 1),
        c.is(sales(l.good, { seller: who, d: [first + 1, now(c)] }), '>=', 1),  // gone on trading
        c.is(fined('sum', 'sum'), '>', 0), c.is(over(fined('sum', 'sum'), price), '<=', 0.5)],
      refs: c.all('FINE', fined().where).reverse(), score: c.ask(fined('count')) }; }); },

  'work-licences-gossip-09': (c) => { const l = licence(c), id = l && c.ask(papers(c, {}, 'last', 'who'));
    if (!l || !isPerson(id)) return [];
    const others = uniq(c.all('SALE', { named: l.good, d: c.week }).map((e) => e.seller)).filter((x) => isPerson(x) && x !== id),
      selling = sales(l.good, { seller: others, d: c.week }, 'distinct', 'seller');
    return each(c, [0], () => ({ fills: { first: c.first(id), item: l.item(), count: c.words(selling) },
      when: [...l.when, c.is(papers(c, {}, 'distinct', 'who'), '==', 1), c.is(selling, '>=', 2), ...honest(l.good, { d: c.week }),
        register(c), ownName(c, [id, ...others])],  // two shops of one owner are one person
      refs: [issued(c).at(-1), ...c.all('SALE', selling.where).slice(0, 20)] })); },

  'work-licences-headline-01': (c) => { const l = licence(c); if (!l) return [];
    const all = issued(c), first = new Map(all.toReversed().map((e) => [e.who, e.d]));
    const early = all.map((e) => c.is(sales(l.good, { seller: e.who, d: e.d, slot: [0, e.s - 1] }), '==', 0));  // that day, before it
    const since = ([seller, d]) => sales(l.good, { seller, d: [d, now(c)] }), from = all[0]?.d ?? 0;
    const did = [...first].filter((x) => c.ask(since(x)) > 0).map(([who]) => who);
    const sold = sales(l.good, { seller: did, d: [from, now(c)] }, 'distinct', 'seller'), many = papers(c, {});
    return each(c, [0], () => ({ fills: { count: c.count(many), item: l.item(), after: c.count(sold) },
      when: [...l.when, watched(c), c.is(many, '>=', 2), c.is(minus(many, papers(c, {}, 'distinct', 'who')), '==', 0),
        c.is(over(sold, many), '<=', 0.5), ...honest(l.good, { seller: [...first.keys()], d: [from, now(c)] }),
        register(c), ownName(c, [...first.keys()]), ...early, ...[...first].map((x) => c.is(since(x), did.includes(x[0]) ? '>' : '==', 0))],
      refs: all, score: all.length })); },

  'work-licences-headline-06': (c) => { const l = licence(c), from = l && c.ask(start(c));
    if (!l || !MEASURE[l.good] || from === null || from < 7) return [];
    const before = sales(l.good, { d: [from - 7, from - 1] }, 'sum', 'n');
    return each(c, [0], () => ({ fills: { item: l.item(), before: c.count(before, { unit: MEASURE[l.good] }) },
      when: [...l.when, watched(c), c.is(start(c), '==', from), steady(c), ...honest(l.good, { d: [from - 7, from - 1] }),
        c.is(sales(l.good, { d: c.week }), '==', 0),
        c.is({ k: 'SALE', where: { made: l.good, d: c.week }, get: 'count' }, '==', 0), c.is(before, '>=', 1)],
      refs: [...c.all('LAW', { law: c.law.id, op: 'start' }), ...c.all('SALE', before.where).slice(-20)] })); },

  'work-licences-caption-01': given((c) => licence(c), (c, l) => each(c, fronts(c), (e) => {
    const sold = sales(l.good, { seller: [e.paper, e.purse], spot: c.ask(founded(c, e.firm)), d: c.week });
    return { fills: { friend: c.name(e.paper), name: c.name(e.purse), item: l.item() },
      when: [...l.when, ...e.when, c.is(papers(c, { who: e.paper }), '>=', 1), sole(c, e.purse), c.is(sold, '>=', 1)],
      refs: [e.id, ...c.all('LICENCE', papers(c, { who: e.paper }).where)] }; })),

  'work-licences-caption-02': (c) => !c.law ? [] : c.each('TRADE', { law: c.law.id, d: till(c) }, (e) => { const l = under(c);
    const firm = c.ask(lastJob(c, { who: e.who }, 'firm')), at = l && firm !== null && favours(c, e.to) && called(c, firm, true);
    if (!at || e.to === 'labourer') return null;  // a labourer takes the trade of whoever hires him
    const q = { k: 'TRADE', where: { who: e.who, d: till(c) }, get: 'last', of: 'to' }, other = TRADES[c.ask(founded(c, firm))];
    return !other.includes(e.to) && { fills: { friend: c.name(e.who), trade: c.good(q), place: at.fill },
      when: [...l.when, ...at.when, c.is(q, '==', e.to), c.is(why(c, { who: e.who, act: 'register', d: e.d }), '>=', 1),
        ...worksAt(c, e.who, firm), c.is(staff(firm, now(c)), '>=', 1),
        c.is(job({ ...DAILY, firm, d: now(c) }, 'last', 'startSlot'), '>=', 0)],
      refs: [e, ...c.all('JOB', { who: e.who, firm, op: 'hire', d: till(c) })] }; }),

  'work-licences-petition-01': given((c) => licence(c, 'HOLD'), (c, l) => c.each('LICENCE', { law: c.law.id, d: till(c) }, (e) =>
    isPerson(e.who) && e.d >= 1 && {
    fills: { cost: c.money(e, 'price', said), item: l.item() },
    when: [...l.when, ...none(c, e.who, l.good, [e.d - 1, now(c)]), c.is(papers(c, { who: e.who }), '==', 1),
      watched(c), ...['buyer', 'seller'].map((as) => c.is(sales(l.good, { [as]: e.who, d: [e.d, now(c)] }), '==', 0)),  // nor by day
      register(c), c.is(firms(c, { paper: e.who }, 'count'), '==', 0),  // no shop of their own
      c.is(firms(c, { purse: e.who }, 'count'), '==', 0)], refs: [e], people: [e.who], score: e.price })),

  'work-licences-petition-02': (c) => { const l = licence(c), id = l && c.ask(papers(c, {}, 'last', 'who'));
    if (!l || !isPerson(id)) return []; const all = fronts(c).filter((e) => e.paper === id);
    const mine = (get, of) => firms(c, { op: 'front', paper: id, firm: all.map((e) => e.firm) }, get, of);
    return each(c, [0], () => ({ fills: { item: l.item(),
      count: c.count(mine('distinct', 'firm')), total: c.money(mine('sum', 'fee'), said) },
      when: [...l.when, ...all.flatMap((e) => e.when), c.is(papers(c, {}, 'distinct', 'who'), '==', 1),
        c.is(mine('count'), '==', all.length), c.is(mine('distinct', 'firm'), '>=', 2),
        c.is(firms(c, { paper: id }, 'distinct', 'firm'), '==', all.length), c.is(mine('sum', 'fee'), '>', 0)],
      refs: [...issued(c), ...all.map((e) => e.id)], people: [id] })); },

  'work-licences-notice-01': (c) => { const l = licence(c, 'HOLD'); if (!l) return []; const left = papers(c, {}, 'last', 'left'),
    dry = issued(c).find((e) => isPerson(e.who) && e.d >= 1 && none(c, e.who, l.good, [e.d - 1, now(c)]).every(c.holds));
    return !dry ? [] : each(c, [0], () => ({ fills: { item: l.item(), total: c.count(plus(left, papers(c, {}))), count: c.count(left) },
      when: [...l.when, steady(c), c.is(left, '>=', 1), c.is(papers(c, {}), '>=', 1), ...none(c, dry.who, l.good, [dry.d - 1, now(c)])],
      refs: [issued(c).at(-1), dry] })); },
};

// Not bound, for want of a record that could prove them:
//   hire-and-sack-headline-03, paper-firms-headline-02
//                          "people in work" leaves out the constable, the vicar and all who live by letting: only firms count their hands
//   lay-offs-gossip-03     the last hire was before the law, so its bare weekday is always last week's, and reads as this week's
//   hire-and-sack-clerk-01, lay-offs-clerk-01, paper-firms-clerk-01, licences-clerk-02
//                          a sum in DRAFT stands in a list, and no query takes one out
//   lay-offs-gossip-02     WHY gives what keeping a worker is worth, and does not say that it is a loss
//   lay-offs-caption-02    QUEUE lists those waiting, and no query counts a list
//   licences-headline-04   nothing logs how many are on the register
//   licences-clerk-03      nor what changing trade costs
// Bound and tested, but not printed: no second reader could sign them, for the reasons given. Taken out of the default export, which is all
// that the game reads. When the log can prove one, delete its entry here and sign it.
export const HELD = {
  'work-lay-offs-caption-03': 'true only under a picture of the whole staff, and nothing promises that picture',
  'work-licences-caption-01': 'true only under a picture of the licence and the goods, and nothing promises that picture',
};
const signedOnly = (all) => Object.fromEntries(Object.entries(all).filter(([id]) => !HELD[id]));
/** Every line, those held back too. For the tests. */
export const EVERY = { ...hiring, ...layoffs, ...names, ...licences };
export default signedOnly(EVERY);
