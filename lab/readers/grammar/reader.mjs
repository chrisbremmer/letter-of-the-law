// Offline law reader, built as a clause grammar. No network, no dependencies beyond the rule validator.
//   normalise -> sentences -> lift out exceptions, conditions, penalties, times and amounts -> clauses
//   -> chunks (who / must / may not / verb / thing / place) -> a predicate (who does what to whom) -> rules -> validator
import { validateRule } from '../../../proto/compiler/rules.mjs';
import { FORMS, LONG, FN, FILL, LIGHT, verbs } from './lexicon.mjs';

// ---------------------------------------------------------------- 1. normalise
const ONES = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const FRAC = { half: 50, third: 33, quarter: 25, fifth: 20, tenth: 10, twentieth: 5, 'twentieth part': 5, 'tenth part': 10 };
const SLANG = { u: 'you', ur: 'your', r: 'are', ppl: 'people', peeps: 'people', ppls: 'people', every1: 'everyone', evry1: 'everyone', evryone: 'everyone', any1: 'anyone', some1: 'someone', no1: 'nobody', noone: 'nobody', evry: 'every', evrybody: 'everybody', b4: 'before', nite: 'night', nites: 'nights', tonite: 'tonight', gotta: 'have to', gonna: 'going to', wanna: 'want to', cuz: 'because', cos: 'because', coz: 'because', bc: 'because', becuz: 'because', thru: 'through', smth: 'something', n: 'and', pls: 'please', plz: 'please', plase: 'please', xcept: 'except', exept: 'except', thats: 'that is', theres: 'there is', its: 'its', im: 'i am', whos: 'who is', dont: 'do not', doesnt: 'does not', didnt: 'did not', isnt: 'is not', arent: 'are not', wont: 'will not', cant: 'can not', cannot: 'can not', shouldnt: 'should not', mustnt: 'must not', wouldnt: 'would not', couldnt: 'could not', aint: 'is not', havent: 'have not', hasnt: 'has not', youre: 'you are', theyre: 'they are', shud: 'should', hafta: 'have to', atleast: 'at least', alot: 'a lot', til: 'until', till: 'until', em: 'them', o: 'of', w: 'with', max: 'maximum', maximun: 'maximum', min: 'minimum', hrs: 'hours', hr: 'hour', mins: 'minutes', wk: 'week', yr: 'year', nxt: 'next', prohibit: 'prohibit', nor: 'or', whosoever: 'whoever', whomever: 'whoever', nae: 'no', gov: 'town', upon: 'on', whilst: 'while', shalt: 'shall', gaol: 'jail', prison: 'jail', persons: 'people', licence: 'license', licences: 'licenses', licenced: 'licensed', monies: 'money', midday: 'noon', ale: 'ale', loafs: 'loaves', wether: 'whether', grown: 'grown', allways: 'always' };
const fixNums = t => t
  .replace(/\b(twenty|thirty|fou?rty|fifty|sixty|seventy|eighty|ninety)[- ](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => TENS[a] + ONES[b])
  .replace(/\b(twenty|thirty|fou?rty|fifty|sixty|seventy|eighty|ninety)\b/g, a => TENS[a])
  .replace(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\b/g, a => ONES[a])
  .replace(/\b(?:a )?half (?:a )?dozen\b/g, '6').replace(/\b(\d+) dozen\b/g, (_, a) => a * 12).replace(/\b(?:a|one) dozen\b/g, '12')
  .replace(/\b(\d+) hundred(?: and (\d+))?\b/g, (_, a, b) => a * 100 + +(b ?? 0)).replace(/\b(?:a|one) hundred(?: and (\d+))?\b/g, (_, b) => 100 + +(b ?? 0)).replace(/\b(\d+|a|one) thousand\b/g, '1000');
// Idioms that say a plain thing in a roundabout way.
const SAY = [
  [/\bwith (?:a |the |their |his |your )?(?:left |right |bare |own |two |both |2 )*(?:hands?|feet|foot)\b/g, ' bodily'], [/\bmon to fri(?:day)?\b|\bmonday to friday\b/g, 'on weekdays'], [/^( (?:the )?(?:market|tavern|bakery|shops?|granary) open) (?!from|on|at|only)(?=\d)/, '$1 from '], [/^( (?:the )?(?:market|tavern|bakery|shops?|granary)) (?:opening )?hours?(?: are| is|:)? (?:from )?(?=\d)/, '$1 open from '],
  [/^ let (nobody|no [a-z]+)( who [a-z]+)? (?=[a-z])/, ' $1$2 may '], [/^ let (every|each|all|the) ([a-z]+)( who [a-z]+)? (?!of )(?=[a-z])/, ' $1 $2$3 must '], [/^ make ([a-z ]+?) free\b/, ' $1 is free'],
  [/^ (?:if (?:you|they|someone|anyone|a person|he) (?:is|are) not|(?:those|people|anyone|everyone|anybody) (?:who (?:is|are) )?not|anyone (?:other than|but)|all but) (?:a |an |the )*([a-z]+),? (?:you |they |he )?(maynot|must) ([^.]*)/, (_, w, f, r) => ` ${f === 'must' ? 'everyone must' : 'nobody may'} ${r} except for the ${w}`], [/^ (?:any |all |the )?non[ -]?([a-z]+) (maynot|must) ([^.]*)/, (_, w, f, r) => ` ${f === 'must' ? 'everyone must' : 'nobody may'} ${r} except for the ${w}`],
  [/\bfrom (\d{1,2}) ?- ?(\d)/g, 'from $1 to $2'], [/\b(\d{1,2} ?(?:am|pm)?) ?- ?(\d{1,2} ?(?:am|pm)|midnight|noon)\b/g, 'from $1 to $2'], [/\b(open|hours|closed|quiet|curfew)( is| are|:)? (\d{1,2}) ?(?:-|to) ?(\d{1,2})\b/g, '$1 from $3 to $4'], [/ (market|tavern|bakery|shops?|granary) (?:opening )?hours?(?: are| is|:)? /g, ' $1 open '],
  [/\bof (?:the )?catch\b|\b(?:their|his|the|your|a|any) catch\b/g, 'the fish'], [/\beverything sold\b/g, 'the sale of goods'],
  [/\bwhoever (?=(?!is |are )[a-z]+)/g, 'anyone who '], [/\bneither ([a-z ]+?) (?:may|must) /g, '$1 maynot '], [/\b(?:is|are) (?:only )?(?:allowed|permitted|limited to) (?:only )?(?=\d|(?:a|an) (?!lot))/g, 'may have at most '],
  [/^ (?:the |a )?(?:fine|penalty|punishment) for ([^:.,]+?)(?: is|:| must be) (?:a )?(\d+ coins|.*)/, (_, a, b) => ` ${a} means ${/^\d+ coins$/.test(b) ? 'a fine of ' : ''}${b}`], [/^ (jail|banishment|exile|the stocks) for ([^.,]+)/, ' $2 means $1'], [/^([^.:]{3,40}): (?=(?:a )?(?:\d+ coins?(?: fine)?|fine|jail|banish|exile)\b)/, '$1 means '],
  [/\bkeep (?:the |your |our |all )*([a-z]+) (?:clean|tidy)\b/g, 'clean the $1'], [/\bstart work\b/g, 'work'], [/\bbe kept (?:clean|tidy)\b/g, 'be cleaned'], [/\b(?:turn off|put out|blow out|douse|extinguish|snuff(?: out)?|switch off)( (?:all |the |your |their )*(?:lamp|light|candle|lantern|fire)s?)\b/g, 'maynot light$1'], [/^( (?:all |the |every )*(?:lamp|light|candle|lantern|fire)s?) (?:must be |are |to be |be )?(?:out|off)\b/, ' nobody may light$1'],
  [/\bmust maynot\b/g, 'maynot'], [/\bmaynot (?:be )?(?:made|forced|allowed|asked|permitted) to\b/g, 'maynot'], [/\b(must|may|maynot) (?:to|be to) /g, '$1 '],
  [/^ (?:the )?([a-z]+) (?:is|are) (?:off limits|out of bounds|forbidden ground)\b/, ' nobody may enter the $1'],
  [/[,.]? ?\banything (?:over|above|more|extra)(?: than)?(?: (?:that|this|it))? (?:gets?|is|must be) (?:taken|seized|confiscated|forfeit)[^.]*/, ' or forfeit it'], [/[,.] ?(?:anything|any) (?:over|above|more|extra)[^.]*/, ''],
  [/\b(?:quiet|silent) (?:hours?|time)\b/g, 'quiet'], [/^ (?:please )?(?:freeze|hold|fix|set) (?:the )?(?:price|prices|cost) (?:of|for) ([a-z ]+?) (?:at|to) (?=\d)/, ' the price of $1 is '], [/^ (?:freeze|hold|fix|cap) (?:the )?(?:rents?|wages?) (?:at|to) (?=\d)/, m => / wage/.test(m) ? ' wages are ' : ' rent is at most '],
  [/^ (?:please )?(?:keep|stay) (?:out of|away from|off|clear of) /, ' nobody may enter '], [/\b(?:against the law|a crime|an offen[cs]e|not (?:allowed|permitted|lawful|legal|acceptable|tolerated)|no longer (?:allowed|permitted))\b/g, 'banned'],
  [/\b(?:money ?)?lenders\b/g, 'anyone'], [/\bbrawlers\b/g, 'anyone who fights'], [/\bgamblers\b/g, 'anyone who gambles'], [/\bhoarders(?: of ([a-z]+))?\b/g, (_, o) => `anyone who hoards ${o ?? ''}`], [/\b(?:informers|informants|snitches)\b/g, 'anyone who reports'], [/\btrespassers\b/g, 'anyone who trespasses'], [/\bliars\b/g, 'anyone who lies'],
  [/\b(?:owners of (?:empty |the |a |any )*([a-z]+)|(cat|dog|house|boat|horse|pig|goat|chicken|hen) owners)\b/g, (_, a, b) => `anyone who owns ${a ?? b}`], [/\bspread(?:s|ing)? (?:false )?(?:rumou?rs|gossip)\b/g, 'gossip'],
  [/\b(?:kick|throw|turn|force|put|chuck)(?:s|ing)? (?:out (?:the |a |any |their )*(?:tenants?|widows?|famil(?:y|ies)|people|anyone|somebody|lodgers?)(?: with [a-z]+)?|(?:the |a |any |their )*(?:tenants?|widows?|famil(?:y|ies)|people|anyone|you|them|lodgers?) out)(?: (?:of|on) (?:the |her |his |their |your )?(?:own )?(?:house|home|houses|homes|street))?/g, 'evict'],
  [/\bat work\b/g, ''], [/^ (?:the town )?takes? (?=\d+ percent)/, ' tax '], [/\b(every|each|per|any) (?:sack|barrel|bag|bottle|mug|bundle|bolt|crate|loaf|basket|cup|box)s? of /g, '$1 '], [/^ (?:pay |give )?(\d+ coins) (?:for|to) (?:anyone|everyone|whoever|anybody|those|people) (?:who |that )?([^.,]+)/, ' anyone who $2 gets $1 '],
  [/\b(?:takes?|clear|clears) (?:away|out|up) (?:the |their |your |all )*(?:own )?(?:rubbish|waste|trash|litter|guts|mess)\b/g, 'clean'], [/\bwho sees? [^.,]*? must (?:report|tell|inform)\b/g, 'must report'], [/\b(?:anyone|everyone|people|person) single\b|\bsingle (?:people|persons?|folk|men|women)\b/g, 'unmarried people'],
  [/\b[a-z]+ (?:from|of) (?:outside(?: (?:the |this )?(?:town|village|island))?|abroad|out of town|other towns?|elsewhere|another town)\b/g, 'visitors'], [/(?:, | and |, and )?nobody (?:must |may )?(?:goes?|go|be sent|be put) to jail[^.,]*/g, ''], [/\bwith no\b/g, 'without'], [/\bunless (?:they|it|he|she) (?:belongs?|is owned) (?:to|by) /g, 'except for '], [/\b(?:raise|increase|put up|set|hike|push) (?:the |their |his |your )?(rents?|(?:price|cost) of [a-z]+) (?:above|over|beyond|past|higher than|to more than|more than) (?=\d)/g, (_, r) => /rent/.test(r) ? 'charge rent more than ' : `sell ${r.split(' ').at(-1)} for more than `], [/(\bonly [^.]*?),? and not (?:in|at|on|near) (?:the )?[a-z]+/g, '$1'],
  [/^ ((?!who|if|when|every|no|the|pay|tax)[a-z]+(?: [a-z]+){0,3}?) and (?:you|they) (?=must|get|gets|go|pay|lose|spend)/, ' anyone who $1 '],
  [/\bat least once(?: (?:a|per|every) (?:day|week))?\b/g, ''], [/\b(?:once|twice) (?=(?:a|per|every) (?:day|week|month))/g, ''],
  [/\b(?:put|set|lay) (?:down )?(?:rat|mouse) traps\b/g, 'kill rats'], [/^ (?:please )?(?:fix|solve|sort out|sort|deal with|do something about|get rid of|clear out) (?:the |all the )?(rats?|mice|vermin)(?: problem)?\b/, ' kill the $1'],
  [/\b(?:and|then) (?:then )?(?:bring|brings|deliver|delivers|take|takes|carry|carries|hand|hands) (?:it|them|its body|the body|its tail|the tail)(?: in)?(?: (?:to|at|into) (?:the )?[a-z]+)?/g, ''],
  [/\bfrom (?:the )?(?:town(?:~)?|public) (?:purse|treasury|funds?|coffers|chest)\b|\b(?:payable )?(?:in)?to (?:the )?(?:town(?:~)? )?(?:purse|treasury|coffers|chest|public funds)\b/g, ''], [/\bthe (?:town )?(?:treasury|council|purse) (?=(?:must|shall )?(?:pay|pays|give|gives|offer|offers)\b)/g, 'the town '],
  [/\b(?:while |when )?(?:they are |he is )?(?:on|during) (?:duty|the job|watch|shift|their shift|their watch)\b/g, ''], [/\b(?:while|when) (?:they are )?working\b|\bduring they are working\b/g, ''],
  [/\bat no (?:charge|cost)\b/g, 'free'], [/\b(?:is|are|must be) entitled to (?=\d|a |an |one )/g, 'gets '], [/\bhas (?:the |a )?right to (?=\d|a |an )/g, 'gets '],
  [/\b(?:longer|bigger|larger|wider|taller) than \d+ (?:inches|inch|feet|foot|paces|yards|hands|fingers)\b/g, 'large'], [/,[^,.]{3,40} included\b/g, ''], [/\bwithin \d+ (?:paces|yards|feet|steps) of\b/g, 'near'], [/\bwithin (?:\d+|a|an) (?:day|week|hour|month|year)s?(?: of [a-z ]+)?\b/g, ' timely'],
  [/\blit ((?:in|on|at) the [a-z ]+? )?(?:at|from) ([a-z0-9 ]+?) and (?:put out|extinguished|doused|out) (?:at|by) /g, 'lit $1 from $2 until '], [/\b(close|closes|shut|shuts|closed) (?:at|by|from) ([a-z0-9 ]+?)(?: (?:each|every) (?:night|day|evening))?,? and (?:must |maynot |does not |not )?(?:re)?opens? (?:again )?(?:at|before|until) /g, (_, c, h) => `${c} from ${h}${/^\d+( oclock)?$/.test(h) ? ' at night' : ''} until `], [/\bopens? (?:at|from) ([a-z0-9 ]+?) and (?:must )?(?:closes?|shuts?) (?:at|by) /g, 'may only open from $1 until '],
  [/^ (pay|give|reward|fine) ((?:anyone|everyone|whoever|anybody|those|people) (?:who )?[^.,]*?) (?:with )?(\d+ coins)/, (_, v, w, n) => ` ${w} ${v === 'fine' ? 'pays a fine of' : 'gets'} ${n} `], [/(?:,? and|[.,;]+) ?(?:anyone|whoever|anybody|those) (?:who )?(?:does|do|disobeys?|breaks? (?:this|the) (?:law|rule)|is caught)(?: so| this| it)?,? /g, ' or '],
  [/\b(?:be in bed|go to bed|be asleep|be tucked in)\b/g, 'sleep'], [/\bbelongs? to the (?:town|council|village|island)\b/g, 'goes to the granary'], [/\b(?:roam|wander|stray|run loose|run free|run wild|run)(?: (?:around|about|free|loose))?(?: (?:in|on|through|into|across))? (?=the |our )/g, 'be in '],
  [/\bdo (?:their|there|his|your) (?:jobs?|duty|duties|work)\b/g, 'work'], [/^ (?:everyone |people |everybody )?(?:must )?(?:just )?be (?:more )?(?:nice|kind|polite|civil|friendly)(?: to (?:each ?other|one another|everyone|people|others))?/, ' nobody may insult '], [/^ (?:the |all )*(?:rats|mice|vermin) must (?:die|go|be gone)\b/, ' everyone must kill rats'],
  [/\b(?:lit|lighted|burning) (?=(?:lamp|lantern|candle|torch)s?\b)/g, ''], [/\bthe same day\b/g, ''], [/\bthe poor box\b/g, 'the poor'], [/, only ((?:in|inside|at|on) (?:the )?[a-z]+)(?: (?:is|are) (?:ok|okay|allowed|fine|permitted))?/g, ' except $1'],
  [/\bonly with (?:the |a |written |prior )*(?:permission|license|permit)\b(?: (?:of|from) (?:the |a )?[a-z]+)?/g, 'with a license'], [/\bwithout (?:the |a |any |written |prior )*(?:permission|license|permit)\b(?: (?:of|from) (?:the |a )?[a-z]+)?/g, 'without a license'],
  [/\bbefore (?:they|you|he|she|we|i|everyone|going) (?:go |goes )?(?:to )?(?:sleep|bed)\b/g, 'at night'], [/\bbefore (?:they|you|he|she|we) (?:go|goes) home\b/g, ''], [/\bbefore (?:the )?(?:snow|winter|storms?|cold|rain) (?:comes?|arrives?|sets? in|falls?)\b/g, ''],
  [/\btakes? (?:a |their |it in )?turns?(?: (?:at|to|in))?\b/g, 'must'], [/^ bedtime (?:for ([a-z ]+?) )?is (?:at )?(\d+)(?: for ([a-z]+))?/, (_, a, n, b) => ` ${a ?? b ?? 'everyone'} must sleep at ${n}`],
  [/^( [a-z ,]*\b(?:knives|swords|weapons|hooks|tools|axes|blades)\b[a-z ,]*?) (?:must be|gets?|are|must) (?:locked|put) (?:away|up)\b/, '$1 are banned'],
  [/\bwithout (?:any )?(?:money|pay|wages|charge|payment|being paid)\b|\bfor (?:free|nothing|no pay)\b(?= *[,.]| *$)/g, 'unpaid'],
  [/\b(?:who (?:is|are|gets?|get) )?(?:caught|found|seen|discovered|convicted of|guilty of|found guilty of)(?: guilty of)? (?=(?:drunk )?(?!during|evening|morning)[a-z]+ing\b)/g, 'who '], [/, if caught\b|\bif (?:you are |they are |he is )?caught\b(?! )/g, ''],
  [/\b(?:with|having|holding|owning|who has|who have|who own|who owns) (?=(?:more than|over|at least|less than|under|fewer than|above) \d+ )/g, 'who own '], [/\bpeople who (?:really |actually |truly )?(?:need|can not afford|maynot afford|lack|have no)[a-z ]*?(?= *[,.]| *$| must| may)/g, 'the poor'],
  [/\btake (?:what|things that|anything that) (?:is not|are not|does not belong to|do not belong to|belongs to)(?: (?:his|yours|theirs|hers|their own|you|them|him|others?|someone else))?/g, 'steal'], [/\bevery day but (?:the )?(?:seventh|last)(?: day)?\b/g, 'every day except on sunday'],
  [/\b(?:out|outside) of (?=(?:the|their|his|a|town)\b)/g, 'outside '], [/\binside of\b/g, 'inside'], [/\bnear of\b/g, 'near'], [/\bin front of (?:the |his |her |their |your |his or her )?(?:own )?[a-z]+\b/g, ''], [/\bbefore (?:his|her|their|his or her) own (?:front )?door\b/g, ''],
  [/\b(pays?|costs?) (\d+)(?= *[,.;]| *$)/g, '$1 $2 coins'], [/\bbe come\b/g, 'come'], [/\bhands? over\b|\bhands? out\b/g, 'give'], [/^ who (?=[a-z]+ )/, ' anyone who '], [/\b(\w+) no (open|sell|buy|work|enter|sleep)\b/g, (m, a, b) => /^(and|or|but|say|is|are)$/.test(a) ? m : `${a} maynot ${b}`],
  [/\bon (?:pain|penalty) of\b/g, 'on pain of'], [/ and not (?:in|at|on|near) (?:the )?[a-z]+/g, m => m.replace(' and', ', but')], [/\b(?:a )?day'?s? off\b/g, 'dayoff'], [/\bno ?where (?:else )?(?:except|but)\b/g, 'only'],
  [/\b(?:maximum|minimum) (?:price|cost) (?:of|for) ([a-z ]+?) (?:is|must be) (?=\d)/g, (m, o) => `price of ${o} is ${m.slice(0, 7)} `], [/\bnobody else\b/g, 'nobody'], [/\bfor 1 day of work\b|\bfor (?:a|each|every|1) day~? (?:of )?work\b/g, 'a day'],
];
export function normalise(t) {
  t = ` ${t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’`´]/g, "'").replace(/[“”"]/g, ' ')} `;
  t = t.replace(/\b([ap])\.\s?m\b\.?/g, '$1m').replace(/24\/7/g, ' all day and night ').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/\be\.g\.|\bi\.e\.|\betc\b\.?/g, ' ')
    .replace(/\s\(([^()]*)\)/g, ' , $1 ,').replace(/[()*_#~]/g, ' ').replace(/\s[-–—]+\s|—/g, ' , ').replace(/\b(\d{1,2})[:.](\d\d)\s?(am|pm)?\b/g, (_, h, m, a) => (+m >= 30 ? +h % 12 + 1 : h) + (a ?? ' oclock'));
  t = t.replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not').replace(/\bain't\b/g, 'is not').replace(/n't\b/g, ' not').replace(/\blet's\b/g, 'let us')
    .replace(/\b(it|that|there|he|she|who|what|here|everyone|everybody|nobody|where)'s\b/g, '$1 is').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would').replace(/\bi'm\b/g, 'i am')
    .replace(/\bo'?\s?clock\b/g, 'oclock').replace(/\b(\w+?)(?:'s|(?<=s)')(?=\W)/g, (m, w) => /^(day|days|week|weeks|month|months|year|years|today)$/.test(w) ? w : `${w}~`).replace(/'/g, '');
  t = t.replace(/[a-z0-9]+/g, w => Object.hasOwn(SLANG, w) ? SLANG[w] : w);
  t = t.replace(/\bno[- ]?(one|body)\b/g, 'nobody').replace(/\bevery (one|body)\b(?! of| in )/g, 'everyone').replace(/\bany (one|body)\b(?! of)/g, 'anyone').replace(/\bnot (?:a single )?(?:any ?one|a soul|any person)\b/g, 'nobody').replace(/\bnone\b(?! of)/g, 'nobody');
  t = fixNums(t);
  t = t.replace(/[£$€](\d+)/g, '$1 coins').replace(/\b(\d+)\s?(?:c|p|d)\b/g, '$1 coins').replace(/\btwopence\b/g, '2 coins').replace(/\bthreepence\b/g, '3 coins').replace(/\bsixpence\b/g, '6 coins').replace(/\ba (?:few|couple of|couple) (?=coins|pence|pennies)/g, '2 ')
    .replace(/\b(?:gold|silver|copper|bronze) (?:coins?|pieces?)\b/g, 'coins').replace(/\b(a|an|one|single|per|every|each) (?:penny|coin|copper|shilling|quid|ha?penny|farthing|crown|bit of gold|gold)\b/g, (_, a) => /per|every|each/.test(a) ? `${a} coin` : '1 coin').replace(/\b(?:pennies|pence|penny|crowns?|shillings?|coppers|quid|bucks|golds?|farthings?)\b/g, 'coins').replace(/(?<=\d )coin\b/g, 'coins');
  t = t.replace(/\b(\d+)\s*(?:%|percent\b|per cent\b)/g, '$1 percent').replace(/\b1 coins in (?:every |the )?(\d+)\b(?: they (?:make|earn|sell))?/g, (_, n) => `${Math.round(100 / n)} percent`).replace(/\b(?:one|1) coins in the coins\b/g, '8 percent')
    .replace(/\b(?:one|1) (\w+ )?(?:in|of|out of|from) (?:every |each )?(\d+)(?: \1)?\b(?! days| hours| weeks)/g, (_, x, n) => `${Math.round(100 / n)} percent ${x ? 'of ' + x : ''}`)
    .replace(/\b(\d+) (tenths|quarters|thirds|fifths)\b/g, (_, n, f) => `${Math.min(100, n * FRAC[f.slice(0, -1)])} percent`)
    .replace(/\b(?:a|an|one|1) (third|quarter|fifth|tenth part|tenth|twentieth part|twentieth)\b/g, (_, f) => `${FRAC[f]} percent`).replace(/\bhalf[- ](?:the )?price\b/g, 'half_price').replace(/\b(?:a |one )?half (?=(?:the|of|their|there|his|its|your|all) )/g, '50 percent of ');
  t = t.replace(/\bone (?=(?:[a-z]+ ){0,2}?(?:hours?|weeks?|days?|months?|years?|loaf|sack|barrel|mug|bottle|cat|dog|rat|fish|bundle|portion|cheese|night|house|hat|boat|hen|chicken|lamp|candle|lantern|pig|goat|shop|stall|bread|egg|cup|meal|ale|item|bag|basket|per|each|person|at a time)\b)/g, '1 ');
  // the many ways of saying must, may and may not
  t = t.replace(/\b(must|can|may|shall|should|will) (not )?to\b(?= [a-z])/g, '$1 $2').replace(/\s+/g, ' ')
    .replace(/\b(?:it|this) (?:is|shall be|will be) (?=(?:strictly |hereby |now )?(?:forbid|illegal|prohibit|unlawful|against the law|not (?:allowed|permitted|lawful|legal)|a crime|an offen[cs]e|compulsory|obligatory|mandatory|required|necessary))/g, 'is ')
    .replace(/(?<=^ |[,.;!?:] )(?:is |it shall be |are )?(?:strictly |hereby |now )?(?:forb?id?den|forbiden|illegal|prohibit(?:ed)?|unlawful|against the law|not (?:allowed|permitted|lawful|legal)|a crime|an offen[cs]e)(?: for (?:the |any |an |a )?([a-z]+))? to\b/g, (_, w) => ` ${!w || /^(any|every)|people/.test(w) ? 'nobody' : 'the ' + w} maynot`)
    .replace(/(?<=^ |[,.;!?:] )(?:is )?(?:compulsory|obligatory|mandatory|required|necessary)(?: for (?:the |any |all |every )?([a-z]+))? to\b/g, (_, w) => ` ${w ?? 'everyone'} must`)
    .replace(/\b(?:is|are|be|shall be|will be)? ?(?:not|never|no longer) (?:be )?(?:allowed|permitted|supposed|able|to be allowed|to be permitted|entitled|authori[sz]ed) to\b/g, ' maynot')
    .replace(/\b(?:is|are|shall be|will be) (?:hereby |strictly |now )?(?:forbidden|forbiden|banned|prohibited|barred|not allowed|stopped|disallowed) from (?=the |any |all |our )/g, ' maynot enter ').replace(/\b(?:is|are|shall be|will be) (?:hereby |strictly |now )?(?:forbidden|forbiden|banned|prohibited|barred|not allowed|stopped|disallowed) (?:to|from)(?= [a-z]+)/g, ' maynot')
    .replace(/\b(?:shall |will |must )?(?:is |are |be )?(?:only )?(?:allowed|permitted|entitled|free|welcome) to\b(?! (?:\d|a|an|one) )/g, m => /only/.test(m) ? ' may only' : ' may')
    .replace(/\b(?:do|does|did|need|needs) not (?:have to|need to|have)\b(?= (?:to )?[a-z])/g, ' neednot').replace(/\bneednot to\b/g, 'neednot')
    .replace(/\b(?:must|will|shall|should|would|may|might|do|does) (?:have to|need to)\b/g, ' must')
    .replace(/\b(?:has to|have to|need to|needs to|have got to|has got to|got to|(?:is|are) (?:required|obliged|bound|supposed|expected|made|obligated) to|ought to|shall be required to|had better|better)\b/g, ' must').replace(/\b(?:is|are) not to (?=[a-z]+)/g, ' maynot ').replace(/\b(is|are) to (?=[a-z]+)(?! the)/g, ' must ')
    .replace(/\b(?:must|shall|should|will|would|can|could|may|might|do|does) (?:absolutely |hereby |also |ever |now )?(?:not|never)\b|\bcan no longer\b|\bmay no longer\b|\bnever (?:may|shall|must|can)\b/g, ' maynot').replace(/\bmaynot (?:be allowed|be permitted|ever|under any circumstances)(?: to)?\b/g, 'maynot').replace(/\bmaynot (?:must|to)\b/g, 'maynot')
    .replace(/\b(?:must|shall|should|will)\b/g, 'must').replace(/\b(?:may|can|might|could)\b(?! (?:day|the \d))/g, 'may').replace(/\bmust also\b/g, 'must').replace(/\bmay also\b/g, 'may').replace(/\bmay only\b/g, 'only may')
    .replace(/\bmust only\b/g, 'only may').replace(/\bmust be (?:allowed|permitted) to\b/g, 'may')
    .replace(/\b(?:the town|we|i|you) (?:forbids?|prohibits?|bans?)\b/g, 'ban').replace(/\bi (?:want|would like|wish|demand|declare|decree|order)(?: that| it)?(?= (?:every|all|no|each|the))/g, '').replace(/\bmake sure(?: that)?\b|\bensure(?: that)?\b|\bsee to it that\b/g, '').replace(/^ (?:(?:from now on|henceforth|please|hereby|ok|okay|new law|by order of [a-z ]+?(?=,)|by law|hear ye|oyez|verily|from this day (?:forth|forward|on|onwards)|(?:let )?(?:it )?be it (?:known|enacted|decreed|resolved) that|let it be known that|it is (?:decreed|ordered|declared) that|i (?:think|believe|say|feel|reckon|propose|suggest)(?: that)?|(?:the )?(?:new )?(?:law|rule)(?: is| no)?(?: \d+)?(?=:)|(?:can|could|may|should) we(?: all)?(?: please)?|why do not we|what if|we should|we must|we need to)[ ,:]+)+/, ' ')
    .replace(/\b(?:there )?(?:must|is) (?:to )?be no\b/g, 'no').replace(/\bthere (?:must|will) be (?:a|an)\b/g, 'there is a').replace(/\bthere is no\b/g, 'no').replace(/\blet there be no\b/g, 'no')
    .replace(/\bdo not let (?:any |the )?(\w+)/g, (_, w) => w === 'anyone' ? 'nobody may' : `${w} maynot`).replace(/\b(\w+day)s? is a day off(?: for (.*?))?(?=[,.;!]|$| except)/g, (_, d, w) => `${w ?? 'everyone'} maynot work on ${d}`).replace(/\b(\w+) gets? (\w+day)s? off\b/g, '$1 maynot work on $2')
    .replace(/\bin (?:the|her|his|their) possession\b/g, '').replace(/\bin the case of\b/g, 'in').replace(/\bby (\d)/g, 'by $1').replace(/\bincase\b/g, 'in case').replace(/\bno more than one (?=[a-z])/g, 'no more than 1 ').replace(/\b(more|less|fewer|over|least|most|than|only|maximum|minimum|under) one (?=[a-z])/g, '$1 1 ')
    .replace(/\bno (\d)/g, 'no $1');
  t = t.replace(/\s+/g, ' ');
  for (const [re, to] of SAY) t = t.replace(re, to);
  return t.replace(/&/g, ' and ').replace(/[^a-z0-9~_.,;:!?\s-]/g, ' ').replace(/(?<=[a-z])-(?=[a-z])/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ');
}

// ---------------------------------------------------------------- 2. times
const NAMED = { midnight: 0, noon: 12, dawn: 6, sunrise: 6, sunup: 6, daybreak: 6, 'first light': 6, dusk: 20, sunset: 20, sundown: 20, 'the sun goes down': 20, 'the sun go down': 20, 'the sun sets': 20, 'the sun comes up': 6, 'the sun rises': 6, 'the sun is up': 6, dark: 20, 'gets dark': 20, 'it gets dark': 20, 'it is dark': 20, nightfall: 20, breakfast: 7, lunch: 12, lunchtime: 12, supper: 18, suppertime: 18, dinner: 18, 'dinner time': 18, teatime: 17, bedtime: 20, 'closing time': 18, evening: 18, morning: 6, night: 21 };
const AP = '(?: ?(am|pm|at night|in the morning|in the afternoon|in the evening|in the night|of the night|of the morning|each night|at nights))?';
const HR = `(?:the hours? of )?(${Object.keys(NAMED).sort((a, b) => b.length - a.length).join('|')}|\\d{1,2})(?: ?oclock)?${AP}`;
const NOTNUM = '(?! ?(?:coins|percent|people|hours|weeks|days|months|years|[a-z]+ of|loaves|sacks|barrels|mugs|\\d|cats|dogs|fish|rats))';
const DAYW = { monday: 'mon', mon: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu', friday: 'fri', saturday: 'sat', sunday: 'sun', sabbath: 'sun', weekend: 'weekend', weekday: 'weekday', 'market day': 'market_day', 'festival day': 'festival', 'festival night': 'festival', 'feast day': 'festival', feast: 'festival', festival: 'festival', 'holy day': 'holy_day', holiday: 'holy_day' };
const DAYRE = `(?:${Object.keys(DAYW).sort((a, b) => b.length - a.length).join('|')})s?`, WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const ampm = ap => !ap ? null : /am|morning/.test(ap) ? 'am' : /night/.test(ap) ? 'night' : 'pm';
function clock(w, ap, dflt) {
  if (w in NAMED) return NAMED[w];
  let n = +w; if (n > 24) return null; if (n > 12) return n % 24;
  ap = ampm(ap) ?? dflt;
  return ap === 'am' ? n % 12 : ap === 'pm' ? n % 12 + 12 : ap === 'night' ? (n <= 5 || n === 12 ? n % 12 : n + 12) : n;
}
// Lifts every time out of the text; each becomes a mark @tN. rel says how it was put: "closes at", "before", "after", "between".
function takeTime(s, C) {
  const mark = o => { C.t.push(o); return ` @t${C.t.length - 1} `; };
  const cut = (re, f) => { s = s.replace(new RegExp(re, 'g'), (...m) => { const r = f(...m); return r ? mark(r) : m[0]; }); };
  cut(`\\b(?:(?:in|on|during) )?(?:every day|all year|any time|the day|daily)?,? ?(?:between |from )(?:the hours of )?${HR} (?:and|to|until|through) ${HR}\\b`, (_, a, p, b, q) => {
    let pa = ampm(p), pb = ampm(q); const na = /\d/.test(a), nb = /\d/.test(b);
    if (na && nb && !pa && !pb) { const x = +a, y = +b; if (x > 24 || y > 24) return; return { rel: 'in', h: x > 12 || y > 12 ? [x % 24, y % 24] : x < y ? (x < 6 ? [x + 12, y + 12] : [x, y]) : [x % 12 + (x >= 6 && y < 6 ? 0 : 12), y % 12 + (x >= 6 && y < 6 ? 12 : 0)] }; }
    let y = clock(b, q, pa), x = clock(a, p, nb ? (pb === 'pm' && +a < +b ? 'pm' : null) : null);
    if (na && !pa && !nb) x = clock(a, null, NAMED[b] === 0 || +a < 5 ? 'pm' : 'am');
    if (nb && !pb && !na) y = +b % 12 + (NAMED[a] < 12 && +b < 6 || NAMED[a] === 12 ? 12 : 0);
    return x != null && y != null && x !== y ? { rel: 'in', h: [x, y] } : null; });
  s = s.replace(new RegExp(`\\b(\\d{1,2}) (?:to|until) (\\d{1,2})\\b${NOTNUM}(?: every (?:day|afternoon))?`, 'g'), (m, a, b) => +a > 12 || +b > 12 ? m : mark({ rel: 'in', h: +a < +b ? (+a < 6 ? [+a + 12, +b + 12] : [+a, +b]) : [+a, +b + 12] }));
  cut(`\\b(?:after|past) ${HR} (?:and|or) (?:before|until) ${HR}\\b${NOTNUM}`, (_, a, p, b, q) => ({ rel: 'in', h: [clock(a, p, 'pm'), clock(b, q, 'am')] }));
  cut(`\\bbefore ${HR} (?:and|or) after ${HR}\\b${NOTNUM}`, (_, a, p, b, q) => ({ rel: 'in', h: [clock(b, q, 'pm'), clock(a, p, 'am')] }));
  cut(`\\b(?:when|while|once|if|after|past) (?:the sun (?:goes|go|is|has gone) down|it (?:is|gets|has got|goes) dark|the sun sets?)\\b`, () => ({ rel: 'after', h: 20, soft: 1 }));
  cut(`\\b(?:any time )?(?:after|past|later than|from|as of|starting at)(?: about| around)? ${HR}\\b${NOTNUM}(?: onwards?)?(?: (?:every|each) (?:night|day|evening))?`, (_, a, p) => { const h = clock(a, p, +a >= 12 ? null : 'pm'); return h == null ? null : { rel: 'after', h, soft: 1 }; });
  cut(`\\b(?:before|earlier than|until|up to(?= ?(?:midnight|noon|dusk|dawn|dark|sun|\\d+ ?(?:am|pm|oclock))))(?: about| around)? ${HR}\\b${NOTNUM}`, (m, a, p) => { const h = clock(a, p, /until/.test(m) ? (+a < 6 || +a === 12 ? 'pm' : null) : +a < 5 || +a === 12 ? 'pm' : 'am'); return h == null ? null : { rel: 'before', h, soft: 1, word: /until/.test(m) ? 'until' : 'before' }; });
  cut(`\\b(?:at|by|no later than)(?: about| around)? ${HR}\\b${NOTNUM}(?: (?:sharp|every|each|on the dot)(?: (?:night|day|evening|morning))?)?`, (m, a, p) => /^(night|morning|evening|dark)$/.test(a) && /^at/.test(m) ? null : ({ rel: /^at/.test(m) ? 'at' : 'by', w: a, ap: ampm(p), h: clock(a, p, null) }));
  cut(`\\b(?:at |during the |by |all |in the |through the |during |over |every |each |the whole |late at |per |a |all the |of the )?(?:day and )?(?:nights?|night time|nighttime)\\b(?! watch| in jail| in the cell|s? in )`, m => /\b(?:per|a|each|every) /.test(m) ? null : /day and/.test(m) ? { all: 1 } : { rel: 'in', h: [21, 6], soft: 1, period: 1 });
  cut(`\\b(?:in the |during the |every |each |in |on the |of a |by )(morning|afternoon|evening|daytime|daylight|day time)s?\\b|\\b(mornings|daylight|daytime|evenings)\\b|(?<=@t\\d+ |day )(morning|afternoon|evening|night)\\b`, (_, a, b, c) => ({ rel: 'in', h: { morning: [6, 12], afternoon: [12, 18], evening: [18, 22], night: [21, 6] }[(a ?? b ?? c).replace(/s$/, '')] ?? [6, 20], period: 1, soft: 1 }));
  cut(`\\b(?:on |at |during |over |from |every |each |in |through )?(?:the |a |any |all )?(monday|tuesday|wednesday|thursday|friday|saturday) (?:to|through|until) (monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b`, (_, a, b) => { const i = WEEK.indexOf(DAYW[a]), j = WEEK.indexOf(DAYW[b]); return { days: i === 0 && j === 4 ? ['weekday'] : i < j ? WEEK.slice(i, j + 1) : [...WEEK.slice(i), ...WEEK.slice(0, j + 1)] }; });
  cut(`\\b(?:on |at |during |over |every |each |in |for )?(?:the |a |any |all |every |each )*(${DAYRE}(?: ?(?:,|and|or|, and|, or) (?:on )?(?:the )?${DAYRE})*)\\b(?! off)`, (_, l) => ({ days: [...new Set(l.split(/ ?(?:,|and|or) ?/).map(x => x.replace(/^(on|the) /, '').trim()).filter(Boolean).map(x => DAYW[x] ?? DAYW[x.replace(/s$/, '')]))].filter(Boolean) }));
  cut(`\\b(?:in|during|over|throughout|all|every|each)? ?(?:the )?(spring|summer|autumn|fall|winter|harvest|january|february|december|july|august)(?:time)?\\b(?! (?:down|over))`, (m, a) => /^fall/.test(m.trim()) ? null : { season: { fall: 'autumn', harvest: 'autumn', january: 'winter', february: 'winter', december: 'winter', july: 'summer', august: 'summer' }[a] ?? a });
  cut(`\\b(?:(?:in|during|when|while|if|whenever|on) )?(?:there is |it is |it |is )?(?:a |the |any |bad |heavy |strong )*(rain|storm|fog|snow|wind|heat ?wave|hot weather)(?:s|ing|y|ed)?(?: days?| weather)?\\b(?: down)?(?= |,|\\.|$)`, (m, a) => /^(rain|snow)$/.test(m.trim()) && !/\b(in|when|if|during)\b/.test(m) ? null : { weather: a.startsWith('h') ? 'heat' : a === 'wind' ? 'storm' : a, bare: !/^(in|during|when|while|if|whenever|on)\b/.test(m.trim()) });
  return s;
}
// Turn the marks of one clause into { when, guess }. ctx: 'close' | 'open' | 'home' | 'only' | ''.
function settle(ids, C, ctx) {
  const w = {}, g = [];
  for (const i of ids) {
    const t = C.t[i]; if (!t || t.all) continue;
    if (t.days) w.days = [...new Set([...(w.days ?? []), ...t.days])];
    if (t.season) w.season = t.season;
    if (t.weather) w.weather = t.weather;
    if (!t.rel) continue;
    let h = null;
    if (t.rel === 'in') { h = t.h; if (t.period) g.push(`hours ${h[0]} to ${h[1]}`); }
    else {
      let x = t.h; if (x == null) continue;
      if ((t.rel === 'at' || t.rel === 'by') && /\d/.test(t.w) && !t.ap && x <= 12) x = ctx === 'open' ? (x <= 4 ? x + 12 : x) : ctx === 'get up' ? x : x === 12 ? 12 : x + 12;
      if (t.ap === 'pm' && x < 12) x += 12;
      if (ctx === 'close' && t.rel === 'before') { h = [x, 6]; if (x === 6) h = null; g.push('the hour it ends'); }
      else if (ctx === 'open') { h = [x, x < 12 ? 18 : 0]; g.push('the closing hour'); }
      else if (ctx === 'only') { h = t.rel === 'before' ? [x <= 6 ? 0 : 6, x] : [x, 0]; g.push(t.rel === 'before' ? 'the hour it starts' : 'the hour it ends'); if (h[0] === h[1]) h = [x, 6]; }
      else if (ctx === 'back' && t.rel === 'before') { h = [x, 6]; g.push('the hour it ends'); }
      else if (t.rel === 'before') { h = ctx === 'must' ? [6, x] : [0, x]; if (h[0] === h[1]) h = [0, x]; if (!x) h = ctx === 'must' ? [20, 0] : [6, 0]; g.push('the hour it starts'); }
      else if (ctx === 'home' && t.rel === 'before' ) h = [x, 6];
      else if (t.rel === 'at' && !ctx) { h = [x, (x + 1) % 24]; g.push('how long it lasts'); }
      else if (t.rel === 'by' && ctx === 'must') { h = [6, x]; if (h[0] === h[1]) h = [5, 6]; g.push('the hour it starts'); }
      else { h = [x, x === 6 ? 12 : x < 6 ? 6 : 6]; g.push('the hour it ends'); }
    }
    if (h && h[0] !== h[1]) { if (w.hours) { if (t.period) continue; if (!C.t[ids[0]].period) g.push('CLASH'); w.hours = h; g.splice(0, g.length - 1); } else w.hours = h; }
  }
  return { when: Object.keys(w).length ? w : null, guess: g };
}

// ---------------------------------------------------------------- 3. amounts
const BOX = 'loaf|loaves|sacks?|barrels?|mugs?|bottles?|bundles?|portions?|cups?|baskets?|pieces?|items?|pounds?|crates?|kegs?|pints?|bags?|glass(?:es)?|bowls?|jugs?|buckets?|bushels?|wheels?|bolts?|carts?|cartloads?|loads?|lots?';
const GT = 'more than|over|above|in excess of|exceed(?:s|ing)?|beyond|greater than|higher than|longer than|larger than|bigger than|older than|dearer than|past', LT = 'less than|under|below|fewer than|lower than|cheaper than|shorter than|younger than|smaller than';
const LTE = `no more than|not more than|(?:not|maynot|may not) (?:to )?exceed(?:ing)?|no higher than|no greater than|no longer than|no larger than|at most|at the most|up to|maximum(?: of| is)?|a maximum(?: of)?|a limit of|the most|not over|not above|no bigger than|no dearer than`, GTE = `at least|no less than|not less than|no fewer than|not fewer than|no lower than|minimum(?: of| is)?|a minimum(?: of)?|at the least|not under|not below`;
const PERW = `(?: ?(?:per|a|an|each|every|for each|for every|in a|in any|in every|in one|in 1|in|to the|by the|on every|in any one|1) ((?:single|dead|whole) )?(day|night|week|month|year|person|head|household|family|sale|${BOX}|rat|gull|cat|dog|fish|hour|time|customer|adult|child|afternoon|morning|evening|tail|bird|animal|boat|ship|house|visit|resident|shop)s?\\b)`;
const perOf = p => !p ? null : { night: 'day', afternoon: 'day', morning: 'day', evening: 'day', head: 'person', customer: 'person', adult: 'person', resident: 'person', child: 'person', visit: 'day', hour: null, time: null, household: 'hh', family: 'hh', day: 'day', week: 'week', month: 'month', year: 'year', person: 'person', sale: 'sale' }[p] ?? 'item';
function takeAmt(s, C) {
  const re = new RegExp(`\\b(?:(${LTE})|(${GTE})|(${GT})|(${LT}))? ?(?:a |an |the |only |just |about |exactly )?(?:sum of |rate of )?(\\d+)(?: (coins|percent|hours?|people|persons|men|guests|customers|residents|adults))?\\b( or (?:less|fewer|under|below|lower)(?! \\d)| maximum| at most| or (?:more|over|above|higher)(?! \\d)| minimum| at least)?((?:${PERW}){0,2})( or (?:less|fewer|under)| maximum| at most| or more| minimum| tops)?`, 'g');
  s = s.replace(/\b(?:a|an) (?=(?:loaf|cup|bottle|mug|sack|barrel|bowl|meal|bag|bundle|portion|fish|egg)\b(?: of [a-z]+)? (?:a|per|each|every) (?:day|week|month|night))/g, '1 ');
  s = s.replace(re, (all, lte, gte, gt, lt, n, unit, suf, per, _a, _b, suf2) => {
    suf ??= suf2; n = +n;
    const cmp = lte || suf && /less|fewer|under|below|lower|most|max|tops/.test(suf) ? 'lte' : gte || suf ? 'gte' : gt ? 'gt' : lt ? 'lt' : null;
    const u = !unit ? 'item' : unit === 'coins' ? 'coin' : unit === 'percent' ? 'pct' : /hour/.test(unit) ? 'hour' : 'person';
    const ps = [...(per ?? '').matchAll(new RegExp(PERW, 'g'))].map(m => m[2]);
    const pers = ps.map(perOf).filter(Boolean), time = pers.find(p => /day|week|month|year/.test(p)), it = ps.find(p => perOf(p) === 'item');
    const a = { n, unit: u, cmp, per: time ?? pers.find(p => p !== 'hh') ?? null, hh: pers.includes('hh') || undefined, each: ps.some(p => p === 'person' || p === 'head'), of: it && !new RegExp(`^(?:${BOX.replace('loaf|loaves|', '').replace('pints?|', '')})$`).test(it) ? it : null, only: /\b(only|just)\b/.test(all) || undefined, hr: ps.includes('hour') || undefined };
    C.a.push(a); return ` @a${C.a.length - 1} ${a.of ?? ''} `;
  });
  // "2 loaves of bread a day": the period stands after the thing
  s = s.replace(new RegExp(`(@a(\\d+) +(?:(?:${BOX}) )?(?:of )?(?:[a-z]+ ){1,3}?)(?:(?:per|a|an|each|every|for each|for every|in a|in any|to every|to each) )(day|night|week|month|year|person|head|household|family|morning|evening)(?: (?:per|a|each|every) (day|week|month|night))?\\b`, 'g'), (all, pre, i, p, q) => { const a = C.a[i], x = perOf(p), y = perOf(q); if (/ (must|may|maynot|and|or) /.test(pre)) return all; for (const z of [x, y]) if (z === 'hh') a.hh = true; else if (z && z !== 'person' && (!a.per || a.per === 'item' || a.per === 'person')) a.per = z; else if (z === 'person') a.each = true; return pre; });
  s = s.replace(/\b(daily|weekly|monthly|yearly|annually|(?:per|a|each|every) (?:single )?(?:day|night|week|month|year|morning|evening)|every day|on a daily basis)\b/g, m => { const p = /da|night|morn|even/.test(m) ? 'day' : /week/.test(m) ? 'week' : /month/.test(m) ? 'month' : 'year'; const a = C.a.at(-1); if (a && (!a.per || a.per === 'item')) a.per = p; else C.per ??= p; return ' '; });
  s = s.replace(/\beach\b(?=\s*(?:[.,;]|$|on|at|until|per))/g, () => { const a = C.a.at(-1); if (a) a.each = true; return ' '; });
  if (C.a.length) s = s.replace(/,? ?\b(maximum|minimum|tops)\b/g, (m, w) => { for (const a of C.a) if (!a.cmp) a.cmp = w === 'minimum' ? 'gte' : 'lte'; return ' '; });
  return s.replace(new RegExp(`(@a\\d+ +)(?:${BOX.replace('loaf|loaves|', '').replace('pints?|', '')})\\b(?: of)?`, 'g'), (m, a) => { C.a[a.match(/\d+/)[0]].box = true; return a; }).replace(/(@a\d+ +)of\b/g, '$1');
}

// ---------------------------------------------------------------- 4. penalties
const days = (n, u) => Math.min(999, n * (/week/.test(u) ? 7 : /month/.test(u) ? 30 : /year/.test(u) ? 365 : 1));
const LEAD = '(?:(?:or|or else|or they|or you|or he|on|under|upon|and|then|on the) )*(?:(?:must|will|shall|may|they|he|you|also) )*(?:(?:pain|penalty|punishable|punished|subject|liable) (?:of|by|to|with) )?(?:(?:be|get|gets|go|goes|are|is|spend|spends|receive|face|faces|sent|put|thrown|have|has|serve|serves|see|earn|earns|means?|suffer) )*(?:(?:a|an|the|to|in|into|to the|their) )*';
function takePen(s, C) {
  const cut = (re, f) => { s = s.replace(new RegExp(LEAD + re), (...m) => { if (C.pen) return m[0]; C.pen = f(...m); C.penOr = /\bor\b|pain|penalty|punish/.test(m[0]); return C.pen ? ' @p ' : m[0]; }); };
  cut('(\\d+) (day|night|week|month|year)s? (?:in|of) (?:the |a )?(?:jail|cells?|stocks|dungeon|courthouse cell)', (_, n, u) => ({ kind: 'jail', n: days(n, u) }));
  cut('(?:day|night) (?:in|of) (?:the |a )?(?:jail|cells?|courthouse cell)', () => ({ kind: 'jail', n: 1 }));
  cut('(?:jail(?:ed)?|locked (?:up|away)|imprison(?:ed|ment)|(?:courthouse )?cells?|dungeon|behind bars|sleep in the (?:courthouse )?cells?)\\b(?: time)?(?: for)?(?: (\\d+|a) (day|night|week|month|year)s?)?', (_, n, u) => ({ kind: 'jail', ...(u && { n: days(n === 'a' ? 1 : +n, u) }) }));
  cut('(?:fined?s?|pays? (?:a |the )?fine|fine)\\b(?: (?:of|is|must be))?(?: a)?(?: fine of)? ?(\\d+) coins', (_, n) => ({ kind: 'fine', n: Math.max(1, +n) }));
  cut('(\\d+) coins? (?:fine|penalty)', (_, n) => ({ kind: 'fine', n: +n }));
  s = s.replace(/,? \b(?:or|or else)(?: (?:must|they|you|he|will|be))* pays? (?:up )?(\d+) coins\b/, (m, n) => C.pen ? m : (C.pen = { kind: 'fine', n: +n }, C.penOr = true, ' @p '));
  cut('(?:fined|pays? a fine|fine)\\b(?! (?:is|for))', () => { C.g.push('the size of the fine'); return { kind: 'fine', n: 5 }; });
  cut('(?:banished|banishment|exiled?|(?:thrown|kicked|run|chucked|driven|sent|booted|cast) out of (?:the )?(?:town|village|island)|leave (?:the )?(?:town|village|island) (?:forever|for good)|banned from (?:the )?(?:town|village|island))\\b(?: (?:from|off) (?:the )?(?:town|island|village))?(?: for (?:good|ever|life))?', () => ({ kind: 'banish' }));
  cut('(?:confiscated?|seized?|forfeit(?:ed)?|impounded|(?:taken|taken away)(?= (?:and shared|by the (?:town|guards)|off (?:you|them)|from (?:you|them)|away)|\\s*[,.]))\\b(?: (?:by|to|for) (?:the )?(?:town|guards|courthouse|granary|poor))?', () => ({ kind: 'seize' }));
  cut('(?:los(?:e|es|ing)|forfeits?) (?:it|them|the (?:goods|food|lot)|(?:his|their|your) (?:goods|stock|boat|catch|wares|food|bread|grain))\\b', () => ({ kind: 'seize' }));
  cut('(?:publicly )?(?:shamed?|named and shamed|laughed at|mocked)\\b(?: (?:in|at) (?:the )?(?:town )?(?:square|market))?', () => ({ kind: 'shame' }));
  cut('(?:in |to )?(?:the )?(?:stocks|pillory)\\b', () => ({ kind: 'shame' }));
  cut('(?:hard labour|community service|(?:work|toil)s? (?:for|4) (?:the )?(?:town|community|person|man|one|baker|owner|victim|merchant|shopkeeper|street)[a-z~ ]{0,24}?|(?:clean|sweep|scrub)s? (?:the )?(?:street|streets|square|market|docks))(?: (?:for|during) (\\d+|a) (day|week|month)s?)', (_, n, u) => ({ kind: 'labour', n: days(n === 'a' ? 1 : +n, u) }));
  cut('(?:hard labour|community service|works? (?:for|4) (?:the )?(?:town|community|person|victim)\\b(?: (?:he|they|you) (?:stole|robbed)(?: from)?)?)', () => ({ kind: 'labour' }));
  return s;
}

// ---------------------------------------------------------------- 5. chunks
const PREP = new Set('at in on near inside into onto outside to from by within around for with of under over through along beside behind off out about without against across'.split(' '));
const NEG = new Set(['not', 'never']);
const PETS = new Set('cat dog gull pig chicken goat horse animal rat'.split(' '));
function lookup(ws, i) {
  for (let n = Math.min(LONG, ws.length - i); n > 0; n--) { const e = FORMS.get(ws.slice(i, i + n).join(' ')); if (e) return [e, n]; }
  return [null, 1];
}
const SKEL = new Map();                                       // spelling slips: same letters after one edit, long words only
function nearest(w) {
  if (w.length < 6 || w.includes('~')) return null;
  if (!SKEL.size) for (const f of FORMS.keys()) if (f.length > 5 && !f.includes(' ')) for (let i = 0; i < f.length; i++) { const k = f.slice(0, i) + f.slice(i + 1); if (!SKEL.has(k)) SKEL.set(k, f); }
  if (SKEL.has(w)) return SKEL.get(w);
  for (let i = 1; i < w.length; i++) { const k = w.slice(0, i) + w.slice(i + 1); if (FORMS.has(k) && k.length > 5) return k; const f = SKEL.get(k); if (f && f.length === w.length && f[0] === w[0]) return f; }
  return null;
}
// Chunk kinds: who obj at act nom amt time pen must may maynot neednot neg no only be conj prep unk word
function chunk(text, C) {
  const ws = text.match(/@[atp]\d*|[a-z0-9~_]+|,/g) ?? [], out = [];
  const last = () => out.at(-1), push = c => { if (c.k === 'act' || c.k === 'nom') { c.cj = /^(conj|act|nom)$/.test(last()?.k); c.pron = /^(they|he|she|you|we|it|not|did|i)$/.test(ws[at - 1] ?? '') && out.some(x => x.k === 'act'); } out.push(c); }; let at = 0;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]; at = i;
    if (w[0] === '@') { push({ k: { a: 'amt', t: 'time', p: 'pen' }[w[1]], i: +w.slice(2) || 0 }); continue; }
    if (w === ',') { push({ k: 'conj', w }); continue; }
    if (w === 'must' || w === 'may' || w === 'maynot' || w === 'neednot') { push({ k: w }); continue; }
    if (/^(outside|inside)$/.test(w)) { let j = i + 1; while (/^(the|a|an|any|his|her|their|your|my|our|people|peoples)~?$/.test(ws[j] ?? '')) j++; const e = lookup(ws, j)[0]; if (ws[j] && ws[j][0] !== '@' && e && (e.at || e.obj)) { push({ k: 'prep', w, i }); continue; } }
    if (NEG.has(w)) { push({ k: 'neg' }); continue; }
    if (w === 'nobody') { push({ k: 'who', v: ['everyone'], q: 'no', w }); continue; }
    if (w === 'no') { push({ k: 'no' }); continue; }
    if (w === 'only') { push({ k: 'only' }); continue; }
    if (w === 'and' || w === 'or' || w === 'but' || w === 'then') { push({ k: 'conj', w }); continue; }
    if (/^(is|are|be|was|were|been|being|am)$/.test(w)) { if (last()?.k !== 'be') push({ k: 'be' }); continue; }
    if (/^(banned|forbidden|forbiden|illegal|prohibited|outlawed|unlawful|disallowed|abolished|a_crime|crime|offence|offense)$/.test(w)) { push({ k: 'word', w: 'banned' }); continue; }
    if (/^(allowed|permitted|lawful|legal|fine|ok|okay|welcome)$/.test(w)) { push({ k: 'word', w: 'allowed' }); continue; }
    if (/^(licensed?|licenses|permits?|permission)$/.test(w)) { push({ k: 'word', w: 'license' }); continue; }
    if (/^(tax|taxes|levy|duty|tariff|toll|fee|charge)$/.test(w) && last()?.k !== 'may' && last()?.k !== 'maynot' && last()?.k !== 'must' && last()?.k !== 'who' && (out.length || /^(a|the|an|this)$/.test(ws[i - 1] ?? '') || /^(taxes|levy|duty|tariff|toll|fee)$/.test(w))) { push({ k: 'word', w: 'taxn' }); continue; }
    if ((/^prices?$/.test(w) || w === 'cost' && ws[i - 1] === 'the') && last()?.k !== 'must' && last()?.k !== 'maynot' && last()?.k !== 'may' && !(last()?.k === 'obj' && w === 'cost')) { push({ k: 'word', w: 'price' }); continue; }
    if (/^(free|half_price|closed|quiet|silent|silence|open|reward|bounty|prize|rationed|compulsory|mandatory|obligatory|licensed|taxed|limited|capped|restricted|frozen|exempt|excepted|asleep|untaxed)$/.test(w) && !(w === 'open' && (last()?.k.startsWith('m') || last()?.k === 'who' || !last() || last()?.k === 'no'))) { push({ k: 'word', w }); continue; }
    if (/^(drunk|drunken)$/.test(w) && (lookup(ws, i + 1)[0]?.who || !/^(get|be|is|are|gets)$/.test(ws[i - 1] ?? '') || out.some(c => c.k === 'rel'))) { push({ k: 'unk', w, i }); continue; }
    let [e, n] = lookup(ws, i), fixed = null;
    if (!e && !FN.has(w) && !FILL.has(w) && !PREP.has(w) && (fixed = nearest(w))) e = FORMS.get(fixed);
    if (e) {
      const l = last(), word = ws.slice(i, i + n).join(' '), det = i > 0 && /^(the|a|an|any|every|each|all|some|their|his|her|your|of|this|more|old|own|no)$/.test(ws[i - 1]) || l?.k === 'amt' || l?.k === 'no' && ws[i - 1] === 'no';
      const nounish = e.obj || e.who || e.at || e.nom;
      const afterMod = l && (/^(must|may|maynot|neednot|neg)$/.test(l.k) || l.k === 'only' && /^(must|may|maynot)$/.test(out.at(-2)?.k)) || i > 0 && ws[i - 1] === 'to' && !e.at || l?.k === 'only' && e.act && !e.who && !e.obj;
      const afterBe = l?.k === 'be' || l?.k === 'neg' && out.at(-2)?.k === 'be' || l?.k === 'only' && out.at(-2)?.k === 'be';
      const subj = l && (l.k === 'who' || l.k === 'conj' && out.at(-2)?.k === 'act') || /^(who|that|which|you|they|he|we|i|she)$/.test(ws[i - 1] ?? '');
      let kind = null;
      if (e.act && !(e.form === 'base' && /^(have|has)$/.test(word) && nounish)) {
        if (!nounish) kind = det && e.form === 'base' && !out.some(c => c.k === 'who') ? 'unk' : 'act';
        else if (afterMod && e.form === 'base') kind = 'act';
        else if (det) kind = null;
        else if (afterBe && e.ed) kind = 'act';
        else if (subj && (e.form === 'base' || e.form === 's' || e.ed)) kind = 'act';
        else if (/^pays?$/.test(word) && !det && !/^(must|may|maynot|is)$/.test(ws[i + 1] ?? '')) kind = 'act';
        else if (!l && e.form === 'base' && ws.length > 1 && !e.obj && !e.nom && !e.who) kind = 'act';
        else if (!l && e.form === 'base' && /^(clean|repair|fish|catch|work|drink|light|sleep|fight|share|store|open)$/.test(word) && ws.length > i + 1 && ws[i + 1] !== 'must' && ws[i + 1] !== 'maynot' && ws[i + 1] !== 'may') kind = /^(fish|drink|light|work|sleep|fight|store)$/.test(word) ? null : 'act';
        if (e.form === 'ing' && !nounish) kind = 'act';
      }
      if (kind === 'unk') { push({ k: 'unk', w: word, i }); i += n - 1; continue; }
      if (kind === 'act') { push({ k: 'act', v: e.act, verb: e.verb, form: e.ed && (afterBe || e.form === 'ed') ? 'ed' : e.form, w: word, fixed, obj: e.obj }); i += n - 1; continue; }
      if (nounish) {
        // a verb-noun such as "fishing" or "theft" is a doing; otherwise a who, a thing or a place, by what stands before it
        const pr = [...out].reverse().find(c => c.k !== 'conj' || c.w === ','), afterPrep = pr?.k === 'prep' && /^(at|in|on|near|inside|into|onto|outside|to|from|by|within|around|through|along|off)$/.test(pr.w);
        const all = e; if (afterPrep && !e.at && e.obj === 'house' && /^(house|houses|cottage|cottages)$/.test(word) && /^(in|inside|at|near|into|outside)$/.test(pr.w)) { push({ k: 'at', v: ['home'], w: word, i }); i += n - 1; continue; }
        if (e.nom && !(afterPrep && e.at) && !(e.obj && (det && l?.k !== 'no' || afterPrep || e.nom === 'light' && e.obj))) { push({ k: 'nom', v: e.nom, w: word, obj: e.obj }); i += n - 1; continue; }
        let k = e.who && !(e.obj && !e.who) ? 'who' : afterPrep && e.at ? 'at' : e.obj ? 'obj' : e.at ? 'at' : 'nom';
        if (e.at && e.obj && !afterPrep && /^(tavern|street|well|home|shop)$/.test(e.at) && e.at !== 'shop' && e.at !== 'well') k = e.at === 'home' && word === 'home' && !det ? 'at' : 'obj';
        const c = { k, v: [e[k]], w: word, all, fixed, i };
        if (k === 'who' && e.who === 'docker') { c.v = ['worker']; C.docks = true; }
        const j = l?.k === 'conj' && l.w !== 'but' ? out.at(-2) : null;
        // noun + noun: "cloth merchants", "fish market": the last word is the head
        if (l && l.k === 'obj' && l.i === i - 1 && ws[i - 1] !== 'of' && k !== 'at') { if (k === 'obj') { l.mod = l.v[0]; l.v = c.v; l.w += ' ' + word; l.i = i; } else { out.pop(); c.mod = l.v[0]; push(c); } }
        else if (j && j.k === k && (k !== 'who' || j.q !== 'no' || true) && !(k === 'at' && pr && false)) { if (!j.v.includes(c.v[0])) j.v.push(c.v[0]); if (l.w === 'and' || l.w === 'or' || l.w === ',') out.pop(); j.i = i; }
        else { if (l?.k === 'no') { out.pop(); c.q = 'no'; } if (i && /^(every|each|all|any)$/.test(ws[i - 1])) c.q ??= 'all'; push(c); }
        i += n - 1; continue;
      }
      if (e.act) { push({ k: 'act', v: e.act, verb: e.verb, form: e.form, w: word }); i += n - 1; continue; }
    }
    if (PREP.has(w)) { push({ k: 'prep', w, i }); continue; }
    if (/^(who|which|that|whom)$/.test(w)) { push({ k: 'rel', w }); continue; }
    if (FN.has(w) || FILL.has(w) || LIGHT.has(w)) { if (w === 'old' || w === 'different') push({ k: 'unk', w }); continue; }
    if (/^\d+$/.test(w)) { push({ k: 'unk', w }); continue; }
    if (/[a-z]{3}l+y$/.test(w) && w !== 'early') { C.adv = (C.adv ?? 0) + 1; C.advs = [...(C.advs ?? []), w]; continue; }
    push({ k: 'unk', w, i });
  }
  return out;
}
export { takeTime, takeAmt, takePen, chunk, settle };

// ---------------------------------------------------------------- 6. who does what to whom
const uniq = a => [...new Set(a)], clean = r => { for (const k in r) if (r[k] == null || Array.isArray(r[k]) && !r[k].length) delete r[k]; return r; };
const amtOf = (a, drop) => a && clean({ n: a.n, unit: a.unit, per: a.per === 'item' && a.unit === 'item' ? null : a.per });
const FAIL = why => ({ fail: why });
// What people usually mean when they name a thing and no doing.
const usual = (o, p) => PETS.has(o) ? 'own' : o === 'weapon' ? 'carry' : o === 'hat' || o === 'cloth' && p.neg ? 'wear' : /^(ale|wine)$/.test(o) ? (p.neg ? 'drink' : 'buy') : /^(candle|lamp)$/.test(o) ? 'light' : o === 'rubbish' ? 'dump' : o === 'tool' && p.neg ? 'carry' : o === 'coin' || o === 'house' || o === 'tool' ? 'own' : o === 'shop' ? 'open' : o === 'boat' ? 'moor' : 'sell';
const taxed = o => /^(boat)$/.test(o) ? 'moor' : PETS.has(o) || /^(house|shop|hat|lamp|coin|land|bell|weapon)$/.test(o) ? 'own' : o === 'luxury' ? 'buy' : 'sell';
const NOTHING = new Set('noise gamble gather enter leave loiter beg marry fight gossip sleep attend earn pray petition music insult work evict report'.split(' '));

// One limit, one demand or one ban, once the doing and the thing are known.
function deed(p, act, obj) {
  if (act === 'gather' && p.amt?.unit === 'item') p.amt = { ...p.amt, unit: 'person' };
  if (act === 'own' && /^(ale|wine)$/.test(obj) && p.amt?.unit === 'item' && !p.amt.box) act = 'drink';
  if (NOTHING.has(act)) { if (obj && !(act === 'music' || act === 'work' || act === 'insult' || act === 'earn' || act === 'noise' || act === 'report' || act === 'evict' || act === 'enter')) return FAIL(`${act} ${obj}`); obj = null; }
  if (act === 'kill' && obj === 'fish') act = 'fish';
  if (act === 'fish' && obj && obj !== 'fish') return FAIL('fish what');
  const a = p.amt, base = { act, obj }, item = a?.unit === 'item', up = a && /^(gt|gte)$/.test(a.cmp), down = a && /^(lt|lte)$/.test(a.cmp);
  const cap = (n = a.n) => {
    if (item && ['buy', 'own', 'eat'].includes(act) && /day|week|month/.test(a.per ?? '') && obj) return { do: 'ration', obj, amt: { n, unit: 'item', per: a.per } };
    if (act === 'fish' && item) base.obj = 'fish';
    if (act === 'enter' && a.unit === 'person' && !p.at.length) base.act = 'gather';
    return { do: 'cap', ...base, amt: { ...amtOf({ ...a, n }) } };
  };
  if (p.neg) {
    if (!a) return { do: 'ban', ...base };
    if (a.unit === 'coin' && obj && !['sell', 'buy', 'rent', 'hire', 'lend', 'gamble', 'carry', 'own', 'hoard', 'earn'].includes(act)) return FAIL('coins');
    if (a.cmp === 'gt') return cap(); if (a.cmp === 'gte') return cap(Math.max(0, a.n - 1)); if (a.cmp === 'lte') return cap();
    if (a.cmp === 'lt') return item || a.unit === 'hour' ? { do: 'require', ...base, amt: amtOf(a) } : { do: 'floor', ...base, amt: amtOf(a) };
    return FAIL('a number I cannot place');
  }
  if (p.must) {
    if (!a) return { do: 'require', ...base };
    if (a.cmp === 'lte' || a.cmp === 'lt' || a.only) return cap(a.cmp === 'lt' ? a.n - 1 : a.n);
    if (a.unit === 'coin' && /^(sell|buy|rent)$/.test(act)) return a.cmp ? { do: 'floor', ...base, amt: amtOf(a) } : cap();
    if (a.unit === 'pct') return act === 'sell' ? { do: 'require', ...base } : FAIL('a share');
    return { do: 'require', ...base, amt: amtOf(a) };
  }
  if (p.may) { if (a && (down || a.only || !a.cmp || p.only)) return cap(a.cmp === 'lt' ? a.n - 1 : a.n); return FAIL('a permission changes nothing'); }
  return FAIL('no force');
}
const ONLYABLE = r => r.do === 'ban';

// The clause grammar proper. Returns { rules, unk:[words], fail }.
function clause(ch, C, env = {}) {
  const p = { at: [], to: [], agent: [], from: [], neg: false, must: false, may: false, only: null, amt: null, extra: [] };
  const times = [], unk = [], core = [], out = { unk, times, ctx: '' };
  let pen = false;
  // lift out phrases led by a preposition
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i], n = ch[i + 1];
    if (c.k === 'time') { times.push(c.i); if (core.at(-1)?.k === 'only' || ch[i + 1]?.k === 'only') p.only ??= 'when'; continue; }
    if (c.k === 'pen') { pen = true; core.push(c); continue; }
    if (c.k === 'prep') {
      if (n?.k === 'at' && core.at(-1)?.k === 'neg' && ch.slice(0, i).some(x => x.k === 'at' || x.k === 'act') && !ch.slice(i).some(x => x.k === 'act')) { core.pop(); (p.notAt ??= []).push(...n.v); i++; continue; }
      if (n?.k === 'at') { p.prepAt = true;
        if (/^(outside|out|from|off|without)$/.test(c.w) && n.v[0] === 'home') p.at.push('street');
        else if (c.w === 'off') { p.away = true; p.at.push(...n.v); }
        else if (c.w === 'outside' || c.w === 'from' || c.w === 'out') { if (n.v[0] === 'town') p.abroad = true; else if (c.w === 'outside' || n.v[0] === 'home') p.outside = n.v; else p.at.push(...n.v); }
        else { if (core.at(-1)?.k === 'only' || ch[i + 2]?.k === 'only') p.only = 'at'; p.at.push(...n.v); if (n.v[0] === 'town' && /abroad/.test(n.w)) p.abroad = true; }
        i++; continue; }
      if (n?.k === 'who' && /^(to|by|from|for|with|against|over|about)$/.test(c.w)) { if (core.at(-1)?.k === 'only') p.onlyTo = true; ({ to: p.to, for: p.to, by: p.agent, from: p.from }[c.w] ?? p.extra).push(...n.v); if (c.w === 'to' || c.w === 'for') p.toQ = n.q; i++; continue; }
      if (c.w === 'out' || c.w === 'outside') { p.out = true; continue; }
      if (c.w === 'off') { p.off = true; continue; }
      if (n?.k === 'unk' && /^(at|in|on|near|inside|into|with|without|from|to)$/.test(c.w)) { unk.push(n.w); p.unkPP = c.w; if (c.w === 'without') p.fail = 'without'; i++; continue; }
      if (c.w === 'by' && n?.k === 'obj') { i++; continue; }
      if (c.w === 'without' && n?.k === 'obj') { p.withoutObj = n.v[0]; i++; continue; }
      if (c.w === 'without' && n?.k === 'word' && n.w === 'license') { core.push(n); i++; continue; }
      if (c.w === 'without') p.without = true;
      core.push(c); continue;
    }
    core.push(c);
  }
  const ks = core.filter(c => c.k !== 'conj' && c.k !== 'prep');
  for (const c of ks) if (c.k === 'unk') unk.push(c.w);
  const has = k => ks.some(c => c.k === k), get = k => ks.find(c => c.k === k), word = w => ks.some(c => c.k === 'word' && c.w === w);
  const amts = ks.filter(c => c.k === 'amt').map(c => C.a[c.i]); p.amt = amts[0] ?? null; if (amts.length > 1) p.many = amts;
  // where the predicate starts
  let ri = ks.findIndex(c => c.k === 'rel'), mi = ks.findIndex(c => /^(must|may|maynot|neednot)$/.test(c.k));
  let sub = [], pred = ks, rel = null;
  if (mi >= 0) { sub = ks.slice(0, mi); pred = ks.slice(mi + 1); const m = ks[mi].k; if (m === 'neednot') { if (ks.some(c => c.k === 'who' && c.v[0] === 'child') && ks.slice(mi).some(c => c.v === 'work')) return { ...out, rules: [{ do: 'ban', act: 'work', who: ['child'] }] }; return { ...out, fail: 'an exemption changes nothing' }; } p.neg = m === 'maynot'; p.must = m === 'must'; p.may = m === 'may'; }
  else {
    const vi = ks.findIndex((c, i) => i > 0 && (c.k === 'be' || c.k === 'act' && c.form !== 'ing' && !(c.form === 'ed' && ks[i - 1].k !== 'who') || c.k === 'pen') && !(ri >= 0 && c.k !== 'pen' && (i === ri + 1 || i === ri + 2 && /^(be|neg|only)$/.test(ks[ri + 1].k))) && ks.slice(0, i).some(x => /who|obj|at|nom|act|unk/.test(x.k)) && !(ks[0].k === 'act' && ks[0].form === 'base'));
    if (vi > 0) { sub = ks.slice(0, vi); pred = ks.slice(vi); p.decl = true; if (pred[0].k !== 'pen') p.must = true; }
    else p.bare = true;
    if (ks[0]?.k === 'act' && /^(stop|ban)$/.test(ks[0].v) && ks.length > 1 && ks.some(c => c.k === 'act' && /^(charge|cost)$/.test(c.v))) { p.neg = true; p.must = false; }
  }
  if (ri >= 0 && sub.some(c => c.k === 'rel')) { rel = sub.slice(ri + 1); sub = sub.slice(0, ri); }
  else if (sub.length > 1 && sub[0].k === 'who' && sub.slice(1).some(c => c.k === 'act')) { rel = sub.slice(1); sub = sub.slice(0, 1); }
  const S = k => sub.find(c => c.k === k), sw = S('who');
  if (sub[0]?.k === 'only' && sw) p.only = 'who'; if (sub.at(-1)?.k === 'only' && !p.only) p.only = 'pred';
  if (ri > mi && mi >= 0) { const tail = ks.slice(ri + 1).filter(c => !/^(be|time)$/.test(c.k)); if (tail.length) return { ...out, fail: 'a group I cannot pick out' }; }
  if (p.notAt && !p.neg && p.only !== 'at' && !ks.some(c => c.v?.[0] === 'rubbish')) { p.neg = true; p.must = p.may = false; p.at = p.notAt; }
  if (sub.some(c => c.k === 'no' || c.q === 'no') || ks[0]?.k === 'no' || ks[0]?.q === 'no') { p.neg = true; p.must = p.may = false; }
  if (pred.some(c => c.k === 'neg') && !p.bare) { p.neg = !(p.decl && p.neg); p.must = p.may = false; }
  let who = sw ? [...sw.v] : [];
  if (!sub.length && mi >= 0 && pred.some((c, i) => c.k === 'only' && pred[i + 1]?.k === 'who')) { who = [...pred.find((c, i) => c.k === 'who' && pred[i - 1]?.k === 'only').v]; pred = pred.filter(c => c.k !== 'who' && c.k !== 'only'); p.only = 'who'; }
  if (C.docks && who.includes('worker')) p.at.push('docks');
  const every = l => l.length === 1 && l[0] === 'everyone' ? [] : l.filter(x => x !== 'everyone' || l.length === 1);
  who = every(who);
  const fin = (r, more = {}) => { for (const x of [r].flat()) if (x?.act === 'kill' && x.obj === 'fish') { x.act = 'fish'; x.obj = null; } if (more.penned) out.penned = true;
    if (!r || r.fail) return { ...out, fail: r?.fail ?? 'no rule' };
    let rl = Array.isArray(r) ? r : [r]; const ok = rl.filter(x => x && !x.fail); if (!ok.length) return { ...out, fail: rl[0]?.fail ?? 'no rule' }; if (ok.length < rl.length) unk.push('one of the doings'); rl = ok;
    const rs = rl.map(x => clean({ who: every(uniq(more.who ?? who)), at: uniq(p.at).filter(x => x !== 'town'), ...x, ...(x.at && { at: uniq(x.at) }) }));
    if (p.amt?.hh && !who.length && !more.who?.length) for (const x of rs) if (/^(cap|ration|require|tax)$/.test(x.do)) x.who = ['household'];
    if (p.only === 'who' && who.length && !more.keep && rs[0].do !== 'license') for (const x of rs) { if (x.do !== 'ban' && x.do !== 'cap') { x.do = 'ban'; delete x.amt; } delete x.who; (x.unless ??= []).push({ who }); }
    if ((p.only === 'at') && uniq(p.at).length && !more.keep) for (const x of rs) if (x.do === 'ban' || x.do === 'require') { x.do = 'ban'; delete x.at; (x.unless ??= []).push({ at: uniq(p.at) }); }
    return { ...out, rules: rs, ctx: more.ctx || out.ctx, sched: more.sched };
  };
  const each = (objs, f) => { const rs = (objs.length ? objs : [null]).map(f); const bad = rs.find(r => !r || r.fail); return bad ?? rs.flat(); };
  if (p.withoutObj) { const o = p.withoutObj, act = o === 'lamp' ? (so0() ? 'light' : 'carry') : o === 'hat' ? 'wear' : null; if (p.neg && act) return fin({ do: 'require', act, obj: o, ...(so0() && !p.at.length && { at: sub.concat(pred).some(c => c.k === 'at') ? sub.concat(pred).filter(c => c.k === 'at').flatMap(c => c.v) : ['harbour'] }) }); return { ...out, fail: 'without' }; }
  function so0() { return sub.some(c => c.k === 'obj' && c.v[0] === 'boat'); }
  if (p.fail === 'without' || p.without) return { ...out, fail: 'without' };

  if (mi >= 0 && pred[0]?.k === 'unk' && !word('license')) { const a1 = pred.find(c => c.k === 'act'); if (!a1 || pred.indexOf(a1) > 1 || !/ly$/.test(pred[0].w)) return { ...out, fail: `I do not know "${pred[0].w}"` }; }
  if (unk.some(w => /^(after|before|until|than|more than|less than|without|instead|between|as|more|less|fewer|refuse[sd]?|refusing|avoid|avoids|pretend|pretends|fail|fails|failed|prevent|forget|forgets|neglect|neglects|try|tries|first|second|third|fourth|last|next|every other|enough|too)$/.test(w) || /[a-z]{3}est$/.test(w) && !/^(forest|honest|harvest|interest|guest|request|modest|protest|arrest|priest)$/.test(w))) return { ...out, fail: 'a comparison I cannot make' };
  // --- a licence
  if (word('license') && !env.noLicense) {
    for (const w of ['requires', 'require', 'required', 'needed', 'holding', 'need', 'needs', 'wants', 'want', 'wishing', 'wishes']) if (unk.includes(w)) unk.splice(unk.indexOf(w), 1);
    const act = ks.find(c => c.k === 'act' && !/^(own|get|buy|take|pay|cost|need|use|want|raise_price)$/.test(c.v)) ?? get('nom'); let o = get('obj'), v = act?.v;
    if (!v && o) v = usual(o.v[0], { neg: false }) === 'sell' && !o ? null : PETS.has(o.v[0]) ? 'own' : usual(o.v[0], {});
    if (!v && who.length) return fin({ do: 'license', act: { tavernkeeper: 'open', beggar: 'beg', musician: 'music', merchant: 'sell', physician: 'sell', fisher: 'fish' }[who[0]] ?? 'work', obj: { merchant: 'goods', physician: 'medicine' }[who[0]], amt: p.amt?.unit === 'coin' ? amtOf(p.amt, 1) : null });
    if (!v) return { ...out, fail: 'a licence for what' };
    return fin({ do: 'license', act: v, obj: NOTHING.has(v) || v === 'fish' ? null : o?.v[0], amt: p.amt?.unit === 'coin' ? amtOf(p.amt, 1) : null });
  }
  // --- a doing, then a punishment: "anyone who steals pays 5 coins", "fighting means jail"
  const relAct = rel?.find(c => c.k === 'act' && !/^(stop)$/.test(c.v)) ?? rel?.find(c => c.k === 'nom'), relObj = rel?.filter(c => c.k === 'obj').flatMap(c => c.v) ?? [], relAmt = rel?.filter(c => c.k === 'amt').map(c => C.a[c.i])[0];
  const crime = { smuggler: 'smuggle', thief: 'steal', beggar: 'beg' };
  if (relAct) {
    if (rel.some(c => c.k === 'neg')) return { ...out, fail: 'a group I cannot pick out' };
    if (relAct.v === 'own' && relObj.length && !C.pen && !p.neg && pred.find(c => c.k === 'act')?.v === 'pay') { const m = pred.filter(c => c.k === 'amt').map(c => C.a[c.i])[0]; if (m && /^(coin|pct)$/.test(m.unit) && relObj[0] !== 'coin') return fin(each(relObj, x => ({ do: 'tax', act: 'own', obj: x, amt: amtOf(m), if: relAmt ? [{ k: 'owns', obj: x, op: relAmt.cmp ?? 'gte', n: relAmt.n }] : null }))); }
    if (relAct.v === 'earn') return { ...out, fail: 'what somebody earns' };
    let v = relAct.v === 'lose' ? null : relAct.v; if (v === 'make' && rel.find(c => c.k === 'nom')) v = rel.find(c => c.k === 'nom').v; if (v === 'serve') v = 'sell'; if (v === 'throw') v = 'dump';
    if (/^(go|stay|take|pay|charge|cost|put|use|want|eat|live|get|close|let|offer|walk|play|tax|ban|stop|limit)$/.test(v) && !(v === 'charge')) v = null;
    const predAct = pred.find(c => c.k === 'act'), mainAmt = pred.filter(c => c.k === 'amt').map(c => C.a[c.i])[0], got = predAct && /^(get|earn)$/.test(predAct.v) || predAct?.v === 'pay' && pred.some(c => c.k === 'be');
    if (v === 'kill' && rel.some(c => c.k === 'who' && crime[c.v[0]])) v = 'report';
    if (v && got && mainAmt?.unit !== 'coin') return { ...out, fail: 'a reward that is not coins' };
    if (v && got && !p.neg) {
      let o = relObj[0]; if (/^(carry|give|kill|own)$/.test(v) && o === 'rat' || PETS.has(o) && /^(carry|give)$/.test(v)) v = 'kill';
      if (v === 'report') o = null; if (v === 'steal' || v === 'smuggle') return { ...out, fail: 'a reward for a crime' };
      const b = { do: 'bounty', act: v, obj: NOTHING.has(v) ? null : o, amt: amtOf(mainAmt, 1) };
      if (relAmt) b.if = [{ k: 'qty', op: 'gte', n: relAmt.n }];
      if (v === 'kill') p.at = p.at.filter(x => x !== 'courthouse');
      return fin(b);
    }
    const fine = predAct?.v === 'pay' && mainAmt?.unit === 'coin';
    if (v && (pred.some(c => c.k === 'pen') || fine) && !p.neg) {
      if (fine && !C.pen) C.pen = { kind: 'fine', n: mainAmt.n };
      const r = each(relObj, o => deed({ ...p, neg: true, must: false, may: false, amt: relAmt }, v, o)); return fin(r, { ctx: '', penned: true });
    }
    // "a merchant holding more than 20 sacks of grain must ..."
    if (relAmt && relAmt.cmp && /^(own|hoard|carry)$/.test(v ?? '')) { const o = relObj[0]; C.cond = [relAmt.unit === 'coin' || o === 'coin' ? { k: 'wealth', op: relAmt.cmp, n: relAmt.n } : { k: 'owns', obj: o, op: relAmt.cmp, n: relAmt.n }]; if (!C.cond[0].n || C.cond[0].k === 'owns' && !o) return { ...out, fail: 'who' }; p.amt = mainAmt ?? null; p.excess = o; for (const w of ['excess', 'extra', 'surplus', 'rest']) if (unk.includes(w)) unk.splice(unk.indexOf(w), 1); }
    else if (v === 'own' && relObj.length && !relAmt && predAct?.v === 'pay' && mainAmt && !p.neg) return fin(each(relObj, x => ({ do: 'tax', act: 'own', obj: x, amt: amtOf(mainAmt) })));
    else if (/^(hoard|gamble)$/.test(v) && fine) return fin({ do: 'tax', act: v, obj: relObj[0], amt: amtOf(mainAmt) });
    else if (v === 'own' && relObj.length && !relAmt) { C.cond = [{ k: 'owns', obj: relObj[0] }]; p.amt = mainAmt ?? null; }
    else if (v === 'open' || p.neg && rel.length < 3 && !unk.length && /^(work|drink)$/.test(v)) out.lostRel = true;
    else return { ...out, fail: 'a group I cannot pick out' };
  } else if (rel?.length) { if (rel.some(c => c.k === 'neg')) return { ...out, fail: 'a group I cannot pick out' }; if (rel.some(c => /who|obj/.test(c.k))) who = every(rel.find(c => c.k === 'who')?.v ?? who); else if (rel.some(c => c.k !== 'be')) return { ...out, fail: 'a group I cannot pick out' }; }
  if (pen && p.amt?.unit === 'item' && so_(sub) && !sub.some(c => /act|nom/.test(c.k))) { p.bare = true; p.must = false; return bare(ks.filter(c => c.k !== 'pen')); }
  function so_(l) { return l.some(c => c.k === 'obj'); }
  if (pen && !pred.some(c => c.k === 'act') && sub.length) {
    const g = sub.find(c => c.k === 'nom' || c.k === 'act' && c.form === 'ing'), o = sub.filter(c => c.k === 'obj').flatMap(c => c.v);
    if (g) return fin(each(o, x => deed({ ...p, neg: true, amt: p.amt?.unit === 'coin' && C.pen?.kind === 'fine' ? null : p.amt }, g.v, x)), { penned: true });
    if (sw && crime[sw.v[0]] && !p.neg) return fin({ do: 'ban', act: crime[sw.v[0]] }, { who: [], penned: true });
    if (!mi || !g) return { ...out, fail: 'a punishment for what' };
  }
  if (pred[0]?.k === 'pen' && pred.length === 1 && !sub.length) return { ...out, fail: 'a punishment for what' };

  // --- the thing at the front, the verb behind
  const so = sub.filter(c => c.k === 'obj').flatMap(c => c.v), sn = S('nom') ?? sub.find(c => c.k === 'act' && c.form === 'ing'), sa = S('at');
  const acts = pred.filter(c => c.k === 'act'), be = pred[0]?.k === 'be' || pred[0]?.k === 'neg' && pred[1]?.k === 'be' || p.decl && pred.some(c => c.k === 'be');
  const w0 = pred.find(c => c.k === 'word')?.w, po = pred.filter(c => c.k === 'obj').flatMap(c => c.v), pn = pred.find(c => c.k === 'nom'), pw = every(pred.filter(c => c.k === 'who').flatMap(c => c.v));
  const priceTalk = word('price'), taxTalk = word('taxn') || word('taxed') || acts.some(c => c.v === 'tax') || ks.some(c => c.k === 'act' && c.v === 'tax');
  const allObj = ks.filter(c => c.k === 'obj').flatMap(c => c.v), nomAll = ks.find(c => c.k === 'nom') ?? ks.find(c => c.k === 'act' && c.form === 'ing');
  if (unk.length && !who.length && !so.length && !sn && !sa && sub.length && !sw) return { ...out, fail: `I do not know "${unk[0]}"` };
  if (ks.some(c => c.v === 'raise_price') || word('frozen') && !p.amt || unk.some(w => !(/^(freeze|frozen)$/.test(w) && p.amt) && /^(raise|raised|rise|rises|lower|lowered|freeze|double|doubled|twice|repealed|repeal|abolished|cheaper|dearer|expensive|average|usual|equal|cancelled)$/.test(w)) && !p.agentOk) return { ...out, fail: 'a change, not an amount' };

  // tax
  if (taxTalk) {
    const a = amts.find(a => a.unit === 'coin' || a.unit === 'pct'); if (p.neg) return { ...out, fail: 'no tax to lift' }; if (acts.some(c => /^(own|take|get|raise_price)$/.test(c.v))) return { ...out, fail: 'a tax and something else' };
    if (!a) return { ...out, fail: 'a tax needs an amount' };
    if (a.cmp && !/^(gte|lte)$/.test(a.cmp)) return { ...out, fail: 'a tax with a threshold' };
    const imp = /\bimport(ed|s)?\b|\bforeign\b|brought in|comes? in/.test(C.text), exp = /\bexport(ed|s)?\b/.test(C.text), objs = uniq([...allObj, ...(a.of ? [FORMS.get(a.of)?.obj].filter(Boolean) : [])]).filter(o => o !== 'coin'), g = nomAll && !/^(pay|charge|tax|cost)$/.test(nomAll.v) ? nomAll.v : null;
    const all = every(uniq([...who, ...p.to, ...p.agent, ...pw, ...ks.filter(c => c.k === 'who').flatMap(c => c.v)]));
    if (!objs.length) return unk.length && !g && !all.length ? { ...out, fail: `I do not know "${unk[0]}"` } : fin({ do: 'tax', act: imp ? 'import' : exp ? 'export' : g ?? (p.at.length ? 'enter' : 'earn'), obj: (imp || exp) ? 'goods' : g === 'sell' ? 'goods' : g === 'rent' ? 'house' : null, amt: amtOf(a, a.per === 'item') }, { who: all });
    return fin(objs.map(o => ({ do: 'tax', act: imp ? 'import' : exp ? 'export' : g ?? taxed(o), obj: g === 'fish' || NOTHING.has(g) ? null : o, amt: amtOf(a, a.per === 'item') })), { who: all });
  }
  if (/^(limited|rationed|capped|restricted)$/.test(w0) && p.amt && be) { p.neg = true; p.must = false; p.amt = { ...p.amt, cmp: 'gt' }; const a = p.amt, os = so.length ? so : allObj; if (a.unit === 'item' && os.length) return fin(/day|week|month/.test(a.per ?? '') ? { do: 'ration', obj: os[0], amt: amtOf(a) } : deed(p, PETS.has(os[0]) || os[0] === 'house' ? 'own' : 'buy', os[0])); if (sn?.v === 'hire') return wage(); return sn || os.length ? fin(each(sn && NOTHING.has(sn.v) || sn?.v === 'lend' ? [] : os, x => deed(p, sn && sn.v !== 'rent' ? sn.v : x === 'house' || sn ? 'rent' : 'sell', sn?.v === 'rent' ? 'house' : x))) : { ...out, fail: 'limit what' }; }
  if (word('half_price') && allObj.length === 1 && !p.neg) return fin({ do: 'subsidise', act: 'buy', obj: allObj[0], amt: { n: 50, unit: 'pct' } }, { who: every(p.to.length ? p.to : who) });
  // price
  const priced = priceTalk || acts.some(c => /^(cost|charge)$/.test(c.v)) || w0 === 'free' && so.length && (be || p.bare) && !pred.some(c => c.v === 'get') || be && p.amt?.unit === 'coin' && so.length && !acts.length || p.bare && !p.neg && p.amt?.unit === 'coin' && p.amt.cmp && allObj.length === 1 && ks.every(c => /obj|amt/.test(c.k));
  if (priced) {
    const a = p.amt, rent = nomAll?.v === 'rent' || allObj.includes('house') || ks.some(c => c.v === 'rent'), g = nomAll?.v;
    const lend = g === 'lend', objs = allObj.filter(o => o !== 'coin' && o !== 'house');
    const free = w0 === 'free'; if (free && !a && p.to.length && every(p.to).length && objs.length === 1) return fin(gift(objs[0], p.to));
    if (!a && !free) return { ...out, fail: 'a price needs an amount' };
    if (a && a.unit !== 'coin' && !lend) return { ...out, fail: 'a price needs coins' };
    if (g === 'hire') return wage();
    const act = lend ? 'lend' : rent && !objs.length ? 'rent' : 'sell', ob = rent && !objs.length ? ['house'] : objs;
    if (g && !lend && g !== 'rent' && !objs.length && acts.some(c => c.v === 'cost') && a) return fin({ do: 'tax', act: g, obj: NOTHING.has(g) ? null : allObj[0], amt: amtOf(a) });
    if (amts.length === 2 && ob.length === 1 && p.neg && amts.some(z => z.cmp === 'gt') && amts.some(z => z.cmp === 'lt')) { C.two = true; return fin(amts.map(z => ({ do: z.cmp === 'gt' ? 'cap' : 'floor', act, obj: ob[0], amt: amtOf(z) }))); }
    if (p.many || !ob.length && !lend) { if (sw && acts.some(c => c.v === 'charge') && who[0] === 'baker') ob.push('bread'); else if (sw && acts.some(c => c.v === 'charge') && who[0] === 'landlord') return fin(deed({ ...p, amt: a }, 'rent', 'house')); else return { ...out, fail: 'the price of what' }; }
    return fin(each(ob, o => {
      const amt = a ? amtOf(a, act !== 'rent') : { n: 0, unit: 'coin' };
      if (p.neg && a && (a.cmp === 'lt')) return { do: 'floor', act, obj: o, amt };
      if (p.neg && a && !a.cmp) return FAIL('price');
      if (!p.neg && a && (a.cmp === 'gte' || a.cmp === 'gt')) return { do: 'floor', act, obj: o, amt };
      return { do: 'cap', act, obj: lend ? null : o, amt: a?.cmp === 'lt' ? { ...amt, n: amt.n - 1 } : amt };
    }), { who: who.length ? who : [] });
  }
  function wage() {
    const a = p.amt; if (!a && p.must && !p.neg && times.some(i => C.t[i].days)) return fin({ do: 'require', act: 'give', obj: 'coin' }, { who: ['employer'], ctx: 'must' }); if (!a || a.unit !== 'coin') return { ...out, fail: 'wages need an amount' };
    const low = a.cmp === 'gte' || a.cmp === 'lt' && p.neg || !a.cmp && !p.neg || a.cmp === 'gt' && !p.neg;
    return fin({ do: low ? 'floor' : 'cap', act: 'hire', amt: amtOf(a) }, { who: who.filter(w => w === 'employer') });
  }
  if (nomAll?.v === 'hire' && p.amt?.unit === 'coin') return wage();
  if (nomAll?.v === 'rent' && p.amt?.unit === 'coin' && !p.many && (be || p.bare)) return fin({ do: p.amt.cmp === 'gte' || p.amt.cmp === 'lt' && p.neg ? 'floor' : 'cap', act: 'rent', obj: 'house', amt: amtOf(p.amt) });

  // --- no verb of force: "no dogs in the market", "stop smuggling", "2 loaves each", "curfew at ten"
  if (p.bare) return bare();
  function bare(ks0 = ks) {
    const f = ks0[0]; if (!f) return { ...out, fail: 'nothing' };
    if (f.k === 'act' && (f.form === 'base') && !p.neg) return imper(f, ks0.slice(1));
    if (p.neg || !ks0.some(c => c.k === 'who')) for (const c of ks0) if (c.k === 'at' && (p.neg || word('banned'))) p.at.push(...c.v);
    if (f.k === 'neg') { p.neg = true; const g = ks0.slice(1).find(c => c.k === 'act' || c.k === 'nom'); if (!g) return { ...out, fail: 'not what' }; return verb(g, ks0.slice(ks0.indexOf(g) + 1)); }
    if (p.neg || word('banned')) {
      p.neg = true; const w = ks0.find(c => c.k === 'who'), gs = ks0.filter(c => c.k === 'nom' || c.k === 'act'), o = ks0.filter(c => c.k === 'obj').flatMap(c => c.v);
      if (ks0[0].k === 'no' && ks0[1]?.k === 'unk' || ks0[0].k === 'no' && !ks0[1]) return { ...out, fail: `I do not know "${unk[0]}"` };
      if (gs.length) { if (p.unkPP === 'with') return { ...out, fail: 'with' }; return gs.length === 1 || gs.every(g => g.k === 'nom' || NOTHING.has(g.v)) || o.length ? fin(uniq(gs.map(g => g.v)).flatMap(v => each(/^(noise|music|fight|gamble|leave|sleep|work|light)$/.test(v) && !(v === 'light') ? [] : o, x => v === 'leave' ? { do: 'ban', act: 'leave', at: ['home'] } : verbRule(v, x)))) : { ...out, fail: 'too many verbs' }; }
      if (w && !o.length) { if (p.out || p.at.includes('street')) return fin({ do: 'ban', act: 'leave', at: ['home'] }, { who: every(w.v), ctx: 'home' }); if (p.at.length && !(p.at.length === 1 && p.at[0] === 'home')) return p.amt?.unit === 'person' ? fin({ do: 'cap', act: 'enter', amt: amtOf(p.amt) }, { who: [] }) : fin({ do: 'ban', act: 'enter' }, { who: every(w.v) }); return { ...out, fail: 'no what' }; }
      if (o.length) return fin(each(o, x => things(x)));
      if (p.amt && w) return { ...out, fail: 'how many' };
      return { ...out, fail: 'no what' };
    }
    const o = ks0.filter(c => c.k === 'obj').flatMap(c => c.v), g = ks0.find(c => c.k === 'nom' || c.k === 'act'), w = ks0.find(c => c.k === 'who');
    who = w ? every(w.v) : p.to.length ? every(p.to) : [];
    if (/^(quiet|silence|silent)$/.test(ks0.find(c => c.k === 'word')?.w) && !g) return fin({ do: 'ban', act: 'noise' });
    if (g?.v === 'leave' && g.k === 'nom') return fin({ do: 'ban', act: 'leave', at: ['home'] }, { ctx: 'home' });
    if ((word('reward') || word('bounty') || word('prize') || C.forEach || /\bfor (?:each|every|any|a|an)\b/.test(C.text)) && p.amt?.unit === 'coin') return bounty(p.amt, g, o);
    if (word('free') && o.length) return p.to.length || who.length ? fin(gift(o[0], who)) : fin({ do: 'cap', act: 'sell', obj: o[0], amt: { n: 0, unit: 'coin' } });
    if (p.only || times.length && p.only) { p.neg = true; if (g) return fin(each(NOTHING.has(g.v) ? [] : o, x => ({ do: 'schedule', act: g.v, obj: x })), { ctx: 'only', sched: true }); }
    if (p.amt?.unit === 'item' && o.length && /^(gte|gt)$/.test(p.amt.cmp ?? '')) return who.length ? fin({ do: 'require', act: /^(baker|farmer|miller|fisher)$/.test(who[0]) ? (o[0] === 'fish' ? 'fish' : 'make') : 'own', obj: o[0], amt: amtOf(p.amt) }) : { ...out, fail: 'at least, but who' };
    if (p.amt?.unit === 'coin' && o.length === 1 && !w && !unk.length && ks0.every(c => /obj|amt/.test(c.k))) { out.soft = 0.15; return PETS.has(o[0]) ? bounty(p.amt, g, o) : fin({ do: p.amt.cmp === 'gte' ? 'floor' : 'cap', act: o[0] === 'house' ? 'rent' : 'sell', obj: o[0], amt: amtOf(p.amt) }); }
    if (p.amt?.unit === 'item' && o.length) { p.may = true; const a = p.amt; return fin(/day|week|month/.test(a.per ?? '') ? { do: 'ration', obj: o[0], amt: amtOf(a) } : a.cmp === 'lte' || a.each || a.only || a.hh || a.per === 'person' ? { do: 'cap', act: PETS.has(o[0]) || /house|grain|flour|coin/.test(o[0]) ? 'own' : 'buy', obj: o[0], amt: amtOf(a) } : FAIL('a number and a thing')); }
    for (const c of ks0) if (w && c.k === 'at') p.at.push(...c.v);
    if (w && p.at.length && !unk.length && !o.length && (times.length || w.q === 'all')) { p.must = true; return go(w); }
    if (ks.length === 1 && p.at.length === 0 && ks[0].k === 'at' && who.length === 0) return { ...out, fail: 'a place and nothing else' };
    if (!w && !o.length && !g && !unk.length && ks0.some(c => c.k === 'at') && times.some(i => C.t[i].rel === 'in' && !C.t[i].period)) { p.at.push(...ks0.find(c => c.k === 'at').v); out.soft = 0.12; return fin({ do: 'schedule', act: 'open' }, { ctx: 'only', sched: true }); }
    const at = ks0.find(c => c.k === 'at'); if (at && p.to.length && at.v[0] !== 'town') { p.at.push(...at.v); return fin({ do: 'require', act: 'attend' }, { who: p.to, ctx: 'must' }); }
    return { ...out, fail: 'no verb' };
  }
  function gift(o, w) { const a = amts.find(a => a.unit === 'item'); if (!a) C.g.push('how much each'); return { do: 'subsidise', obj: o, amt: a ? amtOf(a) : { n: 1, unit: 'item', ...(C.per && { per: C.per }) }, who: every(uniq(w)) }; }
  function bounty(a, g, o) {
    if (a.cmp) return { ...out, fail: 'bounty' };
    const kill = o.find(x => PETS.has(x)); let v = g && !/^(pay|give|get|earn|carry)$/.test(g.v) ? g.v : kill ? 'kill' : (who.length || p.to.length) && /^(bread|ale|grain|flour|cheese|cloth|candle|rope|tool|wine|net|hat|medicine|boat|house)$/.test(o[0] ?? '') ? 'make' : null; if (kill && /^(own|carry|give|clean)$/.test(v)) v = 'kill';
    if (p.to.some(x => crime[x]) || ks.some(c => c.k === 'who' && crime[c.v[0]])) { v = 'report'; o = []; who = who.filter(x => !crime[x]); p.to = []; }
    if (!v) return { ...out, fail: 'a reward for what' };
    p.at = p.at.filter(x => x !== 'courthouse' || v !== 'kill');
    const n = amts.find(x => x !== a && x.unit === 'item');
    return fin({ do: 'bounty', act: v, obj: NOTHING.has(v) ? null : o[0], amt: amtOf(a, 1), ...(n && n.n > 1 && { if: [{ k: 'qty', op: 'gte', n: n.n }] }) }, { who: every(uniq([...who, ...p.to])) });
  }
  function things(x) { out.soft = Math.max(out.soft ?? 0, (x === 'rat' || x === 'gull' || !PETS.has(x) && !/weapon|hat/.test(x)) ? 0.12 : 0);                                           // "no X" where X is a thing
    if (x === 'boat' && !p.amt) return { do: 'ban', act: 'leave', at: ['harbour'] };
    if (PETS.has(x) && p.amt) return deed(p, 'own', x);
    if (p.at.length && x === 'fish' && /guts/.test(C.text)) return { do: 'ban', act: 'dump', obj: 'rubbish' };
    if (p.abroad) return { do: 'ban', act: 'export', obj: x };
    if (/\bforeign|import/.test(C.text)) return { do: 'ban', act: 'import', obj: x };
    if (p.amt) return deed(p, p.amt.unit === 'coin' ? 'sell' : /ale|wine/.test(x) ? 'drink' : 'own', x);
    if (x === 'coin' || x === 'medicine' && !p.at.length) return FAIL('no what');
    return { do: 'ban', act: usual(x, p), obj: x };
  }
  function thing(v, o) { return o ?? { sell: who[0] === 'tavernkeeper' ? 'ale' : who[0] === 'baker' ? 'bread' : who[0] === 'fisher' ? 'fish' : 'goods', buy: 'goods', hoard: 'goods', export: 'goods', import: 'goods', build: 'house', dump: 'rubbish', rent: 'house', make: { bake: 'bread', brew: 'ale' }[p.verb] }[v]; }
  function verbRule(v, o) {                                      // a named doing, under the force already found
    if (v === 'light' && o && !/^(lamp|candle)$/.test(o)) { if (o !== 'wood') return FAIL('burn what'); o = null; }
    o = thing(v, o); if (v === 'rent') o = 'house'; if (v === 'hoard' && !o) o = 'goods'; if (v === 'make' && !o) o = p.verb === 'bake' ? 'bread' : p.verb === 'brew' ? 'ale' : null; if (v === 'repair' && !o && !p.at.length) return FAIL('repair what'); if (/^(steal|smuggle|dump|gossip|insult|noise|loiter|beg|gamble|fight)$/.test(v) && p.must) return FAIL(`nobody demands "${v}"`); if (v === 'sell' && !o) o = 'goods'; if (v === 'export' || v === 'import' || v === 'buy') o ??= 'goods'; if (v === 'build') o ??= 'house'; if (v === 'dump') o ??= 'rubbish';
    if (/^(close|go|stay|put|use|let|want|eat|live|take|pay|charge|cost|get|lose|offer|serve|play|ring|walk|limit|ration|subsidise|tax|ban|stop|raise_price)$/.test(v)) return FAIL(`I cannot enforce "${v}"`);
    if (v === 'smuggle' && o && !/^(ale|wine|goods|food|luxury|weapon|cloth|salt|grain)$/.test(o)) o = 'goods';
    if (v === 'steal' && !o && p.must) return FAIL('steal');
    return deed(p, v, o);
  }
  function imper(f, rest) {
    if (rest.some(c => c.k === 'rel')) return { ...out, fail: 'a group I cannot pick out' };
    const o = rest.filter(c => c.k === 'obj').flatMap(c => c.v), g = rest.find(c => c.k === 'nom' || c.k === 'act'), w = rest.find(c => c.k === 'who'), a = p.amt;
    if (f.v === 'stop' || f.v === 'ban') { p.neg = true; if (rest[0]?.k === 'unk' && !g) return { ...out, fail: `I do not know "${unk[0]}"` }; if (g) return fin(each(NOTHING.has(g.v) ? [] : o, x => verbRule(g.v, x))); if (w && p.at.length && !o.length) return fin({ do: 'ban', act: 'enter' }, { who: every(w.v) }); if (w && crime[w.v[0]]) return fin({ do: 'ban', act: crime[w.v[0]] }, { who: [] }); if (f.v === 'stop') return { ...out, fail: 'stop what' }; if (o[0] === 'coin') return fin({ do: 'ban', act: 'own', obj: 'coin' }); return o.length ? fin(each(o, things)) : { ...out, fail: 'ban what' }; }
    if (f.v === 'close') { const at = rest.find(c => c.k === 'at'); if (at) p.at.push(...at.v); if (o[0] === 'shop' || at || p.at.length) return fin({ do: 'ban', act: 'open', obj: o[0] === 'shop' ? 'shop' : null }, { ctx: 'close' }); return { ...out, fail: 'close what' }; }
    if (f.v === 'limit' || f.v === 'ration') { if (!a) return { ...out, fail: 'how much' }; if (g?.v === 'hire') return wage(); p.neg = true; p.amt = { ...a, cmp: 'gt' }; if (!o.length && !g) return { ...out, fail: 'limit what' }; if (a.unit === 'item' && o.length) return fin(/day|week|month/.test(a.per ?? '') ? { do: 'ration', obj: o[0], amt: amtOf(a) } : { do: 'cap', act: PETS.has(o[0]) ? 'own' : 'buy', obj: o[0], amt: amtOf(a) }); return fin(each(o, x => verbRule(g?.v ?? (x === 'house' ? 'rent' : 'sell'), x))); }
    if (f.v === 'subsidise') { const m = amts.find(a => a.unit !== 'hour'); if (!m || !o.length) return { ...out, fail: 'how much' }; return fin({ do: 'subsidise', act: 'buy', obj: o[0], amt: amtOf(m) }, { who: every(p.to) }); }
    if (f.v === 'pay' || f.v === 'give' || f.v === 'offer') {
      const c = amts.find(a => a.unit === 'coin'), tw = uniq([...every(rest.filter(c => c.k === 'who').flatMap(c => c.v)), ...every(p.to)]);
      if (f.v === 'pay' && c && /^(gte|gt)$/.test(c.cmp ?? '') || f.v === 'pay' && tw.includes('worker')) return c ? fin({ do: 'floor', act: 'hire', amt: amtOf(c) }, { who: ['employer'] }) : fin({ do: 'floor', act: 'hire', amt: (C.g.push('the wage'), { n: 1, unit: 'coin' }) }, { who: [] });
      if (c && (/\bfor (?:each|every|any|a dead)\b/.test(C.text) || p.amt.of && PETS.has(p.amt.of))) return bounty(c, rest.find(x => x.k === 'nom' || x.k === 'act'), uniq([...o, ...(c.of && FORMS.get(c.of)?.obj ? [FORMS.get(c.of).obj] : [])]));
      if (c && !c.cmp && (tw.length || rest.some(c => c.k === 'who'))) return fin({ do: 'subsidise', amt: amtOf(c) }, { who: tw });
      const thing = o.find(x => x !== 'coin'); if (thing && f.v === 'give' && (tw.length || rest.some(c => c.k === 'who') || p.toQ)) return fin(gift(thing, tw));
      return { ...out, fail: 'give what to whom' };
    }
    if (f.v === 'let') { const m = rest.find(c => c.k === 'act' && c !== f); return { ...out, fail: 'let' }; }
    if (f.v === 'make' && g?.v) return { ...out, fail: 'make' };
    p.must = true; who = every(uniq([...(w ? w.v : [])])); return verb(f, rest);
  }
  function go(c) {                                               // being, going, staying somewhere
    if (p.away && p.must) { p.neg = true; p.must = false; }
    const home = p.at.includes('home'), at = uniq(p.at).filter(x => x !== 'town');
    if (p.only === 'who' && p.may && at.length) return fin({ do: 'ban', act: 'enter' });
    if (!so.length && (p.out && !at.length || at.length === 1 && at[0] === 'street')) { if (p.neg) return fin({ do: 'ban', act: 'leave', at: ['home'] }, { ctx: 'home' }); return { ...out, fail: 'go out' }; }
    if (so[0] === 'boat' && !who.length && p.must && /\b(back|in|home)\b/.test(C.text)) return fin({ do: 'require', act: 'moor', obj: 'boat' }, { ctx: 'back' });
    if (!at.length) return { ...out, fail: 'go where' };
    if (so.length && !who.length) { if (p.neg && so.every(x => PETS.has(x) || x === 'weapon')) return fin(each(so, x => ({ do: 'ban', act: x === 'weapon' ? 'carry' : 'own', obj: x }))); if (p.must && so.every(x => PETS.has(x))) return fin(each(so, x => ({ do: 'ban', act: 'own', obj: x, at: [], unless: [{ at }] }))); if (p.must && so[0] === 'boat') return fin({ do: 'require', act: 'moor', obj: 'boat' }, { ctx: 'at' }); if (so.every(x => x === 'rubbish')) return fin({ do: 'ban', act: 'dump', obj: 'rubbish', ...(p.must && { at: [], unless: [{ at }] }) }); return { ...out, fail: 'things do not go' }; }
    if (p.neg || p.only === 'who' && p.may) return fin({ do: 'ban', act: 'enter' });
    if (p.must) return home ? fin({ do: 'ban', act: 'leave', at: ['home'] }, { ctx: 'home' }) : fin({ do: 'require', act: 'attend' }, { ctx: 'must' });
    return { ...out, fail: 'a permission changes nothing' };
  }
  function verb(c, rest) { p.verb = c.verb;
    let o = rest.filter(x => x.k === 'obj').flatMap(x => x.v), v = c.v; const g = rest.find(x => x.k === 'nom'), n = rest.find(x => x.k === 'act' && x !== c), w = every(rest.filter(x => x.k === 'who').flatMap(x => x.v)), a = p.amt;
    const at = rest.filter(x => x.k === 'at').flatMap(x => x.v); if (at.length && !/^(clean|leave)$/.test(v)) p.at.push(...at);
    if (a?.of && FORMS.get(a.of)?.obj && !o.length && a.unit === 'item') o = [FORMS.get(a.of).obj]; if (!o.length && p.excess && /^(sell|give|share)$/.test(v)) o = [p.excess]; if (!o.length && v === 'sell' && sa?.v[0] === 'granary') o = ['grain'];
    if (v === 'give' && n && a?.unit === 'hour') return verb(n, rest.slice(rest.indexOf(n) + 1));
    if (p.off && /^(go|come|open|stay)$/.test(v)) v = v;
    const r1 = rest.filter(x => !/^(amt|be|neg|only)$/.test(x.k) && !(x.k === 'unk' && !unk.includes(x.w))); const core1 = r1[0]?.k === 'unk' && !g && !n && (!o.length || r1[1]?.k !== 'obj' || r1[1].i - r1[0].i > 1) && !(p.at.length && !o.length && !r1[0].k);
    if (g && r1[0] === g && /^(make|own|play|carry|light|give|clean)$/.test(v)) { if (g.v === 'light') { v = 'light'; } else v = g.v; if (g.v === 'work') v = 'work'; }
    else if (n && /^(go|stop|want|let|use|come|make)$/.test(v)) { if (v === 'stop') { p.neg = !p.neg; p.must = false; out.ctx = 'close'; } v = n.v; if (!o.length && (v === 'sell')) o = who[0] === 'tavernkeeper' ? ['ale'] : ['goods']; }
    if (g && v === 'go' && !p.at.length) { v = g.v; if (g.v === 'work') v = 'work'; }
    if (v === 'open' && c.verb === 'trade' && o.length) v = 'sell';
    if (/^(go|stay|walk|gather|live)$/.test(v) || v === 'enter' && !p.neg) {
      if (v === 'walk' && who[0] === 'guard' && p.at.length) return fin({ do: p.neg ? 'ban' : 'require', act: 'work' }, { ctx: 'must' });
      if (v === 'gather') { if (p.must && !a && p.at.length) return fin({ do: 'require', act: 'attend' }, { ctx: 'must' }); if (!a) return fin(deed(p, 'gather', null)); return fin(deed({ ...p, amt: { ...a, unit: 'person' } }, 'gather', null)); }
      if (v !== 'enter' && v !== 'live' && !(v === 'walk' && unk.length)) return so[0] === 'boat' && p.neg ? fin({ do: 'ban', act: 'leave', at: ['harbour'] }) : go(c); if (v === 'live' || v === 'walk') return { ...out, fail: `I cannot enforce "${v}"` };
    }
    if (v === 'enter') { if (so.length && !who.length) return go(c); if (a?.unit === 'person') return fin(deed(p, 'enter', null)); }
    if (v === 'leave') { if (so.some(x => x !== 'boat') && !who.length) return p.neg ? fin(each(so, x => ({ do: 'ban', act: 'export', obj: x })), {}) : { ...out, fail: 'leave' }; if (o.length && !/^(house|boat)$/.test(o[0]) && p.neg) return p.at.length ? fin(each(o, x => ({ do: 'ban', act: x === 'rubbish' ? 'dump' : 'leave', obj: x === 'rubbish' ? x : null }))) : { ...out, fail: 'leave what' }; if (so[0] === 'boat') return fin({ do: p.neg ? 'ban' : 'require', act: 'leave', at: ['harbour'] }); if (at[0] === 'home' || o[0] === 'house') return fin({ do: p.neg ? 'ban' : 'require', act: 'leave', at: ['home'] }, { ctx: 'home' }); if (at.length) p.at = [...at]; return fin(deed(p, 'leave', null)); }
    if (v === 'close') { if (sa) p.at.push(...sa.v); if (so.includes('shop') || o.includes('shop') || p.at.length || /^(tavernkeeper|merchant|shopkeeper|baker|butcher)$/.test(who[0] ?? '')) return fin(p.neg ? { do: 'require', act: 'open', obj: so.includes('shop') || o.includes('shop') ? 'shop' : null } : { do: 'ban', act: 'open', obj: so.includes('shop') || o.includes('shop') ? 'shop' : null, ...(who[0] === 'tavernkeeper' && !p.at.length && { at: ['tavern'] }) }, { ctx: p.neg ? 'must' : 'close' }); return { ...out, fail: 'close what' }; }
    if (v === 'light' && sa && !o.length && p.must) { p.at.push(...sa.v); return fin({ do: 'require', act: 'light' }, { ctx: 'at' }); }
    if (v === 'own' && !o.length && !so.length && a?.unit === 'coin') o = ['coin'];
    if (v === 'own' && a?.unit === 'coin' && o[0] && o[0] !== 'coin' && p.must) return fin(each(o, x => ({ do: a.cmp === 'gte' || a.cmp === 'gt' ? 'floor' : 'cap', act: 'sell', obj: x, amt: amtOf(a) })));
    if (v === 'open' && p.may && !p.only && times.some(i => C.t[i].rel === 'before')) { if (sa) p.at.push(...sa.v); out.soft = 0.15; return p.at.length || so.includes('shop') ? fin({ do: 'ban', act: 'open', obj: so.includes('shop') ? 'shop' : null }, { ctx: 'close' }) : { ...out, fail: 'open what' }; }
    if (v === 'open') { if (sa) p.at.push(...sa.v); const x = so.includes('shop') || o.includes('shop') ? 'shop' : null; if (!x && !p.at.length && !/shopkeeper|tavernkeeper|baker|merchant/.test(who[0] ?? '')) return { ...out, fail: 'open what' }; if (p.may && (p.only || times.length)) return fin({ do: 'schedule', act: 'open', obj: x }, { ctx: 'only', sched: true }); return fin(deed(p, 'open', x), { ctx: p.neg ? '' : 'open' }); }
    if (v === 'pay' || v === 'offer' && sa?.v[0] === 'town') return pays(c, rest, o, w);
    if (v === 'earn' && a?.unit === 'coin' && !a.cmp && p.decl) v = 'get';
    if (v === 'get') { if (g?.v === 'hire') return { ...out, fail: 'wages' }; const coin = amts.find(a => a.unit === 'coin'), x = o.find(y => y !== 'coin'); if (p.neg || p.may && !coin && !x) { if (x && a && p.neg) return fin(deed(p, 'buy', x)); return { ...out, fail: 'get what' }; } if (coin && coin.cmp) return { ...out, fail: 'get' }; if (coin && (C.forEach || coin.of) && !g) { const os = uniq([...o, ...(coin.of && FORMS.get(coin.of)?.obj ? [FORMS.get(coin.of).obj] : [])]).filter(x => x !== 'coin'); if (os.length) return bounty(coin, n, os); }
      if (coin) return who.includes('worker') && coin.per === 'day' ? fin({ do: 'floor', act: 'hire', amt: amtOf(coin) }, { who: [] }) : fin({ do: 'subsidise', amt: amtOf(coin) }); if (!x || unk.length && !sw) return { ...out, fail: 'get what' }; if (PETS.has(x)) { out.soft = 0.15; return fin({ do: 'require', act: 'own', obj: x }); } if (a?.cmp === 'lte' || a?.only || p.may) return fin(deed({ ...p, neg: false, may: true, must: false }, 'buy', x)); return fin(gift(x, who)); }
    if (v === 'give' && crime[who[0]] && p.must) { C.pen ??= { kind: 'seize' }; return fin({ do: 'ban', act: crime[who[0]] }, { who: [] }); }
    if (v === 'give') { const coin = amts.find(a => a.unit === 'coin'); if (sa?.v[0] === 'town' || !sub.length && !p.neg) return coin ? fin({ do: 'subsidise', amt: amtOf(coin) }, { who: [...w, ...p.to] }) : o.length ? fin(gift(o[0], [...w, ...p.to])) : { ...out, fail: 'give what' }; if (p.neg) return p.to.length || w.length ? (/^(ale|wine)$/.test(o[0]) ? fin(deed(p, 'buy', o[0]), { who: every([...p.to, ...w]) }) : { ...out, fail: 'give' }) : fin(deed(p, 'give', o[0])); if (a?.unit === 'pct') return p.at.includes('town') || !o.length ? fin({ do: 'tax', act: who.includes('fisher') ? 'fish' : 'earn', amt: amtOf(a) }) : { ...out, fail: 'a share' }; return fin({ do: 'require', act: 'give', obj: coin ? 'coin' : o[0], amt: a ? amtOf(a) : null }); }
    if (v === 'take' || v === 'eat') { if (o[0] === 'rubbish') v = 'carry'; else if (v === 'take' && o[0] === 'fish' && !at.length) v = 'fish'; else if (v === 'eat' && a?.unit === 'item' && o.length && (p.neg || p.may)) v = 'buy'; }
    if (v === 'use') { if (o[0] === 'boat') return fin(p.only === 'who' ? { do: 'ban', act: 'own', obj: 'boat' } : deed(p, 'own', 'boat')); if (/^(candle|lamp)$/.test(o[0])) v = 'light'; else return { ...out, fail: 'use what' }; }
    if (v === 'serve' || v === 'offer') { if (!o.length && who[0] === 'tavernkeeper') o = ['ale']; if (!o.length && !so.length) return { ...out, fail: 'serve what' }; v = 'sell'; }
    if (v === 'put') { if (p.out && o.some(x => /candle|lamp/.test(x))) return fin(each(o, x => ({ do: 'ban', act: 'light', obj: x })), { ctx: 'close' }); if (o.includes('rubbish') || so.includes('rubbish')) { if (p.neg) return fin({ do: 'ban', act: 'dump', obj: 'rubbish' }); const at = uniq(p.at); return at.length ? fin({ do: 'ban', act: 'dump', obj: 'rubbish', at: [], unless: [{ at }] }) : { ...out, fail: 'put' }; } return { ...out, fail: 'put what' }; }
    if (v === 'play') { if (who.includes('musician') || g?.v === 'music') v = 'music'; else return { ...out, fail: 'play' }; }
    if (v === 'ring') { if (!o.includes('bell') && !so.includes('bell')) return { ...out, fail: 'ring' }; return fin(deed(p, 'noise', null)); }
    if (v === 'kill' && c.verb === 'trap') v = 'kill';
    if (v === 'hire' && w.length) { if (p.neg && a?.unit !== 'coin') return fin({ do: 'ban', act: 'work' }, { who: w }); }
    if (v === 'light' && c.w === 'burn' && !o.length) return { ...out, fail: 'burn what' };
    if (v === 'light' && p.at.includes('street') && !o.length && p.must) o = ['lamp'];
    if ((v === 'own' || v === 'hoard') && p.unkPP === undefined && core1) return { ...out, fail: `I do not know "${unk[0]}"` };
    if (core1 && !/^(work|sleep|noise|enter|attend|report|open|insult|marry|fight)$/.test(v)) return { ...out, fail: `I do not know "${unk[0]}"` };
    if (v === 'own' && o.length && PETS.has(o[0]) && p.must && !a && p.prepAt) return fin(each(o, x => p.away ? { do: 'ban', act: 'own', obj: x } : { do: 'ban', act: 'own', obj: x, at: [], unless: [{ at: uniq(p.at) }] }), { who: [] });
    if (v === 'own' && o[0] === 'shop' && p.must) return { ...out, fail: 'own' };
    if (v === 'carry' && o[0] === 'rubbish') { if (p.neg) v = 'dump'; else { const at = uniq(p.at); return at.length ? fin({ do: 'ban', act: 'dump', obj: 'rubbish', at: [], unless: [{ at }] }) : { ...out, fail: 'carry' }; } }
    if (v === 'dump' && p.must) { const at = uniq(p.at); if (!at.length || o.some(x => !/rubbish|fish|food/.test(x))) return { ...out, fail: 'throw' }; }
    if (v === 'clean' && p.must) { if (o[0] && !/street|house|shop|well|boat|rubbish/.test(o[0])) return { ...out, fail: 'clean what' }; if (at.includes('street')) o = ['street']; else if (at.length) p.at.push(...at); }
    if (v === 'sell' && !o.length && at.length) return { ...out, fail: 'sell what' };
    if (v === 'evict') o = []; if (v === 'report') o = [];
    if (v === 'own' && !o.length && !so.length) return { ...out, fail: 'own what' };
    if (v === 'smuggle' && !o.length) o = [];
    if (v === 'sell' && p.neg && (p.to.length || w.length)) { const t = every(uniq([...p.to, ...w])); if (p.onlyTo) return fin(each(o, x => ({ do: 'ban', act: 'buy', obj: x, unless: [{ who: t }] })), { who: [] }); if (t.length) return fin(each(o, x => deed(p, 'buy', x)), { who: t }); }
    if (p.only === 'at' && (p.may || p.must)) return fin(each(o, x => ({ do: 'ban', act: v, obj: NOTHING.has(v) ? null : thing(v, x) })));
    if (p.only === 'who' && p.may) { p.neg = true; p.may = false; return fin(each(o, x => verbRule(v, x))); }
    if (p.only && p.may && (times.length && !a)) return fin(each(NOTHING.has(v) ? [] : o, x => ({ do: 'schedule', act: v, obj: thing(v, x) })), { ctx: 'only', sched: true });
    if (p.only && p.may && p.at.length && !a) { p.only = 'at'; return fin(each(o, x => ({ do: 'ban', act: v, obj: NOTHING.has(v) ? null : thing(v, x) }))); }
    if (NOTHING.has(v) && v !== 'work' && a?.unit === 'item') return { ...out, fail: 'a number' };
    const vs = uniq([v, ...rest.filter(x => x.k === 'act' && x !== c && x.cj && !x.pron && x.form === c.form && !/^(sell|get|pay|go|give)$/.test(x.v) && c.form === 'base').map(x => x.v)]).filter(x => x !== c.v || x === v);
    const ctx = p.must ? (v === 'moor' || v === 'sleep' || v === 'light' ? 'at' : 'must') : v === 'light' || v === 'noise' ? '' : '';
    return fin(vs.flatMap(z => each(NOTHING.has(z) && z !== 'music' ? [] : o, x => verbRule(z, x))), { ctx });
  }
  function pays(c, rest, o, w) {
    const a = amts.find(a => a.unit === 'coin') ?? amts.find(a => a.unit === 'pct'), to = every([...p.to, ...w]);
    if (sa?.v[0] === 'town' || sub.some(c => c.k === 'at' && c.v[0] === 'town')) { if (!a) return { ...out, fail: 'how much' }; if (a.per === 'item' && !to.length || /\bfor (?:each|every)\b/.test(C.text)) { const g = rest.find(c => c.k === 'nom' || c.k === 'act'); const lim = amts.find(z => z !== a && z.unit === 'coin' && z.cmp); if (g?.v === 'sell' || g?.v === 'make') return fin({ do: 'subsidise', act: g.v, obj: o[0] ?? (a.of && FORMS.get(a.of)?.obj), amt: amtOf(a), if: lim ? [{ k: 'price', op: lim.cmp, n: lim.n }] : null }, { who: to }); return bounty(a, g, o); } if (a.unit === 'pct') return o.length ? fin({ do: 'subsidise', act: 'buy', obj: o[0], amt: amtOf(a) }, { who: to }) : { ...out, fail: 'pay' }; return fin({ do: 'subsidise', amt: amtOf(a) }, { who: to }); }
    if (!a) return { ...out, fail: 'pay how much' };
    const g = rest.find(x => x.k === 'nom' || x.k === 'act' && x !== c), pet = o.find(x => x !== 'coin');
    if (w.includes('worker') || who.includes('employer') || g?.v === 'hire') { if (a.unit !== 'coin') return { ...out, fail: 'pay' }; const low = p.neg ? a.cmp === 'lt' : a.cmp !== 'lte'; if (p.neg && !a.cmp) return { ...out, fail: 'pay' }; return fin({ do: low ? 'floor' : 'cap', act: 'hire', amt: amtOf(a) }, { who: who.filter(x => x !== 'worker') }); }
    if (p.neg && g?.v === 'rent' && a.cmp) return fin(deed({ ...p, amt: a }, 'rent', 'house'), { who: who.filter(x => x === 'landlord') });
    if (p.neg) return pet && a.cmp ? fin(deed(p, 'buy', pet)) : { ...out, fail: 'pay' };
    if (to.length && !to.includes('magistrate')) return fin({ do: 'require', act: 'give', obj: 'coin', amt: amtOf(a) });
    if (a.cmp && a.cmp !== 'gte') return { ...out, fail: 'pay' };
    if (a.unit === 'pct' && unk.length) return { ...out, fail: 'pay a share' };
    if (so[0] === 'boat' && /^fishing/.test(sub.find(c => c.k === 'obj').w)) return fin({ do: 'tax', act: 'moor', obj: 'boat', amt: amtOf(a) }, { who: ['fisher'] });
    if (so.length && !who.length) return fin(each(so, x => ({ do: 'tax', act: taxed(x), obj: x, amt: amtOf(a) })));
    if (!sw && sub.length) return { ...out, fail: 'who pays' };
    const gv = g && !/^(pay|get|own|go)$/.test(g.v) ? g.v : null;
    if (pet) return fin({ do: 'tax', act: gv ?? taxed(pet), obj: pet, amt: amtOf(a) });
    return fin({ do: 'tax', act: gv ?? (p.at.length ? 'enter' : 'earn'), obj: gv ? thing(gv, null) : null, amt: amtOf(a) });
  }

  // --- a passive: the front thing is what it is done to
  const pa = acts[0];
  if (be && pa && pa.form !== 'ing' && !(pred.indexOf(pa) > 0 && pred.slice(0, pred.indexOf(pa)).some(c => c.k === 'at' || c.k === 'obj' || c.k === 'nom'))) {
    let v = pa.v; const o = so.length ? so : [];
    if (v === 'pay' || g_is(sub, 'hire')) { if (sn?.v === 'hire' || v === 'pay') { if (sw || sn) { const a = p.amt; if (a?.unit === 'coin') return sw && !a.cmp && !who.includes('worker') && !p.neg && !/hire/.test(sn?.v ?? '') && a.per ? fin({ do: 'subsidise', amt: amtOf(a) }) : wage(); } return wage(); } }
    if (v === 'ban' || v === 'stop') { p.neg = true; p.must = false; return banned(); }
    if (v === 'limit' || v === 'ration') { if (!p.amt) return { ...out, fail: 'how much' }; p.neg = true; p.amt = { ...p.amt, cmp: 'gt' }; if (p.amt.unit === 'item' && o.length) return fin(/day|week|month/.test(p.amt.per ?? '') ? { do: 'ration', obj: o[0], amt: amtOf(p.amt) } : { do: 'cap', act: 'buy', obj: o[0], amt: amtOf(p.amt) }); return o.length || sn ? fin(each(o, x => verbRule(sn?.v ?? 'sell', x))) : { ...out, fail: 'limit what' }; }
    if (v === 'own' && sa && !so.length) { p.at.push(...sa.v); return times.length ? fin(p.neg ? { do: 'ban', act: 'open' } : { do: p.only ? 'schedule' : 'require', act: 'open' }, { ctx: p.only ? 'only' : 'open', sched: !!p.only }) : { ...out, fail: 'held when' }; }
    if (v === 'close') { if (sa) p.at.push(...sa.v); return p.at.length || so.includes('shop') ? fin({ do: p.neg ? 'require' : 'ban', act: 'open', obj: so.includes('shop') ? 'shop' : null }, { ctx: 'close' }) : { ...out, fail: 'close what' }; }
    if (v === 'offer' || v === 'serve') v = 'sell';
    if (v === 'put' && o[0] === 'rubbish' && p.only && times.length) return fin({ do: 'schedule', act: 'dump', obj: 'rubbish' }, { ctx: 'only', sched: true });
    if (v === 'take' && o[0] === 'rubbish') v = 'put'; if (v === 'put' || v === 'carry' && o[0] === 'rubbish') { if (o.every(x => x === 'rubbish') && o.length) { const at = uniq(p.at); return p.neg ? fin({ do: 'ban', act: 'dump', obj: 'rubbish' }) : at.length ? fin({ do: 'ban', act: 'dump', obj: 'rubbish', at: [], unless: [{ at }] }) : { ...out, fail: 'put' }; } if (p.out && o.some(x => /candle|lamp/.test(x)) && !p.neg) return fin(each(o, x => ({ do: 'ban', act: 'light', obj: x })), { ctx: 'close' }); return { ...out, fail: 'put' }; }
    if (v === 'evict' || v === 'fire' || v === 'hire') { if (v === 'hire' && who.length && p.neg) return fin({ do: 'ban', act: 'work' }); return p.neg || p.must ? fin(deed(p, v, null), { who: every(p.agent) }) : { ...out, fail: v }; }
    if (v === 'give' && !p.neg) { if (sw && po.length) return fin(gift(po[0], who)); if (so.length && p.to.length) return p.agent.length ? fin({ do: 'require', act: 'give', obj: so[0], amt: amtOf(p.amt) }, { who: p.agent }) : p.amt?.unit === 'pct' || unk.length ? { ...out, fail: 'give' } : fin(gift(so[0], p.to)); return { ...out, fail: 'give' }; }
    if (v === 'light' && sa && p.must) { p.at.push(...sa.v); return fin({ do: 'require', act: 'light' }, { ctx: 'at' }); }
    if (!o.length) { if (sn && /^(hoard|light)$/.test(sn.v)) return { ...out, fail: 'passive' }; return { ...out, fail: `"${pa.w}" what` }; }
    if (v === 'sell' && p.to.length && p.neg) return fin(each(o, x => deed(p, 'buy', x)), { who: p.to });
    if (/^(sell|export)$/.test(v) && p.abroad) v = 'export';
    if (v === 'own' && PETS.has(o[0])) { if (p.at.length && p.must) return go(pa); if (p.must && /\b(in|inside|indoors)\b/.test(C.text)) return fin(each(o, x => ({ do: 'ban', act: 'own', obj: x, unless: [{ at: ['home'] }] }))); }
    who = every(p.agent);
    if (p.only === 'at' || p.only && p.at.length && !times.length) { p.only = 'at'; return fin(each(o, x => ({ do: 'ban', act: v, obj: x }))); }
    if (p.only && p.agent.length) return fin(each(o, x => ({ do: 'ban', act: v, obj: x, unless: [{ who }] })), { who: [] });
    if (p.onlyTo) return fin(each(o, x => ({ do: 'ban', act: 'buy', obj: x, unless: [{ who: every(p.to) }] })), { who: [] });
    if (p.only && times.length) return fin(each(o, x => ({ do: 'schedule', act: v, obj: x })), { ctx: 'only', sched: true });
    return fin(each(o, x => verbRule(v, x)), { ctx: p.must ? (v === 'light' || v === 'moor' ? 'at' : 'must') : '' });
  }
  function g_is(l, v) { return l.some(c => c.k === 'nom' && c.v === v); }
  function banned() {
    const g = sn ?? pn; p.neg = true; p.must = p.may = false;
    if (g) return fin(each(NOTHING.has(g.v) ? [] : so, x => verbRule(g.v, x)));
    if (so.length) return fin(each(so, things));
    if (sw && p.at.length) return fin({ do: 'ban', act: 'enter' });
    if (sw && crime[sw.v[0]]) return fin({ do: 'ban', act: crime[sw.v[0]] }, { who: [] });
    return { ...out, fail: 'ban what' };
  }
  if (be && word('banned')) return p.neg ? { ...out, fail: 'not banned' } : banned();
  if (be && w0 === 'allowed') { if (p.neg) return banned(); if (p.only || ks.some(c => c.k === 'only')) { const g = sn, os = g && NOTHING.has(g.v) ? [] : so; if (!g && !so.length) return { ...out, fail: 'allowed' }; if (times.length) return fin(each(os, x => ({ do: 'schedule', act: g?.v ?? usual(x, { neg: true }), obj: x })), { ctx: 'only', sched: true }); if (p.at.length) { p.only = 'at'; return fin(each(os, x => ({ do: 'ban', act: g?.v ?? usual(x, { neg: true }), obj: x }))); } if (p.to.length) return fin(each(os, x => ({ do: 'ban', act: g?.v ?? usual(x, { neg: true }), obj: x, unless: [{ who: every(p.to) }] })), { who: [] }); } return { ...out, fail: 'a permission changes nothing' }; }
  if (w0 === 'closed') { if (sa) p.at.push(...sa.v); return p.at.length || so.includes('shop') ? fin({ do: p.neg ? 'require' : 'ban', act: 'open', obj: so.includes('shop') ? 'shop' : null }, { ctx: 'close' }) : { ...out, fail: 'closed what' }; }
  if (w0 === 'open') { if (sa) p.at.push(...sa.v); const x = so.includes('shop') ? 'shop' : null; if (!x && !p.at.length) return { ...out, fail: 'open what' }; if (p.may && !p.only && times.some(i => C.t[i].rel === 'before')) { out.soft = 0.15; return fin({ do: 'ban', act: 'open', obj: x }, { ctx: 'close' }); } if (p.neg) return fin({ do: 'ban', act: 'open', obj: x }, { ctx: 'open' }); return fin(p.only || ks.some(c => c.k === 'only') || p.may ? { do: 'schedule', act: 'open', obj: x } : { do: 'require', act: 'open', obj: x }, { ctx: p.only || ks.some(c => c.k === 'only') ? 'only' : 'open', sched: !!p.only }); }
  if (/^(quiet|silent|silence)$/.test(w0)) return p.neg ? { ...out, fail: 'quiet' } : fin({ do: 'ban', act: 'noise' });
  if (w0 === 'asleep') return fin(deed(p, 'sleep', null), { ctx: 'at' });
  if (sn && p.amt && be && !pa) { p.neg = !p.must && p.neg; return fin(deed(p, sn.v, NOTHING.has(sn.v) ? null : so[0])); }
  if (sn && times.length && be && (p.only || ks.some(c => c.k === 'only'))) return fin({ do: 'schedule', act: sn.v, obj: NOTHING.has(sn.v) ? null : so[0] }, { ctx: 'only', sched: true });
  if (be && so.length && so.every(x => /candle|lamp/.test(x)) && p.out && !p.neg) return fin(each(so, x => ({ do: 'ban', act: 'light', obj: x })), { ctx: 'close' });
  if (be && !pa) for (const c of pred) if (c.k === 'at') p.at.push(...c.v);
  if (be && !pa && !po.length && !pn) { if (sa && !sw && !so.length && !times.length && /limit/.test(C.text) && p.off) { p.at.push(...sa.v); return fin({ do: 'ban', act: 'enter' }); } return p.at.length || p.out ? go() : { ...out, fail: 'be what' }; }
  if (!sub.length && !who.length && p.must && pa) return verb(pa, pred.filter(c => c !== pa));
  if (pa && pa.form !== 'ing' || pa && !be) {
    // things that act: "rats must die", "boats must dock", "bread may not leave the town"
    if (sa && !sw && pa.v === 'own' && p.amt && sa.v[0] !== 'town' && !allObj.length && !unk.length && p.at.length + sa.v.length === 1) { p.at.push(...sa.v); return fin({ do: 'cap', act: 'enter', amt: { n: p.amt.n, unit: 'person' } }); }
    if (sa && !sw && !so.length && (!/^(close|open|sell|give|pay|get|buy|offer|light)$/.test(pa.v) || sa.v[0] === 'town' && !/^(give|pay|offer)$/.test(pa.v))) return { ...out, fail: 'a place that acts' };
    if (sa && !sw && /^(sell|give)$/.test(pa.v)) p.at.push(...sa.v);
    if (so.length && !sw) { const v = pa.v, o = pred.filter(c => c.k === 'obj').flatMap(c => c.v); if (/^(get|earn|pay)$/.test(v) && amts[0]?.unit === 'coin' && (v !== 'pay') && !p.neg) return bounty(amts[0], pred.find(c => c.k === 'act' && c !== pa) ?? sub.find(c => c.k === 'act'), so); if (so[0] === 'boat' && o[0] === 'lamp' && /^(own|carry|light)$/.test(v) && p.must) return fin({ do: 'require', act: 'light', obj: 'lamp' }, { ctx: 'at' }); if (so[0] === 'boat' && /^(moor|report|leave|go|stay|enter)$/.test(v)) return v === 'moor' && p.only && times.length ? fin({ do: 'schedule', act: 'moor', obj: 'boat' }, { ctx: 'only', sched: true }) : v === 'moor' ? fin(deed(p, 'moor', 'boat'), { ctx: 'at' }) : v === 'report' ? fin(deed(p, 'report', null), { who: ['sailor'] }) : v === 'enter' && p.neg ? fin({ do: 'ban', act: 'moor', obj: 'boat' }) : verb(pa, pred.filter(c => c !== pa)); if (/^(go|give)$/.test(v) && amts[0]?.unit === 'pct' && p.at.length) { p.at = []; return fin(each(so, x => ({ do: 'tax', act: x === 'fish' ? 'fish' : /bread|ale|grain|flour|cheese/.test(x) ? 'make' : 'sell', obj: x, amt: amtOf(amts[0]) }))); } if (v === 'leave' || v === 'close' || v === 'open' || /^(go|stay|enter|walk)$/.test(v) || v === 'pay' || v === 'cost') return v === 'pay' ? pays(pa, pred, o, []) : verb(pa, pred.filter(c => c !== pa)); if (v === 'sell' && !o.length && p.amt) return fin(each(so, x => deed(p, 'sell', x))); if (v === 'ring') return fin(deed(p, 'noise', null)); if (so.includes('house') && /^(own|light|get|clean)$/.test(v)) { who = ['household']; return verb(pa, pred.filter(c => c !== pa)); } return { ...out, fail: 'a thing that acts' }; }
    if (sn && !sw) return { ...out, fail: 'a doing that acts' };
    if (unk.length && !sw && sub.length && !sa) return { ...out, fail: `I do not know "${unk[0]}"` };
    return verb(pa, pred.slice(pred.indexOf(pa) + 1));
  }
  if (pn) { if (sw && p.at.length && !p.neg && pn.v !== 'work') return { ...out, fail: 'be what' }; return sw ? fin(verbRule(pn.v, NOTHING.has(pn.v) ? null : po[0])) : { ...out, fail: 'be what' }; }
  if (so.includes('rat') && unk.some(w => /^(die|dead|go|killed|gone)$/.test(w)) && p.must) return fin({ do: 'require', act: 'kill', obj: 'rat' });
  if (p.out && sw || p.at.length && sw) return go();
  return { ...out, fail: unk.length ? `I do not know "${unk[0]}"` : 'no verb' };
}

// ---------------------------------------------------------------- 7. sentences
const isTime = /^(?:(?:it|there|its|they|the|a|an|on|in|at|for|is|are|be|during|and|or|,|only)\s+)*@t(\d+)(?:\s*(?:,|and|or)?\s*@t(\d+))*\s*$/;
const own = o => PETS.has(o) || /house|shop|boat|land|coin|grain|bread/.test(o);
// What an exception lets off: a group, a time, a place, a licence or an owner. Returns { sc:[scopes], lost }.
function scope(x, C, clausal) {
  x = ` ${x.replace(/@p/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '')} `; const sc = [], lost = [];
  const ts = [...x.matchAll(/@t(\d+)/g)].map(m => +m[1]); const rest = x.replace(/@t\d+/g, ' ').trim();
  if (/\b(license|permit|permission|licensed)\b/.test(rest) && !/\bpermission of|from\b/.test(rest)) { sc.push({ if: [{ k: 'licensed' }] }); return { sc, lost }; }
  if (ts.length && /^(?:(?:it|there|its|is|are|the|a|an|on|in|at|for|during|when|if|or|and|days?|be|only|there is)\s*)*$/.test(rest)) { const s = settle(ts, C, ''); if (s.when) { if (s.when.hours && !C.t[ts[0]].soft) C.g.push(...s.guess); return { sc: [{ when: s.when }], lost }; } }
  let m;
  if (m = rest.match(/\b(?:own|owns|has|have|keeps?|with)\b (?:already )?(?:a |an |the )?(?:already )?([a-z]+)/)) { const o = FORMS.get(m[1])?.obj; if (o && own(o)) return { sc: [{ if: [{ k: 'owns', obj: o }] }], lost }; }
  const ch = chunk(rest, C), ws = ch.filter(c => c.k === 'who').flatMap(c => c.v).filter(w => w !== 'everyone'), at = ch.filter(c => c.k === 'at').flatMap(c => c.v).filter(x => x !== 'town'), un = ch.filter(c => c.k === 'unk').map(c => c.w), vb = ch.some(c => c.k === 'act' || c.k === 'must' || c.k === 'may' || c.k === 'maynot');
  const copular = /^(?:(?:if|when|that|the|a)\s+)*(?:they|he|she|you|it|the person|a person|person) (?:is|are) (?:also )?(?:a |an |the )?[a-z]+$/.test(rest) || !/\b(they|he|she|you|it) /.test(rest) && !vb && !/^(?:the |a |an )?[a-z]+(?: [a-z]+)? (?:is|are|has|have)\b/.test(rest);
  if (clausal && (!copular || un.length)) return { sc, lost: [rest] };
  if (ws.length) { if (at.includes('tavern')) ws.push('tavernkeeper'); if (at.includes('bakery')) ws.push('baker'); sc.push({ who: uniq(ws).slice(0, 6) }); if (un.length) lost.push(...un); }
  else if (at.length && !vb) { sc.push({ at: uniq(at) }); if (un.length) lost.push(...un); }
  else lost.push(rest);
  if (ts.length && sc.length) { const s = settle(ts, C, ''); if (s.when) sc[0].when = s.when; }
  return { sc, lost };
}
const OP = w => /over|above|more|exceed|higher|greater|rises? past/.test(w) ? 'gt' : /at least/.test(w) ? 'gte' : /at most/.test(w) ? 'lte' : 'lt';
const objIn = t => { for (const w of t.match(/[a-z]+/g) ?? []) { const o = FORMS.get(w)?.obj; if (o && o !== 'coin') return o; } return null; };
// "if the granary falls below 50 sacks", "while there is a shortage of bread". Returns { cond } or { act } or null.
function condition(b, C) {
  let m; const o = objIn(b);
  const cmp = b.match(/\b(over|above|more than|exceeds?|higher than|greater than|at least|at most|under|below|less than|fewer than|lower than) (\d+)( coins| percent)?/);
  if (/\bless than half|half (?:full|empty)|under half|below half/.test(b) && (o || /granary|stores?/.test(b))) return { cond: { k: 'stock', obj: o ?? 'grain', op: 'lt', n: 50 } };
  if (cmp && cmp[3] === ' coins' && (o || /\bprice\b/.test(b)) && !/\b(have|has|own|owns|with)\b/.test(b)) return { cond: { k: 'price', op: OP(cmp[1]), n: +cmp[2] }, priceOf: o };
  if (/\b(?:has|have|own|owns) no\b/.test(b)) return null;
  if (cmp && /\b(you|he|they|someone|anyone|person|merchant)\b.*\b(have|has|own|owns)\b/.test(b)) return cmp[3] === ' coins' ? { cond: { k: 'wealth', op: OP(cmp[1]), n: +cmp[2] } } : o ? { cond: { k: 'owns', obj: o, op: OP(cmp[1]), n: +cmp[2] } } : null;
  if (cmp && !cmp[3] && (o || /granary|stores?/.test(b)) && /\b(granary|stores?|stock|town|there|falls?|drops?|left|runs?|is|are|we|has|holds?)\b/.test(b)) return { cond: { k: 'stock', obj: o ?? 'grain', op: OP(cmp[1]), n: +cmp[2] } };
  if (o && /\b(shortage|scarce|short|low|scarcity|famine|not enough|little)\b/.test(b)) { C.g.push('how little counts as a shortage'); return { cond: { k: 'stock', obj: o, op: 'lt', n: 10 } }; }
  if (o && /\b(runs? out|run out|finish(ed)?|is gone|no more|there is no|no [a-z]+ left|sold out)\b/.test(b)) return { cond: { k: 'stock', obj: o, op: 'lt', n: 1 } };
  if (o && /\b(available|there is|we have|is left|in stock)\b/.test(b) && b.split(' ').length < 9) return { cond: { k: 'stock', obj: o, op: 'gt', n: 0 } };
  if (/^\s*(?:the |a |any |some)?\s*(?:you|they|he|she|someone|somebody|anyone|anybody|people|person|i)\b/.test(b)) return { act: b.replace(/^\s*(?:the |a |any |some)?\s*(?:you|they|he|she|someone|somebody|anyone|anybody|people|person|i)\s+(?:(?:is|are|get|gets|be)\s+)?(?:(?:caught|found|seen|guilty of)\s+)?(?:guilty of )?/, '') };
  return null;
}
const REASON = /(?:,\s*|\s)(?:because|as it is|as they are|since (?:it|they|we|the|you)|so that|so (?:as )?(?:the|we|they|it|you|i|nobody|people|everyone|children)\b(?! long)|in order to|to keep the|to stop the|for the sake of|for reasons of|in case of|in case|to avoid|to prevent|in the name of|which (?:is|i|nobody|are|will|makes|wont|must|means)|this is|it (?:stinks|smells|upsets|scares|is (?:only|too|bad|not|very|dangerous|the))|they (?:have|deserve|need|know)|i (?:mean|am|have|do|can|know|think|hope|must)|we (?:need|are|have|can|know)|is (?:dangerous|bad|very)|as (?:it|they|we|i|he|if)|just do it|no (?:excuses|exceptions|swapping|questions|matter|buts|ifs)|that is|thank you|sorry|(?<=, )(?:and )?(?:there (?:is|are)|the (?:cost|costs|proceeds|money|revenue|income|difference))|and (?:they|he|she|it|we) (?!must|may|maynot|@p|pays?)|and (?:the (?:food|money|proceeds|rest)|it|they) (?:goes?|is spent|are spent) (?:to|towards|back)|fair is|and i mean|simple as|or else(?= *$)|for the (?:good|benefit|safety|health) of|for (?:fear|safety|health)|whether|regardless|even (?:if|when|though)|although|though|not even|if (?:you )?(?:please|possible)|if you (?:know|ask|want)|by order)\b.*$/;
const COMMENT = /^\s*(?:no (?:exceptions?|excuses?|buts|ifs)|that is (?:it|all|final)|i (?:mean|am|said|have|do|will|know|think)|this (?:is|means)|it (?:stinks|smells|is)|thank|sorry|forever|fair is|please|simple|end of|we |by order|you have been|or else|ever|period|done|let us|which|and that)/;

const FRAME = new Set('pay charge cost get close go stay put tax ban stop limit ration subsidise let offer serve give own walk carry play ring hire rent earn sell buy make hoard use leave gather raise_price'.split(' '));
function sentence(s0, out, first) {
  const C = { t: [], a: [], g: [], text: s0 }, lost = []; let s = ` ${s0.trim()} `, pre = 0, m;
  const ifs = [], unless = []; let weeks = null, butNot = null;
  const reason = s.slice(8).match(REASON); if (reason && s.slice(0, 8 + reason.index).trim().split(' ').length > 1) { s = s.slice(0, 8 + reason.index) + ' '; lost.push(reason[0].replace(/^[ ,]+/, '').trim()); }
  // ages
  s = s.replace(/\b(children|child|kids?|nobody|anyone|everyone|people|person|anybody|boys and girls)( (?:who (?:is|are) |aged )?)(under|below|younger than|less than|over|above|older than)(?: the age of| age)? (\d+)s?\b(?: years)?(?: old| of age)?(?! coins| percent)/, (_, w, __, c, n) => { const lt = OP(c) === 'lt' || c === 'younger than'; ifs.push({ k: 'age', op: lt ? 'lt' : 'gt', n: +n }); return w === 'nobody' && lt && n <= 18 ? 'no children' : lt && n <= 18 && /any|every|people|person/.test(w) ? 'children' : w; });
  s = s.replace(/\b(?:(?:which|that|who) (?:is|are|has been) |if (?:it|its|it is|they are|its it) ?(?:is )?|when (?:it|they) (?:is|are) )?(more than|over|older than|above|at least) (\d+) (days?|weeks?) old\b/, (_, c, n, u) => { ifs.push({ k: 'age', op: c === 'at least' ? 'gte' : 'gt', n: /week/.test(u) ? n * 7 : +n }); return ' '; }).replace(/\b(\w+) older than (\d+) (days?)\b/, (_, w, n) => { ifs.push({ k: 'age', op: 'gt', n: +n }); return w; });
  // how long the law lasts
  s = s.replace(/\b(?:for|during|over) (?:the )?(?:next |coming )?(\d+|a|one) (week|month|year)s?\b(?! (?:in|of (?:jail|labour)))|\bfor the next (week|month|year)\b/, (all, n, u, v) => { if (/or |@p/.test('')) return all; weeks = Math.min(52, (+n || 1) * ({ week: 1, month: 4, year: 52 }[u ?? v])); return ' '; }).replace(/\b(?:until next week|this week|for this week)\b/, () => { weeks = 1; return ' '; }).replace(/\bthis month\b/, () => { weeks = 4; return ' '; });
  const wk = weeks; const s1 = s;
  s = takePen(s, C); if (C.pen && wk && /jail|labour|shame/.test(C.pen.kind) && !('n' in C.pen)) { C.pen.n = wk * 7; weeks = null; }
  s = takeTime(s, C);
  // exceptions
  const lift = (txt, cl) => { const r = scope(txt, C, cl); for (const x of r.sc) unless.push(x); if (r.lost.length) { lost.push(...r.lost.map(x => x.trim()).filter(Boolean)); pre += r.sc.length ? 0.15 : 0.22; } };
  if (m = s.match(/^(.*),\s*([^,]+?)\s+(?:is |are )?(?:excepted|excluded|exempt(?:ed)?)\b\s*,?(.*)$/) ?? s.match(/^(.*?)(?:,| )\s*((?:[a-z@0-9]+\s+){1,5}?)(?:is |are )?(?:excepted|excluded|exempt(?:ed)?)\b\s*,?(.*)$/)) { const before = m[1].split(',') , tail = m[2]; if (before.join('').trim()) { lift(tail.replace(/^(?:the|and) /, ''), false); s = ` ${m[1]} ${m[3]} `; } }
  const EX = /,?\s*\b(?:(?:and |but )?(?:except(?:ing)?(?: for| that| by| on| to| when| if| in| where| from| with)?(?= )|save(?: for| where| that| when| in)?(?= (?:the|a|any|on|in|for|where|that|when|by|@|[a-z]+s\b))|other than|apart from|aside from|but not|but never|excluding|with the exception of|not (?:counting|including)|unless)|(?<=\b(?:everyone|everybody|anyone|nobody|town|all|day|every day|people) )(?:but|bar)|only not)\b/;
  for (let g = 0; g < 4 && (m = s.match(EX)); g++) {
    const head = s.slice(0, m.index), tail = s.slice(m.index + m[0].length), start = !head.trim(), word = m[0].trim();
    let end = start ? tail.search(/,/) : tail.search(/,? (?=must\b|maynot\b|may\b(?! be))|, (?:and|who|which|but|when|in which|provided|then)\b|,? (?=except|unless|and except)/);
    if (word.endsWith('unless') && !start) { const e = tail.search(/, (?:in which|and (?:then|even)|but|who|which|then)\b/); end = e; }
    if (end < 0) end = tail.length; const x = tail.slice(0, end); let rest = tail.slice(end);
    if (/^, (?:in which|who|which|when|provided)/.test(rest)) { lost.push(rest.replace(/^, /, '').trim()); rest = ''; pre += 0.1; }
    s = `${head} ${start ? rest.replace(/^,/, '') : rest} `;
    if (/but not|but never|only not/.test(word) && /\b(may|allowed|permitted)\b/.test(head)) { s = ` ${head.replace(/ may /, ' maynot ').replace(/\b(allowed|permitted)\b/, 'banned').replace(/\b(everywhere|anywhere)\b/, '')} ${x.replace(/ and not /g, ' and ')} ${rest} `; C.flip = true; continue; }
    if (C.flip && /but not/.test(word)) { s = `${head} and ${x} ${rest}`; continue; } else lift(x, /(unless|where|when|if|that|to)$/.test(word));
  }
  if (m = s.match(/\b(?:and )?until (?!@)(.*?)(?=, |$)/)) { lost.push(m[0].trim()); s = s.replace(m[0], ' '); pre += /enough|shortage|further notice|over|again|better|notice/.test(m[0]) ? 0.1 : 0.45; }
  // conditions
  s = s.replace(/\b(?:while|when|whenever|if|during)\s+(?:there is |it is |its |on )?(?=@t)/g, ' ');
  for (let g = 0; g < 2 && (m = s.match(/(?:^|[ ,]+)(?:and )?\b(if|when|whenever|while|once|as long as|so long as|provided(?: that| always that)?|where|in times when|for so long as|in times of|during|any time)\b (?!who|the @)(.+?)(?=, (?!and\b)|\bthen\b|$| (?:nobody|no [a-z]+ (?:must|may|maynot)|(?:the |all |every )?[a-z]+ (?:must|may|maynot))\b)/)); g++) {
    const body = m[2], c = condition(body, C), onlyIf = /\bonly\s*$/.test(s.slice(0, m.index)) && / may /.test(s), rest = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length).replace(/^\s*(?:,|then)+/, ' ')}`;
    if (onlyIf && c?.cond) { unless.push({ if: [c.cond] }); s = rest.replace(/ only\b/, '').replace(/ may /, ' maynot '); continue; }
    if (c?.cond) { if (c.priceOf !== undefined) C.priceOf = c.priceOf; ifs.push(c.cond); s = rest; continue; }
    if (c?.act && /if|when/.test(m[1]) && (C.pen || !rest.trim().match(/^(?:the|every|no|nobody|all)\b/) && !s.slice(0, m.index).trim())) { const main = rest.replace(/^\s*(?:,|and|then)?\s*(?:the )?(?:you|they|he|she|it|we)\b/, ' ').trim(); s = ` anyone who ${c.act} ${main} `; C.iff = true; break; }
    if (s.slice(0, m.index).trim() && !/^(or|and)$/.test(s.slice(0, m.index).trim())) { lost.push(`${m[1]} ${body}`.trim()); pre += 0.3; s = rest; continue; }
    return { fail: `I cannot check "${(m[1] + ' ' + body).trim()}"`, cond: true, lost };
  }
  s = s.replace(/\b(?:between them|in total|altogether|at (?:any )?(?:one|1|a) time|at (?:all|any) times?|at once|at the same time|as a gift)\b/g, ' ');
  s = s.replace(/\bin (?:any )?(?:a |1 |one )?(?:single )?(?=(?:day|week|month)\b)/g, 'a ');
  C.forEach = /\bfor (?:each|every|any|a dead)\b/.test(s);
  s = takeAmt(s, C);
  s = s.replace(/\b(?:more|less|fewer|higher|lower|cheaper|better|longer|bigger|larger|dearer|over|under|above|below) than\b|\bexceed(?:s|ing)?\b/g, ' more_than ');
  if (/more_than/.test(s)) return { fail: 'a comparison without a number', lost };
  let never = null; s = s.replace(/,? (?:and|but) (?:never|not|maynot) to (?:the |any )?([a-z ]+?)(?= *[.,]| *$)/, (m0, w) => { const f = FORMS.get(w.trim())?.who; if (!f) return m0; never = f; return ' '; });
  // clauses
  const parts = split(s), rules = []; let subj = '', conf = 1 - pre, any = false, failed = null, guess = [];
  for (const q of parts) {
    let text = q; if (/^\s*(?:and |but |or |then |also |, )*(?:must|may|maynot)\b/.test(q) && subj) text = `${subj} ${q.replace(/^\s*(?:and |but |or |then |also |, )+/, '')}`;
    const mm = text.match(/^(.*?)\b(must|may|maynot)\b/); if (mm) subj = mm[1].replace(/^\s*(?:and|but|,)\s*/, '');
    const c0 = C.pen; const ch = chunk(text, C); while (ch[0]?.k === 'conj') ch.shift();
    if (!ch.length) continue;
    const cost = ch.filter(c => c.fixed).length * 0.08;
    let r = clause(ch, C);
    if (r.fail || !r.rules) { failed ??= r.fail; if (parts.length > 1) { conf -= any ? 0.22 : 0.4; lost.push(text.replace(/@[atp]\d*/g, '').replace(/\s+/g, ' ').trim()); } continue; }
    any = true; conf -= cost + (r.soft ?? 0); if (r.penned && C.pen && parts.length > 1) { for (const x of r.rules) x.pen = { ...C.pen }; C.pen = null; }
    const st = settle(r.times, C, r.ctx || (r.rules[0].do === 'ban' && r.times.some(i => C.t[i]?.rel === 'at' && !C.t[i].w.includes('time')) ? 'close' : '')); let bad = null;
    if (r.unk.length) { conf -= 0.26 * Math.min(3, r.unk.length); lost.push(...r.unk); }
    if (r.lostRel) conf -= 0.2; if (ch.some(c => c.k === 'only') && !unless.length && !r.rules.some(x => x.unless || x.do === 'schedule' || x.do === 'cap' || x.do === 'ration')) conf -= 0.3;
    for (const x of r.rules) { if (st.when && !x.when) x.when = { ...st.when }; if (x.do === 'schedule' && !x.when) bad = 'no time'; if (x.if === undefined && C.cond) x.if = C.cond; }
    if (st.guess.includes('CLASH')) bad = 'two sets of hours'; if (bad) { failed ??= bad; any = rules.length > 0; conf -= 0.4; continue; }
    if (st.when) guess.push(...st.guess); if (r.times.length && !st.when && !r.times.every(i => C.t[i]?.all)) { conf -= 0.2; }
    // everything named must be somewhere in the rule
    const buys = r.rules.some(x => x.act === 'buy'); const seen = (buys ? '"tavernkeeper""merchant""baker""shopkeeper"' : '') + JSON.stringify(r.rules) + JSON.stringify(unless) + JSON.stringify(ifs), miss = ch.filter(c => /^(obj|who|at)$/.test(c.k) && c.v.some(v => !/^(everyone|coin|smuggler|thief|town|worker|employer|rat|household|landlord|tenant|home|house)$/.test(v) && !seen.includes(`"${v}"`)));
    const used = new Set(r.rules.map(x => x.act)), left = ch.filter(c => /^(act|nom)$/.test(c.k) && !used.has(c.v) && !FRAME.has(c.v) && !(c.v === 'light' && used.has('own')) && !r.rules.some(x => x.if));
    if (left.length && !r.penned) { conf -= 0.3; lost.push(...left.map(c => c.w)); }
    if (r.rules.length > 1 && r.rules.every(x => x.do === 'ban' && x.act === 'own') && / and /.test(text)) conf -= 0.15;
    if (miss.length) { conf -= 0.25 * miss.length; lost.push(...miss.map(c => c.w)); }
    if (ch.filter(c => c.k === 'amt').length > r.rules.filter(x => x.amt || x.pen).length + (C.pen ? 1 : 0) + (C.cond ? 1 : 0) + (r.rules.some(x => x.if) ? 1 : 0)) { conf -= 0.45; lost.push('one of the numbers'); }
    if (C.per && C.per !== 'day') for (const x of r.rules) if (x.do === 'require' && !x.amt && /^(clean|attend|kill|repair|give|sell|buy|make)$/.test(x.act)) x.amt = { n: 1, unit: 'item', per: C.per };
    rules.push(...r.rules);
  }
  if (!any) { if (C.pen && out.rules?.length && !out.rules.some(r => r.pen)) { for (const r of out.rules) r.pen = C.pen; return { penOnly: true, guess: C.g, lost: [] }; } return { fail: failed ?? 'no rule', lost }; }
    if (C.priceOf && rules.some(r => r.obj !== C.priceOf)) return { fail: `the price of ${C.priceOf} cannot rule over something else`, cond: true, lost };
  if (never && rules[0]?.obj) rules.push({ do: 'ban', act: 'buy', obj: rules[0].obj, who: [never] });
  if (C.adv) { conf -= 0.12 * C.adv; lost.push(...C.advs); }
  for (const r of rules) {
    if (ifs.length) r.if = [...(r.if ?? []), ...ifs].slice(0, 3);
    if (unless.length) r.unless = [...(r.unless ?? []), ...unless.map(u => structuredClone(u))].slice(0, 4);
    if (weeks) r.weeks = weeks; if (C.pen && !r.pen) r.pen = { ...C.pen };
  }
  return { rules, conf, lost, guess: uniq([...guess, ...C.g]) };
}
const HASPRED = /\b(must|may|maynot)\b|@p|\bis\b|\bare\b|\b(?:costs?|gets?|pays?|closes?) |^\s*(?:pay|ban|stop|tax|give|no|every [a-z]+ gets|limit|each)\b/;
function split(s) {
  const out = []; let cur = ''; const bits = s.split(/(,? (?:and|but|or|then|also) |, )/);
  for (let i = 0; i < bits.length; i++) {
    if (i % 2) { const next = bits[i + 1] ?? '', left = cur, conj = bits[i];
      const decl = /^\s*(?:(?:the|every|each|any|all) )?(?:[a-z~]+ ){1,3}(?:costs?|pays?|gets?|closes?|shuts?|opens?) /.test(next) || /^\s*(?:the )?[a-z]+ +@p/.test(next) && FORMS.get(next.trim().split(' ')[0])?.who;
      const modal = decl || /^\s*(?:(?:the|every|each|any|all|no|then|also) )?(?:[a-z~]+ ){0,4}?(?:must|may|maynot)\b/.test(next), neg = /^\s*(?:no |nobody |never )/.test(next), imper = /^\s*(?:pay|ban|tax|give|fine|stop) /.test(next);
      const w = next.trim().split(' ')[0], e = FORMS.get(w), hasV = [...left.matchAll(/[a-z]+/g)].at(-1)?.[0], lastE = FORMS.get(hasV ?? '');
      const verbNext = e?.act && e.form === 'base' && !e.obj && !e.who && !e.at && !e.nom && / (must|may|maynot) /.test(left) && !(lastE?.act && !lastE.obj && !lastE.at && !lastE.who) && !/or/.test(conj);
      if (HASPRED.test(left) && (modal || neg || imper) && !(modal && /^\s*(?:who|which|that|when|if)\b/.test(next)) && !(/ or /.test(conj) && !modal)) { out.push(cur); cur = ''; continue; }
      if (verbNext && / (?:must|may|maynot) (?:go|come) (?:to|into) /.test(left)) { cur += conj; continue; }
      if (verbNext) { out.push(cur); cur = `${left.match(/^.*?\b(?:must|may|maynot)\b/)[0]} `; continue; }
      cur += conj; continue; }
    cur += bits[i];
  }
  if (cur.trim()) out.push(cur); return out.filter(x => x.trim());
}

// ---------------------------------------------------------------- 8. the answer
export const SURE = 0.9, OFFER = 0.5;
const SWAP = { sell: ['buy', 'own'], own: ['carry'], drink: ['sell'], carry: ['own'], leave: ['loiter'], buy: ['own'], moor: ['leave'], enter: ['loiter'] };
function others(rules) {
  const r = rules[0], out = [], add = x => { const c = clean(structuredClone(x)); if (!validateRule(c).length && out.length < 3) out.push([c, ...rules.slice(1)]); };
  if (!r) return out;
  for (const k of ['unless', 'if', 'who']) if (r[k] && (k !== 'who')) { const { [k]: _, ...x } = r; add(x); }
  for (const a of SWAP[r.act] ?? []) if (a !== 'loiter') add({ ...r, act: a }); else if (r.at?.join() === 'home') add({ ...r, act: 'enter', at: ['street'] });
  if (r.do === 'ration') add({ do: 'cap', act: 'buy', ...r, do: 'cap' });
  return out;
}
export function read(text) {
  const none = (lost, why) => ({ status: 'decline', rules: [], lost, guesses: [], alternatives: [], why });
  try {
    const t = normalise(String(text ?? '').slice(0, 600)), out = { rules: [] }; let conf = 1, lost = [], guesses = [], why = null;
    if (/^ (?:please )?(?:fix|solve|sort|deal with|do something|get rid|clear out)/.test(` ${String(text).toLowerCase().trim()}`)) { conf -= 0.15; guesses.push('what is to be done about it'); }
    if (String(text ?? '').length > 600) { conf -= 0.2; lost.push('everything after the first 600 letters'); }
    const ss = t.replace(/^(\s*(?:a )?(?:reward|bounty|prize|tax|fine)[^.:;!?]{0,20}):(?=\s)/, '$1').replace(/^\s*((?:the )?[a-z]+)\s*:(?=\s)/, (m, h) => FORMS.get(h.replace('the ', '')) ? ` ${h}` : m).replace(/^([^.:;!?]{1,40}|\s*(?:this|the) law [^:]*):(?=\s)/, (m, h) => /\b(must|may|maynot|if|when|\d+)\b/.test(h) && !/law/.test(h) ? m : (lost.push(h.trim()), conf -= 0.1, ' ')).split(/(?<!\d)[.](?=\s|$)|[.](?=\s|$)|[!?;:]+(?=\s|$)/).map(s => s.trim()).filter(s => /[a-z]/.test(s));
    ss.forEach((s, i) => {
      if (out.dead) return void lost.push(s);
      let m;
      if (out.rules.length && (m = s.match(/^(?:this |the law |the rule |it |that |these )?(?:maynot|does not|do not|doesnt) apply (?:to|at|on|in|for|during) (.*)$/) ?? s.match(/^(?:not (?:for |on |in |at |the )?)(.*)$/) ?? s.match(/^(?:the )?(.*?) (?:is|are) (?:exempt|excused|let off|exempted|excepted|allowed|fine|excluded)\b(.*)$/) ?? s.match(/^(?:except|unless)(?: for| on)? (.*)$/))) {
        const C = { t: [], a: [], g: [], text: s }, r = m[2]?.trim() ? { sc: [], lost: [s] } : scope(takeTime(` ${m[1].replace(REASON, '').replace(/\b(either|also|too)\b/g, '')} `, C), C, false);
        if (r.sc.length && !r.lost.length) for (const x of out.rules) x.unless = [...(x.unless ?? []), ...structuredClone(r.sc)].slice(0, 4); else { lost.push(s); conf -= 0.2; } return; }
      if (out.rules.length && /\bhoarding (?:means|is when|is)\b/.test(s) && out.rules.at(-1).act === 'hoard') { const o = objIn(s.replace(/^.*?hoarding/, '')); if (o) out.rules.at(-1).obj = o; lost.push(s); conf -= 0.1; return; }
      if (i && COMMENT.test(s)) return void lost.push(s);
      const r = sentence(s, out, i === 0);
      if (r.penOnly) { guesses.push(...r.guess); return; }
      if (r.fail || !r.rules) { why ??= r.fail; const force = /\b(must|may|maynot|nobody|no|every|if)\b/.test(s); lost.push(s); if (!out.rules.length) { conf -= force ? 0.45 : 0.3; } else conf -= force ? 0.2 : 0.12; if (i === 0 && r.cond) out.dead = true; return; }
      const bad = r.rules.flatMap(x => validateRule(x)); if (out.rules.length && r.conf < 0.85) { lost.push(s); conf -= 0.15; return; }
      if (bad.length) { why ??= bad[0]; lost.push(s); conf -= i ? 0.25 : 0.6; return; }
      out.rules.push(...r.rules); conf = Math.min(conf, conf - (1 - r.conf)); lost.push(...r.lost); guesses.push(...r.guess);
    });
    let rules = out.rules.slice(0, 4); const seen = new Set(); rules = rules.filter(r => { const k = JSON.stringify(r); return !seen.has(k) && seen.add(k); });
    lost = uniq(lost.map(x => x.replace(/^timely$/, 'the deadline').replace(/^bodily$/, 'the part about hands or feet').replace(/@[atp]\d*/g, '').replace(/~/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean)).slice(0, 6); guesses = uniq(guesses);
    if (out.rules.length > 4 || rules.some(r => validateRule(r).length)) return none(lost, why ?? 'too much at once');
    if (!rules.length) return none(lost, why);
    if (conf < OFFER) return { ...none(lost, why ?? `too little of it understood (${conf.toFixed(2)})`), alternatives: [rules] };
    if (rules.some(r => r.act === 'work' && r.do === 'require' && r.when?.hours) && guesses.includes('the hour it ends')) conf = Math.min(conf, 0.85);
    const hard = guesses.filter(g => !/^(the hour it ends|hours )/.test(g));
    return { status: conf >= SURE && !hard.length && !lost.length ? 'sure' : 'unsure', rules, lost, guesses, alternatives: others(rules), conf };
  } catch (e) { if (globalThis.READER_DEBUG) throw e; return none([], 'I lost my place'); }
}
