// Cards laid over the stage while the week plays: the case card, a resident, a goose, a claim's proof, patches to try, and the culprits' rail.
// Also the printer's stock for all of ui/: small ink cuts of things and portraits of residents. Mounted by main.js.
import { ROSTER } from '../data/roster.js';
import { address, capital, firstName, goodName, introduce, moneyShort, nameOf, number, place, pronouns, quote, roleOf,
    trust } from '../story/text.js';
import { OBJ } from '../clerk/words.js';
import { findLaws } from '../clerk/rules.js';
import { act, art, caption, h, leaf, link, reduced, say, typed } from './access.js';

// ---- ink cuts, 48 by 48 ------------------------------------------------------------------------------------
const INK = '#2b1c15', PAPER = '#f5ead0', RED = '#9c2a1d';
const K = `fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round" stroke-width`,
    P = `fill="none" stroke="${PAPER}" stroke-linecap="round" stroke-linejoin="round" stroke-width`;
const f = (d) => `<path fill="${INK}" d="${d}"/>`, k = (d, w = 2.4) => `<path ${K}="${w}" d="${d}"/>`, p = (d,
    w = 1.7) => `<path ${P}="${w}" d="${d}"/>`;
const dot = (x, y, r, c = PAPER) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const CUTS = {
  rat: k('M9 36C2 36 1 28 6 25s3-10-2-11',
      2.2) + f('M7 37c-1-11 7-18 17-18 4 0 7 1 9 2 1-4 7-5 9-1 1 3-1 5-3 6l6 6c2 2 1 4-2 4l-7 1z') + k('M15 37l-3 4M34 36l-2 5', 2.4)
    + dot(37.5, 28.5, 1.6) + p('M12 33c1-6 5-9 10-10M16 35c1-5 4-7 8-8M22 35c0-3 2-5 5-6') + k('M44 33l3-2M44 34l3 1', 1),
  cat: k('M34 43c8 1 11-5 8-10s0-8 3-8',
      3) + f('M14 44c-4-9-1-15 3-19-3-3-4-7-3-11l1-8 6 5h6l6-5 1 9c0 4-1 7-4 10 6 5 8 12 6 19z') + dot(20, 17, 1.7) + dot(28, 17, 1.7)
    + p('M22 21l2 2 2-2M18 30c-2 4-2 8-1 11M31 30c2 4 2 8 1 11M24 33v9'),
  goose: k('M20 38l-1 6h4M28 38l1 6h4',
      2) + f('M4 24c6 2 12-3 19-1 4 1 7-1 7-5 0-5-2-7-1-11 2-6 9-6 11-1l7 3-7 2c-1 5 2 10 1 16-2 9-10 12-20 11C12 37 6 32 4 24z') + dot(35,
      7, 1.4)
    + p('M11 28c5 5 13 6 19 1M15 26c4 3 9 4 13 1'),
  hen: k('M20 38l-1 6h4M27 38l1 6h4',
      2) + f('M4 14c5 0 7 6 12 8 7 2 9-2 10-7 1-6 9-8 12-3l5 3-4 2c0 12-4 22-16 22C10 39 5 27 4 14z') + dot(34, 14, 1.4)
    + `<path fill="${RED}" d="M29 10c-1-4 2-5 3-3 1-3 5-2 4 1 3-1 3 2 2 3z"/>` + p('M12 26c4 6 11 6 15 1M16 25c3 3 6 3 8 1'),
  pig: k('M5 24c-4-1-3-6 0-5', 1.8) + f('M6 25c1-8 9-11 18-11 5 0 8 1 10 3l5-4 1 7c2 1 3 3 3 4h3v7h-4c-2 4-4 5-6 6v6h-5l-1-5H17l-1 5h-5l-1-7c-3-3-4-7-4-11z') + dot(37,
      23, 1.4)
    + p('M13 20c-3 4-3 8-1 11M19 18c-3 5-3 10-1 14'),
  fish: f('M3 24c8-12 22-13 31-3l10-8c-2 7-2 14 1 21l-11-7C25 37 11 36 3 24z') + dot(12, 22,
      1.8) + p('M19 16c3 5 3 11 0 16M25 18c2 4 2 8 0 12'),
  bread: f('M4 30c0-10 8-17 20-17s20 7 20 17c0 6-3 7-6 7H10c-3 0-6-1-6-7z') + p('M14 19l5 8M22 17l5 8M31 18l4 7M9 33h30', 2),
  cake: f('M7 40V25c0-4 7-7 17-7s17 3 17 7v15z') + p('M8 27c4 5 7 0 10 3s6 0 9 0 6-1 7 0 4 0 6-3', 2.4) + k('M24 17v-6',
      2.4) + `<path fill="${RED}" d="M24 3c3 4 3 7 0 8-3-1-3-4 0-8z"/>`,
  grain: k('M24 44V20M24 44L13 22M24 44l11-22',
      2) + f('M24 4c4 5 4 10 0 14-4-4-4-9 0-14zM11 9c5 3 6 8 4 13-5-2-7-7-4-13zM37 9c-5 3-6 8-4 13 5-2 7-7 4-13z') + f('M16 30h16v5H16z') + p('M24 8v7',
      1.3),
  mug: k('M33 19h6c4 0 4 14 0 14h-6',
      3.4) + f('M10 16h24v25c0 2-24 2-24 0z') + f('M8 16c-1-6 5-7 7-5 1-5 9-5 10-1 5-2 10 0 9 6z') + p('M16 22v15M22 22v15M28 22v15M10 17h24',
      1.8),
  bottle: f('M20 4h8v11c0 4 6 6 6 12v15c0 2-20 2-20 0V27c0-6 6-8 6-12z') + p('M17 29h14v8H17zM20 9h8', 1.8),
  bucket: k('M10 17C10 4 38 4 38 17', 2.4) + f('M8 16h32l-4 26H12z') + p('M10 23h28M11.5 34h25M20 17l1 24M28 17l-1 24', 1.6),
  wood: f('M7 18l27-6c6 0 9 5 9 11s-3 10-8 10L9 39c-8 0-9-20-2-21z') + dot(35, 22.5,
      7.4) + k('M35 18a4.5 4.5 0 1 1-4 5M35 21a1.6 1.6 0 1 1-1 2', 1.4) + p('M10 23l16-4M9 29l17-4M11 35l12-3', 1.6),
  cloth: f('M6 12h26c6 0 6 9 0 9H16v19H6z') + f('M16 23h27l-3 17H18z') + p('M21 26l-1 11M28 26l-1 11M35 26l-1 11M10 17h20', 1.7),
  fire: f('M24 3c2 8 13 13 13 26 0 9-6 15-13 15s-13-6-13-14c0-6 4-9 5-14 4 2 5 4 5 7 4-5 5-12 3-20z') + p('M24 39c-5 0-7-4-5-8 2-3 5-4 5-8 4 4 6 7 5 11-1 3-3 5-5 5z',
      2),
  coin: `<circle cx="24" cy="24" r="17" fill="${INK}"/>` + `<circle cx="24" cy="24" r="13" ${P}="1.6" stroke-dasharray="1.5 2.4"/>` + p('M24 17.5v14M20 21h8M17 26.5c1 6 13 6 14 0',
      2.2) + `<circle cx="24" cy="15.5" r="2" ${P}="1.7"/>`,
  house: f('M4 23L24 5l20 18-3 2v18H7V25z') + p('M20 43V30h8v13M12 28h5v5h-5zM31 28h5v5h-5zM21 18h6v5h-6z', 1.8),
  tavern: f('M8 44V14L24 5l16 9v30z') + p('M20 44V32h8v12M13 25h22', 1.8) + dot(24, 18,
      5) + f('M21.6 15.6h4.2v5h-4.2zM26 16.6h1.8v2.6H26z'),
  moon: f('M31 5C16 4 7 14 7 25s9 19 20 19c7 0 12-3 15-7-15 3-26-14-11-32z') + p('M14 19c-2 6-1 12 3 16M19 15c-2 6-1 12 3 17',
      1.5) + f('M38 11l1.4 3.6L43 16l-3.6 1.4L38 21l-1.4-3.6L33 16l3.6-1.4z'),
  sun: `<circle cx="24" cy="24" r="9" fill="${INK}"/>` + k('M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5',
      3) + p('M20 24a4 4 0 0 1 4-4', 1.6),
  noise: f('M5 27c7 1 13-3 20-13l9 21c-12-4-19-3-26 1z') + k('M12 36l3 7h5l-2-8', 2.8) + k('M36 16l6-5M38 23h8M37 30l7 3',
      2.6) + p('M24 18l6 14', 1.6),
  boat: f('M4 31h40c-2 7-6 11-10 11H14C10 42 6 38 4 31z') + f('M25 4v24h16C39 17 33 8 25 4zM22 9v19H8c2-9 7-15 14-19z') + p('M10 36h28M29 13v12M18 17v8',
      1.6),
  person: f('M12 44c0-13 4-19 12-19s12 6 12 19z') + `<circle cx="24" cy="17" r="8" fill="${INK}"/>` + f('M11 13h26v3H11zM16 4h16v10H16z') + p('M24 29v15M17 10h14',
      1.6),
  law: f('M11 5h27c4 0 4 7 0 7h-1v27c0 5-4 5-6 4H9c-4 0-4-7 0-7h2z') + p('M16 13h16M16 19h16M16 25h11M12 37h18', 1.8) + dot(30, 33, 3.6,
      RED),
  lamp: k('M18 8c0-6 12-6 12 0', 2) + f('M14 9h20l3 6H11zM13 17h22l-3 22H16zM12 40h24v4H12z') + p('M24 34c-4-1-4-6 0-11 4 5 4 10 0 11z', 2),
  bowl: f('M4 25h40c0 10-6 17-13 17H17C10 42 4 35 4 25z') + k('M17 20c-3-4 3-6 0-11M25 20c-3-4 3-6 0-12M33 20c-3-4 3-6 0-11',
      2) + p('M9 30c2 5 5 8 9 8', 1.7),
  talk: f('M24 6c12 0 20 6 20 14s-8 14-20 14c-2 0-4 0-6-1L7 41l3-10c-4-3-6-7-6-11C4 12 12 6 24 6z') + p('M14 17h20M14 24h13', 2.2),
  work: f('M9 5l12 2 5 5-7 7-4-4-6 1-4-4z') + `<path fill="${INK}" d="M20 18l4-4 20 22-6 6z"/>` + p('M24 20l15 16', 1.6),
  hand: f('M4 26l9-4 9 3h9c4 0 4 5 0 5H21l15-4c5-2 8 2 4 5L25 41 4 38z') + `<circle cx="28" cy="13" r="8" fill="${INK}"/>` + p('M30 10c-1-2-5-1-4 1s4 1 4 3-4 2-5 1',
      1.6),
  bars: f('M5 5h38v38H5z') + p('M13 9v30M21 9v30M29 9v30M37 9v30M8 24h32', 2.6),
};
const CROSS = `<path fill="none" stroke="${RED}" stroke-width="4.6" stroke-linecap="round" d="M7 8c10 8 21 19 34 33M41 7C30 17 18 30 7 40"/>`;
const SAME = { chicken: 'hen', duck: 'goose', gull: 'goose', animal: 'goose', flour: 'grain', food: 'bowl', meat: 'bowl', ale: 'mug',
    drink: 'mug', cordial: 'bottle', gin: 'bottle', wine: 'bottle', water: 'bucket',
  luxury: 'cake', shop: 'tavern', roof: 'house', street: 'house', lamp: 'lamp', candle: 'lamp', hat: 'person', net: 'fish', goods: 'cloth',
      cloth: 'cloth' };
