// Habits: what people can be told to do, or not to do, that is none of the town's trades. "Hug someone every day", "no frowning",
// "no shoes in the house". The clerk writes them down in the player's own words. plain.js asks here for the words, and in which form they
// stood: habit "sing in the street", habits "sings in the street", habiting "singing in the street", trap "shoes in the house".
// Each is { words, known, ours, guess }: known is a verb of the list below, ours names something of the town's (a law about bread should be
// a law about bread, so the player is asked), guess had no verb at all.

/** Everyday verbs, plain or plain:does/doing. What people do that the grammar has another law for (sell, open, steal) is not here. */
const LIST = `act aim apologise applaud argue arm-wrestle ask babble bang bark bathe bicker blink blow:blows/blowing blush boast bounce bow brag braid breathe
  brush burp button call camp cartwheel catcall chant chase chat cheer chew choose:chooses/choosing chuckle clap climb collect comb complain
  compliment cook cough count cover cram crawl creep croak cross crouch cry cuddle cut cycle dab dance dawdle daydream dig dine dip dive doze drag
  draw drawl dress dribble drip drive:drives/driving drool drum duel dunk eat eavesdrop exercise faint fart fiddle fidget file flap flirt flog fold follow freeze
  frolic frown fuss gallop gargle gasp gaze giggle glare go greet grin groan groom grovel grumble grunt gulp handstand hang haggle hiccup hiss
  hit hog honk hop howl hug hum hunt hurry idle interrupt itch jiggle jog joke juggle jump kick kiss kneel knit knock knot laugh laze lean leap
  lick lie:lies/lying limp linger lisp listen litter lock lounge lower march meditate meow mime mock moan mooch mop mumble munch murmur mutter nag nap nibble nod
  nudge observe paddle paint parade parade park pass paste pat peck pee peel peep peer pet pick picnic pile pinch plait plant play plead plough point
  poke polish poo poop pose pout practise prance preach preen promise pull punch push quack quarrel queue race race ramble read recite rest rhyme ride ring
  roar roll row rub run salute scowl scrape scratch scream scrub seek shake share shave shiver shout shove show shower shrug shush sigh signal sing sip
  sit skate skateboard skip slam slap slide slouch slurp smash smell smile smirk smoke smooch snap sneer sneeze sniff snigger snog snooze snore snort soak
  sob soak speak spin spit splash sprint squat squeak squeal squint stack stagger stamp stand stare step stir stomp stretch stroke stroll strum strut
  sulk sunbathe surf swagger swap-hats sway swear swim swing talk tap taunt tease telephone text thank tickle tie:ties/tying tiptoe toast touch trample trespass trip
  trot trudge twerk twirl twist undress urinate use vomit wail wait wake walk wander wash water wave wee weep whine whinge whisper whistle whittle wiggle wink
  wobble work-out worship wrestle write yawn yell yodel take bring put leave wear carry throw drop say tell curse pray speak lend-a-hand look
  come stay move turn hide shut-up visit watch write admire decorate dust sweep vacuum recycle flush floss jaywalk gloat bully prank dodge bite lunge
  spray squash stuff swat tidy tuck unlock wrap zip bless boo coo hiss hoot hoover iron kowtow curtsy curtsey bend blink sneak spy tattle tip toot
  marry respect invite grow:grows/growing obey study celebrate send:sends/sending introduce escort snuggle flatter congratulate bury mow rake chop fry grill roast pickle swallow burp trim dye:dyes/dyeing
  tattoo sew darn embroider memorise sketch doodle photograph vape ski sail box bowl belch gobble taste suck spill smear scribble vandalise bribe threaten stalk scare frighten startle surprise propose divorce
  adopt babysit moisturise volunteer copy mimic imitate impersonate pretend sharpen clean swap leapfrog conga waltz tango jive salsa limbo haunt boil butter sprinkle wax queue pinky-swear babysit rap beatbox`.split(/\s+/)
  .filter((x) => !x.includes('-'));
