// The opening film without a page or a stage: what it says is what was simulated, it lasts as long as it should, and it always ends.
// Run: node --import ./tests/shell/three-in-node.mjs --test "tests/show/opening.test.mjs". The last test runs the prologue again, in about a second.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FILE, facts as factsOf, run, wrong } from '../../tools/bake-prologue.mjs';

const facts = JSON.parse(readFileSync(FILE, 'utf8'));
/** As much of a page as the film needs. Elements are found by data-as, as in the film. */
function page() {
  const heard = {}, made = [];
  const element = () => ({ style: {}, dataset: {}, parentNode: null, textContent: '', attributes: {}, gone: false, on: {}, parts: [],
    setAttribute(k, v) { this.attributes[k] = v; }, addEventListener(k, f) { this.on[k] = f; }, remove() { this.gone = true; }, append() {},
    getBoundingClientRect: () => ({ left: 900, top: 60, width: 300, height: 380 }),
    set innerHTML(h) { this.parts = [...h.matchAll(/data-as="(\w+)"/g)].map((m) => Object.assign(element(), { dataset: { as: m[1] }, parentNode: this })); },
    querySelectorAll() { return this.parts; } });
  Object.assign(globalThis, { innerWidth: 1280, innerHeight: 800, document: { body: element(), createElement: () => { made.push(element()); return made.at(-1); } },
    addEventListener: (k, f) => { heard[k] = f; }, removeEventListener: (k) => { delete heard[k]; } });
  return { heard, made };
}
const dom = page(), { createOpening, firstOf, CUTS, PAPER, MAGISTRATE } = await import('../../game/show/opening.js');
const { ROSTER } = await import('../../game/data/roster.js'), { figures } = await import('../../game/story/text.js');

function screening(more = {}) {
  const calls = [], shots = [], bad = [];
  const stage = { whole: Promise.resolve(), shot: (n, o) => shots.push([n, o]), drag() {}, setInset: (o) => calls.push(['inset', o]), project: () => ({ x: 400, y: 300, visible: true }),
    apply(s) { for (const list of [s.people, s.beasts, s.boats]) for (const k of ['x', 'z', 'yaw']) for (let i = 0; i < (list.n ?? 9); i++) if (!Number.isFinite(list[k][i])) bad.push(k); } };
  const film = createOpening({ stage, facts, onCover: () => calls.push(['cover', film.t]), onEnd: () => calls.push(['end', film.t]), sheet: () => ({ left: 900, top: 20, width: 340, height: 500 }), ...more });
  const layer = dom.made.at(-1), part = (n) => layer.parts.find((e) => e.dataset.as === n);
  const seen = (n) => part(n).style.visibility === 'inherit', play = (T, each = () => {}) => { let n = 0; while (film.t < T && !film.over && n++ < 2000) { film.frame(1 / 30); each(); } return n / 30; };
  return { film, calls, shots, bad, layer, part, seen, play, times: (what) => calls.filter((c) => c[0] === what).length };
}

test('the film can be shot from these facts', () => { assert.deepEqual(wrong(facts), []); assert.equal(facts.law.typed, 'Two shillings for every rat.'); });

test('it lasts about fifteen seconds, hides the picture once, ends once, and cleans up', async () => {
  const s = screening(); await null; const took = s.play(99); assert.ok(took > 14 && took < 16.5, `${took} s`); assert.deepEqual(s.bad, []);
  assert.equal(s.times('cover'), 1); assert.equal(s.times('end'), 1); assert.ok(s.layer.gone); assert.equal(dom.heard.keydown, undefined);
  assert.ok(s.calls.find((c) => c[0] === 'cover')[1] >= PAPER.covered);
});

