// What the moving parts look like. Each entry builds one board element in 3D and returns how it moves:
//   update(dt, sim, fx, t)  every frame: follow the simulator's part (fx: is a jackpot or a reach on?)
//   poke(id, e)             a sensor or part with this id fired: a ball in, a cannon shot, a knock
//   signal(name, data)      news from the rules: a hole filled, a horse moved
// Board cm, z toward the player: balls roll at z 0.62, nail heads end at 1.2, the glass is at 1.9.
import * as THREE from 'three';
import { notched } from './layout.js';
import { fades } from './fade.js';
import { layOut, spun, fluted, inker, box, dot, roundRectAt } from './relief.js';
const TAU = Math.PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
const slab = (sh, depth, bevel = 0.08) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 });
const pin = (r, h, n = 28, b = Math.min(0.1, r * 0.3)) => spun([[0, h / 2], [r - b * 2, h / 2], [r - b * 1.7, h / 2 + b * 0.5], [r - b, h / 2 + b * 0.4], [r - b * 0.3, h / 2], [r, h / 2 - b * 0.8], [r, -h / 2], [0, -h / 2]], n); // short axle toward the player, its end turned with a step and a bevel
const along = g => { layOut(g); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); return g; }; // wood grain along x
const ease = (v, to, dt, k) => v + (to - v) * Math.min(1, dt * k);

// a moulded, printed piece: solid from z − th up to its raised picture (nothing if the pack has no such picture)
function printed(c, art, w, h, z, th = 0.5, glow = 0.08, o = {}) { const m = c.print(art, w, h, { depth: Math.min(0.26, 0.1 + Math.min(w, h) * 0.06), thick: th, bevel: 0.1, ...o }, { glow }); if (m) m.position.z = z - th; return m; }
// notched wheel with balls that ride in its notches: a caught ball stays in its notch until that notch comes round to the bottom
function wheel(c, x, y, n, r, colors, art) {
  const N = notched(n, r), g = new THREE.Group(); g.position.set(x, y, 0);
  const disc = c.part(`wheel-${n}-${r}-${colors.body}`, r * 2, r * 2, 48, (q, k) => { // raised rim round the notches, ribs between them
    const ink = inker(q, k), out = () => { q.beginPath(); N.segs.forEach((s, i) => (i ? q.lineTo(r + s.ax, r - s.ay) : q.moveTo(r + s.ax, r - s.ay))); q.closePath(); }; out(); ink(colors.body, 0.45); q.fill(); q.save(); out(); q.clip(); ink(colors.body, 1); q.lineWidth = 0.26; q.lineJoin = 'round'; out(); q.stroke();
    for (let i = 0; i < n; i++) for (const w of [-0.12, 0, 0.12]) { const a = Math.PI / 2 + (i + 0.5) * TAU / n + w; ink(colors.body, 0.8); q.lineWidth = 0.06; q.beginPath(); q.moveTo(r + Math.cos(a) * r * 0.5, r - Math.sin(a) * r * 0.5); q.lineTo(r + Math.cos(a) * r * 0.88, r - Math.sin(a) * r * 0.88); q.stroke(); } q.restore();
  }, { depth: 0.16, thick: 0.82, bevel: 0.07, step: 0.07 }, { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12, glow: 0.05 }); disc.position.z = 0.1; g.add(disc);
  N.notches.forEach(([nx, ny], i) => { // each notch has a lit floor plate in the colour of its prize
    const a = Math.atan2(ny, nx), m = c.lampMat(colors.notch[i], 0.8), q = new THREE.Mesh(c.boxAt(0.16, 1.3, 0.9, Math.cos(a) * (N.floor - 0.1), Math.sin(a) * (N.floor - 0.1), 0.6, a), m); g.add(q);
  });
  const face = r - 1.45; if (face > 0.35) g.add(printed(c, art, face * 2, face * 2, 1.12, 0.1, 0.05, { disc: true }) || c.cast(new THREE.Mesh(spun([[0, 1.16], [face * 0.5, 1.15], [face * 0.55, 1.2], [face * 0.62, 1.15], [face * 0.86, 1.13], [face * 0.92, 1.19], [face, 1.1], [face, 0.9]], 40), c.S.brass)));
  const hub = c.cast(new THREE.Mesh(spun([[0, 0.2], [0.12, 0.18], [0.24, 0.1], [0.28, 0], [0.32, -0.1]], 24), c.S.trim)); hub.position.z = 1.24; g.add(hub); c.group.add(g);
  const pool = [0, 1, 2].map(() => { const b = c.cast(new THREE.Mesh(c.ballGeo, c.S.chrome)); b.visible = false; g.add(b); return { b, t: 9, i: 0 }; });
  return { g, take(i) { const p = pool.reduce((a, b) => a.t > b.t ? a : b); p.t = 0; p.i = i; p.drop = 0; p.b.visible = true; p.b.scale.setScalar(1); p.b.position.set(N.notches[i][0], N.notches[i][1], 0.62); },
    fresh() { for (const p of pool) { p.b.visible = false; p.t = 9; } },
    turn(dt, a) { g.rotation.z = a; for (const p of pool) if (p.b.visible) { p.t += dt; const [nx, ny] = N.notches[p.i], w = Math.atan2(ny, nx) + a; if (p.drop || Math.cos(w + Math.PI / 2) > 0.96 || p.t > 5) { p.drop += dt * 5; p.b.scale.setScalar(Math.max(0.01, 1 - p.drop)); p.b.position.z = 0.62 - p.drop * 0.5; if (p.drop >= 1) { p.b.visible = false; p.t = 9; } } } } };
}
const lampRing = (c, x, y, r, z, col, w = 0.1) => { const m = c.lampMat(col, 0.6); c.add(new THREE.TorusGeometry(r, w, 8, 36).translate(x, y, z), m, false, false); return m; };
const setLamp = (m, v) => m.color.copy(m.userData.base).multiplyScalar(v);
// the simulator's part with this id (a model can be handed from one game to another)
const known = new WeakMap(), circ = (sim, id) => { const m = known.get(sim) || known.set(sim, {}).get(sim); return m[id] ||= sim.circs.find(q => q.id === id); };

