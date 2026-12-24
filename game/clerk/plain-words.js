// The small words of everyday laws, for plain.js: what counts as one word, how things, people and places are called, sums, and spelling.
// Everything here is exact. A word that only roughly means one of ours is left out, so that the sentence goes to the other reader.

import { learn, mend } from './plain-spelling.js';
import { straighten, TURNED } from './plain-turns.js';

export { learn };
const table = (s) => s.trim().split('\n').map((l) => { const [k, v] = l.split('|').map((x) => x.trim()); return [k, v.split(/\s*,\s*/)];
  });

// ---- what each thing, person and place is called. The key, then its names, singular and plural ---------------------------
export const THINGS = table(`
bread | bread, loaf, loaves, loaf of bread, loaves of bread, bread loaf, bread loaves
cake | cake, cakes, slice of cake, slices of cake
flour | flour, sack of flour, sacks of flour, bag of flour, bags of flour
grain | grain, wheat, corn, sack of grain, sacks of grain, sack of wheat, sacks of wheat, bag of grain, bags of grain
fish | fish, fishes
meat | meat
pie | pie, pies
egg | egg, eggs
milk | milk, jug of milk, jugs of milk
cheese | cheese, cheeses
salt | salt, bag of salt, bags of salt
food | food, foods, meal, meals
ale | ale, ales, beer, beers, pint, pints, pint of ale, pints of ale, pint of beer, pints of beer, glass of beer, glasses of beer
gin | gin, glass of gin, glasses of gin, bottle of gin, bottles of gin
cordial | cordial, glass of cordial, glasses of cordial, lemonade
wine | wine, glass of wine, glasses of wine, bottle of wine, bottles of wine
drink | drink, drinks, alcohol, booze, liquor, alcoholic drink, alcoholic drinks, strong drink
wood | wood, firewood, log, logs, timber
cloth | cloth, bolt of cloth, bolts of cloth
bucket | bucket, buckets, pail, pails
water | water, bucket of water, buckets of water, water bucket, water buckets
fire | fire, fires, bonfire, bonfires
rat | rat, rats
cat | cat, cats, kitten, kittens
pig | pig, pigs, hog, hogs
chicken | hen, hens, chicken, chickens
goose | goose, geese
dog | dog, dogs, puppy, puppies
duck | duck, ducks
gull | gull, gulls, seagull, seagulls
goat | goat, goats
horse | horse, horses, pony, ponies
animal | animal, animals, pet, pets, livestock
cart | cart, carts, wagon, wagons, wheelbarrow, wheelbarrows
stone | stone, stones
rope | rope, ropes
tool | tool, tools
candle | candle, candles
medicine | medicine, medicines
weapon | weapon, weapons, sword, swords, knife, knives, gun, guns
bell | bell, bells
hat | hat, hats
net | net, nets, fishing net, fishing nets
rubbish | rubbish, litter, trash, garbage
luxury | luxury, luxuries, luxury goods
goods | anything, things, goods, everything, stuff, any goods
coin | money, coins, cash
house | house, houses, home, homes, cottage, cottages
roof | roof, roofs
shop | shop, shops, store, stores
boat | boat, boats, ship, ships, vessel, vessels
street | street, streets, road, roads
lamp | lamp, lamps, lantern, lanterns
well | well, wells`);
export const PEOPLE = table(`
baker | baker, bakers
fisher | fisherman, fishermen, fisher, fishers, fisherwoman, fisherwomen
farmer | farmer, farmers
tavernkeeper | brewer, brewers, publican, publicans, tavern keeper, tavern keepers, tavernkeeper, tavernkeepers, innkeeper, innkeepers, landlady, landladies, barman, barmen, barkeep, barkeeps, bartender, bartenders, bar owner, bar owners, pub owner, pub owners
weaver | weaver, weavers
smith | smith, smiths, blacksmith, blacksmiths
woodcutter | woodcutter, woodcutters, lumberjack, lumberjacks
landlord | landlord, landlords
labourer | labourer, labourers, laborer, laborers
docker | docker, dockers
sailor | sailor, sailors
visitor | visitor, visitors, tourist, tourists, outsider, outsiders, traveller, travellers, traveler, travelers, visitors to the town, visitors to town, foreigner, foreigners, stranger, strangers
guard | constable, constables, guard, guards, police, policeman, policemen, cop, cops, town guard
merchant | merchant, merchants, trader, traders, market trader, market traders
shopkeeper | shopkeeper, shopkeepers, shop owner, shop owners, shop keeper, shop keepers
employer | boss, bosses, employer, employers, business owner, business owners, business, businesses, company, companies
worker | worker, workers, employee, employees
tenant | tenant, tenants, renter, renters
unemployed | unemployed, jobless
rich | rich, wealthy
poor | poor
thief | thief, thieves, robber, robbers, burglar, burglars
smuggler | smuggler, smugglers
magistrate | magistrate, mayor
child | child, children, kid, kids, minor, minors, youngster, youngsters
adult | adult, adults, grownup, grownups, grown up, grown ups
elder | elderly, pensioner, pensioners
parent | parent, parents, people with children, families with children, people with kids, those with children, families with kids
widow | widow, widows
newcomer | newcomer, newcomers
miller | miller, millers
carpenter | carpenter, carpenters
butcher | butcher, butchers
priest | priest, priests, vicar, vicars
musician | musician, musicians
physician | doctor, doctors, physician, physicians
teacher | teacher, teachers
beggar | beggar, beggars`);
export const PLACES = table(`
market | market, marketplace, markets, market place
tavern | tavern, pub, inn, bar, taverns, pubs, inns, bars, loophole, alehouse, ale house, public house
granary | granary, grain store
courthouse | courthouse, court, court house
docks | docks, dock, quay, port, quayside, wharf, waterfront
church | church, chapel
school | school
bakery | bakery, bakeries, bakers shop
square | square, town square, market square
street | street, streets, road, roads
harbour | harbour, harbor
beach | beach
hill | hill
mill | mill
lighthouse | lighthouse
shop | shop, shops
cod_row | cod row
net_lane | net lane
hook_street | hook street
well_lane | well lane
bell_street | bell street
chapel_rise | chapel rise`);
/** Words for people that are really a state they are in. */
export const STATES = table(`
drunk | drunk, drunken
homeless | homeless
hungry | hungry
idle | out of work, without a job, without work, out of a job, with no work, with no job, jobless and idle
in_debt | in debt`);
/** One of something eaten, drunk or carried, whatever its name: "a pint of ale" is one ale. */
export const UNITS = new Set(THINGS.flatMap(([, l]) => l).filter((x) => x.includes(' of ')));

