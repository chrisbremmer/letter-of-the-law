// What happens to whoever breaks the law, when the player says it in words: "or you have to clean the toilets", "on pain of a week in the
// cell", "if you are rude you go to jail". plain-tails.js knows the short ones. Here the penalty is taken off the sentence, turned into one
// the town can carry out, and named in the clerk's remark; clerk.js reads the rest as it reads anything else. A penalty the town does not
// have is never dropped and never made a duty of everybody: he says what he has put for it, and asks.
import { doing, isVerb, plural } from './literal.js';
import { plain } from './plain.js';

const YOU = "(?:you|they|he|she|we|the offender|offenders|the culprit)(?:'ll|'re)?",
  MADE = '(?:(?:will|shall|must|should|have to|has to|hav to|have got to|got to|gotta|need to|needs to|get to|gets to|is|are|(?:is|are) going to|gonna|get|gets)(?: be)? )?(?:(?:made|forced|sentenced|ordered|condemned|put) to |to )?';
const OR = new RegExp(`^(.+?)(?:(?:,|\\.)? (or else|otherwise|or)|(?:,| and| with)? (on pain of|(?:up)?on penalty of|under (?:pain|penalty) of|punishable by|punished (?:by|with)|(?:the )?(?:penalty|punishment) (?:is|being|will be|shall be)))[, ]+(?:(${YOU}) )?(${MADE})(.+)$`, 'i');
const THIEF = /^(?:all |any |every |each |the |a |convicted )*(thie(?:f|ves)|robbers?|burglars?|smugglers?) ((?:will|shall|must|should|has to|have to|gets? to)(?: be)?) (.+?)$/i, IF = new RegExp(`^(?:if|when|whenever) (?:you|someone|anyone|somebody|anybody|they|a person|people|any person|we) (.+?)(?:,|, then| then)? ${YOU} (${MADE})(.+)$`, 'i'), WHO = /^(?:whoever|any ?one who|any ?body who|every ?one who|those who|people who|all who) (.+?) ((?:will|shall|must|should|has to|have to|gets? to)(?: be)?|goes|go|gets?|is|are|loses?|spends?|faces?|does|do) (.+)$/i;
/** "Do it and you go to jail", "kick a dog, get kicked out". What he gets may also be a reward, and then it is none of this. */
const AND = new RegExp(`^(?!(?:if|when|whenever|every\\w*|any\\w*|all|no|nobody|the|a|an|people|we|they|you|he|she|it|there)\\b)(.+?)(?:(?:,? and(?: then)?|,(?: then)?|[.;]) ${YOU} (?=${MADE}\\w)|,(?: and)? (?=(?:go to|get|lose|pay|spend|face|wear) ))(${MADE})(.+)$`, 'i');
const GOOD = /^(?:(?:be )?(?:paid|rewarded|given)|win|earn|receive|keep|have|get)?\s*(?:(?:to )?(?:keep|win|earn)|a (?:reward|prize|bonus|medal|free)|free|(?:\d+|an?|one|two|three|four|five|ten|six\w*|half a|some|double|more|extra) ?(?:c|s|p|coins?|shillings?|pence|sixpence|money|pay|food|bread|ale|loaf|loaves|pints?|cake)\b|sixpence|money|paid)/i;
const FIGURE = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }, SPAN = { hour: 1,
  day: 1, night: 1, week: 7, month: 28 };
/** "for two nights", in days, or undefined. */
const span = (s) => { const m = /\b(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten) (hour|day|night|week|month)s?\b/i.exec(s);
  return m ? Math.min(28, (FIGURE[m[1].toLowerCase()] ?? +m[1]) * SPAN[m[2].toLowerCase()]) : undefined; };
