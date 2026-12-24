// What every piece of paper needs: building elements safely, moving focus, speaking to screen readers, captions, text size, reduced motion,
// and telling the stage how much of the view the paper covers. Also the Residents list, which reaches everybody without a pointer.
// main.js mounts it; sheet.js, cards.js and counters.js import the helpers.
import { ROSTER } from '../data/roster.js';
import { nameOf, roleOf } from '../story/text.js';
import { bust } from './cards.js';

const RESIDENTS = 203;

/** An element. Text always goes in as text, never as markup. on* are listeners; true and false set and clear an attribute. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v);
  }
  if (tag === 'button' && !props.type) el.type = 'button';
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false && x !== ''));
  return el;
}

/** Our own drawings, written as SVG text in this folder. Nothing typed by anybody may come through here. */
const drawn = new Map();
export function art(markup, viewBox = '0 0 48 48') {
  if (!drawn.has(markup)) {
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false">${markup}</svg>`,
        'image/svg+xml');
    if (drawn.size > 600) drawn.clear();
    drawn.set(markup, document.importNode(doc.documentElement, true));
  }
  return drawn.get(markup).cloneNode(true);
}

/** The player's words for the page: exactly as typed, less the invisible marks that would turn the text round them. */
export const typed = (text) => String(text ?? '').replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '');

export const reduced = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const narrow = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;

// ---- speaking -------------------------------------------------------------------------------------------
let live = null, captioned = null, captionTimer = 0;
/** Read aloud by a screen reader once it has finished what it is saying. */
export function say(...parts) {
  const text = parts.flat(3).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); if (!live || !text) return;
  live.textContent = ''; setTimeout(() => { if (live) live.textContent = text; }, 60);
}
/** A sound that matters, in words. */
export function caption(text, ms = 3200) {
  if (!captioned) return;
  clearTimeout(captionTimer); captioned.textContent = text; captioned.hidden = !text;
  captionTimer = setTimeout(() => { if (captioned) captioned.hidden = true; }, ms);
}

// ---- paper ------------------------------------------------------------------------------------------------
/** Tells the stage which edges are covered, so that it frames its subject in what is left. Uses layout boxes, so a sheet still sliding counts. */
export function fit(stage) {
  const box = { top: 0, right: 0, bottom: 0, left: 0 }, bill = document.getElementById('bill');
  if (bill && narrow()) box.top = bill.offsetTop + bill.offsetHeight;
  for (const el of document.querySelectorAll('.leaf.down')) {
    if (el.offsetWidth > innerWidth * 0.7) box.bottom = Math.max(box.bottom, innerHeight - el.offsetTop);
    else if (el.offsetLeft > innerWidth / 2) box.right = Math.max(box.right, innerWidth - el.offsetLeft);
  }
  const key = JSON.stringify(box); if (key === fit.last && fit.stage === stage) return;
  fit.last = key; fit.stage = stage; fit.box = box; stage?.setInset?.(box);
}
/** The part of the window that no paper covers: where the stage puts its subject. In CSS pixels. */
export function uncovered() {
  const { top = 0, right = 0, bottom = 0, left = 0 } = fit.box ?? {};
  return { left, top, width: Math.max(64, innerWidth - left - right), height: Math.max(64, innerHeight - top - bottom) };
}

/** A lower edge torn by hand, different for every sheet. */
function tear(el, seed) {
  const pts = ['0 0', '100% 0'], n = 46, r = (k) => Math.abs((Math.sin((k + seed) * 12.9898) * 43758.5453) % 1); let y = 0;
  for (let k = 0; k <= n; k++) { y = y * 0.6 + r(k) * 3.4;
      pts.push(`${(100 - (k * 100) / n).toFixed(1)}% calc(100% - ${(1 + y).toFixed(1)}px)`); }
  el.style.clipPath = `polygon(${pts.join(',')})`;
}

let leaves = 0;
/**
 * One sheet of paper: a part that scrolls and a foot that does not. down() lays it on the stage, up() takes it away.
 * back: give the focus back to whatever had it, when the sheet goes.
 */
export function leaf(root, stage, { cls = '', back = false } = {}) {
  const body = h('div', { class: 'body' }), foot = h('div', { class: 'foot' }), paper = h('div', { class: 'paper' }, body, foot);
  const el = h('section', { class: `leaf ${cls}`, tabindex: '-1', inert: true }, paper); root.append(el);
  let on = false, from = null, frame = 0;
  tear(paper, ++leaves * 7);
  const measure = () => { frame = 0; el.classList.toggle('more', body.scrollHeight - body.clientHeight - body.scrollTop > 16); fit(stage); };
  const soon = () => { frame ||= requestAnimationFrame(measure); };
  const sizes = new ResizeObserver(soon); sizes.observe(el); sizes.observe(body); body.addEventListener('scroll', soon, { passive: true });
  const holds = () => el.contains(document.activeElement);
  return { el, body, foot, holds,
    get on() { return on; },
    /** focus: true moves to the sheet itself, an element moves there, false leaves it. */
    down({ label, body: b, foot: f = [], focus = true, role = 'region' }) {
      if (!on) { from = document.activeElement; on = true; el.inert = false; el.classList.add('down'); }
      el.setAttribute('aria-label', label); el.setAttribute('role', role);
      body.replaceChildren(...b.flat(3).filter(Boolean)); foot.replaceChildren(...f.flat(3).filter(Boolean));
          foot.hidden = !foot.childElementCount; body.scrollTop = 0;
      el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh');
      if (focus) (focus === true ? el : focus).focus({ preventScroll: true });
      soon();
    },
    up() {
      if (!on) return; const had = holds(); on = false; el.classList.remove('down', 'more'); el.inert = true;
      if (back && had && from?.isConnected && !from.closest('[inert]')) from.focus({ preventScroll: true });
      from = null; soon();
    },
    dispose() { cancelAnimationFrame(frame); sizes.disconnect(); el.remove(); } };
}

