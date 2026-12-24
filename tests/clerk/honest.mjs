// Has the clerk owned up to every word? For honest.test.mjs. It knows nothing of how he reads, and does not ask his own check (account.js): it
// only compares what was typed with everything that he shows beside the seal. A word with a meaning must be there: as itself, as another
// form of itself, as something in SAME that says the same, or quoted among what he left out.
import { readdirSync, readFileSync } from 'node:fs';
import { tokens } from '../../game/clerk/plain-words.js';

const set = (s) => new Set(s.trim().split(/\s+/));
/** Words that hold a sentence together. What they do to its meaning is the grammar's business, and check.js looks at that. */
const LITTLE = set(`a an the this that these those it its itself they them their theirs he she his her him you your yours yourself we us our ours i me my mine who whom whose which what one ones
  of in on at to for from by with into onto upon off out up down over about as and or but nor so then than too also very just not no some any all every each both either neither anything something everything nothing thing things
  nobody everyone everybody anyone anybody someone somebody none whoever people person persons folk citizen citizens resident residents man men townsfolk
  is are be been being was were am do does did done doing has have had having get gets got gotten getting may might must shall should will would can could cannot ought need needs let lets make makes made
  please pls plz thanks ok okay hereby now henceforth onwards here there town law laws rule rules decree legal illegal allowed permitted forbidden banned ban prohibited prohibit outlaw forbid stop end crime offence unlawful lawful against
  compulsory mandatory required obligatory obliged supposed allow permit want wants like going go goes come comes put say says said order ordered strictly absolutely totally completely ever never always still yet already again anymore longer
  way kind sort lot lots bit such own other others another same more less most least many much few fewer than max maximum minimum limit limited only per whole entire single total everywhere anywhere today tomorrow immediately
  coin coins shilling shillings pay pays paid money price prices cost costs charge charged fine fined penalty give gives given take takes taken keep keeps kept bring brings use uses used find found caught seen u ur r im dont cant wont its isnt arent theres thats youre
  gonna gotta wanna t s re ll ve d m n mr mrs sir tench clerk hello hi hey yes lol mate and/or etc right ones place time times day days person's`);
