// Seals laws in a real first term, one term for each, lives the first week, and says what the law did to the town.
// node tests/law/fresh/week.mjs [folder that holds game/] sheets.json [from] [to] [code] > out.jsonl
// sheets.json: [{ id, sheet }] with sheets as the clerk gives them, or { id, short } for rules or changes in shorthand. About 3 s each: bundle by 20.
// The week without the law is lived on a copy of last Monday's town, with everything else the same.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const [boxAt = '.', file, from = '0', to = '999', code = '1234'] = process.argv.slice(2), box = path.resolve(boxAt), at = (f) => import(pathToFileURL(path.join(box, 'game', f)).href);
const [{ createTerm }, { forkTown }, { H }, { fromShort, changeFromShort }, { factsOf, translate }, { createLog, createRecords }] = await Promise.all(['sim/term.js', 'sim/engine.js', 'sim/features.js', 'clerk/rules.js', 'sim/translate.js', 'sim/records.js'].map(at));
const isChange = (s) => /^(repeal|suspend|amend|exempt) /.test(s.trim());
const sheetOf = (x) => x.sheet ?? { typed: x.text ?? x.short, toWit: null, via: 'typed', keepBoth: false, rules: x.short.split(';').filter((s) => !isChange(s)).flatMap(fromShort), changes: x.short.split(';').filter(isChange).map(changeFromShort) };
/** Everything anybody does in a week, as { 'verb good': total }. */
function counting(town, live) {
  const had = H.did, acts = {}, whose = town;
  H.did = (T, r, verb, g, qty, c) => { if (had !== null) had(T, r, verb, g, qty, c); const w = typeof whose === 'function' ? whose() : whose; if (T === w && verb !== 'roam') { const k = `${verb} ${T.names[g] ?? ''}`; acts[k] = (acts[k] ?? 0) + qty; } };
  try { live(); } finally { H.did = had; } return acts;
}
const people = (l) => new Set(l.map((e) => e.who)).size, tally = (l, f) => { const o = {}; for (const e of l) { const k = f(e); (o[k] ??= new Set()).add(e.who); } return Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.size]).sort((a, b) => b[1] - a[1]).slice(0, 6)); };
const quiet = new Map();
for (const x of JSON.parse(readFileSync(file, 'utf8')).slice(+from, +to)) {
  const out = { id: x.id, code: +code }; try {
    const sheet = sheetOf(x), term = createTerm({ code: +code, trials: false }); term.start(); term.monday(); let res; const facts = factsOf(term.town), told = (sheet.rules ?? []).map((r) => translate(r, { id: 'x', facts })); const cpu = process.cpuUsage();
    const acts = counting(() => term.town, () => { res = term.seal(sheet); }), u = process.cpuUsage(cpu);
    if (!quiet.has(code)) { const t = forkTown(term.before); quiet.set(code, { acts: counting(t, () => t.run(1)), trust: t.trust(), purse: t.treasury }); }
    const calm = quiet.get(code), log = createLog([res.log]), ids = new Set([...sheet.rules?.length ? ['L1'] : [], ...res.book.filter((l) => l.end?.day === res.days[0] || l.history.length).map((l) => l.id)]);
    const mine = (k) => log.list(k, {}).filter((e) => ids.has(e.law)), why = mine('WHY'), led = mine('LEDGER');
    const moved = Object.fromEntries([...new Set([...Object.keys(acts), ...Object.keys(calm.acts)])].map((k) => [k, [Math.round(calm.acts[k] ?? 0), Math.round(acts[k] ?? 0)]]).filter(([, [a, b]]) => Math.abs(a - b) >= Math.max(5, 0.1 * a)).sort((a, b) => Math.abs(b[1][1] - b[1][0]) - Math.abs(a[1][1] - a[1][0])).slice(0, 8));
    Object.assign(out, { said: [...new Set(told.flatMap((x) => [x.absent, ...x.figures, ...x.left].filter(Boolean)))], same: Object.keys({ ...acts, ...calm.acts }).every((k) => acts[k] === calm.acts[k]), ms: Math.round((u.user + u.system) / 1000), engine: res.book.find((l) => l.id === 'L1')?.engine.length ?? 0, why: people(why), acts: tally(why, (e) => `${e.act}${e.good ? ` ${e.good}` : ''}${e.change ? ` (${e.change})` : ''}`),
      fined: people(mine('FINE')), fines: mine('FINE').length, claims: people(mine('CLAIM')), paid: led.length ? { up: led.filter((e) => e.sum > 0).length, down: led.filter((e) => e.sum < 0).length } : null, moved,
      trust: [Math.round(calm.trust), Math.round(res.after.trust)], purse: [Math.round(calm.purse), Math.round(res.after.purse)], bread: +res.after.bread.toFixed(1),
      cards: res.stops.map((s) => ({ law: s.law, kind: s.kind, dodge: s.dodge, legal: s.legal, who: s.card.who?.text, did: s.card.did?.text, up: s.card.up?.text ?? null, mend: !!s.guilt })) });
  } catch (e) { out.error = String(e.message ?? e); }
  console.log(JSON.stringify(out));
}
