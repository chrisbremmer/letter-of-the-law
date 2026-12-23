// Words the reader knows, and the rewrites that bring slang, archaic and broken English to one plain spelling.
const W = {
  obj: { bread: 'bread loaf loaves bun buns baguette pastry pastries cake pie roll', flour: 'flour', grain: 'grain wheat corn barley oats rye crop crops', fish: 'fish fishes herring cod mackerel seafood crab oyster eel', meat: 'meat beef pork sausage bacon ham mutton', ale: 'ale ales beer alcohol booze cider lager liquor mead pint', wine: 'wine rum spirits brandy whisky whiskey gin grog', food: 'food meal meals supper dinner provisions egg eggs feast vegetables fruit', milk: 'milk butter cream', cheese: 'cheese', salt: 'salt spice', wood: 'wood timber firewood log logs planks lumber', stone: 'stone stones brick bricks', cloth: 'cloth fabric wool linen silk clothes coat coats blanket blankets', rope: 'rope ropes', tool: 'tool tools hammer', candle: 'candle candles', medicine: 'medicine medicines remedy remedies cure tonic', rat: 'rat rats mouse mice vermin rodent rodents', cat: 'cat cats kitten kittens', dog: 'dog dogs hound hounds puppy puppies', gull: 'gull gulls seagull seagulls', pig: 'pig pigs hog swine', chicken: 'chicken chickens hen hens rooster roosters cockerel poultry', goat: 'goat goats sheep', horse: 'horse horses donkey donkeys mule pony', animal: 'animal animals pet pets beast beasts livestock', boat: 'boat boats ship ships vessel vessels dinghy', house: 'house houses dwelling dwellings cottage cottages', shop: 'shop shops stall stalls business businesses', weapon: 'weapon weapons sword swords knife knives dagger pistol gun guns axe blade blades', bell: 'bell bells', hat: 'hat hats cap_on bonnet', net: 'net nets', rubbish: 'rubbish garbage trash litter waste slops guts filth muck', goods: 'goods stuff things wares cargo products merchandise everything', luxury: 'luxury luxuries jewellery jewelry perfume gold', coin: 'coin coins money cash', land: 'land field fields', lamp: 'lamp lamps lantern lanterns', well: 'wells' },
  who: { baker: 'baker bakers', fisher: 'fisher fishers fisherman fishermen fishmonger fishmongers fisherfolk', merchant: 'merchant merchants trader traders tradesman', tavernkeeper: 'publican publicans innkeeper innkeepers tavernkeeper barkeep barman bartender landlady', landlord: 'landlord landlords', tenant: 'tenant tenants renter renters', guard: 'guard guards watchman watchmen constable', farmer: 'farmer farmers', sailor: 'sailor sailors seaman seamen crew captain captains', miller: 'miller millers', carpenter: 'carpenter carpenters', smith: 'smith smiths blacksmith', priest: 'priest priests clergy vicar parson', musician: 'musician musicians fiddler bard', physician: 'physician doctor doctors healer', teacher: 'teacher teachers', butcher: 'butcher butchers', beggar: 'beggar beggars', child: 'child children kid kids youngster youngsters minor minors boy boys girl girls', adult: 'adult adults grownup grownups', elder: 'elder elders elderly pensioner pensioners', visitor: 'visitor visitors stranger strangers foreigner foreigners outsider outsiders tourist tourists foreign', rich: 'rich wealthy richest', poor: 'poor needy hungry starving penniless poorest homeless', unemployed: 'unemployed jobless', worker: 'worker workers labourer labourers laborer laborers employee employees staff servant servants', parent: 'parent parents dad dads mum mums mother mothers father fathers', single: 'bachelor bachelors unmarried', married: 'married couple couples', newcomer: 'newcomer newcomers', shopkeeper: 'shopkeeper shopkeepers seller sellers stallholder vendor vendors', employer: 'employer employers boss bosses master masters', magistrate: 'magistrate', widow: 'widow widows', smuggler: 'smuggler smugglers', thief: 'thief thieves robber robbers', household: 'household households family families', everyone: 'everyone everybody people residents resident citizen citizens townsfolk persons person folk villagers inhabitants' },
  at: { market: 'market marketplace', tavern: 'tavern taverns pub pubs inn bar alehouse', granary: 'granary barn', courthouse: 'courthouse court', docks: 'dock docks quay quayside pier wharf dockside', church: 'church chapel', school: 'school lessons class', bakery: 'bakery bakeries', square: 'square', street: 'street streets road roads alley alleys', harbour: 'harbour harbor port sea', beach: 'beach shore', hill: 'hill hills', home: 'home homes indoors inside', mill: 'mill mills', lighthouse: 'lighthouse', town: 'town village' },
  act: { sell: 'sell sold sale sells selling vend trade trading price prices priced cost costs charge charges charged', buy: 'buy buys buying bought purchase', make: 'bake bakes baking baked brew brewing grow growing produce make makes making grind', own: 'use uses using own owns owning keep keeps keeping kept possess have has having hold holds holding', breed: 'breed breeding bred', kill: 'kill kills killing killed slay slain slaughter hunt catch catches catching caught dead', hoard: 'hoard hoards hoarding hoarded stockpile stockpiling', import: 'import imports importing imported', export: 'export exports exporting exported', carry: 'carry carries carrying bring brings bringing', wear: 'wear wears wearing worn', dump: 'dump dumps dumping dumped throw throws throwing thrown litter littering toss', steal: 'steal steals stealing stole stolen theft thefts rob robbing robbery', give: 'give gives giving given donate share hand', build: 'build builds building construct', repair: 'repair repairs repairing mend mending fix fixing', clean: 'clean cleans cleaning sweep sweeps sweeping tidy scrub scrubbing wash', rent: 'rent rents renting', feed: 'feed feeds feeding fed', fish: 'fishing', work: 'work works working labour laboring toil job jobs employed', open: 'open opens opening opened close closes closed closing shut shuts', noise: 'noise noises noisy loud loudly shout shouts shouting yell yelling racket din', drink: 'drink drinks drinking drunk drunken drunkenness', gamble: 'gamble gambles gambling bet betting dice cards wager', gather: 'gather gathers gathering crowd crowds assemble assembly', enter: 'enter enters entering entry visit visiting', leave: 'leave leaves leaving depart departs', loiter: 'loiter loitering linger tarry', beg: 'beg begging', marry: 'marry marrying marriage wed wedding weddings', fight: 'fight fights fighting brawl brawls brawling duel duels dueling punch hitting hit', evict: 'evict evicts evicting evicted eviction evictions', lend: 'lend lends lending loan loans interest', borrow: 'borrow borrows borrowing', hire: 'hire hires hiring hired wage wages salary salaries', fire: 'dismiss sack sacked', music: 'music sing sings singing song songs dance dancing fiddle', insult: 'insult insults insulting swear swears swearing curse cursing', gossip: 'gossip gossiping gossips', sleep: 'sleep sleeps sleeping asleep bed bedtime', light: 'light lights lighting lit fires flame flames burn burning', report: 'report reports reporting declare', attend: 'attend attends attending', teach: 'teach teaching', smuggle: 'smuggle smuggles smuggling smuggled contraband', earn: 'earn earns earning earnings income profits', pray: 'pray praying prayer', petition: 'petition petitions', moor: 'moor moors mooring docking', inherit: 'inherit inheritance inheritances' },
  cue: { NEG: 'no not nobody never none ban bans banned forbid forbidden forbids illegal unlawful prohibit prohibited prohibits outlaw outlawed stop offence crime neither nor abolish abolished end', MUST: 'must shall should need needs required require requires compulsory obligatory mandatory', MAY: 'may can allowed permitted permit allow', ONLY: 'only solely', TAX: 'tax taxes taxed levy levied duty duties tariff toll tithe tribute', FEE: 'fee', BOUNTY: 'bounty bounties reward rewarded prize', RATION: 'ration rationed rations rationing', LIC: 'licence licences license licenses licensed permits', GET: 'get gets receive receives entitled', PAY: 'pay pays paid paying owe owes', SUB: 'subsidise subsidize subsidised subsidy pension benefit grant', FREE: 'free', MAX: 'most maximum max limit limited cap capped exceed exceeds exceeding', MIN: 'least minimum min', OVER: 'more over above beyond higher longer larger bigger greater anything excess extra', UNDER: 'less under below fewer lower cheaper', EACH: 'each every per', TREASURY: 'treasury purse', FINE: 'fine fined' },
  // Things people write laws about that the town has no way to enforce. A law about one of these should usually be declined.
  odd: { rel: 'double doubled triple twice thrice increase increased raise raised raises rise rises rising reduce reduced lower cheaper higher expensive usual normal half-price same equal equally fair fairly reasonable reasonably profit profits compete efficient monopoly monopolies inflation demand supply rate average freeze frozen yesterday anymore', thing: 'goose geese duck ducks bucket buckets water roof roofs chimney chimneys door doors window windows sign signs paint painted tree trees flower flowers garden gardens plant baby babies toy sweets sugar tea coffee smoke cart carts wheel book books letter letters receipt ledger ribbon wall walls fence gate bridge key keys furniture bench grave coffin leash collar pen weights scales chalk sawdust barrels lid lids name names map flag statue shoe shoes boots feet hair beard moustache nose hands teeth ghost ghosts dragon dragons witch witches mermaid pirate pirates king queen crown wizard magic', act: 'die dies died death dying dead_person sick ill illness lie lies lying cheat cheats cheating truth honest honestly promise love loves hate happy sad smile laugh cry kiss hug like think thinks believe dream feel polite kind nice excellent apologise apologize sorry bow kneel salute walk run jump swim climb play queue wait vote elect obey repeal repealed cancel cancelled void null repealing check search inspect inspected searched measure count counted display post publish show announce explain agree conspire mix cheat poison swap bribe bribes bribery protect defend rescue help helps save weird behave responsible guilty innocent grow_old old age_well remember forget know ask argue talk speak speaks say says tell tells listen read write sign draw paint', nature: 'rain sun moon tide tides weather wind time hours_longer world god heaven justice crime crimes poverty scarcity rational rationally supply correct will soul heart' }
};
export const T = {};                                                     // word -> [[type, value], ...]
for (const type in W) for (const v in W[type]) for (const w of W[type][v].split(' ')) (T[w] ??= []).push([type, v]);
export const FLAV = new Set(`the a an of to and or in on at is are be been being was were it its this that these those by for with from as his her their your my our you they he she we i me him them us who whom whose which what whoever whomever whosoever whomsoever anyone anybody someone somebody one ones any all some both either another other others such so too also very just really quite even ever always forever still then than there here now hence henceforth hereby thereof therein whatsoever hereafter forthwith unto upon into onto within out up down off about around near along during until till while whilst when if unless except save but because since before after between through across against without
please kindly simple simply lol ok okay oh hey hello dear sir good loyal great noble humble solemn decree decreed command commanded declare declared order orders ordered pronounce rule law laws lawful enacted proclaim proclaimed verily whereas therefore thus let hear ye thou thy thee thine do does did done doing would could might will wish want wants like_to going go goes come comes put take takes taken place person man woman men women lord lady mr magistrate magistrates office hearing public private sight purposes whole entire full total own_self himself herself themselves itself yourself myself everywhere anywhere nowhere somewhere outside day days week weeks month months year years hour night nights time times morning evening afternoon today tomorrow once again back per each every number amount kind sort type way part piece pieces sack sacks barrel barrels mug mugs bottle bottles bundle bundles portion portions cup cups basket baskets bag bags crate crates keg pound pounds tankard bolt silver penny coins aboard found caught guilty given made make allowed much many more less few little lot lots enough first next last new old big small large long short high low idea means mean everybody serious period exception exceptions reason matter question thing anything something nothing everything well yes not no only same sake`.trim().split(/\s+/));

