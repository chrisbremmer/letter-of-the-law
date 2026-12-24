// The thread of cause and effect (DESIGN 9): from a case card back, person by person, to the words of the law. Each red button asks a
// question ("Who taught Osbert?") and the camera answers it. main.js makes one, and while it is `on` calls its frame(), not the director's.
// chainFor() is pure and reads only the log; a chain that is dull, or cannot be proved, is not offered.
//
//   const thread = createThread({ stage, director: () => director, result: () => game.state.result, log: () => game.log,
//     root, paper: { h, art, leaf, act, link, say, bust }, reduced, phone, code, problem });       paper: from ui/access.js and ui/cards.js
//   thread.offer(stop)   { ask } for a link on the case card, or null: then there is no link
//   thread.open(stop)    begins.   thread.on, frame(dt)   while it runs.   drop()   ends it because the game went on to another screen.
// The week stands still meanwhile: nobody calls the director, whose snapshot and clock are only read, and the camera returns to its card.
import { binder } from '../story/claims.js';
import { firstName, goodName, introduce, isPerson, nameOf, pronouns, roleOf, tradeName } from '../story/text.js';
import { SITES } from '../data/sites.js';
import { EYE, LIMITS } from '../stage/eye.js';
import { createDirector, inView } from './director.js';
import { slotOf } from './gags.js';
import { createLead } from './lead.js';
import { path } from './routes.js';
import { MARKS } from './snapshot.js';

// ---- the chain -------------------------------------------------------------------------------------------------------------
const MOST = 4, LINKS = 4;                      // faces in one chain, or a friend does not finish it. Names in one breath: see passed()
const RESPECTED = new Set([5, 6, 7, 8]);                                         // the vicar, the constable, his mother, the surveyor
const COURT = SITES[32].door, COURTHOUSE = 13, DAWN = 3;         // where laws come from: "As it is written" stands over the door
/** What was done once is told with its day, a habit with its beginning. */
const ONCE = new Set(['lend', 'register', 'relocate']);
/** Nobody has to think of letting rats go. The idea worth following is the one that filled the house with them. */
const IDEA = { release: ['breed'], surrender: ['resell', 'breed'] };

/** What somebody did, in one line, the most telling way first. mine: the days that count, from their own beginning to the week's end. */
const DEEDS = {
  relabel: (c, who, good, d) => { const s = c.all('SALE', { seller: who, made: good, d }).find((x) => x.named !== x.made);
    return s && ['Sold {n} under the name of {named}.', { named: c.good(s, 'named'), n: c.count({ k: 'SALE', where: { seller: who,
      made: good, named: s.named, d }, get: 'sum', of: 'n' }, { good }) }, [s]]; },
  release: (c, who, good, d) => { const e = c.all('RELEASE', { who, good, d })[0], born = { k: 'SOURCE', where: { who, good, d },
    get: 'sum', of: 'born' };
    return e && c.ask(born) > 0 && ['Let {n} go on {day}. Had bred {born} at home.', { born: c.count(born),
      n: c.count(e, 'n', { good }), day: c.day(e, 'd') }, [e]]; },
  breed: (c, who, good, d) => { const e = c.all('SOURCE', { who, good, d }).find((x) => x.born > 0), sum = (k, of) => ({ k,
    where: { who, good, d }, get: 'sum', of }), paid = sum('CLAIM', 'paid'), n = e && c.count(sum('SOURCE', 'born'), { good });
    return e && [c.ask(paid) > 0 ? 'Bred {n} at home. The town paid {sum}.' : 'Bred {n} at home.', { n, sum: c.money(paid) }, [e]]; },
  resell: (c, who, good, d) => { const s = c.all('SALE', { buyer: who, made: good, d })[0], paid = { k: 'CLAIM', where: { who, good, d },
    get: 'sum', of: 'paid' };
    return s && c.ask(paid) > 0 && ['Bought {n}. The town paid {sum}.', { n: c.count({ k: 'SALE', where: { buyer: who, made: good, d },
      get: 'sum', of: 'n' }, { good, a: true }), sum: c.money(paid) }, [s]]; },
  lend: (c, who, good, d) => { const l = c.all('LEND', { good, d }).find((x) => x.to === who || x.from === who), to = l?.to === who;
    return l && [to ? 'Borrowed {n} from {who} for the inspector.' : 'Left {n} with {who} while the inspector called.',
      { n: c.count(l, 'n', { good, a: true }), who: c.name(l, to ? 'from' : 'to') }, [l]]; },
  register: (c, who, good, d) => { const e = c.all('TRADE', { who, d })[0], word = e && tradeName(e.to);
    return e && [`Went to the courthouse, and came out ${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}.`, {}, [e]]; },
  relocate: (c, who, good, d) => { const m = c.all('FIRM', { purse: who, op: 'move', d })[0];
    return m && m.from !== m.spot && ['Moved the business from {from} to {spot}.', { from: c.place(m, 'from'), spot: c.place(m, 'spot') },
      [m]]; },
  swap: (c, who, good, d) => { const e = c.all('SWAP', { a: who, gaveGood: good, d })[0];
    return e && ['Swapped {n} instead of selling.', { n: c.count({ k: 'SWAP', where: { a: who, gaveGood: good, d }, get: 'sum',
      of: 'gaveN' }, { good, a: true }) }, [e]]; },
  covert: (c, who, good, d) => { const e = c.all('SALE', { seller: who, made: good, covert: 1, d })[0];
    return e && ['Sold {n} at the back door.', { n: c.count({ k: 'SALE', where: { seller: who, made: good, covert: 1, d }, get: 'sum',
      of: 'n' }, { good, a: true }) }, [e]]; } };

