// Writes the trained model as compact text, and opens it again. pack(model) -> string, open(string) -> model
import fs from 'node:fs';
export function pack({ M, R }, known) {
  const by = new Map(); for (const [f, w] of M.words) by.set(f, w); const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-<=>?@^_{}'; if (M.classes.length > A.length) throw new Error('too many classes');
  // weights go to one letter each: class letter, then the weight in steps of 0.2 around the middle of the alphabet
  const q = w => { const k = Math.max(-39, Math.min(39, Math.round(w * 5))); return A[k + 40]; }, line = w => { let s = ''; for (let i = 0; i < w.length; i += 2) if (Math.round(w[i + 1] * 5)) s += A[w[i]] + q(w[i + 1]); return s; };
  const words = [...by].map(([f, w]) => [f, line(w)]).filter(x => x[1]).sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x.join('\t')).join('\n');
  const count = [...M.count].filter(([, n]) => n > 1).sort().map(([k, n]) => `${k} ${n}`).join('\n'), rk = Object.entries(R).filter(([, w]) => Math.abs(w) >= .04).sort().map(([k, w]) => `${k} ${Math.round(w * 100)}`).join('\n');
  return { classes: M.classes.join(' '), nd: M.nd, words, count, rank: rk, known: known.sort().join(' ') };
}
export function write(m, known) {
  const p = pack(m, known); fs.writeFileSync(new URL('weights.mjs', import.meta.url), `// Written by build.mjs. Do not edit. Word weights, counts of laws seen, scorer weights, and words that need no spelling help.\n${Object.entries(p).map(([k, v]) => `export const ${k} = ${typeof v === 'number' ? v : '`' + v.replace(/[`\\$]/g, x => '\\' + x) + '`'};`).join('\n')}\n`);
}
