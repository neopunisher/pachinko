// PHOTON HARP: its strings of light go on through the cabinet and into the room. Two loudspeakers float beside it, each in a flower of
// eight mirrors, one for every string; a string that sounds turns its mirrors and sends its laser across the hall. At the drop it all plays.
import * as THREE from 'three';
import { SPECTRUM } from '../odd.js';
import { gear, hoop, pins, weld, metals, glowing, TAU, V3 } from './works.js';
import { spun, layOut } from '../relief.js';
const soft = u => u * u * (3 - 2 * u), clamp = v => Math.min(1, Math.max(0, v));

// a loudspeaker with its flower. side: −1 left, 1 right
function speaker(M, side, glass) {
  const root = new THREE.Group(), add = (g, m, to) => { const q = new THREE.Mesh(g, m); to.add(q); return q; }, group = to => { const g = new THREE.Group(); to.add(g); return g; };
  const ring = glowing('#ffffff', 0.4), wheel = group(root), cone = group(root), roll = group(root), flower = group(root);
  add(weld([hoop(10.7, 8.6, 2.4), spun([[8.7, -1], [8.9, -2.4], [6.2, -6.4], [6, -6.4], [8.2, -2.2], [8.5, -1]], 64)]), M.black, root); add(pins(16, 9.65, 0.34, 2.9), M.steel, root); add(weld([hoop(8.86, 8.52, 0.5).translate(0, 0, 1.25)]), ring, root);
  add(weld([spun([[0, -10.6], [4.4, -10.6], [5, -10.1], [5, -6.6], [4.4, -6.2], [0, -6.2]], 48)]), M.dark, root); add(weld([hoop(5.12, 4.6, 0.6, 0).translate(0, 0, -8.4), hoop(5.12, 4.6, 0.6, 0).translate(0, 0, -9.6)]), M.brass, root);
  add(weld([spun([[8.55, 0.5], [8.35, 0.95], [7.95, 1.2], [7.5, 1.12], [7.2, 0.7], [7.05, 0.2], [7.3, 0.1], [7.9, 0.75], [8.3, 0.4], [8.55, 0.5]], 72)]), M.black, roll);
  const ribs = [[7.15, 0.3]]; for (let i = 1; i <= 7; i++) ribs.push([7.15 - i * 0.62, 0.3 - 3.1 * soft(i / 7) + (i % 2 ? 0.1 : 0)]); ribs.push([2.6, -2.9]); add(weld([spun([...ribs, [2.6, -3.2], [7.2, -0.1], [7.15, 0.3]], 72)]), M.copper, cone);
  add(weld([spun([[0, -1.3], [0.9, -1.4], [1.8, -1.8], [2.5, -2.5], [2.8, -2.95], [2.4, -3.2], [0, -3.2]], 48)]), M.brass, cone);
  add(weld([gear(54, 14.4, 1.5, { bore: 11.6, tooth: 0.95 })]), M.dark, wheel); add(weld([hoop(12.4, 11.6, 2, 0)]), M.steel, wheel); add(pins(27, 12.95, 0.2, 1.9), M.brass, wheel);
  const cogs = [35, 145, 262].map((deg, i) => { const g = group(root), n = [13, 16, 12][i], r = 14.4 * n / 54, a = (side > 0 ? deg : 180 - deg) * Math.PI / 180, d = 14.4 + r - 0.95; g.position.set(Math.cos(a) * d, Math.sin(a) * d, -1.2); const w = add(weld([gear(n, r, 1.9, { bore: 0.5, spokes: 5, tooth: 0.95, rim: 0.4, hub: 1.1 })]), M.brass, g); add(weld([spun([[0, -1.4], [1.2, -1.4], [1.4, -1.6], [1.4, -4.6], [1.1, -5], [0, -5]], 24)]), M.black, g); return { w, n, a }; });
  // the arms of the flower: a post on the wheel, a hinge and a round mirror that can tilt and turn
  const arm = weld([new THREE.BoxGeometry(5.4, 0.9, 0.9).translate(15.6, 0, -1.4), new THREE.CylinderGeometry(0.75, 0.75, 1.9, 20).translate(18.2, 0, -1.4), spun([[0, 0.9], [0.9, 0.9], [1.1, 0.7], [1.1, -0.7], [0.9, -0.9], [0, -0.9]], 20).translate(13.4, 0, -1.4)]), plate = weld([spun([[0, 0.02], [2.75, 0.02], [2.75, -0.3], [0, -0.3]], 40)]), frame = weld([spun([[2.7, 0.26], [2.95, 0.34], [3.15, 0.2], [3.15, -0.34], [2.95, -0.46], [2.7, -0.4], [2.7, 0.26]], 48), new THREE.CylinderGeometry(0.28, 0.28, 1.6, 12).rotateZ(Math.PI / 2).translate(-3.6, 0, 0)]);
  const petals = SPECTRUM.map((c, k) => { const g = group(flower), hinge = group(g), turn = group(hinge); g.rotation.z = (k + 0.5) / 8 * TAU; add(arm, M.dark, g); hinge.position.set(18.2, 0, -1.4); turn.position.x = 4.2; add(plate, glass[k], turn); add(frame, M.steel, turn); return { g, hinge, turn, spin: 0, k: 0, at: V3(), n: V3() }; });
  let bump = 0, open = 0; return {
    root, petals, ring,
    // a string sounds: its mirror turns right over
    hit(k, hard) { const p = petals[k]; if (hard) p.spin = 1; p.k = Math.max(p.k, hard ? 1 : 0.3); },
    // wide: how far the flower is open · bass: how far the cone is pushed out
    update(dt, t, wide, bass, turnV) {
      open += (wide - open) * Math.min(1, dt * 2.5); bump += (bass - bump) * Math.min(1, dt * 30); cone.position.z = bump * 1.5; roll.scale.z = 1 + bump * 0.5; roll.position.z = bump * 0.5; wheel.rotation.z += dt * turnV * side; flower.rotation.z = wheel.rotation.z; for (const q of cogs) q.w.rotation.z = -wheel.rotation.z * 54 / q.n + q.a * (1 + 54 / q.n) + Math.PI / q.n;
      petals.forEach((p, k) => { p.spin = Math.max(0, p.spin - dt * 1.7); p.k = Math.max(0, p.k - dt * 1.9); p.hinge.rotation.y = 0.35 - open * 0.95 + Math.sin(t * 0.8 + k) * 0.06; p.turn.rotation.x = soft(1 - p.spin) * TAU; p.turn.rotation.y = Math.sin(t * 0.6 + k * 1.3) * 0.12; });
    },
  };
}

