// The net under every reading. Before a law goes on the sheet, clerk.js asks here what was typed that is not in it: who, when, how often,
// how much, where, a condition, an exception, a penalty, and any word the law has no trace of. It knows nothing of how the reading was
// made, so that a mistake in the grammar cannot hide itself. What is missing is named in the clerk's remark. If it is a person, a
// condition, an exception or a penalty, he is not sure of the law at all, and asks. What he added himself is named too.
import { PEOPLE, PLACES, THINGS, tokens } from './plain-words.js';
import { isKnown } from './plain-spelling.js';
import './plain.js';
import { all, met } from './check.js';
import { OBJ } from './words.js';

const set = (s) => new Set(s.trim().split(/\s+/));
/** Names of more than one word first. */
const NAMES = [...PEOPLE.map((x) => ['person', ...x]), ...PLACES.map((x) => ['place', ...x]), ...THINGS.map((x) => ['thing',
  ...x])].flatMap(([kind, key, l]) => l.map((n) => ({ kind, key, w: n.split(' ') })));
const FIRST = new Map(); for (const n of NAMES) FIRST.set(n.w[0], [...(FIRST.get(n.w[0]) ?? []), n].sort((a,
  b) => b.w.length - a.w.length));
/** Words that order, forbid or join, or are said for company. They say nothing that a law could be without. */
const FRAME = set(`a an the this that these those it its they them their he she his her him you your yours we us our i me my mine who whom whose which what one ones some any all every each both either neither
  of in on at to for from by with into onto upon off out up down over under about as and or but nor so if then than too also very just only not no never none nothing nobody everyone everybody everything anyone anybody someone somebody something anything whoever
  is are be been being was were am do does did done doing has have had having get gets got getting may might must shall should will would can could ought need needs let lets make makes made
  law laws rule rules decree order orders hereby please thanks thank ok okay sorry well right now henceforth forever always ever again anymore longer still yet already here there town island city place
  people person persons folk citizen resident man men woman women body human adult time times way thing things kind sort type amount number lot lots bit
  forbidden illegal allowed legal permitted banned ban stop end forbid prohibit outlaw abolish offence crime against compulsory mandatory required obligatory free
  pay pays paid paying payment money coin coins shilling shillings sum figure price prices cost costs charge charges fee tax taxes taxed toll fine fined fines penalty reward bounty wage wages
  caught found guilty strictly absolutely total totally completely entirely simply merely exactly own per more less most least many much few fewer max maximum minimum limit limited up another other others same such including etc
  want wants like would wish start starting begin today tomorrow tonight mr mrs sir clerk tench magistrate mayor court council everywhere anywhere whatever whatsoever whatsoever strict heavy big total full whole entire tariff
  come comes go goes going give gives giving given take takes taken taking keep keeps keeping kept put puts putting set use uses used using bring brings have getting back away around else otherwise instead unless until except without because since when whenever while whilst where wherever within already`);
const PARTS = set('night nights evening evenings morning mornings afternoon afternoons noon midnight midday dawn dusk dark sunset sundown sunrise daybreak nightfall bedtime daytime daylight oclock curfew overnight nightly early late'),
  DAYS = set('monday mondays tuesday tuesdays wednesday wednesdays thursday thursdays friday fridays saturday saturdays sunday sundays weekend weekends weekday weekdays sabbath'),
  SEASON = set('winter summer spring autumn rain rains raining rainy storm storms stormy fog foggy snow snowing snows windy'),
    OFTEN = set('once twice daily weekly monthly yearly annually hourly'), SPANS = /^(?:day|week|month|year|fortnight|hour|minute)s?$/,
      EACH = set('a per every each'),
  MEALS = set('breakfast lunch dinner supper tea lunchtime dinnertime teatime'),
    FEELS = set('drunk drunken homeless hungry ill sick old young tired asleep armed late lonely sad');
const IF = set('if when whenever while whilst unless until once provided'), BUT = set('except unless excluding save bar barring'),
  LEAD = set('for to with in on at by from without of like as during before after over under near into onto against about');