// ---- short forms and slips that people really type ------------------------------------------------------------------------
const SHORT = Object.fromEntries(table(`
nobody | noone, no1, nobdy, noboby, noobdy
not | nt
everyone | every1, evryone, everone, everybody, evrybody, everyman, y'all, yall, everyones, everybodys, everyones'
anyone | any1, anybody
someone | some1, somebody
people | ppl, peeps, peoples, folk, folks, citizens, residents, townsfolk, townspeople, villagers, inhabitants, persons
you | u, ye, yer, thou, thee
shall | shalt
has | hath
your | ur, thy, thine
are | r, iz
and | n, &, +, an'
allowed | aloud, alowed, allowd, alloud
please | pls, plz, plse, pleese
because | cuz, coz, cos, bc, bcuz, becuase, becos
except | xcept, exept, excpet, expect
the | teh, hte, da, th
night | nite, nights, nighttime, nightime, nites
midnight | midnite, midnights
tonight | tonite
whoever | whomsoever, whosoever, whomever, whoso, whoevers
hours | hrs, hr
minutes | mins
tavern | tavrn, boozer
unless | unles
birthday | bday
through | thru
with | w/
without | w/o
before | b4
until | til, till, untill, 'til
licence | license, permit, licenses, licences, permits
going to | gonna
have to | gotta, hafta
want to | wanna
every | evry, evrey
have | hav, av
than | thn
shilling | bob
shillings | coin, coins, dollar, dollars, pound, pounds, buck, bucks, quid, euro, euros
sixpence | sixpences, tanner
penny | pence, pennies
forbidden | verboten, prohibited, outlawed, banned, unlawful
tax | taxs, taxe
prison | gaol
sell | sel
keep | kep
open | opn
pay | pey
may | mey
must | mst
all right | alright
percent | pc
maximum | max
minimum | min
centre | center
neighbour | neighbor`).flatMap(([k, l]) => l.map((x) => [x, k])));
/** Coins of other countries. They count as shillings, and the clerk says so. */
const ABROAD = new Set(['dollar', 'dollars', 'pound', 'pounds', 'buck', 'bucks', 'quid', 'euro', 'euros']);
const NOT = { ca: 'can not', can: 'can not', wo: 'will not', sha: 'shall not', ai: 'are not' };
const BARE_NOT = Object.fromEntries(('cant dont doesnt wont shouldnt mustnt isnt arent wasnt couldnt wouldnt shant neednt havent hasnt ' +
  'didnt aint'
  ).split(' ').map((w) => [w, NOT[w.slice(0, -2)] ?? `${w.slice(0, -2)} not`]));
