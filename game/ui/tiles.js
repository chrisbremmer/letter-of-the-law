// The sentence-builder on paper: the law as one sentence whose words can be pressed, and a tray of picture tiles for the word pressed.
// Mounted by main.js like every interface module, or by the sheet inside its own paper. Styles: tiles.css. Words: clerk/builder.js.
// It never decides what is lawful. It sends { do: 'open', panel: 'tray', id: slotKey } and { do: 'build', slot, value },
// and prints what comes back.
import { sentence, spoken } from '../clerk/builder.js';
import { art, h, reduced, say } from './access.js';
import { PICTURES, tiles } from './cards.js';

// ---- ink cuts the printer's stock in cards.js does not have, 48 by 48, in the same manner -------------------------------------------
const INK = '#2b1c15', PAPER = '#f5ead0', RED = '#9c2a1d', LINE = 'stroke-linecap="round" stroke-linejoin="round" fill="none"';
const f = (d, c = INK) => `<path fill="${c}" d="${d}"/>`, k = (d, w = 3,
  c = INK) => `<path ${LINE} stroke="${c}" stroke-width="${w}" d="${d}"/>`, p = (d, w = 1.8) => k(d, w, PAPER);
const dot = (x, y, r, c = PAPER) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const HEAD = f('M9 47c0-13 5-18 15-18s15 5 15 18z') + dot(24, 21, 9, INK) + dot(20.6, 21, 1.4) + dot(27.4, 21, 1.4)
  + p('M21 25.4c2 1.6 4 1.6 6 0', 1.5);
const HATS = {
  none: f('M14.5 19c-1-8 4-11 9.5-11s10.5 3 9.5 11c-4-4-15-4-19 0z'), toque: f('M15 15C8 14 9 6 16 6c2-6 14-6 16 0 7 0 8 8 1 9l-1 3H16z')
    + p('M16 14.500h16'),
  sou: f('M5 20C9 15 10 6 24 6s15 9 19 14c-9-4-29-4-38 0z') + p('M13 14c6-3 16-3 22 0'),
    straw: f('M3 15c8 1 11 0 13-3 1-7 4-9 8-9s7 2 8 9c2 3 5 4 13 3-6 6-36 6-42 0z') + p('M16 12h16'),
  top: f('M14 1h20l-2 13h7c2 0 2 4 0 4H9c-2 0-2-4 0-4h7z') + p('M16 10.500h16', 2.4),
    cap: f('M14 17C12 8 18 5 25 5c7 0 10 4 10 9l8 1c2 2 0 3-3 3z') + p('M17 14h17'),
  sailor: f('M10 5h28l-2 6H12z') + f('M14 12h20v5H14z') + k('M35 15l3 8', 2.2, RED),
    scarf: f('M12 29C8 14 14 5 24 5s16 9 12 24l-4-11c-4-3-12-3-16 0z') + p('M16 13c5-4 11-4 16 0'),
  helmet: f('M14 18C14 7 18 3 24 3s10 4 10 15zM10 15h28v4H10z') + dot(24, 10, 2.4),
    wig: f('M11 34c-4-2-3-8 0-9-3-11 3-18 13-18s16 7 13 18c3 1 4 7 0 9-3-2-2-10-4-15-4-3-14-3-18 0-2 5-1 13-4 15z'),
};
/** People: a hat and the thing they carry. */
const FOLK = { baker: 'toque bread', fisher: 'sou fish', farmer: 'straw grain', tavernkeeper: 'none mug', weaver: 'scarf cloth',
  smith: 'none anvil', woodcutter: 'cap wood', landlord: 'top key', labourer: 'cap spade', docker: 'cap crate',
  sailor: 'sailor boat', visitor: 'straw sack', guard: 'helmet lamp', merchant: 'top scales', shopkeeper: 'none tag', employer: 'top work',
    worker: 'cap work', tenant: 'scarf house', unemployed: 'cap nothing', idle: 'cap nothing', rich: 'top coin',
  poor: 'scarf bowl', thief: 'mask sack', smuggler: 'mask barrel', magistrate: 'wig law', neighbour: 'scarf house', owner: 'none key',
    child: 'none hoop', adult: 'none', elder: 'scarf spade', parent: 'none hoop', single: 'none', married: 'none ring',
  widow: 'scarf', drunk: 'cap bottle', in_debt: 'cap tag', on_duty: 'cap work', armed: 'cap cleaver', homeless: 'scarf nothing',
    hungry: 'none bowl', unpaid: 'cap nothing', fined: 'cap coin', person: 'none', finder: 'straw net', victim: 'none sack',
  informer: 'none talk', maker: 'cap hand', hire: 'cap tick', dismiss: 'cap out' };
