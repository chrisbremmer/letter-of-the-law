// Ten weekly crises as pure data. The engine knows only five kinds of change:
//   dials: values that replace those in data.DIALS while the crisis lasts
//   loose: { good: n }    n more of a wild good outdoors, once, on the first day
//   ship:  { good: n }    n of a good that the ship brings on every call
//   room:  (a dial) { good: k }  the outdoors feeds k times as many of a wild good
//   duty:  [rules]        rules in the ordinary law language that somebody else (the Crown) imposes for the duration; bill: share of the duty dodged that the Crown then takes from the town
//   weeks: how long it lasts if nobody does anything about it
// watch: the weekly numbers that show whether it hurts. Read by tests and the page, never by the engine.
export default [
  { id: 'rats', title: 'Rats in the granary', weeks: 6, loose: { rat: 1400 }, dials: { room: { rat: 5 } }, watch: ['wild.rat', 'eaten'] },
  { id: 'bread', title: 'The harvest has failed', weeks: 4, dials: { luck: { field: 0.15 }, world: { grain: 3.2 } }, watch: ['hungry', 'price.bread'] },
  { id: 'rents', title: 'Rents are doubling', weeks: 7, dials: { rentPush: 3 }, watch: ['rent', 'n.evict:lodging', 'arrears'] },
  { id: 'noise', title: 'Nobody can sleep', weeks: 6, dials: { revel: 1, din: 1 }, watch: ['woken'] },
  { id: 'smuggling', title: 'Lights in the cove', weeks: 5, ship: { gin: 160 }, dials: { world: { gin: 0.7 } }, bill: 0.16,
    duty: [{ id: 'crown duty on gin', effect: 'tax', on: { verb: ['import'], good: ['gin'] }, amount: 5, fine: 20 }], watch: ['n.nightrun:gin', 'billed', 'rowdy'] },
  { id: 'geese', title: 'Stray geese', weeks: 5, loose: { goose: 260 }, dials: { room: { goose: 6 } }, watch: ['wild.goose', 'woken', 'eaten'] },
  { id: 'hoarding', title: 'A rumour of empty shelves', weeks: 3, dials: { fear: 0.9, luck: { oven: 0.4, trawl: 0.4 } }, watch: ['n.hoard', 'hungry'] },
  { id: 'unpaid', title: 'Work without wages', weeks: 8, dials: { bargain: 0.35 }, watch: ['short', 'poor'] },
  { id: 'sailors', title: 'Two crews ashore', weeks: 3, dials: { crowd: 60, purse: 60 }, watch: ['rowdy', 'n.brawl', 'woken'] },
  { id: 'blaze', title: 'A dry, windy month', weeks: 4, dials: { dry: 1 }, watch: ['n.burnt'] },
];
