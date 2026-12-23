// Deterministic town. No good, trade or place is named in this file (test.mjs checks that),
// and no branch asks which law is in force: people only see what LawBook.assess says an event pays or costs.
// Only + - * / and sqrt are used on floats, so results do not depend on the JS engine's maths library.
import { LawBook } from './laws.mjs';

export const ACTIONS = ['sleep', 'idle', 'work', 'buy', 'sell', 'swap', 'gift', 'lend', 'visit', 'make', 'gather', 'breed', 'release',
  'surrender', 'export', 'steal', 'queue', 'hide', 'relabel', 'covert', 'hoard', 'resell', 'hire', 'fire', 'shift', 'relocate', 'split',
  'register', 'rehouse', 'permit', 'report', 'caught', 'hungry', 'home', 'reopen', 'falseReport', 'empty'];
const AX = Object.fromEntries(ACTIONS.map((a, i) => [a, i]));
const WAGE = 2.5, SHIP_DAYS = [1, 4], AUDIT = 5, SERVE = 12, OUT = 0.55, IN = 1.6;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

export class Town {
  constructor(data, { seed = 1, n = 200, laws = [], without = [], luck = {} } = {}) {
    this.D = data; this.names = Object.keys(data.GOODS); this.G = this.names.map(k => data.GOODS[k]); const NG = this.NG = this.G.length;
    this.s = [seed >>> 0, 0x9e3779b9, 0x243f6a88, 0xb7e15162]; for (let i = 0; i < 16; i++) this.rnd();
    this.no = new Set(without); this.luck = luck; this.book = new LawBook(data);
    this.kin = this.G.map((a, i) => this.G.map((b, j) => j).filter(j => j === i || (a.kin && this.G[j].kin === a.kin)));
    this.recipes = data.RECIPES.map(r => ({ tool: r.tool, out: this.names.indexOf(r.out), q: r.q, home: r.home || 0, ins: Object.entries(r.ins).map(([k, v]) => [this.names.indexOf(k), v]) }));
    for (const c of this.recipes) { c.homeCost = 0; for (const [i, q] of c.ins) c.homeCost += q * this.G[i].base * 1.1; }
    this.staple = this.recipes.reduce((b, r) => b < 0 && this.G[r.out].food && !r.ins.length ? r.out : b, -1);  // cheapest feed
    this.inTown = data.PLACES.findIndex((p, i) => !p.outside && i > 0);
    this.day = 0; this.slot = 0; this.treasury = 2500; this.n = n;
    this.street = Float64Array.from(this.G, g => g.base); this.through = new Float64Array(NG).fill(0.5);
    this.offered = new Float64Array(NG); this.sold = new Float64Array(NG);
    this.wild = Float64Array.from(this.G, g => g.wild ? g.wild.k * 0.7 : 0); this.shipStock = new Float64Array(NG); this.shipPlan = Float64Array.from(this.G, g => g.coin ? 0 : 20);
    this.free = Float64Array.from(data.SLEEPY, s => 1 - 0.95 * s); this.freeNow = new Float64Array(12);
    this.log = []; this.weeks = []; this.count = new Float64Array(ACTIONS.length * NG); this.who = new Float64Array(ACTIONS.length * NG);
    this.seen = new Int16Array(n * ACTIONS.length * NG).fill(-1); this.stamp = 0;
    this.R = []; this.F = [];
    const jobs = [], scale = n / 200;
    for (const k of data.FIRMS) for (let c = 0; c < Math.max(1, Math.round(k.n * scale)); c++) jobs.push(k);
    for (let i = 0; i < n; i++) {
      const r = { id: i, name: data.NAMES[(this.rnd() * data.NAMES.length) | 0] + ' ' + data.SURNAMES[(this.rnd() * data.SURNAMES.length) | 0], home: (this.rnd() * 3) | 0, house: 0, trade: 'labourer', job: -1, firm: -1,
        money: 30 + this.rnd() * 60, stock: new Float64Array(NG), stash: new Float64Array(NG), hunger: 0, fatigue: 3 + this.rnd() * 3, bored: this.rnd() * 6,
        honesty: this.rnd(), daring: this.rnd(), sloth: this.rnd(), owl: (this.rnd() * 4 | 0) === 0 ? 1 : 0, out: 0, fav: -1, ate: 0, worked: 0, prio: 0, guilty: -9, friends: [], stall: null, permits: new Set(), tended: 0,
        v: new Float64Array(NG), vs: new Int32Array(NG).fill(-1), ledger: new Map(), old: new Map(), doing: 'sleep', act: -1 };
      this.R.push(r);
    }
    for (const r of this.R) {
      while (r.friends.length < 4) { const j = (this.rnd() * n) | 0; if (j !== r.id && !r.friends.includes(j)) r.friends.push(j); }
      this.G.forEach((g, i) => { if (g.food) r.stock[i] = i === this.recipes[1].out ? 2 : 0; if (g.live && !g.wild && this.rnd() < 0.18) r.stock[i] = 1 + ((this.rnd() * 3) | 0); if (g.kin === 'vessel' && this.rnd() < 0.25) r.stock[i] = 1; });
    }
    let h = 0; for (let i = 0; i < n;) { const size = 1 + ((this.rnd() * 4) | 0); for (let k = 0; k < size && i < n; k++, i++) this.R[i].house = h; h++; } this.houses = h;
    let p = 0; for (const k of jobs) {
      const f = this.addFirm(k, p); this.R[p].trade = k.trade; p++;
      for (let c = 0; c < k.crew && p < n; c++, p++) { this.R[p].job = f.id; this.R[p].trade = k.trade; f.staff.push(p); }
    }
    this.enact(laws);
  }
  rnd() { const s = this.s; const t = (s[0] + s[1] + s[3]) | 0; s[3] = (s[3] + 1) | 0; s[0] = s[1] ^ (s[1] >>> 9); s[1] = (s[2] + (s[2] << 3)) | 0; s[2] = (s[2] << 21) | (s[2] >>> 11); s[2] = (s[2] + t) | 0; return (t >>> 0) / 4294967296; }
  round(x) { const f = Math.floor(x); return f + (this.rnd() < x - f ? 1 : 0); }
  enact(laws) { this.book.set(laws); this.stamp += 64; }
  addFirm(k, owner) {
    const mine = this.recipes.filter(r => r.tool === k.tool), Z = () => new Float64Array(this.NG);
    const f = { id: this.F.length, kind: k, paper: owner, purse: owner, at: k.at, staff: [], mine, open: new Uint8Array(12), stock: Z(), price: Float64Array.from(this.G, g => g.base), dem: Z(), sold: Z(), unmet: Z(), pot: 14, cap: k.crew * 1.5, paid: Float64Array.from(this.G, g => g.base), soldAt: new Float64Array(12), line: 0, retail: false };
    for (let i = 0; i < k.slots; i++) f.open[(k.start + i) % 12] = 1;
    mine.forEach((r, i) => { const g = this.G[r.out]; f.retail = f.retail || !!((g.food || g.fun) && r.ins.length) || !!g.food && g.shelf < 9; f.dem[r.out] = i ? 5 : r.q * k.slots * (k.crew + 1) * 0.7; f.stock[r.out] = f.dem[r.out]; });
    this.F.push(f); this.R[owner].firm = f.id; return f;
  }

