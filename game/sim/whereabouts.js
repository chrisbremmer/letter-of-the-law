// Where people are, for laws about being somewhere: how many are in one place, who must turn up, who must be asleep, and the constable's
// hours. Being seen out of doors is the engine's own event, `roam`, with the place in it, so "nobody may go in there" needs nothing
// from here. A law with `crowd` counts heads: whoever comes when that many are there already breaks it.
// `attend` and `sleep` are asked about by hour. Turning up takes two hours, and whoever goes does nothing else meanwhile.
import { AX, SPOTS } from './data.js';
import { errand, where } from './laws.js';

const net = (a) => a.money + a.push - a.penalty, AWAKE = [3, 10];
/** The number of the spot or street, or of the quarter where neither is known: what counts as one place. */
const ground = (place) => (place >> 2 & 31) || (place >> 7 & 31) || 32 + (place & 3);
export const heads = (book, place) => book.heads.get(ground(place)) ?? 0;
/** The engine reports everybody seen out of doors once in every block. */
export function did(T, r, verb, place) { const B = T.book; if (verb === 'roam' && B.crowds) { const k = ground(place); B.heads.set(k, (B.heads.get(k) ?? 0) + 1); } }

const HELD = Object.freeze({ gain: -1000, pen: 0, bit: 0 });
/** H.term: whoever has turned up somewhere is not anywhere else; and what the law makes of sleeping now. */
export function term(T, r, act, h) {
  if (r.busy === T.day * 12 + h) return HELD; const B = T.book; if (act !== AX.sleep || B.by.sleep === undefined) return null;
  const at = T.bedOf(r), a = B.assess('sleep', r, 0, 1, 0, h, at, 0, 0), z = B.assess('sleep', r, 0, 0, 0, h, at, 0, 0); if ((a.touched | z.touched) === 0) return null;
  const top = 31 - Math.clz32(a.touched | z.touched); return { gain: net(a) - net(z), pen: a.penalty, bit: top }; }

/** The town as it was two hours ago, for what can only be told afterwards. */
function before(T, h, fn) {
  const B = T.book, { day, slot } = T, was = B.day, wd = B.wd; if (h === 0) { T.day = day - 1; B.day = was - 1; B.wd = (wd + 6) % 7; } T.slot = (h + 11) % 12; fn((h + 11) % 12);
  T.day = day; T.slot = slot; B.day = was; B.wd = wd;
}
/** Who slept in the two hours that are over, and who did not. */
function slept(T, h) { before(T, h, (was) => { for (const r of T.R) if (!(r.jail > 0) && r.busy !== T.day * 12 + was) T.commit('sleep', r, 0, 0, r.act === AX.sleep ? 1 : 0, 0, T.bedOf(r), 0, 0); }); }

// ---- turning up --------------------------------------------------------------------------------------------------------
/** What two hours are worth to somebody: a wage or a shop's takings, or an idle hour, less what sleep they have missed. */
function price(T, r, h) {
  const f = r.job >= 0 ? T.F[r.job] : r.firm >= 0 ? T.F[r.firm] : null, own = r.firm >= 0;
  return (f !== null && f.open[h] && r.worked < 5 ? (own ? 6 : f.wage * 2.2 - 0.6) : 0.8 + 0.8 * r.sloth) + r.fatigue * T.D.SLEEPY[(h - r.owl + 12) % 12] * 0.75;
}
/** The door they would go to: the first spot the law names, or the place where most things happen in its quarter. */
export function doorOf(T, l) { for (const s of SPOTS) if (l.spots >> s.id & 1) return where(Math.max(0, s.quarter), s.id); return l.placeIx >= 0 ? where(l.placeIx) : T.desk; }
const LATE = 4;
function attend(T, h) {
  const B = T.book, now = T.day * 12 + h; if (h < AWAKE[0] || h > AWAKE[1]) return;
  for (const l of B.by.attend) if (!B.asleep(l) && B.inTime(l, h)) {
    const place = doorOf(T, l), mask = errand.add(errand.none(), l); for (const r of T.R) {
      if (r.jail > 0 || r.busy === now || r.stocks === T.day || r.toil >= T.day) continue;
      const weigh = () => { const v = net(T.book.assess('attend', r, 0, 1, 0, h, place, 0, 0, r, 0, mask)); return { v, gain: v - price(T, r, h) }; };
      const keep = B.bits; B.bits = 0; const o = weigh(), bits = B.bits; B.bits = keep; if (!(o.gain > 0)) continue;
      // once a week, and any day will do: everybody has a day for it, and hurries when it is nearly over
      if (!l.days && !l.daily && B.wd !== r.id % 7 && 6 - B.wd > LATE - (r.id & 3)) continue;
      let sooner = true; for (let k = h + 1; k <= AWAKE[1] && sooner; k++) if (B.inTime(l, k) && price(T, r, k) < price(T, r, h) - 0.3) sooner = false; if (!sooner) continue;
      if (T.rec.on && bits & B.news) told(T, r, h, o, bits, weigh);
      r.busy = now; T.commit('attend', r, 0, 0, 1, 0, place, 0, 0, undefined, 0, mask); if (B.any('roam')) T.commit('roam', r, 0, 0, 1, 0, place, 0, 0); } }
}
function told(T, r, h, o, bits, weigh) {
  const list = (T.notes.turnout ??= new Map()), week = (T.day / 7) | 0; if (list.get(r.id) === week) return; const B = T.book, keep = B.bits, f = r.job >= 0 ? T.F[r.job] : r.firm >= 0 ? T.F[r.firm] : null;
  const laws = T.because({ r, act: 'attend', good: 0, per: 'block', choice: o, value: o.gain, bits, key: (x) => x.gain > 0, again: weigh, worth: () => 0, tell: () => (f !== null && f.open[h] ? 'work' : 'idle'), lapsed: false });
  B.bits = keep; if (laws.length) { list.set(r.id, week); T.tellWhy(r, 'attend', 0, laws, 'block'); }
}
/** H.slot */
export function slot(T, h) {
  const B = T.book; B.look(); if (B.crowds) B.heads.clear(); if (B.by.sleep !== undefined && T.day + h > 0) slept(T, h); if (B.by.attend !== undefined) attend(T, h);
}
