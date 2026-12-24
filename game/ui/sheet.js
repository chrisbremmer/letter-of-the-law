// The paper the player writes on: the week's problem, the law box and its tickets, what the clerk read, his offers, a change to the book,
// the sealing, and letters. One red action a sheet. It shows game.state and sends actions; it decides nothing. Mounted by main.js.
import { count, introduce, nameOf, roleOf, spell, capital } from '../story/text.js';
import { applyChange, findLaws } from '../clerk/rules.js';
import { act, art, caption, h, leaf, link, reduced, say, typed } from './access.js';
import { picture, portrait, proof, tiles } from './cards.js';
import { mount as mountBuilder, ruleOf } from './tiles.js';

/** The words of a law as it stands: a law that was changed is known by its new words (as in the statute book). */
const wording = (law) => law.history?.findLast((x) => x.newText)?.newText || law.typed;

const ALL = 400, TENCH = 'Mr Tench';
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
// Red wax, lit from the left like the rest of the stage. The filter is drawn once in the page and used by reference.
const WAX = `<defs><filter id="wax" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="7" result="d"/><feGaussianBlur in="d" stdDeviation="1.6" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .9 .5 0 .9 -.55" result="h"/>
<feSpecularLighting in="h" surfaceScale="5" specularConstant=".85" specularExponent="22" lighting-color="#ffd9c4" result="s"><feDistantLight azimuth="235" elevation="48"/></feSpecularLighting>
<feComposite in="s" in2="d" operator="in" result="s2"/><feDiffuseLighting in="h" surfaceScale="5" diffuseConstant="1.05" lighting-color="#fff" result="df"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>
<feComposite in="d" in2="df" operator="arithmetic" k1="1.05" k2=".08" result="c"/><feComposite in="c" in2="d" operator="in" result="c2"/><feMerge><feMergeNode in="c2"/><feMergeNode in="s2"/></feMerge></filter></defs>`;
const SEAL = '<g filter="url(#wax)"><circle cx="40" cy="40" r="31" fill="#b22c20"/><circle cx="40" cy="40" r="22" fill="none" stroke="#7d160f" stroke-width="3"/><path d="M34 27h7v19h9v7H34z" fill="#7d160f"/></g>';
const wax = () => art(SEAL, '0 0 80 80');

