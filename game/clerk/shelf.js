// What the clerk has ready before anybody asks: a pocket book of likely wordings, laws for every noun, and laws for vague wishes.
// Pure data and look-ups, called by clerk.js. It tests every law against the engine before offering it, so one here may need a feature
// that is not built yet. offline/nouns.js finds the nouns.
import { changeFromShort, fromShort, parts } from './rules.js';
import { OBJ, WHO, WIDE } from './words.js';
import { WISHES, wishReply } from './wishes.js';
import { wordsIn } from './offline/nouns.js';
const IS_CHANGE = /^(?:repeal|suspend|amend|exempt) /;
/** "repeal obj=rat ; require own cat" -> { rules, changes } */
export function open(short) {
  const rules = [], changes = [];
  for (const s of short.split(' ; ').map((x) => x.trim())) {
    if (IS_CHANGE.test(s)) changes.push(changeFromShort(s)); else rules.push(...fromShort(s));
  }
  return { rules, changes };
}

// ---- the noun shelf ------------------------------------------------------------------------------------------------------
// noun, then its laws: shorthand >> what it leaves out. The first two or three that the engine can run are offered, in this order.
const SHELF = new Map(`
rat
  ban breed rat >> It covers breeding. Rats that arrive on their own are not covered.
  require own cat amt=1i#household >> It asks for a cat. It does not ask the cat to do anything.
  ban own rat pen=fine:10 >> It covers rats that are kept. The others have no address.
  bounty surrender rat amt=1c >> It pays for each rat. It does not ask where the rat was born.
cat
  require own cat amt=1i#household >> It asks for a cat on the day I call.
  bounty surrender cat amt=2c >> It pays for each cat brought to me. I have nowhere to put them.
  ban own cat >> It covers cats that are kept. Most cats would say they are not.
  tax own cat amt=1c/week >> It counts the cats at home on the day I call.
pig
  ban own pig >> It covers pigs that are kept. It does not cover ham.
  require own pig amt=1i#household >> It asks for a pig. It does not say who feeds it.
  tax own pig amt=1c/week >> It counts pigs on the day I call.
chicken
  require own chicken amt=1i#household >> It asks for a hen. It does not ask for eggs.
  ban own chicken >> It covers hens that are kept.
  bounty surrender chicken amt=2c >> It pays for each hen brought in. It does not ask whose.
goose
  ban own goose >> It covers geese that are kept. A loose goose has no owner to fine.
  require own goose amt=1i#household >> It asks for a goose on the day I call. The other days are the goose’s own.
  bounty surrender goose amt=6c >> It pays for each goose. It does not ask whose.
animal
  tax own animal amt=1c/week >> It counts animals on the day I call. Fish are not in it.
  ban breed animal >> It covers breeding. It does not cover what happens unassisted.
  ban own animal pen=fine:10 >> It covers rats, cats, pigs, hens and geese.
bread
  cap sell bread amt=1c >> The law says bread. It does not say cake.
  bounty sell bread amt=1s >> It pays for each sale. It does not ask how often the loaf has been sold.
  cap own bread amt=2i >> It counts what is in the house. It does not count what is in a neighbour’s.
cake
  ban sell cake pen=fine:10 >> The law says cake. It does not say bread.
  tax sell cake amt=1c >> It makes cake dearer. It is silent on size.
  subsidise buy cake amt=50% >> The town pays half. The baker still names the price.
grain
  ban export grain >> It stops grain leaving by ship. It grows none.
  cap own grain amt=4i >> It counts sacks on the day I call.
  subsidise import grain amt=25% >> The town pays a quarter of what is landed.
fish
  bounty sell fish amt=1s >> It pays for each fish sold. It does not ask how fresh.
  ban fish d=sun >> It gives the fish one day. They have six others.
  cap sell fish amt=1c >> The law covers selling. It does not mention swapping.
food
  bounty give food amt=1s >> It pays for each meal given away. It does not ask why.
  ban export food >> It stops food leaving by ship. It makes none.
  subsidise buy food amt=25% >> The town pays a quarter. Sellers may notice.
ale
  tax sell ale amt=1s >> The law says ale. It does not say gin.
  ban sell ale h=0-12 >> It covers the morning. The evening is left alone.
  cap buy ale amt=2i/day >> Two each. It does not cover buying one for a friend.
gin
  ban sell gin >> The law says gin. It does not say cordial.
  tax sell gin amt=1c >> It makes gin dearer. It does not make it smaller.
  cap buy gin amt=1i/day >> One each. It does not cover buying one for a friend.
cordial
  subsidise buy cordial amt=50% >> The town pays half. It takes the bottle’s word for what is in it.
  ban sell cordial >> The law says cordial. It does not say gin.
  tax sell cordial amt=1s >> It covers what is called cordial.
drink
  license sell drink amt=20c >> It covers whoever sells. It does not say how many may hold one licence.
  tax sell drink amt=1s >> It makes drink dearer for everybody.
  cap buy drink amt=2i/day >> Two each. It does not cover buying for a friend.
wood
  cap own wood amt=1i >> It counts logs at home. It does not count logs at a friend’s.
  subsidise buy wood amt=50% >> The town pays half. It does not say what may be burnt.
  tax sell wood amt=1s >> It covers sales. It does not cover trees.
cloth
  cap sell cloth amt=4c >> The law covers selling. It does not mention swapping.
  tax sell cloth amt=1c >> It makes cloth dearer.
  bounty make cloth amt=1s >> It pays for each bolt woven. It does not ask who wants it.
bucket
  require own bucket amt=1i#household >> It asks for a bucket on the day I call. It does not ask for water.
  bounty surrender bucket amt=4c >> The town gets the buckets. The houses do not keep them.
  subsidise buy bucket amt=50% >> The town pays half. It does not ask what for.
fire
  require own bucket amt=1i#household >> I cannot forbid a spark. A bucket is the nearest thing I have.
  cap own wood amt=1i >> Less wood at home burns less. It also warms less.
luxury
  tax buy luxury amt=20% >> It covers cake, cloth and gin. Other pleasures are free.
  ban import luxury >> It stops them at the harbour. It does not stop them here.
goods
  tax sell goods amt=5% >> It covers everything that is sold. It does not cover what is swapped.
  tax import goods amt=10% >> It favours what is made here. What is not made here costs more.
  ban sell goods d=sun >> It covers Sundays.
coin
  tax own coin if=wealth>100 amt=5%/week >> It counts what is in the purse, not what is in the cellar.
  subsidise who=poor amt=2c/week >> It counts who is poor on the day I pay.
  cap own coin amt=200c >> It counts the purse on the day I call.
house
  cap rent house amt=12c >> The law covers rent. It does not mention breakfast.
  tax rent house amt=50% >> The town takes half. It does not say who bears it.
  ban evict >> Nobody is put out, whether the rent is paid or not.
shop
  ban open d=sun >> It covers Sundays. Mondays will be as they are.
  tax open amt=1s >> It counts each time a shop opens its doors.
  tax hire amt=5c >> It covers each new worker. Those already hired are free.
boat
  ban import goods h=20-6 >> It covers the dark hours. It stops at the harbour wall.
  tax import goods amt=10% >> It counts what is landed where I can see it.
  ban fish d=sun >> The boats stay in on Sundays.
street
  ban noise h=20-6 >> It covers noise at night. People may still stand there.
  ban open at=market h=20-6 >> The market shuts at night.
baker
  subsidise who=baker amt=3c/week >> It pays whoever is called a baker on the day.
  ban sell bread un.who=baker >> Only bakers may sell bread. It does not say who is a baker.
  cap sell bread amt=1c >> The law says bread. It does not say cake.
fisher
  subsidise who=fisher amt=3c/week >> It pays whoever is called a fisher on the day.
  bounty sell fish amt=1s >> It pays for each fish sold.
  ban fish d=sun >> It gives the fish one day.
farmer
  subsidise who=farmer amt=3c/week >> It pays whoever is called a farmer on the day.
  bounty make grain amt=1s >> It pays for each sack grown.
  ban export grain >> It stops grain leaving by ship.
tavernkeeper
  license open who=tavernkeeper h=20-0 amt=10c >> It covers opening after eight. It does not cover opening early.
  tax open who=tavernkeeper amt=1s >> It counts each time the doors open.
  ban open who=tavernkeeper h=22-6 >> It covers the hours after ten.
labourer
  subsidise who=labourer amt=3c/week >> It pays whoever is called a labourer on the day.
  floor pay amt=4c/day >> It covers wages. It does not say how many must be hired.
  ban work h=20-6 >> It covers night work.
sailor
  tax sell drink amt=1s >> It covers what they buy. It does not cover what they bring.
  ban sell drink h=20-6 >> It covers the evening. Sailors keep other hours.
  ban work who=sailor >> It covers work ashore.
guard
  bounty report amt=2c >> It pays for each report. It does not say the report must be right.
  ban steal pen=fine:40 >> It covers theft only.
employer
  subsidise hire amt=10c >> It pays for each hiring. It is silent on how long they stay.
  floor pay amt=4c/day >> It covers wages. It does not say how many must be hired.
  tax hire amt=5c >> It covers each new worker.
worker
  floor pay amt=4c/day >> It covers wages. It does not say how many must be hired.
  ban dismiss >> Nobody is let go. Nobody need be taken on either.
  ban work d=sun >> It covers Sundays.
unemployed
  subsidise is=idle amt=4c/week >> It counts who is out of work on the day I pay.
  subsidise hire amt=10c >> It pays for the hiring, not for the work.
rich
  tax own coin if=wealth>100 amt=5%/week >> It counts what is in the purse, not what is in the cellar.
  tax buy luxury amt=20% >> It taxes what they buy, not what they have.
poor
  subsidise who=poor amt=4c/week >> It counts who is poor on the day I pay.
  subsidise buy bread amt=50% >> The town pays half, for everybody. The rich eat bread too.
smuggler
  bounty report amt=2c >> It pays for each report. It does not say the report must be right.
  ban import goods h=20-6 >> It covers landing goods after dark.
  tax import goods amt=10% >> It counts what is landed where I can see it.
magistrate
  subsidise who=everyone amt=1c/week >> It gives everybody money from you. The chest notices.
  ban noise h=22-6 >> The court sleeps from ten. So does everyone near it.
child
  ban work h=20-6 >> It covers night work for everybody, children included.
  subsidise buy bread amt=50% >> The town pays half. It does not ask who eats it.
person
  ban noise h=20-6 >> It covers noise at night.
  subsidise who=everyone amt=1c/week >> It gives everybody a shilling. The chest pays for it every week.
market
  ban open at=market h=18-8 >> It closes the market in the evening. The street beside it is a street.
  tax sell goods at=market amt=5% >> It covers what is sold in the market. It does not cover next door.
  ban noise at=market >> It covers the market.
granary
  ban export grain >> It stops grain leaving by ship.
  require own cat amt=1i#household >> It asks for a cat. It does not ask the cat to visit the granary.
  ban breed rat >> It covers breeding.
docks
  ban open at=docks >> It covers the quay. The market is not the quay.
  tax import goods amt=10% >> It counts what is landed where I can see it.
  ban noise at=docks h=20-6 >> It covers the quay after dark.
church
  ban noise d=sun >> It keeps Sunday quiet. It does not say for whom.
  ban work d=sun >> It covers work. It does not say where they must be instead.
hill
  ban noise at=hill >> It covers the hill. Noise from below may still be heard there.
  ban open at=hill >> It covers trade on the hill.
sell
  ban sell goods d=sun >> It covers Sundays.
  tax sell goods amt=5% >> It covers everything that is sold. It does not cover what is swapped.
buy
  subsidise buy food amt=25% >> The town pays a quarter. Sellers may notice.
  tax buy luxury amt=20% >> It covers cake, cloth and gin.
swap
  ban swap >> It covers swapping. It does not mention gifts.
  tax swap amt=1s >> It counts each swap I hear of.
steal
  ban steal pen=fine:40 >> It covers theft only.
  bounty report amt=2c >> It pays for each report. It does not say the report must be right.
hire
  subsidise hire amt=10c >> It pays for each hiring. It is silent on how long they stay.
  tax hire amt=5c >> It covers each new worker.
work
  ban work d=mon >> Nobody works on Mondays. Mondays still occur.
  floor pay amt=4c/day >> It covers wages. It does not say how many must be hired.
  subsidise hire amt=10c >> It pays for each hiring. It is silent on how long they stay.
noise
  ban noise h=20-6 pen=fine:20 >> It covers the night. It says nothing of the early morning.
  ban open who=tavernkeeper h=22-6 >> It covers the taverns. Dogs and singing are left out.
  tax open who=tavernkeeper h=20-0 amt=5c >> They may open late if they pay.
report
  bounty report amt=2c >> It pays for each report. It does not say the report must be right.
  ban report >> It covers reports. I shall learn of breaches some other way.
give
  bounty give food amt=1s >> It pays for each meal given away. It does not ask why.
  tax give goods amt=1s >> It covers gifts. It does not cover loans.
sleep
  ban noise h=22-6 pen=fine:20 >> I cannot order sleep. I can remove some of the reasons against it.
  ban open who=tavernkeeper h=22-6 >> It covers the taverns.
import
  tax import goods amt=10% >> It counts what is landed where I can see it.
  ban import goods h=20-6 >> It covers the dark hours.
export
  ban export food >> It stops food leaving by ship. It makes none.
  tax export goods amt=10% >> It counts what is loaded where I can see it.
breed
  ban breed animal >> It covers breeding. It does not cover what happens unassisted.
  ban breed rat >> It covers rats. It does not mention cats.
`.trim().split(/\n(?! )/).map((g) => { const [noun, ...l] = g.split('\n'); return [noun.trim(), l.map((x) => x.trim().split(' >> '))]; }));

