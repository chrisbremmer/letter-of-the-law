// More patterns of everyday laws, for plain.js, by what people do with them: allow, reward a deed in passing, set a price between two sums,
// protect, rest, undo, and ask for habits. Written as at the head of plain-laws.js.
// Three marks go to clerk.js. free: a clause that allows, or orders nothing. It is never a law; the clerk looks in the book for what
// stands in its way. soft: this is near, and he asks. notes: what he filled in.
import { all, BEASTS, HELD, LEAST, MOST, OVER, UNDER, WARES } from './plain-verbs.js';
import { banned, BE, clause, crime, doneFor, DUTY, earn, FINED, give, ILLEGAL, kindFind, kindOf, LIMIT, nobody, paidFor, pays, poll, price, punish, REPEAL,
  share, shut, strike, tax, taxed, within, X } from './plain-laws.js';
import { each, HOUSE, omit } from './plain-parts.js';
import { OBJ } from './words.js';

const NEEDLESS = '(optional|voluntary|not needed|not necessary|up to (you|them|each)|a matter of choice)';
const YOU = '(they|he|she|you|it|then they|then you|then he)', GET = '(gets|get|earns|earn|receives|receive|wins|win|is paid|are paid|' +
  '(will|shall|should|must|can|to) (get|earn|receive|have|be paid|be given))', WE = '(we|i|the town|the clerk|the magistrate) (will|shall|must|should)?',
  WHEN = '(if|when|whenever|each time|every time|any time|where)', CAN = '(may|can|could|might|(is|are|shall be|will be) (allowed|permitted|free|welcome|entitled|able) to)',
  FINE = '(allowed|permitted|legal|fine|ok|okay|acceptable|lawful|welcome|all right)', NEED = '(need not|(is|are) (not|no longer) (forced|required|obliged|made|expected|bound) to|no longer (need|needs|have|has) to|do not (need|have) to|does not (need|have) to|' +
  '(is|are|shall be) not (required|obliged|forced|compelled) to|no longer (need|needs|have|has) to|(must|shall|should) not have to|(is|are) under no obligation to)',
  TOLL = '(must|shall|should|will|has to|have to|needs to|need to|is to|are to)?';
/** What is allowed, as the ban that would be in the way. order: as the duty that would be. */
const unshut = (shops) => ({ ...shut(shops), closing: false });
const free = (d, order) => (!d || Array.isArray(d) || !d.rules ? null : { free: { ...d, ...(order && { order: true }) } });
const may = (who, dos) => free(clause('ban', who, dos)), at = (who, where) => may(who, [{ act: 'goto', at: where }]);
const soft = (d, ...notes) => (d && !Array.isArray(d) ? { ...d, soft: true, notes: [...(d.notes ?? []), ...notes] } : d);
const person = (s) => (s.no || s.only || s.every || s.shop ? null : s), one = (w) => (w.dos.length === 1 ? w.dos[0] : null);
const paid = (w, m) => (one(w) ? doneFor(one(w), m, w.who) : null);
/** "2 shillings if you catch a rat": paid for a deed, or owed for an offence. For the rest he asks. */
const either = (w, m) => { const v = one(w); if (!v) return null; if (FINED.includes(v.act) || w.caught) return punish(w.dos, w.who, { pen: { kind: 'fine', m } });
  const p = doneFor(v, m, w.who); return ['kill', 'catch', 'surrender', 'report', 'make', 'fish', 'clean'].includes(v.act) ? p : [p, pays(w.dos, w.who, m)].flat().filter(Boolean); };
const spare = (t) => (all(t.obj, BEASTS) || t.obj === 'fish' ? { mode: 'ban', rules: [{ act: 'kill', obj: t.obj }] } : null);
const custom = (h, mode, who = {}, more = {}) => ({ mode, rules: [{ act: 'custom', ...omit(who, 'no', 'only', 'every', 'each', 'shop'), words: h.words }],
  subject: true, custom: true, said: { mode, who }, ...(h.known && { known: true }), ...(h.guess && { guess: true }), ...(((h.ours && !h.known) || h.guess) && { soft: true }), ...more });
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], NAME = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const rest = (who, days) => ({ mode: 'ban', rules: [{ act: 'work', ...omit(who, 'every', 'each', 'shop'), ...(days && { when: { days } }) }], ...(days ? { whole: true } : { span: true }), subject: true });
const between = (x, a, b0, bare) => { const b = bare && a.p < 12 ? { p: b0.p / 12 } : b0; const lo = price(x, 'least', a), hi = price(x, 'most', b); return lo && hi && a.p < b.p ? { ...lo, rules: [...lo.rules, ...hi.rules] } : null; };
const without = (who, t, p) => { const c = clause('must', who, [{ act: 'own', obj: t.obj, one: true }]); return c && all(t.obj, HELD) ? { ...c, pen: p.pen } : null; };
/** Told to do it, or pay. */
const duty = (who, dos, p) => { const c = clause('must', who, dos); return c && !Array.isArray(c) && p.pen ? { ...c, pen: p.pen } : null; };
const fined = (m) => ({ pen: { kind: 'fine', m } }), exempt = (kinds, who) => ({ change: { op: 'exempt', find: { do: kinds }, scope: omit(who, 'age', 'every', 'each') } });
const undo = (d, kinds) => (d.length > 1 ? null : strike({ do: kinds, ...(d[0].act === 'kill' && d[0].obj ? {} : { act: d[0].act }), ...(d[0].obj && { obj: d[0].obj }) }));
const PAYING = ['bounty', 'subsidise'], stands = (find) => ({ change: { op: 'stands', find } });

