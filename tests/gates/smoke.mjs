// node tests/gates/smoke.mjs [--strict]   Does every module load where CONTRACTS.md says it must, and export what the contract names?
// Fails on: a file that does not load, a missing export, three.js reached from code that must run in Node, a broken index.html.
// It only lists stubs, and files their owners have not landed. With --strict those fail too: use it once wave 1 is joined.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { three } from '../shell/three-in-node.mjs';

const game = new URL('../../game/', import.meta.url), strict = process.argv.includes('--strict');
// Runs in Node, without three.js and without a page. An empty list: the contract names no export.
const NODE = {
  'clerk/words.js': 'words ACT OBJ WHO PLACE STATE THAT EVENT DAY V FEATURES', 'clerk/wishes.js': 'WISHES wishReply',
  'clerk/rules.js': 'validateRule validateReply validateChange habitOk settle parts needs clashList fromShort changeFromShort findLaws applyChange describeChange sameLaw',
  'clerk/clerk.js': 'createClerk overlaps', 'clerk/shelf.js': 'pocket shelf wish', 'clerk/offline/index.js': 'ready read',
  'clerk/offline/hear.js': '', 'clerk/offline/lex.js': '', 'clerk/offline/match.js': '', 'clerk/offline/model.js': '', 'clerk/offline/offer.js': '', 'clerk/offline/reader.js': '', 'clerk/offline/weights.js': '',
  'data/roster.js': 'ROSTER CAST', 'data/sites.js': 'SITES',
  'sim/data.js': 'SPOTS spotMask ACTIONS FIRMS', 'sim/laws.js': 'validate LawBook MAX_LAWS', 'sim/translate.js': 'translate factsOf', 'sim/features.js': 'runs', 'sim/guilt.js': 'guilty patches',
  'sim/cast.js': '', 'sim/engine.js': 'makeTown forkTown', 'sim/people.js': '', 'sim/firms.js': '', 'sim/homes.js': '', 'sim/talk.js': '',
  'sim/term.js': 'createTerm', 'sim/problems.js': 'PROBLEMS PROLOGUE orderFor inheritedFor', 'sim/worker.js': '', 'sim/records.js': 'createRecords nullRecorder createLog', 'sim/playback.js': '',
  'story/text.js': '', 'story/claims.js': 'claim check weekly rows', 'story/stops.js': 'stops sunday',
  'shell/game.js': 'createGame playTerm', 'shell/host-client.js': '', 'shell/town-code.js': 'parseTown randomTown seedOf bindTown shareLink', 'shell/save.js': 'createSaves',
  'show/snapshot.js': 'weatherFor', 'show/routes.js': 'anchor door path' };
// Runs on the page. Loaded here with a stand-in for three.js; one that needs the page itself while loading is only linked.
const PAGE = {
  'show/staging.js': 'createStaging STAGING', 'show/gags.js': 'GAGS', 'show/director.js': 'plan createDirector', 'shell/hooks.js': '',
  'stage/builder.js': 'Builder rng vary L', 'stage/kit.js': 'P', 'stage/layout.js': 'ground stairAt STREETS STAIRS seaSdf swell', 'stage/rig.js': 'Rig', 'stage/lod.js': 'LodIndex', 'stage/material.js': 'U',
  'stage/people.js': 'makePerson POSES FACES SKIN HAIR CLOTH', 'stage/props.js': 'PROPS', 'stage/plate.js': 'engrave', 'stage/stage.js': 'createStage',
  'stage/camera.js': '', 'stage/lettering.js': '', 'stage/lights.js': '', 'stage/post.js': '', 'stage/textures.js': '', 'stage/town.js': '', 'stage/volume.js': '', 'stage/scenery.js': '',
  'stage/fixtures.js': '', 'stage/print.js': '', 'stage/cast.js': '', 'stage/beasts.js': '', 'stage/sets.js': '',
  'ui/sheet.js': 'mount', 'ui/cards.js': 'mount', 'ui/counters.js': 'mount', 'ui/access.js': 'mount' };

const bad = [], stubs = [], absent = [], linked = [];
const fail = (file, why) => bad.push({ file, why: why.replaceAll(game.href, 'game/').replaceAll(fileURLToPath(game), 'game/') });      // no local paths: the results are public
const isPageOnly = (e) => e instanceof ReferenceError && /^(document|window|self|location|navigator|matchMedia|innerWidth|innerHeight|localStorage|Image|HTMLElement|devicePixelRatio) is not defined/.test(e.message);
async function look(file, wanted, onPage) {
  const url = new URL(file, game); if (!existsSync(url)) return absent.push(file);
  if (/^.{0,3}STUB\(1a\)/.test(readFileSync(url, 'utf8'))) stubs.push(file);
  three.allowed = onPage;
  try {
    const m = await import(url.href);
    for (const n of wanted.split(' ').filter(Boolean)) {
      if (!(n in m)) fail(file, `does not export ${n}`);
      else if ((typeof m[n] === 'function') === /^[A-Z_]+$/.test(n)) fail(file, `${n} is a ${typeof m[n]}`);           // CONSTANTS are data; the rest are functions
    }
  } catch (e) { if (onPage && isPageOnly(e)) linked.push(file); else fail(file, String(e.message ?? e).split('\n')[0]); }
}
for (const [f, w] of Object.entries(NODE)) await look(f, w, false);
for (const [f, w] of Object.entries(PAGE)) await look(f, w, true);

// main.js acts as soon as it loads, so only its syntax is checked here.
for (const f of ['main.js', 'index.html', 'ui/style.css']) if (!existsSync(new URL(f, game))) absent.push(f); else if (/STUB\(1a\)/.test(readFileSync(new URL(f, game), 'utf8').slice(0, 200))) stubs.push(f);
if (existsSync(new URL('main.js', game))) { const r = spawnSync(process.execPath, ['--check', fileURLToPath(new URL('main.js', game))], { encoding: 'utf8' }); if (r.status) fail('main.js', r.stderr.split('\n').slice(0, 5).join(' ')); }
if (existsSync(new URL('index.html', game))) {
  const h = readFileSync(new URL('index.html', game), 'utf8'), about = /<meta name="claude:search" content="([^"]*)"/.exec(h)?.[1];
  if (!/"three":\s*"https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.187\.0\//.test(h)) fail('index.html', 'the import map must name three.js 0.187.0 on jsDelivr');
  if (!/src="(\.\/)?main\.js"/.test(h)) fail('index.html', 'does not load main.js');
  if (!about || about.length > 600) fail('index.html', 'needs <meta name="claude:search">, at most 600 characters');
}

const total = Object.keys(NODE).length + Object.keys(PAGE).length + 3, ok = !bad.length && (!strict || !(stubs.length + absent.length));
for (const { file, why } of bad) console.log(`  FAIL ${file}: ${why}`);
if (absent.length) console.log(`  not landed (${absent.length}): ${absent.join(' ')}`);
if (stubs.length) console.log(`  still stubs (${stubs.length}): ${stubs.join(' ')}`);
if (linked.length) console.log(`  linked, but needs a page to load: ${linked.join(' ')}`);
const results = new URL('../results/', import.meta.url); mkdirSync(results, { recursive: true });
writeFileSync(new URL('smoke.json', results), JSON.stringify({ ok, strict, total, bad, absent, stubs, linked }, null, 1));
console.log(`GATE smoke ${ok ? 'pass' : 'FAIL'}: ${total} files, ${bad.length} faults, ${absent.length} not landed, ${stubs.length} stubs`);
process.exit(ok ? 0 : 1);
