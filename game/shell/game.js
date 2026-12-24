// The game's state machine: which screen is up, what the player may do there, and what a save holds. No DOM, no three.js, no timers.
// The browser (main.js), the bots and the tests all drive this same controller. CONTRACTS sections 12.1, 14 and 16.
import { createLog } from '../sim/records.js';
import { ACTIONS } from '../sim/data.js';
import { check as checkClaim, rows } from '../story/claims.js';
import { sunday as reckon } from '../story/stops.js';
import { findLaws } from '../clerk/rules.js';
import { createHostClient } from './host-client.js';
import { createSaves } from './save.js';
import { randomTown } from './town-code.js';

const ALL = 400, WHOLE = 170, DODGING = 8, READ = ['reading', 'offers', 'change'], WRITING = ['writing', ...READ], WEEK = ['playing', 'card', 'sunday'];
/** The hour of a stop on the week's clock, 0 to 83. */
const slotOf = (stop, play) => (stop.slot >= 12 || stop.day === undefined ? stop.slot : (stop.day - play.firstDay) * 12 + stop.slot);
const RECOPIED = 'The archive has been recopied. Some details may differ.';
const JAMMED = 'That law jammed the machinery. It is back on your desk, unsealed.';
/** What is printed when the press breaks: the masthead, the verdict and the statute book, which the page has without it. */
const BLANK = { headline: null, lead: null, pairs: [], best: null, correction: null, ads: [], verdict: null, hook: null, later: [], shot: null,
  copyText: '' };
const EMPTY = { screen: 'curtain', code: null, week: 1, of: 5, monday: null, draft: '', reading: null, offer: null, result: null,
  stops: [], stop: 0, sunday: null,
  letters: [], paper: null, ending: null, busy: null, slot: null, panel: null,
  claude: 'off',            // 'off' | 'ready' | 'thinking' | 'slow' (offer the clerk's own book) | 'slip': his answer lies beside the sheet
  slip: null,               // the reading Claude gave, until it is used or withdrawn
  pinned: null,             // a tested patch picked during the week, waiting for Monday: { text, sheet }
  progress: 0,              // 0..1 while a town is being founded or replayed
  note: null,               // one line the player should see once
  fault: null };            // { op, text } when the simulation failed: the recovery curtain, and then recover()

/**
 * host: createHostClient(). saves: createSaves(). claude: { status, consult(question) }, or lend() it later. In week one he is offered only where the clerk has no reading.
 * check is for tests. opening: every new town begins with the film, unless begin() is told otherwise. Nothing happens until begin().
 * edition: a function that loads story/paper.js. Without it, as for the bots, no newspaper is set.
 * trials: the worker also lives each week without its laws, for UP and PAID FOR BY. Bots do without: it costs up to three weeks a week.
 */