const DEED = { noise: 'noise', music: 'noise', open: 'tavern', evict: 'house', live: 'house', rent: 'house', enter: 'person',
    gather: 'person', loiter: 'person', sleep: 'moon', work: 'work', hire: 'work', dismiss: 'work', pay: 'work',
  insult: 'talk', gossip: 'talk', report: 'talk', beg: 'hand', give: 'hand', lend: 'hand', borrow: 'hand', smuggle: 'lamp', import: 'boat',
      export: 'boat', moor: 'boat', fish: 'fish', drink: 'mug', patrol: 'lamp', search: 'lamp', light: 'lamp',
  steal: 'bars', fight: 'person', repair: 'work', build: 'work' };
const cut = (key) => (CUTS[key] ? key : CUTS[SAME[key]] ? SAME[key] : null);
/** The keys a Reading may use in `pictures`. 'crossed' strikes out the picture before it. Unknown keys draw nothing. */
export const PICTURES = [...Object.keys(CUTS), ...Object.keys(SAME), 'crossed'];

/** Pictures for a ready-made law, from its rules alone: what it is about, what is paid, and whether it is struck out. */
export function picture({ rules = [], changes = [] }, book = []) {
  const about = (r) => cut([].concat(r.obj ?? [])[0]) ?? DEED[r.act] ?? cut(r.at?.[0]) ?? 'law';
  const pays = (r) => (['bounty', 'subsidise', 'tax',
      'license'].includes(r.do) ? Array(r.amt?.n === 2 && r.amt.unit === 'coin' ? 2 : 1).fill('coin') : []);
  if (rules.length) return rules.slice(0, 2).flatMap((r) => { const dark = (r.when?.hours ?? [])[0] >= 18;
    return [...(r.amt?.each === 'household' ? ['house'] : []), about(r), ...(['ban', 'cap', 'ration'].includes(r.do) ? ['crossed'] : []),
        ...pays(r), ...(dark ? ['moon'] : [])]; }).slice(0, 4);
  return changes.slice(0, 1).flatMap((c) => {
    const old = findLaws(c.find, book)[0]?.rules[0] ?? { obj: c.find.obj, act: c.find.act }, now = { ...old, ...c.set }, what = about(old),
        money = pays(now);
    return c.op === 'repeal' || c.op === 'suspend' ? (money.length ? [what, 'coin', 'crossed'] : ['law', 'crossed']) : [what, ...money]; });
}
export function tiles(keys) {
  const out = [];
  for (const key of keys) { if (key === 'crossed') out.at(-1)?.append(art(CROSS)); else if (cut(key)) out.push(h('span', { class: 'tile' },
      art(CUTS[cut(key)]))); }
  return out.length ? h('span', { class: 'tiles', 'aria-hidden': 'true' }, out) : null;
}

