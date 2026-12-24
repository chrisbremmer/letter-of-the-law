// The simulation's end of the messages in CONTRACTS section 9. It registers itself when it runs in a worker; if none can start,
// shell/host-client.js calls createHost() on the page and the same code runs there, giving way more often. In Node, tests call it too.
// Nothing here decides anything about the town. It says whose turn it is, checks what it is sent, and hands the work to sim/term.js.
//
// WHO GOES FIRST. A job is a generator that yields true at the end of a day. Between two pieces of work the worker lets messages in:
//   quick   at once, whatever else is going on. A newer `read` answers for the older ones still waiting: those fail with 'superseded'
//   turn    in the order sent, after boot. They put any long job off
//   long    when nothing else waits. `seal` drops the ones left over from the week before: they fail with 'cancelled'
import { createTerm } from './term.js';
import { makeTown } from './engine.js';
import { buffers } from './playback.js';
import { runs } from './features.js';
import { translate, factsOf } from './translate.js';
import { inheritedFor, isFirstTerm } from './problems.js';
import { fromShort, validateRule } from '../clerk/rules.js';
import { createClerk } from '../clerk/clerk.js';
import { able, change, choices } from '../clerk/builder.js';

const TURN = new Set(['monday', 'seal', 'letters', 'ending', 'resign']), LONG = new Set(['patches', 'warm', 'scheme']);
const OPENING_CHEST = 1600;        // what is in the chest once the pen has changed hands: known before the prologue is over
const now = () => globalThis.performance?.now() ?? 0;
const need = (ok, what) => { if (!ok) throw new Error(`the worker was sent ${what}`); };
const isText = (s) => typeof s === 'string' && s.length <= 4000, isRule = (r) => r !== null && typeof r === 'object' &&
  !validateRule(r).length;