  // ---- bookkeeping -------------------------------------------------------
  tally(a, r, g, q) { const k = a * this.NG + g; this.count[k] += q; const s = r.id * this.count.length + k; const w = (this.day / 7) | 0; if (this.seen[s] !== w) { this.seen[s] = w; this.who[k]++; return true; } return false; }
  note(a, r, g, q, why, extra) { if (this.log.length < 6000) this.log.push({ day: this.day, slot: this.slot, who: r.id, act: ACTIONS[a], good: g < 0 ? null : this.names[g], qty: q, why, ...extra }); }
  /** An event really happens: the law pays, taxes or catches. */
  commit(verb, r, g, label, qty, price, place, covert, noise, payer) {
    const a = this.book.assess(verb, r, label, qty, price, this.slot, place, covert, noise);
    let m = a.money; const p = payer || r;
    if (m > 0) m = Math.min(m, Math.max(0, this.treasury)); p.money += m; this.treasury -= m;
    if (a.illegal) { const pr = a.p, fine = a.fine; r.guilty = this.day; if (this.rnd() < pr) { p.money -= fine; this.treasury += fine; this.tally(AX.caught, r, Math.max(0, g), 1); } }
    this.book.use(verb, r, label, qty, this.slot, place);
    if (this.book.laws.length) { const k = verb + label + '|' + this.slot; const e = r.ledger.get(k); if (e) { e.qty += qty; e.n++; } else if (r.ledger.size < 40) r.ledger.set(k, { verb, g: label, slot: this.slot, place, qty, price, covert, noise, n: 1 }); }
    return m;
  }
  /** Run a pure decision; if it is a new thing for this person, ask which law made the difference. */
  why(r, choice, key, fn) {
    const w = []; const L = this.book.laws; if (!L.length) return w;
    for (const l of L) { if (l.i < this.base) continue; this.book.off = l.i; this.stamp += 1; const c = fn(); if (key(c) !== key(choice)) w.push(l.id ?? l.i); this.stamp -= 1; this.book.off = -1; r.vs.fill(-1); }
    return w;
  }

  // ---- what things are worth ---------------------------------------------
  /** Best way to describe one sale: which name, sold or swapped, openly or not, at what price. */
  deal(who, g, ask, slot, place, best) {
    best.net = -1e9; const B = this.book;
    if (!B.any('sell') && !B.any('swap')) { best.net = ask; best.label = g; best.verb = 'sell'; best.covert = 0; best.price = ask; return best; }
    const relabel = !this.no.has('relabel');
    for (const label of this.kin[g]) if (label === g || relabel) for (let sw = 0; sw < 2; sw++) for (let cv = 0; cv < 2; cv++) {
      if ((sw && this.no.has('swap')) || (cv && this.no.has('covert'))) continue;
      const verb = sw ? 'swap' : 'sell', keep = (label === g ? 1 : 0.92) * (sw ? 0.82 : 1) * (cv ? 0.65 : 1);
      let a = B.assess(verb, who, label, 1, ask, slot, place, cv, 0); const cap = a.cap, floor = a.floor;
      for (let t = 0; t < 2; t++) {
        let p = ask; if (t) { p = Math.max(Math.min(ask, cap), floor); if (p === ask) break; a = B.assess(verb, who, label, 1, p, slot, place, cv, 0); }
        const sells = p > ask * 1.02 ? ask / p * 0.8 : 1;                    // forced above what buyers want to pay
        const net = (p * keep + a.money) * sells - a.penalty / 3;
        if (net > best.net + 1e-9) { best.net = net; best.label = label; best.verb = verb; best.covert = cv; best.price = p; }
      }
    }
    return best;
  }
  /** Pence a spare unit is worth to this person today, by its best use. */
  V(r, g) {
    if (r.vs[g] === this.stamp) return r.v[g];
    const G = this.G[g]; let v = 0;
    const d = this.deal(r, g, this.street[g], 5, this.inTown, D1); v = d.net * this.through[g] * 0.85;
    if (!this.no.has('surrender')) { const s = this.book.assess('surrender', r, g, 1, 0, 5, this.inTown, 0, 0); if (s.money > 0) v = Math.max(v, s.money - s.penalty / 3); }
    const e = this.book.assess('export', r, g, 1, G.base * OUT, 5, 0, 0, 0); v = Math.max(v, (G.base * OUT + e.money - e.penalty / 3) * 0.8);
    if (G.coin) v = 1;
    r.v[g] = v = Math.max(0, v); r.vs[g] = this.stamp; return v;
  }
  feed(g) { return this.G[g].live.feed * this.G[this.staple].base; }
  /** Breeding stock worth keeping: grow while the marginal beast earns more than its feed. */
  herd(r, g) {
    const L = this.G[g].live; if (!L || this.no.has('breed')) return 0;
    const v = this.V(r, g); if (v <= 0) return 0;
    const b = this.book.assess('breed', r, g, 1, 0, 5, r.home, 1, 0);
    const n = L.room / 2 * (1 - ((this.feed(g) + b.penalty / 7 - b.money) / v + 0.03) / L.grow); return n >= 2 ? Math.floor(n) : 0;
  }
  worth(r, g) {               // value of getting one more, counting its future young
    const v = this.V(r, g), L = this.G[g].live; if (!L) return v;
    const h = this.herd(r, g), n = r.stock[g]; if (n >= h || h < 2) return v;
    return v + 7 * 0.4 * Math.max(0, L.grow * (1 - h / L.room) * v - this.feed(g));
  }
  foodIn(r) { let s = 0; for (let g = 0; g < this.NG; g++) { const G = this.G[g]; if (G.food && !G.live && G.shelf < 60) s += r.stock[g] * G.food; } return s; }
  wf(r) { return clamp(Math.sqrt(Math.max(0, r.money) / 60), 0.4, 2.2); }
  spare(r, g) {
    if (r.stock[g] < 1) return 0; const G = this.G[g]; if (G.coin) return 0; let keep = 0;
    if (G.food && !G.live && G.shelf < 60) keep = 2; if (G.live) keep = Math.max(this.herd(r, g), G.hunts ? 1 : 0); if (G.kin === 'fuel') keep = 1; if (G.kin === 'vessel') keep = 1;
    return Math.max(0, Math.floor(r.stock[g] - keep));
  }

