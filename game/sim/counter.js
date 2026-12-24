// The town's counter, where things are handed in for a reward. Methods of Town, mixed in by sim/engine.js. Two rules of a law are kept
// here: "only wild ones" (on.wild: the clerk judges by looking, and some people pass off what they bred at home), and "so many from each"
// (a ration on handing in: the clerk stops taking them, and a friend who has not been yet hands in the rest).
import { AX } from './data.js';

const net = (a) => a.money + a.push - a.penalty;
/** How many bred ones somebody tries to slip in among the wild; and how many friends one can ask in a week. */
const SHAMS = [1, 2, 3, 4, 6, 8, 12], HELPERS = 3;
/** Days the bold keep what they bred when the town stops paying for it, and the coins it must promise them. */
const HOPE = 9, WORTHWHILE = 1;

export default {
  // ---- what is handed in, and where --------------------------------------------------------------------------------
  /**
   * The best lot, and the best door, for handing something in. rest: what a unit not handed in is still worth. wild: how many of them were
   * caught out of doors, if that is not simply what is left after those bred at home. Where the town asks, the others are worth nothing at
   * the counter, unless they are passed off as wild: `sham` of the lot are then. The more there are, the plainer it shows.
   */
  cashIn(r, g, n, slot, rest, wild) {
    const B = this.book, places = B.doors.surrender ?? [this.counter[g]], asked = B.choosy && this.G[g].wild !== undefined;
    const caught = asked ? wild ?? Math.floor(r.stock[g]) - this.tame(r, g) : n; let best = null;
    const at = (lot, place, sham = 0) => {
      const own = asked ? Math.max(0, lot - caught) - sham : 0; B.tame = own;
      const a = B.assess('surrender', r, g, lot, this.street[g], slot, place, 0, 0); B.tame = 0;
      if (a.money + a.push <= 0 || (B.quotas && lot > a.maxQty)) return a;
      const sum = sham ? this.risk(r, g, place, sham, net(a)) : net(a), score = rest === undefined ? sum / lot : sum + 0.9 * (n - lot) * rest;
      if (sum > 0 && (best === null || score > best.score + 1e-9)) best = { g, lot, place, score, sum, each: sum / lot, sham, own };
      return a;
    };
    const liar = asked && caught < n && this.can(r, AX.passoff, g) && !this.no.has('passoff');
    for (const p of places) {
      const a = at(n, p); if (a.touched === 0) continue; const most = Math.floor(a.maxQty); if (n > 1) at(1, p);
      if (a.maxQty >= 1 && a.maxQty < n) at(most, p);
      for (const m of B.marks('surrender', g)) if (m > 1 && m < n) at(Math.floor(m), p);
      if (asked && caught >= 1 && caught < n) at(Math.min(caught, most), p);
      if (liar) for (const k of SHAMS) { const lot = Math.min(n, most, caught + k); if (lot > caught) at(lot, p, lot - caught); }
    }
    return best;
  },
  /** How many of somebody's beasts were bred at home, or bought as such. Those caught out of doors are the first to go. */
  tame(r, g) { return Math.min(r.bred[g], Math.floor(r.stock[g])); },
  /** n of them are about to go from one house to another, those bred at home first. Off a ship, all of them count as bred. */
  passOn(from, to, g, n) {
    if (!this.G[g].live || !to.bred) return; let k = n;
    if (from.bred) { const had = this.tame(from, g); k = Math.min(n, had); from.bred[g] = had - k; }
    to.bred[g] = Math.min(to.bred[g], to.stock[g]) + k;
  },
  /** What one caught out of doors brings at the counter. */
  prize(r, g, n = 4) {
    const B = this.book; B.anytime = true; const s = this.cashIn(r, g, n, 5, undefined, n); B.anytime = false; return s === null ? 0 : s.each;
  },
  /** What one more of them would bring in now: at the counter, on the market, or by a friend's hand, for half. */
  reward(r, g) {
    const B = this.book, w = this.worth(r, g); if (!this.G[g].wild || !B.near('surrender', g)) return w;
    if (B.quota(r, g).n > r.stock[g]) return Math.max(w, this.prize(r, g));
    B.fresh = true; const half = this.prize(r, g) / 2; B.fresh = false; return Math.max(w, half);
  },

  // ---- bred ones, passed off as wild --------------------------------------------------------------------------------
  /** Chance that the clerk sees that some are bred. He looks harder at people who have been caught. */
  shows(r, g, n) { const x = this.G[g].wild.tell * n * (1 + (r.wary || 0)); return x / (1 + x); },
  /** The law that pays only for wild ones at that door. */
  asks(g, place) {
    const B = this.book, l = B.by.surrender.find((x) => x.on.wild && !B.asleep(x) && (!x.goodSet || x.goodSet.has(g)) &&
      (!x.spots || B.within(x, place))); return l ?? null;
  },
  /** What a lot is worth with so many bred ones in it: if it shows, nothing, and a fine. The honest mind the lie as well. */
  risk(r, g, place, sham, sum) {
    const l = this.asks(g, place), p = this.shows(r, g, sham); if (l === null) return 0;
    return (1 - p) * sum - this.book.fear(l.fine, r, p) - 3 * r.honesty;
  },
  /** Would this person do well out of bred ones, if they had thought of it? What the first two would bring. */
  tempts(r, g) {
    const B = this.book, all = this.all; this.all = true; B.anytime = true; const s = this.cashIn(r, g, 2, 5, undefined, 0);
    B.anytime = false; this.all = all; return s === null ? 0 : s.sum;
  },
  /** The bold keep their bred ones for a while when the town stops paying for those. There may be a way. */
  hopes(r, g) {
    if (!this.book.choosy || !this.G[g].wild || !(r.daring > 0.5)) return false; const l = this.asks(g, this.counter[g]);
    return l !== null && this.day - l.since < HOPE && this.tempts(r, g) > WORTHWHILE;
  },
  /** Have they thought of it, now that they sit there with beasts nobody pays for? */
  ponder(r, g) {
    if (!this.book.choosy || !this.G[g].wild || !(r.bred[g] >= 1) || this.can(r, AX.passoff, g)) return;
    const s = this.tempts(r, g); if (s > WORTHWHILE) this.idea(r, AX.passoff * this.NG + g, s * 2);
  },
  /** Over the counter they go. False if the clerk was not taken in: he keeps them, pays nothing, and there is a fine. */
  passOff(r, c) {
    const l = this.asks(c.g, c.place), caught = this.rnd() < this.shows(r, c.g, c.sham), gain = Math.round(c.sum * 10) / 10;
    if (this.tally(AX.passoff, r, c.g, c.sham)) this.adopt(r, AX.passoff, c.g, [{ law: l.statute, instead: 'keep', gain }], gain, 'once');
    r.did[AX.passoff * this.NG + c.g] = this.day; if (this.rec.on) this.tellBreach(r, 'passoff', c.g, l, caught);
    if (caught) this.punish(r, r, c.g, { fine: l.fine, key: l.key }, 'passoff', c.place); return !caught;
  },

  // ---- so many from each, and no more --------------------------------------------------------------------------------
  /** How many this person can get rid of in a week, friends included once they have thought of that. */
  outlet(r, g) {
    const n = this.book.quota(r, g, true).n; return r.know?.[AX.proxy * this.NG + g] ? n * (1 + Math.min(HELPERS, r.friends.length)) : n;
  },
  /** The same for what is left of this week. */
  room(r, g) {
    let n = this.book.quota(r, g).n; if (n === Infinity || !r.know?.[AX.proxy * this.NG + g]) return n;
    for (const j of r.friends) n += Math.max(0, this.book.quota(this.R[j], g).n - this.R[j].stock[g]); return n;
  },
  /** Which friend could hand some in, and what it would bring the two of them, half each: { f, q, p, gain }, or null. */
  helper(r, g, n) {
    const B = this.book, home = B.home(r); let best = null;
    for (const j of r.friends) {
      const f = this.R[j]; if (f.jail > 0) continue; const p = this.prize(f, g, 1) / 2; if (!(p > 0)) continue;
      const q = Math.min(n, Math.floor(B.quota(f, g).n - f.stock[g]), Math.floor(Math.max(0, f.money) / Math.max(0.1, p))); if (q < 1) continue;
      const sides = net(B.assess('sell', r, g, q, p, 6, home, 0, 0)) + net(B.assess('buy', f, g, q, p, 6, home, 0, 0));
      const gain = q * p + sides - 0.4; if (gain > 0.4 && (best === null || gain > best.gain)) best = { f, q, p, gain };
    }
    return best;
  },
  /** The town will take no more from them this week. A friend who has not been yet hands some in, and the two share what it brings. */
  proxy(r) {
    const B = this.book, home = B.home(r);
    for (const g of this.goods) {
      if (!B.near('surrender', g)) continue; const own = B.quota(r, g); if (own.law === null) continue;
      const code = AX.proxy * this.NG + g, knows = this.can(r, AX.proxy, g), spent = own.n < 1 && !knows;
      const shy = B.choosy && this.G[g].wild && !this.can(r, AX.passoff, g) ? this.tame(r, g) : 0;
      const n = spent ? 2 : this.spare(r, g) - Math.floor(own.n) - shy; if (n < 1) continue;
      const best = this.helper(r, g, n); if (best === null || !(knows || this.idea(r, code, best.gain * 4)) || spent) continue;
      const { f, q, p } = best, gain = Math.round(best.gain * 10) / 10;
      if (this.tally(AX.proxy, r, g, q)) this.adopt(r, AX.proxy, g, [{ law: own.law.statute, instead: 'keep', gain }], gain, 'once');
      r.did[code] = this.day; if (!f.know[code]) { f.know[code] = 2; f.from.set(code, r.id); }
      this.passOn(r, f, g, q); r.stock[g] -= q; f.stock[g] += q; r.money += q * p; f.money -= q * p; this.slot = 6;
      if (this.rec.on) { this.tellSale(r, f, g, g, q, p, home, 'sell', 0); this.tellSource(f, g, 'bought', q); }
      this.commit('sell', r, g, g, q, p, home, 0, 0); this.commit('buy', f, g, g, q, p, home, 0, 0); this.slot = 0;
    }
  },
};
