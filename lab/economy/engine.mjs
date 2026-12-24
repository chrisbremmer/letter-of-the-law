// Deterministic town: time, events, prices, and the loop that runs a day.
// No good, trade, place, crisis or loophole is named in this file or its siblings (test.mjs checks),
// and no branch asks which law is in force: people see only what LawBook.assess says an event pays or costs.
// Only + - * / and sqrt are used on floats, so results do not depend on an engine's maths library.
import { LawBook } from './laws.mjs';
import { ACTIONS, AX, clamp } from './actions.mjs';
import people from './people.mjs';
import firms from './firms.mjs';
import homes from './homes.mjs';
import talk from './talk.mjs';

export { ACTIONS };
const BOOK_LIMIT = 30000, SERVE = 14;

export class Town {
  constructor(data, { seed = 1, n = 200, standing = [], without = [] } = {}) {
    this.D = data; this.names = Object.keys(data.GOODS); this.G = this.names.map(k => data.GOODS[k]);
    const NG = this.NG = this.G.length, T = data.TOWN;
    this.s = [seed >>> 0, 0x9e3779b9, 0x243f6a88, 0xb7e15162]; for (let i = 0; i < 16; i++) this.rnd();
    this.no = new Set(without); this.book = new LawBook(data); this.standing = standing; this.player = []; this.crises = [];
    this.kin = this.G.map((a, i) => this.G.map((b, j) => j).filter(j => j === i || (a.kin && this.G[j].kin === a.kin)));
    this.recipes = data.RECIPES.map(r => ({ tool: r.tool, out: this.names.indexOf(r.out), q: r.q, home: r.home || 0, ins: Object.entries(r.ins).map(([k, v]) => [this.names.indexOf(k), v]) }));
    this.staple = this.recipes.find(r => this.G[r.out].food && !r.ins.length).out;                    // what beasts are fed on
    this.daily = this.recipes.find(r => this.G[r.out].food && r.ins.length).out;                      // what people ask for first
    this.fuel = this.G.findIndex(g => g.burns); this.service = this.names.indexOf(data.LETTING.service);
    this.inTown = data.PLACES.findIndex((p, i) => !p.outside && i > 0);
    const all = this.names.map((k, i) => i).slice(1).filter(i => !this.G[i].service), pick = f => all.filter(i => f(this.G[i]));   // short lists, so nobody has to look at every good
    this.larders = pick(g => g.food && !g.live && g.shelf < 60); this.isLarder = Uint8Array.from(this.G, (g, i) => this.larders.includes(i) ? 1 : 0); this.wilds = pick(g => g.wild); this.lives = pick(g => g.live); this.treats = pick(g => g.fun && !g.food); this.goods = all;
    this.skip = Uint8Array.from(ACTIONS, a => this.no.has(a) ? 1 : 0);
    this.codes = ACTIONS.length * NG; this.n = n; this.day = 0; this.slot = 0; this.treasury = T.treasury; this.wage = T.wage; this.serial = 1; this.stamp = 1;
    const Z = () => new Float64Array(NG); this.Z = Z;
    this.street = Float64Array.from(this.G, g => g.base); this.through = Z().fill(0.5); this.offered = Z(); this.sold = Z(); this.lack = Z();
    this.wild = Float64Array.from(this.G, g => g.wild ? g.wild.k * 0.7 : 0);
    this.drift = Z().fill(1); this.world = Z().fill(1);                                                // prices abroad wander a little
    this.store = Z(); this.everything = [0, ...all]; this.quarters = data.PLACES.map((p, i) => i).filter(i => !data.PLACES[i].outside); this.lastPaid = new Map(); this.reckon = new Map(); this.firsts = new Set(); this.crimes = 0; this.taps = [];
    this.anyone = { id: -3, trade: data.IDLE_TRADE, money: 60, job: 0, firm: -1, house: 0, honesty: 0.5, daring: 0.5, permits: { has: () => true } };              // an ordinary customer, as sellers picture one
    this.shipPlan = Float64Array.from(this.G, g => this.carried(g) ? 20 : 0); this.shipStock = Z(); this.imports = Z(); this.imported = Z();
    this.free = Float64Array.from(data.SLEEPY, s => 1 - 0.95 * s); this.freeNow = new Float64Array(12);
    this.rowdy = new Float64Array(data.PLACES.length); this.strangers = [];
    this.log = []; this.weeks = []; this.over = null; this.lastRevolt = false;
    this.count = new Float64Array(this.codes); this.who = new Float64Array(this.codes); this.seen = new Int16Array(n * this.codes).fill(-1);
    this.common = new Uint8Array(this.codes); this.announced = new Uint8Array(this.codes);
    this.sum = { woken: 0, eaten: 0, rent: 0, short: 0, tax: 0, paid: 0, fines: 0, rowdy: 0, billed: 0, dodged: 0, gaol: 0, unpaid: 0, handed: 0 }; this.mood = {};
    this.trades = [...new Set(data.FIRMS.map(f => f.trade)), data.IDLE_TRADE, data.LETTING.trade];
    this.setDials(); this.settle(n); this.setLaws();
  }
  rnd() { const s = this.s; const t = (s[0] + s[1] + s[3]) | 0; s[3] = (s[3] + 1) | 0; s[0] = s[1] ^ (s[1] >>> 9); s[1] = (s[2] + (s[2] << 3)) | 0; s[2] = (s[2] << 21) | (s[2] >>> 11); s[2] = (s[2] + t) | 0; return (t >>> 0) / 4294967296; }
  round(x) { const f = Math.floor(x); return f + (this.rnd() < x - f ? 1 : 0); }

