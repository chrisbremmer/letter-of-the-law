// Lists the real words that the spelling in game/clerk/plain-spelling.js would turn into one of the clerk's own ("shopping" into "shipping").
// Run it by hand after adding words to the grammar: node tests/clerk/real-words.mjs [write]. Without "write" it says how many are missing.
// It needs a word list of the kind that Unix systems keep in /usr/share/dict; the game itself needs only the result.
import { readFileSync, writeFileSync } from 'node:fs';
import '../../game/clerk/plain.js';
import { isKnown, mend } from '../../game/clerk/plain-spelling.js';

const FILE = new URL('../../game/clerk/plain-spelling.js', import.meta.url), NONE = new Set();
const common = readFileSync(new URL('../../lab/clerk/offline/real-words.txt', import.meta.url), 'utf8').split(/\s+/);
const book = readFileSync('/usr/share/dict/words', 'utf8').split('\n').filter((w) => /^[a-z]{3,12}$/.test(w));
const ends = (w) => [w, `${w}s`, /e$/.test(w) ? `${w}d` : `${w}ed`, `${w.replace(/e$/, '')}ing`, `${w}er`, `${w}ers`, `${w.replace(/y$/, 'i')}es`,
  // rob, robbed, robbing, robber
  ...(/^[^aeiou]*[aeiou][bdglmnprt]$/.test(w) ? ['ed', 'ing', 'er', 'ers'].map((e) => w + w.at(-1) + e) : [])];
// a short word is worth all its endings; of a long one the list itself will do
const real = [...new Set([...common, ...common.flatMap(ends), ...book, ...book.filter((w) => w.length < 6).flatMap(ends)])].filter((w) => w.length > 3 && w.length < 13 && !isKnown(w) && mend(w, NONE) !== w).sort();
const src = readFileSync(FILE, 'utf8'), was = src.match(/unpack\(`([^`]*)`\)/)[1];
/** Sorted words share their beginnings: a digit says how many letters are the same as in the word before. */
const pack = (l) => l.map((w, i) => { const p = l[i - 1] ?? ''; let k = 0; while (k < 9 && k < w.length && w[k] === p[k]) k++; return k + w.slice(k); }).join('');
const now = `\n${pack(real).match(/.{1,130}/g).join('\n')}\n`;
if (process.argv[2] === 'write') writeFileSync(FILE, src.replace(`unpack(\`${was}\`)`, `unpack(\`${now}\`)`));
console.log(`${real.length} words, ${now.length} letters${was === now ? '' : process.argv[2] === 'write' ? ', written' : ', NOT the list in the game'}`);
