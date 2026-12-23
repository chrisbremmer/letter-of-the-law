// First pass, before plain.mjs: things a law can do that no reader hears. English in, English out, plus a flag for text that no rule can hold.
// Each line is a kind of wording, not one law: second thoughts, double negatives, shares, two bounds, closed places, "if you do, you sweep".
const N = String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)`, COIN = String.raw`(?:coins?|penn(?:y|ies)|pence|shillings?|crowns?)`;
const GD = String.raw`(?:bread|loaves|flour|grain|fish|meat|ale|beer|wine|food|milk|cheese|salt|wood|cloth|rope|medicine|candles?|goods)`;
const WHO = String.raw`(?:everyone|bakers?|fishers?|merchants?|publicans?|landlords?|tenants?|guards?|farmers?|sailors?|millers?|carpenters?|smiths?|priests?|musicians?|teachers?|butchers?|dockers?|beggars?|children|kids|adults?|visitors?|the rich|the poor|the old|the elderly|the unemployed|workers?|parents?|widows?|newcomers?|shopkeepers?|employers?)`;
const CHORE = String.raw`(?:sweep|scrub|clean|wash|mop|muck out|peel|shovel|polish|dig)`;
const rx = (s, f = 'gi') => new RegExp(s.replace(/\bNUM\b/g, N).replace(/\bCOIN\b/g, COIN).replace(/\bGD\b/g, GD).replace(/\bWHO\b/g, WHO).replace(/\bCHORE\b/g, CHORE), f);

// Second thoughts: what comes after "actually no" replaces what came before. "It" still means the thing first named.
const TURN = /(?:^|[.;,!?-]|\s)\s*(?:(?:actually|wait|oh|hang on|hold on|on second thoughts?|or rather|no)[, ]+)+(?:no|wait|not|actually|make (?:it|that)|scratch that|forget that|rather)\b[\s,.:;-]*|[.;,!?-]\s*(?:scratch that|strike that|forget (?:that|i said that)|cancel that|on second thoughts?|correction|or rather|i mean(?! it\b))\b[\s,.:;-]*/i;
function second(t) {
  const m = t.match(TURN); if (!m || m.index < 8) return t;
  const was = t.slice(0, m.index), now = t.slice(m.index + m[0].length).trim(); if (now.split(/\s+/).length < 3 || !/[a-z]{3}/i.test(now)) return t;
  const it = was.match(/\b(?:the|all|every|any) [a-z]+\b/i)?.[0];
  return it ? now.replace(/\b(?:it|them|that)\b/i, it) : now;
}
const HALF = { half: 50, 'a half': 50, 'a third': 33, 'a quarter': 25, 'a tenth': 10, 'a fifth': 20 };
const FIX = [
  // two negatives make an order
  [/\b(?:nobody|no one|no person) (?:is |are )?(?:allowed|permitted|free) (?:to not|not to) (?=\w)/gi, 'everyone must '], [/\b(?:nobody|no one|no person) (?:may|can|shall|must) (?:not |refuse to |fail to |neglect to |forget to |avoid )(?=[a-z]+)/gi, 'everyone must '],
  [/\b(?:it is|it's) (?:illegal|forbidden|against the law|a crime|not allowed) (?:to not|not to|to refuse to|to fail to) (?=\w)/gi, 'everyone must '], [/^\s*((?:all |every |the )?[a-z]+) (?:may|can|must) not (?:refuse to|fail to|neglect to|forget to) (?=\w)/i, '$1 must '],
  // a place that is not a shop closes to people, not for trade
  [/\b(?:the )?(hill|beach|square|harbour|docks|streets?|granary|lighthouse|well|courthouse) (?:is|are|shall be|will be|must be|to be|stays?)(?: now)? (?:closed|shut|off[- ]limits|out of bounds)\b(?: to (?:everyone|everybody|all|the public))?/gi, 'nobody may enter the $1'],
  // shares of a price
  [rx(String.raw`\b(?:the )?(rent|GD) (?:is|are|costs?|should be|must be|shall be|will be|goes for|sells for|at) (?:at )?half(?:[- ]price| the price| cost| the cost| as much)?\b(?! (?:of|the|full|empty))`), (m, g) => `the town pays 50 percent of the ${/rent/i.test(g) ? 'rent' : `cost of buying ${g}`}`],
  [rx(String.raw`\b(?:half[- ]price|half off) (rent|GD)\b`), (m, g) => `the town pays 50 percent of the ${/rent/i.test(g) ? 'rent' : `cost of buying ${g}`}`],
  [rx(String.raw`^\s*((?:the |all )?WHO) (?:get|gets|earn|earns|are paid|is paid|shall get|must get|must be paid) (?:paid )?(?:double|twice)(?: the)?(?: (?:pay|wages?|money))?(?: for work(?:ing)?)?\b`, 'i'), 'the town pays $1 100 percent for work'],
  [rx(String.raw`(?<!\b(?:second|third|fourth|fifth|next|last) )\b(GD) (?:is|costs?|will cost|must cost|should cost)(?: at)? (?:double|twice)(?:[- ]price| the price| as much| the cost)?\b`), '$1 is taxed at 100 percent'],
  [rx(String.raw`\b(toll|tax|duty|levy) of (?:one|1) (?:in|out of|for)(?: every)? (five|5|ten|10|twenty|20)\b(?: (?:items?|parts?))?`), (m, a, n) => `${a} of ${{ five: 20, 5: 20, ten: 10, 10: 10 }[n.toLowerCase()] ?? 5} percent`],
  [rx(String.raw`\b(fishers?|bakers?|farmers?|millers?) (?:must|shall|have to|has to) (?:give|hand over|pay|surrender) (half|a half|a third|a quarter|a tenth|a fifth)(?: of)? (?:of )?(?:their|the|his|every) (?:catch|fish|bread|harvest|grain|flour|earnings)(?: to the (?:granary|town|court|courthouse|magistrate))?`), (m, w, h) => `${w} must pay a tax of ${HALF[h.toLowerCase()]} percent on ${/fish/i.test(w) ? 'fishing' : 'earnings'}`],
  [/\bif (?:you've got|you have|they have|they've got) (?:kids|children|a (?:child|family|kid))\b/gi, 'for parents'], [/(\bfor parents) (or|and) (?:if )?(?:you're|you are|they're|they are) (?:out of work|unemployed|jobless)\b/gi, '$1 and the unemployed'], [/\bif (?:you're|you are|they're|they are) (?:out of work|unemployed|jobless)\b/gi, 'for the unemployed'],
  // free for some
  [rx(String.raw`^\s*free (GD) for ((?:the |all )?WHO|anyone (?:under|over) \w+)\b`, 'i'), '$1 must cost $2 0 coins'],
  // a floor and a ceiling in one breath
  [rx(String.raw`^\s*([^.;]{4,60}?) (?:for )?(?:at least|no less than|not less than|a minimum of) (NUM)(?: COIN)?,? (?:and|but) (?:for )?(?:at most|no more than|not more than|a maximum of|up to) (NUM) (COIN)`, 'i'), '$1 for at least $2 $4. $1 for at most $3 $4'],
  // carrying, holding, having: the language can only ask what someone owns
  [rx(String.raw`\b(unless|except when|except if) (?:they|he|she|it|you)(?:'re| are| is)? (?:carrying|holding|bringing(?: in)?|loaded with|laden with|full of) (?:the |any |some )?(GD)\b`), '$1 they own $2'],
  // do it and you do chores: town labour
  [rx(String.raw`[.;,] ?(?:and )?(?:if you (?:do|don't|make|are|break)\b[^.;,]{0,30}?|(?:anyone|whoever|those|people) (?:who |caught |making |breaking |doing |found |still |left )[^.;,]{0,30}?|offenders|culprits|or(?: else)?),? (?:you |they |he )?(?:must |will |shall |have to |has to |get to )?CHORE(?:s|es)? (?:the |all the |every )?[a-z]+(?: [^.;,]{0,40})?(?=[.;!]|$)`), ', or work for the town'],
  // steps of punishment that cannot be written
  [/[.;,] ?(?:for (?:a|the) )?(?:first|1st) (?:offen[cs]e|time)[^.;]*?\b(?:second|2nd)\b[^.;]*/gi, '', 'what each repeat offence costs'],
];
// Nothing on the books can hold these: a count below nothing, an hour that no clock has, an order about the past.
const PAST = /\b(?:yesterday|last (?:night|week|month|year|winter|summer|spring|autumn))\b/i;
export const impossible = t => /(?:^|[\s(])[-\u2212\u2013]\d/.test(t) && !/\d\s*[-\u2212\u2013]\d/.test(t) && !/(?:^|\n)\s*-\d/.test(t) || /\b(?:minus|negative) (?:\d|one|two|three|four|five|ten)/i.test(t) || /\b(?:2[5-9]|[3-9]\d):\d\d\b|\b\d{1,2}:[6-9]\d\b/.test(t) || /\b(?:2[5-9]|[3-9]\d) ?o'?clock\b|\b(?:1[3-9]|[2-9]\d) ?(?:am|pm)\b/i.test(t)
  || PAST.test(t) && /\b(?:was|were|had|did)\b/i.test(t) && !/\b(?:must|shall|may|will|can|is|are)\b/i.test(t);
export function mend(text) {
  const cut = []; let t = String(text ?? '').replace(/[\u2019\u2018`]/g, "'").replace(/\s+/g, ' ').trim(); const bad = impossible(t);
  t = second(t);
  for (const [re, to, lost] of FIX) { const n = t.replace(re, to); if (n === t || !/[a-z]{3}.*[a-z]{3}/i.test(n)) continue; t = n; if (lost) cut.push(lost); }
  return { text: t, cut, bad };
}
