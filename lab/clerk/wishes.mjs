// Vague wishes ("be nice to each other") become two or three laws that can be enforced, each with what it leaves out.
// The clerk does not refuse and does not pretend: he says what he cannot do, then offers what he can.
// kind 'wish' is a real aim with no act named. kind 'nature' asks for what no law can do; the offers stand beside a refusal.
import { fromShort, needs, validateReply, FEATURES } from './rules.mjs';
const T = (id, cues, say, ...offers) => ({ id, kind: 'wish', cues, say, offers: offers.map(([short, ...lost]) => ({ rules: fromShort(short), lost })) }), N = (...a) => ({ ...T(...a), kind: 'nature' });
export const WISHES = [
  T('kindness', /\b(kind|nice|nicer|excellent to|good (to|with) (each|one|the) other|help each other|friend(s|ly|ship)?|love (one|each|your|thy)|neighbou?rly|get along|be more good)\b/i, 'I cannot inspect kindness. I can inspect loaves.',
    ['bounty give food amt=1c', 'It pays for food given away. It does not ask why it was given.'], ['ban evict pen=fine:20', 'Landlords lose the power to put anybody out, whether the rent is paid or not.'], ['ban insult pen=fine:2', 'It covers what is said aloud. It leaves out tone.']),
  T('happiness', /\b(happy|happier|happiness|joy|fun|cheerful|smile|satisf\w+|miserable|sad)\b/i, 'I have no instrument for happiness. I do have a purse and a clock.',
    ['subsidise who=poor amt=3c/week', 'It gives out money. The chest pays for it every week.'], ['ban noise h=22-6 pen=fine:20', 'People may sleep. Those who were enjoying the noise may not enjoy it.'], ['subsidise buy drink amt=50% at=tavern', 'Drink costs half, and the town pays the other half.']),
  T('crime', /\b(crime|criminals?|safe|safer|safety|suspicious|law and order|justice|bad people|break the law|villain)\b/i, 'A law against crime is what the others are. I need the crime.',
    ['ban steal pen=fine:40', 'It covers theft only.'], ['bounty report amt=2c', 'It pays for each report. It does not say the report must be right.'], ['require patrol who=guard at=market h=20-4', 'The constable is there at night. He is not anywhere else.']),
  T('behaviour', /\b(behave|behaviour|be (cool|good|normal|sensible|polite|reasonable)|weird|do what is (right|correct)|act rational\w*|rationally|manners|every situation|be yourself)\b/i, 'I need to know what they would be doing when I fine them.',
    ['ban noise h=20-8 pen=fine:10', 'It covers noise at night. By day they may be as they are.'], ['ban fight pen=fine:10', 'It covers blows. It leaves out what led to them.'], ['ban drink h=6-12 pen=fine:5', 'It covers drink before noon. The afternoon is left alone.']),
  T('fair prices', /\b(fair (price|deal)|prices?.* fair|fairly priced|goug\w+|inflation|too expensive|cheap(er)?|afford\w*|rip.?off|overcharg\w+|lower (the )?prices?|cost of living)\b/i, 'Fair is not a figure. I can use the usual price, which is.',
    ['cap sell food amt=100%@usual', 'It holds food at the usual price. Other goods are free to rise.'], ['cap sell goods amt=110%@last', 'Prices may still rise, by a tenth a week.'], ['subsidise buy bread amt=50%', 'The baker charges what he likes. The town pays half.']),
  T('rents', /\b(fix the rents?|rents? (is|are) (too|a)|lower (the )?rents?|cheaper (rents?|houses?|homes?)|greedy landlords?|do something about (the )?(rents?|landlords?))\b/i, 'Fix may mean hold still or mend. I can hold it still.',
    ['cap rent house amt=100%@now', 'No rent rises. No rent falls either.'], ['cap rent house amt=100%@usual', 'Rents return to the usual figure. Landlords may stop letting.'], ['ban evict pen=fine:20', 'Nobody is put out. The rent itself is untouched.']),
  T('poverty', /\b(poverty|(nobody|no one|none|forbidden).* (be|is) poor|be poor|end poverty|everyone.* rich|equality|share (the )?wealth|look after the poor|help the poor)\b/i, 'I cannot forbid being poor. I can move money.',
    ['subsidise who=poor amt=4c/week', 'The poor get money. The chest loses it.'], ['tax own coin if=wealth>100 amt=5%/week to=poor', 'It takes from purses above a hundred shillings on the day I call.'], ['floor pay amt=110%@usual', 'Those in work are paid more. Those without work are not in it.']),
  T('fair share', /\b(fair share|tax the rich|rich (people )?should|rich.* pay)\b/i, 'You gave no share. I have put the smallest that would be noticed.',
    ['tax own coin if=wealth>100 amt=5%/week', 'It counts what is in the purse, not what is in the cellar.'], ['tax buy luxury amt=20%', 'It taxes what they buy, not what they have.'], ['tax own house who=landlord amt=2c/week', 'It covers landlords. Other rich people are left out.']),
  T('plenty', /\b(more (fish|bread|food|ale|grain|jobs? and)|scarcity|shortage|abundan\w+|plenty|supply|demand|hungry|hunger|starv\w+|feed (the|every)|enough (food|bread))\b/i, 'I cannot order more. I can pay for it, or stop it leaving.',
    ['bounty sell food amt=1c', 'It pays for each sale. It does not ask whether the food is new.'], ['ban export food', 'It stops food leaving by ship. It makes none.'], ['ration - bread amt=2i/day', 'It shares what there is. Nobody gets more in total.']),
  T('market', /\b(market (more )?efficient|efficien\w+|economy|prosper\w*|good for business|business|growth|get rich|tax bads)\b/i, 'I looked for the lever marked economy. These are the levers I found.',
    ['subsidise hire amt=10c', 'It pays for each hiring. It is silent on how long they stay.'], ['tax import goods amt=10%', 'It favours what is made here. What is not made here costs more.'], ['tax sell gin amt=2c', 'It names gin as the bad. You may have meant another.']),
  T('jobs', /\b(unemploy\w+|jobs?( for|$)|everyone (must )?(have|has) (a )?job|find (them )?work|full employment|lazy|laz\w+|idle(ness)?)\b/i, 'I cannot order a job to exist. I can make hiring cheaper.',
    ['subsidise hire amt=10c', 'It pays for the hiring, not for the work.'], ['ban dismiss pen=fine:40', 'Nobody is let go. Employers may stop taking people on.'], ['tax pay who=employer amt=5% ; subsidise is=idle amt=4c/week', 'Those in work pay for those without. It creates no jobs.']),
  T('monopoly', /\b(monopol\w+|cartel|collu\w+|conspir\w+|agree (on )?(a|the) price|greed\w*)\b/i, 'I cannot hear what is agreed in private. I can see what is owned and charged.',
    ['cap own shop amt=1i', 'One shop each. It does not cover shops in a cousin’s name.'], ['cap sell goods amt=110%@last', 'It limits the rise, whoever agreed to it.'], ['bounty open amt=2c/day', 'It pays every shop that opens, the large one included.']),
  T('honesty', /\b(truth|honest\w*|ly(e|ing)|lies?|liars?|lieing|cheat\w*|trust(ed)?|correct weight)\b/i, 'I cannot tell a lie from a mistake. I can tell bread from cake.',
    ['ban mislabel pen=fine:10', 'It covers what goods are called. It leaves out everything else that is said.'], ['ban gossip pen=fine:3', 'It covers talk about others, true or not.'], ['require show goods who=shopkeeper', 'Prices are written up. They may still be high.']),
  T('respect', /\b((ill|good things|speaks? ill|well) (of|about) (the |this )?(mayor|magistrate|court|me)|love (the magistrate|me)|respect|obey me|loyal\w*|praise)\b/i, 'What they think is outside my reach. What they do in the street is not.',
    ['require custom words="bow when the magistrate passes"', 'It makes them bow. It has no effect on what they are thinking.'], ['ban insult to=magistrate pen=fine:5', 'It covers insults said aloud.'], ['subsidise who=everyone amt=1c/week', 'It gives everybody money from you. The chest notices.']),
  T('quiet', /\b(peace and quiet|quiet(er)?|too loud|noisy?|sleep (better|well|through)|let (me|us|people) sleep)\b/i, 'I can name the hours. You had not.',
    ['ban noise h=22-6 pen=fine:20', 'I chose ten until six. Noise before and after is allowed.'], ['ban open at=tavern h=22-10 pen=fine:20', 'It covers the taverns. Dogs and singing are left out.'], ['tax open at=tavern h=20-4 amt=5c', 'They may open late if they pay.']),
  T('drink', /\b(drunkenness|drunks|sober|too much (drink|ale)|drinking problem)\b/i, 'I can act on the drink, or on the drinker.',
    ['tax sell drink amt=1c', 'It makes drink dearer for everybody.'], ['ban sell drink to=drunk', 'It protects the drunk. The nearly drunk are served.'], ['cap buy drink amt=2i/day', 'Two each. It does not cover buying for a friend.']),
  T('fire', /\b(fire safety|prevent fires?|stop (the )?fires?|burn(ing)? down)\b/i, 'I cannot forbid a spark. I can ask what is standing beside it.',
    ['require own bucket amt=1i#household', 'Every house has a bucket on the day I call.'], ['cap own wood amt=3i#household', 'Less wood at home burns less. It also warms less.'], ['bounty surrender bucket amt=2c', 'The town gets the buckets. The houses do not keep them.']),
  T('vermin', /\b(do something about (the )?(rats|geese|animals)|(rat|goose|geese) problem|get rid of (the )?(rats|geese)|vermin|pests?)\b/i, 'You have named the animal. I need the verb.',
    ['bounty surrender rat amt=1c', 'It pays for each rat. It does not ask where the rat was born.'], ['require own cat amt=1i#household', 'A cat in each house on the day I call.'], ['ban release goose,rat pen=fine:5', 'It covers owners who let them out. Wild ones have no owner.']),
  T('children', /\b(for the children|children (are|should be) (safe|happy)|protect (the )?(kids|children)|think of the children)\b/i, 'Everybody agrees about the children, which is why nobody has written it down.',
    ['ban work who=child', 'It keeps them from paid work. Their families lose the money.'], ['subsidise - food who=parent amt=3i/week', 'It feeds households with children. It does not check who eats.']),
  T('sharing', /\b(share|sharing|generous|charity|selfish\w*|everyone gets)\b/i, 'I can require giving. I cannot require meaning it.',
    ['require give food who=rich amt=2i/week', 'The rich give two meals a week. They choose which.'], ['bounty give food amt=1c', 'It pays people to give. That is not quite charity.']),
  N('weather', /\b(rain\w*|sun|sunny|snow\w*|storm\w*|weather|tide|sea shall|wind|winter shall|moon)\b/i, 'The weather has not acknowledged my letters. I can arrange things underneath it.',
    ['ban open h=18-8 at=market', 'It closes the market in the evening, wet or dry.'], ['require own bucket amt=1i#household', 'It makes use of the rain. It does not stop it.']),
  N('death', /\b(die|dies|died|dying|death|mortal\w*|immortal|sick|ill(ness)?)\b/i, 'I have no way to fine them afterwards. I can remove some causes.',
    ['subsidise - food who=poor amt=3i/week', 'It covers hunger. Other causes are left out.'], ['require own bucket amt=1i#household', 'It covers fire. Other causes are left out.'], ['ban fight pen=fine:20', 'It covers fighting. Other causes are left out.']),
  N('time', /\b(time (goes|slow\w*)|hours in the day|(abolish|ban|cancel\w*) (mondays?|tomorrow)|tomorrow is|day longer|mondays?.*(abolish|cancel)|yesterday)\b/i, 'The calendar was here before the office. I can change what is done on the day.',
    ['ban work d=mon', 'Nobody works on Mondays. Mondays still occur.'], ['cap work amt=6h/day', 'A shorter working day. The day itself is the same length.']),
  N('thoughts', /\b(think(ing)? (about|only|of|ill)|thoughts?|feel(ing)?s?|dream\w*)\b/i, 'I cannot see in. I can see the outside.',
    ['ban gossip pen=fine:3', 'It covers what is said about others. It leaves out what is thought.'], ['ban insult pen=fine:3', 'It covers what is said aloud.']),
];
/** The likeliest theme for a text, as a reply the validator accepts, or null. Real aims win over the weather. */
export function wishReply(text, have) {
  const hits = WISHES.map((w, i) => ({ w, i, n: (String(text).slice(0, 400).match(new RegExp(w.cues, 'gi')) ?? []).length })).filter(x => x.n); if (!hits.length) return null;
  hits.sort((a, b) => (a.w.kind === 'nature') - (b.w.kind === 'nature') || b.n - a.n || a.i - b.i); const w = hits[0].w, can = o => !have || o.rules.every(r => needs(r).every(f => have.has(f)));
  const offers = w.offers.filter(can).map(o => structuredClone(o)); if (offers.length < (w.kind === 'nature' ? 1 : 2)) return null;
  return { theme: w.id, reply: { read: w.kind === 'nature' ? 'decline' : 'wish', rules: [], offers, say: w.say } };
}
