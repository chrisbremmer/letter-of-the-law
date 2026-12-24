// Sunday's post: what is going wrong, whom it hurts and which law is behind it, while there is still a Monday to mend it.
// Called by sim/term.js when a week is over and the term goes on. Ottilie writes her own letters (sim/schemes.js).
// Every letter is a claim proved by the log (story/claims.js). None says what a law will do: they report, and quote the rules of the game.
import { CAST } from '../data/roster.js';
import { binder, fill } from '../story/claims.js';

const BIG = 1e9, CLERK = 'Mr Tench, clerk', PEOPLE = [0, 202];
const q = (k, where, get = 'count', of) => (of === undefined ? { k, where, get } : { k, where, get, of });
const minus = (a, b) => ({ get: 'minus', a, b }), plus = (a, b) => ({ get: 'plus', a, b }), over = (a, b) => ({ get: 'over', a, b });
/** The rules of the game, in Mr Tench's words, wherever the next Sunday could be the last. */
const RULE = { purse: ' If it still owes on Sunday, the term ends.', bread: ' If it is so again on a Sunday, the term ends.',
  trust: ' Below twenty-five on Sunday as well, and they walk you to the boat.',
  last: ' On the last Sunday the Crown wants the chest at nothing or better.',
  sacks: ' On the last Sunday the Crown counts the sacks, and wants bread for two days.',
    faces: ' On the last Sunday the Crown wants forty.' };

/** The words of a law as they stood that week: a law that was amended is quoted by its new ones. No text if they are too long to quote. */
export function wordsThen(c, id, days) {
  const words = { k: 'LAW', where: { law: id, op: ['start', 'amend'], d: [0, days[1]] }, get: 'last', of: 'newText' };
  const f = fill('law', c.ask(words), words); return f.text?.endsWith('…') ? { ...f, text: null } : f;
}

/** The words that come with a loan, and with a ship from the Crown. kind: 'loan' | 'ship'. id: of its record. */
export function gift(log, days, { kind, id }) {
  const c = binder(log, { days }), e = log.get(`E${id}`), once = ' I do this once.';
  const say = (from, frame, fills) => {
    const x = c.make(`letter.${kind}`, { fills, when: [], refs: [e], people: Number.isInteger(from) ? [from] : [] }, frame);
    return x && { kind, from, text: x.text, claim: x }; };
  if (kind === 'ship') return say(CLERK,
    'A ship has brought {n} from the Crown. The town store will hand them out. There will not be a second ship.',
    { n: c.count(e, 'brought', { good: 'bread' }) });
  const sum = c.money(e, 'sum'), lent = 'I have lent the town {sum}.';
  if (!e.law) return say(CAST.DORCAS, `${lent} I shall call for the interest every Monday.${once}`, { sum });
  return say(CAST.DORCAS, `${lent} In return, landlords need not keep “{law}”.${once}`, { sum, law: wordsThen(c, e.law, days) }) ??
    say(CAST.DORCAS, `${lent} In return, there is one law that landlords need not keep.${once}`, { sum });
}

/**
 * At most two warnings, the gravest first, and never two about one counter.
 *   now, was   the counters of this Sunday and of the Monday before.   left: weeks still to come.   famine: a tenth of the town is hungry
 *   lent       the chest was found empty and has just been filled.     asker: whose petition was left without a word, or null
 * Returns [{ kind, from, text, claim, counter, law }]: law is the one to look at, if the log can name one.
 */
export function warningsOf({ log, days, book, now, was, left, famine, lent, asker }) {
  const x = desk(log, days, book); x.end = left > 0;
  supper(x, now, was, famine); chest(x, now, was, left, lent);
  // Whoever was not heard comes before whoever cannot sleep: that is the one thing only the reader could have done.
  if (asker === null || now.trust < 25 || !unheard(x, asker, now)) tempers(x, now, was, left);
  return x.out.sort((a, b) => b.grave - a.grave).slice(0, 2).map((y) => y.letter);
}

