// hear(text) -> what was said, with where it was said: words, tags, figures, clock times, and which part of the law each belongs to.
// It decides nothing. offer.mjs builds laws from this.
import { IDIOMS, openLexicon, stem } from './lex.mjs';
const map = s => new Map(s.trim().split(/\s*,\s*/).map(x => { const i = x.indexOf('='); return [x.slice(0, i).trim(), x.slice(i + 1).trim().split(' ')]; }));
// slang, clipped speech, old grammar: one word in, some words out
const SAID = map(`u=you, ur=your, r=are, ppl=people, peeps=people, nite=night, nites=night, tonite=night, b4=before, 4ever=forever, 2day=today, 24/7=always, every1=everyone, evry1=everyone, evryone=everyone, everbody=everybody, some1=someone, any1=anyone, no1=nobody, no-one=nobody, noone=nobody, cuz=because, coz=because, bc=because, cos=because, gotta=must, gotto=must, hafta=must, gonna=going to, wanna=want to, cant=can not, cannot=can not, dont=do not, doesnt=does not, wont=will not, isnt=is not, arent=are not, aint=is not, shouldnt=should not, mustnt=must not, shant=shall not, didnt=did not, havent=have not, hasnt=has not, til=until, till=until, evry=every, smth=something, sumthing=something, thier=their, there're=there are, alot=a lot, loafs=loaves, ale's=ale, ye=you, thee=you, thou=you, thy=your, thine=your, shalt=shall, hath=has, doth=does, whosoever=whoever, whomsoever=whoever, whomever=whoever, whoso=whoever, upon=on, unto=to, ere=before, nay=no, naught=nothing, oughta=should, pls=please, plz=please, n=and, max=maximum, min=minimum, hrs=hours, hr=hour, mins=minutes, wks=weeks, wk=week, yr=year, yrs=years, dem=them, da=the, tha=the, w/=with, w/o=without, thru=through, enuf=enough, no-body=nobody, prohibit=prohibited, forbiden=forbidden, licences=licence, nobodys=nobody, lets=let us, im=i am, youre=you are, theyre=they are, its=it is, whos=who is, thats=that is, landlords'=landlords, twopence=2 coins, tuppence=2 coins, threepence=3 coins, fourpence=4 coins, sixpence=6 coins, tenpence=10 coins, dozen=12, xcept=except, 'cept=except, exept=except, moor'n=more than, whilst=while, xmas=winter`);
const NUM = map('one=1,two=2,three=3,four=4,five=5,six=6,seven=7,eight=8,nine=9,ten=10,eleven=11,twelve=12,thirteen=13,fourteen=14,fifteen=15,sixteen=16,seventeen=17,eighteen=18,nineteen=19,twenty=20,thirty=30,forty=40,fifty=50,sixty=60,seventy=70,eighty=80,ninety=90,hundred=100,thousand=999,couple=2');
const ORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const COIN = new Set('coin penny pence shilling crown pound quid dollar gold buck'.split(' ')), PER = { day: 'day', night: 'day', evening: 'day', morning: 'day', week: 'week', month: 'month', year: 'year', person: 'person', head: 'person', adult: 'person', resident: 'person', customer: 'person', household: 'household', house: 'household', home: 'household', family: 'household', street: 'street', shop: 'firm', sale: 'sale' };
let LEX = null, KNOWN = null;
export const ready = known => { LEX ??= openLexicon(); if (known) KNOWN = new Set([...known, ...LEX.words]); return LEX; };

