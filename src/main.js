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
import { boardCanvas, mkCanvas, tex } from './art.js';
import { buildMachine, makeBalls, BOTTOM, FZ } from './machine.js';
import { buildParlor, PLAY_POSE } from './parlor.js';
import { Game, Player } from './game.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping; // AgX was tried: it greys out the neon and lacquer
 renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
THREE.Texture.DEFAULT_ANISOTROPY = Math.min(16, renderer.capabilities.getMaxAnisotropy());
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 1, 4000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.08;

// ---------------------------------------------------------------- post: MSAA HDR target → restrained bloom → tone map → lens finish
const size = new THREE.Vector2(); renderer.getDrawingBufferSize(size);
const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
// scene render + screen-space ambient occlusion (n8ao). Its beauty target is given the same 4x MSAA.
const ao = new N8AOPass(scene, camera, size.x, size.y); ao.beautyRenderTarget.samples = 4;
ao.autoDetectTransparency = false; // skips n8ao's extra transparency render (~3 ms); glass and glows just show the AO of what is behind them
Object.assign(ao.configuration, { aoSamples: 16, denoiseSamples: 8, denoiseRadius: 8, distanceFalloff: 1, halfRes: true, gammaCorrection: false, transparencyAware: false });
const AO = { play: [2.4, 2.6], hall: [16, 2.2] }; // [radius in cm, intensity]
const setAO = k => { ao.configuration.aoRadius = AO[k][0]; ao.configuration.intensity = AO[k][1]; }; setAO('hall');
composer.addPass(ao);
// Depth of field (three's BokehPass) was tried and removed: it softened the fascia counter and button text,
// which sit in front of the focal plane.
const BLOOM = { play: [0.09, 0.3, 1.25], old: [0.04, 0.3, 1.3], hall: [0.08, 0.3, 1.1] };
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), ...BLOOM.hall); composer.addPass(bloom);
const setBloom = k => { [bloom.strength, bloom.radius, bloom.threshold] = BLOOM[k]; };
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
function makeEnv(kind) {
  const e = new THREE.Scene(), old = kind === 'old';
  const dc = mkCanvas(8, 256), dg = dc.getContext('2d'), gr = dg.createLinearGradient(0, 0, 0, 256);
  (old ? [[0, '#3a2414'], [0.45, '#22140b'], [0.55, '#140c07'], [1, '#0a0604']] : [[0, '#10101c'], [0.45, '#0b0a16'], [0.55, '#06050c'], [1, '#020203']]).forEach(([p, c]) => gr.addColorStop(p, c)); dg.fillStyle = gr; dg.fillRect(0, 0, 8, 256);
  e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: tex(dc), side: THREE.BackSide })));
  const put = (m, x, y, z, rx, ry) => { m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); e.add(m); };
  if (old) {
    put(softbox(26, 16, 0xffe2b8, 7), 4, 22, 14, Math.PI / 2, 0);                    // warm overhead
    put(softbox(14, 22, 0xfff1dc, 4), -30, 6, 16, 0, Math.PI / 2.4);                // window light, left
    put(softbox(10, 18, 0xffb06a, 2.2), 30, 4, 10, 0, -Math.PI / 2.4);              // tungsten fill, right
    put(softbox(40, 6, 0x6a4a30, 1.5), 0, -6, 30, 0, Math.PI);                      // floor bounce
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
  }
  const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(e, 0.012).texture; pm.dispose(); return t;
}
const envs = { modern: makeEnv('new'), antique: makeEnv('old') };
scene.environment = envs.modern;
const bgTex = (top, mid, bot) => { const c = mkCanvas(16, 512), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 16, 512); return tex(c); };
const BG = { hall: new THREE.Color(0x07060d), modern: bgTex('#020206', '#0b0a18', '#030306'), antique: bgTex('#070402', '#1d130b', '#060403') };
scene.background = BG.hall;