/** What the writers of letters share: the week, the binder, and the laws that can still be struck out. */
function desk(log, days, book) {
  const c = binder(log, { days }), week = { d: days }, out = [], live = book.filter((l) => !l.end && !l.asleep && l.via !== 'crown');
  const has = (id) => live.some((l) => l.id === id);
  /** The first of these lines that is true and short enough: [frame, fills, when, refs]. Says whether one was written. */
  function write(counter, from, grave, law, lines) {
    for (const [frame, fills, when, refs] of lines) {
      const claim = c.make('letter.warning', { fills, when, refs: refs.slice(0, 12), people: Number.isInteger(from) ? [from] : [] }, frame);
      if (!claim) continue;
      out.push({ grave, counter, letter: { kind: 'warning', from, text: claim.text, claim, counter, law } }); return true; }
    return false;
  }
  /** What a law took from somebody in taxes and fines: as a sum to print, and as records. */
  const took = (law, who) => plus(q('TAX', { ...week, law, who }, 'sum', 'sum'), q('FINE', { ...week, law, payer: who }, 'sum', 'paid'));
  const takings = (law, who) => [...log.list('TAX', { ...week, law, who }), ...log.list('FINE', { ...week, law, payer: who })];
  /** Which law took most from this person. */
  function taker(who) {
    const sums = new Map(), add = (e, n) => { if (has(e.law)) sums.set(e.law, (sums.get(e.law) ?? 0) + n); };
    for (const e of log.list('TAX', { ...week, who })) add(e, e.sum);
    for (const e of log.list('FINE', { ...week, payer: who })) add(e, e.paid);
    return [...sums].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
  }
  return { log, days, c, week, out, has, write, took, takings, taker, quoted: (id) => wordsThen(c, id, days), mon: days[0], sun: days[1] };
}

// ---- bread --------------------------------------------------------------------------------------------------------------------
function supper(x, now, was, famine) {
  const { log, c, sun, week, write } = x, unfed = log.list('SUPPER', { d: sun, ate: 0 }).filter((e) => e.who <= PEOPLE[1]);
  const long = unfed.filter((e) => e.nights >= 2);
  if (long.length < 5 && unfed.length <= 10 && !famine) {
    if (now.bread >= 3 || now.bread >= was.bread) return;
    const loaves = (of) => q('LARDER', { ...week, food: 'bread' }, 'sum', of), print = (n) => c.count(n, { good: 'bread' });
    const refs = log.list('LARDER', { ...week, food: 'bread' }), ate = loaves('eaten'), made = loaves('made');
    write('bread', CAST.ODO, now.bread < 2 ? 50 : 25, null, [
      [`This week the town ate {ate}. We baked {made}.${RULE.sacks}`, { ate: print(ate), made: print(made) }, [c.is(minus(ate, made), '>',
        0)], refs],
      [`This week we baked {made}.${RULE.sacks}`, { made: print(made) }, [c.is(made, '>', 0)], refs]]);
    return; }
  // the hungriest, and one of the twelve if there is a choice
  const one = unfed.sort((a, b) => b.nights - a.nights || (b.who < 12) - (a.who < 12) || a.who - b.who)[0]; if (!one) return;
  const all = { d: sun, ate: 0 }, law = x.taker(one.who), fills = { count: c.count(q('SUPPER', all), { unit: 'person', speech: true }) };
  if (one.nights > 1) fills.nights = c.count(one, 'nights', { unit: 'night', speech: true });
  const first = one.nights > 1 ? 'I have had no supper for {nights}. Last night {count} here went without.'
    : 'Last night {count} here went without supper. I was one.', end = famine && x.end ? RULE.bread : '', when = [c.is(q('SUPPER', all),
      '>', 1)];
  const lines = [[`${first}${end}`, fills, when, unfed]];
  if (law) { const sum = x.took(law, one.who);
    lines.unshift([`${first} “{law}” has taken {sum} from me this week.${end}`, { ...fills, law: x.quoted(law), sum: c.money(sum,
      { speech: true }) },
      [...when, c.is(sum, '>=', 1)], [...x.takings(law, one.who), ...unfed]]); }
  write('bread', one.who, famine ? 100 : 60 + Math.min(30, long.length), law, lines);
}

