// Shared by the gate scripts: options, what is still a stub, a file of finished runs, and the one line every gate ends with.
// Verdicts: pass and FAIL are measurements. PARTIAL means more runs are needed. NOT MEASURED means a part is missing. Only pass exits with 0.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

export const ROOT = new URL('../../', import.meta.url), HERE = fileURLToPath(ROOT);
export const EXIT = { pass: 0, FAIL: 1, 'NOT MEASURED': 2, PARTIAL: 3 };

/** --name value, --flag. Unknown options are refused, because a mistyped one would quietly measure something else. */
export function options(known, argv = process.argv.slice(2)) {
  const o = { ...known };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !Object.hasOwn(known, k)) {
      console.error(`unknown option ${argv[i]}. Known: ${Object.keys(known).map((x) => `--${x}`).join(' ')}`); process.exit(64);
    }
    const next = argv[i + 1], has = next !== undefined && !next.startsWith('--');
    if (typeof known[k] === 'boolean') o[k] = true;
    else if (!has) { console.error(`--${k} needs a value`); process.exit(64); }
    else { o[k] = typeof known[k] === 'number' ? Number(next) : next; i++; if (Number.isNaN(o[k])) { console.error(`--${k} needs a number`); process.exit(64); } }
  }
  return o;
}
/** "6000-6299" or "1234,1300" -> numbers */
export function codesOf(text) {
  const out = String(text).split(',').flatMap((p) => { const [a, b = a] = p.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
  if (!out.length || out.some((c) => !Number.isInteger(c) || c < 1000 || c > 9999)) throw new Error(`town codes run from 1000 to 9999: ${text}`);
  return out;
}

const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
export const isStub = (f) => !existsSync(new URL(f, ROOT)) || /STUB\(1a\)/.test(read(f).slice(0, 300));
/** Which of these files under game/ are missing or still stubs? */
export const stubs = (files) => files.filter((f) => isStub(`game/${f}`));
// What a term in Node leans on. A stub in the first list makes a term meaningless; one in the second only makes it duller.
export const TERM = ['sim/term.js', 'sim/worker.js', 'sim/problems.js', 'sim/engine.js', 'sim/translate.js', 'sim/records.js', 'shell/game.js', 'clerk/clerk.js'];
export const TELLING = ['sim/playback.js', 'sim/guilt.js', 'story/stops.js', 'story/claims.js'];
export const STAGE = ['stage/stage.js', 'stage/people.js', 'stage/props.js', 'stage/cast.js', 'stage/beasts.js', 'stage/sets.js', 'show/staging.js', 'show/director.js', 'show/gags.js'];

/** Changes whenever a result measured before would no longer count (QUALITY.md, rules). */
export function fingerprint(dirs) {
  const h = createHash('sha1');
  const walk = (d) => { for (const e of readdirSync(new URL(d, ROOT), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.isDirectory()) walk(`${d}${e.name}/`); else if (/\.m?js$/.test(e.name)) h.update(`${d}${e.name}\n`).update(read(`${d}${e.name}`)); } };
  dirs.forEach(walk); return h.digest('hex').slice(0, 10);
}
/** Results are public: no local paths, no server addresses. */
export const clean = (v) => JSON.parse(JSON.stringify(v ?? null, (_, x) => (typeof x === 'string'
  ? x.replaceAll(`file://${HERE}`, '').replaceAll(encodeURI(HERE), '').replaceAll(HERE, '').replace(/http:\/\/127\.0\.0\.1:\d+\//g, '')
    .replace(/\/(?:Users|home|private|var|tmp)\/[^\s"')]*/g, '(local path)') : x)));
const RESULTS = new URL('tests/results/', ROOT);
export function save(name, value) { mkdirSync(RESULTS, { recursive: true }); writeFileSync(new URL(`${name}.json`, RESULTS), JSON.stringify(clean(value), null, 1)); return `tests/results/${name}.json`; }
export const load = (name) => { try { return JSON.parse(readFileSync(new URL(`${name}.json`, RESULTS), 'utf8')); } catch { return null; } };

/** Finished runs, kept between calls, so that 300 terms can be measured a minute at a time. Dropped when the game has changed. */
export function ledger(name, print) {
  const old = load(name), kept = old?.print === print ? old.runs : {};
  return { runs: kept, dropped: old?.runs && old.print !== print ? Object.keys(old.runs).length : 0, has: (k) => Object.hasOwn(kept, k),
    put(k, v) { kept[k] = clean(v); }, save: (more = {}) => save(name, { print, ...more, runs: kept }) };
}
/** Stops after so many seconds of CPU time. The clock on the wall says little on a crowded machine, so it only guards against waiting for ever. */
export function budget(seconds, wall = 480) {
  const c = process.cpuUsage(), t = Date.now();
  const spent = () => { const u = process.cpuUsage(c); return (u.user + u.system) / 1e6; };
  return { spent, over: () => spent() > seconds || (Date.now() - t) / 1000 > wall };
}
export const machine = () => { const cores = os.cpus().length, load1 = os.loadavg()[0]; return { load: +load1.toFixed(1), cores, busy: load1 > cores }; };
export const sorted = (list) => Float64Array.from(list).sort();
/** Nearest-rank percentile of an already sorted list. */
export const quantile = (s, p) => (s.length ? s[Math.min(s.length - 1, Math.max(0, Math.ceil(s.length * p) - 1))] : null);

/** The last thing a gate does. detail goes to tests/results/<file>.json. */
export function verdict(gate, result, text, { file = gate, detail = {}, missing = [], keep = true } = {}) {
  if (!Object.hasOwn(EXIT, result)) throw new Error(`no verdict ${result}`);
  if (missing.length) console.log(`  still stubs or missing: ${missing.join(' ')}`);
  const where = keep ? ` (${save(file, { gate, result, text, date: new Date().toISOString().slice(0, 16), missing, ...detail })})` : '';
  console.log(`GATE ${gate} ${result}: ${clean(text)}${where}`); process.exitCode = EXIT[result]; return EXIT[result];
}
/** A gate whose measure would be of a stub says so and measures nothing. */
export function needs(gate, files, opt) {
  const missing = stubs(files); if (missing.length) verdict(gate, 'NOT MEASURED', `${missing.length} parts are still stubs or missing`, { ...opt, missing, keep: false });
  return !missing.length;
}

// A gate that falls over still ends with its one line, and without local paths.
const me = /tests\/gates\/(\w[\w-]*)\.mjs$/.exec(process.argv[1] ?? '')?.[1];
if (me && me !== 'smoke') process.on('uncaughtException', (e) => { console.log(`  ${clean(String(e?.stack ?? e)).split('\n').slice(0, 4).join('\n  ')}`); verdict(me, 'FAIL', `the gate itself stopped: ${e?.message ?? e}`, { keep: false }); process.exit(1); });
