// What a week was about: up to three stops with their case cards, and the three lines of Sunday (CONTRACTS 8.6).
// stops() is called by sim/term.js in the worker at the end of seal(), sunday() by shell/game.js on the page. Both only read the log.
// The law sealed this week is told first: by a dodge (deeds.js) or by what else it did (own.js). Older laws get the stops that are left.
import { DEEDS, inKind, line, loan, moment, scene, tell } from './deeds.js';
import { BORNE, FINED, OWN, besideHunger, finedLines, ownGroups } from './own.js';
import { isPerson } from './text.js';
import { createLog } from '../sim/records.js';
import { GOODS } from '../sim/data.js';

const NAMED = 12, NESSA = 0, RESPECTED = new Set([5, 6, 7, 8]);                   // the vicar, the constable, his mother, the surveyor
const TOWN = 203, HUNGRY = TOWN / 20;                                             // more than this on one night, and nobody jokes
const DREAM = 160;                                                               // 80 shillings: nobody believes a sum above it
const SECRET = new Set(['hide', 'covert', 'nightrun']);
const FOOD = Object.keys(GOODS).filter((g) => GOODS[g].food);

// ---- which deeds there were -------------------------------------------------------------------------------------------
const FIRMS_TOO = ['sell', 'operate', 'make', 'employ', 'hire', 'work', 'swap', 'let', 'import', 'export'];
const TIMED = new Set(['shift', 'relocate', 'split', 'front', 'register']);        // only a law about work or hours makes a shop do these
const DEALS = new Set(['sell', 'buy', 'swap', 'import', 'export', 'make', 'keep', 'hold', 'gather', 'surrender', 'give', 'gift']);
const deedOf = (act) => DEEDS[act] ?? OWN[act], plainDeed = (g) => (g.deed ?? deedOf(g.act)).charm < 5;
const DOINGS = new Set(['shift', 'relocate', 'split', 'front', 'register', 'permit', 'hire', 'dismiss', 'pay', 'underpay', 'rehouse',
  'falseReport']);
/** How people spend their hours is a consequence only of a law about hours, work or pay. The rest is chance. */
const HOURS = new Set(['work', 'sleep', 'idle', 'visit', 'home']), OF_HOURS = new Set(['work', 'sleep', 'idle', 'open', 'operate', 'hire',
  'employ', 'pay']);
/** Is the act about what the law says? The town is one web, so everything has a little to do with everything. */
function near(e, law, laws) {
  const goods = new Set(law.flatMap((l) => l.on.good ?? []));
  const kin = (g) => goods.has(g) || (e.act === 'relabel' && [...goods].some((k) => GOODS[k].kin === GOODS[g]?.kin));
  if (HOURS.has(e.act) && !law.some((l) => l.when || l.days || l.effect === 'subsidy' ||
    l.on.verb.some((v) => OF_HOURS.has(v)))) return false;
  if (e.good) return goods.size ? kin(e.good) : e.act === 'soup' || (law.some((l) => l.on.verb.some((v) => DEALS.has(v))) &&
    !laws.some((l) => l.on.good?.includes(e.good)));
  // a law for one trade is dodged, or enjoyed, by changing trade
  if (e.act === 'register' && law.some((l) => [l.who, l.exempt].flat().some((w) => w?.trade))) return true;
  if (TIMED.has(e.act) && !goods.size && !law.some((l) => l.when || l.days || l.on.verb.some((v) => FIRMS_TOO.includes(v)))) return false;
  return !DOINGS.has(e.act) || !goods.size || law.some((l) => l.on.verb.some((v) => FIRMS_TOO.includes(v) || v === 'report'));
}
/** The engine laws of a record. A law that was struck out keeps the last it had. */
const ruled = (law) => law?.laws ?? [];

/** In a town without a prologue the old law and the Crown's duties begin on the same Monday as the player's first. Nobody typed those. */
const typedNow = (e) => e.typed && e.op !== 'expire' && (e.op !== 'start' || /^L[1-9]/.test(e.law));
/** The laws the player began, changed or struck out this week. If something was begun, that is what the week is about. */
function sealedOf(log, days) {
  const all = log.list('LAW', { d: days }).filter(typedNow),
    begun = all.filter((e) => e.op === 'start');
  return new Set((begun.length ? begun : all).map((e) => e.law)); }
/** New opening hours are the joke of a law about hours. Of a law about bread they are what a baker does while he thinks of a better one. */
const charmOf = ({ act, deed, law }) => (act !== 'shift' || ruled(law).some((l) => l.when || l.days ||
  l.on.verb.some((v) => OF_HOURS.has(v))) ? deed.charm : 5);
