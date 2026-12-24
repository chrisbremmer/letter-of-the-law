// Is this reading what was typed? A second look at every law the clerk is about to show, by whichever reader made it. clerk.js calls
// faults().
// It knows no grammar. It looks at three things on their own: which way the law points, the figures, and the people, things, places and
// days that were named. A reading that points the wrong way is never offered. One with any fault is never shown as the law, only as a
// choice.
import { OBJ, PLACE, STATE, WHO, WIDE } from './words.js';
import { PEOPLE, PLACES, tokens } from './plain-words.js';
import { nounsIn, wordsIn } from './offline/nouns.js';

const set = (s) => new Set(s.trim().split(/\s+/)), re = (s) => new RegExp(`\\b(?:${s.trim().replace(/\s*\n\s*/g, '|')})\\b`);
const FORBIDS = set('ban schedule cap ration license'), ORDERS = set('require floor'), PAYS = set('subsidise bounty');

// ---- which way ---------------------------------------------------------------------------------------------------------------
const NO = re(`nobody|no|not|never|none|nothing|neither|nor|without|ban|bans|banning|forbid|forbids|forbidden|illegal|against the law
  against the rules
  outlaw|abolish|crime|offence|stop|end|prohibit|prohibits|prohibition|barred|cease|quit|fine|fined|jail|jailed|punish|punished|arrest
  arrested|prison|freeze|frozen|stitches`);
const MUST = re(`must|shall|should|has to|have to|needs? to|ought to|required|compulsory|mandatory|obliged|make sure|make everyone
  make people|gotta`);
const EVERY = /^(?:everyone|every \w+|each \w+|all \w+)\b|\bin (?:every|each)\b|\bwant (?:everyone|people|every|each|all)\b/,
  LIMIT = re(`only|unless|except|apart from|other than|but|limit|limits|limited|at most|more than|less than|over|under #money|maximum
  minimum|up to|cap|capped|licence|curfew`);