// A word nobody knows, one slip away from a word in the lexicon. The first letter must hold.
export const near = (s, k) => k[0] === s[0] && k.length > 3 && Math.abs(k.length - s.length) < 2 && slip(s, k);
function mend(w) {
  if (w.length < 5 || !KNOWN || KNOWN.has(stem(w)) || /\d/.test(w)) return w; let best = null; const s = stem(w);
  for (const k of LEX.words) if (near(s, k)) { if (best) return w; best = k; }
  return best ?? w;
}
function slip(a, b) {
  let i = 0; while (i < a.length && a[i] === b[i]) i++; let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
  if (a.length === b.length && a.length < 6 && x === y && x === i) return false;                              // five letters with one of them changed is another word, not a slip
  return x - i < 1 && y - i < 1 || x - i === 1 && y - i === 1 && a[i] === b[y] && a[x] === b[i];
}
function split(text) {
  const out = [], t = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').toLowerCase();
  for (const m of t.matchAll(/(?:b4|every1|evry1|some1|any1|no1|4ever|2day|24\/7)\b|[£$]?\d+(?:[:.]\d+)?(?:st|nd|rd|th)?|%|[a-z]+(?:['-][a-z]+)*\/?|[.,;:!?()&\n]/g)) {
    const a = m.index, b = a + m[0].length, put = (...w) => w.forEach(x => out.push({ w: x, a, b })); let w = m[0];
    if (/^[£$]/.test(w)) { put(w.slice(1), 'coins'); continue; } if (/^\d/.test(w) && !SAID.has(w)) { const n = w.match(/^\d+/)[0]; put(String(+n)); if (/[:.]\d\d$/.test(w)) out.at(-1).clock = true; if (t[a - 1] === '-' && (a < 2 || /[\s(]/.test(t[a - 2]))) out.at(-1).neg = true; if (/(st|nd|rd|th)$/.test(w)) out.at(-1).ord = true; continue; }
    if (w === '&') { put('and'); continue; } if (w === '\n' || w === '(' || w === ')') { put(','); continue; } if (/^[.,;:!?]$/.test(w)) { put(w); continue; }
    w = w.replace(/\/$/, ''); const flat = w.replace(/n't$/, 'nt'); if (SAID.has(w) || SAID.has(flat)) { if (w === 'its' && t[a - 1] !== undefined && !/^\s*(?:$|[.,;!?])/.test(t.slice(0, a))) { put('its'); continue; } put(...(SAID.get(w) ?? SAID.get(flat))); continue; }
    w = w.replace(/'(?:s|re|ll|ve|d|m)?$/, ''); if (/^[a-z]+-[a-z]+$/.test(w) && !/^(?:x|t)-/.test(w)) { put(...w.split('-')); continue; } w = w.replace(/['-]/g, '');
    if (/[^aeiou]eth$/.test(w) && w.length > 4 && !/teeth/.test(w)) w = w.replace(/eth$/, 's'); put(w);
  }
  return out;
}
const say = t => t.map(x => x.w).join(' '), NOUN = /^(?:sacks?|catch|lands?|traps?|tips?|bins?|pass|cross|docks?|ships?|watch|mill|patrols?|shops?|coats?|stores?)$/;
function figures(T) {
  const o = [];
  for (let i = 0; i < T.length; i++) {
    const x = T[i], w = x.w, nx = T[i + 1]?.w, pv = o.at(-1)?.w;
    if (w === 'one' && (pv === 'no' || nx === 'another' || pv === 'each' || pv === 'any' || pv === 'every')) { if (pv === 'no') { o.at(-1).w = 'nobody'; o.at(-1).b = x.b; } else o.push(x); continue; }
    const n = NUM.get(w); if (n) { let v = +n[0]; const p = o.at(-1); if (p?.num && (v === 100 || v === 999 || p.n >= 20 && v < 10) && !p.digit) { p.n = v >= 100 ? Math.min(999, Math.max(1, p.n) * v) : p.n + v; p.w = String(p.n); p.b = x.b; continue; } if (v >= 100 && pv === 'a') o.pop(); o.push({ ...x, w: String(v), num: true, n: v }); continue; }
    if (/^\d+$/.test(w)) { o.push({ ...x, num: true, digit: true, n: Math.min(999, +w) }); continue; }
    if (w === '12' && pv === 'a') o.pop(); o.push(x);
  }
  return o;
}
const DARK = { noon: 12, midday: 12, lunch: 12, lunchtime: 12, midnight: 0, dawn: 6, sunrise: 6, daybreak: 6, sunup: 6, dusk: 20, sunset: 20, sundown: 20, nightfall: 20, dark: 20, breakfast: 8, supper: 18, dinner: 18, tea: 18, bedtime: 20, curfew: 20 };
/** A clock time starting at i: { h, k: words used, sure } */
function clock(T, i, ctx) {
  let j = i; if (T[j]?.w === 'the') j++; const w = T[j]?.w; if (w === undefined) return null; const s = T.slice(j, j + 5).map(x => x.w).join(' ');
  if (/^(?:sun|the sun) (?:go(?:es)?|is|sets?) ?(?:down|set)?/.test(s)) return { h: 20, k: j - i + (s.split(' ')[2] === 'down' ? 3 : 2), sure: true }; if (w in DARK) return { h: DARK[w], k: j - i + 1, sure: true };
  let n = T[j].num ? T[j].n : ORD.indexOf(w); if (T[j].num && T[j].digit && n > 24 && n < 100 && T[j].clock) return { h: 0, k: j - i + 1, sure: true }; if (n < 0 || n > 24 || !T[j].num && T[j + 1]?.w !== 'bell') return null; const r = T.slice(j + 1, j + 5).map(x => x.w).join(' ');
  let m = r.match(/^(?:o ?clock |oclock |bell |of the clock )?(?:(am|pm|a m|p m)\b|(?:in|at|of|by) (?:the )?(morning|night|afternoon|evening|nite))/); const pre = r.match(/^(?:o ?clock|oclock|bell)\b/);
  if (m) { const pm = /p|night|afternoon|evening/.test(m[1] ?? m[2]) && !(m[2] === 'night' && n < 5); return { h: (n % 12 + (pm ? 12 : 0)) % 24, k: j - i + 1 + m[0].split(' ').length, sure: true }; }
  if (pre) return { h: n % 24, k: j - i + 2, sure: n > 12 }; if (T[j + 1] && /^(?:coin|penn|pence|shilling|%|percent|hour|day|week|month|year|time|people|person|sack|bag|loa|bread|fish|ale|pint|rat|or more|per|a$|an$|each|drink|minute|house|summer|winter|men)/.test(T[j + 1].w)) return null; return { h: n % 24, k: j - i + 1, sure: n > 12 };
}
function times(T, whole) {
  const out = [], night = /\b(?:night|noise|loud|music|sing|tavern|pub|clos|shut|bed|sleep|curfew|home|street|dark|lamp|lantern|drunk|quiet|silence)/.test(whole);
  const late = c => { if (!c.sure && c.h > 0 && c.h < 12 && (night ? c.h > 4 : c.h < 7)) c.h += 12; return c; };
  for (let i = 0; i < T.length; i++) {
    const w = T[i].w; let c, d;
    if ((w === 'between' || w === 'from') && (c = clock(T, i + 1)) && /^(?:and|to|until|through)$/.test(T[i + 1 + c.k]?.w ?? '') && (d = clock(T, i + 2 + c.k))) { out.push(range(c, d, i, i + 2 + c.k + d.k, night)); i += 1 + c.k + d.k; continue; }
    if (T[i].num && (c = clock(T, i)) && /^(?:to|until)$/.test(T[i + c.k]?.w ?? '') && (d = clock(T, i + 1 + c.k)) && !/%|coin/.test(T[i + 1 + c.k + d.k]?.w ?? '')) { out.push(range(c, d, i, i + 1 + c.k + d.k, night)); i += c.k + d.k; continue; }
    const kind = /^(?:after|past|from|since)$/.test(w) ? 'after' : /^before$/.test(w) ? 'before' : /^(?:until)$/.test(w) ? 'until' : /^by$/.test(w) ? 'by' : /^at$/.test(w) ? 'at' : /^than$/.test(w) && /^(?:later|earlier)$/.test(T[i - 1]?.w) ? T[i - 1].w === 'later' ? 'after' : 'before' : null;
    if (!kind || !(c = clock(T, i + 1))) { if (/^(?:noon|midnight|midday)$/.test(w) && !out.some(t => i < t.j)) out.push({ kind: 'at', h: DARK[w], i, j: i + 1 }); continue; }
    if (T[i + 1]?.w === 'the' && T[i + 2]?.num) continue; if (kind === 'before' || kind === 'until') { if (!c.sure && night && (kind === 'until' || c.h > 8) && c.h > 5 && c.h < 12) c.h += 12; } else late(c);
    out.push({ kind, h: c.h, i, j: i + 1 + c.k }); i += c.k;
  }
  // "after ten ... until six" is one stretch
  const a = out.find(t => t.kind === 'after' || t.kind === 'at'), b = out.find(t => t !== a && (t.kind === 'until' || t.kind === 'before')); if (a && b && b.i > a.i && b.i - a.j < 9 && a.h !== b.h) { let h = b.h; if (a.h >= 18 && h > 12 && h < a.h) h -= 12; a.kind = 'range'; a.hours = [a.h, h]; a.j2 = b.j; b.used = true; }
  return out.filter(t => !t.used).map(t => ({ ...t, hours: t.hours ?? (t.kind === 'before' ? [t.h <= 6 && t.h > 0 ? 0 : t.h > 12 && t.h < 24 ? 6 : 0, t.h] : t.kind === 'until' ? [t.h > 6 && t.h <= 12 ? 0 : 6, t.h] : [t.h, t.h >= 6 && t.h < 17 ? 18 : t.h === 6 ? 20 : 6]) })).filter(t => t.hours[0] !== t.hours[1]);
}
function range(c, d, i, j, night) {
  let a = c.h, b = d.h; if (!c.sure && !d.sure) { if (a > b) { if (a >= 8 && a <= 12 && night) a += 12; else b += 12; } else if (a < 6) { a += 12; b += 12; } else if (night && a > 5 && a < 12) { a += 12; b += 12; } }
  else if (!c.sure) { if (a < 12 && (b >= 13 && a < b - 12 || b < 9 && a > b || b === 0 && a > 5)) a += 12; } else if (!d.sure && b < a && b + 12 > a && b < 12) b += 12;
  if (a % 24 === b % 24 && !(c.h === d.h && c.h === 12)) b = a + 2;
  return { kind: 'range', hours: [a % 24, b % 24], h: a % 24, i, j };
}
const REL = { half: 50, halve: 50, halved: 50, third: 33, quarter: 25, fifth: 20, tenth: 10, tithe: 10, twentieth: 5, double: 200, doubled: 200, twice: 200, triple: 300, tripled: 300, treble: 300 };
/** Figures with their unit, rate and the words of comparison before them. */
function amounts(T, busy) {
  const out = [];
  for (let i = 0; i < T.length; i++) {
    const x = T[i]; if (busy.has(i)) continue; const nx = stem(T[i + 1]?.w ?? ''), n2 = stem(T[i + 2]?.w ?? ''), W = (a, b) => T.slice(Math.max(0, a), b).map(y => y.w).join(' ');
    if (!x.num) {
      if ((x.w === 'a' || x.w === 'per') && COIN.has(nx) && !T[i + 1]?.taken && x.w === 'a' && !/\bfor$/.test(W(i - 3, i)) ) { const y = fig({ n: 1, unit: 'coin', i, j: i + 2 }, i + 2); out.push(y); i++; continue; }
      if (x.w === 'a' && nx === 'day' && n2 === 'off' ) continue; if (x.w === 'once' && /^(?:a|per|every|each)$/.test(T[i + 1]?.w ?? '') && PER[n2]) { out.push(fig({ n: 1, unit: 'time', i, j: i + 1 }, i + 1)); continue; } if (x.w === 'twice' && /^(?:a|per|every|each|year|week|dai)/.test(T[i + 1]?.w ?? '')) { out.push(fig({ n: 2, unit: 'time', i, j: i + 1 }, i + 1)); continue; }
      const s = REL[x.w]; if (s && !(x.w === 'third' && /time|offence/.test(nx)) && !(x.w === 'fifth' || x.w === 'third' || x.w === 'quarter' || x.w === 'tenth') || s && /^(?:a|1|one|of|the)$/.test(T[i - 1]?.w ?? '') && !/offence|time/.test(nx)) { let n = s; if (x.w === 'quarter' && T[i - 1]?.n === 3) n = 75; if (x.w === 'third' && T[i - 1]?.n === 2) n = 67; if (T[i - 1]?.num) { const k = out.findIndex(o => o.i === i - 1); if (k >= 0) out.splice(k, 1); } out.push(fig({ n, unit: 'pct', frac: x.w, i, j: i + 1 }, i + 1)); } continue;
    }
    if (x.ord) continue; const N = x.n; let u = 'bare', j = i + 1, good;
    // one in ten; one coin in every ten
    const m = W(i + 1, i + 7).match(/^(?:(\w+) )?(?:in|out of|of|from|for) (?:every |each )?(\d+)\b/); if (m && N < +m[2] && +m[2] <= 100 && !/^(?:hours?|days?|weeks?)$/.test(m[1] ?? '')) { const k = i + 1 + m[0].split(' ').length; out.push(fig({ n: Math.max(1, Math.round(100 * N / +m[2])), unit: 'pct', share: true, i, j: k }, k)); i = k - 1; continue; }
    if (nx === '%' || nx === 'percent' || nx === 'per' && n2 === 'cent') { u = 'pct'; j += nx === 'per' ? 2 : 1; } else if (COIN.has(nx) || COIN.has(n2) && /^(?:silver|gold|copper|whole|extra|more)$/.test(T[i + 1].w)) { u = 'coin'; j += COIN.has(nx) ? 1 : 2; }
    else if (/^hour/.test(nx)) { u = 'hour'; j++; } else if (/^(?:year|summer|winter)$/.test(nx) && (/^(?:old|of)/.test(n2) || /\b(?:under|over|below|than|age|aged|of)$/.test(W(i - 2, i)) && nx !== 'year' || /\b(?:aged|age of|under|over)$/.test(W(i - 2, i)))) { u = 'age'; j++; }
    else if (/^(?:day|night)$/.test(nx)) { u = 'day'; j++; } else if (/^(?:week|month|year)$/.test(nx)) { u = 'day'; good = nx; j++; } else if (/^(?:people|person|men|adult|guest|visitor|customer|persons|soul)$/.test(nx)) { u = 'person'; j++; } else if (/^time/.test(nx)) { u = 'time'; j++; } else if (/^minute/.test(nx)) u = 'minute'; else if (/^(?:inch|mile|yard|pace|foot|feet|kilo|kg|pound)/.test(nx)) u = 'odd';
    else if (/\b(?:aged?|age of|(?:child|children|kids?|anyone|nobody|person|people|boys?|girls?|everyone|adults?|those|someone|you are|under|over)(?: who (?:is|are))?(?: under| over| below| above)?|under the age of)$/.test(W(i - 4, i)) && /\b(?:under|over|below|above|aged?|of)$/.test(W(i - 1, i)) && !/price|cost|sell/.test(W(0, i))) u = 'age';
    out.push(fig({ n: N, unit: u, i, j, ...(good && { span: good }) }, j)); i = j - 1;
  }
  function fig(o, j) {
    const s = T.slice(j, j + 5).map(y => y.w), m = s.join(' ').match(/^(?:(?:of )?(?!and|or|for|to|if|unless|per|a|each|every)\w+ ){0,2}?(?:for )?(?:a|per|each|every|for each|for every|in a|in any|in one|any|the) (?:single |given )?(\w+)/), a = s.slice(0, 3).join(' ').match(/\b(daily|weekly|monthly|yearly|annually|nightly|each|apiece)\b/);
    if (m && PER[stem(m[1])]) { const p = PER[stem(m[1])]; if (['household', 'street', 'firm'].includes(p)) o.each = p; else o.per = p; o.pj = j + m[0].split(' ').length; const t = T.slice(o.pj, o.pj + 3).map(y => y.w).join(' ').match(/^(?:a|per|each|every) (\w+)/), q = t && PER[stem(t[1])]; if (q) { if (['household', 'street', 'firm'].includes(q)) o.each = q; else if (!o.per || o.per === 'person') o.per = q; o.pj += 2; } }
    else if (a) { const p = { daily: 'day', nightly: 'day', weekly: 'week', monthly: 'month', yearly: 'year', annually: 'year' }[a[1]]; if (p) o.per = p; o.pj = j + 2; }
    const back = T.slice(Math.max(0, o.i - 5), o.i).map(y => y.w).join(' '), q = back.match(/\b(no more than|not more than|at most|up to|(?:not )?exceed(?:s|ing)?|(?:no |not )?(?:more|higher|longer|greater|over|above|bigger|later) than|over|above|beyond|maximum(?: of)?|limited to|capped at|cap (?:it |them )?at|only|under|below|(?:no |not )?(?:less|fewer|lower|cheaper) than|at least|minimum(?: of| is)?|by)(?: (?:a|an|the|by))?$/);
    if (q) { const s = q[1]; o.cmp = /^no more|^not more|most|up to|exceed|^maximum|limited|capped|cap|^only|^no \w+er than|^not \w+er than/.test(s) && !/less|fewer|lower|cheaper/.test(s) ? 'max' : /^(?:no|not) (?:less|fewer|lower|cheaper)|least|minimum/.test(s) ? 'min' : /more|higher|longer|greater|over|above|beyond|bigger/.test(s) ? 'over' : s === 'by' ? 'by' : 'under'; } else if (/^(?:(?:\w+ ){0,2})?(?:or less|or fewer|maximum|tops|at most|or under|and no more|limit)\b/.test(s.join(' '))) o.cmp = 'max'; else if (/^(?:(?:\w+ ){0,2})?(?:or more|minimum|at least|or over)\b/.test(s.join(' '))) o.cmp = 'min';
    if (/\bby (?:more than |over |at most |up to )?(?:a |an |the )?$/.test(back + ' ')) o.by = true; return o;
  }
  return out;
}

/** The whole hearing. */
export function hear(text) {
  ready(); const T = figures(split(String(text ?? '').slice(0, 600))); for (const x of T) { if (!x.num) x.w = mend(x.w); x.s = x.num ? 'N' : stem(x.w); }
  const odd = []; if (/(?:^|[\s(])-\s?\d/.test(String(text ?? ''))) { odd.push('I have no number below nothing. I have read it as nought.'); T.forEach(x => { if (x.num && x.neg) { x.n = 0; x.w = '0'; } }); } if (/\b(?:2[5-9]|[3-9]\d)[:.]\d\d\b/.test(String(text ?? ''))) odd.push('There is no such hour. I have put the nearest thing I have.');
  const whole = say(T), clockT = times(T, whole), busy = new Set(clockT.flatMap(t => { const o = []; for (let i = t.i; i < t.j; i++) o.push(i); if (t.j2) for (let i = t.j; i < t.j2; i++) if (T[i].num) o.push(i); return o; }));
  const tags = [], by = LEX.by; T.forEach((x, i) => { if (/^(?:sack|bag|barrel|load)$/.test(x.s) && (T[i + 1]?.w === 'of' || T[i - 1]?.num)) x.s = 'sackful'; });
  for (let i = 0; i < T.length; i++) {
    let far = i + 1, one = false; for (const [p, g] of by.get(T[i].s) ?? []) { if (one && p.length < far - i) break; if (p.every((x, k) => T[i + k]?.s === x)) { if (p.length === 1 && busy.has(i)) break; far = Math.max(far, i + p.length); one = true; for (const t of g) tags.push({ k: t[0], v: t.slice(2), i, j: i + p.length }); if (p.length === 1) break; } }
    if (far > i + 1) for (let k = i + 1; k < far; k++) for (const [p, g] of by.get(T[k].s) ?? []) if (p.length === 1 && !busy.has(k)) for (const t of g) if (/[owpdyx]/.test(t[0])) tags.push({ k: t[0], v: t.slice(2), i: k, j: k + 1, ...(/[owp]/.test(t[0]) && { weak: true }) });
    i = far - 1;
  }
  for (let i = 1; i < T.length; i++) if (T[i].w === 'year' && T[i - 1].w === 'in') T[i - 1].w = 'a', T[i - 1].s = stem('a');
  const at = []; let c = 0; T.forEach((x, i) => { at[c] = i; c += x.w.length + 1; }); const place = o => { while (o > 0 && at[o] === undefined) o--; return at[o] ?? 0; };
  for (const [re, g] of IDIOMS) { const m = g && whole.match(re); if (!m) continue; const i = place(m.index), j = Math.min(T.length, place(m.index + m[0].length - 1) + 1); if (/!$/.test(g)) for (let k = tags.length - 1; k >= 0; k--) if (tags[k].k === 'a' && tags[k].i >= i && tags[k].j <= j) tags.splice(k, 1); for (const t of g.split(' ')) if (t !== '!' && !tags.some(x => x.k + ':' + x.v === t && !x.weak && x.i >= i && x.j <= j)) tags.push({ k: t[0], v: t.slice(2), i, j, idiom: true }); }
  // "shut it on Sundays. Actually no, Sunday mornings": what was said first about the time gives way
  { const k = T.findIndex((x, i) => i > 2 && /^(?:actually|scratch|correction|sorry|rather)$/.test(x.w) || i > 2 && x.w === 'wait' && T[i + 1]?.w === 'no'); if (k > 0 && k < T.length - 2) { const later = f => tags.some(t => t.i > k && f(t)) || clockT.some(t => t.i > k); for (let q = tags.length - 1; q >= 0; q--) { const t = tags[q]; if (t.i >= k && t.i < k + 3 && t.k === 'm' && t.v === 'neg' || t.i < k && (t.k === 'd' || t.k === 'h') && later(x => x.k === 'd' || x.k === 'h')) tags.splice(q, 1); } for (let i = k; i < Math.min(T.length, k + 3); i++) if (/^(?:actually|no|wait|that|sorry|scratch|correction)$/.test(T[i].w)) T[i].aside = true; } }
  // "no open fires": open is not a deed here
  for (let k = tags.length - 1; k >= 0; k--) { const t = tags[k]; if (t.k === 'a' && t.v === 'open' && T[t.i].w === 'open' && /^(?:fires?|flames?|sea|air|doors?|barrels?|windows?|wounds?)$/.test(T[t.j]?.w ?? '')) tags.splice(k, 1); }
  // a word after "the" that names a thing is not a deed: the sack, the catch
  for (let k = tags.length - 1; k >= 0; k--) { const t = tags[k]; if ((t.k === 'a' || t.k === 'm' && t.v === 'dismiss') && t.j - t.i === 1 && NOUN.test(T[t.i].w) && /^(?:the|a|an|that|this|their|his|her|your|my|each|every|per|of|[0-9]+)$/.test(T[t.i - 1]?.w ?? '')) tags.splice(k, 1); }
  // "in the bakery" is a place, not the baker; "lose at dice" is not a penalty
  for (let k = tags.length - 1; k >= 0; k--) { const t = tags[k]; if (t.k === 'w' && t.v === 'baker' && /^bake(?:ry|house)$/.test(T[t.i].w) && /\b(?:in|at|near|inside|outside|from|to|by|except) (?:the |a )?$/.test(T.slice(Math.max(0, t.i - 2), t.i).map(x => x.w).join(' ') + ' ') || t.k === 'm' && t.v === 'fine' && T[t.i].w === 'fine' && /^(?:is|are|be)$/.test(T[t.i - 1]?.w ?? '') && !/^\d+$/.test(T[t.j]?.w ?? '') || t.k === 'm' && t.v === 'seize' && /^los(?:e|es|ing)$/.test(T[t.i].w) && T[t.j]?.w === 'at') tags.splice(k, 1); }
  const nums = amounts(T, busy), seg = parts(T, tags); for (const x of [...tags, ...nums, ...clockT]) x.seg = seg[x.i];
  return { text: String(text ?? ''), T, tags, nums, times: clockT, seg, whole, odd };
}
/** Which part of the law each word is in: main, exc(eption), pen(alty), con(dition), why, doer ("whoever steals"). */
function parts(T, tags) {
  const seg = new Array(T.length).fill('main'), m = v => tags.filter(t => t.k === 'm' && v.includes(t.v)), starts = new Map(), stop = w => /^[.;:!?]$/.test(w), modal = i => /^(?:must|shall|should|will|may|can|pays?|gets?|goes|go|loses?|earns?|receives?|has|have|is|are|be|owes?|gives?)$/.test(T[i]?.w ?? '');
  const put = (i, k) => { if (!starts.has(i)) starts.set(i, k); };
  T.forEach((x, i) => { if (/^(?:because|lest|since)$/.test(x.w) || x.w === 'so' && T[i + 1]?.w === 'that') put(i, 'why'); if (x.w === 'not' && /^(?:care|mind|matter)$/.test(T[i + 1]?.w ?? '')) put(Math.max(0, /^(?:do|does|i|it)$/.test(T[i - 1]?.w ?? '') ? i - 1 : i), 'why'); });
  for (const t of m(['except'])) put(t.i, 'exc'); for (const t of m(['who'])) put(t.i, 'doer'); for (const t of m(['if'])) put(t.i, /^(?:if|whoever)$/.test(T[t.i].w) && t.i < 2 ? 'doer' : 'con');
  for (const t of m(['fine', 'jail', 'seize', 'banish', 'shame', 'dismiss', 'warn', 'labour', 'close'])) { let i = t.i; for (let k = i - 1; k >= Math.max(0, i - 6); k--) { if (stop(T[k].w)) break; if (T[k].w === 'or' || T[k].w === ',' || /^(?:gets?|goes|go|pays?|must|will|shall|be|face|on|under)$/.test(T[k].w)) i = k; } if (i > 1 && (tags.some(q => q.j <= i && (q.k === 'a' && !q.weak || q.k === 'm' && /^(?:neg|ban|max|min|only)$/.test(q.v) || q.k === 'w' && /^(?:thief|smuggler)$/.test(q.v))) || T.slice(0, i).some(x => /^(?:if|who|whoever|anyone|anybody|when|no|not)$/.test(x.w)))) put(i, 'pen'); }
  T.forEach((x, i) => { if (x.w === 'or' && /^(?:pay|pays|else|be|go|lose|face|you|they|get|gets|goes|i)$/.test(T[i + 1]?.w ?? '')) put(i, 'pen'); });
  T.forEach((x, i) => { if (/^(?:excepted|exempt|excluded|excused)$/.test(x.w)) { let k = i - 1; while (k > 0 && !/^[,.;:!?]$|^(?:but|and)$/.test(T[k - 1].w) && i - k < 12) k--; if (i - k > 0 && (k > 0 || T[i + 1])) put(k, 'exc'); starts.delete(i); } });
  let cur = 'main', from = 0; for (let i = 0; i < T.length; i++) {
    if (starts.has(i)) { cur = starts.get(i); from = i; } else if (stop(T[i].w)) cur = 'main'; else if (cur === 'doer' && i > from + 2 && (T[i].w === ',' || modal(i) && !/^(?:is|are|has|have|be|can|may)$/.test(T[i].w))) cur = 'then'; else if ((cur === 'con' || cur === 'exc') && T[i].w === ',' && i > from + 1 && (cur === 'con' || /^(?:must|shall|will|may|nobody|no|and|every|all|they|he|the|in)$/.test(T[i + 1]?.w ?? '')) ) cur = 'main'; else if (cur === 'con' && from === 0 && i > 2 && /^(?:must|shall|nobody|no)$/.test(T[i].w)) cur = 'main';
    seg[i] = cur;
  }
  return seg;
}
