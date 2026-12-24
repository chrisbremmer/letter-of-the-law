// A realistic PlayRecord for the tests of show/, made from the untouched economy in lab/, until the real playback has landed.
// Same shape as CONTRACTS 10.1. Homes are dealt out over the real 84, and a shop the lab does not name is the nearest of its kind.
import { makeTown } from '../../lab/economy/engine.mjs';
import data from '../../lab/economy/data.mjs';
import standing from '../../lab/economy/standing.mjs';
import crises from '../../lab/economy/crises.mjs';
import { L } from '../../lab/economy/cases.mjs';
import { ACTIONS } from '../../game/sim/data.js';
import { SITES, HOMES } from '../../game/data/sites.js';

const AX = Object.fromEntries(ACTIONS.map((a, i) => [a, i])), P = 263, SLOTS = 84;
const FLAG = { INSIDE: 1, ASLEEP: 2, COVERT: 4, DODGING: 8, BREAKING: 16, INVENTOR: 32, CAUGHT: 64, QUEUE: 128, CARRYING: 256,
  LAPSED: 512 };
const BEASTS = ['rat', 'cat', 'hen', 'pig', 'goose'];

/** plan: { warm: laws of the weeks before, laws: laws of the week recorded } */
export function labWeek({ seed = 1, warm = L.bounty('rat', 4), laws = [], weeks = 2, crisis = null } = {}) {
  const t = makeTown(data, { seed, n: 203, standing }); if (crisis) t.startCrisis(crises.find((c) => c.id === crisis)); t.enact(warm);
    t.run(weeks); t.enact(laws);
  const n = SLOTS * P, nf = Math.max(21, t.F.length), names = t.names;
  const p = { P, slots: SLOTS, firstDay: 21, act: new Uint8Array(n), spot: new Uint8Array(n), at: new Int16Array(n).fill(-1),
    good: new Uint8Array(n).fill(255), other: new Int16Array(n).fill(-9),
    flags: new Uint16Array(n), money: new Float32Array(7 * P), ship: new Uint8Array(SLOTS), wilf: new Uint8Array(SLOTS).fill(8), cues: [],
    firms: { open: new Uint8Array(SLOTS * nf), site: new Uint8Array(SLOTS * nf), sign: new Uint8Array(SLOTS * nf),
      queue: new Uint8Array(SLOTS * nf) },
    homes: { folk: new Uint8Array(588), state: new Uint8Array(588), animals: new Uint8Array(588) }, loose: new Uint16Array(SLOTS * 5),
      town: new Float32Array(SLOTS * 4) };
  // firms to sites, homes to houses in the same quarter
  const free = {}; for (const s of SITES) if (s.trade) (free[s.trade] ??= []).push(s.id);
  const site = t.F.map((f) => free[f.kind.kind]?.shift() ?? 50 + (f.id % 6)), quarterOf = (h) => SITES[HOMES[h].site].quarter;
  const rooms = [0, 1, 2].map((q) => HOMES.filter((h) => quarterOf(h.id) === q).map((h) => h.id)), home = new Map();
  const homeOf = (r) => { if (r.house < 0) return -1; const k = r.house;
    if (!home.has(k)) { const q = Math.min(2, Math.max(0, r.home - 0));
    const list = rooms[q].length ? rooms[q] : rooms.find((l) => l.length) ?? [k % 84]; home.set(k, list.length ? list.shift() : k % 84); }
    return home.get(k); };
  const near = (kind, h, salt) => { const c = t.F.filter((f) => f.kind.kind === kind);
    return c.length ? c[(h * 7 + salt) % c.length].id : 0; };
  let extra = []; const tally = t.tally; t.tally = function (a, r, g, q) {
    if (r.id >= 0) extra.push([a, r.id, g, q]); return tally.call(this, a, r, g, q); };
  for (let s = 0; s < SLOTS; s++) {
    extra = []; if (s % 12 === 0) t.R.forEach((r) => { p.money[(s / 12) * P + r.id] = r.money; });
    t.stepSlot(); const h = s % 12; p.ship[s] = (s / 12 | 0) === 1 || (s / 12 | 0) === 4 ? 1 : 0;
    BEASTS.forEach((b, k) => { const g = names.indexOf(b); p.loose[s * 5 + k] = g < 0 ? 0 : t.wild[g]; });
    t.F.forEach((f, i) => { p.firms.open[s * nf + i] = f.open[h] ? 1 : 0; p.firms.site[s * nf + i] = site[i] ?? 50; });
    for (const r of t.R) {
      const i = s * P + r.id, a = r.act, hm = homeOf(r), name = ACTIONS[a];
        let spot = hm >= 0 ? SITES[HOMES[hm].site].spot : 18, at = hm, flags = 0;
      if (['sleep', 'home', 'make'].includes(name)) flags |= FLAG.INSIDE | (name === 'sleep' ? FLAG.ASLEEP : 0);
      const firm = name === 'work' ? (r.job >= 0 ? r.job : r.firm) : name === 'visit' ? near('tavern', r.id, s % 3) : name === 'buy' ||
        name === 'queue' || name === 'covert' ? near('bakery', r.id, s % 5) : -1;
      if (firm >= 0) { at = 256 + firm; const S = SITES[site[firm]];
        spot = { tavern: 9, bakery: 10, weaver: 11, smithy: 11, farm: 16, woodyard: 16, boat: 15 }[t.F[firm].kind.kind] ?? S.spot; }
      if (name === 'sell') { spot = 7; at = -1; } if (name === 'surrender') { spot = 12; at = -1; flags |= FLAG.QUEUE; }
        if (name === 'gather') { spot = [16, 14, 1, 8][r.id % 4]; at = -1; } if (name === 'export') { spot = 14; at = -1; }
        if (name === 'jail') { spot = 19; at = -1; }
      p.act[i] = a; p.spot[i] = spot; p.at[i] = at; p.flags[i] = flags;
    }
    for (const [a, who, g, q] of extra) { const name = ACTIONS[a];
      if (['buy', 'work', 'sleep', 'idle', 'empty', 'hoard', 'visit'].includes(name)) continue;
      const at = h < 3 ? s + 3 : s, i = at * P + who; if (at >= SLOTS) continue;
      if (['release', 'breed', 'lend', 'gift', 'share', 'relabel', 'hire', 'surrender', 'gather', 'make', 'caught', 'rehouse',
        'steal'].includes(name)) {
        const hm = homeOf(t.R[who]); p.act[i] = a; p.good[i] = g;
          if (['release', 'breed', 'gift', 'share', 'lend'].includes(name)) {
          p.at[i] = hm; p.spot[i] = hm >= 0 ? SITES[HOMES[hm].site].spot : 18; p.flags[i] &= ~3; }
        p.cues.push({ slot: at, act: a, who, spot: p.spot[i], at: p.at[i], good: g, other: -9, n: Math.round(q), ref: 'E1' }); } }
  }
  // a cell shows the most telling thing its person did in the slot (CONTRACTS 10.1)
  for (const c of p.cues) { const i = c.slot * P + c.who; p.act[i] = c.act; p.spot[i] = c.spot; p.at[i] = c.at; p.good[i] = c.good;
    p.flags[i] &= ~3; }
  return p;
}
