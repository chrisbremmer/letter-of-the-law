// node --test "tests/shell/*.test.mjs"   What wave 2 asks of the controller: the film, the statute book, the sentence-builder, the
// newspaper and live Claude. The worker is a stand-in.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame } from '../../game/shell/game.js';
import { createSaves } from '../../game/shell/save.js';
import { fakeHost, fakeStore } from './fake-host.mjs';

const yes = () => ({ ok: true, bad: [] }), WEEK = [{ do: 'ticket', i: 0 }, 'seal', 'cried', 'ended', 'next'];
async function open({ store = fakeStore(), host = fakeHost(), claude = null, edition = null, film = false, check = yes } = {}) {
  const saves = createSaves({ store: () => store, hot: () => null }), game = createGame({ host, saves, check, claude, edition, now: () => 1000 });
  await game.do('loaded'); await game.begin({ code: 1234, save: saves.get(1234), film });
  return { game, saves, store, host, go: async (...list) => { for (const a of list) await game.do(a); return game.state; } };
}

test('the film is for a new town that asks for it, and the pen follows', async () => {
  assert.equal((await open()).game.state.screen, 'problem');
  const t = await open({ film: true }); assert.equal(t.game.state.screen, 'opening'); assert.equal((await t.go('ended')).screen, 'writing');
  const store = fakeStore(); const u = await open({ store, film: true }); await u.go('skip', { do: 'type', text: 'No cake' }); u.saves.flush();
  assert.equal((await open({ store, film: true })).game.state.screen, 'writing', 'a returning player never sees it');
  assert.equal(u.saves.seen, false); u.saves.see(); assert.equal((await open({ store })).saves.seen, true);
});
test('a change laid from the statute book leaves its name out of the law box', async () => {
  const t = await open(); await t.go('write');
  const s = await t.game.propose({ typed: 'Repeal: ‘Two shillings for every rat.’', toWit: null, rules: [], changes: [{ op: 'repeal', find: { id: 'L0' } }], via: 'builder', keepBoth: false });
  assert.equal(s.screen, 'change'); assert.equal(s.draft, ''); assert.equal(s.reading.sheet.via, 'builder');
});
test('a mend pinned for Monday survives a change made from the book', async () => {
  const t = await open(); await t.go('write', { do: 'ticket', i: 0 }, 'seal', 'cried', { do: 'arrive', stop: 0 }, { do: 'mend', stop: 'W1S1' }, { do: 'mend', stop: 'W1S1', i: 0 }, 'next', 'ended', 'next');
  assert.equal(t.game.state.pinned.text, 'Nobody may let a rat go.');
  await t.go('write', 'reword'); await t.game.propose({ typed: 'Repeal', toWit: null, rules: [], changes: [{ op: 'repeal', find: { id: 'L0' } }], via: 'builder', keepBoth: false });
  assert.ok((await t.go('reword')).pinned); const s = await t.go({ do: 'mend', pinned: true }); assert.deepEqual(s.reading.sheet.rules, s.pinned.sheet.rules);
  assert.equal((await t.go('seal', 'cried')).pinned, null);
});
test('one word of the sentence: a tray, a change, and the other rules stay', async () => {
  const t = await open(); await t.go('write', { do: 'type', text: 'No noise after eight' }, 'read');
  let s = await t.go({ do: 'open', panel: 'tray', id: 'act' }); assert.equal(s.panel.data.length, 2); assert.equal(t.host.calls.at(-1).op, 'choices');
  s = await t.go({ do: 'build', slot: 'act', value: 'sell' }); assert.equal(s.panel, null); assert.equal(s.reading.source, 'builder'); assert.equal(s.reading.sheet.rules[0].act, 'sell'); assert.equal(s.draft, 'No noise after eight');
  const two = [...s.reading.sheet.rules, { do: 'ban', act: 'gamble' }]; await t.go('reword'); await t.game.propose({ typed: 'two laws', toWit: null, rules: two, changes: [], via: 'typed', keepBoth: false });
  s = await t.go({ do: 'build', slot: 'act', value: 'buy' }); assert.deepEqual(s.reading.sheet.rules.map((r) => r.act), ['buy', 'gamble']);
  await t.go('reword'); const before = t.game.state; await t.go({ do: 'build', slot: 'act', value: 'buy' }); assert.equal(t.game.state, before, 'not on this screen');
});
test('from the middle of a run to another town, without an ending in between', async () => {
  const t = await open(), seen = []; t.game.on((s) => seen.push(s.screen)); await t.go('write', { do: 'quit', kind: 'new' });
  assert.notEqual(t.game.state.code, 1234); assert.equal(t.game.state.screen, 'problem'); assert.ok(!seen.includes('ending'));
});
test('the newspaper comes after the ending, without the lines that cannot be proved', async () => {
  const line = (id) => ({ line: id, text: id, frame: id, fills: {}, when: [], refs: ['E1'], people: [] });
  const paper = { headline: line('head'), lead: line('bad'), pairs: [{ wrote: 'x', did: line('did') }], best: null, correction: null, ads: [line('bad'), line('ad')], verdict: line('said'), hook: null, later: [], copyText: 'words' };
  const check = (c) => ({ ok: c.line !== 'bad', bad: ['no'] }), edition = async () => ({ ready: async () => {}, compose: (o) => { assert.ok(o.log && o.book && o.ending); return paper; } });
  const t = await open({ edition, check }); await t.go('resign'); assert.equal(t.game.state.screen, 'ending'); await new Promise((r) => setTimeout(r, 5));
  const p = t.game.state.paper; assert.equal(p.headline.text, 'head'); assert.equal(p.lead, null); assert.deepEqual(p.ads.map((x) => x.text), ['ad']); assert.equal(p.copyText, 'words');
  const u = await open({ edition: async () => { throw new Error('offline'); } }); await u.go('resign'); await new Promise((r) => setTimeout(r, 5)); assert.deepEqual(u.game.state.paper.pairs, []); assert.equal(u.game.stats.errors, 1);
});