// ---------------------------------------------------------------- state
const player = new Player(); player.bank = 0;
// Machines are packs: packs/index.json lists one zip per machine (machine.json + art). Each is fetched, unzipped,
// checked and registered before the hall is built. A pack that fails to load is skipped and reported.
const packErrors = [];
{
  const index = await (await fetch('./packs/index.json', { cache: 'no-cache' })).json();
  const loaded = await Promise.all(index.machines.map(async e => { try { return await loadPack(await (await fetch('./packs/' + e.file, { cache: 'no-cache' })).arrayBuffer()); } catch (err) { packErrors.push(`${e.file}: ${err.message}`); console.error('pack failed', e.file, err); return null; } }));
  for (const m of loaded) if (m) register(m); // registered in index order = the order of the hall
}
const boardCanvases = {}; for (const id of ORDER) boardCanvases[id] = boardCanvas(MODELS[id], MODELS[id].layout());
let parlor = buildParlor(boardCanvases); scene.add(parlor.root);
const { mesh: ballMesh, shadow: shadowMesh } = makeBalls(); ballMesh.visible = shadowMesh.visible = false; scene.add(ballMesh, shadowMesh);
const playRoot = new THREE.Group(); scene.add(playRoot);
// studio rig for the seated view: shadow-casting key, cool/warm rims, low front fill
const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-38, 78, 120); key.target.position.set(0, -12, 0); key.castShadow = true;
Object.assign(key.shadow.camera, { left: -34, right: 34, top: 56, bottom: -52, near: 20, far: 260 }); key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 2.5;
const playLights = [new THREE.PointLight(0xff5acd, 500, 220, 2), new THREE.PointLight(0x4de3ff, 500, 220, 2), new THREE.PointLight(0xffffff, 700, 260, 2)];
playLights[0].position.set(-60, 10, 50); playLights[1].position.set(60, -5, 50); playLights[2].position.set(10, -30, 90);
const rig = [key, key.target, ...playLights]; rig.forEach(l => { l.visible = false; scene.add(l); });
// backdrop: dark studio sweep with far, defocused parlor lights and a glossy plinth
const backdrop = new THREE.Group(); scene.add(backdrop); backdrop.visible = false;
const bokehTex = (() => { const c = mkCanvas(96, 96), g = c.getContext('2d'), gr = g.createRadialGradient(48, 48, 0, 48, 48, 46); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(0.55, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); return tex(c); })();
const bokeh = []; { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 54; i++) { const row = i % 3, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bokehTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.1 })); const k = 5 + r() * 9 + row * 3; sp.scale.set(k, k, 1); sp.position.set((r() - 0.5) * 520, [62, 18, -14][row] + (r() - 0.5) * 16, -150 - row * 50 - r() * 40); sp.userData.o = 0.02 + r() * 0.05; backdrop.add(sp); bokeh.push(sp); } }
const plinth = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.22, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 0.5, transparent: true, alphaMap: (() => { const c = mkCanvas(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return tex(c, false); })() }));
plinth.rotation.x = -Math.PI / 2; plinth.position.set(0, BOTTOM - 0.2, 0); backdrop.add(plinth);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), new THREE.MeshBasicMaterial({ map: (() => { const c = mkCanvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 18, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c); })(), transparent: true, depthWrite: false })); contact.rotation.x = -Math.PI / 2; contact.position.set(0, BOTTOM - 0.1, 4); backdrop.add(contact);

let mode = 'overview', active = null, hovered = null, fly = null;
const full = new Map(); // machine record -> {api, game}

const ui = { toastT: 0 };
function toast(msg, kind = 'info', t = 2.4) { const el = $('toast'); el.textContent = msg; el.className = 'show ' + kind; ui.toastT = t; }
// a line of the machine's story (machines without a screen speak through this caption)
function caption(msg, t = 2.6) { const el = $('caption'); el.textContent = msg; el.className = 'show'; ui.capT = t; }
const KIND = { lcd: 'LCD fever machine', drum: 'drum-reel fever machine', mech: 'Showa-era mechanical', clock: 'roulette clock mechanical', collect: 'card-collecting tulip machine', bowl: 'cruun bowl mechanical' };
function yen(n) { return '¥' + Math.round(n).toLocaleString(); }
function ensureFull(rec) {
  if (full.has(rec)) return full.get(rec);
  const model = MODELS[rec.modelId], layout = model.layout(); const api = buildMachine(model, layout);
  const game = new Game(model, api, player, { toast, caption, award: (n) => { if (n >= 10) toast('+' + n + ' balls', 'info', 1); }, stats: () => {} });
  const o = { api, game }; full.set(rec, o); return o;
}

