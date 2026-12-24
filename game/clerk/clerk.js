// Mr Tench. Turns whatever a player types into a law that can be sealed, or into laws to choose from. sim/worker.js makes one for each town.
// It must always return something: every rule it hands out has passed validateRule and runs, and has been through the translator.
// The offline reader is one source among several. If it fails, the pocket book, the wishes and the noun shelf still keep the promise.
import { applyChange, canon, clashList, describeChange, findLaws, fromShort, habitOk, needs, parts, settle, validateChange, validateReply,
  validateRule } from './rules.js';
import { ACT, OBJ, PLACE, STATE, STREETS, WHO, WIDE } from './words.js';
import { read as hearOut, ready } from './offline/index.js';
import { namesIn, nounsIn, plainly, wordsIn } from './offline/nouns.js';
import { mentions, open, pocket, shelf, speaksOf, wish } from './shelf.js';
import { plain } from './plain.js';
import { unframe } from './plain-frame.js';
import { toll } from './penalty.js';
import { account, leftOut } from './account.js';
import { skim } from './plain-skim.js';
import { against, astray, fated, guess, inKind } from './guess.js';
import { mended } from './mends.js';
import { goal, safe } from './goals.js';
import { clean, faults, slippery } from './check.js';
import { isVerb } from './literal.js';
import { spotMask } from '../sim/data.js';
import { money } from '../story/text.js';

/** The statistical reader is only taken at its word above this. Chosen with tests/clerk/doubt.mjs: of the first readings above it that no
 * check faults, none of 72 was a real misreading; below it there were some. */
export const SURE = 0.8;
const J = JSON.stringify, uniq = (l) => [...new Set(l)], LONGEST = 400;
const FINED = new Set(['ban', 'require', 'cap', 'floor', 'ration', 'schedule', 'license']), PAYS = new Set(['subsidise', 'bounty']);

// ---- do two rules touch the same act? ---------------------------------------------------------------------------------
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], DAYS =
  { weekend: ['sat', 'sun'], weekday: WEEK.slice(0, 5), market_day: ['sat'], holy_day: ['sun'] };
const DEAD = new Set(['kill', 'surrender', 'catch']);
const wide = (o) => [o, ...(WIDE[o] ?? []).flatMap((x) => [x, ...(WIDE[x] ?? [])])];
const share = (a, b) => !a || !b || a.some((x) => b.includes(x));
const hoursOf = (w) => { if (!w?.hours) return null; const o = []; for (let h = w.hours[0]; h !== w.hours[1]; h = (h + 1) % 24) o.push(h);
  return o; };
/** Same act, and things, people, places and hours that meet. A new law replaces an old one it overlaps, unless the player keeps both. */
export function overlaps(ruleA, ruleB) {
  const [a, b] = [ruleA, ruleB].map(canon), act = (r) =>
    (r.do === 'bounty' && DEAD.has(r.act) ? 'surrender' : r.act ?? (r.do === 'ration' ? 'buy' : r.do));
  const things = (r) => (r.obj ? [].concat(r.obj).flatMap(wide) : null), who = (r) =>
    (!r.who || r.who.includes('everyone') || r.who.includes('household') ? null : r.who);
  const days = (r) => r.when?.days?.flatMap((d) => DAYS[d] ?? [d]);
  const places = () => { if (!a.at || !b.at) return true; const x = spotMask(a.at), y = spotMask(b.at); return share(a.at, b.at) ||
    (x & y) !== 0; };
  // a reward and a limit on what is handed in are two halves of one plan
  const limits = (x, y) => PAYS.has(x.do) && y.do === 'cap' && y.amt?.unit === 'item';
  return !limits(a, b) && !limits(b, a) && act(a) === act(b) && share(things(a), things(b)) && share(who(a), who(b)) && places() &&
    share(hoursOf(a.when), hoursOf(b.when)) && share(days(a), days(b));
}

// ---- the nearest law that runs --------------------------------------------------------------------------------------------
const without = (r, k) => { const q = { ...r }; delete q[k]; return q; };
const COARSE = { cod_row: 'docks', net_lane: 'docks', harbour: 'docks', beach: 'docks', granary: 'docks', lighthouse: 'docks',
  hook_street: 'market', well_lane: 'market', square: 'market',
  shop: 'market', bakery: 'market', bell_street: 'hill', chapel_rise: 'hill', church: 'hill', courthouse: 'hill', mill: 'hill' };
/** Known by what they did. */
const CRIME = { smuggler: 'smuggle', thief: 'steal' };
const SAY_AT = { docks: 'the whole quay', market: 'the whole market', hill: 'the whole hill' };
const ROLE = { shopkeeper: 'shops', employer: 'employers', worker: 'workers', tenant: 'tenants', merchant: 'merchants', owner: 'owners' };
const fine = (n) => ({ kind: 'fine', n });
/** A fine in shillings has no unit in the rule language; put() works on amounts. */
const penOf = (pen, put) => { if (pen.kind !== 'fine' || pen.unit) return pen; const { unit, ...rest } = put({ ...pen, unit: 'coin' });
  return unit === 'coin' ? rest : { ...rest, unit }; };
/** A sum in sixpences, as an amount in the rule language. */
const sum = (six) => { const n = Math.max(1, Math.min(1998, Math.round(six))); return n % 2 ? { n, unit: 'sixpence' } :
  { n: n / 2, unit: 'coin' }; };

/**
 * Laws one step easier for the engine than r, least loss first: [rule, what was given up]. Some may be nonsense; fit() checks.
 * A note starting with ~ is a figure filled in and no loss. One starting with ! makes the law cover people or cases the player left out.
 */
