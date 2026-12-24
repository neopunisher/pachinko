// The light in the hall and at a seat, and the way from one to the other: `dark` runs from 0 (the hall is lit) to 1 (only the player's
// machine is left). Every light, shadow and finish is a function of it, so nothing is swapped for anything else on the way.
import * as THREE from 'three';
import { mkCanvas, tex } from './art.js';
import { BOTTOM } from './machine.js';
import { SKY, HALL } from './fade.js';

const smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k;
const HALL_LAMPS = [[150, 0xffffff, 1.3], [-170, 0xd4dcff, 1.3], [-500, 0xffe2f2, 1.2]], SEAT_LAMPS = [[-60, 10, 50], [60, -5, 50], [10, -30, 90]];
const LOOK = { // the finish of the picture: shading radius (cm) and strength, glow
  hall: { ao: [9, 2.2], bloom: [0.07, 0.3, 1.15] }, modern: { ao: [2.4, 2.6], bloom: [0.09, 0.3, 1.25], sky: 0x0b0a18, key: 0xffffff, power: 2.3 }, antique: { ao: [2.4, 2.6], bloom: [0.04, 0.3, 1.3], sky: 0x1d130b, key: 0xffe6c4, power: 2.6 },
};

export function makeStage({ scene, renderer, ao, bloom, envs }) {
  scene.fog = new THREE.Fog(LOOK.modern.sky, 1e6, 1e7); // see fade.js: only its colour counts
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(LOOK.modern.sky) }, h: { value: 1 } }, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4( position.xy, 1.0, 1.0 ); }', fragmentShader: `uniform vec3 c; uniform float h; ${SKY}\nvoid main() { gl_FragColor = vec4( sky( c, gl_FragCoord.y / h ), 1.0 ); }` })); sky.frustumCulled = false; sky.renderOrder = 9; scene.add(sky);
  // one shadow-casting key and three lamps, always the same four, so the materials are compiled once: under the hall's ceiling, or round the machine
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -0.0004; key.shadow.radius = 2.5; scene.add(key, key.target);
  const lamps = HALL_LAMPS.map(() => { const l = new THREE.PointLight(0xffffff, 0, 600, 2); scene.add(l); return l; }), hot = HALL_LAMPS.map(h => new THREE.Color(h[1])), accent = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  // backdrop of the seat: far, defocused lights and a glossy plinth
  const back = new THREE.Group(); scene.add(back); back.visible = false;
  const spot = (() => { const c = mkCanvas(96, 96), g = c.getContext('2d'), gr = g.createRadialGradient(48, 48, 0, 48, 48, 46); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(0.55, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); return tex(c); })();
  const bokeh = []; { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 54; i++) { const row = i % 3, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false })), k = 5 + r() * 9 + row * 3; sp.scale.set(k, k, 1); sp.position.set((r() - 0.5) * 520, [62, 18, -14][row] + (r() - 0.5) * 16, -150 - row * 50 - r() * 40); sp.userData.o = 0.02 + r() * 0.05; back.add(sp); bokeh.push(sp); } }
  const disc = (n, stops) => { const c = mkCanvas(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, n * 0.12, n / 2, n / 2, n / 2); stops.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, n, n); return c; };
  const plinth = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.22, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 0.5, transparent: true, fog: false, alphaMap: tex(disc(256, [[0, '#fff'], [1, '#000']]), false) })); plinth.rotation.x = -Math.PI / 2; plinth.position.set(0, BOTTOM - 0.2, 0);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), new THREE.MeshBasicMaterial({ map: tex(disc(128, [[0, 'rgba(0,0,0,.9)'], [1, 'rgba(0,0,0,0)']])), transparent: true, depthWrite: false, fog: false })); contact.rotation.x = -Math.PI / 2; contact.position.set(0, BOTTOM - 0.1, 4); back.add(plinth, contact);

  const v = new THREE.Vector3(), size = new THREE.Vector2(); let look = LOOK.modern, show = 0, sig = '', yaw = 0;
  const st = {
    dark: 0, key, lamps,
    // the colours of the seat, before the player gets there
    dress(model) { const old = model.era === 'antique', p = model.pal; look = LOOK[old ? 'antique' : 'modern']; plinth.material.envMap = envs[old ? 'antique' : 'modern']; accent[0].set(old ? 0xffc890 : p.a); accent[1].set(old ? 0xfff0d8 : p.b); accent[2].set(old ? 0xffd9b0 : 0xdfe6ff); scene.fog.color.set(look.sky); sky.material.uniforms.c.value.set(look.sky); bokeh.forEach((s, i) => s.material.color.set(old ? ['#ffcf8a', '#ffe9c0', '#ff9a4a'][i % 3] : [p.led[i % p.led.length], '#ffffff', p.led[(i + 1) % p.led.length]][i % 3])); },
    // room: the lamps as a future machine wants them (show.js) · wide: 1 when its cabinet leaves its place, so the fade must not cut it off and its shadow needs more room · plinth: is there a floor?
    // seated: this machine is the only thing wanted. hall: its root. view: the row the camera looks at, in the hall's own coordinates: { z, ry, y: height of the boards, half: its length / 2, x: where along it the player's machine stands }. still: the shadows are the same as in the last frame, unless the light has moved
    update(dt, { seated, hall, view, time, win = 0, still = false, room = null, wide = 0, plinth: ground = true }) {
      st.dark = Math.min(1, Math.max(0, st.dark + dt * (seated ? 1 / 0.34 : -1 / 0.2))); const d = smooth(0, 1, st.dark), alone = st.dark >= 1;
      show = alone ? Math.min(1, show + dt / 0.5) : Math.max(0, show - dt / 0.08); back.visible = show > 0; plinth.visible = contact.visible = ground; plinth.material.opacity = show; contact.material.opacity = show; bokeh.forEach((s, i) => { s.material.opacity = s.userData.o * show * (0.6 + 0.4 * Math.sin(time * (0.5 + i % 5 * 0.17) + i)); });
      renderer.getDrawingBufferSize(size); const way = Math.cos(hall.rotation.y); HALL.set([d * (1 - wide), size.y, way, -way * hall.position.z]); sky.material.uniforms.h.value = size.y; scene.environmentRotation.y = hall.rotation.y;
      // the house lights go down, then the machine's own lamps come up
      const down = 1 - smooth(0, 0.55, st.dark), up = smooth(0.45, 1, st.dark); lamps.forEach((l, i) => {
        if (down > 0) { l.position.set(0, 262, HALL_LAMPS[i][0]); hall.localToWorld(l.position); l.color.copy(hot[i]); l.intensity = 40000 * HALL_LAMPS[i][2] * down; l.distance = 620; }
        else { l.position.set(...SEAT_LAMPS[i]); if (room) l.color.copy(room.c[i]); else l.color.copy(accent[i]); l.distance = i < 2 ? 220 : 260; l.intensity = room ? up * room.k[i] : up * (i === 0 ? 420 + 120 * Math.sin(time * 1.3) + win * 600 * (0.5 + 0.5 * Math.sin(time * 9)) : i === 1 ? 420 + 120 * Math.cos(time * 1.1) + win * 600 * (0.5 + 0.5 * Math.cos(time * 9)) : 700); }
      });
      // the key stands in front of the row the camera looks at; its shadow map covers what can be seen of that row, and only the machine at the seat
      let turn = view.ry - yaw; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; yaw = Math.abs(turn) < 0.002 ? view.ry : yaw + turn * (1 - Math.exp(-dt * 7));
      const half = mix(view.half, 34 + 24 * wide, d), x = view.x * d, y = view.y, s = Math.sin(yaw), c = Math.cos(yaw), cam = key.shadow.camera; v.set(x, y - 12, view.z); key.target.position.copy(hall.localToWorld(v)); v.set(x - 38 * c + 120 * s, y + 78, view.z + 38 * s + 120 * c); key.position.copy(hall.localToWorld(v));
      cam.left = -half; cam.right = half; cam.top = 56; cam.bottom = -52; cam.near = 20; cam.far = 260; key.shadow.normalBias = 0.03 * Math.max(1, half / 60); cam.updateProjectionMatrix();
      key.color.set(LOOK.modern.key).lerp(new THREE.Color(look.key), d); key.intensity = mix(2.1, look.power, d);
      const now = [half, x, view.z, yaw, hall.position.x, hall.position.z, hall.rotation.y].map(q => q.toFixed(2)).join(); renderer.shadowMap.autoUpdate = false; if (!still || now !== sig) renderer.shadowMap.needsUpdate = true; sig = now;
      const A = LOOK.hall, m = i => mix(A.bloom[i], look.bloom[i], d); [bloom.strength, bloom.radius, bloom.threshold] = [m(0), m(1), m(2)]; ao.configuration.aoRadius = A.ao[0] * (look.ao[0] / A.ao[0]) ** d; ao.configuration.intensity = mix(A.ao[1], look.ao[1], d);
      return d;
    },
  };
  return st;
}