// ---- the chest ----------------------------------------------------------------------------------------------------------------
function chest(x, now, was, left, lent) {
  const lost = was.purse - now.purse; if (now.purse >= 0 && !(lost > 0 && now.purse < lost * 1.5 && now.purse < 700)) return;
  const { log, c, week, has } = x, open = q('TREASURY', { d: x.mon, balance: [-BIG, BIG] }, 'first', 'balance');
  const flow = q('TREASURY', week, 'sum', 'sum'), end = plus(open, flow), neg = (n) => minus(n, plus(n, n)), spent = { ...week,
    sum: [-BIG, 0] };
  const by = new Map(); for (const e of log.list('TREASURY', spent)) if (e.law && has(e.law)) by.set(e.law, (by.get(e.law) ?? 0) + e.sum);
  const law = [...by].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
  const most = (where) => log.list('TREASURY', where).sort((a, b) => a.sum - b.sum || a.id - b.id);
  let state = 'The chest held {before} on Monday. It holds {after}.', fills = { before: c.money(open), after: c.money(end) },
    when = [c.is(end, '>=', 0),
    c.is(flow, '<', 0)], rule = left === 1 ? RULE.last : '';
  if (lent) [state, fills, when, rule] = ['The chest held {before} on Monday. By Sunday it was empty.', { before: c.money(open) },
    [c.is(q('LOAN', week), '==', 1)], ''];
  else if (now.purse < 0) [state, fills, when, rule] = ['The town owes {owes}.', { owes: c.money(neg(end)) }, [c.is(end, '<', 0)], left ?
    RULE.purse : ''];
  const all = neg(q('TREASURY', spent, 'sum', 'sum')), lines = [[`${state} {cost} went out this week.${rule}`, { ...fills,
    cost: c.money(all) }, when, most(spent)]];
  if (law) { const cost = neg(q('TREASURY', { ...spent, law }, 'sum', 'sum'));
    // what ends it is said as well: the reader may not have written that law, and may not know that it can be struck out
    const line = (way) => [`${state} “{law}” paid out {cost} this week.${way}${rule}`, { ...fills, law: x.quoted(law),
      cost: c.money(cost) }, [...when, c.is(cost, '>=', 20)], most({ ...spent, law })];
    lines.unshift(...(left ? [line(' It pays until you strike it out.')] : []), line('')); }
  x.write('purse', CLERK, now.purse < 0 ? 90 : 40, law, lines);
}

