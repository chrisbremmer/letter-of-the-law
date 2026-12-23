// Grades the offline reader on the 60 test laws. node proto/compiler/score.mjs [-v]
import fs from 'node:fs';
import { TESTS } from './testlaws.mjs';
import { Reader } from './offline.mjs';
import { fromShort, sameLaw, describe, validateReply, canon } from './rules.mjs';
const lib = fs.readFileSync(new URL('./library.txt', import.meta.url), 'utf8').trim().split('\n');
const fair = (rules, t) => rules.length > 0 && t.gold.some(g => g !== '-' && sameLaw(rules, fromShort(g)));
const kindOnly = (rules, t) => rules.length > 0 && t.gold.some(g => g !== '-' && fromShort(g).some(w => rules.some(r => { const a = canon(r), b = canon(w); return a.do === b.do && a.act === b.act && a.obj === b.obj; })));
export function grade(reader, tests = TESTS) {
  return tests.map(t => {
    const r = reader.read(t.law), v = validateReply(r.reply), ok = fair(r.reply.rules, t);
    const g = !v.ok ? 'INVALID' : r.band === 'decline' ? (t.declineOk ? 'decline ok' : 'decline, readable') : ok ? `fair (${r.band})`
      : `${kindOnly(r.reply.rules, t) ? 'part right' : 'wrong'} (${r.band})`;
    return { t, r, g };
  });
}
if (import.meta.url === `file://${process.argv[1].replaceAll(' ', '%20')}`) {
  const out = grade(new Reader(lib)), n = {}, by = {};
  for (const { t, r, g } of out) {
    n[g] = (n[g] ?? 0) + 1; (by[t.kind] ??= {})[g] = (by[t.kind][g] ?? 0) + 1;
    if (process.argv[2]) console.log(`${t.id} [${g} ${r.conf.toFixed(2)}] ${t.law}\n     ${r.reply.rules.map(describe).join(' + ') || '-'}   <- ${r.near?.text}${r.reply.lost ? `\n     lost: ${r.reply.lost.join('; ')}` : ''}`);
  }
  console.log(n); console.log(by);
}
