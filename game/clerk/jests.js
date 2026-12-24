// What people type when they are being funny: a friend by name, a cat in office, the tallest pays, everybody naked. The clerk refuses with a
// straight face, and still offers laws on the same subject, that point the same way. guess.js asks here before any other guess is made.
// Each jest is [cue, what he says, laws as shorthand >> what they leave out]. The clerk tests every law on the engine before he offers it.
import { namesIn, nounsIn } from './offline/nouns.js';
import { THINGS } from './plain-words.js';

const J = (cue, say, ...laws) => ({ cue, say, laws });
const PRO = ['ban kill @ pen=fine:10 >> It protects them. It gives them no seat.', 'bounty feed @ amt=1s >> It pays whoever feeds one. It does not ask what with.', 'require feed @ >> Everybody feeds one. It does not say how often.',
  'require custom words="bow to every @" >> It makes them bow. The office stays where it is.'];
const BEAST = 'rats?|cats?|kittens?|dogs?|pupp(?:y|ies)|geese|goose|ducks?|pigs?|hens?|chickens?|goats?|horses?|gulls?|seagulls?|fish|animals?|pets?|mice|cows?|sheep';
const HABIT = 'I count who does it. It changes nothing else.', BUY = ['require custom words="take turns to buy a round" >> It gives everybody a turn. It does not say in what order.', 'bounty give ale amt=1s >> It pays whoever gives a pint away.', 'subsidise - ale amt=1i/week >> The town pays for one each. Nobody has to be measured.'];
export const JESTS = [
  J(new RegExp(`\\b(?:${BEAST})\\b.*\\b(?:in charge|rules?\\b|in power|are (?:the |our |now |new )*(?:police|policemen|guards|constables|clerks?|judges?|kings?|queens?|mayors?|bosses|people|citizens|equal|gods?|holy|sacred|better)|is (?:king|queen|mayor|god|boss|holy|sacred)|(?:can|may|must|get to|should|to) (?:vote|be (?:mayor|king|queen|magistrate|judge))|have rights|(?:are|is) (?:our |my |your |the )?(?:best )?(?:friends?|family)\\b|run the|own (?:the|house|home)|(?:their|its|his|her) own (?:house|home|room|bed|shop|boat|street)|get (?:a|the) (?:vote|house|say|seat))|\\b(?:elect|vote for|worship|obey|serve|bow to) (?:the |a |our |all )*(?:${BEAST})\\b`, 'i'),
    'I put it to them. They left the room without signing.', '@pro'),
  J(/\b(?:floor|ground|street|road) (?:is|has become|turned (?:in)?to) (?:made of |now |actually )*(?:lava|fire|hot|the sea)\b/i, 'I have moved my papers to the table. I can fine whoever does not.',
    'ban custom words="touch the floor" >> ' + HABIT, 'require custom words="stand on the furniture" >> ' + HABIT, 'ban loiter >> It clears the street. The floor at home is their own affair.'),
  J(/\b(?:owes?|owed|owing) (?:me|us|him|her|you)\b|\bpay me back\b|\b(?:i ?o ?u|ious)\b|\bi owe\b|\bwhat (?:he|she|they) owes?\b/i, 'I keep the town’s books. Yours I would rather not see.',
    'ban lend coin >> It stops the next loan. It does not collect the last one.', 'bounty give coin amt=1s >> It pays people to give money away. It does not name to whom.', 'require custom words="pay back what they borrowed" >> ' + HABIT),
  J(/\b(?:all |any )?(?:debts?|loans?)\b.*\b(?:cancel\w*|forgiven|wiped|void|written off|gone|over)\b|\b(?:cancel|forgive|wipe|write off|abolish|clear) (?:out )?(?:all |any |the |every(?:body|one)s? )*(?:debts?|loans?)\b/i, 'I have no book of private debts to burn. I can see that there are fewer.',
    'ban lend coin >> It stops new debts. The old ones are between friends.', 'subsidise who=poor amt=2c/week >> It helps those most likely to owe. It cancels nothing.', 'ban evict >> Nobody is put out for what they owe in rent.'),
  J(/\b(?:smell\w*|smelt|stink\w*|stank|stench|pongs?|farts?|farting|farted|whiff\w*|b\.?o\b|dealt it)\b/i, 'I have no instrument for smells. I have a nose, and it is off duty.',
    'ban custom words="fart in company" >> It covers company. It does not cover blame.', 'require custom words="wash" amt=1t/week >> ' + HABIT, 'ban dump rubbish at=street >> It covers what is left in the street. People are not covered.'),
  J(/\b(?:everyone|everybody|all|people|we|must|be)\b.*\b(?:naked|nude|nudity)\b|\bno (?:more )?cloth(?:es|ing)\b|\bclothes (?:are|is|be) (?:banned|illegal|forbidden)\b|\bban clothes\b/i, 'I have written that down exactly. I am looking at the wall.',
    'ban custom words="wear clothes" >> It does not mention hats. They are clothes.', 'ban custom words="wear clothes in the street" >> Indoors is left to them.', 'tax sell cloth amt=1c >> It makes clothes dearer. It removes none.'),
  J(/\b(?:wi(?:fe|ves|fes)|husbands?|spouses?|women|men|mothers?|mums?|dads?|bosses|boss|teachers?|children|kids|parents?|landlords?|customers?)\b.*\b(?:are|is) (?:always|never) (?:right|wrong)\b/i, 'Both sides have asked me for this one. I told both of them yes.', '@argue', '@asks'),
  J(/\b(?:king|queen|emperor|empress|president|prince|princess|prime minister|in charge|(?:am|is|are|be|become|becomes|call me) the boss|dictator|lord of)\b/i, 'I can change what an office does. I cannot change who sits in it.', '@obey',
    'require attend at=courthouse amt=1t/week >> Everybody comes to the courthouse once a week. They are heard. They do not choose.'),
  J(/\b(?:empty|vacant|unoccupied|abandoned) (?:house|home|shop|building|cottage)s?\b|\b(?:house|home|cottage|building)s?\b.*\bempty\b/i, 'I cannot see from here whether anybody is in. I can see who has a second one.',
    'tax own house who=landlord if=owns:house>1 amt=#c/week >> It counts every house they have, let or not.', 'cap own house amt=1i >> One house each. An empty one still counts as one.', 'cap rent house amt=6c >> A cheaper house is not empty for long. It does not say who moves in.'),
  J(/\b(?:whoever|who ?ever|the one who|anyone who|person who|the)\b.*\b(?:tall|short|bald|ugly|pretty|handsome|beautiful|fat|thin|old|young|loud|lazi|funni|smart|clever|stupid|hairi|slow|fast|strong)(?:l?est)\b|\bmost (?:beautiful|handsome|boring|annoying|popular|intelligent)\b/i,
    'I have a tape for cloth. I am not going round the tavern with it.', '@topic'),
  J(/\b(?:ugly|beautiful|handsome|pretty|bald|tall|short|fat|thin|skinny|ginger|gingers|redheads?|smelly|stupid|boring|annoying|cool|hot|weird|bearded|hairy) (?:people|persons?|men|man|women|woman|folk|ones|boys|girls|kids)?\b|\b(?:gingers|redheads)\b/i, 'I would have to decide who is. I have to live here.', '@topic'),
  J(/\b(?:last|first|fastest|slowest|quickest)(?: \w+)? (?:one|person|man|to)\b|\b(?:last|first) (?:in|out|up|home)\b|\bthe (?:winner|loser)s?\b|\bwho(?:ever)? (?:wins|loses|is last|is first|finishes)\b/i, 'I would have to stand there and watch. This office shuts at six.', '@topic'),
  J(/\b(?:wins? (?:the|this) (?:game|election|week)|win(?:s|ning)? everything|game over|high score|level up|cheat code|god mode|infinite (?:money|coins|gold)|unlimited (?:money|coins|gold))\b/i, 'There is no prize. There is next week.',
    'subsidise amt=1c/week >> Everybody wins a shilling a week. The chest loses it.', 'tax live amt=1c/week >> The town wins a shilling from everybody.', 'require custom words="applaud the magistrate" >> ' + HABIT),
  J(/^(?!.*\b(?:about|at|with|by|to|for|of|against) (?:me|myself|the (?:mayor|magistrate)) )(?=.*\b(?:i|me|myself|the (?:magistrate|mayor)) (?:gets?|wins?|may have|can have|should get|am exempt|do not have to|dont have to|is exempt|can do (?:what|any)|am above|never (?:pays?|has)|must|has to|have to|should|cannot|may not)\b)/i, 'It would look odd beside your signature. I can write it for everybody.', '@everyone'),
  J(/\b(?:dragons?|unicorns?|ghosts?|zombies?|vampires?|werewol(?:f|ves)|aliens?|wizards?|witch(?:es)?|magic|mermaids?|trolls?|fair(?:y|ies)|monsters?|krakens?|santa|dinosaurs?|goblins?|time travel\w*|superheroe?s?|pirates?)\b/i, 'None has been reported this week. I have kept the column open.', '@words',
    'bounty report amt=1c >> It pays for reports. It does not say of what.', 'ban loiter at=street h=22-6 >> Nobody is out at night to meet one.'),
  J(/\b(?:wi-?fi|internet|online|phones?|mobiles?|iphones?|computers?|laptops?|televisions?|tvs?|netflix|youtube|tik ?tok|facebook|instagram|twitter|emails?|bitcoin|crypto|cars?|parking|planes?|robots?|ai|chatgpt|video ?games?|emojis?|selfies?|spotify|uber|zoom|teams meetings?|electric\w*|scooters?)\b/i,
    'I do not know what that is. I have forbidden stranger things.', '@words'),
  J(/\bhouses?\b.*\b(?:counts? as|counted as|name|on paper|pretend\w*|belongs? to)\b|\bsplit\w* (?:a |the |up )*(?:house|household|family)/i, 'I count by the household. I do not ask whose name is on the door.',
    '@words', 'cap own house amt=1i#household >> One house for each household, whoever holds the deed.', 'cap own house amt=3i#household >> Three for each household. The figure is mine.'),
  J(/\b(?:counts? as|counted as|considered|is defined|void|legally|means the same|(?<!who |that )(?:is|are) not a|is now a|are now)\b/i, 'I can forbid a thing. I cannot decide what it is.', '@words', '@topic'),
  J(/\b(?:hungry|hunger|starv\w+|go(?:es)? without (?:food|bread|a meal)|famine|enough (?:food|to eat))\b/i, 'Hunger does not read. I can put bread in front of it.',
    'require give food to=hungry >> It feeds whoever missed supper. It does not say who cooks.',
    'subsidise - food who=poor amt=3i/week >> Three meals a week for the poor. The town pays.', 'subsidise buy bread amt=100% >> The town pays for the bread. The baker still has to bake it.'),
  J(/\bevery ?(?:day|one|body)(?:s|'s)? (?:is |should be |will be |must be )?(?:a )?(?:friday|saturday|sunday|weekend|christmas|birthday|holiday|payday)\b|\b(?:cancel|abolish|ban|no more|skip) (?:mondays?|tuesdays?|winter|january|tomorrow|birthdays?|christmas)\b/i, 'The calendar was here before the office. I can change what is done on the day.',
    'ban work d=mon >> Nobody works on Mondays. Mondays still occur.', 'ban work d=fri >> Friday becomes a day off. The others stay as they are.', 'require custom words="have a party" amt=1t/week >> ' + HABIT),
  J(/\b(?:fines?|penalt(?:y|ies)|punishments?|sentences?)\b.*\b(?:doubles?|doubled|grows?|paid to|goes? to|go to|shared|increases?|rises?|each time|repeat|second offence)\b/i, 'A fine is settled when the law is written. It does not grow afterwards.',
    'ban steal pen=fine:20 >> One fine, every time. The town keeps it.', 'bounty report amt=2c >> It pays whoever saw it. It does not pay whoever suffered it.', 'ban noise h=22-6 pen=fine:12 >> Twice the usual fine, from the first night.'),
  J(/\b(?:free of tax|tax[- ]free|untaxed|(?:pay|pays) no tax|exempt from tax(?:es)?|tax (?:relief|break|cut|refund)s?|allowance)\b/i, 'There is no tax in the book for them to be spared. I could write one first.',
    'tax earn if=wealth>10 amt=10% >> It spares whoever has ten shillings or less.', 'tax own coin if=wealth>100 amt=5%/week >> It spares every purse up to a hundred shillings.', 'subsidise who=poor amt=1c/week >> It gives money, where you would have taken less.'),
  J(/\b(?:any|every|all|each|old|older|oldest|the|this|these|new|no) (?:\w+ )?(?:laws?|rules?)\b.*\b(?:expires?|older|ends?|void|lapse\w*|weeks?|days?|vote|voted|repealed|change[ds]?|break|broken)\b/i, 'I do not know how old a law is. I know where it hangs.', 'repeal last >> It strikes out the newest. The others stay.', 'suspend last weeks=1 >> It sleeps for a week, and then it is back.', 'require attend at=courthouse amt=1t/week >> They come and hear them read. It ends none.'),
  J(/^(?:\W*(?:the|let the) )?(?:sea|sun|rain|snow|wind|weather|moon|stars?|sky|tide|clouds?|winter|summer|waves?|night) (?:has to|have to|must|should|shall|may|cannot|can|be|is not allowed|will)\b/i, 'I have read it to the sea. It came in, stopped at the wall and went out again.',
    'require own bucket amt=1i#household >> It covers one bucket in each house. The rest of the water is as it was.', 'ban fish h=20-6 >> Nobody goes out in the dark. The dark still comes.', 'ban custom words="complain about the weather" >> ' + HABIT),
  J(/\b(?:breath\w*|blink\w*|sneez\w*|yawn\w*|burp\w*|hiccup\w*|blush\w*|grow old|grow up|ageing|aging)\b/i, 'I will write it down. I give it until lunch.', '@words'),
  J(/\b(?:you are|youre|you're|the clerk is|tench is|this (?:game|law|town) is|clerk (?:must|has to|should)|mr tench) (?:\w+ )*(?:fired|stupid|useless|idiot|wrong|boring|rubbish|sacked|wear|dance|sing|smile|bad|awful|broken|a fool)\b/i, 'I have entered that under correspondence.', '@words', '@topic'),
  J(/\b(?:marry|marries|married|marriage|wedding|divorce\w*|girlfriend|boyfriend|snog\w*|cousins?)\b/i, 'The church keeps that book. I can write what I would see from the window.', '@words'),
];
const NAMES = new Set(`dave david tom thomas mike michael steve steven stephen john jon jonny johnny james jim jimmy bob bobby rob robert paul peter pete andy andrew chris christopher dan daniel danny matt matthew ben
  sam samuel sammy alex simon tim timothy tony anthony gary barry kevin kev ian neil nigel phil philip richard rick ricky dick harry harriet george georgie joe joey joseph josh joshua luke adam aaron ryan sean shaun liam noah oliver ollie ethan jacob jake
  jack charlie charles william billy bill ed eddie edward fred freddie frank greg graham gavin gaz jason jamie jeff geoff keith ken kenny larry lee leo lewis louis martin max nathan nick nicholas oscar patrick pat ralph ross
  scott stuart stu terry theo toby trevor vince vincent wayne zack zach brian brad bruce carl craig colin derek dean doug duncan eric karl kyle marcus mohammed muhammad ali ahmed omar hassan raj ravi sanjay carlos juan jose pedro luigi mario giovanni
  hans pierre jean ivan igor sarah sara emma emily jess jessica jen jennifer jenny kate katie kathy catherine katherine laura lauren lucy lisa linda karen susan sue susie sally sandra sharon tracy tracey amy anna anne ann annie alice becky rebecca beth elizabeth
  liz lizzie betty carol caroline charlotte chloe claire clare debbie deborah diana donna ellie ellen eva fiona gemma hannah helen holly isla jane janet jackie jo joan joanna judy julia julie kim kelly kirsty maria mary margaret maggie megan meg michelle molly
  nancy natalie nicola nina olivia pam patricia paula rachel rosie ruth samantha sophie sophia stella steph stephanie tina tess vicky victoria wendy zoe zara priya fatima aisha mia ava ella maya nadia olga`.split(/\s+/));
/** Names that are words as well: only with a capital. */
const WORDS = new Set('bill max pat rob jack mark nick rick dick harry sue frank will gene art drew holly rose ruth martin terry joy hope faith grace jean wayne dean craig ray may june april eve ross lee chase miles pearl penny poppy ruby amber olive ivy lily daisy ginger sandy rusty robin jay kit guy josh jo pam gary mary mario mia ali ed ian ken ben sam dan tim jim tom'.split(' ').filter((w) => !/^(?:gary|mary|mario|mia|ali|ed|ian|ken|ben|sam|dan|tim|jim|tom|josh|jo|pam|ross|wayne|craig)$/.test(w)));
const THINGLY = new Set(THINGS.flatMap(([, l]) => l.flatMap((n) => n.split(' '))));
const KNOWN = /^(?:I|Mr|Mrs|Miss|Ms|Dr|Sir|God|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|English|French|British|Tench|Clerk|Magistrate|Mayor|Constable|Sergeant|Town|Law|No|All|The|Halloween|Valentine)s?$/;
/** A friend of the player's: "Dave", "my mate Jess", "my ex". { name, all: the words that stood for them } or null. */
export function friendIn(text) {
  let m = /\b(?:my|our) (?:(?:best |good |old |little |big |ex-?|mother |father |mum |sister |brother )*)(?:mate|friend|friends|brother|sister|mum|mom|dad|mother|father|wife|husband|ex|boss|neighbou?r|flatmate|housemate|roommate|cousin|uncle|aunt|auntie|nan|gran|granny|son|daughter|girlfriend|boyfriend|dog|cat|boyf|missus|teacher|landlord)(?:['’]s)?(?:[- ]in[- ]law)?(?: ([a-z]+))?\b/i.exec(text);
  if (m && m[1] && !/^[A-Z]/.test(m[1])) { m[0] = m[0].slice(0, -m[1].length - 1); m[1] = undefined; }
  if (m) { const n = m[1] && /^[A-Z]/.test(m[1]) ? m[1] : null; return { name: n ?? m[0].toLowerCase().replace(/^(?:my|our) /, 'your ').replace(/['’]s$/, ''), all: m[0] }; }
  m = /\b(?:called|named|name is|names) ([A-Za-z]+)\b/i.exec(text); if (m) { const n = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); return { name: n, all: m[0], sort: true }; }
  const words = [...text.matchAll(/[A-Za-z]+/g)], shout = !/[a-z]/.test(text) || words.filter((w) => /^[A-Z]/.test(w[0])).length > Math.max(2, words.length / 2);
  for (const w of words) { const low = w[0].toLowerCase().replace(/s$/, (x) => (NAMES.has(w[0].toLowerCase()) ? x : '')); const plainly = /^[a-z]/.test(w[0]) && WORDS.has(low); if (!plainly && (NAMES.has(w[0].toLowerCase()) || (NAMES.has(low) && /['’]/.test(text[w.index + low.length] ?? '')))) return { name: low[0].toUpperCase() + low.slice(1), all: w[0] };
    if (!shout && w.index === 0 && /^[A-Z][a-z]{2,} (?:must|has to|is|owes|cannot|may|should|shall|can|gets|will)\b/.test(text) && namesIn(w[0])) return { name: w[0], all: w[0] };
    if (!shout && w.index > 0 && /^[A-Z][a-z]{2,}$/.test(w[0]) && !/[.!?:]\s*$/.test(text.slice(0, w.index)) && !KNOWN.test(w[0]) && !THINGLY.has(w[0].toLowerCase()) && !nounsIn(w[0]).length) return { name: w[0], all: w[0] }; }
  return null;
}
const PARTY = /\b(wi(?:fe|ves|fes)|husbands?|spouses?|women|men|mothers?|mums?|dads?|boss(?:es)?|teachers?|children|kids|parents?|landlords?|customers?)\b/i, ONEOF = { wives: 'wife', wifes: 'wife', women: 'woman', men: 'man', children: 'child', bosses: 'boss' };
/** The jest a text is, or null: { say, laws: [short >> left], words, topic, everyone }. # is the player's own figure. */
export function jest(text0) {
  // the reason somebody gives is not what he orders, and what the town is "short of" is no short person
  const text = text0.replace(/,? \b(?:because|cos|cuz|coz)\b.*$/i, '').replace(/\bshort of\b/gi, 'without');
  for (const j of JESTS) { if (!j.cue.test(text)) continue; const o = { say: j.say, laws: [], words: false, topic: false, everyone: false };
    for (const l of j.laws) {
      if (l === '@words') o.words = true; else if (l === '@topic') o.topic = o.words = true; else if (l === '@everyone') o.everyone = true;
      else if (l === '@pro') { const key = nounsIn(text).find((n) => /^(?:rat|cat|dog|goose|duck|pig|chicken|goat|horse|gull|fish|animal)$/.test(n.key))?.key ?? 'animal', kept = /^(?:rat|cat|goose|pig|chicken)$/.test(key) ? key : 'animal'; o.laws.push(...PRO.map((x) => x.replace('@', x.startsWith('require custom') ? key : kept)).sort((a, b) => b.startsWith('require custom') - a.startsWith('require custom'))); }
      else if (l === '@argue' || l === '@asks') { const w = PARTY.exec(text)[1].toLowerCase(), one = ONEOF[w] ?? w.replace(/s$/, ''); o.laws.push(l === '@argue' ? `ban custom words="argue with a ${one}" >> It covers what is said. It decides nothing.` : `require custom words="agree with a ${one}" amt=1t/day >> ${HABIT}`); }
      else if (l === '@obey') { const w = /\b(king|queen|emperor|empress|president|prince|princess|boss|dictator)\b/i.exec(text)?.[1].toLowerCase() ?? 'magistrate'; o.laws.push(/\bold/i.test(text) ? 'require custom words="obey the oldest person" >> ' + HABIT : `require custom words="bow to the ${w}" >> It makes them bow. It crowns nobody.`, ...(/\bold/i.test(text) ? ['subsidise who=elder amt=2c/week >> It pays the old. It gives them no crown.'] : []));
      } else o.laws.push(l); }
    if (/\btax/i.test(text) && o.topic) o.laws.push('tax live amt=1c/week >> It covers everybody. It has no list of faces.', 'tax earn amt=10% >> It follows the money, and not the looks.');
    o.laws = o.laws.map((l) => l.replace(/#(?=c\b)/, Math.max(1, Math.min(999, +(/\b(\d+)(?= (?:coins?|shillings?|bob|quid))/.exec(text)?.[1] ?? 2)))));
    if (/\b(?:drinks?|round|rounds|pints?|beers?|ale|bill|tab|bar)\b/i.test(text) && (o.topic || o.words)) o.laws.push(...BUY);
    return o; }
  return null;
}
export const ROUNDS = BUY;
