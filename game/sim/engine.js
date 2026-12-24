// The town itself: time, events, prices, and the loop that runs a day. Made by sim/term.js, which seals laws into it and steps it;
// sim/people.js, counter.js, firms.js, homes.js and talk.js are its other methods, sim/cast.js founds it, sim/laws.js says what a law makes of an act.
// No good, trade, place, problem or loophole is named in this file or its siblings (a test checks), and no branch asks which law is
// in force: people see only what LawBook.assess says an event pays or costs. Only + - * / and sqrt are used on floats.
//
// `rec` is the recorder and `notes` is what it needs to remember. The town never reads either to decide anything.
import { LawBook, where } from './laws.js';
import { H } from './features.js';
import { nullRecorder } from './records.js';
import DATA, { ACTIONS, AX, SPOTS, NIGHT, clamp } from './data.js';
import people from './people.js';
import counter from './counter.js';
import firms from './firms.js';
import homes from './homes.js';
import talk, { blankNotes } from './talk.js';
import { found } from './cast.js';

const SERVE = 14, WEEKDAY = 7;

export class Town {
  /** without: action names nobody may use, for tests. standing: the standing order. n: people, for tests with a founding of their own (data.found). */
  constructor({ seed = 1, data = DATA, without = [], standing = data.STANDING ?? [], n = data.ROSTER.filter((p, i) => i < 203).length } = {}) {
    this.D = data; this.names = Object.keys(data.GOODS); this.G = this.names.map(k => data.GOODS[k]);
    const NG = this.NG = this.G.length, T = data.TOWN, Z = () => new Float64Array(NG); this.Z = Z; this.reseed(seed);
    this.no = new Set(without); this.book = new LawBook(data); this.book.town = this; this.standing = standing; this.player = []; this.crises = []; this.was = [];
    this.kin = this.G.map((a, i) => this.G.map((b, j) => j).filter(j => j === i || (a.kin && this.G[j].kin === a.kin)));
    this.recipes = data.RECIPES.map(r => ({ tool: r.tool, out: this.names.indexOf(r.out), q: r.q, home: r.home || 0, ins: Object.entries(r.ins).map(([k, v]) => [this.names.indexOf(k), v]) }));
    this.staple = this.recipes.find(r => this.G[r.out].food && !r.ins.length).out;                    // what beasts are fed on
    this.daily = this.recipes.find(r => this.G[r.out].food && r.ins.length).out;                      // what people ask for first
    this.fuel = this.G.findIndex(g => g.burns); this.service = this.names.indexOf(data.LETTING.service);
    this.inTown = data.PLACES.findIndex((p, i) => !p.outside && i > 0);
    const all = this.names.map((k, i) => i).slice(1).filter(i => !this.G[i].service), pick = f => all.filter(i => f(this.G[i]));   // short lists, so nobody has to look at every good
    this.larders = pick(g => g.food && !g.live && g.shelf < 60); this.isLarder = Uint8Array.from(this.G, (g, i) => this.larders.includes(i) ? 1 : 0); this.wilds = pick(g => g.wild); this.lives = pick(g => g.live); this.treats = pick(g => g.fun && !g.food); this.goods = all; this.everything = [0, ...all];
    // the doors where the town does its own business, as place codes
    const door = ([q, s]) => where(q, s), { stall, ship, store, desk } = data.DOORS; this.stalls = door(stall); this.quay = door(ship); this.desk = door(desk);
    this.counter = this.G.map(g => door(g.food || g.live ? store : desk)); this.grounds = this.G.map(g => g.at === undefined ? -1 : where(SPOTS[g.at].quarter, g.at));
    this.skip = Uint8Array.from(ACTIONS, a => this.no.has(a) ? 1 : 0);
    this.codes = ACTIONS.length * NG; this.n = n; this.day = 0; this.slot = 0; this.treasury = T.treasury; this.credit = T.credit; this.wage = T.wage; this.serial = 1; this.stamp = 1;
    this.street = Float64Array.from(this.G, g => g.base); this.through = Z().fill(0.5); this.offered = Z(); this.sold = Z(); this.lack = Z();
    this.wild = Float64Array.from(this.G, g => g.wild ? g.wild.start ?? g.wild.k * 0.7 : 0);
    this.drift = Z().fill(1); this.world = Z().fill(1);                                                // prices abroad wander a little
    this.store = Z(); this.lastPaid = new Map(); this.reckon = new Map(); this.firsts = new Set(); this.crimes = 0; this.idle = 0; this.owed = 0;
    this.anyone = { id: -3, trade: data.IDLE_TRADE, money: 60, job: 0, firm: -1, house: 0, honesty: 0.5, daring: 0.5, permits: { has: () => true } };              // an ordinary customer, as sellers picture one
    this.shipPlan = Float64Array.from(this.G, g => this.carried(g) ? 20 : 0); this.shipStock = Z(); this.imports = Z(); this.imported = Z();
    this.free = Float64Array.from(data.SLEEPY, s => 1 - 0.95 * s); this.freeNow = new Float64Array(12);
    this.rowdy = new Float64Array(data.PLACES.length); this.strangers = [];
    this.weeks = []; this.over = null; this.lastRevolt = false; this.loans = [];
    this.count = new Float64Array(this.codes); this.who = new Float64Array(this.codes); this.seen = new Int16Array(n * this.codes).fill(-1);
    this.common = new Uint8Array(this.codes); this.announced = new Uint8Array(this.codes);
    this.sum = { woken: 0, eaten: 0, rent: 0, short: 0, tax: 0, paid: 0, fines: 0, rowdy: 0, billed: 0, dodged: 0, gaol: 0, unpaid: 0, handed: 0 }; this.mood = {};
    this.trades = [...new Set(data.FIRMS.map(f => f.trade)), data.IDLE_TRADE, data.LETTING.trade];
    // remade every two hours, or only for one question
    this.offers = []; this.taps = []; this.noisy = []; this.opensNext = false; this.homeCost = null; this.scratch = new Float64Array(this.codes); this.all = false; this.novel = { a: -1, g: 0, gain: 0, x: null }; this.wished = { v: 0, l: -1 };
    this.rec = nullRecorder(); this.notes = blankNotes(this);
    this.setDials(); (data.found ?? found)(this); this.order = this.R.map(r => r.id); this.setLaws(); if (H.found !== null) H.found(this);
  }
  rnd() { const s = this.s; const t = (s[0] + s[1] + s[3]) | 0; s[3] = (s[3] + 1) | 0; s[0] = s[1] ^ (s[1] >>> 9); s[1] = (s[2] + (s[2] << 3)) | 0; s[2] = (s[2] << 21) | (s[2] >>> 11); s[2] = (s[2] + t) | 0; return (t >>> 0) / 4294967296; }
  round(x) { const f = Math.floor(x); return f + (this.rnd() < x - f ? 1 : 0); }
  /** From here on, chance runs as the code says. Nothing else changes: term.js calls it when the prologue is over. */
  reseed(code) { this.s = [code >>> 0, 0x9e3779b9, 0x243f6a88, 0xb7e15162]; for (let i = 0; i < 16; i++) this.rnd(); }

