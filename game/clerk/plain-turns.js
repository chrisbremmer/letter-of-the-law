// Before the grammar reads a law, it is set straight: "shall not refuse to open" is "must open", "neither fishing nor singing" is "no
// fishing or singing", "once the sun has set" is "after sunset". plain-words.js does this to every text, so that check.js, which looks which
// way a law points, sees the same words. swung() gives other orders of the same words: "never shall a loaf be sold" is "a loaf shall never".
// Nothing may be put here that changes what a law says. A line: words, (a|b), an optional ?, [a|b] or _ (one to four words) kept as $1, $2,
// and ^ for the start of the text. After > stands what it becomes.
const MAY = '(must|shall|should|may|will|can|is to|are to)', REFUSE = '(refuse|fail|neglect|forget|omit|decline|hesitate|avoid)',
  ILL = '(forbidden|illegal|a crime|an offence|against the law|against the rules)';
const TURNS = `
^ its [illegal|legal|forbidden|against|a|an|not|ok|okay|fine|allowed|compulsory|now|banned] > it is $1
[if|when|whenever|because|while|unless] your [caught|found|seen|late|drunk|rude|poor|rich|a|an|under|over|not|in|out|sick|ill|hungry|asleep|loud|noisy|lazy] > $1 you are $2
^ (do|does) not ${REFUSE} to > everyone must
nobody (is|shall be|will be) (allowed|permitted) not to > everyone must
(is|are) (no|not a|not an|never a|hardly a) (crime|offence|sin) > is allowed
^ (do not|never|we will not|no one shall) (ban|forbid|outlaw|prohibit) > allow
^ (there is|there shall be|there will be)? no (ban|bans|rule|rules|law|laws) (on|against) > allow
^ (legalise|legalize|unban|permit|un ban) > allow
^ (do not|never|we will not) tax > no tax on
^ (do not|never) (fine|punish|jail|arrest) (anyone|people|anybody|those|someone) (for|who are) _ > $1 is allowed
^ nobody (will|shall|may|can|is to|should|must) be (punished|fined|jailed|arrested) for _ > $1 is allowed
^ nobody (will|shall|may|can|is to|should|must) (stop|prevent|forbid) (anyone|people|anybody|eachother) from _ > $1 is allowed
(is|are|shall be|will be) (not|never) (punished|punishable|fined) > is allowed
^ (do not|never) let [the|any|a] _ (close|shut) > $1 $2 must stay open
^ (do not|never) let _ (close|shut) > $1 must stay open
^ (do not|never) (close|shut) > keep open
^ (close|shut) no > keep open
^ i want (people|everyone|you|them|all of you) to > everyone must
${MAY} (not|never) ${REFUSE} to > must
nobody ${MAY} ${REFUSE} to > everyone must
no _ ${MAY} ${REFUSE} to > every $1 must
(is|are) not (optional|voluntary|negotiable|a choice|a matter of choice|up for debate) > is compulsory
(is|are) not (permitted|allowed|ok|okay|acceptable|legal) not to > is compulsory to
${ILL} not to > compulsory to
^ not _ (is|are|shall be|will be) (now)? ${ILL} > $1 is compulsory
(it)? (shall|should|must|will) (not|never|no longer) be ${ILL} > is allowed
(is|are) (not|no longer|never) ${ILL} > is allowed
^ there (shall|must|will|should|can|may) be (absolutely)? no > no
^ there (is|are) (to be)? (absolutely)? no > no
^ (there (shall|must|will|should|can|may|is to) be)? neither _ nor > no $1 or
^ there (is|are) (to be)? neither _ nor > no $1 or
not (a single|a solitary|one single|one) > no
no single > no
(the|a|any|every)? (man|person|woman|citizen|resident|fellow|soul|one) who > whoever
(he|she|him|they) who > whoever
(a|any) (man|person|woman|citizen|resident) > anyone
(not a soul|not one person|none of you|no person|nobody at all) > nobody
(the)? [selling|buying|killing|keeping|owning|brewing|baking|making|feeding|hoarding|breeding|importing|exporting|stealing|catching|hiring|playing|ringing|eating|smoking|throwing|cleaning|carrying] of > $1
the sun (has set|sets|goes down|is down|has gone down|set) > sunset
the sun (has risen|rises|comes up|is up|has come up) > sunrise
it (is|gets|has got|has become|becomes|goes|turns) dark > dark
it (is|gets|becomes) light > sunrise
(once|when|whenever|as soon as) [sunset|sunrise|dark] > after $1
while dark > after dark
(once|when|after|as soon as) the clock strikes > after
(until|till|before) the clock strikes > before
in the (dead|middle) of (the)? night > at night
(all day and all night|all day and night|day and night|night and day|round the clock|around the clock|at all hours|all hours|at every hour|24 hours a day|at any hour|all day every day|every hour of the day) > allday
(day or night|night or day|by day or by night|by day and by night) > at any time
(on any day of the week|on any day|any day of the week) > at any time
(anything baked|baked goods|baked things|anything from the oven) > bread , cake or pies
(no|not) (longer|later) than > no more than
(no|not) (earlier|sooner) than > not before
[bucket|buckets|pail|pails] of water > $1
[raise|increase|raises] (its|their|his|her|your) [price|prices|rent|rents] > $1 $2
(for|over|during|at|on) (the)? christmas (day|eve|time)? > on festivals
(shall|must|should|will|is to|are to) be [sold|bought|made|baked|brewed|kept|used|worn|given|served] only > may be $1 only
(shall|must|should|will|is to|are to) only be > may only be
all day long > all day
all night long > all night
(main|high) (street|road|st) > street
(the)? town (square|centre) > the square
(at|for) (a sum|a price|prices|sums) > for
(any)? (greater|higher|more|dearer) than > more than
in excess of > more than
any more than > more than
(i am|we are) (hereby)? (offering|paying|giving) > pay
(i|we) (will|shall) (pay|give|offer) > pay
(the town) (is|shall be|will be) (paying|to pay) > the town pays
(is|are|has been|have been|was|were) (being)? (hereby|now)? (done away with|struck out|abolished|repealed|cancelled|scrapped|withdrawn|revoked|lifted|void) > is repealed
(shall|should|will|must|to) (be)? (hereby)? (done away with|struck out|abolished|repealed|cancelled|scrapped|withdrawn|revoked|lifted) > is repealed
(having|with|carrying) no (job|work) > out of work
who (has|have) (no|not a) (job|work) > out of work
those (without|with no) (work|a job|jobs) > unemployed
those out of work > unemployed
(just|only) (the once|once) > once
[open|close|shut|opens|closes|shuts] (its|their|his|her|the) (door|doors|gate|gates|shutters) > $1
[be|is|are] abroad > $1 out
(close|closes|closing|shut|shuts|shutting) late > open late
[must|shall|should|will|may] not go unpunished > must be punished
one another > eachother
for (each|every|an|any) (act|acts|case|instance) of > for
be present at > be at
[go|goes|going|come|comes|rise|rises|be|increase] [up|down] in price > $1 $2
[rise|rises|increase|increases] in price > $1
for (the whole|all|the entirety) of [the|monday|tuesday|wednesday|thursday|friday|saturday|sunday] > on $1
(be)? (employed|hired|taken on) for [less|more] than > be paid $1 than
[strike|strikes|hit|hits|punch|punches|beat|beats|slap|slaps] (another|another person|somebody|someone|anyone|others) > fight
[reports|report|reporting] (a|any|every|the)? (theft|thefts|robbery) > $1 a thief
sent (off|out of|away from) (the|this|our) (island|town) > shipped out
(the|all|any)? sale of > selling
(the|all|any)? purchase of > buying
^ all [dancing|singing|shouting|gambling|fighting|fishing|smoking|swearing|begging|selling|trading|hunting|working|sleeping|whistling|drinking|noise|music|work|trade] > $1
^ let [every|each|all] _ be > $1 $2 shall be
licence costing > licence which costs
[is|are|be] (fixed|set|held|pegged) at > $1
at (once|a time|the same time|any one time) > together
(be|stay) (up|awake) by > be awake by
(if|when|whenever)? you are caught with _ you lose it > anyone caught with $1 loses it
if (you|anyone|someone|they) (are|is|get) caught with > anyone caught with
sell short (weight|weights|measure|measures) > cheat
give short (weight|measure|change) > cheat
bringing _ in by (sea|ship|boat) > importing $1
[may|must|not|never|can] come (in|into|to) (the|this|our)? town > $1 enter the town
[may|must|not|never] come in > $1 enter the town
[may|must|not|never|to] let (out)? [house|houses|rooms|homes] > $1 rent out $2
letting (out)? [house|houses|rooms|homes] > renting out $1
^ the town gives > give
[fire|fires|firing|sack|sacking] [someone|anyone|somebody|anybody|people|staff|workers] > dismiss anyone
^ the town [must|shall|will|should] give > give
[making|make|makes] a noise > $1 noise
[people|those|anyone] without work > unemployed
[may|must|shall] (not)? charge for [bread|fish|ale|gin|beer|food|water|wine|meat|cake|wood|cloth] > $1 not take money for $2
(may|shall|must) charge for _ > may take money for $1
and then only > and
[may|shall|must|can|should|will] not under any circumstances > $1 not
(as|so) long as > if
provided (that)? > if
[be|is|are] put to work > $1 working
[must|shall|should|may|can|will] not be working > $1 not work
[must|shall|should|may|can|will] be working > $1 work
`;
/** One line's left side, as steps. */
function steps(src) {
  const t = src.match(/[()[\]|?^_]|[^\s()[\]|?^_]+/g) ?? []; let i = 0;
  const alt = (end) => { const o = [[]]; for (; t[i] !== end; i++) { if (t[i] === '|') o.push([]); else if (t[i] === '(') { i++; o.at(-1).push({ alt: alt(')') });
    if (t[i + 1] === '?') { i++; o.at(-1).at(-1).opt = true; } } else o.at(-1).push({ w: t[i] }); } return o; };
  const o = []; for (; i < t.length; i++) { const x = t[i];
    if (x === '^') o.push({ start: true }); else if (x === '_') o.push({ wild: true });
    else if (x === '(' || x === '[') { i++; const e = { alt: alt(x === '(' ? ')' : ']'), keep: x === '[' }; if (t[i + 1] === '?') { i++; e.opt = true; } o.push(e); }
    else o.push({ w: x }); }
  return o;
}
const RULES = TURNS.trim().split('\n').map((l) => { const [a, b] = l.split(' > '); return { a: steps(a), b: b.split(' ') }; });
/** How far these steps reach from word i, with what they kept: [next word, kept], or null. */
function follow(T, s, i, kept = []) {
  if (!s.length) return [i, kept]; const [x, ...rest] = s;
  if (x.start) return T.slice(0, i).every((t) => t.stop) ? follow(T, rest, i, kept) : null;
  if (x.mark !== undefined) return follow(T, rest, i, [...kept, T.slice(x.mark, i)]);
  if (x.w) return T[i]?.w === x.w ? follow(T, rest, i + 1, kept) : null;
  if (x.wild) { for (let j = i + 1; j <= i + 4 && j <= T.length && !T[j - 1].stop; j++) { const r = follow(T, rest, j, [...kept, T.slice(i, j)]);
    if (r) return r; } return null; }
  for (const q of x.alt) { const r = follow(T, [...q, ...(x.keep ? [{ mark: i }] : []), ...rest], i, kept); if (r) return r; }
  return x.opt ? follow(T, rest, i, kept) : null;
}
/** The words of a text, set straight. */
export function straighten(T0) {
  let T = T0;
  for (const { a, b } of RULES) for (let i = 0, n = 0; i < T.length && n < 6; i++) {
    const hit = follow(T, a, i); if (!hit || hit[0] === i) continue; const [j, kept] = hit, from = T[i].a, to = T[j - 1].b;
    T = [...T.slice(0, i), ...b.flatMap((w) => (w[0] === '$' ? kept[+w[1] - 1] ?? [] : [{ w, a: from, b: to }])), ...T.slice(j)]; n++;
  }
  return T;
}
/** Every plain word in the table, for the spelling. */
export const TURNED = [...new Set(TURNS.match(/[a-z]+/g))];

