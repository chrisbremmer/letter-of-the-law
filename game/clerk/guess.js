// The last readings before the clerk gives up, for clerk.js. Nothing from here is ever sealed without being asked about.
// In order: a jest; the law without a condition that the engine can hold in another way; two orders in one sentence, each read by itself; and
// the player's own words as a habit. lean() says which way a text points, so that nobody who wants more geese is offered fewer.
import { literal, bareOf, fated } from './literal.js';
import { friendIn, jest, ROUNDS } from './jests.js';
import { plain } from './plain.js';
import { nounsIn } from './offline/nouns.js';
import { open } from './shelf.js';
import { validateRule } from './rules.js';
import { BEASTS } from './plain-verbs.js';

const law = (l) => { const [short, left] = l.split(' >> '); return { ...open(short), left: left ? [left] : [], guesses: [], read: true }; };
const FINED = new Set(['ban', 'require', 'cap', 'floor', 'ration', 'schedule', 'license']);

// ---- which way it points -------------------------------------------------------------------------------------------------------
const FOR = /\b(?:free|gets?|gives?|given|own (?:house|home|room|bed)|in charge|rules?|vote|love|loves|respect\w*|protect\w*|save|hug|kiss|look after|feed|rights?|holy|sacred|always (?:right|open)|never clos\w+|minimum|at least|more|double|deserves?|king|queen|important|equal|nice to|everyone must|must (?:drink|eat|have|keep|own|buy|get)|has to (?:drink|eat|have|keep|own|buy|get)|have to (?:drink|eat|have|keep|own|buy|get)|legal|allowed|steal from|sober|compulsory|mandatory|hooray|long live)\b/i,
  AGAINST = /\b(?:no|ban|banned|stop|kill|arrest|fewer|less|never(?! clos)|out|away|rid|fined?|jail|illegal|forbidden|forbid|not (?!enough)|cannot|cant|dont|mustnt|nobody(?! (?:\w+ ){0,4}(?:sober|hungry|without))|no one(?! (?:\w+ ){0,4}(?:sober|hungry|without))|cancel|end|tax|limit|max\w*|at most|too (?:many|much)|hate|against|exterminate|poison|shoot)\b/i;
/** 1: more of it, or kinder. -1: less. 0: he cannot tell. */
export const lean = (text) => +FOR.test(text) - +AGAINST.test(text);
/** Is this rule for the thing, or against it? */
function side(r) {
  const cruel = ['kill', 'evict', 'dismiss', 'raise', 'export', 'steal', 'insult'].includes(r.act);
  if (r.do === 'subsidise') return 1; if (r.do === 'bounty') return BEASTS.has([].concat(r.obj ?? [])[0]) && ['surrender', 'kill', 'catch'].includes(r.act) ? -1 : 1;
  if (r.do === 'require' || r.do === 'floor') return cruel ? -1 : 1; if (r.do === 'cap' && ['sell', 'rent'].includes(r.act) && r.amt?.unit !== 'item') return 1; return cruel ? 1 : -1;
}
/** Would this offer turn the text round? Only for a law on the very thing that was typed. */
export const against = (c, text, keys) => { const l = lean(text); return l !== 0 && !c.changes?.length && (c.rules ?? []).some((r) => [].concat(r.obj ?? []).some((o) => keys.includes(o)) && side(r) === -l); };

// ---- reading a part ----------------------------------------------------------------------------------------------------------------
const WORDY = (r) => r.act === 'custom';
/** The first reading the grammar has of it, or null. */
const reading = (text, book) => { const o = plain(text, { book })?.options ?? []; return o.find((c) => c.rules.length && !(c.rules.some(WORDY) && c.guess)) ?? null; };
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
];
/** "When there are more than 100 rats pay 3 coins per rat, otherwise 1 coin": the rest of it, and the condition put back. */
function conditioned(text, book) {
  for (const [cue, make] of CONDITIONS) { const m = cue.exec(text); if (!m) continue; const c = make(m); if (!c) continue; let rest = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.replace(/^[\s,]*(?:then)?[\s,]*|[\s,]+$/g, '').replace(/\s+/g, ' ').replace(/ ,/g, ',');
    const other = /[,.;]? ?(?:otherwise|or else|if not|else),? (?:pay )?(\d+|a|one|two|three|four|five|six|ten)(?: (?:coins?|shillings?))?$/i.exec(rest); if (other) rest = rest.slice(0, other.index);
    const r = reading(rest, book); if (!r || r.rules.length !== 1 || r.rules[0].if || (c.un && !FINED.has(r.rules[0].do) && r.rules[0].do !== 'tax')) continue; const q = r.rules[0], one1 = { ...q, ...(c.if ? { if: c.if } : { unless: [...(q.unless ?? []), { if: c.un }] }) };
    const rules = [one1, ...(other && q.amt ? [{ ...q, if: [{ ...c.if[0], op: c.if[0].op === 'gt' ? 'lte' : 'gte' }], amt: { ...q.amt, n: count(other[1].toLowerCase()) } }] : [])]; if (rules.some((x) => validateRule(x).length)) continue;
    return [{ rules, changes: [], left: [...r.left], guesses: [...r.guesses, ...(c.note ? [c.note] : [])], read: true }]; }
  return [];
}

