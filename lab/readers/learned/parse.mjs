// Text -> slots. Everything found is cut out and replaced by a mark; what is left over is the honest residue.
import { LEX, STOP, FIX, NUMS } from './lexicon.mjs';
import { rephrase } from './idioms.mjs';
import { V } from '../../../proto/compiler/rules.mjs';

export const TAG = new Map(), PHR = [];                 // word -> [[type, value]...]
const put = (w, t, v) => { const l = TAG.get(w) ?? TAG.set(w, []).get(w); if (!l.some(x => x[0] === t && x[1] === v)) l.push([t, v]); };
for (const [t, m] of Object.entries(LEX)) for (const [v, syn] of Object.entries(m)) for (const s of syn.split(' ')) {
  if (s.includes('_')) { PHR.push([s.split('_'), t, v]); } else put(s, t, v);
}
PHR.sort((a, b) => b[0].length - a[0].length);
const PH1 = new Map(); for (const p of PHR) (PH1.get(p[0][0]) ?? PH1.set(p[0][0], []).get(p[0][0])).push(p);
const forms = w => { const o = [w], a = x => o.push(x);
  if (w.length > 3) { if (/ies$/.test(w)) a(w.slice(0, -3) + 'y'); if (/es$/.test(w)) a(w.slice(0, -2)); if (/s$/.test(w)) a(w.slice(0, -1)); }
  if (w.length > 4) { if (/ied$/.test(w)) a(w.slice(0, -3) + 'y'); if (/ed$/.test(w)) a(w.slice(0, -2), a(w.slice(0, -1))); if (/ing$/.test(w)) { const b = w.slice(0, -3); a(b); a(b + 'e'); if (b.at(-1) === b.at(-2)) a(b.slice(0, -1)); } if (/er$/.test(w)) { a(w.slice(0, -1)); } }
  if (/(.)\1ed$/.test(w)) a(w.slice(0, -3));
  return o; };
export const stem = w => { for (const f of forms(w)) if (f !== w && (TAG.has(f) || STOP.has(f))) return f; return w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w; };
const near = new Map();                                // one-letter slips, for words of six letters or more
const LONG = [...TAG.keys()].filter(w => w.length > 6);
const slip = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (e++) return false; if (a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; } else if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return e + (a.length - i) + (b.length - j) <= 1; };
export function tagsOf(w) {
  for (const f of forms(w)) if (TAG.has(f)) return TAG.get(f);
  if (forms(w).some(f => STOP.has(f)) || w.length < 7) return null;
  if (!near.has(w)) { if (near.size > 2000) near.clear(); const base = w.replace(/s$/, ''); near.set(w, TAG.get(LONG.find(k => slip(base, k))) ?? null); }
  return near.get(w);
}

// Asides and reasons. Cut before reading, but handed back so that the clerk can say they were ignored.
const ASIDE = [/,? \b(?:because|since (?:we|they|it|the)|so that|so (?:the|they|we|people|it|everyone|nobody|i) (?!must|shall|may|can not)|such as|though|although|even though|even if|whatever|no matter|regardless of|which (?:is|will|would|i|we|they|nobody|everybody)|as (?:they|we|you|i|everyone) (?:know|like|please|will|all)|and (?:yes|before you ask|do not (?:tell|ask|argue)|i mean|they know|that (?:means|includes)|we (?:all )?know)|to hear|towards the|to (?:pay for|fund|help pay)|for the (?:upkeep|benefit|good|sake) of|and it goes to|the proceeds|payable to)\b[^.;]*/g];
export function normalise(t, cut = []) {
  t = ` ${String(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/[“”"]/g, ' ').replace(/[–—]/g, ' , ')} `;
  t = t.replace(/\bcan ?not\b|\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/'(ll|re|ve|d|m)\b/g, ' ').replace(/'s\b|'(?=\s)|\s'/g, ' ').replace(/'/g, '')
    .replace(/\b24 ?\/ ?7\b/g, ' all day and night ').replace(/(\d)\s*%/g, '$1 percent').replace(/\bper cent\b/g, 'percent').replace(/(\d+)(?:st|nd|rd|th)\b/g, '$1').replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/\b(\d{1,2})[:.](\d\d)(?=\s*(?:am|pm|\b))/g, '$1').replace(/(\d)(am|pm|a\.m\.|p\.m\.)/g, '$1 $2').replace(/\b([ap])\.m\.?/g, '$1m').replace(/\bo ?clock\b/g, ' oclock ');
  t = t.replace(/[a-z0-9/-]+/g, w => FIX[w] ?? w).replace(/\b4 (?=the|a|every|each)/g, 'for ').replace(/-/g, ' ').replace(/\bcannot\b/g, 'can not').replace(/\b(can|must|may) not to\b/g, '$1 not').replace(/\bmust to\b/g, 'must');
  t = t.replace(/\bno (?:one|body|person|man|resident|citizen)\b|\bnot (?:any|a) (?:person|one|soul)\b/g, 'nobody').replace(/\b(every|any|some) (?:one|body)\b(?! (?:of|time|day|week|month|year|person|house|home|purchase))/g, '$1one').replace(/\b(?:while |when )?(?:they are |he is )?on (?:the job|duty|shift)\b/g, ' ').replace(/\bat any (?:one|given|single) time\b/g, ' ')
    .replace(/\btwopence\b|\btuppence\b/g, '2 coins').replace(/\bthreepence\b/g, '3 coins').replace(/\bsixpence\b/g, '6 coins').replace(/\bpeople who\b/g, 'anyone who')
    .replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[- ]?(one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => NUMS[a] + (NUMS[b] ?? 1))
    .replace(/\ba dozen\b|\bdozen\b/g, '12').replace(/\b(?:a|one) hundred\b|\bhundred\b/g, '100').replace(/\ba couple of\b/g, '2')
    .replace(/\b[a-z]+\b/g, w => w in NUMS ? NUMS[w] : w)
    .replace(/\b(?:one|1|a) (\w+ )?(?:in|out of|of|from) (?:every |each )?(\d+)\b/g, (m, w, n) => n > 1 && n <= 100 ? `${Math.round(100 / n)} percent ${w && !/coin|penny/.test(w) ? w : ''}` : m)
    .replace(/\b(?:one|1|a) tenth\b/g, '10 percent').replace(/\b(?:one|1|a) (?:fifth)\b/g, '20 percent').replace(/\b(?:one|1|a) quarter\b/g, '25 percent').replace(/\b(?:one|1|a) third\b/g, '33 percent')
    .replace(/\bhalf (?:the |of the )?(price|cost|rent)\b|\b(price|cost|rent) (?:is |by )?half\b/g, ' 50 percent $1$2 ')
    .replace(/\b(\d+|an?|one|single) (?:gold |silver |copper )?(?:coins?|penny|pennies|pence|crowns?|gold|shillings?|bucks?|quid|gp)\b/g, (_, n) => `${/\d/.test(n) ? n : 1} coins`)
    .replace(/\bone (?=percent|hour|week|day|month|loaf|sack|bag|barrel|mug|bottle|per|each|dog|cat|fish|bundle|portion|night|rat|house|item|chicken|hen|pint|drink|bread|stall|shop|boat|candle|meal|person|egg|time)/g, '1 ');
  t = rephrase(t.replace(/\b(five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|eighteen|twenty)s\b/g, (m, a) => `${NUMS[a]}s`).replace(/\s+/g, ' '));
  t = t.replace(/\b(?:the )?sun (?:goes|go|is|has gone|sets|set)(?: down)?\b/g, 'sunset').replace(/\bout (?=after|past|at night|when it|during the night|on the streets?|in the streets?|late|in the dark)/g, (m, i, a) => /\b(put|kick|throw|kicked|thrown|turned?|lock\w*|hand|let|come|sell|set)( \w+)? $/.test(a.slice(0, i)) ? m : 'outside ')
    .replace(/\boutside (?:of )?(?:the |their |his |people )?(?:houses?|homes?)\b/g, 'near homes').replace(/\b(in|inside|near|at|into|within|outside) (?:of )?(the |their |his |your |a |any |1 |other |private )*(?:own )?(houses?|cottages?|homes?|dwellings?|bedrooms?|yards?)\b/g, (m, a) => `${a} home`)
    .replace(/([^.]{12,}[.;,]) (?:and |but )?not (?=(?:the|for|on|in|at) \w+(?: \w+)?(?: either)?[.,;])/g, (m, a) => /\b(no|nobody|clos\w*|shut\w*|ban\w*|forbid\w*|illegal|off|must|all|every\w*)\b/.test(a) && !/, not /.test(a) ? `${a} except ` : m) .replace(/([^.]{12,}[.;,]| except [^.;]*[.;,]) (?:and |but )?not (?=(?:the|for|on|in|at) \w+(?: \w+)?(?: either)?[.,;])/g, '$1 except ').replace(/[.;] (?:this|it|that) (?=(?:does|shall|will) not apply)/g, ' ').replace(/[.;,] (except|apart from|unless|excluding)\b/g, ' $1')
    .replace(/\b(?:put|blow|snuff)(?: out)? ((?:your |all |the |their )*(?:fires?|candles?|lamps?|lights?|lanterns?)) out\b|\b(?:put|blow|snuff) out (?=(?:your |all |the |their )*(?:fire|candle|lamp|light|lantern))|\bextinguish\w*/g, (m, a) => ` putout ${a ?? ''} `).replace(/\b(fires?|candles?|lamps?|lights?|lanterns?) out\b/g, 'putout $1')
    .replace(/\bbefore (?:you|they|we|people|everyone|he|she)?\s*(?:go|goes|going) to (?:sleep|bed)\b/g, 'at bedtime').replace(/\b(?:the |all )*(rats?|mice|mouse|gulls?|seagulls?|vermin) (?:must|should|shall|have to|need to|has to) (?:all )?die\b/g, 'must kill $1').replace(/,? (?:and |but )?i mean (?:it|every\w+|that|this)\b/g, ' ').replace(/\b(?:i mean|you know|idk why|just do it|simple as|that is it|let be \w+)\b/g, ' ');
  for (const re of ASIDE) t = t.replace(re, m => { cut.push(m.replace(/^[\s,]+/, '').trim()); return ' '; });
  return t.replace(/[^a-z0-9.,;:!?()\s]/g, ' ').replace(/[()]/g, ' , ').replace(/\s+/g, ' ');
}