function easier(r, facts) {
  const o = [], put = (q, note) => o.push([q, note]), a = r.amt, one = Array.isArray(r.obj) ? null : r.obj;
  const swap = (act, note, more = {}) => put({ ...without(r, 'to'), act, ...more }, note && `!${note}`);
  if (r.pen && (Array.isArray(r.pen) || r.pen.kind !== 'fine' || r.pen.unit === 'item')) {
    const first = Array.isArray(r.pen) && r.pen.find((x) => x.kind === 'fine' && x.unit !== 'item');
    put({ ...r, pen: first ? { ...first } : fine(6) }, first ? 'I count one offence at a time. The first fine stands for all.' :
      'I can only fine, for now. I have put six shillings.');
  }
  if (r.pen?.to) put({ ...r, pen: without(r.pen, 'to') }, 'Fines go to the town.');
  if (r.reward !== undefined) put(without(r, 'reward'), 'I have left out the reward for reporting it.');
  if (a?.good) put({ ...r, amt: { n: 1, unit: 'coin', ...(a.per && { per: a.per }) } },
    `I cannot hand out ${OBJ[a.good].many}. I have put a shilling.`);
  if (a?.of && a.unit === 'pct' && (a.of === 'now' || a.of === 'usual' || a.of === 'last')) {
    const good = OBJ[one]?.goods?.[0], known = r.act === 'rent' ? facts.rent : r.act === 'sell' || r.act === 'buy' ? facts.price?.[good] :
      null;
    if (known?.[a.of] > 0) put({ ...r, amt: sum(known[a.of] * a.n / 100) },
      `~I have worked out the sum as it stands today: ${money(Math.max(1, Math.round(known[a.of] * a.n / 100)))}.`);
  }
  if (a?.of && one === 'goods') put({ ...r, obj: 'bread' }, '!I can hold one price at a time. I have put bread.');
  // the shops have no geese: he pays for one
  if (r.do === 'subsidise' && !r.act && a?.unit === 'item' && BEASTS.has(one)) put({ ...r, act: 'buy', amt: { n: 100, unit: 'pct' } }, 'I have none to hand out. The town can pay the whole price of one.');
  if (r.act === 'raise') { swap(one === 'house' ? 'rent' : 'sell', a?.unit === 'time' ? 'I cannot count how often. I have held it where it stands today.' : '', { do: 'cap', amt: { n: 100, unit: 'pct', of: 'now' } }); }
  if (a?.each) put({ ...r, amt: without(a, 'each') }, 'I count each person, not each house.');
  if (r.when?.season || r.when?.weather) { const w = without(without(r.when, 'season'), 'weather');
    put(Object.keys(w).length ? { ...r, when: w } : without(r, 'when'), '!I cannot wait for the weather. It holds every day.'); }
  if (r.when?.days?.some((d) => d === 'market_day' || d === 'holy_day' || d === 'festival')) put({ ...r,
    when: { ...r.when, days: uniq(r.when.days.map((d) => (d === 'market_day' ? 'sat' : 'sun'))) } }, 'I have put the day of the week.');
  if (r.unless) put(r.unless.length > 1 ? { ...r, unless: r.unless.slice(0, -1) } : without(r, 'unless'),
    '!I have had to leave out an exception.');
  if (r.at?.length === 1 && COARSE[r.at[0]]) put({ ...r, at: [COARSE[r.at[0]]] }, `!I can only speak for ${SAY_AT[COARSE[r.at[0]]]}.`);
  if (r.at?.includes('tavern') && !r.who) put({ ...without(r, 'at'), who: ['tavernkeeper'] },
    `${['open', 'sell', 'noise', 'music'].includes(r.act) ? '' : '!'}It covers whoever keeps a tavern, wherever they stand.`);
  if (r.at) put(without(r, 'at'), r.at.some((x) => STREETS.has(x) || x === 'street') ? '!It holds everywhere, not only in the street.' :
    '!It holds everywhere, not only there.');
  if (r.if) put(without(r, 'if'), '!I have had to leave out the condition.');
  if (r.after) put(without(r, 'after'), '!It holds at all times, not only afterwards.');
  // whoever has nothing is the nearest he has to the homeless, the hungry and the widow
  if (r.do === 'subsidise' && !r.who && r.is?.some((x) => /homeless|hungry|ragged/.test(x))) put({ ...without(r, 'is'), who: ['poor'] }, '!I cannot see that from here. I can see who is poor.');
  if (r.do === 'subsidise' && r.who?.some((x) => /widow|orphan|elder/.test(x))) put({ ...r, who: ['poor'] }, `!I cannot pick out ${r.who.map((x) => WHO[x].many).join(' or ')}. I can see who is poor.`);
  if (r.act === 'leave' && !r.obj && r.do === 'require' && (r.who || r.is) && (!r.at || r.at[0] === 'town')) put({ ...without(r, 'at'), do: 'ban', act: 'live' }, 'I cannot show them the boat.');
  if (r.act === 'leave' && !r.obj && ['ban', 'require'].includes(r.do)) put({ ...without(without(r, 'at'), 'obj'), act: 'custom', words: `leave ${r.at ? (PLACE[r.at[0]]?.say ?? 'town').replace(/^(?:in|on|at) /, '') : 'town'}` },
    'It is a habit. I count who does it, and it changes nothing else.');
  if (r.is) put(without(r, 'is'), '!It covers everybody, whatever state they are in.');
  // a sale has two sides: "nobody may sell gin to children" is "children may not buy gin"
  if (r.do === 'ban' && r.act === 'sell' && r.to && !r.for) { const who = r.to.filter((x) => WHO[x]), is = r.to.filter((x) => STATE[x]);
    if (!who.length !== !is.length) put({ ...without(without(without(r, 'to'), 'who'), 'is'), act: 'buy', ...(who.length ? { who } : { is }) },
      '!I can only see who buys. The fine is for them.'); }
  if (r.act === 'report' && CRIME[r.about]) put({ ...r, about: CRIME[r.about] }, '');
  if (r.act === 'moor') put({ ...without(r, 'obj'), act: 'enter', at: ['docks'] }, 'I cannot see a boat tie up. It covers whoever comes onto the docks.');
  if (r.that) put(without(r, 'that'), '!It covers all of them.');
  if (r.to) put(without(r, 'to'), '!It does not say to whom.');
  // whom the engine cannot pick out, the player's own words can: "knock before entering if a parent"
  if (r.act === 'custom' && r.who?.length === 1 && WHO[r.who[0]] && !/ if /.test(r.words)) { const one = { child: 'child', thief: 'thief' }[r.who[0]] ?? r.who[0], words = `${r.words} if ${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`;
    if (habitOk(words)) put({ ...without(r, 'who'), words }, ''); }
  if (r.who) put(without(r, 'who'), ROLE[r.who[0]] ? `!I cannot pick out ${ROLE[r.who[0]]}. It covers everybody.` :
    '!It covers everybody.');
  // the act itself, when what is left cannot be seen by the engine
  if (r.act === 'release') swap('own', 'I cannot tell who let one out. It covers keeping them.');
  if (r.act === 'wear' || r.act === 'carry') swap('own', 'I count what they keep, not what they have on.');
  if (r.act === 'music' || r.act === 'fight' || r.act === 'insult' || r.act === 'gather') swap('noise',
    'I can hear it from here. I cannot see it.', { obj: undefined, amt: undefined, do: r.do === 'cap' ? 'ban' : r.do });
  if ((r.act === 'loiter' || r.act === 'enter' || r.act === 'leave') && r.when && !r.at?.includes('home')) swap('open',
    'I cannot see who is out. I can see what is open.', { obj: undefined });
  if (r.act === 'lend' || r.act === 'borrow') swap('give', 'I can see a gift. I cannot see a loan.');
  if (r.act === 'smuggle') swap('import', 'It covers what is landed, by anybody.', { obj: r.obj ?? 'goods' });
  if (r.do === 'require' && r.act !== 'own') put({ ...without(without(without(r, 'pen'), 'amt'), 'reward'), do: 'bounty',
    amt: { n: 1, unit: 'coin' } }, '!I cannot make anybody do it. I can pay a shilling to whoever does.');
  return o;
}

// ---- small helpers for the sheet ----------------------------------------------------------------------------------------
const four = (rule) => { const { law, fine: f, informer, ends } = parts(rule); return { law, fine: f, informer, ends }; };
const lawText = (l) => l.map((p) => p.law).join(' ');
const NIGHT = (w) => w?.hours && (w.hours[0] >= 18 || w.hours[0] < 4);
function pictures(rules, struck) {
  const o = []; for (const r of rules) {
    o.push(...(r.obj ? [].concat(r.obj) : r.who?.length ? r.who : r.act ? [r.act] : []));
    if (r.amt?.each === 'household') o.unshift('house');
    if (['coin', 'sixpence', 'pct'].includes(r.amt?.unit) && r.do !== 'license') o.push('coin');
    if (r.do === 'ban' || r.do === 'schedule') o.push('crossed'); if (NIGHT(r.when)) o.push('moon');
  }
  if (struck) o.push('crossed'); return uniq(o).slice(0, 5);
}
const asCoins = (a) => (a?.unit === 'coin' ? a.n * 2 : a?.unit === 'sixpence' ? a.n : null);
/** "from 12 shillings to 6" */
function moved(was, now) {
  const a = asCoins(was), b = asCoins(now); if (a === null || b === null || a === b) return null;
  return a % 2 || b % 2 ? `from ${money(a)} to ${money(b)}` : `from ${a / 2} ${a === 2 ? 'shilling' : 'shillings'} to ${b / 2}`;
}
const shelve = (book) => (book ?? []).filter((l) => !l.end).map((l) =>
  ({ id: l.id, text: l.text ?? l.typed ?? '', rules: l.rules, ...(l.asleep ? { asleep: l.asleep } : {}) }));
// never half an emoji
const cut = (text) => { const s = String(text ?? '').slice(0, LONGEST); return /[\ud800-\udbff]$/.test(s) ? s.slice(0, -1) : s; };
/** The reader hears every coin as a shilling. Pence go to it as a number of coins nobody typed, and come back as sixpences, the smallest sum there is. */
const PENCE = /\b(?:(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -])?(sixpences?|tuppence|twopence|threepence|fourpence|tenpence|pence|pennies|penny)\b/i;
const FIGURE = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' '), LUMP =
  { tuppence: 2, twopence: 2, threepence: 3, fourpence: 4, tenpence: 10, sixpence: 6, sixpences: 6 };
function pence(text) {
  const m = PENCE.exec(text); if (!m) return null;
  const word = (m[1] ?? 'a').toLowerCase(), n = +word || Math.max(1, FIGURE.indexOf(word)), stand =
    [7, 11, 13, 17].find((x) => !text.includes(String(x))) ?? 19;
  return { stand, words: m[0], text: text.replace(m[0], `${stand} coins`),
    six: Math.max(1, Math.ceil(n * (LUMP[m[2].toLowerCase()] ?? 1) / 6)),
    rough: n * (LUMP[m[2].toLowerCase()] ?? 1) % 6 > 0 };
}
/** Ways of putting it that the reader is known to miss, in words it knows. */
const reword = (text) => text
  .replace(/\bfir(?:e|es|ing) (?=(?:some ?one|any ?one|somebody|anybody|people|staff|workers?|an? \w+er)\b)/gi, 'dismiss ')
  .replace(/\b(?:any ?one|any ?body|whoever|every ?one|people)(?: who (?:is|are))? (?:caught|found|seen) with (.+?) (?:pays?|(?:is|are|gets?) fined|must pay|will pay|owes?) (?:a fine of )?(\d+)(?: (?:shillings?|coins?))?/gi, 'nobody may keep $1, fine $2 shillings')
  .replace(/\b(no ?body|no one|any ?one|every ?one|people|those|all) (?:who (?:is|are) )?(?:under|below|younger than) (?:the age of )?1?\d\b(?! (?:shill|coin|pence|pound))/gi,
  (_, who) => (/^no/i.test(who) ? 'no children' : 'children'));
const FOREIGN_COIN = /[£$€¥]|\b(?:pounds?|dollars?|euros?|bucks?|quid|dollar|yen)\b/i;

