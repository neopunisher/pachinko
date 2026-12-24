// The hall: two islands of machines in a room. Every seat shows the real machine, the same model at the same detail as the one that is
// played: there is one model per kind, and each seat draws it in its own place (copyOf). Nobody is at them, so the house plays them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MODELS, ORDER } from './models.js';
import { mkCanvas, tex, carpet, radialTex } from './art.js';
import { mats, ballGeo } from './machine.js';
import { fades, roomy, ISLANDS } from './fade.js';
import { drawn, inker, box, write, sweep, spun, join, rrect, layOut, skin, field, normalTex, fromPrint } from './relief.js';
import { BALL_R } from './physics.js';
import { Game, Player, play } from './game.js';
import { audio } from './audio.js';
import { track } from './track.js';

export const EYE = 118; // height of a board's centre above the floor (cm)
export const ROOM = { x: 400, z0: -680, z1: 360, h: 300 }; // the walls stand at x = ±400
export const PITCH = 58, PER_SIDE = 8, LONG = PITCH * PER_SIDE + 10, DEEP = 12.5; // machine to machine, machines a side, island length, how far a machine's board stands from the middle of its island
const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Arial Black",sans-serif';

// ---------------------------------------------------------------- a machine drawn once more
// Shapes, materials, nails and lamps are those of the one model of its kind, so a copy costs no memory, and all that moves or lights up
// on the model does so on every copy (after sync). A copy seen from across the aisle has fewer triangles, and what it has in common with
// other machines is drawn by the crowd (below): `shared` finds the batch of a part
function copyOf(model, at, shared) {
  const root = new THREE.Group(), pairs = []; model.updateMatrixWorld(true);
  model.traverse(o => {
    if (!(o.isMesh || o.isSprite) || o.material.visible === false) return;
    const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, o.material, 1) : o.isSprite ? new THREE.Sprite(o.material) : new THREE.Mesh(o.geometry, o.material), up = []; for (let a = o; a && a !== model; a = a.parent) up.push(a);
    if (o.isInstancedMesh) q.instanceMatrix = o.instanceMatrix; q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; q.renderOrder = o.renderOrder; q.matrixAutoUpdate = q.frustumCulled = false; root.add(q); pairs.push({ o, q, up, b: shared(o) });
  });
  return { root, sync(far) {
    for (const { o, q, up, b } of pairs) {
      const on = up.every(a => a.visible); if (on && far && b?.takes(o.material)) { b.add(at, o); q.visible = false; continue; }
      q.visible = on; if (!on) continue; q.geometry = far && o.geometry.userData.far || o.geometry; if (o.isInstancedMesh) { q.instanceColor = o.instanceColor; q.count = o.count; }
      if (!q.matrix.equals(o.matrixWorld)) { q.matrix.copy(o.matrixWorld); q.matrixWorldNeedsUpdate = true; }
    }
  } };
}
// Many parts are the same on several machines but for their colour: cabinets, knobs, buttons, lamps, pockets. One drawing command draws
// such a part for all the machines in sight, each in its own colour
const look = m => Object.keys(m).filter(k => !['uuid', 'name', 'version', 'userData', 'color', '_listeners'].includes(k)).sort().map(k => { const v = m[k]; return k + (v?.isTexture ? v.uuid : v?.isColor ? v.getHex() : v && typeof v === 'object' ? JSON.stringify(v) : v); }).join('|');
function crowdOf(models, seats) { // models: [[id, group], …]. seats: id → how many of them stand in the hall
  const found = new Map(), of = new Map(), root = new THREE.Group(), list = [], m4 = new THREE.Matrix4();
  for (const [id, model] of models) model.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.material.visible === false || !o.material.color) return; const g = o.geometry.userData.far || o.geometry, k = [g.uuid, look(o.material), o.castShadow, o.receiveShadow, o.renderOrder].join('#'); if (!found.has(k)) found.set(k, []); found.get(k).push([id, o, g]); });
  for (const all of found.values()) {
    if (new Set(all.map(a => a[0])).size < 2) continue; const [, o, g] = all[0], src = o.material, mat = src.clone(); mat.color.set(0xffffff); mat.defines = src.defines && { ...src.defines }; mat.userData = {};
    const most = all.reduce((n, [id]) => n + seats(id), 0), mesh = new THREE.InstancedMesh(g, mat, most), M = mesh.instanceMatrix.array, C = (mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3)).array; let n = 0, moved = false, tinted = false;
    mesh.castShadow = o.castShadow; mesh.receiveShadow = o.receiveShadow; mesh.renderOrder = o.renderOrder; mesh.frustumCulled = false; root.add(mesh);
    const b = {
      takes: m => m.emissiveIntensity === mat.emissiveIntensity && m.opacity === mat.opacity, // a lamp that is flashing is drawn by its own machine
      add(at, part) { // only what has changed goes to the graphics chip
        const e = m4.multiplyMatrices(at, part.matrixWorld).elements, c = part.material.color, i = n * 16, j = n * 3; for (let k = 0; k < 16; k++) if (M[i + k] !== Math.fround(e[k])) { M[i + k] = e[k]; moved = true; }
        if (C[j] !== Math.fround(c.r) || C[j + 1] !== Math.fround(c.g) || C[j + 2] !== Math.fround(c.b)) { C[j] = c.r; C[j + 1] = c.g; C[j + 2] = c.b; tinted = true; } n++;
      },
      done() { mesh.count = n; mesh.visible = n > 0; if (moved) mesh.instanceMatrix.needsUpdate = true; if (tinted) mesh.instanceColor.needsUpdate = true; n = 0; moved = tinted = false; },
    };
    list.push(b); for (const [, p] of all) of.set(p, b);
  }
  return { root, shared: o => of.get(o), done() { for (const b of list) b.done(); }, dispose() { root.traverse(o => { if (o.isMesh) { o.dispose(); o.material.dispose(); } }); } };
}

