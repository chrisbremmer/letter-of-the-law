// From weighed readings to sure / unsure / decline. The two lines were set on the leave-one-group-out run.
export const OFFER = 0.45, SURE = 0.85;
// "Sure" also needs two readers to have written the very same rule, and no word of the law left over.
export function settle(cs, p, cut = 0, bad = false) {
  const rank = cs.map(c => ({ c, p: p(c) })).sort((a, b) => b.p - a.p), t = rank[0];
  const status = bad || !t || t.p < OFFER ? 'decline' : t.p >= SURE && t.c.x.same2 && t.c.x.near2 && t.c.x.left0 && !t.c.x.lnum && !t.c.x.lcond && !t.c.x.gdec && !cut ? 'sure' : 'unsure';
  return { status, best: t?.c, p: t?.p ?? 0, rank };
}
