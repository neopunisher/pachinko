// What a future machine does to the room: it is asked for in machine.json with show: { scene: 'void' }. One scene floats round the machine
// at the seat, with haze, smoke, moving lights, lasers and sparks; the cabinet itself hovers, shakes and turns over.
//   update(dt, …) every frame   cue(name, data) news from the rules (game.js: orbit, win, round, over, roll, swallow, …)
//   pose(rec) how the cabinet stands   quake(camera) shakes the eye while a frame is drawn   on: the player can switch it all off (X)
import { standing, stepAside } from './aside.js';
import * as THREE from 'three';
import { Haze, BEAMS, GLOWS } from './haze.js';
import { makeSmoke } from './smoke.js';
import { makeRibbons, makeSparks, makeRig } from './light.js';
import { makeMirror } from './mirror.js';
import voidScene from './void.js';
import harpScene from './harp.js';
import forgeScene from './forge.js';
import scaleScene from './scale.js';
import meadowScene from './meadow.js';
import athanorScene from './athanor.js';
import loungeScene from './lounge.js';
import summitScene from './summit.js';
import glacierScene from './glacier.js';
import squareScene from './square.js';
export const SCENES = { void: voidScene, harp: harpScene, forge: forgeScene, scale: scaleScene, meadow: meadowScene, athanor: athanorScene, lounge: loungeScene, summit: summitScene, glacier: glacierScene, square: squareScene };
const PIVOT = -10, TAU = Math.PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const HEADS = [{ x: -86, y: 46, z: -44 }, { x: -58, y: 46, z: -44 }, { x: -33, y: 46, z: -44 }, { x: 33, y: 46, z: -44 }, { x: 58, y: 46, z: -44 }, { x: 86, y: 46, z: -44 }, { x: -76, y: -50, z: -40, up: 1 }, { x: 76, y: -50, z: -40, up: 1 }];

