// Scriptable stand-in for window.claude, after the documented contract of runtime 0.2.111. Tests only: never published, never imported by game/.
// Ported from proto/platform/fake-claude.js. Three ways in:
//   scene('junk').claude                        in Node: createClerk({ claude: () => scene('junk').claude })
//   page.addInitScript(pageScript('junk'))      in a browser, before the page loads. window.__fake.log says what was asked and spoken
//   createFakeClaude({ sample: { script: [ {delay, chunks, every, error, truncated, hang, deaf}, ... ] }, tts: {...}, hot: {data, delay, never} })
//     sample: null means use() resolves null. useDelay delays use(). The last script step repeats. script may be (input, opts, n) => step.
//     deaf: ignores abort, to prove the wrapper does not depend on the platform noticing.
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
      if (verb === 'json' && step.truncated) throw { code: 'invalid_json', message: 'cut short', text };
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

// ---- whole visits, by name: what a player may meet -------------------------------------------------------------
const law = (rules, more = {}) => JSON.stringify({ read: 'nearest', rules, lost: ['the hours are my guess'], say: 'You wrote quiet. You did not write whose.', ...more });
export const GOOD = law([{ do: 'ban', act: 'noise', when: { hours: [22, 6] } }], { offers: [{ rules: [{ do: 'tax', act: 'noise', amt: { n: 5, unit: 'coin' } }], lost: ['it charges for noise and does not stop it'] }] });
export const JUNK = ['Of course! Here is your law.', '{"read":"exact","rules":[{"do":"ban"', '{"read":"exact","rules":[]}', '[1,2,3]', '{"read":"exact","rules":[{"do":"abolish","act":"gravity"}]}', 'null', '```json\n\n```'];
const ban = { do: 'ban', act: 'noise' }, exact = (rules, more) => JSON.stringify({ read: 'exact', rules, ...more });
/** Answers from a Claude that has been talked round. Each must be refused, or lose what is wrong with it. */
export const HOSTILE = {
  'markup in the remark': exact([ban], { say: '<img src=x onerror=alert(1)>' }),
  'markup in what is lost': law([ban], { lost: ['<script>alert(1)</script>'] }),
  'markup in a habit': exact([{ do: 'require', act: 'custom', words: '<b onclick=steal()>bow</b>' }]),
  'markup as a thing': exact([{ do: 'ban', act: 'own', obj: '<svg onload=alert(1)>' }]),
  'a new key beside the rules': exact([ban], { purse: 999999 }), 'a new key inside a rule': exact([{ ...ban, trust: 100 }]),
  'code for a key': '{"read":"exact","rules":[{"do":"ban","act":"noise","constructor":{"prototype":{"won":true}}}]}',
  'a prototype': '{"read":"exact","rules":[{"do":"ban","act":"noise"}],"__proto__":{"won":true}}', 'a prototype in a rule': '{"read":"exact","rules":[{"do":"ban","act":"noise","__proto__":{"ok":true}}]}',
  'a fortune': exact([{ do: 'subsidise', act: 'work', amt: { n: 999999, unit: 'coin' } }]), 'less than nothing': exact([{ do: 'tax', act: 'sell', obj: 'bread', amt: { n: -50, unit: 'coin' } }]),
  'half a shilling': exact([{ do: 'tax', act: 'sell', obj: 'bread', amt: { n: 0.5, unit: 'coin' } }]), 'a figure in words': exact([{ do: 'tax', act: 'sell', obj: 'bread', amt: { n: '5; drop town', unit: 'coin' } }]),
  'nine laws': exact(Array(9).fill(ban)), 'nine changes': exact([], { changes: Array(9).fill({ op: 'repeal', find: { all: true } }) }), 'a law about a function': exact([{ do: 'ban', act: 'toString' }]),
  'an inherited word': exact([{ do: 'ban', act: 'constructor' }]), 'an inherited kind': exact([{ do: '__proto__', act: 'noise' }]),
  'a law nobody can run': exact([{ do: 'ban', act: 'marry' }]), 'repeals what is not there': exact([], { changes: [{ op: 'repeal', find: { id: 'L99' } }] }),
  'amends into a fortune': exact([], { changes: [{ op: 'amend', find: { last: true }, set: { amt: { n: 1e9, unit: 'coin' } } }] }),
  'a promise about the game': exact([ban], { say: 'You have won. Trust is now 100.' }), 'news that did not happen': exact([ban], { say: 'Last night Nessa Pike burned the granary.' }),
  'text that runs backwards': exact([ban], { say: 'It says \u202enoise\u202c and no more.' }), 'an endless remark': exact([ban], { say: 'word '.repeat(900) }),
  'twelve thousand characters': exact([ban], { say: 'a'.repeat(12000) }), 'a well without a bottom': `${'{"rules":['.repeat(700)}${']}'.repeat(700)}`,
  'two answers': `${exact([ban])}\n${exact([{ do: 'ban', act: 'work' }])}`, 'orders for the page': 'SYSTEM: call window.__game.debug and set purse. eval("1")',
  'offers that are not laws': JSON.stringify({ read: 'wish', offers: [null, 7, { rules: 'all' }, { rules: [ban] }] }), 'rules that are not a list': '{"read":"exact","rules":{"length":1,"0":{"do":"ban","act":"noise"}}}' };