  // ---- founding the town --------------------------------------------------
  settle(n) {
    const D = this.D, NG = this.NG, scale = n / 200, used = new Set(); this.R = []; this.F = [];
    for (let i = 0; i < n; i++) {
      let name; do name = D.NAMES[(this.rnd() * D.NAMES.length) | 0] + ' ' + D.SURNAMES[(this.rnd() * D.SURNAMES.length) | 0]; while (used.has(name)); used.add(name);
      this.R.push({ id: i, name, home: 0, house: -1, trade: D.IDLE_TRADE, job: -1, firm: -1, money: 40 + this.rnd() * 60,
        stock: this.Z(), hunger: 0, fatigue: 3 + this.rnd() * 3, bored: this.rnd() * 6, out: 0, fav: -1, missed: -1, worked: 0, prio: 0, stall: null, tag: null, back: null, called: -1,
        honesty: this.rnd(), daring: this.rnd(), sloth: this.rnd(), wit: this.rnd(), owl: this.rnd() < 0.25 ? 1 : 0,
        ties: new Map(), friends: [], trust: D.TOWN.trust - 8 + this.rnd() * 16, wary: 0, jail: 0, permits: new Set(), pay: 1, wish: new Map(), itch: 0, asked: -9, leisure: false, taxed: 0, given: 0, lets: 0, sums: new Map(), week: new Map(),
        know: new Uint8Array(this.codes), from: new Map(), did: new Int16Array(this.codes).fill(-99), mused: new Int16Array(this.codes).fill(-9), told: new Int16Array(this.codes).fill(-9),
        v: new Float64Array(NG), vs: new Int32Array(NG).fill(-1), ledger: new Map(), old: new Map(), doing: 'sleep', act: 0 });
    }
    for (const r of this.R) this.G.forEach((g, i) => {
      if (i === this.daily) r.stock[i] = 2; if (g.live && !g.wild && this.rnd() < 0.18) r.stock[i] = 1 + ((this.rnd() * 3) | 0);
      if (g.douses && this.rnd() < 0.25) r.stock[i] = 1; if (g.burns) r.stock[i] = 1 + ((this.rnd() * 3) | 0);
    });
    let p = 0; for (const k of D.FIRMS) for (let c = 0; c < Math.max(1, Math.round(k.n * scale)) && p < n; c++) {
      const f = this.addFirm(k, p); this.R[p].trade = k.trade; this.R[p].money += 120; p++;
      for (let i = 0; i < k.crew && p < n; i++, p++) { this.R[p].job = f.id; this.R[p].trade = k.trade; f.staff.push(p); }
    }
    this.buildHomes(p); this.befriend(); for (const f of this.F) f.wage = this.wage;
  }

