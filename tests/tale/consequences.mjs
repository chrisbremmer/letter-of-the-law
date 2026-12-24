// Is the week about the law that was sealed? Reads the weeks kept by live-weeks.mjs, tells each again, and says how often a stop is about
// that law, how often Sunday's "What you got" follows from it or names the older law, and how long the telling took.
// node tools/heavy.mjs node tests/tale/consequences.mjs <folder> [stops.js to try] [print]
import { readFileSync, readdirSync } from 'node:fs';
import { deserialize } from 'node:v8';
import { pathToFileURL } from 'node:url';
import { createLog } from '../../game/sim/records.js';
import { guilty } from '../../game/sim/guilt.js';
import { hour, weekday } from '../../game/story/text.js';

const [dir, which = 'game/story/stops.js', print] = process.argv.slice(2), { stops, sunday } = await import(pathToFileURL(which).href);
const { check, failed } = await import(new URL('claims.js', pathToFileURL(which)).href);
const lawsOf = (log, c) => [...new Set((c?.refs ?? []).map((r) => log.get(r)?.law).filter(Boolean))], OLD = /^(the|under the|an) (old|older|last)|you struck out|last week|“/i;
const sum = { weeks: 0, stop: 0, first: 0, sunday: 0, none: 0, again: 0, twice: 0, bad: 0, long: 0 }, ms = { stops: [], sunday: [] }, silent = [], lost = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.bin')).sort()) {
  const { code, slices, weeks } = deserialize(readFileSync(`${dir}/${f}`)), log = createLog(slices), told = [];
  for (const w of weeks) {
    log.add(w.log); const seen = told.flatMap((r) => r.stops.map((s) => s.dodge)); let t = performance.now();
    const cards = stops({ log, week: w.week, book: w.book, play: w.play, guilt: guilty, seen }); ms.stops.push(performance.now() - t);
    const r = { ...w, stops: cards }; t = performance.now(); const sun = sunday(r, told); ms.sunday.push(performance.now() - t); told.push(r);
    const mine = w.book.filter((l) => l.start.day === w.days[0] && /^L[1-9]/.test(l.id)).map((l) => l.id), at = cards.findIndex((s) => mine.includes(s.law));
    const why = lawsOf(log, sun.got), names = sun.got && (why.length > 0 && why.every((l) => mine.includes(l)) || OLD.test(sun.got.text));
    sum.weeks++; if (at >= 0) sum.stop++; else silent.push(`${code} ${w.text}`); if (at === 0 || at === 1) sum.first++; if (names) sum.sunday++; else lost.push(`${code} ${w.text.slice(0, 50)} => ${sun.got?.text}`);
    if (!cards.length) sum.none++; if (cards.some((s) => seen.includes(s.dodge))) sum.again++;
    const all = [...cards.flatMap((s) => [s.card.who, s.card.did, s.card.up]), sun.got, sun.best, sun.person].filter(Boolean);
    for (const c of all) { const x = check(c, log); if (!x.ok) { sum.bad++; console.log('FALSE', c.text, x.bad); } }
    if (print) { console.log(`\n=== ${f.slice(0, 2)} town ${code}, week ${w.week}: ${w.text}`);
      for (const s of cards) console.log(`  ${mine.includes(s.law) ? '*' : ' '} ${s.kind} ${weekday(s.day)} ${hour(s.slot)} [${s.dodge}] ${s.card.who.text} | “${s.card.words.text.slice(0, 60)}”\n      ${s.card.did.text} | UP ${s.card.up?.text ?? '-'} | ${s.legal ? 'legal' : 'AGAINST'}`);
      console.log(`  ${names ? '*' : ' '} GOT ${sun.got?.text}\n    BEST ${sun.best?.text ?? '-'}\n    ${sun.person?.text ?? '-'}`); } } }
const pct = (n) => `${n} (${Math.round(100 * n / sum.weeks)}%)`, at = (l, q) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * q)].toFixed(1);
console.log(`\n${sum.weeks} weeks. A stop about this week's law: ${pct(sum.stop)}; first or second: ${pct(sum.first)}. Sunday names its true cause: ${pct(sum.sunday)}. No stop: ${sum.none}. A dodge told before: ${sum.again}. False: ${sum.bad}, refused ${failed.n} ${failed.last ? JSON.stringify(failed.last) : ''}`);
console.log(`ms: stops median ${at(ms.stops, 0.5)}, most ${at(ms.stops, 1)}; sunday median ${at(ms.sunday, 0.5)}, most ${at(ms.sunday, 1)}`);
if (print !== 'all') { console.log(`\nNo stop about the law:\n  ${silent.join('\n  ')}\nSunday without its cause:\n  ${lost.join('\n  ')}`); }