// ---- tempers ------------------------------------------------------------------------------------------------------------------
function unheard({ log, c, mon, write }, who, now) {
  const asked = { d: mon, who };
  return write('trust', who, 30, null,
    [[`On {day} I asked for a law, and none was written. I am still asking.${now.trust < 44 ? RULE.faces : ''}`,
    { day: c.day(q('PETITION', asked, 'first', 'd')) }, [c.is(q('PETITION', asked), '>', 0)], log.list('PETITION', asked)]]);
}
/** One line for each reason to think less of a magistrate, by the TRUST record's `why`: (x, law) -> [from, line] or null. */
const GRIEVANCE = {
  fined({ log, c, week, quoted }, law) {
    const all = log.list('FINE', { ...week, law, who: PEOPLE }), e = known(all, 'who'), n = q('FINE', { ...week, law }, 'distinct', 'who');
    return law && e && [e.who, ['I was fined {sum} under “{law}”. {count} were fined this week.', { sum: c.money(e, 'sum'),
      law: quoted(law),
      count: c.count(n, { unit: 'person', speech: true }) }, [c.is(n, '>', 1)], [e, ...all]]];
  },
  taxed({ log, c, week, quoted, took, takings }, law) {
    const who = known(log.list('TAX', { ...week, law, who: PEOPLE }), 'who')?.who; if (!law || who === undefined) return null;
    return [who, ['“{law}” has had {sum} from me this week.', { law: quoted(law), sum: c.money(took(law, who)) }, [c.is(took(law, who),
      '>', 0)],
      takings(law, who)]];
  },
  'sleepless nights'({ log, c, week }) {
    const all = log.list('WOKEN', { ...week, who: PEOPLE }), nights = new Map(); for (const e of all) nights.set(e.who,
      (nights.get(e.who) ?? 0) + 1);
    const [who, n] = [...nights].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [], others = q('WOKEN', week, 'distinct', 'who');
    return n > 1 && [who, ['Something woke me {n} this week. {count} here can say the same of one night or more.', { n: c.times(q('WOKEN',
      { ...week, who })),
      count: c.count(others, { unit: 'person', speech: true }) }, [c.is(others, '>', 2)], all.filter((e) => e.who === who)]];
  },
  vermin({ log, c, week }) {
    const beast = ['rat', 'goose'].map((good) => log.list('LOOSE', { ...week, good, when: 'dawn' })).sort((a,
      b) => (b.at(-1)?.n ?? 0) - (a.at(-1)?.n ?? 0))[0];
    const e = beast.at(-1), first = beast[0], n = (y) => q('LOOSE', { id: y.id }, 'first', 'n'); if (!(e?.n > 100)) return null;
    return [CAST.LUSK, ['There are {n} in the streets. On Monday there were {before}.', { n: c.count(e, 'n', { good: e.good }),
      before: c.count(first, 'n') },
      [c.is(minus(n(e), n(first)), '>', 0)], [e, first]]];
  },
  'cleverer neighbours'({ log, c, week, quoted }, law) {
    const round = { ...week, law, change: null }, n = q('WHY', round, 'distinct', 'who'), all = log.list('WHY', round), he = CAST.HECTOR;
    return law && all.length > 1 && [he, ['I have kept “{law}” to the letter. {count} found a way round it this week.',
      { law: quoted(law),
      count: c.count(n, { unit: 'person', speech: true }) }, [c.is(n, '>', 1), c.is(q('WHY', { ...round, who: he }), '==', 0),
      c.is(q('OFFENCE', { ...week, law, who: he }), '==', 0)], all]];
  },
};
GRIEVANCE['fined friends'] = GRIEVANCE.fined;
/** Somebody it happened to, one of the twelve if there is one. */
const known = (list, of) => [...list].sort((a, b) => (b[of] < 12) - (a[of] < 12) || a[of] - b[of])[0];

function tempers(x, now, was, left) {
  const fell = was.trust - now.trust, low = now.trust < 25; if (!low && fell <= 5 && !(now.trust < 50 && fell > 2) && !(left <= 1 &&
    now.trust < 42)) return;
  const rule = low && left ? RULE.trust : now.trust < 44 ? RULE.faces : '', grave = low ? 80 : 20 + Math.min(20, fell * 2) +
    (now.trust < 40 ? 15 : 0);
  const { log, c, sun, week, has } = x, why = new Map();
  for (const e of log.list('TRUST', week)) if (e.delta < 0 && GRIEVANCE[e.why]) { const k = `${e.why}|${e.law ?? ''}`; why.set(k,
    (why.get(k) ?? 0) + e.delta); }
  for (const [key] of [...why].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 4)) {
    const [reason, id] = key.split('|'), law = has(id) ? id : null, made = GRIEVANCE[reason](x, law); if (!made) continue;
    const [from, [frame, ...rest]] = made; if (x.write('trust', from, grave, law, [[frame + rule, ...rest]])) return; }
  const faces = { d: sun, new: [0, 100] }, mean = over(q('TRUST', faces, 'sum', 'new'), q('TRUST', faces));
  if (now.trust < 44) x.write('trust', CLERK, grave, null, [[`The town’s trust in you stands at {trust}.${rule}`,
    { trust: c.trust(mean) },
    [c.is(mean, '>=', 0)], log.list('TRUST', faces)]]);
}