// ---- remarks ---------------------------------------------------------------------------------------------------------------
const NO_ROPE = 'This office has no rope. It has fines, taxes and licences.';
const REMARKS = [
  [/^\W*(?:hi|hello|hey|hiya|yo|good (?:morning|evening)|test|testing)\W*$/i, 'Good morning. I am ready when you are.'],
  [/^\W*(?:please )?(?:fire|sack|dismiss|remove|depose|overthrow|replace|get rid of|down with|vote out|kick out) (?:the |our |this )?(?:mayor|magistrate)\b/i,
    'You are the magistrate. I would have to ask you to sign it.'],
  [/\bi am (?:now )?(?:the |your )?(?:king|queen|emperor|god|boss|lord|mayor)\b|\bim (?:the )?(?:king|queen|mayor|boss)\b/i, 'I have noted the title. It has no law in it.'],
  [/^\W*(?:no|end|abolish) (?:more )?(?:jail|prison)\b|^\W*(?:let|set|free|release)\b.*\b(?:jail|prison|prisoners?|free)\b.*$|\bprisoners?\b.*\b(?:released|free|pardoned)\b/i, 'The cell opens by itself when the days are up. I can change what puts people in it.'],
  [/^\s*(?:who|what|why|how|when(?! (?:its|it|there|the|a|an|any\w*|some\w*|people|you|it|no\w*|every\w*|more|bread|rats?)\b)|where|is it|are you|do you|can you)\b|\?\s*$/i, 'That is a question. I can only nail up answers.'],
  [/\b(?:kill|murder|execute|hang|behead|shoot|stab|torture|burn|drown|death)\b/i,
    NO_ROPE],
  [/\b(?:f+u+c+k\w*|sh[i1]t\w*|arse\w*|ass(?:hole)?s?|b[i1]tch\w*|penis\w*|dicks?|cocks?|willy|boobs?|tits?|vagina|butts?|bums?|sex\w*|naked|nude|poo+p?\w*|pee\w*|piss\w*|wee|fart\w*|bollocks|wank\w*)\b/i,
    'I have written that down exactly. I cannot find the offence in it.'],
  [/^\W*\d[\d\W]*$/, 'That is a number. I need to know of what.'],
];
const SAY = {
  blank: 'The sheet is blank. I have checked both sides.', drawn: 'That is a drawing. I can only enforce words.',
    letters: 'I can see that this is a law somewhere. I cannot read it here.',
  gibberish: 'I can read every letter of this. I cannot read the word.',
    long: 'I have read to the bottom of the sheet. I did not meet a law.', none: 'I can make no law of this. I can post any of these.',
  person: 'A law cannot name a person. It can name what people do.', verb: 'You have named the thing. I need to know what about it.',
    cannot: 'I cannot enforce that. I can enforce these.', words: 'I have no law for that. I can write down your own words, and count.',
  // more than one reading, or none he would swear to: the player is asked
  two: 'This can be read more than one way. I would rather ask.', doubt: 'I am not certain of this one. Which of these did you mean?',
    near: 'I cannot enforce that to the letter. This is as near as I can come.', already: 'That is the law already. I can change it.',
  missing: 'I cannot put all of this in the law, and what is missing matters. Is this what you meant?', penalty: 'The town has no such penalty. I can offer the nearest.',
  half: 'I can enforce only a part of this. The rest I have written beside it.',
  change: 'I found the law. I cannot make that change to it.', noLaw: 'I find no law like that in the book. I can strike out one that is in it.',
    bare: 'I find no law like that in the book. I can offer these.',
    foreign: 'This is not in English. I have done what I could with a dictionary.',
  // what is allowed anyway, what stands anyway, a sum smaller than his books hold, and words he had no use for
  free: 'No law in the book forbids that, so it is allowed already. I can offer more than that.',
    unasked: 'No law in the book orders that, so nobody has to. I can go further than that.',
    stands: 'That law is in the book. It stays there until you strike it out.', small: 'I keep the books in sixpences, and nothing smaller. Which sum is it to be?',
    part: 'I have not understood every word of this. This is what I could use.', noTax: 'There is no tax in the book. Nobody owes you anything.',
  drawing: 'I take this for a drawing of a law. I have put it in words.',
    sketch: 'You have drawn the thing. You have not drawn what about it.' };
const PLAIN = new Set(wordsIn(`a an the and or of in on at to for by with from as is are be do not no must may can shall should will all any every each everyone everybody nobody people person law rule
  town this that it they he she you we i me my your our their his her than then if so but who what more less have has get make made let stop please want need like just very too ban banned illegal free only always never`));
const speaks = (text) => wordsIn(text).some((w) => PLAIN.has(w));

// ---- is this what was said? The reader can be sure and wrong ------------------------------------------------------------------
const FORBIDS = /\b(?:no|not|nobody|none|nothing|never|nor|neither|without|ban\w*|forbid\w*|prohibit\w*|illegal|outlaw\w*|stop\w*|end|clos\w*|shut\w*|dont|cant|cannot|wont|mustnt|shouldnt|only|unless|except|fined?|jail\w*|punish\w*|crime|limit\w*|less|fewer|lock\w*|abolish\w*|curfew|quiet|silence)\b/;
const ORDERS = /\b(?:must|shall|should|has to|have to|needs? to|gotta)\b/, KEEPS =
  /\b(?:keep\w*|kept|own\w*|have|has|hold\w*|gets?|needs?|with|carry|mandatory|compulsory|stock\w*|stor\w*|buy)\b/;
const LIMITS = /\b(?:only|at most|more than|less than|max\w*|limit\w*|up to|under|over|older|younger|aged?|fewer than|at least)\b/;
const OWES = /\b(?:any(?:one|body)|whoever|every(?:one|body)|people|who)\b.*\b(?:pays?|fined|owes?)\b|\bmake\b.*\bpay\b/, DAY =
  /\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:days?)?\b|day|week|sabbath|market|holy|festival/;
const label = (x) => wordsIn([OBJ[x]?.one, OBJ[x]?.many, ACT[x]?.say, ACT[x]?.ing, ACT[x]?.done, WHO[x]?.many, PLACE[x]?.say,
  x].filter(Boolean).join(' ')).filter((w) => !PLAIN.has(w));
