// What must be sent to the online copy. Every file under game/ is sent: files are loaded by computed names too, so nothing is guessed.
// node tools/release.mjs freeze   : copies game/ to tmp/live and lists what differs from the last sent version in tmp/publish.json
// node tools/release.mjs sent <version> : after sending, writes the list of what is online now to tools/online.json
import { createHash } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
const all = (d, b = '') => fs.readdirSync(path.join(d, b), { withFileTypes: true }).flatMap((e) => e.name.startsWith('.') ? [] : e.isDirectory() ? all(d, path.join(b, e.name)) : [path.join(b, e.name)]);
const sums = (d) => Object.fromEntries(all(d).sort().map((f) => [f, createHash('sha256').update(fs.readFileSync(path.join(d, f))).digest('hex')]));
const LIVE = 'tmp/live', LIST = 'tools/online.json', old = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST)) : { files: {} };
if (process.argv[2] === 'freeze') {
  fs.rmSync(LIVE, { recursive: true, force: true }); fs.cpSync('game', LIVE, { recursive: true });
  const now = sums(LIVE), send = Object.keys(now).filter((f) => now[f] !== old.files[f]), gone = Object.keys(old.files).filter((f) => !now[f]);
  fs.writeFileSync('tmp/publish.json', JSON.stringify({ base_version: old.version, files: send.map((f) => ({ as: f, path: path.resolve(LIVE, f) })), remove: gone }));
  console.log(`${Object.keys(now).length} files, ${send.length} to send, ${gone.length} to remove, over ${old.version}`);
} else if (process.argv[2] === 'sent') { const files = sums(LIVE); fs.writeFileSync(LIST, JSON.stringify({ version: process.argv[3], files }, null, 0)); console.log(Object.keys(files).length, 'files online at', process.argv[3]); }