export default function build({ env, pal, S: S0 }) {
  const root = new THREE.Group(), M = metals(env), colour = SPECTRUM.map(c => new THREE.Color(c)), white = new THREE.Color(1, 1, 1), ca = new THREE.Color(pal.a), cb = new THREE.Color(pal.b), cc = new THREE.Color(pal.c), v = V3(), w = V3(), to = V3(), far = V3(), q4 = new THREE.Quaternion();
  const glass = colour.map(c => new THREE.MeshPhysicalMaterial({ color: c.clone().lerp(white, 0.35), metalness: 1, roughness: 0.06, envMap: env, envMapIntensity: 1.5, emissive: c, emissiveIntensity: 0, fog: false }));
  const twins = [-1, 1].map(k => { const g = speaker(M, k, glass); g.root.position.set(k * 57, -3, -17); g.root.rotation.y = -k * 0.4; root.add(g.root); return g; });
  // the floor: panes of light that answer to the strings and to the beat
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(520, 300).rotateX(-Math.PI / 2).translate(0, -57.5, -70), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, k: { value: 0 }, win: { value: 0 }, beat: { value: 0 }, count: { value: 0 }, e: { value: new Float32Array(8) }, hue: { value: colour } },
    vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float t, k, win, beat, count; uniform float e[8]; uniform vec3 hue[8]; varying vec3 p; float h( vec2 q ) { q = fract( q * vec2( 123.34, 456.21 ) ); q += dot( q, q + 45.32 ); return fract( q.x * q.y ); }
      void main() { vec2 g = vec2( p.x, p.z + 20.0 ) / 15.0, id = floor( g ), f = abs( fract( g ) - 0.5 ), w = fwidth( g ); float pane = smoothstep( 0.47, 0.47 - max( 0.03, w.x * 1.2 ), f.x ) * smoothstep( 0.47, 0.47 - max( 0.03, w.y * 1.2 ), f.y ), d = length( ( id + 0.5 ) * 15.0 - vec2( 0.0, 14.0 ) ), glowIn = 0.55 + 0.45 * smoothstep( 0.5, 0.1, max( f.x, f.y ) );
        int n = int( mod( id.x * 3.0 + id.y * 5.0, 8.0 ) ); float own = 0.0; vec3 c = vec3( 0.0 ); for ( int i = 0; i < 8; i ++ ) if ( i == n ) { own = e[ i ]; c = hue[ i ]; }
        float idle = 0.07 + 0.09 * pow( 0.5 + 0.5 * sin( t * 0.9 + d * 0.06 + h( id ) * 6.0 ), 3.0 ), ring = exp( - pow( ( d - ( 1.0 - beat ) * 170.0 ) / 24.0, 2.0 ) ), dice = step( 0.62, h( id + count * 0.37 ) );
        float l = idle + own * 0.5 * exp( - d / 90.0 ) + win * ( dice * ( 0.12 + 0.5 * beat ) + ring * 0.5 ); gl_FragColor = vec4( c * l * pane * glowIn + vec3( 0.008, 0.005, 0.016 ), 1.0 ) * vec4( vec3( smoothstep( 250.0, 60.0, length( p.xz + vec2( 0.0, 20.0 ) ) ) ), k ); }` })); floor.renderOrder = -1; floor.frustumCulled = false; root.add(floor);
  const lamps = [-1, 1].map(k => { const g = new THREE.Group(); g.position.set(k * 57, -55.6, -17); root.add(g); g.add(new THREE.Mesh(weld([spun([[0, 3.4], [3.6, 3.4], [4, 3], [4.6, 0], [4.8, -1.6], [0, -1.6]], 40).rotateX(-Math.PI / 2)]), M.black)); const lens = new THREE.Mesh(new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2).translate(0, 3.5, 0), glowing('#ffffff', 0.6)); g.add(lens); return { g, lens }; });
  const E = new Float32Array(8), last = cc.clone(); let want = -1, kick = 0, step = 0, flash = 0, jets = 0, rise = 0, strings = [], glitter = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const api = {
    root, hop: 0, air: { air: 0.0012, fog: 0.013, fogC: new THREE.Color('#7a4dff'), airC: new THREE.Color(0.007, 0.004, 0.013), smokeA: new THREE.Color('#b9a8ff'), smokeB: new THREE.Color('#ff7ac0'), smokeK: 0.085 }, law: { x: 380, y: 26, z: 0.42, w: 1.1 },
    cue(name, S, e) {
      if (name === 'tune') { want = e.want; if (e.done) { flash = 1; last.copy(cc); } }
      else if (name === 'note') { E[e.n] = Math.max(E[e.n], e.hit ? 1 : 0.28); for (const g of twins) g.hit(e.n, e.hit); if (e.hit) { last.copy(colour[e.n]); flash = 1; } }
      else if (name === 'win') { rise = 1; want = -1; } else if (name === 'round') { rise = 0; S.shake(0.9, 0.9); jets = 0.55; for (let i = 0; i < 160; i++) { const k = i % 2 ? 1 : -1; S.sparks.emit(k * (34 + rnd() * 50), -50 + rnd() * 6, -26 + rnd() * 30, (rnd() - 0.5) * 60, 90 + rnd() * 160, (rnd() - 0.5) * 40, { life: 1.4 + rnd() * 1.6, c: colour[i % 8], w: 0.12 + rnd() * 0.14, k: 0.9, grav: 70, drag: 0.8, swirl: 40 }); } }
      else if (name === 'beat') { step = e.step; if (step % 2 === 0) { kick = 1; S.shake(0.16, 0.16); } if (step % 16 === 0) jets = 0.4; } else if (name === 'over') { rise = 0; kick = 0; }
    },
    lights(S) {
      const { t, win } = S, bar = Math.floor(step / 8), show = bar % 4, b = step / 2, ph = b * Math.PI / 2; const sw = Math.sin(ph) * (0.65 + 0.35 * kick);
      S.heads((i, x) => {
        const a = t * 0.24 + i * 1.7, s = x < 0 ? -1 : 1; to.set(x * 0.7 + Math.sin(a) * 30, -48 + Math.cos(a * 0.8) * 16, -10 + Math.cos(a * 1.1) * 22);
        if (win > 0.02) { if (show === 0) far.set(x + sw * 70, -40, 10); else if (show === 1) far.set(x * (0.4 + 1.3 * (step % 4 < 2 ? 1 : 0)), -30, 20); else if (show === 2) far.set(s * 30 + Math.cos(ph + i) * 46, -10 + Math.sin(ph + i) * 42, -4); else far.set(-x * 0.8, (step + i) % 4 < 2 ? 8 : -50, 14); to.lerp(far, win); }
        const c = win > 0.3 ? colour[(i + step) % 8] : flash > 0.25 ? last : [ca, cb, colour[6]][i % 3], on = win > 0.3 ? ((i + (step >> 1)) % 2 ? 0.35 : 1) * (0.55 + 0.6 * kick) : 0.36 + flash * 0.4 + rise * 0.3; return { to, c, k: on, a: 0.05 + 0.02 * win, follow: win > 0.3 ? 9 : 4, rays: win > 0.3 && show === 2 ? 6 : 0, spin: t * 2 };
      });
      S.lamps([ca, cb, white], [360 + flash * 260 + win * 900 * kick, 420 + flash * 260 + win * 900 * (1 - kick), 560 + win * 160 * kick]);
    },
    update(dt, S) {
      const { t, win } = S; kick *= Math.exp(-dt * 6.5); flash = Math.max(0, flash - dt * 1.6); jets = Math.max(0, jets - dt); for (let i = 0; i < 8; i++) E[i] *= Math.exp(-dt * (win > 0.4 ? 3.2 : 2.1)); api.hop = win > 0.3 ? Math.max(0, Math.sin(Math.min(1, 1 - kick) * Math.PI)) * 0.8 * win : 0;
      const U = floor.material.uniforms; U.t.value = t % 600; U.k.value = S.power; U.win.value = win; U.beat.value = kick; U.count.value = step % 512; U.e.value.set(E);
      if (!strings.length && S.game) strings = S.game.layout.decor.filter(d => d.type === 'string').sort((a, b) => a.n - b.n);
      // the strings of the board, above the cabinet
      strings.forEach((d, k) => { const u = (34.2 - d.y) / (d.y1 - d.y), u2 = (66 - d.y) / (d.y1 - d.y), pulse = k === want ? 0.75 + 0.35 * Math.sin(t * 6.5) : 0; S.stood(d.x + (d.x1 - d.x) * u, 34.2, 1, v); S.stood(d.x + (d.x1 - d.x) * u2, 66, 1, w); S.laser(v, w, colour[k], 0.32 + pulse + E[k] * 1.2 + win * (0.3 + kick * 0.9), 0.13); });
      twins.forEach((g, i) => {
        const side = i ? 1 : -1; g.root.position.y = -3 + Math.sin(t * 0.7 + i * 2) * 1.3 + win * kick * 1.2; let sum = 0; for (const x of E) sum = Math.max(sum, x); g.update(dt, t, win > 0.3 ? 1 : 0.12 + 0.25 * flash, win > 0.3 ? kick : sum * 0.55 * Math.abs(Math.sin(t * 44)), 0.1 + win * 0.75 + flash * 0.2);
        g.ring.color.copy(win > 0.3 ? colour[(step >> 1) % 8] : last).multiplyScalar(0.18 + flash * 0.7 + win * (0.3 + kick)); lamps[i].lens.material.color.copy(white).multiplyScalar(0.25 + flash * 0.5 + win); S.glow(g.root.position.x, g.root.position.y, -12, win > 0.3 ? colour[(step >> 1) % 8] : last, 0.25 + flash * 0.9 + win * kick * 1.4);
        // floor lamp → mirror → out into the hall
        const from = lamps[i].g.position; g.root.updateMatrixWorld(true); g.petals.forEach((p, k) => {
          p.turn.getWorldPosition(p.at); const on = E[k] * 1.1 + (k === want ? 0.16 + 0.1 * Math.sin(t * 6.5) : 0) + win * (((k + step) % 2 ? 0.18 : 0.8) + kick * 0.35) + rise * 0.25; if (on < 0.03) return; v.set(from.x, from.y + 3.6, from.z); S.laser(v, p.at, colour[k], on * 0.75, 0.11);
          const a = p.g.rotation.z + g.petals[0].g.parent.rotation.z, sweep = win > 0.3 ? Math.sin(step * 0.785 + k * 0.6) * 0.7 : Math.sin(t * 0.5 + k) * 0.35; w.set(Math.cos(a) * 1 + side * 0.2 + sweep, Math.sin(a) + 0.25, 0.25 + 0.35 * Math.sin(t * 0.7 + k * 2)).normalize(); far.copy(p.at).addScaledVector(w, 190); S.laser(p.at, far, colour[k], on, 0.12);
        });
      });
      for (let k = 0; k < 8; k++) glass[k].emissiveIntensity = E[k] * 0.9 + win * 0.25;
      // fans from the corners of the stage, and fog that shoots up on the beat
      if (win > 0.05) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const open = 0.22 + 0.5 * (0.5 + 0.5 * Math.sin(step * 0.52)), a = Math.PI / 2 - s * 0.28 + (i / 8 - 0.5) * 2 * open; v.set(s * 90, -54, -30); w.set(v.x + Math.cos(a) * 210, v.y + Math.sin(a) * 210, -30 + 40 * Math.sin(t * 0.9 + s)); S.laser(v, w, colour[(step + i) % 8], win * (0.35 + 0.6 * kick), 0.1); }
      for (const s of [-1, 1]) { if (jets > 0) S.smoke.puff(s * 38, -53, 4.5, { vx: 0, vy: 560, smoke: 16 }); S.smoke.puff(s * 84, -54, 8, { vx: -s * 26, vy: 5, smoke: 1.1 + win }); } S.glow(0, -50, 14, last, 0.5 * flash + win * kick);
      if (win > 0.3) for (glitter += dt * 46; glitter > 1; glitter--) S.sparks.emit((rnd() - 0.5) * 210, 52, -40 + rnd() * 46, (rnd() - 0.5) * 12, -16 - rnd() * 22, 0, { life: 4, c: colour[(rnd() * 8) | 0], w: 0.1 + rnd() * 0.1, k: 0.8, grav: 3, drag: 0.15, swirl: 26 });
    },
    dispose() { root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); for (const k in M) M[k].dispose(); for (const g of glass) g.dispose(); },
  };
  return api;
}