/** When somebody first did it: this week by the day, before that by how long ago. */
function since(c, e, monday) {
  const term = (of, d) => ({ get: 'term', where: { d }, of }), make = (frame, fills) => c.make('card.since', { fills, refs: [e] }, frame);
  if (e.d >= monday) return make(ONCE.has(e.act) ? 'That was on {day}.' : 'Since {day}.', { day: c.day(e, 'd') });
  if (c.ask(term('week', e.d)) >= 1) return make('{n} earlier.', { n: c.weeks({ get: 'minus', a: term('week', monday),
    b: term('week', e.d) }) });
  return make('Began {n} before you came.', { n: c.count({ get: 'minus', a: term('base'), b: { k: 'IDEA', where: { id: e.id }, get: 'max',
    of: 'd' } }, { unit: 'day' }) });
}
/** Those between the first of all and the last one shown, in one breath: "Taught Maude, who taught Agnes." from: [first, ..., shown] */
function passed(c, way) {
  const on = way.slice(1), fills = Object.fromEntries(on.map((e, i) => [`p${'abcdef'[i]}`, c.first(e, 'who')]));
  return c.make('card.passed', { fills, refs: on, people: [way[0].who], when: on.map((e, i) => c.is({ k: 'IDEA', where: { id: e.id },
    get: 'first', of: 'from' }, '==', way[i].who)) }, `Taught ${on.map((e, i) => `{p${'abcdef'[i]}}`).join(', who taught ')}.`);
}

/** The question that leads to the law. "Who taught her?" only where the last sheet can answer that nobody did. */
const taught = (idea, who) => (idea?.from === -1 ? `And who taught ${firstName(who)}?` : 'What did the law say?');

