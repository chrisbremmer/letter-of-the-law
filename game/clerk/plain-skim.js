// When the grammar cannot place every word, the clerk tries it again with a few words covered up: "no selling stale bread" is "no selling
// bread", and he says that he has left out "stale". It is only ever offered, never sealed. A word that turns a law round, a sum and an
// exception are never covered: then he has not understood it.
import { plain } from './plain.js';
import { PEOPLE, tokens } from './plain-words.js';
import { isKnown } from './plain-spelling.js';

const KEEP = new Set(`not no nobody never none only unless except without but nor neither if until every each all more less than least most free compulsory
  forbidden illegal allowed banned repealed and or may must shall should can will do need stop end ban forbid`.split(/\s+/));
const LITTLE = new Set('a an the of in on at to for by with from into their his her your our my its this that these those some any'.split(' '));
const MOST = 30, WHO1 = new Set([...PEOPLE.flatMap(([, l]) => l), 'everyone', 'nobody', 'town']);
/** Readings of a text with one stretch of it left out, the shortest stretch first: { rules, changes, left, guesses }. */
export function skim(text, { book = [], halves = false } = {}) {
  const T = tokens(text); if (!T || T.length < 3 || T.length > 30) return []; const spans = [];
  // a whole phrase: "that is two days old", "unless they carry a lantern", "when bread runs short,", "in front of their own house"
  const END = /^(?:on|after|before|every|each|and|at|from|until|is|are|must|may|shall)$/;
  T.forEach((t, i) => { if (!/^(?:that|which|unless|except|if|when|while|though|although|in|with|without|for|to|on|from|by|of|as|like|so|again)$/.test(t.w)) return;
    for (let j = i + 2; j <= T.length; j++) { const end = j === T.length || T[j].stop; if (!end && !END.test(T[j].w)) continue; const l = T.slice(i, j); if (T.length - l.length < 2 || l.some((x) => x.w[0] === '#' && !/^(?:that|which|unless|if|when)$/.test(t.w)) ||
      (/^(?:in|with|for|to|on|from|by|of|as|like)$/.test(t.w) && l.some((x) => KEEP.has(x.w)))) break; spans.push({ a: l[0].a, b: l.at(-1).b, n: 0.5 + l.length / 20 + (/^(?:unless|except|without)$/.test(t.w) ? 0.5 : 0) }); if (end) break; } });
  // "if the harbour is closed fishers get 3 shillings": the condition ends where somebody else begins
  if (/^(?:if|when|while|whenever)$/.test(T[0].w)) for (let j = 3; j < T.length - 1; j++) if (WHO1.has(T[j].w)) { spans.push({ a: T[0].a, b: T[j - 1].b, n: 0.4 }); break; }
  // one of two orders: "stop paying for rats and make the sea quiet"
  T.forEach((t, i) => { if (i < 2 || i > T.length - 3 || !(t.stop || t.w === 'and' || t.w === 'but')) return; const k = T[i + 1].w === 'and' || T[i + 1].w === 'but' ? i + 2 : i + 1;
    if (!T.slice(i, i + 3).some((x) => /^(?:not|unless|except)$/.test(x.w))) spans.push({ a: t.a, b: T.at(-1).b, n: 2 }); spans.push({ a: T[0].a, b: T[k - 1].b, n: 2.1 }); });
  // halves: the text sounds like a wish, so only a whole phrase or a whole order may go
  if (!halves) for (let i = 0; i < T.length; i++) for (let j = i + 1; j <= Math.min(T.length, i + 6); j++) { const l = T.slice(i, j);
    if (l.some((t) => t.stop || t.w[0] === '#' || KEEP.has(t.w)) || l.every((t) => LITTLE.has(t.w)) || T.length - l.length < 2) break;
    const odd = l.filter((t) => !isKnown(t.w)).length, tail = j === T.length || T[j].stop, phrase = LITTLE.has(l[0].w) && l.length > 1;
    // a strange word, or the end of a sentence that begins with "in", "with", "for"
    if (LITTLE.has(l.at(-1).w)) continue; spans.push({ a: l[0].a, b: l.at(-1).b, n: l.length - 2 * odd - (tail && phrase ? 1.5 : 0) }); }
  const had = T.some((t) => !isKnown(t.w) && /^[a-z]/.test(t.w)); let tries = 0;
  for (const { a, b, n } of spans.sort((x, y) => x.n - y.n)) {
    const cut = text.slice(a, b).replace(/^[\s,.;:]+(?:and\s+|but\s+)?|[\s,.;:]+$/g, '').trim(); if (had ? T.some((t) => !isKnown(t.w) && /^[a-z]/.test(t.w) && !(t.a >= a && t.b <= b)) : n > 2.2) continue; if (++tries > MOST) break;
    const rest = `${text.slice(0, a)} ${text.slice(b)}`.replace(/\s+/g, ' '), o = plain(rest, { book })?.options.filter((x) => !x.rules.some((r) => r.act === 'custom'));
    if (o?.length) return o.slice(0, 3).map((x) => ({ ...x, rest, left: [...x.left, `I have left out “${cut}”.`], soft: true }));
  }
  return [];
}
