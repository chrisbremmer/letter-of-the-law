// The law just sealed has a story of its own, whatever else the town was busy with: who did it, who left off, who was caught and who never
// was, what it cost, or that it touched nobody, and why. Called by stops.js, which ranks these beside the dodges of deeds.js.
// A group is what groupsOf() in stops.js makes: { dodge, act, law, list, who, deed, score, legal, kind }. list holds one record a person.
import { OBJ, WHO } from '../clerk/words.js';
import { ROSTER } from '../data/roster.js';
import { GOODS, SAID } from '../sim/data.js';
import { line } from './deeds.js';
import { isPerson, tradeName } from './text.js';
import { bend } from './verbs.js';

const WILF = 6, FOLK = 203, NIGHT = new Set([0, 1, 2, 11]);
const list = (x) => (x === undefined ? [] : [].concat(x));

// ---- what the law calls it ----------------------------------------------------------------------------------------------
// past | have ... | -ing | what, if the law names nothing | how the law's own thing is put: the lamp, a lamp, lamps
const VERB = Object.fromEntries(`light|Lit|lit|lighting|a lamp|many;clean|Cleaned|cleaned|cleaning|the place|the
repair|Mended|mended|mending|something|the;build|Built|built|building|something|a;dump|Threw out|thrown out|throwing out|rubbish|many
feed|Fed|fed|feeding|the animals|many;wear|Wore|worn|wearing|it|a;carry|Carried|carried|carrying|it|a;show|Showed|shown|showing|the price|
teach|Taught|taught|teaching|somebody|;beg|Begged|begged|begging||;gamble|Gambled|gambled|gambling||;\
insult|Insulted|insulted|insulting|somebody|
gossip|Gossiped|gossiped|gossiping||;pray|Prayed|prayed|praying||;petition|Petitioned|petitioned|petitioning|the magistrate|
fight|Fought|fought|fighting||;custom|Did|done|doing|it|`.split(/[;\n]/).map((l) => { const [k, ...v] = l.split('|'); return [k, v]; }));
export const isHabit = (act) => Object.hasOwn(VERB, act);
/** { past: 'Fed gulls', many: 'fed gulls', done: 'fed gulls', ing: 'feeding gulls', not: 'Fed no gulls' }. A custom keeps the player's
 *  own words, if they are few and verbs.js can bend them: "Danced on Tuesday". Others are "it", for the words stand above. */
function habit(rule, act) {
  const [past, done, ing, bare, how] = VERB[act], o = how && rule?.act === act && OBJ[list(rule.obj)[0]];
  const what = !o ? bare : how === 'the' ? `the ${o.one}` : how === 'many' || o.one === o.many ? o.many
    : `${/^[aeiou]/.test(o.one) ? 'an' : 'a'} ${o.one}`;
  if (act === 'custom') return bend(rule?.act === act ? rule.words : '') ??
    { past: 'Did it', many: 'did it', done: 'done it', ing: 'doing it', not: 'Did not do it' };
  if (act === 'repair' && !o)
    return { past: 'Did repairs', many: 'did repairs', done: 'done repairs', ing: 'doing repairs', not: 'Did no repairs' };
  const put = (v) => (what ? `${v} ${what}` : v), thing = /^(an?|the) (.*)$/.exec(what ?? ''), base = act === 'repair' ? 'mend' : act;
  return { past: put(past), many: low(put(past)), done: put(done), ing: put(ing), not: what && thing?.[1] !== 'the' && act !== 'insult' &&
    act !== 'teach' ? `${past} no ${thing?.[2] ?? what}` : `Did not ${put(base === 'dump' ? 'throw out' : base)}` }; }
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** The words of the log for what a law speaks of, and the rule of the clerk's that says so. */
const TOLD = { keep: 'own hoard', stay: 'live', share: 'live', open: 'open noise music', idle: 'loiter enter leave gather',
  make: 'make fish catch',
  gather: 'catch fish kill', surrender: 'kill surrender', let: 'rent raise', import: 'smuggle import', export: 'smuggle export',
    work: 'work earn pay hire',
  buy: 'buy drink', sell: 'sell raise', hire: 'hire pay', gift: 'give' };
const ruleOf = (law, act) => law.rules.find((r) => r.act === act || TOLD[act]?.split(' ').includes(r.act)) ?? law.rules[0];
/** Every act the law speaks of, in the log's words. */
export const spoken = (law) => new Set(law.laws.flatMap((l) => l.on.verb).map((v) => SAID[v] ?? v));

// what is forbidden, as "for ..." and as "Did ...". # is the good
const BANNED = { loiter: 'being out|Was out', enter: 'going there|Went there', leave: 'leaving home|Left home',
  gather: 'standing in a crowd|Stood in a crowd',
  attend: 'turning up|Turned up', sleep: 'sleeping|Slept', own: 'keeping #|Kept #', hoard: 'hoarding #|Hoarded #',
    breed: 'breeding #|Bred #',
  kill: 'killing #|Killed #', surrender: 'handing in #|Handed in #', catch: 'catching #|Caught #', fish: 'fishing|Fished',
    sell: 'selling #|Sold #',
  buy: 'buying #|Bought #', drink: 'drinking #|Drank #', swap: 'swapping #|Swapped #', make: 'making #|Made #',
    import: 'landing #|Landed #',
  export: 'shipping #|Shipped #', smuggle: 'smuggling #|Smuggled #', steal: 'stealing #|Stole #', release: 'letting # go|Let # go',
  lend: 'lending #|Lent #', give: 'giving # away|Gave # away', rent: 'letting a room|Let a room', open: 'being open|Was open',
  noise: 'making a noise|Made a noise', music: 'playing music|Had music', work: 'working|Worked', hire: 'hiring|Took somebody on',
  dismiss: 'dismissing somebody|Dismissed somebody', evict: 'turning a tenant out|Turned a tenant out',
    report: 'reporting somebody|Reported somebody',
  raise: 'asking for more|Asked for more', live: 'living here|Lived here' };
