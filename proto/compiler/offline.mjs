// The offline clerk: reads a law with no model. Library of pre-compiled laws + text matching + slot filling.
//   1. pull the detachable parts out of the text (exceptions, penalty, duration, hours, days, places, groups, amounts)
//   2. find the library law whose remaining wording is closest: it supplies the KIND of rule (verb and action)
//   3. put the player's own thing, amount, group, place and time into that rule
//   4. pass the validator, then decide: sure, offer ("nearest"), or decline
import { fromShort, validateRule, clashes, V } from './rules.mjs';

const NUM = { a: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100, dozen: 12, single: 0 };
delete NUM.a; delete NUM.single;
// word: synonyms. An underscore joins a phrase.
const LEX = {
  obj: { bread: 'bread loaf loaves bun baguette pastry pastries cake pie', flour: 'flour', grain: 'grain wheat corn barley oats harvest crops', fish: 'fish herring cod mackerel catch seafood crab oyster', meat: 'meat beef pork sausage bacon ham mutton', ale: 'ale beer drink alcohol booze cider lager', wine: 'wine rum spirits brandy whisky gin', food: 'food meal supper provisions', milk: 'milk butter cream', cheese: 'cheese', salt: 'salt spice', wood: 'wood timber firewood logs planks', stone: 'stone brick', cloth: 'cloth fabric wool linen silk clothes', rope: 'rope', tool: 'tool hammer', candle: 'candle', medicine: 'medicine remedy remedies cure tonic', rat: 'rat mouse mice vermin rodent', cat: 'cat kitten', dog: 'dog hound puppy puppies', gull: 'gull seagull', pig: 'pig hog', chicken: 'chicken hen rooster cockerel', goat: 'goat sheep', horse: 'horse donkey mule', animal: 'animal pet beast livestock', boat: 'boat ship vessel dinghy', house: 'house home rent dwelling cottage room', shop: 'shop stall business', weapon: 'weapon sword knife knives dagger pistol gun axe', bell: 'bell', hat: 'hat cap bonnet', net: 'net', rubbish: 'rubbish waste garbage trash litter slops refuse guts', goods: 'goods wares merchandise', luxury: 'luxury luxuries jewellery jewelry perfume finery', lamp: 'lamp lantern', street: 'street road pavement gutter', well: 'well' },
  who: { baker: 'baker', fisher: 'fisherman fishermen fisher fisherfolk', merchant: 'merchant trader', tavernkeeper: 'tavernkeeper innkeeper barkeep publican landlady', landlord: 'landlord homeowner', tenant: 'tenant renter lodger', guard: 'guard watch watchman constable police', farmer: 'farmer', sailor: 'sailor captain crew', miller: 'miller', carpenter: 'carpenter', smith: 'smith blacksmith', priest: 'priest vicar', musician: 'musician fiddler singer bard', physician: 'physician doctor healer', teacher: 'teacher', butcher: 'butcher', beggar: 'beggar', child: 'child children kid minor', adult: 'adult grownup', elder: 'elder elderly pensioner', visitor: 'visitor foreigner stranger outsider tourist foreign', rich: 'rich wealthy', poor: 'poor needy destitute', unemployed: 'unemployed jobless idle', worker: 'worker labourer employee staff', parent: 'parent mother father', single: 'unmarried bachelor spinster', married: 'married husband wife wives couple', newcomer: 'newcomer', shopkeeper: 'shopkeeper stallholder', employer: 'employer boss bosses', magistrate: 'magistrate mayor', widow: 'widow widower', smuggler: 'smuggler', thief: 'thief thieves robber burglar pickpocket', household: 'household family families homes' },
  at: { market: 'market marketplace', tavern: 'tavern pub inn bar alehouse', granary: 'granary', courthouse: 'courthouse court', docks: 'dock quay pier wharf', church: 'church chapel', school: 'school', bakery: 'bakery bakeries', square: 'square', street: 'street road alley outside outdoors', harbour: 'harbour harbor port', beach: 'beach shore', hill: 'hill', home: 'at_home indoors', mill: 'mill', lighthouse: 'lighthouse', well: 'well' },
  act: { sell: 'sell sold sale vend', buy: 'buy bought purchase', make: 'bake brew grow produce', own: 'own keep possess', breed: 'breed raise', kill: 'kill slay slaughter dead catch hunt harm', hoard: 'hoard stockpile store hide stash', import: 'import', export: 'export abroad', carry: 'carry bear bring', wear: 'wear', dump: 'dump throw litter toss', steal: 'steal stole theft rob stealing', give: 'give donate', build: 'build construct', repair: 'repair mend fix', clean: 'clean sweep tidy scrub wash', rent: 'rent', feed: 'feed', fish: 'fish fishing', work: 'work labour job toil', open: 'open close shut trade closed', noise: 'noise noisy loud shout yell quiet silence silent hammer racket din', drink: 'drink drunk drunkenness', gamble: 'gamble bet dice cards wager', gather: 'gather crowd group assemble assembly meeting', enter: 'enter curfew visit', leave: 'leave depart', loiter: 'loiter linger', beg: 'beg begging', marry: 'marry wed wedding marriage', fight: 'fight brawl duel punch', evict: 'evict eviction', lend: 'lend loan interest moneylending', borrow: 'borrow', hire: 'hire wage paid', fire: 'fire sacked dismiss', music: 'music sing dance fiddle song play', insult: 'insult swear rude curse', gossip: 'gossip rumour rumor slander lie', sleep: 'sleep nap asleep', light: 'lit light', report: 'report informer inform', attend: 'attend', smuggle: 'smuggle contraband', petition: 'petition complain complaint', moor: 'moor dock anchor', inherit: 'inherit inheritance' },
  do: { ban: 'no nobody ban forbid forbidden illegal prohibit outlaw never cannot stop without crime', require: 'must shall every have_to has_to need require should', tax: 'tax levy duty tariff toll fee', subsidise: 'give free receive subsidise subsidize get pension help', bounty: 'bounty reward prize earn', cap: 'most maximum cap limit over above exceed than freeze', floor: 'least minimum below less under', ration: 'ration', schedule: 'only', license: 'licence license permit licensed' },
};
const STOP = new Set('the of to and or in on at is are be been being it its a an any all that this these those by for with from as his her their your you they he she who whom whoever anyone anybody everyone everybody nobody someone person people resident citizen town townsfolk island will would may can not dont do does did if then than there here so also too up out into onto we our us i my not one ones own must shall no more per each every law hereby unless except until while when before after between during amount number coin week day night hour time new now'.split(' '));

