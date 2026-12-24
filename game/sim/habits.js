// Habits: things people can be seen to do that change nothing else in the town. Walking on the left, wearing a hat, throwing out slops,
// putting a lamp in the window, swearing. A law may ask for one, forbid it, tax it, license it or pay for it, in the player's own words.
//
// An engine law about a habit has the act for its verb and `habit`, the thing or the words, so that two habits of one kind stay apart;
// `door` if it is done at one's own door and not out of doors. LawBook tells them apart by a number, `rite`, handed to assess() and commit()
// where other acts hand over their noise.
//
// Doing it takes a moment and a little patience. Leaving it off, when a law asks for it, is what the penalty is for; so is doing it when
// a law forbids it. For a law that forbids, the habit belongs to about one person in five, always the same ones: natural() below. They miss
// it, do it where or when they still may, or do it quietly after dark. Nothing here is drawn by lot, and nothing is faked: whoever is
// counted has stood there and chosen.
import { AX, NIGHT } from './data.js';

export const HABITS = 'custom light clean repair build dump feed wear show teach beg gamble insult gossip pray petition fight carry'.split(' ');
/** Asked for by the week, like an errand. The others are asked for wherever and whenever the law says. */
export const ERRANDS = new Set(['clean', 'repair', 'build', 'dump', 'feed', 'teach', 'pray', 'petition']);
/** Done at home, unless the law names another place. */
export const HOMELY = new Set(['light', 'repair', 'build', 'feed', 'clean']);
/** How many days from one time to the next, for those who do it unasked. */
const EVERY = { fight: 7, build: 7, repair: 7, petition: 7 };

export const everyWeek = (act) => EVERY[act] > 1;

// ---- who does it unasked ------------------------------------------------------------------------------------------
function mix(s, n) { let h = 0x811c9dc5 ^ Math.imul(n + 1, 0x9e3779b1); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ h >>> 13) >>> 0; }
const about = (verb, habit) => `${verb} ${habit}`;
/** Is this one of theirs? One in five, whoever they are and whatever the law. */
export const natural = (verb, habit, id) => id >= 0 && mix(about(verb, habit), id) % 5 === 0;
/** The number a law's habit goes by in the book. */
export const riteOf = (l) => 1000 + mix(about(l.on.verb[0], l.habit) + (l.door ? ' in' : ''), 0) % 1e6;

/** The habits in a list of laws, each once: { rite, verb, habit, door, asked, often }. asked: one must do it whenever the law says so.
 * often: somebody asks or pays for it, so it may be done every day. */
export function rites(laws) {
  const m = new Map(); for (const l of laws) if (l.habit !== undefined) {
    const x = m.get(l.rite) ?? { rite: l.rite, verb: l.on.verb[0], habit: l.habit, door: !!l.door, asked: false, often: false }; m.set(l.rite, x);
    if (l.effect === 'require' || l.effect === 'subsidy') x.often = true;
    if (l.effect === 'require' && !l.counts) x.asked = true; }
  return m.size ? [...m.values()] : null;
}

// ---- the choice -----------------------------------------------------------------------------------------------------
const net = (a) => a.money + a.push - a.penalty, DARK = (h) => h >= 9 || h <= 2;
const later = (r, x) => (r.rites?.[x.rite] ?? -99) + (x.often ? 1 : EVERY[x.verb] ?? 1);
/** What doing it is worth to this person, before any law: what they would miss, or the bother. */
const worth = (x, r) => (natural(x.verb, x.habit, r.id) ? 0.6 + mix(x.habit, r.id + 500) % 100 / 50 : -(0.15 + 0.5 * (r.sloth ?? 0.4) + mix(x.habit, r.id + 900) % 100 / 400));
/**
 * To do it or not, here and now, and how: { does, cv, gain, was, else_ }, or null if no law has a word to say and nobody would do it anyway.
 * gain: what the best of it is worth. was: the same with no law at all. bit: a law that had a say, or -1.
 */
