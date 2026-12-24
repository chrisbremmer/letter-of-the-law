// Somebody who enjoys the typing and never looks at the counters: a random ticket, or a random law in their own words.
// Should win 15 to 35 terms in 100. The laws are typed, so this player also exercises the reader.
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
export const LAWS = `No noise after ten at night.|Every house must keep a cat.|Nobody may own a goose.|Tax cake.|The taverns must shut at nine.
Everyone must own a bucket.|No strangers after dark.|A shilling for every goose.|Bread may not cost more than two shillings.|No work on Sundays.
Rents may not go above eight shillings.|Nobody may own more than five loaves.|Pay two shillings for every fish.|Ban ale.|No fires at night.
Tax the rich.|Everyone must be in bed by eleven.|Only bakers may sell bread.|A fine of ten shillings for stealing.|No rats indoors.
Shops must open on Sunday.|Nobody may sell anything to sailors.|Halve the rents.|No grain may leave the town.|Everybody must own a hat.
Pay people to keep chickens.|Cats must be paid for.|No singing.|Tax every barrel of ale one shilling.|Nobody may be thrown out of their house.
Bakers must bake all night.|A shilling for anyone who reports a crime.|No boats at night.|Every tavern needs a licence.|Free bread for the poor.
Nobody may buy more than one loaf a day.|Ban pigs.|Be nice to each other.|Stop the rats.|Make it stop raining.
Landlords pay ten shillings a house.|No cake for landlords.|Dogs must be quiet.|Everyone gets a goose.|Do something about the smell.
Nobody may work more than eight hours.|Fine anyone who is drunk.|Wood must be cheap.|No queueing.|Scrap all the laws.`.split(/[|\n]/).map((s) => s.trim());

export const careless = () => ({ name: 'careless', decide({ problem, rnd }) {
  if (rnd() < 0.4 && problem.tickets.length) return { type: 'ticket', i: Math.floor(rnd() * problem.tickets.length) };
  return { type: 'text', text: pick(LAWS, rnd), pick: 'first' };
} });
