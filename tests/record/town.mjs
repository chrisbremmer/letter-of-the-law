// A town with rats and three weeks of bounty behind it, and weeks played from there. For the tests of this folder.
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';
import { createPlayback } from '../../game/sim/playback.js';

export const law = (id, effect, verb, { good, ...o } = {}) => ({ id, statute: id, effect, on: { verb, ...(good && { good }) }, ...o });
export const BOUNTY = [law('L0', 'subsidy', ['surrender'], { good: ['rat'], amount: 4 })];
let start = null;
function ratTown() {
  if (start) return start; const t = makeTown({ seed: 53 }); t.treasury = 2800; t.credit = 0;
  t.startCrisis({ id: 'rats', weeks: 9, loose: { rat: 200 }, dials: { room: { rat: 2 } } }); t.enact(BOUNTY); t.run(3); t.treasury = 1600; t.credit = 400; return (start = t);
}
/** One week in a copy of that town. laws: the whole book. crisis: another problem as well. watch: called after each slot with the town. */
export function week(laws, { crisis = null, told = true, watch = null, change = laws === BOUNTY ? null : 'repeal', from = ratTown() } = {}) {
  const t = forkTown(from); if (told) t.rec = createRecords(t, { strict: true }); if (crisis) t.startCrisis(crisis);
  t.enact(laws, change ? [{ law: 'L0', change, laws: [...BOUNTY, ...laws] }] : []);
  if (!told) { t.run(1); return { t, hash: t.hash() }; }
  const before = { house: t.R.map((r) => r.house) }, tape = createPlayback(t); for (let s = 0; s < 84; s++) { tape.step(); watch?.(t, s); }
  const play = tape.finish(); return { t, play, laws, before, log: createLog([t.rec.week(1)]), hash: t.hash() };
}
