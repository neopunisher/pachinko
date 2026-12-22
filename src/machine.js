import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BALL_R } from './physics.js';
import { boardCanvas, tex, LCD, IdolLCD, MechWindow, mkCanvas, fineWood, ballRough, grainTex, brushedTex, glassDirt, glassSheen, radialTex, Counter, keyTex } from './art.js';
import { DrumDisplay, ClockDisplay, BattleLCD } from './displays.js';
import { CROWN } from './layout.js';

const TIME_SCALE = 1.15; // same as game.js: board seconds per real second (bowl orbits are timed in board seconds)

export const TOP = 34, BOTTOM = -54, FZ = 24; // FZ = front face of the lower fascia
const M = (o) => new THREE.MeshStandardMaterial(o), P = (o) => new THREE.MeshPhysicalMaterial(o);
let _t = null; const T = () => _t || (_t = { grain: grainTex(6, 5), grainFine: grainTex(14, 8, 0.1), brushed: brushedTex(3), ballRough: ballRough(), dirt: glassDirt(), sheen: glassSheen(), spot: radialTex(), wood: fineWood('#a8743a', { aged: true }), woodDark: fineWood('#7a4a22', { aged: true, seed: 21 }) });
let _m = null;
function shared() {
  if (_m) return _m; const t = T();
  return _m = {
    chrome: M({ color: 0xffffff, metalness: 1, roughness: 0.3, roughnessMap: t.ballRough, envMapIntensity: 1.25 }),
    trim: M({ color: 0xf2f4f8, metalness: 1, roughness: 0.08, envMapIntensity: 1.2 }),
    rail: M({ color: 0xd9dfe8, metalness: 1, roughness: 0.42, roughnessMap: t.brushed, envMapIntensity: 1.1 }),
    patina: M({ color: 0xb9b3a2, metalness: 1, roughness: 0.75, roughnessMap: t.brushed, envMapIntensity: 0.9 }),
    brass: M({ color: 0xe2b860, metalness: 1, roughness: 0.2, envMapIntensity: 1.1 }),
    nail: M({ color: 0x6b4a2c, metalness: 0.85, roughness: 0.52 }),
    black: M({ color: 0x050507, roughness: 0.75 }),
    rubber: M({ color: 0x0b0b0e, roughness: 0.9 }),
    cavity: new THREE.MeshBasicMaterial({ color: 0x030304 }),
    panel: P({ color: 0x0b0c12, roughness: 0.38, metalness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.3, bumpMap: t.grainFine, bumpScale: 0.25 }),
    glass: P({ color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.028, envMapIntensity: 1.0, depthWrite: false }),
    enamel: P({ color: 0xe9e4d2, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35, bumpMap: t.grain, bumpScale: 0.35 }),
    teal: P({ color: 0x1f8f88, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, bumpMap: t.grain, bumpScale: 0.3 }),
    redTray: P({ color: 0xe8102c, roughness: 0.08, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0, emissive: 0x3a0006, side: THREE.DoubleSide, envMapIntensity: 1.3 }),
  };
}
export const mats = new Proxy({}, { get: (_, k) => (k === 'dark' ? lacquer(0x15131d) : shared()[k]) });
const _lac = {};
function lacquer(color) { return _lac[color] || (_lac[color] = P({ color, metalness: 0.25, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 })); }
// cabinet lacquer: the pack's style.cabinet
export const cabinetColor = model => new THREE.Color(model?.style?.cabinet ?? '#4a0a5a').getHex();

const ballGeo = new THREE.SphereGeometry(BALL_R, 20, 14); // up to ~1400 instances, drawn again in the shadow pass
export function makeBalls(max = 1400) {
  const mesh = new THREE.InstancedMesh(ballGeo, shared().chrome, max); mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // soft contact-occlusion blob under each playfield ball (real shadows come from the key light)
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(0,0,0,.5)'], [0.5, 'rgba(0,0,0,.22)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }), 700);
  sh.frustumCulled = false; sh.count = 0; sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return { mesh, shadow: sh };
}

function boxAt(w, h, d, x, y, z, rz = 0) { const gg = new THREE.BoxGeometry(w, h, d); gg.rotateZ(rz); gg.translate(x, y, z); return gg; }
function rboxAt(w, h, d, x, y, z, r = 0.3, seg = 3) { const gg = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)); gg.translate(x, y, z); return gg; }
function roundedRect(sh, x, y, w, h, r) {
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); return sh;
}
function windowPath(layout, grow = 0) {
  const p = new THREE.Shape(), CY = layout.CY;
  if (layout.frame === 'round') { const R = 19.5 + grow; p.moveTo(-R, -24 - grow); p.lineTo(-R, CY); p.absarc(0, CY, R, Math.PI, 0, true); p.lineTo(R, -24 - grow); p.lineTo(-R, -24 - grow); }
  else { const w = 20 + grow, h = 24 + grow; p.moveTo(-w, -h); p.lineTo(-w, h); p.lineTo(w, h); p.lineTo(w, -h); p.lineTo(-w, -h); }
  return p;
}
// evenly spaced points around the window outline (for the LED ring)
function windowPoints(layout, grow, step) {
  const pts = [], CY = layout.CY;
  if (layout.frame === 'round') {
    const R = 19.5 + grow, y0 = -24 - grow * 0.2, nS = Math.round((CY - y0) / step), nA = Math.round(Math.PI * R / step);
    for (let i = 0; i < nS; i++) pts.push([-R, y0 + (CY - y0) * i / nS]);
    for (let i = 0; i <= nA; i++) { const a = Math.PI - Math.PI * i / nA; pts.push([Math.cos(a) * R, CY + Math.sin(a) * R]); }
    for (let i = nS - 1; i >= 0; i--) pts.push([R, y0 + (CY - y0) * i / nS]);
  }
  return pts;
}
const cast = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };

