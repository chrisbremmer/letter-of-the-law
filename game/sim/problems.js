// STUB(1a) of wave 1: exports only, no working code. Owner: term.
// CONTRACTS.md has the interface. The owner replaces this whole file.
// Only the rats problem, and no ten-week order.
import { TICKETS } from '../../tests/fixtures/week.mjs';
export const PROLOGUE = { code: null, seed: 1, chest: 2800, credit: 0, loose: { rat: 200 }, room: { rat: 2 }, bounty: 4 };
export const PROBLEMS = [{ id: 'rats', title: 'Rats in the granary', crisis: null, weeks: 6, petitioner: (town, log) => 8, spot: 12,
  line: 'The rats are eating the grain, and we are paying for the rats.', tickets: TICKETS.map(([text, short, signer]) => ({ text, short, signer })) }];
export const orderFor = (code) => (code < 5000 ? ['rats', 'noise', 'blaze', 'bread', 'sailors'] : ['rats']);
export const inheritedFor = (code) => ({ typed: 'Two shillings for every rat.', short: 'bounty surrender rat amt=2c' });