export function createGame({ host, saves, claude = null, now = () => performance.now(), check = checkClaim, opening = false,
  trials = false, edition = null }) {
  let S = Object.freeze({ ...EMPTY, settings: saves.settings });
  let log = createLog([]), older = null, prologue = [], weeks = [], history = [], hashes = [], sim = '', live = null, printed = [];
  let life = 0, asked = 0, opened = 0, loaded = false, waiting = null, cried = false, typed = false, spared = null, jams = 0;
  const hears = new Set(), stats = { badClaims: 0, errors: 0, bad: [], faults: [], firstConsequenceMs: null, afterSealMs: null };
  let sealedAt = 0, have = [], call = null, tried = null;

  // ---- state and saves -----------------------------------------------------------------------------
  function set(patch) {
    const moved = patch.screen && patch.screen !== S.screen;
    if (moved && !READ.includes(patch.screen)) hangUp();
    S = Object.freeze({ ...S, ...(moved ? { panel: null } : {}), ...patch }); if (!call && !S.slip) offerClaude();
    if (moved && patch.screen !== 'curtain') keep();
    if (moved && patch.screen === 'ending' && edition) print();
    for (const fn of [...hears]) { try { fn(S); } catch (e) { slip(`listener: ${e?.message}`); } }
    return S;
  }
  const slip = (why) => { stats.errors++; if (stats.faults.length < 40) stats.faults.push(String(why)); };
  function record() {
    // A week that has come but is still behind the sealing scene is already history, so it is saved as playing.
    const screen = S.screen === 'sealing' && S.result ? 'playing' : S.screen;
    return { v: 1, sim, code: S.code, screen, stop: S.stop, draft: S.draft, reading: S.reading?.sheet ?? null, pin: S.pinned, history,
      hashes, reruns: [], live, ended: S.ending, letters: S.letters.length };
  }
  const keep = () => { if (S.code !== null && S.screen !== 'curtain') saves.put(record()); };
  function fail(op, e) { slip(`${op}: ${e?.message ?? e}`); return set({ busy: null, fault: { op, text: String(e?.message ?? e) } }); }

  /** Only claims that the log still proves are shown (section 8.4). The rest are left out and counted. */
  function vet(claim) {
    if (!claim) return null;
    let r; try { r = check(claim, log); } catch (e) { r = { ok: false, bad: [String(e?.message ?? e)] }; }
    if (r.ok) { printed.push(claim); return claim; }
    stats.badClaims++; if (stats.bad.length < 40) stats.bad.push(`${claim.line}: ${r.bad?.[0] ?? ''}`); return null;
  }
  const vetCounters = (c) => (c?.causes ? { ...c, causes: Object.fromEntries(Object.entries(c.causes).map(([k, list]) => [k,
    list.filter((x) => vet(x.claim))])) } : c);
  const vetMonday = (m) => ({ ...m, counters: vetCounters(m.counters) });
  const vetStops = (stops) => stops.map((s) => ({ ...s, card: { ...s.card, who: vet(s.card.who), did: vet(s.card.did),
    up: vet(s.card.up), paidBy: vet(s.card.paidBy) } })).filter((s) => s.card.who && s.card.did);

  // ---- a town: from the start, or from a save ---------------------------------------------------------
  /** Founds the town, or rebuilds it from the player's own laws. The curtain stays down until this and `loaded` are both done. */
  async function begin({ code, save = null, note = null, film = opening }) {
    const mine = ++life; asked++; opened++; if (save?.code !== code) save = null;
    log = createLog([]); older = null; prologue = []; weeks = []; history = []; hashes = []; printed = []; waiting = null; cried = false;
    spared = null; live = save?.live ?? null;
    typed = Boolean(save?.draft);
    set({ ...EMPTY, code, settings: S.settings, busy: 'boot', draft: save?.draft ?? '', pinned: save?.pin ?? null, note });
    const past = save?.history ?? [], back = save?.screen ?? 'curtain', resigned = save?.ended?.how === 'resigned';
    // Between a seal and the next Monday the last week is sealed again instead of replayed. Then its own Monday, its cards and its
    // patches all come back.
    const again = past.length > 0 && !resigned && [...WEEK, 'letters', 'ending'].includes(back);
    try {
      const start = await host.send('boot', { code, history: again ? past.slice(0, -1) : past, trials }); if (mine !== life) return S;
      sim = start.simVersion; have = start.have ?? []; prologue = start.prologue; weeks = [...start.weeks]; history = past.slice(0, weeks.length);
      hashes = weeks.map((w) => w.hash);
      log = createLog([...prologue, ...weeks.map((w) => w.log)]);
      let to = { screen: film && !save ? 'opening' : 'problem' };
      if (weeks.at(-1)?.over) to = await finish();
      else {
        const monday = await newWeek(); if (mine !== life) return S;
        S = Object.freeze({ ...S, monday, week: monday.week, of: monday.of });
        if (resigned) to = { screen: 'ending', ending: await closing('resign') };
        else if (again) to = await relive(past.at(-1), back, save);
        else if (back === 'sealing') to = { screen: 'sealing', reading: save.reading && await rebuild(save.reading) };
        else if (WRITING.includes(back)) to = await desk(save);
      }
      if (mine !== life) return S;
      const differ = (save?.hashes ?? []).some((h, i) => h !== hashes[i]);
      waiting = { ...to, note: differ ? RECOPIED : S.note }; S = Object.freeze({ ...S, busy: null, progress: 1 });
      return loaded ? raise() : set({});
    } catch (e) { return mine === life ? fail('boot', e) : S; }
  }
  async function raise() {
    const to = waiting; waiting = null;
    if (to.screen !== 'sealing') return set(to);
    // the page closed between the seal and the week
    S = Object.freeze({ ...S, ...to, screen: 'curtain' }); return seal(to.reading?.sheet ?? null);
  }
  const rebuild = async (sheet) => restore(await host.send('rules', { rules: sheet.rules, changes: sheet.changes, text: sheet.typed,
    via: sheet.via }), sheet);
  /** The worker reads a ready-made sheet from its rules alone, so what only the sheet knew is put back. */
  const restore = (r, sheet) => (r.sheet ? { ...r, sheet: { ...r.sheet, typed: sheet.typed, toWit: sheet.toWit ?? r.sheet.toWit ?? null,
    keepBoth: sheet.keepBoth === true } } : r);
  async function desk(save) {
    try {
      if (save.reading) { const reading = await rebuild(save.reading); return { screen: screenOf(reading), reading }; }
      if (save.screen === 'offers') { const reading = await host.send('read', { text: save.draft });
        return { screen: screenOf(reading), reading }; }
    } catch (e) { slip(`desk: ${e?.message}`); }
    return { screen: 'writing' };
  }
  async function relive(last, back, { stop, letters: unread }) {
    const mine = life, result = await host.send('seal', { sheet: last.sheet }); if (mine !== life) return null;
    take(result, last);
    const at = { result: weeks.at(-1), stops: S.stops, stop: Math.max(0, Math.min(S.stops.length, Number(stop) || 0)), slot: null };
    // the counters show the hour on stage, and until the director reports it this is the hour of the card, or of the last one seen
    const by = at.stops[back === 'card' ? at.stop : at.stop - 1]; if (by && ['playing', 'card'].includes(back)) at.slot = slotOf(by, at.result.play);
    if (back === 'playing') return { ...at, screen: 'playing' };
    if (back === 'card') return { ...at, screen: at.stop < at.stops.length ? 'card' : 'playing' };
    if (back === 'sunday') return { ...at, screen: 'sunday', sunday: tally() };
    // those already read stay read
    const all = back === 'letters' ? await post() : [], letters = unread > 0 ? all.slice(-unread) : all;
    return letters.length ? { ...at, screen: 'letters', letters } : onwards();
  }
  /** After a failure: a fresh worker, and the town rebuilt from what is in memory. A law that jams it twice goes back to the desk. */
  function recover() {
    if (!S.fault) return Promise.resolve(S);
    const code = S.code, save = S.screen === 'curtain' ? saves.get(code) : record(); let note = null;
    if (S.fault.op === 'seal' && ++jams > 1 && save) { save.screen = save.reading ? 'reading' : 'writing'; note = JAMMED; }
    host.restart(); return begin({ code, save, note });
  }

  // ---- the week ------------------------------------------------------------------------------------------
  /** Records that came after their week: what the same week looked like without a law. They must be in the log before a card quotes them. */
  function later(late) {
    const w = late?.events?.length ? weeks.find((x) => x.week === late.week) : null; if (!w) return;
    const have = new Set(w.log.events.map((e) => e.id)), more = late.events.filter((e) => !have.has(e.id)); if (!more.length) return;
    w.log = { ...w.log, events: [...w.log.events, ...more] }; log.add(w.log);
  }
  /** Asks for Monday, and takes in what comes with it. */
  async function newWeek() {
    const mine = life, m = await host.send('monday'), past = await host.send('history');
    if (mine === life) { later(m.late); if (Array.isArray(past) && past.length === weeks.length) history = past; }
    return vetMonday(m);
  }
  function take(result, past) {
    log.add(result.log); result = { ...result, before: vetCounters(result.before), after: vetCounters(result.after) }; older = null;
    weeks.push(result); hashes.push(result.hash); history.push(past);
    S = Object.freeze({ ...S, result, stops: vetStops(result.stops), stop: 0 });
  }
  async function seal(sheet) {
    const mine = life; asked++; cried = false; sealedAt = now();
    const own = !typed || !sheet || S.reading?.typed === S.draft;           // a different law, half typed, waits in the box until Monday
    set({ screen: 'sealing', busy: 'seal', result: null, stops: [], stop: 0, sunday: null, slot: null });
    try {
      const result = await host.send('seal', { sheet }); if (mine !== life) return S;
      take(result, { sheet, schemes: [], excused: null }); jams = 0; if (own && sheet) typed = false;
      S = Object.freeze({ ...S, busy: null, reading: null, offer: null, pinned: null, draft: own && sheet ? '' : S.draft }); keep();
      return cried ? set({ screen: 'playing' }) : set({});
    } catch (e) { return mine === life ? fail('seal', e) : S; }
  }
  function tally() {
    const s = reckon(weeks.at(-1), weeks.slice(0, -1));
    return { ...s, got: vet(s.got), best: vet(s.best), person: vet(s.person) };
  }
  const post = async () => (await host.send('letters')).filter((l) => !l.claim || vet(l.claim));
  const closing = async (op) => { const mine = life, e = await host.send(op); if (mine === life) { later(e.late); if (e.log) log.add(e.log); }
    return { ...e, counters: vetCounters(e.counters) }; };
  const finish = async () => ({ screen: 'ending', ending: await closing('ending') });
  async function onwards() {
    if (weeks.at(-1)?.over) return finish();
    const monday = await newWeek();
    return { screen: 'problem', monday, week: monday.week, of: monday.of, result: null, stops: [], stop: 0, sunday: null, letters: [],
      slot: null };
  }
  async function move(op, get) {
    const mine = life; set({ busy: op });
    try { const to = await get(); return mine === life ? set({ busy: null, ...to }) : S; } catch (e) { return mine === life ? fail(op, e)
      : S; }
  }

  // ---- the desk ------------------------------------------------------------------------------------------
  const screenOf = (r) => (!r.sheet ? 'offers' : r.status === 'change' ? 'change' : 'reading');
  /** Runs one question to the clerk. A newer question makes this one's answer worthless, and a failed one still leaves something to seal.
   * */
  async function ask(get, more = {}) {
    hangUp(); const mine = ++asked, l = life; spared = null; set({ busy: 'read' });
    let reading;
    try { reading = await get(); } catch (e) {
      if (mine !== asked || l !== life) return S;
      slip(`read: ${e?.message ?? e}`); if (more.offer !== undefined) return set({ busy: null });
      reading = { status: 'nothing', typed: S.draft, sheet: null, parts: [], figures: [], guesses: [], left: [], gap: '', absent: '',
        pictures: [], say: '',
        offers: S.monday.problem.tickets, did: [], same: null, source: 'shelf' };
    }
    return mine === asked && l === life ? set({ offer: null, ...more, busy: null, reading, screen: screenOf(reading) }) : S;
  }
  /** A ready-made law becomes the reading. The others stay behind Not what I meant. */
  function propose(offer, via, i = null, others = [], named = true) {
    const sheet = { ...offer.sheet, via: offer.sheet.via ?? via };
    if (!typed && named) S = Object.freeze({ ...S, draft: (sheet.typed || offer.text || '').slice(0, ALL) });
    return ask(async () => { const r = await rebuild(sheet); return r.did?.length ? r
      : { ...r, did: others.filter((o) => o !== offer).slice(0, 3) }; }, { offer: i });
  }
  function spare(law, on) {
    const r = S.reading, from = spared?.from ?? r?.sheet?.changes ?? [], out = new Set(spared?.out ?? []); if (!from.length) return S;
    if (on === false) out.delete(law); else out.add(law);
    const book = S.monday.book.filter((b) => !b.end), changes = !out.size ? from : from.flatMap((c) => {
      const { all, last, ...find } = c.find; return findLaws(c.find,
        book).filter((b) => !out.has(b.id)).map((b) => ({ ...c, find: { ...find, id: b.id } })); });
    // a sheet holds two changes at most, so this is refused
    if ((!changes.length && !r.sheet.rules.length) || changes.length > 2) return S;
    return ask(() => rebuild({ ...r.sheet, changes }), { offer: S.offer }).then((s) => { spared = { from, out }; return s; });
  }
  function mend({ stop, i, pinned }) {
    if (pinned) return S.pinned && WRITING.includes(S.screen) ? propose(S.pinned, 'mend') : S;
    const id = typeof stop === 'number' ? S.stops[stop]?.id : stop?.id ?? stop, tried = S.panel?.kind === 'mend' && S.panel.data;
    const list = tried || (S.monday?.mend ?? []).filter((m) => id == null || m.stop === id);
    if (i === undefined || i === null) return WEEK.includes(S.screen) ? open('mend', id ?? S.stops[S.stop]?.id) : S;
    const m = list[i]; if (!m) return S;
    if (WRITING.includes(S.screen)) return propose({ text: m.text, sheet: m.sheet }, 'mend');
    if (!WEEK.includes(S.screen)) return S;
    S = Object.freeze({ ...S, pinned: { text: m.text, sheet: m.sheet }, panel: null }); keep(); return set({});
  }

  /** The rule the sentence-builder works on: the sheet's first, or the first one the clerk offers (as in ui/tiles.js). */
  const onDesk = () => (S.reading?.sheet ? S.reading.sheet.rules[0]
    : S.reading?.offers?.find((o) => o.sheet.rules.length)?.sheet.rules[0]) ?? null;
  /** One word of the sentence is changed. The other rules on the sheet stay, and so do its changes to the book. */
  function build(slot, value) {
    const rule = onDesk(), { rules = [], changes = [], keepBoth = false } = S.reading?.sheet ?? {}; if (!rule || typeof slot !== 'string') return S;
    return ask(async () => {
      const x = await host.send('change', { rule, slot, value }); if (rules.length < 2 && !changes.length) return x.reading;
      const r = await host.send('rules', { rules: [x.rule, ...rules.slice(1)], changes, text: '', via: 'builder' });
      return r.sheet ? { ...r, sheet: { ...r.sheet, keepBoth } } : r;
    }, { offer: null, panel: null });
  }

  // ---- live Claude ---------------------------------------------------------------------------
  /** Whether the paper may mention him: in any week when the clerk could not read the law, from week two under his readings too.
   * Not where he is absent, and not twice for the same words. */
  function offerClaude() {
    const on = claude?.status === 'ready' && S.settings.claude !== false && (S.week > 1 || S.screen === 'offers')
      && !(READ.includes(S.screen) && tried === S.draft);
    if (S.claude !== (on ? 'ready' : 'off')) S = Object.freeze({ ...S, claude: on ? 'ready' : 'off' });
  }
  /** The question goes with the reading it was about. */
  function hangUp() {
    call?.abort(); call = null; if (S.slip || ['thinking', 'slow'].includes(S.claude)) S = Object.freeze({ ...S, slip: null, claude: 'off' });
  }
  async function consult() {
    if (S.claude !== 'ready' || !S.draft.trim() || S.busy) return S;
    const mine = call = new AbortController(), text = S.draft; tried = text; set({ claude: 'thinking' });
    const r = await claude.consult({ text, have, book: S.monday.book, signal: mine.signal, log: (code, why) => slip(`claude ${code}: ${why}`),
      onPhase: (p) => { if (call === mine && /slow/i.test(p)) set({ claude: 'slow' }); } });
    if (call !== mine) return S; call = null;
    if (r.ok) return set({ claude: 'slip', slip: r.reading });
    if (r.next === 'again' || r.next === 'later') tried = null;                       // the same words may well work the next time
    return set({});
  }

  // ---- the newspaper -------------------------------------------------------------------------------------
  /** The paper quotes eight words of a law. Here the player's words are printed whole, unless they would fill the page. */
  function exact(quoted) {
    const start = /^(.*\S)\s*(?:…|\.\.\.)$/s.exec(quoted ?? '')?.[1]; if (!start) return quoted;
    const whole = history.map((x) => x.sheet?.typed ?? '').concat((weeks.at(-1)?.book ?? []).map((l) => l.typed)).find((t) => t.startsWith(start));
    return whole && whole.length <= WHOLE ? whole.replace(/\s*\.\s*$/, '') : quoted;
  }
  /** Set once the ending is on the screen, because it takes a moment. A line the log does not bear out is not printed. */
  async function print() {
    const mine = life; let paper = null;
    try {
      const { ready, compose } = await edition(); await ready(); if (mine !== life || S.screen !== 'ending') return;
      const { ending } = S, p = compose({ log, book: weeks.at(-1)?.book ?? S.monday?.book ?? [], ending, code: S.code, weeks });
      const [headline, lead, best, correction, verdict, hook] = ['headline', 'lead', 'best', 'correction', 'verdict', 'hook'].map((k) => vet(p[k]));
      const pairs = p.pairs.map((x) => ({ ...x, wrote: exact(x.wrote), did: vet(x.did) }));
      paper = { ...p, headline, lead, best, correction, verdict, hook, pairs, ads: p.ads.map(vet).filter(Boolean),
        later: p.later.map(vet).filter(Boolean),
        copyText: p.pairs.reduce((t, x) => t.replace(x.wrote, () => exact(x.wrote)), p.copyText ?? '') };
      // the words for a friend were made from the same lines
      if ((p.headline && !headline) || pairs.some((x, i) => p.pairs[i].did && !x.did)) paper.copyText = '';
    } catch (e) { slip(`paper: ${e?.message ?? e}`); paper = BLANK; }
    if (mine === life && S.screen === 'ending') set({ paper });
  }

  // ---- panels --------------------------------------------------------------------------------------------
  const facts = (refs) => refs.flatMap((ref) => { try { const r = rows(log, ref); return r ? [{ ref, ...r }] : []; } catch (e) {
    slip(`rows ${ref}: ${e?.message}`); return []; } });
  const refsOf = (id) => (Array.isArray(id) ? id : typeof id === 'string' ? [id] : id?.refs ?? []);
  /** Up to the hour on stage and no further: the worker already knows how the week ends, and the card must not say. */
  function person(who, about) {
    const w = WEEK.includes(S.screen) ? S.result : null; if (!w) return { ...about, doing: null, dodging: null, today: null,
      log: log.person(who) };
    const p = w.play, slot = S.screen === 'sunday' ? p.slots - 1 : S.slot ?? 0, c = slot * p.P + who, day = Math.floor(slot / 12);
    const past = (e) => e.d < p.firstDay + day || (e.d === p.firstDay + day && e.s <= slot % 12);
    if (S.screen !== 'sunday') older ??= createLog([...prologue, ...weeks.slice(0, -1).map((x) => x.log)]);
    const seen = w.log.events.filter((e) => e.who === who && past(e)), why = seen.filter((e) => e.k === 'WHY').at(-1),
      idea = seen.filter((e) => e.k === 'IDEA').at(-1);
    const before = S.screen === 'sunday' ? log.person(who) : older.person(who);
    return { ...about, today: p.money[day * p.P + who] ?? null,
      doing: { act: ACTIONS[p.act[c]], spot: p.spot[c], at: p.at[c], good: p.good[c], other: p.other[c], flags: p.flags[c], slot },
      dodging: (p.flags[c] & DODGING) && why ? { law: why.law, act: why.act, change: why.change ?? null, from: idea?.from ?? null,
        ref: `E${why.id}` } : null,
      log: S.screen === 'sunday' ? before : { ...before, items: [...before.items, ...seen] } };
  }
  async function open(kind, id = null) {
    const get = { person: async () => person(id, await host.send('about', { who: id })),
      mend: () => host.send('patches', { stopId: id }), claim: () => facts(refsOf(id)), goose: () => facts(refsOf(id)),
      counter: () => facts(((S.screen === 'sunday' ? S.result.after
        : S.monday?.counters)?.causes?.[id] ?? []).flatMap((c) => c.claim?.refs ?? [])),
      tray: () => host.send('choices', { rule: onDesk(), slot: id }),
      book: () => null, residents: () => null, menu: () => null, built: () => null }[kind];
    if (!get || S.screen === 'curtain' || (kind === 'person' && !Number.isInteger(id))
      || (kind === 'tray' && (typeof id !== 'string' || !READ.includes(S.screen) || !onDesk()))) return S;
    const mine = ++opened; set({ panel: { kind, id, data: null, busy: true } });
    let data = null; try { data = await get(); } catch (e) { slip(`open ${kind}: ${e?.message ?? e}`);
      if (mine === opened) return set({ panel: null }); }
    return mine === opened ? set({ panel: { kind, id, data, busy: false } }) : S;
  }

  // ---- every action, and the screens that allow it ---------------------------------------------------------
  const WHERE = { loaded: ['curtain'], skip: ['opening'], write: ['problem'], next: ['card', 'sunday', 'letters'],
    reword: ['reading', 'offers', 'change'], leave: ['writing'], type: ['writing'], read: ['writing'],
    ticket: ['writing', 'offers'], offer: ['offers', 'reading', 'change'], did: ['reading', 'change', 'offers'],
      keepBoth: ['reading', 'change'], spare: ['change'], build: READ, consult: READ, useClaude: READ, seal: ['reading', 'change'],
    arrive: ['playing'], ended: ['opening', 'playing'], cried: ['sealing'], again: ['ending'],
      resign: ['problem', ...WRITING, ...WEEK, 'letters'], quit: ['problem', ...WRITING, ...WEEK, 'letters'] };
  // While these are under way, anything that would leave the screen is refused. A reading may always be asked again.
  const FIXED = ['seal', 'monday', 'boot', 'resign'], FREE = new Set(['type', 'open', 'close', 'set', 'loaded', 'cried']);
  const DO = {
    loaded: () => (waiting ? raise() : S),
    skip: () => set({ screen: 'writing' }), ended: () => (S.screen === 'opening' ? set({ screen: 'writing' })
      : set({ screen: 'sunday', sunday: tally(), slot: null })),
    write: () => (S.pinned ? propose(S.pinned, 'mend') : set({ screen: 'writing' })),
    reword: () => { asked++; return set({ screen: 'writing', reading: null, offer: null, busy: null }); },
    leave: () => { asked++; return seal(null); },
    type: ({ text }) => { const draft = String(text ?? '').slice(0, ALL); if (draft === S.draft) return S; typed = draft.trim() !== '';
      set({ draft }); saves.later(keep); return S; },
    read: () => ask(() => host.send('read', { text: S.draft })),
    ticket: ({ i }) => { const t = S.monday.problem.tickets; return t[i] ? propose(t[i], 'ticket', i) : S; },
    offer: ({ i }) => { const o = S.reading?.offers ?? []; return o[i] ? propose(o[i], 'offer', i, o) : S; },
    did: ({ i }) => { const o = S.reading?.did ?? []; return o[i] ? propose(o[i], 'did', i, o) : S; },
    keepBoth: ({ on }) => (S.reading?.sheet ? saveAfter(set({ reading: { ...S.reading,
      sheet: { ...S.reading.sheet, keepBoth: on !== false } } })) : S),
    spare: ({ law, on }) => spare(law, on), build: ({ slot, value }) => build(slot, value),
    consult, useClaude: () => { const reading = S.slip; if (!reading) { hangUp(); return set({}); }              // his own book will do
      hangUp(); asked++; spared = null; return set({ reading, offer: null, busy: null, screen: screenOf(reading) }); },
    mend,
    seal: () => (S.reading?.sheet && S.busy !== 'read' ? seal(S.reading.sheet) : S),
    cried: () => { cried = true; return S.result ? set({ screen: 'playing' }) : S; },
    arrive: ({ stop }) => {
      const i = typeof stop === 'number' ? stop : S.stops.findIndex((s) => s.id === (stop?.id ?? stop));
      if (!S.stops[i] || i < S.stop) return S;
      if (stats.firstConsequenceMs === null) { stats.firstConsequenceMs = Math.round(now());
        stats.afterSealMs = Math.round(now() - sealedAt); }
      return set({ screen: 'card', stop: i });
    },
    next: () => {
      if (S.screen === 'card') return set({ screen: 'playing', stop: S.stop + 1 });
      if (S.screen === 'letters' && S.letters.length > 1) return saveAfter(set({ letters: S.letters.slice(1) }));
      return move('monday', async () => { const letters = S.screen === 'sunday' ? await post() : []; return letters.length
        ? { screen: 'letters', letters } : onwards(); });
    },
    open: ({ panel, id }) => open(panel, id), close: () => { opened++; return S.panel ? set({ panel: null }) : S; },
    set: ({ key, value }) => { if (!(key in S.settings)) return S; saves.settings = { ...S.settings, [key]: value };
      return set({ settings: saves.settings }); },
    resign: () => { asked++; return move('resign', async () => ({ screen: 'ending', ending: await closing('resign') })); },
    /** Another town, from the middle of this one: no ending, no newspaper. */
    quit: ({ kind }) => DO.again({ kind }),
    again: ({ kind }) => { const code = kind === 'same' ? S.code : randomTown(kind === 'ten'); saves.drop(S.code);
      return begin({ code }); },
  };
  const saveAfter = (s) => { keep(); return s; };
  async function act(action) {
    const a = typeof action === 'string' ? { do: action } : action ?? {}, name = a.do;
    // even behind the recovery curtain, or it would never rise again
    if (name === 'loaded') loaded = true;
    if (!Object.hasOwn(DO, name) || S.fault || (WHERE[name] && !WHERE[name].includes(S.screen))
      || (FIXED.includes(S.busy) && !FREE.has(name))) return S;
    if (S.note && name !== 'loaded' && !FREE.has(name)) S = Object.freeze({ ...S, note: null });
    await DO[name](a); return S;
  }

  host.on((m) => {
    if (m.push === 'progress' && S.busy === 'boot') set({ progress: Math.max(S.progress, Math.min(1, Number(m.done) || 0)) });
    if (m.push === 'crashed' && !S.busy && !S.fault) fail('worker', m.text);
    // a card improved after the week was sent. An open card does not change
    if (m.push === 'stop') {
      later(m);
      const i = S.stops.findIndex((s) => s.id === m.stop?.id); if (i < 0 || m.week !== S.result?.week
        || (S.screen === 'card' && S.stop === i) || i < S.stop) return;
      const [better] = vetStops([m.stop]);
      if (better) S.result.stops = S.result.stops.map((s) => (s.id === better.id ? better : s));                  // the newspaper reads it there
      if (better) set({ stops: S.stops.map((s, k) => (k === i ? better : s)) });
    }
  });
  return {
    get state() { return S; }, get log() { return log; }, get weeks() { return weeks; }, get claims() { return printed; }, stats,
    on: (fn) => { hears.add(fn); return () => hears.delete(fn); },
    do: act, begin, recover,
    /** The director's clock, 0 to 84, for the day ribbon and the person card. Listeners hear of it once a slot. */
    at(slot) { if (!(slot >= 0)) return; const s = Math.max(0, Math.min(83, Math.floor(slot))); if (s !== S.slot
      && (S.screen === 'playing' || S.screen === 'card')) set({ slot: s }); },
    /** A sheet without its sentence, for bots that write shorthand. The worker tests it like any other. */
    propose: (sheet) => (S.screen === 'writing' ? propose({ text: sheet.typed, sheet }, sheet.via, null, [], false) : Promise.resolve(S)),
    /** Live Claude, once the page has him, and again whenever he comes or goes. */
    lend(c) { claude = c; if (S.screen !== 'curtain') set({}); },
  };
}

