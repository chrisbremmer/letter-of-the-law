// node tests/term/version.mjs [--write]   Is SIM_VERSION in game/sim/term.js the mark of the code as it stands?
// A saved game replays its laws, so it must know whether the same laws still give the same town. Run with --write before each release.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const game = new URL('../../game/', import.meta.url), TERM = new URL('sim/term.js', game),
  LINE = /^(export const SIM_VERSION = ')([^']*)(';)$/m;
// What decides how a town turns out. Words, pictures and the clerk's reading of a sentence do not: a save holds the rules themselves.
const FILES = [...readdirSync(new URL('sim/', game)).filter((f) => f.endsWith('.js') && f !== 'worker.js').map((f) => `sim/${f}`),
  'clerk/rules.js', 'data/roster.js', 'data/sites.js'].sort();
/** The mark that belongs to the files as they are, whatever the line itself says. */
export function mark() {
  const h = createHash('sha256'); for (const f of FILES) h.update(f).update(readFileSync(new URL(f, game), 'utf8').replace(LINE, ''));
    return h.digest('hex').slice(0, 8);
}
export const written = () => LINE.exec(readFileSync(TERM, 'utf8'))?.[2] ?? null;
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const now = mark(), was = written();
  if (process.argv.includes('--write')) { writeFileSync(TERM, readFileSync(TERM, 'utf8').replace(LINE, `$1${now}$3`));
    console.log(`SIM_VERSION ${was} -> ${now}`); }
  else { console.log(was === now ? `SIM_VERSION ${now} is up to date` : `SIM_VERSION is ${was}, and the code is ${now}: run with --write`);
    if (was !== now) process.exitCode = 1; }
}
