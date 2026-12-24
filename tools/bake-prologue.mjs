// Bakes game/data/prologue.json: the facts of the simulated prologue which the opening film (show/opening.js) puts on stage.
//   node tools/heavy.mjs node tools/bake-prologue.mjs                 bake the seed named in sim/problems.js and write the file
//   node tools/heavy.mjs node tools/bake-prologue.mjs --search 40     print the seeds from 1 to 40 with Nessa breeding first; write nothing
//   Also: --seed 7 bakes another seed. --from 41 starts a search later. --check compares the file with a fresh run and writes nothing.
//   --calm 0 starts the rats and the bounty on another day than the seventh (the engine only, to compare with tests/town/prologue.mjs).
// It runs the prologue through sim/term.js. While that file is still the stub of wave 1 it runs the engine itself, with the settings of
// CONTRACTS.md 6.5. It looks each time, so it changes over by itself. tests/show/opening.test.mjs imports facts(), wrong() and run().
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { makeTown } from '../game/sim/engine.js';
import { createLog, createRecords } from '../game/sim/records.js';
import { HOMES } from '../game/data/sites.js';

export const FILE = new URL('../game/data/prologue.json', import.meta.url);
const isStub = (name) => /^\/\/ STUB/.test(readFileSync(new URL(`../game/sim/${name}`, import.meta.url), 'utf8'));
const TYPED = 'Two shillings for every rat.', BASE = 21, NESSA = 0, GRANARY = 12, ARCH = 39;

/**
 * The settings of the prologue belong to sim/problems.js, so that film and game show the same town. Its stub still has the figures from
 * before CONTRACTS.md 6.5 was corrected on 24 December: only while it is a stub are two of them set right here.
 */
export async function settings() {
  const { PROLOGUE } = await import('../game/sim/problems.js');
  return { ...PROLOGUE, ...(isStub('problems.js') ? { seed: 6, chest: 3400 } : {}) };
}

/**
 * One prologue. Returns { log, town, source, settings }: 21 days, a calm week and then two with rats and a bounty.
 * giveUp: for the search. It stops, and returns null, on the evening somebody other than Nessa has thought of breeding rats.
 */
export async function run(seed, giveUp = false, calm = 7) {
  const set = await settings(); if (seed !== undefined) set.seed = seed;
  if (!giveUp && calm === 7 && !isStub('term.js') && !isStub('problems.js')) {
    const { PROLOGUE } = await import('../game/sim/problems.js'); PROLOGUE.seed = set.seed;    // the term knows only one
    const { createTerm } = await import('../game/sim/term.js'), term = createTerm({ code: 1000 }), start = await term.start();
    return { log: createLog(start.prologue), town: term.town, source: 'term', settings: set };
  }
  const town = makeTown({ seed: set.seed });
  town.rec = createRecords(town, { base: BASE }); town.treasury = set.chest; town.credit = set.credit;
  for (let d = 0; d < BASE; d++) {
    if (d === calm) {
      town.startCrisis({ id: 'rats', weeks: 8, loose: set.loose, dials: { room: set.room } });
      town.enact([{ id: 'L0', statute: 'L0', text: TYPED, effect: 'subsidy', on: { verb: ['surrender'], good: ['rat'] },
        amount: set.bounty }]);
    }
    town.run(1 / 7);
    if (!giveUp || d < calm) continue;
    const had = createLog([town.rec.week(Math.floor((d - BASE) / 7) + 1)]).list('IDEA', { act: 'breed', good: 'rat' });
    if (had.length && had[0].who !== NESSA) return null;
    giveUp = !had.length;
  }
  return { log: createLog([-2, -1, 0].map((w) => town.rec.week(w))), town, source: 'engine', settings: set };
}

const whole = (x) => Math.round(x * 100) / 100;

