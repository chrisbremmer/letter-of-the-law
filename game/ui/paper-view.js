// The ending: The Verbatim Echo. One printed front page made to be screenshotted, then its buttons, then the statute book overleaf.
// Called by main.js like every interface module: mount(root, game, stage) -> { update(state), dispose() }. Styles: paper-view.css.
// It prints only Claims, the player's own words, and what the state says outright (town, week, how it ended).
import { engrave } from '../stage/plate.js';
import { shareLink } from '../shell/town-code.js';
import { crop, reason } from './plate-crop.js';
import { clipping } from './clipping.js';

const SEND = 72;               // the red button under the page, in CSS pixels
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
 * part: the piece of the picture to print, from crop(). part.face: whose portrait it is, 0..1 each way in the print. Round it the tones are
 * the true ones with the shadows opened, so that eyes, nose and mouth show in every skin, by day and by lantern.
 */
export function prepare(src, w, hgt, part) {
  const canvas = (cw, ch) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
  const c = canvas(w, hgt), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, part.x, part.y, part.w, part.h, 0, 0, w, hgt);
  const image = g.getImageData(0, 0, w, hgt), d = image.data, light = (a, i) => (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255;
  const soft = (cw, ch) => { // the same picture without anything finer than cw by ch
    const small = canvas(cw, ch), sg = small.getContext('2d'), back = canvas(w, hgt);
    const b = back.getContext('2d', { willReadFrequently: true });
    sg.imageSmoothingQuality = b.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, cw, ch); b.drawImage(small, 0, 0, w, hgt);
    return b.getImageData(0, 0, w, hgt).data; };
  const wide = soft(20, 13), fine = soft(320, 200);
  const F = part.face, fx = F ? F.x * w : 0, fy = F ? F.y * hgt : 0, reach = part.reach * w;
  let dim = 0, n = 0;                                    // how light the face itself is: half way down the tones is where lines tell most
  if (F) for (let i = 0; i < d.length; i += 64) { const p = i / 4; if (Math.hypot(p % w - fx, Math.floor(p / w) - fy) < reach * 0.3) {
    dim += light(d, i); n++; } }
  const much = n ? Math.max(0, Math.min(1, (0.56 - dim / n) / 0.2)) : 0;        // a face in full sun has its lines already
  const open = n ? Math.max(0.35, Math.min(1, Math.log(0.6) / Math.log(Math.min(0.9, Math.max(0.04, dim / n))))) : 1;
  for (let i = 0; i < d.length; i += 4) {
    const near = much ? much * Math.max(0, Math.min(1, 2 - 2 * Math.hypot((i / 4) % w - fx, Math.floor(i / 4 / w) - fy) / reach)) : 0;
    const round = light(wide, i), most = Math.max(fine[i], fine[i + 1], fine[i + 2]), least = Math.min(fine[i], fine[i + 1], fine[i + 2]);
    const grey = 1 - Math.min(1, ((most - least) / (most + 12)) * 1.9);
    const v = Math.min(1, (light(d, i) / (round + 0.12)) * (0.35 + round * 0.3)) ** 1.25;
    const flat = Math.min(1, 0.03 + v + (1 - v) * grey * 0.75 * Math.min(1, v * 4)); // true black stays black
    d[i] = d[i + 1] = d[i + 2] = 255 * (near ? flat + (Math.min(0.92, light(d, i) ** open) - flat) * near : flat);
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
 * `still(paper)` is optional: it answers with a photograph that belongs to this paper, { src, at, heads, caption } as in shell/album.js,
 * where src is a Blob, an ImageBitmap or a canvas, or with null.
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
  let state = null, shown = null, book = null, plate = null, cast = null, open = false, asked = null, dead = false, moved = [], shownPicture = null;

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

  /** The verdict, and below it why it was that one: the marks are the game's own, and the figures those on the counters. */
  function said(verdict) {
    const why = reason(state.ending); if (!usable(verdict) && !why) return null;
    return h('div', 'pv-said', usable(verdict) ? h('p', '', line(verdict, 'verdict')) : null, why ? h('p', 'pv-why', why) : null);
  }
  /**
   * On a phone the whole page and the button to send it belong on one screen. What is wanted least goes overleaf until they are,
   * and nothing is lost. Not at larger text: there the page is meant to scroll.
   */
  function squeeze(press) {
    moved = []; if (!matchMedia('(max-width: 760px) and (orientation: portrait)').matches || (state.settings?.text ?? 1) > 1) return;
    const small = [...press.querySelectorAll('.pv-ad')].slice(1), list = [...small, press.querySelector('.pv-correction'), press.querySelector('.pv-ads')];
    for (const el of list.filter(Boolean)) { if (page.offsetHeight + SEND <= scroller.clientHeight) return; el.remove(); moved.push(el); }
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
      plate ??= makePlate(p); press.append(plate); plate.querySelector('.pv-stamp')?.remove();
      if (STAMP[how]) plate.append(h('b', 'pv-stamp', STAMP[how]));
    }
    const ads = (p.ads ?? []).filter(usable).slice(0, 2);
    const small = h('div', 'pv-ads', ...ads.map(ad));
    small.setAttribute('role', 'group'); small.setAttribute('aria-label', 'Advertisements');
    const brief = cut(p.lead?.text, STORY).length < 240 ? ' pv-brief' : cut(p.lead?.text, STORY).length < 420 ? ' pv-mid' : '';
    press.append(...[block(`pv-lead${brief}`, p.lead, 'lead'), pairs(p.pairs ?? []), block('pv-best', p.best, 'best', 'Who did best'),
      block('pv-correction', p.correction, 'correction', 'Correction'), ads.length ? small : null,
      said(p.verdict), block('pv-hook', p.hook, 'hook')].filter(Boolean));
    press.classList.toggle('pv-one', (p.pairs ?? []).filter((x) => cut(x.wrote)).length === 1);
    press.classList.toggle('pv-thin', press.textContent.length < 560); // little news makes a short page, not a stretched one
    page.replaceChildren(press); squeeze(press);
  }

  // ---- the picture ---------------------------------------------------------------------------------
  /** The engraving at this size. what: { src, at, heads, drawn }, where a drawn picture needs no evening out. */
  const cutPlate = (what, w, hgt) => engrave(what.drawn ? woodcut(w, hgt)
    : prepare(what.src, w, hgt, crop(what.src.width, what.src.height, w / hgt, what)), w, hgt);
  function makePlate(printed) {
    const frame = h('div', 'pv-frame'), note = h('figcaption', '', '\u00a0'), fig = h('figure', 'pv-plate', frame, note);
    const set = async (what, caption) => {
      // cut to the shape of the frame, so that nothing of it is lost, and finer where the page is large
      const wide = Math.round(Math.min(1100, Math.max(640, frame.clientWidth * 1.15))),
        tall = Math.round(wide * (frame.clientHeight || 400) / (frame.clientWidth || 640));
      const c = await cutPlate(what, wide, tall);
      if (dead || plate !== fig) return;
      cast = what; c.className = 'pv-new'; c.onanimationend = () => { c.className = ''; }; // or the ink would dry again at every reprint
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Engraving. ${caption}.`);
      frame.replaceChildren(c); note.textContent = `${caption}.`;
    };
    const now = async () => {
      const live = stage && !stage.lost ? await Promise.resolve(stage.capture(960, 600)).catch(() => null) : null;
      return live ? set({ src: live }, 'Port Verbatim, as the edition went to press') : set({ drawn: true }, 'Port Verbatim, from the sea');
    };
    const run = async () => {
      await new Promise((r) => { setTimeout(r, 60); }); // let the page be laid out and painted first
      const found = still ? await still(printed) : null; if (!found) return now();
      const src = found.src instanceof Blob ? await createImageBitmap(found.src) : found.src;
      return set({ ...found, src }, found.caption ?? when(printed.shot));
    };
    run().catch(() => now()).catch(() => fig.classList.add('pv-noplate')); // no picture is better than no paper
    return fig;
  }

  // ---- the picture to keep ------------------------------------------------------------------------------
  /** The page as one image, on top of everything. Saving is the browser's own: a finger held on it, or a right click. */
  async function keep(e) {
    const from = e.currentTarget, p = state.paper ?? {}, town = state.code; if (from.dataset.busy) return; from.dataset.busy = '1';
    const pair = p.pairs?.find((x) => x.did && x.did.refs?.some((r) => p.headline?.refs?.includes(r))) ?? p.pairs?.find((x) => x.did) ?? p.pairs?.[0];
    try {
      const c = await clipping({ headline: p.headline?.text, wrote: pair && cut(pair.wrote), did: pair?.did?.text,
        verdict: p.verdict?.text, why: reason(state.ending),
        stamp: STAMP[state.ending?.how], town, week: state.ending?.week ?? state.week, of: state.of,
        invite: `Same town, your turn: ${shareLink(town).replace(/^https?:\/\//, '') || `town ${town}`}` }, (w, t) => cutPlate(cast ?? {
          drawn: true }, Math.round(w), t));
      const blob = await new Promise((ok) => { c.toBlob(ok, 'image/png'); }); if (dead || !open || !blob) return;
      const file = new File([blob], `verbatim-echo-${town}.png`, { type: 'image/png' }), url = URL.createObjectURL(blob), img = h('img');
        img.src = url;
      img.alt = `The front page of The Verbatim Echo${p.headline ? `: ${p.headline.text}` : ''}`;
      const told = h('p', 'pv-kept', matchMedia('(pointer: coarse)').matches ? 'Hold a finger on the picture to save it.' : 'Right-click the picture to save it.');
      told.setAttribute('role', 'status');
      const press = (text, fn, cls) => { const b = h('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
      const shut = () => { box.close(); };
      const sends = Boolean(navigator.canShare?.({ files: [file] })),
        copies = typeof ClipboardItem === 'function' && Boolean(navigator.clipboard?.write);
      const box = h('dialog', 'pv-keep', img, told, h('div', 'pv-keeps',
        sends ? press('Send it', async () => { try { await navigator.share({ files: [file] }); } catch (x) {
          if (x?.name !== 'AbortError') told.textContent = 'Sending is blocked here. Save the picture and send that.'; } },
            'pv-copy') : null,
        copies && !sends ? press('Copy the picture', async () => { try { await navigator.clipboard.write([new ClipboardItem({
          'image/png': blob })]);
          told.textContent = 'Copied. Paste it to a friend.'; } catch {
            told.textContent = 'Copying is blocked here. Right-click the picture to save it.'; } }, 'pv-copy') : null,
        press('Close', shut, 'pv-link')));
      box.setAttribute('aria-label', 'The front page as a picture'); box.onclick = (x) => { if (x.target === box) shut(); };
      box.onclose = () => { box.remove(); URL.revokeObjectURL(url); shownPicture = null; from.focus?.({ preventScroll: true }); };
      shownPicture?.close(); shownPicture = box; root.append(box); box.showModal();
    } finally { delete from.dataset.busy; }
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
    acts.replaceChildren(h('div', 'pv-ticket', h('div', 'pv-send', send, go('Keep the picture', keep, 'pv-photo'), share), say, words,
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
    if (moved.length) kids.unshift(h('h2', '', 'Also in this edition'), h('div', 'pv-also', ...moved));
    const leaf = h('div', 'pv-leaf', ...kids), sheet = h('section', 'pv-paper pv-back', h('div', 'pv-page', leaf));
    sheet.setAttribute('aria-label', 'Overleaf'); over.replaceChildren(...(kids.length ? [sheet] : []));
  }

  const find = (name) => (name ? scroller.querySelector(`[data-line="${name}"]`) : null);
  return {
    update(next) {
      const before = state; state = next;
      if (next.screen !== 'ending') {
        if (!open) return;
        open = false; shown = null; plate = cast = null; moved = []; shownPicture?.close(); scroller.hidden = true;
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
    dispose() { dead = true; shownPicture?.close(); scroller.remove(); },
  };
}