const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, eighteen: 18, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, dozen: 12 };
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
const SL = Object.fromEntries(`u=you|ur=your|r=are|n=and|ppl=people|peeps=people|peoples=people|persons=people|every1=everyone|any1=anyone|some1=someone|no1=nobody|evry=every|evrybody=everybody|nite=night|nites=nights|2nite=tonight|b4=before|thru=through|tho=though|cuz=because|coz=because|cos=because|bc=because|xcept=except|gotta=must|gonna=will|wanna=want|dont=do not|doesnt=does not|didnt=did not|cant=can not|cannot=can not|wont=will not|isnt=is not|arent=are not|aint=is not|shant=shall not|shouldnt=should not|mustnt=must not|havent=have not|thats=that is|theres=there is|theyre=they are|youre=you are|im=i am|ive=i have|whos=who is|smth=something|hrs=hours|hr=hour|mins=minutes|wk=week|wks=weeks|loafs=loaves|forbiden=forbidden|prohibit=prohibited|doth=does|hath=has|art=are|shalt=shall|thou=you|ye=you|thy=your|thee=you|tis=it is|twas=it was|oer=over|ere=before|unto=to|upon=on|whilst=while|amongst=among|whosoever=whoever|whomsoever=whoever|whomever=whoever|nay=no|morn=morning|morrow=tomorrow|eve=evening|sundown=sunset|sunup=sunrise|daybreak=dawn|nightfall=dusk|twilight=dusk|lunchtime=noon|midday=noon|lunch=noon|labor=labour|neighbor=neighbour|jewelery=jewellery|license=licence|licensed=licence|licenses=licence|permits=licence|recieve=receive|allways=always|childrens=children|tradesmen=merchants|dockers=worker docks|docker=worker docks|dockworkers=worker docks|stevedores=worker docks|barrell=barrel|goose=goose|imprisoned=jail|imprisonment=jail|prison=jail|gaol=jail|jailed=jail|dungeon=jail|cell=jail|cells=jail|cellar=jail|chains=jail|lockup=jail|gutted=gutted|tradeable=tradable|snitches=reports|snitch=report|informs=reports|inform=report|nobodys=nobody|everyones=everyone|1s=ones|eachother=each other|pls=please|incase=in case|actualy=actually|enuf=enough|nxt=next|idk=|lol=|thats=that is|geese=geese|4ever=forever|24/7=always|aint=is not|yall=you all|yer=your|em=them|outta=out of|kinda=|sorta=|tmrw=tomorrow|tomoz=tomorrow|everybodys=everybody|sum=some|wat=what|wen=when|wiv=with|da=the|dat=that|dis=this|bloke=man|blokes=men|lads=people|folks=people|grub=food|booze=ale|brekkie=food|sabbath=sunday|sabbaths=sunday`.split('|').map(x => x.split('=')));
const known = w => T[w] || FLAV.has(w) || SL[w] || w in NUM || w in ORD;

