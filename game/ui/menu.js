// The menu: the way to the statute book and the residents, sound, motion, text size, picture quality, the town code and how to pass it on,
// a new town, the rules on one screen, and how the game was built. Styles: menu.css.
// Called by main.js like every interface module: mount(root, game, stage) -> { update(state), dispose() }.
import { parseTown, shareLink, townHash } from '../shell/town-code.js';

/** One element. Text goes in as text nodes only. */
function h(tag, cls, props = {}, ...kids) {
  const el = document.createElement(tag); if (cls) el.className = cls; if (tag === 'button') el.type = 'button';
  for (const [k, v] of Object.entries(props)) { if (k.startsWith('on')) el[k] = v;
      else if (v !== null && v !== false) el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}
const HELP = [
  ['Read the trouble.', 'Every Monday somebody brings you a problem.'],
  ['Write one law.', 'Use your own words, or take a ticket. Mr Tench reads it back.'],
  ['Set the seal.', 'The town does exactly what the law says, for a week.'],
  ['See who got round it.', 'Next Monday, mend the law, repeal it, or leave it alone.']];
const MARKS = [['Purse', 'nothing owed'], ['Bread', '2 days or more'], ['Trust', '40 or more']];

let made = 0;
export function mount(root, game, stage) {
  // shut first, so that focus goes home before it moves on
  const id = `mn${++made}`, go = (panel) => async () => { await game.do({ do: 'close' }); game.do({ do: 'open', panel }); };
  let S = null, view = 'main', from, load = 0, wait = false, leaving = 'new';
  const told = h('p', 'mn-told', { role: 'status' }), tell = (text = '') => { told.textContent = text; };
  const link = (text, onclick, more = {}) => h('button', 'mn-link', { onclick, ...more }, text);

  // ---- settings: printed words, one of them underlined ------------------------------------------------------------------
  const rows = [];
  function choice(label, options, get, put, note) {
    const name = `${id}-${rows.length}`, inputs = options.map(([text, value]) => {
      const input = h('input', '', { type: 'radio', name, onchange: () => { tell(); put(value); } }); input._value = value;
      return [input, text]; });
    const el = h('div', 'mn-row', { role: 'radiogroup', 'aria-labelledby': `${name}l`, 'aria-describedby': note ? `${name}n` : null },
        h('span', 'mn-label', { id: `${name}l` }, label),
      h('div', 'mn-options', {}, ...inputs.map(([input, text]) => h('label', '', {}, input, h('span', '', {}, text)))),
          note && h('p', 'mn-note', { id: `${name}n` }, note));
    rows.push(() => inputs.forEach(([input]) => { input.checked = input._value === get(); })); return el;
  }
  const kept = (key, options, label, note) => choice(label, options, () => S.settings[key], (value) => game.do({ do: 'set', key, value }),
      note);
  const claude = kept('claude', [['On', true], ['Off', false]], 'Claude',
      'Mr Tench may consult Claude when you ask him to. It uses your own allowance.');
  const settings = h('section', 'mn-part', { 'aria-label': 'Settings' },
    kept('sound', [['On', true], ['Off', false]], 'Sound'), kept('motion', [['Full', true], ['Less', false]], 'Motion'),
    kept('text', [['100%', 1], ['125%', 1.25], ['150%', 1.5], ['200%', 2]], 'Text size'),
    // The save has no place for this one yet, so it holds until the page is loaded again.
    choice('Picture', [['Full', 0], ['Lighter', 2], ['Lightest', 3]], () => load, (n) => { load = n; stage.setLoad(n); },
        'Lighter runs more smoothly. It lasts until the page is reloaded.'), claude);

  // ---- the town and its code --------------------------------------------------------------------------------------------
  const code = h('b', 'mn-code'), address = h('input', 'mn-address',
      { readonly: true, 'aria-label': 'The link to this town', onfocus: () => address.select() });
  const copyIt = link('Copy the link', () => {
    address.focus({ preventScroll: true }); address.select(); address.setSelectionRange(0, address.value.length);
    const done = () => tell(shareLink(S.code) ? 'Copied. Your friend gets the same town.'
      : 'Copied. Your friend pastes it into this menu.');
    // must run inside the tap, before anything is awaited
    let old = false; try { old = document.execCommand('copy'); } catch { /* some frames throw */ }
    if (old) { copyIt.focus({ preventScroll: true }); return done(); }
    const stuck = () => { address.classList.remove('mn-off'); address.focus({ preventScroll: true }); address.select();
        tell('This browser will not copy. It is selected: copy it by hand.'); };
    // a sandboxed frame may never answer
    const late = new Promise((ok, no) => { setTimeout(no, 1500); });
    try { Promise.race([navigator.clipboard.writeText(address.value), late]).then(done, stuck); } catch { stuck(); }
  });
  const visit = h('input', 'mn-visit', { id: `${id}v`, inputmode: 'numeric', autocomplete: 'off', maxlength: '400', placeholder: '1234',
      enterkeyhint: 'go' });
  const travel = (e) => {
    // the number alone, or whatever a friend sent it in: the whole link, or a sentence
    e.preventDefault(); const sent = visit.value, found = /town-(\d{4})(?!\d)/i.exec(sent) ?? /(?:^|\D)(\d{4})(?!\d)/.exec(sent);
    const to = parseTown(townHash(found?.[1])).code;
    if (to === null) { visit.focus(); return tell('A town code is a number from 1000 to 9999.'); }
    if (to === S.code) return tell('You are in that town now.');
    // bindTown hears it, and asks before a run is left
    try { location.hash = townHash(to); } catch {
      return tell('This page cannot go there by itself. Open your friend’s link.'); }
    game.do({ do: 'close' });
  };
  const town = h('section', 'mn-part mn-town', { 'aria-label': 'This town' }, h('p', 'mn-here', {}, 'Town ', code), address,
    h('div', 'mn-pair', {}, copyIt, h('claude-share', 'mn-share')),
    h('form', 'mn-form', { onsubmit: travel, novalidate: true }, h('label', '', { for: `${id}v` }, 'Go to a friend’s town'), visit,
        h('button', 'mn-link', { type: 'submit' }, 'Go')));

  // ---- leaving ----------------------------------------------------------------------------------------------------------
  const asked = h('h3', '', { tabindex: '-1' }), warned = h('p'), yes = h('button', 'act mn-act', { onclick: () => leave() });
  const doubt = h('section', 'mn-view', { hidden: true }, asked, warned, yes, link('Stay here', () => show('main', true)));
  async function leave() {
    if (wait) return; wait = true; yes.setAttribute('aria-disabled', 'true'); tell('One moment.');
    // a new town straight from here, without the ending of the old one in between
    const kind = S.of === 10 ? 'ten' : 'new', before = game.state.code;
    await game.do(leaving === 'new' ? { do: game.state.screen === 'ending' ? 'again' : 'quit', kind } : { do: 'resign' });
    const over = game.state.screen === 'ending' || game.state.code !== before;
    wait = false; yes.removeAttribute('aria-disabled');
    tell(over && (leaving === 'resign' || game.state.code !== before) ? '' : 'That cannot be done just now. Try again in a moment.');
  }
  const ask = (what) => (e) => {
    leaving = what; if (S.screen === 'ending') return leave();
    asked.textContent = what === 'new' ? 'Start a new town?' : 'Resign?';
    warned.textContent = what === 'new' ? 'Your term here ends now, and this town is not kept.'
      : 'Your term ends now. The Echo will print what you did.';
    yes.textContent = what === 'new' ? 'Start a new town' : 'Resign'; show('doubt', e.currentTarget);
  };
  const resign = link('Resign', ask('resign'));

  // ---- the views --------------------------------------------------------------------------------------------------------
  const helpHead = h('h3', '', { tabindex: '-1' }, 'How to play');
  const help = h('section', 'mn-view mn-help', { hidden: true }, helpHead,
    h('ol', '', {}, ...HELP.map(([a, b]) => h('li', '', {}, h('b', '', {}, a), ` ${b}`))),
    h('h4', '', {}, 'To keep the job, on the last Sunday'),
        h('dl', '', {}, ...MARKS.map(([k, v]) => h('div', '', {}, h('dt', '', {}, k), h('dd', '', {}, v)))),
    h('p', '', {}, 'You go early if Purse is below nothing, or Trust below 25, two Sundays running, '
      + 'or if a tenth of the town goes two days unfed.'),
    h('p', '', {}, 'Each law costs 6 shillings a week to watch.'),
    h('p', '', {}, 'Drag to look round. Tap anybody to see what they are up to.'),
    h('p', 'mn-keys', {}, 'Keys: Tab moves, Enter opens, Escape closes. Ctrl or Cmd with Enter reads your law to the clerk.'),
        link('Back to the menu', () => show('main', true)));
  const helpLink = link('How to play', (e) => show('help', e.currentTarget));
  const main = h('div', 'mn-view', {}, h('nav', 'mn-part mn-ways', { 'aria-label': 'Places' }, link('Statute book', go('book')),
      link('Residents', go('residents')), helpLink),
    settings, town, h('div', 'mn-part mn-ways', {}, link('New town', ask('new')), resign, link('How Claude built this', go('built'))));
  const body = h('div', 'mn-body', {}, main, help, doubt);
  const box = h('dialog', 'mn', { 'aria-labelledby': `${id}t` }, h('div', 'mn-paper', {},
    h('header', 'mn-head', {}, h('h2', 'mn-title', { id: `${id}t`, tabindex: '-1' }, 'Menu'),
        link('Close', () => game.do({ do: 'close' }))), body, told));
  root.append(box);

  /** opener gets the focus back. It is passed in, because Safari does not focus a button that is clicked. */
  function show(next, opener) {
    if (next !== 'main') from = opener;
    view = next; tell(); main.hidden = next !== 'main'; help.hidden = next !== 'help'; doubt.hidden = next !== 'doubt'; body.scrollTop = 0;
    if (opener) (next === 'main' ? from : next === 'help' ? helpHead : asked).focus({ preventScroll: next !== 'main' });
  }
  // Android's back button comes this way too: out of a view first, like Escape
  box.addEventListener('cancel', (e) => { e.preventDefault();
    if (view === 'main') game.do({ do: 'close' }); else show('main', true); });
  // a browser may shut a dialog without asking: then the game must hear of it, or the next change would open it again
  box.addEventListener('close', () => { if (S.panel?.kind === 'menu' && !box.open) game.do({ do: 'close' }); });
  box.addEventListener('click', (e) => { if (e.target === box) game.do({ do: 'close' }); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing && view !== 'main') { e.preventDefault();
      e.stopPropagation(); show('main', true); } });

  return {
    update(state) {
      S = state; const on = state.panel?.kind === 'menu';
      if (!on) { if (box.open) box.close(); return; }
      code.textContent = state.code ?? ''; const url = shareLink(state.code);
      address.value = url || `Letter of the Law, town ${state.code}`;
      address.classList.toggle('mn-off', !url); address.tabIndex = url ? 0 : -1;
      copyIt.textContent = url ? 'Copy the link' : 'Copy the code';
      // never mentioned where it is absent. Whoever switched it off must be able to find it again
      claude.hidden = (state.claude === 'off' || state.week < 2) && state.settings.claude !== false && box.dataset.claude !== 'seen';
      if (!claude.hidden) box.dataset.claude = 'seen';
      resign.hidden = state.screen === 'ending'; rows.forEach((f) => f());
      if (!box.open) { show('main'); visit.value = ''; box.showModal(); box.querySelector('h2').focus({ preventScroll: true }); }
    },
    dispose() { box.remove(); } };
}
