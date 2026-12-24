// Prints real weeks as the player reads them, to be read by a person: node tools/heavy.mjs node tests/tale/print-weeks.mjs [from] [to]
import { play } from './weeks.mjs';
import { check, failed } from '../../game/story/claims.js';
import { hour, place, weekday } from '../../game/story/text.js';

/** One term each: the town code, then the laws of its weeks. */
export const TERMS = [
  [1234, 'Stop paying for rats.', 'No noise after eight at night. Fine: 100 shillings.', 'Every house must own a bucket.', 'A loaf may not cost more than a shilling.', 'Nobody may sell ale or gin.'],
  [2210, 'Stop paying. Every house must keep a cat.', 'No tavern may open after eight at night.', 'Four shillings for every bucket brought to the courthouse.', 'Nobody may sell cake.', 'One licence to sell drink, at 20 shillings.'],
  [3105, 'Pay one shilling, not two.', 'No tavern may open on the quay.', 'No house may keep more than one log.', 'Nobody may keep more than two loaves.', 'Sixpence tax on every drink.'],
  [4021, 'Nobody may keep rats.', 'Taverns pay 10 shillings to open after eight.', 'Everyone must keep a goose.', 'Pay sixpence for every loaf sold.', 'Half a crown for reporting a thief.'],
  [1777, null, 'No rent above 12 shillings.', 'Nobody may keep a goose.', 'Free bread for everyone.', 'Three shillings a week to every labourer.']];

const [from, to] = [Number(process.argv[2] ?? 0), Number(process.argv[3] ?? TERMS.length)], say = (...a) => console.log(...a); let bad = 0;
for (const [code, ...laws] of TERMS.slice(from, to)) {
  const { log, weeks } = play({ code, laws }), test = (c) => { if (c && !check(c, log).ok) { bad++; say('  FALSE:', check(c, log).bad); } };
  for (const [i, { result: r, sheet, status, sunday: sun }] of weeks.entries()) {
    say(`\n=== town ${code}, week ${r.week}: ${laws[i] ?? '(left alone)'}  [${status}]${sheet?.toWit ? ` To wit: ${sheet.toWit}` : ''}`);
    for (const s of r.stops) { const { who, words, did, up } = s.card;
      say(`  ${s.kind}, ${weekday(s.day)} ${hour(s.slot)}, ${place(s.spot)}, gag: ${s.gag}`);
      say(`    ${who.text}\n    "${words.text}"${s.guilt ? `  ring ${JSON.stringify(s.guilt)}` : ''}\n    ${s.spreadCount ? `${s.spreadCount.join(', ')}: ` : ''}${did.text}`);
      say(`    UP ${up?.text ?? '-'}   ${s.legal ? (['payer', 'relief'].includes(s.kind) ? '' : 'PERFECTLY LEGAL') : 'AGAINST THE LAW'}`); [who, did, up].forEach(test); }
    say(`  SUNDAY${sun.plain ? ' (hunger)' : ''}: ${sun.wrote ?? 'nothing written'}\n    GOT ${sun.got?.text}\n    BEST ${sun.best?.text}\n    ${sun.person?.text}`);
    [sun.got, sun.best, sun.person].forEach(test); } }
say(`\n${bad} false claims, ${failed.n} refused by the checker`, failed.last ?? '');