export const stem = w => {
  if (w.length <= 3) return w;
  w = w.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^su])s$/, '$1');
  if (w.length > 5) w = w.replace(/ing$|ed$/, '').replace(/([bdfgmnprt])\1$/, '$1');
  return w.length > 3 ? w.replace(/e$/, '') : w;
};
const MAP = {};                                                    // stem -> { type: [values] }
const PHR = [];
for (const [type, m] of Object.entries(LEX)) for (const [val, syn] of Object.entries(m)) for (const s of syn.split(' ')) {
  if (s.includes('_')) PHR.push([s.replace(/_/g, ' '), type, val]);
  else ((MAP[stem(s)] ??= {})[type] ??= []).push(val);
}

function normalise(t) {
  t = ` ${t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'")} `;
  t = t.replace(/\bcan't\b|\bcannot\b/g, 'can not').replace(/n't\b/g, ' not').replace(/'s?\b/g, '')
    .replace(/\bo'?clock\b/g, ' ').replace(/\bno (one|body)\b/g, 'nobody').replace(/\bevery (one|body)\b/g, 'everyone').replace(/\bany (one|body)\b/g, 'anyone')
    .replace(/\btwenty[- ]?five\b/g, '25').replace(/\ba dozen\b/g, '12').replace(/\b(a|one) hundred\b/g, '100')
    .replace(/\b(a |one )?half\b(?! past)/g, ' 50 percent ').replace(/\b(a|one) third\b/g, '33 percent').replace(/\b(a|one) quarter\b/g, '25 percent').replace(/\b(a|one) fifth\b/g, '20 percent').replace(/\b(a|one) tenth\b/g, '10 percent')
    .replace(/\b(a|an) (coin|penny)\b/g, '1 coin').replace(/\bpenny|pennies|pence|crowns?|gold pieces?|shillings?\b/g, 'coins')
    .replace(/(\d)\s*%/g, '$1 percent').replace(/\bper cent\b/g, 'percent');
  return t.replace(/\b[a-z]+\b/g, w => w in NUM && w !== 'one' ? NUM[w] : w).replace(/\bone (?=coin|percent|hour|week|day|month|loaf|sack|barrel|mug|bottle|per|each|dog|cat|fish|bundle|portion|cheese|night|rat|house)/g, '1 ')
    .replace(/[^a-z0-9.,;:!?\s-]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ');
}
const UNITW = 'loaf|loaves|sacks?|barrels?|mugs?|bottles?|bundles?|portions?|cups?|baskets?|pieces?|items?|pounds?|crates?|kegs?|pints?|bags?';
const UNITRE = new RegExp(`^(${UNITW.replace('loaf|loaves|', '')})$`);
const clock = (n, ap, late) => { n = +n; if (n > 23) return null; if (ap === 'pm' && n < 12) return n + 12; if (ap === 'am') return n % 12; if (ap) return n; return late && n < 12 ? n + 12 : n; };
const HR = String.raw`(midnight|noon|midday|dawn|sunrise|dusk|sunset|dark|nightfall|\d{1,2})(?:\s*(am|pm|in the morning|in the afternoon|in the evening|at night))?`;
const hour = (w, ap, late) => ({ midnight: 0, noon: 12, midday: 12, dawn: 6, sunrise: 6, dusk: 20, sunset: 20, dark: 21, nightfall: 21 })[w] ?? clock(w, ap === 'in the morning' ? 'am' : ap && ap !== 'am' ? 'pm' : ap, late);
const DAYS = { monday: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu', friday: 'fri', saturday: 'sat', sunday: 'sun', weekend: 'weekend', weekday: 'weekday', 'market day': 'market_day', festival: 'festival', 'holy day': 'holy_day', holiday: 'holy_day', sabbath: 'sun' };

// Takes the "when" out of a piece of text. guess = the end of the period was not written.
function takeWhen(s) {
  const w = {}; let guess = false;
  const cut = (re, f) => { s = s.replace(re, (...m) => f(...m) === false ? m[0] : ' <when> '); };
  const set = (a, b, g) => { if (a == null || b == null || a === b || w.hours) return false; w.hours = [a, b]; guess ||= !!g; };
  cut(new RegExp(String.raw`\b(?:between|from)?\s*${HR}\s*(?:and|to|until|till|through)\s*${HR}\b(?! coins| percent)`), (_, a, p, b, q) => {
    if (/\d/.test(a) && /\d/.test(b) && !p && !q && !/between|from/.test(_)) return false;
    let x = hour(a, p ?? (q && +a < +b ? q : p)), y = hour(b, q); if (!p && !q && y <= x) y += 12; return set(x, y % 24); });
  cut(new RegExp(String.raw`\b(?:after|past|by|at|from)\s+${HR}\b(?! coins| percent| people| hours| weeks| days)`), (m, a, p) => { if (/^(at|by)/.test(m) && !p && /\d/.test(a) && !/\b(clos|shut|asleep|open)/.test(s)) return false;
    return /\bopen\w* by/.test(s) ? set(hour(a, p), 12, 1) : set(hour(a, p, true), hour(a, p, true) >= 6 && /\bonly\b/.test(s) ? 0 : 6, 1); });
  cut(new RegExp(String.raw`\b(?:before|until|till)\s+${HR}\b(?! coins| percent| people| hours| weeks| days)`), (_, a, p) => { const h = hour(a, p); return set(h <= 9 ? 22 : 6, h, 1); });
  cut(/\b(?:at|during the|by|all|per)? ?night( ?time)?\b(?! in jail)/, m => /per/.test(m) ? false : set(21, 6));
  cut(/\b(?:in|during) (?:the )?(morning|afternoon|evening|day ?time|day ?light)\b|\bdaylight\b/, (m, a) => { const [x, y] = { morning: [6, 12], afternoon: [12, 18], evening: [18, 22] }[a] ?? [6, 21]; return set(x, y); });
  for (const [k, v] of Object.entries(DAYS)) cut(new RegExp(String.raw`\b(?:on |at |during |over |every )?(?:the |a )?${k}s?\b`), () => { (w.days ??= []).push(v); });
  cut(/\b(?:in|during|over)?\s*(?:the )?(spring|summer|autumn|fall|winter)\b/, (_, a) => { w.season = a === 'fall' ? 'autumn' : a; });
  cut(/\b(?:in|during|when there is|when it|if it|while it)?\s*(?:the |a )?(rain|storm|fog|snow|heat ?wave)(?:s|ing|y)?\b/, (_, a) => { w.weather = a.startsWith('heat') ? 'heat' : a; });
  return [s, Object.keys(w).length ? w : null, guess];
}

const PER = '(?: ?(?:per|a|an|each|every|for each|for every) (day|night|week|month|year|person|head|sale|loaf|sack|barrel|mug|bottle|item|rat|piece))?';
export function parse(text) {
  let s = normalise(text); const p = { obj: [], who: [], at: [], act: [], do: [], amts: [], unless: [], guess: [] };
  let m;
  // exceptions
  if (m = s.match(/(?:,\s*)?\b(?:except|unless|excluding|other than|apart from|but not|save for|nobody but|only (?=(?:the |licen[cs]ed )?\w+ (?:may|can|shall)\b))/)) {
    const lead = /nobody but|only/.test(m[0]), licd = lead && /^licen/.test(s.slice(m.index + m[0].length));
    let tail = s.slice(m.index + m[0].length), end = lead ? tail.search(/\b(may|can|shall|must)\b/) : tail.search(/[,;.](?!\d)/);
    if (end < 0) end = tail.length;
    const x = tail.slice(0, end); let [r, w] = takeWhen(x); const g = tokens(r), sc = [];
    const lic = /licen[cs]e|permit/.test(r);
    if (w) sc.push({ when: w });
    if (g.who.length) sc.push({ who: g.who });
    if (lic) sc.push({ if: [{ k: 'licensed' }] });
    if (!sc.length && g.at.length) sc.push({ at: g.at });
    if (licd) { p.unless = [{ if: [{ k: 'licensed' }] }]; s = `${s.slice(0, m.index)} ${tail.replace(/licen[cs]ed/, '')}`; } else if (sc.length) { p.unless = sc; s = `${s.slice(0, m.index)} ${lead ? 'nobody' : ''} ${tail.slice(end)}`; } else p.guess.push('the exception');
  }
  // penalty
  s = s.replace(/\b(?:a|the) night in (?=jail|prison|gaol|the stocks)/, '1 night in ');
  const pen = (re, f) => { if (!p.pen && (m = s.match(re))) { p.pen = f(m); s = s.replace(m[0], ' <pen> '); } };
  pen(/\b(?:on pain of|punish\w* (?:by|with)|penalty|fined?|pay a fine|will be fined|costs? you)[^.;\d]{0,14}(\d+) coins?(?: fine)?/, m => ({ kind: 'fine', n: +m[1] }));
  pen(/\b(\d+) coins? (?:fine|penalty)/, m => ({ kind: 'fine', n: +m[1] }));
  pen(/(?:\b(\d+) (?:days?|nights?) in )?\b(?:jail|prison|gaol|the stocks|locked up|imprisoned)\b(?: for (\d+) (?:days?|nights?))?/, m => ({ kind: 'jail', ...((m[1] ?? m[2]) && { n: +(m[1] ?? m[2]) }) }));
  pen(/\bbanish\w*|\bexiled?\b|\bthrown out of town\b|\brun out of town\b/, () => ({ kind: 'banish' }));
  pen(/\b(?:confiscated?|seized?|forfeit\w*|shall lose (?:it|them))\b/, () => ({ kind: 'seize' }));
  pen(/\b(?:publicly )?shamed\b/, () => ({ kind: 'shame' }));
  pen(/\bwork for the town\b|\bhard labour\b/, () => ({ kind: 'labour' }));
  // duration
  if (m = s.match(/\b(?:for|during)?\s*(?:the )?(?:next )?(\d+) (week|month)s?\b(?! (?:in|old))/)) if (/for|next/.test(m[0])) { p.weeks = Math.min(52, m[1] * (m[2] === 'month' ? 4 : 1)); s = s.replace(m[0], ' '); }
  if (m = s.match(/\buntil next week\b|\bthis week\b/)) { p.weeks = 1; s = s.replace(m[0], ' '); }
  // town stock condition
  if (m = s.match(/\b(?:when|while|if|whenever)\b([^,.;]*?)\b(under|below|less than|fewer than|over|above|more than)\s+(\d+)(?: (?:sacks?|barrels?|loaves|of|grain|flour|bread|fish))*/)) {
    const o = tokens(m[0]).obj[0] ?? (/granary/.test(m[0]) ? 'grain' : null);
    if (o) { p.if = [{ k: 'stock', obj: o, op: /over|above|more/.test(m[2]) ? 'gt' : 'lt', n: +m[3] }]; s = s.replace(m[0], ' '); }
  }
  let g; [s, p.when, g] = takeWhen(s); if (g) p.guess.push('when the period ends');
  // amounts
  const amt = (re, unit) => { s = s.replace(re, (all, n, per) => { if (n > 999) { p.guess.push('a number too large to write down'); return ' <big> '; }
    p.amts.push({ n: +n, unit, ...(per && { per: { night: 'day', head: 'person' }[per] ?? (V.per.has(per) ? per : 'item') }) }); if (/for (each|every)/.test(all)) p.each = true;
    return ` <${unit}> ${per && !/^(day|night|week|month|year|person|head|sale|item|piece)$/.test(per) && !UNITRE.test(per) ? per : ''} `; }); };
  amt(new RegExp(String.raw`\b(\d+) coins?${PER}`, 'g'), 'coin');
  if (/<coin> (?:for|to) (?:each|every|any|whoever)/.test(s.replace(/\s+/g, ' '))) p.each = true;
  amt(new RegExp(String.raw`\b(\d+) percent`, 'g'), 'pct');
  amt(new RegExp(String.raw`\b(\d+) hours?${PER}`, 'g'), 'hour');
  amt(/\b(\d+) (?:people|persons|men|guests|customers)()/g, 'person');
  if (/\b(groups?|crowds?|gather\w*)\b/.test(s)) amt(/\b(\d+)\b()/g, 'person');
  s = s.replace(new RegExp(String.raw`\b(\d+)( (?:${UNITW}|[a-z]+)(?: of [a-z]+)?)?((?: [a-z]+){0,2}? ?(?:per|a|an|each|every) (day|night|week|month|household|family|person))?\b`, 'g'), (all, n, unit, tail, per) => {
    if (n > 999) return ' <big> ';
    p.amts.push({ n: +n, unit: 'item', ...(per && V.per.has({ night: 'day' }[per] ?? per) && per !== 'person' && { per: { night: 'day' }[per] ?? per }) }); return ` <item> ${(unit ?? '').split(' ').filter(w => !UNITRE.test(w)).join(' ')} ${tail ?? ''} `; });
  s = s.replace(/\s+/g, ' ');
  if (p.amts.length && !p.amts[0].per && (m = s.match(/\b(?:per|a|each|every) (day|week|month)\b|\b(daily|weekly)\b/))) p.amts[0].per = m[1] ?? { daily: 'day', weekly: 'week' }[m[2]];
  Object.assign(p, (({ obj, who, at, act, do: d }) => ({ obj, who, at, act, do: d }))(tokens(s)));
  if (/\b(at|in) home\b/.test(s)) { p.at.push('home'); p.obj = p.obj.filter(o => o !== 'house'); }
  if (p.act.length > 1 && p.act.includes('fish') && !/\bfishing\b|\b(?:may|not|to|must|can) fish\b/.test(s)) p.act = p.act.filter(a => a !== 'fish');
  if (p.act.includes('fish') && /\bfishing\b/.test(s)) p.obj = p.obj.filter(o => o !== 'fish');
  if (p.act.some(a => a === 'report' || a === 'insult' || a === 'evict')) p.who = p.who.filter(w => { const i = whoAt(s, w), v = s.search(/\b(report|inform|turn|insult|swear|evict)/); return v < 0 || i < v; });
  else if (p.who.length > 1) p.who = joined(s, p.who);
  if (!p.amts.length && p.obj.length && /\b(give|given|gets?|receives?|hand out|free)\b/.test(s)) p.amts.push({ n: 1, unit: 'item', ...((m = s.match(/\b(?:per|a|each|every) (day|week|month)\b|\b(daily|weekly)\b/)) && { per: m[1] ?? { daily: 'day', weekly: 'week' }[m[2]] }) });
  // "sell ale to children" is about who may buy; "hire children" is about who may work
  if (p.who.length && p.act.includes('sell') && new RegExp(String.raw`\bto (?:the |any |a )?(\w+)`).test(s) && tokens(RegExp.$1).who.length) p.act = ['buy', ...p.act.filter(a => a !== 'sell' && a !== 'buy')];
  if (p.act.includes('hire') && p.who.includes('child')) p.act = ['work'];
  p.force = force(s, p); p.rest = s; p.feats = feats(s, p); return p;
}
const whoAt = (s, v) => { for (const m of s.matchAll(/[a-z]+/g)) if (MAP[stem(m[0])]?.who?.includes(v)) return m.index; return -1; };
// Several groups count together only when joined by "and", "or" or a comma: "parents get 2 coins for their children" is about parents.
function joined(s, who) {
  const at = who.map(v => [whoAt(s, v), v]).sort((a, b) => a[0] - b[0]), out = [at[0][1]];
  for (let i = 1; i < at.length && at[i][0] >= 0; i++) if (at[i][0] === at[i - 1][0] || /^[a-z]+\s*(,|and|or|,\s*and)\s*(the )?$/.test(s.slice(at[i - 1][0], at[i][0]))) out.push(at[i][1]); else break;
  return out;
}
const PET = /^(cat|dog|gull|pig|chicken|goat|horse|animal|rat)$/;
// The usual action when the text names a thing or place but no verb.
function usualAct(d, p) {
  const o = p.obj[0], coin = p.amts.some(a => a.unit !== 'item');
  if (d === 'bounty') return !o ? 'report' : PET.test(o) ? 'kill' : /house|shop|boat/.test(o) ? 'build' : 'make';
  if (d === 'schedule' || d === 'require' && !o) return p.at.length ? (d === 'schedule' ? 'open' : 'attend') : null;
  if (!o) return d === 'ban' || d === 'tax' ? (p.at.length ? 'enter' : d === 'tax' ? 'earn' : null) : null;
  if (o === 'hat') return d === 'tax' ? 'own' : 'wear'; if (o === 'weapon' && d !== 'tax') return 'carry'; if (o === 'boat' && d === 'tax') return 'moor';
  if (o === 'house' && (d === 'cap' || d === 'floor') && coin) return 'rent';
  if (PET.test(o) || /house|shop|lamp/.test(o) || (d === 'cap' && !coin) || d === 'require') return 'own';
  return d === 'subsidise' ? (coin ? 'buy' : null) : d === 'ration' ? null : 'sell';
}
// What kind of law is it? Cue words, 0-1 per kind. The library settles what the cues leave open.
function force(s, p) {
  const f = {}, up = (d, v) => { f[d] = Math.max(f[d] ?? 0, v); }, t = re => re.test(s), has = u => p.amts.some(a => a.unit === u), money = has('coin') || has('pct'), any = p.amts.length > 0;
  const neg = t(/\b(no|not|nobody|never|ban\w*|forbid\w*|illegal|prohibit\w*|outlaw\w*|stop|against the law|is a crime|refuse|end to)\b/);
  const more = t(/\b(more than|over|above|exceed\w*|larger than|longer than|bigger than|higher than|greater than|beyond)\b/), less = t(/\b(less than|under|below|fewer than|lower than|cheaper than)\b/);
  if (t(/\b(licen[cs]e\w*|permit|permits)\b/)) return { license: 1 };
  if (t(/\bration\w*/)) up('ration', 1);
  if (t(/\b(tax\w*|levy|duty|tariff|toll|fee)\b/)) up('tax', 1);
  if (any) {
    if (t(/\b(at most|maximum|no more than|limit\w*|cap|capped|up to|freeze|or less|not exceed|no higher than)\b/) || neg && more || less && !neg) up('cap', 1);
    if (t(/\b(at least|minimum|or more)\b/) || neg && less) up(money || !t(/\bmust|shall|has to|have to\b/) ? 'floor' : 'require', 1);
    if (has('item') && p.amts.some(a => a.unit === 'item' && a.per)) { up('ration', p.act.length ? 0.4 : 0.8); }
  }
  if (money && p.each) up('bounty', p.who.length ? 0.6 : 1);
  if (money) {
    if (t(/\b(bounty|reward\w*|prize|earns?|informers?)\b/) || t(/\b(?:<coin>|coins?) (?:for|to) (?:each|every|anyone|everyone|any|whoever|a dead)\b/) || t(/\b(whoever|anyone who)\b.*\b(gets?|receives?|is paid)\b/)) up('bounty', 1);
    if (t(/\b(give|gets?|receives?|subsid\w*|hand out|help|pension|the town (?:pays|will pay|shall pay)|half price|grant)\b/) || t(/^\W*pay\b/)) up('subsidise', 0.8);
    if (t(/\b(pays?|owes?|charge|costs?|takes?|hand over)\b/) && !t(/^\W*pay\b|the town (?:pays|will pay|shall pay)/) && !neg) up('tax', 0.7);
  }
  if (!money && t(/\b(give|gets?|receives?|free|hand out)\b/) && !neg) up('subsidise', 0.9);
  if (t(/\bonly\b/) && p.when) up('schedule', 1);
  if (!any && (neg || t(/\b(clos\w*|shut\w*|silence|silent|quiet|curfew|keep out)\b/))) up('ban', 1);
  if (p.pen) up('ban', 0.9);
  if (!neg && t(/\b(must|shall|has to|have to|required|need to|every\w* (?:should|shall))\b/)) up('require', money || f.cap || f.floor || f.ration === 1 ? 0.3 : 1);
  return f;
}
function tokens(s) {
  const o = { obj: [], who: [], at: [], act: [], do: [] };
  const add = (t, v) => o[t].includes(v) || o[t].push(v);
  for (const [ph, t, v] of PHR) if (s.includes(ph)) add(t, v);
  for (const w of s.match(/[a-z]+/g) ?? []) for (const [t, vs] of Object.entries(MAP[stem(w)] ?? {})) for (const v of vs) add(t, v);
  return o;
}
// Matching features: stemmed words, pairs of words, and "there is a THING / PLACE / AMOUNT here" marks. Things themselves weigh little.
function feats(s, p) {
  const f = {}, ws = (s.match(/<\w+>|[a-z]+/g) ?? []).map(w => w[0] === '<' ? w : stem(w)).map(w => {
    const t = MAP[w]; return t && !t.act && !t.do ? (t.obj ? '#obj' : t.who ? '#who' : t.at ? '#at' : w) : w; });
  ws.forEach((w, i) => { f[w] = 1; if (i) f[`${ws[i - 1]}_${w}`] = 0.6; });
  for (const a of p.act) f[`act:${a}`] = 1; for (const d of p.do) f[`do:${d}`] = 1; for (const o of p.obj) f[`obj:${o}`] = 0.4; for (const a of p.at) f[`at:${a}`] = 0.3;
  return f;
}

export const SURE = 0.62, OFFER = 0.45;                            // set on the library itself plus nonsense laws, never on the test laws
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export class Reader {
  constructor(lines) {
    this.e = lines.map(l => { const [text, short] = l.split(' | '); const p = parse(text); return { text, rules: fromShort(short), p }; });
    const df = {}; for (const e of this.e) for (const k in e.p.feats) df[k] = (df[k] ?? 0) + 1;
    const N = this.e.length; this.idf = k => Math.log((N + 1) / ((df[k] ?? 0) + 0.5));
    this.known = new Set(); for (const e of this.e) for (const w of e.p.rest.match(/[a-z]+/g) ?? []) this.known.add(stem(w));
    this.inv = new Map();
    this.e.forEach((e, i) => { e.i = i; e.len = 0; for (const k in e.p.feats) { const v = e.p.feats[k] * this.idf(k); e.len += v * v; (this.inv.get(k) ?? this.inv.set(k, []).get(k)).push([i, v]); } e.len = Math.sqrt(e.len); });
  }
  search(p, skip) {
    const sc = new Float64Array(this.e.length); let len = 0;
    for (const k in p.feats) { const v = p.feats[k] * this.idf(k); len += v * v; for (const [i, w] of this.inv.get(k) ?? []) sc[i] += v * w; }
    len = Math.sqrt(len) || 1;
    return this.e.map((e, i) => [i === skip ? -1 : sc[i] / (len * e.len || 1), e]).sort((a, b) => b[0] - a[0]).slice(0, 25);
  }
  // Put the player's slots into a library rule. Returns { rule, lost, cost }.
  fill(e, p) {
    const r = structuredClone(e.rules[0]), L = e.p, lost = []; let cost = 0;
    for (const f of ['who', 'at']) {
      const inLib = r[f]?.some(x => L[f].includes(x)), q = p[f];
      if (r[f] ? inLib : !L[f].length) { if (q.length) r[f] = q.slice(0, 4); else delete r[f]; }
      else if (r[f] && q.length && !inLib) r[f] = q.slice(0, 4);
      else if (!r[f] && L[f].length && q.length && !q.every(x => L[f].includes(x))) cost += 0.08;
    }
    if (p.when) r.when = p.when; else if (r.when) { if (L.when) delete r.when; }
    if (r.do === 'schedule' && !r.when) cost += 1;
    if (r.obj && L.obj.includes(r.obj)) {
      const c = p.obj.filter(o => !(o === 'house' && r.do === 'cap' && r.act !== 'rent' && p.obj.length > 1));
      if (c.length) r.obj = c.includes(r.obj) ? r.obj : c[0]; else { cost += 0.35; lost.push(`you did not say what; I wrote ${r.obj}`); }
    } else if (!r.obj && p.obj.length && !L.obj.length) { const t = { ...r, obj: p.obj[0] }; if (r.act && !validateRule(t).length) r.obj = p.obj[0]; else if (!p.act.length || !p.obj.every(o => MAP[stem(o)]?.act || MAP[stem(o)]?.at)) cost += 0.12; }
    const u = r.amt?.unit, money = u === 'coin' || u === 'pct';
    if (r.amt) {
      const a = p.amts.find(a => a.unit === u) ?? (money ? p.amts.find(a => a.unit === 'coin' || a.unit === 'pct') : null);
      if (a) { r.amt = { ...a, ...(!a.per && r.amt.per && u === 'item' && r.do === 'ration' && { per: r.amt.per }) }; }
      else if (L.amts.length) { cost += 0.3; lost.push('you gave no amount, so the number is my guess'); }
      if (p.amts.length > 1) { cost += 0.1; lost.push('I used only one of your numbers'); }
    } else if (p.amts.length) { cost += 0.4; lost.push('I could not use your number'); }
    delete r.unless; if (p.unless.length) r.unless = p.unless; else if (e.rules[0].unless && !L.unless.length) r.unless = e.rules[0].unless;
    delete r.pen; if (p.pen) r.pen = p.pen;
    delete r.weeks; if (p.weeks) r.weeks = p.weeks;
    if (p.if) r.if = p.if; else if (r.if && !L.if) { const c = r.if[0]; if (c.k === 'owns' && L.obj.includes(c.obj)) { if (p.obj.length) r.if = [{ ...c, obj: p.obj[0] }]; else cost += 0.3; } } else delete r.if;
    return { rule: r, lost, cost };
  }
  // How well a finished rule agrees with the cue words and verbs in the text, beside mere likeness to a library law.
  score(sim, r, p, cost) {
    const f = p.force[r.do] ?? (Object.keys(p.force).length ? 0 : 0.4);
    const u = p.act.length ? null : usualAct(r.do, p);
    const a = !r.act ? (p.act.length ? 0.4 : u ? 0.6 : 0.9) : p.act.includes(r.act) ? 1 : p.act.length ? 0 : r.act === u ? 0.9 : 0.4;
    return 0.45 * sim + 0.3 * f + 0.25 * a - cost;
  }
  // Rules built straight from the cue words, for laws unlike anything in the library.
  built(p) {
    const out = [], c = p.amts.find(a => a.unit === 'coin' || a.unit === 'pct') ?? p.amts[0];
    for (const [d, v] of Object.entries(p.force)) if (v >= 0.7) for (const act of [...p.act, ...(p.act.length ? [] : [usualAct(d, p)]), ...(d === 'ration' || d === 'subsidise' ? [null] : [])]) for (const obj of [p.obj[0], null]) {
      const r = { do: d, ...(act && { act }), ...(obj && { obj }) };
      if (['tax', 'bounty', 'cap', 'floor', 'subsidise', 'ration'].includes(d) || c && (d === 'license' || d === 'require')) { if (!c) continue; r.amt = c; } else if (c) continue;
      if (p.who.length) r.who = p.who.slice(0, 4); if (p.at.length) r.at = p.at.slice(0, 4); if (p.when) r.when = p.when; if (p.if) r.if = p.if;
      if (p.unless.length) r.unless = p.unless; if (p.pen) r.pen = p.pen; if (p.weeks) r.weeks = p.weeks;
      if (!validateRule(r).length) out.push({ rule: structuredClone(r), lost: [], cost: (p.obj.length && !obj && !MAP[stem(p.obj[0])]?.act ? 0.12 : 0) + (p.amts.length > 1 ? 0.1 : 0) });
    }
    return out;
  }
  one(text, skip) {
    const p = parse(text), top = this.search(p, skip); let best = null;
    for (const [sim, e] of top) {
      if (sim <= 0) break;
      const f = this.fill(e, p); if (validateRule(f.rule).length) continue;
      const score = this.score(sim, f.rule, p, f.cost);
      if (!best || score > best.score) best = { ...f, sim, score, from: e, rules: [f.rule, ...(e.rules.length > 1 && same(e.p.who, p.who) ? e.rules.slice(1) : [])] };
    }
    for (const f of this.built(p)) { const score = this.score(0.25, f.rule, p, f.cost); if (!best || score > best.score) best = { ...f, sim: 0.25, score, from: best?.from ?? top[0][1], rules: [f.rule], built: true }; }
    const ws = [...new Set((p.rest.match(/[a-z]+/g) ?? []).filter(w => w.length > 2).map(stem))].filter(w => !STOP.has(w));
    const unknown = ws.filter(w => !MAP[w] && !this.known.has(w));
    const all = Math.max(2, ws.length);
    return { p, best, unknown, strange: unknown.length / all, conf: best ? best.score - 0.5 * unknown.length / all : 0 };
  }
  read(text, { skip = -1, sure = SURE, offer = OFFER } = {}) {
    text = String(text).slice(0, 400);
    let parts = text.split(/[;.]\s+|,? and (?=\w+ (?:may|must|shall|can|will|pay|are|is|has|have)\b|the \w+ (?:pay|must|get)|never\b|nobody|no\b)|, but /i).map(s => s.trim()).filter(s => s.length > 4);
    const whole = this.one(text, skip); let got = [whole];
    if (parts.length > 1 && parts.length <= 4) { const each = parts.map(x => this.one(x, skip)); const good = each.filter(x => x.conf >= offer);
      if (good.length === each.length || good.length && Math.max(...good.map(x => x.conf)) > whole.conf) { got = good; got.dropped = each.length - good.length; } }
    const conf = Math.min(...got.map(g => g.conf)), near = whole.best && { text: whole.best.from.text, rules: whole.best.rules };
    if (!(conf >= offer)) return { band: 'decline', conf, near, unknown: whole.unknown, reply: { read: 'decline', rules: [], say: 'I can make nothing enforceable of that.' } };
    const lost = [...new Set([...got.flatMap(g => [...g.best.lost, ...g.p.guess.map(x => `${x} is my guess`), ...(g.unknown.length ? [`I do not know the word${g.unknown.length > 1 ? 's' : ''} ${g.unknown.slice(0, 3).join(', ')}`] : [])]), ...(got.dropped ? ['part of your law made no sense to me'] : [])])].slice(0, 4);
    const band = conf >= sure && !got.dropped && !got.some(g => g.best.lost.length) ? 'sure' : 'offer';
    const rules = got.flatMap(g => g.best.rules).slice(0, 4);
    return { band, conf, near, unknown: whole.unknown, clash: clashes(rules), reply: { read: lost.length || band === 'offer' ? 'nearest' : 'exact', rules, ...(lost.length || band === 'offer' ? { lost: lost.length ? lost : ['your wording was new to me, so please check it'] } : {}) } };
  }
}
