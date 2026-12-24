// Boots the page and runs the frame loop: worker and scenery side by side, the curtain, the paper, taps on the stage, and what the stage
// reports.
// Loaded by index.html. It decides nothing about the game: that is shell/game.js. CONTRACTS sections 12.1, 14 and 15.
import { createHostClient } from './shell/host-client.js';
import { createSaves, newer } from './shell/save.js';
import { bindTown, parseTown, randomTown, writeTown } from './shell/town-code.js';
import { createGame } from './shell/game.js';
import { createStats, install } from './shell/hooks.js';
import { createAlbum } from './shell/album.js';
import { isFirstTerm } from './sim/problems.js';
import { rows } from './story/claims.js';
import { weekday } from './story/text.js';

const $ = (id) => document.getElementById(id), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname),
  { code: linked, flags } = parseTown(location.hash, local ? location.search : '');
const tier = flags.tier ?? (Math.min(innerWidth, innerHeight) < 600 ? 'phone'
  : (navigator.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'medium' : 'high'), stats = (window.__stats = createStats(tier));
stats.mark('script');
// the crier's limit; the sealing scene while he has no voice; a week in which nothing at all is reported
const SEAL_MS = 6000, MUTE_MS = 3400, STUCK_MS = 40000;
// the shot that shows a problem's place
const VIEW = { 12: 'granary', 14: 'quay', 15: 'quay', 1: 'quay', 18: 'arch', 13: 'court', 2: 'lane', 4: 'lane' };

addEventListener('error', (e) => { if (e.error) stats.slip(e.error); });
addEventListener('unhandledrejection', (e) => { stats.slip(e.reason); });

// Made here because it can block for a quarter of a second. It stays silent until a tap: sound/cues.js wakes it
let ctx = null, ear = null, crier = null; try { ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' }); }
catch { /* a silent browser */ }
let whole = false, stage = null, director = null, thread = null, album = null, papers = [], up = false, lostAt = 0, wrong = 0;
// the opening film: its facts once they have come, the film while it runs, and how long the curtain has been up
let facts = null, film = null, lead = 0, decide; const filmed = new Promise((ok) => { decide = ok; });
const host = createHostClient(), saves = createSaves({ fixed: flags.still ? { motion: false } : {} });
const game = createGame({ host, saves, trials: true, edition: () => import('./story/paper.js') });
stats.watch(game);
const still = () => !game.state.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
const report = (action) => game.do(action).catch((e) => stats.slip(e));

// ---- the curtain ------------------------------------------------------------------------------------------
const curtain = $('curtain'), rail = curtain.querySelector('.rail'), fill = rail.firstElementChild, now = curtain.querySelector('.now');
const part = { files: 0, town: 0, scenery: 0 };                 // each 0..1. The rail only ever moves forward
let shown = 0, falls = 0;
function progress(patch, words) {
  Object.assign(part, patch); shown = Math.max(shown, 0.03 + 0.22 * part.files + 0.3 * part.town + 0.45 * part.scenery);
  fill.style.transform = `scaleX(${shown.toFixed(3)})`; rail.setAttribute('aria-valuenow', Math.round(shown * 100));
  if (words && now.textContent !== words) now.textContent = words;
}
function raise() {
  if (up || lostAt) return; up = window.__up = true; falls++; curtain.classList.remove('jam', 'gone'); void curtain.offsetWidth;
  curtain.classList.add('up'); $('ui').inert = false;
  const fall = falls; setTimeout(() => { if (fall === falls && up) curtain.classList.add('gone'); }, 1700);
}
function lower(words) {
  if (up) { shown = 0; Object.assign(part, { files: 1, town: 0, scenery: 1 }); }
  up = false; falls++; curtain.classList.remove('gone'); void curtain.offsetWidth; curtain.classList.remove('up'); $('ui').inert = true;
  progress({}, words);
}
/** Two pictures of the town are drawn behind the curtain first, so that it never opens on an empty stage. */
function settle() {
  const fall = falls, open = () => { if (fall !== falls || game.state.fault || game.state.screen === 'curtain') return; raise();
    if (up) arrived(); };
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(open)));
}
function arrived() {
  if (window.__ready) return; stats.mark('ready'); window.__ready = true; host.send('warm').catch(() => {});
  if (flags.at) pose(flags.at).catch((e) => stats.slip(e));
}
const jam = (o) => { lower(); window.__jam(o); }, unjam = () => window.__jam(null);
const KEPT = () => (saves.persistent ? 'Your laws are safe.' : 'This browser keeps no papers, but this page still has your laws.');

