// node --test proto/platform/platform.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createClerk, createCrier, splitLines, CODES } from './claude-bridge.js';
import { createFakeClaude } from './fake-claude.js';
import { createSaves, decode, encode, newer } from './save.js';
import { parseTown, seedOf } from './seed.js';
import { createSim } from './sim-core.js';

const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
const advance = async (ms, step = 250) => { for (let t = 0; t < ms; t += step) { mock.timers.tick(Math.min(step, ms - t)); await flush(); } };
const clock = (t) => { mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 }); t.after(() => mock.timers.reset()); };
const clerkFor = (cfg) => { const f = createFakeClaude(cfg); return { f, clerk: createClerk({ claude: () => f.claude }) }; };
const DOCUMENTED = ['invalid_request', 'prompt_too_large', 'images_unavailable', 'tools_unavailable', 'image_rejected', 'cancelled', 'not_granted', 'session_expired', 'sampling_disabled', 'not_declared', 'rate_limited', 'refused', 'empty_completion', 'invalid_json', 'upstream_error', 'capability_disabled', 'capability_removed', 'transform_error', 'queue_overflow'];

test('no window.claude at all: absent at once', async () => {
  const c = createClerk({ claude: () => undefined });
  assert.equal(c.status, 'absent'); assert.deepEqual(await c.ask('x'), { ok: false, code: 'absent', next: 'local' });
});
test('use() that takes 65 s to say null holds a law up for one second only', async (t) => {
  clock(t); const { clerk } = clerkFor({ sample: { absent: true, useDelay: 65000 } });
  let r; clerk.ask('law').then((x) => { r = x; });
  await advance(750); assert.equal(r, undefined); await advance(500); assert.equal(r.code, 'pending'); assert.equal(r.next, 'local');
  await advance(65000); assert.equal(clerk.status, 'absent');
});
test('60 s of silence: phases in order, then the answer; nothing times out', async (t) => {
  clock(t); const { clerk } = clerkFor({ sample: { script: [{ delay: 60000, chunks: ['{"a":', '1}'], every: 9000 }] } });
  const phases = [], texts = []; let r; clerk.ask('law', { json: true, onPhase: (p) => phases.push(p), onText: (x) => texts.push(x) }).then((x) => { r = x; });
  await advance(59000); assert.deepEqual(phases, ['thinking', 'slow', 'verySlow']); assert.equal(r, undefined);
  await advance(20000); assert.deepEqual(r, { ok: true, value: { a: 1 } });
  assert.deepEqual(phases.slice(3), ['writing', 'stalled', 'stalled']); assert.deepEqual(texts, ['{"a":', '{"a":1}']);
});
test('every documented code maps to a plan, is never retried, and hides only when it should', async (t) => {
  for (const code of DOCUMENTED) {
    assert.ok(CODES.includes(code), code);
    const { f, clerk } = clerkFor({ sample: { script: [{ chunks: ['half'], error: { code, message: 'm' } }] } });
    await clerk.settled; const r = await clerk.ask('x');
    assert.equal(r.ok, false); assert.equal(r.code, code); assert.equal(f.log.asks, 1, 'no retry');
    assert.equal(clerk.status === 'off', ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(code), code);
    assert.equal(r.text, code === 'refused' ? '' : 'half');
  }
});
test('strange failures become upstream_error', async () => {
  for (const error of [undefined, null, 'boom', new Error('x'), { code: 'brand_new' }, { code: 'toString' }]) {
    const { clerk } = clerkFor({ sample: { script: [{ error }] } }); await clerk.settled;
    assert.equal((await clerk.ask('x')).code, 'upstream_error');
  }
  const c = createClerk({ claude: () => ({ use: async () => () => { throw new Error('sync'); } }) }); await c.settled;
  assert.equal((await c.ask('x')).code, 'upstream_error');
  const d = createClerk({ claude: () => ({ use: () => { throw new Error('sync'); } }) }); assert.equal((await d.ask('x')).code, 'absent');
});
test('cancel is instant even if the platform ignores it, and late text is dropped', async (t) => {
  clock(t); const { f, clerk } = clerkFor({ sample: { script: [{ deaf: true, delay: 100, chunks: ['a', 'b', 'c'], every: 1000 }, { chunks: ['second'] }] } });
  await flush(); mock.timers.tick(1); await flush();
  const texts = []; let r; clerk.ask('x', { onText: (s) => texts.push(s) }).then((x) => { r = x; });
  await advance(500, 50); clerk.cancel(); await flush();
  assert.equal(r.code, 'cancelled'); assert.equal(r.text, 'a');
  const p = clerk.ask('y'); await advance(5000); assert.equal((await p).text, 'second'); assert.deepEqual(texts, ['a']); assert.equal(f.log.asks, 2);
});
test('cancel while use() is still pending; one question at a time; aborted signal sends nothing', async (t) => {
  clock(t); const { f, clerk } = clerkFor({ sample: { useDelay: 60000 } });
  let r; clerk.ask('x').then((x) => { r = x; }); assert.equal((await clerk.ask('y')).code, 'busy');
  clerk.cancel(); await flush(); assert.equal(r.code, 'cancelled');
  assert.equal((await clerk.ask('z', { signal: AbortSignal.abort() })).code, 'cancelled'); assert.equal(f.log.asks, 0);
});
test('rate limits rest, then recover; own usage limit rests longer', async (t) => {
  clock(t); const { f, clerk } = clerkFor({ sample: { script: [{ error: { code: 'rate_limited' } }, { chunks: ['fine'] }, { error: { code: 'rate_limited', reason: 'usage_limit' } }] } });
  mock.timers.tick(1); await flush(); const go = async (q) => { let r; clerk.ask(q).then((x) => { r = x; }); await advance(1000, 50); return r; };
  assert.equal((await go('a')).next, 'later'); assert.equal((await go('a')).code, 'rate_limited'); assert.equal(f.log.asks, 1);
  await advance(30000); assert.equal((await go('a')).text, 'fine'); await go('b'); assert.ok(clerk.waitMs > 14 * 60e3);
});
test('a replayed bad answer needs fresh:true', async () => {
  const { f, clerk } = clerkFor({ sample: { script: [{ chunks: ['{"n":-1}'] }, { chunks: ['{"n":5}'] }] } }); await clerk.settled;
  const o = { json: true, check: (v) => (v.n > 0 ? v : null) };
  assert.equal((await clerk.ask('x', o)).code, 'bad_answer'); assert.equal((await clerk.ask('x', o)).code, 'bad_answer'); assert.equal(f.log.sent, 1);
  assert.deepEqual((await clerk.ask('x', { ...o, fresh: true })).value, { n: 5 });
});
test('town crier: every code, viewer stop, long text, platform-owned button', async () => {
  for (const code of ['invalid_argument', 'no_gesture', 'busy', 'stopped', 'not_granted', 'rate_limited', 'unavailable', 'upstream_error', 'mystery']) {
    const f = createFakeClaude({ tts: { script: [{ error: { code } }] } }), c = createCrier({ claude: () => f.claude }); await c.settled;
    const r = await c.say('Hear ye'); assert.equal(r.code, code === 'mystery' ? 'upstream_error' : code); assert.equal(c.status, /not_granted|unavailable/.test(code) ? 'off' : 'ready');
  }
  const f = createFakeClaude({ tts: { script: [{ ms: 30 }] } }), icon = [], c = createCrier({ claude: () => f.claude, onSpeaking: (s) => icon.push(s) });
  assert.equal((await c.say('early')).code, 'pending'); await c.settled;
  assert.equal((await c.say('Hear ye')).ok, true); assert.deepEqual(icon, [false, true, false]);
  const p = c.say('again'); (await f.claude.use('tts')).__viewerStop(); assert.equal((await p).reason, 'viewer_stopped');
  assert.equal((await c.say('nag')).code, 'stopped'); assert.equal((await c.say('asked', { clicked: true })).ok, true);
  const L = splitLines('Word word. '.repeat(600)); assert.ok(L.length > 3 && L.every((l) => l.text.length <= 1900));
  const g = createFakeClaude({ tts: { platformButton: true } }), d = createCrier({ claude: () => g.claude }); assert.equal(await d.mount({}), true);
  assert.equal((await d.say('x')).reason, 'sound_off'); (await g.claude.use('tts')).__sound(true); assert.equal((await d.say('x')).ok, true);
});