/** The red action of a sheet, and its quiet links. */
export const act = (text, onclick, more = {}) => h('button', { class: 'act', onclick, ...more }, h('span', {}, text));
export const link = (text, onclick, more = {}) => h('button', { class: 'link', onclick, ...more }, text);

// ---- the Residents list -------------------------------------------------------------------------------------
function residents(root, game) {
  const find = h('input', { type: 'search', id: 'who-find', autocomplete: 'off', enterkeyhint: 'search', maxlength: '40' });
  const list = h('ul', {}), none = h('p', { class: 'none', hidden: true }, 'Nobody here answers to that.');
  const heard = h('p', { class: 'aside', role: 'status' });
      // inside the dialog: everything outside it is silent while it is open
  const name = h('h2', { id: 'who-title', class: 'title', tabindex: '-1' }, 'Residents'), shut = () => game.do({ do: 'close' });
  const box = h('dialog', { id: 'residents', 'aria-labelledby': 'who-title' }, h('div', { class: 'paper' },
    h('header', {}, name, link('Close', shut)),
    h('label', { for: 'who-find' }, 'Find a name or a trade'), find, h('div', { class: 'body', tabindex: '-1' }, list, none), heard));
  root.append(box);
  let rows = [], filling = 0;
  const sift = () => {
    const q = find.value.trim().toLowerCase(); let n = 0;
    for (const r of rows) { r.el.hidden = Boolean(q) && !r.key.includes(q); if (!r.el.hidden) n++; }
    none.hidden = n > 0 || rows.length < RESIDENTS; return n;
  };
  function fill() {                                                   // a few at a time: 203 portraits in one go would hold up a phone
    for (let i = rows.length, end = Math.min(RESIDENTS, i + 24); i < end; i++) {
      const el = h('li', {}, h('button', { onclick: () => game.do({ do: 'open', panel: 'person', id: i }) }, bust(i), h('b', {}, nameOf(i)),
          h('i', {}, roleOf(i))));
      rows.push({ el, key: `${nameOf(i)} ${roleOf(i)}`.toLowerCase() }); list.append(el);
    }
    sift(); filling = rows.length < RESIDENTS ? requestAnimationFrame(fill) : 0;
  }
  let told = 0;
  find.addEventListener('input', () => { const n = sift(); clearTimeout(told);
      told = setTimeout(() => { heard.textContent = n === 1 ? '1 person' : `${n} people`; }, 500); });
  box.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
  box.addEventListener('click', (e) => { if (e.target === box) shut(); });
  return { show(on) {
    if (on === box.open) return;
    if (!on) { cancelAnimationFrame(filling); filling = 0; box.close(); return; }
    find.value = ''; box.showModal(); (matchMedia('(pointer: fine)').matches ? find : name).focus();
        if (rows.length < RESIDENTS && !filling) fill(); else sift();
  }, dispose() { cancelAnimationFrame(filling); clearTimeout(told); box.remove(); } };
}

// ---- the module ------------------------------------------------------------------------------------------------
export function mount(root, game, stage) {
  const html = document.documentElement, was = { note: null };
  live = h('div', { class: 'aside', role: 'status', 'aria-live': 'polite' }); captioned = h('p', { id: 'caption', hidden: true });
      root.append(live, captioned);
  const people = residents(root, game);

  const keys = (e) => { if (e.key === 'Escape' && game.state.panel && !e.defaultPrevented && !e.isComposing) { e.preventDefault();
      game.do({ do: 'close' }); } };
  addEventListener('keydown', keys);
  // Safari does not focus a button that is pressed, and a card gives the focus back to whatever had it.
  const pressed = (e) => { const b = e.target.closest?.('button'); if (b && document.activeElement !== b) b.focus({ preventScroll: true }); };
  root.addEventListener('click', pressed, true);

  // On phones the keyboard covers the foot of the page without telling the layout, so the paper is lifted by hand.
  const view = window.visualViewport;
  const keyboard = () => {
    const covered = view ? Math.max(0, innerHeight - view.height - view.offsetTop) : 0, up = covered > 140 && view.scale < 1.05;
    html.style.setProperty('--kb', `${up ? Math.round(covered) : 0}px`); html.toggleAttribute('data-kb', up); fit(stage);
  };
  const turned = () => fit(stage);
  view?.addEventListener('resize', keyboard); view?.addEventListener('scroll', keyboard); addEventListener('resize', turned);

  const me = {
    update(state) {
      const { motion, text } = state.settings ?? {};
      html.dataset.motion = motion === false ? 'off' : 'on'; html.style.setProperty('--text', Number(text) || 1);
      people.show(state.panel?.kind === 'residents');
      if (state.note && state.note !== was.note) say(state.note);
      was.note = state.note;
    },
    dispose() {
      people.dispose(); live.remove(); captioned.remove(); live = captioned = null; clearTimeout(captionTimer); fit.last = null;
      removeEventListener('keydown', keys); root.removeEventListener('click', pressed, true); removeEventListener('resize', turned); view?.removeEventListener('resize', keyboard);
          view?.removeEventListener('scroll', keyboard);
    } };
  me.update(game.state); return me;
}
