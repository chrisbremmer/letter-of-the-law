// An aim, or a thing to be done away with, where no act is named: "nobody goes hungry", "rent is illegal", "no more poor people". Read by the
// letter such a line punishes the hungry. The clerk offers laws that serve the aim instead, the one with the richest effect in the town first.
// Each is [cue, what he says, laws as shorthand >> what they leave out]. clerk.js asks here when the book holds no law to strike out.
import { doing } from './literal.js';
const NO = '(?:no(?: more)?|end(?: all)?|stop(?: all)?|abolish|ban|get rid of|scrap|outlaw|eliminate|eradicate|do away with|down with|an end to|the end of|goodbye(?: to)?|cancel|forbid|we (?:do not|don\'t) (?:want|need)(?: any)?)(?: the| all| any)*';
const GONE = '(?:(?:is|are|shall be|will be|should be|must be)(?: now| hereby)? (?:illegal|banned|abolished|forbidden|cancell?ed|outlawed|over|not allowed|prohibited|a crime|gone))';
const NOBODY = '(?:nobody|no ?one|no (?:person|citizen|man|woman|child|family|one person))(?: in (?:the |this |our )?town)?(?: (?:may|must|shall|should|can|will|is to|is allowed to|has to|ever))*';
const TO = '(?: for (?:all|everyone|everybody|the town|ever))?(?: (?:any ?more|again|ever|now|ever again|in (?:this|the|our) town|here|please))*';
/** The aim by a noun: "no more X", "X is illegal". */
const noun = (x) => `(?:${NO} (?:${x})${TO}|(?:all |the )?(?:${x}) ${GONE}${TO})`;
const G = (cue, say, ...laws) => ({ cue: new RegExp(`^(?:please |from now on,? |let there be )?(?:${cue})$`, 'i'), say, laws });
const COUNT = 'I count who does it. It changes nothing else.';
export const GOALS = [
  G(`${noun('hunger|starvation|famine|hungry (?:people|children|kids|families)|starving (?:people|children|kids)')}|${NOBODY} (?:(?:goes?|be|is|are|gets?|stays?) )?(?:to bed )?(?:hungry|starv(?:e|es|ing)|unfed|without (?:food|a meal|dinner|supper))${TO}|every ?(?:one|body) (?:must|should|shall|has to|gets to|will|can) (?:eat|be fed|have enough (?:food|to eat))${TO}`,
    'Hunger does not read. I can put bread in front of it.',
      'require give food to=hungry >> It feeds whoever missed supper. It does not say who cooks.',
        'subsidise - food who=poor amt=3i/week >> Three meals a week for the poor. The town pays.',
    'subsidise buy bread amt=100% >> The town pays for the bread. The baker still has to bake it.'),
  G(`${noun('rents?|paying (?:the )?rent|rent payments?')}|(?:nobody|no ?one) (?:pays|(?:has|needs) to pay|should pay|must pay)(?: any)? rent${TO}|(?:you|people|tenants|we|everyone) (?:do not|don't|dont|need not|no longer) (?:have to |need to )?pay(?: any)? rent${TO}|rent[- ]free(?: houses| homes)?${TO}|houses? (?:is|are|should be|must be) free${TO}|free (?:houses|homes|housing|rent)${TO}`,
    'I can take the rent away, or the letting. They are two laws.',
      'cap rent house amt=0c >> They may live there for nothing. It does not say that a landlord must let them in.',
        'ban rent house >> Nobody lets a house. Whoever has none of his own has none.',
    'ban evict >> Nobody is put out for owing it. It is still owed.'),
  G(`${noun('poor people|the poor|poor (?:families|folk|person|persons)')}`,
    'I can make them richer, or I can make them leave. The words allow both.',
      'subsidise who=poor amt=10c/week >> The poor get money until they are not poor. The chest loses it.',
    'tax own coin amt=10% if=wealth>100 to=poor >> A tenth of every purse above a hundred shillings goes to the poor.',
      'ban live who=poor >> They go. It does not say where.'),
  G(`${noun('inequality')}|(?:every ?one|every ?body|all(?: people| men)?|people|we) (?:(?:must|should|shall|will|is|are|to) )*(?:be |are |is )?(?:treated )?(?:equal|the same|equally|equally rich)${TO}|equality(?: for all)?`, 'I cannot weigh people. I can weigh purses.',
    'tax own coin amt=10% if=wealth>100 to=poor >> A tenth of every purse above a hundred shillings goes to the poor.',
      'cap own coin amt=200i >> Nobody keeps more than two hundred shillings. The figure is mine.',
        'floor pay amt=10c/day >> Nobody in work is paid less than ten. It does not level the top.'),
  G(`${noun('police|the police|police force|constables?|guards?|the watch')}`,
    'I have one constable. I can send him away, or tell him less.',
      'ban live who=guard >> He goes. The laws stay, and nobody walks round with them.',
        'ban report >> Nobody tells him anything. He may still see it for himself.'),
  G(`${noun('poverty|being poor')}|${NOBODY} (?:be|is|are|stay|get) (?:poor|broke|in poverty|penniless)${TO}|(?:make )?every ?(?:one|body) (?:must be |should be |shall be |is |will be |gets? |has to be )?(?:rich|wealthy|a millionaire)${TO}|(?:make|let) (?:the poor|poor people) (?:be )?rich(?:er)?${TO}|help the poor${TO}`,
    'I cannot forbid being poor. I can move money.', 'subsidise who=poor amt=10c/week >> The poor get money. The chest loses it.',
      'tax own coin amt=10% if=wealth>100 to=poor >> It takes a tenth of every purse above a hundred shillings, and shares it out.',
    'floor pay amt=10c/day >> Those in work are paid more. Those without work are not in it.'),
  G(`${noun('homelessness|homeless people|rough sleeping')}|${NOBODY} (?:(?:be|is|are|sleeps?|goes) )?(?:homeless|without a (?:home|house|roof)|on the streets?|rough)${TO}|every ?(?:one|body) (?:deserves|gets|must have|should have|needs|has a right to|has the right to) (?:a |to a )?(?:home|house|roof(?: over their heads?)?|place to live)${TO}|(?:a )?(?:homes?|houses?) for (?:all|everyone|everybody|the homeless)`,
    'I cannot build a house with a sentence. I can make one cheaper to live in.',
      'subsidise is=homeless amt=10c/week >> It gives them the price of a room. It does not find the room.',
        'cap rent house amt=2c >> Nearly anybody can pay two shillings. Not every landlord will take it.',
          'ban evict >> Nobody new is put out. Those who are out stay out.'),
  G(`if (?:you|someone|anyone|a tenant|people|tenants|they|somebody) (?:cannot|can't|cant|can not|do not|don't|cannot afford to|can't afford to) (?:pay|afford)(?: the| your| their)? rent,?(?: then)? (?:you|they|he|she|people) (?:can|may|get to|are allowed to|must be allowed to|should be allowed to) stay.*|(?:you|they|tenants|people|a tenant) (?:can|may|get to) stay (?:even )?if (?:you|they|he|she) (?:cannot|can't|cant|do not|don't) (?:pay|afford)(?: the| your| their)? rent`,
    'Then the landlord must be stopped, for he is the one who puts them out.',
      'ban evict >> Nobody is put out, whoever owes the rent. It is still owed.', 'cap rent house amt=0c >> There is no rent to owe.',
        'subsidise who=poor amt=4c/week >> The poor get something towards it. It does not say they spend it on rent.'),
  G(`${noun('money|coins?|cash|currency|shillings')}`, 'I am paid in it, but very well.',
    'ban own coin >> Every purse has to be empty. It does not say where the money goes.',
      'ban sell goods >> Nobody sells for money. They may still swap.', `ban custom words="use money" >> ${COUNT}`),
  G(`${noun('landlords?|renting(?: out)?(?: houses)?|letting houses')}`,
    'A landlord is somebody who lets a house. Take away the letting and he is a man with two houses.',
      'ban rent house >> It ends the letting. The houses are still his.',
        'cap own house amt=1i >> One house each. Nobody has a second one to let.',
          'ban live who=landlord >> They go. It does not say who gets the houses.'),
  G(`${noun('billionaires?|millionaires?|rich people|the rich|being rich|the wealthy|wealth')}|${NOBODY} (?:be|is|are|get|gets) (?:too |very |so )?(?:rich|wealthy|a (?:billionaire|millionaire))${TO}|eat the rich`, 'I can see a purse. I can put a figure on it.', 'cap own coin amt=200i >> Nobody keeps more than two hundred shillings. The figure is mine.',
    'tax own coin amt=50% if=wealth>200 to=poor >> Half of every purse above two hundred shillings goes to the poor.',
      'ban live who=rich >> They go, and take the purse with them.'),
  G(`every ?thing(?: in (?:the )?(?:town|shops?|market))? (?:is|must be|should be|shall be|will be)(?: now)? free${TO}|free (?:everything|stuff|things|shopping)${TO}|nothing costs (?:any ?thing|money|any money)${TO}|(?:nobody|no ?one) (?:has to |needs to |may |should )?(?:pays?|pay) for any ?thing${TO}`,
    'Free is a price. I can write it down.', 'cap sell goods amt=0c >> Nobody may charge. It does not say that anybody must sell.',
      'subsidise buy goods amt=100% >> The town pays for all of it, until the chest is empty.',
        'cap sell food amt=0c >> It covers food. Buckets still cost what they cost.'),
  G(`${noun('crime|crimes|criminals|criminality')}|(?:nobody|no ?one) (?:may |can |should )?(?:commits?|commit) (?:any )?crimes?${TO}`,
    'I cannot fine a crime in general. I can fine one crime at a time.', 'ban steal pen=jail:7 >> It covers theft only.',
      'ban fight pen=jail:3 >> It covers blows. It leaves out what led to them.',
        'bounty report amt=2c >> It pays for each report. It does not say the report must be right.'),
  G(`${noun('wars?|violence|fighting and violence')}|(?:world )?peace(?: on earth)?${TO}`,
    'I cannot sign for the other side. I can keep the peace as far as the boundary stone.',
      'ban fight pen=fine:20 >> It covers blows. It leaves out what led to them.',
        'ban own weapon >> It covers what can be found in a house.',
          'ban insult pen=fine:2 >> It covers what is said aloud. It leaves out tone.'),
  G(`${noun('unemployment|joblessness')}|${NOBODY} (?:be|is|are) (?:unemployed|out of work|jobless|without (?:a job|work))${TO}|(?:a )?jobs? for (?:all|everyone|everybody)`, 'I cannot order a job to exist. I can make hiring cheaper.', 'subsidise hire amt=10c >> It pays for the hiring, not for the work.', 'require work who=unemployed >> They must work. It does not say who must take them on.', 'subsidise who=unemployed amt=4c/week >> It pays whoever has no work. It creates none.'),
  G(`free (?:health ?care|doctors?|hospitals?|treatment)${TO}|health ?care (?:is|must be|should be) free${TO}`,
    'I have a physician and a bill. I can deal with the bill.',
      'subsidise buy medicine amt=100% >> The town pays for the medicine. It does not say that it works.',
        'cap sell medicine amt=0c >> Nobody may charge for it. It does not say that anybody must sell it.'),
  G(`${NOBODY} (?:be|is|are|goes?|gets?|feels?|sleeps?) (?:cold|freezing)${TO}`, 'I cannot warm anybody by hand. I can see to the wood.',
    'subsidise buy wood amt=100% >> The town pays for the wood. It does not light it.',
      'bounty give wood amt=1c >> It pays whoever gives wood away. It does not ask to whom.',
        'cap sell wood amt=0c >> Nobody may charge for wood. Somebody still has to cut it.'),
  G(`${noun('loneliness|lonely people')}|${NOBODY} (?:be|is|are|feels?|gets?) (?:lonely|alone)${TO}`,
    'I have a book of names and no column for that. I can send somebody round.',
      `require custom words="visit a neighbour" amt=1t/week >> ${COUNT}`, 'ban custom words="eat alone" >> It does not say with whom.'),
  G(`let (?:people|everyone|everybody|them|us) do (?:whatever|what|anything|as) .*|(?:every ?one|every ?body|people|you|we|anyone) (?:can|may|(?:is|are) (?:free|allowed) to) do (?:whatever|what|anything|as)(?: they| you| we)? (?:want|like|please|likes|wants)${TO}|anarchy|(?:everything|anything) is (?:now )?(?:legal|allowed)${TO}`,
    'That is what they do between laws. I can take the laws away.', '@repeal',
      'ban report >> Nobody is told on. The laws stay where they are.', `ban custom words="tell others what to do" >> ${COUNT}`),
  G('(?:double|triple|raise|increase|halve|lower) (?:all |every |the |all the )*(?:fines?|penalt(?:y|ies)|punishments?)(?: again)?|(?:all )?(?:fines|penalties|punishments) (?:are|shall be|will be|must be) (?:doubled|tripled|raised|higher)', 'Each law has its own fine. I can write one at a time, and not all at once.',
    'ban steal pen=fine:40 >> It covers theft only. The other laws keep the fine they have.',
      'ban noise h=22-6 pen=fine:20 >> It covers the night. It leaves the other fines as they are.',
        'ban fight pen=fine:20 >> It covers blows.'),
  G(`${noun('tax|taxes|taxation')}|(?:nobody|no ?one) (?:pays|(?:has|needs) to pay|may collect|should pay)(?: any)? tax(?:es)?${TO}`,
    'There is no tax in the book. Nobody owes you anything.', `ban custom words="collect taxes" >> ${COUNT}`,
      'subsidise amt=1c/week >> It goes the other way. The town pays them.'),
];
/** The aim that the whole text is, or null: { say, laws }. */
export function goal(text) {
  const s = String(text).toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ,-]/g, ' ').replace(/\bcan ?not\b/g,
    'cannot').replace(/\s+/g, ' ').trim();
  return GOALS.find((g) => g.cue.test(s)) ?? null;
}
const ANY = /^(?:everyone|everybody|anyone|anybody|people|you|we|they|all|nobody|no ?one|citizens)$/, YOURS = (x) => x.replace(/\byour\b/g,
  'their').replace(/\byou\b/g, 'they').replace(/\byourself\b/g, 'themselves');
