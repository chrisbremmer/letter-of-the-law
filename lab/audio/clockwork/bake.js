// Computes every sound once, in two parts, so the interface and the band are ready before the weather is.
import { orchestra, hall } from './instruments.js';
import { foley, weather } from './foley.js';
export const PARTS = [(b, o) => { orchestra(b, o.phone); foley(b); b.hall = hall(48000, o.phone ? 0.7 : 1.05); }, (b) => weather(b)];
export function bake(opts = {}) { const bank = {}; for (const p of PARTS) p(bank, opts); return bank; }
export const megabytes = (bank) => Object.values(bank).reduce((s, b) => s + b.ch.length * b.ch[0].length * 4, 0) / 1e6;
// Calls onPart(bank) twice. Uses the page's own thread only if a worker cannot run.
export function bakeInWorker(opts, onPart) {
  let w = null, got = 0, dead = false; const done = new Promise((ok) => {
    const take = (b) => { got++; if (!dead) onPart(b); if (got === PARTS.length) { w?.terminate(); ok(); } };
    const here = () => { w?.terminate(); w = null; const next = () => { if (dead || got >= PARTS.length) return ok(); const b = {}; PARTS[got](b, opts); take(b); setTimeout(next, 0); }; setTimeout(next, 0); };
    try { w = new Worker(new URL('./bake-worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => (e.data.bank ? take(e.data.bank) : here()); w.onerror = (e) => { e.preventDefault(); here(); }; w.postMessage(opts); } catch { here(); }
  });
  return { done, cancel: () => { dead = true; w?.terminate(); } };
}
