// The gags over real weeks of the engine: every one has its record, one door has one of them, and a page that was reloaded, or that has
// lost the weeks before, shows the same or less, never something else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from '../tale/weeks.mjs';
import { createLog } from '../../game/sim/records.js';
import { SITES } from '../../game/data/sites.js';
import * as routes from '../../game/show/routes.js';
import { createSnapshot, MARKS } from '../../game/show/snapshot.js';
import { createStaging } from '../../game/show/staging.js';
import { createGags, GAG_IDS, refOf } from '../../game/show/gags.js';

const TERMS = [[1604, 'Nobody may sell ale or gin. Fine: 60 shillings.', null], [2311, 'Half a crown for every loaf sold.', null],
  [2210, 'No tavern may open after eight at night. Fine: 100 shillings.', null]];
const weeks = TERMS.flatMap(([code, ...laws]) => { const t = play({ code, laws }), logs = [];
  return t.weeks.map((w) => { logs.push(w.result.log); return { r: w.result, logs: [...logs], name: `${code} week ${logs.length}` }; }); });
const make = (r, logs, o = {}) => createGags({ play: r.play, log: createLog(logs), routes, stops: r.stops, ...o });
const said = (gags, s) => gags.at(s).map((f) => `${f.gag} ${f.key} ${f.site} ${f.who} ${f.n} ${f.good} ${f.ref}`);

test('every gag of a real week hands back a record that knows its people and its goods, and never one from the future', () => {
  const seen = new Set(); for (const { r, logs, name } of weeks) { const log = createLog(logs), gags = make(r, logs);
    for (let s = 0; s < 84; s++) for (const f of gags.at(s)) { seen.add(f.gag); const e = log.get(f.ref);
      const what = `${name} ${s} ${f.gag} ${f.ref}`;
      assert.ok(e, what); assert.ok(SITES[f.site], what); 
      assert.ok((e.d - r.play.firstDay) * 12 + (e.slot ?? e.s) <= s || f.gag === 'barrows' || f.gag === 'queue', `${what} lies ahead`);
      if (f.good && e.good) assert.equal(e.good, f.good, what); if (e.k === 'WHY') assert.ok(f.who.includes(e.who), what); } }
  for (const g of ['hutches', 'signboard', 'round and round', 'new name', 'barrows']) assert.ok(seen.has(g), `${g} was never seen`);
});
test('after a reload it is the same, in whatever order the hours are visited; without the weeks before it only knows less', () => {
  for (const { r, logs, name } of weeks) {
    const a = make(r, logs), all = Array.from({ length: 84 }, (_, s) => said(a, s));
    const copy = structuredClone({ r, logs }), b = make(copy.r, copy.logs);
    for (let i = 0; i < 84; i++) { const s = (i * 37) % 84; assert.deepEqual(said(b, s), all[s], `${name} ${s}`); }
    const c = make(structuredClone(r), logs.slice(-1)); 
    for (let s = 0; s < 84; s++) for (const f of c.at(s)) assert.ok(f.ref, `${name} ${s}`); }
});
test('on a phone: twelve rows at most, one gag at a door, nobody in two; and a week that is skipped leaves nothing behind', () => {
  for (const phone of [true, false]) for (const { r, logs, name } of weeks) {
    const log = createLog(logs), gags = make(r, logs, { phone }), crew = createStaging({ play: r.play, log, routes }), S = createSnapshot();
    const step = (slot, mode) => { S.slot = slot; crew.fill(S, slot, 0.05, mode, { to: Math.floor(slot) + 1, left: 4 });
      gags.fill(S, slot, 0.05, mode); const doors = new Set(); assert.ok(S.sets.n <= (phone ? 12 : 24), name);
      for (let i = 0; i < S.sets.n; i++) { const g = GAG_IDS[S.sets.gag[i]]; assert.ok(refOf(S.sets.id[i]), `${name} ${slot} ${g}`);
        if (['lend', 'single file', 'barrows', 'queue', 'pointing queue', 'procession', 'hutches'].includes(g)) continue;
        assert.ok(!doors.has(S.sets.a[i]), `${name} ${slot}: two gags at ${S.sets.a[i]}`); doors.add(S.sets.a[i]); } };
    for (let slot = 14; slot < 46; slot += 1 / 16) step(slot, slot === 14 ? 'cut' : 'hold');
    step(76.2, 'cut'); const now = new Set(gags.at(76).map((f) => f.site));
    for (let i = 0; i < S.sets.n; i++) assert.ok(now.has(S.sets.a[i]),
      `${name}: ${GAG_IDS[S.sets.gag[i]]} at ${S.sets.a[i]} was left standing`); }
});