export function mount(root, game, stage) {
  const defs = art(WAX, '0 0 1 1'); defs.setAttribute('class', 'aside'); root.append(defs);
  const sheet = leaf(root, stage, { cls: 'main law' }), $ = (q) => sheet.el.querySelector(q);
  const go = (what, more = {}) => game.do({ do: what, ...more });
  let shown = [], box = null, touched = false, timers = [], spared = new Map(), hinted = 0, pen = false, penned = '', building = false;
  // two pieces that live longer than one drawing of the sheet: the sentence whose words can be pressed, and what Claude makes of a law
  const bench = h('div', {}), builder = mountBuilder(bench, game, stage), larger = h('div', { class: 'larger', hidden: true });
  const later = (fn, ms) => timers.push(setTimeout(fn, ms)), hush = () => { timers.forEach(clearTimeout); timers = []; };

  // ---- pieces ------------------------------------------------------------------------------------------------
  const title = (text) => h('h2', { class: 'title' }, text);
  const remark = (text) => text && h('p', { class: 'remark' }, h('b', {}, `${TENCH}: `), text);
  const note = (state) => state.note && h('p', { class: 'note' }, state.note);
  const row = (label, ...what) => (what.flat().some(Boolean) ? h('div', {}, h('dt', {}, label), h('dd', {}, what)) : null);
  /** One word after another, as if inked. Read aloud as an ordinary sentence. */
  const inked = (text, from = 0) => text.split(/(\s+)/).filter(Boolean).map((w, i) => (/^\s+$/.test(w) ? ' ' : h('span',
      { style: `--i:${Math.min(40, from + i / 2)}` }, w)));
  const petitioner = (problem) => h('div', { class: 'asks' }, portrait(problem.petitioner, 'worry'),
    h('div', {}, h('p', { class: 'from' }, h('b', {}, nameOf(problem.petitioner)), `, ${roleOf(problem.petitioner)}`), h('p',
        { class: 'line' }, `“${problem.line}”`)));
  const standing = (state) => (state.monday.book ?? []).filter((l) => !l.end);
  function inForce(state) {
    const book = standing(state); if (!book.length) return h('p', { class: 'force' }, 'No laws yet. The town is running on habit.');
    return h('div', { class: 'force' }, h('h3', {}, book.length === 1 ? 'The law today' : 'The laws today'), h('ul', {},
        book.map((l) => h('li', {}, typed(wording(l)), l.asleep && h('i', {}, ' (set aside)')))),
      link('Open the statute book', () => go('open', { panel: 'book' })));
  }
  const ticket = (o, onclick, { wide, tag, book } = {}) => h('button', { class: `ticket ${wide ? 'wide' : ''}`, onclick },
      tiles(picture(o.sheet, book)), tag && h('em', {}, tag), h('b', {}, o.text),
    wide && o.left?.length ? h('i', {}, o.left.join(' ')) : null, wide && o.covers ? h('i', {},
        `The chest could cover ${o.covers}.`) : null);

  // ---- the week's problem ----------------------------------------------------------------------------------------
  function problem(state) {
    const p = state.monday.problem, first = state.week === 1;
    sheet.down({ label: p.title, body: [note(state), title(p.title), petitioner(p), inForce(state),
      first ? h('p', { class: 'rule' }, h('span', {}, 'You write the law. '), h('span', {},
          'The town does what it says.')) : !p.isNew && h('p', { class: 'small' }, 'This is not over yet.'),
      state.pinned && h('p', { class: 'small' }, `Pinned for today: “${state.pinned.text}”`)],
    foot: [act(state.pinned ? 'See the mended law' : 'Write a law', () => go('write'))] });
    say(`Week ${spell(state.week)}. ${p.title}.`, `${introduce(p.petitioner)} says: ${p.line}`,
        standing(state).length && `The law today: ${standing(state).map((l) => wording(l)).join(' ')}`,
        first && 'You write the law. The town does what it says.');
  }

  // ---- writing ------------------------------------------------------------------------------------------------------
  const grow = () => { if (!box || CSS.supports('field-sizing', 'content')) return; box.style.height = 'auto';
      box.style.height = `${box.scrollHeight}px`; };
  function sizeUp() { grow(); const left = ALL - box.value.length, el = $('.left'); el.hidden = left > 60;
      el.textContent = `${left} letters left`; }
  function read() {
    hush(); const tickets = game.state.monday.problem.tickets, i = tickets.findIndex((t) => t.text === box?.value.trim());
    box?.blur(); go(...(i >= 0 ? ['ticket', { i }] : ['read']));
        // the pen, or a careful hand, wrote a ticket out: that is the tested one
  }
  function writing(state) {
    const p = state.monday.problem, book = standing(state), mend = state.pinned ? [state.pinned] : state.monday.mend ?? [];
    box = h('textarea', { id: 'draft', rows: '1', maxlength: String(ALL), placeholder: 'Write it as you would say it.', enterkeyhint: 'go',
        autocomplete: 'off', 'aria-describedby': 'draft-left', spellcheck: 'true' }); box.value = state.draft;
    // what the pen wrote was only a hint: whoever then goes to write has a clean line, not a caret in the middle of it
    const clean = () => { if (penned && box.value === penned) { box.value = ''; $('#read')?.classList.remove('ready'); sizeUp(); go('type', { text: '' }); }
      penned = ''; };
    penned = ''; box.addEventListener('pointerdown', clean); box.addEventListener('paste', clean);
    box.addEventListener('keydown', (e) => { if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) clean(); });
    box.addEventListener('input', () => { touched = true; hush(); sizeUp(); go('type', { text: box.value }); });
    box.addEventListener('keydown',
        (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && (box.value.trim() || e.ctrlKey
        || e.metaKey)) { e.preventDefault(); read(); } });
    const tickets = h('div', { class: 'tickets', role: 'group', 'aria-label': 'Ready-made laws' },
      mend.slice(0, 1).map((m, i) => ticket(m, () => go('mend', state.pinned ? { pinned: true } : { stop: m.stop, i }), { tag: 'Mend it', wide: true, book })), p.tickets.map((t,
          i) => ticket(t, () => { hush(); go('ticket', { i }); }, { book })));
    sheet.down({ label: 'Write a law', focus: matchMedia('(hover: hover) and (pointer: fine)').matches ? box : true, body: [note(state),
        petitioner(p),
      h('div', { class: 'write' }, h('label', { for: 'draft', class: 'title' }, 'Write a law'), box, h('p', { class: 'left',
          id: 'draft-left', hidden: true })),
      h('h3', { class: 'or' }, 'or take one of these'), tickets, inForce(state),
      h('p', { class: 'idle' }, h('span', { class: 'wide' }, 'No law this week? '), link('Leave it alone', () => { hush(); go('leave'); }), ' People will notice.')],
    foot: [act('Read it to the clerk', read, { id: 'read' })] });
    sizeUp(); say('Write a law, or take one of these:', p.tickets.map((t) => t.text));
    hush(); if (state.week === 1 && !state.draft && !touched) hints(p.tickets[0]);
  }
  /** For somebody who does nothing: the first ticket stirs, and then the pen writes it in. Any touch or key stops it. */
  function hints(first) {
    later(() => $('.ticket')?.classList.add('stir'), 5000);
    later(async () => {
      const mine = ++hinted, ok = () => mine === hinted && !touched && box?.isConnected && game.state.screen === 'writing'
          && !game.state.draft && !game.state.panel;
      if (!ok()) return; $('.ticket')?.classList.remove('stir'); box.classList.add('penned'); pen = true;
      if (!reduced()) for (let i = 1; i < first.text.length; i++) { if (!ok()) return; box.value = first.text.slice(0, i); grow();
          await new Promise((r) => setTimeout(r, 38)); }
      if (!ok()) return; pen = false; box.value = penned = first.text; sizeUp(); await go('type', { text: first.text }); $('#read')?.classList.add('ready');
          say(`The pen has written: ${first.text}`);
    }, 12000);
  }
  const stir = (e) => { if (game.state.screen !== 'writing' || touched) return; if (e.type === 'keydown' && ['Tab', 'Shift', 'Control',
      'Alt', 'Meta'].includes(e.key)) return;
    touched = true; hush(); if (pen && !game.state.draft) box.value = ''; pen = false; };
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, stir, true);

  // ---- what the clerk read --------------------------------------------------------------------------------------------
  /** The old law, struck through or left standing, one block for each law the change touches. */
  function markup(state) {
    const r = state.reading, book = standing(state); let hits = [];
    for (const c of r.sheet.changes) for (const l of findLaws(c.find, book)) hits.push({ law: l, op: c.op, weeks: c.weeks,
        whole: c.op !== 'repeal' || !applyChange(c, [l]).book.length });
    for (const x of hits) spared.set(x.law.id, x.law);
    const many = spared.size > 1, out = [...spared.values()].filter((l) => !hits.some((x) => x.law.id === l.id));
    const what = { repeal: 'Struck out', amend: 'Changed', exempt: 'With an exception', suspend: 'Set aside' };
    const block = (l, x) => h('div', { class: `old ${x ? x.op : 'kept'}` }, h('p', {}, x && x.whole && ['repeal',
        'amend'].includes(x.op) ? h('del', {}, typed(wording(l))) : typed(wording(l))),
      h('p', { class: 'fate' }, x
          ? `${what[x.op]}${x.op === 'suspend' ? ` for ${count(x.weeks, 'week')}` : ''}${x.whole ? '' : ' in part'}` : 'Stays as it is',
          many && (x ? hits.length > 1 : true) ? link(x ? 'Spare it' : 'Do not spare it', () => go('spare', { law: l.id,
          on: Boolean(x) })) : null));
    return [...hits.map((x) => block(x.law, x)), ...out.map((l) => block(l, null))];
  }
  function reading(state) {
    const r = state.reading, s = r.sheet, change = s.changes.length > 0, wish = Boolean(s.toWit), n = standing(state).length + 1,
        laws = r.parts, own = r.typed && !laws.some((p) => p.law === r.typed);
    const remarkText = laws.length ? r.say.split(' It will read:')[0] : r.say, stop = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
    const builds = Boolean(ruleOf(state)), more = r.did.length > 0 || builds;
    const did = h('div', { class: 'did', hidden: !building }, r.did.length ? [h('h3', {}, 'Did you mean'), h('div', { class: 'offers' },
      r.did.map((o, i) => ticket(o, () => go('did', { i }), { wide: true, book: standing(state) })))] : null,
      builds ? [r.did.length ? h('h3', { class: 'or' }, 'or build it yourself') : null, bench] : null);
    const ask = link('Not what I meant', () => { if (!more) return go('reword'); did.hidden = !did.hidden; building = !did.hidden && builds;
        ask.setAttribute('aria-expanded', String(!did.hidden));
      if (!did.hidden) { did.querySelector('button,[role=button]')?.focus({ preventScroll: true }); did.scrollIntoView({
          block: did.offsetHeight > sheet.body.clientHeight ? 'start' : 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } },
      more ? { 'aria-expanded': String(building) } : {});
    const law = (p, i) => h('div', { class: 'law-one' }, h('p', { class: `law-text ${p.law.length > 130 ? 'long' : ''}` }, inked(p.law,
        i * 6)),
      h('dl', { class: 'facts' }, row(p.fine.startsWith('Fine: ') ? 'Fine' : 'Penalty',
          p.fine && capital(p.fine.replace(/^(Fine|Penalty): /, '').replace(/\.$/, ''))), row('Reward', p.informer), row('Ends',
          p.ends || 'When you repeal it')));
    sheet.down({ label: change ? 'A change to the book' : 'How the clerk read it', body: [
      h('p', { class: 'no' }, change ? 'A change to the book' : `The ${NTH[n - 1] ?? 'next'} law of this town`),
      own && h('p', { class: `yours ${r.typed.length > 90 ? 'long' : ''}` }, h('q', {}, typed(r.typed))), wish && h('p', { class: 'wit' },
          'to wit:'),
      change && markup(state), laws.map(law), r.figures.length ? h('p', { class: 'sum' }, capital(stop(r.figures.join(', ')))) : null,
      h('div', { class: 'not' }, tiles(picture(s, standing(state))) ?? tiles(r.pictures) ?? h('span', {}), ask), did,
          remark(remarkText),
      r.guesses.length ? h('div', { class: 'guess' }, r.guesses.map((g) => h('p', {}, g))) : null,
      r.left.length ? h('div', { class: 'out' }, h('h3', {}, 'Left out'), r.left.map((t) => h('p', {},
          /^\p{Ll}/u.test(t) ? `“${t}”` : stop(t)))) : null,
      r.same && !change ? h('div', { class: 'same' }, h('p', {}, s.keepBoth ? 'Both stand: ' : 'This replaces: ', h('q', {},
          typed(r.same.text))), link(s.keepBoth ? 'Replace it' : 'Keep both', () => go('keepBoth', { on: !s.keepBoth }))) : null,
      r.absent && h('p', { class: 'absent' }, r.absent), r.gap && h('p', { class: 'gap' }, h('b', {}, 'Not covered'), r.gap), larger],
    foot: [act('Set the seal', () => go('seal'), { id: 'seal' }), link('Reword', () => go('reword'))] });
    $('#seal').prepend(wax());
    say(change ? 'A change to the book.' : 'The clerk read:', laws.map((p) => [p.law, p.fine, p.informer, p.ends]), r.figures, remarkText,
        r.guesses, r.left.length && `Left out: ${r.left.join('. ')}.`, r.absent, r.gap && `Not covered: ${r.gap}`);
  }
  function offers(state) {
    const r = state.reading, book = standing(state), own = Boolean(ruleOf(state));
    const mine = link('Build it myself', () => { building = !building; bench.parentElement.hidden = !building;
      mine.setAttribute('aria-expanded', String(building));
      if (building) bench.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); }, { 'aria-expanded': String(building) });
    sheet.down({ label: 'What the clerk can do', body: [r.typed && h('p', { class: `yours ${r.typed.length > 90 ? 'long' : ''}` }, h('q',
        {}, typed(r.typed))), h('p', { class: 'says' }, r.say || 'I can do one of these.'), h('p', { class: 'by' }, TENCH),
      h('h3', { class: 'or' }, r.offers.length > 1 ? 'He can do one of these' : 'He can do this'), h('div', { class: 'offers' },
          r.offers.map((o, i) => ticket(o, () => go('offer', { i }), { wide: true, book }))), own ? h('div', { hidden: !building },
          bench) : null, larger],
    foot: [link('Put it another way', () => go('reword')), own ? mine : null] });
    say(`${TENCH} says: ${r.say}`, 'He can do one of these:', r.offers.map((o) => o.text));
  }

  // ---- live Claude: one line under the reading, then a slip beside it. Never in front of it, and nothing at all when he does not answer ----
  let lying = '';
  function consulting(state) {
    const r = state.reading, words = (x) => (x?.parts ?? []).map((p) => [p.law, p.fine, p.informer].filter(Boolean).join(' ')).join(' ');
    const his = r?.typed && r.typed.trim() === state.draft.trim() && !['claude', 'ticket', 'mend', 'builder'].includes(r.source)
      && !state.monday.problem.tickets.some((t) => t.text === r.typed);
    const now = !['reading', 'change', 'offers'].includes(state.screen) || (state.claude === 'ready' && !his) ? 'off' : state.claude;
    const key = `${now}|${now === 'slip' ? words(state.slip) : ''}`; if (key === lying) return; lying = key; larger.hidden = now === 'off';
    const held = larger.contains(document.activeElement); let to = null;
    if (now === 'ready') larger.replaceChildren(link(state.screen === 'offers' ? 'Ask Claude to read it.' : 'Let Mr Tench consult Claude.', () => go('consult')), h('i', {}, ' It uses your own allowance.'));
    else if (now === 'thinking' || now === 'slow') {
      larger.replaceChildren(h('p', { role: 'status' }, 'Mr Tench sighs, and fetches a larger book.'),
        ...(now === 'slow' ? [link('Use the clerk’s own book', () => go('useClaude'))] : []));
    } else if (now === 'slip') {
      const s = state.slip, same = s.sheet && r.sheet && JSON.stringify([s.sheet.rules, s.sheet.changes]) === JSON.stringify([r.sheet.rules, r.sheet.changes]);
      const text = s.sheet ? words(s) || s.sheet.typed : s.say;
      larger.replaceChildren(h('div', { class: 'claude-slip' }, h('h3', {}, same ? 'Claude reads it the same way' : 'Claude reads it this way'),
        same ? null : h('p', { class: s.sheet ? 'his' : null }, text),
        !same && !s.sheet ? h('p', { class: 'small' }, `He has ${count(s.offers.length, 'suggestion')}.`) : null,
        same ? null : link(s.sheet ? 'Use this reading' : 'Show me', () => go('useClaude'))));
      to = larger.querySelector('button'); say(same ? 'Claude reads it the same way.' : `Claude reads it this way: ${text}`);
      larger.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    } else larger.replaceChildren();
    if (held) (to ?? sheet.el).focus({ preventScroll: true });
  }

  // ---- the seal, and letters ---------------------------------------------------------------------------------------------
  function sealing(state) {
    const r = state.reading, lines = r?.sheet ? (r.parts.length && !r.sheet.changes.length ? [r.sheet.toWit ? r.typed : r.parts[0].law]
        : [r.sheet.typed]) : [];
    sheet.down({ label: 'Sealed', focus: true, body: [h('p', { class: 'no' },
        lines.length ? 'Sealed on Monday at daybreak' : 'Nothing sealed this week'),
      h('p', { class: `law-text cried ${lines.join('').length > 130 ? 'long' : ''}` },
          inked(typed(lines[0]) || 'The book stands as it was.')), lines.length ? h('span', { class: 'stamped' }, wax()) : null],
          foot: [] });
    say(lines.length ? `Sealed: ${lines[0]}` : 'Nothing sealed this week.'); if (lines.length) caption('The crier is reading it out');
  }
  function letter(state) {
    const l = state.letters[0], who = Number.isInteger(l.from) && l.from >= 0 ? l.from : null,
        from = who === null ? (typeof l.from === 'string' ? l.from : '') : introduce(who);
    sheet.down({ label: 'A letter', body: [title({ warning: 'A warning', loan: 'A loan', ship: 'A ship',
        scheme: 'A letter' }[l.kind] ?? 'A letter'),
      h('div', { class: 'asks' }, who !== null && portrait(who, l.kind === 'warning' ? 'cross' : 'calm'), h('div', {}, from && h('p',
          { class: 'from' }, h('b', {}, from)), h('p', { class: 'line' }, l.claim ? proof({ ...l.claim, text: l.text }, game) : l.text)))],
    foot: [act('I have read it', () => go('next')), l.law && link('Read that law', () => go('open', { panel: 'book', id: l.law }))] });
    say('A letter.', from && `From ${from}.`, l.text);
  }

  // ---- the module ------------------------------------------------------------------------------------------------------------
  const VIEWS = { problem, writing, reading, change: reading, offers, sealing, letters: letter };
  /** What each screen is drawn from. A new state with the same pieces leaves the paper, the focus and the pen alone. */
  const keyOf = (s) => ({ problem: [s.monday, s.pinned], writing: [s.monday], reading: [s.reading], change: [s.reading],
      offers: [s.reading], sealing: [], letters: [s.letters] })[s.screen] ?? [];
  const me = {
    update(state) {
      const view = VIEWS[state.screen], key = [state.screen, ...keyOf(state)], same = key.length === shown.length && key.every((k,
          i) => k === shown[i]);
      if (!same) {
        const was = shown; shown = key; if (was[0] === 'sealing') caption('');
            if (state.screen !== 'change' || was[1]?.typed !== state.reading?.typed) spared = new Map();
        if (state.screen !== 'writing') { hush(); hinted++; box = null; pen = false; }
        if (view) {
          // the same words read again, with a law spared or both kept: the paper changes under the hand, and nothing else moves
          const again = was[0] === state.screen && ['reading', 'change'].includes(state.screen)
            && (was[1]?.typed === state.reading?.typed || state.reading?.source === 'builder');
          if (state.reading?.source !== 'builder' && !again) building = false;
          const buttons = () => [...sheet.el.querySelectorAll('button')], at = sheet.body.scrollTop, held = buttons().indexOf(document.activeElement);
          sheet.el.dataset.screen = state.screen; view(state);
          if (again) { sheet.el.classList.remove('fresh'); sheet.body.scrollTop = at; if (held >= 0) buttons()[held]?.focus({ preventScroll: true }); }
        } else sheet.up();
      } else if (box && state.draft !== box.value && !pen
          && document.activeElement !== box) { box.value = state.draft; sizeUp(); }
      builder.update(state); consulting(state);
      const busy = state.busy === 'read' || state.busy === 'monday', b = sheet.foot.querySelector('.act');
      if (b && b.hasAttribute('data-busy') !== busy && state.screen !== 'problem') {
        b.toggleAttribute('data-busy', busy); clearTimeout(b.slow);
        if (state.screen === 'writing') { const t = b.lastElementChild; t.textContent = busy ? 'He is reading it' : 'Read it to the clerk';
            if (busy) b.slow = setTimeout(() => { if (b.hasAttribute('data-busy')) t.textContent = 'Finding his glasses'; }, 1800); }
      }
    },
    dispose() { hush(); hinted++; for (const t of ['pointerdown', 'keydown']) removeEventListener(t, stir, true); builder.dispose(); sheet.dispose();
        defs.remove(); } };
  me.update(game.state); return me;
}
