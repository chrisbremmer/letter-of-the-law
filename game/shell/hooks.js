// What test scripts may see and do in the page (CONTRACTS section 16.1). main.js calls install() once.
// window.__stats is always there. window.__game only with the `test` option, and it changes nothing except through do, seed and debug.
import { check } from '../story/claims.js';
import { drive } from './game.js';

/** The numbers the gates read. The controller counts what it leaves out; main.js adds times and frames. */
export function createStats(tier) {
  const own = { tier, times: {}, frames: 0, faults: [], asides: [] }; let game = null, stage = null, errors = 0;
  return Object.defineProperties(own, {
    watch: { value: (g, s) => { game = g ?? game; stage = s ?? stage; } },
    slip: { value: (why) => { errors++; if (own.faults.length < 40) own.faults.push(String(why?.stack ?? why).split('\n').slice(0,
      2).join(' ').replaceAll(location.origin, '')); } },
    // worth knowing, and no fault of ours: Claude was busy, the voice was refused
    aside: { value: (why) => { if (own.asides.length < 40) own.asides.push(String(why).slice(0, 200)); } },
    mark: { value: (name, at = performance.now()) => { own.times[name] ??= Math.round(at); } },
    calls: { enumerable: true, get: () => stage?.stats?.calls ?? 0 },
    stage: { enumerable: true, get: () => stage?.stats ?? null },
    badClaims: { enumerable: true, get: () => game?.stats.badClaims ?? 0 },
    bad: { enumerable: true, get: () => [...(game?.stats.bad ?? []), ...(game?.stats.faults ?? [])] },
    errors: { enumerable: true, get: () => errors + (game?.stats.errors ?? 0) },
    firstConsequenceMs: { enumerable: true, get: () => game?.stats.firstConsequenceMs ?? null },
    afterSealMs: { enumerable: true, get: () => game?.stats.afterSealMs ?? null } });
}

/** clock: main.js's own { paused, rate, step(ms), to(slot) }. stage and director are functions, because both can be built anew. */
export function install({ game, host, clock, stage, director }) {
  const settled = () => new Promise((ok) => { const ready = (s) => s.screen !== 'curtain' || s.fault;
    if (ready(game.state)) return ok(game.state); const off = game.on((s) => { if (ready(s)) { off(); ok(s); } }); });
  window.__game = Object.freeze({
    get state() { return game.state; }, get log() { return game.log; }, get weeks() { return game.weeks; }, get stage() { return stage(); }, get director() { return director(); },
    do: (action) => game.do(action),
    seed: async (code) => { await game.begin({ code, film: false }); return settled(); },
    time: Object.freeze({ pause: () => { clock.paused = true; }, resume: () => { clock.paused = false; },
      rate: (x) => { clock.rate = Math.max(0, Number(x) || 0); }, step: (ms) => clock.step(ms), to: (slot) => clock.to(slot) }),
    sim: (what) => (typeof what === 'object' && what ? host.send('about', what) : host.send('debug', { what })),
    snapshot: () => director()?.snapshot ?? null,
    play: (player, { fast = false, weeks } = {}) => drive(game, player, { fast, weeks }),
    checkClaims: () => { const bad = []; for (const c of game.claims) { const r = check(c, game.log);
      if (!r.ok) bad.push({ line: c.line, text: c.text, bad: r.bad }); } return { total: game.claims.length, bad }; },
    recover: () => game.recover() });
}
