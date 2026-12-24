// Rule language. A law matches EVENTS (verb, declared good, place, hour, weekday, price, quantity, noise)
// and declared facts about the person. It never sees intentions.
//
// Two kinds of verb. ACTS happen at an hour. STATES (what you hold, how many live here, whom you employ) are looked at when the inspector
// calls; a law about a state that names hours or days sends him round then. `period` makes a law count: "over 3, by the day" adds the day up.
export const VERBS = ['work', 'make', 'sell', 'swap', 'buy', 'gift', 'lend', 'gather', 'breed', 'release', 'surrender', 'report',
  'hire', 'dismiss', 'operate', 'export', 'import', 'steal', 'queue', 'hold', 'dwell', 'reside', 'employ', 'let', 'evict', 'roam'];
export const EFFECTS = ['ban', 'tax', 'subsidy', 'cap', 'floor', 'ration', 'license', 'require'];
export const MAX_LAWS = 30;
const STATES = new Set(['hold', 'dwell', 'reside', 'employ']), DEALS = { sell: ['sell', 'swap', 'buy'], let: ['let', 'swap', 'buy'] };
const SEIZED = new Set(['import', 'export']);        // caught at the gangway, the goods are forfeit as well
const PAID = new Set(['work']);                      // the other party sets the price, so the other party answers for it
const FACTS = { trade: 'names', place: 'names', moneyOver: 'number', moneyUnder: 'number', jobless: 'flag', homeless: 'flag' };
const KEYS = ['id', 'text', 'effect', 'on', 'who', 'exempt', 'when', 'days', 'place', 'amount', 'percent', 'over', 'limit', 'period', 'fine', 'enforce', 'weeks', 'flat'];
const NUMBERS = { amount: [0, 500], percent: [0, 100], over: [0, 1e5], limit: [0, 1e5], fine: [0, 500], enforce: [0, 1], weeks: [1, 52] };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const some = (a, test) => Array.isArray(a) && a.length > 0 && a.every(test);

/** The town keeps time in two-hour blocks. A law that touches part of a block covers all of it; the clerk should say so. */
export function hoursRead(w) {
  let from = Math.floor(w.from % 24 / 2), to = Math.ceil(w.to / 2); if (from === to) { from = 0; to = 12; }
  return { from: from * 2, to: to * 2, rounded: from * 2 !== w.from % 24 || to * 2 !== w.to };
}

/** @returns {string[]} problems; empty means valid. Never throws. */
export function validate(l, data) {
  if (!plain(l)) return ['not a rule'];
  const bad = [], places = data.PLACES.map(p => p.name);
  for (const k of Object.keys(l)) if (!KEYS.includes(k)) bad.push('unknown ' + k.slice(0, 20));
  if (!EFFECTS.includes(l.effect)) bad.push('effect');
  if (!plain(l.on) || !some(l.on.verb, v => VERBS.includes(v))) bad.push('verb');
  else {
    for (const k of Object.keys(l.on)) if (!['verb', 'good', 'noise'].includes(k)) bad.push('unknown on.' + k.slice(0, 20));
    if (l.on.good !== undefined && !some(l.on.good, g => typeof g === 'string' && own(data.GOODS, g))) bad.push('good');
    if (l.on.noise !== undefined && !(Number.isFinite(l.on.noise) && l.on.noise >= 0 && l.on.noise <= 10)) bad.push('noise');
  }
  for (const w of ['who', 'exempt']) if (l[w] !== undefined) {
    if (!plain(l[w]) || !Object.keys(l[w]).length) { bad.push(w); continue; }
    for (const [k, v] of Object.entries(l[w])) {
      const t = own(FACTS, k) ? FACTS[k] : null;
      if (!t || (t === 'names' && !some(v, x => typeof x === 'string')) || (t === 'number' && !Number.isFinite(v)) || (t === 'flag' && typeof v !== 'boolean')) bad.push(w + '.' + k.slice(0, 20));
    }
  }
  if (l.place !== undefined && !places.includes(l.place)) bad.push('place');
  if (l.when !== undefined && !(plain(l.when) && [l.when.from, l.when.to].every(h => Number.isInteger(h) && h >= 0 && h <= 24) && l.when.from !== l.when.to)) bad.push('when');
  if (l.days !== undefined && !some(l.days, d => Number.isInteger(d) && d >= 0 && d <= 6)) bad.push('days');
  if (l.period !== undefined && !['day', 'week'].includes(l.period)) bad.push('period');
  for (const [k, [lo, hi]] of Object.entries(NUMBERS)) if (l[k] !== undefined && !(typeof l[k] === 'number' && l[k] >= lo && l[k] <= hi)) bad.push(k);
  if (['tax', 'subsidy'].includes(l.effect) && l.amount === undefined && l.percent === undefined) bad.push('amount');
  if (['cap', 'floor', 'license'].includes(l.effect) && l.amount === undefined) bad.push('amount');
  if (['ration', 'require'].includes(l.effect) && l.limit === undefined) bad.push('limit');
  return bad;
}

