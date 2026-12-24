// node tools/heavy.mjs node tests/town/calm.mjs [seeds=4] [weeks=6]   Towns with no laws at all: do they stay fed, solvent and content, and
// do the twelve live? One line a town, then what went wrong. Too slow for the unit tests.
import { makeTown } from '../../game/sim/engine.js';
import { ROSTER } from '../../game/data/roster.js';
const [seeds = 4, weeks = 6] = process.argv.slice(2).map(Number), bad = [], cpu = process.cpuUsage().user;
for (let seed = 1; seed <= seeds; seed++) {
  const t = makeTown({ seed }), hungry = new Map(); let missed = 0, low = 1e9;
  for (let d = 0; d < weeks * 7; d++) { t.run(1 / 7); low = Math.min(low, t.treasury); for (const r of t.R) if (r.hunger > 0) { missed++; if (r.named) hungry.set(r.name, (hungry.get(r.name) ?? 0) + 1); } }
  const w = t.weeks.at(-1), jobs = Object.groupBy(t.R, (r) => r.trade);
  console.log(`seed ${seed}: chest ${Math.round(t.treasury)} (lowest ${Math.round(low)}), trust ${w.trust}, missed suppers ${missed}, two days unfed ${w.starving}, no roof ${w.rough}, poor ${w.poor}, jobless ${t.R.filter((r) => t.seeking(r)).length}, ` +
    `bread ${w.price.bread}, wage ${w.wage}, trades ${Object.entries(jobs).map(([k, l]) => k.slice(0, 4) + l.length).join(' ')}, loose ${JSON.stringify(w.wild)}, over ${t.over}`);
  console.log('   ' + t.R.filter((r) => r.named).map((r) => `${r.name.split(' ')[0]} ${Math.round(r.money)}c trust ${Math.round(r.trust)}${hungry.has(r.name) ? ` hungry ${hungry.get(r.name)}x` : ''}`).join(', '));
  const owners = t.F.filter((f) => ROSTER[f.purse].owner !== 1).length; if (owners) console.log(`   ${owners} firms have changed hands`);
  if (t.over) bad.push(`seed ${seed} ended: ${t.over}`); if (w.trust < 50) bad.push(`seed ${seed} trust ${w.trust}`); if (w.starving > 3) bad.push(`seed ${seed} starving ${w.starving}`);
  for (const [name, n] of hungry) if (n > 2) bad.push(`seed ${seed} ${name} went hungry ${n} times`);
  for (const r of t.R) { if (r.post && r.job >= 0) bad.push(`seed ${seed} ${r.name} was hired`); if (![r.money, r.trust, ...r.stock].every(Number.isFinite) || r.stock.some((q) => q < -1e-6)) bad.push(`seed ${seed} ${r.name} has broken numbers`); }
}
console.log(bad.length ? 'WRONG\n  ' + bad.join('\n  ') : 'all calm', `${Math.round((process.cpuUsage().user - cpu) / 1000 / seeds / weeks)} ms of CPU a week`);
