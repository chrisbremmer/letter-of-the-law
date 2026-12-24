// Scripted players (CONTRACTS section 16.2). The same objects play in Node and, served from the repo root, in the page: no Node imports here.
// They see only the View, which is what a person could read on the screen.
import { nothing } from './nothing.mjs';
import { careless } from './careless.mjs';
import { thoughtful } from './thoughtful.mjs';
import { repeat, script } from './repeat.mjs';

/** "nothing", "careless", "thoughtful", "repeat:ban export grain", or "script:[...]" with a list of Decisions, one a week. */
export function playerOf(name) {
  if (name.startsWith('repeat:')) return repeat(name.slice(7));
  if (name.startsWith('script:')) return script(JSON.parse(name.slice(7)));
  const p = { nothing, careless, thoughtful }[name]; if (!p) throw new Error(`no player called ${name}`);
  return p();
}
export const WON = ['survived', 'tolerated', 'missed'];
export const won = (ending) => WON.includes(ending?.how);