// ---- portraits: the same clothes as the puppet on the stage --------------------------------------------------
const CLOTH = { red: '#c23a2c', teal: '#1f7f86', navy: '#2b4a7a', mustard: '#e0a326', green: '#4d7f48', plum: '#7d4270', violet: '#7a63b0',
    cream: '#f0e5cc', brown: '#7c5236', sky: '#7fb0d2', coral: '#e5795a',
  black: '#2b282e', grey: '#8d8c92', rose: '#db8f9c' };
const HATS = {
  cap: (c) => `<path fill="${c}" d="M16 23c0-10 7-14 16-14s16 4 16 14z"/><path fill="${c}" d="M15 23c9-3 30-3 40 1-5 4-32 3-40-1z"/>`,
  chef: () => '<path fill="#fbf4e4" d="M19 23V13C12 10 15 1 23 3c3-5 15-5 18 0 8-2 11 7 4 10v10z"/><path fill="none" d="M20 18h24"/>',
  top: (c, b) => `<path fill="${c}" d="M21 21l-2-19h26l-2 19z"/><path fill="${b}" d="M20.5 15h23l-.6 5h-21.8z"/><ellipse cx="32" cy="21" rx="19" ry="3.6" fill="${c}"/>`,
  bowler: (c, b) => `<path fill="${c}" d="M19 21C18 9 24 6 32 6s14 3 13 15z"/><path fill="${b}" d="M19 16h26v5H19z"/><ellipse cx="32" cy="21" rx="19" ry="3.4" fill="${c}"/>`,
  tricorne: (c) => `<path fill="${c}" d="M7 21C14 21 20 7 32 7s18 14 25 14c-7 6-43 6-50 0z"/><path fill="none" stroke="#e8d29a" stroke-width="1.8" d="M9 21c8 0 13-9 23-9s15 9 23 9"/>`,
  mob: () => '<path fill="#fbf4e4" d="M14 25C10 11 21 5 32 5s22 6 18 20z"/><path fill="#fbf4e4" d="M12 26c2-4 5-1 7-3s4-1 6-2 4 0 7-1 5 0 7 1 4 0 6 2 5-1 7 3c-3 3-6 1-8 0-8-3-16-3-24 0-2 1-5 3-8 0z"/>',
  straw: (c) => `<path fill="#e6c26a" d="M20 18C19 9 24 6 32 6s13 3 12 12z"/><path fill="${c}" d="M20 14h24v5H20z"/><ellipse cx="32" cy="20" rx="25" ry="4.8" fill="#e6c26a"/>`,
  knit: (c) => `<path fill="${c}" d="M17 21c0-10 6-15 15-15s15 5 15 15z"/><path fill="${c}" d="M15 19h34v6H15z"/><circle cx="32" cy="5" r="4" fill="#f0e5cc"/>`,
  wig: () => '<path fill="#ded6c8" d="M14 40c-6-3-4-9-1-10-5-4-2-10 2-10C15 9 23 6 32 6s17 3 17 14c4 0 7 6 2 10 3 1 5 7-1 10-4-2-3-9-3-13-3-6-8-8-15-8s-12 2-15 8c0 4 1 11-3 13z"/>',
  scarf: (c) => `<path fill="${c}" d="M14 40C10 20 18 9 32 9s22 11 18 31c-3-3-3-9-4-12-3-6-8-8-14-8s-11 2-14 8c-1 3-1 9-4 12z"/>`,
  sou: () => '<path fill="#e3a51f" d="M18 20C17 10 24 6 32 6s15 4 14 14z"/><path fill="#e3a51f" d="M7 27c4-8 14-9 25-9s21 1 25 9c-14-4-36-4-50 0z"/>',
  beret: (c) => `<path fill="${c}" d="M12 20C11 11 23 8 34 8s19 3 18 8c-1 7-38 11-40 4z"/><path fill="none" d="M34 8l1-3"/>` };