/** The picture has failed: no graphics, or an error in every frame. */
function stageFailed(e, op) {
  stats.slip(e); saves.flush(); const none = op === 'boot' && /webgl|context/i.test(String(e?.message));
  jam({ title: none ? 'No light on the stage' : undefined, text: none
    ? 'This browser cannot draw the town. It needs WebGL 2, which may be switched off.' : `The scenery will not move. ${KEPT()}`,
    again: () => (saves.persistent || op === 'boot' ? location.reload() : relight()) });
}
/** The simulation has failed. The controller rebuilds the town from the player's laws. */
function townFailed() {
  const anew = () => { unjam(); lower('Founding a new town'); host.restart(); game.begin({ code: randomTown(false) }); };
  jam({ title: 'The town has stopped', text: `${KEPT()} The town can be built again from them.`,
    again: () => { unjam(); lower('Fetching your laws from the archive'); game.recover(); },
    fresh: anew });
}

// ---- small slips of paper: something to know, something to ask --------------------------------------------------
let noteTimer = 0;
function tell(text) {
  clearTimeout(noteTimer); $('note').hidden = !text; if (!text) return;
  // ui/access.js reads it aloud
  $('note').firstElementChild.textContent = text; noteTimer = setTimeout(() => { $('note').hidden = true; }, 9000);
}
$('note').onclick = () => tell(null);
function travel(code) {
  const box = $('ask'), stay = () => { box.hidden = true; writeTown(game.state.code); };
  if (code === game.state.code) { stay(); return; }
  const go = () => { box.hidden = true; saves.flush(); game.begin({ code, save: saves.get(code) }); };
  if (['ending', 'curtain'].includes(game.state.screen)) return void go();
  $('ask-text').textContent = `That link leads to town ${code}. Town ${game.state.code} stays as you left it.`;
  $('ask-go').textContent = `Go to town ${code}`;
  $('ask-go').onclick = go; $('ask-stay').onclick = stay; box.hidden = false; $('ask-go').focus();
}
$('ask').onkeydown = (e) => { if (e.key === 'Escape') $('ask-stay').click(); };

// ---- what the game's screens ask of the stage ----------------------------------------------------------------------
const clock = { paused: false, rate: 1, step: (ms) => { for (let t = ms; t > 0; t -= 16) director?.frame(Math.min(t, 16) / 1000); },
  to: (slot) => director?.seek(slot) };
let last = game.state, weekOf = null, quiet = 0, seals = 0, blind = false;
function rest() { weekOf = null; blind = false; director?.rest?.({ code: game.state.code, monday: game.state.monday, weeks: game.weeks,
  log: game.log }); }
