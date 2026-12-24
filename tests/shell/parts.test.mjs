// node --test "tests/shell/*.test.mjs"   Saves, town codes, and the page's end of the worker.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createSaves, decode, encode } from '../../game/shell/save.js';
import { bindTown, parseTown, randomTown, seedOf, writeTown } from '../../game/shell/town-code.js';
import { createHostClient } from '../../game/shell/host-client.js';
import { fakeStore } from './fake-host.mjs';

const run = (code, more = {}) => ({ code, screen: 'writing', stop: 0, draft: 'half a la', reading: null, history: [], hashes: [], ...more });
test('saves: round trip, four towns kept, the newest found', () => {
  const store = fakeStore(), s = createSaves({ store: () => store, hot: () => null }); for (let c = 1001; c <= 1006; c++) s.put(run(c));
  assert.equal(store.map.size, 4); assert.equal(s.latest().code, 1006); assert.equal(s.get(1001), null); assert.equal(s.torn, false);
  const t = createSaves({ store: () => store, hot: () => null }); assert.equal(t.latest().draft, 'half a la'); t.put(run(1004)); assert.equal(createSaves({ store: () => store }).latest().code, 1004, 'counting carries on');
  t.drop(1004); assert.equal(t.get(1004), null);
});
test('saves: junk is refused, and said', () => {
  for (const bad of ['', 'x', 'a|{}', encode({ v: 1 }), encode({ ...run(1234), v: 2, n: 1 }), encode({ ...run(1234), v: 1, n: 1, history: [{ sheet: 'x' }] }), encode({ ...run(1234), v: 1, n: 1, draft: 'x'.repeat(401) }), encode({ ...run(1234), v: 1, n: 1, screen: 'bank' })]) assert.equal(decode(bad), null, bad);
  const s = createSaves({ store: () => fakeStore({ 'lotl.v1.town-1234': 'zz|{"v":1}' }), hot: () => null }); assert.equal(s.get(1234), null); assert.equal(s.torn, true); assert.equal(s.latest(), null);
});
test('saves: blocked storage plays on, a full one makes room, settings last', () => {
  const s = createSaves({ store: () => { throw new Error('blocked'); }, hot: () => null }); assert.equal(s.put(run(1234)), false); assert.equal(s.persistent, false); assert.equal(s.get(1234).draft, 'half a la');
  const store = fakeStore(), set = store.setItem; store.setItem = (k, v) => { if (store.map.size > 1 && !store.map.has(k)) throw new Error('full'); set(k, v); };
  const f = createSaves({ store: () => store, hot: () => null }); for (const c of [1001, 1002, 1003]) assert.equal(f.put(run(c)), true); assert.equal(f.latest().code, 1003);
  f.settings = { sound: false, text: 1.5, junk: 1 }; assert.deepEqual({ ...f.settings }, { sound: false, motion: true, text: 1.5, claude: true });
  const g = fakeStore(), a = createSaves({ store: () => g }); a.settings = { motion: false }; assert.equal(createSaves({ store: () => g }).settings.motion, false);
});
test('saves: claude.hot gets the newest words at once, and gives them back once', () => {
  let ask; const s = createSaves({ store: () => fakeStore(), hot: () => ({ snapshot: (f) => { ask = f; }, ready: (f) => { f({}); f({}); } }) }); let n = 0; s.boot((r) => { n++; assert.equal(r, null); }); assert.equal(n, 1);
  assert.deepEqual(ask(), {}); s.later(() => s.put(run(2345, { draft: 'typed just now' }))); const kept = ask(); let back; createSaves({ store: () => { throw 0; }, hot: () => ({ data: kept }) }).boot((r) => { back = r; }); assert.equal(back.draft, 'typed just now');
  createSaves({ store: () => null, hot: () => { throw 0; } }).boot((r) => { back = r; }); assert.equal(back, null);
});
test('saves: a host that never answers does not hold the game', async () => { const r = await new Promise((ok) => createSaves({ store: () => null, hot: () => ({ ready: () => {} }) }).boot(ok, 20)); assert.equal(r, null); });

