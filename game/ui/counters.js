// The playbill of Purse, Bread and Trust, each of which opens into its causes; the day ribbon and the seats while a week plays;
// Sunday's reckoning; and the last word of a term, until the newspaper takes that over in wave 2. Mounted by main.js.
import { breadDays, capital, moneyShort, number, purse, quote, trust } from '../story/text.js';
import { act, art, h, leaf, link, reduced, say, typed } from './access.js';
import { portrait, proof } from './cards.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], KINDS = ['purse', 'bread', 'trust'];
const SHOWN = { purse, bread: breadDays, trust };
const WHAT = { purse: 'What the town chest holds. Below nothing on two Sundays running, and you are finished.',
    bread: 'How long the food would last. End with two days or more.',
  trust: 'What 203 people think of you, out of 100. Win at 40.' };
const PEOPLE = '<g fill="#2b1c15"><path d="M3 41c0-10 4-15 12-15s12 5 12 15z"/><circle cx="15" cy="18" r="7"/><path d="M5 14h20v3H5zM9 6h12v9H9z"/><path d="M29 41c0-6-1-10-3-13 2-2 5-2 8-2 8 0 11 6 11 15z"/><circle cx="34" cy="19" r="6.5"/><path d="M26 17c0-9 16-9 16 0z"/></g>';
const SEATS = [['wide', 'Gallery'], ['play', 'Stalls'], ['close', 'Front row']];
const ENDS = { survived: ['Survived', 'The town still has a chest, a loaf and a use for you.'], tolerated: ['Tolerated',
    'Nobody has asked you to leave. Several have looked at the ferry.'],
  missed: ['Missed', 'They have asked whether you might stay.'], below: ['Not kept on', 'You leave by the scheduled ferry.'],
      bankrupt: ['Bankrupt', 'The chest was below nothing two Sundays running.'],
  famine: ['Famine', 'One in ten had gone two days without food.'], runout: ['Run out of town', 'The town has walked you to the boat.'],
      resigned: ['Resigned', 'You have put down the pen.'] };

