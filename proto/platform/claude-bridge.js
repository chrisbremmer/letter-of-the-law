// The only file that touches claude.use(). Nothing here throws or rejects, and nothing here ever retries by itself.
// Every failure becomes { ok:false, code, next } and the game carries on with the local reader at once.
//   next: 'local'  use the local reader, say nothing      'hide'   live Claude is off for this visit
//         'later'  viewer may try again after waitMs       'reword' same text will fail again: ask for other words
//         'again'  viewer may press Try again              'quiet'  the viewer or the game cancelled it
const NEXT = {
  cancelled: 'quiet',
  invalid_request: 'local', prompt_too_large: 'local', transform_error: 'local', queue_overflow: 'local',
  images_unavailable: 'local', tools_unavailable: 'local', image_rejected: 'local',
  not_granted: 'hide', sampling_disabled: 'hide', not_declared: 'hide', capability_disabled: 'hide', capability_removed: 'hide',
  rate_limited: 'later', session_expired: 'later',
  refused: 'reword', empty_completion: 'reword',
  invalid_json: 'again', upstream_error: 'again',
  absent: 'local', pending: 'local', busy: 'quiet', bad_answer: 'again', // ours, not the platform's
};
export const CODES = Object.keys(NEXT);
const TTS_NEXT = { invalid_argument: 'local', no_gesture: 'quiet', busy: 'quiet', stopped: 'quiet', not_granted: 'hide', unavailable: 'hide', rate_limited: 'later', upstream_error: 'again' };
const codeOf = (e, table) => (e && typeof e === 'object' && Object.hasOwn(table, e.code) ? e.code : 'upstream_error');
const host = () => (typeof window === 'undefined' ? undefined : window.claude);

// use() may take over a minute to answer null, so nothing may wait on it. state: 'pending' | 'ready' | 'absent'
function acquire(name, claude, onChange) {
  const slot = { state: 'pending', ns: null, settled: null };
  const set = (ns) => { slot.ns = ns ?? null; slot.state = ns ? 'ready' : 'absent'; onChange(slot); };
  let p; try { const c = claude(); p = typeof c?.use === 'function' ? c.use(name) : null; } catch { p = null; }
  if (!p) { slot.state = 'absent'; slot.settled = Promise.resolve(slot); } // no host at all: known now
  else slot.settled = Promise.resolve(p).then(set, () => set(null)).then(() => slot);
  return slot;
}

export function createClerk({ claude = host, onChange = () => {}, log = () => {} } = {}) {
  let off = false, active = null, coolUntil = 0;
  const slot = acquire('sample', claude, () => onChange(api.status));
  const api = {
    get status() { return off ? 'off' : slot.state !== 'ready' ? slot.state : Date.now() < coolUntil ? 'resting' : 'ready'; },
    get waitMs() { return Math.max(0, coolUntil - Date.now()); },
    settled: slot.settled,
    cancel() { active?.abort(); },
    /* Call from a player's click only. One question at a time.
       onText(text)  whole answer so far. Untrusted: textContent only.
       onPhase(p)    'thinking' -> 'slow' (12 s) -> 'verySlow' (45 s); 'writing' on first text; 'stalled' when text stops for 8 s.
                     There is no timeout: the wait may be the viewer reading the consent box. From 'slow', offer "use the clerk's own book" = cancel().
       json          resolve .value as parsed JSON.   check(value) returns the accepted value, or null.
       fresh         skip the platform's five-minute replay. Needed for Try again after bad_answer, or the same bad reply returns. */
    async ask(input, { onText, onPhase = () => {}, signal, json = false, check, fresh = false, tier, patienceMs = 1000 } = {}) {
      const fail = (code, extra) => ({ ok: false, code, next: NEXT[code], ...extra });
      if (off) return fail('absent');
      if (active) return fail('busy');
      if (signal?.aborted) return fail('cancelled');
      const ctl = new AbortController(); active = ctl;
      const relay = () => ctl.abort(); signal?.addEventListener('abort', relay, { once: true });
      let done = false, partial = '', timers = [];
      const later = (ms, p) => timers.push(setTimeout(() => { if (!done) safe(onPhase, p); }, ms));
      const calm = () => { timers.forEach(clearTimeout); timers = []; };
      const stopped = new Promise((ok) => ctl.signal.addEventListener('abort', () => ok({ stop: true }), { once: true }));
      try {
        if (slot.state === 'pending') {
          const r = await Promise.race([slot.settled, stopped, new Promise((ok) => timers.push(setTimeout(ok, patienceMs)))]); calm();
          if (r?.stop) return fail('cancelled');
        }
        if (slot.state !== 'ready') return fail(slot.state);
        if (Date.now() < coolUntil) return fail('rate_limited', { waitMs: api.waitMs });
        const opts = { signal: ctl.signal, onText: (u) => {
          if (done || ctl.signal.aborted || typeof u?.text !== 'string') return;
          if (!partial) safe(onPhase, 'writing');
          partial = u.text; calm(); later(8000, 'stalled'); safe(onText, partial);
        } };
        if (tier) opts.modelTier = tier;
        if (fresh) opts.cache = false;
        safe(onPhase, 'thinking'); later(12000, 'slow'); later(45000, 'verySlow');
        const call = (async () => (json ? { value: await slot.ns.json(input, opts) } : await slot.ns(input, opts)))().then((r) => ({ r }), (e) => ({ e }));
        const out = await Promise.race([call, stopped]); // Stop is instant even if the platform is slow to notice
        if (out.stop) return fail('cancelled', { text: partial });
        if ('e' in out) {
          const code = codeOf(out.e, NEXT), e = out.e ?? {};
          log(code, typeof e.message === 'string' ? e.message : '');
          if (NEXT[code] === 'hide') { off = true; onChange('off'); }
          if (code === 'rate_limited') { coolUntil = Date.now() + (e.reason === 'usage_limit' ? 15 * 60e3 : 30e3); onChange('resting'); }
          // 'refused' withdraws what was shown: text is '' so the caller clears it.
          return fail(code, { text: code === 'refused' ? '' : typeof e.text === 'string' ? e.text : partial, waitMs: code === 'rate_limited' ? api.waitMs : undefined });
        }
        if (json) {
          let value = out.r.value;
          if (check) try { value = check(value); } catch { value = null; }
          return value === null || value === undefined ? fail('bad_answer') : { ok: true, value };
        }
        const text = out.r?.text;
        return typeof text === 'string' && text.trim() ? { ok: true, text, truncated: out.r.truncated === true } : fail('empty_completion');
      } finally { done = true; calm(); signal?.removeEventListener('abort', relay); if (active === ctl) active = null; }
    },
  };
  return api;
}
function safe(fn, ...a) { try { fn?.(...a); } catch (e) { console.warn('callback failed', e); } }