const CUTS = {
  crowd: dot(12, 17, 6, INK) + dot(36, 17, 6, INK) + f('M1 41c0-12 4-17 11-17s11 5 11 17zM25 41c0-12 4-17 11-17s11 5 11 17z')
    + dot(24, 18, 9) + dot(24, 18, 7.5, INK) + k('M12 45c0-13 4-18 12-18s12 5 12 18z', 3, PAPER) + f('M12 46c0-13 4-18 12-18s12 5 12 18z'),
  anvil: f('M3 14h11v-3h30c0 8-7 10-13 11v7l7 8v5H12v-5l7-8v-6C10 23 5 20 3 14z') + p('M17 15h23'), spade: k('M24 4v26M17 4h14', 4)
    + f('M13 24h22v10q-3 9-11 12-8-3-11-12z') + p('M24 28v12'),
  key: k('M14 14m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0', 5) + k('M21 21l21 21M34 34l6-6M28 28l5-5', 5), crate: f('M5 10h38v32H5z')
    + p('M5 19h38M5 33h38M14 10v32M34 10v32', 2.2),
    sack: f('M15 14c6 2 12 2 18 0 12 14 12 24 7 29-8 3-24 3-32 0-5-5-5-15 7-29zM14 4c6 3 14 3 20 0l-3 8H17z')
    + p('M14 27c-3 5-3 9-1 12M22 20l-2 6'),
  scales: k('M24 5v36M9 13h30M14 43h20', 3.4) + k('M9 13L3 27M9 13l6 14M39 13l-6 14M39 13l6 14', 1.8)
    + f('M1 27h16c0 8-16 8-16 0zM31 27h16c0 8-16 8-16 0z'), tag: f('M4 23L23 4h20v20L24 43z') + dot(35, 12, 3.2)
    + p('M15 23l10 10M20 18l10 10', 2.2),
  barrel: f('M12 5h24c6 12 6 26 0 38H12C6 31 6 17 12 5z') + p('M9 15h30M9 33h30M20 6c-3 12-3 24 0 36M28 6c3 12 3 24 0 36'),
    hoop: k('M24 24m-17 0a17 17 0 1 0 34 0a17 17 0 1 0-34 0', 4) + k('M38 44l6-20', 3),
    ring: k('M24 29m-14 0a14 14 0 1 0 28 0a14 14 0 1 0-28 0', 4.5) + f('M17 4h14l4 6-11 9-11-9z'),
  cleaver: f('M3 9h28q4 0 4 4v13H3zM35 13h11v6H35z') + dot(9, 15, 2) + p('M4 23h30'), net: k('M29 19L6 44', 4.5)
    + k('M32 16m-12 0a12 12 0 1 0 24 0a12 12 0 1 0-24 0', 3.5) + k('M23 11l17 12M27 6l15 11M21 19l14 8M39 6L25 26M43 12L32 27M32 5L21 20',
    1.5),
  basket: k('M10 21C11 0 37 0 38 21', 3.5) + f('M3 19h42l-6 24H9z') + p('M8 27h32M10 35h28M18 20l2 22M30 20l-2 22'),
    swap: f('M15 4v7h29v8H15v7L3 15zM33 22l12 11-12 11v-7H4v-8h29z'), chest: f('M4 21C4 10 9 7 16 7h16c7 0 12 3 12 14zM4 24h40v18H4z')
    + dot(24, 26, 5) + f('M22.5 24h3v5h-3z') + p('M12 9v32M36 9v32'),
  lock: k('M14 22v-7C14 2 34 2 34 15v7', 5) + f('M7 20h34v24H7z') + dot(24, 30, 3.5) + p('M24 31v7', 3.2),
    hearts: f('M20 44C-4 28 3 10 12 10c5 0 7 3 8 6 1-3 4-6 8-6 10 0 14 18-8 34z')
    + f('M39 21c-9-6-7-14-3-14 2 0 3 1 3 3 0-2 2-3 3-3 5 0 6 8-3 14z', RED) + p('M9 18c-2 6 1 12 6 17'),
  cage: k('M7 16h28v27H7zM7 24h28M14 16v27M21 16v27M28 16v27M21 9v6', 2.8) + k('M35 17l10-6v26l-10 5', 2.8, RED),
    mask: f('M2 17c14-6 30-6 44 0 2 16-4 18-11 18-6 0-8-8-11-8s-5 8-11 8C6 35 0 33 2 17z') + p('M10 24c3-3 7-3 9 1M29 25c2-4 6-4 9-1', 3.6),
  sign: k('M11 17L24 4l13 13', 2.6) + f('M3 16h42v24H3z') + p('M8 21h32v14H8zM14 28h20', 2),
    note: f('M17 7l25-4v29c0 9-14 9-12 1 1-4 5-5 8-4V14l-17 3v21c0 9-14 9-12 1 1-4 5-5 8-4z'), door: f('M9 3h30v42H9z')
    + p('M15 9h18v12H15zM15 27h18v12H15z', 2) + dot(35, 24, 1.8),
  hook: k('M31 13v19c0 14-20 14-20 1l7 4', 5) + k('M31 9m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 2.8),
    anchor: k('M24 13v31M14 20h20M5 28c2 11 9 16 19 16s17-5 19-16', 4.2) + k('M24 8m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0', 3),
    church: f('M24 0l2 5v3l8 14v22H14V22l8-14V5zM36 27l10 5v12H36zM12 27L2 32v12h10z')
    + p('M20 44V34c0-5 8-5 8 0v10M24 20v6M21.5 22.500h5', 2),
  stall: f('M7 6h34l5 14H2zM6 24h4v21H6zM38 24h4v21h-4zM10 31h28v8H10z') + p('M16 7l-4 12M24 7v12M32 7l4 12', 3)
    + f('M2 20c0 6 9 6 9 0 0 6 9 6 9 0 0 6 8 6 8 0 0 6 9 6 9 0 0 6 9 6 9 0z'), barn: f('M24 3l18 11 3 11h-3v20H6V25H3l3-11z')
    + p('M15 45V29h18v16M15 29l18 16M33 29L15 45M20 17h8v6h-8z', 2),
  court: f('M24 3l21 14H3zM5 19h38v4H5zM8 25h6v13H8zM21 25h6v13h-6zM34 25h6v13h-6zM4 40h40v5H4z') + dot(24, 12, 2.6),
    town: f('M1 45V27l8-8 8 8V16l9-11 9 11v12l6-5 6 6v16z') + p('M24 24h4M24 31h4M7 32h4M39 34h3M22 45v-7h7v7', 2.2),
    hill: f('M0 43C11 15 18 12 24 25c6-10 14-6 24 18z') + k('M14 15V5', 2.4) + f('M14 4l10 4-10 4z', RED) + p('M9 38c3-8 5-12 8-14'),
  post: f('M21 2h6v44h-6zM7 7h30l8 6-8 6H7zM41 23H15l-8 6 8 6h26z') + p('M13 13h20M18 29h18'),
    bell: f('M24 3c3 0 3 3 3 4 9 2 9 12 10 20l5 8H6l5-8c1-8 1-18 10-20 0-1 0-4 3-4zM19 38h10c0 7-10 7-10 0z') + p('M17 15c-2 4-2 9-2 13'),
    square: f('M21 14h6l3 17H18zM11 33h26v5H11zM5 40h38v5H5z') + dot(24, 7, 5, INK) + p('M22 19h4'),
  oven: f('M5 44V22C5 8 14 3 24 3s19 5 19 19v22z') + p('M13 44V30c0-14 22-14 22 0v14M9 22h3M36 22h3M24 7v4', 2)
    + f('M24 27c4 5 5 8 5 11 0 6-10 6-10 0 0-4 4-6 5-11z', RED),
    purse: f('M16 14c5 2 11 2 16 0 11 9 13 30 3 31H13C3 44 5 23 16 14zM13 5l6 3 5-4 5 4 6-3-4 7H17z')
    + p('M28 24c-2-3-8-3-8 1s8 3 8 7-7 4-9 1M24 20v17', 2.2),
  up: f('M24 3l17 19H31v23H17V22H7z'), gift: f('M4 15h40v9H4zM7 26h34v18H7z') + p('M24 15v29', 3.6)
    + k('M24 14C12 14 12 3 18 4c4 1 6 6 6 10 0-4 2-9 6-10 6-1 6 10-6 10z', 3), tick: f('M4 26l8-8 9 9L38 5l8 7-24 31z', RED),
    slash: k('M24 24m-18 0a18 18 0 1 0 36 0a18 18 0 1 0-36 0', 5.5, RED) + k('M12 12l24 24', 5.5, RED),
  most: k('M5 7h38', 5.5, RED) + f('M24 12l12 14h-8v18h-8V26h-8z'), least: k('M5 42h38', 5.5, RED) + f('M24 37L12 23h8V5h8v18h8z'),
    out: f('M27 13V4l18 20-18 20v-9H4V13z', RED), stocks: f('M2 12h44v11H2zM2 25h44v11H2zM5 36h6v10H5zM37 36h6v10h-6z') + dot(12, 24, 4)
    + dot(24, 24, 6) + dot(36, 24, 4),
  warn: f('M20 3h9l-2 27h-5z', RED) + dot(24.5, 39, 5, RED), boot: f('M13 3h15v21c3 7 17 6 18 15v5H12z')
    + p('M14 9h13M27 23l-5 3M29 28l-5 3M13 39h32'), cloud: f('M12 28C2 28 2 15 12 16 13 3 32 3 34 14c12-2 14 14 3 14z')
    + k('M14 34l-4 9M25 34l-4 9M36 34l-4 9', 3),
    never: k('M24 24c-5-8-9-10-13-10-10 0-10 20 0 20 4 0 8-2 13-10s9-10 13-10c10 0 10 20 0 20-4 0-8-2-13-10z', 5),
  cordial: f('M10 12h28l-4 32H14z') + p('M13 20h22M20 28l2 9', 2) + k('M26 14L34 2h7', 2.6) + dot(27, 31, 4, RED),
    drop: f('M24 2c11 16 15 21 15 28 0 20-30 20-30 0 0-7 4-12 15-28z') + p('M15 30c0 6 3 9 8 9', 2.6),
  nothing: `<circle cx="24" cy="24" r="17" ${LINE} stroke="#5f4937" stroke-width="3" stroke-dasharray="1 7"/>`,
    star: f('M24 2l6 15 16 1-12 11 4 16-14-9-14 9 4-16L2 18l16-1z'), page: f('M4 8h40v36H4z') + f('M8 19h32v21H8z', PAPER)
    + k('M14 3v8M34 3v8', 4) + p('M9 13.500h30', 1.5),
};
/** Words that share a picture. A second name is the small one in the corner. */
const LIKE = { everyone: 'crowd', household: 'house', street: 'post', firm: 'sign', town: 'town', have: 'hand', sell: 'tag', buy: 'basket',
  give: 'gift', make: 'oven', own: 'lock', hoard: 'chest', breed: 'hearts', kill: 'cleaver', catch: 'net', surrender: 'hand',
  release: 'cage',
  import: 'boat tick', export: 'boat out', smuggle: 'barrel', steal: 'mask', rent: 'house key', raise: 'up coin', pay: 'purse',
    earn: 'purse', open: 'sign', noise: 'noise', music: 'note', report: 'talk warn', evict: 'house out', lend: 'hand', borrow: 'hand',
    return: 'swap', accept: 'gift tick',
  live: 'house', gather: 'crowd', enter: 'door', leave: 'door out', loiter: 'post person', attend: 'crowd tick', fish: 'fish',
    carry: 'sack', patrol: 'lamp', search: 'lamp', help: 'hand tick', hide: 'sack', mislabel: 'tag mask', cheat: 'scales', fight: 'warn',
    moor: 'anchor', custom: 'boot', wear: 'person', beg: 'bowl', gamble: 'coin',
  market: 'stall', market_day: 'stall', tavern: 'mug sign', granary: 'barn', courthouse: 'court', docks: 'anchor', harbour: 'boat',
    church: 'church', holy_day: 'church', bakery: 'bread sign', home: 'house', shop: 'sign tag', hill: 'hill', square: 'square',
    cod_row: 'post fish', net_lane: 'post net', hook_street: 'post hook', well_lane: 'post bucket',
  bell_street: 'post bell', chapel_rise: 'post church', well: 'bucket', festival: 'star', jail: 'bars', seize: 'sack out', shame: 'stocks',
    labour: 'spade', close: 'sign out', banish: 'out', warn: 'warn', loose: 'cage', unsold: 'crate', empty: 'nothing', seized: 'sack',
    stolen: 'mask', smuggled: 'barrel',
  'do:ban': 'slash', 'do:require': 'tick', 'do:schedule': 'hours:8-18', 'do:license': 'law', 'do:cap': 'most', 'do:floor': 'least',
    'do:ration': 'bowl', 'do:tax': 'coin hand', 'do:bounty': 'purse', 'do:subsidise': 'hand coin', 'do:award': 'gift',
    'do:first': 'figure:1',
  day: 'sun', week: 'page', month: 'moon', year: 'star', item: 'crate', sale: 'tag', price: 'tag', wealth: 'coin', stock: 'barn',
    kept: 'barn', qty: 'crate', owns: 'lock', licensed: 'law', hours: 'hours:8-18', age: 'elder', rain: 'cloud', storm: 'cloud',
    snow: 'cloud', fog: 'cloud', heat: 'sun', goods: 'crate',
  animal: 'pig goose', flour: 'sack grain', water: 'drop', drink: 'mug bottle', luxury: 'ring', sleep: 'moon', light: 'lamp',
    clean: 'bucket', repair: 'work', build: 'house work', dump: 'sack out', feed: 'bowl', show: 'tag', teach: 'law',
  insult: 'talk warn', gossip: 'talk', pray: 'church', petition: 'law hand', marry: 'ring', inherit: 'house gift' };
/** A dial with noon at the top and midnight at the foot; the hours of the law are red. */
function dial(span) {
  const [a, b] = span === 'any' ? [0, 24] : span.split('-').map(Number), long = (b - a + 24) % 24 || 24,
    at = (hour, r) => { const t = ((hour - 12) / 24) * 2 * Math.PI;
    return `${(24 + r * Math.sin(t)).toFixed(1)} ${(24 - r * Math.cos(t)).toFixed(1)}`; };
  const face = long === 24 ? dot(24, 24, 18, RED) : f(`M24 24L${at(a, 18)}A18 18 0 ${long > 12 ? 1 : 0} 1 ${at(b, 18)}z`, RED);
  return dot(24, 24, 21, INK) + dot(24, 24, 18.5, '#fffaf0') + face + dot(24, 11, 4.5, INK) + dot(24, 11, 3, '#fffaf0')
    + f('M27 33a5.5 5.5 0 1 0 1 8 6 6 0 0 1-1-8z') + k(`M${at(6, 18)}L${at(6, 14)}M${at(18, 18)}L${at(18, 14)}`, 2) + dot(24, 24, 2, INK);
}
const words = (t, cls) => h('span', { class: `sb-figure ${cls ?? ''} ${t.length > 3 || t.endsWith('%') ? 'sb-small' : t.length > 2
  ? 'sb-mid' : ''}` }, t);
/** The nearest thing round an element that scrolls. */
const paperOf = (el) => {
  for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  return document.documentElement;
};
/** One picture for a tile key. Unknown keys get a plain parcel, never an empty hole. */
export function pictureOf(key) {
  const [kind, rest] = key.split(':'), box = (...x) => h('span', { class: 'sb-pic', 'aria-hidden': 'true' }, ...x);
  if (kind === 'figure') return box(words(rest));
  if (kind === 'hours') return box(art(dial(rest)));
  if (kind === 'days' && !LIKE[rest]) return box(art(CUTS.page), words({ any: 'all', weekday: 'M–F', weekend: 'S S' }[rest]
    ?? rest.slice(0, 3), 'sb-on-page'));
  const [big, small] = (LIKE[kind === 'days' ? rest : key] ?? '').split(' '), main = big
    || (FOLK[key] ? key : PICTURES.includes(key) || CUTS[key] ? key : 'crate');
  if (main.includes(':')) return pictureOf(main);
  const drawn = (name) => CUTS[name] ? art(CUTS[name]) : tiles([name])?.querySelector('svg') ?? art(CUTS.crate);
  if (FOLK[main] && !(main === 'person' && small)) { const [hat, thing] = FOLK[main].split(' ');
    return box(art(HEAD + (hat === 'mask' ? HATS.cap + f('M14 18h20v6H14z', RED) + dot(20.6, 21, 1.5) + dot(27.4, 21, 1.5) : HATS[hat])),
      thing && h('span', { class: 'sb-badge' }, drawn(thing))); }
  return box(drawn(main), small && h('span', { class: 'sb-badge' }, drawn(small)));
}

// ---- words of the tray ---------------------------------------------------------------------------------------------------------------
const ASK = { do: 'What sort of law?', who: 'Who does it speak of?', act: 'What are they doing?', obj: 'What thing?', to: 'To whom?',
  for: 'In exchange for what?', about: 'About what?', amt: 'How much?', per: 'How often?', each: 'Counted for whom?',
  at: 'Where?', hours: 'From when?', until: 'Until when?', days: 'On which days?', sky: 'In what weather?', if: 'On what condition?',
    after: 'After what?', unless: 'Who or what is let off?', pen: 'What does breaking it cost?', reward: 'What does telling earn?',
    weeks: 'When does it end?' };
const PART = { do: 'the kind of law', who: 'who', act: 'the deed', obj: 'the thing', to: 'to whom', for: 'the exchange',
  about: 'the subject', amt: 'the amount', per: 'how often', each: 'the share', at: 'the place', hours: 'the hours', until: 'the hours',
  days: 'the days', sky: 'the weather',
  if: 'the condition', after: 'the condition', unless: 'the exceptions', pen: 'the fine', reward: 'the reward', weeks: 'the end' };
const and = (l) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`,
  parts = (keys) => and([...new Set(keys.map((x) => PART[x]))]);
const SCREENS = new Set(['reading', 'offers', 'change']);
/** The rule on the desk: the sheet's own, or with no sheet the first law the clerk offers instead. */
export const ruleOf = (state) => !SCREENS.has(state.screen) ? null : state.reading?.sheet?.rules?.[0]
  ?? (state.reading?.sheet ? null : state.reading?.offers?.find((o) => o.sheet.rules.length)?.sheet.rules[0]) ?? null;

// ---- the module ------------------------------------------------------------------------------------------------------------------------
export function mount(root, game, stage) {
  const line = h('p', { class: 'sb-line', role: 'group', 'aria-label': 'Your law. Press a word to change it.' }),
    note = h('p', { class: 'sb-note', hidden: true });
  const ask = h('h3', { id: 'sb-ask' }), set = h('div', { class: 'sb-set' }), wait = h('p', { class: 'sb-wait' });
  const tray = h('section', { class: 'sb-tray', id: 'sb-tray', hidden: true, 'aria-labelledby': 'sb-ask' },
    h('header', {}, ask, h('button', { class: 'link sb-leave', onclick: () => shut() }, 'Close')), wait, set);
  const also = h('div', { class: 'sb-also', hidden: true }), box = h('div', { class: 'sb', hidden: true },
    h('p', { class: 'sb-how' }, 'Press any word to change it.'), line, note, tray, also);
  root.append(box);
  let S = null, printed = null, slots = [], shown = null, step = null, before = null, moved = [], fresh = null, land = false;
  const word = (key) => line.querySelector(`[data-key="${key}"]`), id = (x) => JSON.stringify(x);
  const shut = async () => { const key = S?.panel?.id; await game.do({ do: 'close' }); word(key)?.focus({ preventScroll: true }); };
  const press = (key) => { if (S?.panel?.kind === 'tray' && S.panel.id === key) return shut(); land = true;
    return game.do({ do: 'open', panel: 'tray', id: key }); };

  async function build(slot, value, moves = [], back = false) {
    if (step) return;                    // one word at a time: a second press while the clerk looks is the same press
    const from = ruleOf(S); step = { slot, moves, back, from };
    try {
      await game.do({ do: 'build', slot, value });
      if (S.panel?.kind === 'tray') await game.do({ do: 'close' });
    } finally { step = null; }
    (word(slot) ?? word(moves[0]) ?? line.querySelector('[data-key]'))?.focus({ preventScroll: true });
  }

  /** A word of the sentence. A span, because a button cannot break over two lines. */
  function slotEl(s) {
    const on = () => press(s.key);
    const el = h('span', { class: `sb-word${s.faint ? ' sb-faint' : ''}${s.key === 'do' ? ' sb-op' : ''}${s.text.length < 17
      ? ' sb-whole' : ''}${moved.includes(s.key)
      ? ' sb-moved' : s.key === fresh ? ' sb-fresh' : ''}`,
      role: 'button', tabindex: '0', 'data-key': s.key, 'aria-expanded': 'false', onclick: on,
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) on(); } } }, s.text);
    return el;
  }
  function print(rule, rest) {
    const old = slots; slots = sentence(rule).slots; const has = new Set(slots.map((s) => s.key));
    if (step && !step.back) { before = step.from; moved = step.moves; fresh = step.slot; }
      else { before = null; moved = []; fresh = null; }
    const near = document.activeElement?.closest?.('.sb-word')?.dataset.key;
    line.replaceChildren(...slots.flatMap((s) => [s.lead ? `${s.lead} ` : '',
      h('span', { class: `${s.text.length < 17 ? 'sb-unit' : ''}${s.faint ? ' sb-light' : ''}` },
      slotEl(s), s.end), ' ']));
    if (near) word(near)?.focus({ preventScroll: true });
    const kept = slots.filter((s) => moved.includes(s.key)), gone = old.filter((s) => moved.includes(s.key) && !has.has(s.key) && !s.faint);
    const was = (s) => old.find((x) => x.key === s.key), q = (s) => `“${s.text}”`,
      turned = kept.filter((s) => was(s) && was(s).text !== s.text), added = kept.filter((s) => !was(s));
    const did = [turned.length && `changed ${and(turned.map((s) => `${q(was(s))} to ${q(s)}`))}`, added.length
      && `put in ${and(added.map(q))}`, gone.length && `took out ${and(gone.map(q))}`].filter(Boolean);
    const told = did.length ? `I also ${and(did)}` : '';
    note.hidden = !before;
    note.replaceChildren(told ? h('span', {}, `To fit, ${told}. `) : '', h('button',
      { class: 'link', onclick: () => build('law', before, [], true) }, 'Put it back'));
    if (step) say(step.back ? 'Put back.' : 'Changed.', spoken({ slots }), told && `To fit, ${told}.`);
    also.hidden = !rest.length; also.replaceChildren(...(rest.length ? [h('p', { class: 'small' }, 'Also on this sheet'),
      ...rest.map((r) => h('p', {}, spoken(sentence(r))))] : []));
  }

  function tile(c, key) {
    const n = new Set(c.moves?.map((x) => PART[x])).size,
      more = !n ? '' : n < 2 ? `changes ${parts(c.moves)} too` : `changes ${n} more words`;
    return h('button', { class: `sb-tile${c.on ? ' sb-on' : ''}`, 'aria-pressed': String(Boolean(c.on)),
      onclick: () => (c.on && key !== 'unless' ? shut() : build(key, c.value, c.moves)) },
      pictureOf(c.tile), h('b', {}, c.text), more && h('i', {}, more));
  }
  function fill(panel) {
    const open = panel?.kind === 'tray' && word(panel.id) ? panel.id : null;
    for (const el of line.querySelectorAll('.sb-word')) { const on = el.dataset.key === open; el.setAttribute('aria-expanded', String(on));
      if (on) el.setAttribute('aria-controls', 'sb-tray'); else el.removeAttribute('aria-controls'); }
    tray.hidden = !open; if (!open) { shown = null; set.replaceChildren(); return; }
    const list = Array.isArray(panel.data) ? panel.data : null, sign = `${open}${panel.busy}${list && id(list)}`;
    if (sign === shown) return; shown = sign;
    // with large text the tray pushes the sentence out of sight, so the word that is being changed is named here again
    ask.replaceChildren(open === 'hours' && !word('until') ? 'When?' : ASK[open] ?? 'What instead?', ' ',
      h('span', { class: 'sb-now' }, `Now: ${slots.find((s) => s.key === open)?.text ?? ''}`));
    tray.setAttribute('aria-busy', String(!list));
    wait.hidden = Boolean(list && list.length > 1); wait.textContent = !list
      ? 'The clerk is looking through the drawer.' : 'Nothing else fits here. Change another word first.';
    set.replaceChildren(...(list ?? []).map((c) => tile(c, open)));
    if (!list) return;
    const at = set.querySelector('.sb-on') ?? set.firstElementChild, fits = tray.offsetHeight <= paperOf(tray).clientHeight;
    // the tile that holds the focus is always in sight, even where large text leaves the paper shorter than the tray
    if (at) set.scrollTop = Math.max(0, at.offsetTop - set.firstElementChild.offsetTop - (set.clientHeight - at.offsetHeight) / 2);
    if (fits || !at) tray.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    else at.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    if (land) { land = false; at?.focus({ preventScroll: true });
      say(`${ask.textContent} ${list.length} ${list.length === 1 ? 'tile' : 'tiles'}.`); }
  }
  /** Arrows move between tiles; Escape leaves the tray and goes no further. */
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !tray.hidden) { e.preventDefault(); shut(); return; }
    const all = [...set.children], i = all.indexOf(document.activeElement); if (i < 0) return;
    const wide = all.findIndex((x) => x.offsetTop > all[0].offsetTop), cols = wide < 0 ? all.length : wide;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return; e.preventDefault(); all[to]?.focus();
  });

  return {
    update(state) {
      S = state; const rule = ruleOf(state); box.hidden = !rule;
      if (!rule) { printed = null; before = null; moved = []; fill(null); return; }
      const rest = state.reading.sheet?.rules.slice(1) ?? [], sign = id([rule, rest]);
      if (sign !== printed) { printed = sign; print(rule, rest); shown = null; }
      fill(state.panel);
    },
    dispose() { box.remove(); },
  };
}
