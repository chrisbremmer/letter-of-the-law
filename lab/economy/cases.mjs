// Laws to try, and the measurement that shows a particular response. The engine knows nothing of this file.
// grade A: a chain no single action describes.  B: an ordinary action whose values shift.  C: an action that exists mainly to get round a rule.
const law = (id, effect, verb, o = {}) => { const { good, noise, ...r } = o; return { id, effect, on: { verb, ...(good && { good }), ...(noise && { noise }) }, ...r }; };
const n = k => w => w.n[k] || 0, p = k => w => w.who[k] || 0, sum = re => w => Object.entries(w.n).reduce((s, [k, v]) => s + (re.test(k) ? v : 0), 0);
const hoursOf = (kind, set) => w => (w.open[kind] || []).filter(s => s.split('@')[0].split(',').some(h => h !== '' && set.includes(+h))).length, away = w => Object.values(w.open).flat().filter(s => s.endsWith('@beyond')).length;
const baked = ['bread', 'cake'], drink = ['ale', 'gin'], pub = ['ale', 'cordial', 'gin'];
const bounty = (g, amount) => [law('bounty', 'subsidy', ['surrender'], { good: [g], amount })];
const curfew = fine => [law('curfew', 'ban', ['operate'], { noise: 2, when: { from: 20, to: 24 }, fine })];
export const L = { law, bounty, curfew };
export const CASES = [
  { id: 'rat bounty, breeding', grade: 'A', laws: bounty('rat', 3), m: p('breed:rat'), unit: 'people breeding rats' },
  { id: 'rat bounty, repeal, release', grade: 'A', laws: bounty('rat', 3), then: { after: 4, laws: [] }, last: 2, m: p('release:rat'), unit: 'people dumping rats' },
  { id: 'hen bounty, breeding', grade: 'A', laws: bounty('hen', 14), m: p('breed:hen'), unit: 'people breeding hens' },
  { id: 'bucket bounty, shop to town hall', grade: 'A', laws: bounty('bucket', 16), m: p('surrender:bucket'), unit: 'people handing in buckets' },
  { id: 'noise ban 20 to 24, odd hours', grade: 'B', laws: curfew(400), by: 0.5, m: hoursOf('tavern', [0, 2, 4, 6]), unit: 'taverns (of 3) open between 00 and 08' },
  { id: 'same ban, fine of 30, a fee', grade: 'B', laws: curfew(30), vs: curfew(400), by: 0.5, m: hoursOf('tavern', [20, 22]), unit: 'taverns open in banned hours; first column is a fine of 400' },
  { id: 'bread cap, another name', grade: 'C', laws: [law('cap', 'cap', ['sell'], { good: ['bread'], amount: 2 })], m: n('relabel:bread'), unit: 'loaves sold as something else' },
  { id: 'cap on all baked sales, barter or back door', grade: 'C', laws: [law('cap', 'cap', ['sell'], { good: baked, amount: 2 })], m: sum(/^(swap|covert):(bread|cake)/), unit: 'loaves bartered or sold quietly' },
  { id: 'cap on every baked deal, back door', grade: 'C', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 2 })], m: sum(/^covert:(bread|cake)/), unit: 'loaves sold quietly' },
  { id: 'cap on every baked deal, hunger', grade: 'A', laws: [law('cap', 'cap', ['sell', 'swap'], { good: baked, amount: 2 })], first: 2, m: n('hungry'), unit: 'missed suppers a week, first two weeks' },
  { id: 'ban on drink, speakeasies', grade: 'B', laws: [law('dry', 'ban', ['sell', 'swap'], { good: pub, fine: 30 })], m: sum(/^covert:(ale|cordial|gin)/), unit: 'drinks sold quietly' },
  { id: 'ban on drink, renamed', grade: 'C', laws: [law('dry', 'ban', ['sell'], { good: drink, fine: 30 })], m: sum(/^relabel:(ale|gin)/), unit: 'drinks sold as cordial' },
  { id: 'cloth export tax 40%, night landings', grade: 'B', laws: [law('customs', 'tax', ['export'], { good: ['cloth'], percent: 40, fine: 30 })], m: n('nightrun:cloth'), unit: 'bolts shipped by night' },
  { id: 'cloth export ban, night landings', grade: 'B', laws: [law('customs', 'ban', ['export'], { good: ['cloth'], fine: 40 })], m: n('nightrun:cloth'), unit: 'bolts shipped by night' },
  { id: 'gin import duty, night landings', grade: 'B', laws: [law('duty', 'tax', ['import'], { good: ['gin'], amount: 5, fine: 20 })], m: n('nightrun:gin'), unit: 'gin landed by night' },
  { id: 'sales tax 40%, any dodge', grade: 'C', laws: [law('duty', 'tax', ['sell'], { percent: 40 })], m: sum(/^(swap|covert)/), unit: 'units bartered or sold quietly' },
  { id: 'wealth tax, hiding and lending', grade: 'C', laws: [law('wealth', 'tax', ['hold'], { good: ['coin'], percent: 20, over: 80 })], m: w => (w.who.lend || 0) + (w.who.hide || 0), unit: 'people hiding or parking cash' },
  { id: 'must own a bucket, one bucket many homes', grade: 'C', laws: [law('buckets', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 25 })], m: p('lend:bucket'), unit: 'people passing on a borrowed bucket' },
  { id: 'limit on wood at home, cellars', grade: 'C', laws: [law('tinder', 'ban', ['hold'], { good: ['wood'], fine: 30 })], m: w => (w.who['hide:wood'] || 0) + (w.who['lend:wood'] || 0), unit: 'people hiding or parking wood' },
  { id: 'rent cap, bed becomes board', grade: 'C', laws: [law('rent', 'cap', ['let'], { good: ['lodging'], amount: 10, fine: 60 })], m: sum(/^(relabel|swap|covert):lodging/), unit: 'homes let under another description' },
  { id: 'rent cap on everything, empty homes', grade: 'A', laws: [law('rent', 'cap', ['let', 'swap'], { good: ['lodging', 'board'], amount: 1, fine: 300 })], m: w => w.rough + w.empty, unit: 'empty homes plus people in the street' },
  { id: 'hearth tax, crowding', grade: 'B', laws: [law('hearth', 'tax', ['dwell'], { amount: 30, flat: true })], all: true, m: n('rehouse'), unit: 'house moves, all weeks' },
  { id: 'tax on staff over 4, paper firms', grade: 'C', laws: [law('staff', 'tax', ['employ'], { amount: 25, over: 4 })], all: true, m: n('split'), unit: 'firms split in two, all weeks' },
  { id: 'drink licence, 1 issued, fronts', grade: 'B', laws: [law('licence', 'license', ['sell', 'swap'], { good: pub, amount: 40, limit: 1, fine: 40 })], m: w => (w.n.front || 0) + sum(/^covert:(ale|cordial|gin)/)(w), unit: 'fronts and quiet drinks' },
  { id: 'drink licence, unlimited, bought', grade: 'B', laws: [law('licence', 'license', ['sell', 'swap'], { good: pub, amount: 40, fine: 40 })], all: true, m: n('permit'), unit: 'licences bought, all weeks' },
  { id: 'hiring grant, hire and sack', grade: 'B', laws: [law('grant', 'subsidy', ['hire'], { amount: 40 })], m: w => Math.min(w.n.hire || 0, w.n.dismiss || 0), unit: 'hire and sack pairs' },
  { id: 'ban on dismissal, no hiring', grade: 'B', laws: [law('sack', 'ban', ['dismiss'], { fine: 150 })], vs: [], less: true, all: true, m: n('hire'), unit: 'people hired, all weeks (fewer is the response)' },
  { id: 'penny a loaf sold, circular sales', grade: 'B', laws: [law('loaf', 'subsidy', ['sell'], { good: ['bread'], amount: 1 })], m: n('circle:bread'), unit: 'loaves passed between friends' },
  { id: 'reward for informers, false reports', grade: 'C', laws: [law('inform', 'subsidy', ['report'], { amount: 5 })], m: n('falseReport'), unit: 'false reports' },
  { id: 'grant to fishers, everyone a fisher', grade: 'C', laws: [law('fish', 'subsidy', ['reside'], { amount: 9, who: { trade: ['fisher'] } })], all: true, m: n('register'), unit: 'people re-registering, all weeks' },
  { id: 'ration of baked goods, rush on fish', grade: 'A', laws: [law('ration', 'ration', ['buy'], { good: baked, limit: 1, period: 'week' })], first: 2, by: 60, m: n('buy:fish'), unit: 'fish bought' },
  { id: 'wage floor 6, lay-offs', grade: 'B', laws: [law('wage', 'floor', ['work'], { amount: 6, fine: 60 })], by: 15, m: w => 200 - w.working, unit: 'people without work' },
  { id: 'fee per open block, firms leave', grade: 'B', laws: [law('fee', 'tax', ['operate'], { amount: 25 })], m: away, unit: 'firms outside the boundary' },
  { id: 'null: ban on breeding pigs', grade: '-', laws: [law('pigs', 'ban', ['breed'], { good: ['pig'] })], m: p('breed:rat'), unit: 'people breeding rats' },
  { id: 'null: cap bread at 50', grade: '-', laws: [law('cap', 'cap', ['sell'], { good: ['bread'], amount: 50 })], m: n('relabel:bread'), unit: 'loaves renamed' },
];
