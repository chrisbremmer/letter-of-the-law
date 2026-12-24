// The causes behind the laws people typed and the clerk half heard: a clause lost, a penalty read as a duty, an aim answered with nothing.
// Each line is a text, then what must stand in the law or in his first offer (his remarks after "~"), and, after "!", what may stand nowhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runs } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';
import { clerkWith, ctx, sound } from './help.mjs';

const town = clerkWith(runs, translate);
/** The first thing he puts before the player, and everything. */
function said(text) {
  const r = town.read(text, ctx); sound(r, text, runs); const own = r.sheet && `${r.parts.map((p) => `${p.law} ${p.fine ??
    ''}`).join(' ')} ~ ${[...r.left, ...r.guesses, r.say].join(' ')}`;
  const offers = r.offers.map((o) => `${o.text} ~ ${o.left.join(' ')}`); return { first: own ?? offers[0] ?? '', all: [own,
    ...offers].filter(Boolean).join('\n'), sure: Boolean(own) };
}
const check = (name, list) => test(name, () => {
  for (const line of list.trim().split('\n')) { const [text, want, not] = line.split(/ \| | ! /), s = said(text);
    assert.match(s.first, new RegExp(want, 'i'), `${text}\n${s.all}`); if (not) assert.doesNotMatch(s.all, new RegExp(not, 'i'),
      `${text}\n${s.all}`); }
});

check('a condition, an exception or a second clause is in the law, or is named', `
Everyone over 16 must work at least 4 hours a day unless they are ill or older than 65 | except if they are over 65.*left out “ill”
Nobody may enter another person's house, whether by door, window or any other way, unless invited | unless invited”.*leaves out “whether by door, window or any other way”
Rubbish must be put in a bin, not in the harbour, not in the street and not in a neighbour's garden | put rubbish in a bin
All dogs must be on a lead, including those without an owner | keep dogs on a leash.*including those without an owner
nobody may drink ale if they are ill | ale.*ill
Nobody may take anything that belongs to another person without asking first and getting a yes | without asking first”.*leaves out “and getting a yes” ! “take anything that belongs to another person”
Let no loaf go for under three pence nor over six. | bread for more than sixpence ! over 6
nobody may drink in the street unless it is a festival | drink in the street, except on festival days
sailors can only drink if they pay first | Sailors may not do this: “drink unless they pay first”
no gambling except on fridays, and never with children | gamble, except on Fridays.*“gamble with children”
no dogs in the bakery unless they are on a lead | have dogs in the bakery unless on lead
everyone must say please, and thank you too | say please.*left out “thank you”
you can't fire someone for being ill | fire someone for being ill ! light
nobody may own more than they can carry | . ! figure of one
no more than two drinks each, and none for sailors | more than two drinks.*Sailors may not buy drink
if the harbour is closed fishers get 3 shillings a day | three shillings a day.*left out “if the harbour is closed”
No boat may leave the harbour after dark unless it carries a lantern | after dark unless it carries lantern
no one under 16 may buy ale, except with a parent | under 16.*left out “except with a parent” ! “buy ale except with a parent”
A master may not beat his apprentice, whatever he has done | beat his apprentice if a master”.*leaves out “whatever he has done”
Sailors may not drink, may not fight and must be gone by midnight | Sailors may not.*drink.*Sailors may not fight.*Sailors must
Bread is illegal. Toast is fine. | sell bread.*left out “Toast is fine”
Laughing at a funeral is compulsory but only at the good bits. | funeral”.*left out “at the good bits”
Wages are doubled! Prices are tripled! | wages.*left out “Prices are tripled”`);
check('the act before a threat is banned, and the threat is the penalty', `
no hitting | No one may fight
litter once and you clean the street for a week | dump rubbish.*seven days of town work ! once
steal and you go to jail | No one may steal.*jail
kick a dog and you pay 5 shillings | No one may.*kick a dog.*five shillings
if you lie you have to pay a shilling | lie.*one shilling
anyone who steals goes in the stocks for a week | steal.*stocks.*left out “for a week” ! one week
first theft a fine, second theft jail, third theft banishment | No one may steal.*First offence.*Second offence.*Third offence
kill 10 rats, get 5 shillings | town pays.*rat ! No one may kill
if you lose at cards you owe everyone a drink | buy everyone a drink if they lose`);
check('an aim is answered with laws that serve it', `
nobody goes hungry | must give food away
rent is illegal | charge any rent
no more poor people | town pays the poor
no landlords | let houses
double all fines | No one may steal. Fine: 40
abolish the police | Constables may not live here
everyone should be equal | pays the poor a tenth`);
check('what is only allowed is not ordered or forbidden', `
people can stay up late | . ! ^No one may be awake
nobody has to work | forc|make|may ! ^Everyone must work
people who are ill do not have to work, but must stay at home | home when sick.*Nobody has to work as it is ! No one may do this: “work
if it rains nobody has to work | make anyone work if it rains ! “work if it rains”
those who are old need not work | make those who are old work
nobody needs to wear shoes | shoes ! ^No one may do this: “wear shoes”`);
check('ordinary measures', `
people may work at most 4 days a week | No one may work more than four times a week
work is only 4 days a week | No one may work more than four times a week
four day week | No one may work more than four times a week
minimum wage 2 coins an hour | at least 20 shillings a day.*ten hours
fine anyone in debt 5 shillings | owe money pay the town five shillings
bakers must give leftover bread to the hungry | bakers must give.*bread.*leftover
market sellers pay 1 shilling per sale | in the market pays the town one shilling
Fridays are for dancing in the square | in the square on Fridays: “dance”
anyone who owns a rat must also own a cat | must keep a cat if they own rats
no fake bread | under a false name
all bread belongs to the crown | keep bread.*goods are taken
subsidise bread 1 shilling a loaf | one shilling for every loaf of bread sold
anyone who borrows money must pay back exactly what they borrowed, no interest of any kind | lend at more than 0 percent`);
/** The same town with the reward for wild rats, or with one for reports beside it. */
const inBook = (rules) => ({ ...ctx, book: [{ ...ctx.book[0], ...(rules ? { rules, text: 'The reward.' } : {}) }] });
const wild = [{ do: 'bounty', act: 'surrender', obj: 'rat', that: 'loose', amt: { n: 2, unit: 'coin' } }], report = [{ do: 'bounty', act:
  'report', amt: { n: 1, unit: 'coin' } }];