// A noun without laws of its own sends the player to the nearest one that has some. "Beside it, the same law for geese."
const NEAREST = { weaver: 'cloth', woodcutter: 'wood', smith: 'bucket', dismiss: 'worker', neighbour: 'noise', merchant: 'import', evict: 'house', tavern: 'tavernkeeper', square: 'market',
  thief: 'steal', landlord: 'house', flour: 'grain', meat: 'pig', pie: 'cake', egg: 'chicken', milk: 'drink', cheese: 'food',
  salt: 'fish', wine: 'gin', water: 'bucket', dog: 'cat', duck: 'goose', gull: 'goose', goat: 'goose', horse: 'pig', cart: 'goods',
  stone: 'goods', rope: 'goods', tool: 'bucket', candle: 'fire', lamp: 'fire', medicine: 'cordial', weapon: 'steal', bell: 'noise',
  hat: 'cloth', net: 'fish', rubbish: 'goods', roof: 'house', land: 'farmer', well: 'bucket', docker: 'labourer', visitor: 'sailor',
  shopkeeper: 'shop', tenant: 'house', household: 'house', owner: 'animal', adult: 'person', elder: 'person', parent: 'child',
  single: 'person', married: 'person', widow: 'poor', newcomer: 'sailor', miller: 'grain', carpenter: 'wood', butcher: 'pig',
  priest: 'church', musician: 'noise', physician: 'cordial', teacher: 'child', beggar: 'poor', everyone: 'person',
  courthouse: 'magistrate', school: 'child', bakery: 'baker', harbour: 'docks', beach: 'docks', home: 'house', mill: 'grain',
  lighthouse: 'boat', cod_row: 'docks', net_lane: 'docks', hook_street: 'market', well_lane: 'market', bell_street: 'hill',
  chapel_rise: 'hill', make: 'work', own: 'goods', hoard: 'food', kill: 'rat', catch: 'fish', surrender: 'rat', release: 'animal',
  smuggle: 'smuggler', rent: 'house', raise: 'goods', pay: 'worker', open: 'shop', music: 'noise', lend: 'coin', borrow: 'coin',
  return: 'goods', accept: 'give', live: 'house', gather: 'noise', enter: 'street', leave: 'street', loiter: 'street', attend: 'work',
  drink: 'drink', carry: 'goods', patrol: 'guard', search: 'guard', help: 'give', hide: 'smuggler', mislabel: 'cake', cheat: 'goods',
  fight: 'noise', earn: 'coin', moor: 'boat', light: 'fire', clean: 'street', repair: 'house', build: 'house', dump: 'street',
  feed: 'animal', wear: 'cloth', show: 'goods', teach: 'child', beg: 'poor', gamble: 'coin', insult: 'noise', gossip: 'report',
  pray: 'church', petition: 'magistrate', marry: 'person', inherit: 'coin' };
