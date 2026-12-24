// The player's own words as a habit, when nothing in the grammar has a place for them: "all men must grow a beard" is
// Everyone must do this: “grow a beard if a man”. guess.js calls it, and the clerk only ever offers what comes back: it is exact, because the
// words are the player's, but it is counted and nothing more. What he cannot fit into eight words he leaves out, and says so.
import { habitOk } from './rules.js';
import { PEOPLE, THINGS } from './plain-words.js';
import { BASE, CLOTHES, DOES, DOING, DONE, does } from './plain-habits.js';
import { BEASTS } from './plain-verbs.js';

const table = (l) => new Map(l.flatMap(([key, names]) => names.map((n) => [n, key])));
const FOLK = table(PEOPLE), THING = table(THINGS), KIN = new Set(`man woman boy girl husband wife mother mum mom father dad son daughter brother sister uncle
  aunt cousin neighbour neighbor friend lover couple twin baby toddler teenager teen student pupil lawyer politician accountant banker judge actor singer dancer
  poet artist writer plumber driver cyclist smoker drinker vegan vegetarian pirate witch wizard ghost clown mime redhead ginger blonde giant dwarf nerd
  idiot fool liar bachelor spinster bride groom guest customer player loser winner human gentleman lady lad lass bloke guy dude mate chap king queen
  prince princess lord nun monk grandmother grandfather gran granny grandad nan stepmother inlaw mother-in-law pensioner veteran cook chef waiter waitress
  hairdresser barber tailor cobbler postman milkman captain pilot clerk secretary manager hero coward introvert extrovert snob bore show-off`.split(/\s+/));
const ODD = { men: 'man', women: 'woman', wives: 'wife', wifes: 'wife', ladies: 'lady', babies: 'baby', gentlemen: 'gentleman', postmen: 'postman', bosses: 'boss', mates: 'mate' };
const single = (w) => ODD[w] ?? (/(?:ss|us)$/.test(w) ? w : w.replace(/ies$/, 'y').replace(/(sh|ch|x)es$/, '$1').replace(/s$/, '')), an = (w) => (/^[aeiou]/.test(w) ? `an ${w}` : `a ${w}`);
/** Verbs that begin an order. The town's own trades are here too: this is asked last, when they had no law for it. */
const OURS = `sell buy make bake brew keep own have get hire employ sack fire work open close shut light clean repair mend fix build feed teach show serve swap trade steal rob
  borrow lend give donate share fight fish catch hunt kill report evict import export smuggle hide sleep eat drink enter visit attend go be do find start finish try learn obey help
  replace turn cover fill empty lock let set hold send marry respect love ban split spend pass waste burn pay treat greet share throw carry wear`.split(/\s+/), VERB = new Set([...BASE, ...OURS]);
const PAST = new Map([...DONE, ...OURS.map((v) => [`${v}ed`.replace(/eed$/, 'ed'), v]), ...Object.entries({ given: 'give', made: 'make', built: 'build', sold: 'sell', bought: 'buy', sent: 'send', found: 'find', left: 'leave', caught: 'catch', held: 'hold', lit: 'light',
  taught: 'teach', shot: 'shoot', beaten: 'beat', bitten: 'bite', forgiven: 'forgive', broken: 'break', chosen: 'choose', stolen: 'steal', locked: 'lock', served: 'serve', cleaned: 'clean', repaired: 'repair',
  invited: 'invite', shaved: 'shave', painted: 'paint', buried: 'bury', married: 'marry', cooked: 'cook', forced: 'force', allowed: 'allow', helped: 'help', called: 'call', treated: 'treat', shared: 'share' })]);