export function mount(root, game, stage) {
  // ---- the playbill, top left ----
  const week = h('b', {}), day = h('i', {}), values = {}, cells = {};
  for (const k of KINDS) {
    values[k] = h('b', {}); cells[k] = h('button', { class: 'count', 'aria-expanded': 'false',
        onclick: () => game.do(game.state.panel?.kind === 'counter' && game.state.panel.id === k ? { do: 'close' } : { do: 'open',
        panel: 'counter', id: k }) },
      h('i', {}, capital(k)), values[k]);
  }
  const folk = h('button', { class: 'folk', onclick: () => game.do({ do: 'open', panel: 'residents' }) }, art(PEOPLE), h('span', {},
      'Residents'));
  const bill = h('header', { id: 'bill', 'aria-label': 'The town’s counters', role: 'group', hidden: true }, h('p', {}, week, day),
      KINDS.map((k) => cells[k]), folk);
  root.prepend(bill);

  // ---- while the week plays: which day it is, and where to sit ----
  const days = DAYS.map((d) => h('li', {}, h('abbr', { title: d }, d.slice(0, 3))));
  const seats = SEATS.map(([shot, name]) => h('button', { onclick: () => { stage?.shot?.(shot, { ms: reduced() ? 0 : 2400,
      cut: reduced() }); seats.forEach((b, i) => b.setAttribute('aria-pressed', String(SEATS[i][0] === shot))); } }, name));
  const strip = h('div', { id: 'strip', hidden: true }, h('ol', { 'aria-label': 'Days of the week' }, days), h('div', { class: 'seats',
      role: 'group', 'aria-label': 'Where to sit' }, seats));
  root.append(strip);

  const side = leaf(root, stage, { cls: 'side', back: true }), sheet = leaf(root, stage, { cls: 'main sunday' });
  let open = null, held = null, last = {};

  /** While a week plays the figures are those of the hour on stage. The worker already knows Sunday's, and they are not shown early. */
  function counters(state) {
    const w = state.result; if (!w || state.screen === 'sealing') return state.monday?.counters ?? null;
    if (state.screen === 'playing' || state.screen === 'card') { const s = state.slot ?? 0, t = w.play.town;
        return { purse: t[s * 4], bread: t[s * 4 + 1], trust: t[s * 4 + 2] }; }
    return state.screen === 'ending' && state.ending ? state.ending.counters : w.after;
  }
  function count(state) {
    const c = counters(state), on = ['curtain', 'opening'].includes(state.screen) || !c; bill.hidden = on; if (on) { last = {}; return; }
    week.textContent = `Week ${state.week}`; day.textContent = state.slot !== null ? DAYS[Math.floor(state.slot / 12)] : ['sunday',
        'letters', 'ending'].includes(state.screen) ? 'Sunday' : 'Monday';
    for (const k of KINDS) {
      const text = SHOWN[k](c[k]); if (text === last[k]) continue;
      values[k].textContent = text;
      if (last[k] !== undefined) { cells[k].classList.remove('up', 'fell'); void cells[k].offsetWidth;
          cells[k].classList.add(c[k] >= last[`${k}#`] ? 'up' : 'fell'); }
      last[k] = text; last[`${k}#`] = c[k];
    }
  }
  function ribbon(state) {
    strip.hidden = !['playing', 'card'].includes(state.screen); if (strip.hidden) return;
    const now = Math.floor((state.slot ?? 0) / 12); strip.classList.toggle('under', state.screen === 'card');
    days.forEach((li, i) => { li.className = i < now ? 'past' : i === now ? 'now' : '';
        if (i === now) li.setAttribute('aria-current', 'date'); else li.removeAttribute('aria-current'); });
  }

  // ---- what moved a counter ----
  const amount = (k, x) => (!Number.isFinite(x) || !x ? '' : k === 'purse' ? moneyShort(x,
      { sign: true }) : `${x > 0 ? '+' : '−'}${number(Math.abs(Math.round(x)), {}) === 'none' ? 'under one' : Math.abs(Math.round(x)).toLocaleString('en-GB')}`);
  function causes(state) {
    const w = state.panel, k = w?.kind === 'counter' && KINDS.includes(w.id) ? w.id : null;
    for (const x of KINDS) cells[x].setAttribute('aria-expanded', String(x === k));
    if (!k) { open = null; side.up(); return; } if (k === open) return; open = k;
    const c = state.screen === 'sunday' ? state.result.after : state.monday.counters, list = c.causes?.[k] ?? [],
        unit = k === 'bread' ? 'Counted in loaves.' : null;
    side.down({ label: `${capital(k)}: what moved it`, role: 'dialog', body: [h('button', { class: 'shut', 'aria-label': 'Close',
        onclick: () => game.do({ do: 'close' }) }),
      h('header', {}, h('h2', { class: 'title' }, capital(k), h('b', {}, SHOWN[k](c[k]))), h('p', { class: 'small' }, WHAT[k])),
      list.length ? [h('h3', {}, state.screen === 'sunday' ? 'What moved it this week' : 'What moved it last week'), h('ul',
          { class: 'causes' }, list.map((x) => h('li', {}, proof({ ...x.claim, text: x.text }, game),
        amount(k, x.amount) && h('b', { class: x.amount < 0 ? 'minus' : 'plus' }, amount(k, x.amount))))), unit && h('p',
            { class: 'small' }, unit)] : h('p', {}, 'Nothing has moved it yet.')] });
    say(`${capital(k)}: ${SHOWN[k](c[k])}.`, list.map((x) => `${x.text} ${amount(k, x.amount)}.`));
  }

  // ---- Sunday, and the end ----
  function sunday(state) {
    const { wrote, got, best, person } = state.sunday, a = state.result.before, b = state.result.after,
        wroteText = typeof wrote === 'string' ? wrote : wrote?.text;
    const chief = best && (Object.values(best.fills ?? {}).find((x) => ['name', 'first',
        'introduce'].includes(x.as))?.value ?? state.stops[0]?.who), next = () => game.do({ do: 'next' });
    sheet.down({ label: 'Sunday, the reckoning', body: [h('h2', { class: 'title' }, 'Sunday'),
      h('dl', { class: 'reckon' }, h('div', {}, h('dt', {}, 'What you wrote'), h('dd', { class: wroteText ? 'typed' : null },
          wroteText ? h('q', {}, typed(wroteText)) : 'Nothing. The town ran on the book as it stood.')),
        got && h('div', {}, h('dt', {}, 'What you got'), h('dd', {}, proof(got, game))),
        best && h('div', { class: 'best' }, h('dt', {}, 'Who did best out of it'), h('dd', {},
            Number.isInteger(chief) && chief >= 0 && !state.sunday.plain ? portrait(chief, 'glee') : null, proof(best, game)))),
      h('ul', { class: 'moved' }, KINDS.map((k) => h('li', {}, h('button', { onclick: () => game.do({ do: 'open', panel: 'counter',
          id: k }) }, h('i', {}, capital(k)), h('b', {}, SHOWN[k](b[k])),
        SHOWN[k](a[k]) !== SHOWN[k](b[k]) ? h('span', {}, `was ${SHOWN[k](a[k])}`) : h('span', {}, 'no change'))))),
      person && h('p', { class: 'person' }, proof(person, game))],
    foot: [act(state.week >= state.of || state.result.over ? 'See how you did' : 'On to Monday', next,
        { 'aria-disabled': state.busy ? 'true' : null })] });
    say('Sunday.', wroteText && `You wrote: ${wroteText}`, got && `What you got: ${got.text}`,
        best && `Who did best out of it: ${best.text}`, person?.text, KINDS.map((k) => `${capital(k)} ${SHOWN[k](b[k])}.`));
  }
  function ending(state) {
    const [title, text] = ENDS[state.ending.how] ?? ENDS.survived, go = (kind) => () => game.do({ do: 'again', kind });
    const mine = game.weeks.map((w) => w.book.filter((l) => l.week === w.week && l.via !== 'inherited').at(-1)?.typed).filter(Boolean);
    sheet.down({ label: `The end: ${title}`, body: [h('h2', { class: 'title' }, title), h('p', { class: 'line' }, text),
      mine.length ? h('dl', { class: 'reckon' }, h('div', {}, h('dt', {}, 'You wrote'), mine.map((t) => h('dd', { class: 'typed' }, h('q',
          {}, quote(t)))))) : null],
    foot: [act('New town', go('new')), link('Same town again', go('same')), link('Ten weeks', go('ten'))] });
    say(title, text);
  }

  const me = {
    update(state) {
      count(state); ribbon(state); causes(state);
      const key = state.screen === 'sunday' ? state.sunday : state.screen === 'ending' ? state.ending : null;
      if (key !== held) { held = key; if (!key) sheet.up(); else if (state.screen === 'sunday') sunday(state); else ending(state); }
      sheet.foot.querySelector('.act')?.toggleAttribute('data-busy', Boolean(state.busy));
    },
    dispose() { bill.remove(); strip.remove(); side.dispose(); sheet.dispose(); } };
  me.update(game.state); return me;
}