const at = (noun) => (SHELF.has(noun) ? noun : NEAREST[noun] ?? null);
/** Two to four laws about a noun, best first: [{ text, short, left }]. The clerk offers the first three that run. */
export const shelf = (noun) => (SHELF.get(at(noun)) ?? []).map(([short, left]) => (
  { text: open(short).rules.map((r) => parts(r).law).join(' '), short, left: [left] }));
export const NOUNS = [...SHELF.keys(), ...Object.keys(NEAREST)];

// Nouns that count as something of the same kind.
const KIND = `
rat cat dog pig chicken goose duck gull goat horse animal breed release kill catch feed
bread cake flour grain fish food meat pie egg milk cheese salt baker farmer fisher miller butcher bakery granary mill hoard ration
ale gin cordial wine drink tavern tavernkeeper milk
noise music sleep bell tavern musician gather fight insult tavernkeeper
wood fire bucket water lamp candle light woodcutter
house home rent landlord tenant evict live roof household raise
boat docks harbour fisher fish sailor visitor import export smuggle smuggler moor net beach lighthouse docker
work hire dismiss pay worker employer labourer unemployed earn docker
steal thief guard report smuggler smuggle hide weapon fight patrol search gossip
coin rich poor tax pay beggar beg lend borrow gamble earn inherit goods luxury
cloth weaver hat wear luxury
shop market open sell buy shopkeeper merchant goods square swap show cheat
church priest pray
child parent teacher school teach adult elder
medicine physician cordial
street square market loiter enter leave gather clean dump rubbish noise
magistrate courthouse petition
smith bucket tool
give help accept food`.trim().split('\n').map((s) => new Set(s.split(' ')));
/** Every noun a rule mentions. */
export function mentions(rule) {
  const o = new Set([rule.act, rule.obj, rule.who, rule.at, rule.to, rule.is].flat().filter(Boolean));
  for (const s of rule.unless ?? []) for (const x of mentions(s)) o.add(x);
  if (rule.is?.includes('idle')) o.add('unemployed'); if (rule.if?.some((c) => c.k === 'wealth')) o.add('rich');
  return o;
}
/** Does this rule speak of the noun, or of something of its kind? Every law on the noun's own shelf does, by our own hand. */
export function speaksOf(rule, key) {
  const has = [...mentions(rule)], wide = [key, ...(WIDE[key] ?? [])];
  const same = (r) => r.do === rule.do && r.act === rule.act && `${r.obj}` === `${rule.obj}`;
  return has.some((k) => wide.includes(k) || (k !== 'goods' && WIDE[k]?.includes(key)))
    || KIND.some((s) => s.has(key) && has.some((k) => s.has(k)))
    || shelf(key).some((l) => open(l.short).rules.some(same));
}
// ---- the pocket book -------------------------------------------------------------------------------------------------------
// wording / wording, then a line with "= laws || laws if the book has nothing to change >> what is left out ~ remark".
// Words are compared after squash(): small words, plurals and politeness do not count, and # is any number.
const POCKET = {
  rats: `
stop paying rat / stop paying / stop pay / stop bounty / stop rat bounty / no more rat bounty / no more bounty / no bounty /
end bounty / end rat bounty / cancel bounty / cancel rat bounty / cancel rat law / repeal bounty / repeal rat bounty / repeal rat law /
repeal law / repeal / cancel law / cancel it / scrap bounty / scrap rat bounty / scrap law / scrap it / remove bounty /
remove rat bounty / remove law / remove reward / remove rat reward / abolish bounty / abolish rat bounty / delete bounty /
get rid of bounty / get rid of rat bounty / get rid of rat law / do not pay rat / no paying rat / no money rat / no payment rat /
no more paying rat / no more money rat / no more payment rat / nobody get paid rat / no one get paid rat / rat worth nothing /
rat are worth nothing / rat worthless / pay nothing rat / pay 0 rat / 0 shilling rat / undo last law / undo / no reward rat /
no rat reward / no more reward rat / end reward rat / stop reward rat / stop giving money rat / stop buying rat /
town will not pay rat / town will no longer pay rat / town no longer pay rat / we no longer pay rat / we stop paying rat
  = repeal do=bounty obj=rat
pay # shilling not 2 / pay # not 2 / pay # shilling rat / pay # rat / # shilling rat / # shilling per rat / # shilling each rat /
# per rat / # coin rat / # coin per rat / # coin each rat / pay # coin rat / pay # shilling per rat / pay # shilling each rat /
pay # coin per rat / pay # shilling instead of 2 / pay only # shilling rat / only pay # shilling rat / only pay # rat / pay only # rat /
only # shilling rat / make bounty # shilling / make bounty # / make it # shilling / make it # / make it # coin /
change bounty to # shilling / change bounty to # / change it to # / change it to # shilling / lower bounty to # shilling /
lower bounty to # / reduce bounty to # shilling / reduce bounty to # / raise bounty to # shilling / raise bounty to # /
increase bounty to # / increase bounty to # shilling / cut bounty to # / cut bounty to # shilling / bounty # shilling /
bounty is # shilling / reward # shilling rat / rat worth # shilling / rat are worth # shilling
  = amend do=bounty obj=rat set.amt=#c || bounty surrender rat amt=#c
halve bounty / half bounty / pay half / pay half rat / pay half much rat / pay half much / cut bounty in half / cut reward in half /
lower bounty / reduce bounty / pay less rat / pay less / lower reward / reduce reward / smaller bounty / smaller reward /
make bounty smaller / make bounty lower
  = amend do=bounty obj=rat set.amt=HALF || bounty surrender rat amt=1c
double bounty / double reward / raise bounty / increase bounty / pay more rat / pay more / pay double rat / pay double / bigger bounty /
higher bounty / bigger reward
  = amend do=bounty obj=rat set.amt=TWICE || bounty surrender rat amt=4c
house must keep cat / house must have cat / house must own cat / household must keep cat / household must have cat /
household must own cat / home must have cat / home must keep cat / home must own cat / house need cat / household need cat /
house get cat / house has cat / everyone must keep cat / everyone must have cat / everyone must own cat / everybody must have cat /
everybody must own cat / everybody must keep cat / everyone need cat / everyone get cat / everybody get cat / everyone has to have cat /
everyone has to own cat / everyone should have cat / everyone should own cat / you must have cat / you must own cat / must own cat /
must have cat / must keep cat / mandatory cat / compulsory cat / cat are mandatory / cat are compulsory / family must have cat /
family must own cat / family must keep cat
  = require own cat amt=1i#household
stop paying house must keep cat / stop paying rat house must keep cat / stop paying rat and house must have cat /
stop paying and house must keep cat / stop paying rat get cat / stop paying rat and get cat / stop bounty and get cat /
no more bounty get cat / cat instead of bounty / replace bounty with cat
  = repeal do=bounty obj=rat ; require own cat amt=1i#household
get cat / get more cat / get some cat / buy cat / buy more cat / bring cat / bring in cat / bring more cat / more cat / use cat /
release cat / let cat loose / let cat out / send in cat / send cat / hire cat / we need cat / we need more cat / cat catch rat /
cat eat rat / cat should eat rat / cat must eat rat / cat must catch rat / cat in granary / put cat in granary / put cat granary /
free cat / free cat for everyone / everyone free cat / give everyone cat / give house cat / give household cat
  = require own cat amt=1i#household >> I cannot give orders to a cat. I can order somebody to keep one.
kill rat / kill all rat / kill rats now / get rid of rat / get rid of all rat / exterminate rat / exterminate all rat / eliminate rat /
eliminate all rat / destroy rat / destroy all rat / remove rat / remove all rat / catch rat / catch all rat / everyone must kill rat /
everyone must catch rat / poison rat / poison all rat / burn rat / burn all rat / drown rat / drown all rat / eat rat /
everyone must eat rat / hunt rat / rat must die / death to rat / death to all rat / all rat must die / rat should die /
all rat should die / no more rat / stop rat / fight rat / smash rat / shoot rat / shoot all rat / set trap / rat trap / buy trap /
more trap
  = require kill rat || require own cat amt=1i#household >> I count the rats that are brought to me. It does not say how many each.
no breeding rat / no rat breeding / ban breeding rat / ban rat breeding / no one may breed rat / nobody may breed rat /
no one can breed rat / nobody can breed rat / do not breed rat / stop breeding rat / stop rat breeding / stop people breeding rat /
it is illegal to breed rat / illegal to breed rat / breeding rat is illegal / breeding rat is banned / breeding rat is forbidden /
rat breeding is illegal / rat breeding is banned / you may not breed rat / you can not breed rat / no rat farm / ban rat farm /
no rat farming / ban rat farming / no farming rat / rat farm are illegal / rat farm are banned / rat farming is illegal /
close rat farm / no breeding
  = ban breed rat
no rat / ban rat / rat are illegal / rat are banned / rat are forbidden / rat is illegal / rat banned / rat illegal / rat forbidden /
no keeping rat / ban keeping rat / no one may keep rat / nobody may keep rat / no one may own rat / nobody may own rat /
no one may have rat / nobody may have rat / no one can own rat / nobody can own rat / no one can have rat / nobody can have rat /
no one can keep rat / no pet rat / ban pet rat / no owning rat / it is illegal to own rat / illegal to own rat /
it is illegal to have rat / no rat in house / no rat in home / no rat allowed / no rat in town / outlaw rat / fine anyone with rat /
fine people with rat / fine anyone who own rat / fine anyone who keep rat / fine anyone who has rat
  = ban own rat
tax rat / tax on rat / rat tax / tax rat owner / tax people with rat / tax anyone with rat / tax every rat / pay tax on rat /
everyone with rat pay tax
  = tax own rat amt=1c/week
no selling rat / ban selling rat / nobody may sell rat / no one may sell rat / no one can sell rat / nobody can sell rat /
no buying rat / no trading rat
  = ban sell rat
no handing in rat / nobody may hand in rat / do not bring rat / do not hand in rat / no bringing rat / stop bringing rat /
stop handing in rat / no one may hand in rat
  = ban surrender rat
pay cat / pay # shilling cat / pay # cat / # shilling per cat / bounty on cat / bounty cat / reward cat / pay for owning cat /
pay people to have cat / pay people to own cat / pay people to keep cat / pay people with cat
  = bounty buy cat amt=#c >> It pays whoever buys a cat. It does not ask them to keep it.
protect grain / save grain / guard grain / keep grain safe / protect granary / guard granary / lock granary /
hide grain / cover grain / move grain / build better granary / fix granary
  = require own cat amt=1i#household >> I cannot guard a door by writing on it. I can order a cat.`,
  noise: `
no noise at night / no noise night / quiet at night / be quiet at night / silence at night / no noise after dark /
no loud noise at night / let people sleep / let us sleep / everyone must be quiet at night
  = ban noise h=20-6
no noise / ban noise / silence / be quiet / quiet / shut up / no loud noise / no shouting / everyone be quiet /
everyone must be quiet
  = ban noise >> ~ You gave no hours. I have put all of them.
close tavern / close all tavern / shut tavern / ban tavern / no tavern / no pub / close pub / ban pub / no bar
  = ban open who=tavernkeeper
close tavern at night / shut tavern at night / no tavern at night / tavern close at night / tavern must close at night /
close pub at night
  = ban open who=tavernkeeper h=20-6
no tavern may open on quay / no tavern on quay
  = ban open who=tavernkeeper at=docks
tavern pay # shilling to open after 8
  = license open who=tavernkeeper h=20-0 amt=#c
no music / ban music / no music at night
  = ban music h=20-6`,
  blaze: `
house must own bucket / house must have bucket / house must keep bucket / everyone must have bucket / everyone must own bucket /
get bucket / more bucket / everyone get bucket
  = require own bucket amt=1i#household
# shilling for bucket brought to courthouse / pay # shilling bucket / pay # bucket / # shilling per bucket / # shilling bucket
  = bounty surrender bucket amt=#c
no house may keep more than 1 log / no more than 1 log / 1 log each / max 1 log / 1 log per house
  = cap own wood amt=1i#household
no fire / ban fire / no fire at night / no bonfire / no wood / ban wood / do not burn thing / stop fire / put out fire / no burning
  = cap own wood amt=1i#household >> I cannot forbid a spark. I can count what it would burn.`,
  bread: `
loaf may not cost more than # shilling / bread may not cost more than # shilling / bread cost # shilling / bread max # shilling /
cap bread at # shilling / bread must cost # shilling / loaf cost # shilling
  = cap sell bread amt=#c
cheap bread / cheaper bread / make bread cheap / make bread cheaper / lower bread price / bread must be cheap /
bread should be cheaper / bread is too expensive
  = cap sell bread amt=1c >> ~ Cheap is not a figure. I have put a shilling.
free bread / free bread for everyone / free food / give everyone bread / give bread / bread for everyone / bread is free /
make bread free / feed people / feed everyone
  = subsidise buy bread amt=100% >> The town pays all of it. The baker still names the price.
pay sixpence loaf sold / pay baker / pay baker more / subsidise bread / pay people to bake / more bread / make more bread /
bake more bread
  = bounty sell bread amt=1s
nobody may sell cake / no cake / ban cake / no selling cake / no one may sell cake
  = ban sell cake
no hoarding / ban hoarding / no hoarding bread / no hoarding food / no one may hoard food / no one may hoard bread /
nobody may keep more than 2 loaf / share bread / share food
  = cap own bread amt=2i`,
  sailors: `
nobody may sell ale or gin / no ale or gin / no ale / no beer / ban beer / ban ale / no selling ale / no selling beer
  = ban sell ale,gin
no alcohol / ban alcohol / no drinking / ban drinking / no booze / ban booze / no drink / ban drink / prohibition
  = ban sell ale,gin >> It covers selling. It does not cover what is already in the cup.
licence to sell drink # shilling / tavern need licence / need licence to sell drink /
licence to sell ale
  = license sell drink amt=20c
sixpence tax on drink / tax drink / tax ale / tax beer / tax alcohol / tax booze / tax tavern
  = tax sell drink amt=1s
no sailor / ban sailor / kick out sailor / sailor go home / send sailor home / get rid of sailor / sailor must leave
  = tax sell drink amt=1c >> A sailor stops at the boundary stone and starts again behind it. I can make his stay dearer.
tax sailor / sailor must pay / sailor pay double
  = tax sell drink amt=1c >> It covers what everyone drinks. Sailors drink the most of it.`,
};
const SMALL = new Set(`a an the please every all any each per for of to on in new law that rule there shall be let us just now ok okay so
immediately today`.split(/\s+/));
const SAME = { coin: 'shilling', coins: 'shilling', rats: 'rat', cats: 'cat', kittens: 'cat', kitten: 'cat', kitty: 'cat', kitties: 'cat', mice: 'rat', shillings: 'shilling',
  bounties: 'bounty', houses: 'house', homes: 'home', households: 'household', loaves: 'loaf', logs: 'log',
  buckets: 'bucket', taverns: 'tavern', pubs: 'pub', sailors: 'sailor', bakers: 'baker', farms: 'farm', laws: 'law', traps: 'trap',
  people: 'people', dont: 'do not', cant: 'can not', cannot: 'can not', wont: 'will not', arent: 'are not', nobody: 'nobody',
  noone: 'no one', rewards: 'reward', paid: 'paid', pays: 'pay', owns: 'own', keeps: 'keep', needs: 'need', gets: 'get', costs: 'cost',
  has: 'has', ones: 'one', forbid: 'ban', prohibit: 'ban', bans: 'ban', banning: 'ban', exterminated: 'exterminate', license: 'licence',
  payments: 'payment', bucks: 'shilling', quid: 'shilling', pounds: 'shilling', pound: 'shilling', dollars: 'shilling',
  dollar: 'shilling', buck: 'shilling', owners: 'owner', things: 'thing', shalln: 'shall', evry: 'every', everyones: 'everyone',
  wen: 'when', half: 'half', ales: 'ale', beers: 'beer', cakes: 'cake' };
