// Turns the log's own figures into words: money, numbers, names, hours, days, places and goods.
// The only place where engine coins become shillings (CONTRACTS 4.2). Used by story/, ui/, sim/term.js, in the worker and on the page.
// Every printer is pure, and print(as, value, form) reaches them all, so story/claims.js can print a fill again to check it.
import { ROSTER } from '../data/roster.js';
import { SPOTS } from '../sim/data.js';

const EPS = 1e-6, near = (x) => (Math.abs(x - Math.round(x)) < EPS ? Math.round(x) : x);
export const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const and = (list, word = 'and') => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${word} ${list.at(-1)}`);
const VOWEL = /^(hour|honest|heir|(?!one|uni|use)[aeiou])/i;
export const article = (noun) => `${VOWEL.test(noun) ? 'an' : 'a'} ${noun}`;

// ---- numbers --------------------------------------------------------------------------------------------------------
const ONES = `zero one two three four five six seven eight nine ten eleven twelve
thirteen fourteen fifteen sixteen seventeen eighteen nineteen`.split(/\s/);
const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** 170: "a hundred and seventy". Whole numbers below a million. */
export function spell(n) {
  if (n < 0) return `minus ${spell(-n)}`;
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  const [size, word] = n < 1000 ? [100, 'hundred'] : [1000, 'thousand'], top = Math.floor(n / size), rest = n % size;
  return `${top === 1 && rest < 100 ? 'a' : spell(top)} ${word}${rest ? (rest < 100 ? ' and ' : ' ') + spell(rest) : ''}`;
}
/** 1700: "1,700". */
export const figures = (n) => `${n < 0 ? '−' : ''}${String(Math.abs(Math.round(n)) || 0).replace(/\B(?=(\d{3})+$)/g, ',')}`;
/** The simulation deals in parts of a loaf. A part too small to round up to one is still not nothing. */
const scrap = (n) => n > EPS && n < 0.5;
/** Whether a thing counted n times is printed in the singular: "one loaf", "less than one loaf". */
export const single = (n) => scrap(n) || Math.round(n) === 1;
/** VOICE.md: words up to twelve, figures from 13. Speech, and a number that opens a sentence, are always in words. noun: one follows. */
export function number(n, { speech, open, noun } = {}) {
  const k = Math.round(n) || 0, words = speech || open || Math.abs(k) <= 12;
  const s = scrap(n) ? 'less than one' : k === 0 ? (noun ? 'no' : 'none') : words ? spell(k) : figures(k);
  return open ? capital(s) : s;
}
const ODD = { person: 'people', loaf: 'loaves', goose: 'geese', fish: 'fish', wife: 'wives', child: 'children', log: 'logs' };
export function plural(noun) {
  const at = noun.search(/ (of|with) /); if (at > 0) return plural(noun.slice(0, at)) + noun.slice(at);     // "loaves of bread"
  const [, head, last] = /^(.*?)([^ ]*)$/.exec(noun);
  return head + (ODD[last] ?? (/[a-z]{2}man$/.test(last) ? `${last.slice(0, -2)}en` : /(s|x|ch|sh)$/.test(last) ? `${last}es` : /[^aeiou]y$/.test(last) ? `${last.slice(0, -1)}ies` : `${last}s`));
}
/** count(13, 'person', { open: true }): "Thirteen people". count(0, 'rat'): "no rats". count(1, 'hen', { a: true }): "a hen". */
export function count(n, noun, form = {}) {
  if (!noun) return number(n, form);
  const s = form.a && Math.round(n) === 1 ? article(noun)
    : `${number(n, { speech: form.speech || form.open, noun: true })} ${single(n) ? noun : plural(noun)}`;
  return form.open ? capital(s) : s;
}
export const times = (n, form = {}) => {
  const s = n === 1 ? 'once' : n === 2 ? 'twice' : count(n, 'time', { speech: form.speech || form.open });
  return form.open ? capital(s) : s;
};

// ---- money. One engine coin is sixpence, so a coin is six old pennies -----------------------------------------------
// A whole number of coins is always printed exactly. The simulation also deals in parts of a coin: those go to the nearest penny while
// the sum is small enough for a penny to matter, then to the nearest sixpence, then to the nearest shilling.
const pennies = (coins) => {
  const c = near(coins), a = Math.abs(c), s = c < 0 ? -1 : 1;
  return s * (Number.isInteger(a) ? a * 6 : a < 10 ? Math.round(a * 6) : a < 40 ? Math.round(a) * 6 : Math.round(a / 2) * 12);
};
const PENCE = ['nothing', 'a penny', ...'two three four five six seven eight nine ten eleven'.split(' ').map((n) => `${n}pence`)];
/** 118: "59 shillings". 5: "two shillings and sixpence". */
export function money(coins, form = {}) {
  const p = pennies(coins), a = Math.abs(p), sh = Math.floor(a / 12), d = a % 12;
  const small = !d && Math.abs(coins) > EPS ? 'less than a penny' : PENCE[d];
  const large = () => count(sh, 'shilling', { speech: form.speech || form.open }) + (d ? ` and ${PENCE[d]}` : '');
  const s = (p < 0 ? 'minus ' : '') + (sh ? large() : small);
  return form.open ? capital(s) : s;
}
/** 5: "2s 6d". For figures on paper and counters. `sign` puts a plus before a gain. */
export function moneyShort(coins, { sign } = {}) {
  const p = pennies(coins), a = Math.abs(p), sh = Math.floor(a / 12), d = a % 12;
  return `${p < 0 ? '−' : sign && p > 0 ? '+' : ''}${sh || !d ? `${figures(sh)}s` : ''}${sh && d ? ' ' : ''}${d ? `${d}d` : ''}`;
}

// ---- the three counters. Rounded down, so that a counter never shows a mark the town has not reached ----------------
const down = (x, k = 1) => Math.floor(x * k + EPS) / k || 0;
export const purse = (coins) => `${figures(down(coins / 2))}s`;
export const breadDays = (days) => { const d = down(days, 10); return `${d.toFixed(1).replace(/\.0$/, '')} ${d === 1 ? 'day' : 'days'}`; };
export const trust = (x) => figures(down(x));

// ---- people. Ids as in section 4.3 ----------------------------------------------------------------------------------
const NOBODY = { '-1': 'the town', '-2': 'the ship', '-9': 'nobody' };
const someone = (id) => NOBODY[id] ?? (id > 202 ? 'a sailor' : null);
export const isPerson = (id) => Number.isInteger(id) && id >= 0 && id <= 262;
/** 5: "Rev. Tobit Lusk". The strangers past the end of the roster have no names: "a sailor". */
export const nameOf = (id) => { const p = ROSTER[id]; return p ? `${p.title ? `${p.title} ` : ''}${p.name}` : someone(id) ?? 'nobody'; };
export const firstName = (id) => (ROSTER[id] ? ROSTER[id].name.split(' ')[0] : nameOf(id));
export const roleOf = (id) => ROSTER[id]?.role ?? (id > 202 ? 'sailor' : '');
/** 0: "Nessa Crake, rat catcher". For a first mention. */
export const introduce = (id) => (ROSTER[id] ? `${nameOf(id)}, ${roleOf(id)}` : nameOf(id));
const PRO = { he: ['he', 'him', 'his'], she: ['she', 'her', 'her'], they: ['they', 'them', 'their'] };
export const pronouns = (id) => { const [he, him, his] = PRO[ROSTER[id]?.pro ?? 'they']; return { he, him, his }; };
/** The engine's word for a trade, as the register would print it. To describe somebody, use their role, which never changes. */
export const tradeName = (trade) => ({ publican: 'tavern keeper', fisher: 'fisherman', smith: 'blacksmith' })[trade] ?? trade;

// ---- time. Slots are two hours; slot 0 begins at midnight -----------------------------------------------------------
/** 11: "ten at night". `short`: "ten". `dawn` calls slot 3 daybreak, for what the engine decides overnight. */
export function hour(slot, { short, dawn, open } = {}) {
  const h = ((slot % 12) + 12) % 12 * 2, k = ONES[h % 12 || 12];
  const s = dawn && h === 6 ? 'daybreak' : h === 0 ? 'midnight' : h === 12 ? 'noon' : short ? k
    : `${k} ${h < 12 ? 'in the morning' : h < 18 ? 'in the afternoon' : h < 20 ? 'in the evening' : 'at night'}`;
  return open ? capital(s) : s;
}
/** 11: "10 pm". For the day ribbon and lists. */
export const clock = (slot) => {
  const h = ((slot % 12) + 12) % 12 * 2;
  return h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'am' : 'pm'}`;
};
const DAYS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
export const weekday = (day) => DAYS[((day % 7) + 7) % 7];
/** The number a player sees. `base` is term.base: 21 in a five-week town, 7 in a ten-week one. The prologue is -2, -1 and 0. */
export const weekOf = (day, base) => Math.floor((day - base) / 7) + 1;
export const weeks = (n, form = {}) => {
  const s = Math.round(n) === 1 ? 'a week' : count(n, 'week', { speech: form.speech || form.open });
  return form.open ? capital(s) : s;
};

