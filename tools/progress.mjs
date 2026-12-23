// Collects real progress from the swarm's run records, git and progress.json into tmp/dash/status.json.
// node tools/progress.mjs [--wait seconds]   With --wait: returns as soon as an agent starts or finishes, or when time is up.
import { readFile, writeFile, readdir, stat, mkdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const HOME = os.homedir(), CWD = process.cwd(), OUT = 'tmp/dash';
const waitS = Number(process.argv[process.argv.indexOf('--wait') + 1]) || 0;
const json = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } };
const ls = (d) => readdir(d).catch(() => []);
const clean = (s, n = 260) => String(s ?? '').replaceAll(CWD + '/', '').replaceAll(CWD, '').replaceAll(HOME, '~').replace(/[*`#]+/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

async function runDirs() {
  const project = path.join(HOME, '.claude/projects', CWD.replace(/[^a-zA-Z0-9]/g, '-')), dirs = [];
  for (const s of await ls(project)) for (const w of await ls(path.join(project, s, 'subagents/workflows'))) if (w.startsWith('wf_')) dirs.push(path.join(project, s, 'subagents/workflows', w));
  const born = new Map(await Promise.all(dirs.map(async (d) => [d, (await stat(d).catch(() => ({ birthtimeMs: 0 }))).birthtimeMs])));
  return dirs.sort((a, b) => born.get(a) - born.get(b));
}
const lines = async (f) => (await readFile(f, 'utf8').catch(() => '')).split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });

async function readAgent(file) {
  const tokens = new Map(); let now = '', shots = 0;
  for await (const l of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    if (!l.includes('"type":"assistant"')) continue;
    let j; try { j = JSON.parse(l); } catch { continue; }
    const m = j.message; if (!m) continue;
    if (m.usage && m.id) tokens.set(m.id, Math.max(tokens.get(m.id) ?? 0, m.usage.output_tokens ?? 0));
    for (const c of Array.isArray(m.content) ? m.content : []) if (c.type === 'tool_use') {
      const i = c.input ?? {}, f = i.file_path && path.basename(i.file_path);
      if (c.name === 'Read' && /\.png$/.test(f ?? '')) shots++;
      now = i.description ? clean(i.description, 110) : f ? `${{ Read: 'Looking at', Write: 'Writing', Edit: 'Editing' }[c.name] ?? c.name} ${f}` : now;
    }
  }
  return { tokens: [...tokens.values()].reduce((a, b) => a + b, 0), now, shots };
}

async function collect() {
  await mkdir(OUT, { recursive: true });
  const cache = await json(`${OUT}/cache.json`, {}), plan = await json('progress.json', {}), agents = [], runs = [];
  for (const dir of await runDirs()) {
    const run = path.basename(dir), js = await lines(path.join(dir, 'journal.jsonl'));
    const done = new Map(js.filter((j) => j.type === 'result').map((j) => [j.agentId, j.result]));
    runs.push(run);
    for (const s of js.filter((j) => j.type === 'started')) {
      const f = path.join(dir, `agent-${s.agentId}.jsonl`), st = await stat(f).catch(() => null), meta = await stat(f.replace('.jsonl', '.meta.json')).catch(() => null);
      const finished = done.has(s.agentId);
      const pausedAt = plan.paused?.[run]; // agents cut off by a pause are left out; the resumed run starts new ones
      if (!finished && pausedAt && (meta?.birthtimeMs ?? 0) < pausedAt) continue;
      let info = cache[s.agentId];
      if (!info?.finished && st) { info = { ...(await readAgent(f)), end: st.mtimeMs, finished }; if (finished) cache[s.agentId] = info; }
      const r = done.get(s.agentId), failed = finished && r == null;
      agents.push({ id: s.agentId, run, label: s.label, name: plan.names?.[s.label] ?? s.label, phase: s.phase ?? '', state: failed ? 'failed' : finished ? 'done' : 'running',
        start: Math.round(meta?.birthtimeMs ?? st?.birthtimeMs ?? 0), end: finished && info ? Math.round(info.end) : null, tokens: info?.tokens ?? 0, shots: info?.shots ?? 0,
        now: finished ? '' : info?.now ?? '', said: finished && r ? clean(typeof r === 'string' ? r : r.summary ?? (r.winner ? `Picked ${r.winner}. ${r.warnings?.[0] ?? ''}` : ''), 320) : '' });
    }
  }
  await writeFile(`${OUT}/cache.json`, JSON.stringify(cache));
  let commits = [];
  try { commits = execFileSync('git', ['log', '-40', '--format=%h%x09%ct%x09%s'], { encoding: 'utf8' }).trim().split('\n').map((l) => { const [hash, at, msg] = l.split('\t'); return { hash, at: at * 1000, msg }; }); } catch {}
  const { names, ...rest } = plan;
  const status = { ...rest, updatedAt: Date.now(), agents, runs, commits };
  await writeFile(`${OUT}/status.json`, JSON.stringify(status));
  return status;
}
const mark = async () => { let s = ''; for (const d of await runDirs()) s += (await stat(path.join(d, 'journal.jsonl')).catch(() => ({ size: 0 }))).size + ','; return s + (await stat('progress.json').catch(() => ({ mtimeMs: 0 }))).mtimeMs; };
if (waitS) { const a = await mark(), end = Date.now() + waitS * 1000; while (Date.now() < end && (await mark()) === a) await new Promise((r) => setTimeout(r, 3000)); }
const s = await collect(), n = (k) => s.agents.filter((a) => a.state === k).length;
console.log(`done ${n('done')}, running ${n('running')}, failed ${n('failed')}, tokens ${s.agents.reduce((a, b) => a + b.tokens, 0)}, bytes ${JSON.stringify(s).length}`);
