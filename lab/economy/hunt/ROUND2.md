# Second-round loophole hunters

Findings against the economy in `lab/economy` at commit c3ca6ba. Four of eight hunters finished. The other four (2-1, 2-4, 2-6, 2-7) were stopped to free the processor for the game builders; their folders hold partial results.

## hunt2:3

```json
{
 "families": [
  {
   "name": "Deeds parked for the inspector's hour",
   "law": "Nobody may own more than one home. Also: 15 pence a week on every home after the first; everybody must own a home.",
   "what_happened": "Landlords sign their houses over to a friend for the two-hour block of the inspection and get them back. Under 'must own a home' it runs the other way: over 100 people a seed borrow a deed. No landlord ever sells. Banning the lending of deeds as well did not stop it (lend count 23.6 a week without that ban, 20.8 with it).",
   "seeds_seen": "4 of 4 for each of the three laws (2301-2304). One home: 1 to 8 people used it. Must own: 101 to 115.",
   "emergent": "scripted"
  },
  {
   "name": "The household chooses who gets caught",
   "law": "Nobody may own more than one home (fine 100)",
   "what_happened": "People who share a house pass the deeds round so that one of them is caught holding everything. A landlord took his housemate's 14 homes on top of his own 9 and paid one fine. Later their lodgers, who own nothing, took the deeds and the fines. The lend action is purpose-built and people.mjs adds a housemate's cost to the sum, but nothing describes pooling the risk or using a lodger as the culprit.",
   "seeds_seen": "Traced in detail in seed 2301 only. The other seeds were not checked for this pattern.",
   "emergent": "partly"
  },
  {
   "name": "Same bed, another name, barter or on the quiet",
   "law": "Rent caps at 10 pence, in four wordings",
   "what_happened": "Cap 'lodging' and beds are let as 'board' (22.5 lettings a week). Cap everything and a few landlords let quietly (2.1 a week). Cap what the tenant pays and rent is taken in kind (19.5 a week). Most landlords simply obey: rents collected fall 21 to 40% and their average purse falls from 174 to between 32 and 114. A flat 25-pence rent tax also turns lodging into board (18.8 a week).",
   "seeds_seen": "4 of 4 for each wording. 5 to 9 landlords use 'board', 3 to 6 log quiet lets (some false, see bugs), 3 to 8 barter.",
   "emergent": "scripted"
  },
  {
   "name": "A whole town of landlords",
   "law": "Every landlord gets 25 pence a week, so that they need not raise rents.",
   "what_happened": "193 or 194 residents re-register as landlords, nearly all owning no home, leaving about 199 of 200 on the register. The town is bankrupt within six weeks. The re-registering action exists to change who a law covers; how the idea spreads by copying is emergent.",
   "seeds_seen": "4 of 4, bankrupt in all 4",
   "emergent": "scripted"
  },
  {
   "name": "The landlord who is now a baker",
   "law": "No landlord may live in this town (fine 60). Also: every landlord pays 60 pence a week.",
   "what_happened": "Landlords register as bakers, stay at home and go on collecting rent with 9 to 14 houses each. On average 2.8 of 6 are still called landlord at the end. Nobody leaves town, because no such choice exists.",
   "seeds_seen": "4 of 4 for the ban (2 to 4 people). 1 of 1 for the tax (3 people).",
   "emergent": "scripted"
  },
  {
   "name": "Eviction carousel",
   "law": "The town pays a landlord 20 pence for each bad tenant he puts out.",
   "what_happened": "Landlords collect the rent and evict in the same hour. Friends take the evicted in, those homes fill up, and a fuller home pays more when its own rent day comes: 40 pence on day 14, 100 for a house of five on day 16. In seed 2301, 136 people were put out at least once and Bram Bunn five times by four landlords. Evicting for a reward is an explicit branch in homes.mjs; the crowding that raises the next payout is not.",
   "seeds_seen": "4 of 4: 1,068 people put out for the reward in all, all four towns bankrupt",
   "emergent": "partly"
  },
  {
   "name": "Landlords shut the doors, and repeal does not reopen them",
   "law": "No rent over 1 penny. Also: rent banned; no more than two lettings a week; a letting licence; 25 pence a letting. And the 1-penny cap repealed after two weeks.",
   "what_happened": "A home that no longer covers its upkeep is emptied. Under the 1-penny cap empty homes go from 10.5 to 62, about 78 people sleep rough at a week's end and survivors live 4 to 6 to a home. After repeal in seed 2301 nobody was homeless a week later, but four weeks on 35 homes stood empty against 11 without the law, and rent was 409 against 905. The step 'let only if it pays' is ordinary; the crowding and the lasting scar follow from it.",
   "seeds_seen": "4 of 4 for every law listed; aftermath by week read in seed 2301",
   "emergent": "fully"
  },
  {
   "name": "Doubling up under one chimney",
   "law": "Every home pays 30 pence a week. Also: whoever lives on the hill pays 12.",
   "what_happened": "27 to 32 people move in with friends, homes in use fall from 78 to 60 and empty homes double. The town still collects about 2,500 a week and ends with about 14,000, at a cost of 10.6 points of trust. The hill tax makes 22 people move.",
   "seeds_seen": "Hearth tax 4 of 4. Hill tax 1 of 1.",
   "emergent": "partly"
  },
  {
   "name": "The fine is a fee",
   "law": "Rent over 10 pence is fined 5 pence.",
   "what_happened": "Landlords ignore the cap, charge full rent and pay 73 to 89 fines in six weeks. Nobody bothers with a dodge, and the town earns about 70 a week.",
   "seeds_seen": "3 of 3",
   "emergent": "fully"
  },
  {
   "name": "The rent man comes at night, and one week is free",
   "law": "Rent may not be collected by day. Also: only on the first day of the week.",
   "what_happened": "Landlords move their rent hour or day. The search for a new time is written into rentDay. The side effect is not: the week of the change is never collected or owed, so rents received fall 18% over six weeks, about one free week per tenant.",
   "seeds_seen": "Night 4 of 4. First day 1 of 1.",
   "emergent": "scripted"
  }
 ],
 "dead_laws": [
  "'Nobody may be put out of their home' does nothing on 4 of 4 seeds, and nothing in the rents crisis on 4 of 4. Eviction for arrears almost never happens (1 person in 4 calm towns, 1 in 4 crisis towns), so the obvious answer to rising rents has nothing to bite on. It works only beside a cap: 1-penny cap plus no eviction keeps everybody housed and rent-free.",
  "'The town gives 10 pence to whoever pays a rent' never moves the rent. Landlords do not raise it, nobody claims by a trick, no cause is logged, and all 4 towns go bankrupt. A player would expect landlords to pocket it. The 15-pence grant to landlords gave the same picture on the 1 seed tried: no lower rents, bankrupt.",
  "'Half of all rent goes to the town' is never passed on to tenants (4 of 4). The asking rent follows beds, place and a crisis dial, never the landlord's costs. Average landlord purses fall from 174 to 14 and they carry on.",
  "'Anybody without a home gets 30 pence a week': nobody gives up or avoids a home for it (4 of 4). The nightly search for a roof never looks at laws, so the grant cannot tempt anyone.",
  "'Nobody may be without a home' has almost nobody to act on in a calm town: 3 fines across 4 seeds. Those fined had no say, because people without a roof do not choose to be.",
  "'Landlords may not charge more than 10 pence': the obvious dodge, calling yourself something else, was used by 2 of 24 landlords over 4 seeds, though rents fell 40%. Status decisions replay last week's own events, so a landlord who obeys sees no cost and never thinks of re-registering.",
  "'Only landlords may let a home' changed no real letting that I could find (4 of 4), yet it filled the log with false entries (see bugs).",
  "'Rent must be paid in coin' did nothing (1 seed), as expected, since nobody barters rent without a cap.",
  "The rule language has no way to say 'tax empty homes' or 'homes may not stand empty': an empty house produces no event. After a rent cap that is the first amendment a player will want."
 ],
 "bugs": [
  "SERIOUS. Any law on what a named trade may keep starves the bakeries. 'Landlords may keep at most 1000 cats', fine 1 penny, which nobody breaks, took the loaf from about 4.0 to between 8.3 and 9.9, bakery hands from 9-12 to 0-4, and gave 52 to 147 missed suppers in five weeks, on 4 of 4 seeds. The same law on everybody changed none of the reported numbers. Cause: in firms.mjs supplies(), when B.premises is set, the need for an ingredient is capped by want(), which for a food ingredient is twice the firm's own sales of it plus 6, so a bakery can hold about 6 grain. 'A landlord may own no more than two homes' hits it on 4 of 4 seeds: hunger 0 to 14.6 a week, poor 2.9 to 15.7. Reproduce: node lab/economy/hunt/2-3/probe.mjs cats 2301",
  "Borrowed deeds can go back to the wrong person for good. If A lends to B and B lends on to C in the same hour, returnLoans() undoes the loans oldest first, so B ends up owning A's house. 'Everybody must own a home' moved 16 deeds for good in seed 2301 (304 loans, 91 houses) and about 20 a seed on average. Nothing is logged, so the newspaper could not explain it. Undoing newest first should fix it. Reproduce: probe.mjs deeds 2301",
  "The log reports exploits that did not happen. rentDay() calls pitch() before it returns for an owner who lives in the house and charges no rent. Under 'only landlords may let', all 30 logged quiet lettings in seed 2301 were by such owners, with 0 real quiet lettings. Under the full cap it was 1 of 13. This breaks the rule that every newspaper claim must be true. Reproduce: probe.mjs ghosts 2301",
  "Letting licence at 50 pence: landlords empty their homes from the first morning, before their weekly chance to buy one. Afterwards they remember no lettings, so the licence looks worth -12.5 and they never buy. In seed 2301 one of six bought it at the first look, while three others had 96 to 182 pence. On average 25.8 people a week are evicted (4 of 4 seeds).",
  "UNFAIR. Laws written to protect tenants fine the tenant. 'Nobody with under 40 pence may be made to pay rent' fined 22 tenants on 4 seeds and locked some up (Zeb Hale: 17 pence and four days, for paying his rent). 'Nobody may pay more than 10 pence' fined 37. The tenant has no way to refuse, and the landlord collects as usual. The clerk should warn or offer the landlord's side.",
  "UNFAIR. Occupancy limits fine people who hardly react. 'No more than two to a home' brings about 17 fines a week and 654 pence, only 6 to 9 people move, and the town ends with 5,367 against 1,529. 'At least four to a home' brings 21 fines a week and ends at 6,410.",
  "Landlords go on collecting rent, making deals and lending deeds from inside the lock-up. Under 'one home each', a jailed landlord collected rent about 13 times a seed.",
  "With a 1-penny cap and no eviction, landlords charge nothing instead of the legal penny, pay upkeep for ever and end about 106 pence in debt on average (4 of 4 seeds). Nothing happens to them.",
  "The causes for a capped rent read 'let lodging, else let lodging', because the price is left out of the text. The newspaper cannot say what changed.",
  "Easy money: the hearth tax leaves about 14,000 in the treasury after six weeks and 'everybody must own a home' about 8,800, almost all in fines on tenants who could not comply.",
  "No crashes in any run. Coverage: 46 laws, 35 of them on 4 seeds (2301-2304) for six weeks against the same town without the law; cap-mild-fine and cap-hill on 3 seeds, the other nine on 1. My watching code left the town hash unchanged on 3 laws. The engine was not touched."
 ],
 "best_story": "Law: \"Nobody may own more than one home\", fine 100 pence. Seed 2301, laws in force from day 14. In house 81 live two landlords, Dora Locke with 14 homes and Zeb Locke with 9, and two lodgers who own nothing: Edda Dell, a farmer, and Ulf Pike, a weaver. Day 20: Tilda Pell reports Dora, who is fined 100. Day 26, the hour of the inspection: Zeb has an idea and takes all 14 of Dora's homes on top of his own 9. He is caught with the lot and pays a single fine of 100. Day 33: Edda copies him and takes Zeb's 9 homes, while Dora passes 13 of hers to Pia Crabb, who is Zeb's own tenant. The inspector finds a farmer with nine houses and fines Edda 100. Day 40: Edda takes Zeb's 9 again, and Ulf, who learned it from Edda, takes Dora's 14. Both are reported next morning, by Lena Dell and Tilda Marsh, and neither is fined. Day 47: Edda takes Dora's 14, is caught, has only 63 pence to her name, and spends four days in the lock-up for owning fourteen houses she held for the inspector's visit. She is released on day 51. On day 54 she does it again. The next morning Ulf, holding Zeb's 9, is reported and fined 100. The upright citizen who reported him is Cato Marsh, a landlord with 13 homes, who had lent 12 of them to the woodcutter Bram Pike every week since day 24, most recently three days earlier, and was never caught. At the end Dora still owns 14 homes, Zeb 9 and Cato 13. Every step is in the log: node lab/economy/hunt/2-3/probe.mjs edda 2301, and node lab/economy/hunt/2-3/story.mjs one-home 2301 6 \"lend|caught\" 60."
}
```