/** Things that go without saying once the act is known. */
const KIN = [['landlord', 'rent', 'house', 'evict', 'raise'], ['tenant', 'rent', 'evict', 'house'], ['thief', 'steal'], ['smuggler',
  'smuggle'], ['employer', 'pay', 'hire', 'dismiss', 'work', 'earn'], ['worker', 'pay', 'hire', 'dismiss', 'work', 'earn'],
  ['tavernkeeper', 'tavern'], ['tavern', 'tavernkeeper'], ['bakery', 'baker', 'bread'], ['shop', 'shopkeeper', 'open'], ['market', 'open'],
    ['street', 'loiter', 'enter'], ['harbour', 'docks', 'import', 'export'], ['docks', 'harbour', 'import', 'export'], ['guard', 'patrol'],
      ['musician', 'music'], ['beggar', 'beg'], ['house', 'home', 'household', 'loiter', 'live', 'sleep', 'rent'],
  ['boat', 'import', 'export', 'moor'], ['rubbish', 'dump', 'clean'], ['fire', 'light'], ['water', 'bucket'], ['coin'], ['unemployed',
    'idle'], ['weapon', 'fight'], ['drink', 'tavern', 'tavernkeeper'], ['net', 'fish'], ['child', 'age'], ['adult', 'child'], ['elder',
      'age'], ['goods', 'sell', 'buy', 'steal', 'open', 'shopkeeper'], ['square', 'market']].map(([k, ...l]) => [k, new Set(l)]);
/** The same said by a lawyer, or by somebody whose first language is another: what the law must hold for it to be there. */
const ALIAS = Object.entries({ hitting: 'fight', punching: 'fight', slapping: 'fight', brawling: 'fight', ill: 'sick', sick: 'ill', exile:
  'banish', exiled: 'banish', intoxicated: 'drunk', inebriated: 'drunk', dwelling: 'house', dwellings: 'house', residence: 'house', income:
    'rent pay earn', earnings: 'earn pay', impounded: 'catch', seized: 'catch', wandering: 'loose stray', roaming: 'loose', loose: 'loose',
      strikes: 'fight', strike: 'fight',
  householder: 'household', householders: 'household', family: 'household poor rich', families: 'household poor rich', familys:
    'household poor rich everyone', household: 'household', households: 'household', drunk: 'drink', drunken: 'drink', sober: 'drink',
      confined: 'jail', detained: 'jail', expense: 'landlord employer', labour: 'work', trade: 'work sell', employed: 'work hire', land:
        'fish', landed: 'fish', theft: 'steal', robbed: 'victim', repay: 'steal', asleep: 'sleep', awake: 'sleep', sea: 'harbour docks',
          ocean: 'harbour docks', breads: 'bread loaf loaves', childrens: 'child children', leave: 'live', stray: 'loose wild', wild:
            'loose' })
  .map(([k, v]) => [k, v.split(' ')]), OTHER = new Map(ALIAS),
    FRACTION = set('half third quarter fifth tenth twentieth hundredth thirds quarters double twice triple');
const SYNONYMS = new Map(); for (const n of NAMES) SYNONYMS.set(n.key, [...(SYNONYMS.get(n.key) ?? []), ...n.w]);
const near = new Map(); for (const [k, l] of KIN) near.set(k, new Set([...(near.get(k) ?? []), ...l]));
const stem = (w) => w.toLowerCase().replace(/['’]s?$/, '').replace(/(?:ies|ied)$/, 'y').replace(/(?:([^s])s|es|ed|ing|er|ly)$/,
  '$1').replace(/(.)\1$/, '$1').replace(/e$/, '');
const list = (s) => s.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?|\d+/g) ?? [];

/**
 * What the law lacks, and what it has that nobody typed: { lost: [{ kind, words }], added: [sentence], grave }.
 * told: everything the clerk writes on the sheet (the law, his remarks). standard: the fine is his own and not the player's.
 */
