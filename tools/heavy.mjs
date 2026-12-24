// Project-wide queue: at most two CPU-heavy jobs run at once, across every agent.
// CLI: node tools/heavy.mjs <command> [args...]   waits for a slot, then runs the command. Commands inside it do not queue again.
// API: const release = await takeSlot(); ... await release()
// A script must not start several busy workers of its own inside one slot.
import { mkdir, rm, stat, writeFile, readFile, readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const DIR = process.env.LOTL_QUEUE_DIR || os.tmpdir();
const SLOTS = [0, 1].map((i) => path.join(DIR, `lotl-heavy-${i}.lock`)), LINE = path.join(DIR, 'lotl-heavy-line');
// Work on the playable week goes first: it counts as having asked HEAD_START earlier. Everybody else still gets a turn.
const HEAD_START = 180000, FIRST = /w1-|live-check|w2-plug|w3-|w4-|tmp\/live|town-port|tests\/(town|law|record|tale|term|stage|cast|show|shell|gates|players)\b|\bgame\/(index|sim|stage|show|shell)/;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function myTurn(me, free) { // true if fewer live jobs stand ahead of me than there are free slots
  let ahead = 0;
  for (const f of await readdir(LINE).catch(() => [])) {
    const [rank, pid] = f.split('-').map(Number);
    if (pid === process.pid) continue;
    if (!alive(pid)) await rm(path.join(LINE, f), { force: true });
    else if (rank < me) ahead++;
  }
  return ahead < free;
}
async function tryTake(dir) {
  try { await mkdir(dir); await writeFile(path.join(dir, 'pid'), String(process.pid)); return true; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  const pid = Number(await readFile(path.join(dir, 'pid'), 'utf8').catch(() => 0));
  const age = Date.now() - (await stat(dir).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs;
  let alive = age < 3000;
  if (pid) try { process.kill(pid, 0); alive = true; } catch (e) { alive = e.code === 'EPERM'; }
  if (!alive) await rm(dir, { recursive: true, force: true });
  return false;
}
export async function takeSlot(maxWaitMs = Number(process.env.LOTL_QUEUE_MS) || 540000) {
  if (process.env.LOTL_SLOT) return async () => {};
  const t0 = Date.now(), first = FIRST.test(process.argv.slice(2).join(' ')), rank = t0 - (first ? HEAD_START : 0);
  const ticket = path.join(LINE, `${rank}-${process.pid}`); let told = false;
  await mkdir(LINE, { recursive: true }); await writeFile(ticket, '');
  const leave = () => rm(ticket, { force: true });
  for (;;) {
    const taken = await Promise.all(SLOTS.map((d) => stat(d).then(() => 1, () => 0))), free = SLOTS.length - taken[0] - taken[1];
    // With no slot free, tryTake still runs: it clears the lock of a job that died, and may win the slot if one frees up meanwhile.
    if (!free || await myTurn(rank, free)) for (const d of SLOTS) if (await tryTake(d)) { await leave(); return () => rm(d, { recursive: true, force: true }); }
    if (!told) { told = true; console.error('Waiting for one of the two heavy-job slots...'); }
    if (Date.now() - t0 > maxWaitMs) { await leave(); throw new Error('No heavy-job slot came free in time. Try again later.'); }
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd) { console.error('usage: node tools/heavy.mjs <command> [args...]'); process.exit(2); }
  const release = await takeSlot();
  const child = spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, LOTL_SLOT: '1' } });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => child.kill(s));
  const code = await new Promise((r) => { child.on('error', (e) => { console.error(String(e)); r(127); }); child.on('exit', (c, sig) => r(c ?? (sig ? 1 : 0))); });
  await release(); process.exit(code);
}