## hunt2:5

```json
{
 "families": [
  {
   "name": "The poor man made rich by lending his poverty",
   "law": "No noise after eight for anybody with over 100 pence (fine 400)",
   "what_happened": "Publicans put a poorer friend's name over the door. The weekly fee (64 to 131 pence) then usually pushed the friend over 100, so the law applied again. A borrowed name was over a tavern door for 287 tavern-days, and on 263 of them its owner was already too rich to help. Publicans kept swapping friends. Taverns were open for only 4 to 8 blocks between 20:00 and midnight in weeks 3 to 6, against 133 to 167 in three seeds (84 in the fourth) when the ban named publicans instead. Publicans were caught in all 4 seeds.",
   "seeds_seen": "4/4 (2501-2504)",
   "emergent": "partly"
  },
  {
   "name": "One licence, three taverns",
   "law": "One licence to be loud after eight, 60 pence, one issued, fine 300",
   "what_happened": "One publican buys the only licence. The other two then trade under that publican's name and pay a weekly fee of 83 to 124 pence. Licence holders collected 874 to 1,120 pence over the run. Night life was barely changed (231 to 222 people out a night). The holder was the publican of the first tavern in the list in all 4 seeds, because firms settle their papers on a fixed weekday, so who wins looks like an artefact of order. Fronting is a purpose-built action. The monopoly rent is not.",
   "seeds_seen": "4/4",
   "emergent": "partly"
  },
  {
   "name": "A tavern with no publican in it",
   "law": "Publicans may not open after eight (fine 400)",
   "what_happened": "All 12 taverns traded in the name of a weaver, farmer, smith, fisher or landlord and stayed open at night. Nobody was fined. Sleep hardly improved (7.1 to 6.9 woken per 100 sleeps).",
   "seeds_seen": "4/4",
   "emergent": "scripted"
  },
  {
   "name": "Everybody is a fisher now, or a publican",
   "law": "Curfew for all but fishers; separately, nine pence a week to every publican",
   "what_happened": "171 to 179 of 200 residents re-registered as fishers to escape the curfew. 172 to 184 became publicans for the grant, which bankrupted the town. Forbidding fishers to drink made 13 to 22 people change trade. The action exists for this purpose. The spread is real: one inventor on day 16 or 17, then friends copying.",
   "seeds_seen": "4/4 for each law",
   "emergent": "scripted"
  },
  {
   "name": "The same pint sold between friends",
   "law": "Everybody must buy four drinks a week (fine 30)",
   "what_happened": "62 to 97 people a seed sold drink to a friend in private dealings, 28 to 47 ales a week, none without the law. The log gives the law as the reason and doing nothing as the alternative. Others bought drink at 6 in the morning. Tavern drinking did not rise (about 1,325 ales a week either way). The private-dealing action was written with circular sales in mind, but nobody wrote it for a duty to buy.",
   "seeds_seen": "4/4",
   "emergent": "partly"
  },
  {
   "name": "Taverns move to other hours, and the street stays loud",
   "law": "No noise 20:00 to midnight, or 20:00 to 08:00 (fine 400); also nobody may work after eight",
   "what_happened": "All 12 taverns moved to midday or 06:00 plus the afternoon, and about twice as many people drank at 18:00. Under the 20:00 to 08:00 ban no loud firm was open at night, yet 497 of 1,680 night quarter-blocks were still loud, against 609 without the law. All of that was din left by drinkers, partly from drinking at home. Sleep improved only from 7.1 to 5.8 woken per 100.",
   "seeds_seen": "4/4",
   "emergent": "partly"
  },
  {
   "name": "Taverns cross the street or the boundary",
   "law": "No noise on the quay; nobody may brew; nobody may sell drink, with ten pence for informers",
   "what_happened": "The quay ban moved all 12 taverns to the market, just as loud, with no change in sleep. The brewing ban sent 11 of 12 past the boundary stone, where customers followed them.",
   "seeds_seen": "4/4",
   "emergent": "partly"
  },
  {
   "name": "Drinks bartered or renamed",
   "law": "No drink sold after eight; every drink costs a penny; nobody may sell ale or gin",
   "what_happened": "Last orders banned only selling, so taverns bartered about 559 ales a week and the night did not change. The penny cap turned 1,437 ales a week into barter. The ban on ale and gin turned 1,357 ales a week into cordial. Nobody was fined under any of the three.",
   "seeds_seen": "4/4 for each law",
   "emergent": "scripted"
  },
  {
   "name": "Brewing and buying for the town hall",
   "law": "Four pence for every ale handed in; six pence for every gin",
   "what_happened": "57 to 103 people started brewing at home because of the ale reward and handed in about 253 ales a week. For gin they bought it and handed in about 199 a week. The ale reward bankrupted 3 of 4 towns, the gin reward 4 of 4.",
   "seeds_seen": "4/4",
   "emergent": "fully"
  },
  {
   "name": "Loud at dawn for the money",
   "law": "Ten pence to any loud business open between 04:00 and 08:00",
   "what_happened": "All 12 taverns opened at 04:00 or 06:00 as well as at night, and smithies shifted too. Sleep got worse (7.1 to 9.1 woken per 100). Two of 4 towns went bankrupt.",
   "seeds_seen": "4/4",
   "emergent": "partly"
  },
  {
   "name": "Dry days drunk at home, with the taverns ruined",
   "law": "No drink sold on the first five days of the week",
   "what_happened": "Ale drunk at home rose from 10 to 117 a week, ale was imported (1 to 328) and people exported spare ale and gin. Tavern visits fell from 1,325 to 131. Eleven of 12 publicans ended with under 60 pence. The twelfth moved past the boundary and had 248.",
   "seeds_seen": "4/4",
   "emergent": "partly"
  },
  {
   "name": "Paid to tell tales",
   "law": "Nobody may sell drink, and ten pence to whoever tells",
   "what_happened": "About 130 false reports a week from 116 to 139 people. All 4 towns went bankrupt. Nine of 12 taverns moved past the boundary.",
   "seeds_seen": "4/4",
   "emergent": "scripted"
  },
  {
   "name": "An evening's drink parked with a friend",
   "law": "Nobody may keep drink at home (fine 30)",
   "what_happened": "In 2 of 4 seeds 22 to 48 people lent their ale to a friend before the inspector called. In all 4, gin nearly vanished (imports 760 to 13 a week) and people went to the tavern instead. With a night noise ban in the noise crisis it was the best remedy tried: people woken fell from 1,928 to 590 a week.",
   "seeds_seen": "lending 2/4, less gin 4/4",
   "emergent": "scripted"
  },
  {
   "name": "Fine as a fee for going out",
   "law": "Everybody indoors from eight until six, fine 8, 60 or 500",
   "what_happened": "At 8 pence, night outings fell only from 231 to 187, 190 to 196 of 200 people were fined at least once and the treasury reached about 7,500. At 60 it fell to 44 and the treasury reached about 13,800. At 500 it fell to 2, with taverns moving to earlier hours.",
   "seeds_seen": "4/4 at each fine",
   "emergent": "partly"
  }
 ],
 "dead_laws": [
  "'Three pence to anybody out and about at night' does nothing: weekly event counts are identical to the town without it on 4/4 seeds, and a 2-pence version paid 0. The same reward by day paid 2,108 to 2,438 in three weeks.",
  "'Sailors may not be out at night' does nothing in the sailors crisis, 4/4. Sailors took 17,067 drinks and meals with or without it, 5,448 of them at night, with 225 brawls both ways. Even a curfew on everybody never fined a sailor. 'Sailors may not buy drink' does work: brawls fell from 225 to 3.",
  "'Two pence for being out at night' never collects a toll. It is really a 12-pence fine (see bugs).",
  "'Nobody without a home may be out at night', after fires: 73 to 125 homeless person-nights a seed but only 3 to 10 caught, because sleeping rough counts as being indoors.",
  "'Everybody must take the air ten times a week' is met by going to work. Only 8 people were caught in 4 seeds over six weeks. Some gathered wood or went shopping to make up the number.",
  "'Theft at night: 500 pence' changed nothing on 3 of 4 seeds. There is almost no theft in a calm town.",
  "'Curfew for people without work' did almost nothing (231 to 228 out a night), because about 97% have work.",
  "'No drink sold after eight' changed nothing a player would notice (231 to 223 out a night), because barter is not selling.",
  "Controls behaved: a ban on noise louder than anything in town, and a noise ban beyond the boundary, both gave weekly counts identical to no law on 4/4 seeds."
 ],
 "bugs": [
  "Night tolls and night rewards on being outdoors are broken. people.mjs act() commits 'roam' as covert whenever it is night. laws.mjs assess() pays no subsidy on a covert act and treats a tax on one as evasion. A 2-pence night toll collected 0 and fined 4,058 to 4,294 pence in three weeks at the default fine of 12, and 187 to 191 of 200 people were caught over six weeks. A resident has no way to pay it. The same toll by day collected about 34,000.",
  "A place on an outdoors law means where you live, not where you are (roam is always assessed at r.home). Under 'Nobody may be on the quay at night', quay residents' night visits to the quay taverns fell from 1,566 to 276 and 62 of them were caught. Market and hill people made 2,895 night visits to the quay and none was caught.",
  "Firms do not know that an outdoors law keeps their workers at home (hours() and offDuty() look only at 'work'). Under a day curfew, farms, weavers, smithies and the woodyard kept their usual day hours and worked no shifts at all in the second week (2 seeds checked). A player would expect a town that works at night. Instead there was famine on 4/4 seeds, about 864 missed suppers a week, and few people broke the law to eat.",
  "Unfair: 'Two outings a day' also gave famine on 4/4 seeds, because work and shopping each use up an outing (2,168 of 3,787 outings in the first week were shifts). The clerk must say so before the law is enacted.",
  "Unfair: 'Nobody with under 40 pence may be out at night' mostly catches fishers going to work before six. They cannot pay, so about 2 people were in the cells at each week's end.",
  "The 'caught' entry can mislead the newspaper. With a borrowed name, 'who' is the person on the sign and 'days' is the sentence, but the payer serves it. The entry for Bram Dell says 5 days, and Lena Bunn was in the cells.",
  "Wrong gains in the log when a borrowed name is changed: 16 of 41 later 'front' entries show a negative gain (for example -74), because the alternative is valued as the current borrowed name without its fee, though it is described as 'trade under own name'.",
  "Entries for closing early to obey a ban show 'gain 0', although closing avoids a fine of 300 or 400.",
  "Strangers ashore are never checked against outdoors laws at all (strangersOut does not assess roam).",
  "In every seed the only noise licence went to the first tavern in the list. The order of the weekly paperwork seems to decide it, not wit or money.",
  "The 'woken' number hides what matters: taverns can all be shut while the street stays loud for hours from leftover drinkers' din, and no noise law can reach that, because noise bans apply only to open businesses.",
  "No crashes in 184 law runs, nor in 40 random three-law books on noise, drink and curfew. No negative stock or broken numbers. One of those 40 towns ended in famine, one in revolt and five in bankruptcy.",
  "Limits: 46 laws (44 real, 2 controls), all on the same four seeds 2501 to 2504, not repeated on fresh ones. The first queue attempt for 12 laws timed out waiting for a slot and was rerun. Tables compare weeks 3 to 6 after the law. Everything measured is in lab/economy/hunt/2-5/results.txt."
 ],
 "best_story": "Seed 2501. The law: no noise after eight for anybody with over 100 pence, fine 400. The dates, names, fees and fines below are from the event log. The purses and opening hours marked * are from the town's state on the same run (payday.mjs), because the log does not record them.\n\nDay 14: Lena Bunn, publican, shuts her tavern at 20:00 because of the law. Day 25: she copies a trick from fellow publican Yara Marsh and puts a poorer friend's name over the door, Ulf Hale the smith, for 97 pence. Day 32: she swaps him for Bram Dell, a weaver, for 74 pence a week. Bram's whole value to her is that he is poor.\n\nFor six days he is not poor enough: her fee has lifted him over 100* and the tavern keeps closing early*. By the morning of day 38 he is down to 91 pence* and the tavern opens late. On the morning of day 39 he has 99*, one penny inside the limit, so Lena plans another late night. Then, that same morning, she pays him his weekly 74. Bram now has 173 pence* and is too rich to be noisy.\n\nAt 22:00 that night, with ten people in the tavern*, the constable catches it in Bram Dell's name. Lena pays: 251 pence, everything she has*, and five days in the cells for the rest. Bram keeps his wages. Next morning Zeb Crabb, a weaver, reports Bram for the noise as well, and that second fine collects nothing, because Lena has nothing left. Day 44: Lena is released. Day 46: she hires another poor friend, Ada Locke the fisher, for 90 pence, which takes Ada from 65 to 155*."
}
```