const HR = String.raw`(midnight|noon|dawn|sunrise|sun ?up|dusk|sunset|dark|nightfall|supper|dinner|bedtime|\d{1,2})(?: ?(oclock))?(?:\s*(am|pm|in the morning|in the afternoon|in the evening|at night|in the night))?`;
const FIXED = { midnight: 0, noon: 12, dawn: 6, sunrise: 6, 'sun up': 6, sunup: 6, dusk: 20, sunset: 20, dark: 21, nightfall: 21, supper: 18, dinner: 18, bedtime: 20 };
const clock = (w, ap, late) => { if (w in FIXED) return FIXED[w]; const n = +w; if (n > 24) return null; if (/morning|am/.test(ap ?? '')) return n % 12; if (/pm|after|even|night/.test(ap ?? '')) return n < 12 ? n + 12 : n === 12 ? (/night/.test(ap) ? 0 : 12) : n % 24; return late && n < 12 ? n + 12 : n === 12 && late ? 0 : n % 24; };
const DAY = { monday: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu', friday: 'fri', saturday: 'sat', sunday: 'sun', weekend: 'weekend', weekday: 'weekday', 'market ?day': 'market_day', 'festivals?(?: days?| nights?)?': 'festival', 'feast ?days?': 'festival', 'holy ?days?': 'holy_day', holiday: 'holy_day', sabbath: 'sun' };
const NOTIME = '(?! (?:coins|percent|people|persons|hours|weeks|days|years|months|sacks|bags|loaves|barrels|fish|[a-z]+s\\b(?<!oclock)))';
export function takeWhen(s, ban = true) {
  const w = {}, guess = []; let rangeOpen = null;
  const cut = (re, f) => { s = s.replace(re, (...m) => f(...m) === false ? m[0] : ' <when> '); };
  const set = (a, b, g) => { if (a == null || b == null || a === b || w.hours) return false; w.hours = [a, b]; if (g) guess.push(g); };
  const closing = /\b(clos\w*|shut\w*)\b/.test(s), opening = /\bopen\w*\b/.test(s) && !closing;
  cut(/\b(?:all day and night|day and night|all day|at all times|at any time|all the time|twice a day)\b/, () => {});
  cut(new RegExp(String.raw`\b(?:clos\w*|shut\w*) (?:at|by|from) ${HR}(?: each night| every night)?[^.;]{0,30}?\b(?:open|reopen)\w* (?:at|before|until|from) ${HR}`), (_, a, o, p, b, o2, q) => { const r = set(clock(a, p, true), clock(b, q), null); if (r !== false) s = s.replace(' ', ' close '); return r; });
  if (w.hours) s = ` close ${s}`;
  cut(new RegExp(String.raw`\b(?:between|from)?\s*(?:the hours of )?${HR}\s*(?:and|to|until|through)\s*${HR}\b${NOTIME}`), (all, a, o1, p, b, o2, q) => {
    if (/\d/.test(a) && /\d/.test(b) && !p && !q && !o1 && !o2 && !/between|from/.test(all) && !/afternoon|morning|night|evening/.test(s)) return false;
    if (/^\d/.test(a) && /^\d/.test(b) && !p && !q && /every afternoon|afternoon/.test(s)) { s = s.replace(/\b(?:every|each|in the) afternoon/, ' '); return set(+a % 12 + 12, +b % 12 + 12); }
    let x = clock(a, p ?? (q && +a < +b && /^\d/.test(a) ? q : p)), y = clock(b, q); if (!p && !q && /^\d/.test(b) && y <= x && y < 12) y += 12; return set(x, y % 24); });
  cut(new RegExp(String.raw`\b(after|past|by|at|from|gone|when it (?:is|gets)|once it (?:is|gets)|as soon as it gets|before|until|not before)\s+(?:the )?${HR}\b${NOTIME}`, 'g'), (all, k, h, oc, p) => {
    const digit = /^\d/.test(h);
    if (k === 'before' || k === 'until' || k === 'not before') {
      const home = /\b(home|back|in bed|indoors|inside|tied|moored)\b/.test(s);
      const e = clock(h, p, digit && home); if (e == null) return false;
      if (home && k === 'before') return set(e, 6, 'when it ends in the morning');
      if (k === 'until' && opening) return set(e, 6, 'when it opens again'); if (e >= 17 || e === 0) return k === 'until' && !opening ? set(6, e, 'when it starts') : ban ? set(6, e, 'when it starts') : set(6, e, 'when it starts');
      return set(ban ? 0 : 6, e, 'when it starts');
    }
    if (k === 'at' || k === 'by') { const home = /\b(home|asleep|sleep|bed|indoors|inside|curfew|quiet|off the street|putout|no \w+|nobody)/.test(s); if (digit && !p && !oc && !closing && !opening && !home) return false; if (digit && +h > 12 && !closing && !home) return false;
      if (opening) return set(0, clock(h, p), 'when it closes'); return set(clock(h, p, true), 6, 'when it ends in the morning'); }
    if (k === 'from' && digit && !p && !oc) return false;
    const a = clock(h, p, true); return set(a, a >= 6 && a < 12 ? 0 : a === 12 ? 0 : 6, 'when it ends'); });
  if (!w.hours && /\b(curfew|home|bed|sleep|asleep|bedtime)\b/.test(s)) cut(/\b(?:is|at|by|after) (\d{1,2})\b(?! (?:coins|percent|hours|people|loaves))/, (_, h) => set(clock(h, '', true), 6, 'when it ends in the morning'));
  cut(/\b(?<!\b(?:a|per|1|<item>|each) )(?:at |during |in |by |all |every |over )*(?:the )?night(?: ?time)?s?\b(?! in jail)/, m => /per|\ba night|each night/.test(m) ? false : set(20, 6, 'the night hours'));
  cut(/\b(?:when it is |in the |after )dark\b|\bin the dark\b|\bafter hours\b/, () => set(21, 6, 'the night hours'));
  cut(/\bbedtime\b/, () => set(20, 6, 'the bedtime hours'));
  cut(/\b(?:in|during|every|each|by|on) (?:the )?(?:early )?(morning|afternoon|evening|day ?time|day ?light)s?\b(?: hours)?|\bdaylight(?: hours)?\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday) (morning|afternoon|evening)s?\b/, (m, a, b) => { a ??= b; const [x, y] = { morning: [6, 12], afternoon: [12, 18], evening: [18, 22] }[a] ?? [6, 20]; const d = m.match(/monday|tuesday|wednesday|thursday|friday|saturday|sunday/); if (d) w.days = [DAY[d[0]]]; return set(x, y, 'the hours'); });
  for (const [k, v] of Object.entries(DAY)) cut(new RegExp(String.raw`\b(?:on |at |during |over |every |each )*(?:the |a )?${k}s?\b`, 'g'), () => { if (!(w.days ??= []).includes(v)) w.days.push(v); });
  s = s.replace(/<when> (?:and|or|,) (?=<when>)/g, ' ');
  cut(/\b(?:in|during|over|this|every|come)?\s*(?:the )?(spring|summer|autumn|winter|harvest(?= *[,.]| time| is| *$))\b/, (_, a) => { w.season = a === 'harvest' ? 'autumn' : a; });
  if (!/\bstop rain|rain stop|not rain|raining\b/.test(s)) cut(/\b(?:in|during|when there is|when it|whenever it|if it|while it|whenever there is|if there is|whenever|when|if)\s*(?:is )?(?:the |a |an )?(rain|storm|fog|snow|heat ?wave|heat|strong wind|bad weather)(?:s|ing|y)?\b/, (_, a) => { w.weather = /heat/.test(a) ? 'heat' : /wind|bad/.test(a) ? 'storm' : a; });
  return [s, Object.keys(w).length ? w : null, guess];
}

