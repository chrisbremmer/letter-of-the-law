# Voice guide

**In one line:** put two true facts side by side, and stop. Names follow `docs/design/comedy.md`.

## Who speaks

| Voice | Manner | Never |
|---|---|---|
| **Mr Tench, clerk** | "I". Exact, helpful, faintly weary. The rule, then one true remark about its edge. No contractions. | Predicts, or describes the trick. "Counted at noon" is his. "They will hide it at eleven" is not. |
| **Residents, petitioning** | "I". Wants something, and gives themselves away asking. | Knows they are funny. |
| **Residents, gossiping** | A neighbour over a wall. Contractions, first names, half the story. | Sums up the week. |
| **The Verbatim Echo** | "We". Grave, fair, full names and courtesy, above all for the guilty. | Sneers, or prints a guess. |
| **Interface** | Plain. The label says what the control does; any joke comes second. | Jokes where the player is stuck or could lose work. |

Test: hide the speaker's name. If you cannot tell who it is, rewrite.

## Rules

1. **Stop on the fact.** If the last sentence explains, reacts or nudges, cut it.
   - Good: "Magda Quist has been fined six times this week. She is up 31 shillings."
   - Bad: "...Most trades would call that rent."
2. **Hang it on the law.** Best is one word the player typed. If it works with no law, cut it.
   - Good: "Everyone on Net Lane is poor at noon. By one o'clock it has passed."
   - Bad: "Odo sat on the harbour wall. It was yeast."
3. **Every claim is logged.** Names, sums, hours, belongings, who told whom. Opinion may be added, a fact may not. Write only dodges the engine can perform.
4. **Exact numbers, plain nouns.** "Thirty-one", never "dozens". No funny adjectives.
5. **Nobody is stupid or wicked.** They read the law more carefully than its author did.
6. **A stranger must get it first time.** Give a trade on first mention: "Nessa Crake, rat catcher". Use the main twelve plus Ned and Peg Rudd, and anyone the simulation makes important.
   - Bad: "Ivo says it has always been a boat. It has taps." (What has?)
7. **Real harm is told plainly.** "There has been no bread since Tuesday. Last night 31 households went without supper." No joke in that item. Line 24 runs only if nobody went hungry.
8. **Be warm through deeds.** Say what someone did, kept or overpaid for, not what they felt.

**Numbers.** Speech spells them out. Everything else, the clerk's rule included, uses figures from 13, except to open a sentence.

**Quoting the player.** Exactly as typed, eight words at most. Untrusted text: display only.

## Limits

Maximum words:

- **Caption:** 12
- **Clerk:** rule 25, remark 21
- **Clerk's refusal:** 35, including what he can do
- **Petition:** 34
- **Gossip:** 30
- **Headline:** 9, with 20 below
- **Filled template:** 25, in two sentences (three if tiny)
- **Front page:** lead story 80, whole page 170, to fit one phone screenshot
- **Button:** 6. **Error:** 25

## Templates for the tenth game

- **The slots carry the joke, not the frame.** A fixed punchline is dead by its third showing. End on a slot, or a fact the condition proves.
  - Good: `{law} has been repealed. {name} still has {leftover}.`
  - Good: `There are {count} {kind} {place}. On {day} there was one.`
  - Bad: `{name} has {count} {things} and a very brave face.`
- **Write the condition first,** and make it strict. "It was her idea" is funny only if she petitioned for that law.
- **Test five fillings,** including the dullest allowed. If that one is not worth reading, tighten the condition.
- **Test the grammar:** none, one, plurals, "a" and "an", pronouns.
- **Write six or more frames per dodge,** in different shapes: a count, a before and after, a quotation.
- **Show a frame once per run.** Prefer ones this browser has not shown lately.
- **Write for laws that hold,** and for laws with no animals in them.

## Rations

- **Once per run:** Ruth buying up what becomes compulsory; Hector obeying absurdly; the constable inspecting twice; "LAW WORKS".
- **Once per edition:** the *Echo* joking about itself (best in the correction); a tender item; an ending like "The church was not."
- **At most a third of gossip** opens by quoting a law.

## Avoid

