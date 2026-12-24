// Which nouns a text names: animals, goods, trades, places and common acts, through typos, emoji and a little of four other languages.
// Ours, not the lab's: the clerk must keep what the player named even when the reader makes nothing of it. Called by clerk.js and shelf.js.
import { OBJ, WHO } from '../words.js';

/** Lower-case words and figures, accents and possessives gone. "Don't" is dont. */
export const wordsIn = (text) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘`]/g, "'")
  .replace(/'(?:s|re|ll|ve|d|m)?(?![a-z])/g, '').replace(/'/g, '').match(/[a-z]+|\d+/g) ?? [];

// Each group is one noun, named by its first word.
const WORDS = `
rat rodent mouse mice vermin | cat kitten kitty moggy feline puss | dog puppy pup hound doggo pooch mutt |
pig hog swine piglet sow bacon ham pork | chicken hen rooster cockerel chick poultry | goose geese gander gosling goosey |
gull seagull pigeon | duck duckling | animal pet beast creature livestock critter cow sheep bull lamb bird | horse pony donkey mule |
goat | bread loaf loaves toast bun baguette sandwich |
cake pastry pastries donut doughnut cookie biscuit croissant pancake muffin pudding | flour | grain wheat corn barley oats | pie |
fish fishes cod herring mackerel haddock salmon crab lobster | food meal dinner lunch breakfast supper pizza burger snack stew soup |
egg | milk | cheese | salt | meat beef steak sausage | ale beer pint lager | gin whisky whiskey rum vodka brandy liquor |
cordial lemonade juice | wine | drink booze alcohol grog | wood log timber firewood plank |
cloth clothes fabric trousers pants shirt dress shoe boot sock | bucket pail | water | fire bonfire arson | hat wig bonnet |
weapon sword knife knives gun dagger pistol cannon axe | bell | lamp lantern | candle | boat ship vessel | net | rope |
medicine potion | cart wagon | rubbish trash garbage litter poop poo turd dung muck | luxury luxuries silk jewel perfume |
coin money cash gold | house home cottage rent rental | roof | shop store | street road lane | land field | well | tool | stone |
baker | fisher fisherman fishermen | farmer peasant | tavernkeeper publican bartender barkeep landlady | weaver tailor |
smith blacksmith | woodcutter lumberjack | landlord | labourer laborer | docker | sailor pirate seaman seamen |
visitor tourist foreigner stranger | guard constable police cop policeman officer | merchant trader | shopkeeper |
employer boss manager | worker employee staff | tenant renter | unemployed jobless | rich wealthy millionaire billionaire nobleman |
poor pauper | thief thieves robber burglar criminal crook | smuggler | magistrate judge mayor king queen lord president politician |
neighbour neighbor | child children kid boy girl baby babies toddler teenager | elder elderly pensioner grandma granny grandpa |
parent mother father mum mom dad | widow | priest vicar reverend monk nun | musician fiddler singer | physician doctor nurse | teacher |
beggar | butcher | miller | carpenter | newcomer | single bachelor unmarried | married husband wife wives spouse | tavern pub bar inn loophole |
market stall | church chapel | docks dock harbour harbor quay port pier | granary barn silo | school | courthouse court | square |
hill | beach | lighthouse | mill | bakery bakeries | noise noisy curfew loud shout yell scream shouting yelling screaming racket |
music sing song singing drum violin fiddle dance dancing party parties | steal stealing theft rob robbery burglary | smuggle smuggling |
swap swapping barter | sleep nap snore bed | hire hiring job | dismiss sack sacking firing | work working labour overtime |
evict eviction | report snitch informer | gamble gambling bet betting poker dice | fight fighting punch brawl violence |
insult swear swearing curse cursing rude | gossip rumour rumor | marry marriage wedding | beg begging | pray prayer praying |
hoard hoarding | lend lending loan borrow borrowing debt | breed breeding | teach teaching homework lesson | export exporting |
import importing | clean cleaning sweep tidy wash | repair repairing mend | build building | patrol patrolling | wear wearing |
gift charity donate`;
const ALIAS = { gift: 'give' };
// Too common to be what the law is about when it names anything better: every house must keep a *cat*.
const WEAK = new Set(`house home coin street shop person work goods land well household sell buy swap give open wear sleep build repair clean
square single drink kill own`.split(/\s+/));
const DEEDS = { sell: 'sell selling', buy: 'buy buying', give: 'give giving', open: 'shut', kill: 'kill killing',
  own: 'keep own owning having' };
// A law cannot name a person, but everyone knows what these are for.
const FOLK = { nessa: 'rat', crake: 'rat', odo: 'baker', pell: 'baker', dorcas: 'landlord', tull: 'landlord', ivo: 'docks',
  sard: 'docks', magda: 'tavernkeeper',
  quist: 'tavernkeeper', lusk: 'priest', tobit: 'priest', wilf: 'guard', garrow: 'guard', ruth: 'hoard', hector: 'magistrate',
  plumb: 'magistrate', lettice: 'goose',
  dray: 'goose', jory: 'labourer', bick: 'labourer', ottilie: 'report', tench: 'magistrate' };

const BOOK = new Map(), learn = (word, key) => { if (!BOOK.has(word)) BOOK.set(word, key); };
for (const line of WORDS.trim().split(/\s*[|\n]\s*/)) { const w = line.split(/\s+/); for (const x of w) learn(x, ALIAS[w[0]] ?? w[0]); }
for (const [k, l] of Object.entries(DEEDS)) for (const w of l.split(' ')) learn(w, k);
for (const [table, name] of [[OBJ, 'one'], [WHO, 'many']]) for (const k of Object.keys(table)) if (k !== 'goods' && k !== 'person') {
  if (!table[k][name].includes(' ')) learn(table[k][name], k);
  if (!k.includes('_')) learn(k, k);
}
for (const [k, noun] of Object.entries(FOLK)) learn(k, noun);
const root = (w) => [w, w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, '')].find((x) => BOOK.has(x));

// Real words one slip away from a noun. They are not slips.
const REAL = new Set(`
cant wont dont isnt arent wasnt didnt doesnt hasnt havent shant aint its ive youre theyre were whats
that than then them this they take make bake lake wake sake boat boot goat coat got get god good food foot mood wood would could should
hood head bread dead read lead mind mine nine wine line fine fire hire wire tire tied tide time all ale ball call fall hall hell hill
till will well wall tall tell sell bell belt best rest rent rant want what hat has had have hate late rate rats date gate gave give live
life like love move more most must just rust dust duck luck suck stuck work word world cold gold bold told hold old one only open often
over ever every even event never next near year hear dear bear beer been seen queen green great grain brain rain main pain paint point
join coin corn born horn torn turn burn paying pays paid playing stopped same some sane sand land hand band stand send spend end and any
many man men mean meat neat seat heat beat eat east west test text vest pest past post cost lost host most boss loss less mess miss kiss
kids kind find king ring sing song long house horse nurse course mouse month mouth south north youth truth both bath path part party
port pork park dark mark bark barn burn warn learn earn early yearly there where here her hers his him himself self shelf fish dish wish
wash wear swear tear weak week seek seem seen being begin before after again against town down gown known know now how who whose those
these three tree free fee see sea tea ten tin win pin big bag bog dog day say way pay may play plan plane place please police polite
people purple simple single double trouble table able stable cable state stone alone phone done gone none note vote not net new few view
sew sow row low law lawn dawn draw drawn drink drunk think thing king sick stick clock lock look book cook took hook back pack black
track lack luck lick click quick quit quite quiet write white while whole hole role rule ruler sure pure cure care car cars card hard
yard ward warm harm farm form from firm film fill full pull fool pool cool school wool tool roof proof loaf leaf leave left lift gift
shift shirt short sport shop stop step ship chip hip hop top pop pope hope rope robe more bore sore store story stay stray tray pray
prayer player layer lazy crazy wins won winner loser lose loses lost dance dances hats caps vote votes grow grows growing`.trim().split(/\s+/));
function slip(a, b) {                                                    // one letter wrong, missing or extra, or two changed about
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
  return (x - i < 1 && y - i < 1) || (x - i === 1 && y - i === 1 && a[i] === b[y] && a[x] === b[i]);
}
/** The one noun this word is a slip of, or undefined. The first letter must hold. */
function typo(w) {
  if (w.length < 4 || REAL.has(w)) return undefined;
  const hits = new Set(); for (const [k, noun] of BOOK) if (k.length > 3 && k[0] === w[0] && slip(w, k)) hits.add(noun);
  return hits.size === 1 ? [...hits][0] : undefined;
}
/** The things, people, places and deeds a text names, in order: [{ key, word }]. The weak ones only when there is nothing better. */
export function nounsIn(text) {
  const strong = new Map(), weak = new Map();
  for (const word of wordsIn(text.replace(/\bold(?:er)? (?:people|folks?|men|women|man|woman|ladies|lady|person)\b/gi, 'elderly'))) {
    const r = root(word), key = r ? BOOK.get(r) : typo(word); if (!key || key === 'everyone') continue;
    const into = WEAK.has(key) ? weak : strong; if (!into.has(key)) into.set(key, { key, word });
  }
  return [...(strong.size ? strong : weak).values()];
}
/** Is one of the twelve named? */
export const namesIn = (text) => wordsIn(text).some((w) => Object.hasOwn(FOLK, w));

// ---- drawings, and other languages -------------------------------------------------------------------------------------------
const DRAWN = {
  '🐀': 'rat', '🐁': 'rat', '🐭': 'rat', '🐹': 'rat', '🐈': 'cat', '🐱': 'cat', '😺': 'cat', '😸': 'cat', '🐕': 'dog', '🐶': 'dog',
  '🐩': 'dog', '🐖': 'pig', '🐷': 'pig', '🐔': 'hen', '🐓': 'hen', '🐤': 'hen', '🐥': 'hen', '🦢': 'goose', '🪿': 'goose',
  '🦆': 'duck', '🐦': 'gull', '🕊': 'gull', '🐴': 'horse', '🐎': 'horse', '🐐': 'goat', '🍞': 'bread', '🥖': 'bread', '🥐': 'bread',
  '🍰': 'cake', '🎂': 'cake', '🧁': 'cake', '🍪': 'cake', '🐟': 'fish', '🐠': 'fish', '🎣': 'fish', '🍺': 'ale', '🍻': 'ale',
  '🍷': 'wine', '🥃': 'gin', '🍸': 'gin', '🍹': 'drink', '🍕': 'food', '🍔': 'food', '🍽': 'food', '🌾': 'grain', '🪣': 'bucket',
  '🔥': 'fire', '🪵': 'wood', '🏠': 'house', '🏡': 'house', '💰': 'money', '💵': 'money', '🪙': 'money', '⛵': 'boat', '🚢': 'boat',
  '⚓': 'docks', '⛪': 'church', '🎵': 'music', '🎶': 'music', '🔊': 'noise', '📢': 'noise', '🔔': 'bell', '😴': 'sleep', '💤': 'sleep',
  '🎩': 'hat', '👒': 'hat', '🗡': 'weapon', '🔫': 'weapon', '👶': 'child', '👮': 'constable', '💩': 'rubbish', '🗑': 'rubbish',
  '🚫': 'no', '❌': 'no', '⛔': 'no', '🙅': 'no', '🚷': 'no'  };
// French, German, Spanish, Dutch and Italian, for the words a law here would need.
const ABROAD = new Map(`
no: interdit interdite interdire defendu verboten verbiete prohibido prohibida prohibir verboden vietato vietare proibito kein keine
  geen aucun ningun nessun
