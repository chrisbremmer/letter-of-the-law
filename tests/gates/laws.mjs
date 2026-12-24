// node tools/heavy.mjs node tests/gates/laws.mjs --set dev|held-now             Reads practice laws in a real town and writes a sheet for each, for marking.
// ... --marks tmp/a.jsonl,tmp/b.jsonl[,tmp/c.jsonl]     Counts the marks: two markers, then one who settles what they disagree on.
//       A mark is one line: {"id":"held-1-01","fair":true,"enactable":true,"refused":false}. QUALITY.md, section 2, says what the words mean.
// ... --junk 2000                     Every typed text must leave something that can be sealed. Then seals each different sheet and lives the week.
// held-final is the last exam and is used once, by the orchestrator, after the reader is frozen. It needs --exam as well, and its answers are never read here.
// Live Claude is wave 2: --clerk live is not built.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { budget, fingerprint, isStub, ledger, options, ROOT, stubs, verdict } from './lib.mjs';
import { junk, markSheet, settle, sheetFaults } from './texts.mjs';

const o = options({ set: '', clerk: 'local', marks: '', junk: 0, code: 5100, cpu: 60, exam: false, show: false });
if (o.clerk !== 'local') { console.error('--clerk live belongs to wave 2 and is not built.'); process.exit(64); }
if (!o.junk && !['dev', 'held-now', 'held-final'].includes(o.set)) { console.error('--set dev, held-now or held-final, or --junk <n>'); process.exit(64); }
if (o.set === 'held-final' && !o.exam) { console.error('held-final is the last exam. Only the orchestrator runs it, once, with --exam.'); process.exit(64); }