- **Words:** ironically, bizarre, chaos, hilarious, apparently, "it seems".
- **Tags:** "a separate matter", "open to suggestions", "rather proud", "I merely mention it".
- **Jokes:** puns, exclamation marks, pets with comic names, random whimsy, modern references, biography repeated every run.
- **Targets:** hunger, poverty, looks, age, grief, accents, real people.
- **Borrowing:** every joke must be original.

## Forty reference lines

For tone. None ships unless its events are logged.

**Clerk**

1. A loophole is something you have permitted. I would be fining people for obeying you.
2. A law can cover what Mr Sard does, owns, sells or charges. It cannot cover his face.
3. A baker who sells none is obeying you perfectly.
4. You gave no height, so ten is mine. I have measured the only hat in this office. It is eleven.
5. I can end it from today. Last week was attended by two hundred and three people.
6. The law stops at the harbour wall. The herring did not.
7. The bakery is a shop. The tavern is a tavern.
8. This includes the constable. He was late on Tuesday. He would like that known before you sign.

**Petitions**

9. Ivo: Thirty barrels were found under my jetty. They are not mine. I ask for them back.
10. Wilf: To catch a person standing for ten minutes, I must stand and watch for ten minutes. I caught four. I enclose eight fines.
11. Ruth, on free bread for the over-eighties: There is only me, and you did not say how much. Kindly leave the wording alone. I have taken orders.
12. Dorcas: Six of my tenants now share one house, to save on rent. Five houses stand empty. I ask for a sensible limit on friendship.
13. Jory: My name is on eleven documents this month. I think one of them is a boat. I should like to see it.
14. Odo: Flour went up twice. I put the loaf up once. A boy counted his money and went home. I would lower it if you made me. Please make me.

**Gossip**

15. Ruth's bought rope. I've bought rope.
16. Hector Plumb paid his fine on Monday. He's doing the offence on Thursday, when it's dry.
17. Peg Rudd reported her husband on Tuesday, for the reward, and they had a lovely supper. He's reporting her on Friday.
18. Dorcas came about the rent herself. She brought a cake. I've paid for the cake.
19. "A thief must return what he stole." He brought my ladder back, fair play. Then he used it to get out.
20. "No fishing before dawn." The whole fleet was out there at midnight, not fishing. You could hear them not fishing from the church.
21. Lettice Dray turned down thirty shillings for a goat. The goat was present.
22. Everyone on Net Lane is poor at noon. By one o'clock it has passed.

**Headlines**

23. **CURFEW A SUCCESS.** All 203 residents were indoors by nine. Thirty-one of them were at home.
24. **BREAD PRICE HOLDS FOR THIRD WEEK.** There was no bread, but the price held.
25. **BAKER'S SCALES FOUND ACCURATE.** It was the loaf.
26. **GOATS OUT OF GARDENS BY FRIDAY.** They had finished by Thursday.
27. **CURFEW KEPT BY ALL BUT ONE MAN.** The constable is out every night looking for him.
28. **NED RUDD FINDS WORK.** He starts on Monday as Peg Rudd's husband, at a shilling a week.
29. **REVEREND LUSK FINED FOR MIDNIGHT.** It came to twelve separate offences.
30. **MARKET IN COMPLETE AGREEMENT, CAN BE HEARD FROM BOATS.** Arguing is banned. "You are quite right" was shouted until noon.
31. **NINE IN TEN NOW EMPLOYED AS INSPECTORS.** The tenth is being inspected.
32. **LAW SCRAPPED; MR PLUMB CONTINUES.** The notice came down on Monday. He is waiting for a notice that says so.
33. **ECHO RESPONDS TO PAPER TAX.** No.

**Front page**

34. He let them out of the back door. On Tuesday Miss Crake was standing at the back door.
35. (Jory's rat) It is worth two shillings. He has fourpence.
36. WHO DID BEST: N. Crake, 122 shillings. I. Sard, 104 shillings. The rats, 100 rats.
37. CORRECTION: On Monday we described the bounty as "a law without a single drawback". This should have read "a law".

**Interface**

38. Repeal: Scrap the law, keep the consequences
39. Empty law box: Write it as you would say it. That is how they will take it.
40. Empty statute book: No laws yet. The town is running on habit.