// ---- places and goods -----------------------------------------------------------------------------------------------
const PREP = ['past', 'on', 'on', 'on', 'on', 'on', 'on', 'in', 'in', 'at', 'at', 'at', 'at', 'at', 'at', 'on', 'in', 'at', 'in', 'in'];
/** 3: "Hook Street". With `at`: "on Hook Street". */
export const place = (spot, { at, open } = {}) => {
  const n = SPOTS[spot]?.name ?? '', s = at && n ? `${PREP[spot]} ${n}` : n;
  return open ? capital(s) : s;
};
export const street = (n, form) => (n >= 1 && n <= 6 ? place(n, form) : '');                      // streets 1 to 6 are spots 1 to 6
export const address = ({ street: s, number: n }) => `${n} ${street(s)}`;
// one | many or the stuff itself | how it is counted out | the same in a sentence, if shorter. The words of clerk/words.js, under the
// engine's names
const GOODS = Object.fromEntries(`bread|bread|loaf of bread|loaf,cake|cake|cake,grain|grain|sack of grain,fish|fish|fish
ale|ale|pint of ale,gin|gin|glass of gin,cordial|cordial|glass of cordial,wood|wood|log,cloth|cloth|bolt of cloth
bucket|buckets|bucket,rat|rats|rat,cat|cats|cat,pig|pigs|pig,hen|hens|hen,goose|geese|goose
lodging|lodging|room,board|board|room with board,coin|money|coin`.split(/[,\n]/).map((l) => {
  const [k, many, unit, piece = unit] = l.split('|'); return [k, { many, unit, piece }]; }));
