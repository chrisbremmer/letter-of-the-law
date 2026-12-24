// node --test "tests/shell/*.test.mjs"   What the first testers found in the shell, one test for each fault that was mended.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame } from '../../game/shell/game.js';
import { createSaves } from '../../game/shell/save.js';
import { createHostClient } from '../../game/shell/host-client.js';
import { captionOf, choose } from '../../game/shell/album.js';
import { crop, reason } from '../../game/ui/plate-crop.js';
import { wrap } from '../../game/ui/clipping.js';
import { spreadOf } from '../../game/ui/cards.js';
import { fakeHost, fakeStore } from './fake-host.mjs';

const yes = () => ({ ok: true, bad: [] });
async function open({ store = fakeStore(), host = fakeHost(), edition = null } = {}) {
  const saves = createSaves({ store: () => store, hot: () => null }), game = createGame({ host, saves, check: yes, now: () => 1000, edition });
  await game.do('loaded'); await game.begin({ code: 1234, save: saves.get(1234) });
  return { game, saves, store, go: async (...list) => { for (const a of list) await game.do(a); return game.state; } };
}
const again = (t, more = {}) => { t.saves.flush(); return open({ store: t.store, ...more }); };
const SEAL = ['write', { do: 'ticket', i: 0 }, 'seal', 'cried'];

test('a reload on a card shows the counters of that hour, not those of Sunday or of midnight on Monday', async () => {
  const t = await open(); let s = await t.go(...SEAL, { do: 'arrive', stop: 1 }); assert.equal(s.screen, 'card');
  const at = s.stops[1], first = s.result.play.firstDay, hour = at.slot >= 12 ? at.slot : (at.day - first) * 12 + at.slot;
  s = (await again(t)).game.state; assert.equal(s.screen, 'card'); assert.equal(s.stop, 1); assert.equal(s.slot, hour);
  s = await t.go('next'); const u = await again(t); assert.equal(u.game.state.screen, 'playing'); assert.equal(u.game.state.slot, hour, 'the last card seen');
});
test('a reload on the second letter stays on the second letter', async () => {
  const post = [1, 2, 3].map((n) => ({ kind: 'warning', from: n, text: `letter ${n}`, claim: null, law: null }));
  const host = () => { const h = fakeHost(), send = h.send.bind(h); h.send = async (op, a) => (op === 'letters' ? structuredClone(post) : send(op, a)); return h; };
  const t = await open({ host: host() }); let s = await t.go(...SEAL, 'ended', 'next'); assert.equal(s.letters.length, 3); s = await t.go('next'); assert.equal(s.letters[0].text, 'letter 2');
  const u = await again(t, { host: host() }); assert.equal(u.game.state.screen, 'letters'); assert.deepEqual(u.game.state.letters.map((l) => l.text), ['letter 2', 'letter 3']);
});
test('the paper prints the laws in the exact words, and so does what is copied for a friend', async () => {
  const typed = 'Nobody at all may ever sell a loaf of bread for more than one shilling.', short = 'Nobody at all may ever sell a loaf…', C = (text) => ({ line: 'x', text, fills: {}, when: [], refs: [] });
  const edition = async () => ({ ready: async () => {}, compose: () => ({ headline: C('News'), lead: null, pairs: [{ wrote: short, toWit: null, did: C('They did not.') }], best: null, correction: null, ads: [], verdict: null, hook: null, later: [],
    shot: null, copyText: `I wrote: "${short}"` }) });
  const t = await open({ edition }); await t.go('write', { do: 'type', text: typed }, 'read', 'seal', 'cried', 'ended', 'next', 'resign');
  for (let i = 0; i < 50 && !t.game.state.paper; i++) await new Promise((r) => setTimeout(r, 2));
  assert.equal(t.game.state.paper.pairs[0].wrote, typed.slice(0, -1)); assert.equal(t.game.state.paper.copyText, `I wrote: "${typed.slice(0, -1)}"`);
});
test('a silent worker is given up once its files are known to have come, and not before', async () => {
  class Mute { postMessage() {} terminate() {} } let came; const load = () => new Promise((ok) => { came = () => ok({ createHost: (post) => (m) => post({ id: m.id, ok: true, value: 'page' }) }); });
  const c = createHostClient({ Worker: Mute, url: 'x', patience: 5, grace: 20, load }), answer = c.send('boot'); await new Promise((r) => setTimeout(r, 60));
  assert.equal(c.mode, 'worker', 'the connection is only slow'); came(); await new Promise((r) => setTimeout(r, 40)); assert.equal(c.mode, 'page'); came(); assert.equal(await answer, 'page'); c.dispose();
});
test('a worker that speaks while the page is still in doubt keeps the work', async () => {
  let mine; class Slow { constructor() { mine = this; } postMessage(m) { this.asked = m; } terminate() {} }
  const c = createHostClient({ Worker: Slow, url: 'x', patience: 5, grace: 40, load: async () => ({}) }), answer = c.send('boot'); await new Promise((r) => setTimeout(r, 20));
  mine.onmessage({ data: { push: 'ready' } }); mine.onmessage({ data: { id: mine.asked.id, ok: true, value: 7 } }); assert.equal(await answer, 7); await new Promise((r) => setTimeout(r, 60)); assert.equal(c.mode, 'worker'); c.dispose();
});

