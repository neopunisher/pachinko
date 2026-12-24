// GRAVITON ZERO: the machine floats over a sheet of bent space between two gyroscopes. The more balls circle its black hole, the faster
// they run; a supernova blows them apart, the balls of the tray drift off into the room, and it all finds its way back together.
import * as THREE from 'three';
import { ballGeo, mats, BOTTOM } from '../machine.js';
import { gear, hoop, pins, bearing, turbine, rock, weld, metals, glowing, noise3, TAU, V3 } from './works.js';
import { spun, layOut } from '../relief.js';
const mix = (a, b, k) => a + (b - a) * k, soft = u => u * u * (3 - 2 * u);

function gyroscope(M, side, pal) {
  const root = new THREE.Group(), add = (g, m, to) => { const q = new THREE.Mesh(g, m); to.add(q); return q; }, group = to => { const g = new THREE.Group(); to.add(g); return g; };
  const A = group(root), B = group(root), C = group(B), D = group(C), lamp = glowing(pal.b, 0.8), hot = glowing(pal.c, 0.9);
  add(weld([gear(80, 20, 2, { bore: 17.1, tooth: 0.95 })]), M.dark, A); add(weld([hoop(18.5, 17.5, 2.7)]), M.brass, A); add(pins(40, 18.75, 0.17, 2.5), M.steel, A);
  add(weld([hoop(14.9, 12.7, 1.7, 30, 0.3)]), M.steel, B); add(weld([bearing(15.9, 1.35, 2.6), bearing(15.9, 1.35, 2.6).rotateZ(Math.PI)]), M.brass, B); add(weld([hoop(14.98, 14.72, 0.5)]), lamp, B);
  add(weld([hoop(11.2, 9.7, 1.1, 60, 0.17)]), M.dark, C); add(weld([bearing(11.9, 1.05, 2.2).rotateZ(Math.PI / 2), bearing(11.9, 1.05, 2.2).rotateZ(-Math.PI / 2)]), M.brass, C); add(weld([hoop(9.72, 9.5, 0.36)]), hot, C);
  add(turbine(8.2, 2.3, 13, 2.2), M.copper, D); add(weld([spun([[0, 4.6], [0.5, 4.4], [0.75, 3.4], [0.75, -3.4], [0.5, -4.4], [0, -4.6]], 20)]), M.steel, D); const core = add(new THREE.SphereGeometry(1.55, 32, 20), glowing('#ffffff', 1), D);
  const small = [40, 158, 270].map((deg, i) => { const g = group(root), n = [15, 19, 13][i], r = 20 * n / 80, a = (side > 0 ? deg : 180 - deg) * Math.PI / 180, d = 20 + r - 1.0; g.position.set(Math.cos(a) * d, Math.sin(a) * d, 0); const wheel = add(weld([gear(n, r, 2.2, { bore: 0.6, spokes: 5, tooth: 0.95, rim: 0.5, hub: 1.3 })]), M.brass, g), motor = add(weld([spun([[0, -1.6], [1.5, -1.6], [1.75, -1.8], [1.75, -5.6], [1.45, -6], [0.6, -6.1], [0, -6.1]], 24), spun([[0, 2.0], [0.35, 2], [0.5, 1.8], [0.5, -1.8], [0, -1.8]], 16)]), M.black, g); return { g, wheel, n, a, at: g.position.clone() }; });
  let turn = side * 0.4, tumble = side, spin = 0, roll = 0.6; return {
    root, core, lamp, hot, update(dt, t, v, burst) { // v: how fast it runs, 1 at rest · burst: 0 whole, 1 blown apart
      turn += dt * 0.16 * v * side; tumble += dt * 0.42 * v; roll += dt * 0.61 * v * side; spin += dt * 2.6 * v; const b = soft(burst);
      A.rotation.z = turn; A.position.z = -b * 16; A.rotation.x = b * 0.5; B.rotation.y = tumble; B.position.z = b * 7; B.scale.setScalar(1 + b * 0.24); C.rotation.x = roll; D.rotation.z = spin; D.position.z = b * 12;
      for (const q of small) { q.wheel.rotation.z = -turn * 80 / q.n + (q.a * (1 + 80 / q.n)) + Math.PI / q.n; q.g.position.copy(q.at).multiplyScalar(1 + b * 0.55); q.g.position.z = Math.sin(q.n) * b * 22; q.g.rotation.x = b * q.n * 0.13; }
    },
  };
}