// what is asked for and was not done, or what went over a limit
const OWED = { loiter: 'staying in|Stayed in', attend: 'not turning up|Stayed away', sleep: 'sleeping too little|Slept too little',
  open: 'not being open|Was not open', work: 'not working|Did not work', give: 'giving no # away|Gave no # away',
    fish: 'not fishing|Did not fish',
  make: 'making too little #|Made too little #', sell: 'selling too little #|Sold too little #', buy: 'buying no #|Bought no #',
  drink: 'drinking no #|Drank no #', surrender: 'handing in too few #|Handed in too few #', kill: 'killing too few #|Killed too few #',
  catch: 'catching too few #|Caught too few #' };
const OVER = { rent: 'asking too much rent|Asked too much rent', raise: 'asking for more|Asked for more',
  work: 'working too long|Worked too long',
  pay: 'paying too little|Paid too little', hire: 'paying too little|Paid too little',
    buy: 'buying more # than allowed|Bought more # than allowed',
  drink: 'drinking more # than allowed|Drank more # than allowed', own: 'keeping more # than allowed|Kept more # than allowed',
  hoard: 'keeping more # than allowed|Kept more # than allowed', enter: 'being one too many|Was one too many',
    make: 'making more # than allowed|Made more # than allowed',
  fish: 'landing more # than allowed|Landed more # than allowed' };
