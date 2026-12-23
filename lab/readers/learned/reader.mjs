// The learned clerk. read(text) -> { status, rules, lost, guesses, alternatives }. No network, no dependencies, never throws.
//   1. parse.mjs cuts out times, amounts, penalties, exceptions and conditions, and tags the words that are left
//   2. model.mjs builds every rule those parts allow, and small model A ranks them
//   3. small model B weighs the evidence for the best few and says how likely each is to be fair
// Weights come from train.mjs, at build time.
import { canon, validateRule } from '../../../proto/compiler/rules.mjs';
import { readings, leftover, vdot, sig } from './model.mjs';
import { A, B, OFFER, SURE } from './weights.mjs';

const uniq = a => [...new Set(a)];
const key = rules => JSON.stringify(rules.map(canon));
// "Sure" needs more than a high score: nothing unheard, nothing invented but the far end of a period.
export function spotless(o, pw) {
  const v = o.v, un = o.rules.flatMap(r => r.unless ?? []), F = new Set(o.f);
  // tangled exceptions and stitched-together laws are never sure
  if (o.how === 'all' || un.length > 1 || F.has('onlyat') && !F.has('onlyat|prec') || o.used.some(p => /\bunless\b/.test(p.raw)) && un.some(u => u.who || u.at || u.if?.some(c => c.k !== 'licensed'))) return false;
  return !v.cut && !v.lostexc && !v.excleft && !v.odd && !v.big && !v.soft && !v.nbad && !v.outunk && !v.unk && !v.crosswhen && !v.crossamt && !v.dropmodal && !v.dropnum && !v.giftguess && !v.inhO &&
    !o.guess.length && leftover(o.rules, pw).length === 0;
}
export function decide(text, W, Bw, offer, sure) {
  const { pw, ps, out } = readings(text, W);
  for (const o of out) o.q = sig(vdot(Bw, o.v)); out.sort((a, b) => b.q - a.q);
  const top = out[0], seen = new Set(), alt = [];
  for (const o of out) { const k = key(o.rules); if (seen.has(k)) continue; seen.add(k); if (o !== top && o.q >= 0.08) alt.push(o.rules); }
  const said = [pw, ...ps], tail = uniq(said.flatMap(p => [...(p.excLost ?? []), ...p.soft, ...(p.cut ?? []), ...(p.big ? ['a number too large to write down'] : [])]));
  const status = !top || top.q < offer ? 'decline' : top.q >= sure && spotless(top, pw) ? 'sure' : 'unsure';
  if (status === 'decline') return { status, rules: [], lost: uniq(pw.unk.map(u => u.w)), guesses: [], alternatives: top?.q >= 0.15 ? [top.rules, ...alt].slice(0, 3) : [], q: top?.q ?? 0, top };
  return { status, rules: top.rules, lost: uniq([...leftover(top.rules, pw), ...tail]), guesses: uniq([...top.guess, ...top.used.flatMap(p => p.guess)]), alternatives: alt.slice(0, 3), q: top.q, top };
}
export function read(text) {
  try {
    const { status, rules, lost, guesses, alternatives } = decide(String(text ?? '').slice(0, 700), A, B, OFFER, SURE);
    if (rules.some(r => validateRule(r).length)) throw 0;
    return { status, rules, lost, guesses, alternatives };
  } catch { return { status: 'decline', rules: [], lost: [], guesses: [], alternatives: [] }; }
}
