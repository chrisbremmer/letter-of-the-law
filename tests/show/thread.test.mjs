// The thread of cause and effect, over real weeks. Run: node --import ./tests/shell/three-in-node.mjs --test "tests/show/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from '../tale/weeks.mjs';
import { check } from '../../game/story/claims.js';
import { createLog } from '../../game/sim/records.js';
import { MARKS } from '../../game/show/snapshot.js';
import { createDirector } from '../../game/show/director.js';
import { chainFor, moments, createThread } from '../../game/show/thread.js';

const TERMS = [
  [1234, 'Stop paying for rats.', 'No noise after eight at night. Fine: 100 shillings.', 'Every house must own a bucket.', 'A loaf may not cost more than a shilling.', 'Nobody may sell ale or gin.'],
  [2210, 'Stop paying. Every house must keep a cat.', 'No tavern may open after eight at night.', 'Four shillings for every bucket brought to the courthouse.', 'Nobody may sell cake.'],
  [3105, 'Pay one shilling, not two.', 'No tavern may open on the quay.', 'No house may keep more than one log.'],
  [4021, 'Nobody may keep rats.', 'Taverns pay 10 shillings to open after eight.', 'Everyone must keep a goose.'],
  [1604, 'Nobody may sell ale or gin. Fine: 60 shillings.', null],
  [2614, 'Nobody may sell ale, cordial or gin. Fine: 30 shillings.', 'Twelve shillings for anyone who reports a law breaker.', null],
  [2412, 'Anyone who sells bread goes to the stocks.', 'Anyone caught selling ale is banished.', null],
  [2008, 'A tavern needs a licence, at 40 shillings.', 'Nobody may sell ale. Fine: 60 shillings.', null],
  [2311, 'Half a crown for every loaf sold.', null],
  [1777, null]];
const weeks = TERMS.flatMap(([code, ...laws]) => { const t = play({ code, laws }); return t.weeks.map((w, i) => ({ name: `${code} week ${i + 1}: ${laws[i]}`, law: laws[i], result: w.result, log: t.log })); });
const found = weeks.flatMap((w) => w.result.stops.map((stop) => ({ ...w, stop, chain: chainFor(stop, w.result, w.log) })).filter((x) => x.chain));
const words = (s) => s.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;

test('at least six different laws give a thread, and no week gives more than one for the same idea', () => {
  assert.ok(new Set(found.map((x) => x.law)).size >= 6, found.map((x) => x.name).join('\n'));
  for (const w of weeks) { const ideas = found.filter((x) => x.result === w.result).map((x) => `${x.stop.law} ${x.stop.dodge}`); assert.equal(new Set(ideas).size, ideas.length); }
  // it is told on the last card about that idea, never before
  for (const x of found) { const { stops } = x.result; assert.ok(!stops.slice(stops.indexOf(x.stop) + 1).some((s) => s.law === x.stop.law && s.dodge === x.stop.dodge), x.name); }
});
test('every line on every slip is proved by the log, and short', () => {
  for (const { name, chain, log } of found) {
    assert.ok(chain.steps.length >= 2 && chain.steps.length <= 5, `${name}: ${chain.steps.length} steps`); assert.ok(words(chain.ask) <= 6);
    for (const s of chain.steps) {
      assert.ok(s.ref && log.get(s.ref), `${name}: ${s.ref}`); assert.ok(s.ask === null || words(s.ask) <= 6, s.ask); if (s.who >= 0) assert.ok(s.says.length >= 1);
      for (const c of s.says) { assert.deepEqual(check(c, log), { ok: true, bad: [] }, `${name}: ${c.text}`); assert.ok(words(c.text) <= 12, c.text); } } }
});
test('whoever answers "Who taught X?" is the one X had it from, by the log alone', () => {
  let asked = 0;
  for (const { name, stop, chain, log } of found) {
    const ideas = [stop.dodge.split(' ')[0], 'breed', 'resell'].flatMap((act) => log.list('IDEA', { act })), from = (who, by) => ideas.some((e) => e.who === who && e.from === by);
    let who = stop.who, ask = chain.ask;
    for (const s of chain.steps) {
      if (/^Who taught/.test(ask)) { asked++; assert.ok(from(who, s.who), `${name}: ${s.who} did not teach ${who}`); }
      if (/^And who taught/.test(ask)) { asked++; const taught = [stop.who, ...chain.steps.map((x) => x.who)].some((w) => from(w, s.who)); assert.ok(taught, name); }
      if (ask === 'Where did it start?') { asked++; const e = ideas.find((x) => x.who === s.who && x.from === -1); assert.ok(e, name); assert.match(s.says[0].text, /^Taught \w+(, who taught \w+)+\.$/); }
      who = s.who; ask = s.ask; } }
  assert.ok(asked >= 12, `${asked}`);
});
test('it ends at the words of the law, in the player’s own spelling', () => {
  for (const { name, stop, chain, result } of found) {
    const end = chain.steps.at(-1), law = result.book.find((l) => l.id === stop.law); assert.equal(end.who, -1); assert.equal(end.law, stop.law);
    const shown = [end.words, end.then].filter(Boolean).map((w) => w.text); assert.ok(shown.includes(stop.card.words.text), name);
    if (law.via === 'inherited') assert.equal(end.whose, 'The old law'); else assert.match(end.whose, /Your words|your seal/); }
});
test('a broken link, a missing record or an empty log gives no thread rather than a guess', () => {
  for (const { stop, result, chain, log } of found.filter((x) => x.chain.steps.length > 2)) {
    assert.equal(chainFor(stop, result, createLog([])), null);
    const gone = chain.steps.find((s) => s.ref[0] === 'E' && log.get(s.ref).k === 'IDEA'), less = { ...log, list: (k, w) => log.list(k, w).filter((e) => `E${e.id}` !== gone.ref) };
    const other = chainFor(stop, result, less); assert.ok(!other || !other.steps.some((s) => s.ref === gone.ref)); }
});
test('people are shown at an hour when they are awake', () => {
  for (const { chain, stop, result } of found) for (const s of chain.steps) { const list = moments(s, stop, result.play); assert.ok(list.length);
    if (s.who >= 0) for (const m of list) assert.ok(!(result.play.flags[m * result.play.P + s.who] & 2)); }
});

