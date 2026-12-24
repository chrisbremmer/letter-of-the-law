// The statute book as the simulation reads it. sim/engine.js and its siblings ask LawBook.assess what a law makes of an act;
// sim/translate.js writes the laws and has validate() check them. The words a player sees are clerk/rules.js, not this.
//
// A law matches EVENTS (verb, declared good, place, hour, weekday, price, quantity, noise)
// and declared facts about the person. It never sees intentions.
//
// Two kinds of verb. ACTS happen at an hour. STATES (what you hold, how many live here, whom you employ) are looked at when the inspector
// calls; a law about a state that names hours or days sends him round then. `period` makes a law count: "over 3, by the day" adds the day up.
//
// Three names for a law, each with its own use. `i` is its position in the book, good for one slot. `bit` belongs to the STATUTE it came from,
// 0 to 29, and carries blame: one typed law may be several engine laws, and a card blames the typed one. `key` is its id, for anything kept longer.
import { SPOTS } from './data.js';
import { H, ROLE_NAMES, plays, household } from './features.js';
import { PENALTIES } from './penalties.js';
import { HABITS, riteOf, rites } from './habits.js';
import { heads } from './whereabouts.js';

export const VERBS = ['work', 'make', 'sell', 'swap', 'buy', 'gift', 'lend', 'gather', 'breed', 'release', 'surrender', 'report',
  'hire', 'dismiss', 'operate', 'export', 'import', 'steal', 'queue', 'hold', 'dwell', 'reside', 'employ', 'let', 'evict', 'roam', 'attend', 'sleep', 'dole', ...HABITS];
export const EFFECTS = ['ban', 'tax', 'subsidy', 'cap', 'floor', 'ration', 'license', 'require'];
export const MAX_LAWS = 128, MAX_STATUTES = 30, MAX_PARTS = 8;        // MAX_PARTS: engine laws from one typed law; translate.js keeps to it
const STATES = new Set(['hold', 'dwell', 'reside', 'employ']), DEALS = { sell: ['sell', 'swap', 'buy'], let: ['let', 'swap', 'buy'] };
const SEIZED = new Set(['import', 'export']);        // caught at the gangway, the goods are forfeit as well
const PAID = new Set(['work']);                      // the other party sets the price, so the other party answers for it
const FACTS = { trade: 'names', place: 'names', moneyOver: 'number', moneyUnder: 'number', jobless: 'flag', homeless: 'flag', owes: 'flag', hungry: 'flag', ageOver: 'number', ageUnder: 'number', workedOver: 'number', workedUnder: 'number', owns: 'owns' };
const WHOM = { ...FACTS, role: 'roles' }, EXCEPT = { ...WHOM, good: 'goods', spots: 'spots', when: 'when', days: 'days' }, NARROW = ['good', 'spots', 'when', 'days'];
const KEYS = ['id', 'statute', 'text', 'effect', 'on', 'who', 'exempt', 'when', 'days', 'place', 'spots', 'each', 'amount', 'percent', 'over', 'limit', 'period', 'fine', 'pen', 'reward', 'enforce', 'flat', 'habit', 'door', 'crowd', 'gate', 'gives', 'kind', 'heirs', 'needy'];
const NUMBERS = { amount: [0, 2000], percent: [0, 100], over: [0, 1e5], limit: [0, 1e5], crowd: [1, 999], gives: [1, 999], fine: [0, 2000], enforce: [0, 1] };
const STEP = ['kind', 'sum', 'pct', 'n', 'goods', 'to'], SHARES = ['victim', 'informer', 'constable'];           // one step of `pen`, and who may be paid out of it
/** Comparisons, for what somebody keeps and for what the town holds or pays. */
const OPS = { lt: (a, b) => a < b, lte: (a, b) => a <= b, gt: (a, b) => a > b, gte: (a, b) => a >= b };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const some = (a, test) => Array.isArray(a) && a.length > 0 && a.every(test);

/** The town keeps time in two-hour blocks. A law that touches part of a block covers all of it; the clerk should say so. */
export function hoursRead(w) {
  let from = Math.floor(w.from % 24 / 2), to = Math.ceil(w.to / 2); if (from === to) { from = 0; to = 12; }
  return { from: from * 2, to: to * 2, rounded: from * 2 !== w.from % 24 || to * 2 !== w.to };
}

// ---- places -------------------------------------------------------------------------------------
// The town moves people between quarters, and a law may name spots, so an act carries both in one number: the quarter, the spot,
// and the street the building stands in. A plain quarter is a valid place too: then a law on spots counts if any of them lies in
// that quarter. The inside of a building whose quarter varies is never guessed at: whoever acts there must name the spot.
const ALL_SPOTS = 2 ** SPOTS.length - 2;
/** The place code that assess() and commit() take. spot and street are numbers from SPOTS; 0 means not known. */
export const where = (quarter, spot = 0, street = 0) => quarter | spot << 2 | street << 7;
const quartersOf = spots => SPOTS.reduce((m, s) => spots >> s.id & 1 && s.quarter >= 0 ? m | 1 << s.quarter : m, 0);

