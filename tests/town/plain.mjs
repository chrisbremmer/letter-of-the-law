// The lab's own founding, for tests only: a town of made-up people with neither cast nor streets. With it the port can be held against
// lab/economy number by number. Pass { ...DATA, NAMES, SURNAMES, found: plain } as data, and n.
import { person } from '../../game/sim/cast.js';

export function plain(T) {
  const D = T.D, n = T.n, scale = n / 200, used = new Set(); T.R = []; T.F = []; T.H = []; T.constable = -1;
  T.wild = Float64Array.from(T.G, g => g.wild ? g.wild.k * 0.7 : 0);                                        // the lab had fewer geese on the common
  for (let i = 0; i < n; i++) { let name; do name = D.NAMES[(T.rnd() * D.NAMES.length) | 0] + ' ' + D.SURNAMES[(T.rnd() * D.SURNAMES.length) | 0]; while (used.has(name)); used.add(name); T.R.push(person(T, i, name)); }
  for (const r of T.R) T.G.forEach((g, i) => {
    if (i === T.daily) r.stock[i] = 2; if (g.live && !g.wild && T.rnd() < 0.18) r.stock[i] = 1 + ((T.rnd() * 3) | 0);
    if (g.douses && T.rnd() < 0.25) r.stock[i] = 1; if (g.burns) r.stock[i] = 1 + ((T.rnd() * 3) | 0);
  });
  let p = 0; for (const k of D.FIRMS) for (let c = 0; c < Math.max(1, Math.round(k.n * scale)) && p < n; c++) {
    const f = T.addFirm(k, p); T.R[p].trade = k.trade; T.R[p].money += 120; p++;
    for (let i = 0; i < k.crew && p < n; i++, p++) { T.R[p].job = f.id; T.R[p].trade = k.trade; f.staff.push(p); }
  }
  homes(T, p); T.befriend(); for (const f of T.F) f.wage = T.wage;
}
function homes(T, firstFree) {
  const L = T.D.LETTING, n = T.n, lords = []; for (let i = 0; i < Math.max(1, Math.round(L.n * n / 200)) && firstFree + i < n; i++) { const r = T.R[firstFree + i]; r.trade = L.trade; r.money += 150; lords.push(r.id); }
  const add = (at, beds, owner) => { const h = { id: T.H.length, at, street: 0, number: 0, beds, owner, ask: beds * L.perBed * (0.85 + T.rnd() * 0.3), folk: [], arrears: 0, burnt: 0, shut: 0, late: false }; h.rday = T.houseDay(h); h.rhour = T.houseHour(h); T.H.push(h); return h; };
  const order = T.R.map(r => r.id); for (let i = n - 1; i > 0; i--) { const j = (T.rnd() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t; }
  for (let i = 0; i < n;) { const size = 1 + ((T.rnd() * 4) | 0), h = add((T.rnd() * 3) | 0, Math.max(2, size), T.rnd() < L.share ? lords[(T.rnd() * lords.length) | 0] : -2); for (let k = 0; k < size && i < n; k++, i++) { const r = T.R[order[i]]; r.house = h.id; r.home = h.at; h.folk.push(r.id); } if (h.owner === -2) h.owner = h.folk[0]; }
  for (let i = Math.round(T.H.length * 0.07); i >= 0; i--) add((T.rnd() * 3) | 0, 2 + ((T.rnd() * 3) | 0), lords[(T.rnd() * lords.length) | 0]);
  T.countHomes();
}