/** What somebody did wrong, by a FINE, an OFFENCE or a SENTENCE: { ing, past, fills }. Nothing, if there are no words for it. */
export function wrong(x, f) {
  const law = x.c.law, r = ruleOf(law, f.act), must = r?.do === 'require', limit = ['cap', 'floor', 'ration'].includes(r?.do),
    g = f.good ?? null;
  if (isHabit(f.act)) { const h = habit(r, f.act); return must ? { ing: `not ${h.ing}`, past: h.not, fills: {} }
    : { ...h,
    fills: {} }; }
  let pair = null;
  if (f.act === 'keep' && must) { const few = law.laws.some((l) => l.effect === 'require' && l.limit > 1);
    pair = few ? 'having too few #|Had too few #' : 'having no %|Had no %'; }
  else if (f.act === 'let' && limit) pair = OVER.rent;
  else if (r?.do === 'cap' && r.act === 'sell' && ['coin', 'sixpence',
    'pct'].includes(r.amt?.unit)) pair = 'asking too much for #|Asked too much for #';
  else if (r?.do === 'floor' && r.act === 'sell') pair = 'asking too little for #|Asked too little for #';
  else pair = (must ? OWED : limit ? OVER : BANNED)[r?.act ?? f.act] ?? (r?.do === 'ration' ? OVER.buy : r?.do === 'license'
    ? BANNED[r.act] : null);
  if (!pair) return null; if (/[#%]/.test(pair) && !(g && GOODS[g])) return null;
  const [ing, past] = pair.replaceAll('#', '{good}').replaceAll('%', '{one}').split('|');
  return { ing, past, fills: { ...(ing.includes('{good}') && { good: x.c.good(f, 'good') }), ...(ing.includes('{one}') &&
    { one: x.c.good(f, 'good', { one: true }) }) } }; }

// ---- deeds that only this file tells ----------------------------------------------------------------------------------------
const one = (n) => Math.round(n) === 1, were = (n) => (one(n) ? 'was' : 'were');
const mine = (x) => ({ law: x.e.law }), his = (x) => ({ law: x.e.law, who: x.who });
/** The end of a Sunday line: how many were fined for the opposite. */
function tail(x, act) {
  const f = x.q('FINE', { law: x.e.law, ...(act && { act }) }, 'distinct', 'who'), n = x.c.ask(f);
  return n ? [` {f} ${were(n)} fined.`, { f: x.c.count(f, { unit: 'person' }) }, []] : [' Nobody was fined.', {}, [x.c.is(f, '==', 0)]]; }

/** Somebody took a habit up because the law asks for it, or is paid for it. */
const taken = (act) => ({ charm: 6, gag: null, at: (x) => x.e, tally: (x) => (x.pays ? x.c.all('CLAIM', { d: x.w, ...his(x), act }) : []),
  size: (x) => (NIGHT.has(x.e.s) ? 9 : x.e.d === x.week[1] ? 4 : 0),
  one: (x) => { const r = ruleOf(x.c.law, act), h = habit(r, act), f = { hour: x.c.hour(x.e, 's') }, day = { day: x.c.day(x.e, 'd') };
    const late = x.sets('require') && !r.when && x.e.d === x.week[1] && !(r.amt?.per === 'day'), own = x.q('CLAIM', { ...his(x), act });
    return [x.pays && line(`${h.past} {times}. The town paid {sum}.`, { times: x.c.times(own), sum: x.coins('CLAIM', { ...his(x), act },
      'paid') },
      [x.c.is(own, '>=', 1)]), late && line(`Left it until {day}. ${h.past} at {hour}.`, { ...f, ...day }),
    line(`${h.past} on {day}, at {hour}.`, { ...f, ...day })]; },
  many: (x) => { const h = habit(ruleOf(x.c.law, act), act); return [line(`{n} ${h.many}. None of them would have otherwise.`,
    { n: x.crowd() })]; },
  got: (x) => { const h = habit(ruleOf(x.c.law, act), act), [end, more, when] = tail(x, act);
    return [x.pays && line(`The town paid {n} {sum} for ${h.ing}.`, { n: x.people('CLAIM', { ...mine(x), act }, 'who'),
      sum: x.coins('CLAIM',
      { ...mine(x), act }, 'paid') }), x.c.ask(x.q('WHY', x.same, 'distinct', 'who')) === 1 &&
      line(`{who}, ${h.past[0].toLowerCase()}${h.past.slice(1)}, and would not have without the law.${end}`,
        { who: x.c.introduce(x.who), ...more }, when),
      line(`{n} ${h.many}, and would not have without the law.${end}`, { n: x.crowd(), ...more },
        when)]; } });
/** Somebody left it alone because of the law. The record says what it would have been. */
const LEFT = { charm: 6, gag: null, at: (x) => x.e, size: (x) => (NIGHT.has(x.e.s) ? 2 : 0),
  one: (x) => { const h = habit(ruleOf(x.c.law, x.e.instead), x.e.instead);
    return [line(`Would have ${h.done} on {day} at {hour}. Did not.`, { day: x.c.day(x.e, 'd'), hour: x.c.hour(x.e, 's') })]; },
  many: (x) => { const h = habit(ruleOf(x.c.law, x.e.instead), x.e.instead); return [line(`{n} would have ${h.done}, and did not.`,
    { n: x.crowd() })]; },
  got: (x) => { const h = habit(ruleOf(x.c.law, x.e.instead), x.e.instead), did = x.q('OFFENCE', { ...mine(x), act: x.e.instead },
    'distinct', 'who');
    const f = { n: x.crowd() }, m = { ...f, m: x.c.count(did, { unit: 'person' }) }, start = `{n} would have ${h.done}, and did not.`,
      k = caught(x), some = x.c.ask(did) > 0;
    return [some && k.word && line(`${start} {m} did, and {k} ${were(x.c.ask(k.people))} ${k.word}.`, { ...m, k: x.c.count(k.people) }),
      some && !k.word && line(`${start} {m} did, and nobody was caught.`, m, k.none),
      line(`${start} Nobody broke the law.`, f, [x.c.is(did, '==', 0)]), line(start, f)]; } };
export const OWN = {
  ...Object.fromEntries(Object.keys(VERB).map((act) => [act, taken(act)])), refrain: LEFT,
  attend: { charm: 6, gag: 'queue', at: (x) => x.e,
    one: (x) => [x.e.instead === 'work' && line('Turned up at {hour}. Would have been at work.', { hour: x.c.hour(x.e, 's') }),
      line('Turned up on {day}, at {hour}.', { day: x.c.day(x.e, 'd'), hour: x.c.hour(x.e, 's') })],
    many: (x) => { const m = { ...x.q('WHY', { ...x.same, instead: 'work' }, 'distinct', 'who') };
      return [line('{n} turned up. {m} of them should have been at work.', { n: x.crowd(), m: x.c.count(m) }, [x.c.is(m, '>=', 2)]),
        line('{n} turned up, who would not have otherwise.', { n: x.crowd() })]; },
    got: (x) => { const [end, more, when] = tail(x, 'attend'); return [line(`{n} turned up, who would not have without the law.${end}`,
      { n: x.crowd(), ...more }, when)]; } },
  soup: { charm: 5, gag: 'queue', at: (x) => x.first('CLAIM', { ...his(x), act: 'soup', good: x.good }),
    size: (x) => x.c.ask(x.q('CLAIM', { ...his(x), good: x.good }, 'sum', 'n')),
    one: (x) => { const n = x.q('CLAIM', { ...his(x), act: 'soup', good: x.good }, 'sum', 'n');
      return [line('Collected {n} from the town. Paid nothing.', { n: x.c.count(n, { good: x.good, a: true }) }, [x.c.is(n, '>=', 1)])];
        },
    many: (x) => [line('{who} collected {n} from the town.', { who: x.people('CLAIM', { ...mine(x), act: 'soup', good: x.good }, 'who'),
      n: x.lot('CLAIM', { ...mine(x), act: 'soup', good: x.good }, 'n') })],
    got: (x) => { const own = { ...mine(x), act: 'soup', good: x.good }; return [line('The town gave away {n}, worth {sum}, to {who}.',
      { n: x.lot('CLAIM', own, 'n'),
      sum: x.coins('CLAIM', own, 'paid'), who: x.people('CLAIM', own, 'who') }, [x.c.is(x.q('CLAIM', own, 'sum', 'n'), '>=', 1)])]; } },
  /** A shop that counted to the number in the law, and stopped there. */
  keep: { charm: 6, gag: null, at: (x) => x.e,
    one: (x) => [x.e.instead === 'release' ? line('Would have let {good} go on {day}. Kept them.', { good: x.c.good(x.e, 'good',
      { many: true }), day: x.c.day(x.e, 'd') })
      : ['sell', 'make'].includes(x.e.instead) &&
        line(`Reached the limit on {day}. ${x.e.instead === 'sell' ? 'Had more to sell.' : 'Could have made more.'}`,
        { day: x.c.day(x.e, 'd') })],
    many: (x) => [x.e.instead !== 'release' && line('{n} stopped at the limit.', { n: x.crowd() })],
    got: (x) => [x.e.instead !== 'release' && line('{n} reached the limit on {good}, and stopped there.', { n: x.crowd(),
      good: x.c.good(x.e, 'good') })] },
};

// ---- groups read from other records ---------------------------------------------------------------------------------------------
/** How the town got even: by fines, by other punishments, or only by a constable who saw. A report may bring a fine that nobody saw. */
function caught(x, who, d = x.w) {
  const act = who === undefined ? { d } : { who, d }, fines = x.q('FINE', { ...mine(x), d, ...(who !== undefined && { payer: who }) });
  const ways = [['fined', fines, 'payer'], ['punished', x.q('SENTENCE', { ...mine(x), ...act }), 'who'], ['caught', x.q('OFFENCE',
    { ...mine(x), ...act, seen: true }), 'who']];
  const hit = ways.find(([, q]) => x.c.ask(q) > 0), none = ways.map(([, q]) => x.c.is(q, '==', 0));
  return { none, ...(hit && { word: hit[0], times: hit[1], people: { ...hit[1], get: 'distinct', of: hit[2] } }) }; }
/** Whoever broke the law, by how often and how often they were seen at it. The one who never was is the better story. */
const STEADY = new Set(['keep', 'idle', 'let', 'open', 'work', 'stay', 'share']);              // counted by the hour, so told by the day
const BROKE = { charm: 7, gag: null, at: (x) => x.e, share: 0.75, tally: (x) => x.c.all('OFFENCE', { d: x.w, ...his(x) }),
  size: (x) => (x.e.caught ? 0 : 4) + Math.min(12, x.e.times),
  one: (x) => {
    const own = his(x), n = x.q('OFFENCE', own), days = x.q('OFFENCE', own, 'distinct', 'd'), w = wrong(x, x.e), k = caught(x, x.who),
      day = x.c.day(x.e, 'd');
    // whoever is caught later in the week has not been caught yet
    const free = caught(x, x.who, x.week), never = !free.word;
    const others = x.q('FINE', mine(x), 'distinct', 'payer'), m = k.word ? 0 : x.c.ask(others), f = { ...w?.fills },
      end = k.word ? ` Was ${k.word} {k}.` : m ? ` {m} ${were(m)} fined.` : never ? ' Was never caught.' : ' Not caught yet.',
      last = k.word ? { k: x.c.times(k.times) } : m ? { m: x.c.count(others, { unit: 'other' }) } : {},
      when = k.word ? [] : never ? free.none : k.none;
    const night = x.c.law.laws.some((l) => l.when), put = w && w.past.split(' ').length > 3 ? `${w.past},` : w?.past;
    if (x.e.times > 1 && !STEADY.has(x.e.act)) return [w && line(`${put} {times}.${end}`, { ...f, times: x.c.times(n), ...last }, when),
      line(`Broke it {times}.${end}`, { times: x.c.times(n), ...last }, when)];
    return [w && x.e.act !== 'keep' && line(`${put} on {n}.${end}`, { ...f, n: x.c.count(days, { unit: night ? 'night' : 'day' }),
      ...last },
      [...when, x.c.is(days, '>=', 2)]), !k.word && w &&
        line(`${w.past} on {day}.${m ? end : ' Was not caught.'}`, { ...f, day, ...last }, when),
    !k.word && line(`Broke it on {day}.${m ? end : ' Was not caught.'}`, { day, ...last }, when)]; },
  many: (x) => { const k = caught(x), n = x.people('OFFENCE', mine(x), 'who');
    return [line(k.word ? `{n} broke it. {k} ${were(x.c.ask(k.people))} ${k.word}.` : '{n} broke it. Nobody was caught.', { n,
      ...(k.word && { k: x.c.count(k.people) }) },
      k.word ? [] : k.none)]; },
  got: (x) => { const all = x.q('OFFENCE', mine(x)), folk = x.q('OFFENCE', mine(x), 'distinct', 'who'), k = caught(x),
    often = !STEADY.has(x.e.act) && x.c.ask(all) > x.c.ask(folk);
    return [line(`{n} broke the law${often ? ', {times} in all' : ''}. ${
      k.word ? `{k} ${were(x.c.ask(k.people))} ${k.word}.` : 'Nobody was caught.'}`,
      { n: x.c.count(folk, { unit: 'person' }), ...(often && { times: x.c.times(all) }), ...(k.word && { k: x.c.count(k.people) }) },
        k.word ? [] : k.none)]; } };
/** Punishments other than money, as they are borne. */
export const BORNE = { warn: ['was warned', 'were warned'], jail: ['was locked up', 'were locked up'], shame: ['was put in the stocks',
  'were put in the stocks'],
  labour: ['was set to town work', 'were set to town work'], banish: ['was put out of the town', 'were put out of the town'],
  close: ['had the shop shut', 'had the shop shut'], dismiss: ['lost the job', 'lost their jobs'], seize: ['had the goods taken',
    'had their goods taken'],
  fine: ['paid the fine in goods', 'paid the fine in goods'] };
const SENTENCED = { charm: 8, gag: null, at: (x) => x.e, size: () => 0,
  one: (x) => { const w = wrong(x, x.e), was = BORNE[x.e.kind]?.[0]; if (!was) return [];
    const s = was.charAt(0).toUpperCase() + was.slice(1);
    const days = { jail: ' for {n}', labour: ' for {n}', close: ' for {n}' }[x.e.kind], f = days && x.e.n > 0 ? { n: x.c.count(x.e, 'n',
      { unit: 'day' }) } : null;
    return [w && f && line(`${s}${days}, for ${w.ing}.`, { ...w.fills, ...f }), w && line(`${s} for ${w.ing}.`, w.fills), f &&
      line(`${s}${days}.`, f), line(`${s}.`, {})]; },
  many: (x) => { const w = wrong(x, x.e); return [line(`{n} ${BORNE[x.e.kind][1]}${w ? ` for ${w.ing}` : ''}.`, { ...w?.fills,
    n: x.people('SENTENCE',
    { ...mine(x), kind: x.e.kind }, 'who') })]; },
  got: (x) => { const w = wrong(x, x.e), q = x.q('SENTENCE', { ...mine(x), kind: x.e.kind }, 'distinct', 'who'), n = x.c.ask(q),
    k = x.q('OFFENCE', mine(x), 'distinct', 'who');
    const first = `{n} ${BORNE[x.e.kind][one(n) ? 0 : 1]}${w ? ` for ${w.ing}` : ''}.`, f = { ...w?.fills, n: x.c.count(q,
      { unit: 'person' }) };
    return [x.c.ask(k) > n && line(`{k} broke the law. ${first}`, { ...f, k: x.c.count(k, { unit: 'person' }) }), line(first, f)]; } };
export const FINED = { charm: 5, gag: null, at: (x) => x.e, share: 0.75,
  tally: (x) => x.c.all('FINE', { d: x.w, payer: x.who, law: x.e.law }).map((f) => ({ ...f, n: 1 })), size: (x) => (x.e.total ?? 0) / 6,
  one: (x) => finedLines(x), many: (x) => { const w = wrong(x, x.e); return [w && line(`{n} were fined for ${w.ing}.`, { ...w.fills,
    n: x.people('FINE', mine(x), 'payer') })]; },
  got: (x) => { const w = wrong(x, x.e), q = x.q('FINE', mine(x), 'distinct', 'payer'), n = x.c.ask(q), f = { n: x.c.count(q,
    { unit: 'person' }), sum: x.coins('FINE', mine(x), 'paid') };
    return [w && line(`{n} ${were(n)} fined for ${w.ing}. The fines came to {sum}.`, { ...w.fills, ...f }),
      line(`{n} ${were(n)} fined, {sum} in all.`, f)]; } };
/** Also for the payer of an older law. x.e is a FINE, x.who whoever paid. */
export function finedLines(x) {
  const own = { payer: x.who, law: x.e.law }, n = x.q('FINE', own), w = wrong(x, x.e), sum = x.coins('FINE', own, 'paid');
  return [w && line(`Was fined {times} for ${w.ing}. Paid {sum}.`, { ...w.fills, sum, times: x.c.times(n) }, [x.c.is(n, '>=', 2)]),
    w && line(`Was fined {sum} for ${w.ing}.`, { ...w.fills, sum }), line('Paid {sum} in fines.', { sum })]; }
const TAXED = { charm: 5, gag: null, at: (x) => x.e, tally: (x) => x.c.all('TAX', { d: x.w, ...his(x) }).filter((t) => t.sum > 0)
  .map((t) => ({ ...t, n: t.sum })), size: (x) => (x.e.total ?? 0) / 10,
  one: (x) => { const q = his(x), n = x.good && x.q('TAX', { ...q, good: x.good }, 'sum', 'n'), sum = x.coins('TAX', q, 'sum');
    return [n && GOODS[x.good] && !GOODS[x.good].coin && !GOODS[x.good].service && line('Paid {sum} in tax, on {n}.', { sum,
      n: x.c.count(n, { good: x.good, a: true }) },
      [x.c.is(n, '>=', 1), x.c.is(x.q('TAX', q, 'distinct', 'good'), '==', 1)]), line('Paid {sum} in tax.', { sum })]; },
  many: (x) => [line('{n} paid the tax, {sum} in all.', { n: x.people('TAX', mine(x), 'who'), sum: x.coins('TAX', mine(x), 'sum') })],
  got: (x) => [line('{n} paid the tax. It came to {sum}.', { n: x.people('TAX', mine(x), 'who'), sum: x.coins('TAX', mine(x),
    'sum') })] };
/** Money from the town for something no deed tells. */
const PAID = { charm: 5, gag: 'queue', at: (x) => x.e, tally: (x) => x.c.all('CLAIM', { d: x.w, ...his(x), act: x.e.act })
  .filter((c) => c.paid > 0).map((c) => ({ ...c, n: c.paid })), size: (x) => (x.e.total ?? 0) / 10,
  one: (x) => { const own = { ...his(x), act: x.e.act }, sum = x.coins('CLAIM', own, 'paid'), n = x.q('CLAIM', own, 'sum', 'n'),
    done = { make: 'Made', gather: 'Caught',
    surrender: 'Handed in', sell: 'Sold', export: 'Shipped', import: 'Landed' }[x.e.act], fish = x.good && GOODS[x.good]?.wild &&
      x.e.act === 'make';
    return [isHabit(x.e.act) && line(`${habit(ruleOf(x.c.law, x.e.act), x.e.act).past} {times}. The town paid {sum}.`,
      { times: x.c.times(x.q('CLAIM', own)), sum }),
      done && x.good && line(`${fish ? 'Caught' : done} {n}. The town paid {sum}.`, { n: x.c.count(n, { good: x.good, a: true }), sum },
        [x.c.is(n, '>=', 1)]),
      x.e.act === 'stay' && line('Was paid {sum} for living here.', { sum }), line('Was paid {sum} by the town.', { sum })]; },
  many: (x) => [line('The town paid {n}, {sum} in all.', { n: x.people('CLAIM', { ...mine(x), act: x.e.act }, 'who'),
    sum: x.coins('CLAIM', { ...mine(x), act: x.e.act }, 'paid') })],
  got: (x) => { const own = { ...mine(x), act: x.e.act }, n = x.q('CLAIM', own, 'sum', 'n'), f = { sum: x.coins('CLAIM', own, 'paid'),
    who: x.people('CLAIM', own, 'who') };
    return [x.good && !GOODS[x.good]?.coin && line('The town paid {sum} to {who}, for {n}.', { ...f, n: x.c.count(n, { good: x.good }) },
      [x.c.is(n, '>=', 2)]),
      line('The town paid {sum} to {who}.', f)]; } };
/** The law promised, and the chest was empty. */
const OWES = { charm: 7, gag: 'queue', at: (x) => x.e, tally: (x) => x.c.all('CLAIM', { d: x.w, ...his(x) }).filter((c) => c.owed > 0)
  .map((c) => ({ ...c, n: c.owed })), size: (x) => (x.e.total ?? 0) / 10,
  one: (x) => { const own = his(x); return [line('Was promised {sum} by the town. Was paid nothing.', { sum: x.coins('CLAIM', own,
    'owed') },
    [x.c.is(x.q('CLAIM', own, 'sum', 'paid'), '==', 0)])]; },
  many: (x) => [line('The town owes {n} what the law promised.', { n: x.people('CLAIM', mine(x), 'who') }, [x.c.is(x.q('CLAIM', mine(x),
    'sum', 'paid'), '==', 0)])],
  got: (x) => [line('The town paid nobody, and owes {n} {sum}.', { n: x.people('CLAIM', mine(x), 'who'), sum: x.coins('CLAIM', mine(x),
    'owed') },
    [x.c.is(x.q('CLAIM', mine(x), 'sum', 'paid'), '==', 0)])] };
const LICENSED = { charm: 5, gag: null, at: (x) => x.e, size: () => 0, one: (x) => [line('Bought a licence, for {price}.',
  { price: x.c.money(x.e, 'price') }, [x.c.is(x.q('LICENCE', his(x),
  'sum', 'price'), '>', 0)]), line('Asked for a licence, and was given one.', {}, [x.c.is(x.q('LICENCE', his(x)), '>=', 1)])],
  many: (x) => [line('{n} took out a licence.', { n: x.people('LICENCE', mine(x), 'who') })],
  got: (x) => { const own = mine(x), sum = x.q('LICENCE', own, 'sum', 'price'), f = { n: x.people('LICENCE', own, 'who') };
    return [line('{n} took out a licence, for {sum} in all.', { ...f, sum: x.c.money(sum) }, [x.c.is(sum, '>', 0)]),
      line('{n} took out a licence. It costs nothing.', f, [x.c.is(sum, '==', 0)])]; } };
/** What a price was and what it became, and what was sold last week and no longer. e: { who, good, was, now } worked out from SALE. */
const PRICED = { charm: 7, gag: null, at: (x) => x.e, size: () => 0,
  one: (x) => { const p = (d) => ({ k: 'SALE', where: { seller: x.who, made: x.good, d }, get: 'last', of: 'price' });
    return [line('Sold {good} at {now}. The week before, it was {old}.', { good: x.c.good(x.e, 'made'), now: x.c.money(p(x.w)),
      old: x.c.money(p(x.last)) })]; },
  many: () => [], got: (x) => { const p = (d) => ({ k: 'SALE', where: { made: x.good, d }, get: 'min', of: 'price' });
    return [line('The cheapest {one} cost {now} this week, and {old} the week before.', { one: x.c.good(x.e, 'made', { one: true }),
      now: x.c.money(p(x.w)), old: x.c.money(p(x.last)) })]; } };
const STOPPED = { charm: 7, gag: null, at: (x) => ({ d: x.w[0] + 3, s: 5, spot: x.e.spot }), size: (x) => Math.min(9, x.e.was / 20),
  one: (x) => { const q = (d) => ({ k: 'SALE', where: { seller: x.who, made: x.good, d }, get: 'sum', of: 'n' });
    return [line('Sold no {good}. The week before, sold {n}.', { good: x.c.good(x.e, 'made'), n: x.c.count(q(x.last)) }, [x.c.is(q(x.w),
      '==', 0), x.c.is(q(x.last), '>=', 6)])]; },
  many: () => [], got: (x) => { const q = (d) => ({ k: 'SALE', where: { made: x.good, d }, get: 'sum', of: 'n' }), now = x.c.ask(q(x.w));
    return [now < 0.5 ? line('No {good} was sold. The week before, it was {n}.', { good: x.c.good(x.e, 'made'), n: x.c.count(q(x.last),
      { good: x.good }) }, [x.c.is(q(x.w), '<', 0.5)])
      : line('{n} were sold this week, against {m} the week before.', { n: x.c.count(q(x.w), { good: x.good }),
        m: x.c.count(q(x.last)) })]; } };

// ---- a law that touched nobody ------------------------------------------------------------------------------------------------------
const YOUNGEST = ROSTER.slice(0, FOLK).reduce((a, p, i) => ((p.age ?? 99) < (ROSTER[a].age ?? 99) ? i : a), 0);
const age = (x) => x.c.count({ get: 'person', where: { who: YOUNGEST }, of: 'age' });
const still = (x) => [x.c.is(x.q('OFFENCE', mine(x)), '==', 0), x.c.is(x.q('FINE', mine(x)), '==', 0)];
const idle = (x) => x.c.is(x.q('WHY', { ...mine(x), change: null }), '==', 0);
/** Why nobody did: the first of these that is so. card and got are lines. */
const REASONS = [
  { of: (law) => !law.laws.length && law.rules.some((r) => list(r.who).includes('child') || r.if?.some((c) => c.k === 'age')),
    who: () => YOUNGEST,
    card: (x) => line('Is {n}, and the youngest here. There are no children.', { n: age(x) }),
      got: (x) => line('The youngest person in town is {n}. The law is obeyed.', { n: age(x) }) },
  // the engine knows him by his trade in the register, which is not the Church
  { of: (law) => !law.laws.length && missing(law) === 'priest', who: () => VICAR,
    card: (x) => line(`Is ${LISTED} in the register. The law missed him.`,
    {}, [sworn(x)]), got: (x) => line(`The register has the vicar down as ${LISTED}. The law touched nobody.`, {}, [sworn(x)]) },
  { of: (law) => !law.laws.length && missing(law),
    card: (x) => line(`Had nobody to fine. The register lists no ${WHO[missing(x.c.law)].many}.`,
    {}), got: (x) => line(`The register lists no ${WHO[missing(x.c.law)].many}. The law is obeyed.`, {}) },
  { of: (law) => !law.laws.length && gone(law), card: (x) => line(`Had nobody to fine. There ${gone(x.c.law)} in town.`, {}),
    got: (x) => line(`There ${gone(x.c.law)} in town. The law is obeyed.`, {}) },
  { of: (law) => !law.laws.length && hoarded(law),
    card: (x) => line(`Had nobody to fine. Nobody here has more than one ${hoarded(x.c.law)}.`,
    {}), got: (x) => line(`Nobody here has more than one ${hoarded(x.c.law)}. The law is obeyed.`, {}) },
  { of: (law) => !law.laws.length, card: () => line('Had nobody to fine. The law fits nobody in this town.', {}),
    got: () => line('The law fits nobody in this town. It is obeyed.', {}) },
  { of: (law) => law.rules.some((r) => r.act === 'steal'), card: (x) => line('Had nobody to fine. Nobody stole last week either.', {},
    [x.c.is({ k: 'THEFT', where: { d: [x.last[0], x.w[1]] }, get: 'count' }, '==', 0)]),
    got: (x) => line('Nobody stole anything. Nobody did the week before.', {}, [x.c.is({ k: 'THEFT', where: { d: x.w }, get: 'count' },
      '==', 0), x.c.is({ k: 'THEFT', where: { d: x.last }, get: 'count' }, '==', 0)]) },
  { of: (law) => law.kinds?.some((k) => /^(bounty|gift|give|subsid)/.test(k)),
    card: (x) => line('Had nobody to fine. Nobody asked the town for anything.', {}, [x.c.is(x.q('CLAIM', mine(x)), '==', 0)]),
    got: (x) => line('Nobody asked the town for anything, so the law cost nothing.', {}, [x.c.is(x.q('CLAIM', mine(x)), '==', 0)]) },
  { of: (law) => law.rules.some((r) => r.do === 'license'), card: (x) => line('Had nobody to fine. Nobody asked for a licence.', {},
    [x.c.is(x.q('LICENCE', mine(x)), '==', 0)]),
    got: (x) => line('Not one licence was taken out, and nobody broke the law.', {}, [x.c.is(x.q('LICENCE', mine(x)), '==', 0)]) },
  // a limit on a price that nobody went over
  { of: (law) => capped(law), who: (x) => dearest(x)?.seller, card: (x) => { const s = dearest(x); return line(
    'Sold the dearest {one}, at {price}. That is allowed.', { one: x.c.good(s, 'made', { one: true }),
      price: x.c.money(s, 'price') }, [under(x, s), idle(x)], [s]); },
    got: (x) => { const s = dearest(x); return s ? line('The dearest {one} cost {price}. That is allowed, so nobody had to change a thing.',
      { one: x.c.good(s, 'made', { one: true }), price: x.c.money(s, 'price') }, [under(x, s), idle(x)], [s])
      : line('Nobody broke the law.', {}); } },
  { of: () => true, card: (x) => { const all = x.q('INSPECT', mine(x)), bad = x.q('INSPECT', { ...mine(x), passed: false }),
    ok = x.q('INSPECT', his(x)); return line('Was inspected, and passed. So was everybody else.', {}, [x.c.is(ok, '>=', 1), x.c.is(bad,
    '==', 0), x.c.is(all, '>=', 10)]); },
    who: (x) => x.first('INSPECT', { ...mine(x), who: STARS })?.who, got: (x) => { const v = x.q('INSPECT', mine(x));
      return line('The inspector asked {n} about it. Everybody passed.', { n: x.people('INSPECT', mine(x), 'who') },
      [x.c.is(v, '>=', 10), x.c.is(x.q('INSPECT', { ...mine(x), passed: false }), '==', 0)]); } },
  // to hand something in is an act, and the log would have it: "everybody obeyed" is not true of a law that nobody took up
  { of: (law) => law.rules.some((r) => r.do === 'require' && r.act === 'surrender'),
    card: (x) => line('Nobody handed anything in. Nobody was fined.', {}, still(x).concat(x.c.is(x.q('CLAIM', mine(x)), '==', 0))),
    got: (x) => line('Nobody handed anything in. Nobody was fined.', {}, still(x).concat(x.c.is(x.q('CLAIM', mine(x)), '==', 0))) },
  { of: () => true, who: (x) => covered(x), card: (x) => line('Obeyed it all week. So did everybody else.', {}),
    got: (x) => line('Nobody broke the law, and nobody had to change a thing.', {}, [idle(x)]) },
  { of: () => true, card: (x) => line('Had nobody to fine. Nobody had to change a thing.', {}, [idle(x)]),
    got: (x) => line('Nobody broke the law, and nobody had to change a thing.', {}, [idle(x)]) },
  { of: () => true, card: () => line('Had nobody to fine. Everybody obeyed.', {}), got: () => line('Nobody broke the law.', {}) },
];
/** The boat or shop that a law allows one of, which is what everybody has: sim/translate.js, actAndThing(). */
const hoarded = (law) => law.rules.flatMap((r) => (r.do === 'cap' && r.act === 'own' && r.amt?.n >= 1 ? list(r.obj) : []))
  .find((o) => o === 'boat' || o === 'shop');
const capped = (law) => law.laws.find((l) => l.effect === 'cap' && l.on.verb.includes('sell') && l.on.good?.length === 1 && l.amount > 0);
const dearest = (x) => x.c.all('SALE', { d: x.w, made: capped(x.c.law).on.good[0] }).filter((s) => isPerson(s.seller))
  .reduce((a, s) => (!a || s.price > a.price + 1e-6 ? s : a), null);
const under = (x, s) =>
  x.c.is({ k: 'SALE', where: { d: x.w, made: s.made }, get: 'max', of: 'price' }, '<=', capped(x.c.law).amount + 1e-6);
/** The first trade a law names that the register does not have. */
const missing = (law) => (law.rules.every((r) => list(r.who).length) ? law.rules.flatMap((r) => list(r.who)).find((w) => WHO[w] &&
  WHO[w].trade === null && w !== 'child') : undefined);
const sworn = (x) => x.c.is({ k: 'TRADE', where: { who: VICAR, d: [0, x.w[1]] }, get: 'count' }, '==', 0);
const VICAR = 5, LISTED = `${/^[aeiou]/.test(tradeName(ROSTER[VICAR].trade)) ? 'an' : 'a'} ${tradeName(ROSTER[VICAR].trade)}`;
const STARS = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11];
/** "are no gulls", for a law about something the town has none of. */
const gone = (law) => { const o = law.rules.flatMap((r) => list(r.obj)).map((k) => OBJ[k]).find((k) => k?.goods?.length === 0); return o
  ? `${o.many === o.one ? 'is' : 'are'} no ${o.many}` : ''; };
/** Somebody of the trade the law names. */
function covered(x) {
  const trades = x.c.law.laws.flatMap((l) => list(l.who?.trade)), all = ROSTER.slice(0, FOLK).map((p,
    i) => i).filter((i) => trades.includes(ROSTER[i].trade));
  const called = all.filter((i) => ROSTER[i].role && x.c.law.typed?.toLowerCase().includes(ROSTER[i].role));
  const from = called.length ? called : all; return from.length ? from.find((i) => STARS.includes(i)) ?? from[(x.w[0] * 7) % from.length]
    : undefined; }
const why = (x) => REASONS.filter((r) => r.of(x.c.law));
const whom = (x, r) => (r.who ? r.who(x) : WILF);
export const NONE = { charm: 1, gag: null, at: (x) => x.e, size: () => 0, many: () => [],
  one: (x) => why(x).filter((r) => whom(x, r) === x.who).map((r) => { const l = r.card(x); return { ...l, when: [...l.when,
    ...still(x)] }; }),
  got: (x) => why(x).map((r) => { const l = r.got(x); return { ...l, when: [...l.when, ...still(x)] }; }) };

/** A law struck out: what it had done the week before, and does no more. */
const ENDED = { charm: 1, gag: null, at: (x) => x.e, size: () => 0, many: () => [],
  one: (x) => { const f = x.q('FINE', { ...mine(x), d: x.last }), c = x.q('CLAIM', { ...mine(x), d: x.last });
    return [line('The old law ended. Had fined people under it {times} last week.', { times: x.c.times(f) }, [x.c.is(f, '>=', 2)]),
      line('The old law ended. The town had paid {times} last week.', { times: x.c.times(c) }, [x.c.is(c, '>=', 2)]),
      line('The old law ended. Had nobody to fine under it.', {}, [x.c.is(f, '==', 0)])]; },
  got: (x) => { const f = x.q('FINE', { ...mine(x), d: x.last }), c = { ...mine(x), d: x.last }, sum = x.q('CLAIM', c, 'sum', 'paid');
    return [line('The town stopped paying. The week before, it had paid {sum}.', { sum: x.coins('CLAIM', c, 'paid') }, [x.c.is(sum, '>=',
      1)]),
      line('Nobody was fined under the old law. The week before, it was {times}.', { times: x.c.times(f) }, [x.c.is(f, '>=', 1),
        x.c.is(x.q('FINE', mine(x)), '==', 0)]), line('The old law ended, and nobody did anything differently.', {},
        [x.c.is(x.q('WHY', mine(x)), '==', 0)]), line('The old law ended.', {})]; } };

// ---- all of them ----------------------------------------------------------------------------------------------------------------------
/** One record a person: the first, with what the others came to. */
function each(rows, who, more) {
  const m = new Map(); for (const e of rows) { const id = e[who]; if (!isPerson(id)) continue; const k = m.get(id); if (k) more?.(k, e);
    else { const n = { ...e, who: id }; more?.(n, e, true); m.set(id, n); } }
  return [...m.values()]; }
/** Everything the log holds against the law's name, but for the choices that WHY tells. told: the acts that deeds.js has told already. */
export function ownGroups(log, law, days, scene, told) {
  const out = [], where = { d: days, law: law.id }, add = (dodge, act, deed, list, score,
    more = {}) => { if (list.length) out.push({ key: dodge, dodge, law, change: null, act, deed, list,
    who: new Set(list.map((e) => e.who)), gain: 0, score, own: true, ...more }); };
  const sin = each(log.list('OFFENCE', where), 'who', (k, e, first) => { k.times = (first ? 0 : k.times) + 1; k.caught = (first ? 0
    : k.caught) + (e.seen ? 1 : 0); });
  const free = sin.filter((e) => !e.caught && e.times > 2).length;
  add(`broke ${sin[0]?.act}`, sin[0]?.act, BROKE, sin, free ? 74 : sin.some((e) => !e.caught) ? 57 : 46, { legal: false });
  for (const kind of Object.keys(BORNE)) add(`punished ${kind}`, 'punished', SENTENCED, each(log.list('SENTENCE', { ...where, kind }),
    'who'), 72, { kind: 'payer', legal: false });
  const sum = (of) => (k, e, first) => { k.total = (first ? 0 : k.total) + (e[of] ?? 0); };
  add(`fined ${law.id}`, 'fined', FINED, each(log.list('FINE', where).filter((f) => f.paid > 0), 'payer', sum('paid')), 55,
    { kind: 'payer', legal: false });
  add('taxed', 'taxed', TAXED, each(log.list('TAX', where).filter((t) => t.sum > 0), 'who', sum('sum')), 52, { kind: 'payer',
    legal: true });
  const claims = log.list('CLAIM', where).filter((c) => c.paid > 0 && !told.has(c.act));
  for (const act of new Set(claims.map((c) => c.act))) if (act !== 'soup') add(`paid ${act}`, act, PAID,
    each(claims.filter((c) => c.act === act), 'who', sum('paid')), 54);
  const due = log.list('CLAIM', where).filter((c) => c.owed > 0);
  if (!log.list('CLAIM', where).some((c) => c.paid > 0)) add('owed', 'owed', OWES, each(due, 'who', sum('owed')), 68);
  if (!told.has('permit')) add('licensed', 'permit', LICENSED, each(log.list('LICENCE', where), 'who'), 50);
  for (const g of sales(log, law, days)) add(g.dodge, g.act, g.deed, g.list, g.score);
  const e = log.list('LAW', { law: law.id, d: [0, days[1]] }).at(-1);
  if (law.end) { if (e) add(`ended ${law.id}`, 'ended', ENDED, [{ ...e, act: 'ended', good: null, who: WILF, d: days[0], s: 6 }], 8,
    { kind: 'relief', legal: true }); return out; }
  if (!e || sin.length || out.some((g) => g.act === 'fined')) return out;
  const x = scene(log, law, days, { ...e, act: 'obeyed', good: null, who: -1, change: null }), seen = new Set(), list = [];
  for (const r of why(x)) { const who = whom(x, r); if (who !== undefined && !seen.has(who)) { seen.add(who); list.push({ ...e,
    act: 'obeyed', good: null, who, d: days[0] + 5, s: 6 }); } }                  // "all week" is said when most of it is over
  add(`obeyed ${law.id}`, 'obeyed', NONE, list, 8, { kind: 'relief', legal: true, inOrder: true }); return out;
}
/** Shops that a price law made cheaper or dearer, and shops that sold something last week and none of it now. */
function sales(log, law, days) {
  const out = [], last = [days[0] - 7, days[0] - 1];
  const price = law.laws.find((l) => ['cap', 'floor'].includes(l.effect) && l.on.verb.includes('sell') && l.amount !== undefined &&
    l.on.good);
  const ban = law.laws.find((l) => l.effect === 'ban' && l.on.good && !l.when && !l.days && l.over === undefined &&
    l.on.verb.some((v) => v === 'sell' || v === 'make' || v === 'buy'));
  const goods = [...new Set([price, ban].filter(Boolean).flatMap((l) => l.on.good))].filter((g) => !GOODS[g].service);
    if (!goods.length) return out;
  const shops = new Map();
  for (const e of log.list('SALE', { d: [last[0], days[1]], made: goods })) { if (!isPerson(e.seller)) continue;
    const k = `${e.seller} ${e.made}`, s = shops.get(k) ?? { was: 0, now: 0 };
    if (e.d < days[0]) { s.was += e.n; s.old = e.price; s.e = s.now ? s.e : e; } else { s.now += e.n; s.price = e.price; s.e = e;
      } shops.set(k, s); }
  const as = (s) => ({ ...s.e, who: s.e.seller, good: s.e.made, law: law.id, was: s.was });
  if (price) { const down = price.effect === 'cap', hit = [...shops.values()].filter((s) => s.was && s.now && (down
    ? s.old > price.amount + 0.05 && s.price <= price.amount + 0.05 : s.old < price.amount - 0.05
    && s.price >= price.amount - 0.05) && Math.abs(s.old - s.price) > 0.15); if (hit.length) out.push({ dodge: `priced ${hit[0].e.made}`,
      act: 'priced', deed: PRICED, list: hit.map(as), score: 66 }); }
  if (ban) { const hit = [...shops.values()].filter((s) => s.was >= 6 && !s.now);
    if (hit.length) out.push({ dodge: `stopped ${hit[0].e.made}`, act: 'stopped', deed: STOPPED, list: hit.map(as), score: 67 }); }
  return out;
}
/** For a hungry Sunday: how many were fined under the law just sealed. x.e is one of the fines. Two facts, and no word to join them. */
export function besideHunger(x, n) {
  const w = wrong(x, x.e), q = x.q('FINE', mine(x), 'distinct', 'payer');
  return w && line(`{k} ${were(x.c.ask(q))} fined for ${w.ing}. {n} went without supper at least once.`, { ...w.fills,
    k: x.c.count(q, { unit: 'person' }), n }, [x.c.is(q, '>=', 2)]); }