/** The show has failed, but the week is real and its cards are written: turn them over one by one without it. */
function goBlind(why) { stats.slip(why); blind = true; if (game.state.screen === 'playing') playWeek(game.state); }
function playWeek(s) {
  if (!blind) { try { return show(s); } catch (e) { return goBlind(e); } }
  const turn = () => { const now = game.state; if (now.screen !== 'playing' || now.result !== s.result || now.stop !== s.stop) return;
    report(s.stops[s.stop] ? { do: 'arrive', stop: s.stop } : 'ended'); };
  if (s.screen === 'playing') setTimeout(turn, 1500);
}
function show(s) {
  if (weekOf === s.result) { director.resume(); return; }
  weekOf = s.result; quiet = 0; director.play(s.result, s.stops);
  // after a reload: stand at the card on show, or go on behind the last one seen
  const stop = s.stops[s.screen === 'card' ? s.stop : s.stop - 1];
  if (stop) director.seek(stop.slot, s.screen === 'card' ? { at: stop.id } : { after: stop.id });
}
// the sealing scene stays until everybody is built and the notice has been read
async function cry() {
  const mine = ++seals, r = game.state.reading, law = r?.sheet && !r.sheet.toWit && !r.sheet.changes.length ? r.parts[0]?.law : r?.sheet?.typed;
  director?.cry?.(r?.sheet?.typed ?? law);          // he reads it out on the square, and it is nailed to the wall
  // where he has a voice he says it, and the scene waits for him. It never waits longer than SEAL_MS, and a mute one costs nothing
  const said = law && game.state.settings.sound ? crier?.say(law, { clicked: true }) : null;
  await Promise.race([Promise.all([stage.whole, nap(still() ? 900 : MUTE_MS), said]), nap(SEAL_MS)]);
  if (mine !== seals) return;
  await stage.whole; if (mine === seals) report('cried');
}
function react(s) {
  const was = last; last = s;
  if (s.fault && !was.fault) return townFailed();
  if (s.screen === 'curtain') {
    if (was.screen !== 'curtain') lower('Founding a new town');
    progress({ town: s.progress }, s.progress >= 1 ? 'Places, please' : undefined);
  }
  try { album?.update(s, was); } catch (e) { stats.slip(e); album = null; }
  for (const p of papers) try { p.update(s); } catch (e) { stats.slip(e); if (++wrong === 6) stageFailed(e, 'paper'); }
  if (s.code !== was.code && s.code !== null) writeTown(s.code);
  if (s.note && s.note !== was.note && !$('ui').querySelector('.note')) tell(s.note);          // the sheet prints it where it can
  if (!stage) return;
  if ((s.panel?.kind === 'person') !== (was.panel?.kind === 'person')
    || s.panel?.id !== was.panel?.id) stage.follow(s.panel?.kind === 'person' ? s.panel.id : null);
  if (s.screen !== 'card') thread?.drop();
  if (s.screen === was.screen) return;
  if (s.screen === 'ending' && echoed === false) jam({ title: 'The press has broken', text: `Your term is over, and the Echo cannot print it. ${KEPT()}` });
  if (s.screen === 'sealing') cry(); else seals++;
  if (s.screen === 'playing' || s.screen === 'card') playWeek(s);
  if (s.screen === 'problem') { rest(); const spot = s.monday.problem.spot;
    stage.shot(VIEW[spot] ?? 'play', { focus: { spot }, ms: 2400, cut: still() || was.screen === 'curtain' }); }
  if (s.screen === 'opening') roll();
  if (WRITES.has(s.screen) && (was.screen === 'curtain' || was.screen === 'opening')) { rest();
    stage.shot(was.screen === 'opening' ? 'arch' : 'play', { cut: true }); }
  if (s.screen === 'sunday' || s.screen === 'ending') stage.shot('wide', { ms: 2400, cut: still() });
  if (was.screen === 'curtain') settle();
}
const WRITES = new Set(['writing', 'reading', 'offers', 'change', 'sealing']);

// ---- the opening film -----------------------------------------------------------------------------------------------------
const LEAD = 0.6;            // seconds of curtain before the film's clock starts, so that the first blow of the hammer is seen
/** The writing sheet as it will lie. The film's blank paper shrinks into it. */
function sheetBox() {
  const e = $('ui').querySelector('.leaf.main.down');
  return e && { left: e.offsetLeft, top: e.offsetTop, width: e.offsetWidth, height: e.offsetHeight };
}
function roll() {
  if (!facts) return void queueMicrotask(() => report('skip'));
  try {
    lead = 0; $('ui').classList.add('laid');
    film = parts.createOpening({ stage, facts, reduced: still, sheet: sheetBox, onCover: () => report('ended'), onEnd: cutFilm });
    film.frame(0);
  } catch (e) { stats.slip(e); cutFilm(); queueMicrotask(() => report('skip')); }
}
/** It is over, or it broke. Either way the pen is with the player. */
function cutFilm() { const f = film; film = null; f?.dispose(); saves.see(); $('ui').classList.remove('laid'); }
function runFilm(dt) {
  if (up) lead += dt; const f = film;
  try { f.frame(up && lead > LEAD ? dt : 0); } catch (e) { stats.slip(e); cutFilm(); if (game.state.screen === 'opening') report('skip'); }
  return f.covered;
}