const MOUTHS = { calm: 'M27 40c3 2.5 7 2.5 10 0', glee: 'M24 39c2 8.6 14 8.6 16 0z', cross: 'M27 42c3-3 7-3 10 0',
    worry: 'M26 41c2-2 3 1 6-1s4 1 6-1', sly: 'M27 40c4 2 8 1 11-2', dull: 'M28 41h8', proud: 'M27 40c4 2 8 1 10-1' };
const BROWS = { calm: 'M21 24c2-1.5 6-1.5 8 0M35 24c2-1.5 6-1.5 8 0', glee: 'M21 23c2-3 6-3 8 0M35 23c2-3 6-3 8 0',
    cross: 'M21 22l8 4M43 22l-8 4', worry: 'M21 25l8-4M43 25l-8-4', sly: 'M21 24l8 2M35 23c2-2 6-2 8-1',
  dull: 'M21 25h8M35 25h8', proud: 'M21 23c2-2 6-2 8 0M35 23c2-2 6-2 8 0' };
const HEAD = { short: 'M16 31c-2-13 5-20 16-20s18 7 16 20c-2-6-5-9-8-10-6 2-13 2-18 0-3 2-5 5-6 10z',
    bald: 'M16 34c-3-3-3-9 0-11 0 4 1 8 0 11zM48 34c3-3 3-9 0-11 0 4-1 8 0 11z' };
