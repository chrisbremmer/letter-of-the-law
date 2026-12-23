// Scriptable stand-in for window.claude, following the documented contract of runtime 0.2.111. Tests only: do not ship it.
//   const fake = createFakeClaude({ sample: { script: [ {delay, chunks, every, error, truncated, hang, deaf}, ... ] }, tts: {...}, hot: {data, delay, never} })
//   sample: null means use() resolves null. useDelay delays use(). The last script step repeats. script may be (input, opts, n) => step.
//   deaf: ignores abort, to prove the wrapper does not depend on the platform noticing.
export function createFakeClaude({ sample = null, tts = null, ui = null, hot = null } = {}) {
  const log = { asks: 0, sent: 0, aborted: 0, spoken: [], uses: [], running: 0 }, cache = new Map(), memo = new Map();
  const sleep = (ms, signal) => new Promise((ok, no) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); no({ code: 'cancelled', message: 'aborted' }); }, { once: true });
  });
  const bad = (code, message, extra) => Promise.reject({ code, message, ...extra });
  const stepOf = (cfg, input, opts, n) => (typeof cfg.script === 'function' ? cfg.script(input, opts, n) : cfg.script?.[Math.min(n, cfg.script.length - 1)]) ?? { chunks: ['ok'] };

  async function run(cfg, input, opts = {}, verb) {
    const n = log.asks++;
    if (Object.prototype.toString.call(opts) !== '[object Object]') return bad('invalid_request', 'options must be a plain object');
    const turns = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
    if (!Array.isArray(turns) || !turns.length || turns[0].role !== 'user' || turns.at(-1).role !== 'user' || turns.some((t) => !t.content || !/^(user|assistant)$/.test(t.role))) return bad('invalid_request', 'bad input');
    if (opts.signal !== undefined && !(opts.signal instanceof AbortSignal)) return bad('invalid_request', 'signal must be an AbortSignal');
    if (opts.modelTier !== undefined && !/^(quick|default|complex|inherit)$/.test(opts.modelTier)) return bad('invalid_request', 'unknown modelTier');
    if (new TextEncoder().encode(turns.map((t) => t.content).join('')).length > 262144) return bad('prompt_too_large', 'over 256 KiB');
    await Promise.resolve(); // the request leaves on the next microtask
    if (opts.signal?.aborted) return bad('cancelled', 'aborted before sending');
    const key = JSON.stringify([verb, turns, opts.modelTier]), hit = opts.cache !== false && cache.get(key);
    const step = hit || stepOf(cfg, input, opts, n), signal = step.deaf ? undefined : opts.signal;
    if (!hit) log.sent++;
    let text = '', shown = false; log.running++;
    const emit = (delta) => { text += delta; if (text.trim() && !opts.signal?.aborted) { const d = shown ? delta : text; shown = true; try { opts.onText?.({ text, delta: d }); } catch (e) { console.warn(e); } } };
    try {
      if (hit) { await sleep(0, signal); emit(step.chunks.join('')); } else {
        await sleep(step.delay ?? 0, signal);
        if (step.hang) await new Promise((_, no) => signal?.addEventListener('abort', () => no({ code: 'cancelled', message: 'aborted' })));
        for (const c of step.chunks ?? []) { emit(c); await sleep(step.every ?? 0, signal); }
        if ('error' in step) { const e = step.error; if (e && typeof e === 'object' && shown && e.code !== 'refused') throw { text, ...e }; throw e; }
      }
      if (!text.trim()) throw { code: 'empty_completion', message: 'no text' };
      let value;
      if (verb === 'json') try { value = looseJson(text); } catch { throw { code: 'invalid_json', message: 'no JSON', text }; }
      if (opts.cache !== false) cache.set(key, step);
      return verb === 'json' ? value : { text, truncated: step.truncated === true, modelTierApplied: opts.modelTier ?? 'default' };
    } catch (e) { if (e?.code === 'cancelled') { log.aborted++; throw shown ? { ...e, text } : e; } throw e; } finally { log.running--; }
  }
  function makeSample(cfg) {
    const f = (input, opts) => run(cfg, input, opts, 'text');
    f.json = (input, opts) => run(cfg, input, opts, 'json');
    f.limits = async () => ({ maxPromptBytes: 262144, modelTiers: ['default', 'complex', 'quick'] });
    return Object.freeze(f);
  }
  function makeTts(cfg) {
    const subs = new Set(), sounds = new Set(); let cur = null, n = 0, sound = false;
    const tell = (state, reason) => subs.forEach((h) => h(reason ? { state, reason } : { state }));
    const end = (reason) => { if (cur) { const c = cur; cur = null; clearTimeout(c.t); c.no({ code: 'stopped', reason, message: reason }); tell('idle', reason); } };
    const speak = (what) => new Promise((ok, no) => {
      const lines = typeof what === 'string' ? [{ text: what }] : what, step = cfg.script?.[Math.min(n++, cfg.script.length - 1)] ?? {};
      if (!Array.isArray(lines) || !lines.length || lines.length > 100 || lines.some((l) => !l.text?.trim() || l.text.length > 2000)) return no({ code: 'invalid_argument', message: 'bad text' });
      if (step.error) return no(step.error);
      if (cfg.platformButton && !sound) return no({ code: 'stopped', reason: 'interrupted', message: 'sound is off' });
      end('replaced'); log.spoken.push(...lines); tell('starting');
      const ms = step.ms ?? 50; cur = { no, t: setTimeout(() => { tell('speaking'); cur.t = setTimeout(() => { cur = null; tell('idle', 'completed'); ok({ playedMs: ms }); }, ms); }, 5) };
    });
    return Object.freeze({ speak, add: speak, stop: async () => end('stopped'), pause: async () => {}, resume: async () => {}, setRate: async () => {}, active: () => !!cur,
      voices: async () => ['buttery', 'airy', 'glassy', 'rounded'], onState: (h) => (subs.add(h), () => subs.delete(h)), onLine: () => () => {}, onPosition: () => () => {},
      soundButton: async () => cfg.platformButton === true, mute: async () => {}, onSound: (h) => (sounds.add(h), () => sounds.delete(h)),
      __viewerStop: () => end('viewer_stopped'), __sound: (on) => { sound = on; sounds.forEach((h) => h({ drawn: true, on })); } });
  }
  const make = { sample: sample && (() => makeSample(sample)), tts: tts && (() => makeTts(tts)), ui: ui && (() => Object.freeze({ ...ui })) }, cfgs = { sample, tts, ui };
  const claude = { use(name) {
    log.uses.push(name);
    if (!memo.has(name)) memo.set(name, sleep(cfgs[name]?.useDelay ?? 0).then(() => (cfgs[name]?.absent ? null : make[name]?.() ?? null)));
    return memo.get(name);
  } };
  let snap = null;
  if (hot) claude.hot = Object.freeze({ data: hot.data ?? {}, snapshot: (f) => { snap = f; }, ready: (f) => { if (!hot.never) setTimeout(() => f(hot.data ?? {}), hot.delay ?? 0); } });
  return { claude: Object.freeze(claude), log, takeSnapshot: () => (snap ? JSON.parse(JSON.stringify(snap())) : undefined) };
}
export function looseJson(t) {
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(t)?.[1], a = t.search(/[{[]/), b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  for (const s of [t, fence, a >= 0 && t.slice(a, b + 1)]) if (s) try { return JSON.parse(s); } catch { /* next */ }
  throw new Error('no JSON');
}
