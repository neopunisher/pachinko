// One playable machine in 3D: materials, board, nails, glass and tray here; the cabinet is in cabinet.js, the parts on the board in
// parts.js and gimmicks.js. Every surface gets its grain, bevels and raised detail from height maps (relief.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BALL_R } from './physics.js';
import { boardCanvas, tex, mkCanvas, fineWood, ballRough, glassDirt, glassSheen, radialTex, BPX, bx, by } from './art.js';
import { GIMMICKS, pathCurve } from './gimmicks.js';
import { ODD } from './odd.js'; import { ODD2 } from './odd2.js';
import { PARTS, rails, nailGeo } from './parts.js';
import { buildCabinet, buildFascia, buildHandle } from './cabinet.js';
import { skin, tile, tileTextures, fromPrint, layOut, spun, drawn, moulding, bleed, field, blur, normalTex, coarse, alike } from './relief.js';
import { fades } from './fade.js';
export { TOP, BOTTOM, FZ, MOUTH, BUTTONS } from './cabinet.js';

const TIME_SCALE = 1.15; // same as game.js: board seconds per real second (bowl orbits are timed in board seconds)

// ---------------------------------------------------------------- materials and textures all machines share
const M = o => new THREE.MeshStandardMaterial(o), P = o => new THREE.MeshPhysicalMaterial(o);
const WOOD = 40; // cm of wood one grain picture covers
let _t = null; const T = () => _t || (_t = { ballRough: ballRough(), dirt: glassDirt(), sheen: glassSheen(), spot: radialTex(), wood: fineWood('#a8743a', { aged: true }), woodPale: fineWood('#ead9c0', { aged: true }), woodDark: fineWood('#7a4a22', { aged: true, seed: 21 }) });
const _grain = {}; // relief of the wood pictures: it follows the figure (the seed), not the colour, so machines share it
function woodMat(map, seed, o = {}) {
  const R = _grain[seed] ||= fromPrint(map.image, WOOD, 0.045); map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.repeat.set(1 / WOOD, 1 / WOOD);
  const m = P({ map, normalMap: R.normal, roughnessMap: R.arm, aoMap: R.arm, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.75, ...o }); m.normalScale.set(0.8, 0.8); m.userData.cm = true; return m;
}
const _common = new Map(); // cabinet parts that look the same on every machine of their era: name → { R, map }
const _m = []; // two sets: modern machines and old ones mirror different rooms
function shared(old = false) {
  if (_m[+old]) return _m[+old]; const t = T(), enamel = color => skin(P({ color, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }), 'enamel', 0.8, { coat: 0.5 });
  return _m[+old] = {
    chrome: M({ color: 0xffffff, metalness: 1, roughness: 0.3, roughnessMap: t.ballRough, envMapIntensity: 1.25 }), // the balls
    trim: skin(M({ color: 0xf2f4f8, metalness: 1, roughness: 0.09, envMapIntensity: 1.2 }), 'polish'),
    rail: skin(M({ color: 0xdfe4ec, metalness: 0.82, roughness: 0.3, envMapIntensity: 1.1 }), 'brushed', 0.7),
    nickel: skin(M({ color: 0xe9e5dc, metalness: 0.78, roughness: 0.27, envMapIntensity: 1.15 }), 'brushed', 0.5), // plating of the old machines: satin, so it does not go black in the dark hall
    patina: skin(M({ color: 0xb9b3a2, metalness: 1, roughness: 0.62, envMapIntensity: 0.95 }), 'cast', 0.45),
    brass: skin(M({ color: 0xe2b860, metalness: 1, roughness: 0.24, envMapIntensity: 1.1 }), 'brushed', 0.45),
    iron: skin(M({ color: 0xb98a3a, metalness: 0.9, roughness: 0.42 }), 'cast', 1),
    nail: skin(M({ color: 0x6b4a2c, metalness: 0.85, roughness: 0.52 }), 'brushed', 0.8),
    black: skin(M({ color: 0x050507, roughness: 0.75 }), 'spark'), rubber: skin(M({ color: 0x0b0b0e, roughness: 0.9 }), 'rubber'), knurled: skin(M({ color: 0x24262c, roughness: 0.7 }), 'knurl'),
    grille: skin(M({ color: 0x8b909c, roughness: 0.4, metalness: 0.9 }), 'holes'), cavity: new THREE.MeshBasicMaterial({ color: 0x030304 }),
    panel: skin(P({ color: 0x0b0c12, roughness: 0.42, metalness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.3 }), 'spark'),
    glass: pane(0.15),
    enamel: enamel(0xe9e4d2), teal: enamel(0x1f8f88), bakelite: skin(P({ color: 0x15100c, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }), 'mould', 1, { coat: 0.6 }),
    redTray: skin(P({ color: 0xe8102c, roughness: 0.08, transparent: true, opacity: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0, emissive: 0x2a0005, envMapIntensity: 1.3 }), 'mould', 1, { coat: 0.6 }),
  };
}
// clear glass: it adds what it mirrors (the room at strength k, the lamps only just) and leaves what is behind it alone
function pane(k) { const m = P({ color: 0, metalness: 0, roughness: 0.05, specularIntensity: 0.02, transparent: true, blending: THREE.AdditiveBlending, envMapIntensity: k / 0.02, depthWrite: false }); m.userData.glass = true; return m; }
export const mats = new Proxy({}, { get: (_, k) => (k === 'dark' ? lacquer(0x15131d) : shared()[k]) });
const _lac = {};
function lacquer(color) { return _lac[color] || (_lac[color] = skin(P({ color, metalness: 0.25, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 }), 'peel', 0.5, { coat: 0.16 })); }
// free the video memory of a machine that is no longer shown; the materials and textures all machines share stay
export function disposeMachine(api) {
  const keep = new Set([ballGeo, ...Object.values(shared()), ...Object.values(shared(true)), ...Object.values(T()), ...Object.values(_lac), ...tileTextures(), ...Object.values(_grain).flatMap(g => [g.normal, g.arm]), ...[..._common.values()].flatMap(q => [q.R.geo, q.R.normal, q.R.arm, q.map])]), drop = o => { if (o && !keep.has(o)) { keep.add(o); o.dispose(); } };
  api.group.removeFromParent();
  api.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !keep.has(o.geometry)) o.geometry.userData.far?.dispose(); drop(o.geometry); for (const m of [o.material].flat()) if (m && !keep.has(m)) { for (const k in m) if (m[k]?.isTexture) drop(m[k]); drop(m); } });
}
// cabinet lacquer: the pack's style.cabinet
export const cabinetColor = model => new THREE.Color(model?.style?.cabinet ?? '#4a0a5a').getHex();