const beastAt = (it, where) => (all(it.obj, new Set([...HELD, 'cart'])) ? { mode: 'ban', rules: [{ act: 'own', obj: it.obj, at: where }], ...(all(it.obj, BEASTS) && { notes: ['A beast pays no fine. Whoever keeps it there does.'] }) } : null);
const noted = (d, note) => d && (note ? { ...d, notes: [...(d.notes ?? []), note] } : d);
export const MORE = [
  // ---- what is allowed ------------------------------------------------------------------------------------------------------------
  [`{subj} ${CAN} {dos}`, ({ subj: s, dos }) => (s.no || s.only ? null : may(s, dos))],
  [`{subj} ${CAN} {habit}`, ({ subj: s, habit: h }) => (s.no || s.only || !h.known ? null : free(custom(h, 'ban', s)))],
  [`{shops} ${CAN} (be|stay|remain|keep) open`, ({ shops }) => free(unshut(shops))], [`{shops} ${CAN} (open|trade)`, ({ shops }) => free(unshut(shops))],
  [`{shops} ${NEED} (close|shut|be closed|be shut)`, ({ shops }) => free(unshut(shops))],
  [`{shops} ${NEED} (open|be open|stay open)`, ({ shops }) => free(shut(shops, 'must'), true)],
  ['no {shops} (need to|needs to|need|needs|has to|have to) (open|be open)', ({ shops }) => free(shut(shops, 'must'), true)],
  ['no {shops} (need|needs|has to|have to) (close|shut)', ({ shops }) => free(unshut(shops))],
  [`{subj} ${NEED} {dos}`, ({ subj: s, dos }) => (s.no || s.only ? null : free(clause('must', omit(s, 'every'), dos), true))],
  [`{subj} ${NEED} {habit}`, ({ subj: s, habit: h }) => (s.no || s.only || (h.ours && !h.known) ? null : free(custom(h, 'must', s), true))],
  ['(nobody|no {folk}) (need to|needs to|need|needs|has to|have to|is required to|is obliged to|must have to) {dos}', ({ folk: f, dos }) => free(clause('must', f ?? {}, dos), true)],
  ['(nobody|no {folk}) (is|are|shall be|will be) (forbidden|barred|banned|prevented|stopped) from {doings}', ({ folk: f, doings }) => may(f ?? {}, doings)],
  [`(it is|is)? ${FINE} (for {subj})? to {dos}`, ({ subj: s, dos }) => (s?.no || s?.only ? null : may(s ?? {}, dos))],
  [`{doings} {mid}? ${BE} ${FINE}`, ({ doings, mid }) => { const f = may({}, doings); return f && mid ? { free: within(f.free, mid) } : f; }],
  [`{it} ${BE}? ${FINE} (in|at|on|inside) {where}`, ({ where }) => at({}, where)], [`{folk} ${BE}? ${FINE} (in|at|on|inside) {where}`, ({ folk: f, where }) => at(f, where)],
  [`{it} ${BE} ${FINE}`, ({ it }) => { const b = banned(it); return Array.isArray(b) ? free(b[0]) : free(b); }],
  [`(by all means|feel free to|go ahead and|you are welcome to|do) {dos}`, (c, i, j, T) => (T[i].w === 'do' ? null : may({}, c.dos))],
  [`i (would not|do not|will not|shall not) (object|mind|care) (if|when|that) {subj} (are|is|were|was)? {anys}`, ({ subj: s, anys }) => (s.no || s.only ? null : may(s, anys))],
  ['i (would not|do not|will not|shall not) (object|mind|care) (if|when|that) {shops} (stay|stayed|are|were|remain|remained|kept)? (open|opened)', ({ shops }) => free(unshut(shops))],
  ['allow (everyone|people|anyone|{folk}) to {dos}', ({ folk: f, dos }) => may(f ?? {}, dos)], ['allow {doings}', ({ doings }) => may({}, doings)], ['allow {it}', ({ it }) => { const b = banned(it); return free(Array.isArray(b) ? b[0] : b); }],
  ['allow {habiting}', ({ habiting: h }) => (h.known ? free(custom(h, 'ban')) : null)], ['allow {affair}', ({ affair }) => free({ mode: 'ban', rules: [affair] })], ['{affair} is allowed', ({ affair }) => free({ mode: 'ban', rules: [affair] })],
  ['(nobody|no {folk}) (need to|needs to|need|needs|has to|have to|is required to|is obliged to|must have to) {habit}', ({ folk: f, habit: h }) => (h.ours && !h.known ? null : free(custom(h, 'must', f ?? {}), true))],
  [`({doings}|{affair}|{habiting}) {mid}? ${BE} ${NEEDLESS}`, ({ doings, affair, habiting: h, mid }) => (h && !h.known ? null : free(within(doings ? clause('must', {}, doings) : affair ? { mode: 'must', rules: [affair] } : custom(h, 'must'), mid), true))],
  ['nobody (needs|need|has to have|requires) (a|any)? licence (to {dos}|for {doings})', ({ dos, doings }) => may({}, dos ?? doings)],
  [`(we|i) do not (mind|care|object) (if|when) {subj} {anys}`, ({ subj: s, anys }) => (s.no || s.only ? null : may(s, anys))], ['there is nothing wrong with {doings}', ({ doings }) => may({}, doings)],
  [`{subj} {mode} (stop|quit|cease|give up|refrain from|avoid|keep from) {doings}`, ({ subj: s, mode: m, doings }) => (m.m !== 'must' || s.no || s.only ? null : clause('ban', omit(s, 'every'), doings))],
  [`{subj} {mode} (stop|quit|cease|give up|refrain from|avoid|keep from) {habiting}`, ({ subj: s, mode: m, habiting: h }) => (m.m !== 'must' || s.no || s.only ? null : custom(h, 'ban', omit(s, 'every')))],
  ['keep open (the|all|any)? {shops}', ({ shops }) => ({ ...shut(shops, 'must'), till: true })],
  ['let {folk} (in|into|enter) (the)? (town|island)?', ({ folk: f }) => at(f, ['town'])], ['(no|without) limit (on|to) (the number of|how many)? {it} {any}?', ({ it }) => free(banned(it))],
  [`(which|it|they|that|he|she|who|any that wishes to|any that want to|anyone who wants to) (may|must|can|must not|may not|need not|will|shall|does|do) (stay|remain|be)? (open|closed|exempt)?`,
    (c, i, j, T) => ({ follows: () => (/^(?:open|closed|exempt)$/.test(T[j - 1].w) || /^(?:which|any)$/.test(T[i].w) || T[j - 1].w === 'not' ? { free: null } : null) })],
  [`(it is|they are|that is)? ${FINE} (elsewhere|otherwise|at (any|all) other (time|times)|on (any|all)? other days|everywhere else|(in|at|on|by|during|if|when) {any})`, () => ({ follows: () => ({ free: null }) })],
  ['nothing (at all)? (for|on) {any}', () => ({ follows: () => ({ free: null }) })],
  [`(though|although)? (it is|they are|that is)? (still|always) (allowed|fine|encouraged|welcome|permitted)`, () => ({ follows: () => ({ free: null }) })],

  // ---- "kill a rat, get a shilling" ---------------------------------------------------------------------------------------------------
  [`{do} (and|,|to|then|:|is)? ${YOU}? ${GET} (a reward of|paid)? {money}`, ({ do: v, money }) => doneFor(v, money, {})],
  [`{do} (and|,)? ${WE} (give|pay|gives|pays) (you|them)? {money}`, ({ do: v, money }) => doneFor(v, money, {})],
  [`{do} (for|:|is) (a)? (reward of|bounty of|prize of) {money}`, ({ do: v, money }) => doneFor(v, money, {})],
  ['{do} : {money}', ({ do: v, money }) => either({ dos: [v], who: {} }, money)],
  [`{whoever} ,? ${YOU}? ${GET} (a reward of|a bounty of|paid)? {money}`, ({ whoever: w, money }) => paid(w, money)],
  [`{whoever} ,? ${WE} (pay|give|pays|gives|reward|rewards) (them|him|her|you|people|each)? (with)? {money}`, ({ whoever: w, money }) => paid(w, money)],
  ['{whoever} ,? (pay|give|reward) (them|him|her|people|each)? (with)? {money}', ({ whoever: w, money }) => paid(w, money)],
  ['(reward|pay) {whoever} (with)? {money}', ({ whoever: w, money }) => paid(w, money)],
  [`{whoever} ,? (they|he|she|you|it) ${TOLL} (pay|pays|owe|owes) (the town|us|me)? {money}`, ({ whoever: w, money }) => pays(w.dos, w.who, money, w.caught)],
  [`{whoever} ,? (that is|it is|it costs|it will cost (you|them|him)|that costs|it will be) {money}`, ({ whoever: w, money }) => either({ ...w, caught: FINED.includes(w.dos[0].act) }, money)],
  [`{money} ${WHEN} (you|they|anyone|someone|people|he|{folk}) {anys}`, ({ folk: f, money, anys }) => either({ dos: anys, who: f ?? {} }, money)],
  [`{money} to {do}`, ({ money, do: v }) => either({ dos: [v], who: {} }, money)],
  [`{folk} ${GET} {money} ${WHEN} (they|he|she) {anys}`, ({ folk: f, money, anys }) => paid({ dos: anys, who: omit(f, 'age') }, money)],
  [`{folk} ${GET} {money} (for|for each|for every|each time) {doing}`, ({ folk: f, money, doing: v }) => doneFor(v, money, omit(f, 'age'))],
  ['(let)? (every|each|any)? {it} (is|are|be|(shall|must|will|to) be) (now)? worth {money} (each|apiece)? (to whoever {howit})?', ({ it, money, howit }) => (it.obj === 'goods' ? null : paidFor(it, money, {}, howit))],
  ['{money} (a|the|for a|for the) {thing}', ({ money, thing: t }) => (t.obj === 'goods' ? null : all(t.obj, BEASTS) ? paidFor(t, money, {}) : [paidFor(t, money, {}), tax(taxed(t), { m: money })].filter(Boolean))],
  ['(everyone|{folk}) (gets|get|receives|receive|is paid|are paid) {money} (for|on)? {each} {how}?', ({ folk: f, money, each: t, how }) => paidFor(t, money, f ?? {}, how)],
  [`(everyone|{folk}) (shall|must|will|should|is to|are to) (be paid|get|receive) {money} (for|on)? {each} {how}?`, ({ folk: f, money, each: t, how }) => paidFor(t, money, f ?? {}, how)],
  [`{money} (for|on)? {each} (to be)? (paid|payable|owed) by {payer}`, ({ money, each: t, payer: p }) => (p ? tax(t.obj === 'fish' ? { act: 'fish' } : taxed(t), { m: money }, p) : null)],
  [`{thing} {how}? (gets|get|earns|earn|brings|bring|fetches|fetch) (you|them|people)? {money}`, ({ thing: t, how, money }) => (all(t.obj, BEASTS) ? paidFor(t, money, {}, how) : null)],
  ['(there is|there will be|i offer|we offer|the town offers)? (a)? {money}? (reward|bounty|prize) (of {money:m2})? (for|to) {whoever}', ({ money, m2, whoever: w }) => (money || m2 ? paid(w, money ?? m2) : null)],
  ['(there is|there will be|i offer|we offer|the town offers)? (a)? {money}? (reward|bounty|prize) (of {money:m2})? for {doing}', ({ money, m2, doing: v }) => (money || m2 ? doneFor(v, money ?? m2, {}) : null)],
  [`the first (person|one|man|child)? (to|who) {do} ${GET} {money}`, ({ do: v, money }) => soft(doneFor(omit(v, 'lim'), money, {}), 'I cannot tell who came first. I have put that sum for each one.')],
  [`(whoever|the one who|the person who|whichever {folk}) (brings|bring|brings in|catches|kills|hands in|has|gets|sells|makes|bakes) (me|us|the town)? (in)? the most {thing} (in)? (each week|each month|this week)? ${GET} {money}`,
    ({ thing: t, money }) => soft(paidFor(t, money, {}), 'I cannot hold a contest. I have put that sum for each one.')],

  // "but at most five rats per person per week"
  [`(${MOST}|only|a limit of|limit|with a limit of|maximum|max) (of)? {n} (of them|{thing}|each)? (for (each|every)? (person|household)|per (person|head|household|house)|each|a (head|person|household|house))? {per}?`, ({ n, thing, per }, i, j, T) => ({ follows: (d) => { const r = d.rules?.[0];
    return ['bounty', 'subsidise'].includes(r?.do) && r.obj && (!thing || thing.obj === r.obj) ? { mode: 'fix', rules: [{ do: 'cap', act: r.act, obj: r.obj, amt: { ...LIMIT(n), per: per ?? 'week', ...(T.slice(i, j).some((t) => /^house/.test(t.w)) && { each: 'household' }) } }] } : null; } })],

  ['{pay}? {money} (only)? for (only)? {thing} (only)?', ({ pay, money, thing: t }) => (all(t.obj, BEASTS) ? paidFor(t, money, pay?.who ?? {}) : null)],
  // the reward that stands, for the wild ones only
  ['(the)? (bounty|reward|money) (is|goes|applies|shall be|must be|will be) (only)? (for|on|to) (only)? {it} (only)?', ({ it }) => (it.that ? { change: { op: 'amend', find: { do: PAYING, obj: it.obj }, that: it.that } } : null)],
  ['(only|we only|i only|the town only) (pay|pays) for {it}', ({ it }) => (it.that ? { change: { op: 'amend', find: { do: PAYING, obj: it.obj }, that: it.that } } : null)],
  ['(pay|the town pays|we pay|i pay) (for)? only (for)? {it}', ({ it }) => (it.that ? { change: { op: 'amend', find: { do: PAYING, obj: it.obj }, that: it.that } } : null)],

  // ---- prices that move, without a figure or by a share ---
  [`${X} (must|shall|should|will|is to|are to|has to|have to|to)? (come|comes|go|goes|fall|drop|drops|be cut|be lowered|be reduced|down) (down)? by {pct}`, ({ priced: x, pct }) => share(x, 100 - pct)],
  [`${X} (must|shall|should|will|is to|are to|has to|have to|to)? (go|goes|come|rise|rises|climb|be raised|be increased|up) (up)? by {pct}`, ({ priced: x, pct }) => share(x, 100 + pct, true)],
  [`{pct} (off|less for|less on) ${X}`, ({ pct, priced: x }) => share(x, 100 - pct)], [`${X} down {pct}`, ({ priced: x, pct }) => share(x, 100 - pct)], [`${X} up {pct}`, ({ priced: x, pct }) => share(x, 100 + pct, true)],
  [`(lower|cut|reduce|drop|bring down) ${X}`, ({ priced: x }) => noted(share(x, 75), 'You gave no figure. I have taken off a quarter.')],
  [`${X} (must|should|shall|have to|has to) (come down|go down|fall|drop|be (lower|lowered|cut|reduced|cheaper))`, ({ priced: x }) => noted(share(x, 75), 'You gave no figure. I have taken off a quarter.')],
  [`(raise|increase|put up|higher|better) ${X}`, ({ priced: x }) => noted(share(x, 125, true), 'You gave no figure. I have put on a quarter.')],
  [`${X} (must|should|shall|have to|has to) (go up|rise|be (higher|raised|increased|better))`, ({ priced: x }) => noted(share(x, 125, true), 'You gave no figure. I have put on a quarter.')],

  // ---- who gets what ---
  ['(a)? {money} {per}? (to|for) (everyone|{folk})', ({ money, per, folk: f }) => { const g = give(f ?? {}, money); return g && per ? { ...g, inner: [{ per }] } : g; }],
  [`(a|the)? (reward|bounty|prize) of {money} (is|shall|will|must)? (to)? (be)? (paid|given|offered|due|payable)? (to|for) {whoever}`, ({ money, whoever: w }) => paid(w, money)],
  [`{money} (is|shall|will|must) (to)? (be)? (paid|given|offered|due|payable) (to|for) {whoever}`, ({ money, whoever: w }) => paid(w, money)],
  ['(everyone|{folk}) (gets|get|should get|must get|shall get|will get|receives|receive|is given|are given) (a|one|{n}) free {thing} (on|every|each) {days}', ({ folk: f, n, thing: t, days }) => ({ mode: 'fix', rules: [{ do: 'subsidise', obj: t.obj, ...omit(f ?? {}, 'each'), amt: { n: n ?? 1, unit: 'item' }, when: { days } }] })],
  [`(the)? {folk} (may|can|shall|should|must) (take|have|get|eat|drink) {it} (without paying|without payment|for free|for nothing|free|free of charge)`, ({ folk: f, it }) => (all(it.obj, WARES) ? { mode: 'fix', rules: [{ do: 'subsidise', act: 'buy', obj: it.obj, ...omit(f, 'age', 'each'), amt: { n: 100, unit: 'pct' } }] } : null)],
  ['{subj} {mode} (give|let|allow) {folk} (have)? {days} off', ({ subj: s, mode: m, folk: f, days }) => (m.m === 'must' && !s.no ? rest(f, days) : null)],
  // ---- people and beasts in places ---
  [`(nobody|{subj}|{folk}) (not allowed|not permitted|not welcome|banned|forbidden|barred) (in|at|from|inside|near|into) {where}`, ({ subj: s, where }) => (s && (s.no || s.only) ? null : clause('ban', s ?? {}, [{ act: 'goto', at: where }]))],
  [`no {it} (may|can|shall|should|must|will|is to|are to|is allowed to|are allowed to)? (enter|come into|go into|go in|be in|be at|be on|be brought into|be let into|be taken into|set foot in|in|on|at) {where}`, ({ it, where }) => beastAt(it, where)],
  [`{it} (may not|must not|shall not|should not|can not|are not to|is not to|are not allowed to|are not allowed|not allowed|are banned|banned|are forbidden) (enter|come into|go into|go in|be in|be at|be on|be brought into|be let into|from|in|on|at) {where}`, ({ it, where }) => beastAt(it, where)],
  // ---- crowds, shares of what is earned, buying for the town ---
  [`(no more than|not more than|at most|only|up to|a maximum of|maximum|max) {n} (people|persons|tenants|person) (may|can|shall|should|to|must)? (live|living|stay|sleep)? (in|to|per|a) (a|an|one|any|each|every|the same)? ${HOUSE}`, ({ n }) => ({ mode: 'fix', rules: [{ do: 'cap', act: 'live', amt: { ...LIMIT(n, 'person'), each: 'household' } }] })],
  ['(no more than|not more than|at most|only|up to|a maximum of|maximum|max) # (people|persons|tenants|person) (may|can|shall|should|to|must)? (live|living|stay|sleep)? (in|to|per|a) # (house|home)', (c, i, j, T) => { const [a, b] = T.slice(i, j).filter((t) => t.w === '#'); return b.n !== 1 ? null :
    { mode: 'fix', rules: [{ do: 'cap', act: 'live', amt: { ...LIMIT(a.n, 'person'), each: 'household' } }] }; }],
  [`{payer} ${TOLL} (pay|pays|give|gives|owe|owes|hand over) (the town)? {pct} of (their|its|his|the|all|all their|what they|whatever they) ({pots}|earn|make|get) (to the town|in tax|as tax|in taxes)?`, ({ payer: p, pct }) => (p ? tax({ act: 'earn' }, { n: pct, unit: 'pct' }, omit(p, 'age')) : null)],
  [`(the town|we|i) (shall|will|must|should|is to|are to)? (buy|buys|buying|take|takes|want|wants|pay for|pays for) no (more)? {it}`, ({ it }) => strike({ do: PAYING, obj: it.obj })],
  [`(the town|we|i) (shall not|will not|must not|does not|do not|no longer|will no longer) (buy|buys|want|wants|take|takes) (any|any more|more)? {it} (anymore)?`, ({ it }) => strike({ do: PAYING, obj: it.obj })],
  // a price that only some may not pass, a law for whoever is a child
  ['nobody (pays|pay|charges|charge|gets charged) (more than|over|above) {sum} (for|in)? {priced}', ({ sum, priced: x }) => (x.wage ? null : price(x, 'most', sum))],
  ['no (more)? {it} (for|to) {folk}', ({ it, folk: f }) => (!f.if && !f.age && !(f.who && f.is) && all(it.obj, WARES) ? { mode: 'ban', rules: [{ act: 'sell', obj: it.obj, to: f.who ?? f.is }] } : null)],
  [`{it} (is|are)? (for|only for) {folk} only`, ({ it, folk: f }) => (f.who?.length === 1 && all(it.obj, WARES) ? { mode: 'ban', rules: [{ act: 'buy', obj: it.obj, unless: [{ who: f.who }] }] } : null)],
  [`{it} (is|are)? only for {folk}`, ({ it, folk: f }) => (f.who?.length === 1 && all(it.obj, WARES) ? { mode: 'ban', rules: [{ act: 'buy', obj: it.obj, unless: [{ who: f.who }] }] } : null)],
  ['only pay {money} (for|per|a) {it}', ({ money, it }) => (all(it.obj, BEASTS) ? { change: { op: 'amend', find: { do: PAYING, obj: it.obj }, set: { amt: { m: money } } } } : null)],
  ['(reopen|open up) {shops}', ({ shops }) => free(unshut(shops))],

  [`(every|each|all|a)? ${HOUSE} ${GET.slice(0, -1)}|is to receive|are to receive) {money}`, ({ money }) => give({ who: ['household'] }, money)],
  ['only pay for {it} {days}', ({ it, days }) => ({ change: { op: 'amend', find: { do: PAYING, obj: it.obj }, set: { when: { days } } } })],
  ['(pay for {it}|(the)? (bounty|reward) (on|for) {it} (is|shall be)? (paid|payable)?) only {days}', ({ it, days }) => ({ change: { op: 'amend', find: { do: PAYING, obj: it.obj }, set: { when: { days } } } })],
  [`(a|one|{n}) {thing} (must|shall|should|has to|is to) be (kept|owned|held) (in|at|by) (every|each|any|all|a) ${HOUSE}`, ({ n, thing: t }) => ({ mode: 'fix', rules: [{ do: 'require', act: 'own', obj: t.obj, amt: { ...LIMIT(n ?? 1), each: 'household' } }] })],
  ['make {priced} (cheaper|lower|less expensive|affordable)', ({ priced: x }) => noted(share(x, 75), 'You gave no figure. I have taken off a quarter.')],
  ['make {priced} (dearer|higher|more expensive)', ({ priced: x }) => noted(share(x, 125, true), 'You gave no figure. I have put on a quarter.')],
  ['pay (the|your|all)? (workers|staff|worker) more (money)?', () => noted(share({ wage: true }, 125, true), 'You gave no figure. I have put on a quarter.')],

  // ---- in the clerk's own words ---
  [`{subj} {mode} (enter|come to|come into|set foot in|visit) (the|this|our)? town`, ({ subj: s, mode: m }) => (s.no && m.m !== 'may' ? null : clause(s.no ? 'ban' : m.m, s, [{ act: 'goto', at: ['town'] }]))],
  ['{payer} (earning|making) money (pay|pays) (the town)? {levy}', ({ payer: p, levy }) => (p ? tax({ act: 'earn' }, levy, p) : null)],
  ['(anyone|landlords|people|{folk}) renting out (a|their|any)? (house|houses|home|homes) (pay|pays) (the town)? {levy}', ({ folk: f, levy }, i, j, T) => tax({ act: 'rent', obj: 'house' }, levy, f ?? (T[i].w === 'landlords' ? { who: ['landlord'] } : {}))],
  ['(nobody|no {folk}|{subj}) (may|must|can|shall) not? (sell|charge for|charge) {thing} for more than (today|today price|the usual price|what it costs (now|today))', ({ thing: t }) => share({ obj: t.obj }, 100)],
  // "a quarter of what the tenant earns": his week's wage is the yardstick
  [`(the|any|all)? (rent|rents) (may|can|shall|must|should|will|is|are|to) (not|never) (be)? (more than|over|above) {pct} of (a|the|their|your|his|any)? (tenant|tenants|week|weekly|renter)? (wage|wages|pay|earnings)`, ({ pct }) => (pct > 0 && pct <= 100 ? { mode: 'fix', rules: [{ do: 'cap', act: 'rent', obj: 'house', amt: { n: pct, unit: 'pct', of: 'wage' } }] } : null)],
  [`(nobody|no {folk}) (may|can|shall|must|should) (pay|charge) (more than|over|above) {pct} of (a|the|their|your|his|any)? (tenant|tenants|week|weekly|renter)? (wage|wages|pay|earnings) (in|as|for) rent`, ({ pct }) => (pct > 0 && pct <= 100 ? { mode: 'fix', rules: [{ do: 'cap', act: 'rent', obj: 'house', amt: { n: pct, unit: 'pct', of: 'wage' } }] } : null)],
  ['{subj} {mode} pay {pct} (above|more than|over) today wage', ({ pct }) => share({ wage: true }, 100 + pct, true)],
  ['(the town pays|pay) {money} {per}? for (every|each) shop (opened|open)', ({ money, per }) => ({ ...doneFor({ act: 'open', obj: 'shop' }, money, {}), ...(per && { inner: [{ per }] }) })],

  ['(nobody|no {folk}) (may|shall|can|must) (not)? take (money|payment) for {thing}', ({ folk: f, thing: t }) => ({ mode: 'fix', rules: [{ do: 'cap', act: 'sell', obj: t.obj, ...omit(f ?? {}, 'each'), amt: { n: 0, unit: 'coin' } }] })],
  [`{payer} ${TOLL} (pay|pays|owe|owes) (the town)? {money} {per} if (they|you|he) (have|has|own|earn) (more than|over) {money:m2}`, ({ payer: p, money, per, m2 }) => (p && { ...poll({ ...p, if: [{ k: 'wealth', op: 'gt', n: m2.p / 12 }] }, { m: money }), inner: [{ per }] })],
  ['(the town pays|give|pay) (everyone|anyone|people|{folk}) {money} {per} if (they|you|he) (have|has|own) (less than|under) {money:m2}', ({ folk: f, money, per, m2 }) => ({ ...give({ ...(f ?? {}), if: [{ k: 'wealth', op: 'lt', n: m2.p / 12 }] }, money), inner: [{ per }] })],
  ['{folk} {mode} pay (their|the)? (workers|staff|wages of)? (at least|no less than) {money} (a|per|each|every) (day|week)', ({ folk: f, money }, i, j, T) => (f.who?.includes('employer') ? null : { mode: 'fix', rules: [{ do: 'floor', act: 'pay', ...omit(f, 'each', 'age'), amt: { m: money } }], inner: [{ per: T[j - 1].w }] })],
  ['(anyone|{folk}) importing {thing} (pay|pays) (the town)? {levy}', ({ folk: f, thing: t, levy }) => tax({ act: 'import', obj: t.obj }, levy, f ?? {})],

  ['half price {thing} for {folk}', ({ thing: t, folk: f }) => ({ mode: 'fix', rules: [{ do: 'subsidise', act: 'buy', obj: t.obj, ...omit(f, 'each', 'age'), amt: { n: 50, unit: 'pct' } }] })],
  ['(a)? {n} day (weekend|weekends)', ({ n }) => (n < 2 || n > 5 ? null : noted(rest({}, WEEK.slice(7 - n)), 'You did not say which days. I have counted back from Sunday.'))],
  ['{doings} {mid} (needs|requires|need|require) {free}', ({ doings: d, mid, free: f }) => (d.length > 1 ? null : { ...clause('ban', {}, d.map((v) => ({ ...v, ...(mid.at && { at: mid.at }) }))), licence: f.free, ...(mid.at ? {} : { inner: [mid] }) })],
  ['{subj} {mode} lend (money|coins)? (at|for) (more than|over|above) {pct} (interest)?', ({ subj: s, mode: m, pct }) => (!(s.no || m.m === 'ban') ? null : { mode: 'fix', rules: [{ do: 'cap', act: 'lend', obj: 'coin', ...omit(s, 'no', 'only', 'every', 'each', 'shop'), amt: { n: pct, unit: 'pct' } }] })],
  ['(anyone|{folk}) {doings} (pay|pays) the town ({pct}|{money} {per})', ({ folk: f, doings: d, pct, money, per }) => (d.length > 1 || d[0].lim ? null : { ...tax({ act: d[0].act === 'goto' ? 'enter' : d[0].act, ...(d[0].obj && { obj: d[0].obj }), ...(d[0].at && { at: d[0].at }) }, pct ? { n: pct, unit: 'pct' } : { m: money }, f ?? {}), ...(per && { inner: [{ per }] }) })],
  ['the town pays (everyone|{folk})? {money} {per} for {doings}', ({ folk: f, money, per, doings: d }) => { const p = d.length === 1 && doneFor(d[0], money, f ?? {}); return p ? { ...p, inner: [{ per }] } : null; }],
  ['no (gift|gifts|present|presents|bribe|bribes) ((may|shall|must|can) be (given|made|offered))? (to|for) {folk}', ({ folk: f }) => (f.who ? { mode: 'ban', rules: [{ act: 'give', obj: 'goods', to: f.who }] } : null)],
  ['(the town|we|i) (will|shall|must|should)? (buy|buys|pay for|pays for) {it} (at|for) {money} (each|apiece|a head|a piece|per head)?', ({ it, money }) => paidFor(it, money, {})],
  // ---- crowds, tolls, wages paid by the town, and penalties before the deed ---
  ['(no more than|not more than|at most|only|up to|a maximum of|maximum|max) {n} (people|persons|person|customers|guests) (may|can|shall|should|must|are allowed)? (be|sit|stand|gather|drink|meet)? (in|at|on|inside) {where} (together)?', ({ n, where }) => ({ mode: 'fix', rules: [{ do: 'cap', act: 'gather', at: where, amt: LIMIT(n, 'person') }] })],
  [`${X} (must not|may not|shall not|should not|cannot|will not|can not) (go up|rise|increase|be raised|be increased|be put up) (by)? (more than|over) {money}`, ({ priced: x, money }) => (x.wage ? null : { mode: 'fix', rules: [{ do: 'cap', act: 'raise', obj: x.rent ? 'house' : x.obj, amt: { m: money } }] })],
  ['{subj} {mode} (raise|increase|put up) {priced} by (more than|over) ({money}|{pct})', ({ subj: s, mode: m, priced: x, money, pct }) => (x.wage || !(s.no || m.m === 'ban') ? null : { mode: 'fix',
    rules: [{ do: 'cap', act: 'raise', obj: x.rent ? 'house' : x.obj, ...omit(s, 'no', 'only', 'every', 'each', 'shop'), amt: money ? { m: money } : { n: pct, unit: 'pct' } }] })],
  [`(there (is|will be|shall be))? (a|the)? (toll|charge|fee) of {money} (on|for) (every|each|any|all|a) {thing} ((that|which) (enter|enters|comes in|come in|passes|pass))? (into)? (the town|the gate|the gates)?`, ({ money, thing: t }, i, j, T) => { const d = tax(taxed(t), { m: money }); return T.slice(i, j).some((x) => /^(?:enters?|comes?|pass(?:es)?)$/.test(x.w)) ? noted(d, 'I count what is kept or sold here, not what comes through the gate.') : d; }],
  ['(a|the)? (fine|fines|penalty|penalties) (for|on) ({dos}|{doings}|{habiting}) (is|are|shall be|will be|of|:)? {money}', ({ dos, doings, habiting: h, money }) => (h ? { ...custom(h, 'ban'), ...fined(money) } : punish(dos ?? doings, {}, fined(money)))],
  [`(every|each|all|any)? {crook} ${TOLL} (forfeit|forfeits|lose|loses) (their|his|the|all|all their) (goods|cargo|loot|wares|things|haul)`, ({ crook }) => punish([crime[crook]], {}, { pen: { kind: 'seize' } })],
  ['{subj} (must|shall|should|will|is to|are to) be given (a|an|one|{n}) (free)? {thing} {per}?', ({ subj: s, n, thing: t, per }) => (s.no || s.only ? null : ({ mode: 'fix', rules: [{ do: 'subsidise', obj: t.obj, ...omit(s, 'every', 'each', 'shop'), amt: { n: n ?? 1, unit: 'item', ...(per && { per }) } }] }))],
  ['{subj} {mode} (show|display|post|put up|write up) (the price|the prices|prices|their prices|his prices|the price of (his|their|the|all|all their) goods|the price of everything|their price|his price) (clearly|in the window|on the door|outside)?',
    ({ subj: s, mode: m }) => (s.no || s.only || m.m !== 'must' ? null : clause('must', s, [{ act: 'show', obj: 'goods' }]))],

  // ---- fines ------------------------------------------------------------------------------------------------------------------------------
  [`{doings} {mid}? (is|means|:|,|gets you|lands you|and|will|will mean|will get you|leads to|gets)? ${YOU}? (a|in)? {pen}`, ({ doings, mid, pen: p }) => within(punish(doings, {}, p), mid)],
  [`{offence} (is|means|:|,|gets you|lands you|will mean|leads to|gets)? {pen}`, ({ offence: v, pen: p }) => punish([v], {}, p)],
  [`{offence} (is|costs|:|will cost|will cost you)? {money}`, ({ offence: v, money }) => punish([v], {}, fined(money))],
  [`{money} (per|a|an|each|every|for each|for every|for a|for an|for any) {offence}`, ({ money, offence: v }) => punish([v], {}, fined(money))],
  [`(a)? {money} (fine|penalty) (per|for each|for every|for a|for any|for) {offence}`, ({ money, offence: v }) => punish([v], {}, fined(money))],
  [`(let)? (the|a)? (fine|penalty|punishment|sentence|price|cost) (for|of) (all|any)? ({doings}|{offence}) {mid}? (is|be|will be|shall be|should be|:|=)? {pen}`, ({ doings, offence: v, mid, pen: p }) => within(punish(doings ?? [v], {}, p), mid)],
  [`(let)? (the|a)? (fine|penalty|price|cost) (for|of) (all|any)? {doings} {mid} (is|be|will be|shall be|should be|:|=)? {money}`, ({ doings, mid, money }) => within(punish(doings, {}, fined(money)), mid)],
  [`(straight to)? {pen} (for|to|if) {whoever}`, ({ pen: p, whoever: w }) => punish(w.dos, w.who, p)], [`{pen} (for|if) {doings}`, ({ pen: p, doings }) => punish(doings, {}, p)],
  [`{crook} {mode} {pen}`, ({ crook, mode: m, pen: p }) => (m.m === 'must' ? punish([crime[crook]], {}, p) : null)],
  [`(let)? (the|a)? (fine|penalty|punishment|sentence|price|cost) (for|of) (all|any)? ({doings}|{offence}) (is|be|will be|shall be|should be|:|=)? {money} (a {any})?`,
    ({ doings, offence: v, money }) => punish(doings ?? [v], {}, fined(money))],
  [`(no|ban|stop|end|no more) {offence}`, ({ offence: v }) => clause('ban', {}, [v])], [`{offence} ${BE}? ${ILLEGAL}`, ({ offence: v }) => clause('ban', {}, [v])],
  [`(a)? (fine|penalty) (of)? {money} (awaits|for|to|on|goes to|is due from|will be charged to|is owed by|will be given to) {whoever}`, ({ money, whoever: w }) => punish(w.dos, w.who, fined(money))],
  [`(a)? {money} (fine|penalty) (awaits|for|to|on|goes to|is due from) {whoever}`, ({ money, whoever: w }) => punish(w.dos, w.who, fined(money))],
  ['(take|collect) {money} (off|from) {whoever}', ({ money, whoever: w }) => punish(w.dos, w.who, fined(money))],
  [`(fine|charge) {whoever} {mid} {money}`, ({ whoever: w, mid, money }) => within(punish(w.dos, w.who, fined(money)), mid)], [`(fine|jail|punish|arrest) {whoever} {mid}`, ({ whoever: w, mid }, i, j, T) => within(/^(?:jail|arrest)$/.test(T[i].w) ? punish(w.dos, w.who, { pen: { kind: 'jail' } }) : clause('ban', w.who, w.dos), mid)],
  [`{whoever} {mid}? ,? ${YOU}? (will|shall|must|should)? {pen}`, ({ whoever: w, mid, pen: p }) => within(punish(w.dos, w.who, p), mid)],
  [`(if you are|get|being|anyone)? (caught|seen|found) {doings} {mid}? (,|and)? ${YOU}? {pen}`, ({ doings, mid, pen: p }) => within(punish(doings, {}, p), mid)],
  [`{do} (and|,|then|:|is)? (you)? {pen}`, ({ do: v, pen: p }) => punish([v], {}, p)],
  [`to {dos} {mid}? (is|means|shall|will|is to|costs) (to)? (owe|pay|cost)? (the town|you)? {money}`, ({ dos, mid, money }) => within(pays(dos, {}, money), mid)],
  [`to {dos} {mid}? ${BE}? ${ILLEGAL}`, ({ dos, mid }) => within(clause('ban', nobody, dos), mid)],
  [`(if)? (a|any|the)? {shops} (is|are|opens|open|stays|stay) (open)? {mid}? ,? (its owner|the owner|its keeper|the keeper|they|it|the shopkeeper|you|he)? (will|shall|must)? {pen}`,
    ({ shops, mid, pen: p }) => within({ ...shut(shops), closing: false, pen: p.pen }, mid)],
  // not doing what was ordered
  [`(anyone|whoever|people|someone|those|if (anyone|you|someone|people|they)) (who)? (do|does|are|is) not {dos} {mid}? ,? ${YOU}? (will|shall|must|should)? {pen}`, ({ dos, mid, pen: p }) => within(duty({}, dos, p), mid)],
  [`{folk} who (do|does) not {dos} {mid}? ,? {pen}`, ({ folk: f, dos, mid, pen: p }) => within(duty(f, dos, p), mid)],
  [`(a)? {money} fine for not {doings}`, ({ money, doings }) => duty({}, doings, fined(money))], [`{dos} {mid}? (or|or else) (you)? {pen}`, ({ dos, mid, pen: p }) => within(duty({}, dos, p), mid)],
  [`{habit} (or|or else) (you)? {pen}`, ({ habit: h, pen: p }) => (h.known ? { ...custom(h, 'must'), pen: p.pen } : null)],
  [`(anyone|whoever|everyone|people|those|any ${HOUSE}|every ${HOUSE}|a ${HOUSE}) (who is|with|who are|found|caught)? (without|with no) (a|any)? {thing} (will|shall|must)? {pen}`, ({ thing: t, pen: p }) => without({}, t, p)],
  [`(anyone|whoever|everyone|people|those|any ${HOUSE}|every ${HOUSE}|a ${HOUSE}) (who is|with|who are)? (without|with no) (a|any)? {thing} (must|shall|will|has to)? (pay|pays) {money}`, ({ thing: t, money }) => without({}, t, fined(money))],

  // ---- days off, hours, orders ------------------------------------------------------------------------------------------------------------
  [`{subj} (gets|get|has|have|shall have|must have|should have|must take|should take|takes|take|will have|is given|are given) (a|the|their|one)? (whole|full|free)? (day off|holiday|rest day|day of rest|day off work|day to rest|break)`, ({ subj: s }) => (person(s) || s.every ? rest(s) : null)],
  [`{subj} (gets|get|has|have|shall have|must have|should have|must take|should take|takes|take|will have|is given|are given) {days} (off|free|off work|as (a|their|the) (day of rest|day off|holiday|rest day))`, ({ subj: s, days }) => (person(s) || s.every ? rest(s, days) : null)],
  ['(give|let) (everyone|{folk}) (have)? (a|the)? (day off|holiday|break|day of rest)', ({ folk: f }) => rest(f ?? {})], ['(give|let) (everyone|{folk}) (have)? {days} off', ({ folk: f, days }) => rest(f ?? {}, days)],
  ['{days} off (for (everyone|{folk}))?', ({ days, folk: f }) => rest(f ?? {}, days)], ['(make|declare)? {days} (a|the)? (day off|holiday|day of rest|rest day|free|work free)', ({ days }) => rest({}, days)],
  ['(a|the)? (day off|holiday|day of rest) {days}', ({ days }) => rest({}, days)],
  ['{subj} {mode} (rest|relax|take it easy|stop work|stop working|down tools|finish work|leave work|go home from work)', ({ subj: s, mode: m }) => (m.m !== 'must' || s.no || s.only ? null : { ...rest(s), closing: true, span: true })],
  [`(a|the)? {n} (hour|hours) (work|working)? (day|days)`, ({ n }) => (n < 4 || n > 16 ? null : { mode: 'fix', rules: [{ do: 'cap', act: 'work', amt: { ...LIMIT(n, 'hour'), per: 'day' } }] })],
  [`(a|the)? {n} (day|days) (work|working)? (week|weeks)`, ({ n }) => (n < 1 || n > 6 ? null : soft({ mode: 'ban', rules: [{ act: 'work', when: { days: WEEK.slice(n) } }], whole: true },
    `You did not say which ${n === 1 ? 'day' : 'days'}. I have put ${n === 1 ? 'Monday' : `Monday to ${NAME[n]}`} for work.`))],
  ['(the)? (working day|work day|work|the day) (must|shall|should|will|is to|has to)? (end|ends|stop|stops|finish|finishes)', () => ({ mode: 'ban', rules: [{ act: 'work' }], closing: true, needs: 'time' })],
  [`(all|every)? {folk} (off|free|resting)`, ({ folk: f }) => rest(f)],
  [`${BE}? ${DUTY} (for (everyone|{folk}))? to {dos}`, ({ folk: f, dos }) => clause('must', f ?? {}, dos)], [`it is ${DUTY} (for (everyone|{folk}))? to {dos}`, ({ folk: f, dos }) => clause('must', f ?? {}, dos)],
  [`${DUTY} {doings}`, ({ doings }) => clause('must', {}, doings)], [`${DUTY} {act1}`, ({ act1: v }) => clause('must', {}, [v])],
  ['(a)? {act1} (must|shall|is to|should) be (taken|had|held)', ({ act1: v }) => clause('must', {}, [v])], ['{subj} {mode} (take|have) (a|an)? (afternoon|short|daily)? {act1}', ({ subj: s, mode: m, act1: v }) => (m.m === 'must' ? clause('must', s, [v]) : null)],
  [`{doings} {mid}? (for (everyone|{folk}))? (is|are) ${DUTY} (for (everyone|{folk:f2}|{shops}))?`, ({ doings, mid, folk: f, f2, shops }) => within(shops ? (doings.length === 1 && doings[0].act === 'open' ? { ...shut(shops, doings[0].flip ? 'ban' : 'must'), closing: false } : null) : clause('must', f ?? f2 ?? {}, doings), mid)],
  ['(must|should|shall) {dos}', ({ dos }) => clause('must', {}, dos)], ['(keep|make sure) {shops} (open|stay open|stays open)', ({ shops }) => ({ ...shut(shops, 'must'), till: true })],
  ['{dos}', ({ dos }) => (dos.some((v) => v.act === 'kill' || v.act === 'goto' || v.bare || v.act === 'home') ? null : clause('must', {}, dos, { alone: true }))],
  ['{shops} (stay|stays|remain|remains|be|to be|to stay|kept)? open', ({ shops }) => ({ ...shut(shops, 'must'), span: true, needs: 'nopoint' })],
  ['{shops} (must|shall|should|will|has to|have to|is to|are to) (open|be open|stay open|remain open)', ({ shops }) => ({ ...shut(shops, 'must'), span: true, opening: true, needs: 'allday' })],
  [`{folk} (on|in) (the)? (street|streets) ,? {pen}`, ({ folk: f, pen: p }) => punish([{ act: 'loiter', at: ['street'] }], f, p)],
  // "at eleven, or midnight on Saturdays"
  ['(at|by)? {hour} (on)? {days}', ({ hour, days }) => ({ follows: (d) => (d.closing && d.rules && !d.said?.who?.no ? { ...d, inner: [{ time: { from: hour } }, { days }], apart: days } : null) })],
  ['{shops} (may|can|must|shall|should|will) only (open|be open|trade)', ({ shops }) => ({ ...shut(shops, 'only'), closing: false })],

  // ---- prices ----------------------------------------------------------------------------------------------------------------------------
  [`${X} (must|should|shall|will|may|has to|have to|is to|are to)? (cost|costs|be|is|are|stay|stays|go for|sell for|be sold for)? (between|from|anything from|anywhere between) {sum} (and|to) {sum:m2}`, ({ priced: x, sum, m2 }, i, j, T) => between(x, sum, m2, T[j - 1].w === '#')],
  [`(no)? ${X} (may|can|shall|should|must|will) (not|never)? (go|be sold|sell|cost|be) (for)? (less than|under|below|lower than) {sum} (nor|or|and|,) (nor|or)? (for)? (more than|over|above) {sum:m2}`,
    ({ priced: x, sum, m2 }, i, j, T) => ((T[i].w === 'no') === T.slice(i, j).some((t) => t.w === 'not' || t.w === 'never') ? null : between(x, sum, m2, T[j - 1].w === '#'))],
  [`no ${X} (may|can|shall|should|must|will) (go|be sold|sell|cost|be) (for)? (${OVER}|{under}) {sum}`, ({ priced: x, under, sum }) => price(x, under ? 'least' : 'most', sum)],
  [`(no|never) (charge|charging|pay|paying|charges)? (over|more than|above) {sum} for {it}`, ({ sum, it }) => price(it, 'most', sum)],
  [`{sum} ,? (at most|and no more|no more|tops|max|maximum|or less)? ,? (for|per|a|for each|for every) ${X}`, ({ sum, priced: x }, i, j, T) => (T.slice(i, j).some((t) => /^(?:most|more|tops|maximum|less)$/.test(t.w)) ? price(x, 'most', sum) : null)],
  [`${X} (is|are|be|costs|cost|at|:)? (no more than|not more than|at most|up to|max|maximum|under|below|less than) {sum}`, ({ priced: x, sum }) => price(x, 'most', sum)],
  [`charging (over|more than|above) {sum} for {it} ${BE} ${ILLEGAL}`, ({ sum, it }) => price(it, 'most', sum)],
  [`(the)? (rent|rents) (on|for|of) (a|any|every|each|the|all)? {thing} (may|can|shall|should|must|will)? (not)? (be|exceed|cost)? (${MOST}|${OVER})? {sum}`,
    ({ thing: t, sum }, i, j, T) => { const w = T.slice(i, j).map((x) => x.w).join(' '), not = / not /.test(w), most = / exceed | (?:more than|over|above|at most|no more than|not more than|up to|maximum|no higher than) /.test(w);
      return t.obj !== 'house' ? null : not ? (most ? price({ rent: true }, 'most', sum) : null) : / (?:over|above) /.test(w) || (/ more than /.test(w) && !/ no more/.test(w)) ? null : price({ rent: true }, 'most', sum); }],
  [`${X} (is|are)? (free|for free|for nothing|costs nothing|cost nothing)`, ({ priced: x }) => (x.rent || x.wage ? null : { mode: 'fix', rules: [{ do: 'subsidise', act: 'buy', obj: x.obj, amt: { n: 100, unit: 'pct' } }] })],

  [`(it is|it shall be)? ${ILLEGAL} to (charge|ask|pay|sell) (for)? (${OVER}|{under}) {sum} for {it}`, ({ under, sum, it }) => price(it, under ? 'least' : 'most', sum)],
  [`(nobody|no {folk}) (may|shall|must|can|should|will|is to) (charge|ask|pay) (${OVER}|{under}) {sum} for {it}`, ({ under, sum, it }) => price(it, under ? 'least' : 'most', sum)],
  [`${X} (must|shall|should|will)? (cost|costs|be|stay|stays|remain) (what|as|the same as|where) (it|they) (cost|costs|is|are|was|were|did) (last week|now|today|yesterday|before)? (and (not|no) ({money}|penny|farthing)? more|and no more|no more)?`,
    ({ priced: x }) => (x.wage ? null : { mode: 'fix', rules: [{ do: 'ban', act: 'raise', obj: x.rent ? 'house' : x.obj }] })],
  ['{subj} {mode} sell {it} (at|for) half price', ({ subj: s, mode: m, it }) => (m.m === 'must' && !s.no && !s.only ? share({ obj: it.obj }, 50) : null)],

  // ---- taxes ------------------------------------------------------------------------------------------------------------------------------
  [`(every|each|all|a|per|any)? ${HOUSE} ${TOLL} (pay|pays|owe|owes) (the town)? (a (tax|toll|levy|fee) of)? {money} (to the town|to me|in tax|tax|in taxes)?`, ({ money }) => poll({ who: ['household'] }, { m: money })],
  [`{payer} ${TOLL} (pay|pays|owe|owes) (the town)? {money} (a|per|for each|for every|for a) {thing}`, ({ payer: p, money, thing: t }) => (p && p.who?.[0] !== 'household' ? tax(taxed(t), { m: money }, p) : null)],
  [`tax (every|each|all)? ${HOUSE} {levy}`, ({ levy }) => poll({ who: ['household'] }, levy)], ['(take|collect|charge) {money} (from|off) (everyone|{folk}|{those})', ({ money, folk: f, those: t }) => poll(f ?? t ?? {}, { m: money })],
  ['(give|pay|hand) {money} to {those}', ({ money, those: t }) => give(t, money)],
  [`{it} ${TOLL} (pay|pays|cost|costs|owe|owes) {money} to (dock|land|moor|tie up|unload|enter (the)? (harbour|port|docks)|come in|use the (docks|harbour|quay))`, ({ it, money }) => (it.obj === 'boat' ? tax({ act: 'moor', obj: 'boat' }, { m: money }) : null)],
  [`{payer} ${TOLL} (hand over|give|pay|surrender) (one|{n:n1}) (in|out of|of) (every|each)? {n} (fish|of their catch|of the catch) (to the town)?`, ({ payer: p, n1, n }) => tenth(p, n1 ?? 1, n)],
  [`{payer} ${TOLL} (hand over|give|pay|surrender) (one|{n:n1}) fish (in|out of|of|for) (every|each)? {n} (fish|caught|they catch)? (to the town)?`, ({ payer: p, n1, n }) => tenth(p, n1 ?? 1, n)],
  ['of (every|each) {n} fish (caught|landed)? ,? (one|{n:n1}) (belongs|belong|goes|go|is owed) to (the town|me|us)', ({ n, n1 }) => tenth({}, n1 ?? 1, n)],

  [`{payer} ${TOLL} (pay|pays|owe|owes) (the town)? (a (tax|toll|levy|fee|duty) of) {money} (to the town|to me)?`, ({ payer: p, money }) => (p ? poll(p, { m: money }) : null)],
  [`{payer} ${TOLL} (pay|pays|owe|owes) (the town)? {money} (at the (gate|gates|harbour|docks|bridge)|on (arrival|landing|entry)|to (enter|come in|get in|land|visit))`,
    ({ payer: p, money }) => (p ? tax({ act: 'enter', at: ['town'] }, { m: money }, p) : null)],
  [`(tax|taxing) {doings} {levy}`, ({ doings: d, levy }) => (d.length > 1 || d[0].lim ? null : tax({ act: d[0].act, ...(d[0].obj && { obj: d[0].obj }) }, levy))],

  [`(a)? (tax|duty|toll|levy) (of {levy:l1})? (is|(shall|must|will|is to) be) (placed|put|levied|charged|imposed|set|laid|paid) (on|upon) (all|every|each)? {it} (of {levy:l2})?`, ({ l1, l2, it }) => (l1 || l2 ? tax(taxed(it), l1 ?? l2) : null)],
  [`{it} ${BE} (taxed) (at|by|with)? {levy}`, ({ it, levy }) => tax(taxed(it), levy)], [`{folk} ${BE} (taxed) (at|by)? {levy}`, ({ folk: f, levy }) => poll(f, levy)],
  ['{money} off (the price of)? {it} (for (everyone|{folk}|{those}))?', ({ money, it, folk: f, those: t }) => (all(it.obj, WARES) ? { mode: 'fix', rules: [{ do: 'subsidise', act: 'buy', obj: it.obj, ...omit(f ?? t ?? {}, 'each'), amt: { m: money } }] } : null)],
  [`(the town)? (shall|must|will|should)? (gives|give|hands|hand) (out)? (a|one|{n}) (free)? {thing} to (everyone|{folk})`, ({ n, thing: t, folk: f }) => ({ mode: 'fix', rules: [{ do: 'subsidise', obj: t.obj, ...omit(f ?? {}, 'each'), amt: { n: n ?? 1, unit: 'item' } }] })],

  ['(a)? (tax|duty) (on|of)? (all|every|each)? (sale|sales) (of|at|by|:|is)? {levy}', ({ levy }) => tax({ act: 'sell', obj: 'goods' }, levy)], ['tax (all|every|each)? (sale|sales) (at|by|of)? {levy}', ({ levy }) => tax({ act: 'sell', obj: 'goods' }, levy)],
  ['(a)? {levy} (sale|sales) tax', ({ levy }) => tax({ act: 'sell', obj: 'goods' }, levy)], ['(sale|sales) tax (of|at|is|:)? {levy}', ({ levy }) => tax({ act: 'sell', obj: 'goods' }, levy)],
  ['(charge|bill) (everyone|{folk}) {levy}', ({ folk: f, levy }) => poll(f ?? {}, levy)],

  // ---- undoing ----------------------------------------------------------------------------------------------------------------------------
  [`(the|that|this|our|all|every)? {lawword} (for|on|about|against|of|that (mentions|mention|is about|are about)) (all|any)? {it} (is|are) (hereby)? (repealed|over|gone|ended|no more|cancelled)`, ({ lawword: k, it }) => strike({ ...kindFind(k), obj: it.obj })],
  [`(the|that|this|our|all|every)? {lawword} (for|on|about|against|of) {doings} (is|are) (repealed|over|gone|ended|no more|cancelled)`, ({ lawword: k, doings: d }) => undo(d, kindOf[k] ?? undefined)],
  ['(the|that|this|our|all)? (curfew) (is|are) (repealed|over|gone|ended|no more|cancelled)', () => strike({ act: 'loiter' })],
  ['(the|our|all|every)? {thing} {lawword} (is|are) (repealed|over|gone|ended|no more|cancelled)', ({ lawword: k, thing }) => strike({ ...kindFind(k), obj: thing.obj })],
  ['{doings} (is|are) (no longer|not|not (any longer|anymore)) (rewarded|paid|paid for)', ({ doings: d }) => undo(d, PAYING)],
  [`(the town|we|i) (no longer|will not|will no longer|does not|do not|shall not|must not|are not going to|will never) (pay|pays|paying) (for|anything for|anyone for|people for) {doings}`, ({ doings: d }) => undo(d, PAYING)],
  [`(the town|we|i) (no longer|will no longer|shall not|will never) (pay|pays) for {it}`, ({ it }) => strike({ do: PAYING, obj: it.obj })], ['(no more|stop|end|no) (money|cash|payment|payments|reward|rewards|bounty|bounties|pay|paying) for {it}', ({ it }) => strike({ do: PAYING, obj: it.obj })],
  [`{it} (is|are) (no longer|not) worth (anything|money|a reward)`, ({ it }) => strike({ do: PAYING, obj: it.obj })],
  ['(no (more)?|end|scrap|abolish|cancel|stop) (all)? (tax|taxes|taxing|taxation)', () => strike({ do: ['tax'] })], ['no (more)? tax on {it}', ({ it }) => strike({ do: ['tax'], obj: it.obj })],
  ['(tax nobody|nobody (pays|pay) (any)? (tax|taxes)|nobody (may|shall|must|should|will|has to|is to|can) (pay (any)? (tax|taxes)|be taxed)|(tax|taxes) {lifted})', () => strike({ do: ['tax'] })],
  [`{folk} (is|are|shall be|will be) (exempt|excused|free) from (all|the|any|paying)? {lawword}`, ({ folk: f, lawword: k }) => (kindOf[k] ? exempt(kindOf[k], f) : null)],
  [`{folk} (pay|pays|shall pay|must pay|will pay|should pay|owe|owes) no (more)? (tax|taxes)`, ({ folk: f }) => exempt(['tax'], f)], ['no (more)? (tax|taxes) (for|on|from) {folk}', ({ folk: f }) => exempt(['tax'], f)],
  [`{folk} (do not|does not|need not|shall not|must not|will not|never|no longer) (have to)? (pay|pays) (any)? (tax|taxes)`, ({ folk: f }) => exempt(['tax'], f)],
  [`(do not|never|nobody (may|shall|must|should|is to)|(anyone|{folk}) (is|are) not to) (stop|cease|end|repeal|scrap|cancel|abolish|touch|change) (paying|the {lawword}|taxing) (for|on|about)? (the)? ({it}|{thing} (catcher|catchers))?`,
    ({ lawword: k, it, thing: t }, i, j, T) => { const o = (it ?? t)?.obj, w = T.slice(i, j).map((x) => x.w); return stands({ ...(k ? kindFind(k) : { do: w.includes('taxing') ? ['tax'] : PAYING }), ...(o && { obj: o }) }); }],

  [`{subj} {mode} pay (all|their|the|any)? (tax|taxes)`, ({ subj: s, mode: m }) => (m.m === 'must' && !s.no && !s.only ? stands({ do: ['tax'] }) : null)],

  [`(silence|quiet|peace|peace and quiet) ${BE} (kept|observed|maintained)`, () => ({ mode: 'ban', rules: [{ act: 'noise' }] })],

  // ---- beasts ---
  [`{it} (may not|must not|shall not|should not|can not|are not to|is not to|do not) (run|roam|wander|walk|be|be let|be left|go) (free|loose|about|wild)?`, ({ it }) => (all(it.obj, BEASTS) ? { mode: 'ban', rules: [{ act: 'release', obj: it.obj }] } : null)],
  [`no {it} (running|roaming|wandering|walking)? (free|loose|about|wild)`, ({ it }) => (all(it.obj, BEASTS) ? { mode: 'ban', rules: [{ act: 'release', obj: it.obj }] } : null)],
  // a word may not be said
  ['{subj} {mode} (say|use|utter|speak|write) (the)? (word|words|name|name of) {any}', ({ subj: s, mode: m, any }) => (s.only || (m.m === 'may' && !s.no) || m.m === 'only' || any.split(' ').length > 4 ? null :
    custom({ words: `say the word ${any}`, known: true }, (s.no ? m.m !== 'ban' : m.m === 'ban') ? 'ban' : 'must', s))],
  ['(no|ban|stop|do not|never) (saying|using|say|use) (the)? (word|words) {any}', ({ any }) => custom({ words: `say the word ${any}`, known: true }, 'ban')],
  [`(the|all|every|our)? {it} (is|are|shall be|will be|must be) (now)? (protected|safe|sacred|holy|untouchable|off limits|to be left alone|left alone|spared|under (my|our|the town's)? protection)`, ({ it }) => spare(it)],
  ['(protect|spare|save) (the|all|our|every)? {it}', ({ it }) => spare(it)], ['leave (the|all|our)? {it} alone', ({ it }) => spare(it)],
  [`(set|let|turn) {it} (free|loose)`, ({ it }) => (all(it.obj, BEASTS) ? { mode: 'must', rules: [{ act: 'release', obj: it.obj }] } : null)],

  // ---- more than one act in one ban -------------------------------------------------------------------------------------------------------
  [`{doings} without {free} (is|are) (now)? ${ILLEGAL}`, ({ doings, free: f }) => { const c = clause('ban', {}, doings); return c && !Array.isArray(c) ? { ...c, licence: f.free } : null; }],
  ['(it|that|this|which) (costs|will cost|shall cost|is) {money}', ({ money }) => ({ follows: (d) => (d.licence ? { fee: money, free: null } : null) })],
  ['(a)? (fine|penalty) (for|on) (cheats|cheaters|cheating|liars|lying|fraud) (is|of|:)? {money}', ({ money }) => ({ follows: (d) => (['bounty'].includes(d.rules?.[0]?.do) ? { cheat: money, free: null } : null) })],
  ['(cheats|cheaters|liars) (pay|must pay|are fined|shall pay) {money}', ({ money }) => ({ follows: (d) => (['bounty'].includes(d.rules?.[0]?.do) ? { cheat: money, free: null } : null) })],
  ['(a|the)? licence (costs|is|will cost|shall cost|will be) {money}', ({ money }) => ({ follows: (d) => (d.licence ? { fee: money, free: null } : null) })],

  // ---- things that are had, kept or worn, and people who are not wanted -------------------------------------------------------------------
  [`(every|each|all|any)? {it} (must|should|shall|have to|has to|need to|needs to|will) (always)? be (kept)? (on (a)? (lead|leash|leads|leashes|chain|chains)|leashed|chained|muzzled)`, ({ it }, i, j, T) => (all(it.obj, BEASTS) ?
    custom({ words: `keep ${OBJ[[].concat(it.obj)[0]].many} ${/^(?:leashed|on)$/.test(T[j - 1].w) || /lea[ds]/.test(T[j - 1].w) ? 'on a leash' : T[j - 1].w}`, known: true }, 'must') : null)],
  ['(no|ban) (all|any|more)? {folk} (allowed|welcome|allowed in|in town)?', ({ folk: f }) => (!f.who ? null : f.who.every((w) => ['visitor', 'newcomer', 'merchant', 'sailor', 'smuggler'].includes(w)) ? clause('ban', f, [{ act: 'goto', at: ['town'] }]) :
    soft(clause('ban', f, [{ act: 'goto', at: ['town'] }]), 'You did not say what they may not do. I have put coming into the town.'))],
  ['(no|ban) {carried} (in|on|at) {where}', ({ carried: t, where }) => ({ mode: 'ban', rules: [{ act: 'own', obj: t.obj, at: where }] })],
  [`{carried} ${BE}? ${ILLEGAL} (in|on|at) {where}`, ({ carried: t, where }) => ({ mode: 'ban', rules: [{ act: 'own', obj: t.obj, at: where }] })],
  [`(charging)? (rent|rents) ${BE}? (now)? ${ILLEGAL}`, () => clause('ban', {}, [{ act: 'rent', obj: 'house' }])],
  ['(nobody|no {folk}) (is|gets|get|are|may get|shall get|must get) (ever)? (evicted|thrown out|kicked out)', () => ({ mode: 'ban', rules: [{ act: 'evict' }] })],
  ['(nobody|no {folk}) (is|gets|get|are|may get|shall get|must get) (ever)? {sacked}', ({ folk: f }) => (f && (f.who?.join() !== 'worker' || f.is) ? null : { mode: 'ban', rules: [{ act: 'dismiss' }] })],
  ['(double|triple|halve) (the|all|all the|everyone|their|our)? {priced}', ({ priced: x }, i, j, T) => (T[i].w === 'halve' ? share(x, 50) : share(x, T[i].w === 'double' ? 200 : 300, true))],
  ['{priced} (must|should|shall|will|are|is)? (be)? (doubled|tripled|double|triple)', ({ priced: x }, i, j, T) => share(x, /^dou/.test(T[j - 1].w) ? 200 : 300, true)],
  ['{pay} to {do}', ({ pay, do: v }) => { const d = doneFor(v, { p: 12 }, pay.who); return d && { ...d, notes: ['You gave no figure. I have put one shilling.'] }; }],
  ['(reward|pay) {whoever}', ({ whoever: w }) => { const d = paid(w, { p: 12 }); return d && { ...d, notes: ['You gave no figure. I have put one shilling.'] }; }],
  ['snitches get (stitches|snitches|punished)', () => ({ ...clause('ban', {}, [{ act: 'report' }]) })],
  // the book has no list of the sick: it is written into the habit
  [`(the|all|any)? {ailing} {mode}? (stay|stays|remain|remains|keep|be) (at)? (home|indoors|inside|in|in bed)`, ({ ailing: a, mode: m }) => (!m || m.m === 'must' ? custom({ words: `stay home when ${a}`, known: true }, 'must') : null)],
  [`{ailing} {mode} (go out|leave (home|the house)|be (out|outside)|work|go to work)`, ({ ailing: a, mode: m }, i, j, T) => (m.m === 'ban' ? custom({ words: `${/work/.test(T[j - 1].w) ? 'work' : 'go out'} when ${a}`, known: true }, 'ban') : null)],

  // ---- habits, in the player's own words ------------------------------------------------------------------------------------------------
  [`(no|no more|ban|stop|forbid|outlaw|quit|end|prohibit) (all|any|the)? {habiting}`, ({ habiting: h }) => custom(h, 'ban')], [`{habiting} ${BE}? (now|strictly)? ${ILLEGAL}`, ({ habiting: h }) => custom(h, 'ban')],
  [`{habiting} ${BE} ${DUTY}`, ({ habiting: h }) => custom(h, 'must')], [`{habiting} (is|means|:|,|gets you|and)? (a)? {pen}`, ({ habiting: h, pen: p }) => ({ ...custom(h, 'ban'), pen: p.pen })],
  [`(a)? {money} fine for {habiting}`, ({ money, habiting: h }) => ({ ...custom(h, 'ban'), pen: { kind: 'fine', m: money } })],
  ['(everyone|anyone|whoever|people|{folk}) (is|are)? (caught|seen|found) {being} {mid}? {pen}', ({ folk: f, being, mid, pen: p }) => within(punish([being], f ?? {}, p), mid)],
  ['{crook} (must|shall|should|will) be punished', ({ crook }) => clause('ban', {}, [crime[crook]])],
  ['{passive}', ({ passive: h }) => (h.twice ? null : custom(h, h.not ? 'ban' : 'must'))],
  ['(everyone|anyone|whoever|people) (caught|seen|found) {habiting} {pen}', ({ habiting: h, pen: p }) => ({ ...custom(h, 'ban'), pen: p.pen })],
  [`(anyone|whoever|those|people) (who)? {habits} ,? ${YOU}? (will|shall|must)? {pen}`, ({ habits: h, pen: p }) => ({ ...custom(h, 'ban'), pen: p.pen })], [`if (you|anyone|people|someone) {habits} ,? ${YOU}? (will|shall|must)? {pen}`, ({ habits: h, pen: p }) => ({ ...custom(h, 'ban'), pen: p.pen })],
  [`{subj} (is|are) (banned|forbidden|barred|prohibited) from {habiting}`, ({ subj: s, habiting: h }) => (s.no || s.only ? null : custom(h, 'ban', s))], ['no {folk} {habiting}', ({ folk: f, habiting: h }) => custom(h, 'ban', f)],
  [`${ILLEGAL} to {habit}`, ({ habit: h }) => (h.known || !h.ours ? custom(h, 'ban') : null)], [`it (is|shall be) ${ILLEGAL} to {habit}`, ({ habit: h }) => custom(h, 'ban')], [`it (is|shall be) ${DUTY} to {habit}`, ({ habit: h }) => custom(h, 'must')],
  ['(do not|never) {habit}', ({ habit: h }) => custom(h, 'ban')], ['{habit}', ({ habit: h }) => (h.known ? custom(h, 'must', {}, { alone: true }) : null)],
  ['{habit}', ({ habit: h }) => ({ bare: true, follows: (d) => (d.said && !d.alone && h.known && !(d.said.who?.only) ? custom(h, d.said.mode, d.said.who) : null) })],
  ['{subj} (now)? {habits}', ({ subj: s, habits: h }) => (s.no ? custom(h, 'ban', s) : s.every ? custom(h, 'must', s) : null)],
  // what stands before a bare "give" was "the town". "Give the poor a loaf every day", "bakers must give one bread to poor people each morning"
  ...['give {folk:to} (a|an|one|{n}) {thing}', 'give (a|an|one|{n}) {thing} (away|free|for free|for nothing)? to {folk:to}'].map((p) => [`({subj} {mode})? ${p} (each|every|a|per) (day|morning|evening|afternoon|week)`,
    ({ subj: s, mode: m, to, n, thing: t }, i, j, T) => (!to.who || (!s && T[i].b - T[i].a > 5) || !all(t.obj, WARES) || (s && (s.no || s.only || m.m !== 'must')) ? null :
      noted({ mode: 'must', rules: [{ do: 'require', act: 'give', obj: t.obj, ...omit(s ?? {}, 'every', 'each', 'shop', 'age'), to: to.who, amt: { n: n ?? 1, unit: 'item', per: T[j - 1].w === 'week' ? 'week' : 'day' } }], subject: true },
        /^(?:morning|evening|afternoon)$/.test(T[j - 1].w) ? `I count by the day, and not by the ${T[j - 1].w}.` : ''))]),
  // no ware of the town's: the buckets are not meant
  ['({subj} {mode})? drink (more|some|only|clean|fresh|enough|cold)? water', ({ subj: s, mode: m }, i, j, T) => (s && (s.only || m.m === 'only' || (m.m === 'may' && !s.no)) ? null :
    custom({ words: T.slice(T.findIndex((t, k) => k >= i && t.w === 'drink'), j).map((t) => t.w).join(' '), known: true }, s && (s.no || m.m === 'ban') ? 'ban' : 'must', s ?? {}, s ? {} : { alone: true }))],
  ['only {folk} (may|can|should|must) {habit}', ({ folk: f, habit: h }) => ({ ...custom(h, 'ban'), rules: custom(h, 'ban').rules.map((r) => ({ ...r, unless: [omit(f, 'age')] })) })],
  ['(no|ban|no more|ban on|forbid|outlaw|cancel|scrap|abolish|stop) (all|any|the)? {trap}', ({ trap: h }) => custom(h, 'ban')], [`{trap} ${BE}? (now)? ${ILLEGAL}`, ({ trap: h }) => custom(h, 'ban')], [`{subj} {mode} (wear|have on) {trap}`, ({ subj: s, mode: m, trap: h }, i, j, T) => (h.head !== 'wear' || (s.no && T.slice(i, i + 5).some((t) => /^(?:needs?|has|have)$/.test(t.w))) || s.only || (m.m === 'may' && !s.no) || m.m === 'only' ? null :
    custom(h, (s.no ? m.m !== 'ban' : m.m === 'ban') ? 'ban' : 'must', s))],
];
function tenth(p, a, b) { const n = Math.round(100 * a / b); return n > 0 && n < 100 && p ? tax({ act: 'fish' }, { n, unit: 'pct' }, omit(p, 'age')) : null; }

