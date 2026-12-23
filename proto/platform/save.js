// Keeps a run across reloads. Two routes: claude.hot (page replaced by a new version) and localStorage (viewer came back).
// Nothing here throws. Storage may be missing, full, or throw on the very first property read.
const PREFIX = 'lotl.v1.town-', MAX_CHARS = 400_000;
const sum = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
export const encode = (run) => { const s = JSON.stringify(run); return `${sum(s)}|${s}`; };
export function decode(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_CHARS) return null;
  const i = raw.indexOf('|'), s = raw.slice(i + 1);
  if (i < 1 || sum(s) !== raw.slice(0, i)) return null;
  try { return check(JSON.parse(s)); } catch { return null; }
}
function check(r) {
  const ok = r && r.v === 1 && Number.isInteger(r.town) && r.town > 0 && Number.isFinite(r.n) && r.state && Number.isInteger(r.state.tick) && r.state.tick >= 0
    && typeof r.state.f === 'string' && typeof r.state.n === 'string' && Array.isArray(r.state.laws) && r.state.laws.length <= 12
    && r.state.laws.every((w) => Number.isInteger(w?.action) && Number.isInteger(w?.every) && w.every > 0 && Number.isFinite(w?.fine));
  return ok ? r : null;
}
export function createSaves({ store = () => window.localStorage, hot = () => window.claude?.hot, keep = 4 } = {}) {
  const mem = new Map(); let current = null, n = 0;
  const ls = (fn) => { try { return fn(store()); } catch { return undefined; } };
  const keys = () => ls((s) => { const k = []; for (let i = 0; i < s.length; i++) if (s.key(i).startsWith(PREFIX)) k.push(s.key(i)); return k; }) ?? [];
  const read = (town) => decode(ls((s) => s.getItem(PREFIX + town))) ?? mem.get(town) ?? null;
  // The highest numbered run is the latest one, so counting carries on from what is stored.
  const latest = () => keys().map((k) => decode(ls((s) => s.getItem(k)))).reduce((a, b) => newer(a, b), null);
  n = latest()?.n ?? 0;
  const api = {
    latest, // for a returning viewer whose link has no town code
    persistent: true,
    put(town, state) { // each run is numbered, so the newer of two copies is known without trusting clocks
      current = { v: 1, town, n: ++n, state }; mem.set(town, current);
      const key = PREFIX + town, raw = encode(current);
      const put = () => ls((s) => (s.setItem(key, raw), true)) === true;
      if (!put()) { for (const k of keys()) if (k !== key) ls((s) => s.removeItem(k)); api.persistent = put(); return api.persistent; }
      api.persistent = true;
      const old = keys().filter((k) => k !== key);
      if (old.length >= keep) old.map((k) => [decode(ls((s) => s.getItem(k)))?.n ?? -1, k]).sort((a, b) => a[0] - b[0]).slice(0, old.length - keep + 1).forEach(([, k]) => ls((s) => s.removeItem(k)));
      return true;
    },
    get(town) { const r = read(town); if (r) n = Math.max(n, r.n); return r; },
    drop(town) { mem.delete(town); if (current?.town === town) current = null; ls((s) => s.removeItem(PREFIX + town)); },
    // Calls start(hotRun or null) exactly once. If the host never answers, the game still opens.
    boot(start, patience = 1500) {
      let done = false;
      const go = (d) => { if (done) return; done = true; clearTimeout(timer); let r = null; try { r = check(d?.run); } catch { /* not ours */ } if (r) { n = Math.max(n, r.n); mem.set(r.town, r); } start(r); };
      const timer = setTimeout(() => go(null), patience);
      try {
        const h = hot();
        // The callback must answer at once, and the town lives in a worker: so it hands over the last save the worker sent.
        h?.snapshot?.(() => (current ? { run: current } : {}));
        if (h?.ready) h.ready(go); else go(h?.data);
      } catch { go(null); }
    },
  };
  return api;
}
export const newer = (a, b) => (!a ? b : !b ? a : b.n > a.n ? b : a);
