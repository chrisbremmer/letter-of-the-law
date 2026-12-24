// The guilty word, and the better laws that are tried on the town (CONTRACTS 6.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromShort, validateRule } from '../../game/clerk/rules.js';
import { runs } from '../../game/sim/features.js';
import { guilty, patches } from '../../game/sim/guilt.js';
import { live, lawsOf, quiet } from './proof.mjs';

const record = (typed, short, town = null, more = {}) => { const x = town ? lawsOf(short, 'L1', town) : { rules: fromShort(short), laws: [], used: {} }; return { id: 'L1', typed, via: 'typed', rules: x.rules, laws: x.laws, facts: x.used, start: { day: town?.day ?? 7 }, ...more }; };
const why = (act, good = null, instead = 'idle') => ({ k: 'WHY', d: 8, s: 4, who: 3, act, good, law: 'L1', change: null, instead, gain: 3, per: 'unit' });
/** What is ringed, or the missing words in brackets, set where the caret stands. */
const shown = (typed, short, e, more) => { const g = guilty(e, record(typed, short, null, more)); if (g === null) return null; assert.deepEqual(validateRule(g.wouldCover), []); return g.omitted ? `${typed.slice(0, g.to)}[${g.omitted}]${typed.slice(g.to)}` : typed.slice(g.from, g.to); };

test('the guilty word: each part of a law, one at a time', () => {
  for (const [typed, short, e, want] of [
    ['Two shillings for every rat.', 'bounty surrender rat amt=2c', why('breed', 'rat'), 'Two shillings for every [wild]rat.'],
    ['No one may sell ale.', 'ban sell ale', why('relabel', 'ale', 'sell'), 'ale'],
    ['No one may sell ale.', 'ban sell ale', why('buy', 'gin', 'buy'), 'ale'],
    ['Nobody may sell gin', 'ban sell gin', why('swap', 'gin', 'sell'), 'sell'],
    ['No ale!', 'ban sell ale', why('gift', 'ale', 'sell'), 'No [give]ale!'],
    ['Bakers may not sell bread', 'ban sell bread who=baker', why('front', null, 'trade under own name'), 'Bakers'],
    ['No ale in the tavern', 'ban sell ale at=tavern', why('relocate', null, 'stay'), 'tavern'],
    ['Nobody sells ale after eight at night', 'ban sell ale h=20-6', why('shift', null, 'open'), 'after eight at night'],
    ['Nö cafés may sell ale', 'ban sell ale', why('relabel', 'ale', 'sell'), 'ale'],
  ]) assert.equal(shown(typed, short, e), want, `${typed} ${e.act}`);
});
test('no word is ringed for obedience, for a change, for the Crown, or for what the law already covers', () => {
  for (const [short, e, more] of [['bounty surrender rat amt=2c', why('surrender', 'rat')], ['bounty surrender rat amt=2c', why('gather', 'rat')], ['ban sell ale', why('shift')], ['ban sell ale', why('sell', 'ale')], ['ban sell ale', why('buy', 'bread')],
    ['ban sell ale', why('covert', 'ale')], ['require own cat amt=1i#household', why('lend', 'cat')], ['bounty surrender rat amt=2c', { ...why('release', 'rat'), change: 'repeal' }], ['ban sell ale', why('relabel', 'ale'), { via: 'crown' }]])
    assert.equal(shown('Some words about ale and rats', short, e, more), null, `${short} ${e.act}`);
  assert.equal(guilty(null, record('x', 'ban sell ale')), null);
});
test('patches: tried on the town before, better than what happened, ready for a sheet', () => {
  const town = quiet(1), typed = 'Nobody may sell ale. Nobody may work on Sunday.', short = 'ban sell ale ; ban work d=sun', rec = record(typed, short, town), h = town.hash();
  const e = live(1, short, { days: 7, told: true }).log.list('WHY', { law: 'L1', act: 'relabel' })[0]; assert.ok(e);
  const list = patches(town, e, rec); assert.equal(town.hash(), h); assert.ok(list.length > 0 && list.length <= 2);
  for (const m of list) { assert.ok(m.now < m.was); assert.match(m.text, /^[A-Z].*\.$/); assert.deepEqual(Object.keys(m.sheet).sort(), ['changes', 'keepBoth', 'rules', 'toWit', 'typed', 'via']); for (const r of m.sheet.rules) { assert.deepEqual(validateRule(r), []); assert.ok(runs(r).ok); } }
  assert.deepEqual(patches(town, e, rec, { book: rec.laws }), list); assert.deepEqual(patches(town, why('shift'), rec), []);
});