  // ---- the two-hour choice -------------------------------------------------
  choose(r, h) {
    let best = { a: AX.idle, g: 0, x: null, gain: 0.3 + r.sloth * 0.5 };
    const put = (a, g, gain, x) => { if (gain > best.gain && !this.no.has(ACTIONS[a])) best = { a, g, x, gain }; };
    const D = this.D, wf = this.wf(r), B = this.book, sleepy = D.SLEEPY[(h - r.owl + 12) % 12];
    put(AX.sleep, 0, r.fatigue * sleepy * 0.75);
    const tired = Math.max(0, r.fatigue - 8) * 0.4 + sleepy * 1.2;
    const f = r.job >= 0 ? this.F[r.job] : r.firm >= 0 ? this.F[r.firm] : null;
    if (f && f.open[h] && r.worked < 5) { const own = r.firm === f.id; const a = B.assess('work', r, 0, 1, f.wage, h, f.at, 0, 0); put(AX.work, 0, (own ? 5 : f.wage * 1.5) + a.money - a.penalty - 0.6 * r.sloth - tired * 0.5, f); }
    // shopping: need, fear of empty shelves, and anything worth more than its price
    const have = this.foodIn(r), wn = have < 1 ? Math.max(1.2, wf) : wf, goal = 2 + (this.no.has('hoard') ? 0 : 5 * r.out), O = this.offers;
    let buyGain = 0, food = null, spec = null, specG = 0;
    for (let i = 0; i < O.length; i++) {
      const o = O[i]; if (o.n <= 0 || o.by === r) continue; const G = this.G[o.g];
      if ((o.f && o.f.kind.venue) || o.price > r.money) continue;
      if (G.food && !G.live && G.shelf < 60 && have < goal) { const val = (G.food * 7 + (G.fun || 0) * 5) * wn - o.price - (this.D.PLACES[o.at].walk || 0); if (!food || val > food.val) food = { o, val }; }
      if (!this.no.has('resell') && r.stock[o.g] < 14) {
        const m = this.worth(r, o.g) - o.price - 0.3 - (this.D.PLACES[o.at].walk || 0) * 0.3; if (m > 0) { const b = B.assess('buy', r, o.label, 1, o.price, h, o.at, 0, 0); const q = Math.min(8, o.n, Math.floor(r.money * 0.5 / o.price), b.maxQty), g = (m + b.money - b.penalty) * q; if (q >= 1 && g > specG) { specG = g; spec = { o, q }; } }
      }
    }
    if (food && food.val > 0) buyGain += Math.min(goal - have, 3) * food.val * (have < 1 ? 1 : 0.45);
    const wantFuel = r.stock[this.fuel] < 1; buyGain += specG;
    if (buyGain > 0) put(AX.buy, spec ? spec.o.g : food.o.g, buyGain - 0.5 - tired, { food: food && food.val > 0, goal, spec, wantFuel });
    // stand outside before opening
    if (r.out > 0.25 && have < 1.5 && r.money > 4 && this.F.some(q => q.open[(h + 1) % 12] && !q.open[h] && q.retail && !q.kind.venue)) put(AX.queue, 0, 7 * r.out * wf - tired);
    for (const v of this.F) if (v.kind.venue && v.open[h] && v.stock[v.pour] > 2) { put(AX.visit, v.pour, r.bored * 0.95 * D.MERRY[h] * wf - v.price[v.pour] * 2 - tired * 0.6 - (v.at === r.home ? 0 : 0.3) - (this.D.PLACES[v.at].walk || 0) + ((r.id + v.id) % 3) * 0.4, v); }
    const diy = this.street[this.recipes[1].out] * (1 + 2 * r.out);     // food you find is food you need not buy
    for (let g = 0; g < this.NG; g++) {
      const G = this.G[g]; if (!G.wild || h < 2 || h > 10) continue; const y = G.wild.take * this.wild[g] / G.wild.k; if (y < 0.05) continue;
      const w = Math.max(G.food && have < 2 ? diy : 0, this.worth(r, g)), a = B.assess('gather', r, g, y, 0, h, 0, 0, 0); put(AX.gather, g, y * w * (r.stock[g] > 20 ? 0.1 : 1) + a.money - a.penalty - 1 - r.sloth - tired, y);
    }
    if (h >= 3 && h <= 9) {
      let s = 0, sg = 0, sb = 0, u = 0, ug = 0, ub = 0, e = 0, eg = 0, eb = 0; const ship = this.day % 7 === 1 || this.day % 7 === 4;
      for (let g = 0; g < this.NG; g++) {
        const n = this.spare(r, g); if (n < 1) continue; const m = Math.min(n, 12);
        const d = this.deal(r, g, this.street[g], h, this.inTown, D2), dv = d.net * this.through[g] * m; if (d.net > 0) { s += dv; if (dv > sb) { sb = dv; sg = g; } }
        const a = B.assess('surrender', r, g, 1, 0, h, this.inTown, 0, 0), av = (a.money - a.penalty / 3) * n; if (a.money > 0 && av > 0) { u += av; if (av > ub) { ub = av; ug = g; } }
        if (ship) { const x = B.assess('export', r, g, 1, this.G[g].base * OUT, h, 0, 0, 0), xv = (this.G[g].base * OUT + x.money - x.penalty / 3) * n; if (xv > 0) { e += xv; if (xv > eb) { eb = xv; eg = g; } } }
      }
      put(AX.sell, sg, s - 1 - tired); put(AX.surrender, ug, u - 0.6 - tired); put(AX.export, eg, e - 0.8 - tired);
    }
    for (const c of this.recipes) if (c.home) {
      if (r.money < 10 && c.ins.length) continue; const cost = c.homeCost;
      const G = this.G[c.out], w = Math.max(G.food && have < 2 ? diy : G.fun ? Math.min(r.bored * 0.3, 2) : 0, this.V(r, c.out)), a = B.assess('make', r, c.out, c.home, 0, h, r.home, 1, 0);
      put(AX.make, c.out, (r.stock[c.out] > 12 ? 0 : c.home * (w - cost)) + a.money - a.penalty - 1.2 - r.sloth - tired, c);
    }
    for (let g = 0; g < this.NG; g++) if (this.G[g].fun && !this.G[g].food && r.stock[g] >= 2) put(AX.home, g, r.bored * 0.5 * D.MERRY[h] - tired * 0.6);
    if (r.honesty < 0.07 && h !== 6) { const t = this.F[(r.id * 7 + this.day) % this.F.length], g = t.mine[0].out; if (t.stock[g] > 8) { const w = this.V(r, g), a = B.assess('steal', r, g, 1, 0, h, t.at, 1, 0); put(AX.steal, g, 3 * Math.max(have < 1 && this.G[g].food ? 7 : 0, w) - a.penalty - 1.5 - r.honesty * 12 - tired, t); } }
    return best;
  }
  take(r, o, q) {
    if (o.f && o.f.stock[o.g] < o.n) o.n = Math.floor(o.f.stock[o.g]);
    q = Math.min(q, o.n, Math.floor(r.money / Math.max(0.05, o.price))); const b = this.book.assess('buy', r, o.label, 1, o.price, this.slot, o.at, 0, 0); q = Math.min(q, b.maxQty); if (q < 1) return 0;
    o.served++; r.money -= q * o.price; r.stock[o.g] += q; o.sell(q, r); this.commit('buy', r, o.g, o.label, q, o.price, o.at, 0, 0); this.tally(AX.buy, r, o.g, q);
    if (o.label !== o.g) this.tally(AX.relabel, o.who, o.g, q); if (o.verb === 'swap') this.tally(AX.swap, o.who, o.g, q); if (o.covert) this.tally(AX.covert, o.who, o.g, q); return q;
  }
  /** Came for food, found none: sellers hear about it, and so does the street. */
  miss(r) {
    r.missed = this.day; const w = r.fav >= 0 ? r.fav : this.recipes[1].out, m = this.F.filter(f => f.mine.some(c => c.out === w)); if (!m.length || m.some(f => f.stock[w] >= 1)) return; r.out = Math.min(1, r.out + 0.2); for (const f of m) f.unmet[w] += 1.5 / m.length; this.lack[w]++; this.tally(AX.empty, r, w, 1);
  }
  act(r, h) {
    if (r.stall) this.closeStall(r);
    if (h >= 4 && h <= 8 && r.missed !== this.day && this.foodIn(r) < 2) this.miss(r);
    const c = this.choose(r, h), g = c.g, a = c.a, x = c.x; let q = 1;
    if (this.book.laws.length > this.base && a > 2 && a !== AX.visit && this.seen[r.id * this.count.length + a * this.NG + g] !== ((this.day / 7) | 0)) {
      const w = this.why(r, c, y => y.a * 100 + y.g, () => this.choose(r, h)); if (w.length) this.note(a, r, g, 1, w, { gain: Math.round(c.gain * 10) / 10 });
    }
    r.doing = ACTIONS[a]; r.act = a; if (a !== AX.sleep) { r.fatigue = Math.min(16, r.fatigue + 1); r.bored = Math.min(12, r.bored + 0.8); if (a !== AX.work) this.freeNow[h]++; }
    switch (a) {
      case AX.sleep: r.fatigue = Math.max(0, r.fatigue - (this.noisy[r.home] ? 1.4 : 2)); if (this.noisy[r.home]) this.woken++; break;
      case AX.work: { r.worked++; const f = x, own = r.firm === f.id; if (!own) { const p = this.R[f.purse]; p.money -= f.wage; r.money += f.wage; this.commit('work', r, 0, 0, 1, f.wage, f.at, 0, 0, p); } this.produce(f); break; }
      case AX.buy: {
        if (x.food) { let need = Math.ceil(x.goal - this.foodIn(r)), got = 0, line = -1; while (need > 0) { let b = null, bv = 0; for (const o of this.offers) { const G = this.G[o.g]; if (!G.food || G.live || G.shelf >= 60 || o.by === r || o.n < 1 || (o.f && o.f.kind.venue) || o.price > r.money) continue; if (o.f && o.served >= SERVE) { line = o.g; continue; } const v = (G.food * 7 + (G.fun || 0) * 5) * (this.foodIn(r) < 1 ? Math.max(1.2, this.wf(r)) : this.wf(r)) * (got + this.foodIn(r) < 2 ? 1 : r.out) - o.price - (this.D.PLACES[o.at].walk || 0); if (v > bv && !(o.dead === r.id)) { bv = v; b = o; } } if (!b) break; const t = this.take(r, b, Math.min(need, 3)); if (!t) { b.dead = r.id; continue; } r.fav = b.g; got += t; need -= t; } if (!got && line >= 0) { this.tally(AX.queue, r, line, 1); r.prio = 2; } if (got > 3) this.tally(AX.hoard, r, r.fav, got); }
        if (x.spec) { const t = this.take(r, x.spec.o, x.spec.q); if (t) this.tally(AX.resell, r, x.spec.o.g, t); }
        if (x.wantFuel) for (const o of this.offers) if (o.g === this.fuel && o.by !== r && o.n >= 1) { this.take(r, o, 3); break; }
        break; }
      case AX.queue: r.prio = 2; break;
      case AX.visit: { const f = x, o = this.offers.find(o => o.f === f && o.g === f.pour); if (o) { q = this.take(r, o, 2); r.stock[g] -= q; r.bored = Math.max(0, r.bored - 3 * q); } break; }
      case AX.home: r.stock[g] -= 2; r.bored = Math.max(0, r.bored - 4); break;
      case AX.gather: q = Math.min(this.round(x), Math.floor(this.wild[g])); r.stock[g] += q; this.wild[g] -= q; this.commit('gather', r, g, g, q, 0, 0, 0, 0); break;
      case AX.make: { q = x.home; r.money -= q * x.homeCost; r.stock[g] += q; this.commit('make', r, g, g, q, 0, r.home, 1, 0); break; }
      case AX.sell: this.openStall(r, h); break;
      case AX.surrender: q = 0; for (let i = 0; i < this.NG; i++) { const s = this.spare(r, i); if (s < 1 || !(this.book.assess('surrender', r, i, 1, 0, h, this.inTown, 0, 0).money > 0)) continue; r.stock[i] -= s; this.commit('surrender', r, i, i, s, 0, this.inTown, 0, 0); if (i === g) q = s; else this.tally(a, r, i, s); } break;
      case AX.export: q = 0; for (let i = 0; i < this.NG; i++) { const s = this.spare(r, i); if (s < 1) continue; r.stock[i] -= s; r.money += s * this.G[i].base * OUT; this.commit('export', r, i, i, s, this.G[i].base * OUT, 0, 0, 0); if (i === g) q = s; else this.tally(a, r, i, s); } break;
      case AX.steal: q = Math.min(3, x.stock[g]); x.stock[g] -= q; r.stock[g] += q; this.commit('steal', r, g, g, 1, 0, x.at, 1, 0); break;
    }
    if (a !== AX.buy) this.tally(a, r, g, q);
  }
  openStall(r, h) {
    r.stall = []; const T = this;
    for (let g = 0; g < this.NG; g++) { const n = Math.min(12, this.spare(r, g)); if (n < 1) continue; const d = this.deal(r, g, this.street[g], h, this.inTown, D2); if (d.net <= 0) continue;
      const o = { g, label: d.label, verb: d.verb, covert: d.covert, price: d.price, at: this.inTown, by: r, who: r, n, n0: n, f: null, dead: -1, served: 0, sell(q) { this.n -= q; r.stock[g] -= q; r.money += q * this.price; T.commit(this.verb, r, g, this.label, q, this.price, this.at, this.covert, 0); } };
      r.stall.push(o); this.offers.push(o); }
  }
  closeStall(r) { for (const o of r.stall) { this.offered[o.g] += o.n0; this.sold[o.g] += o.n0 - o.n; o.n = 0; } r.stall = null; }

