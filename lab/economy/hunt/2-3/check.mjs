// Watching must not change anything.
import { LAWS } from './laws.mjs'; import { town } from './lib.mjs';
for (const id of ['cap-all', 'one-home', 'evict-paid']) { const laws = LAWS.find(l => l[0] === id)[2], a = town({ seed: 2309, laws, weeks: 3 }).hash(), b = town({ seed: 2309, laws, weeks: 3, eyes: false }).hash(); console.log(id, a, b, a === b ? 'same' : 'DIFFERENT'); }