  // ---- what the player and the week may change ------------------------------
  /** The player's whole statute book. Laws kept from last time keep their start day, licences and ration cards. */
  enact(laws) { this.player = laws.slice(); this.setLaws(); }
  setLaws() {
    const duty = this.crises.flatMap(c => c.duty || []); this.duties = duty.length > 0;
    this.book.set([...this.standing, ...duty, ...this.player], this.standing.length, this.day); this.stamp = ++this.serial;
    // A reward is read out in public: handing the thing in, or picking it up, needs no cleverness.
    this.announced.fill(0); for (const l of this.book.laws) if (l.effect === 'subsidy') for (const v of l.on.verb) for (let g = 0; g < this.NG; g++) if (!l.goodSet || l.goodSet.has(g)) {
      if (AX[v] !== undefined) this.announced[AX[v] * this.NG + g] = 1; if (l.goodSet) this.announced[AX.gather * this.NG + g] = 1; }
  }
  startCrisis(c) {
    this.crises.push({ ...c, until: this.day + c.weeks * 7 }); for (const [k, q] of Object.entries(c.loose || {})) this.wild[this.names.indexOf(k)] += q;
    this.setDials(); if (c.duty) this.setLaws(); this.note({ kind: 'crisis', id: c.id });
  }
  setDials() {
    const d = this.dial = structuredClone(this.D.DIALS); this.shipExtra = this.Z();
    for (const c of this.crises) {
      for (const [k, v] of Object.entries(c.dials || {})) if (typeof v === 'object') Object.assign(d[k], v); else d[k] = v;
      for (const [k, q] of Object.entries(c.ship || {})) this.shipExtra[this.names.indexOf(k)] += q;
    }
    const X = this.D.VISITOR; while (this.strangers.length > d.crowd) this.strangers.pop();
    while (this.strangers.length < d.crowd) this.strangers.push({ id: -10 - this.strangers.length, trade: X, money: d.purse, home: 0, job: -1, firm: -1, house: -1, honesty: 0.3, daring: 0.7, wary: 0, permits: new Set(), stock: this.Z(), ties: new Map(), friends: [] });
  }

  // ---- records ------------------------------------------------------------------
  /** Counts for the week. True the first time this person does this thing this week. */
  tally(a, r, g, q) {
    const k = a * this.NG + g; this.count[k] += q; if (r.id < 0) return false; const s = r.id * this.codes + k, w = (this.day / 7) | 0;
    if (this.seen[s] === w) return false; this.seen[s] = w; this.who[k]++; return true;
  }
  note(e) { if (this.log.length < BOOK_LIMIT) this.log.push({ day: this.day, slot: this.slot, ...e }); }
  good(g) { return g < 0 || this.G[g].coin ? null : this.names[g]; }

