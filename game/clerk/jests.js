// What people type when they are being funny: a friend by name, a cat in office, the tallest pays, everybody naked. The clerk refuses with a
// straight face, and still offers laws on the same subject, that point the same way. guess.js asks here before any other guess is made.
// Each jest is [cue, what he says, laws as shorthand >> what they leave out]. The clerk tests every law on the engine before he offers it.
import { nounsIn } from './offline/nouns.js';
import { THINGS } from './plain-words.js';

const J = (cue, say, ...laws) => ({ cue, say, laws });
const PRO = ['ban kill @ pen=fine:10 >> It protects them. It gives them no seat.', 'bounty feed @ amt=1s >> It pays whoever feeds one. It does not ask what with.', 'require feed @ >> Everybody feeds one. It does not say how often.',
  'require own @ amt=1i#household >> One in every house. It has no other rights.'];
const BEAST = 'rats?|cats?|kittens?|dogs?|pupp(?:y|ies)|geese|goose|ducks?|pigs?|hens?|chickens?|goats?|horses?|gulls?|seagulls?|fish|animals?|pets?|mice|cows?|sheep';
const HABIT = 'I count who does it. It changes nothing else.', BUY = ['require custom words="take turns to buy a round" >> It gives everybody a turn. It does not say in what order.', 'bounty give ale amt=1s >> It pays whoever gives a pint away.', 'subsidise - ale amt=1i/week >> The town pays for one each. Nobody has to be measured.'];
export const JESTS = [
  J(new RegExp(`\\b(?:${BEAST})\\b.*\\b(?:in charge|rules?\\b|in power|are (?:kings?|queens?|people|citizens|equal|gods?|holy|sacred|better)|is (?:king|queen|mayor|god|boss|holy|sacred)|(?:can|may|must|get to|should|to) (?:vote|be (?:mayor|king|queen|magistrate|judge))|have rights|run the|own (?:the|house|home)|(?:their|its|his|her) own (?:house|home|room|bed|shop|boat|street)|get (?:a|the) (?:vote|house|say|seat))|\\b(?:elect|vote for|worship|obey|serve|bow to) (?:the |a |our |all )*(?:${BEAST})\\b`, 'i'),
    'I put it to them. They left the room without signing.', '@pro'),
  J(/\b(?:owes?|owed|owing) (?:me|us|him|her|you)\b|\bpay me back\b|\b(?:i ?o ?u|ious)\b|\bi owe\b|\bwhat (?:he|she|they) owes?\b/i, 'I keep the town’s books. Yours I would rather not see.',
    'ban lend coin >> It stops the next loan. It does not collect the last one.', 'bounty give coin amt=1s >> It pays people to give money away. It does not name to whom.', 'require custom words="pay back what they borrowed" >> ' + HABIT),
  J(/\b(?:all |any )?(?:debts?|loans?)\b.*\b(?:cancel\w*|forgiven|wiped|void|written off|gone|over)\b|\b(?:cancel|forgive|wipe|write off|abolish|clear) (?:out )?(?:all |any |the |every(?:body|one)s? )*(?:debts?|loans?)\b/i, 'I have no book of private debts to burn. I can see that there are fewer.',
    'ban lend coin >> It stops new debts. The old ones are between friends.', 'subsidise who=poor amt=2c/week >> It helps those most likely to owe. It cancels nothing.', 'ban evict >> Nobody is put out for what they owe in rent.'),
  J(/\b(?:smell\w*|smelt|stink\w*|stank|stench|pongs?|farts?|farting|farted|whiff\w*|b\.?o\b|dealt it)\b/i, 'I have no instrument for smells. I have a nose, and it is off duty.',
    'ban custom words="fart in company" >> It covers company. It does not cover blame.', 'require custom words="wash" amt=1t/week >> ' + HABIT, 'ban dump rubbish at=street >> It covers what is left in the street. People are not covered.'),
  J(/\b(?:everyone|everybody|all|people|we|must|be)\b.*\b(?:naked|nude|nudity)\b|\bno (?:more )?cloth(?:es|ing)\b|\bclothes (?:are|is|be) (?:banned|illegal|forbidden)\b|\bban clothes\b/i, 'I have written that down exactly. I am looking at the wall.',
    'ban custom words="wear clothes" >> It does not mention hats. They are clothes.', 'ban custom words="wear clothes in the street" >> Indoors is left to them.', 'tax sell cloth amt=1c >> It makes clothes dearer. It removes none.'),
  J(/\b(?:wi(?:fe|ves|fes)|husbands?|spouses?|women|men|mothers?|mums?|dads?|bosses|boss|teachers?|children|kids|parents?|landlords?|customers?)\b.*\b(?:are|is) (?:always|never) (?:right|wrong)\b/i, 'Both sides have asked me for this one. I told both of them yes.', '@argue', '@asks'),
  J(/\b(?:whoever|who ?ever|the one who|anyone who|person who|the)\b.*\b(?:tall|short|bald|ugly|pretty|handsome|beautiful|fat|thin|old|young|loud|rich|poor|lazi|funni|smart|clever|stupid|hairi|slow|fast|strong)(?:l?est)\b|\bmost (?:beautiful|handsome|boring|annoying|popular|intelligent)\b/i,
    'I have a tape for cloth. I am not going round the tavern with it.', '@topic'),
  J(/\b(?:ugly|beautiful|handsome|pretty|bald|tall|short|fat|thin|skinny|ginger|gingers|redheads?|smelly|stupid|boring|annoying|cool|hot|weird|bearded|hairy) (?:people|persons?|men|man|women|woman|folk|ones|boys|girls|kids)?\b|\b(?:gingers|redheads)\b/i, 'I would have to decide who is. I have to live here.', '@topic'),
  J(/\b(?:last|first|fastest|slowest|quickest)(?: \w+)? (?:one|person|man|to)\b|\b(?:last|first) (?:in|out|up|home)\b|\bthe (?:winner|loser)s?\b|\bwho(?:ever)? (?:wins|loses|is last|is first|finishes)\b/i, 'I would have to stand there and watch. This office shuts at six.', '@topic'),
  J(/\b(?:wins? (?:the|this) (?:game|election|week)|win(?:s|ning)? everything|game over|high score|level up|cheat code|god mode|infinite (?:money|coins|gold)|unlimited (?:money|coins|gold))\b/i, 'There is no prize. There is next week.',
    'subsidise amt=1c/week >> Everybody wins a shilling a week. The chest loses it.', 'tax live amt=1c/week >> The town wins a shilling from everybody.', 'require custom words="applaud the magistrate" >> ' + HABIT),
  J(/\b(?:king|queen|emperor|empress|president|prince|princess|prime minister|in charge|the boss|dictator|lord of)\b/i, 'I can change what an office does. I cannot change who sits in it.', '@obey',
    'require attend at=courthouse amt=1t/week >> Everybody comes to the courthouse once a week. They are heard. They do not choose.'),
  J(/\b(?:i|me|myself|the (?:magistrate|mayor)) (?:gets?|wins?|may have|can have|should get|am exempt|do not have to|dont have to|is exempt|can do (?:what|any)|am above|never (?:pays?|has))\b/i, 'It would look odd beside your signature. I can write it for everybody.', '@everyone'),
  J(/\b(?:dragons?|unicorns?|ghosts?|zombies?|vampires?|werewol(?:f|ves)|aliens?|wizards?|witch(?:es)?|magic|mermaids?|trolls?|fair(?:y|ies)|monsters?|krakens?|santa|dinosaurs?|goblins?|time travel\w*|superheroe?s?|pirates?)\b/i, 'None has been reported this week. I have kept the column open.', '@words',
    'bounty report amt=1c >> It pays for reports. It does not say of what.', 'ban loiter at=street h=22-6 >> Nobody is out at night to meet one.'),
  J(/\b(?:wi-?fi|internet|online|phones?|mobiles?|iphones?|computers?|laptops?|televisions?|tvs?|netflix|youtube|tik ?tok|facebook|instagram|twitter|emails?|bitcoin|crypto|cars?|parking|planes?|robots?|ai|chatgpt|video ?games?|emojis?|selfies?|spotify|uber|zoom|teams meetings?|electric\w*|scooters?)\b/i,
    'I do not know what that is. I have forbidden stranger things.', '@words'),
  J(/\b(?:counts? as|counted as|considered|is defined|legally|means the same|is not a|are not a|is now a|are now)\b/i, 'I can forbid a thing. I cannot decide what it is.', '@words', '@topic'),
  J(/\b(?:hungry|hunger|starv\w+|go(?:es)? without (?:food|bread|a meal)|famine|enough (?:food|to eat))\b/i, 'Hunger does not read. I can put bread in front of it.',
    'subsidise - food who=poor amt=3i/week >> Three meals a week for the poor. The town pays.', 'subsidise buy bread amt=100% >> The town pays for the bread. The baker still has to bake it.', 'ban export food >> No food leaves by ship. It makes none.'),
  J(/\bevery ?(?:day|one|body)(?:s|'s)? (?:is |should be |will be |must be )?(?:a )?(?:friday|saturday|sunday|weekend|christmas|birthday|holiday|payday)\b|\b(?:cancel|abolish|ban|no more|skip) (?:mondays?|tuesdays?|winter|january|tomorrow|birthdays?|christmas)\b/i, 'The calendar was here before the office. I can change what is done on the day.',
    'ban work d=mon >> Nobody works on Mondays. Mondays still occur.', 'ban work d=fri >> Friday becomes a day off. The others stay as they are.', 'require custom words="have a party" amt=1t/week >> ' + HABIT),
  J(/\b(?:breath\w*|blink\w*|sneez\w*|yawn\w*|burp\w*|hiccup\w*|blush\w*|grow old|grow up|age)\b/i, 'I will write it down. I give it until lunch.', '@words'),
  J(/\b(?:you are|youre|you're|the clerk is|tench is|this (?:game|law|town) is|clerk (?:must|has to|should)|mr tench) (?:\w+ )*(?:fired|stupid|useless|idiot|wrong|boring|rubbish|sacked|wear|dance|sing|smile|bad|awful|broken|a fool)\b/i, 'I have entered that under correspondence.', '@words', '@topic'),
  J(/\b(?:marry|marries|married|marriage|wedding|divorce\w*|girlfriend|boyfriend|date|kiss(?:es|ing)?|snog\w*|love|cuddl\w*)\b/i, 'The church keeps that book. I can write what I would see from the window.', '@words'),
];
const NAMES = new Set(`dave david tom thomas mike michael steve steven stephen john jon jonny johnny james jim jimmy bob bobby rob robert paul peter pete andy andrew chris christopher dan daniel danny matt matthew ben
  sam samuel sammy alex simon tim timothy tony anthony gary barry kevin kev ian neil nigel phil philip richard rick ricky dick harry harriet george georgie joe joey joseph josh joshua luke adam aaron ryan sean shaun liam noah oliver ollie ethan jacob jake
  jack charlie charles william billy bill ed eddie edward fred freddie frank greg graham gavin gaz jason jamie jeff geoff keith ken kenny larry lee leo lewis louis martin max nathan nick nicholas oscar patrick pat ralph ross
  scott stuart stu terry theo toby trevor vince vincent wayne zack zach brian brad bruce carl craig colin derek dean doug duncan eric karl kyle marcus mohammed muhammad ali ahmed omar hassan raj ravi sanjay carlos juan jose pedro luigi mario giovanni
  hans pierre jean ivan igor sarah sara emma emily jess jessica jen jennifer jenny kate katie kathy catherine katherine laura lauren lucy lisa linda karen susan sue susie sally sandra sharon tracy tracey amy anna anne ann annie alice becky rebecca beth elizabeth
  liz lizzie betty carol caroline charlotte chloe claire clare debbie deborah diana donna ellie ellen eva fiona gemma hannah helen holly isla jane janet jackie jo joan joanna judy julia julie kim kelly kirsty maria mary margaret maggie megan meg michelle molly
  nancy natalie nicola nina olivia pam patricia paula rachel rosie ruth samantha sophie sophia stella steph stephanie tina tess vicky victoria wendy zoe zara priya fatima aisha mia ava ella maya nadia olga`.split(/\s+/));
const THINGLY = new Set(THINGS.flatMap(([, l]) => l.flatMap((n) => n.split(' '))));
const KNOWN = /^(?:I|Mr|Mrs|Miss|Ms|Dr|Sir|God|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|English|French|British|Tench|Clerk|Magistrate|Mayor|Constable|Sergeant|Town|Law|No|All|The|Halloween|Valentine)s?$/;
/** A friend of the player's: "Dave", "my mate Jess", "my ex". { name, all: the words that stood for them } or null. */
export function friendIn(text) {
  let m = /\b(?:my|our) (?:(?:best |good |old |little |big |ex-?|mother |father |mum |sister |brother )*)(?:mate|friend|friends|brother|sister|mum|mom|dad|mother|father|wife|husband|ex|boss|neighbou?r|flatmate|housemate|roommate|cousin|uncle|aunt|auntie|nan|gran|granny|son|daughter|girlfriend|boyfriend|dog|cat|boyf|missus|teacher|landlord)(?:['’]s)?(?:[- ]in[- ]law)?(?: ([A-Z][a-z]+))?\b/i.exec(text);
  if (m) { const n = m[1] && /^[A-Z]/.test(m[1]) ? m[1] : null; return { name: n ?? m[0].toLowerCase().replace(/^(?:my|our) /, 'your ').replace(/['’]s$/, ''), all: m[0] }; }
  m = /\b(?:called|named|name is|names) ([A-Za-z]+)\b/i.exec(text); if (m) { const n = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); return { name: n, all: m[0], sort: true }; }
  const words = [...text.matchAll(/[A-Za-z]+/g)], shout = !/[a-z]/.test(text) || words.filter((w) => /^[A-Z]/.test(w[0])).length > Math.max(2, words.length / 2);
  for (const w of words) { const low = w[0].toLowerCase().replace(/s$/, (x) => (NAMES.has(w[0].toLowerCase()) ? x : '')); if (NAMES.has(w[0].toLowerCase()) || (NAMES.has(low) && /['’]/.test(text[w.index + low.length] ?? ''))) return { name: low[0].toUpperCase() + low.slice(1), all: w[0] };
    if (!shout && w.index > 0 && /^[A-Z][a-z]{2,}$/.test(w[0]) && !/[.!?:]\s*$/.test(text.slice(0, w.index)) && !KNOWN.test(w[0]) && !THINGLY.has(w[0].toLowerCase()) && !nounsIn(w[0]).length) return { name: w[0], all: w[0] }; }
  return null;
}
const PARTY = /\b(wi(?:fe|ves|fes)|husbands?|spouses?|women|men|mothers?|mums?|dads?|boss(?:es)?|teachers?|children|kids|parents?|landlords?|customers?)\b/i, ONEOF = { wives: 'wife', wifes: 'wife', women: 'woman', men: 'man', children: 'child', bosses: 'boss' };
/** The jest a text is, or null: { say, laws: [short >> left], words, topic, everyone }. */
export function jest(text) {
  for (const j of JESTS) { if (!j.cue.test(text)) continue; const o = { say: j.say, laws: [], words: false, topic: false, everyone: false };
    for (const l of j.laws) {
      if (l === '@words') o.words = true; else if (l === '@topic') o.topic = o.words = true; else if (l === '@everyone') o.everyone = true;
      else if (l === '@pro') { const key = nounsIn(text).find((n) => /^(?:rat|cat|dog|goose|duck|pig|chicken|goat|horse|gull|fish|animal)$/.test(n.key))?.key ?? 'animal'; o.laws.push(...PRO.map((x) => x.replace('@', key))); }
      else if (l === '@argue' || l === '@asks') { const w = PARTY.exec(text)[1].toLowerCase(), one = ONEOF[w] ?? w.replace(/s$/, ''); o.laws.push(l === '@argue' ? `ban custom words="argue with a ${one}" >> It covers what is said. It decides nothing.` : `require custom words="agree with a ${one}" amt=1t/day >> ${HABIT}`); }
      else if (l === '@obey') { const w = /\b(king|queen|emperor|empress|president|prince|princess|boss|dictator)\b/i.exec(text)?.[1].toLowerCase() ?? 'magistrate'; o.laws.push(/\bold/i.test(text) ? 'require custom words="obey the oldest person" >> ' + HABIT : `require custom words="bow to the ${w}" >> It makes them bow. It crowns nobody.`, ...(/\bold/i.test(text) ? ['subsidise who=elder amt=2c/week >> It pays the old. It gives them no crown.'] : []));
      } else o.laws.push(l); }
    if (/\b(?:drinks?|round|rounds|pints?|beers?|ale|bill|tab|bar)\b/i.test(text) && (o.topic || o.words)) o.laws.push(...BUY);
    return o; }
  return null;
}
export const ROUNDS = BUY;
