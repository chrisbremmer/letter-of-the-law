// The last readings before the clerk gives up, for clerk.js. Nothing from here is ever sealed without being asked about.
// In order: a jest; the law without a condition that the engine can hold in another way; two orders in one sentence, each read by itself; and
// the player's own words as a habit. lean() says which way a text points, so that nobody who wants more geese is offered fewer.
import { literal, bareOf, doing, fated, isVerb, plural, squeeze, twain, undo } from './literal.js';
import { unframe } from './plain-frame.js';
import { friendIn, jest, ROUNDS } from './jests.js';
import { goal } from './goals.js';
import { ladder } from './penalty.js';
import { plain } from './plain.js';
import { nounsIn } from './offline/nouns.js';
import { open } from './shelf.js';
import { habitOk, validateRule } from './rules.js';
import { BEASTS } from './plain-verbs.js';
import { OBJ } from './words.js';

const law = (l) => { const [short, left] = l.split(' >> '); return { ...open(short), left: left ? [left] : [], guesses: [], read: true, shelved: true }; };
const FINED = new Set(['ban', 'require', 'cap', 'floor', 'ration', 'schedule', 'license']);

// ---- which way it points -------------------------------------------------------------------------------------------------------
const FOR = /\b(?:free|no charge|entitled|gets?|gives?|given|own (?:house|home|room|bed)|in charge|rules?|vote|love|loves|respect\w*|protect\w*|save|hug|kiss|look after|feed|rights?|holy|sacred|always (?:right|open)|never clos\w+|minimum|at least|more|double|deserves?|king|queen|important|equal|nice to|everyone must|must (?:drink|eat|have|keep|own|buy|get)|has to (?:drink|eat|have|keep|own|buy|get)|have to (?:drink|eat|have|keep|own|buy|get)|legal|allowed|steal from|sober|compulsory|mandatory|hooray|long live)\b/i,
  AGAINST = /\b(?:no(?! (?:charge|cost|fee))|ban|banned|stop|kill|arrest|fewer|less|never(?! clos)|out|away|rid|fined?|jail|illegal|forbidden|forbid|not (?!enough)|cannot|cant|dont|mustnt|nobody(?! (?:\w+ ){0,4}(?:sober|hungry|without))|no one(?! (?:\w+ ){0,4}(?:sober|hungry|without))|cancel|end|tax|limit|max\w*|at most|too (?:many|much)|hate|against|exterminate|poison|shoot)\b/i;
/** 1: more of it, or kinder. -1: less. 0: he cannot tell. */
export const lean = (text) => /\b(?:for|at) (?:(?:any(?:thing)?|no) )?(?:under|over|above|below|more than|less than|no more than)\b/i.test(text) ? 0 : +FOR.test(text) - +AGAINST.test(text);
/** Is this rule for the thing, or against it? */
function side(r) {
  const cruel = ['kill', 'evict', 'dismiss', 'raise', 'export', 'steal', 'insult'].includes(r.act);
  if (r.do === 'subsidise') return 1; if (r.do === 'bounty') return BEASTS.has([].concat(r.obj ?? [])[0]) && ['surrender', 'kill', 'catch'].includes(r.act) ? -1 : 1;
  if (r.do === 'require' || r.do === 'floor') return cruel ? -1 : 1; if (r.do === 'cap' && ['sell', 'rent'].includes(r.act) && r.amt?.unit !== 'item') return 1; return cruel ? 1 : -1;
}
/** Would this offer turn the text round? Only for a law on the very thing that was typed. */
const ALLOWS = /\b(?:may|can(?! (?:we|you|i)\b)|(?:is|are) (?:now )?(?:allowed|permitted|free) to)\b/i, BARS = /\b(?:no|not|nobody|none|never|only|nor|neither|noone|nowhere|ban|stop|forbid|fined?|cannot|cant|can't|unless|except|until|must|has to|have to|more than|less than|fewer than|up to|max\w*|at most|limit\w*|after|before)\b/i, LETS = /\b(?:do not|don'?t|never|not) let\b|^let \w/i;
/** Two ways to go astray whatever the thing is: a ban where the text only allows, and houses let where it says "dont let him". */
export const astray = (c, text) => { if (/\btax/i.test(text) && (c.lost ?? c.left ?? []).some((x) => /named no deed/.test(x)) && !(c.rules ?? []).some((r) => r.do === 'tax')) return true;
  if (!c.changes?.length && !/without\b.*\blicen[cs]e/i.test(text) && ALLOWS.test(text) && !BARS.test(text) && (c.rules ?? []).some((r) => FINED.has(r.do) && r.do !== 'require' && r.do !== 'floor')) return true;
  return LETS.test(text) && !/hous|home|room|rent/i.test(text) && (c.rules ?? []).some((r) => r.act === 'rent'); };
export const against = (c, text, keys) => { if (astray(c, text)) return true; const l = lean(text); return l !== 0 && !c.changes?.length && (c.rules ?? []).some((r) => [].concat(r.obj ?? []).some((o) => o !== 'coin' && keys.includes(o)) && side(r) === -l); };

