// The panel: three independently built readers give their opinions, a small model weighs them.
// panel(text, M) -> candidates with evidence. M holds the weights, so the same code runs in the page and in cross-validation.
import { canon, validateRule } from '../../../proto/compiler/rules.mjs';
import { readings as readL, leftover, vdot, sig } from '../learned/model.mjs';
import { readings as readR } from '../retrieval/core.mjs';
import { decide as decideR } from '../retrieval/decide.mjs';
import { read as readG } from '../grammar/reader.mjs';
import { simplify } from './plain.mjs';
import { mend } from './mend.mjs';

export const key = rules => JSON.stringify(rules.map(canon));
// The same law give or take the clock: readers differ on when dark starts, and that is not a disagreement.
export const loose = rules => JSON.stringify(rules.map(r => { const c = canon(r); for (const s of [c, ...(c.unless ?? [])]) if (s.when?.hours) s.when.hours = 1; if (c.amt) delete c.amt.per; return c; }));
const lg = p => Math.log(Math.max(1e-3, Math.min(0.999, p)) / (1 - Math.max(1e-3, Math.min(0.999, p))));
const valid = rules => rules.length > 0 && rules.length < 5 && !rules.some(r => validateRule(r).length);

const bare = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Each reader hears the law twice: in plain wording, and as it was written if that is any different.
function hear(text, M, get) {
  const L = readL(text, M.L.W); for (const o of L.out) o.q = sig(vdot(M.L.B, o.v)); L.out.sort((a, b) => b.q - a.q);
  const R = readR(text, M.R.bank, M.R.w, M.R.skip), d = decideR(R.out), G = readG(text), top = {};
  L.out.forEach((o, i) => { if (!valid(o.rules)) return; const c = get(o.rules); if (!i) top.L = c; c.lq = Math.max(c.lq ?? 0, o.q); c.o ??= o; });
  d.rank.slice(0, 25).forEach(([p, o]) => { if (!valid(o.rules)) return; const c = get(o.rules); if (o === d.best) top.R = c; c.rp = Math.max(c.rp ?? 0, p); c.r ??= o; });
  const g = G.rules.length ? G.rules : G.alternatives[0]; if (g && valid(g)) { top.G = get(g); top.G.g = Math.max(top.G.g ?? 0, G.rules.length ? G.conf : 0.3); }
  return { L, R, d, G, top, maxq: Math.max(0, ...L.out.map(o => o.q)) };
}
export const front = said => { const m = mend(said), s = simplify(m.text); return { text: s.text, cut: [...m.cut, ...s.cut], bad: m.bad, said: m.text }; };
export function panel(raw, M) {
  const { text, cut, bad, said } = front(raw), by = new Map(), get = rules => { const k = key(rules); return by.get(k) ?? by.set(k, { rules, k, lk: loose(rules) }).get(k); };
  const A = hear(text, M, get), B = bare(text) === bare(said) ? A : hear(String(said), M, get);
  return { text, cut, bad, A, B, cs: [...by.values()], top: A.top };
}

// What a reading left out that would have made the law narrower: a number, a condition, a state nobody can check. Losing a reason is harmless; losing one of these makes a wider law.
const NW = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100 };
const STATE = /^(?:drunk\w*|ill|sick|hungry|thirsty|tired|asleep|awake|angry|sad|happy|pregnant|injured|naked|late|early|birthdays?|anniversar\w+|yesterday|tomorrow|lost|lose|loses|losing|win|wins|winning|first|last|next|best|worst|richest|poorest|oldest|youngest|debt|\d+(?:st|nd|rd|th))$/i;
const COND = /\b(?:if|when|whenever|while|until|once|unless|except|provided|as long as|on days|during|after|before)\b/gi;
export function narrower(rules, text, left) {
  const have = new Set(), add = n => { have.add(n); have.add(n % 12); have.add(n + 1); have.add(n - 1); }, walk = x => { if (typeof x === 'number') add(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); }; walk(rules);
  const nums = [...text.toLowerCase().matchAll(/(?<![\w:.])(\d+)(?!\w*(?:st|nd|rd|th)\b)|\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred)\b/g)].map(m => m[1] ? +m[1] : NW[m[2]]).filter(n => n > 1 || n === 0);
  const slots = rules.reduce((a, r) => a + (r.when ? Object.keys(r.when).length : 0) + (r.if?.length ?? 0) + (r.unless?.length ?? 0) + (r.pen ? 1 : 0) + (r.at ? 1 : 0), 0);
  return { num: nums.filter(n => !have.has(n) && !have.has(n % 12)).length, cond: Math.max(0, (text.match(COND) ?? []).length - slots), state: left.filter(w => STATE.test(w)).length };
}

// Evidence for one candidate, as named numbers. Agreement between readers that share no code is the strongest of them.
export function evidence(P) {
  const { A, B, cs } = P, tops = [A.top.L, A.top.R, A.top.G].filter(Boolean), tb = [B.top.L, B.top.R, B.top.G].filter(Boolean), pw = A.L.pw, words = Math.max(3, pw.tk.length), n = (l, c, k) => l.filter(t => t[k] === c[k]).length;
  for (const c of cs) {
    const x = { bias: 1 }, on = (k, v = 1) => { if (v) x[k] = v; }, isTop = tops.includes(c) || tb.includes(c); c.top = isTop; if (!isTop) continue;
    on('lq', c.lq !== undefined && lg(c.lq) / 3); on('noL', c.lq === undefined); on('Ltop', c === A.top.L); on('Lbtop', c === B.top.L);
    on('rp', c.rp !== undefined && lg(c.rp) / 3); on('noR', c.rp === undefined); on('Rtop', c === A.top.R); on('Rbtop', c === B.top.R);
    if (c === A.top.G) { on('G'); on('gc', Math.max(0, c.g)); on('Gsure', A.G.status === 'sure'); on('Gweak', A.G.status === 'decline'); } on('Gb', c === B.top.G && B.G.status !== 'decline');
    const same = n(tops, c, 'k'), near = n(tops, c, 'lk'); on('same2', same >= 2); on('same3', same === 3); on('near2', near >= 2); on('near3', near === 3); on('bnear2', n(tb, c, 'lk') >= 2); on('bnear3', n(tb, c, 'lk') === 3);
    on('rdec', A.d.pd); on('rdecb', B.d.pd); on('ldec', 1 - A.maxq); on('gdec', A.G.status === 'decline'); on('gdecb', B.G.status === 'decline'); on('rshaky', c === A.top.R && A.d.shaky);
    const left = leftover(c.rules, pw); c.left = left; on('left', Math.min(5, left.length) / 2); on('left0', left.length === 0); on('leftr', Math.min(1, 2 * left.length / words));
    on('long', Math.min(2, words / 25)); on('many', c.rules.length > 1); on('unless', c.rules.some(r => r.unless)); on('cond', c.rules.some(r => r.if)); on('unk', Math.min(4, pw.unk.length) / 2);
    const nw = narrower(c.rules, P.text, left); c.nw = nw; on('lnum', Math.min(3, nw.num) / 2); on('lcond', Math.min(2, nw.cond)); on('lstate', nw.state > 0);
    c.x = x;
  }
  return cs.filter(c => c.top);
}
export const score = (W, x) => { let s = 0; for (const k in x) s += (W[k] ?? 0) * x[k]; return sig(s); };