// ---------------------------------------------------------------- small things
const M = o => new THREE.MeshStandardMaterial(o), P = o => new THREE.MeshPhysicalMaterial(o), B = o => new THREE.MeshBasicMaterial(o);
const rbox = (w, h, d, x = 0, y = 0, z = 0, r = 0.6, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z);
const loose = g => g.index ? g.toNonIndexed() : g, weld = (...list) => layOut(join(list.map(loose))); // several pieces as one mesh
const upright = g => layOut(loose(g).rotateX(-Math.PI / 2)); // a turned part stood on the floor
const place = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const lots = (geo, mat, at) => { const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach((a, i) => m.setMatrixAt(i, a.isMatrix4 ? a : place(...a))); m.computeBoundingSphere(); return m; };
// a covering for a wall, floor or ceiling: one drawn piece of W × H cm, repeated. sheet(w, h) is a flat piece of it
function cover(W, H, res, paint, o = {}, mo = {}) {
  const R = drawn(W, H, res, paint, { bevel: 1e-3, thick: 0, flat: true, step: W / 4, ...o }), map = tex(R.color); R.geo.dispose(); for (const t of [map, R.normal, R.arm]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { mat: M({ map, normalMap: R.normal, aoMap: R.arm, roughnessMap: R.arm, ...mo }), sheet: (w, h) => sheet(w, h, W, H) };
}
function sheet(w, h, W, H = W) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / W, u.getY(i) * h / H); return g; }
// one moulded piece. glow: how strongly it is lit from inside
const piece = (W, H, res, paint, o = {}, mo = {}, glow = 0) => { const R = drawn(W, H, res, paint, o), map = tex(R.color, true, 16); return new THREE.Mesh(R.geo, M({ map, normalMap: R.normal, aoMap: R.arm, roughnessMap: R.arm, vertexColors: true, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}), ...mo })); };

