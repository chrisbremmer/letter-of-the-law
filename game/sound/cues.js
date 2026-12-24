// When each sound is heard: turns what the game and the director are doing into calls on sound/audio.js (CONTRACTS section 13).
// main.js calls wire() once the sound has loaded (loading step 7), after the paper is mounted, and off() before it builds another stage.
// It only listens. It never changes the game, and if the sound fails the game goes on in silence.
//
// Three rules keep it quiet: a sound belongs to something that has just appeared; one desk sound at a time, and a newer one takes the
// place of one still waiting; nothing is saved up, so a sound that missed its moment (skipped, hidden, muted) is never heard.
import { ACTIONS } from '../sim/data.js';
import { CAST } from '../data/roster.js';

const POLL = 80;                              // ms between looks at the director, who sends no events of his own
const GAP = 110;                              // ms between two desk sounds, so that a tap and the paper it brings stay two sounds
const STAMP_LANDS = 1185;                     // ms from the case card to the stamp touching it: `.stamp` in ui/style.css
const INK = 60, STROKE = 210;                 // ms a word takes to ink in (`.law-text span`), and one stroke of the quill
const WHOLE_CRY = 45000;                      // the longest the crier may keep the music down, should nobody say that he has finished
const SPEND = 2, MISSED = 203 / 20;           // coins that make a sound; suppers missed on one night that make a week plain
const CAUGHT = ACTIONS.indexOf('caught'), DODGING = 8, CAUGHT_FLAG = 64, HIDDEN = 1, DESKS = [12, 13];     // granary and courthouse
const WEEK = ['playing', 'card'], READ = ['reading', 'change'], BOOKS = ['book', 'residents', 'menu', 'built'];
const WON = ['survived', 'tolerated', 'missed'];

/** What a meaningful sound says, for `caption` in ui/access.js. The rest repeat what is seen, and the sheet captions the seal. */
export const CAPTIONS = { loophole: 'The band stops playing', scheme: 'The band stops, slyly',
  fine: 'Coins change hands', bell: 'The church bell rings', newspaper: 'The press is running', win: 'The band plays you in',
  loss: 'The band winds down' };

const clamp = (x) => Math.min(1, Math.max(0, x)), step = (x, by) => Math.round(x / by) * by;

/**
 * wire(game, director, audio) -> off. director: the director, or a function that gives the one in use.
 * caption(text): shows a sound in words. onError(e): counts a failure.
 * off.speaking(on) belongs in the crier's onSpeaking: everything else steps back while he talks.
 */
