// The clerk's word lists: every action, thing, person, state and event a law may name, how each is spoken,
// and what the simulation must be able to do for it. Pure data. ENGINE.md explains the feature codes.
const list = s => s.trim().split(/\s+/).filter(Boolean);
export const words = s => new Set(list(s));
const table = (s, f) => Object.fromEntries(s.trim().split('\n').map(l => { const c = l.split('|').map(x => x.trim()); return [c[0], f(c)]; }));

// ---- what the engine must have. A rule that needs none runs in lab/economy today, after translation. Tier 1 is built first.
// size: an estimate from reading the engine, not from building it. S under 40 lines, M 40 to 120.
export const FEATURES = table(`
scope     | 1 | S | lists of places, several exemptions, exemptions by goods and hour, feast days, and being an employer, shopkeeper, worker, tenant or owner
duty      | 1 | M | a daily or weekly reckoning of what each person was told to do and has not done
relative  | 1 | S | figures measured against today's, the usual, or last week's
sentence  | 1 | M | penalties other than a fine
be        | 1 | M | where a person is in each two-hour block, as an event a law can match
state     | 1 | M | drunk, in debt, on duty, idle, armed, homeless, hungry, owed wages
gauge     | 1 | S | conditions on a price, a stock, or a count so far today or this week
raise     | 1 | S | each seller's last price remembered, so that a rise is an event
custom    | 1 | M | a habit in the player's own words, kept or broken, costing a little time
age       | 1 | S | an age for every resident; children hold no jobs
other     | 2 | M | the second person in a deal: buyer, tenant, worker, receiver
purse     | 2 | S | money and goods paid to somebody other than the town
kind      | 2 | S | rewards, taxes and penalties paid in goods
ladder    | 2 | S | offences counted for each person and law
strays    | 2 | M | kept animals that get out, owners who let them, and finders
each      | 2 | S | one count shared by a household, a street or a firm
wages     | 2 | M | wages owed as a debt with a date, not simply paid short
after     | 2 | S | the last day each kind of event happened, by person and by street
patrol    | 2 | M | the constable's hours and places set by law, and searches
delay     | 2 | S | days between a decision and the act: notice, loans, late pay
property  | 2 | S | houses, shops and boats counted as things a person holds
name      | 2 | S | selling under a false name, hiding, lending and dealing quietly, as events of their own
order     | 3 | S | who is served, hired or paid first
help      | 3 | M | one resident spends a block putting another's trouble right
leftover  | 3 | S | unsold stock and empty houses, found at the end of a day or after some weeks
measure   | 3 | M | short weight and watered drink, as a choice for sellers
cost      | 3 | S | what a thing cost to make, or a buyer's own wage, as the yardstick
family    | 3 | M | marriages, parents and heirs
stored    | 3 | M | goods that remember how old they are
weather   | 3 | M | rain, storms and seasons that change what people do
streets   | 3 | S | six named streets as places
moor      | 3 | M | boats as things that are somewhere
`, ([, tier, size, what]) => ({ tier: +tier, size, what }));