// ---- playing without a screen ------------------------------------------------------------------------------
/** Resolves when ready(state) is true. */
const until = (game, ready) => new Promise((ok) => { if (ready(game.state)) return ok(game.state);
  const off = game.on((s) => { if (ready(s)) { off(); ok(s); } }); });

/** What a person could read on the screen, and nothing else (section 16.2). */
function viewOf(game, last, rnd) {
  const { monday: m, week, of } = game.state, { purse, bread, trust } = m.counters;
  return { week, of, counters: { purse, bread, trust }, last, rnd, problem: { id: m.problem.id, title: m.problem.title,
    line: m.problem.line, tickets: m.problem.tickets.map((t) => t.text) },
    book: m.book.map((b) => ({ id: b.id, typed: b.typed, standing: !b.end && !b.asleep })) };
}
async function decide(game, d, shorthand) {
  const go = (action) => game.do(action); let refused = false;
  if (game.state.screen === 'opening') await go('skip');
  await go('write');
  if (d.type === 'none') { if (game.state.screen !== 'writing') await go('reword'); await go('leave'); return refused; }
  if (d.type === 'ticket') await go({ do: 'ticket', i: d.i });
  if (d.type === 'mend') await go({ do: 'mend', i: d.i });
  if (d.type === 'short') await game.propose(shorthand(d.short));
  if (d.type === 'text') {
    await go({ do: 'type', text: d.text }); await go('read'); refused = game.state.reading?.status === 'nothing';
    if (d.pick === 'did' || d.pick === 'offer') await go({ do: d.pick, i: d.i ?? 0 });
    if (game.state.screen === 'offers') await go({ do: 'offer', i: 0 });
  }
  if (!game.state.reading?.sheet) { slipOf(game, `no sheet for ${JSON.stringify(d).slice(0, 80)}`); await go('reword');
    await go('leave'); } else await go('seal');
  return refused;
}
const slipOf = (game, why) => { game.stats.errors++; game.stats.faults.push(why); };

