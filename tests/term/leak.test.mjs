// A law nobody wrote empties the chest: the letter says what ends it, the first ticket does it, and the town lives.
// node --test tests/term/leak.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerm } from '../../game/sim/term.js';
import { createClerk } from '../../game/clerk/clerk.js';
import { runs } from '../../game/sim/features.js';
import { translate, factsOf } from '../../game/sim/translate.js';

const start = (code) => { const term = createTerm({ code, trials: false }); term.start();
  const clerk = createClerk({ runs, translate, facts: () => factsOf(term.town) });
  return { term, clerk, say: (text) => term.seal(clerk.read(text, term.ctx()).sheet), take: (t) => term.seal(t.sheet) }; };

test('the rats are left alone in week one: a letter and a ticket say how to stop the paying, and it saves the town', () => {
  let lived = 0;
  for (const code of [1234, 2345, 3141]) { const { term, clerk, say, take } = start(code); say('Everyone must dance on Tuesdays.');
    const m = term.monday(), t = m.problem.tickets; assert.equal(t.length, 3); assert.equal(t[0].text, 'Stop paying for rats.');
    assert.ok(term.letters().some((l) => /It pays until you strike it out\./.test(l.text)), JSON.stringify(term.letters().map((l) => l.text)));
    const lost = clerk.read('glorp the wibble', term.ctx()); assert.ok(lost.offers.some((o) => o.text === 'Stop paying for rats.' ||
      o.changes?.some((c) => c.op === 'repeal')), 'the clerk offers it to whoever he cannot read');
    const r = take(t[0]); assert.ok(r.after.purse > 0, `the chest is empty again in ${code}`);
    for (let i = 0; i < 2 && !term.over; i++) take(term.monday().problem.tickets[0]); if (term.over?.how !== 'bankrupt') lived++; }
  assert.equal(lived, 3); });

test('a chest that nobody empties has no such ticket', () => {
  const { term, say } = start(1234); say('Stop paying for rats.');
  assert.ok(term.monday().problem.tickets.every((t) => !/^Stop paying/.test(t.text))); });