const UNITW = 'loaf|loaves|sacks?|barrels?|mugs?|bottles?|bundles?|portions?|cups?|baskets?|pieces?|items?|pounds?|crates?|kegs?|pints?|bags?|bowls?|jugs?|rounds?';
const PERW = 'day|night|week|month|year|person|head|sale|time|household|family';
const PER = { night: 'day', head: 'person', time: 'sale', household: null, family: null };
const per = p => p in PER ? PER[p] : V.per.has(p) ? p : 'item';

// words of a string -> tokens with tags
export function tokens(s) {
  const ws = s.match(/<\w+>|[a-z]+|\d+|[.,;:!?]/g) ?? [], out = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]; let hit = null;
    for (const p of PH1.get(w) ?? PH1.get(w.replace(/s$/, '')) ?? []) if (p[0].every((x, j) => j === 0 || ws[i + j] === x || ws[i + j] === x + 's' || ws[i + j] === x + 'ed')) { hit = p; break; }
    if (hit) { const same = PHR.filter(p => p[0].join() === hit[0].join()); out.push({ w: ws.slice(i, i + hit[0].length).join(' '), tags: same.map(p => [p[1], p[2]]), i: out.length }); i += hit[0].length - 1; continue; }
    const tags = /^[a-z]/.test(w) ? tagsOf(w) : null;
    out.push({ w, tags: tags ?? [], i: out.length, unk: /^[a-z]/.test(w) && !tags && w.length > 2 && !forms(w).some(f => STOP.has(f)) });
  }
  return out;
}
const vals = (tk, t) => { const o = []; for (const k of tk) for (const [a, v] of k.tags) if (a === t && !o.includes(v)) o.push(v); return o; };

