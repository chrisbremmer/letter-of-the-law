// The ending: The Verbatim Echo. One printed front page made to be screenshotted, then its buttons, then the statute book overleaf.
// Called by main.js like every interface module: mount(root, game, stage) -> { update(state), dispose() }. Styles: paper-view.css.
// It prints only Claims, the player's own words, and what the state says outright (town, week, how it ended).
import { engrave } from '../stage/plate.js';
import { shareLink } from '../shell/town-code.js';

const MAX = 400, STORY = 1200; // letters: the player's own words (CONTRACTS 17), and a line of the paper, where a lead may have 80 words
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = ['at midnight', 'at two in the morning', 'at four in the morning', 'at daybreak', 'at eight in the morning',
  'at ten in the morning', 'at noon', 'at two in the afternoon', 'at four in the afternoon',
  'at six in the evening', 'at eight in the evening', 'at ten at night'];
// Stamped across the picture. Famine is not here: hunger is told plainly, and the verdict says it.
const STAMP = { survived: 'Survived', tolerated: 'Tolerated', missed: 'Missed', below: 'Not kept on', bankrupt: 'Bankrupt',
  runout: 'Run out of town', resigned: 'Resigned' };
const ENDED = { repeal: 'Repealed', suspend: 'Set aside', amend: 'Amended', exempt: 'Amended', expire: 'Ran out', replaced: 'Replaced' };

/** One element. Text goes in as text nodes only, so nothing a player or Claude wrote can become markup. */
function h(tag, cls, ...kids) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(...kids.filter((k) => k != null && k !== ''));
  return el;
}
const cut = (s, most = MAX) => String(s ?? '').trim().slice(0, most);
const quoted = (s) => `\u201c${cut(s)}\u201d`;
const usable = (c) => Boolean(c && cut(c.text));

/** "Tuesday of week 3, at daybreak": only what the shot's own slot and week say. */
export function when({ slot, week }) {
  const day = DAYS[Math.floor(slot / 12)], hour = HOURS[Math.floor(slot % 12)];
  if (!day) return 'Port Verbatim';
  return week >= 1 ? `${day} of week ${week}, ${hour}` : `${day}, ${hour}`;
}