/**
 * 'goose': "geese". 'bread': "bread", the stuff itself, which may never stand behind a number.
 * As things to count: { many } "loaves", { one } "loaf", { a } "a loaf". Coins are never counted out so, since a coin is sixpence: null.
 */
export function goodName(good, { many, one, a } = {}) {
  if (!many && !one && !a) return GOODS[good]?.many ?? String(good ?? '');
  const piece = good === 'coin' ? null : GOODS[good]?.piece; if (!piece) return null;
  return many ? plural(piece) : a ? article(piece) : piece;
}
/** (24, 'rat'): "24 rats". (3, 'bread'): "three loaves of bread". For lists and titles, in the clerk's own words. */
export const goods = (n, good, form) => (good === 'coin' ? money(n, form) : count(n, GOODS[good]?.unit ?? 'thing', form));
/** The same in a sentence: "ten loaves", "two bolts of cloth", and with { a } "a hen". This is what a count with a good prints. */
export const pieces = (n, good, form) => (good === 'coin' ? money(n, form) : count(n, GOODS[good]?.piece ?? 'thing', form));

// ---- the player's own words -----------------------------------------------------------------------------------------
const HIDDEN = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;      // marks that turn the text round, or cannot be seen
/** As typed, at most eight words and 60 characters, without its full stop. A longer law gives its first sentence, or ends in "…". */
export function quote(typed, most = 8) {
  const all = String(typed ?? '').replace(HIDDEN, '').replace(/[\p{Cc}\s]+/gu, ' ').trim();
  const size = (s) => s.split(' ').length, wide = (s) => [...s].length > 60;
  const fits = (s) => size(s) <= most && !wide(s), bare = (s) => s.replace(/[.\s]+$/, '');
  if (fits(all)) return bare(all);
  const first = /^.*?[.!?;](?= )/.exec(all)?.[0];
  if (first && size(first) > 2 && fits(first)) return first.replace(/[.;]$/, '');
  let s = all.split(' ').slice(0, most).join(' ');
  if (wide(s)) s = [...s].slice(0, 59).join('').replace(/ [^ ]*$/, '');
  return `${s.replace(/[.,;:\s]+$/, '')}…`;
}

// ---- one door to them all -------------------------------------------------------------------------------------------
// as: how to print it (section 8.1), with a few more names. form: { speech, open, short, dawn, at, sign, unit, good, noun, many, one, a }.
const PRINT = {
  money: (v, f) => (f.short ? moneyShort(v, f) : money(v, f)),
  count: (v, f) => (f.short ? figures(v) : f.good ? pieces(v, f.good, f) : count(v, f.unit, f)),
  times, purse, bread: breadDays, trust, hour, weeks, place, street,
  name: nameOf, first: firstName, role: roleOf, introduce,
  day: weekday, good: goodName, law: (v) => quote(v),
};
export const KINDS_OF_FILL = Object.keys(PRINT);
/** What is printed for a value, or null if it cannot be printed. */
export function print(as, value, form = {}) {
  if (!Object.hasOwn(PRINT, as) || value === null || value === undefined || Number.isNaN(value)) return null;
  const s = PRINT[as](value, form); if (!s) return null;
  return form.open && as !== 'law' ? capital(s) : s;                                       // a law is quoted as it was typed
}