/** Other words for the same thing: what was typed, and what he may show for it. Any one of them will do. */
const SAID = String.raw`
tax taxes taxed taxing toll levy duty tariff tribute levied | pays? the (?:town|poor)|tax|pays?\b.*\bto
after before between until till from past o'clock oclock | \bfrom .+? to\b|after|before|until|midnight|noon|at night
night nights nite nightfall dark dusk sunset sundown evening evenings overnight nightly late sun set midnight curfew | evening|night
dawn sunrise daybreak daylight morning mornings early | morning|night|daily|a day
day daytime afternoon noon midday lunch lunchtime dinner supper | noon|day|afternoon|evening|supper|meal
free | 100 percent|pays? .* cost|charge|free|gives|shillings a|licence
if when whenever while once unless except save bar excluding apart | if |when|except|only|left out|licence|no one may|pays|penalty|fine|from .+ to|on \w+days
rent rents rental renting rented | let|tenant|house
close closed closes closing shut shuts shutting reopen | open
open opens opening | open|enter
sold sell sells selling sale trade traders trading | sell|charge|buy|price
bought buy buys buying purchase purchased | buy|have|sell|cost
beer beers lager cider pint pints pub pubs bar bars inn inns alehouse | ale|tavern|drink|pint
ale booze alcohol liquor spirits drink drinks drinking drunk | ale|gin|drink|tavern
pub pubs tavern taverns landlords innkeeper publican | tavern
home house houses household indoors inside outside outdoors abroad bed family families homes door doors doorstep | in the street|house|household|sleep|live|evict|tenant|let|shop|clean
street streets road roads outside out | street|leash
kids kid children child schoolchildren youngsters minors youths teenagers | child|under|young
reward bounty rewards paid pays bounties | pays|town gives|cost of
kill kills killed killing dead slaughter slay trap culled | handed? in|kill|caught|hand rats
catch catches caught catching | hand|caught|catch|fish
bosses boss employers employer masters | employ|pay
fishermen fisherman fisher fishers fisherfolk fish fishing | fish
shops shop store stores shopkeepers shopkeeper merchant merchants traders trader stall stalls businesses business | shop|merchant|business|open|sell
raise raised raising rise increase go above over exceed under below | more than|less than|at least|no one may|over
leave leaves left export exported exporting ship ships shipped shipping | ship|harbour|sea|leave|export
stay stays remain | ship|open|in the street|stay
import imported importing imports brought landed bring | sea|bring|brought|import|come in|handed
bakery bakeries baker bakers loaf loaves | bak|bread|loaf|loaves
seagulls seagull gulls | gull
mayor magistrate | magistrate|town
quiet silence silent shouting shout loud noise noisy noises music din racket | noise|music|shout
thieves thief theft thefts robbery robbers steals stealing stolen steal robbed | steal
smuggler smugglers smuggled smuggling | smuggl
week weeks weekly year years month months twice once annually fortnight | week|once|month|days
half third quarter fifth tenth percent per cent double twice triple | percent|half|tenth|third|quarter|shilling|sixpence|double
repeal scrap cancel cancelled abolished abolish scrapped lifted lift remove undo revoke withdrawn hereby stop stopped law about | strike out|change|amend|suspend
sweep swept sweeping sweeps wash scrub litter littering rubbish tidy | clean|rubbish|dump
workers worker labourers labourer employees staff working job jobs employed work | work|employ|dismiss|hir
sack sacked fire fired sacking dismissed firing | dismiss
prison jail jailed gaol cell cells locked imprisoned | jail
wages wage earnings earn earns earned salary income pay | paid|pay|wage|earn
throw throws thrown dumped dump dumping | dump|throw
cheaper cheap cut lower lowered reduce halve halved freeze frozen capped | more than|percent
foreigners foreigner strangers stranger visitors outsiders incomers sailors | visitor|sailor|come in
worth awaits fined punishable punished punishment penalty lose loses | fine|penalty|pays|jail|shilling
display displayed clearly show shown | show
rest holiday off sabbath | sunday|work
neighbours neighbour neighbors neighbor one another each other | each other|neighbour|everyone|reporting
evict evictions evicted eviction evicting thrown | tenant
loans loan lending lent lend interest credit borrow borrowing borrowed borrows | lend
back exactly | lend at more than 0
universal basic | pays everyone
knife knives sword swords weapon weapons dagger daggers armed gun guns | weapon
silver gold cash money penny pennies farthing pence sixpence | shilling|sixpence|money
receive receives handed hand hands over surrender surrendered | hand|give|pays
roofs roof fix fixed mend mended repair repaired repairs | repair
doctor doctors physician physicians nurse healer medicine | physician|medicine
goods things stuff everything anything items item wares | anything|everything|goods|price
harbor harbour port dock docks quay pier dockers | harbour|dock|sea
lead leads leash leashed | leash|loose
gate enter entering enters entry visit visiting admitted come coming | enter|come in|in the|present
carry carries carrying wear wears wearing own owns owned owning owner owners possess hold have holding | keep|carry|wear|have|own|kept
stitches snitches snitch report reports reporting tell telling grass informer | report
harmed harm hurt touched touch protected hunted hunt | kill|catch
lying lies liar liars lie | lie
dancing singing busking musicians musician | music|noise|danc|sing
patrol patrolled guards guard constables constable watch watchmen police policeman | constable|patrol
school schools lessons pupils attend attends | school
church churches pray prayers praying | church|pray
hats hat | hat
pig pigs hog hogs geese goose hens cat cats dog dogs hound hounds animals animal beast beasts pet pets | pig|goose|geese|hen|cat|dog|animal
sugar flour wheat corn grain | grain|sugar|flour
hoard hoarding hoarded stockpile stockpiling stock | hoard|more than|keep
meals meal food feed fed eat eats eating eaten hungry | food|meal|eat|fed|feed
poor needy penniless | poor|less than
rich wealthy wealth richer | rich|more than|have
beg begging beggars beggar | beg
fight fights fighting brawl brawls brawling punch hitting strike | fight
nap naps siesta sleep asleep sleeping | sleep
gather gathering gatherings groups group crowd crowds party parties people | gather|group|more than
licence licences license permit permits licensed | licence
citizens townspeople townsfolk population inhabitants public residents | everyone|no one|town
stocks pillory shame shamed | stocks
banish banished exile exiled gone | banish|live here
cost costs price priced prices charge | charge|more than|less than|percent|cost
candle candles lamp lamps light lights lit lighting fire fires | light|fire|lamp|candle
cloth clothes fabric wool weavers weaver | cloth|weav
bucket buckets water pail pails well | bucket|water
gambling gamble dice cards bet betting bets | gambl
queue first line | first
cartwheel carts cart wagons wagon | cart
swap swapping barter bartering exchange | swap
christmas easter festival feast | festival
elderly aged old elders grown ups adult adults years age | old people|adult|children|if they are|a child is
homeless unemployed jobless | no home|without work
sober | drink
sack sacks | grain
needed requires require requiring need needs | licence
increase increases fixed fix set cap capped value repay | more than|double
sales sale | selling
penned pen caged cage roam roaming run running free wandering loose | loose|keep
nowhere else other otherwise | except
rude insult insults swear swearing | insult|swear
halve halving cut raise raised lower | shilling|sixpence|percent
lantern lanterns torch | lamp
spend spends spent forfeit forfeits forfeited confined confiscated seized | jail|fine|penalty|taken
monday tuesday wednesday thursday friday weekend weekday weekdays days | weekdays|\w+days
employers employer worker workers | workers|employ
glass glasses bottle bottles mug barrel barrels | gin|ale|drink|wine
farming farm breeding bred | breed|keep
grown land landed | catch|adults
within inside in | in the|no one|from
garbage rubbish trash slops | rubbish
sea water harbour | harbour|sea|bucket
ships ship boats boat vessel vessels | docks|harbour|sea|boat
household households houses family | everyone|household
hand belongs belong goes received receive receives placed levied treasury chest coffers | pays|town|shillings a week|taken
happen | sell|except
swept sweeping | clean|sweep
sight rid leave leaves get | hand|kill|strike|clean
killing kill rewarded bounty reward paying buy | strike out|handed|pays
owner owners customers customer | open shops|keep|people
means | but|not|no one
magistrate island town | .
abroad overseas | in the street|ship
tenant's tenant tenants landlords landlord | let|tenant|rent
encouraged | pays|strike out
last | shilling|last
leave stay | may not enter
weeks week's day's month's | worked out the fine
pie pies cake cakes | pies|cake
without unpaid | 100 percent|cost of
enters enter comes | comes through the gate
sell sells sold | sold|sell
away rest | keep more than|the poor|no one may keep
guilty goods value | double the sum|the goods
trade trades craft | work
night nights | for \w+ days?
though still | strike out
market | merchants
obvs obviously simple strictly period exceptions exception clearly really properly immediately sharp annoying outright altogether further thereafter thereof therein herein aforesaid whatsoever said duly furthermore respectively same | .
`;
export const SAME = new Map(); for (const l of SAID.trim().split('\n')) { const [a, b] = [l.slice(0, l.indexOf(' | ')),
  l.slice(l.indexOf(' | ') + 3)]; for (const w of a.trim().split(/\s+/)) SAME.set(w, SAME.has(w) ?
    new RegExp(`${SAME.get(w).source}|${b}`) : new RegExp(b)); }
