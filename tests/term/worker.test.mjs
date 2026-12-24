// The worker's manners, with the same handler that runs on a page without workers: who goes first, what waits, what is refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../game/sim/worker.js';

function open(options) {
  const seen = [], waits = new Map(); let ids = 0;
  const handle = createHost((m) => { seen.push(m); if (m.id === undefined) return; const [ok, bad] = waits.get(m.id);
    m.ok ? ok(m.value) : bad(new Error(m.error)); }, options);
  return { seen, send: (op, args) => new Promise((ok, bad) => { const id = ++ids; waits.set(id, [ok, bad]); handle({ id, op, args }); }) };
}
for (const page of [false, true]) test(`a week, ${page ? 'on the page' : 'as in a worker'}`, async () => {
  const w = open({ page }); assert.deepEqual(w.seen[0], { push: 'ready' });
  const boot = w.send('boot', { code: 1234 }), old = w.send('read', { text: 'No noi' }),
    read = w.send('read', { text: 'No noise after eight at night.' }), half = w.send('read', { text: 'Half the price of bread.' });
  const done = []; boot.then(() => done.push('boot')); half.then(() => done.push('half'), () => done.push('dropped'));
  await assert.rejects(old, /superseded/); await assert.rejects(read, /superseded/); await half;
    assert.deepEqual(done, ['boot', 'half'], 'a law about today’s prices waits for today');
  const start = await boot; assert.equal(start.prologue.length, 3); assert.ok(w.seen.filter((m) => m.push === 'progress').length >= 20);
  const m = await w.send('monday'); assert.equal(m.problem.tickets.length, 3);
    await assert.rejects(w.send('seal', { sheet: { typed: 'x', rules: [{ do: 'no' }], changes: [] } }));
  const seal = w.send('seal', { sheet: m.problem.tickets[0].sheet }), quick = w.send('read', { text: 'Nobody may sell gin.' }), order = [];
  seal.then(() => order.push('seal')); quick.then((r) => { order.push('read'); assert.ok(r.sheet); }); const r = await seal; await quick;
    assert.deepEqual(order, ['read', 'seal']);
  assert.ok(r.ms > 0); assert.equal(r.week, 1); const monday = await w.send('about', { who: 0 }); assert.equal(monday.name, 'Nessa Crake');
  assert.equal((await w.send('monday')).week, 2); assert.deepEqual((await w.send('history')).map((h) => h.sheet.typed),
    ['Stop paying for rats.']); assert.deepEqual(await w.send('letters'), []);
  assert.equal((await w.send('resign')).how, 'resigned');
});
test('what is sent is checked', async () => {
  const w = open(); await assert.rejects(w.send('monday'), /no town/); await assert.rejects(w.send('explode'), /does not know/);
    await assert.rejects(w.send('boot', { code: 7 }), /town code/);
  await assert.rejects(w.send('read', { text: 'x' }), /no town/); await w.send('boot', { code: 2500 });
    await assert.rejects(w.send('about', { who: 'me' })); await assert.rejects(w.send('scheme', {}), /not built/);
});
test('a law without figures is read while the prologue still runs', async () => {
  const w = open(); let booted = false; w.send('boot', { code: 1500 }).then(() => { booted = true; });
    await w.send('rules', { rules: [{ do: 'ban', act: 'sell', obj: 'gin' }], changes: [], text: 'No gin.', via: 'ticket' });
    assert.equal(booted, false);
});
test('a second boot throws the first town away', async () => {
  const w = open(), a = w.send('boot', { code: 1500 }); await new Promise((go) => setTimeout(go, 60));
    const b = w.send('boot', { code: 1600 }); await assert.rejects(a, /cancelled/); await b;
  assert.equal((await w.send('debug', { what: 'state' })).code, 1600);
});
