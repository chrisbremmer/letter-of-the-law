// The statute book: every law passed, struck-out ones included, with its standing, what it cost, and the way to change or repeal it.
// Called by main.js like every interface module: mount(root, game, stage) -> { update(state), dispose() }. Styles: book.css.
// It never changes a law itself. It lays a change on Mr Tench's desk, by the law's id, and the player seals it like any other sheet.
import { parts } from '../clerk/rules.js';
import { binder, check } from '../story/claims.js';
import { quote, weekOf } from '../story/text.js';

const ALL = 400, DESK = ['problem', 'writing', 'reading', 'offers', 'change'], BEFORE_SUNDAY = ['sealing', 'playing', 'card'];
const ENDED = { repeal: 'Repealed', expire: 'Ran out', replace: 'Replaced', replaced: 'Replaced' };
const DO = { repeal: 'Repeal:', suspend: 'Set aside for one week:' };            // what a change laid from this book is called on the desk
const CHANGED = { repeal: 'Repealed', amend: 'Changed', exempt: 'Exception added', suspend: 'Set aside', resume: 'Resumed',
    expire: 'Ran out' };

/** Less the invisible marks that would turn the words round them. */
const plain = (k) => (typeof k === 'string' ? k.replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '') : k);
/** One element. Text goes in as text nodes only, so nothing a player or Claude wrote can become markup. */
function h(tag, cls, props = {}, ...kids) {
  const el = document.createElement(tag); if (cls) el.className = cls; if (tag === 'button') el.type = 'button';
  for (const [k, v] of Object.entries(props)) { if (k === 'onclick') el.onclick = v;
      else if (v !== null && v !== false) el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().map(plain).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return el;
}
const cut = (s) => String(s ?? '').slice(0, ALL);

// ---- what the record says. No DOM, so that tests can ask ---------------------------------------------------------------
/** The calendar the book is read by: today's Monday, the day week one began, and the last day whose figures may be shown. */
export function calendar(state, weeks = []) {
  const m = state.monday, r = state.result ?? (m ? null : weeks.at(-1)), during = Boolean(r) && BEFORE_SUNDAY.includes(state.screen);
  const [today, week] = r ? [r.days[0], r.week] : [m?.facts.day ?? 0, m?.week ?? state.week];
  // The log already holds the whole week while it plays. Its figures would give away the end.
  return { today, week, base: today - 7 * (week - 1), until: during ? today - 1 : 1e6, during };
}
const inWeek = (day, base) => { const w = weekOf(day, base); return w > 0 ? `in week ${w}` : 'before you came'; };
/** { key: 'force' | 'aside' | 'over', stamp, line }. An end that lies ahead is a law still in force. */
export function standing(law, { today, base }) {
  if (law.end && law.end.day <= today) { const stamp = ENDED[law.end.why] ?? 'Ended';
      return { key: 'over', stamp, line: `${stamp} ${inWeek(law.end.day, base)}` }; }
  if (law.asleep && law.asleep.untilDay > today) return { key: 'aside', stamp: 'Set aside',
      line: `Set aside until week ${weekOf(law.asleep.untilDay, base)}` };
  const from = weekOf(law.start.day, base), ends = law.end ? `, and lapses in week ${weekOf(law.end.day, base)}` : '';
  return { key: 'force', stamp: 'In force', line: `In force ${from > 0 ? `since week ${from}` : 'since before you came'}${ends}` };
}
/** The law as it now reads. A changed law keeps its first words in `typed`; the newest wording is in its history. */
export const wording = (law) => cut(law.history.findLast((x) => x.newText)?.newText || law.typed);
/** What a change laid from this book is called. */
const label = (law, op) => `${DO[op]} ‘${quote(wording(law))}’`;               // single quotes: the sheet puts double ones round it
export const heading = (law) => (law.via === 'inherited' ? 'Left by the last magistrate' : law.via === 'crown'
    ? 'By order of the Crown' : `Law ${law.n}`);

const FRAME = { cost: 'It has cost the chest {sum}.', brought: 'It has brought the chest {sum}.',
    even: 'Nobody has paid the chest under it, or been paid.',
  most: '{who}, has had {sum} from it. Nobody has had more.', least: '{who}, has paid {sum} because of it. Nobody has paid more.' };
/** Checked claims from the log: what the law did to the chest, who gained most and who paid most. What cannot be proved is left out.
 * brief: the chest alone, and nothing where nothing moved. */
export function costs(law, log, until, brief = false) {
  const c = binder(log), where = { law: law.id, d: [0, until] }, chest = { k: 'TREASURY', where, get: 'sum', of: 'sum' },
      coins = c.ask(chest) ?? 0;
  // a payment, printed without its minus
  const none = { k: 'TREASURY', where: { law: 'none' }, get: 'sum', of: 'sum' }, less = (b) => ({ get: 'minus', a: none, b });
  const found = (q) => [c.ask({ ...q, of: undefined, get: 'last' }),
      c.ask({ ...q, of: undefined, get: 'first' })].filter((x, i, l) => x !== null && l.indexOf(x) === i);
  const out = [], moved = found(chest);
  if (!moved.length) {
    if (brief) return out;
    const born = c.ask({ k: 'LAW', where: { law: law.id }, get: 'first' });
    if (born) out.push(c.make('book.even', { when: [c.is({ ...chest, get: 'count', of: undefined }, '=', 0)], refs: [born] }, FRAME.even));
  } else if (coins) out.push(c.make(coins < 0 ? 'book.cost' : 'book.brought',
      { fills: { sum: c.money(coins < 0 ? less(chest) : chest) }, refs: moved }, coins < 0 ? FRAME.cost : FRAME.brought));
  if (brief) return out.filter(Boolean);
  for (const [get, line] of [['max', 'most'], ['min', 'least']]) {
    const top = { k: 'LEDGER', where, get, of: 'total' }, sum = c.ask(top);
    if (sum === null || (get === 'max' ? sum <= 0 : sum >= 0)) continue;
    // a sailor has no name to print
    const at = { k: 'LEDGER', where: { ...where, total: sum }, get: 'last' }, who = c.ask({ ...at, of: 'who' });
    if (!(who >= 0 && who < 203)) continue;
    // running totals: somebody who has since paid it back is passed over
    const own = { k: 'LEDGER', where: { ...where, who }, get: 'last', of: 'total' };
    out.push(c.make(`book.${line}`, { fills: { who: c.introduce(who), sum: c.money(get === 'max' ? own : less(own)) },
        when: [c.is(top, '=', sum), c.is(own, '=', sum)], refs: [c.ask(at)] }, FRAME[line]));
  }
  return out.filter(Boolean);
}

/** Who found the hole, and how: the two proved lines of that week's card. Null where there is no card, or the log does not bear it out. */
export function culprit(g, weeks, log) {
  const card = weeks.find((w) => w.week === g.week)?.stops?.find((s) => s.id === g.stop)?.card;
  return card?.who && card.did && [card.who, card.did].every((c) => check(c, log).ok) ? card : null;
}

/** The player's words with the guilty ones ringed, and a caret where a word was missing. from and to count in `typed`. */
function ringed(text, guilty) {
  const out = []; let i = 0;
  for (const g of [...guilty].sort((a, b) => (a.from ?? 0) - (b.from ?? 0))) {
    if (g.from === null || g.from === undefined || g.from < i || g.from > text.length) continue;
    out.push(text.slice(i, g.from)); i = g.from;
    if (g.omitted) out.push(h('span', 'bk-caret', {}, h('span', 'bk-sr', {}, ' (missing: '), `‸${cut(g.omitted)}`,
        h('span', 'bk-sr', {}, ') ')));
    else { const to = Math.min(text.length, g.to ?? g.from); if (to > i) { out.push(h('mark', '', {}, text.slice(i, to))); i = to; } }
  }
  return [...out, text.slice(i)];
}

// ---- the module --------------------------------------------------------------------------------------------------------
let made = 0;
export function mount(root, game) {
  const id = `bk${++made}`, shut = () => game.do({ do: 'close' });
  const list = h('ol', 'bk-list', { 'aria-label': 'Every law passed' }), page = h('article', 'bk-law', { tabindex: '0' }),
      when = h('p', 'bk-when');
  const back = h('button', 'bk-link bk-back', { onclick: () => leave() }, 'All laws'), told = h('p', 'bk-told', { role: 'status' });
  const leaves = h('div', 'bk-leaves', {}, list, page);
  const box = h('dialog', 'bk', { 'aria-labelledby': `${id}t` }, h('div', 'bk-board', {},
    h('header', 'bk-head', {}, h('h2', 'bk-title', { id: `${id}t`, tabindex: '-1' }, 'Statute book'), when, back,
        h('button', 'bk-link bk-close', { onclick: shut }, 'Close')), leaves, told));
  root.append(box);
  let S = null, picked = null, seen = [], last = [], busy = false, aside = null;

  const book = () => (BEFORE_SUNDAY.includes(S.screen) && !S.result
    ? S.monday?.book : S.result?.book ?? S.monday?.book) ?? game.weeks.at(-1)?.book ?? [];
  const folded = () => getComputedStyle(back).display !== 'none';                     // one leaf at a time: a phone, or very large text
  const tell = (text = '') => { told.textContent = text; };

  // ---- laying a change on the desk -------------------------------------------------------------------------------------
  /** Puts words in the law box. The sheet leaves a box alone while the player is in it, so step out of it first. */
  async function write(text) {
    const at = document.activeElement; at?.blur?.(); await game.do({ do: 'type', text }); at?.focus?.({ preventScroll: true });
    return game.state.draft === text;
  }
  /** The writing screen, from any screen of the desk. What the player had typed stays in the box. */
  async function toDesk() {
    if (S.screen === 'problem') await game.do({ do: 'write' });
    if (game.state.screen !== 'writing') await game.do({ do: 'reword' });
    return game.state.screen === 'writing';
  }
  /** The book shuts first: while it is open nothing behind it can take the focus. It comes back only if the desk refuses. */
  async function lay(work) {
    if (busy) return; busy = true; const id = picked; await shut();
    const ok = (await toDesk()) && (await work()); busy = false;
    if (ok || game.state.panel) return;
    await game.do({ do: 'open', panel: 'book', id }); tell('That did not go through. The book is as it was.');
  }
  const change = (law, op) => lay(async () => {
    const s = await game.propose({ typed: label(law, op), toWit: null, rules: [],
        changes: [{ op, find: { id: law.id }, ...(op === 'suspend' ? { weeks: 1 } : {}) }], via: 'builder', keepBoth: false });
    return Boolean(s.reading?.sheet?.changes?.some((c) => c.op === op && c.find.id === law.id));
  });
  /** Rewording: the law's own words go into the box. Sealed again, they replace this law, because the two overlap. */
  const reword = (law) => lay(() => write(law.toWit && wording(law) === cut(law.typed) ? cut(law.toWit) : wording(law)));
  /** The controller leaves the name of a change in an empty law box. Read to the clerk, "Repeal: ‘No noise’" would pass that law again. */
  function tidy(was) {
    if (was !== 'change' || S.screen !== 'writing' || !S.draft) return;
    if (book().some((l) => Object.keys(DO).some((op) => S.draft === label(l, op)))) queueMicrotask(() => write(''));
  }
  /** A figure opens its records. When they are closed, the book comes back at the same line. */
  async function look(refs, key) {
    const at = { id: picked, key, screen: S.screen, tops: [list.scrollTop, page.scrollTop, leaves.scrollTop] };
    await shut(); game.do({ do: 'open', panel: 'claim', id: refs }); if (game.state.panel?.kind === 'claim') aside = at;
  }
  function comeBack() {
    if (!aside || S.panel?.kind === 'claim') return; const at = aside; aside = null; if (S.panel || S.screen !== at.screen) return;
    queueMicrotask(() => {
      if (game.state.panel || game.state.screen !== at.screen) return; game.do({ do: 'open', panel: 'book', id: at.id });
      [list.scrollTop, page.scrollTop, leaves.scrollTop] = at.tops;
      box.querySelector(`[data-key="${at.key}"]`)?.focus({ preventScroll: true });
    });
  }

  function deeds(law, now) {
    if (now.key === 'over') return null;
    if (law.via === 'crown') return h('p', 'bk-note', {}, 'The Crown made this law. It is not yours to change.');
    if (!DESK.includes(S.screen)) return h('p', 'bk-note', {},
        S.screen === 'ending' ? 'Your term is over, and the book is closed.'
          : 'Laws change on Mondays. You can come back to this when the week is over.');
    const draft = S.draft.trim(), asks = h('div', 'bk-asks', { hidden: true });
    const start = h('button', 'bk-link', { 'data-key': 'reword', onclick: () => {
      if (!draft || draft === wording(law)) return reword(law);
      asks.hidden = false; asks.querySelector('button').focus(); } }, 'Change its words');
    asks.append(h('p', '', {}, 'Your paper already says ', h('q', '', {}, cut(draft)), '. Replace it?'),
      h('button', 'bk-link', { onclick: () => reword(law) }, 'Replace my words'),
          h('button', 'bk-link', { onclick: () => { asks.hidden = true; start.focus(); } }, 'Keep my words'));
    return h('div', 'bk-deeds', { role: 'group', 'aria-label': 'What to do with this law' }, start, asks,
      now.key === 'force' && h('button', 'bk-link', { 'data-key': 'suspend',
          onclick: () => change(law, 'suspend') }, 'Set it aside for a week'),
      h('button', 'bk-link', { 'data-key': 'repeal', onclick: () => change(law, 'repeal') }, 'Repeal it, keep the consequences'),
      h('p', 'bk-note', {}, 'Nothing changes until you set the seal.'));
  }

  // ---- drawing ---------------------------------------------------------------------------------------------------------
  function entry(law, cal) {
    const now = standing(law, cal), on = law.id === picked && (!folded() || box.classList.contains('bk-open'));
    const [money] = costs(law, game.log, cal.until, true);
    return h('li', `bk-${now.key}`, {}, h('button', 'bk-entry',
        { 'data-key': law.id, 'aria-current': on ? 'true' : null, onclick: () => pick(law.id, true) },
      h('span', 'bk-no', {}, heading(law)), h(now.key === 'over' ? 's' : 'span', 'bk-words', { dir: 'auto' }, wording(law)),
          h('span', 'bk-line', {}, now.line), money && h('span', 'bk-sum', {}, money.text)));
  }
  const proof = (claim, key) => h('button', 'bk-claim', { 'data-key': key, onclick: () => look(claim.refs, key) },
      h('span', '', {}, claim.text));
  const ended = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);
  function open(law, cal) {
    const now = standing(law, cal), text = wording(law), first = text === cut(law.typed),
        typed = law.via === 'inherited' || law.via === 'crown' ? 'Its words' : 'Your words';
    // this week's culprits are still to come
    const guilty = law.guilty.filter((g) => !(cal.during && g.week >= cal.week)), history = law.history;
    const money = costs(law, game.log, cal.until), row = (label, ...kids) => h('section', 'bk-part', {}, h('h4', '', {}, label), ...kids);
    page.setAttribute('aria-labelledby', `${id}h`);
    page.replaceChildren(...[
      h('div', 'bk-top', {}, h('h3', 'bk-no', { id: `${id}h`, tabindex: '-1' }, heading(law)),
          h('p', `bk-stamp bk-${now.key}`, {}, now.stamp)),
      h('blockquote', text.length > 140 ? 'bk-long' : '', { dir: 'auto', 'aria-label': typed },
          h(now.key === 'over' ? 's' : 'span', '', {}, ...(first ? ringed(text, guilty) : [text]))),
      law.toWit && h('p', 'bk-wit', { dir: 'auto' }, `to wit: ${cut(law.toWit)}`),
      h('p', 'bk-line', {}, `${now.line}.`),
      (law.rules ?? []).length > 0 && row('How the clerk reads it',
          ...law.rules.map((r) => { const p = parts(r); return h('p', '', {},
          [p.law, p.fine, p.informer, p.ends].filter(Boolean).join(' ')); })),
      money.length > 0 && row(cal.during ? 'What it cost, up to this week' : 'What it cost', ...money.map((m, i) => proof(m, `cost${i}`))),
      guilty.length > 0 && row('Who got round it', h('ul', '', {}, ...guilty.map((g, i) => {
        const card = culprit(g, game.weeks, game.log), words = g.omitted ? ['It did not say ', h('q', '', {}, cut(g.omitted)), '.']
          : ['The words: ', h('q', '', { dir: 'auto' }, cut(law.typed).slice(g.from ?? 0, g.to ?? ALL)), '.'];
        return h('li', '', {}, card ? proof({ refs: card.did.refs, text: `Week ${g.week}. ${ended(card.who.text)} ${card.did.text}` },
            `who${i}`) : `Week ${g.week}. Somebody did. `, h('span', 'bk-hole', {}, ...words)); }))),
      history.length > 0 && row('What became of it', h('ol', '', {}, ...history.map((x) => {
        const said = x.text && !Object.values(DO).some((d) => x.text.startsWith(`${d} ‘`));
        const moved = x.newText && x.oldText !== x.newText;
        return h('li', '', {}, `Week ${x.week}. ${x.op === 'repeal' && x.newText ? 'Struck out in part' : CHANGED[x.op] ?? 'Changed'}`,
          said ? [': ', h('q', '', { dir: 'auto' }, cut(x.text))] : '.',
          moved && x.oldText ? h('p', 'bk-was', {}, h('span', 'bk-sr', {}, 'It said: '), h('s', '', { dir: 'auto' }, cut(x.oldText)), ' ',
            h('span', 'bk-sr', {}, 'It says: '), h('ins', '', { dir: 'auto' }, cut(x.newText))) : null); }))),
      deeds(law, now)].filter(Boolean));
  }
  function draw() {
    const cal = calendar(S, game.weeks), laws = book(); if (!laws.some((l) => l.id === picked)) { picked = laws.at(-1)?.id ?? null;
        box.classList.remove('bk-open'); }
    const held = box.contains(document.activeElement) ? document.activeElement.dataset?.key : null,
        tops = [list.scrollTop, page.scrollTop, leaves.scrollTop];
    when.textContent = S.code === null ? '' : `Town ${S.code}, week ${S.week} of ${S.of}`;
    list.replaceChildren(...laws.map((l) => entry(l, cal))); const law = laws.find((l) => l.id === picked);
    box.classList.toggle('bk-none', !law);
    if (law) open(law, cal); else page.replaceChildren(h('p', 'bk-empty', {}, 'No laws yet. The town is running on habit.'));
    [list.scrollTop, page.scrollTop, leaves.scrollTop] = tops;
    if (held) box.querySelector(`[data-key="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  }
  function pick(law, move) {
    picked = law; tell(); box.classList.add('bk-open'); draw(); page.scrollTop = 0;
    if (!move) return; if (folded()) { leaves.scrollTop = 0; page.querySelector('h3').focus({ preventScroll: true });
        } else tell(`${heading(book().find((l) => l.id === law))} is open on the facing page.`);
  }
  const stepped = () => folded() && box.classList.contains('bk-open') && seen.length > 1;
  function leave() { box.classList.remove('bk-open'); tell(); const b = box.querySelector(`[data-key="${CSS.escape(picked)}"]`);
      b?.scrollIntoView({ block: 'nearest' }); b?.focus({ preventScroll: true }); }

  // Android's back button comes this way too: one leaf at a time, like Escape
  box.addEventListener('cancel', (e) => { e.preventDefault(); if (stepped()) leave(); else shut(); });
  // a browser may shut a dialog without asking: then the game must hear of it, or the next change would open it again
  box.addEventListener('close', () => { if (S.panel?.kind === 'book' && !box.open) shut(); });
  box.addEventListener('click', (e) => { if (e.target === box) shut(); });
  // Escape steps back one leaf first, then shuts the book
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.isComposing && stepped()) { e.preventDefault();
        e.stopPropagation(); leave(); }
  });

  return {
    update(state) {
      const was = S?.screen; S = state; comeBack(); tidy(was); const on = state.panel?.kind === 'book',
          keys = [state.screen, state.monday, state.result, state.draft, state.week, state.code];
      if (!on) { if (box.open) { box.close(); tell(); } return; }
      if (!box.open) {
        const laws = seen = book(), asked = laws.some((l) => l.id === state.panel.id) ? state.panel.id : null;
        picked = asked ?? laws.findLast((l) => !l.end)?.id ?? laws.at(-1)?.id ?? null;
        box.classList.toggle('bk-open', Boolean(asked) || laws.length === 1);
        tell(); box.showModal(); draw(); leaves.scrollTop = list.scrollTop = page.scrollTop = 0;
        // the open law, in view in the index. Again a frame later: on a page still loading Safari has no layout to scroll yet
        const show = () => { const at = list.querySelector(`[data-key="${CSS.escape(picked ?? '')}"]`);
          if (at && !folded() && !list.scrollTop) list.scrollTop = Math.max(0,
            at.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom + 12); };
        show(); requestAnimationFrame(show);
        box.querySelector('h2').focus({ preventScroll: true });
      } else if (keys.some((k, i) => k !== last[i])) { seen = book(); draw(); }
      last = keys;
    },
    dispose() { box.remove(); } };
}