// ---------------------------------------------------------------- mode changes
function worldPose(rec) { rec.group.updateMatrixWorld(true); return { pos: rec.group.localToWorld(PLAY_POSE.pos.clone()), look: rec.group.localToWorld(PLAY_POSE.look.clone()) }; }
// keep the whole machine (marquee to fascia) in frame at any aspect ratio
function seatDistance() { const t = Math.tan(camera.fov * Math.PI / 360), h = 47.5 / t, w = 28.5 / (t * camera.aspect); return Math.max(h, w) + FZ; }
function seat() { const d = seatDistance(); controls.target.copy(PLAY_POSE.look); camera.position.set(PLAY_POSE.pos.x, PLAY_POSE.pos.y, d); controls.minDistance = 38; controls.maxDistance = d * 1.5; controls.update(); }
function enterPlay(rec) {
  const o = ensureFull(rec); mode = 'play'; active = rec; const model = MODELS[rec.modelId]; track.ctx.machine = rec.label; track.note('sit', { model: model.id });
  parlor.root.visible = false; playRoot.add(o.api.group); backdrop.visible = true; ballMesh.visible = shadowMesh.visible = true;
  const old = model.era === 'antique'; scene.environment = envs[model.era]; scene.background = BG[model.era]; scene.environmentIntensity = old ? 0.85 : 1.0;
  renderer.toneMappingExposure = 1.0;
  key.color.set(old ? 0xffe6c4 : 0xffffff); key.intensity = old ? 2.6 : 2.3;
  playLights[0].color.set(old ? 0xffc890 : model.pal.a); playLights[1].color.set(old ? 0xfff0d8 : model.pal.b); playLights[2].color.set(old ? 0xffd9b0 : 0xdfe6ff); rig.forEach(l => l.visible = true);
  bokeh.forEach((s, i) => s.material.color.set(old ? ['#ffcf8a', '#ffe9c0', '#ff9a4a'][i % 3] : [model.pal.led[i % 3], '#ffffff', model.pal.led[(i + 1) % 3]][i % 3]));
  controls.enablePan = false; controls.minAzimuthAngle = -0.75; controls.maxAzimuthAngle = 0.75; controls.minPolarAngle = 0.9; controls.maxPolarAngle = 2.0; seat();
  setBloom(old ? 'old' : 'play'); setAO('play');
  document.body.classList.remove('overview'); document.body.classList.add('play'); $('mname').textContent = model.name + '  ' + rec.label; $('mmaker').textContent = model.maker + ' · ' + (KIND[model.rules.kind] || '') + (model.author ? ' · machine by ' + model.author : '');
  $('story').textContent = model.story.premise || ''; $('rules').textContent = model.story.howto || '';
  audio.warm(model.id, ...(old ? ['fever_classic'] : ['reach', 'fever']));
  flashCut(); updateHud(true);
  $('tl').classList.remove('faded'); clearTimeout(window.__tlT); window.__tlT = setTimeout(() => $('tl').classList.add('faded'), model.story.premise ? 9000 : 4200); $('help').classList.add('faded');
  if (player.tray < 1 && player.pourQ < 1) toast('Press the green BUY button (or B) to load ¥1,000 of balls', 'info', 4);
}
function leavePlay() {
  const o = full.get(active); o.game.charging = false; clearBtn(); setTip('');
  player.pour(o.game.sim.n, 400); o.game.clearBalls(); o.game.setAttacker(false);
  playRoot.remove(o.api.group); parlor.root.visible = true; backdrop.visible = false; rig.forEach(l => l.visible = false); ballMesh.visible = shadowMesh.visible = false; ballMesh.count = shadowMesh.count = 0;
  scene.environment = envs.modern; scene.environmentIntensity = 1; scene.background = BG.hall; renderer.toneMappingExposure = 1.0;
  const wp = worldPose(active);
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0; controls.maxPolarAngle = 1.75; controls.enablePan = true; controls.minDistance = 30; controls.maxDistance = 900;
  camera.position.copy(wp.pos); controls.target.copy(wp.look); controls.update();
  setBloom('hall'); setAO('hall'); mode = 'overview'; document.body.classList.remove('play'); document.body.classList.add('overview');
}
function flyTo(pos, look, dur, done, arc = 0) {
  controls.enabled = false; mode = 'fly';
  fly = { t: 0, dur, p0: camera.position.clone(), l0: controls.target.clone(), p1: pos, l1: look, done, arc };
}
function pickMachine(rec, dur = 1.8) {
  if (mode === 'fly') return;
  if (mode === 'play') { if (rec === active) return; leavePlay(); }
  const wp = worldPose(rec); wp.pos = rec.group.localToWorld(new THREE.Vector3(0, PLAY_POSE.pos.y, seatDistance())); document.body.classList.add('flying');
  flyTo(wp.pos, wp.look, Math.min(2.6, dur + camera.position.distanceTo(wp.pos) / 700), () => { document.body.classList.remove('flying'); controls.enabled = true; enterPlay(rec); }, Math.min(70, camera.position.distanceTo(wp.pos) * 0.12));
}
function overview() {
  if (mode === 'play') leavePlay();
  document.body.classList.remove('flying');
  flyTo(new THREE.Vector3(-40, 170, 330), new THREE.Vector3(0, 112, 0), 1.6, () => { controls.enabled = true; mode = 'overview'; });
}
const idx = r => parlor.machines.indexOf(r);
function step(dir) { const n = parlor.machines.length; pickMachine(parlor.machines[(idx(active) + dir + n) % n], 1.1); }