export const GIMMICKS = {
  // wings, their housing and the wheel under them
  hane(d, c) {
    const st = d.style || {}, W = d.span, top = d.y + d.len, bot = d.cy - d.r - 1.3, k = 0.55;
    const back = c.add(slab(shape([[d.x - W - k, top + 0.5], [d.x, top + 2.8], [d.x + W + k, top + 0.5], [d.x + W, d.y], [d.x + W - 0.5, d.y - 2.6], [d.x + d.r + 1, d.cy - d.r * 0.45], [d.x, bot], [d.x - d.r - 1, d.cy - d.r * 0.45], [d.x - W + 0.5, d.y - 2.6], [d.x - W, d.y]]), 0.04, 0.02), c.plastic(st.back ?? '#241c2c', 0.03)); back.position.z = 0.01;
    const p = c.print(d.art, (W + 0.7) * 2, top + 2.9 - bot, { depth: 0.06, thick: 0.03, bevel: 0.04, gain: 2.6 }, { glow: 0.1, roughness: 0.4 }); if (p) { p.position.set(d.x, (top + 2.9 + bot) / 2, 0.03); c.group.add(p); } // balls roll over it: shallow, but shaded as if it were deep
    const wh = st.wingH ?? 1.2, wm = c.plastic(st.wing ?? c.pal.a, 0.08);
    const wings = [-1, 1].map(s => {
      const g = new THREE.Group(); g.position.set(d.x + s * (W + 0.1), d.y, 0); if (s < 0) g.scale.y = -1; // drawn for the right wing: ball side up
      const in_ = new THREE.Group(); g.add(in_); in_.add(c.cast(new THREE.Mesh(c.rboxAt(d.len + 0.2, 0.32, 1.15, d.len / 2, 0, 0.62, 0.14, 2), wm)));
      const p = printed(c, d.wing, d.len + 0.7, wh, 1.34, 0.14); if (p) { p.position.x = d.len / 2 + 0.05; p.position.y = 0.3 - wh / 2; in_.add(p); }
      in_.add(c.cast(new THREE.Mesh(pin(0.34, 1.35, 22).translate(0, 0, 0.75), c.metal))); c.group.add(g); return { g, s, id: d.id + (s < 0 ? 'L' : 'R') };
    });
    const w = wheel(c, d.x, d.cy, d.notches, d.r, { body: st.wheel ?? '#e9e2cf', notch: [...Array(d.notches)].map((_, i) => i ? st.lose ?? '#3a3f55' : '#ffcf3a') }, st.wheelArt), v = lampRing(c, d.x, d.cy, d.r + 0.42, 0.14, '#ffcf3a', 0.09); let lit = 0;
    return {
      update(dt, sim, fx, t) { for (const q of wings) { const m = sim.mover(q.id); q.g.rotation.z = m.a; } w.turn(dt, sim.mover(d.id + 'Rotor').a); lit = Math.max(0, lit - dt); setLamp(v, lit > 0 ? 0.6 + 0.6 * Math.sin(t * 24) : fx.win ? 0.5 + 0.3 * Math.sin(t * 10) : 0.28); },
      fresh: w.fresh, poke(id) { if (id === d.id + 'V') { w.take(0); lit = 2.4; } else if (id.startsWith(d.id + 'Lose')) w.take(+id.slice(d.id.length + 4)); },
    };
  },
  // the prize wheel on its own, under a hopper
  rotor(d, c) {
    const st = d.style || {}, hue = { vzone: '#ffcf3a', jackpot: '#ffcf3a', start: '#ff5a4a', side: '#3ad07a', prize: '#3ad07a', lose: '#3a3f55' };
    const w = wheel(c, d.x, d.y, d.notches, d.r, { body: st.wheel ?? '#e9e2cf', notch: d.prizes.map((p, i) => st.notches?.[i] ?? hue[p] ?? hue.lose) }, d.art), ring = lampRing(c, d.x, d.y, d.r + 0.42, 0.14, st.ring ?? '#ffcf3a', 0.09); let lit = 0;
    return { update(dt, sim, fx, t) { w.turn(dt, sim.mover(d.id).a); lit = Math.max(0, lit - dt); setLamp(ring, lit ? 0.6 + 0.6 * Math.sin(t * 24) : 0.28); }, fresh: w.fresh, poke(id) { const i = id.startsWith(d.id) ? +id.slice(d.id.length) : NaN; if (i >= 0) { w.take(i); if (d.prizes[i] !== 'lose') lit = 1.6; } } };
  },
  // water wheel: wooden vanes between the board and a thin front ring, so the balls riding up stay in view
  lift(d, c) {
    const st = d.style || {}, wood = c.wood(st.color ?? '#a8703c'), dark = c.wood(st.dark ?? '#5a3718'), g = new THREE.Group(); g.position.set(d.x, d.y, 0);
    g.add(new THREE.Mesh(new THREE.RingGeometry(d.hub * 0.7, d.r, 48).translate(0, 0, 0.05), dark));
    for (let i = 0; i < d.paddles; i++) { const a = i / d.paddles * TAU, A = a + d.dir * d.sweep, p = [Math.cos(A) * d.hub, Math.sin(A) * d.hub], q = [Math.cos(a) * (d.r - 0.12), Math.sin(a) * (d.r - 0.12)], l = Math.hypot(q[0] - p[0], q[1] - p[1]); g.add(c.cast(new THREE.Mesh(along(c.rboxAt(l + 0.15, 0.22, 1.1, 0, 0, 0, 0.07, 2)).rotateZ(Math.atan2(q[1] - p[1], q[0] - p[0])).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.62), wood))); }
    g.add(c.cast(new THREE.Mesh(layOut(pin(d.hub, 1.15, 48, 0.1)).translate(0, 0, 0.58), wood))); const art = printed(c, st.hubArt, d.hub * 1.86, d.hub * 1.86, 1.2, 0.08, 0.04, { disc: true }); if (art) g.add(art);
    else for (let i = 0; i < 4; i++) g.add(c.cast(new THREE.Mesh(along(c.rboxAt(d.hub * 1.86, 0.3, 0.16, 0, 0, 0, 0.06, 2)).rotateZ(i * Math.PI / 4).translate(0, 0, 1.22), dark)));
    for (const r of [d.r - 0.05, d.hub]) g.add(c.cast(new THREE.Mesh(spun([[r - 0.11, 1.16], [r - 0.11, 1.26], [r - 0.07, 1.31], [r + 0.05, 1.31], [r + 0.09, 1.26], [r + 0.09, 1.16]], 72), dark))); // front ring
    for (let i = 0; i < d.paddles; i++) { const a = (i + 0.5) / d.paddles * TAU; g.add(c.cast(new THREE.Mesh(spun([[0, 0.05], [0.05, 0.04], [0.07, 0]], 10).translate(Math.cos(a) * (d.r - 0.06), Math.sin(a) * (d.r - 0.06), 1.31), c.S.brass), false)); } // studs
    g.add(c.cast(new THREE.Mesh(pin(0.4, 0.5, 24).translate(0, 0, 1.36), c.S.brass))); c.group.add(g);
    return { update(dt, sim) { g.rotation.z = sim.mover(d.id).a; } };
  },
  // bamboo trough, split open toward the player so the balls lying in it can be counted, and the stone it knocks on
  tipper(d, c) {
    const st = d.style || {}, g = new THREE.Group(), len = d.len + d.a, green = c.skin(c.P({ color: st.color ?? '#9db44e', roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.3, side: THREE.DoubleSide }), 'bamboo', 0.9, { coat: 0.4 }), node = c.skin(c.P({ color: st.node ?? '#6f8330', roughness: 0.55 }), 'bamboo', 1); g.position.set(d.x, d.y, 0);
    const inn = new THREE.Group(); inn.scale.x = d.dir; g.add(inn); const mid = (d.len - d.a) / 2;
    inn.add(c.cast(new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, len, 28, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(0).translate(mid, 0.72, 0.72), green)));
    inn.add(c.cast(new THREE.Mesh(c.rboxAt(len + 0.05, 0.2, 1.2, mid, 0, 0.66, 0.09, 2), green)), c.cast(new THREE.Mesh(c.rboxAt(len - 1.85, 0.2, 1.2, (d.len - 1.9 - d.a) / 2, 1.45, 0.66, 0.09, 2), green)), c.cast(new THREE.Mesh(c.rboxAt(0.26, 1.6, 1.2, -d.a, 0.72, 0.66, 0.09, 2), node)));
    for (let u = -d.a + 1.9; u < d.len - 0.8; u += 1.95) inn.add(c.cast(new THREE.Mesh(c.rboxAt(0.16, 0.34, 1.3, u, 0, 0.66, 0.07, 3), node)), ...(u < d.len - 2 ? [c.cast(new THREE.Mesh(c.rboxAt(0.16, 0.34, 1.3, u, 1.45, 0.66, 0.07, 3), node))] : []));
    g.add(c.cast(new THREE.Mesh(pin(0.24, 1.5, 20).translate(0, 0, 0.8), c.S.brass))); c.group.add(g);
    c.add(c.rboxAt(0.55, 2.5, 0.35, d.x, d.y - 1.0, 0.2, 0.1, 3), c.wood('#8a5f38'));
    const up = Math.abs(d.rest ?? 0.3), sx = d.x - d.dir * d.a * Math.cos(up), sy = d.y - d.a * Math.sin(up) - 0.62; const rock = new THREE.SphereGeometry(0.75, 40, 26), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const X = rp.getX(i), Y = rp.getY(i), Z = rp.getZ(i), k = 1 + 0.07 * Math.sin(X * 5 + Z * 3) + 0.05 * Math.sin(Y * 7 - Z * 5) + 0.03 * Math.sin(X * 13 + Y * 11); rp.setXYZ(i, X * k * 1.25, Y * k * 0.62, Z * k * 0.8); } rock.computeVertexNormals(); // lumpy, with a rough skin
    const stone = c.add(layOut(rock), c.skin(c.M({ color: '#9a988f', roughness: 0.95 }), 'stone', 1)); stone.position.set(sx, sy, 0.55);
    return { update(dt, sim) { g.rotation.z = sim.mover(d.id).a; } };
  },
  seesaw(d, c) {
    const st = d.style || {}, g = new THREE.Group(), L = d.len, col = st.color ?? c.pal.a, W = L * 2 + 0.4, H = 1.2; g.position.set(d.x, d.y, 0);
    const beam = c.part(`seesaw-${L}-${col}`, W, H, 50, (q, k) => { // shallow V, a groove along each arm and a stud at each end
      const ink = inker(q, k), v = (o, e) => { q.beginPath(); q.moveTo(W / 2 - L - 0.05 + e, H / 2 - 0.42 + o); q.lineTo(W / 2, H / 2 - 0.17 + o); q.lineTo(W / 2 + L + 0.05 - e, H / 2 - 0.42 + o); }; q.lineCap = q.lineJoin = 'round'; ink(col, 1); q.lineWidth = 0.34; v(0.17, 0.12); q.stroke(); ink(col, 0.45); q.lineWidth = 0.13; v(0.17, 0.7); q.stroke(); for (const s of [-1, 1]) { ink('#fff4d8', 1); dot(q, W / 2 + s * (L - 0.2), H / 2 - 0.4 + 0.19, 0.075); q.fill(); }
    }, { depth: 0.14, thick: 1.0, bevel: 0.1, step: 0.05 }, { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12, glow: 0.06 }); beam.position.set(0, 0.05, 0.08); g.add(beam);
    g.add(c.cast(new THREE.Mesh(pin(0.42, 1.35, 24).translate(0, 0, 0.75), c.metal))); c.group.add(g);
    c.add(slab(shape([[-0.85, -2.1], [0.85, -2.1], [0.16, -0.2], [-0.16, -0.2]]), 0.3, 0.05).translate(d.x, d.y, 0.05), c.metal);
    return { update(dt, sim) { g.rotation.z = sim.mover(d.id).a; } };
  },
  // cannon: barrel on a spoked wheel. It jumps back when it fires, with a flash and a puff
  cannon(d, c) {
    const st = d.style || {}, iron = c.tint(c.S.iron, st.color), dark = c.tint(c.S.iron, '#1a1512'), g = new THREE.Group(), b = new THREE.Group(), L = d.muzzle; g.position.set(d.x, d.y, 0); g.add(b);
    const prof = [[0, -1.3], [0.35, -1.25], [0.42, -1.02], [0.95, -0.9], [1.02, -0.3], [0.98, 0.3], [1.04, 0.36], [1.04, 0.56], [0.92, 0.62], [0.8, L - 0.75], [0.9, L - 0.7], [0.94, L - 0.2], [0.82, L - 0.1], [0.6, L - 0.1], [0.58, L - 0.7]];
    b.add(c.cast(new THREE.Mesh(spun(prof, 40).rotateY(Math.PI / 2).scale(1, 1, 0.8).translate(0, 0, 0.86), iron))); const bore = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24).rotateY(Math.PI / 2).translate(L - 0.68, 0, 0.86), dark); b.add(bore); c.group.add(g);
    const wood = c.wood(st.wheel ?? '#a83a2a'), whl = new THREE.Group(); whl.position.set(d.x, d.y, 1.62); whl.add(c.cast(new THREE.Mesh(layOut(spun([[0.84, -0.1], [0.84, 0.08], [0.88, 0.13], [1.0, 0.13], [1.06, 0.09], [1.06, -0.1]], 48)), wood)), c.cast(new THREE.Mesh(spun([[1.05, -0.09], [1.12, -0.07], [1.14, 0], [1.12, 0.07], [1.05, 0.09]], 48), c.S.iron))); for (let i = 0; i < 4; i++) whl.add(c.cast(new THREE.Mesh(along(c.rboxAt(1.8, 0.15, 0.13, 0, 0, 0, 0.05, 2)).rotateZ(i * Math.PI / 4), wood))); whl.add(c.cast(new THREE.Mesh(pin(0.24, 0.3, 20), c.S.brass))); c.group.add(whl);
    c.add(slab(shape([[-1.5, -2.0], [1.5, -2.0], [0.7, -0.4], [-0.7, -0.4]]), 0.3, 0.05).translate(d.x, d.y, 0.04), wood);
    const sprite = (col, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.T.spot, color: col, transparent: true, opacity: 0, depthWrite: false, blending: o })); s.position.set(L + 0.6, 0, 1.3); b.add(s); return s; };
    const flash = sprite(0xffc46a, THREE.AdditiveBlending), puff = sprite(0xb9b2aa, THREE.NormalBlending); let t = 9;
    return {
      update(dt, sim) { t += dt; g.rotation.z = sim.mover(d.id + 'Barrel').a; const k = Math.max(0, 1 - t / 0.35); b.position.x = -0.75 * k * k; whl.rotation.z = 0.5 * k * k; flash.material.opacity = Math.max(0, 1 - t / 0.12) * 0.9; flash.scale.setScalar(3.4); const u = Math.min(1, t / 0.9); puff.material.opacity = t < 0.9 ? 0.34 * (1 - u) : 0; puff.scale.setScalar(1.6 + u * 3.4); puff.position.x = L + 0.7 + u * 1.6; },
      poke(id, e) { if (id === d.id && e.t === 'fire') t = 0; },
    };
  },
  // two cords, a bar and the catcher's cup under it
  trapeze(d, c) {
    const st = d.style || {}, g = new THREE.Group(), hw = d.hw, L = d.len, m = c.plastic(st.color ?? c.pal.a, 0.06); g.position.set(d.x, d.y, 0);
    for (const s of [-1, 1]) { const a = Math.atan2(s * (hw + 0.4), L - 1.0), l = Math.hypot(hw + 0.4, L - 1.0); g.add(c.cast(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, l, 8).translate(0, -l / 2, 0).rotateZ(a).translate(0, 0, 0.62), c.S.brass))); g.add(c.cast(new THREE.Mesh(c.rboxAt(1.2, 0.26, 1.0, 0, 0, 0, 0.1, 1).rotateZ(Math.atan2(1, s * 0.45)).translate(s * (hw + 0.22), -L + 0.5, 0.62), m))); }
    g.add(c.cast(new THREE.Mesh(c.rboxAt(hw * 2 + 0.25, 0.26, 1.0, 0, -L, 0.62, 0.1, 3), m))); const h = st.artH ?? 3, p = printed(c, d.art, st.artW ?? 3, h, 1.34, 0.14); if (p) { p.position.y = -L + (st.artY ?? -h / 2 + 0.6); g.add(p); }
    const lamp = c.lampMat('#ffcf3a', 0.6), bar = new THREE.Mesh(c.boxAt(hw * 2 - 0.2, 0.14, 0.1, 0, -L + 0.02, 1.16), lamp); g.add(bar); c.group.add(g); c.add(pin(0.45, 1.2, 28).translate(d.x, d.y, 0.68), c.metal); let lit = 0;
    return { update(dt, sim, fx, t) { g.rotation.z = sim.mover(d.id + 'Arm').a; lit = Math.max(0, lit - dt); setLamp(lamp, lit ? 0.6 + 0.6 * Math.sin(t * 24) : 0.55); }, poke(id) { if (id === d.id) lit = 2.4; } };
  },
  // pocket on wheels, on a length of track
  shuttle(d, c) {
    const st = d.style || {}, g = new THREE.Group(), hw = d.hw, f = d.funnel, m = c.plastic(st.color ?? c.pal.c, 0.08), x0 = d.run + hw + 0.5, yR = d.y - 1.72; g.position.set(d.x, d.y, 0);
    c.add(c.rboxAt(x0 * 2, 0.16, 0.5, d.x, yR, 0.62, 0.06, 2), c.railMat); const tie = c.wood('#7a5836'); for (let u = -x0 + 0.4; u < x0; u += 1.15) c.add(c.rboxAt(0.36, 0.3, 1.0, d.x + u, yR - 0.2, 0.6, 0.06, 2), tie);
    g.add(c.cast(new THREE.Mesh(c.rboxAt(hw * 2 + 0.55, 0.95, 1.0, 0, -0.75, 0.6, 0.14, 2), m)), new THREE.Mesh(c.boxAt(hw * 2 - 0.1, 0.6, 0.75, 0, 0, 0.5), c.S.cavity));
    for (const s of [-1, 1]) { g.add(c.cast(new THREE.Mesh(c.rboxAt(Math.hypot(f, 1.1) + 0.15, 0.24, 1.0, 0, 0, 0, 0.09, 1).rotateZ(Math.atan2(1.1, s * f)).translate(s * (hw + f / 2), 0.75, 0.6), m)), c.cast(new THREE.Mesh(c.rboxAt(0.24, 1.1, 1.0, s * hw, -0.3, 0.6, 0.09, 1), m))); }
    const tyre = c.tint(c.S.iron, '#3a3a42'), wh = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * (hw - 0.15), -1.28, 1.12); w.add(c.cast(new THREE.Mesh(spun([[0, 0.16], [0.08, 0.15], [0.12, 0.08], [0.27, 0.07], [0.3, 0.13], [0.36, 0.13], [0.4, 0.06], [0.4, -0.12]], 28), tyre))); for (const q of [0, Math.PI / 2]) w.add(new THREE.Mesh(c.rboxAt(0.56, 0.09, 0.08, 0, 0, 0.1, 0.03, 2).rotateZ(q), c.S.brass)); g.add(w); return w; });
    const p = printed(c, d.art, st.artW ?? hw * 2 + 1.4, st.artH ?? 1.9, 1.32, 0.14); if (p) { p.position.y = st.artY ?? -0.55; g.add(p); }
    const lamp = c.lampMat(st.lamp ?? c.pal.c, 0.6); g.add(new THREE.Mesh(c.boxAt(hw * 2, 0.12, 0.08, 0, -0.22, 1.14), lamp)); c.group.add(g); let lit = 0;
    return { update(dt, sim, fx, t) { const q = sim.mover(d.id + 'Cart'); g.position.set(q.x, q.y, 0); for (const w of wh) w.rotation.z = -q.x / 0.4; lit = Math.max(0, lit - dt); setLamp(lamp, lit ? 1.1 : 0.45 + 0.1 * Math.sin(t * 2)); }, poke(id) { if (id === d.id) lit = 0.5; } };
  },
  // spring bumper: skirt, lit collar and a cap that ducks when it throws a ball
  popper(d, c) {
    const st = d.style || {}, r = d.r, col = c.lampMat(st.lamp ?? c.pal.c, 0.7), g = new THREE.Group(); g.position.set(d.x, d.y, 0);
    c.add(layOut(slab(fluted(r * 0.9, Math.round(r * 16), 0.045), 0.62, 0.05)).translate(d.x, d.y, 0.06), c.plastic(st.skirt ?? '#f2efe6', 0.03)); c.add(spun([[r * 0.88, 0.02], [r * 0.9, 0.2], [r * 0.95, 0.26], [r * 1.0, 0.22], [r * 1.03, 0.1], [r * 1.03, 0]], 48).translate(d.x, d.y, 0), c.metal);
    const ring = c.cast(new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, 0.13, 10, 40), col)); g.add(ring); const cap = new THREE.Group(); g.add(cap); const tx = printed(c, d.art, r * 1.76, r * 1.76, 0.28, 0.08, 0.12, { disc: true });
    cap.add(c.cast(new THREE.Mesh(spun([[0, 0.24], [r * 0.84, 0.24], [r * 0.86, 0.33], [r * 0.9, 0.36], [r * 0.95, 0.31], [r * 0.99, 0.16], [r * 0.99, 0.06], [r * 0.95, 0]], 56), c.plastic(st.color ?? c.pal.a, 0.12)))); if (tx) cap.add(tx); c.group.add(g); let f = 0, full = 0;
    const N = 12, studs = d.role === 'charge' && new THREE.InstancedMesh(spun([[0, 0.1], [0.07, 0.09], [0.12, 0.05], [0.14, 0]], 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), N), dark = new THREE.Color('#4a2c08'), lit = new THREE.Color(st.lamp ?? c.pal.c).multiplyScalar(1.35), show = () => { for (let i = 0; i < N; i++) studs.setColorAt(i, i < Math.round(full * N) ? lit : dark); studs.instanceColor.needsUpdate = true; };
    if (studs) { const M = new THREE.Matrix4(); for (let i = 0; i < N; i++) { const a = Math.PI / 2 - (i + 0.5) / N * TAU; studs.setMatrixAt(i, M.makeTranslation(d.x + Math.cos(a) * (r + 0.42), d.y + Math.sin(a) * (r + 0.42), 0.01)); } show(); c.group.add(studs); }
    return { fresh() { if (studs) { full = 0; show(); } }, signal(k, v) { if (studs && k === 'charge' && (!v.id || v.id === d.id)) { full = v.k; show(); } }, update(dt, sim, fx, t) { const o = circ(sim, d.id); if (o.flash) { f = 1; o.flash = 0; } f = Math.max(0, f - dt * 5); ring.position.z = 0.98 - f * 0.28; cap.position.z = 1.1 - f * 0.16; setLamp(col, 0.4 + (full >= 1 ? 0.45 + 0.2 * Math.sin(t * 7 + d.x) : 0) + f * 1.1 + (fx.win ? 0.35 * (0.5 + 0.5 * Math.sin(t * 12 + d.x)) : 0)); } };
  },
  bell(d, c) {
    const g = new THREE.Group(), r = d.r; g.position.set(d.x, d.y + r, 0.66); // hangs from its top
    g.add(c.cast(new THREE.Mesh(spun([[0, 0], [r * 0.3, -0.04], [r * 0.46, -r * 0.2], [r * 0.53, -r * 0.42], [r * 0.56, -r * 0.46], [r * 0.56, -r * 0.54], [r * 0.55, -r * 0.6], [r * 0.6, -r * 1.05], [r * 0.7, -r * 1.34], [r * 0.76, -r * 1.36], [r * 0.79, -r * 1.44], [r * 0.82, -r * 1.55], [r * 1.0, -r * 1.75], [r * 0.95, -r * 1.85], [r * 0.7, -r * 1.7]], 40).rotateX(-Math.PI / 2).scale(1, 1, 0.72), c.S.brass)), c.cast(new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 12, 8).translate(0, -r * 1.85, 0), c.S.brass)), c.cast(new THREE.Mesh(new THREE.TorusGeometry(r * 0.2, 0.06, 6, 16).translate(0, 0.1, 0), c.S.brass))); c.group.add(g);
    c.add(c.rboxAt(0.9, 0.24, 0.9, d.x, d.y + r + 0.28, 0.45, 0.08, 1), c.metal); return { update(dt, sim) { g.rotation.z = circ(sim, d.id).a; } };
  },
  // holes of a ball table: a brass rim, and the ball that fell in stays in sight until the card is cleared
  holes(d, c) {
    const st = d.style || {}, r = d.r, cells = {}; for (const h of d.cells) {
      c.add(new THREE.CircleGeometry(r, 32).translate(h.x, h.y, 0.012), c.S.cavity, false, false); const lamp = c.lampMat(st.lamp ?? '#ffcf3a', 0.3); c.add(spun([[r - 0.03, 0.01], [r, 0.1], [r + 0.05, 0.14], [r + 0.11, 0.12], [r + 0.17, 0.04], [r + 0.18, 0]], 44).translate(h.x, h.y, 0), st.rim === 'chrome' ? c.S.trim : c.S.brass, false, true);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(r + 0.24, 0.06, 6, 36), lamp); glow.position.set(h.x, h.y, 0.04); c.group.add(glow); const b = c.cast(new THREE.Mesh(c.ballGeo, c.S.chrome)); b.visible = false; c.group.add(b); cells[h.id] = { h, lamp, b, on: 0, t: 0, line: 0 };
    }
    return {
      update(dt, sim, fx, t) { for (const k in cells) { const q = cells[k]; q.t += dt; q.line = Math.max(0, q.line - dt); if (q.b.visible) { const u = Math.min(1, q.t / 0.14); q.b.position.set(q.x0 + (q.h.x - q.x0) * u, q.y0 + (q.h.y - q.y0) * u, q.on ? 0.62 - 0.5 * u : 0.12 - q.t * 3); if (!q.on && q.t > 0.3) q.b.visible = false; } setLamp(q.lamp, q.line ? 0.7 + 0.5 * Math.sin(t * 20) : q.on ? 0.85 : 0.12); } },
      poke(id, e) { const q = cells[id]; if (q) { q.x0 = e.x; q.y0 = e.y; } }, fresh() { for (const k in cells) Object.assign(cells[k], { on: 0, line: 0 }).b.visible = false; },
      signal(k, v) { if (k === 'cell') { const q = cells[v.id]; q.on = 1; q.t = 0; q.x0 ??= q.h.x; q.y0 ??= q.h.y; q.b.visible = true; } else if (k === 'line') for (const id of v.cells) cells[id].line = 1.8; else if (k === 'card') for (const id in cells) { const q = cells[id]; if (q.on) { q.on = 0; q.t = 0; } } },
    };
  },
  // railway points: the arm, and an arrow lamp for the side the next ball will take
  switch(d, c) {
    const st = d.style || {}, g = new THREE.Group(); g.position.set(d.x, d.y, 0); const A = d.arm + 0.5, col = st.color ?? '#c8323c', arm = c.part(`points-${d.arm}-${col}`, A, 0.5, 56, (q, k) => { const ink = inker(q, k); ink(col, 0.5); box(q, 0.03, 0.08, A - 0.06, 0.34, 0.16); q.fill(); ink(col, 1); q.lineWidth = 0.07; box(q, 0.08, 0.12, A - 0.16, 0.26, 0.12); q.stroke(); ink('#fff4d8', 1); q.beginPath(); q.moveTo(A - 0.2, 0.25); q.lineTo(A - 0.5, 0.16); q.lineTo(A - 0.5, 0.34); q.closePath(); q.fill(); }, { depth: 0.12, thick: 1.0, bevel: 0.08, step: 0.05 }, { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12, glow: 0.08 });
    arm.position.set(d.arm / 2, 0, 0.1); g.add(arm, c.cast(new THREE.Mesh(pin(0.34, 1.3, 24).translate(0, 0, 0.72), c.S.brass))); c.group.add(g);
    const pw = d.w * 2 + 0.3, ph = 4.3, back = c.part(`frogplate-${pw}-${st.back}`, pw, ph, 40, (q, k) => { const ink = inker(q, k), base = st.back ?? '#1e2a30'; ink(base, 0.45); q.fillRect(0, 0, pw, ph); ink(base, 1); q.lineWidth = 0.1; box(q, 0.12, 0.12, pw - 0.24, ph - 0.24, 0.16); q.stroke(); for (const X of [0.32, pw - 0.32]) for (const Y of [0.32, ph - 0.32]) { ink('#d8c890', 1); dot(q, X, Y, 0.11); q.fill(); ink('#3a3222', 0.5); q.fillRect(X - 0.09, Y - 0.018, 0.18, 0.036); } for (const s of [-1, 1]) { ink('#05070a', 0); const X = pw / 2 + s * 0.82, Y = ph - 0.7; q.beginPath(); q.moveTo(X, Y + 0.54); q.lineTo(X - 0.47, Y - 0.27); q.lineTo(X + 0.47, Y - 0.27); q.closePath(); q.fill(); } // seats of the two arrow lamps
      }, { depth: 0.05, thick: 0.05, bevel: 0.03, gain: 1.8, alpha: roundRectAt(pw, ph, 0.2) }, { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, glow: 0.03 }); back.position.set(d.x, d.y + 2.45 - ph / 2, 0); c.fixed(back); const L = [-1, 1].map(s => { const m = c.lampMat(st.lamp ?? '#ffcf3a', 0.5); c.group.add(new THREE.Mesh(new THREE.CircleGeometry(0.4, 3).rotateZ(-Math.PI / 2).translate(d.x + s * 0.82, d.y - 1.15, 0.14), m)); return m; });
    return { update(dt, sim) { const m = sim.mover(d.id); g.rotation.z = m.a; setLamp(L[0], m.on ? 1 : 0.14); setLamp(L[1], m.on ? 0.14 : 1); } }; // on = leaning right = the next ball goes left
  },
  // clear shelf the balls roll to and fro on, lit from below
  stage(d, c) {
    const pts = []; for (const s of [-1, 1]) { const q = []; for (let i = 0; i <= 8; i++) { const u = d.gap + (d.w - d.gap) * i / 8; q.push([d.x + s * u, d.y + d.depth * Math.pow(i / 8, 1.6)]); } pts.push(q); }
    const m = c.P({ color: d.style?.color ?? c.pal.b, transparent: true, opacity: 0.32, roughness: 0.08, clearcoat: 1, depthWrite: false }), l = c.lampMat(d.style?.color ?? c.pal.b, 0.5);
    for (const q of pts) { const sh = shape([...q, ...q.map(([x, y]) => [x, y - 0.75]).reverse()]); const a = new THREE.Mesh(slab(sh, 0.92, 0.04).translate(0, 0, 0.16), m); a.renderOrder = 2; c.group.add(a); c.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q.map(([x, y]) => V3(x, y - 0.75, 0.62))), 16, 0.07, 6), l, false, false); } c.dyn.leds.push(l);
  },
  magnet(d, c) {
    const red = c.plastic(d.style?.color ?? '#d0222e', 0.06), g = new THREE.Group(); g.position.set(d.x, d.y, 0.62); g.add(c.cast(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.3, 12, 24, Math.PI).scale(1, 1, 1.3), red))); for (const s of [-1, 1]) g.add(c.cast(new THREE.Mesh(c.rboxAt(0.6, 0.55, 0.78, s * 0.62, -0.26, 0, 0.08, 1), red)), c.cast(new THREE.Mesh(c.rboxAt(0.6, 0.42, 0.78, s * 0.62, -0.7, 0, 0.06, 1), c.S.trim))); c.group.add(g);
    const l = c.lampMat('#8fe8ff', 0.2), a = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 6, 24), l); a.position.set(d.x, d.y - 1.5, 0.3); c.group.add(a); let hold = 0, beam = null;
    if (d.style?.beam) { const q = new THREE.BufferGeometry(), h = 3.4, k = new THREE.Color(d.style.beam); q.setAttribute('position', new THREE.Float32BufferAttribute([-0.55, 0, 0, 0.55, 0, 0, -1.5, -h, 0, 1.5, -h, 0], 3)); q.setAttribute('color', new THREE.Float32BufferAttribute([k.r, k.g, k.b, k.r, k.g, k.b, 0, 0, 0, 0, 0, 0], 3)); q.setIndex([0, 2, 1, 1, 2, 3]); beam = new THREE.Mesh(q, fades(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); beam.position.set(d.x, d.y - 0.9, 0.9); beam.renderOrder = 4; c.group.add(beam); }
    return { update(dt, sim, fx, t) { hold = Math.max(0, hold - dt); if (beam) beam.material.opacity = ease(beam.material.opacity, hold ? 0.5 + 0.12 * Math.sin(t * 23) : 0.1 + 0.03 * Math.sin(t * 2), dt, 9); g.position.x = d.x + (hold ? Math.sin(t * 60) * 0.03 : 0); setLamp(l, hold ? 0.8 + 0.4 * Math.sin(t * 30) : 0.15); }, poke(id, e) { if (id === d.id) hold = e.delay; } };
  },
  // race track: each runner slides along its lane to where the rules put it, bobbing while it moves
  track(d, c) {
    const st = d.style || {}, n = d.runners.length, pad = st.pad ?? 1.3, x0 = d.x - d.w / 2 + pad, x1 = d.x + d.w / 2 - pad; c.add(c.rboxAt(d.w + 0.6, d.h + 0.5, 0.12, d.x, d.y, 0.06, 0.05, 2), c.plastic(st.back ?? '#1c3a26', 0.03));
    const pn = c.print(d.art, d.w, d.h, { depth: 0.07, thick: 0.03, bevel: 0.04, gain: 2 }, { glow: 0.12, roughness: 0.45, clearcoat: 0.5 }); if (pn) { pn.position.set(d.x, d.y, 0.1); c.group.add(pn); }
    const run = d.runners.map((r, i) => { const y = d.y + (n - 1) * d.lane / 2 - i * d.lane, g = new THREE.Group(); g.add(printed(c, r.art, r.w ?? 2.6, r.h ?? 1.6, 0.85, 0.3, 0.14) || c.cast(new THREE.Mesh(c.rboxAt(1.6, 0.8, 0.5, 0, 0, 0.6, 0.2, 3), c.plastic(r.color ?? c.pal.led[i % c.pal.led.length], 0.1)))); g.position.set(x0, y, 0); c.group.add(g); return { g, y, x: x0, to: x0, go: 0 }; });
    let win = -1, t0 = 0; return {
      update(dt, sim, fx, t) { run.forEach((r, i) => { const v = Math.abs(r.to - r.x); r.x = ease(r.x, r.to, dt, 2.2); r.go = ease(r.go, v > 0.05 ? 1 : 0, dt, 8); r.g.position.set(r.x, r.y + Math.abs(Math.sin(t * 13 + i)) * 0.16 * r.go + (i === win ? Math.abs(Math.sin(t * 9)) * 0.3 : 0), 0); r.g.rotation.z = Math.sin(t * 13 + i) * 0.06 * r.go; }); },
      fresh() { win = -1; for (const r of run) { r.x = r.to = x0; r.go = 0; } },
      signal(k, v) { if (k !== 'race') return; if (v.reset) win = -1; v.at.forEach((s, i) => { run[i].to = x0 + (x1 - x0) * Math.min(1, s / v.of); if (s >= v.of) win = i; }); },
    };
  },
  // clear pipe from a warp funnel to where the ball comes out
  warp(d, c) {
    if (!d.tube) return; const curve = c.curve(d.tube), tone = d.style?.color, m = c.P({ color: tone ?? 0xdfeeff, transparent: true, opacity: tone ? 0.3 : 0.16, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }), t = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.72, 14), m); t.renderOrder = 3; c.group.add(t);
    for (const u of [0.02, 0.5, 0.98]) { const p = curve.getPointAt(u), q = new THREE.Mesh(tone && u !== 0.5 ? spun([[0.74, -0.34], [0.94, -0.34], [0.99, -0.29], [0.99, 0.29], [0.94, 0.34], [0.74, 0.34]], 32) : new THREE.TorusGeometry(0.76, 0.07, 8, 24), tone ? c.plastic(tone, 0.12) : c.metal); q.position.copy(p); q.quaternion.setFromUnitVectors(V3(0, 0, 1), curve.getTangentAt(u)); c.group.add(q); }
  },
};
// where a ball riding a path (tube, cannon breech, magnet) is at progress u
const curves = new WeakMap();
export function pathCurve(path) { let k = curves.get(path); if (!k) curves.set(path, k = new THREE.CatmullRomCurve3(path.map(p => V3(p[0], p[1], p[2] ?? 0.62)), false, 'centripetal')); return k; }
export function pathPoint(path, u, out) { const a = path[0]; if (path.length < 3) { const b = path[path.length - 1]; return out.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (a[2] ?? 0.62) + ((b[2] ?? 0.62) - (a[2] ?? 0.62)) * u); } return pathCurve(path).getPointAt(Math.max(0, Math.min(1, u)), out); }
