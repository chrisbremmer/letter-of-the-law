// Drives the real ui/ with the real shell/game.js. Only the worker is faked, by the fixtures, and claims are not checked.
import { createGame } from '../../game/shell/game.js';
import { about, claim, endingOf, startOfTerm, weekResult } from '../fixtures/week.mjs';
import { monday, readings } from '../fixtures/readings.mjs';
import * as sheet from '../../game/ui/sheet.js';
import * as cards from '../../game/ui/cards.js';
import * as counters from '../../game/ui/counters.js';
import * as access from '../../game/ui/access.js';

const q = new URLSearchParams(location.search), R = readings(),
    LONG = 'No one may ' + 'walk very slowly past the bakery on a Tuesday while thinking about cake '.repeat(6).slice(0, 380) + ' ever';
const NASTY = '<img src=x onerror="window.hacked=1"> No\u202E one may sell <b>ale</b>';
const pick = (text) => (/nice/.test(text) ? R.wish : /one shilling/.test(text) ? R.change : /rude/.test(text) ? R.most
    : /asdf|^$/.test(text) ? R.nothing : R.law);
const rulesFor = ({ rules, changes, text, via }) => {
  if (changes.some((c) => c.op === 'repeal') && !rules.length) return { ...R.change, typed: text, source: via, sheet: { typed: text,
      toWit: null, rules, changes, via, keepBoth: false }, parts: [], figures: [], pictures: ['rat', 'coin', 'crossed'],
    say: 'I will strike out one law about rats: “Two shillings for every rat.”. What people did under it stays done.', did: [] };
  const hit = monday().problem.tickets.findIndex((t) => t.text === text); if (hit === 1) return { ...R.change, typed: text };
  return { ...R.most, left: [], typed: text, source: via, sheet: { typed: text, toWit: null, rules, changes, via, keepBoth: false },
      parts: [{ law: 'Every household must keep at least one cat.', fine: 'Fine: six shillings.', informer: '', ends: '' }],
      pictures: ['house', 'cat'], gap: 'The law says they must keep a cat. It does not say whose.' }; };
const tuned = () => { const w = weekResult(); if (q.has('guilt')) { const text = 'No noise after eight at night. Fine: 100 shillings.',
    s = w.stops[0];
  Object.assign(s, { who: 4, change: null, guilt: { ruleIndex: 0, field: 'when', from: 9, to: 20, omitted: null },
      legal: q.get('guilt') !== 'against' });
  s.card = { ...s.card, who: claim('card.who', 'Magda Quist, tavern keeper'), words: { text, from: 9, to: 20, omitted: null },
      did: claim('card.did', 'Shut at eight. Opened at six in the morning.', {}, ['E1042']), up: claim('card.up', '31 shillings', {},
      ['E1042']), paidBy: claim('card.paid', 'Hook Street, in sleep', {}, ['E1042']) };
  if (q.get('guilt') === 'missing') s.card.words = { text: 'Two shillings for every rat.', from: null, to: 23, omitted: 'dead' }; }
if (q.has('long')) w.stops[0].card.words = { text: LONG, from: null, to: null, omitted: null };
return w; };
const OPS = { boot: startOfTerm, history: () => [], monday: () => { const m = monday(); if (q.has('mend')) m.mend = [{ stop: 'S1', text: 'No noise at night.',
    sheet: R.law.sheet, was: 4, now: 0 }]; return m; }, about: ({ who }) => ({ ...about(who) }), seal: tuned,
  letters: () => (q.has('letters') ? [{ kind: 'loan', from: 2,
      text: 'I have put 300 shillings in the chest. My tenants need not hear of it.', claim: null }] : []), patches: () => [{ stop: 'S1',
      text: 'No noise from eight at night to eight in the morning.', sheet: R.law.sheet, was: 4, now: 0 }],
  ending: () => endingOf(), resign: () => endingOf('resigned'), read: ({ text }) => ({ ...pick(text), typed: text }), rules: rulesFor };
const host = { on() {}, restart() {}, send: async (op, args) => { await new Promise((r) => setTimeout(r, Number(q.get('lag') ?? 0)));
    return structuredClone(OPS[op](args ?? {})); } };
let settings = { sound: true, motion: !q.has('still'), text: Number(q.get('text') ?? 1), claude: false };
const saves = { get settings() { return settings; }, set settings(v) { settings = v; }, put() {}, later() {}, drop() {}, get: () => null };
const game = createGame({ host, saves, check: () => ({ ok: true, bad: [] }) }), calls = [], stage = { setInset: (b) => calls.push({ ...b }),
    shot: (n) => calls.push(n) };
const root = document.getElementById('ui'), parts = [sheet, cards, counters, access].map((m) => m.mount(root, game, stage)), errors = [];
const show = (s) => parts.forEach((p) => { try { p.update(s); } catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } });
game.on(show); show(game.state);

const type = (text) => [{ do: 'write' }, { do: 'type', text }, { do: 'read' }],
    law = [...type('No noise after eight at night. Fine: 100 shillings.')], play = [...law, { do: 'seal' }, { do: 'cried' }],
    card = [...play, { at: 3 }, { do: 'arrive', stop: 0 }];
const spread = [...card, { do: 'next' }, { do: 'arrive', stop: 1 }], sunday = [...spread, { do: 'next' }, { do: 'arrive', stop: 2 },
    { do: 'next' }, { at: 83 }, { do: 'ended' }];
const PATHS = { problem: [], writing: [{ do: 'write' }], typing: [{ do: 'write' }, { do: 'type', text: 'No noise after eight' }],
    long: type(LONG), nasty: type(NASTY), reading: law, most: type('No one may breed rats, or be rude to a cat'),
  offers: type('be nice to each other'), nothing: type('asdf qwer'), taken: [...type('be nice to each other'), { do: 'offer', i: 0 }],
      change: type('make it one shilling'), repeal: [{ do: 'write' }, { do: 'ticket', i: 0 }], cat: [{ do: 'write' }, { do: 'ticket',
      i: 2 }],
  sealing: [...law, { do: 'seal' }], playing: [...play, { at: 27 }], card, spread, third: [...spread, { do: 'next' }, { do: 'arrive',
      stop: 2 }], sunday, letters: [...sunday, { do: 'next' }],
  ending: [{ do: 'resign' }], person: [{ do: 'write' }, { do: 'open', panel: 'person', id: 0 }], counter: [{ do: 'open', panel: 'counter',
      id: 'trust' }], claim: [...card, { do: 'open', panel: 'claim', id: ['E1042', 'E1043'] }],
  cardperson: [...card, { do: 'open', panel: 'person', id: 0 }], mend: [...card, { do: 'open', panel: 'mend', id: 'S1' }],
      residents: [{ do: 'open', panel: 'residents' }] };
window.__sheet = { game, calls, errors, PATHS, async go(name) { for (const a of PATHS[name]) if ('at' in a) game.at(a.at);
    else await game.do(a); } };
await game.begin({ code: 1234 }); await game.do({ do: 'loaded' });
if (q.get('go')) await window.__sheet.go(q.get('go'));
await document.fonts.ready; await new Promise((r) => setTimeout(r, Number(q.get('settle') ?? 1500))); window.__ready = true;
