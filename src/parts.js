// What the fixed parts of a board look like: rails, pockets, tulips, the jackpot door, bumpers, lamps, plates, screen frames.
// The moving gadgets are in gimmicks.js. Every builder gets the element (`d`, from layout.js) and the machine's context (`c`, from machine.js).
// Board cm, z toward the player: balls roll at z 0.62, nail heads end at 1.2, the glass is at 1.9.
import * as THREE from 'three';
import { CROWN } from './layout.js';
import { LCD, IdolLCD, MechWindow } from './art.js';
import { DrumDisplay, ClockDisplay, BattleLCD } from './displays.js';
import { sweep, barProfile, rrect, join, layOut, spun, fluted, jewel, box, dot, write, inker, discAt, roundRectAt } from './relief.js';
const TAU = Math.PI * 2;
const extrude = (sh, depth, bevel, seg = 3) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 16 });
const light = col => { const { r, g, b } = new THREE.Color(col).getRGB({}, THREE.SRGBColorSpace); return r * 0.3 + g * 0.59 + b * 0.11; }; // how pale a colour looks, 0 to 1
const styleOf = d => (d.style && typeof d.style === 'object' ? d.style : {});
// what is built with this context hangs upside down, turned about (x, y)
function overturned(c, x, y) { const g = new THREE.Group(); g.rotation.z = Math.PI; g.position.set(2 * x, 2 * y, 0); c.group.add(g); const to = m => { g.add(m); return m; }; return { ...c, group: g, add: (geo, mat, a, b) => to(c.add(geo, mat, a, b)), fixed: m => to(c.fixed(m)) }; }

// ---------------------------------------------------------------- rails: bent steel strips with a rounded top edge, mitred where they turn
export function rails(c) {
  const runs = []; let q = null;
  for (const s of c.layout.segs) { if (s.group || s.hidden) continue; const r = s.r ?? 0.1, e = q?.pts[q.pts.length - 1]; if (q && q.r === r && Math.hypot(e[0] - s.ax, e[1] - s.ay) < 1e-6) q.pts.push([s.bx, s.by]); else runs.push(q = { r, pts: [[s.ax, s.ay], [s.bx, s.by]] }); }
  if (runs.length) c.add(join(runs.map(({ r, pts }) => {
    const th = Math.max(0.3, r * 2 + 0.1), n = pts.length, on = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * th * 0.3, a[1] + (a[1] - b[1]) / l * th * 0.3]; };
    const p = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-6 ? pts : [on(pts[0], pts[1]), ...pts.slice(1, -1), on(pts[n - 1], pts[n - 2])];
    return sweep(p, barProfile(th, 0, 1.175, Math.min(0.13, th * 0.42), 4));
  })), c.railMat);
}

// ---------------------------------------------------------------- nails: turned shaft, collar and a domed head
export const nailGeo = () => spun([[0.13, 0], [0.13, 0.04], [0.105, 0.1], [0.105, 0.88], [0.16, 0.9], [0.235, 0.95], [0.265, 1.02], [0.255, 1.09], [0.2, 1.15], [0.11, 1.19], [0, 1.2]], 14);

// faceted lamp glass
const glass = (c, col, glow = 0.3) => c.P({ color: col, roughness: 0.09, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, emissive: col, emissiveIntensity: glow, envMapIntensity: 1.5 });
const dome = (r, h = 0.8) => [[r, 0], [r * 0.99, h * r * 0.24], [r * 0.86, h * r * 0.55], [r * 0.62, h * r * 0.82], [r * 0.3, h * r * 0.97], [0, h * r]];
// a ring of beads, as round a stage lamp
const beads = (r, n, b, z) => join(Array.from({ length: n }, (_, i) => new THREE.SphereGeometry(b, 8, 6).translate(Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r, z)));

