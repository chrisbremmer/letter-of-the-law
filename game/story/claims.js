// Claims: sentences that carry their own proof (CONTRACTS 8). A claim holds a query for every figure in it; check() asks them all again.
// Made by story/, sim/term.js and the binders; shown by ui/, which prints no bare figure; rows() is what a tapped claim opens.
// Runs in the worker, on the page and in Node. log.ask() is the only source of figures here.
import {
  goodName, goods, hour, isPerson, money, moneyShort, nameOf, number, place, print, quote, single, spell, street, trust, weekday,
} from './text.js';

// ---- frames: the fixed words of a line, with {slots} ----------------------------------------------------------------
const FRAMES = new Map(), MOST = new Map(Object.entries({ card: [12], cause: [12], sunday: [25] }));      // most words, VOICE.md
/**
 * Fixed words by line id: { 'card.did': 'Let {n} go at daybreak.' }, or LINES of story/lines.js as it stands, which brings its limits.
 * A headline and the line below it are one frame, with a line break between them.
 */
export function addFrames(lines) {
  for (const [id, x] of Object.entries(lines)) {
    FRAMES.set(id, typeof x === 'string' ? x : x.sub ? `${x.text}\n${x.sub}` : x.text);
    if (x.most) MOST.set(id, [x.most.text, x.most.sub]); }
}
export const frameOf = (id) => FRAMES.get(id) ?? null;

/** One slot of a line. value is what the query answered; form is how to print it (story/text.js), kept for check(). */
export function fill(as, value, q, form = {}) {
  const f = { text: print(as, value, form), as, value, q };
  if (Object.keys(form).length) f.form = form;
  return f;
}
const SLOT = /\{(\w+)\}/g;
// A slot that opens a sentence takes a capital, and a number there is spelled out, so the same fill can print two ways in one line.
const opens = (before) => /(^|[.!?\n]["”’)]*\s*)["“‘(]*$/.test(before);
const printed = (f, open) => print(f.as, f.value, open ? { ...f.form, open: true } : f.form) ?? '';
// A good behind a number is a thing to count: "ten loaves", "one loaf", "no loaves", never "ten bread". So where a frame says
// "{count} {item}", each of the two is printed to suit the other, and "two {item}" or "a {item}" in the fixed words does the same.
const bare = (f) => f?.as === 'count' && !f.form?.unit && !f.form?.good;
const BEFORE = /\{(\w+)\} $/, AFTER = /^ \{(\w+)\}/;
const FIXED = /(?:^|[^\p{L}\p{N}])(an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) $/iu;
function suited(f, frame, at, end, fills) {
  if (f.as === 'good') {
    const before = frame.slice(0, at), n = fills[BEFORE.exec(before)?.[1]], word = FIXED.exec(before)?.[1].toLowerCase();
    if (!bare(n) && !word) return f;
    const one = word ? /^(an?|one)$/.test(word) : single(n.value);
    return { ...f, form: { ...f.form, a: false, one, many: !one } }; }
  return bare(f) && fills[AFTER.exec(frame.slice(end))?.[1]]?.as === 'good' ? { ...f, form: { ...f.form, noun: true } } : f;
}
/** Every place where a frame uses a slot, with what is printed there. */
const places = (frame, fills) => [...frame.matchAll(SLOT)].filter((m) => fills[m[1]]).map((m) => {
  const f = fills[m[1]], open = opens(frame.slice(0, m.index)), g = suited(f, frame, m.index, m.index + m[0].length, fills);
  return { slot: m[1], open, changed: open || g !== f, text: printed(g, open) }; });
function render(frame, fills) {
  const say = places(frame, fills); return frame.replace(SLOT, (all, slot) => (fills[slot] ? say.shift().text : all)); }
/** Those whom the fills name. */
const PERSON = new Set(['name', 'first', 'role', 'introduce']);
const named = (fills) => Object.values(fills).filter((f) => f && PERSON.has(f.as) && isPerson(f.value)).map((f) => f.value);

/**
 * when: [{ q, op, value }]. refs: event ids, refs or whole records, the most telling first. frame: only for lines not given to addFrames().
 * people: ids of those involved whom no slot names, such as a petitioner. Whoever is named is added here.
 * The claim keeps its frame, so it can be checked on either thread.
 */
export function claim(lineId, fills, when = [], refs = [], frame = frameOf(lineId), people = []) {
  const used = { ...fills };
  if (frame) for (const { slot, changed, text } of places(frame, fills)) if (changed) used[slot] = { ...fills[slot], text };
  const text = frame ? render(frame, used) : Object.values(used).map((f) => f.text).join(' ');
  const links = refs.map((r) => (typeof r === 'number' ? `E${r}` : typeof r === 'object' ? r.ref ?? `E${r.id}` : r));
  const all = [...new Set([...named(fills), ...people])];
  return { line: lineId, text, fills: used, when, refs: links, ...(frame && { frame }), ...(all.length && { people: all }) };
}

// ---- checking -------------------------------------------------------------------------------------------------------
/** has: for a field that holds a list, such as LAW's `do`. */
const COMPARE = { has: (a, b) => Array.isArray(a) && a.includes(b),
  '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b };
const close = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a)));
/** Nothing recorded is not zero: a comparison with it is false, except for "is not". */
const holds = ({ q, op, value }, log) => { const got = log.ask(q);
  return op === '==' || op === '=' ? close(got, value) : op === '!=' ? !close(got, value) : got !== null && !!COMPARE[op]?.(got, value); };
