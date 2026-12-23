// Test bench joining the pieces. Query (local only; a live artifact passes no query): inline, burn=N, hz=N, noaudio, fake=<name in SCENES>.
import * as THREE from 'three';
import { createSimClient } from './sim-client.js';
import { N, FIELDS } from './sim-core.js';
import { bindTown, seedOf, parseTown, townHash } from './seed.js';
import { createSaves, newer } from './save.js';
import { createClerk, createCrier } from './claude-bridge.js';
import { createAudio } from './audio.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), lab = window.__lab = { log: [] };
const SCENES = {
  slow: { sample: { script: [{ delay: 60000, chunks: ['The clerk ', 'reads it ', 'as a bounty ', 'on rats.'], every: 700 }] }, tts: {} },
  quick: { sample: { script: [{ delay: 300, chunks: ['Read ', 'and ', 'noted. <img src=x onerror=window.__pwned=1>'], every: 120 }] }, tts: {} },
  refuse: { sample: { script: [{ delay: 100, error: { code: 'not_granted' } }] } },
  gone: { sample: { absent: true, useDelay: 65000 }, tts: { absent: true, useDelay: 65000 } },
};
if (q.has('fake')) { const { createFakeClaude } = await import('./fake-claude.js'); lab.fake = createFakeClaude({ ...SCENES[q.get('fake')], hot: window.__hot ?? {} }); window.claude = lab.fake.claude; }

// Scene: enough to make the GPU and the page's thread do real work, no more.
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#e7c9a0'); scene.fog = new THREE.Fog('#e7c9a0', 90, 190);
const cam = new THREE.PerspectiveCamera(32, 1, 1, 400); cam.position.set(70, 62, 78); cam.lookAt(0, 0, 0);
const sun = new THREE.DirectionalLight('#ffd9a0', 3.2); sun.position.set(-40, 50, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60 });
scene.add(sun, new THREE.HemisphereLight('#bcd8e0', '#6b5338', 1.4));
const ground = new THREE.Mesh(new THREE.CylinderGeometry(58, 62, 6, 64), new THREE.MeshStandardMaterial({ color: '#b99b6b', roughness: 1 })); ground.position.y = -3; ground.receiveShadow = true;
const water = new THREE.Mesh(new THREE.CircleGeometry(300, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f6f78', roughness: 0.35 })); water.position.y = -4; scene.add(ground, water);
const folk = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.55, 1.3, 4, 10), new THREE.MeshStandardMaterial({ roughness: 0.8 }), N); folk.castShadow = true; folk.frustumCulled = false; scene.add(folk);
const palette = ['#b5402f', '#2c5a6e', '#e8dcc2', '#5a6b3a', '#7a4b2a'].map((c) => new THREE.Color(c)); for (let i = 0; i < N; i++) folk.setColorAt(i, palette[i % 5]);
const size = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 58 : 32; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

const saves = createSaves(), burn = Number(q.get('burn') ?? 1);
let town, playing = true, speed = 1;
const sim = createSimClient({ inline: q.has('inline'), hz: Number(q.get('hz') ?? 20), onSave: (s) => saveNow(s), onMessage: (m) => { if (m.t !== 'state' && m.t !== 'save') lab.log.push(m); } });
lab.saveMs = 0; const saveNow = (s) => { const a = performance.now(); lab.persisted = saves.put(town.town, s); lab.saveMs = Math.max(lab.saveMs, performance.now() - a); };
const open = async (hot) => { const best = hot?.town === town.town ? newer(hot, saves.get(town.town)) : saves.get(town.town); lab.ready = await sim.start({ seed: seedOf(town.town), state: best?.state, burn }); };
const m4 = new THREE.Matrix4(); let last = performance.now(), frames = null, infoAt = 0;
function frame() {
  const now = performance.now(), dt = now - last; last = now;
  const s = sim.frame(dt); lab.tick = s?.tick;
  if (s) { for (let i = 0; i < N; i++) { const o = i * FIELDS, dx = s.data[o + 2], dz = s.data[o + 3]; m4.set(dz, 0, dx, s.data[o], 0, 1, 0, 1.2, -dx, 0, dz, s.data[o + 1], 0, 0, 0, 1); folk.setMatrixAt(i, m4); } folk.instanceMatrix.needsUpdate = true; }
  renderer.render(scene, cam);
  if (frames) frames.push([dt, s?.tick ?? 0]);
  if (now > infoAt) { infoAt = now + 500; $('info').textContent = `town ${town?.town}  tick ${Math.floor(s?.tick ?? 0)}  ${sim.stats.mode}  saves ${lab.persisted === false ? 'in memory only' : 'kept'}\nclerk ${clerk.status}  crier ${crier.status}  sound ${audio?.state ?? 'none'}`; }
  requestAnimationFrame(frame);
}
lab.record = async (secs) => { // frame gaps, and how evenly the town moves between frames
  await sim.cost(); Object.assign(sim.stats, { starved: 0, frames: 0, posts: 0, handlerWorstMs: 0 }); lab.saveMs = 0; frames = []; await new Promise((r) => setTimeout(r, secs * 1000)); const f = frames.slice(1); frames = null;
  const g = f.map((x) => x[0]).sort((a, b) => a - b), Q = (p) => +g[Math.min(g.length - 1, Math.floor(g.length * p))].toFixed(1), rate = Number(q.get('hz') ?? 20) * speed / 1000; let bad = 0; for (let i = 1; i < f.length; i++) if (Math.abs((f[i][1] - f[i - 1][1]) - f[i][0] * rate) > f[i][0] * rate * 0.5 + 0.02) bad++;
  const c = await sim.cost(); return { frames: g.length, p50: Q(.5), p95: Q(.95), p99: Q(.99), max: Q(1), over50: g.filter((x) => x > 50).length, unevenFrames: bad, starved: sim.stats.starved, postsPerSec: +(sim.stats.posts / secs).toFixed(1), handlerWorstMs: +sim.stats.handlerWorstMs.toFixed(2), saveWorstMs: +lab.saveMs.toFixed(2), tickMs: +(c.ms / Math.max(1, c.ticks)).toFixed(3), tickWorstMs: +c.worst.toFixed(1), ticksPerSec: Math.round(c.ticks / secs), dropped: c.dropped, noBuffer: c.noBuffer, mode: sim.stats.mode };
};