export function makeShow({ scene, camera, renderer, depth, envs, roomEnv }) {
  const haze = new Haze(camera, depth), smoke = makeSmoke(renderer), ribbons = makeRibbons(), sparks = makeSparks(ribbons), rig = makeRig(envs.modern, HEADS), root = new THREE.Group(), built = new Map(), ease = (v, to, dt, k) => v + (to - v) * (1 - Math.exp(-dt * k));
  const mirror = makeMirror(renderer, envs.modern); root.add(rig.root, ribbons.mesh); root.visible = false; scene.add(root); smoke.clear();
  let now = null, power = 0, near = 0, jolt = 0, joltT = 1, glows = 0, beams = 0; const u = haze.u, m = new THREE.Matrix4(), spinM = new THREE.Matrix4(), v = V3(), kept = V3(), stand = { angle: 0, turn: 0, x: 0, y: 0, lift: 0, c: 1, s: 0 }, room = { c: [new THREE.Color(), new THREE.Color(), new THREE.Color()], k: [420, 420, 700] };
  // what a scene works with
  const S = {
    eye: camera.position,
    t: 0, power: 0, win: 0, tense: 0, roll: 0, n: 0, need: 0, big: null, hole: { x: 0, y: 0 }, stand, smoke, sparks, ribbons, pullSparks: 0, pullAt: V3(), game: null, sim: null, air: u, // air: the settings of haze.js (fogC, airC …)
    // a point of the board, or of the cabinet, in the room
    board(x, y, z, to) { return to.set(x, y, z).applyMatrix4(m); }, stood(x, y, z, to) { return to.set(x, y, z).applyMatrix4(m); }, tray(to) { return S.stood(0, -27, 22, to); },
    glow(x, y, z, c, k) { if (glows < GLOWS) { u.gp.value[glows].set(x, y, z); u.gc.value[glows++].copy(c).multiplyScalar(k); } },
    // a beam that belongs to no moving head
    beam(x, y, z, dx, dy, dz, c, k, a = 0.08, r = 1.5, rays = 0, spin = 0) { if (beams < BEAMS) { u.bp.value[beams].set(x, y, z); u.bd.value[beams].set(dx, dy, dz).normalize(); u.bc.value[beams].copy(c).multiplyScalar(k); u.ba.value[beams++].set(a, r, rays, spin); } },
    laser(a, b, c, k = 1, w = 0.14) { ribbons.add(a.x, a.y, a.z, b.x, b.y, b.z, c, k * S.power, w, 1); },
    heads(f) { rig.units.forEach((q, i) => { const o = f(i, q.h.x, q); rig.aim(S.dt, i, o.to, o.c, o.k * S.power, o.follow ?? 4); if (q.k > 0.01) S.beam(q.at.x + q.d.x * 4, q.at.y + q.d.y * 4, q.at.z + q.d.z * 4, q.d.x, q.d.y, q.d.z, q.c, q.k, o.a ?? 0.06, 2.4, o.rays ?? 0, o.spin ?? 0); }); },
    lamps(c, k) { for (let i = 0; i < 3; i++) { room.c[i].copy(c[i]); room.k[i] = k[i]; } },
    // the room shakes for a while (cm)
    shake(k, time = 1) { if (!calm.matches && k > jolt * joltT) { jolt = k; joltT = 1; S.joltFor = time; } }, joltFor: 1,
  };
  const pull = (s, dt) => { if (!S.pullSparks) return; v.subVectors(S.pullAt, s.p); const d = v.length() || 1; s.v.addScaledVector(v, S.pullSparks * dt / d); if (Math.abs(s.p.x) < 28 && s.p.z < 4) s.life = 0; }; // (what reaches the cabinet is gone)
  const make = model => {
    const o = SCENES[model.manifest.show.scene]({ env: envs.modern, pal: model.pal, model, show: model.manifest.show, S }); if (o.under) { o.under.matrixAutoUpdate = false; o.root.add(o.under); } o.root.traverse(q => { for (const w of [q.material].flat()) if (w) w.fog = false; if (q.isMesh) q.castShadow = q.receiveShadow = false; });
    built.set(model.id, Object.assign(o, { id: model.id, room: o.reflect ? roomEnv(o.reflect) : null, aside: o.stepAside ? standing(o.root, o.under) : null })); return o;
  };
  const api = {
    haze, S, mirror, roomNow: () => now?.room, on: true, room, get power() { return power; }, get stand() { return stand; }, wide: 0, get plinth() { return now?.plinth ?? true; }, calm,
    // behind the loading screen, so that nothing is made in the middle of a walk: build these machines' rooms (what comes back is to be compiled with the hall) …
    prepare(models) { const g = new THREE.Group(), flat = new THREE.PlaneGeometry(1, 1); if (!api.on) return g; for (const m of models) if (m.manifest?.show && !built.has(m.id)) g.add(make(m).root); if (built.size) for (const q of [haze.airQ, haze.blurQ, haze.layQ, ...smoke.quads]) g.add(new THREE.Mesh(flat, q.material)); return g; },
    // … and draw each of them once
    warm(draw) { for (const o of built.values()) { now = o; root.add(o.root); power = 1; api.update(1 / 240, { time: 0 }); draw(); o.root.removeFromParent(); } now = null; power = 0; api.update(0, { time: 0 }); smoke.clear(); sparks.clear(); },
    // the machine the player sits down at, or null
    dress(model) {
      const id = model?.manifest?.show && api.on ? model.id : null; if (now && now.id === id) return; if (now) now.root.removeFromParent(); now = null; if (!id) return;
      now = built.get(id) ?? make(model); root.add(now.root); rig.root.visible = now.rig !== false; smoke.clear(); sparks.clear(); Object.assign(S, { win: 0, tense: 0, roll: 0, n: 0 }); const a = { air: 0.0009, fog: 0.012, smokeK: 0.03, ...now.air }; for (const k in a) if (u[k]) a[k].isColor ? u[k].value.copy(a[k]) : (u[k].value = a[k]); Object.assign(smoke.law, now.law ?? { x: 420, y: 30, z: 0.35, w: 1.2 }); u.fireK.value = haze.lay.fireK.value = now.fireK ?? 0;
    },
    cue(name, e) { if (name === 'orbit') { S.n = e.n; S.need = e.of; } if (now && power > 0) now.cue?.(name, S, e); },
    update(dt, { alone, game, time }) {
      const want = !!(alone && now && now.id === alone.modelId && api.on); power = want ? Math.min(1, power + dt / 0.9) : Math.max(0, power - dt / 0.16); root.visible = haze.enabled = power > 0; S.power = power; S.t = time; S.dt = dt;
      const sim = alone && game ? game.sim : null, fx = game?.mach?.fx, turn = sim && !calm.matches ? sim.turn : 0; S.game = game; S.sim = sim; S.big = sim ? game.big : null; S.roll = ease(S.roll, sim && game.roll ? 1 : 0, dt, 2.2); S.win = ease(S.win, sim && game.big ? 1 : 0, dt, 3); S.tense = ease(S.tense, sim && !game.big ? Math.min(1, (fx?.reach ?? 0) * 0.7) : 0, dt, 3); if (sim && game.hole) { S.hole.x = game.hole.x; S.hole.y = game.hole.y; }
      // the cabinet: it hovers, turns with the sim and is pushed by its quakes
      stand.turn = turn; stand.angle = sim ? turn : stand.angle + (Math.round(stand.angle / TAU) * TAU - stand.angle) * (1 - Math.exp(-dt * 12)); const up = (now?.hover ?? 0) * power; const over = Math.sin(stand.angle / 2) ** 2; stand.lift = up ? up + Math.sin(time * 0.9) * 0.55 * power : 0; near += ((api.close ? 1 : 0) - near) * (1 - Math.exp(-dt * 5)); const mid = PIVOT + (0.3 - PIVOT) * near, far = over * (1 - near); stand.lift -= far * 9; // (upside down its heavy foot is on top: it moves down and back, to stay in the picture. Seen close up it turns round the middle of the board instead)
      stand.x = (sim?.sway.x ?? 0) * 1.6; stand.y = stand.lift + (sim?.sway.y ?? 0) * 1.6 + (calm.matches ? 0 : (now?.hop ?? 0) * power); /* hop: it jumps to the music */ stand.c = Math.cos(stand.angle); stand.s = Math.sin(stand.angle); api.wide = Math.min(1, Math.abs(stand.s) * 3 + (stand.c < 0 ? 1 : 0) + up / 6);
      m.makeRotationZ(stand.angle).setPosition(stand.x - (-stand.s * mid), stand.y + mid - stand.c * mid, -17 * far);
      const mx = stand.x + stand.s * (mid - PIVOT), my = stand.y + mid - stand.c * (mid - PIVOT); // where the cabinet's own middle is now, for the smoke
      jolt = Math.max(0, jolt); joltT = Math.max(0, joltT - dt / (S.joltFor || 1)); glows = beams = 0; mirror.show(now?.room, power * power, now?.shine ?? 1); if (power <= 0) { smoke.puffs = 0; return; }
      S.pullSparks = 0; now?.lights(S); now?.update(dt, S); if (now?.aside) stepAside(now.aside, camera.position, dt); if (now?.under) { now.under.matrix.copy(m); now.under.matrixWorldNeedsUpdate = true; }
      rig.flares(camera.position); sparks.update(dt, time, pull); ribbons.uniforms.tall.value = renderer.domElement.height; ribbons.done(time);
      for (const q of [u, haze.lay]) { q.t.value = time % 600; q.power.value = power; q.cab.value.set(stand.c, stand.s, mx, my); } u.glows.value = glows; u.beams.value = beams;
      smoke.step(dt, { c: stand.c, s: stand.s, x: mx, y: my }, sim && !calm.matches ? sim.turnV * 1.15 : 0); u.tDye.value = haze.lay.tDye.value = smoke.texture;
    },
    // in: the matrix of a machine at rest. out: as it stands now
    pose: (at, to) => to.multiplyMatrices(at, m), inverse: to => to.copy(m).invert(),
    // the eye shakes with the room, but only while the frame is drawn
    quake(camera, time) { kept.copy(camera.position); const k = joltT > 0 ? jolt * joltT * joltT : 0; if (k > 0.001) { camera.position.x += k * (Math.sin(time * 61) * 0.6 + Math.sin(time * 37 + 1) * 0.5); camera.position.y += k * (Math.sin(time * 53 + 2) * 0.6 + Math.sin(time * 41) * 0.4); camera.updateMatrixWorld(); } }, still(camera) { camera.position.copy(kept); camera.updateMatrixWorld(); },
    drop(id) { const o = built.get(id); if (!o) return; if (now === o) { o.root.removeFromParent(); now = null; } o.dispose?.(); o.room?.dispose(); built.delete(id); },
  };
  return api;
}
