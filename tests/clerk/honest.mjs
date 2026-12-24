// Has the clerk owned up to every word? For honest.test.mjs. It knows nothing of how he reads, and does not ask his own check (account.js): it
// only compares what was typed with everything that he shows beside the seal. A word with a meaning must be there: as itself, as another
// form of itself, as something in SAME that says the same, or quoted among what he left out.
import { tokens } from '../../game/clerk/plain-words.js';

const set = (s) => new Set(s.trim().split(/\s+/));
/** Words that hold a sentence together. What they do to its meaning is the grammar's business, and check.js looks at that. */
const LITTLE = set(`a an the this that these those it its itself they them their theirs he she his her him you your yours yourself we us our ours i me my mine who whom whose which what one ones
  of in on at to for from by with into onto upon off out up down over about as and or but nor so then than too also very just not no some any all every each both either neither anything something everything nothing thing things
  nobody everyone everybody anyone anybody someone somebody none whoever people person persons folk citizen citizens resident residents man men townsfolk
  is are be been being was were am do does did done doing has have had having get gets got gotten getting may might must shall should will would can could cannot ought need needs let lets make makes made
  please pls plz thanks ok okay hereby now henceforth onwards here there town law laws rule rules decree legal illegal allowed permitted forbidden banned ban prohibited prohibit outlaw forbid stop end crime offence unlawful lawful against
  compulsory mandatory required obligatory obliged supposed allow permit want wants like going go goes come comes put say says said order ordered strictly absolutely totally completely ever never always still yet already again anymore longer
  way kind sort lot lots bit such own other others another same more less most least many much few fewer than max maximum minimum limit limited only per whole entire single total everywhere anywhere today tomorrow immediately
  coin coins shilling shillings pay pays paid money price prices cost costs charge charged fine fined penalty give gives given take takes taken keep keeps kept bring brings use uses used find found caught seen u ur r im dont cant wont its isnt arent theres thats youre
  gonna gotta wanna t s re ll ve d m n mr mrs sir tench clerk hello hi hey yes lol mate and/or etc right ones place time times day days person's`);
/** Other words for the same thing: what was typed, and what he may show for it. Any one of them will do. */
export const SAME = new Map(Object.entries({}));
const stem = (w) => w.toLowerCase().replace(/['’]s?$/, '').replace(/(?:ies|ied)$/, 'y').replace(/(?:([^s])s|es|ed|ing|er|ers|ly)$/, '$1').replace(/(.)\1$/, '$1').replace(/e$/, '');
const list = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?|\d+/g) ?? [];

/** Everything he shows beside the seal. */
export const told = (r) => [...(r.parts ?? []).flatMap((p) => Object.values(p)), ...(r.left ?? []), ...(r.guesses ?? []), ...(r.figures ?? []), r.say, r.absent].filter(Boolean).join(' ');
/** The words of the text that are nowhere on the sheet. */
export function silent(text, r) {
  const shown = told(r), has = new Set(list(shown).flatMap((w) => [w, stem(w)])), low = shown.toLowerCase(), T = tokens(text) ?? [], out = [];
  const there = (w) => has.has(w) || has.has(stem(w)) || (SAME.get(w) ?? SAME.get(stem(w)))?.test(low);
  for (const m of String(text).matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)?/g)) { const w = m[0].toLowerCase().replace(/’/g, "'");
    if (w.length < 2 || LITTLE.has(w) || LITTLE.has(w.replace(/'/g, '')) || there(w)) continue;
    // a slip of the pen: the word he took it for
    const t = T.filter((x) => x.a <= m.index && x.b >= m.index + m[0].length); if (t.length && t.every((x) => x.w[0] === '#' || LITTLE.has(x.w) || there(x.w))) continue;
    out.push(w); }
  return out;
}
/** A condition, an exception or a penalty was typed, and the sheet has none, and does not say so. */
export function unbound(text, r) {
  const low = String(text).toLowerCase().replace(/[’‘]/g, "'"), shown = told(r).toLowerCase(), out = [];
  if (/\b(?:unless|except|excluding|apart from|other than|but not|without)\b/.test(low) && !/\b(?:unless|except|left out|leaves? out|without|licence|only|not cover|all but|no )\b/.test(shown)) out.push('exception');
  if (/\b(?:if|when|whenever|while|until|after|before|as long as|once (?!a\b|every))\b/.test(low) && !/\b(?:if|when|whenever|while|until|till|after|before|from .+ to|left out|leaves? out|for (?:each|every)|who|weeks?|during|on (?:mon|tues|wednes|thurs|fri|satur|sun)|stealing|drunk|owe|more than|at .+ o)\b/.test(shown)) out.push('condition');
  return out;
}
