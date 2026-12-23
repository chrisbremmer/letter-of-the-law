// Rule language. A law matches EVENTS (verb, declared good, place, hour, price,
// quantity, noise) and declared facts about the person. It never sees intentions.
export const VERBS = ['work', 'make', 'sell', 'swap', 'buy', 'gift', 'lend', 'gather', 'breed', 'release',
  'surrender', 'report', 'hire', 'fire', 'operate', 'export', 'steal', 'queue', 'hold', 'dwell', 'reside', 'employ'];
export const EFFECTS = ['ban', 'tax', 'subsidy', 'cap', 'floor', 'ration', 'license', 'require'];
const FACTS = ['trade', 'place', 'moneyOver', 'moneyUnder'];

/** @returns {string[]} problems; empty means valid */
export function validate(l, data) {
  const bad = [], num = (k, lo, hi) => { if (l[k] !== undefined && !(typeof l[k] === 'number' && l[k] >= lo && l[k] <= hi)) bad.push(k); };
  for (const k of Object.keys(l)) if (!['id', 'text', 'effect', 'on', 'who', 'exempt', 'when', 'place', 'amount', 'percent', 'over', 'limit', 'period', 'fine', 'enforce', 'weeks', 'flat'].includes(k)) bad.push('unknown ' + k);
  if (!EFFECTS.includes(l.effect)) bad.push('effect');
  if (!l.on || !(l.on.verb || []).length || l.on.verb.some(v => !VERBS.includes(v))) bad.push('verb');
  if (l.on?.good && l.on.good.some(g => !(g in data.GOODS))) bad.push('good');
  for (const w of ['who', 'exempt']) if (l[w]) for (const k of Object.keys(l[w])) if (!FACTS.includes(k)) bad.push(w + '.' + k);
  if (l.place && !data.PLACES.some(p => p.name === l.place)) bad.push('place');
  num('amount', 0, 500); num('percent', 0, 100); num('over', 0, 1e5); num('limit', 0, 1e5); num('fine', 0, 500); num('enforce', 0, 1); num('weeks', 1, 52);
  if (['tax', 'subsidy', 'cap', 'floor', 'license'].includes(l.effect) && l.amount === undefined && l.percent === undefined) bad.push('amount');
  if (['ration', 'require'].includes(l.effect) && l.limit === undefined) bad.push('limit');
  return bad;
}

const out = { money: 0, illegal: false, penalty: 0, cap: Infinity, floor: 0, maxQty: Infinity, touched: 0 };
export class LawBook {
  constructor(data) { this.data = data; this.goods = Object.keys(data.GOODS); this.laws = []; this.by = {}; this.off = -1; this.broke = false; }
  set(laws) {
    this.laws = laws.map((l, i) => {
      const p = validate(l, this.data); if (p.length) throw new Error('bad law: ' + p.join(', '));
      return { fine: 12, enforce: 1, ...l, i, goodSet: l.on.good ? new Set(l.on.good.map(g => this.goods.indexOf(g))) : null,
        placeIx: l.place ? this.data.PLACES.findIndex(q => q.name === l.place) : -1,
        from: l.when ? l.when.from / 2 : 0, to: l.when ? l.when.to / 2 : 12, used: new Map() };
    });
    this.by = {}; for (const v of VERBS) { const a = this.laws.filter(l => l.on.verb.includes(v)); if (a.length) this.by[v] = a; }
  }
  any(verb) { return this.by[verb] !== undefined; }
  fits(w, who, place) {
    if (w.trade && !w.trade.includes(who.trade)) return false;
    if (w.place && !w.place.includes(this.data.PLACES[place].name)) return false;
    if (w.moneyOver !== undefined && !(who.money > w.moneyOver)) return false;
    if (w.moneyUnder !== undefined && !(who.money < w.moneyUnder)) return false;
    return true;
  }
  /** What the law makes of one event. Pure. who = {id, trade, money, honesty, stock}. Result object is reused. */
  assess(verb, who, g, qty, price, slot, place, covert, noise) {
    out.money = 0; out.illegal = false; out.penalty = 0; out.cap = Infinity; out.floor = 0; out.maxQty = Infinity; out.touched = 0;
    const a = this.by[verb]; if (!a || this.data.PLACES[place].outside) return out;
    for (const l of a) {
      if (l.i === this.off) continue;
      if (l.goodSet && !l.goodSet.has(g)) continue;
      if (l.on.noise && !(noise >= l.on.noise)) continue;
      if (l.placeIx >= 0 && l.placeIx !== place) continue;
      if (l.when && slot >= 0) { const inside = l.from <= l.to ? slot >= l.from && slot < l.to : slot >= l.from || slot < l.to; if (!inside) continue; }
      if (l.who && !this.fits(l.who, who, place)) continue;
      if (l.exempt && this.fits(l.exempt, who, place)) continue;
      out.touched |= 1 << l.i;
      const n = l.flat ? (qty > (l.over || 0) ? 1 : 0) : Math.max(0, qty - (l.over || 0));
      if (l.effect === 'subsidy') { if (!this.broke) out.money += (l.amount || 0) * n + (l.percent || 0) / 100 * n * price; }
      else if (l.effect === 'tax') { const due = (l.amount || 0) * n + (l.percent || 0) / 100 * n * price; if (covert) { this.breach(l, who, covert); } else out.money -= due; }
      else if (l.effect === 'cap') { if (price > l.amount + 1e-9) this.breach(l, who, covert); if (l.amount < out.cap) out.cap = l.amount; }
      else if (l.effect === 'floor') { if (price < l.amount - 1e-9) this.breach(l, who, covert); if (l.amount > out.floor) out.floor = l.amount; }
      else if (l.effect === 'ration') { const left = l.limit - (l.used.get(who.id) || 0); if (left < out.maxQty) out.maxQty = Math.max(0, left); }
      else if (l.effect === 'require') { if (qty < l.limit) this.breach(l, who, covert); }
      else if (l.effect === 'license') { if (!(who.permits && who.permits.has(l.i))) this.breach(l, who, covert); }
      else this.breach(l, who, covert);
    }
    return out;
  }
  breach(l, who, covert) {
    out.illegal = true;
    const p = 0.4 * l.enforce * (covert ? 0.3 : 1);
    out.penalty += p * l.fine * (1.6 - who.daring) + who.honesty * 3;   // expected fine plus conscience
    out.p = p; out.fine = l.fine;
  }
  /** note use against rations */
  use(verb, who, g, qty, slot, place) {
    const a = this.by[verb]; if (!a) return;
    for (const l of a) if (l.effect === 'ration' && (!l.goodSet || l.goodSet.has(g))) l.used.set(who.id, (l.used.get(who.id) || 0) + qty);
  }
  newDay(day) { for (const l of this.laws) if (l.effect === 'ration' && (l.period === 'day' || day % 7 === 0)) l.used.clear(); }
}