  // ---- firms ------------------------------------------------------------
  margin(f, c, slot) { let cost = 0; for (let j = 0; j < c.ins.length; j++) cost += c.ins[j][1] * f.paid[c.ins[j][0]]; const G = this.G[c.out], who = this.R[f.paper]; let v = this.deal(who, c.out, f.price[c.out], slot, f.at, D3).net; const m = this.book.assess('make', who, c.out, 1, 0, slot, f.at, 0, 0); const mv = m.money - m.penalty / 6; if (!f.retail) { const x = this.book.assess('export', who, c.out, 1, G.base * OUT, slot, 0, 0, 0); v = Math.max(v, G.base * OUT + x.money - x.penalty / 6); } return v - cost + mv; }
  want(f, g) { return f.retail || this.G[g].food ? 1.7 * f.dem[g] + 5 - f.stock[g] : 400 - f.stock[g]; }
  produce(f) {
    let b = null, bv = 0; for (const c of f.mine) { const w = this.want(f, c.out); if (w <= 0) continue; const v = this.margin(f, c, this.slot) * Math.min(w, c.q); if (v > bv) { bv = v; b = c; } } if (!b) return;
    let q = b.q * (this.luck[b.tool] ?? 1); const W = this.G[b.out].wild; if (W) { q *= this.wild[b.out] / W.k * 1.3; }
    for (const [i, k] of b.ins) q = Math.min(q, f.stock[i] / k); if (q <= 0) return; for (const [i, k] of b.ins) f.stock[i] -= q * k; if (W) this.wild[b.out] = Math.max(0, this.wild[b.out] - q);
    f.stock[b.out] += q; f.made = (f.made || 0) + q; this.commit('make', this.R[f.paper], b.out, b.out, q, 0, f.at, 0, 0, this.R[f.purse]);
  }
  /** Which blocks pay, given how many people are up and what the law does to noise and sales then. */
  hours(f, at) {
    const k = f.kind, who = this.R[f.paper], foot = h => this.foot(f, h), top = this.topFoot(f), v = [], pr = f.mine[0];
    for (let h = 0; h < 12; h++) {
      const units = f.retail ? f.pot * foot(h) / top * (this.D.PLACES[at].outside ? 0.6 : 1) : pr.q * (f.staff.length + 1);
      const keep = f.at; f.at = at; const m = this.margin(f, pr, h); f.at = keep;
      const o = this.book.assess('operate', who, pr.out, 1, 0, h, at, 0, k.loud || 0);
      v.push({ h, p: units * m - WAGE - this.D.SLEEPY[h] * (2 + f.staff.length) * 0.5 + o.money - o.penalty + (f.open[h] && at === f.at ? 1.5 : 0) });
    }
    v.sort((a, b) => b.p - a.p || a.h - b.h); const open = new Uint8Array(12); let sum = 0; for (let i = 0; i < k.slots; i++) if (v[i].p > 0) { open[v[i].h] = 1; sum += v[i].p; } return { open, sum };
  }
  foot(f, h) { return this.free[h] * (f.kind.venue ? this.D.MERRY[h] : 1); }
  topFoot(f) { let m = 1e-6; for (let h = 0; h < 12; h++) m = Math.max(m, this.foot(f, h)); return m; }
  crew(n, f) { const a = this.book.assess('employ', this.R[f.paper], 0, n, 0, -1, f.at, 0, 0); return a.money - a.penalty; }  // weekly
  manage(f) {
    const own = this.R[f.purse], paper = this.R[f.paper], k = f.kind, laws = this.book.laws.length > this.base;
    let share = 0, us = 0; const top = this.topFoot(f); for (let h = 0; h < 12; h++) if (f.open[h]) { share += this.foot(f, h) / top; us += f.soldAt[h]; f.soldAt[h] = 0; } if (share > 0 && f.stock.some(x => x > 0)) f.pot += 0.25 * (us / share - f.pot); f.pot = Math.max(f.pot, 5);
    let needSlots = 0, mg = 0;
    for (const c of f.mine) { const g = c.out; f.dem[g] += 0.3 * (f.sold[g] + f.unmet[g] - f.dem[g]); if (f.stock[g] < 1 && f.sold[g] + f.unmet[g] > 0) f.price[g] *= 1.04; else if (f.stock[g] > 1.4 * f.dem[g] + 4) f.price[g] *= 0.96; let cost = WAGE / c.q; for (const [i, q] of c.ins) cost += q * f.paid[i]; f.price[g] = clamp(f.price[g], Math.max(cost * 1.25, f.retail ? 0 : this.G[g].base * OUT * 1.15), this.G[g].base * 2.5); f.sold[g] = f.unmet[g] = 0; const m = this.margin(f, c, 5), n = Math.max(0, f.retail || this.G[g].food ? f.dem[g] * 1.5 : 1e3) / c.q; if (m > 0) { needSlots += n; mg = Math.max(mg, m * c.q); } }
    const fl = this.book.assess('work', this.R[f.staff[0] ?? f.paper], 0, 1, WAGE, 5, f.at, 0, 0).floor; f.wage = Math.max(WAGE, fl);
    // hours
    if (!this.no.has('shift')) { const now = this.hours(f, f.at), was = f.open; if (now.open.some((x, i) => x !== was[i])) { const late = laws ? this.why(own, now, y => y.open.join(), () => this.hours(f, f.at)) : []; const s = []; now.open.forEach((x, i) => { if (x) s.push(i * 2); }); if (late.length) this.note(AX.shift, own, -1, 1, late, { firm: k.kind, hours: s }); this.tally(AX.shift, own, 0, 1); for (let i = 0; i < 12; i++) if (now.open[i] && !was[i]) this.tally(AX.reopen, own, i % this.NG, 1); f.open = now.open; } }
    // people
    const slots = Math.max(1, f.open.reduce((a, b) => a + b, 0)), n = f.staff.length, needed = Math.ceil(needSlots / slots) - 1;
    const keep = i => slots * ((i <= needed ? mg : 0) - f.wage) + (this.crew(i, f) - this.crew(i - 1, f)) / 7;
    const plan = () => { const hi = this.book.assess('hire', paper, 0, 1, 0, -1, f.at, 0, 0), hm = hi.money - hi.penalty, fi = this.book.assess('fire', paper, 0, 1, 0, -1, f.at, 0, 0), fm = fi.money - fi.penalty; const kn = keep(n), kn1 = keep(n + 1);
      if (n > 0 && kn < -0.5 && -kn * 7 > -fm) return 'fire'; if (own.money > -60 && n < f.cap && hm + Math.max(Math.min(0, fm) * 0.5, 7 * kn1 * 0.5, fm) - f.wage * slots * (kn1 > 0 ? 0 : 1) > 0.5) return 'hire'; return ''; };
    const step = plan();
    if (step && !this.no.has(step)) {
      let who = null; if (step === 'fire') { const id = f.staff.pop(); who = this.R[id]; who.job = -1; } else { for (let i = 0; i < this.n && !who; i++) { const c = this.R[(f.purse * 13 + this.day * 7 + i) % this.n]; if (c.job < 0 && c.firm < 0) who = c; } if (who) { who.job = f.id; f.staff.push(who.id); } }
      if (who) { this.commit(step, paper, 0, 0, 1, 0, f.at, 0, 0, own); if (this.tally(AX[step], own, 0, 1) && laws) { const st = f.staff.slice(); const w = this.why(own, step, y => y, plan); if (w.length) this.note(AX[step], own, -1, 1, w, { firm: k.kind, other: who.id }); } }
    }
    // two firms on paper
    if (f.staff.length >= 2 && !this.no.has('split')) { const m = f.staff.length, half = m >> 1, gain = () => this.crew(half, f) + this.crew(m - half, f) - this.crew(m, f) > 6; if (gain()) { const nominee = this.R.find(c => c.firm < 0 && c.id !== f.purse && own.friends.includes(c.id)); if (nominee) { const j = nominee.job; if (j >= 0) this.F[j].staff = this.F[j].staff.filter(i => i !== nominee.id); nominee.job = -1; const f2 = this.addFirm(k, nominee.id); f2.purse = f.purse; f2.staff = f.staff.splice(0, Math.min(half, f.staff.length)); for (const i of f2.staff) this.R[i].job = f2.id; f2.at = f.at; f2.open = f.open.slice(); f2.pot = f.pot /= 2; f2.cap = f.cap = Math.ceil(f.cap / 2); for (let g = 0; g < this.NG; g++) { f2.stock[g] = f.stock[g] /= 2; f2.dem[g] = f.dem[g] /= 2; } this.setPour(f2); f2.wage = f.wage; this.tally(AX.split, own, 0, 1); this.note(AX.split, own, -1, 1, this.why(own, true, y => y, gain), { firm: k.kind, other: nominee.id }); } } }
    // place
    if (!this.no.has('relocate') && this.day % 3 === f.id % 3) { const go = () => { let b = f.at, bv = this.hours(f, f.at).sum * 7 + this.crew(n, f) + 100; for (let p = 0; p < this.D.PLACES.length; p++) if (p !== f.at) { const s = f.at; const sum = this.hours(f, p).sum * 7; f.at = p; const e = this.crew(n, f); f.at = s; if (sum + e > bv) { bv = sum + e; b = p; } } return b; }; const p = go(); if (p !== f.at) { const w = laws ? this.why(own, p, y => y, go) : []; if (w.length) { f.at = p; own.money -= 60; this.tally(AX.relocate, own, 0, 1); this.note(AX.relocate, own, -1, 1, w, { firm: k.kind, to: this.D.PLACES[p].name }); } } }
    // inputs for tomorrow, surplus to the ship
    for (const c of f.mine) for (const [i, q] of c.ins) { let need = f.dem[c.out] * 2 * q + 6 - f.stock[i]; const n0 = need; let spent = 0; for (const s of this.F) { if (need <= 0) break; if (s === f || s.stock[i] < 5 || !s.mine.some(m => m.out === i)) continue; const t = Math.min(need, s.stock[i]), who = this.R[s.paper], d = this.deal(who, i, s.price[i], 5, s.at, D3); if (d.net <= 0 || d.price > this.G[i].base * IN) continue; s.stock[i] -= t; f.stock[i] += t; s.sold[i] += t; need -= t; spent += t * d.price; own.money -= t * d.price; this.R[s.purse].money += t * d.price; this.commit(d.verb, who, i, d.label, t, d.price, s.at, d.covert, 0, this.R[s.purse]); if (d.verb === 'swap') this.tally(AX.swap, who, i, t); if (d.label !== i) this.tally(AX.relabel, who, i, t); if (d.covert) this.tally(AX.covert, who, i, t); } if (need > 0) { f.stock[i] += need; spent += need * this.G[i].base * IN; own.money -= need * this.G[i].base * IN; } if (n0 > 0) f.paid[i] += 0.35 * (spent / n0 - f.paid[i]); }
    if (SHIP_DAYS.includes(this.day % 7)) for (const c of f.mine) { const g = c.out, s = Math.floor(f.stock[g] - (this.G[g].food || this.G[g].fun ? 3 * f.dem[g] + 6 : 6)); if (s > 0) { const x = this.book.assess('export', paper, g, s, this.G[g].base * OUT, 5, 0, 0, 0); if (s * this.G[g].base * OUT + x.money - x.penalty > 0) { f.stock[g] -= s; own.money += s * this.G[g].base * OUT; this.commit('export', paper, g, g, s, this.G[g].base * OUT, 0, 0, 0, own); this.tally(AX.export, own, g, s); } } }
    if (own.money < -80) own.money += 60;                                     // the bank of last resort: relatives
  }
  setPour(f) { f.pour = f.mine[0].out; }

