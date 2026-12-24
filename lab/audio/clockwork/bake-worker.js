import { PARTS } from './bake.js';
onmessage = (e) => { try { for (const p of PARTS) { const bank = {}; p(bank, e.data ?? {}); postMessage({ bank }, Object.values(bank).flatMap((b) => b.ch.map((c) => c.buffer))); } } catch (err) { postMessage({ error: String(err) }); } };