// ---- the inspector's errand: which laws he comes about ------------------------------------------------
// A set of positions in the book: four words of 32 bits, and a fifth that is 1 for the ordinary weekly call. A plain Int32Array, so it copies with slice().
export const errand = {
  none: () => new Int32Array(5),
  add(m, l) { m[l.i >> 5] |= 1 << (l.i & 31); return m; },
  has: (m, l) => (m[l.i >> 5] >> (l.i & 31) & 1) === 1,
  /** Everything in either; null counts as empty. Neither is changed. */
  join: (a, b) => a === null ? b.slice() : b === null ? a.slice() : a.map((x, i) => x | b[i]),
  /** What a has and b has not. The ordinary call stays an ordinary call. */
  minus: (a, b) => b === null ? a.slice() : a.map((x, i) => i < 4 ? x & ~b[i] : x),
  /** Is there any law in it at all? */
  any: m => (m[0] | m[1] | m[2] | m[3]) !== 0,
};

const isWhen = w => plain(w) && [w.from, w.to].every(h => Number.isInteger(h) && h >= 0 && h <= 24) && w.from !== w.to;
const isDays = d => some(d, x => Number.isInteger(x) && x >= 0 && x <= 6), isSpots = m => Number.isInteger(m) && m > 0 && (m & ~ALL_SPOTS) === 0;

/** @returns {string[]} problems; empty means valid. Never throws. */
export function validate(l, data) {
  if (!plain(l)) return ['not a rule'];
  const bad = [], places = data.PLACES.map(p => p.name), isGoods = a => some(a, g => typeof g === 'string' && own(data.GOODS, g));
  const kinds = { names: v => some(v, x => typeof x === 'string'), number: v => Number.isFinite(v), flag: v => typeof v === 'boolean', roles: v => some(v, x => ROLE_NAMES.includes(x)), goods: isGoods, spots: isSpots, when: isWhen, days: isDays, owns: v => some(v, compares) };
  const compares = x => plain(x) && isGoods(x.goods) && own(OPS, x.op) && Number.isFinite(x.n);
  const facts = (x, name, table) => {
    if (!plain(x) || !Object.keys(x).length) return void bad.push(name);
    for (const [k, v] of Object.entries(x)) if (!own(table, k) || !kinds[table[k]](v)) bad.push(name + '.' + k.slice(0, 20));
  };
  for (const k of Object.keys(l)) if (!KEYS.includes(k)) bad.push('unknown ' + k.slice(0, 20));
  for (const k of ['id', 'statute']) if (l[k] !== undefined && !(typeof l[k] === 'string' && l[k])) bad.push(k);
  if (!EFFECTS.includes(l.effect)) bad.push('effect');
  if (!plain(l.on) || !some(l.on.verb, v => VERBS.includes(v))) bad.push('verb');
  else {
    for (const k of Object.keys(l.on)) if (!['verb', 'good', 'noise', 'covert', 'alias', 'above', 'below', 'about', 'wild', 'sworn'].includes(k)) bad.push('unknown on.' + k.slice(0, 20));
    if (l.on.good !== undefined && !isGoods(l.on.good)) bad.push('good');
    if (l.on.noise !== undefined && !(Number.isFinite(l.on.noise) && l.on.noise >= 0 && l.on.noise <= 10)) bad.push('noise');
    if ((l.habit !== undefined) !== l.on.verb.some(v => HABITS.includes(v)) || (l.habit !== undefined && !(typeof l.habit === 'string' && l.habit.length < 81 && l.on.verb.length === 1)) || (l.door !== undefined && l.door !== true)) bad.push('habit');
    if (l.crowd !== undefined && !(l.effect === 'ban' && l.on.verb.join() === 'roam')) bad.push('crowd');
    if (l.on.covert !== undefined && l.on.covert !== true) bad.push('covert');
    if (l.on.alias !== undefined && !(l.on.alias === true && l.on.verb.every(v => v === 'sell' || v === 'swap'))) bad.push('alias');
    if (l.on.wild !== undefined && !(l.on.wild === true && l.effect === 'subsidy' && l.on.verb.join() === 'surrender')) bad.push('wild');                      // paid only for what was caught out of doors
    if (l.on.sworn !== undefined && !(l.on.sworn === true && l.effect === 'subsidy' && l.on.verb.join() === 'report')) bad.push('sworn');                     // a false report costs the fine
    for (const k of ['above', 'below']) if (l.on[k] !== undefined && !(Number.isFinite(l.on[k]) && l.on[k] >= 0)) bad.push(k);
    if (l.each !== undefined && !(l.each === 'household' && (l.on.verb.every(v => v === 'hold') || (l.effect === 'ration' && l.on.verb.join() === 'surrender')))) bad.push('each');          // built for what a house holds, and what it may hand in
  }
  if (l.who !== undefined) facts(l.who, 'who', WHOM);
  if (Array.isArray(l.exempt)) { if (!l.exempt.length || l.exempt.length > 12) bad.push('exempt'); l.exempt.forEach(e => facts(e, 'exempt', EXCEPT)); }
  else if (l.exempt !== undefined) facts(l.exempt, 'exempt', WHOM);
  if (l.place !== undefined && !places.includes(l.place)) bad.push('place');
  if (l.spots !== undefined && !isSpots(l.spots)) bad.push('spots');
  if (l.when !== undefined && !isWhen(l.when)) bad.push('when');
  if (l.days !== undefined && !isDays(l.days)) bad.push('days');
  if (l.period !== undefined && !['day', 'week'].includes(l.period)) bad.push('period');
  if ((l.gives !== undefined) !== (plain(l.on) && l.on.verb?.[0] === 'dole') || (l.gives !== undefined && !(l.effect === 'subsidy' && l.on.good && l.period !== undefined))) bad.push('gives');
  if (l.kind !== undefined && !(l.effect === 'subsidy' && plain(l.kind) && isGoods([l.kind.good]) && l.kind.n >= 1)) bad.push('kind');
  if (l.heirs !== undefined && !(l.effect === 'tax' && Array.isArray(l.heirs))) bad.push('heirs');
  if (l.needy !== undefined) { if (!(plain(l.on) && l.on.verb?.join() === 'gift' && Array.isArray(l.needy) && l.needy.length)) bad.push('needy'); else l.needy.forEach(f => facts(f, 'needy', WHOM)); }
  if (plain(l.on) && l.on.about !== undefined && !some(l.on.about, v => VERBS.includes(v))) bad.push('about');
  if (l.gate !== undefined && !some(l.gate, x => compares(x) && ['stock', 'price'].includes(x.k))) bad.push('gate');
  const upTo = (v, hi) => v === undefined || (typeof v === 'number' && v >= 0 && v <= hi), paid = to => to === undefined || SHARES.includes(to) || (Array.isArray(to) && to.length > 0);
  const step = s => plain(s) && PENALTIES.includes(s.kind) && Object.keys(s).every(k => STEP.includes(k)) && upTo(s.sum, 2000) && upTo(s.pct, 1000) && upTo(s.n, 999) && (s.goods === undefined || isGoods(s.goods)) && paid(s.to);
  if (l.pen !== undefined) { if (!(some(l.pen, step) && l.pen.length <= 3)) bad.push('pen'); else for (const s of l.pen) if (Array.isArray(s.to)) s.to.forEach(f => { if (Object.keys(plain(f) ? f : { x: 1 }).length) facts(f, 'to', WHOM); }); }
  if (l.reward !== undefined && !(plain(l.reward) && Object.keys(l.reward).length === 1 && ((l.reward.sum !== undefined && upTo(l.reward.sum, 2000)) || (l.reward.pct !== undefined && upTo(l.reward.pct, 100))))) bad.push('reward');
  for (const [k, [lo, hi]] of Object.entries(NUMBERS)) if (l[k] !== undefined && !(typeof l[k] === 'number' && l[k] >= lo && l[k] <= hi)) bad.push(k);
  if (['tax', 'subsidy'].includes(l.effect) && l.amount === undefined && l.percent === undefined && l.gives === undefined) bad.push('amount');
  if (['cap', 'floor', 'license'].includes(l.effect) && l.amount === undefined) bad.push('amount');
  if (['ration', 'require'].includes(l.effect) && l.limit === undefined) bad.push('limit');
  return bad;
}

