// node --test "tests/shell/*.test.mjs"   The controller against a stand-in worker: every screen, every reload, every failure.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, drive } from '../../game/shell/game.js';
import { createSaves } from '../../game/shell/save.js';
import { weekResult } from '../fixtures/week.mjs';
import { fakeHost, fakeStore } from './fake-host.mjs';

const yes = () => ({ ok: true, bad: [] });
async function open({ store = fakeStore(), host = fakeHost(), code = 1234, check = yes, load = true } = {}) {
  const saves = createSaves({ store: () => store, hot: () => null }), game = createGame({ host, saves, check, now: () => 1000 });
  if (load) await game.do('loaded'); await game.begin({ code, save: saves.get(code) });
  return { game, saves, store, host, go: async (...list) => { for (const a of list) await game.do(a); return game.state; } };
}
const sealTicket = ['write', { do: 'ticket', i: 0 }, 'seal'];
const again = (t, host = fakeHost()) => { t.saves.flush(); return open({ store: t.store, host }); };

test('a new town waits for both the picture and the prologue', async () => {
  const t = await open({ load: false }); assert.equal(t.game.state.screen, 'curtain'); assert.ok(t.game.state.monday);
  assert.equal((await t.go('loaded')).screen, 'problem'); assert.ok(Object.isFrozen(t.game.state));
});
test('one week: ticket, seal, three stops, Sunday, Monday', async () => {
  const t = await open(); let s = await t.go('write', { do: 'ticket', i: 0 });
  assert.equal(s.screen, 'change'); assert.equal(s.offer, 0); assert.equal(s.draft, 'Stop paying for rats.');
  const sealed = t.game.do('seal'); assert.equal(t.game.state.screen, 'sealing'); await sealed; assert.equal(t.game.state.screen, 'sealing', 'the crier is still reading');
  s = await t.go('cried'); assert.equal(s.screen, 'playing'); assert.equal(s.stops.length, 3); assert.equal(s.draft, '');
  for (let i = 0; i < 3; i++) { s = await t.go({ do: 'arrive', stop: i }); assert.equal(s.screen, 'card'); assert.equal(s.stop, i); s = await t.go('next'); }
  assert.equal((await t.go({ do: 'arrive', stop: 1 })).screen, 'playing', 'a stop already seen'); s = await t.go('ended'); assert.equal(s.screen, 'sunday'); assert.ok(s.sunday.got.text);
  assert.equal(t.game.stats.firstConsequenceMs, 1000);
  s = await t.go('next'); assert.equal(s.screen, 'problem'); assert.equal(s.week, 2); assert.equal(s.result, null); assert.equal(t.game.weeks.length, 1);
});
test('the crier may finish first', async () => {
  let let_go; const host = fakeHost({ gate: (op) => (op === 'seal' ? new Promise((r) => { let_go = r; }) : null) }), t = await open({ host });
  await t.go('write', { do: 'ticket', i: 0 }); const p = t.game.do('seal'); await t.go('cried'); assert.equal(t.game.state.screen, 'sealing'); let_go(); await p; assert.equal(t.game.state.screen, 'playing');
});
test('actions the screen does not allow do nothing', async () => {
  const t = await open(), before = t.game.state;
  for (const a of ['seal', 'next', 'ended', 'cried', 'read', 'leave', 'reword', 'again', 'skip', 'consult', 'nonsense', '__proto__', null, {}, { do: 'arrive', stop: 0 }, { do: 'type', text: 'x' }, { do: 'open', panel: 'tray' }, { do: 'open', panel: 'person', id: 'x' }]) assert.equal(await t.game.do(a), before, JSON.stringify(a));
});
test('each status of a reading opens its own screen, and an offer keeps the typed words', async () => {
  const t = await open(); await t.go('write');
  assert.equal((await t.go({ do: 'type', text: 'No noise after eight' }, 'read')).screen, 'reading'); assert.equal((await t.go('reword')).draft, 'No noise after eight');
  assert.equal((await t.go({ do: 'type', text: 'make it one shilling' }, 'read')).screen, 'change'); await t.go('reword');
  let s = await t.go({ do: 'type', text: 'be nice to each other' }, 'read'); assert.equal(s.screen, 'offers'); const { text, sheet } = s.reading.offers[0];
  s = await t.go({ do: 'offer', i: 0 }); assert.equal(s.screen, 'reading'); assert.equal(s.reading.sheet.toWit, sheet.toWit); assert.equal(s.reading.sheet.typed, 'be nice to each other'); assert.ok(text); assert.ok(s.reading.did.length, 'the other offers stay in reach');
  assert.equal((await t.go({ do: 'keepBoth', on: true })).reading.sheet.keepBoth, true);
  assert.equal((await t.go('reword', { do: 'type', text: 'x'.repeat(900) })).draft.length, 400);
});
test('a newer question wins, and a dead clerk still leaves something to seal', async () => {
  const waits = [], host = fakeHost({ gate: (op) => (op === 'read' ? new Promise((r) => waits.push(r)) : null) }), t = await open({ host }); await t.go('write');
  await t.go({ do: 'type', text: 'first' }); const a = t.game.do('read'); await t.go({ do: 'type', text: 'second' }); const b = t.game.do('read');
  waits[0](); await a; assert.equal(t.game.state.screen, 'writing'); waits[1](); await b; assert.equal(t.game.state.reading.typed, 'second');
  await t.go('reword'); host.fail('read'); const c = t.game.do('read'); waits[2](); await c; assert.equal(t.game.state.screen, 'offers'); assert.equal(t.game.state.reading.offers.length, 3);
});
test('a second law, half typed, waits in the box until Monday', async () => {
  const t = await open(); await t.go('write', { do: 'type', text: 'No cake on Sundays' }, { do: 'ticket', i: 1 }); assert.equal(t.game.state.draft, 'No cake on Sundays');
  await t.go('seal', 'cried', 'ended', 'next'); assert.equal(t.game.state.draft, 'No cake on Sundays');
});
test('leaving it alone seals nothing and keeps the draft', async () => {
  const t = await open(); await t.go('write', { do: 'type', text: 'half a la' }, 'leave', 'cried'); assert.equal(t.host.calls.at(-1).args.sheet, null); assert.equal(t.game.state.draft, 'half a la'); assert.equal(t.game.state.screen, 'playing');
});
test('reload on every screen: same screen, words, weeks and hashes', async () => {
  const path = [['problem', []], ['writing', ['write', { do: 'type', text: 'No noise after ei' }]], ['reading', ['read']], ['offers', ['reword', { do: 'type', text: 'be nice' }, 'read']], ['change', ['reword', { do: 'type', text: 'make it one shilling' }, 'read']],
    ['playing', ['seal', 'cried']], ['card', [{ do: 'arrive', stop: 0 }]], ['playing', ['next']], ['card', [{ do: 'arrive', stop: 1 }]], ['sunday', ['next', 'ended']], ['problem', ['next']]];
  let t = await open(); await t.go(...sealTicket, 'cried', 'ended', 'next');
  for (const [screen, acts] of path) {
    const s = await t.go(...acts); assert.equal(s.screen, screen); const hashes = t.game.weeks.map((w) => w.hash), events = t.game.weeks.length;
    t = await again(t); const r = t.game.state; assert.equal(r.fault, null); assert.equal(r.screen, screen, `reload on ${screen}`); assert.equal(r.draft, s.draft); assert.equal(r.stop, s.stop); assert.equal(r.week, s.week); assert.equal(r.note, null);
    assert.deepEqual(t.game.weeks.map((w) => w.hash), hashes); assert.equal(t.game.weeks.length, events); assert.deepEqual(r.reading?.sheet, s.reading?.sheet); assert.equal(r.stops.length, s.stops.length);
    for (const w of t.game.weeks) for (const c of w.stops) assert.ok(t.game.log.get(c.card.who.refs[0]), 'a claim printed before still opens');
  }
});
test('reload between the seal and the week seals the same sheet again', async () => {
  let stuck = true; const host = fakeHost({ gate: (op) => (op === 'seal' && stuck ? new Promise(() => {}) : null) }), t = await open({ host });
  await t.go('write', { do: 'ticket', i: 0 }); const sheet = t.game.state.reading.sheet; t.game.do('seal'); await null; stuck = false;
  const u = await again(t); assert.deepEqual(u.host.calls.find((c) => c.op === 'seal').args.sheet, sheet); assert.equal(u.game.state.screen, 'sealing'); assert.equal((await u.go('cried')).screen, 'playing');
  t.game.state.screen === 'sealing' || assert.fail(); const v = await open(); await v.go('write'); v.host.calls.length = 0;
});
test('reload with the week come but the crier still reading goes straight to the week', async () => { const t = await open(); await t.go(...sealTicket); assert.equal(t.game.state.screen, 'sealing'); assert.equal((await again(t)).game.state.screen, 'playing'); });
test('a changed simulation is admitted once', async () => {
  const t = await open(); await t.go(...sealTicket, 'cried', 'ended', 'next'); const u = await again(t, fakeHost({ salt: 'new' })); assert.match(u.game.state.note, /recopied/); assert.equal(u.game.weeks.length, 1);
  assert.equal((await again(u, fakeHost({ salt: 'new' }))).game.state.note, null);
});
test('a patch picked during the week becomes Monday\'s reading, also after a reload', async () => {
  let t = await open(); await t.go(...sealTicket, 'cried', { do: 'arrive', stop: 0 }, { do: 'mend', stop: 0 }); assert.equal(t.game.state.panel.data.length, 1); assert.equal(t.host.calls.at(-1).args.stopId, t.game.state.stops[0].id);
  let s = await t.go({ do: 'mend', stop: 0, i: 0 }); assert.equal(s.panel, null); assert.equal(s.pinned.text, 'Nobody may let a rat go.'); t = await again(t); assert.equal(t.game.state.screen, 'card');
  s = await t.go('next', 'ended', 'next', 'write'); assert.equal(s.screen, 'reading'); assert.equal(s.reading.sheet.via, s.pinned.sheet.via); await t.go('seal'); assert.equal(t.game.state.pinned, null);
});
test('the person card stops at the hour on stage', async () => {
  const t = await open(); await t.go(...sealTicket, 'cried'); t.game.at(2.9); let d = (await t.go({ do: 'open', panel: 'person', id: 0 })).panel.data;
  assert.equal(d.doing.act, 'sleep'); assert.ok(!d.log.items.some((e) => e.k === 'RELEASE')); t.game.at(3.1); d = (await t.go({ do: 'open', panel: 'person', id: 0 })).panel.data;
  assert.equal(d.doing.act, 'release'); assert.equal(d.today, t.game.state.result.play.money[0]); assert.equal(d.name, 'Nessa Crake'); assert.equal((await t.go('close')).panel, null);
  assert.equal((await t.go({ do: 'open', panel: 'claim', id: weekResult().stops[0].card.who.refs[0] })).panel.data.length, 1); t.host.fail('about'); assert.equal((await t.go({ do: 'open', panel: 'person', id: 3 })).panel, null);
});
test('a claim the log does not prove is not shown', async () => {
  const t = await open({ check: (c) => ({ ok: c.line !== 'card.up' && c.refs[0] !== weekResult().stops[1].card.who.refs[0], bad: ['no'] }) }); await t.go(...sealTicket); const { stops } = t.game.state;
  assert.equal(stops.length, weekResult().stops.length - 1); assert.equal(stops[0].card.up, null); assert.ok(t.game.stats.badClaims >= 2);
});
test('a failed week brings the curtain, then the town back; a law that jams twice returns to the desk', async () => {
  const t = await open(); await t.go('write', { do: 'ticket', i: 0 }); t.host.fail('seal', 2); await t.go('seal'); assert.equal(t.game.state.fault.op, 'seal'); assert.equal((await t.go('seal')).fault.op, 'seal');
  await t.game.recover(); assert.equal(t.host.restarts, 1); assert.equal(t.game.state.fault.op, 'seal'); await t.game.recover(); const s = t.game.state; assert.equal(s.fault, null); assert.equal(s.screen, 'change'); assert.match(s.note, /desk/); assert.ok(s.reading.sheet);
  await t.go('seal', 'cried', 'ended'); t.host.fail('monday'); await t.go('next'); assert.equal(t.game.state.fault.op, 'monday'); await t.game.recover(); assert.equal(t.game.state.screen, 'sunday');
});
test('a boot that fails can be tried again, and a dead worker is noticed', async () => {
  const host = fakeHost(); host.fail('boot'); const t = await open({ host }); assert.equal(t.game.state.fault.op, 'boot'); await t.game.recover(); assert.equal(t.game.state.screen, 'problem');
  host.push({ push: 'crashed', text: 'gone' }); assert.equal(t.game.state.fault.op, 'worker'); await t.game.recover(); assert.equal(t.game.state.screen, 'problem');
});
test('a whole term with a scripted player, its ending, a reload there, and another town', async () => {
  const t = await open(); let n = 0; const seen = []; const out = await drive(t.game, { name: 'mixed', decide: (v) => { seen.push(v); return [{ type: 'ticket', i: 1 }, { type: 'text', text: 'be nice', pick: 'first' }, { type: 'short', short: 'ban breed rat' }, { type: 'none' }, { type: 'text', text: '' }][n++]; } });
  assert.equal(out.weeks.length, 5); assert.equal(out.hashes.length, 5); assert.equal(out.ending.how, 'survived'); assert.equal(out.refusals, 1); assert.deepEqual(out.claims.bad, []); assert.ok(out.claims.total > 20); assert.equal(seen[1].last.stops.length, 3); assert.equal(t.game.stats.errors, 0);
  const u = await again(t); assert.equal(u.game.state.screen, 'ending'); assert.equal(u.game.weeks.length, 5);
  assert.equal((await u.go({ do: 'again', kind: 'ten' })).screen, 'problem'); assert.ok(u.game.state.code >= 5000); assert.equal(u.game.weeks.length, 0);
});
test('resigning ends the term and survives a reload', async () => { const t = await open(); await t.go(...sealTicket, 'cried', 'ended', 'next', 'resign'); assert.equal(t.game.state.ending.how, 'resigned'); const u = await again(t); assert.equal(u.game.state.screen, 'ending'); assert.equal(u.game.state.ending.how, 'resigned'); assert.equal(u.game.weeks.length, 1); });
test('a law can be spared from a change, and given back', async () => {
  const t = await open(); await t.go('write', { do: 'ticket', i: 0 }); const whole = t.game.state.reading.sheet.changes; assert.equal((await t.go({ do: 'spare', law: 'L0', on: true })).reading.sheet.changes.length, whole.length, 'nothing would be left, so refused');
  assert.equal((await t.go({ do: 'spare', law: 'L9', on: true })).reading.sheet.changes[0].find.id, 'L0'); assert.deepEqual((await t.go({ do: 'spare', law: 'L9', on: false })).reading.sheet.changes, whole);
});