// ---------------------------------------------------------------- input
let dragHandle = null, btnDown = null, btnHover = null;
const ACT = { buy: () => buy(), cash: () => cashOut(), exit: () => overview(), help: () => $('help').classList.toggle('faded'), sound: () => toggleSound() };
function setTip(t) { $('hover').textContent = t; }
function clearBtn() { if (btnDown) btnDown.down = false; if (btnHover) btnHover.hover = false; btnDown = btnHover = null; }
addEventListener('keydown', e => {
  if (e.repeat && ['b', 'c', 'm', 'q', 'e', 'tab', 'j', 'escape'].includes(e.key.toLowerCase())) return;
  const k = e.key.toLowerCase();
  if (k === 'm') toggleSound();
  if (k === 'n' && !e.repeat) toast(audio.toggleMusic() ? 'Music on' : 'Music off', 'info', 1.2);
  if (mode === 'play') {
    const g = full.get(active).game;
    if (k === ' ' || k === 'arrowdown') { g.startCharge(); e.preventDefault(); }
    else if (k === 'b') buy(); else if (k === 'c') cashOut();
    else if (k === 'q' || k === '[') step(-1); else if (k === 'e' || k === ']') step(1);
    else if (k === 'tab' || k === 'escape') { e.preventDefault(); overview(); }
    else if (k === 'h') $('help').classList.toggle('faded');
    else if (k === 'l') toggleLog();
    else if (k === 'j') { g.forceHit = true; toast('Next spin is rigged (debug)', 'info', 1.5); }
    else if (k === 'arrowleft') { e.preventDefault(); step(-1); } else if (k === 'arrowright') { e.preventDefault(); step(1); }
  } else if (mode === 'overview') {
    if (k === 'enter' && hovered) pickMachine(hovered);
  }
});
addEventListener('keyup', e => { if ((e.key === ' ' || e.key === 'ArrowDown') && mode === 'play') full.get(active).game.release(); });
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
function setMouse(e) { mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera); }
function hitButton(api) { const h = ray.intersectObjects(api.buttons.map(b => b.hit), false); return h.length ? h[0].object.userData.btn : null; }
renderer.domElement.addEventListener('pointerdown', e => {
  down = { x: e.clientX, y: e.clientY };
  if (mode !== 'play') return; setMouse(e); const o = full.get(active), b = hitButton(o.api);
  if (b) { btnDown = b; b.down = true; controls.enabled = false; audio.stop?.(); renderer.domElement.setPointerCapture(e.pointerId); }
  else if (ray.intersectObject(o.api.hitbox, false).length) { o.game.startCharge(); dragHandle = {}; controls.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); }
});
renderer.domElement.addEventListener('pointermove', e => {
  if (mode === 'play' && (dragHandle || btnDown)) return;
  if (mode === 'overview') {
    setMouse(e); const hit = ray.intersectObjects(parlor.root.children, true).find(h => h.object.userData.machine);
    const r = hit ? hit.object.userData.machine : null; if (r !== hovered) { if (hovered) hovered.glow.visible = false; hovered = r; if (r) r.glow.visible = true; setTip(r ? `${MODELS[r.modelId].name}  ${r.label} — click to sit down` : ''); renderer.domElement.style.cursor = r ? 'pointer' : 'grab'; }
  } else if (mode === 'play') {
    setMouse(e); const api = full.get(active).api, b = hitButton(api);
    if (b !== btnHover) { if (btnHover) btnHover.hover = false; btnHover = b; if (b) b.hover = true; setTip(b ? b.tip : ''); }
    const h = !b && ray.intersectObject(api.hitbox, false).length; if (h) setTip('Hold to charge · release to shoot'); else if (!b) setTip('');
    renderer.domElement.style.cursor = b || h ? 'pointer' : 'grab';
  }
});
addEventListener('pointerup', e => {
  if (mode === 'play' && btnDown) { const b = btnDown; b.down = false; btnDown = null; controls.enabled = true; setMouse(e); if (hitButton(full.get(active).api) === b) ACT[b.id]?.(); }
  else if (mode === 'play' && dragHandle) { full.get(active).game.release(); dragHandle = null; controls.enabled = true; }
  else if (mode === 'overview' && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5 && e.target === renderer.domElement && hovered) pickMachine(hovered);
  down = null;
});
$('snd').onclick = () => toggleSound();
function toggleSound() { const on = audio.toggle(); $('snd').textContent = on ? '🔊 ON' : '🔇 OFF'; $('snd').classList.toggle('on', on); if (on) audio.coin(); }
function buy() { if (mode !== 'play') return; track.note('buy', { balls: 250, yen: 1000 }); player.spent += 1000; player.pour(250, 150); audio.rattle(40, 1.7); audio.coin(); toast('+250 balls · ¥1,000', 'info', 1.2); }
function cashOut() {
  if (mode !== 'play') return; const n = player.tray + player.pourQ; if (n < 1) return;
  track.note('cashout', { balls: n, yen: n * 4 }); player.bank += n * 4; player.tray = 0; player.pourQ = 0; audio.coin(); toast(`Cashed out ${n} balls = ${yen(n * 4)}`, 'win', 3);
}
function flashCut() { const f = $('cut'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 160); }