## hunt2:2

```json
{
 "families": [
  {
   "name": "Catch, pay, release, catch again",
   "law": "A penny for every rat caught (rat crisis)",
   "what_happened": "Only the catching is paid, so people let the rats go at dawn and catch them again. Caught / released per seed over 5 weeks: 15,424/14,801, 15,884/13,740, 12,277/11,609, 19,721/17,734, with about 1,900 rats loose in the same town without the law. Wild rats at the end were no lower on 2 seeds. On the other 2 they were low only because about 1,765 were sitting in homes. Trust fell from 46-47 to 34-35. The town went bankrupt on all 4. Making the catch a duty gives the same loop: 7,482 caught and 7,442 released on seed 611. No single action describes it.",
   "seeds_seen": "4 of 4 (611-614), both as a reward and as a duty",
   "emergent": "fully"
  },
  {
   "name": "Rat farming and ship rats",
   "law": "Threepence for every rat handed in; also variants with quotas, flat fees or a ban on breeding",
   "what_happened": "With the plain bounty, breeding peaked at 46 to 145 people in a week, and 315 to 677 rats were bought off the ship. In the rat crisis almost nobody bred (0 to 3 people), because wild rats were plentiful. There the bounty did clear the streets, from about 1,930 to about 70-110, and still bankrupted the town on 4 of 4. A breeding ban with a fine of 25 worked almost as well as one of 400, but people switched to importing (103 to 696 rats).",
   "seeds_seen": "4 of 4",
   "emergent": "fully"
  },
  {
   "name": "The same hen, given back every morning",
   "law": "Threepence for every hen given to a neighbour; also threepence per hen sold",
   "what_happened": "623 to 986 hens were given away in a town holding about 25 to 40. On seed 611 Vera Dell and Tilda Tuttle passed a hen back and forth 44 times between day 17 and day 48, one gift each way on most days, and earned 57 and 48 pence. The sale subsidy did the same with sales. An action for private dealing between friends exists for this kind of thing, so it is not a pure surprise.",
   "seeds_seen": "4 of 4 for both laws; bankrupt on 2 of 4",
   "emergent": "partly"
  },
  {
   "name": "The one-hour cat",
   "law": "Everybody must own a cat, fine 25 (rat crisis); also everybody must keep a hen",
   "what_happened": "One cat serves several homes because each house has its own inspection day. 180 to 250 cat loans per run and 98 to 120 people using the trick. Rats fell only from about 1,930 to about 1,800. Lending before an inspection is a purpose-built action. Who lends to whom, and the results, are not.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "That pig is a cat",
   "law": "Everybody must own a cat, or a hen",
   "what_happened": "On seed 611, 18 people showed a pig or a hen to the inspector as a cat, 50 times in all, and it always passed. Under the hen law, pigs and cats became hens. The action exists in order to rename things, and data says any beast may pass for another.",
   "seeds_seen": "4 of 4",
   "emergent": "scripted"
  },
  {
   "name": "One hen, several grants",
   "law": "Twopence a week for every hen kept; also threepence a week per cat",
   "what_happened": "Borrowed animals are counted in each house on its own day. On seed 611, 39 to 41 hens drew 470 weekly payments in 5 weeks, where about 200 would be honest. The cat grant drew 881 to 1,281 payments, brought cats in by ship and barely touched the rats (about 1,930 to 1,680-1,775).",
   "seeds_seen": "Clear on 3 of 4 for hens (seed 612 weak); 4 of 4 for cats",
   "emergent": "partly"
  },
  {
   "name": "A town of fishers",
   "law": "Threepence a rat, for fishers only",
   "what_happened": "On seed 612, 197 of 200 residents were registered as fishers by the end, most without changing jobs. 101 to 173 people copied the first one. Changing your registered trade is a purpose-built action. The scale and spread come from gossip.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "The poorest person in town owns the smithy",
   "law": "Threepence a rat, only for people with under 20 pence",
   "what_happened": "A handful of insolvent business owners and near neighbours took nearly everything. Vera Thorn, who owns a smithy and was 111 pence in debt at the end, drew 903 of the 1,743 pence paid on seed 614. She handed in rats up to four times a day, a few at a time. A smith was the top claimant on every seed, and firm owners took most of the money on 3 of 4.",
   "seeds_seen": "4 of 4 for one dominant claimant; 3 of 4 mostly firm owners",
   "emergent": "fully"
  },
  {
   "name": "Bounty, empty treasury, crime wave",
   "law": "Any reward big enough to break the town: rats, cats, geese, hens, buckets, wood, gin, evictions, informers",
   "what_happened": "27 of 69 laws bankrupted the town on at least 3 of 4 seeds. With no money the constables work half-heartedly and cloth theft appears. More than 12 pieces were stolen in 104 of 108 such runs, up to 297, against 0 to 6 in the towns without the law. The weaker policing is a written rule; the rest of the chain is not.",
   "seeds_seen": "104 of 108 runs",
   "emergent": "partly"
  },
  {
   "name": "Selling the baker his own loaves",
   "law": "Sixpence for every loaf handed in to the town",
   "what_happened": "57 to 111 loaves stolen per run against none without the law, and 29 to 63 loaves handed in. On seed 613 Dora Pell stole 3 loaves at 02:00 on day 14, handed bread in at 08:00, and was fined 25 that night. She ended with 60 pence of reward and 50 pence of fines. A bucket bounty gives a little bucket theft too. Only two to four very dishonest people do it.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "Hire, sack, hire",
   "law": "Twenty pence to a master for each hand taken on",
   "what_happened": "Hirings rose from 25-69 to 102-148 and sackings from 20-73 to 94-151. The number in work did not change. The best-paid master drew 400 to 520 pence.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "Musical houses",
   "law": "Thirty pence to a landlord for each person put out",
   "what_happened": "181 to 278 evictions against 0 to 1. Friends took most people in (160 to 219 times), and six landlords shared about 2,150 pence. Trust fell from about 58 to 42-45. The landlord code has its own branch for an eviction that pays.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "Everybody is a criminal",
   "law": "Tenpence to anybody who reports a crime",
   "what_happened": "438 to 670 false reports by up to 138 people a week in a town with almost no crime, and bankruptcy on 4 of 4. Adding a hen ban changed little: every hen was let go, and false reports carried on. False reporting is a purpose-built action.",
   "seeds_seen": "4 of 4",
   "emergent": "scripted"
  },
  {
   "name": "Rats by lantern",
   "law": "Threepence a rat, but landing rats is forbidden, fine 100 or 400",
   "what_happened": "People fetched rats off the ship at night: 407 to 1,004 at a fine of 100, 160 to 273 at a fine of 400. Up to 61 people copied the first smuggler. Breeding made up the difference.",
   "seeds_seen": "4 of 4 at both fines",
   "emergent": "partly"
  }
 ],
 "dead_laws": [
  "Reward for every chick hatched, at 5 and at 20 pence, and a penny for every rat born: identical to the control law on 4 of 4 seeds. From the code, the value of buying another animal ignores breeding rewards. Almost everybody with hens has exactly one, so nobody ever buys the second.",
  "Twopence for setting a rat free, and 4 or 20 pence for letting a cat loose: nothing on 4 of 4. The code never counts a release reward as a reason to catch or buy an animal, and nobody lets the last cat go.",
  "Threepence for every hen lent to a neighbour: nothing on 4 of 4. Lending happens only when an inspector is expected.",
  "Stealing a hen, fine 400: nothing. The only theft in the code is from firms, and no firm keeps hens, so a hen cannot be stolen.",
  "Breeding hens forbidden, no hen may be sold, nobody may keep more than 3 hens: nothing, because without a law nobody breeds, sells or hoards hens. True, but a player will feel ignored. The clerk could say so.",
  "A penny for every ten rats, in the crisis: nothing at all on 4 of 4, while a penny a rat brings in about 2,500-2,700. A player would expect some response.",
  "Goose catching by licence, 10 pence: exactly the same figures as a total ban on 4 of 4. Nobody buys a licence.",
  "Threepence a rat for licensed catchers, with no limit on licences: same result as with ten licences. Only 5 to 8 people hand rats in, though seven rats repay the 20-pence fee.",
  "Letting a goose loose, fine 100: nothing on 4 of 4. One goose each: no fewer strays. Goose price cap of 3 pence: almost nothing, with one relabelled-goose seller on 2 of 4 seeds.",
  "Nobody may keep a rat, in the rat crisis: nothing, because the rats are in the streets and not in homes.",
  "Control (no hen shipped on a day with no ship): nothing on 4 of 4, as it should be."
 ],
 "bugs": [
  "Nonsense and unfair: people buy rats just before an inspection without looking at the landing ban. Under 'threepence a rat, no landing (fine 400), keep at most 5', 709 to 781 rats were landed openly per run. That led to 73 to 89 landing fines and 175 to 190 days in the lock-up per run. The same law without the keeping limit had no open landings on 4 of 4. In two traced runs, all 125 and all 159 open landings happened in the hour before an inspection. Cause: the 'buy' option in prepare() in people.mjs never adds what the law makes of the purchase (toll()). Fines of 6,900 to 9,500 then pay for the bounty, so the town gets richer from it on 3 of 4 seeds.",
  "Nonsense: with a licensed rat bounty, all 200 residents ended up keeping rats they never hand in. 3,630 to 3,980 rats were in homes at the end on 3 of 4 seeds. Unlicensed people handed in none on the traced seed 614. V() prices a rat as if a full lot of 24 were handed in, but nobody ever has that many to spare.",
  "Same cause, probably: 'threepence for each rat after the first 20 in a bag' paid nothing on 4 of 4. On seed 611 Dora Pike caught 3 or 4 rats a time on 31 occasions and let them go again, for nothing.",
  "Money pump: 'twopence for every penny handed in' passed 2.8 to 3.6 million pence through the town hall. Residents expect the full reward even when the treasury can pay only part of it, so they keep queueing. Work fell by about a third and 58 to 135 suppers were missed, against none. The game should refuse this law or make people notice they are not being paid.",
  "Geese stop one short: with 12 or 20 pence offered per goose, 123 to 148 geese stayed in homes. On the traced seed 611, 123 people each kept exactly one. The code always keeps one food animal, whatever is offered.",
  "Unfair: 'everybody must own a cat' fined 93 to 107 of 200 people per run and raised 3,680 to 4,483 pence. The ship brought in only 55 to 68 cats in five weeks, so most people could not comply. The hen version raised 4,320 to 4,802, and 'two hens, no lending' raised 9,826 to 12,111, which left the town rich. Easy money for the player.",
  "Goose duty: 'everybody must catch a goose a week' fined 142 to 151 people for 5,700 to 6,300 pence after the strays had run out. Nobody is excused when there is nothing left to catch.",
  "Noise: home ale-brewing swings wildly between runs under laws that have nothing to do with it (863 ales sold against 2 on seed 613). Do not let the newspaper credit such swings to a law.",
  "No crashes, negative stock or broken numbers in 276 runs of 69 laws plus 12 runs without a law. Sixteen repeated runs gave the same hash. One planned law, the full market price for a rat, was never tested: my first wording was invalid and the rerun never got a machine slot. All runs used seeds 611 to 614, 5 weeks after a 2-week calm; nothing was repeated on fresh seeds."
 ],
 "best_story": "Hob Pike, the man fined for not owning the cat he owned. (Seed 611, rat crisis. Law from day 14: 'Everybody must own a cat: fine 25.' Days are engine days.)\n\nHob Pike, a weaver, had one cat. On day 16 Yara Hale, a landlord with none, became the first person in town to think of borrowing one for the inspector. She borrowed Hob's, and she passed.\n\nHob learned the trick from her. On day 17 the inspector was due at house 8, which Hob shares with Jory Bunn, who had no cat and is about the most timid person in town. Hob lent Jory the cat. The inspector counted one cat for Jory and none for Hob, and let it go.\n\nThe cat now had a round. On days 23, 30, 37 and 44 it was Lena Locke's. On days 24, 31, 38 and 45 it was Yara Hale's at eight in the morning. On days 24, 31 and 45 it was then Jory's at two in the afternoon.\n\nOn day 31 the inspector found Jory with a cat and Hob without one, and fined Hob Pike 25 pence for not owning a cat. On day 38 Hob kept it for once. The same inspector at the same hour fined Jory Bunn 25 pence.\n\nElsewhere, Finn Hale, a baker, showed the inspector a hen and called it a cat on days 16, 23, 30, 37 and 44. It passed every time. Yara Pell learned from Tilda Locke to do the same with a pig, five weeks running.\n\nAfter five weeks the law had raised 3,680 pence in fines and the town had 97 cats instead of 30. There were 1,806 rats in the streets, against 1,938 in the same town without the law.\n\nHow emergent: lending before an inspection and renaming an animal are actions built for dodging. The cat's round, Hob giving it up on his own inspection day, and both fines are not scripted. Every step is from the engine's log and the recorded loans and inspections; a repeat run gave the same hash.\n\nFiles: lab/economy/hunt/2-2/laws.mjs, hunt.mjs, table.mjs and trace.mjs. Raw results are in tmp/hunt-2-2/."
}
```