const EVERY = /^(?:every ?(?:one|body)|all|all of (?:you|us)|people|folks?|we(?: all)?|you(?: all| lot)?|yous?|yall|ye|one|they|citizens?|townsfolk|townspeople|villagers|residents|inhabitants|persons?|human beings?|the (?:whole |entire )?town|any ?(?:one|body)|whoever|islanders|public|population)$/;
const NOBODY = /^(?:no ?body|no[ -]?one|none(?: of you)?|noone|not one person|no (?:person|people|citizens?|man or woman))$/;
const LEAD = /^(?:please|pls|ok(?:ay)?|right|so|and|also|but|hey|oi|dear|mr|tench|clerk|then|now|well|plus|from (?:now|today|this day)(?: on(?:wards?)?)?|starting (?:today|now|tomorrow)|as of (?:today|now)|effective immediately|henceforth|hereafter|by order(?: of (?:me|the (?:magistrate|town|mayor|court)))?|i (?:hereby |also )?(?:declare|decree|order|command|demand|say|insist|propose|think|want|wish|would like)(?: that)?(?= (?:every|all|no|any|people|we|you|the|each|it))|it is (?:hereby )?(?:decreed|ordered|declared|the law|law)(?: that)?|there (?:should|must|shall|will|has to|ought to) be a (?:law|rule) (?:that(?: says)?|where|saying)|make it (?:so(?: that)?|(?:a|the) (?:law|rule)(?: that)?)|let it be known(?: that)?|(?:new )?(?:law|rule)(?: \d+)?:|the law is(?: that)?|be it (?:enacted|known|resolved)(?: that)?|in this town|for the love of god|make sure(?: that)?|see (?:to it )?that)(?= |:|,|$)[ ,:]*/;
const TRAIL = /[ ,]+(?:please|pls|thanks|thank you|ok(?:ay)?|obviously|lol|haha|mate|immediately|from now on|forever|innit|or else|by law|and that is final|no exceptions|full stop|period|at once|right away|no matter what|end of|amen|cheers)$/;
/** Lower case, one kind of apostrophe, without the opening and the closing words. */
export function bareOf(text) {
  let s = String(text).toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”"*_()[\]]/g, ' ').replace(/[!?;]+/g, '.').replace(/\s+/g, ' ').replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');
  for (let k = 0; k < 6; k++) { const was = s; s = s.replace(LEAD, '').replace(TRAIL, '').replace(/[\s.,]+$/, ''); if (s === was) break; } return s;
}
const NOT = String.raw`(?:(?:must|shall|should|may|can|could|will|is|are|do|does|has|have)(?: not|n't|nt)(?: ever)?(?: (?:be )?(?:allowed|permitted|supposed|able|to have|have))?(?: to)?|cannot|cant|dont|doesnt|wont|mustnt|shouldnt|may never|must never|should never|shall never|can never|will never|never(?: to)?|not allowed to|(?:is|are) (?:forbidden|prohibited|banned|barred) (?:to|from)|(?:must|should|have to|has to) (?:stop|avoid|quit|refrain from)|(?:is|are) no longer (?:allowed|permitted) to)`;
const DUTY = String.raw`(?:(?:must|shall|should|will)(?: all| always| now| each| at least)?|has got to|have got to|has to|have to|hav to|had to|(?:has|have) gotta|gotta|got to|needs? to|ought to|better|(?:is|are) (?:required|obliged|forced|expected|ordered|supposed|made|going|now|legally required) to|is to|are to|agrees? to)`;
const MAY = String.raw`(?:can|may|could|gets? to|(?:is|are) (?:now |always )?(?:allowed|permitted|free|welcome) to)`;
const COND = /^(.+?)[ ,]+((?:if|when|whenever|every time|each time|any time|while|whilst|until|till|unless|after|before|because) .+)$/, FIRST = /^((?:if|when|whenever|every time|each time|any time|while|whilst|until|unless|after|before|once) .+?)(?:,| then | they (?=must|have|should|shall|are|get|pay|lose|cannot|can|cant)| you (?=must|have to|should|shall|get to|pay|lose|cannot|can not|cant|can't|owe)| (?=everyone|everybody|nobody|no one|people must)) ?(.+)$/;

/** Who has to: { who } | { beast } | { cond: "if a man" } | { thing } | {}. */
export function subject(s0) {
  const got = whoIs(s0); return got.who || got.beast ? { ...got, said: s0 } : got;
}
function whoIs(s0) {
  let s = s0.replace(/^(?:all(?: of)?(?: the| our| my)?|every(?: single)?|each(?: and every)?|any|the|our|my|these|those|a|an|both) (?=\S)/, ''); if (EVERY.test(s0) || EVERY.test(s)) return {};
  const key = FOLK.get(s) ?? FOLK.get(s.replace(/ (?:people|person|folk|ones|men|women)$/, '')); if (key === 'child') return { cond: 'if a child' }; if (key && key !== 'magistrate') return { who: [key] };
  if (BEASTS.has(THING.get(s))) return { beast: THING.get(s) };
  let m = /^(?:every ?one|every ?body|any ?one|any ?body|people|persons?|those|whoever|folks?|(?:the )?ones?|citizens?|\w+)? ?(?:who|that|which) (?:is|are) (.+)$/.exec(s); if (m) return { cond: `if ${m[1]}` };
  m = /^(whoever|(?:.+ )?(?:who|that|which)) (.+)$/.exec(s); if (m) { const f = m[1].replace(/ ?(?:who|that|which)$/, ''), k = FOLK.get(f); return { ...(k && k !== 'child' && { who: [k] }), cond: `if they ${plural(m[2])}`, deed: plural(m[2]) }; }
  m = /^(?:people|persons?|everyone|anyone|anybody|those|folks?|men|women) (with|from|in|on|at|over|under|called|named|without|of|aged?|wearing|holding|carrying) (.+)$/.exec(s); if (m) return { cond: m[1] === 'with' ? `if they have ${m[2]}` : `if ${m[1]} ${m[2]}` };
  m = /^(.+) (?:people|person|persons|folk|folks|ones)$/.exec(s); if (m) return { cond: `if ${m[1]}` };
  const last = s.split(' ').at(-1), one = single(last), all = s.split(' ').slice(0, -1).join(' ');
  if (KIN.has(one) || (/(?:ers?|ists?|ors?|men|women)$/.test(last) && !THING.has(last) && !/^(?:beer|water|river|corner|door|floor|flower|paper|letter|number|finger|dinner|supper|butter|colour|color|mirror|summer|winter|weather|timber|tower|shower|power|order|border|counter|poster|ladder|hammer|sweater|jumper|slipper|cover|mayor|harbour|september|october|november|december)s?$/.test(last)))
    return { cond: `if ${an(all ? `${all} ${one}` : one)}` };
  return { thing: s0 };
}
/** "snores loudly" after "they": snore loudly. */
const plural = (s) => s.replace(/^(\S+)/, (w) => ({ is: 'are', was: 'were', has: 'have', does: 'do', "doesn't": "don't", doesnt: "don't", "isn't": "aren't", goes: 'go' })[w] ?? DOES.get(w) ?? (/(?:[^s]s)$/.test(w) && VERB.has(single(w)) ? single(w) : /[^aeious]s$/.test(w) && !VERB.has(w) && w.length > 3 ? w.slice(0, -1) : w));
const SMALL = /^(?:the|a|an|their|his|her|your|my|its|our|some|all|very|really)$/;
/** At most eight words and sixty letters: the little words go first, then the last phrase, which he owns up to. */
export function squeeze(words, cond = '', left = []) {
  const tidy = (l) => l.join(' ').replace(/[^A-Za-z0-9 ,'-]/g, '').replace(/ ,/g, ',').trim(); let w = words.split(' ').filter(Boolean), c = cond.split(' ').filter(Boolean);
  const ok = () => habitOk(tidy([...w, ...c])); if (ok()) return { words: tidy([...w, ...c]), left };
  for (const l of [c, w]) for (let i = l.length - 1; i > 0; i--) if (SMALL.test(l[i]) && !(l === w && i === l.length - 1)) { l.splice(i, 1); if (ok()) return { words: tidy([...w, ...c]), left }; }
  const cut = /^(.{4,}?) ((?:at|in|on|to|for|from|with|by|of|so|until|because|and|or|without|during|as|like|that) .+)$/; const m = cut.exec(w.join(' '));
  if (m) { const parts = []; let s = w.join(' '); for (let i = w.length - 1; i > 1; i--) if (/^(?:at|in|on|to|for|from|with|by|so|until|because|and|or|without|during|as|like|that|which)$/.test(w[i])) { parts.unshift(s = w.slice(i).join(' ')); w = w.slice(0, i); if (ok()) return { words: tidy([...w, ...c]), left: [...left, `It leaves out “${s}”.`] }; } }
  if (c.length) { const s = c.join(' '); c = []; if (ok()) return { words: tidy(w), left: [...left, `It leaves out “${s}”.`] }; } return null;
}
/** Nobody chooses these, or nobody can see them: no fine will help. */
const FATE = /^(?:be|go|get|feel|become|grow|have to be) (?:hungry|cold|poor|homeless|sad|lonely|thirsty|ill|sick|old|unhappy|happy|bored|tired|tall|short|ugly|beautiful|bald|unlucky|lucky|dead|born|forgotten|well|better|alive|rich|jealous|angry)\b|^(?:die|exist|age|lose|win|matter|know|think|understand|starve|suffer)\b/;
export const fated = (words) => FATE.test(words);
const COUNTED = 'I count who does it. It changes nothing else.';
const VERBOF = { football: 'play', games: 'play', cards: 'play', chess: 'play', darts: 'play', guitar: 'play', drums: 'play', music: 'play', songs: 'sing', carols: 'sing', jokes: 'tell', puns: 'tell', lies: 'tell', stories: 'tell', secrets: 'tell',
  parties: 'hold', meetings: 'hold', weddings: 'hold', funerals: 'hold', phones: 'use', phone: 'use', mobiles: 'use', computers: 'use', umbrellas: 'use', wifi: 'use', emojis: 'use', forks: 'use', spoons: 'use', umbrella: 'use', bikes: 'ride', bicycles: 'ride', scooters: 'ride', cars: 'drive',
  trousers: 'wear', pizza: 'eat', pineapple: 'eat', broccoli: 'eat', sprouts: 'eat', cabbage: 'eat', onions: 'eat', garlic: 'eat', beans: 'eat', chips: 'eat', crisps: 'eat', chocolate: 'eat', sweets: 'eat', soup: 'eat', biscuits: 'eat', apples: 'eat', tea: 'drink', coffee: 'drink',
  tv: 'watch', television: 'watch', homework: 'do', karaoke: 'do', yoga: 'do', sport: 'do', sports: 'do', exercise: 'do', washing: 'do', moaning: 'do', kissing: 'do', manners: 'have', haircuts: 'have', baths: 'have', breakfast: 'eat', lunch: 'eat', dinner: 'eat', supper: 'eat' };
/** "no pineapple on pizza": eat it. Clothes are worn, and what he does not know is only had. */
const using = (noun) => { const w = noun.split(' '), k = w.find((x) => VERBOF[x]), c = w.slice(0, 2).some((x) => CLOTHES.has(x)); return `${c ? 'wear' : VERBOF[k] ?? 'have'} ${noun}`; };
const doing = (s) => { const [w, ...rest] = s.split(' '), v = DOING.get(w) ?? (/ing$/.test(w) ? [...VERB].find((x) => w === `${x}ing` || w === `${x.replace(/e$/, '')}ing` || w === `${x}${x.at(-1)}ing`) : null); return v ? [v, ...rest].join(' ') : null; };

/** "no poo in the harbour": the deed itself. */
const verbed = (s0) => { const s = s0.replace(/^(?:the )?(export|import|sale|theft|purchase|killing|eating|use|consumption) of /, (a, w) => `${{ sale: 'sell', theft: 'steal', purchase: 'buy', killing: 'kill', eating: 'eat', consumption: 'eat' }[w] ?? w} `); return doing(s) ?? (BASE.has(s.split(' ')[0]) && !THING.has(s.split(' ')[0]) && !VERBOF[s.split(' ')[0]] && !CLOTHES.has(s.split(' ')[0]) || s !== s0 ? s : null); };
/** What the text orders: { do, words, cond, who, beast, thing, ... } in the order of likelihood. */
function heardIn(s) {
  // "need not" orders nothing. "Make the landlords clean" is an order to the landlords
  if (/\b(?:do|does)(?: not|n't|nt) (?:have|need) to\b|\bneed(?: not|n't|nt)\b|^let \w+ /.test(s)) return [];
  s = s.replace(/, (?:and |but )?(?:the )?(?:rest|surplus|remainder)\b.*$/, '').replace(/^(?:make|force|get|have|order) (?:the )?([\w ]+?) (?:to )?(?=(\S+)(?: |$))/, (all, w, v) => ((EVERY.test(w) || FOLK.has(w) || KIN.has(single(w))) && VERB.has(v) ? `${w} must ` : all));
  const o = [], put = (how, words, more = {}) => { const w = words?.replace(/^(?:always|also|all|really|just|now|immediately|be made to|at least) /, '').trim(); if (w) o.push({ do: how, words: w, ...more }); }; let m;
  let cond = ''; if ((m = FIRST.exec(s)) && m[2].trim().includes(' ')) { cond = m[1].replace(/^(?:every time|each time|any time|whenever)/, 'when'); s = m[2].trim().replace(/^then /, ''); const given = /^(?:when|if) (?:you|they|someone|somebody|anyone|a person|people) (.+)$/.exec(cond);
    if (given && /^(?:you |they )?(?:must |have to |should |shall )?(?:pay|owe|lose|get|go to|are|is|buy|sleep|clean|leave|forfeit)\b/.test(s)) o.after = { do: 'ban', words: plural(given[1]) };
    s = s.replace(/^(?=(?:must|have to|should|shall|are|get|pay|lose|cannot|can|cant|can't|owe)\b)/, 'you ').replace(/^(?=(?:you|they) (?:pay|lose|owe|buy) )(\S+) /, '$1 must '); }
  else if ((m = COND.exec(s)) && m[1].includes(' ')) { cond = m[2]; s = m[1]; }
  const add = (how, words, sub) => { const c = [sub.cond, cond].filter(Boolean).join(' '); put(how, words, { ...sub, cond: c }); };
  // "anyone who snores sleeps outside", "whoever farts has to buy a round"
  if ((m = /^(.+?) (?:is|are|should be|must be|shall be|will be)(?: now| hereby| to be)? (?:banned|illegal|forbidden|not allowed|prohibited|outlawed|a crime|not permitted|against the law|punishable)(?: (?!to |from )(.+))?$/.exec(s))) { const v = verbed(m[1]), who = v ? null : subject(m[1]); add('ban', `${v ?? (who?.who ? `be ${an(single(m[1].split(' ').at(-1)))}` : who?.cond ? `be ${who.cond.replace(/^if /, '')} in public` : using(m[1]))}${m[2] ? ` ${m[2]}` : ''}`, {}); return o; }
  if ((m = new RegExp(`^((?:whoever|(?:any ?one|any ?body|every ?one|people|those|the (?:person|one)|any \\w+|every \\w+|\\w+) (?:who|that)) .+?) (?:${NOT}) (.+)$`).exec(s))) { add('ban', m[2], subject(m[1])); return o; }
  if ((m = new RegExp(`^((?:whoever|(?:any ?one|any ?body|every ?one|people|those|the (?:person|one)|any \\w+|every \\w+|\\w+) (?:who|that)) .+?) (?:${DUTY}) (.+)$`).exec(s))) { const sub = subject(m[1]); add('require', m[2], sub); if (sub.deed) put('ban', sub.deed, { who: sub.who }); return o; }
  if ((m = /^((?:whoever|(?:any ?one|any ?body|every ?one|people|those|the (?:person|one)) (?:who|that)) (\S+(?: \S+){0,5}?)) (\S+)( .+)?$/.exec(s))) { const l = s.split(' '), from = m[1].startsWith('whoever') ? 2 : m[1].split(' ').findIndex((w) => /^(?:who|that)$/.test(w)) + 2;
    for (let i = from; i < l.length; i++) { const v = DOES.get(l[i]) ?? (/s$/.test(l[i]) && VERB.has(single(l[i])) ? single(l[i]) : /^(?:gets?|pays|is|are|loses|owes|goes)$/.test(l[i]) ? { gets: 'get', pays: 'pay', is: 'be', loses: 'lose', owes: 'owe', goes: 'go' }[l[i]] ?? l[i] : null); if (!v || (i === l.length - 1 && i === from && THING.has(l[i]))) continue;
      const sub = subject(l.slice(0, i).join(' ')); add('require', [v, ...l.slice(i + 1)].join(' '), sub); if (sub.deed) put('ban', sub.deed, { who: sub.who }); return o; } }
  if ((m = /^(?:only|just) (.+?) (?:can|may|should|shall|is allowed to|are allowed to|get to|gets to|must) (.+)$/.exec(s))) { const sub = subject(m[1]); put('ban', m[2], sub.who ? { but: sub.who, cond } : { cond: `${(sub.cond ?? `if ${m[1]}`).replace(/^if /, 'unless ')}` }); return o; }
  if ((m = new RegExp(`^(no ?body|no[ -]?one|noone|none of you|no [\\w' -]+?) (?:${MAY}|must|shall|should|will|is to|are to|ever|has to|have to|needs? to)(?: ever)? (.+)$`).exec(s))) { add('ban', m[2], NOBODY.test(m[1]) ? {} : subject(m[1].replace(/^no /, ''))); return o; }
  if ((m = /^(no ?body|no[ -]?one|noone) (\S+)( .+)?$/.exec(s))) { const v = DOES.get(m[2]) ?? ({ gets: 'get', is: 'be', has: 'have', goes: 'go' })[m[2]] ?? (VERB.has(single(m[2])) ? single(m[2]) : VERB.has(m[2]) ? m[2] : null), rest = m[3] ?? '', p = v && /^(?:get|be)$/.test(v) && /^ (\S+)(.*)$/.exec(rest), act = p && PAST.get(p[1]);
    if (act) add('ban', `${act}${/^ (?:at|on|to|with)\b/.test(p[2]) ? p[2].replace(/^( \w+)/, '$1 anyone') : ` anyone${p[2]}`}`, {}); else if (v) add('ban', v + rest, {}); if (v) return o; }
  if ((m = new RegExp(`^(.+?) (?:${NOT}) (.+)$`).exec(s))) { const sub = subject(m[1]), w = doing(m[2]) ?? (/ never /.test(` ${s} `) ? plural(m[2]) : m[2]); add('ban', w, sub); return o; }
  if ((m = new RegExp(`^(?:${NOT}) (.+)$`).exec(s))) { add('ban', doing(m[1]) ?? m[1], {}); return o; }
  if ((m = new RegExp(`^(.+?) (?:${DUTY}) (.+)$`).exec(s))) { const sub = subject(m[1]), not = /^(?:not|never) (.+)$/.exec(m[2]); add(not ? 'ban' : 'require', not ? not[1] : m[2], sub); return o; }
  if ((m = /^(?:ban|forbid|outlaw|prohibit|stop|end|abolish|no(?: more)?|down with|not allowed:?|illegal:?) (?:(?:any|all|the|people|everyone|you|people from|anyone from|anyone|everyone from) )*(.+)$/.exec(s))) { o.bare = m[1]; const v = verbed(m[1]), who = v ? null : subject(m[1]); add('ban', v ?? (who?.who ? `be ${an(single(m[1].split(' ').at(-1)))}` : who?.cond ? `be ${who.cond.replace(/^if /, '')} in public` : using(m[1])), {}); return o; }
  if ((m = /^(?:more|mandatory|compulsory|daily|weekly|let there be(?: more)?|bring back) (.+)$/.exec(s) ?? /^(.+?) (?:is|are|should be|must be|shall be)(?: now)? (?:mandatory|compulsory|required|obligatory|the law)(?: .+)?$/.exec(s))) { add('require', doing(m[1]) ?? using(m[1]), {}); return o; }
  // "lonely people get invited to dinner", "everyone gets a hug"
  if ((m = /^(.+?) (?:gets?|is|are|be) (?:to be )?(\S+)( .+)?$/.exec(s)) && PAST.has(m[2])) { const sub = subject(m[1]), whom = EVERY.test(m[1]) ? 'everyone' : m[1].replace(/^(?:all|every|each|any) /, ''); o.push({ do: 'require', words: `${PAST.get(m[2])} ${whom}${m[3] ?? ''}`, cond, thing: undefined, ...(sub.who && {}) }); return o; }
  if ((m = /^(.+?) (?:gets?|receives?|deserves?) ((?:a|an|one|two|three|some|free|their|extra|more|the) .+)$/.exec(s)) && m[1].split(' ').length < 5) { const sub = subject(m[1]); if (sub.beast) add('require', `give it ${m[2]}`, sub); else put('require', `give ${EVERY.test(m[1]) ? 'everyone' : m[1].replace(/^(?:all|every|each|any) /, '')} ${m[2]}`, { cond }); return o; }
  // an order to nobody in particular: "swap jobs every week"
  const l = s.split(' '); if (VERB.has(l[0]) && l.length > 1 && !/^(?:is|are|must|may|can|should|shall)$/.test(l[1])) { add('require', s, {}); return o; }
  if (cond && VERB.has(l[0])) { add('require', s, {}); return o; }
  // "weavers make everyone a jumper", "wives do no washing"
  for (let i = 1; i < Math.min(l.length, 5); i++) { const v = VERB.has(l[i]) ? l[i] : DOES.get(l[i]) ?? (/s$/.test(l[i]) && VERB.has(single(l[i])) ? single(l[i]) : null); if (!v) continue; const sub = subject(l.slice(0, i).join(' ')); if (sub.thing || (THING.has(l[i]) && i === l.length - 1)) continue; add('require', [v, ...l.slice(i + 1)].join(' '), sub); return o; }
  if (!/ (?:is|are) /.test(s) && (m = doing(s))) add('require', m, {}); return o;
}
/**
 * Up to three habits in the player's words: [{ rules, changes, left, literal, words }]. hours(tail, no): asked for the rule that a tail such as "on
 * Fridays", "after nine or pay a shilling" makes, or null: plain.js knows how.
 */
export function literal(text, hours = () => null) {
  const s = bareOf(text); if (!s || s.split(' ').length > 26) return []; const got = heardIn(s.split(/\. /)[0]), list = [...got, ...(got.after ? [got.after] : [])], out = [];
  for (const x of list) { if (fated(x.words) || /^(?:not|to|be allowed)\b/.test(x.words)) continue; let words = x.words, rule = {};
    // the hours, the days and the fine go where the clerk can keep them
    const at = [...words.matchAll(/ (?=(?:on|every|each|after|before|at|from|between|until|by|once|twice|three|or|during|in|for|unless|except) )/g)].map((m) => m.index);
    if (!x.cond || x.who) for (const i of at) { const r = hours(words.slice(i + 1), x.do === 'ban'); if (r) { rule = r; words = words.slice(0, i); break; } }
    const no = x.do === 'ban'; let more = x.who ? { who: x.who } : {};
    // "geese must be respected": respect geese
    const done = /^be (?:\w+ly )?(\S+)(.*)$/.exec(words); if (done && PAST.has(done[1]) && (x.beast || x.thing || x.who || x.said)) { words = `${PAST.get(done[1])} ${(x.said ?? x.thing).replace(/^(?:all|every|each|any) /, '')}${done[2]}`; more = {}; x.beast = x.thing = null; }
    if (x.beast) { more = { if: [{ k: 'owns', obj: x.beast }] }; if (!/^give it /.test(words)) words = no ? `let it ${words}` : `make it ${words}`; }
    if (x.thing) { const p = /^be (\S+)(.*)$/.exec(words), t = x.thing.replace(/^(?:all|every|each|any) /, ''); words = p && PAST.has(p[1]) ? `${PAST.get(p[1])} ${t}${p[2]}` : p ? (no ? `let ${t} be ${p[1]}${p[2]}` : `keep ${t} ${p[1]}${p[2]}`) : no ? `let ${t} ${words}` : `see that ${t} ${words}`; }
    const q = squeeze(words, x.cond ?? ''); if (!q || fated(q.words)) continue; const r = { ...rule, do: x.do, act: 'custom', words: q.words, ...more, ...(x.but && { unless: [{ who: x.but }] }) };
    if (!out.some((y) => y.words === q.words)) out.push({ rules: [r], changes: [], left: [...q.left, COUNTED], guesses: [], literal: true, words: q.words }); }
  return out.slice(0, 3);
}
export { does };