/** Every story of the week, the best first. own: it is about the law sealed this week, and those are ranked by how good a story it is. */
function groupsOf(log, book, days, seen) {
  const groups = new Map(), byId = new Map(book.map((l) => [l.id, l])), live = book.filter((l) => !l.end).flatMap(ruled);
  const sealed = sealedOf(log, days), told = new Map([...sealed].map((id) => [id, new Set()]));
  for (const e of log.list('WHY', { d: days })) {
    const law = byId.get(e.law), deed = deedOf(e.act);
    if (!law || !deed || !near(e, ruled(law), live.filter((l) => !ruled(law).includes(l)))) continue;
    const thing = e.good ?? (e.act === 'refrain' ? e.instead : ''), key = `${e.act} ${thing} ${e.law} ${e.change ?? ''}`;
    const g = groups.get(key) ?? { key, dodge: `${e.act} ${thing}`.trim(), law, change: e.change ?? null, act: e.act, deed, list: [],
      who: new Set(), gain: 0 };
    if (!g.who.has(e.who)) g.list.push(e); g.who.add(e.who); g.gain = Math.max(g.gain, e.gain ?? 0); groups.set(key, g);
    told.get(e.law)?.add(e.act); }
  for (const g of groups.values()) {
    const more = Math.min(4, Math.sqrt(g.who.size) * 0.5) + Math.min(3, g.gain / 12); g.own = sealed.has(g.law.id);
    g.score = g.own ? charmOf(g) * 10 + more : g.deed.charm + more - (g.law.via === 'inherited' ? 5 : 0) - (plainDeed(g) ? 8 : 0); }
  const list = [...groups.values()];
  for (const id of sealed) if (byId.has(id)) list.push(...ownGroups(log, byId.get(id), days, scene, told.get(id)));
  for (const g of list) if (seen.has(g.dodge)) { g.seen = true; g.score -= g.own ? 45 : 20; }
  return list.sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || b.score - a.score || (a.key < b.key ? -1 : 1));
}

// ---- cards --------------------------------------------------------------------------------------------------------------
const known = (id) => (id < NAMED ? 4 + (id === NESSA ? 2 : 0) : 0) + (RESPECTED.has(id) ? 1 : 0);
/** What somebody did because a law was struck out or changed says so first. Else it reads as if the new law had been ignored. */
const opened = (x, lines) => (!x.e.change ? lines : lines.filter(Boolean).flatMap((l) => (x.e.change === 'amend'
  ? ['The old law changed. ',
  'New words. '] : ['The old law ended. ', 'No law now. ']).map((first) => ({ ...l, frame: first + l.frame }))));
