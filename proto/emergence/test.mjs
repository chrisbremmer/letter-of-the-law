// node proto/emergence/test.mjs    checks: no names in the engine, rule validation, 100-run determinism, speed
import { readFileSync } from 'node:fs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import data from './data.mjs'; import standing from './standing.mjs'; import { makeTown } from './engine.mjs'; import { validate, EFFECTS } from './laws.mjs'; import { L, CASES } from './cases.mjs'; import { scenario } from './run.mjs';
if (!isMainThread) { parentPort.postMessage(Array.from({ length: workerData }, () => scenario())); }
else {
  let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, x); if (!c) bad++; };
  const src = ['engine.mjs', 'laws.mjs'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  const words = [...Object.keys(data.GOODS).filter(g => g !== 'coin'), ...data.FIRMS.flatMap(f => [f.kind, f.trade]), ...data.PLACES.map(p => p.name), 'loophole', 'exploit', 'bounty', 'curfew'];
  const found = words.filter(w => new RegExp(`\\b${w}s?\\b`, 'i').test(src)); ok('engine and rule engine name no good, trade, place or loophole', !found.length, found.join(', '));
  const ids = [...new Set(CASES.flatMap(c => c.laws.map(l => l.id)))].filter(i => !EFFECTS.includes(i) && new RegExp(`['"]${i}['"]`).test(src)); ok('engine names no law', !ids.length, ids.join(', '));
  ok('every trial law is valid', CASES.every(c => c.laws.every(l => !validate(l, data).length)));
  ok('bad rules rejected', [{ effect: 'win', on: { verb: ['sell'] } }, { effect: 'ban', on: { verb: ['fly'] } }, { effect: 'tax', on: { verb: ['sell'] } }, { effect: 'subsidy', on: { verb: ['sell'] }, amount: 1e9 }, { effect: 'ban', on: { verb: ['sell'], good: ['gold'] } }, { effect: 'ban', on: { verb: ['sell'] }, treasury: 1 }].every(l => validate(l, data).length));
  const h = (await Promise.all([34, 33, 33].map(k => new Promise((r, no) => { const w = new Worker(new URL(import.meta.url), { workerData: k }); w.on('message', r); w.on('error', no); })))).flat();
  ok('100 runs, one hash', h.length === 100 && new Set(h).size === 1, `${h.length} runs, ${new Set(h).size} distinct: ${h[0]}`); ok('other seeds differ', new Set([7, 8, 9].map(s => scenario(s))).size === 3);
  for (const [n, name, laws] of [[60, 'no law', []], [200, 'no law', []], [200, 'rat bounty', L.bounty('rat')], [200, 'four laws', CASES.filter(c => /sales tax|wealth|20 to 24, dawn|ration/.test(c.id)).flatMap(c => c.laws)]]) {
    const t = makeTown(data, { seed: 3, n, standing }); t.run(2); t.enact([...standing, ...laws]); const c = process.cpuUsage(), s = []; const t0 = performance.now(); for (let i = 0; i < 84 * 6; i++) { const a = performance.now(); t.stepSlot(); s.push(performance.now() - a); } const u = process.cpuUsage(c); s.sort((a, b) => a - b);
    console.log(`perf ${n} residents, ${name}: ${((u.user + u.system) / 6000).toFixed(0)} ms CPU per week, ${((performance.now() - t0) / 6).toFixed(0)} ms wall; one 2 h step median ${s[252].toFixed(2)} ms, p99 ${s[499].toFixed(1)} ms, worst ${s.at(-1).toFixed(1)} ms`);
  }
  process.exit(bad ? 1 : 0);
}
