// One number for everything that matters in a town, the same sum for the lab's engine and for ours. The engine's own hash() cannot be
// used for that, since the lab counts its log in it.
export function digest(t) {
  let h = 0x811c9dc5; const f = new Float64Array(1), b = new Uint8Array(f.buffer), put = (x) => { f[0] = x; for (let i = 0; i < 8; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193); } };
  t.s.forEach(put); [t.day, t.slot, t.treasury, t.wage, t.crimes].forEach(put);
  for (const a of [t.store, t.street, t.wild, t.through, t.free, t.shipPlan, t.shipStock, t.world]) a.forEach(put);
  for (const r of t.R) {
    [r.money, r.hunger, r.fatigue, r.bored, r.out, r.home, r.house, r.job, r.firm, r.act, r.trust, t.trades.indexOf(r.trade), r.jail, r.wary].forEach(put);
    r.stock.forEach(put); for (const [j, a] of r.ties) { put(j); put(a); }
  }
  for (const x of t.F) { [x.at, x.paper, x.purse, x.pot, x.staff.length, x.wage].forEach(put); for (const a of [x.open, x.stock, x.price, x.dem]) a.forEach(put); }
  for (const x of t.H) [x.owner, x.ask, x.arrears, x.burnt, x.folk.length].forEach(put);
  return (h >>> 0).toString(16).padStart(8, '0');
}