// ---- live Claude ------------------------------------------------------------------------------------------------------------
const desk = (answer) => { const c = { status: 'ready', asked: [], consult: (q) => { c.asked.push(q); return answer(q); } }; return c; };
const good = (host) => async () => ({ ok: true, reading: await host.send('take', { reply: {}, text: 'be nice to each other' }) });
const toWeekTwo = async (t) => t.go('write', ...WEEK, 'write', { do: 'type', text: 'be nice to each other' }, 'read');

test('in week one only where the clerk has no reading; never when it is switched off or away', async () => {
  const host = fakeHost(), c = desk(good(host)), t = await open({ host, claude: c }); await t.go('write', { do: 'type', text: 'No noise after eight' }, 'read');
  assert.equal(t.game.state.claude, 'off'); await t.go('consult'); assert.equal(c.asked.length, 0); await t.go('seal', 'cried', 'ended', 'next', 'write', { do: 'type', text: 'be nice' }, 'read');
  assert.equal(t.game.state.claude, 'ready'); assert.equal((await t.go({ do: 'set', key: 'claude', value: false })).claude, 'off'); await t.go('consult'); assert.equal(c.asked.length, 0);
  await t.go({ do: 'set', key: 'claude', value: true }); c.status = 'absent'; t.game.lend(c); assert.equal(t.game.state.claude, 'off');
});
test('his answer is a slip beside the sheet, and becomes the sheet only when it is used', async () => {
  const host = fakeHost(), t = await open({ host, claude: desk(good(host)) }); await toWeekTwo(t); const sheet = t.game.state.reading;
  const s = await t.go('consult'); assert.equal(s.claude, 'slip'); assert.equal(s.reading, sheet); assert.equal(s.slip.source, 'claude'); assert.equal(s.screen, 'offers');
  const u = await t.go('useClaude'); assert.equal(u.reading.source, 'claude'); assert.equal(u.screen, 'reading'); assert.equal(u.slip, null); assert.equal(u.claude, 'off', 'not twice for the same words');
});
test('a slow answer can be left, and leaving the reading withdraws the question', async () => {
  const host = fakeHost(), c = desk((q) => new Promise((ok) => { q.onPhase('thinking'); q.onPhase('slow'); q.signal.addEventListener('abort', () => ok({ ok: false, code: 'cancelled', next: 'quiet' })); }));
  const t = await open({ host, claude: c }); await toWeekTwo(t); let p = t.game.do('consult'); assert.equal(t.game.state.claude, 'slow'); await t.go('useClaude'); await p; assert.equal(t.game.state.claude, 'off'); assert.equal(t.game.state.screen, 'offers');
  await t.go('reword', { do: 'type', text: 'be nicer to each other' }, 'read'); p = t.game.do('consult'); await t.go({ do: 'offer', i: 0 }); await p; assert.equal(t.game.state.slip, null); assert.ok(c.asked[1].signal.aborted);
  await t.go('seal', 'cried'); assert.equal(t.game.state.screen, 'playing');
});
test('a failure says nothing and leaves the sheet alone', async () => {
  for (const [next, claude] of [['local', 'off'], ['again', 'ready']]) {
    const t = await open({ claude: desk(async () => ({ ok: false, code: 'x', next })) }); await toWeekTwo(t); const r = t.game.state.reading; const s = await t.go('consult'); assert.equal(s.reading, r); assert.equal(s.claude, claude); assert.equal(s.note, null); }
});
