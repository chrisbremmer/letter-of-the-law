// What people type in the second week: a reward with something behind it ("at most five each", "only wild ones", "fine for cheats: 30
// shillings"), a word about the reward that stands, two whole laws in two sentences, and one ban for several deeds. The game writes such
// lines on its own mends, so the clerk must be able to read them. For clerk.js; it answers only when it understood every part or can name it.
import { faults } from './check.js';
import { plain } from './plain.js';
import { penaltyOf } from './penalty.js';
import { doing } from './literal.js';
import { nounsIn } from './offline/nouns.js';
import { habitOk, validateRule } from './rules.js';
import { BEASTS } from './plain-verbs.js';
import { OBJ } from './words.js';

const NUM = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');
const count = (s) => +s || NUM.indexOf(String(s).toLowerCase()) + 1, N = `(\\d+|${NUM.join('|')})`;
const CHEAT = '(?:cheats?|cheating|cheaters?|liars?|lying|breed(?:ing|ers)|tame ones|(?:a |any |every )?(?:false|fake|untrue|wrong|lying) (?:ones?|reports?|claims?|accusations?))';
const FINE = new RegExp(`^(?:the |a |and )*(?:fine|penalty)(?: for ${CHEAT})?(?: is| of|:)* (.+)$|^(?:(?:${CHEAT}|(?:any ?one|whoever) (?:who )?(?:cheats|lies|breeds them)) )` +
  '(?:(?:is|are|will be|gets?) fined|costs?|pays?) (.+)$', 'i');
const EACH = '(?:per|a|an|each|every|for each|for every|from each|from every|from any one)',
  HEAD = '(?:person|head|man|woman|citizen|seller|catcher|household|house|home|family)', SPAN = '(?:day|week)';
const LIMIT = new RegExp(`^(?:but |and |the town pays for |only |we pay for |with )*(?:at most|no more than|not more than|up to|a maximum of|maximum(?: of)?|max|a limit of|only)? ?${N}(?: ([a-z]+?s?))??((?:,? (?:${EACH} (?:${HEAD}|${SPAN})|each|weekly|daily))+)$`, 'i');
const WILD = new RegExp('^(?:but |and |if )*(?:only )?(?:for |the |pay for )*(?:ones?|those|wild ones|rats?|[a-z]+s)?(?: ?(?:that|which|if|they|you|people)?(?: (?:are|were|was|is))?)? ?' +
  '(?:(?:not|never) (?:ones )?(?:(?:you|they|people|anyone) )?(?:bred|raised|farmed|born)\\b.*|(?:caught|found|taken|trapped|picked up)(?: (?:alive|dead|by hand))?' +
  '(?: (?:in the (?:street|streets|open|wild|town)|outdoors|outside|out of doors))|wild(?: ones)?(?: only)?)$', 'i');
const TAME = /^(?:but |and )*(?:not|never|nothing|no money|no pay|no reward)(?: (?:for|to))?(?: the)?(?: ones?| those|(?: \w+)?)(?: (?:that|which))?(?: (?:you|they|people|were|was|are|have been))* (?:bred|raised|farmed|born)\b.*$/i;
const NO_BREED = /^(?:but |and )*(?:no|nobody may|no ?one may|you may not|never) (?:breeding|breed)(?: (?:them|any|it|(\w+)))?$/i;

/** A sentence that is one law and nothing else, or null. */
const sure = (text, book) => { const o = plain(text, { book })?.options ?? [], c = o.length === 1 && !o[0].soft && !o[0].guess && o[0];
  return c && (c.rules.length || c.changes.length) && !c.rules.some((r) => r.act === 'custom') && !faults(c, text, true).way ? c : null; };
const pensOf = (s, facts, book) => { const p = penaltyOf(s.replace(/^(?:a )?(?:fine|penalty) of /i,
  '').replace(/^(?=\d|a |an |one|two|three|four|five|six|ten|half)/i, 'pay '), facts, book); return p && !p.near ? p : null; };
const ok = (r) => !validateRule(r).length;
const reply = (o) => ({ rules: [], changes: [], left: [], guesses: [], read: true, ...o });
const single = (w) => nounsIn(w).find((n) => OBJ[n.key])?.key;