// ---------------------------------------------------------------- hud (top-left chip + the physical counter and buttons on the machine)
let hudT = 0;
function updateHud(force) {
  hudT -= 1; if (hudT > 0 && !force) return; hudT = 6;
  if (mode !== 'play') return;
  const o = full.get(active), g = o.game, R = g.R, net = player.bank + (player.tray + player.pourQ) * 4 - player.spent;
  o.api.counter.set(player.tray, player.spent, Math.round(net));
  o.api.button('buy').pulse = player.tray < 1 && player.pourQ < 1; o.api.button('sound').lit = audio.on;
  $('stat').textContent = `Spins since hit ${g.sinceHit} · total ${g.spins} · hits ${g.hits}`;
  const m = g.mode === 'kakuhen' ? `FEVER MODE · ${g.stLeft} left` : g.supportLeft > 0 ? `TIME SAVING · ${g.supportLeft} left` : 'NORMAL';
  $('modeBadge').textContent = g.big ? `BONUS · ROUND ${g.big.round}/${R.rounds}` : m; $('modeBadge').className = g.big ? 'big' : g.mode;
}

// ---------------------------------------------------------------- loop
const mtx = new THREE.Matrix4(), q0 = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(), sc1 = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3(), ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
let last = performance.now(), time = 0, fxWin = 0;
function loop(now) { requestAnimationFrame(loop); frame(now); }
function frame(now, fixed) {
  const dt = fixed ?? Math.max(0, Math.min(0.05, (now - last) / 1000)); if (fixed === undefined) last = now; time += dt; audio.frame(); lens.uniforms.uTime.value = time % 10;
  if (ui.toastT > 0 && (ui.toastT -= dt) <= 0) $('toast').className = '';
  if (ui.capT > 0 && (ui.capT -= dt) <= 0) $('caption').className = '';
  if (fly) {
    fly.t += dt / fly.dur; const k = ease(Math.min(1, fly.t));
    camera.position.lerpVectors(fly.p0, fly.p1, k); camera.position.y += Math.sin(Math.PI * k) * fly.arc;
    controls.target.lerpVectors(fly.l0, fly.l1, k); camera.lookAt(controls.target);
    if (fly.t >= 1) { const d = fly.done; fly = null; d && d(); }
  }
  if (mode === 'play') {
    const o = full.get(active), g = o.game, fx = o.api.fx, disp = o.api.display;
    fx.win = g.big ? 1 : 0; fx.fever = g.mode === 'kakuhen' ? 1 : 0; fx.reach = g.reachLevel();
    const old = MODELS[active.modelId].era === 'antique'; // music follows the machine: its theme, a tension bed on a reach, the fever track through a bonus and fever mode
    audio.cue(fx.win || fx.fever ? (old ? 'fever_classic' : 'fever') : fx.reach && !old ? 'reach' : active.modelId);
    g.update(dt); disp?.track?.(g.sim, disp.decor); o.api.update(dt, g.sim, g.charging ? g.charge : g.power, g.charging); disp?.draw?.();
    const s = g.sim, n = s.n, slots = o.api.slots, pile = Math.min(player.tray, slots.length), kr = 1 / 0.55;
    for (let i = 0; i < n; i++) { // rolling: orientation follows travel so the micro-scratches and highlights turn
      qb.setFromEuler(eu.set(-s.y[i] * kr, s.x[i] * kr, s.rot[i])); mtx.compose(pv.set(s.x[i], s.y[i], 0.62), qb, sc1); ballMesh.setMatrixAt(i, mtx);
      mtx.compose(pv.set(s.x[i] + 0.12, s.y[i] - 0.16, 0.04), q0, sc1); shadowMesh.setMatrixAt(i, mtx);
    }
    for (let i = 0; i < pile; i++) { const p = slots[i]; qb.setFromEuler(eu.set(i * 1.7, i * 2.3, i)); mtx.compose(pv.set(p[0], p[1], p[2]), qb, sc1); ballMesh.setMatrixAt(n + i, mtx); }
    ballMesh.count = n + pile; shadowMesh.count = n; ballMesh.instanceMatrix.needsUpdate = shadowMesh.instanceMatrix.needsUpdate = true;
    // room light answers the machine: slow breathing normally, quick warm pulses on reach, full show on a win
    fxWin += ((fx.win ? 1 : fx.reach ? 0.5 : 0) - fxWin) * Math.min(1, dt * 4);
    playLights[0].intensity = 420 + 120 * Math.sin(time * 1.3) + fxWin * 600 * (0.5 + 0.5 * Math.sin(time * 9));
    playLights[1].intensity = 420 + 120 * Math.cos(time * 1.1) + fxWin * 600 * (0.5 + 0.5 * Math.cos(time * 9));
    bokeh.forEach((b, i) => { b.material.opacity = b.userData.o * (0.6 + 0.4 * Math.sin(time * (0.5 + i % 5 * 0.17) + i)); });
    updateHud();
  } else {
    audio.cue('parlor');
    for (const r of parlor.machines) r.front.material.emissiveIntensity = MODELS[r.modelId].era === 'modern' ? 0.42 + 0.1 * Math.sin(time * 2 + r.id) : 0.16;
  }
  controls.update(); composer.render();
}
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (mode === 'play') seat();
});
// start in the parlor
camera.position.set(-40, 175, 300); controls.target.set(0, 112, 0); controls.maxPolarAngle = 1.75; controls.minDistance = 30; controls.maxDistance = 900; controls.update();
document.body.classList.add('overview'); renderer.domElement.style.cursor = 'grab';
requestAnimationFrame(loop);
// ---------------------------------------------------------------- play-test log panel
const pct = (n, d) => d ? Math.round(n / d * 100) + '%' : '–';
function renderLog() {
  const S = track.summary(), ids = Object.keys(S); let h = `<div class="lh"><b>Play-test log</b> <span>${track.balls.length} balls · ${track.notes.length} notes</span><span class="sp"></span><button data-a="json">JSON</button><button data-a="csv">CSV</button><button data-a="clear">Clear</button><button data-a="close">✕</button></div>`;
  if (!ids.length) h += '<p>No finished balls yet. Shoot some and reopen this panel (L).</p>';
  for (const id of ids) {
    const m = S[id], ends = Object.entries(m.ends).sort((a, b) => b[1] - a[1]), st = Object.entries(m.stuck).sort((a, b) => b[1] - a[1]).slice(0, 6);
    h += `<h3>${MODELS[id]?.name || id}</h3><p>${m.shots} balls played${m.fellBack ? ` (+${m.fellBack} fell back and were refunded)` : ''} · payback <b>${pct(m.pay, m.shots)}</b> before jackpots · avg life ${(m.life / m.shots).toFixed(1)} s · avg ${(m.pins / m.shots).toFixed(0)} nail hits</p>`;
    h += '<p>Ended: ' + ends.map(([k, n]) => `${k} ${pct(n, m.shots)}`).join(' · ') + '</p>';
    const tc = Object.entries(m.touched); if (tc.length) h += '<p>Passed through: ' + tc.map(([k, n]) => `${k} ${pct(n, m.shots)}`).join(' · ') + '</p>';
    h += '<table><tr><th>Pull</th><th>Balls</th><th>Fell back</th><th>Start</th><th>Payback</th></tr>' + Object.keys(m.power).sort().map(k => { const p = m.power[k]; return `<tr><td>${k * 10}–${k * 10 + 10}%</td><td>${p.n}</td><td>${pct(p.ret, p.n + p.ret)}</td><td>${pct(p.start, p.n)}</td><td>${pct(p.pay, p.n)}</td></tr>`; }).join('') + '</table>';
    h += `<p>Stuck over 1 s: ${m.stuckBalls} balls${st.length ? ' · spots (x, y): ' + st.map(([k, n]) => `(${k}) ×${n}`).join(' ') : ''}</p>`;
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
// The machine joins the hall (or replaces the one with the same id) and the camera goes to it.
async function installPack(file) {
  if (mode === 'fly') return null;
  let model; try { model = await loadPack(await file.arrayBuffer()); } catch (e) { toast('Pack refused: ' + e.message, 'info', 6); console.error(e); return null; }
  if (mode === 'play') leavePlay();
  register(model); boardCanvases[model.id] = boardCanvas(model, model.layout());
  scene.remove(parlor.root); full.clear(); // machine records belong to the old hall
  parlor = buildParlor(boardCanvases); scene.add(parlor.root); hovered = null;
  toast(`Installed ${model.name}`, 'info', 3); const rec = parlor.machines.find(r => r.modelId === model.id); if (rec) pickMachine(rec);
  return model;
}
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
addEventListener('dragleave', () => document.body.classList.remove('drop'));
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); const f = [...(e.dataTransfer?.files || [])].find(f => /\.zip$/i.test(f.name)); if (f) installPack(f); else toast('Drop a machine pack (.zip)', 'info', 3); });
if (packErrors.length) toast(`${packErrors.length} machine pack(s) failed to load — see the console`, 'info', 6);
window.__p = { MODELS, ORDER, installPack, packErrors, ao, track, audio, advance(sec) { for (let t = 0; t < sec; t += 1 / 60) frame(last, 1 / 60); }, get mode() { return mode; }, pickMachine, get parlor() { return parlor; }, player, full, get game() { return active && full.get(active)?.game; }, get api() { return active && full.get(active)?.api; }, overview, camera, controls, step, buy, cashOut, enterPlay, renderer, scene, THREE };
$('loading').remove();
