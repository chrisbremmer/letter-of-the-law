// Words the clerk knows. Every surface form is generated here, so a word is either known or it is not: no stemming guesses.
// "value: word word two_word_phrase". A trailing ! means "do not inflect".
export const OBJ = `
bread: bread loaf loaves! bun roll baguette pastry
flour: flour
grain: grain wheat corn barley oats! rye harvest crop
fish: fish fishes! herring cod mackerel seafood crab oyster lobster sardine eel haddock
meat: meat beef pork sausage bacon ham mutton steak
ale: ale beer booze! alcohol! cider lager pint strong_drink drink! drinks! liquor
wine: wine rum spirits! brandy whisky gin
food: food meal egg supper! dinner! soup stew vegetable fruit apple potato cabbage cake pie provision foodstuff
milk: milk
cheese: cheese
salt: salt
wood: wood! firewood! timber log plank
stone: stone brick
cloth: cloth fabric wool! linen silk! clothes! clothing! coat garment
rope: rope
tool: tool hammer nail hook saw
candle: candle
medicine: medicine remedy cure tonic herb
rat: rat mouse mice! vermin! rodent
cat: cat kitten
dog: dog hound puppy
gull: gull seagull
pig: pig hog sow piglet
chicken: chicken hen rooster cockerel
goat: goat
horse: horse pony donkey mule
animal: animal pet beast livestock!
boat: boat ship vessel dinghy fishing_boat rowing_boat rowboat trawler
house: house dwelling cottage home roof! building
shop: shop stall store! storefront
weapon: weapon sword knife dagger pistol gun axe blade cutlass spear
bell: bell
hat: hat cap! bonnet
net: net fishing_net
rubbish: rubbish! waste! garbage! trash! litter! refuse! slops! fish_guts! guts! filth! muck!
goods: goods! wares! merchandise! cargo item product stuff!
luxury: luxury jewel jewellery! jewelry! perfume finery!
coin: coin money! cash!
lamp: lamp lantern light! lights! torch
street: street road pavement gutter lane
well: well! wells!
land: land! field`;
export const WHO = `
everyone: everyone! everybody! person people! persons! anyone! anybody! whoever! citizen townsfolk! townspeople! resident villager folk islander inhabitant man men! adult_or_child all_of_you! somebody! someone! one! those!
baker: baker
fisher: fisher fisherman fishermen! fisherfolk! fishmonger fishing_crew
merchant: merchant trader seller vendor dealer wool_merchant cloth_merchant salesman
tavernkeeper: tavernkeeper tavern_keeper innkeeper barkeep publican landlady barman barmaid bartender tavern_owner
landlord: landlord house_owner
tenant: tenant renter lodger
guard: guard watchman watchmen! night_watch constable police! policeman town_watch the_watch
farmer: farmer
sailor: sailor captain crew seaman seamen! skipper mariner ship_captain
miller: miller
carpenter: carpenter
smith: smith blacksmith
priest: priest vicar
musician: musician fiddler singer bard
physician: physician doctor healer
teacher: teacher schoolteacher schoolmaster
butcher: butcher
beggar: beggar
child: child children! kid minor youngster little_ones! youth
adult: adult grownup grown_up
elder: elder elderly! pensioner old_people! old_folk! the_old! old_person very_old! old_folks! old_peoples!
visitor: visitor foreigner stranger outsider tourist traveller
rich: rich! wealthy! rich_people! rich_folk! wealthy_people! rich_person! the_rich!
poor: poor! needy! destitute! poor_people! poor_folk! poor_family poor_household hungry! the_hungry!
unemployed: unemployed! jobless! people_without_work! anyone_without_work! person_without_work!
worker: worker labourer laborer employee workmen! workman staff!
parent: parent mother father mum dad mom
single: bachelor spinster unmarried! single_people! unmarried_people!
married: married_people! married! husband wife wives! couple
newcomer: newcomer new_resident
shopkeeper: shopkeeper stallholder shop_owner stall_owner storekeeper
employer: employer boss foreman foremen!
magistrate: magistrate mayor judge
widow: widow widower
smuggler: smuggler
thief: thief thieves! robber burglar pickpocket
household: household family each_house! every_house! every_home! each_home! all_houses! householder homeowner every_dwelling!
docker: docker dockworker dock_worker stevedore`;
export const AT = `
market: market marketplace market_square
tavern: tavern pub inn bar! alehouse
granary: granary
courthouse: courthouse court! court_house
docks: docks! dock quay pier wharf jetty dockside
church: church chapel
school: school schoolhouse
bakery: bakery bakehouse
square: square town_square
street: street road alley outside! outdoors! gutter lane
shop: shop stall store!
well: well!
harbour: harbour harbor port sea! water! ocean
beach: beach shore
hill: hill
home: home indoors! inside! garden yard backyard
mill: mill
lighthouse: lighthouse
town: town village island this_town! abroad!`;
// Verbs. A form list after "=" gives irregular forms.
export const ACT = `
sell: sell=sold vend hawk peddle
buy: buy=bought purchase
make: make=made bake brew grow=grew,grown produce craft
own: own keep=kept have! has! possess hold=held stable
breed: breed=bred raise
kill: kill slay=slain,slew slaughter catch=caught hunt harm exterminate trap
hoard: hoard stockpile store stash hide=hid,hidden
import: import
export: export
carry: carry bring=brought bear transport
wear: wear=wore,worn
dump: dump throw=threw,thrown toss litter tip chuck
steal: steal=stole,stolen rob thieve nick pinch
give: give=gave,given donate share hand
build: build=built construct rebuild=rebuilt
repair: repair mend fix
clean: clean sweep=swept scrub wash tidy wipe clear
rent: rent
feed: feed=fed graze
fish: fish land
work: work labour toil
open: open trade
noise: shout yell scream bang hammer
drink: drink=drank,drunk
gamble: gamble bet wager
gather: gather assemble congregate meet=met
enter: enter visit pass
leave: leave=left depart
loiter: loiter linger
beg: beg
marry: marry wed
fight: fight=fought brawl duel punch hit!
evict: evict
lend: lend=lent loan
borrow: borrow
hire: hire employ
fire: fire sack dismiss
music: sing=sang,sung dance
insult: insult swear=swore,sworn curse
gossip: gossip
sleep: sleep=slept nap
light: light=lit burn
report: report snitch inform declare
attend: attend
teach: teach=taught
smuggle: smuggle
earn: earn
pray: pray
petition: petition complain
moor: moor dock tie=tied anchor
inherit: inherit
pay: pay=paid owe
charge: charge
cost: cost=cost
get: get=got,gotten receive
take: take=took,taken
close: close shut=shut
go: go=went,gone come=came
stay: stay remain
put: put=put
use: use
tax: tax
ban: ban outlaw prohibit forbid=forbade,forbidden abolish
stop: stop
limit: limit cap restrict
ration: ration
subsidise: subsidise subsidize
let: let
serve: serve
play: play
ring: ring=rang,rung
walk: walk patrol
live: live
lose: lose=lost
offer: offer
eat: eat=ate,eaten
want: want need
raise_price: increase`;
// Nouns that name a doing: "act" or "act thing"
export const NOM = `
noise: noise loud_noise racket din hammering rowdiness shouting
fight: fight fights! brawl brawling duel violence! hitting
music: music! singing song dancing busking fiddle
gamble: gambling betting dice! cards! card_games!
steal: theft thieving stealing robbery burglary
smuggle: smuggling contraband!
marry: wedding marriage
work: work! labour! working_day workday
beg: begging
gather: gathering crowd group assembly meeting
evict: eviction
gossip: gossip! rumour rumor
insult: insult insults! swearing! rude_words! bad_language! cursing
light: fire fires! flame naked_flame open_flame open_fire naked_light bonfire
sleep: sleep! napping
petition: complaint petition
lend: loan moneylending! usury! interest!
inherit: inheritance
leave: curfew
drink: drunkenness! drinking
hoard: hoarding
fish: fishing
export: exports! export
import: imports! import
enter: trespassing! trespass
loiter: loitering
earn: income earnings!
sell: sale
hire: wage wages! pay! salary
rent: rent rents!`;

