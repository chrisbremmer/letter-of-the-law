// Whole towns played without a picture, for the determinism gate. Imported in Node and, served from the repo root, in a bare page of any
// browser: that is how the same town is compared between them. No Node imports here.
import { playerOf } from '../players/index.mjs';

/** The hash after every week of one term. */
export async function term(code, player = 'careless', weeks = undefined) {
  const { playTerm } = await import('../../game/shell/game.js');
  const r = await playTerm({ code, player: playerOf(player), weeks, check: false });
  return { hashes: r.hashes, how: r.ending?.how ?? null, laws: r.laws.map((l) => l.typed) };
}
// Engine laws that touch many parts of a week: money, hours, hoarding, rents, the ship. Used while the term is still a stub.
const LAWS = [
  { id: 'L1', statute: 'L1', effect: 'subsidy', on: { verb: ['surrender'], good: ['rat'] }, amount: 4 },
  { id: 'L2', statute: 'L2', effect: 'ban', on: { verb: ['operate'] }, who: { trade: ['publican'] }, when: { from: 20, to: 6 }, fine: 40 },
  { id: 'L3', statute: 'L3', effect: 'cap', on: { verb: ['sell'], good: ['bread'] }, amount: 3, fine: 12 },
  { id: 'L4', statute: 'L4', effect: 'ban', on: { verb: ['export'], good: ['grain'] }, fine: 60 }];
/** The engine alone: a hash for each week. law: which of the laws above is added on the second Monday. */
export async function engine(seed, weeks = 3, law = 0) {
  const { makeTown } = await import('../../game/sim/engine.js'), town = makeTown({ seed }), out = [];
  for (let w = 0; w < weeks; w++) { if (w === 1) town.enact([LAWS[law % LAWS.length]]); town.run(1); out.push(town.hash()); }
  return out;
}

/** What went wrong in a list of runs that should all be alike, or null. */
export function compare(list) {
  const first = JSON.stringify(list[0].hashes); if (!list[0].hashes.length) return 'no weeks';
  const i = list.findIndex((r) => JSON.stringify(r.hashes) !== first); if (i < 0) return null;
  const week = list[0].hashes.findIndex((h, w) => h !== list[i].hashes[w]); return `run ${i + 1} parts from run 1 in week ${(week < 0 ? list[0].hashes.length : week) + 1}`;
}
/** Hashes that never change prove nothing, so they fail too. */
export function hollow(byCode) {
  const all = Object.values(byCode).map((r) => r.hashes.join()), weeks = Object.values(byCode).some((r) => r.hashes.length > 1 && new Set(r.hashes).size === 1);
  return weeks ? 'the hash is the same in different weeks' : all.length > 1 && new Set(all).size < all.length ? 'different towns share their hashes' : null;
}

/**
 * Lives one week three times: as the term lives it, from a fork with the recorder off, and from a fork without last week's book.
 * It watches town.enact during the seal, so the forks get exactly the laws the term gave. town() is the term's town; seal() returns { hash }.
 */
export async function thrice({ Town, forkTown }, town, seal, outside = () => null) {
  const enact = Town.prototype.enact, calls = []; let week;
  Town.prototype.enact = function (laws, changed) { if (this === town()) calls.push({ laws, changed, off: forkTown(this), bare: forkTown(this) }); return enact.call(this, laws, changed); };
  try { week = await seal(); } finally { Town.prototype.enact = enact; }
  const at = calls.at(-1); if (!at) return { hash: week.hash, fault: 'no enact was seen at the seal, so nothing was compared' };
  // what came from outside, day by day: people noticing an idle Monday, and Ottilie's sale on Tuesday
  const more = outside(week.week), live = (t, ...a) => { t.enact(...a);
    for (let k = 0; k < 84; k++) { if (k % 12 === 0) more?.(t, k / 12 + 1); t.stepSlot(); } return t.hash(); }, off = live(at.off, at.laws, at.changed), bare = live(at.bare, at.laws);
  const fault = off === week.hash && bare === week.hash ? null : off === bare ? 'both forks moved. Either recording matters, or the term changes the town between enact and Sunday'
    : [off !== week.hash && 'the hash moves with the recorder off', bare !== week.hash && "the hash moves without last week's book"].filter(Boolean).join('; ');
  return { hash: week.hash, fault };
}
