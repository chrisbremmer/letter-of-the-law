// node tools/heavy.mjs node tests/clerk/everyday.mjs [file] [--real] [--show] [--wrong]   How the clerk does on everyday laws. A measure; plain.test.mjs is the gate.
// sure: the clerk shows it as the law, with a seal under it. taps: right on the sheet, or among what he offers. wrong: sure, and not right.
// Without --real every law of the rule language is let through, so that the reading is measured and not the engine.
// The first run on each set, before anything was mended with it (whole language), and the last run on the town as it was built that day:
//   everyday.txt    198 laws  written before the grammar was built, and used to build it     last, real engine: sure 94.4%  taps 95.5%  wrong 0
//   everyday-2.txt  106 laws  first: sure 74.5%  taps 89.6%  wrong 3 (2 say so openly)       last, real engine: sure 89.6%  taps 90.6%  wrong 1 (says so)
//   everyday-3.txt   91 laws  first: sure 79.1%  taps 91.2%  wrong 1                         last, real engine: sure 87.9%  taps 93.4%  wrong 0
//   everyday-4.txt   96 laws  first: sure 67.7%  taps 83.3%  wrong 2 (1 was right by eye)    last, real engine: sure 76.0%  taps 85.4%  wrong 0
//   everyday-5.txt   56 laws  first: sure 76.8%  taps 87.5%  wrong 0                         last, real engine: sure 78.6%  taps 89.3%  wrong 0
//   fresh-phone.txt  92 laws  two fresh typists' laws, 240 in all; by their own count     last, real engine: sure 83.7%  taps 95.7%  wrong 0
//   fresh-lawyer.txt 76 laws    the clerk before got 52 right and sure, and 14 wrong       last, real engine: sure 77.6%  taps 93.4%  wrong 0
// First runs of the next three are on the real engine, each written after the clerk was mended with everything above it:
//   everyday-6.txt   54 laws  first: sure 53.7%  taps 68.5%  wrong 1 (right by eye)        last, real engine: sure 85.2%  taps 92.6%  wrong 0
//   everyday-7.txt   49 laws  first: sure 57.1%  taps 73.5%  wrong 1 (right by eye)        last, real engine: sure 87.8%  taps 91.8%  wrong 0
//   everyday-8.txt   31 laws  first: sure 67.7%  taps 74.2%  wrong 2                       last, real engine: sure 90.3%  taps 96.8%  wrong 0
// Judged by eye against what the typist wanted, on the real engine (words only; run them with any loop over clerk.read):
//   fresh-pub.json   80 laws  first, by its own typist: sure 25.0%  taps 43.8%  wrong 1
//   fresh-clever.json 80 laws first, by its own typist: sure 32.5%  taps 43.8%  wrong 1
//   strangers-9.json 80 laws  first: sure 13.8% (11)  taps 66.3% (53)  wrong 1 ("say please" became "say"). Judged by the clerk's maker, who also wrote them. Its causes were mended afterwards, so a second run proves nothing.
// The other laws in each file have no single answer (?), and only count as shown sure or asked. lab:dev is mostly such laws, and jokes.
import { runs } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';
import { validateRule } from '../../game/clerk/rules.js';
import { clerkWith, ctx } from './help.mjs';
import { load, right } from './judge.mjs';

const has = (k) => process.argv.includes(k), real = has('--real'), all = (r) => ({ ok: !validateRule(r).length, missing: [] });
const clerk = real ? clerkWith(runs, translate) : clerkWith(all); clerk.warm();
const file = process.argv.slice(2).find((a) => a[0] !== '-') ?? 'everyday.txt', sum = { n: 0, right: 0, taps: 0, wrong: 0, asked: 0, hard: 0, hardSure: 0 }, ms = [], by = {};
for (const { text, want } of load(file)) {
  const t = performance.now(), r = clerk.read(text, ctx); ms.push(performance.now() - t); const sure = Boolean(r.sheet), ok = right(r.sheet, want, ctx.book);
  const near = ok || [...r.offers, ...r.did].some((o) => right(o.sheet, want, ctx.book)); let mark = '';
  if (!want) { sum.hard++; if (sure) { sum.hardSure++; mark = 'SURE?'; } else mark = 'asks'; }
  else { sum.n++; if (ok) sum.right++; if (near) sum.taps++; if (!sure) sum.asked++; else if (!ok) sum.wrong++; mark = ok ? 'ok' : sure ? 'WRONG' : near ? 'taps' : 'miss'; }
  if (sure) { const s = (by[r.source] ??= [0, 0]); s[ok ? 0 : 1]++; }
  if (has('--sure') && !sure) continue; if (has('--show') || (has('--wrong') && !['ok', 'asks'].includes(mark))) console.log(`${mark.padEnd(5)} ${r.source.padEnd(6)} ${text}\n        ${r.sheet ? `= ${r.parts.map((p) => p.law).join(' + ') || r.say}${r.left.length ? `  [left: ${r.left.join(' / ')}]` : ''}` : `? ${r.offers.map((o) => o.text).join(' | ')}`}`);
}
ms.sort((a, b) => a - b); const pc = (n) => `${n} (${(100 * n / sum.n).toFixed(1)}%)`;
console.log(`${file}${real ? ', real engine' : ''}: ${sum.n} laws. right and sure ${pc(sum.right)}, right within two taps ${pc(sum.taps)}, wrong but sure ${pc(sum.wrong)}, asked ${pc(sum.asked)}. ${sum.hard} with no single answer: ${sum.hardSure} shown as sure`);
console.log('sure by source, right/not:', JSON.stringify(by), `ms: median ${ms[ms.length >> 1].toFixed(1)}, worst ${ms.at(-1).toFixed(0)}`);
