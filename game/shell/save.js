// Keeps a run across reloads: claude.hot (the page replaced by a new version) and localStorage (the player came back). Ported from
// proto/platform/save.js.
// A save holds what the player did, never what the town became. Used by main.js and shell/game.js.
// Nothing here throws. Storage may be missing, full, or throw on the very first property read.
const PREFIX = 'lotl.v1.town-', SETTINGS = 'lotl.v1.settings', SEEN = 'lotl.v1.seen', MAX = 60_000;
const SCREENS = new Set('curtain opening problem writing reading offers change sealing playing card sunday letters ending'.split(' '));
// fixed: settings a test option forces on this visit. They are used and never stored.
const DEFAULTS = { sound: true, motion: true, text: 1, claude: true };

const sum = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36); };
export const encode = (v) => { const s = JSON.stringify(v); return `${sum(s)}|${s}`; };
function open(raw) {
  if (typeof raw !== 'string' || raw.length > MAX) return null;
  const i = raw.indexOf('|'), s = raw.slice(i + 1);
  if (i < 1 || sum(s) !== raw.slice(0, i)) return null;
  try { return JSON.parse(s); } catch { return null; }
}
export const decode = (raw) => check(open(raw));

const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), text = (v, n) => typeof v === 'string' && v.length <= n;
const sheetOk = (s) => s === null || (obj(s) && text(s.typed, 400) && Array.isArray(s.rules) && s.rules.length <= 4 && s.rules.every(obj)
  && Array.isArray(s.changes) && s.changes.length <= 2 && s.changes.every(obj));
/** The shape only. The worker still puts every rule through its own gate before it is replayed. */
function check(r) {
  const ok = obj(r) && r.v === 1 && Number.isInteger(r.code) && r.code >= 1000 && r.code <= 9999 && Number.isFinite(r.n)
    && SCREENS.has(r.screen) && text(r.draft, 400)
    && sheetOk(r.reading ?? null) && Array.isArray(r.history) && r.history.length <= 10
      && r.history.every((h) => obj(h) && sheetOk(h.sheet ?? null))
    && Array.isArray(r.hashes) && r.hashes.every((h) => text(h, 40)) && (r.reruns === undefined || Array.isArray(r.reruns));
  return ok ? r : null;
}
export const newer = (a, b) => (!a ? b : !b ? a : b.n > a.n ? b : a);

export function createSaves({ store = () => globalThis.localStorage, hot = () => globalThis.claude?.hot, keep = 4, fixed = {} } = {}) {
  // raw: the newest save as a string, ready for claude.hot
  const mem = new Map(); let raw = null, now = null, n = 0, due = null, timer = 0;
  const ls = (fn) => { try { return fn(store()); } catch { return undefined; } };
  const keys = () => ls((s) => { const k = []; for (let i = 0; i < s.length; i++) if (s.key(i).startsWith(PREFIX)) k.push(s.key(i));
    return k; }) ?? [];
  const seen = (r) => { if (r) n = Math.max(n, r.n); return r; };
  const clean = (v) => ({ sound: v.sound !== false, motion: v.motion !== false, text: [1, 1.25, 1.5, 2].includes(v.text) ? v.text : 1,
    claude: v.claude !== false });
  const kept = open(ls((s) => s.getItem(SETTINGS)));
  let mine = clean({ ...DEFAULTS, ...(obj(kept) ? kept : {}) });

  const api = {
    persistent: true,           // false: storage is blocked, and the town lives only as long as the page
    torn: false,                // true: a save was found and could not be read
    /** The newest run, for a returning player whose link names no town. */
    latest: () => seen([...keys().map((k) => decode(ls((s) => s.getItem(k)))), ...mem.values()].reduce(newer, null)),
    get(code) {
      const found = ls((s) => s.getItem(PREFIX + code)), r = decode(found);
      if (found && !r) api.torn = true;
      return seen(newer(r, mem.get(code) ?? null));
    },
    /** Each save is numbered, so the newer of two copies is known without trusting clocks. */
    put(save) {
      clearTimeout(timer); due = null;
      let r = { ...save, v: 1, n: ++n }, s = encode(r);
      if (s.length > MAX) {                                                       // reruns only save time
        r = { ...r, reruns: [], history: r.history.map(({ reruns, ...h }) => h) }; s = encode(r); }
      mem.clear(); mem.set(r.code, r); raw = s; now = r.code;
      const key = PREFIX + r.code, write = () => ls((st) => (st.setItem(key, s), true)) === true;
      if (!write()) { for (const k of keys()) if (k !== key) ls((st) => st.removeItem(k)); return (api.persistent = write()); }
      const old = keys().filter((k) => k !== key);
      if (old.length >= keep) old.map((k) => [decode(ls((st) => st.getItem(k)))?.n ?? -1, k]).sort((a, b) => a[0] - b[0]).slice(0,
        old.length - keep + 1).forEach(([, k]) => ls((st) => st.removeItem(k)));
      return (api.persistent = true);
    },
    /** Calls write() one second after the last call, for typing. flush() does it at once: the page is closing. */
    later(write) { due = write; clearTimeout(timer); timer = setTimeout(api.flush, 1000); timer.unref?.(); },
    flush() { const w = due; due = null; clearTimeout(timer); w?.(); },
    drop(code) { mem.delete(code); if (now === code) raw = now = null; ls((s) => s.removeItem(PREFIX + code)); },
    get settings() { return Object.freeze({ ...mine, ...fixed }); },
    set settings(v) { mine = clean({ ...mine, ...v }); ls((s) => s.setItem(SETTINGS, encode(mine))); },
    /** The opening film has been seen in this browser. It is shown once, and never to a returning player. */
    get seen() { return ls((s) => s.getItem(SEEN)) === '1'; },
    see() { ls((s) => s.setItem(SEEN, '1')); },
    /** Calls start(save or null) exactly once, with what claude.hot kept. If the host never answers, the game still opens. */
    boot(start, patience = 1500) {
      let done = false, timer = 0;
      const go = (d) => { if (done) return; done = true; clearTimeout(timer); let r = null;
        try { r = seen(decode(d?.run)); } catch { /* not ours */ } if (r) mem.set(r.code, r); start(r); };
      try {
        const h = hot(); if (!h) return go(null);
        timer = setTimeout(go, patience, null);
        // must answer at once, so the string is always ready
        h.snapshot?.(() => (api.flush(), raw ? { run: raw } : {}));
        if (h.ready) h.ready(go); else go(h.data);
      } catch { go(null); }
    },
  };
  return api;
}