/** UP: what the law itself paid this person by then, else what the shop took, else what they reckoned on. The books close on Sunday. */
function up(x, deed) {
  const own = { who: x.who, law: x.e.law }, shut = (of) => x.q('LEDGER', { ...own, d: x.week }, 'last', of), all = shut('total'),
    sum = x.q('CLAIM', own, 'sum', 'paid'), his = x.p.his, c = x.c;
  if (x.e.change) return tell(x, 'card.up', [line('{sum}, while you paid', { sum: c.money(all) }, [c.is(all, '>=', 1)], c.all('LEDGER',
    { ...own, d: x.week }))]);
  const takes = { get: 'minus', a: x.q('INCOME', { who: x.who, source: 'takings', d: x.week }, 'sum', 'sum'),
    b: { k: 'INCOME', where: { who: x.who,
    source: 'takings', d: x.last }, get: 'sum', of: 'sum' } };
  const owed = x.q('CLAIM', own, 'sum', 'owed'), claims = x.c.all('CLAIM', { ...own, d: x.w }).filter((e) => e.owed > 0);
  const l = deed === 'lend' && loan(x)?.to === x.who, price = x.q('SALE', { made: x.good }, 'min', 'price'), earns = ['shift',
    'relocate', 'front', 'split', 'relabel', 'covert', 'swap'].includes(deed);
  const gain = { k: 'WHY', where: { id: x.e.id }, get: 'first', of: 'gain' };
  const PER = { day: 'a day', week: 'a week' }[x.e.per], sums = ['shift', 'relocate', 'split', 'front', 'register', 'pay', 'underpay',
    'hire', 'dismiss'].includes(deed);
  const k = inKind(x, own);
  return tell(x, 'card.up', [k && line('{lot}, from the town', { lot: k.lot }, [k.some, k.all],
    c.all('GIFT', { from: -1, to: x.who, d: x.w }).slice(0, 12)),
    !k && claims.length > 0 && line('{sum} paid, {owed} owed', { sum: c.money(sum), owed: c.money(owed) }, [c.is(sum, '>=', 0.5),
      c.is(owed, '>=', 1)], claims.slice(0, 6)),
    !k && line('{sum}, paid by the town', { sum: c.money(sum) }, [c.is(sum, '>=', 0.5), c.is(shut('sum'), '>=', 0.5)],
    c.all('CLAIM', { ...own, d: x.w }).slice(0, 12)),
    claims.length > 0 && line('{sum}, which the town still owes', { sum: c.money(owed) }, [c.is(owed, '>=', 1)],
    claims.slice(0, 6)), l && line('{sum}, the price of {a}', { sum: c.money(price), a: c.good(x.e, 'good', { a: true }) },
    [c.is(price, '>', 0)], [x.e]), earns && x.w[1] === x.week[1] && line('{sum} more in the till than last week', { sum: c.money(takes) },
    [c.is(takes, '>=', 4)], c.all('INCOME', { who: x.who, source: 'takings', d: x.week }).slice(-1)), sums && PER &&
    line(`{sum} ${PER}, by ${his} own sums`, { sum: c.money(x.e, 'gain') }, [c.is(gain, '>=', 1), c.is(gain, '<=', DREAM)], [x.e])]);
}
/** The player's own words, with the guilty part marked. A change prints the words that made it, and a ticket the clerk's. */
function wordsOf(law, change, week, guilt) {
  const plain = (text) => ({ text, from: null, to: null, omitted: null }), last = law.history.findLast((h) => h.week === week && h.text);
  // where the words were changed, guilty() gives the places in the words in force
  const now = last?.text ?? law.text ?? law.typed, there = guilt?.now ?? null,
    mark = change || !guilt ? null : there ? there.text === now && there : now === law.typed && guilt;
  if (mark && mark.from !== null) return { text: now, from: mark.from, to: mark.to, omitted: guilt.omitted ?? null };
  if (change || last) return plain(last?.text ?? law.text ?? law.typed);
  if (law.text && law.text !== law.typed) return plain(law.text);                  // changed in an earlier week
  if (law.via === 'offer' && law.toWit) return plain(law.toWit);
  return { text: law.typed, from: guilt?.from ?? null, to: guilt?.to ?? null, omitted: guilt?.omitted ?? null };
}
function placeOf(play, days, at, who) {
  if (Number.isInteger(at.spot) && at.spot >= 0) return at.spot;
  const i = ((at.d - days[0]) * 12 + at.s) * play.P + who, s = play.spot[i]; return s ?? 8;
}

/**
 * Up to three stops, in the order they happen. week: its number. play: the PlayRecord, for days and places.
 * seen: the `dodge` of every stop so far this term, an extra field of a stop, such as 'relabel cake'. Whole stops do too,
 * and then the people in them are spared as well. guilt(event, record): guilty().
 */