// what the player has done at a machine, on the counter above it: balls since the last jackpot, jackpots, the biggest one
function counterFace(g, W, H, rec, r) {
  const m = MODELS[rec.modelId], p = m.pal; g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
  g.font = `900 ${H * 0.2}px ${FONT}`; g.textAlign = 'left'; g.fillStyle = '#f4f6ff'; g.fillText(rec.label, W * 0.035, H * 0.15); g.textAlign = 'right'; g.fillStyle = p.b; g.fillText(m.maker, W * 0.965, H * 0.15, W * 0.6);
  [['SINCE 大当り', r.since], ['JACKPOTS', r.hits], ['BEST', r.best]].forEach(([t, n], i) => {
    const x = W * (0.03 + i * 0.317), w = W * 0.306; g.fillStyle = '#14161f'; g.fillRect(x, H * 0.29, w, H * 0.65); g.textAlign = 'center'; g.fillStyle = '#8b93a8'; g.font = `700 ${H * 0.125}px ${FONT}`; g.fillText(t, x + w / 2, H * 0.38);
    g.font = `900 ${H * 0.42}px "Arial Narrow","Arial",sans-serif`; g.fillStyle = 'rgba(255,255,255,.045)'; g.fillText('8888', x + w / 2, H * 0.71); g.fillStyle = r.shots ? ['#ffb53a', '#ff5a4a', '#58e08a'][i] : '#4b5061'; g.fillText(r.shots ? String(Math.min(9999, n)) : '----', x + w / 2, H * 0.71);
  });
}
// the lit board over each machine
const titleBoard = model => {
  const p = model.pal, old = model.era === 'antique', W = 56, H = 15; return piece(W, H, 9, (g, k) => {
    const ink = inker(g, k); ink(old ? '#5a2a1a' : '#0b0716', 0.3); g.fillRect(0, 0, W, H); ink(old ? '#f0e4c4' : p.bg1, 0.55); if (k === 'color' && !old) { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, p.bg1); q.addColorStop(0.5, p.a); q.addColorStop(1, p.bg1); g.fillStyle = q; } box(g, 0.9, 0.9, W - 1.8, H - 1.8, 1.4); g.fill();
    ink(old ? '#8f2a22' : p.b, 0.8); g.lineWidth = 0.35; box(g, 1.7, 1.7, W - 3.4, H - 3.4, 1); g.stroke(); ink(old ? '#6a1f18' : '#ffffff', 1); write(g, model.tagline, W / 2, 6.5, 5.6, { max: W - 6 }); ink(old ? '#4a3018' : '#f3f0ff', 0.9); write(g, model.name, W / 2, 11.4, 2, { max: W - 8 });
  }, { depth: 0.7, thick: 0.8, bevel: 0.45, step: 0.9, soften: 1.5 }, { roughness: 0.35 }, old ? 0.3 : 0.45);
};
function poster(model, board) {
  const W = 480, H = 720, c = mkCanvas(W, H), g = c.getContext('2d'), p = model.pal, old = model.era === 'antique', gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, old ? '#f1e6c9' : p.bg1); gr.addColorStop(1, old ? '#d9c79c' : p.bg2); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, 300); for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.fillStyle = old ? 'rgba(160,60,30,.10)' : 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-44, -640); g.lineTo(44, -640); g.fill(); } g.restore();
  const window_ = () => { g.beginPath(); g.roundRect(80, 112, 320, 384, old ? 160 : 40); }; g.save(); window_(); g.clip(); g.drawImage(board, 80, 112, 320, 384); g.restore(); g.lineWidth = 7; g.strokeStyle = old ? '#8f2a22' : p.c; window_(); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; const say = (t, y, s, col) => { g.fillStyle = col; g.font = `900 ${s}px ${FONT}`; g.fillText(t, W / 2, y, W - 40); };
  say('新台入替  NEW MACHINE', 56, 30, old ? '#8f2a22' : '#fff'); say(model.tagline, 560, 58, old ? '#2a1c10' : '#fff'); say(model.name, 618, 28, old ? '#8f2a22' : p.b); say(model.maker, 662, 22, old ? '#5a4630' : p.c); return c;
}
// ---------------------------------------------------------------- the hall
// kinds: model id → { api, game }, the built machines and the game each of them shows. record(id): what the player has done at a machine (save.js)
export function buildParlor(kinds, record = () => ({ shots: 0, since: 0, hits: 0, best: 0, won: 0 })) {
  const root = new THREE.Group(), room = new THREE.Group(), machines = [], hits = [], mesh = (g, m, to = room) => { const q = new THREE.Mesh(g, m); to.add(q); return q; }, many = (g, m, at) => { const q = lots(g, m, at); room.add(q); return q; }; root.add(room);
  const own = m => { const q = m.clone(); q.envMap = null; q.userData = { ...m.userData }; return q; }, steel = own(mats.trim), dark = own(mats.dark), zs = ISLANDS, half = (PER_SIDE - 1) / 2 * PITCH, faces = zs.flatMap(z => [[z, 1], [z, -1]]); // each island has two faces

  // ---- machines. Their order is the way a walk along the seats goes: down one side of an island, round its end, back along the other, on to the next
  const order = Array.from({ length: zs.length * 2 * PER_SIDE }, (_, i) => ORDER[i % ORDER.length]), crowd = crowdOf([...kinds].map(([id, k]) => [id, k.api.group]), id => order.filter(q => q === id).length); root.add(crowd.root);
  const hitGeo = new THREE.BoxGeometry(52, 100, 50).translate(0, -5, 0), unseen = B({ visible: false }), haloGeo = new THREE.PlaneGeometry(56, 96), caseGeo = weld(rbox(28, 11.4, 5, 0, 0, 0, 0.9), rbox(23, 2.6, 4, 0, 6.6, -0.2, 1.2, 3)), caseMat = skin(P({ color: 0x16171d, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 }), 'mould', 1), faceGeo = new THREE.PlaneGeometry(26.2, 9.6), lampGeo = rbox(20, 1.5, 0.6, 0, 6.8, 1.95, 0.28), over = {}, above = []; // above: where the counters hang
  function addMachine(modelId, x, z, ry) {
    const i = machines.length, model = MODELS[modelId], g = new THREE.Group(), extra = new THREE.Group(), at = place(x, EYE, z, ry), label = 'No.' + (101 + i); g.applyMatrix4(at); root.add(g); g.add(extra);
    const copy = copyOf(kinds.get(modelId).api.group, at, crowd.shared); g.add(copy.root);
    const glow = mesh(haloGeo, fades(B({ color: model.pal.b, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })), extra); glow.position.set(0, -10, 24.2); glow.visible = false;
    const c = mkCanvas(328, 120), t = tex(c), put = (geo, mat, dz) => mesh(geo, mat, extra).position.set(0, 42.5, dz); put(faceGeo, B({ map: t, color: 0xd8d8d8 }), 3.75); above.push(new THREE.Matrix4().multiplyMatrices(at, place(0, 42.5, 1.2)));
    (over[modelId] ||= []).push(new THREE.Matrix4().multiplyMatrices(at, place(0, 65.5, 16.6)));
    const rec = { id: i, modelId, group: g, extra, copy, glow, label, face: { c, t }, pos: new THREE.Vector3(x, EYE, z), ry, at }, hit = mesh(hitGeo, unseen, extra); hit.userData.machine = rec; hits.push(hit); machines.push(rec);
  }
  { let k = 0; for (const z of zs) for (const s of [1, -1]) for (let i = 0; i < PER_SIDE; i++) addMachine(order[k++], s * (i * PITCH - half), z + s * DEEP, s > 0 ? 0 : Math.PI); }
  many(caseGeo, caseMat, above); { const q = many(lampGeo, B({ color: 0xffffff }), above); machines.forEach((r, i) => q.setColorAt(i, new THREE.Color(MODELS[r.modelId].pal.b).multiplyScalar(0.55))); }
  for (const id in over) { const b = titleBoard(MODELS[id]); many(b.geometry, b.material, over[id]); }

  // ---- islands: a shelf and kick panel under the machines, a ball lender between them, a header above
  const wood = skin(P({ color: 0x3a2418, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }), 'peel', 0.6), kick = cover(29, 60, 6, (g, k) => { const ink = inker(g, k); ink('#241a2c', 0.4); g.fillRect(0, 0, 29, 60); ink('#2b2036', 0.9); box(g, 1.6, 3, 25.8, 46, 1.2); g.fill(); ink('#241a2c', 0.55); box(g, 3.6, 5, 21.8, 42, 0.8); g.fill(); ink('#8b8f9a', 0.75); g.fillRect(0, 51.5, 29, 8.5); }, { depth: 1.1, soften: 2 }, { roughness: 0.62, metalness: 0.1 });
  const lender = piece(6.6, 64, 14, (g, k) => {
    const ink = inker(g, k); ink('#23262f', 0.4); g.fillRect(0, 0, 6.6, 64); ink('#3a3f4c', 0.75); box(g, 0.5, 0.6, 5.6, 62.8, 0.5); g.fill(); ink('#0a0b10', 0.1); box(g, 1, 3, 4.6, 7, 0.3); g.fill(); if (k === 'color') { g.fillStyle = '#ffb53a'; write(g, '玉貸', 3.3, 5.2, 1.5); g.fillStyle = '#e9eefc'; write(g, '¥1,000', 3.3, 8.2, 1.2, { max: 4.2 }); }
    for (const [y, h, c] of [[13, 3, '#4de3a0'], [19, 3, '#6fb6ff']]) { ink('#c9ced8', 1); box(g, 0.95, y, 4.7, h, 0.4); g.fill(); ink('#05060a', 0); box(g, 1.4, y + h / 2 - 0.22, 3.8, 0.44, 0.1); g.fill(); ink(c, 0.9); box(g, 1.4, y + h - 0.7, 3.8, 0.3, 0.1); g.fill(); }
    ink('#8e95a4', 0.95); g.beginPath(); g.arc(3.3, 27, 1.5, 0, 7); g.fill(); ink('#0a0b10', 0.1); g.fillRect(3.05, 25.9, 0.5, 2.2); for (let i = 0; i < 9; i++) { ink('#15171e', 0.2); box(g, 1.3, 46 + i * 1.5, 4, 0.6, 0.25); g.fill(); }
  }, { depth: 0.5, thick: 1, bevel: 0.35, step: 1.1 }, { roughness: 0.42, metalness: 0.35 });
  const posts = []; for (const [z, s] of faces) for (let i = 0; i <= PER_SIDE; i++) posts.push(place((-half - PITCH / 2 + i * PITCH) * s, EYE + 1.5, z + s * 13.5, s > 0 ? 0 : Math.PI)); many(lender.geometry, lender.material, posts); many(layOut(rbox(7, 90, 24, 0, -11.5, -12, 0.5)), dark, posts);
  for (const z of zs) {
    mesh(layOut(rbox(LONG, 4, 88, 0, EYE - 56, z, 1.2)), wood); mesh(weld(rbox(LONG + 4, 18, 58, 0, EYE + 65.5, z, 1.4), rbox(LONG, 26, 3, 0, EYE + 46, z, 0.4)), dark); mesh(weld(...[-1, 1].map(s => rbox(4, EYE + 74, 64, s * (LONG / 2 + 1), (EYE + 74) / 2, z, 1))), wood);
    const rests = [], trim = []; for (const s of [-1, 1]) {
      const k = mesh(kick.sheet(LONG - 8, 60), kick.mat); k.position.set(0, 30, z + s * 27); if (s < 0) k.rotation.y = Math.PI; for (let i = 0; i <= PER_SIDE; i++) rests.push([-half - PITCH / 2 + i * PITCH, 13, z + s * 31]);
      trim.push(rbox(LONG + 5, 1.3, 1.2, 0, EYE + 57.4, z + s * 29.4, 0.5), rbox(LONG + 5, 1.3, 1.2, 0, EYE + 73.6, z + s * 29.4, 0.5), new THREE.CylinderGeometry(1.5, 1.5, LONG - 20, 14).rotateZ(Math.PI / 2).translate(0, 13, z + s * 35)); // foot rail
      mesh(new THREE.BoxGeometry(LONG, 0.9, 1).translate(0, EYE + 56, z + s * 28.4), B({ color: new THREE.Color(z ? '#27c8e0' : '#e02bb8').multiplyScalar(0.8) }));
    }
    mesh(weld(...trim), steel); many(new THREE.CylinderGeometry(0.8, 1.1, 9, 10).rotateX(Math.PI / 2), steel, rests);
  }

  // a lit sign stands at both ends of each island, where the way to the back row leads past
  { const signs = [['パチンコ', '#ff5cc8', '#2a0a24'], ['大当り', '#ffc23d', '#2b1604']].map(([t, col, bg]) => { const W = 40, H = 150; return piece(W, H, 6, (g, k) => {
    const ink = inker(g, k); ink(bg, 0.3); g.fillRect(0, 0, W, H); ink(col, 0.75); g.lineWidth = 0.9; box(g, 2.4, 2.4, W - 4.8, H - 4.8, 3); g.stroke(); ink('#7fe9ff', 0.75); g.lineWidth = 0.5; box(g, 4.4, 4.4, W - 8.8, H - 8.8, 2); g.stroke();
    const step = (H - 22) / t.length, size = Math.min(27, step * 0.86); [...t].forEach((q, i) => { const y = 11 + step * (i + 0.5); ink(col, 0.85); write(g, q, W / 2, y, size, { edge: 1.1 }); ink('#fffbe8', 1); write(g, q, W / 2, y, size); });
  }, { depth: 1.1, thick: 1.4, bevel: 0.8, step: 1.2, soften: 2 }, { roughness: 0.35 }, 0.55); });
  zs.forEach((z, i) => [-1, 1].forEach((s, k) => { const q = signs[(i + k) % 2].clone(); q.position.set(s * (LONG / 2 + 3), EYE - 14, z); q.rotation.y = s * Math.PI / 2; room.add(q); })); }

  // ---- stools, and the boxes of balls behind the seats where the player has won
  const seats = machines.map(r => { const v = new THREE.Vector3(0, -EYE, 76).applyMatrix4(r.at); return [v.x, 0, v.z]; });
  many(upright(join([spun([[0, 0], [17, 0], [17.4, 0.6], [17, 1.4], [9, 2.6], [4, 3.6], [3, 5], [2.6, 7], [2.6, 39], [5, 41], [0, 41]], 36), spun([[10.6, 16.2], [11.6, 15.6], [12.6, 16.2], [12.6, 17], [11.6, 17.6], [10.6, 17]], 36), ...[0, 1, 2].map(i => new THREE.CylinderGeometry(0.55, 0.55, 9, 8).rotateZ(Math.PI / 2).translate(7, 0, 16.6).rotateZ(i * 2.0944))].map(loose))), steel, seats);
  many(upright(spun([[0, 41], [14.4, 41], [15.4, 41.6], [15.8, 43], [15.6, 45.4], [15.1, 46.2], [15.3, 46.9], [14.7, 47.7], [13.4, 48.4], [8, 49.3], [0, 49.6]], 40)), skin(P({ color: 0x8f1f2e, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5 }), 'leather', 1.6), seats);
  const shade = B({ map: radialTex([[0, 'rgba(0,0,0,.75)'], [0.55, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }); many(new THREE.PlaneGeometry(58, 58).rotateX(-Math.PI / 2), shade, seats.map(p => [p[0], 0.4, p[2]])); for (const z of zs) mesh(new THREE.PlaneGeometry(LONG + 130, 190).rotateX(-Math.PI / 2), shade).position.set(0, 0.3, z);
  const heap = (() => { // a layer of balls, 11 × 9.5 cm, repeated
    const w = 220, h = 190, px = 0.05, R = BALL_R, at = []; for (let j = -1; j < 11; j++) for (let i = -1; i < 11; i++) at.push([(i + (j & 1) / 2) * 1.1 + 0.55, j * 0.9526 + 0.476, (((i + 10) % 10 * 7 + (j + 10) % 10 * 13) % 5) * 0.05]);
    const z = field(w, h, px), hi = z.z; for (const [a, b, k] of at) for (let y = Math.max(0, Math.floor((b - R) / px)); y < Math.min(h, (b + R) / px); y++) for (let x = Math.max(0, Math.floor((a - R) / px)); x < Math.min(w, (a + R) / px); x++) { const d = R * R - (x * px - a) ** 2 - (y * px - b) ** 2; if (d > 0) hi[y * w + x] = Math.max(hi[y * w + x], Math.sqrt(d) + k); }
    const t = normalTex(z, { wrap: true, cm: 11 }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return M({ color: 0xdfe4ec, metalness: 1, roughness: 0.22, normalMap: t });
  })();
  const CR = 5, crates = new THREE.InstancedMesh(weld(rbox(34, 11, 0.9, 0, 5.5, 11.6, 0.4), rbox(34, 11, 0.9, 0, 5.5, -11.6, 0.4), rbox(0.9, 11, 24, -16.6, 5.5, 0, 0.4), rbox(0.9, 11, 24, 16.6, 5.5, 0, 0.4), rbox(33.4, 0.9, 23.4, 0, 0.6, 0, 0.3), rbox(35.4, 1.2, 0.9, 0, 10.6, 12.2, 0.4), rbox(35.4, 1.2, 0.9, 0, 10.6, -12.2, 0.4)), skin(P({ color: 0xffffff, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.2 }), 'mould', 1), machines.length * CR), fills = new THREE.InstancedMesh(sheet(33, 23, 11, 9.526).rotateX(-Math.PI / 2), heap, machines.length); crates.count = fills.count = 0; crates.frustumCulled = fills.frustumCulled = false; room.add(crates, fills);

  // ---- room
  const D = ROOM.z1 - ROOM.z0, mid = (ROOM.z0 + ROOM.z1) / 2, W = ROOM.x * 2, floor = carpet(), nap = fromPrint(floor.image, 42, 0.35); floor.wrapS = floor.wrapT = nap.normal.wrapS = nap.normal.wrapT = THREE.RepeatWrapping; nap.arm.dispose();
  mesh(sheet(W, D, 42).rotateX(-Math.PI / 2), M({ map: floor, normalMap: nap.normal, roughness: 0.95 })).position.set(0, 0, mid);
  const ceil = cover(120, 120, 3, (g, k) => { const ink = inker(g, k); ink('#0c0b12', 0.1); g.fillRect(0, 0, 120, 120); for (const x of [0, 60]) for (const y of [0, 60]) { ink('#1b1926', 0.7); box(g, x + 1.2, y + 1.2, 57.6, 57.6, 1.5); g.fill(); ink('#211f2d', 1); box(g, x + 5, y + 5, 50, 50, 1); g.fill(); } }, { depth: 2.4, soften: 2 }, { roughness: 0.85 }); mesh(ceil.sheet(W, D).rotateX(Math.PI / 2), ceil.mat).position.set(0, ROOM.h, mid);
  const troughs = []; for (const z of [200, 90, -110, -230, -450, -560]) for (let i = 0; i < 6; i++) troughs.push([-300 + i * 120, ROOM.h, z]); many(new THREE.PlaneGeometry(92, 13).rotateX(Math.PI / 2).translate(0, -1.2, 0), B({ color: 0xdfe4f2 }), troughs); many(sweep(rrect(-48, -8.5, 96, 17, 2), [[-1.6, 0], [-1.6, 2.2], [-0.8, 3], [0.9, 3], [1.8, 1.4], [1.8, 0]]).rotateX(Math.PI / 2), steel, troughs);
  const wall = cover(100, 300, 3, (g, k) => {
    const ink = inker(g, k); ink('#1c1428', 0.35); g.fillRect(0, 0, 100, 300); ink('#2c1d3c', 0.75); box(g, 5, 30, 90, 158, 2); g.fill(); ink('#22172f', 0.45); box(g, 9, 34, 82, 150, 1.5); g.fill(); ink('#2c1d3c', 0.75); box(g, 5, 206, 90, 66, 2); g.fill(); ink('#22172f', 0.45); box(g, 9, 210, 82, 58, 1.5); g.fill();
    ink('#3a2850', 0.95); g.fillRect(0, 192, 100, 6); g.fillRect(0, 14, 100, 5); ink('#15101c', 0.9); g.fillRect(0, 284, 100, 16); ink('#c9a24a', 1); g.fillRect(0, 199.5, 100, 0.9); g.fillRect(0, 11.6, 100, 0.8);
  }, { depth: 2.2, soften: 2 }, { roughness: 0.7 });
  for (const [w, x, z, ry] of [[W, 0, ROOM.z0, 0], [W, 0, ROOM.z1, Math.PI], [D, -ROOM.x, mid, Math.PI / 2], [D, ROOM.x, mid, -Math.PI / 2]]) { const q = mesh(wall.sheet(w, ROOM.h), wall.mat); q.position.set(x, ROOM.h / 2, z); q.rotation.y = ry; }
  many(weld(rbox(30, 300, 30, 0, 150, 0, 2.5, 3), rbox(36, 18, 36, 0, 9, 0, 1.5), rbox(35, 8, 35, 0, 293, 0, 1.5)), dark, [170, -170, -510].flatMap(z => [[-ROOM.x + 12, 0, z], [ROOM.x - 12, 0, z]]));
  { // posters in snap frames along the walls
    const ids = Object.keys(MODELS), spots = []; for (let i = 0; i < 9; i++) if (i % 3) for (const s of [-1, 1]) spots.push([s * (ROOM.x - 0.3), 154, 270 - i * 100, -s * Math.PI / 2]); for (const x of [-300, -200, 200, 300]) spots.push([x, 154, ROOM.z0 + 0.3, 0]);
    const prints = ids.map(id => { const t = tex(poster(MODELS[id], kinds.get(id).api.group.userData.boardCanvas), true, 8); return M({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.34, roughness: 0.4 }); }), paper = new THREE.PlaneGeometry(61, 91).translate(0, 0, 0.5); many(sweep(rrect(-31, -46, 62, 92, 1.4), [[-1.5, 0], [-1.5, 1.2], [-0.9, 1.9], [0.7, 1.9], [1.4, 0.9], [1.4, 0]]), steel, spots);
    ids.forEach((id, k) => { const at = spots.filter((_, i) => i % ids.length === k); if (at.length) many(paper, prints[k], at); });
  }
  { // prize counter at the far end: shelves of boxes behind it
    const z = ROOM.z0 + 60, front = mesh(kick.sheet(232, 60), kick.mat); front.position.set(0, 47, z + 20.2); mesh(layOut(rbox(236, 80, 40, 0, 40, z, 1.5)), dark); mesh(weld(rbox(244, 4, 50, 0, 88, z, 1.4), rbox(232, 3, 26, 0, 124, ROOM.z0 + 14, 0.8), rbox(232, 3, 26, 0, 160, ROOM.z0 + 14, 0.8)), wood);
    let s = 11; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647, bx = [], cs = []; for (const y of [125.5, 161.5]) for (let x = -110; x < 100;) { const w = 9 + rn() * 9, h = 9 + rn() * 15; bx.push(place(x + w / 2, y + h / 2, ROOM.z0 + 13, (rn() - 0.5) * 0.3).scale(new THREE.Vector3(w, h, 10 + rn() * 6))); cs.push(['#c23a3a', '#e6b13c', '#3a78c2', '#e9e4d2', '#3f9a6a', '#8a4fb0'][(rn() * 6) | 0]); x += w + 1.5; }
    const goods = many(rbox(1, 1, 1, 0, 0, 0, 0.05), P({ roughness: 0.35, clearcoat: 0.6 }), bx); cs.forEach((c, i) => goods.setColorAt(i, new THREE.Color(c)));
    const sign = piece(120, 22, 8, (g, k) => { const ink = inker(g, k); ink('#8f1f2e', 0.4); g.fillRect(0, 0, 120, 22); ink('#e9c46a', 0.8); g.lineWidth = 0.7; box(g, 2, 2, 116, 18, 2); g.stroke(); ink('#fff6dc', 1); write(g, '景品交換  PRIZES', 60, 11, 11, { max: 108 }); }, { depth: 1, thick: 1.6, bevel: 0.8, step: 0.9 }, { roughness: 0.35 }, 0.45); sign.position.set(0, 206, ROOM.z0 + 3); room.add(sign);
  }
  // the hall's name in standing letters on the first island
  const name = piece(236, 40, 5, (g, k) => { const ink = inker(g, k); ink('#ffffff', 1); if (k === 'color') { const q = g.createLinearGradient(0, 4, 0, 36); q.addColorStop(0, '#ffe9f8'); q.addColorStop(1, '#ff8fd6'); g.fillStyle = q; } write(g, 'PACHINKO', 118, 20, 35, { max: 228, spacing: 0.08 }); }, { depth: 0.4, thick: 5, bevel: 1.5, soften: 1, step: 0.9 }, { roughness: 0.62 }, 0.5); name.position.set(0, EYE + 74 + 17, 8); room.add(name);

  room.traverse(o => { if (o.isMesh) { roomy(o.material); if (o.material.blending === THREE.AdditiveBlending) fades(o.material); } }); machines.forEach(r => r.extra.traverse(o => { if (o.isMesh) roomy(o.material); }));

  // ---- what moves
  const balls = new THREE.InstancedMesh(ballGeo, mats.chrome, 420), one = new THREE.Matrix4(), rnd = (a, b) => a + Math.random() * (b - a), local = new THREE.Vector3(), corner = new THREE.Vector3(), ball = new THREE.Sphere(new THREE.Vector3(), 64), frustum = new THREE.Frustum(); balls.count = 0; balls.frustumCulled = false; root.add(balls);
  // The house plays every kind that the player is not at: a game of its own with an endless tray, that makes no sound and leaves no record
  const house = new Map(), quietly = f => { const was = [audio.on, track.off]; audio.on = false; track.off = true; try { return f(); } finally { [audio.on, track.off] = was; } };
  function demo(id) {
    let d = house.get(id); if (!d) { const purse = new Player(), g = new Game(MODELS[id], kinds.get(id).api, purse); purse.tray = 1e9; g.auto = rnd(0.35, 0.85); g.autoT = rnd(0, 1); house.set(id, d = { g, t: rnd(4, 12) }); kinds.get(id).game = g; }
    const k = kinds.get(id); if (k.game !== d.g) { k.game = d.g; d.g.attach(k.api); } return d;
  }
  // is the straight line from a to b blocked by an island?
  const HX = LONG / 2 + 3, HY = EYE + 74, HZ = 29;
  function behind(a, b, z) { let t0 = 0, t1 = 1; for (const [p, q, lo, hi] of [[a.x, b.x, -HX, HX], [a.y, b.y, 0, HY], [a.z, b.z, z - HZ, z + HZ]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; } let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } return true; }
  function inSight(r, cam) { // cam: in hall coordinates. An island is convex, so what hides all eight corners hides the machine
    if ((cam.z - r.pos.z) * Math.cos(r.ry) < -24 || !frustum.intersectsSphere(ball.set(local.set(0, -4, 6).applyMatrix4(r.group.matrixWorld), 64))) return false;
    for (const z of zs) { if (Math.abs(z - r.pos.z) < 30) continue; let all = true; for (let i = 0; i < 8 && all; i++) all = behind(cam, corner.set(i & 1 ? 26 : -26, i & 2 ? 52 : -54, i & 4 ? 30 : -24).applyMatrix4(r.at), z); if (all) return false; } return true;
  }
  let turn = 0, sight = '';
  const api = {
    root, room, machines, hits, EYE, base: null, moved: true, near: 175, // moved: other machines came into sight in the last update. near: from here on (cm) a machine is shown with all its triangles
    // the machine `rec` becomes the centre of the world: the hall is moved round it
    setBase(rec) { api.base = rec; root.rotation.y = -rec.ry; root.position.copy(rec.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), -rec.ry).negate(); root.updateMatrixWorld(true); },
    // the player takes the machine: its model shows their game from now on
    give(rec, game) { const k = kinds.get(rec.modelId); if (k.game !== game) { k.game = game; game.attach(k.api); } },
    // the rows of machines, and whether an island stands between two points (both in hall coordinates)
    rows: faces.map(([z, s]) => ({ z: z + s * DEEP, s, ry: s > 0 ? 0 : Math.PI })), blocked: (a, b) => zs.some(z => behind(a, b, z)),
    // alone: only this machine is to be seen. played: machines whose game is run by the caller, with their own balls on them
    update(dt, camera, alone, played) {
      camera.updateMatrixWorld(); const cam = root.worldToLocal(local.copy(camera.position)).clone(); frustum.setFromProjectionMatrix(one.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); room.visible = !alone; let n = 0;
      for (const r of machines) { r.group.visible = alone ? r === alone : inSight(r, cam); r.extra.visible = !alone; }
      const seen = machines.filter(r => r.group.visible), theirs = new Set(played.map(r => r.modelId)), now = seen.map(r => r.id).join(); api.moved = now !== sight; sight = now;
      const lit = []; if (!alone) quietly(() => { for (const id of new Set(seen.map(r => r.modelId))) if (!theirs.has(id)) { const d = demo(id); if ((d.t -= dt) < 0) { d.t = rnd(5, 14); d.g.auto = rnd(0.3, 0.9); } play(d.g, dt); if (d.g.disp) (d.g.disp.texture ? lit.push(d.g.disp) : d.g.disp.draw()); } });
      if (lit.length) lit[turn = (turn + 1) % lit.length].draw(); // one screen a frame is drawn anew
      for (const id of new Set(seen.map(r => r.modelId))) kinds.get(id).api.group.updateMatrixWorld(); for (const r of seen) r.copy.sync(!played.includes(r) && cam.distanceTo(r.pos) > api.near); crowd.done();
      if (!alone) for (const r of seen) { const g = kinds.get(r.modelId).game, m = g?.sim; if (!m || played.includes(r)) continue; for (let i = 0; i < m.n && n < 420; i++) { const s = m.br[i] / BALL_R; one.makeScale(s, s, s).setPosition(m.x[i], m.y[i], 0.07 + m.br[i]); balls.setMatrixAt(n++, one.premultiply(r.at)); } }
      balls.count = n; if (n) balls.instanceMatrix.needsUpdate = true;
    },
    // everything in sight at once (while loading), as from near or from far
    warm(far) { for (const r of machines) { r.group.visible = r.extra.visible = true; r.copy.sync(far); } crowd.done(); sight = ''; },
    // the player's record changed: counters (of one kind of machine, or all) and boxes of balls
    refresh(id) {
      let n = 0, f = 0; const c = new THREE.Color(), v = new THREE.Vector3(); for (const r of machines) {
        const s = record(r.modelId), k = Math.min(CR, Math.round(s.won / 1500)); if (!id || id === r.modelId) { counterFace(r.face.c.getContext('2d'), 328, 120, r, s); r.face.t.needsUpdate = true; }
        for (let i = 0; i < k; i++) { v.set((i % 2) * 0.8, i * 11.2 - EYE, 112 + (i % 3) * 0.7).applyMatrix4(r.at); crates.setMatrixAt(n, place(v.x, v.y, v.z, r.ry + (i % 2) * 0.05)); crates.setColorAt(n++, c.set(MODELS[r.modelId].pal.a)); if (i === k - 1) fills.setMatrixAt(f++, place(v.x, v.y + 9.6, v.z, r.ry + (i % 2) * 0.05)); }
      }
      crates.count = n; fills.count = f; crates.instanceMatrix.needsUpdate = fills.instanceMatrix.needsUpdate = true; if (crates.instanceColor) crates.instanceColor.needsUpdate = true;
    },
    // the hall is built anew when a machine is installed: give back what only this one used (not the machines)
    dispose() { const gone = o => { if (!o.isMesh) return; o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (!o.material.userData.cm) for (const k of ['map', 'emissiveMap', 'normalMap', 'aoMap', 'roughnessMap']) o.material[k]?.dispose(); o.material.dispose(); }; room.traverse(gone); for (const r of machines) r.extra.traverse(gone); balls.dispose(); crowd.dispose(); },
  };
  api.setBase(machines[0]); api.refresh(); return api;
}