/** Does the rule speak of what the text speaks of, and point the same way? keys: the nouns in the text. */
function sensible(rules, said, keys) {
  const low = said.toLowerCase().replace(/['’]/g, ''), w = new Set(wordsIn(said)), must = ORDERS.test(low) && !FORBIDS.test(low);
  const named = keys.length ? rules.some((r) => keys.some((k) => speaksOf(r, k)))
    : rules.some((r) => r.when || r.act === 'custom' || [...mentions(r)].some((m) => m !== 'everyone' && label(m).some((x) => w.has(x))));
  return named && rules.every((r) => !(r.do === 'ban' && must) &&
    !(r.do === 'require' && r.act === 'own' && !KEEPS.test(low.replace(/\b(?:has|have|needs?) to\b/g, 'must')))
    && !(r.when?.days && !DAY.test(low)) && !(PAYS.has(r.do) && OWES.test(low) && !/\btown\b.*\bpays?\b/.test(low))
    && !(r.do === 'ban' && !r.if && !r.when && !r.who?.includes('child') && LIMITS.test(low) && /\d/.test(low)));
}
/** Does it say the opposite of what was typed, or leave out the sum? Such a reading is not even offered. */
const contrary = (c, said) => { const f = faults(c, said); return f.way > 1 || f.sums > 0; };
/** The work of a trade falls on the trade: "shops must be open on Sundays" is no order to the fishers. */
const TRADE = { open: { shop: 'shopkeeper', '': 'shopkeeper' }, make: { bread: 'baker', cake: 'baker', ale: 'tavernkeeper', cloth: 'weaver', bucket: 'smith' }, sell: { bread: 'baker', cake: 'baker', fish: 'fisher', ale: 'tavernkeeper', gin: 'tavernkeeper' }, fish: { fish: 'fisher', '': 'fisher' }, catch: { fish: 'fisher' } };
const ANYBODY = /\b(?:every ?(?:one|body|man|woman|person|citizen|resident|household|house|family)|each (?:person|household|family)|people|citizens|all of (?:you|us)|you|we|they|households|families|any ?one|any ?body|whoever)\b/i;
/** A loss as he owns up to it. The grammar and the reader hand over bare words. */
const owned = (l) => { const mine = (x) => /^I have left out “/.test(x), bare = l.flatMap((x) => (mine(x) ? [...x.matchAll(/“([^”]*)”/g)].map((m) => m[1]) : /^[A-Z“~].*[.”]$/.test(x) ? [] : [x]));
  return [...l.filter((x) => !mine(x) && /^[A-Z“~].*[.”]$/.test(x)), ...(bare.length ? [leftOut(uniq(bare).filter((x, i, all) => !all.some((y) => y !== x && y.includes(x))))] : [])]; };
/** The kind of law a player wants rid of, when the book has none of it. He is not offered a new one. */
const undone = (said) => (/\btax/i.test(said) ? new Set(['tax']) : /\b(?:pay|bount|reward|money)/i.test(said) ? PAYS : /\b(?:ban|forbid)/i.test(said) ? FINED : new Set());
/** An order to do somebody harm. What is done to rats is the pocket book's business. */
const ROPE = /^\W*(?:please )?(?:kill|murder|execute|hang|behead|shoot|stab|torture|burn|drown|whip|flog)\b/i;
/** "Geese must obey the law": an order to somebody who cannot read it. */
const BEASTS = new Set(['rat', 'cat', 'dog', 'pig', 'chicken', 'goose', 'duck', 'gull', 'goat', 'horse', 'animal', 'fish']);
function toBeast(said) {
  const m = /^\W*(?:all |every |the |any |no |each )*([a-z]+) (?:must|have to|has to|may|can|should|shall|need to|are now|are not allowed)(?: not)? (?!be\b)[a-z]+/i.exec(said);
  const n = m && !namesIn(m[1]) && !/\b(?:shillings?|coins?|paid)\b/i.test(said) ? nounsIn(m[1])[0] : null;
  return n && BEASTS.has(n.key) ? n.key : null;
}

/** One of each feature's plainest uses, to learn from `runs` which features the reader may count on. */
const PROBES = ['ban noise at=church', 'ban sell food un.obj=bread', 'require work amt=4h/day', 'cap rent house amt=50%@now',
  'ban steal pen=jail:3', 'ban steal pen=seize', 'ban steal pen=shame', 'ban loiter at=market',
  'ban work is=drunk', 'ban export grain if=price:bread>2', 'cap make bread amt=20i/day', 'ban raise house',
    'require custom words="walk on the left"', 'ban work who=child', 'ban rent house to=sailor', 'tax sell ale amt=1c to=poor',
  'bounty surrender rat amt=1i~ale', 'ban steal pen=warn,fine:6', 'ban release goose', 'require own cat amt=1i#household',
    'require own bucket amt=1i#household', 'require pay', 'ban sell ale aft=theft', 'ban patrol', 'floor evict amt=7d',
  'cap own shop amt=1i', 'ban mislabel', 'first buy who=poor', 'ban cheat', 'cap sell bread amt=100%@cost', 'ban marry',
    'ban own fish if=kept>2', 'ban open w=storm', 'ban noise at=cod_row', 'ban moor'];
const NO_FACTS = { day: 0, price: {}, rent: { now: 0, usual: 0, last: 0 }, wage: 0, blocks: {} };
const HOUSE = ['ban noise h=22-6', 'subsidise buy bread amt=50%', 'ban breed rat', 'ban export grain'];
const TOPIC = { rats: 'rat', noise: 'noise', blaze: 'fire', bread: 'bread', sailors: 'drink', rents: 'house', cove: 'smuggler',
  geese: 'goose', hoarding: 'food', unpaid: 'work' };

/** trouble(error, text): told when a reading broke down. The player still gets something to seal, and a test must hear of it. */
export function createClerk({ runs, translate, facts, trouble = () => {} }) {
  let have = null;
  /** Features built for at least one case. The reader leans on this, and every rule is asked about again on its own. */
  function built() {
    if (have) return have; have = new Set();
    for (const r of PROBES.flatMap(fromShort)) { const lacks = new Set(runs(r).missing);
      for (const f of needs(r)) if (!lacks.has(f)) have.add(f); }
    return have;
  }
  const today = () => { try { return facts() ?? NO_FACTS; } catch { return NO_FACTS; } };

  /** One question to the clerk: the town's figures are looked up once, and nothing is remembered afterwards. */
  function desk(ctx = {}) {
    const F = today(), book = shelve(ctx.book), problem = typeof ctx.problem === 'string' ? { id: ctx.problem } : ctx.problem ?? {},
      topic = TOPIC[problem.id];
    /** What was typed, and the penalty that was taken off it to be read by itself. Both only while a text is being read. */
    let spoken = '', heardAs = '', owed = null;
    /** What the text asks for besides the rule itself: the penalty it names, and the trade whose work it is. */
    function asked(r, m) {
      if (!FINED.has(r.do)) return r; let q = r;
      if (owed && (!q.pen || J(q.pen) === J(fine(6)))) { q = { ...q, pen: owed.pen }; if (owed.near) m.left.push(owed.near); else if (owed.note) m.guesses.push(owed.note); }
      const o = [].concat(q.obj ?? []), who = q.do === 'require' && !q.who && !q.is && !q.if && o.length < 2 && !ANYBODY.test(spoken) && TRADE[q.act]?.[o[0] ?? ''];
      if (who) { const { obj, ...rest } = q, x = { ...(q.act === 'open' ? rest : q), who: [who] }; if (enact(settle(x).rule)) { q = x; if (!(who === 'shopkeeper' && /\b(?:shop|store|business)/i.test(spoken))) m.guesses.push(`That is the work of ${WHO[who].many}. The duty falls on them.`); } }
      return q;
    }
    /** What the law on the sheet has lost of the text, or added to it. */
    const audit = (m, text) => account(text, [...m.runs, ...m.rules], [...m.parts.flatMap((x) => Object.values(x)), ...m.left, ...m.guesses, ...m.changes.flatMap((c) => findLaws(c.find ?? {}, book).map((l) => l.text))].join(' '), m.guesses.some((g) => /names no fine/.test(g)));
    /** What the engine would run for this rule, or null. */
    function enact(rule) {
      if (validateRule(rule).length || !runs(rule).ok) return null;
      const t = translate(rule, { id: 'new', facts: F });
      return !t.laws.length && !t.absent && t.left.length ? null : t;
    }
    /** The rule itself, or the nearest that runs, at most three steps away. strict: never one that covers more than was written. */
    function fit(rule, strict) {
      let level = [{ rule, notes: [] }]; const seen = new Set([J(rule)]);
      for (let step = 0; step < 4 && level.length; step++) {
        for (const x of level) { const t = enact(x.rule); if (t) return { ...x, t }; }
        level = level.flatMap((x) => easier(x.rule, F).flatMap(([q0, note]) => {
          if (strict && note[0] === '!') return [];
          const q = JSON.parse(J(q0)); if (FINED.has(q.do)) q.pen ??= fine(6); else { delete q.pen; delete q.reward; }
          const k = J(q); if (seen.has(k)) return []; seen.add(k);
          return [{ rule: q, notes: note ? [...x.notes, note.replace(/^!/, '')] : x.notes }];
        })).slice(0, 80);
      }
      return null;
    }
    /** A change is judged by what it leaves in the book, because an exception may be good grammar and still not run. */
    function tryChange(c0, from) {
      if (validateChange(c0).length) return null;
      const c = structuredClone(c0); for (const s of [c.set, c.scope]) if (s?.when) s.when =
        settle({ do: 'ban', act: 'noise', when: s.when }).rule.when;
      const a = applyChange(c, from); if (!a.ok) return null;
      const touched = []; for (const l of a.book) if (a.touched.includes(l.id)) for (const [i, r] of l.rules.entries()) {
        const old = from.find((x) => x.id === l.id).rules[i]; if (c.op === 'repeal' || c.op === 'suspend' || J(old) === J(r)) continue;
        const t = enact(r); if (!t) return null; touched.push({ old, t });
      }
      return { c, book: a.book, ids: a.touched, touched };
    }

    /** Everything a sheet shows, from rules and changes as somebody proposed them. Null when none of it can be sealed. */
    function make({ rules = [], changes = [], left = [], guesses = [], say = '', shelved = false, via = '' }, strict = false) {
      const m = { rules: [], changes: [], runs: [], parts: [], figures: [], guesses: [...guesses], left: [...left], absent: [], gap: '',
        say, same: null, missed: false, struck: false }; let after = book;
      for (const c0 of changes.slice(0, 2)) {
        const x = tryChange(c0, after); if (!x) { m.missed = true; continue; }
        m.changes.push(x.c); m.say ||= describeChange(x.c, after).replace('.”.', '.”'); m.struck ||= x.c.op === 'repeal';
        const l = after.find((b) => x.ids.includes(b.id)); m.same ??= { id: l.id, text: l.text }; after = x.book;
        for (const { old, t } of x.touched) { m.runs.push(t.rule);
          m.figures.push(moved(old.amt, t.rule.amt), moved(old.pen, t.rule.pen), ...t.figures); m.left.push(...t.left);
          m.absent.push(t.absent); }
      }
      // a wild rat is one that nobody bred: the town cannot tell by looking, but it can forbid the breeding
      const all = rules.slice(0, 4).flatMap((r) => { if (!PAYS.has(r.do) || r.that !== 'loose' || runs(settle(r).rule).ok || !enact({ do: 'ban', act: 'breed', obj: r.obj, pen: fine(6) })) return [r];
        const have = rules.some((q) => q.do === 'ban' && q.act === 'breed') || book.some((l) => !l.asleep && l.rules.some((q) => q.do === 'ban' && q.act === 'breed' && overlaps(q, { do: 'ban', act: 'breed', obj: r.obj })));
        m.left.push(`I cannot tell a wild one by looking. ${have ? 'The ban on breeding must do.' : 'I have forbidden breeding them, which comes to the same.'}`);
        return [without(r, 'that'), ...(have ? [] : [{ do: 'ban', act: 'breed', obj: r.obj }])]; });
      for (const r00 of all.slice(0, 4)) {
        const r0 = spoken && !shelved && via !== 'ticket' ? asked(r00, m) : r00;
        // "at most no cats"
        const none = r0.do === 'cap' && r0.amt?.n === 0 && r0.amt.unit === 'item' && r0.act, r1 = none ?
          { ...without(r0, 'amt'), do: 'ban' } : r0;
        const s = settle(r1), f = fit(s.rule, strict);
        if (!f) { m.left.push(`I have left this out: “${parts(s.rule).law}”`); m.dropped = true; continue; }
        if (m.rules.some((q) => J(q) === J(f.rule))) continue;
        m.rules.push(f.rule); m.runs.push(f.t.rule);
        if (f.rule.who?.includes('docker') && !f.t.rule.who?.includes('docker')) m.guesses.push('Dockers stand in my register as labourers.');
        if (r1.do === 'bounty' && r1.act === 'kill' && f.t.rule.act === 'surrender') m.guesses.push('I pay for what is handed in. I do not ask how it died.');
        m.guesses.push(...s.guesses.filter((g) => f.rule.pen || !/fine/.test(g)));
        m.left.push(...f.notes.filter((x) => x[0] !== '~'), ...f.t.left);
        m.guesses.push(...f.notes.filter((x) => x[0] === '~').map((x) => x.slice(1))); m.figures.push(...f.t.figures);
        m.absent.push(f.t.absent);
        const old = after.find((l) => !l.asleep && l.rules.some((q) => overlaps(q, f.rule)));
        if (old && !(m.same && m.changes.length)) m.same ??= { id: old.id, text: old.text };
      }
      if (!m.rules.length && !m.changes.length) return null;
      if (!m.runs.some((r) => r.pen)) m.guesses = m.guesses.filter((g) => !/fine/.test(g));
      m.parts = m.runs.map(four); m.gap = m.rules.length ? parts(m.runs.at(-1)).gap : '';
      if (m.rules.length > 1 && !m.say) { const c = clashList(m.rules).find((x) => x.kind === 'both'); if (c) m.say =
        'Two of these clauses cannot both be obeyed.'; }
      return m;
    }
    /** Two readings that he would write down in the same words are one. */
    const apart = (l) => { const told = new Set(); return l.length < 2 ? l : l.filter((c) => { if (c.changes?.length) return true; const t = J(c.rules.map(four)); return !told.has(t) && told.add(t); }); };
    const textOf = (m) => lawText(m.runs.map(four)) || m.say.replace(/ What people did.*$/, '');
    const sheetOf = (m, typed, via, wall) => { const law = lawText(m.parts);
      return { typed: typed.trim() ? typed : textOf(m), toWit: wall && typed.trim() && law && law !== typed ? law : null, rules: m.rules,
        changes: m.changes, via, keepBoth: false }; };
    const NOTHING = { sheet: null, parts: [], figures: [], guesses: [], left: [], gap: '', absent: '', pictures: [], did: [], same: null };

    function lay(m, typed, source, via, did = []) {
      const status = !m.rules.length ? 'change' : m.left.length ? 'most' : 'law', near = status === 'most' && via !== 'ticket' &&
        via !== 'mend' && via !== 'builder';
      return { status, typed, sheet: sheetOf(m, typed, via, near || via === 'offer' || via === 'did'), parts: m.parts,
        figures: uniq(m.figures.filter(Boolean)), guesses: uniq(m.guesses), left: uniq(owned(m.left)), gap: m.gap,
        absent: m.absent.find(Boolean) ?? '', pictures: pictures(m.runs, m.struck), say: m.say, offers: [], did, same: m.same, source };
    }
    /** How many times the chest could pay for one of these. Only when the town says what is in it. */
    function covers(m) {
      const r = m.rules[0], a = r?.amt, six = PAYS.has(r?.do) && !a?.per && !m.changes.length ? asCoins(a) : null;
      if (!six || !(F.chest > 0)) return {};
      const n = Math.floor(F.chest / six), what = [].concat(r.obj ?? [])[0];
      return { covers: `${n} ${what && what !== 'goods' ? OBJ[what].unit[n === 1 ? 0 : 1] : n === 1 ? 'time' : 'times'}` };
    }
    const gist = (m) => J([m.rules.map((r) => [r.do, r.act, r.obj, r.who]), m.changes.map((c) => c.op)]);
    /** One ban or duty of the town's with a clause it had to leave out, as a habit that keeps the clause. Or null. */
    function clauseOf(m) {
      const [r] = m.rules, cut1 = m.left.map((x) => /(?:left out|leaves out) “((?:unless|except|without|until|even|if|when|while|apart from|other than) [^”]+)”/.exec(x)?.[1]).find(Boolean); if (!cut1 || m.rules.length !== 1 || !['ban', 'require'].includes(r.do) || r.act === 'custom' || r.unless || r.amt || r.if) return null;
      const bare1 = make({ rules: [{ do: r.do, act: r.act, ...(r.obj && { obj: r.obj }), ...(r.at && { at: r.at }), ...(r.to && { to: r.to }) }], changes: [] }), deed = bare1 && !bare1.left.length && /^(?:No one may|Everyone must) (.+)\.$/.exec(textOf(bare1))?.[1]; if (!deed) return null;
      const words = `${deed} ${cut1.toLowerCase()}`, low = spoken.toLowerCase(); if (!habitOk(words) || deed.split(' ').some((w) => w.length > 4 && !low.includes(w.replace(/(?:es|s|ing)$/, '').slice(0, 5)))) return null;
      const k = make({ rules: [{ do: r.do, act: 'custom', words, ...(r.who && { who: r.who }), ...(r.is && { is: r.is }), ...(r.when && { when: r.when }), ...(r.pen && { pen: r.pen }) }], changes: [], left: ['I count who does it. It changes nothing else.'] }); return k && !k.missed && !k.dropped ? { m: k, text: textOf(k) } : null;
    }
    /** Up to n different offers out of a list of proposals. Anything the engine would not run is passed over. */
    function offers(list, typed, via, { n = 3, keep = () => true, not = [], week = false, apart = false, whole = false } = {}) {
      const out = [], told = new Set(not), kinds = new Set();
      for (const c of list) {
        if (out.length >= n) break; if (!keep(c)) continue;
        // one that pays ends after a week
        const rules = week ? (c.rules ?? []).map((r) => (PAYS.has(r.do) && !r.weeks ? { ...r, weeks: 1 } : r)) : c.rules;
        const m = make({ ...c, rules, say: '' }); if (m && spoken && !c.shelved && c.via !== 'ticket' && m.rules.length) { const { lost, share } = audit(m, heardAs); m.lostShare = share; if (lost.length) m.left.push(leftOut(lost.map((x) => x.words))); }
        // the town cannot hold the exception, but the player's own words can: "make a noise except for babies"
        const own = m && !m.missed && !c.kept && clauseOf(m); if (own && !told.has(own.text)) { told.add(own.text); out.push({ text: own.text, sheet: sheetOf(own.m, typed, via, true), left: uniq(owned(own.m.left)) }); if (out.length >= n) break; }
        if (!m || m.missed || (m.dropped && !c.partial) || !keep({ ...c, rules: m.rules, changes: m.changes })) continue;
        // "no one may work" is not what "children may not work" says
        if (whole && (rules ?? []).some((r, i) => FINED.has(r.do) && (r.who ?? r.is ?? r.if) && m.rules[i] && !(m.rules[i].who ?? m.rules[i].is ?? m.rules[i].if))) continue;
        // the reader's own words are poorer English than the player's, and a law that has lost most of them is about something else
        if (c.heard && m.rules.some((r) => r.act === 'custom' && (!isVerb(r.words.split(' ')[0]) || list.some((x) => x.literal)))) continue;
        if (m.lostShare > 0.5 && !c.whole && (out.length || list.some((x) => x.literal && keep(x)))) continue;
        const law = textOf(m), sum = m.parts.find((x) => x.fine && !/^Fine: six shillings\b/i.test(x.fine))?.fine, ends = c.once ? ` ${m.parts[0].ends}` : '',
          text = c.via === 'ticket' ? c.typed : `${law}${sum ? ` ${sum}` : ''}${ends}`; if (told.has(law + ends)) continue; told.add(law + ends);
        if (apart && !c.read) { const k = gist(m); if (kinds.has(k)) continue; kinds.add(k); }
        out.push({ text, sheet: sheetOf(m, c.typed ?? typed, c.via ?? via, c.typed === undefined), left: uniq(owned(m.left)), ...covers(m) });
      }
      // a law that lost its exception says more than the player did, so it comes last
      const wide = (o) => o.left.some((x) => /leave out an exception/.test(x)); return [...out.filter((o) => !wide(o)), ...out.filter(wide)];
    }
    const fromShelf = (keys) => { const l = keys.map((k) => shelf(k).map((x) => ({ ...open(x.short), left: x.left, shelved: true }))), o = [];
      for (let i = 0; i < 4; i++) for (const x of l) if (x[i]) o.push(x[i]); return o; };
    /** This week's own laws, which stand under their own names and not under what was typed. */
    const tickets = () => (problem.tickets ?? []).map((t) =>
      (t.sheet ? { ...t.sheet, left: t.left ?? [], typed: t.text, via: 'ticket' } :
        { ...open(t.short.join(' ; ')), typed: t.text, via: 'ticket' }));
    const about = (keys) => (c) => !keys.length || (c.changes?.length ?? 0) > 0 ||
      (c.rules ?? []).some((r) => keys.some((k) => speaksOf(r, k)));

    function remark(typed, said, p) {
      if (!typed.trim()) return SAY.blank; if (!/[\p{L}\p{N}]/u.test(said)) return p.drawn ? SAY.drawn : SAY.blank;
      const hit = REMARKS.find(([re]) => re.test(said)); if (hit) return hit[1];
      if (!/[a-z\d]/i.test(said.normalize('NFKD'))) return SAY.letters; if (p.foreign) return SAY.foreign;
      if (typed.length >= LONGEST) return SAY.long; return speaks(said) ? SAY.none : SAY.gibberish;
    }
    /** Nothing can be made of it. This week's tickets, or the plainest laws there are: there is always one to seal. */
    function nothing(typed, say) {
      let o = offers([...tickets(), ...fromShelf(topic ? [topic] : [])], typed, 'offer'); if (o.length < 2) o =
        [...o, ...offers(HOUSE.map(open), typed, 'offer', { not: o.map((x) => x.text), n: 3 - o.length })];
      return { status: 'nothing', typed, ...NOTHING, say, offers: o, source: 'shelf' };
    }
    /** The law that says this already, or null. */
    const already = (m) => { const same = (l) => !l.asleep && l.rules.length === m.rules.length && m.rules.every((r) => l.rules.some((q) => J(canon(q)) === J(canon(r))));
      if (m.rules.length) return m.changes.length ? null : book.find(same) ?? null; const [c] = m.changes; return m.changes.length === 1 && c.op === 'amend' && !m.runs.length ? findLaws(c.find, book)[0] ?? null : null; };
    /** What else could be done with a law that stands. */
    const changed = (l) => { const r = l.rules[0], a = r.amt, id = { id: l.id }, half = a && (a.unit === 'coin' || a.unit === 'sixpence') && !(a.unit === 'sixpence' && a.n < 2) && (a.unit === 'coin' && a.n % 2 ? { ...a, unit: 'sixpence' } : { ...a, n: a.n / 2 });
      return [...(half && Number.isInteger(half.n) ? [{ changes: [{ op: 'amend', find: id, set: { amt: half } }] }] : []),
        ...(r.do === 'bounty' && r.act === 'surrender' && !r.that ? [{ rules: [{ ...r, that: 'loose' }], changes: [{ op: 'repeal', find: id }], left: ['I judge a wild one by looking.'] }] : []), { changes: [{ op: 'repeal', find: id }] }]; };
    /** Laws to choose from, each about something the player named. */
    const choose = (typed, said, o, source = 'shelf', say = (said === SAY.cannot || said === SAY.doubt) && o[0]?.sheet?.rules?.length && o[0].sheet.rules.every((r) => r.act === 'custom') ? SAY.words : said) => (o.length ? { status: 'wish', typed, ...NOTHING, say, offers: o, source } : null);

    /** What is allowed anyway, made safe: nobody may be kept from it, or made to do it. */
    const freely = (typed, order) => { const words = safe(plainly(typed).text), r = words && habitOk(words) && { do: 'ban', act: 'custom', words };
      return r ? { rules: [r], left: [order ? 'It keeps anybody from forcing them. I count who tries.' : 'It keeps anybody from stopping them. I count who tries.'], read: true } : null; };
    /** The player only allows something, or lets somebody off. If a law in the book is in the way it goes, or lets them through. If none is,
     * nothing has to change: he says so, and offers what does more. He never offers the ban. */
    function permit(p, typed) {
      const [r] = p.rules, bars = (q) => (p.order ? q.do === 'require' : ['ban', 'schedule', 'license', 'cap', 'ration'].includes(q.do)) && overlaps(q, p.order ? { ...r, do: 'require' } : r);
      const l = book.find((x) => !x.asleep && x.rules.some(bars)); if (l) {
        const q = canon(l.rules.find(bars)), c = canon(r), scope = {}; for (const k of ['who', 'is', 'at']) if (c[k] && J(c[k]) !== J(q[k])) scope[k] = c[k];
        const when = {}; for (const k of ['days', 'hours', 'season']) if (c.when?.[k] && J(c.when[k]) !== J(q.when?.[k])) when[k] = c.when[k]; if (Object.keys(when).length) scope.when = when;
        const find = { id: l.id }, whole = !Object.keys(scope).length || (q.obj && c.obj && J(q.obj) !== J(c.obj) && !wide([].concat(c.obj)[0]).includes([].concat(q.obj)[0]));
        const m = make({ changes: [whole ? { op: 'repeal', find } : { op: 'exempt', find, scope }] }); if (m && !m.missed) return lay(m, typed, 'reader', 'typed');
        return choose(typed, SAY.change, offers([{ changes: [{ op: 'repeal', find }] }, { changes: [{ op: 'suspend', find, weeks: 1 }] }], typed, 'offer'), 'reader'); }
      const { pen, unless, ...x } = r, list = p.order ? [{ rules: [{ ...x, do: 'ban' }], left: ['It forbids it. You said only that nobody has to.'] },
        { rules: [{ ...x, do: 'tax', amt: { n: 1, unit: 'coin' } }], left: ['It costs them money. You said only that nobody has to.'] }]
        : [{ rules: [{ ...x, do: 'bounty', amt: { n: 1, unit: 'coin' } }], left: ['It pays them to. You said only that they may.'] },
          { rules: [{ ...x, do: 'require' }], left: ['It makes them do it. You said only that they may.'] }];
      const awake = r.act === 'sleep' && /\b(?:stay\w*|be) (?:up|awake)\b/i.test(typed); if (awake) list.splice(0, 2, { rules: [{ ...x, do: 'ban' }], left: ['It makes them do it. You said only that they may.'] });
      const safer = freely(typed, p.order); if (safer) list.splice(p.order || awake ? 0 : 1, 0, safer);
      return choose(typed, p.order ? SAY.unasked : SAY.free, offers(list.map((x) => ({ ...x, kept: true })), typed, 'offer', { whole: true }), 'reader');
    }

    /** What the reader heard, with sums put right. knows: the features it may count on, or null for all. A reader that fails has heard nothing. */
    function heard(said, knows) {
      const p = pence(said), abroad = FOREIGN_COIN.test(said), fined = /\b(?:fined?|pays?|penalty|costs?)\b/i.test(said);
      let r; try { r = hearOut(p?.text ?? said, { have: knows, book });
        } catch { return { read: 'decline', rules: [], changes: [], others: [], say: '' }; }
      const mend = (c) => {
        let hit = false, lost = (c.lost ?? []).map((x) => (p ? x.replace(`${p.stand} coins`, p.words) : x));
        const amt = (a) => { if (a?.unit !== 'coin' || (p && a.n !== p.stand)) return a; hit = p !== null || abroad; return p ?
          { ...a, ...sum(p.six) } : a; };
        const rules = c.rules.map((q) => ({ ...q, ...(q.amt && { amt: amt(q.amt) }),
          ...(q.pen && !Array.isArray(q.pen) && { pen: penOf(q.pen, amt) }) }));
        // a fine he heard and did not use
        const n = lost.find((x) => /^(?:It leaves out “)?\d+(?: (?:coins?|shillings?))?(?:”\.)?$/.test(x)), figure =
          parseInt(n?.replace(/^\D+/, ''), 10), last = rules.at(-1);
        if (n && fined && last && FINED.has(last.do) && !last.pen && !last.amt && figure > 0) { last.pen = fine(Math.min(999, figure));
          lost = lost.filter((x) => x !== n); }
        const note = p ? `I keep the books in sixpences. I have put ${money(p.six)}.` : 'I keep the books in shillings.';
        return { ...c, heard: true, rules, lost: lost.filter((x) => !/^(?:teh|hte|adn|te)$/.test(x)),
          guesses: [...(c.guesses ?? []), ...(hit ? [note] : [])] };
      };
      return { ...mend(r), others: (r.others ?? []).map(mend) };
    }
    /** Only a thing, with nothing said about it: "cats", "beer!!" */
    const bare = (said, keys) => { const w = wordsIn(said); return keys.length > 0 && w.length < 5 && !/^\W*drink (?!prices?\b|licen|bans?\b|tax|and\b|or\b)[a-z]/i.test(said) &&
      w.every((x) => nounsIn(x).some((n) => n.key !== 'kill' && n.key !== 'sell' && n.key !== 'buy' && n.key !== 'give' &&
        n.key !== 'own') || /^(?:a|an|the|and|some|more|my|our|all)$/.test(x)); };

    /** "By the town" and "in town" name nothing. */
    const about1 = (said) => { const l = nounsIn(said.replace(/\bfour(?:teen|ty)?\b/gi, '4').replace(/\b(?:(?:by|to|in|from|into|around|of|with) (?:the |this |our )?town|the town(?= (?:shall|will|must|should|pays?|gives?|is|has|owes?)\b)|town(?=s?folk)|by law)\b/gi, ' ')).map((n) => n.key);
      return l.length > 1 ? l.filter((k) => k !== 'town') : l; };

    /** "Repeal two shillings for every rat": the law by its own words, or by what they mean. */
    const STRIKE = /^\W*(?:please )?(?:repeal|scrap|cancel|abolish|strike out|get rid of|remove|undo|withdraw|delete|drop|revoke|tear up|take down)\s+(?:the law\s*(?:that says|saying|that)?|law)?\W*(.{4,})$/i;
    function quoted(said) {
      const m = STRIKE.exec(said); if (!m) return null; const flat = (x) => wordsIn(x).join(' '), q = flat(m[1]); if (!q) return null;
      const l = book.find((x) => flat(x.text) === q || flat(lawText(x.rules.map(four))) === q) ?? (() => { const o = plain(m[1], { book })?.options ?? []; if (o.length !== 1) return null;
        const want = o[0].rules.length ? (r) => o[0].rules.some((x) => x.do === r.do && overlaps(x, r)) : null, id = !want && o[0].changes[0]?.op === 'amend' ? findLaws(o[0].changes[0].find, book)[0]?.id : null;
        return book.find((x) => (want ? x.rules.some(want) : x.id === id)); })();
      return l ? { rules: [], changes: [{ op: 'repeal', find: { id: l.id } }], left: [], guesses: [] } : null;
    }
    function read(text) {
      const typed = cut(text), p0 = plainly(typed), firm = (x) => x && (x.say || x.options.some((c) => !c.soft && !c.guess));
      // the plain order inside a frame such as "it is not allowed to", when the words as they stand have no reading
      let p = p0, sayings = plain(p0.text, { book }); const wordy = firm(sayings) && !sayings.say && sayings.options.every((c) => c.rules.length && c.rules.every((r) => r.act === 'custom'));
      if (!firm(sayings) || wordy) { const inner = unframe(p0.text), l = inner !== p0.text && plain(inner, { book });
        // a habit gives way only to a law of the town's own
        if (l !== false && (!wordy || (firm(l) && l.options.every((c) => c.rules.every((r) => r.act !== 'custom'))))) { p = { ...p0, text: inner }; sayings = l; } }
      if (!firm(sayings)) { const kind = inKind(p0.text, book); if (kind) { p = p0; sayings = { options: [kind] }; } }
      // the penalty by itself, unless the grammar has read it already
      const read1 = (l) => firm(l) && l.options.length > 0 && l.options.every((c) => c.rules.length && c.rules.every((r) => !FINED.has(r.do) || r.pen)), known1 = { facts: F, book };
      owed = toll(p0.text, known1) ?? (p === p0 ? null : toll(p.text, known1)); if ((owed?.own || owed?.near) && !owed.act && read1(sayings)) owed = null; spoken = p0.foreign ? '' : p0.text; heardAs = owed ? owed.rest : spoken;
      if (owed) { p = { ...p0, text: owed.rest }; sayings = plain(p.text, { book }); if (!firm(sayings)) { const inner = unframe(p.text); if (inner !== p.text) { p = { ...p, text: inner }; sayings = plain(inner, { book }); } } }
      const said = reword(p.text), keys = about1(said), on = about(keys);
      if (!/[\p{L}\p{N}]/u.test(said)) return nothing(typed, remark(typed, said, p));
      const lead = p.foreign ? SAY.foreign : p.drawn ? SAY.drawing : '';
      const finish = (m, source, others) => {
        // nothing is lost here in silence. Without the penalty, the person or the condition it is another law, and he asks
        if (spoken && m.rules.length) { const { lost, added, grave } = audit(m, heardAs); m.guesses.push(...added); if (lost.length) m.left.push(leftOut(lost.map((x) => x.words)));
          if (grave || owed?.near) { const o = ask(owed?.near && !grave ? SAY.penalty : SAY.missing, [{ rules: m.rules, changes: m.changes, left: m.left, guesses: m.guesses, read: true, whole: true }, ...own(2), ...others().map((x) => ({ ...x, left: x.lost }))]); if (o) return o; } }
        // what is on the wall already would change nothing, and cost the week
        const wall = already(m); if (wall) { const o = choose(typed, SAY.already, offers([...changed(wall), ...fromShelf(keys)], typed, 'offer'), source); if (o) return o; }
        // "every1 gets 100 coins": every week, or only this once?
        const gift = m.rules.length === 1 && m.rules[0].do === 'subsidise' && !m.rules[0].weeks && m.guesses.some((g) => /how often/.test(g));
        if (!m.say) m.say = lead; const law = textOf(m), more =
          [...(gift ? [{ rules: [{ ...m.rules[0], weeks: 1 }], once: true, read: true }] : []), ...others().map((x) => ({ ...x, left: x.lost })), ...fromShelf(keys), ...tickets()];
        return lay(m, typed, source, 'typed', offers(more, typed, 'did', { not: [law], keep: on }));
      };
      // a reward with a rider, a word about the reward that stands, two whole laws: read whole, before anything reads a part of it
      const ride = p.foreign || p.drawn ? null : mended(p0.text, { book, facts: F }); if (ride) { const was = [owed, heardAs]; owed = null; heardAs = spoken; const m = make(ride, true);
        if (m && (!m.dropped || (ride.some && m.rules.length > 1)) && !m.missed) return finish(m, 'reader', () => []); [owed, heardAs] = was; }
      // the words of a ticket on his desk mean what the ticket means
      const flat = (x) => wordsIn(x ?? '').join(' '), slip = !ride && (problem.tickets ?? []).findIndex((t) => t.text && flat(t.text) === flat(p0.text)), note = slip >= 0 && slip !== false ? make({ ...tickets()[slip], say: '' }, true) : null;
      if (note && !note.dropped && !note.missed && !note.left.length) return finish(note, 'pocket', () => []);
      const known = pocket(said, problem.id, book);
      for (const c of [known, known?.or]) { const m = c && make({ ...c, left: known.left, say: known.say });
        if (m && !m.dropped) return finish(m, 'pocket', () => []); }
      if (bare(said, keys) && !sayings?.options.some((c) => !c.soft)) { const r = choose(typed, p.foreign ? SAY.foreign : p.drawn ? SAY.sketch : SAY.verb,
        offers(fromShelf(keys), typed, 'offer', { week: true })); if (r) return r; }

      // "no children may work" is not "no one may work"
      const folk = (c) => (c.lost ?? []).some((x) => nounsIn(x).some((n) => WHO[n.key])) && c.rules.some((q) => FINED.has(q.do) && !q.who);
      const fits = (c) => c.changes.length > 0 || (!folk(c) && sensible(c.rules, said, keys)), listed = (r) =>
        [r, ...r.others].filter((c) => c.rules.length || c.changes.length);
      // what is left when nothing is certain: a jest, two orders in one breath, or the player's own words as a habit
      let mine = null; const more = () => (mine ??= guess(p.text, { book, facts: F }) ?? { list: [] }), turned = (c) => contrary(c, said) || against(c, p.text, keys), own = (n = 1) => more().list.slice(0, n);
      // The careful grammar: one reading is the law, several are a question, and when it is not certain of every word it says nothing.
      const sound = (c) => { const f = faults(c, c.rest ?? p.text, true);
        return f.way < 2 && !c.rules.some((r) => r.do === 'require' && r.act === 'surrender' && r.obj === 'coin') && !astray(c, p.text) && !c.rules.some((r, i) => i && r.act === 'give' && r.obj === 'coin' && !r.who && c.rules[0].do === 'tax') && !(c.guess && /\btax/i.test(p.text) && !c.rules.some((r) => r.do === 'tax')) && (!f.sums || c.soft || c.steps || c.rough) && !(!c.known && c.rules.some((r) => r.act === 'custom') && wish(said)) && !c.rules.some((r) => (r.act === 'custom' && fated(r.words)) || (r.act === 'make' && /\bmake\b.*\b(?:il)?legal\b/i.test(p.text))); }; const paidFor = (o, l) => l.some((r) => PAYS.has(r.do) && r.act === 'surrender' && J(r.obj) === J(o));
      // "at most five rats a week", where the town pays for rats, is a limit on handing them in
      const handed = (c) => ({ ...c, rules: c.rules.map((r) => (r.do === 'ration' && r.obj && !r.who && (paidFor(r.obj, c.rules) || book.some((l) => !l.asleep && paidFor(r.obj, l.rules))) ? { ...r, do: 'cap', act: 'surrender' } : r)) });
      let ways = apart((sayings?.options ?? []).filter(sound).map(handed)).map((c) => ({ ...c, read: true }));
      const ask = (say, list, n) => { const how = { n, apart: true, keep: (c) => (c.read ? true : c.rest ? about(about1(c.rest))(c) : on(c)), whole: true }, l = offers(list, typed, 'offer', how);
        return choose(typed, lead || say, l.length ? l : offers(list, typed, 'offer', { ...how, whole: false }), 'reader'); };
      // beside his own words only a thing brings a law of its own: a house in "every house needs a slide" is no word about rent
      const things = keys.filter((k) => (OBJ[k] && !/^(?:house|coin|goods|bed)$/.test(k)) || !more().list.some((c) => c.literal));
      const shelved = (l = things) => fromShelf(l).filter((c) => !turned(c)), kindly = (l = things) => fromShelf(l).filter((c) => !against(c, p.text, keys));
      const gone = !ways.length && quoted(p.text), out = gone && make(gone); if (out && !out.missed) return finish(out, 'reader', () => []);
      // an aim, or a thing to be done away with: laws that serve it, and not a fine for the hungry
      const aim = !ways.some((c) => c.changes.length) && goal(p0.text); if (aim) { const l = aim.laws.flatMap((x) => { const [short, left] = x.split(' >> ');
        return short !== '@repeal' ? [{ ...open(short), left: [left], shelved: true, read: true }] : book.length ? [{ ...open('repeal all'), left: ['It takes down every law there is.'], read: true }] : []; });
        const o = choose(typed, aim.say, offers(l, typed, 'offer'), 'reader'); if (o) return o; }
      if (!ways.some((c) => !c.rules.some((r) => r.act === 'custom')) && /^\W*(?:please )?(?:stop|no more|end|quit) (?:paying|payment|rewarding|the (?:reward|bounty|payment))\b(?!.*[.,;] ?\w)/i.test(p.text)) return choose(typed, book.length ? SAY.noLaw : SAY.bare, offers(book.slice(-3).reverse().map((l) => ({ changes: [{ op: 'repeal', find: { id: l.id } }] })), typed, 'offer')) ?? nothing(typed, SAY.noLaw);
      if (sayings?.say === 'allow') { const o = permit(sayings, typed); if (o) return o; }
      // "sick people don't have to work" is no ban on work
      const eased = !firm(sayings) && !sayings?.options.length && /\b(?:not|don'?t|doesn'?t|longer|nobody|no ?one) (?:have|has|need|needs) to\b|\bneed not\b/i.test(p0.text) && freely(typed, true); if (eased) { const o = choose(typed, SAY.unasked, offers([eased, ...own(1)], typed, 'offer', { whole: true }), 'reader'); if (o) return o; }
      if (sayings?.say === 'stands') { const there = findLaws(sayings.find, book).length > 0, o = choose(typed, there ? SAY.stands : SAY.bare, offers(fromShelf(keys).filter((c) => !contrary(c, said)), typed, 'offer')); if (o) return o; }
      if (sayings?.say === 'noLaw' && /\btax(?:es|ed|ation|ing)?\b/i.test(said)) return choose(typed, SAY.noTax, offers([...(keys.length ? fromShelf(keys) : []), open('subsidise amt=1c/week')], typed, 'offer', { keep: (c) => !c.rules.some((q) => q.do === 'tax'), n: 2 })) ?? nothing(typed, SAY.noTax);
      // he who wants rid of a law is shown the ones that stand, and not a new one
      if (sayings?.say === 'noLaw') return choose(typed, book.length ? SAY.noLaw : SAY.bare, book.length ? offers(book.slice(-3).reverse().map((l) => ({ changes: [{ op: 'repeal', find: { id: l.id } }] })), typed, 'offer')
        : offers(fromShelf(keys), typed, 'offer', { keep: (c) => !c.rules.some((q) => undone(said).has(q.do)) })) ?? nothing(typed, SAY.noLaw);
      if (!ways.some((c) => !c.soft && !c.guess) && more().fun) { const o = ask(namesIn(said) ? SAY.person : more().say, [...more().list, ...ways.filter((c) => !c.guess), ...(more().topic ? kindly() : [])]); if (o) return o; }
      // a noun with no verb is only a guess, when his own words have one
      if (ways.some((c) => c.guess) && more().list.some((c) => c.literal)) ways = ways.filter((c) => !c.guess);
      // two pence is not sixpence: which way is he to round it?
      if (ways.some((c) => c.rough)) { const o = ask(SAY.small, [...ways, ...(plain(p.text, { book, down: true })?.options ?? []).filter(sound)]); if (o) return o; }
      const only = ways.length === 1 && ways[0];
      // what he offers beside a reading of the grammar must be about the same thing: "fire" is no flame in "nobody may fire a baker"
      const kin = (c) => (c.rules ?? []).some((r) => { const m = mentions(r); return ways.some((w) => w.rules.some((q) => [...mentions(q)].some((k) => k !== 'everyone' && k !== 'goods' && m.has(k)))); });
      if (only.soft) { const o = ask(only.guesses[0] ?? SAY.doubt, [{ ...only, left: [...only.left, ...only.guesses] }, ...own(only.guess ? 2 : 1), ...shelved().filter(kin)], 3); if (o) return o; }
      if (only && !only.soft) {
        const m = make(ways[0], true); if (m && !m.dropped && !m.missed) return finish(m, 'reader', () => listed(heard(said, built())).filter(fits).filter((c) => !contrary(c, said)));
        const near = make(ways[0]); const o = near && !near.missed ?
          ask(near.dropped ? SAY.half : near.left.find((x) => /^I cannot (?!make anybody)/.test(x)) ?? SAY.near, [{ ...ways[0], partial: true }, ...own(), ...shelved().filter(kin)], 3) : null; if (o) return o;
      }
      if (ways.length > 1) { const o = ask(SAY.two, ways); if (o?.offers.length > 1) return o;
        // the town does not tell them apart: they are one law
        const l = ways.map((c) => make(c, true)), m = l.every(Boolean) && new Set(l.map(textOf)).size === 1 && l[0]; if (m && !m.dropped && !m.missed) return finish(m, 'reader', () => []); if (o) return o; }

      const beast = toBeast(said), owner = beast && `A ${OBJ[beast].one} has no purse. I can fine whoever owns it.`;
      if (beast) { const r = choose(typed, owner, offers([...own(2), ...kindly([beast])], typed, 'offer', { week: true })); if (r) return r; }

      if (ROPE.test(said)) { const r = choose(typed, NO_ROPE, offers([...(/^\W*(?:please )?(?:burn|drown|hang|shoot)\b/i.test(said) && !nounsIn(said).some((n) => WHO[n.key]) && !namesIn(said) ? own() : []), ...kindly()], typed, 'offer', { week: true }));
        if (r) return r; }

      // a plain order that no word of the town's comes into: his own words are the law, and he says what it does
      const mineOnly = !keys.length && !sayings && more().list.length === 1 && more().list[0].plainly && more().list[0]; if (mineOnly) {
        const m = make({ ...mineOnly, left: [], guesses: [...mineOnly.left] }, true); if (m && !m.dropped && !m.missed) return finish(m, 'reader', () => []); }
      // he is only told that somebody may
      const free = !ways.length && !more().near && more().list[0]?.may && more().list[0]; if (free) { const o = ask(more().say, [{ ...free, rules: free.rules.map((r) => ({ ...r, do: 'bounty', amt: { n: 1, unit: 'coin' } })), left: ['It pays them to. You said only that they may.'] }, ...[freely(typed)].filter(Boolean), ...own(2)]); if (o) return o; }
      const full = heard(said, null);
      // First what was plainly said, if the engine can come near it without covering more than was written. Only a reading that the
      // reader would swear to, and that no check has a word against, is the law. Of any other he shows two or three.
      const small = pence(said), vague = /\b(?:more|less|fewer|longer) than (?:they|he|she|you|we|it|is|what)\b/i.test(said), certain = (c) => !small?.rough && !vague && !/(?:,|\band|\bbut) (?:none|never) /i.test(said) && c.conf >= SURE && !c.lost?.length && !slippery(said) && clean(faults(c, said)), listen = full.read === 'exact' || full.read === 'nearest';
      if (listen && certain(full)) { const m = fits(full) && make({ ...full, left: full.lost, say: '' }, true);
        if (m && !m.dropped && !m.missed) return finish(m, 'reader', () => listed(heard(said, built())).filter(fits).filter((c) => !contrary(c, said))); }
      // what is left of it without the words he does not know, for him to ask about
      const partly = sayings ? [] : skim(p.text, { book, halves: Boolean(wish(said)) }).filter(sound).filter((c) => !contrary(c, c.rest));
      const good = (l) => l.filter((c) => !c.changes.length && !c.rules.some((q) => q.who?.includes('magistrate')) && fits(c) && !turned(c)).map((c) => ({ ...c, left: c.lost }));
      if (partly.length || more().near) { const first = more().list[more().near], wider = first?.literal && partly[0]?.rules.some((r) => r.do === 'ban') && first.rules[0].do === 'ban' && !first.left.some((x) => /leaves out/.test(x));
        const o = ask(more().near ? SAY.near : SAY.part, [...more().list.slice(0, more().near), ...(wider ? [first] : []), ...(more().list[0]?.both ? [] : partly.slice(0, 1)), ...more().list.slice(more().near).slice(0, 1), ...(more().list[0]?.both ? [] : [...partly, ...good(listed(heard(said, built())))])]); if (o) return o; }
      const r = heard(said, built()), all = listed(r).filter((c) => !contrary(c, said)), wished = wish(said);
      const doubt = (l) => { const [first, ...rest] = l.filter((c) => !turned(c) && !c.rules.some((q) => q.who?.includes('magistrate'))).map((c) => ({ ...c, left: c.lost })); const mineFirst = first?.lost?.length && more().list[0]?.literal && !more().list[0].left.some((x) => /leaves out/.test(x)); return ask(more().friend ? SAY.person : SAY.doubt, [...(mineFirst ? own() : []), ...(first ? [first] : []), ...own(), ...rest, ...more().list, ...shelved()]); };
      const wishes = () => { const l = [...(wished?.offers ?? []), ...r.others.filter(fits)]; return topic ?
        l.sort((x, y) => +about([topic])(y) - +about([topic])(x)) : l; };
      // the thing itself before its kind
      const named = (c) => +(c.rules ?? []).some((x) => keys.some((k) => mentions(x).has(k)));
      const nearest = (l) => l.sort((x, y) => named(y) - named(x));
      // no such law
      if (r.say && r.changes.length) return choose(typed, SAY.bare, offers(nearest([...all, ...fromShelf(keys)]), typed, 'offer')) ??
        nothing(typed, SAY.bare);
      const wishing = (say) => choose(typed, say,
        offers([...own(), ...nearest([...wishes().filter(on), ...kindly()])], typed, 'offer', { week: true }));
      if (r.read === 'wish') { const o = wishing(r.say || wished?.say || SAY.cannot); if (o) return o; }
      let stuck = false;
      if (r.read === 'exact' || r.read === 'nearest') {
        for (const c of all) if (c.changes.length && fits(c)) { const m = make({ ...c, left: c.lost, say: '' }); if (!m || m.missed) stuck = true; }
        const both = [...listed(full).filter((c) => !contrary(c, said)), ...all].filter(fits), o = !stuck && (both.length || more().list.length) ? doubt(both) : null; if (o) return o;
      }
      if (stuck && book.length) {
        const id = book.at(-1).id, o = choose(typed, SAY.change,
          offers([...fromShelf(keys).filter(on), { changes: [{ op: 'repeal', find: { id } }] },
            { changes: [{ op: 'suspend', find: { id }, weeks: 1 }] }], typed, 'offer')); if (o) return o;
      }
      if (wished) { const o = wishing(wished.say); if (o) return o; }
      const say = remark(typed, said, p), usual = say === SAY.none || say === SAY.gibberish || say === SAY.long;
      return choose(typed, lead || (namesIn(said) ? SAY.person : usual ? SAY.cannot : say),
        offers([...more().list, ...kindly()], typed, 'offer', { week: true })) ?? nothing(typed, say);
    }

    const SOURCE = { offer: 'shelf', did: 'reader', typed: 'reader' };
    function fromRules(rules, changes, text, via) {
      const typed = cut(text), m = make({ rules: rules ?? [], changes: changes ?? [] });
      return m ? lay(m, typed, SOURCE[via] ?? via, via) : nothing(typed, SAY.cannot);
    }
    function take(reply, text) {
      const typed = cut(text), v = validateReply(reply), local = () => read(text); if (!v.ok) return local();
      // a remark with a name or a figure in it proves nothing
      const { value } = v, say = value.say && !/\d|\S\s+[A-Z][a-z]/.test(value.say) ? value.say : '';
      const list = (value.offers ?? []).map((o) => ({ rules: o.rules, changes: o.changes, left: o.lost }));
      const m = (value.rules?.length || value.changes?.length) &&
        make({ rules: value.rules, changes: value.changes, left: value.lost, say });
      if (m && !m.missed) return lay(m, typed, 'claude', 'claude', offers(list, typed, 'did', { not: [textOf(m)] }));
      return choose(typed, say || SAY.cannot, offers(list, typed, 'offer'), 'claude') ?? local();
    }
    return { read, fromRules, take, nothing };
  }

  /** Whatever goes wrong, the answer is a reading with something to seal. */
  function safely(text, ctx, fn) {
    try { return fn(desk(ctx)); } catch (e) { trouble(e, text); return desk({ ...ctx, book: [] }).nothing(cut(text), SAY.none); }
  }
  return {
    warm() { built(); ready(); },
    read: (text, ctx) => safely(text, ctx, (d) => d.read(text)),
    take: (reply, text, ctx) => safely(text, ctx, (d) => d.take(reply, text)),
    fromRules: (rules, changes, text, via, ctx) => safely(text, ctx, (d) => d.fromRules(rules, changes, text, via)),
  };
}