const infl = { };
const vowelEnd = w => /[^aeiou][aeiou][bdgklmnprt]$/.test(w) && w.length <= 5;
export const plurals = w => {
  if (w.includes('_')) { const i = w.lastIndexOf('_'); return plurals(w.slice(i + 1)).map(x => w.slice(0, i + 1) + x); }
  if (/(s|sh|ch|x)$/.test(w)) return [w, w + 'es'];
  if (/[^aeiou]y$/.test(w)) return [w, w.slice(0, -1) + 'ies'];
  if (/fe$/.test(w)) return [w, w.slice(0, -2) + 'ves', w + 's'];
  return [w, w + 's'];
};
export const verbs = (w, irr) => {
  const e = w.endsWith('e') && !w.endsWith('ee'), y = /[^aeiou]y$/.test(w), dbl = vowelEnd(w) && !/[wxy]$/.test(w) ? w + w.at(-1) : null;
  const ing = [(w === 'tie' ? 'ty' : e ? w.slice(0, -1) : w) + 'ing', ...(dbl ? [dbl + 'ing'] : [])];
  const s = /(s|sh|ch|x|o)$/.test(w) ? w + 'es' : y ? w.slice(0, -1) + 'ies' : w + 's';
  const ed = irr ?? [e ? w + 'd' : y ? w.slice(0, -1) + 'ied' : w + 'ed', ...(dbl ? [dbl + 'ed'] : [])];
  return { base: [w], s: [s], ing, ed };
};
// surface form -> { obj, who, at, act, form, nom }
export const FORMS = new Map();
export let LONG = 1;
const put = (w, t, v) => { w = w.replace(/_/g, ' '); LONG = Math.max(LONG, w.split(' ').length); let e = FORMS.get(w); if (!e) FORMS.set(w, e = {}); if (!(t in e)) e[t] = v; return e; };
const rows = s => s.trim().split('\n').map(l => { const i = l.indexOf(': '); return [l.slice(0, i), l.slice(i + 2).split(' ')]; });
for (const [t, src] of [['obj', OBJ], ['who', WHO], ['at', AT], ['nom', NOM]]) for (const [v, ws] of rows(src)) for (const w of ws)
  for (const f of w.endsWith('!') ? [w.slice(0, -1)] : plurals(w)) put(f, t, v);