/** What the film may show, and nothing else. Every figure carries the refs or the question it came from. */
export function facts({ log, town, source, settings: set }) {
  const law = log.list('LAW', { op: 'start' }).find((e) => e.law === 'L0'), claims = log.list('CLAIM', { law: 'L0', good: 'rat' });
  const born = log.list('SOURCE', { good: 'rat' }).filter((r) => r.born > 0), first = new Map();
  // who bred rats, in the order in which they thought of it: the log keeps that apart from the day the first litter came
  for (const e of log.list('IDEA', { act: 'breed', good: 'rat' }))
    if (!first.has(e.who) && born.some((r) => r.who === e.who)) first.set(e.who, e);
  const later = new Map(); for (const r of born) if (!first.has(r.who) && !later.has(r.who)) later.set(r.who, r);
  for (const [who, r] of later) first.set(who, r);
  const from = law?.d ?? 7, days = [...Array(BASE - from)].map((_, i) => from + i);
  const by = (list, f) => days.map((d) => whole(list.filter((x) => x.d === d).reduce((a, x) => a + f(x), 0)));
  const dawns = log.list('TREASURY', {}).filter((e) => e.balance !== undefined).map((e) => ({ d: e.d, coins: whole(e.balance) }));
  const spent = log.list('TREASURY', {}).filter((e) => e.balance === undefined && e.d === BASE - 1).reduce((a, e) => a + e.sum, 0);
  // who stood in line at one place in one hour, first come first
  const lines = new Map(); for (const c of claims) { const k = c.d * 12 + c.s; if (!lines.has(k)) lines.set(k, []); lines.get(k).push(c); }
  const claim = (c) => ({ n: whole(c.n), paid: c.paid, ref: `E${c.id}` });
  const line = (slot) => { const l = lines.get(slot); return { d: Math.floor(slot / 12), s: slot % 12, people: l.length,
    n: whole(l.reduce((a, c) => a + c.n, 0)), order: l.slice(0, 24).map((c) => ({ who: c.who, ...claim(c) })) }; };
  // the last evening: how many rats are kept behind each door
  const siteOf = (who) => HOMES[town.R[who]?.house]?.site ?? -1, doors = new Map();
  for (const r of log.list('HOLD', { d: BASE - 1, good: 'rat' })) {
    const site = siteOf(r.who); if (r.n > 0 && site >= 0) doors.set(site, (doors.get(site) ?? 0) + r.n); }
  const mine = claims.filter((c) => c.who === NESSA), kept = log.list('HOLD', { who: NESSA, good: 'rat' });
  const bred = [...first.values()], led = mine.filter((c) => lines.get(c.d * 12 + c.s)[0] === c);
  const honest = [...lines.keys()].filter((k) => k < (bred[0]?.d ?? BASE) * 12)
    .sort((a, b) => lines.get(b).length - lines.get(a).length || a - b)[0];
  // of the lines she was at the head of, the one that brought most rats
  const best = led.map((c) => line(c.d * 12 + c.s)).filter((l) => l.d >= (bred[0]?.d ?? 0)).sort((a, b) => b.n - a.n || a.d - b.d)[0];
  return {
    about: 'Made by tools/bake-prologue.mjs. Do not edit. Coins are engine coins: two to a shilling.',
    source, settings: set, base: BASE,
    law: { ref: law ? `E${law.id}` : null, id: 'L0', typed: TYPED, day: law?.d ?? null, each: set.bounty },
    days, handed: by(claims, (c) => c.n), paid: by(claims, (c) => c.paid), total: { n: whole(claims.reduce((a, c) => a + c.n, 0)),
      paid: whole(claims.reduce((a, c) => a + c.paid, 0)), people: new Set(claims.map((c) => c.who)).size },
    loose: days.map((d) => log.list('LOOSE', { d, good: 'rat', when: 'dawn' })[0]?.n ?? null),
    breeders: { n: first.size, order: bred.map((r) => ({ who: r.who, d: r.d, site: siteOf(r.who), ref: r.ref ?? `E${r.id}` })) },
    kept: days.map((d) => whole(log.ask({ k: 'HOLD', where: { d, good: 'rat' }, get: 'sum', of: 'n' }))),
    doors: [...doors].map(([site, n]) => ({ site, n: whole(n) })).sort((a, b) => b.n - a.n || a.site - b.site),
    nessa: { kept: days.map((d) => whole(kept.find((h) => h.d === d)?.n ?? 0)),
      born: by(born.filter((r) => r.who === NESSA), (r) => r.born), claims: mine.map((c) => ({ d: c.d, s: c.s, ...claim(c) })) },
    queue: { place: GRANARY, before: honest === undefined ? null : line(honest), after: best ?? null },
    arch: ARCH, chest: { dawns, low: Math.min(...dawns.map((x) => x.coins)), end: whole(dawns.at(-1).coins + spent) } };
}

/** What makes a prologue unfit for the film. An empty list: it can be shot. */
export function wrong(f) {
  const bad = [];
  if (f.breeders.order[0]?.who !== NESSA) bad.push(`breeds first: ${f.breeders.order[0]?.who ?? 'nobody'}`);
  if (f.breeders.n < 8) bad.push(`breeders ${f.breeders.n}`);
  if (!(f.chest.low > 0 && f.chest.end > 0)) bad.push(`chest ${f.chest.low} ${f.chest.end}`);
  if (!f.queue.before || f.queue.before.people < 5) bad.push(`honest line ${f.queue.before?.people ?? 0}`);
  if (!f.queue.after) bad.push('Nessa never first in line');
  else if (f.queue.after.people < 4) bad.push(`only ${f.queue.after.people} in her line`);
  if (Math.max(...f.nessa.kept) < 8) bad.push(`Nessa keeps ${Math.max(...f.nessa.kept)}`);
  return bad;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const flag = (name) => { const i = process.argv.indexOf(name); return i < 0 ? undefined : Number(process.argv[i + 1]); };
  if (process.argv.includes('--search')) {
    const from = flag('--from') ?? 1;
    for (let seed = from; seed < from + flag('--search'); seed++) {
      const ran = await run(seed, true, flag('--calm')); if (!ran) continue;
      const f = facts(ran), bad = wrong(f), q = f.queue;
      const who = f.breeders.order.slice(0, 4).map((b) => `${b.who}@${b.d}`);
      console.log(`${bad.length ? '     ' : 'GOOD '}seed ${seed}: breeders ${f.breeders.n} ${who}, chest ${
        f.chest.low}/${f.chest.end}, rats ${f.total.n}, Nessa keeps ${
        f.nessa.kept.join(' ')}, lines ${q.before?.people
      } then ${q.after ? `${q.after.people} on ${q.after.d} with ${q.after.n}, hers ${q.after.order[0].n}` : '-'}. ${bad.join('; ')}`);
    }
  } else {
    const f = facts(await run(flag('--seed'), false, flag('--calm'))), bad = wrong(f);
    const text = JSON.stringify(f, null, 1).replace(/\n\s+(?=[\d\]}-])/g, ' ') + '\n';
    if (bad.length) console.log(`Not fit for the film: ${bad.join('; ')}`);
    if (process.argv.includes('--check')) {
      const same = readFileSync(FILE, 'utf8') === text;
      console.log(same ? 'prologue.json is up to date' : 'prologue.json is stale: bake it again');
      if (!same || bad.length) process.exitCode = 1;
    } else if (bad.length) process.exitCode = 1;
    else { writeFileSync(FILE, text); console.log(`prologue.json: seed ${f.settings.seed}, from the ${f.source}, ${text.length} bytes`); }
  }
}