/** The chain for one stop, or null. Steps come in the order they are walked: away from the card, and ending at the law. */
export function follow(stop, { log, play, book }) {
  const monday = play.firstDay, days = [monday, monday + 6], law = book.find((l) => l.id === stop.law);
  if (!law || !stop.dodge) return null;
  const c = binder(log, { law, days }), [act, thing] = stop.dodge.split(' '), good = thing && thing !== 'null' ? thing : null;
  const steps = [], add = (who, e, says, ask, more = {}) => steps.push({ who, ref: e.ref ?? `E${e.id}`, day: e.d, hour: e.outSlot ?? e.s,
    says: says.filter(Boolean), ask, ...more });
  let asks = '', worth = 0, root = null, found = '';

  if (stop.kind === 'payer') {                                                   // who told on them? A rival in the same trade is a story
    const fine = c.all('FINE', { who: stop.who, law: stop.law, d: days }).find((f) => f.by !== 6 && isPerson(f.by));
    const e = fine && c.all('REPORT', { about: stop.who, law: stop.law, d: days }).find((r) => r.who === fine.by); if (!e) return null;
    const own = c.all('FINE', { who: e.who, d: days })[0], paid = c.money(e, 'paid'), fills = { who: c.name(e, 'about') };
    asks = 'Who told the constable?'; worth = own || roleOf(e.who) === roleOf(stop.who) ? 2 : 0;
    add(e.who, e, [e.paid > 0 ? c.make('card.told', { fills: { ...fills, paid }, refs: [e] }, 'Reported {who}, for {paid}.')
      : c.make('card.told', { fills, when: [c.is({ k: 'REPORT', where: { id: e.id }, get: 'first', of: 'paid' }, '==', 0)], refs: [e] },
        'Reported {who}. Was paid nothing.'),
    own && c.make('card.own', { fills: { sum: c.money(own, 'sum'), day: c.day(own, 'd') }, refs: [own] },
      'Was fined {sum} too, on {day}.')], 'What did the law say?');
  } else {
    // Everybody who ever had this idea, and whom they had it from. A chain runs through people only while each link is a record.
    for (const idea of IDEA[act] ?? [act]) {
      const had = new Map(c.all('IDEA', { act: idea, good, d: [0, days[1]] }).reverse().map((e) => [e.who, e])), up = (who) => {
        const way = []; for (let e = had.get(who); e && way.length < 12; e = had.get(e.from)) way.push(e); return way; };
      const deed = (e) => { for (const kind of [act, idea]) { const x = DEEDS[kind]?.(c, e.who, good, [e.d - (e.d % 7), days[1]]);
        const says = x && c.make('card.deed', { fills: Object.fromEntries(Object.entries(x[1]).filter(([k]) => x[0].includes(`{${k}}`))),
          refs: x[2], people: [e.who] }, x[0]); if (says) return says; } return null; };
      /** From somebody back to the first. Too many between them: the nearest are visited, and the first one names the rest. */
      const tell = (way) => { const n = way.length, near = n <= MOST - 1 ? n : Math.max(2, n - LINKS); if (!n || near >= MOST ||
        way.at(-1).from !== -1) return null;
        const met = near === n ? way : [...way.slice(0, near), way.at(-1)], says = met.map(deed); if (says.includes(null)) return null;
        const gap = near < n && passed(c, way.slice(near - 1).reverse()); if (near < n && !gap) return null;
        return met.map((e, i) => ({ e, says: gap && i === near ? [gap, says[i]] : [says[i], since(c, e, monday)],
          ask: gap && i === near - 1 ? 'Where did it start?' : `Who taught ${firstName(e.who)}?` })); };
      const rate = (way) => way.length + way.filter((e) => RESPECTED.has(e.who)).length + (way.at(-1)?.d < monday ? 1 : 0);
      const own = up(stop.who), first = own[0]?.who === stop.who && own.length > 1 ? own.slice(1) : null;
      let way = first && rate(first) >= 2 - (stop.kind === 'spread' && idea === 'lend' ? 1 : 0) ? first : null, told = way && tell(way);
      asks = `Who taught ${firstName(stop.who)}?`;
      if (!told && own.length < 2) {                                              // the first of all: then the other way, to whom it went
        const down = [...had.keys()].map(up).map((w) => [w, w.findIndex((e) => e.who === stop.who)]).filter(([w, i]) => i > 0 &&
          w[0].d >= monday).map(([w, i]) => w.slice(0, i)).filter((w) => rate(w) >= 2 && w.length < MOST).sort((a, b) => rate(b) - rate(a));
        for (const w of down.slice(0, 4)) if (!told) { const says = w.map(deed); if (says.includes(null)) continue;
          told = w.map((e, i) => ({ e, says: [says[i], since(c, e, monday)], ask: i === w.length - 1 ? taught(own[0], stop.who)
            : `Who taught ${firstName(e.who)}?` }));
          way = w; asks = `Who copied ${firstName(stop.who)}?`; root = own[0]; } }
      if (!told) continue;
      found = idea; worth = rate(way); root ??= way.at(-1); for (const { e, says, ask } of told) add(e.who, e, says, ask);
      break; }
    if (!found) return null;
    // Whoever bought it from the town first had to buy it from somebody.
    if (found === 'resell') {
      const all = c.all('SALE', { buyer: root.who, made: good, d: [root.d, days[1]] }).filter((s) => isPerson(s.seller) && s.seller < 203);
      const s = all.sort((a, b) => b.n - a.n)[0], q = s && { k: 'SALE', where: { seller: s.seller, made: good, d: days } };
      if (s && c.ask({ ...q, get: 'distinct', of: 'buyer' }) >= 3) { worth++;
        steps.at(-1).ask = `Who sold ${pronouns(root.who).him} the ${goodName(good, { many: true })}?`;
        add(s.seller, s, [c.make('card.deed', { fills: { n: c.count({ ...q, get: 'sum', of: 'n' }, { good, a: true }), who: c.count({ ...q,
          get: 'distinct', of: 'buyer' }, { unit: 'person' }) }, refs: [s] }, 'Sold {n} to {who} that week.'),
        c.make('card.price', { fills: { price: c.money(s, 'price') }, refs: [s] }, 'Took {price} for each.')],
        taught(root, root.who), { hour: s.slot }); } }
    // Whoever borrowed for the inspector left somebody with nothing in the house for two hours.
    const loan = found === 'lend' && c.all('LEND', { good, d: days }).find((l) => l.to === stop.who);
    if (loan && steps.length < MOST) { worth++; steps.unshift({ who: loan.from, ref: `E${loan.id}`, day: loan.d, hour: loan.outSlot,
      says: [c.make('card.deed', { fills: { out: c.hour(loan, 'outSlot'), back: c.hour(loan, 'backSlot') }, when: [c.is({ k: 'LEND',
        where: { id: loan.id }, get: 'first', of: 'backDay' }, '==', loan.d)], refs: [loan] }, 'Lent it at {out}. Had it back at {back}.')]
        .filter(Boolean), ask: asks.replace('Who', 'And who') }); asks = `Whose ${goodName(good, { one: true })} was it?`; }
  }
  if (worth < 2 || steps.some((s) => !s.says.length)) return null;
  steps.push(theLaw(c, stop, law, root, monday));
  return { stop: stop.id, kind: stop.thread, ask: asks, worth, steps };
}

