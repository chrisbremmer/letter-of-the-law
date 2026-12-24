// Proves "How Claude built this": every number a player reads must be named, with its source, in making-of/story.json.
// node --test tests/sheet/story.test.mjs            checks
// node tests/sheet/story.test.mjs --write           also makes game/data/story.json and the pictures (needs cwebp)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('../../', import.meta.url), at = (p) => new URL(p, ROOT);
const read = (p) => readFileSync(at(p), 'utf8');
const story = JSON.parse(read('making-of/story.json'));
const acts = [...story.chapters, story.closing], stops = acts.flatMap((a) => a.stops);

/** What the page needs: no quotes from sources, only their file names. */
function pack() {
  const names = (facts) => [...new Set(facts.flatMap((f) => (f.commits ? 'git log' : f.files?.[0] ?? f.file ?? [])))];
  const picture = (id, p) => ({ src: `built/${id}.webp`, alt: p.alt, caption: p.caption, ...(p.number && { number: p.number, label: p.label }), ...(p.tall && { tall: true }) });
  const stop = ({ facts, id, ...s }) => ({ ...s, sources: names([...facts, ...s.pictures.flatMap((p) => story.pictures[p].facts ?? [])]) });
  const pictures = Object.fromEntries(Object.entries(story.pictures).map(([id, p]) => [id, picture(id, p)]));
  const page = { title: story.title, first: story.first, pictures, acts: acts.map((a) => ({ title: a.title, stops: a.stops.map(stop) })) };
  return JSON.stringify(page, null, 1) + '\n';
}
if (process.argv.includes('--write')) {
  rmSync(at('game/data/built'), { recursive: true, force: true }); mkdirSync(at('game/data/built'), { recursive: true });
  for (const [id, p] of Object.entries(story.pictures)) {
    const crop = p.crop ? ['-crop', ...p.crop.map(String)] : [], size = p.tall ? ['390', '844'] : p.small ? ['704', '440'] : ['768', '480'];
    const how = ['-quiet', '-q', p.tall ? '46' : '30', '-m', '6', '-sharp_yuv', ...crop, '-resize', ...size];
    execFileSync('cwebp', [...how, p.from, '-o', `game/data/built/${id}.webp`], { cwd: ROOT });
  }
  writeFileSync(at('game/data/story.json'), pack());
}

// A source may be edited later, so a quote may also be found in the commit it was taken from.
const quiet = { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 };
const git = (f, commit) => { try { return execFileSync('git', ['show', `${commit}:${f}`], quiet); } catch { return ''; } };
const versions = (f, commit) => [existsSync(at(f)) ? read(f) : '', commit ? git(f, commit) : ''].filter(Boolean);
const commit = (c, what) => {
  try { return execFileSync('git', ['show', '-s', `--format=${what}`, c], quiet).trim(); } catch { return ''; }
};
const keys = (json, name) => { try { return Object.keys(JSON.parse(json)[name]).length; } catch { return -1; } };

const WORDS = ('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen ' +
  'seventeen eighteen nineteen twenty').split(' ');
const MORE = { thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
  million: 1e6, dozen: 12, dozens: 12, twice: 2, both: 2 };
/** Numbers in a text, as digits or words. "One" is left out, being mostly a pronoun, and so is "half". */
function numbers(text) {
  const digits = [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replaceAll(',', '')));
  const spelt = (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w !== 'one');
  return [...digits, ...spelt.map((w) => (WORDS.includes(w) ? WORDS.indexOf(w) : MORE[w])).filter((n) => n !== undefined)];
}
const holds = (says, n) => numbers(says).includes(Number(n)) || (n === '1' && /\bone\b/.test(says));

