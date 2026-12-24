// Ottilie against every book of books.mjs, printed as sentences. node tools/heavy.mjs node tests/term/schemes-books.mjs [seeds] [book ...]
// For each scheme: the town without the law never does it; the same Deal sold twice gives the same hash; and with the gap closed (or the law
// struck out) on the next Monday nobody does it for that law any more. Exits 1 if any of these fails.
import { pathToFileURL } from 'node:url';
import { loadavg } from 'node:os';
import { forkTown } from '../../game/sim/engine.js';
import { study, sell, finish, letter } from '../../game/sim/schemes.js';
import { nameOf } from '../../game/story/text.js';
import { BOOKS, calmTown, logOf, recordsOf, tuesday } from './books.mjs';

/** Everything known about one book in one town. calm: a town on the Monday of week 2. */
export function examine(calm, name) {
  const book = BOOKS[name], records = recordsOf(book, calm), t = tuesday(calm, records), before = t.hash(), from = process.cpuUsage(), monday = calm.day;
  const x = finish(study(t, { week: 2 })), cpu = process.cpuUsage(from), out = { name, records, ...x, ms: Math.round((cpu.user + cpu.system) / 1000), faults: [] };
  if (t.hash() !== before) out.faults.push('the search touched the town'); if (!x.deal) return out;
  const d = x.deal, acts = d.pairs.map((p) => p[0]), twin = forkTown(t); if (!sell(t, d)) out.faults.push('the sale was refused');
  t.run(6 / 7); const log = logOf(t, 1), week = t.hash();
  sell(twin, JSON.parse(JSON.stringify(d))); twin.run(6 / 7); if (twin.hash() !== week) out.faults.push('a replayed sale gave another week');
  out.letter = letter(d, log, records, [monday, monday + 6]); out.users = log.ask({ k: 'WHY', where: { act: acts, law: d.laws, change: null }, get: 'distinct', of: 'who' });
  if (!out.letter) out.faults.push('no letter');
  // The same clients, the same advice, but no law: nobody has a reason.
  const free = tuesday(calm, records, []); sell(free, d); free.run(6 / 7); if (logOf(free, 1).ask({ k: 'WHY', where: { act: acts, law: d.laws }, get: 'count' })) out.faults.push('they do it without the law');
  // The gap closed on the next Monday.
  const old = records.flatMap((r) => r.laws), mended = book.mend(old); t.enact(mended, d.laws.map((law) => ({ law, change: mended.length ? 'amend' : 'repeal', laws: old }))); t.run(1);
  const after = logOf(t, 2).ask({ k: 'WHY', where: { act: acts, law: d.laws, change: null }, get: 'distinct', of: 'who' });
  out.after = after; if (after) out.faults.push(`${after} still do it once the gap is closed`); return out;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const seeds = (process.argv[2] ?? '5,8,21').split(',').map(Number), names = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(BOOKS); let bad = 0, sold = 0, all = 0; const ms = [];
  for (const seed of seeds) { const calm = calmTown(seed);
    for (const name of names) {
      const x = examine(calm, name); all++; ms.push(x.ms); bad += x.faults.length; if (x.deal) sold++;
      console.log(`\nTown ${seed}. ${x.records.map((r) => r.typed).join(' ')}`);
      if (!x.deal) console.log(`  She sells nothing: ${x.why}.${x.tried.map((y) => ` [${y.pairs.map((p) => p.filter(Boolean).join(' ')).join(' + ')}: ${y.why}]`).join('')}`);
      else { console.log(`  ${x.letter?.text}`); console.log(`  (${x.deal.pairs.map((p) => p.filter(Boolean).join(' ')).join(' + ')}, to ${x.deal.to.map(nameOf).join(', ')}, up ${x.deal.purse} coins together. ${x.users} people that week, ${x.after} once it was mended.)`); }
      for (const f of x.faults) console.log(`  FAULT ${f}`);
    } }
  ms.sort((a, b) => a - b); console.log(`\n${sold} schemes in ${all} books, ${bad} faults. CPU ms for a search: median ${ms[ms.length >> 1]}, worst ${ms.at(-1)}. Load ${loadavg()[0].toFixed(1)}.`);
  process.exitCode = bad ? 1 : 0;
}
