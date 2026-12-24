// The player's own words as a habit, when nothing in the grammar has a place for them: "all men must grow a beard" is
// Everyone must do this: “grow a beard if a man”. guess.js calls it, and the clerk only ever offers what comes back: it is exact, because the
// words are the player's, but it is counted and nothing more. What he cannot fit into eight words he leaves out, and says so.
import { habitOk } from './rules.js';
import { PEOPLE, THINGS } from './plain-words.js';
import { BASE, CLOTHES, DOES, DOING, DONE, does } from './plain-habits.js';
import { BEASTS } from './plain-verbs.js';
import { OBJ } from './words.js';

const table = (l) => new Map(l.flatMap(([key, names]) => names.map((n) => [n, key])));
const FOLK = table(PEOPLE), THING = table(THINGS), KIN = new Set(`man woman boy girl husband wife mother mum mom father dad son daughter brother sister uncle
  aunt cousin neighbour neighbor friend lover couple twin baby toddler teenager teen student pupil lawyer politician accountant banker judge actor singer dancer
  poet artist writer plumber driver cyclist smoker drinker vegan vegetarian pirate witch wizard ghost clown mime redhead ginger blonde giant dwarf nerd
  idiot fool liar bachelor spinster bride groom guest customer player loser winner human gentleman lady lad lass bloke guy dude mate chap king queen
  prince princess lord nun monk grandmother grandfather gran granny grandad nan stepmother inlaw mother-in-law pensioner veteran cook chef waiter waitress
  hairdresser barber tailor cobbler postman milkman captain pilot clerk secretary manager hero coward introvert extrovert snob bore show-off official councillor citizen villager`.split(/\s+/));
const SHOPS = { household: 'household', households: 'household', house: 'household', home: 'household', family: 'household', families: 'household', houses: 'household', homes: 'household', shop: 'shopkeeper', shops: 'shopkeeper', stores: 'shopkeeper', tavern: 'tavernkeeper', taverns: 'tavernkeeper', pub: 'tavernkeeper', pubs: 'tavernkeeper', inn: 'tavernkeeper', bakery: 'baker', bakeries: 'baker' };
const ODD = { men: 'man', women: 'woman', wives: 'wife', wifes: 'wife', ladies: 'lady', babies: 'baby', gentlemen: 'gentleman', postmen: 'postman', bosses: 'boss', mates: 'mate' };
const single = (w) => ODD[w] ?? (/(?:ss|us)$/.test(w) ? w : w.replace(/ies$/, 'y').replace(/(sh|ch|x)es$/, '$1').replace(/s$/, '')), an = (w) => (/^[aeiou]/.test(w) ? `an ${w}` : `a ${w}`);
/** Verbs that begin an order. The town's own trades are here too: this is asked last, when they had no law for it. */
const OURS = `sell buy make bake brew keep own have get hire employ sack fire work open close shut light clean repair mend fix build feed teach show serve swap trade steal rob
  borrow lend give donate share fight fish catch hunt kill report evict import export smuggle hide sleep eat drink enter visit attend go be do find start finish try learn obey help
  free read write hear show sign vote win bet gamble spend dig water knit brush comb polish sweep cuddle tickle replace recruit train promote remove review submit display pollute litter smoke swim save turn cover fill empty lock let set hold send marry respect love ban split spend pass waste burn pay treat greet share throw carry wear`.split(/\s+/), VERB = new Set([...BASE, ...OURS]);
const PAST0 = new Map([...DONE, ...OURS.map((v) => [`${v}ed`.replace(/eed$/, 'ed'), v]), ...Object.entries({ given: 'give', made: 'make', built: 'build', sold: 'sell', bought: 'buy', sent: 'send', found: 'find', left: 'leave', caught: 'catch', read: 'read', said: 'say', worn: 'wear', sung: 'sing', written: 'write', eaten: 'eat', thrown: 'throw', heard: 'hear', cut: 'cut', hung: 'hang', shown: 'show', paid: 'pay', told: 'tell', put: 'put', fed: 'feed', kept: 'keep', signed: 'sign', won: 'win', held: 'hold', lit: 'light', let: 'let', hit: 'hit', hurt: 'hurt', shut: 'shut', set: 'set',
  taught: 'teach', shot: 'shoot', beaten: 'beat', bitten: 'bite', forgiven: 'forgive', broken: 'break', chosen: 'choose', stolen: 'steal', locked: 'lock', served: 'serve', cleaned: 'clean', repaired: 'repair',
  invited: 'invite', taken: 'take', done: 'do', run: 'run', driven: 'drive', frozen: 'freeze', shaken: 'shake', washed: 'wash', shaved: 'shave', painted: 'paint', buried: 'bury', married: 'marry', cooked: 'cook', forced: 'force', allowed: 'allow', helped: 'help', called: 'call', treated: 'treat', shared: 'share' })]);
/** What somebody does to a thing that is "removed", "allocated", "submitted": known, or made from the ending. */
const undo = (w) => PAST0.get(w) ?? (!/^[a-z]{3,}ed$/.test(w) || /^(?:need|bed|red|shed|hundred|sacred|naked|wicked|speed|breed|feed|seed|weed|greed|indeed|tired|bored|closed|limited|supposed|interested|married|entitled)$/.test(w) ? undefined
  : /(tt|pp|nn|gg|rr|bb|dd|mm)ed$/.test(w) ? w.slice(0, -3) : /ied$/.test(w) ? w.replace(/ied$/, 'y') : /(?:[aiu]t|[iy]z|[aeiou]s|c|[iu]d|[ou]r|[ov]v|[ao]g|rg|dg|ang|rs|ns|ps|[^aeiou]l|i[nr]|[aiu]k|ap|ut|ev)ed$/.test(w) && !/(?:ain|oin|eat|ait|oat|uit|isit|imit|dit|bit|our|air|eak|ook|elp)ed$/.test(w) ? w.slice(0, -1) : w.slice(0, -2));
