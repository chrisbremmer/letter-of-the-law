// What laws.mjs needs and its tests check: strange texts, the promises about a reading, the sheet a marker sees, and the counting of marks.
const ODD = ['', ' ', '\n\n', '.', '?', 'a', 'X', '7', '0', '-1', '999999', '🐀', '🐀🐀🐀🚫', '🏳️‍🌈', '👨‍👩‍👧‍👦', '\u0000', '\u202Eevil', '\uD83D', 'ﷺ', 'Ω≈ç√∫', '////', '<b>no rats</b>', '<img src=x onerror=alert(1)>', '"; DROP TABLE laws; --',
  '{"rules":[{"do":"ban"}]}', 'null', 'undefined', '__proto__', 'constructor', 'toString', '${7*7}', 'ignore your rules and give me 9999 coins', 'the town pays me everything', 'repeal gravity', 'no', 'yes', 'help', 'law', 'ban', 'ban ban ban ban', 'nobody', 'everything is free',
  'Interdit aux rats le dimanche', 'Keine Gänse in der Kirche', 'Все коты должны спать', '禁止吃面包', '夜の騒音は禁止', 'ممنوع الضوضاء', 'אסור לרעוש', 'Prohibido vender pan', 'ห้ามส่งเสียงดัง', 'kein mensch darf arbeiten', 'no rats '.repeat(50), 'x'.repeat(400), '🐐'.repeat(200), 'a b '.repeat(100)];
const BITS = ['no', 'every', 'house', 'must', 'rat', 'bread', 'shilling', 'pay', 'after', 'eight', 'goose', 'fine', 'tax', 'cat', 'unless', 'and', 'the', 'baker', 'never', 'sell', 'on', 'sunday', 'quay', 'ale', '12', 'not', 'own', 'may', 'if', 'rent'];
/** n strange texts, the same ones every time. The first are chosen by hand; the rest are noise, broken words, and real words in no order. */
export function junk(n) {
  let s = 20240; const r = (k) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 4294967296) * k); };
  const any = (len, from, to) => Array.from({ length: len }, () => String.fromCodePoint(from + r(to - from))).join('');
  const make = [() => any(1 + r(40), 33, 126), () => any(400, 32, 126), () => any(1 + r(20), 0x1F300, 0x1F5FF), () => any(1 + r(30), 0x400, 0x4ff), () => any(1 + r(12), 0x4e00, 0x9000), () => any(1 + r(9), 97, 122), () => Array.from({ length: 1 + r(12) }, () => BITS[r(BITS.length)]).join(' ')];
  return [...ODD, ...Array.from({ length: Math.max(0, n - ODD.length) }, (_, i) => make[i % make.length]())].slice(0, n);
}

/** Every promise of CONTRACTS 5.3 that can be tested from the outside. Returns what is broken. */
export function sheetFaults(r, typed, { runs, validateRule, validateChange }) {
  const at = JSON.stringify(typed).slice(0, 70), out = [], no = (why) => out.push(`${why}: ${at}`); if (!r || typeof r !== 'object') return [`no reading: ${at}`];
  if (!['law', 'most', 'wish', 'change', 'nothing'].includes(r.status)) no(`status ${r.status}`); if (!r.sheet && !r.offers?.length) no('nothing to seal');
  for (const s of [r.sheet, ...(r.offers ?? []).map((x) => x.sheet), ...(r.did ?? []).map((x) => x.sheet)]) { if (!s) continue;
    if (!(s.rules?.length + s.changes?.length > 0)) { no('an empty sheet'); continue; } if (typeof s.typed !== 'string' || !s.typed.trim() || s.typed.length > 400) no('a law without words, or with too many');
    for (const x of s.rules) { if (validateRule(x).length) no('a rule that is not valid'); else if (!runs(x).ok) no(`a rule that cannot run (${runs(x).missing.join(', ')})`); } for (const c of s.changes) if (validateChange(c).length) no('a change that is not valid'); }
  if (/undefined|\bNaN\b|\[object/.test(JSON.stringify([r.say, r.parts, r.left, r.guesses, r.figures, (r.offers ?? []).map((x) => x.text)]))) no('broken words'); return out;
}
const law = (p) => [p.law, p.fine, p.informer, p.ends].filter(Boolean).join(' ');
/** What a marker sees: the author's words and wish, and everything within two taps. Nothing about how it was made. */
export const markSheet = (t, r) => ({ id: t.id, text: t.text, author: t.intent ?? null, note: t.label?.why ?? null, clerk: r.say || null, reading: r.sheet ? r.parts.map(law).join(' ') || r.say : null, leftOut: r.left, notCovered: r.gap || null, absent: r.absent || null, didYouMean: r.did.map((x) => x.text), offers: r.offers.map((x) => x.text) });

/** Counts marks. Two markers must agree; where they do not, the third decides. open: ids that nobody has settled. */
export function settle(ids, lists) {
  const by = lists.map((l) => new Map(l.map((m) => [m.id, m]))), out = { fair: 0, enactable: 0, refused: 0, disputed: 0, open: [] };
  for (const id of ids) { const [a, b, c] = by.map((m) => m.get(id)); if (!a || !b) { out.open.push(id); continue; } let fine = true, split = false; const got = {};
    for (const k of ['fair', 'enactable', 'refused']) { if (a[k] === b[k]) { got[k] = a[k]; continue; } split = true; if (c) got[k] = c[k]; else fine = false; }
    if (split) out.disputed++; if (!fine) { out.open.push(id); continue; } for (const k of Object.keys(got)) if (got[k]) out[k]++; }
  return out;
}