// ---- reading a part ----------------------------------------------------------------------------------------------------------------
const WORDY = (r) => r.act === 'custom';
/** The first reading the grammar has of it, or null. */
const reading = (text, book) => { const sure = (t) => (plain(t, { book })?.options ?? []).find((c) => c.rules.length && !(c.rules.some(WORDY) && c.guess)), inner = unframe(text), r = sure(text) ?? (inner === text ? null : sure(inner));
  if (r) return r; const [t, left] = reworded(text); if (t === text) return null;
  const q = plain(t, { book })?.options?.find((c) => c.rules.length && !(c.rules.some(WORDY) && c.guess)); return q ? { ...q, left: [...q.left, ...left] } : null; };
const hoursOf = (book) => (tail, no) => { const o = plain(`${no ? 'nobody may' : 'everyone must'} whistle ${tail}`, { book })?.options ?? [], r = o.length === 1 && o[0].rules.length === 1 && o[0].rules[0];
  if (!r || r.words !== 'whistle' || r.do !== (no ? 'ban' : 'require') || !(r.when || r.amt || r.pen || r.unless || r.weeks || r.at)) return null; const { do: d, act, words, ...rest } = r; return rest; };

// ---- conditions the engine can hold, in the player's words ----------------------------------------------------------------------------
const NUM = 'one two three four five six seven eight nine ten eleven twelve'.split(' '), count = (s) => +s || NUM.indexOf(s) + 1 || (s === 'a' || s === 'an' ? 1 : /^(?:a )?hundred$/.test(s) ? 100 : 0);
const N = `(\\d+|${NUM.join('|')}|a hundred)`, MORE = '(more than|over|above|less than|fewer than|under|below|at least)', op = (s) => (/more|over|above|least/.test(s) ? 'gt' : 'lt'), COINS = '(?: (?:coins?|shillings?|bob|quid|pounds?))';
const one = (s) => nounsIn(s).find((n) => n.key && !['town', 'coin'].includes(n.key))?.key;
/** [cue, what it makes of it: { if } or { unless }, a note]. */
const CONDITIONS = [
  [new RegExp(`\\b(?:if|when|whenever|while|as long as|once|where) (?:there (?:are|is)|we have|the town has|there's) ${MORE} ${N} ([a-z ]+?)(?: (?:in town|in the town|left|about|around|alive))?(?=,| then|$| (?:pay|the|every|nobody|no|every|give|tax))`, 'i'), (m) => { const obj = one(m[3]); return obj && { if: [{ k: 'stock', obj, op: op(m[1]), n: count(m[2].toLowerCase()) }] }; }],
  [/\b(?:if|when|whenever|while|as long as) (?:the )?([a-z]+) (?:runs? (?:out|short|low)|is (?:short|scarce|running out|low|in short supply)|has run out)\b/i, (m) => { const obj = one(m[1]); return obj && { if: [{ k: 'stock', obj, op: 'lt', n: 20 }], note: `Short is not a figure. I have put fewer than 20.` }; }],
  [/\b(?:if|when|while|whilst|as long as|until) (?:the )?(?:people|anyone|anybody|someone|somebody|folk|we|they|children|the poor|the town)(?: in (?:the )?town)? (?:are|is|go|goes) (?:still )?(?:hungry|starving|without food)\b/i, () => ({ if: [{ k: 'stock', obj: 'bread', op: 'lt', n: 50 }], note: 'I cannot count the hungry. I can count loaves. I have put fewer than 50.' })],
  [new RegExp(`\\b(unless|except if|if) (?:they|you|he|she) (?:have|has|own|owns|has got|have got|earn|earns) ${MORE} ${N}${COINS}`, 'i'), (m) => ({ [/^if/i.test(m[1]) ? 'if' : 'un']: [{ k: 'wealth', op: op(m[2]), n: count(m[3].toLowerCase()) }] })],
  [/\b(unless|except if|if) (?:they|you|he|she) (?:already )?(?:have|has|own|owns|keep|keeps) (?:a|an|any|at least one) ([a-z]+)\b/i, (m) => { const obj = one(m[2]); return obj && { [/^if/i.test(m[1]) ? 'if' : 'un']: [{ k: 'owns', obj }] }; }],
  [new RegExp(`,? (?:but |and )?(?:exempt(?:ing)?|except(?: for)?|excluding|not|after|leave out) the first ${N}(?: (?:is|are) (?:free|exempt))?`, 'i'), (m, t) => { const obj = one(t); return obj && { if: [{ k: 'owns', obj, op: 'gt', n: count(m[1].toLowerCase()) }], note: 'I count all of them, once there are more than that.' }; }],
];
/** "When there are more than 100 rats pay 3 coins per rat, otherwise 1 coin": the rest of it, and the condition put back. */
function conditioned(text, book) {
  for (const [cue, make] of CONDITIONS) { const m = cue.exec(text); if (!m) continue; const c = make(m, text); if (!c) continue; let rest = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.replace(/^[\s,]*(?:then)?[\s,]*|[\s,]+$/g, '').replace(/\s+/g, ' ').replace(/ ,/g, ',');
    const other = /[,.;]? ?(?:otherwise|or else|if not|else),? (?:pay )?(\d+|a|one|two|three|four|five|six|ten)(?: (?:coins?|shillings?))?$/i.exec(rest); if (other) rest = rest.slice(0, other.index);
    const r = reading(rest, book); if (!r || r.rules.length !== 1 || r.rules[0].if || (c.un && !FINED.has(r.rules[0].do) && r.rules[0].do !== 'tax')) continue; const q = r.rules[0], one1 = { ...q, ...(c.if ? { if: c.if } : { unless: [...(q.unless ?? []), { if: c.un }] }) };
    const rules = [one1, ...(other && q.amt ? [{ ...q, if: [{ ...c.if[0], op: c.if[0].op === 'gt' ? 'lte' : 'gte' }], amt: { ...q.amt, n: count(other[1].toLowerCase()) } }] : [])]; if (rules.some((x) => validateRule(x).length)) continue;
    return [{ rules, changes: [], left: [...r.left], guesses: [...r.guesses, ...(c.note ? [c.note] : [])], read: true }]; }
  return [];
}