// ---- two orders in one sentence ------------------------------------------------------------------------------------------------------
const SPLIT = /\s*(?:[,;.]\s*(?:and|but|then|also|plus)?|\s(?:and|but|then|plus|while)(?: also)?)\s+/gi;
function halves(text, book) {
  const out = []; for (const m of text.matchAll(SPLIT)) { const a = text.slice(0, m.index).trim(), b0 = text.slice(m.index + m[0].length).trim(); if (a.split(' ').length < 2 || b0.split(' ').length < 2) continue;
    const x = plain(a, { book })?.options?.[0]; if (!x || x.rules.some((r) => WORDY(r) && x.guess)) continue; const head = /^(.+?) (?:must|may|can|shall|should|have to|has to|cannot|will|pay|pays)\b/i.exec(a)?.[1];
    // "and give the money to the bakers": the same tax, paid to them
    const to = x.rules.length === 1 && x.rules[0].do === 'tax' && !x.rules[0].to && /\b(?:money|proceeds|it|takings|rest|coins|income)\b.*\b(?:to|for|on|among|with) (.+)$/i.exec(b0), key = to && nounsIn(to[1]).find((n) => /^(?:baker|fisher|farmer|tavernkeeper|weaver|smith|woodcutter|landlord|labourer|docker|sailor|guard|worker|tenant|poor|rich|elder|child|widow|unemployed)$/.test(n.key))?.key;
    if (key) { const r = { ...x.rules[0], to: [key] }; if (!validateRule(r).length) { out.push({ ...x, rules: [r], guesses: [...x.guesses], read: true, whole: true }); continue; } }
    let y = null; for (const t of [b0, head && `${head} ${b0}`, head && `${head} must ${b0}`].filter(Boolean)) { y = plain(t, { book })?.options?.[0]; if (y && !(y.guess && y.rules.some(WORDY))) break; y = null; }
    if (!y) { const l = literal(b0, hoursOf(book))[0]; if (l && !l.left.some((s) => /leaves out/.test(s))) y = l; }
    if (y && x.rules.length + y.rules.length <= 4) out.push({ rules: [...x.rules, ...y.rules], changes: [...x.changes, ...y.changes].slice(0, 2), left: [...x.left, ...y.left], guesses: [...x.guesses, ...y.guesses], read: true, whole: true }); }
  return out.slice(0, 1);
}