export function wire(game, director, audio, { caption = null, onError = null, doc = globalThis.document,
  now = () => performance.now() } = {}) {
  let was = game.state, dead = false, faults = 0, made = 0, lastAt = -1e9, stingUntil = 0, held = false, waiting = 0, crying = 0;
  let script = [], sent = {}, week = { result: null }, keyAt = -1e9;
  const hidden = () => Boolean(doc?.hidden), wanted = () => was.settings?.sound !== false, audible = () => !dead && wanted() && !hidden();

  // ---- calling the sound, which may fail --------------------------------------------------------------------
  function slip(e) {
    try { onError?.(e); } catch { /* counted or not, it stays here */ }
    if (++faults === 8 && !dead) { off(); try { audio.suspend()?.catch?.(() => {}); } catch { /* silent already */ } }
  }
  const safe = (fn) => { if (dead) return 0; try { const r = fn(); r?.catch?.(slip); return r; } catch (e) { slip(e); return 0; } };
  function play(name, how) {
    if (!audible()) return 0;
    made++; lastAt = now(); const seconds = Number(safe(() => audio.play(name, how))) || 0;
    if (seconds > 0 && caption && CAPTIONS[name]) safe(() => caption(CAPTIONS[name]));
    return seconds;
  }
  const drop = () => { clearTimeout(waiting); waiting = 0; };
  /** A desk sound: at once, or as soon as the last one has cleared the ear. Returns how long that is. */
  function desk(name, how) {
    if (!audible()) return 0; drop(); made++; const wait = Math.max(0, lastAt + GAP - now());
    if (!wait) play(name, how); else waiting = setTimeout(() => { waiting = 0; play(name, how); }, wait);
    return wait;
  }
  /** The band's own remark. It stops playing for it, and with `hold` stays silent until the stamp. */
  function sting(name, hold = false) {
    drop(); const seconds = play(name, hold ? { hold: true } : undefined);
    if (seconds) { stingUntil = now() + seconds * 1000; held = hold; }
    return seconds;
  }
  function stamp() { drop(); held = false; play('stamp'); }
  /** The scene moved on without a stamp. An unheard one brings the band back. */
  function release() { if (!held || !audible()) return; held = false; safe(() => audio.play('stamp', { gain: 0 })); }

  // ---- what belongs to the present scene, and ends with it ----------------------------------------------------
  const later = (fn, ms) => { script.push(setTimeout(() => safe(fn), Math.max(0, ms))); };
  const scene = () => { script.forEach(clearTimeout); script = []; drop(); };
  const calm = () => was.settings?.motion === false || Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  // ---- the paper ------------------------------------------------------------------------------------------------
  /** The quill is heard while the words ink in, and not after. */
  function inked(s, again) {
    const words = (s.reading?.parts ?? []).reduce((n, p) => n + String(p.law ?? '').split(/\s+/).length, 0);
    const strokes = again || calm() ? 1 : Math.min(5, Math.max(2, Math.ceil(words * INK / STROKE)));
    const wait = desk('quill'); for (let i = 1; i < strokes; i++) later(() => desk('quill', { gain: 0.9 ** i }), wait + i * STROKE);
  }
  /** The same rule as ui/cards.js: some cards have no stamp. */
  const stamped = (stop) => ['inventor', 'spread', 'oddity'].includes(stop.kind) || !stop.legal;
  function card(s) {
    const stop = s.stops[s.stop]; if (!stop) return;
    if (!stamped(stop)) { desk('paper'); release(); } else if (calm()) stamp(); else { desk('paper'); later(stamp, STAMP_LANDS); }
  }
  function ending(s) {
    // one remark at a time. The press first, because the page comes up from below in that moment; then the band's opinion of it
    const verdict = WON.includes(s.ending?.how) ? 'win' : 'loss', seconds = sting('newspaper');
    later(() => sting(verdict), seconds ? seconds * 1000 + 60 : 0);
  }
  const letter = (s) => (s.letters?.[0]?.kind === 'scheme' ? sting('scheme') : desk('paper'));
  function arrived(s, from) {
    scene(); if (!['playing', 'card', 'ending', 'sealing'].includes(s.screen)) release();
    switch (s.screen) {
      case 'writing': return desk([...READ, 'offers'].includes(from) ? 'back' : 'paper');
      case 'reading': case 'change': return inked(s, false);
      case 'offers': return desk(s.reading?.status === 'nothing' ? 'decline' : 'paper');
      case 'sealing': return s.reading?.sheet && READ.includes(from) ? sting('seal') : desk('close');       // or the book is shut
      case 'playing': return release();                                   // from a card left before its stamp came down
      case 'card': return card(s);
      case 'letters': return letter(s);
      case 'sunday': case 'problem': return desk('page');
      case 'ending': return ending(s);
      default: return undefined;
    }
  }
  function panel(p, q) {
    if (p && q && p.kind === q.kind && p.id === q.id) return;             // the same card, now filled in
    if (p) desk(BOOKS.includes(p.kind) ? 'open' : 'paper'); else desk(BOOKS.includes(q.kind) ? 'close' : 'back');
  }

  function heard(s) {
    const from = was; was = s; if (dead || s === from) return;
    const loud = s.settings?.sound !== false;
    if (loud !== (from.settings?.sound !== false)) {
      if (!loud) { scene(); safe(() => audio.suspend()); return; }
      safe(() => audio.resume()); if (s.screen !== 'playing') release(); }
    if (s.fault || s.screen === 'curtain' || from.screen === 'curtain') {   // a reload, a new town, a repair: nothing has just happened
      if (s.screen !== from.screen || (s.fault && !from.fault)) { scene(); release(); }
    } else if (s.screen !== from.screen) arrived(s, from.screen);
    else if (s.reading !== from.reading && s.reading && s.screen !== 'writing') {
      scene(); if (s.screen === 'offers') desk(s.reading.status === 'nothing' ? 'decline' : 'paper');
      else inked(s, s.reading.typed === from.reading?.typed);
    } else if (s.letters !== from.letters && s.screen === 'letters') letter(s);
    else if (s.settings !== from.settings) desk('toggle');
    else if (s.panel !== from.panel) panel(s.panel, from.panel);
    mood(s);
  }

  // ---- the week on stage --------------------------------------------------------------------------------------------
  const show = () => (typeof director === 'function' ? director() : director) ?? {};
  /** Hunger never shares a week with a joke. The log knows it already, and all it does here is leave a sound out. */
  function isPlain(r) {
    const [a] = r.days ?? []; if (!Number.isFinite(a)) return false;
    for (let d = a; d < a + 7; d++) {
      if (Number(safe(() => game.log?.ask?.({ k: 'SUPPER', where: { d, ate: 0 }, get: 'count' }))) > MISSED) return true; }
    return false;
  }
  function opened(s) {
    const first = (kind) => s.stops.findIndex((x) => x.kind === kind), lead = first('inventor') < 0 ? first('spread') : first('inventor');
    week = { result: s.result, lead, plain: isPlain(s.result), done: new Set(), looked: new Set(), day: Math.floor((s.slot ?? 0) / 12),
      dodgers: 0, counted: -1 };
  }
  /** What the band says when the camera finds the next stop's person: once a week for the first round the law, always for Ottilie. */
  function remark(s) {
    const stop = s.stops[s.stop]; if (!stop || week.plain || !['inventor', 'spread'].includes(stop.kind)) return null;
    return stop.who === CAST.OTTILIE ? 'scheme' : s.stop === week.lead ? 'loophole' : null;
  }
  /** The part of the plan between the last card and the next: where in it the show is now, and where the camera arrives. */
  function place(s, d) {
    const slot = Number.isFinite(d.slot) ? d.slot : s.slot ?? 0, segs = d.segments, stop = s.stops[s.stop];
    // a director that shows only its clock, as the contract has it, is taken at the hour of the stop
    if (!segs?.length) return { slot, seg: null, there: Boolean(stop) && slot >= stop.slot && slot < stop.slot + 1 };
    const card = segs.findIndex((x) => x.kind === 'card' && x.stop?.id === stop?.id), end = card < 0 ? segs.length : card;
    let from = end; while (from > 0 && segs[from - 1].kind !== 'card') from--;
    const act = segs.slice(from, end), seg = act.findLast((x) => x.from <= slot + 1e-6 && slot <= x.to + 1e-6) ?? null;
    const hold = act[act.findLastIndex((x) => x.kind === 'sweep') + 1];
    return { slot, seg, there: card >= 0 && Boolean(hold) && slot >= hold.from - 1e-6 && slot <= segs[card].to + 1e-6
      && seg?.kind === 'hold' && (d.state ?? 'play') === 'play' };
  }
  function watch(s) {
    if (week.result !== s.result) opened(s);
    const d = show(), at = place(s, d), stop = s.stops[s.stop], name = remark(s);
    // 1. the discovery: the camera has arrived and the act is still to come
    if (at.there && !week.done.has(s.stop)) { week.done.add(s.stop); if (name) sting(name, true); }
    // 2. the day ribbon
    const slot = Math.min(83, Math.floor(at.slot)), day = Math.floor(slot / 12), quiet = held || now() < stingUntil;
    if (day > week.day) { week.day = day; if (!quiet) desk(day === 6 ? 'bell' : 'tick'); }
    // 3. money, where the camera is standing still to see it
    const seen = at.seg?.kind === 'hold' ? at.seg.focus : !at.seg && at.there ? stop : null, p = s.result?.play;
    if (!seen || !p || week.looked.has(slot)) return;
    week.looked.add(slot); if (quiet) return;
    const taken = p.cues?.some((c) => c.slot === slot && c.act === CAUGHT && (c.who === seen.who || c.spot === seen.spot))
      || (seen.who >= 0 && (p.flags[slot * p.P + seen.who] & CAUGHT_FLAG) > 0);
    if (taken) sting('fine');
    else if (slot > 0 && DESKS.includes(seen.spot) && Math.abs(p.town[slot * 4] - p.town[slot * 4 - 4]) >= SPEND) desk('coin');
  }

  // ---- the band's mood -------------------------------------------------------------------------------------------------
  /** As in ui/counters.js: while a week plays, the figures of the hour on stage, never Sunday's. */
  function counters(s) {
    const w = s.result; if (!w || s.screen === 'sealing') return s.monday?.counters;
    if (!WEEK.includes(s.screen)) return s.screen === 'ending' && s.ending?.counters ? s.ending.counters : w.after;
    const i = (s.slot ?? 0) * 4, t = w.play?.town; return t && { purse: t[i], bread: t[i + 1], trust: t[i + 2] };
  }
  function dodgers(s) {
    const p = s.result?.play, slot = s.slot ?? 0; if (!p?.flags || !WEEK.includes(s.screen)) return 0;
    if (week.counted !== slot) { let n = 0; for (let i = slot * p.P, end = i + 203; i < end; i++) if (p.flags[i] & DODGING) n++;
      week.dodgers = n; week.counted = slot; }
    return week.dodgers;
  }
  /** Houses that burnt since yesterday. The music is not told of a fire that nobody has seen yet. */
  function burning(s) {
    const h = s.result?.play?.homes?.state, day = Math.floor((s.slot ?? 0) / 12); if (!h || !day || !WEEK.includes(s.screen)) return false;
    for (let i = 0; i < 84; i++) if ((h[day * 84 + i] & 2) && !(h[(day - 1) * 84 + i] & 2)) return true;
    return false;
  }
  function mood(s) {
    if (s.screen === 'curtain') return;
    if (WEEK.includes(s.screen) && s.result && week.result !== s.result) opened(s);
    const d = show(), snap = d.state === 'dark' ? null : d.snapshot, c = counters(s), next = {};
    const hour = snap?.hour ?? (s.slot === null || s.slot === undefined ? 8 : (s.slot % 12) * 2 + 1);
    next.hour = step(hour, 0.25) % 24;
    if (c) {
      next.trust = step(clamp(c.trust / 100), 0.01);
      next.trouble = step(clamp(1 - c.purse / 800), 0.02);                 // from 400 shillings down. Coins are counted aloud under 200
      next.crisis = burning(s) ? 1 : step(clamp((3 - c.bread) / 2), 0.05); // over half once Bread is under the two days that lose a term
    }
    // on tiptoe towards the discovery
    next.dodge = step(Math.max(clamp(dodgers(s) / 25), WEEK.includes(s.screen) && remark(s) ? 0.8 : 0), 0.02);
    next.rain = step(clamp(snap?.rain ?? 0), 0.05);
    const marks = snap?.people?.marks; let out = 0; if (marks) for (let i = 0; i < 203; i++) if (!(marks[i] & HIDDEN)) out++;
    next.crowd = step(marks ? clamp(out / 110) : hour > 6 && hour < 21 ? 0.4 : 0.05, 0.05);
    for (const k in next) if (!Number.isFinite(next[k]) || next[k] === sent[k]) delete next[k];
    if (Object.keys(next).length) { Object.assign(sent, next); safe(() => audio.setState(next)); }
  }
  function look() {
    if (dead || hidden()) return;
    safe(() => { const s = game.state; if (s.screen === 'playing') watch(s); mood(s); });
  }

  // ---- the page: taps, a hidden tab, a phone call ---------------------------------------------------------------------------
  /** Any touch may wake the sound: the first one of all, and the first after a phone call has taken it away. */
  function touched(e) {
    if (dead || !wanted()) return;
    if (e.type === 'keydown') { if (now() - keyAt < 1000) return; keyAt = now(); }
    safe(() => audio.resume());
  }
  /** A pressed button taps, unless what it brings has a sound of its own. */
  function pressed(e) {
    const b = e.target?.closest?.('button,a,summary,[role=button]'); if (!b || b.disabled || !audible()) return;
    const before = made; setTimeout(() => { if (!dead && made === before) desk('tap'); }, 0);
  }
  const untouched = () => globalThis.navigator?.userActivation?.hasBeenActive === false;
  function turned() {
    if (dead) return;
    if (hidden()) { scene(); safe(() => audio.suspend()); return; }
    if (!wanted() || untouched()) return; safe(() => audio.resume());
    if (held && was.screen !== 'playing') release();                     // its stamp came down while nobody was looking
  }
  const WAKES = ['pointerup', 'touchend', 'click', 'keydown'];
  for (const t of WAKES) doc?.addEventListener?.(t, touched, { capture: true, passive: true });
  doc?.addEventListener?.('click', pressed, true); doc?.addEventListener?.('visibilitychange', turned);
  const unheard = game.on(heard), timer = setInterval(look, POLL);

  function off() {
    if (dead) return; scene(); clearTimeout(crying); clearInterval(timer); unheard?.();
    for (const t of WAKES) doc?.removeEventListener?.(t, touched, { capture: true });
    doc?.removeEventListener?.('click', pressed, true); doc?.removeEventListener?.('visibilitychange', turned);
    release(); safe(() => audio.duck(false)); dead = true;
  }
  off.speaking = (on) => {
    if (dead) return; clearTimeout(crying); safe(() => audio.duck(on === true));
    if (on) crying = setTimeout(() => off.speaking(false), WHOLE_CRY);
  };
  // some browsers let a page sound before anybody has touched it. The opening is silent until then
  if (!wanted() || hidden() || untouched()) safe(() => audio.suspend());
  safe(() => mood(was));
  return off;
}