const OFFENDER = /^(?:anyone|whoever|those|if|a person|people who|fines?)\b|\b(?:caught|found)\b/,
  OR_ELSE = /\bor (?:else |you |they |it |is |will |pay |pays |a |an |be |get |face |go to |fine |of )*(?:#\w+|# \w+|fined?|jail\w*|prison)(?: fine)?/g,
  NOT_SHUT = /\b(?:no|not|never|nobody|none|nor|ban|banned|stop|forbid|forbidden|illegal|outlaw|crime|offence)\b(?: \w+){0,6} (?:clos\w+|shut\w*)\b|\b(?:clos\w+|shut\w*)\b(?: \w+){0,4} (?:is|are|be) (?:\w+ )?(?:not|banned|forbidden|illegal|outlawed)\b/;
const SHUT = /\b(?:clos\w+|shut\w*)\b/, OPEN = /\b(?:open\w*|trade|trading)\b/;
/** Orders that are written down as a ban on the opposite: to stay at home is not to go out. By the act that is forbidden. */
const HOME = re(`stay\\w*|home|indoors|inside|in|sleep|bed|return|back|off|away|out of`), QUIET = re(`quiet|silen\\w+|peace|sleep`),
  PENNED = re(`home|indoors|inside|in|locked|tied|penned|kept|keep`);
const TURNED = { loiter: HOME, leave: HOME, enter: re(`stay\\w*|home|out|off|away|leave|keep`), light: re(`out`), export:
  re(`stay\\w*|remain\\w*|kept|keep`), open: SHUT, noise: QUIET, music: QUIET, release: PENNED,
  work: re(`off|holiday|rest|resting|free`) };
/** A penalty named with no order in front of it: whoever does this pays, goes to jail, loses it. */
const PENALTY = re(`fined?|jail\\w*|prison|banish\\w*|exiled?|stocks|stitches|punish\\w*|costs? you|or else|pays?|repays?|refunds?|compensates?|loses?|or #money|or (?:a|an)`);
const REFUSE = re(`refuse|abstain|avoid|refrain|stop|leave alone`);
const PAID = re(`pay|pays|paid|paying|payment|reward|rewards|bounty|bounties|prize|earn|earns|give|gives|given|gets?|receives?|free
  subsid\\w+|grant|bonus|half price|help\\w*|cheap\\w*|fund|funds|allowance|costs?`);
const TAKEN = re(`(?:give|pay) (?:me|us)|tax\\w*|toll|duty|levy|charge|charged|fee|pays?|owes?|costs?|tithe`),
  TAX = re(`tax|taxes|taxed|taxing|toll|levy|tithe`),
  HANDED = /\b(?:hands?|give|gives|turn) (?:\w+ ){0,8}(?:over|up|to the town)\b|\b(?:belongs?|goes|go) to (?:the town|me|us)\b|\bpaid by\b/;
/** Somebody other than the town is told to pay. */
const OWES = /\b(?:anyone|whoever|everyone|people|who|rich|landlords?|merchants?|bakers?|bosses|shops?|sailors?|visitors?|must|shall|should|has to|have to)\b(?: \w+){0,6} (?:pays?|owes?|be fined|fined)\b/,
  TOWN = /(?<!\b(?:to|in|of|into|enter|entering|leaving|leave) (?:the |this |our )?)(?<!\bto (?:the|this|our) )\b(?:the )?town(?: \w+)? (?:pays?|gives?)\b|^(?:pay|give|reward)\b(?! (?:me|us|the town|the clerk)\b)/;
const done = (w) => new RegExp(`\\b(?:be|been|being|is|are|get|gets) (?:\\w+ly )?(?:${w})\\b`);
const DONE_TO = { evict: done('evicted|thrown out|kicked out|turned out'), dismiss: done('sacked|fired|dismissed'), insult: done('insulted'),
  cheat: done('cheated'), hire: done('hired|employed'), report: done('reported'), steal: done('robbed'), kill: done('killed') };
const ENDING = /\b(?:stop|end|no more|cancel|scrap|abolish|repeal|do not|quit|cease|undo|withdraw|remove)\b(?: (?:the|all|any|this|that))? (?:\w+ )?(?:pay\w*|tax\w*|bount\w+|rewards?|curfew|laws?|rules?|bans?)\b/;
const EACHONE = /\b(?:for|per) (?:every|each|any|all|a|an|dead)\b/, SUM = /#money/;

const KEPT = /\b(?:must|has to|have to|should|shall|needs? to) (?:all )?(?:be|stay|remain|keep) (?:wide )?(?:up|awake|sober)\b/;
const UNDONE = /\b(?:nobody|no one|no \w+) (?:is |are )?(?:may |can |must |shall |should |to |allowed |permitted |ever )*(?:be|stay|remain|go|stand)? ?(?:sober|awake|up|without)\b/;
/** 2: the law turns the text round. 1: it may. 0: it does not. */
function direction(rules, changes, text) {
  // "open at nine, not eight" and "do it or a fine" forbid nothing
  // nobody may be sober: everybody must drink
  const low = text.replace(/ ?, not #\w*/g, '').replace(UNDONE, 'everyone must drink sleep keep ').replace(KEPT, 'may not sleep drink'), no = NO.test(low.replace(OR_ELSE, '')), must = MUST.test(low) || EVERY.test(low), limit = LIMIT.test(low), shut = SHUT.test(low),
    open = OPEN.test(low); let bad = 0; const say = (n) => { bad = Math.max(bad, n); };
  if (ENDING.test(low) && !changes.length && !/\b(?:less|more|under|over|until|unless|working|bosses)\b/.test(low)) say(2);
  if (changes.some((c) => c.op === 'repeal') && !no &&
    !/\b(?:cancel\w*|scrap\w*|repeal\w*|remov\w+|undo\w*|drop\w*|revok\w+|delet\w+|withdr\w+|rid|again|legal\w*|lift\w*|forget|allow|allowed|reopen|over|gone|void|bin|tear|strike|struck|cross)\b/.test(low)) say(2);
  const unrefused = /\b(?:not|never|nobody|no \w+)\b.*\brefuse/.test(low);
  for (const r of rules) {
    if (unrefused && FORBIDS.has(r.do) && r.act !== 'custom') { say(2); continue; } const ban = FORBIDS.has(r.do), order = ORDERS.has(r.do), pays = PAYS.has(r.do), tax = r.do === 'tax', price = Boolean(r.amt) &&
      ['coin', 'sixpence', 'pct'].includes(r.amt.unit), turned = TURNED[r.act]?.test(low) || REFUSE.test(low) ||
      (must && !r.who && r.unless?.some((s) => s.at)), owes = OWES.test(low);
    if (r.act === 'open' && shut !== open) { if (shut ? (NOT_SHUT.test(low) && !/\b(?:fine|fined|jail)\b/.test(low) ? r.do === 'ban' : order ||
      r.do === 'schedule') : (ban && !no && !limit && !/\b(?:from|to|after|before|between)\b|,/.test(low)) ||
      (order && (no || /\bonly\b/.test(low)))) say(2); continue; }
    if (ban && !r.amt && !no && !limit && !turned && !(r.act === 'own' && /\bbelongs? to\b/.test(low))) say(r.pen && (owes || PENALTY.test(low)) ? 0 : must ? 2 : PAID.test(low) || EACHONE.test(low) ? 2 : 1);
    if (r.do === 'ban' && r.who && !r.unless && !r.when && !r.at && !r.obj?.includes?.('goods') && rules.length === 1 &&
      /\bonly\b|\bnobody (?:but|except)\b/.test(low) && !/\bnot\b/.test(low)) say(2);
    // "families cannot be evicted" is not a law about what families do
    if (r.who && DONE_TO[r.act]?.test(low)) say(2);
    if (order && ['enter', 'attend', 'loiter'].includes(r.act) &&
      /\b(?:stay|stays|keep|keeps|kept|remain|get|go) (?:\w+ )?(?:out|away|off)\b|\bleave\b/.test(low)) say(2);
    if (ban && r.act === 'sleep' && !no) say(2); if (order && r.act === 'work' &&
      /\b(?:day off|holiday|days off|rest|resting)\b/.test(low)) say(2);
    if (order && !r.amt && r.act !== 'custom') { if (turned && ['loiter', 'noise', 'music', 'release', 'leave'].includes(r.act)) say(2);
      if (!must) say(no || limit ? 2 : 1); else if (no) say(/\b(?:not|never|nobody)\b/.test(low) ? 2 : r.pen ? 0 : 1); }
    if (order && r.act === 'custom' && no && !must) say(2);
    // "whoever swears shall pay a shilling" does not tell anyone to swear
    if (r.do === 'require' && r.pen && OFFENDER.test(low) && !/\b(?:not|without|unless|refuses?|fails?|misses|absent|clos\w+|shut\w*|no)\b|\bor (?:else|pay|be|a)\b/.test(low)) say(2);
    if (r.amt && !price && !pays && !tax && r.amt.n > 0) { const top =
      /\b(?:maximum|at most|up to|only|no more|limit\w*|cap)\b/.test(low) || (no && /\b(?:more than|over|above)\b/.test(low)),
      foot = /\b(?:minimum|at least)\b/.test(low) || (no && /\b(?:less|fewer) than\b/.test(low)); if (order && top && !foot) say(2);
      if (ban && foot && !top) say(2); if (ban && must && !top && !no) say(2); if (order && !must && !foot) say(1); }
    if (pays && TAX.test(low) && !/\b(?:free|credit|half|spend|use)\b/.test(low)) say(2);
      if (pays && owes && !TOWN.test(low)) say(/\b(?:gets?|earns?|reward|receives?)\b/.test(low) ? 1 : 2);
      if (pays && !PAID.test(low) && !SUM.test(low)) say(1);
    if (tax && !TAKEN.test(low) && !HANDED.test(low) && !(r.to && /\b(?:gives?|shares?|donates?|hands?|loses?)\b/.test(low))) say(SUM.test(low) && !PAID.test(low) ? 1 : 2); if (tax && TOWN.test(low) && !TAX.test(low)) say(2);
      if (tax && no && !must && !/\bfined?\b/.test(low)) say(1);
    if (!pays && !price && !r.pen && !r.reward && EACHONE.test(low) && SUM.test(low)) say(2);
    if (r.do === 'cap' && /\b(?:double|triple|doubled|raise|increase)\b/.test(low) && !no && !limit) say(2);
      if (r.do === 'floor' && /\b(?:half|halve|halved|cut|reduce|lower)\b/.test(low) && !no) say(2);
    if (price && !tax && !pays && (r.act === 'sell' || r.act === 'rent' || r.act === 'buy' || r.act === 'pay' || r.act === 'earn')) {
      const more = /\b(?:more|over|above|higher|exceed\w*|maximum|at most|up to|cap)\b/.test(low),
        less = /\b(?:less|under|below|lower|cheaper|minimum|at least)\b/.test(low);
      const top = /\b(?:maximum|at most|up to|cap)\b/.test(low) || (more && no && !/\b(?:maximum|at most|up to|cap)\b/.test(low)) ||
        (less && !no && !/\b(?:minimum|at least)\b/.test(low)), foot = /\b(?:minimum|at least)\b/.test(low) || (less && no) ||
        (more && !no && !/\b(?:maximum|at most|up to|cap)\b/.test(low));
      if (more !== less && ((r.do === 'cap' && foot && !top) || (r.do === 'floor' && top && !foot))) say(2);
    }
  }
  return bad;
}

// ---- how much ----------------------------------------------------------------------------------------------------------------
const pence = (a) => (a.unit === 'sixpence' ? a.n * 6 : a.unit === undefined || a.unit === 'coin' ? a.n * 12 : null),
  PART = { half: 50, halve: 50, halved: 50, double: 200, doubled: 200, triple: 300, quarter: 25, third: 33, tenth: 10, fifth: 20, free:
  100, nothing: 0 };
/** Every figure in a rule, each with what it counts. */
function figures(r) {
  const o = [], put = (n, kind, own) => o.push({ n, kind, own }),
    take = (a, own) => { if (!a) return; if (typeof a === 'number') put(a * 12, 'sum', own);
    else if (a.unit === 'pct') put(a.n, 'pct', own); else if (!a.good && pence(a) !== null) put(pence(a), 'sum', own);
    else put(a.n, 'n', own); };
  take(r.amt, 'amt'); take(r.reward, 'reward'); for (const p of [].concat(r.pen ?? [])) if (p.kind === 'fine') take(p, 'pen');
    else if (p.n) put(p.n, 'n', 'days');
  if (r.weeks) put(r.weeks, 'weeks', 'weeks'); for (const s of [r, ...(r.unless ?? [])]) { for (const h of s.when?.hours ?? []) put(h,
    'hour', 'hour'); for (const c of s.if ?? []) if (c.n !== undefined) put(c.n, 'n', 'if'); } return o;
}
/** Sums typed and not in the law, and sums in the law that nobody typed. */
function sums(rules, changes, T, low, told) {
  const times = /\b(?:halve|half|double|triple)\b/.test(low) && changes.some((c) => c.set?.amt);
    const F = [...rules, ...changes.flatMap((c) => [c.set, c.scope].filter(Boolean))].flatMap(figures), some = (f) => F.some(f),
    near = (f, p) => f.kind === 'sum' && Math.abs(f.n - p) <= 6, lost = [], made = [];
  const hits = (t) => { const n = t.n; switch (t.w) {
    case '#money': return some((f) => near(f, t.p) || (f.own === 'if' && f.n * 12 === t.p)); case '#pct':
      return some((f) => f.kind === 'pct' && [n, 100 - n, 100 + n].includes(f.n));
    case '#hour': return some((f) => f.kind === 'hour' && [0, 1, 11, 12, 13, 23].includes((f.n - t.h + 24) % 24));
    default: return some((f) => (f.kind === 'hour' ? [0, 1, 11, 12, 13, 23].includes((f.n - n + 48) % 24) : f.kind === 'sum' ?
      near(f, n * 12) : f.kind === 'pct' ? [n, 100 - n, 100 / n].includes(f.n) : [n, n - 1, n + 1, n * 7, n * 4, n * 30].includes(f.n))) ||
      (n < 7 && rules.some((r) => [n, 7 - n].includes(r.when?.days?.length))) ||
      (n < 21 && rules.some((r) => r.who?.includes('child') || r.to?.includes('child') || (r.unless ?? []).some((s) => s.who?.includes('child')))); } };
  for (const t of T) if (t.w[0] === '#' && !(t.w === '#' && t.n === 1 && t.word) && !hits(t)) lost.push(t);
    if (/\b(?:half|double|triple|quarter|tenth|third|halve)\b/.test(low) && !T.some((t) => t.w === '#money') && !times &&
    !some((f) => f.kind === 'pct' || (f.kind === 'sum' && f.own !== 'pen'))) lost.push({ w: 'half' });
  const typed = (f) => T.some((t) => (t.w === '#money' ? near(f, t.p) : t.w === '#' ?
    (f.kind === 'sum' ? near(f, t.n * 12) : f.kind === 'weeks' ? [t.n, t.n * 4, t.n * 52].includes(f.n) :
    [t.n, t.n - 1, t.n + 1, t.n * 7, t.n * 30].includes(f.n)) : t.w === '#pct' ? [t.n, 100 - t.n, 100 + t.n].includes(f.n) : false));
  if (!times) for (const f of F) { if (f.kind === 'hour' || typed(f) || (f.own === 'pen' && f.n === 72)) continue;
    const words = Object.keys(PART).filter((w) => new RegExp(`\\b${w}\\b`).test(low)).map((w) => PART[w]);
    if (f.kind === 'pct' && (words.includes(f.n) || (f.n === 100 &&
      /\b(?:rise|raise|raised|increase|now|same|freeze|frozen|higher|up)\b/.test(low)))) continue;
      if (f.kind === 'sum' && f.n === 0 && words.length) continue;
    if (f.kind !== 'sum' && f.kind !== 'pct' && (f.n <= 1 ||
      /\b(?:week|month|year|fortnight|children|child|kids|dozen|day)\b/.test(low))) continue; if (told && f.own === 'amt') continue;
      made.push(f); }
  return { lost: lost.length, made: made.length };
}

// ---- who and what -------------------------------------------------------------------------------------------------------------
const SAME = [['noise', 'music', 'loiter'], ['drink', 'ale', 'gin', 'wine', 'tavern', 'tavernkeeper'],
  ['tavern', 'tavernkeeper', 'open'], ['bakery', 'baker', 'bread'], ['shop', 'shopkeeper', 'open', 'sell'],
  ['coin', 'tax', 'subsidise', 'earn', 'wealth'], ['unemployed', 'idle'], ['work', 'hire', 'pay', 'earn', 'idle', 'labour'],
  ['rubbish', 'dump', 'clean'],
  ['house', 'rent', 'household', 'home', 'raise', 'evict', 'landlord', 'tenant', 'live', 'loiter'], ['smuggler', 'smuggle'],
    ['thief', 'steal'], ['beggar', 'beg'], ['fisher', 'fish', 'boat', 'net'], ['hire', 'work', 'dismiss', 'employer', 'worker'],
    ['harbour', 'docks'], ['sleep', 'loiter'], ['guard', 'patrol', 'report'], ['street', 'loiter'], ['farmer', 'grain'],
    ['fire', 'candle', 'wood'],
  ['worker', 'work', 'pay', 'hire', 'dismiss'], ['employer', 'pay', 'hire', 'dismiss'], ['bucket', 'water'], ['market', 'sell', 'open'],
    ['kill', 'surrender', 'catch'], ['swap', 'sell'], ['give', 'subsidise', 'accept'], ['weapon', 'fight'], ['elder', 'if'],
    ['musician', 'music'], ['breed', 'own'], ['child', 'if'], ['open', 'shop'], ['luxury', 'cloth'], ['clean', 'dump'],
    ['cart', 'enter'], ['own', 'hoard'], ['rope', 'net']].map((l) => new Set(l));
const parts = (r) => [r.act, r.do, r.obj, r.who, r.at, r.to, r.is, r.about, r.amt?.good, r.amt?.each, r.if && 'if',
  (r.pen || ['coin', 'sixpence', 'pct'].includes(r.amt?.unit)) && 'coin',
  ...(r.if ?? []).flatMap((c) => [c.obj, c.k])].flat().filter(Boolean);
export const all = (rules) => rules.flatMap((r) => [...parts(r), ...(r.unless ?? []).flatMap(parts)]),
  wide = (k) => [k, ...(WIDE[k] ?? []), ...(WIDE[k] ?? []).flatMap((x) => WIDE[x] ?? [])];
export const met = (a, b) => a === b || wide(a).includes(b) || wide(b).includes(a) || SAME.some((s) => s.has(a) && s.has(b));
const PLAIN = set('a an the of for in on at to by with one no do not who is are people person something anything things goods everyone'),
  EVERYBODY = set('goods everyone household person worker item');
const label = (x) => wordsIn([OBJ[x]?.one, OBJ[x]?.many, WHO[x]?.many, PLACE[x]?.say, STATE[x]?.many,
  x.replace(/_/g, ' ')].filter(Boolean).join(' ')).filter((w) => !PLAIN.has(w));
const DAY = { mon: /\bmon/, tue: /\btue/, wed: /\bwed/, thu: /\bthu/, fri: /\bfri/, sat: /\bsat|weekend/, sun:
  /\bsun(?:day)?s?\b|sabbath|weekend/, weekend: /weekend|\bsat/, weekday: /weekday|\bmon|\bweek\b/, market_day: /market/, holy_day:
  /holy|sunday|church/, festival: /festiv|feast|fair|holiday/ };
const NAMED = [['mon', /\bmondays?\b/], ['tue', /\btuesdays?\b/], ['wed', /\bwednesdays?\b/], ['thu', /\bthursdays?\b/],
  ['fri', /\bfridays?\b/], ['sat', /\bsaturdays?\b/], ['sun', /\bsundays?\b/], ['', /\bweekends?|weekdays?\b/]];
const HOURS = /\b(?:nights?|morning|evening|afternoon|noon|midnight|dawn|dusk|dark|sunset|sunrise|overnight|curfew|daytime|late|early|bedtime|lunchtime)\b/,
  SEASON = /\b(?:winter|summer|spring|autumn)\b/;

/** Words that a careless ear takes for one of the names, and who the order is from. */
const SMALL = /\b(?:sales?|shall|(?:by order of|says|orders?) the (?:magistrate|court|law)|by law|shillings?|in this town|will)\b/g;
const NAMES = [...PLACES, ...PEOPLE].flatMap(([k, l]) => l.map((n) => [k, ` ${n} `])),
  WIDER = new Set(['street', 'square', 'shop', 'market', 'bakery', 'granary']);
const PENAL = { jail: /jail|prison|lock|imprison|arrest|days?\b/, seize: /seize|lose|loses|forfeit|taken|confiscat|give up|hand over/,
  banish: /banish|exile|leave|thrown out|kicked out/, shame: /stocks|shame|public/, labour: /work|labour|clean|scrub/, close:
  /clos|shut/, dismiss: /job|sack|dismiss|fired/, warn: /warn/ };
/** Said to somebody, and written down as done by them. */
const FOLK = PEOPLE.filter(([k]) => k !== 'rich' && k !== 'poor').map(([k, l]) => [k,
  new RegExp(`\\bto (?:(?:the|a|an|any|all|every|some|no|other) )?(?:${l.join('|')})\\b(?! (?:must|may|can|shall|should|not))`)]);
/** Names typed and not in the law, and names in the law that nobody typed. */
function names(rules, low, said) {
  const has = all(rules), keys = nounsIn(said.replace(SMALL, ' ')).map((n) => n.key), custom = rules.map((r) => r.words ?? '').join(' '),
    lost = keys.filter((k) => !has.some((x) => met(k, x)) && !label(k).some((w) => custom.includes(w)));
  const w = new Set(wordsIn(low)), made = [...new Set(rules.flatMap((r) => [r.obj, r.who, r.at, r.to, r.is,
    ...(r.unless ?? []).flatMap((s) => [s.obj, s.who, s.at, s.to, s.is])].flat().filter(Boolean)))]
    .filter((x) => !EVERYBODY.has(x) && !keys.some((k) => met(k, x)) && !(x === 'shopkeeper' && /\b(?:shops?|stores?)\b/.test(low)) &&
      !label(x).some((l) => w.has(l) || w.has(`${l}s`) || w.has(l.replace(/s$/, ''))) &&
      !(x === 'street' && /\b(?:out|outside|outdoors|curfew|home|indoors|inside|streets?)\b/.test(low)) &&
      !(x === 'child' && /\bunder|below|younger\b/.test(low)) && !(x === 'idle' && /\bwork|job\b/.test(low)));
  for (const [k, n] of NAMES) if (` ${low.replace(SMALL, ' ')} `.includes(n) &&
    !(WIDER.has(k) && k !== 'square' && k !== 'market' && k !== 'granary') && !has.some((x) => met(k, x)) &&
    !lost.includes(k)) lost.push(k);
  for (const r of rules) for (const p of [].concat(r.pen ?? [])) if (PENAL[p.kind] && !PENAL[p.kind].test(low)) made.push(p.kind);
  if (!/\bgives?|sold|belongs?|pays?|gets?\b/.test(low)) for (const [k, x] of FOLK) if (x.test(low) &&
    rules.some((r) => r.who?.includes(k)) && !rules.some((r) => r.to?.includes(k))) made.push(`to ${k}`);
    if (/\bto (?:\w+ ){0,5}(?:drunk|homeless|hungry)\b/.test(low) && rules.some((r) => r.is) && !rules.some((r) => r.to)) made.push('to');
  const days = [...new Set(rules.flatMap((r) => [r, ...(r.unless ?? [])].flatMap((s) => s.when?.days ?? [])))],
    hours = rules.some((r) => [r, ...(r.unless ?? [])].some((s) => s.when?.hours));
  if (days.some((d) => !DAY[d]?.test(low)) && !/\bto\b/.test(low)) made.push('day');
    if (!days.length && NAMED.some(([, x]) => x.test(low))) lost.push('day');
    else if (days.length) for (const [d, x] of NAMED) if (d && x.test(low) && !days.includes(d) && !days.includes('weekday') &&
    !days.includes('weekend')) lost.push(d);
  if (HOURS.test(low) && !hours && !rules.some((r) => r.act === 'custom')) lost.push('hours');
    if (hours && !HOURS.test(low) && !/#/.test(low) && !/\b(?:day|sleep|light)\b/.test(low)) made.push('hours');
    if (SEASON.test(low) && !rules.some((r) => J(r).includes('"season"'))) lost.push('season');
  if (/\b(?:lose|loses|jail\w*|prison|banish\w*|stocks|confiscated?|or else)\b/.test(low) && rules.length &&
    !rules.some((r) => { const l = [].concat(r.pen ?? []); return l.length &&
    !(l.length === 1 && l[0].kind === 'fine' && l[0].n === 6 && !/# ?money|#|fined?\b/.test(low)); })) lost.push('penalty');
  if (/\b(?:unless|except|without)\b/.test(low) && !rules.some((r) => r.unless || r.if || r.do === 'license' || r.when ||
    r.after)) lost.push('exception'); return { lost, made };
}
const J = JSON.stringify;

/**
 * What is wrong with a reading: { way: 0..2, sums: how many figures are lost or made up, names: how many names are }.
 * told: the clerk has said himself that a figure is his own. Changes to the book name a law, so only their way and sums are looked at.
 */
export function faults({ rules = [], changes = [] }, said, told = false) {
  said = String(said).replace(/\b(?:and )?not a (?:farthing|penny) (?:more|less)\b/gi, ' and no more');
  // "one shilling, not two": the second is what it is not
  const T0 = tokens(said) ?? [], no = (i) => T0[i]?.w === 'not' && /^(?:,|and)$/.test(T0[i - 1]?.w ?? '') && T0[i + 1]?.w[0] === '#' && T0.slice(0, i).some((x) => x.w[0] === '#');
  const T = T0.filter((t, i) => !no(i + 1) && !no(i) && !no(i - 1)), low = T.length ? T.map((t) => (t.w === '#' ? '#' : t.w)).join(' ') : wordsIn(said).join(' ');
  const s = sums(rules, changes, T, low, told), n = changes.length || !rules.length ? { lost: [], made: [] } :
    names(rules, low, T.map((t) => t.w).join(' ') || said);
  return { way: direction(rules, changes, low), sums: s.lost, madeUp: s.made, names: n.lost.length, made: n.made.length, why:
    [...n.lost, ...n.made] };
}
export const clean = (f) => !f.way && !f.sums && !f.madeUp && !f.names && !f.made;
/** What the statistical reader is known to turn about without noticing: "only", an hour that may be either, and laws about laws. The
 * grammar is not asked this. */
export const slippery = (said) => { const T = tokens(said); return !T ||
  T.some((t, i) => /^(?:only|danc\w+|dance|part(?:y|ies))$/.test(t.w) || (/^laws?$/.test(t.w) && i > 2) ||
  (t.w === '#hour' && !t.half && t.h <= 12) || (t.w === '#' && t.n <= 12 &&
  /^(?:after|before|until|at|by|past|from|between)$/.test(T[i - 1]?.w ?? '') &&
  !/^(?:year|month|week|day|shilling)/.test(T[i + 1]?.w ?? ''))); };
