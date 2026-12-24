// Reads the 120 fresh laws with the clerk, without live Claude, at the desk of the first Monday of a first term: rats, and the old bounty.
// node tests/law/fresh/read.mjs [folder that holds game/] > readings.json     A minute at most, so start it with tools/heavy.mjs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const box = path.resolve(process.argv[2] ?? '.'), at = (f) => import(pathToFileURL(path.join(box, 'game', f)).href);
export function laws() {
  let who = 0, k = 0; const out = [];
  for (const l of readFileSync(new URL('./laws.txt', import.meta.url), 'utf8').split('\n')) {
    if (!l.trim() || l.startsWith('# ')) continue; const f = /^@ (\d+) (.*)$/.exec(l); if (f) { who = +f[1]; k = 0; continue; }
    const [text, means] = l.split(' => '); out.push({ id: `${String(who).padStart(2, '0')}${'abcd'[k++]}`, text, means });
  }
  return out;
}
const [{ createTerm }, { createClerk }, { runs }, { translate, factsOf }] = await Promise.all(['sim/term.js', 'clerk/clerk.js', 'sim/features.js', 'sim/translate.js'].map(at));
const term = createTerm({ code: 1234, trials: false }); term.start(); const M = term.monday();
const clerk = createClerk({ runs, translate, facts: () => factsOf(term.town) }), ctx = { ...term.ctx(), problem: M.problem };
clerk.warm();
const out = laws().map((l) => { const r = clerk.read(l.text, ctx), o = (x) => ({ text: x.text, sheet: x.sheet, left: x.left });
  return { ...l, status: r.status, source: r.source, say: r.say, law: r.parts.map((p) => p.law).join(' '), sheet: r.sheet, left: r.left, figures: r.figures, absent: r.absent, gap: r.gap, same: r.same?.id ?? null, offers: r.offers.map(o), did: r.did.map(o) }; });
console.log(JSON.stringify(out, null, 1));