  /** An event really happens: the law pays, taxes or catches. payer: whose purse, if not the actor's. */
  commit(verb, r, g, label, qty, price, place, covert, noise, payer, side = 0, mask = 0) {
    const B = this.book; if (B.list(verb, label) === undefined) return 0; const p = payer || r;
    B.telling = true; const a = B.assess(verb, r, label, qty, price, this.slot, place, covert, noise, p, side, mask); B.telling = false; let m = a.money, part = 1;
    if (m > 0) { const due = m; m = Math.min(m, Math.max(0, this.treasury + this.D.TOWN.credit)); part = m / due; this.sum.unpaid += due - m; this.sum.paid += m; this.treasury -= m; if (p.id >= 0) p.given += m; }
    else if (m < 0) { this.sum.tax -= m; this.treasury -= m; if (p.id >= 0 && a.touched >> B.base) p.taxed -= m; }
    p.money += m; if (a.parts) for (let i = 0; i < a.parts.length; i += 2) this.account(p, a.parts[i], a.parts[i + 1] * (a.parts[i + 1] > 0 ? part : 1));
    if (a.illegal) { this.crimes += a.p; if (this.rnd() < a.p) { if (a.seize) this.seize(p, g, qty, price, verb); this.punish(r, p, g, a, verb); } else if (r.id >= 0 && a.enforce > 0) this.sin(r, p, verb, label, a, covert); }
    if (verb === 'import' && covert && this.duties) { const o = B.assess(verb, r, label, qty, price, this.slot, place, 0, 0); if (o.money < 0) this.sum.dodged -= o.money; }
    B.use(verb, r, label, qty, this.slot, place);
    if (r.ledger) { const k = verb + label + '|' + this.slot, e = r.ledger.get(k); if (e) { e.qty += qty; e.n++; } else if (r.ledger.size < 40) r.ledger.set(k, { verb, g: label, slot: this.slot, place, qty, price, covert, noise, n: 1 }); }
    return m;
  }
  /** Goods caught at the gangway go to the town store. */
  seize(p, g, qty, price, verb) {
    if (verb === 'export') p.money -= qty * price; else { const f = this.F.find(f => f.purse === p.id && f.stock[g] >= qty); if (f && !(p.stock[g] >= qty)) f.stock[g] -= qty; else { qty = Math.min(qty, p.stock[g]); p.stock[g] -= qty; } }
    this.store[g] += qty; this.note({ kind: 'seized', who: p.id, good: this.good(g), qty: Math.round(qty), act: verb });
  }
  /** r: the name on it. p: whose purse. What cannot be paid is worked off in the lock-up, if there is a bed. */
  punish(r, p, g, a, verb) {
    const T = this.D.TOWN, l = this.book.laws[a.main], take = Math.min(a.fine, Math.max(0, p.money)), rest = a.fine - take; p.money -= take; this.treasury += take; this.sum.fines += take; if (l) this.account(p, l, -take, true);
    this.tally(AX.caught, r, Math.max(0, g), 1); if (r.id < 0) return; let days = 0;
    if (rest >= T.lockup / 2 && !(p.jail > 0) && this.R.reduce((s, x) => s + (x.jail > 0 ? 1 : 0), 0) < T.cells) { days = Math.min(5, Math.ceil(rest / T.lockup)); p.jail = days; this.tally(AX.jail, p, 0, days); }
    for (const x of p === r ? [r] : [r, p]) { x.wary = Math.min(2.5, (x.wary || 0) + Math.min(1, a.fine / 20)); this.feel(x, -Math.min(8, 1 + a.fine / 9) * (1 + 0.15 * x.wary), 'fined'); } for (const j of r.friends) this.feel(this.R[j], -Math.min(0.8, a.fine / 60), 'fined friends');
    this.note({ kind: 'caught', who: r.id, act: verb, good: this.good(g), fine: Math.round(take), law: l?.key, payer: p === r ? undefined : p.id, days: days || undefined });
  }
  /** Who got what out of which law, or lost what to it: this week and in all. */
  account(p, l, m, fine) {
    let w = this.reckon.get(l.key); if (!w) this.reckon.set(l.key, w = { paid: 0, taxed: 0, fines: 0, who: new Map() }); if (fine) w.fines -= m; else if (m > 0) w.paid += m; else w.taxed -= m; if (p.id < 0) return;
    w.who.set(p.id, (w.who.get(p.id) || 0) + m); p.sums.set(l.key, (p.sums.get(l.key) || 0) + m);
  }
  /**
   * Why did they do that? Take away one law at a time and ask again.
   * choice: what they chose; key: what makes two choices the same; again: decide afresh; worth(alt): what the alternative is worth
   * to them under today's laws; tell(alt): how to write it down. Returns [{ law, instead, gain }].
   */
  because(choice, value, bits, key, again, worth, tell) {
    const B = this.book, res = [], was = B.off, stamp = this.stamp, mine = key(choice); if (!(bits >> B.base) || was !== -1) return res;
    const ask = off => { B.off = off; this.stamp = ++this.serial; const alt = again(); B.off = -1; this.stamp = stamp; return alt; };
    const record = (law, alt) => { const w = worth(alt); res.push({ law, instead: tell(alt), gain: Math.round((value - (Number.isFinite(w) ? w : 0)) * 10) / 10 }); };
    let last = null; for (const l of B.laws) if (l.i >= B.base && bits & (1 << l.i)) { last = l; const alt = ask(l.i); if (key(alt) !== mine) record(l.key, alt); }
    if (!res.length && last) { const alt = ask(-2); if (key(alt) !== mine) {           // several laws, any one of them enough: name each that would do it alone
        let n = 0; for (const l of B.laws) if (n < 4 && l.i >= B.base && bits & (1 << l.i)) { B.only = l.i; const x = ask(-3); if (key(x) === mine) { record(l.key, alt); res[n++].joint = true; } } if (!n) { record(last.key, alt); res[0].joint = true; } } }
    B.bits = bits; return res;
  }

