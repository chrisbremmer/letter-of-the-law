// Two small decisions about a picture before it is engraved or drawn, kept apart so that they can be tested without a page:
// which part of a photograph is printed, and what the paper says of why a term ended. Used by ui/paper-view.js and ui/clipping.js.
import { breadDays, capital, moneyShort, trust } from '../story/text.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * The part of a W by H photograph to print in a frame of this aspect: { x, y, w, h }. at: the face it is about, 0..1 each way.
 * heads: a crowd. Then the picture goes in close, on the fullest part.
 */
export function crop(W, H, aspect, { at = null, heads = null, close = 1 } = {}) {
  let w = Math.min(W, H * aspect), h = w / aspect, cx = W / 2, cy = H / 2;
  if (at) { if (W > H * 1.15) { w *= 0.7; h *= 0.7; } /* a wide window shows a lot of wall */ cx = at.x * W; cy = at.y * H + h * 0.08; }
  else if (heads?.length) {
    w *= 0.62; h *= 0.62; let most = -1;
    for (const [x, y] of heads) {
      const X = clamp(x * W, w / 2, W - w / 2), Y = clamp(y * H, h / 2, H - h / 2);
      const n = heads.filter(([a, b]) => Math.abs(a * W - X) < w * 0.46 && Math.abs(b * H - Y) < h * 0.42).length;
      if (n > most) { most = n; cx = X; cy = Y; } }
  } else { w /= close; h /= close; }
  const x = clamp(cx - w / 2, 0, W - w), y = clamp(cy - h / 2, 0, H - h);
  return { x, y, w, h, face: at && { x: (at.x * W - x) / w, y: (at.y * H - y) / h }, reach: (0.42 * h) / w };
}

// The marks of a term, as sim/term.js judges them (DESIGN section 8)
const NEEDS = { purse: 0, bread: 2, trust: 40 }, ABOVE = [['Tolerated', 46], ['Missed', 52]];
/** Why it ended so, in a sentence or two that need no other: every mark that was missed, or how far off the next verdict was. */
export function reason(ending) {
  const { how, counters: c } = ending ?? {}; if (!c) return null;
  const short = (k) => ({ purse: () => `The chest must not end below nothing. It ended at ${moneyShort(c.purse)}.`,
    bread: () => `Bread must last two days. It would have lasted ${breadDays(c.bread)}.`,
    trust: () => `Trust must end at 40. It ended at ${trust(c.trust)}.` })[k]();
  if (how === 'below') return Object.keys(NEEDS).filter((k) => c[k] < NEEDS[k]).map(short).join(' ') || null;
  if (how === 'bankrupt') return 'The chest was empty and in debt on two Sundays running.';
  if (how === 'runout') return 'Trust was below 25 on two Sundays running.';
  if (how === 'famine') return 'A tenth of the town had gone two days without food.';
  if (how === 'survived' || how === 'tolerated') { const [name, mark] = ABOVE[how === 'survived' ? 0 : 1];
    return `${capital(name)} takes a Trust of ${mark}. You had ${trust(c.trust)}.`; }
  return null;
}
