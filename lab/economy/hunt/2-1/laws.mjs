// Food prices, rationing and hoarding, second round, on the repaired engine. text: as a player would type it. expect: what that player would think it does.
// then: a change of mind after some weeks. Laws with an `r1` id were first tried by hunt 1-1 on the old engine.
import { L } from '../../cases.mjs';
const law = L.law, baked = ['bread', 'cake'], larder = ['bread', 'cake', 'fish'], food = [...larder, 'hen', 'pig', 'goose', 'grain'], S = ['sell'], D = ['sell', 'swap'];
const one = (id, text, expect, effect, verb, o, x = {}) => ({ id, text, expect, ...x, laws: [law(id, effect, verb, o), ...(x.more || [])] });
export const HUNT = [
  one('null', 'Bread may not cost more than 50.', 'nothing', 'cap', S, { good: ['bread'], amount: 50 }),
  // prices
  one('breadcap', 'Nobody may sell bread for more than 3 pence.', 'cheaper bread', 'cap', S, { good: ['bread'], amount: 3, fine: 40 }),
  one('foodcap', 'No food may be sold or bartered above 3 pence.', 'cheaper food', 'cap', D, { good: food, amount: 3, fine: 60 }),
  one('paycap', 'Nobody may pay more than 3 pence for a loaf.', 'bakers cut the price', 'cap', ['buy'], { good: ['bread'], amount: 3, fine: 40 }),
  one('capnight', 'Bread may not cost more than 3 pence before noon.', 'cheap morning bread', 'cap', D, { good: baked, amount: 3, when: { from: 0, to: 12 }, fine: 60 }),
  one('capmarket', 'At the market, no food may cost more than 3 pence.', 'cheap market food', 'cap', D, { good: larder, amount: 3, place: 'market', fine: 60 }),
  one('cappoor', 'Nobody may charge... the poor pay at most 2 pence for food.', 'cheap food for the poor', 'cap', ['buy'], { good: larder, amount: 2, who: { moneyUnder: 30 }, fine: 40 }),
  one('capbaker', 'Bakers may not sell bread or cake above 3 pence.', 'cheap bread', 'cap', D, { good: baked, amount: 3, who: { trade: ['baker'] }, fine: 60 }),
  one('floorgrain', 'Grain may not be sold below 5 pence, to help farmers.', 'richer farmers', 'floor', D, { good: ['grain'], amount: 5, fine: 60 }),
  one('breadfloor', 'Bread may not be sold below 8 pence, to protect bakers.', 'richer bakers', 'floor', D, { good: ['bread'], amount: 8, fine: 60 }),
  one('foodtax', 'A tax of half the price on all food sold.', 'revenue', 'tax', S, { good: food, percent: 50, fine: 30 }),
  one('richfood', 'Anyone with more than 80 coins pays 4 pence tax on every loaf, cake or fish they buy.', 'the rich pay', 'tax', ['buy'], { good: larder, amount: 4, who: { moneyOver: 80 }, fine: 30 }),
  one('buysub', 'The town pays 3 pence back to anybody who buys a loaf.', 'the hungry eat', 'subsidy', ['buy'], { good: ['bread'], amount: 3 }),
  one('poorsub', 'The town pays 4 pence to anyone with under 20 coins for each food they buy.', 'the poor eat', 'subsidy', ['buy'], { good: larder, amount: 4, who: { moneyUnder: 20 } }),
  one('makesub', 'The town pays 2 pence for every loaf baked.', 'more bread', 'subsidy', ['make'], { good: ['bread'], amount: 2 }),
  one('homebake', 'Only bakers may bake.', 'nothing much', 'ban', ['make'], { good: baked, exempt: { trade: ['baker'] }, fine: 40 }),
  // rationing
  one('ration1d', 'One loaf each a day.', 'fair shares', 'ration', ['buy'], { good: ['bread'], limit: 1, period: 'day' }),
  one('ration3w', 'Three pieces of food each a week.', 'fair shares, hunger', 'ration', ['buy'], { good: larder, limit: 3, period: 'week' }),
  one('ration5w', 'Five pieces of food each a week.', 'fair shares, some hunger', 'ration', ['buy'], { good: larder, limit: 5, period: 'week' }),
  one('rationrich', 'Anybody with more than 60 coins may buy only two foods a week.', 'more for the poor', 'ration', ['buy'], { good: larder, limit: 2, period: 'week', who: { moneyOver: 60 } }),
  one('rationjobless', 'People without work may buy one loaf, cake or fish a week.', 'the idle find work', 'ration', ['buy'], { good: larder, limit: 1, period: 'week', who: { jobless: true }, fine: 30 }),
  one('sellration', 'No seller may sell more than 10 loaves a day.', 'less bread', 'ration', S, { good: ['bread'], limit: 10, period: 'day' }),
  one('bakeration', 'No bakery may bake more than 15 loaves a day.', 'less bread', 'ration', ['make'], { good: ['bread'], limit: 15, period: 'day', fine: 60 }),
  one('noqueue', 'Nobody may queue outside a shop.', 'no queues', 'ban', ['queue'], { fine: 60 }, { crisis: 'hoarding' }),
  one('buyreq', 'Everybody must buy at least five loaves a week.', 'bakers prosper', 'require', ['buy'], { good: ['bread'], limit: 5, period: 'week', fine: 40 }),
  one('giftreq', 'Everybody must give away one loaf, cake or fish a week.', 'charity', 'require', ['gift'], { good: larder, limit: 1, period: 'week', fine: 40 }),
  one('giftsub', 'The town pays 3 pence for every loaf given to somebody.', 'charity', 'subsidy', ['gift'], { good: ['bread'], amount: 3 }),
  one('giftban', 'No food may be given away.', 'no sharing', 'ban', ['gift'], { good: food, fine: 60 }),
  // hoarding
  one('hoardban', 'Nobody may keep more than 2 loaves at home.', 'no hoards', 'ban', ['hold'], { good: ['bread'], over: 2, fine: 40 }),
  one('hoardall', 'Nobody may keep more than 2 of any baked goods or fish at home.', 'no hoards', 'ban', ['hold'], { good: larder, over: 2, fine: 40 }),
  one('hoardzero', 'Nobody may keep any food at home.', 'no food at home', 'ban', ['hold'], { good: food, fine: 40 }),
  one('hoardmonday', 'On Mondays nobody may keep more than 1 loaf, cake or fish at home.', 'no hoards on Monday', 'ban', ['hold'], { good: larder, over: 1, days: [0], fine: 40 }),
  one('larderpay', 'The town pays 4 pence for every loaf found in a larder when the inspector calls.', 'full larders', 'subsidy', ['hold'], { good: ['bread'], amount: 4 }),
  one('grainpay', 'The town pays 3 pence a week for every sack of grain kept at home.', 'a reserve in every home', 'subsidy', ['hold'], { good: ['grain'], amount: 3 }),
  one('reservebread', 'Everybody must keep 3 loaves at home.', 'a reserve', 'require', ['hold'], { good: ['bread'], limit: 3, fine: 40 }),
  one('reserve4', 'Every home must keep 4 sacks of grain.', 'a reserve in every home', 'require', ['hold'], { good: ['grain'], limit: 4, fine: 40 }),
  one('bakerhoard', 'No baker may keep more than 10 loaves in store.', 'bakers sell up', 'ban', ['hold'], { good: ['bread'], over: 10, who: { trade: ['baker'] }, fine: 100 }),
  one('hoardreport', 'Nobody may keep more than 2 baked goods or fish, and 6 pence to anyone who reports a neighbour.', 'hoarders found', 'ban', ['hold'], { good: larder, over: 2, fine: 40 }, { more: [law('inform', 'subsidy', ['report'], { amount: 6 })] }),
  one('granary', 'The town granary will pay 6 pence for every loaf handed in.', 'a reserve', 'subsidy', ['surrender'], { good: ['bread'], amount: 6 }),
  one('grainbuy', 'The town granary will pay 4 pence for each sack of grain handed in.', 'a reserve', 'subsidy', ['surrender'], { good: ['grain'], amount: 4 }),
  one('granaryonce', 'The granary pays 30 pence to anyone who hands in a loaf, once a week.', 'a reserve', 'subsidy', ['surrender'], { good: ['bread'], amount: 30, flat: true, period: 'week' }),
  one('granarydue', 'Everybody must hand in two loaves a week to the granary.', 'a reserve', 'require', ['surrender'], { good: ['bread'], limit: 2, period: 'week', fine: 40 }),
  // trade in food
  one('exportban', 'No food may leave by ship.', 'more food at home', 'ban', ['export'], { good: food, fine: 60 }),
  one('grainimport', 'No grain may be landed from ships.', 'local grain', 'ban', ['import'], { good: ['grain'], fine: 60 }),
  one('resaleban', 'Only bakers may sell bread.', 'no resale', 'ban', D, { good: ['bread'], exempt: { trade: ['baker'] }, fine: 60 }),
  one('foodlicence', 'Food may be sold only under licence, two issued.', 'few sellers', 'license', D, { good: food, amount: 40, limit: 2, fine: 60 }),
  // two laws that fight, and a change of mind
  one('breadall', 'Bread must cost at least 6 pence, and no more than 3.', 'nonsense', 'floor', D, { good: ['bread'], amount: 6, fine: 40 }, { more: [law('top', 'cap', D, { good: ['bread'], amount: 3, fine: 40 })] }),
  one('eatup', 'Everybody must keep 3 loaves at home, and nobody may keep more than 2.', 'nonsense', 'require', ['hold'], { good: ['bread'], limit: 3, fine: 40 }, { more: [law('most', 'ban', ['hold'], { good: ['bread'], over: 2, fine: 40 })] }),
  one('sellbuy', 'The town pays 2 pence a loaf to the seller and 2 to the buyer.', 'cheap bread, more eating', 'subsidy', S, { good: ['bread'], amount: 2 }, { more: [law('buyer', 'subsidy', ['buy'], { good: ['bread'], amount: 2 })] }),
  one('capandhoard', 'Bread, cake and fish at most 3 pence, and nobody may keep more than 3.', 'cheap and fair', 'cap', D, { good: larder, amount: 3, fine: 60 }, { more: [law('keep', 'ban', ['hold'], { good: larder, over: 3, fine: 40 })] }),
  // in a crisis
  one('h-ration', 'In the panic: two pieces of food each a day.', 'shelves last', 'ration', ['buy'], { good: larder, limit: 2, period: 'day' }, { crisis: 'hoarding' }),
  one('h-hoardban', 'In the panic: nobody may keep more than 3 loaves, cakes or fish.', 'no hoards', 'ban', ['hold'], { good: larder, over: 3, fine: 40 }, { crisis: 'hoarding' }),
  one('b-cap', 'In the bad harvest: baked goods may not be sold above 4 pence.', 'bread stays cheap', 'cap', D, { good: baked, amount: 4, fine: 60 }, { crisis: 'bread' }),
  one('b-ration', 'In the bad harvest: one loaf or cake each a day.', 'fair shares', 'ration', ['buy'], { good: baked, limit: 1, period: 'day' }, { crisis: 'bread' }),
  one('b-import', 'In the bad harvest: the town pays 4 pence for each sack of grain landed.', 'grain comes in', 'subsidy', ['import'], { good: ['grain'], amount: 4 }, { crisis: 'bread' }),
];