// money: paid (or taken) by the town.  risk: expected fine.  penalty: risk and conscience.  push: worth of getting nearer to a duty.
// main, key: position and id of the law most to be feared; keep the key, never the position.  p, fine, enforce: that law's odds.  maxQty: what is left on the ration card.
const blank = () => ({ seize: false, money: 0, illegal: false, penalty: 0, risk: 0, push: 0, cap: Infinity, floor: 0, maxQty: Infinity, touched: 0, p: 0, fine: 0, enforce: 1, main: -1, key: '', parts: null });
const NOTHING = Object.freeze(blank()), NONE = Object.freeze([]);
/** What somebody who tells on another may hope for from this law. */
const tipOf = l => (l.reward === undefined ? 0 : l.reward.sum ?? l.reward.pct / 100 * (l.fine || 20)) + (l.pen?.some(s => s.to === 'informer') ? 0.5 * (l.fine || 20) : 0);
const subject = l => JSON.stringify([l.effect, l.on, l.period, l.each, l.habit, l.door, l.crowd]);
export class LawBook {
  constructor(data) {
    this.data = data; this.goods = Object.keys(data.GOODS); this.laws = []; this.statutes = []; this.by = {}; this.close = {}; this.timed = {}; this.doors = {};
    const G = this.goods.map(k => data.GOODS[k]); this.wild = G.map(g => !!g.wild); this.kin = G.map((a, i) => G.map((b, j) => j).filter(j => j === i || (a.kin && G[j].kin === a.kin)));
    this.quarters = data.PLACES.map((p, i) => i).filter(i => !data.PLACES[i].outside);
    this.town = null;      // the Town, for laws that count by the house or name what people are to each other. Whoever owns the book sets it
    this.sold = new Map(); // licences issued, by key, for the whole term: a law set aside comes back with them
    this.base = 0;         // laws below this index are the standing order, not news to anybody
    this.news = 0;         // the bits of every statute that is not standing order
    this.off = -1;         // bit of one statute to ignore; -2 ignores every law from `base` up; -3 ignores all of those except `only`
    this.only = -1;        // a bit too
    this.broke = false;    // a town that has used up its credit pays nothing, and its constables work half-heartedly
    this.load = 1;         // share of the usual vigilance left when constables are run off their feet
    this.bits = 0;         // statutes that touched anything assessed since the caller last cleared this
    this.day = 0; this.wd = 0; this.anytime = false; this.telling = false; this.unmasking = false; this.at = 0;
    this.verb = ''; this.good = -1; this.qty = 0; this.price = 0; this.slot = -1; this.side = 0;                // the act being weighed, for penalties that depend on it. Kept only while `penal`
    this.now = null;       // the breach commit() has just been told of, for the sentence that may follow
    this.teller = -9;      // who last told the constable something
    this.asked = null;     // the law somebody was last asked about by name
    this.truth = -1;       // what is really in the bag, while a seller thinks about a name for it; -1: not known. Only while `aliases`
    this.taker = null;     // who is being given something, for laws that say to whom
    this.full = false;     // no bed left in the lock-up, as everybody can see. Renewed every two hours
    this.heads = new Map(); // how many have been seen in each place since the block began. Only while `crowds`
    this.tame = 0;         // of the lot being handed in, how many are owned up to as bred indoors
    this.fresh = false;    // weigh a limit at the counter as if nothing had been handed in yet
    this.ctx = { book: this, place: 0, good: -1, slot: -1 }; this.index();
  }
  /**
   * Replace the whole book. A law kept from before (same id) keeps its start day, licences and running counts; one that now counts
   * something else keeps only its licences. Throws on a law validate() refuses, and on more than 30 statutes.
   */
  set(laws, base, day) {
    if (laws.length > MAX_LAWS) throw new Error('too many laws');
    for (const l of this.laws) if (l.issued) this.sold.set(l.key, l.issued);
    const before = new Map(this.laws.map(l => [l.key, l])), tags = [new Map(), new Map()], tagged = laws.map((l, i) => [i < base ? 0 : 1, l.statute ?? l.id ?? 'law ' + JSON.stringify(l)]);
    for (const [n, id] of tagged) if (!tags[n].has(id)) tags[n].set(id, tags[n].size);
    const [old, fresh] = tags, share = old.size + fresh.size > MAX_STATUTES, first = share ? 1 : old.size; if (first + fresh.size > MAX_STATUTES) throw new Error('too many laws');       // short of bits, the standing order shares one
    this.laws = laws.map((l, i) => {
      const p = validate(l, this.data); if (p.length) throw new Error('bad law: ' + p.join(', '));
      const key = l.id ?? 'law ' + JSON.stringify(l), was = before.get(key), kept = was && was.subject === subject(l) ? was : null, [n, statute] = tagged[i], acts = l.on.verb.some(v => !STATES.has(v)), list = Array.isArray(l.exempt);
      return { fine: 12, enforce: 1, ...l, key, i, statute, bit: n ? first + fresh.get(statute) : share ? 0 : old.get(statute), subject: subject(l), ...this.hours(l), goodSet: this.numbers(l.on.good),
        placeIx: l.place ? this.data.PLACES.findIndex(q => q.name === l.place) : -1, spots: l.spots || 0, quarters: quartersOf(l.spots || 0),
        exempt: list ? null : l.exempt, lets: list ? l.exempt.map(e => ({ ...e, ...this.hours(e), goodSet: this.numbers(e.good), spots: e.spots || 0, quarters: quartersOf(e.spots || 0), narrow: NARROW.some(k => e[k] !== undefined) })) : null,
        rite: l.habit === undefined ? 0 : riteOf(l), counts: l.habit !== undefined || l.on.verb[0] === 'sleep' ? l.period !== undefined : acts && (l.effect === 'ration' || l.effect === 'require' || l.period !== undefined), daily: l.period === 'day',
        tip: tipOf(l), cases: was ? was.cases : new Map(), used: kept ? kept.used : new Map(), last: kept ? kept.last : new Map(), issued: this.sold.get(key) || 0, ...(l.heirs && { pot: was?.pot ?? 0, seen: was?.seen ?? 0 }), since: kept ? kept.since : day };
    });
    this.base = base; this.index(); this.look();
  }
  /**
   * A law may hold only while the town has too little of something, or while it is too dear: its `gate`. Looked at every two hours, by
   * everybody at once. The town holds what is in its store and on the shelves of the shops; nobody counts private cupboards.
   */
  look() {
    const T = this.town; for (const l of this.laws) if (l.gate !== undefined) l.shut = T !== null && !l.gate.every(x => {
      const goods = x.goods.map(k => this.goods.indexOf(k)); if (x.k === 'stock') return OPS[x.op](goods.reduce((s, g) => s + T.store[g] + T.F.reduce((n, f) => n + f.stock[g], 0), 0), x.n);
      const ask = goods.map(g => { const m = T.F.filter(f => f.mine.some(c => c.out === g)); return m.length ? m.reduce((s, f) => s + f.price[g], 0) / m.length : T.street[g]; }); return OPS[x.op](ask.reduce((a, b) => a + b, 0) / ask.length, x.n); });
  }
  numbers(goods) { return goods ? new Set(goods.map(g => this.goods.indexOf(g))) : null; }
  hours(l) { const w = l.when ? hoursRead(l.when) : { from: 0, to: 24 }; return { from: w.from / 2, to: w.to / 2, clock: !!(l.when || l.days) }; }
  index() {
    this.laws.forEach((l, i) => { l.i = i; }); this.by = {}; this.close = {}; this.timed = {}; this.doors = {}; this.keys = new Map(this.laws.map(l => [l.key, l]));
    const about = vs => this.laws.filter(l => l.on.verb.some(v => vs.includes(v))), trades = l => [l.who, l.exempt, ...(l.lets || [])].filter(Boolean);
    const m = new Map(); this.news = 0; for (const l of this.laws) { const news = l.i >= this.base, k = news + l.statute; if (news) this.news |= 1 << l.bit; if (!m.has(k)) m.set(k, { id: l.statute, bit: l.bit, news, laws: [] }); m.get(k).laws.push(l); }
    this.statutes = [...m.values()]; this.enacted = this.statutes.filter(s => s.news).length;
    for (const v of VERBS) { const a = about([v]); if (a.length) { this.by[v] = a; if (a.some(l => l.clock || (l.lets && l.lets.some(e => e.clock)))) this.timed[v] = true; } }
    for (const v of VERBS) { const a = about([v]).filter(l => l.placeIx >= 0 || l.spots); if (a.length) this.doors[v] = [...new Set([...a.flatMap(l => SPOTS.filter(s => l.spots >> s.id & 1).map(s => where(Math.max(0, s.quarter), s.id))), ...this.quarters])]; }
    const reap = about(['make', 'gather']); this.harvest = reap.length ? reap : undefined;                     // landing a wild thing is catching it, whatever tool did it
    for (const v of VERBS) { const a = about(DEALS[v] || [v]); if (a.length) this.close[v] = Uint8Array.from(this.goods, (k, g) => a.some(l => !l.goodSet || this.kin[g].some(j => l.goodSet.has(j))) ? 1 : 0); }
    const states = this.laws.filter(l => l.on.verb.some(v => STATES.has(v))), of = ls => ls.reduce(errand.add, errand.none()), orNull = ls => ls.length ? of(ls) : null;
    this.calls = states.filter(l => l.clock); this.usual = of(states.filter(l => !l.clock)); this.usual[4] = 1;
    this.shared = orNull(states.filter(l => l.each));                                                          // laws that count by the house, not by the head
    this.premises = orNull((this.by.hold || []).filter(l => l.who?.trade && !l.each));                         // a law about what named trades keep reaches their shops as well
    for (const l of this.laws) l.byTrade = trades(l).some(w => w.trade);                                       // would another trade in the register change what it does?
    this.rites = rites(this.laws); if (this.rites !== null) this.by.roam ??= [];                                // to be seen out of doors is to be seen with one's habits
    this.kinds = this.laws.some(l => l.kind !== undefined); this.heirs = [...new Map(this.laws.filter(l => l.heirs !== undefined).reverse().map(l => [l.statute, l])).values()];          // one for each typed law
    this.limits = this.laws.some(l => l.effect === 'ban' && l.counts && l.over > 0 && l.on.verb.some(v => ['sell', 'swap', 'operate', 'make'].includes(v)));
    this.crowds = this.laws.some(l => l.crowd !== undefined);
    this.aliases = orNull(this.laws.filter(l => l.on.alias)); this.needies = this.laws.filter(l => l.needy !== undefined);
    this.choosy = this.laws.some(l => l.on.wild === true); this.quotas = this.laws.some(l => l.effect === 'ration' && l.on.verb[0] === 'surrender');          // does the counter ask where a beast came from, and does it stop taking them?
    this.penal = this.laws.some(l => l.pen !== undefined || l.reward !== undefined);                             // is any penalty more than a plain fine?
    this.dole = this.laws.some(l => trades(l).some(w => w.jobless !== undefined));
  }
  /** The law with this id, if it is still in force. A breach remembers the id, and is judged a day later, perhaps by a new book. */
  law(key) { return this.asked = this.keys.get(key); }
  /** In whose name a law keeps count: the person's, or the whole house's. */
  tab(l, who) { return l.each && who.house >= 0 ? -1000 - who.house : who.id; }
  /** How many more of these the counter will take from somebody, and which law says so: { n, law }. week: how many in a whole week, instead. */
  quota(who, g, week = false) {
    let n = Infinity, law = null; if (this.quotas) for (const l of this.by.surrender) if (l.effect === 'ration' && (!l.goodSet || l.goodSet.has(g)) && !this.asleep(l) && this.covers(l, who, this.home(who), g)) {
      const q = week ? l.limit * (l.daily ? 7 : 1) : Math.max(0, l.limit - (l.used.get(this.tab(l, who)) || 0)); if (q < n) { n = q; law = l; } } return { n, law }; }
  /** The statute with this id: { id, bit, news, laws }. */
  statute(id) { return this.statutes.find(s => s.id === id); }
  /** An errand in two: what is also in `some`, or null if nothing is, and the rest. */
  part(mask, some) { const rest = errand.minus(mask, some), mine = errand.minus(mask, rest); return [errand.any(mine) ? mine : null, rest]; }
  /** The place code of somebody's own home. */
  home(who) { return where(who.home, who.street || 0); }
  /** Start of a day: fresh ration cards. Returns the laws whose reckoning is due. Laws never lapse here: term.js alone counts weeks. */
  newDay(day) {
    this.day = day; this.wd = day % 7; const due = [];
    for (const l of this.laws) if (l.counts && (l.daily || day % 7 === 0)) { if (l.effect === 'require' && day - l.since >= (l.daily ? 1 : 7)) due.push(l); l.last = l.used; l.used = new Map(); }
    return due;
  }
  /** An independent copy, for a fork of the town. The caller sets `town`. */
  copy() {
    const B = new LawBook(this.data); B.laws = this.laws.map(l => ({ ...l, used: new Map(l.used), last: new Map(l.last), cases: new Map(l.cases) })); B.sold = new Map(this.sold);
    B.base = this.base; B.only = this.only; B.off = this.off; B.bits = this.bits; B.anytime = this.anytime; B.telling = this.telling; B.follow(this); B.town = null; B.index(); return B;
  }
  /** A book of the laws as they would be without this Monday's change, for asking why. It is never charged for, and never counts. */
  past(laws, base) { const B = new LawBook(this.data); B.follow(this); B.sold = new Map(this.sold); B.set(laws, base, this.day); return B; }
  /** Bring an old book up to this one's day before asking it anything. */
  follow(book) { this.day = book.day; this.wd = book.wd; this.load = book.load; this.broke = book.broke; this.full = book.full; this.town = book.town; this.look(); return this; }
  any(verb) { return this.by[verb] !== undefined; }
  /** Could a law touch this kind of dealing in this good, by whatever name or in whatever form? */
  near(verb, g) { const c = this.close[verb]; return c !== undefined && c[g] === 1; }
  get active() { return this.laws.length > this.base; }
  fits(w, who, place) {
    if (w.trade && !w.trade.includes(who.trade)) return false;
    if (w.place && !w.place.includes(this.data.PLACES[place & 3].name)) return false;
    if (w.moneyOver !== undefined && !(who.money > w.moneyOver)) return false;
    if (w.moneyUnder !== undefined && !(who.money < w.moneyUnder)) return false;
    if (w.jobless !== undefined && w.jobless !== (who.job < 0 && who.firm < 0 && !(who.lets > 2))) return false;
    if (w.homeless !== undefined && w.homeless !== (who.house < 0)) return false;
    if (w.owes !== undefined && w.owes !== (who.money < 0 || (this.town !== null && who.house >= 0 && this.town.H[who.house].owner !== who.id && this.town.H[who.house].arrears > 0))) return false;
    if (w.hungry !== undefined && w.hungry !== (who.hunger > 0)) return false;
    if (w.ageOver !== undefined && !(who.age > w.ageOver)) return false;
    if (w.ageUnder !== undefined && !(who.age < w.ageUnder)) return false;
    if (w.workedOver !== undefined && !(who.worked > w.workedOver)) return false;
    if (w.workedUnder !== undefined && !(who.worked < w.workedUnder)) return false;
    if (w.owns !== undefined && !w.owns.every(x => { let q = 0; if (this.town !== null && who.stock !== undefined) for (const k of x.goods) q += this.town.held(who, this.goods.indexOf(k)) || 0; return OPS[x.op](q, x.n); })) return false;
    if (w.role && !plays(this.town, who, w.role)) return false;
    return true;
  }
  /** Does the law bind this person? With a good and a slot, does it bind them in this act? Without, exceptions for things, hours and spots free nobody. */
  covers(l, who, place, g = -1, slot = -1) {
    if ((l.who && !this.fits(l.who, who, place)) || (l.exempt && this.fits(l.exempt, who, place))) return false; if (l.lets === null) return true;
    const c = this.ctx; c.place = place; c.good = g; c.slot = slot; return H.scope(l, who, c);
  }
  /** Is this place among the spots of a law, or of an exception? */
  within(l, place) { const s = place >> 2 & 31, t = place >> 7 & 31; return ((s | t) === 0 ? l.quarters >> (place & 3) & 1 : (l.spots >> s | l.spots >> t) & 1) === 1; }
  /** Is this slot, today, among its hours and days? */
  inTime(l, slot) { return !(l.days && !l.days.includes(this.wd)) && !(l.when && slot >= 0 && !(l.from < l.to ? slot >= l.from && slot < l.to : slot >= l.from || slot < l.to)); }
  list(verb, g) { return (verb === 'make' || verb === 'gather') && this.wild[g] ? this.harvest : this.by[verb]; }
  asleep(l) { return l.shut === true || l.i >= this.base && (l.bit === this.off || this.off === -2 || (this.off === -3 && l.bit !== this.only)); }
  hits(l, verb, who, g, slot, place, noise) {
    if (l.on.alias) return this.misnamed(l, who, g, slot, place);
    if (l.goodSet !== null && !l.goodSet.has(g)) return false;
    if (l.needy !== undefined && !(this.taker !== null && l.needy.some(f => this.fits(f, this.taker, this.home(this.taker))))) return false;
    if (l.on.noise && !(noise >= l.on.noise)) return false;
    if (l.rite && l.rite !== noise) return false;
    if (l.on.about !== undefined && !this.asked?.on.verb.some(v => l.on.about.includes(v))) return false;
    if (l.crowd !== undefined && heads(this, place) < l.crowd) return false;
    if (l.placeIx >= 0 && l.placeIx !== (place & 3)) return false;
    if (l.spots && !this.within(l, place)) return false;
    if (l.clock && !this.anytime && !STATES.has(verb) && !this.inTime(l, slot)) return false;
    return this.covers(l, who, place, g, slot);
  }
  /** Sold over a counter as something it is not? The law may name the thing or the name. Only a seller choosing a name, and features.js told() afterwards, know what is in the bag. */
  misnamed(l, who, g, slot, place) {
    if (this.truth < 0 || this.truth === g || (this.telling && !this.unmasking) || (place >> 2 & 31) === 0 || (l.goodSet !== null && !l.goodSet.has(g) && !l.goodSet.has(this.truth))) return false;
    return !(l.placeIx >= 0 && l.placeIx !== (place & 3)) && !(l.spots && !this.within(l, place)) && !(l.clock && !this.anytime && !this.inTime(l, slot)) && this.covers(l, who, place, g, slot);
  }
  /**
   * What the law makes of one event. Pure, apart from `bits`.
   * who: the person named, whose facts and papers count.  brain: the person deciding, whose nerve, conscience and purse are at stake.
   * side 1: the one who sets the price, where that is not the doer.  mask: only these laws (an inspector's errand), 0 or null for all.
   * For a law that counts by the house, qty is still what this person has: the others' share is added here.
   */
  assess(verb, who, g, mine, price, slot, place, covert, noise, brain = who, side = 0, mask = 0) {
    const a = this.list(verb, g); if (a === undefined || this.data.PLACES[place & 3].outside) return this.penal ? this.under(verb, who, null, place) : NOTHING; let out = null; this.at = place;
    if (this.penal && verb === 'roam' && who.exile && who.house < 0) return NOTHING;                          // past the stone, wherever the town thinks they sleep
    if (this.penal) { this.verb = verb; this.good = g; this.qty = mine; this.price = price; this.slot = slot; this.side = side; if (this.telling) this.now = null; }
    for (let j = 0; j < a.length; j++) {
      const l = a[j], stake = SEIZED.has(verb) ? mine * price : 0; if ((mask && !errand.has(mask, l)) || this.asleep(l) || !this.hits(l, verb, who, g, slot, place, noise)) continue;
      if (l.on.covert && !covert) continue; if ((l.on.above !== undefined && !(price > l.on.above)) || (l.on.below !== undefined && !(price < l.on.below))) { if (l.effect === 'subsidy' && l.on.below > 1) { if (out === null) out = blank(); out.touched |= 1 << l.bit; this.bits |= 1 << l.bit; out.cap = Math.min(out.cap, l.on.below - 0.5); } continue; }
      const other = PAID.has(verb), priced = l.effect === 'cap' || l.effect === 'floor'; if (side === 1 && !priced) continue;
      if (out === null) out = blank(); out.touched |= 1 << l.bit; this.bits |= 1 << l.bit;
      const qty = l.each && !l.counts ? mine + household(this.town, who, g) : l.on.wild ? mine - this.tame : mine, over = l.over || 0, had = l.counts ? l.used.get(l.each ? this.tab(l, who) : who.id) || 0 : 0;
      switch (l.effect) {
        case 'subsidy': case 'tax': {
          const n = l.flat ? (had <= over && had + qty > over ? 1 : 0) : Math.max(0, had + qty - over) - Math.max(0, had - over), sum = (l.amount || 0) * n + (l.percent || 0) / 100 * n * price;
          if (l.effect === 'tax' && covert) { if (n > 0) this.breach(out, l, who, brain, covert, slot, stake); }
          else if (l.effect === 'tax' || !(covert || this.broke)) { const m = l.effect === 'tax' ? -sum : sum; out.money += m; if (this.telling && m) (out.parts ||= []).push(l, m); }
          break; }
        case 'cap': if (price > l.amount + 1e-9 && (side === 1 || !other)) this.breach(out, l, who, brain, covert, slot, stake); if (l.amount < out.cap) out.cap = l.amount; break;
        case 'floor': if (price < l.amount - 1e-9 && (side === 1 || !other)) this.breach(out, l, who, brain, covert, slot, stake); if (l.amount > out.floor) out.floor = l.amount; break;
        case 'ration': { const left = this.fresh ? l.limit : Math.max(0, l.limit - had); if (left < out.maxQty) out.maxQty = left; if (qty > left + 1e-9) this.breach(out, l, who, brain, covert, slot, stake); break; }
        case 'require':
          if (!l.counts || STATES.has(verb)) { if (qty < l.limit) this.breach(out, l, who, brain, covert, slot, stake); }
          else if (had < l.limit && !covert) out.push += this.fear(this.sting(l, who, brain), brain, 0.4 * l.enforce) / l.limit * Math.min(qty, l.limit - had);
          break;
        case 'license': if (qty > 0 && !(who.permits && who.permits.has(l.key))) this.breach(out, l, who, brain, covert, slot, stake); break;
        default: if (qty > 0 && had + qty > over + 1e-9) this.breach(out, l, who, brain, covert, slot, stake);           // a ban; `over` allows that much
      }
    }
    return this.penal ? this.under(verb, who, out, place) : out === null ? NOTHING : out;
  }
  /** What sentences still running, and rewards for telling, make of an act: a shop that has been shut stays shut, inside the boundary and under that name. */
  under(verb, who, out, place) {
    if (verb === 'operate' && who.shutTill > this.day && !this.data.PLACES[place & 3].outside) {
      const l = this.keys.get(who.shutBy); if (l !== undefined && !this.asleep(l)) { out ??= blank(); out.touched |= 1 << l.bit; this.bits |= 1 << l.bit; out.penalty += 1000; if (out.main < 0) out.main = l.i; } }
    if (verb === 'report' && this.asked?.tip > 0) { out ??= blank(); out.push += this.asked.tip; }
    return out ?? NOTHING;
  }
  /** What this law's penalty is worth avoiding, in coins, to this person in this act. */
  sting(l, who, brain) { return l.pen === undefined ? l.fine : H.dread(this, l, who, brain); }
  /** How a fine looks to this person: bold people shrug, and anybody lately caught takes more care. */
  fear(sum, brain, p) { return p * sum * (1.6 - brain.daring) * (1 + (brain.wary || 0)); }
  /**
   * Chance of being seen: open breaches are plain to see, quiet ones less so, quiet ones in the dark hardly.
   * One catch brings one fine, the heaviest that applies, so piling up copies of a law adds nothing. Conscience weighs half when the name on it is another's.
   */
  breach(out, l, who, brain, covert, slot, stake = 0) {
    const p = 0.4 * l.enforce * this.load * (this.broke ? 0.4 : 1) * (covert ? (slot >= 10 || (slot >= 0 && slot <= 2) ? 0.12 : 0.3) : 1) * (H.eye === null ? 1 : H.eye(this, l, who, brain, slot, this.at)), risk = this.fear(this.sting(l, who, brain), brain, p) + p * stake;
    // the standing order gives way to a law whose penalty is of another kind, even where that is feared less
    if (out.main < 0 || risk > out.risk || (l.pen !== undefined && out.main < this.base && l.i >= this.base)) { out.risk = risk; out.p = p; out.fine = l.fine; out.seize = stake > 0; out.enforce = l.enforce; out.main = l.i; out.key = l.key;
      if (this.telling && this.penal) { this.now = l.pen === undefined && l.reward === undefined ? null : { key: l.key, who: who.id, verb: this.verb, good: this.good, qty: this.qty, price: this.price, place: this.at, slot, side: this.side }; if (this.now !== null) l.cases.set(who.id, this.now); } }
    out.illegal = true; out.penalty = out.risk + brain.honesty * (covert ? 2 : 3) * (brain.id === who.id ? 1 : 0.5);
  }
  /** Add to the running count of every law that keeps one, but only where, when and for whom that law applies. */
  use(verb, who, g, qty, slot, place, noise = 0) {
    const a = this.list(verb, g); if (a === undefined || this.data.PLACES[place & 3].outside) return;
    for (const l of a) if (l.counts && this.hits(l, verb, who, g, slot, place, noise)) { const k = l.each ? this.tab(l, who) : who.id; l.used.set(k, (l.used.get(k) || 0) + qty); }
  }
  /** Quantities at which some law about this verb and good starts or stops to bite. */
  marks(verb, g) {
    const s = new Set(), a = this.list(verb, g); if (a) for (const l of a) if ((!l.goodSet || l.goodSet.has(g)) && !this.asleep(l)) s.add(l.effect === 'require' || l.effect === 'ration' ? l.limit : l.over || 0);
    return s.size ? [...s] : NONE;
  }
  /** What duties left undone last time would cost, in a week, somebody with these facts. Nothing, while there is nobody to give to. */
  owing(who, place) {
    this.qty = this.side = 0; this.good = this.verb = -1;
    let s = 0; for (const l of this.laws) if (l.counts && l.effect === 'require' && !(l.needy !== undefined && !(l.met >= this.day - 7)) && !this.asleep(l) && this.covers(l, who, place)) { this.bits |= 1 << l.bit; if ((l.last.get(who.id) || 0) < l.limit) s += this.fear(this.sting(l, who, who), who, 0.4 * l.enforce) * (l.daily ? 7 : 1); }
    return s;
  }
}
