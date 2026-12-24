// node tools/heavy.mjs node tests/term/play.mjs --player careful --codes 2000-2099 [--weeks 5] [--cpu 55] [--keep file.jsonl] [--print]
// Whole terms with scripted players, straight on sim/term.js: no page, no controller, so twenty terms take about a minute.
// tests/gates/bots.mjs is the gate, with players that see only the screen. These read what a person reads on Sunday and Monday, letters
// included, and exist to tune the term. careful is a newcomer with sense, not an expert: among sound tickets he takes any.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createTerm } from '../../game/sim/term.js';
import { factsOf, translate } from '../../game/sim/translate.js';
import { runs } from '../../game/sim/features.js';
import { createClerk } from '../../game/clerk/clerk.js';
import { changeFromShort, fromShort } from '../../game/clerk/rules.js';
import { check, failed } from '../../game/story/claims.js';
import { LAWS } from '../players/careless.mjs';
import { spends } from '../players/thoughtful.mjs';

export function dice(seed) { let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
const isChange = (s) => /^(repeal|suspend|amend|exempt) /.test(s);
export const sheetOf = (typed, ...short) => ({ typed, toWit: null, rules: short.filter((s) => !isChange(s)).flatMap(fromShort),
  changes: short.filter(isChange).map(changeFromShort), via: 'typed', keepBoth: false });
const strike = (l) => sheetOf(`Scrap “${l.typed}”`.slice(0, 200), `repeal id=${l.id}`);
const HEAVY = [['Everybody pays 10 shillings a week.', 'tax live amt=10c/week'], ['Everybody pays 20 shillings a week.', 'tax live amt=20c/week'],
  ['Half of every rent goes to the town.', 'tax rent house amt=50%'], ['Two shillings tax on every loaf.', 'tax sell bread amt=2c'],
  ['Two shillings tax on every drink.', 'tax sell drink amt=2c'], ['Half of every wage goes to the town.', 'tax work amt=50%'],
  ['Half the price of everything goes to the town.', 'tax sell goods amt=50%']];
const PAYS = ['A shilling for every meal given.', 'Pay one shilling for every loaf sold.', 'Two shillings for every goose.',
  'Five shillings a week to every labourer.', 'A shilling for every log.', 'Half a crown for every report.', 'Pay two shillings for every fish.'];

/** say(text): what the clerk makes of it, or null. v: { week, of, m: Monday, last: WeekResult | null, letters, rnd, say, used }. */
export const PLAYERS = {
  nothing: () => null,
  repealer: ({ week, m }) => (week === 1 && m.problem.tickets[0]?.sheet) || null,
  careless: ({ m, rnd, say }) => (rnd() < 0.4 ? pick(m.problem.tickets, rnd)?.sheet : say(pick(LAWS, rnd))) ?? null,
  taxer: ({ week, m, rnd }) => (week === 1 && rnd() < 0.5 ? m.problem.tickets[0]?.sheet : null) ?? sheetOf(...pick(HEAVY, rnd)),
  giver: ({ rnd, say }) => say(pick(PAYS, rnd)),
  tickets: ({ m, rnd }) => pick(m.problem.tickets, rnd)?.sheet ?? null,
  late: (v) => (v.week === 1 ? null : PLAYERS.careful(v)),
  careful({ m, rnd, say, used, letters }) {
    const c = m.counters, mine = m.book.filter((l) => !l.end && !l.asleep && l.via !== 'crown'), once = (...texts) => {
      const left = texts.filter((t) => !used.has(t)); if (!left.length) return null; const t = pick(left, rnd); used.add(t); return say(t); };
    /** The law that the three causes of a counter blame most, if one of them does. */
    const blamed = (k) => { for (const x of c.causes[k]) if (x.amount < 0) { const id = x.claim.fills?.law?.q?.where?.law;
      const l = mine.find((y) => y.id === id); if (l) return l; } return null; };
    const warned = letters.filter((l) => l.kind === 'warning').map((l) => mine.find((y) => y.id === (l.law ?? null))).find(Boolean);
    if (warned) return strike(warned);
    if (c.purse < 500) { const l = blamed('purse') ?? mine.find((x) => spends(x.typed)); if (l) return strike(l);
      const s = once('Half of every rent goes to the town.', 'A tax of one shilling on every cake.', 'Sixpence tax on every drink.'); if (s) return s; }
    if (c.bread < 3) { const s = once('No grain may leave the town.', 'No bread may leave the town.'); if (s) return s; }
    if (c.trust < 47) { const l = blamed('trust'); if (l) return strike(l); }
    if (m.mend.length && rnd() < 0.35) return m.mend[0].sheet;
    const sound = m.problem.tickets.filter((t) => !spends(t.text) || c.purse > 1000);
    return (sound.length ? pick(sound, rnd) : null)?.sheet ?? null;
  },
};

export function playOne(code, name, { weeks = 10, print = false, seed = 0 } = {}) {
  const t0 = process.cpuUsage().user, term = createTerm({ code, trials: false }), rnd = dice(code * 31 + seed), used = new Set(), decide = PLAYERS[name];
  term.start(); const clerk = createClerk({ runs, translate, facts: () => factsOf(term.town) }), out = { code, player: name, weeks: [], untrue: [] };
  const say = (text) => { const r = clerk.read(text, term.ctx()); return r.sheet ?? r.offers?.[0]?.sheet ?? null; };
  let last = null, letters = [];
  const prove = (c, what) => { if (!c) return; const r = check(c, term.log); if (!r.ok) out.untrue.push(`${what} ${c.line}: ${r.bad[0]}`); };
  const s1 = (x) => x.toFixed(1), three = (c) => `${(c.purse / 2).toFixed(0)}s ${s1(c.bread)}d ${s1(c.trust)}`;
  while (!term.over && term.week <= weeks) {
    const m = term.monday(); for (const k of ['purse', 'bread', 'trust']) for (const x of m.counters.causes[k]) prove(x.claim, k);
    let sheet = decide({ week: m.week, of: m.of, m, last, letters, rnd, say, used }) ?? null, r;
    try { r = term.seal(sheet); } catch (e) { out.refused = [...(out.refused ?? []), `${sheet?.typed}: ${e.message}`]; sheet = null; r = term.seal(null); }
    letters = term.letters(); for (const l of letters) prove(l.claim, `letter ${l.kind}`);
    const w = { w: m.week, id: m.problem.id, n: m.problem.tickets.length, typed: sheet?.typed ?? null, purse: Math.round(r.after.purse),
      bread: +s1(r.after.bread), trust: +s1(r.after.trust), low: Math.round(Math.min(...r.daily.purse)), starve: term.town.weeks.at(-1).starving,
      letters: letters.map((l) => l.kind) }; out.weeks.push(w);
    if (print) { console.log(`\nWEEK ${m.week} ${m.problem.id}  [${m.problem.tickets.map((t) => t.text).join(' | ')}]${m.mend.length ? ` mend: ${m.mend.map((x) => x.text).join(' | ')}` : ''}`);
      console.log(`  ${three(m.counters)}  ->  ${sheet ? `“${sheet.typed}”` : 'left alone'}  ->  ${three(r.after)}  starving ${w.starve}`);
      for (const k of ['purse', 'trust']) console.log(`    ${k}: ${r.after.causes[k].map((x) => `${x.text} ${x.amount.toFixed(1)}`).join('; ')}`);
      for (const s of r.stops) console.log(`    * ${s.card.who.text}: ${s.card.did.text}${s.card.up ? ` UP ${s.card.up.text}` : ''}${s.card.paidBy ? ` PAID ${s.card.paidBy.text}` : ''}`);
      for (const l of letters) console.log(`    LETTER ${l.kind} (${l.from}): ${l.text}`); }
    last = r;
  }
  out.how = term.over?.how ?? 'cut'; out.won = ['survived', 'tolerated', 'missed'].includes(out.how); out.ms = Math.round((process.cpuUsage().user - t0) / 1000);
  if (failed.n) out.failed = { n: failed.n, last: failed.last }; failed.n = 0; if (print) console.log(`\n${code} ${name}: ${out.how}`); return out;
}
export function tally(runs) {
  const by = new Map(); for (const r of runs) { const k = `${r.player}${r.code < 5000 ? '' : ' (ten)'}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  for (const [k, list] of by) { const ends = {}; for (const r of list) { const e = r.won ? r.how : `${r.how}@${r.weeks.length}`; ends[e] = (ends[e] ?? 0) + 1; }
    console.log(`${k}: ${list.filter((r) => r.won).length} of ${list.length} won. ${Object.entries(ends).sort((a, b) => b[1] - a[1]).map(([e, n]) => `${e} ${n}`).join(', ')}`);
    const untrue = list.flatMap((r) => r.untrue), odd = list.filter((r) => r.refused || r.failed), few = list.flatMap((r) => r.weeks.filter((w) => w.n < 3).map((w) => w.id));
    if (untrue.length) console.log(`  UNTRUE ${untrue.length}: ${untrue.slice(0, 3).join(' / ')}`); if (few.length) console.log(`  weeks with fewer than three tickets: ${few.length}`);
    for (const r of odd.slice(0, 3)) console.log(`  ${r.code}: ${JSON.stringify(r.refused ?? r.failed).slice(0, 260)}`); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
  const codes = String(a.codes ?? '2000-2019').split(',').flatMap((c) => { const [x, y = x] = c.split('-').map(Number); return Array.from({ length: y - x + 1 }, (_, i) => x + i); });
  const names = String(a.player ?? 'careful').split(','), file = a.keep, had = file && existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  const have = new Set(had.map((r) => `${r.player} ${r.code}`)), end = Date.now() + Number(a.cpu ?? 55) * 1000, all = had.filter((r) => names.includes(r.player) && codes.includes(r.code));
  for (const code of codes) for (const n of names) { if (have.has(`${n} ${code}`) || Date.now() > end) continue; let r;
    try { r = playOne(code, n, { weeks: Number(a.weeks ?? 10), print: !!a.print }); } catch (e) { r = { code, player: n, weeks: [], untrue: [], how: 'crashed', refused: String(e.stack).split('\n').slice(0, 3) }; }
    all.push(r); if (file) appendFileSync(file, `${JSON.stringify(r)}\n`); }
  tally(all); const ms = all.map((r) => r.ms ?? 0); console.log(`${all.length} terms, ${Math.round(ms.reduce((s, x) => s + x, 0) / Math.max(1, all.length))} ms each`);
}