// ---- actions. code | say | -ing | done | goods: n needs, - none, blank either | engine verbs, or !feature | what it can be done to
const ANIMALS = 'rat cat dog gull pig chicken goose duck goat horse animal';
export const ACT = table(`
sell      | sell | selling | sold | n | sell |
buy       | buy | buying | bought | n | buy |
swap      | swap | swapping | swapped | | swap |
make      | make | making | made | n | make |
own       | keep | keeping | kept | n | hold |
hoard     | hoard | hoarding | hoarded | n | hold |
breed     | breed | breeding | bred | n | breed | ${ANIMALS}
kill      | kill | killing | killed | n | surrender | ${ANIMALS} fish
catch     | catch | catching | caught | n | gather | ${ANIMALS} fish
surrender | hand % in | handing % in | handed in | n | surrender |
release   | let % loose | letting % loose | let loose | n | release !strays | ${ANIMALS}
import    | bring % in by sea | bringing % in by sea | brought in by sea | n | import |
export    | ship % out | shipping % out | shipped out | n | export |
smuggle   | smuggle | smuggling | smuggled | | import export !name |
steal     | steal | stealing | stolen | | steal |
rent      | let | letting | let | | let | house shop boat land horse street
raise     | raise the price of | raising the price of | raised | n | !raise |
pay       | pay wages | paying wages | paid | - | work !wages |
hire      | hire anyone | hiring | hired | - | hire |
dismiss   | dismiss anyone | dismissing anyone | dismissed | - | dismiss |
work      | work | working | worked | - | work |
open      | open for business | opening for business | opened | | operate | shop
noise     | make a noise | making a noise | made | - | operate |
music     | play music | playing music | played | - | operate |
report    | report | reporting | reported | - | report |
evict     | turn out a tenant | turning out tenants | turned out | - | evict |
give      | give % away | giving % away | given | | gift |
lend      | lend | lending | lent | | !name |
borrow    | borrow | borrowing | borrowed | | !name |
return    | return | returning | returned | | !delay |
accept    | accept | accepting | accepted | | gift !other |
live      | live | living | lived | - | dwell |
gather    | gather in a group | gathering in groups | gathered | - | !be |
enter     | enter | entering | entered | - | !be |
leave     | leave | leaving | left | - | !be |
loiter    | be out | being out | out | - | !be |
attend    | be present | being present | attended | - | !be |
sleep     | sleep | sleeping | slept | - | !be |
drink     | drink | drinking | drunk | | buy |
fish      | go fishing | fishing | caught | | gather make | fish
carry     | carry | carrying | carried | n | !state |
patrol    | patrol | patrolling | patrolled | - | !patrol |
search    | search | searching | searched | | !patrol | boat house shop person
help      | help | helping | helped | - | !help |
hide      | hide | hiding | hidden | | !name |
mislabel  | sell % under a false name | selling % under a false name | misnamed | | !name |
cheat     | give short measure of % | giving short measure of % | sold short | | !measure |
fight     | fight | fighting | fought | - | !be |
earn      | earn money | earning money | earned | - | work |
moor      | moor | mooring | moored | | !moor | boat
light     | light | lighting | lit | | !custom | lamp candle fire
clean     | clean | cleaning | cleaned | | !custom | street house shop well boat rubbish
repair    | repair | repairing | repaired | | !custom | house shop boat street net well tool roof
build     | build | building | built | n | !custom | house shop boat street well roof
dump      | dump | dumping | dumped | | !custom | rubbish fish food
feed      | feed | feeding | fed | n | !custom | ${ANIMALS}
wear      | wear | wearing | worn | n | !custom | hat cloth bell luxury weapon
show      | show the price of | showing the price of | shown | | !custom |
teach     | teach | teaching | taught | - | !custom |
beg       | beg | begging | begged | - | !custom |
gamble    | gamble | gambling | gambled | - | !custom |
insult    | insult anyone | insulting anyone | insulted | - | !custom |
gossip    | gossip | gossiping | gossiped | - | !custom |
pray      | pray | praying | prayed | - | !custom |
petition  | petition the magistrate | petitioning | petitioned | - | !custom |
marry     | marry | marrying | married | - | !family |
inherit   | inherit | inheriting | inherited | - | !family |
custom    | | | | - | !custom |
`, ([, say, ing, done, goods, eng, takes]) => ({ say, ing, done, goods, verbs: list(eng).filter(x => x[0] !== '!'), need: list(eng).filter(x => x[0] === '!').map(x => x.slice(1)), takes: takes ? words(takes) : null }));