  // ---- what the player and the week may change ------------------------------
  /**
   * The player's whole statute book. Laws kept from last time keep their start day, licences and ration cards.
   * changed: [{ law, change, laws }], where laws is the whole book as it would be with only that change undone. For a week, because() may name it.
   */
  enact(laws, changed = []) { this.player = laws.slice(); this.was = changed.map(c => ({ law: c.law, change: c.change, laws: c.laws, until: this.day + 7, book: null, announced: null })); this.notes.lapsed.clear(); this.setLaws(); }
  setLaws() {
    const duty = this.crises.flatMap(c => c.duty || []), first = [...this.standing, ...duty], base = this.standing.length, before = this.book.statutes.filter(s => s.news).map(s => s.id); this.duties = duty.length > 0;
    this.book.set([...first, ...this.player], base, this.day); this.stamp = ++this.serial; this.announced = this.readOut(this.book);
    for (const w of this.was) { w.book = this.book.past([...first, ...w.laws], base); w.announced = this.readOut(w.book); }
    if (this.rec.on) this.tellLaws(before);
  }
  /** A reward is read out in public: handing the thing in, or picking it up, needs no cleverness. */
  readOut(book) {
    const known = new Uint8Array(this.codes), NG = this.NG; for (const l of book.laws) if (l.effect === 'subsidy') for (const v of l.on.verb) for (let g = 0; g < NG; g++) if (!l.goodSet || l.goodSet.has(g)) {
      if (AX[v] !== undefined) known[AX[v] * NG + g] = 1; if (l.goodSet) known[AX.gather * NG + g] = 1; } return known;
  }
  startCrisis(c) {
    this.crises.push({ ...c, until: this.day + c.weeks * WEEKDAY }); for (const [k, q] of Object.entries(c.loose || {})) this.wild[this.names.indexOf(k)] += q;
    this.setDials(); if (c.duty) this.setLaws();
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

  // ---- what happens --------------------------------------------------------------
  /** Counts for the week. True the first time this person does this thing this week. */
  tally(a, r, g, q) {
    const k = a * this.NG + g; this.count[k] += q; if (r.id < 0) return false; const s = r.id * this.codes + k, w = (this.day / 7) | 0;
    if (this.seen[s] === w) return false; this.seen[s] = w; this.who[k]++; return true;
  }
  good(g) { return g < 0 || this.G[g].coin ? null : this.names[g]; }
  /** Money in or out of the town chest, and the reason. All of it goes through here. */
  chest(sum, why, law = null, who = -1) { this.treasury += sum; if (this.rec.on && sum !== 0) this.rec.treasury({ sum, why, law, who }); }

  /** An event really happens: the law pays, taxes or catches. payer: whose purse, if not the actor's. place: a code from laws.js where(). */
  commit(verb, r, g, label, qty, price, place, covert, noise, payer, side = 0, mask = null) {
    const B = this.book, p = payer || r, told = this.rec.on; let m = 0;
    if (B.list(verb, label) !== undefined) {
      B.telling = true; const a = B.assess(verb, r, label, qty, price, this.slot, place, covert, noise, p, side, mask); B.telling = false; m = a.money; let part = 1;
      if (m > 0) { const due = m; m = Math.min(m, Math.max(0, this.treasury + this.credit)); part = m / due; this.sum.unpaid += due - m; this.sum.paid += m; if (p.id >= 0) p.given += m; }
      else if (m < 0) { this.sum.tax -= m; if (p.id >= 0 && a.touched & B.news) p.taxed -= m; }
      this.treasury -= m; p.money += m;
      if (a.parts) for (let i = 0; i < a.parts.length; i += 2) { const l = a.parts[i], due = a.parts[i + 1]; this.account(p, l, due * part); if (told) this.tellDue(p, l, due, due * part, verb, label, qty); }
      if (told && verb === 'import' && (covert || a.touched)) this.tellLanding(r, g, label, qty, price, place, covert, p);
      if (a.illegal) {
        this.crimes += a.p; const caught = this.rnd() < a.p; if (told) this.tellBreach(r, verb, label, a, caught);
        if (caught) { if (a.seize) this.seize(p, g, qty, price, verb); this.punish(r, p, g, a, verb, place); } else if (r.id >= 0 && a.enforce > 0) this.sin(r, p, verb, label, a, covert, place);
      }
      if (verb === 'import' && covert && this.duties) { const o = B.assess(verb, r, label, qty, price, this.slot, place, 0, 0); if (o.money < 0) this.sum.dodged -= o.money; }
      B.use(verb, r, label, qty, this.slot, place, noise);
      if (r.ledger) { const k = verb + label + '|' + this.slot, e = r.ledger.get(k); if (e) { e.qty += qty; e.n++; } else if (r.ledger.size < 40) r.ledger.set(k, { verb, g: label, slot: this.slot, place, qty, price, covert, noise, n: 1 }); }
    }
    if (H.did !== null) H.did(this, r, verb, g, qty, { label, price, slot: this.slot, place, covert, payer: p }); return m;
  }
  /** Goods caught at the gangway go to the town store. */
  seize(p, g, qty, price, verb) {
    if (verb === 'export') p.money -= qty * price; else { const f = this.F.find(f => f.purse === p.id && f.stock[g] >= qty); if (f && !(p.stock[g] >= qty)) f.stock[g] -= qty; else { qty = Math.min(qty, p.stock[g]); p.stock[g] -= qty; } }
    this.store[g] += qty;
  }
  /** r: the name on it. p: whose purse. What cannot be paid is worked off in the lock-up, if there is a bed. by: who caught them. */
  punish(r, p, g, a, verb, place, by = this.constable) {
    const T = this.D.TOWN, l = this.book.law(a.key); if (l === undefined) return; const law = l.statute, step = r.caught?.get(law) ?? 0; r.caught?.set(law, step + 1);
    this.tally(AX.caught, r, Math.max(0, g), 1); if (H.sentence !== null && H.sentence(this, r, p, l, step)) return;
    const take = Math.min(a.fine, Math.max(0, p.money)), rest = a.fine - take; p.money -= take; this.chest(take, 'fine', law, p.id); this.sum.fines += take; this.account(p, l, -take, true); let days = 0;
    if (r.id >= 0 && rest >= T.lockup / 2 && !(p.jail > 0) && this.R.reduce((s, x) => s + (x.jail > 0 ? 1 : 0), 0) < T.cells) { days = Math.min(5, Math.ceil(rest / T.lockup)); p.jail = days; this.tally(AX.jail, p, 0, days); }
    if (this.rec.on) { this.rec.fine({ who: r.id, law, act: this.say(verb), good: g, sum: a.fine, paid: take, spot: this.spotOf(place), by, payer: p.id, days }); this.rec.income({ who: p.id, source: 'fine', sum: -take }); }
    if (r.id < 0) return;
    for (const x of p === r ? [r] : [r, p]) { x.wary = Math.min(2.5, (x.wary || 0) + Math.min(1, a.fine / 20)); this.feel(x, -Math.min(8, 1 + a.fine / 9) * (1 + 0.15 * x.wary), 'fined', { law, other: by }); } for (const j of r.friends) this.feel(this.R[j], -Math.min(0.8, a.fine / 60), 'fined friends', { law, other: r.id });
  }
  /** Who got what out of which law, or lost what to it: this week and in all. */
  account(p, l, m, fine) {
    const law = l.statute; let w = this.reckon.get(law); if (!w) this.reckon.set(law, w = { paid: 0, taxed: 0, fines: 0, who: new Map() }); if (fine) w.fines -= m; else if (m > 0) w.paid += m; else w.taxed -= m; if (p.id < 0) return;
    w.who.set(p.id, (w.who.get(p.id) || 0) + m); p.sums.set(law, (p.sums.get(law) || 0) + m);
  }
  /**
   * Why did they do that? Take away one statute at a time and ask again. An object of:
   * r, act, good: who did what;  code: the act and good as one number;  choice: what they chose;  key: what makes two choices the same;
   * value: what it is worth, and per: for how long (block day week unit once);  bits: the statutes that touched it;
   * again: decide afresh, reading this.book afresh too;  worth(alt): what the alternative is worth to them under today's laws;
   * tell(alt): the act they would have done instead, as a word;  lapsed: false where only a law in force can be the reason.
   * Returns [{ law, instead, gain, joint? }] for laws in force. If there are none, the changes of this Monday are asked, and only the log hears of it.
   */
  because(q) {
    const B = this.book, res = [], stamp = this.stamp, { key, again, bits, value } = q, mine = key(q.choice); if (B.off !== -1) return res;
    const gain = w => Math.round((value - (Number.isFinite(w) ? w : 0)) * 10) / 10, record = (law, alt) => { res.push({ law, instead: q.tell(alt), gain: gain(q.worth(alt)) }); };
    if (bits & B.news) {
      const ask = off => { B.off = off; this.stamp = ++this.serial; const alt = again(); B.off = -1; this.stamp = stamp; return alt; };
      let last = null; for (const l of B.statutes) if (l.news && bits & (1 << l.bit)) { last = l; const alt = ask(l.bit); if (key(alt) !== mine) record(l.id, alt); }
      if (!res.length && last) { const alt = ask(-2); if (key(alt) !== mine) {           // several laws, any one of them enough: name each that would do it alone
          let n = 0; for (const l of B.statutes) if (n < 4 && l.news && bits & (1 << l.bit)) { B.only = l.bit; const x = ask(-3); if (key(x) === mine) { record(l.id, alt); res[n++].joint = true; } } if (!n) { record(last.id, alt); res[0].joint = true; } } }
    }
    if (!res.length && this.was.length && this.rec.on && q.lapsed !== false) this.lapsed(q, mine, gain);
    B.bits = bits; return res;
  }
  /** Would they have done it under last week's laws? The old books stand apart, and so do the sums worked out while they are open: asking leaves no trace. */
  lapsed({ r, act, good, code = -1, key, again, worth, tell, per }, mine, gain) {
    const N = this.notes, once = r.id * this.codes + Math.max(0, code); if (N.lapsed.has(once)) return; N.lapsed.add(once);
    const B = this.book, stamp = this.stamp, heard = this.announced, { v, vs } = r, views = this.F.map(f => f.view), known = code >= 0 ? r.know[code] : 0, laws = [];
    const fresh = (book, words) => { this.book = book; this.announced = words; this.stamp = ++this.serial; r.vs.fill(-1); for (const f of this.F) f.view = []; };
    r.v = new Float64Array(this.NG); r.vs = new Int32Array(this.NG); if (code >= 0) r.know[code] = 1;                        // they had the idea by now; the question is the law
    for (const w of this.was) { fresh(w.book.follow(B), w.announced); const alt = again(); if (key(alt) === mine) continue; const instead = tell(alt); fresh(B, heard); laws.push({ law: w.law, change: w.change, instead, gain: gain(worth(alt)) }); }
    this.book = B; this.announced = heard; this.stamp = stamp; r.v = v; r.vs = vs; this.F.forEach((f, i) => { f.view = views[i]; }); if (code >= 0) r.know[code] = known;
    if (laws.length) this.tellWhy(r, act, good, laws, per);
  }

  // ---- time -----------------------------------------------------------------------
  stepSlot() {
    const h = this.slot; if (h === 0) this.dawn(); if (H.slot !== null) H.slot(this, h);
    this.returnLoans(); this.openShops(h); this.callAtHomes(h); this.strangersOut(h); this.homeCost = this.recipes.map(c => c.ins.reduce((s, [i, q]) => s + q * this.street[i] * 1.1, 0));
    // whoever queued early goes first, then a seeded shuffle
    const o = this.order; for (let i = o.length - 1; i > 0; i--) { const j = (this.rnd() * (i + 1)) | 0, t = o[i]; o[i] = o[j]; o[j] = t; }
    const early = o.filter(i => this.R[i].prio > 0); for (const i of early) { this.act(this.R[i], h); this.R[i].prio = 0; }
    for (const i of o) if (!early.includes(i)) this.act(this.R[i], h);
    if (h === 9) this.supper(); if (this.rec.on) this.tellSlot(h);
    this.slot++; if (this.slot === 12) { this.slot = 0; this.day++; if (this.day % 7 === 0) { this.rec.when('dusk'); this.endWeek(); this.rec.when(); } }
  }
  openShops(h) {
    this.offers = []; this.opensNext = this.F.some(f => f.open[(h + 1) % 12] && !f.open[h] && f.retail && !f.kind.venue);
    const D = this.D, T = this, N = this.notes; this.noisy = D.PLACES.map((p, i) => this.rowdy[i] > 14); for (let i = 0; i < this.rowdy.length; i++) { this.rowdy[i] *= 0.5; N.din[i] = this.noisy[i] ? this.F.findIndex(f => f.kind.venue && f.at === i) : -1; }
    this.G.forEach((g, i) => { if (g.din && this.wild[i] > g.din) this.noisy[(this.day + h) % (this.inTown + 1)] = true; });
    for (const f of this.F) {
      if (!f.open[h]) continue; const who = this.R[f.paper], own = this.R[f.purse], crew = f.staff.length; f.serve = SERVE; if ((this.book.any('work') || this.book.any('roam')) && crew) { let n = 0; for (const i of f.staff) if (this.R[i].jail > 0 || this.offDuty(this.R[i], f, h)) n++; f.serve = Math.max(4, SERVE * (1 + crew - n) / (1 + crew)); }
      if (f.kind.loud) { this.noisy[f.at] = true; N.din[f.at] = f.id; }
      this.commit('operate', who, f.mine[0].out, f.mine[0].out, 1, 0, f.place, 0, f.kind.loud || 0, own); if (this.rec.on) this.tellShelves(f, false);
      for (const c of f.mine) {
        const g = c.out; if (f.stock[g] < 1) continue; const e = this.deal(who, g, f.price[g], h, f.place, {}, 'sell', own); if (e.net <= 0) continue; if (this.book.active) this.pitch(own, who, g, f.price[g], h, f.place, 'sell', e);
        if (this.rec.on) this.tellPrice(own, f, g, e);
        this.offers.push({ g, label: e.label, verb: e.verb, covert: e.covert, price: e.price, at: f.at, place: f.place, by: own, who, f, dead: -1, n: Math.floor(f.stock[g]), served: 0,
          sell(q, p, cv) { this.n -= q; f.stock[g] = Math.max(0, f.stock[g] - q); f.sold[g] += q; f.soldAt[h] += q; own.money += q * p; T.commit(this.verb, who, g, this.label, q, p, f.place, cv, 0, own); } });
      }
    }
    if (D.TOWN.shipDays.includes(this.day % 7) && h >= 3 && h <= 8) for (let g = 1; g < this.NG; g++) {
      if (this.shipStock[g] < 1) continue; const base = this.abroad(g) * D.TOWN.shipIn;
      this.offers.push({ g, label: g, verb: 'import', covert: 0, price: base, at: this.quay & 3, place: this.quay, by: this.anyone, who: this.anyone, f: null, dead: -1, n: Math.floor(this.shipStock[g]), served: 0,
        sell(q) { this.n -= q; T.shipStock[g] -= q; T.imports[g] += q; } });
    }
    this.taps = this.offers.filter(o => o.f && o.f.kind.venue);
  }
  /** Is there a ship at the quayside? She lies over until the small hours. */
  inPort(h) { const S = this.D.TOWN.shipDays; return S.includes((h <= 2 ? this.day + 6 : this.day) % 7); }
  /** Would this hand rather stay at home than break or pay the law on working now, or on being out of doors to get there? */
  offDuty(r, f, h) { const B = this.book, a = B.assess('work', r, 0, 1, f.wage, h, f.place, 0, 0); let cost = a.penalty - a.push - a.money * 2.2; if (B.any('roam')) cost -= this.outside(r, h, f.place).net; return cost > f.wage * 2.2 - 1; }
  /**
   * What the law makes of being seen out of doors there at that hour: { a, cv, net }. People walk openly, by day and by night, so that
   * tolls are paid and rewards drawn; only in the dark, and only where it is forbidden, do they keep to the shadows.
   */
  outside(r, h, place) {
    const B = this.book, a = B.assess('roam', r, 0, 1, 0, h, place, 0, 0), n = a.money + a.push - a.penalty; if (!a.illegal || !NIGHT(h)) return { a, cv: 0, net: n };
    const b = B.assess('roam', r, 0, 1, 0, h, place, 1, 0), m = b.money + b.push - b.penalty; return m > n ? { a: b, cv: 1, net: m } : { a, cv: 0, net: n };
  }
  /** Ships do not carry what would not keep. */
  carried(g) { return !g.coin && !g.service && !(g.food && g.shelf < 30); }
  /** Ordinary price in the wide world this week. */
  abroad(g) { return this.G[g].base * this.world[g]; }
  /** Strangers ashore eat once, then drink until the money or the drink runs out. */
  strangersOut(h) {
    const B = this.book, watched = B.any('roam');
    for (const s of this.strangers) {
      if (s.money < 3 || !(h >= 8 || h <= 1 || h === 5)) continue; let b = null, bv = 0;
      for (const o of this.offers) { const G = this.G[o.g]; if (o.n < 2 || o.price * 2 > s.money || (h === 5 ? !G.food || G.live : !G.fun || G.food)) continue; const l = this.toll(s, o, 2), v = (h === 5 ? 9 : G.fun * 9) - o.price + (l ? (l.money + l.push - l.penalty) / 2 : 0) + (watched ? this.outside(s, h, o.place).net / 2 : 0); if (v > bv) { bv = v; b = o; } }
      if (!b) continue; if (watched) this.commit('roam', s, 0, 0, 1, 0, b.place, this.outside(s, h, b.place).cv, 0);
      const q = this.take(s, b, h === 5 ? 1 : 2); if (q < 1) continue; s.stock[b.g] = 0; this.stir(b.at, q * (this.G[b.g].brew || 0));
    }
    for (let p = 0; p < this.rowdy.length; p++) if (this.rowdy[p] > 24 && this.rnd() < 0.2 + this.rowdy[p] / 200) {
      const near = this.R.filter(r => r.home === p); if (!near.length) continue; this.count[AX.brawl * this.NG]++; const inn = this.notes.din[p] >= 0 ? this.F[this.notes.din[p]]?.purse ?? null : null;
      for (let i = 0; i < 9; i++) { const r = near[(this.rnd() * near.length) | 0]; r.fatigue = Math.min(16, r.fatigue + 1); this.feel(r, -2.5, 'brawls', { other: inn }); }
    }
  }
  /** Strong drink makes a place loud, and then rough. */
  stir(quarter, q) { this.rowdy[quarter] += q; this.sum.rowdy += q; }
  dawn() {
    const D = this.D, T = D.TOWN, wd = this.day % 7, rec = this.rec; rec.when('dawn'); this.stamp = ++this.serial; if (rec.on) this.tellDawn();
    if (this.was.length && this.day >= this.was[0].until) this.was = [];
    const ended = this.crises.filter(c => this.day >= c.until); if (ended.length) { this.crises = this.crises.filter(c => this.day < c.until); this.setDials(); if (ended.some(c => c.duty)) this.setLaws(); }
    const B = this.book, due = B.newDay(this.day); for (const l of due) this.settleDuty(l); if (H.dawn !== null) H.dawn(this);
    B.load += 0.5 * (Math.min(1, T.catches * this.n / 200 / Math.max(1, this.crimes)) - B.load); if (B.load > 0.99) B.load = 1; this.crimes = 0; this.countHomes();
    if (wd === 0) {
      for (const c of this.crises) if (c.bill && this.owed > 1) { const b = this.owed * c.bill; this.chest(-b, 'bill', c.duty?.[0]?.id ?? null); this.sum.billed += b; }
      this.chest(-T.upkeep * this.n / 200, 'upkeep'); if (B.enacted) this.chest(-T.perLaw * B.enacted, 'laws');
    }
    B.broke = this.treasury <= -this.credit;
    if (this.day) for (let h = 0; h < 12; h++) { this.free[h] += 0.2 * (this.freeNow[h] / this.n - this.free[h]); this.freeNow[h] = 0; }
    this.prices(); this.nature();
    if (T.shipDays.includes(wd)) for (let g = 1; g < this.NG; g++) {
      if (!this.carried(this.G[g])) continue; const all = this.imports[g] >= this.shipPlan[g] - 1; this.shipPlan[g] = all ? Math.min(300, this.shipPlan[g] * 1.6) : Math.max(20, this.shipPlan[g] * 0.8);
      this.shipStock[g] = Math.floor(this.shipPlan[g]) + this.shipExtra[g]; this.imported[g] += this.imports[g]; this.imports[g] = 0;
    }
    for (const f of this.F) this.manage(f); this.goingWage(); for (const r of this.R) { r.worked = 0; this.chores(r); }
    this.lodge(); this.fail(); this.blaze(); this.gossip(); this.witness(); this.temper();
    for (const s of this.strangers) if (wd === 0) { s.money = this.dial.purse; s.wary = 0; }
    if (rec.on) this.tellMorning(); rec.when();
  }
  /** A duty that is counted has come to its reckoning: who was told to do something, and has not? */
  settleDuty(l) {
    const B = this.book; if (H.duty !== null && H.duty(this, l)) return; for (const r of this.R) { const home = B.home(r); if (!B.covers(l, r, home) || (l.last.get(r.id) || 0) >= l.limit - 1e-9) continue; const p = 0.4 * l.enforce * B.load; this.crimes += p; if (this.rnd() < p) this.punish(r, r, l.goodSet ? [...l.goodSet][0] : 0, { fine: l.fine, key: l.key }, l.on.verb[0], home); }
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
        const c = this.abroad(g) * T.shipIn, a = this.book.assess('import', this.anyone, g, 8, c, 5, this.quay, 0, 0), land = clamp(a.illegal ? G.base * 3 : c - a.money / 8, G.base * 0.5, G.base * 3); if (land < this.street[g] || this.through[g] > 0.35) this.street[g] += 0.3 * (land - this.street[g]);   // dear to land, but only dear to buy if somebody is buying
      }
      this.lack[g] = 0; this.offered[g] = this.sold[g] = 0;
      if (this.day % 7 === 0) { this.drift[g] = clamp(this.drift[g] + (this.rnd() - 0.5) * 0.16 + (1 - this.drift[g]) * 0.2, 0.7, 1.35); } this.world[g] += 0.35 * (this.drift[g] * (this.dial.world[this.names[g]] ?? 1) - this.world[g]);
    }
  }
  nature() {
    const told = this.rec.on;
    for (let g = 1; g < this.NG; g++) {
      const G = this.G[g]; let gone = 0;
      if (G.shelf) { const k = 1 - 0.7 / G.shelf; if (G.shelf <= 30) for (const r of this.R) if (r.stock[g] > 0) { const q = Math.floor(r.stock[g] * k + 0.5); gone += r.stock[g] - q; r.stock[g] = q; } for (const f of this.F) { gone += f.stock[g] * (1 - k); f.stock[g] *= k; } gone += this.store[g] * (1 - k); this.store[g] *= k; if (told && gone > 0) this.rec.loss({ good: g, n: gone, why: 'spoiled' }); }
      if (!G.wild) continue; let hunters = 0; for (let i = 1; i < this.NG; i++) if (this.G[i].hunts === this.names[g]) for (const r of this.R) hunters += r.stock[i];
      const w = this.wild[g], K = G.wild.k * (this.dial.room[this.names[g]] ?? 1); this.wild[g] = Math.max(8, w + w * G.wild.grow * (1 - w / K) * (w > K ? 0.5 : 1) - Math.min(w * 0.2, hunters * 0.5 * w / (w + 1100)));
      if (G.eats) { const i = this.names.indexOf(G.eats); let ate = 0; for (const f of this.F) { const e = Math.min(f.stock[i] * 0.6, w * 0.0125 * 7 / this.F.length); f.stock[i] -= e; this.sum.eaten += e; ate += e; } if (told && ate > 0) this.rec.loss({ good: i, n: ate, why: 'vermin' }); }
    }
  }
  /** Out of work and wanting some. Those with a calling want none. */
  seeking(r) { return r.job < 0 && r.firm < 0 && !(r.lets > 2) && !r.leisure && !(r.jail > 0) && !r.post; }
  /** When hands are scarce the going wage creeps up. */
  goingWage() {
    const T = this.D.TOWN; let idle = 0; for (const r of this.R) if (this.seeking(r)) idle++;
    const u = idle / this.n; this.idle = idle; this.wage += 0.06 * (clamp(T.wage * (1 + (0.1 - u) * 2.5), T.wageMin, T.wageMax) - this.wage);
  }
  endWeek() {
    const R = this.R, T = this.D.TOWN, NG = this.NG, f1 = x => Math.round(x * 10) / 10, s = this.sum; if (this.rec.on) this.tellWeek();
    const w = { week: this.day / 7, treasury: f1(this.treasury), trust: f1(this.trust()), content: R.filter(r => r.trust > 50).length, n: {}, who: {}, wild: {}, stock: {}, street: {}, price: {}, open: {}, imports: {},
      jobs: R.filter(r => r.job >= 0).length, working: R.filter(r => r.job >= 0 || r.firm >= 0 || r.lets > 2).length, wage: Math.round(this.wage * 100) / 100,
      money: Math.round(R.reduce((a, r) => a + r.money, 0)), poor: R.filter(r => r.money < 5).length, starving: R.filter(r => r.hunger >= 2).length, rough: R.filter(r => r.house < 0).length, jailed: R.filter(r => r.jail > 0).length, mood: {}, laws: {}, store: {} };
    this.lastPaid.clear(); for (const [k, x] of this.reckon) { let n = 0, s = 0; for (const m of x.who.values()) if (m > 0) { n++; s += m; } if (n) this.lastPaid.set(k, { n, sum: s }); w.laws[k] = { paid: f1(x.paid), taxed: f1(x.taxed), fines: f1(x.fines), people: x.who.size }; } this.reckon.clear(); this.store.forEach((q, g) => { if (q >= 1) w.store[this.names[g]] = Math.round(q); });
    this.owed = s.dodged; for (const k of Object.keys(s)) { w[k] = f1(s[k]); s[k] = 0; } for (const [k, v] of Object.entries(this.mood)) w.mood[k] = f1(v / this.n); this.mood = {};
    const tot = this.H.filter(x => x.owner >= 0 && x.folk.length); w.rents = tot.length ? f1(tot.reduce((a, x) => a + x.ask / x.beds, 0) / tot.length) : 0; w.arrears = f1(this.H.reduce((a, x) => a + x.arrears, 0)); w.empty = this.H.filter(x => !x.folk.length && !x.burnt).length;
    for (let k = 0; k < this.codes; k++) if (this.count[k]) { const g = k % NG, a = (k - g) / NG, q = this.G[g].coin ? ACTIONS[a] : ACTIONS[a] + ':' + this.names[g]; w.n[q] = f1(this.count[k]); w.who[q] = this.who[k]; }
    if (!this.book.active) for (let k = 0; k < this.codes; k++) this.common[k] = this.who[k] > this.n * 0.05 ? 1 : 0;       // what everybody knows how to do
    this.names.forEach((k, g) => { if (this.G[g].wild) w.wild[k] = Math.round(this.wild[g]); w.stock[k] = Math.round(R.reduce((a, r) => a + r.stock[g], 0)); const ms = this.F.filter(f => f.mine.some(c => c.out === g)); if (ms.length) w.price[k] = Math.round(ms.reduce((a, f) => a + f.price[g], 0) / ms.length * 100) / 100; w.street[k] = Math.round(this.street[g] * 100) / 100; w.imports[k] = this.imported[g] + this.imports[g]; this.imported[g] = 0; });
    for (const f of this.F) { const o = []; f.open.forEach((x, i) => { if (x) o.push(i * 2); }); (w.open[f.kind.kind] ||= []).push(o.join(',') + '@' + this.D.PLACES[f.at].name); }
    this.weeks.push(w); this.count.fill(0); this.who.fill(0); for (const r of R) { r.old = r.ledger; r.ledger = new Map(); } this.refriend();
    const revolt = w.trust < T.revolt, debts = this.weeks.slice(-this.D.TOWN.grace).map(x => -x.treasury); this.over ||= debts.length === this.D.TOWN.grace && debts.every(x => x > 0) && debts.at(-1) > 0.8 * debts[0] ? 'bankrupt' : w.starving >= T.famine * this.n ? 'famine' : revolt && this.lastRevolt ? 'run out of town' : null; this.lastRevolt = revolt;
  }
  /** Weeks, or part of one: run(1 / 7) is a day. */
  run(weeks) { for (let i = Math.round(weeks * 84); i > 0; i--) this.stepSlot(); return this; }
  /** FNV-1a over every number that matters. Never the log or the old books: recording changes nothing. */
  hash() {
    let h = 0x811c9dc5; const f = new Float64Array(1), b = new Uint8Array(f.buffer), put = x => { f[0] = x; for (let i = 0; i < 8; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193); } };
    this.s.forEach(put); [this.day, this.slot, this.treasury, this.wage].forEach(put); for (const a of [this.store, this.street, this.wild, this.through, this.free, this.shipPlan, this.world]) a.forEach(put);
    for (const r of this.R) { [r.money, r.hunger, r.fatigue, r.bored, r.out, r.home, r.house, r.job, r.firm, r.act, r.trust, this.trades.indexOf(r.trade), r.jail, r.wary].forEach(put); r.stock.forEach(put); for (const [j, a] of r.ties) { put(j); put(a); } }
    for (const x of this.F) { [x.at, x.place, x.paper, x.purse, x.pot, x.staff.length, x.wage].forEach(put); for (const a of [x.open, x.stock, x.price, x.dem]) a.forEach(put); }
    for (const x of this.H) [x.owner, x.ask, x.arrears, x.burnt, x.folk.length].forEach(put); return (h >>> 0).toString(16).padStart(8, '0');
  }
}
Object.assign(Town.prototype, people, counter, firms, homes, talk);
export const makeTown = opt => new Town(opt);