const DOUBLE = /^(?:chat|hit|run|shut|put|sit|swap|stop|drop|cut|rub|hug|beg|get|set|chop|nap|clap|skip|hop|dig|swim|spit|jog|nod|hum|pat|pet|tap|trip|trot|wrap|zip|grin|brag|drag|drip|drum|knit|knot|mop|nag|plot|scrub|shrug|slam|slap|slip|snap|snog|sob|spin|squat|step|stir|strum|strut|tip|tug|wag|flap|flog|flop|gab|blab|bob|cram|dab|dip|dub|fib|hog|quip|rip|rob|sip|skid|swat|jig|yap)$/;
const ing = (v) => (/[^aeiou]e$|[aeiou][aeiou]?[^aeiou]e$|ue$/.test(v) && !/(?:ee|ye|oe)$/.test(v) ? v.slice(0, -1) : DOUBLE.test(v) ? v + v.at(-1) : v) + 'ing';
export const does = (v) => (/[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ies` : /(?:s|sh|ch|x|z|o)$/.test(v) ? `${v}es` : `${v}s`);
export const BASE = new Set(), DOES = new Map(), DOING = new Map();
for (const x of LIST) { const [v, odd] = x.split(':'), [s, g] = odd?.split('/') ?? [does(v), ing(v)]; BASE.add(v); DOES.set(s, v); DOING.set(g, v); }
/** These are ours in their usual sense, and habits when what follows is no ware of ours: "carry an umbrella". */
export const HABITUAL = BASE, HABIT_WORDS = [...BASE, ...DOES.keys(), ...DOING.keys()];
export const DONE = new Map(Object.entries({ swept: 'sweep', rung: 'ring', sung: 'sing', worn: 'wear', thrown: 'throw', fed: 'feed', kept: 'keep', shaken: 'shake', blown: 'blow', drawn: 'draw',
  written: 'write', said: 'say', told: 'tell', taken: 'take', brought: 'bring', left: 'leave', bent: 'bend', shut: 'shut', worshipped: 'worship', hidden: 'hide', eaten: 'eat', ridden: 'ride', driven: 'drive' }));
for (const v of BASE) DONE.set(ing(v).replace(/ing$/, 'ed').replace(/([^aeiou])yed$/, '$1ied'), v);
/** Words that end in -ing and are no deed. */
const NOT_DOING = new Set(`thing things something anything nothing everything king ring string spring wing morning evening building wedding pudding ceiling
  during being dying feeling thinking believing loving hating having raining snowing wanting needing dreaming knowing seeing hearing living king sibling darling duckling sterling lightning clothing bring sting swing fling cling sling earring herring shilling farthing pling ping ding`.split(/\s+/));
export const CLOTHES = new Set(`shoe shoes boot boots sock socks trousers pants shorts coat coats glove gloves scarf scarves mask masks dress dresses skirt skirts shirt shirts wig
  wigs glasses sunglasses jewellery jewelry ring rings earrings necklace necklaces crown crowns cape capes cloak cloaks apron aprons sandal sandals clogs slippers
  pyjamas pajamas underwear beard beards moustache moustaches bonnet bonnets belt belts tie ties makeup lipstick perfume uniform uniforms costume costumes helmet
  helmets jumper jumpers sweater sweaters jacket jackets stockings tights heels trainers socks bowtie`.split(/\s+/));
const STOPS = new Set('not unless except without only if pay more less be nobody no gets get or but because then than most least every each everyone'.split(' '));
const LIGHT = new Set('a an the their his her your our my on in at to of with and or one like up down for all from by into near'.split(' '));
/** "your" is the reader's, "ur" is not in the dictionary: the words as the clerk would write them. */
const COUNT = 'none one two three four five six seven eight nine ten eleven twelve'.split(' '), SAID = { '#': (t) => (t.word && COUNT[t.n]) || String(t.n) };
const TWO = { eachother: 'each other', oclock: 'o’clock', anymore: 'any more', allday: 'all day and night' };
const write = (t) => SAID[t.w]?.(t) ?? TWO[t.w] ?? t.w;
/** "No jail", "no more excuses": not a thing somebody has. */
const NOT_HAD = new Set(`jail prison fine fines penalty penalties punishment law laws rule rules tax taxes taxation bounty bounties reward rewards licence licences curfew subsidy
  reason reasons excuse excuses exception exceptions more way matter doubt one use need point limit limits rent rents wage wages work job jobs school church credit debt debts price
  prices bread people person man men woman women rises rise increase increases sales sale imports exports time end new old longer`.split(/\s+/));

/** T: the words of the text. ours: the names of things, people and places. verbs: the verbs that have laws of their own. */
export function habitSlots(at, ours, verbs, doings, own = new Set()) {
  /** The words from i on, each way they can end. head: what the first becomes. */
  const run = (i, head, more, least = 0) => { const T = at(), o = []; let mine = false;
    const words = [head]; if (!least) o.push([i + 1, { words: head, ...more, ours: false }]);
    for (let j = i + 1; j < T.length && words.length < 8 && !T[j].stop; j++) { const w = T[j].w;
      if (/^#(?:money|pct|hour)/.test(w) || (STOPS.has(w) && !(w === 'everyone' && /^(?:to|at|with|for|of|by)$/.test(T[j - 1].w)))) break; words.push(more.bend && /^(?:and|or|nor)$/.test(T[j - 1].w) && DOING.has(w) ? DOING.get(w) : write(T[j])); if (ours.has(w) && !own.has(w)) mine = true;
      if (!LIGHT.has(w) || (/^(?:by|up|down|in|on|over|off|out|your|her|them)$/.test(w) && (!T[j + 1] || T[j + 1].stop))) o.push([j + 1, { words: words.join(' '), ...more, ours: mine }]); }
    return o; };
  const bare = (i) => { const T = at(), w = T[i]?.w; if (!w || !/^[a-z]/.test(w) || LIGHT.has(w) || STOPS.has(w) || /^(?:stop|start|keep|continue|begin|cease|refuse|try|need|want|fail|have|has|had|do|does|be|being|are|is|own|sell|buy)$|^(?:ban|forbid|outlaw|prohibit|tax|fine|punish|jail|arrest|allow|permit|legali[sz]e|repeal|abolish|enforce|unban|spend)(?:ning|ding|ing|e?s)?$|^(?:taxing|fining|legali[sz]ing|enforcing)$/.test(w) || ['shall', 'must', 'may', 'can', 'will', 'should'].includes(w)) return []; return w; };
  return {
    habit: (i) => { const w = bare(i); if (!w.length) return []; const known = BASE.has(w); if (verbs.has(w) && !known) return [];
      return run(i, w, { known, clash: verbs.has(w) }); },
    habits: (i) => { const w = bare(i); if (!w.length) return []; const v = DOES.get(w) ?? (BASE.has(w) ? w : null); return v ? run(i, v, { known: true, clash: verbs.has(v) }) : []; },
    habiting: (i) => { const w = bare(i); if (!w.length) return []; const v = DOING.get(w); if (v) return run(i, v, { known: true, clash: verbs.has(v), bend: true });
      return /[a-z]{2}ing$/.test(w) && !NOT_DOING.has(w) && !ours.has(w) && !doings.has(w) ? run(i, w, { known: false }) : []; },
    /** "chimneys must be swept", "the bell shall not be rung": sweep chimneys. Their own things, or the town's bells and boats. */
    passive: (i) => { const T = at(), o = [], from = /^(?:all|every|each|any|no)$/.test(T[i]?.w) ? i + 1 : i;
      for (let j = from + 1; j < T.length && j - from < 5 && !T[j].stop; j++) { if (!/^(?:must|shall|should|will|is|are|has|have)$/.test(T[j].w)) continue;
        let k = j + 1; const to = T[k]?.w === 'to'; if (to) k++; const not = T[k]?.w === 'not' || T[k]?.w === 'never'; if (not) k++; if (T[k]?.w !== 'be') return o; const v = DONE.get(T[k + 1]?.w); if (!v) return o;
        const thing = T.slice(from, j); if (thing.some((t) => STOPS.has(t.w) || /^#/.test(t.w)) || /^(?:they|it|he|you|people|everyone|nobody|anyone)$/.test(thing[0].w)) return o;
        const rest = T.slice(k + 2, k + 2), no = T[i].w === 'no'; o.push([k + 2, { words: `${v} ${[...thing, ...rest].map(write).join(' ')}`, not: not !== no, twice: not && no, known: true, ours: thing.some((t) => ours.has(t.w)) }]); return o; }
      return o; },
    /** Clothes are worn. Anything else that the town does not know is only had. */
    trap: (i) => { const T = at(), w = bare(i); if (!w.length || BASE.has(w) || DOING.has(w)) return []; const k = CLOTHES.has(w) ? i : CLOTHES.has(T[i + 1]?.w) && !ours.has(w) ? i + 1 : -1;
      if (k >= 0) { const lead = k > i ? `wear ${w} ${T[k].w}` : `wear ${w}`; return run(k, lead, { known: true, head: 'wear' }).map(([j, h]) => [j, h]); }
      return ours.has(w) || NOT_HAD.has(w) || /^(?:bans?|limits?|cap|caps|crimes?)$|days?$/.test(w) || doings.has(w) || /ing$/.test(w) || verbs.has(w) ? [] : run(i, `have ${w}`, { known: false, guess: true, head: 'have' }); },
  };
}