const stem = (w) => w.toLowerCase().replace(/['’]s?$/, '').replace(/(?:ies|ied)$/, 'y').replace(/(?:([^s])s|es|ed|ing|er|ers|ly)$/,
  '$1').replace(/(.)\1$/, '$1').replace(/e$/, '');
const list = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?|\d+/g) ?? [];

/** Everything he shows beside the seal. */
export const told = (r) => [...(r.parts ?? []).flatMap((p) => Object.values(p)), ...(r.left ?? []), ...(r.guesses ?? []), ...(r.figures ??
  []), r.say, r.absent].filter(Boolean).join(' ');
/** The words of the text that are nowhere on the sheet. */
export function silent(text, r) {
  const shown = told(r), has = new Set(list(shown).flatMap((w) => [w, stem(w)])), low = shown.toLowerCase(), T = tokens(text) ?? [],
    out = [];
  const there = (w) => has.has(w) || has.has(stem(w)) || (SAME.get(w) ?? SAME.get(stem(w)))?.test(low);
  for (const m of String(text).matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)?/g)) { const w = m[0].toLowerCase().replace(/’/g, "'");
    if (w.length < 2 || LITTLE.has(w) || LITTLE.has(w.replace(/'/g, '')) || there(w)) continue;
    // a slip of the pen: the word he took it for
    const t = T.filter((x) => x.a <= m.index && x.b >= m.index + m[0].length);
      if (t.length && t.every((x) => x.w[0] === '#' || LITTLE.has(x.w) || there(x.w))) continue;
    out.push(w); }
  return out;
}
/** A condition, an exception or a penalty was typed, and the sheet has none, and does not say so. */
export function unbound(text, r) {
  // "if you steal you go to jail": the condition is the offence, once a penalty stands there that is not his own usual fine
  const pen = (r.parts ?? []).some((p) => p.fine && !/^fine: six shillings/i.test(p.fine));
  const low = String(text).toLowerCase().replace(/[’‘]/g, "'"), shown = told(r).toLowerCase(), out = [];
  // "fish, but not in the harbour" is held by a ban
  if (/\b(?:unless|except|excluding|apart from|other than|but not|without)\b/.test(/\bno one may\b/.test(shown) ?
    low.replace(/\bbut not\b/g, ' ') : low) &&
      !/cost of|\b(?:unless|except|left out|leaves? out|without|licence|only|not cover|all but|(?:have|has|keep|own) no)\b/.test(
        shown)) out.push('exception');
  if (!pen && /\b(?:if|when|whenever|while|until|after|before|as long as|once (?!a\b|every))\b/.test(low) &&
    !/\b(?:if|when|whenever|while|until|till|after|before|from .+ to|left out|leaves? out|for (?:each|every)|who|weeks?|during|on (?:mon|tues|wednes|thurs|fri|satur|sun)|stealing|drunk|owe|more than|at .+ o|on sundays|charge|cost)\b/.test(shown)) out.push('condition');
  return out;
}
/** Every sentence there is: the ones with their law in tests/clerk/*.txt, and the fresh ones that nobody tuned the grammar to. */
export function texts() {
  const here = new URL('./', import.meta.url), out = new Set();
  for (const f of readdirSync(here)) { if (f.endsWith('.txt')) for (const l of readFileSync(new URL(f, here),
    'utf8').split('\n')) { const t = l.split(' | ')[0].trim(); if (t && !t.startsWith('#')) out.add(t); }
    if (/^(?:fresh|strangers).*\.json$/.test(f)) { const j = JSON.parse(readFileSync(new URL(f, here), 'utf8'));
      for (const x of Array.isArray(j) ? j : j.laws ?? []) if (x.text ?? typeof x === 'string') out.add(x.text ?? x); } }
  return [...out];
}