/** The last step. Whoever has nobody to thank read it in the notice. */
function theLaw(c, stop, law, root, monday) {
  const start = c.all('LAW', { law: law.id })[0], was = law.via === 'inherited', w = stop.card.words, turned = was && w.text !== law.typed;
  const nobody = root && c.make('card.nobody', { fills: { who: c.name(root.who) }, when: [c.is({ k: 'IDEA', where: { id: root.id },
    get: 'first', of: 'from' }, '==', -1)], refs: [root] }, 'Nobody taught {who}.');
  const reach = root && stop.kind !== 'spread' && { k: 'IDEA', where: { act: root.act, good: root.good, d: [0, monday + 6] },
    get: 'distinct', of: 'who' };
  return { who: -1, ref: start ? `E${start.id}` : null, day: monday, hour: DAWN, law: law.id, says: [nobody, reach && c.ask(reach) > 2 &&
    c.make('card.reach', { fills: { n: c.count(reach, { unit: 'person' }) }, refs: [root] }, 'By Sunday, {n} had done it.')]
    .filter(Boolean),
  words: turned ? { text: law.typed, ...(stop.guilt ?? {}) } : w, then: turned ? w : null,
  whose: was ? 'The old law' : law.toWit && w.text === law.toWit
    ? 'The clerk’s words, your seal' : 'Your words', ask: null };
}

