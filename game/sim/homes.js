// Roofs: who owns them, what they cost, who is put out, who takes them in, when somebody comes to the door, and what happens when one
// catches light. Methods of Town, mixed in by sim/engine.js. sim/cast.js builds the houses.
import { AX, ROUGH, SPOTS } from './data.js';
import { errand, where } from './laws.js';
import { H } from './features.js';

const net = a => a.money + a.push - a.penalty, OUTDOORS = where(SPOTS[ROUGH].quarter, ROUGH);
export default {
  countHomes() { for (const r of this.R) r.lets = 0; for (const h of this.H) if (h.owner >= 0) this.R[h.owner].lets++; },
  /** The place code of a house, and of wherever somebody without one sleeps. */
  doorOf(x) { return where(x.at, 0, x.street || 0); },
  bedOf(r) { return r.house < 0 ? OUTDOORS : this.book.home(r); },
  /** Hand over the deeds of n houses, the lived-in one last. */
  deeds(from, to, n) { const own = this.H.filter(h => h.owner === from.id).sort((a, b) => (a.id === from.house) - (b.id === from.house) || a.id - b.id).slice(0, n); for (const h of own) h.owner = to.id; this.countHomes(); return own.map(h => h.id); },
  /** id -1: out into the street. cost: what the move itself took from the purse. */
  moveTo(r, id, cost = 0) {
    if (r.house >= 0) { const h = this.H[r.house]; h.folk = h.folk.filter(i => i !== r.id); if (!h.folk.length) h.arrears = 0; r.left = r.house; } r.house = id; if (id < 0) return;
    const h = this.H[id]; if (this.rec.on) this.rec.move({ who: r.id, from: r.left, to: id, fromSpot: r.left >= 0 ? this.H[r.left].spot : ROUGH, toSpot: h.spot, cost, already: h.folk }); h.folk.push(r.id); r.home = h.at; r.street = h.street || 0;
  },
  houseDay(h) { return (h.id * 3) % 7; }, houseHour(h) { return 4 + h.id % 5; },
  /** Which laws does an inspector come about, at this house and hour? One ordinary call a week, and a special one for a law that names its own hours or days. */
  errand(x, wd, h) {
    let m = this.houseDay(x) === wd && this.houseHour(x) === h ? this.book.usual.slice() : null; for (const l of this.book.calls) {
      const d = l.days ? l.days[x.id % l.days.length] : this.houseDay(x), u = this.houseHour(x), day = l.from < l.to, s = !l.when || (day ? u >= l.from && u < l.to : u >= l.from || u < l.to) ? u : (l.from + x.id % (day ? l.to - l.from : 12 - l.from + l.to)) % 12; if (d === wd && s === h) errand.add(m ??= errand.none(), l); }
    return m;
  },
  /** Each house has its own day of the week for the poll and the inspector, and one for the rent. A landlord in the lock-up collects when he is out. */
  callAtHomes(h) {
    const wd = this.day % 7; for (const x of this.H) {
      if (x.owner >= 0 && x.rhour === h && (x.rday === wd || x.late)) { x.late = this.R[x.owner].jail > 0; if (!x.late) this.rentDay(x); } const m = this.errand(x, wd, h); if (m) this.callOn(x.folk.map(i => this.R[i]), m);
      if (m && x.folk.length) { const head = this.R[x.folk[0]], a = head.money; this.commit('dwell', head, 0, 0, x.folk.length, 0, this.doorOf(x), 0, 0, head, 0, m); const d = (head.money - a) / x.folk.length; head.money = a; for (const i of x.folk) this.R[i].money += d; }
    }
    if (h === 5) for (const r of this.R) if (r.house < 0 && r.id % 7 === wd) this.callOn([r], this.book.calls.reduce(errand.add, this.book.usual.slice()));
  },
  /** Nobody is asked about the same law twice in a day, even if they have moved house since breakfast. */
  callOn(folk, m) {
    const due = [], each = this.book.shared !== null; for (const r of folk) { if (r.called !== this.day) { r.called = this.day; r.asks = null; } const n = errand.minus(m, r.asks); r.asks = errand.join(r.asks, m); if (errand.any(n)) due.push([r, n]); }
    for (const [r, n] of due) if (!(r.jail > 0)) this.prepare(r, n); for (const [r, n] of due) this.inspect(r, each ? H.call(this, r, n) : n);
  },
  /** Buy the letting licence before anybody is put out for want of it, if four weeks of rents will cover it. */
  letters(lord, x) {
    const B = this.book, g = this.service, near = B.by.let; if (!near) return; const place = this.doorOf(x), rent = () => this.deal(lord, g, x.ask, this.slot, place, {}, 'let', lord, 1).net;
    for (const l of near) if (l.effect === 'license' && !B.asleep(l) && !lord.permits.has(l.key) && (l.limit === undefined || l.issued < l.limit) && lord.money > l.amount && B.covers(l, lord, place)) {
      const now = Math.max(0, rent()), was = lord.permits; lord.permits = new Set([...was, l.key]); const gain = (rent() - now) * lord.lets * 4 - l.amount; lord.permits = was; if (gain <= 0) continue;
      this.license(lord, l, lord); this.tally(AX.permit, lord, 0, 1); this.adopt(lord, AX.permit, 0, [{ law: l.statute, instead: 'stay', gain: Math.round(gain * 10) / 10 }], gain, 'once'); }
  },
  rentDay(x) {
    const L = this.D.LETTING, B = this.book, g = this.service, lord = this.R[x.owner], live = B.active, own = x.folk.includes(x.owner), place = this.doorOf(x), told = this.rec.on; if (x.burnt || (own && x.folk.length === 1)) return;
    const target = x.beds * L.perBed * this.dial.rentPush * (0.9 + 0.1 * x.at); x.ask += (x.folk.length ? 0.3 : 0.15) * (target - x.ask); if (!x.folk.length) x.ask *= this.dial.rentPush > 1.2 ? 1 : 0.95;
    if (live && !own) this.letters(lord, x);
    const keep = L.upkeep * x.beds, now = this.slot, wd = B.wd, pick = (h = now) => { const d = this.deal(lord, g, x.ask, h, place, {}, 'let', lord, 1); return { ...d, shut: d.net < keep }; }, asked = { r: lord, good: g, key: y => y.shut, again: () => pick() }; if (live) this.wonder(lord, lord, g, x.ask, now, place, 'let');
    if (live && B.near('let', g) && ['let', 'swap', 'buy'].some(v => B.timed[v])) {                        // the rent man may come on another day, or at another hour
      let best = { h: now, d: wd, net: pick().net * 1.05 + 0.5 }; for (let d = 0; d < 7; d++) { B.wd = d; for (let h = 4; h <= 8; h++) { const v = pick(h).net; if (v > best.net) best = { h, d, net: v }; } for (const h of [3, 9, 2, 10]) { const v = pick(h).net - 2; if (v > best.net) best = { h, d, net: v }; } } B.wd = wd;
      if ((best.h !== now || best.d !== wd) && best.net >= keep) {
        B.bits = 0; const here = pick(), laws = this.because({ ...asked, act: 'let', per: 'week', choice: here, value: best.net, bits: B.bits, key: y => y.price + '|' + y.net, worth: () => here.net, tell: () => 'let', lapsed: false });
        x.rday = best.d; x.rhour = best.h; if (x.folk.length && !own) x.arrears += x.ask * ((best.d - wd + 7) % 7) / 7;        // the days in between are owed as well
        if (told) this.tellWhy(lord, 'let', g, laws, 'week'); return; }
    }
    B.bits = 0; let d = pick(); const bits = B.bits;
    if (x.folk.length) lord.money -= keep; x.shut = d.shut ? 1 : 0;
    if (d.shut) {
      const e = this.evictCost(lord, x); if (x.folk.length && !own && e < x.ask * 2) { const laws = this.because({ ...asked, act: 'vacate', per: 'week', choice: d, value: 0, bits, worth: () => d.net - keep, tell: () => 'let' }); this.tally(AX.vacate, lord, g, 1); if (told) this.tellWhy(lord, 'vacate', g, laws, 'week'); return this.evict(x, lord, 'law', laws[0]?.law); }
      // turning them out would cost too much, so take whatever the law still allows
      const p = Math.min(x.ask, B.assess('let', lord, g, 1, x.ask, now, place, 0, 0).cap); if (own || !x.folk.length || !(p > 0) || B.assess('let', lord, g, 1, p, now, place, 0, 0).illegal) return; d = { verb: 'let', label: g, covert: 0, price: p, net: p };
    }
    if (!x.folk.length || own) return; this.pitch(lord, lord, g, x.ask, now, place, 'let', d);
    const total = d.price + x.arrears, each = total / x.folk.length, form = d.covert ? 'quiet' : d.verb === 'swap' ? 'goods' : d.label !== g ? this.names[d.label] : 'rent'; let got = 0;
    for (const i of x.folk) { const r = this.R[i], p = Math.min(each, Math.max(0, r.money - 2)); r.money -= p; got += p; if (each > 9) this.feel(r, -Math.min(7, (each - 9) * 0.5 + (p > 0.4 * Math.max(20, r.money + p) ? 1.5 : 0)), 'rent', { other: lord.id }); if (H.other !== null) H.other(this, 'let', lord, r); if (told) { this.rec.rent({ home: x.id, landlord: lord.id, payer: i, form, asked: each, paid: p, owed: each - p }); if (p > 0) this.tellSale(lord, r, g, d.label, 1 / x.folk.length, p * x.folk.length, place, d.verb, d.covert); } }
    lord.money += got; this.sum.rent += got; x.arrears = total - got; if (x.arrears < 0.01) x.arrears = 0; this.commit(d.verb, lord, g, d.label, 1, d.price, place, d.covert, 0); if (d.verb !== 'swap') this.commit('buy', this.R[x.folk[0]], g, d.label, 1, d.price, place, d.covert, 0); this.tally(AX.let, lord, g, 1);
    for (const [a, on] of [[AX.relabel, d.label !== g], [AX.covert, d.covert], [AX.swap, d.verb === 'swap']]) if (on) { this.tally(a, lord, g, 1); this.use(lord, a, g); }
    const pays = -this.evictCost(lord, x), soft = x.folk.reduce((a, i) => Math.max(a, this.bond(lord, this.R[i])), 0);
    if (live && pays > 1.2 * d.price + 5 + 40 * Math.max(0, soft)) { const laws = B.statutes.filter(s => s.news && s.laws.some(l => l.effect === 'subsidy' && l.on.verb.includes('evict'))).map(s => ({ law: s.id, instead: 'let', gain: Math.round(pays * 10) / 10 })); if (told) this.tellWhy(lord, 'evict', g, laws, 'once'); return this.evict(x, lord, 'reward', laws[0]?.law); }
    if (x.arrears > 1.2 * x.ask) { if (this.evictCost(lord, x) + soft * 40 < x.arrears) this.evict(x, lord, 'arrears'); else if (live) x.arrears *= 0.9; }
  },
  evictCost(lord, x) { return -net(this.book.assess('evict', lord, this.service, x.folk.length, 0, this.slot, this.doorOf(x), 0, 0)); },
  evict(x, lord, why, law) {
    const folk = x.folk.slice(); this.commit('evict', lord, this.service, this.service, folk.length, 0, this.doorOf(x), 0, 0); x.arrears = 0; this.notes.fate.set(x.id, why);
    for (const i of folk) { const r = this.R[i]; this.moveTo(r, -1); this.warm(r, lord, -0.5, 'eviction'); this.feel(r, -7, 'eviction', { law, other: lord.id }); this.tally(AX.evict, lord, this.service, 1); }
  },
  /** People without a roof: their own spare house, a friend's floor, a cheap room, or the street. */
  lodge() {
    for (const x of this.H) if (x.burnt > 0 && --x.burnt === 0) x.ask = x.beds * this.D.LETTING.perBed;
    for (const r of this.R) {
      if (r.house >= 0) continue; if (r.lets) { const h = this.H.find(h => h.owner === r.id && !h.folk.length && !h.burnt); if (h) { this.moveTo(r, h.id); continue; } }
      let best = -1, bv = 0.2, host = null; for (const [j] of r.ties) { const f = this.R[j], h = f.house >= 0 ? this.H[f.house] : null; if (!h || h.folk.length > h.beds + 1) continue; const v = this.bond(f, r) - 0.15 * Math.max(0, h.folk.length + 1 - h.beds); if (v > bv) { bv = v; best = h.id; host = f; } }
      let room = null; for (const h of this.H) if (!h.folk.length && !h.burnt && !h.shut && h.owner >= 0 && h.ask < r.money * 0.6 && (!room || h.ask < room.ask)) room = h;
      if (best >= 0) { this.moveTo(r, best); this.warm(r, host, 0.15, 'taken in'); this.tally(AX.shelter, host, this.service, 1); } else if (room) this.moveTo(r, room.id); else { r.fatigue = Math.min(16, r.fatigue + 1); this.feel(r, -2, 'no roof'); this.tally(AX.rough, r, 0, 1); }
    }
  },
  /** Fuel in the house and a dry wind start fires; things that hold water stop them from spreading along the street. Only what is really there counts, whatever the inspector saw. */
  blaze() {
    const dry = this.dial.dry, lostGoods = this.Z(), held = (x, k) => { let s = 0; for (let g = 1; g < this.NG; g++) if (this.G[g][k]) for (const i of x.folk) s += this.R[i].stock[g] * this.G[g][k]; return s; };
    for (const x of this.H) {
      if (x.burnt || !x.folk.length || this.rnd() >= dry * 0.006 * (0.4 + Math.min(4, held(x, 'burns') / 4)) || x.stone) continue; const row = this.H.filter(h => h.at === x.at && h.street === x.street), lost = [], line = [x]; x.burnt = 14;
      while (line.length && lost.length < 12) { const h = line.pop(), k = row.indexOf(h), water = held(h, 'douses') + [row[k - 1], row[k + 1]].reduce((s, y) => s + (y ? held(y, 'douses') * 0.5 : 0), 0); lost.push(h); h.burnt = 14; for (const y of [row[k - 1], row[k + 1]]) if (y && !y.burnt && !y.stone && this.rnd() < 0.8 * dry / (1 + water)) { y.burnt = 14; line.push(y); } }
      for (const h of lost) { this.tally(AX.burnt, this.R[Math.max(0, h.owner)], this.service, 1); this.notes.fate.set(h.id, 'fire'); if (h.owner >= 0) this.R[h.owner].money -= Math.min(30, Math.max(0, this.R[h.owner].money)); for (const i of h.folk.slice()) { const r = this.R[i]; for (let g = 1; g < this.NG; g++) { const n = Math.floor(r.stock[g] * 0.3); lostGoods[g] += r.stock[g] - n; r.stock[g] = n; } this.moveTo(r, -1); this.feel(r, -8, 'fire'); } }
      for (const r of this.R) if (r.home === x.at) this.feel(r, -0.4 * lost.length, 'fire');
    }
    if (this.rec.on) lostGoods.forEach((n, g) => { if (n > 0) this.rec.loss({ good: g, n, why: 'fire' }); });
  },
};