function condition(s, p) {
  let m;
  const cond = (re, f) => { if ((m = s.match(re))) { const c = f(m); if (c) { (p.if ??= []).push(c); s = s.replace(m[0], ' <if> '); } } };
  const ob = t => vals(tokens(t), 'obj')[0];
  cond(/\b(?:aged? )?(under|below|over|above|younger than|older than) (?:the age of |age )?(\d+)s?\b(?! (?:coins|percent|sacks|bags|loaves|hours|people|barrels))(?: years?(?: old| of age)?)?/, m => /child|kid|age|year|old|anyone|nobody|young|^\W*under/.test(m[0]) || /\bs\b|under \d+s/.test(m[0]) || /\b(child|kid)/.test(s) ? { k: 'age', op: /under|below|young/.test(m[1]) ? 'lt' : 'gt', n: +m[2] } : null);
  cond(/\b(?:(?:which|that|if it|if) (?:is|are) )?(?:more than|over|older than|past) (\d+) (day|week)s?(?: old)?\b(?= *old| *[,.;]? *$| (?:shall|must|may|can|is|are))/, m => /old/.test(m[0] + s) ? { k: 'age', op: 'gt', n: m[1] * (m[2] === 'week' ? 7 : 1) } : null);
  cond(/\b(?:when|while|if|whenever|as long as|in case)\b[^,.;]*?\bprices? of (\w+)\b[^,.;]*?\b(under|below|less than|over|above|more than)\s+(\d+) coins(?: a \w+)?/, m => ({ k: 'price', op: /over|above|more/.test(m[2]) ? 'gt' : 'lt', n: +m[3] }));
  cond(/\b(?:when|while|if|whenever|as long as|unless)\b([^,.;]*?)\b(under|below|less than|fewer than|over|above|more than)\s+(\d+)(?: (?:sacks?|bags?|barrels?|loaves|of|grain|flour|bread|fish|food|left))+/, m => { const o = ob(m[0]) ?? (/granary/.test(m[0]) ? 'grain' : null); return o && !/\b(has|have|own|hold|keep|buy)\w*\b/.test(m[1]) ? { k: 'stock', obj: o, op: /over|above|more/.test(m[2]) ? 'gt' : 'lt', n: +m[3] } : null; });
  cond(/\b(?:when|while|whenever|if)\b[^,.;]*?\bgranary (?:is|has)[^,.;]*?(half full|empty|low|running low|running out)/, m => ({ k: 'stock', obj: 'grain', op: 'lt', n: /half/.test(m[1]) ? 50 : /empty/.test(m[1]) ? 1 : 20 }));
  cond(/\b(?:when|while|whenever|if|during)\b[^,.;]*?\b(?:shortage|short|run out|runs out|running out|scarce|low)\b(?: of (\w+))?/, m => { const o = ob(m[0]) ?? ob(s); if (!o || ['house', 'shop', 'street'].includes(o)) return null; p.guess.push('how little counts as a shortage'); return { k: 'stock', obj: o, op: 'lt', n: 10 }; });
  cond(/\b(?:(?:who|which|that) (?:has|have|own|owns|hold|holds)|with|having) (more than|over|at least|less than|under|fewer than) (\d+) coins?\b/, m => ({ k: 'wealth', op: { 'more than': 'gt', over: 'gt', 'at least': 'gte' }[m[1]] ?? 'lt', n: +m[2] }));
  cond(/\b(?:who|which|that|if you|with|having)(?:(?: \w+)? (?:has|have|own|owns|hold|holds|keep|keeps|got|holding|owning))? (more than|over|at least|less than|under|fewer than)? ?(\d+)(?: (?:\w+ of)? ?([a-z]+))/, m => { const o = ob(m[3]); return o && o !== 'coin' && !p.neg0 ? { k: 'owns', obj: o, op: m[1] ? ({ 'more than': 'gt', over: 'gt', 'at least': 'gte' }[m[1]] ?? 'lt') : 'gte', n: +m[2] } : null; });
  cond(/\b(?:anyone|everyone|person|those|whoever|households?|famil\w+|people|if you)(?: who| with)? (?:own|owns|owning|has|have|having|with|keep|keeps) (?:a |an |any )?([a-z]+)\b(?= (?:must|shall|pays?|has|have|may|gets?|will|needs?|is|are))/, m => { const o = ob(m[1]); return o ? { k: 'owns', obj: o } : null; });
  cond(/\b(?:for )?(?:so|as) long as\b[^,.;]*?\b(\w+) (?:is|are) (?:available|to be had)\b(?: to \w+)?|\b(?:for )?(?:so|as) long as there (?:is|are) (?:any |enough )?(\w+)\b/, m => { const o = ob(m[1] ?? m[2]); return o ? { k: 'stock', obj: o, op: 'gt', n: 0 } : null; });
  cond(/\b(?:if|when|whenever|once) (?:the |there )?(?:is )?(?:no )?(\w+) (?:is|has|are) (?:finish(?:ed)?|gone|run out|left|all gone|used up)\b/, m => { const o = ob(m[1]); return o ? { k: 'stock', obj: o, op: 'lt', n: 1 } : null; });
  if ((m = s.match(/\b(?:until|for as long as|for so long as|so long as|as long as)\b[^,.;]*?\b(?:shortage|enough|again|over|ends?|back|lasts?|available|harvest|christmas|spring|summer|winter)\b[^,.;]*/))) { p.soft.push('until things improve'); s = s.replace(m[0], ' '); }
  return s;
}