const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
/** The words that matter, with figures in digits. squash('Pay one shilling for every rat!') -> 'pay 1 shilling rat' */
function squash(text) {
  const w = wordsIn(text).flatMap((x) => (SAME[x] ?? x).split(' '));
  const digits = (x, i) => (NUMBERS.includes(x) && !(x === 'one' && w[i - 1] === 'no') ? String(NUMBERS.indexOf(x)) : x);
  return w.map(digits).filter((x) => !SMALL.has(x)).join(' ');
}
const NO_LAWS = /^\W*(?:(?:there (?:are|shall be) )?no (?:more )?(?:laws|rules)|anarchy|(?:repeal|cancel|abolish|scrap|end|undo) (?:everything|all(?: the)? (?:laws|rules)|all of (?:them|it)))\W*$/i;
const LAWS_AT = /^ {2}= /;
const pages = new Map();
function page(problemId) {
  if (pages.has(problemId)) return pages.get(problemId);
  const p = new Map(); let wordings = [];
  for (const line of (POCKET[problemId] ?? '').split('\n').filter(Boolean)) {
    if (!LAWS_AT.test(line)) { wordings.push(...line.split('/')); continue; }
    const [body, rest = ''] = line.slice(4).split(' >> '), [short, or] = body.split(' || ');
    const [left, say = ''] = rest.split('~').map((s) => s.trim());
    for (const w of wordings) { const k = key(w); if (k && !p.has(k)) p.set(k, { short, or, left: left ? [left] : [], say }); }
    wordings = [];
  }
  pages.set(problemId, p); return p;
}
// wordsIn() drops '#', so while a wording is squashed the figure is a word that nobody types.
const key = (w) => squash(w.replace(/#/g, ' qqq ')).replace(/qqq/g, '#');
/** "pay half": half of what the book pays now. Two shillings, when the book does not say. */
function relative(short, book) {
  const old = book.flatMap((l) => l.rules).find((r) => r.do === 'bounty' && r.obj === 'rat' && r.amt)?.amt ?? { n: 2, unit: 'coin' };
  const six = old.unit === 'coin' ? old.n * 2 : old.n;
  const put = (n) => (n % 2 ? `${n}s` : `${n / 2}c`);
  return short.replace('HALF', put(Math.max(1, Math.floor(six / 2)))).replace('TWICE', put(Math.min(1000, six * 2)));
}
/**
 * A wording somebody thought of beforehand: { rules, changes, left, say, or } or null.
 * or: the same without the change, for when the book holds nothing to change. book: only for "pay half" and "pay double".
 */
export function pocket(text, problemId, book = []) {
  if (NO_LAWS.test(text)) return { ...open('repeal all'), left: [], say: '', or: null };
  // "get rid of the rats" is no word against the reward for them
  const p = page(problemId), k0 = squash(text.replace(/\b(?:pls|plz|plse)\b/gi, '')), k = /^get rid (?:of )?(?:all )?rat$/.test(k0) && !/\b(?:law|rule|order)s?\b/i.test(text) ? 'kill all rat' : k0; if (!k) return null;
  let hit = p.get(k), n = null;
  if (!hit) { n = Number(k.match(/\d+/)?.[0]); if (n >= 1 && n <= 999) hit = p.get(k.replace(/\d+/, '#')); }
  if (!hit) return null;
  const fill = (s) => open(relative(s.replace(/#(?=[c%])/g, n ?? 2), book));
  return { ...fill(hit.short), left: hit.left, say: hit.say, or: hit.or ? fill(hit.or) : null };
}
export const POCKET_PROBLEMS = Object.keys(POCKET);
/** Every wording in the book, for the tests. */
export const wordings = (problemId) => [...page(problemId).keys()];

// ---- vague wishes ------------------------------------------------------------------------------------------------------------
// More offers for each theme in wishes.js. They run in the first engine, and replace the ones that did nothing anybody could see.
const MORE = new Map(`
kindness
  bounty give food amt=1c >> It pays for food given away. It does not ask why it was given.
  cap own bread amt=3i >> The fourth loaf is somebody else’s. It does not say whose.
  ban evict >> Landlords lose the power to put anybody out, whether the rent is paid or not.
happiness
  subsidise buy drink amt=50% >> Drink costs half, and the town pays the other half.
  ban work d=mon >> Nobody works on Mondays. I have assumed that this is what you meant.
  ban noise h=22-6 pen=fine:20 >> People may sleep. Those who were enjoying the noise may not enjoy it.
crime
  ban steal pen=fine:40 >> It covers theft only.
  bounty report amt=2c >> It pays for each report. It does not say the report must be right.
behaviour
  ban noise h=20-8 pen=fine:10 >> It covers noise at night. By day they may be as they are.
  ban drink h=6-12 pen=fine:5 >> It covers drink before noon. The afternoon is left alone.
  bounty report amt=1c >> It pays people to notice each other.
fair prices
  cap sell bread amt=1c >> The law says bread. Other goods are free to rise.
  subsidise buy bread amt=50% >> The baker charges what he likes. The town pays half.
  tax sell goods amt=5% >> It takes a share of every price. It does not lower one.
rents
  cap rent house amt=12c >> The law covers rent. It does not mention breakfast.
  tax rent house amt=50% >> The town takes half. It does not say who bears it.
  ban evict >> Nobody is put out. The rent itself is untouched.
poverty
  subsidise who=poor amt=4c/week >> The poor get money. The chest loses it.
  floor pay amt=4c/day >> Those in work are paid more. Those without work are not in it.
fair share
  tax own coin if=wealth>100 amt=5%/week >> It counts what is in the purse, not what is in the cellar.
  tax buy luxury amt=20% >> It taxes what they buy, not what they have.
plenty
  bounty sell bread amt=1s >> It pays for each sale. It does not ask whether the loaf is new.
  ban export food >> It stops food leaving by ship. It makes none.
  cap own bread amt=2i >> It shares what there is. There is no more of it.
market
  subsidise hire amt=10c >> It pays for each hiring. It is silent on how long they stay.
  tax import goods amt=10% >> It favours what is made here. What is not made here costs more.
jobs
  subsidise hire amt=10c >> It pays for the hiring, not for the work.
  ban dismiss pen=fine:40 >> Nobody is let go. Employers may stop taking people on.
  subsidise is=idle amt=4c/week >> It counts who is out of work on the day I pay. It creates no jobs.
monopoly
  tax hire amt=5c >> It makes a large shop dearer to grow. It does not make it smaller.
  bounty open amt=2s >> It pays every shop that opens, the large one included.
  cap sell bread amt=1c >> It limits the price, whoever agreed to it.
honesty
  bounty report amt=2c >> It pays for each report. It does not say the report must be right.
  ban sell cake pen=fine:10 >> The law says cake. It goes by what the seller calls it.
respect
  subsidise who=everyone amt=1c/week >> It gives everybody money from you. The chest notices.
  ban noise d=sun >> It keeps one day quiet. It does not say in whose honour.
quiet
  ban noise h=22-6 pen=fine:20 >> I chose ten until six. Noise before and after is allowed.
  ban open who=tavernkeeper h=22-6 pen=fine:20 >> It covers the taverns. Dogs and singing are left out.
  tax open who=tavernkeeper h=20-0 amt=5c >> They may open late if they pay.
drink
  tax sell drink amt=1c >> It makes drink dearer for everybody.
  cap buy drink amt=2i/day >> Two each. It does not cover buying for a friend.
  ban sell drink h=22-6 >> It covers sales after ten.
fire
  require own bucket amt=1i#household >> Every house has a bucket on the day I call.
  cap own wood amt=1i >> Less wood at home burns less. It also warms less.
vermin
  require own cat amt=1i#household >> A cat in each house on the day I call.
  ban breed rat >> It covers breeding. Rats that arrive on their own are not covered.
  bounty surrender rat amt=1c >> It pays for each rat. It does not ask where the rat was born.
children
  ban work h=20-6 >> It covers night work for everybody, children included.
  subsidise buy bread amt=50% >> The town pays half. It does not check who eats.
sharing
  bounty give food amt=1c >> It pays people to give. That is not quite charity.
  cap own bread amt=3i >> The fourth loaf is somebody else’s. It does not say whose.
weather
  ban open h=18-8 at=market >> It closes the market in the evening, wet or dry.
  require own bucket amt=1i#household >> It makes use of the rain. It does not stop it.
death
  require own bucket amt=1i#household >> It covers fire. Other causes are left out.
  subsidise buy bread amt=50% >> It covers hunger. Other causes are left out.
time
  ban work d=mon >> Nobody works on Mondays. Mondays still occur.
  ban work h=18-6 >> The day ends at six. The night is the same length.
thoughts
  bounty report amt=1c >> It pays for what people say they saw. It leaves out what they think.
  ban noise h=20-6 >> It covers what can be heard.
`.trim().split(/\n(?! )/).map((g) => { const [theme, ...l] = g.split('\n'); return [theme, l.map((x) => x.trim().split(' >> '))]; }));
/** Laws for a wish that names no act: { theme, say, offers: [{ rules, changes, left }] } or null. The clerk offers three that run. */
export function wish(text) {
  const w = wishReply(text); if (!w) return null;
  const more = (MORE.get(w.theme) ?? []).map(([short, left]) => ({ ...open(short), left: [left] }));
  const usual = w.reply.offers.map((o) => ({ rules: o.rules, changes: [], left: o.lost }));
  return { theme: w.theme, say: w.reply.say, offers: [...more, ...usual] };
}
export const THEMES = WISHES.map((w) => w.id);
