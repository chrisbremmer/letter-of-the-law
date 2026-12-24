// Town codes and test options in the address: "#town-1234-test-phone". Letters, digits and hyphens are all the host page passes through.
// Called by main.js (once, at the start) and by shell/game.js (new towns). Ported from proto/platform/seed.js.

/** The page's own address, for the links in "Same town, your turn". Others can open it once the owner has shared the page. */
export const PAGE = 'https://claude.ai/artifact/4yTcee9BAezhYrh43gWYWX';

const SHOTS = 'wide play close arch quay granary stalls court lane face'.split(' ');
const isTown = (n) => Number.isInteger(n) && n >= 1000 && n <= 9999;

/** Reads the code and the options. `query` is only passed on a local server, where query strings work too. */
export function parseTown(hash, query = '') {
  const words = String(hash ?? '').trim().toLowerCase().replace(/^#/, '').split('-').filter(Boolean), flags = {};
  let code = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i], next = Number(words[i + 1]);
    if (w === 'town' && /^\d{4}$/.test(words[i + 1] ?? '') && isTown(next)) { code = next; i++; }
    else if (i === 0 && /^\d{4}$/.test(w) && isTown(Number(w))) code = Number(w);                 // "#1234": plain enough
    else if (w === 'town' || (i === 0 && /^\d+$/.test(w))) { flags.nowhere = true; if (w === 'town' && words[i + 1] !== 'test') i++; }
    else if (w === 'test' || w === 'skip' || w === 'noclaude' || w === 'still' || w === 'built') flags[w] = true;
    else if (w === 'high' || w === 'medium' || w === 'phone') flags.tier = w;
    else if (w === 'at' && /^\d{1,2}$/.test(words[i + 1] ?? '') && /^\d{1,2}$/.test(words[i + 2] ?? '')) {
      flags.at = { week: Math.min(10, Math.max(1, next)), slot: Math.min(83, Number(words[i + 2])), shot: SHOTS.includes(words[i + 3])
        ? words[i + 3] : null };
      i += flags.at.shot ? 3 : 2;
    }
  }
  const q = new URLSearchParams(query);
  for (const k of ['test', 'skip', 'still']) if (q.has(k)) flags[k] = true;
  if (q.get('claude') === 'off') flags.noclaude = true;
  if (/^(high|medium|phone)$/.test(q.get('tier') ?? '')) flags.tier = q.get('tier');
  const at = /^(\d{1,2}),(\d{1,2})$/.exec(q.get('at') ?? '');
  if (at) flags.at = { week: Math.min(10, Math.max(1, Number(at[1]))), slot: Math.min(83, Number(at[2])),
    shot: SHOTS.includes(q.get('shot')) ? q.get('shot') : null };
  return { code, flags };
}
export const townHash = (code) => `#town-${code}`;

/**
 * 1000 to 2999 are the towns with the opening film and the rats, 3000 to 4999 five-week towns of their own, 5000 to 9999 ten-week towns.
 * first: this visitor has not played before.
 */
export function randomTown(ten = false, first = false) {
  const a = new Uint32Array(1); crypto.getRandomValues(a);
  return ten ? 5000 + (a[0] % 5000) : (first ? 1000 : 3000) + (a[0] % 2000);
}

/** Neighbouring codes must not give neighbouring random streams, so mix before use. */
export function seedOf(code) {
  let h = Math.imul(code ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0;
}

/** Puts the town in the address without its test options. Leaves #built alone. */
export function writeTown(code, loc = location) {
  if (parseTown(loc.hash).flags.built || loc.hash === townHash(code)) return;
  // replace() on a fragment adds no history entry and, unlike history.replaceState, fires hashchange, which a host page can follow.
  try { loc.replace(townHash(code)); } catch { /* a sandbox that refuses: the game plays on without it */ }
}

/** Calls onChange(code) whenever the address names a town: a friend's link, or an edit by hand. The caller compares and asks. */
export function bindTown(onChange, { loc = location, target = globalThis } = {}) {
  const hear = () => { const { code } = parseTown(loc.hash); if (code !== null) onChange(code); };
  target.addEventListener('hashchange', hear);
  return () => target.removeEventListener('hashchange', hear);
}

/** What Copy puts after "Same town, your turn". The page runs in a frame, so its own address is not to be trusted. */
export const shareLink = (code) => (PAGE ? `${PAGE}${townHash(code)}` : '');