// ---- walking it, on a page of cardboard ---------------------------------------------------------------------------------------
function page() {
  const keys = new Set(), el = (tag, props = {}, ...kids) => ({ tag, props, kids: kids.flat(9), inert: false, isConnected: true, focus() { doc.activeElement = this; }, remove() {}, classList: { toggle() {} } });
  const doc = { activeElement: null }; globalThis.document = doc;
  globalThis.addEventListener = (k, f) => keys.add(f); globalThis.removeEventListener = (k, f) => keys.delete(f);
  const root = { children: [], append(x) { this.children.push(x); } }, slip = { down: null }, said = [];
  const paper = { h: el, art: () => el('svg'), bust: (id) => el('svg', { id }), act: (text, onclick) => Object.assign(el('button'), { text, onclick }), link: (text, onclick) => Object.assign(el('button'), { text, onclick }),
    say: (...x) => said.push(x.flat().filter(Boolean).join(' ')), leaf: () => { const e = el('section'); root.append(e); return { el: e, down(o) { slip.down = o; o.focus.focus(); }, up() { slip.down = null; }, dispose() {} }; } };
  return { root, paper, slip, said, el, doc, keys, press: (key) => { for (const f of [...keys]) f({ key, preventDefault() {}, stopImmediatePropagation() {} }); } };
}
const copy = (o) => JSON.stringify(o, (k, v) => (ArrayBuffer.isView(v) ? [...v] : v));
function theatre({ result, log, stop }, calm = false) {
  const p = page(), calls = { shots: [], applied: 0, thread: null, snap: null }, card = p.el('section'), link = p.el('button'); p.root.append(card); link.focus();
  const stage = { shot: (name, o) => calls.shots.push({ name, ...o }), apply: (s) => { calls.applied++; calls.snap = s; calls.thread = s.thread; }, capture: () => Promise.resolve(null) };
  const director = createDirector({ stage, reduced: calm, log: () => log }); director.play(result, result.stops); director.seek(stop.slot, { at: stop.id }); director.frame(0.03);
  const thread = createThread({ stage, director: () => director, result: () => result, log: () => log, root: p.root, paper: p.paper, reduced: () => calm });
  return { ...p, calls, card, link, director, thread, stage };
}
const long = found.reduce((a, b) => (b.chain.steps.length > a.chain.steps.length ? b : a));

