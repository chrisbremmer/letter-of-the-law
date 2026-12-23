// Town codes. A town is a plain "#town-1234" hash: letters, digits and hyphens are all the host passes through.
export function parseTown(hash) {
  const m = /^#?town-(\d{1,6})$/i.exec(String(hash ?? '').trim());
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? n : null;
}
export const townHash = (n) => `#town-${n}`;
export function randomTown() {
  const a = new Uint32Array(1); crypto.getRandomValues(a);
  return 1000 + (a[0] % 9000);
}
// Neighbouring town numbers must not give neighbouring random streams, so mix before use.
export function seedOf(town) {
  let h = Math.imul(town ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0;
}
// Returns the town for this visit. onChange fires when the viewer edits the hash or follows a friend's link.
export function bindTown(onChange, loc = location) {
  let town = parseTown(loc.hash);
  const invited = town !== null;
  town ??= randomTown();
  // location.replace on a fragment adds no history entry and, unlike history.replaceState, fires hashchange,
  // which is the event a host page can follow.
  const write = () => { if (loc.hash !== townHash(town)) loc.replace(townHash(town)); };
  write();
  addEventListener('hashchange', () => {
    const next = parseTown(loc.hash);
    if (next === null) return write();
    if (next !== town) { town = next; write(); onChange(town); }
  });
  return { get town() { return town; }, invited };
}