export function parse(raw, parent) {
  let s = ` ${raw.trim()} `, m; const p = { raw, amts: [], unless: [], guess: [], soft: [], lostExc: 0 };
  p.neg0 = /\b(no|not|nobody|never|ban|forbidden|illegal|maximum|most|limit)\b/.test(s);
  s = s.replace(/\b(in|for|on|of) 1 (day|week|month|night)(?: of work)?\b/g, (m, a, b, i, z) => /\d (?:coins?|hours?)[^.;]{0,20}$/.test(z.slice(0, i)) ? `per ${b}` : m).replace(/\b(\d+) coins a day of work\b/g, '$1 coins a day').replace(/\b(?:no exceptions?|without exception|without fail|no excuses|no matter what)\b/g, ' ');
  // exceptions
  let g = 0;
  const EXC = /(?:,\s*)?\b(?:except(?:ing)?(?: for| if| when| on| that)?|unless|excluding|other than|apart from|but not(?= (?:for|the|in|on|at|if|when))|save(?= for| on| if| when| where| that| in)(?: for| that)?|with the exception of|does not apply (?:to|at|on|in)|(?<=\bfor (?:everyone|anyone|all) )but|(?<=\b(?:everyone|anyone|nobody) )but|is exempt|are exempt|nobody but|none but)\b/;
  while (g++ < 3 && (m = s.match(EXC) ?? s.match(/\b((?:the )?[a-z]+(?: on [a-z]+)?) (?:excepted|exempt|excluded|aside)\b/))) {
    const post = !!m[1], lead = /nobody but|none but/.test(m[0]); let tail = post ? ` ${m[1]} ` : s.slice(m.index + m[0].length), end = post ? m[1].length + 2 : lead ? tail.search(/\b(may|can|shall|must)\b/) : (() => { const e = tail.search(/[;.!?](?!\d)/), all = tail.slice(0, e < 0 ? undefined : e); let at = 0; for (const seg of all.split(/(?<=,)/)) { if (at && !(/^ *(?:and |or |nor |not )*(?:for |in |on |at |the |a |an )*[a-z]+(?: [a-z]+){0,3},? *$/.test(seg) && (tokens(seg).some(t => t.tags.some(x => x[0] === 'who' || x[0] === 'at')) || /,$/.test(seg)) && !/\b(must|shall|may|will|can|is|are)\b/.test(seg))) break; at += seg.length; } return at; })();
    if (end < 0) end = tail.length;
    let x = tail.slice(0, end), sc = [], y, w, gg; const sub = { guess: [], soft: [] };
    y = condition(x, { ...sub, neg0: false, guess: p.guess, get if() { return sub.if; }, set if(v) { sub.if = v; } }); [y, w, gg] = takeWhen(` at ${y}`.replace(/^ at (?= *(?:at|on|in|during|after|before|between))/, ' '));
    if (w && y.match(/^ at /)) y = y.slice(3);
    const tk = tokens(y), who = vals(tk, 'who').filter(v => v !== 'everyone'), at = vals(tk, 'at');
    if (/licen[cs]ed?/.test(x)) sc.push({ if: [{ k: 'licensed' }] });
    else if (sub.if) sc.push({ if: sub.if });
    else if (/\b(keeps?|owns?|has|have)\b/.test(x) && vals(tk, 'obj').length) sc.push({ if: [{ k: 'owns', obj: vals(tk, 'obj')[0] }] });
    if (w) sc.push({ when: w });
    if (!sc.length || !/\b(if|when|where|owner|keeps?)\b/.test(x)) { if (who.length && !(at.length && /\b(in|at) the\b/.test(x) && !/\band\b/.test(x))) sc.push({ who: who.slice(0, 6) }); if (at.length && !at.every(a => a === 'docks' && who.includes('worker'))) sc.push({ at }); }
    if (who.length && at.length && who.some(v => v === 'household') && at.includes('home')) sc.pop();
    const verbal = tk.some(t => /^(is|are|has|have|was|were|been|they|he|she|it|who|which|his|their|by|from|do|does|did|can|may|no|not|with)$/.test(t.w)); const plain = !tk.some(t => t.unk || t.tags.some(t => t[0] === 'bad' || t[0] === 'act' && t[1] !== 'fish'));
    const left = tk.filter(t => t.unk || t.tags.some(t => t[0] === 'bad'));
    if (!sc.length || /\b(if|when|where|provided)\b/.test(m[0] + x) && !w && !sub.if && !/licen|\b(?:has|have|keeps?|owns?)\b/.test(x)) { p.lostExc++; if (/^\s*(?:,)?\s*unless|if|when/.test(m[0] + x)) sc = []; }
    const core = tokens(y.replace(/^( *at)? *(?:(?:it|they|he|she|you|that|this|these|those)(?: is| are)?|is|are)? *(?:also |already )?/, ' ')); const clausal = core.some(t => /^(is|are|was|were|has|have|with|by|there|they|he|she|do|does|can|may|not)$/.test(t.w));
    if (/unless|\bif\b|\bwhen\b|\bwhere\b/.test(m[0]) && clausal && !sub.if && !sc.some(q => q.if)) { p.lostExc++; sc = sc.filter(q => q.when && !/\b(is|are|was|were|has|have)\b/.test(y)); }
    else if (verbal && !plain && sc.length && !sub.if && !sc.some(q => q.if)) { p.lostExc++; sc = sc.filter(q => q.when && !/\b(is|are|was|were|has|have)\b/.test(y)); }
    p.excLeft = (p.excLeft ?? 0) + left.length; if (left.length || !sc.length) (p.excLost ??= []).push(x.trim());
    const mainAt = vals(tokens(s.slice(0, m.index)), 'at'); if (sc.some(q => q.at && q.at.some(a => mainAt.includes(a)))) { p.lostExc++; sc = sc.filter(q => !q.at?.some(a => mainAt.includes(a))); }
    p.unless.push(...sc);
    s = post ? s.replace(m[0], ' ') : `${s.slice(0, m.index)}${lead ? ' nobody ' : ' '}${tail.slice(end)}`;
  }
  // penalty and informers
  const pen = (re, f) => { if (!p.pen && (m = s.match(re)) && !/\b(nobody|not|no|not simply)(?: \w+)? *$/.test(s.slice(0, m.index)) && !/^\W*(nobody|not|no)\b/.test(m[0])) { p.pen = f(m); if (/^\W*or\b/.test(m[0]) || /\bor(?: else)?(?: \w+)? *$/.test(s.slice(0, m.index))) p.orpen = 1; s = s.replace(m[0], ' <pen> '); } };
  s = s.replace(/\b(?:a|the) night in (?=jail|the stocks|the cells?)/, '1 night in ');
  pen(/\b(?:on pain of|punish\w* (?:by|with)|penalty|(?:be |is |are )?fined?|or (?:else )?pay|or it is|costs? you)[^.;\d]{0,24}?(\d+) coins(?: fine)?/, m => ({ kind: 'fine', n: +m[1] }));
  pen(/\b(\d+) coins (?:fine|penalty)/, m => ({ kind: 'fine', n: +m[1] }));
  pen(/(?:\b(?:for )?(\d+) (?:days?|nights?|weeks?) in )?(?:\bor )?(?:\b(?:shall|will|must|may) )?(?:\b(?:go|goes|going|be|sent|thrown|put|sleep) (?:to |in |into )?)?(?:the )?(?<!no )\b(?:jail\w*|cells?|stocks|locked up|imprisoned)\b(?: for (\d+) (days?|nights?|weeks?))?/, m => ({ kind: 'jail', ...((m[1] ?? m[2]) && { n: +(m[1] ?? m[2]) * (/week/.test(m[0]) ? 7 : 1) }) }));
  pen(/\b(?:(?:shall|will|must) be |is |are |be |gets? )?(?:banish\w*|exiled?|thrown out of (?:the )?town|run out of (?:the )?town|kicked out of (?:the )?town|leave town for good|banned from (?:the )?town)\b/, () => ({ kind: 'banish' }));
  pen(/\b(?:(?:and|or) )?(?:(?:shall|will|must|is|are|be|gets?|have) )*(?:confiscated?|seized?|forfeit\w*|taken away|gets? taken|lose (?:it|them|the \w+)|hands? (?:it|them) over|lost to the town)\b/, () => ({ kind: 'seize' }));
  pen(/\b(?:publicly |public )?(?:shamed?|shaming|pilloried|pillory)\b/, () => ({ kind: 'shame' }));
  pen(/\b(?:(?:or|must|shall|will|have to|has to|and|you) )*(?:work (?:one day |1 day |a day |\d+ days? )?for the (?:town|baker|person|victim|owner|\w+ (?:you|he|they) stole)[^.;,]*|hard labour|community service|sweeps? the streets? for)\b/, m => ({ kind: 'labour', ...(/\b(?:one|1|a) day/.test(m[0]) && { n: 1 }) }));
  if (!p.pen && (m = s.match(/\bor (?:else )?(?:pay|be|get) (?:a )?fined?\b|\b(?:will|shall|must) (?:be )?(?:pay a )?fined?\b|\bor (?:pay|face) (?:a )?(?:fine|penalty)\b/))) { p.pen = { kind: 'fine', n: 2 }; p.guess.push('the size of the fine'); if (/^or/.test(m[0])) p.orpen = 1; s = s.replace(m[0], ' <pen> '); }
  // length of the law
  if ((m = s.match(/\b(?:for|during|over) (?:the )?(?:next )?(\d+|a|one) (week|month)s?\b(?! (?:in|old|of))/)) && !p.pen) { p.weeks = Math.min(52, (+m[1] || 1) * (m[2] === 'month' ? 4 : 1)); s = s.replace(m[0], ' '); }
  else if ((m = s.match(/\bthis week\b/))) { p.weeks = 1; s = s.replace(m[0], ' '); } else if ((m = s.match(/\bthis month\b/))) { p.weeks = 4; s = s.replace(m[0], ' '); }
  s = condition(s, p);
  p.isBan = p.neg0 || /\b(clos|shut|only)/.test(s);
  if (!/\d|\b(?:a|one) (?:loaf|sack|mug|meal|bottle|barrel)/.test(s)) s = s.replace(/\beach (night|evening|morning)\b/, 'every $1');
  let gg; [s, p.when, gg] = takeWhen(s, p.isBan); p.guess.push(...gg);
  // amounts
  const amt = (re, unit) => { s = s.replace(re, (all, n, q) => { if (+n > 999) { p.big = 1; return ' <big> '; } if (unit === 'pct' && +n > 100 || unit === 'hour' && +n > 24) { p.big = 1; return ' <big> '; }
    const a = { n: +n, unit }; if (q && per(q)) a.per = per(q); p.amts.push(a); if (/for (each|every)/.test(all)) p.each = 1;
    return ` <${unit}> ${q && !new RegExp(`^(${PERW}|${UNITW})$`).test(q) ? q : ''} `; }); };
  const P = `(?: ?(?:per|a|an|each|every|for each|for every|in any|in a|in one)(?: \\w+)?? (${PERW}|${UNITW}|rat|fish|dog|cat|boat|\\w+))?`;
  const P2 = `(?: ?(?:per|a|an|each|every|for each|for every) (${PERW}|${UNITW}|rat|dog|cat|boat|cart|ship|house|hat|candle|goat|pig|horse|chicken|animal)\\b)?`;
  amt(new RegExp(String.raw`\b(\d+) coins?${P2}`, 'g'), 'coin');
  if (/<coin> (?:each|apiece)\b/.test(s.replace(/\s+/g, ' ')) && /\b(rat|mice|gull|mouse|dog|pig)/.test(s)) p.each = 1;
  if (/<coin> (?:a|per|an) (?:dead )?(?:rat|gull|mouse|seagull)/.test(s.replace(/\s+/g, ' '))) p.each = 1;
  if (/<coin> (?:for|to|on) (?:each|every|any|whoever)/.test(s.replace(/\s+/g, ' '))) p.each = 1;
  amt(new RegExp(String.raw`\b(\d+) percent${P2}`, 'g'), 'pct');
  amt(new RegExp(String.raw`\b(\d+) hours?(?: work)?${P2}`, 'g'), 'hour');
  amt(/\b(\d+) (?:people|persons|men|guests|customers|others|friends|strangers|folk)\b()/g, 'person');
  if (/\b(groups?|crowds?|gather\w*)\b/.test(s)) amt(/\b(\d+)\b()/g, 'person');
  s = s.replace(/\b\d+ (?:days?|weeks?|months?|years?|inch(?:es)?|feet|foot|paces|steps|yards?|times|miles?|minutes?|bells|generations|o)\b(?: old)?/g, () => { p.odd = (p.odd ?? 0) + 1; return ' <odd> '; });
  s = s.replace(new RegExp(String.raw`\b(\d+)\b(?: (${UNITW})\b)?(?: of (?=[a-z]))?`, 'g'), (all, n, u) => { if (+n > 999) { p.big = 1; return ' <big> '; } p.amts.push({ n: +n, unit: 'item' }); return ` <item> ${/^loa/.test(u ?? '') ? 'bread' : ''} `; });
  s = s.replace(/\s+/g, ' ');
  if (!p.amts.length && /\b(?:a|one|each)\b/.test(s) && (m = s.match(/\b(?:a|one) (loaf|cat|dog|chicken|hen|meal|fish|bread|hat|house|boat|net|bell|candle|lamp|lantern|goat|pig|horse|mug|sack|bag|drink)\b/))) p.one = 1;
  if (/<item>[^<]*<item> maximum/.test(s)) p.amts.reverse();
  p.per = (m = s.match(/\b(?:per|a|an|each|every|in one|in any one|in any|any) (day|night|week|month)\b|\b(daily|nightly|weekly|monthly)\b/)) ? { night: 'day', daily: 'day', nightly: 'day', weekly: 'week', monthly: 'month' }[m[1] ?? m[2]] ?? m[1] : null;
  if (p.when === null && (m = s.match(/\b(?:each|every) (morning|night|evening)\b/))) p.per = 'day';
  for (const a of p.amts) if (!a.per && p.per) { a.per = p.per; break; }
  s = s.replace(/<item> (?:\w+ )?([a-z]+)/g, (all, w) => p.amts.length && tagsOf(w)?.some(t => t[0] === 'who') && !tagsOf(w).some(t => t[0] === 'obj') ? (p.odd = (p.odd ?? 0) + 1, p.amts = p.amts.filter((a, i, A) => a !== A.find(b => b.unit === 'item')), all.replace('<item>', '<odd>')) : all);
  p.s = s; const tk = p.tk = tokens(s);
  // roles
  const MOD = /^(must|shall|may|can|should|will|has|have|need|needs|to|is|are|cannot|gets?|pays?|receives?)$/;
  p.mod = tk.findIndex((t, i) => /^(must|shall|may|can|should|will|cannot)$/.test(t.w) || i > 0 && /^(has|have|need|needs|gets?|pays?|receives?|got|is|are)$/.test(t.w));
  p.who = []; p.obj = []; p.at = []; p.act = []; p.bad = []; p.unk = [];
  const PREP = /^(in|at|on|near|inside|by|into|to|from|onto|around|within|of|outside|the|a|any|and|or|town|<\w+>)$/;
  tk.forEach((t, i) => {
    const v = k => t.tags.filter(x => x[0] === k).map(x => x[1]), prev = tk[i - 1]?.w ?? '', pv2 = tk[i - 2]?.w ?? '';
    let back = i - 1; while (back > i - 4 && back >= 0 && !/^(in|at|on|near|inside|into|from|onto|within|outside|to|and|or|by|for|with|of)$/.test(tk[back].w) && (/^(the|a|an|any|their|his|your|our)$/.test(tk[back].w) || !tk[back].tags.length) && /^[a-z]/.test(tk[back].w)) back--;
    const locative = v('at').length && (/^(in|at|on|near|inside|into|from|onto|within|outside)$/.test(tk[back]?.w ?? '') && !/^(must|may|can|shall|be|is|are|not)$/.test(prev) || /^(in|at|on|near|inside|into|from|onto|within|outside|to)$/.test(prev) || /^(the|their|his|a|any|and|or|your)$/.test(prev) && /^(in|at|on|near|inside|into|from|onto|within|outside|to|or|and|not)$/.test(pv2) || !v('obj').length);
    for (const x of v('who')) if (x !== 'everyone') p.who.push({ v: x, i, pre: prev, pv2 }); else p.anyone = 1;
    if (v('at').length && locative) for (const x of v('at')) p.at.push({ v: x, i, pre: /^(the|their|his|a|any|your)$/.test(prev) ? pv2 : prev });
    if (v('obj').length && !(v('at').length && locative && !v('act').length)) for (const x of v('obj')) p.obj.push({ v: x, i, pre: prev });
    for (const x of v('act')) p.act.push({ v: x, i, pre: prev });
    for (const x of v('bad')) p.bad.push({ v: x, i, w: t.w });
    if (t.unk) p.unk.push({ w: t.w, i });
  });
  // "all fish" is a thing, "to fish" is a deed; one word is not both
  p.act = p.act.filter(a => !(a.v === 'fish' && !/fishing/.test(tk[a.i].w) && !/^(to|may|must|can|shall|not|and|or|nobody|children)$/.test(a.pre) && !p.act.every(b => b.v === 'fish' || b.v === 'own' && b.i === a.i)) &&
    !(a.v === 'drink' && tk[a.i].w === 'drink' && /^(<item>|free|a|the|their|more|strong)$/.test(a.pre)) && !(a.v === 'rent' && 0) && !(a.v === 'open' && /^(open)$/.test(tk[a.i].w) && /^(fire|flame)s?$/.test(tk[a.i + 1]?.w ?? '')) &&
    !(a.v === 'own' && /^(own)$/.test(tk[a.i].w) && /^(their|his|her|your|its|my|there|own)$/.test(a.pre)) && !(/^(have|has)$/.test(tk[a.i].w) && /^(to|not|been|a|<item>|no|<\w+>)$/.test(tk[a.i + 1]?.w ?? '') && /^(to|been)$/.test(tk[a.i + 1]?.w ?? '')));
  if (tk.some((t, i) => /^drinks?$/.test(t.w) && /^(<item>|more|a|free)$/.test(tk[i - 1]?.w ?? '')) && p.act.every(a => a.v === 'own' || a.v === 'drink')) p.act = [{ v: 'drink', i: tk.findIndex(t => /^drinks?$/.test(t.w)), pre: '' }];
  p.act = p.act.filter(a => !(a.v === 'hire' && tk[a.i].w === 'paid' && /^(by|for|to|in)$/.test(tk[a.i + 1]?.w ?? '')));
  p.obj = p.obj.filter(o => !(o.v === 'fish' && p.act.some(a => a.i === o.i && a.v === 'fish') && (/fishing/.test(tk[o.i].w))) && !(o.v === 'ale' && /^drink(s|ing)?$/.test(tk[o.i].w) && (p.obj.some(q => q.v === 'ale' && q.i !== o.i) || /^drink$/.test(tk[o.i].w) && /^(to|may|not|can|must|shall)$/.test(o.pre))));
  if (parent && !p.who.length && (/^\s*(?:and |but |or )?(?:shall|must|may|can|not|they|he|she|them|never|will)\b/.test(raw) || /\b(they|he|she)\b/.test(raw))) { p.who = parent.who.map(w => ({ ...w, i: -1 })); p.inh = 1; }
  if (parent && !p.obj.length && /\b(it|they|them|one)\b/.test(raw)) { p.obj = parent.obj.slice(0, 1).map(o => ({ ...o, i: 99 })); p.inhO = 1; }
  if (/\boff(?: work)?\b/.test(s) && p.when?.days || /\bday off\b|\brest day\b|\bday of rest\b/.test(s)) { p.dayoff = 1; if (!p.act.some(a => a.v === 'work')) p.act.push({ v: 'work', i: 0, pre: '' }); }
  if (/\bsail\b|\bsails\b/.test(s) && !p.obj.length) { p.sea = 1; p.act = p.act.filter(a => a.v !== 'leave'); p.act.push({ v: 'leave', i: Math.max(0, tk.findIndex(t => /^sails?$/.test(t.w))), pre: '' }); }
  if (p.amts.some(a => a.unit === 'person') && p.obj.some(o => o.v === 'house') && !p.at.some(a => a.v === 'home')) { p.at.push({ v: 'home', i: p.obj.find(o => o.v === 'house').i, pre: 'in' }); p.obj = p.obj.filter(o => o.v !== 'house'); }
  if (/(?<!no )(?<!any )\bmore (?!than\b|<|coins?\b)[a-z]+/.test(s) && !p.amts.length && !/\btax/.test(s)) p.bad.push({ v: 'relative', i: 0, w: 'more' });
  p.words = [...new Set(tk.filter(t => /^[a-z]/.test(t.w)).map(t => stem(t.w)))];
  p.cues = cues(p); return p;
}

