// One real Reading of each status (CONTRACTS 5.3), as the real clerk read them on the first Monday, and that Monday itself. See make.mjs.
import { real } from './real.mjs';
const copy = (x) => structuredClone(x);

/** { law, most, wish, change, nothing } */
export const readings = () => copy(real.readings);
export const monday = () => copy(real.monday);
export const tickets = () => copy(real.monday.problem.tickets);
/** The book on Monday morning, before any seal: the bounty alone. */
export const bookNow = () => copy(real.monday.book);