// ---- things. code | one | many | measured out in (one, many) | the engine's goods; blank means the town has none, * means not a carried good
export const OBJ = table(`
bread | bread | bread | loaf of bread, loaves of bread | bread
cake | cake | cake | cake, cakes | cake
flour | flour | flour | sack of flour, sacks of flour | grain
grain | grain | grain | sack of grain, sacks of grain | grain
fish | fish | fish | fish, fish | fish
meat | meat | meat | joint of meat, joints of meat |
pie | pie | pies | pie, pies |
egg | egg | eggs | egg, eggs |
milk | milk | milk | jug of milk, jugs of milk |
cheese | cheese | cheese | cheese, cheeses |
salt | salt | salt | bag of salt, bags of salt |
food | food | food | meal, meals | bread cake fish grain hen pig
ale | ale | ale | pint of ale, pints of ale | ale
gin | gin | gin | glass of gin, glasses of gin | gin
cordial | cordial | cordial | glass of cordial, glasses of cordial | cordial
wine | wine | wine | glass of wine, glasses of wine |
drink | drink | drink | drink, drinks | ale gin cordial
wood | wood | wood | log, logs | wood
cloth | cloth | cloth | bolt of cloth, bolts of cloth | cloth
bucket | bucket | buckets | bucket, buckets | bucket
water | bucket of water | buckets of water | bucket of water, buckets of water | bucket
fire | fire | fires | fire, fires | wood
rat | rat | rats | rat, rats | rat
cat | cat | cats | cat, cats | cat
pig | pig | pigs | pig, pigs | pig
chicken | hen | hens | hen, hens | hen
goose | goose | geese | goose, geese | goose
animal | animal | animals | animal, animals | rat cat pig hen goose
dog | dog | dogs | dog, dogs |
duck | duck | ducks | duck, ducks |
gull | gull | gulls | gull, gulls |
goat | goat | goats | goat, goats |
horse | horse | horses | horse, horses |
cart | cart | carts | cart, carts |
stone | stone | stone | stone, stones |
rope | rope | rope | coil of rope, coils of rope |
tool | tool | tools | tool, tools |
candle | candle | candles | candle, candles |
medicine | medicine | medicine | bottle of medicine, bottles of medicine |
weapon | weapon | weapons | weapon, weapons |
bell | bell | bells | bell, bells |
hat | hat | hats | hat, hats |
net | net | nets | net, nets |
rubbish | rubbish | rubbish | load of rubbish, loads of rubbish |
luxury | luxury | luxuries | luxury, luxuries | cake cloth gin
goods | anything | anything | thing, things | *
coin | money | money | shilling, shillings | coin
house | house | houses | house, houses | *
roof | roof | roofs | roof, roofs | *
shop | shop | shops | shop, shops | *
boat | boat | boats | boat, boats | *
street | street | streets | street, streets | *
land | land | land | field, fields |
lamp | lamp | lamps | lamp, lamps |
well | well | wells | well, wells |
person | person | people | person, people | *
`, ([, one, many, unit, eng]) => ({ one, many, unit: unit.split(',').map(x => x.trim()), goods: eng === '*' ? null : list(eng || '') }));
export const WIDE = { goods: Object.keys(OBJ).filter(k => !['coin', 'person', 'street', 'goods'].includes(k)), food: list('bread cake flour grain fish meat pie egg milk cheese salt chicken pig'), drink: list('ale gin cordial wine'),
  animal: list(ANIMALS).filter(x => x !== 'animal'), luxury: list('cake cloth gin wine') };

// ---- people. code | many | the engine's trade, a feature it needs, or blank where the town has none
export const WHO = table(`
everyone | everyone | *
baker | bakers | baker
fisher | fishers | fisher
farmer | farmers | farmer
tavernkeeper | tavern keepers | publican
weaver | weavers | weaver
smith | smiths | smith
woodcutter | woodcutters | woodcutter
landlord | landlords | landlord
labourer | labourers | labourer
docker | dockers | labourer
sailor | sailors | sailor
visitor | visitors | sailor
guard | constables | !patrol
merchant | merchants | !scope
shopkeeper | shopkeepers | !scope
employer | employers | !scope
worker | workers | !scope
tenant | tenants | !scope
unemployed | people without work | *
rich | the rich | *
poor | the poor | *
household | households | *
thief | thieves | !ladder
smuggler | smugglers | !ladder
magistrate | the magistrate | !scope
neighbour | the neighbours | !after
owner | the owners | !scope
child | children | !age
adult | adults | !age
elder | old people | !age
parent | parents | !family
single | unmarried people | !family
married | married people | !family
widow | widows | !family
newcomer | newcomers |
miller | millers |
carpenter | carpenters |
butcher | butchers |
priest | priests |
musician | musicians |
physician | physicians |
teacher | teachers |
beggar | beggars |
`, ([, many, eng]) => ({ many, trade: eng || null }));

