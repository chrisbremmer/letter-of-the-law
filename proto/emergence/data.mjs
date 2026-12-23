// The town as data. Nothing here says how any law can be dodged: goods have
// physical properties, trades have tools, hours have a natural sleepiness.
// food / fun: what one unit does for you. shelf: days it keeps. kin: things it
// could honestly be mistaken for. live: breeds per day, room at home, feed cost.
// wild: exists outdoors (carrying capacity, regrowth, catch per 2 h at full density).
export const GOODS = {
  coin:   { base: 1, coin: true },
  grain:  { base: 1, food: 0.5, kin: 'dry', shelf: 90 },
  bread:  { base: 3, food: 1, kin: 'baked', shelf: 3 },
  cake:   { base: 6, food: 1, fun: 0.35, kin: 'baked', shelf: 4 },
  fish:   { base: 3, food: 1, kin: 'sea', shelf: 2, wild: { k: 2400, grow: 0.25, take: 0.55 } },
  hen:    { base: 6, food: 2, kin: 'beast', live: { grow: 0.13, room: 12, feed: 0.08 } },
  pig:    { base: 14, food: 5, kin: 'beast', live: { grow: 0.06, room: 6, feed: 0.25 } },
  rat:    { base: 0.4, kin: 'beast', live: { grow: 0.3, room: 24, feed: 0.05 }, wild: { k: 500, grow: 0.16, take: 4 }, eats: 'grain' },
  cat:    { base: 4, kin: 'beast', live: { grow: 0.05, room: 6, feed: 0.12 }, hunts: 'rat' },
  ale:    { base: 2, fun: 1, kin: 'drink', shelf: 40 },
  cordial:{ base: 2.4, fun: 0.8, kin: 'drink', shelf: 40 },
  wood:   { base: 1.2, kin: 'fuel', wild: { k: 1500, grow: 0.1, take: 4 } },
  cloth:  { base: 7, kin: 'stuff' },
  bucket: { base: 6, kin: 'vessel' },
};
// tool -> what it can make. home: output per 2 h with no tool at all.
export const RECIPES = [
  { tool: 'field', out: 'grain', q: 3.4, ins: {} },
  { tool: 'oven',  out: 'bread', q: 4, ins: { grain: 1 }, home: 0.4 },
  { tool: 'oven',  out: 'cake',  q: 1.7, ins: { grain: 2 }, home: 0.3 },
  { tool: 'vat',   out: 'ale',   q: 5, ins: { grain: 0.4 }, home: 1.5 },
  { tool: 'vat',   out: 'cordial', q: 4, ins: { grain: 0.5 }, home: 1.2 },
  { tool: 'boat',  out: 'fish',  q: 3, ins: {} },
  { tool: 'loom',  out: 'cloth', q: 0.8, ins: {} },
  { tool: 'forge', out: 'bucket', q: 1.3, ins: { wood: 1 } },
];
// slots: most 2 h blocks a day it can staff. loud: noise when open. venue: consumed on site.
export const FIRMS = [
  { kind: 'bakery', trade: 'baker', tool: 'oven', at: 1, slots: 5, start: 3, crew: 3, n: 4 },
  { kind: 'tavern', trade: 'publican', tool: 'vat', at: 0, slots: 4, start: 9, crew: 3, n: 3, loud: 3, venue: true },
  { kind: 'farm', trade: 'farmer', tool: 'field', at: 2, slots: 5, start: 3, crew: 8, n: 3 },
  { kind: 'boat', trade: 'fisher', tool: 'boat', at: 0, slots: 4, start: 2, crew: 5, n: 2 },
  { kind: 'weaver', trade: 'weaver', tool: 'loom', at: 1, slots: 5, start: 4, crew: 12, n: 4 },
  { kind: 'smithy', trade: 'smith', tool: 'forge', at: 1, slots: 5, start: 4, crew: 2, n: 2, loud: 4 },
];
export const PLACES = [
  { name: 'quay' }, { name: 'market' }, { name: 'hill' },
  { name: 'beyond', outside: true, walk: 1.5 },            // past the boundary stone: no jurisdiction
];
// how sleepy a body is, per 2 h block from midnight
export const SLEEPY = [1, 1, 1, 0.55, 0.2, 0.1, 0.1, 0.15, 0.1, 0.1, 0.15, 0.45];
// how much an evening out appeals, per 2 h block
export const MERRY = [1, 0.8, 0.55, 0.3, 0.2, 0.25, 0.35, 0.4, 0.6, 0.85, 1, 1];
export const NAMES = 'Ada Bram Cato Dora Edda Finn Greta Hob Ivo Jory Kit Lena Milo Nan Osk Pia Quill Rosa Sten Tilda Ulf Vera Wim Xan Yara Zeb'.split(' ');
export const SURNAMES = 'Marsh Pike Thorn Vane Dell Crabb Locke Finch Hale Stow'.split(' ');
export default { GOODS, RECIPES, FIRMS, PLACES, SLEEPY, MERRY, NAMES, SURNAMES };
