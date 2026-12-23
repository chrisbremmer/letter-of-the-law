// Offline law reader by retrieval. read(text) -> { status, rules, lost, guesses, alternatives, p }.
// It looks up similar known laws, builds every rule they and the cue words suggest from the player's own words, and weighs the evidence for each.
import { describe, validateRule } from '../../../proto/compiler/rules.mjs';
import { openBank, readings } from './core.mjs';
import { FLAV } from './lex.mjs';
import { decide } from './decide.mjs';
import data from './data.mjs';
import weights from './weights.mjs';

let bank = null;
export const ready = () => (bank ??= openBank(data), true);
export function read(text) {
  ready(); text = String(text ?? '').slice(0, 600);
  const none = why => ({ status: 'decline', rules: [], lost: [], guesses: [], alternatives: [], p: 0, why });
  if (!/[a-z]{2}/i.test(text)) return none('empty');
  const { out, every } = readings(text, bank, weights), d = decide(out), alternatives = [];
  for (const [p, o] of d.rank) { if (alternatives.length === 3 || p < 0.04) break; if (d.status !== 'decline' && o === d.best) continue; if (!o.rules.some(r => validateRule(r).length)) alternatives.push(o.rules); }
  if (d.status === 'decline') return { ...none('nothing enforceable'), p: d.p, alternatives };
  const ps = d.best.ps, used = new Set(ps), rest = every.map(x => x.p).filter(p => !used.has(p) && ps.length && !ps.some(q => q.raw.includes(p.raw.trim())));
  const said = JSON.stringify(d.rules), missed = p => [...p.who, ...p.obj, ...p.at].filter(x => !x.inh && !x.soft && x.v !== 'everyone' && x.v !== 'town' && !said.includes(`"${x.v}"`)).map(x => p.tk[x.i]?.w).filter(w => w && /^[a-z]/.test(w));
  const lost = [...new Set([...ps.flatMap(p => [...p.odd, ...p.unk, ...missed(p), ...p.drop.filter(x => /[a-z]{3}/i.test(x)).map(x => x.replace(/ ?\b(WHEN|IFC|PEN|LIC|AMT[A-Z])\b/g, ''))]), ...rest.map(p => p.raw.trim())])].map(x => x.replace(/§/g, '').trim()).filter(x => x && !FLAV.has(x)).slice(0, 8);
  const guesses = [...new Set(ps.flatMap(p => p.guess))], f = d.best.f; if (f.amtinv || f.floor1) guesses.push('the amount'); if (f.objinv) guesses.push('what it covers'); if (f.atinv) guesses.push('the place');
  return { status: d.status, rules: d.rules, lost, guesses, alternatives, p: d.p };
}
export const readBack = r => r.rules.map(describe);
