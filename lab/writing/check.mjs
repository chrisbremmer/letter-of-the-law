// Checks every line of writing. Run from anywhere: node lab/writing/check.mjs
// Exits 1 if anything is wrong. The rules come from docs/writing/VOICE.md; the slot forms are explained in FACTS.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FAMILIES = {
  bounties: ['breeding-for-bounty', 'importing-for-bounty', 'release-on-repeal'],
  prices: ['renamed-goods', 'barter', 'circular-sales'],
  shortage: ['hoarding', 'queues', 'hunger'],
  hours: ['shifted-hours', 'fine-as-fee'],
  borders: ['leaving-town-limits', 'smuggling', 'night-trade'],
  homes: ['crowding', 'moving-house', 'rent'],
  work: ['hire-and-sack', 'lay-offs', 'paper-firms', 'licences'],
  inspection: ['lending-before-inspection', 'false-reports', 'informers'],
  quiet: ['law-obeyed', 'law-does-nothing', 'amended', 'repealed', 'first-day', 'ordinary-life'],
  endings: ['win', 'bankrupt', 'famine', 'run-out-of-town', 'week-opening', 'trust-rising', 'trust-falling'],
};
const KINDS = ['gossip', 'headline', 'caption', 'petition', 'clerk', 'notice'];
const SLOTS = ['name', 'first', 'trade', 'place', 'law', 'count', 'total', 'gain', 'cost', 'fine', 'day', 'hour', 'item', 'friend', 'weeks', 'before', 'after'];
const KEYS = ['id', 'kind', 'family', 'when', 'text', 'sub', 'fills'];
const WORDS = { gossip: 25, headline: 9, caption: 12, petition: 34, clerk: 21, notice: 25 };   // most words in `text`, once filled
const SUB = 20, LEAD = 80, LAW = 8;                                                            // lead: ids with "-lead-"
const AVOID = /\b(ironically|bizarre|chaos|hilarious|apparently|dozens|it seems|a separate matter|open to suggestions|rather proud|i merely mention)\b|!/i;
const DAYS = /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day$/;
const ODD_HOUR = /^(one|three|five|seven|nine|eleven)\b/i;                                      // the engine keeps two-hour blocks
const NUMBER = /\b(thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b/i;
const MONEY = /\b(shillings?|pence|penn(y|ies)|pounds?|\w*pence|halfpenny|tenth|nothing|none)\b/i;
const CAST = { 'Nessa Crake': 'rat catcher', 'Odo Pell': 'baker', 'Dorcas Tull': 'landlord', 'Ivo Sard': 'harbourmaster', 'Magda Quist': 'tavern keeper', 'Rev. Tobit Lusk': 'vicar', 'Wilf Garrow': 'constable', 'Ruth Garrow': 'retired', 'Hector Plumb': 'retired surveyor', 'Lettice Dray': 'goatherd', 'Jory Bick': 'odd-job man', 'Ottilie Marsh': 'lawyer', 'Ned Rudd': 'labourer', 'Peg Rudd': 'weaver' };

const problems = [], items = [], ids = new Set(), table = {};
const bad = (where, what) => problems.push(`${where}: ${what}`);
const count = s => s.trim().split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
const slotsIn = s => [...s.matchAll(/\{([^{}]*)\}/g)].map(x => x[1]);
const fill = (s, x) => s.replace(/\{(\w+)\}/g, (all, k) => x[k] ?? all);
const phrase = v => /^(on|in|at) /i.test(v);

for (const [file, families] of Object.entries(FAMILIES)) {
  let list;
  try { list = JSON.parse(fs.readFileSync(path.join(HERE, file + '.json'), 'utf8')); } catch (e) { bad(file, 'cannot be read: ' + e.message); continue; }
  if (!Array.isArray(list)) { bad(file, 'is not an array'); continue; }
  list.forEach((it, n) => {
    const at = it && typeof it.id === 'string' ? it.id : `${file} item ${n}`;
    if (!it || typeof it !== 'object') return bad(at, 'not an object');
    for (const k of Object.keys(it)) if (!KEYS.includes(k)) bad(at, `unknown field ${k}`);
    for (const k of ['id', 'when', 'text']) if (typeof it[k] !== 'string' || !it[k].trim()) return bad(at, `${k} is missing`);
    if (!/^[a-z]+(-[a-z]+)*-\d\d$/.test(it.id)) bad(at, 'id should be small letters and hyphens, then two figures');
    if (ids.has(it.id)) bad(at, 'id is used twice'); ids.add(it.id);
    if (!KINDS.includes(it.kind)) return bad(at, `unknown kind ${it.kind}`);
    if (!families.includes(it.family)) bad(at, `family ${it.family} does not belong in ${file}.json`);
    if (it.sub !== undefined && it.kind !== 'headline') bad(at, 'only a headline has a sub');
    if (it.kind === 'headline' && !it.sub) bad(at, 'a headline needs a sub');
    items.push(it); ((table[it.family] ||= {})[it.kind] ||= 0); table[it.family][it.kind]++;

    const words = it.text + ' ' + (it.sub || ''), used = new Set(slotsIn(words)), lead = it.id.includes('-lead-');
    for (const s of slotsIn(words + it.when)) if (!SLOTS.includes(s)) bad(at, `unknown slot {${s}}`);
    if (/[{}]/.test(words.replace(/\{\w+\}/g, ''))) bad(at, 'stray bracket');
    if (/ {2}|^\s|\s$/.test(it.text + (it.sub || ''))) bad(at, 'stray space');
    if (/\b(on|in) \{place\}/.test(words)) bad(at, '{place} brings its own "on" or "in"');
    if (AVOID.test(words)) bad(at, `a word or mark to avoid: ${words.match(AVOID)[0]}`);
    if (it.kind === 'gossip' && /\d/.test(words)) bad(at, 'gossip spells numbers out');
    if (it.kind === 'clerk' && /\b\w+(n't|'(ll|re|ve|m))\b|\b(it|that|there)'s\b/i.test(words)) bad(at, 'the clerk does not use contractions');

    if (!Array.isArray(it.fills) || it.fills.length !== 5) return bad(at, 'needs five fills');
    if (new Set(it.fills.map(x => JSON.stringify(x))).size < 5) bad(at, 'two fills are the same');
    if (used.has('place') && new Set(it.fills.map(x => phrase(x.place || ''))).size > 1) bad(at, '{place} has an "on" or "in" in some fills only');
    it.fills.forEach((x, i) => {
      const f = `${at} fill ${i + 1}`, keys = Object.keys(x);
      for (const s of used) if (typeof x[s] !== 'string' || !x[s].trim()) bad(f, `{${s}} is not filled`);
      for (const k of keys) if (!used.has(k)) bad(f, `${k} is not a slot in this line`);
      const text = fill(it.text, x), sub = it.sub ? fill(it.sub, x) : '', whole = text + ' ' + sub;
      if (count(text) > WORDS[it.kind]) bad(f, `${count(text)} words, limit ${WORDS[it.kind]}`);
      if (sub && count(sub) > (lead ? LEAD : SUB)) bad(f, `${count(sub)} words below the headline, limit ${lead ? LEAD : SUB}`);
      if (x.law && count(x.law) > LAW) bad(f, `the law has ${count(x.law)} words, limit ${LAW}`);
      if (x.weeks && !/week/.test(x.weeks)) bad(f, '{weeks} carries its own "weeks"');
      if (x.day && !DAYS.test(x.day)) bad(f, `{day} is ${x.day}`);
      if (x.hour && ODD_HOUR.test(x.hour)) bad(f, `{hour} is ${x.hour}, and blocks start at even hours`);
      for (const k of ['gain', 'cost', 'fine']) if (x[k] && !MONEY.test(x[k])) bad(f, `{${k}} has no unit: ${x[k]}`);
      if (CAST[x.name] && x.trade && CAST[x.name] !== x.trade.toLowerCase()) bad(f, `${x.name} is a ${CAST[x.name]}, not ${x.trade}`);
      const people = ['name', 'friend'].filter(k => x[k]).map(k => x[k].split(' ')[0]); if (people.length === 2 && people[0] === people[1] && !/^(Mr|Mrs|Miss|Rev\.)$/.test(people[0])) bad(f, 'the same person twice');
      if (x.name && x.first && !x.friend && !x.name.includes(x.first)) bad(f, `{first} is ${x.first}, but {name} is ${x.name}`);
      // Speech spells numbers out. Everything else uses figures from 13, except to open a sentence.
      for (const k of keys) {
        if (k === 'law') continue;
        const v = x[k];
        if (it.kind === 'gossip' || it.kind === 'petition') { if (/\d/.test(v)) bad(f, `{${k}} should be spelled out: ${v}`); }
        else if (/^[a-z]/.test(v) && NUMBER.test(v)) bad(f, `{${k}} should be in figures: ${v}`);
        if (/(^|[^\d,.])([1-9]|1[0-2])(?![\d,])/.test(v)) bad(f, `{${k}} should be spelled out below 13: ${v}`);
      }
      for (const t of [text, sub]) for (const m of t.matchAll(/(^|[.?] )([^\s])/g)) if (/[a-z\d]/.test(m[2]) && !/(Rev|Mr|Mrs)\. $/.test(t.slice(0, m.index + m[1].length))) bad(f, `a sentence opens with "${t.slice(m.index + m[1].length).split(' ')[0]}"`);
      if (/\ba [aeiou]/i.test(whole.replace(/\ba (one|uni|use|eu)/gi, '')) || /\ban [bcdfgjklmnpqrstvwxyz]/i.test(whole)) bad(f, `"a" or "an" is wrong: ${whole}`);
      if (/(?<![-\w])(one|a) (rats|hens|cats|pigs|loaves|cakes|buckets|people|houses|nights|weeks)\b|(?<![-\w])one (shillings|have|are)\b/i.test(whole)) bad(f, `one of a plural: ${whole}`);
    });
  });
}

const texts = new Map();
for (const it of items) { const k = (it.text + (it.sub || '')).toLowerCase(); if (texts.has(k)) bad(it.id, `same words as ${texts.get(k)}`); texts.set(k, it.id); }
const gossip = items.filter(i => i.kind === 'gossip'), quoting = gossip.filter(i => i.text.startsWith('"{law}'));
if (quoting.length > gossip.length / 3) bad('gossip', `${quoting.length} of ${gossip.length} open by quoting a law; a third is the most`);

// FACTS.md must cover every line, and must not mention lines that no longer exist.
try {
  const facts = fs.readFileSync(path.join(HERE, 'FACTS.md'), 'utf8'), named = new Set([...facts.matchAll(/`([a-z]+(?:-[a-z]+)*-\d\d)`/g)].map(m => m[1]));
  for (const id of ids) if (!named.has(id)) bad(id, 'has no facts in FACTS.md');
  for (const id of named) if (!ids.has(id)) bad('FACTS.md', `names ${id}, which does not exist`);
} catch { bad('FACTS.md', 'cannot be read'); }

const row = (a, cells) => a.padEnd(28) + cells.map(c => String(c).padStart(9)).join('');
console.log(row('', [...KINDS, 'all']));
const sum = KINDS.map(() => 0);
for (const f of Object.values(FAMILIES).flat()) { const c = KINDS.map(k => table[f]?.[k] || 0); c.forEach((x, i) => { sum[i] += x; }); console.log(row(f, [...c, c.reduce((a, x) => a + x, 0)])); }
console.log(row('all', [...sum, items.length]));
console.log(problems.length ? `\n${problems.length} problems\n` + problems.join('\n') : '\nNo problems.');
process.exitCode = problems.length ? 1 : 0;