test('walked with the keyboard or by tapping, it leaves the week, the focus and the card where they were', () => {
  for (const how of ['tap', 'keys']) for (const calm of [false, true]) {
    const t = theatre(long, calm), { thread, director, calls } = t, was = [copy(director.snapshot), director.slot, director.state], camera = calls.shots.at(-1); let frames = 0;
    const real = director.frame; director.frame = (dt) => { frames++; real(dt); };
    assert.equal(thread.offer(long.stop).ask, long.chain.ask); assert.ok(thread.open(long.stop)); assert.ok(t.card.inert, 'the card underneath is out of reach'); assert.equal(thread.open(long.stop), false);
    for (let i = 0; i < long.chain.steps.length; i++) {
      assert.equal(thread.step, i); const n = calls.applied; for (let k = 0; k < 90; k++) thread.frame(1 / 30); assert.ok(calls.applied > n, 'the town is drawn');
      const s = long.chain.steps[i]; if (s.who >= 0) { assert.ok(!(calls.snap.people.marks[s.who] & MARKS.HIDDEN), 'they are there'); assert.ok(calls.snap.people.marks[s.who] & MARKS.CHOSEN);
        const at = calls.shots.at(-1); if (calm) assert.deepEqual(at.focus, thread.chain.steps[i].place); else assert.equal(at.focus.who, s.who); }
      assert.equal(calls.thread.kind, long.stop.thread); assert.equal(calls.thread.k, 1); assert.ok(calls.thread.points.length % 2 === 0 && (i === 0 || calls.thread.points.length >= 4));
      const last = i === long.chain.steps.length - 1; if (last) break; if (how === 'tap') t.slip.down.foot[1].onclick(); else t.press('ArrowRight'); }
    if (how === 'tap') t.slip.down.foot[1].onclick(); else t.press('Escape');
    assert.equal(thread.on, false); assert.equal(t.card.inert, false); assert.equal(t.doc.activeElement, t.link); assert.equal(t.keys.size, 0); assert.equal(frames, 0, 'nobody called the director');
    assert.deepEqual([copy(director.snapshot), director.slot, director.state], was); const back = calls.shots.at(-1); assert.equal(back.name, camera.name); assert.ok(back.cut); const w = camera.focus.who, q = director.snapshot.people;
    assert.deepEqual(back.focus, q.marks[w] & MARKS.HIDDEN ? camera.focus : { x: q.x[w], z: q.z[w] }, 'the camera is back at the real place'); assert.equal(calls.snap, director.snapshot, 'and so is the town');
    director.resume(); assert.notEqual(director.state, 'card', 'and the week goes on'); }
});
test('with reduced motion every move of the camera is a cut and the wool is there at once', () => {
  const t = theatre(long, true); t.thread.open(long.stop); assert.equal(t.calls.thread.k, 1); t.press('ArrowRight'); assert.equal(t.calls.thread.k, 1); assert.ok(t.calls.shots.every((s) => s.cut), 'a flight'); t.press('Escape');
});
test('back goes back, back from the first slip leaves, and drop leaves without touching the camera', () => {
  const t = theatre(long); t.thread.open(long.stop); t.press('ArrowRight'); assert.equal(t.thread.step, 1); t.press('ArrowLeft'); assert.equal(t.thread.step, 0); t.press('ArrowLeft'); assert.equal(t.thread.on, false);
  t.thread.open(long.stop); const n = t.calls.shots.length; t.thread.drop(); assert.equal(t.thread.on, false); assert.equal(t.calls.shots.length, n); assert.equal(t.card.inert, false); t.thread.frame(0.03);
});
test('a stop without a chain offers nothing and opens nothing', () => {
  const w = weeks.find((x) => x.result.stops.some((s) => !chainFor(s, x.result, x.log))), stop = w.result.stops.find((s) => !chainFor(s, w.result, w.log)), t = theatre({ ...w, stop });
  assert.equal(t.thread.offer(stop), null); assert.equal(t.thread.open(stop), false); assert.equal(t.thread.on, false); assert.equal(t.thread.offer(undefined), null);
});
test('"And who taught X?" is asked only where the last sheet says that nobody did', () => {
  for (const { name, chain } of found) if (chain.steps.some((s) => /^And who taught/.test(s.ask ?? '')))
    assert.match(chain.steps.at(-1).says[0]?.text ?? '', /^Nobody taught /, name);
});
test('people met on one thread are not walked past again on a later card, but the same card keeps its thread', () => {
  const p = page(), t = theatre(long); let now = long.result; const thread = createThread({ stage: t.stage, director: () => t.director, result: () => now, log: () => long.log, root: p.root, paper: p.paper });
  assert.ok(thread.offer(long.stop)); thread.open(long.stop); thread.drop(); assert.ok(thread.offer(long.stop)); assert.ok(thread.open(long.stop)); thread.drop();
  now = { ...long.result, stops: [...long.result.stops] }; assert.ok(thread.offer({ ...long.stop }), 'the card came again, better'); now = { ...long.result, week: 9 }; assert.equal(thread.offer(long.stop), null);
});
