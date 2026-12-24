// How people feel about each other and the magistrate, how an idea starts with one of them and spreads, who tells the constable,
// and what the log is told. Methods of Town, mixed in by sim/engine.js. The tell... methods below write records (CONTRACTS.md 7.3)
// and nothing else: whoever calls them asks this.rec.on first, and what they remember is in this.notes, which decides nothing.
import { AX, ACTIONS, ROUGH, SAID, clamp } from './data.js';
import { errand } from './laws.js';

/** What the log needs to remember from one record to the next. A fork starts with a blank one. */
export const blankNotes = t => ({ known: false, lapsed: new Set(), firsts: new Set(), line: new Map(), trust: null, missed: new Uint8Array(t.n), worked: new Uint8Array(t.n), held: new Uint8Array(t.n * t.NG),
  shelf: new Map(), quoted: new Map(), named: new Map(), queues: new Map(), ship: new Map(), homes: [], fate: new Map(), roofless: new Set(), woken: new Set(), din: [], wrong: 0 });
const FRIEND = 0.15, SOURCES = 'born caught bought stolen';
const NOBODY = {};
/** How many false reports are found out, where the law sets a fine on them. */
const FOUND = 0.5;

export default {
  // ---- ties ------------------------------------------------------------------
  befriend() {
    const n = this.n, add = (a, b, v) => { if (a !== b && !this.R[a].ties.has(b)) { this.R[a].ties.set(b, v); this.R[b].ties.set(a, clamp(v + (this.rnd() - 0.5) * 0.3, -1, 1)); } };
    for (const r of this.R) {
      if (r.house >= 0) for (const j of this.H[r.house].folk) if (j > r.id) add(r.id, j, 0.5 + this.rnd() * 0.4);
      const mates = r.job >= 0 ? this.F[r.job].staff : []; if (mates.length > 1) add(r.id, mates[(this.rnd() * mates.length) | 0], 0.3 + this.rnd() * 0.4);
      for (let k = 0; k < 2; k++) add(r.id, (this.rnd() * n) | 0, 0.25 + this.rnd() * 0.6); if (this.rnd() < 0.4) add(r.id, (this.rnd() * n) | 0, -0.3 - this.rnd() * 0.5);
    }
    this.refriend(); this.schemes = new Map(); this.tempted = new Uint16Array(this.codes); this.crowd = new Float64Array(this.codes); this.sins = [];
  },
  refriend() { for (const r of this.R) r.friends = [...r.ties].filter(([, a]) => a > FRIEND).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 5).map(([j]) => j); },
  bond(a, b) { return a === b ? 1 : a.id < 0 || b.id < 0 ? 0 : a.ties.get(b.id) ?? (a.house >= 0 && a.house === b.house ? 0.2 : a.job >= 0 && a.job === b.job ? 0.1 : 0); },
  /** why: what came between them, or brought them together, in a word or two for the log. */
  warm(a, b, d, why) {
    if (a === b || a.id < 0 || b.id < 0 || (a.ties.size > 12 && !a.ties.has(b.id))) return; const was = a.ties.get(b.id) ?? 0, now = clamp(was + d, -1, 1); a.ties.set(b.id, now); b.ties.set(a.id, clamp((b.ties.get(a.id) ?? 0) + d * 0.7, -1, 1));
    if (this.rec.on) { const turned = was <= FRIEND && now > FRIEND ? 'friends' : was >= -FRIEND && now < -FRIEND ? 'rivals' : null; if (turned) this.rec.bond({ a: a.id, b: b.id, now, turned, why }); }
  },
  /** Would this buyer be let in on a quiet sale? */
  trusted(r, by) { if (by.id < 0 || r.id < 0) return true; const b = this.bond(by, r); return b >= 0 && (b > FRIEND || r.honesty < 0.65 || r.daring > 0.7); },

  // ---- ideas --------------------------------------------------------------------
  /**
   * A new use for a law has just become attractive to r. Have they thought of it? The chance is shared out among everyone who is
   * tempted, so about one person a day has the first idea, however many could. Later inventors are rare: most people copy.
   */
  idea(r, code, gain) {
    if (r.know[code]) return true; this.tempted[code]++; const crowd = this.crowd[code]; if (!crowd || gain < 0.3) return false;
    const p = 1.1 * (0.2 + 1.6 * r.wit * r.wit) * Math.min(1, 0.4 + gain / 10) / Math.max(1.3, crowd) * (this.schemes.has(code) ? 0.12 : 1); if (this.rnd() >= p) return false;
    r.know[code] = 2; r.from.set(code, -1); r.vs.fill(-1); return true;
  },
  /** Someone really did it, because of a law in force. First of all, or after whom? per: what `gain` covers. */
  adopt(r, a, g, laws, gain, per) {
    const code = a * this.NG + g, had = r.did[code], rec = this.rec; r.did[code] = this.day; if (!laws.length) return; const act = ACTIONS[a]; let scheme = null, first = false;
    if (r.know[code] !== 2) { if (!this.firsts.has(code)) { this.firsts.add(code); first = true; } }         // first: nobody in town had done this because of a law
    else {
      scheme = code; const s = this.schemes.get(code), from = r.from.get(code) ?? -1;
      if (!s) { this.schemes.set(code, { code, act, good: this.good(g), laws: laws.map(l => l.law), by: r.id, day: this.day, followers: [] }); first = true; if (rec.on) rec.idea({ scheme, act, good: g, who: r.id, from: -1, nth: 1, law: laws[0].law }); }
      else if (had === -99 && s.by !== r.id) { s.followers.push({ who: r.id, from, day: this.day }); if (rec.on) rec.idea({ scheme, act, good: g, who: r.id, from, nth: s.followers.length + 1, law: laws[0].law }); }
    }
    if (rec.on) this.tellWhy(r, act, g, laws, per, first, scheme);
  },
  use(r, a, g) { if (r.did) r.did[a * this.NG + g] = this.day; },
  /** At daybreak: friends of people who are doing well out of something hear how it is done. Rivals in the same trade look over the wall. */
  gossip() {
    const live = this.tempted, crowd = this.crowd; for (let c = 0; c < this.codes; c++) if (live[c] || crowd[c]) { crowd[c] = Math.max(live[c], crowd[c] * 0.8); if (crowd[c] < 0.15) crowd[c] = 0; } live.fill(0); if (!this.book.active) return;
    for (const [code, s] of this.schemes) {
      const on = r => this.day - r.did[code] <= 3; let count = 0; for (const r of this.R) if (on(r)) count++; if (!count) continue; const talk = count > this.n * 0.2 ? 0.05 : 0;
      for (const r of this.R) {
        if (r.know[code]) continue; for (const [j, a] of r.ties) { const f = this.R[j]; if (a <= 0 || !on(f) || this.rnd() >= 0.6 * a * (0.5 + r.wit)) continue; r.know[code] = 2; r.from.set(code, j); break; }
        if (!r.know[code] && r.firm >= 0) for (const f of this.F) if (f.purse !== r.id && f.kind === this.F[r.firm].kind && on(this.R[f.purse]) && this.rnd() < 0.3) { r.know[code] = 2; r.from.set(code, f.purse); break; }
        if (!r.know[code] && talk && this.rnd() < talk) { const seen = this.R.find(f => on(f) && f.home === r.home); if (seen) { r.know[code] = 2; r.from.set(code, seen.id); } } if (r.know[code]) r.vs.fill(-1);
      }
      // honest people who see others do well out of a law feel like fools
      const annoy = Math.min(1, count / (this.n * 0.25)); for (const r of this.R) if (!on(r) && r.ties.size) this.feel(r, -0.55 * r.honesty * annoy, 'cleverer neighbours', { law: s.laws[0], other: s.by });
    }
  },

  /** For the page: who is this, and what do they need most? A person without a roof has street 0, number 0. */
  about(id) {
    const r = this.R[id], x = r.house >= 0 ? this.H[r.house] : null, needs = [['food', r.hunger * 4 + (this.foodIn(r) < 1 ? 3 : 0)], ['sleep', r.fatigue * 0.5], ['company', r.bored * 0.4], ['money', r.money < 10 ? 5 : 0], ['a roof', x ? 0 : 9]];
    let want = needs[0]; for (const w of needs) if (w[1] > want[1]) want = w;
    return { id, name: r.name, role: r.role, trade: r.trade, home: { street: x?.street ?? 0, number: x?.number ?? 0 }, age: r.age, wants: want[0], money: r.money, trust: Math.round(r.trust), friends: r.friends.slice(),
      rivals: [...r.ties].filter(([, a]) => a < -FRIEND).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([j]) => j), jail: r.jail, named: r.named };
  },

  // ---- the constable ----------------------------------------------------------------
  /** A breach nobody caught is judged tomorrow, perhaps under a new book, so it keeps names and the law's key, never positions. */
  sin(r, p, verb, g, a, covert, place) { if (this.sins.length < 400) this.sins.push({ who: r.id, payer: p.id, verb, g, covert, place, key: a.key, fine: a.fine, enforce: a.enforce }); },
  /** Somebody saw. Friends keep quiet, enemies do not, and a reward helps anybody's memory. */
  witness() {
    const B = this.book, seen = new Set(), list = this.sins, told = this.rec.on; this.sins = [];
    for (const s of list) {
      const r = this.R[s.who], l = B.law(s.key); if (seen.has(r.id) || seen.size > 40 || this.rnd() > (s.covert ? 0.35 : 0.6)) continue; const ties = [...r.ties.keys()], w = this.R[this.rnd() < 0.5 && ties.length ? ties[(this.rnd() * ties.length) | 0] : (this.rnd() * this.n) | 0]; if (w === r) continue; seen.add(r.id);
      if (l === undefined) continue;                                                                       // struck out since: there is nothing to report
      const b = this.bond(w, r), a = B.assess('report', w, 0, 1, 0, 5, this.desk, 0, 0), pay = a.money + a.push - a.penalty, base = pay * 0.5 + w.honesty * 1.7 + (w.trust - 50) * 0.02, urge = base - b * 2.2;
      if (urge > 1) { const paid = this.commit('report', w, 0, 0, 1, 0, this.desk, 0, 0); this.tally(AX.report, w, 0, 1); this.warm(r, w, -0.5, 'report'); if (told) this.rec.report({ who: w.id, about: r.id, act: this.say(s.verb), law: l.statute, paid: Math.max(0, paid), true: true }); if (this.rnd() < 0.7 * s.enforce) this.punish(r, this.R[s.payer] ?? r, s.g, s, s.verb, s.place, w.id); }
      else if (base > 1) { this.count[AX.shelter * this.NG]++; this.warm(r, w, 0.06, 'kept quiet'); if (told) this.rec.saw({ who: w.id, about: r.id, act: this.say(s.verb), law: l.statute, forgone: Math.max(0, a.money) }); }
    }
    if (!B.any('report') || !B.active || this.no.has('falseReport')) return; const code = AX.falseReport * this.NG;
    // where a false one costs something, the clerk asks the neighbours, and finds out about half of them
    const oath = () => this.book.by.report?.find(l => l.on.sworn && !this.book.asleep(l));
    const gains = r => { const a = this.book.assess('report', r, 0, 1, 0, 5, this.desk, 0, 0), l = oath(), won = l ? (1 - FOUND) * a.money - this.book.fear(l.fine, r, FOUND) : a.money; return won - a.penalty - 1 - r.honesty * 6; };
    for (const r of this.R) {
      B.bits = 0; const gain = gains(r); if (gain <= 0 || r.id % 3 !== this.day % 3 || !(this.can(r, AX.falseReport, 0) || this.idea(r, code, gain))) continue;
      let t = null, tb = 0.1; for (const [j, v] of r.ties) if (v < tb) { tb = v; t = this.R[j]; } if (!t) continue; const laws = this.because({ r, act: 'falseReport', good: 0, code, per: 'once', choice: gain, value: gain, bits: B.bits, key: x => x > 0, again: () => gains(r), worth: () => 0, tell: () => 'say nothing' });
      const l = oath(), caught = l !== undefined && this.rnd() < FOUND; if (l !== undefined && told) this.tellBreach(r, 'falseReport', 0, l, caught);
      if (caught) { this.punish(r, r, 0, { fine: l.fine, key: l.key }, 'falseReport', this.desk); if (told) this.rec.report({ who: r.id, about: t.id, act: null, law: laws[0]?.law ?? null, paid: 0, true: false });
        if (this.tally(AX.falseReport, r, 0, 1)) this.adopt(r, AX.falseReport, 0, laws, gain, 'once'); r.did[code] = this.day; continue; }
      const paid = this.commit('report', r, 0, 0, 1, 0, this.desk, 0, 0); this.warm(t, r, -0.3, 'false report'); this.feel(t, -1.5, 'false reports', { law: laws[0]?.law, other: r.id }); if (told) this.rec.report({ who: r.id, about: t.id, act: null, law: laws[0]?.law ?? null, paid: Math.max(0, paid), true: false }); if (this.tally(AX.falseReport, r, 0, 1)) this.adopt(r, AX.falseReport, 0, laws, gain, 'once'); r.did[code] = this.day; }
  },

  // ---- trust --------------------------------------------------------------------
  /** One person's opinion of the magistrate moves for a reason, and the reason is added up for the paper. law, other: the law and the person behind it, where there is one. */
  feel(r, d, why, { law = null, other = null } = NOBODY) { if (r.trust === undefined) return; const t = clamp(r.trust + d, 0, 100), moved = t - r.trust; this.mood[why] = (this.mood[why] || 0) + moved; r.trust = t; if (this.rec.on && moved !== 0) this.rec.trust({ who: r.id, delta: moved, why, law, other }); },
  trust() { let s = 0; for (const r of this.R) s += r.trust; return s / this.n; },
  temper() {
    let pest = 0; for (let g = 1; g < this.NG; g++) if (this.G[g].pest) pest += this.G[g].pest * Math.max(0, this.wild[g] - this.G[g].wild.k * 1.2) / 1000; const T = this.D.TOWN;
    for (const r of this.R) { if (pest > 0.02) this.feel(r, -pest * (0.6 + 0.8 * r.sloth), 'vermin'); if (this.seeking(r)) this.feel(r, -0.12, 'no work'); if (r.out > 0.3) this.feel(r, -0.35 * r.out, 'fear of empty shelves'); if (this.treasury > T.plenty * this.n) this.feel(r, -Math.min(0.7, 0.25 * (this.treasury / (T.plenty * this.n) - 1)), 'a rich town hall'); this.feel(r, (T.trust - r.trust) * 0.038, 'time'); if (this.book.broke) this.feel(r, -0.8, 'empty treasury'); }
  },

  // ---- what the log is told ----------------------------------------------------------------
  /** An act of law in the log's words. */
  say(verb) { return SAID[verb] ?? verb; },
  /** The spot a record names. r: if it was at somebody's home, whose. */
  spotOf(place, r) { const s = place >> 2 & 31, t = place >> 7 & 31; return s || (r && r.house >= 0 && t === r.street ? this.homeSpot(r) : t); },
  homeSpot(r) { return r.house >= 0 ? this.H[r.house].spot ?? r.street : ROUGH; },
  /** One WHY for each law that is to blame. first: see adopt(). For a law just ended, the first is worked out here. */
  tellWhy(r, act, good, laws, per, first, scheme = null) {
    for (const l of laws) {
      let one = first; if (l.change) { const k = `${l.law} ${l.change} ${act} ${good}`; one = !this.notes.firsts.has(k); this.notes.firsts.add(k); }
      this.rec.why({ who: r.id, act, good, law: l.law, change: l.change ?? null, instead: l.instead, gain: l.gain, per, joint: !!l.joint, first: !!one, scheme }); }
  },
  /** One law's share of a payment or a tax. due: what it came to; paid: what really moved. */
  tellDue(p, l, due, paid, verb, good, n) {
    const { rec, notes } = this, law = l.statute, who = p.id; if (paid !== 0) { rec.treasury({ sum: -paid, why: due > 0 ? 'payment' : 'tax', law, who }); rec.income({ who, source: due > 0 ? 'bounty' : 'cost', sum: paid }); }
    if (due <= 0) return void rec.tax({ who, law, good, n, sum: -paid }); const place = (notes.line.get(law) || 0) + 1; notes.line.set(law, place); rec.claim({ who, law, good, n, act: this.say(verb), paid, owed: due - paid, place });
  },
  tellBreach(r, verb, good, a, caught) { this.notes.wrong++; this.rec.offence({ who: r.id, law: this.book.law(a.key)?.statute ?? null, act: this.say(verb), good, seen: caught }); },
  /** Something comes ashore that a law has a word to say about. due: the duty, whether it was declared or not. */
  tellLanding(r, good, label, n, price, place, covert, p) {
    const B = this.book, bits = B.bits; B.bits = 0; const a = B.assess('import', r, label, n, price, 5, place, 0, 0, p), law = B.statutes.find(l => B.bits & (1 << l.bit))?.id ?? null; B.bits = bits;
    this.rec.landing({ who: r.id, good, n, declared: !covert, due: Math.max(0, -a.money), law });
  },
  /** Both sides of a sale are known: goods, purses, and what it was called. */
  tellSale(seller, buyer, made, named, n, price, place, verb, covert) {
    const rec = this.rec, at = this.spotOf(place, seller.id >= 0 ? seller : undefined), odd = named !== made || covert || verb === 'swap', law = odd ? this.notes.named.get(seller.id * this.NG + made) ?? null : null, by = seller.id === -3 ? -2 : seller.id;
    if (verb === 'swap') rec.swap({ a: by, b: buyer.id, gaveGood: made, gaveN: n, gotGood: null, gotN: null, spot: at, covert: !!covert, law }); else rec.sale({ seller: by, buyer: buyer.id, made, named, n, price, spot: at, covert: !!covert, law });
    if (by !== -2) rec.income({ who: by, source: made === this.service ? 'rent' : 'takings', sum: n * price }); rec.income({ who: buyer.id, source: 'cost', sum: -n * price });
  },
  /** Bought off the ship: money abroad, goods ashore. */
  tellOffShip(r, good, n, price, covert) {
    this.rec.sale({ seller: -2, buyer: r.id, made: good, named: good, n, price, spot: this.spotOf(this.quay), covert: !!covert, law: null }); if (r.id >= 0) this.rec.income({ who: r.id, source: 'cost', sum: -n * price }); this.tellSource(r, good, 'bought', n); this.tellFood(good, 'landed', n); if (covert) return;
    const x = this.notes.ship.get(good) ?? { cargo: Math.round(this.shipStock[good]), price, sold: 0, buyers: [], out: -1 }; this.notes.ship.set(good, x); x.sold += n; if (!x.buyers.includes(r.id)) x.buyers.push(r.id); if (x.out < 0 && x.cargo - x.sold < 1) x.out = this.slot;
  },
  /** Sold to the ship. */
  tellShipped(r, good, n, price, covert) { this.rec.sale({ seller: r.id, buyer: -2, made: good, named: good, n, price, spot: this.spotOf(this.quay), covert: !!covert, law: null }); this.rec.income({ who: r.id, source: 'takings', sum: n * price }); },
  /** Somebody waits at a shop that has more customers than hands; and somebody is served there, perhaps after a wait. */
  tellQueue(f, r) { const { queues } = this.notes; if (!queues.has(f.id)) queues.set(f.id, new Map()); const line = queues.get(f.id); if (!line.has(r.id)) line.set(r.id, { who: r.id, since: this.slot, got: 0 }); },
  tellServed(f, r, n) { const x = this.notes.queues.get(f.id)?.get(r.id); if (x) x.got += n; },
  tellSupper(r, ate, good, from, giver) { const m = this.notes.missed; m[r.id] = ate ? 0 : Math.min(255, m[r.id] + 1); this.rec.supper({ who: r.id, ate, good, from, giver, nights: m[r.id] }); },
  /** The inspector's call, if some law about what people keep sent him. wrong: the count of breaches before he came in. */
  tellInspect(r, home, verb, mask, items, wrong) {
    const B = this.book, law = (B.by[verb] ?? []).find(l => l.i >= B.base && (mask === null || errand.has(mask, l))); if (law) this.rec.inspect({ home, who: r.id, law: law.statute, items, passed: this.notes.wrong === wrong });
  },
  /** from: the firm it was split from, the spot it left, or whoever lost it. */
  tellFirm(f, op, from) { this.rec.firm({ firm: f.id, op, paper: f.paper, purse: f.purse, fee: f.fee, spot: this.spotOf(f.place), from, staff: f.staff.length }); },
  /** The town's food: made, landed, eaten, or handed out of the town store. */
  tellFood(g, how, n) { if (this.G[g].food && n > 0) this.rec.larder({ food: g, [how]: n }); },
  /** Where somebody got a beast, or a thing the town pays for: born, caught, bought or stolen. */
  tellSource(r, g, how, n) { if (r.id >= 0 && n > 0 && SOURCES.includes(how) && (this.G[g].live || this.book.near('surrender', g))) this.rec.source({ who: r.id, good: g, [how]: n }); },
  /** This Monday's changes: what runs loose, and what everybody has, on the day a law begins. */
  tellLaws(before) {
    const now = this.book.statutes.filter(s => s.news).map(s => s.id), began = now.filter(s => !before.includes(s)), ended = before.filter(s => !now.includes(s));
    for (const [laws, when] of [[began, 'lawStart'], [ended, 'lawEnd']]) for (const law of laws) for (const g of this.wilds) if (this.G[g].live) this.rec.loose({ good: g, n: Math.round(this.wild[g]), when, law });
    if (began.length) { for (const r of this.R) this.rec.money({ who: r.id, coins: r.money }); this.tellHeld(); }
  },
  tellHeld() {
    const held = this.notes.held; for (const g of this.goods) { let all = 0; for (const r of this.R) { const n = r.stock[g], k = r.id * this.NG + g; all += n; if (n > 0 || held[k]) this.rec.hold({ who: r.id, good: g, n }); held[k] = n > 0 ? 1 : 0; } this.rec.hold({ who: -1, good: g, n: all }); }
  },
  /** First thing at dawn. The balance is what the chest holds before the day's first coin moves. The first time, also who lives next to whom. */
  tellDawn() {
    const { rec, notes } = this; rec.treasury({ balance: this.treasury }); if (this.day % 7) for (const r of this.R) if (r.worked > 0) notes.worked[r.id]++; if (notes.known) return; notes.known = true; notes.trust = Float64Array.from(this.R, r => r.trust);
    for (const x of this.H) if (x.street) rec.street({ home: x.id, street: x.street, number: x.number, next: this.H[x.id + 1]?.street === x.street ? x.id + 1 : -1 });
    for (const f of this.F) rec.firm({ firm: f.id, op: 'open', paper: f.paper, purse: f.purse, fee: 0, spot: this.spotOf(f.place), staff: f.staff.length });
  },
  /** Last thing at dawn: the state of everything as the day begins. */
  tellMorning() {
    const { rec, notes } = this; for (const g of this.wilds) if (this.G[g].live) rec.loose({ good: g, n: Math.round(this.wild[g]), when: 'dawn', law: null }); for (const r of this.R) rec.money({ who: r.id, coins: r.money });
    const mask = a => a.reduce((m, x, h) => x ? m | 1 << h : m, 0); for (const f of this.F) { rec.hours({ firm: f.id, mask: mask(f.open), usual: mask(f.usual) }); rec.job({ firm: f.id, staff: f.staff.length, wage: f.wage, startSlot: this.firstHour(f) }); }
    for (const x of this.H) { const now = [x.owner, Math.round(x.ask * 10), x.shut, x.burnt > 0, ...x.folk].join(); if (notes.homes[x.id] !== now) rec.house({ home: x.id, folk: x.folk, beds: x.beds, owner: x.owner, ask: x.ask, empty: !x.folk.length, shut: !!x.shut, why: notes.fate.get(x.id) ?? null, burnt: x.burnt > 0 }); notes.homes[x.id] = now; } notes.fate.clear();
    for (const r of this.R) if (r.house < 0 !== notes.roofless.has(r.id)) { rec.house({ who: r.id, roofless: r.house < 0 }); if (r.house < 0) notes.roofless.add(r.id); else notes.roofless.delete(r.id); }
  },
  /** At the end of every two hours; at midnight, also the day's queues and what the ship sold. */
  tellSlot(h) {
    const { rec, notes } = this, T = this.D.TOWN; notes.line.clear(); for (const f of this.F) if (f.open[h]) this.tellShelves(f, true);
    if (h === 3 && T.shipDays.includes(this.day % 7)) for (const g of this.goods) if (this.carried(this.G[g])) rec.price({ good: g, price: this.abroad(g) * T.shipOut });
    if (h !== 11) return; notes.woken.clear(); for (const [id, line] of notes.queues) rec.queue({ firm: id, spot: this.spotOf(this.F[id].place), order: [...line.values()], turnedAway: [...line.values()].filter(x => !x.got).map(x => x.who) }); notes.queues.clear();
    for (const [g, x] of notes.ship) rec.ship({ cargo: { [this.names[g]]: x.cargo }, price: x.price, sold: x.sold, buyers: x.buyers, soldOutSlot: x.out }); notes.ship.clear();
  },
  /** What a shop has as it opens, and after every two hours of trade. soldOutSlot is when the last one went, if it stayed so. */
  tellShelves(f, closing) {
    for (const c of f.mine) {
      const g = c.out, k = f.id * this.NG + g, n = f.stock[g]; let e = this.notes.shelf.get(k); if (!closing) { if (e?.day === this.day) continue; this.notes.shelf.set(k, { day: this.day, out: -1 }); this.rec.stock({ firm: f.id, good: g, open: n, close: n }); continue; }
      e ??= { day: this.day, out: -1 }; e.out = n >= 1 ? -1 : e.out < 0 ? this.slot : e.out; this.rec.stock({ firm: f.id, good: g, close: n, soldOutSlot: e.out }); }
  },
  /** The first price a shop asks that day, and the name it goes by. */
  tellPrice(own, f, g, e) { const k = f.id * this.NG + g; if (this.notes.quoted.get(k) === this.day) return; this.notes.quoted.set(k, this.day); this.rec.price({ seller: own.id, made: g, named: e.label, price: e.price }); },
  tellWeek() {
    const { rec, notes } = this, all = (r, law) => r.sums.get(law) ?? 0; for (const [law, x] of this.reckon) for (const [i, sum] of x.who) rec.ledger({ who: i, law, sum, total: all(this.R[i], law) });
    for (const w of this.was) for (const r of this.R) if (r.sums.has(w.law) && !this.reckon.get(w.law)?.who.has(r.id)) rec.ledger({ who: r.id, law: w.law, sum: 0, total: all(r, w.law) });
    for (const r of this.R) { rec.trust({ who: r.id, old: notes.trust[r.id], new: r.trust }); notes.trust[r.id] = r.trust; const days = notes.worked[r.id] + (r.worked > 0 ? 1 : 0); if (days || r.job >= 0) rec.job({ who: r.id, firm: r.job >= 0 ? r.job : r.firm, daysWorked: days }); } notes.worked.fill(0);
  },
};
