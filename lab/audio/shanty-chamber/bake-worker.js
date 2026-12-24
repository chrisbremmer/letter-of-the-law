import { bakeParts } from './bake.js';
onmessage = (e) => { for (const [, make] of bakeParts(e.data)) { const bank = make(); postMessage(bank, [...new Set(Object.values(bank).flatMap((b) => b.ch.map((c) => c.buffer)))]); } postMessage(null); };
