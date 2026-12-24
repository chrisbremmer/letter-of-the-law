// How people feel about each other and the magistrate, how an idea starts with one of them and spreads, and who tells the constable.
import { AX, ACTIONS, clamp } from './actions.mjs';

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
  refriend() { for (const r of this.R) r.friends = [...r.ties].filter(([, a]) => a > 0.15).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 5).map(([j]) => j); },
  bond(a, b) { return a === b ? 1 : a.id < 0 || b.id < 0 ? 0 : a.ties.get(b.id) ?? (a.house >= 0 && a.house === b.house ? 0.2 : a.job >= 0 && a.job === b.job ? 0.1 : 0); },
  warm(a, b, d) { if (a === b || a.id < 0 || b.id < 0 || (a.ties.size > 12 && !a.ties.has(b.id))) return; a.ties.set(b.id, clamp((a.ties.get(b.id) ?? 0) + d, -1, 1)); b.ties.set(a.id, clamp((b.ties.get(a.id) ?? 0) + d * 0.7, -1, 1)); },
  /** Would this buyer be let in on a quiet sale? */
  trusted(r, by) { if (by.id < 0 || r.id < 0) return true; const b = this.bond(by, r); return b >= 0 && (b > 0.15 || r.honesty < 0.65 || r.daring > 0.7); },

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
  /** Someone really did it, because of a law. First of all, or after whom? */
  adopt(r, a, g, laws, gain, extra = {}) {
    const code = a * this.NG + g, had = r.did[code]; r.did[code] = this.day; const e = { who: r.id, act: ACTIONS[a], good: this.good(g), laws, gain: Math.round(gain * 10) / 10, ...extra };
    if (r.know[code] !== 2 || !laws.length) { if (laws.length && !this.firsts.has(code)) { this.firsts.add(code); e.first = true; } this.note({ kind: 'cause', ...e }); return; }          // first: nobody in town had done this because of a law
    let s = this.schemes.get(code); if (!s) { s = { code, act: ACTIONS[a], good: this.good(g), laws: laws.map(l => l.law), by: r.id, day: this.day, followers: [] }; this.schemes.set(code, s); this.note({ kind: 'discover', scheme: code, ...e }); return; }
    if (had > -99 || s.by === r.id) { this.note({ kind: 'cause', scheme: code, ...e }); return; } const from = r.from.get(code) ?? -1; s.followers.push({ who: r.id, from, day: this.day }); this.note({ kind: from >= 0 ? 'copy' : 'discover', scheme: code, from: from >= 0 ? from : undefined, nth: s.followers.length + 1, ...e });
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
      const annoy = Math.min(1, count / (this.n * 0.25)); for (const r of this.R) if (!on(r) && r.ties.size) this.feel(r, -0.55 * r.honesty * annoy, 'cleverer neighbours');
    }
  },

  /** For the page: who is this, what do they need most, and what are they getting out of which law? */
  about(id) {
    const r = this.R[id], needs = [['food', r.hunger * 4 + (this.foodIn(r) < 1 ? 3 : 0)], ['sleep', r.fatigue * 0.5], ['company', r.bored * 0.4], ['money', r.money < 10 ? 5 : 0], ['a roof', r.house < 0 ? 9 : 0]].sort((a, b) => b[1] - a[1]), schemes = [];
    for (const s of this.schemes.values()) if (this.day - r.did[s.code] <= 7) { const f = s.followers.find(f => f.who === id); schemes.push({ act: s.act, good: s.good, laws: s.laws, inventor: s.by === id, from: f && f.from >= 0 ? f.from : undefined }); }
    return { id, name: r.name, trade: r.trade, doing: r.doing, jail: r.jail || undefined, accounts: Object.fromEntries([...r.sums].map(([k, v]) => [k, Math.round(v)])), place: this.D.PLACES[r.home].name, house: r.house, money: Math.round(r.money), trust: Math.round(r.trust), wants: needs[0][0], friends: r.friends.slice(), rivals: [...r.ties].filter(([, a]) => a < -0.15).map(([j]) => j), schemes };
  },

  // ---- the constable ----------------------------------------------------------------
  sin(r, p, verb, g, a, covert) { r.guilty = this.day; if (this.sins.length < 400) this.sins.push({ r, p, verb, g, a, covert }); },
  /** Somebody saw. Friends keep quiet, enemies do not, and a reward helps anybody's memory. */
  witness() {
    const B = this.book, seen = new Set(), list = this.sins; this.sins = [];
    for (const s of list) {
      if (seen.has(s.r.id) || seen.size > 40 || this.rnd() > (s.covert ? 0.35 : 0.6)) continue; const ties = [...s.r.ties.keys()], w = this.R[this.rnd() < 0.5 && ties.length ? ties[(this.rnd() * ties.length) | 0] : (this.rnd() * this.n) | 0]; if (w === s.r) continue; seen.add(s.r.id);
      const b = this.bond(w, s.r), a = B.assess('report', w, 0, 1, 0, 5, this.inTown, 0, 0), pay = a.money + a.push - a.penalty, base = pay * 0.5 + w.honesty * 1.7 + (w.trust - 50) * 0.02, urge = base - b * 2.2;
      if (urge > 1) { this.commit('report', w, 0, 0, 1, 0, this.inTown, 0, 0); this.tally(AX.report, w, 0, 1); this.warm(s.r, w, -0.5); this.note({ kind: 'report', who: w.id, other: s.r.id, act: s.verb, good: this.good(s.g), grudge: b < 0 ? true : undefined }); if (B.laws[s.a.main] && this.rnd() < 0.7 * s.a.enforce) this.punish(s.r, s.p, s.g, s.a, s.verb); }
      else if (base > 1) { this.count[AX.shelter * this.NG]++; this.warm(s.r, w, 0.06); this.note({ kind: 'shelter', who: w.id, other: s.r.id, act: s.verb, good: this.good(s.g) }); }
    }
    if (!B.any('report') || !B.active || this.no.has('falseReport')) return; const code = AX.falseReport * this.NG;
    for (const r of this.R) { B.bits = 0; const a = B.assess('report', r, 0, 1, 0, 5, this.inTown, 0, 0), gain = a.money - a.penalty - 1 - r.honesty * 6; if (gain <= 0 || r.id % 3 !== this.day % 3 || !(this.can(r, AX.falseReport, 0) || this.idea(r, code, gain))) continue;
      let t = null, tb = 0.1; for (const [j, v] of r.ties) if (v < tb) { tb = v; t = this.R[j]; } if (!t) continue; const laws = this.because(1, gain, B.bits, x => x > 0, () => { const c = B.assess('report', r, 0, 1, 0, 5, this.inTown, 0, 0); return c.money - c.penalty - 1 - r.honesty * 6; }, () => 0, () => ({ act: 'say nothing', good: null }));
      this.commit('report', r, 0, 0, 1, 0, this.inTown, 0, 0); this.warm(t, r, -0.3); this.feel(t, -1.5, 'false reports'); if (this.tally(AX.falseReport, r, 0, 1)) this.adopt(r, AX.falseReport, 0, laws, gain, { other: t.id }); r.did[code] = this.day; }
  },

  // ---- trust --------------------------------------------------------------------
  /** One person's opinion of the magistrate moves for a reason, and the reason is added up for the paper. */
  feel(r, d, why) { if (r.trust === undefined) return; const t = clamp(r.trust + d, 0, 100); this.mood[why] = (this.mood[why] || 0) + t - r.trust; r.trust = t; },
  trust() { let s = 0; for (const r of this.R) s += r.trust; return s / this.n; },
  temper() {
    let pest = 0; for (let g = 1; g < this.NG; g++) if (this.G[g].pest) pest += this.G[g].pest * Math.max(0, this.wild[g] - this.G[g].wild.k * 1.2) / 1000; const T = this.D.TOWN;
    for (const r of this.R) { if (pest > 0.02) this.feel(r, -pest * (0.6 + 0.8 * r.sloth), 'vermin'); if (this.seeking(r)) this.feel(r, -0.12, 'no work'); if (r.out > 0.3) this.feel(r, -0.35 * r.out, 'fear of empty shelves'); if (this.treasury > T.plenty * this.n) this.feel(r, -Math.min(0.7, 0.25 * (this.treasury / (T.plenty * this.n) - 1)), 'a rich town hall'); this.feel(r, (T.trust - r.trust) * 0.038, 'time'); if (this.book.broke) this.feel(r, -0.8, 'empty treasury'); }
  },
};
