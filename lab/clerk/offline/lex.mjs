// What people call things. "tag | words and phrases". One phrase may carry several tags; the scorer decides between them.
// Kinds: o thing, w person, a action, p place, s state, t condition of a thing, d day, h hours, y season, x weather, e event, m how the law speaks.
// Endings (-s, -es, -ed, -ing, -er) are taken off by stem(), so only odd forms are listed.
const RAW = `
o:bread | bread, loaf, loaves, bun, toast, roll, baguette, sandwich, crust, dough
o:cake | cake, pastry, pastries, biscuit, sweet, bun, pudding, tart, brioche
o:flour | flour
o:grain | grain, wheat, corn, barley, oats, cereal, seed, harvest, crop, rye
o:fish | fish, fishes, herring, cod, mackerel, catch, haddock, crab, lobster, eel, shrimp, seafood, kipper, oyster
o:meat | meat, sausage, beef, pork, bacon, ham, mutton, steak
o:pie | pie
o:egg | egg
o:milk | milk
o:cheese | cheese
o:salt | salt
o:food | food, meal, supper, dinner, lunch, breakfast, feast, eat, ration, provisions, grub, vegetable, fruit, leftovers, scraps, groceries
o:ale | ale, beer, pint, tankard, grog, stout, lager, mead, mug
o:gin | gin, spirits, rum, whisky, whiskey, brandy, liquor
o:cordial | cordial, lemonade, squash
o:wine | wine
o:drink | drink, drinks, booze, alcohol, a round, tipple, bevvy
o:wood | wood, firewood, log, timber, lumber, fuel, kindling
o:cloth | cloth, clothes, wool, coat, fabric, linen, silk, shirt, trousers, trouser, blanket, sail, yarn, dress, sock
o:bucket | bucket, pail
o:water | water, bucket of water
o:fire | fire, flame, bonfire, blaze, burning
o:rat | rat, mouse, mice, vermin, rodent, ratty
o:cat | cat, kitten, moggy, tomcat
o:pig | pig, hog, swine, piglet, sow
o:chicken | chicken, hen, poultry, rooster, cockerel, chick
o:goose | goose, geese, gander, gosling
o:animal | animal, pet, beast, livestock, creature, cow, sheep, cattle, bird
o:dog | dog, puppy, hound, mutt
o:duck | duck
o:gull | gull, seagull
o:goat | goat
o:horse | horse, pony, donkey, mule
o:cart | cart, wagon, barrow, carriage
o:stone | stone, brick, rock
o:rope | rope
o:tool | tool, hammer
o:candle | candle
o:medicine | medicine, potion, remedy, treatment
o:weapon | weapon, knife, knives, sword, pistol, gun, cutlass, dagger, blade, musket, club, hook, arms
o:bell | bell
o:hat | hat, cap, bonnet, helmet
o:net | net
o:rubbish | rubbish, trash, waste, slops, guts, fish guts, litter, garbage, mess, muck, filth, dung, offal, chamber pot, sewage, junk, bins, bin
o:luxury | luxury, luxuries, jewel, jewellery, finery
o:goods | goods, thing, stuff, item, anything, something, everything, contraband, cargo, crate, product, wares, property, belongings, possession, merchandise, imports, exports, gift, present
o:coin | money, coins, cash, gold, silver, savings, fortune, purse, bribe, wealth
o:house | house, home, room, dwelling, cottage, building, flat, property, properties, lodging, household
o:roof | roof, leak, thatch
o:shop | shop, stall, business, store, storefront
o:boat | boat, ship, vessel, ferry, dinghy
o:street | street, road, alley, lane, pavement, gutter, path, cobbles, doorstep
o:land | land, field, garden, farm
o:lamp | lamp, lantern, light, torch
o:well | well
o:person | person
w:everyone | everyone, everybody, all residents, all citizens, all people, townsfolk, resident, citizen, whole town, entire town, people, townspeople, folk, every person, each person, every man, inhabitants, population, inhabitant
w:baker | baker, bakery
w:fisher | fisher, fisherman, fishermen, fishmonger, angler, fisherfolk
w:farmer | farmer
w:tavernkeeper | tavernkeeper, publican, innkeeper, landlady, barman, bartender, barkeep, barmaid, tavern keeper, tavern owner, pub owner, brewer, pub landlord, tavern landlord
w:weaver | weaver, tailor
w:smith | smith, blacksmith
w:woodcutter | woodcutter
w:landlord | landlord, letting agent
w:labourer | labourer, laborer, labour, worker
w:docker | docker, stevedore, dockworker, dock worker, dockhand
w:sailor | sailor, seaman, seamen, captain, crew, shipmate
w:visitor | visitor, stranger, foreigner, tourist, outsider, foreign, traveller, out of town
w:guard | guard, constable, watchman, watchmen, police, policeman, policemen, watch, night watch, warden, sentry, officer, copper
w:merchant | merchant, trader, dealer, middlemen, middleman, hawker, pedlar
w:shopkeeper | shopkeeper, seller, vendor, stallholder, shop owner, shop, grocer, retailer
w:employer | employer, boss, bosses, master, foreman, owner of a business, company, companies, whoever hires
w:worker | worker, employee, staff, workmen, apprentice, workforce, wage earner
w:tenant | tenant, lodger, renter
w:unemployed | unemployed, jobless, out of work, without work, without a job, dont have a job, layabout
w:rich | rich, wealthy, rich people, rich person, better off, well off, richest, toff
w:poor | poor, needy, pauper, those in need, less fortunate, people in need, penniless, hungry, poorest, destitute, skint, poverty
w:household | household, family, families, every house, each house, every home, each home, all houses, per house, a house, evry house, per household, every dwelling, any house
w:thief | thief, thieves, burglar, robber, pickpocket, criminal
w:smuggler | smuggler
w:magistrate | magistrate, mayor, council, court, councillor, council member, myself
w:neighbour | neighbour, neighbor, next door
w:owner | owner
w:child | child, children, kid, kiddo, baby, babies, toddler, youngster, boy, girl, minor, teenager, teen, bairn, little ones, little one, infant, orphan, youth
w:adult | adult, grownup, grown up, grown-up, grown ups
w:elder | elder, elderly, old people, old person, old folk, pensioner, the old, very old, oldies, old folks, old man, old men, old woman, old women, old lady, old ladies, aged, seniors
w:parent | parent, mother, father, mum, dad, mom, mums, dads
w:single | single, unmarried, bachelor
w:married | married, couple, wife, husband, wives
w:widow | widow, widower
w:newcomer | newcomer, new arrival, immigrant
w:miller | miller
w:carpenter | carpenter, builder
w:butcher | butcher
w:priest | priest, vicar, clergy, parson
w:musician | musician, singer, fiddler, bard, busker, piper
w:physician | physician, doctor, nurse, midwife, midwives, healer
w:teacher | teacher
w:beggar | beggar
a:sell | sell, sold, sale, charge, cost, price, trade, flog, resell, serve, hawk, for sale, fetch, priced
a:buy | buy, bought, purchase, shop for, customer
a:swap | swap, barter, exchange, haggle
a:make | make, made, bake, brew, produce, craft, manufacture, cook, grind, weave, distil, mill
a:own | own, keep, kept, have, has, hold, held, possess, owning, own any, pet, had, need, needs, get, gets, stored, store
a:hoard | hoard, stockpile, store up, stash, hide the food, hoarder, pile up, buy up
a:breed | breed, bred, raise rats, breeder, farm rats, rear
a:kill | kill, slay, slain, exterminate, cull, shoot, destroy, get rid of, die, dead, murder, hunt, wipe out, slaughter, war on, war upon, eradicate, harm, hurt, eliminate, trap, poison
a:catch | catch, caught, capture, trap, land
a:surrender | hand in, bring, brought, turn in, deliver, hand over, surrender, handed in, bring in, bring me
a:release | loose, roam, wander, stray, free range, run around, escape, walk alone, off the leash, off leash, leash, on a lead, let out, graze, straying, leashed, on the loose, fenced, in a pen, penned, wild
a:import | import, imported, bring in, comes in by boat, from abroad, comes in, arrive by sea, brought in
a:export | export, ship out, sold abroad, sold outside, sent away, exported, ship away, overseas, off the island
a:smuggle | smuggle, contraband, smuggler
a:steal | steal, stole, stolen, theft, rob, thieve, thief, thieving, shoplift, robbery, burgle, pinch, nick, take what isnt, thieves
a:rent | rent, let, lease, tenancy, rental
a:raise | raise, increase, put up, hike, rise, go up, put the price up, put the rent up, put prices up, raised, goes up, going up, freeze, frozen, stay the same, stays the same, jack up, climb
a:pay | wage, wages, salary, salaries, payday, pay their workers, pay your workers, pay workers, paid, pay packet, late wages, overtime, unpaid, minimum wage
a:hire | hire, employ, recruit, take on, hiring, give jobs
a:dismiss | sack, dismiss, lay off, layoff, let go, lose his job, fire workers, fire anyone, sacked, dismissal
a:work | work, labour, toil, shift, job, jobs, on the job, day off, days off, holiday, rest, working, workday, day of rest
a:open | open, close, shut, closing, opening, trade, trading, closed, operate, opening hours, closing time, run a shop, shuts
a:noise | noise, noisy, loud, shout, racket, yell, quiet, silence, silent, scream, din, row, ring, noises, hush, whisper, rowdy, bang, peace
a:music | music, sing, singing, song, dance, fiddle, drum, bagpipe, play music, sung, sang, shanty, shanties, instrument, musical, party, parties, accordion, dancing
a:report | report, snitch, tell the guards, inform, denounce, declare, grass, dob in, tell a guard, tip off, reports, informant
a:evict | evict, eviction, kick out, turn out, turned out, throw out, thrown out, put out, kicked out, cast out, chuck out, turf out, onto the street
a:give | give, given, gave, donate, share, hand out, gift, giving, provide, contribute, feed the poor, sharing, generous, charity, give away, shared
a:lend | lend, lent, loan, lending, lender, interest, usury
a:borrow | borrow, debt, borrowed, debts
a:return | return, give back, give it back, bring back, returned, repay, pay back
a:accept | accept, bribe, bribes, take bribes, take money, take a bribe, take presents, accept gifts, corrupt, corruption, bribery, take gifts, bung, take presents from, take any presents
a:live | live, living, dwell, lives in, reside, stay in, lodge
a:gather | gather, meet, crowd, groups, assemble, meeting, congregate, group, gathering, town meeting, loitering in groups
a:enter | enter, go near, go in, walk on, climb, cross, set foot, come in, off limits, allowed in, go into, entry, visit, trespass, inside, access, go to, go on, come into, admitted, stay out, stay away, keep out, allowed on, pass, near, not allowed at, step on, in the
a:leave | leave, depart, sail, set sail, go outside, outside, go out, come home, out, home by, indoors, stay in, stay home, stay indoors, curfew, stay inside, be home, off the streets, put to sea, go to sea, leaves
a:loiter | loiter, hang around, hang about, wander the streets, be out, on the streets, queue, stand around, out after, about at night, be in the street, lurk
a:attend | attend, attendance, show up, turn up, go to school, go to church, be present, must go to, attend school, come to, church, school, go to the market, go to the courthouse, lessons
a:sleep | sleep, bed, asleep, nap, bedtime, in bed, slept, kip, awake, wake, lie in
a:drink | drink, drank, drunk, drinks, boozing, drinking, get drunk, sip, down, swig, sober
a:fish | fish, fishing, go fishing, cast his net, cast nets, land fish, angling
a:carry | carry, bring, wield, carries, armed, wear a weapon, concealed, brandish, carried
a:patrol | patrol, guard, walk the, watch over, on watch, on duty, patrolling, protect, stand guard, keep watch, guarded, guarding
a:search | search, inspect, check, inspection, frisk, look in, searched, checked, inspected, raid
a:help | help, assist, walk them home, look after, take care of, aid, rescue, escort, walk home, take home, shelter, put out a fire, put out fires, help out, helped, care for, take in, house the homeless
a:hide | hide, conceal, hidden, hiding
a:mislabel | lie about, fake, pass off, false name, call it, mislabel, misleading, label, relabel, disguise, false, pretend, sold as
a:cheat | cheat, water down, watered, watered down, short measure, false weights, false weight, short weight, dilute, mix, short change, rip off, water his, water their, water the, swindle, underweight, chalk, sawdust, true weight, thumb on the scale, weigh, scales, full measure
a:fight | fight, fought, hit, punch, brawl, duel, violence, violent, hitting, scrap, wrestle, scuffle, attack, assault, slap, fisticuffs, beat up, strike each other
a:earn | earn, income, profit, earnings, make money, takings, salary
a:moor | moor, dock, tie up, tied up, docking, mooring, harbour fee, come back, back in, anchor, docked, berth
a:light | light, lit, burn, naked flame, put out, candles out, lights out, lanterns lit, kindle, ablaze, smoke
a:clean | clean, sweep, swept, tidy, scrub, wash, clear up, mop, tidy up, cleaning, spotless, clean up, sweeping
a:repair | repair, fix, mend, maintain, leaky, leaking, fix the roof, repairs
a:build | build, built, construct, erect, building
a:dump | dump, throw, litter, chuck, tip, thrown, empty, dumping, littering, throw away, bin, toss, drop
a:feed | feed, fed, feeding
a:wear | wear, worn, wearing, dress, wore
a:show | display, post their prices, put the price, show the price, show prices, put prices, price list, prices on, price tag, written up, advertise, show, mark
a:teach | teach, taught, lesson
a:beg | beg, begging, panhandle, beggar
a:gamble | gamble, bet, dice, gambling, betting, wager, cards, lottery
a:insult | insult, swear, rude, mock, swearing, call names, curse, bully, slander, speak ill, speaks ill, criticise, nasty, bad mouth, cuss, polite, shout at, mean, tease, laugh at, unkind, nice
a:gossip | gossip, rumour, rumor, spread rumours, talk about, talk behind
a:pray | pray, prayer, worship
a:petition | petition, complain, complaint, moan, grumble, whinge
a:marry | marry, marriage, wed, wedding, divorce
a:inherit | inherit, inheritance, will
p:market | market, marketplace, market square, market stall
p:tavern | tavern, pub, inn, bar, taverns, alehouse, taproom, public house
p:granary | granary, grain store
p:courthouse | courthouse, court, court house, town hall
p:docks | dock, docks, quay, wharf, pier, dockside, jetty, waterfront
p:church | church, chapel
p:school | school, class
p:bakery | bakery, bakehouse
p:square | square, town square
p:street | street, road, alley, public, streets, pavement, in public, outdoors, outside
p:harbour | harbour, harbor, port, bay, sea
p:beach | beach, sand, shore
p:hill | hill, hillside
p:home | home, house, indoors, inside, at home, own home, yard, garden, bed
p:mill | mill, windmill
p:lighthouse | lighthouse
p:shop | shop, store, shops
p:well | well
s:drunk | drunk, drunken, already falling over, cant stand up, plastered, worse for drink, worse for wear, drunkard, tipsy, had too much, falling over, drunkenness, inebriated, sozzled, pissed, hammered, legless, too much to drink, merry
s:in_debt | in debt, owe, owes, owing, behind on rent, behind on their rent, late rent, debtor, rent is late, owes money, cant pay, behind with, unpaid rent, late with rent, arrears
s:on_duty | on duty, on the job, at work, while working, during work, whilst on duty, on shift, working hours
s:idle | idle, lazy, doing nothing, layabout, not working, slacker, sitting around
s:armed | armed, carrying a knife
s:homeless | homeless, no home, without a home, no house, without a house, without house, has no home, nowhere to live, nowhere to sleep, sleeping rough, sleeps rough, roofless
s:hungry | hungry, starving, starve, hunger, famished
s:unpaid | unpaid, not been paid, havent been paid, hasnt been paid, owed wages, not paid
t:loose | loose, stray, found, lost, straying, wandering, unattended, without an owner, without its owner, no owner, roaming, escaped, runaway
t:unsold | unsold, leftover, left over, not sold, left at closing, yesterdays, leftovers, stale, surplus, day old, any left
t:empty | empty, vacant, unoccupied, left empty, abandoned, nobody lives in
t:seized | seized, confiscated
t:stolen | stolen
t:smuggled | smuggled, contraband
d:mon | monday
d:tue | tuesday
d:wed | wednesday
d:thu | thursday
d:fri | friday
d:sat | saturday
d:sun | sunday, sabbath, seventh day
d:weekend | weekend
d:weekday | weekday, week day, working day
d:market_day | market day
d:festival | festival, feast day, feast, fair day, celebration, party, holiday
d:holy_day | holy day
h:20-6 | night, nite, after dark, dark, nighttime, night time, at night, nightfall, evening and night, overnight, sundown, sunset, sun goes down, sun down, dusk, gets dark, dusk till dawn, dusk until dawn, sun go down, late at night, bedtime, the curfew
h:6-12 | morning, mornings, mornin
h:12-18 | afternoon
h:18-22 | evening, evenings, suppertime
h:6-20 | daytime, during the day, daylight, daylight hours, by day, dawn to dusk, dawn until dusk, dawn till dusk
y:winter | winter, december, january, february, cold months, christmas
y:spring | spring, march, april
y:summer | summer, june, july, august
y:autumn | autumn, september, october, november, harvest time
x:rain | rain, raining, wet
x:storm | storm, stormy, wind, windy, rough seas, gale, bad weather
x:fog | fog, foggy
x:snow | snow, snowing, ice, frost
x:heat | heat, hot, drought, heatwave
e:fire | fire, burns down, catches fire, catch fire, blaze, burned down, burnt down
e:theft | theft
e:storm | storm
e:ship | ship arrives, ship comes in, ship lands
m:neg | no, not, never, nobody, none, no one, noone, without, cannot, neither, nor, nothing, isnt, arent, aint, doesnt, dont, wont, cant, mustnt, shouldnt, nay, no more, nowhere, nope, didnt, no longer, any more, anymore
m:ban | ban, banned, forbid, forbidden, illegal, prohibit, outlaw, unlawful, banish, abolish, stop, not allowed, disallow, not permitted, end, quit, offence, crime, prohibited, against the law, get rid of, a crime, no more, off limits, cease, enough
m:may | may, can, allowed, permitted, free to, permit, welcome, let, okay, ok, fine to
m:must | must, shall, should, has to, have to, need to, needs to, required, obliged, compulsory, mandatory, supposed to, ought to, will, make sure, gotta, got to, are to, is to, make, force, expected, compulsory, obligatory, every, need, needs
m:every | every, each, all, everyone, everybody, whoever, any, anyone, anybody, always
m:only | only, just, solely, alone, exclusively, nobody but, no one but, nobody else, reserved for
m:max | no more than, not more than, more than, at most, max, maximum, cap, capped, limit, limited, up to, exceed, over, above, no higher than, not exceed, less than or equal, under, below, too many, greater than, tops, or less, no longer than, longer than, higher than, below, ceiling, cheaper than, limited to
m:min | at least, minimum, no less than, not less than, no fewer than, less than, fewer than, or more, lower than, no lower, below, not below, a minimum of, min
m:tax | tax, taxed, duty, levy, toll, tariff, fee, tithe, surcharge, taxes, contribute, charge, pay the town, pays the town, to the town, to the treasury
m:pay | pay, pays, paid, paying, payable
m:town | the town pays, town pays, from the town, treasury, town purse, the town gives, town will pay, i will pay, we pay, we will pay, the council pays, town pay, government, town covers, from the treasury, paid by the town, public purse, on the town, on the house, town gives, town shall pay, town buys, town must pay, i will give
m:subsidy | subsidise, subsidize, subsidy, grant, allowance, benefit, handout, pension, entitled, funded, pay half, bonus, help with the cost, universal, stipend, extra, on us
m:reward | reward, bounty, prize, bounties, award, earns, earn, gets, get, receives, receive, will get, win, incentive, finder, per rat, for every, for each, for a, a head, payment for, gets paid, wins
m:free | free, for free, for nothing, no charge, at no cost, free of charge, without charge, gratis
m:licence | licence, license, licensed, permit, permission, leave of, register, registered, approval, approved, permits, licences, written leave, ask permission, consent, papers, must ask, signed off
m:award | belong, belongs, belong to, finders keepers, may be claimed, keep it, yours to keep, is mine, is yours, claim it
m:first | first, priority, before anyone, before everyone, front of the queue, last, to queue, skip the queue, jump the queue, eat first, first pick
m:repeal | repeal, repealed, scrap, scrapped, cancel, cancelled, canceled, revoke, undo, null and void, strike out, abolished, remove the law, get rid of the law, no longer applies, previous law, forget, lift, void, reverse, overturn, law about, all laws, end the, withdraw, laws concerning, take back
m:except | except, unless, apart from, but not, other than, excluding, xcept, besides, excepted, exempt, save for, save where, save on, except for, excused, exemption, exempted, doesnt apply, does not apply, does not count, let off, bar, barring, cept
m:if | if, when, while, whilst, whenever, once, provided, as long as, until, till, unless, during, where, in case, so long as, where a
m:who | whoever, anyone who, anybody who, who, whosoever, person who, people who, those who, any person, he who, if you, if someone, if anyone, if u, any one, anyone caught, them that
m:fine | fine, fined, pay a fine, penalty, on pain, or pay, or be fined, fines, or else, or a fine
m:jail | jail, prison, cell, cells, locked up, gaol, dungeon, lock up, lockup, arrest, arrested, behind bars, courthouse cellar, lock them up, cellar, chains, imprisoned
m:seize | seize, confiscate, forfeit, taken away, lose the, taken, take it, confiscated, forfeited, impound, impounded, forfeiture, loses, gets taken, take them away, lose it, take their, give it up
m:banish | banish, exile, thrown out of town, banished, out of town, kicked out of town, leave town, expelled, off the island, exiled, walk the plank, cast out, run out of town, banished from
m:shame | stocks, shame, publicly, humiliate, pillory, wear a sign, apologise, in the square, named and shamed, shamed, public apology
m:labour | sweep the streets, sweep the street, hard labour, community service, work for the town, work for free, scrub, clean the, has to clean, town work, labour, unpaid work, work off, works for
m:close | shut down, closed down, shut for, lose their licence, loses his licence, lose their shop, closed for
m:dismiss | lose his job, lose their job, sacked, loses his job, loses their job, lose the job, loses his post, off the job
m:warn | warning, warned, told off
m:half | half, halve, halved, half price, 50 percent
m:double | double, twice, doubled, two times
m:triple | triple, three times as much, tripled, treble
m:tenth | tenth, tithe, one in ten, one in every ten
m:fifth | fifth, one in five
m:quarter | quarter, one in four, fourth
m:third | third, one in three
m:now | now, today, current, existing, already, at the moment, presently, todays
m:usual | usual, normal, ordinary, standard, regular
m:cheap | cheap, cheaper, lower, reduce, down, afford, cut, less, affordable, bring down, too expensive, too high, reduced, too much
m:more | more, increase, extra, better, higher, bigger, additional
m:price | price, cost, charge, worth, costs, priced, prices, sell for, sold for
m:wage | wage, wages, salary, pay, paid, earn, a day of work
m:late | late, by the end, on time, same day, end of the day, within, every day, by sunset, by sundown, by friday, weekly, promptly, on friday, daily
m:notice | notice, days notice, days warning
m:once | once a year, once per year, once every
m:age | under, over, aged, years old, older than, younger than, age of, or older, or younger
m:to | to, for
m:back | instead of
m:cost | cost to make, what it cost, own cost, below cost, over cost, profit
m:last | last week, last weeks, in a week, yesterday, a week
`;
const DROP = /^(?:is|as|this|his|its|us|was|has|bus|gas|always|perhaps|news|less|unless|does|across|yes|princess|business|press|dress|glass|grass|boss|mess|pass|cross|loss|kiss|miss|class|guess|bless|harass|address|during|thing|something|anything|nothing|everything|king|ring|sing|bring|spring|morning|evening|string|wing|red|bed|need|feed|speed|weed|seed|indeed|hundred|shed|bread|dead|instead|ahead|used|wed|led|fed|bred|sled|building|clothes|rate|rates|hate|hates|here|bare|series|species|sing|sting|ping|pudding|wedding|meeting|celling|ceiling|interest)$/;
/** Take the ending off a word, so that sells, selling and sell meet. Crude on purpose: both sides go through it. */
export function stem(w) {
  if (w.length < 4 || DROP.test(w)) return w;
  let s = w.replace(/'s?$/, '');
  if (/ies$/.test(s) && s.length > 4) return s.slice(0, -3) + 'y'; if (/(?:ss|x|ch|sh|zz)es$/.test(s)) return s.slice(0, -2); if (/[^s]s$/.test(s) && !/(?:us|is)$/.test(s)) s = s.slice(0, -1); if (DROP.test(s)) return s;
  const m = s.match(/^(.*[aeiouy].*?)(?:ing|ed)$/); if (m && m[1].length > 2) { s = m[1]; if (/([bdfgklmnprt])\1$/.test(s) && !/(?:ll|ss|ff|zz)$/.test(s)) s = s.slice(0, -1); }
  return s.replace(/([^aeiou])e$/, '$1').replace(/([aiou][^aeiou])e$/, '$1');
}
/** Phrases by their first stem: Map stem -> [[stems, tags]], longest first. */
export function openLexicon() {
  const P = new Map(); for (const l of RAW.trim().split('\n')) { const i = l.indexOf(' | '), tag = l.slice(0, i); for (const p of l.slice(i + 3).split(', ')) { const k = p.split(' ').map(stem).join(' '); if (!P.has(k)) P.set(k, new Set()); P.get(k).add(tag); } }
  const by = new Map(), words = new Set(); for (const [k, tags] of P) { const s = k.split(' '); s.forEach(x => words.add(x)); if (!by.has(s[0])) by.set(s[0], []); by.get(s[0]).push([s, [...tags]]); } for (const l of by.values()) l.sort((a, b) => b[0].length - a[0].length);
  return { by, words };
}
export const LEXWORDS = () => new Set(RAW.match(/[a-z]+/g));

/** Turns of phrase that a list of words cannot catch: [pattern on the plain words, tags]. "!x" takes the other deeds in it away. */
export const IDIOMS = [
  [/\b(?:bread|grain|fish|flour|food|ale|cloth|goods|nothing|anything|rope|timber|wood|coins?|money|gold|cargo|loaf|loaves|sacks?|things?) (?:\w+ ){0,4}?(?:leave|leaves|leaving) (?:the |this )?(?:town|island|harbour)\b/, 'a:export !'],
  [/\b(?:rats?|mice|goose|geese|hens?|chickens?|cats?|dogs?|pigs?|gulls?|ducks?|goats?|horses?|animals?|pets?) (?:are|is|be) (?:\w+ ){0,2}?(?:banned|forbidden|illegal|allowed|permitted|prohibited|outlawed|welcome)\b/, 'a:own'],
  [/\bonly if (?:\w+ ){1,6}(?:tells?|registers?|asks?|signs?|names?|permit|permission|leave|consent)\b|\b(?:registered|written down|recorded|counted|entered in(?:to)? the|on the list|numbered)\b/, 'm:licence'], [/\b(?:boss|bosses|employers?|masters?) (?:must |has to |have to |should |shall |will )?pays?\b/, 'a:pay !'],
  [/\bput (?:\w+ ){0,3}(?:prices?|rents?) (?:of (?:\w+ ){1,2})?(?:up|higher)\b|\bprices? (?:of \w+ )?up\b/, 'a:raise !'], [/\b(?:display|show|write|post|hang|put)(?:ed)?(?: up)? (?:\w+ ){0,2}prices?(?! up| of \w+ up)\b/, 'a:show !'], [/\b(?:rents?|house) .*\b(?:exceed|more than|above|over)\b/, 'a:rent'],
  [/\b(?:served|sold|given|poured) (?:no )?more than\b|\bcut off\b/, 'a:buy a:drink !'], [/\b(?:not|cannot|never) (?:\w+ )?take (?:\w+ )?(?:presents?|gifts?|bribes?|free)\b/, 'a:accept !'], [/\breturn(?:ed)? .*\b(?:borrow\w*|lent|loan)\b|\bborrow\w* .*\b(?:give|return|bring|gives|returns)\b(?: it)?(?: back)?/, 'a:return !'],
  [/\b(?:walk|see|seen|take|carry|escort|bring|help)s? (?:\w+ ){1,4}?(?:safely )?(?:home|back to)\b/, 'a:help !'], [/\b(?:help|helps) (?:to )?(?:rebuild|put out)\b(?: \w+)?/, 'a:help !'], [/\blooks? (?:for|after)\b|\bis lost everybody\b/, 'a:help'],
  [/\b(?:in bed|bedtime|go to sleep|be asleep)\b/, 'a:sleep !'], [/\b(?:true|full|proper|correct|honest|false|short|wrong) (?:yard|weights?|measures?|pint|loaf|loaves|scales?)\b/, 'a:cheat !'], [/\bwater(?:s|ed)?(?: down)? (?:\w+ )?(?:ale|beer|wine|milk|drinks?)\b/, 'a:cheat !'],
  [/\b(?:paid|pay|pays|payable|settled) (?:only )?in (?!full|time|advance|the|any|public|return)(?=\w)/, 'm:inkind'], [/\bnot in (?=ale|bread|fish|beer|goods|food)/, 'm:inkind'],
  [/\b(?:say|give|state|tell)s? (?:his|her|their|your) names?\b|\b(?:tell|report to|declared? to|inform) (?:the |a |my )?(?:guards?|magistrate|court\w*|constables?)\b/, 'a:report'],
  [/\b(?:must|should|have to|has to|got to) (?:first )?ask\b|\bask (?:first|permission|me|the \w+ first)\b|\bon application\b|\bin advance\b|\b(?:with|without|get) (?:my|the|written|official|a|prior) (?:\w+ )?(?:leave|consent|say so|signature|paper|stamp)\b|\bsigned (?:by|at)\b|\bapply (?:to|for)\b/, 'm:licence'],
  [/\beats? last\b|\b(?:served|paid|fed|go|goes|hired|eat|eats) first\b|\bfront of the (?:queue|line)\b|\bdo(?:es)? not (?:have to |need to )?queue\b/, 'm:first a:buy'],
  [/\bkept (?:in|inside|indoors|shut|penned|on|off|out)\b|\bkeep (?:\w+ ){0,3}(?:in|inside|off|out of|on) (?:the|your|their|a)\b|\bown (?:yard|garden|field|pen|land)\b/, 'a:release'], [/\b(?:free to|allowed to) roam\b/, 'a:release'],
  [/\bpay(?:s|ing)? (?:\w+ ){0,3}(?:workers?|staff|people|labourers?|wages?|men|dockers?|bakers?|employees)\b|\b(?:workers?|labourers?|dockers?|people|staff|employees|everyone|sailors?|guards?) (?:must |should |shall |will )?(?:be |get |gets |is |are )?paid\b/, 'a:pay'],
  [/\b(?:be|is|are|get|gets|being|was) fired\b/, 'm:dismiss a:dismiss'], [/\b(?:have|has|with|got|those|people|anyone) no (?:work|jobs?)\b/, 'w:unemployed'], [/\b(?:rents?|prices?) (?:must |may |can |should |shall |will |is |are |be )*(?:not |never |to )*(?:go(?:es)?|going|be|put|raised|rise|increased?|stay|frozen|freeze)\b/, 'a:raise'],
  [/\b(?:do not|does not|never|not) (?:\w+ ){0,3}more than (?:once|1 time|twice)\b/, 'm:max'], [/\b(?:home|indoors|inside) (?:by|before|at)\b|\bnot (?:be |go )?(?:out|outside)\b|\bstays? (?:home|in|inside|indoors)\b/, 'a:leave p:home'],
  [/\b(?:take|takes|taking) (?:a |the |any )?(?:bribes?|presents?|gifts?|money|bung|coins?)\b/, 'a:accept !'], [/\btake (?:a )?turns?\b/, 'm:must'], [/\b(?:no|ban|stop|end|without) (?:\w+ )?evictions?\b/, 'a:evict'], [/\b(?!.*\brubbish)(?:turn|turned|cast|throw|thrown|put|kick|kicked|chuck|boot|booted|chucked) (?:\w+ ){0,3}?out(?: of (?:his|her|their|the|a) (?:homes?|houses?|doors?)| of doors)?\b/, 'a:evict !'],
  [/\b(?:work|works|worked|working) (?:for|off)\b.*\bfree\b/, 'm:labour'], [/\b(?:play|playing|sing|singing)\b/, 'a:music'], [/\bfor every (?:\w+ ){0,2}(?:rat|goose|gull|mouse)|\b(?:per|a|each) (?:dead )?(?:rat|mouse)\b/, 'm:reward'], [/\bbring (?:me |us |in )?(?:\w+ ){0,3}(?:rats?|gee?ose|gulls?|weapons?|buckets?)\b/, 'a:surrender'],
  [/\b(?:clean|sweep|swept|scrub|tidy) (?:\w+ ){0,3}(?:streets?|roads?|docks|square|market|house|steps?|gutters?)\b/, 'a:clean'], [/\b(?:clear|pick) (?:\w+ ){0,3}up\b/, 'a:clean'], [/\bcurfew\b/, 'a:leave p:home !'],
];