const mem = (limit = Infinity) => { const m = new Map(); return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i], getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), setItem(k, v) { let s = v.length; for (const [a, b] of m) if (a !== k) s += b.length; if (s > limit) throw new Error('quota'); m.set(k, v); } }; };
const state = () => createSim(1).save();
test('saves: round trip, throwing storage, full storage, damage, eviction', () => {
  const s = mem(), a = createSaves({ store: () => s, hot: () => null }); a.put(7, state()); assert.deepEqual(createSaves({ store: () => s }).get(7).state, state());
  const b = createSaves({ store: () => { throw new Error('denied'); }, hot: () => null }); assert.equal(b.put(7, state()), false); assert.ok(b.get(7)); b.drop(7); assert.equal(b.get(7), null);
  const q = mem(40000), c = createSaves({ store: () => q }); assert.equal(c.put(1, state()), true); assert.equal(c.put(2, state()), true); assert.deepEqual([...q.m.keys()], ['lotl.v1.town-2']);
  const good = encode({ v: 1, town: 3, n: 1, state: state() }); assert.ok(decode(good));
  for (const x of [null, '', 'x', '|', good.slice(0, -9), good.replace('"town":3', '"town":4'), encode({ v: 2 }), encode(null), encode({ v: 1, town: 3, n: 1, state: { ...state(), laws: [{ action: '<b>' }] } })]) assert.equal(decode(x), null);
  const e = mem(), d = createSaves({ store: () => e }); for (let i = 1; i <= 9; i++) d.put(i, state()); assert.equal(e.m.size, 4); assert.ok(e.m.has('lotl.v1.town-9'));
});
test('hot restore: once only, silent host, junk data, newest copy wins', async (t) => {
  clock(t); const run = { v: 1, town: 5, n: 9, state: state() };
  for (const [hot, want] of [[{ data: { run } }, 9], [{ data: { run }, never: true }, null], [{ data: { run: { v: 1, town: 'x' } } }, null], [{ data: {} }, null], [{ data: { run }, delay: 5000 }, null], [null, null]]) {
    const f = createFakeClaude({ hot }), got = []; createSaves({ store: () => mem(), hot: () => f.claude.hot }).boot((r) => got.push(r?.n ?? null)); await advance(8000); assert.deepEqual(got, [want]);
  }
  assert.equal(newer({ n: 2 }, { n: 3 }).n, 3); assert.equal(newer(null, { n: 3 }).n, 3);
  const f = createFakeClaude({ hot: {} }), s = createSaves({ store: () => mem(), hot: () => f.claude.hot }); s.boot(() => {}); assert.deepEqual(f.takeSnapshot(), {}); s.put(5, state()); assert.equal(f.takeSnapshot().run.town, 5);
});
test('town codes', () => {
  assert.equal(parseTown('#town-1234'), 1234); assert.equal(parseTown('#Town-0042'), 42);
  for (const x of ['', '#', '#town-', '#town-0', '#town-1234567', '#town-12a', '#town=1', '#/town-1', '#town--1', null]) assert.equal(parseTown(x), null);
  assert.equal(new Set(Array.from({ length: 1e5 }, (_, i) => seedOf(i))).size, 1e5);
});
test('simulation: same seed, same bytes; save and load changes nothing', () => {
  const run = (cut) => { let s = createSim(seedOf(1234)); for (let i = 0; i < 3000; i++) { if (i === cut) { const j = JSON.parse(JSON.stringify(s.save())); s = createSim(1); s.load(j); } if (i === 500) s.enact({ action: 3, every: 2, fine: 9 }); s.step(); } return s.hash(); };
  const h = run(-1); for (let i = 0; i < 20; i++) assert.equal(run(i * 149), h);
  const s = createSim(1), before = s.hash(); assert.throws(() => s.load({ f: 'AAAA', n: '' })); assert.equal(s.hash(), before);
});
