// node tests/clerk/port-offline.mjs [--check]   Copies the offline reader from lab/clerk/offline into game/clerk/offline.
// Only import paths change, so a newer reader is dropped in by running this again, then the clerk tests. index.js is ours and is never touched.
// --check writes nothing, and says which files differ from the lab's.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const from = new URL('../../lab/clerk/offline/', import.meta.url), to = new URL('../../game/clerk/offline/', import.meta.url), check = process.argv.includes('--check');
// builder is not in the contract's list, but reader imports it. match scores readings in tests; no page file imports it.
const FILES = ['hear', 'lex', 'match', 'model', 'audit', 'offer', 'reader', 'builder', 'weights'];
const got = FILES.map((f) => [f, readFileSync(new URL(`${f}.mjs`, from), 'utf8').replace(/(\bfrom\s+'[^']+)\.mjs'/g, "$1.js'")]);
for (const [f, s] of got) {                                                // look at all of them before writing any
  if (/^(?:import|export)\b[^;]*from '(?!\.{1,2}\/)|from '[^']*\.mjs'|'node:|\/Users\//m.test(s)) throw new Error(`${f}: an import or a path that cannot ship`);
  if (spawnSync(process.execPath, ['--input-type=module', '--check'], { input: s }).status) throw new Error(`${f}: a syntax error in the lab's copy, which is probably being edited. Try again`);
  if (s.length < 1000) throw new Error(`${f}: looks half written, try again`);
}
let changed = 0;
for (const [f, s] of got) {
  const at = new URL(`${f}.js`, to); let old = ''; try { old = readFileSync(at, 'utf8'); } catch { /* new here */ }
  if (old === s) continue; changed++; console.log(`${check ? 'differs' : 'wrote'}: offline/${f}.js, ${s.length} bytes`);
  if (!check) writeFileSync(at, s);
}
console.log(changed ? `${changed} of ${FILES.length} files ${check ? 'differ from' : 'taken from'} the lab` : 'nothing to do');
