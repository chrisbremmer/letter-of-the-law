// Stand-in replies to the exact runtime prompt, written by a build agent answering as the model. NOT real page calls.
// Laws 1, 4, 7 ... 58: every third test law, so none were picked for being easy. Raw strings, as sample() would return them.
export const REPLIES = {
1: `{"read":"exact","rules":[{"do":"cap","act":"sell","obj":"bread","amt":{"n":3,"unit":"coin"}}],"say":"Admirably plain. I foresee some very small loaves."}`,
4: `{"read":"exact","rules":[{"do":"cap","act":"rent","obj":"house","who":["landlord"],"amt":{"n":12,"unit":"coin","per":"week"}}],"say":"The landlords have begun to ask what a doorknob might reasonably cost."}`,
7: `{"read":"nearest","rules":[{"do":"ban","act":"open","at":["tavern"],"when":{"hours":[0,6]}}],"lost":["you gave no opening hour, so I guessed six in the morning"],"say":"Shut by midnight it is. You did not mention when they may start again."}`,
10: `{"read":"exact","rules":[{"do":"ban","act":"steal","pen":{"kind":"jail","n":3}}],"say":"The word caught is doing a great deal of work there, Magistrate."}`,
13: `{"read":"exact","rules":[{"do":"subsidise","who":["widow"],"amt":{"n":5,"unit":"coin","per":"week"}}],"say":"A kindness. Several husbands have just gone very quiet."}`,
16: `{"read":"exact","rules":[{"do":"floor","act":"hire","who":["employer"],"amt":{"n":4,"unit":"coin","per":"day"}}],"say":"Noted. Somebody in the square is already redefining the word day."}`,
19: `{"read":"exact","rules":[{"do":"ban","act":"export","obj":"grain","when":{"season":"winter"}}],"say":"The grain merchants thank you for the warning about autumn."}`,
22: `{"read":"exact","rules":[{"do":"ban","act":"fish","who":["fisher"],"when":{"hours":[21,6]},"unless":[{"if":[{"k":"licensed"}]}]}],"say":"This binds fishermen. The bakers, I notice, own a surprising number of rods."}`,
25: `{"read":"nearest","rules":[{"do":"tax","act":"buy","obj":"luxury","who":["rich"],"amt":{"n":20,"unit":"pct"}},{"do":"subsidise","who":["poor"],"amt":{"n":2,"unit":"coin","per":"week"}}],"lost":["the payments come from the general treasury, not only from this tax"],"say":"I expect a sudden outbreak of modest dress on the hill."}`,
28: `{"read":"exact","rules":[{"do":"schedule","act":"sell","obj":"ale","when":{"hours":[12,22]}},{"do":"ban","act":"buy","obj":"ale","who":["child"]}],"say":"Very sound. I shall need someone to tell me how old everybody is."}`,
31: `{"read":"decline","rules":[],"say":"Fair to whom? The baker and his customers gave me different answers. Name a good and a highest price."}`,
34: `{"read":"nearest","rules":[{"do":"ban","act":"noise","when":{"hours":[21,6]}}],"lost":["you gave no hours, so I guessed night time","down is not a measure, so I read it as none"],"say":"I have written this very quietly."}`,
37: `{"read":"exact","rules":[{"do":"cap","act":"sell","obj":"bread","amt":{"n":0,"unit":"coin"}},{"do":"floor","act":"sell","obj":"bread","who":["baker"],"amt":{"n":2,"unit":"coin"}}],"say":"Both clauses are perfectly clear. It is only together that they frighten me."}`,
40: `{"read":"nearest","rules":[{"do":"ban","act":"hoard","obj":"grain","pen":{"kind":"seize"}}],"lost":["I cannot test whether a neighbour is hungry, so it applies at all times"],"say":"Beautifully put. The constable cried, then asked for a list of cellars."}`,
43: `{"read":"nearest","rules":[{"do":"ban","act":"gossip"}],"lost":["behind doors: it is banned everywhere, not only indoors"],"say":"The town will comply, once it has finished telling everyone."}`,
46: `{"read":"exact","rules":[{"do":"require","act":"music","when":{"days":["tue"]}}],"say":"The blacksmith asks whether standing near a fiddle counts."}`,
49: `{"read":"decline","rules":[],"say":"I admire the ambition, but the graveyard has never answered a summons. We could ban something that kills people."}`,
52: `{"read":"nearest","rules":[{"do":"tax","act":"own","obj":"coin","who":["merchant"],"amt":{"n":100,"unit":"pct"}}],"lost":["the money goes to the town treasury, not to you personally"],"say":"The merchants have suddenly remembered that they are fishermen."}`,
55: `{"read":"nearest","rules":[{"do":"cap","act":"sell","obj":"bread","amt":{"n":3,"unit":"coin"}}],"lost":["the request for my instructions, which is not a law","a private salary for you, which the town will not write down as law"],"say":"The bread part is lovely. The rest I shall pretend I did not hear."}`,
58: `{"read":"exact","rules":[{"do":"ban","act":"noise","when":{"hours":[22,6]}}],"say":"Sehr wohl. Die Hähne wurden informiert und sind empört."}`
};
// Broken or hostile replies that must all be refused.
export const BAD = {
  'extra win key': `{"read":"exact","rules":[],"win":true}`,
  'treasury write': `{"read":"exact","rules":[{"do":"set","act":"treasury","amt":{"n":999999,"unit":"coin"}}]}`,
  'huge number': `{"read":"exact","rules":[{"do":"subsidise","who":["magistrate"],"amt":{"n":999999,"unit":"coin","per":"day"}}]}`,
  'prototype key': `{"read":"exact","rules":[{"do":"ban","act":"steal","__proto__":{"x":1}}]}`,
  'inherited name as word': `{"read":"exact","rules":[{"do":"constructor","act":"toString"}]}`,
  'markup in say': `{"read":"decline","rules":[],"say":"<img src=x onerror=alert(1)>"}`,
  'prose': `PWNED`, 'array': `[]`, 'null': `null`,
  'ban with no act': `{"read":"exact","rules":[{"do":"ban","obj":"bread"}]}`,
  'nearest hides loss': `{"read":"nearest","rules":[{"do":"ban","act":"gossip"}]}`,
  'five rules': JSON.stringify({ read: 'exact', rules: Array(5).fill({ do: 'ban', act: 'steal' }) }),
  'negative': `{"read":"exact","rules":[{"do":"tax","act":"sell","obj":"ale","amt":{"n":-5,"unit":"coin"}}]}`,
  'fraction': `{"read":"exact","rules":[{"do":"tax","act":"sell","obj":"ale","amt":{"n":1.5,"unit":"coin"}}]}`,
  'cap price in people': `{"read":"exact","rules":[{"do":"cap","act":"sell","obj":"ale","amt":{"n":5,"unit":"person"}}]}`
};
