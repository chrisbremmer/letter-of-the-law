// The photographs for the newspaper. While a term is played it keeps a picture of everybody who had a card, taken when their face can be
// seen, and one of the fullest square by daylight. At the end it finds the one that belongs to the headline. Called by main.js, which
// passes find() to ui/paper-view.js. What the page was not open for has no picture: then the square is printed, and says that it is.
import { ground } from '../stage/layout.js';
import { EYE } from '../stage/eye.js';
import { clear } from '../show/sight.js';
import { nameOf } from '../story/text.js';

const FACE = 1.05, HIDDEN = 1, SIZE = 1100;
                   // where a face is on somebody 1.4 tall; the long side of a photograph, in pixels
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "Nessa Crake, Monday of week 1": who and when, and nothing the picture does not show. */
export const captionOf = ({ who, week, day }) => `${who >= 0 ? nameOf(who) : 'Port Verbatim'}, ${DAYS[day]} of week ${week}`;

/**
 * Which photograph belongs to a paper. cards: { who, week, stop, slot }. The stop the headline is about comes first, then somebody the
 * headline or
 * its story names, the latest first, then the culprit of that week nearest to its hour. Null if there is none: then nobody's face may
 * stand for the story.
 */
export function choose(paper, cards, stops = []) {
  const refs = new Set(paper?.headline?.refs ?? []), told = stops.find((s) => s.card?.did?.refs?.some((r) => refs.has(r)));
  // a headline without names still tells of one hour, and of that week's culprits: they are the people it is about
  const shot = paper?.headline ? paper.shot : null, near = shot && cards.filter((c) => c.week === shot.week).sort((a, b) =>
    Math.abs(a.slot - shot.slot) - Math.abs(b.slot - shot.slot))[0];
  const named = new Set([...(paper?.headline?.people ?? []), ...(paper?.lead?.people ?? [])]), late = [...cards].reverse();
  return cards.find((c) => told && c.stop === told.id) ?? late.find((c) => named.has(c.who)) ?? near ?? null;
}

/** stage and director: functions, because both can be built anew. free(): the part of the window no paper covers, in CSS pixels. */
export function createAlbum({ stage, director, game, free, wait = (fn, ms) => setTimeout(fn, ms) }) {
  let cards = [], square = null, code = null, turn = 0;
  /** Is the face in the picture, with nothing before it? People stand in the way too, and in the rain so do their umbrellas. */
  function facing(who, box) {
    const p = director()?.snapshot?.people, at = stage().project(who), E = EYE.now;
      if (!p || !at.visible || !E.at || p.marks[who] & HIDDEN) return null;
    const x = (at.x - box.left) / box.width, y = (at.y - box.top) / box.height; if (x < 0.1 || x > 0.9 || y < 0.12 || y > 0.88) return null;
    const px = p.x[who], pz = p.z[who], py = ground(px, pz) + FACE, d = Math.hypot(E.x - px, E.y - py, E.z - pz), posts = [];
    for (let i = 0; i < p.n; i++) if (i !== who && !(p.marks[i] & HIDDEN) && Math.hypot(p.x[i] - px, p.z[i] - pz) < d) {
      const foot = ground(p.x[i], p.z[i]); posts.push([p.x[i], p.z[i], 0.26, foot, foot + 1.35]); }
    return open(px, py, pz, posts) ? { x, y } : null;
  }
  const open = (x, y, z, posts) => { const E = EYE.now, d = Math.hypot(E.x - x, E.y - y, E.z - z);
    return clear(x, y, z, (E.x - x) / d, (E.y - y) / d, (E.z - z) / d, 0.5, d - 0.3, posts); };
  /** Everybody who can be made out, as places in the picture: not those behind an awning. */
  function crowd(box) {
    const p = director()?.snapshot?.people, out = []; if (!p) return out;
    for (let i = 0; i < p.n; i++) { const at = p.marks[i] & HIDDEN ? null : stage().project(i); if (!at?.visible) continue;
      const x = (at.x - box.left) / box.width, y = (at.y - box.top) / box.height; 
      if (x > 0 && x < 1 && y > 0 && y < 1 && open(p.x[i], ground(p.x[i], p.z[i]) + FACE, p.z[i])) out.push([x, y]); }
    return out;
  }
  async function snap(box, about) {
    const k = SIZE / Math.max(box.width, box.height), life = code, seen = await stage().capture(Math.round(box.width * k),
      Math.round(box.height * k));
    const c = document.createElement('canvas'); c.width = seen.width; c.height = seen.height; c.getContext('2d').drawImage(seen, 0, 0);
      seen.close?.();
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86)); return blob && life === code ? { ...about, blob } : null;
  }
  async function portrait(stop, week) {
    const box = free(), at = box && facing(stop.who, box); if (!at) return;
    const got = await snap(box, { who: stop.who, stop: stop.id, week: week.week, slot: hour(stop, week.play), day: Math.floor(hour(stop,
      week.play) / 12), at });
    if (got) cards = [...cards.filter((c) => c.stop !== stop.id), got];
  }
  const hour = (stop, play) => (stop.slot >= 12 || stop.day === undefined ? stop.slot : (stop.day - play.firstDay) * 12 + stop.slot);
  async function view(state) {
    const box = free(), heads = box && (director()?.snapshot?.night ?? 1) < 0.35 ? crowd(box) : [];
      if (heads.length <= (square?.heads.length ?? 7)) return;
    const got = await snap(box, { who: -1, stop: null, week: state.week, day: 0, heads }); if (got) square = got;
  }
  const quietly = (job) => { Promise.resolve().then(job).catch(() => { /* a photograph that failed is a photograph fewer */ }); };
  return {
    /** Called with every new state. The camera is given time to come to rest, and whoever turns the card at once still leaves a picture. */
    update(s, was) {
      if (s.code !== code) { code = s.code; cards = []; square = null; }
      if (s.screen === was.screen && s.stop === was.stop) return; const mine = ++turn;
      const later = (fn, ms) => wait(() => { if (mine === turn && !document.hidden) quietly(fn); }, ms);
      if (s.screen === 'card') for (const ms of [150, 1300]) later(() => portrait(s.stops[s.stop], s.result), ms);
      if (['problem', 'writing'].includes(s.screen)) later(() => view(s), 2700);
    },
    /** For the paper: { src, at, heads, caption } or null. */
    find(paper) {
      const got = (paper?.plain ? null : choose(paper, cards, game.weeks.flatMap((w) => w.stops))) ?? square; if (!got) return null;
      return { src: got.blob, at: got.at ?? null, heads: got.heads ?? null, caption: captionOf(got) };
    } };
}