export function stops({ log, week, book, play, guilt = () => null, seen = [] }) {
  const no = typeof week === 'number' ? week : week.week, days = [play.firstDay, play.firstDay + 6], out = [], used = new Set(),
    before = [...seen];
  const old = new Set(before.map((s) => s?.dodge ?? s)), met = (id) => before.filter((s) => s?.who === id).length * 2.5;
  const grave = hungry(log, days), groups = groupsOf(log, book, days, old), blame = (e, l) => { try { return e.change ? null :
    guilt(e, l) ?? null; } catch { return null; } };
  const sins = (where) => log.ask({ k: 'OFFENCE', where, get: 'count' }) > 0;
  // a changed hour is a `shift` and the offence is `open`, so whoever breaks the law in the very block that is shown is no example either
  const wrong = (e, law, at) => SECRET.has(e.act) || banned(book, e) || sins({ who: e.who, act: e.act, good: e.good ?? null, d: days }) ||
    sins({ who: e.who, law, d: at.d, s: at.s });
  /** A shop that moved its hours into hours that are forbidden too has not got round anything. */
  const late = (g, e, at) => g.act === 'shift' &&
    log.list('OFFENCE', { d: [e.d, days[1]], who: e.who, law: g.law.id, act: ['open', 'work'] })
      .some((o) => o.s === at.s || !ruled(g.law).some((l) => l.when || l.days));
  const add = (kind, g, e, x, card, more = {}) => {
    const deed = g.deed, at = more.at ?? deed?.at(x) ?? e, found = e.k === 'WHY' && DEEDS[g.act] ? blame(e, g.law) : null;
    used.add(e.who);
    out.push({ id: `W${no}S${out.length + 1}`, kind, slot: at.s, day: at.d, who: e.who, spot: placeOf(play, days, at, e.who),
      gag: deed?.gag ?? null, law: g.law.id, change: g.change, 
      legal: g.legal ?? !(wrong(e, g.law.id, at) || late(g, e, at)), guilt: found, card: { ...card,
        words: wordsOf(g.law,
      g.change, no, found), paidBy: null }, spreadCount: null, others: [], thread: g.law.via === 'crown' ? 'grey' : kind === 'relief' ?
      'green' : 'red', dodge: g.dodge, ...more.set }); };
  const good = (g) => (e) => !used.has(e.who) && (g.deed !== OWN[g.act] || g.act === 'soup' || !log.ask({ k: 'OFFENCE',
    where: { who: e.who,
    law: g.law.id, d: days }, get: 'count' }));                                  // whoever also broke it is no example of obeying it
  const inventor = (g) => {
    const list = g.list.filter(good(g)), idea = list.find((e) => e.first && e.scheme !== null && e.scheme !== undefined),
      deed = g.deed;
    const rank = (e) => known(e.who) - met(e.who) + Math.min(4, Math.sqrt(Math.max(0, deed.size?.(scene(log, g.law, days,
      e)) ?? 0))) + Math.min(2, (e.gain ?? 0) / 20);
    const order = list.length > 40 ? [...list].sort((a, b) => known(b.who) - known(a.who) || b.gain - a.gain).slice(0, 40) : list,
      scored = g.inOrder ? order : order.map((e) => [rank(e), e]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).map((s) => s[1]);
    for (const e of [idea, ...scored.slice(0, 5)].filter(Boolean)) {
      const { x, at } = moment(log, g.law, days, e, deed), did = tell(x, 'card.did', opened(x, deed.one(x)), [e]); if (!did) continue;
      const who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })], [did.refs[0]]);
        return { e, x, at, card: { who, did, up: up(x, g.act) } }; }
    return null; };
  const spread = (g, after) => {
    const list = g.list.filter(good(g)).sort((a, b) => known(b.who) - met(b.who) - known(a.who) + met(a.who) ||
      b.gain - a.gain || a.id - b.id), n = g.who.size;
    // three people who broke a law are on the first card already
    if (n < (g.dodge.startsWith('broke ') ? 6 : 3) || !list.length) return;
    // The crowd is shown after whoever began it, on the day by which most of them do it, or as near to that day as can be, with
    // somebody the player knows in front. It is counted up to that day.
    const views = list.slice(0, 24).map((o) => { const { at } = moment(log, g.law, days, o, g.deed); return { o, at }; }),
      time = (a) => a.d * 12 + a.s, late = views.filter((v) => time(v.at) >= after); if (!late.length) return;
    const came = g.list.map((o) => o.d).sort((a, b) => a - b), most = came[Math.ceil(came.length * 0.7) - 1];
    const { o: e, at } = late.reduce((a, b) => (Math.abs(b.at.d - most) < Math.abs(a.at.d - most) ? b : a));
    const x = scene(log, g.law, [days[0], at.d], e, days); if (g.list.filter((o) => o.d <= at.d).length < 3) return;
    const did = tell(x, 'card.did', opened(x, g.deed.many(x)), g.list.slice(0, 12)); if (!did) return;
    const who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })], [e]);
    add('spread', g, e, x, { who, did, up: up(x, g.act) }, { at, set: { spreadCount: steps(did),
      others: g.list.filter((o) => o.who !== e.who && o.d <= at.d).map((o) => o.who) } }); };
  const kindOf = (g) => g.kind ?? (DEEDS[g.act] && !plainDeed(g) ? 'inventor' : 'oddity');
  const time = (s) => (s.day ?? s.d) * 12 + (s.slot ?? s.s);
  const one = (g, after) => { if (out.some((s) => s.dodge.split(' ')[0] === g.dodge.split(' ')[0])) return false;
    const f = inventor(g); if (f && after >= 0 && time(f.at) < after) return false;
    if (f) add(kindOf(g), g, f.e, f.x, f.card, { at: f.at }); return !!f; };
  const own = groups.filter((g) => g.own), rest = groups.filter((g) => !g.own && !plainDeed(g) && g.score >= 5 - (g.seen ? 20 : 0));
  let first = -1;
  if (!grave) {
    const lead = own.slice(0, 14).find((g) => one(g)); if (lead) spread(lead, out[0].day * 12 + out[0].slot);
    if (lead && out.length < 2 && lead.act !== 'obeyed') own.find((g) => g !== lead && !g.seen && g.score >= 45 && one(g));
    // two cards about this week's law begin the show; an older story that happened before them can wait for another week
    first = out.length > 1 ? Math.min(...out.map(time)) : -1;
    const take = (list) => { for (const g of list.slice(0, 12)) { if (out.length >= 3) return;
      if (one(g, first) && out.length === 1) spread(g, out[0].day * 12 + out[0].slot); } };
    take(rest.filter((g) => !g.seen)); if (out.length < 3) payer(log, book, days, grave, add, used, new Set([...old,
      ...out.map((s) => s.dodge)]));
    if (out.length < 2) take(rest.filter((g) => g.seen));
    if (!out.length) take(groups.filter((g) => !g.own && plainDeed(g)));
    const last = !out.length && book.findLast((l) => !l.end && l.via !== 'crown');
    if (last) ownGroups(log, last, days, scene, new Set()).filter((g) => g.act === 'obeyed').find((g) => one(g));
  } else {
    // nothing beside hunger is a joke, but the law just sealed is still answered for, without a wink
    payer(log, book, days, grave, add, used, old);
    if (!out.some((s) => own.some((g) => g.law.id === s.law))) own.find((g) => (g.kind || g.act === 'owed') && one(g)); }
  // it is the player's law that the week was about, so it is never the third thing they are shown
  const mine = (s) => own.some((g) => g.law.id === s.law), list = out.filter((s) => mine(s) || time(s) >= first)
    .sort((a, b) => time(a) - time(b));
  if (list.findIndex(mine) === 2) list.splice(rest.findIndex((g) => g.dodge === list[0].dodge) > rest.findIndex((g) => g.dodge ===
    list[1].dodge) ? 0 : 1, 1);
  return list;
}
const VERBS = { breed: ['breed', 'hold', 'keep'], resell: ['buy', 'sell', 'surrender'], gather: ['gather', 'hold'],
  surrender: ['surrender', 'sell'], buy: ['buy', 'hold'], swap: ['swap'], relocate: ['operate'], shift: [] };