/** The chain a card may offer, or null. One idea is told once, on its last card: no thread gives away what a later card will show. */
export function chainFor(stop, result, log) {
  const { stops, play, book } = result, same = (s) => s.law === stop.law && s.dodge === stop.dodge;
  return stops.slice(stops.findIndex((s) => s.id === stop.id) + 1).some(same) ? null : follow(stop, { log, play, book });
}

// ---- where to look ---------------------------------------------------------------------------------------------------------
const INSIDE = 1, ASLEEP = 2;
/** Slots at which to show somebody, the best first: doing it if they can be seen, else out before bedtime, on that day or near. */
export function moments(step, stop, play) {
  if (step.who < 0) return [DAWN];
  const t = (step.day - play.firstDay) * 12 + (step.hour ?? 3), old = !(t >= 0 && t < play.slots);
  const here = Math.floor(old ? slotOf(stop, play) : t), far = old ? 0.04 : 0.4;                // an older deed ties nobody to a day
  const cues = new Set((play.cues ?? []).filter((x) => x.who === step.who && x.ref === step.ref).map((x) => x.slot)), list = [];
  for (let s = 3; s < play.slots; s++) {
    const f = play.flags[s * play.P + step.who], h = s % 12; if (f & ASLEEP || h < 3 || h > 10) continue;
    list.push([(cues.has(s) ? 6 : 0) - (f & INSIDE ? 3 : 0) + (h > 3 && h < 9 ? 3 : 0) - Math.abs(s - here) * far, s]); }
  // two hours at one place at the most: whoever cannot be seen there at ten will not be seen there at noon
  const met = {}, spot = (s) => play.spot[s * play.P + step.who];
  return list.sort((a, b) => b[0] - a[0]).filter(([, s]) => (met[spot(s)] = (met[spot(s)] ?? 0) + 1) <= 2).slice(0, 6).map((x) => x[1]);
}

/** How badly somebody can be seen from in front: 9 behind a house, otherwise how many people stand in the way. */
function hidden(p, who) {
  if (p.marks[who] & MARKS.HIDDEN || !inView(p.x[who], p.z[who])) return 9; let n = 0;
  // the wood on the hill lies beyond the point to which the camera goes: it would show the trees next to them
  if (p.x[who] < LIMITS.x[0] || p.x[who] > LIMITS.x[1] || p.z[who] < LIMITS.z[0] || p.z[who] > LIMITS.z[1]) return 8;
  for (let j = 0; j < p.n; j++) if (j !== who && !(p.marks[j] & MARKS.HIDDEN)) { const dz = p.z[j] - p.z[who];
    if (dz > 0.15 && dz < 2.4 && Math.abs(p.x[j] - p.x[who] + dz * 0.14) < 0.55) n++; }
  return n;
}