export const ballGeo = new THREE.SphereGeometry(BALL_R, 20, 14); // up to about 2000 instances, drawn again in the shadow pass
function boxAt(w, h, d, x, y, z, rz = 0) { const gg = new THREE.BoxGeometry(w, h, d); gg.rotateZ(rz); gg.translate(x, y, z); return gg; }
function rboxAt(w, h, d, x, y, z, r = 0.3, seg = 3) { const gg = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)); gg.translate(x, y, z); return gg; }
const cast = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };

// the height map that belongs to a picture of a pack: art/x.svg → art/x.height.svg or .png
const heightMap = (model, name) => ['svg', 'png'].map(t => model.art?.[name.replace(/\.\w+$/, '.height.' + t)]).find(Boolean);
// Height of the printed sheet itself (it stays flat for the balls, so this only bends the light): what the pack's height map
// (art/board.height.svg) raises or presses in, ink edges, the plywood swelling round every nail. Half as fine as the print, which is as
// fine as the screen shows it. The foot of whatever is raised is darkened in the print
function boardRelief(canvas, layout, old, img, depth) {
  const k = 0.5, s = BPX * k, w = canvas.width * k, h = canvas.height * k, c = mkCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, ink = old ? 0.02 : 0.012, F = blur(field(w, h, 1 / s, (x, y, i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255 * ink), 1), z = F.z, R = 0.36 * s;
  for (const q of layout.circs) { if (q.deco) continue; const cx = bx(q.x) * k, cy = by(q.y) * k; for (let y = Math.max(0, Math.ceil(cy - R)); y <= Math.min(h - 1, cy + R); y++) for (let x = Math.max(0, Math.ceil(cx - R)); x <= Math.min(w - 1, cx + R); x++) { const u = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / s; if (u < 0.36) z[y * w + x] += 0.022 * Math.sin(Math.PI * Math.max(0, (u - 0.1) / 0.26)); } }
  if (img) {
    g.drawImage(img, 0, 0, w, h); const q = g.getImageData(0, 0, w, h), p = q.data, H = blur(field(w, h, 1 / s, (x, y, i) => (p[i * 4] - 64) / 191 * depth), 1), foot = blur(H, 5).z;
    for (let i = 0; i < z.length; i++) { z[i] += H.z[i]; const dark = Math.max(0, foot[i] - H.z[i]) / depth; p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = 0; p[i * 4 + 3] = Math.min(150, 330 * dark); }
    g.putImageData(q, 0, 0); canvas.getContext('2d').drawImage(c, 0, 0, canvas.width, canvas.height);
  }
  return normalTex(F);
}

// env: what its metal and lacquer mirror
export function buildMachine(model, layout, env = null) {
  const old = model.era === 'antique', pal = model.pal, S = shared(old), t = T(), sty = model.style || {};
  const group = new THREE.Group(); const dyn = { wings: {}, attackers: {}, wind: [], leds: [], lamps: [], discs: [], bowls: {}, lampById: {}, glows: [] };
  let display = null; group.name = model.id;
  // pack style: metals, enamel and accent colours (defaults are the two house looks)
  const METAL = { chrome: old ? S.nickel : S.trim, patina: S.patina, brass: S.brass, rail: S.rail, dark: S.nail, steel: S.rail };
  const metal = METAL[sty.metal] ?? (old ? S.patina : S.trim), railMat = METAL[sty.rail] ?? (old ? S.patina : S.rail), nailMat = METAL[sty.nail] ?? (old ? S.nail : S.brass);
  const tint = (base, col) => { if (!col) return base; const m = base.clone(); m.color.set(col); m.userData.cm = base.userData.cm; return m; };
  const enamel = tint(S.enamel, sty.enamel), accent = tint(S.teal, sty.accent);
  const woodTex = !old || !sty.wood ? t.wood : fineWood(sty.wood, { aged: true }), body = old ? woodMat(woodTex, 9) : lacquer(cabinetColor(model)), woodDark = old ? woodMat(sty.wood ? woodTex : t.woodDark, sty.wood ? 9 : 21, sty.wood ? { color: 0x8a7a70 } : {}) : null;

  // everything made with add() or fixed() is static unless listed in `moving`; bake() merges it per material at the end
  const statics = [], moving = new Set();
  const add = (geo, mat, c = true, r = true) => { const m = cast(new THREE.Mesh(geo, mat), c, r); group.add(m); statics.push(m); return m; };
  const still = m => { statics.push(m); return m; }; // a fixed mesh that lives inside a sub-group
  const fixed = m => { group.add(m); statics.push(m); return m; };
  const lampMat = (c, k = 0.9) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }); m.userData.base = new THREE.Color(c); return m; };
  const plastics = new Map(), plastic = (c, e = 0.18) => { const k = c + '|' + e; if (!plastics.has(k)) plastics.set(k, skin(P({ color: c, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1, emissive: c, emissiveIntensity: e }), 'mould', 1, { coat: 0.5 })); return plastics.get(k); };
  const shell = c => skin(P({ color: c, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 }), 'mould', 1, { coat: 0.6 });

  // ---- parts with relief. Each has a colour picture, and a height map that becomes its normal map, its occlusion map and its mesh
  const relief = group.userData.relief = [], made = new Map(), pieces = new Map(); // `relief`: for tools/maps.mjs
  const reliefMat = (R, map, { like, glow = 0, ...o }) => {
    const base = like ? { color: like.color, metalness: like.metalness, roughness: Math.max(0.16, like.roughness), envMapIntensity: like.envMapIntensity } : {}, coat = (o.clearcoat ?? 0) > 0;
    const m = (coat ? P : M)({ ...base, ...(glow || !like ? { emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow } : {}), ...o, map, normalMap: R.normal, aoMap: R.arm, roughnessMap: R.arm, vertexColors: true }); if (coat) m.clearcoatNormalMap = R.normal; return m;
  };
  // drawn in code (see drawn() in relief.js). The same name gives the same part again
  const part = (name, W, H, res, paint, o = {}, mo = {}, store = new Map()) => {
    let q = made.get(name); if (!q) {
      let C = store.get(name); if (!C) { const R = drawn(W, H, res, paint, o); store.set(name, C = { R, map: tex(R.color, true, 16) }); delete R.color; }
      made.set(name, q = { geo: C.R.geo, mat: reliefMat(C.R, C.map, mo) }); relief.push({ name, z: C.R.z, normal: C.R.normal, ...q });
    }
    return cast(new THREE.Mesh(q.geo, q.mat));
  };
  const common = (name, W, H, res, paint, o, mo) => part(`${name}-${old ? 'old' : 'new'}`, W, H, res, paint, o, mo, _common);
  // a picture of the pack, raised: from its height map art/<name>.height.svg if there is one, else worked out from the picture.
  // machine.json → relief: { "art/x.svg": 0.3 } sets how deep it is, in cm
  const print = (name, W, H, o = {}, mo = {}) => {
    const img = model.art?.[name]; if (!img) return null; const key = [name, W, H, o.thick].join('|'); let q = pieces.get(key);
    if (!q) { const hi = heightMap(model, name), R = moulding(img, hi, W, H, { ...o, depth: model.manifest?.relief?.[name] ?? o.depth ?? 0.3 }), k = Math.min(1024 / Math.max(W, H), 72); pieces.set(key, q = { R, geo: R.geo, map: tex(bleed(img, Math.round(W * k), Math.round(H * k)), true, 16) }); }
    const mat = reliefMat(q.R, q.map, { roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.14, ...mo }), m = cast(new THREE.Mesh(q.geo, mat)); if (!relief.some(r => r.name === name)) relief.push({ name, z: q.R.z, normal: q.R.normal, geo: q.geo, mat }); return m;
  };
  const ctx = { model, layout, group, dyn, S, T: t, M, P, old, pal, sty, metal, railMat, enamel, accent, accentCss: sty.accent || '#1d827b', body, woodDark, bakelite: S.bakelite, tint, add, still, fixed, cast, part, common, print, plastic, shell, lampMat, skin, pane, wood: col => woodMat(t.woodPale, 9, { color: col }), boxAt, rboxAt, ballGeo, curve: pathCurve };

  // ---- board (printed sheet: clear-coated plastic on modern, matte faded cellulose on antique)
  const sheet = model.manifest?.board?.art, bc = boardCanvas(model, layout), bent = boardRelief(bc, layout, old, sheet && heightMap(model, sheet), model.manifest?.relief?.[sheet] ?? (old ? 0.13 : 0.08)), boardTex = tex(bc, true, 16), coat = tile('peel').normal.clone(); coat.repeat.set(40 / 6, 48 / 6); coat.needsUpdate = true;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(40, 48), P({ map: boardTex, normalMap: bent, roughness: old ? 0.7 : 0.42, metalness: 0, clearcoat: old ? 0.12 : 0.55, clearcoatRoughness: old ? 0.5 : 0.18, clearcoatNormalMap: coat, emissiveMap: boardTex, emissive: 0xffffff, emissiveIntensity: old ? 0.03 : 0.09, envMapIntensity: old ? 0.5 : 0.8 }));
  board.material.clearcoatNormalScale.set(0.2, 0.2); board.receiveShadow = true; group.add(board); group.userData.boardCanvas = bc;

  const { led } = buildCabinet(ctx);
  rails(ctx);
  // ---- nails
  const pins = layout.circs.filter(c => !c.deco), pinMesh = cast(new THREE.InstancedMesh(nailGeo(), nailMat, pins.length)), tmp = new THREE.Matrix4();
  pins.forEach((p, i) => { tmp.makeTranslation(p.x, p.y, 0); pinMesh.setMatrixAt(i, tmp); }); group.add(pinMesh);
  const pinAt = new Map(pins.map((p, i) => [p.x + ',' + p.y, i])), shiver = new Map(), axis = new THREE.Vector3(); // struck nails: index → { x, y direction, a amount, t }
  // ---- everything else on the board
  const parts = []; for (const d of layout.decor) { const q = PARTS[d.type]?.(d, ctx); if (q?.display) display = q.display; const g = (GIMMICKS[d.type] ?? ODD[d.type] ?? ODD2[d.type])?.(d, ctx); if (g) parts.push(g); }

  // ---- shooter striker
  const sp = layout.launch;
  const striker = add(spun([[0, 1.2], [0.3, 1.2], [0.4, 1.12], [0.4, 0.72], [0.3, 0.66], [0.3, -1.2], [0, -1.2]], 24).rotateX(-Math.PI / 2), S.trim); striker.position.set(sp.x - sp.dirx * 1.78, sp.y - sp.diry * 1.78, 0.6); striker.rotation.z = old ? Math.atan2(-sp.dirx, sp.diry) : 0; moving.add(striker);

  // ---- glass: clear pane + faint dust/smudges + soft window streaks
  const gw = old ? 40 : 39.4, gh = 48;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), S.glass); glass.position.z = 1.9; glass.renderOrder = 5; group.add(glass);
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: t.dirt, transparent: true, opacity: old ? 0.3 : 0.14, depthWrite: false })); dirt.position.z = 1.92; dirt.renderOrder = 6; group.add(dirt);
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: t.sheen, transparent: true, opacity: old ? 0.05 : 0.03, depthWrite: false, blending: THREE.AdditiveBlending, color: old ? 0xffe6c0 : 0xcfe0ff })); sheen.position.z = 1.94; sheen.renderOrder = 7; group.add(sheen);

  // ---- control deck, buttons, tray, payout mouth, handle
  const { counter, buttons } = buildFascia(ctx);
  // pile slots in tray-local coordinates (filled bottom-up)
  // ordered as a heap: the pile mounds up in the middle instead of spreading one ball deep
  const slots = []; const rr = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let l = 0; l < 7; l++) {
    const nx = 31 - l * 2, nz = 15 - l * 2;
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const x = (ix - (nx - 1) / 2) * 1.1 + (iz % 2) * 0.55 - 0.3 + (rr() - 0.5) * 0.1, z = 17 + (iz - (nz - 1) / 2) * 1.0 + (l % 2) * 0.5 + (rr() - 0.5) * 0.08;
      const p = [x, -31.3 + BALL_R + l * 0.9 + rr() * 0.04, z]; p.k = l + Math.hypot(x / 17, (z - 21.5) / 9) * 8 + rr() * 0.5; slots.push(p);
    }
  }
  slots.sort((a, b) => a.k - b.k);

  const { handle, knob, halo, haloMat, hitbox, mark } = buildHandle(ctx);

  // ---- bake: merge the fixed meshes that share a material into one draw call each (and one shadow-pass call)
  // (first, grain in centimetres: every mesh whose material asks for it gets texture coordinates to match)
  group.traverse(o => { if (o.isMesh && o.material.userData?.cm) o.geometry = layOut(o.geometry); }); group.updateMatrixWorld(true);
  const lots = new Map();
  for (const m of statics) { if (moving.has(m)) continue; const k = [m.material.uuid, m.castShadow, m.receiveShadow, m.renderOrder].join('|'); (lots.get(k) || lots.set(k, []).get(k)).push(m); }
  for (const ms of lots.values()) {
    if (ms.length < 2) continue;
    const KEEP = ['position', 'normal', 'uv', ...(ms[0].material.vertexColors ? ['color'] : [])], gs = ms.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const n of Object.keys(g.attributes)) if (!KEEP.includes(n)) g.deleteAttribute(n); return g.applyMatrix4(m.matrixWorld); });
    const merged = mergeGeometries(gs); if (!merged) continue;
    for (const m of ms) m.removeFromParent();
    const mm = cast(new THREE.Mesh(merged, ms[0].material), ms[0].castShadow, ms[0].receiveShadow); mm.renderOrder = ms[0].renderOrder; group.add(mm);
  }
  // machines have one geometry for all that is alike on them, and for the hall the same shapes with fewer triangles
  group.traverse(o => { if (!o.isMesh) return; const g = o.geometry = alike(o.geometry); if (o.material.visible !== false && (o.isInstancedMesh ? o.count : 1) * g.attributes.position.count > 900) g.userData.far ??= alike(coarse(g, o.isInstancedMesh ? 0.2 : 0.4)); });
  group.userData.dyn = dyn;
  // its reflections belong to the machine, not to the scene, so it looks the same in the hall and at the seat
  group.traverse(o => { for (const m of [o.material].flat()) if (m) { if (env && m.isMeshStandardMaterial && !m.envMap) { m.envMap = env; if (!m.userData.glass) m.envMapIntensity = old ? 0.85 : 1; } if (m.blending === THREE.AdditiveBlending) fades(m); } });
  const cA = new THREE.Color(), cB = new THREE.Color(), HOT = [new THREE.Color('#ff2a1a'), new THREE.Color('#ffb020'), new THREE.Color('#ffffff')];
  const api = {
    group, model, layout, dyn, led, slots, striker, knob, handle, hitbox, buttons, counter, display, kick: 0, lever: 0, leverV: 0, t: 0, fx: { reach: 0, win: 0, fever: 0 },
    // rules → machine: light a printed lamp, fill the charge meter, hear that a sensor fired
    setLamp(id, on) { const m = dyn.lampById[id]; if (m) { m.color.setScalar(on ? 1 : 0.42); m.emissiveIntensity = on ? 0.5 : 0; } },
    setMeter(v) { if (display) display.meter = v; },
    poke(id, e) { const b = dyn.bowls[id]; if (b) b.runs.push({ t: 0, dur: e.delay / TIME_SCALE, hole: e.hole, a0: Math.atan2(e.y - b.d.y, e.x - b.d.x) }); for (const g of parts) g.poke?.(id, e); },
    signal(name, data) { for (const g of parts) g.signal?.(name, data); },
    empty() { for (const id in dyn.bowls) dyn.bowls[id].runs = []; }, // the player left: nothing is circling any more
    // another game takes this model over: everything it showed of the last one goes
    fresh() { api.empty(); display?.fresh(); for (const id in dyn.lampById) api.setLamp(id, false); for (const g of parts) g.fresh?.(); },
    // a ball struck this nail (a circ of the layout) from (x, y)
    nail(c, x, y, speed) { const i = pinAt.get(c.x + ',' + c.y); if (i !== undefined) { const d = Math.hypot(c.x - x, c.y - y) || 1; shiver.set(i, { x: (c.x - x) / d, y: (c.y - y) / d, a: Math.min(0.11, speed * 0.0007), t: 0 }); } },
    setWing(id, open) { if (dyn.wings[id]) dyn.wings[id].target = open ? 1 : 0; },
    setAttacker(id, open) { if (dyn.attackers[id]) dyn.attackers[id].target = open ? 1 : 0; },
    button(id) { return buttons.find(b => b.id === id); },
    update(dt, sim, power, charging) {
      api.t += dt; const k = api.t, fx = api.fx;
      sim.wm.forEach((w, i) => { if (dyn.wind[i]) dyn.wind[i].rotation.z = w.a; });
      sim.spinners.forEach((c, i) => { if (dyn.discs[i]) dyn.discs[i].rotation.z = c.a; });
      for (const g of parts) g.update?.(dt, sim, fx, k);
      if (shiver.size) { for (const [i, s] of shiver) { s.t += dt; const a = s.a * Math.exp(-s.t * 11) * Math.cos(s.t * 85); if (s.t > 0.45) shiver.delete(i); tmp.makeRotationAxis(axis.set(-s.y, s.x, 0), s.t > 0.45 ? 0 : a).setPosition(pins[i].x, pins[i].y, 0); pinMesh.setMatrixAt(i, tmp); } pinMesh.instanceMatrix.needsUpdate = true; }
      // balls circling a bowl: a decaying spiral from the rim to the hole the simulator picked
      for (const id in dyn.bowls) {
        const b = dyn.bowls[id], r = b.d.r; b.pool.forEach(m => m.visible = false);
        b.runs = b.runs.filter(run => (run.t += dt) < run.dur + 0.18);
        b.runs.slice(-3).forEach((run, i) => {
          const u = Math.min(1, run.t / run.dur), h = b.holeAt(run.hole), sw = (1 - u) * (1 - u), a = h[2] + sw * 16, rad = r * (0.42 + 0.44 * Math.pow(1 - u, 0.8)), m = b.pool[i];
          const drop = Math.max(0, run.t - run.dur) / 0.18; m.visible = true; m.scale.setScalar(1 - drop * 0.6); m.position.set(b.d.x + Math.cos(a) * rad, b.d.y + Math.sin(a) * rad, 0.86 + 0.36 * Math.pow(1 - u, 0.7) - drop * 0.7); m.rotation.set(a * 3, a * 2, 0);
        });
      }
      for (const id in dyn.wings) { const w = dyn.wings[id]; w.open += (w.target - w.open) * Math.min(1, dt * 14); for (const f of w.flaps) { f.pivot.rotation.z = -f.sx * (0.19 + w.open * 2.12); f.arm.scale.x = f.shut + (1 - f.shut) * w.open; } } // shut: the petals lie over the cup and meet in a peak. Open: they swing up and out into the funnel the balls run down
      for (const id in dyn.attackers) { const a = dyn.attackers[id]; a.open += (a.target - a.open) * Math.min(1, dt * 10); a.pivot.rotation.x = a.open * 1.35; a.inner.color.copy(a.inner.userData.base).multiplyScalar(0.02 + a.open * (0.75 + 0.35 * Math.sin(k * 9))); for (const f of a.flaps) f.bar.position.set(f.x + f.dx * f.len * (a.open - 1), f.y + f.dy * f.len * (a.open - 1), 0); }
      // LED ring: calm two-tone drift when idle, red/amber chase on reach, fast rainbow sweep on a win
      if (led) {
        const n = led.n, L = led.col;
        for (let i = 0; i < n; i++) {
          const u = i / n; let v;
          if (fx.win) { cA.setHSL((u * 2 + k * 0.9) % 1, 1, 0.55); v = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(u * 50 - k * 16), 2); if (Math.sin(k * 21 + i * 2.4) > 0.93) { cA.setRGB(1, 1, 1); v = 1.25; } }
          else if (fx.reach) { const w = 0.5 + 0.5 * Math.sin(u * 37.7 - k * (fx.reach > 1 ? 15 : 9)); cA.copy(HOT[0]).lerp(HOT[1], w); v = (0.25 + 0.75 * w * w) * (0.75 + 0.25 * Math.sin(k * 12)); }
          else { const s = u * L.length * 2 + k * (fx.fever ? 0.9 : 0.22), a = Math.floor(s), f = s - a; cA.copy(L[a % L.length]).lerp(L[(a + 1) % L.length], f * f * (3 - 2 * f)); v = (fx.fever ? 0.6 : 0.42) + 0.25 * Math.sin(u * 31.4 - k * (fx.fever ? 6 : 1.6)); }
          cB.copy(cA).multiplyScalar(v); led.lens.setColorAt(i, cB); led.spill.setColorAt(i, cA.multiplyScalar(v * 0.9));
        }
        led.lens.instanceColor.needsUpdate = led.spill.instanceColor.needsUpdate = true;
      }
      dyn.leds.forEach((m, i) => { const b = fx.win ? HOT[(Math.floor(k * 8) + i) % 3] : fx.reach ? HOT[i % 2] : m.userData.base; m.color.copy(b).multiplyScalar(fx.win ? 0.8 + 0.3 * Math.sin(k * 18 + i) : 0.5 + 0.22 * Math.sin(k * (fx.reach ? 10 : 2.2) + i * 1.7)); });
      dyn.lamps.forEach((m, i) => { m.emissiveIntensity = fx.win ? 0.6 + 0.6 * Math.sin(k * 14 + i * 3.14) : fx.reach ? 0.45 + 0.35 * Math.sin(k * 9 + i) : 0.24 + 0.05 * Math.sin(k * 1.3 + i); });
      dyn.glows.forEach((q, i) => { q.mat.emissiveIntensity = fx.win ? 0.35 + 0.3 * Math.sin(k * 12 + i * 2) : fx.reach ? 0.25 + 0.2 * Math.sin(k * 9 + i) : q.base; });
      if (haloMat) { const e = charging ? 0.55 + power * 0.9 : 0.45 + 0.08 * Math.sin(k * 2); haloMat.color.copy(dyn.handleCol).multiplyScalar(1.5 * e); dyn.handleLens.emissiveIntensity = 0.6 + e * 0.7; halo.material.opacity = 0.07 + e * 0.07; }
      for (const b of buttons) {
        b.press += ((b.down ? 1 : 0) - b.press) * Math.min(1, dt * 30); b.cap.position.z = -b.press * 0.55;
        const base = old ? 0.02 : 0.2, glow = b.pulse ? 0.45 + 0.4 * Math.sin(k * 6) : b.lit ? 0.6 : 0;
        b.faceMat.emissiveIntensity = base + glow + (b.hover ? (old ? 0.18 : 0.35) : 0) + b.press * 0.3;
      }
      // shooter lever: pressed down with the charge, then let go on a spring that overshoots and settles
      if (charging) { api.lever += (power - api.lever) * Math.min(1, dt * 30); api.leverV = 0; }
      else { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { api.leverV += (-520 * api.lever - 13 * api.leverV) * h; api.lever += api.leverV * h; } }
      api.kick = Math.max(0, api.kick - dt * 8); { const l = layout.launch, q = 1.78 + Math.max(0, api.lever) * 0.8 - api.kick * 0.9; striker.position.x = l.x - l.dirx * q; striker.position.y = l.y - l.diry * q; } // it waits behind the ball and strikes along the lane
      knob.rotation.z = old ? -0.3 + api.lever * 1.05 : -api.lever * 1.7; mark.visible = api.pull > 0; mark.rotation.z = old ? Math.PI - 0.3 + api.pull * 1.05 : 2.594 - api.pull * 1.7; // where the last pull ended
    },
  };
  return api;
}
