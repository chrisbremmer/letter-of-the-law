// STUB(1a) of wave 1: exports only, no working code. Owner: term.
// CONTRACTS.md has the interface. The owner replaces this whole file.
// Always the same Monday and the same week, whatever is sealed.
import { endingOf, startOfTerm, weekResult } from '../../tests/fixtures/week.mjs';
import { monday } from '../../tests/fixtures/readings.mjs';
export const createTerm = ({ code, history, without } = {}) => ({ town: null, before: null, log: null, book: [], week: 1, over: null,
  start: () => startOfTerm(), monday: () => monday(), seal: (sheet) => weekResult(), patches: (stopId) => [], letters: () => [],
  resign: () => endingOf('resigned'), ending: () => endingOf() });
