import { bake } from './audio-bake.js';
const t = performance.now();
try { const bank = bake(new URL(self.location.href).searchParams.has('phone')); self.postMessage({ bank, ms: performance.now() - t }, Object.values(bank).flatMap((b) => b.ch.map((c) => c.buffer))); }
catch (e) { self.postMessage({ error: String(e) }); }
