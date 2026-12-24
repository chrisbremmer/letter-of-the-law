// STUB(1a) of wave 1: exports only, no working code. Owner: term.
// CONTRACTS.md has the interface. The owner replaces this whole file.
// The contract does not name the shared handler. createHost(post) is the name in proto/platform/sim-host.js. Every law gets the same reading.
import { about, endingOf, startOfTerm, weekResult } from '../../tests/fixtures/week.mjs';
import { monday, readings } from '../../tests/fixtures/readings.mjs';
const OPS = { boot: startOfTerm, monday, about: ({ who }) => about(who), seal: weekResult, letters: () => [], patches: () => [], ending: () => endingOf(), resign: () => endingOf('resigned'),
  read: ({ text }) => ({ ...readings().law, typed: text }), take: ({ text }) => ({ ...readings().law, typed: text }), history: () => [], warm: () => null,
  rules: ({ rules, changes, text, via }) => ({ ...readings().law, typed: text, source: via, sheet: { typed: text, toWit: null, rules, changes, via, keepBoth: false } }) };
/** The message handler, shared by the worker and by the page when no worker can start. post(message, transferList). */
export function createHost(post) {
  return ({ id, op, args }) => {
    if (!Object.hasOwn(OPS, op)) return post({ id, ok: false, error: `unknown op: ${op}` });
    const value = OPS[op](args ?? {}); post({ id, ok: true, value }, op === 'seal' ? [value.play.act.buffer] : []);
  };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { const handle = createHost((m, t) => self.postMessage(m, t ?? [])); self.onmessage = (e) => handle(e.data); self.postMessage({ push: 'ready' }); }
