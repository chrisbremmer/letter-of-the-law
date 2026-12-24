// The town as founded: the right people behind the right doors, and twelve who stay themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTown } from '../../game/sim/engine.js';
import { FIRMS, SPOTS } from '../../game/sim/data.js';
import { ROSTER, CAST } from '../../game/data/roster.js';
import { SITES, HOMES } from '../../game/data/sites.js';

const towns = [1, 2, 3, 4, 5].map((seed) => makeTown({ seed })), rough = SPOTS.find((s) => s.key === 'arch').id;
test('people, homes and firms stand where the tables say', () => {
  for (const t of towns) {
    assert.equal(t.R.length, 203); assert.equal(t.H.length, 84); assert.equal(t.F.length, 21); assert.equal(t.H.filter((x) => !x.folk.length).length, 6);
    t.R.forEach((r, i) => { assert.equal(r.name, ROSTER[i].name); assert.equal(r.role, ROSTER[i].role); assert.equal(r.trade, ROSTER[i].trade); assert.equal(r.named, i < 12); assert.ok(t.H[r.house].folk.includes(i)); assert.equal(r.street, t.H[r.house].street); });
    t.H.forEach((x, i) => { assert.equal(x.site, HOMES[i].site); assert.equal(x.street, HOMES[i].street); assert.ok(x.owner >= 0); assert.ok(x.folk.length <= 5); });
    assert.equal(new Set(t.F.map((f) => f.site)).size, 21); for (const f of t.F) { assert.equal(SITES[f.site].trade, f.kind.kind); assert.equal(f.at, SITES[f.site].quarter); assert.equal(t.R[f.purse].trade, f.kind.trade); assert.equal(f.staff.length, FIRMS.find((k) => k.kind === f.kind.kind).crew); }
  }
});
test('the twelve live and work where the story needs them', () => {
  for (const t of towns) {
    const at = (id) => t.H[t.R[id].house]; assert.equal(at(CAST.NESSA).spot, rough); assert.deepEqual(at(CAST.NESSA).folk, [CAST.NESSA]); assert.equal(at(CAST.WILF), at(CAST.RUTH)); assert.equal(at(CAST.WILF).street, 4);
    assert.equal(t.H.filter((x) => x.owner === CAST.DORCAS).length, 9); assert.equal(SITES[t.F[t.R[CAST.MAGDA].firm].site].kind, 'landmark'); assert.ok(t.R[CAST.ODO].firm >= 0); assert.equal(t.constable, CAST.WILF);
    const g = t.names.indexOf('goose'), keep = t.R.filter((r) => r.stock[g] > 0).length; assert.equal(t.R[CAST.LETTICE].stock[g], 12); assert.ok(keep >= 20 && keep <= 50, `${keep} keep geese`); assert.equal(t.wild[g], 50);
  }
});
test('two towns differ in homes and tempers, not in people', () => {
  const [a, b] = towns; assert.notEqual(a.hash(), b.hash()); assert.ok(a.R.filter((r, i) => r.house !== b.R[i].house).length > 100); assert.ok(a.R.filter((r, i) => i > 11 && r.wit === b.R[i].wit).length === 0); for (let i = 0; i < 12; i++) assert.equal(a.R[i].honesty, b.R[i].honesty);
  assert.equal(makeTown({ seed: 3 }).run(1).hash(), makeTown({ seed: 3 }).run(1).hash());
});
test('five quiet weeks: the town is fed and at work, and the twelve are still themselves', () => {
  for (const t of towns) {
    const lean = new Map(); for (let d = 0; d < 35; d++) { t.run(1 / 7); for (let i = 0; i < 12; i++) if (t.R[i].hunger >= 2) lean.set(t.R[i].name, d); } assert.deepEqual([...lean], [], 'nobody of the twelve starves');
    for (const w of t.weeks) { assert.ok((w.n.hungry || 0) <= 60, `${w.n.hungry} missed suppers`); assert.ok(w.working >= 150, `${w.working} at work`); assert.ok(w.trust > 45, `trust ${w.trust}`); assert.ok(w.treasury > 0, `${w.treasury} in the chest`); } assert.equal(t.over, null);
    for (const k of ['NESSA', 'LUSK', 'WILF', 'RUTH', 'HECTOR', 'OTTILIE']) { const r = t.R[CAST[k]]; assert.equal(r.trade, ROSTER[r.id].trade, r.name); assert.equal(r.job, -1, r.name); } for (const k of ['ODO', 'MAGDA']) assert.ok(t.R[CAST[k]].firm >= 0, k + ' kept the firm');
    const g = t.names.indexOf('goose'); assert.equal(t.R[CAST.LETTICE].stock[g] >= 6, true, 'the geese are still there');
  }
});
