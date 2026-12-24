// node --test "tests/sound/*.test.mjs"   When each sound is asked for, with the real controller and director and a stand-in audio.
// Nothing here can say how anything sounds.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, stacked, done } from './theatre.mjs';
import { CAPTIONS } from '../../game/sound/cues.js';
import { ACTIONS } from '../../game/sim/data.js';

afterEach(done);
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} against ${b}`);
/** From the desk to the first moments of the week. */
async function sealed(T) { await T.tap('write'); await T.run(400); await T.tap({ do: 'ticket', i: 0 }); await T.run(1500); await T.tap('seal'); await T.until('playing'); return T; }
async function toEnd(T) { for (let i = 0; i < 4 && T.game.state.screen !== 'sunday'; i++) { await T.run(60000, () => ['card', 'sunday'].includes(T.game.state.screen));
  if (T.game.state.screen === 'card') { await T.run(2500); await T.tap('next'); } } return T; }

test('nothing is heard before the first touch, and the first touch is heard', async () => {
  const T = await open(); await T.run(3000); assert.deepEqual(T.names(), []); await T.tap('write'); assert.deepEqual(T.names(), ['paper'], 'the paper, and no tap on top of it');
});
test('a button that brings nothing taps; one that brings something later taps first', async () => {
  const T = await open(); await T.tap(); assert.deepEqual(T.names(), ['tap']); await T.tap({ do: 'read' }); await T.run(200); assert.deepEqual(T.names(), ['tap', 'tap']);
});
test('one week, in order: every sound with the thing that makes it', async () => {
  const T = await sealed(await open()); assert.deepEqual(T.names().filter((n, i, a) => n !== a[i - 1]), ['paper', 'quill', 'seal']);
  near(T.first('seal').t, T.when('sealing'), 5, 'the seal with the wax');
  await T.until('card'); const card = T.when('card'), hush = T.first('loophole'); assert.ok(hush.hold); assert.ok(hush.t < card - 3000, 'found before the act, not with the card');
  assert.ok(T.audio.held > T.clock(), 'the band is silent'); await T.run(1100); assert.equal(T.first('stamp'), undefined, 'not before it lands');
  await T.run(200); near(T.first('stamp').t, card + 1185, 25, 'the stamp'); assert.equal(T.audio.held, 0, 'the band is back');
  await toEnd(T); await T.run(500); assert.equal(T.names().filter((n) => n === 'loophole').length, 1, 'once a week'); assert.equal(T.names().filter((n) => n === 'stamp').length, 3);
  near(T.audio.heard.findLast((x) => x.name === 'page').t, T.when('sunday'), 115, 'Sunday'); await T.tap('next'); await T.run(300); assert.equal(T.names().at(-1), 'page');
  assert.deepEqual(stacked(T), []); assert.deepEqual(T.errors, []);
});
test('the hush begins once the camera has arrived, and well before the act', async () => {
  const T = await sealed(await open()); await T.run(20000, () => T.first('loophole')); const segs = T.director.segments, card = segs.findIndex((s) => s.kind === 'card'), act = segs.findIndex((s) => s.still);
  const arrive = segs.slice(0, card).findLastIndex((s) => s.kind === 'sweep') + 1, sum = (a, b) => segs.slice(a, b).reduce((n, s) => n + s.ms, 0), t = T.first('loophole').t - T.when('playing');
  near(t, sum(0, arrive), 130, 'arrival'); assert.ok(sum(0, act) - t >= 400, `${sum(0, act) - t} ms before the act`);
});
test('a director with nothing but the clock still gets the hush before the card', async () => {
  const T = await sealed(await open({ real: false })); await T.until('card'); assert.ok(T.first('loophole').t < T.when('card')); await T.run(1300); assert.ok(T.first('stamp')); assert.deepEqual(T.errors, []);
});
test('Ottilie has her own remark, wherever she comes', async () => {
  const T = await sealed(await open({ change: (w) => { w.stops[1].who = 11; } })); await toEnd(T); assert.ok(T.first('loophole').t < T.first('scheme').t); assert.ok(T.first('scheme').hold); assert.equal(T.audio.held, 0);
});
test('a hungry week has no joke in it', async () => {
  const T = await sealed(await open({ change: (w) => { const n = 12, k = (v) => Array(n).fill(v); w.log.tables.SUPPER = { n, d: k(w.log.events[0].d + 2), who: k(0).map((_, i) => i + 20), ate: k(0), good: k(''), from: k(''), giver: k(-9), nights: k(1) }; } }));
  await toEnd(T); assert.equal(T.first('loophole'), undefined); assert.ok(T.first('stamp'));
});
test('the clerk who can do nothing, the word taken back, the week left alone', async () => {
  const T = await open(); await T.tap('write'); await T.tap('read'); await T.run(300); assert.equal(T.names().at(-1), 'decline'); await T.tap('reword'); await T.run(300); assert.equal(T.names().at(-1), 'back');
  await T.tap('leave'); await T.run(300); assert.equal(T.names().at(-1), 'close'); assert.equal(T.first('seal'), undefined, 'nothing was sealed');
});
test('panels open once, however late their contents come', async () => {
  const T = await open(); await T.tap('write'); await T.run(300); const t = T.clock(); await T.tap({ do: 'open', panel: 'person', id: 3 }); await T.run(300); await T.tap('close'); await T.run(300);
  await T.tap({ do: 'open', panel: 'menu' }); await T.run(300); await T.tap({ do: 'set', key: 'text', value: 1.25 }); await T.run(300); assert.deepEqual(T.names(t), ['paper', 'back', 'open', 'toggle']);
});
test('an arrest in view is a fine; one elsewhere is not', async () => {
  const cue = (w, spot) => w.play.cues.push({ slot: 76, act: ACTIONS.indexOf('caught'), who: 40, spot, at: -1, good: 0, other: 6, n: 1, ref: 'E1075' });
  let T = await toEnd(await sealed(await open({ change: (w) => cue(w, 8) }))); assert.equal(T.names().filter((n) => n === 'fine').length, 1); T.off();
  T = await toEnd(await sealed(await open({ change: (w) => cue(w, 14) }))); assert.equal(T.first('fine'), undefined);
});
for (const [how, last] of [['survived', 'win'], ['bankrupt', 'loss'], ['resigned', 'newspaper']]) test(`the end, ${how}: the press, then the verdict, neither cut short`, async () => {
  const T = await toEnd(await sealed(await open({ ending: how }))); await T.tap('next'); await T.run(300); assert.equal(T.game.state.screen, 'ending'); await T.run(4000); near(T.first('newspaper').t, T.when('ending'), 5, 'the press');
  assert.equal(T.names().at(-1), last); if (last !== 'newspaper') near(T.first(last).t, T.first('newspaper').t + 3160, 25, last); assert.deepEqual(stacked(T), []);
});
test('letters: paper, or slyness when it is a scheme', async () => {
  const T = await toEnd(await sealed(await open({ letters: [{ kind: 'loan', from: 2, text: 'a', claim: null }, { kind: 'scheme', from: 11, text: 'b', claim: null }] })));
  await T.tap('next'); await T.run(300); assert.equal(T.names().at(-1), 'paper'); await T.tap('next'); await T.run(300); assert.equal(T.names().at(-1), 'scheme');
});

// ---- rough handling ------------------------------------------------------------------------------------------------
test('rapid tapping never stacks and never queues', async () => {
  const T = await open(); for (let i = 0; i < 40; i++) { await T.tap(i % 2 ? 'reword' : { do: 'ticket', i: 0 }, 'write'); await T.run(i % 3 ? 20 : 60); }
  assert.deepEqual(stacked(T), []); const t = T.clock(); await T.run(200); const late = T.names(t).length; assert.ok(late <= 2, `${late} after the last tap`);
  await T.run(1500); const calm = T.clock(); await T.run(3000); assert.deepEqual(T.names(calm), []);
});
test('a card left before its stamp has no stamp, and the band comes back', async () => {
  const T = await sealed(await open()); await T.until('card'); await T.run(300); await T.tap('next'); assert.equal(T.audio.held, 0); await T.run(1500); assert.equal(T.first('stamp'), undefined);
});
test('skipping straight to the card leaves the hush out and keeps the stamp', async () => {
  const T = await sealed(await open()); T.director.skip(); await T.settle(); await T.run(1400); assert.equal(T.first('loophole'), undefined); assert.ok(T.first('stamp'));
  await T.tap('next'); T.director.skip(); await T.settle(); await T.tap('next'); T.director.skip(); await T.settle(); await T.tap('next'); T.director.skip(); await T.settle(); assert.equal(T.game.state.screen, 'sunday'); assert.equal(T.audio.held, 0); assert.deepEqual(stacked(T), []);
});
test('reload in mid-week: the past is silent, the rest is heard', async () => {
  const T = await sealed(await open()); await T.until('card'); await T.run(2000); await T.tap('next'); await T.run(200); T.saves.flush(); T.off();
  const U = await open({ store: T.store, reload: true, audio: { ctx: 'running' } }); assert.equal(U.game.state.screen, 'playing'); assert.equal(U.game.state.stop, 1); assert.deepEqual(U.names(), []);
  await toEnd(U); assert.equal(U.first('loophole'), undefined, 'already found'); assert.equal(U.names().filter((n) => n === 'stamp').length, 2);
});
test('reload on a card, and before the discovery', async () => {
  let T = await sealed(await open()); T.saves.flush(); let U = await open({ store: T.store, reload: true, audio: { ctx: 'running' } }); await U.until('card'); assert.ok(U.first('loophole')); await U.run(300); U.saves.flush();
  U = await open({ store: T.store, reload: true, audio: { ctx: 'running' } }); assert.equal(U.game.state.screen, 'card'); await U.run(3000); assert.deepEqual(U.names(), []);
});
test('a hidden tab is silent, forgets what was due, and gets its band back', async () => {
  const T = await sealed(await open()); await T.until('card'); await T.run(400); T.page.hide(true); assert.ok(T.audio.paused); const asked = T.audio.calls.length; await T.run(20000); assert.equal(T.audio.calls.length, asked, 'left in peace');
  T.page.hide(false); assert.ok(!T.audio.paused); assert.equal(T.audio.heard.at(-1).gain, 0, 'an unheard stamp lets the band back in'); await T.run(2000); assert.equal(T.first('stamp'), undefined, 'never late');
  await T.tap('next'); await T.until('card'); await T.run(1500); assert.ok(T.first('stamp'));
});
test('hidden during the hush: it goes on afterwards, up to its stamp', async () => {
  const T = await sealed(await open()); await T.run(20000, () => T.first('loophole')); T.page.hide(true); await T.run(5000); T.page.hide(false); assert.ok(T.audio.held > 0); await T.until('card'); await T.run(1400); assert.ok(T.first('stamp')); assert.equal(T.audio.held, 0);
});
test('a phone call takes the sound away; the first touch after it brings it back, with nothing saved up', async () => {
  const T = await sealed(await open()); await T.until('card'); await T.run(2000); const n = T.audio.heard.length; T.audio.call(true); await T.tap('next'); await T.until('card'); await T.run(2000); assert.equal(T.audio.heard.length, n);
  T.audio.call(false); await T.run(1000); assert.equal(T.audio.heard.length, n); await T.tap('next'); assert.equal(T.audio.ctx, 'running'); assert.equal(T.audio.heard.filter((x) => x.gain > 0).length - n, 1);
});
test('sound off is off, at once and after a reload; on is on', async () => {
  const T = await open(); await T.tap('write'); await T.run(200); await T.tap({ do: 'set', key: 'sound', value: false }); const n = T.audio.heard.length; assert.ok(T.audio.paused); await sealed(T); await T.until('card'); await T.run(2000); assert.equal(T.audio.heard.length, n); assert.ok(T.audio.paused, 'no touch wakes it');
  await T.tap({ do: 'set', key: 'sound', value: true }); assert.equal(T.names().at(-1), 'toggle'); await T.tap('next'); await T.until('card'); await T.run(1500); assert.ok(T.first('stamp'));
  const U = await open({ settings: { sound: false }, audio: { ctx: 'running' } }); assert.ok(U.audio.paused); await U.tap('write'); await U.run(300); assert.deepEqual(U.names(), []);
});
test('reduced motion: the stamp comes with the card, because it does on screen', async () => {
  const T = await sealed(await open({ settings: { motion: false } })); await T.until('card'); near(T.first('stamp').t, T.when('card'), 25, 'stamp'); assert.ok(T.first('loophole').t < T.when('card'));
});

// ---- the band's mood -------------------------------------------------------------------------------------------------
test('the band hears the hour, the money, the bread, the rain and the crowd, and never what is still to come', async () => {
  const T = await sealed(await open({ change: (w) => { for (let s = 0; s < 84; s++) w.play.town.set([s < 40 ? 1600 : 100, s < 60 ? 5 : 1, s < 50 ? 60 : 20, 0], s * 4); w.after = { ...w.after, purse: 100, bread: 1, trust: 20 }; } }));
  const m = T.audio.mood; await T.until('card'); assert.equal(m.trouble, 0); assert.equal(m.crisis, 0); near(m.trust, 0.6, 0.01, 'trust'); assert.ok(m.dodge > 0.5, 'on tiptoe'); near(m.hour, 6.5, 1.5, 'daybreak'); assert.ok(m.crowd > 0 && m.crowd <= 1); assert.equal(m.rain, 0);
  await toEnd(T); await T.run(300); assert.ok(m.trouble > 0.7); assert.ok(m.crisis > 0.5); near(m.trust, 0.2, 0.01, 'trust'); assert.equal(m.dodge, 0);
  const hours = new Set(T.audio.states.map((s) => s.hour).filter(Number.isFinite)); assert.ok(hours.size > 20, 'the clock runs with the light'); assert.ok(T.audio.states.length < 1500, `${T.audio.states.length} messages`);
});
test('many dodgers put the band on tiptoe; a fire is a crisis on the day it burns', async () => {
  const T = await sealed(await open({ change: (w) => { w.stops = []; for (let s = 0; s < 84; s++) for (let i = 0; i < 30; i++) w.play.flags[s * 263 + i] |= 8; for (let d = 3; d < 7; d++) w.play.homes.state[d * 84 + 9] |= 2; } }));
  await T.run(1500); assert.equal(T.audio.mood.dodge, 1); assert.equal(T.audio.mood.crisis, 0); await T.until('sunday'); assert.ok(T.audio.states.some((s) => s.crisis === 1)); assert.equal(T.audio.mood.crisis, 0);
});
test('the crier ducks everything, and a crier who never says he has finished does not keep it down', async () => {
  const T = await open(); T.off.speaking(true); assert.ok(T.audio.ducked); T.off.speaking(false); assert.ok(!T.audio.ducked); T.off.speaking(true); await T.run(46000); assert.ok(!T.audio.ducked);
});

// ---- failure ------------------------------------------------------------------------------------------------------------
test('whatever breaks in the sound, the game plays the same week', async () => {
  const path = async (audio) => { const T = await toEnd(await sealed(await open({ audio }))); assert.equal(T.game.state.screen, 'sunday'); assert.equal(T.game.stats.errors, 0, T.game.stats.faults.join()); return [T.log.screens.map((x) => x.screen).join(), T.errors.length]; };
  const [well] = await path({}); for (const broken of [['play'], ['setState'], ['resume'], ['play', 'setState', 'resume', 'suspend', 'duck']]) { const [walk, errors] = await path({ broken }); assert.equal(walk, well); assert.ok(errors > 0 && errors <= 12, `${errors} errors`); }
});
test('off leaves nothing behind, and may be called twice', async () => {
  const T = await sealed(await open()); T.off(); T.off(); assert.equal(T.page.listeners(), 0); const n = T.audio.calls.length; await T.until('card'); await T.run(2000); T.off.speaking(true); await T.tap('next'); assert.equal(T.audio.calls.length, n);
});

// ---- agreements with other files ---------------------------------------------------------------------------------------------
test('the times agree with the style sheet, and the captions with the names', async () => {
  const css = readFileSync(new URL('../../game/ui/style.css', import.meta.url), 'utf8'), [, long, late] = css.match(/\.stamp\{[^}]*animation:stamp ([\d.]+)s ([\d.]+)s/), [, lands] = css.match(/@keyframes stamp\{from\{[^}]*\}([\d.]+)%/);
  near((Number(late) + Number(long) * lands / 100) * 1000, 1185, 40, 'the stamp lands'); near(Number(css.match(/\.law-text span\{[^}]*var\(--i\)\*(\d+)ms/)[1]), 60, 0, 'a word inks in');
  const { NAMES } = await import('../../game/sound/foley.js'); for (const n of ['tap', 'paper', 'page', 'quill', 'stamp', 'decline', 'seal', 'loophole', 'scheme', 'fine', 'newspaper', 'win', 'loss', ...Object.keys(CAPTIONS)]) assert.ok(NAMES.includes(n), n);
  const code = readFileSync(new URL('../../game/sound/cues.js', import.meta.url), 'utf8'); for (const n of ['tap', 'paper', 'page', 'quill', 'stamp', 'decline', 'seal', 'loophole', 'scheme', 'fine', 'newspaper', 'win', 'loss']) assert.ok(code.includes(`'${n}'`), `${n} has no moment`);
});