// Rewrites of whole phrases, tried in order. Left side is matched on lower-case text; [w] stands for up to three plain words.
const IDIOM = `
\\bno (?:one|body)\\b=nobody
\\b(?:every|each) (?:one|body|person|man woman and child|resident|citizen|soul)\\b(?! of)=everyone
\\bany (?:one|body|person|man|soul|resident|citizen)\\b=anyone
\\bno (?:person|man woman or child|man|soul|citizen|resident|people)\\b(?! may keep)=nobody
\\bnobody ?,? woman ,?(?:and|or) child\\b=nobody
\\b(?:all|every) (?:the )?(?:people|persons|residents|citizens|townsfolk|subjects|men and women)\\b(?! who| which| with)=everyone
\\bold (?:people|folk|folks|men|women)\\b=elders
\\b(?:grown[ -]?ups?|(?:able bodied )?(?:man and woman|men and women)|able bodied (?:adult|person|people|men))\\b=adult
\\b(?:little ones|young (?:people|ones|folk)|toddlers?|babes?)\\b=children
\\b(?:people|anyone|those|man|men|person|someone|family|families) (?:who (?:is|are|have|has) |with(?:out)? |in )(?:no |any )?(?:work|jobs?|need|house|home|food)\\b=poor
\\bwithout (?:work|a job)\\b=unemployed
\\b(?:those|people|folk|persons?) who (?:possess|have|has|own) (?:much|a lot|plenty|the most)\\b=rich
\\b(?:those|people|folk|persons?) who (?:possess|have|has|own) (?:little|nothing|less|least)\\b=poor
\\b(?:the )?(?:town|night|city) (?:watch|guards?)\\b=guards
\\bcloth merchants?\\b=merchants
\\bfishing boats?\\b=fisher boat
\\b(?:from|between) [\\w ]*?hours? of\\b=between
\\bby order of (?:the )?[\\w ]{0,20}?(?:magistrate|court|crown|king|town|mayor)\\b=
\\b(?:by the powers vested in me|by royal prerogative)(?: by the crown)?\\b=
^[\\w ,!]{0,90}?\\b(?:decrees?|command|declare|proclaim|pronounce|enacted|enact|resolved|order|rule|known|known throughout[\\w ]{0,20}|law) that\\b=
^[\\w ,!]{0,40}?\\b(?:hereby|solemnly) (?:decree|command|declare|proclaim|pronounce|order|rule)\\b=
^[\\w ,]{0,70}\\bhear me\\b[ :,]*=
^(?: ?hear (?:ye|you|me)[ ,!:]*)+=
^ ?(?:from this day (?:forth|on|forward)|henceforth|be it enacted|verily|let it be so)[ ,:]*=
\\bit (?:shall be|is|will be) (?:an offence|a crime|illegal|forbidden|unlawful|against the law|prohibited)(?: for)?\\b=forbidden
\\b(?:is|are|be|it is) (?:not (?:to be )?(?:allowed|permitted)|against the law|a crime|not ok(?:ay)?)\\b=forbidden
\\b(?:not|never) (?:be )?(?:allowed|permitted|ok|okay)\\b=forbidden
\\bis (?:compulsory|mandatory|obligatory|required|a must)\\b=must
\\b(?:has|have|had|got|ought|obliged|supposed|bound|required)(?: got)? to\\b(?! have)=must
\\bdo not must\\b=exempt
\\b(?:is|are) to (?=be |have |\\w+ )=must 
\\b(?:is |are )?(?:off limits?|out of bounds|closed to (?:all|everyone|the public))\\b=forbidden enter
\\bbring me\\b=must give me
\\b(\\d+) drinks\\b=$1 ale
\\b(?:be |are |is |stay |stays |remain |get |gets )?(?:kept|locked|lock|keep|shut|stay|remain|locked away|penned|tied up|put away) ?(?:in|inside|indoors|up|away)(?= (?:at|after|by|from|during|when|between|every|each)\\b)=kept_in
\\b(?:rat )?(?:traps?|poison)\\b(?= .*granary)=must kill rat
\\bbrought before (?:me|the \\w+)(?: in)?\\b=
\\ballowed (?:everywhere|anywhere)\\b,? but not=forbidden
\\b(?:they|he|she|you|it|people) makes?(?= *(?:$|,|\\.|and))=they earn
\\b(?:be |is |are )?held (?=on|WHEN|every|each|only|at)=open 
\\bgive (\\d+ hours?(?: (?:a|each|every|per) \\w+)?) (?:to|for) (?=\\w+ing)=must $1 
\\boutside (?:of )?the (tavern|market|docks|harbour|square|church)\\b=except in the $1
\\bonly (?:in|inside|at) the (\\w+) is (?:ok|okay|fine|allowed|permitted)\\b=except in the $1
\\b(?:be |must |have to )*(?:come|get|be|go|bring) back\\b=return
\\bbe return\\b=return
\\b(?:be )?put on (?=the \\w+)=be kept on 
\\b(?:belongs?|goes) in (?=the \\w+)=must be kept in 
\\bguards (must |shall |should )?walk (?:in|on|along|around|about|round|up and down) =guards $1 work at 
\\bset (?:a )?foot (?:up)?on\\b=enter
\\bshall pass\\b=enter
\\b(?:go|goes|come|going|coming|walk|step|gets?|allowed|let) (?:in|into|inside)\\b=enter
\\b(?:go|goes|going|allowed|be) (?:near|by)(?= the)=enter
\\b(?:go|goes|going) to (?=the (?:tavern|docks|hill|mill|granary|harbour|beach|church)|(?:tavern|docks))=enter 
\\bmust enter (?=the market|market)=must attend 
\\b(?:turned?|turn|kick(?:ed)?|throw|thrown|cast|chuck(?:ed)?|put|force[sd]?) (?!.{0,20}\\btown\\b)[\\w ]{0,28}?\\bout(?: of (?:his |her |their |a |the )?(?:home|house|houses|homes|doors)| in|(?= when| during|$))=evict WHENIN
\\bput (?:your|the|all|their|out)? ?(?:candles?|lights?|lamps?|lanterns?|fires?) out|put out (?:your |the |all |their )?(?:candles?|lights?|lamps?|lanterns?|fires?)\\b=not light candle
\\b(?:naked|open)? ?(?:flames?|fires)\\b=light
\\bno fires?\\b=no light
\\b(?:a|the|light(?:s|ing)?|make|have|any) fire\\b=light
\\b(?:in case of|against|of) (?:the peril of )?fire\\b=
\\b(?:make|making|made) (?:any |a |loud |too much |much )*noise\\b=noise
\\b(?:silence|quiet(?: time)?|hush|be quiet|keep quiet|keep it down)\\b=forbidden noise
\\bplays? (?:any |the |a )?(?:music|instruments?|fiddle|drums?|bagpipes?)\\b=music
\\bcurfew\\b(?! bell)=forbidden outside
\\b(?:must |shall |should )?(?:be |stay |stays |remain |return |go |come |get |gets |get back )?(?:at )?(?:home|indoors|inside) (?=by|after|before|at (?:night|dusk|sunset|\\d)|during|when|from|between|until|WHEN)=forbidden outside 
\\bstays? (?:at )?(?:home|indoors|inside)\\b=forbidden outside
\\b(?:go|be|goes|allowed|stay|walk|come|wander|let)? ?(?:outside|outdoors|out of doors|out (?=after|at|past|by|late|when|in the (?:street|dark|evening|rain|snow|storm|fog))|leave (?:the |their |his |your )?(?:house|home))\\b(?! of| the| houses?)=outside 
\\boutside (?:the )?(?:houses|homes|people)\\b=in the street
\\b(?:roam|wander|run loose|run free|be loose|stray|graze)(?:s|ing|ed)?\\b=roam
\\b(?:finish|knock off|stop) work\\b=not work
\\bgets? (?=\\w+day off)=not work on 
\\bis a day off\\b=not work
\\b(?:day off|holiday|rest day)\\b=not work
\\b(?:right to|must|can|may) rest\\b=not work
\\bdown (?:their |your |his )?tools\\b=not work
\\b(?:patrol|guard|watch|stand guard|keep watch|walk|walk in)(?:s|ing)? (?:at |on |over |in )?(?=(?:the |it))=work at 
\\bwork at (?=the (?:little|children|drunk))=walk 
\\b(?:,? (?:as|while|when) they (?:work|do)|by (?:land|sea)(?: (?:or|and|nor) (?:by )?(?:land|sea))?)\\b=
\\b(?:do|doing) (?:there|their|his|your) jobs?\\b=work
\\b(?:while |when )?(?:on duty|on the job|at work)\\b=DUTY
\\bclear(?:s|ing)? up\\b=clean
\\bbake? (?:their|the) \\b=bake
\\bbring back\\b=return
\\bdrop(?:s|ping)? (?:rubbish|litter|trash)\\b=dump rubbish
\\blitter(?:ing)?\\b(?! in| on)=dump rubbish
\\bmay be sold only to\\b=may be sold only to
\\b(?:be|is|are|get|gets) served\\b=buy
\\b(?:serve|serves|served|serving|pour|poured|give more ale)\\b=sell
\\b(?:nice|kind|polite|excellent) to (?:each ?other|one another|people|everyone|others)\\b=not insult
\\b(?:rude|mean|cruel|unkind) to\\b=insult
\\bspeaks? ill of\\b=insult
\\b(?:hitting|punching|kicking|striking)\\b=fight
\\bmake war (?:on|against)\\b=kill
\\bgrind(?:s|ing)?(?: grain| flour| corn| wheat)?\\b=make flour
\\b(?:go|goes) without a light\\b=need wood
\\b(?:get|got|too) (?:drunk|intoxicated)\\b=drink
\\b(?:paid work|employ|employs|employing|recruit)\\b=hire
\\b(?:pay|pays|paid|paying) (?:their|your|his|the|its|all)? ?(?:workers?|labourers?|staff|employees)\\b=hire
\\b(?:pay|wage|salary) (?:is|must be|of)\\b=wages
\\b(?:is|are|be|being|get|gets) paid (?=less|more|at least|under|below|over|no)=wages 
\\bnobody (?:is |may be |shall be |can be )?paid\\b=nobody wages
\\bpay (?=(?:no |not )?(?:less|under|below|at least) )=wages 
\\b(?:let|lease|leased)(?= (?:a |their |his |the )?(?:house|shop|room))=rent
\\b(?:barrels? of |mugs? of |pints? of |tankards? of |loa(?:f|ves) of |sacks? of |bags? of |bundles? of |bottles? of |cups? of |baskets? of |portions? of |crates? of |bolts? of |wheels? of |pounds? of |pieces? of )=UNITOF 
\\b(?:at no (?:charge|cost)|free of charge|for free|for nothing|given away|gratis)\\b=free
\\b(?:outside|out of|leave|leaves) (?:of )?(?:the )?(?:town|island|harbour town|village)\\b=out of town
\\b(?:sold|sell|sells|sent|send|ship|shipped) (?:[\\w ]{0,12})?(?:abroad|out of town|overseas|away)\\b=export
\\b(?:abroad|overseas)\\b=export
\\bbrought in(?: by boat)?\\b=import
\\b(?:hide|hides|hiding|stash|stashes|stashing) (?=(?:the )?(?:food|bread|grain|cloth|goods|flour|fish))=hoard 
\\bbuy(?:s)? up\\b=hoard
\\bfish(?:es|ed|ing)? (?=(?:in|at|on|off|from) )(?<!the fish )(?<!of fish )(?<!no fish )(?<!sell fish )=fishing 
\\b(?:to|not|may|can|shall|must|nobody|goes?) fish\\b=fishing
\\bcast (?:his|their|a|any|your) nets?\\b=fishing
\\b(?:shouts?|yells?|bellow) (?:at|in|on)\\b=noise in
\\bcatch(?:es)? (?:any |a |more than |up to )?(\\d+) (?:fish|herring|cod)\\b=fishing $1 fish
\\bland(?:s)? (?=\\d+ fish)=fishing 
\\b(?:swear|curse) at\\b=insult
\\b(?:hand|hands) out\\b=give
\\bget rid of\\b=kill
\\b(?:must die|exterminate|be slain|be killed|be hunted|be destroyed)\\b=must kill
\\b(?:cats?|dogs?) (?=must hunt)=
\\bbear arms\\b=carry weapon
\\bin (?:court)\\b=at courthouse
`.trim().split('\n').map(l => { const i = l.lastIndexOf('='); return [new RegExp(l.slice(0, i), 'g'), l.slice(i + 1).replace('UNITOF ', '§ ').replace('WHENIN', '')]; });

