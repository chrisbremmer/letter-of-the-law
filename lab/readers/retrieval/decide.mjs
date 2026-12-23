// From weighed readings to sure / unsure / decline. The two lines were set by cross-validation on the learning writers.
export const SURE = 0.75, KEEP = 0.8;
export function decide(out) {
  const m = Math.max(...out.map(o => o.s)), e = out.map(o => Math.exp(o.s - m)), Z = e.reduce((a, b) => a + b), pd = e.at(-1) / Z; let b = 0; for (let i = 1; i < e.length - 1; i++) if (e[i] > e[b]) b = i;
  const p = out.length > 1 ? e[b] / Z : 0, shaky = !out[b]?.ps || out[b].ps.some(q => q.odd.length || q.unk.length > 1 || q.exc || q.excl || q.amtunk || q.cond || q.big || q.rel) || (out[b].f['seg:left'] ?? 0) > 0.15 || ['whosplit', 'objsplit', 'atsplit', 'actsplit', 'ifdrop'].some(k => out[b].f[k]),
    status = out.length < 2 || pd > p * KEEP ? 'decline' : p >= SURE && !shaky ? 'sure' : 'unsure';
  return { status, p, pd, shaky, rules: status === 'decline' ? [] : out[b].rules, top: out[b]?.rules ?? [], best: out[b], rank: out.map((o, i) => [e[i] / Z, o]).slice(0, -1).sort((x, y) => y[0] - x[0]) };
}
