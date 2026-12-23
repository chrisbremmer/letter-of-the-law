// Project-wide queue: at most two CPU-heavy jobs run at once, across every agent.
// CLI: node tools/heavy.mjs <command> [args...]   waits for a slot, then runs the command. Commands inside it do not queue again.
// API: const release = await takeSlot(); ... await release()
// A script must not start several busy workers of its own inside one slot.
import { mkdir, rm, stat, writeFile, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const SLOTS = [0, 1].map((i) => path.join(os.tmpdir(), `lotl-heavy-${i}.lock`));
async function tryTake(dir) {
  try { await mkdir(dir); await writeFile(path.join(dir, 'pid'), String(process.pid)); return true; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  const pid = Number(await readFile(path.join(dir, 'pid'), 'utf8').catch(() => 0));
  const age = Date.now() - (await stat(dir).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs;
  let alive = age < 3000;
  if (pid) try { process.kill(pid, 0); alive = true; } catch (e) { alive = e.code === 'EPERM'; }
  if (!alive) await rm(dir, { recursive: true, force: true });
  return false;
}
export async function takeSlot(maxWaitMs = 540000) {
  if (process.env.LOTL_SLOT) return async () => {};
  const t0 = Date.now(); let told = false;
  for (;;) {
    for (const d of SLOTS) if (await tryTake(d)) return () => rm(d, { recursive: true, force: true });
    if (!told) { told = true; console.error('Waiting for one of the two heavy-job slots...'); }
    if (Date.now() - t0 > maxWaitMs) throw new Error('No heavy-job slot came free in time. Try again later.');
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