// fascia buttons, one row of 6 slots (machines are switched with the ← → keys)
export const BUTTONS = [
  { id: 'buy', label: 'BUY  ¥1,000', sub: '250 BALLS', tip: 'Buy 250 balls for ¥1,000 (B)', hue: 'go', w: 2 }, { id: 'cash', label: 'CASH', sub: 'OUT', tip: 'Cash out the tray (C)', hue: 'warn' }, { id: 'exit', label: 'EXIT', sub: 'PARLOR', tip: 'Leave the machine (Esc)' }, { id: 'help', label: '?', sub: 'HELP', tip: 'Show or hide help (H)' }, { id: 'sound', label: '♪', sub: 'SOUND', tip: 'Sound on / off (M)' },
];

export function buildMachine(model, layout) {
  const old = model.era === 'antique', pal = model.pal, S = shared(), t = T(), sty = model.style || {};
  const group = new THREE.Group(); const dyn = { wings: {}, attackers: {}, wind: [], leds: [], lamps: [], discs: [], bowls: {}, lampById: {}, glows: [] };
  let display = null;
  // pack style: metals, enamel and accent colours (defaults are the two house looks)
  const METAL = { chrome: S.trim, patina: S.patina, brass: S.brass, rail: S.rail, dark: S.nail, steel: S.rail };
  const metal = METAL[sty.metal] ?? (old ? S.patina : S.trim), railMat = METAL[sty.rail] ?? (old ? S.patina : S.rail), nailMat = METAL[sty.nail] ?? (old ? S.nail : S.brass);
  const tint = (base, c) => { if (!c) return base; const m = base.clone(); m.color.set(c); return m; };
  const enamel = tint(S.enamel, sty.enamel), accent = tint(S.teal, sty.accent), accentCss = sty.accent || '#1d827b';
  // pack art → texture (svg is rasterised once, at up to twice its drawn size)
  const texCache = new Map();
  const artTex = name => {
    if (!name) return null; if (texCache.has(name)) return texCache.get(name);
    const img = model.art?.[name]; let tx = null;
    if (img) { const w = img.naturalWidth || img.width || 256, h = img.naturalHeight || img.height || 256, k = Math.min(2, 1024 / Math.max(w, h)), c = mkCanvas(Math.round(w * k), Math.round(h * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); tx = tex(c, true, 16); }
    texCache.set(name, tx); return tx;
  };
  group.name = model.id;
  // everything made with add() is static unless listed in `moving`; bake() merges it per material at the end
  const statics = [], moving = new Set();
  const add = (geo, mat, c = true, r = true) => { const m = cast(new THREE.Mesh(geo, mat), c, r); group.add(m); statics.push(m); return m; };
  const still = m => { statics.push(m); return m; }; // a fixed mesh that lives inside a sub-group
  const body = old ? M({ map: sty.wood ? fineWood(sty.wood, { aged: true }) : t.wood, roughness: 0.5, bumpMap: t.grain, bumpScale: 0.3, envMapIntensity: 0.7 }) : lacquer(cabinetColor(model));
  const lampMat = (c, k = 0.9) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }); m.userData.base = new THREE.Color(c); return m; };

  // ---- board (printed sheet: clear-coated plastic on modern, matte faded cellulose on antique)
  const bc = boardCanvas(model, layout); const boardTex = tex(bc, true, 16);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(40, 48), P({ map: boardTex, roughness: old ? 0.72 : 0.42, metalness: 0, clearcoat: old ? 0.08 : 0.55, clearcoatRoughness: old ? 0.6 : 0.18, bumpMap: old ? t.grain : t.grainFine, bumpScale: old ? 0.5 : 0.18, emissiveMap: boardTex, emissive: 0xffffff, emissiveIntensity: old ? 0.03 : 0.09, envMapIntensity: old ? 0.5 : 0.8 }));
  board.receiveShadow = true; group.add(board); group.userData.boardCanvas = bc;

  // ---- cabinet
  const back = add(new THREE.BoxGeometry(50, TOP - BOTTOM, 24), body); back.position.set(0, (TOP + BOTTOM) / 2, -12.05);
  if (old) { const uv = back.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 1.2); }
  const outer = new THREE.Shape(); roundedRect(outer, -25, -26, 50, TOP + 26, old ? 0.8 : 3.2);
  outer.holes.push(windowPath(layout, 0.15));
  const frameGeo = new THREE.ExtrudeGeometry(outer, { depth: 2.0, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 5, curveSegments: 64 });
  if (old) { const uv = frameGeo.attributes.uv, ps = frameGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 70 + 0.5, ps.getY(i) / 70 + 0.5); }
  const frame = add(frameGeo, body); frame.position.z = 0.1;
  // inner bezel: polished (modern) or patinaed (antique) metal lip around the glass
  const lip = windowPath(layout, old ? 1.1 : 0.75); lip.holes.push(windowPath(layout, 0.05));
  const lipM = add(new THREE.ExtrudeGeometry(lip, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.16, bevelSegments: 3, curveSegments: 64 }), metal); lipM.position.z = 2.5;
  if (old) { // brass corner screws + maker badge
    const sg = []; for (const [x, y] of [[-23, 32], [23, 32], [-23, -23.6], [23, -23.6]]) sg.push(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 12).rotateX(Math.PI / 2).translate(x, y, 2.75));
    add(mergeGeometries(sg), S.brass);
  }
  // LED ring: individual lenses in a dark channel with a soft pooled spill on the lacquer
  let led = null;
  if (!old) {
    const ch = windowPath(layout, 2.5); ch.holes.push(windowPath(layout, 0.9));
    const chan = add(new THREE.ExtrudeGeometry(ch, { depth: 0.25, bevelEnabled: false, curveSegments: 64 }), S.black, false); chan.position.z = 2.52;
    const out = windowPath(layout, 2.95); out.holes.push(windowPath(layout, 2.5));
    const o2 = add(new THREE.ExtrudeGeometry(out, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 3, curveSegments: 64 }), S.trim); o2.position.z = 2.5;
    const pts = windowPoints(layout, 1.7, 1.22), n = pts.length, tmp = new THREE.Matrix4();
    const lens = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 12, 8).scale(1, 1, 0.55), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const spill = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: t.spot, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    pts.forEach((p, i) => { tmp.makeTranslation(p[0], p[1], 2.8); lens.setMatrixAt(i, tmp); tmp.makeTranslation(p[0], p[1], 3.08); spill.setMatrixAt(i, tmp); lens.setColorAt(i, new THREE.Color(0)); spill.setColorAt(i, new THREE.Color(0)); });
    spill.renderOrder = 3; group.add(lens, spill); led = { lens, spill, n, col: pal.led.map(c => new THREE.Color(c)) };
  }
  // marquee in header: backlit acrylic (modern) / enamel sign (antique)
  const mc = mkCanvas(1024, 160), mg = mc.getContext('2d');
  if (old) { mg.fillStyle = accentCss; mg.fillRect(0, 0, 1024, 160); mg.strokeStyle = '#efe6c8'; mg.lineWidth = 5; mg.strokeRect(12, 12, 1000, 136); }
  else { const gr = mg.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#05040a'); gr.addColorStop(0.5, '#120a22'); gr.addColorStop(1, '#05040a'); mg.fillStyle = gr; mg.fillRect(0, 0, 1024, 160); }
  mg.font = `900 84px "Hiragino Sans","Arial Black",sans-serif`; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.shadowColor = pal.a; mg.shadowBlur = old ? 0 : 6; mg.fillStyle = old ? '#f3ead0' : '#fff';
  mg.fillText(model.tagline, 512, 60); mg.shadowBlur = 0; mg.font = `700 38px "Arial Black",sans-serif`; mg.fillStyle = old ? '#f3ead0' : pal.b; mg.fillText(model.maker + '  ·  ' + model.name, 512, 124);
  const mt = tex(mc, true, 16);
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(old ? 36 : 31, old ? 5.6 : 4.85), old ? M({ map: mt, roughness: 0.35 }) : new THREE.MeshBasicMaterial({ map: mt, color: 0xd0d0d0 }));
  mq.position.set(0, 30.4, 2.64); group.add(mq);
  if (!old) {
    add(rboxAt(32.2, 5.9, 0.5, 0, 30.4, 2.35, 0.2), S.trim);
    for (const sx of [-1, 1]) { // speaker: chrome ring + perforated grille
      const g1 = new THREE.TorusGeometry(2.3, 0.22, 10, 36).translate(sx * 21.0, 30.4, 2.65); add(g1, S.trim);
      const sp = add(new THREE.CylinderGeometry(2.25, 2.25, 0.3, 32).rotateX(Math.PI / 2), M({ color: 0x0a0a0d, roughness: 0.6, metalness: 0.6, bumpMap: t.grainFine, bumpScale: 1.5 })); sp.position.set(sx * 21.0, 30.4, 2.5);
    }
  }

  // ---- static walls/rails (merged)
  const walls = [];
  for (const s of layout.segs) {
    if (s.group || s.hidden) continue;
    const len = Math.hypot(s.bx - s.ax, s.by - s.ay), a = Math.atan2(s.by - s.ay, s.bx - s.ax), th = Math.max(0.3, (s.r ?? 0.1) * 2 + 0.1);
    walls.push(boxAt(len + th * 0.9, th, 1.15, (s.ax + s.bx) / 2, (s.ay + s.by) / 2, 0.6, a));
  }
  add(mergeGeometries(walls), railMat);

  // ---- pins: turned shaft with a proper domed head
  const pins = layout.circs.filter(c => !c.deco);
  const pinGeo = new THREE.LatheGeometry([[0.125, 0], [0.125, 0.9], [0.2, 0.95], [0.26, 1.02], [0.25, 1.1], [0.17, 1.17], [0, 1.2]].map(p => new THREE.Vector2(p[0], p[1])), 12).rotateX(Math.PI / 2);
  const pinMesh = cast(new THREE.InstancedMesh(pinGeo, nailMat, pins.length)), tmp = new THREE.Matrix4();
  pins.forEach((p, i) => { tmp.makeTranslation(p.x, p.y, 0); pinMesh.setMatrixAt(i, tmp); }); group.add(pinMesh);

  // ---- decorations
  const plastics = new Map(), plastic = (c, e = 0.18) => { const k = c + '|' + e; if (!plastics.has(k)) plastics.set(k, P({ color: c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, emissive: c, emissiveIntensity: e })); return plastics.get(k); };
  for (const d of layout.decor) {
    if (d.type === 'lcd') {
      const hw = d.w / 2, hh = d.h / 2, sh = new THREE.Shape(); roundedRect(sh, d.x - hw - 1.1, d.y - hh - 1.1, d.w + 2.2, d.h + 2.2, 0.9);
      const hole = new THREE.Path(); roundedRect(hole, d.x - hw + 0.05, d.y - hh + 0.05, d.w - 0.1, d.h - 0.1, 0.25); sh.holes.push(hole);
      const bz = add(new THREE.ExtrudeGeometry(sh, { depth: 0.95, bevelEnabled: true, bevelThickness: 0.28, bevelSize: 0.28, bevelSegments: 4, curveSegments: 12 }), S.trim); bz.position.z = 0.2;
      if (model.display.kind === 'drum') { display = new DrumDisplay(model, d, S.trim); group.add(display.root); } // printed drums behind the window
      else {
        const scene = model.display.scene, lcd = scene === 'idol' ? new IdolLCD(model) : scene === 'battle' ? new BattleLCD(model) : new LCD(model); display = lcd;
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), new THREE.MeshBasicMaterial({ map: lcd.texture, color: 0xd8d8d8 })); scr.position.set(d.x, d.y, 0.25); group.add(scr);
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), P({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.04, depthWrite: false, envMapIntensity: 1.2 })); gl.position.set(d.x, d.y, 0.45); group.add(gl);
      }
      display.decor = d;
    }
    if (d.type === 'windmill') {
      const g = new THREE.Group(); g.position.set(d.x, d.y, 0.55);
      for (let b = 0; b < d.blades; b++) { const a = b * Math.PI * 2 / d.blades, c = [pal.a, pal.b, pal.c][b % 3]; const bl = cast(new THREE.Mesh(rboxAt(d.len, 0.44, 0.6, 0, 0, 0, 0.18, 2), plastic(c, 0.12))); bl.position.set(Math.cos(a) * d.len / 2, Math.sin(a) * d.len / 2, 0); bl.rotation.z = a; g.add(bl); }
      g.add(cast(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.95, 20).rotateX(Math.PI / 2), S.trim)));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8).scale(1, 1, 0.6), S.brass); cap.position.z = 0.5; g.add(cap); group.add(g); dyn.wind.push(g);
    }
    if (d.type === 'disc') {
      const face = artTex(d.face), ds = d.style || {}, k = d.r / 1.25;
      const dm = add(new THREE.CylinderGeometry(d.r, d.r, 1.1, 36).rotateX(Math.PI / 2), ds.rim ? plastic(ds.rim, 0.03) : enamel); dm.position.set(d.x, d.y, 0.55);
      if (face) { // printed face on a cap that turns when a ball strikes the bumper
        const sp = new THREE.Group(); sp.position.set(d.x, d.y, 1.11);
        sp.add(new THREE.Mesh(new THREE.CircleGeometry(d.r * 0.96, 40), P({ map: face, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: 0.05 })));
        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.26 * k, 12, 8).scale(1, 1, 0.6), ds.pin === 'chrome' ? S.trim : S.brass); pin.position.z = 0.04; sp.add(pin); group.add(sp); dyn.discs.push(sp);
        add(new THREE.TorusGeometry(d.r * 0.985, 0.07, 6, 40).translate(d.x, d.y, 1.1), metal);
      } else {
        add(new THREE.TorusGeometry(0.85 * k, 0.13, 10, 28).translate(d.x, d.y, 1.12), P({ color: 0x2a5fb0, roughness: 0.35, clearcoat: 0.6 }));
        add(new THREE.SphereGeometry(0.3 * k, 12, 8).scale(1, 1, 0.5).translate(d.x, d.y, 1.12), S.brass); dyn.discs.push(null);
      }
    }
    if (d.type === 'pocket') {
      const ps = d.style && typeof d.style === 'object' ? d.style : {};
      const col = ps.color ?? (d.role === 'start' ? pal.c : (d.role === 'side' ? (old ? '#3aa86a' : pal.b) : pal.a));
      // housing: glossy cup with a chrome lip and a dark mouth
      add(rboxAt(d.hw * 2 + 0.5, 1.5, 0.95, d.x, d.y - 0.35, 0.5, 0.3), plastic(col, old ? 0.06 : 0.16));
      add(boxAt(d.hw * 2 - 0.1, 0.5, 0.7, d.x, d.y + 0.2, 0.62), S.cavity, false, false);
      add(rboxAt(d.hw * 2 + 0.7, 0.22, 1.05, d.x, d.y - 1.12, 0.52, 0.1, 2), metal);
      if (d.role === 'start' && !old) { const m = lampMat(pal.c, 0.8); add(new THREE.TorusGeometry(d.hw + 0.55, 0.11, 8, 36).translate(d.x, d.y - 0.2, 1.02), m, false, false); dyn.leds.push(m); }
      if (d.style === 'gadget') { // chrome gadget with two jewel lamps around a top pocket (old machines)
        add(rboxAt(3.6, 2.4, 0.9, d.x, d.y + 0.4, 0.5, 0.3), metal);
        for (const [sx, c] of [[-1, 0xc8323c], [1, 0x2fa65a]]) { const j = add(new THREE.SphereGeometry(0.5, 14, 10).scale(1, 1.3, 0.8), P({ color: c, roughness: 0.15, clearcoat: 1, transmission: 0.3, emissive: c, emissiveIntensity: 0.25 })); j.position.set(d.x + sx * 1.4, d.y + 0.7, 1.0); dyn.lamps.push(j.material); }
      }
    }
    if (d.type === 'hat') { // mechanical digit window under a domed hood
      const hs = d.style && typeof d.style === 'object' ? d.style : {}, wy = d.y - 0.85;
      const hat = add(new THREE.SphereGeometry(2.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 0.5), hs.chrome ? S.trim : P({ color: hs.color ?? 0x1f8f88, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25 })); hat.position.set(d.x, d.y - 0.5, 0.6);
      const mech = new MechWindow(model); display = mech;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.65), M({ map: mech.texture, roughness: 0.5 })); win.position.set(d.x, wy, 0.3); group.add(win);
      const wf = new THREE.Shape(); roundedRect(wf, d.x - 2.5, wy - 1.1, 5, 2.2, 0.3); const wh = new THREE.Path(); roundedRect(wh, d.x - 2.2, wy - 0.82, 4.4, 1.64, 0.15); wf.holes.push(wh);
      const wfm = add(new THREE.ExtrudeGeometry(wf, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 2 }), metal); wfm.position.z = 0.3;
    }
    if (d.type === 'plate') { // moulded, printed ornament standing off the board
      const tx = artTex(d.art); if (tx) {
        const z = d.z ?? 0.8, rz = (d.rot || 0) * Math.PI / 180, geo = new THREE.PlaneGeometry(d.w, d.h);
        const edge = new THREE.MeshBasicMaterial({ map: tx, alphaTest: 0.5, color: 0x231d18 });
        for (let k = 1; k <= 3; k++) { const e = new THREE.Mesh(geo, edge); e.position.set(d.x, d.y, z * k / 4); e.rotation.z = rz; group.add(e); }
        const mat = P({ map: tx, alphaTest: 0.5, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: d.glow ?? 0.08 });
        const top = cast(new THREE.Mesh(geo, mat)); top.position.set(d.x, d.y, z); top.rotation.z = rz; group.add(top);
        if (d.lamp) dyn.glows.push({ mat, base: d.glow ?? 0.08 });
      }
    }
    if (d.type === 'dome') { // jewel dome lamp
      const c = new THREE.Color(d.color ?? pal.b);
      add(new THREE.CylinderGeometry(d.r * 1.08, d.r * 1.14, 0.5, 32).rotateX(Math.PI / 2).translate(d.x, d.y, 0.25), metal);
      const jm = P({ color: c, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, transmission: 0.25, emissive: c, emissiveIntensity: 0.3, bumpMap: t.grainFine, bumpScale: 0.6 });
      const j = cast(new THREE.Mesh(new THREE.SphereGeometry(d.r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.8), jm)); j.position.set(d.x, d.y, 0.5); group.add(j); dyn.lamps.push(jm);
      add(new THREE.SphereGeometry(d.r * 0.2, 12, 8).translate(d.x, d.y, 0.5 + d.r * 0.8), metal);
    }
    if (d.type === 'bowl') { // "cruun": chrome dish the ball circles before it drops through a hole
      const r = d.r, prof = [[0.02, 0.34], [r * 0.3, 0.3], [r * 0.6, 0.42], [r * 0.82, 0.7], [r * 0.93, 1.02], [r * 0.985, 1.2], [r * 1.03, 1.2], [r * 1.05, 1.0], [r * 1.05, 0]];
      const dish = new THREE.Mesh(new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(q[0], q[1])), 56).rotateX(Math.PI / 2), tint(S.trim, d.style?.color)); dish.material = dish.material.clone(); dish.material.side = THREE.DoubleSide; dish.position.set(d.x, d.y, 0); dish.castShadow = dish.receiveShadow = true; group.add(dish);
      add(new THREE.TorusGeometry(r * 1.0, 0.1, 8, 56).translate(d.x, d.y, 1.22), S.brass);
      const holeAt = k => { const a = (-90 + k * 360 / d.holes) * Math.PI / 180; return [d.x + Math.cos(a) * r * 0.42, d.y + Math.sin(a) * r * 0.42, a]; };
      for (let k = 0; k < d.holes; k++) {
        const [hx, hy] = holeAt(k); add(new THREE.CircleGeometry(0.66, 24).translate(hx, hy, 0.44), S.cavity, false, false);
        const lm = k === 0 ? lampMat('#ffcf3a', 0.9) : null; if (lm) dyn.leds.push(lm);
        add(new THREE.TorusGeometry(0.7, 0.08, 6, 24).translate(hx, hy, 0.46), lm || S.rubber, false, false);
      }
      const pool = [0, 1, 2].map(() => { const b = new THREE.Mesh(ballGeo, S.chrome); b.visible = false; b.castShadow = true; group.add(b); return b; });
      dyn.bowls[d.id] = { d, pool, runs: [], holeAt };
    }
    if (d.type === 'clock') { // roulette clock: the hand is the lottery display
      const ft = artTex(d.art) || tex(mkCanvas(64, 64));
      display = new ClockDisplay(model, d, ft, { rim: d.rim ? plastic(d.rim, 0.05) : S.brass, hand: M({ color: 0x15100c, roughness: 0.4, metalness: 0.3 }), hub: S.brass }); display.root.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); group.add(display.root);
    }
    if (d.type === 'lamps') { // strip of printed lamps the rules light up
      d.items.forEach((it, i) => {
        const x = d.x + d.dx * i, y = d.y + d.dy * i, tx = artTex(it.art);
        add(rboxAt(d.w + 0.3, d.h + 0.3, 0.5, x, y, 0.25, 0.12, 2), d.frame === 'chrome' ? S.trim : d.frame === 'black' ? S.black : metal);
        const lm = P({ map: tx, roughness: 0.3, clearcoat: 0.7, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0, color: 0x6a6a6a }); const f = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), lm); f.position.set(x, y, 0.52); group.add(f); dyn.lampById[it.id] = lm;
      });
    }
    if (d.type === 'gate' || d.type === 'warp') {
      const y = d.y + (d.type === 'warp' ? 1.2 : 0); const m = lampMat(pal.c, 0.7);
      add(new THREE.TorusGeometry(0.95, 0.2, 10, 28).translate(d.x, y, 0.95), metal);
      add(new THREE.TorusGeometry(0.95, 0.09, 8, 28).translate(d.x, y, 1.12), m, false, false); dyn.leds.push(m);
    }
    if (d.type === 'wing') { // tulip / denchu: two petals over a cup. style: petal, body colours, chrome shield, printed label
      const ws = d.style || {}, wing = { open: 0, target: 0, flaps: [] }; const col = ws.petal ?? (old ? 0xc8323c : 0xffc428), round = ws.round ?? old;
      const fm = plastic(col, old ? 0.05 : 0.15);
      if (ws.shield) { // chrome back plate, lyre-shaped like the card tulips of the 70s
        const w = d.hw + 1.75, sh = new THREE.Shape(); sh.moveTo(-w * 0.55, -2.5); sh.bezierCurveTo(-w * 1.15, -1.6, -w * 1.2, 0.9, -w * 0.8, 1.9); sh.bezierCurveTo(-w * 0.62, 2.35, -w * 0.4, 2.2, -w * 0.34, 1.75); sh.lineTo(w * 0.34, 1.75); sh.bezierCurveTo(w * 0.4, 2.2, w * 0.62, 2.35, w * 0.8, 1.9); sh.bezierCurveTo(w * 1.2, 0.9, w * 1.15, -1.6, w * 0.55, -2.5); sh.closePath();
        const sm = add(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 10 }), M(ws.shield === 'brass' ? { color: 0xe6c070, metalness: 0.55, roughness: 0.34 } : { color: 0xe9ecf1, metalness: 0.5, roughness: 0.3 })); sm.position.set(d.x, d.y, 0.03); // satin, so it reads as plate and not as a mirror of the dark hall
      }
      for (const sx of [-1, 1]) {
        const pivot = new THREE.Group(); pivot.position.set(d.x + sx * (d.hw + 0.05), d.y + 0.7, 0.55);
        const fl = cast(new THREE.Mesh(round ? new THREE.SphereGeometry(1, 16, 10).scale((d.hw + 0.9) / 2, 0.34, 0.5) : rboxAt(d.hw + 0.9, 0.38, 0.95, 0, 0, 0, 0.16, 2), fm)); fl.position.x = -sx * (d.hw + 0.9) / 2; pivot.add(fl);
        pivot.add(cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.0, 10).rotateX(Math.PI / 2), metal))); group.add(pivot); wing.flaps.push({ pivot, sx });
      }
      add(rboxAt(d.hw * 2 + 0.3, ws.label ? 1.9 : 1.3, 0.6, d.x, d.y - (ws.label ? 0.5 : 0.2), 0.32, 0.2, 2), ws.body ? plastic(ws.body, 0.04) : old ? plastic(0x2f8f52, 0.04) : plastic(pal.b, 0.1));
      add(boxAt(d.hw * 2 - 0.2, 0.5, 0.5, d.x, d.y + 0.2, 0.42), S.cavity, false, false);
      const lt = artTex(ws.label); if (lt) { const lm = P({ map: lt, alphaTest: 0.5, roughness: 0.35, clearcoat: 0.6, emissiveMap: lt, emissive: 0xffffff, emissiveIntensity: 0.05 }); const lp = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), lm); lp.position.set(d.x, d.y - 0.78, 0.64); group.add(lp); }
      dyn.wings[d.id] = wing;
    }
    if (d.type === 'attacker') {
      const at = { open: 0, target: 0 }, w = d.hw * 2 + 0.4;
      add(boxAt(w, 2.2, 0.4, d.x, d.y - 0.1, 0.22), S.cavity, false, false);
      const hs = new THREE.Shape(), hx = w / 2 + 0.5, peak = d.y + 0.95 + w / 2 * CROWN; // hood: crowned like its collider, so balls shed off it
      hs.moveTo(d.x - hx + 0.45, d.y - 1.7); hs.lineTo(d.x + hx - 0.45, d.y - 1.7); hs.quadraticCurveTo(d.x + hx, d.y - 1.7, d.x + hx, d.y - 1.25); hs.lineTo(d.x + hx, d.y + 0.7); hs.quadraticCurveTo(d.x + hx, d.y + 0.9, d.x + hx - 0.25, d.y + 0.95); hs.lineTo(d.x + 0.3, peak - 0.03); hs.quadraticCurveTo(d.x, peak + 0.02, d.x - 0.3, peak - 0.03); hs.lineTo(d.x - hx + 0.25, d.y + 0.95); hs.quadraticCurveTo(d.x - hx, d.y + 0.9, d.x - hx, d.y + 0.7); hs.lineTo(d.x - hx, d.y - 1.25); hs.quadraticCurveTo(d.x - hx, d.y - 1.7, d.x - hx + 0.45, d.y - 1.7);
      const hh = new THREE.Path(); roundedRect(hh, d.x - w / 2, d.y - 1.2, w, 1.95, 0.15); hs.holes.push(hh);
      const hm = add(new THREE.ExtrudeGeometry(hs, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 3 }), metal); hm.position.z = 0.1;
      const lm = lampMat(pal.c, 0.7); dyn.leds.push(lm); dyn.atkLamp = lm;
      add(boxAt(d.hw * 2 - 0.4, 0.18, 0.2, d.x, d.y - 0.75, 0.45), lm, false, false);
      const pv = new THREE.Group(); pv.position.set(d.x, d.y - 0.95, 0.55);
      const door = cast(new THREE.Mesh(rboxAt(w - 0.1, 1.75, 0.34, 0, 0.88, 0, 0.14, 2), old ? M({ color: 0x24211d, metalness: 0.7, roughness: 0.45 }) : P({ color: 0xc41c2c, metalness: 0.3, roughness: 0.2, clearcoat: 1, emissive: 0xc41c2c, emissiveIntensity: 0.12 }))); pv.add(door);
      const strip = new THREE.Mesh(boxAt(w - 0.8, 0.16, 0.1, 0, 1.6, 0.2), S.trim); pv.add(strip); group.add(pv);
      at.pivot = pv; dyn.attackers[d.id] = at;
    }
  }
  // ---- shooter striker
  const sp = layout.launch;
  const striker = add(new THREE.CylinderGeometry(0.4, 0.4, 2.4, 14), S.trim); striker.position.set(sp.x, sp.y - 1.3, 0.6); striker.rotation.z = old ? Math.atan2(-sp.dirx, sp.diry) : 0; moving.add(striker);

  // ---- glass: clear pane + faint dust/smudges + soft window streaks
  const gw = old ? 40 : 39.4, gh = 48;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), S.glass); glass.position.z = 1.9; glass.renderOrder = 5; group.add(glass);
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: t.dirt, transparent: true, opacity: old ? 0.3 : 0.14, depthWrite: false })); dirt.position.z = 1.92; dirt.renderOrder = 6; group.add(dirt);
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: t.sheen, transparent: true, opacity: old ? 0.05 : 0.03, depthWrite: false, blending: THREE.AdditiveBlending, color: old ? 0xffe6c0 : 0xcfe0ff })); sheen.position.z = 1.94; sheen.renderOrder = 7; group.add(sheen);

  // ---- lower fascia: body, control deck, tray
  // body stops below the tray so the bin sits in a recess on top; a riser closes the gap behind it
  const FT = -32.3; add(rboxAt(50, FT - BOTTOM, FZ, 0, (FT + BOTTOM) / 2, FZ / 2, old ? 0.5 : 1.4, 4), old ? enamel : body);
  add(rboxAt(50, -26 - FT + 2, 7.4, 0, (-26 + FT) / 2 - 1, 3.7, old ? 0.4 : 1.0, 3), old ? enamel : body);
  if (old) { add(rboxAt(50.3, 3.2, FZ + 0.3, 0, -51.2, FZ / 2, 0.4), accent); add(rboxAt(50.3, 1.6, FZ + 0.3, 0, -33.4, FZ / 2, 0.3), accent); add(rboxAt(50.5, 0.35, FZ + 0.45, 0, -49.3, FZ / 2, 0.1, 1), S.patina); }
  else {
    const lm = lampMat(pal.a, 0.75); dyn.leds.push(lm); add(rboxAt(46, 0.45, 0.3, 0, -52.6, FZ + 0.02, 0.1, 1), lm, false, false);
    add(rboxAt(47, 0.9, 0.35, 0, -52.6, FZ - 0.08, 0.15, 1), S.black, false);
  }
  // control deck inset (holds the counter and the buttons)
  const DX = -6.2, deck = add(rboxAt(37.6, 19.4, 0.5, DX, -42.9, FZ, 0.6), old ? P({ color: 0x1c1a17, roughness: 0.55, bumpMap: t.grain, bumpScale: 0.4 }) : S.panel);
  add(rboxAt(38.3, 20.1, 0.3, DX, -42.9, FZ - 0.05, 0.7), old ? S.patina : S.trim);
  const counter = new Counter(model);
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(34.6, 6.5), new THREE.MeshBasicMaterial({ map: counter.texture, color: old ? 0xb8b8b8 : 0xe0e0e0 })); cm.position.set(DX, -37.0, FZ + 0.29); group.add(cm);
  const cg = new THREE.Mesh(new THREE.PlaneGeometry(34.6, 6.5), P({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, depthWrite: false })); cg.position.set(DX, -37.0, FZ + 0.33); group.add(cg);
  const cf = new THREE.Shape(); roundedRect(cf, DX - 17.7, -40.65, 35.4, 7.3, 0.5); const cfh = new THREE.Path(); roundedRect(cfh, DX - 17.3, -40.25, 34.6, 6.5, 0.3); cf.holes.push(cfh);
  const cfm = add(new THREE.ExtrudeGeometry(cf, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 2 }), old ? S.brass : S.trim); cfm.position.z = FZ + 0.2;
  // buttons
  const buttons = [], bh = 3.7; let slot = 0;
  BUTTONS.forEach((b) => {
    const wu = b.w || 1, col = slot % 6, row = (slot / 6) | 0; slot += wu; const bw = 5.5 * wu + 0.45 * (wu - 1), x = DX - 14.875 + (col + (wu - 1) / 2) * 5.95, y = -46.6 - row * 4.9;
    const tone = old ? (b.hue === 'go' ? ['#f6ecd0', '#8f2a22'] : b.hue === 'warn' ? ['#f6ecd0', '#1f6f69'] : ['#2a251c', '#e6dcc0']) : (b.hue === 'go' ? ['#06110a', '#2fe38a'] : b.hue === 'warn' ? ['#170d02', '#ffb43a'] : b.id === model.id ? ['#0a0a12', pal.b] : ['#e8f0ff', '#1b2030']);
    const face = keyTex(b.label, b.sub, tone[0], tone[1], 256 * wu, 144);
    const g = new THREE.Group(); g.position.set(x, y, FZ + 0.25);
    const capMat = P({ color: tone[1], roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 });
    const faceMat = P({ map: face, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: old ? 0.02 : 0.22 });
    const cap = cast(new THREE.Mesh(rboxAt(bw - 0.5, bh - 0.5, 1.2, 0, 0, 0.6, 0.35, 3), capMat)); g.add(cap);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(bw - 1.1, bh - 1.1), faceMat); lab.position.z = 1.215; cap.add(lab);
    const bez = still(cast(new THREE.Mesh(rboxAt(bw, bh, 0.5, 0, 0, 0.1, 0.25, 2), old ? S.brass : S.trim))); g.add(bez);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, bh + 0.9, 2.2), new THREE.MeshBasicMaterial({ visible: false })); hit.position.z = 0.8; g.add(hit);
    const rec = { ...b, group: g, cap, faceMat, hit, press: 0, down: false, hover: false, pulse: false, lit: false }; hit.userData.btn = rec; group.add(g); buttons.push(rec);
  });
  // tray: translucent red bin (modern) / enamel dish (antique) sunk into the fascia top
  const trayMat = old ? enamel : sty.tray ? (() => { const m = S.redTray.clone(); m.color.set(sty.tray); m.emissive.set(sty.tray).multiplyScalar(0.2); return m; })() : S.redTray;
  const trayParts = [rboxAt(36.6, 0.7, 18.6, 0, -31.75, 17, 0.3, 2), rboxAt(0.9, 3.8, 18.6, -18.1, -29.9, 17, 0.4, 2), rboxAt(0.9, 3.8, 18.6, 18.1, -29.9, 17, 0.4, 2), rboxAt(37.1, old ? 1.9 : 3.4, 0.9, 0, old ? -30.85 : -30.1, 26.1, 0.4, 2), rboxAt(37.1, 3.8, 0.9, 0, -29.9, 7.9, 0.4, 2)];
  const tray = add(mergeGeometries(trayParts), trayMat, false, true); tray.renderOrder = 2;
  add(boxAt(35.4, 0.1, 17.4, 0, -31.36, 17), old ? M({ color: 0x8c8672, roughness: 0.6 }) : M({ color: 0x2a0306, roughness: 0.35, metalness: 0.3 }), false, true);
  if (!old) { add(rboxAt(37.4, 0.3, 0.45, 0, -28.45, 26.3, 0.1, 1), S.trim); }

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

  // ---- handle
  const handle = new THREE.Group(); handle.position.set(20.0, -41.5, FZ + 0.5);
  handle.add(still(cast(new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.9, 2.4, 48).rotateX(Math.PI / 2).translate(0, 0, 0.2), old ? S.patina : S.trim))));
  const knob = new THREE.Group(); handle.add(knob); let halo = null, haloMat = null;
  if (old) {
    const disc = cast(new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4.0, 1.4, 40).rotateX(Math.PI / 2), enamel)); disc.position.z = 1.9; knob.add(disc);
    const hub = cast(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 1.0, 24).rotateX(Math.PI / 2), S.patina)); hub.position.z = 3.0; knob.add(hub);
    const lever = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 8.6, 14).rotateZ(Math.PI / 2), S.patina)); lever.position.set(-4.2, 0, 3.0); knob.add(lever);
    const grip = cast(new THREE.Mesh(new THREE.SphereGeometry(1.35, 24, 16), P({ color: 0x15100c, roughness: 0.25, clearcoat: 1 }))); grip.position.set(-8.6, 0, 3.0); knob.add(grip);
  } else {
    // chrome dial with a softly lit frosted lens and finger grips
    const dial = cast(new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.9, 1.8, 56).rotateX(Math.PI / 2), S.trim)); dial.position.z = 2.2; knob.add(dial);
    const hc = new THREE.Color(sty.handle ?? 0x2a6cff); // lit lens: the pack's style.handle
    haloMat = new THREE.MeshBasicMaterial({ color: 0x1b4fd0 });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(3.05, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.22), P({ color: hc, roughness: 0.25, clearcoat: 1, transmission: 0.25, emissive: hc.clone().multiplyScalar(0.5), emissiveIntensity: 0.9 })); lens.position.z = 3.1; knob.add(lens); dyn.handleLens = lens.material; dyn.handleCol = hc.clone().lerp(new THREE.Color(0xffffff), 0.15);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.12, 8, 56), haloMat); ring.position.z = 3.12; knob.add(ring);
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5, gr = cast(new THREE.Mesh(rboxAt(1.5, 1.0, 1.5, 0, 0, 0, 0.35, 2), S.trim)); gr.position.set(Math.cos(a) * 4.0, Math.sin(a) * 4.0, 2.6); gr.rotation.z = a; knob.add(gr); }
    halo = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.MeshBasicMaterial({ map: t.spot, color: hc, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.z = -0.15; handle.add(halo);
  }
  group.add(handle);
  const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 6, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false })); hitbox.position.copy(handle.position); hitbox.position.z += 1.5; hitbox.name = 'handle'; group.add(hitbox);

  // ---- bake: merge the fixed meshes that share a material into one draw call each (and one shadow-pass call)
  group.updateMatrixWorld(true);
  const lots = new Map();
  for (const m of statics) { if (moving.has(m)) continue; const k = [m.material.uuid, m.castShadow, m.receiveShadow, m.renderOrder].join('|'); (lots.get(k) || lots.set(k, []).get(k)).push(m); }
  for (const ms of lots.values()) {
    if (ms.length < 2) continue;
    const gs = ms.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); return g.applyMatrix4(m.matrixWorld); });
    const merged = mergeGeometries(gs); if (!merged) continue;
    for (const m of ms) { m.removeFromParent(); m.geometry.dispose(); } gs.forEach(g => g.dispose());
    const mm = cast(new THREE.Mesh(merged, ms[0].material), ms[0].castShadow, ms[0].receiveShadow); mm.renderOrder = ms[0].renderOrder; group.add(mm);
  }
  group.userData.dyn = dyn;
  const cA = new THREE.Color(), cB = new THREE.Color(), HOT = [new THREE.Color('#ff2a1a'), new THREE.Color('#ffb020'), new THREE.Color('#ffffff')];
  const api = {
    group, model, layout, dyn, slots, striker, knob, handle, hitbox, buttons, counter, display, kick: 0, lever: 0, leverV: 0, t: 0, fx: { reach: 0, win: 0, fever: 0 },
    // rules → machine: light a printed lamp, fill the charge meter, hear that a sensor fired
    setLamp(id, on) { const m = dyn.lampById[id]; if (m) { m.color.setScalar(on ? 1 : 0.42); m.emissiveIntensity = on ? 0.5 : 0; } },
    setMeter(v) { if (display) display.meter = v; },
    poke(id, e) { const b = dyn.bowls[id]; if (b) b.runs.push({ t: 0, dur: e.delay / TIME_SCALE, hole: e.hole, a0: Math.atan2(e.y - b.d.y, e.x - b.d.x) }); },
    setWing(id, open) { if (dyn.wings[id]) dyn.wings[id].target = open ? 1 : 0; },
    setAttacker(id, open) { if (dyn.attackers[id]) dyn.attackers[id].target = open ? 1 : 0; },
    button(id) { return buttons.find(b => b.id === id); },
    update(dt, sim, power, charging) {
      api.t += dt; const k = api.t, fx = api.fx;
      sim.wm.forEach((w, i) => { if (dyn.wind[i]) dyn.wind[i].rotation.z = w.a; });
      sim.spinners.forEach((c, i) => { if (dyn.discs[i]) dyn.discs[i].rotation.z = c.a; });
      // balls circling a bowl: a decaying spiral from the rim to the hole the simulator picked
      for (const id in dyn.bowls) {
        const b = dyn.bowls[id], r = b.d.r; b.pool.forEach(m => m.visible = false);
        b.runs = b.runs.filter(run => (run.t += dt) < run.dur + 0.18);
        b.runs.slice(-3).forEach((run, i) => {
          const u = Math.min(1, run.t / run.dur), h = b.holeAt(run.hole), sw = (1 - u) * (1 - u), a = h[2] + sw * 16, rad = r * (0.42 + 0.44 * Math.pow(1 - u, 0.8)), m = b.pool[i];
          const drop = Math.max(0, run.t - run.dur) / 0.18; m.visible = true; m.scale.setScalar(1 - drop * 0.6); m.position.set(b.d.x + Math.cos(a) * rad, b.d.y + Math.sin(a) * rad, 0.86 + 0.36 * Math.pow(1 - u, 0.7) - drop * 0.7); m.rotation.set(a * 3, a * 2, 0);
        });
      }
      for (const id in dyn.wings) { const w = dyn.wings[id]; w.open += (w.target - w.open) * Math.min(1, dt * 14); for (const f of w.flaps) f.pivot.rotation.z = f.sx * (w.open * 1.14 - 0.19 /* shut petals meet in a peak */); }
      for (const id in dyn.attackers) { const a = dyn.attackers[id]; a.open += (a.target - a.open) * Math.min(1, dt * 10); a.pivot.rotation.x = a.open * 1.35; }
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
      api.kick = Math.max(0, api.kick - dt * 8); striker.position.y = layout.launch.y - 1.3 - Math.max(0, api.lever) * 0.8 + api.kick * 0.9;
      knob.rotation.z = old ? -0.3 + api.lever * 1.05 : -api.lever * 1.7;
    },
  };
  return api;
}