// ---- taps and drags on the stage ---------------------------------------------------------------------------------------
function hands(canvas) {
  const down = new Map(); let hold = 0, fast = false, far = false;
  const slow = () => { clearTimeout(hold); if (fast) { fast = false; director?.faster(false); } };
  canvas.addEventListener('pointerdown', (e) => {
    down.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); far = down.size > 1; slow();
    if (!far && game.state.screen === 'playing') hold = setTimeout(() => { fast = true; director?.faster(true); }, 380);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = down.get(e.pointerId); if (!p) return;
    if (!far && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 7) { far = true; if (!fast) clearTimeout(hold); }
    if (far && !fast && down.size === 1) stage.drag(e.clientX - p[2], e.clientY - p[3]);
    p[2] = e.clientX; p[3] = e.clientY;
  });
  const lift = (e) => { const p = down.get(e.pointerId), tap = p && !far && !fast && down.size === 1 && e.type === 'pointerup';
    down.delete(e.pointerId); slow(); if (tap) touch(e.clientX, e.clientY); };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
function touch(x, y) {
  if (thread?.on) return;
  const hit = stage.pick(x, y), show = (panel, id) => report({ do: 'open', panel, id });
  if (!hit) return void report('close');
  const { gags } = parts;
  // a person in the middle of a trick shows the trick; anybody else shows themselves
  const trick = hit.kind === 'person' && game.state.screen === 'playing' ? director.trick(hit.id) : null;
  if (trick) show('claim', trick); else if (hit.kind === 'person') show('person', hit.id);
  else if (hit.kind === 'beast') show('goose', null);
  else if (hit.kind === 'stone') show('residents', null);
  else if (hit.kind === 'notice') show('book', hit.id);
  else if (hit.kind === 'set' || hit.kind === 'thread') {
    const ref = typeof hit.id === 'number' ? gags.refOf(hit.id) : hit.id; if (ref) show('claim', ref); }
}

// ---- sound ----------------------------------------------------------------------------------------------------------------
/** Loaded last, and left out if anything about it fails. */
async function listen() {
  if (!ctx) return;
  try {
    const [{ createAudio }, { wire }, { caption }] = await Promise.all([import('./sound/audio.js'), import('./sound/cues.js'),
      import('./ui/access.js')]);
    ear = wire(game, () => director, createAudio(ctx), { caption, onError: stats.slip }); stats.mark('sound');
  } catch (e) { stats.slip(e); }
}

// ---- frames ----------------------------------------------------------------------------------------------------------------
let before = 0, bad = 0, limp = 0, load = 0, heavy = 0, first = 0; const spans = [];
/** Section 15.1: the load on the machine only ever goes down during a term, and is not judged while anything else is being built. */
function weigh(ms) {
  if (!up || load >= 3 || document.hidden || game.state.busy || game.state.screen === 'sealing' || !whole) { spans.length = 0; return; }
  spans.push(ms); if (spans.length < 90) return;
  spans.sort((a, b) => a - b); const mid = spans[45]; spans.length = 0; heavy = mid > 21 && mid < 250 ? heavy + 1 : 0;
  if (heavy < 2) return; heavy = 0; if (!load) first = mid;
  // a phone that saves its battery draws thirty times a second whatever it is given: give the quality back, and stop judging
  if (load === 2 && mid > first * 0.94 && mid > 31 && mid < 35) { load = 0; heavy = -1e9; stage.setLoad(0); return; }
  stage.setLoad(++load);
}
function frame(t) {
  requestAnimationFrame(frame); const ms = Math.max(0, t - before); before = t; if (!stage || lostAt) return;
  if (stage.lost) return void relight();
  const dt = Math.min(0.05, ms / 1000), s = game.state;
  try {
    // the week stands still while a card about somebody is open
    const waits = clock.paused || (s.panel && s.screen === 'playing');
    const shows = film && !runFilm(waits ? 0 : dt * clock.rate);
    if (thread?.on) thread.frame(clock.paused ? 0 : dt * clock.rate);
    else if (!blind && !shows) try { director.frame(waits ? 0 : dt * clock.rate); limp = 0; } catch (e) { stats.slip(e); if (++limp === 3) goBlind(e); }
    stage.render(dt); stats.frames++; bad = 0;
    if (s.screen === 'playing' && !waits && !blind) {
      game.at(director.slot); quiet += ms > 1000 ? 0 : ms; if (quiet > STUCK_MS) goBlind('the week never ended'); }
  } catch (e) { stats.slip(e); if (++bad === 3) { lostAt = 1; stageFailed(e, 'frame'); } }
  weigh(ms);
}
/** The graphics card dropped everything, or a frame failed for good: build the stage again behind the curtain, and carry on. */
async function relight() {
  if (lostAt > 1) return; lostAt = 2; unjam(); lower('Lighting the lamps again');
  try {
    const next = await stage.restore(); if (next !== stage) { if (film) { cutFilm(); report('skip'); } stage = next; stats.watch(game, stage); fitOut(); weekOf = null; }
    lostAt = 0; bad = 0; const s = game.state; if (s.fault) return townFailed();
    if (s.screen === 'playing' || s.screen === 'card') playWeek(s);
    if (s.screen !== 'curtain') raise();
  } catch (e) { stageFailed(e, 'boot'); }
}