/** "Unless they are ill or older than 65": the half the town can see, and the other half named. */
function either(text, book) {
  const m = /^(.+?),? (unless|except if|except when|if|when) (they|you|he|she|people|someone)(?: are| is|'re|’re|re) ([^,]+?),? or (?:(?:they|you|he|she|people|someone)(?: are| is|'re|’re|re) )?([^,]+)$/i.exec(text); if (!m) return [];
  for (const [x, y] of [[m[5], m[4]], [m[4], m[5]]]) for (const by of [' are', '']) { const r = reading(`${m[1]} ${m[2]} ${m[3]}${by} ${x}`, book);
    if (r && !r.left.length && r.rules.some((q) => q.unless || q.if || q.is || q.un)) return [{ rules: r.rules, changes: [], left: [`I have left out “${y}”.`], guesses: r.guesses, read: true }]; }
  return [];
}

// ---- two orders in one sentence ------------------------------------------------------------------------------------------------------
const SPLIT = /\s*(?:[,;.]\s*(?:and|but|then|also|plus)?|\s(?:and|but|then|plus|while)(?: also)?)\s+/gi;
/** "Nor anyone buying for them", "and spit in the street": the second clause shares the verb, or the ban, of the first. It never becomes an order. */
function shared(a, b0, how, x) {
  const m = /^(.+?) (?:(?:must|may|can|shall|should|will|do|does) not|cannot|can't|won't|don't|mustn't|cant|dont|may never|must never) (?:be )?(\S+)/i.exec(a) ?? /^(nobody|no ?one|no \w+) (?:may|can|must|shall|should|will) (\S+)/i.exec(a);
  const no = /^(?:nobody|no\b)/i.test(m?.[1] ?? 'nobody') ? 'nobody may' : `${m[1]} may not`, ban = x.rules.length > 0 && x.rules.every((r) => r.do === 'ban'), nor = /^(?:nor|neither|or)\b/i.test(b0) || /nor$/i.test(how.trim()), b = b0.replace(/^(?:nor|neither|or) /i, '');
  // "no gambling except on Fridays, and never with children"
  const deed = /^(?:no|ban|stop) (\w+ing)\b/i.exec(a)?.[1] ?? (m && m[2]), never = /^(?:never|not) ((?:with|in|on|at|near|after|before|for|to|from|during) .+)$/i.exec(b0); if (ban && never && deed) return /ing$/i.test(deed) ? `no ${deed} ${never[1]}` : `${no} ${deed} ${never[1]}`;
  const none = /^none (?:for|to) (?:the |any )?([a-z ]+)$/i.exec(b0), thing = none && OBJ[[].concat(x.rules[0]?.obj ?? [])[0]]; if (thing) return `${none[1]} may not buy ${thing.many ?? thing.one}`;
  if (!ban && !nor) return null; if (/^(?:no|ban|stop) \w+ing\b/i.test(a) && /^\w+ing\b/i.test(b)) return `no ${b}`; if (isVerb(b.split(' ')[0].toLowerCase())) return /[.;]|but|then/i.test(how) || /\b(?:must|has to|have to|should|shall)\b/i.test(b) ? null : `${no} ${b}`;
  return nor && m && !/\b(?:must|may|can|shall|should|is|are)\b/i.test(b) ? `${no} ${m[2]} ${b}` : null;
}
/** "No whispering, no shouting, no singing": as many laws as he has said no. */
function row(text, book) {
  const l = text.split(/\s*(?:[,;.]\s*(?:and )?|\sand\s)(?=no |ban )/i).map((t) => t.trim()).filter(Boolean); if (l.length < 2 || l.length > 4 || !l.every((t) => /^(?:no|ban) \w/i.test(t))) return [];
  const o = l.map((t) => reading(t, book) ?? literal(t, hoursOf(book))[0]); if (o.some((x) => !x || x.rules.length !== 1)) return [];
  return [{ rules: o.map((x) => x.rules[0]), changes: [], left: o.flatMap((x) => x.left.filter((y) => !/^I count who/.test(y))), guesses: o.flatMap((x) => x.guesses), read: true, both: true }];
}
/** "Sailors may not drink, may not fight and must be gone by midnight": one who, and an order for every "may not" and "must". */
function chain(text, book) {
  const l = text.split(/(?:,? (?:and|but)|,) (?=(?:may not|must not|must|shall not|shall|cannot|can not|has to|have to) )/i);
  const who = /^((?!no ?one|nobody|no )[a-z][a-z ]*?) (?:may not|must not|must|shall not|shall|cannot|can not|has to|have to) /i.exec(l[0])?.[1];
  if (l.length < 3 || l.length > 4 || !who) return [];
  const o = l.map((t, i) => (i ? `${who} ${t}` : t)).map((t) => reading(t, book) ?? literal(t, hoursOf(book))[0]);
  if (o.some((x) => !x || x.rules.length !== 1)) return [];
  return [{ rules: o.map((x) => x.rules[0]), changes: [], left: [...new Set(o.flatMap((x) => x.left))],
    guesses: [...new Set(o.flatMap((x) => x.guesses))], read: true, both: true }];
}
function halves(text, book) {
  // what nobody has to do is no law: "the ill do not have to work, but must stay at home"
  const eased = /^(.+?) (?:(?:do|does)(?: not|n't|nt) (?:have|need) to|need not) ([^,.;]+)[,.;]? (?:but|and) (?:they )?((?:must|have to|has to|should|may not|cannot) .+)$/i.exec(text), rest1 = eased && `${eased[1]} ${eased[3]}`;
  if (eased) { const x = reading(rest1, book), l = x && !x.left.length ? x : literal(rest1, hoursOf(book))[0]; return l ? [{ ...l, left: [...l.left, `Nobody has to ${eased[2]} as it is.`], read: true, both: true, rest: rest1 }] : []; }
  const all = [row, chain].map((f) => f(text, book)).find((x) => x.length); if (all) return all;
  const out = []; for (const m of text.matchAll(SPLIT)) { const a = text.slice(0, m.index).trim(), b0 = text.slice(m.index + m[0].length).trim(); if (a.split(' ').length < 2 || b0.split(' ').length < 2) continue;
    // "no one goes hungry. If you have extra food give it away": the aim gets a law that serves it
    const aim = goal(a), l0 = aim?.laws[0], own = !aim && literal(a, hoursOf(book))[0];
    let x = aim ? l0[0] !== '@' && law(l0) : reading(a, book); const lone = !x && own && !own.may && !own.left.some((t) => /leaves out “(?!if |when )/.test(t)); if (lone) x = own;
    if (!x || x.rules.some((r) => WORDY(r) && x.guess)) continue; const head = /^(.+?) (?:must|may|can|shall|should|have to|has to|cannot|will|pay|pays)\b/i.exec(a)?.[1];
    // "and give the money to the bakers": the same tax, paid to them
    const to = x.rules.length === 1 && x.rules[0].do === 'tax' && !x.rules[0].to && /\b(?:money|proceeds|it|takings|rest|coins|income)\b.*\b(?:to|for|on|among|with) (.+)$/i.exec(b0), key = to && nounsIn(to[1]).find((n) => /^(?:baker|fisher|farmer|tavernkeeper|weaver|smith|woodcutter|landlord|labourer|docker|sailor|guard|worker|tenant|poor|rich|elder|child|widow|unemployed)$/.test(n.key))?.key;
    if (key) { const r = { ...x.rules[0], to: [key] }; if (!validateRule(r).length) { out.push({ ...x, rules: [r], guesses: [...x.guesses], read: true, both: true }); continue; } }
    const same = shared(a, b0, m[0], x), tries = same ? [same] : [b0, head && `${head} ${b0}`, head && !/^no/i.test(head) && `${head} must ${b0}`].filter(Boolean);
    let y = null; for (const t of tries) { y = reading(t, book); if (y) break; }
    if (!y) { const l = literal(tries[0], hoursOf(book))[0]; if (l && !l.left.some((s) => /leaves out/.test(s))) y = l; }
    // after a ban, only what says so is an order
    if (y?.rules.some((r) => r.do === 'require') && x.rules.every((r) => r.do === 'ban') && !/[.;]|but|then/i.test(m[0]) && !/\b(?:must|has to|have to|needs? to|should|shall|every\w*|all|instead|only)\b/i.test(b0)) y = null;
    const alone = { ...x, left: [...x.left, `I have left out “${b0.replace(/[\s.,;!]+$/, '')}”.`], read: true, both: Boolean(y) }; if (!y) { if (x.rules.length && !x.rules.some(WORDY)) out.push(alone); continue; }
    // two lines of his own words are two habits, and no nearer than one
    if (lone && y.rules.some(WORDY)) continue;
    if (x.rules.length + y.rules.length <= 4) out.push({ rules: [...x.rules, ...y.rules], changes: [...x.changes, ...(y.changes ?? [])].slice(0, 2), left: [...x.left, ...y.left], guesses: [...x.guesses, ...y.guesses], read: true, both: true }, ...(x.rules.length ? [alone] : [])); }
  return out.some((c) => c.both) ? out.filter((c) => c.both).slice(0, 2) : out.slice(0, 1);
}
/** "... or no rent", "or the tenant pays no rent until it is fixed": what the landlord loses is a second law, on him. */
function rentless(text, book) {
  const m = /^(.+?)[,.]? (?:or|or else|otherwise|if not,?)(?: then)? (?:(?:the |their |his |your |a )?(?:tenants?|people|you|they) )?(?:(?:pays?|owes?|needs? to pay|has to pay|have to pay|gets?|must pay) )?(?:no|zero) rent\b ?((?:until|till|while|for|that) .+)?$/i.exec(bareOf(text)); if (!m) return [];
  const own = literal(m[1], hoursOf(book))[0], town = reading(m[1], book), first = own && !own.left.some((x) => /leaves out/.test(x)) ? own : town; if (!first || first.rules.length !== 1) return [];
  const deed = /\b(fix|repair|mend|clean|paint|heat|replace)\w* (?:a |an |the |any |their |every )?(?:\w+ing )?(\w+)/i.exec(m[1]), it = deed && `the ${deed[2]}`, done = deed && { fix: 'fixed', repair: 'repaired', mend: 'mended', clean: 'clean', paint: 'painted', heat: 'warm', replace: 'replaced' }[deed[1].toLowerCase()];
  const till = m[2]?.replace(/\bit\b/, it || 'it') ?? (deed ? `until ${it} is ${done}` : ''), q = squeeze(`charge rent ${till}`.trim()); if (!q) return [];
  const rent = { do: 'ban', act: 'custom', words: q.words, who: ['landlord'] }, tail = 'I count who does it. It changes nothing else.';
  return [{ rules: [first.rules[0], rent], changes: [], left: [...first.left.filter((x) => x !== tail), ...q.left, tail], guesses: [], read: true, both: true, rest: m[1] },
    ...(town && !town.rules.some(WORDY) && own ? [{ rules: [town.rules[0], rent], changes: [], left: [...town.left, tail], guesses: [], read: true, both: true, rest: m[1] }] : [])];
}

// ---- in other words ------------------------------------------------------------------------------------------------------------------
const AGAIN = [
  [/^effective (?:on |from |next |this )?\w+day,? /i, ''], [/^(?:all |every |any )?(\w+) (?:requires?|needs?|must have) an? (?:permit|licen[cs]e|pass)$/i, 'nobody may keep $1 without a licence'],
  [/^(?:a |an )?(?:bonus|reward|prize|award) of (.+?) (?:for|to) (?:the )?(?:most|best) (?:\w+ )?(\w+)$/i, 'pay every $2 $1'], [/^late payment of (\w+)/i, 'paying $1 late'],
  [/^(?:one warning,? (?:and )?then )?(?:a |an )?fine of (.+?),? for (?:any ?one|any ?body|people|every ?one|those) (?!who)(.+)$/i, 'anyone who is $2 pays $1'],
  [/^(\w+ing\b.*?) (?:will |shall )?(?:incurs?|carr(?:y|ies)|attracts?|results? in|leads? to|means) (?:a |an )?(?:charge|fine|penalty|fee) of (.+)$/i, 'anyone caught $1 pays $2'],
  [/^(.+?) costs? nothing$/i, 'free $1'],
  [/^(\w+) sold (.+?) (?:is|are|shall be|will be) taxed (?:at )?(.+)$/i, 'tax selling $1 $3 $2'], [/^(.+?) (?:is|are|shall be|will be) taxed (?:at )?(.+)$/i, 'tax $1 $2'],
  [/ at any (?:time|hour)(?: of (?:the )?(?:day|night))?(?: (?:or|and) night)?| (?:day or night|day and night|24\/7|around the clock)/gi, ' '],
  [/\btax (\w+) at (?=\d|a |one |two )/gi, 'tax $1 '], [/\b(shillings?|coins?|pence) (?:each|apiece|a head|per head)$/i, '$1'],
  [/^(\w+ing)\b(.*?) (?:costs?|is|will cost|shall cost) (?=(?:a |an |\d|one |two |three |five |ten |half )(?:\w+ )?(?:shillings?|coins?|pence|penny|bob|quid|sixpence|fine)\b)/i, 'anyone caught $1$2 pays '],
  [/\bexports? of\b/gi, 'exporting'], [/\bimports? of\b/gi, 'importing'], [/\b(?:the )?sales? of\b/gi, 'selling'], [/\b(?:the )?theft of\b/gi, 'stealing'], [/\b(?:the )?([a-z]+ing) of (?=[a-z])/gi, '$1 '],
  [/\b(?:in (?:the )?(?:winter|summer|spring|autumn)|throughout (?:the )?\w+)\b/gi, ''], [/,? (?:but not|even if|even when|not counting|not including|including (?:those|the ones|any|anyone|people|every\w*)) .+$/gi, ''], [/\b(?:goose|duck|hens?|chicken)['’]?s? eggs?\b/gi, 'eggs'], [/\b(?:half|twice) there\b/gi, 'half their'], [/\b(per|a|every) (?:mug|tankard|cup|jug)\b/gi, 'per pint'],
];
/** The same again with a word or two of the town's: [reading]. A season is left out, and he says so. */
function again(text, book) {
  if (reworded(text)[0] === text) return []; const r = reading(text, book); return r ? [{ ...r, read: true }] : [];
}
function reworded(text) {
  let t = text; const left = []; for (const [cue, to] of AGAIN) t = t.replace(cue, (all, ...g) => { if (to === '') left.push(`I have left out “${all.replace(/^[\s,]+/, '').trim()}”.`); return to.replace(/\$(\d)/g, (x, n) => g[n - 1] ?? ''); });
  t = t.replace(/\s+/g, ' ').trim(); return [t, left];
}
/** "or lose a week's rent": he knows what that is today. */
function forfeit(text, facts, book) {
  const m = /,? (?:or|or else) (?:they )?(?:lose|forfeit|pay|give up) (a|one|two|three|\d+) weeks?['’]?s? (rent|wages?|pay)\b/i.exec(text), six = m && (/rent/i.test(m[2]) ? facts?.rent?.now : (facts?.wage ?? 0) * 7); if (!m || !(six > 0)) return [];
  const r = reading(text.replace(m[0], ''), book); if (!r) return []; const n = Math.max(1, Math.round(six * count(m[1].toLowerCase()) / 2)); return [{ ...r, rules: r.rules.map((x) => (FINED.has(x.do) ? { ...x, pen: { kind: 'fine', n: Math.min(999, n) } } : x)), guesses: [...r.guesses, `I have worked out the fine as it stands today: ${n} shillings.`], read: true }];
}
/** "One pint of ale for every rat handed in", "a free pint for everyone who catches a rat": the reward for it, paid in goods. */
const KIND = new RegExp(`^(?:the town (?:will |shall |must )?(?:gives?|pays?|hands? out) |(?:i|we) (?:will )?(?:give|pay) |give |pay )?(?:out )?${N.replace(')', '|an?)')}? ?(?:free |whole |full )?`
  + '([a-z]+(?: of [a-z]+)?),? (?:for|to|in return for) (.+)$', 'i');
export function inKind(text, book) {
  const steps = ladder(text, { book }), deed = steps?.deed && plain(`nobody may ${steps.deed.replace(/^(?:no|nobody may|do not|don't) /, '').replace(/^\w+/, (w) => doing(w) ?? w)}`, { book })?.options;
  if (deed?.length === 1 && deed[0].rules.length === 1 && deed[0].rules[0].do === 'ban') { const rules = [{ ...deed[0].rules[0], pen: steps.pen }]; if (!validateRule(rules[0]).length) return { ...deed[0], rules, left: [...deed[0].left, ...steps.left], guesses: [...deed[0].guesses, ...steps.notes], read: true, steps: true }; }
  const m = KIND.exec(bareOf(text)); if (!m || /\b(?:coins?|shillings?|pence|sixpences?|penny|bob|quid|tax|fine|licen[cs]e|day|week|percent)\b/.test(m[2])) return null;
  const good = PAID_IN[m[2]] ?? nounsIn(m[2]).at(-1)?.key; if (!OBJ[good]?.goods || BEASTS.has(good)) return null;
  const to = m[3].replace(/^(?:every ?one|any ?one|every ?body|any ?body|whoever|people|those|the person|each person)(?: who| that)? /, 'anyone who ');
  const n = m[1] ? count(m[1].toLowerCase()) : 1, tries = to === m[3] ? [`one shilling for ${to}`] : [`one shilling to ${to}`, `the town pays ${to} one shilling`, `${to} gets one shilling`],
    r = tries.map((t) => plain(t, { book })?.options ?? []).find((l) => l.length === 1 && !l[0].soft && !l[0].guess)?.[0];
  if (!r || !n || r.rules.length !== 1 || r.rules[0].do !== 'bounty' || r.rules[0].act === 'custom') return null;
  const rules = [{ ...r.rules[0], amt: { n, unit: 'item', good } }]; return validateRule(rules[0]).length ? null : { ...r, rules, read: true };
}
const PAID_IN = { pint: 'ale', pints: 'ale', beer: 'ale', loaf: 'bread', loaves: 'bread', drink: 'ale', meal: 'food', meals: 'food' };
/** "Dont let the baker overcharge": what he sells, at a figure. */
const SELLS = { baker: 'bread', fisher: 'fish', tavernkeeper: 'ale', landlord: 'house', weaver: 'cloth', farmer: 'grain', woodcutter: 'wood', smith: 'buckets' };
function dear(text) {
  if (!/\b(?:over ?charg\w*|rip(?:ping|ped|s)? (?:\w+ )?off|rip-?off|charg\w+ too much|too (?:dear|expensive|pricey)|price goug\w*|gouge|swindle\w*)\b/i.test(text)) return []; const l = nounsIn(text).map((n) => n.key), who = l.find((k) => SELLS[k]), obj = who ? SELLS[who] : l.find((k) => Object.values(SELLS).includes(k)); if (!obj) return [];
  return [obj === 'house' ? 'cap rent house amt=9c >> Too much is not a figure. I have put nine shillings.' : `cap sell ${obj} amt=${obj === 'bread' || obj === 'ale' || obj === 'fish' ? 1 : 3}c${who ? ` who=${who}` : ''} >> Too much is not a figure. I have put one.`, ...(obj === 'house' ? [] : [`subsidise buy ${obj} amt=50% >> The price stays where it is. The town pays half.`])].map(law);
}
/** "Sell the fish cheap to the poor": the price he can hold, or the half that the town can pay. */
function cheap(text) {
  if (!/\b(?:cheap(?:er|ly)?|affordable|low(?:er)? price|for less|fair price)\b/i.test(text)) return []; const l = nounsIn(text).map((n) => n.key), obj = l.find((k) => Object.values(SELLS).includes(k) && k !== 'house') ?? SELLS[l.find((k) => SELLS[k] && k !== 'landlord')], poor = /\b(?:poor|needy|beggars?)\b/i.test(text); if (!obj) return [];
  return [`cap sell ${obj} amt=75%@now >> Cheap is not a figure. I have put three quarters of today’s price.${poor ? ' It holds for everybody, and not only for the poor.' : ''}`, ...(poor ? [`subsidise buy ${obj} who=poor amt=50% >> The price stays where it is. The town pays half of it for the poor.`] : [])].map(law);
}
/** "Everyone gets one day off a week": a day has to have a name. */
const rested = (text) => (/\b(?:one|a|1) (?:rest day|free day|day (?:off|of rest|without work))\b(?=.*\b(?:week|weekly)\b|$)/i.test(text) && !/\b(?:mon|tues|wednes|thurs|fri|satur|sun)day/i.test(text) ? [law('ban work d=sun >> You did not say which day. I have put Sunday, for everybody.')] : []);
/** "Tax breathing", "pay anyone who dances 2 coins", "a shilling for telling a joke": the town's coin on a deed that is not the town's. */
const SUM = '(?:(\\d+|an?|one|two|three|four|five|ten) (?:coins?|shillings?|bob|quid|pounds?))', DEED = [
  [new RegExp(`^(?:a |put a )?tax (?:of ${SUM} )?(?:on )?(?:people (?:for|who are) |anyone |everyone |for )?(\\w+ing\\b.*?)(?: (?:at )?${SUM}(?: each time)?)?$`), 'tax', (m) => [doing(m[2]), m[1] ?? m[3]]],
  [new RegExp(`^(?:pay|give|reward) (?:every ?one|any ?one|every ?body|any ?body|people|those|whoever)(?: ${SUM})? (?:who|that|for|to) (.+?)(?: (?:with )?${SUM})?$`), 'bounty', (m) => [doing(m[2]) ?? plural(m[2]), m[1] ?? m[3]]],
  [new RegExp(`^(?:the town (?:pays|gives|will pay) |pay |give )?${SUM} (?:for |to )(?:every ?one who |any ?one who |any ?body who |every ?body who |people who |whoever |every time (?:you|someone) )?(.+)$`), 'bounty', (m) => [doing(m[2]) ?? plural(m[2]), m[1]]],
  [new RegExp(`^(.+?) who (.+?) (?:gets?|receives?|earns?|wins?|(?:is|are) (?:paid|given)) (?:a (?:bonus|reward) of |an extra )?${SUM}$`), 'bounty', (m) => [plural(m[2]), m[3]]],
];
function deeds(text) {
  const s = bareOf(text); for (const [cue, how, make] of DEED) { const m = cue.exec(s); if (!m) continue; const [w, n] = make(m), q = w && w.split(' ').length > (cue === DEED[2][0] && !/ing\b|\bwho/.test(s) ? 1 : 0) && squeeze(w); if (!q || fated(q.words) || !(isVerb(q.words.split(' ')[0]) || / who /.test(s))) continue;
    const r = { do: how, act: 'custom', words: q.words, amt: { n: n ? count(n) || 1 : 1, unit: 'coin' } }; if (validateRule(r).length) continue; return [{ rules: [r], changes: [], left: [...q.left, ...(n ? [] : ['You gave no figure. I have put one shilling.']), 'I count who does it. I believe what I see.'], guesses: [], read: true }]; }
  return [];
}
/** "May buy at most two", "can enter only the millers": a limit, and no permission. */
const LIMIT = /\b(?:at most|only|no more than|not more than|up to|a maximum|max|until|unless|except)\b/i;
const CALLED = (n) => `I have looked for ${n} in the register. A law is for everybody or for nobody.`;

/**
 * What he can make of a text that nobody else could read: { say, list, first }, or null. first: it is a jest, and goes before every other
 * reading. list: proposals for clerk.js, the likeliest first.
 */
export function guess(text, { book = [], facts = null } = {}) {
  const near = [], [alt] = reworded(text), other = alt === text ? [] : literal(alt, hoursOf(book)), own1 = literal(text, hoursOf(book)), words = (other.some((x) => x.rules[0].pen) ? [...other, ...own1] : [...own1, ...other]).filter((x, i, l) => l.findIndex((y) => y.words === x.words) === i).slice(0, 3).map((x) => ({ ...x, read: true })), friend = friendIn(text), fun = jest(text);
  if (friend) {
    const all = friend.all, own = /['’]s$/.test(text.slice(text.indexOf(all), text.indexOf(all) + all.length + 2).trim()), at = text.indexOf(all), before = text.slice(0, at).trim(), lead = /^(?:please|and|also|from now on|the law:?)?$/i.test(before);
    // the same for everybody: "Tom is not allowed to sing" is a law that anybody can keep
    const wide = lead && !own ? text.replace(friend.sort ? new RegExp(`(?:every ?one|any ?one|people|all \\w+|any \\w+|\\w+)? ?(?:who is )?${all}`, 'i') : all, 'everyone ').replace(/\s+/g, ' ').replace(/\b(?:his|her) (?=\w)/g, 'their ') : friend.sort ? text.replace(new RegExp(` ?(?:who (?:is|are) )?${all}`, 'i'), '') : null;
    const door = wide && /\b(?:is|are) (?:banned|barred|forbidden|kicked out|exiled|not allowed|not permitted|not welcome) (?:from|of|in|into|at|near) (?!\w+ing\b)/i, inside = door && door.test(wide) ? wide.replace(door, 'may not enter ') : wide;
    const note = `It covers everybody, and not only ${friend.name.replace(/^your /, 'your ')}.`, r = wide && reading(inside, book), more = wide ? literal(wide, hoursOf(book)) : [];
    const crown = /^(.+?) is (?:the |our )?(?:king|queen|boss|god|mayor|emperor|best)\b.*?\b(?:and|so) (.+)$/i.exec(text); if (crown) near.push(...literal(crown[2].replace(/\b(?:him|her|them)\b/i, friend.name), hoursOf(book)));
    for (const x of crown ? [] : [...(r ? [r] : []), ...more]) near.push({ ...x, left: [note, ...x.left], read: true });
    // the tavern keeper can be told what a register cannot: "let Dave into the tavern"
    const shutOut = door && door.exec(wide), inn = shutOut && lead && !own && !friend.sort && /^(?:the |a |any |all )?[a-z]+/i.exec(wide.slice(shutOut.index + shutOut[0].length))?.[0], barred = inn && `let ${friend.name} into ${inn}`;
    if (barred && habitOk(barred)) near.unshift({ rules: [{ do: 'ban', act: 'custom', words: barred }], changes: [], left: ['It binds whoever keeps the door. I count who lets him in.'], read: true });
    const drink = /\b(?:round|drinks?|pints?|beers?|bar|tab|bill)\b/i.test(text) ? ROUNDS.map(law) : [];
    return { say: fun && /owe|owing|back/i.test(text) ? fun.say : crown ? 'I can change what an office does. I cannot change who sits in it.' : CALLED(friend.name[0].toUpperCase() === friend.name[0] ? friend.name : `“${friend.name.replace(/^your /, 'my ')}”`),
      list: [...(friend.sort || !lead ? words : []), ...near.map((x) => ({ ...x, read: true })), ...(fun?.laws ?? []).map(law), ...drink, ...(friend.sort || !lead ? [] : words.filter((w) => !/^see that|^let | if an? [\w-]+$/.test(w.words)))], first: true, fun: true, friend: true };
  }
  // "anyone who owns a rat must also own a cat": the condition is his, and the order may be one of the town's own
  for (const w of words) if (!w.deed && !w.may && w.rules[0].if && !w.rules[0].unless) { const r = reading(`${w.rules[0].do === 'ban' ? 'nobody may' : 'everyone must'} ${w.words}`, book); if (r?.rules.length === 1 && !WORDY(r.rules[0]) && !r.rules[0].if) near.push({ ...r, rules: [{ ...r.rules[0], if: w.rules[0].if }], read: true }); }
  // "anyone who owns more than one house must give one away": the deed may be one of the town's own, but what is to be done about it comes first
  const late = []; for (const w of words) if (w.deed) { const r = reading(`nobody may ${w.words}`, book); if (r && !r.rules.some(WORDY)) (words.some((y) => !y.deed) ? late : near).push({ ...r, left: [...r.left, 'It forbids it. What you would have them do about it is not in it.'], read: true }); }
  near.push(...[inKind(text, book)].filter(Boolean), ...dear(text), ...cheap(text), ...rested(text));
  const rent = rentless(text, book); near.push(...rent, ...forfeit(text, facts, book), ...either(text, book), ...conditioned(text, book), ...again(text, book), ...(rent.length ? [] : halves(text, book))); if (!near.length) near.push(...deeds(text));
  // an order too long for one line, in two that share the deed
  // an order in two halves is two orders; a ban in two halves would forbid far more
  const long = words[0];
  if (long && !long.may && long.rules[0].do !== 'ban' && long.left.some((x) => /leaves out/.test(x))) { const two = twain(long.said); if (two) words.unshift({ ...long, rules: two.map((w) => ({ ...long.rules[0], words: w })), left: long.left.filter((x) => !/leaves out/.test(x)), both: true, words: two.join(' ') }); }
  if (!near.length) near.push(...late);
  if (fun) {
    const everyone = fun.everyone ? literal(text.replace(/\b(?:i|me|myself|the (?:magistrate|mayor))\b/i, 'everyone')) : [];
    // his own words, when they are whole, are never left off for the sake of the joke
    const whole = words.filter((w) => !w.left.some((x) => /leaves out/.test(x))).slice(0, 1), jokes = fun.laws.map(law), rest = words.filter((w) => !whole.includes(w));
    return { say: fun.say, list: [...near, ...everyone.map((x) => ({ ...x, read: true })), ...(fun.words ? words : []), ...jokes.slice(0, 1), ...(fun.words ? [] : whole), ...jokes.slice(1), ...(fun.words ? [] : rest)], first: near.length === 0, near: near.length, fun: near.length === 0, topic: fun.topic };
  }
  return near.length || words.length ? { say: words[0]?.may && !near.length && !LIMIT.test(text) ? 'No law in the book forbids that, so it is allowed already. I can go further than that.' : '', list: [...near, ...words.map((x) => (LIMIT.test(text) ? { ...x, may: false } : x))], near: near.length, first: false } : null;
}
export { bareOf, fated };
