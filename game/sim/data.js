// The town as data, for sim/ and for whoever needs its words: goods, trades, places, the list of actions, money and temper.
// Nothing here says how any law can be dodged: goods have physical properties, trades have tools, hours have a natural sleepiness, places have distances.
// Who lives here is data/roster.js, and where the doors are is data/sites.js; sim/cast.js puts the three together.
import { ROSTER, CAST } from '../data/roster.js';
import { SITES, HOMES } from '../data/sites.js';

// ---- places ------------------------------------------------------------------------------------------------
const spot = (key, quarter, name) => ({ key, quarter, name });       // quarter -1: wherever the firm stands
export const SPOTS = [spot('beyond', 3, 'the boundary stone'), spot('cod_row', 0, 'Cod Row'), spot('net_lane', 0, 'Net Lane'), spot('hook_street', 1, 'Hook Street'),
  spot('well_lane', 1, 'Well Lane'), spot('bell_street', 2, 'Bell Street'), spot('chapel_rise', 2, 'Chapel Rise'), spot('stalls', 1, 'the market'), spot('square', 1, 'the square'),
  spot('tavern', -1, 'the tavern'), spot('bakery', -1, 'the bakery'), spot('workshop', -1, 'the workshop'), spot('granary', 0, 'the Granary'), spot('courthouse', 2, 'the courthouse'),
  spot('docks', 0, 'the docks'), spot('boats', 0, 'the boats'), spot('fields', 2, 'the fields'), spot('church', 2, 'the church'), spot('arch', 1, 'the arch under Hook Street'),
  spot('lockup', 2, 'the lock-up')].map((s, id) => ({ id, ...s }));
const AT = { cod_row: [1], net_lane: [2], hook_street: [3, 18], well_lane: [4], bell_street: [5], chapel_rise: [6], street: [1, 2, 3, 4, 5, 6, 8], hill: [5, 6, 16, 17],
  market: [7, 8], shop: [7, 10, 11], square: [8], tavern: [9], bakery: [10], granary: [12], courthouse: [13], docks: [14], harbour: [14, 15], church: [17],
  town: SPOTS.slice(1).map((s) => s.id) };
/** The rule's places as a bit mask of spots. A place nobody visits, or a home, adds nothing. */
export const spotMask = (ruleAt) => ruleAt.flatMap((w) => AT[w] ?? []).reduce((m, i) => m | (1 << i), 0);

// ---- actions -----------------------------------------------------------------------------------------------
// Everything a resident can do. This is the whole list: laws, schemes, playback and the log all speak in these words.
export const ACTIONS = ['sleep', 'idle', 'work', 'buy', 'sell', 'swap', 'gift', 'lend', 'visit', 'make', 'gather', 'breed', 'release',
  'surrender', 'export', 'steal', 'queue', 'hide', 'relabel', 'covert', 'hoard', 'resell', 'hire', 'dismiss', 'shift', 'relocate', 'split',
  'register', 'rehouse', 'permit', 'report', 'caught', 'hungry', 'home', 'reopen', 'falseReport', 'empty', 'nightrun', 'front', 'circle',
  'evict', 'rough', 'shelter', 'quit', 'underpay', 'let', 'share', 'import', 'burnt', 'brawl', 'vacate', 'jail', 'soup', 'parcel', 'ruin',
  'passoff', 'proxy'];          // handing in a bred beast as a wild one; having a friend hand in what one may not hand in oneself. New ones go last: the numbers are kept
export const AX = Object.fromEntries(ACTIONS.map((a, i) => [a, i]));
// What a person does without needing a new idea. Everything else, when a law is the reason for it, must be thought of or copied.
const ORDINARY = new Set(['sleep', 'idle', 'work', 'buy', 'visit', 'queue', 'home', 'steal', 'permit', 'hire', 'dismiss', 'evict', 'let', 'report', 'vacate', 'release']);
export const NEEDS_IDEA = ACTIONS.map(a => !ORDINARY.has(a));
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const NIGHT = h => h >= 10 || h <= 2;