const BACK = { long: 'M14 50c-3-20-2-38 18-38s21 18 18 38z', bob: 'M14 43c-4-18 1-31 18-31s22 13 18 31z',
    curls: 'M15 42c-7-2-6-9-3-11-4-5 0-11 4-11 2-7 9-10 16-10s14 3 16 10c4 0 8 6 4 11 3 2 4 9-3 11z',
  plaits: 'M12 52c-4-2-2-6 0-8-3-3-1-6 1-8C11 20 18 11 32 11s21 9 19 25c2 2 4 5 1 8 2 2 4 6 0 8-5 1-6-4-5-16H17c1 12 0 17-5 16z' };
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** Head and shoulders of one person. `face` overrides the one they were born with. */
export function bust(id, face) {
  const l = (ROSTER[id] ?? ROSTER[203 + (Math.abs(id) % 24)]).look, skin = hex(l.skin), hair = hex(l.hair),
      top = CLOTH[l.top] ?? CLOTH.teal, m = MOUTHS[face ?? l.face] ? face ?? l.face : 'calm';
  const el = (d, c) => `<path fill="${c}" d="${d}"/>`, lid = { sly: 2.6, dull: 3, proud: 2.8 }[m] ?? 0, px = m === 'sly' ? 1.3 : 0,
      nose = { long: 'M31 29c-1 4-3 6-2 8 2 1 5 1 6-1', big: 'M28 35a4 3.6 0 1 0 8 0 4 3.6 0 1 0-8 0z',
      button: 'M29.6 35.5a2.4 2.2 0 1 0 4.8 0 2.4 2.2 0 1 0-4.8 0z' }[l.nose];
  const eye = (x) => `<circle cx="${x}" cy="30" r="4" fill="#fffdf6"/><circle cx="${x + px}" cy="30.5" r="2.1" fill="${INK}" stroke="none"/>${lid ? `<path fill="${skin}" d="M${x - 4.2} ${27 + lid * 0.9}a4.2 4.2 0 0 1 8.4 0z"/>` : ''}`;
  return art(`<g stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${BACK[l.style] ? el(BACK[l.style], hair) : ''}${l.style === 'bun' || l.style === 'topknot' ? `<circle cx="32" cy="9" r="6" fill="${hair}"/>` : ''}
    ${el('M6 68c0-15 11-21 26-21s26 6 26 21z', top)}${l.vest ? el('M14 66l3-16 9-2 3 18zM50 66l-3-16-9-2-3 18z', CLOTH[l.vest]) : ''}${l.coat ? el('M32 66l-9-18 6-1 3 6 3-6 6 1z', '#f6efe0') : ''}${l.apron ? el('M21 68V54h22v14z', CLOTH[l.apronc] ?? '#f6efe0') : ''}
    ${l.shawl ? el('M7 62c4-12 13-16 25-16s21 4 25 16c-10-4-18-4-25 4-7-8-15-8-25-4z', CLOTH[l.shawl]) : ''}${l.ruff ? el('M18 47c2-3 5-1 7-2s5 0 7 0 5-1 7 0 5-1 7 2-2 6-5 5-6 2-9 2-6-1-9-2-7-2-5-5z', '#fbf4e4') : ''}
    <ellipse cx="32" cy="31" rx="16" ry="16.5" fill="${skin}"/><g stroke="none" fill="#d9583f" opacity=".32"><circle cx="21.5" cy="37" r="3.4"/><circle cx="42.5" cy="37" r="3.4"/></g>
    ${l.scarf ? el('M19 45c8 5 18 5 26 0l2 6c-9 6-21 6-30 0z', CLOTH[l.scarf]) : ''}${l.beard ? el(l.beard === 'goat' ? 'M27 44c3 2 7 2 10 0 0 5-2 9-5 10-3-1-5-5-5-10z' : l.beard === 'mutton' ? 'M16 30c-1 9 1 15 8 17 1-4-1-8-4-10zM48 30c1 9-1 15-8 17-1-4 1-8 4-10z' : 'M16 31c-1 13 5 23 16 23s17-10 16-23c-3 5-5 6-9 6h-14c-4 0-6-1-9-6z', hair) : ''}
    ${eye(25)}${eye(39)}<path fill="none" stroke-width="2.2" stroke="${l.hair > 0x8c0000 ? '#4a3626' : INK}" d="${BROWS[m]}"/><path fill="${m === 'glee' ? '#c4473a' : 'none'}" stroke-width="1.5" d="${MOUTHS[m]}"/>${m === 'glee'
      ? '<path fill="#fffaf0" stroke="none" d="M25.6 39.8h12.8c-.5 1.4-1.2 2.2-2.1 2.8h-8.6c-.9-.6-1.6-1.4-2.1-2.8z"/>' : ''}
    <path fill="${l.nose === 'long' ? 'none' : skin}" d="${nose}"/>${l.tache ? el('M32 37.5c-3-2-8-1-10 3 4 1 7 1 10-1 3 2 6 2 10 1-2-4-7-5-10-3z', hair) : ''}${l.specs ? '<g fill="none" stroke-width="1.5"><circle cx="25" cy="30" r="5.6"/><circle cx="39" cy="30" r="5.6"/><path d="M30.6 29.5h2.8"/></g>' : ''}
    ${el(l.style === 'bald' ? HEAD.bald : HEAD.short, hair)}${HATS[l.hat]?.(CLOTH[l.hatc] ?? CLOTH.navy, CLOTH[l.band] ?? CLOTH.cream) ?? ''}</g>`,
        '0 0 64 64');
}
export const portrait = (id, face) => h('span', { class: 'bust', 'aria-hidden': 'true' }, bust(id, face));