/** Whether a ban in force forbids the deed itself, with no hour, place or number in it that might have let it through. */
const banned = (book, e) => e.good && book.filter((l) => !(l.end && l.end.day <= e.d) &&
  l.start.day <= e.d).flatMap(ruled).some((l) => l.effect === 'ban' && l.over === undefined
  && Object.keys(l.on).every((k) => k === 'verb' || k === 'good') && l.on.good?.includes(e.good) &&
    l.on.verb.some((v) => VERBS[e.act]?.includes(v)));
/** How the spread is counted up on the card: one, a few, and the number the card says. */
const steps = (did) => { const n = Object.values(did.fills).find((f) => f.form?.unit === 'person').value; return n < 3 ? [n] :
  [1, Math.max(2, Math.round(Math.sqrt(n))), n]; };
/** The law that a hungry week is put down to: the latest in force that speaks of food. */
const foodLaw = (book) => book.findLast((l) => !l.end && l.via !== 'inherited' && ruled(l).some((r) =>
  r.on.good?.some((g) => FOOD.includes(g))));
/** True if more than one in twenty went without supper on any night of the week. */
const hungry = (log, days) => { for (let d = days[0]; d <= days[1];
  d++) if (log.ask({ k: 'SUPPER', where: { d, ate: 0 }, get: 'count' }) > HUNGRY) return true; return false; };

/** Whoever paid the most in fines, or in a hungry week, whoever went without for longest. */
function payer(log, book, days, grave, add, used, old) {
  const byId = new Map(book.map((l) => [l.id, l]));
  if (grave) {
    const law = foodLaw(book); if (!law) return;
    const worst = log.list('SUPPER', { d: days, ate: 0 }).sort((a, b) => b.nights - a.nights || known(b.who) - known(a.who) ||
      a.who - b.who)[0], e = { ...worst, act: 'hungry', law: law.id }, x = scene(log, law, days, e);
    const n = x.q('SUPPER', { who: e.who, ate: 0 }), did = tell(x, 'card.did', [line('Went without supper on {n}.',
      { n: x.c.count(n, { unit: 'night' }) })], [worst]), who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })],
      [worst]);
    if (did && who) add('payer', { act: 'hungry', law, change: null, dodge: 'hungry' }, e, x, { who, did, up: null },
      { at: worst, set: { legal: true, thread: 'grey' } });
    return; }
  const sums = new Map(), fines = log.list('FINE', { d: days }).filter((f) => isPerson(f.payer) && byId.has(f.law) &&
    !old.has(`fined ${f.law}`) && !used.has(f.payer) && f.paid > 0);
  for (const f of fines) { const k = `${f.payer} ${f.law}`, s = sums.get(k) ?? { f, sum: 0 }; s.sum += f.paid; sums.set(k, s); }
  const best = [...sums.values()].sort((a, b) => b.sum / 12 + known(b.f.payer) - a.sum / 12 - known(a.f.payer) || a.f.id - b.f.id)[0];
    if (!best) return;
  const { f } = best, law = byId.get(f.law), e = { ...f, who: f.payer }, { x, at } = moment(log, law, days, e, FINED);
  const did = tell(x, 'card.did', finedLines(x), [f]);
  const who = tell(x, 'card.who', [line('{who}', { who: x.c.introduce(e.who) })], [f]);
  if (did && who) add('payer', { act: 'fined', law, change: null, dodge: `fined ${law.id}` }, e, x, { who, did, up: null },
    { at, set: { legal: false } });
}

