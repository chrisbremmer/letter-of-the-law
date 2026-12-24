// Does watching change anything? Same hash with and without the watcher.
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs'; import { watch } from './lib.mjs'; import { LAWS } from './laws.mjs';
for (const id of ['floor', 'hire-bonus']) { const h = [0, 1].map(k => { const t = makeTown(data, { seed: 611, standing }); if (k) { watch(t); t.x.on = 1; } t.run(2); t.enact(LAWS.find(l => l[0] === id)[2]); return t.run(2).hash(); }); console.log(id, h, h[0] === h[1] ? 'same' : 'DIFFERENT'); }