  // ---- once a day, per person ----------------------------------------------
  chores(r) {
    const B = this.book, laws = B.laws.length > this.base;
    for (let g = 0; g < this.NG; g++) {
      const G = this.G[g], L = G.live, n = r.stock[g]; if (!L || n <= 0) continue;
      const tend = () => { const y = n >= 2 ? n * L.grow * Math.max(0, 1 - n / L.room) : 0, w = this.V(r, g), b = B.assess('breed', r, g, 1, 0, 3, r.home, 1, 0); return !this.no.has('breed') && y * w + b.money - b.penalty / 7 - 0.6 * n * this.feed(g) - 0.3 - 1.7 * r.sloth > 0; };
      const drop = () => !this.no.has('release') && n > (G.hunts ? 1 : 0) && this.herd(r, g) === 0 && this.V(r, g) < this.feed(g) * 14 && !G.food;
      r.money -= n * this.feed(g) * 0.6;
      if (tend()) { const y = this.round(n * L.grow * Math.max(0, 1 - n / L.room)); r.stock[g] += y; r.money -= 0.4 * n * this.feed(g); this.commit('breed', r, g, g, 1, 0, r.home, 1, 0); if (this.tally(AX.breed, r, g, y) && laws) { const w = this.why(r, true, x => x, tend); if (w.length) this.note(AX.breed, r, g, n, w); } }
      else if (drop()) { const q = G.hunts ? n - 1 : n; r.stock[g] -= q; if (G.wild) this.wild[g] += q; this.commit('release', r, g, g, q, 0, r.home, 1, 0); this.tally(AX.release, r, g, q); this.note(AX.release, r, g, q, []); }
    }
    // private dealings with friends: sell, swap or give, whichever leaves the pair best off
    if (laws && (B.any('sell') || B.any('swap') || B.any('gift') || B.any('buy'))) for (let t = 0, a = r, b = this.R[r.friends[this.day % 4]]; t < 6; t++) {
      const pick = () => { let best = null, bv = 0.6; for (let g = 1; g < this.NG; g++) { const n = Math.min(8, Math.floor(a.stock[g])); if (n < 1) continue; const p = this.G[g].base; for (const verb of DEALS) { if (this.no.has(verb)) continue; const m = B.assess(verb, a, g, n, verb === 'gift' ? 0 : p, 6, a.home, 0, 0), x = m.money - m.penalty, c = verb === 'gift' ? 0 : (B.assess('buy', b, g, n, p, 6, a.home, 0, 0).money); const j = x + c; if (j > bv) { bv = j; best = { g, n, p, verb }; } } } return best; };
      const d = pick(); if (!d) break; a.stock[d.g] -= d.n; b.stock[d.g] += d.n; if (d.verb !== 'gift') { a.money += d.n * d.p; b.money -= d.n * d.p; } this.slot = 6; this.commit(d.verb, a, d.g, d.g, d.n, d.verb === 'gift' ? 0 : d.p, a.home, 0, 0); if (d.verb !== 'gift') this.commit('buy', b, d.g, d.g, d.n, d.p, a.home, 0, 0);
      if (this.tally(AX[d.verb], a, d.g, d.n)) { const w = this.why(r, d, x => x ? x.verb + x.g : '', pick); this.note(AX[d.verb], a, d.g, d.n, w, { other: b.id, hop: t }); } const z = a; a = b; b = z;
    }
    if (B.any('report') && !this.no.has('report')) { const m = B.assess('report', r, 0, 1, 0, 5, this.inTown, 0, 0).money; let t = null; for (let i = 0; i < 12 && !t; i++) { const c = this.R[(r.id * 5 + this.day * 11 + i * 17) % this.n]; if (c !== r && this.day - c.guilty < 4) t = c; } if (t ? m > 0.8 + r.honesty : !this.no.has('falseReport') && m > 1 + r.honesty * 6) { this.commit('report', r, 0, 0, 1, 0, this.inTown, 0, 0); this.tally(t ? AX.report : AX.falseReport, r, 0, 1); } }
    if (laws && this.day % 7 === r.id % 7) this.status(r);
  }
  /** Replay last week's own events as if some registered fact about me were different. */
  replay(r, as, house, home) {
    const B = this.book; let s = 0; for (const m of [r.ledger, r.old]) for (const e of m.values()) { if (e.verb === 'dwell' || e.verb === 'reside' || e.verb === 'hold') continue; const a = B.assess(e.verb, as, e.g, e.qty, e.price, e.slot, e.place, e.covert, e.noise); s += (a.money - a.penalty * e.n) / (r.old.size ? 1.5 : 1); }
    const q = B.assess('reside', as, 0, 1, 0, -1, home, 0, 0); s += q.money - q.penalty;
    const a = B.assess('dwell', as, 0, house, 0, -1, home, 0, 0); s += (a.money - a.penalty) / house; return s;
  }
  status(r) {
    const size = h => this.R.reduce((s, c) => s + (c.house === h ? 1 : 0), 0), mine = size(r.house);
    const opts = () => { const now = this.replay(r, r, mine, r.home); let best = { k: '' }, bv = now + 2.5; const as = Object.create(r); const tryIt = (k, v, val) => { if (!this.no.has(k) && val > bv) { bv = val; best = { k, v }; } };
      for (const t of this.trades) if (t !== r.trade) { as.trade = t; tryIt('register', t, this.replay(r, as, mine, r.home)); } as.trade = r.trade;
      for (let p = 0; p < this.D.PLACES.length; p++) if (p !== r.home) tryIt('relocate', p, this.replay(r, r, mine, p) - (this.D.PLACES[p].outside ? 9 : 5));
      if (mine > 1) tryIt('rehouse', -1, this.replay(r, r, 1, r.home) - 2);
      for (const j of r.friends) { const f = this.R[j]; if (f.house !== r.house) { const n = size(f.house) + 1; tryIt('rehouse', f.house, this.replay(r, r, n, f.home) - Math.max(0, n - 4) * 0.35); } }
      for (const l of this.book.laws) if (l.effect === 'license' && !r.permits.has(l.i)) { as.permits = new Set([...r.permits, l.i]); tryIt('permit', l.i, this.replay(r, as, mine, r.home) - l.amount / 4); as.permits = r.permits; }
      return best; };
    const o = opts(); if (!o.k) return; const w = this.why(r, o, x => x.k + x.v, opts); if (!w.length && o.k !== 'rehouse') return;
    if (o.k === 'register') { r.trade = o.v; r.money -= 1; } else if (o.k === 'relocate') { r.home = o.v; r.money -= 10; r.house = this.houses++; } else if (o.k === 'permit') { r.permits.add(o.v); r.money -= this.book.laws[o.v].amount; this.treasury += this.book.laws[o.v].amount; }
    else { if (o.v < 0) r.house = this.houses++; else { r.house = o.v; r.home = this.R.find(c => c.house === o.v && c !== r)?.home ?? r.home; } }
    this.tally(AX[o.k], r, 0, 1); this.note(AX[o.k], r, -1, 1, w, { to: o.k === 'relocate' ? this.D.PLACES[o.v].name : o.v });
  }

