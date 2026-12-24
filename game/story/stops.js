// STUB(1a) of wave 1: exports only, no working code. Owner: tale.
// CONTRACTS.md has the interface. The owner replaces this whole file.
import { claim, stops as fixture } from '../../tests/fixtures/week.mjs';
export const stops = ({ log, week, book, play, guilt, seen }) => fixture();
export const sunday = (week, history) => ({ wrote: 'Stop paying for rats.', plain: false, got: claim('sunday.got', 'Thirteen people let 41 rats go.', {}, ['E1042']),
  best: claim('sunday.best', 'Nessa Crake had 59 shillings out of the old law.', {}, ['E1076']), person: claim('sunday.person', 'Nessa Crake thinks less of you.', {}, ['E1078']) });