const PAIRS = { 'no one': 'nobody', 'no body': 'nobody', 'no person': 'nobody', 'no citizen': 'nobody', 'no resident': 'nobody',
  'no man': 'nobody',
  'no people': 'nobody', 'not anyone': 'nobody', 'none may': 'nobody may', 'none shall': 'nobody shall', 'none must': 'nobody must', 'none can': 'nobody can', 'none of': 'none of', 'none are': 'nobody is',
  'every one': 'everyone', 'every body': 'everyone', 'every person': 'everyone', 'each person': 'everyone', 'all people': 'everyone',
  'every resident': 'everyone', 'every citizen': 'everyone', 'any one': 'anyone', 'any body': 'anyone', 'any person': 'anyone',
  'any more': 'anymore', 'some one': 'someone', 'per cent': 'percent', 'o clock': 'oclock', 'all people': 'everyone', 'week end':
    'weekend',
  'week ends': 'weekends', 'mid night': 'midnight', 'mid day': 'noon', 'old people': 'elderly', 'old folk': 'elderly', 'each other':
    'eachother',
  'sell bred': 'sell bread', 'buy bred': 'buy bread', 'bake bred': 'bake bread', 'of bred': 'of bread', 'free bred': 'free bread',
    'for bred': 'for bread',
  'more then': 'more than', 'less then': 'less than', 'higher then': 'higher than', 'lower then': 'lower than', 'cheaper then':
    'cheaper than',
  'half a crown': 'halfcrown', 'half crown': 'halfcrown', 'not any': 'no', 'grown ups': 'grownups', 'bed time': 'bedtime',
  'sun down': 'sundown', 'sun set': 'sunset', 'sun rise': 'sunrise', 'dinner time': 'dinnertime', 'my self': 'myself', 'a lot': 'alot',
  'as of now': 'henceforth', 'right now': 'now', 'day time': 'daytime', 'day light': 'daylight', 'per head': 'per person',
  'x mas': 'christmas' };
/** Said for company. Nothing a law says hangs on them. */
const CHAFF = new Set(('obviously obvs obvi tbh imo imho lol lmao lolz rofl haha hahaha hehe kindly thx thanx ty bro bruh dude mate guys literally actually basically ' +
  'seriously honestly frankly really hereby forthwith duly officially definitely def deffo certainly surely fam pal asap ffs omg wtf smh idk bloody damn goddamn ' +
  'fucking freaking frickin flipping henceforward solemnly expressly likewise furthermore moreover therefore thus hence indeed').split(' '));
