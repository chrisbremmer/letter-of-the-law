// One hand-made Reading of each status (CONTRACTS 5.3), and the Monday that goes with them. The words come from the real read-back in
// game/clerk/rules.js, so they change when it does. qa replaces these with real ones.
import { changeFromShort, describeChange, fromShort, parts, settle } from '../../game/clerk/rules.js';
import { wishReply } from '../../game/clerk/wishes.js';
import { TICKETS, countersNow, facts, lawRecord } from './week.mjs';

const four = (rule) => { const { law, fine, informer, ends } = parts(rule); return { law, fine, informer, ends }; };
const sheet = (typed, rules, changes, via, toWit = null) => ({ typed, toWit, rules, changes, via, keepBoth: false });
const offer = (text, rules, changes = [], left = [], via = 'ticket', toWit = null) => ({ text, sheet: sheet(text, rules, changes, via, toWit), left });
const short = (lines) => ({ rules: lines.filter((l) => !/^(repeal|suspend|amend|exempt) /.test(l)).flatMap((l) => fromShort(l)).map((r) => settle(r).rule),
  changes: lines.filter((l) => /^(repeal|suspend|amend|exempt) /.test(l)).map(changeFromShort) });
export const tickets = () => TICKETS.map(([text, lines]) => { const { rules, changes } = short(lines); return offer(text, rules, changes); });
/** The bounty as it stood on Monday morning, before any seal. */
export const bookNow = () => [{ ...lawRecord(), end: null, history: [] }];
const blank = { sheet: null, parts: [], figures: [], guesses: [], left: [], gap: '', absent: '', pictures: [], say: '', offers: [], did: [], same: null };

export function readings() {
  const made = (typed, line, more = {}) => { const { rule, guesses } = settle(fromShort(line)[0]), p = parts(rule);
    return { ...blank, status: 'law', typed, sheet: sheet(typed, [rule], [], 'typed'), parts: [four(rule)], guesses, gap: p.gap, absent: p.absent, source: 'reader', ...more }; };
  const wishText = 'be nice to each other', w = wishReply(wishText).reply, change = changeFromShort('amend obj=rat set.amt=1c');
  const book = bookNow(), after = { ...book[0].rules[0], ...change.set };
  return {
    law: made('No noise after eight at night. Fine: 100 shillings.', 'ban noise h=20-0 pen=fine:100', { source: 'pocket', pictures: ['noise', 'crossed', 'moon'],
      did: [offer('Taverns pay ten shillings to open after eight.', [settle(fromShort('license open who=tavernkeeper h=20-0 amt=10c')[0]).rule], [], [], 'did')] }),
    most: made('No one may breed rats, or be rude to a cat', 'ban breed rat', { status: 'most', left: ['or be rude to a cat'], pictures: ['rat', 'crossed'] }),
    wish: { ...blank, status: 'wish', typed: wishText, say: w.say, source: 'shelf',
      offers: w.offers.map((o) => { const text = parts(o.rules[0]).law; return { text, sheet: sheet(wishText, o.rules, [], 'offer', text), left: o.lost }; }) },
    change: { ...blank, status: 'change', typed: 'make it one shilling', sheet: sheet('make it one shilling', [], [change], 'typed'), parts: [four(after)],
      figures: ['from 2 shillings to 1'], say: describeChange(change, book), pictures: ['rat', 'coin'], same: { id: 'L0', text: book[0].typed }, source: 'reader', did: [tickets()[0]] },
    nothing: { ...blank, status: 'nothing', typed: 'asdf qwer', say: 'I can read every letter of this. I cannot read the word.', offers: tickets(), source: 'shelf' } };
}

export const monday = () => ({ week: 1, of: 5, counters: countersNow(), book: bookNow(), mend: [], facts: facts(),
  problem: { id: 'rats', title: 'Rats in the granary', petitioner: 8, line: 'The rats are eating the grain, and we are paying for the rats.', spot: 12, tickets: tickets(), isNew: true } });
