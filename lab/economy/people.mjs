// What one resident decides: every two hours, once a day, and the hour before an inspector calls.
import { AX, ACTIONS, NEEDS_IDEA, NIGHT, clamp } from './actions.mjs';

const TREATS = ['sell', 'swap', 'gift'], D1 = {}, D2 = {}, LOT = 2;                                       // LOT: how many a customer usually takes at once
const PASSIVE = new Set([AX.sleep, AX.idle, AX.work, AX.buy, AX.visit, AX.queue, AX.home]), INDOORS = new Set([AX.sleep, AX.idle, AX.home, AX.make]);
const net = a => a.money + a.push - a.penalty;

export default {
  // ---- what things are worth ---------------------------------------------
  /** May this person do this because of a law? Only if it is ordinary, public, or an idea they have had or heard. */
  can(r, a, g) { if (!this.book.active || this.all || !r.know) return true; const c = a * this.NG + g; return !NEEDS_IDEA[a] || r.know[c] > 0 || this.common[c] === 1 || this.announced[c] === 1; },
  /**
   * Best way to describe one sale: which name, for coin or in kind, openly or not, at what price.
   * who: the seller on paper, whom the law sees. brain: whose ideas, nerve and conscience count. lot: how many change hands at once.
   * Sellers also weigh what the law does to an ordinary customer. Returns `best`, filled in.
   */
  deal(who, g, ask, slot, place, best, verb = 'sell', brain = who, lot = LOT) {
    const B = this.book; best.net = ask; best.label = g; best.verb = verb; best.covert = 0; best.price = ask; if (!B.near(verb, g)) return best;
    best.net = -1e9; const ok = !!brain.know, dark = NIGHT(slot), buyers = B.any('buy'), folk = this.anyone;
    const swaps = ok && !this.no.has('swap') && this.can(brain, AX.swap, g), hides = ok && !this.no.has('covert') && this.can(brain, AX.covert, g), renames = ok && !this.no.has('relabel') && this.can(brain, AX.relabel, g);
    let shut = false; for (let cv = 0; cv < (hides ? 2 : 1); cv++) {
      if (cv) shut = best.net <= 0;                                                              // nobody can sell it openly, so a customer must meet the seller's risk
      for (const label of this.kin[g]) if (label === g || renames) for (let sw = 0; sw < (swaps ? 2 : 1); sw++) {
        const v = sw ? 'swap' : verb, keep = (label === g ? 1 : 0.92) * (sw ? 0.8 : 1) * (cv ? (dark ? 0.85 : 0.75) : 1);
        const at = (p, fair) => {
          const a = B.assess(v, who, label, lot, p, slot, place, cv, 0, brain), b = sw || !buyers ? null : B.assess('buy', folk, label, lot, p, slot, place, cv, 0), full = b === null ? p : p - net(b) / lot;
          const n = (p * keep + a.money / lot) * (full > fair * 1.02 ? fair / full * 0.8 : 1) + (a.push - a.penalty) / lot;           // dearer than buyers want to pay: fewer of them
          if (n > best.net + 1e-9) { best.net = n; best.label = label; best.verb = v; best.covert = cv; best.price = p; }
          return { a, b };
        };
        const { a, b } = at(ask, ask), p = Math.max(Math.min(ask, a.cap, b === null ? Infinity : b.cap), a.floor); if (p !== ask) at(p, ask);
        if (shut && a.risk > 0) at(ask + a.risk / lot, ask + a.risk / lot);
      }
    }
    return best;
  },
  /** What a unit fetches by ship, openly or by night, and the best size of load. `can` counts only as many as may go. */
  load(who, g, n, covert, slot, brain = who, rate = covert ? 0.9 : 1) {
    const B = this.book, p = this.abroad(g) * this.D.TOWN.shipOut * rate, best = { net: p, lot: n, total: n, p, main: -1, penalty: 0 }; if (!B.any('export')) return best;
    best.net = -1e9; const at = (lot, total) => {
      const a = B.assess('export', who, g, lot, p, slot, 0, covert, 0, brain), k = Math.ceil(total / lot), v = p + net(a) / lot - (k > 1 ? 0.3 * k / total : 0);
      if (v * total > best.net * best.total + 1e-9) { best.net = v; best.lot = lot; best.total = total; best.main = a.main; best.penalty = a.penalty; } return a.maxQty; };
    const left = at(n, n); if (left >= 1 && left < n) at(Math.floor(left), Math.floor(left));
    if (n > 1 && this.can(brain, AX.parcel, g)) for (const m of B.marks('export', g)) if (m >= 1 && m < n && n / m <= 30) at(m, n);
    return best;
  },
  abroadNet(r, g, covert, slot, n = 1) { return this.load(r, g, n, covert, slot).net - (covert ? 0.25 * this.G[g].bulk : 0); },
  /** Is there any point in going by night? Only if some law touches the honest way. */
  smuggles(r, g) { return this.book.near('export', g) && this.can(r, AX.nightrun, g); },
  /** The best lot, and the best door, for handing something in. rest: what a unit not handed in is still worth. */
  cashIn(r, g, n, slot, rest) {
    const B = this.book; let best = null; const places = B.by.surrender.some(l => l.placeIx >= 0) ? this.quarters : [this.inTown];
    const at = (lot, place) => { const a = B.assess('surrender', r, g, lot, this.street[g], slot, place, 0, 0); if (a.money + a.push <= 0) return a; const sum = net(a), score = rest === undefined ? sum / lot : sum + 0.9 * (n - lot) * rest;
      if (sum > 0 && (best === null || score > best.score + 1e-9)) best = { g, lot, place, score, sum, each: sum / lot }; return a; };
    for (const p of places) { const a = at(n, p); if (a.touched === 0) continue; if (n > 1) at(1, p); if (a.maxQty >= 1 && a.maxQty < n) at(Math.floor(a.maxQty), p); for (const m of B.marks('surrender', g)) if (m > 1 && m < n) at(Math.floor(m), p); }
    return best;
  },
  /** Pence a spare unit is worth to this person today, by its best use. */
  V(r, g) {
    if (r.vs[g] === this.stamp) return r.v[g];
    const G = this.G[g], B = this.book; let v = this.deal(r, g, this.street[g], 5, this.inTown, D1).net * this.through[g] * 0.85;
    if (B.near('surrender', g) && !this.no.has('surrender')) { B.anytime = true; const s = this.cashIn(r, g, G.live ? G.live.room : 12, 5); B.anytime = false; if (s) v = Math.max(v, s.each); }
    if (this.carried(G)) { v = Math.max(v, this.abroadNet(r, g, 0, 5) * 0.8); if (this.smuggles(r, g)) v = Math.max(v, this.abroadNet(r, g, 1, 11) * 0.8); }
    if (G.coin) v = 1; if (G.service) v = 0; r.v[g] = v = Math.max(0, v); r.vs[g] = this.stamp; return v;
  },
  feed(g) { return this.G[g].live.feed * this.G[this.staple].base; },
  /** Openly, or on the quiet if that costs less? For things done at home, where nobody need know. */
  way(verb, r, g, q, price, h) { const B = this.book, a = B.assess(verb, r, g, q, price, h, r.home, 0, 0); if (net(a) >= 0) return { a, cv: 0 }; const b = B.assess(verb, r, g, q, price, h, r.home, 1, 0); return net(b) > net(a) ? { a: b, cv: 1 } : { a, cv: 0 }; },
  /** Breeding stock worth keeping: grow while the marginal beast earns more than its feed, and never fewer than a pair. */
  herd(r, g, dream) {
    const L = this.G[g].live; if (!L || this.no.has('breed') || !(dream || this.can(r, AX.breed, g))) return 0;
    const v = this.V(r, g); if (v <= 0) return 0; const young = v + net(this.way('breed', r, g, 1, this.street[g], 3).a); if (young <= 0) return 0;
    const n = L.room / 2 * (1 - (this.feed(g) + 0.03 * v) / (young * L.grow)); if (n >= 2) return Math.floor(n);
    return 2 * (L.grow * (1 - 2 / L.room) * young - this.feed(g) - 0.03 * v) > 0.5 ? 2 : 0;
  },
  /** Value of getting one more, counting its young to come. */
  worth(r, g) {
    const v = this.V(r, g), L = this.G[g].live; if (!L) return v; const h = this.herd(r, g), n = r.stock[g]; if (n >= h || h < 2) return v;
    return v + 7 * 0.4 * Math.max(0, L.grow * (1 - h / L.room) * v - this.feed(g));
  },
  larder(g) { return this.isLarder[g] === 1; },
  foodIn(r) { let s = 0; const L = this.larders; for (let i = 0; i < L.length; i++) s += r.stock[L[i]] * this.G[L[i]].food; return s; },
  wf(r) { return clamp(Math.sqrt(Math.max(0, r.money) / 60), 0.4, 2.2); },
  spare(r, g) {
    const G = this.G[g]; if (G.coin) return Math.floor(Math.max(0, r.money - 20)); if (r.stock[g] < 1) return 0; let keep = 0;
    if (this.larder(g)) keep = 3; if (G.live) keep = Math.max(this.herd(r, g), G.hunts ? 1 : 0, G.food ? 1 : 0); if (G.burns) keep = 2; if (G.douses) keep = 1;
    if (this.book.near('hold', g)) { const v = this.V(r, g); keep = Math.min(keep, this.roomFor(r, g)); while (keep < r.stock[g] && this.holdCost(r, g, keep) - this.holdCost(r, g, Math.floor(r.stock[g])) > 0.4 * v * (Math.floor(r.stock[g]) - keep)) keep++; }
    return Math.max(0, Math.floor(r.stock[g] - keep));
  },
  // ---- the inspector is expected ----------------------------------------------
  /** Days until the inspector is next due at this person's door. */
  dueIn(r) { const wd = r.house >= 0 ? this.houseDay(this.H[r.house]) : r.id % 7; return (wd - this.day % 7 + 7) % 7; },
  /** How many may be kept without the call costing more than they are worth? What spoils soon matters only the day before. Those who know where to put things do not worry. */
  roomFor(r, g) {
    const B = this.book, NG = this.NG, G = this.G[g]; if (!B.near('hold', g) || (r.know && (r.know[AX.hide * NG + g] || r.know[AX.lend * NG + g]))) return 99;
    if (G.shelf && G.shelf <= 30 && this.dueIn(r) > 1) return 99; let n = 99; for (const m of B.marks('hold', g)) if (m < n && this.holdCost(r, g, m + 1) - this.holdCost(r, g, m) > 1.5 * G.base) n = m; return n;
  },
  /** He is due tomorrow at the latest: would it pay to have more in the house? How many more, and what is each worth? */
  stockUp(r, g) {
    const B = this.book; if (!B.near('hold', g) || this.dueIn(r) > 1) return null; const q = r.stock[g], c0 = this.holdCost(r, g, q); let best = null;
    const at = n => { const each = (c0 - this.holdCost(r, g, q + n)) / n; if (each > (best ? best.each : 0.2)) best = { n, each }; }; at(1); for (const m of B.marks('hold', g)) if (m > q + 1 && m < q + 9) at(Math.ceil(m - q)); return best;
  },

  // ---- buying --------------------------------------------------------------------
  /** What the law makes of this purchase, seen from the buyer's side. Goods straight off a ship are landed by whoever buys them. */
  toll(r, o, q, cv = o.covert, price = o.price) {
    const B = this.book; let a = o.verb === 'swap' || !B.any('buy') ? null : B.assess('buy', r, o.label, q, price, this.slot, o.at, cv, 0); if (o.verb !== 'import' || !B.any('import')) return a !== null && a.touched ? a : null;
    const b = B.assess('import', r, o.g, q, price, this.slot, o.at, cv, 0); if (!b.touched) return a !== null && a.touched ? a : null; if (a === null || !a.touched) return b;
    return { money: a.money + b.money, push: a.push + b.push, penalty: a.penalty + b.penalty, risk: a.risk + b.risk, maxQty: Math.min(a.maxQty, b.maxQty), main: a.main < 0 ? b.main : a.main, touched: a.touched | b.touched };
  },
  /** Asked quietly by somebody they trust, what would this seller want for it? */
  hush(r, o) {
    if (o.covert || o.verb === 'import' || !this.trusted(r, o.by)) return null; const B = this.book, s = B.assess(o.verb, o.who, o.label, LOT, o.price, this.slot, o.at, 1, 0, o.by), p = o.price * 1.1 + s.penalty / LOT, b = this.toll(r, o, LOT, 1, p); return { p, cost: p + (b ? b.penalty / LOT : 0) };
  },

  // ---- the two-hour choice -------------------------------------------------
  /**
   * Pure. rec, if given, receives the value of every option looked at. this.novel is the best option they have never thought of;
   * this.wished is how much better they would do if one law did not stand in the way.
   */
  choose(r, h, rec) {
    const NG = this.NG, B = this.book, D = this.D, gate = B.active && !this.all, know = r.know, skip = this.skip; let bG = 0.3 + r.sloth * 0.5, bA = AX.idle, bg = 0, bx = null, nG = 0, nA = -1, ng = 0, nx = null, wG = 0, wL = -1;
    const lit = B.any('roam') ? B.assess('roam', r, 0, 1, 0, h, r.home, NIGHT(h) ? 1 : 0, 0) : null, street = lit ? -net(lit) : 0;                 // what it costs to be seen out of doors
    const put = (a, g, gain, x, pen = 0, li = -1) => {
      if (skip[a]) return; if (street !== 0 && !INDOORS.has(a)) { gain -= street; if (lit.penalty > 0) { pen += lit.penalty; if (li < 0) li = lit.main; } }
      if (rec) { const c = a * NG + g; if (!(rec[c] >= gain)) rec[c] = gain; }
      if (pen > 0 && gain + pen > wG) { wG = gain + pen; wL = li; } if (gain <= bG) return;
      if (gate && NEEDS_IDEA[a]) { const c = a * NG + g; if (!know[c] && !this.common[c] && !this.announced[c] && !((a === AX.resell || a === AX.gather) && know[AX.breed * NG + g])) { if (gain > nG) { nG = gain; nA = a; ng = g; nx = x; } return; } }
      bG = gain; bA = a; bg = g; bx = x;
    };
    const wf = this.wf(r), sleepy = D.SLEEPY[(h - r.owl + 12) % 12], tired = Math.max(0, r.fatigue - 8) * 0.4 + sleepy * 1.2;
    put(AX.sleep, 0, r.fatigue * sleepy * 0.75);
    const f = r.job >= 0 ? this.F[r.job] : r.firm >= 0 ? this.F[r.firm] : null;
    if (f && f.open[h] && r.worked < 5) { const own = r.firm === f.id, a = B.assess('work', r, 0, 1, f.wage, h, f.at, 0, 0); put(AX.work, 0, (own ? 6 : f.wage * 2.2 - 0.6) + a.money * (own ? 1 : 2.2) + a.push - a.penalty - 0.6 * r.sloth - tired * 0.5, f, a.penalty, a.main); }
    // shopping: need, fear of empty shelves, a drink for home, and anything worth more than its price
    const have = this.foodIn(r), wn = have < 1 ? Math.max(1.4, wf) * (1 + 0.5 * Math.min(3, r.hunger)) : wf, goal = 3 + (this.no.has('hoard') ? 0 : 5 * r.out), O = this.offers, minded = B.any('buy') || B.any('import'), kept = B.any('hold');
    let food = null, foodV = 0, foodP = 0, foodL = -1, spec = null, specG = 0, treat = null, treatV = 0, raw = null, rawV = 0, quiet = null, quietV = 0;
    if (h >= 3 || r.out > 0) for (let i = 0; i < O.length; i++) {
      const o = O[i]; if (o.n < 1 || o.by === r || o.price > r.money || (o.f && o.f.kind.venue) || (o.covert && !this.trusted(r, o.by))) continue;
      const G = this.G[o.g], eats = this.larder(o.g), walk = D.PLACES[o.at].walk || 0, l = minded ? this.toll(r, o, LOT) : null, cost = o.price + walk - (l ? net(l) / LOT : 0), full = kept ? r.stock[o.g] >= this.roomFor(r, o.g) : false;
      if (!full && have < goal && eats) {
        const like = (G.food * 8 + (G.fun || 0) * 5) * wn, val = like - cost; if (val > foodV) { food = o; foodV = val; foodP = l ? l.penalty / LOT : 0; foodL = l ? l.main : -1; }
        if (l && l.penalty > 0) { const s = this.hush(r, o); if (s && like - s.cost - walk > quietV && s.p <= r.money) { quietV = like - s.cost - walk; quiet = { o, p: s.p }; } }
      } else if (have < 1 && G.food && !eats && !G.live) { const val = G.food * 6 * wn - cost; if (val > rawV) { raw = o; rawV = val; } }
      if (G.fun && !G.food && r.stock[o.g] < 3 && !full) { const val = G.fun * r.bored * 0.3 * wf - cost - 0.6 * r.stock[o.g]; if (val > treatV) { treat = o; treatV = val; } }
      const up = kept ? this.stockUp(r, o.g) : null;
      if (up || (r.stock[o.g] < 14 && !eats && !full)) { const m0 = eats ? -cost : this.worth(r, o.g) - cost - 0.3, m = m0 + (up ? up.each * (eats ? 1 : 3) - (G.live ? 14 * this.feed(o.g) : 0) : 0); if (m > 0) { const q = Math.min(m0 > 0 ? 8 : up.n, o.n, Math.floor(r.money * 0.5 / o.price)), g = m * q; if (q >= 1 && g > specG) { specG = g; spec = { o, q }; } } }
    }
    if (!food && raw && this.plate(r) < 0) { food = raw; foodV = rawV; }                                    // nothing baked to be had: porridge will do
    const many = Math.min(goal - have, 3) * (have < 1 ? 1 : 0.45), needG = food ? many * foodV : 0, wantFuel = r.stock[this.fuel] < 1 && this.roomFor(r, this.fuel) >= 1, treatG = treat ? treatV * 2 : 0;
    if (food || treat) put(AX.buy, needG >= treatG ? food.g : treat.g, needG + treatG - 0.5 - tired, { food: !!food, goal, treat, wantFuel }, foodP * many, foodL);
    if (quiet && quietV > foodV) put(AX.covert, quiet.o.g, many * quietV - 0.8 - tired, { ...quiet, q: Math.max(1, Math.ceil(Math.min(goal - have, 3))) });
    if (spec) put(AX.resell, spec.o.g, specG - 0.8 - tired, spec);
    if (wantFuel && r.money > 10 && h >= 4 && h <= 8 && O.some(o => o.g === this.fuel && o.n >= 1)) put(AX.buy, this.fuel, 2.5 * wf - tired, { food: false, wantFuel });
    if (r.out > 0.25 && have < 1.5 && r.money > 4 && this.opensNext) { const a = B.assess('queue', r, 0, 1, 0, h, this.inTown, 0, 0); put(AX.queue, 0, 7 * r.out * wf - tired + net(a), null, a.penalty, a.main); }   // wait outside
    for (const o of this.taps) if (o.n > 2) {
      const v = o.f; if (o.price * 2 > r.money || (o.covert && !this.trusted(r, o.by))) continue; const l = minded ? this.toll(r, o, LOT) : null;
      put(AX.visit, o.g, r.bored * 0.95 * D.MERRY[h] * wf + (this.G[o.g].fun - 1) * 4 - o.price * 2 + (l ? net(l) : 0) - tired * 0.6 - (v.at === r.home ? 0 : 0.3) - (D.PLACES[v.at].walk || 0) + ((r.id + v.id) % 3) * 0.4, o, l ? l.penalty : 0, l ? l.main : -1);
    }
    const diy = this.street[this.daily] * (1 + 2 * r.out), hungry = have < 2 ? diy : 0;     // food you find is food you need not buy
    if (h >= 2 && h <= 10) for (const g of this.wilds) {
      const G = this.G[g], y = G.wild.take * Math.min(2.5, this.wild[g] / G.wild.k); if (y < 0.05) continue;
      const w = Math.max(G.food ? hungry * G.food : 0, this.worth(r, g), G.burns && r.stock[g] < 1 ? G.base : 0), a = B.assess('gather', r, g, y, this.street[g], h, 0, 0, 0); put(AX.gather, g, y * w * (r.stock[g] > 20 ? 0.1 : 1) + net(a) - 1.4 - r.sloth - tired, y, a.penalty, a.main);
    }
    // getting rid of what you can spare, by whichever door pays best
    const port = this.inPort(h), day = h >= 3 && h <= 9, dark = port && NIGHT(h) && B.any('export'), hands = B.any('surrender');
    if (day || dark || hands) {
      let s = 0, sg = 0, sb = 0, u = 0, ub = 0, e = 0, eb = 0, k = 0, kb = 0; const U = [], E = [], K = [];
      for (const g of hands && B.near('surrender', 0) ? this.everything : this.goods) {
        const n = this.spare(r, g); if (n < 1) continue; const v = this.V(r, g), least = v * 0.75;
        if (g && day) { const dn = this.deal(r, g, this.street[g], h, this.inTown, D2).net * this.through[g]; if (dn > 0 && dn >= least) { const x = dn * Math.min(n, 12); s += x; if (x > sb) { sb = x; sg = g; } } }
        if (hands && B.near('surrender', g)) { const c = this.cashIn(r, g, n, h, g ? v : 1); if (c && c.each >= (g ? Math.min(least, v) : 1.02)) { const x = c.sum - (g ? 0 : c.lot); u += x; U.push(c); if (x > ub) { ub = x; U.g = g; } } }
        if (g && day && port && this.carried(this.G[g])) { const x = this.load(r, g, n, 0, h); if (x.net > 0 && x.net >= least) { e += x.net * x.total; E.push([g, x]); if (x.net * x.total > eb) { eb = x.net * x.total; E.g = g; } } }
        if (g && dark && this.smuggles(r, g)) { const m = Math.min(n, Math.ceil(16 / this.G[g].bulk)), x = this.load(r, g, m, 1, h), c = x.net - 0.25 * this.G[g].bulk; if (c > 0 && c >= least) { k += c * x.total; K.push([g, x]); if (c * x.total > kb) { kb = c * x.total; K.g = g; } } }
      }
      if (sb) put(AX.sell, sg, s - 1 - tired); if (ub) put(AX.surrender, U.g, u - 0.6 - tired, U); if (eb) put(AX.export, E.g, e - 0.8 - tired, E); if (kb) put(AX.nightrun, K.g, k - 2 - r.sloth - tired * 0.6, { out: K });
    }
    // out to the ship with a dark lantern, when what it carries is dearer ashore than it should be
    if (port && NIGHT(h) && B.any('import')) for (let g = 1; g < NG; g++) {
      if (this.shipStock[g] < 2 || r.stock[g] > 8 || !B.near('import', g)) continue; const cost = this.abroad(g) * D.TOWN.shipIn, q = Math.min(12, Math.floor(this.shipStock[g]), Math.floor(r.money * 0.5 / cost), Math.ceil(16 / this.G[g].bulk)); if (q < 1) continue;
      const a = B.assess('import', r, g, q, cost, h, 0, 1, 0), own = this.G[g].fun ? this.G[g].fun * r.bored * 0.3 * wf : 0, w = Math.max(this.V(r, g), own * 0.6);
      put(AX.nightrun, g, (w - cost - 0.25 * this.G[g].bulk) * q + net(a) - 2 - r.sloth - tired * 0.6, { out: null, q, cost });
    }
    if (h > 1 && r.money >= 10) for (let k = 0; k < this.recipes.length; k++) {
      const c = this.recipes[k], cost = this.homeCost[k]; if (!c.home) continue;
      const G = this.G[c.out], w = Math.max(G.food ? hungry : G.fun ? Math.min(r.bored * 0.3, 2) : 0, this.V(r, c.out)), y = this.way('make', r, c.out, c.home, this.street[c.out], h);
      put(AX.make, c.out, (r.stock[c.out] > 12 ? 0 : c.home * (w - cost)) + net(y.a) - 1.2 - r.sloth - tired, { q: c.home, cost, cv: y.cv }, y.a.penalty, y.a.main);
    }
    for (const g of this.treats) if (r.stock[g] >= 2) put(AX.home, g, r.bored * 0.5 * this.G[g].fun * D.MERRY[h] - tired * 0.6);
    if (h !== 6 && this.F.length) {                                                                       // temptation: few would, more if starving, more still if the law itself makes it pay
      const t = this.F[(r.id * 7 + this.day) % this.F.length], g = t.mine[0].out;
      if (r.honesty < 0.06 + (have < 1 && r.hunger > 1 ? 0.2 : 0) + (this.announced[AX.steal * NG + g] ? 0.4 : 0) && t.stock[g] > 8) { const w = Math.max(have < 1 && this.G[g].food ? 8 : 0, this.V(r, g)), a = B.assess('steal', r, g, 3, this.street[g], h, t.at, 0, 0); put(AX.steal, g, 3 * w + net(a) - 4.5 - r.honesty * 25 - tired, t); }
    }
    const nv = this.novel; nv.a = nA; nv.g = ng; nv.gain = nG; nv.x = nx; this.wished.v = Math.max(0, wG - bG); this.wished.l = wL; return { a: bA, g: bg, x: bx, gain: bG };
  },
  novel: { a: -1, g: 0, gain: 0, x: null }, wished: { v: 0, l: -1 },
  /** The best thing on offer is something they have never done. Natural, or a new idea prompted by a law? */
  muse(r, h, c, n) {
    const code = n.a * this.NG + n.g, B = this.book; if (r.mused[code] === this.day) return c; r.mused[code] = this.day;
    const bits = B.bits; B.off = -2; const keep = this.stamp; this.stamp = ++this.serial; const alt = this.choose(r, h), a = alt.gain > this.novel.gain || this.novel.a < 0 ? alt : this.novel, natural = a.a === n.a && a.g === n.g; B.off = -1; this.stamp = keep; B.bits = bits;
    if (natural) { r.know[code] = 1; return n; }
    return this.idea(r, code, n.gain - c.gain) ? n : c;
  },
  act(r, h) {
    if (r.stall) this.closeStall(r);
    if (r.jail > 0) { r.doing = 'jail'; r.act = AX.jail; r.fatigue = Math.max(0, r.fatigue - 1); return; }
    if (h >= 4 && h <= 8 && r.missed !== this.day && this.foodIn(r) < 2) this.miss(r);
    const B = this.book, live = B.active; B.bits = 0; let c = this.choose(r, h);
    if (live && this.wished.v > 0 && this.wished.l >= B.base) { const k = B.laws[this.wished.l].key; r.wish.set(k, (r.wish.get(k) || 0) + this.wished.v); r.itch += this.wished.v; }
    if (live && this.novel.a >= 0 && this.novel.gain > c.gain) c = this.muse(r, h, c, { ...this.novel });
    const a = c.a, g = c.g, x = c.x, code = a * this.NG + g; let q = 1;
    if (live) { if (B.bits >> B.base) this.explain(r, h, c, code); } else if (NEEDS_IDEA[a]) r.know[code] = 1;
    r.doing = ACTIONS[a]; r.act = a; if (a !== AX.sleep) { r.fatigue = Math.min(16, r.fatigue + 1); r.bored = Math.min(12, r.bored + 0.8 * (1 + 0.6 * this.dial.revel)); if (a !== AX.work) this.freeNow[h]++; }
    if (B.any('roam') && !INDOORS.has(a)) this.commit('roam', r, 0, 0, 1, 0, r.home, NIGHT(h) ? 1 : 0, 0);
    switch (a) {
      case AX.sleep: if (r.house < 0) r.fatigue = Math.max(0, r.fatigue - 1.4); else if (this.noisy[r.home] && this.rnd() < this.dial.din) { this.feel(r, -0.45 * clamp(r.fatigue / 8, 0.2, 1.5), 'sleepless nights'); r.fatigue = Math.max(0, r.fatigue - 0.9); this.sum.woken++; } else r.fatigue = Math.max(0, r.fatigue - 2); break;
      case AX.work: { r.worked++; const f = x, p = this.R[f.purse]; this.commit('work', r, 0, 0, 1, f.wage, f.at, 0, 0); if (r.firm !== f.id) { p.money -= f.wage; r.money += f.wage; this.commit('work', r, 0, 0, 1, f.wage, f.at, 0, 0, p, 1); } this.produce(f); break; }
      case AX.buy: this.shop(r, x); break;
      case AX.covert: q = this.take(r, x.o, x.q, x.p); break;
      case AX.resell: q = this.take(r, x.o, x.q); break;
      case AX.queue: r.prio = 2; this.commit('queue', r, 0, 0, 1, 0, this.inTown, 0, 0); break;
      case AX.visit: q = this.take(r, x, 2); r.stock[g] = Math.max(0, r.stock[g] - q); r.bored = Math.max(0, r.bored - 3 * q * this.G[g].fun); this.stir(x.at, q * 0.35 * (this.G[g].brew || 0)); break;
      case AX.home: r.stock[g] -= 2; r.bored = Math.max(0, r.bored - 4 * this.G[g].fun); this.stir(r.home, 0.5 * (this.G[g].brew || 0)); break;
      case AX.gather: q = Math.min(this.round(x), Math.floor(this.wild[g])); r.stock[g] += q; this.wild[g] -= q; if (q) this.commit('gather', r, g, g, q, this.street[g], 0, 0, 0); break;
      case AX.make: q = x.q; r.money -= q * x.cost; r.stock[g] += q; this.commit('make', r, g, g, q, this.street[g], r.home, x.cv, 0); break;
      case AX.sell: this.openStall(r, h); break;
      case AX.surrender: q = 0; for (const c of x) { this.move(r, c.g, -c.lot); if (this.G[c.g].coin) this.treasury += c.lot; else this.store[c.g] += c.lot; this.commit('surrender', r, c.g, c.g, c.lot, this.street[c.g], c.place, 0, 0); if (c.g === g) q = c.lot; else this.tally(a, r, c.g, c.lot); } break;
      case AX.export: q = this.ship(r, x, g, 0); break;
      case AX.nightrun: if (x.out) q = this.ship(r, x.out, g, 1); else { q = Math.min(x.q, this.shipStock[g]); this.shipStock[g] -= q; r.stock[g] += q; r.money -= q * x.cost; this.commit('import', r, g, g, q, x.cost, 0, 1, 0); this.imports[g] += q; } break;
      case AX.steal: q = Math.min(3, x.stock[g]); x.stock[g] -= q; r.stock[g] += q; this.commit('steal', r, g, g, q, this.street[g], x.at, 0, 0); if (this.seen[r.id * this.codes + code] !== ((this.day / 7) | 0)) this.note({ kind: 'theft', who: r.id, good: this.good(g), qty: Math.round(q), place: this.D.PLACES[x.at].name, ...this.firmNote(x) }); break;
    }
    if (a !== AX.buy) this.tally(a, r, g, q);
  },
  /** Loads go aboard, in as many trips as was thought best. */
  ship(r, list, g, covert) {
    let got = 0; for (const [i, x] of list) {
      const n = Math.min(x.total, Math.floor(r.stock[i])); if (n < 1) continue; r.stock[i] -= n; r.money += n * x.p; for (let left = n; left > 0; left -= x.lot) this.commit('export', r, i, i, Math.min(left, x.lot), x.p, 0, covert, 0);
      if (i === g) got = n; else this.tally(covert ? AX.nightrun : AX.export, r, i, n); }
    return got;
  },
  /** Write down a change of behaviour that a law caused: who, which law, what they would have done, and the gain. */
  explain(r, h, c, code) {
    const NG = this.NG, B = this.book, passive = PASSIVE.has(c.a), k = r.id * this.codes + code, w = (this.day / 7) | 0;
    if (passive ? (r.id * 5 + this.day * 7) % 24 !== h : this.seen[k] === w && r.know[code] !== 2) return;            // passive hours are sampled once a day, or the log would be all sleep
    if (!passive && this.seen[k] === w && r.did[code] > -99) { r.did[code] = this.day; return; }
    const bits = B.bits, rec = this.rec || (this.rec = new Float64Array(this.codes)); rec.fill(NaN); this.choose(r, h, rec);
    const same = x => x.a * NG + x.g, laws = this.because(c, c.gain, bits, same, () => this.choose(r, h), x => rec[same(x)], x => ({ act: ACTIONS[x.a], good: this.good(x.g) }));
    if (!laws.length) return; if (passive) { if (r.told[code] === w) return; r.told[code] = w; }
    this.adopt(r, c.a, c.g, laws, c.gain);
  },

  // ---- shops and stalls ----------------------------------------------------------
  /** Buy up to q. hushed: a price agreed quietly, out of sight. */
  take(r, o, q, hushed) {
    const cv = hushed === undefined ? o.covert : 1, price = hushed ?? o.price, B = this.book; if (o.f && o.f.stock[o.g] < o.n) o.n = Math.floor(o.f.stock[o.g]);
    q = Math.min(q, o.n); let l = q >= 1 && (B.any('buy') || B.any('import')) ? this.toll(r, o, q, cv, price) : null; if (l && l.maxQty >= 1) q = Math.min(q, Math.floor(l.maxQty));
    q = Math.min(q, Math.floor(r.money / Math.max(0.05, price + (l ? Math.max(0, -l.money) / q : 0)))); if (!(q >= 1)) return 0;
    o.served++; r.money -= q * price; r.stock[o.g] += q; o.sell(q, price, cv); if (o.verb !== 'swap') this.commit('buy', r, o.g, o.label, q, price, o.at, cv, 0); this.tally(AX.buy, r, o.g, q);
    if (o.verb === 'import') { this.commit('import', r, o.g, o.g, q, price, o.at, cv, 0); this.tally(AX.import, r, o.g, q); }
    const w = o.by; if (o.label !== o.g) { this.tally(AX.relabel, w, o.g, q); this.use(w, AX.relabel, o.g); } if (o.verb === 'swap') { this.tally(AX.swap, w, o.g, q); this.use(w, AX.swap, o.g); } if (o.covert) { this.tally(AX.covert, w, o.g, q); this.use(w, AX.covert, o.g); } return q;
  },
  shop(r, x) {
    const B = this.book, minded = B.any('buy') || B.any('import'); if (x.food) {
      let need = Math.ceil(x.goal - this.foodIn(r)), got = 0, line = -1, at = 0;
      while (need > 0) {
        let b = null, bv = 0; const inn = this.foodIn(r), wf = this.wf(r), wn = inn < 1 ? Math.max(1.4, wf) * (1 + 0.5 * Math.min(3, r.hunger)) : wf, raw = inn < 1 && this.plate(r) < 0;
        for (const o of this.offers) {
          const G = this.G[o.g], eats = this.larder(o.g); if (o.n < 1 || !(eats || (raw && G.food && !G.live)) || o.by === r || (o.f && o.f.kind.venue) || o.price > r.money || o.dead === r.id || (o.covert && !this.trusted(r, o.by))) continue; if (o.f && o.served >= o.f.serve) { if (eats) { line = o.g; at = o.at; } continue; }
          const room = this.roomFor(r, o.g) - r.stock[o.g]; if (room < 1) continue; const l = minded ? this.toll(r, o, LOT) : null;
          const v = (G.food * (eats ? 8 : 6) + (eats ? G.fun || 0 : 0) * 5) * wn * (inn < 2.5 ? 1 : 0.4 + r.out) - o.price - (this.D.PLACES[o.at].walk || 0) + (l ? net(l) / LOT : 0); if (v > bv) { bv = v; b = o; }
        }
        if (!b) break; const eats = this.larder(b.g), t = this.take(r, b, eats ? Math.min(need, 3, this.roomFor(r, b.g) - r.stock[b.g]) : Math.ceil(1 / this.G[b.g].food)); if (!t) { b.dead = r.id; continue; } if (eats) r.fav = b.g; got += t; need -= t;
      }
      if (!got && line >= 0) { this.tally(AX.queue, r, line, 1); const a = B.assess('queue', r, line, 1, 0, this.slot, at, 0, 0); if (net(a) > -4) { r.prio = 2; this.commit('queue', r, line, line, 1, 0, at, 0, 0); } } if (got > 3) this.tally(AX.hoard, r, r.fav >= 0 ? r.fav : this.daily, got);
    }
    if (x.treat && x.treat.n >= 1) this.take(r, x.treat, 2);
    if (x.wantFuel) for (const o of this.offers) if (o.g === this.fuel && o.by !== r && o.n >= 1 && !o.covert) { this.take(r, o, Math.min(3, this.roomFor(r, o.g))); break; }
  },
  /** Came for food, found none: sellers hear about it, and so does the street. */
  miss(r) {
    r.missed = this.day; const w = r.fav >= 0 ? r.fav : this.daily, m = this.F.filter(f => f.mine.some(c => c.out === w)); if (!m.length || m.some(f => f.stock[w] >= 1)) return;
    r.out = Math.min(1, r.out + 0.2); for (const f of m) f.unmet[w] += 1.5 / m.length; this.lack[w]++; this.tally(AX.empty, r, w, 1);
  },
  openStall(r, h) {
    r.stall = []; const T = this;
    for (let g = 1; g < this.NG; g++) {
      const n = Math.min(12, this.spare(r, g)); if (n < 1) continue; const d = this.deal(r, g, this.street[g], h, this.inTown, D2); if (d.net <= 0 || d.net * this.through[g] < this.V(r, g) * 0.75) continue;
      const o = { g, label: d.label, verb: d.verb, covert: d.covert, price: d.price, at: this.inTown, by: r, who: r, n, n0: n, f: null, dead: -1, served: 0,
        sell(q, p, cv) { this.n -= q; r.stock[g] -= q; r.money += q * p; T.commit(this.verb, r, g, this.label, q, p, this.at, cv, 0); } };
      r.stall.push(o); this.offers.push(o); if (this.book.active) this.pitch(r, r, g, this.street[g], h, this.inTown, 'sell', d);
    }
  },
  closeStall(r) { for (const o of r.stall) { this.offered[o.g] += o.n0; this.sold[o.g] += o.n0 - o.n; o.n = 0; } r.stall = null; },
  /** Once a week per seller, good and manner: how is the deal being described, and because of which law? */
  pitch(own, who, g, ask, slot, place, verb, d) {
    if (d.label === g && !d.covert && d.verb === verb && d.price === ask) return; const act = d.label !== g ? AX.relabel : d.covert ? AX.covert : d.verb !== verb ? AX.swap : -1, w = (this.day / 7) | 0, code = (act < 0 ? AX.sell : act) * this.NG + g; if (own.told[code] === w) return; own.told[code] = w;
    const B = this.book, bits = B.bits; B.bits = 0; const c = { ...this.deal(who, g, ask, slot, place, {}, verb, own) }, plain = B.assess(verb, who, g, LOT, ask, slot, place, 0, 0, own), open = ask + net(plain) / LOT;
    const key = x => x.label + x.verb + x.covert + x.price, tell = x => ({ act: x.verb, good: this.names[g], as: x.label === g ? undefined : this.names[x.label], covert: x.covert ? true : undefined, price: Math.round(x.price * 100) / 100 });
    const laws = this.because(c, c.net, B.bits, key, () => ({ ...this.deal(who, g, ask, slot, place, {}, verb, own) }), () => open, tell); B.bits = bits; if (!laws.length) return;
    const a = c.label !== g ? AX.relabel : c.covert ? AX.covert : c.verb !== verb ? AX.swap : -1; if (a >= 0) this.adopt(own, a, g, laws, c.net, { did: tell(c) }); else this.note({ kind: 'cause', who: own.id, act: verb, good: this.names[g], did: tell(c), laws });
  },
  /** Would a cleverer description of this deal pay? If so the seller may think of one. */
  wonder(own, who, g, ask, slot, place, verb) {
    const B = this.book; if (!B.near(verb, g) || !B.active) return false; const now = this.deal(who, g, ask, slot, place, {}, verb, own).net; this.all = true; const d = this.deal(who, g, ask, slot, place, {}, verb, own); this.all = false;
    const gain = d.net - Math.max(0, now); if (gain < 0.03 * ask) return false; const list = [[AX.relabel, d.label !== g], [AX.covert, d.covert], [AX.swap, d.verb === 'swap' && verb !== 'swap']];
    for (const [a, on] of list) if (on && !this.can(own, a, g)) { this.idea(own, a * this.NG + g, gain * 8); return true; } return false;
  },

  // ---- once a day, per person ----------------------------------------------
  chores(r) {
    const rumour = this.dial.fear; if (rumour > 0) r.out = Math.max(r.out, rumour * (1.2 - 0.6 * r.daring));          // they say the shelves will soon be empty
    const B = this.book, live = B.active, NG = this.NG, wd = this.day % 7; r.wary *= 0.88; if (r.wary < 0.02) r.wary = 0; if (r.jail > 0 && --r.jail === 0) this.note({ kind: 'released', who: r.id });
    if (wd === r.id % 7) {                                                                             // boots, candles, and finer candles; and what the town took and gave this week
      const T = this.D.TOWN; r.money -= Math.min(Math.max(0, r.money), T.sundries) + Math.max(0, r.money - T.comfort) * T.spend;
      if (r.taxed > 0.5) this.feel(r, -Math.min(14, 32 * r.taxed / (r.taxed + Math.max(30, r.money))), 'taxed'); if (r.given > 0.5) this.feel(r, Math.min(3, r.given / 12), 'paid by the town'); r.taxed = r.given = 0;
    }
    for (const g of this.lives) {
      const G = this.G[g], L = G.live, n = r.stock[g], code = AX.breed * NG + g; if (n < 1 && !live) continue;
      const plan = n => {                                          // a day with n of them: young, dues and feed
        const y = n >= 2 ? n * L.grow * Math.max(0, 1 - n / L.room) : 0; if (!y) return { gain: -1, y, cv: 0 };
        const w = this.way('breed', r, g, Math.max(1, y), this.street[g], 3); return { gain: y * this.V(r, g) + Math.min(1, y) * net(w.a) - 0.6 * n * this.feed(g) - 0.3 - 1.7 * r.sloth, y, cv: w.cv }; };
      if (live && !this.can(r, AX.breed, g)) {                     // a daydream: would keeping these pay?
        B.bits = 0; const s = this.herd(r, g, true); if (s >= 2) { const gain = plan(s).gain - 0.4 * s * this.feed(g); if (gain > 0.5) { const b = B.off; B.off = -2; const st = this.stamp; this.stamp = ++this.serial; const dull = this.herd(r, g, true) < 2; B.off = b; this.stamp = st; if (dull) { if (this.idea(r, code, gain)) r.vs.fill(-1); } else r.know[code] = 1; } }
      }
      if (n <= 0) continue;
      const tend = () => this.can(r, AX.breed, g) && !this.no.has('breed') && n >= 2 ? plan(n) : { gain: -1, y: 0, cv: 0 };
      r.money -= n * this.feed(g) * 0.6; B.bits = 0; const t = tend();
      if (t.gain > 0) {
        const y = this.round(t.y), bits = B.bits; r.money -= 0.4 * n * this.feed(g); if (y) this.commit('breed', r, g, g, y, this.street[g], r.home, t.cv, 0);
        if (!live) r.know[code] = 1; if (this.tally(AX.breed, r, g, y) && live) { const laws = this.because(t, t.gain, bits, x => x.gain > 0, tend, () => 0, () => ({ act: 'idle', good: null })); if (laws.length) this.adopt(r, AX.breed, g, laws, t.gain, { qty: n }); } r.did[code] = this.day; r.stock[g] += y;
      } else if (!this.no.has('release') && this.herd(r, g) === 0) this.letGo(r, g, n);
    }
    if (live) { for (let g = 1; g < NG; g++) if (r.stock[g] >= 4 && B.near('sell', g) && this.spare(r, g) >= 1) this.wonder(r, r, g, this.street[g], 5, this.inTown, 'sell'); this.circle(r); }
    if (live && B.any('work')) this.barred(r); if (wd === r.id % 7 || (r.itch > 60 && this.day - r.asked > 1)) this.status(r);
  },
  /** Kept from a day's work by a law, whether sacked, shut out or never taken on: the lost pay rankles. */
  barred(r) {
    const f = r.job >= 0 ? this.F[r.job] : r.firm >= 0 ? this.F[r.firm] : null; if (f ? f.open.some(x => x) : !this.seeking(r)) return; const B = this.book, own = r.firm >= 0, w = f ? f.wage : this.wage, a = B.assess('work', r, 0, 1, w, 5, f ? f.at : this.inTown, 0, 0);
    if (!(a.penalty > 0) || a.main < B.base) return; const k = B.laws[a.main].key, v = 4 * (own ? 6 : w * 2.2 - 0.6); r.wish.set(k, (r.wish.get(k) || 0) + v); r.itch += v;
  },
  /** Turn beasts loose if they eat more than they are worth, or if somebody pays for it, and unless that costs more. */
  letGo(r, g, n) {
    const G = this.G[g], B = this.book, q = G.hunts ? n - 1 : n; if (q < 1) return;
    const plan = () => { const keep = this.V(r, g) - this.feed(g) * 14, w = this.way('release', r, g, q, this.street[g], 0), hold = B.near('hold', g) ? this.holdCost(r, g, n) - this.holdCost(r, g, n - q) : 0; return { gain: (G.food ? -Math.max(G.base, keep) : -keep) * q + net(w.a) + hold, cv: w.cv }; };
    B.bits = 0; const p = plan(); if (p.gain <= 0) return; const bits = B.bits; r.stock[g] -= q; if (G.wild) this.wild[g] += q; this.commit('release', r, g, g, q, this.street[g], r.home, p.cv, 0); const first = this.tally(AX.release, r, g, q);
    const laws = first && bits >> B.base ? this.because(p, p.gain, bits, x => x.gain > 0, plan, x => x.gain, () => ({ act: 'keep', good: this.names[g] })) : []; this.note({ kind: 'release', who: r.id, act: 'release', good: this.names[g], qty: q, laws: laws.length ? laws : undefined });
  },
  /** One private dealing with a friend: sold, swapped or given, if the law makes the pair better off for it. What the friend then does with it is up to the friend. */
  circle(r) {
    const B = this.book; if (this.no.has('circle') || !(B.any('sell') || B.any('swap') || B.any('gift') || B.any('buy')) || !r.friends.length) return;
    const pick = () => {
      let best = null, bv = 0.6; for (let g = 1; g < this.NG; g++) {
        const n = Math.min(8, Math.floor(r.stock[g])); if (n < 1 || !(B.near('sell', g) || B.near('gift', g))) continue; const p = this.G[g].base;
        for (const j of r.friends) { const b = this.R[j]; if (b.jail > 0) continue; for (const verb of TREATS) { const a = B.assess(verb, r, g, n, verb === 'gift' ? 0 : p, 6, r.home, 0, 0); let x = net(a); if (verb === 'sell') { if (b.money < n * p) continue; x += net(B.assess('buy', b, g, n, p, 6, r.home, 0, 0)); } if (x > bv) { bv = x; best = { g, n, p, verb, j, gain: x }; } } }
      } return best; };
    B.bits = 0; const d = pick(); if (!d) return; const bits = B.bits, code = AX.circle * this.NG + d.g; if (!this.can(r, AX.circle, d.g) && !this.idea(r, code, d.gain)) return;
    const b = this.R[d.j]; if (this.tally(AX.circle, r, d.g, d.n)) this.adopt(r, AX.circle, d.g, this.because(d, d.gain, bits, x => x ? x.verb + x.g : '', pick, () => 0, x => x ? { act: x.verb, good: this.names[x.g] } : { act: 'idle', good: null }), d.gain, { other: b.id, did: { act: d.verb, good: this.names[d.g] } });
    r.did[code] = this.day; if (!b.know[code]) { b.know[code] = 2; b.from.set(code, r.id); }              // whoever has been dealt with has seen how it is done
    r.stock[d.g] -= d.n; b.stock[d.g] += d.n; if (d.verb !== 'gift') { r.money += d.n * d.p; b.money -= d.n * d.p; } this.slot = 6; this.commit(d.verb, r, d.g, d.g, d.n, d.verb === 'gift' ? 0 : d.p, r.home, 0, 0); if (d.verb === 'sell') this.commit('buy', b, d.g, d.g, d.n, d.p, r.home, 0, 0); this.slot = 0;
  },
  /** Replay last week's own events, and today's cupboard, as if some registered fact about this person were different. */
  replay(r, as, size, home) {
    const B = this.book; let s = 0; for (const m of [r.ledger, r.old]) for (const e of m.values()) { s += net(B.assess(e.verb, as, e.g, e.qty / e.n, e.price, e.slot, e.place, e.covert, e.noise)) * e.n / (r.old.size ? 1.5 : 1); }
    if (B.any('hold')) for (let g = 0; g < this.NG; g++) if (B.near('hold', g)) s -= this.holdCost(as, g, this.held(r, g), 0, home);
    s += net(B.assess('reside', as, 0, 1, 0, -1, home, 0, 0)); return s + net(B.assess('dwell', as, 0, size, 0, -1, home, 0, 0)) / size - B.owing(as, home);
  },
  /** Once a week, or when something rankles: is my trade, my job, my address or my want of a licence costing me money? */
  status(r) {
    const B = this.book, H = this.H, live = B.active, wf = this.wf(r), mine = r.house >= 0 ? H[r.house] : null, size = mine ? mine.folk.length : 1, wish = k => 0.6 * (r.wish.get(k) || 0); r.asked = this.day;
    const homeCost = (h, n) => (h.owner < 0 || h.owner === r.id ? 0 : h.ask / n) + Math.max(0, n - h.beds) * 2.5 * wf + n / h.beds * 3 * wf, here = mine ? homeCost(mine, size) : 12;      // rent, and elbows
    const opts = () => {
      const now = this.replay(r, r, size, r.home) - here; let best = { k: '', gain: 0 }, bv = now + 3.5; const as = Object.create(r), put = (k, v, val) => { if (!this.no.has(k) && val > bv) { bv = val; best = { k, v, gain: val - now }; } };
      if (live) for (const t of this.trades) if (t !== r.trade) {
        as.trade = t; let v = this.replay(r, as, size, r.home) - here - 1;                              // laws that would no longer touch me, and rewards I see others draw
        for (const l of B.laws) if (l.i >= B.base && !B.asleep(l) && (l.who?.trade || l.exempt?.trade)) { const a = B.covers(l, r, r.home), b = B.covers(l, as, r.home); if (a !== b) { B.bits |= 1 << l.i; if (a) v += wish(l.key); else if (l.effect === 'subsidy') { const s = this.lastPaid.get(l.key); if (s) v += 0.5 * s.sum / s.n; } } }
        put('register', t, v); } as.trade = r.trade;
      for (const l of B.laws) if (l.effect === 'license' && !B.asleep(l) && !r.permits.has(l.key) && (l.limit === undefined || l.issued < l.limit) && r.money > l.amount) { B.bits |= 1 << l.i; as.permits = new Set([...r.permits, l.key]); put('permit', l.i, this.replay(r, as, size, r.home) - here - l.amount / 4 + wish(l.key)); as.permits = r.permits; }
      if (live && B.dole && (r.job >= 0 || r.leisure)) { const f = r.job >= 0 ? this.F[r.job] : null, pay = (f ? f.wage * Math.min(5, f.open.reduce((a, b) => a + b, 0)) : this.wage * 5) * 7 * (0.85 - 0.45 * r.sloth); as.job = r.job >= 0 ? -1 : 0; const v = this.replay(r, as, size, r.home) - here; if (f) put('quit', f.id, v - pay); else put('return', 0, v + pay); as.job = r.job; }
      if (r.firm < 0 || !mine) {
        for (const j of r.friends) { const f = this.R[j]; if (f.house >= 0 && f.house !== r.house && !(this.bond(f, r) < 0.3)) { const h = H[f.house], n = h.folk.length + 1; if (n <= h.beds + 2) put('rehouse', f.house, this.replay(r, r, n, h.at) - homeCost(h, n) - 2); } }
        for (let i = 0; i < 4; i++) { const h = H[(r.id * 7 + this.day * 3 + i * 11) % H.length]; if (h.folk.length || h.burnt || h.owner < 0 || (h.owner !== r.id && (h.shut || h.ask * 1.5 > r.money))) continue; put('rehouse', h.id, this.replay(r, r, 1, h.at) - homeCost(h, 1) - 2); }
      }
      return best;
    };
    B.bits = 0; const o = opts(), bits = B.bits, key = x => x.k + '|' + x.v; let laws = [];
    if (o.k && live && bits >> B.base) laws = this.because(o, o.gain, bits, key, opts, () => 0, x => x.k ? { act: x.k, to: this.tellMove(x) } : { act: 'stay', good: null });
    r.itch = 0; if (this.day % 7 === r.id % 7) r.wish.clear(); if (!o.k) return;
    if (o.k === 'return') { r.leisure = false; return; }
    const a = AX[o.k]; if (laws.length && !this.can(r, a, 0) && !this.idea(r, a * this.NG, o.gain)) return;
    if (o.k === 'register') { r.trade = o.v; r.money -= 1; } else if (o.k === 'permit') this.license(r, B.laws[o.v], r); else if (o.k === 'quit') { this.F[r.job].staff = this.F[r.job].staff.filter(i => i !== r.id); r.job = -1; r.leisure = true; } else { this.moveTo(r, o.v); r.money -= 3; }
    r.wish.clear(); this.tally(a, r, 0, 1); if (laws.length) this.adopt(r, a, 0, laws, o.gain, { to: this.tellMove(o) });
  },
  tellMove(x) { return x.k === 'rehouse' ? 'house ' + x.v : x.k === 'permit' ? this.book.laws[x.v]?.key : x.k === 'quit' ? 'no work' : x.v; },
  license(r, l, payer) { r.permits.add(l.key); l.issued++; payer.money -= l.amount; this.treasury += l.amount; this.sum.tax += l.amount; this.note({ kind: 'licence', who: r.id, law: l.key, paid: l.amount }); },

  // ---- the inspector's call -------------------------------------------------
  /** What is in the house, the purse, or, for things that cannot be carried, the deed box. */
  held(r, g) { const G = this.G[g]; return G.coin ? Math.max(0, r.money) : G.service ? (g === this.service ? r.lets : 0) : r.stock[g]; },
  move(r, g, q) { if (this.G[g].coin) r.money += q; else r.stock[g] += q; },
  unit(g) { return this.G[g].coin ? 1 : this.street[g]; },
  holdCost(r, g, q, mask = 0, home = r.home) { return -net(this.book.assess('hold', r, g, q, this.unit(g), -1, home, 0, 0, r, 0, mask)); },
  /** The hour before: hide it, lend it, borrow one, buy one or call it something else. Each house has its own day, so one thing can go round the town. */
  prepare(r, mask) {
    r.back = null; const B = this.book; if (!B.any('hold')) return;
    for (let g = 0; g < this.NG; g++) {
      const G = this.G[g]; if (!B.near('hold', g) || (G.service && g !== this.service)) continue; const q = this.held(r, g), bulk = G.bulk, marks = B.marks('hold', g), cost = (x, n) => this.holdCost(x, g, n, mask);
      const opts = () => {
        const c0 = cost(r, q), b = { k: '', cost: c0 - 0.4, dq: 0, j: -1 }, put = (k, c, dq, j, o) => { if (!this.no.has(k) && c < b.cost - 1e-9 && (this.all || k === 'buy' || this.can(r, AX[k], g))) { b.k = k; b.cost = c; b.dq = dq; b.j = j; b.o = o; } };
        const out = q > 0 ? [-q, -q / 2, ...marks.filter(m => m < q).map(m => m - q)] : [];                 // all of it, half of it, or just enough
        if (q > 0 && !G.service) {
          for (const l of this.kin[g]) if (l !== g) put('relabel', this.holdCost(r, l, q + this.held(r, l), mask) - this.holdCost(r, l, this.held(r, l), mask) + cost(r, 0) + 1.2 + r.honesty * 2, 0, l);
          for (const d of out) put('hide', cost(r, q + d) + 0.6 + r.honesty * 2.5 + 0.1 * Math.max(0, c0) - 0.05 * bulk * d, d, -1);
        }
        for (const j of r.friends) {                                  // a friend may keep it, or forget to give it back
          const f = this.R[j]; if (f.jail > 0) continue; const hj = this.held(f, g), doubt = 1 - this.bond(r, f), same = f.house === r.house && r.house >= 0;
          for (let d of [...out, 1, 2, ...marks.filter(m => m > q).map(m => m - q), hj]) {
            if (G.service) d = Math.trunc(d); if (!d || (d > 0 && hj < d)) continue; const size = Math.abs(d), a = B.any('lend') ? B.assess('lend', d < 0 ? r : f, g, size, this.unit(g), this.slot, r.home, 1, 0) : null;
            put('lend', cost(r, q + d) + (same ? cost(f, hj - d) - cost(f, hj) : 0) - (a ? net(a) : 0) + 0.4 + size * (0.12 * bulk + 0.04 * G.base * Math.max(0, doubt)), d, j); }
        }
        if (!G.coin && !G.service) for (const o of this.offers) if (o.g === g && o.by !== r && !o.covert) for (const n of [1, 2, 3, ...marks.filter(m => m > q).map(m => Math.ceil(m - q))]) if (o.n >= n && r.money > o.price * n) put('buy', cost(r, q + n) + n * (o.price - 0.8 * this.V(r, g)) / 3, n, -1, o);
        return b; };
      B.bits = 0; let o = opts();
      if (B.active && !(o.k && o.k !== 'buy')) { this.all = true; const d = opts(); this.all = false; if (d.k && d.k !== o.k && d.cost < o.cost - 0.3 && this.idea(r, AX[d.k] * this.NG + g, o.cost - d.cost)) o = opts(); }
      if (!o.k) continue; const bits = B.bits, a = AX[o.k], pays = cost(r, q); if (o.k === 'buy') { const t = this.take(r, o.o, o.dq); if (!t) continue; } B.bits = bits;
      const laws = B.active ? this.because(o, pays - o.cost, bits, x => x.k, opts, () => 0, x => ({ act: x.k || 'keep', good: this.good(g) })) : [];
      const first = o.k === 'buy' || this.tally(a, r, g, Math.abs(o.dq || q)); if (first && laws.length) this.adopt(r, a, g, laws, pays - o.cost, { qty: Math.round(Math.abs(o.dq || q)), way: o.dq > 0 ? 'in' : 'out', other: o.k === 'lend' ? o.j : undefined }); r.did[a * this.NG + g] = this.day;
      if (o.k === 'relabel') (r.tag ||= {})[g] = o.j;
      else if (o.k === 'hide') { this.move(r, g, o.dq); (r.back ||= []).push([g, o.dq, -1]); }
      else if (o.k === 'lend') { const f = this.R[o.j], lender = o.dq < 0 ? r : f, taker = o.dq < 0 ? f : r, n = Math.abs(o.dq), ids = G.service ? this.deeds(lender, taker, n) : null; if (!ids) { this.move(lender, g, -n); this.move(taker, g, n); } this.commit('lend', lender, g, g, n, this.unit(g), r.home, 1, 0); this.warm(r, f, 0.02); (r.back ||= []).push([g, o.dq, o.j, ids]); }
    }
    if (r.back) (this.loans ||= []).push(r);
  },
  /** An hour later everything goes back, except what the borrower has meanwhile eaten, drunk or sold. */
  returnLoans() {
    if (!this.loans) return; const give = (from, to, g, q) => { const x = this.G[g].coin ? Math.min(q, Math.max(0, from.money)) : Math.min(q, from.stock[g]); this.move(from, g, -x); this.move(to, g, x); if (x < q - 0.01) { this.warm(to, from, -0.3); this.note({ kind: 'kept', who: from.id, other: to.id, good: this.good(g), qty: Math.max(1, Math.round(q - x)), did: from.doing }); } };
    for (const r of this.loans) { for (const [g, dq, j, ids] of r.back || []) if (ids) { const to = dq < 0 ? r : this.R[j]; for (const i of ids) this.H[i].owner = to.id; this.countHomes(); } else if (j < 0) this.move(r, g, -dq); else if (dq > 0) give(r, this.R[j], g, dq); else give(this.R[j], r, g, -dq); r.back = null; } this.loans = null;
  },
  inspect(r, mask) {
    const B = this.book; if (B.any('hold')) for (let l = 0; l < this.NG; l++) if (B.near('hold', l)) { let q = 0; for (const g of this.kin[l]) if ((r.tag?.[g] ?? g) === l) q += this.held(r, g); this.commit('hold', r, l, l, q, this.unit(l), r.home, 0, 0, r, 0, mask); } r.tag = null;
    this.commit('reside', r, 0, 0, 1, 0, r.home, 0, 0, r, 0, mask);
  },
  supper() {
    const B = this.book; for (const f of this.F) { const r = this.R[f.purse]; if (this.foodIn(r) < 1) for (const c of f.mine) if (this.G[c.out].food && f.stock[c.out] >= 2) { const q = Math.ceil(1 / this.G[c.out].food); f.stock[c.out] -= q; r.stock[c.out] += q; break; } }   // cooks eat
    for (const r of this.R) {
      if (r.jail > 0) { r.hunger = 0; this.treasury -= this.D.TOWN.gruel; this.sum.gaol += this.D.TOWN.gruel; continue; }
      let g = this.plate(r), from = r;
      if (g < 0) for (const j of [...(r.house >= 0 ? this.H[r.house].folk : []), ...r.friends]) {
        const f = this.R[j], b = this.bond(f, r); if (f === r || f.jail > 0 || b < 0.25 || this.foodIn(f) < 2) continue; const p = this.plate(f); if (B.any('gift') && 5 * b + net(B.assess('gift', f, p, 1, 0, this.slot, f.home, 0, 0)) < 0) continue;
        g = p; from = f; this.tally(AX.share, f, g, 1); this.warm(r, f, 0.05); this.commit('gift', f, g, g, 1, 0, f.home, 0, 0); break; }
      if (g < 0) { const f = this.F.find(f => f.purse === r.id || f.id === r.job); if (f) for (const c of f.mine) if (this.G[c.out].food && f.stock[c.out] >= 1) { g = c.out; f.stock[g]--; from = null; break; } }
      if (g < 0) for (let i = 1; i < this.NG; i++) { const n = this.G[i].food ? Math.max(1, 1 / this.G[i].food) : 0; if (n && !this.G[i].live && this.store[i] >= n) { this.store[i] -= n; g = i; from = null; this.tally(AX.soup, r, i, 1); this.feel(r, 0.6, 'fed by the town'); break; } }      // the town feeds people from what was handed in
      if (g >= 0) { if (from) from.stock[g] = Math.max(0, from.stock[g] - Math.max(1, Math.floor(1 / this.G[g].food))); r.hunger = Math.max(0, r.hunger - 1); r.out *= 0.8; }
      else { r.hunger++; this.tally(AX.hungry, r, 0, 1); this.feel(r, -4 - 1.5 * Math.min(3, r.hunger), 'hunger'); if (r.missed !== this.day) this.miss(r); if (r.money > this.street[this.daily]) for (const f of this.F) if (f.mine[0].out === this.daily) f.unmet[this.daily] += 0.5; }
      if (r.stock[this.fuel] > 0) r.stock[this.fuel] = Math.max(0, r.stock[this.fuel] - 0.4);
    }
  },
  plate(r) {
    let g = -1; for (let i = 1; i < this.NG; i++) if (r.stock[i] >= 1 && this.larder(i) && (g < 0 || this.G[i].shelf < this.G[g].shelf)) g = i;
    if (g < 0) for (let i = 1; i < this.NG; i++) if (this.G[i].food && r.stock[i] >= Math.max(1, 1 / this.G[i].food)) return i; return g;
  },
};