const mends = (name, rules, list) => test(name, () => {
  for (const line of list.trim().split('\n')) { const [text, want] = line.split(' | '), r = town.read(text, inBook(rules));
    sound(r, text, runs); assert.ok(r.sheet, `${text}: ${r.say} ${r.offers.map((o) => o.text)}`);
    assert.match(`${r.parts.map((p) => `${p.law} ${p.fine ??
      ''}`).join(' + ')} # ${r.sheet.changes.map((c) => c.op)} ~ ${r.left.join(' ')}`, new RegExp(want, 'i'), text); }
});
mends('a reward with a rider is read whole', null, `
Two shillings for every wild rat. Fine: 30 shillings. | wild rat handed in. Fine: 30 shillings
One shilling for every wild rat. Fine for cheats: 30 shillings. | one shilling for every wild rat handed in. Fine: 30
Two shillings for every wild rat, at most five per person per week. | wild rat.*more than five rats a week
Two shillings for every rat, but only ones caught in the street | every wild rat
Only pay for rats caught outdoors. | every wild rat handed in.*# repeal
We only pay for rats you caught, not ones you bred. | every wild rat handed in.*# repeal
No money for rats that were bred at home. | every wild rat handed in.*# repeal
The town pays for at most three rats per person a week. | hand in more than three rats a week. +#
No more than five rats from each house a week. | No household may hand in more than five rats
Four shillings for every bucket, but only from smiths. | pays smiths four shillings
Sixpence for every loaf sold by a baker. | pays bakers sixpence for every loaf
Pay one shilling instead. | one shilling for every rat.*# amend
One shilling for every rat. Nobody may breed rats. | every rat handed in.*may breed rats
One shilling for every rat, and no breeding them. | every rat handed in.*may breed rats
Nobody may breed, buy or sell rats. | breed rats.*buy rats.*sell rats
Nobody may keep, lend or hide a goose. | keep geese.*lend geese.*left.*hide
Stop paying for rats. Nobody may let a rat go. | let rats loose.*# repeal
Nobody may call cake bread. | cake under a false name
Nobody may lie about what they sell. | anything under a false name`);
mends('a fine for cheats goes on the reward that stands', wild,
  'cheats are fined 10 shillings | wild rat handed in. Fine: ten shillings.*# amend');
mends('and a false report has its price', report, `
Fine for false reports: 10 shillings. | reporting. Fine: ten shillings.*# amend
Half a crown for every true report. | two shillings and sixpence.*reporting. Fine: ten`);
test('a law that is on the wall already is not sealed again', () => {
  const r = town.read('Two shillings for every rat.', ctx); sound(r, 'Two shillings for every rat.', runs); assert.equal(r.sheet, null);
    assert.match(r.say, /already/); assert.equal(r.offers.length, 3);
});
