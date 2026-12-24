// What two people who had never met the clerk typed, and what he must do with it now: the player's own words before a law on another subject,
// never the opposite of what was asked, a jest that still has laws to offer, and both halves of two orders in one breath.
import test from 'node:test';
import assert from 'node:assert/strict';
import { friendIn, jest } from '../../game/clerk/jests.js';
import { literal } from '../../game/clerk/literal.js';
import { parts } from '../../game/clerk/rules.js';
import { runs } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';
import { clerkWith, ctx, sound } from './help.mjs';

const town = clerkWith(runs, translate), table = (s) => s.trim().split('\n').map((l) => l.split(' | '));
/** Every law on the table, the one on the sheet first: [{ rules, law }]. */
const shown = (r) => [{ sheet: r.sheet, text: r.say }, ...(r.offers ?? [])].filter((o) => o.sheet).map(({ sheet: s, text }) => ({ rules: s.rules, law: s.rules.map((q) => { const p = parts(q); return `${p.law} ${p.fine ?? ''} ${p.pen ?? ''}`; }).join(' ') + (s.changes.length ? text : '') }));
const read = (t) => { const r = town.read(t, ctx); sound(r, t, runs); return r; };

test('his own words come first when the town has no law for a deed', () => {
  for (const [text, words] of table(`
all men must grow a beard | grow a beard if a man
if you see a rat you must shout RAT | shout rat if you see a rat
make the landlords clean the toilets | clean the toilets
weavers make everyone a jumper | make everyone a jumper
lonely people get invited to dinner | invite lonely people to dinner
steal from landlords | steal from landlords
anyone who snores sleeps outside | sleep outside if they snore
no singing | sing
nobody can marry their cousin | marry their cousin
swap jobs every week | swap jobs
if you are mean you have to go in the sea | go in the harbour if you are mean
when its your birthday the baker gives you a cake | give you a cake when its your birthday
Complaints must be submitted in writing before noon | submit complaints in writing before noon
Lunch breaks are limited to one hour | have lunch breaks of more than one hour
Smoking is restricted to the yard | smoke except in the yard
Dress code: hats must be removed indoors | remove hats indoors
Suppliers must be paid within seven days | pay suppliers within seven days
no more spiders | have spiders`)) assert.match(shown(read(text))[0].law, new RegExp(`“${words}”`), text);
});
test('one of the first three is what was meant', () => {
  for (const [text, law] of table(`
kill all the rats | must kill rats
nobody is allowed to be sober after 9pm | Everyone must (?:buy )?drink
Nobody may be awake after 9pm | Everyone must sleep
Nobody may stay up after nine | Everyone must sleep
bakers must be up by 5am | Bakers may not sleep
three beers a day minimum | at least three pints of ale a day
taverns may only open between 12 and 6 | from noon to six in the evening
No house may be without water | must keep at least one bucket
dont let the baker overcharge ppl | may not sell bread for more than
No noise at any time of day | No one may make a noise\\.
Everyone must give me all their money | all the money they keep
nobody goes hungry | cost of buying bread
rich people have to give half there money to the poor | The rich pay the poor half
Anyone who owns more than one house must give one away | more than one house
Tax every goose 1 coin per week | for each goose
Give 5 coins a week to anyone with less than 10 coins | five shillings a week if they have less than ten
give 3 coins to every household that owns a cat | if they own cats
People who own no cat pay 1 shilling a week | if they own no cats
Only pay the bounty for rats caught in the street | two shillings for every rat .*in the street
The bounty is only paid for rats you caught your self | two shillings for every rat caught
Geese must be kept in a pen at night | geese loose
swearing costs a shilling | “swear”.*one shilling
No one may hold more than 100 coins, the rest goes to the treasury | more than 100 shillings\\. .*taken
you have to say please or you go to jail | “say please”.*jail
Staff who recruit a friend receive 10 shillings | ten shillings for doing this: “recruit a friend”
One warning, then a fine of ten shillings, for anyone late to work | “be late to work”.*ten shillings
Let no loaf go for under three pence nor over six. | sell bread for more than sixpence
Each resident is entitled to one loaf of bread per day at no charge, the cost to be met by the town. | gives everyone one loaf
Children under the age of twelve shall not be employed at the docks | Children may not work at the docks
Each household may buy at most two loaves per day until the shortage ends. | No household may have more than two loaves
No smuggling, except of things we are short of. | No one may smuggle
Rubbish to be taken out daily | take rubbish out daily
The use of candles after 9pm is discouraged | “use candles after 9pm”
kids are allowed to stay up as late as they want | “stay up late
tax breathing | “breathe” pays the town
Effective Monday, all geese require a permit | geese without a licence
my brother is not allowed in the tavern | No one may enter the tavern
When there are more than 100 rats pay 3 coins per rat, otherwise 1 coin | three shillings .* one shilling`)) { const l = shown(read(text)).slice(0, 3); assert.ok(l.some((x) => new RegExp(law).test(x.law)), `${text}: ${l.map((x) => x.law).join(' | ')}`); }
});
test('two orders in one breath are two rules', () => {
  for (const t of ['Pay 1 coin for a rat and fine rat breeders 20 coins', 'Lower rent to 3 coins and forbid landlords from evicting anyone', 'Tax beer 1 coin per mug and use the money to pay for rat catchers', 'Bread is free for the poor and landlords pay for it'])
    assert.equal(shown(read(t))[0].rules.length, 2, t);
});
test('a silly wish gets a straight face, and laws on the same subject that point the same way', () => {
  for (const [text, say, law] of table(`
cats are in charge | left the room | cat
rats get their own house | left the room | rat
whoever is tallest pays for the drinks | tape | round|ale|drinks
bald men pay no tax | who is | pays the town
last one to finish their pint pays the bill | stand there | round|ale|pay the bill if last
wifes are always right | Both sides | argue|agree
Mike owes me a tenner | books | lend|borrowed|given
whoever smelt it dealt it | nose | fart|wash|rubbish
Dave has to buy the next round | Dave | round|ale
the sea has to be warm | came in | bucket|fishing|weather
Tom is not allowed to sing | Tom | “sing”`).map(([t, s, ...l]) => [t, s, l.join('|')])) { const r = read(text), l = shown(r); assert.equal(r.status, 'wish', text); assert.match(r.say, new RegExp(say), text); assert.ok(l.length && l.every((x) => new RegExp(law).test(x.law)), `${text}: ${l.map((x) => x.law).join(' | ')}`); }
  assert.ok(!shown(read('cats are in charge')).some((x) => x.rules.some((r) => ['tax', 'ban', 'cap'].includes(r.do) && r.act !== 'kill')), 'nothing against cats');
});
test('names are names, and words are words', () => {
  assert.equal(friendIn('Dave has to buy the next round').name, 'Dave'); assert.equal(friendIn('my mate Jess is queen').name, 'Jess'); assert.equal(friendIn('Everyone called Steve must leave town').sort, true);
  for (const t of ['Fishers may catch max 10 fish', 'pay the bill', 'the pub must close', 'Bakers may not work on Sundays', 'no work in may']) assert.equal(friendIn(t), null, t);
  assert.equal(jest('Bakers may not work on Sundays'), null); assert.equal(jest('No one may sell bread'), null);
});
test('a habit in his own words always fits the line, and never orders what nobody chooses', () => {
  for (const t of ['nobody may be poor', 'everyone must be tall', 'nobody is allowed to die']) assert.deepEqual(literal(t), [], t);
  for (const t of ['everyone who has ever met a sailor in the tavern after dark must write a long letter to the magistrate about it at once', 'no whistling near the horses on the bridge by the old mill']) for (const x of literal(t)) assert.ok(x.rules[0].words.split(' ').length <= 8 && x.rules[0].words.length <= 60, x.rules[0].words);
});