// Town crier. The words must always be on screen too. Never fall back to speechSynthesis: that would override a viewer who turned speech off.
export function createCrier({ claude = host, onSpeaking = () => {}, onChange = () => {} } = {}) {
  let off = false, coolUntil = 0, viewerStopped = false, owned = false, soundOn = true;
  const slot = acquire('tts', claude, () => {
    try { slot.ns?.onState((s) => { if (s?.reason === 'viewer_stopped') viewerStopped = true; onSpeaking(s?.state === 'speaking'); }); } catch { /* no icon */ }
    onChange(api.status);
  });
  const api = {
    get status() { return off ? 'off' : slot.state; },
    settled: slot.settled,
    get platformButton() { return owned; },
    // Give the platform a place for its own sound button. Where it draws one, hide ours.
    async mount(el, tone = 'light') {
      await slot.settled;
      try { owned = (await slot.ns?.soundButton?.(el, { tone })) === true; if (owned) { soundOn = false; slot.ns.onSound?.((s) => { soundOn = s?.on === true; }); } } catch { owned = false; }
      return owned;
    },
    // clicked: true when this comes straight from the viewer's press. Call it in the handler, before any await.
    async say(what, { voice, clicked = false } = {}) {
      const fail = (code, extra) => ({ ok: false, code, next: TTS_NEXT[code] ?? 'local', ...extra });
      if (off || slot.state !== 'ready') return fail(off ? 'not_granted' : slot.state);
      if (clicked) viewerStopped = false;
      if (viewerStopped) return fail('stopped', { reason: 'viewer_stopped' });
      if (Date.now() < coolUntil) return fail('rate_limited', { waitMs: coolUntil - Date.now() });
      if (owned && !soundOn && !clicked) return fail('stopped', { reason: 'sound_off' });
      const lines = splitLines(what, voice);
      if (!lines.length) return fail('invalid_argument');
      try { const r = await slot.ns.speak(lines, { language: 'en' }); return { ok: true, playedMs: r?.playedMs ?? 0 }; }
      catch (e) {
        const code = codeOf(e, TTS_NEXT);
        if (TTS_NEXT[code] === 'hide') { off = true; onChange('off'); }
        if (e?.reason === 'viewer_stopped') viewerStopped = true;
        if (code === 'rate_limited') coolUntil = Date.now() + (Number(e.retryAfterMs) || 60e3);
        return fail(code, { reason: e?.reason });
      }
    },
    async stop() { try { await slot.ns?.stop(); } catch { /* already gone */ } },
  };
  return api;
}
export function splitLines(what, voice, max = 1900) { // the platform takes 2,000 characters a line, 100 lines
  const out = [];
  for (const l of Array.isArray(what) ? what : [{ text: what }]) {
    let t = String(l?.text ?? '').trim();
    while (t) {
      let cut = t.length;
      if (cut > max) { const h = t.slice(0, max), s = Math.max(h.lastIndexOf('. '), h.lastIndexOf('! '), h.lastIndexOf('? ')); cut = s > 0 ? s + 1 : h.lastIndexOf(' ') > 0 ? h.lastIndexOf(' ') : max; }
      out.push({ text: t.slice(0, cut).trim(), voice: l?.voice ?? voice ?? 'rounded' }); t = t.slice(cut).trim();
    }
  }
  return out.slice(0, 100);
}