/** Facts about a person that may change by the hour. */
export const STATE = table(`
drunk | who are drunk | is drunk
in_debt | who owe money | owes money
on_duty | who are at work | is at work
idle | who have no work | has no work
armed | who carry a weapon | carries a weapon
homeless | who have no home | has no home
hungry | who missed supper | missed supper
unpaid | who are owed wages | is owed wages
fined | who have been fined before | has been fined before
`, ([, many, one]) => ({ many, one }));
/** Facts about a thing. */
export const THAT = table(`
loose | stray | strays
unsold | unsold | leftover
empty | empty | leftover
seized | seized | sentence
stolen | stolen | name
smuggled | smuggled | name
`, ([, say, need]) => ({ say, need }));
/** Where money and goods may go, besides people and places. */
export const TOWARDS = { finder: 'whoever finds it', victim: 'the person wronged', informer: 'whoever reported it', town: 'the town', maker: 'whoever did it' };
/** Things that happen to the town. An action may be used here too. */
export const EVENT = table(`
fire | a fire |
theft | a theft |
eviction | an eviction |
brawl | a brawl |
hunger | a night when somebody missed supper |
ship | the ship's arrival |
storm | a storm | weather
price_rise | a rise in prices | raise
fine | a fine |
`, ([, say, need]) => ({ say, need }));
export const PLACE = table(`
market | in the market
tavern | in the tavern
granary | at the granary
courthouse | at the courthouse
docks | at the docks
church | at the church
school | at the school
bakery | at the bakery
square | in the square
street | in the street
harbour | in the harbour
beach | on the beach
hill | on the hill
home | at home
mill | at the mill
lighthouse | at the lighthouse
shop | in the shops
well | at the well
town | in the town
cod_row | in Cod Row
net_lane | in Net Lane
hook_street | in Hook Street
well_lane | in Well Lane
bell_street | in Bell Street
chapel_rise | in Chapel Rise
`, ([, say]) => ({ say }));
export const STREETS = words('cod_row net_lane hook_street well_lane bell_street chapel_rise');
export const DAY = { mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays', sat: 'Saturdays', sun: 'Sundays', weekend: 'Saturdays and Sundays', weekday: 'weekdays', market_day: 'market day', festival: 'festival days', holy_day: 'holy days' };

export const V = {
  do: words('ban require tax subsidise bounty cap floor ration schedule license award first'),
  act: new Set(Object.keys(ACT)), obj: new Set(Object.keys(OBJ)), who: new Set(Object.keys(WHO)), is: new Set(Object.keys(STATE)), that: new Set(Object.keys(THAT)), at: new Set(Object.keys(PLACE)),
  to: new Set([...Object.keys(WHO), ...Object.keys(STATE), ...Object.keys(PLACE), ...Object.keys(TOWARDS)]),
  day: new Set(Object.keys(DAY)), season: words('spring summer autumn winter'), weather: words('rain storm fog snow heat'),
  unit: words('coin sixpence pct item hour person time day'), per: words('item sale person day week month year'), of: words('now usual last cost wage'), each: words('person household street firm'),
  cond: words('price qty wealth age kept stock hours'), has: words('owns licensed'), op: words('gt gte lt lte'), pen: words('fine warn jail seize banish shame labour close dismiss'),
  ev: new Set([...Object.keys(EVENT), ...Object.keys(ACT)]), change: words('repeal suspend amend exempt'),
};
