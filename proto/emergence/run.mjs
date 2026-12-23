// One fixed scenario, used by the test and by hash.html, so different JavaScript engines can be compared.
import data from './data.mjs'; import standing from './standing.mjs'; import { makeTown } from './engine.mjs'; import { L } from './cases.mjs';
export function scenario(seed = 7, n = 200, weeks = 2) {
  const t = makeTown(data, { seed, n, standing }); t.run(1);
  t.enact([...standing, ...L.bounty('rat'), L.law('cap', 'cap', ['sell', 'swap'], { good: ['bread', 'cake'], amount: 1.5 }), L.law('noise', 'ban', ['operate'], { noise: 2, when: { from: 20, to: 24 }, fine: 120 }), L.law('wealth', 'tax', ['hold'], { good: ['coin'], percent: 20, over: 80 })]);
  return t.run(weeks).hash();
}
