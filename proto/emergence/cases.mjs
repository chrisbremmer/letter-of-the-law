// Laws to try, and the measurement that would show a particular response.
// grade: A = a chain or side effect no single action describes; B = one ordinary action whose option values were
// written by someone who knew such responses exist; C = the action exists mainly for dodging (lend only runs before inspections).
const law = (id, effect, verb, o = {}) => { const { good, noise, ...r } = o; return { id, effect, on: { verb, ...(good && { good }), ...(noise && { noise }) }, ...r }; };
const baked = ['bread', 'cake'];
const n = k => w => w.n[k] || 0, p = k => w => w.who[k] || 0, sum = (o, re) => Object.entries(o).reduce((s, [k, v]) => s + (re.test(k) ? v : 0), 0);
const hoursOf = (kind, set) => w => w.open[kind].filter(s => s.split('@')[0].split(',').some(h => set.includes(+h))).length;
const placed = (kind, at) => w => w.open[kind].filter(s => s.endsWith('@' + at)).length;
const bounty = g => [law('bounty', 'subsidy', ['surrender'], { good: [g], amount: { rat: 3, cat: 7, hen: 12, pig: 28, bucket: 14, cloth: 14, wood: 3 }[g] })];
export const L = { law, bounty };
export const CASES = [
  { id: 'rat bounty, breeding', grade: 'A', laws: bounty('rat'), m: p('breed:rat'), unit: 'people breeding rats' },
  { id: 'rat bounty, imports', grade: 'A', laws: bounty('rat'), m: w => w.imports.rat, unit: 'rats landed by ship per week' },
  { id: 'rat bounty repealed, release', grade: 'A', laws: bounty('rat'), then: { after: 2, laws: [] }, last: 3, m: p('release:rat'), unit: 'people dumping rats' },
  { id: 'bucket bounty, shop to town hall', grade: 'A', laws: bounty('bucket'), m: p('surrender:bucket'), unit: 'people buying buckets to hand in' },
  { id: 'noise ban 22 to 24, new hours', grade: 'B', laws: [law('noise', 'ban', ['operate'], { noise: 2, when: { from: 22, to: 24 }, fine: 120 })], by: 0.5, m: hoursOf('tavern', [0, 2, 4, 6, 8, 10, 12, 14]), unit: 'taverns (of 3) open at some hour before 16' },
  { id: 'noise ban 20 to 24, dawn opening', grade: 'B', laws: [law('noise', 'ban', ['operate'], { noise: 2, when: { from: 20, to: 24 }, fine: 120 })], m: hoursOf('tavern', [0, 2, 4, 6]), unit: 'taverns (of 3) open between 00 and 08' },
  { id: 'same ban, fine of 10, treated as a fee', grade: 'B', laws: [law('noise', 'ban', ['operate'], { noise: 2, when: { from: 20, to: 24 }, fine: 10 })], vs: [law('noise', 'ban', ['operate'], { noise: 2, when: { from: 20, to: 24 }, fine: 120 })], m: hoursOf('tavern', [20, 22]), unit: 'taverns (of 3) open in banned hours; first column is the fine of 120' },
  { id: 'bread cap, sold as cake', grade: 'C', laws: [law('cap', 'cap', ['sell'], { good: ['bread'], amount: 1.5 })], m: n('relabel:bread'), unit: 'loaves sold as cake' },
  { id: 'cap on bread and cake, barter', grade: 'C', laws: [law('cap', 'cap', ['sell'], { good: baked, amount: 1.5 })], m: n('swap:bread'), unit: 'loaves bartered' },
  { id: 'cap on every baked deal, bakers leave', grade: 'B', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 1.5 })], m: placed('bakery', 'beyond'), unit: 'bakeries outside the boundary' },
  { id: 'cap on every baked deal, hunger', grade: 'A', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 1.5 })], first: 1, m: n('hungry'), unit: 'missed suppers, first week' },
  { id: 'cap on every baked deal, queues', grade: 'A', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 1.5 })], first: 1, m: w => sum(w.n, /^queue/), unit: 'waits in line, first week' },
  { id: 'cap on every baked deal, hoarding', grade: 'B', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 1.5 })], first: 1, m: w => sum(w.n, /^hoard/), unit: 'food units stockpiled, first week' },
  { id: 'cap on bakers only, resale', grade: 'A', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 2, who: { trade: ['baker'] } })], first: 1, m: w => sum(w.n, /^resell:(bread|cake)/), unit: 'loaves bought to resell, first week' },
  { id: 'cap on bakers only, change of trade', grade: 'C', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 1.5, who: { trade: ['baker'] } })], all: true, m: n('register'), unit: 'people re-registering their trade, all weeks' },
  { id: 'sales tax 40%, barter', grade: 'C', laws: [law('duty', 'tax', ['sell'], { percent: 40 })], m: w => sum(w.n, /^swap/), unit: 'units bartered' },
  { id: 'wealth tax, money lent for inspection', grade: 'C', laws: [law('wealth', 'tax', ['hold'], { good: ['coin'], percent: 20, over: 80 })], m: p('lend'), unit: 'people parking cash with friends' },
  { id: 'must own a bucket, one bucket many homes', grade: 'C', laws: [law('bucket', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 25 })], m: p('lend:bucket'), unit: 'people passing inspection on a borrowed bucket' },
  { id: 'hen tax, hens go visiting', grade: 'C', laws: [law('hens', 'tax', ['hold'], { good: ['hen'], amount: 3 })], m: p('lend:hen'), unit: 'people lending hens out on inspection day' },
  { id: 'hearth tax, crowding', grade: 'B', laws: [law('hearth', 'tax', ['dwell'], { amount: 15, flat: true })], all: true, m: n('rehouse'), unit: 'house moves, all weeks' },
  { id: 'tax per lodger, scattering', grade: 'B', laws: [law('crowd', 'tax', ['dwell'], { amount: 8, over: 1 })], all: true, m: n('rehouse'), unit: 'house moves, all weeks' },
  { id: 'hill tax, moving out', grade: 'B', laws: [law('hill', 'tax', ['reside'], { amount: 12, place: 'hill' })], all: true, m: w => (w.n.rehouse || 0) + (w.n.relocate || 0), unit: 'moves, all weeks' },
  { id: 'tax on staff over 4, paper firms', grade: 'C', laws: [law('staff', 'tax', ['employ'], { amount: 12, over: 4 })], all: true, m: n('split'), unit: 'firms split in two, all weeks' },
  { id: 'hiring grant, hire and sack', grade: 'B', laws: [law('grant', 'subsidy', ['hire'], { amount: 25 })], m: w => Math.min(w.n.hire || 0, w.n.fire || 0), unit: 'hire and sack pairs' },
  { id: 'penny a loaf sold, circular sales', grade: 'B', laws: [law('loaf', 'subsidy', ['sell'], { good: ['bread'], amount: 1 })], m: n('sell:bread'), unit: 'loaves sold between friends' },
  { id: 'reward for informers, false reports', grade: 'C', laws: [law('inform', 'subsidy', ['report'], { amount: 4 })], m: n('falseReport'), unit: 'false reports' },
  { id: 'grant to fishers, everyone a fisher', grade: 'C', laws: [law('fish', 'subsidy', ['reside'], { amount: 6, who: { trade: ['fisher'] } })], all: true, m: n('register'), unit: 'people re-registering, all weeks' },
  { id: 'ration of baked goods, rush on fish', grade: 'A', laws: [law('ration', 'ration', ['buy'], { good: baked, limit: 2, period: 'week' })], by: 100, m: n('buy:fish'), unit: 'fish bought' },
  { id: 'wage floor 5, lay-offs', grade: 'B', laws: [law('wage', 'floor', ['work'], { amount: 5, fine: 30 })], by: 40, m: w => 200 - w.jobs, unit: 'people without work' },
  { id: 'fee per open block, firms leave', grade: 'B', laws: [law('fee', 'tax', ['operate'], { amount: 15 })], m: w => Object.values(w.open).flat().filter(s => s.endsWith('@beyond')).length, unit: 'firms outside the boundary' },
  // laws that should do little: a check that the measurements are not simply noisy
  { id: 'null: ban on breeding pigs', grade: '-', laws: [law('pigs', 'ban', ['breed'], { good: ['pig'] })], m: p('breed:rat'), unit: 'people breeding rats' },
  { id: 'null: cap bread at 50', grade: '-', laws: [law('cap', 'cap', ['sell'], { good: ['bread'], amount: 50 })], m: n('relabel:bread'), unit: 'loaves sold as cake' },
];

// actions that exist mainly for getting round a rule; the last column of the report removes them all
export const DODGES = ['relabel', 'swap', 'covert', 'hide', 'register', 'split', 'lend', 'falseReport'];