function weigh(T, r, x, h, place) {
  const B = T.book, due = T.day >= later(r, x); if (!due && !x.asked) return null; if (x.verb === 'light' && !x.asked && !DARK(h)) return null;
  const w = due || x.asked ? worth(x, r) : 0, keep = B.bits; B.bits = 0;
  const ask = (n, cv) => B.assess(x.verb, r, 0, n, 0, h, place, cv, x.rite), a = ask(1, 0), z = x.asked ? ask(0, 0) : null, dark = NIGHT(h);
  const bits = B.bits; B.bits = keep | bits; const o = { does: 0, cv: 0, gain: z === null ? 0 : net(z), was: Math.max(0, w), bits };
  if (z !== null && z.illegal && dark) { const n = net(ask(0, 1)); if (n > o.gain) { o.gain = n; o.cv = 1; } }                 // who looks at a hat after dark?
  o.skip = o.gain; o.open = w + net(a); if (o.open > o.gain) { o.gain = o.open; o.does = 1; o.cv = 0; }
  if (a.illegal) { const n = 0.8 * w + net(ask(1, 1)); if (n > o.gain) { o.gain = n; o.does = 1; o.cv = 1; } }
  return o;
}

// ---- hooks ------------------------------------------------------------------------------------------------------------
const INDOORS = new Set([AX.sleep, AX.idle, AX.home, AX.make]), AWAKE = new Set([AX.idle, AX.home, AX.make]);
/** The last answer for each place, for one person in one block: people look at many acts in few places. */
let seen = new Map(), whose = null, when = -1, book = null;
/** H.term: a law about a habit makes some places and hours a little worse, or better, to be out in. */
export function term(T, r, act, good, h, place) {
  const B = T.book; if (B.rites === null || INDOORS.has(act)) return null;
  if (whose !== r || when !== T.stamp * 16 + h || book !== B) { seen.clear(); whose = r; when = T.stamp * 16 + h; book = B; }
  let o = seen.get(place); if (o === undefined) {
    let gain = 0, bits = 0; for (const x of B.rites) { if (x.door) continue; const d = weigh(T, r, x, h, place); if (d === null || d.bits === 0) continue; gain += d.gain - d.was; bits |= d.bits; }
    seen.set(place, o = bits ? { gain, pen: 0, bit: 31 - Math.clz32(bits), bits } : null); }
  if (o === null) return null; B.bits |= o.bits; return o;
}
/** Somebody is here, now: every habit that belongs here is kept, dropped or broken. */
function act(T, r, h, place, door) {
  for (const x of T.book.rites) {
    if (x.door !== door) continue; const d = weigh(T, r, x, h, place); if (d === null || (d.bits === 0 && !d.does)) continue;
    if (T.rec.on && r.id >= 0 && d.bits & T.book.news && d.does !== (d.was > 0 ? 1 : 0)) told(T, r, x, d, h, place);
    if (d.does) { T.commit(x.verb, r, 0, 0, 1, 0, place, d.cv, x.rite); r.rites = { ...r.rites, [x.rite]: T.day }; }
    else if (x.asked) T.commit(x.verb, r, 0, 0, 0, 0, place, d.cv, x.rite);
  }
}
/** For the log: whoever takes a habit up or leaves it off because of a law. Once a week each. */
function told(T, r, x, d, h, place) {
  const list = (T.notes.habits ??= new Map()), week = (T.day / 7) | 0, k = r.id * 1e7 + x.rite; if (list.get(k) === week) return; const B = T.book, bits = B.bits;
  const laws = T.because({ r, act: x.verb, good: 0, per: 'once', choice: d, value: d.gain, bits: d.bits, key: (o) => (o === null ? -1 : o.does), again: () => weigh(T, r, x, h, place) ?? { does: 0, cv: 0 },
    worth: (o) => (o.does ? d.open : d.skip), tell: () => (d.does ? 'idle' : x.verb), lapsed: false });
  B.bits = bits; if (!laws.length) return; list.set(k, week); T.tellWhy(r, d.does ? x.verb : 'refrain', 0, laws, 'once');
}
/** H.did: everybody seen out of doors is reported there by the engine, once in every block. */
export function did(T, r, verb, place) { if (verb === 'roam' && T.book.rites !== null) act(T, r, T.slot, place, false); }
/** H.slot: whoever is at home and awake as the hour begins. */
export function slot(T, h) {
  const B = T.book; if (B.rites === null || !B.rites.some((x) => x.door)) return;
  for (const r of T.R) if (AWAKE.has(r.act) && !(r.jail > 0) && r.house >= 0) act(T, r, h, B.home(r), true);
}