/** What Copy gives. The writer of the paper cannot know the link, so "[link]" is filled in here, or the invitation is added. */
export function copyWords(paper, code, link) {
  const text = String(paper?.copyText ?? '').trim(), turn = link || `town ${code}`;
  if (/\[link\]/.test(text)) return text.replace(/\[link\](?:#town-\d{4})?/g, () => turn);
  if (!text) return `The Verbatim Echo. I governed Port Verbatim.\nSame town, your turn: ${turn}`;
  return new RegExp(`town[- ]${code}\\b`).test(text) && !link ? text : `${text}\nSame town, your turn: ${turn}`;
}

/** Copies inside the tap. The old way comes first: it must run before any wait, and it works in frames that refuse the new one. */
export async function copy(text) {
  const box = h('textarea', 'pv-offstage'), back = document.activeElement;
  let done = false;
  box.value = text; box.readOnly = true; box.setAttribute('aria-hidden', 'true');
  document.body.append(box);
  box.focus({ preventScroll: true }); box.setSelectionRange(0, text.length);
  try { done = document.execCommand('copy'); } catch { done = false; }
  box.remove(); back?.focus?.({ preventScroll: true });
  if (done) return true;
  const late = new Promise((r) => { setTimeout(r, 1500, false); }); // a sandboxed frame may never answer
  try { return await Promise.race([navigator.clipboard.writeText(text).then(() => true), late]); } catch { return false; }
}

/**
 * Makes a picture ready for the engraver. Sun and shade are evened out, so that faces in full light still catch some lines. Then
 * what is grey is made paler: on the stage only people and awnings have colour, so the crowd stands dark on pale stone, even small.
 * On a small plate the middle is brought closer, because a stop is always framed on somebody.
 */
function prepare(src, w, hgt, close) {
  const canvas = (cw, ch) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
  const c = canvas(w, hgt), g = c.getContext('2d', { willReadFrequently: true }), k = Math.max(w / src.width, hgt / src.height) * close;
  g.drawImage(src, (w - src.width * k) / 2, (hgt - src.height * k) / 2, src.width * k, src.height * k);
  const image = g.getImageData(0, 0, w, hgt), d = image.data, light = (a, i) => (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255;
  const soft = (cw, ch) => { // the same picture without anything finer than cw by ch
    const small = canvas(cw, ch), sg = small.getContext('2d'), back = canvas(w, hgt);
    const b = back.getContext('2d', { willReadFrequently: true });
    sg.imageSmoothingQuality = b.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, cw, ch); b.drawImage(small, 0, 0, w, hgt);
    return b.getImageData(0, 0, w, hgt).data; };
  const wide = soft(20, 13), fine = soft(320, 200);
  for (let i = 0; i < d.length; i += 4) {
    const round = light(wide, i), most = Math.max(fine[i], fine[i + 1], fine[i + 2]), least = Math.min(fine[i], fine[i + 1], fine[i + 2]);
    const grey = 1 - Math.min(1, ((most - least) / (most + 12)) * 1.9);
    const v = Math.min(1, (light(d, i) / (round + 0.12)) * (0.35 + round * 0.3)) ** 1.25;
    d[i] = d[i + 1] = d[i + 2] = 255 * Math.min(1, 0.03 + v + (1 - v) * grey * 0.75 * Math.min(1, v * 4)); // true black stays black
  }
  g.putImageData(image, 0, 0);
  return c;
}

// The woodcut, in fractions of its width and height: x, foot, size and tone of each house, back row first.
const HOUSES = [[0.36, 0.42, 0.045, 216], [0.45, 0.4, 0.05, 187], [0.66, 0.42, 0.045, 221], [0.2, 0.55, 0.055, 204], [0.3, 0.56, 0.06, 238],
  [0.42, 0.55, 0.055, 196], [0.62, 0.56, 0.06, 230], [0.75, 0.57, 0.055, 192], [0.07, 0.69, 0.065, 226], [0.17, 0.69, 0.07, 189],
  [0.29, 0.69, 0.065, 242], [0.4, 0.69, 0.07, 207], [0.53, 0.69, 0.065, 238], [0.64, 0.69, 0.07, 184], [0.76, 0.69, 0.065, 221],
  [0.87, 0.69, 0.06, 200]];

/** The town from the sea, for when there is no picture to be had. Drawn in greys, then engraved like any other. */
function woodcut(w, hgt) {
  const c = document.createElement('canvas'); c.width = w; c.height = hgt;
  const g = c.getContext('2d'), sea = hgt * 0.7, grey = (n) => `rgb(${n},${n},${n})`;
  const poly = (tone, ...p) => { g.fillStyle = grey(tone); g.beginPath(); p.forEach(([x, y]) => g.lineTo(x * w, y * hgt)); g.fill(); };
  const box = (tone, x, y, wide, tall) => poly(tone, [x, y], [x + wide, y], [x + wide, y + tall], [x, y + tall]);
  const sky = g.createLinearGradient(0, 0, 0, sea);
  sky.addColorStop(0, grey(181)); sky.addColorStop(1, grey(255)); g.fillStyle = sky; g.fillRect(0, 0, w, sea);
  poly(141, [0, 0.7], [0, 0.52], [0.2, 0.42], [0.45, 0.3], [0.62, 0.28], [0.85, 0.46], [1, 0.5], [1, 0.7]);
  for (const [x, y, s, tone] of HOUSES) {
    box(tone, x, y - s * 1.7, s * 0.8, s * 1.7);
    poly(60, [x - s * 0.1, y - s * 1.65], [x + s * 0.4, y - s * 2.8], [x + s * 0.9, y - s * 1.65]);
    for (const [a, b] of [[0.14, 1.3], [0.5, 1.3], [0.14, 0.7]]) box(34, x + s * a, y - s * b, s * 0.17, s * 0.35);
  }
  box(233, 0.555, 0.16, 0.045, 0.24); poly(51, [0.545, 0.17], [0.578, 0.02], [0.61, 0.17]); // the church
  box(122, 0, 0.7, 1, 0.3);
  for (let i = 0; i < 60; i++) box(i % 3 ? 222 : 74, (i * 0.377) % 1, 0.7 + ((i * 0.618) % 1) * 0.3, 0.03 + (i % 5) * 0.012, 0.005);
  poly(29, [0.4, 0.86], [0.62, 0.86], [0.585, 0.94], [0.44, 0.94]); // a boat
  poly(246, [0.5, 0.84], [0.5, 0.52], [0.6, 0.82]); poly(207, [0.49, 0.84], [0.49, 0.58], [0.425, 0.82]);
  return c;
}

/**
 * `still(shot)` is optional: it answers with the picture taken at that stop (a Blob, ImageBitmap or canvas), or null.
 * Without it the page prints the stage as it stands, and without a stage, a woodcut of the town.
 */
export function mount(root, game, stage, { still } = {}) {
  const page = h('div', 'pv-page'), acts = h('div', 'pv-acts'), over = h('div', 'pv-over');
  const paper = h('article', 'pv-paper', page), scroller = h('section', 'pv', paper, acts, over);
  paper.tabIndex = -1; paper.setAttribute('aria-label', 'The Verbatim Echo, front page');
  scroller.hidden = true; root.append(scroller);
  // The page covers the whole game, so Tab goes round inside it. Otherwise it would walk through counters nobody can see.
  scroller.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
    const all = [...scroller.querySelectorAll('button,textarea,[tabindex="0"]')].filter((x) => x.getClientRects().length);
    const at = document.activeElement, end = e.shiftKey ? all[0] : all.at(-1);
    if (at !== end && !(e.shiftKey && at === paper)) return;
    e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0])?.focus();
  });
  let state = null, shown = null, book = null, plate = null, open = false, asked = null, dead = false;

  /** A line of print that opens its record. `name` finds it again after a reprint; `label` is run in, unless the line begins with it. */
  const line = (claim, name, label) => {
    let text = cut(claim.text, STORY), lead = null;
    if (label) {
      const own = text.toLowerCase().startsWith(label.toLowerCase()) ? text.slice(label.length).match(/^\s*[:.]\s*/) : null;
      if (own) text = text.slice(label.length + own[0].length);
      lead = h('b', 'pv-run', `${label}.`);
    }
    // Not a <button>: a button is one solid box, and the lead story has to run on from column to column.
    const b = h('span', 'pv-claim', lead, lead && ' ', h('span', '', text));
    if (!claim.refs?.length) return b;
    b.dataset.line = name; b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-haspopup', 'dialog');
    b.onclick = () => { asked = name; game.do({ do: 'open', panel: 'claim', id: claim.refs }); };
    b.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); b.click(); } };
    return b;
  };
  /** An advertisement: the capitals it opens with are set in the big type, as on a handbill. The words are the claim's own. */
  const ad = (claim, i) => {
    const b = line(claim, `ad-${i}`), body = b.lastChild, text = body.textContent;
    const big = /^[A-Z][A-Z\u2019' ]{1,17}[A-Z]\b[.:]?(?=\s)/.exec(text)?.[0];
    if (big) body.replaceChildren(h('b', 'pv-big', big), h('span', 'pv-rest', text.slice(big.length)));
    return h('p', 'pv-ad', b);
  };
  const block = (cls, claim, name, label, tag = 'p') => (usable(claim) ? h(tag, cls, line(claim, name, label)) : null);

  function pairs(list) {
    const dl = h('div', 'pv-pairs'); dl.setAttribute('role', 'list');
    list.filter((p) => cut(p?.wrote)).forEach((p, i) => {
      const label = `pv-run${dl.childElementCount ? ' pv-again' : ''}`; // only the first row shows its headings where they head columns
      const wrote = h('div', 'pv-wrote', h('b', label, 'You wrote'), h('q', cut(p.wrote).length > 90 ? 'pv-small' : '', quoted(p.wrote)));
      if (cut(p.toWit)) wrote.append(h('span', 'pv-wit', h('i', '', 'To wit: '), cut(p.toWit)));
      const did = h('div', 'pv-did', h('b', label, 'They did'), usable(p.did) ? line(p.did, `pair-${i}`) : null);
      const row = h('div', `pv-pair${usable(p.did) ? '' : ' pv-alone'}`, wrote, usable(p.did) ? did : null);
      row.setAttribute('role', 'listitem'); dl.append(row);
    });
    return dl.childElementCount ? dl : null;
  }

  function print() {
    const p = state.paper ?? {}, how = state.ending?.how, week = state.ending?.week ?? state.week;
    const mast = h('p', 'pv-mast', 'The Verbatim Echo');
    const date = h('p', 'pv-date', ...[`Town ${state.code}`, 'Final edition', `Week ${week} of ${state.of}`].map((t) => h('span', '', t)));
    const laws = (p.pairs ?? []).filter((x) => cut(x.wrote));
    const wordy = laws.length > 2 || laws.some((x) => cut(x.wrote).length > 90 || cut(x.toWit).length > 120);
    const press = h('div', `pv-press${wordy ? ' pv-wordy' : ''}${laws.length ? '' : ' pv-lawless'}`, mast, date);
    if (!state.paper) {
      const wait = h('p', 'pv-wait', 'The edition is being set.');
      wait.setAttribute('role', 'status'); press.append(wait);
    }
    if (usable(p.headline)) press.append(h('h1', `pv-head${p.headline.text.length > 62 ? ' pv-long' : ''}`, line(p.headline, 'headline')));
    if (state.paper) {
      plate ??= makePlate(p.shot); press.append(plate); plate.querySelector('.pv-stamp')?.remove();
      if (STAMP[how]) plate.append(h('b', 'pv-stamp', STAMP[how]));
    }
    const ads = (p.ads ?? []).filter(usable).slice(0, 2);
    const small = h('div', 'pv-ads', ...ads.map(ad));
    small.setAttribute('role', 'group'); small.setAttribute('aria-label', 'Advertisements');
    const brief = cut(p.lead?.text, STORY).length < 240 ? ' pv-brief' : '';
    press.append(...[block(`pv-lead${brief}`, p.lead, 'lead'), pairs(p.pairs ?? []), block('pv-best', p.best, 'best', 'Who did best'),
      block('pv-correction', p.correction, 'correction', 'Correction'), ads.length ? small : null,
      block('pv-said', p.verdict, 'verdict'), block('pv-hook', p.hook, 'hook')].filter(Boolean));
    press.classList.toggle('pv-thin', press.textContent.length < 560); // little news makes a short page, not a stretched one
    page.replaceChildren(press);
  }

  // ---- the picture ---------------------------------------------------------------------------------
  function makePlate(shot) {
    const frame = h('div', 'pv-frame'), note = h('figcaption', '', '\u00a0'), fig = h('figure', 'pv-plate', frame, note);
    const set = async (src, caption, close, cut) => {
      const c = await engrave(cut ? src : prepare(src, 640, 400, frame.clientWidth < 420 && close ? 1.5 : 1.12), 640, 400);
      if (dead || plate !== fig) return;
      c.className = 'pv-new'; c.onanimationend = () => { c.className = ''; }; // or the ink would dry again at every reprint
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Engraving. ${caption}.`);
      frame.replaceChildren(c); note.textContent = `${caption}.`;
    };
    const open1 = async (x) => (x instanceof Blob ? createImageBitmap(x) : x);
    const now = async () => {
      const live = stage && !stage.lost ? await Promise.resolve(stage.capture(640, 400)).catch(() => null) : null;
      return live ? set(live, 'Port Verbatim, as the edition went to press')
        : set(woodcut(640, 400), 'Port Verbatim, from the sea', false, true);
    };
    const run = async () => {
      await new Promise((r) => { setTimeout(r, 60); }); // let the page be laid out and painted first
      let came = false;
      const wanted = Promise.resolve(shot && still ? still(shot) : null).then(open1).then(async (pic) => {
        if (pic) { came = true; await set(pic, when(shot), true); }
        return Boolean(pic);
      }).catch(() => false);
      // Restaging a week can take a while. After four seconds something else is printed, and the real picture replaces it when it comes.
      const got = await Promise.race([wanted, new Promise((r) => { setTimeout(r, 4000, 'late'); })]);
      if (got !== true && !came) await now();
    };
    run().catch(() => fig.classList.add('pv-noplate')); // no picture is better than no paper
    return fig;
  }

  // ---- the buttons ----------------------------------------------------------------------------------
  function buttons() {
    const say = h('p', 'pv-say'), words = h('div', 'pv-words'), link = shareLink(state.code);
    say.setAttribute('role', 'status'); words.hidden = true;
    const go = (text, action, cls = 'pv-link') => { const b = h('button', cls, text); b.type = 'button'; b.onclick = action; return b; };
    let told = 0;
    const COPY = 'Copy for a friend', send = go(COPY, async () => {
      const text = copyWords(state.paper, state.code, link);
      say.textContent = '';
      if (await copy(text)) { // told on the button too: on a phone the line under it is below the edge of the screen
        words.hidden = true; say.textContent = 'Copied. Paste it to a friend.'; send.textContent = 'Copied. Now paste it';
        clearTimeout(told); told = setTimeout(() => { send.textContent = COPY; }, 4000); return;
      }
      const box = h('textarea', 'pv-box'); box.readOnly = true; box.value = text; box.rows = 6;
      box.setAttribute('aria-label', 'The words to copy');
      words.replaceChildren(box); words.hidden = false;
      box.style.height = `${box.scrollHeight + 4}px`; box.focus({ preventScroll: true }); box.select();
      box.setSelectionRange(0, text.length);
      box.onclick = () => { box.select(); box.setSelectionRange(0, text.length); };
      say.textContent = matchMedia('(pointer: coarse)').matches
        ? 'Copying is blocked here. The words are selected: hold a finger on them, then tap Copy.'
        : 'Copying is blocked here. The words are selected: press Ctrl or Cmd with C.';
      words.scrollIntoView({ block: 'center' }); // the button may be the last thing on the screen, and the words are under it
    }, 'pv-copy');
    const share = document.createElement('claude-share'); share.className = 'pv-share'; // hides itself where sharing is not offered
    const again = (kind) => () => game.do({ do: 'again', kind });
    acts.replaceChildren(h('div', 'pv-ticket', h('div', 'pv-send', send, share), say, words,
      h('div', 'pv-links', go('Same town again', again('same')), go('New town', again('new')),
        state.ending?.how === 'resigned' ? null : go('Ten weeks', again('ten')),
        go('How Claude built this', () => game.do({ do: 'open', panel: 'built' })),
        // the page lies over the playbill, and this is the way to sound and text size
        go('Menu', () => game.do({ do: 'open', panel: 'menu' }))),
      h('p', 'pv-tip', 'Tap any line of the paper to see its record. The statute book is overleaf.')));
  }

  // ---- overleaf ---------------------------------------------------------------------------------------
  /** The law as first typed, with the words that let somebody round it ringed, a caret where words were missing, and what they were. */
  function typed(law) {
    const text = cut(law.typed), marks = [], missing = [], out = h('span', 'pv-typed'); let at = 0;
    for (const g of [...(law.guilty ?? [])].sort((a, b) => (a.from ?? MAX) - (b.from ?? MAX))) {
      const from = Math.min(g.from ?? text.length, text.length), to = Math.min(g.to ?? from, text.length);
      if (from < at || marks.some((m) => m.from === from && m.omitted === g.omitted)) continue;
      marks.push({ from, to, omitted: g.omitted }); at = to;
    }
    at = 0;
    for (const m of marks) {
      out.append(text.slice(at, m.from));
      const words = text.slice(m.from, m.to);
      if (m.omitted) { out.append(words, h('span', 'pv-caret', '\u2038')); missing.push(cut(m.omitted)); }
      else out.append(h('mark', 'pv-ring', words), h('span', 'pv-sr', ' (ringed: the words that let somebody round it)'));
      at = m.to;
    }
    out.append(text.slice(at));
    return { out, gap: missing.length ? h('i', 'pv-gap', ` Didn\u2019t say ${missing.join(', or ')}.`) : null };
  }
  function overleaf() {
    book = state.monday?.book ?? null;
    const laws = game.weeks?.at(-1)?.book ?? book ?? [], later = (state.paper?.later ?? []).filter(usable), kids = [];
    if (laws.length) {
      const list = h('ol', 'pv-laws');
      for (const law of laws) {
        const from = law.via === 'inherited' ? 'Inherited' : law.via === 'crown' ? 'By order of the Crown' : `Week ${law.week}`;
        const item = h('li', '', h('p', 'pv-from', from)), history = law.history ?? [], first = typed(law), texts = [first.out];
        for (const c of history) {
          if (['amend', 'exempt'].includes(c.op) && cut(c.newText)) texts.push(h('span', 'pv-typed', cut(c.newText)));
        }
        const gone = law.end != null;
        texts.forEach((t, i) => {
          const old = i < texts.length - 1 || gone;
          item.append(h('p', 'pv-text', old ? h('del', '', t) : t, i ? null : first.gap));
        });
        if (cut(law.toWit) && !gone && texts.length === 1) item.append(h('p', 'pv-wit', h('i', '', 'To wit: '), cut(law.toWit)));
        for (const c of history) {
          item.append(h('p', 'pv-change', `${ENDED[c.op] ?? 'Changed'} in week ${c.week}`, cut(c.text) ? `: ${quoted(c.text)}` : '.'));
        }
        if (gone && !history.some((c) => c.op === 'repeal')) item.append(h('p', 'pv-change', `${ENDED[law.end.why] ?? 'Ended'}.`));
        list.append(item);
      }
      kids.push(h('h2', '', 'The statute book'), list);
    }
    const now = later.map((c, i) => h('li', '', line(c, `later-${i}`)));
    if (now.length) kids.push(h('h2', '', 'Where they are now'), h('ul', 'pv-later', ...now));
    const leaf = h('div', 'pv-leaf', ...kids), sheet = h('section', 'pv-paper pv-back', h('div', 'pv-page', leaf));
    sheet.setAttribute('aria-label', 'Overleaf'); over.replaceChildren(...(kids.length ? [sheet] : []));
  }

  const find = (name) => (name ? scroller.querySelector(`[data-line="${name}"]`) : null);
  return {
    update(next) {
      const before = state; state = next;
      if (next.screen !== 'ending') {
        if (!open) return;
        open = false; shown = null; plate = null; scroller.hidden = true;
        for (const el of [page, acts, over]) el.replaceChildren();
        return;
      }
      const first = !open; open = true;
      scroller.classList.toggle('pv-calm', next.settings?.motion === false);
      if (first || shown !== next.paper || before?.ending !== next.ending) {
        // A late lead story from Claude reprints the page: same picture, same place on the page, same line in focus.
        const held = document.activeElement?.dataset?.line, a = shown?.shot, b = next.paper?.shot;
        if (!shown || !next.paper || a?.slot !== b?.slot || a?.week !== b?.week) plate = null;
        shown = next.paper; scroller.hidden = false;
        print(); if (first || before?.ending !== next.ending) buttons(); overleaf();
        if (first) { scroller.scrollTop = 0; paper.focus({ preventScroll: true }); } else find(held)?.focus({ preventScroll: true });
      }
      if (before?.panel && !next.panel && asked) { // the record has been read: back to the tapped line, if nobody took the focus
        if (!document.activeElement || document.activeElement === document.body) find(asked)?.focus({ preventScroll: true });
        asked = null;
      }
    },
    dispose() { dead = true; scroller.remove(); },
  };
}
