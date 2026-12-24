// node tools/heavy.mjs node tests/clerk/practice.mjs [--set 1-8] [--show]   How the clerk does on the practice laws in lab/laws/dev. A measure, not a gate.
// refused: status nothing. fair: the sheet is near one of the author's accepted readings. near: that, or an offer or a Did you mean is.
// The accepted readings use the whole rule language, so a law that wave 1 cannot run counts against us here however well it is read.
import { readFileSync } from 'node:fs';
import { best } from '../../game/clerk/offline/match.js';
import { upgrade } from '../../game/clerk/rules.js';
import { runs } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';
import { clerkWith, ctx, runsWith, sound } from './help.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; }, show = process.argv.includes('--show');
const real = process.argv.includes('--real'), can = real ? runs : runsWith('scope', 'each'), clerk = real ? clerkWith(runs, translate) : clerkWith(can); clerk.warm();
const lines = (f) => readFileSync(new URL(`../../lab/laws/dev/${f}`, import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const sum = { n: 0, law: 0, most: 0, wish: 0, change: 0, nothing: 0, labelled: 0, fair: 0, near: 0, canRun: 0, canFair: 0, canNear: 0 }, ms = [];
for (const k of arg('--set') ? [arg('--set')] : [1, 2, 3, 4, 5, 6, 7, 8]) {
  const labels = new Map(lines(`dev-${k}.labels.jsonl`).map((x) => [x.id, (x.accept ?? []).map((a) => [].concat(a).map(upgrade))]));
  for (const { id, text } of lines(`dev-${k}.jsonl`)) {
    const t = process.cpuUsage(), r = clerk.read(text, ctx); ms.push(process.cpuUsage(t).user / 1000); sound(r, text, can); sum.n++; sum[r.status]++;
    const want = labels.get(id) ?? []; let a = 0, b = 0;
    if (want.length) {
      sum.labelled++; const on = (s) => (s?.rules.length ? best(s.rules, want) : 0); a = on(r.sheet); b = Math.max(a, ...[...r.offers, ...r.did].map((o) => on(o.sheet)));
      if (a >= 0.7) sum.fair++; if (b >= 0.7) sum.near++; if (want.some((l) => l.every((x) => can(x).ok))) { sum.canRun++; if (a >= 0.7) sum.canFair++; if (b >= 0.7) sum.canNear++; }
    }
    if (show) console.log(`${r.status.padEnd(7)} ${a.toFixed(2)} ${b.toFixed(2)} ${text.slice(0, 110)}\n         ${r.sheet ? `= ${r.parts.map((p) => p.law).join(' + ') || r.say}` : `? ${r.offers.map((o) => o.text).join(' | ')}`}${r.left.length ? `  [left: ${r.left.join(' / ')}]` : ''}`);
  }
}
ms.sort((x, y) => x - y); console.log(JSON.stringify(sum), `cpu ms: median ${ms[ms.length >> 1].toFixed(1)}, worst ${ms.at(-1).toFixed(0)}`);