// ---- shared pieces of a card ------------------------------------------------------------------------------------
/** A proved sentence. A tap opens the events behind it. */
export const proof = (claim, game, more = {}) => (!claim ? null : !claim.refs?.length ? h('span', more, claim.text)
  : h('button', { ...more, class: `proof ${more.class ?? ''}`, title: 'How we know', onclick: () => game.do({ do: 'open', panel: 'claim',
      id: claim.refs }) }, claim.text));
const line = (label, ...what) => (what.flat().some(Boolean) ? h('div', {}, h('dt', {}, label), h('dd', {}, what)) : null);
const lawOf = (state, id) => (state.result?.book ?? state.monday?.book ?? []).find((l) => l.id === id);
export const lawName = (state, id) => { const l = lawOf(state, id); return l ? `“${quote(l.typed)}”` : ''; };

const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/**
 * How a trick caught on, from the log: [{ n, day }], the number of people who had done it by the end of that day. The first day, one from
 * the middle and the last. Empty if everybody did it on one day, for then nothing spread. claim: the card's own count of people.
 */
export function spreadOf(claim, log) {
  const all = Object.values(claim?.fills ?? {}).find((x) => x.form?.unit === 'person' && x.q?.get === 'distinct'), d = all?.q.where?.d;
  if (!Array.isArray(d)) return [];
  const out = [];
  for (let day = d[0]; day <= d[1]; day++) { const n = Number(log.ask({ ...all.q, where: { ...all.q.where, d: [d[0], day] } })) || 0;
    if (n > (out.at(-1)?.n ?? 0)) out.push({ n, day: day % 7 }); }
  if (out.length < 2 || out.at(-1).n !== all.value) return [];
  const mid = out.slice(1, -1).sort((a, b) => Math.abs(a.n - Math.sqrt(all.value)) - Math.abs(b.n - Math.sqrt(all.value)))[0];
  return [out[0], mid, out.at(-1)].filter(Boolean);
}
/** The week in which these words were written, if that was not the one on stage. */
function writtenIn(law, text, week) {
  const n = law?.history?.findLast((x) => x.text === text || x.newText === text)?.week ?? (law?.typed === text ? law.week : null);
  return Number.isInteger(n) && n > 0 && n < week ? n : null;
}

/** The player's words, with the guilty one ringed, or a caret where a word was missing. */
function words(stop, game) {
  const { text, from, to, omitted } = stop.card.words, mendable = Boolean(stop.guilt), open = () => game.do({ do: 'open', panel: 'mend',
      id: stop.id });
  const ring = (t) => (mendable ? h('button', { class: 'ring', onclick: open,
      'aria-label': `${t}. This is the word they went round. Mend it` }, t) : h('mark', { class: 'ring' }, t));
  if (omitted) { const at = to ?? text.length;
    return [typed(text.slice(0, at)), ring('‸'), typed(text.slice(at).replace(/^\s*/, ' '))]; }
  return Number.isInteger(from) && to > from ? [text.slice(0, from), ring(text.slice(from, to)),
      text.slice(to)].map((t) => (typeof t === 'string' ? typed(t) : t)) : [typed(text)];
}

