// Firms: what to make, when to open, whom to pay how much, and whether the sign over the door should say something else.
// The law sees the name on the sign (f.paper). The owner (f.purse) decides, pays, and has the sleepless nights.
// Methods of Town, mixed in by sim/engine.js. f.at is the quarter a firm stands in, f.place its place code for the law, f.site its door.
import { AX, clamp } from './data.js';
import { where } from './laws.js';
import { H } from './features.js';

const D3 = {}, DOCKS = [5, 3, 4, 6, 7, 8], net = a => a.money + a.push - a.penalty;
export default {
  /** site: a row of data/sites.js, or nothing in a town without doors. */
  addFirm(k, owner, site = null) {
    const mine = this.recipes.filter(r => r.tool === k.tool), Z = this.Z;
    const f = { id: this.F.length, kind: k, paper: owner, purse: owner, at: k.at, spot: k.spot, site: -1, place: 0, born: 0, staff: [], mine, open: new Uint8Array(12), usual: new Uint8Array(12), stock: Z(), price: Float64Array.from(this.G, g => g.base), dem: Z(), sold: Z(), unmet: Z(),
      paid: Float64Array.from(this.G, g => g.base), soldAt: new Float64Array(12), pot: 14, cap: Math.ceil(k.crew * 1.45), wage: this.wage, retail: false, wants: 0, serve: 14, fee: 0, woe: 0, view: [], need: null, idle: 0 };
    for (let i = 0; i < k.slots; i++) f.open[(k.start + i) % 12] = f.usual[(k.start + i) % 12] = 1;
    mine.forEach((r, i) => { const g = this.G[r.out]; f.retail = f.retail || !!((g.food || g.fun) && r.ins.length) || !!g.food && g.shelf < 9; f.dem[r.out] = i ? 5 : r.q * k.slots * (k.crew + 1) * 0.6; f.stock[r.out] = f.dem[r.out]; });
    Object.assign(f, this.plot(k, site ?? { quarter: k.at })); f.born = f.place; this.F.push(f); this.R[owner].firm = f.id; return f;
  },
  /** What a firm of this kind becomes at that door: quarter, spot, door, and the place the law sees. */
  plot(k, s) { const out = !!this.D.PLACES[s.quarter].outside; return { at: s.quarter, spot: out ? 0 : k.spot, site: s.id ?? -1, place: out ? where(s.quarter) : where(s.quarter, k.spot, s.street || s.spot || 0) }; },
  /** Doors with a sign and nobody behind it: pitches, and ground floors that stand empty. One for each quarter, or for each street if some law can tell streets apart. */
  freePlots(f) {
    const k = f.kind, sites = this.D.SITES, found = new Map(), fine = this.book.laws.some(l => l.spots || l.lets?.some(e => e.spots)) || this.was.some(w => w.book.laws.some(l => l.spots)); if (f.site < 0) return this.D.PLACES.map((p, i) => this.plot(k, { quarter: i })).filter(p => p.place !== f.place);
    const taken = new Set(this.F.map(x => x.site)); for (const s of sites) if (s.sign && (s.trade || s.kind === 'pitch' || s.kind === 'house') && !taken.has(s.id)) { const p = this.plot(k, s), key = fine ? p.place : p.at; if (!found.has(key)) found.set(key, p); } return [...found.values()];
  },
  /** Ask something as if the firm stood there. */
  asIfAt(f, plot, ask) { const { at, place } = f; f.at = plot.at; f.place = plot.place; const v = ask(); f.at = at; f.place = place; return v; },
  /** Profit on one unit of recipe c at that hour, by the best way of selling it that the owner knows. */
  margin(f, c, slot) {
    let cost = 0; for (let j = 0; j < c.ins.length; j++) cost += c.ins[j][1] * f.paid[c.ins[j][0]];
    const who = this.R[f.paper], own = this.R[f.purse], g = c.out, extra = net(this.book.assess('make', who, g, c.q, this.street[g], slot, f.place, 0, 0, own)) / c.q; let v = -1e9;
    if (f.retail || f.stock[g] < 2 * f.dem[g] + 6) v = this.deal(who, g, f.price[g], slot, f.place, D3, 'sell', own).net;            // the town will take that much and no more
    if (!f.retail) v = Math.max(v, this.outlook(f, g)); return v - cost + extra;
  },
  /** The best gangway for n units: which hour, and in loads of what size. */
  gangway(f, g, n, covert) {
    const who = this.R[f.paper], own = this.R[f.purse]; if (covert) return { ...this.load(who, g, n, 1, 11, own, 0.85), slot: 11 }; let b = null;
    for (const h of this.book.timed.export ? DOCKS : [5]) { const x = this.load(who, g, n, 0, h, own); if (!b || x.net > b.net + 1e-9) b = { ...x, slot: h }; } return b;
  },
  /** What a unit will fetch abroad on the best ship day this week. */
  outlook(f, g) {
    const B = this.book; if (!B.near('export', g)) return this.abroad(g) * this.D.TOWN.shipOut; const c = f.view[g]; if (c && c.stamp === this.stamp && c.paper === f.paper) return c.v;
    const n = Math.max(20, Math.floor(f.stock[g])), wd = B.wd, dark = this.can(this.R[f.purse], AX.nightrun, g); let v = -1e9;
    for (const d of B.timed.export ? this.D.TOWN.shipDays : [wd]) { B.wd = d; v = Math.max(v, this.gangway(f, g, n, 0).net, dark ? this.gangway(f, g, n, 1).net : -1e9); } B.wd = wd; f.view[g] = { stamp: this.stamp, paper: f.paper, v }; return v;
  },
  /** What the inspector would make of so much of this on the premises. */
  storeCost(f, g, q) { return -net(this.book.assess('hold', this.R[f.paper], g, q, this.unit(g), -1, f.place, 0, 0, this.R[f.purse], 0, this.book.premises)); },
  /** How much more of it the law lets this shop keep. What a trade needs for its work is no reason to keep less, only a law that bites is. */
  allowed(f, g) {
    const B = this.book; let w = Infinity; if (B.premises === null || !B.near('hold', g) || this.R[f.purse].know[AX.hide * this.NG + g]) return w;
    for (const m of B.marks('hold', g)) if (this.storeCost(f, g, m + 1) - this.storeCost(f, g, m) > 6) w = Math.min(w, m - f.stock[g]); return w;
  },
  want(f, g) { return Math.min(f.retail || this.G[g].food ? 2 * f.dem[g] + 6 - f.stock[g] : 400 - f.stock[g], this.allowed(f, g)); },
  produce(f) {
    let b = null, bv = 0; for (const c of f.mine) { const w = this.want(f, c.out); if (w <= 0) continue; const v = this.margin(f, c, this.slot) * Math.min(w, c.q); if (v > bv) { bv = v; b = c; } } if (!b) return;
    let q = b.q * (this.dial.luck[b.tool] ?? 1); const W = this.G[b.out].wild; if (W) q *= Math.min(1.3, this.wild[b.out] / W.k * 1.5);
    for (const [i, k] of b.ins) q = Math.min(q, f.stock[i] / k); if (q <= 0) return; for (const [i, k] of b.ins) f.stock[i] = Math.max(0, f.stock[i] - q * k); if (W) this.wild[b.out] = Math.max(0, this.wild[b.out] - q);
    f.stock[b.out] += q; if (this.rec.on) { this.tellFood(b.out, 'made', q); this.rec.make({ firm: f.id, good: b.out, n: q, unitCost: b.ins.reduce((c, [i, k]) => c + k * f.paid[i], f.wage / b.q) }); } this.commit('make', this.R[f.paper], b.out, b.out, q, this.street[b.out], f.place, 0, 0, this.R[f.purse]);
  },
  foot(f, h) { return this.free[h] * (f.kind.venue ? this.D.MERRY[h] : 1); },
  topFoot(f) { let m = 1e-6; for (let h = 0; h < 12; h++) m = Math.max(m, this.foot(f, h)); return m; },
  /**
   * Which hours pay, given who is up, what the law makes of noise and sales then, and whether hands and customers may come, or may even be
   * out of doors. each: what every hour is worth, NaN where it was not asked.
   */
  hours(f, paper = f.paper, usualOnly = false) {
    const k = f.kind, B = this.book, top = this.topFoot(f), v = [], pr = f.mine[0], wasPaper = f.paper, each = new Array(12).fill(NaN); f.paper = paper; const who = this.R[paper], own = this.R[f.purse], P = this.D.PLACES[f.at], crew = f.staff.length, watched = B.any('roam');
    for (let h = 0; h < 12; h++) {
      if (usualOnly && !f.usual[h]) continue; let units = f.retail ? f.pot * this.foot(f, h) / top * (P.trade || 1) : pr.q * (crew + 1), dues = 0;
      if (B.any('work') || watched) {
        if (crew) { let on = 0; for (const i of f.staff) if (!this.offDuty(this.R[i], f, h)) { on++; const a = B.assess('work', this.R[i], 0, 1, f.wage, h, f.place, 0, 0); dues += 0.8 * (a.money + a.push); } units *= (1 + on) / (1 + crew); }
        dues += Math.min(0, net(B.assess('work', own, 0, 1, f.wage, h, f.place, 0, 0))) + (watched ? Math.min(0, this.outside(own, h, f.place).net) : 0); }
      if (f.retail && watched) units *= clamp(1 + this.outside(this.anyone, h, f.place).net / 6, 0.1, 1);
      const m = this.margin(f, pr, h), o = B.assess('operate', who, pr.out, 1, 0, h, f.place, 0, k.loud || 0, own);
      v.push({ h, p: each[h] = units * m + dues - 2.5 - this.D.SLEEPY[h] * (2 + crew) * 0.5 + net(o) + (f.open[h] ? 1.5 : 0) });
    }
    f.paper = wasPaper; v.sort((a, b) => b.p - a.p || a.h - b.h); const open = new Uint8Array(12); let sum = 0; for (let i = 0; i < k.slots && i < v.length; i++) if (v[i].p > 0) { open[v[i].h] = 1; sum += v[i].p; } return { open, sum, each };
  },
  crew(n, f, paper = f.paper) { return net(this.book.assess('employ', this.R[paper], 0, n, 0, -1, f.place, 0, 0, this.R[f.purse])); },          // per week

  // ---- each morning, over the accounts ---------------------------------------------------------
  manage(f) {
    const own = this.R[f.purse], B = this.book, live = B.active; let share = 0, us = 0; const top = this.topFoot(f);
    for (let h = 0; h < 12; h++) if (f.open[h]) { share += this.foot(f, h) / top; us += f.soldAt[h]; f.soldAt[h] = 0; } if (share <= 0) f.pot += 0.1 * (14 - f.pot); else if (f.mine.some(c => f.stock[c.out] > 0)) f.pot += 0.25 * (us / share - f.pot); f.pot = Math.max(f.pot, 5);          // a shut shop learns nothing, and hope returns
    let needSlots = 0, mg = 0;
    for (const c of f.mine) {
      const g = c.out, G = this.G[g], out1 = f.stock[g] < 1.5 && f.sold[g] > 0.5; f.dem[g] += 0.3 * (f.sold[g] * (out1 ? 1.35 : 1) + f.unmet[g] - f.dem[g]); if (f.stock[g] < 1 && f.sold[g] + f.unmet[g] > 0) f.price[g] *= 1.04; else if ((share > 0 || !f.retail) && (f.stock[g] > 1.4 * f.dem[g] + 4 || f.sold[g] < 2)) f.price[g] *= 0.96;
      let cost = f.wage / c.q; for (const [i, q] of c.ins) cost += q * f.paid[i]; f.price[g] = clamp(f.price[g], Math.max(cost * 1.15, f.retail ? 0 : this.abroad(g) * this.D.TOWN.shipOut * 1.1), Math.max(G.base * 2.5, cost * 1.3)); const low = this.cheapest(f, g); if (f.price[g] > low * 1.12) f.price[g] = Math.max(cost * 1.15, f.price[g] * 0.93); f.sold[g] = f.unmet[g] = 0;
      const local = f.retail || G.food, m = this.margin(f, c, 5), n = Math.max(0, local || this.outlook(f, g) < cost ? f.dem[g] * 1.6 + (local ? 0 : 3) : 1e3) / (c.q * Math.max(0.3, this.dial.luck[c.tool] ?? 1)); if (m > 0) { needSlots += n; mg = Math.max(mg, m * c.q * (this.dial.luck[c.tool] ?? 1)); }
      if (live) for (const h of [this.firstHour(f), 11]) if (this.wonder(own, this.R[f.paper], g, f.price[g], h, f.place, 'sell')) break;
    }
    this.setWage(f, own, live); this.setHours(f, own, live); this.setCrew(f, own, live, this.usualNeed(f, { needSlots, mg, slots: f.open.reduce((a, b) => a + b, 0) }));
    if (this.day % 7 === f.id % 7) { this.setPaper(f, own, live); this.setPlace(f, own, live); this.commit('employ', this.R[f.paper], 0, 0, f.staff.length, 0, f.place, 0, 0, own); if (B.premises) this.lookOver(f, own, live); }
    this.supplies(f, own); this.toShip(f, own, live);
  },
  /** Nobody sacks the crew because the doors were shut for a day or two: for a week, plans rest on the last day of business. */
  usualNeed(f, today) {
    if (today.slots > 0 && today.needSlots > 0) { f.need = today; f.idle = 0; return today; } f.idle = (f.idle || 0) + 1; return f.need && f.idle < 7 ? f.need : today;
  },
  /** The inspector looks over the premises. What should not be there may have gone for a walk. */
  lookOver(f, own, live) {
    const B = this.book; for (const g of new Set(f.mine.flatMap(c => [c.out, ...c.ins.map(i => i[0])]))) {
      if (!B.near('hold', g)) continue; const q = Math.floor(f.stock[g]), c0 = this.storeCost(f, g, q), pick = () => { let b = { d: 0, c: this.storeCost(f, g, q) - 0.4 }; for (const m of B.marks('hold', g)) if (m < q) { const c = this.storeCost(f, g, m) + 1 + own.honesty * 2.5 + 0.04 * this.G[g].bulk * (q - m); if (c < b.c) b = { d: q - m, c }; } return b; };
      B.bits = 0; const b = pick(), bits = B.bits, code = AX.hide * this.NG + g, wrong = this.notes.wrong; let away = 0;
      if (b.d && (this.can(own, AX.hide, g) || this.idea(own, code, c0 - b.c))) { away = b.d; if (this.tally(AX.hide, own, g, b.d) && live) this.adopt(own, AX.hide, g, this.because({ r: own, act: 'hide', good: g, code, per: 'week', choice: b, value: c0 - b.c, bits, key: x => x.d > 0, again: pick, worth: () => 0, tell: () => 'keep', lapsed: false }), c0 - b.c, 'week'); }
      this.commit('hold', this.R[f.paper], g, g, f.stock[g] - away, this.unit(g), f.place, 0, 0, own, 0, B.premises); if (this.rec.on) this.tellInspect(this.R[f.paper], -1, 'hold', B.premises, [{ good: this.names[g], n: f.stock[g] - away, shownAs: this.names[g] }], wrong); }
  },
  /** The keenest price among rivals who have any to sell. */
  cheapest(f, g) { let p = 1e9; for (const o of this.F) if (o !== f && o.stock[g] >= 2 && o.at === f.at && o.mine.some(c => c.out === g)) p = Math.min(p, o.price[g]); return p; },
  firstHour(f) { for (let h = 0; h < 12; h++) if (f.open[h]) return h; return 5; },
  /**
   * Pay the going rate, or as little as people will stand, or what the law insists on: whichever costs the owner least, conscience included.
   * People look at what they take home, so a grant to workers lets owners pay less, and a tax on wages makes them pay more.
   */
  fairWage(f, own) {
    const B = this.book, w = H.price === null ? this.wage : H.price(this, own, 0, this.wage), first = this.R[f.staff[0] ?? f.paper], a = B.any('work') ? B.assess('work', first, 0, 1, w, this.firstHour(f), f.place, 0, 0) : null, grant = a ? a.money : 0, going = Math.max(w * 0.3, w - 0.8 * grant); let b = null;
    const costs = p => p + (a ? B.assess('work', first, 0, 1, p, this.firstHour(f), f.place, 0, 0, own, 1).penalty : 0) + Math.max(0, going - p) * own.honesty * 1.4;
    for (const p of a ? [going, going * this.dial.bargain, Math.max(a.floor, going), Math.min(a.cap, going)] : [going, going * this.dial.bargain]) { const c = costs(p); if (!b || c < b.c - 1e-9) b = { p, c, home: p + grant }; } b.costs = costs; return b;
  },
  setWage(f, own, live) {
    const B = this.book, w = this.wage, crew = Math.max(1, f.staff.length), slots = Math.max(1, f.open.reduce((a, b) => a + b, 0)), pick = () => this.fairWage(f, own);
    B.bits = 0; const b = pick(), short = b.home < w * 0.8; if (short) { this.sum.short += f.staff.length; for (const i of f.staff) this.feel(this.R[i], -0.9, 'short pay', { other: own.id }); }
    if (Math.abs(b.p - f.wage) > w * 0.08) { const week = slots * 7 * crew, laws = this.because({ r: own, act: short ? 'underpay' : 'work', good: 0, per: 'week', choice: b, value: -b.c * week, bits: B.bits, key: x => Math.round(x.p * 20), again: pick, worth: x => -b.costs(x.p) * week, tell: () => 'pay', lapsed: false }); if (live && laws.length && this.rec.on) this.tellWhy(own, short ? 'underpay' : 'pay', 0, laws, 'week'); }
    if (short) this.tally(AX.underpay, own, 0, 1); f.wage = b.p;
  },
  setHours(f, own, live) {
    if (this.no.has('shift')) return; const B = this.book, same = (a, b) => a.every((x, i) => x === b[i]); B.bits = 0; let now = this.hours(f); const bits = B.bits;
    if (live && !this.can(own, AX.shift, 0) && now.open.some((x, i) => x && !f.usual[i])) {        // new hours: natural drift, or somebody's bright idea?
      B.off = -2; const st = this.stamp; this.stamp = ++this.serial; const free = this.hours(f); B.off = -1; this.stamp = st;
      if (!same(free.open, now.open)) { const tame = this.hours(f, f.paper, true); if (!this.idea(own, AX.shift * this.NG, now.sum - tame.sum)) now = tame; }
    }
    if (!live) f.usual = now.open.slice(); if (same(now.open, f.open)) return;
    // what the other hours are worth today, the bad ones too: that is why somebody shuts early
    let each = null; const worth = x => { each ??= this.hours(f).each; return x.open.reduce((s, on, h) => on ? s + each[h] : s, 0); };
    const laws = this.because({ r: own, act: 'shift', good: 0, code: AX.shift * this.NG, per: 'day', choice: now, value: now.sum, bits, key: y => y.open.join(), again: () => this.hours(f), worth, tell: () => 'open' });
    this.tally(AX.shift, own, 0, 1); f.open = now.open; if (!laws.length) return;
    if (now.open.some((x, i) => x && !f.usual[i])) this.adopt(own, AX.shift, 0, laws, now.sum, 'day'); else if (this.rec.on) this.tellWhy(own, 'shift', 0, laws, 'day');
  },
  setCrew(f, own, live, { needSlots, mg, slots }) {
    const B = this.book, paper = this.R[f.paper], s1 = Math.max(1, slots), needed = slots ? Math.ceil(needSlots / s1) - 1 : 0;
    const keep = i => s1 * ((i <= needed ? mg : 0) - f.wage) + (this.crew(i, f) - this.crew(i - 1, f)) / 7;
    const plan = () => {
      const B = this.book, n = f.staff.length, hm = net(B.assess('hire', paper, 0, 1, 0, -1, f.place, 0, 0, own)), fm = net(B.assess('dismiss', paper, 0, 1, 0, -1, f.place, 0, 0, own)), kn = keep(n), kn1 = keep(n + 1), last = n > 0 ? this.bond(own, this.R[f.staff[n - 1]]) : 0;
      if (n > 0 && kn < -0.5 && -kn * 7 > -fm + 6 + 10 * last) return 'dismiss';
      if (own.money > -60 && n < f.cap && hm + Math.max(3.5 * kn1 + 0.35 * Math.min(0, fm), fm - f.wage * s1) > 0.5) return 'hire'; return ''; };
    f.wants = 0;
    for (let t = 0; t < 2; t++) {
      B.bits = 0; const step = plan(), bits = B.bits; if (step === 'hire') f.wants = 1;
      const ask = (choice, value) => ({ r: own, act: choice, good: 0, code: AX[choice] * this.NG, per: 'week', choice, value, bits, key: x => x, again: plan, worth: () => 0, tell: x => x || 'stay' });
      if (live && t === 0 && !step) {                                // nobody hired, nobody sacked: is that the law's doing?
        const laws = this.because({ ...ask('', 0), lapsed: false }), c = AX.hire * this.NG, w = (this.day / 7) | 0; if (laws.length && own.told[c] !== w) { own.told[c] = w; const v = keep(f.staff.length); for (const l of laws) l.gain = Math.round(Math.abs(v) * 70) / 10; if (this.rec.on) this.tellWhy(own, 'keep', 0, laws, 'week'); } }
      if (!step || this.no.has(step)) return; let who = null;
      if (step === 'dismiss') { who = this.R[f.staff.pop()]; who.job = -1; this.warm(who, own, -0.35, 'dismissed'); this.feel(who, -4, 'lost work', { other: own.id }); }
      else { let bv = -9; for (const c of this.R) if (this.seeking(c)) { const v = this.bond(own, c) + (c.trade === f.kind.trade ? 0.4 : 0) - c.sloth * 0.2 - (B.any('work') && B.assess('work', c, 0, 1, f.wage, this.firstHour(f), f.place, 0, 0).penalty > 0 ? 3 : 0) + ((c.id * 13 + this.day * 7) % 17) * 0.01; if (v > bv) { bv = v; who = c; } } if (!who) return; who.job = f.id; f.staff.push(who.id); this.warm(who, own, 0.15, 'hired'); if (who.trade === this.D.IDLE_TRADE) who.trade = f.kind.trade; }
      this.commit(step, paper, 0, 0, 1, 0, f.place, 0, 0, own); this.tally(AX[step], own, 0, 1); if (H.other !== null) H.other(this, step, own, who);
      // ask with the crew as it was before
      if (step === 'dismiss') f.staff.push(who.id); else f.staff.pop(); const laws = this.because(ask(step, Math.abs(7 * keep(f.staff.length + (step === 'hire' ? 1 : 0))))); if (step === 'dismiss') f.staff.pop(); else f.staff.push(who.id);
      if (this.rec.on) { if (laws.length) this.tellWhy(own, step, 0, laws, 'week'); this.rec.job({ firm: f.id, who: who.id, op: step, why: laws.length ? 'law' : step === 'hire' ? 'work to do' : 'no work to do' }); }
    }
  },
  /** What a limit on each name costs this firm in a week of lost trade, if it traded under so many names. */
  pinch(f, names) {
    const B = this.book, who = this.R[f.paper]; let s = 0; for (const c of f.mine) for (const v of ['sell', 'make']) for (const l of B.list(v, c.out) || []) if (l.effect === 'ration' && !B.asleep(l) && (!l.goodSet || l.goodSet.has(c.out)) && B.covers(l, who, f.place)) { B.bits |= 1 << l.bit; s = Math.max(s, Math.max(0, f.dem[c.out] - names * l.limit / (l.daily ? 1 : 7)) * 7 * 0.4 * f.price[c.out]); } return s;
  },
  /** Whose name should be over the door? One's own, a friend's who happens to qualify, or two names for two half-firms. Or buy the licence. */
  setPaper(f, own, live) {
    if (!live) { if (f.paper !== f.purse) { f.paper = f.purse; f.fee = 0; if (this.rec.on) this.tellFirm(f, 'back', -1); } return; } const B = this.book, m = f.staff.length;
    const worth = p => this.hours(f, p).sum * 7 + this.crew(m, f, p); let base = worth(f.paper);
    for (const l of B.laws) if (l.effect === 'license' && !this.R[f.paper].permits.has(l.key)) {
      B.bits = 0; const p = this.R[f.paper], was = p.permits; p.permits = new Set([...was, l.key]); const gain = worth(f.paper) - base - l.amount / 4; p.permits = was;
      if (gain > 2 && own.money > l.amount && (l.limit === undefined || l.issued < l.limit)) { this.license(p, l, own); this.tally(AX.permit, own, 0, 1); base = worth(f.paper); if (this.rec.on) this.tellWhy(own, 'permit', 0, [{ law: l.statute, instead: 'stay', gain: Math.round(gain * 10) / 10 }], 'week'); }
    }
    // lending a name: scruples cost extra, strangers cost extra, and anybody can see what it is worth
    const plain = worth(f.purse), fee = (c, v) => c.id === f.purse ? 0 : 4 + 12 * c.honesty + (this.bond(c, own) < 0.2 ? 6 : 0) + 0.2 * Math.max(0, v - plain), today = base - (f.paper === f.purse ? 0 : f.fee);
    const pick = () => { let b = { p: f.paper, v: worth(f.paper) - (f.paper === f.purse ? 0 : f.fee) + 8, fee: f.fee }; const ids = [f.purse, ...own.friends]; for (const c of this.R) if (c.permits.size && ids.length < 12 && !ids.includes(c.id)) ids.push(c.id); for (const j of ids) { const c = this.R[j]; if (j === f.paper || (c.firm >= 0 && j !== f.purse && !c.permits.size)) continue; const w = worth(j), k = fee(c, w); if (w - k > b.v) b = { p: j, v: w - k, fee: k }; } return b; };
    if (!this.no.has('front')) {
      const pay = () => { this.R[f.paper].money += f.fee; own.money -= f.fee; if (this.rec.on) { this.rec.income({ who: f.paper, source: 'gift', sum: f.fee }); this.rec.income({ who: own.id, source: 'cost', sum: -f.fee }); } }; B.bits = 0; const b = pick();
      if (b.p !== f.paper) {
        const bits = B.bits, gain = b.v - today, code = AX.front * this.NG; if (b.p === f.purse) { f.paper = b.p; f.fee = 0; if (this.rec.on) this.tellFirm(f, 'back', -1); }
        else if (this.can(own, AX.front, 0) || this.idea(own, code, gain)) { const laws = this.because({ r: own, act: 'front', good: 0, code, per: 'week', choice: b, value: b.v, bits, key: x => x.p, again: pick, worth: x => { const w = worth(x.p); return w - (x.p === f.paper ? base - today : fee(this.R[x.p], w)); }, tell: x => x.p === f.purse ? 'trade under own name' : 'keep the name', lapsed: false }); if (laws.length) { f.paper = b.p; f.fee = Math.round(b.fee); if (this.rec.on) this.tellFirm(f, 'front', -1); pay(); this.tally(AX.front, own, 0, 1); this.adopt(own, AX.front, 0, laws, gain, 'week'); } } }
      else if (f.paper !== f.purse) { pay(); own.did[AX.front * this.NG] = this.day; } }
    if (m < 2 || this.no.has('split')) return; const half = m >> 1, gain = () => this.crew(half, f) + this.crew(m - half, f) - this.crew(m, f) + this.pinch(f, 1) - this.pinch(f, 2); B.bits = 0; const g = gain(); if (g <= 6) return; const bits = B.bits;
    const nominee = this.R.find(c => c.firm < 0 && !c.post && c.id !== f.purse && own.friends.includes(c.id)); if (!nominee || !(this.can(own, AX.split, 0) || this.idea(own, AX.split * this.NG, g))) return;
    const laws = this.because({ r: own, act: 'split', good: 0, code: AX.split * this.NG, per: 'week', choice: g, value: g, bits, key: x => x > 6, again: gain, worth: () => 0, tell: () => 'stay', lapsed: false }), j = nominee.job; if (j >= 0) this.F[j].staff = this.F[j].staff.filter(i => i !== nominee.id); nominee.job = -1;
    const f2 = this.addFirm(f.kind, nominee.id); f2.purse = f.purse; f2.staff = f.staff.splice(0, Math.min(half, f.staff.length)); for (const i of f2.staff) this.R[i].job = f2.id; Object.assign(f2, { at: f.at, spot: f.spot, site: f.site, place: f.place, born: f.born }); f2.open = f.open.slice(); f2.usual = f.usual.slice(); f2.pot = f.pot /= 2; f2.cap = f.cap = Math.ceil(f.cap / 2); f2.wage = f.wage; f2.fee = 5; f.need = null;
    for (let i = 0; i < this.NG; i++) { f2.stock[i] = f.stock[i] /= 2; f2.dem[i] = f.dem[i] /= 2; } this.tally(AX.split, own, 0, 1); if (this.rec.on) this.tellFirm(f2, 'split', f.id); this.adopt(own, AX.split, 0, laws, g, 'week');
  },
  /** Moving costs a small fortune and most of the customers, so it takes a law that really hurts. Whoever moved for a law's sake may move again when it is gone. */
  setPlace(f, own, live) {
    if ((!live && f.place === f.born) || this.no.has('relocate')) return; const B = this.book, cost = this.D.TOWN.moveFirm / 5, n = f.staff.length, slots = f.open.reduce((a, b) => a + b, 0);
    const at = p => this.asIfAt(f, p, () => this.hours(f).sum * 7 + this.crew(n, f) - (this.book.any('work') ? this.fairWage(f, own).c * n * slots * 7 : 0)), plots = this.freePlots(f), stay = { at: f.at, place: f.place, site: f.site };
    const pick = () => { let b = stay, bv = at(stay) + cost; for (const p of plots) { const v = at(p); if (v > bv) { bv = v; b = p; } } return { p: b, v: bv }; };
    B.bits = 0; const here = at(stay), b = pick(); if (b.p === stay || own.money < 40) return; const bits = B.bits, gain = b.v - here, code = AX.relocate * this.NG; if (!(this.can(own, AX.relocate, 0) || this.idea(own, code, gain))) return;
    const laws = this.because({ r: own, act: 'relocate', good: 0, code, per: 'week', choice: b, value: b.v, bits, key: x => x.p.place, again: pick, worth: x => at(x.p), tell: () => 'stay' }); if (!laws.length && f.place === f.born) return;
    const from = this.spotOf(f.place); Object.assign(f, b.p); own.money -= this.D.TOWN.moveFirm; this.tally(AX.relocate, own, 0, 1); if (this.rec.on) { this.tellFirm(f, 'move', from); this.rec.income({ who: own.id, source: 'cost', sum: -this.D.TOWN.moveFirm }); } this.adopt(own, AX.relocate, 0, laws, gain, 'week');
  },
  /** Creditors wait a week. Then the firm goes to whoever has the money and thinks it can be made to pay, or relatives help once more. */
  fail() {
    for (const f of this.F) {
      const own = this.R[f.purse]; f.woe = own.money < -own.owe ? f.woe + 1 : 0; if (!f.woe) continue; if (f.woe < 8) { own.money += 12; continue; } f.woe = 0; let b = null;
      if (this.hours(f).sum > 5) for (const c of this.R) if (c !== own && c.money > 200 && !(c.jail > 0) && !c.post && (!b || c.money > b.money)) b = c; if (!b) { own.money += 120; continue; }
      const price = Math.min(b.money * 0.5, 200); b.money -= price; own.money = Math.max(0, own.money + price); f.purse = f.paper = b.id; f.fee = 0; if (own.firm === f.id) own.firm = this.F.findIndex(x => x.purse === own.id);
      if (b.firm < 0) { if (b.job >= 0) { this.F[b.job].staff = this.F[b.job].staff.filter(i => i !== b.id); b.job = -1; } b.firm = f.id; b.leisure = false; } this.feel(own, -8, 'ruin'); this.tally(AX.ruin, own, 0, 1); if (this.rec.on) this.tellFirm(f, 'ruin', own.id);
    }
  },
  /** Tomorrow's ingredients: from a neighbour, off the ship, or off the ship at night. */
  supplies(f, own) {
    const B = this.book, T = this.D.TOWN, paper = this.R[f.paper]; for (const c of f.mine) for (const [i, q] of c.ins) {
      let need = f.dem[c.out] * 1.8 * q + 5 - f.stock[i]; const n0 = need; let spent = 0; need = Math.min(need, this.allowed(f, i)); if (need <= 0) continue; const land = this.abroad(i) * T.shipIn, near = B.near('import', i); let hour = 5, open = null;
      if (near) for (const h of B.timed.import ? DOCKS : [5]) { const a = B.assess('import', paper, i, need, land, h, this.quay, 0, 0, own); if (open === null || net(a) > net(open)) { open = a; hour = h; } } const legal = land - (near ? net(open) / need : 0);
      for (const s of [...this.F].sort((a, b) => a.price[i] - b.price[i] || a.id - b.id)) {
        if (need <= 0) break; if (s === f || s.stock[i] < 3 || !s.mine.some(m => m.out === i)) continue; const t = Math.min(need, s.stock[i]), who = this.R[s.paper], so = this.R[s.purse], d = this.deal(who, i, s.price[i], 5, s.place, D3, 'sell', so, t), { verb, label, covert, price } = d; if (d.net <= 0 || price > legal * 1.02) continue;
        const buy = verb !== 'swap' && B.any('buy') ? B.assess('buy', paper, label, t, price, 5, s.place, covert, 0, own) : null; if (buy && -net(buy) / t > price) continue;
        s.stock[i] -= t; f.stock[i] += t; s.sold[i] += t; need -= t; spent += t * price; own.money -= t * price; so.money += t * price; this.slot = 5; if (this.rec.on) this.tellSale(so, own, i, label, t, price, s.place, verb, covert); this.commit(verb, who, i, label, t, price, s.place, covert, 0, so); if (buy) this.commit('buy', paper, i, label, t, price, s.place, covert, 0, own); this.slot = 0; for (const [a, on] of [[AX.swap, verb === 'swap'], [AX.relabel, label !== i], [AX.covert, covert]]) if (on) { this.tally(a, so, i, t); this.use(so, a, i); }
      }
      if (need > 0) {
        for (const s of this.F) if (s !== f && s.mine.some(m => m.out === i)) s.unmet[i] += need / 3; let covert = 0, each = legal; const code = AX.nightrun * this.NG + i;
        if (near && open.touched & B.news && this.inPort(11)) { const a = B.assess('import', paper, i, need, land, 11, this.quay, 1, 0, own), dark = land * 1.1 + a.penalty / need; if (dark < legal && (this.can(own, AX.nightrun, i) || this.idea(own, code, (legal - dark) * need))) { covert = 1; each = land * 1.1; if (this.tally(AX.nightrun, own, i, need)) { B.bits = 0; B.assess('import', paper, i, need, land, hour, this.quay, 0, 0, own); const laws = B.statutes.filter(l => l.news && B.bits & (1 << l.bit)).map(l => ({ law: l.id, instead: 'import', gain: Math.round((legal - dark) * need * 10) / 10 })); this.adopt(own, AX.nightrun, i, laws, (legal - dark) * need, 'once'); } } }
        let can = Math.max(0, Math.min(need, (own.money + 150) / each)); if (near && !covert && open.maxQty < can) can = open.maxQty; else if (near && open.illegal && !covert && open.penalty / need > this.G[i].base) continue; if (!(can > 0)) continue;
        f.stock[i] += can; this.imports[i] += can; const pay = covert ? each : land; own.money -= can * pay; spent += can * pay; this.slot = covert ? 11 : hour; if (this.rec.on) this.tellOffShip(own, i, can, pay, covert); this.commit('import', paper, i, i, can, land, this.quay, covert, 0, own); this.slot = 0; need -= can;
      }
      if (n0 - need > 0.01 && spent > 0) f.paid[i] += 0.35 * (spent / (n0 - need) - f.paid[i]);
    }
  },
  /** Surplus goes out with the ship, by the front gangway or the back, whole or in parcels. */
  toShip(f, own, live) {
    if (!this.inPort(5)) return; const B = this.book, NG = this.NG;
    for (const c of f.mine) {
      const g = c.out, G = this.G[g], s = Math.floor(f.stock[g] - (G.food || G.fun ? 2.5 * f.dem[g] + 6 : 6)); if (s <= 0) continue; const paper = this.R[f.paper], near = B.near('export', g); B.bits = 0;
      const pick = () => { const a = this.gangway(f, g, s, 0), b = near && this.can(own, AX.nightrun, g) ? this.gangway(f, g, s, 1) : null; return b && b.net * b.total > Math.max(0, a.net * a.total) ? { cv: 1, ...b } : { cv: 0, ...a }; };
      let d = pick(); if (live && near && !d.cv && !this.can(own, AX.nightrun, g)) { const x = this.gangway(f, g, s, 1), gain = x.net * x.total - Math.max(0, d.net * d.total); if (gain > 0 && this.idea(own, AX.nightrun * NG + g, gain)) d = pick(); }
      if (live && near && !this.can(own, AX.parcel, g)) { this.all = true; const x = pick(); this.all = false; const gain = (x.net - Math.max(0, d.net)) * s; if (x.cv === d.cv && x.lot < d.lot && gain > 1 && this.idea(own, AX.parcel * NG + g, gain)) d = pick(); }
      if (d.net <= 0) continue; const n = Math.min(s, d.total), bits = B.bits, parts = Math.ceil(n / d.lot); f.stock[g] -= n; own.money += n * d.p; this.slot = d.slot; if (this.rec.on) this.tellShipped(own, g, n, d.p, d.cv); for (let left = n; left > 0; left -= d.lot) this.commit('export', paper, g, g, Math.min(left, d.lot), d.p, this.quay, d.cv, 0, own); this.slot = 0;
      const first = this.tally(d.cv ? AX.nightrun : AX.export, own, g, n), act = d.cv ? AX.nightrun : parts > 1 && n === s ? AX.parcel : -1; if (act === AX.parcel) this.tally(act, own, g, parts); if (!first || act < 0 || !live) continue;
      const o = Math.max(0, this.gangway(f, g, s, 0).net); this.adopt(own, act, g, this.because({ r: own, act: d.cv ? 'nightrun' : 'parcel', good: g, code: act * NG + g, per: 'once', choice: d, value: d.net * n, bits, key: x => x.cv + '|' + (x.lot < x.total), again: pick, worth: x => Math.max(0, this.gangway(f, g, s, x.cv).net) * n, tell: x => x.cv ? 'nightrun' : 'export', lapsed: false }), (d.net - (d.cv ? o : 0)) * n, 'once');
    }
  },
};