const COUNT = ('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen ' +
  'nineteen').split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const LUMPS = { dozen: 12, hundred: 100 };
/** Sums that are one word, in pence. */
const SUMS = { sixpence: 6, tuppence: 2, twopence: 2, threepence: 3, thruppence: 3, fourpence: 4, fivepence: 5, eightpence: 8, ninepence:
  9,
  tenpence: 10, halfpenny: 1, farthing: 1, groat: 4, florin: 24, halfcrown: 30, crown: 60, crowns: 60, guinea: 252, guineas: 252 };

learn(TURNED); learn(['shilling', 'shillings', 'penny', 'percent', 'maximum', 'minimum', ...COUNT, ...Object.keys({ ...TENS, ...LUMPS, ...SUMS })]);

// ---- a text in words ---------------------------------------------------------------------------------------------------------
const RAW = new RegExp([
  /24\s?\/\s?7(?!\d)/, /[£$€]\s?\d+(?:\.\d+)?/, /\d+\s?s\.?\s?(?:and\s)?\d+\s?d\b/, /\d+\/\d+(?=\D|$)/, /\d+\s?(?:s|\/-|d|p)(?![a-z])/,
    /\d+(?:\.\d+)?\s?(?:%|percent\b|per cent\b)/,
  /\d{1,2}(?:[:.]\d\d)?\s?(?:am|pm|a\.m\.?|p\.m\.?)(?![a-z])/, /\d{1,2}:\d\d/, /\d+(?:st|nd|rd|th)\b/, /\d+(?:,\d{3})*/,
    /w\/o?(?![a-z])/, /[a-z]+(?:\d+[a-z]*|(?:'[a-z]+)*)/, /[.,;:!?()\n&+=\/-]/,
].map((r) => r.source).join('|'), 'g');
const hour = (s) => { const [, h, m, half] = s.match(/^(\d+)(?:[:.](\d+))?\s?([ap])?/); return { h: +h, m: +(m ?? 0), half }; };
/**
 * The words of a text, mended, each with its place in it. w: the word, or one of # (n), #money (pence), #pct (n), #hour (h, half),
 * or a stop. null when the text holds something that is no word, such as another alphabet.
 */
export function tokens(text) {
  const low = text.toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”"*_]/g, ' ').replace(/[–—]/g, '-').replace(/\t/g, ' ');
  const out = [], put = (w, a, b, more) => out.push({ w, a, b, ...more }); let at = 0;
  for (const m of low.matchAll(RAW)) {
    if (/[^\s']/.test(low.slice(at, m.index))) return null; const s = m[0], a = m.index, b = at = a + s.length; let x;
    if (/^24\s?\/\s?7$/.test(s)) put('allday', a, b); else if (/^[£$€]/.test(s)) put('#money', a, b, { p: Math.round(parseFloat(s.slice(1)) * 12), abroad: true });
    else if ((x = s.match(/^(\d+)\s?s\.?\s?(?:and\s)?(\d+)\s?d$/)) || (x = s.match(/^(\d+)\/(\d+)$/))) put('#money', a,
      b, { p: +x[1] * 12 + +x[2] });
    else if ((x = s.match(/^(\d+)\s?(s|\/-|d|p)$/))) put('#money', a, b, { p: +x[1] * (x[2] === 's' || x[2] === '/-' ? 12 : 1) });
    else if (/^\d.*(?:%|cent)/.test(s)) put('#pct', a, b, { n: parseFloat(s) });
    else if (/^\d+[:.]\d\d|^\d+\s?[ap]\.?m/.test(s)) { const h = hour(s); if (h.h > 24 || (h.half && h.h > 12)) return null; put('#hour', a, b, h); }
    else if (/^\d+(?:st|nd|rd|th)$/.test(s)) put(s, a, b); else if (/^\d/.test(s)) put('#', a, b, { n: +s.replace(/,/g, '') });
    else if (s === '&' || s === '+') put('and', a, b); else if (s === '/') put('or', a, b); else if (s === '=') put('is', a, b);
    else if (/^[^a-z]$/.test(s)) { if (s !== '-') put(s === '\n' ? '.' : s, a, b, { stop: true });
      else if (/\s/.test(low[a - 1] ?? ' ')) put(',', a, b, { stop: true }); }
    else for (const w of split(s)) put(w, a, b, ABROAD.has(s) ? { abroad: true } : {});
  }
  if (/[^\s']/.test(low.slice(at))) return null;
  return numbers(straighten(shortDays(pairs(figured(out.filter((t) => !CHAFF.has(t.w)))))));
}
/** "2 shillings 4 every rat", "u have 2 pay", "no 1 can": a figure said aloud. */
const ALOUD = { 4: /^(?:anyone|anybody|everyone|everybody|people|the|a|an|every|each|all|any|you|me|us|kids|children|whoever|free|sale|selling|catching|killing|feeding|having|being|my|your)$/,
  2: /^(?:pay|be|go|wear|sell|buy|work|close|shut|open|feed|keep|clean|sweep|stay|sing|wash|give|have|do|get|own|say|hug|eat|drink|sleep|leave|stop|help|share|take|bring|make|use|dance|walk|catch|kill|report|the|every|each|everyone|anyone|all|whoever)$/,
  1: /^(?:can|may|is|are|should|must|shall|will|gets|has|needs|could|would|allowed|who|not|pays|works|sells|leaves|under|over)$/ };
const figured = (l) => { const o = []; l.forEach((t, i) => { const was = o.at(-1), next = l[i + 1]?.w; if (t.w !== '#' || !ALOUD[t.n]?.test(next ?? '') || (t.n === 2 && !/^(?:have|has|need|needs|got|want|allowed|free|forbidden|illegal|shillings?|cakes?|bread|ok|fine|money|how|compulsory)$/.test(was?.w ?? ''))) { o.push(t); return; }
  if (t.n !== 1) o.push({ w: t.n === 4 ? 'for' : 'to', a: t.a, b: t.b }); else if (/^(?:no|any|every|some)$/.test(was?.w)) { o.pop(); o.push({ w: { no: 'nobody', any: 'anyone', every: 'everyone', some: 'someone' }[was.w], a: was.a, b: t.b }); } else o.push(t); }); return o; };
const SHORT_DAY = { mon: 'monday', tue: 'tuesday', tues: 'tuesday', wed: 'wednesday', weds: 'wednesday', thu: 'thursday', thur: 'thursday', thurs: 'thursday',
  fri: 'friday', sat: 'saturday', sun: 'sunday' }, NEAR_DAY = new Set(['and', 'or', 'on', ',', 'every', 'each', 'to', 'to', 'until', 'from', 'by']);
/** "fri and sat". The sun, and a man who sat, are not days: those two need a day, or a word that goes with days, beside them. */
const shortDays = (l) => l.map((t, i) => { const d = SHORT_DAY[t.w]; if (!d) return t; const plain = t.w !== 'sat' && t.w !== 'sun', was = l[i - 1]?.w;
  return plain || SHORT_DAY[was] || /day$/.test(was ?? '') || (NEAR_DAY.has(was) && l[i - 2]?.w !== 'the') ? { ...t, w: d } : t; });
/** "can't" is two words. The mending of slips comes last. */
function split(s) {
  if (SHORT[s]) return SHORT[s].split(' '); if (BARE_NOT[s]) return BARE_NOT[s].split(' '); if (s === 'cannot') return ['can', 'not'];
  const [w, tail] = s.split("'");
  if (tail !== undefined) {
    if (tail === 't' && w.endsWith('n')) { const x = w.slice(0, -1); return (NOT[x] ?? `${x} not`).split(' '); }
    if (tail === 're') return [w, 'are']; if (tail === 'll') return [w, 'will']; if (tail === 've') return [w, 'have'];
      if (tail === 'm') return [w, 'am'];
    if (tail === 'clock') return ['oclock']; if (w === 'let') return ['let', 'us'];
    if (tail === 's' && /^(?:it|that|there|he|she|who|what|here)$/.test(w)) return [w, 'is'];
    return tail === 's' || tail === '' ? [mend(w)] : [w, tail];
  }
  const m = mend(s); return SHORT[m] ? SHORT[m].split(' ') : [m];
}
function pairs(l) {
  const o = [];
  for (let i = 0; i < l.length; i++) {
    const three = PAIRS[`${l[i].w} ${l[i + 1]?.w} ${l[i + 2]?.w}`], two = PAIRS[`${l[i].w} ${l[i + 1]?.w}`], to = three ?? two,
      n = three ? 2 : 1;
    if (!to) { o.push(l[i]); continue; } for (const w of to.split(' ')) o.push({ w, a: l[i].a, b: l[i + n].b }); i += n;
  }
  return o;
}
const small = (w) => { const n = COUNT.indexOf(w); return n > 0 ? n : TENS[w]; };
/** Figures for number words, and one token for a sum of money: "two shillings and sixpence". */
function numbers(l) {
  const n = [];
  for (let i = 0; i < l.length; i++) {
    let v = small(l[i].w), j = i; if (v === undefined && LUMPS[l[i].w] && !(l[i - 1]?.w === 'a')) v = LUMPS[l[i].w];
    if (l[i].w === 'a' && LUMPS[l[i + 1]?.w]) { v = LUMPS[l[i + 1].w]; j++; }
    if (v === undefined) { n.push(l[i]); continue; }
    if (v >= 20 && v < 100 && COUNT.indexOf(l[j + 1]?.w) > 0 && COUNT.indexOf(l[j + 1].w) < 10) v += COUNT.indexOf(l[++j].w);
    if (LUMPS[l[j + 1]?.w]) v *= LUMPS[l[++j].w];
    n.push({ w: '#', n: v, a: l[i].a, b: l[j].b, word: true }); i = j;
  }
  const o = [], unit = (t) => (t?.w === 'shilling' || t?.w === 'shillings' ? 12 : t?.w === 'penny' ? 1 : SUMS[t?.w] ?? 0);
  for (let i = 0; i < n.length; i++) {
    const t = n[i], u = unit(n[i + 1]), half = t.w === 'half' && n[i + 1]?.w === 'a' && unit(n[i + 2]); let p = 0, j = i;
    if (t.w === '#' && u) { p = t.n * u; j = i + 1; } else if ((t.w === 'a' || t.w === 'one') && u) { p = u; j = i + 1; }
    else if (half) { p = half / 2; j = i + 2; } else if (SUMS[t.w]) p = SUMS[t.w];
      else if (t.w === '#' && n[i + 1]?.w === 'percent') { o.push({ w: '#pct', n: t.n, a: t.a, b: n[++i].b }); continue; }
    // "a quarter of a shilling"
    const part = t.w === 'a' && { half: 2, quarter: 4, third: 3 }[n[i + 1]?.w], of = part && n[i + 2]?.w === 'of' && n[i + 3]?.w === 'a' && unit(n[i + 4]); if (of) { p = of / part; j = i + 4; }
    if (!p) { o.push(t); continue; }
    const k = n[j + 1]?.w === 'and' ? j + 2 : j + 1, q = n[k], more = q?.w === '#' && n[k + 1]?.w === 'penny' ? [q.n,
      k + 1] : q && SUMS[q.w] && SUMS[q.w] < 12 ? [SUMS[q.w], k]
      : q?.w === '#money' && q.p < 12 ? [q.p, k] : k === j + 2 && q?.w === 'a' && n[k + 1]?.w === 'half' ? [unit(n[j]) / 2, k + 1] : null;
    if (more && p % 12 === 0) { p += more[0]; j = more[1]; }
    o.push({ w: '#money', p, a: t.a, b: n[j].b, ...(n.slice(i, j + 1).some((x) => x.abroad) && { abroad: true }) }); i = j;
  }
  return o;
}
