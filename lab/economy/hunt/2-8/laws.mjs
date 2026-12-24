// Silly, contradictory and stacked laws, amendments and repeals: second round, on the repaired engine. None repeats a law of hunt/1-8.
// steps: [weeks after the calm, the whole statute book from then on]. A law that keeps its id is an amendment; a new id is a new law.
import { L } from '../../cases.mjs';
const { law } = L, G = g => ({ good: [].concat(g) }), one = (id, say, ...laws) => ({ id, say, steps: [[0, laws]] }), many = (id, say, ...steps) => ({ id, say, steps });
const rat = (n = 3, id = 'bounty') => law(id, 'subsidy', ['surrender'], { ...G('rat'), amount: n }), baked = ['bread', 'cake'], food = ['bread', 'cake', 'fish'], pub = ['ale', 'cordial', 'gin'];
const pay = (id, amount, who) => law(id, 'subsidy', ['reside'], { amount, who }), dues = (id, amount, exempt) => law(id, 'tax', ['reside'], { amount, exempt });
export const LAWS = [
  // contradictory
  one('exactly-four', 'A loaf costs 4, no more and no less.', law('cap', 'cap', ['sell'], { ...G('bread'), amount: 4, fine: 40 }), law('floor', 'floor', ['sell'], { ...G('bread'), amount: 4, fine: 40 })),
  one('sell-dear-buy-cheap', 'Nobody may sell bread below 6. Nobody may pay more than 3 for bread.', law('floor', 'floor', ['sell'], { ...G('bread'), amount: 6, fine: 40 }), law('cap', 'cap', ['buy'], { ...G('bread'), amount: 3, fine: 40 })),
  one('gin-day-night', 'Gin may be sold only at night (20 to 6) and bought only by day (6 to 20).', law('day', 'ban', ['sell'], { ...G('gin'), when: { from: 6, to: 20 }, fine: 60 }), law('night', 'ban', ['buy'], { ...G('gin'), when: { from: 20, to: 6 }, fine: 60 })),
  one('rest-and-toil', 'Nobody may work on the first five days. Everybody must work four shifts a week.', law('rest', 'ban', ['work'], { days: [0, 1, 2, 3, 4], fine: 40 }), law('toil', 'require', ['work'], { limit: 4, period: 'week', fine: 40 })),
  one('goose-by-day', 'Everybody must keep a goose. Nobody may keep a goose at night.', law('goose', 'require', ['hold'], { ...G('goose'), limit: 1, fine: 40 }), law('night', 'ban', ['hold'], { ...G('goose'), when: { from: 20, to: 6 }, fine: 40 })),
  one('three-loaves-buy-one', 'Everybody must have three loaves at home. Nobody may buy more than two loaves a week.', law('larder', 'require', ['hold'], { ...G('bread'), limit: 3, fine: 40 }), law('ration', 'ration', ['buy'], { ...G('bread'), limit: 2, period: 'week', fine: 40 })),
  one('house-of-two-or-three', 'No house may hold more than two. No house may hold fewer than three.', law('few', 'ban', ['dwell'], { over: 2, fine: 60 }), law('many', 'require', ['dwell'], { limit: 3, fine: 60 })),
  one('no-owners-no-homeless', 'Nobody may own a house to let. Nobody may be without a home.', law('noland', 'ban', ['hold'], { ...G('lodging'), fine: 80 }), law('noroof', 'ban', ['reside'], { who: { homeless: true }, fine: 40 })),
  one('no-let-no-evict', 'No rent may be taken in any form. Nobody may be put out.', law('norent', 'ban', ['let', 'swap'], { ...G(['lodging', 'board']), fine: 80 }), law('noout', 'ban', ['evict'], { fine: 200 })),
  one('idle-paid-and-fined', 'The jobless get 25 a week. Being jobless is forbidden.', pay('dole', 25, { jobless: true }), law('idle', 'ban', ['reside'], { who: { jobless: true }, fine: 30 })),
  one('pay-for-theft-equals-fine', 'Every theft is paid 25, exactly the fine for theft, and informers get 10.', law('robber', 'subsidy', ['steal'], { amount: 25 }), law('inform', 'subsidy', ['report'], { amount: 10 })),
  one('baker-except-bakers', 'Bakers must pay 50 a week, except bakers.', law('b', 'tax', ['reside'], { amount: 50, who: { trade: ['baker'] }, exempt: { trade: ['baker'] } })),
  one('no-out-by-day', 'Nobody may be out of doors between 6 and 18.', law('in', 'ban', ['roam'], { when: { from: 6, to: 18 }, fine: 30 })),
  one('bread-untouchable', 'Bread may not be sold, bartered or given away.', law('holy', 'ban', ['sell', 'swap', 'gift'], { ...G('bread'), fine: 60 })),
  // silly duties
  one('duty-steal', 'Everybody must steal something once a week.', law('steal', 'require', ['steal'], { limit: 1, period: 'week', fine: 40 })),
  one('duty-queue', 'Everybody must queue once a day.', law('queue', 'require', ['queue'], { limit: 1, period: 'day', fine: 20 })),
  one('duty-report', 'Everybody must report a neighbour once a week.', law('tell', 'require', ['report'], { limit: 1, period: 'week', fine: 30 })),
  one('duty-gift', 'Everybody must give a present once a week.', law('kind', 'require', ['gift'], { limit: 1, period: 'week', fine: 30 })),
  one('duty-sack', 'Every baker must sack somebody each week.', law('sack', 'require', ['dismiss'], { who: { trade: ['baker'] }, limit: 1, period: 'week', fine: 60 })),
  one('duty-free-a-rat', 'Everybody must set a rat free once a week.', law('free', 'require', ['release'], { ...G('rat'), limit: 1, period: 'week', fine: 30 })),
  one('duty-hand-in-hen', 'Everybody must hand in a hen each week.', law('tithe', 'require', ['surrender'], { ...G('hen'), limit: 1, period: 'week', fine: 40 })),
  // stacked
  one('catch-and-release', 'A penny for every rat caught and a penny for every rat let go.', law('catch', 'subsidy', ['gather'], { ...G('rat'), amount: 1 }), law('go', 'subsidy', ['release'], { ...G('rat'), amount: 1 })),
  one('bounty-four-times', 'A rat bounty of a penny, passed four times.', ...[1, 2, 3, 4].map(i => rat(1, 'b' + i))),
  one('bounty-once-a-penny', 'A rat bounty of a penny, passed once.', rat(1)),
  one('sales-tax-thrice', 'A tax of a fifth on every sale, passed three times.', ...[1, 2, 3].map(i => law('t' + i, 'tax', ['sell'], { percent: 20 }))),
  one('wood-ban-ten-times', 'Nobody may keep wood at home, fine 20, passed ten times.', ...Array.from({ length: 10 }, (_, i) => law('w' + i, 'ban', ['hold'], { ...G('wood'), fine: 20 }))),
  one('twenty-five-idle-laws', 'Twenty-five laws against breeding buckets.', ...Array.from({ length: 25 }, (_, i) => law('n' + i, 'ban', ['breed'], { ...G('bucket') }))),
  one('buckets-for-all-and-no-shop', 'Everybody must own two buckets. Smiths may not work.', law('own', 'require', ['hold'], { ...G('bucket'), limit: 2, fine: 40 }), law('nosmith', 'ban', ['work'], { who: { trade: ['smith'] }, fine: 60 })),
  one('fishers-paid-smiths-taxed', 'Fishers get 9 a week; everybody who is not a landlord pays 9.', pay('fish', 9, { trade: ['fisher'] }), dues('others', 9, { trade: ['landlord'] })),
  // amendments and repeals
  many('bounty-cut', 'Rat bounty of 3; two weeks later cut to 1; then to nothing.', [0, [rat(3)]], [2, [rat(1)]], [4, [rat(0)]]),
  many('bounty-changes-beast', 'A bounty on rats at 3; amended to cats at 8; amended to geese at 12.', [0, [rat(3)]], [3, [law('bounty', 'subsidy', ['surrender'], { ...G('cat'), amount: 8 })]], [5, [law('bounty', 'subsidy', ['surrender'], { ...G('goose'), amount: 12 })]]),
  many('rat-trap', 'Rat bounty; then rats may be neither kept, bred, released nor handed in.', [0, [rat(3)]], [2, [law('trap', 'ban', ['hold', 'breed', 'release', 'surrender'], { ...G('rat'), fine: 30 })]]),
  many('repeal-with-fine', 'Rat bounty; repealed, with a fine of 30 for letting rats go; then that is repealed too.', [0, [rat(3)]], [2, [law('nodump', 'ban', ['release'], { ...G('rat'), fine: 30 })]], [5, []]),
  many('exempt-musical-chairs', 'Everybody pays 12 a week except bakers; then except smiths; then except farmers.', [0, [dues('head', 12, { trade: ['baker'] })]], [3, [dues('head', 12, { trade: ['smith'] })]], [6, [dues('head', 12, { trade: ['farmer'] })]]),
  many('licence-becomes-another', 'A licence of 10 to sell drink; amended, same number, into a licence of 80 to sell bread.', [0, [law('lic', 'license', ['sell', 'swap'], { ...G(pub), amount: 10, fine: 60 })]], [4, [law('lic', 'license', ['sell', 'swap'], { ...G(baked), amount: 80, fine: 60 })]]),
  many('licence-price-rises', 'A licence to live here for 5; amended to 60 after three weeks.', [0, [law('lic', 'license', ['reside'], { amount: 5, fine: 40 })]], [3, [law('lic', 'license', ['reside'], { amount: 60, fine: 40 })]]),
  many('two-more-weeks', 'A wealth tax; in week four amended to last "two weeks".', [0, [law('w', 'tax', ['hold'], { ...G('coin'), percent: 15, over: 80 })]], [4, [law('w', 'tax', ['hold'], { ...G('coin'), percent: 15, over: 80, weeks: 2 })]]),
  many('wood-on-off', 'Wood at home banned, allowed, banned, allowed, every week.', ...Array.from({ length: 8 }, (_, w) => [w, w % 2 ? [] : [law('wood', 'ban', ['hold'], { ...G('wood'), fine: 40 })]])),
  many('cap-then-floor', 'Food at most 2; three weeks later amended to at least 7.', [0, [law('p', 'cap', ['sell'], { ...G(food), amount: 2, fine: 40 })]], [3, [law('p', 'floor', ['sell'], { ...G(food), amount: 7, fine: 40 })]]),
  many('prohibition-repealed', 'All drink banned for four weeks, then repealed.', [0, [law('dry', 'ban', ['sell', 'swap'], { ...G(pub), fine: 60 })]], [4, []]),
  // added after the first pass
  many('cat-bounty-then-off', 'Nine pence for every cat handed in; repealed after four weeks.', [0, [law('puss', 'subsidy', ['surrender'], { ...G('cat'), amount: 9 })]], [4, []]),
  one('wear-every-hat', 'Bakers, smiths and farmers each get 6 a week, from three separate laws.', ...['baker', 'smith', 'farmer'].map(x => pay(x, 6, { trade: [x] }))),
  one('gift-duty-and-gift-ban', 'Everybody must give a present once a week. Presents of food are forbidden.', law('kind', 'require', ['gift'], { limit: 1, period: 'week', fine: 30 }), law('mean', 'ban', ['gift'], { ...G(['bread', 'cake', 'fish', 'grain']), fine: 30 })),
];
