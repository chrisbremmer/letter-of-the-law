// node tools/heavy.mjs node tests/town/prologue.mjs 1 60 [chest]   The rat prologue on many seeds: where does the chest last, and where does Nessa breed first?
import { makeTown } from '../../game/sim/engine.js'; import { AX } from '../../game/sim/data.js';
const L = [{ id: 'L0', statute: 'L0', effect: 'subsidy', on: { verb: ['surrender'], good: ['rat'] }, amount: 4 }], T = { solvent: 0, nessa: [], n: 0 }, ends = [];
for (let seed = +process.argv[2]; seed <= +process.argv[3]; seed++) { T.n++;
  const t = makeTown({ seed }), g = t.names.indexOf('rat'), c = AX.breed * t.NG + g; t.treasury = +(process.argv[4] ?? 2800); t.credit = 0; t.startCrisis({ id: 'rats', weeks: 9, loose: { rat: 200 }, dials: { room: { rat: 2 } } }); t.enact(L); let low = 1e9, dip = false, peak = 0;
  for (let d = 0; d < 21; d++) { t.run(1 / 7); const n = t.R.filter(r => r.stock[g] >= 2).length; if (peak > 5 && n < peak / 2) dip = true; peak = Math.max(peak, n); low = Math.min(low, t.treasury); }
  const n = t.R.filter(r => r.stock[g] >= 2).length, by = t.schemes.get(c), ok = !dip && low >= 0; if (ok) { T.solvent++; ends.push(n); } if (by?.by === 0) T.nessa.push(`${seed}${ok ? ' holds' : ' dips'} low ${low | 0} day ${by.day} ends ${n} trust ${t.trust().toFixed(0)}`); }
console.log(T.n, 'seeds, held', T.solvent, 'breeders at the end where it held', Math.min(...ends), Math.max(...ends)); console.log(T.nessa.join('\n'));
