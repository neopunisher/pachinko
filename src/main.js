import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { N8AOPass } from 'n8ao';
import { MODELS, ORDER, register } from './models.js';
import { loadPack } from './pack.js';
import { track } from './track.js';
import { stat } from './stats.js';
import { mkCanvas, tex } from './art.js';
import { buildMachine, disposeMachine, mats, FZ } from './machine.js';
import { makeBallView } from './balls.js';
import { save } from './save.js';
import * as relief from './relief.js';
import { buildParlor, EYE, ROOM, LONG } from './parlor.js';
import { ISLANDS } from './fade.js';
import { makeStage } from './stage.js';
import { makeWalk, facing } from './walk.js';
import { makePace } from './pace.js';
import { makeShow } from './show/show.js';
import { Game, Player, play } from './game.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const SHARP = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(SHARP); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping; // AgX was tried: it greys out the neon and lacquer
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
THREE.Texture.DEFAULT_ANISOTROPY = Math.min(16, renderer.capabilities.getMaxAnisotropy());
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 4, 4000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.08;

// ---------------------------------------------------------------- post: MSAA HDR target → restrained bloom → tone map → lens finish
const size = new THREE.Vector2(); renderer.getDrawingBufferSize(size);
const composer = new EffectComposer(renderer); // it makes its own half-float targets. Given one, it multiplies its size by the pixel ratio once more
// scene render + screen-space ambient occlusion (n8ao). Its beauty target is given the same 4x MSAA.
const ao = new N8AOPass(scene, camera, size.x, size.y); ao.beautyRenderTarget.samples = 4;
ao.autoDetectTransparency = false; // skips n8ao's extra transparency render (~3 ms); glass and glows just show the AO of what is behind them
Object.assign(ao.configuration, { aoSamples: 16, denoiseSamples: 8, denoiseRadius: 8, distanceFalloff: 1, halfRes: true, gammaCorrection: false, transparencyAware: false });
composer.addPass(ao);
// Depth of field (three's BokehPass) was tried and removed: it softened the fascia counter and button text,
// which sit in front of the focal plane.
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight)); composer.addPass(bloom); // its strength, and the reach of the occlusion above, are set in stage.js
bloom.setSize = () => UnrealBloomPass.prototype.setSize.call(bloom, innerWidth * SHARP, innerHeight * SHARP); // the glow stays as wide, however many pixels the rest has
composer.addPass(new OutputPass());
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.42 }, uGrain: { value: 0.022 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){ vec2 d = vUv - 0.5; float r = dot(d, d);
      vec3 c = vec3(texture2D(tDiffuse, vUv - d * r * 0.006).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d * r * 0.006).b);
      c *= mix(1.0, smoothstep(0.62, 0.05, r), uVig);
      c += (h(gl_FragCoord.xy) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0); }`,
});
composer.addPass(lens);

// ---------------------------------------------------------------- environments (what the chrome and lacquer reflect)
function softbox(w, h, col, k, edge = 0.25) {
  const c = mkCanvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  const e = 128 * edge, gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#000'); gr.addColorStop(edge, '#fff'); gr.addColorStop(1 - edge, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'multiply'; const g2 = g.createLinearGradient(0, 0, 0, 128); g2.addColorStop(0, '#000'); g2.addColorStop(edge, '#fff'); g2.addColorStop(1 - edge, '#fff'); g2.addColorStop(1, '#000'); g.fillStyle = g2; g.fillRect(0, 0, 128, 128);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(c), color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
}
const pmrem = new THREE.PMREMGenerator(renderer);
// board: the printed sheet of a machine. With it, this is what the balls on that machine mirror: a brighter hall in front, the board behind
// room: the lights of a room of its own instead of the hall (show/): { sky: [[0, colour] …], boxes: [[width, height, colour, strength, x, y, z, turn x, turn y, soft edge] …] }
function makeEnv(kind, board, room) {
  const e = new THREE.Scene(), old = kind === 'old';
  const dc = mkCanvas(8, 256), dg = dc.getContext('2d'), gr = dg.createLinearGradient(0, 0, 0, 256);
  (room ? room.sky : board ? old ? [[0, '#a48d6e'], [0.45, '#6a563e'], [0.55, '#35281b'], [1, '#1a120b']] : [[0, '#8d95ab'], [0.45, '#565b70'], [0.55, '#2a2c38'], [1, '#14141a']]
    : old ? [[0, '#3a2414'], [0.45, '#22140b'], [0.55, '#140c07'], [1, '#0a0604']] : [[0, '#10101c'], [0.45, '#0b0a16'], [0.55, '#06050c'], [1, '#020203']]).forEach(([p, c]) => gr.addColorStop(p, c)); dg.fillStyle = gr; dg.fillRect(0, 0, 8, 256);
  e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: tex(dc), side: THREE.BackSide })));
  const put = (m, x, y, z, rx, ry) => { m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); e.add(m); };
  if (room) for (const [w, h, col, k, x, y, z, rx, ry, edge] of room.boxes) put(softbox(w, h, col, k, edge), x, y, z, rx, ry);
  else if (old) {
    put(softbox(26, 16, 0xffe2b8, 7), 4, 22, 14, Math.PI / 2, 0);                    // warm overhead
    put(softbox(14, 22, 0xfff1dc, 4), -30, 6, 16, 0, Math.PI / 2.4);                // window light, left
    put(softbox(10, 18, 0xffb06a, 2.2), 30, 4, 10, 0, -Math.PI / 2.4);              // tungsten fill, right
    put(softbox(40, 6, 0x6a4a30, 1.5), 0, -6, 30, 0, Math.PI);                      // floor bounce
    put(softbox(76, 46, 0x9a7c5c, 0.55, 0.4), 0, 5, 46, 0, Math.PI);                 // the lit room behind the player, so that polished metal facing them is not black
    for (let i = 0; i < 6; i++) put(softbox(1.6, 1.6, 0xffd9a0, 22, 0.45), -20 + i * 8, 17, 26 - (i % 2) * 8, Math.PI / 2, 0); // bare bulbs
  } else {
    put(softbox(30, 14, 0xffffff, 6.5), 0, 24, 12, Math.PI / 2, 0);                  // big overhead key softbox
    put(softbox(8, 34, 0xdfe9ff, 3.2), -30, 4, 18, 0, Math.PI / 2.5);               // cool strip, left
    put(softbox(8, 34, 0xfff0e4, 2.6), 30, 4, 18, 0, -Math.PI / 2.5);               // warm strip, right
    put(softbox(44, 1.4, 0xff2bd6, 6, 0.1), 0, 9, 40, 0, Math.PI);                  // LED strips behind the player
    put(softbox(44, 1.4, 0x27e8ff, 6, 0.1), 0, 5.5, 40, 0, Math.PI);
    put(softbox(1.6, 26, 0xffc85a, 5, 0.2), -38, 3, -6, 0, Math.PI / 2); put(softbox(1.6, 26, 0x4dffb0, 4, 0.2), 38, 3, -6, 0, -Math.PI / 2);
    for (let i = 0; i < 12; i++) put(softbox(1.3, 1.3, i % 3 ? 0xffffff : 0xffe2b0, 26, 0.45), -27.5 + (i % 6) * 11, 19, 34 - ((i / 6) | 0) * 12, Math.PI / 2, 0); // ceiling downlights → sparkle on the balls
    put(softbox(50, 8, 0x1a2a50, 1.2), 0, -8, 30, 0, Math.PI);
    put(softbox(76, 46, 0x8c98bc, 0.55, 0.4), 0, 5, 46, 0, Math.PI);                 // the lit hall behind the player, so that polished metal facing them is not black
  }
  if (board) { const p = new THREE.Mesh(new THREE.PlaneGeometry(84, 100), new THREE.MeshBasicMaterial({ map: tex(board), color: old ? 0xd8cbb4 : 0xd0d0d0 })); p.position.z = -17; e.add(p); }
  const rt = pmrem.fromScene(e, 0.012); e.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); rt.texture.target = rt; return rt.texture;
}
const envs = { modern: makeEnv('new'), antique: makeEnv('old') };
scene.environment = envs.modern; mats.chrome.envMap = envs.modern;

// ---------------------------------------------------------------- loading
const player = new Player(); player.bank = 0; const returning = save.load(player);
const loading = $('loading'), tell = async (text, part) => { loading.querySelector('span').textContent = text; loading.querySelector('i').style.width = part * 100 + '%'; performance.mark(text); await new Promise(r => setTimeout(r)); }; // the pause lets the page show it
// Machines are packs: packs/index.json lists one zip per machine (machine.json + art). Each is fetched, unzipped,
// checked and registered before the hall is built. A pack that fails to load is skipped and reported.
const packErrors = [];
{
  const index = await (await fetch('./packs/index.json', { cache: 'no-cache' })).json();
  const loaded = await Promise.all(index.machines.map(async e => { try { return await loadPack(await (await fetch('./packs/' + e.file, { cache: 'no-cache' })).arrayBuffer()); } catch (err) { packErrors.push(`${e.file}: ${err.message}`); console.error('pack failed', e.file, err); return null; } }));
  for (const m of loaded) if (m) register(m); // registered in index order = the order of the hall
}
// Every kind of machine is built once, at full detail; the hall shows it at each of its seats. env: what the balls on it mirror. game: the game it shows
const kinds = new Map(), buildKind = model => { const api = buildMachine(model, model.layout(), envs[model.era]); return { api, env: makeEnv(model.era === 'antique' ? 'old' : 'new', api.group.userData.boardCanvas), game: null }; };
for (const [i, id] of [...ORDER].entries()) {
  await tell(MODELS[id].name, i / (ORDER.length + 2));
  try { kinds.set(id, buildKind(MODELS[id])); } catch (err) { packErrors.push(`${id}: ${err.message}`); console.error('machine failed', id, err); delete MODELS[id]; ORDER.splice(ORDER.indexOf(id), 1); }
}
await tell('PACHINKO PARLOR', 0.9);
let parlor = buildParlor(kinds, id => save.of(id)); scene.add(parlor.root);
const stage = makeStage({ scene, renderer, ao, bloom, envs }), show = makeShow({ scene, camera, renderer, depth: () => ao.beautyRenderTarget.depthTexture, envs, roomEnv: room => makeEnv('new', null, room) }); composer.insertPass(show.haze, 1); if (save.flag('plain')) show.on = false;

// ---------------------------------------------------------------- state
let mode = 'overview'; // 'overview': looking round the hall · 'fly': on the way · 'play': at a machine
let active = null, leaving = null, last = null, hovered = null; // the machine played or headed for · the one just left, whose last balls still roll · the one played last · the one under the pointer
const full = new Map(); // a machine in the hall → { game, api }: the player's game there, which waits for them when they leave, and the model of its kind

const ui = { toastT: 0 };
function toast(msg, kind = 'info', t = 2.4) { const el = $('toast'); el.textContent = msg; el.style.setProperty('--n', msg.length); el.className = 'show ' + kind; ui.toastT = t; }
// a line of the machine's story (machines without a screen speak through this caption)
function caption(msg, t = 2.6) { const el = $('caption'); el.textContent = msg; el.className = 'show'; ui.capT = t; }
const KIND = { hane: 'winged feather machine', vslot: 'V-pocket mechanical', lineup: 'ball table', derby: 'race machine', lcd: 'LCD fever machine', drum: 'drum-reel fever machine', mech: 'Showa-era mechanical', clock: 'roulette clock mechanical', collect: 'card-collecting tulip machine', bowl: 'cruun bowl mechanical', orbit: 'black hole machine', tune: 'laser harp machine', forge: 'dragon fire machine', sizes: 'shrink and grow machine', collide: 'transmutation ring machine', rewind: 'time-reversing machine', bounty: 'gravity slingshot machine', aura: 'awakening machine', grow: 'growing crystal machine', liberty: 'swinging bell machine' };
function yen(n) { return '¥' + Math.round(n).toLocaleString(); }
function gameAt(rec) {
  let o = full.get(rec); if (o) return o; const model = MODELS[rec.modelId], k = kinds.get(rec.modelId);
  k.game = new Game(model, k.api, player, { toast, caption, cue: (name, e) => { if (rec === active) show.cue(name, e); }, ...recorder(rec) }); full.set(rec, o = { game: k.game, get api() { return kinds.get(rec.modelId).api; } }); return o;
}
// What the site counts: one game is one sitting at a machine in which a ball was shot. A jackpot is a clear, running
// out of balls is a fail.
let sitting = null; // { facts, at, shots, won, jackpots, broke }
const dropped = new Set(); // machines installed from a player's own file: their names are not sent
function sat(rec) {
  if (sitting || mode !== 'play' || rec !== active) return sitting;
  const facts = { game: 'pachinko', level: dropped.has(rec.modelId) ? 'custom' : rec.modelId, mode: MODELS[rec.modelId].rules.kind };
  sitting = { facts, at: Date.now(), shots: 0, won: 0, jackpots: 0, broke: false }; stat('game_start', facts); return sitting;
}
function stood(end) {
  const v = sitting; if (!v) return; sitting = null;
  stat('game_over', { ...v.facts, end, shots: v.shots, won: v.won, jackpots: v.jackpots, secs: Math.round((Date.now() - v.at) / 1000) });
}
addEventListener('pagehide', () => stood('quit'));
// what a game reports while it is played: the record of the machine, and a note for a good payout
function recorder(rec) {
  const r = () => save.of(rec.modelId);
  return {
    award(n, label, e) { r().won += n; if (sitting && rec === active) sitting.won += n; if (n >= 10 && label !== 'attacker') toast('+' + n + ' balls', 'info', 1); if (e) views.find(v => v.rec === rec)?.pay(n, e); },
    shot() { r().shots++; r().since++; const v = sat(rec); if (v && rec === active) v.shots++; }, hit() { r().hits++; r().since = 0; if (sitting && rec === active) { sitting.jackpots++; stat('game_clear', sitting.facts); } }, bigEnd(total) { r().best = Math.max(r().best, total); },
  };
}
// the player's balls that are not in the tray: still on a board, inside a part or on their way
const looseBalls = () => [active, leaving].reduce((n, r) => { const g = r && full.get(r).game; return g ? n + g.sim.n + g.sim.pending.length : n; }, 0);
addEventListener('pagehide', () => save.store(player, looseBalls())); setInterval(() => save.store(player, looseBalls()), 5000);

// the player's balls are drawn at the machine they play and, until it is out of sight, at the one they left
const views = [makeBallView(), makeBallView()]; for (const v of views) v.rec = null;
function takeAway(v) { const old = v.rec; v.rec = null; v.root.visible = false; if (old && !views.some(q => q.rec?.modelId === old.modelId)) kinds.get(old.modelId)?.api.counter.set(0, 0, 0); } // a machine without the player's balls counts none
function showBalls(rec) {
  if (views.some(v => v.rec === rec)) return; const v = views.find(q => !q.rec) || views.find(q => q.rec !== leaving), k = kinds.get(rec.modelId); takeAway(v);
  v.rec = rec; v.root.matrixAutoUpdate = true; v.root.position.copy(rec.pos); v.root.rotation.y = rec.ry; v.root.visible = true; parlor.root.add(v.root); v.setEnv(k.env, MODELS[rec.modelId].era === 'antique'); v.reset(player, k.api.slots);
}

// ---------------------------------------------------------------- moving about: walk.js knows the way, in the hall's coordinates
const walk = makeWalk((a, b) => parlor.blocked(a, b)), V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// where the player sits, seen from the machine: the whole of it in the window (marquee to fascia) at any shape, or the board alone (Z)
let close = false, zoom = 1; // zoom: how far the player likes to sit, from the mouse wheel
const seatDistance = () => { const t = Math.tan(camera.fov * Math.PI / 360); return Math.max(45.8 / t, 28.5 / (t * camera.aspect)) + FZ; };
const closeDistance = () => { const t = Math.tan(camera.fov * Math.PI / 360); return Math.max(25.4 / t, 21.5 / (t * camera.aspect)) + 2; };
const seat = () => close ? { p: V3(0, 1.6, closeDistance() * zoom), look: V3(0, 0.6, 0) } : { p: V3(0, -8.5, seatDistance() * zoom), look: V3(0, -10.5, 0) };
const placeAt = (rec, s) => facing(s.p.applyMatrix4(rec.at), s.look.applyMatrix4(rec.at));
// a step back from a machine: its row, from as far off as the aisle allows
const overlook = rec => { const x = clamp(rec.pos.x, -120, 120), d = rec.pos.z > 0 ? 300 : 225, m = V3(x, EYE, rec.pos.z), s = Math.cos(rec.ry); return { p: m.clone().add(V3(0, 42, d * s)), look: m.add(V3(0, 0, 0)) }; };
// a whole row: from its end (side 1: where x is above 0), looking down it as far askew as the shape of the window asks for
function downRow(r, side) {
  const d = r.z > 0 ? 300 : 225, half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect); let a = 0; while (a < 1.08 - half && d * (Math.tan(a + half) - Math.tan(a - half)) < LONG) a += 0.02;
  const x = side * clamp(LONG / 2 + d * Math.tan(a - half), 0, 330); return { p: V3(x, EYE + 42, r.z + d * r.s), look: V3(x - side * d * Math.tan(a), EYE, r.z) };
}
let view = null; // where the walk ends, for the mouse to take over from: { look, in hall coordinates }
function aim() { // the camera follows the walk
  camera.position.copy(walk.eye.p); parlor.root.localToWorld(camera.position); camera.rotation.set(walk.eye.pitch, walk.eye.yaw + parlor.root.rotation.y, 0, 'YXZ');
}
function standUp() { // from here on the walk moves the camera, from where the mouse left it
  if (walk.on) return; controls.enabled = controls.enableDamping = false; controls.update(); controls.enableDamping = true; // (what is left of a turn is dropped)
  const d = camera.getWorldDirection(V3(0, 0, 0)), p = parlor.root.worldToLocal(camera.position.clone()); walk.start({ p, yaw: Math.atan2(-d.x, -d.z) - parlor.root.rotation.y, pitch: Math.asin(clamp(d.y, -1, 1)) });
}
function takeOver() { // the mouse has the camera again
  walk.finish(); aim(); const sat = mode === 'play', far = seatDistance(); controls.target.copy(view.look); parlor.root.localToWorld(controls.target);
  Object.assign(controls, sat ? { enablePan: false, minAzimuthAngle: -0.75, maxAzimuthAngle: 0.75, minPolarAngle: 0.9, maxPolarAngle: 2.0, minDistance: 38, maxDistance: far * 1.5 } : { enablePan: true, minAzimuthAngle: -1.35, maxAzimuthAngle: 1.35, minPolarAngle: 0.7, maxPolarAngle: 1.75, minDistance: 60, maxDistance: 640 });
  controls.enabled = true; controls.update();
}
controls.addEventListener('start', () => { if (walk.on && mode !== 'fly') takeOver(); });
function keepIn() { // looking round the hall: the eye stays in the room and out of the islands
  const p = parlor.root.worldToLocal(camera.position.clone()), q = p.clone(); q.set(clamp(q.x, 20 - ROOM.x, ROOM.x - 20), clamp(q.y, 30, ROOM.h - 25), clamp(q.z, ROOM.z0 + 90, ROOM.z1 - 20));
  for (const z of ISLANDS) if (Math.abs(q.x) < LONG / 2 + 20 && Math.abs(q.z - z) < 52 && q.y < EYE + 90) q.z = z + (q.z < z ? -52 : 52);
  if (!q.equals(p)) { camera.position.copy(parlor.root.localToWorld(q)); camera.lookAt(controls.target); }
}
const headFor = (place, look, dir) => { walk.to(place, dir); view = { look }; };
const headForSeat = dir => { const s = seat(), look = s.look.clone().applyMatrix4(active.at); headFor(placeAt(active, s), look, dir); };
function toggleClose() { standUp(); show.close = close = !close; zoom = 1; headForSeat(); }

// the balls on the board of the machine that was left go back to the player, and the house plays it again
function settle() { if (!leaving) return; player.pour(full.get(leaving).game.clearBalls(), 400); leaving = null; }
let away = 0; // seconds since the player left
function leave() {
  stood('leave');
  const g = full.get(active).game; g.cancelCharge(); g.auto = 0; dropInput(); setTip(''); if (!walk.on) { const k = camera.position.distanceTo(controls.target) / seat().p.distanceTo(seat().look) * zoom; zoom = Math.abs(k - 1) < 0.02 ? 1 : k; }
  settle(); leaving = active; away = 0; parlor.refresh(active.modelId);
}
const body = to => { for (const c of ['overview', 'play', 'flying']) document.body.classList.toggle(c, c === to); };
// to a machine. dir: 1 to the right, -1 to the left. On the way it can be sent elsewhere at any time
function pickMachine(rec, dir = 0) {
  if (!rec || rec === active) return; if (mode === 'play') leave(); standUp(); unmark();
  active = last = rec; mode = 'fly'; body('flying'); renderer.domElement.style.cursor = '';
  if (leaving === rec) leaving = null; else if (leaving?.modelId === rec.modelId) settle(); // back to the one just left: its balls still roll. One of the same kind: a model shows one game
  parlor.give(rec, gameAt(rec).game); count(full.get(rec).api); showBalls(rec); audio.warm(rec.modelId, ...(MODELS[rec.modelId].era === 'antique' ? ['fever_classic'] : ['reach', 'fever'])); headForSeat(dir);
}
function overview() {
  if (mode === 'overview' || !active) return; const rec = active; if (mode === 'play') leave(); standUp();
  active = null; mode = 'fly'; body('flying'); const o = overlook(rec); headFor(facing(o.p, o.look), o.look, 0);
}
// the arrows: at a machine to the one beside it, standing in the hall from row to row
function step(dir) { if (!active) return toRow(dir); const all = parlor.machines; pickMachine(all[(all.indexOf(active) + dir + all.length) % all.length], dir); }
function toRow(dir) {
  const R = parlor.rows, per = parlor.machines.length / R.length, v = rowInView(), i = walk.on ? Math.floor(last.id / per) : R.findIndex(r => r.z === v.z && r.ry === v.ry), k = (i + dir + R.length) % R.length, row = parlor.machines.slice(k * per, (k + 1) * per);
  standUp(); unmark(); const x = walk.eye.p.x, o = downRow(R[k], Math.abs(x) > 30 ? Math.sign(x) : dir * R[i].s), far = r => Math.abs(r.pos.x - o.look.x); last = row.reduce((a, b) => far(b) < far(a) ? b : a); mode = 'fly'; body('flying'); headFor(facing(o.p, o.look), o.look, dir); toast(`Row ${k + 1} of ${R.length} · ${row[0].label}–${row[per - 1].label.slice(3)}`, 'info', 2);
}
// the walk is over
function arrive() {
  if (!active) { mode = 'overview'; body('overview'); renderer.domElement.style.cursor = 'grab'; return; }
  const rec = active, model = MODELS[rec.modelId]; mode = 'play'; body('play'); track.ctx.machine = rec.label; track.note('sit', { model: model.id }); if (eager) { eager = false; full.get(rec).game.startCharge(); }
  $('mname').textContent = model.name + '  ' + rec.label; $('mmaker').textContent = model.maker + ' · ' + (KIND[model.rules.kind] || '') + (model.author ? ' · machine by ' + model.author : ''); $('story').textContent = model.story.premise || ''; $('rules').textContent = model.story.howto || '';
  updateHud(true); $('tl').classList.remove('faded'); clearTimeout(window.__tlT); window.__tlT = setTimeout(() => $('tl').classList.add('faded'), model.story.premise ? 9000 : 4200); $('help').classList.add('faded');
  if (returning && !welcomed && player.tray > 0) toast(`Welcome back: ${player.tray.toLocaleString()} balls in your tray`, 'info', 4); welcomed = true;
  if (player.tray < 1 && player.pourQ < 1) toast('Press BUY (or B) to load ¥1,000 of balls', 'info', 4);
}
// the machine at the centre of the world, and with it the colours of the seat. Only while the hall is lit: then nobody can tell
function centre(rec) { if (parlor.base !== rec) parlor.setBase(rec); stage.dress(MODELS[rec.modelId]); show.dress(MODELS[rec.modelId]); }
// at once, without the walk: for tests
function enterPlay(rec) { if (mode === 'play' && rec === active) return; pickMachine(rec); centre(rec); stage.dark = 1; takeOver(); arrive(); takeOver(); }

// ---------------------------------------------------------------- input
let dragHandle = null, btnDown = null, btnHover = null, welcomed = false, eager = false; // eager: Space is held on the way to a machine, so the pull starts on arrival
// the pointer or the keyboard was taken away (another window, a system gesture): nothing may stay held down
function dropInput() { if (mode === 'play') full.get(active).game.cancelCharge(); if (dragHandle || btnDown) controls.enabled = true; dragHandle = null; eager = false; clearBtn(); down = null; }
addEventListener('blur', dropInput); addEventListener('pointercancel', dropInput); document.addEventListener('visibilitychange', () => { if (document.hidden) dropInput(); audio.hold(document.hidden); });
// a button that was clicked gives the keyboard back, so Space shoots instead of pressing it again
addEventListener('click', e => { if (e.detail) e.target.closest?.('button')?.blur(); });
const ACT = { buy: () => buy(), cash: () => cashOut(), exit: () => overview(), help: () => $('help').classList.toggle('faded'), sound: () => toggleSound() };
function setTip(t) { $('hover').textContent = t; }
function unmark() { if (hovered) { hovered.glow.visible = false; hovered = null; setTip(''); } } // no machine is under the pointer any more
function clearBtn() { if (btnDown) btnDown.down = false; if (btnHover) btnHover.hover = false; btnDown = btnHover = null; }
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (e.repeat && k !== ' ' && k !== 'arrowdown' || e.metaKey || e.ctrlKey || e.altKey) return; // held keys act once; browser shortcuts are left alone
  if (k === 'm') toggleSound();
  if (k === 'n') toast(audio.toggleMusic() ? audio.on ? 'Music on' : 'Music on, but the sound is off (M)' : 'Music off', 'info', 1.6);
  if (k === 'l') toggleLog();
  if (k === 'escape' && !$('logp').hidden) { e.preventDefault(); toggleLog(false); return; } // first the log, then the machine
  if (k === 'arrowleft' || k === 'arrowright' || k === 'q' || k === 'e' || k === '[' || k === ']') { e.preventDefault(); step(k === 'arrowleft' || k === 'q' || k === '[' ? -1 : 1); }
  else if (!active && (k === 'arrowup' || k === 'arrowdown')) { e.preventDefault(); if (!e.repeat) toRow(k === 'arrowup' ? 1 : -1); } // forward, deeper into the hall, or back
  else if (k === 'tab' || k === 'escape') { e.preventDefault(); overview(); }
  else if (mode === 'play') {
    const g = full.get(active).game;
    if (k === ' ' || k === 'arrowdown') { if (!e.repeat) g.startCharge(); e.preventDefault(); }
    else if (k === 'b') buy(); else if (k === 'c') cashOut();
    else if (k === 'h') $('help').classList.toggle('faded');
    else if (k === 'z') toggleClose();
    else if (k === 'a') toast(g.toggleAuto() ? `Auto-shoot at ${Math.round(g.auto * 100)}% pull · A to stop` : 'Auto-shoot off', 'info', 2);
    else if (k === 'x') { show.on = !show.on; save.flag('plain', !show.on); show.dress(MODELS[active.modelId]); toast(show.on ? 'Room effects on' : 'Room effects off (X)', 'info', 1.6); }
    else if (k === 'k') { if (g.trick()) toast('Trick started (debug)', 'info', 1.5); }
    else if (k === 'j') toast(g.force() ? 'Next spin is rigged (debug)' : 'Jackpot forced (debug)', 'info', 1.5);
  } else if (k === ' ' || k === 'arrowdown') { e.preventDefault(); eager = mode === 'fly' && !!active; }
  else if (k === 'enter') pickMachine(hovered ?? last);
});
addEventListener('keyup', e => { if (e.key !== ' ' && e.key !== 'ArrowDown') return; eager = false; if (mode === 'play') full.get(active).game.release(); });
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), poseM = new THREE.Matrix4(); let down = null;
function setMouse(e) { mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera); if (mode === 'play') ray.ray.applyMatrix4(show.inverse(poseM)); } // (the cabinet may have been turned over)
function hitButton(api) { const h = ray.intersectObjects(api.buttons.map(b => b.hit), false); return h.length ? h[0].object.userData.btn : null; }
const machineAt = e => { setMouse(e); return ray.intersectObjects(parlor.hits.filter(h => h.userData.machine.group.visible), false)[0]?.object.userData.machine ?? null; };
renderer.domElement.addEventListener('pointerdown', e => {
  if (e.button || !e.isPrimary) return; // the left button or the first finger
  down = { x: e.clientX, y: e.clientY };
  if (mode !== 'play') return; setMouse(e); const o = full.get(active), b = hitButton(o.api);
  if (b) { btnDown = b; b.down = true; controls.enabled = false; audio.stop?.(); renderer.domElement.setPointerCapture(e.pointerId); }
  else if (ray.intersectObject(o.api.hitbox, false).length) { o.game.startCharge(); dragHandle = {}; controls.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); }
});
renderer.domElement.addEventListener('pointermove', e => {
  if (mode === 'play' && (dragHandle || btnDown)) return;
  if (mode === 'overview') {
    const r = machineAt(e); if (r !== hovered) { if (hovered) hovered.glow.visible = false; hovered = r; if (r) r.glow.visible = true; setTip(r ? `${MODELS[r.modelId].name}  ${r.label} — click to sit down` : ''); renderer.domElement.style.cursor = r ? 'pointer' : 'grab'; }
  } else if (mode === 'play') {
    setMouse(e); const api = full.get(active).api, b = hitButton(api);
    if (b !== btnHover) { if (btnHover) btnHover.hover = false; btnHover = b; if (b) b.hover = true; setTip(b ? b.tip : ''); }
    const h = !b && ray.intersectObject(api.hitbox, false).length; if (h) setTip('Hold to charge · release to shoot'); else if (!b) setTip('');
    renderer.domElement.style.cursor = b || h ? 'pointer' : 'grab';
  }
});
addEventListener('pointerup', e => {
  if (!e.isPrimary) return;
  if (mode === 'play' && btnDown) { const b = btnDown; b.down = false; btnDown = null; controls.enabled = true; setMouse(e); if (hitButton(full.get(active).api) === b) ACT[b.id]?.(); }
  else if (mode === 'play' && dragHandle) { full.get(active).game.release(); dragHandle = null; controls.enabled = true; }
  else if (mode === 'overview' && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < (e.pointerType === 'touch' ? 14 : 5) && e.target === renderer.domElement) pickMachine(machineAt(e)); // (a finger never hovers)
  down = null;
});
$('snd').onclick = () => toggleSound();
function toggleSound() { const on = audio.toggle(); $('snd').textContent = on ? '🔊 ON' : '🔇 OFF'; $('snd').classList.toggle('on', on); if (on) audio.coin(); }
function buy() { if (mode !== 'play') return; if (sitting) sitting.broke = false; track.note('buy', { balls: 250, yen: 1000 }); player.spent += 1000; player.pour(250, 150); audio.coin(); if (player.shots) toast('+250 balls · ¥1,000', 'info', 1.2); else toast('+250 balls · hold Space or ↓, or the handle, to charge · let go to shoot', 'info', 6); }
function cashOut() {
  if (mode !== 'play') return; const n = player.tray + player.pourQ; if (n < 1) return; full.get(active).game.auto = 0;
  track.note('cashout', { balls: n, yen: n * 4 }); player.bank += n * 4; player.tray = 0; player.pourQ = 0; audio.coin(); toast(`Cashed out ${n} balls = ${yen(n * 4)}`, 'win', 3);
}

// ---------------------------------------------------------------- hud (top-left chip + the physical counter and buttons on the machine)
let hudT = 0;
const count = api => api.counter.set(player.tray, player.spent, Math.round(player.bank + (player.tray + player.pourQ) * 4 - player.spent)); // the display on the machine
function updateHud(force) {
  hudT -= 1; if (hudT > 0 && !force) return; hudT = 6;
  if (mode !== 'play') return;
  const o = full.get(active), g = o.game; count(o.api);
  if (sitting && !sitting.broke && player.tray < 1 && g.idle) { sitting.broke = true; stat('game_fail', { ...sitting.facts, shots: sitting.shots }); }
  o.api.button('buy').pulse = player.tray < 1 && player.pourQ < 1; o.api.button('sound').lit = audio.on;
  const st = g.status(); $('stat').textContent = st.stat + (close ? ` · ${player.tray} balls` : '') + (g.auto ? ' · auto-shoot' : ''); $('modeBadge').textContent = st.badge; $('modeBadge').className = st.cls;
}

// ---------------------------------------------------------------- loop
let last_ = performance.now(), time = 0, fxWin = 0;
const HALL_VIEW = { z: 0, ry: 0, y: EYE, half: 250, x: 0 }; // the row the camera looks at: the nearest one that it is in front of and that it faces
function rowInView() {
  const p = parlor.root.worldToLocal(camera.position.clone()), d = camera.getWorldDirection(V3(0, 0, 0)), dz = d.z * Math.cos(parlor.root.rotation.y); let best = 1e9;
  for (const r of parlor.rows) { const off = (p.z - r.z) * r.s; if (off < 0) continue; const c = off + (dz * r.s > 0.15 ? 500 : 0); if (c < best) { best = c; HALL_VIEW.z = r.z; HALL_VIEW.ry = r.ry; } }
  if (active) HALL_VIEW.x = active.pos.x; return HALL_VIEW;
}
// fewer pixels while frames come too slowly (the page's address with ?sharp: never)
function fit(scale) { renderer.setPixelRatio(SHARP * scale); composer.setPixelRatio(SHARP * scale); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); }
const pace = makePace(fit), sharp = location.search.includes('sharp');
function loop(now) { requestAnimationFrame(loop); if (!sharp) pace.frame(now - last_, mode === 'play' && !walk.on ? 'seat' : 'hall', walk.on); frame(now); }
function frame(now, fixed, draw = true) {
  const dt = fixed ?? Math.max(0, Math.min(0.05, (now - last_) / 1000)); if (fixed === undefined) last_ = now; time += dt; audio.frame(); lens.uniforms.uTime.value = time % 10;
  if (ui.toastT > 0 && (ui.toastT -= dt) <= 0) $('toast').classList.remove('show'); // keeps its size and place while it fades
  if (ui.capT > 0 && (ui.capT -= dt) <= 0) $('caption').className = '';
  // the way to a machine starts in the dark of the one that is left: first the hall lights up, then the world gets its new centre
  if (mode === 'fly' && stage.dark <= 0) { if (active && parlor.base !== active) centre(active); else if (!active && parlor.base.ry !== last.ry) centre(last); }
  if (walk.on) { const there = walk.step(dt); aim(); if (there && mode === 'fly') arrive(); if (!walk.on) takeOver(); }
  else { controls.update(); if (mode === 'overview') keepIn(); }
  // the player's games: the one they play or walk to, and the last balls of the one they left
  if (leaving && (away += dt) > 2.5 && mode !== 'fly') settle();
  const mine = [active, leaving].filter(Boolean), fx = active && full.get(active).api.fx; for (const r of mine) { const o = full.get(r); play(o.game, dt); o.api.display?.draw?.(); } if (!mine.length) player.update(dt);
  if (active) { const old = MODELS[active.modelId].era === 'antique', g = full.get(active).game; audio.cue(g.song && g.big ? null : /* (the player plays the tune) */ fx.win || fx.fever ? (old ? 'fever_classic' : 'fever') : fx.reach && !old ? 'reach' : active.modelId); } // its theme, a tension bed on a reach, the fever track through a bonus and fever mode
  else audio.cue('parlor');
  const alone = active && parlor.base === active && stage.dark >= 1 ? active : null; if (alone && leaving) settle();
  for (const v of views) if (v.rec) { if (alone && v.rec !== alone) { takeAway(v); continue; } const o = full.get(v.rec); if (mode !== 'play') count(o.api); v.update(dt, o.game.sim, player, o.api, v.rec === active ? n => audio.land(n) : null); }
  if (mode === 'play') updateHud();
  // a future machine moves its cabinet and the room: see show/show.js
  show.update(dt, { alone, game: alone && full.get(alone).game, time }); for (const r of parlor.machines) if (r === parlor.base || r.posed) { r.posed = r === parlor.base; r.group.matrixAutoUpdate = false; if (r.posed) show.pose(r.at, r.group.matrix); else r.group.matrix.copy(r.at); r.group.matrixWorldNeedsUpdate = true; for (const v of views) if (v.rec === r) { v.root.matrixAutoUpdate = false; v.root.matrix.copy(r.group.matrix); v.root.matrixWorldNeedsUpdate = true; } }
  parlor.update(dt, camera, alone, mine);
  // the light answers the machine: slow breathing normally, quick warm pulses on a reach, full show on a win
  fxWin += ((fx?.win ? 1 : fx?.reach ? 0.5 : 0) - fxWin) * Math.min(1, dt * 4);
  stage.update(dt, { seated: mode === 'play' || !!active && parlor.base === active && walk.left < 0.3, hall: parlor.root, view: rowInView(), time, win: fxWin, still: stage.dark <= 0 && !parlor.moved, room: alone && show.power > 0 ? show.room : null, wide: show.wide * show.power, plinth: show.plinth }); // the lit hall is lit from afar: its shadows are drawn once, and again when other machines come into sight
  for (const v of views) v.play.castShadow = stage.dark > 0; // (so a rolling ball would leave its shadow behind)
  if (draw) { show.quake(camera, time); composer.render(); show.still(camera); }
}
addEventListener('resize', () => {
  fit(sharp ? 1 : pace.scale); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (mode === 'play' || mode === 'fly' && active) { standUp(); headForSeat(); if (mode === 'play') takeOver(); }
});
// start in front of the first island. Everything is shown once behind the loading screen, so that nothing is prepared later, in the middle of a walk
{
  const p = V3(-40, EYE + 57, 320), look = V3(0, EYE - 6, 12); centre(parlor.machines[0]); walk.start(facing(p, look)); view = { look }; takeOver(); body('overview'); renderer.domElement.style.cursor = 'grab';
  await tell('LIGHTS ON', 0.95); // shaders depend on what is drawn into, so they are made for the target of the first pass
  const rooms = show.prepare(ORDER.map(id => MODELS[id])); scene.add(rooms); rowInView(); stage.update(0, { seated: false, hall: parlor.root, view: HALL_VIEW, time: 0 }); renderer.setRenderTarget(ao.beautyRenderTarget); const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await ready; rooms.removeFromParent(); performance.mark('compiled');
  for (const far of [true, false]) { parlor.warm(far); composer.render(); } show.warm(() => composer.render()); renderer.getContext().finish(); performance.mark('drawn once');
}
requestAnimationFrame(loop);
// ---------------------------------------------------------------- play-test log panel
const pct = (n, d) => d ? Math.round(n / d * 100) + '%' : '–', esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); // names come from packs: they are shown, never run
function renderLog() {
  const S = track.summary(), ids = Object.keys(S); let h = `<div class="lh"><b>Play-test log</b> <span>${track.balls.length} balls · ${track.notes.length} notes</span><span class="sp"></span><button data-a="json">JSON</button><button data-a="csv">CSV</button><button data-a="clear">Clear</button><button data-a="close">✕</button></div>`;
  if (!ids.length) h += '<p>No finished balls yet. Shoot some and reopen this panel (L).</p>';
  for (const id of ids) {
    const m = S[id], ends = Object.entries(m.ends).sort((a, b) => b[1] - a[1]), st = Object.entries(m.stuck).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const back = [m.fellBack && `${m.fellBack} fell back`, m.refunds && `${m.refunds} still on the board when you left`].filter(Boolean).join(', '); h += `<h3>${esc(MODELS[id]?.name || id)}</h3><p>${m.shots} balls played${back ? ` (+${back}: refunded)` : ''}`;
    if (!m.shots) { h += '</p>'; continue; }
    h += ` · payback <b>${pct(m.pay + m.bonus, m.shots)}</b> = ${pct(m.pay, m.shots)} from pockets + ${pct(m.bonus, m.shots)} from jackpots · avg life ${(m.life / m.shots).toFixed(1)} s · avg ${(m.pins / m.shots).toFixed(0)} nail hits</p>`;
    h += '<p>Ended: ' + ends.map(([k, n]) => `${esc(k)} ${pct(n, m.shots)}`).join(' · ') + '</p>';
    const tc = Object.entries(m.touched); if (tc.length) h += '<p>Passed through: ' + tc.map(([k, n]) => `${esc(k)} ${pct(n, m.shots)}`).join(' · ') + '</p>';
    h += '<table><tr><th>Pull</th><th>Balls</th><th>Fell back</th><th>Start</th><th>Payback</th></tr>' + Object.keys(m.power).sort().map(k => { const p = m.power[k]; return `<tr><td>${+k * 10}–${+k * 10 + 10}%</td><td>${+p.n}</td><td>${pct(p.ret, p.n + p.ret)}</td><td>${pct(p.start, p.n)}</td><td>${pct(p.pay + p.bonus, p.n)}</td></tr>`; }).join('') + '</table>';
    h += `<p>Stuck over 1 s: ${m.stuckBalls} balls${st.length ? ' · spots (x, y): ' + st.map(([k, n]) => `(${esc(k)}) ×${n}`).join(' ') : ''}</p>`;
  }
  $('logp').innerHTML = h;
}
function saveFile(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function toggleLog(on) { const p = $('logp'); const show = on ?? p.hidden; p.hidden = !show; if (show) renderLog(); }
$('logbtn').onclick = () => toggleLog();
$('logp').onclick = e => { const a = e.target.dataset?.a; if (!a) return; const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  if (a === 'json') saveFile(`pachinko-playtest-${stamp}.json`, JSON.stringify(track.data(), null, 1), 'application/json');
  else if (a === 'csv') saveFile(`pachinko-playtest-${stamp}.csv`, track.csv(), 'text/csv');
  else if (a === 'clear') { if (confirm('Clear the whole play-test log?')) { track.clear(); renderLog(); } }
  else if (a === 'close') toggleLog(false); };
// ---------------------------------------------------------------- installing a pack (drop a .zip on the page)
// Every machine joins the hall (or replaces the one with the same id) and the camera goes to the last one. The others keep their
// games: a jackpot under way on one machine survives another being installed.
async function installPack(...files) {
  const got = []; for (const f of files) try { got.push(await loadPack(await f.arrayBuffer())); } catch (e) { toast(`${f.name ? f.name + ': ' : ''}pack refused: ${e.message}`, 'info', 6); console.error(e); }
  if (!got.length) return null; for (const m of got) dropped.add(m.id); while (mode === 'fly') await new Promise(r => setTimeout(r, 60)); // let a walk finish first
  if (mode === 'play') leave(); settle(); for (const v of views) { v.rec = null; v.root.removeFromParent(); }
  const games = [...full].filter(([rec]) => !got.some(m => m.id === rec.modelId)).map(([rec, o]) => [rec.modelId, o.game]); full.clear(); scene.remove(parlor.root); parlor.dispose(); hovered = active = last = null;
  for (const m of got) { const k = kinds.get(m.id); if (k) { show.drop(m.id); disposeMachine(k.api); k.env.dispose(); } register(m); kinds.set(m.id, buildKind(m)); }
  for (const k of kinds.values()) k.game = null; const eye = parlor.root.worldToLocal(camera.position.clone()), to = parlor.root.worldToLocal(controls.target.clone()); parlor = buildParlor(kinds, id => save.of(id)); scene.add(parlor.root);
  mode = 'overview'; body('overview'); centre(parlor.machines[0]); walk.start(facing(eye, to)); view = { look: to }; takeOver(); stage.dark = 0;
  for (const [id, game] of games) { const rec = parlor.machines.find(r => r.modelId === id && !full.has(r)); if (rec) full.set(rec, { game, get api() { return kinds.get(id).api; } }); }
  toast(`Installed ${got.map(m => m.name).join(', ')}`, 'info', 3); const newest = got.at(-1); pickMachine(parlor.machines.find(r => r.modelId === newest.id)); return newest;
}
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
addEventListener('dragleave', () => document.body.classList.remove('drop'));
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); const f = [...(e.dataTransfer?.files || [])].filter(f => /\.zip$/i.test(f.name)); if (f.length) installPack(...f); else toast('Drop a machine pack (.zip)', 'info', 3); });
if (packErrors.length) toast(`${packErrors.length} machine pack(s) failed to load — see the console`, 'info', 6);
window.__p = { relief, composer, MODELS, ORDER, installPack, packErrors, ao, track, audio, advance(sec, draw = true) { for (let t = 0; t < sec; t += 1 / 60) frame(0, 1 / 60, draw); }, get mode() { return mode; }, pickMachine, get parlor() { return parlor; }, player, full, get game() { return active && full.get(active)?.game; }, get api() { return active && full.get(active)?.api; }, overview, camera, controls, step, buy, cashOut, enterPlay, renderer, scene, stage, walk, rowInView, pace, fit, kinds, show, THREE };
loading.remove();