const DOING = { sleep: 'asleep', idle: 'at leisure', work: 'at work', buy: 'buying', sell: 'selling', swap: 'swapping',
    gift: 'giving something away', lend: 'lending something', visit: 'out visiting', make: 'making something', breed: 'breeding animals',
  release: 'letting animals go', surrender: 'handing something in', steal: 'taking what is not theirs', queue: 'in a queue',
      hide: 'hiding something', relabel: 'changing a label', covert: 'at a back door', resell: 'selling something on', hire: 'hiring',
  dismiss: 'letting somebody go', report: 'reporting somebody', falseReport: 'reporting somebody', hungry: 'without supper',
      home: 'going home', rough: 'sleeping out of doors', jail: 'in the lock-up', brawl: 'in a fight', register: 'registering a trade' };

// ---- the module ----------------------------------------------------------------------------------------------------
/** thread: the one from show/thread.js, or a function that gives it. Where a chain can be shown, the card asks its first question. */
export function mount(root, game, stage, { thread = () => null } = {}) {
  const rail = h('nav', { id: 'rail', 'aria-label': 'People you have caught out', hidden: true }); root.append(rail);
  const card = leaf(root, stage, { cls: 'case' }), side = leaf(root, stage, { cls: 'side', back: true });
  let shown = null, open = null, railed = '';
  const shut = () => game.do({ do: 'close' });

  function caseCard(state) {
    const stop = state.stops[state.stop], { who, did, up, paidBy, words: w } = stop.card, id = stop.who, many = stop.kind === 'spread',
        law = lawOf(state, stop.law);
    const offered = law?.toWit && w.text === law.toWit, last = state.stop + 1 >= state.stops.length, stamp = ['inventor', 'spread',
        'oddity'].includes(stop.kind) || !stop.legal;
    // a law from elsewhere is quoted as theirs only while it is their wording: what repealed or changed it is the player's own
    const theirs = law && w.text === law.typed ? law.via : null;
    const whose = offered ? 'The clerk’s words' : theirs === 'inherited' ? 'The old law' : theirs === 'crown' ? 'The Crown’s words'
      : writtenIn(law, w.text, state.week) ? `Your words, week ${writtenIn(law, w.text, state.week)}` : 'Your words';
    let grew = []; if (many) try { grew = spreadOf(stop.card.did, game.log); } catch { /* the sentence below says how many */ }
    const [name, role] = who.text.split(/, (.*)/s), chain = thread()?.offer(stop);
    card.el.classList.toggle('still', reduced());
    card.down({ label: `Case: ${who.text}`, body: [
      h('header', { class: 'who' }, h('button', { class: 'face', 'aria-label': `About ${nameOf(id)}`, onclick: () => game.do({ do: 'open',
          panel: 'person', id }) }, bust(id, stop.legal ? 'glee' : 'sly')),
        h('h2', {}, h('b', {}, name), role && h('i', {}, role))),
      grew.length ? h('div', { class: 'flips', role: 'img', 'aria-label': `How it caught on: ${grew.map((g) => `${g.n} by ${LONG[g.day]}`).join(', ')}` },
        h('p', {}, 'How it caught on'), grew.map((g, i) => h('span', { style: `--i:${i}` }, h('b', {}, String(g.n)), h('i', {}, `by ${SHORT[g.day]}`)))) : null,
      h('dl', { class: 'facts' }, line(offered ? 'The clerk’s words, your seal' : whose, h('q',
          { class: w.text.length > 90 ? 'long' : null }, words(stop, game)),
          w.omitted && h('em', { class: 'missing' }, `did not say ${w.omitted}`)),
        line(many ? 'What they did' : `What ${pronouns(id).he} did`, proof(did, game)), h('div', { class: up && paidBy ? 'pair' : 'solo' },
            line('Up', proof(up, game)), line('Paid for by', proof(paidBy, game))))],
    foot: [stamp ? h('p', { class: `stamp ${stop.legal ? '' : 'against'}` }, stop.legal ? 'Perfectly legal' : 'Against the law') : h('span',
        {}), act(last ? 'On to Sunday' : 'And then?', () => game.do({ do: 'next' })),
        chain ? link(chain.ask, () => thread()?.open(stop), { class: 'link asks-back' }) : null] });
    say(`${who.text}.`, `${whose}: ${w.text}`, w.omitted && `It did not say ${w.omitted}.`, did.text,
        up && `Up: ${up.text}.`, paidBy && `Paid for by: ${paidBy.text}.`, stamp && (stop.legal ? 'Perfectly legal.' : 'Against the law.'));
  }

  const heading = (title, small) => h('header', {}, h('h2', { class: 'title' }, title), small && h('p', { class: 'small' }, small));
  const PANELS = {
    person(d, state) {
      const now = d.doing && DOING[d.doing.act], dodge = d.dodging;
      return { label: introduce(d.id), body: [h('header', { class: 'who' }, portrait(d.id), h('h2', {}, h('b', {}, nameOf(d.id)), h('i', {},
          roleOf(d.id)))),
        h('dl', { class: 'facts' }, line('Lives at', d.home && address(d.home)), line('Now',
            now && `${capital(now)}, ${place(d.doing.spot, { at: true })}`),
          line('Dodging', dodge && [lawName(state, dodge.law),
              dodge.from >= 0 ? `. Learned from ${nameOf(dodge.from)}` : dodge.from === -1 ? '. Nobody taught them' : '']),
          line('Wanted', d.wants && `${capital(goodName(d.wants))}, on Monday`), line('Purse',
              Number.isFinite(d.today) ? `${moneyShort(d.today)} today` : Number.isFinite(d.money) && `${moneyShort(d.money)} on Monday`),
          line('Trusts you', Number.isFinite(d.trust) && `${trust(d.trust)} in 100, on Monday`), line('Friends',
              d.friends?.length && d.friends.slice(0, 3).map(firstName).join(', ')))] };
    },
    claim: (d) => ({ label: 'How we know', body: [heading('How we know', 'From the town’s own books.'), d.length ? h('ol',
        { class: 'events' }, d.slice(0, 12).map((e) => h('li', {}, h('b', {}, e.title),
      e.facts.length ? h('dl', { class: 'facts' }, e.facts.map(([a, b]) => line(a, capital(String(b))))) : null,
          Number.isInteger(e.who) && e.who >= 0 && e.who < 203 ? link(`About ${firstName(e.who)}`, () => game.do({ do: 'open',
          panel: 'person', id: e.who })) : null)),
      d.length > 12 ? h('li', { class: 'small' }, `And ${number(d.length - 12)} more like these.`) : null) : h('p', {},
          'That page of the book is missing.')] }),
    goose: (d) => ({ label: 'Goose', body: [heading('Goose'), h('dl', { class: 'facts' }, d.flatMap((e) => e.facts).slice(0, 6).map(([a,
        b]) => line(a, capital(String(b)))), line('Wants', 'Grain'))] }),
    mend: (d, state) => ({ label: 'Mend the law', body: [heading('Mend it',
        d.length ? 'Mr Tench tried these on the week you have just seen.' : null),
      d.length ? h('div', { class: 'offers' }, d.map((m, i) => h('button', { class: 'ticket wide', onclick: () => { game.do({ do: 'mend',
          stop: state.panel.id, i }); say('Pinned. It will be on your desk on Monday.'); caption('Pinned for Monday'); } },
        h('b', {}, m.text), h('i', {}, `Before: ${number(m.was)} did it. After: ${number(m.now)}.`)))) : h('p', {},
            'I tried a few words. None of them stopped it.')] }) };

  function panel(state) {
    const w = state.panel, make = PANELS[w?.kind]; if (!make) { open = null; side.up(); return; }
    if (w === open) return; open = w;
    const { label, body } = w.busy || !w.data ? { label: 'One moment', body: [h('p', { class: 'small' },
        'Mr Tench is looking it up.')] } : make(w.data, state);
    const x = h('button', { class: 'shut', 'aria-label': 'Close', onclick: shut });
    side.down({ label, role: 'dialog', body: [x, ...body], foot: [] });
    if (!w.busy) say(side.body.innerText ?? '');
  }

  const me = {
    update(state) {
      const key = state.screen === 'card' ? state.stops[state.stop] : null;
      if (key !== shown) { shown = key; if (key) caseCard(state); else card.up(); }
      panel(state);
      const met = ['playing', 'card', 'sunday'].includes(state.screen) ? [...new Set(state.stops.slice(0,
          state.stop + (state.screen === 'card' ? 1 : 0)).map((s) => s.who))].filter((w) => w >= 0) : [], now = met.join();
      if (now !== railed) { railed = now; rail.hidden = !met.length; rail.replaceChildren(...met.map((id) => h('button',
          { 'aria-label': introduce(id), title: nameOf(id), onclick: () => game.do({ do: 'open', panel: 'person', id }) }, bust(id)))); }
    },
    dispose() { card.dispose(); side.dispose(); rail.remove(); } };
  me.update(game.state); return me;                    // the stage may be rebuilt in the middle of a screen
}
