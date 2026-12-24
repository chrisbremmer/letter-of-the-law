// Packs the 600 script lines of lab/writing/ into game/story/lines.js, with the choosing rules of lab/writing/FACTS.md.
//   node tools/pack-lines.mjs                  writes game/story/lines.js
//   node tools/pack-lines.mjs --check          exits 1 if that file is out of date
//   node tools/pack-lines.mjs --show <what>    prints the brief a binder writer needs. <what>: a file, a family or a line id
//   node tools/pack-lines.mjs --ready <file>   which lines of a file can be bound after wave 1, and after each group of wave 2
// Anything it cannot place exactly is an error: a line nobody can trace to its rules must not ship.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = 'game/story/lines.js';
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

export const FILES = ['bounties', 'prices', 'shortage', 'hours', 'borders', 'homes', 'work', 'inspection', 'quiet', 'endings'];
export const KINDS = ['gossip', 'headline', 'caption', 'petition', 'clerk', 'notice'];
// Word limits after filling, as lab/writing/check.mjs has them (a test compares the two).
export const LIMITS = { gossip: 25, headline: 9, caption: 12, petition: 34, clerk: 21, notice: 25, sub: 20, lead: 80, law: 8 };
export const PER_PERSON = 3;
// Records that will never exist (CONTRACTS 7.4). A line that needs one is left out of the pack.
export const UNBUILT = ['HEAR'];

const fail = (what) => { throw new Error(`pack-lines: ${what}`); };
const ID = /^[a-z]+(-[a-z]+)*-\d\d$/;
/** The ids in a list like "`queues-01` `queues-02`". Anything else in it is a slip of the pen, and an error. */
const idsIn = (s, where) => {
  const ids = [...s.matchAll(/`([^`]*)`/g)].map((m) => m[1]), rest = s.replace(/`[^`]*`/g, '').trim();
  if (rest || !ids.length) fail(`${where} should hold only line ids in backticks, and has "${rest}"`);
  for (const id of ids) if (!ID.test(id)) fail(`${where} has "${id}", which is not a line id`);
  if (new Set(ids).size < ids.length) fail(`${where} names a line twice`);
  return ids;
};
const section = (text, title, level) => {
  const parts = text.split(new RegExp(`^${level} `, 'm')), found = parts.find((p) => p.startsWith(title));
  return found ?? fail(`FACTS.md has no section "${title}"`);
};