const UNITS = 'loaf|loaves|sacks?|barrels?|mugs?|bottles?|bundles?|portions?|cups?|baskets?|pieces?|items?|pounds?|crates?|kegs?|pints?|bags?|tankards?|bolts?|jars?|wheels?|§';
export const UNITRE = new RegExp(`^(?:${UNITS})$`);
export const UNITSRC = UNITS;

const FUZZ = Object.keys(T).filter(w => w.length > 4);
const LEAVE = new Set(`bearer border breed bride burned cable cater clock corner cower crow curt desert diner drill drinker driver fanner floor forest former founder guild hander hoarse labor lather lender liver loiterer manner marker marry master matter merry miner mister mother order other owner pander parent planter prince prior quart quiet quite rather reaper route sailer sealer season sheer shore short shout sight sober sport stare store stores stored story strand strict stead steam stray table taper their these thing those three tight trail trial trice triple under wander water weather whether where which while whole whose winter wither within wonder worth women wedded breath breathe brood bride broad bored board court count county gravel paint point print sweet swept steep spoil spell quota quote`.split(' '));
function near(w) {                                                        // a doubled or dropped letter, two swapped, or one wrong vowel
  if (w.length < 5 || LEAVE.has(w)) return null; const V = /[aeiouy]/;
  for (const k of FUZZ) { if (Math.abs(k.length - w.length) > 1 || k[0] !== w[0]) continue;
    let i = 0; while (i < w.length && w[i] === k[i]) i++;
    const a = w.slice(i), b = k.slice(i);
    if (a.slice(1) === b && (a[0] === w[i - 1] || k.length > 6) || a === b.slice(1) && (b[0] === k[i - 1] || k.length > 5 || V.test(b[0]) && k.length > 5) || a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2) || a.slice(1) === b.slice(1) && V.test(a[0] ?? '') && V.test(b[0] ?? '') && k.length > 5) return k; }
  return null;
}
const MEMO = new Map();
export function spell(w) { let r = MEMO.get(w); if (r === undefined) { if (MEMO.size > 5000) MEMO.clear(); MEMO.set(w, r = spell1(w)); } return r; }
function spell1(w) {
  if (known(w) || /\d/.test(w)) return w;
  for (const [re, to] of [[/eth$/, ''], [/eth$/, 'e'], [/s$/, ''], [/es$/, ''], [/ed$/, ''], [/ed$/, 'e'], [/ing$/, ''], [/ing$/, 'e'], [/est$/, ''], [/d$/, '']]) if (re.test(w)) { const b = w.replace(re, to); if (b.length > 2 && T[b]) return b; }
  return near(w) ?? w;
}
export function normalise(t) {
  t = ` ${String(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/[“”"*_]/g, ' ')} `;
  t = t.replace(/'(?:re|ve|ll|m)\b/g, m => ({ "'re": ' are', "'ve": ' have', "'ll": ' will', "'m": ' am' })[m]).replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/\b(it|that|there|who|he|she)'s\b/g, '$1 is').replace(/'s\b|s'(?= )/g, m => m === "s'" ? 's' : '').replace(/'/g, '');
  t = t.replace(/\b[a-z0-9]+\b/g, w => Object.hasOwn(SL, w) ? SL[w] : w);
  t = t.replace(/\b(two|three|four|five|six|ten|twelve)pence\b/g, '$1 coins').replace(/\b(?:silver |gold |copper )?(?:penny|pennies|pence|crowns?|gold pieces?|shillings?|silvers?|coppers?|quid|bucks)\b(?! purse)/g, 'coins').replace(/\b(?:silver|gold|copper) coin/g, 'coin').replace(/\b(a|an|one) coins?\b/g, '1 coin').replace(/\b(\d+) ?c\b/g, '$1 coins');
  t = t.replace(/\bone (tenth|fifth|quarter|third|half|twentieth)\b/g, 'a $1').replace(/\b(\w+) (?:coins? |fish |items? |\w+ )?(?:in|out of|of|from) (?:each|every) (?:batch of )?(ten|10|five|5|four|4|twenty|20|two|2|hundred|100)\b/g, (m, a, b) => { const x = NUM[a] ?? +a, y = NUM[b] ?? +b; return x > 0 && y >= x ? `${/fish/.test(m) ? 'fish ' : ''}${Math.round(100 * x / y)} percent` : m; })
    .replace(/\b(?:a|the) (?:second|third|fourth|fifth|tenth) (?=time|offence|day|ale|one)/g, ' again ').replace(/\bhalf past\b/g, '').replace(/\bhalf (?:of )?(?=price|off|the|of|there|their|his|a |its|as)|\b(?:a )?half (?=price)/g, '50 percent ').replace(/\ba (tenth|fifth|quarter|third|twentieth) (?:part )?(?:of|off)?\b/g, (_, x) => ({ tenth: 10, fifth: 20, quarter: 25, third: 33, twentieth: 5 })[x] + ' percent of ')
    .replace(/(\d)\s*%/g, '$1 percent').replace(/\bper cent\b/g, 'percent');
  t = t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[- ](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => NUM[a] + NUM[b]).replace(/\ba (dozen|hundred)\b/g, (_, a) => NUM[a]).replace(/\ba couple(?: of)?\b/g, '2').replace(/\b(\w+) hundred\b/g, (m, a) => a in NUM ? NUM[a] * 100 : m).replace(/\bthousand\b/g, '1000');
  t = t.replace(/\bthe sun (?:go|goes|is|going|has gone|sets?|is going) ?(?:down)?\b/g, 'sunset').replace(/\bat the (\w+) bell\b/g, (m, o) => ORD[o] ? `at ${ORD[o]} oclock` : m).replace(/\bon the seventh day\b/g, 'on sunday');
  t = t.replace(/(\d),(\d{3})\b/g, '$1$2').replace(/-/g, ' ').replace(/[()]/g, ' , ').replace(/[^a-z0-9.,;:!?=§\n ]/g, ' ').replace(/[ \t]+/g, ' ');
  t = t.replace(/[a-z]+/g, w => w !== 'one' && w in NUM ? NUM[w] : spell(w));
  t = t.replace(/\bone (?=coins?\b|percent|hours?\b|weeks?|days?|months?|items?|ale\b|person,? one|stall|shop|house|cat|dog|hen|chicken|fish|bread|egg|boat|rat|lamp|(?:loaf|sack|barrel|mug|bottle|bundle|portion|cup|bag|pint))/g, '1 ').replace(/\b(\d+) o ?clock\b/g, '$1 oclock');
  return t.replace(/ +/g, ' ');
}
export function idioms(s) { s = ` ${s.trim()} `; for (const [re, to] of IDIOM) s = s.replace(re, (...m) => ` ${to.replace('$1', typeof m[1] === 'string' ? m[1] : '')} `); return s.replace(/ +/g, ' '); }
