// What week.mjs found, in numbers: node tests/law/fresh/count.mjs week.jsonl [more.jsonl]
// moved: three people or more changed what they do, with the law named as the cause. money: only fines, taxes or claims. idle, said: nobody was
// touched, and the clerk had said so at sealing. idle, not said: nobody was touched, and only the card on Sunday says so.
// ways round: somebody kept to the letter and not to the purpose (a friend's name, other hours, another word). Worth a card.
import { readFileSync } from 'node:fs';
const ROUND = /^(front|register|lend|shift|relabel|swap|release|circle|relocate|vacate|split|covert|nightrun|permit|proxy|passoff|breed|underpay|hide)\b/;
const QUIET = /compliance|nobody|no shop|no landlord|no children|no one|there (is|are) no/i;
const rows = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)));
const by = { moved: [], money: [], 'idle, said': [], 'idle, not said': [], failed: [] }, round = [];
for (const r of rows) {
  if (r.error) { by.failed.push(r.id); continue; }
  if (Object.keys(r.acts).some((a) => ROUND.test(a))) round.push(r.id);
  by[r.why >= 3 ? 'moved' : r.claims + r.fined > 0 || r.paid ? 'money' : (r.said ?? []).some((s) => QUIET.test(s)) ? 'idle, said' : 'idle, not said'].push(r.id);
}
console.log(`${rows.length} laws sealed`); for (const [k, l] of Object.entries(by)) console.log(`${k}: ${l.length}  ${l.join(' ')}`);
console.log(`ways round: ${round.length}  ${round.join(' ')}`);