test('every way to lose says why, with the figure that missed', () => {
  const at = (how, purse, bread, trust) => reason({ how, counters: { purse, bread, trust } });
  assert.equal(at('below', 1498, 1.74, 43), 'Bread must last two days. It would have lasted 1.7 days.');
  assert.match(at('below', -10, 3, 39.9), /chest.*Trust must end at 40\. It ended at 39/); assert.match(at('bankrupt', -5, 3, 50), /two Sundays/); assert.match(at('runout', 5, 3, 20), /below 25/);
  assert.match(at('famine', 5, 0, 30), /two days without food/); assert.match(at('survived', 5, 3, 44), /Tolerated takes a Trust of 46\. You had 44/); assert.match(at('tolerated', 5, 3, 47), /Missed.*52/);
  assert.equal(at('missed', 5, 3, 60), null); assert.equal(at('resigned', 5, 3, 60), null); assert.equal(reason(null), null);
});
test('the picture is cut round the face, inside the photograph, in the shape of the frame', () => {
  for (const [W, H, aspect] of [[1100, 700, 2.5], [900, 1100, 1.2], [1100, 700, 0.8]]) for (const at of [{ x: 0.5, y: 0.45 }, { x: 0.12, y: 0.15 }, { x: 0.9, y: 0.85 }]) {
    const c = crop(W, H, aspect, { at }); assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= W + 1e-6 && c.y + c.h <= H + 1e-6); assert.ok(Math.abs(c.w / c.h - aspect) < 1e-6);
    assert.ok(at.x * W >= c.x && at.x * W <= c.x + c.w && at.y * H >= c.y && at.y * H <= c.y + c.h, 'the face is in it'); }
  const heads = [[0.1, 0.1], ...Array.from({ length: 12 }, (_, i) => [0.7 + i * 0.01, 0.6])], c = crop(1000, 800, 1.6, { heads });
  assert.ok(c.w < 700 && c.x + c.w > 780, 'close in on the crowd');
});
test('a photograph belongs to the headline: its own stop, then somebody it names, and nobody else', () => {
  const cards = [{ who: 0, stop: 'W1S1', week: 1 }, { who: 4, stop: 'W2S1', week: 2 }, { who: 4, stop: 'W3S1', week: 3 }], stops = [{ id: 'W1S1', card: { did: { refs: ['E1', 'E2'] } } }];
  assert.equal(choose({ headline: { refs: ['E2'], people: [4] } }, cards, stops).stop, 'W1S1'); assert.equal(choose({ headline: { refs: ['E9'], people: [] }, lead: { people: [4] } }, cards, stops).stop, 'W3S1');
  assert.equal(choose({ headline: { refs: ['E9'], people: [7] } }, cards, stops), null); assert.equal(choose({ headline: null }, cards, stops), null);
  assert.equal(captionOf({ who: 0, week: 1, day: 0 }), 'Nessa Crake, Monday of week 1'); assert.equal(captionOf({ who: -1, week: 3, day: 0 }), 'Port Verbatim, Monday of week 3');
});
test('the tiles of a card count what the log says, day by day, and are left out when nothing spread', () => {
  const by = [1, 1, 4, 9, 9, 20, 32], log = { ask: (q) => by[q.where.d[1] - q.where.d[0]] };
  const claim = (d, value = 32) => ({ fills: { who: { value, form: { unit: 'person' }, q: { k: 'X', get: 'distinct', of: 'who', where: { d } } } } });
  assert.deepEqual(spreadOf(claim([21, 27]), log), [{ n: 1, day: 0 }, { n: 4, day: 2 }, { n: 32, day: 6 }]);
  assert.deepEqual(spreadOf(claim(21), log), []); assert.deepEqual(spreadOf(claim([21, 27], 40), log), [], 'the log and the sentence differ'); assert.deepEqual(spreadOf(null, log), []);
});
test('the picture to keep breaks its lines inside the page, and a word without end is cut', () => {
  const size = (t) => t.length * 10; assert.deepEqual(wrap('one two three', 80, size), ['one two', 'three']); assert.ok(wrap('x'.repeat(50), 100, size).every((l) => size(l) <= 100)); assert.deepEqual(wrap('', 100, size), []);
});
test('in week one Claude is offered where the clerk refused, and only there', async () => {
  const host = fakeHost(), c = { status: 'ready', asked: 0, consult: async () => { c.asked++; return { ok: true, reading: await host.send('take', { reply: {}, text: 'be nice to each other' }) }; } };
  const saves = createSaves({ store: () => fakeStore(), hot: () => null }), g = createGame({ host, saves, check: yes, now: () => 1000, claude: c }); await g.do('loaded'); await g.begin({ code: 1234 });
  await g.do('write'); await g.do({ do: 'type', text: 'No noise after eight' }); await g.do('read'); assert.equal(g.state.claude, 'off');
  await g.do('reword'); await g.do({ do: 'type', text: 'be nice to each other' }); await g.do('read'); assert.equal(g.state.screen, 'offers'); assert.equal(g.state.week, 1); assert.equal(g.state.claude, 'ready');
  await g.do('consult'); assert.equal(c.asked, 1); assert.equal(g.state.claude, 'slip'); assert.ok(g.state.reading.offers.length, 'the clerk’s own offers are still there');
});
test('what the camera looks at between two cards gets a caption: director and page are joined', async () => {
  const { readFileSync } = await import('node:fs'), read = (f) => readFileSync(new URL(`../../game/${f}`, import.meta.url), 'utf8');
  assert.match(read('show/director.js'), /onLook\(\{ \.\.\.s\.look, slot: s\.from, ms: s\.ms \}\)/); assert.match(read('main.js'), /onLook: told\b/); assert.match(read('main.js'), /function told\(\{ ref, ms \}\)/);
});