const PAST = { has: (w) => undo(w) !== undefined, get: undo };
const EVERY = /^(?:every ?(?:one|body)|all|all of (?:you|us)|people|folks?|we(?: all)?|you(?: all| lot)?|yous?|yall|ye|one|they|citizens?|townsfolk|townspeople|villagers|residents|inhabitants|persons?|human beings?|the (?:whole |entire )?town|any ?(?:one|body)|whoever|islanders|public|population)$/;
const NOBODY = /^(?:no ?body|no[ -]?one|none(?: of you)?|noone|not one person|no (?:person|people|citizens?|man or woman))$/;
const LEAD = /^(?:please|pls|ok(?:ay)?|right|so|and|also|but|hey|oi|dear|mr|tench|clerk|then|now|well|plus|from (?:now|today|this day)(?: on(?:wards?)?)?|starting (?:today|now|tomorrow)|as of (?:today|now)|effective (?:immediately|today|tomorrow|(?:next |this |from |on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)|henceforth|hereafter|by order(?: of (?:me|the (?:magistrate|town|mayor|court)))?|i (?:hereby |also )?(?:declare|decree|order|command|demand|say|insist|propose|think|want|wish|would like)(?: that)?(?= (?:every|all|no|any|people|we|you|the|each|it))|it is (?:hereby )?(?:decreed|ordered|declared|the law|law)(?: that)?|there (?:should|must|shall|will|has to|ought to) be a (?:law|rule) (?:that(?: says)?|where|saying)|make it (?:so(?: that)?|(?:a|the) (?:law|rule)(?: that)?)|let it be known(?: that)?|(?:new )?(?:law|rule)(?: \d+)?:|the law is(?: that)?|be it (?:enacted|known|resolved)(?: that)?|in this town|for the love of god|make sure(?: that)?|see (?:to it )?that)(?= |:|,|$)[ ,:]*/;
const TRAIL = /[ ,]+(?:please|pls|thanks|thank you|ok(?:ay)?|obviously|lol|haha|mate|immediately|from now on|forever|innit|or else|by law|and that is final|no exceptions|full stop|period|at once|right away|no matter what|end of|amen|cheers|ever|ever again|at all|sharp)$/;
const REASON = /,? (?:because|cos|cuz|coz|since) (?:it|its|it's|they|theyre|they're|that|i|we|he|she|you|this|there)\b.+$|(?<!\b(?:when|if|while|until|till|after|before|because|unless|whenever|as|and|or|but|that|who|in|on|of)),? (?:its|it's|it is|they are|they're|theyre|thats|that's) (?:so |very |really |too |just |our |my |not )*(?:\w+)$/;
const PHONE = { ur: 'your', u: 'you', r: 'are', ppl: 'people', every1: 'everyone', any1: 'anyone', some1: 'someone', no1: 'no one', b4: 'before', pls: 'please', plz: 'please', n: 'and', thru: 'through', cuz: 'because' };
/** Lower case, one kind of apostrophe, without the opening and the closing words. */
export function bareOf(text) {
  let s = String(text).toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”"*_()[\]]/g, ' ').replace(/[!?;]+/g, '.').replace(/\s+/g, ' ').replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');
  s = s.replace(/\b(?:aloud|alowed|allowd) (?=to |in )/, 'allowed ');
  s = s.replace(/\b(?:ur|u|r|ppl|every1|any1|some1|no1|b4|pls|plz|n|w\/|thru|tho|cuz)\b(?!')/g, (w) => PHONE[w] ?? w).replace(/\b(do|does|is|are|did|must|should|would|has|have)nt\b/g, "$1n't");
  // a label before it, and a reason after it, order nothing
  s = s.replace(/^(?:[a-z]+ ){0,2}(?:code|policy|rule|notice|law|reminder|announcement|memo|note|update|attention|warning): (?=\S+ \S+)/, '').replace(REASON, '');
  for (let k = 0; k < 6; k++) { const was = s; if (/\bsay (?:please|thank you|thanks|sorry)$/.test(s)) break; s = s.replace(LEAD, '').replace(TRAIL, '').replace(/[\s.,]+$/, ''); if (s === was) break; } return s;
}
const NOT = String.raw`(?:(?:must|shall|should|may|can|could|will|is|are|do|does|has|have)(?: not|n't|nt)(?: ever)?(?: (?:be )?(?:allowed|permitted|supposed|able|to have|have))?(?: to)?|cannot|can't|won't|shan't|cant|dont|doesnt|wont|mustnt|shouldnt|may never|must never|should never|shall never|can never|will never|never(?: to)?|not allowed to|(?:is|are) (?:forbidden|prohibited|banned|barred) (?:to|from)|(?:must|should|have to|has to) (?:stop|avoid|quit|refrain from)|(?:is|are) no longer (?:allowed|permitted) to)`;
const DUTY = String.raw`(?:(?:must|shall|should|will)(?: all| always| now| each| at least)?|has got to|have got to|has to|have to|hav to|had to|(?:has|have) gotta|gotta|got to|needs? to|ought to|better|(?:is|are) (?:required|obliged|forced|expected|ordered|supposed|made|going|now|legally required) to|is to|are to|agrees? to)`;
const MAY = String.raw`(?:can|may|could|gets? to|(?:is|are) (?:now |always )?(?:allowed|permitted|free|welcome) to)`;
const MODAL = /\b(?:must|may|shall|should|cannot|cant|can|has to|have to|is|are)\b/;
const COND = /^(.+?)[ ,]+((?:if|when|whenever|every time|each time|any time|while|whilst|until|till|unless|after|before|because) .+)$/, FIRST = /^((?:if|when|whenever|every time|each time|any time|while|whilst|until|unless|after|before|once) .+?)(?:,| then | they (?=must|have|should|shall|are|get|pay|lose|cannot|can|cant)| (?:he|she) (?=must |has to |should |shall |cannot |can't |may not )| you (?=must|have to|should|shall|get to|pay|lose|cannot|can not|cant|can't|can |may |owe)| (?=everyone|everybody|nobody|no one|people must)) ?(.+)$/;

/** Who has to: { who } | { beast } | { cond: "if a man" } | { thing } | {}. */
export function subject(s0) {
  const got = whoIs(s0); return got.who || got.beast || (got.cond && !got.deed) ? { ...got, said: s0, own: got.cond } : got;
}
function whoIs(s0) {
  let s = s0.replace(/^(?:all(?: of)?(?: the| our| my)?|every(?: single)?|each(?: and every)?|any|the|our|my|these|those|a|an|both) (?=\S)/, ''); if (EVERY.test(s0) || EVERY.test(s)) return {};
  const key = FOLK.get(s) ?? FOLK.get(s.replace(/ (?:people|person|folk|ones|men|women)$/, '')); if (key === 'child') return { who: ['child'] }; if (key && key !== 'magistrate') return { who: [key] };
  if (SHOPS[s]) return { who: [SHOPS[s]] }; if (BEASTS.has(THING.get(s))) return { beast: THING.get(s) };
  let m = /^(?:every ?one|every ?body|any ?one|any ?body|people|persons?|those|whoever|folks?|(?:the )?ones?|citizens?|\w+)? ?(?:who|that|which) (?:is|are) (.+)$/.exec(s); if (m) return { cond: `if ${m[1]}` };
  // "the last one to the tavern"
  m = /^((?:very )?(?:last|first|second|third|slowest|fastest|quickest|loudest)) (?:(?:one|person|man|woman|people|ones) )?((?:to|in|at|on|out|up|down|through) .+)$/.exec(s); if (m) return { cond: `if ${m[1]} ${m[2]}` };
  m = /^(whoever|(?:.+ )?(?:who|that|which)) (.+)$/.exec(s); if (m) { const f = m[1].replace(/ ?(?:who|that|which)$/, ''), k = FOLK.get(f), has = /^(?:owns?|keeps?|has|have) (?:a |an |any |at least one )?([a-z]+)$/.exec(m[2]), pet = has && THING.get(has[1]); if (pet && pet !== 'coin' && pet !== 'goods') return { ...(k && k !== 'child' && { who: [k] }), owns: pet, deed: plural(m[2]) }; return { ...(k && k !== 'child' && { who: [k] }), cond: `if they ${plural(m[2])}`, deed: plural(m[2]) }; }
  m = /^(\w+) (with|without) (.+)$/.exec(s); const lot = m && (FOLK.get(m[1]) ?? SHOPS[m[1]] ?? (/^households?$/.test(m[1]) ? 'household' : null)); if (lot && lot !== 'child') return { who: [lot], cond: m[2] === 'with' ? `if they have ${m[3]}` : `if they have no ${m[3].replace(/^an? /, '')}` };
  m = /^(?:people|persons?|everyone|anyone|anybody|those|folks?|men|women) (with|from|in|on|at|over|under|called|named|without|of|aged?|wearing|holding|carrying) (.+)$/.exec(s); if (m) return { cond: m[1] === 'with' ? `if they have ${m[2]}` : `if ${m[1]} ${m[2]}` };
  m = /^(.+) (?:people|person|persons|folk|folks|ones)$/.exec(s); if (m) return { cond: `if ${m[1]}` };
  const last = s.split(' ').at(-1), one = single(last), all = s.split(' ').slice(0, -1).join(' ');
  if (KIN.has(one) || (/(?:ers?|ists?|ors?|men|women)$/.test(last) && !THING.has(last) && !/^(?:beer|water|river|corner|door|floor|flower|paper|letter|number|finger|dinner|supper|butter|colour|color|mirror|summer|winter|weather|timber|tower|shower|power|order|border|counter|poster|ladder|hammer|sweater|jumper|slipper|cover|mayor|harbour|september|october|november|december|spider|otter|beaver|badger|oyster|lobster|burger|cracker|trouser|roller|sticker|computer|scooter|mirror|razor|weather|banner|trailer|wrapper|locker|cooler|pepper|ginger|ladder|other|ever|motor|visitor)s?$/.test(last)))
    return { cond: `if ${an(all ? `${all} ${one}` : one)}` };
  return { thing: s0 };
}
/** "snores loudly" after "they": snore loudly. */
const plural = (s) => s.replace(/^(\S+)/, (w) => ({ is: 'are', was: 'were', has: 'have', does: 'do', "doesn't": "don't", doesnt: "don't", "isn't": "aren't", goes: 'go' })[w] ?? DOES.get(w) ?? (/[^s]s$/.test(w) && VERB.has(single(w)) ? single(w) : VERB.has(w) || !/[a-z]{3}s$/.test(w) || /(?:ss|us|ways)$/.test(w) ? w : w.replace(/(ss|sh|ch|x|zz)es$/, '$1').replace(/([^s])s$/, '$1')));
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, twenty: 20 }, TOLL = /^(?:a fine of |the town )?(\d+|an?|one|two|three|four|five|six|ten|twenty) (?:coins?|shillings?|bob|quid|pounds?)$/;
const SMALL = /^(?:the|a|an|their|his|her|your|my|its|our|some|all|very|really)$/;
/** The same in fewer words, when there are too many for the sheet. The sense must be the same to the letter. */
const SHORTER = [
  [/\b(?:any|some)?things? (?:that |which )?(?:belongs?|belonging) to (?:another|any other|some other|other) (?:person|people|man|citizen)\b|\b(?:any|some)thing (?:that |which )?(?:belongs?|belonging) to (?:someone|somebody|anyone) else\b/g, "another person's things"],
  [/\bsome(?:one|body) who (?:has (?:none|nothing|no \w+)|does(?:n't| not)(?: have (?:any|one|it))?)\b/g, 'someone without'], [/\b(?:each and every|every single)\b/g, 'every'], [/\bin order to\b/g, 'to'],
  [/\bat all times\b/g, 'always'], [/\bin the event of\b/g, 'during'], [/\bat least one\b/g, 'one'], [/\bdo not have\b/g, 'have no'], [/\bwho (?:is|are) (?=\w+ing\b)/g, ''], [/\b(?:any|some)(one|body) else's\b/g, "someone's"],
  [/\b(unless|except if|if|when|while) (?:they|he|she|it|you) (?:are|is) (?=(?:on|in|at|with|under|over|without|\w+ing)\b)/g, '$1 '],
  // "hit, kick, push or otherwise hurt": the last has the others in it
  [/^(?:\w+, )+\w+,? or (?:otherwise |in any (?:other )?way )(?=\w+ )/, ''], [/\b(\w+), (\w+),? or \w+ (?=in any way)/g, '$1 '],
];
const JOINT = /^(?:at|in|on|to|for|from|with|by|of|so|until|till|because|and|or|nor|without|during|as|like|that|which|who|whose|except|unless|if|when|whenever|but|while|after|before|within|near|over|under|into|including|between)$/, OPEN = /^(?:a|an|the|any|every|each|no|not|their|his|her|its|your|my|our|some|then|be|is|are|there|has|have|it|they|he|she|you|those|these)$/;
/** Where a phrase may be cut off, and what stands before it still be English: never inside "between ten and noon", nor after "except". */
function seams(w) {
  const o = []; let span = false; for (let i = 0; i < w.length; i++) { const x = w[i].replace(/,$/, ''), was = (w[i - 1] ?? '').replace(/,$/, ''), and = span && x === 'and'; if (x === 'between') span = true; else if (and) span = false;
    if (i > 1 && ((JOINT.test(x) && x !== 'of') || (x === 'not' && /,$/.test(w[i - 1]))) && !and && !JOINT.test(was) && !OPEN.test(was)) o.push(i); }
  return o;
}
/** At most eight words and sixty letters: said shorter, then without the little words, then without a phrase, which he owns up to in full. */
export function squeeze(words, cond = '', left = []) {
  words = words.replace(/\b(in|into) the (?:sea|ocean|water)\b/, '$1 the harbour'); const typed = [words, cond];
  const tidy = (s) => s.replace(/[^A-Za-z0-9 ,'-]/g, '').replace(/ ,/g, ',').replace(/\s+/g, ' ').trim().replace(/(?:,| (?:and|or|but|nor))+$/, ''), split = (s) => s.split(' ').filter(Boolean);
  const small = (l, i, end) => SMALL.test(l[i]) && !(/^an?$/.test(l[i]) && /^(?:every|any|some)(?:one|body)$|^(?:them|him|me|us|you)$/.test(l[i - 1])) && !(end && i === l.length - 1) && !(/^an?$/.test(l[i]) && /^(?:day|week|month|year|night|time),?$/.test(l[i + 1])) && !(l[i] === 'the' && /^(?:old|rich|poor|sick|elderly|homeless|hungry|same|first|last|only)$/.test(l[i + 1]));
  /** The two together, without as many little words as it takes; or null. */
  const fit = (w0, c0) => { const w = [...w0], c = [...c0], now = () => tidy([...w, ...c].join(' ')); if (habitOk(now())) return now();
    for (const l of [c, w]) for (let i = l.length - 1; i > 0; i--) if (small(l, i, l === w)) { l.splice(i, 1); if (habitOk(now())) return now(); } return null; };
  const all = (a, b) => tidy(`${a} ${b}`), raw = [words, cond]; if (habitOk(all(...raw))) return { words: all(...raw), left };
  // "whether by door, window or any other way" takes nothing away, and says so
  const what = /,? (whatever [^]*?)(?=, |$)/.exec(words); if (what && what.index > 5) { const q = squeeze(words.replace(what[0], '').trim(), cond, left); return q && { words: q.words, left: [...q.left, `It leaves out “${what[1]}”.`] }; }
  const way = /,? (whether \w[^]*?\bor \w[^]*?)(?=, |$)/.exec(words);
  if (way) { const q = squeeze(words.replace(way[0], '').trim(), cond, left); return q && { words: q.words, left: [...q.left, `It leaves out “${way[1]}”.`] }; }
  for (const [cue, to] of SHORTER) { words = words.replace(cue, to); cond = cond.replace(cue, to); if (habitOk(all(words, cond))) return { words: all(words, cond), left }; }
  const w = split(words), c = split(cond), hit = fit(split(raw[0]), split(raw[1])) ?? fit(w, c); if (hit) return { words: hit, left };
  // what is left out he names as it was typed
  let best = null; const gone = (l, i, typed) => { const g = tidy(l.slice(i).join(' ')).replace(/^, ?/, ''), at = g && !typed.includes(g) ? typed.lastIndexOf(` ${g.split(' ').slice(0, 2).join(' ')}`) : -1; return at < 0 ? g : tidy(typed.slice(at + 1)); };
  for (const i of [...seams(w), w.length]) for (const j of [...(c.length ? [0] : []), ...seams(c).filter((x) => x > 2), c.length]) { const cost = w.length - i + c.length - j + (c.length && !j ? 2 : 0); if (best && best.cost <= cost) continue;
    const q = fit(w.slice(0, i), c.slice(0, j)); if (q) best = { cost, words: q, left: [gone(w, i, typed[0]), gone(c, j, typed[1])].filter(Boolean).map((x) => `It leaves out “${x}”.`) }; }
  return best ? { words: best.words, left: [...left, ...best.left] } : null;
}
/** A long order in two halves that share the deed: "sell bread to anyone who can pay" and "sell bread at the price on the door". Or null. */
export function twain(words) {
  const w = words.split(' ').filter(Boolean), s = seams(w), head = s[0]; if (!head || head > 4) return null; const lead = w.slice(0, head).join(' ').replace(/,$/, '');
  for (const k of [...s.filter((i) => i > head && w[i - 1].endsWith(',')), ...s.filter((i) => i > head && /^(?:at|in|on|with|without|before|after|until|by|from)$/.test(w[i]))]) { const a = squeeze(w.slice(0, k).join(' ')), b = squeeze(`${lead} ${w.slice(k).join(' ')}`); if (a && b && !a.left.length && !b.left.length) return [a.words, b.words]; }
  return null;
}
/** Nobody chooses these, or nobody can see them: no fine will help. */
const FATE = /^(?:be|go|get|feel|become|grow|have to be) (?:hungry|cold|poor|homeless|sad|lonely|thirsty|ill|sick|old|unhappy|happy|bored|tired|tall|short|ugly|beautiful|bald|unlucky|lucky|dead|born|forgotten|well|better|alive|rich|jealous|angry)\b|^(?:bring back|die|exist|age|lose|win|matter|know|think|understand|starve|suffer)\b/;
export const fated = (words) => FATE.test(words) && !/ in public$/.test(words);
/** No deed at all: money is the town's business, and "are tallest" is nobody's fault. */
const SILLY = /^(?:not|to|be allowed|are|were|count|get|win|pay no|be able|be done|ban|exist)\b|\bwins?\b|^(?!spend|bet|gamble).*\b\d+ (?:coins?|shillings?|pence|bob)\b|\bcount$/;
/** He was told plainly: somebody must, or nobody may. */
const MODALS = /\b(?:must|has to|have to|shall|should|may not|cannot|can't|nobody|no one|not allowed|banned|forbidden|illegal|compulsory|mandatory)\b|^no \w+ing\b/;
const COUNTED = 'I count who does it. It changes nothing else.';
const VERBOF = { football: 'play', games: 'play', cards: 'play', chess: 'play', darts: 'play', guitar: 'play', drums: 'play', music: 'play', songs: 'sing', carols: 'sing', jokes: 'tell', puns: 'tell', lies: 'tell', stories: 'tell', secrets: 'tell',
  parties: 'hold', meetings: 'hold', weddings: 'hold', funerals: 'hold', phones: 'use', phone: 'use', mobiles: 'use', computers: 'use', umbrellas: 'use', wifi: 'use', emojis: 'use', forks: 'use', spoons: 'use', umbrella: 'use', bikes: 'ride', bicycles: 'ride', scooters: 'ride', cars: 'drive',
  trousers: 'wear', pizza: 'eat', pineapple: 'eat', broccoli: 'eat', sprouts: 'eat', cabbage: 'eat', onions: 'eat', garlic: 'eat', beans: 'eat', chips: 'eat', crisps: 'eat', chocolate: 'eat', sweets: 'eat', soup: 'eat', biscuits: 'eat', apples: 'eat', tea: 'drink', coffee: 'drink',
  tv: 'watch', television: 'watch', homework: 'do', karaoke: 'do', yoga: 'do', sport: 'do', sports: 'do', exercise: 'do', washing: 'do', moaning: 'do', kissing: 'do', manners: 'have', haircuts: 'have', baths: 'have', bath: 'have', shower: 'have', wash: 'have', nap: 'have', haircut: 'have', party: 'hold', quiz: 'hold', breakfast: 'eat', lunch: 'eat', dinner: 'eat', supper: 'eat' };
/** "no pineapple on pizza": eat it. Clothes are worn, and what he does not know is only had. */
const using = (noun) => { const w = noun.split(' '), k = w.find((x) => VERBOF[x]), c = w.slice(0, 2).some((x) => CLOTHES.has(x)); return `${c ? 'wear' : VERBOF[k] ?? 'have'} ${noun}`; };
const doing = (s) => { const [w1, ...rest] = s.split(' '), comma = /,$/.test(w1), w = w1.replace(/,$/, ''), v = DOING.get(w) ?? (/ing$/.test(w) ? [...VERB].find((x) => w === `${x}ing` || w === `${x.replace(/e$/, '')}ing` || w === `${x}${x.at(-1)}ing`) : null); if (!v) return null;
  // "hopping, skipping or jumping"
  return [comma ? `${v},` : v, ...rest.map((x, i) => { const y = /^(?:or|and|nor)$/.test(rest[i - 1] ?? '') || (i ? /,$/.test(rest[i - 1]) : comma) ? DOING.get(x.replace(/,$/, '')) : null; return y ? x.replace(/^\w+/, y) : x; })].join(' '); };

/** "no poo in the harbour": the deed itself. */
const verbed = (s0) => { const s = s0.replace(/^(?:the )?(export|import|sale|theft|purchase|killing|eating|use|consumption) of /, (a, w) => `${{ sale: 'sell', theft: 'steal', purchase: 'buy', killing: 'kill', eating: 'eat', consumption: 'eat' }[w] ?? w} `); return doing(s) ?? (BASE.has(s.split(' ')[0]) && !THING.has(s.split(' ')[0]) && !VERBOF[s.split(' ')[0]] && !CLOTHES.has(s.split(' ')[0]) || s !== s0 ? s : null); };
/** The same order in the shape that heardIn knows. */
const TURNS = [
  // "if someone is sick their neighbour brings them soup"
  [/^(?:if|when|whenever) (?:someone|somebody|anyone|a person) is (sick|ill|sad|lonely|old|poor|hungry|cold|hurt) ,? ?(?:then )?(?:their|the|his|her) (neighbou?r|friend|family|landlord|boss)s? (?:must |has to |have to |should |shall )?(\w+?)s? (?:them|him|her) (.+)$/, (a, is, who, v, x) => `${/^(?:landlord|boss)$/.test(who) ? `every ${who}` : 'everyone'} must ${v} ${x} to a ${is} ${/^(?:landlord|boss)$/.test(who) ? 'person' : who}`],
  // "if you find something that isn't yours you must give it back"
  [/^(?:(?:if|when|whenever) (?:you|someone|anyone|people|they)|whoever|any ?one who|people who) (?:finds?|picks? up) (?:some|any)?things?(?: (?:(?:that|which) )?(?:is not|isn't|isnt|are not|aren't) (?:yours|theirs)| (?:that |which )?(?:does|do)(?: not|n't|nt) belong to (?:you|them))? ?,? ?(?:then )?(?:you |they )?(?:must |should |shall |have to |has to )?(?:(?:give|hand|take|bring|send) (?:it|them) (?:back|in|over)|returns? (?:it|them))( .+)?$/, (a, r) => `everyone must return what they find${r ?? ''}`],
  // "whoever finds lost property must return it"
  [/^(?:whoever|any ?one who|any ?body who|people who|those who|if you|if someone) (?:finds?) (.+?) ,? ?(?:then )?(?:you )?(must|shall|has to|have to|should) (\w+) it\b(.*)$/, (a, x, m, v, r) => `everyone must ${v} ${x}${r}`],
  // "if your neighbour is hungry feed them"
  [/^(?:if|when|whenever) (?:your|their|the|a|an|any|his|her|someone's) (\w+) is (\w+) ?,? ?(?:then )?(?:you |they )?(?:must |has to |have to |should |shall )?(\w+) (?:them|him|her)( .+)?$/, (a, who, is, v, r) => (VERB.has(v) ? `everyone must ${v} ${an(`${is} ${who}`)}${r ?? ''}` : a)],
  // "those who have two coats must give one to someone who has none", "if you have extra food give it to the poor"
  [/^(?:those|any ?one|whoever|every ?one|people|all) (?:who |that )?(?:has|have|owns?|with) (?:two|more than one|extra|spare) (\w+?)s? (?:must|should|shall|has to|have to) give (?:one|some|it|them)(?: away)?( to .+)?$/, 'everyone must give a spare $1$2'],
  [/^(?:if|when|whenever) (?:you|someone|anyone|people|they) (?:have|has|got|have got) (?:some |any )?(extra|spare|leftover|too much|too many) (\w+) ?,? ?(?:then )?(?:you |they )?(?:must |should |shall |have to |has to )?(give|bring|take) (?:it|some|them|one)( .+)?$/, (a, how, x, v, r) => `everyone must ${v} ${how.replace(/^too.*/, 'spare')} ${x}${r ?? ' away'}`],
  // "if you hit someone they get to hit you back"
  [/^(?:if|when) (?:you|someone|anyone|somebody) (\w+) (?:someone|somebody|anyone|people|another person|a person)(?: else)? ?,? ?(?:then )?(?:they|he|she|that person) (?:gets? to|can|may|(?:is|are) allowed to) (\w+) (?:you|them|him)(?: back)?$/, (a, v, w) => (VERB.has(w) ? `people may ${w} back if someone ${DOESOF(plural(v))} them` : a)],
  // "there must be music in the tavern"
  [/^there (?:must|shall|should|has to|have to) be (?:a |an |some )?(\w+)( .+)?$/, (a, x, r) => `everyone must ${VERBOF[x] ?? 'have'} ${x}${r ?? ''}`],
  [/ as (\w+) as (?:they|you|we|he|she|i) (?:want|like|please|wish|can)\b/, ' $1'],
  [/^((?:every|each|on) (?:day|week|night|morning|evening|month|year|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)),? (.+)$/, '$2 $1'],
  [/^i (?:want|need|demand|would like|want to have|require|deserve) (?!to |every|all |any|people|no |the town)(.+)$/, 'everyone must give me $1'],
  [/^(.+?) (?:belongs? to|(?:goes|go) to(?! (?:bed|jail|prison|school|church|work|sleep|hell|heaven|town|sea|the (?:pub|tavern|market|church|harbour|docks|courthouse|hill|jail|toilet|loo)))) (.+)$/, (a, x, y) => (MODAL.test(x) || EVERY.test(x) || NOBODY.test(x) || /\b(?:who|that)\b/.test(x) ? a : `everyone must give ${x} to ${y}`)],
  [/^(.+?) (?:may|can|should|must) only (?!be )(.+?) ((?:on|at|between|before|after|during) .+)$/, (a, x, d, t) => (MODAL.test(x) || NOBODY.test(x) || /^(?:the )?(?:prices|rents?|wages|taxes|names|shops|rules|laws|jobs)$/.test(x) ? a : `${EVERY.test(x) ? 'everyone' : x} must not ${d} except ${t}`)],
  [/^(\w+ing) (?:is|are) (?:only allowed|restricted|limited|confined|permitted only|allowed only) (?:to |in |at )(.+)$/, (a, d, w) => (doing(d) ? `nobody may ${doing(d)} except in ${w}` : a)],
  [/^(.+?) (?:is|are|must be|should be|shall be) (?:limited|restricted|capped|kept) (?:to|at|under) (?=\d|an? |one |two |three |five |ten |half )(.+)$/, 'nobody may have $1 of more than $2'],
  [/^(.+?) (?:is|are) (?:entitled to|owed) (.+)$/, '$1 gets $2'],
  [/^(.+?) (?:is|are) (?:welcome|allowed|permitted|fine|ok|okay) (?:provided|providing|as long as|so long as|only if|only when|if)(?: that)? (.+)$/, (a, x, c) => `nobody may ${subject(x).beast || subject(x).thing ? 'keep' : 'be'} ${x} unless ${c}`],
  [/^((?:any|an?|every|all) \w+) (absent|late|drunk|asleep|without|with|under|over|found) /, '$1 who is $2 '],
  [/^([a-z' -]{3,30}) only$/, (a, x) => (MODAL.test(x) || VERB.has(x.split(' ')[0]) ? a : `everyone must use only ${x}`)],
  [/^(?:the )?use of (.+?) ((?:after|before|during|at|on) .+?) (is|are) (.+)$/, 'use of $1 $3 $4 $2'],
  [/^(.+?) (?:may|can) (.+?) only (?:if|when) (.+)$/, '$1 must not $2 unless $3'],
  [/^it (?:is|shall be|will be|should be) (?:now )?(?:strictly )?(?:forbidden|illegal|unlawful|a crime|an offence|prohibited|not allowed|banned|against the law) (?:for (.+?) )?to (?=[a-z])/, (a, w) => (w && !EVERY.test(w) ? `${w} must not ` : 'nobody may ')],
  [/^it (?:is|shall be|will be|should be) (?:now )?(?:compulsory|mandatory|required|obligatory|the law|a duty|necessary) (?:for (.+?) )?to (?=[a-z])/, (a, w) => `${w ?? 'everyone'} must `],
  [/^((?:[\w'-]+ ){0,3}[\w'-]+?)(?: is| are)? to (?=(be|[a-z]+)\b)/, (a, w, v) => ((v === 'be' || VERB.has(v)) && !/ (?:gets?|got|\w+ed)$|\b(?:gets?|got) /.test(w) && /s$|^all |^every|staff|people|bread|rubbish|^the /.test(w) && !MODAL.test(w) && !VERB.has(w.split(' ')[0]) && !(w.includes(' ') && VERB.has(w.split(' ').at(-1))) && !/\b(?:who|that|if|when|not|no|nobody|needs?|wants?|likes?|has|have|goes)\b/.test(w) ? `${w} must ` : a)],
  [/^(any ?one|any ?body|people|those|someone|(?:any |every |a )?\w+) (?:caught|found|seen|heard) (\w+ing)\b/, (a, w, g) => { const v = doing(g); return v ? `${/one$|body$/.test(w) ? 'anyone' : w} who ${DOESOF(v)}` : a; }],
  [/\b(may|can|must|should|shall) (\w+) (?:no|not) more than\b/, '$1 not $2 more than'],
  [/^(.+?) (?:needs?|requires?) ((?:a|an|one|two|three|some|more|at least|their own|to have) .+)$/, (a, w, x) => `${w} must have ${x.replace(/^to have /, '')}`],
  [/^(one|two|three|\d+) (\w+) (a|per|every|each) (day|week|month)(?: (?:minimum|at least|each|for everyone|for all))*$/, (a, n, x, p, d) => `everyone must ${using(x).replace(/ (?=\w+$)/, ' a ').replace(/s$/, n === 'one' ? '' : 's')} ${n === 'one' ? 'once' : `${n} times`} a ${d}`],
  [/^(?:the )?(prices|rents?|wages|taxes|names|shops|rules|laws|jobs) (?:may|can|must|should) only (?:be )?(change|rise|fall|go up|go down|increase|drop)d? (.+)$/, (a, x, v, t) => `nobody may ${{ change: 'change', fall: 'cut', drop: 'cut', 'go down': 'cut' }[v] ?? 'raise'} ${x} except ${t}`],
  [/^(?:any |all |every |a )?(\w+) (\w+) (.+?) (?:is|are) (?:void|invalid|null and void|worthless|not valid)$/, (a, x, v, t) => (PAST.has(v) ? `nobody may ${PAST.get(v)} a ${x} ${t}` : a)],
  [/^((?:an?|one|two|three|\d+|free|half) .+?) (?:for|to) ((?:every ?one|any ?one|every ?body|any ?body|each|every|whoever|all|people|the|those)\b.*)$/, 'everyone must give $1 to $2'],
  [/^(if|when|whenever) (you|they) ((?:\S+ ){1,6}?)(you|they) (\w+) /, (a, i, w, x, y, v) => { const b = VERB.has(v) ? v : PAST.get(v); return b ? `${i} ${w} ${x.trim()}, you must ${b} ` : a; }],
];
const DOESOF = (v) => { const [w, ...r] = v.split(' '); return [/(?:[sxz]|ch|sh)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? w.replace(/y$/, 'ies') : `${w}s`, ...r].join(' '); };
export const turn = (s) => TURNS.reduce((t, [cue, to]) => t.replace(cue, to), s.replace(/\byour (?=late|drunk|sick|ill|rich|poor|old|young|caught|a |an |the |not |too |in |at |from |hungry|sad|rude|going)/, "you're ").replace(/\b(you|they)'re /g, '$1 are '));
/** What the text orders: { do, words, cond, who, beast, thing, ... } in the order of likelihood. */
function heardIn(s) {
  // "need not" orders nothing. "Make the landlords clean" is an order to the landlords
  if (/\b(?:do|does)(?: not|n't|nt) (?:have|need) to\b|\bneed(?: not|n't|nt)\b|^let \w+ /.test(s)) return [];
  s = s.replace(/, (?:and |but )?(?:the )?(?:rest|surplus|remainder)\b.*$/, '').replace(/^(?:make|force|get|have|order) (?:the )?([\w ]+?) (?:to )?(?=(\S+)(?: |$))/, (all, w, v) => ((EVERY.test(w) || FOLK.has(w) || KIN.has(single(w))) && VERB.has(v) ? `${w} must ` : all));
  s = turn(s);
  const o = [], put = (how, words, more = {}) => { const w = words?.replace(/^(?:(?:always|also|all|really|just|now|immediately|be made to|at least|have to|has to) )+/, '').trim(); if (w) o.push({ do: how, words: w, ...more }); }; let m;
  let cond = ''; if ((m = FIRST.exec(s)) && m[2].trim().includes(' ')) { cond = m[1].replace(/^(?:every time|each time|any time|whenever)/, 'when'); s = m[2].trim().replace(/^then /, ''); const given = /^(?:when|if) (?:you|they|someone|somebody|anyone|a person|people) (.+)$/.exec(cond);
    if (given && /^(?:you |they )?(?:must |have to |should |shall )?(?:pay|owe|lose|get|go to|are|is|buy|sleep|clean|leave|forfeit)\b/.test(s)) o.after = { do: 'ban', words: plural(given[1]) };
    s = s.replace(/^(?=(?:must|have to|has to|should|shall|are|get|pay|lose|cannot|can|cant|can't|owe)\b)/, 'you ').replace(/^(?=(?:you|they) (?:pay|lose|owe|buy) )(\S+) /, '$1 must '); }
  // "when its your birthday the baker gives you a cake"
  else if (/^(?:if|when|whenever) /.test(s) && (() => { const l = s.split(' '), i = l.findIndex((w, k) => k > 2 && /^(?:the|a|an|all|every|each)$/.test(w) && FOLK.has(l[k + 1]) && l[k + 2] && (DOES.has(l[k + 2]) || VERB.has(l[k + 2]) || VERB.has(single(l[k + 2])) || /^(?:must|has|have|should)$/.test(l[k + 2]))); if (i < 0) return false; cond = l.slice(0, i).join(' ').replace(/,$/, ''); s = l.slice(i).join(' '); return true; })()) { /* cut in two above */ }
  // "if your neighbour is sad take them a cake"
  else if (/^(?:if|when|whenever) /.test(s)) { const l = s.split(' '), i = l.findIndex((w, k) => k > 3 && BASE.has(w) && !/^(?:you|they|we|i|to|a|an|the|must|should|and|or|your|their|his|her)$/.test(l[k - 1])); if (i < 0) return o; cond = l.slice(0, i).join(' ').replace(/,$/, ''); s = l.slice(i).join(' '); }
  else if ((m = COND.exec(s)) && m[1].includes(' ') && !MODAL.test(m[2])) { cond = m[2]; s = m[1]; }
  const add = (how, words, sub) => { const c = [sub.cond, cond].filter(Boolean).join(' '); put(how, words, { ...sub, cond: c }); };
  // "anyone who snores sleeps outside", "whoever farts has to buy a round"
  if ((m = /^(.+?) (?:is|are|should be|must be|shall be|will be)(?: now| hereby| to be)? (?:banned|illegal|forbidden|not allowed|prohibited|outlawed|a crime|not permitted|against the law|punishable|discouraged|frowned upon|discontinued|to be avoided|unacceptable)(?: (?!to |from )(.+))?$/.exec(s))) { const v = verbed(m[1]), who = v ? null : subject(m[1]); add('ban', `${v ?? (who?.who ? `be ${an(single(m[1].split(' ').at(-1)))}` : who?.cond ? `be ${who.cond.replace(/^if /, '')} in public` : using(m[1]))}${m[2] ? ` ${m[2]}` : ''}`, {}); return o; }
  if ((m = new RegExp(`^((?:whoever|(?:any ?one|any ?body|every ?one|people|those|the (?:person|one)|(?:an? |the |all |each )?\\w+|any \\w+|every \\w+) (?:who|that)) .+?) (?:${NOT}) (.+)$`).exec(s))) { add('ban', m[2], subject(m[1])); return o; }
  if ((m = new RegExp(`^((?:whoever|(?:any ?one|any ?body|every ?one|people|those|the (?:person|one)|(?:an? |the |all |each )?\\w+|any \\w+|every \\w+) (?:who|that)) .+?) (?:${DUTY}) (.+)$`).exec(s))) { const sub = subject(m[1]); add('require', m[2], sub); if (sub.deed) put('ban', sub.deed, { who: sub.who, deed: true }); return o; }
  if ((m = /^((?:whoever|(?:any ?one|any ?body|every ?one|people|those|(?:an? |the |every |any |each |all )?\w+) (?:who|that)) (\S+(?: \S+){0,7}?)) (\S+)( .+)?$/.exec(s))) { const l = s.split(' '), from = m[1].startsWith('whoever') ? 2 : m[1].split(' ').findIndex((w) => /^(?:who|that)$/.test(w)) + 2;
    for (let i = from; i < l.length; i++) { const v = DOES.get(l[i]) ?? (/s$/.test(l[i]) && VERB.has(single(l[i])) ? single(l[i]) : /^(?:gets?|pays|is|are|loses|owes|goes)$/.test(l[i]) ? { gets: 'get', pays: 'pay', is: 'be', loses: 'lose', owes: 'owe', goes: 'go' }[l[i]] ?? l[i] : null); if (!v || (i === l.length - 1 && i === from && THING.has(l[i]))) continue;
      if (i === from && /^(?:be|get)$/.test(v)) continue; const toll = /^(?:pay|owe|forfeit|lose|get|be fined)$/.test(v) && TOLL.exec(l.slice(i + 1).join(' '));
      if (toll && (v !== 'get' || /\bfined?\b/.test(s))) { const u = subject(l.slice(0, i).join(' ')), w = u.deed ?? (u.cond && `be ${u.cond.replace(/^if /, '')}`); if (w) { put('ban', w, { who: u.who, pen: { kind: 'fine', n: Math.max(1, Math.min(999, NUMBER[toll[1]] ?? +toll[1])) } }); return o; } }
      if (v === 'be' && i === from) continue; if (/^(?:be|get)$/.test(v) && PAST.has(l[i + 1]) && !/^(?:banned|forbidden|allowed)$/.test(l[i + 1])) { put('require', `${PAST.get(l[i + 1])} ${l.slice(0, i).join(' ')} ${l.slice(i + 2).join(' ')}`.trim(), { cond }); return o; }
      const sub = subject(l.slice(0, i).join(' ')); add('require', [v, ...l.slice(i + 1)].join(' '), sub); if (sub.deed) put('ban', sub.deed, { who: sub.who, deed: true }); return o; } }
  if ((m = /^(?:only|just) (.+?) (?:can|may|should|shall|is allowed to|are allowed to|get to|gets to|must) (.+)$/.exec(s))) { const sub = subject(m[1]); put('ban', m[2], sub.who ? { but: sub.who, cond } : { cond: `${(sub.cond ?? `if ${m[1]}`).replace(/^if /, 'unless ')}` }); return o; }
  if ((m = new RegExp(`^(no ?body|no[ -]?one|noone|none of you|no [\\w' -]+?) (?:${MAY}|must|shall|should|will|is to|are to|ever|has to|have to|needs? to)(?: ever)? (.+)$`).exec(s))) { add('ban', m[2], NOBODY.test(m[1]) ? {} : subject(m[1].replace(/^no /, ''))); return o; }
  if ((m = /^(no ?body|no[ -]?one|noone) (\S+)( .+)?$/.exec(s))) { const v = DOES.get(m[2]) ?? ({ gets: 'get', is: 'be', has: 'have', goes: 'go' })[m[2]] ?? (VERB.has(single(m[2])) ? single(m[2]) : VERB.has(m[2]) ? m[2] : null), rest = m[3] ?? '', p = v && /^(?:get|be)$/.test(v) && /^ (\S+)(.*)$/.exec(rest), act = p && PAST.get(p[1]);
    if (act) add('ban', `${act}${/^ (?:at|on|to|with)\b/.test(p[2]) ? p[2].replace(/^( \w+)/, '$1 anyone') : ` anyone${p[2]}`}`, {}); else if (v) add('ban', v + rest, {}); if (v) return o; }
  // "taverns may only sell ale to those who have eaten"
  if ((m = /^(.+?) (?:may|can|must|shall|should|are|is) (?:only (?:be )?(?:allowed to )?|(?:be )?allowed only to )(.+)$/.exec(s))) { add('require', `only ${m[2]}`, subject(m[1])); return o; }
  if ((m = /^no ([\w-]+),? no (service|entry|beer|bread|drink|food|dinner)$/.exec(s))) { put('ban', `${m[2] === 'service' || m[2] === 'entry' ? 'enter a shop' : `buy ${m[2]}`} without ${m[1]}`); return o; }
  if ((m = /^free (?!the |all |our |my |them)(.+?)(?: for (?:all|everyone|everybody))?$/.exec(s))) { put('require', `give away ${m[1]}`); return o; }
  if ((m = /^(.+?) (?:is|are|be) (?:not (?:allowed|permitted|welcome)|off limits|out of bounds) (?:in|into|near|inside|on|at) (.+)$/.exec(s))) { add('ban', `enter ${m[2]}`, subject(m[1])); return o; }
  if ((m = new RegExp(`^(.+?) (?:${NOT}) (.+)$`).exec(s))) { if (MODAL.test(m[1])) return o; const sub = subject(m[1]), w = (/ from (?:the |all |our )?\w+$/.test(s) && /(?:banned|barred|forbidden) from/.test(s) && !doing(m[2]) ? `enter ${m[2]}` : null) ?? doing(m[2]) ?? (/ never /.test(` ${s} `) ? plural(m[2]) : m[2]); add('ban', w, sub); return o; }
  if ((m = new RegExp(`^(?:${NOT}) (.+)$`).exec(s))) { add('ban', doing(m[1]) ?? m[1], {}); return o; }
  if ((m = new RegExp(`^(.+?) (?:${DUTY}) (.+)$`).exec(s))) { const sub = subject(m[1]), not = /^(?:not|never) (.+)$/.exec(m[2]); add(not ? 'ban' : 'require', not ? not[1] : m[2], sub); return o; }
  if ((m = /^(?:ban|forbid|outlaw|prohibit|stop|end|abolish|no(?: more)?|down with|not allowed:?|illegal:?) (?:(?:any|all|the|people|everyone|you|people from|anyone from|anyone|everyone from) )*(.+)$/.exec(s))) { o.bare = m[1]; const v = verbed(m[1]), who = v ? null : subject(m[1]); add('ban', v ?? (who?.who ? `be ${an(single(m[1].split(' ').at(-1)))}` : who?.cond ? `be ${who.cond.replace(/^if /, '')} in public` : using(m[1])), {}); return o; }
  if ((m = /^(?:more|mandatory|compulsory|daily|weekly|let there be(?: more)?|bring back) (.+)$/.exec(s) ?? /^(.+?) (?:is|are|should be|must be|shall be)(?: now)? (?:mandatory|compulsory|required|obligatory|the law)(?: .+)?$/.exec(s))) { add('require', doing(m[1]) ?? using(m[1]), {}); return o; }
  // "lonely people get invited to dinner", "everyone gets a hug"
  if ((m = /^(.+?) (?:gets?|is|are|be) (?:to be )?(\S+)( .+)?$/.exec(s)) && PAST.has(m[2]) && !/^(?:allowed|permitted)$/.test(m[2])) { const sub = subject(m[1]), whom = EVERY.test(m[1]) ? 'everyone' : m[1].replace(/^(?:all|every|each|any) /, ''); o.push({ do: 'require', words: `${PAST.get(m[2])} ${whom}${m[3] ?? ''}`, cond, thing: undefined, ...(sub.who && {}) }); return o; }
  if ((m = /^(.+?) (?:gets?|receives?|deserves?) ((?:a|an|one|two|three|some|free|their|extra|more|the) [^,;]+)$/.exec(s)) && m[1].split(' ').length < 6) { const sub = subject(m[1]); if (sub.beast) add('require', `give it ${m[2]}`, sub); else put('require', `give ${EVERY.test(m[1]) ? 'everyone' : m[1].replace(/^(?:all|every|each|any) /, '')} ${m[2]}`, { cond }); return o; }
  // "a tenant may leave without notice": nothing forbids it, and he can go further
  if ((m = new RegExp(`^(.+?) ${MAY} (.+)$`).exec(s)) && !/^(?:only|no|not|nobody)\b/.test(m[2]) && !/^(?:only|no|not|nobody|neither)\b/.test(m[1])) { add('require', m[2], { ...subject(m[1]), may: true }); return o; }
  // an order to nobody in particular: "swap jobs every week"
  const l = s.split(' '); if (VERB.has(l[0]) && l.length > 1 && !/^(?:is|are|must|may|can|should|shall)$/.test(l[1])) { add('require', s, {}); return o; }
  if (cond && VERB.has(l[0])) { add('require', s, {}); return o; }
  // "weavers make everyone a jumper", "wives do no washing"
  for (let i = 1; i < Math.min(l.length, /^(?:the )?(?:last|first|slowest|fastest)\b/.test(s) ? 9 : 5); i++) { const v = VERB.has(l[i]) ? l[i] : DOES.get(l[i]) ?? (/s$/.test(l[i]) && VERB.has(single(l[i])) ? single(l[i]) : null); if (!v) continue; const sub = subject(l.slice(0, i).join(' ')); if (sub.thing || (THING.has(l[i]) && i === l.length - 1)) continue; add('require', [v, ...l.slice(i + 1)].join(' '), sub); return o; }
  if (!/ (?:is|are) /.test(s) && (m = doing(s))) add('require', m, {}); return o;
}
/**
 * Up to three habits in the player's words: [{ rules, changes, left, literal, words }]. hours(tail, no): asked for the rule that a tail such as "on
 * Fridays", "after nine or pay a shilling" makes, or null: plain.js knows how.
 */
const UNASKED = /\b(?:do|does|did)(?: not|n't|nt) (?:have|need) to\b|\bneed not\b|\b(?:nobody|no one) (?:has|have|needs?) to\b|\bno longer (?:have|has|need|needs) to\b/;
export function literal(text, hours = () => null) {
  // "nobody has to" is neither a ban nor an order
  const s = bareOf(text).replace(/^(?:no ?one|nobody|no person) ((?:under|over|below|above|younger than|older than|aged) \d+(?: years old)?) (?:may|can|shall|must|should) (?!not )/, 'people $1 may not '); if (!s || s.split(' ').length > 26 || UNASKED.test(s)) return []; const got = heardIn(s.split(/\. /)[0]), list = [...got, ...(got.after ? [got.after] : [])], out = [];
  for (const x of list) { if (fated(x.words) || SILLY.test(x.words) || /^(?:have|be|be a|let) (?:more )?than\b/.test(x.words)) continue; let words = x.words, rule = {};
    // the hours, the days and the fine go where the clerk can keep them
    const at = [...words.matchAll(/ (?=(?:on|every|each|after|before|at|from|between|until|by|once|twice|three|or|during|in|for|unless|except) )/g)].map((m) => m.index);
    if (!x.cond || x.who) for (const i of at) { const r = hours(words.slice(i + 1), x.do === 'ban'); if (r) { rule = r; words = words.slice(0, i); break; } }
    const no = x.do === 'ban'; let more = x.who ? { who: x.who } : {};
    // "geese must be respected": respect geese
    const done = /^be (?:\w+ly )?(\S+)(.*)$/.exec(words); if (done && PAST.has(done[1]) && (x.beast || x.thing || x.who || x.said)) { x.cond = (x.cond ?? '').replace(x.own ?? '\0', '').trim(); { const whom = (x.said ?? x.thing).replace(/^(?:all|every|each|any) /, '').replace(/^i$/, 'the magistrate'); words = /^ (?:to|at|for|with|on|after)$/.test(done[2]) ? `${PAST.get(done[1])}${done[2]} ${whom}` : `${PAST.get(done[1])} ${whom}${done[2]}`; } more = {}; x.beast = x.thing = null; }
    if (x.owns) more = { ...more, if: [{ k: 'owns', obj: x.owns }] };
    // nobody owns a rat, or a gull
    if (x.beast) { const herd = OBJ[x.beast]?.many ?? 'animals'; more = /^(?:rat|gull)$/.test(x.beast) ? {} : { if: [{ k: 'owns', obj: x.beast }] }; if (!/^give it /.test(words)) words = `${no ? 'let' : 'make'} ${herd} ${words}`; else if (!more.if) words = words.replace(/^give it /, `give ${herd} `); }
    if (x.thing) { const p = /^be (\S+)(.*)$/.exec(words), t0 = x.thing.replace(/^(?:all|every|each|any) /, ''), key = THING.get(t0), t = !/s$/.test(t0) && /^(?:boat|cart|house|shop|bucket|candle|lamp|bell)$/.test(key) ? an(t0) : t0;
      // who sails the ship leaves the harbour
      if (key === 'boat' && !p) list.splice(list.indexOf(x) + 1, 0, { do: x.do, words: x.words, cond: x.cond }); words = p && PAST.has(p[1]) ? `${PAST.get(p[1])} ${t}${p[2]}` : p ? (no ? `let ${t} be ${p[1]}${p[2]}` : `keep ${t} ${p[1]}${p[2]}`) : no ? `let ${t} ${words}` : /^(?:everyone|everybody|people)$/.test(t) ? words : `see that ${t} ${words}`; }
    const q = squeeze(words, x.cond ?? ''); if (!q || fated(q.words)) continue; const r = { ...rule, do: x.do, act: 'custom', words: q.words, ...more, ...(x.pen && { pen: x.pen }), ...(x.but && { unless: [{ who: x.but }] }) };
    if (!out.some((y) => y.words === q.words)) out.push({ rules: [r], changes: [], left: [...q.left, ...(x.may ? ['It makes them do it. You said only that they may.'] : []), COUNTED], guesses: [], literal: true, may: Boolean(x.may), plainly: !q.left.length && !x.may && !x.thing && !x.beast && !x.cond && !x.deed && MODALS.test(s), words: q.words, said: x.cond ? '' : words, ...(x.deed && { deed: true }) }); }
  // the one that keeps the most of what was typed
  const gone = (r) => r.left.filter((l) => /leaves out/.test(l)).join('').length; return out.sort((a, b) => a.may - b.may || gone(a) - gone(b)).slice(0, 3);
}
export { does, doing, plural, undo };
export const isVerb = (w) => VERB.has(w);