function wrongWith(f) {                                                    // one fact against its source
  if (f.absent) {
    const word = new RegExp(`\\b${f.absent}\\b`, 'i');
    const bad = f.files.filter((file) => !versions(file, f.at).some((s) => !word.test(s)));
    return bad.map((file) => `${file} is missing, or contains ${f.absent}`);
  }
  if (f.commits) {                                                         // whole minutes between two commits
    const [from, to] = f.commits.map((c) => Number(commit(c, '%ct')));
    if (!from || !to || Math.floor((to - from) / 60) !== Number(f.n[0]))
      return [`${f.n[0]} is not the minutes from ${f.commits.join(' to ')}`];
    return f.says && commit(f.commits[1], '%B').includes(f.says) ? [] : [`${f.commits[1]} does not say "${f.says}"`];
  }
  if (!f.file) return [`no source file for ${f.n}`];
  const found = versions(f.file, f.at);
  if (!found.length) return [`no such file: ${f.file}`];
  if (f.count) return found.some((s) => keys(s, f.count) === Number(f.n[0])) ? [] : [`${f.file} does not have ${f.n[0]} ${f.count}`];
  if (!f.says || !found.some((s) => s.includes(f.says))) return [`${f.file} does not say "${f.says}"`];
  return f.means ? [] : f.n.filter((n) => !holds(f.says, n)).map((n) => `"${f.says}" does not hold ${n}`);
}
/** Problems with one block of player text and its facts. Empty means proven. */
function problems(texts, facts = []) {
  const bad = [], proven = new Set();
  for (const f of facts.filter((x) => !x.how)) { bad.push(...wrongWith(f)); for (const n of f.n) proven.add(Number(n)); }
  for (const f of facts.filter((x) => x.how)) {
    let total = 0, sign = 1;
    for (const p of f.how) {
      if (p === '+' || p === '-') { sign = p === '+' ? 1 : -1; continue; }
      if (!proven.has(Number(p))) bad.push(`${p} in a sum has no source`);
      total += sign * Number(p);
    }
    if (total !== Number(f.n[0])) bad.push(`${f.how.join(' ')} is not ${f.n[0]}`);
    proven.add(Number(f.n[0]));
  }
  for (const n of texts.filter((t) => t != null).flatMap((t) => numbers(String(t)))) if (!proven.has(n)) bad.push(`${n} has no source`);
  return bad;
}
const words = (t) => t.trim().split(/\s+/).length;
const shown = (s) => [s.title, s.number, s.label, s.text, s.small, ...(s.tally ?? []).flatMap((t) => [t.when, t.n])];

test('every number names its source, and the source says so', () => {
  for (const s of stops) assert.deepEqual(problems(shown(s), s.facts), [], s.id);
  for (const [id, p] of Object.entries(story.pictures)) assert.deepEqual(problems([p.alt, p.caption, p.number, p.label], p.facts), [], id);
  assert.deepEqual(problems([story.title, story.first, ...acts.map((a) => a.title)]), []);
});
test('the check itself catches a number without a source', () => {
  const file = 'making-of/log.md', says = 'Ten writers drafted 983 lines.';
  assert.deepEqual(problems(['Ten Claudes wrote 983 lines.'], [{ n: ['10', '983'], file, says }]), []);
  assert.ok(problems(['It took 12 days.']).length, 'digits');
  assert.ok(problems(['It took twelve days.']).length, 'words');
  assert.ok(problems(['983'], [{ n: ['983'], says }]).length, 'no file');
  assert.ok(problems(['983'], [{ n: ['983'], file: 'making-of/none.md', says }]).length, 'missing file');
  assert.ok(problems(['983'], [{ n: ['983'], file, says: 'Ten writers drafted 983 poems.' }]).length, 'words not in the file');
  assert.ok(problems(['984'], [{ n: ['984'], file, says }]).length, 'another number');
  const commits = ['336ee06', '48bb2a5'];
  assert.ok(problems(['207'], [{ n: ['207'], commits, says: 'final look' }]).length, 'wrong minutes');
  assert.ok(problems(['206'], [{ n: ['206'], commits, says: 'final book' }]).length, 'words not in the commit');
  assert.ok(problems(['8'], [{ n: ['10'], file, says }, { n: ['8'], how: ['10', '-', '3'] }]).length, 'bad sum');
});
test('each stop is short: one number, at most 40 words and 400 characters', () => {
  for (const s of stops) {
    assert.ok(words(s.text) <= 40, `${s.id}: ${words(s.text)} words`);
    assert.ok(words(s.small ?? '') <= 25, `${s.id}: small print`);
    assert.ok(s.number && s.label && s.pictures.length, s.id);
    for (const t of shown(s)) assert.ok(String(t ?? '').length <= 400);
    for (const p of s.pictures) assert.ok(story.pictures[p], `${s.id}: ${p}`);
  }
  assert.equal(new Set(stops.map((s) => s.id)).size, stops.length);
});
test('pictures are real, used, described and under 700 KB together', () => {
  const used = new Set(stops.flatMap((s) => s.pictures)); let total = 0;
  for (const [id, p] of Object.entries(story.pictures)) {
    assert.ok(used.has(id), `${id} is never shown`); assert.ok(existsSync(at(p.from)), p.from); assert.ok(p.alt && p.caption && !p.number === !p.label, id);
    total += statSync(at(`game/data/built/${id}.webp`)).size;
  }
  assert.ok(total < 700_000, `${total} bytes`);
  const files = readdirSync(at('game/data/built')).filter((f) => !f.startsWith('.')).sort();
  assert.deepEqual(files, Object.keys(story.pictures).map((id) => `${id}.webp`).sort());
});
test('the page has the latest story, with no private details', () => {
  assert.equal(read('game/data/story.json'), pack(), 'run: node tests/sheet/story.test.mjs --write');
  assert.doesNotMatch(read('making-of/story.json'), /\/Users\/|\/home\/|https?:|@[a-z]+\.[a-z]/i);
});
