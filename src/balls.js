// Every steel ball on screen: the ones in play, those riding a tube, the cannon or the magnet, the next one waiting at the
// striker, and the tray, where balls that are bought or won drop in from the payout mouth.
import * as THREE from 'three';
import { BALL_R } from './physics.js';
import { ballGeo, mats, MOUTH } from './machine.js';
import { radialTex } from './art.js';
import { pathPoint } from './gimmicks.js';

const IN_PLAY = 680, IN_TRAY = 1700, FALL = 0.42; // the sim holds 600 balls at most; a tray has about 1690 places; seconds a ball takes to drop in
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q0 = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), sz = new THREE.Vector3(), tint = new THREE.Color();
// what a kind of ball looks like (board.matter → look): its colour. Bubbles are see-through and drawn on their own
const LOOKS = { steel: '#ffffff', lead: '#59606e', gold: '#ffc95e', copper: '#ff9a68', ice: '#bfe8ff', ruby: '#ff4a5a', blue: '#8fe0ff', rose: '#ffa6d2', dark: '#2a2d38', bubble: '#ffffff' };
// hot steel: dull red from about a quarter of the heat, yellow-white at the most
function glowing(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float heat; varying float vHeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = heat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeat;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat hot = smoothstep( 0.12, 1.0, vHeat ); totalEmissiveRadiance += vec3( 1.9, 0.9 * hot * hot + 0.05, 0.34 * hot * hot * hot ) * hot * 1.15; diffuseColor.rgb *= 1.0 - 0.7 * hot;');
  }; return m;
}
// a soap bubble: clear in the middle, bright at the rim, with bands of colour where the film is thicker
const film = () => {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.05, transparent: true, specularIntensity: 1, envMapIntensity: 1.5, depthWrite: false });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ); vec3 bands = 0.55 + 0.45 * cos( 6.2832 * ( rim * 1.5 + 0.35 * sin( normal.y * 3.0 + normal.x * 2.0 ) + vec3( 0.0, 0.34, 0.67 ) ) );
    float shine = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ), skin = 0.07 + 0.75 * pow( rim, 2.4 ); outgoingLight = ( outgoingLight * 1.5 + bands * skin * 1.15 ) / max( 0.05, min( 1.0, skin + shine * 1.5 ) ); diffuseColor.a = min( 1.0, skin + shine * 1.5 );
    #include <opaque_fragment>`); }; return m;
};

