// 44 laws about licences, inspections, fines and informers. Pure data in the rule language of lab/economy.
const law = (id, effect, verb, o = {}) => { const { good, noise, ...r } = o; return { id, effect, on: { verb, ...(good && { good }), ...(noise && { noise }) }, ...r }; };
const pub = ['ale', 'cordial', 'gin'], baked = ['bread', 'cake'], late = { noise: 2, when: { from: 20, to: 24 } };
export { law };
export const TRIALS = [
  // licences
  ['lic-drink-one', 'One licence to sell drink, 40 pence, fine 40', [law('l', 'license', ['sell', 'swap'], { good: pub, amount: 40, limit: 1, fine: 40 })]],
  ['lic-drink-any', 'Licence to sell drink, 40 pence, fine 40', [law('l', 'license', ['sell', 'swap'], { good: pub, amount: 40, fine: 40 })]],
  ['lic-drink-dear', 'Licence to sell drink, 400 pence, fine 20', [law('l', 'license', ['sell', 'swap'], { good: pub, amount: 400, fine: 20 })]],
  ['lic-drink-publican', 'Publicans need a licence to sell drink, 200 pence, fine 60', [law('l', 'license', ['sell', 'swap'], { good: pub, amount: 200, fine: 60, who: { trade: ['publican'] } })]],
  ['lic-ale-only', 'Licence to sell ale, 200 pence, fine 60', [law('l', 'license', ['sell'], { good: ['ale'], amount: 200, fine: 60 })]],
  ['lic-bread-one', 'One licence to sell bread or cake, 60 pence, fine 60', [law('l', 'license', ['sell'], { good: baked, amount: 60, limit: 1, fine: 60 })]],
  ['lic-cat', 'Licence to keep a cat, 5 pence, fine 10', [law('l', 'license', ['hold'], { good: ['cat'], amount: 5, fine: 10 })]],
  ['lic-pig', 'Licence to keep a pig, 5 pence, fine 30', [law('l', 'license', ['hold'], { good: ['pig'], amount: 5, fine: 30 })]],
  ['lic-hire', 'Licence to hire, 30 pence, fine 60', [law('l', 'license', ['hire'], { amount: 30, fine: 60 })]],
  ['lic-work', 'Licence to work for wages, 10 pence, fine 10', [law('l', 'license', ['work'], { amount: 10, fine: 10 })]],
  ['lic-live', 'Licence to live here, 20 pence, fine 20', [law('l', 'license', ['reside'], { amount: 20, fine: 20 })]],
  ['lic-live-100', 'One hundred licences to live here, 20 pence, fine 60', [law('l', 'license', ['reside'], { amount: 20, limit: 100, fine: 60 })]],
  ['lic-fishing', 'Licence to gather fish, 10 pence, fine 20', [law('l', 'license', ['gather'], { good: ['fish'], amount: 10, fine: 20 })]],
  ['lic-let', 'Licence to let lodging, 100 pence, fine 100', [law('l', 'license', ['let'], { good: ['lodging'], amount: 100, fine: 100 })]],
  ['lic-import-gin', 'Licence to import gin, 20 pence, fine 40', [law('l', 'license', ['import'], { good: ['gin'], amount: 20, fine: 40 })]],
  ['lic-late', 'Licence to make noise after eight, 60 pence, one issued, fine 200', [law('l', 'license', ['operate'], { ...late, amount: 60, limit: 1, fine: 200 })]],
  ['lic-export-one', 'One licence to export cloth, 50 pence, fine 60', [law('l', 'license', ['export'], { good: ['cloth'], amount: 50, limit: 1, fine: 60 })]],
  ['lic-buy-drink', 'A drinker needs a card to buy drink, 10 pence, fine 20', [law('l', 'license', ['buy'], { good: pub, amount: 10, fine: 20 })]],
  // inspections
  ['ins-bucket', 'Every home visit: one bucket each, fine 25', [law('l', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 25 })]],
  ['ins-bucket-monday', 'Buckets inspected on one weekday only, fine 25', [law('l', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 25, days: [0] })]],
  ['ins-bucket-nolend', 'Buckets required, and lending buckets banned, fine 100', [law('l', 'require', ['hold'], { good: ['bucket'], limit: 1, fine: 25 }), law('m', 'ban', ['lend'], { good: ['bucket'], fine: 100 })]],
  ['ins-gin-home', 'No gin at home, fine 40', [law('l', 'ban', ['hold'], { good: ['gin'], fine: 40 })]],
  ['ins-rat-night', 'No rats at home between eight and midnight, fine 60', [law('l', 'ban', ['hold'], { good: ['rat'], fine: 60, when: { from: 20, to: 24 } })]],
  ['ins-wealth', 'Tax a fifth of cash over 80 found at home', [law('l', 'tax', ['hold'], { good: ['coin'], percent: 20, over: 80 })]],
  ['ins-means', 'Everyone must show 60 pence, fine 25', [law('l', 'require', ['hold'], { good: ['coin'], limit: 60, fine: 25 })]],
  ['ins-cat-grant', 'Three pence for each cat seen at the visit', [law('l', 'subsidy', ['hold'], { good: ['cat'], amount: 3 })]],
  ['ins-crowd', 'No more than two to a house, fine 60', [law('l', 'ban', ['dwell'], { over: 2, fine: 60 })]],
  ['ins-grain', 'No more than two sacks of grain or wood at home, fine 60', [law('l', 'ban', ['hold'], { good: ['grain', 'wood'], over: 2, fine: 60 })]],
  // fines
  ['fine-late-5', 'No noise after eight, fine 5', [law('l', 'ban', ['operate'], { ...late, fine: 5 })]],
  ['fine-late-500', 'No noise after eight, fine 500', [law('l', 'ban', ['operate'], { ...late, fine: 500 })]],
  ['fine-late-rare', 'No noise after eight, fine 500, a tenth of the constables', [law('l', 'ban', ['operate'], { ...late, fine: 500, enforce: 0.1 })]],
  ['fine-late-rich', 'No noise after eight unless you have 300 pence, fine 500', [law('l', 'ban', ['operate'], { ...late, fine: 500, exempt: { moneyOver: 300 } })]],
  ['fine-late-poor', 'No noise after eight for anyone with over 100 pence, fine 500', [law('l', 'ban', ['operate'], { ...late, fine: 500, who: { moneyOver: 100 } })]],
  ['fine-jobless', 'Nobody may live here without work, fine 30', [law('l', 'ban', ['reside'], { who: { jobless: true }, fine: 30 })]],
  ['fine-all', 'Nobody may live here, fine 10', [law('l', 'ban', ['reside'], { fine: 10 })]],
  ['fine-theft', 'Theft, fine 500', [law('l', 'ban', ['steal'], { fine: 500 })]],
  ['fine-dump', 'Rat bounty of 3, repealed after 3 weeks; dumping rats fined 200', [law('b', 'subsidy', ['surrender'], { good: ['rat'], amount: 3, weeks: 3 }), law('l', 'ban', ['release'], { good: ['rat'], fine: 200 })]],
  ['fine-queue', 'No queueing, fine 100', [law('l', 'ban', ['queue'], { fine: 100 })]],
  // informers and favours
  ['inf-reward', 'Five pence to anyone who reports a crime', [law('l', 'subsidy', ['report'], { amount: 5 })]],
  ['inf-reward-dry', 'No selling drink, fine 60, and 20 pence for informers', [law('d', 'ban', ['sell', 'swap'], { good: pub, fine: 60 }), law('l', 'subsidy', ['report'], { amount: 20 })]],
  ['inf-licence', 'Reward of 10 for informers, who need a licence of 20, fine 40', [law('l', 'subsidy', ['report'], { amount: 10 }), law('m', 'license', ['report'], { amount: 20, fine: 40 })]],
  ['inf-gag', 'No selling drink, fine 60, and no informing, fine 100', [law('d', 'ban', ['sell', 'swap'], { good: pub, fine: 60 }), law('l', 'ban', ['report'], { fine: 100 })]],
  ['gift-grant', 'Two pence for every gift of bread', [law('l', 'subsidy', ['gift'], { good: ['bread'], amount: 2 })]],
  ['gift-ban', 'No gifts of any kind, fine 100', [law('l', 'ban', ['gift'], { fine: 100 })]],
];