// ---- the paper and the wool --------------------------------------------------------------------------------------------------
// Real wool on the paper: never by colour alone, so red is two-ply, green is plaited, and grey is a loose single strand.
const NS = 'http://www.w3.org/2000/svg';
const ply = (c, d, extra = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='${NS}' width='14' height='12'>`
  + `<g fill='none' stroke='${c}' stroke-width='3.4' stroke-linecap='round'>${d}</g>${extra}</svg>`)}")`;
const light = (d) => `<path d='${d}' fill='none' stroke='#fff' stroke-opacity='.35' stroke-width='1'/>`;
const WOOL = { red: ply('#9c2a1d', `<path d='M-3 9L6 3M4 9L13 3M11 9L20 3'/>`, light('M0 6.2L5 2.8M7 6.2L12 2.8')),
  green: ply('#3f5f4c', `<path d='M0 3L7 9L14 3M0 9L3 6.4M11 6.4L14 9'/>`, light('M1 3L6 7.4')),
  grey: ply('#6f6a62', `<path d='M0 6Q3.5 2.5 7 6T14 6' stroke-width='2'/>`) };
const CSS = `
:has(>.thread.down)>.case:not(.thread){visibility:hidden}
.thread .wool{list-style:none;display:flex;align-items:center;margin:.1rem 0 .2rem!important;padding:0}
.thread .wool li{--w:min(2.6rem,15cqw);flex:0 0 auto;display:flex;align-items:center;justify-content:center;
width:var(--w);height:var(--w);position:relative}
.thread .wool li+li{margin-left:calc((100% - var(--w)*var(--n))/(var(--n) - 1))}
.thread .wool li+li:before{content:"";position:absolute;right:calc(100% - .35rem);top:calc(50% - 6px);height:12px;
width:calc((100cqw - var(--w)*var(--n))/(var(--n) - 1) + .7rem);background:var(--ply) 0 50%/14px 12px repeat-x;z-index:-1}
.thread .wool li.ahead:before{background:radial-gradient(circle,#2b1c1566 1.3px,#0000 1.8px) 0 50%/9px 12px repeat-x}
.thread .wool{container-type:inline-size;position:relative;z-index:0}
.thread .wool svg{width:100%;height:100%}
.thread .wool li:not(.here) svg{transform:scale(.8)}
.thread .wool li.ahead{font:700 1.2rem/1 var(--book);color:var(--ink2)}
.thread .wool li.here:after{content:"";position:absolute;inset:auto .5rem -.25rem;height:3px;background:var(--red)}
.thread .wool.fresh li.here:before{animation:spin .8s cubic-bezier(.4,0,.3,1) both}
.thread .says{font-size:1.25rem;line-height:1.28}.thread .says+.says{color:var(--ink2);font-size:1.1rem}
.thread q{font-weight:700;font-size:1.3rem;line-height:1.25}.thread q mark{color:inherit;background:none;border-bottom:3px solid var(--red)}
.thread .small{color:var(--red2);font:400 .875rem/1.3 var(--wood)}.thread .foot{flex-wrap:wrap}
@keyframes spin{from{clip-path:inset(0 0 0 100%)}to{clip-path:inset(0)}}`;
const NOTICE = '<path d="M12 7h24l2 34H10zM17 15h14M17 21h14M17 27h9" fill="#fffaf0" stroke="#2b1c15" stroke-width="2.4"/>';

export function createThread({ stage, director, result, log, root, paper, reduced = () => false, phone = false, code = () => 0,
  problem = () => null }) {
  const { h, art, leaf, act, link, say, bust } = paper, style = h('style', {}, CSS), slip = leaf(root, stage, { cls: 'case thread' });
  root.append(style);
  // Two directors of our own, whose stage has a camera that does not listen: one dresses the town for the next hour while the other's is
  // still on show. The week's own director is left alone.
  let showing = false, wool = null, now = null;
  const houses = [0, 1].map(() => { const o = { held: null }; o.set = createDirector({ stage: { shot() {},
    capture: () => Promise.resolve(null), apply(s) { o.held = s; s.thread = wool; if (showing) stage.apply(s); } }, reduced: true, phone,
    log, code, problem }); return o; });
  const walked = new Map();                      // the people already met on other threads this term: the same walk twice is a dull one
  const card = (s) => `${result()?.week} ${s.id}`;                                // a card may be printed again, better; it stays that card
  const stale = (c, s) => { const l = c.steps.filter((x) => x.who >= 0).slice(1);
    return l.length > 0 && l.every((x) => (walked.get(`${x.who} ${x.ref}`) ?? card(s)) !== card(s)); };
  let known = null, seen = new Map(), chain = null, stop = null, at = -1, t = 0, leg = 0, from = null, still = [], spun = [], opener = null;
  const find = (s) => { const r = result(); if (r !== known) { known = r; seen = new Map(); } if (!r?.play || !s) return null;
    if (!seen.has(s.id)) { const c = chainFor(s, r, log()); seen.set(s.id, c && stale(c, s) ? null : c); } return seen.get(s.id); };
  const step = () => chain.steps[at];

  /** The town at the hour of this step, not yet shown: the first of a few hours at which nothing and nobody hides them. And where. */
  function dress(s) {
    const r = result(), { play } = r, { set } = now, tries = moments(s, stop, play);
    let best = tries[0], least = 99, on = -1; showing = false;
    const put = (slot) => { on = slot; set.play(r, [{ id: 'thread', kind: 'thread', slot: slot % 12, who: s.who, gag: null, law: stop.law,
      day: play.firstDay + Math.floor(slot / 12), spot: s.who < 0 ? COURTHOUSE : play.spot[slot * play.P + s.who], card: {} }]);
    set.seek(slot, { at: 'thread' }); set.frame(0); };
    for (const slot of tries) { put(slot); const n = s.who < 0 ? 0 : hidden(now.held.people, s.who);
      if (n < least) { least = n; best = slot; } if (!n) break; }
    if (on !== best) put(best); s.seen = least < 9; const p = now.held.people;
    return s.who < 0 ? { x: COURT.x, z: COURT.z } : { x: p.x[s.who], z: p.z[s.who] };
  }
  // The two shots without a place of their own (stage/eye.js), aimed like the director's: from where no roof or tree hides the face.
  const lead = createLead({ phone: () => phone }); let kept = null;
  function look(name, s, ms) {
    const cut = reduced(); stage.shot(name, { focus: cut && s.who >= 0 ? s.place : focus(s), ms, cut }); }
  /** Goes to them; near: close up, if there is anywhere to see the face from. */
  function visit(s, near, ms) {
    const p = now.held.people, x = p.x[s.who], z = p.z[s.who], aim = (name) => lead.aim(name, x, z, now.held, { who: s.who });
    s.place = { x, z }; let name = 'act'; if (near && !aim('hero').hidden) name = 'hero'; else aim('act');
    if (!reduced()) lead.depart(name); look(name, s, ms); }

  function go(i) {
    const fore = i > at; at = i; now = houses[now === houses[0] ? 1 : 0];
    const s = step(), to = dress(s); if (fore) spun[i] = from ? path([from.x, from.z], [to.x, to.z]) : null;
    from = to; s.place = to; t = 0;
    wool = { kind: chain.kind, points: Float32Array.from(spun.slice(1, i + 1).flatMap((p) => (p ? [...p] : []))), k: reduced() ? 1 : 0 };
    now.held.thread = wool;
    if (reduced()) { leg = 2; showing = true; stage.apply(now.held); lay();
      if (s.who < 0) look('court', s, 0); else visit(s, true, 0); return; }
    // Time holds its breath, the camera leaves, and the town changes the hour behind its back.
    leg = 0; if (s.who < 0) look('court', s, 2200); else visit(s, false, 1500); lay();
  }
  const focus = (s) => (s.who < 0 ? { spot: COURTHOUSE } : { who: s.who, ...s.place });
  function frame(dt) {
    if (!chain) return; t += dt;
    if (leg === 0 && t >= 0.7) { leg = 1; showing = true; }
    if (leg === 1 && t >= 1.35) { leg = 2; if (step().who >= 0) visit(step(), true, 1100); }
    if (wool) wool.k = reduced() ? 1 : Math.min(1, t / 1.6);
    if (showing) now.set.frame(leg ? dt : 0);
  }

  // ---- one slip of paper for each step
  const knots = (n) => h('ol', { class: 'wool fresh', style: `--n:${n + 1};--ply:${WOOL[chain.kind] ?? WOOL.red}`,
    'aria-label': `${chain.kind} thread, ${at + 1} of ${n}` }, h('li', {}, bust(stop.who)), chain.steps.map((s, i) => h('li',
    { class: i === at ? 'here' : i > at ? 'ahead' : '' }, i > at ? '?' : s.who < 0 ? art(NOTICE) : bust(s.who))));
  /** The law as it was typed, with the words that let them do it underlined. */
  const quoted = (w) => h('q', {}, w.from === null || w.from === undefined || w.to <= w.from ? w.text
    : [w.text.slice(0, w.from), h('mark', {}, w.text.slice(w.from, w.to)), w.text.slice(w.to)]);
  function lay() {
    const s = step(), last = at === chain.steps.length - 1, name = s.who < 0 ? '' : introduce(s.who), lines = s.says.map((x) => x.text);
    const forth = act(last ? 'Back to the case' : s.ask, () => (last ? close() : next()));
    slip.el.classList.toggle('still', reduced());
    slip.down({ label: s.who < 0 ? s.whose : name, focus: forth, body: [knots(chain.steps.length),
      s.who < 0 ? null : h('header', { class: 'who' }, h('h2', {}, h('b', {}, nameOf(s.who)), h('i', {}, roleOf(s.who)))),
      s.who < 0 ? lines.map((x) => h('p', { class: 'says' }, x)) : null,
      s.words && [h('p', { class: 'small' }, s.whose), quoted(s.words)],
      s.words?.omitted && h('p', { class: 'says' }, `It did not say “${s.words.omitted}”.`),
      s.then && [h('p', { class: 'small' }, 'Then yours'), quoted(s.then)],
      s.who < 0 ? null : lines.map((x) => h('p', { class: 'says' }, x))],
    foot: [link('Back', () => (at ? go(at - 1) : close())), forth] });
    say(name && `${name}.`, lines.join(' '), s.words && `${s.whose}: ${s.words.text}`,
      s.words?.omitted && `It did not say ${s.words.omitted}.`, s.then && `Then yours: ${s.then.text}`);
  }
  const next = () => { if (chain && at < chain.steps.length - 1) go(at + 1); };
  function keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const f = { Escape: close, ArrowRight: next, ArrowLeft: () => (at ? go(at - 1) : close()) }[e.key]; if (!f) return;
    e.preventDefault(); e.stopImmediatePropagation(); f();
  }

  /** Puts everything back. quiet: the game has moved on by itself, so the director and the focus are no longer ours. */
  function end(quiet) {
    if (!chain) return; const back = stop; chain = stop = null; at = -1; showing = false; wool = null;
    removeEventListener('keydown', keys, true); for (const el of still) el.inert = false; still = []; slip.up();
    if (quiet) return; Object.assign(EYE.act, kept.act); Object.assign(EYE.hero, kept.hero);
    const seg = director().segments.find((x) => x.kind === 'card' && x.stop.id === back.id);
    // By place, not by person: until the next picture the stage still has everybody where the thread had them.
    const real = director().snapshot, p = real?.people, w = seg?.focus?.who ?? -1; if (real) stage.apply(real);
    if (seg) stage.shot(seg.shot, { focus: p && w >= 0 && !(p.marks[w] & MARKS.HIDDEN) ? { x: p.x[w], z: p.z[w] } : seg.focus, cut: true });
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }
  const close = () => end(false);

  return {
    get on() { return chain !== null; }, get step() { return at; }, get chain() { return chain; },
    offer(s) { try { const c = find(s); return c ? { ask: c.ask, steps: c.steps.length } : null; } catch { return null; } },
    open(s) {
      const c = find(s); if (!c || chain) return false; chain = c; stop = s; at = -1; spun = [];
      kept = { act: { ...EYE.act }, hero: { ...EYE.hero } };
      for (const x of c.steps) if (x.who >= 0 && !walked.has(`${x.who} ${x.ref}`)) walked.set(`${x.who} ${x.ref}`, card(s));
      const p = director().snapshot?.people; from = p && s.who >= 0 ? { x: p.x[s.who], z: p.z[s.who] } : null;
      // The card stays where it lies, underneath, and out of reach.
      still = [...root.children].filter((el) => el !== slip.el && el !== style && !el.inert); opener = document.activeElement;
      for (const el of still) el.inert = true;
      addEventListener('keydown', keys, true); go(0); return true; },
    next, frame, close, drop: () => end(true),
    dispose() { end(true); slip.dispose(); style.remove(); },
  };
}
