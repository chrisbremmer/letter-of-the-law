// "How Claude built this": a brass rail that wipes from picture to picture, with one number and one short text a stop.
// Mounted by main.js like every ui module. It shows while state.panel.kind is 'built', and asks the game to close.
// The story is data (data/story.json, made from making-of/story.json): more acts, stops or pictures need no change here.
const FILE = new URL('../data/story.json', import.meta.url);
let ids = 0;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = String(text).slice(0, 400);
  return n;
};
const button = (cls, text, click) => {
  const b = el('button', cls, text); b.type = 'button'; b.tabIndex = 0; b.addEventListener('click', click);  // Safari's Tab needs the index
  return b;
};

export function mount(root, game) {
  const id = `bt${++ids}`, quiet = matchMedia('(prefers-reduced-motion: reduce)');
  let story = null, frames = [], pos = 0, stop = null, raf = 0;
  let shown = false, dragging = false, touched = false, still = false, loading = false, gone = false;

  // A modal dialog keeps focus inside, makes the game behind it inert, and gives focus back when it closes.
  const box = el('dialog', 'bt'), page = el('div', 'bt-page'), head = el('header', 'bt-head');
  const title = el('h2', 'bt-title', 'How Claude built this'), first = el('p', 'bt-first');
  box.setAttribute('aria-labelledby', `${id}-t`); title.id = `${id}-t`; title.tabIndex = -1;
  const close = () => game.do({ do: 'close', panel: 'built' });
  head.append(title, button('bt-close', 'Close', close), first);
  const figure = el('figure', 'bt-figure'), plate = el('div', 'bt-plate'), edge = el('i', 'bt-edge');
  const caption = el('figcaption', 'bt-caption'); figure.append(plate, caption);
  const words = el('article', 'bt-words'), acts = el('nav', 'bt-acts'); acts.setAttribute('aria-label', 'Acts');
  const rail = el('div', 'bt-rail'), track = el('div', 'bt-track'), ticks = el('div', 'bt-ticks'), knob = el('input', 'bt-knob');
  knob.type = 'range'; knob.min = 0; knob.step = 'any'; knob.value = 0; knob.tabIndex = 0;
  knob.setAttribute('aria-label', 'Rail, from the first town to the finished one'); ticks.setAttribute('aria-hidden', 'true');
  const back = button('bt-step', 'Back', () => step(-1)), next = button('bt-step bt-next', 'Next', () => step(1));
  track.append(ticks, knob); rail.append(back, track, next);
  const live = el('p', 'bt-live'); live.setAttribute('aria-live', 'polite');
  const foot = el('div', 'bt-foot'); foot.append(acts, rail); page.append(head, figure, words, foot, live); box.append(page); root.append(box);

  const figureOf = el('b'), labelOf = el('span');        // the big number and its words: the picture's own, or else the stop's
  const calm = () => still || quiet.matches;
  const nearest = () => frames[Math.round(pos)];

  function fill(f) {
    words.replaceChildren();
    const s = f.stop, num = el('p', 'bt-number'); num.append(figureOf, ' ', labelOf);
    words.append(el('p', 'bt-act', f.act.title), el('h3', 'bt-name', s.title), num, el('p', 'bt-text', s.text));
    if (s.tally) {
      const most = Math.max(...s.tally.map((t) => t.n)), list = el('ol', 'bt-tally');
      for (const t of s.tally) {
        const li = el('li'), bar = el('i'); bar.style.width = `${Math.max(1.5, (t.n / most) * 100)}%`;
        li.append(el('span', '', t.when), bar, el('b', '', t.n)); list.append(li);
      }
      words.append(list);
    }
    if (s.small) words.append(el('p', 'bt-small', s.small));
    if (s.sources?.length) words.append(el('p', 'bt-source', `Read from: ${s.sources.join(', ')}`));
    [...acts.children].forEach((b, i) => b.setAttribute('aria-current', i === f.actIndex));
  }

  /** Draws position v: whole numbers are pictures, and anything between is part-way through a wipe. */
  function draw(v) {
    if (!frames.length) return;
    pos = Math.min(frames.length - 1, Math.max(0, v)); knob.value = pos;
    const under = Math.floor(pos), part = pos - under;
    frames.forEach((f, i) => {
      const top = i === under + 1 && part > 0, look = f.img.style;
      look.visibility = i === under || top ? 'visible' : 'hidden';
      look.clipPath = top ? `inset(0 0 0 ${(1 - part) * 100}%)` : 'none'; look.zIndex = top ? 1 : 0;
    });
    edge.style.visibility = part > 0 ? 'visible' : 'hidden'; edge.style.left = `${(1 - part) * 100}%`;
    const f = nearest(); caption.textContent = f.pic.caption;
    figureOf.textContent = f.pic.number ?? f.stop.number; labelOf.textContent = f.pic.label ?? f.stop.label;
    if (f.stop !== stop) { stop = f.stop; fill(f); }
    // Not `disabled`, which would drop the keyboard's place on the page.
    back.setAttribute('aria-disabled', pos <= 0); next.setAttribute('aria-disabled', pos >= frames.length - 1);
  }
  function say() {
    const f = nearest(), s = f.stop, many = s.pictures.length, part = many > 1 ? `, ${f.k + 1} of ${many}` : '';
    knob.setAttribute('aria-valuetext', `Picture ${frames.indexOf(f) + 1} of ${frames.length}. ${s.title}${part}`);
    const sum = `${figureOf.textContent} ${labelOf.textContent}.`, text = f.k ? `${sum} ${f.pic.caption}` : `${s.title}. ${sum} ${s.text}`;
    if (live.textContent !== text) live.textContent = text;
  }
  /** At a large text size the picture may be far above the words. A new stop starts at its picture. */
  function top() {
    const up = figure.getBoundingClientRect().top;
    if (up < -40) box.scrollBy({ top: up - 12, behavior: calm() ? 'auto' : 'smooth' });
  }
  function go(to, ms = 420) {
    if (!frames.length) return;
    cancelAnimationFrame(raf); to = Math.min(frames.length - 1, Math.max(0, Math.round(to)));
    const from = pos;
    // A long jump does not flick through every picture on the way.
    if (calm() || from === to || Math.abs(to - from) > 1.5) { draw(to); say(); return; }
    let t0 = 0;
    raf = requestAnimationFrame(function tick(t) {
      t0 ||= t; const k = Math.min(1, (t - t0) / ms);
      if (k < 1) { draw(from + (to - from) * (1 - (1 - k) ** 3)); raf = requestAnimationFrame(tick); } else { draw(to); say(); }
    });
  }
  const step = (by) => { touched = true; go(Math.round(pos) + by); top(); };
  const release = () => { if (dragging) { dragging = false; go(pos, 240); } };
  const jumpAct = (by) => {
    const a = nearest().actIndex + by, i = frames.findIndex((f) => f.actIndex === a);
    go(i >= 0 ? i : by > 0 ? frames.length - 1 : 0);
  };

  knob.addEventListener('pointerdown', () => { touched = dragging = true; cancelAnimationFrame(raf); });
  for (const e of ['pointerup', 'pointercancel', 'change', 'blur']) knob.addEventListener(e, release);
  knob.addEventListener('input', () => {
    const v = Number(knob.value), here = Math.round(pos), there = Math.round(v);
    if (dragging) { draw(calm() ? there : v); knob.value = v; return; }
    // Without a drag, this is a screen reader's own nudge: move at least one picture.
    touched = true; go(v > pos ? Math.max(here + 1, there) : Math.min(here - 1, there));
  });
  knob.addEventListener('keydown', (e) => {
    const keys = {
      ArrowRight: () => step(1), ArrowUp: () => step(1), ArrowLeft: () => step(-1), ArrowDown: () => step(-1),
      Home: () => go(0), End: () => go(frames.length - 1), PageUp: () => jumpAct(1), PageDown: () => jumpAct(-1),
    };
    if (!frames.length || !keys[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
    touched = true; e.preventDefault(); keys[e.key]();
  });
  // The picture can be dragged too. Up and down still scrolls the page.
  let hold = null;
  const pull = (e) => (hold.x - e.clientX) / plate.clientWidth;
  plate.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary || !frames.length) return;
    touched = true; cancelAnimationFrame(raf); hold = { x: e.clientX, from: Math.round(pos) }; plate.setPointerCapture(e.pointerId);
  });
  plate.addEventListener('pointermove', (e) => { if (hold && !calm()) draw(hold.from + Math.min(1, Math.max(-1, pull(e)))); });
  const drop = (e) => {
    if (!hold) return;
    const up = e.type === 'pointerup', d = up ? pull(e) : 0, r = plate.getBoundingClientRect();
    // A tap turns the page: back on the left third, on elsewhere.
    const tap = up && Math.abs(d) < 0.015 ? (e.clientX - r.left < r.width / 3 ? -1 : 1) : 0;
    const to = hold.from + (tap || (Math.abs(d) > 0.12 ? Math.sign(d) : 0));
    hold = null; go(to, 240);
  };
  plate.addEventListener('pointerup', drop); plate.addEventListener('pointercancel', drop);
  // A phone's back gesture may close the dialog without asking first. Then the game has to be told.
  box.addEventListener('close', () => { if (shown) close(); });
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });

  function build() {
    title.textContent = story.title; first.textContent = story.first; frames = [];
    for (const n of [plate, ticks, acts]) n.replaceChildren();
    story.acts.forEach((act, actIndex) => {
      const start = frames.length;
      act.stops.forEach((s) => s.pictures.forEach((p, k) => {
        const pic = story.pictures[p], img = el('img', pic.tall ? 'bt-img bt-tall' : 'bt-img');
        img.alt = pic.alt; img.decoding = 'async'; img.draggable = false; img.dataset.src = new URL(pic.src, FILE);
        img.addEventListener('error', () => { img.style.opacity = 0; }); plate.append(img);
        ticks.append(el('i', k ? 'bt-minor' : frames.length === start ? 'bt-major bt-first-of' : 'bt-major'));
        frames.push({ act, actIndex, stop: s, pic, k, img });
      }));
      const b = button('bt-go', act.title, () => { touched = true; go(start); top(); });
      b.style.flexGrow = frames.length - start; acts.append(b);
    });
    plate.append(edge); knob.max = frames.length - 1; acts.style.setProperty('--n', Math.max(2, frames.length));
    for (const n of [figure, rail, acts]) n.hidden = false;
    stop = null; draw(0); say(); fetchPictures();
  }
  /** One picture at a time and in order, except that the one being looked at goes first. */
  async function fetchPictures() {
    for (;;) {
      const at = Math.floor(pos), order = [at, at + 1, ...frames.keys()].map((i) => frames[i]);
      const f = order.find((x) => x && !x.img.getAttribute('src')); if (!f || gone) return;
      f.img.src = f.img.dataset.src; await f.img.decode().catch(() => {});
      if (f === frames[1]) nudge();
    }
  }
  /** Shows once that the rail moves. */
  function nudge() {
    if (touched || calm() || !box.open) return;
    let t0 = 0;
    raf = requestAnimationFrame(function tick(t) {
      t0 ||= t; const k = (t - t0) / 1300; if (touched) return;
      draw(k < 1 ? 0.22 * Math.sin(Math.PI * k) ** 2 : 0); if (k < 1) raf = requestAnimationFrame(tick);
    });
  }
  async function load() {
    if (story || loading) return;
    loading = true; for (const n of [figure, rail, acts]) n.hidden = true;
    words.replaceChildren(el('p', 'bt-text', 'Fetching the scrapbook.'));
    try {
      const r = await fetch(FILE); if (!r.ok) throw new Error('no story');
      story = await r.json(); if (!gone) build();
    } catch {
      story = null;
      const sorry = el('p', 'bt-text', 'The scrapbook did not arrive. The game is unaffected.');
      words.replaceChildren(sorry, button('bt-again', 'Try again', load));
    }
    loading = false;
  }
  return {
    update(state) {
      still = state.settings?.motion === false;
      const open = shown = state.panel?.kind === 'built';
      if (open && !box.open) { box.showModal(); title.focus({ preventScroll: true }); box.scrollTop = 0; load(); }
      if (!open && box.open) { cancelAnimationFrame(raf); draw(Math.round(pos)); box.close(); }
    },
    dispose() { gone = true; shown = false; cancelAnimationFrame(raf); if (box.open) box.close(); box.remove(); },
  };
}
