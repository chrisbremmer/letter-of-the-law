// Everything a resident can do. This is the whole list: laws, schemes and the log all speak in these words.
export const ACTIONS = ['sleep', 'idle', 'work', 'buy', 'sell', 'swap', 'gift', 'lend', 'visit', 'make', 'gather', 'breed', 'release',
  'surrender', 'export', 'steal', 'queue', 'hide', 'relabel', 'covert', 'hoard', 'resell', 'hire', 'dismiss', 'shift', 'relocate', 'split',
  'register', 'rehouse', 'permit', 'report', 'caught', 'hungry', 'home', 'reopen', 'falseReport', 'empty', 'nightrun', 'front', 'circle',
  'evict', 'rough', 'shelter', 'quit', 'underpay', 'let', 'share', 'import', 'burnt', 'brawl', 'vacate', 'jail', 'soup', 'parcel', 'ruin'];
export const AX = Object.fromEntries(ACTIONS.map((a, i) => [a, i]));
// What a person does without needing a new idea. Everything else, when a law is the reason for it, must be thought of or copied.
const ORDINARY = new Set(['sleep', 'idle', 'work', 'buy', 'visit', 'queue', 'home', 'steal', 'permit', 'hire', 'dismiss', 'evict', 'let', 'report', 'vacate', 'release']);
export const NEEDS_IDEA = ACTIONS.map(a => !ORDINARY.has(a));
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const NIGHT = h => h >= 10 || h <= 2;