const clerk = createClerk(), crier = createCrier({ onSpeaking: (on) => audio?.duck(on), onChange: (s) => { $('cry').hidden = s !== 'ready'; } });
const audio = q.has('noaudio') ? null : createAudio({ phone: innerWidth < 600 });
Object.assign(lab, { sim, saves, clerk, crier, audio, THREE });
const setSpeed = (s) => { speed = s; sim.setSpeed(s); }; lab.setSpeed = setSpeed;
$('pause').onclick = () => { playing = !playing; if (playing) sim.resume(); else sim.pause(); $('pause').textContent = playing ? 'Pause' : 'Resume'; };
for (const s of [1, 4, 8]) $(`s${s}`).onclick = () => setSpeed(s);
$('law').onclick = () => sim.law({ action: 3, every: 2, fine: 20 });
$('sound').onclick = () => audio?.start(); $('mute').onclick = () => { audio?.mute(!audio.muted); $('mute').textContent = audio?.muted ? 'Unmute' : 'Mute'; }; $('bell').onclick = () => audio?.bell(2);
const moods = [['day', { tension: 0, night: 0, bustle: 0.5 }], ['festival', { tension: 0, night: 0, bustle: 1 }], ['trouble', { tension: 1, night: 0, bustle: 0.4 }], ['night', { tension: 0, night: 1, bustle: 0.1 }]]; let mi = 0;
$('mood').onclick = () => { mi = (mi + 1) % moods.length; audio?.setMood(moods[mi][1]); $('mood').textContent = `Mood: ${moods[mi][0]}`; };
$('stop').onclick = () => clerk.cancel();
$('cry').onclick = async () => { lab.cried = await crier.say($('clerk').textContent, { clicked: true }); };
$('ask').onclick = async () => {
  const say = (t) => { $('clerk').textContent = t; }, seen = lab.phases = []; const t0 = performance.now(); // textContent only: the answer is untrusted
  const r = await clerk.ask('Rats: one shilling a tail.', { onText: say, onPhase: (p) => { seen.push([p, Math.round(performance.now() - t0)]); $('stop').hidden = p === 'thinking' || p === 'writing'; if (p !== 'writing' && p !== 'stalled') say({ thinking: 'The clerk puts on his other spectacles.', slow: 'The clerk has asked for the older dictionary.', verySlow: 'The clerk is arguing with a comma.' }[p]); } });
  $('stop').hidden = true; if (!r.ok) say('The clerk consults his own book, and finds it sufficient.'); lab.answer = { ...r, ms: Math.round(performance.now() - t0) };
};
saves.boot((hot) => {
  const back = hot ?? saves.latest(); // a town code in the link wins; otherwise carry on with the last run
  if (parseTown(location.hash) === null && back) location.replace(townHash(back.town));
  town = lab.town = bindTown(() => open(null));
  sim.resume(); open(hot).then(() => { requestAnimationFrame(() => { window.__ready = true; }); }); requestAnimationFrame(frame);
});
