// node tools/heavy.mjs node tests/town/gaps.mjs [--set=rats|goods|people] [--weeks=2] [--deep] [--seeds=1,2]
// Every gap that sim/guilt.js circles in a set of laws people really write, and every mend it offers for it. One row for each kind of
// gap: who went round, what is circled, the mends, how many did it before and after. --deep lives on under each mend and says what they
// think of next, and what it cost.
import { parts } from '../../game/clerk/rules.js';
import { forkTown } from '../../game/sim/engine.js';
import { createLog, createRecords } from '../../game/sim/records.js';
import { runs } from '../../game/sim/features.js';
import { guilty, patches } from '../../game/sim/guilt.js';
import { factsOf, translateAll } from '../../game/sim/translate.js';
import { fromShort } from '../../game/clerk/rules.js';
import { breeders, quiet } from '../law/proof.mjs';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, DEEP = process.argv.includes('--deep');
const SETS = {
  rats: ['bounty surrender rat amt=2c'],
  rewards: ['bounty surrender goose amt=6c', 'bounty surrender bucket amt=4c', 'bounty surrender chicken amt=5c', 'bounty sell bread amt=1s', 'bounty sell bucket amt=2c', 'bounty import grain amt=1s', 'bounty catch rat amt=2c'],
  drink: ['ban sell ale,gin', 'ban sell gin', 'ban sell ale', 'license sell drink amt=20c', 'tax sell drink amt=1s', 'tax sell gin amt=1c', 'ban sell drink h=20-0', 'ban sell ale at=tavern', 'ban sell drink d=sun'],
  food: ['cap sell bread amt=1c', 'ban sell cake', 'ban export grain', 'cap buy bread amt=2i/day', 'ration - bread amt=2i/day', 'ban sell bread who=baker', 'tax sell bread amt=1s', 'ban buy cake', 'cap own bread amt=2i'],
  doors: ['ban noise h=20-0 pen=fine:100', 'ban open who=tavernkeeper at=docks', 'ban open who=smith h=0-8', 'tax open who=tavernkeeper h=20-0 amt=10c', 'ban open who=tavernkeeper', 'ban open d=sun', 'tax hire who=employer amt=5c if=qty>4', 'ban work d=sun', 'ban sell ale who=tavernkeeper', 'tax open who=tavernkeeper amt=5c/day'],
  homes: ['cap rent house amt=8c', 'tax rent house amt=50%', 'ban rent house', 'cap own wood amt=1i#household', 'ban own goose', 'ban own rat', 'ban breed rat pen=fine:10', 'tax own goose amt=2c/week', 'cap buy wood amt=1i/day'],
  sea: ['ban import gin pen=fine:40', 'tax import gin amt=5s pen=fine:10', 'ban import goods h=20-6', 'ban import grain', 'ban export cloth pen=fine:40', 'ban export cloth,grain', 'tax export cloth amt=2c'],
};
const names = arg('set', 'rats').split(','), seeds = arg('seeds', '1,2').split(',').map(Number), weeks = Number(arg('weeks', 2)), only = arg('only', '');
const laws = names.flatMap((n) => SETS[n] ?? [n]).filter((l) => l.includes(only));
export function record(typed, rules, town, id = 'L1') { const x = translateAll(rules, { id, facts: factsOf(town) }); return { id, typed, via: 'typed', rules: x.rules, laws: x.laws, facts: x.used, start: { day: town.day }, x }; }
export function lived(before, rec, n) {
  const t = forkTown(before); t.rec = createRecords(t, { base: t.day, strict: true }); t.enact(rec.laws); const c = process.cpuUsage(), mondays = [before]; for (let w = 0; w < n; w++) { if (w) mondays.push(forkTown(t)); t.run(1); } const u = process.cpuUsage(c);
  return { t, mondays, ms: (u.user + u.system) / 1000 / n, log: createLog(Array.from({ length: n }, (_, w) => t.rec.week(w + 1))) };
}
const acts = (log) => { const m = new Map(); for (const e of log.list('WHY', { law: 'L1' })) if (!e.change) { const k = `${e.act}${e.good ? ':' + e.good : ''}`; (m.get(k) ?? m.set(k, new Set()).get(k)).add(e.who); } return m; };
const PLAIN = new Set(['sleep', 'idle', 'home', 'visit', 'work', 'stay', 'keep']);
const show = (m, not = new Set()) => [...m].filter(([k]) => !not.has(k) && !PLAIN.has(k.split(':')[0])).sort((a, b) => b[1].size - a[1].size).slice(0, 7).map(([k, s]) => `${k} ${s.size}`).join(', ');
for (const short of laws) for (const seed of seeds) {
  const before = short.includes(' rat') && !short.startsWith('ban own') ? breeders(seed) : quiet(seed), rules = fromShort(short), typed = rules.map((r) => parts(r).law).join(' '), rec = record(typed, rules, before);
  if (!rec.laws.length) { console.log(`${short}: NO LAW ${rec.x.left} ${rec.x.absent}`); continue; }
  const { t, log, ms, mondays } = lived(before, rec, weeks), seen = acts(log), done = new Set(); console.log(`\n== ${short} [${seed}] ${Math.round(ms)} ms, chest ${Math.round(t.treasury)}, trust ${t.trust().toFixed(1)}: ${show(seen)}`);
  for (const e of log.list('WHY', { law: 'L1' })) {
    if (e.change) continue; const g = guilty(e, rec); if (!g) continue; const key = `${e.act} ${e.good ?? ''} ${g.field} ${g.omitted ?? ''}`; if (done.has(key)) continue; done.add(key);
    const ok = runs(g.wouldCover), said = g.omitted ? `did not say ${g.omitted}` : `“${typed.slice(g.from, g.to)}”`, mends = patches(mondays[Math.floor(e.d / 7) - before.day / 7] ?? before, e, rec);
    console.log(`  ${e.act} ${e.good ?? ''} (${seen.get(`${e.act}${e.good ? ':' + e.good : ''}`).size}) circled ${g.field}: ${said} -> ${parts(g.wouldCover).law}${ok.ok ? '' : ' DOES NOT RUN ' + ok.missing}${mends.length ? '' : ` NO MEND (week ${Math.floor(e.d / 7) - before.day / 7 + 1})`}`);
    for (const m of mends) { let more = '';
      if (DEEP) { const r2 = record(m.text, m.sheet.rules, before), fresh = m.sheet.rules.some((r) => rules.some((o) => o.act === r.act)), l2 = fresh ? r2.laws : [...rec.laws, ...r2.laws.map((l) => ({ ...l, id: `M${l.id}` }))], b = lived(before, { laws: l2 }, weeks);
        more = ` | later: ${show(acts(b.log), new Set(seen.keys()))} | chest ${Math.round(b.t.treasury)}, trust ${b.t.trust().toFixed(1)}, fines ${Math.round(b.t.weeks.slice(-weeks).reduce((s, w) => s + w.fines, 0))}`; }
      console.log(`     ${m.was} -> ${m.now}: ${m.text}${more}`); }
  }
}
