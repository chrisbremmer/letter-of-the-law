// A small theatre for the sound tests: the real controller and the real director, a stand-in worker, a page of plain objects, and an
// audio that keeps the promises in lab/audio/final/NOTES.md and writes down everything it is asked for. Time is moved by hand.
import '../shell/three-in-node.mjs';
import { mock } from 'node:test';
import { createGame } from '../../game/shell/game.js';
import { createSaves } from '../../game/shell/save.js';
import { fakeHost, fakeStore } from '../shell/fake-host.mjs';
import { snapshot as filled } from '../fixtures/snapshot.mjs';
import { wire } from '../../game/sound/cues.js';
const { createDirector } = await import('../../game/show/director.js');

const LENGTH = { seal: 2.9, loophole: 2.5, scheme: 3.5, fine: 1.9, newspaper: 3.1, win: 8.2, loss: 8.6 }, FREES = ['stamp', 'seal', 'newspaper', 'win', 'loss'];
export const isSting = (name) => name in LENGTH;
export const NAMES = ['hover', 'tap', 'back', 'toggle', 'tick', 'open', 'close', 'decline', 'paper', 'page', 'crumple', 'quill', 'wax', 'stamp', 'coin', 'bell', ...Object.keys(LENGTH)];

/** ctx: 'suspended' until a touch, as in a browser. call() is a phone call, which only a touch after it can undo. */
export function fakeAudio(clock, { ctx = 'suspended', broken = null } = {}) {
  const a = { heard: [], states: [], mood: {}, ctx, paused: false, held: 0, ducked: false, calls: [], onCall: false };
  const fail = (what) => { a.calls.push(what); if (broken?.includes(what)) throw new Error(`${what} broke`); };
  return Object.assign(a, { ready: Promise.resolve(true),
    setState(s) { fail('setState'); for (const k in s) if (!Number.isFinite(s[k])) throw new Error(`${k} is ${s[k]}`); a.states.push({ t: clock(), ...s }); Object.assign(a.mood, s); },
    play(name, { gain = 1, hold = false } = {}) {
      fail('play'); if (!NAMES.includes(name)) throw new Error(`no sound ${name}`); if (a.paused || a.ctx !== 'running') return 0;
      const t = clock(); if (hold) a.held = t + 25000; else if (FREES.includes(name) && a.held > t) a.held = 0;
      a.heard.push({ t, name, gain, hold }); return LENGTH[name] ?? 0.4; },
    duck(on) { fail('duck'); a.ducked = on; }, setVolume() {}, clock: () => ({ playing: a.held < clock() }), stats: () => ({}), dispose() {},
    async suspend() { fail('suspend'); a.paused = true; a.ctx = 'suspended'; }, async resume() { fail('resume'); a.paused = false; if (!a.onCall) a.ctx = 'running'; },
    call(on) { a.onCall = on; a.ctx = 'interrupted'; } });
}
export function fakePage() {
  const on = new Map();
  return { hidden: false, listeners: () => [...on.values()].reduce((n, s) => n + s.size, 0),
    addEventListener(t, f) { if (!on.has(t)) on.set(t, new Set()); on.get(t).add(f); }, removeEventListener(t, f) { on.get(t)?.delete(f); },
    fire(type, target = {}) { for (const f of [...on.get(type) ?? []]) f({ type, target }); },
    hide(yes) { this.hidden = yes; this.fire('visibilitychange'); } };
}
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };

/** change(week): alters what the stand-in worker gives. real: false for a director that has only the contract's `slot`. */
export async function open({ change = () => {}, ending = null, real = true, store = fakeStore(), reload = false, audio: how, settings = {}, letters = null } = {}) {
  mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e6 });
  const clock = () => Date.now(), host = fakeHost({ overAt: ending ? 1 : 5 }), send = host.send.bind(host);
  host.send = async (op, args) => { const v = await send(op, args); if (op === 'seal') { change(v); if (v.over && ending) v.over.how = ending; }
    if (op === 'ending' && ending) v.how = ending; if (op === 'boot') v.weeks.forEach(change); return op === 'letters' && letters ? letters : v; };
  const saves = createSaves({ store: () => store, hot: () => null }); saves.settings = { ...saves.settings, ...settings };
  const game = createGame({ host, saves, check: () => ({ ok: true, bad: [] }), now: clock }), page = fakePage(), audio = fakeAudio(clock, how), errors = [], captions = [];
  const stage = { shot() {}, apply() {}, capture: async () => null }, log = { arrivals: [], screens: [] };
  const staging = () => ({ fill(s) { s.people.marks.set(filled().people.marks); } });
  const full = createDirector({ stage, staging, log: () => game.log, code: () => 1234, problem: () => 'rats', reduced: () => game.state.settings.motion === false,
    onStop: (s) => game.do({ do: 'arrive', stop: s.id }), onEnd: () => game.do('ended') });
  const director = real ? full : { get slot() { return full.slot; } };
  // what main.js does
  let last = null, shown = null, cry = 0, seen = null;
  game.on((s) => { const from = last; last = s.screen; if (s.screen === from) return; log.screens.push({ t: clock(), screen: s.screen });
    if (s.screen === 'sealing') cry = clock() + 2600; if (s.screen === 'problem') full.rest({ monday: s.monday, weeks: game.weeks, log: game.log });
    if (s.screen === 'playing' || s.screen === 'card') { if (shown === s.result) full.resume(); else { shown = s.result; full.play(s.result, s.stops);
      const stop = s.stops[s.screen === 'card' ? s.stop : s.stop - 1]; if (stop) full.seek(stop.slot, s.screen === 'card' ? { at: stop.id } : { after: stop.id }); } } });
  const boot = async () => { await game.begin({ code: 1234, save: reload ? saves.get(1234) : null }); await game.do('loaded'); await settle(); };
  await boot();
  const off = wire(game, director, audio, { caption: (t) => captions.push(t), onError: (e) => errors.push(e), doc: page, now: clock });
  const T = { game, director: full, audio, page, off, errors, captions, store, saves, log, clock, settle,
    /** Runs the page for so long, or until something is so. */
    async run(ms, done = () => false) {
      for (let t = 0; t < ms && !done(); t += 20) {
        if (cry && clock() >= cry) { cry = 0; game.do('cried'); }
        if (!page.hidden) { full.frame(0.02); if (game.state.screen === 'playing') game.at(full.slot); }
        const s = game.state; mock.timers.tick(20); if (s !== seen || s.busy) await new Promise((r) => setImmediate(r)); seen = game.state; }
      return T; },
    /** A finger on a button: what the browser sends, then what the button does. */
    async tap(...what) { const b = { disabled: false, closest: () => b }; page.fire('pointerup', b); page.fire('click', b); for (const a of what) game.do(a); await settle(); mock.timers.tick(1); await settle(); return T; },
    until: (screen, ms = 60000) => T.run(ms, () => game.state.screen === screen),
    names: (from = 0) => audio.heard.filter((x) => x.t >= from && x.gain > 0).map((x) => x.name), first: (name) => audio.heard.find((x) => x.name === name && x.gain > 0),
    when: (screen) => log.screens.findLast((x) => x.screen === screen)?.t };
  return T;
}
/** Nothing may be stacked: desk sounds keep their distance, and one remark of the band ends before the next, unless the scene has changed. */
export function stacked(T) {
  const list = T.audio.heard.filter((x) => x.gain > 0), desk = list.filter((x) => !isSting(x.name)), out = [];
  desk.forEach((x, i) => { if (i && x.t - desk[i - 1].t < 100) out.push(`${desk[i - 1].name} and ${x.name} ${x.t - desk[i - 1].t} ms apart`); });
  list.forEach((x, i) => { const y = list[i + 1]; if (y && isSting(x.name) && y.t === x.t) out.push(`${x.name} and ${y.name} at once`); });
  return out;
}
export const done = () => mock.timers.reset();
