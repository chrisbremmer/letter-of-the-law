// Takes one clause apart: time, money, exceptions, penalties, conditions, and who / what / where / which verb, each marked with where it stood.
import { T, FLAV, UNITRE, UNITSRC, normalise, idioms } from './lex.mjs';

const HR = String.raw`(midnight|noon|dawn|sunrise|dusk|sunset|dark|\d{1,2})(?: ?(?:oclock))?(?: ?(am|pm|in the morning|in the afternoon|in the evening|in the night|at night))?`;
const NAMED = { midnight: 0, noon: 12, dawn: 6, sunrise: 6, dusk: 20, sunset: 20, dark: 20 };
const NOTH = String.raw`(?! ?(?:coins?|percent|people|hours?|weeks?|days?|items?|months?|years?|minutes?|sacks?|loaves|loaf|\w+ (?:per|each)))`;
function hour(w, ap, late) {
  if (w in NAMED) return NAMED[w];
  const n = +w; if (n > 24) return null; if (n === 24) return 0; if (n > 12) return n;
  if (ap === 'am' || ap === 'in the morning') return n % 12;
  if (ap) return ap === 'pm' || ap === 'in the afternoon' ? n % 12 + 12 : n === 12 ? 0 : n < 5 ? n : n + 12;
  return late ? (n === 12 ? 0 : n < 5 ? n : n + 12) : n;
}
const DAYS = { mondays: 'mon', monday: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu', friday: 'fri', saturday: 'sat', sunday: 'sun', weekend: 'weekend', weekday: 'weekday', 'working day': 'weekday', 'market day': 'market_day', 'festival(?: day| night)?': 'festival', 'feast day': 'festival', 'fair day': 'festival', 'holy day': 'holy_day', sabbath: 'sun' };
const SEAS = { january: 'winter', february: 'winter', december: 'winter', march: 'spring', april: 'spring', june: 'summer', july: 'summer', august: 'summer', september: 'autumn', october: 'autumn', november: 'autumn', harvest: 'autumn', fall: 'autumn' };
export function takeWhen(s, closing) {
  const w = {}; let guess = false, kind = null;
  const cut = (re, f) => { s = s.replace(re, (...m) => f(...m) === false ? m[0] : ' WHEN '); };
  const set = (a, b, g, k) => { if (a == null || b == null || a === b || w.hours) return false; w.hours = [a, b]; guess ||= !!g; kind = k; };
  cut(new RegExp(String.raw`\b(?:at|by|after) ${HR}\b(?: WHEN)?(?: \w+)?,? (?:and|or|nor) (?:\w+ ){0,3}?(?:re ?)?open\w* (?:again )?(?:at|before|until|till) ${HR}`), (m, a, p, b, q) => /clos|shut/.test(s) && !/\bclos\w*\b.*\bopen\b.*\bclos/.test(s) && set(hour(a, p, true), hour(b, q), 0, 'pair'));
  cut(new RegExp(String.raw`(\bopen\w*) (?:at|from|after) ${HR}\b,? (?:and )?(?:must |shall |to )?(?:clos\w*|shut\w*) (?:at|by|before) ${HR}`), (m, o, a, p, b, q) => { const x = hour(a, p), y = hour(b, q, true); closing = 'pair'; return set(y, x, 0, 'pair'); });
  cut(new RegExp(String.raw`\b(?:between|from)?(?: the hours of)? ?\b${HR} ?(?:and|to|until|till|through|=) ?${HR}\b${NOTH}`), (all, a, p, b, q) => {
    if (/\d/.test(a) && /\d/.test(b) && !p && !q && !/between|from|oclock|until|till/.test(all)) return false;
    let x = hour(a, p ?? (q && /\d/.test(b) && +a < +b ? q : p)), y = hour(b, q ?? (p && /night|evening/.test(p) ? 'am' : q)); if (/\d/.test(b) && !q && y <= x && y < 12 && x < 12) y += 12; else if (/\d/.test(a) && !p && !q && x < 6 && y < 13) { x += 12; if (y < 12) y += 12; } return set(x, y % 24, 0, 'span'); });
  cut(new RegExp(String.raw`\b(?:(?:only|just) )?(?:any ?time )?(?:after|past|from|since)(?: the hour of)? ${HR}\b${NOTH}`), (m, a, p) => { const h = hour(a, p, !/from/.test(m)); return set(h, h >= 0 && h < 5 ? 6 : h < 17 && h > 4 ? 20 : 6, 1, 'after'); });
  cut(new RegExp(String.raw`\b(?:before|until|till|earlier than)(?: the)? ${HR}\b${NOTH}`), (m, a, p) => { const h = hour(a, p, false); if (/\breturn\b|\bback\b|\bhome\b/.test(s)) { const q = hour(a, p, true); return set(q, 6, 1, 'after'); } return h === 0 ? set(6, 0, 1, 'before') : set(0, h, 1, 'before'); });
  cut(new RegExp(String.raw`\b(?:by|at|for)(?: the)? ${HR}\b${NOTH}`), (m, a, p) => { if (/^for/.test(m)) return false; const h = hour(a, p, closing !== 'open'); if (/^ ?at/.test(m) && /noon|dawn|sunrise/.test(a)) return closing === 'open' ? set(h, 20, 1, 'after') : closing ? set(h, 6, 1, 'after') : set(h === 6 ? 5 : h, h === 6 ? 7 : h + 1, 1, 'at'); return set(h, h < 5 || h > 11 ? 6 : 20, 1, 'after'); });
  cut(/\b(?:at|during the|during|in the|by|all the|all|every|each|through the|throughout the|over)? ?(?<!\b(?:a|per|1|one) )\b(?:nights?|nighttime|night time)\b(?! in| watch| before)/, m => /per|a night/.test(m) ? false : set(20, 6, 1, 'night'));
  cut(/\b(?:once|after|when|as soon as) the curfew(?: bell)?(?: has| is)?(?: rung| rings?| sounds?| sounded)?\b/, () => set(20, 6, 1, 'night'));
  cut(/\b(?:after|in the|at) (?:curfew|bedtime|lights out)\b|\bbedtime\b|\bbefore (?:you |they |we )?(?:go )?(?:to )?sleep\b/, () => set(20, 6, 1, 'night'));
  cut(/\b(?:in|during|for|every|each|by)? ?(?:the )?(?<!\b(?:a|per|1|one) )\b(mornings?|afternoons?|evenings?|day ?time|day ?light|middle of the day)\b/, (m, a) => { const [x, y] = { m: [6, 12], a: [12, 18], e: [18, 22], d: [6, 20] }[a[0] === 'm' && a[1] === 'i' ? 'x' : a[0]] ?? [12, 13]; return set(x, y, 1, 'span'); });
  cut(/\bat (?:closing time|the end of the day|days end)\b/, () => set(18, 20, 1, 'span'));
  for (const k in DAYS) for (let i = 0; i < 2; i++) cut(new RegExp(String.raw`(?:, |\band |\bor )?\b(?:on |at |during |over |every |each )?(?:the |a |any |all )?\b${k}s?\b(?! purse)`), () => { if ((w.days ??= []).includes(DAYS[k])) return; w.days.push(DAYS[k]); });
  if (w.days?.length === 7) delete w.days;
  cut(/\b(?:in|during|over|before|until|at)? ?(?:the |a )?(?:coming of )?\b(spring|summer|autumn|fall|winter|january|february|december|march|april|june|july|august|september|october|november|harvest)\b(?: time| months?)?/, (m, a) => { if (/before|until/.test(m)) return false; w.season = SEAS[a] ?? a; });
  cut(/\b(?:in|during|when there is|when it|when it is|if it|if it is|while it|when is|whenever it|when the|when)? ?(?:the |a |strong |heavy |bad |is )*\b(rain|rains|raining|rainy|storms?|stormy|gales?|winds?|windy|fog|foggy|snow|snowing|snowy|snows|heat ?wave|hot)\b(?: comes| weather)?/, (m, a) => { if (/before/.test(s.slice(0, s.indexOf(m)).slice(-9))) return false; if (!/\b(?:in|during|when|if|while|whenever)\b/.test(m)) return false; w.weather = /^(rain)/.test(a) ? 'rain' : /^fog/.test(a) ? 'fog' : /^snow/.test(a) ? 'snow' : /^h/.test(a) ? 'heat' : 'storm'; });
  return [s, Object.keys(w).length ? w : null, guess, kind];
}

const tagsOf = w => T[w] ?? [];
const has = (s, re) => re.test(s);
const words = s => s.match(/[A-Za-z_]+/g) ?? [];
const pick = (s, type) => { const o = []; for (const w of words(s)) for (const [t, v] of tagsOf(w)) if (t === type && !o.includes(v)) o.push(v); return o; };
const PERS = '(day|night|evening|week|month|year|person|head|household|family|sale|loaf|sack|barrel|mug|bottle|item|piece|one|customer)';
const perOf = x => ({ night: 'day', evening: 'day', head: 'person', customer: 'person', household: null, family: null })[x] !== undefined ? ({ night: 'day', evening: 'day', head: 'person', customer: 'person' })[x] ?? null : /^(day|week|month|year|person|sale)$/.test(x) ? x : 'item';
const CMP = String.raw`(?:(no|not|nor|never|nobody|forbidden)\b[\w ,]*?)?\b(more than|over|above|exceed(?:s|ing)?|beyond|at most|a maximum of|maximum(?: of)?|max|up to|no higher than|only|under|below|less than|fewer than|lower than|cheaper than|at least|a minimum of|minimum(?: of)?|min)\b`;

// Exceptions, turned into scopes.
function scopes(x, p) {
  let [r, w] = takeWhen(` ${x} `); const out = [], who = pick(r, 'who').filter(v => v !== 'everyone'), at = pick(r, 'at').filter(v => v !== 'town'), m = r.match(/\b(?:has|have|own|owns|with|without|keeps?) (?:a |an |his |their )?(\w+)/);
  { const left = words(r).filter(q => !/^[A-Z]/.test(q) && (!FLAV.has(q) && !T[q]?.some(t => t[0] === 'who' || t[0] === 'at' || t[0] === 'obj' || t[0] === 'cue') && !/^(licence|permission|leave|permit|warrant|consent|written|accompanied|starving|excepted)$/.test(q))); if (left.length || / (?:if|when|because|his|their|her|own|whose|where) /.test(` ${r} `) && who.length + at.length > 0) p.excl = 1; }
  if (/\b(licence|permission|leave|permit|warrant|consent|written|ask|asks|asking|granted|approval)\b/.test(r)) return [{ if: [{ k: 'licensed' }] }];
  if (w) { if (who.length && /\bWHEN\b/.test(r)) out.push({ who, when: w }); else out.push({ when: w }); }
  if (/\b(starv\w*|famine|hungry)\b/.test(x) && /\b(town|be|are|is)\b/.test(x)) return [{ if: [{ k: 'stock', obj: 'food', op: 'lt', n: 5 }] }];
  if (/\b(accompanied|with (?:a|an|their|his) (?:parent|adult|guard))\b/.test(x)) { p.guess.push('the exception'); p.drop.push(x.trim()); p.excsoft = 1; return ['soft']; }
  if (who.length && !(w && out[0].who)) out.push({ who });
  if (at.length && (!out.length || out[0].who && /\band the\b/.test(r) && !w)) out.push({ at });
  if (!out.length && m) { const o = pick(m[1], 'obj')[0]; if (o) out.push({ if: [{ k: 'owns', obj: o }] }); }
  if (/\b(if|already|because)\b/.test(r) && !out.length) p.exc = 1;
  return out;
}

export function parseClause(raw, ctx = {}) {
  let s = ` ${raw} `, m; const p = { raw, unless: [], amts: [], guess: [], drop: [], rel: 0, cond: 0 };
  const cutText = (re) => { if (m = s.match(re)) { p.drop.push(m[0].trim()); s = s.replace(m[0], ' '); } };
  cutText(/,? ?\b(?:because|so that|lest|for the sake of|in order that|since it|as it is|so the|so they|for (?:it is|they are|there is|a \w+ \w+ is)|that (?:the people|all|they|we) may)\b.*$/);
  cutText(/,? ?\b(?:and )?(?:no exceptions?|not even for|even if|even on|whether|and i mean|i mean|that is it|forever|and no haggling|no questions|no matter|not just|just do it|regardless|the proceeds|proceeds|as measured)\b.*$/);
  cutText(/\b(?:for so long as|as long as|so long as|provided that|provided always|subject to)\b.*$/); if (p.drop.at(-1)?.match(/^(?:for so long|as long|so long|provided|subject)/)) { p.cond++; }
  cutText(/,? ?\b(?:the )?\w+(?: and \w+)? (?:included|too|as well)\b ?$/); cutText(/, ?there (?:is|are) .*$/); cutText(/,? ?before (?:they|you|he|she|anyone|we|the \w+) (?:go|goes|leaves?|comes?|gets?)\b(?! (?:to )?(?:sleep|bed)).*$/); cutText(/, ?for (?:a|an|the|it|they|he|we|there|i)\b.*\b(?:is|are|was|has|love|loves)\b.*$/);
  cutText(/,? and (?:it|the money|that|this|the rest) (?:goes|is for|is to|will|shall|must|pays for)\b.*$/); if (/\bDUTY\b/.test(s)) { if (ctx.when) p.duty = ctx.when; s = s.replace(/\bDUTY\b/, ' '); }
  if (m = s.match(/\buntil (?!WHEN|the shortage|there|we|midnight|noon|dawn|dusk|sun|dark|\d|evening|morning|lunch|next)[^,.;]*\b(?:is|are|has|have|says?|come|comes|remains?)\b[^,.;]*/)) { p.cond += 0.5; p.drop.push(m[0].trim()); s = s.replace(m[0], ' '); }
  s = s.replace(/^(.*)\b(?:may|can|allowed|permitted)\b(.*?),? but (?:not|never)\b/, '$1 forbidden $2');
  if (m = s.match(/^(.*?)[,.]? ?\b((?:the )?\w+(?: boats?)?) (?:is|are) (?:exempt|excluded|excused|spared)\b(.*)$/)) { const sc = scopes(m[2], p); if (sc.length) { p.unless.push(...sc.filter(x => x !== 'soft')); if (/[a-z]{3}/.test(m[3])) p.excl = 1; s = ` ${m[1]} `; } }
  // exceptions
  if (m = s.match(/^(.*?),? ?((?:the |on )?\w+(?: (?:and|returning|from|a|at|who|night|sea|\w+)){0,6}?) excepted\b(.*)$/)) { const sc = scopes(m[2], p); if (sc.length) { p.unless.push(...sc.filter(x => x !== 'soft')); s = `${m[1]} ${m[3]}`; } }
  const EXC = /(?:,? ?\b(?:and|but) )?,? ?\b(?:except(?:ing|ion of)?(?: for| that| if| on| in| to| at| when)?|unless|excluding|other than|apart from|but not|save(?= for| the| in| on| where| when| with)|bar(?=(?: the)? \w+s$)|only not)\b ?/;
  if (m = s.match(/^(.*?),? ?\b(?:this |it |that )?(?:does|do|shall|will) not (?:apply|count|hold|include)(?: to| at| on| in| for| during)? (.*)$/)) { const sc = scopes(m[2], p); if (sc.length) { p.unless.push(...sc.filter(x => x !== 'soft')); s = ` ${m[1]} `; } }
  if (m = s.match(/\bwithout (?:an? |his |their )?(?:lit )?(\w+)((?:,? (?:and |or )?an? \w+)*)/)) { const ob = pick(m[0], 'obj').filter(o => o !== 'coin'); if (ob.length && /\b(no|not|nobody|forbidden|never)\b/.test(s.slice(0, m.index))) { p.unless.push({ if: ob.slice(0, 3).map(o => ({ k: 'owns', obj: o })) }); s = s.replace(m[0], ' '); } }
  if (m = s.match(EXC)) {
    const tail = s.slice(m.index + m[0].length); let end = tail.search(/[,;:](?!\d)(?! ?(?:and |or )?(?:the |except (?:the |for )?)?\w+ ?(?:,|$|and|or|except))/); if (end < 0) end = tail.length;
    const txt = tail.slice(0, end), un = s.slice(0, m.index).trim() ? 0 : 1, sc = scopes(txt, p);
    if (sc.length) p.unless.push(...sc.filter(x => x !== 'soft')); else { p.exc = 1; p.guess.push('the exception'); p.drop.push(txt.trim()); }
    s = `${s.slice(0, m.index)} ${tail.slice(end)} `; if (un) s = s.replace(/^[ ,]+/, ' ');
  }
  if (m = s.match(/^(.*\b(?:with|has|have|need|needs|without)) (?:a |an |my |the |his |any |our |written |prior |express |owners? )*(licence|permission|permit|leave|consent|warrant|approval)\b/)) { p.lic = 1; s = s.replace(/\b(?:with|without|need|needs|has|have)? (?:a |an |my |the |his |any |our |written |prior |express )*(?:licence|permission|permit|leave|consent|warrant|approval)\b(?: from \w+ ?\w*)?/, ' LIC '); }
  else if (/\blicence\b/.test(s)) { p.lic = 1; }
  // penalty
  const pen = (re, f) => { if (!p.pen && (m = s.match(re))) { const x = f(m); if (x) { p.pen = x; s = s.replace(m[0], ' PEN '); } } };
  pen(/\b(?:on pain of |punish\w* (?:by|with) |penalty(?: is| of)? |(?:is |be |are |get )?fine(?:d)? ?(?:is |of |them )?|(?:or|must|shall|will) (?:else )?pay (?:a |the )?fine (?:of )?|or (?:else )?(?:must )?(?:you |they |he )?(?:pay|owe|lose|give)s? (?:me |us |the town )?|costs? you )(\d+) coins?(?: fine)?/, m => ({ kind: 'fine', n: +m[1] }));
  pen(/\b(\d+) coins? (?:fine|penalty)\b/, m => ({ kind: 'fine', n: +m[1] }));
  pen(/\b(?:or (?:else )?|, |shall |will |must |and |to |be |go to |goes to |spends? )*(?:(?:the |a |1 )?(?:night|WHEN) in (?:the )?(?:courthouse )?jail|(?:(\d+) (?:days?|nights?) in )?(?:the )?(?:courthouse )?\b(?:jail|locked up|lock up)(?: for (\d+) (days?|nights?|weeks?))?)\b/, m => ({ kind: 'jail', ...((m[1] ?? m[2]) && { n: +(m[1] ?? m[2]) * (/week/.test(m[3]) ? 7 : 1) }) }));
  pen(/\b(?:or |shall be |will be |be |gets? |must )*(?:banished|banish|banishment|exiled?|(?:thrown|run|kicked|driven) out of town|banned from (?:the )?town)\b(?: from out of town| out of town| from the town)?/, m => /banish|exile|banned|thrown|run|kicked|driven/.test(m[0]) && ({ kind: 'banish' }));
  pen(/\b(?:or |, |on pain of |shall |will |must |be |gets? |lose |loses |forfeit |have |has )*(?:confiscated?|seized?|forfeit(?:ure|ed|s)?|taken away|taken from (?:him|them|you)|gets? taken|(?:lose|loses) (?:it|them|the \w+|his \w+|their \w+|your \w+)|hand over (?:whatever|it|all|the))\b(?: (?:it|them|to the (?:town|granary|public granary|poor)))?/, () => ({ kind: 'seize' }));
  pen(/\b(?:or |be |shall be |publicly |in )*(?:shamed|shame|the stocks|pillory|pilloried)\b/, () => ({ kind: 'shame' }));
  pen(/\b(?:or |shall |will |must |has to |and |then )*(?:hard labour|labour for the town|work (?:for|4) (?:the )?(?:town|person|victim|nothing|it off)|scrub (?:the|that) (?:street|floor)|sweep the streets? for|clean (?:the )?streets for|clean it up)\b.*$/, () => ({ kind: 'labour' }));
  if (!p.pen && (m = s.match(/\b(?:or|and) (?:pay|face|get|gets|be) (?:a )?fine\w*\b|\b(?:shall|will|must) be fined?\b/))) { p.pen = { kind: 'fine', n: 5 }; p.guess.push('the size of the fine'); s = s.replace(m[0], ' PEN '); }
  // duration
  if (m = s.match(/\b(?:for|during|over)(?: the)?(?: next)? (\d+|a|one) (week|month)s?\b(?! (?:in|old|of))/)) { p.weeks = Math.min(52, (+m[1] || 1) * (m[2] === 'month' ? 4 : 1)); s = s.replace(m[0], ' '); }
  else if (m = s.match(/\b(?:until next week|this week|for the week)\b/)) { p.weeks = 1; s = s.replace(m[0], ' '); } else if (m = s.match(/\bthis month\b/)) { p.weeks = 4; s = s.replace(m[0], ' '); }
  // conditions
  const cond = c => { (p.if ??= []).push(c); return ' IFC '; };
  const op = x => /over|above|more|exceed|higher|at least|beyond/.test(x) ? (/at least/.test(x) ? 'gte' : 'gt') : 'lt';
  s = s.replace(/\b(?:while|when|if|whenever|until|till|once)\b([^,.;]*?)\b(under|below|less than|fewer than|over|above|more than|lower than|higher than|at least|exceeds?)\b (\d+)( coins?)?(?: (?:a|per|each) \w+)?(?: (?:sacks?|barrels?|loaves|of|in|the|§|granary|stock|store|grain|flour|bread|fish))*/, (all, a, c, n, coin) => {
    if (/^(until|till|once)/.test(all.trim()) || +n > 999) { p.cond++; return ' '; }
    const o = pick(all, 'obj').filter(x => x !== 'coin'), price = coin || /\b(price|cost|costs)\b/.test(a);
    if (price && /\b(price|cost|costs|sell|sold)\b/.test(a)) return cond({ k: 'price', op: op(c), n: +n });
    if (/\b(granary|town|stock|stocks|store|there (?:is|are)|supply|we|left)\b/.test(a) || o.length && !pick(a, 'who').length && !/\b(own|have|has|he|she|they|you)\b/.test(a)) return cond({ k: 'stock', obj: o[0] ?? 'grain', op: op(c), n: +n });
    if (o.length) return cond({ k: 'owns', obj: o[0], op: op(c), n: +n }); if (coin) return cond({ k: 'wealth', op: op(c), n: +n }); return all; });
  s = s.replace(/\b(?:while|when|if|whenever|as|until|till|because)\b[^,.;]*?\b(?:shortage(?: of (\w+))?|runs? (?:low|short|out)|(?:is|are|gets?) (?:low|short|scarce|finish|finished|gone|empty)|half empty|less than half full|not enough|half full|(?:is|are) enough|we have enough|be starving|is over|ends?|ended)\b[^,.;]*/, all => {
    const o = pick(all, 'obj')[0] ?? (/granary/.test(all) ? 'grain' : /starving/.test(all) ? 'food' : 'bread'), n = /half/.test(all) ? 50 : /finish|gone|empty|runs? out/.test(all) && !/half/.test(all) ? 1 : 10;
    if (/because/.test(all)) return ' '; p.guess.push('how scarce counts as scarce'); p.softif = /until|till/.test(all) ? 1 : 0; if (p.softif) { p.guess[p.guess.length - 1] = 'when this ends'; return ' '; } return cond({ k: 'stock', obj: o, op: 'lt', n }); });
  s = s.replace(/\b(?:(who|that|which|aged|if they are|if he is|if|for|of)? ?(?:is |are |be |the )?)?(?:aged? )?(?:of )?(?:under|below|younger than|less than|fewer than|over|older than|more than|above)(?: the age of)? (\d+)s?( summers| winters| years old| years| days old| days)?(?: of age)?\b(?! ?(?:coins?|percent|people|hours?|weeks?|oclock|sacks?|loaves|items|§|\w+ (?:per|a|each)))/, (all, a, n, u) => {
    if (!u && !/\b(under|over|below|age|aged|older|younger)\b/.test(all)) return all; if (/days/.test(all) && !/days old/.test(all) && !/=/.test(s)) return all; const f = pick(s, 'obj'); if (!u && f.length && !pick(s, 'who').length && !/age/.test(all) && !/nobody|anyone/.test(s)) return all;
    return cond({ k: 'age', op: /under|below|younger|less|fewer/.test(all) ? 'lt' : 'gt', n: +n }); });
  s = s.replace(/\b(\d+) (?:years old )?and under\b/, (_, n) => cond({ k: 'age', op: 'lte', n: +n }));
  s = s.replace(/\bold (fish|bread|meat)\b(.*?)(?:=|more than|over) ?(?:more than )?(\d+) days?/, (_, f, b, n) => `${f} ${b} ${cond({ k: 'age', op: 'gt', n: +n })}`);
  s = s.replace(/\b(?:(who|whoever|anyone|people|persons?|residents?|everyone|those|someone|merchants?|landlords?|if|with|any \w+)\b(?: (?:who|which|that|with|you|they|he|someone|anyone|is|are))*) (?:has|have|having|own|owns|got|have got|possess|hold|holds|holding|with|keep|keeps)? ?(?:(more than|over|at least|less than|under|fewer than|above) )?(?:(\d+) )?(?:§ |or more |sacks? of |loaves of )?(coins?|\w+)(?= (?:to spare|must|shall|should|can|may|pays?|owes?|gives?|and|you)\b|,| to spare)/, (all, a, c, n, o) => {
    const ob = pick(o, 'obj')[0]; if (!ob || !/\b(has|have|own|owns|with|got|holding|holds?|possess|keeps?)\b/.test(all)) return all; const w = pick(a, 'who').filter(x => x !== 'everyone')[0];
    const keep = /merchant|landlord|any /.test(a) ? a.replace(/any /, '') : ''; if (n === undefined && c) return all;
    if (ob === 'coin') return n ? keep + cond({ k: 'wealth', op: c ? op(c) : 'gte', n: +n }) : all;
    return keep + cond({ k: 'owns', obj: ob, ...(n !== undefined && { op: c ? op(c) : 'gte', n: +n }), ...(/to spare/.test(s) && n === undefined && { op: 'gt', n: 1 }) }); });
  if (has(s, /\b(if|unless|where|until|after|as soon as|once|whenever|when)\b/)) p.cond++;
  // time
  if (p.duty && !p.when) p.when = p.duty;
  const closing = has(s, /\b(clos\w*|shut\w*|quiet|silence|sleep|light|outside|noise|curfew)\b/) ? 'close' : has(s, /\bopens?\b/) ? 'open' : null; p.closing = has(s, /\b(clos\w*|shut\w*)\b/);
  let g; const s0 = s; [s, p.when, g, p.wk] = takeWhen(s, closing); if (!p.when && p.duty) p.when = p.duty; if (g) p.guess.push('the exact hours');
  p.only = has(s, /\b(only|solely)\b/) && !/\bonly (?:\d|AMT|have|buy|own|sell)/.test(s.replace(/\bonly be sold\b/, 'only besold'));
  // amounts
  const amt = (re, unit) => { s = s.replace(re, (...a) => { const all = a[0], n = +a[1], per = a[2], off = a.at(-2); if (n > 999) { p.big = 1; return ' BIG '; }
    const before = s.slice(0, off), c = before.match(/\b(more than|over|above|exceed(?:s|ing)?|beyond|at most|maximum(?: of)?|max|up to|higher than|only|just|under|below|less than|fewer than|lower than|cheaper than|at least|minimum(?: of)?|min|within|to|than)\b(?: (?:a|of|the))?(?: price of| rate of)? ?$/)?.[1];
    p.amts.push({ n, unit, ...(per && perOf(per) && { per: perOf(per) }), cmp: c, pos: off }); return ` AMT${unit === 'pct' ? 'P' : unit === 'coin' ? 'C' : unit === 'hour' ? 'H' : unit === 'person' ? 'N' : 'I'} `; }); };
  const PER = `(?: ?(?:for |in )?(?:per|a|an|1|one|each|every) (?:single )?${PERS}\\b)?`;
  amt(new RegExp(String.raw`\b(\d+) coins?(?: fee| duty| tax)?${PER}`, 'g'), 'coin'); amt(new RegExp(String.raw`\b(\d+) percent${PER}`, 'g'), 'pct');
  amt(new RegExp(String.raw`\b(\d+) hours?${PER}`, 'g'), 'hour'); amt(/\b(\d+) (?:people|persons|men|guests|customers)()\b/g, 'person');
  s = s.replace(/\bone (?=§)/g, '1 ');
  s = s.replace(new RegExp(String.raw`\b(\d+) (?!WHEN|days?|weeks?|months?|years?|minutes?|times?|consecutive|inches|IFC|days)((?:${UNITSRC})\b(?: of)?)? ?((?!(?:a|an|per|each|every|for|in|until|till|and|or|if|while|must|at|on|to)\b)[a-zA-Z§]\w*)?${PER}`, 'g'), (all, n, u, o, per, off) => {
    if (+n > 999) { p.big = 1; return ' BIG '; } const c = s.slice(0, off).match(/\b(more than|over|above|exceed\w*|at most|maximum(?: of)?|max|up to|only|under|below|less than|fewer than|at least|minimum(?: of)?|min)\b(?: of| the)? ?$/)?.[1];
    if (!u && !(o && T[o]?.some(x => x[0] === 'obj')) && !c && per === undefined) { p.num = 1; return all; }
    p.amts.push({ n: +n, unit: 'item', ...(per && perOf(per) && perOf(per) !== 'item' && { per: perOf(per) }), cmp: c, pos: off }); return ` AMTI ${UNITRE.test(u?.split(' ')[0] ?? '') && /loa/.test(u) ? 'bread' : u && /pint|mug|tankard|keg/.test(u) && !o ? 'ale' : ''} ${o ?? ''} `; });
  if (m = s.match(new RegExp(String.raw`\b(\d+) (?:per|each|a) ${PERS}`))) { p.amts.push({ n: +m[1], unit: 'item', per: perOf(m[2]) ?? undefined, pos: m.index }); if (!p.amts.at(-1).per) delete p.amts.at(-1).per; s = s.replace(m[0], ' AMTI '); }
  if (/\b(\d+)\b/.test(s) && !/AMT/.test(s) && /\b(price|cost|costs|sell|sold|charge|rent|wages|pays?|owes?|than|max|maximum|most)\b[^.]{0,20}\b(\d+)\s*$/.test(s.trim())) { const n = +RegExp.$2; if (n < 1000) { p.amts.push({ n, unit: 'coin', pos: 0, bare: 1 }); s = s.replace(/\b\d+\s*$/, ' AMTC '); } }
  const perm = s.match(/\b(?:per|a|each|every|in 1|in one|in a|1) (day|week|month|year|WHEN)\b|\b(daily|weekly|monthly|yearly)\b/) ?? (/\b(?:each|every) (?:morning|day|night|evening)\b/.test(s0) ? [0, 'day'] : null);
  if (perm) { const v = perm[1] === 'WHEN' ? 'day' : perm[1] ?? { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[perm[2]]; p.every = v; for (const a of p.amts) if (!a.per) { a.per = v; a.perg = 1; } }
  if (/\b(per|each|every) (household|family|house|home)\b/.test(s)) p.perhouse = 1;
  if (/\b(per person|each person|per head|each)\b/.test(s)) p.pereach = 1;
  s = s.replace(/ +/g, ' ');
  if (m = s.match(/AMTI  ?([a-z]+)/)) { const q = m[1]; if (!T[q]?.some(t => t[0] === 'obj') && !FLAV.has(q) && !UNITRE.test(q)) p.amtunk = 1; }
  if (/\bfix (?:the |all )?(?:rent|rents|price|prices|wages?|town|economy)\b/.test(s) && !/AMT/.test(s)) p.rel = 1;
  // relative amounts and prices nobody wrote down
  if (has(s, /\b(double|triple|twice|raise|rise|increase|reduce|lower|cheaper|expensive|dearer|higher|go up|goes up|put up|went up|same|equal|half as|freeze|frozen|anymore|than usual|than (?:the|they|he|it|you|what|a|his|their)|further|again|above cost|over cost|below cost)\b/) || /\bput\b.*\bup\b/.test(s)) p.rel = 1;
  // tokens
  const tk = [], ws = s.match(/[A-Za-z_]+|[,.:;!?]/g) ?? [];
  ws.forEach((w, i) => { const t = { w, i, tags: tagsOf(w) }; tk.push(t); }); p.tk = tk;
  const W = i => tk[i]?.w ?? '';
  const det = i => /^(the|a|an|any|all|his|her|their|your|my|our|some|more|every|each|own|good|open|big|no|of|new|old|fresh|empty)$/.test(W(i)) || /^AMT/.test(W(i)), aux = i => /^(to|must|may|can|not|shall|should|will|forbidden|nobody|and|or|never|anyone|who|do|please|people|you|they|exempt|be|are|is|allowed)$/.test(W(i)) || tk[i]?.tags.some(t => t[0] === 'who');
  p.who = []; p.obj = []; p.at = []; p.acts = []; p.cue = {}; p.odd = []; p.unk = []; p.oddk = {};
  const add = (l, v, i, x) => { if (!l.some(y => y.v === v)) l.push({ v, i, ...x }); };
  const isObjVerb = { fish: 1, light: 1, open: 1, work: 1, rent: 1, clean: 1, feed: 1, own: 1, drink: 1, fight: 1, fire: 1, make: 1, shop: 1, sleep: 1, noise: 1 };
  tk.forEach((t, i) => {
    const w = t.w; if (/^[A-Z,.:;!?]/.test(w)) return; let used = false;
    for (const [type, v] of t.tags) {
      if (type === 'who') { if (v === 'everyone' && /^(people|person|persons|residents?|citizens?)$/.test(w) && /^(poor|rich|hungry|foreign|old|unemployed|of|other)$/.test(W(i - 1))) { used = true; continue; }
        const b1 = W(i - 1), b2 = W(i - 2), prep = /^(to|for|from|by|of|with|at)$/.test(b1) ? b1 : /^(the|a|any|every|his|their|your|all|other)$/.test(b1) && /^(to|for|from|by|of|with)$/.test(b2) ? b2 : ''; add(p.who, v, i, { prep, pl: w }); used = true; }
      else if (type === 'obj') { if (v === 'house' && /^(every|each)$/.test(W(i - 1)) && /^(must|shall|should|needs?|gets?|keeps?|has|have|will|may|can|pays?|AMTI)$/.test(W(i + 1))) { add(p.who, 'household', i, { prep: '' }); used = true; continue; } if (v === 'coin' && w === 'coins' && W(i - 1) === 'AMTC') { used = true; continue; } if (v === 'house' && /^(in|at|near|of|inside)$/.test(det(i - 1) ? W(i - 2) : W(i - 1)) && !/sold|sell/.test(s)) add(p.at, 'home', i, { soft: 1 }); add(p.obj, v, i); used = true; }
      else if (type === 'at') { const b = det(i - 1) || W(i - 1) === 'WHEN' ? W(i - 2) : W(i - 1); if (v === 'home' && /^(each|every)$/.test(W(i - 1))) { add(p.who, 'household', i, { prep: '' }); used = true; continue; } if (v === 'home' && /^(own|a|AMTI)$/.test(W(i - 1)) && !/^(in|at|near)$/.test(b)) { add(p.obj, 'house', i); used = true; continue; }
        if (/^(court|school|courthouse|town)$/.test(w) && /^(to|from|by|out)$/.test(b) && w !== 'school') { used = true; if (v === 'town') continue; add(p.at, v, i, { b, soft: 1 }); continue; } add(p.at, v, i, { b }); used = true; }
      else if (type === 'act') { used = true;
        const noun = det(i - 1) && !aux(i + 1) && !/^(may|shall|must|can)$/.test(W(i - 1));
        if (w === 'dead' || w === 'catch' && noun) continue; if (/^(cost|costs|price|prices|priced|charge)$/.test(w)) { add(p.acts, v, i, { price: 1 }); continue; } if (/^(light|open|clean)$/.test(w) && noun) { if (w !== 'clean') add(p.acts, v, i, { noun: 1 }); continue; } if (/^(works?|labour|fishing|own|use|uses|using|hands?|share|make|making|makes|has|have|kept|keep|keeps|held|hold)$/.test(w)) { if (w === 'own' && /^(his|her|their|your|my|our|there|its|the)$/.test(W(i - 1))) continue; if (w === 'hand') continue; add(p.acts, v, i, { weak: /^(make|making|makes|use|uses|has|have|share|hold|held|kept|keep|keeps)$/.test(w) }); continue; }
        add(p.acts, v, i, { noun: noun || undefined }); }
      else if (type === 'cue') { if (w === 'no' || true) (p.cue[v] ??= []).push(i); used = true; }
      else if (type === 'odd') { if (!p.odd.includes(w) && !(v === 'nature' && /^(rain|sun|time|heart|will)$/.test(w) && 0)) { p.odd.push(w); p.oddk[v] = (p.oddk[v] ?? 0) + 1; } used = true; }
    }
    if (w === 'outside') { p.outside = 1; used = true; } if (w === 'exempt') { p.exempt = 1; used = true; } if (w === 'roam') { p.roam = 1; used = true; } if (w === 'kept_in' || w === 'kept' && W(i + 1) === '_') { p.keptin = 1; used = true; } if (w === 'boat' && 0) used = true;
    if (!used && !FLAV.has(w) && !UNITRE.test(w) && w !== 'fire') p.unk.push(w); if (w === 'fire') { if (/^(not|must|may|can|to|nobody)$/.test(W(i - 1)) && pick(s, 'who').length) add(p.acts, 'fire', i); else add(p.acts, 'light', i, { noun: 1 }); }
  });
  if (!p.who.length && ctx.who?.length && !/\b(nobody|everyone|anyone)\b/.test(s)) { p.who = ctx.who.map(x => ({ ...x, inh: 1 })); }
  if (!p.acts.length && ctx.acts?.length && (p.amts.length || /^ *(?:not|never|nor|and not)\b/.test(s))) p.acts = ctx.acts.map(x => ({ ...x, inh: 1, weak: true }));
  if (!p.at.length && ctx.at?.length && /\b(there|on it|in it|enter it|near it)\b/.test(s)) p.at = ctx.at.map(x => ({ ...x, inh: 1 }));
  if (!p.obj.length && ctx.obj?.length && /\b(it|them|they)\b/.test(s)) p.obj = ctx.obj.map(x => ({ ...x, inh: 1 }));
  p.s = s; p.neg = !!p.cue.NEG && !p.exempt; if (/\bno (?:\w+ )?(?:exceptions?|conditions?|matter|questions?)\b/.test(s) && p.cue.NEG.length === 1) p.neg = false; p.fixed = /\b(fixed|exactly|costs? AMTC|same price|set at|no more and no less|price (?:of \w+ )?(?:is|shall be|at) AMTC)\b/.test(s); p.must = !!p.cue.MUST; p.may = !!p.cue.MAY;
  p.cx = !!p.amts.length && (/\b(?:not|no|nobody|never|forbidden|nor)\b[^,;]*\b(?:more than|over|above|exceed\w*|higher than|larger than|longer than|beyond)\b/.test(s) || /\b(?:at most|max|maximum|up to|limit\w*|cap|capped|only|or less|no more|within|more than you|not exceed|just)\b/.test(s) || /\b(?:must|shall|should|keep|be|is) (?:be |sell |cost |stay |kept |keep )*(?:\w+ )?(?:under|below|less than)\b/.test(s) && !p.neg) ;
  p.mn = !!p.amts.length && (/\b(?:not|no|nobody|never|forbidden|nor)\b[^,;]*\b(?:less than|under|below|fewer|cheaper than|lower than|less)\b/.test(s) || /\b(?:at least|minimum|min|or more)\b/.test(s));
  p.town = /\b(?:the )?(?:town|treasury|court|purse|magistrate|granary)\b (?:must |shall |will |has to |should )?(?:pays?|gives?|hands?)\b|\bfrom the (?:town|treasury)\b|\b(?:by|from) the town\b/.test(s);
  p.feats = feats(p); return p;
}
// What the matcher compares: roles instead of names, verbs by meaning, and pairs of neighbours.
export function feats(p) {
  const f = {}, seq = [];
  for (const t of p.tk) {
    const w = t.w; if (/^[,.:;!?]$/.test(w)) continue;
    if (/^[A-Z]/.test(w)) { seq.push(w); continue; }
    const cue = t.tags.find(x => x[0] === 'cue'), act = t.tags.find(x => x[0] === 'act'), odd = t.tags.find(x => x[0] === 'odd'), who = t.tags.find(x => x[0] === 'who'), obj = t.tags.find(x => x[0] === 'obj'), at = t.tags.find(x => x[0] === 'at');
    if (act) { seq.push('~' + act[1]); if (obj) f['o:' + obj[1]] = 0.5; } else if (cue) seq.push('$' + cue[1]); else if (obj) { seq.push('#obj'); f['o:' + obj[1]] = 0.7; } else if (who) { if (who[1] !== 'everyone') { seq.push('#who'); f['w:' + who[1]] = 0.4; } else seq.push('#all'); } else if (at) { seq.push('#at'); f['a:' + at[1]] = 0.5; } else if (odd) { seq.push(w); } else if (FLAV.has(w) && !/^(who|to|for|if|before|after|out|home|enough|first|from)$/.test(w)) { continue; } else seq.push(w.length > 4 ? w.replace(/(?:ing|ed|es|s)$/, '') : w);
  }
  seq.forEach((w, i) => { f[w] = Math.max(f[w] ?? 0, w === '#who' || w === '#all' || w === 'WHEN' ? 0.6 : 1); if (i) f[`${seq[i - 1]}_${w}`] = 0.5; });
  if (p.neg) f['!neg'] = 0.8; if (p.cx) f['!cap'] = 1; if (p.mn) f['!floor'] = 1; if (p.pen) f['!pen'] = 0.5; if (p.unless.length) f['!un'] = 0.4; if (p.if) f['!if'] = 0.6; if (p.rel) f['!rel'] = 1;
  return f;
}

const DEON = String.raw`(?:must|shall|should|may|can|will|is|are|pays?|gets?|gives?|has to|forbidden|do not|does not|nobody|no|never)`;
const verby = y => (y.match(/[a-z]+/g) ?? []).some(w => tagsOf(w).some(t => t[0] === 'act' || t[0] === 'cue' && !/^(OVER|UNDER|EACH|ONLY)$/.test(t[1]))) || /\b(if|when|while|outside|roam|kept_in)\b/.test(y);
// The different ways a text may be cut into clauses, most joined first.
export function clauses(text) {
  const n = normalise(text).replace(/(^|[.:;\n]) ?\d{1,2}[.)] (?=[a-z])/g, '$1 ').replace(/[!?]+/g, '.');
  const sents = n.split(/[.;\n]+(?!\d)|:(?= ?(?:the|no|every|any))/).map(x => idioms(x)).filter(x => /[a-z]/.test(x));
  const fine = sents.map(x => x.split(new RegExp(String.raw`,? \b(?:and|but|also)\b (?=(?:(?:the |any |all |no |every |also |then )?\w+ )?(?:must|shall|may|can|will|pays?|gets?|forbidden|not|nobody|never|no|give|gives)\b)|, (?=(?:the |any |all |no |every )?\w+ (?:must|shall|may|can not|pays?|gets?)\b)|, (?=(?:nobody|no|never|not|must|shall)\b)`)).map(y => y.trim()).reduce((o, y) => { if (o.length && !verby(o.at(-1))) o[o.length - 1] += ' and ' + y; else o.push(y); return o; }, []).filter(y => y.length > 3));
  return { sents, fine, n };
}