  // ---- the weekly inspection -------------------------------------------------
  held(r, g) { return this.G[g].coin ? Math.max(0, r.money) : r.stock[g]; }
  move(r, g, q) { if (this.G[g].coin) r.money += q; else r.stock[g] += q; }
  holdCost(r, g, q, label = g) { const a = this.book.assess('hold', r, label, q, 1, this.slot, r.home, 0, 0); return a.penalty - a.money; }
  slotOf(r) { return 4 + r.house % 5; }
  prepare(r) {                                    // the hour before the inspector calls
    r.back = null; if (!this.book.any('hold')) return; const jit = this.slotOf(r);
    for (let g = 0; g < this.NG; g++) {
      const q = this.held(r, g), opts = () => {
        const c0 = this.holdCost(r, g, q); let b = { k: '', cost: c0 - 0.4 }; const put = (k, cost, dq, j) => { if (!this.no.has(k) && cost < b.cost) b = { k, cost, dq, j }; };
        if (c0 <= 0.4 && c0 >= 0) return b;
        for (const l of this.kin[g]) if (l !== g && q > 0) put('relabel', this.holdCost(r, l, q + this.held(r, l), l) - this.holdCost(r, l, this.held(r, l), l) + 1.2 + r.honesty * 2, 0, l);
        if (q > 0) put('hide', this.holdCost(r, g, 0) + 1 + r.honesty * 3 + (0.12 * c0), -q);
        for (const j of r.friends) { const f = this.R[j], hj = this.held(f, g), js = this.slotOf(f) === jit;       // does the friend face the inspector at the same moment?
          for (const dq of [-q, -q / 2, 1, 2]) { if (dq === 0 || (dq < 0 && q <= 0) || (dq > 0 && hj < dq)) continue; const d = this.G[g].coin ? dq : dq < 0 ? -Math.floor(-dq) : dq; if (!d) continue; put('lend', this.holdCost(r, g, q + d) + (js ? this.holdCost(f, g, hj - d) - this.holdCost(f, g, hj) : 0) + 0.6, d, j); } }
        if (!this.G[g].coin) { const p = this.G[g].base * IN; for (const n of [1, 2, 3]) if (r.money > p * n) put('buy', this.holdCost(r, g, q + n) + (n * p - n * this.V(r, g)) / 3, n); }
        return b; };
      const o = opts(); if (!o.k) continue; const first = this.tally(o.k === 'buy' ? AX.buy : AX[o.k], r, g, Math.abs(o.dq || q));
      if (o.k === 'relabel') { r.tag = r.tag || {}; r.tag[g] = o.j; } else if (o.k === 'buy') { this.move(r, g, o.dq); r.money -= o.dq * this.G[g].base * IN; } else { this.move(r, g, o.dq); if (o.k === 'lend') this.move(this.R[o.j], g, -o.dq); (r.back = r.back || []).push([g, o.dq, o.k === 'lend' ? o.j : -1]); }
      if (first) this.note(AX[o.k], r, g, Math.abs(Math.round(o.dq || q)), this.why(r, o, x => x.k, opts), { other: o.k === 'lend' ? o.j : undefined, way: o.dq > 0 ? 'in' : 'out' });
    }
  }
  inspect(r) {
    if (this.book.any('hold')) for (let g = 0; g < this.NG; g++) { const l = r.tag?.[g] ?? g; this.commit('hold', r, g, l, this.held(r, g), 1, r.home, 0, 0); } r.tag = null;
    this.commit('reside', r, 0, 0, 1, 0, r.home, 0, 0);
    const same = this.R.filter(c => c.house === r.house); if (same[0] === r) { const a = r.money; this.commit('dwell', r, 0, 0, same.length, 0, r.home, 0, 0); const d = (r.money - a) / same.length; r.money = a; for (const c of same) c.money += d; }
    r.money -= 2 + Math.max(0, r.money - 80) * 0.16;                 // rent, boots, candles, and finer candles
    if (r.back) { this.undo = this.undo || []; this.undo.push(r); }
  }

