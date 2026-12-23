// The offline clerk. read(text) -> { status: 'sure'|'unsure'|'decline', rules, lost, guesses, alternatives, conf }
// Three readers built apart (grammar, learned, retrieval) hear the law in plain wording and as written; combine.mjs weighs what they say.
// No network, never throws. Always show the player the read-back before enacting, even when it says "sure".
import { validateRule } from '../../../proto/compiler/rules.mjs';
import { openBank } from '../retrieval/core.mjs';
import { panel, evidence, score, key, loose } from './combine.mjs';
import { settle } from './settle.mjs';
import { PANEL, LEARNED, RETRIEVAL } from './weights.mjs';
import data from './data.mjs';

export const MAX = 600;
let M = null;
export const ready = () => { M ??= { L: LEARNED, R: { bank: openBank(data), w: RETRIEVAL } }; return true; };
const uniq = a => [...new Set(a)], DARK = /\b\d|noon|midnight|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;
export function read(text) {
  const none = (extra = {}) => ({ status: 'decline', rules: [], lost: [], guesses: [], alternatives: [], conf: 0, ...extra });
  try {
    ready(); const said = String(text ?? ''), t = said.slice(0, MAX); if (!/[a-z]{2}/i.test(t)) return none();
    const P = panel(t, M), s = settle(evidence(P), c => score(PANEL, c.x), P.cut.length + (said.length > MAX), P.bad), b = s.best, conf = +s.p.toFixed(2);
    const seen = new Set(s.status === 'decline' ? [] : [b.lk]), alternatives = [];
    const offer = rules => { const k = loose(rules); if (alternatives.length < 3 && !seen.has(k)) { seen.add(k); alternatives.push(rules); } };
    for (const { c, p } of s.rank) if (p >= 0.12) offer(c.rules);
    for (const c of P.cs.filter(c => !c.top && Math.max(c.lq ?? 0, c.rp ?? 0) >= 0.12).sort((a, z) => (z.lq ?? 0) + (z.rp ?? 0) - (a.lq ?? 0) - (a.rp ?? 0))) offer(c.rules);
    if (s.status === 'decline') return none({ conf, alternatives });
    if (b.rules.some(r => validateRule(r).length)) return none();
    const G = b === P.A.top.G ? P.A.G : null, guesses = [...(G?.guesses ?? []), ...(b.o?.guess ?? [])];
    if (b.rules.some(r => r.when?.hours || r.unless?.some(u => u.when?.hours)) && !DARK.test(t) && !guesses.some(g => /hour|dark|night/.test(g))) guesses.push('which hours that means');
    let lost = G ? [...G.lost, ...P.cut] : [...b.left.map(w => w.replace(/<\w+>/g, '')), ...P.cut]; if (said.length > MAX) lost.push(`everything after the first ${MAX} letters`);
    lost = uniq(lost.map(x => x.replace(/maynot/g, 'may not').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 110)).filter(x => /[a-z0-9]/i.test(x))).slice(0, 4);
    return { status: s.status === 'sure' && lost.length ? 'unsure' : s.status, rules: b.rules, lost, guesses: uniq(guesses).slice(0, 4), alternatives, conf };
  } catch (e) { if (globalThis.READER_DEBUG) throw e; return none(); }
}