const lines = (url) => readFileSync(url, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
function textsOf(set, { labels = false } = {}) {
  const dir = new URL(`lab/laws/${set}/`, ROOT), all = readdirSync(dir).filter((f) => f.endsWith('.jsonl') && !f.includes('labels')).sort();
  return all.flatMap((f) => { const by = labels ? new Map(lines(new URL(f.replace('.jsonl', '.labels.jsonl'), dir)).map((x) => [x.id, x])) : null; return lines(new URL(f, dir)).map((t) => ({ ...t, label: by?.get(t.id) ?? null })); });
}
const PARTS = ['clerk/clerk.js', 'sim/translate.js', 'sim/term.js', 'sim/worker.js', 'sim/engine.js'], missing = stubs(PARTS), town = !missing.length;

/** The clerk in a real town, through the same messages the page sends. While the town is a stub: the clerk alone, on hand-made figures. */
async function desk() {
  const { runs } = await import('../../game/sim/features.js'), { validateRule, validateChange } = await import('../../game/clerk/rules.js'), test = { runs, validateRule, validateChange };
  if (!town) {
    if (isStub('game/clerk/clerk.js')) return null; const [{ createClerk }, { translate }, { monday }] = await Promise.all(['../../game/clerk/clerk.js', '../../game/sim/translate.js', '../fixtures/readings.mjs'].map((f) => import(f)));
    const M = monday(), clerk = createClerk({ runs, translate, facts: () => M.facts }); clerk.warm(); return { test, read: async (text) => clerk.read(text, { book: M.book, problem: M.problem, week: 1 }), seal: null };
  }
  const { createHostClient } = await import('../../game/shell/host-client.js'), host = createHostClient({ inline: true }); let code = o.code, over = false; await host.send('boot', { code }); await host.send('monday');
  return { test, read: (text) => host.send('read', { text }), close: () => host.dispose(),
    /** One more week with this sheet. A town that has ended makes way for the next. */
    async seal(sheet) { if (over) { host.restart(); await host.send('boot', { code: ++code }); await host.send('monday'); } const w = await host.send('seal', { sheet }); over = Boolean(w.over); if (!over) await host.send('monday'); return w; } };
}

const D = await desk(); if (!D) verdict('laws', 'NOT MEASURED', 'the clerk is still a stub', { missing, keep: false }); else { try { await (o.junk ? promise() : o.marks ? marked() : practice()); } finally { D.close?.(); } }

async function practice() {
  const exam = o.set === 'held-final', all = textsOf(o.set, { labels: !exam }), out = `tmp/laws-${o.set}-${o.clerk}.jsonl`, sum = { texts: 0, law: 0, most: 0, wish: 0, change: 0, nothing: 0 }, bad = [], ms = [];
  const near = { labelled: 0, reading: 0, within: 0 }, { best } = await import('../../game/clerk/offline/match.js'), { upgrade } = await import('../../game/clerk/rules.js');
  mkdirSync(new URL('tmp/', ROOT), { recursive: true }); writeFileSync(new URL(out, ROOT), '');
  for (const t of all) {
    const c = process.cpuUsage(), r = await D.read(t.text); ms.push(process.cpuUsage(c).user / 1000); sum.texts++; sum[r.status]++; for (const f of sheetFaults(r, t.text, D.test)) bad.push(`${t.id}: ${f}`);
    const want = (t.label?.accept ?? []).map((a) => [].concat(a).map(upgrade)); if (want.length) { near.labelled++; const on = (s) => (s?.rules.length ? best(s.rules, want) : 0), a = on(r.sheet);
      if (a >= 0.7) near.reading++; if (Math.max(a, ...[...r.offers, ...r.did].map((x) => on(x.sheet))) >= 0.7) near.within++; }
    appendFileSync(new URL(out, ROOT), `${JSON.stringify(markSheet(t, r))}\n`); if (o.show) console.log(`${r.status.padEnd(7)} ${t.text.slice(0, 90)}\n        ${markSheet(t, r).reading ?? markSheet(t, r).offers.join(' | ')}`);
  }
  ms.sort((a, b) => a - b); for (const b of bad.slice(0, 12)) console.log(`  ${b}`); console.log(`  ${JSON.stringify(sum)}, median ${ms[ms.length >> 1]?.toFixed(1)} ms of CPU, worst ${ms.at(-1)?.toFixed(0)}`);
  if (near.labelled) console.log(`  a rough machine guess, not the gate: of ${near.labelled} laws with an author's answer, the reading is near it in ${near.reading}, the reading or a ticket in ${near.within}`);
  verdict('laws', bad.length ? 'FAIL' : missing.length ? 'NOT MEASURED' : 'PARTIAL', `${sum.texts} texts read, ${sum.nothing} refused, ${bad.length} broken sheets. Fairness needs markers: sheets in ${out}`, { file: `laws-${o.set}-${o.clerk}`, missing, detail: { sum, near, bad } });
}

function marked() {
  const files = o.marks.split(','), sheets = `tmp/laws-${o.set}-${o.clerk}.jsonl`; for (const f of files) if (!existsSync(new URL(f, ROOT))) throw new Error(`no marks at ${f}`);
  const ids = existsSync(new URL(sheets, ROOT)) ? lines(new URL(sheets, ROOT)).map((x) => x.id) : textsOf(o.set).map((t) => t.id), r = settle(ids, files.map((f) => lines(new URL(f, ROOT)))), pct = (n) => Math.round((1000 * n) / ids.length) / 10;
  if (r.open.length) console.log(`  ${r.open.length} still unmarked, or in dispute with nobody to settle them: ${r.open.slice(0, 12).join(' ')}`);
  const want = { fair: 80, enactable: 85, refused: 15 }, ok = pct(r.fair) >= want.fair && pct(r.enactable) >= want.enactable && pct(r.refused) <= want.refused;
  verdict('laws', r.open.length ? 'PARTIAL' : ok ? 'pass' : 'FAIL', `${o.set}, no live Claude: fair ${pct(r.fair)}% (wanted 80), enactable ${pct(r.enactable)}% (wanted 85), refused ${pct(r.refused)}% (at most 15), of ${ids.length}`, { file: `laws-${o.set}-${o.clerk}-marked`, detail: { counts: r, markers: files.length } });
}

async function promise() {
  const texts = [...junk(o.junk), ...textsOf('dev').map((t) => t.text), ...textsOf('held-now').map((t) => t.text)], bad = [], sheets = new Map();
  for (const t of texts) { let r; try { r = await D.read(t); } catch (e) { bad.push(`threw on ${JSON.stringify(t).slice(0, 80)}: ${e?.message}`); continue; } for (const f of sheetFaults(r, t, D.test)) bad.push(f);
    const s = r.sheet ?? r.offers?.[0]?.sheet; if (s) sheets.set(JSON.stringify([s.rules, s.changes]), s); }
  const L = ledger('laws-sealed', fingerprint(['game/sim/', 'game/clerk/', 'game/data/'])), B = budget(o.cpu); let left = 0;
  if (D.seal) for (const [k, s] of sheets) { if (L.has(k)) continue; if (B.over()) { left++; continue; } try { const w = await D.seal(s); L.put(k, { ok: /^[0-9a-f]{8}$/.test(w.hash) }); } catch (e) { L.put(k, { ok: false, why: String(e?.message ?? e) }); } } L.save();
  if (D.seal) for (const [k, s] of sheets) if (L.has(k) && !L.runs[k].ok) bad.push(`the week broke after "${s.typed.slice(0, 60)}": ${L.runs[k].why ?? 'no hash'}`);
  for (const b of bad.slice(0, 12)) console.log(`  ${b}`);
  verdict('laws-junk', bad.length ? 'FAIL' : !D.seal ? 'NOT MEASURED' : left ? 'PARTIAL' : 'pass', `${texts.length} texts, ${bad.length} without a sound law to seal, ${sheets.size} different sheets${D.seal ? `, ${sheets.size - left} sealed` : ', none sealed'}`, { missing, detail: { bad } });
}
