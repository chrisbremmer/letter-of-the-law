// The four small edits sim/constable.js needs in law's files, put in as the files are loaded, for as long as they are not there yet.
// Import this first, then the simulation with await import(). Once the edits have landed it does nothing, and may go.
import { registerHooks } from 'node:module';

export const EDITS = {
  'game/sim/features.js': [['export const H = {\n', 'export const H = {\n  eye: null,          // (book, l, who, brain, slot, place) -> number  in breach(): times the flat odds of being seen. sim/constable.js\n']],
  'game/sim/laws.js': [
    ['this.anytime = false; this.telling = false; this.ctx =', 'this.anytime = false; this.telling = false; this.at = 0; this.ctx ='],
    ['return NOTHING; let out = null;', 'return NOTHING; let out = null; this.at = place;'],
    [': 0.3) : 1), risk =', ': 0.3) : 1) * (H.eye === null ? 1 : H.eye(this, l, who, brain, slot, this.at)), risk =']] };
export const landed = [];                                      // files that have the edits already
registerHooks({ load(url, context, next) {
  const out = next(url, context), file = Object.keys(EDITS).find((f) => url.endsWith('/' + f)); if (!file) return out;
  let s = String(out.source); if (/^  eye:|H\.eye/m.test(s)) { landed.push(file); return out; }
  for (const [old, now] of EDITS[file]) { if (s.split(old).length !== 2) throw new Error(`${file} has changed: "${old}" is there ${s.split(old).length - 1} times`); s = s.replace(old, () => now); }
  return { ...out, source: s }; } });