function cues(p) {
  const s = p.s, t = re => re.test(s), c = [], add = (n, v) => v && c.push(n), U = u => p.amts.some(a => a.unit === u);
  const neg = t(/\b(no|not|nobody|never|none|neither|without)\b/), banw = t(/\b(ban\w*|forbid\w*|illegal|outlaw\w*|unlawful|offence|crime|against the law|stop|abolish\w*|off limits|barred|end)\b/);
  const more = t(/\b(more than|over|above|exceed\w*|larger than|longer than|bigger than|higher than|greater than|beyond|or more)\b/), less = t(/\b(less than|under|below|fewer than|lower than|cheaper than|no fewer)\b/);
  const max = t(/\b(at most|max|maximum|no more|not more|limit\w*|cap|capped|up to|or less|or under|not exceed|only (?:have|buy|own|keep|sell|drink|get|take)? ?<item>|only land <item>)\b/), min = t(/\b(at least|min|minimum|or more|no less|no fewer|not less)\b/);
  const must = t(/\b(must|shall|has to|have to|had to|need to|needs to|should|required|obligatory|mandatory|compulsory|ought|got to)\b/), nmay = t(/\b(must|shall|may|can|should|is|are|do|does|will) (?:\w+ )?not\b/);
  add('neg', neg); add('banw', banw); add('nobody', t(/\bnobody\b/)); add('startno', t(/^[\s,]*(and |but |also )?(no|never|not|do not|stop)\b/)); add('nmay', nmay); add('must', must && !nmay); add('mustneg', must && nmay);
  add('subjno', t(/\bno \w+ (?:\w+ )?(?:may|shall|can|must|is|are|should|will)\b/)); add('max', max || (neg && more && p.amts.length)); add('min', min || (neg && less && p.amts.length)); add('morepos', more && !neg && !banw); add('lesspos', less && !neg && !banw); add('banmore', banw && more);
  add('onlyw', t(/\bonly\b/)); add('onlylead', t(/^[\s,]*only\b/)); add('may', t(/\b(may|can|allowed|permitted)\b/) && !nmay && !neg); add('tax', t(/\b(tax\w*|levy|duty|tariff|toll|fee|surcharge)\b/)); add('lic', t(/\b(licence|licenced)\b/)); add('ration', t(/\bration\w*\b/));
  add('reward', t(/\b(bounty|reward\w*|prize|informers?)\b/)); add('gets', t(/\b(gets?|receives?|is paid|are paid|be paid|earns?|entitled)\b/)); add('give', t(/\b(give|gives|given|hand out|provide\w*|grant)\b/)); add('free', t(/\b(free|no charge|for nothing)\b/));
  add('townpays', t(/\b(the )?(town|treasury|council|purse)\b[^.;]*\b(pays?|gives?|buys?|provides?|give|pay)\b|\bfrom the (town|treasury|purse)\b|\bsubsid\w*/)); add('startpay', t(/^[\s,]*(pay|give|offer)\b/)); add('pays', t(/\b(pays?|owes?|charged?|costs?|contribute)\b/)); add('price', t(/\b(price|prices|cost|costs|charge|charged)\b/));
  add('wage', t(/\b(wages?|salary|salaries|paid(?! (?:for|by))|pay (?:for|shall|must|may|is|should|of)|their pay|pay (?:your|their|his|the) \w+|pay (?:workers|labourers))\b/)); add('rent', t(/\brents?\b/)); add('close', p.act.some(a => a.v === 'close')); add('stay', p.act.some(a => a.v === 'stay')); add('out', t(/\b(outside|out|outdoors|streets?)\b/)); add('quiet', t(/\b(quiet|silence|silent|quietly)\b/));
  add('imper', p.tk.find(t => /^[a-z]/.test(t.w) && t.w !== 'please')?.tags.some(x => x[0] === 'act')); add('coin', U('coin')); add('pct', U('pct')); add('item', U('item')); add('hour', U('hour')); add('person', U('person')); add('noamt', !p.amts.length); add('per', !!p.per); add('each', p.each); add('when', p.when); add('exc', p.unless.length); add('pen', p.pen); add('if', p.if);
  add('dead', t(/\bdead\b/)); add('whoever', t(/\b(anyone|whoever|whosoever|who) (?:who |that )?\w+/)); add('excess', t(/\b(excess|surplus|the rest|extra)\b/)); add('orpen', p.orpen); add('nocurfew', t(/\b(no|not a) curfew\b/)); add('notax', t(/\b(no|not|without|free of|exempt from)( \w+)? (tax\w*|toll|duty|fee)\b/)); add('keptin', t(/\b(kept|keep|stay|stays|remain|locked|shut) (?:\w+ )?(in|inside|indoors|home|at home|in home)\b/)); add('mayexc', p.unless.length && t(/\b(may|can|allowed|permitted|welcome|fine)\b/) && !nmay && !neg); add('forall', t(/^\W*(?:a |free |1 |<item> )*\w+(?: of \w+)? (?:for|to) (?:all|every\w*|each|the|any)\b/)); add('handout', t(/\b(hand out|give out|give away|dish out|share out|distribute)\b/)); add('verbless', !p.act.length && p.mod < 0); add('putout', t(/\bputout\b/)); add('dayoff', p.dayoff); add('fixit', t(/\b(do something|fix the|sort out|deal with|problem|get rid)\b/)); add('nothave', t(/\bnot have to\b|\bno need\b|\bexempt\b/));
  for (const b of new Set(p.bad.map(b => b.v))) add('b_' + b, true);
  return c;
}

// Sentences and coordinated clauses. The first entry is always the whole law.
export function clauses(text) {
  const cut = [], n = normalise(text, cut).slice(0, 700), MODAL = '(?:may|must|shall|can|will|pays?|should|cannot|has to|have to|gets?|is|are)';
  const parts = n.split(new RegExp(String.raw`[.;!?:]+(?!\d)|,? but (?!not)|,? (?:and|nor|or) (?=(?:nobody|no|never|not|then|they|he|she|must|shall|may|the \w+|if|any|all|every|each)\b[^.;]*\b${MODAL}\b|(?:must|shall|may|can|never|not)\b)|, (?=(?:the|a|any|every|no|nobody|they|if)\b[^,.;]*\b${MODAL}\b)`)).map(s => s?.trim()).filter(s => s && /[a-z]{2}/.test(s));
  if (parts.length === 1) { const k = parts[0].match(/^(.{12,}?), ((?:they|it|the \w+|i|we|you|he|she|that|this)(?: \w+)+)$/); if (k && !/\b(if|when|while|whenever|once|unless)\b/.test(k[1].slice(0, 12))) parts.splice(0, 1, k[1], k[2]); }
  return { whole: n.replace(/[.!?;]+\s*$/, ''), parts, cut };
}
export { vals };