/** A static fact is asked by id, and answered with a name: there the id is the value. */
const answers = ({ q, value }, log) => {
  if (!q) return false;
  const got = log.ask(q);
  if (q.get === 'person' && q.of === 'age') return got !== null && close(got, value);
  if (q.get === 'person') return q.where.who === value && (got !== null || value < 0 || value > 226);
  if (q.get === 'place') return q.where.spot === value && got !== null;
  return got !== null && close(got, value); };

const wordsIn = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
/** Why a line is too long to print, or null. Too long means dropped, never cut. */
export function tooLong({ line, text }) {
  const most = MOST.get(line) ?? MOST.get(line.split('.')[0]); if (!most) return null;
  const over = text.split('\n').findIndex((part, i) => wordsIn(part) > (most[i] ?? most.at(-1)));
  return over < 0 ? null : `${wordsIn(text.split('\n')[over])} words, and ${most[over] ?? most.at(-1)} is the limit`;
}
const NUMBERS = new Set(`dozen dozens hundred hundreds thousand thousands million half twice thrice double both pair couple
${Array.from({ length: 20 }, (_, i) => spell(i)).join(' ')} twenty thirty forty fifty sixty seventy eighty ninety`.split(/\s+/));
/** Live Claude's words: outside the fills there may be no digit, no number word, and no name that the facts do not hold. */
function strayWords(frame, fills) {
  const known = new Set(Object.values(fills).flatMap((f) => (f.text ?? '').split(/[^\p{L}]+/u))), bad = [];
  for (const m of frame.replace(SLOT, (s) => '\u0001'.repeat(s.length)).matchAll(/\p{L}[\p{L}’']*/gu)) {
    const w = m[0].replace(/[’']s$/, '');
    if (NUMBERS.has(w.toLowerCase())) bad.push(`"${w}" is a number without a source`);
    else if (/^\p{Lu}/u.test(w) && w !== 'I' && !known.has(w) && !opens(frame.slice(0, m.index)))
      bad.push(`"${w}" is a name without a source`); }
  return bad;
}
/** Asks every query again, prints every fill again, and compares. bad says what is wrong, for the developer. */
export function check(c, log) {
  const bad = [], fills = Object.entries(c.fills), frame = c.frame, said = frame ? places(frame, c.fills) : [];
  for (const [slot, f] of fills) {
    const ways = said.filter((x) => x.slot === slot).map((x) => x.text); if (!ways.length) ways.push(printed(f), printed(f, true));
    if (!answers(f, log)) bad.push(`{${slot}} says ${f.value}, and the log says ${f.q ? log.ask(f.q) : 'nothing: it has no query'}`);
    if (!f.text || !ways.includes(f.text)) bad.push(`{${slot}} prints as "${ways[0]}", not "${f.text}"`);
    if (!c.text.toLowerCase().includes((f.text ?? '').toLowerCase())) bad.push(`{${slot}} is not in the text`); }
  for (const w of c.when) if (!holds(w, log)) bad.push(`not so: ${JSON.stringify(w.q)} ${w.op} ${w.value}, but ${log.ask(w.q)}`);
  if (!c.refs.length) bad.push('no refs');
  for (const r of c.refs) if (!log.get(r)) bad.push(`${r} is not in the log`);
  if (c.people) {
    for (const id of c.people) if (!isPerson(id)) bad.push(`${id} is in people, and is nobody`);
    for (const id of named(c.fills)) if (!c.people.includes(id)) bad.push(`${nameOf(id)} is named, and is not in people`); }
  if (frame) {
    if (render(frame, c.fills) !== c.text) bad.push('the text is not its frame with the fills put in');
    for (const m of frame.matchAll(SLOT)) if (!c.fills[m[1]]) bad.push(`{${m[1]}} is not filled`);
    if (/\d/.test(frame.replace(SLOT, ''))) bad.push('the fixed words hold a figure');
    if (c.line === 'live') bad.push(...strayWords(frame, c.fills));
  } else if (fills.reduce((s, [, f]) => s.replace(f.text ?? '', ''), c.text).match(/\d/)) bad.push('a figure outside the fills');
  const long = tooLong(c); if (long) bad.push(long);
  return { ok: !bad.length, bad };
}

// ---- binding: helpers that make fills and conditions from queries ---------------------------------------------------
/** Claims that were made and then failed their check. shell/hooks.js shows n as __stats.badClaims. */
export const failed = { n: 0, last: null };
const rowOf = (e) => (e.ref ? { week: Number(e.ref.split(':')[1]), id: e.id } : { id: e.id });
/**
 * The c that a binder gets. law: LawRecord or null. days: [from, to], the week the line is about. speech: spell all numbers out.
 * c.law is the record, with `good` (the first good it names, in the engine's word) and `kinds` (what its rules did that week: 'bounty',
 * 'ban'), read from the log. The book knows only how the law stands today, and is asked when the log does not say.
 * Every fill helper takes a query, or a record and one of its fields: c.money(e, 'paid'), c.count({ k, where, get }, { good: 'rat' }).
 */
export function binder(log, { law = null, days = null, speech = false } = {}) {
  const kinds = law && { k: 'LAW', where: { law: law.id, ...(days ? { d: [0, days[1]] } : {}) }, get: 'last', of: 'do' };
  const about = law && { ...law, good: law.laws.flatMap((l) => l.on.good ?? [])[0] ?? null,
    kinds: log.ask(kinds) ?? law.rules.map((r) => r.do) };
  const query = (from, of) => (from.k && from.id !== undefined && !from.get ? { k: from.k, where: rowOf(from), get: 'first', of } : from);
  const put = (as) => (from, a, b) => { const field = typeof a === 'string', q = query(from, a), form = (field ? b : a) ?? {};
    return fill(as, log.ask(q), q, speech ? { speech, ...form } : form); };
  /** People by id, by query, or by record and field. */
  const who = (as) => (from, a) => (typeof from === 'number'
    ? fill(as, from, { get: 'person', where: { who: from }, of: 'name' }) : put(as)(from, a));
  const all = (k, where) => log.list(k, where);
  const is = (q, op, value) => ({ q, op, value });
  const c = { log, law: about, week: days, all, is,
    /** A condition: the law was of this kind that week, by the log. c.does('bounty') */
    does: (kind) => is(kinds, 'has', kind),
    ask: (q) => log.ask(q), holds: (w) => holds(w, log), weekly: (e) => weekly(e, log),
    count: put('count'), times: put('times'), money: put('money'), hour: put('hour'), day: put('day'), weeks: put('weeks'),
    street: put('street'), place: put('place'), good: put('good'), trust: put('trust'), bread: put('bread'), purse: put('purse'),
    name: who('name'), first: who('first'), role: who('role'), introduce: who('introduce'),
    words: (q, form) => put('count')(q, { speech: true, ...form }),
    /** The player's words for a law. Over eight words cannot be printed, and the line falls away. */
    typed: (id = law.id) => {
      const q = typedQuery(log, id), f = fill('law', log.ask(q), q);
      return f.text?.endsWith('…') ? { ...f, text: null } : f; },
    /** Every record of a kind that fits, each turned into { fills, when, refs, people, score }. Those that are not true are left out. */
    each: (k, where, make) => all(k, where).map(make).filter((x) => x && (x.when ?? []).every((w) => holds(w, log))),
    /** A checked claim, or null when it cannot be said. frame as in claim(). */
    make(lineId, { fills = {}, when = [], refs = [], people = [] }, frame) {
      if (lineId === 'card.paid' && law && !reached(c, law, fills.n?.form?.unit === 'hour', fills.n?.value)) return null;
      if (Object.values(fills).some((f) => !f || f.text === null) || !when.every((w) => holds(w, log))) return null;
      const made = claim(lineId, fills, when, refs, frame, people); if (tooLong(made)) return null;
      const { ok, bad } = check(made, log); if (ok) return made;
      failed.n++; failed.last = { line: lineId, bad }; return null; } };
  return c;
}
/**
 * Could this law have cost a street that? Two runs of one week differ by chance as well, so the difference alone is no proof: a law about
 * buckets does not keep Cod Row awake. Sleep: the law speaks of hours, shops or noise, or it got people out of bed. Money: it moved half
 * as much itself, in fines, taxes and rewards, or it changed what twenty people did. One fine for walking on the right empties no street.
 */
const HOURS = new Set(['open', 'operate', 'work', 'sleep', 'idle', 'noise', 'attend']);
function reached({ week, ask }, law, sleep, lost = 0) {
  const own = (where) => ({ law: law.id, ...(week && { d: week }), ...where });
  const n = (k, where = {}) => ask({ k, where: own(where), get: 'count' }), sum = (k, of) => ask({ k, where: own(), get: 'sum', of });
  if (sleep) return law.laws.some((l) => l.when || l.on.verb.some((v) => HOURS.has(v))) || n('WHY', { instead: 'sleep' }) >= 10;
  return sum('FINE', 'paid') + sum('TAX', 'sum') + sum('CLAIM', 'paid') >= lost / 2 ||
    ask({ k: 'WHY', where: own(), get: 'distinct', of: 'who' }) >= 20;
}
/** The query for a law's first words. A law that was amended keeps them; the change has words of its own. */
function typedQuery(log, law) {
  const q = { k: 'LAW', where: { law, op: 'start' }, get: 'last', of: 'typed' };
  return log.ask(q) === null ? { get: 'law', where: { law }, of: 'text' } : q;
}

// ---- a gain as a week's worth ---------------------------------------------------------------------------------------
/** WHY says what its gain covers. A day is times seven, a unit or a block times what the log counts that week. "once" is no weekly sum. */
export function weekly(event, log) {
  const { who, law, good, gain, per, d } = event, monday = d - (d % 7), days = [monday, monday + 6];
  if (typeof gain !== 'number') return null;
  if (per === 'week' || per === 'day') return gain * (per === 'day' ? 7 : 1);
  if (per !== 'unit' && per !== 'block') return null;
  const get = per === 'unit' ? { get: 'sum', of: 'n' } : { get: 'count' }, thing = good ? { good } : {};
  const n = (law && log.ask({ k: 'CLAIM', where: { who, law, ...thing, d: days }, ...get }))
    || log.ask({ k: 'SALE', where: { seller: who, ...(good ? { made: good } : {}), d: days }, ...get });
  return n ? gain * n : null;
}

// ---- what a tapped claim shows --------------------------------------------------------------------------------------
// What was done, for every one of ACTIONS and the engine's own "instead" words. # is the good.
const DID = Object.fromEntries(`sleep:slept|idle:did nothing|work:worked|buy:bought #|sell:sold #|swap:swapped #|gift:gave # away
lend:lent # out|visit:went to the tavern|make:made #|gather:gathered #|breed:bred #|release:let # go|surrender:handed in #
export:shipped # out|steal:stole #|queue:queued for #|hide:hid #|relabel:sold # under another name|covert:sold # on the quiet
hoard:stored up #|resell:bought # to pass on|hire:took somebody on|dismiss:let somebody go|shift:changed the hours
relocate:moved the shop|split:made two shops of one|register:changed trade|rehouse:moved house|permit:bought a licence
report:reported somebody|caught:was caught|hungry:went hungry|home:stayed in|reopen:opened again|falseReport:made a false report
empty:found no # to buy|nightrun:moved # by night|front:put the shop in another name|circle:passed # back and forth
evict:turned somebody out|rough:slept outdoors|shelter:said nothing|quit:left a job|underpay:paid short|let:let a room
share:shared a house|import:brought # in|burnt:lost a home to fire|brawl:got into a brawl|vacate:shut a room|jail:was locked up
soup:was fed by the town|parcel:sent # in small loads|ruin:went out of business|passoff:passed # off as wild|proxy:had a friend hand in #|keep:kept #|stay:stayed|say nothing:said nothing
pay:paid the usual wage|open:kept the usual hours|attend:turned up|refrain:left it alone|custom:did it|light:lit a lamp
clean:cleaned up|repair:mended something|build:built something|dump:threw out rubbish|feed:fed the animals|wear:dressed for it
show:showed it|teach:taught somebody|beg:begged|gamble:gambled|insult:insulted somebody|gossip:gossiped|pray:prayed
petition:handed in a petition|fight:got into a fight|carry:carried it`
  .split(/[|\n]/).map((x) => x.split(':')));
export const did = (act, good) => (DID[act] ?? String(act ?? '')).replace('#', good ? goodName(good) : 'things');
const CHANGED = { start: 'began', amend: 'was changed', repeal: 'was struck out', suspend: 'was set aside', resume: 'was taken up again',
  expire: 'ran out', exempt: 'was given an exception' };
const PER = { block: 'every two hours', day: 'a day', week: 'a week', unit: 'each', once: 'once' };
const mood = (e) => (e.new ?? 0) - (e.old ?? 0) + (e.delta ?? 0);
const list = (goodsNamed) => goodsNamed.filter(([, n]) => n).map(([word, n]) => `${word} ${number(n)}`).join(', ');

// Titles: one plain sentence for each kind. Kinds without one are titled by their name.
const TITLE = {
  LAW: (e) => `A law ${CHANGED[e.op] ?? 'was changed'}`, DRAFT: () => 'What you wrote',
  WHY: (e) => `${nameOf(e.who)} ${did(e.act, e.good)}`,
  IDEA: (e) => (isPerson(e.from) ? `${nameOf(e.who)} learned it from ${nameOf(e.from)}` : `${nameOf(e.who)} thought of it`),
  LEDGER: (e) => `${nameOf(e.who)}: what the law has ${e.total < 0 ? 'cost' : 'paid'}`,
  TREASURY: (e) => (e.sum === undefined ? `The chest held ${moneyShort(e.balance)}`
    : `${money(Math.abs(e.sum))} ${e.sum < 0 ? 'left' : 'came into'} the chest`),
  CLAIM: (e) => `${nameOf(e.who)} ${did(e.act, e.good)}`, RELEASE: (e) => `${nameOf(e.who)} let ${goods(e.n, e.good)} go`,
  LOOSE: (e) => `${goods(e.n, e.good, { open: true })} running loose`,
  SUPPER: (e) => `${nameOf(e.who)} ${e.ate ? 'had supper' : 'went without supper'}`,
  TRUST: (e) => `${e.who === -1 ? 'The town' : nameOf(e.who)} thinks ${mood(e) < 0 ? 'less' : mood(e) > 0 ? 'better' : 'the same'} of you`,
  STREET: (e) => `${e.number} ${street(e.street)}`, PETITION: (e) => `${nameOf(e.who)} asked for a law`,
  MONEY: (e) => `${nameOf(e.who)} had ${moneyShort(e.coins)}`, HOLD: (e) => `${nameOf(e.who)} had ${goods(e.n, e.good)}`,
  SOURCE: (e) => `Where ${nameOf(e.who)} got ${goodName(e.good)}`, LOSS: (e) => `${goods(e.n, e.good, { open: true })} lost`,
  LARDER: (e) => `The town’s ${goodName(e.food)}`,
  FINE: (e) => `${nameOf(e.who)} was fined ${money(e.sum)}`, REPORT: (e) => `${nameOf(e.who)} reported ${nameOf(e.about)}`,
  LEND: (e) => `${nameOf(e.from)} lent ${goods(e.n, e.good)} to ${nameOf(e.to)}`,
  FIRM: (e) => ({ front: `${nameOf(e.paper)}’s name went over ${nameOf(e.purse)}’s door`, move: `${nameOf(e.purse)} moved the shop`,
    split: `${nameOf(e.purse)} made two shops of one`, ruin: `${nameOf(e.from)} went out of business` })[e.op] ?? `${nameOf(e.purse)}’s shop`,
  SWAP: (e) => `${nameOf(e.a)} swapped with ${nameOf(e.b)}`,
  SALE: (e) => `${nameOf(e.seller)} sold ${goods(e.n, e.made)} to ${nameOf(e.buyer)}`,
};
// Facts: label and value, in this order. A fact that says nothing is left out.
const own = (k, f) => (e) => (e[k] === undefined || e[k] === null || e[k] === '' ? null : f(e[k], e));
const text = (k) => own(k, (v) => String(v)), some = (k) => own(k, (v) => (v ? number(v) : null));
/** The law that was here before the player, and the Crown's duties, are nobody's own words. */
const inherited = (e) => e.op === 'start' && !/^L[1-9]/.test(e.law);
const SHELF = { self: 'their own shelf', firm: 'a shop', town: 'the town' };
const FACTS = {
  LAW: [['Your words', own('typed', (v, e) => (inherited(e) ? null : v))], ['It said', text('oldText')],
    ['It says', own('newText', (v, e) => (v === e.typed && !inherited(e) ? null : v))], ['Fine', own('fine', (v) => money(v))]],
  DRAFT: [['Your words', text('typed')]],
  WHY: [['Worth', own('gain', (v, e) => (v > 0 ? `${money(v)}${PER[e.per] ? `, ${PER[e.per]}` : ''}` : null))],
    ['Otherwise', own('instead', (v, e) => (typeof v === 'object' ? did(v.act, v.good ?? e.good) : did(v, e.good)))],
    ['First to do it', (e) => (e.first ? 'yes' : null)]],
  IDEA: [['What', own('act', (v, e) => did(v, e.good))], ['How many had it before', own('nth', (v) => (v > 1 ? number(v - 1) : null))]],
  LEDGER: [['That week', own('sum', (v) => moneyShort(v, { sign: true }))], ['In all', own('total', (v) => moneyShort(v, { sign: true }))]],
  TREASURY: [['For', text('why')], ['Who', own('who', (v) => nameOf(v))]],
  CLAIM: [['For', own('act', (v, e) => did(v, e.good))], ['How many', own('n', (v, e) => (e.good ? goods(v, e.good) : number(v)))],
    ['Paid', own('paid', (v) => money(v))], ['Still owed', own('owed', (v) => (v ? money(v) : null))], ['Place in line', some('place')]],
  LOOSE: [['Counted', own('when', (v) => ({ dawn: 'at dawn', lawStart: 'when the law began', lawEnd: 'when the law ended' })[v])]],
  SUPPER: [['What', own('good', goodName)], ['From', own('from', (v, e) => (isPerson(e.giver) ? nameOf(e.giver) : SHELF[v] ?? null))],
    ['Nights without', some('nights')]],
  TRUST: [['Trust', own('new', (v, e) => (e.old === undefined ? trust(v) : `${trust(e.old)} to ${trust(v)}`))], ['For', text('why')],
    ['Because of', own('other', (v) => (isPerson(v) ? nameOf(v) : null))]],
  PETITION: [['Wanted', own('good', goodName)], ['About', own('other', (v) => (isPerson(v) ? nameOf(v) : null))]],
  SOURCE: [['Born at home', some('born')], ['Caught', some('caught')], ['Bought', some('bought')], ['Stolen', some('stolen')]],
  LOSS: [['To', text('why')]],
  LARDER: [['That day', (e) => list([['made', e.made], ['landed', e.landed], ['eaten', e.eaten], ['handed out', e.handed]])]],
  FINE: [['For', own('act', (v, e) => did(v, e.good))], ['Paid', own('paid', (v) => (v ? 'yes' : 'no'))]],
  SALE: [['Price', own('price', (v) => money(v))], ['Sold as', own('named', (v, e) => (v === e.made ? null : goodName(v)))]],
};
/** Decisions taken overnight are stamped slot 3, and that hour reads as daybreak. */
const DAWN = new Set(['RELEASE', 'WHY', 'IDEA', 'TREASURY', 'LOOSE', 'LOSS', 'JOB', 'MOVE', 'HOUSE']);
const NO_HOUR = new Set(['LAW', 'LOOSE', 'LEDGER', 'MONEY', 'HOLD', 'SOURCE', 'STREET', 'END', 'LARDER', 'LOSS', 'TRUST']);

/** The record behind a ref in words, with where and when to look. An unknown ref gives null. slot counts within the day d. */
export function rows(log, ref) {
  const e = log.get(ref); if (!e) return null;
  const { k } = e, facts = [], add = (label, value) => { if (value) facts.push([label, value]); };
  const week = log.ask({ get: 'term', where: { d: e.d }, of: 'week' });
  const time = NO_HOUR.has(k) ? '' : `, ${hour(e.s, { dawn: DAWN.has(k) })}`;
  if (k !== 'STREET') add('When', weekday(e.d) + (week === null ? '' : ` of week ${week}`) + time);
  const spot = Number.isInteger(e.spot) && e.spot >= 0 ? e.spot : null;
  if (spot !== null) add('Where', place(spot));
  for (const [label, f] of FACTS[k] ?? []) add(label, f(e));
  if (e.law && k !== 'LAW') add(e.change ? `The law that ${CHANGED[e.change]}` : 'The law', quote(log.ask(typedQuery(log, e.law))));
  const who = [e.who, e.seller, e.landlord, e.a, e.lender].find(isPerson) ?? null;
  return { title: TITLE[k]?.(e) ?? k.charAt(0) + k.slice(1).toLowerCase(), facts, spot, who, slot: e.s, day: e.d };
}