// money: paid (or taken) by the town.  risk: expected fine.  penalty: risk and conscience.  push: worth of getting nearer to a duty.
// main: the law most to be feared.  p, fine, enforce: that law's odds.  maxQty: what is left on the ration card.
const blank = () => ({ seize: false, money: 0, illegal: false, penalty: 0, risk: 0, push: 0, cap: Infinity, floor: 0, maxQty: Infinity, touched: 0, p: 0, fine: 0, enforce: 1, main: -1, parts: null });
const NOTHING = Object.freeze(blank()), NONE = Object.freeze([]);
export class LawBook {
  constructor(data) {
    this.data = data; this.goods = Object.keys(data.GOODS); this.laws = []; this.by = {}; this.close = {}; this.timed = {};
    const G = this.goods.map(k => data.GOODS[k]); this.wild = G.map(g => !!g.wild); this.kin = G.map((a, i) => G.map((b, j) => j).filter(j => j === i || (a.kin && G[j].kin === a.kin)));
    this.base = 0;         // laws below this index are the standing order, not news to anybody
    this.off = -1;         // index of one law to ignore; -2 ignores every law from `base` up; -3 ignores all of those except `only`
    this.only = -1;
    this.broke = false;    // a town that has used up its credit pays nothing, and its constables work half-heartedly
    this.load = 1;         // share of the usual vigilance left when constables are run off their feet
    this.bits = 0;         // laws that touched anything assessed since the caller last cleared this
    this.day = 0; this.wd = 0; this.anytime = false; this.telling = false;
  }
  /** Replace the whole book. A law kept from before (same id) keeps its start day, licences and running counts. */
  set(laws, base, day) {
    if (laws.length > MAX_LAWS) throw new Error('too many laws');
    const before = new Map(this.laws.map(l => [l.key, l]));
    this.laws = laws.map((l, i) => {
      const p = validate(l, this.data); if (p.length) throw new Error('bad law: ' + p.join(', '));
      const key = l.id ?? 'law ' + JSON.stringify(l), old = before.get(key), w = l.when ? hoursRead(l.when) : { from: 0, to: 24 }, acts = l.on.verb.some(v => !STATES.has(v));
      return { fine: 12, enforce: 1, ...l, key, i, goodSet: l.on.good ? new Set(l.on.good.map(g => this.goods.indexOf(g))) : null,
        placeIx: l.place ? this.data.PLACES.findIndex(q => q.name === l.place) : -1, from: w.from / 2, to: w.to / 2, clock: !!(l.when || l.days),
        counts: acts && (l.effect === 'ration' || l.effect === 'require' || l.period !== undefined), daily: l.period === 'day',
        used: old ? old.used : new Map(), last: old ? old.last : new Map(), issued: old ? old.issued : 0, since: old ? old.since : day };
    });
    this.base = base; this.index();
  }
  index() {
    this.laws.forEach((l, i) => { l.i = i; }); this.by = {}; this.close = {}; this.timed = {};
    const about = vs => this.laws.filter(l => l.on.verb.some(v => vs.includes(v)));
    for (const v of VERBS) { const a = about([v]); if (a.length) { this.by[v] = a; if (a.some(l => l.clock)) this.timed[v] = true; } }
    const reap = about(['make', 'gather']); this.harvest = reap.length ? reap : undefined;                     // landing a wild thing is catching it, whatever tool did it
    for (const v of VERBS) { const a = about(DEALS[v] || [v]); if (a.length) this.close[v] = Uint8Array.from(this.goods, (k, g) => a.some(l => !l.goodSet || this.kin[g].some(j => l.goodSet.has(j))) ? 1 : 0); }
    const states = this.laws.filter(l => l.on.verb.some(v => STATES.has(v)));
    this.calls = states.filter(l => l.clock); this.usual = states.filter(l => !l.clock).reduce((m, l) => m | 1 << l.i, 1 << 30);
    this.premises = (this.by.hold || []).filter(l => l.who?.trade).reduce((m, l) => m | 1 << l.i, 0);          // a law about what named trades keep reaches their shops as well
    this.dole = this.laws.some(l => l.who?.jobless !== undefined || l.exempt?.jobless !== undefined);
  }
  /** Start of a day: fresh ration cards, and laws past their term fall away. Returns those that lapsed, and those whose reckoning is due. */
  newDay(day) {
    this.day = day; this.wd = day % 7; const due = [];
    for (const l of this.laws) if (l.counts && (l.daily || day % 7 === 0)) { if (l.effect === 'require' && day - l.since >= (l.daily ? 1 : 7)) due.push(l); l.last = l.used; l.used = new Map(); }
    const gone = this.laws.filter(l => l.weeks !== undefined && day >= l.since + l.weeks * 7); if (!gone.length) return { gone, due };
    this.base -= gone.filter(l => l.i < this.base).length; this.laws = this.laws.filter(l => !gone.includes(l)); this.index(); return { gone, due };
  }
  any(verb) { return this.by[verb] !== undefined; }
  /** Could a law touch this kind of dealing in this good, by whatever name or in whatever form? */
  near(verb, g) { const c = this.close[verb]; return c !== undefined && c[g] === 1; }
  get active() { return this.laws.length > this.base; }
  fits(w, who, place) {
    if (w.trade && !w.trade.includes(who.trade)) return false;
    if (w.place && !w.place.includes(this.data.PLACES[place].name)) return false;
    if (w.moneyOver !== undefined && !(who.money > w.moneyOver)) return false;
    if (w.moneyUnder !== undefined && !(who.money < w.moneyUnder)) return false;
    if (w.jobless !== undefined && w.jobless !== (who.job < 0 && who.firm < 0 && !(who.lets > 2))) return false;
    if (w.homeless !== undefined && w.homeless !== (who.house < 0)) return false;
    return true;
  }
  covers(l, who, place) { return !(l.who && !this.fits(l.who, who, place)) && !(l.exempt && this.fits(l.exempt, who, place)); }
  list(verb, g) { return (verb === 'make' || verb === 'gather') && this.wild[g] ? this.harvest : this.by[verb]; }
  asleep(l) { return l.i === this.off || (l.i >= this.base && (this.off === -2 || (this.off === -3 && l.i !== this.only))); }
  hits(l, verb, who, g, slot, place, noise) {
    if (l.goodSet !== null && !l.goodSet.has(g)) return false;
    if (l.on.noise && !(noise >= l.on.noise)) return false;
    if (l.placeIx >= 0 && l.placeIx !== place) return false;
    if (l.clock && !this.anytime && !STATES.has(verb)) {
      if (l.days && !l.days.includes(this.wd)) return false;
      if (l.when && slot >= 0 && !(l.from < l.to ? slot >= l.from && slot < l.to : slot >= l.from || slot < l.to)) return false;
    }
    return this.covers(l, who, place);
  }
  /**
   * What the law makes of one event. Pure, apart from `bits`.
   * who: the person named, whose facts and papers count.  brain: the person deciding, whose nerve, conscience and purse are at stake.
   * side 1: the one who sets the price, where that is not the doer.  mask: only these laws (an inspector's errand), 0 for all.
   */
  assess(verb, who, g, qty, price, slot, place, covert, noise, brain = who, side = 0, mask = 0) {
    const a = this.list(verb, g); if (a === undefined || this.data.PLACES[place].outside) return NOTHING; let out = null;
    for (let j = 0; j < a.length; j++) {
      const l = a[j], stake = SEIZED.has(verb) ? qty * price : 0; if ((mask !== 0 && !(mask >> l.i & 1)) || this.asleep(l) || !this.hits(l, verb, who, g, slot, place, noise)) continue;
      const other = PAID.has(verb), priced = l.effect === 'cap' || l.effect === 'floor'; if (side === 1 && !priced) continue;
      if (out === null) out = blank(); out.touched |= 1 << l.i; this.bits |= 1 << l.i;
      const over = l.over || 0, had = l.counts ? l.used.get(who.id) || 0 : 0;
      switch (l.effect) {
        case 'subsidy': case 'tax': {
          const n = l.flat ? (had <= over && had + qty > over ? 1 : 0) : Math.max(0, had + qty - over) - Math.max(0, had - over), sum = (l.amount || 0) * n + (l.percent || 0) / 100 * n * price;
          if (l.effect === 'tax' && covert) { if (n > 0) this.breach(out, l, who, brain, covert, slot, stake); }
          else if (l.effect === 'tax' || !(covert || this.broke)) { const m = l.effect === 'tax' ? -sum : sum; out.money += m; if (this.telling && m) (out.parts ||= []).push(l, m); }
          break; }
        case 'cap': if (price > l.amount + 1e-9 && (side === 1 || !other)) this.breach(out, l, who, brain, covert, slot, stake); if (l.amount < out.cap) out.cap = l.amount; break;
        case 'floor': if (price < l.amount - 1e-9 && (side === 1 || !other)) this.breach(out, l, who, brain, covert, slot, stake); if (l.amount > out.floor) out.floor = l.amount; break;
        case 'ration': { const left = Math.max(0, l.limit - had); if (left < out.maxQty) out.maxQty = left; if (qty > left + 1e-9) this.breach(out, l, who, brain, covert, slot, stake); break; }
        case 'require':
          if (!l.counts || STATES.has(verb)) { if (qty < l.limit) this.breach(out, l, who, brain, covert, slot, stake); }
          else if (had < l.limit && !covert) out.push += this.fear(l.fine, brain, 0.4 * l.enforce) / l.limit * Math.min(qty, l.limit - had);
          break;
        case 'license': if (qty > 0 && !(who.permits && who.permits.has(l.key))) this.breach(out, l, who, brain, covert, slot, stake); break;
        default: if (qty > 0 && had + qty > over + 1e-9) this.breach(out, l, who, brain, covert, slot, stake);           // a ban; `over` allows that much
      }
    }
    return out === null ? NOTHING : out;
  }
  /** How a fine looks to this person: bold people shrug, and anybody lately caught takes more care. */
  fear(sum, brain, p) { return p * sum * (1.6 - brain.daring) * (1 + (brain.wary || 0)); }
  /**
   * Chance of being seen: open breaches are plain to see, quiet ones less so, quiet ones in the dark hardly.
   * One catch brings one fine, the heaviest that applies, so piling up copies of a law adds nothing. Conscience weighs half when the name on it is another's.
   */
  breach(out, l, who, brain, covert, slot, stake = 0) {
    const p = 0.4 * l.enforce * this.load * (this.broke ? 0.4 : 1) * (covert ? (slot >= 10 || (slot >= 0 && slot <= 2) ? 0.12 : 0.3) : 1), risk = this.fear(l.fine, brain, p) + p * stake;
    if (out.main < 0 || risk > out.risk) { out.risk = risk; out.p = p; out.fine = l.fine; out.seize = stake > 0; out.enforce = l.enforce; out.main = l.i; }
    out.illegal = true; out.penalty = out.risk + brain.honesty * (covert ? 2 : 3) * (brain.id === who.id ? 1 : 0.5);
  }
  /** Add to the running count of every law that keeps one, but only where, when and for whom that law applies. */
  use(verb, who, g, qty, slot, place, noise = 0) {
    const a = this.list(verb, g); if (a === undefined || this.data.PLACES[place].outside) return;
    for (const l of a) if (l.counts && this.hits(l, verb, who, g, slot, place, noise)) l.used.set(who.id, (l.used.get(who.id) || 0) + qty);
  }
  /** Quantities at which some law about this verb and good starts or stops to bite. */
  marks(verb, g) {
    const s = new Set(), a = this.list(verb, g); if (a) for (const l of a) if ((!l.goodSet || l.goodSet.has(g)) && !this.asleep(l)) s.add(l.effect === 'require' || l.effect === 'ration' ? l.limit : l.over || 0);
    return s.size ? [...s] : NONE;
  }
  /** What duties left undone last time would cost, in a week, somebody with these facts. */
  owing(who, place) {
    let s = 0; for (const l of this.laws) if (l.counts && l.effect === 'require' && !this.asleep(l) && this.covers(l, who, place)) { this.bits |= 1 << l.i; if ((l.last.get(who.id) || 0) < l.limit) s += this.fear(l.fine, who, 0.4 * l.enforce) * (l.daily ? 7 : 1); }
    return s;
  }
}
