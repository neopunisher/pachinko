// FIVE FREEDOMS: a town square at blue hour. A bell tower on the left swings with the bell on the board; a print shop on the right throws sheets when the
// press runs; bunting is strung across; five tall lamps stand for the five freedoms; a light on the paving for every name on the petition. When the bell
// tolls a ring of light crosses the sky, and when all five are lit the whole square goes up in fireworks
import * as THREE from 'three';
import { weld, V3, TAU } from './works.js';

const FLOOR = -56, ease = (v, to, dt, k) => v + (to - v) * (1 - Math.exp(-dt * k));
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

export default function build({ env, pal, S: stage }) {
  const root = new THREE.Group(), own = [], keep = q => (own.push(q), q), v = V3(), m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eu = new THREE.Euler(), one = V3(1, 1, 1);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const gold = new THREE.Color(pal.a), red = new THREE.Color(pal.b), blue = new THREE.Color(pal.c), white = new THREE.Color('#ffffff'), warm = new THREE.Color('#ffc47a');
  const tints = [blue, red, white, gold, red];
  const add = (g, m, to = root) => { const q = new THREE.Mesh(keep(g), m); to.add(q); return q; };
  const flat = (c, k = 1, o = {}) => keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false, ...o }));
  const std = (c, o = {}) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.05, envMap: env, envMapIntensity: 0.35, ...o }));
  const stone = std('#56639c', { emissive: '#151b3a', envMapIntensity: 0.8 }), roofM = std('#38294a', { emissive: '#110c22', envMapIntensity: 0.8 }), wood = std('#6a4630', { emissive: '#1a0f08' }), iron = std('#14161e', { metalness: 0.7, roughness: 0.4 }), bronze = std('#c48a3c', { metalness: 1, roughness: 0.32, envMapIntensity: 1.1, emissive: '#ffb040', emissiveIntensity: 0.06 });

  // ---- the sky, and in it the rings the bell's voice makes
  const waves = [0, 1, 2].map(() => new THREE.Vector2(0, 0)), skyU = { t: { value: 0 }, win: { value: 0 }, w: { value: waves }, ca: { value: gold }, from: { value: V3(-0.42, 0.06, -0.9).normalize() } };
  add(new THREE.SphereGeometry(520, 48, 28), keep(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float t, win; uniform vec2 w[ 3 ]; uniform vec3 ca, from; varying vec3 d;
      float h( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
      void main() { vec3 n = normalize( d ); float y = n.y;
        vec3 c = mix( vec3( 0.30, 0.13, 0.13 ), vec3( 0.055, 0.07, 0.20 ), smoothstep( - 0.08, 0.2, y ) ); c = mix( c, vec3( 0.008, 0.012, 0.05 ), smoothstep( 0.2, 0.75, y ) );
        vec3 cell = floor( n * 150.0 ); float s = h( cell ); c += vec3( 0.8, 0.85, 1.0 ) * step( 0.9965, s ) * smoothstep( 0.04, 0.3, y ) * ( 0.45 + 0.4 * sin( t * 2.0 + s * 900.0 ) );
        float a = acos( clamp( dot( n, from ), - 1.0, 1.0 ) );
        for ( int i = 0; i < 3; i ++ ) c += ca * w[ i ].y * ( exp( - pow( ( a - w[ i ].x ) / 0.022, 2.0 ) ) * 0.55 + exp( - pow( ( a - w[ i ].x + 0.07 ) / 0.03, 2.0 ) ) * 0.18 );
        c += ca * win * 0.05 * ( 0.5 + 0.5 * sin( atan( n.x, - n.z ) * 14.0 + t * 1.6 ) ) * smoothstep( 0.0, 0.3, y );
        gl_FragColor = vec4( c, 1.0 ); }` }))).renderOrder = -10;

  // ---- the paving
  const paving = paint(512, 512, (g, W, H) => { g.fillStyle = '#10142a'; g.fillRect(0, 0, W, H); for (let r = 14, n = 0; r < W * 0.72; r += 17, n++) { const count = Math.floor(TAU * r / 24); for (let i = 0; i < count; i++) { const a = (i + (n % 2) * 0.5) / count * TAU, l = 15 + rnd() * 13; g.strokeStyle = `rgb(${l + 8 | 0},${l + 12 | 0},${l + 30 | 0})`; g.lineWidth = 13; g.beginPath(); g.arc(W / 2, H / 2, r, a, a + 19 / r); g.stroke(); } } });
  add(new THREE.CircleGeometry(270, 72).rotateX(-Math.PI / 2).translate(0, FLOOR, -20), std('#ffffff', { map: keep(paving), roughness: 0.62 }));

  // ---- the houses round the square, with lit windows
  const windows = paint(128, 192, (g, W, H) => { g.fillStyle = '#232a4c'; g.fillRect(0, 0, W, H); for (let y = 16; y < H - 20; y += 40) for (let x = 14; x < W - 20; x += 36) { const lit = rnd() < 0.62; g.fillStyle = lit ? ['#ffcf7a', '#ffb45e', '#ffe3a8'][rnd() * 3 | 0] : '#0d1128'; g.fillRect(x, y, 20, 26); g.fillStyle = '#10142c'; g.fillRect(x + 9, y, 2, 26); g.fillRect(x, y + 12, 20, 2); } });
  const house = keep(new THREE.MeshBasicMaterial({ map: keep(windows), color: 0xb8b8c8, fog: false }));
  for (let i = 0; i < 17; i++) {
    const a = -1.45 + i * 0.181, R = 190 + rnd() * 26, w = 26 + rnd() * 9, h = 34 + rnd() * 34, x = Math.sin(a) * R, z = -Math.cos(a) * R * 0.82 - 10, g = new THREE.Group(); g.position.set(x, FLOOR, z); g.rotation.y = -a; root.add(g);
    add(new THREE.BoxGeometry(w, h, 12).translate(0, h / 2, 0), [roofM, roofM, roofM, roofM, house, roofM], g);
    add(new THREE.ConeGeometry(w * 0.72, 12 + rnd() * 10, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5).translate(0, h + 7, 0), roofM, g);
  }

  // ---- the bell tower
  const tower = new THREE.Group(); tower.position.set(-66, FLOOR, -62); tower.rotation.y = 0.45; root.add(tower);
  add(weld([new THREE.BoxGeometry(30, 68, 30).translate(0, 34, 0), new THREE.BoxGeometry(34, 4, 34).translate(0, 69, 0), new THREE.BoxGeometry(34, 4, 34).translate(0, 98, 0), ...[-1, 1].flatMap(i => [-1, 1].map(j => new THREE.BoxGeometry(4, 26, 4).translate(i * 13, 84, j * 13)))]), stone, tower);
  add(new THREE.ConeGeometry(24, 30, 4).rotateY(Math.PI / 4).translate(0, 115, 0), roofM, tower); add(new THREE.SphereGeometry(1.8, 16, 12).translate(0, 131, 0), bronze, tower);
  const face = paint(256, 256, (g, W) => { g.fillStyle = '#f3e6c2'; g.beginPath(); g.arc(W / 2, W / 2, 124, 0, TAU); g.fill(); g.strokeStyle = '#4a3416'; g.lineWidth = 8; g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * 96, W / 2 + Math.sin(a) * 96); g.lineTo(W / 2 + Math.cos(a) * 112, W / 2 + Math.sin(a) * 112); g.stroke(); } });
  add(new THREE.CircleGeometry(10, 40).translate(0, 52, 15.2), flat('#ffffff', 0.85, { map: keep(face) }), tower);
  const hands = [[5.2, 0.8], [8, 0.5]].map(([len, wid]) => { const q = add(new THREE.BoxGeometry(wid, len, 0.3).translate(0, len / 2 - 0.8, 0), iron, tower); q.position.set(0, 52, 15.6); return q; });
  const bell = new THREE.Group(); bell.position.set(0, 94, 0); tower.add(bell);
  add(new THREE.LatheGeometry([[0, 0], [3, -0.4], [4.6, -2.4], [5.3, -8], [6.6, -13], [9, -17], [8.6, -17.6], [0, -17.6]].map(([r, y]) => new THREE.Vector2(r, y)), 36), bronze, bell);
  add(new THREE.BoxGeometry(22, 2.6, 3), wood, bell); add(new THREE.SphereGeometry(1.7, 14, 10).translate(0, -18.4, 0), iron, bell);
  const towerGlow = add(new THREE.PlaneGeometry(24, 22).translate(0, 83, -13), flat(pal.a, 0.16, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), tower);

  // ---- the print shop
  const shop = new THREE.Group(); shop.position.set(76, FLOOR, -66); shop.rotation.y = -0.5; root.add(shop);
  add(weld([new THREE.BoxGeometry(52, 46, 22).translate(0, 23, 0), new THREE.BoxGeometry(58, 3, 28).translate(0, 47, 0)]), stone, shop);
  add(new THREE.ConeGeometry(40, 20, 4).rotateY(Math.PI / 4).scale(1, 1, 0.55).translate(0, 58, 0), roofM, shop);
  const pane = flat('#ffc878', 0.72); add(new THREE.PlaneGeometry(38, 22).translate(0, 17, 11.1), pane, shop);
  add(weld([...[-19, -6.3, 6.3, 19].map(x => new THREE.BoxGeometry(1.2, 23, 0.8).translate(x, 17, 11.5)), ...[6, 17, 28].map(y => new THREE.BoxGeometry(39, 1, 0.8).translate(0, y, 11.5))]), wood, shop);
  const platen = add(new THREE.BoxGeometry(13, 3, 1), iron, shop); add(weld([new THREE.BoxGeometry(17, 3, 1).translate(0, 8.5, 11.9), new THREE.BoxGeometry(2, 15, 1).translate(-8, 15, 11.9), new THREE.BoxGeometry(2, 15, 1).translate(8, 15, 11.9), new THREE.BoxGeometry(18, 2.4, 1).translate(0, 23, 11.9)]), iron, shop);
  const sign = paint(512, 96, (g, W, H) => { g.fillStyle = '#1a1208'; g.fillRect(0, 0, W, H); g.strokeStyle = pal.a; g.lineWidth = 6; g.strokeRect(5, 5, W - 10, H - 10); g.fillStyle = '#ffe9b0'; g.font = 'bold 52px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('THE FREE PRESS', W / 2, H / 2 + 3); });
  add(new THREE.PlaneGeometry(36, 6.8).translate(0, 37, 11.2), flat('#ffffff', 0.9, { map: keep(sign) }), shop);

  // ---- sheets that fly when the press runs
  const printed = paint(96, 128, (g, W, H) => { g.fillStyle = '#f4ead0'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a2018'; g.fillRect(10, 10, W - 20, 12); for (let y = 32; y < H - 10; y += 8) g.fillRect(10, y, (W - 20) * (0.55 + rnd() * 0.45), 3); });
  const PAPERS = 90, papers = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(3.4, 4.6)), flat('#ffffff', 0.85, { map: keep(printed), side: THREE.DoubleSide }), PAPERS), loose = Array.from({ length: PAPERS }, () => ({ life: 0, p: V3(), v: V3(), a: V3() })); papers.frustumCulled = false; papers.count = 0; root.add(papers); let next = 0;
  const fling = n => { shop.updateMatrixWorld(); for (let k = 0; k < n; k++) { const q = loose[next++ % PAPERS]; q.life = 3 + rnd() * 2.5; shop.localToWorld(q.p.set((rnd() - 0.5) * 14, 18, 14)); root.worldToLocal(q.p); q.v.set(-6 - rnd() * 24, 20 + rnd() * 28, 6 + rnd() * 16); q.a.set(rnd() * TAU, rnd() * TAU, rnd() * TAU); } };

  // ---- bunting from the tower to the shop and out to the sides
  const strings = [[-70, 58, -68, -4, 52, -96], [4, 52, -96, 72, 56, -62], [-118, 24, -40, -62, 40, -72], [66, 34, -60, 118, 22, -36], [-72, 8, -62, -120, 2, -10], [74, 6, -54, 120, 2, -6]], PER = 26, flags = new THREE.InstancedMesh(keep(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1.5, 0, 0, 1.5, 0, 0, 0, -4, 0], 3))), flat('#ffffff', 0.62, { side: THREE.DoubleSide }), strings.length * PER), hung = [];
  flags.frustumCulled = false; root.add(flags);
  strings.forEach(([ax, ay, az, bx, by, bz], s) => { const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(V3(ax + (bx - ax) * u, ay + (by - ay) * u - 9 * 4 * u * (1 - u), az + (bz - az) * u)); } root.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), keep(new THREE.LineBasicMaterial({ color: '#6a5a44', fog: false }))));
    for (let i = 0; i < PER; i++) { const u = (i + 0.5) / PER, k = hung.length; hung.push({ u, x: ax + (bx - ax) * u, y: ay + (by - ay) * u - 36 * u * (1 - u), z: az + (bz - az) * u, a: Math.atan2(bz - az, bx - ax), s }); flags.setColorAt(k, [red, white, blue, gold][(i + s) % 4]); } });

  // ---- the five lamps: a post, a lantern, and a flame of its own colour once that freedom is lit
  const star = () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.5 : 3.6; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); };
  const lamps = [[-55, -4, -24], [-42, 16, -58], [3, 50, -62], [46, 16, -58], [56, -4, -24]].map(([x, y, z], i) => {
    const g = new THREE.Group(), post = i === 2 ? [] : [new THREE.CylinderGeometry(0.55, 0.9, y - FLOOR, 10).translate(x, (y + FLOOR) / 2, z), new THREE.CylinderGeometry(3.2, 3.8, 2, 14).translate(x, FLOOR + 1, z)]; root.add(g); // (the middle one floats: a post there would stand across the back of the machine)
    add(weld([...post, new THREE.ConeGeometry(4.6, 3.4, 6).translate(x, y + 9.6, z), new THREE.CylinderGeometry(3, 1.4, 1.6, 6).translate(x, y + 0.4, z), ...[0, 1, 2, 3, 4, 5].map(k => new THREE.CylinderGeometry(0.22, 0.22, 7, 5).translate(x + Math.cos(k / 6 * TAU) * 3.3, y + 4.6, z + Math.sin(k / 6 * TAU) * 3.3))]), iron, g);
    const glass = flat('#ffffff', 0.04, { transparent: true, opacity: 0.9 }); add(new THREE.CylinderGeometry(2.7, 2.7, 6.6, 12).translate(x, y + 4.6, z), glass, g);
    const mark = flat('#ffffff', 0.12, { side: THREE.DoubleSide }), s = add(star(), mark, g); s.position.set(x, y + 15, z);
    const halo = add(new THREE.CircleGeometry(9, 32), flat('#000000', 1, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3 }), g); halo.position.set(x, y + 5, z - 3.6);
    return { at: V3(x, y + 5, z), glass, mark, halo, s, on: 0, flash: 0, c: tints[i] };
  });

  // ---- a light on the paving for every name on the petition, and the people's lanterns on the green
  const NAMES = 200, names = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.62, 6, 4)), flat('#ffffff', 1), NAMES), dim = new THREE.Color('#141a30'); names.frustumCulled = false; root.add(names);
  for (let i = 0; i < NAMES; i++) { const half = i % 2, k = i >> 1, row = k % 5, col = k / 5 | 0, x = (half ? 1 : -1) * (31 + col * 2.5 + row * 0.5), z = 4 + row * 4.2 + Math.sin(col * 0.7) * 1.4; names.setMatrixAt(i, m4.makeTranslation(x, FLOOR + 0.9, z)); names.setColorAt(i, dim); }
  const CROWD = 60, crowd = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.95, 8, 6)), flat('#ffffff', 1), CROWD), folk = Array.from({ length: CROWD }, (_, i) => ({ x: -92 + rnd() * 52, z: -30 + rnd() * 46, h: 5 + rnd() * 3, p: rnd() * TAU, c: [gold, warm, white, gold][i % 4] })); crowd.frustumCulled = false; crowd.count = 0; root.add(crowd);

  // ---- fireworks
  const burst = (x, y, z, c, n = 90) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, b = Math.acos(rnd() * 2 - 1), q = 34 + rnd() * 26; stage.sparks.emit(x, y, z, Math.sin(b) * Math.cos(a) * q, Math.cos(b) * q, Math.sin(b) * Math.sin(a) * q, { life: 1 + rnd() * 1.1, c, w: 0.45 + rnd() * 0.4, k: 1.5, grav: 26, drag: 1.5 }); } };
  let t = 0, mask = 0, win = 0, jack = false, jump = 0, ring = 0, peal = 0, press = 1, names0 = 0, want = 0, shown = 0, rockets = 0, gathered = 4, flashShop = 0;
  const air = { air: 0.001, fog: 0.012, fogC: new THREE.Color('#3b4a9a'), airC: new THREE.Color(0.004, 0.005, 0.014), smokeA: new THREE.Color('#8ea0ff'), smokeB: new THREE.Color('#ffb080'), smokeK: 0.035 };

  return {
    root, air, law: { x: 420, y: 30, z: 0.35, w: 1.2 }, plinth: false, rig: false, stepAside: true,
    cue(name, S, e = {}) {
      if (name === 'toll') { const w = waves[ring++ % 3]; w.set(0.04, 1); jump = 1; peal = 1; }
      else if (name === 'freedom') { mask = e.mask ?? mask; const l = lamps[e.i]; if (l) { l.flash = 1; burst(l.at.x, l.at.y + 10, l.at.z, l.c, 50); gathered = Math.min(CROWD, gathered + 8); } }
      else if (name === 'press') { press = 0; flashShop = 1; fling(14); }
      else if (name === 'assemble') { gathered = Math.min(CROWD, gathered + (e.go ? 6 : 2)); if (e.go) burst(-66, FLOOR + 22, -12, gold, 45); }
      else if (name === 'petition') { if (e.granted) { names0 = 1.6; burst(-44, -26, 14, gold, 60); burst(44, -26, 14, gold, 60); } else want = e.n / (e.of || 1); }
      else if (name === 'win') { jack = true; rockets = 0; jump = 1; S.shake(0.8, 1); for (const l of lamps) l.flash = 1; gathered = CROWD; fling(30); for (let i = 0; i < 5; i++) burst(-80 + i * 40, 34 + (i % 2) * 18, -92, tints[i], 80); }
      else if (name === 'round') { jump = 1; for (const k of [-1, 1]) burst(k * 62, 38, -70, k < 0 ? red : blue); }
      else if (name === 'over') { jack = false; mask = 0; gathered = 8; }
    },
    lights(S) {
      const k = 1 + win * 0.6 + peal * 0.4;
      S.lamps([blue, red, win > 0.3 ? gold : warm], [380 * k, 380 * k, 620 * k]);
    },
    update(dt, S) {
      t = S.t % 600; win = S.win; skyU.t.value = t; skyU.win.value = win;
      for (const w of waves) if (w.y > 0) { w.x += dt * 0.62; w.y = Math.max(0, w.y - dt * 0.85); }
      jump = Math.max(0, jump - dt * 1.5); peal = Math.max(0, peal - dt * 1.3); flashShop = Math.max(0, flashShop - dt * 1.8);
      // the bell of the tower goes with the bell on the board
      const b = S.sim?.swing; bell.rotation.z = b ? b.a * 1.1 : Math.sin(t * 0.8) * 0.05; bronze.emissiveIntensity = 0.06 + peal * 0.5; towerGlow.material.color.copy(gold).multiplyScalar(0.14 + peal * 0.6);
      hands[0].rotation.z = -t * 0.011; hands[1].rotation.z = -t * 0.13;
      press = Math.min(1, press + dt / 0.4); platen.position.set(0, 20 - Math.sin(Math.min(1, press * 1.5) * Math.PI) * 7.5, 12.4); pane.color.set('#ffc878').multiplyScalar(0.62 + flashShop * 0.9 + win * 0.2);
      // sheets
      let n = 0; for (const q of loose) { if (q.life <= 0) continue; q.life -= dt; q.v.y -= 17 * dt; q.v.multiplyScalar(1 - dt * 0.55); q.v.x += Math.sin(t * 3 + q.a.x) * 14 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < FLOOR + 1) { q.p.y = FLOOR + 1; q.v.set(0, 0, 0); } else { q.a.x += dt * 2.4; q.a.y += dt * 1.7; } m4.compose(q.p, quat.setFromEuler(eu.set(q.a.x, q.a.y, q.a.z)), one); papers.setMatrixAt(n++, m4); } papers.count = n; papers.instanceMatrix.needsUpdate = true;
      // bunting: a breeze, and a jump at every toll
      hung.forEach((f, i) => { const sway = Math.sin(t * 1.6 + f.u * 7 + f.s * 2), kick = Math.sin(f.u * Math.PI) * jump; m4.compose(v.set(f.x, f.y + sway * 0.3 + kick * Math.sin(t * 17 + f.u * 9) * 2.4, f.z), quat.setFromEuler(eu.set(sway * 0.28 + kick * Math.sin(t * 13 + i) * 0.9, -f.a, 0, 'YXZ')), one); flags.setMatrixAt(i, m4); }); flags.instanceMatrix.needsUpdate = true;
      // lamps
      lamps.forEach((l, i) => { const lit = jack ? 0.6 + 0.4 * Math.sin(t * 9 - i * 1.26) : mask >> i & 1; l.on = ease(l.on, lit, dt, 7); l.flash = Math.max(0, l.flash - dt * 1.2); const k = l.on + l.flash;
        l.glass.color.copy(l.c).multiplyScalar(0.05 + k * 1.25); l.mark.color.copy(l.c).multiplyScalar(0.1 + k * 1.1); l.halo.material.color.copy(l.c).multiplyScalar(k * 0.7); l.s.rotation.y = t * (0.3 + l.on * 1.4) + i; l.s.scale.setScalar(1 + l.flash * 0.7);
        if (k > 0.05) S.glow(l.at.x, l.at.y, l.at.z, l.c, k * 1.1); });
      // names
      names0 = Math.max(0, names0 - dt); const lib = S.game?.lib, of = S.game?.R?.petition; if (lib && of) want = lib.sign / of; shown = ease(shown, names0 > 0 ? 1 : want, dt, 6);
      const count = Math.round(shown * NAMES); for (let i = 0; i < NAMES; i++) names.setColorAt(i, i < count ? (names0 > 0 ? gold : warm) : dim); names.instanceColor.needsUpdate = true;
      // the crowd's lanterns
      crowd.count = Math.round(gathered); folk.forEach((f, i) => { if (i >= crowd.count) return; m4.makeTranslation(f.x, FLOOR + f.h + Math.sin(t * 1.4 + f.p) * 0.5 + Math.max(0, Math.sin(t * 7 + f.p)) * (win + jump * 0.6) * 3, f.z); crowd.setMatrixAt(i, m4); crowd.setColorAt(i, f.c); }); crowd.instanceMatrix.needsUpdate = true; if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
      if (jack) { rockets -= dt; if (rockets <= 0) { rockets = 0.3 + rnd() * 0.3; burst(-110 + rnd() * 220, 16 + rnd() * 50, -80 - rnd() * 50, tints[rnd() * 5 | 0], 70); } }
      S.glow(-74, 26, -68, gold, 0.45 + peal * 1.6); S.glow(70, -36, -52, warm, 0.5 + flashShop * 1.6);
    },
    dispose() { for (const q of own) q.dispose(); },
  };
}
