// node tools/heavy.mjs node --test tests/record/untouched.test.mjs
// Recording changes nothing: the lab engine, wired to a recorder from outside, ends on the same hash with none, the null one and the real one.
// Once sim/engine.js is ported, town's own test does this with every real call. This one stays as the proof for the recorder alone.
import test from 'node:test'; import assert from 'node:assert/strict';
import data from '../../lab/economy/data.mjs'; import standing from '../../lab/economy/standing.mjs'; import { L } from '../../lab/economy/cases.mjs'; import { makeTown } from '../../lab/economy/engine.mjs';
import { createLog, createRecords, nullRecorder } from '../../game/sim/records.js';

/** Calls the recorder from around the engine's own methods. It passes the engine's live objects on purpose. */
function wire(t, rec) {
  const around = (name, before, after) => { const f = t[name]; t[name] = function (...a) { before?.(...a); const r = f.apply(this, a); after?.(r, ...a); return r; }; };
  around('dawn', () => rec.when('dawn'), () => { rec.treasury({ balance: t.treasury }); for (const h of t.H) rec.house({ home: h.id, folk: h.folk, beds: h.beds, owner: h.owner, ask: h.ask });
    for (const r of t.R) rec.money({ who: r.id, coins: r.money }); rec.when(); });
  around('commit', (verb, r, g, label, qty, price, place, covert) => rec.sale({ seller: r.id, buyer: -9, made: g, named: label, n: qty, price, covert }), (m, verb, r) => { if (m) rec.treasury({ sum: -m, why: verb, who: r.id }); });
  around('feel', (r, delta, why) => { if (r.trust !== undefined) rec.trust({ who: r.id, delta, why }); });
  around('account', (p, l, sum) => rec.claim({ who: p.id, law: l.key, paid: sum }));
  around('supper', () => { if (rec.on) for (const r of t.R) for (let g = 1; g < t.NG; g++) if (r.stock[g] > 0) rec.hold({ who: r.id, good: g, n: r.stock[g] }); }, () => { for (const r of t.R) rec.supper({ who: r.id, ate: r.hunger === 0, nights: r.hunger }); });
  around('endWeek', () => rec.when('dusk'), () => rec.when());
}
function run(seed, make) {
  const t = makeTown(data, { seed, n: 203, standing }), rec = make?.(t); if (rec) wire(t, rec);
  const c = process.cpuUsage(); t.run(1); t.enact([...L.bounty('rat', 4), ...L.curfew(120)]); t.run(1); t.enact([]); t.run(1); const u = process.cpuUsage(c);
  return { hash: t.hash(), t, rec, ms: Math.round((u.user + u.system) / 3000) };
}
test('three weeks, two seeds: one hash with no recorder, the null one and the real one', () => {
  for (const seed of [11, 12]) {
    const none = run(seed), off = run(seed, () => nullRecorder()), on = run(seed, (t) => createRecords(t, { strict: true }));
    assert.equal(off.hash, none.hash); assert.equal(on.hash, none.hash);
    const c = process.cpuUsage(), slices = [-2, -1, 0].map((w) => on.rec.week(w)), log = createLog(slices), u = process.cpuUsage(c);
    assert.equal(slices.reduce((n, s) => n + s.events.length, 0) > 1000, true); assert.equal(log.ask({ k: 'MONEY', get: 'count' }), 21 * 203); assert.deepEqual(on.rec.week(1).events, []);
    const bytes = Object.values(slices[1].tables).reduce((n, p) => n + Object.values(p).reduce((m, col) => m + (col.of ? col.at : col).byteLength || m, 0), 0);
    const c2 = process.cpuUsage(); for (let i = 0; i < 20; i++) log.ask({ k: 'HOLD', where: { good: 'rat', d: [7, 13] }, get: 'sum', of: 'n' }); const a = process.cpuUsage(c2);
    console.log(`seed ${seed}: ${none.hash}, cpu ms a week ${none.ms} / ${off.ms} / ${on.ms}; week 2: ${slices[1].events.length} events, tables ${Math.round(bytes / 1000)} kB`
      + ` (${Object.entries(slices[1].tables).map(([k, p]) => `${k} ${p.n}`).join(', ')}); reading out ${Math.round((u.user + u.system) / 1000)} ms, one ask of HOLD ${((a.user + a.system) / 20000).toFixed(1)} ms`);
  }
});