export function account(typed, rules, told, standard) {
  const lost = [], added = []; if (!rules.length) return { lost, added, share: 0, grave: false };
  const T = tokens(typed); if (!T?.length) return { lost, added, share: 0, grave: false };
  const text = String(typed), J = JSON.stringify(rules), has = new Set(all(rules)), said = new Set(list(told).flatMap((w) => [w,
    stem(w)])), scopes = rules.flatMap((r) => [r, ...(r.unless ?? [])]);
  for (const r of rules) for (const k of ['that', 'act']) if (r[k]) has.add(r[k]);
    for (const s of scopes) for (const c of s.if ?? []) { has.add(c.k); if (c.obj) has.add(c.obj); }
  const timed = scopes.some((s) => s.when?.hours), dayed = scopes.some((s) => s.when?.days), season = scopes.some((s) => s.when?.season ||
    s.when?.weather), paced = rules.some((r) => r.amt?.per || r.weeks || r.amt?.of === 'last' || ['time', 'day',
      'hour'].includes(r.amt?.unit)),
    guarded = scopes.some((s) => s.if || s.after || s.is) || rules.some((r) => r.unless || r.that || r.weeks || r.do === 'schedule' ||
      r.do === 'license'), punished = rules.some((r) => r.pen) && !standard;
  for (const r of rules) { for (const p of [].concat(r.pen ?? [])) { has.add(p.kind); if (p.to) has.add(p.to);
    } if (r.amt?.each) has.add(r.amt.each); } const summed = rules.some((r) => r.amt || [].concat(r.pen ??
      []).some((p) => p.unit === 'pct')), jailed = /"kind":"(?:jail|labour|close)","n"/.test(J);
  const inText = (t) => said.has(t.w) || said.has(stem(t.w)) || list(text.slice(t.a, t.b)).some((w) => said.has(w) || said.has(stem(w)));
  const got = (key) => has.has(key) || [...has].some((x) => (OBJ[key] || OBJ[x] ? met(key, x) : false)) || [...(near.get(key) ??
    [])].some((x) => has.has(x)), bad = T.map(() => null);
  const mark = (i, j, kind) => { for (let k = i; k < j; k++) if (T[k] && !T[k].stop) bad[k] ??= kind; };
  // one word after another
  for (let i = 0; i < T.length; i++) { const t = T[i], w = t.w; if (t.stop || w[0] === '#') continue;
    const name = (FIRST.get(w) ?? []).find((n) => n.w.every((x, k) => T[i + k]?.w === x) && n.key !== 'magistrate');
    if (name) { const l = T.slice(i, i + name.w.length);
      if (!got(name.key) && !l.some(inText) && !SYNONYMS.get(name.key).some((x) => x.length > 2 && said.has(x)) && !(name.key === 'coin' ||
        name.key === 'goods')) mark(i, i + name.w.length, name.kind); i += name.w.length - 1; continue; }
    // "say please, and thank you too"
    if (/^thanks?$/.test(w) && /^(?:and|or|say)$/.test(T[i - 1]?.w ?? '') && !inText(t)) { mark(i, i + 1, 'word'); continue; }
    if (inText(t) || OTHER.get(w)?.some((x) => has.has(x) || said.has(x)) || (FRACTION.has(w) && summed)) continue;
    // "twelve years of age", "for one night"
    if (/^years?$/.test(w) && /^(?:of|old)$/.test(T[i + 1]?.w ?? '')) { i += T[i + 1].w === 'of' ? 2 : 1; continue;
      } if (jailed && T[i - 1]?.w === '#' && (SPANS.test(w) || PARTS.has(w))) continue;
    if (PARTS.has(w)) { if (!timed) mark(i, i + 1, 'time'); } else if (DAYS.has(w)) { if (!dayed) mark(i, i + 1, 'time');
      } else if (SEASON.has(w)) { if (!season) mark(i, i + 1, 'condition'); }
    else if (OFTEN.has(w)) { if (!paced) mark(i, i + 1, 'often'); } else if (SPANS.test(w)) { if (!paced && !dayed && !timed &&
      !jailed) mark(EACH.has(T[i - 1]?.w) ? i - 1 : i, i + 1, 'often'); }
    else if (MEALS.has(w)) { if (!timed) mark(i, i + 1, 'time'); } else if (FEELS.has(w)) { if (!rules.some((r) => r.is || r.who || r.to ||
      r.if) && !has.has(w)) mark(i, i + 1, 'condition'); }
    else if (!FRAME.has(w) && !isKnown(w) && w.length > 1) mark(i, i + 1, 'word'); }
  // a condition, an exception and a penalty are clauses: is there anything in the law that holds them?
  const end = (i) => { let j = i + 1; while (j < T.length && !T[j].stop && !(j > i + 2 &&
    /^(?:must|shall|nobody|everyone|then|you|they|he|she)$/.test(T[j].w))) j++; return j; };
  T.forEach((t, i) => { const w = t.w; if (t.stop) return; const j = end(i), rest = T.slice(i + 1, j).filter((x) => !FRAME.has(x.w) &&
    !x.stop), there = rest.length > 0 && rest.every((x) => inText(x) || (x.w[0] === '#' && said.has(String(x.n ?? x.p / 12))));
    if (IF.has(w) && !(w === 'once' && (EACH.has(T[i + 1]?.w) || !T[i + 1])) && !there && !guarded && !timed && !dayed && !season &&
      !(punished || rules.some((r) => ['bounty', 'subsidise', 'tax'].includes(r.do)))) mark(i, j, w === 'unless' ? 'exception' :
        'condition');
    if ((BUT.has(w) || (w === 'apart' && T[i + 1]?.w === 'from') || (w === 'other' && T[i + 1]?.w === 'than')) && !there && !guarded &&
      !timed && !dayed) mark(i, j, 'exception');
    if (w === 'or' && !punished && (T[i + 1]?.w === 'else' ? j > i + 2 : /^(?:you|they|he|she)$/.test(T[i + 1]?.w)) && !there) mark(i, j,
      'penalty');
    // "two each, and none for sailors"
    if (/^(?:none|never|not)$/.test(w) && /^(?:and|but)$/.test(T[i - 1]?.w ?? '') && i > 2 && !there &&
      !rules.some((r) => r.do === 'ban' || r.unless)) mark(i, j, 'exception');
    if (w === 'on' && T[i + 1]?.w === 'pain' && !punished) mark(i, j, 'penalty'); });
  // "twice a year" is once a week in his books, and he says so. A shilling for a cat that is kept is paid by the week
  const per = rules.find((r) => ['day', 'week'].includes(r.amt?.per))?.amt.per, seldom = T.find((t,
    i) => /^(?:months?|years?|fortnights?|hours?|minutes?)$/.test(t.w) && (EACH.has(T[i - 1]?.w) || OFTEN.has(T[i - 2]?.w)))?.w ??
      T.find((t) => /^(?:monthly|yearly|annually|hourly)$/.test(t.w))?.w;
  if (per && seldom && !rules.some((r) => r.weeks) && !inText({ ...T[0], w: seldom, a: 0, b: 0 }) &&
    !/count by the/.test(told)) added.push(`I count by the ${per}. I have no column for “${seldom}”.`);
  if (rules.some((r) => r.do === 'floor' && r.act === 'pay') && T.some((t) => /^(?:hours?|hourly)$/.test(t.w))) {
    added.push('I pay by the day. I have counted ten hours to it.');
      T.forEach((t, i) => { if (/^(?:hours?|hourly)$/.test(t.w)) bad[i] = null; }); }
  const calm = (re, ok) => { if (ok) T.forEach((t, i) => { if (re.test(t.w)) bad[i] = null; }); };
  calm(/^(?:universal|basic|income)$/, rules.some((r) => r.do === 'subsidise' && !r.obj));
    calm(/^sales?$/, rules.some((r) => r.act === 'sell')); calm(/^happy$/, /\bhappy hours?\b/i.test(text));
  calm(/^(?:caught|bred|raised|farmed|breed|breeding|street|streets|outdoors|outside|wild|home|born|found|trapped|only)$/,
    rules.some((r) => r.that === 'loose'));
  const call = rules.some((r) => r.act === 'mislabel') && /\b(?:call|label|name|as)\b/i.test(text) && T.find((t,
    i) => bad[i] === 'thing' || OBJ[FIRST.get(t.w)?.[0]?.key]?.goods && bad[i]);
  if (call) { calm(new RegExp(`^(?:as|${call.w})$`), true); added.push(`It covers any false name, and not only “${call.w}”.`); }
  calm(/^(?:cheat|cheats|cheating|cheaters?|liars?|lying|lies|false|fake|untrue|true|honest|claims?|report|reports|ones?)$/,
    rules.some((r) => r.do === 'bounty' && r.pen));
  if (rules.some((r) => r.act === 'surrender') && /\b(?:live|living|alive)\b/i.test(text)) added.push(
    'I count what is handed in. I do not ask if it is alive.');
  if (rules.some((r) => r.do === 'bounty' && r.act === 'own') && T.some((t) => /^week/.test(t.w))) added.push('I pay it once a week.');
  // a whole sentence of which nothing is there: "Prices are tripled!". And what is allowed beside a ban is an exception
  const plainly = (i) => { const t = T[i], w = t.w; return !t.stop && !FRAME.has(w) && w[0] !== '#' && !bad[i] && !inText(t) &&
    !OTHER.get(w)?.some((x) => has.has(x) || said.has(x)) && !(FIRST.get(w) ?? []).some((n) => got(n.key) ||
      SYNONYMS.get(n.key).some((x) => x.length > 2 && said.has(x))) &&
    ![PARTS, DAYS, SEASON, OFTEN, MEALS, FEELS, FRACTION].some((x) => x.has(w)) && !SPANS.test(w); };
  for (let i = 0, j; i < T.length; i = j + 1) { for (j = i; j < T.length && !(T[j].stop && /[.!?;]/.test(text.slice(T[j].a, T[j].b)));
    j++); const l = T.slice(i, j).map((t, k) => i + k).filter((k) => !T[k].stop && !FRAME.has(T[k].w));
    if (l.length && !(i === 0 && j >= T.length) && l.every((k) => plainly(k))) mark(i, j, 'word');
    else if (i > 0 && !scopes.some((s) => s.if) && !rules.some((r) => r.unless) && rules.every((r) => r.do === 'ban') &&
      /^[^,]+ (?:is|are) (?:still )?(?:fine|ok|okay|allowed|permitted|all right|alright)$/i.test(text.slice(T[i]?.a ?? 0, T[j - 1]?.b ??
        0).trim())) mark(i, j, 'exception'); }
  // the words as they were typed, a phrase at a time
  for (let i = 0; i < T.length; i++) { if (!bad[i]) continue; let j = i, a = i;
    while (j < T.length && (bad[j] || plainly(j) || (bad[j + 1] && !T[j].stop && FRAME.has(T[j].w)))) j++;
    while (/^(?:person|people|man|men|woman|women|ones?|folk|persons|you)$/.test(T[j]?.w ?? '') && !T[j].stop) j++;
    while (a > 0 && !T[a - 1].stop && !bad[a - 1] && (plainly(a - 1) || text[T[a].a - 1] === '-' ||
      /^(?:a|an|the|their|his|her|your|my|our|some|any|every|each|all|own)$/.test(T[a - 1].w) || LEAD.has(T[a - 1].w))) { a--;
        if (LEAD.has(T[a].w)) break; }
    // "for the person they robbed": the little words between belong to it
    if (!LEAD.has(T[a].w)) for (let b = a - 1; b >= Math.max(0, a - 4) && !T[b].stop && !bad[b] && FRAME.has(T[b].w) &&
      !/^(?:must|may|shall|should|can|will|not|no|is|are|be|nobody|everyone|anyone|and|or|but|have|has)$/.test(T[b].w);
        b--) if (LEAD.has(T[b].w)) { a = b; break; }
    const kinds = bad.slice(i, j).filter(Boolean); lost.push({ kind: ['penalty', 'person', 'condition',
      'exception'].find((k) => kinds.includes(k)) ?? kinds[0], words: text.slice(T[a].a, T[j - 1].b).replace(/\s+/g, ' ').trim() }); i = j;
        }
  // what nobody typed
  const span = T.some((t) => SPANS.test(t.w) || OFTEN.has(t.w) || PARTS.has(t.w) || DAYS.has(t.w)), pay = rules.find((r) => r.amt?.per &&
    ['day', 'week', 'month', 'year'].includes(r.amt.per) && !span);
  if (pay && !/how often/.test(told)) added.push(`You did not say how often. I have made it every ${pay.amt.per}.`);
  if (scopes.some((s) => s.when?.hours) && !/I have put two hours|I chose|The night is left alone/.test(told) &&
    !T.some((t) => t.w[0] === '#' || PARTS.has(t.w) || MEALS.has(t.w) ||
      /^(?:day|allday|light|hours?|sleep|night\w*|sun\w*|noon|while)$/.test(t.w))) added.push('You gave no hours. I have put them.');
  const meant = T.filter((t) => !t.stop && !FRAME.has(t.w)).length;
  return { lost, added, share: meant ? bad.filter((k, i) => k && !FRAME.has(T[i].w)).length / meant : 0, grave:
    lost.some((x) => ['penalty', 'person', 'condition', 'exception'].includes(x.kind)) };
}
/** "I have left out “for breakfast” and “giant”." */
export const leftOut = (l) => { const q = l.map((x) => `“${x}”`); return q.length ? `I have left out ${q.length < 2 ? q[0] : `${q.slice(0,
  -1).join(', ')} and ${q.at(-1)}`}.` : ''; };