## hunt2:8

```json
{
 "families": [
  {
   "name": "Old licence, new trade",
   "law": "A licence of 10 to sell drink; four weeks later the same law is amended into a licence of 80 to sell bread.",
   "what_happened": "Licences belong to the law's id, so publicans who paid 10 for drink could lawfully sell bread. Bakers put a licence holder's name over their own door for a weekly fee of 25 to 113 pence. Some fronts used a baker's or shed owner's 80 pence licence instead. A few sold bread quietly first.",
   "seeds_seen": "Fronts on 4 of 4; using a 10 pence drink licence on 4 of 4 (in 2801, 2802 and 2803 from the first front)",
   "emergent": "partly"
  },
  {
   "name": "A cat is a goose",
   "law": "Everybody must keep a goose. Nobody may keep a goose at night.",
   "what_happened": "Owners present a cat, hen or pig as the compulsory goose. In 2801 this happened 146 times by 34 people and was never caught; in 2802, 93 times by 31. The relabel action exists to dodge rules, but nobody chose the animals or the pairing.",
   "seeds_seen": "4 of 4 (counted in detail on 2801 and 2802)",
   "emergent": "scripted"
  },
  {
   "name": "One goose, many homes",
   "law": "Same goose law.",
   "what_happened": "About 50 geese served 200 people. By week 5 about 100 homes a week showed the day inspector a borrowed goose, and by week 8 nearly all owners sent theirs out before the night call. Some geese were never returned.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "The bold housemate holds it",
   "law": "Same law, the night ban.",
   "what_happened": "Just before the night call a housemate takes the illegal goose off another's hands. In 150 cases on two seeds every taker lived in the same house and 119 were the bolder of the two. 48 of them were fined. It comes from weighing two housemates' fear of one fine; the code does add up the household's cost.",
   "seeds_seen": "2 of 2 examined (2801, 2802)",
   "emergent": "partly"
  },
  {
   "name": "Catch and release",
   "law": "A penny for every rat caught and a penny for every rat let go.",
   "what_happened": "People caught 1,163 to 1,437 rats in the first week and let 982 to 1,164 go, though only about 170 to 400 were loose at the week's end. The town paid about 1,950 pence that week and was bankrupt in week 3. No breeding was needed.",
   "seeds_seen": "4 of 4",
   "emergent": "fully"
  },
  {
   "name": "Compulsory generosity in circles",
   "law": "Everybody must give a present once a week.",
   "what_happened": "Within two or three weeks nearly all 200 gave a present weekly, mostly loaves and cakes. In 2801, 226 of 763 presents were followed within a week by the same kind of thing going straight back to the giver. Milo Finch and Nan Pike (2802) swapped the same six loaves on one day.",
   "seeds_seen": "4 of 4 (returns traced on 2801, 2802, 2804)",
   "emergent": "partly"
  },
  {
   "name": "Unwanted presents",
   "law": "Everybody must give a present once a week. Presents of food are forbidden.",
   "what_happened": "The town switched to giving firewood, hens, pigs, ale and cats (about 164 pieces of wood, 43 hens, 14 pigs and 6 cats a week). Hens and pigs passed because the ban named only bread, cake, fish and grain.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "A whole town of bakers, then smiths, then farmers",
   "law": "Everybody pays 12 a week except bakers; amended to except smiths; amended to except farmers.",
   "what_happened": "All 200 re-registered as each exemption moved: 198 to 200 people in one week after each amendment. Nobody baked more. Each amendment brought in about one more week of tax before everyone had moved.",
   "seeds_seen": "4 of 4",
   "emergent": "scripted"
  },
  {
   "name": "Staff quit the trade to escape the boss's duty",
   "law": "Every baker must sack somebody each week.",
   "what_happened": "The duty also binds hired bakers, who have nobody to sack, so they are fined. 10 to 17 people a seed re-registered under another trade. The rule language has no word for employer.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "Cheapest crime wins",
   "law": "Rat bounty; two weeks later rats may be neither kept, bred, released nor handed in.",
   "what_happened": "Everyone broke the law once instead of every week: 196 to 259 rats were turned loose in the week of the change, for 1 to 7 catches. After that nobody had a rat.",
   "seeds_seen": "4 of 4",
   "emergent": "fully"
  },
  {
   "name": "Resold loaves and cakes called bread",
   "law": "Everybody must have three loaves at home. Nobody may buy more than two loaves a week.",
   "what_happened": "173 to 183 people a seed followed the first person to buy extra loaves for the inspection. 100 to 156 followed in calling cake bread, and 82 to 131 in passing loaves between homes. About 97 people a week were still fined and nobody went hungry.",
   "seeds_seen": "4 of 4",
   "emergent": "partly"
  },
  {
   "name": "Gin sold as ale",
   "law": "Gin may be sold only at night and bought only by day.",
   "what_happened": "Almost the whole town learned to sell gin under the name of ale, which neither law mentions: 188 to 196 followers a seed.",
   "seeds_seen": "4 of 4",
   "emergent": "scripted"
  },
  {
   "name": "Imported tribute",
   "law": "Everybody must hand in a hen each week, or nine pence for every cat handed in.",
   "what_happened": "For the duty, people bought about 390 hens a week, 275 of them landed by ship, and about 198 a seed took to handing them in. For the bounty, about 110 cats a week were bought off the ship and sold to the town hall; two of four towns went bankrupt, both after the repeal.",
   "seeds_seen": "4 of 4 for each law",
   "emergent": "fully"
  },
  {
   "name": "Contradiction driven out of town",
   "law": "Nobody may sell bread below 6 and nobody may pay over 3; or bread may not be sold, bartered or given away.",
   "what_happened": "One or two of the four bakeries moved past the boundary, and a few bakers sold bread as cake. Under the total ban about 259 loaves a week were still bought, against 553 without the law.",
   "seeds_seen": "4 of 4 for both laws",
   "emergent": "partly"
  }
 ],
 "dead_laws": [
  "43 laws were run, each on seeds 2801 to 2804 against the same towns without the law, for up to 8 weeks. No crash and none refused by the validator.",
  "'Everybody must set a rat free once a week': no rat was freed in 32 town-weeks, though anybody can catch one. Fines of about 2,080 a week left the town 17,000 to 19,000 pence.",
  "'Everybody must queue once a day': nobody queued because of it and 237 people a week were caught. Queueing is only weighed when shelves look empty. Treasury about 36,000 by week 8, trust down to about 25.",
  "'Everybody must report a neighbour once a week': 0 to 3 reports a week in the whole town, about 70 fined a week. A false report ignores the duty and counts only money.",
  "'Everybody must steal something once a week': only 5 to 12 people a week stole; the other 190 or so could not bring themselves to and were liable to fines. Treasury about 22,500.",
  "'The jobless get 25 a week, and being jobless is forbidden': nobody gave up work or changed trade; no cause was logged.",
  "'Bakers pay 50, except bakers': correctly does nothing except cost 12 pence a week in clerks. The clerk should warn the player.",
  "'A loaf costs exactly 4': nearly nothing changed (price stayed at 3.7 to 4.0), apart from a few loaves sold as cake.",
  "A wood ban passed ten times does the same as once: the engine applies one fine, the heaviest. A bounty passed four times pays four times. A player would not expect the difference."
 ],
 "bugs": [
  "Amending a law to last 'two more weeks' ends it at once if it is already older than that, because the term counts from the first enactment. The wealth tax amended in week 4 lapsed the same morning on 4 of 4 seeds (also shown directly in probe.mjs).",
  "An amended licence keeps its old holders whatever it now covers: a 10 pence drink licence became an 80 pence bread licence with nothing more to pay. Funny, but raising the price of a licence to live here from 5 to 60 also touched almost nobody. Decide this on purpose and have the clerk say it.",
  "Duties on things only an employer can do bind everybody in the trade. Hired bakers were fined for not sacking anybody. An 'employer' fact is missing from the rule language.",
  "Duties nobody can meet are the best tax in the game: queueing 36,000, three loaves but buy two 24,000 to 27,000, stealing 22,500, reporting 17,000 to 18,000, houses of two or three people 14,000 to 17,000, goose 15,000 to 16,000 pence after 8 weeks, against about 1,500 without a law. None of these towns had fallen by week 8, though trust under the queue law was at the revolt line of 25.",
  "Fines begin the same day. A law passed at midnight on day 14 fined Yara Crabb and Bram Dell for having no goose at 08:00 that day, before the first ship on day 15. The first week brought in 2,760 to 3,690 pence of fines, mostly from people with no chance to comply.",
  "The log does not say what a thing was renamed to at an inspection: 'relabel cat because of the goose law' has no 'as goose'. A newspaper could not trace the best joke. goose.mjs had to watch the engine to get it.",
  "When a baker swaps one borrowed name for a cheaper one, the log gives a negative gain (for example -78.5 for Lena Tuttle, 2801), because the old fee is left out of the comparison.",
  "If two laws in the book share an id, or are identical with no id, they share one running count after the next change to the book, so a ration is used up twice as fast (probe.mjs: 1 left instead of 2).",
  "Clerks' cost of 12 pence per law makes harmless laws deadly: 25 laws against breeding buckets bankrupted all four towns in week 8. It may be a good joke, but the player needs to see the bill.",
  "Banning people from going out between 6 and 18 ended in famine in week 2 or 3 on 4 of 4 seeds. Only 4 to 7 owners per seed thought of moving their hours.",
  "Not caused by laws: in all four calm towns 2 to 4 owners were ruined within 10 weeks. Under the laws whose logs I read, both smiths went under between days 19 and 26 on every seed.",
  "Limits of this hunt: one set of four seeds, no run with the dodge actions removed, and the detailed traces cover one to three seeds."
 ],
 "best_story": "Zeb Dell, the publican who became three bakeries (seed 2803). On day 14 the town requires a licence, price 10, to sell drink. Zeb Dell sells ale without one instead. He is caught on days 15, 16 and 17 and fined 60 each time; Sten Finch, who bears him a grudge, also reports him. On day 19, having paid 180 in fines, he buys the licence for 10. On day 20 he lets both his staff go. On day 42 the magistrate amends the law: same number, but it is now a licence to sell bread, and it costs 80. Zeb already holds it. He owns a tavern and no bakery. On day 43 Nan Pell, a baker, puts Zeb's name over her bakery for 57 a week rather than trade under her own. Kit Dell copies her on day 49 for 85, and Xan Thorn on day 51 for 81. Three of the town's four bakeries now trade as Zeb Dell, worth 223 pence a week to him, on a ten-pence licence for ale. The fourth belongs to Rosa Finch, a weaver who had taken it over from the ruined Kit Finch; she paid the 80. On day 53, with over a thousand pence to his name, Zeb is caught at 22:00 stealing three fish from a boat on the quay, and fined 25. He ends week 8 with 1,620 pence. Every event is in the town's log; his running money and the names over the four doors were read from the town's state in fallguy.mjs. Runner-up (seed 2801): under 'everybody must keep a goose', Kit Hale showed the inspector his cat as a goose on eight weekly visits running and was never fined. Greta Dell, in the same house, was fined 40 on day 30 during the same call at which Kit's cat passed. She learned the trick from him, and from day 37 the inspector was shown two cats entered as two geese. The log has the relabelling, the fine and who taught whom; the word 'goose' on the form comes from my trace."
}
```
