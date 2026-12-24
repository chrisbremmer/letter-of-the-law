// Puts the player's own words for a custom into the past: "hug a stranger" becomes "Hugged a stranger", "hugged ..." and "hugging ...".
// Called by own.js. Only words that open with a verb listed here are bent. For anything else bend() gives null, and the card says "it".
import { capital } from './text.js';

// verb | past | have ..., if that differs
const ODD = new Map(`be|was|been,bend|bent,bite|bit|bitten,blow|blew|blown,break|broke|broken,bring|brought,build|built,buy|bought
catch|caught,choose|chose|chosen,come|came|come,cut|cut,dig|dug,do|did|done,draw|drew|drawn,drink|drank|drunk,drive|drove|driven
eat|ate|eaten,fall|fell|fallen,feed|fed,feel|felt,fight|fought,find|found,fly|flew|flown,forget|forgot|forgotten,get|got
give|gave|given,go|went|gone,grind|ground,grow|grew|grown,hang|hung,have|had,hide|hid|hidden,hit|hit,hold|held,hurt|hurt,keep|kept
kneel|knelt,leave|left,lend|lent,let|let,light|lit,lose|lost,make|made,meet|met,pay|paid,put|put,read|read,ride|rode|ridden
ring|rang|rung,run|ran|run,say|said,sell|sold,send|sent,shake|shook|shaken,shut|shut,sing|sang|sung,sit|sat,sleep|slept,speak|spoke|spoken
spend|spent,spit|spat,stand|stood,steal|stole|stolen,stick|stuck,sweep|swept,swear|swore|sworn,swim|swam|swum,take|took|taken
teach|taught,tell|told,think|thought,throw|threw|thrown,wake|woke|woken,wear|wore|worn,win|won,write|wrote|written`
  .split(/[,\n]/).map((l) => { const [v, past, done = past] = l.split('|'); return [v, [past, done]]; }));
const EVEN = new Set(`accept act admire apologise applaud argue ask bake bark bathe beg belch blink boast borrow bow brag breathe burp call
carry chat cheer chew chuck clap clean climb comb complain cook cough count crawl cry cuddle curse curtsy dance dawdle display dress drop
enjoy faint fart fiddle fidget flirt frown gamble giggle gossip greet grin groan growl grumble guard haggle help hiccup hiss hoard hop howl
hug hum hurry insult joke jog juggle jump kick kiss knit knock laugh lick lie lift limp listen look march marry meow mention moan moo
mumble mutter nap nod obey open paint parade pass patrol pick play point polish post praise pray promise pull push queue raise rest salute
scowl scratch scream serve share shave shout sigh skip slouch smell smile smoke snap sneeze sniff snore snooze sob spy squeak stamp stare
stop stroll sulk talk tap taste tease thank tickle tidy tiptoe touch use visit wait walk waste water wave weep whisper whistle wink wish
work worry yawn yell yodel`.split(/\s+/)), WEEP = { weep: ['wept', 'wept'] };
const DOUBLE = new Set(`beg chat clap cut dig drop forget get grin hit hop hug hum jog let nap nod put run shut sit skip snap sob spit stop
swim tap win`.split(/\s/));
/** Verbs that say nothing alone, and words nobody ends a sentence on: what the clerk cut off there cannot be printed. */
const WANTS = new Set(`say take have tell put give make get use mention be do keep bring find hold let point pick raise display
serve`.split(/\s/));
const OPEN = /(^| )(at|to|of|the|an?|and|or|with|by|in|on|for|from|as|than|when|if|who|my|your|their|every|any)$/;

const ing = (v) => (v === 'be' ? 'being' : v === 'lie' ? 'lying' : DOUBLE.has(v) ? `${v + v.at(-1)}ing`
  : /[^eoy]e$/.test(v) ? `${v.slice(0, -1)}ing` : `${v}ing`);
const ed = (v) => (DOUBLE.has(v) ? `${v + v.at(-1)}ed` : v.endsWith('e') ? `${v}d`
  : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ied` : `${v}ed`);

/**
 * bend('be nice') -> { past: 'Was nice', many: 'were nice', done: 'been nice', ing: 'being nice', not: 'Was not nice' }, or null.
 * Five words at most: the clerk cuts long ones off, and a card has room for twelve.
 */
export function bend(words) {
  const said = String(words ?? '').trim().toLowerCase(); if (!/^[a-z][a-z’' ]*$/.test(said) || OPEN.test(said)) return null;
  const [verb, ...tail] = said.split(/ +/), pair = ODD.get(verb) ?? WEEP[verb] ?? (EVEN.has(verb) ? [ed(verb), ed(verb)] : null);
  // "drink on the job or take bribes" has a second verb, "say sorry if you ..." a second subject, and one person is not "each other"
  if (!pair || tail.length > 4 || (!tail.length && WANTS.has(verb)) || /\b(or|and|you|i|we|if|when|each other|eachother|one another)\b/
    .test(tail.join(' '))) return null;
  const rest = tail.length ? ` ${tail.join(' ').replace(/\byour\b/g, 'their').replace(/\byourself\b/g, 'themselves')}` : '';
  return { past: capital(pair[0]) + rest, many: (verb === 'be' ? 'were' : pair[0]) + rest, done: pair[1] + rest, ing: ing(verb) + rest,
    not: verb === 'be' ? `Was not${rest}` : `Did not ${verb}${rest}` };
}