for (const [v, ws] of rows(ACT)) for (const w0 of ws) {
  if (w0.endsWith('!')) { const e = put(w0.slice(0, -1), 'act', v); e.form ??= /has/.test(w0) ? 's' : 'base'; e.verb ??= w0.slice(0, -1); continue; }
  const [w, irr] = w0.split('='), f = verbs(w, irr?.split(','));
  for (const k in f) for (const x of f[k]) { const e = put(x, 'act', v); if (e.act === v) { e.form ??= k; e.verb ??= w; if (k === 'ed') e.ed = true; } }
}
export const PLACES = new Set('market tavern granary courthouse docks church school bakery square street harbour beach hill home mill lighthouse shop well town'.split(' '));
const S = s => new Set(s.trim().split(/\s+/));
export const FN = S(`the a an this that these those his her their your our my its of there here it they them he she we us i you him which whom whose so also too very just really
 is are was were be been being am do does did done had having then if with by from for per each every all any some both either such own other others another most much many either neither
 will would could should to in on at into onto upon within about up out off down over under near around inside along through across during`);
// Words that change nothing the town could notice.
export const FILL = S(`please hereby henceforth strictly ever always again now anymore whatsoever even simply absolutely today currently kindly law rule order decree town island village residents shall period
 single whole entire able bodied themselves himself themself yourself itself front afterwards immediately still already okay ok well yes thank thanks sir madam dear clerk ye thou lol haha honestly basically actually literally
 completely totally entirely forever time times occasion exceptions exception matter circumstances reason simple possible necessary kind sort type amount number quantity rate price prices value sale level total sum
 proper properly good loud big large local live dead fresh extra licensed certain regular ordinary normal common main principal public private personal anywhere everywhere somewhere anything nothing something`);
export const LIGHT = S(`loud dead live any single whole extra fresh local stray ordinary common public private good proper naked open foreign imported able-bodied new own free other different`);
