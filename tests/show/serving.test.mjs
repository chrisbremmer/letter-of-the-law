// Punishments and gatherings as the stage is told of them: whoever serves a sentence, or is where a law wants them, is shown there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS } from '../../game/sim/data.js';
import { forkTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';
import { createPlayback } from '../../game/sim/playback.js';
import { lawsOf, quiet } from '../law/proof.mjs';

/** One week under a law, watched slot by slot. told: false leaves out recorder and playback, for the hash. */
function week(short, look = () => {}, told = true) {
  const t = forkTown(quiet(1)); if (told) t.rec = createRecords(t, { strict: true, base: t.day }); t.enact(lawsOf(short, 'L1', t).laws);
  if (!told) { t.run(1); return { hash: t.hash() }; }
  const tape = createPlayback(t), day0 = t.day; for (let s = 0; s < 84; s++) {
    const was = t.R.map((r) => [r.stocks, r.toil, r.exile, r.jail, t.day]); tape.step(); look(t, s, was); }
  const play = tape.finish(); return { t, play, log: createLog([t.rec.week(1)]), hash: t.hash(), day0 };
}
const cell = (p, s, w) => ({ act: ACTIONS[p.act[s * p.P + w]], spot: p.spot[s * p.P + w], in: p.flags[s * p.P + w] & 1 });
const OUT = 'ban loiter h=20-6 pen=';

test('a sentence is a record, with a cue where it fell, and hearing of it changes nothing', () => {
  for (const pen of ['shame', 'labour:3', 'banish', 'jail:2']) {
    const { play, log, hash, day0 } = week(OUT + pen), all = log.list('SENTENCE'); assert.ok(all.length > 2, `${pen}: ${all.length}`);
    assert.equal(week(OUT + pen, undefined, false).hash, hash, pen);
    for (const e of all) { assert.equal(e.kind, pen.split(':')[0]); const slot = (e.d - day0) * 12 + e.s;
      if (e.who >= 0 && slot < 84) assert.ok(play.cues.some((c) => c.slot === slot && c.who === e.who &&
        c.act === ACTIONS.indexOf('caught')), `${pen} ${JSON.stringify(e)}`); } }
});
test('whoever goes where a law wants them is shown there', () => {
  const seen = []; const { play } = week('require attend at=church d=sun pen=fine:20', (t, s) => t.R.forEach((r) => {
    if (r.busy === t.day * 12 + s % 12 && s % 12 < 11) seen.push([s, r.id]); }));
  assert.ok(seen.length > 20, `${seen.length}`); const there = seen.filter(([s, w]) => cell(play, s, w).spot === 17).length;
  assert.ok(there / seen.length > 0.9, `${there} of ${seen.length}`);
});
// The first hour of a sentence belongs to the constable's hand on their shoulder.
test('in the stocks before the courthouse, on town work by the Granary, beyond the stone: only those the engine holds there', () => {
  const held = { shame: ([stocks, , , jail, day], h) => stocks === day && !(jail > 0) && h >= 4 && h <= 8,
    'labour:3': ([, toil, , jail, day], h) => toil >= day && !(jail > 0) && h >= 4 && h <= 7 };
  for (const [pen, at, act] of [['shame', 13, 'idle'], ['labour:3', 12, 'work']]) {
    const now = []; const { play } = week(OUT + pen, (t, s, was) => {
      was.forEach((x, w) => { if (held[pen](x, s % 12)) now.push([s, w]); }); });
    let there = 0; for (const [s, w] of now) { const c = cell(play, s, w);
      if (c.act === act && c.spot === at) { there++; assert.ok(!c.in); } }
    assert.ok(now.length > 5 && there / now.length > 0.9, `${pen}: ${there} of ${now.length}`); }
  const gone = []; const { play } = week(`${OUT}banish`, (t, s) => t.R.forEach((r) => {
    if (r.exile && r.house < 0 && s % 12 > 3 && s % 12 < 9) gone.push([s, r.id]); })); assert.ok(gone.length > 5, `${gone.length} exiles`);
  for (const [s, w] of gone) assert.ok(!cell(play, s, w).in, `${w} is an exile and sits at home at ${s}`);
});