/** post(message, transfer) sends to the page. page: true when this runs on the page itself. Returns the handler for { id, op, args }. */
export function createHost(post, { page = false } = {}) {
  let term = null, code = 0, booting = false, replaying = false, sunday = false, looked = false, running = false;
  const quick = [], turns = [], longs = [];
  const answer = (id, value, transfer) => { if (id !== undefined) post({ id, ok: true, value }, transfer); };
  const refuse = (id, e) => { if (id !== undefined) post({ id, ok: false, error: String(e?.message ?? e) }); };

  // ---- the clerk's desk ----------------------------------------------------------------------------------------------------
  /** The town's figures. While the prologue runs they are of the wrong day, so whoever looks at one has to ask again later. */
  function facts() {
    const f = factsOf(term.town); if (!booting) return f;
    const o = { day: f.day, chest: OPENING_CHEST };
    for (const k of ['price', 'rent', 'wage', 'blocks']) Object.defineProperty(o, k, { enumerable: true, get: () => { looked = true;
      return f[k]; } });
    return o;
  }
  const clerk = createClerk({ runs, translate, facts });
  /** What stands in the book. During the prologue it is already known which law the player will find there. */
  function ctx() {
    if (!booting) return term.ctx();
    const { typed, short } = inheritedFor(code); return { book: [{ id: 'L0', text: typed, rules: fromShort(short) }],
      problem: isFirstTerm(code) ? 'rats' : null, week: 1 };
  }

  // ---- quick jobs ------------------------------------------------------------------------------------------------------------
  const OPS = {
    read({ text }) { need(isText(text), 'no text to read'); return clerk.read(text, ctx()); },
    take({ reply, text }) { need(isText(text), 'no text'); return clerk.take(reply, text, ctx()); },
    rules({ rules = [], changes = [], text = '', via = 'ticket' }) {
      need(Array.isArray(rules) && Array.isArray(changes) && isText(text) && typeof via === 'string', 'no rules');
        return clerk.fromRules(rules, changes, text, via, ctx()); },
    choices({ rule, slot }) { need(isRule(rule) && typeof slot === 'string', 'no rule'); return choices(rule, slot, engine()); },
    change({ rule, slot, value }) {
      need(isRule(rule) && typeof slot === 'string', 'no rule'); const x = change(rule, slot, value, engine());
      return { ...x, reading: clerk.fromRules([x.rule], [], '', 'builder', ctx()) }; },
    /** The town as it was on Monday morning, for as long as the week that followed is on stage. */
    about({ who }) { need(Number.isInteger(who) && who >= 0 && who < 203, 'nobody');
      return (sunday && term.before ? term.before : term.town).about(who); },
    history: () => term.history(),
    debug({ what }) {
      if (what === 'hash') return term.town.hash(); if (what === 'week') return term.week;
      if (what === 'state') return { code, week: term.week, day: term.town.day, purse: term.town.treasury, trust: term.town.trust(),
        over: term.over, waiting: turns.length + longs.length };
      throw new Error(`debug: nothing is known about ${what}`); },
  };
  const engine = () => able(runs, translate, facts());
  /** True when it is done, one way or the other. False when its answer has to wait for the end of the prologue. */
  function doQuick({ id, op, args }) {
    try {
      if (!term) { if (booting) return false; throw new Error(`${op}: no town yet`);
        } if (booting && (replaying || op === 'history')) return false;
      looked = false; const value = OPS[op](args); if (booting && looked) return false; answer(id, value);
    } catch (e) { if (booting && looked) return false; refuse(id, e); }
    return true;
  }

  // ---- jobs that take their time ---------------------------------------------------------------------------------------------
  /** trials: the page can take the late records of a week, so each week is tried again without its laws. Bots do without. */
  function* boot({ code: c, history = [], trials = false }) {
    let days = 0;
    try {
      need(Number.isInteger(c) && c >= 1000 && c <= 9999, 'no town code');
        need(Array.isArray(history) && history.length <= 10, 'no history');
      term = createTerm({ code: c, history, trials: trials === true }); code = c; replaying = history.length > 0; sunday = false;
      const it = term.booting();
      for (let x = it.next(); ; x = it.next()) { if (x.done) { post({ push: 'progress', done: 1 }); return x.value; }
        if (x.value) post({ push: 'progress', done: Math.min(0.99, ++days / term.days) }); yield x.value; }
    } catch (e) { term = null; throw e; } finally { booting = false; }
  }
  function* seal({ sheet = null }) {
    let ms = 0; const it = term.sealing(sheet);
    for (;;) { const t = now(), x = it.next(); ms += now() - t; if (!x.done) { yield x.value; continue; }
      sunday = true; x.value.ms = Math.round(ms);
      // The week without each of its laws comes first, for UP and PAID FOR BY on the cards. Then the holes in this week's law are looked
      // into before anybody asks, the first stop's first.
      if (term.due) longs.push({ op: 'again', args: {} });
      for (const s of x.value.stops) if (s.guilt) longs.push({ op: 'patches', args: { stopId: s.id }, first: !longs.some((j) => j.first) });
      return x.value; }
  }
  /**
   * Last week once more without each law on its cards. A card that can now say more is sent to the page, with the records that prove it.
   * Those that changed no card come with Monday or with the ending, as `late`.
   */
  function* again() {
    while (term.due) { const mine = term, seen = new Set(term.late?.events.map((e) => e.id)), better = yield* term.trying();
      if (term !== mine) return;
      const x = term.late, events = x ? x.events.filter((e) => !seen.has(e.id)) : [];
      for (const stop of better) post({ push: 'stop', week: x.week, stop, events }); }
  }
  /** Before anything that speaks of the week as a whole, its records have to be complete: the paper must not depend on a quick machine. */
  function* whole(get) { yield* again(); return get(); }
  function* monday() {
    yield* again();
    // The clerk's better laws lie on the desk on Monday, so the first of them has to be ready.
    for (let i = longs.findIndex((j) => j.first); i >= 0; i = longs.findIndex((j) => j.first)) { const [j] = longs.splice(i, 1);
      try { yield* term.mending(j.args.stopId); } catch { /* it is offered without */ } yield true; }
    const value = term.monday(); sunday = false; return value;
  }
  function* warm() { clerk.warm(); yield true; const town = makeTown({ seed: 1 }); for (let s = 1; s <= 24; s++) { town.stepSlot();
    yield s % 12 === 0; } }
  const JOBS = { boot, seal, monday, warm,
    again, *letters() { return term.letters(); }, *ending() { return yield* whole(term.ending); },
      *resign() { return yield* whole(term.resign); },
    *patches({ stopId }) { need(isText(stopId), 'no stop'); return yield* term.mending(stopId); },
    *scheme({ pairs, sheet = null }) { need(Array.isArray(pairs) && pairs.length <= 3, 'no scheme'); return yield* term.scheme({ pairs,
      sheet }); } };

  // ---- whose turn it is --------------------------------------------------------------------------------------------------------
  const next = () => (turns.length ? turns : longs.length ? longs : null);
  /** One piece of the job in front: a day of the town, or on the page two slots of it. Then everybody else may speak. */
  function work() {
    const list = next(), job = list[0];
    try {
      if (!job.it) { if (!term && job.op !== 'boot' && job.op !== 'warm') throw new Error(`${job.op}: no town yet`);
        job.it = JOBS[job.op](job.args); }
      for (let n = 0; ;) { const x = job.it.next();
        if (x.done) { drop(list, job); answer(job.id, x.value, job.op === 'seal' && !page ? buffers(x.value.play) : undefined); break; }
        if (x.value || (page && ++n >= 2)) break; }
    } catch (e) { drop(list, job); refuse(job.id, e); }
  }
  const drop = (list, job) => { const i = list.indexOf(job); if (i >= 0) list.splice(i, 1); };
  const breathe = () => new Promise((go) => setTimeout(go, 0));
  async function pump() {
    if (running) return; running = true;
    try {
      for (;;) {
        const waiting = []; while (quick.length) { const j = quick.shift(); if (!doQuick(j)) waiting.push(j); } quick.unshift(...waiting);
        if (!next()) break; work(); await breathe(); }
    } finally { running = false; }
  }

  function handle(m) {
    const { id, op, args = {} } = m ?? {}, job = { id, op, args: args ?? {} };
    if (typeof op !== 'string' || op === 'again' || !(Object.hasOwn(OPS, op) || Object.hasOwn(JOBS, op)) ||
      typeof job.args !== 'object') { refuse(id,
      `the worker does not know ${op}`); return; }
    if (op === 'boot') {                                          // a new town: nothing that was asked of the old one matters now
      for (const l of [quick, turns, longs]) for (const j of l.splice(0)) refuse(j.id, 'cancelled'); booting = true; replaying = false;
        term = null; turns.push(job); }
    else if (Object.hasOwn(OPS, op)) {
      if (op === 'read') for (let i = quick.length - 1; i >= 0; i--) if (quick[i].op === 'read') refuse(quick.splice(i, 1)[0].id,
        'superseded');
      quick.push(job); }
    else if (TURN.has(op)) { if (op === 'seal') for (const j of longs.splice(0)) refuse(j.id, 'cancelled'); turns.push(job); }
    else if (LONG.has(op)) longs.push(job);
    setTimeout(pump, 0);
  }
  post({ push: 'ready' });
  return handle;
}

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  const handle = createHost((m, transfer) => globalThis.postMessage(m, transfer ?? [])); globalThis.onmessage = (e) => handle(e.data);
}