// ---- putting it together, in the order of section 15.2 ------------------------------------------------------------------------
let parts = null;
function fitOut() {
  thread?.dispose(); thread = null; for (const p of papers) p.dispose(); $('ui').replaceChildren(); delete $('ui').dataset.more;
  album ??= createAlbum({ stage: () => stage, director: () => director, game, free: parts.uncovered });
  papers = parts.ui.map((m) => m.mount($('ui'), game, stage, { thread: () => thread,
    faster: (on) => director?.faster(on), skip: () => director?.skip() }));
  director = parts.createDirector({ stage, staging: parts.createStaging, reduced: still, phone: tier === 'phone', log: () => game.log,
    code: () => game.state.code, problem: () => game.state.monday?.problem.id ?? null,
    onStop: (stop) => { quiet = 0; report({ do: 'arrive', stop: stop.id ?? stop }); }, onDay: () => { quiet = 0; },
      onEnd: () => report('ended'), onLook: told });
  if (parts.more) furnish();
}
/** What a look round between two cards is showing, under the title of its own record. */
function told({ ref, ms }) {
  try { const r = rows(game.log, ref); if (r) parts.caption(`${weekday(r.day)}. ${r.title}.`, ms); } catch (e) { stats.slip(e); }
}
/** What nobody needs in the first minute: the newspaper, the statute book, the menu, the story of the making, the thread. */
let echoed = null;           // whether the newspaper can be printed, once that is known
async function more() {
  const get = (name) => import(name).catch((e) => { stats.slip(e); return null; });
  const [echo, book, menu, built, chain, { ...access }, cards] = await Promise.all(['./ui/paper-view.js', './ui/book.js', './ui/menu.js',
    './ui/built.js', './show/thread.js', './ui/access.js', './ui/cards.js'].map(get));
  parts.more = { echo, book, menu, built, chain, paper: { ...access, bust: cards?.bust } }; furnish(); stats.mark('more');
}
function furnish() {
  const { echo, book, menu, built, chain, paper } = parts.more, ui = $('ui'), put = (m, o) => {
    if (!m) return false;
    try { const p = m.mount(ui, game, stage, o); papers.push(p); p.update(game.state); return true; } catch (e) { stats.slip(e); return false; } };
  echoed = put(echo, { still: (paper) => album?.find(paper) ?? null }); if (put(book) & put(menu)) ui.dataset.more = ''; put(built);
  if (chain) try { thread = chain.createThread({ stage, director: () => director, result: () => game.state.result, log: () => game.log, root: ui,
    paper, reduced: still, phone: tier === 'phone', code: () => game.state.code, problem: () => game.state.monday?.problem.id ?? null });
  } catch (e) { stats.slip(e); }
}
/** Live Claude and the crier's voice, where the page is shown by claude.ai. Anywhere else both stay away without a word. */
async function invite() {
  if (flags.noclaude) return;
  try {
    const { consult, createClerk, createCrier } = await import('./shell/claude-bridge.js'), log = (...why) => stats.aside(why.join(': '));
    const lend = () => game.lend({ get status() { return clerk.status; }, consult: (q) => consult({ ...q, clerk, host }) });
    const clerk = createClerk({ onChange: () => queueMicrotask(lend), log }); lend();
    crier = createCrier({ onSpeaking: (on) => ear?.speaking(on), log });
  } catch (e) { stats.slip(e); }
}
async function open() {
  const hot = await new Promise((ok) => saves.boot(ok)), want = linked ?? newer(hot, saves.latest())?.code ?? null,
    code = want ?? randomTown(false, !saves.seen);
  const save = want === null ? null : hot?.code === code ? newer(hot, saves.get(code)) : saves.get(code);
  progress({}, save?.history.length ? 'Fetching your laws from the archive' : 'Raising the scenery');
  game.on(react);
  const film = !save && !saves.seen && !flags.skip && !flags.at && !flags.built && isFirstTerm(code); decide(film);
  const note = saves.torn ? 'The old papers could not be read. This is a new town.'
    : flags.nowhere ? 'There is no town of that number. They run from 1000 to 9999.' : null;
  game.begin({ code, save, film, note }).then(() => {
    stats.mark('town'); });
}
async function scenery() {
  const [{ createStage }, { createDirector }, { createStaging }, gags, ...ui] = await Promise.all([import('./stage/stage.js'),
    import('./show/director.js'), import('./show/staging.js'), import('./show/gags.js'),
    import('./ui/sheet.js'), import('./ui/cards.js'), import('./ui/counters.js'), import('./ui/access.js'), import('./ui/hurry.js')]);
  parts = { createDirector, createStaging, gags, ui, uncovered: ui[3].uncovered, caption: ui[3].caption };
  // whoever stands near the film's lens is carved first. Without its facts there is no film, and the player goes straight to the pen
  if (await filmed) try { const f = await import('./show/opening.js'); facts = await f.loadFacts(); parts.createOpening = f.createOpening;
    parts.first = f.firstOf(facts); } catch (e) { stats.slip(e); facts = null; }
  stats.mark('files'); progress({ files: 1, scenery: 0.1 });
  setTimeout(() => progress({ scenery: 0.8 }), 0);
  stage = await createStage($('stage'), { tier, first: parts.first }); stats.mark('stage'); stats.watch(game, stage); progress({ scenery: 0.95 });
  fitOut(); hands($('stage')); stage.whole.then(() => { whole = true; stats.mark('whole'); }, (e) => stageFailed(e, 'boot'));
  requestAnimationFrame((t) => { before = t; frame(t); });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));                  // one frame has been drawn
  await Promise.race([document.fonts?.ready, nap(Math.max(0, 1500 - performance.now()))]);
  progress({ scenery: 1 });
}
addEventListener('visibilitychange', () => { if (document.hidden) saves.flush(); }); addEventListener('pagehide', () => saves.flush());
$('ui').inert = true;
open().catch((e) => { stats.slip(e); townFailed(); });
scenery().then(async () => {
  await report('loaded'); if (flags.test) install({ game, host, clock, stage: () => stage, director: () => director });
  bindTown(travel); more().catch((e) => stats.slip(e)); invite();
  if (flags.built) report({ do: 'open', panel: 'built' });
  // the script lines of the newspaper are fetched now, not at the end, when the connection may have gone
  stage.whole.then(listen, () => { /* reported where it is first waited for */ }).then(() => import('./story/paper.js'))
    .then((p) => p.ready()).catch((e) => stats.slip(e));
}).catch((e) => stageFailed(e, 'boot'));

/** For screenshots: #town-1234-at-2-40-stalls plays the first ticket each week, then stops the show at that week, slot and shot. */
async function pose({ week, slot, shot }) {
  const until = (ok) => new Promise((r) => { if (ok(game.state)) return r(); const off = game.on((s) => { if (ok(s)) { off(); r(); } }); });
  for (;;) {
    if (game.state.screen !== 'problem') await until((s) => s.screen === 'problem' || s.screen === 'ending');
    if (game.state.screen === 'ending') return;
    const here = game.state.week >= week; await game.do('write'); await game.do({ do: 'ticket', i: 0 });
    const sealed = game.do(game.state.reading?.sheet ? 'seal' : 'leave'); await game.do('cried'); await sealed;
    await until((s) => s.screen === 'playing');
    if (here) break; await game.do('ended'); await game.do('next'); while (game.state.screen === 'letters') await game.do('next');
  }
  clock.paused = true; director.seek(slot); director.frame(0); if (shot) stage.shot(shot, { cut: true }); window.__posed = true;
}