export function makeBallView() {
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; };
  const steel = glowing(mats.chrome.clone()), soap = film(); // their own reflections: see setEnv
  const play = inst(ballGeo, steel, IN_PLAY), tray = inst(ballGeo, mats.chrome, IN_TRAY), bubbles = inst(ballGeo, soap, 160), hot = new THREE.InstancedBufferAttribute(new Float32Array(IN_PLAY), 1); play.geometry = ballGeo.clone(); play.geometry.setAttribute('heat', hot); play.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(IN_PLAY * 3).fill(1), 3); bubbles.renderOrder = 4; for (const m of [play, tray]) m.castShadow = m.receiveShadow = true;
  // soft contact shadow on the board under each ball in play (the real shadow comes from the key light)
  const under = inst(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(0,0,0,.5)'], [0.5, 'rgba(0,0,0,.22)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }), IN_PLAY);
  const root = new THREE.Group(); root.add(play, tray, under, bubbles); root.visible = false;
  let lying = 0, falling = [], feed = 1; // tray: balls at rest fill the slots from the bottom, falling ones take the next slots in order
  const put = (mesh, i, x, y, z, rx, ry, rz, s = 1, w = 0) => { q.setFromEuler(eu.set(rx, ry, rz)); m4.compose(p.set(x, y, z), q, s === 1 ? one : sz.setScalar(s)); if (w) for (let k = 0; k < 12; k += 4) { m4.elements[k] *= 1 + w; m4.elements[k + 1] *= 1 - w; } mesh.setMatrixAt(i, m4); }; // w: squashed (above 0) or stretched
  const jolt = t => 0.3 * Math.exp(-8 * t) * Math.sin(34 * t); // it has just changed its size: it wobbles like jelly
  return {
    root, play,
    // what the balls in play mirror: the studio in front of them and this machine's board behind them
    setEnv(tex) { steel.envMap = soap.envMap = tex; steel.needsUpdate = soap.needsUpdate = true; },
    // sitting down: the tray is as it was, nothing falls
    reset(player, slots) { lying = Math.min(player.tray, slots.length, IN_TRAY); falling = []; feed = 1; },
    update(dt, sim, player, api, onLand) {
      const L = api.layout.launch, C = play.instanceColor.array, odd = sim.odd; let n = 0, b = 0, dyed = false, waiting = player.tray >= 1;
      for (let i = 0; i < sim.n && n < IN_PLAY; i++) { // rolling: the ball turns as it travels, so its scratches and highlights move
        const x = sim.x[i], y = sim.y[i], r = sim.br[i], k = 1 / r, s = r / BALL_R, z = 0.07 + r, look = odd ? sim.matter[sim.form[i]].look ?? 'steel' : 'steel';
        if (look === 'bubble') { if (b < 160) put(bubbles, b++, x, y, z, 0, 0, sim.rot[i] * 0.2, s, 0.05 * Math.sin(sim.time * 9 + i * 2) + jolt(sim.made[i])); continue; }
        put(play, n, x, y, z, -y * k, x * k, sim.rot[i], s, odd && sim.made[i] < 0.5 ? jolt(sim.made[i]) : 0); if (hot.array[n] !== sim.heat[i]) { hot.array[n] = sim.heat[i]; hot.needsUpdate = true; } tint.set(LOOKS[look] ?? look); if (C[n * 3] !== tint.r || C[n * 3 + 1] !== tint.g || C[n * 3 + 2] !== tint.b) { tint.toArray(C, n * 3); dyed = true; }
        m4.compose(p.set(x + 0.12 * s, y - 0.16 * s, 0.04), q0, s === 1 ? one : sz.setScalar(s)); under.setMatrixAt(n++, m4);
        if (Math.abs(x - L.x) < 1.6 && Math.abs(y - L.y) < 1.6) waiting = false;
      }
      const rolling = n; under.count = n; bubbles.count = b; if (b) bubbles.instanceMatrix.needsUpdate = true;
      for (const w of sim.pending) if (w.path && n < IN_PLAY) { const u = 1 - Math.max(0, w.t) / w.dur; pathPoint(w.path, u, p); put(play, n++, p.x, p.y, p.z, u * 20, u * 14, 0); }
      feed = waiting ? Math.min(1, feed + dt * 5) : 0; if (waiting && n < IN_PLAY) put(play, n++, L.x, L.y, 0.62 - (1 - feed) * 1.5, 0, 0, feed * 3); // rolls out of the feed hole onto the striker
      play.count = n; for (let i = rolling; i < n; i++) { if (hot.array[i]) { hot.array[i] = 0; hot.needsUpdate = true; } if (C[i * 3] !== 1 || C[i * 3 + 1] !== 1 || C[i * 3 + 2] !== 1) { C.fill(1, i * 3, i * 3 + 3); dyed = true; } } if (dyed) play.instanceColor.needsUpdate = true;
      const slots = api.slots, want = Math.min(player.tray, slots.length, IN_TRAY);
      for (let have = lying + falling.length; have > want; have--) if (falling.length) falling.pop(); else lying--;
      while (lying + falling.length < want) falling.push({ t: -Math.random() * 0.03, x: MOUTH.x + (Math.random() - 0.5) * MOUTH.w, spin: Math.random() * 6 });
      for (const f of falling) f.t += dt; let landed = 0; while (falling.length && (falling[0].t >= FALL || falling.length > 160)) { falling.shift(); lying++; landed++; } if (landed) onLand?.(landed);
      for (let i = 0; i < lying; i++) { const s = slots[i]; put(tray, i, s[0], s[1], s[2], i * 1.7, i * 2.3, i); }
      falling.forEach((f, j) => { const s = slots[lying + j], u = Math.max(0, f.t / FALL); put(tray, lying + j, f.x + (s[0] - f.x) * u, MOUTH.y + (s[1] - MOUTH.y) * u * u + 1.1 * u * (1 - u), MOUTH.z + (s[2] - MOUTH.z) * u, u * 9, f.spin, u * 5); });
      tray.count = lying + falling.length; for (const m of [play, tray, under]) m.instanceMatrix.needsUpdate = true;
    },
  };
}