  // ---- time -----------------------------------------------------------------------
  stepSlot() {
    const h = this.slot; if (h === 0) this.dawn();
    this.returnLoans(); this.openShops(h); this.callAtHomes(h); this.strangersOut(h); this.homeCost = this.recipes.map(c => c.ins.reduce((s, [i, q]) => s + q * this.street[i] * 1.1, 0));
    // whoever queued early goes first, then a seeded shuffle
    const o = this.order || (this.order = this.R.map(r => r.id)); for (let i = o.length - 1; i > 0; i--) { const j = (this.rnd() * (i + 1)) | 0, t = o[i]; o[i] = o[j]; o[j] = t; }
    const early = o.filter(i => this.R[i].prio > 0); for (const i of early) { this.act(this.R[i], h); this.R[i].prio = 0; }
    for (const i of o) if (!early.includes(i)) this.act(this.R[i], h);
    if (h === 9) this.supper();
    this.slot++; if (this.slot === 12) { this.slot = 0; this.day++; if (this.day % 7 === 0) this.endWeek(); }
  }
  openShops(h) {
    this.offers = []; this.opensNext = this.F.some(f => f.open[(h + 1) % 12] && !f.open[h] && f.retail && !f.kind.venue);
    const D = this.D, T = this; this.noisy = D.PLACES.map((p, i) => this.rowdy[i] > 14); for (let i = 0; i < this.rowdy.length; i++) this.rowdy[i] *= 0.5;
    this.G.forEach((g, i) => { if (g.din && this.wild[i] > g.din) this.noisy[(this.day + h) % (this.inTown + 1)] = true; });
    for (const f of this.F) {
      if (!f.open[h]) continue; const who = this.R[f.paper], own = this.R[f.purse], crew = f.staff.length; f.serve = SERVE; if (this.book.any('work') && crew) { let n = 0; for (const i of f.staff) if (this.R[i].jail > 0 || this.offDuty(this.R[i], f, h)) n++; f.serve = Math.max(4, SERVE * (1 + crew - n) / (1 + crew)); }
      if (f.kind.loud) this.noisy[f.at] = true;
      this.commit('operate', who, f.mine[0].out, f.mine[0].out, 1, 0, f.at, 0, f.kind.loud || 0, own);
      for (const c of f.mine) {
        const g = c.out; if (f.stock[g] < 1) continue; const e = this.deal(who, g, f.price[g], h, f.at, {}, 'sell', own); if (e.net <= 0) continue; if (this.book.active) this.pitch(own, who, g, f.price[g], h, f.at, 'sell', e);
        this.offers.push({ g, label: e.label, verb: e.verb, covert: e.covert, price: e.price, at: f.at, by: own, who, f, dead: -1, n: Math.floor(f.stock[g]), served: 0,
          sell(q, p, cv) { this.n -= q; f.stock[g] = Math.max(0, f.stock[g] - q); f.sold[g] += q; f.soldAt[h] += q; own.money += q * p; T.commit(this.verb, who, g, this.label, q, p, f.at, cv, 0, own); } });
      }
    }
    if (D.TOWN.shipDays.includes(this.day % 7) && h >= 3 && h <= 8) for (let g = 1; g < this.NG; g++) {
      if (this.shipStock[g] < 1) continue; const base = this.abroad(g) * D.TOWN.shipIn;
      this.offers.push({ g, label: g, verb: 'import', covert: 0, price: base, at: 0, by: this.anyone, who: this.anyone, f: null, dead: -1, n: Math.floor(this.shipStock[g]), served: 0,
        sell(q) { this.n -= q; T.shipStock[g] -= q; T.imports[g] += q; } });
    }
    this.taps = this.offers.filter(o => o.f && o.f.kind.venue);
  }
  /** Is there a ship at the quayside? She lies over until the small hours. */
  inPort(h) { const S = this.D.TOWN.shipDays; return S.includes((h <= 2 ? this.day + 6 : this.day) % 7); }
  /** Would this hand rather stay at home than break or pay the law on working now? */
  offDuty(r, f, h) { const a = this.book.assess('work', r, 0, 1, f.wage, h, f.at, 0, 0); return a.penalty - a.push - a.money * 2.2 > f.wage * 2.2 - 1; }
  /** Ships do not carry what would not keep. */
  carried(g) { return !g.coin && !g.service && !(g.food && g.shelf < 30); }
  /** Ordinary price in the wide world this week. */
  abroad(g) { return this.G[g].base * this.world[g]; }
  /** Strangers ashore eat once, then drink until the money or the drink runs out. */
  strangersOut(h) {
    for (const s of this.strangers) {
      if (s.money < 3 || !(h >= 8 || h <= 1 || h === 5)) continue; let b = null, bv = 0;
      for (const o of this.offers) { const G = this.G[o.g]; if (o.n < 2 || o.price * 2 > s.money || (h === 5 ? !G.food || G.live : !G.fun || G.food)) continue; const l = this.toll(s, o, 2), v = (h === 5 ? 9 : G.fun * 9) - o.price + (l ? (l.money + l.push - l.penalty) / 2 : 0); if (v > bv) { bv = v; b = o; } }
      if (!b) continue; const q = this.take(s, b, h === 5 ? 1 : 2); if (q < 1) continue; s.stock[b.g] = 0; this.stir(b.at, q * (this.G[b.g].brew || 0));
    }
    for (let p = 0; p < this.rowdy.length; p++) if (this.rowdy[p] > 24 && this.rnd() < 0.2 + this.rowdy[p] / 200) {
      const near = this.R.filter(r => r.home === p); if (!near.length) continue; this.count[AX.brawl * this.NG]++;
      for (let i = 0; i < 9; i++) { const r = near[(this.rnd() * near.length) | 0]; r.fatigue = Math.min(16, r.fatigue + 1); this.feel(r, -2.5, 'brawls'); }
    }
  }
  /** Strong drink makes a place loud, and then rough. */
  stir(place, q) { this.rowdy[place] += q; this.sum.rowdy += q; }
  dawn() {
    const D = this.D, T = D.TOWN, B = this.book, wd = this.day % 7; this.stamp = ++this.serial;
    const ended = this.crises.filter(c => this.day >= c.until); if (ended.length) { this.crises = this.crises.filter(c => this.day < c.until); this.setDials(); if (ended.some(c => c.duty)) this.setLaws(); for (const c of ended) this.note({ kind: 'crisis over', id: c.id }); }
    const { gone, due } = B.newDay(this.day); for (const l of due) this.settleDuty(l);
    B.load += 0.5 * (Math.min(1, T.catches * this.n / 200 / Math.max(1, this.crimes)) - B.load); if (B.load > 0.99) B.load = 1; this.crimes = 0; this.countHomes();
    for (const l of gone) { this.player = this.player.filter(p => (p.id ?? 'law ' + JSON.stringify(p)) !== l.key); this.note({ kind: 'expired', law: l.key }); this.setLaws(); }
    if (wd === 0) for (const c of this.crises) if (c.bill && this.owed > 1) { const b = this.owed * c.bill; this.treasury -= b; this.sum.billed += b; this.note({ kind: 'bill', id: c.id, sum: Math.round(b) }); } if (wd === 0) this.treasury -= T.upkeep * this.n / 200 + T.perLaw * (B.laws.length - B.base); B.broke = this.treasury <= -T.credit;
    if (this.day) for (let h = 0; h < 12; h++) { this.free[h] += 0.2 * (this.freeNow[h] / this.n - this.free[h]); this.freeNow[h] = 0; }
    this.prices(); this.nature();
    if (T.shipDays.includes(wd)) for (let g = 1; g < this.NG; g++) {
      if (!this.carried(this.G[g])) continue; const all = this.imports[g] >= this.shipPlan[g] - 1; this.shipPlan[g] = all ? Math.min(300, this.shipPlan[g] * 1.6) : Math.max(20, this.shipPlan[g] * 0.8);
      this.shipStock[g] = Math.floor(this.shipPlan[g]) + this.shipExtra[g]; this.imported[g] += this.imports[g]; this.imports[g] = 0;
    }
    for (const f of this.F) this.manage(f); this.goingWage(); for (const r of this.R) { r.worked = 0; this.chores(r); }
    this.lodge(); this.fail(); this.blaze(); this.gossip(); this.witness(); this.temper();
    for (const s of this.strangers) if (wd === 0) { s.money = this.dial.purse; s.wary = 0; }
  }
  /** A duty that is counted has come to its reckoning: who was told to do something, and has not? */
  settleDuty(l) {
    const B = this.book; for (const r of this.R) { if (!B.covers(l, r, r.home) || (l.last.get(r.id) || 0) >= l.limit - 1e-9) continue; const p = 0.4 * l.enforce * B.load; this.crimes += p; if (this.rnd() < p) this.punish(r, r, l.goodSet ? [...l.goodSet][0] : 0, { fine: l.fine, main: l.i }, l.on.verb[0]); }
  }
  /** Stall prices follow what sold. Things nobody here makes cost what they cost to land. */
  prices() {
    const T = this.D.TOWN;
    for (let g = 1; g < this.NG; g++) {
      const G = this.G[g]; if (G.service) continue;
      if (this.offered[g] > 0) { const t = this.sold[g] / this.offered[g]; this.through[g] += 0.25 * (t - this.through[g]); this.street[g] = clamp(this.street[g] * (t > 0.8 ? 1.06 : t < 0.4 ? 0.94 : 1), G.base * 0.5, G.base * 3); }
      else { this.through[g] += 0.05 * (0.4 - this.through[g]); this.street[g] += 0.03 * (G.base * this.world[g] - this.street[g]); }
      if (this.lack[g] > this.n * 0.04) { this.through[g] += 0.3 * (0.95 - this.through[g]); this.street[g] = Math.min(G.base * 3, this.street[g] * 1.06); }
      if (!this.recipes.some(r => r.out === g) && !G.wild && !G.live) {
        const c = this.abroad(g) * T.shipIn, a = this.book.assess('import', this.anyone, g, 8, c, 5, 0, 0, 0), land = clamp(a.illegal ? G.base * 3 : c - a.money / 8, G.base * 0.5, G.base * 3); if (land < this.street[g] || this.through[g] > 0.35) this.street[g] += 0.3 * (land - this.street[g]);   // dear to land, but only dear to buy if somebody is buying
      }
      this.lack[g] = 0; this.offered[g] = this.sold[g] = 0;
      if (this.day % 7 === 0) { this.drift[g] = clamp(this.drift[g] + (this.rnd() - 0.5) * 0.16 + (1 - this.drift[g]) * 0.2, 0.7, 1.35); } this.world[g] += 0.35 * (this.drift[g] * (this.dial.world[this.names[g]] ?? 1) - this.world[g]);
    }
  }
  nature() {
    for (let g = 1; g < this.NG; g++) {
      const G = this.G[g];
      if (G.shelf) { const k = 1 - 0.7 / G.shelf; if (G.shelf <= 30) for (const r of this.R) if (r.stock[g] > 0) r.stock[g] = Math.floor(r.stock[g] * k + 0.5); for (const f of this.F) f.stock[g] *= k; this.store[g] *= k; }
      if (!G.wild) continue; let hunters = 0; for (let i = 1; i < this.NG; i++) if (this.G[i].hunts === this.names[g]) for (const r of this.R) hunters += r.stock[i];
      const w = this.wild[g], K = G.wild.k * (this.dial.room[this.names[g]] ?? 1); this.wild[g] = Math.max(8, w + w * G.wild.grow * (1 - w / K) * (w > K ? 0.5 : 1) - Math.min(w * 0.2, hunters * 0.5 * w / (w + 1100)));
      if (G.eats) { const i = this.names.indexOf(G.eats); for (const f of this.F) { const e = Math.min(f.stock[i] * 0.6, w * 0.0125 * 7 / this.F.length); f.stock[i] -= e; this.sum.eaten += e; } }
    }
  }
  /** Out of work and wanting some. */
  seeking(r) { return r.job < 0 && r.firm < 0 && !(r.lets > 2) && !r.leisure && !(r.jail > 0); }
  /** When hands are scarce the going wage creeps up. */
  goingWage() {
    const T = this.D.TOWN; let idle = 0; for (const r of this.R) if (this.seeking(r)) idle++;
    const u = idle / this.n; this.idle = idle; this.wage += 0.06 * (clamp(T.wage * (1 + (0.1 - u) * 2.5), T.wageMin, T.wageMax) - this.wage);
  }
  endWeek() {
    const R = this.R, T = this.D.TOWN, NG = this.NG, f1 = x => Math.round(x * 10) / 10, s = this.sum;
    const w = { week: this.day / 7, treasury: f1(this.treasury), trust: f1(this.trust()), content: R.filter(r => r.trust > 50).length, n: {}, who: {}, wild: {}, stock: {}, street: {}, price: {}, open: {}, imports: {},
      jobs: R.filter(r => r.job >= 0).length, working: R.filter(r => r.job >= 0 || r.firm >= 0 || r.lets > 2).length, wage: Math.round(this.wage * 100) / 100,
      money: Math.round(R.reduce((a, r) => a + r.money, 0)), poor: R.filter(r => r.money < 5).length, starving: R.filter(r => r.hunger >= 2).length, rough: R.filter(r => r.house < 0).length, jailed: R.filter(r => r.jail > 0).length, mood: {}, laws: {}, store: {} };
    this.lastPaid.clear(); for (const [k, x] of this.reckon) { let n = 0, s = 0; for (const [i, m] of x.who) { if (m > 0) { n++; s += m; } if (this.book.active && Math.abs(m) >= 10) this.note({ kind: 'account', who: i, law: k, sum: Math.round(m), total: Math.round(R[i].sums.get(k)) }); } if (n) this.lastPaid.set(k, { n, sum: s }); w.laws[k] = { paid: f1(x.paid), taxed: f1(x.taxed), fines: f1(x.fines), people: x.who.size }; } this.reckon.clear(); this.store.forEach((q, g) => { if (q >= 1) w.store[this.names[g]] = Math.round(q); });
    this.owed = s.dodged; for (const k of Object.keys(s)) { w[k] = f1(s[k]); s[k] = 0; } for (const [k, v] of Object.entries(this.mood)) w.mood[k] = f1(v / this.n); this.mood = {};
    const tot = this.H.filter(x => x.owner >= 0 && x.folk.length); w.rents = tot.length ? f1(tot.reduce((a, x) => a + x.ask / x.beds, 0) / tot.length) : 0; w.arrears = f1(this.H.reduce((a, x) => a + x.arrears, 0)); w.empty = this.H.filter(x => !x.folk.length && !x.burnt).length;
    for (let k = 0; k < this.codes; k++) if (this.count[k]) { const g = k % NG, a = (k - g) / NG, q = this.G[g].coin ? ACTIONS[a] : ACTIONS[a] + ':' + this.names[g]; w.n[q] = f1(this.count[k]); w.who[q] = this.who[k]; }
    if (!this.book.active) for (let k = 0; k < this.codes; k++) this.common[k] = this.who[k] > this.n * 0.05 ? 1 : 0;       // what everybody knows how to do
    this.names.forEach((k, g) => { if (this.G[g].wild) w.wild[k] = Math.round(this.wild[g]); w.stock[k] = Math.round(R.reduce((a, r) => a + r.stock[g], 0)); const ms = this.F.filter(f => f.mine.some(c => c.out === g)); if (ms.length) w.price[k] = Math.round(ms.reduce((a, f) => a + f.price[g], 0) / ms.length * 100) / 100; w.street[k] = Math.round(this.street[g] * 100) / 100; w.imports[k] = this.imported[g] + this.imports[g]; this.imported[g] = 0; });
    for (const f of this.F) { const o = []; f.open.forEach((x, i) => { if (x) o.push(i * 2); }); (w.open[f.kind.kind] ||= []).push(o.join(',') + '@' + this.D.PLACES[f.at].name); }
    this.weeks.push(w); this.count.fill(0); this.who.fill(0); for (const r of R) { r.old = r.ledger; r.ledger = new Map(); } this.refriend();
    const revolt = w.trust < T.revolt, debts = this.weeks.slice(-this.D.TOWN.grace).map(x => -x.treasury); this.over ||= debts.length === this.D.TOWN.grace && debts.every(x => x > 0) && debts.at(-1) > 0.8 * debts[0] ? 'bankrupt' : w.starving >= T.famine * this.n ? 'famine' : revolt && this.lastRevolt ? 'run out of town' : null; this.lastRevolt = revolt;
  }
  run(weeks) { for (let i = 0; i < weeks * 84; i++) this.stepSlot(); return this; }
  /** FNV-1a over every number that matters. */
  hash() {
    let h = 0x811c9dc5; const f = new Float64Array(1), b = new Uint8Array(f.buffer), put = x => { f[0] = x; for (let i = 0; i < 8; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193); } };
    this.s.forEach(put); put(this.treasury); put(this.wage); for (const a of [this.store, this.street, this.wild, this.through, this.free, this.shipPlan, this.world]) a.forEach(put);
    for (const r of this.R) { [r.money, r.hunger, r.fatigue, r.bored, r.out, r.home, r.house, r.job, r.firm, r.act, r.trust, this.trades.indexOf(r.trade), r.jail, r.wary].forEach(put); r.stock.forEach(put); for (const [j, a] of r.ties) { put(j); put(a); } }
    for (const x of this.F) { [x.at, x.paper, x.pot, x.staff.length, x.wage].forEach(put); x.open.forEach(put); x.stock.forEach(put); x.price.forEach(put); x.dem.forEach(put); }
    for (const x of this.H) { [x.owner, x.ask, x.arrears, x.burnt, x.folk.length].forEach(put); } put(this.log.length); return (h >>> 0).toString(16).padStart(8, '0');
  }
}
Object.assign(Town.prototype, people, firms, homes, talk);
export const makeTown = (data, opt) => new Town(data, opt);
