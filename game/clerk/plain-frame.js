// The frame round an order. A lawyer writes "a tax of one tenth shall be levied upon all rents received", a foreigner "it is not allowed to
// drink in the morning", a mayor "I am in charge now so everyone hops". Inside each stands a plain order, and that is what the grammar can
// read. clerk.js asks for it when the words as they were typed have no reading; what was typed stays on the sheet, and account.js
// compares it with the law, so that nothing is lost here in silence. A line may only change how a thing is said, and never what.
import { doing, plural, undo } from './literal.js';

const OBJ_WORDS = /^(?:bread|cake|ale|gin|beer|fish|cloth|wood|water|milk|cheese|medicine|food|goose|rat|cat|gull)s?$/i;
const FOLK = '(?:any ?one|any ?body|every ?one|every ?body|people|all persons|persons?|those|citizens?)',
  MODAL = '(?:must|shall|should|will|has to|have to|is to|are to)', MAY = '(?:may|can|could)';
const SPAN = '(day|week|month|year)', PART = { half: 50, third: 33, quarter: 25, fifth: 20, tenth: 10, twentieth: 5, hundredth: 1 },
  TIMES = { one: 'once', two: 'twice', 1: 'once', 2: 'twice' };
/** Before an order, and none of its business. */
const PREAMBLE = [
  /^(?:(?:hi|hello|ok(?:ay)?|right|well)[,!. ]+)?(?:i(?:'?m| am)|we(?:'?re| are)) (?:in charge|the (?:boss|king|queen|mayor|magistrate)) (?:now|here|today)?[,. ]*(?:and )?(?:so|therefore|which means)[, ]+(?:now )?/i,
  /^(?:whereas .+?, )?(?:be it (?:hereby )?(?:enacted|resolved|ordained|decreed)|it is (?:hereby )?(?:enacted|resolved|ordained|provided|further provided))(?: that)?[,:]? /i,
  /^(?:it is the law|the law (?:is|says)|notice is (?:hereby )?given|(?:the )?(?:council|court|magistrate|town) (?:hereby )?(?:orders|rules|declares|decrees|resolves)) that /i,
  /^(?:in accordance with|pursuant to|under|by virtue of) (?:this|the) (?:law|act|order|decree|bylaw)[, ]+/i,
];
/** "Catch a rat", "catches a rat": catches a rat. */
const third = (deed) => plural(deed[0].toLowerCase() + deed.slice(1)).replace(/^\w+/, (w) => (/(?:[sx]|ch|sh|o)$/.test(w) ? `${w}es` :
  /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`));
const FRAMES = [
  // names for whole laws
  [/^(?:a |an |the )?(\S+(?: percent| per cent)?|\w+ percent) (tariff|duty|levy) on (?:all )?(.+)$/i, 'a tax of $1 on $3'],
    [/^(?:a )?(?:universal|basic|universal basic|guaranteed|guaranteed basic) (?:basic )?income(?: for (?:all|everyone))?(?: of|:|,)? (.+)$/i, 'the town pays everyone $1'],
  [/^(?:a )?curfew$/i, 'nobody may be in the street at night'],
    [/^((?:mon|tues|wednes|thurs|fri|satur|sun)days?) (?:is|are) (?:cancell?ed|abolished|a day off|off|a holiday|holidays)$/i,
      'nobody may work on $1'],
  [/^happy hour(?:,| is| from| between)* (\d+)(?: ?pm)?(?: ?- ?| to | and )(\d+)(?: ?pm)?[,: ]+(.+)$/i, '$3 from $1pm to $2pm'],
    [/^(who(?:ever)?|any ?one who|any ?body who|every ?one who|people who) (.+?) (must|has to|have to|shall|should) also /i, '$1 $2 $3 '],
  // "help a neighbour and you get two shillings"
  [/^(?!(?:if|when|whenever|every|any|all|no|nobody|the|a|an|you|we|they)\b)(\w+ [^,.;]+?),? (?:and|then) (?:then )?(?:you|they)(?:'ll| will| shall)? (?:get|be paid|be given|earn|receive|win|have|are paid|get paid) ((?:\d+|an?|one|two|three|four|five|six|ten|twenty) (?:coins?|shillings?|pence|bob|quid|c)|sixpence)$/i, (_, deed, sum) => `anyone who ${third(deed)} gets ${sum}`],
  [/^(?:if|when|whenever|every time|each time) (?:you|someone|somebody|anyone|a person) ([^,.;]+?),? (?:then )?(?:you|they)(?:'ll| will| shall)? (?:get|be paid|be given|earn|receive|are paid|get paid) ((?:\d+|an?|one|two|three|four|five|six|ten|twenty) (?:coins?|shillings?|pence|bob|quid|c)|sixpence)$/i,
    (_, deed, sum) => `anyone who ${third(deed)} gets ${sum}`],
  // the town pays every week, so once is one week
  [/^(.*\b(?:gets?|gives?|pays?|receives?)\b.*\b(?:coins?|shillings?|pence|bob|quid)\b.*?),? (?:just |only )?(?:once|one time|as a one-off|one-off)(?: only)?$/i, '$1 for one week'],
  // "close at ten and not reopen before noon" is one night
  [/^(.+?) (?:must|shall|should|has to|have to|will|must all)? ?(?:closes?|shuts?|be closed|be shut) (?:at|by|from) (.+?),? (?:and|but) (?:(?:they|it) )?(?:may|must|shall|should|can|will|do|does)(?: not|n't|not) (?:re-?)?open(?: again)? (?:before|until|till) (.+)$/i, (_, who, shut, open) => { const bare = (x) => x.replace(/ (?:each|every) (?:night|evening|day|morning)\b/i, '').replace(/ o'?clock\b/i, '');
    // shut at eight and open at four: nobody opens a tavern before it is light
    return `${who} may not open from ${bare(shut).replace(/^(?:five|six|seven|eight|nine|ten|eleven|[5-9]|1[01])$/i, '$& at night')} to ${bare(open).replace(/^(?:one|two|three|four|five|[1-5])$/i, '$& in the afternoon')}`; }],
  // "on sunday tavern no open"
  [/^((?:on \w+ )?)((?:the |all |every )?\w+) no (open|sell|work|drink|eat|fish|buy|sing|dance|shout|smoke|gamble|fight|play|enter|pay|sleep|talk)\b(.*)$/i, (a, on, who, v, rest) => `${who} may not ${v}${rest}${on ? ` ${on.trim()}` : ''}`],
  // so many each morning are so many a day
  [/\b(one|two|three|four|five|a|an|\d+) ([a-z]+)( .+?)? (?:each|every) (morning|evening|afternoon)$/i, '$1 $2$3 a day in the $4'],
  [/^(?:any ?one|any ?body|every ?one|people|those|whoever|if you)(?: who)? borrows?\b.*\b(?:(?:no|zero|without(?: any)?) interest|same amount|exactly what|only what|nothing (?:more|extra)|not a (?:penny|coin) more)\b.*$/i, 'nobody may lend at more than 0 percent'],
  [/^(?:at |with |for )?no interest(?: (?:of any kind|whatsoever|at all|on (?:any )?loans?|may be (?:charged|asked)|is (?:charged|allowed)))*$/i, 'nobody may lend at more than 0 percent'],
  // a nap is a noun as often as a verb
  [/^(?:it is )?(?:nap|siesta)[- ]?time[a-z :]*? (\d+) ?(?:pm)?(?: ?- ?| to | and | till? )(\d+) ?(?:pm)?$/i,
    'everyone must sleep from $1pm to $2pm'],
  [/^(?:mandatory |compulsory |daily |afternoon )*(?:naps?|siestas?)(?: (?:is|are|must be|should be)(?: now)? (?:mandatory|compulsory|required|obligatory))? for (?:all |every )?([a-z]+)$/i, '$1 must take a nap'],
  [/^(?:it is )?(?:nap|siesta)[- ]?time(?: is| are)?(?: now| at| from| between|:)*(?= ?\d)/i, 'everyone must take a nap at '],
    [/^(?:it is )?(?:nap|siesta)[- ]?time$/i, 'everyone must take a nap'], [/^(?:no|ban|stop|end)(?: more| all)* (?:naps?|siestas?)\b/i,
      'nobody may nap'],
  [/^(?:mandatory|compulsory|daily|afternoon)? ?(?:afternoon |daily )?(?:naps?|siestas?)(?: (?:is|are|must be|should be)(?: now)? (?:mandatory|compulsory|required|obligatory|the law))\b/i, 'everyone must take a nap'],
  [/^(everyone|everybody|people|workers|children|kids) (?:gets?|has|have) (?:to have |to take )?(?:an? )?(?:(?:afternoon|daily|short|little) )?(?:nap|siesta)s?\b/i, '$1 must take a nap'],
  // "kill 10 rats, get 5 shillings": so much for one
  [/^((?:kill|catch|bring(?: in| me)?|hand in) )(\d+) ([a-z]+)[,:]? (?:and |to |then )?(?:you )?(?:get|earn|win|receive) (\d+) (?:shillings?|coins?|bob)$/i, (a, v, n, x, m) => { const six = Math.round(m * 2 / n); return six < 1 ? a : `the town pays ${six % 2 ? `${six * 6} pence` : `${six / 2} shillings`} for every ${x.replace(/s$/, '')}`; }],
  [/^fine (?:every ?one|any ?one|every ?body|any ?body|people|those|all)(?: who (?:is|are))? in debt(?: by)? (.+)$/i,
    'people in debt must pay $1'], [/^fine (?:the )?debtors (.+)$/i, 'people in debt must pay $1'],
  [/ (?:per|for each|for every|on each|on every|a) sale$/i, ' for everything they sell'],
    [/\b(no|ban|ban on|outlaw|stop) (?:fake|counterfeit|false) (\w+)$/i, 'nobody may sell $2 under a false name'],
  // "Fridays are for dancing in the square"
  [/^((?:mon|tues|wednes|thurs|fri|satur|sun)days?) (?:is|are) for (\w+ing)\b(.*)$/i, (all, day, act,
    rest) => { const v = doing(act.toLowerCase()); return v ? `everyone must ${v}${rest} on ${day}` : all; }],
  // a working day has ten hours; account.js says so
  [/^(?:a |the )?(?:minimum|min) (?:wage|pay)(?: is| of| must be| shall be|:)? (\d+|one|two|three|four|five) (coins?|shillings?|pence|bob)?(?: an| per| each| every|\/) ?(?:hour|hr)$/i, (all, n, unit) => `minimum wage ${10 * (+n || { one: 1, two: 2, three: 3, four: 4, five: 5 }[n.toLowerCase()])} ${unit ?? 'shillings'} a day`],
  [/\bto the (?:crown|state|king|queen)\b/i, 'to the town'],
  [/^(?:work|the work(?:ing)? week|a work(?:ing)? week|the week) (?:is|has|shall be|lasts|should be|must be) (?:only |at most |just )?(\w+) (?:work(?:ing)? )?days(?: (?:a|per) week| long)?$/i, 'nobody may work more than $1 days a week'], [/^(?:a |the )?(\w+)[- ]day (?:work(?:ing)? )?week(?: for (?:all|everyone))?$/i, 'nobody may work more than $1 days a week'],
  [/^(?:if|when(?:ever)?) (?:you|u) ?(?:'re|’re|re|are) (.+?),? (?:you|u) owe (.+)$/i, 'anyone who is $1 must buy $2'],
    [/^(?:if|when(?:ever)?) (?:you|u) (.+?),? (?:you|u) owe (?=every|me |the )(.+)$/i, (_, deed,
      what) => `anyone who ${third(deed)} must buy ${what}`],
  // a false name is what he can see of a lie about goods
  [/^(nobody|no ?one|\w+) (may|may not|must not|can not|cannot|can|shall|shall not) (?:call|sell|pass off|label|name) (?:any |a |an )?(\w+) (?:as )?(?:a |an )?(bread|cake|ale|gin|beer|fish|cloth|wood|water|milk|cheese|medicine)$/i, (all, who, may, a, b) => (OBJ_WORDS.test(a) && a.toLowerCase() !== b.toLowerCase() ? `${who} ${may} sell ${a} under a false name` : all)],
  [/^(nobody|no ?one|\w+) (may|may not|must not|can not|cannot|can|shall|shall not) (?:lie|tell lies|cheat|mislead (?:anyone|people|customers)) about (?:what (?:they|he|she|you) (?:sells?|are selling|is selling)|(?:their|the|his|her|your) (?:goods|wares))$/i, '$1 $2 sell goods under a false name'],
  [/\blet (?:a |an |any |the |their )?(rat|goose|geese|dog|cat|pig|hen|chicken|rats|dogs|cats|pigs|hens|chickens)s? go(?: free)?$/i,
    'let $1 loose'],
  [/^no (?:hitting|punching|slapping|brawling)(?: (?:people|anyone|anybody|each other|one another|others))?$/i, 'no fighting'],
  // "sailors can only drink if they pay first" keeps nobody else from it
  [/^(?!nobody|no )(.+?) (?:can|may) only (.+?) (?:if|when|once|after) (.+)$/i, '$1 may not $2 unless $3'],
  [/\bunless it(?:'s| is) (?:a |the )?(festival|holiday)s?(?: day)?$/i, 'except on festival days'],
  // "and anyone who does not must pay double" is a penalty
  [/,? and (?:any ?one|whoever|those|he) who (?:does not|doesn't|do not|don't|fails?(?: to)?|refuses?|disobeys?)(?: do (?:so|it|this))? (?:must |shall |will |has to |have to )?(?=pays?|goes?|is|be|loses?)/i, ' or '],
  [/^(?:please )?(sell|buy|eat|drink|catch|kill|steal|make|take|keep) nothing\b/i, 'nobody may $1 anything'],
    [/^(?:pay )?(?:a )?tax of (.+?) (?:on|for) (each|every|a|all) /i, 'tax of $1 on $2 '],
  // the magistrate's own purse is the town's
  [/^(every ?one|every ?body|people|you|you all|all|each person) (?:(?:must|has to|have to|should|shall|will|got to) )?(?:give|gives|pay|pays|owe|owes|hand|hands) (?:me|us) (.*(?:coins?|shillings?|pence|bob|quid).*)$/i, 'everyone must pay $2'],
  [/\b((?:(?:must|has to|have to|should|shall|will) )?(?:gives?|pays?|owes?)) me (?=(?:\d|an? |one |two |three |five |ten |half )(?:\S+ )?(?:coins?|shillings?|pence|percent|bob|quid)\b)/gi, (a, v) => `${/s$/.test(v) ? 'pays' : 'must pay'} the town `],
  // people whose first language is another
  [/\b(must|can|may|should|shall|will|can(?:'?t|not| not)|must not|may not|should not|shall not) to (?=[a-z])/gi, '$1 '],
  [/^(please |pls )?to not (?=[a-z])/i, '$1do not '], [/^(please |pls )to (?=[a-z])/i, '$1'], [/^(?:please |pls )?not to (?=[a-z]+ )/i,
    'do not '],
  [/\b(?:every|all|each) (?:the )?(?:peoples?|persons)\b/gi, 'everyone'], [/\bchildrens\b/gi, 'children'], [/\bpeoples\b/gi, 'people'],
    [/\bbreads\b/gi, 'loaves'],
  [/\b(?:the )?old (?:persons?|peoples)\b/gi, 'old people'], [/\b(?:the )?poor (?:persons?|peoples|famil(?:y|ys|ies))\b/gi, 'the poor'],
    [/\b(?:the )?rich persons?\b/gi, 'the rich'],
  [/^(?:to )?who (?=(?:do(?:es)?(?:n'?t| not)|has|have|is|are|not|wants?|makes?|sells?|steals?|breaks?|comes?|goes|works?) )/i,
    'whoever '], [/\bto who (?=(?:has|have|is|are|does|do) )/gi, 'to anyone who '],
  [/\bwhoever do(?:n'?t| not) /gi, 'whoever does not '],
    [/\b(night|evening|morning|day) (?:the|all the) (?=\w+ (?:must|may|shall|should|can))/i, '$1, all the '],
  [/^it must be (?!that\b)([a-z]+) (in|at|on) (.+)$/i, 'there must be $1 $2 $3'], [/\bmust be close\b/gi, 'must be closed'],
    [/\bmust be open(?:ed)?\b/gi, 'must be open'], [/\bminimum (one|two|three|a|an|\d+)\b/gi, 'at least $1'],
  [/\bfor (?=(?:catch|make|sell|buy|keep|stop|help|feed|clean) )/gi, 'to '],
  [/^(?:(?:nobody|no ?one) (?:has to pay|needs to pay|should pay|must pay|may pay|pays)|(?:you|people|we) (?:(?:do not|don't|dont|need not|no longer) (?:have to |need to )?pay)) for (?!any|every)([^,.;]+)$/i, '$1 is free'],
  // two houses, and one to be given up: nobody keeps more than one
  [/^(?:any ?one|every ?one|those|people|whoever|any ?body)(?: who| that)? (?:owns?|has|have|keeps?|with|having) (?:more than one|two or more|two) ([a-z]+?)s? (?:must|has to|have to|should|shall) (?:give|sell|hand|donate) (?:one|one of them|the (?:rest|others?)|it)(?: away| up| back)?$/i, 'nobody may own more than one $1'],
  [/\bof (?:what|whatever) (?:some ?one|some ?body|people|they|you|he|a person|a tenant|the tenant|tenants) (?:earns?|makes?)\b/gi,
    'of wages'], [/\b(of|than) (?:their |your |his |a tenant's |the tenant's |someone's )?(?:income|earnings|salary)\b/gi, '$1 wages'],
  // "dogs must be kept off the street at night"
  [/^(?!no\b|nobody|only)(.+?) (?:must|should|shall|has to|have to|(?:is|are) to)(?: always)? (?:be kept|stay|keep|be) (off|out of|away from) (the (?:street|streets|tavern|taverns|market|square|harbour|docks|church|school|bakery))\b/i, (_, who, how, where) => `${who} may not be ${/street/i.test(where) ? 'on' : 'in'} ${where}`],
  // "no one can be forced to work": the one who forces breaks the law
  [/^(?:nobody|no ?one|no person) (?:can|may|must|should|shall|will|is to)(?: ever)? be (?:forced|made|compelled|obliged|required|ordered) to /i, 'nobody may force anyone to '],
  [/^(?!no\b|nobody)([^,.;]+?) (?:cannot|can ?not|can't|cant|may not|must not|shall not|should not|shouldn't|mustn't)(?: ever)? be (?:forced|made|compelled|obliged|required|ordered) to /i, (_, who) => `nobody may force ${/^(?:you|people|we)$/i.test(who) ? 'anyone' : who.toLowerCase()} to `],
  // "it is not allowed to", "is forbidden to"
  [new RegExp(`^(?:it )?(?:is|shall be|will be) (?:strictly |absolutely |hereby )?(?:not (?:allowed|permitted|ok(?:ay)?|legal|lawful|possible)|forbidden|prohibited|illegal|unlawful|an offence|a crime)(?: for ${FOLK})? to (?=[a-z])`, 'i'), 'nobody may '],
  [/^(?:it )?(?:is|shall be|will be) (?:strictly |absolutely |hereby )?(?:not (?:allowed|permitted)|forbidden|prohibited|illegal|unlawful) for (?!every|any)(.+?) to (?=[a-z])/i, '$1 may not '],
  [/^(?:it )?(?:is|shall be|will be) (?:hereby )?(?:obligat\w+|compulsory|mandatory|required|necessary|the duty of every\w+)(?: for (?:every ?one|every ?body|all|people))? to (?=[a-z])/i, 'everyone must '],
  [/^(?:it )?(?:is|shall be) the duty of (.+?) to (?=[a-z])/i, '$1 must '],
  // how often, how many
  // "fix it within a week" is when it has to be done, and no number of times
  [new RegExp(`\\b(in|on|during|within) (any|a|one|each|every)(?: (?:one|given|single))? ${SPAN}\\b`, 'gi'), (all, how, det, span, at,
    s0) => (/^(?:within|in)$/i.test(how) && !/any|each|every/i.test(det) &&
      !/\b(?:\d+|two|three|four|five|six|ten|once|twice|more|less|most|least|times?)\b/i.test(s0.slice(0, at)) ? all : `a ${span}`)],
        [new RegExp(`(\\b(?:one|two|three|four|five|\\d+)\\b.*?) in the ${SPAN}\\b`, 'gi'), '$1 a $2'],
  [/\bper annum\b/gi, 'a year'], [new RegExp(`\\b(one|two|1|2) times?(?: (?:in|per|a|each|every)(?: the| a)?)? ${SPAN}\\b`, 'gi'), (a, n,
    s) => `${TIMES[n.toLowerCase()]} a ${s}`],
  // parts of a whole
  [/\b(?:a |one[ -])(half|third|quarter|fifth|tenth|twentieth|hundredth)(?: part)? (?=of |shall |on )/gi, (a,
    p) => `${PART[p.toLowerCase()]} percent `], [/\b(two)[ -]thirds (?=of )/gi, '67 percent '], [/\b(three)[ -]quarters (?=of )/gi,
      '75 percent '],
  // taxes
  [/^(?:a |the )?(tax|duty|levy|toll) of (.+?) (?:shall|will|must|is to|should) be (?:levied|imposed|charged|laid|placed|put|collected|paid|due|payable) (?:up)?on (?:all |every |each |any |the )*(.+?)(?: (?:received|collected|made|sold|paid|due))?$/i, (a, t, n, x) => `a tax of ${n} on ${x}`],
  [/^(?:a |the )?(tax|duty|levy|toll) (?:shall|will|must|is to|should) be (?:levied|imposed|charged|laid|placed|put|collected|paid) (?:up)?on (?:all |every |each |any |the )*(.+?) (?:at (?:a rate of |the rate of )?|of )(.+)$/i, (a, t, x, n) => `a tax of ${n} on ${x}`],
  // the lawyer's people
  [/\bwho(?:m)?so(?:ever)?\b/gi, 'whoever'],
    [/\b(?:any|a|every|each) (?:person|one|body|man|woman|citizen|resident|inhabitant|individual)(?:,? being)? (?:who|that|which) (?:shall |should |may )?/gi, 'anyone who '],
  [new RegExp(`^(?:any (?:person|one)|anyone|whoever|persons?|those|people)(?: who (?:is|are))? (?:found guilty|convicted) of (?:the )?(\\w+)`, 'i'), (a, x) => ({ theft: 'thieves', stealing: 'thieves', robbery: 'thieves', burglary: 'thieves', smuggling: 'smugglers' }[x.toLowerCase()] ?? `anyone caught ${/ing$/i.test(x) ? x : `at ${x}`}`)],
  [/\bable-?bodied (?=[a-z])/gi, ''], [/\b(?:householders?)\b/gi, (w) => (/s$/i.test(w) ? 'households' : 'household')],
    [/\b(under|over|below|above) (\w+) years(?: of age| old)?\b/gi, '$1 $2'], [/\b(\w+) years of age\b/gi, '$1'],
  [/\b(child(?:ren)?(?: under \w+)?|minors?) ((?:shall|may|must|can|is to|are to)(?: not)?) be (?:employed|put to work|engaged|hired)(?: in any (?:trade|work|business|capacity)| for (?:wages|pay|money|hire))?\b/gi, '$1 $2 work'],
  [/\b(?:save|saving) (?=(?:on|in|for|with|where|when|that|at) )/gi, 'except '], [/\b(?:shall|will|must) be guilty of an offence\b/gi,
    'pays a fine'],
  [/\b(?:dwellings?|dwelling-?houses?|residences?|abodes?)\b/gi, (w) => (/s$/i.test(w) ? 'houses' : 'house')], [/\bintoxicated\b/gi,
    'drunk'], [/\b(?:upon|on to)\b/gi, 'on'], [/\bpremises\b/gi, 'shops'], [/\bincome\b/gi, 'wages'],
  [/\bin(?:to)? the (?:sea|ocean)\b/gi, 'in the harbour'],
  [/\b(may|shall|must|can|will)( not)? exceed\b/gi, (a, m, no) => (no || /^(?:may|can)$/i.test(m) ? `may${no ? ' not' : ''} be more than` :
    `${m} be more than`)], [/\b(?:strikes?|assaults?|hits) (another|another person|any other person|others)\b/gi, 'fights'],
  [/\b(fisher(?:s|man|men)?|person|nobody|no ?one|anyone|boat|sailors?) (may|shall|must|can)( not)? land (?=(?:more|any|at|over|[a-z]+ )*\w* ?fish\b)/gi, '$1 $2$3 catch '],
  [/\b(?:be )?(?:confined|detained|held|imprisoned|locked up) for (one|a|two|three|four|five|six|\d+) (?:day and )?night(s?)\b/gi, (a, n,
    many) => `go to jail for ${n} day${many}`],
  [/^(whoever|any ?one who|those who|people who|he who) ((?:does not |do not )?\w+(?: \w+){0,3}?) (?:do(?:es)?(?:n'?t| not)|shall not|must not) (?!(?:have|need) to)(?=[a-z]+)/i, '$1 $2 may not '],
  // "to under 18s"
  [/\b(?:the )?under[- ]?(\d+)(?:'?s)\b/gi, 'anyone under $1'],
  // "the rats have to leave town"
  [/^(?:all |every |any |each |the |these |those |our )*((?:rat|cat|dog|pig|hen|chicken|duck|gull|goat)s?|goose|geese) (?:must|has to|have to|need to|should|shall|ha(?:s|ve) got to|gotta) (?:all )?(?:leave(?: (?:the |this |our )?(?:town|island|city))?|go(?: away)?|get out(?: of (?:the |this )?town)?|vanish|disappear|be (?:gone|got rid of|removed|driven out))$/i, 'get rid of the $1'],
  // a stray one
  [/^(?:(?:any|all|every|a|an) )?([a-z]+) (?:which (?:is|are) |that (?:is|are) )?(?:found |caught |seen )?(?:wandering|roaming|straying|running|loose|at large)(?: (?:at large|loose|free|wild|about|around|the streets?))* (?=(?:may|must|shall|should|can|is|are|will|belongs?)\b)/i, 'stray $1 '],
  [/\b(?:seized|impounded|taken into custody|confiscated)\b/gi, 'caught'],
];
const ago = (s) => s.replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
/** "In the night all the doors must be closed": when, after what. Not a condition, and not a place. */
const LEADING = /^((?:in|at|on|during|every|each|before|after|once|twice)(?: \S+){0,3}? (?:night|evening|morning|afternoon|noon|midnight|day|week|month|year|dark|dawn|dusk|sunset|sunrise|winter|summer|spring|autumn|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)s?)(?:, | )((?:all|every\w*|each|no|nobody|any\w*|the|people|\w+s) .+)$/i;
const last = (s) => { const m = LEADING.exec(s); return m && !/^(?:every|each) \w+$/i.test(m[2]) && !/^once (?:the|it)\b/i.test(m[1]) ?
  `${m[2]} ${m[1].toLowerCase().replace(/^in the night$/, 'at night')}` : s; };
/** "Geese may be caught by any citizen": any citizen may catch geese. "Houses shall be kept clean at the expense of the landlord": landlords must. */
function active(s) {
  const cost = new RegExp(`^(.+?) (${MODAL}) be (\\w+)( .+?)? at (?:the )?(?:expense|cost) of (?:the |his |her |their |its )?(.+)$|^(.+?) (${MODAL}) be (\\w+)( .+?)? at (?:the )?([a-z]+?)(?:'s|s'|s)? (?:own )?(?:expense|cost)$`, 'i').exec(s);
  if (cost) { const [, a1, , d1, r1, w1, a2, , d2, r2, w2] = cost, v = undo((d1 ?? d2).toLowerCase()); const who = w1 ?? w2;
    if (v) return `${/s$|people|poor|rich|town|every|each/i.test(who) ? who : `${who}s`} must ${v} ${(a1 ?? a2).toLowerCase()}${r1 ?? r2 ?? ''}`; }
  const by = new RegExp(`^(.+?) (${MODAL}|${MAY})( not| only)? be (\\w+)( .+?)? (only )?by ((?:any|every|each|all|the|a|an|no) .+|[a-z]+s|any ?one|every ?one|no ?body)$`, 'i').exec(s);
  if (by && !/^(?:the )?(?:town|law|court|magistrate|clerk|night|day|sea|boat|ship)$/i.test(by[7]) &&
    !/^(?:no|nobody|not|only)\b/i.test(by[1])) { const v = undo(by[4].toLowerCase()), only = /only/i.test(by[3] ?? '') || by[6];
    if (v) return `${only ? 'only ' : ''}${by[7]} ${by[2]}${/not/i.test(by[3] ?? '') ? ' not' : ''} ${v} ${by[1].replace(/^(?:any|all|every) /i, '')}${by[5] ?? ''}`; }
  return s;
}
/** The plain order inside, or the text itself when there is no frame to take off. */
export function unframe(text) {
  let s = String(text).replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim(); const end = /[.!]+$/.exec(s)?.[0] ?? '';
    s = s.slice(0, s.length - end.length); const was = s;
  for (const p of PREAMBLE) s = s.replace(p, ''); for (const [cue, to] of FRAMES) s = s.replace(cue, to);
  s = ago(active(last(ago(s)))); return s.toLowerCase() === was.toLowerCase() || s.split(' ').length < 2 ? text : s + end;
}