// ---- goods, trades and temper ------------------------------------------------------------------------------
// base: ordinary price in engine coins, sixpence each.   food / fun: what one unit does for you.   shelf: days it keeps.
// kin: things it could honestly be mistaken for.   bulk: how awkward it is to move or hide.
// live: young per head per day, room at home, share of the staple it eats.
// wild: exists outdoors (carrying capacity, regrowth, catch per 2 h at full density). tell: how plainly one bred indoors shows, at a glance.
// eats: spoils that good in store.  hunts: thins out that good.  pest: how much 1000 loose ones annoy people a day.
// din: loose ones that make one place too loud to sleep in.  burns / douses: feeds or fights a fire at home.
// at: the spot where it is found out of doors; without one, in the finder's own street.
// start: how many are loose at the founding.  flock: the share of residents who keep a few, and will not lightly part with them.
// service: not a thing you can carry.  brew: gets drinkers rowdy.
export const GOODS = {
  coin:   { base: 1, coin: true, bulk: 0.01 },
  grain:  { base: 2, food: 0.5, kin: 'dry', shelf: 90, bulk: 1 },
  bread:  { base: 4, food: 1, kin: 'baked', shelf: 3, bulk: 0.3 },
  cake:   { base: 7, food: 1, fun: 0.35, kin: 'baked', shelf: 4, bulk: 0.3 },
  fish:   { base: 4.2, food: 1, kin: 'sea', shelf: 2, bulk: 0.4, wild: { k: 2400, grow: 0.25, take: 0.55 }, at: 14 },
  hen:    { base: 7, food: 2, kin: 'beast', bulk: 1, live: { grow: 0.11, room: 12, feed: 0.08 } },
  pig:    { base: 16, food: 5, kin: 'beast', bulk: 4, live: { grow: 0.05, room: 6, feed: 0.3 } },
  goose:  { base: 8, food: 2, kin: 'beast', bulk: 1.5, live: { grow: 0.05, room: 8, feed: 0.14 }, wild: { k: 60, grow: 0.03, take: 0.12, start: 50, tell: 0.3 }, flock: 1 / 6, eats: 'grain', pest: 3.6, din: 90 },
  rat:    { base: 0.4, kin: 'beast', bulk: 0.2, live: { grow: 0.3, room: 24, feed: 0.03 }, wild: { k: 400, grow: 0.16, take: 4, tell: 0.12 }, eats: 'grain', pest: 0.45 },
  cat:    { base: 4, kin: 'beast', bulk: 0.6, live: { grow: 0.05, room: 6, feed: 0.1 }, hunts: 'rat' },
  ale:    { base: 2.4, fun: 1, kin: 'drink', shelf: 40, bulk: 0.6, brew: 1 },
  cordial:{ base: 2.8, fun: 0.8, kin: 'drink', shelf: 40, bulk: 0.6 },
  gin:    { base: 3, fun: 1.6, kin: 'drink', shelf: 400, bulk: 0.3, brew: 2 },
  wood:   { base: 1.4, kin: 'fuel', bulk: 1.5, burns: 1, wild: { k: 5000, grow: 0.1, take: 3 }, at: 16 },
  cloth:  { base: 9, kin: 'stuff', bulk: 0.6 },
  bucket: { base: 7, kin: 'vessel', bulk: 0.6, douses: 1 },
  lodging:{ base: 24, kin: 'roof', service: true, bulk: 1 },
  board:  { base: 24, kin: 'roof', service: true, bulk: 1 },     // a bed with breakfast in it
};
// tool -> what one pair of hands makes with it in 2 h. home: output per 2 h with no tool at all.
export const RECIPES = [
  { tool: 'field', out: 'grain', q: 2.1, ins: {} },
  { tool: 'oven',  out: 'bread', q: 4.2, ins: { grain: 1 }, home: 0.4 },
  { tool: 'oven',  out: 'cake',  q: 2, ins: { grain: 1.8 }, home: 0.3 },
  { tool: 'vat',   out: 'ale',   q: 5, ins: { grain: 0.4 }, home: 1.2 },
  { tool: 'vat',   out: 'cordial', q: 4, ins: { grain: 0.5 }, home: 1 },
  { tool: 'trawl',   out: 'fish',  q: 2.4, ins: {} },
  { tool: 'loom',  out: 'cloth', q: 0.85, ins: {} },
  { tool: 'forge', out: 'bucket', q: 1.3, ins: { wood: 1 } },
  { tool: 'axe',   out: 'wood',  q: 5.5, ins: {} },
];
// at: the quarter it is founded in.  spot: what kind of place it is (SPOTS).  slots: most 2 h blocks a day it can staff. loud: noise when open. venue: consumed on site.
export const FIRMS = [
  { kind: 'bakery', trade: 'baker', tool: 'oven', at: 1, spot: 10, slots: 5, start: 3, crew: 2, n: 4 },
  { kind: 'tavern', trade: 'publican', tool: 'vat', at: 0, spot: 9, slots: 4, start: 8, crew: 2, n: 3, loud: 3, venue: true },
  { kind: 'farm', trade: 'farmer', tool: 'field', at: 2, spot: 16, slots: 5, start: 3, crew: 8, n: 3 },
  { kind: 'boat', trade: 'fisher', tool: 'trawl', at: 0, spot: 15, slots: 4, start: 2, crew: 5, n: 3 },
  { kind: 'weaver', trade: 'weaver', tool: 'loom', at: 1, spot: 11, slots: 5, start: 4, crew: 12, n: 5 },
  { kind: 'smithy', trade: 'smith', tool: 'forge', at: 1, spot: 11, slots: 5, start: 4, crew: 2, n: 2, loud: 4 },
  { kind: 'woodyard', trade: 'woodcutter', tool: 'axe', at: 2, spot: 16, slots: 5, start: 3, crew: 3, n: 1 },
];
export const IDLE_TRADE = 'labourer', VISITOR = 'sailor';
// People who live off rent: how many per 200, and the share of homes they own.
export const LETTING = { trade: 'landlord', n: 6, share: 0.75, service: 'lodging', perBed: 6.5, upkeep: 1.4 };
/** The four quarters, by number. The engine moves people between these; everything else speaks of SPOTS. */
export const PLACES = [
  { name: 'quay' }, { name: 'market' }, { name: 'hill' },
  { name: 'beyond', outside: true, walk: 3.2, trade: 0.45 },            // past the boundary stone: no jurisdiction, few customers
];
/** Where the town's own business is done: [quarter, spot]. store: things to eat, dead or alive, are handed in there; desk: all other things, and reports. */
export const DOORS = { stall: [1, 7], ship: [0, 14], store: [0, 12], desk: [2, 13] };
/** Spots a person can be at without any door: under a roof they do not have, and in the cells. */
export const ROUGH = 18, CELLS = 19;
/** The law's words for states and hours that are no ACTION of their own, as the log should say them. All other verbs are ACTIONS already. */
export const SAID = { hold: 'keep', reside: 'stay', dwell: 'share', operate: 'open', employ: 'hire', roam: 'idle' };
// how sleepy a body is, per 2 h block from midnight
export const SLEEPY = [1, 1, 1, 0.55, 0.2, 0.1, 0.1, 0.15, 0.1, 0.1, 0.1, 0.25];
// how much an evening out appeals, per 2 h block
export const MERRY = [1, 0.8, 0.5, 0.15, 0.1, 0.15, 0.3, 0.4, 0.6, 0.85, 1, 1];
// Money and temper of the town. Everything a weekly crisis may turn is in DIALS.
export const TOWN = {
  treasury: 1600, upkeep: 330, perLaw: 12,            // coins a week for clerks and constables, and for each law they must watch
  credit: 400, grace: 3, catches: 14, cells: 8, lockup: 12, gruel: 2,   // how far the town may run into debt; how many week-ends its creditors will bear a debt that does not shrink; how many culprits a day its constables can deal with; the lock-up: beds, pence worked off a day, cost of feeding one
  plenty: 40,                                         // a town hall holding more than this for every head starts to look greedy
  wage: 3, wageMin: 1.5, wageMax: 5,
  shipOut: 0.54, shipIn: 1.5, shipDays: [1, 4],        // what the ship pays and asks, against the ordinary price
  moveFirm: 320, sundries: 13, comfort: 60, spend: 0.22,
  trust: 62, famine: 0.1, revolt: 25,                 // famine: share of people two days unfed that ends a term
};
export const DIALS = {
  room: {},            // wild good -> how many times its usual number the outdoors will feed
  luck: {},            // tool -> how well the work goes
  world: {},           // good -> price abroad against ordinary
  rentPush: 1,         // what the mainland would pay for a room here, against ordinary
  bargain: 0.94,       // lowest share of the going wage people will put up with
  revel: 0,            // extra appetite for company
  din: 0.25,           // chance that a loud neighbour wakes you, per 2 h
  fear: 0,             // rumour of empty shelves
  dry: 0.06,           // how ready the town is to burn
  crowd: 0, purse: 0,  // strangers ashore, and what each has to spend
};
/** The town's standing order, written in the same rule language as the player's laws. */
export const STANDING = [
  { id: 'theft', effect: 'ban', on: { verb: ['steal'] }, fine: 25 },
  { id: 'poll', effect: 'tax', on: { verb: ['reside'] }, amount: 2 },
  { id: 'relief', effect: 'subsidy', on: { verb: ['reside'] }, amount: 14, who: { moneyUnder: 20 } },
];
export default { GOODS, RECIPES, FIRMS, PLACES, DOORS, SPOTS, SLEEPY, MERRY, LETTING, TOWN, DIALS, IDLE_TRADE, VISITOR, STANDING, ROSTER, CAST, SITES, HOMES };