export default function build({ env, pal }) {
  const root = new THREE.Group(), M = metals(env), v = V3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(), one = V3(1, 1, 1), e = new THREE.Euler(), ca = new THREE.Color(pal.b), cb = new THREE.Color(pal.a), cc = new THREE.Color(pal.c), white = new THREE.Color(1, 1, 1), warm = new THREE.Color('#ffd9a8');
  const twins = [-1, 1].map(k => { const g = gyroscope(M, k, pal); g.root.position.set(k * 58, -5, -16); g.root.rotation.y = -k * 0.42; root.add(g.root); return g; });
  // the sheet of space: a grid that sags under the machine
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(640, 460, 160, 116).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { t: { value: 0 }, lift: { value: 1 }, pull: { value: 1 }, k: { value: 0 }, wave: { value: 9 }, ca: { value: ca }, cb: { value: cb } },
    vertexShader: `uniform float pull, wave, t; varying vec2 p; varying float d; void main() { vec3 q = position; q.z -= 60.0; p = q.xz; d = length( vec2( q.x, ( q.z + 6.0 ) * 1.1 ) ); q.y = -57.0 - 21.0 * pull / ( 1.0 + d * d / 2300.0 ) + 7.0 * exp( - pow( ( d - wave * 150.0 ) / 16.0, 2.0 ) ) * smoothstep( 1.6, 0.2, wave ); gl_Position = projectionMatrix * viewMatrix * vec4( q, 1.0 ); }`,
    fragmentShader: `uniform float t, k, wave, lift; uniform vec3 ca, cb; varying vec2 p; varying float d; float line( float x ) { float f = abs( fract( x ) - 0.5 ), w = fwidth( x ); return smoothstep( 0.5 - max( 0.022, w ), 0.5, f ) * smoothstep( 0.7, 0.2, w ); }
      void main() { vec2 g = p / 11.0; float l = max( line( g.x ), line( g.y ) ), far = smoothstep( 330.0, 40.0, d ), ring = exp( - pow( ( d - wave * 150.0 ) / 12.0, 2.0 ) ) * smoothstep( 1.6, 0.2, wave ), run = smoothstep( 0.93, 1.0, sin( d * 0.09 + t * 2.2 ) ); vec3 c = mix( ca, cb, smoothstep( 20.0, 190.0, d ) ) * l * ( 0.17 + 0.16 * run + ring * 1.4 ) * far + ca * ring * 0.10 + vec3( 0.006, 0.006, 0.016 ) * far + ca * exp( - d * d / 900.0 ) * 0.34 * lift; gl_FragColor = vec4( c, k * smoothstep( 340.0, 210.0, d ) ); }` })); sheet.renderOrder = -1; sheet.frustumCulled = false; root.add(sheet);
  // rocks and lost balls that have been circling the machine for years, all of them behind it
  const stones = [0, 1, 2].map(i => { const n = [9, 8, 7][i], g = new THREE.InstancedMesh(rock(i * 7.3 + 1), M.rock, n); g.frustumCulled = false; root.add(g); return g; }), rnd = (() => { let z = 11; return () => (z = (z * 16807) % 2147483647) / 2147483647; })();
  const field = stones.flatMap((g, i) => Array.from({ length: g.count }, (_, k) => ({ g, k, a: rnd() * TAU, r: 74 + rnd() * 62, y: (rnd() - 0.45) * 74, size: 1.4 + rnd() ** 2.5 * 6.5, w: 0.012 + rnd() * 0.03, sx: rnd() * 2 - 1, sy: rnd() * 2 - 1 }))), lost = Array.from({ length: 70 }, () => ({ a: rnd() * TAU, r: 62 + rnd() * 26, y: rnd() - 0.5, w: 0.05 + rnd() * 0.05 })), balls = new THREE.InstancedMesh(ballGeo, mats.chrome, 150); balls.frustumCulled = false; root.add(balls);
  const free = Array.from({ length: 80 }, () => ({ on: 0, p: V3(), v: V3(), r: V3() })); let burst = 0, back = 0, speed = 1, wave = 9, drawn = 0;
  // the engines that hold the cabinet up: they are part of it, and turn over with it
  const under = new THREE.Group(), jets = [-15, 15].map(x => { const g = new THREE.Group(); g.position.set(x, BOTTOM - 0.4, -2); under.add(g); g.add(new THREE.Mesh(weld([spun([[2.6, 1.2], [6.4, 1.2], [6.8, 0.8], [6.8, -0.4], [6.2, -1.6], [5.6, -2.2], [5.2, -2.2], [4.9, -1.2], [2.6, -0.4]], 48).rotateX(-Math.PI / 2)]), M.dark)); g.add(new THREE.Mesh(weld([hoop(6.95, 6.6, 0.5).rotateX(Math.PI / 2)]), M.brass)); const lens = new THREE.Mesh(new THREE.CircleGeometry(5, 40).rotateX(Math.PI / 2).translate(0, -1.3, 0), glowing(pal.b, 1)); lens.material.side = THREE.DoubleSide; g.add(lens); return { g, lens }; });
  const tray = V3(), hole = V3(), to = V3();
  return {
    root, under, hover: 3.4, air: { air: 0.0011, fog: 0.010, fogC: ca, airC: new THREE.Color(0.006, 0.006, 0.016), smokeA: new THREE.Color('#8d9ad8'), smokeB: new THREE.Color('#ff9b5c'), smokeK: 0.075 }, plinth: false,
    cue(name, S) { if (name === 'win') { burst = 1; back = 0; wave = 0; S.shake(1.2, 1.5); S.board(S.hole.x, S.hole.y, 3, hole); for (let i = 0; i < 260; i++) { const a = rnd() * TAU, u = rnd() * 2 - 1, r = Math.sqrt(1 - u * u), k = 70 + rnd() * 190; S.sparks.emit(hole.x, hole.y, hole.z, Math.cos(a) * r * k, Math.sin(a) * r * k, u * k * 0.7 + 20, { life: 0.9 + rnd() * 1.8, c: rnd() < 0.4 ? cc : rnd() < 0.5 ? ca : white, w: 0.1 + rnd() * 0.16, k: 0.9, drag: 1.4 }); } S.tray(tray); for (const f of free) { f.on = 1 + rnd() * 1.2; f.p.set(tray.x + (rnd() - 0.5) * 32, tray.y + rnd() * 3, tray.z + (rnd() - 0.5) * 12); f.v.set((rnd() - 0.5) * 30, 34 + rnd() * 46, (rnd() - 0.5) * 26); f.r.set(rnd() * 6, rnd() * 6, 0); } }
      else if (name === 'over') back = 0.001; else if (name === 'roll' || name === 'upright') { wave = 0; S.shake(0.7, 1.1); } },
    lights(S) { // where the moving heads look, and the colour of the room's three lamps
      const { t, win, tense, roll } = S, near = Math.max(win, tense * 0.8); S.board(S.hole.x, S.hole.y, 0, hole);
      S.heads((i, x) => { const a = t * (0.21 + win * 0.75) + i * 1.9; to.set(x * 0.72 + Math.sin(a) * 34, -46 + Math.cos(a * 0.7) * 22, -8 + Math.cos(a * 1.1) * 26); if (win > 0.02) to.lerp(v.set(Math.sin(t * 1.7 + i * 1.05) * 80, -20 + Math.cos(t * 1.3 + i * 2.1) * 55, -20), win * 0.8); to.lerp(hole, tense * 0.7 * (1 - win)); return { to, c: win > 0.3 ? [ca, cc, cb][(i + Math.floor(t * 1.6)) % 3] : i % 2 ? ca : cb, k: 0.42 + 0.5 * near + 0.25 * roll, a: 0.055 + 0.03 * win, rays: win > 0.3 ? 5 : 0, spin: t * 1.4 }; });
      S.lamps([cb, ca, white], [420 + 160 * Math.sin(t * 1.1) + win * 900 * (0.6 + 0.4 * Math.sin(t * 5)), 460 + 160 * Math.cos(t * 0.9) + win * 900 * (0.6 + 0.4 * Math.cos(t * 5)), 620]);
    },
    update(dt, S) {
      const { t } = S, n = S.need ? S.n / S.need : 0; speed += ((S.win > 0.3 ? 7 : 1 + n * n * 6 + S.roll * 3) - speed) * Math.min(1, dt * 1.6); if (back) back += dt; burst = S.big ? Math.min(1, burst + dt * 3) * (0.9 + 0.1 * Math.sin(t * 3)) : Math.max(0, burst - dt * 0.38); wave = Math.min(9, wave + dt * 1.05);
      twins.forEach((g, i) => { g.root.position.y = -5 + Math.sin(t * 0.6 + i * 2.4) * 1.6; g.update(dt, t, speed, burst); const k = 0.6 + 0.3 * Math.sin(t * 3 + i) + n * 0.9 + S.win; g.core.material.color.copy(warm).multiplyScalar(k * 0.9); g.lamp.color.copy(ca).multiplyScalar(0.35 + n * 0.8); g.hot.color.copy(cc).multiplyScalar(0.3 + n * 0.8); v.copy(g.root.position); S.glow(v.x, v.y, v.z, n > 0.55 ? cc : ca, 0.5 + n * 1.2 + S.win * 1.5); });
      const U = sheet.material.uniforms; U.t.value = t % 600; U.k.value = S.power; U.wave.value = wave; U.pull.value = 1 + n * 0.55 + S.win * 0.8 - S.roll * 0.5; U.lift.value = 1 + S.roll;
      for (const f of field) { const a = f.a + t * f.w * (1 + S.win * 2), r = f.r + burst * 26; q.setFromEuler(e.set(t * 0.13 * f.sx + f.a, t * 0.17 * f.sy, f.r)); f.g.setMatrixAt(f.k, m4.compose(v.set(Math.cos(a) * r, f.y + Math.sin(a * 2 + f.r) * 4, -78 - Math.abs(Math.sin(a)) * 60), q, s.setScalar(f.size))); } for (const g of stones) g.instanceMatrix.needsUpdate = true;
      let c = 0; for (const o of lost) { const a = o.a + t * o.w * (1 + n * 2), x = Math.cos(a) * o.r, z = Math.sin(a) * o.r * 0.55 - 74; balls.setMatrixAt(c++, m4.compose(v.set(x, 6 + x * 0.24 + o.y * 7, z), q.identity(), one)); }
      // the balls that left the tray: they drift round the machine, until the jackpot is over and the tray calls them back
      S.board(S.hole.x, S.hole.y, 26, hole); S.tray(tray); for (const f of free) { if (f.on <= 0) continue; if (!back) { v.subVectors(f.p, hole); const d = v.length() || 1; f.v.addScaledVector(v, -dt * (d > 44 ? 0.9 : -0.35)); f.v.x += (-v.y / d * 26 * dt) * 1.6; f.v.y += (v.x / d * 26 * dt) * 1.6; f.v.x += (noise3(f.p.x * 0.05, f.p.y * 0.05, t * 0.3 + f.r.x) - 0.5) * 60 * dt; f.v.z += ((14 - f.p.z) * 0.6 + (noise3(f.p.y * 0.05, f.p.z * 0.05, t * 0.3 + f.r.y) - 0.5) * 60) * dt; f.v.multiplyScalar(Math.exp(-0.35 * dt)); } else { const wait = back - (f.on - 1) * 1.6; if (wait > 0) { v.subVectors(tray, f.p); f.v.addScaledVector(v, dt * 9); f.v.multiplyScalar(Math.exp(-3.4 * dt)); if (v.length() < 5) f.on = 0; } } f.p.addScaledVector(f.v, dt); if (f.on > 0) balls.setMatrixAt(c++, m4.compose(f.p, q.setFromEuler(e.set(t * 1.3 + f.r.x, t + f.r.y, 0)), one)); }
      if (back > 6) back = 0; balls.count = c; balls.instanceMatrix.needsUpdate = true;
      // dust falls toward the hole; the engines push the fog away
      for (drawn += dt * (14 + n * 40 + S.win * 60); drawn > 1; drawn--) { const a = rnd() * TAU, r = 46 + rnd() * 40; S.sparks.emit(Math.cos(a) * r, -8 + Math.sin(a) * r * 0.8, -34 + rnd() * 30, -Math.sin(a) * 9, Math.cos(a) * 9, 0, { life: 3 + rnd() * 3, c: rnd() < 0.7 ? ca : cb, w: 0.07 + rnd() * 0.06, k: 0.55, drag: 0.05 }); }
      S.board(S.hole.x, S.hole.y, 0, hole); S.pullSparks = (n + S.win * 1.4) * 26; S.pullAt.copy(hole); S.smoke.pull.set(hole.x, hole.y, 26 * n + 60 * S.win, 60);
      jets.forEach((j, i) => { const k = 0.7 + 0.12 * Math.sin(t * 7 + i * 3) + S.roll * 0.9; j.lens.material.color.copy(ca).multiplyScalar(k); S.stood(j.g.position.x, BOTTOM - 3, -2, v); S.glow(v.x, v.y, v.z, ca, k * 1.3); const d = S.stand; S.smoke.puff(v.x, v.y, 5, { vx: d.s * -260 * k, vy: d.c * -260 * k, smoke: 2.2 + S.roll * 3 }); });
    },
    dispose() { root.traverse(o => { if (o.isMesh && o.geometry !== ballGeo) o.geometry.dispose(); }); for (const k in M) M[k].dispose(); },
  };
}