const AUX = new Set(['may', 'shall', 'must', 'can', 'should', 'will', 'is', 'are']), FLAT = ['never', 'under no circumstances', 'at no time', 'on no account',
  'by no means', 'in no case', 'in no circumstances', 'at no point', 'no longer'].map((x) => x.split(' '));
const word = (w, t) => ({ w, a: t.a, b: t.b });
/** The same words in the order people speak them, for a law that begins with its end: "Only on Fridays may fish be sold", "Let no loaf go for". */
export function swung(T0) {
  const T = T0.slice(T0.findIndex((t) => !t.stop)), o = [], w = (i) => T[i]?.w, put = (...l) => { const x = l.flat().filter(Boolean); if (x.every((t) => t.w)) o.push(x); };
  if (T.length < 4) return o; const each = (from, most, f) => { for (let n = 1; n <= most && from + n < T.length && !T[from + n - 1].stop; n++) f(T.slice(from, from + n), T.slice(from + n)); };
  for (const l of FLAT) if (l.every((x, i) => w(i) === x) && AUX.has(w(l.length))) { const aux = T[l.length];
    each(l.length + 1, 5, (who, rest) => put(who, aux, word('not', T[0]), rest)); }
  const but = w(0) === 'on' && w(1) === 'no' && /^days?$/.test(w(2)) && /^(?:but|except|save)$/.test(w(3)), until = w(0) === 'not' && /^(?:until|before)$/.test(w(1));
  if (w(0) === 'only' || but || until) { const k = T.findIndex((t, i) => i > 1 && i < 14 && AUX.has(t.w)), lead = T.slice(but ? 4 : until ? 2 : 1, k);
    if (k > 1 && lead.length) each(k + 1, 4, (who, rest) => (until ? put(who, T[k], word('not', T[0]), rest, word('before', T[1]), lead)
      : put(who, T[k], word('only', T[0]), rest, but ? [word('on', T[0]), ...lead] : lead))); }
  if (w(0) === 'let' && w(1) !== 'us') each(1, 5, (who, rest) => { if (who[0].w === 'no' || who[0].w === 'nobody') put(who, word('may', T[0]), rest);
    else put(who, word(rest[0].w === 'be' ? 'must' : 'may', T[0]), rest); });
  return o;
}