/** Plays a town to its end with a scripted player. fast: sends the stage's four reports itself. Otherwise the page's own director sends
 * them. */
export async function drive(game, player, { weeks = 10, fast = true } = {}) {
  const t0 = performance.now(), out = { code: game.state.code, ending: null, weeks: [], hashes: [], laws: [], stops: [], families: [],
    claims: { total: 0, bad: [] }, refusals: 0, ms: 0 };
  const { fromShort, changeFromShort } = await import('../clerk/rules.js'); let seed = game.state.code >>> 0, last = null;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const isChange = (l) => /^(repeal|suspend|amend|exempt)\s/.test(l);
  const shorthand = (short) => { const list = [short].flat(); return { typed: list.join('; ').slice(0, ALL), toWit: null, via: 'typed',
    keepBoth: false,
    rules: list.filter((l) => !isChange(l)).flatMap(fromShort), changes: list.filter(isChange).map(changeFromShort) }; };
  const halt = () => { if (game.state.fault) throw new Error(`the game stopped: ${game.state.fault.op}: ${game.state.fault.text}`); };
  for (let n = 0; n < weeks && game.state.screen !== 'ending'; n++) {
    await until(game, (s) => s.fault || ['problem', 'ending', 'opening'].includes(s.screen) || (n === 0 && s.screen === 'writing')); halt();
    if (game.state.screen === 'ending') break;
    const sealed = decide(game, await player.decide(viewOf(game, last, rnd)) ?? { type: 'none' }, shorthand);
    if (fast) { await Promise.race([until(game, (s) => s.fault || s.screen === 'sealing'), sealed]); await game.do('cried'); }
    if (await sealed) out.refusals++;
    await until(game, (s) => s.fault || s.screen === 'playing'); halt(); const { result, stops } = game.state;
    if (fast) { for (let i = 0; i < stops.length; i++) { await game.do({ do: 'arrive', stop: i }); await game.do('next');
      } await game.do('ended'); }
    else while (game.state.screen !== 'sunday') { const s = await until(game, (x) => x.fault || x.screen === 'card'
      || x.screen === 'sunday'); halt(); if (s.screen === 'card') await game.do('next'); }
    last = { got: game.state.sunday.got?.text ?? null,
      stops: stops.map((s) => ({ who: s.card.who.text, did: s.card.did.text, legal: s.legal, law: s.law })) };
    const { purse, bread, trust } = result.after; out.weeks.push({ purse, bread, trust }); out.hashes.push(result.hash);
    out.stops.push(...stops); out.laws = result.book;
    for (const e of result.log.events) if (e.k === 'WHY' && !e.change && e.law) { const f = `${e.act}${e.good ? ` ${e.good}` : ''}`;
      if (!out.families.includes(f)) out.families.push(f); }
    do { await game.do('next'); halt(); } while (game.state.screen === 'letters');
  }
  out.ending = game.state.ending; out.claims = { total: game.claims.length + game.stats.badClaims, bad: game.stats.bad.slice() };
  out.ms = Math.round(performance.now() - t0);
  return out;
}

/** The whole game in Node, with no stage and no interface: the real controller, clerk, term and stories. check re-tests every claim at
 * the end. */
export async function playTerm({ code, player, weeks, check = true, host = createHostClient({ inline: true }) }) {
  const saves = createSaves({ store: () => null, hot: () => null }), game = createGame({ host, saves });
  try {
    game.do('loaded'); await game.begin({ code }); if (game.state.fault) throw new Error(`no town: ${game.state.fault.text}`);
    const out = await drive(game, player, { weeks, fast: true });
    if (check) for (const c of game.claims) { const r = checkClaim(c, game.log); if (!r.ok) out.claims.bad.push(`${c.line}: ${r.bad[0]}`); }
    return out;
  } finally { host.dispose(); }
}