// ---- Sunday ---------------------------------------------------------------------------------------------------------------
/** What you wrote, what you got, who did best out of it, and whose opinion of you changed most. history: the weeks before this one. */
export function sunday(week, history = []) {
  const { days, book } = week, log = createLog([...history.map((w) => w.log), week.log]), plain = hungry(log, days);
  const wrote = log.list('LAW', { d: days[0] }).filter(typedNow).at(-1)?.typed ?? null;
  return { wrote, got: plain ? famine(log, days, book) : gotOf(log, week, days), best: plain ? null : bestOf(log, week, days),
    person: moved(log, week, days), plain };
}
/** What an older law did is not what this week's words did, so the line begins with that law. */
const named = (x, law, lines) => lines.flatMap((l) => (law?.end ? [{ ...l, frame: `The old law ended. ${l.frame}` }]
  : [{ ...l, fills: { ...l.fills, law: x.c.typed() }, frame: `“{law}” still stands. ${l.frame}` },
    { ...l, frame: `An older law still stands. ${l.frame}` }]));
const nobody = (law, d) => ({ id: 0, k: 'WHY', who: -1, act: '', good: null, law, d, s: 0 });
function famine(log, days, book) {
  const law = foodLaw(book), x = scene(log, law ?? null, days, nobody(law?.id ?? null, days[0])), row = log.list('SUPPER', { d: days,
    ate: 0 })[0];
  const n = x.people('SUPPER', { ate: 0 }, 'who'), l = line('{n} went without supper at least once this week.', { n }, [], [row]);
  // what this week's words did is said first, and not that the one came of the other
  for (const id of sealedOf(log, days)) { const mine = book.find((b) => b.id === id), f = log.list('FINE', { d: days, law: id })[0];
    const y = mine && f && scene(log, mine, days, f), both = y && tell(y, 'sunday.got', [besideHunger(y, n)], [f, row]);
    if (both) return both; }
  return tell(x, 'sunday.got', [...(law && !sealedOf(log, days).has(law.id) ? named(x, law, [l]) : []), l]);
}
function gotOf(log, week, days) {
  const book = new Map(week.book.map((l) => [l.id, l])), groups = groupsOf(log, week.book, days, new Set());
  const first = groups.find((g) => g.own && week.stops?.some((s) => s.dodge === g.dodge))?.dodge;      // the best of those on a card
  const worth = (g) => (g.own ? 1000 : 0) + (g.own && g.dodge === first && !plainDeed(g) ? 200 : 0) + g.score;
  const stopOf = (e, g) => week.stops?.find((s) => s.who === e.who && s.dodge === g.dodge && s.kind !== 'spread');
  const cast = (e, g) => (stopOf(e, g) ? 1 : 0), shops = (e, g) => stopOf(e,
    g)?.card.did.refs.map((f) => log.get(f)?.firm).filter(Number.isInteger) ?? [];
  let alone = null;
  // where people spent their afternoon is not what anybody got from an older law
  for (const g of groups.filter((o) => o.own || !plainDeed(o)).sort((a, b) => worth(b) - worth(a)).slice(0, 14)) {
    if ((!g.own || plainDeed(g)) && alone) return alone;
      // what one person did is news only when nobody did anything else
    for (const e of [...g.list].sort((a, b) => cast(b, g) - cast(a, g)).slice(0, 4)) {
      const x = scene(log, g.law, days, e); x.shops = shops(e, g); const lines = g.deed.got(x).filter(Boolean);
      const made = tell(x, 'sunday.got', g.own ? lines : named(x, book.get(g.law.id), lines), g.list.slice(0, 12)); if (!made) continue;
      if (!g.own || !made.text.startsWith('One person')) return made;
      alone ??= made; break; } }
  if (alone) return alone;
  const x = scene(log, null, days, nobody(null, days[0])), purse = log.list('TREASURY',
    { d: days }).filter((t) => t.balance !== undefined);
  const fines = x.q('FINE', { paid: [0.01, 1e9] });
  const visits = x.q('INSPECT', {}, 'distinct', 'home'), failed = x.q('INSPECT', { passed: false });
  // fines under one old law are that law's doing, and the line says so
  const rows = log.list('FINE', { d: days }).filter((f) => f.paid > 0), one = new Set(rows.map((f) => f.law)).size === 1 && rows[0].law;
  if (rows.length > 1 && book.has(one)) { const y = scene(log, book.get(one), days, nobody(one, days[0])), n = y.q('FINE', { law: one,
    paid: [0.01, 1e9] }), made = tell(y, 'sunday.got', named(y, book.get(one), [line('{n} were paid, {sum} in all.',
    { n: y.c.count(n, { unit: 'fine' }), sum: y.coins('FINE', { law: one }, 'paid') }, [], rows.slice(0, 12))])); if (made) return made; }
  return tell(x, 'sunday.got', [
    line('{n} were paid, {sum} in all.', { n: x.c.count(fines, { unit: 'fine' }), sum: x.coins('FINE', {}, 'paid') },
      [x.c.is(fines, '>=', 2)], log.list('FINE', { d: days }).slice(0, 12)),
    line('The inspector called at {n}. Everybody passed.', { n: x.c.count(visits, { unit: 'house' }) }, [x.c.is(visits, '>=', 2),
      x.c.is(failed, '==', 0)], log.list('INSPECT', { d: days }).slice(0, 12)),
    purse.length > 1 && line('The chest held {a} on Monday morning and {b} on Sunday morning.', { a: x.c.money(purse[0], 'balance'),
      b: x.c.money(purse.at(-1), 'balance') }, [], [purse.at(-1), purse[0]])]);
}
/** Whoever did best out of the book: by this week's law, by the one it ended, by their own reckoning, or behind a counter. */
function bestOf(log, week, days) {
  const book = new Map(week.book.map((l) => [l.id, l])), fresh = new Set(log.list('LAW', { d: days }).map((e) => e.law));
  const rows = log.list('LEDGER', { d: days }).filter((e) => book.has(e.law)), lines = [];
  const top = (list, of) => list.sort((a, b) => b[of] + known(b.who) - a[of] - known(a.who) || a.id - b.id)[0];
  const add = (e, make) => e && lines.push([e, make]);
  const paid = (of, start, end) => (x, e) => {
    const own = { who: e.who, law: e.law, d: [0, days[1]] }, f = { who: x.c.introduce(e.who), sum: x.c.money(e, of) };
    const k = of === 'sum' && x.kind && inKind(x, { who: e.who, law: e.law });
    if (x.kind) return [k && line(`{who}. The town gave ${x.p.him} {lot}.`, { who: f.who, lot: k.lot }, [k.some, k.all], [e])];
    return [line(`{who}. ${start} ${x.p.him} {sum} for {good}${end}.`, { ...f, good: x.c.good(x.q('CLAIM', own, 'last', 'good')) },
      [x.c.is(x.q('CLAIM', own, 'distinct', 'good'), '==', 1)], [e]), line(`{who}. ${start} ${x.p.him} {sum}${end}.`, f, [], [e])]; };
  const town = paid('sum', 'The town paid', ''), old = paid('total', 'The old law paid', ' before it ended');
  add(top(rows.filter((e) => fresh.has(e.law) && e.sum >= 1), 'sum'), town);
  add(top(rows.filter((e) => fresh.has(e.law) && e.sum === 0 && e.total >= 2), 'total'), old);
  const cast = new Set((week.stops ?? []).map((s) => s.who)), before = { source: 'takings', d: [days[0] - 7, days[0] - 1] };
  add(top(rows.filter((e) => cast.has(e.who) && e.sum >= 16), 'sum'), town);
  for (const s of (week.stops ?? []).filter((t) => t.card.up && t.kind !== 'spread'))
    add(log.list('WHY', { d: days, who: s.who, law: s.law }).find((w) => w.gain <= DREAM &&
      w.gain * ({ day: 7, week: 1 }[w.per] ?? 0) >= 20),
      (x, e) => [line(`{who}: {sum} ${e.per === 'day' ? 'a day' : 'a week'}, by ${x.p.his} own sums.`, { who: x.c.introduce(e.who),
      sum: x.c.money(e, 'gain') }, [], [e])]);
  add(top(rows.filter((e) => e.sum >= 4), 'sum'), town);
  const tills = new Map();
  for (const e of log.list('INCOME', { d: days, source: 'takings' })) if (isPerson(e.who))
    tills.set(e.who, { ...e, sum: (tills.get(e.who)?.sum ?? 0) + e.sum });
  const till = (e, where) => ({ k: 'INCOME', where: { who: e.who, source: 'takings', d: days, ...where }, get: 'sum', of: 'sum' });
  // read once: a question for each till takes a tenth of a second on a phone
  const last = new Map(); for (const e of log.list('INCOME', before)) last.set(e.who, (last.get(e.who) ?? 0) + e.sum);
  const grown = [...tills.values()].map((e) => ({ ...e, more: e.sum - (last.get(e.who) ?? 0) }));
  const traded = (e) => (last.get(e.who) ?? 0) >= 2;
  add(top(grown.filter((e) => e.more >= 20 && traded(e)), 'more'),
    (x, e) => [line('{who}. Took in {sum}, against {old} the week before.', { who: x.c.introduce(e.who), sum: x.c.money(till(e)),
    old: x.c.money(till(e, before)) }, [], [e])]);
  add(top(grown, 'sum'), (x, e) => [line('{who}. Took in {sum} this week.', { who: x.c.introduce(e.who), sum: x.c.money(till(e)) }, [],
    [e])]);
  for (const [e, make] of lines) {
    const x = scene(log, book.get(e.law) ?? null, days, e), made = tell(x, 'sunday.best', make(x, e)); if (made) return made; }
  return null;
}
/** Why somebody thinks better or worse of you, where one record gives a reason that a person would give. */
const REASON = {
  fined: (x, he) => { const f = x.first('FINE', { payer: x.who }); if (!f) return null;
    const own = { payer: x.who };
    return x.c.ask(x.q('FINE', own, 'sum', 'paid')) > 0 ?
      [`${he} paid {sum} in fines.`, { sum: x.coins('FINE', own, 'paid') }, f] :
      [`${he} was fined {n}, and paid nothing.`, { n: x.c.times(x.q('FINE', own)) }, f]; },
  punished: (x, he) => { const s = x.first('SENTENCE', { who: x.who });
    return s && BORNE[s.kind] && [`${he} ${BORNE[s.kind][0]}.`, {}, s]; },
  taxed: (x, he) => { const t = x.first('TAX', { who: x.who }); return t && [`${he} paid {sum} in tax.`,
    { sum: x.coins('TAX', { who: x.who }, 'sum') }, t]; },
  'paid by the town': (x, he) => { const l = x.first('CLAIM', { who: x.who }); return l &&
    !x.first('GIFT', { from: -1, to: x.who }) && [`The town paid ${x.p.him} {sum}.`,
    { sum: x.coins('CLAIM', { who: x.who }, 'paid') }, l]; },
  hunger: (x, he) => { const s = x.first('SUPPER', { who: x.who, ate: 0 }), n = x.q('SUPPER', { who: x.who, ate: 0 });
    return s && [`${he} went without supper on {when}.`, { when: x.c.ask(n) > 1 ? x.c.count(n, { unit: 'night' }) : x.c.day(s, 'd') },
      s]; },
  'sleepless nights': (x, he) => { const s = x.first('WOKEN', { who: x.who }); return s && [`${he} was woken {n}.`,
    { n: x.c.times(x.q('WOKEN', { who: x.who })) }, s]; },
  'lost work': (x, he) => [`${he} lost ${x.p.his} job.`, {}, null], eviction: (x, he) => [`${he} was turned out of ${x.p.his} house.`,
    {}, null], 'no roof': (x, he) => [`${he} has no house.`, {}, null],
  'false reports': (x, he) => [`Somebody reported ${x.p.him}, and it was not true.`, {}, null], 'short pay': (x,
    he) => [`${he} was paid short.`, {}, null],
  rent: (x, he) => { const r = x.first('RENT', { payer: x.who }); return r && [`${he} paid {sum} in rent.`,
    { sum: x.c.money(r, 'paid') }, r]; } };