const FREED = [
  // "sick people don't have to work", "nobody has to go to school"
  [/^(.+?) (?:do(?:es)? not|don't|dont|doesn't|doesnt|no longer) (?:have|has|need|needs) to (.+)$/, 'make'], [/^(.+?) need not (.+)$/,
    'make'], [/^(nobody|no ?one) (?:has|have|needs?|is required|is obliged) to (.+)$/, 'make'],
  // "weavers may go on strike"
  [/^(?!no |nobody|only)(.+?) (?:may|can|could|(?:is|are|shall be|will be) (?:now |always )?(?:allowed|permitted|free|welcome) to|(?:has|have) (?:a|the) right to) (?!not\b|only\b|be \w+ed\b)(.+)$/, 'forbid']];
/** What somebody may do, or need not do, made safe: "make sick people work", "forbid weavers to go on strike". Or null. */
export function safe(text) {
  const s = String(text).toLowerCase().replace(/[’‘`]/g, "'").replace(/[.!]+$/, '').replace(/\s+/g, ' ').trim();
  const when = /^((?:if|when|whenever|while) .+?),? ((?:nobody|no ?one|every ?one|people|you|we|they) .+)$/.exec(s);
    if (when) { const w = safe(when[2]); return w && `${w} ${when[1]}`; }
  const opt = /^(.+?) (?:is|are|should be|shall be|will be)(?: now)? (?:optional|voluntary|not (?:compulsory|mandatory|required))$/.exec(s);
  if (opt) return `make anyone ${opt[1] === 'school' ? 'go to school' : doing(opt[1]) ?? (/^(?:work|sleep|help|vote|study)$/.test(opt[1]) ? opt[1] : `do ${opt[1]}`)}`;
  for (const [cue, how] of FREED) { const m = cue.exec(s); if (!m || /[,;]| and | but | if | unless /.test(s)) continue;
    const who = ANY.test(m[1]) ? 'anyone' : m[1].replace(/^(?:all|every|each|any) /, '');
      return `${how} ${who} ${how === 'forbid' ? 'to ' : ''}${YOURS(m[2])}`; }
  return null;
}
