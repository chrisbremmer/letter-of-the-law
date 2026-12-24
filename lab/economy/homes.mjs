// Roofs: who owns them, what they cost, who is put out, who takes them in, and what happens when one catches light.
import { AX } from './actions.mjs';

export default {
  buildHomes(firstFree) {
    const D = this.D, L = D.LETTING, n = this.n; this.H = []; const lords = []; for (let i = 0; i < Math.max(1, Math.round(L.n * n / 200)) && firstFree + i < n; i++) { const r = this.R[firstFree + i]; r.trade = L.trade; r.money += 150; lords.push(r.id); }
    const add = (at, beds, owner) => { const h = { id: this.H.length, at, beds, owner, ask: beds * L.perBed * (0.85 + this.rnd() * 0.3), folk: [], arrears: 0, burnt: 0, shut: 0 }; h.rday = this.houseDay(h); h.rhour = this.houseHour(h); this.H.push(h); return h; };
    const order = this.R.map(r => r.id); for (let i = n - 1; i > 0; i--) { const j = (this.rnd() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t; }
    for (let i = 0; i < n;) { const size = 1 + ((this.rnd() * 4) | 0), h = add((this.rnd() * 3) | 0, Math.max(2, size), this.rnd() < L.share ? lords[(this.rnd() * lords.length) | 0] : -2); for (let k = 0; k < size && i < n; k++, i++) { const r = this.R[order[i]]; r.house = h.id; r.home = h.at; h.folk.push(r.id); } if (h.owner === -2) h.owner = h.folk[0]; }
    for (let i = Math.round(this.H.length * 0.07); i >= 0; i--) add((this.rnd() * 3) | 0, 2 + ((this.rnd() * 3) | 0), lords[(this.rnd() * lords.length) | 0]);
    this.countHomes();
  },
  countHomes() { for (const r of this.R) r.lets = 0; for (const h of this.H) if (h.owner >= 0) this.R[h.owner].lets++; },
  /** Hand over the deeds of n houses, the lived-in one last. */
  deeds(from, to, n) { const own = this.H.filter(h => h.owner === from.id).sort((a, b) => (a.id === from.house) - (b.id === from.house) || a.id - b.id).slice(0, n); for (const h of own) h.owner = to.id; this.countHomes(); return own.map(h => h.id); },
  moveTo(r, id) { if (r.house >= 0) { const h = this.H[r.house]; h.folk = h.folk.filter(i => i !== r.id); if (!h.folk.length) h.arrears = 0; } r.house = id; if (id >= 0) { const h = this.H[id]; h.folk.push(r.id); r.home = h.at; } },
  houseDay(h) { return (h.id * 3) % 7; }, houseHour(h) { return 4 + h.id % 5; },
  /** Which laws does an inspector come about, at this house and hour? One ordinary call a week, and a special one for a law that names its own hours or days. */
  errand(x, wd, h) {
    let m = this.houseDay(x) === wd && this.houseHour(x) === h ? this.book.usual : 0; for (const l of this.book.calls) {
      const d = l.days ? l.days[x.id % l.days.length] : this.houseDay(x), u = this.houseHour(x), day = l.from < l.to, s = !l.when || (day ? u >= l.from && u < l.to : u >= l.from || u < l.to) ? u : (l.from + x.id % (day ? l.to - l.from : 12 - l.from + l.to)) % 12; if (d === wd && s === h) m |= 1 << l.i | 1 << 30; }
    return m;
  },
  /** Each house has its own day of the week for the poll and the inspector, and one for the rent. */
  callAtHomes(h) {
    const wd = this.day % 7; for (const x of this.H) {
      if (x.owner >= 0 && x.rday === wd && x.rhour === h) this.rentDay(x); const m = this.errand(x, wd, h); if (m) this.callOn(x.folk.map(i => this.R[i]), m);
      if (m && x.folk.length) { const head = this.R[x.folk[0]], a = head.money; this.commit('dwell', head, 0, 0, x.folk.length, 0, x.at, 0, 0, head, 0, m); const d = (head.money - a) / x.folk.length; head.money = a; for (const i of x.folk) this.R[i].money += d; }
    }
    if (h === 5) for (const r of this.R) if (r.house < 0 && r.id % 7 === wd) this.callOn([r], this.book.calls.reduce((m, l) => m | 1 << l.i, this.book.usual));
  },
  /** Nobody is asked about the same law twice in a day, even if they have moved house since breakfast. */
  callOn(folk, m) {
    const due = []; for (const r of folk) { if (r.called !== this.day) { r.called = this.day; r.asks = 0; } const n = m & ~r.asks & ~(1 << 30); r.asks |= m; if (n) due.push([r, n | 1 << 30]); }
    for (const [r, n] of due) this.prepare(r, n); for (const [r, n] of due) this.inspect(r, n);
  },
  rentDay(x) {
    const L = this.D.LETTING, B = this.book, g = this.service, lord = this.R[x.owner], live = B.active, own = x.folk.includes(x.owner); if (x.burnt || (own && x.folk.length === 1)) return;
    const target = x.beds * L.perBed * this.dial.rentPush * (0.9 + 0.1 * x.at); x.ask += (x.folk.length ? 0.3 : 0.15) * (target - x.ask); if (!x.folk.length) x.ask *= this.dial.rentPush > 1.2 ? 1 : 0.95;
    const keep = L.upkeep * x.beds, now = this.slot, pick = (h = now) => { const d = this.deal(lord, g, x.ask, h, x.at, {}, 'let', lord, 1); return { ...d, shut: d.net < keep }; }; if (live) this.wonder(lord, lord, g, x.ask, now, x.at, 'let');
    if (live && B.near('let', g) && ['let', 'swap', 'buy'].some(v => B.timed[v])) {                        // the rent man may come on another day, or at another hour
      const wd = B.wd; let best = { h: now, d: wd, net: pick().net * 1.05 + 0.5 }; for (let d = 0; d < 7; d++) { B.wd = d; for (let h = 4; h <= 8; h++) { const v = pick(h).net; if (v > best.net) best = { h, d, net: v }; } for (const h of [3, 9, 2, 10]) { const v = pick(h).net - 2; if (v > best.net) best = { h, d, net: v }; } } B.wd = wd;
      if ((best.h !== now || best.d !== wd) && best.net >= keep) { B.bits = 0; const here = pick(), laws = this.because(here, best.net, B.bits, y => y.price + '|' + y.net, () => pick(), () => here.net, () => ({ act: 'let', good: this.names[g] })); x.rday = best.d; x.rhour = best.h; this.note({ kind: 'cause', who: lord.id, act: 'let', good: this.names[g], house: x.id, did: { act: 'let', day: best.d, hour: best.h * 2 }, laws }); if (best.d !== wd || best.h !== now) return; } }
    B.bits = 0; const d = pick(), bits = B.bits;
    if (x.folk.length) lord.money -= keep; x.shut = d.shut ? 1 : 0;
    if (d.shut) { const e = this.evictCost(lord, x); if (x.folk.length && !own && e < x.ask * 2) { const laws = this.because(d, 0, bits, y => y.shut, pick, () => d.net, () => ({ act: 'let', good: this.names[g] })); this.tally(AX.vacate, lord, g, 1); this.note({ kind: 'cause', who: lord.id, act: 'vacate', good: this.names[g], house: x.id, laws }); this.evict(x, lord, 'shut'); } return; }
    if (!x.folk.length) return; this.pitch(lord, lord, g, x.ask, now, x.at, 'let', d);
    if (own) return; const each = (d.price + x.arrears) / x.folk.length; let got = 0; for (const i of x.folk) { const r = this.R[i], p = Math.min(each, Math.max(0, r.money - 2)); r.money -= p; got += p; if (each > 9) this.feel(r, -Math.min(7, (each - 9) * 0.5 + (p > 0.4 * Math.max(20, r.money + p) ? 1.5 : 0)), 'rent'); }
    lord.money += got; this.sum.rent += got; x.arrears = d.price + x.arrears - got; if (x.arrears < 0.01) x.arrears = 0; this.commit(d.verb, lord, g, d.label, 1, d.price, x.at, d.covert, 0); if (d.verb !== 'swap') this.commit('buy', this.R[x.folk[0]], g, d.label, 1, d.price, x.at, d.covert, 0); this.tally(AX.let, lord, g, 1);
    for (const [a, on] of [[AX.relabel, d.label !== g], [AX.covert, d.covert], [AX.swap, d.verb === 'swap']]) if (on) { this.tally(a, lord, g, 1); this.use(lord, a, g); }
    { const pays = -this.evictCost(lord, x), dear = x.folk.reduce((a, i) => Math.max(a, this.bond(lord, this.R[i])), 0); if (live && pays > 1.2 * d.price + 5 + 40 * Math.max(0, dear)) { this.note({ kind: 'cause', who: lord.id, act: 'evict', good: this.names[g], house: x.id, laws: B.laws.filter(l => l.i >= B.base && l.effect === 'subsidy' && l.on.verb.includes('evict')).map(l => ({ law: l.key, instead: { act: 'let', good: this.names[g] }, gain: Math.round(pays * 10) / 10 })) }); return void this.evict(x, lord, 'reward'); } }
    if (x.arrears > 1.2 * x.ask) { const soft = x.folk.reduce((a, i) => Math.max(a, this.bond(lord, this.R[i])), 0); if (this.evictCost(lord, x) + soft * 40 < x.arrears) this.evict(x, lord, 'arrears'); else if (live) x.arrears *= 0.9; }
  },
  evictCost(lord, x) { const a = this.book.assess('evict', lord, this.service, x.folk.length, 0, this.slot, x.at, 0, 0); return a.penalty - a.money - a.push; },
  evict(x, lord, why) {
    const folk = x.folk.slice(); this.commit('evict', lord, this.service, this.service, folk.length, 0, x.at, 0, 0); x.arrears = 0;
    for (const i of folk) { const r = this.R[i]; this.moveTo(r, -1); this.warm(r, lord, -0.5); this.feel(r, -7, 'eviction'); this.tally(AX.evict, lord, this.service, 1); } this.note({ kind: 'evicted', who: lord.id, folk, house: x.id, why });
  },
  /** People without a roof: their own spare house, a friend's floor, a cheap room, or the street. */
  lodge() {
    for (const x of this.H) if (x.burnt > 0 && --x.burnt === 0) x.ask = x.beds * this.D.LETTING.perBed;
    for (const r of this.R) {
      if (r.house >= 0) continue; if (r.lets) { const h = this.H.find(h => h.owner === r.id && !h.folk.length && !h.burnt); if (h) { this.moveTo(r, h.id); this.note({ kind: 'moved in', who: r.id, house: h.id }); continue; } }
      let best = -1, bv = 0.2, host = null; for (const [j] of r.ties) { const f = this.R[j], h = f.house >= 0 ? this.H[f.house] : null; if (!h || h.folk.length > h.beds + 1) continue; const v = this.bond(f, r) - 0.15 * Math.max(0, h.folk.length + 1 - h.beds); if (v > bv) { bv = v; best = h.id; host = f; } }
      let room = null; for (const h of this.H) if (!h.folk.length && !h.burnt && !h.shut && h.owner >= 0 && h.ask < r.money * 0.6 && (!room || h.ask < room.ask)) room = h;
      if (best >= 0) { this.moveTo(r, best); this.warm(r, host, 0.15); this.tally(AX.shelter, host, this.service, 1); this.note({ kind: 'taken in', who: host.id, other: r.id }); } else if (room) { this.moveTo(r, room.id); this.note({ kind: 'moved in', who: r.id, house: room.id, other: room.owner }); } else { r.fatigue = Math.min(16, r.fatigue + 1); this.feel(r, -2, 'no roof'); this.tally(AX.rough, r, 0, 1); }
    }
  },
  /** Fuel in the house and a dry wind start fires; things that hold water stop them from spreading. Only what is really there counts, whatever the inspector saw. */
  blaze() {
    const dry = this.dial.dry, held = (x, k) => { let s = 0; for (let g = 1; g < this.NG; g++) if (this.G[g][k]) for (const i of x.folk) s += this.R[i].stock[g] * this.G[g][k]; return s; };
    for (const x of this.H) {
      if (x.burnt || !x.folk.length || this.rnd() >= dry * 0.006 * (0.4 + Math.min(4, held(x, 'burns') / 4))) continue; const row = this.H.filter(h => h.at === x.at), lost = [], line = [x]; x.burnt = 14;
      while (line.length && lost.length < 12) { const h = line.pop(), k = row.indexOf(h), water = held(h, 'douses') + [row[k - 1], row[k + 1]].reduce((s, y) => s + (y ? held(y, 'douses') * 0.5 : 0), 0); lost.push(h); h.burnt = 14; for (const y of [row[k - 1], row[k + 1]]) if (y && !y.burnt && this.rnd() < 0.8 * dry / (1 + water)) { y.burnt = 14; line.push(y); } }
      for (const h of lost) { this.tally(AX.burnt, this.R[Math.max(0, h.owner)], this.service, 1); if (h.owner >= 0) this.R[h.owner].money -= Math.min(30, Math.max(0, this.R[h.owner].money)); for (const i of h.folk.slice()) { const r = this.R[i]; for (let g = 1; g < this.NG; g++) r.stock[g] = Math.floor(r.stock[g] * 0.3); this.moveTo(r, -1); this.feel(r, -8, 'fire'); } }
      for (const r of this.R) if (r.home === x.at) this.feel(r, -0.4 * lost.length, 'fire'); this.note({ kind: 'blaze', house: x.id, houses: lost.map(h => h.id), place: this.D.PLACES[x.at].name });
    }
  },
};