must: doit doivent muss mussen debe deben moet moeten deve devono
every: chaque jede jeder jedes cada elk elke ogni
everyone: tous todos alle tutti jedermann iedereen
selling: vendre vender verkaufen verkopen vendere
buying: acheter comprar kaufen kopen comprare
have: avoir tener haben hebben avere
rats: ratas rata ratten ratte ratto ratti topi topo
cat: chat chats gato gatos katze katzen kat katten gatto gatti
dog: chien chiens perro perros hund hunde hond honden cane cani
bread: pain pan brot brood pane
fish: poisson pescado pez fisch vis pesce
ale: biere cerveza bier birra
wine: vin vino wein wijn
pig: cochon cerdo schwein varken maiale
hen: poule gallina huhn kip
goose: oie ganso gans oca
house: maison casa haus huis
money: argent dinero geld soldi
noise: bruit ruido larm lawaai rumore
music: musique musica musik muziek
rent: loyer alquiler miete huur affitto
cake: gateau pastel kuchen taart torta
food: nourriture comida essen eten cibo
-: le la les des du der das den el los las het een und et il gli une un una ist sind est son pas nicht niet por para pour sur en de di
  del dans mit nuit noche nacht notte`.trim().split(/\n(?! )/).flatMap((line) => {
  const [en, l] = line.split(': '); return l.trim().split(/\s+/).map((w) => [w, en === '-' ? '' : en]);
}));
// English words too, or nearly. These alone prove nothing.
const TELLING = new Set(`chat chats pan pane cane fish son en de du den des un la no kip vis oca pastel pain alle est rata
mit sur die`.split(/\s+/));
/**
 * What to read, when the player drew it or wrote it in another language: { text, drawn, foreign }.
 * Emoji become words. A foreign text becomes the few words of it that a law could use.
 */
export function plainly(typed) {
  let drawn = false;
  const name = (c) => { drawn = true; const w = DRAWN[c.replace('\uFE0F', '')]; return w ? ` ${w} ` : ' '; };
  let text = typed.replace(/\p{Extended_Pictographic}\uFE0F?/gu, name);
  if (drawn && /^[^a-z]*[a-z]+(\s+no\s*)+$/.test(text)) text = `no ${text.replace(/\bno\b/g, '')}`;    // a rat, crossed out
  const w = wordsIn(text), known = w.filter((x) => ABROAD.has(x));
  const order = known.some((x) => !TELLING.has(x) && /^(?:no|must)$/.test(ABROAD.get(x)));
  const foreign = order || (known.some((x) => !TELLING.has(x)) && (known.length > 1 || w.length === 1));
  if (foreign) {
    let l = w.map((x) => ABROAD.get(x) ?? (BOOK.has(x) || BOOK.has(x.replace(/s$/, '')) || /^\d/.test(x) ? x : '')).filter(Boolean);
    const first = ['no', 'selling', 'buying'], rank = (x) => (first.includes(x) ? first.indexOf(x) : 3);
    if (l.includes('no')) l = l.sort((a, b) => rank(a) - rank(b));                        // "rats verboten", "Brot verkaufen verboten"
    text = l.join(' ');
  }
  return { text, drawn, foreign };
}
