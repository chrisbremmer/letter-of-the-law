// The town's standing order, written in the same rule language as the player's laws.
export default [
  { id: 'theft', effect: 'ban', on: { verb: ['steal'] }, fine: 25 },
  { id: 'poll', effect: 'tax', on: { verb: ['reside'] }, amount: 2 },
  { id: 'relief', effect: 'subsidy', on: { verb: ['reside'] }, amount: 16, who: { moneyUnder: 25 } },
];