// ---- a copy of the town ------------------------------------------------------------------------------------------------
// Every field of Town is in one of these lists, or is copied by hand below. tests/town/fork.test.mjs fails if one is forgotten.
const SAME = 'D names G NG Z no standing kin recipes staple daily fuel service inTown larders isLarder wilds lives treats goods everything stalls quay desk counter grounds skip codes n anyone trades constable player'.split(' ');
const PLAIN = 'day slot treasury credit wage serial stamp crimes idle owed duties over lastRevolt'.split(' ');
const LISTS = 's street through offered sold lack wild drift world store shipPlan shipStock shipExtra imports imported free freeNow rowdy order count who seen common announced tempted crowd weeks'.split(' ');
const map = (m, f) => new Map([...m].map(([k, v]) => [k, f(v)])), all = (o, ...keys) => { for (const k of keys) o[k] = o[k].slice(); return o; };
/** An independent town with the same future and nobody writing it down. Only between days, when stalls are packed and nothing is half done. */
export function forkTown(t) {
  if (t.slot !== 0) throw new Error('forkTown: only between days');
  const T = Object.create(Town.prototype); for (const k of [...SAME, ...PLAIN]) T[k] = t[k]; for (const k of LISTS) T[k] = t[k].slice();
  T.sum = { ...t.sum }; T.mood = { ...t.mood }; T.dial = structuredClone(t.dial); T.crises = t.crises.map(c => structuredClone(c)); T.firsts = new Set(t.firsts);
  T.lastPaid = map(t.lastPaid, x => ({ ...x })); T.reckon = map(t.reckon, x => ({ ...x, who: new Map(x.who) })); T.schemes = map(t.schemes, x => ({ ...x, laws: x.laws.slice(), followers: x.followers.map(f => ({ ...f })) })); T.sins = t.sins.map(x => ({ ...x }));
  T.R = t.R.map(r => ({ ...all({ ...r }, 'stock', 'bred', 'friends', 'know', 'did', 'mused', 'told', 'v', 'vs'), ties: new Map(r.ties), permits: new Set(r.permits), wish: new Map(r.wish), sums: new Map(r.sums), caught: new Map(r.caught), from: new Map(r.from), ledger: map(r.ledger, e => ({ ...e })), old: map(r.old, e => ({ ...e })), asks: r.asks && r.asks.slice(), stall: null, tag: r.tag && { ...r.tag } }));
  T.strangers = t.strangers.map(r => ({ ...r, stock: r.stock.slice(), permits: new Set(r.permits), ties: new Map(r.ties), friends: r.friends.slice() }));
  T.F = t.F.map(f => ({ ...all({ ...f }, 'staff', 'open', 'usual', 'stock', 'price', 'dem', 'sold', 'unmet', 'paid', 'soldAt'), view: [], need: f.need && { ...f.need } })); T.H = t.H.map(x => ({ ...x, folk: x.folk.slice() }));
  T.book = t.book.copy(); T.book.town = T; T.was = t.was.map(w => { const book = w.book.copy(); book.town = T; return { ...w, book }; }); T.loans = t.loans.map(x => ({ ...x, ids: x.ids && x.ids.slice(), ref: 0 }));
  T.offers = []; T.taps = []; T.noisy = []; T.opensNext = false; T.homeCost = null; T.scratch = new Float64Array(t.codes); T.all = false; T.novel = { ...t.novel, x: null }; T.wished = { ...t.wished }; T.rec = nullRecorder(); T.notes = blankNotes(T); return T;
}