test('town codes and test options', () => {
  assert.deepEqual(parseTown('#town-1234'), { code: 1234, flags: {} }); assert.deepEqual(parseTown('#town-1234-test-phone-skip'), { code: 1234, flags: { test: true, tier: 'phone', skip: true } });
  assert.deepEqual(parseTown('#town-1234-at-2-40-stalls-still').flags, { at: { week: 2, slot: 40, shot: 'stalls' }, still: true }); assert.deepEqual(parseTown('#town-1234-at-2-40').flags.at, { week: 2, slot: 40, shot: null });
  for (const h of ['', null, '#town-12', '#town-0999', '#town-12345', '#elsewhere', '#<script>']) assert.equal(parseTown(h).code, null, String(h)); assert.equal(parseTown('#built').flags.built, true);
  assert.deepEqual(parseTown('#town-5000', '?test&tier=high&at=2,40&shot=stalls&claude=off').flags, { test: true, noclaude: true, tier: 'high', at: { week: 2, slot: 40, shot: 'stalls' } });
  for (let i = 0; i < 200; i++) { const f = randomTown(false, true), a = randomTown(false), b = randomTown(true); assert.ok(f >= 1000 && f < 3000 && a >= 3000 && a < 5000 && b >= 5000 && b < 10000); } assert.notEqual(seedOf(1234) >>> 8, seedOf(1235) >>> 8);
});
test('the address: options stripped, #built left alone, a friend\'s link heard', () => {
  const loc = { hash: '#town-1234-test', replace(h) { this.hash = h; } }; writeTown(1234, loc); assert.equal(loc.hash, '#town-1234'); loc.hash = '#built'; writeTown(1234, loc); assert.equal(loc.hash, '#built');
  const target = new EventTarget(), heard = [], off = bindTown((c) => heard.push(c), { loc, target }), fire = (h) => { loc.hash = h; target.dispatchEvent(new Event('hashchange')); }; fire('#town-2000'); fire('#built'); off(); fire('#town-3000'); assert.deepEqual(heard, [2000]);
});

const say = (w, m) => queueMicrotask(() => w.onmessage?.({ data: m }));
test('the worker: replies, pushes, errors, a crash, a restart', async () => {
  const all = []; class W { constructor() { all.push(this); } postMessage(m) { this.last = m; if (m.op === 'ok') say(this, { id: m.id, ok: true, value: m.args }); if (m.op === 'no') say(this, { id: m.id, ok: false, error: 'why' }); } terminate() { this.dead = true; } }
  const c = createHostClient({ Worker: W, url: 'x' }), heard = []; c.on((m) => heard.push(m.push)); assert.deepEqual(await c.send('ok', { a: 1 }), { a: 1 }); await assert.rejects(c.send('no'), /why/); all[0].onmessage({ data: { push: 'progress', done: 1 } });
  const hung = c.send('hang'); all[0].onerror({ message: 'boom' }); await assert.rejects(hung, /boom/); assert.deepEqual(heard, ['progress', 'crashed']); await assert.rejects(c.send('ok'), /not running/); assert.ok(all[0].dead);
  c.restart(); assert.equal(await c.send('ok', 5), 5); assert.equal(all.length, 2); c.dispose(); await assert.rejects(c.send('ok'));
});
test('a worker that cannot start, says nothing, or does not exist: the page does the work', async () => {
  class Throws { constructor() { throw new Error('SecurityError'); } } class Errors { constructor() { setTimeout(() => this.onerror({}), 5); } postMessage() {} terminate() {} } class Mute { postMessage() {} terminate() {} }
  for (const Worker of [Throws, Errors, Mute, undefined]) { const c = createHostClient({ Worker, url: 'x', patience: 30 }); await assert.rejects(c.send('no such op'), /.+/); assert.equal(c.mode, 'page'); c.dispose(); }
});
