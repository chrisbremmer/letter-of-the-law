// The one door to the offline reader. clerk.js calls it; nothing else does.
// The files beside this one are copies of lab/clerk/offline, made by tests/clerk/port-offline.mjs. Only this file knows the shape of their answer,
// so a newer reader can be dropped in without touching the clerk.
import { read as hearOut, ready as warm } from './reader.js';

export const ready = () => warm();

const READ = { sure: 'exact', change: 'exact', unsure: 'nearest', wish: 'wish' };
// The reader's own padding, for when it has no loss to name. The clerk would rather say nothing.
const PADDING = /^I have used every word|^It leaves the rest/, QUOTED = /^It leaves out “/;
const shape = (o, lost) => ({ rules: o.rules ?? [], changes: o.changes ?? [], lost, guesses: o.guesses ?? [], conf: Math.max(0, Math.min(1, o.p ?? 0)) });

/**
 * opts: have, a Set of the features built, or null for all; book, [{ id, text, rules }]; week, a rule for this week.
 * -> { read: exact | nearest | wish | decline, rules, changes, lost, guesses, conf, others: [{ rules, changes, lost, guesses, conf }], say }
 * lost holds the player's own words, struck out, then what the clerk had to give up. In others it holds whole sentences.
 */
export function read(text, opts = {}) {
  const r = hearOut(text, opts), told = (o) => (o.lost ?? []).filter((s) => !PADDING.test(s)), [top, ...rest] = r.offers;
  const others = (l) => l.map((o) => shape(o, told(o))), none = { rules: [], changes: [], lost: [], guesses: [], conf: 0 };
  if (!top || !READ[r.status]) return { read: 'decline', ...none, others: others(r.offers), say: '' };
  if (r.status === 'wish') return { read: 'wish', ...none, others: others(r.offers), say: r.say ?? '' };
  const lost = [...r.left.map((x) => x.text.replace(/\s+/g, ' ').trim()).filter(Boolean), ...told(top).filter((s) => !QUOTED.test(s))];
  return { read: READ[r.status], ...shape(top, lost), others: others(rest), say: r.say ?? '' };
}