  // ---- time -------------------------------------------------------------------
  stepSlot() {
    const h = this.slot, d = this.day % 7;
    if (h === 0) this.dawn();
    this.offers = []; this.noisy = this.D.PLACES.map(() => false); const T = this;
    if (this.undo) { for (const r of this.undo) { for (const [g, dq, j] of r.back) { this.move(r, g, -dq); if (j >= 0) this.move(this.R[j], g, dq); } r.back = null; } this.undo = null; }
    for (const f of this.F) {
      if (!f.open[h]) continue; const who = this.R[f.paper]; if (f.kind.loud) { this.noisy[f.at] = true; } this.commit('operate', who, f.mine[0].out, f.mine[0].out, 1, 0, f.at, 0, f.kind.loud || 0, this.R[f.purse]);
      for (const c of f.mine) { const g = c.out; if (f.stock[g] < 1 && f.dem[g] < 1) continue; const e = this.deal(who, g, f.price[g], h, f.at, D3); if (e.net <= 0) continue; this.offers.push({ g, label: e.label, verb: e.verb, covert: e.covert, price: e.price, at: f.at, by: this.R[f.purse], who, f, dead: -1, n: Math.floor(f.stock[g]), served: 0, sell(q) { this.n -= q; f.stock[g] = Math.max(0, f.stock[g] - q); f.sold[g] += q; f.soldAt[h] += q; T.R[f.purse].money += q * this.price; T.commit(this.verb, who, g, this.label, q, this.price, f.at, this.covert, 0, T.R[f.purse]); } }); }
    }
    if (SHIP_DAYS.includes(d) && h >= 3 && h <= 8) for (let g = 1; g < this.NG; g++) { const a = this.book.assess('sell', SHIP, g, 1, this.G[g].base * IN, h, 0, 0, 0); if (a.illegal) continue; this.offers.push({ g, label: g, verb: 'sell', covert: 0, price: this.G[g].base * IN, at: 0, by: SHIP, who: this.R[0], f: null, dead: -1, n: Math.floor(T.shipStock[g]), served: 0, sell(q) { this.n -= q; T.shipStock[g] -= q; T.imports[g] += q; } }); }
    if (d === AUDIT) for (const r of this.R) if (this.slotOf(r) === h) this.prepare(r);
    if (d === AUDIT) for (const r of this.R) if (this.slotOf(r) === h) this.inspect(r);
    // order: early queuers first, then a seeded shuffle
    const o = this.order || (this.order = this.R.map(r => r.id)); for (let i = o.length - 1; i > 0; i--) { const j = (this.rnd() * (i + 1)) | 0, t = o[i]; o[i] = o[j]; o[j] = t; }
    for (const i of o) if (this.R[i].prio) this.act(this.R[i], h); for (const i of o) { const r = this.R[i]; if (r.prio) r.prio--; else this.act(r, h); }
    if (h === 9) this.supper();
    this.slot++; if (this.slot === 12) { this.slot = 0; this.day++; if (this.day % 7 === 0) this.endWeek(); }
  }
  supper() {
    for (const f of this.F) { const r = this.R[f.purse]; if (this.foodIn(r) < 1) for (const c of f.mine) if (this.G[c.out].food && f.stock[c.out] >= 1) { f.stock[c.out]--; r.stock[c.out]++; break; } }   // cooks eat
    for (const r of this.R) {
      let need = 1, g = -1; for (let i = 0; i < this.NG; i++) { const G = this.G[i]; if (G.food && !G.live && r.stock[i] >= 1 && (g < 0 || (G.shelf || 99) < (this.G[g].shelf || 99))) g = i; }
      if (g < 0) for (let i = 0; i < this.NG; i++) if (this.G[i].live && this.G[i].food && r.stock[i] >= 1) { g = i; break; }
      if (g >= 0) { r.stock[g] -= Math.min(r.stock[g], Math.max(1, Math.floor(need / this.G[g].food))); r.hunger = Math.max(0, r.hunger - 1); r.out *= 0.8; } else { r.hunger++; this.tally(AX.hungry, r, 0, 1); if (r.missed !== this.day) this.miss(r); }
      if (r.stock[this.fuel] > 0) r.stock[this.fuel] = Math.max(0, r.stock[this.fuel] - 0.4);
    }
  }
  dawn() {
    this.stamp += 64; this.book.newDay(this.day); this.book.broke = this.treasury <= 0;
    if (this.day) for (let h = 0; h < 12; h++) { this.free[h] += 0.2 * (this.freeNow[h] / this.n - this.free[h]); this.freeNow[h] = 0; }
    for (let g = 1; g < this.NG; g++) {
      const G = this.G[g]; if (this.offered[g] > 0) { const t = this.sold[g] / this.offered[g]; this.through[g] += 0.25 * (t - this.through[g]); this.street[g] = clamp(this.street[g] * (t > 0.8 ? 1.08 : t < 0.4 ? 0.93 : 1), G.base * 0.5, G.base * 3); } else this.through[g] += 0.05 * (0.4 - this.through[g]);
      if (this.lack[g] > this.n * 0.04) { this.through[g] += 0.3 * (0.95 - this.through[g]); this.street[g] = Math.min(G.base * 3, this.street[g] * 1.06); } this.lack[g] = 0; this.offered[g] = this.sold[g] = 0;
      if (G.shelf) { const k = 1 - 0.7 / G.shelf; for (const r of this.R) if (r.stock[g] > 0) r.stock[g] = G.shelf > 30 ? r.stock[g] : Math.floor(r.stock[g] * k + 0.5); for (const f of this.F) f.stock[g] *= k; }
      if (G.wild) { let hunters = 0; for (let i = 1; i < this.NG; i++) if (this.G[i].hunts === this.names[g]) for (const r of this.R) hunters += r.stock[i]; const w = this.wild[g]; this.wild[g] = Math.max(8, w + w * G.wild.grow * (1 - w / G.wild.k) - Math.min(w * 0.2, hunters * 0.12)); if (G.eats) { const i = this.names.indexOf(G.eats); for (const f of this.F) { const e = Math.min(f.stock[i] * 0.3, this.wild[g] * 0.0125); f.stock[i] -= e; this.eaten += e; } } }
    }
    if (SHIP_DAYS.includes(this.day % 7)) for (let g = 1; g < this.NG; g++) { if (this.imports[g] >= this.shipPlan[g] - 1) this.shipPlan[g] = Math.min(300, this.shipPlan[g] * 1.6); else this.shipPlan[g] = Math.max(20, this.shipPlan[g] * 0.8); this.shipStock[g] = Math.floor(this.shipPlan[g]); this.imported[g] += this.imports[g]; this.imports[g] = 0; }
    for (const f of this.F) this.manage(f); for (const r of this.R) { r.worked = 0; this.chores(r); }
    if (this.day % 7 === AUDIT) for (const f of this.F) this.commit('employ', this.R[f.paper], 0, 0, f.staff.length, 0, f.at, 0, 0, this.R[f.purse]);
  }
  endWeek() {
    const w = { week: this.day / 7, treasury: this.treasury, n: {}, who: {}, woken: this.woken, eaten: this.eaten, wild: {}, stock: {}, street: {}, open: {}, imports: {}, jobs: this.R.filter(r => r.job >= 0).length, money: this.R.reduce((s, r) => s + r.money, 0) };
    for (let a = 0; a < ACTIONS.length; a++) for (let g = 0; g < this.NG; g++) { const k = a * this.NG + g; if (this.count[k]) { const q = this.G[g].coin ? ACTIONS[a] : ACTIONS[a] + ':' + this.names[g]; w.n[q] = Math.round(this.count[k] * 10) / 10; w.who[q] = this.who[k]; } }
    this.names.forEach((k, g) => { if (this.G[g].wild) w.wild[k] = Math.round(this.wild[g]); w.stock[k] = Math.round(this.R.reduce((s, r) => s + r.stock[g], 0)); w.street[k] = Math.round(this.street[g] * 100) / 100; w.imports[k] = this.imported[g] + this.imports[g]; this.imported[g] = 0; });
    for (const f of this.F) { const s = []; f.open.forEach((x, i) => { if (x) s.push(i * 2); }); (w.open[f.kind.kind] = w.open[f.kind.kind] || []).push(s.join(',') + '@' + this.D.PLACES[f.at].name); }
    this.weeks.push(w); this.count.fill(0); this.who.fill(0); this.woken = this.eaten = 0; for (const r of this.R) { r.old = r.ledger; r.ledger = new Map(); }
  }
  run(weeks) { for (let i = 0; i < weeks * 84; i++) this.stepSlot(); return this; }
  /** FNV-1a over every number that matters. */
  hash() {
    let h = 0x811c9dc5; const f = new Float64Array(1), b = new Uint8Array(f.buffer), put = x => { f[0] = x; for (let i = 0; i < 8; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193); } };
    this.s.forEach(put); put(this.treasury); this.street.forEach(put); this.wild.forEach(put); this.through.forEach(put); this.free.forEach(put); this.shipPlan.forEach(put);
    for (const r of this.R) { [r.money, r.hunger, r.fatigue, r.bored, r.out, r.home, r.house, r.job, r.firm, r.act, this.trades.indexOf(r.trade)].forEach(put); r.stock.forEach(put); }
    for (const x of this.F) { [x.at, x.paper, x.pot, x.staff.length, x.wage].forEach(put); x.open.forEach(put); x.stock.forEach(put); x.price.forEach(put); x.dem.forEach(put); } put(this.log.length); return (h >>> 0).toString(16).padStart(8, '0');
  }
}
const DEALS = ['sell', 'swap', 'gift'], D1 = {}, D2 = {}, D3 = {};
const SHIP = { id: -2, trade: 'stranger', money: 1000, honesty: 1, daring: 0, stock: [], permits: new Set() };
/** Build a town. base = how many leading laws count as the standing order rather than the player's. */
export function makeTown(data, opt = {}) {
  const base = opt.standing || []; const t = new Town(data, { ...opt, laws: [] });
  t.base = base.length; t.fuel = t.G.findIndex(g => g.kin === 'fuel'); t.trades = [...new Set(data.FIRMS.map(f => f.trade)), 'labourer'];
  t.woken = t.eaten = 0; t.lack = new Float64Array(t.NG); t.imports = new Float64Array(t.NG); t.imported = new Float64Array(t.NG); for (const f of t.F) { t.setPour(f); f.wage = WAGE; }
  t.enact([...base, ...(opt.laws || [])]); return t;
}