/** The rider in the reward, or beside it. False when he cannot make it out. */
function ride(c, bag, facts, book) {
  const r = bag.rules[0], fine = FINE.exec(c); if (fine) { const p = pensOf(fine[1] ?? fine[2], facts, book); if (!p) return false;
    // where nobody can cheat there is nobody to fine
    if (r.act !== 'report' && r.that !== 'loose') return false; r.pen = p.pen; if (p.note) bag.guesses.push(p.note); return true; }
  const wild = WILD.test(c) || TAME.test(c); if (wild) { if (r.act !== 'surrender' || !BEASTS.has(r.obj)) return false; r.that = 'loose';
    bag.guesses.push('That makes them wild ones. I judge it by looking.'); return true; }
  const m = LIMIT.exec(c); if (m) { if (r.act !== 'surrender' || (m[2] && !/^(?:ones?|of them|times?)$/.test(m[2]) &&
    single(m[2]) !== r.obj)) return false;
    const cap = { do: 'cap', act: 'surrender', obj: r.obj, amt: { n: count(m[1]), unit: 'item', per: /\bday|daily/i.test(m[3]) ? 'day' :
      'week' } }; if (/house|home|family/i.test(m[3])) cap.amt.each = 'household';
    if (!/\b(?:day|week|weekly|daily)\b/i.test(m[3])) bag.guesses.push('You did not say how often. I have put every week.');
      if (!ok(cap)) return false; bag.rules.push(cap); return true; }
  const b = NO_BREED.exec(c); if (b && BEASTS.has(r.obj) && (!b[1] || single(b[1]) === r.obj)) { bag.rules.push({ do: 'ban', act: 'breed',
    obj: r.obj }); return true; }
  const who = /^(?:but |and )*only (?:from|to|for|by) (?:the |a |an )?([a-z ]+)$/i.exec(c) ??
    /^(?:from|to|for|by) ([a-z ]+) only$/i.exec(c); if (who) { const f = sure(`${who[1]} may not sell bread`, book)?.rules[0]?.who;
      if (!f || r.who) return false;
    r.who = f; return ok(r); }
  return false;
}
const PARTS = /\s*[.;]\s+|\s*,\s*(?=(?:but|and|only|at most|no|not|max\w*|up to|one|two|three|four|five|six|ten|\d)\b)|\s+(?:but|and)\s+(?=(?:only|at most|no|not|nobody|never|max\w*|up to)\b)/i;
/** "Two shillings for every wild rat, at most five per person per week. Fine for cheats: 30 shillings." */
function reward(text, book, facts) {
  let l = text.split(PARTS).filter(Boolean).map((x) => x.replace(/[\s.,;]+$/, '')); let head = l[0];
  // "that was not bred at home", "sold by a baker"
  const tail = /^(.+?) ((?:that|which) (?:was|were|are|is) (?:not |never )?(?:bred|raised|farmed|caught|found)\b.*|(?:caught|found|trapped) (?:in the street|in the streets|outdoors|outside|in the wild))$/i.exec(head) ??
    /^(.+?) ((?:sold|made|brought|caught|baked|handed in|brought in) )?(by|from) (?:a |an |the |every )?([a-z]+)$/i.exec(head);
  if (tail) { const by = tail[4]; if (sure(tail[1] + (by && tail[2] ? ` ${tail[2].trim()}` : ''), book)?.rules[0]?.do === 'bounty') {
    head = tail[1] + (by && tail[2] ? ` ${tail[2].trim()}` : ''); l = [head, by ? `only from ${by}s`.replace(/ss$/, 's') : tail[2],
      ...l.slice(1)]; } }
  if (l.length < 2) return null; const base = sure(head, book); if (!base || base.rules.length !== 1 || base.rules[0].do !== 'bounty' ||
    base.changes.length) return null;
  const bag = reply({ rules: [structuredClone(base.rules[0])], left: [...base.left], guesses: [...base.guesses] });
  // the wild ones first: a fine needs them
  const rest = l.slice(1).sort((a, b) => FINE.test(a) - FINE.test(b)); let n = 0;
    for (const c of rest) { if (ride(c, bag, facts, book)) n++; else bag.left.push(`I have left out “${c}”.`); }
  return n && bag.rules.length < 5 && bag.rules.every(ok) ? bag : null;
}
/** A word about the reward that stands: its price, its fine, how many, or which ones. */
function standing(text, book, facts) {
  const s = text.replace(/[\s.!]+$/, ''), paid = book.filter((l) => !l.asleep && l.rules.length === 1 && l.rules[0].do === 'bounty'),
    of = (obj) => paid.find((l) => l.rules[0].act === 'surrender' && l.rules[0].obj === obj), alter = (l, set) =>
    reply({ changes: [{ op: 'amend', find: { id: l.id }, set }] });
  let m = /^(?:only )?(?:pay|make it|give) (?:only )?(.+?) (?:instead|from now on|now)$/i.exec(s) ?? /^(.+?) instead$/i.exec(s);
    if (m && paid.length === 1) { const amt = sure(`${m[1]} for every rat`, [])?.rules[0]?.amt;
      return amt ? alter(paid[0], { amt }) : null; }
  m = FINE.exec(s); if (m) { const l = (/report|accus/i.test(s) ? null : paid.find((x) => x.rules[0].that === 'loose')) ??
    (/cheat|lia|lying|false|fake|untrue|report/i.test(s) ? paid.find((x) => x.rules[0].act === 'report') : null), p = l && pensOf(m[1] ??
      m[2], facts, book);
    return p ? { ...alter(l, { pen: p.pen }), guesses: p.note ? [p.note] : [] } : null; }
  // a true report is one that is not false, so a false one costs
  m = /^(?:the town pays |pay )?(.+?) for (?:every|each|a|any) (?:true|honest|correct|good) report$/i.exec(s);
    if (m) { const amt = sure(`${m[1]} for every rat`, [])?.rules[0]?.amt, l = paid.find((x) => x.rules[0].act === 'report');
    return amt && reply({ rules: [{ do: 'bounty', act: 'report', amt, pen: { kind: 'fine', n: 10 } }], changes: l ? [{ op: 'repeal', find:
      { id: l.id } }] : [], guesses: ['A false one costs ten shillings. The figure is mine.'] }); }
  m = LIMIT.exec(s.replace(/^the town (?:only )?pays for /i, '')); const kind = m && single(m[2] ?? '');
    if (kind && of(kind) && (/^the town|\bpays? for\b|\bfrom\b|\bper (?:person|head)\b/i.test(s))) {
    const cap = { do: 'cap', act: 'surrender', obj: kind, amt: { n: count(m[1]), unit: 'item', per: /\bday|daily/i.test(m[3]) ? 'day' :
      'week' } }; if (/house|home|family/i.test(m[3])) cap.amt.each = 'household'; return ok(cap) ? reply({ rules: [cap] }) : null; }
  // "only pay for rats caught outdoors", "no money for rats that were bred at home"
  m = /^(?:we |the town )?(?:will |shall |should )?(?:only )?(?:pays? )?(?:only )?for (?:the )?(?:wild )?(\w+)(?: (?:that|which|if))?,? (.+)$/i.exec(s) ?? /^(no (?:money|pay|payment|bounty|rewards?)) for (?:the )?(\w+) (.+)$/i.exec(s); if (!m) return null;
  const no = m.length > 3, obj = single(no ? m[2] : m[1]), l = obj && of(obj), said = (no ? m[3] : m[2]).split(/, ?(?=not )/);
    if (!l || !BEASTS.has(obj) || (!no && !/\bonly\b/i.test(s) && !/\bnot\b/i.test(s))) return null;
  const bred = /\b(?:bred|raised|farmed|born)\b/i; if (no ? !bred.test(m[3]) || /\bnot\b/i.test(m[3]) : !said.every((x) => WILD.test(x) ||
    TAME.test(x) || /^(?:you|they|people) (?:have |has )?caught$/i.test(x))) return null;
  return l.rules[0].that === 'loose' ? null : reply({ rules: [{ ...l.rules[0], that: 'loose' }], changes: [{ op: 'repeal', find: { id:
    l.id } }], guesses: ['That makes them wild ones. I judge it by looking.'] });
}
/** "One shilling for every rat. Nobody may breed rats.": two laws, and each of them certain. */
function pair(text, book) {
  const l = text.split(/\s*[.;]\s+/).map((x) => x.replace(/[\s.!]+$/, '')).filter(Boolean);
    if (l.length !== 2 || l.some((x) =>
      /\b(?:it|them|they|their|otherwise|instead|so|then|this|that|these|those|he|she|same|also)\b/i.test(x))) return null;
  const o = l.map((x) => sure(x, book)); if (o.some((x) => !x || x.rules.length > 1 || x.changes.length > 1 || (x.rules.length &&
    x.changes.length))) return null;
  // two that touch the same act may be one law and its exception
  const [a, b] = o.map((x) => x.rules[0]); if (a && b && a.act === b.act) return null;
    const all = reply({ rules: o.flatMap((x) => x.rules), changes: o.flatMap((x) => x.changes), left: o.flatMap((x) => x.left), guesses:
      o.flatMap((x) => x.guesses)});
  return all.changes.length > 1 ? null : all;
}
/** "Nobody may breed, buy or sell rats": as many bans, and the deed the town does not know is named. */
function deeds(text, book) {
  const m = /^(nobody|no ?one|no \w+|(?:the |all )?\w+) (may not|must not|cannot|can not|may|can|must) ((?:\w+, )*\w+),? (or|and|nor) (\w+) ((?:a |an |any |the )?[\w ]+?)[\s.!]*$/i.exec(text); if (!m || (!/^no/i.test(m[1]) && !/not$/i.test(m[2]))) return null;
  const verbs = [...m[3].split(/, */), m[5]].map((v) => v.toLowerCase()); if (verbs.length > 4 || !nounsIn(m[6]).length) return null;
  const got = verbs.map((v) => [v, sure(`${m[1]} ${m[2]} ${v} ${m[6]}`, book)]), run = got.filter(([, c]) => c && c.rules.length === 1 &&
    !c.changes.length && c.rules[0].do === 'ban'), lost = got.filter((x) => !run.includes(x)).map(([v]) => v);
  if (run.length < 2 || (lost.length && !habitOk(`${doing(lost[0]) ?? lost[0]} ${m[6]}`))) return null;
    const rules = run.map(([, c]) => c.rules[0]); return reply({ rules, left: lost.map((v) => `I have left out “${v}”.`), some: true });
}
/** The law, or null. facts and book are the clerk's. */
export function mended(text, { book = [], facts = null } = {}) {
  const s = String(text).replace(/[’]/g, "'").trim(); if (s.length > 160) return null;
  return (/\b(?:for|per)\b/i.test(s) ? reward(s, book, facts) : null) ?? standing(s, book, facts) ?? (/[.;] /.test(s) ? pair(s, book) :
    null) ?? (/ (?:or|nor|and) /i.test(s) ? deeds(s, book) : null);
}