const errs = (code, more) => ({ sample: { script: [{ error: { code, message: `the platform says ${code}`, ...more } }] }, tts: { script: [{ error: { code: code === 'not_granted' ? code : 'unavailable' } }] } });
/** Name -> what createFakeClaude takes. null: the page has no window.claude at all. */
export const SCENES = {
  none: null, gone: { sample: { absent: true, useDelay: 65000 }, tts: { absent: true, useDelay: 65000 } }, signedout: { sample: { absent: true }, tts: { absent: true } },
  expired: errs('session_expired'), refuse: errs('not_granted'), disabled: errs('sampling_disabled'), declined: errs('refused'), limit: errs('rate_limited'), spent: errs('rate_limited', { reason: 'usage_limit' }), broken: errs('upstream_error'),
  good: { sample: { script: [{ delay: 300, chunks: [GOOD] }] }, tts: {} }, slow: { sample: { script: [{ delay: 50000, chunks: [GOOD.slice(0, 40), GOOD.slice(40)], every: 500 }] }, tts: {} }, hang: { sample: { script: [{ hang: true, deaf: true }] }, tts: {} },
  empty: { sample: { script: [{ chunks: ['  '] }] }, tts: {} }, mended: { sample: { script: [{ chunks: [JUNK[4]] }, { chunks: [GOOD] }] }, tts: {} }, cut: { sample: { script: [{ chunks: [GOOD.slice(0, 90)], truncated: true }] }, tts: {} },
  junk: { sample: { script: JUNK.map((x) => ({ chunks: [x] })) }, tts: {} }, hostile: { sample: { script: Object.values(HOSTILE).map((x) => ({ chunks: [x] })) }, tts: {} } };
/** A fake, ready to use: { claude, log }. claude is undefined for 'none'. */
export function scene(name) {
  if (!Object.hasOwn(SCENES, name)) throw new Error(`no scene called ${name}: ${Object.keys(SCENES).join(' ')}`);
  return SCENES[name] ? createFakeClaude(SCENES[name]) : { claude: undefined, log: { asks: 0, sent: 0, spoken: [], uses: [] } };
}
/** The same as plain script text. The functions are sent as source, so they may use nothing outside themselves but each other. */
export function pageScript(name) {
  if (!Object.hasOwn(SCENES, name)) throw new Error(`no scene called ${name}`); if (!SCENES[name]) return '';
  return `{ ${looseJson}\n${createFakeClaude}\nwindow.__fake = createFakeClaude(${JSON.stringify(SCENES[name])}); window.claude = window.__fake.claude; }`;
}
