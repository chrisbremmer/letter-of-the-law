// How many CPU-heavy jobs is THIS project running? node tools/load.mjs [samples]
// Groups processes by top-level job (a browser and its helpers count as one) using the working directory.
import { execFileSync } from 'node:child_process';
const sh = (c, a) => { try { return execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1e8 }); } catch (e) { return e.stdout ?? ''; } };
const n = Number(process.argv[2] ?? 5), cwd = process.cwd();
for (let i = 0; i < n; i++) {
  const ps = new Map(sh('ps', ['-Ao', 'pid=,ppid=,%cpu=,command=']).split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+([\d.]+)\s+(.*)$/)).filter(Boolean).map((m) => [+m[1], { pid: +m[1], pp: +m[2], cpu: +m[3], cmd: m[4] }]));
  const cand = [...ps.values()].filter((p) => /^(node|ffmpeg|python)|\/node /.test(p.cmd) && !/load\.mjs|progress\.mjs|playwright-mcp|heavy\.mjs/.test(p.cmd));
  const mine = new Set(); let cur = null;
  if (cand.length) for (const l of sh('lsof', ['-a', '-d', 'cwd', '-Fpn', '-p', cand.map((p) => p.pid).join(',')]).split('\n')) { if (l[0] === 'p') cur = +l.slice(1); else if (l[0] === 'n' && l.slice(1).startsWith(cwd)) mine.add(cur); }
  const root = (pid) => { let r = null; for (let p = ps.get(pid); p; p = ps.get(p.pp)) if (mine.has(p.pid)) r = p.pid; return r; };
  const jobs = new Map();
  for (const p of ps.values()) { const r = root(p.pid); if (r) jobs.set(r, (jobs.get(r) ?? 0) + p.cpu); }
  const heavy = [...jobs].filter(([, c]) => c >= 40);
  console.log(`heavy ${heavy.length}, cpu ${Math.round([...jobs.values()].reduce((a, b) => a + b, 0))}% :: ` + heavy.map(([r, c]) => `${Math.round(c)}% ${ps.get(r).cmd.slice(0, 80)}`).join(' | '));
  if (i < n - 1) await new Promise((r) => setTimeout(r, 6000));
}