export const screenFor = m => m.display.scene === 'idol' ? new IdolLCD(m) : m.display.scene === 'battle' ? new BattleLCD(m) : new LCD(m);
export const PARTS = {
  // ---- screens
  lcd(d, c) {
    c.add(sweep(rrect(d.x - d.w / 2 - 0.55, d.y - d.h / 2 - 0.55, d.w + 1.1, d.h + 1.1, 0.68, 7), [[-0.6, 0.12], [-0.6, 0.5], [-0.52, 0.62], [-0.36, 0.66], [-0.28, 0.74], [-0.2, 0.98], [-0.06, 1.24], [0.12, 1.38], [0.32, 1.42], [0.5, 1.37], [0.61, 1.22], [0.64, 1.02], [0.72, 0.95], [0.8, 0.88], [0.83, 0.74], [0.83, 0]]), c.S.trim);
    const m = c.model; let display;
    if (m.display.kind === 'drum') { display = new DrumDisplay(m, d, c.S.trim); c.group.add(display.root); } // printed drums behind the window
    else {
      display = screenFor(m); const scr = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), new THREE.MeshBasicMaterial({ map: display.texture, color: 0xd8d8d8 })); scr.position.set(d.x, d.y, 0.25); c.group.add(scr);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), c.pane(0.25)); gl.position.set(d.x, d.y, 0.45); c.group.add(gl);
    }
    display.decor = d; return { display };
  },
  // three-digit window of the old machines under a scalloped shell
  hat(d, c) {
    const hs = styleOf(d), wy = d.y - 0.85, g = new THREE.SphereGeometry(2.7, 96, 20, 0, TAU, 0, Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), e = Math.hypot(x, z) / 2.7, k = 1 - 0.055 * (1 - Math.abs(Math.cos(a * 12))) * e; p.setXYZ(i, x * k, (1 - e ** 1.3) * 1.5, z * k * 0.44); } // a low gable, like the roof the balls bounce off
    g.computeVertexNormals(); c.add(layOut(g), hs.chrome ? c.S.trim : c.shell(hs.color ?? '#1f8f88')).position.set(d.x, d.y - 0.5, 0.6);
    c.add(sweep([[d.x - 2.72, d.y - 0.52], [d.x + 2.72, d.y - 0.52]], barProfile(0.24, 0, 1.6, 0.11, 4)), c.metal); // brim
    const display = new MechWindow(c.model), win = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.65), c.M({ map: display.texture, roughness: 0.5 })); win.position.set(d.x, wy - 0.02, 0.02); c.group.add(win); // let into the board: balls roll over it to the cup below
    c.add(sweep(rrect(d.x - 2.35, wy - 0.97, 4.7, 1.9, 0.24, 4), [[-0.17, 0.0], [-0.13, 0.04], [-0.05, 0.06], [0.14, 0.06], [0.22, 0.04], [0.26, 0]]), c.metal);
    return { display };
  },
  // roulette clock: the hand is the lottery display
  clock(d, c) {
    const face = c.print(d.art, d.r * 1.74, d.r * 1.74, { disc: true, depth: 0.1, thick: 0.02, bevel: 0.05, gain: 1.6 }, { glow: 0.12 }), display = new ClockDisplay(c.model, d, face, { rim: d.rim ? c.plastic(d.rim, 0.05) : c.S.brass, hand: c.M({ color: 0x15100c, roughness: 0.4, metalness: 0.3 }), hub: c.S.brass, bezel: c.metal, glass: c.pane(0.3) });
    display.root.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); c.group.add(display.root); return { display };
  },

  // ---- where balls go in
  // cup: side walls and a dark inside, closed by a front plate with a rolled rim and the number of balls it pays raised on it
  pocket(d, c) {
    if (d.flip) c = overturned(c, d.x, d.y); const { old, pal, S } = c, ps = styleOf(d), hw = d.hw, W = hw * 2 + 0.56, H = 1.56, x = d.x, y = d.y, start = d.role === 'start', pay = c.layout.meta[d.id]?.pay;
    const col = ps.color ?? (start ? pal.c : d.role === 'side' ? (old ? '#3aa86a' : pal.b) : pal.a), mat = c.plastic(col, old ? 0.06 : 0.16), dark = light(col) < 0.62, word = start && !old ? 'START' : pay ? String(pay) : '';
    if (d.style === 'gadget') { // plate with two cut-glass lamps round a top pocket (old machines)
      const w = 3.9, h = 2.7, pl = c.part('gadget', w, h, 48, (g, k) => { const ink = inker(g, k); ink('#fff', 0.45); g.fillRect(0, 0, w, h); ink('#fff', 1); g.lineWidth = 0.14; box(g, 0.16, 0.16, w - 0.32, h - 0.32, 0.34); g.stroke(); for (let i = 0; i < 26; i++) { ink('#fff', 0.85); dot(g, 0.42 + i * (w - 0.84) / 25, h - 0.42, 0.05); g.fill(); } }, { depth: 0.2, thick: 0.72, bevel: 0.16, alpha: roundRectAt(w, h, 0.42) }, { like: c.metal });
      pl.position.set(x, y + 0.42, 0.02); c.fixed(pl); for (const [sx, q] of [[-1, 0xc8323c], [1, 0x2fa65a]]) { const m = glass(c, q, 0.25); c.add(jewel(dome(0.46, 0.9), 9).translate(x + sx * 1.42, y + 0.78, 0.86), m); c.add(beads(0.55, 14, 0.07, 0.9).translate(x + sx * 1.42, y + 0.78, 0), S.brass); c.dyn.lamps.push(m); }
    }
    c.add(c.rboxAt(W, 1.5, 0.12, x, y - 0.35, 0.07, 0.05), mat); for (const s of [-1, 1]) c.add(c.rboxAt(0.2, 1.42, 1.18, x + s * (hw + 0.18), y - 0.39, 0.62, 0.08, 3), mat); c.add(c.boxAt(hw * 2 + 0.1, 1.05, 0.9, x, y - 0.5, 0.58), S.cavity, false, false);
    const f = c.part(`pocket-${col}-${hw}-${word}${d.flip ? '-flip' : ''}`, W, H, 60, (g, k) => {
      const ink = inker(g, k), edge = o => { g.beginPath(); g.moveTo(o, o + 0.1); g.quadraticCurveTo(o, o, o + 0.1, o); g.quadraticCurveTo(W * 0.24, o, W * 0.32, 0.2 + o); g.quadraticCurveTo(W / 2, 0.46 + o, W * 0.68, 0.2 + o); g.quadraticCurveTo(W * 0.76, o, W - o - 0.1, o); g.quadraticCurveTo(W - o, o, W - o, o + 0.1); g.lineTo(W - o, H - 0.5); g.quadraticCurveTo(W - o, H - o, W - 0.5 - o * 0.3, H - o); g.lineTo(0.5 + o * 0.3, H - o); g.quadraticCurveTo(o, H - o, o, H - 0.5); g.closePath(); };
      edge(0); ink(col, 1); g.fill(); edge(0.11); ink(col, 0.42); g.fill(); if (k === 'height') { for (let i = 1; i < 6; i++) { edge(0.11 + i * 0.012); ink('', 0.42 - i * 0.03); g.fill(); } }
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { ink(col, 0.7); box(g, W / 2 + s * (W / 2 - 0.25 - i * 0.12) - 0.03, 0.34 + i * 0.06, 0.06, 0.72 - i * 0.14, 0.03); g.fill(); }
      if (word) { if (d.flip) { g.translate(W, 1.96); g.rotate(Math.PI); } ink(dark ? '#fff6e0' : '#2a1608', 0.95); write(g, word, W / 2, 0.98, start && !old ? 0.4 : 0.66, { max: W - 0.7, font: '"Arial Black","Helvetica Neue",sans-serif' }); }
    }, { depth: 0.17, thick: 1.24, back: 1.1, bevel: 0.08, step: 0.055 }, { roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1, glow: old ? 0.05 : 0.14 });
    f.position.set(x, y - 0.35, 0); c.fixed(f);
    c.add(sweep([[x - hw - 0.36, y - 1.13], [x + hw + 0.36, y - 1.13]], barProfile(0.2, 0, 1.36, 0.09, 4)), c.metal);
    if (start && !old) { const m = c.lampMat(pal.c, 0.8); c.add(new THREE.TorusGeometry(hw + 0.52, 0.08, 8, 40).translate(x, y - 0.22, 0.3), m, false, false); c.dyn.leds.push(m); }
  },
  // tulip / denchu: two petals over a cup. style: petal and body colours, metal shield, printed label
  wing(d, c) {
    const { old, pal, S } = c, ws = styleOf(d), wing = { open: 0, target: 0, flaps: [] }, x = d.x, y = d.y, col = ws.petal ?? (old ? '#c8323c' : '#ffc428'), soft = ws.round ?? old, L = 2.75, shut = (d.hw + 0.13) / L, PH = soft ? 0.72 : 0.56, hex = '#' + new THREE.Color(col).getHexString();
    if (ws.shield) { // lyre-shaped back plate, like the card tulips of the 70s, with a beaded rim and two rivets
      const w = d.hw + 1.75, W = w * 2.36, H = 5.0, brass = ws.shield === 'brass', X = v => v + W / 2, Y = v => 2.42 - v;
      const path = (g, k) => { g.beginPath(); g.moveTo(X(-w * 0.55 * k), Y(-2.5 * k)); g.bezierCurveTo(X(-w * 1.15 * k), Y(-1.6 * k), X(-w * 1.2 * k), Y(0.9 * k), X(-w * 0.8 * k), Y(1.9 * k)); g.bezierCurveTo(X(-w * 0.62 * k), Y(2.35 * k), X(-w * 0.4 * k), Y(2.2 * k), X(-w * 0.34 * k), Y(1.75 * k)); g.lineTo(X(w * 0.34 * k), Y(1.75 * k)); g.bezierCurveTo(X(w * 0.4 * k), Y(2.2 * k), X(w * 0.62 * k), Y(2.35 * k), X(w * 0.8 * k), Y(1.9 * k)); g.bezierCurveTo(X(w * 1.2 * k), Y(0.9 * k), X(w * 1.15 * k), Y(-1.6 * k), X(w * 0.55 * k), Y(-2.5 * k)); g.closePath(); };
      const sh = c.part(`shield-${ws.shield}-${d.hw}`, W, H, 40, (g, k) => { const ink = inker(g, k); path(g, 1); ink('#fff', 1); g.fill(); path(g, 0.93); ink('#fff', 0.35); g.fill(); path(g, 0.86); ink('#fff', 0.62); g.lineWidth = 0.07; g.stroke(); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { ink('#fff', 0.75); g.lineWidth = 0.075; g.beginPath(); g.moveTo(X(s * w * (0.34 + i * 0.1)), Y(-1.9 + i * 0.28)); g.quadraticCurveTo(X(s * w * (0.62 + i * 0.09)), Y(-0.6 + i * 0.1), X(s * w * (0.52 + i * 0.07)), Y(1.0 + i * 0.12)); g.stroke(); } ink('#fff', 1); dot(g, X(s * w * 0.62), Y(1.78), 0.15); g.fill(); } }, { depth: 0.1, thick: 0.1, bevel: 0.06, flat: true }, brass ? { color: 0xe6c070, metalness: 0.6, roughness: 0.36 } : { color: 0xe4e8ee, metalness: 0.55, roughness: 0.32 }); // satin, so it reads as plate and not as a mirror of the dark hall
      sh.position.set(x, y - 0.08, 0.01); c.fixed(sh);
    }
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group(), arm = new THREE.Group(); pivot.position.set(x + sx * (d.hw + 0.08), y + 0.58, 0.55); pivot.add(arm);
      const fl = c.part(`petal-${hex}-${soft}`, L, PH, 58, (g, k) => { // drawn full length with its hinge on the right, tip on the left
        const ink = inker(g, k), out = o => { g.beginPath(); if (soft) { g.moveTo(o * 1.6, PH * 0.52); g.bezierCurveTo(L * 0.22, o, L * 0.62, o - 0.02, L - 0.16, PH * 0.16 + o); g.quadraticCurveTo(L - o, PH * 0.3, L - o, PH * 0.5); g.quadraticCurveTo(L - o, PH * 0.74, L - 0.16, PH * 0.86 - o); g.bezierCurveTo(L * 0.62, PH - o + 0.02, L * 0.22, PH - o, o * 1.6, PH * 0.52); g.closePath(); } else box(g, o, o, L - o * 2, PH - o * 2, 0.17 - o * 0.5); };
        out(0); ink(hex, 0.25); g.fill(); const n = 12; for (let i = 1; i <= n; i++) { out(i * PH * 0.036); ink(hex, 0.25 + 0.72 * Math.sqrt(1 - (1 - i / n) ** 2)); g.fill(); }
        if (k === 'color') { const q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(0.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.2)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, 0, L, PH); g.globalCompositeOperation = 'source-over'; }
        g.lineCap = 'round'; for (const v of soft ? [-0.17, 0, 0.17] : [0]) { ink(soft ? 'rgba(60,10,0,.35)' : 'rgba(255,255,255,.5)', soft ? 0.42 : 0.95); g.lineWidth = soft ? 0.045 : 0.09; g.beginPath(); g.moveTo(L - 0.3, PH / 2 + v); g.quadraticCurveTo(L * 0.5, PH / 2 + v * 1.35, 0.34, PH / 2 + v * 0.3); g.stroke(); }
      }, { depth: 0.4, thick: 0.72, bevel: 0.1, step: 0.05 }, { roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1, glow: old ? 0.05 : 0.14 });
      fl.position.set(-sx * L / 2, 0, -0.52); if (sx < 0) fl.scale.x = -1; arm.scale.x = shut; arm.add(fl); // shut: drawn in, so that both tips meet over the cup
      pivot.add(c.cast(new THREE.Mesh(spun([[0, 0.72], [0.1, 0.7], [0.2, 0.62], [0.23, 0.5], [0.23, -0.5], [0, -0.5]], 18), c.metal))); c.group.add(pivot); wing.flaps.push({ pivot, arm, sx, shut });
    }
    const bw = d.hw * 2 + 0.34, bh = ws.label ? 2.0 : 1.36, body = '#' + new THREE.Color(ws.body ?? (old ? '#2f8f52' : pal.b)).getHexString(), pay = c.layout.meta[d.id]?.pay, word = !ws.label && pay ? String(pay) : '', pale = light(body) > 0.62;
    c.add(c.boxAt(d.hw * 2, 0.62, 0.8, x, y + 0.12, 0.42), S.cavity, false, false);
    const cup = c.part(`cup-${body}-${bw}-${bh}-${word}`, bw, bh, 60, (g, k) => { const ink = inker(g, k); ink(body, 1); g.fillRect(0, 0, bw, bh); ink(body, 0.4); box(g, 0.1, 0.1, bw - 0.2, bh - 0.2, 0.2); g.fill(); ink(body, 0.85); box(g, 0.1, 0.1, bw - 0.2, 0.12, 0.05); g.fill(); if (word) { ink(pale ? '#5a1408' : '#fff6e0', 0.95); write(g, word, bw / 2, bh * 0.6, 0.62, { max: bw - 0.6, font: '"Arial Black","Helvetica Neue",sans-serif' }); } }, { depth: 0.15, thick: 1.16, back: 0.02, bevel: 0.12, step: 0.06, alpha: roundRectAt(bw, bh, 0.26) }, { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1, glow: old ? 0.04 : 0.1 });
    cup.position.set(x, y + 0.02 - bh / 2, 0); c.fixed(cup);
    const lb = c.print(ws.label, 1.3, 1.3, { depth: 0.12, thick: 0.05, bevel: 0.06 }, { glow: 0.05 }); if (lb) { lb.position.set(x, y - 0.95, 1.22); c.group.add(lb); }
    c.dyn.wings[d.id] = wing;
  },
  // the jackpot slot: a crowned hood (like its collider, so balls shed off it) round an embossed door that folds down
  attacker(d, c) {
    const { old, S } = c, w = d.hw * 2 + 0.4, x = d.x, y = d.y, at = { open: 0, target: 0, flaps: [] }; c.add(c.boxAt(w, 2.2, 0.4, x, y - 0.1, 0.22), S.cavity, false, false);
    const hx = w / 2 + 0.5, peak = 0.95 + w / 2 * CROWN, W = hx * 2 + 0.3, H = peak + 1.95, X = v => v + W / 2, Y = v => peak + 0.1 - v;
    const hood = (g, o) => { g.beginPath(); g.moveTo(X(-hx + 0.45), Y(-1.72 + o)); g.lineTo(X(hx - 0.45), Y(-1.72 + o)); g.quadraticCurveTo(X(hx - o), Y(-1.72 + o), X(hx - o), Y(-1.27)); g.lineTo(X(hx - o), Y(0.7)); g.quadraticCurveTo(X(hx - o), Y(0.92 - o), X(hx - 0.25), Y(0.95 - o)); g.lineTo(X(0.3), Y(peak - 0.03 - o)); g.quadraticCurveTo(X(0), Y(peak + 0.02 - o), X(-0.3), Y(peak - 0.03 - o)); g.lineTo(X(-hx + 0.25), Y(0.95 - o)); g.quadraticCurveTo(X(-hx + o), Y(0.92 - o), X(-hx + o), Y(0.7)); g.lineTo(X(-hx + o), Y(-1.27)); g.quadraticCurveTo(X(-hx + o), Y(-1.72 + o), X(-hx + 0.45), Y(-1.72 + o)); g.closePath(); };
    const fr = c.part(`hood-${d.hw}`, W, H, 46, (g, k) => {
      const ink = inker(g, k); hood(g, 0); ink('#fff', 0.55); g.fill(); hood(g, 0.13); ink('#fff', 1); g.fill(); hood(g, 0.26); ink('#fff', 0.55); g.fill();
      for (const s of [-1, 1]) for (const v of [0.45, -1.3]) { ink('#fff', 1); dot(g, X(s * (w / 2 + 0.26)), Y(v), 0.12); g.fill(); ink('#777', 0.5); g.fillRect(X(s * (w / 2 + 0.26)) - 0.1, Y(v) - 0.02, 0.2, 0.04); } ink('#fff', 0.8); box(g, X(-w / 2 - 0.1), Y(0.85), w + 0.2, 2.15, 0.22); g.fill();
      g.globalCompositeOperation = 'destination-out'; box(g, X(-w / 2), Y(0.75), w, 1.95, 0.16); g.fill(); g.globalCompositeOperation = 'source-over';
    }, { depth: 0.2, thick: 0.62, bevel: 0.12, step: 0.08 }, { like: c.metal, roughness: Math.max(0.26, c.metal.roughness) }); fr.position.set(x, y + peak + 0.1 - H / 2, 0.02); c.fixed(fr);
    { const r = d.ramp ?? 2.2, len = Math.hypot(r, 1.8), geo = sweep([[0, 0], [len, 0]], barProfile(0.3, 0.06, 0.5, 0.12, 3)); for (const s of [-1, 1]) { const bar = c.cast(new THREE.Mesh(geo, c.S.rail)), dx = s * r / len, dy = 1.8 / len; bar.rotation.z = Math.atan2(dy, dx); c.group.add(bar); at.flaps.push({ bar, x: x + s * d.hw, y: y + 0.6, dx, dy, len: len * 0.98 }); } } // two rails slide out from behind the hood with the door and lead balls in
    const lm = c.lampMat(c.pal.c, 0.7); c.dyn.leds.push(lm); c.dyn.atkLamp = lm; c.add(c.boxAt(d.hw * 2 - 0.4, 0.18, 0.2, x, y - 0.75, 0.45), lm, false, false);
    at.inner = c.lampMat('#ffc060', 0.3); c.add(c.boxAt(w - 0.3, 1.6, 0.05, x, y + 0.05, 0.43), at.inner, false, false); // the well behind the door lights up when it falls open
    const pv = new THREE.Group(), dw = w - 0.1, dh = 1.78, skin = old ? '#3a342c' : '#c41c2c', word = old ? '大当り' : 'BONUS'; pv.position.set(x, y - 0.95, 0.55);
    const door = c.part(`door-${d.hw}`, dw, dh, 56, (g, k) => {
      const ink = inker(g, k); ink(skin, 0.7); g.fillRect(0, 0, dw, dh); ink(skin, 0.3); box(g, 0.14, 0.14, dw - 0.28, dh - 0.28, 0.14); g.fill(); ink(old ? '#d8b25a' : '#ffd9a0', 0.62); g.lineWidth = 0.055; box(g, 0.24, 0.24, dw - 0.48, dh - 0.48, 0.1); g.stroke();
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { ink(skin, 0.55); g.save(); g.translate(dw / 2 + s * (dw * 0.27 + i * dw * 0.021), dh / 2); g.rotate(s * 0.5); g.fillRect(-0.025, -0.42, 0.05, 0.84); g.restore(); } ink(old ? '#f2cf74' : '#fff2d8', 1); write(g, word, dw / 2, dh / 2, 0.92, { max: dw * 0.5 });
    }, { depth: 0.16, thick: 0.24, bevel: 0.09, step: 0.06, alpha: roundRectAt(dw, dh, 0.14) }, old ? { metalness: 0.5, roughness: 0.42, glow: 0.04 } : { metalness: 0.25, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08, glow: 0.12 }); door.position.set(0, dh / 2, -0.18); pv.add(door, c.cast(new THREE.Mesh(c.boxAt(dw - 0.12, dh - 0.12, 0.08, 0, dh / 2, -0.22), S.rail))); c.group.add(pv); at.pivot = pv; c.dyn.attackers[d.id] = at;
  },
  // "cruun": spun metal dish the ball circles before it drops through a hole
  bowl(d, c) {
    const { S } = c, r = d.r, ridge = []; for (let i = 0; i <= 40; i++) { const u = i / 40, q = r * (0.02 + u * 0.96); ridge.push([q, 0.3 + 0.14 * Math.pow(u, 2.2) + 0.76 * Math.pow(u, 5) + (u > 0.55 && u < 0.92 ? 0.018 * Math.sin(u * 95) : 0)]); }
    const m = (d.style?.color ? c.tint(S.trim, d.style.color) : S.trim).clone(); m.userData.cm = true; m.side = THREE.DoubleSide; const dish = c.cast(new THREE.Mesh(spun([...ridge, [r * 1.0, 1.24], [r * 1.03, 1.24], [r * 1.05, 1.16], [r * 1.05, 0]], 72), m)); dish.position.set(d.x, d.y, 0); c.group.add(dish);
    c.add(spun([[r * 0.955, 1.12], [r * 0.965, 1.26], [r * 0.99, 1.33], [r * 1.02, 1.33], [r * 1.045, 1.26], [r * 1.055, 1.1]], 72).translate(d.x, d.y, 0), S.brass); c.add(beads(r * 1.005, Math.round(r * 13), 0.055, 1.35).translate(d.x, d.y, 0), S.brass, false);
    const holeAt = k => { const a = (-90 + k * 360 / d.holes) * Math.PI / 180; return [d.x + Math.cos(a) * r * 0.42, d.y + Math.sin(a) * r * 0.42, a]; };
    for (let k = 0; k < d.holes; k++) { const [hx, hy] = holeAt(k), lm = k ? null : c.lampMat('#ffcf3a', 0.9); if (lm) c.dyn.leds.push(lm); c.add(new THREE.CircleGeometry(0.66, 28).translate(hx, hy, 0.46), S.cavity, false, false); c.add(spun([[0.6, 0.36], [0.64, 0.5], [0.7, 0.55], [0.77, 0.52], [0.82, 0.38]], 30).translate(hx, hy, 0), lm || S.rubber, false, !lm); }
    const pool = [0, 1, 2].map(() => { const b = c.cast(new THREE.Mesh(c.ballGeo, S.chrome)); b.visible = false; c.group.add(b); return b; }); c.dyn.bowls[d.id] = { d, pool, runs: [], holeAt };
  },
  // pass-through ring, and the mouth of a warp
  gate(d, c) { ring(d.x, d.y, c); },
  warp(d, c) { ring(d.x, d.y + 1.2, c); },

  // ---- things balls bounce off
  // wheel of vanes: raised rims, a ridge down the middle, chrome hub
  windmill(d, c) {
    const R = d.len + 0.1, D = R * 2, hue = [c.pal.a, c.pal.b, c.pal.c], g = new THREE.Group(); g.position.set(d.x, d.y, 0);
    const vane = (q, o) => { q.beginPath(); q.moveTo(0.3, -0.17 + o); q.quadraticCurveTo(d.len * 0.55, -0.25 + o, d.len - 0.24, -0.25 + o); q.quadraticCurveTo(d.len - o, -0.25 + o, d.len - o, 0); q.quadraticCurveTo(d.len - o, 0.25 - o, d.len - 0.24, 0.25 - o); q.quadraticCurveTo(d.len * 0.55, 0.25 - o, 0.3, 0.17 - o); q.closePath(); };
    const rotor = c.part(`windmill-${d.len}-${d.blades}`, D, D, 50, (q, k) => {
      const ink = inker(q, k); for (let b = 0; b < d.blades; b++) { const col = hue[b % 3]; q.save(); q.translate(R, R); q.rotate(-b * TAU / d.blades); vane(q, 0); ink(col, 1); q.fill(); vane(q, 0.075); ink(col, 0.35); q.fill(); if (k === 'color') { vane(q, 0.075); q.fillStyle = 'rgba(0,0,0,.16)'; q.fill(); } ink(k === 'color' ? 'rgba(255,255,255,.55)' : col, 0.95); q.lineWidth = 0.05; q.lineCap = 'round'; q.beginPath(); q.moveTo(0.75, 0); q.lineTo(d.len - 0.35, 0); q.stroke(); q.restore(); } ink('#fff', 0.8); dot(q, R, R, 0.62); q.fill();
    }, { depth: 0.2, thick: 0.86, bevel: 0.1, step: 0.07 }, { roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1, glow: 0.12 }); rotor.position.z = 0.1; g.add(rotor);
    g.add(c.cast(new THREE.Mesh(spun([[0, 0.72], [0.2, 0.7], [0.3, 0.6], [0.34, 0.46], [0.46, 0.42], [0.56, 0.34], [0.6, 0.18], [0.6, -0.4]], 28).translate(0, 0, 0.9), c.S.trim)), c.cast(new THREE.Mesh(spun([[0, 0.2], [0.12, 0.17], [0.2, 0.08], [0.22, 0]], 18).translate(0, 0, 1.56), c.S.brass))); c.group.add(g); c.dyn.wind.push(g);
  },
  // round bumper: fluted wheel with a moulded face that turns when it is struck
  disc(d, c) {
    const ds = styleOf(d), r = d.r, g = new THREE.Group(), k = r / 1.25; g.position.set(d.x, d.y, 0);
    g.add(c.cast(new THREE.Mesh(layOut(extrude(fluted(r - 0.1, Math.round(r * 22), 0.03), 0.84, 0.1)).translate(0, 0, 0.12), ds.rim ? c.plastic(ds.rim, 0.03) : c.enamel)));
    const f = c.print(d.face, r * 1.84, r * 1.84, { disc: true, depth: 0.17, thick: 0.05, bevel: 0.09 }, { glow: 0.05 }) || c.part(`spinner-${r}`, r * 1.84, r * 1.84, 52, (q, kind) => {
      const R = r * 0.92, ink = inker(q, kind); ink('#efe8d4', 0.3); q.fillRect(0, 0, R * 2, R * 2); for (let i = 0; i < 8; i++) { q.save(); q.translate(R, R); q.rotate(i * TAU / 8); ink(i % 2 ? '#c8323c' : '#2a5fb0', 0.9); q.beginPath(); q.moveTo(0, -R * 0.2); q.bezierCurveTo(R * 0.34, -R * 0.36, R * 0.24, -R * 0.74, 0, -R * 0.84); q.bezierCurveTo(-R * 0.24, -R * 0.74, -R * 0.34, -R * 0.36, 0, -R * 0.2); q.fill(); q.restore(); } ink('#2a5fb0', 1); q.lineWidth = R * 0.09; dot(q, R, R, R * 0.92); q.stroke();
    }, { depth: 0.17, thick: 0.05, bevel: 0.09, soften: 2, alpha: discAt(r * 0.92) }, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.16, glow: 0.05 }); f.position.z = 1.02; g.add(f);
    g.add(c.cast(new THREE.Mesh(spun([[r * 0.9, 1.02], [r * 0.905, 1.18], [r * 0.935, 1.25], [r * 0.97, 1.22], [r * 0.99, 1.1], [r * 0.99, 1.0]], 56), c.metal), false), c.cast(new THREE.Mesh(spun([[0, 0.24], [0.1, 0.22], [0.2, 0.15], [0.25, 0.04], [0.27, 0]].map(p => [p[0] * k, p[1] * k]), 20).translate(0, 0, 1.2), ds.pin === 'chrome' ? c.S.trim : c.S.brass), false)); c.group.add(g); c.dyn.discs.push(g);
  },

  // ---- ornaments and lamps
  // moulded, printed plastic standing off the board
  // a solid ornament stands on a round post, in front of the balls: they bounce off the post and roll behind the rest of it
  plate(d, c) {
    const glow = d.glow ?? 0.08, z = d.z ?? 0.8, up = d.solid ? 1.2 : 0, m = c.print(d.art, d.w, d.h, { depth: Math.min(0.42, 0.2 + Math.min(d.w, d.h) * 0.03), thick: up ? 0.12 : Math.max(0.1, z - 0.12), bevel: 0.17 }, { glow, roughness: 0.26 }); if (!m) return;
    if (up) c.add(spun([[d.solid - 0.14, 1.26], [d.solid - 0.06, 1.2], [d.solid - 0.06, 0.34], [d.solid, 0.26], [d.solid, 0]], 40).translate(d.x, d.y, 0), c.metal);
    m.position.set(d.x, d.y, up); m.rotation.z = (d.rot || 0) * Math.PI / 180; c.group.add(m); if (d.lamp) c.dyn.glows.push({ mat: m.material, base: glow });
  },
  // cut-glass lamp in a beaded seat
  dome(d, c) {
    const col = new THREE.Color(d.color ?? c.pal.b), r = d.r, jm = glass(c, col), j = c.cast(new THREE.Mesh(jewel(dome(r * 0.97, 0.72), Math.round(10 + r * 3)), jm)); j.position.set(d.x, d.y, 0.5); c.group.add(j); c.dyn.lamps.push(jm);
    c.add(spun([[r * 0.93, 0.4], [r * 0.95, 0.58], [r * 1.0, 0.64], [r * 1.06, 0.6], [r * 1.09, 0.48], [r * 1.14, 0.42], [r * 1.16, 0.3], [r * 1.16, 0]], 56).translate(d.x, d.y, 0), c.metal); c.add(beads(r * 1.115, Math.round(r * 16), r * 0.034, 0.5).translate(d.x, d.y, 0), c.metal);
  },
  // strip of printed lamps the rules light up
  lamps(d, c) {
    d.items.forEach((it, i) => {
      const x = d.x + d.dx * i, y = d.y + d.dy * i, m = c.print(it.art, d.w, d.h, { depth: 0.13, thick: 0.05, bevel: 0.08 }, { color: 0x6a6a6a, roughness: 0.3, clearcoat: 0.8 }), w = d.w + 0.12, h = d.h + 0.12;
      c.add(c.boxAt(w, h, 0.4, x, y, 0.2), c.S.black); c.add(sweep(rrect(x - w / 2, y - h / 2, w, h, 0.14, 3), [[-0.1, 0.4], [-0.08, 0.6], [0, 0.68], [0.1, 0.64], [0.15, 0.5], [0.16, 0]]), d.frame === 'chrome' ? c.S.trim : d.frame === 'black' ? c.S.panel : c.metal);
      if (!m) return; m.material.emissiveIntensity = 0; m.position.set(x, y, 0.4); c.group.add(m); c.dyn.lampById[it.id] = m.material;
    });
  },
};
function ring(x, y, c) {
  const m = c.lampMat(c.pal.c, 0.7); c.dyn.leds.push(m);
  c.add(spun([[0.74, 0.8], [0.74, 1.04], [0.8, 1.14], [0.86, 1.1], [1.02, 1.1], [1.08, 1.16], [1.17, 1.06], [1.19, 0.8]], 44).translate(x, y, 0), c.metal); c.add(new THREE.TorusGeometry(0.94, 0.07, 8, 36).translate(x, y, 1.12), m, false, false);
}