// ---- in other words ------------------------------------------------------------------------------------------------------------------
const AGAIN = [
  [/\bexports? of\b/gi, 'exporting'], [/\bimports? of\b/gi, 'importing'], [/\b(?:the )?sales? of\b/gi, 'selling'], [/\b(?:the )?theft of\b/gi, 'stealing'], [/\b(?:the )?([a-z]+ing) of (?=[a-z])/gi, '$1 '],
  [/\b(?:in (?:the )?(?:winter|summer|spring|autumn)|throughout (?:the )?\w+)\b/gi, ''], [/\b(?:half|twice) there\b/gi, 'half their'], [/\b(per|a|every) (?:mug|tankard|cup|jug)\b/gi, 'per pint'],
];
/** The same again with a word or two of the town's: [reading]. A season is left out, and he says so. */
function again(text, book) {
  let t = text; const left = []; for (const [cue, to] of AGAIN) t = t.replace(cue, (all, ...g) => { if (to === '') left.push(`I cannot wait for the season. I have left out “${all.trim()}”.`); return to.replace('$1', g[0] ?? ''); });
  if (t === text) return []; const r = reading(t.replace(/\s+/g, ' ').trim(), book); return r ? [{ ...r, left: [...r.left, ...left], read: true }] : [];
}
/** "or lose a week's rent": he knows what that is today. */
function forfeit(text, facts, book) {
  const m = /,? (?:or|or else) (?:they )?(?:lose|forfeit|pay|give up) (a|one|two|three|\d+) weeks?['’]?s? (rent|wages?|pay)\b/i.exec(text), six = m && (/rent/i.test(m[2]) ? facts?.rent?.now : (facts?.wage ?? 0) * 7); if (!m || !(six > 0)) return [];
  const r = reading(text.replace(m[0], ''), book); if (!r) return []; const n = Math.max(1, Math.round(six * count(m[1].toLowerCase()) / 2)); return [{ ...r, rules: r.rules.map((x) => (FINED.has(x.do) ? { ...x, pen: { kind: 'fine', n: Math.min(999, n) } } : x)), guesses: [...r.guesses, `I have worked out the fine as it stands today: ${n} shillings.`], read: true }];
}
const CALLED = (n) => `I have looked for ${n} in the register. A law is for everybody or for nobody.`;

/**
 * What he can make of a text that nobody else could read: { say, list, first }, or null. first: it is a jest, and goes before every other
 * reading. list: proposals for clerk.js, the likeliest first.
 */
export function guess(text, { book = [], facts = null } = {}) {
  const near = [], words = literal(text, hoursOf(book)).map((x) => ({ ...x, read: true })), friend = friendIn(text), fun = jest(text);
  if (friend) {
    const all = friend.all, own = /['’]s$/.test(text.slice(text.indexOf(all), text.indexOf(all) + all.length + 2).trim()), at = text.indexOf(all), before = text.slice(0, at).trim(), lead = /^(?:please|and|also|from now on|the law:?)?$/i.test(before);
    // the same for everybody: "Tom is not allowed to sing" is a law that anybody can keep
    const wide = lead && !own ? text.replace(friend.sort ? new RegExp(`(?:every ?one|any ?one|people|all \\w+|any \\w+|\\w+)? ?(?:who is )?${all}`, 'i') : all, 'everyone ').replace(/\s+/g, ' ') : friend.sort ? text.replace(new RegExp(` ?(?:who (?:is|are) )?${all}`, 'i'), '') : null;
    const note = `It covers everybody, and not only ${friend.name.replace(/^your /, 'your ')}.`, r = wide && reading(wide, book), more = wide ? literal(wide, hoursOf(book)) : [];
    const crown = /^(.+?) is (?:the |our )?(?:king|queen|boss|god|mayor|emperor|best)\b.*?\b(?:and|so) (.+)$/i.exec(text); if (crown) near.push(...literal(crown[2].replace(/\b(?:him|her|them)\b/i, friend.name), hoursOf(book)));
    for (const x of [...(r ? [r] : []), ...more]) near.push({ ...x, left: [note, ...x.left], read: true });
    const drink = /\b(?:round|drinks?|pints?|beers?|bar|tab|bill)\b/i.test(text) ? ROUNDS.map(law) : [];
    return { say: fun && /owe|owing|back/i.test(text) ? fun.say : crown ? 'I can change what an office does. I cannot change who sits in it.' : CALLED(friend.name[0].toUpperCase() === friend.name[0] ? friend.name : `“${friend.name.replace(/^your /, 'my ')}”`),
      list: [...(friend.sort || !lead ? words : []), ...near.map((x) => ({ ...x, read: true })), ...(fun?.laws ?? []).map(law), ...drink, ...(friend.sort || !lead ? [] : words.filter((w) => !/^see that|^let /.test(w.words)))], first: true, fun: true };
  }
  near.push(...forfeit(text, facts, book), ...conditioned(text, book), ...again(text, book), ...halves(text, book));
  if (fun) {
    const everyone = fun.everyone ? literal(text.replace(/\b(?:i|me|myself|the (?:magistrate|mayor))\b/i, 'everyone')) : [];
    return { say: fun.say, list: [...near, ...everyone.map((x) => ({ ...x, read: true })), ...(fun.words ? words : []), ...fun.laws.map(law), ...(fun.words ? [] : words)], first: near.length === 0, fun: true, topic: fun.topic };
  }
  return near.length || words.length ? { say: '', list: [...near, ...words], near: near.length, first: false } : null;
}
export { bareOf, fated };