/** Everything the pack and the briefs need, read from the sources and cross-checked. Tests pass a spoiled copy of FACTS.md. */
export function load(facts = read('lab/writing/FACTS.md')) {
  const lines = new Map(), families = {}, known = records();
  for (const file of FILES) {
    families[file] = [];
    for (const it of JSON.parse(read(`lab/writing/${file}.json`))) {
      if (lines.has(it.id)) fail(`${it.id} is there twice`);
      if (!KINDS.includes(it.kind)) fail(`${it.id} has the unknown kind ${it.kind}`);
      if (!families[file].includes(it.family)) families[file].push(it.family);
      lines.set(it.id, { ...it, file, needs: null });
    }
  }

  // "- CLAIM, HOLD: `id` `id`" under a "#### family (20)" heading: the records each line needs besides LAW.
  const about = {}, fed = [];
  for (const part of section(facts, 'Lines by family', '##').split(/^#### /m).slice(1)) {
    const [, family, size] = part.match(/^([a-z-]+) \((\d+)\)/) ?? fail(`cannot read the heading "${part.slice(0, 40)}"`);
    about[family] = part.split('\n').slice(1).find((l) => l.trim() && !l.startsWith('- ')) ?? fail(`${family} has no sentence`);
    if (/Runs only on a day when nobody in town missed supper/.test(part)) fed.push(family);
    let seen = 0;
    for (const [, kinds, ids] of part.matchAll(/^- ([A-Z, ]+|LAW alone): (.*)$/gm)) for (const id of idsIn(ids, `${family}, ${kinds}`)) {
      const needs = kinds === 'LAW alone' ? [] : kinds.split(', '), odd = needs.find((k) => !known[k]);
      if (odd) fail(`${family} needs ${odd}, which CONTRACTS 7.3 does not have`);
      const line = lines.get(id) ?? fail(`FACTS.md names ${id}, which does not exist`);
      if (line.family !== family) fail(`${id} is listed under ${family}`);
      if (line.needs) fail(`${id} has two rows of records`);
      line.needs = needs; seen++;
    }
    if (seen !== Number(size)) fail(`${family} should have ${size} lines, and ${seen} are listed`);
  }
  for (const [id, line] of lines) if (!line.needs) fail(`${id} has no records in FACTS.md`);

  // "| The last loaf * | `id` `id` |": never two from one row in an edition. A star: one in a whole run.
  const rows = [], table = section(facts, 'Never two', '###').split('\n').filter((l) => l.startsWith('|')).slice(2);
  for (const l of table) {
    const [, point, star, ids] = l.match(/^\| ([^|`*]+?)( \*)? \| ([^|]+) \|$/) ?? fail(`cannot read the row "${l.slice(0, 60)}"`);
    rows.push({ point, once: Boolean(star), ids: idsIn(ids, `the row "${point}"`) });
  }
  for (const r of rows) for (const id of r.ids) if (!lines.has(id)) fail(`the row "${r.point}" names ${id}, which does not exist`);
  if (!rows.length) fail('no rows of lines that clash were read');

  // "**Plain lines.** ... all of `hunger` and `famine`, and `id` `id`."
  const said = facts.match(/^- \*\*Plain lines\.\*\* .*$/m)?.[0] ?? fail('FACTS.md has no rule for plain lines'), plain = new Set();
  for (const [, x] of said.matchAll(/`([^`]*)`/g)) {
    if (!about[x] && !lines.has(x)) fail(`the plain lines name ${x}, which is neither a family nor a line`);
    for (const l of lines.values()) if (l.id === x || l.family === x) plain.add(l.id);
  }
  if (!plain.size) fail('the plain lines could not be read');
  // Two places say the same thing, so each checks the other: a family runs only on a fed day, and a line is told plainly.
  for (const l of lines.values()) {
    if (/Nobody in town missed a supper that day/.test(l.when) !== fed.includes(l.family))
      fail(`${l.id} and its family disagree about a day when nobody missed supper`);
    if (/Told plainly/.test(l.when) && !plain.has(l.id)) fail(`${l.id} is told plainly, and FACTS.md does not list it`);
  }
  return { lines, families, rows, plain, fed, about };
}

const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function pack(data = load()) {
  const { lines, families, plain, fed } = data;
  const kept = [...lines.values()].filter((l) => !l.needs.some((k) => UNBUILT.includes(k))), ids = new Set(kept.map((l) => l.id));
  const rows = data.rows.map((r) => ({ ...r, ids: r.ids.filter((id) => ids.has(id)) })).filter((r) => r.ids.length > 1);
  const one = (l) => `  ${q(l.id)}: [${[l.kind, l.needs.join(' '), l.text, ...(l.sub ? [l.sub] : [])].map(q).join(', ')}],`;
  const body = FILES.map((file) => `  ${file}: {\n${families[file].map((family) =>
    `  ${q(family)}: {\n${kept.filter((l) => l.family === family).map(one).join('\n')}\n  },`).join('\n')}\n  },`).join('\n');
  return `// GENERATED by tools/pack-lines.mjs from lab/writing/. Do not edit: change the source and run the packer again.
// The script lines, and the rules for choosing among them. Read by story/claims.js, story/paper.js and story/bind/*.js. Data only.
// What each line's condition says in English is not here: \`node tools/pack-lines.mjs --show <file, family or id>\`.
const PACKED = {
${body}
};

/** Most words in \`text\` once filled, by kind. \`sub\` and \`lead\`: below a headline. \`law\`: words quoted from the player. */
export const LIMITS = ${JSON.stringify(LIMITS).replace(/"/g, '').replace(/([:,])/g, '$1 ')};
/** The most lines of one edition that may name the same person. */
export const PER_PERSON = ${PER_PERSON};

/** Never two from one row in the same edition. \`once\`: the row shares a joke, so one in a whole run. */
export const ROWS = [
${rows.map((r) => `  { point: ${q(r.point)}, once: ${r.once}, ids: [${r.ids.map(q).join(', ')}] },`).join('\n')}
];

// Told plainly: when one of these can run, no line that is not plain may stand beside it.
const PLAIN = new Set([${[...plain].filter((id) => ids.has(id)).map(q).join(', ')}]);
// Families that run only on a day when nobody in town missed supper.
const FED = [${fed.map(q).join(', ')}];

/** Family names by file. story/bind/<file>.js holds the binders of that file's lines. */
export const FAMILIES = Object.fromEntries(Object.entries(PACKED).map(([file, families]) => [file, Object.keys(families)]));

/**
 * id -> Line { id, file, family, kind, text, sub: string|null,
 *   slots,           names of the slots in text and sub
 *   opens,           those that open a sentence: capital letter, and a number spelled out. Names and quoted laws are left out
 *   needs,           record kinds besides LAW. If one is not being recorded the line must not run: "none was logged" would be a guess
 *   lead,            front-page story only, never an ordinary headline
 *   draft,           the clerk's, while a law is being written. Never in the paper
 *   plain, fed,      see PLAIN and FED
 *   rows,            indexes into ROWS
 *   most }           words allowed after filling: { text, sub }
 */
export const LINES = {};
const slotsIn = (s) => [...s.matchAll(/\\{(\\w+)\\}/g)].map((m) => m[1]);
const NAMES = ['name', 'first', 'friend', 'law'];
const opening = (s) => [...s.matchAll(/(?:^|[.?] )\\{(\\w+)\\}/g)].map((m) => m[1]).filter((k) => !NAMES.includes(k));
for (const [file, families] of Object.entries(PACKED)) for (const [family, lines] of Object.entries(families)) {
  for (const [id, [kind, needs, text, sub = null]] of Object.entries(lines)) {
    const lead = id.includes('-lead-'), under = sub ?? '', records = needs ? needs.split(' ') : [];
    LINES[id] = { id, file, family, kind, text, sub, slots: [...new Set([...slotsIn(text), ...slotsIn(under)])],
      opens: [...new Set([...opening(text), ...opening(under)])], needs: records, lead, draft: records.includes('DRAFT'),
      plain: PLAIN.has(id), fed: FED.includes(family), rows: [], most: { text: LIMITS[kind], sub: lead ? LIMITS.lead : LIMITS.sub } };
  }
}
ROWS.forEach((row, i) => row.ids.forEach((id) => LINES[id].rows.push(i)));
`;
}

/** The table of section 7.3: kind -> { fields, wave }. Only the briefs use it. */
export function records() {
  const out = {};
  for (const l of read('CONTRACTS.md').split('\n')) {
    const cell = l.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
    if (cell.length === 7 && /^[A-Z]+$/.test(cell[1]) && /^([1A-E]|none)$/.test(cell[4])) out[cell[1]] = { fields: cell[2], wave: cell[4] };
  }
  return out;
}

// What a slot looks like in the samples, for the writer who has to choose a helper. A good has several shapes, and no check catches the
// wrong one: "ten bread".
const TENS = '(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:-[a-z]+)?', ONES = 'one|two|three|four|five|six|seven|eight|nine';
const NUM = `(?:no|none|\\d[\\d,]*|[a-z]+teen|${TENS}|ten|eleven|twelve|(?:a|${ONES}) (?:hundred|thousand).*|${ONES})`;
const SHAPES = [
  ['a day', /^(mon|tues|wednes|thurs|fri|satur|sun)day$/], ['money', /shilling|pence|penny|pound|crown|farthing|^a tenth$/],
  ['an hour: "ten at night"', / (in the (morning|afternoon|evening)|at night)$/], ['an hour: "two o\'clock"', /o'clock$/],
  ['noon', /^(noon|midnight)$/], ['a number', new RegExp(`^${NUM}$`)], ['weeks', /weeks?$/],
  ['a place, with its "on"', /^(on|in|at|past|under) /], ['a street, bare', / (lane|street|row)$/],
  ['a number and a noun', new RegExp(`^${NUM} `)], ['one good, with "a"', /^an? /], ['a stuff: "some wood"', /^some /],
  ['a place or thing, with "the"', /^the /], ['one good, bare: "bucket"', /^(bucket|rat|cat|pig|hen|goose|loaf|cake|bolt of cloth)$/],
  ['more than one: "loaves", "bolts of cloth"', /^(\w+s of \w+|geese|\w+s)$/],
  ['the stuff itself: "bread"', /^(bread|cake|grain|fish|ale|gin|cordial|wood|cloth|lodging|board)$/]];
/** 'a number', or several shapes when the samples differ. A sample that fits none is given as it is. */
export function shapeOf(slot, samples) {
  if (slot === 'law') return 'the player\'s words';
  if (slot === 'trade') return 'a trade, bare';
  if (['name', 'first', 'friend'].includes(slot)) return samples.some((v) => v.includes(' ')) ? 'full name' : 'first name';
  const vague = (v) => /^(fish|cake|noon|midnight)$/i.test(v), clear = samples.filter((v) => !vague(v));      // one word, two shapes
  const found = new Set((clear.length ? clear : samples).map((v) => SHAPES.find(([, re]) => re.test(v.toLowerCase()))?.[0] ?? `"${v}"`));
  if (slot === 'hour' && found.delete('a number')) found.add('an hour, short: "ten"');
  return [...found].join(', or ');
}
/** People the condition speaks of and the words do not. They count towards PER_PERSON, and a claim has no field for them. */
export function unseen(line) {
  const words = `${line.text} ${line.sub ?? ''}`, says = (s, k) => s.includes(`{${k}}`);
  const out = ['name', 'first', 'friend'].filter((k) => says(line.when, k) && !says(words, k));
  if (line.when.includes('petitioner')) out.push('the petitioner');
  if (/\bspeaker\b/.test(line.when)) out.push('the speaker');
  return out.filter((k) => !(k === 'name' && says(words, 'first')) && !(k === 'first' && says(words, 'name')));
}
const GROUPS = ['1', 'A', 'B', 'C', 'D', 'E'];
const groupOf = (l, kinds) => GROUPS[Math.max(0, ...l.needs.map((k) => GROUPS.indexOf(kinds[k].wave)))];

function ready(file) {
  const { lines } = load(), kinds = records(); if (!FILES.includes(file)) fail(`"${file ?? ''}" is not one of ${FILES.join(' ')}`);
  const mine = [...lines.values()].filter((l) => l.file === file && !l.needs.some((k) => UNBUILT.includes(k)));
  for (const g of GROUPS) { const ids = mine.filter((l) => groupOf(l, kinds) === g).map((l) => l.id);
    console.log(`${g === '1' ? 'After wave 1' : `Group ${g}`}: ${ids.length}${ids.length ? `\n  ${ids.join(' ')}` : ''}`); }
}

function show(what) {
  const { lines, rows, plain, fed, about } = load(), kinds = records();
  const list = [...lines.values()].filter((l) => l.id === what || l.family === what || l.file === what);
  if (!list.length) fail(`"${what ?? ''}" is not a file, a family or a line. Files: ${FILES.join(' ')}`);
  const say = [];
  for (const family of new Set(list.map((l) => l.family))) {
    say.push(`===== ${family}: ${about[family]}`, '');
    for (const l of list.filter((x) => x.family === family)) {
      const lost = l.needs.filter((k) => UNBUILT.includes(k));
      if (lost.length) { say.push(`${l.id}: DROPPED, because ${lost.join(', ')} is not built. Do not bind it.`, ''); continue; }
      say.push(l.id, `  text    ${l.text}`);
      if (l.sub) say.push(`  sub     ${l.sub}`);
      say.push(`  WHEN    ${l.when}`, `  records ${['LAW', ...l.needs].map((k) => `${k} (${kinds[k]?.wave ?? '?'})`).join(', ')}`);
      const marks = [plain.has(l.id) && 'plain', fed.includes(l.family) && 'only when nobody missed supper',
        l.id.includes('-lead-') && 'lead story only', l.needs.includes('DRAFT') && 'shown while the law is being written'].filter(Boolean);
      if (marks.length) say.push(`  rules   ${marks.join('; ')}`);
      for (const r of rows.filter((x) => x.ids.includes(l.id)))
        say.push(`  not with ${r.ids.filter((id) => id !== l.id).join(' ')} (${r.once ? 'one a run' : 'one an edition'})`);
      say.push(`  slots   ${Object.keys(l.fills[0]).map((k) => `{${k}} ${shapeOf(k, l.fills.map((f) => f[k]))}`).join('; ')}`);
      if (unseen(l).length) say.push(`  also    ${unseen(l).join(' and ')}: in the condition, not in the words. Prove who`);
      const samples = l.fills.map((f) => Object.entries(f).map(([k, v]) => `${k}=${v}`).join(' | '));
      say.push(`  samples ${samples.join('\n          ')}`, '');
    }
  }
  say.push('===== records named above');
  for (const k of new Set(['LAW', ...list.flatMap((l) => l.needs)]))
    say.push(`${k} (${kinds[k]?.wave ?? '?'}): ${kinds[k]?.fields ?? 'not in CONTRACTS 7.3'}`);
  console.log(say.join('\n'));
}

function write(flag) {
  if (flag && flag !== '--check') fail(`unknown option ${flag}`);
  const text = pack(), old = fs.existsSync(path.join(ROOT, OUT)) ? read(OUT) : '';
  if (!flag) { fs.writeFileSync(path.join(ROOT, OUT), text); console.log(`${OUT}: ${text.length} bytes`); return; }
  console.log(text === old ? 'lines.js is up to date' : 'lines.js is out of date'); process.exitCode = text === old ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [flag, what] = process.argv.slice(2);
  try {
    if (flag === '--show') show(what); else if (flag === '--ready') ready(what); else write(flag);
  } catch (e) { if (!e.message.startsWith('pack-lines: ')) throw e; console.error(e.message); process.exitCode = 1; }
}