/** Slots of these patterns, beside those of plain-parts.js. */
export const MOREPARTS = {
  offence: [['(swear word|swear|curse|bad word|rude word|swearword)', () => ({ act: 'custom', words: 'swear' })], ['(theft|robbery|burglary|robberies|thefts)', () => crime.thief], ['(fight|brawl|punch)', () => ({ act: 'fight' })],
    ['(lie|lies|lying)', () => ({ act: 'custom', words: 'tell lies' })], ['(smuggling run)', () => crime.smuggler], ['(loud)? (noise|noises)', () => ({ act: 'noise' })], ['(eviction|evictions)', () => ({ act: 'evict' })],
    ['(insult|insults)', () => ({ act: 'insult' })]],
  carried: [['{thing}', ({ thing: t }) => (all(t.obj, new Set(['cart', 'boat'])) ? t : null)]],
  ailing: [['(the)? (sick|ill|unwell) (people|person|ones|folk)?', () => 'sick'], ['(anyone|people|those|everyone|whoever) (who (is|are|feels|feel))? (sick|ill|unwell)', () => 'sick'], ['whoever is (sick|ill|unwell)', () => 'sick']],
  being: [['(drunk|naked|asleep|barefoot|idle)', (c, i, j, T) => ({ act: 'custom', words: `be ${T[i].w}` })]],
  act1: [['(afternoon|daily|short)? (nap|naps|siesta|sleep)', () => ({ act: 'sleep', short: true })], ['(church|prayers|prayer)', () => ({ act: 'pray' })], ['(silence|quiet)', () => ({ act: 'noise', flip: true })]],
  howit: [['(kills|killed|has killed) (it|one|them)', () => 'kill'], ['(catches|caught) (it|one|them)', () => 'catch'], ['(brings|hands|turns) (it|one|them) (in|over|to (the)? (clerk|town|courthouse))', () => 'surrender']],
  lifted: [['(is|are) (repealed|over|gone|ended|no more|cancelled|illegal|forbidden)', () => true]],
};