test('every figure on the screen was simulated', () => {
  const s = screening(), others = facts.breeders.n - 1, first = facts.breeders.order[0].d, honest = facts.days.reduce((a, d, i) => a + (d < first ? facts.handed[i] : 0), 0);
  s.play(CUTS.queue - 0.1); assert.equal(`${s.part('law').textContent} ${s.part('law2').textContent}`, facts.law.typed);
  s.play(CUTS.arch - 0.05); assert.equal(s.part('rats').textContent, figures(honest)); assert.equal(s.part('coins').textContent, figures(honest * facts.law.each / 2));
  s.play(CUTS.town - 0.05); assert.match(s.part('caption').textContent, /^Nessa Crake, rat catcher, /);
  s.play(CUTS.pram - 0.05); assert.ok(s.part('caption').textContent.includes(String(others))); assert.equal(s.part('rats').textContent, figures(facts.kept.at(-1)));
  s.play(CUTS.boat - 0.05); assert.equal(s.part('coins').textContent, figures(Math.round(facts.chest.end / 2))); assert.equal(s.part('caption').textContent, 'The law was a complete success.');
});

test('a caption is short, and stays long enough to be read', () => {
  const s = screening(), on = new Map(); s.play(99, () => { if (s.seen('caption')) on.set(s.part('caption').textContent, (on.get(s.part('caption').textContent) ?? 0) + 1 / 30); });
  assert.equal(on.size, 5); for (const [text, time] of on) { assert.ok(text.split(' ').length <= 12, text); assert.ok(time > 0.2 * text.split(' ').length, `${text}: ${time} s`); }
});

test('one tap goes to the pen within a second and a half, a second at once; so does a key, but not Tab', () => {
  for (const at of [0.02, 1, 4, 7, 11, 13]) {
    const s = screening(); s.play(at); s.layer.on.click(); const took = s.play(99); assert.ok(took < 1.5, `from ${at}: ${took} s`); assert.equal(s.times('cover'), 1); assert.equal(s.times('end'), 1); }
  const s = screening(); s.film.frame(1 / 30); let stopped = 0; const key = (k) => dom.heard.keydown({ key: k, preventDefault() { stopped++; } });
  key('Tab'); assert.ok(s.film.t < 1); assert.equal(stopped, 0); key('Enter'); assert.ok(s.film.t >= PAPER.rise); key(' ');
  assert.ok(s.film.over); assert.equal(s.times('cover'), 1); assert.equal(s.times('end'), 1); s.film.skip(); s.film.frame(1); assert.equal(s.times('end'), 1);
});

test('with reduced motion the camera only cuts, and nothing moves on the paper', () => {
  const s = screening({ reduced: true }), poses = new Set(); s.play(99, () => { if (s.seen('pen')) poses.add(s.part('pen').style.transform); });
  assert.ok(s.shots.length >= 6 && s.shots.every(([, o]) => o.cut)); assert.equal(poses.size, 1); assert.equal(s.times('end'), 1);
});

test('it waits for the last bodies, but not for ever', () => {
  const never = { whole: new Promise(() => {}), shot() {}, drag() {}, setInset() {}, project: () => ({ x: 0, y: 0, visible: false }), apply() {} };
  const s = screening({ stage: never }), took = s.play(CUTS.queue + 0.1); assert.ok(took > 5 && took < 6.5, `${took} s`); s.film.dispose();
});

test('the magistrate has a wig and is nobody the film needs twice', () => {
  assert.equal(ROSTER[MAGISTRATE].look.hat, 'wig'); const cast = firstOf(facts); assert.equal(cast.filter((w) => w === MAGISTRATE).length, 1); assert.ok(MAGISTRATE > 202);
});

test('a fresh run of the prologue gives the same facts, and the game plays the same town', async (t) => {
  const { PROLOGUE } = await import('../../game/sim/problems.js'), seed = PROLOGUE.seed, fresh = factsOf(await run(facts.settings.seed)); PROLOGUE.seed = seed;
  // record numbers move whenever the simulation learns to record something more, and the film shows none: `--check` compares those too
  const plain = (f) => JSON.parse(JSON.stringify(f, (k, v) => (k === 'ref' || k === 'source' ? undefined : v))); assert.deepEqual(plain(fresh), plain(facts));
  if (seed !== facts.settings.seed) t.skip(`sim/problems.js still has seed ${seed}: PROLOGUE.seed must be ${facts.settings.seed}`);
});