const CELL = /\b(?:jail\w*|prison|gaol|cells?|dungeon|locked up|lock-?up|behind bars|confined|detained|imprison\w*|under arrest)\b/,
  STOCKS = /\b(?:stocks|pillory|shamed?|laughed at|apologi[sz]e|say (?:that )?(?:you|they)(?:'re| are) sorry|say sorry|dunce|humiliated)\b/;
const GONE = /\b(?:banish\w*|exiled?|deported|walk(?:ing)? the plank|swim home|(?:thrown|kicked|sent|cast) (?:out|off)|leave (?:the |this )?(?:town|island)(?: for good| forever)?|never come back)\b/, JOB = /\b(?:los(?:e|es|ing) (?:your|their|his|her|the) jobs?|(?:be |get |gets |being )?(?:sacked|dismissed))\b/;
const SHUT = /\b(?:los(?:e|es|ing) (?:your|their|his|the) (?:shop|licen[cs]e|tavern)|(?:shop|tavern|business) (?:is |gets |will be )?(?:shut|closed)|be (?:shut|closed) down|closed down)\b/, TAKEN = /^(?:los(?:e|es|ing)|forfeit(?:s|ing)?|giv(?:e|es|ing) up|hand(?:s|ing)? over) (?:it|them|the \w+|(?:your|their|his|her) \w+)$|\bconfiscat|\btaken away\b/;
const ROPE = /\b(?:los(?:e|es|ing) (?:a|an|your|their|his|one) (?:hand|finger|thumb|arm|leg|foot|ear|eye|head|tongue|tooth)|die|death|killed|hang(?:ed)?|behead\w*|shot|execut\w*|drown\w*|burn(?:ed|t)?|whipp?\w*|flogg?\w*|beaten|torture\w*)\b/;
/** Work that the town can set somebody to. */
const TOIL = /^(?:clean|sweep|scrub|mop|wash|dig|carry|haul|muck|shovel|empty|peel|polish|paint|repair|mend|fix|weed|rake|chop|stack|tidy|work|rebuild|unload|clear|pick up|collect|help|cook|feed|milk|do (?:all )?(?:the |some )?(?:chores|dishes|washing|washing up|laundry|cleaning|community service|hard labou?r|town work|dirty work|housework))\b/;
const RENT = /^(?:los(?:e|es|ing)|forfeit(?:s|ing)?|pay(?:s|ing)?|giv(?:e|es|ing) up|(?:a )?(?:fine|loss) of)? ?(a|one|two|three|four|\d+) (day|week|month)s?['’]?s? (rent|wages?|pay)\b/;
const CLEAR = new Set(['jail', 'shame', 'banish', 'dismiss', 'close', 'seize', 'fine', 'warn']);

/** What the town does for these words: { pen, note } when that is what they say, { pen, near } when it is only near, or null: no penalty at all. */
export function penaltyOf(text, facts, book) {
  const s = text.toLowerCase().replace(/[’‘`]/g, "'").replace(/[\s.!,]+$/, '').trim(), named = `“${s}”`;
    if (!s || /^(?:may|can|could|might|not)\b/.test(s)) return null;
  const rent = RENT.exec(s), day = rent && (/rent/.test(rent[3]) ? (facts?.rent?.now ?? 0) / 7 : facts?.wage ?? 0), six = rent &&
    Math.round((FIGURE[rent[1]] ?? +rent[1]) * SPAN[rent[2]] * day);
  if (six > 0) { const n = Math.max(1, Math.min(999, Math.round(six / 2)));
    return { pen: { kind: 'fine', n }, note: `I have worked out the fine as it stands today: ${n} shillings.` }; }
  const wronged = /^work(?:ing)? (?:\w+ )*?for (?:the |his |her |their )?(?:victims?|owners?|(?:person|people|man|woman|one|house|family)s? (?:(?:that |who |whom )?(?:they|he|she|you) )?(?:robbed|wronged|hurt|stole from|cheated))\b/.test(s); if (wronged) return { pen: { kind: 'labour', n: span(s) ?? 3, to: 'victim' }, toil: true };
  const own = plain(`nobody may whistle or ${/^(?:a |an |the |\d|jail|prison)/.test(s) ? s : `they ${s}`}`, { book })?.options ?? [],
    r = own.length === 1 && own[0].rules.length === 1 && own[0].rules[0];
  if (r && r.words === 'whistle' && r.pen && !r.when && !r.at) return { pen: r.pen, own: true, note: own[0].guesses[0] };
  // "pay a shilling to the poor": a fine is the town's
  const other = /^(?:pay |a fine of |give )?(.+?(?:shillings?|coins?|pence|quid|bob)) to (?!the (?:town|clerk|court|chest|magistrate|mayor)\b)(.+)$/.exec(s); if (other) { const p = penaltyOf(`pay ${other[1]}`, facts, book); if (p?.pen.kind === 'fine') return { ...p, own: false, note: `The fine goes to the town. I have left out “to ${other[2]}”.` }; }
  if (ROPE.test(s)) return { pen: { kind: 'jail', n: 7 }, near: `This office has no rope. For ${named} I have put a week in jail.` };
  const n = span(s); if (CELL.test(s)) return { pen: { kind: 'jail', ...(n && { n }) } };
  if (STOCKS.test(s)) return { pen: { kind: 'shame' }, ...(!/stocks|pillory/.test(s) && { note: `For ${named} I have put the stocks.` }) };
    if (GONE.test(s)) return { pen: { kind: 'banish' } };
  if (JOB.test(s)) return { pen: { kind: 'dismiss' } }; if (SHUT.test(s)) return { pen: { kind: 'close' } };
    if (TAKEN.test(s)) return { pen: { kind: 'seize' } }; if (/\b(?:warned|warning|told off)\b/.test(s)) return { pen: { kind: 'warn' } };
  const deed = /^\w+ing\b/.test(s) ? doing(s) ?? s : s, days = n ?? 3; if (TOIL.test(deed)) return { pen: { kind: 'labour', n: days },
    toil: true, note: `For “${deed}” I have put ${days === 1 ? 'a day' : `${Object.keys(FIGURE).find((k) => FIGURE[k] === days &&
      days > 1) ?? days} days`} of town work. I choose the broom.` };
  return isVerb(deed.split(' ')[0]) || /^(?:be|get|have|a|an|the|your|their)\b/.test(deed) ? { pen: { kind: 'shame' }, near:
    `The town has no such penalty as ${named}. I have put the stocks.` } : null;
}
/**
 * The law without its penalty: { rest, pen, note?, near?, said }, or null when no penalty stands in it that the grammar does not know.
 * rest: what is left to read. near: the town has nothing like it, so the player must be asked.
 */
export function toll(text, { facts = null, book = [] } = {}) {
  const s = String(text).replace(/\s+/g, ' ').replace(/^please /i, '').replace(/[\s.!]+$/, ''); let m = OR.exec(s);
  if (m) { const [, rest0, or, pain, you, , what] = m, rest = rest0.replace(/ (?:is|are|shall be|will be)$/i, ' is forbidden'),
    bare = /^or$/i.test(or ?? '') && !you;
      if (rest.split(' ').length > 1 && !(bare && !/^(?:jail|prison|the stocks|a fine|banish\w*|exile|lose|forfeit|face|be \w+ed)\b/i.test(
        what))) {
    const p = penaltyOf(what, facts, book); if (p) return { ...p, rest, said: s.slice(rest0.length).replace(/^[,. ]+/, ''), pain:
      Boolean(pain) }; } }
  // "litter once and you clean the street": every time is a first time
  m = AND.exec(s); if (m) { const act = (m[1][0].toLowerCase() + m[1].slice(1)).replace(/(\w) (?:even |just |only )?once$/, '$1'), [, ,
    how, what] = m, not = /^(?:do not|don't|dont|never|fail to|refuse to|forget to) (.+)$/i.exec(act), verb = (not ? not[1] :
      act).split(' ')[0], paid = !/^(?:pay|owe|lose|forfeit)\b/i.test(what) && !/\b(?:pay|owe|lose)\b/i.test(how) && GOOD.test(what);
    if (!paid && !/\bgets? to\b/i.test(how) && !/\byou\b/i.test(act) && (isVerb(verb.toLowerCase()) || (CLEAR.has(penaltyOf(what, facts,
      book)?.pen.kind) && !penaltyOf(what, facts, book).near) || plain(`nobody may ${act}`, { book })?.options.some((c) => !c.soft))) {
        const p = penaltyOf(what, facts, book); if (p) return { ...p, rest: not ? `everyone must ${not[1]}` : `nobody may ${act}`, said:
          what, turned: true, act: true }; } }
  m = IF.exec(s); let deed = m?.[1], what = m?.[3]; if (!m && (m = WHO.exec(s))) { deed = m[1];
    what = /^(?:will|shall|must|should|has|have|gets? to|is|are)/i.test(m[2]) ? m[3] :
      `${m[2].replace(/^goes$/i, 'go').replace(/^does$/i, 'do').replace(/^(get|lose|spend|face)s$/i, '$1')} ${m[3]}`; }
  if (!m && (m = THIEF.exec(s))) { deed = /^smug/i.test(m[1]) ? 'smuggle' : 'steal';
    what = m[3].replace(/,? (?:for |with )?(?:no|without) (?:pay|wages|money)$|,? unpaid$/i, ''); }
  // "anyone who brings a rat gets a shilling": nobody is fined for that
  if (what && /\b(?:gets?|receives?|earns?|wins?|given|paid|rewarded)\b/i.test(m[2] + ' ' + what) &&
    !/\b(?:pays?|owes?|fined?|lose|forfeit)\b/i.test(what) && GOOD.test(what)) return null;
  if (!deed || !what || /\b(?:it|them|that|this)\b(?! (?:to|away)\b)/i.test(what) && !/^los|^forfeit/i.test(what)) return null;
  const p = penaltyOf(what, facts, book), base = plural(deed.toLowerCase()).replace(/^(?:are|is) /,
    'be ').replace(/^(?:do not|don't|dont|not) /, 'not '); if (!p || p.near || !(CLEAR.has(p.pen.kind) || p.toil) ||
      p.pen.kind === 'warn') return null;
  const no = base.startsWith('not '), rest = no ? `everyone must ${base.slice(4)}` : `nobody may ${base}`;
  // town work for a deed that is no offence is only a duty: "if you own a dog you must clean the street"
  if (p.toil && !no) { const r = plain(rest, { book })?.options[0]?.rules[0];
    if (!r || !/^(?:steal|fight|noise|cheat|smuggle|dump|insult|hoard|evict|mislabel|beg|gamble)$/.test(r.act)) return null; }
  return { ...p, rest, said: what, turned: true };
}
const TURN = /\b(first|1st|second|2nd|third|3rd)(?: (?:time|offen[cs]e|theft|strike|go))?[ :,-]*(?:is |means |gets? |=)?(?:you )?(.+?)(?=[,;.]? *(?:and |then )*\b(?:second|2nd|third|3rd)\b|$)/gi;
/** "First theft a fine, second theft jail, third theft banishment": one deed and a penalty for each time. The deed, or null, and the penalties. */
export function ladder(text, { facts = null, book = [] } = {}) {
  // "theft: 3 days in jail. Second offence: exile": the first is the one without a number
  const bare = /^([^:]+?): (.+?)[.,;] (?=(?:second|2nd)\b)/i.exec(String(text)), s = String(text).toLowerCase().replace(/[.!]+$/,
    '').replace(/^([^:]+?): (.+?)[.,;] (?=(?:second|2nd)\b)/, (all, a, b) => (bare && !/\b(?:first|1st)\b/.test(all) ?
      `${a}: first ${b}, ` : all));
  const l = [...s.matchAll(TURN)]; if (l.length < 2 || l.length > 3) return null; const lead = s.slice(0, l[0].index).replace(/[ :,.;-]+$/,
    '').replace(/^(?:for|if you|anyone who) /, '');
  const pen = l.map((m) => penaltyOf(m[2].replace(/^(?:a |an )?(warning|fine)$/, '$1').replace(/^fine$/, 'a fine of 6 shillings'), facts,
    book)); if (pen.some((p) => !p || p.near)) return null;
  const worth = / (worth .+)$/.exec(lead)?.[1], deed = lead.replace(/ worth .+$/,
    '').replace(/^(?:theft|thieving|robbery|stealing)\b(?: of (?:goods|things|anything|property))?/, 'steal');
  return { deed: deed || (/theft|steal/.test(s) ? 'steal' : null), pen: pen.map((p) => p.pen), notes:
    pen.map((p) => p.note).filter(Boolean), left: worth ? [`I have left out “${worth}”.`] : [] };
}