function moved(log, week, days) {
  const cards = new Set((week.stops ?? []).map((s) => s.who)), rows = log.list('TRUST',
    { d: days[1] }).filter((e) => e.new !== undefined && isPerson(e.who) && Math.abs(e.new - e.old) >= 2);
  const size = (e) => Math.abs(e.new - e.old) + known(e.who) + (cards.has(e.who) ? 3 : 0);
  let dumb = null;
  for (const e of rows.sort((a, b) => size(b) - size(a) || a.id - b.id).slice(0, 12)) {
    const x = scene(log, null, days, { ...nobody(null, days[0]), who: e.who }), less = e.new < e.old, sums = new Map();
    for (const t of log.list('TRUST', { d: days, who: e.who })) if (t.delta) sums.set(t.why, (sums.get(t.why) ?? 0) + t.delta);
    const why = [...sums].filter(([k, v]) => v < 0 === less && REASON[k]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0];
    const r = why && REASON[why](x, x.p.he.charAt(0).toUpperCase() + x.p.he.slice(1)); if (!r) { dumb ??= [x, less, e]; continue; }
    const made = opinion(x, less, e, ` ${r[0]}`, r[1], [x.first('TRUST', { who: e.who, why }), r[2], e]); if (made) return made; }
  return dumb && opinion(...dumb, '', {}, [dumb[2]]);
}
const opinion = (x, less, e, why, fills, refs) => tell(x, 'sunday.person',
  [line(`{who}, thinks ${less ? 'less' : 'better'} of you than on Monday.${why}`, { who: x.c.introduce(e.who), ...fills },
  [x.c.is({ k: 'TRUST', where: { id: e.id }, get: 'count' }, '==', 1)], refs.filter(Boolean))]);
