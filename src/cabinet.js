// The cabinet around the board: frame, sign, control deck with counter and buttons, tray, payout mouth and shooter handle.
// `c` is the context machine.js hands to every builder (materials, helpers, the machine's palette and style).
import * as THREE from 'three';
import { tex, Counter } from './art.js';
import { layOut, spun, fluted, sweep, join, box, dot, write, inker, discAt, roundRectAt } from './relief.js';

const TAU = Math.PI * 2;

export const TOP = 34, BOTTOM = -54, FZ = 24; // FZ = front face of the lower fascia
export const MOUTH = { x: -9, y: -27.3, z: 7.7, w: 3.6 }; // where won balls drop into the tray

export function roundedRect(sh, x, y, w, h, r) {
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); return sh;
}
export function windowPath(layout, grow = 0) {
  const p = new THREE.Shape(), CY = layout.CY;
  if (layout.frame === 'round') { const R = 19.5 + grow; p.moveTo(-R, -24 - grow); p.lineTo(-R, CY); p.absarc(0, CY, R, Math.PI, 0, true); p.lineTo(R, -24 - grow); p.lineTo(-R, -24 - grow); }
  else { const w = 20 + grow, h = 24 + grow; p.moveTo(-w, -h); p.lineTo(-w, h); p.lineTo(w, h); p.lineTo(w, -h); p.lineTo(-w, -h); }
  return p;
}
// evenly spaced points around the window outline (for the LED ring)
export function windowPoints(layout, grow, step) {
  if (layout.frame !== 'round') { const w = 20 + grow, h = 24 + grow, a = Math.round(2 * h / step), b = Math.round(2 * w / step), o = []; for (let i = 0; i < a; i++) o.push([-w, -h + 2 * h * i / a]); for (let i = 0; i < b; i++) o.push([-w + 2 * w * i / b, h]); for (let i = 0; i <= a; i++) o.push([w, h - 2 * h * i / a]); return o; }
  const pts = [], CY = layout.CY, R = 19.5 + grow, y0 = -24 - grow * 0.2, nS = Math.round((CY - y0) / step), nA = Math.round(Math.PI * R / step);
  for (let i = 0; i < nS; i++) pts.push([-R, y0 + (CY - y0) * i / nS]);
  for (let i = 0; i <= nA; i++) { const a = Math.PI - Math.PI * i / nA; pts.push([Math.cos(a) * R, CY + Math.sin(a) * R]); }
  for (let i = nS - 1; i >= 0; i--) pts.push([R, y0 + (CY - y0) * i / nS]); return pts;
}
const outline = (shape, d, b, seg = 4, curve = 64) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: curve });

// ---------------------------------------------------------------- small hardware
// screw head: slotted on the old cabinets, cross-head on the new ones
export function screw(c, x, y, z, r = 0.5, rot = 0) {
  const m = c.common('screw', 1, 1, 90, (g, k) => {
    const ink = inker(g, k); ink('#fff', 0.55); g.fillRect(0, 0, 1, 1); if (k === 'height') for (let i = 0; i < 12; i++) { ink('', 0.55 + 0.45 * i / 12); dot(g, 0.5, 0.5, 0.5 - i * 0.035); g.fill(); }
    ink('#5a5a5a', 0); g.save(); g.translate(0.5, 0.5); if (c.old) g.fillRect(-0.46, -0.055, 0.92, 0.11); else { g.fillRect(-0.24, -0.06, 0.48, 0.12); g.fillRect(-0.06, -0.24, 0.12, 0.48); } g.restore();
  }, { depth: 0.2, bevel: 0.1, thick: 0.14, alpha: discAt(0.5), step: 0.05 }, c.old ? { color: 0xe2b860, metalness: 1, roughness: 0.42 } : { color: 0xdfe4ec, metalness: 1, roughness: 0.32 });
  m.scale.setScalar(r * 2); m.rotation.z = rot; m.position.set(x, y, z); return c.fixed(m);
}
// lock with its escutcheon plate
function lock(c, x, y, z, r = 0.8) {
  const m = c.common('lock', 2, 2, 60, (g, k) => { const ink = inker(g, k); ink('#fff', 0.35); g.fillRect(0, 0, 2, 2); ink('#fff', 0.9); dot(g, 1, 1, 0.98); g.fill(); ink('#cfcfcf', 0.3); dot(g, 1, 1, 0.74); g.fill(); ink('#fff', 0.85); dot(g, 1, 1, 0.64); g.fill(); ink('#1a1512', 0); dot(g, 1, 0.86, 0.13); g.fill(); g.beginPath(); g.moveTo(0.94, 0.9); g.lineTo(1.06, 0.9); g.lineTo(1.12, 1.36); g.lineTo(0.88, 1.36); g.fill(); }, { depth: 0.24, thick: 0.12, bevel: 0.12, alpha: discAt(1) }, c.old ? { color: 0xe2b860, metalness: 1, roughness: 0.4 } : { color: 0xdfe4ec, metalness: 1, roughness: 0.28 });
  m.scale.setScalar(r); m.position.set(x, y, z); return c.fixed(m);
}

// ---------------------------------------------------------------- frame and sign
export function buildCabinet(c) {
  const { add, S, old, pal, body, metal, layout, model, group } = c, OUT = { led: null };
  const back = layOut(new THREE.BoxGeometry(50, TOP - BOTTOM, 24).translate(0, (TOP + BOTTOM) / 2, -12.05)); add(back, body);
  if (old && layout.frame !== 'round') {
    // four boards butted together, each with its own piece of grain, and a moulding round the window
    const plank = (w, h, x, y, flat, u0) => { const g = layOut(c.rboxAt(w, h, 2.9, x, y, 1.15, 0.28, 3)), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) flat ? uv.setXY(i, uv.getY(i) + u0, uv.getX(i)) : uv.setXY(i, uv.getX(i) + u0, uv.getY(i)); return g; };
    add(join([plank(4.85, 60, -22.575, 4, false, 31), plank(4.85, 60, 22.575, 4, false, 47), plank(40.3, 9.85, 0, 29.075, true, 6), plank(40.3, 1.85, 0, -25.075, true, 61)]), body);
    const ogee = [[-0.98, 2.4], [-0.98, 2.78], [-0.86, 2.92], [-0.66, 2.95], [-0.52, 2.84], [-0.38, 2.8], [-0.16, 2.86], [0.04, 3.02], [0.2, 3.22], [0.42, 3.32], [0.66, 3.28], [0.84, 3.1], [0.92, 2.86], [0.96, 2.4]];
    add(sweep([[-22.2, -26.2], [-22.2, 26.35], [22.2, 26.35], [22.2, -26.2]], ogee), c.woodDark);
    for (const [x, y, a] of [[-24.1, 32.9, 0.4], [24.1, 32.9, 1.3], [-24.1, -23.4, 2.2], [24.1, -23.4, 0.9]]) screw(c, x, y, 2.5, 0.42, a);
    for (const y of [17, -13]) add(spun([[0, -2.2], [0.34, -2.2], [0.42, -2.1], [0.42, -0.8], [0.32, -0.74], [0.32, -0.7], [0.42, -0.64], [0.42, 0.64], [0.32, 0.7], [0.32, 0.74], [0.42, 0.8], [0.42, 2.1], [0.34, 2.2], [0, 2.2]], 18).rotateX(-Math.PI / 2).translate(-25.05, y, 2.1), S.brass); // hinges
    lock(c, 24.1, -4, 2.5, 0.72);
  } else {
    const o = new THREE.Shape(); roundedRect(o, -25, -26, 50, TOP + 26, old ? 0.8 : 3.2); o.holes.push(windowPath(layout, 0.15)); const f = add(layOut(outline(o, 2.0, 0.5, 5)), body); f.position.z = 0.1;
    // raised line moulded into the lacquer all the way round, with a chrome wire in it
    const line = windowPoints(layout, 3.75, 1.2); line[0][1] = line[line.length - 1][1] = -25.4; add(sweep(line, [[-0.42, 2.4], [-0.4, 2.66], [-0.26, 2.82], [-0.12, 2.86], [0.12, 2.86], [0.26, 2.82], [0.4, 2.66], [0.42, 2.4]]), body); add(sweep(line, [[-0.1, 2.8], [-0.07, 2.92], [0, 2.95], [0.07, 2.92], [0.1, 2.8]]), S.trim);
    lock(c, 24.15, -8, 2.55, 0.62); for (const [x, y] of [[-23.2, 32.2], [23.2, 32.2], [-24.1, -24.6], [24.1, -24.6]]) screw(c, x, y, 2.55, 0.34, 0.6);
  }
  // inner bezel: polished (modern) or patinaed (antique) metal lip around the glass
  const lip = windowPath(layout, old ? 1.1 : 0.75); lip.holes.push(windowPath(layout, 0.05)); add(layOut(outline(lip, 0.55, 0.16)), metal).position.z = 2.5;
  // LED ring: individual lenses in a dark channel with a soft pooled spill on the lacquer
  if (!old) {
    const ch = windowPath(layout, 2.5); ch.holes.push(windowPath(layout, 0.9)); add(layOut(outline(ch, 0.25, 0)), S.black, false).position.z = 2.52;
    const out = windowPath(layout, 2.95); out.holes.push(windowPath(layout, 2.5)); add(layOut(outline(out, 0.5, 0.12)), S.trim).position.z = 2.5;
    const pts = windowPoints(layout, 1.7, 1.22), n = pts.length, tmp = new THREE.Matrix4();
    const lens = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 12, 8).scale(1, 1, 0.55), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const spill = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: c.T.spot, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    pts.forEach((p, i) => { tmp.makeTranslation(p[0], p[1], 2.8); lens.setMatrixAt(i, tmp); tmp.makeTranslation(p[0], p[1], 3.08); spill.setMatrixAt(i, tmp); lens.setColorAt(i, new THREE.Color(0)); spill.setColorAt(i, new THREE.Color(0)); });
    spill.renderOrder = 3; group.add(lens, spill); OUT.led = { lens, spill, n, col: pal.led.map(q => new THREE.Color(q)) };
    const cup = []; for (const p of pts) cup.push(new THREE.TorusGeometry(0.47, 0.07, 6, 18).translate(p[0], p[1], 2.8)); add(join(cup), S.trim, false); // a seat for each lens
  }
  // sign: raised letters on enamel (antique) or on a backlit acrylic panel (modern)
  const W = old ? 36 : 31, H = old ? 5.6 : 4.85, cream = '#f3ead0', by = `${model.maker}  ·  ${model.name}`;
  const sign = c.part('sign', W, H, 30, (g, k) => {
    const ink = inker(g, k); ink(old ? c.accentCss : '#0c0818', 0.3); g.fillRect(0, 0, W, H);
    if (k === 'color' && !old) { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#05040a'); q.addColorStop(0.5, '#1a0f30'); q.addColorStop(1, '#05040a'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    ink(old ? '#efe6c8' : pal.a, 0.75); g.lineWidth = old ? 0.24 : 0.1; box(g, 0.46, 0.46, W - 0.92, H - 0.92, 0.35); g.stroke();
    if (old) for (const x of [1.05, W - 1.05]) for (const y of [1.05, H - 1.05]) { ink('#d8c894', 0.95); dot(g, x, y, 0.26); g.fill(); ink('#6b5a30', 0.55); g.fillRect(x - 0.2, y - 0.035, 0.4, 0.07); }
    ink(old ? cream : '#fff', 1); write(g, model.tagline, W / 2, H * 0.37, old ? 2.35 : 2.15, { max: W - 4 }); ink(old ? cream : pal.b, 0.85); write(g, by, W / 2, H * 0.765, old ? 1.0 : 0.92, { max: W - 3.4, spacing: 0.03 });
  }, { depth: old ? 0.2 : 0.16, thick: 0.18, bevel: 0.12, soften: 2, step: 0.13, alpha: roundRectAt(W, H, 0.3), grain: old ? ['enamel', 0.5] : ['mould', 0.6] }, old ? { roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3 } : { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, glow: 0.62 });
  sign.position.set(0, 30.4, old ? 2.56 : 2.6); c.fixed(sign);
  if (!old) {
    add(c.rboxAt(32.2, 5.9, 0.5, 0, 30.4, 2.47, 0.2), S.trim); // stands out of the lacquer round the sign
    for (const sx of [-1, 1]) { // speaker: chrome ring, perforated cone cover, three screws
      add(spun([[2.16, 0], [2.16, 0.34], [2.26, 0.44], [2.42, 0.46], [2.54, 0.38], [2.6, 0.2], [2.6, 0]], 44).translate(sx * 21, 30.4, 2.45), S.trim);
      const cone = spun([[0, 0.42], [0.7, 0.4], [1.4, 0.3], [2.2, 0.1], [2.2, 0]], 36); cone.userData.cm = false; add(layOut(cone).translate(sx * 21, 30.4, 2.54), S.grille);
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.52; screw(c, sx * 21 + Math.cos(a) * 2.95, 30.4 + Math.sin(a) * 2.95, 2.55, 0.2, a); }
    }
  }
  return OUT;
}

// ---------------------------------------------------------------- lower part: control deck, buttons, tray, handle
// fascia buttons, one row of 6 slots (machines are switched with the ← → keys)
export const BUTTONS = [
  { id: 'buy', label: 'BUY  ¥1,000', sub: '250 BALLS', tip: 'Buy 250 balls for ¥1,000 (B)', hue: 'go', w: 2 }, { id: 'cash', label: 'CASH', sub: 'OUT', tip: 'Cash out the tray (C)', hue: 'warn' }, { id: 'exit', label: 'EXIT', sub: 'PARLOR', tip: 'Leave the machine (Esc)' }, { id: 'help', label: '?', sub: 'HELP', tip: 'Show or hide help (H)' }, { id: 'sound', label: '♪', sub: 'SOUND', tip: 'Sound on / off (M)' },
];
export function buildFascia(c) {
  const { add, still, cast, S, P, M, old, pal, model, sty, body, enamel, accent, group, dyn, rboxAt, boxAt } = c, shellMat = old ? enamel : body;
  // body stops below the tray so the bin sits in a recess on top; a riser closes the gap behind it
  const FT = -32.3; add(rboxAt(50, FT - BOTTOM, FZ, 0, (FT + BOTTOM) / 2, FZ / 2, old ? 0.6 : 1.4, 5), shellMat);
  add(rboxAt(50, -26 - FT + 2, 7.4, 0, (-26 + FT) / 2 - 1, 3.7, old ? 0.5 : 1.0, 4), shellMat);
  if (old) { add(rboxAt(50.3, 3.2, FZ + 0.3, 0, -51.2, FZ / 2, 0.4), accent); add(rboxAt(50.3, 1.6, FZ + 0.3, 0, -33.4, FZ / 2, 0.3), accent); add(rboxAt(50.5, 0.35, FZ + 0.45, 0, -49.3, FZ / 2, 0.1, 2), S.patina); }
  else {
    const lm = c.lampMat(pal.a, 0.75); dyn.leds.push(lm); add(rboxAt(10.4, 0.42, 0.3, 19, -52.3, FZ + 0.06, 0.1, 1), lm, false, false); add(rboxAt(11.2, 0.86, 0.35, 19, -52.3, FZ - 0.04, 0.15, 2), S.black, false); // a strip of light under the handle's panel
  }
  // pressed panel behind the handle: a raised bead, vent slots below, a screw in each corner
  const PW = 11.6, PH = old ? 14.6 : 17.2, px = 19, py = old ? -41.4 : -42.6;
  const side = c.common('panel', PW, PH, 30, (g, k) => {
    const ink = inker(g, k), base = old ? '#fff' : '#15161e'; ink(base, 0.35); g.fillRect(0, 0, PW, PH); ink(base, 0.8); g.lineWidth = 0.42; box(g, 0.55, 0.55, PW - 1.1, PH - 1.1, 0.9); g.stroke();
    ink(old ? '#6d6552' : '#0a0a0e', 0); const n = 5, y0 = PH - 3.1; for (let i = 0; i < n; i++) { box(g, 2.6, y0 + i * 0.42, PW - 5.2, 0.2, 0.1); g.fill(); } if (k === 'height') { ink('', 0.8); for (let i = 0; i < n; i++) { box(g, 2.6, y0 - 0.12 + i * 0.42, PW - 5.2, 0.1, 0.05); g.fill(); } }
    ink(old ? '#8f2a22' : '#c9d2e0', 0.75); write(g, old ? '弱' : 'MIN', 1.75, 1.6, old ? 0.95 : 0.56); write(g, old ? '強' : 'MAX', PW - 1.75, 1.6, old ? 0.95 : 0.56);
  }, { depth: 0.24, thick: 0.1, bevel: 0.14, soften: 2, step: 0.14, alpha: roundRectAt(PW, PH, old ? 0.5 : 1.0), grain: [old ? 'enamel' : 'spark', 1] }, old ? { color: sty.enamel ?? 0xe9e4d2, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 } : { roughness: 0.55, metalness: 0.15, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  side.position.set(px, py, FZ + 0.02); c.fixed(side); for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(c, px + sx * (PW / 2 - 1.15), py + sy * (PH / 2 - 1.15) - (sy > 0 ? 1.6 : 0), FZ + 0.16, 0.28, sx * 0.7 + sy);
  // control deck: recesses for the counter and the keys, ribbed grip below
  const DX = -5.9, DW = 36.7, DH = 19.4, DY = -42.9, bh = 3.7;
  add(rboxAt(37.3, 20.0, 0.3, DX, DY, FZ - 0.05, 0.7), old ? S.patina : S.trim);
  const deck = c.common('deck', DW, DH, 26, (g, k) => {
    const ink = inker(g, k); ink(old ? '#221f1b' : '#0d0e15', 0.62); g.fillRect(0, 0, DW, DH); if (k === 'height') { ink('', 0.8); g.lineWidth = 0.22; box(g, 0.5, 0.5, DW - 1, DH - 1, 0.5); g.stroke(); ink('', 0.2); box(g, 0.75, 1.75, DW - 1.5, 7.9, 0.6); g.fill(); ink('', 0.24); box(g, 0.75, DH - 8.35, DW - 1.5, 4.55, 0.7); g.fill(); for (let i = 0; i < 46; i++) { ink('', 0.95); box(g, 1.6 + i * 0.75, DH - 2.95, 0.34, 1.9, 0.16); g.fill(); } }
    ink(old ? '#b99a58' : '#8a94a8', 0.8); g.lineWidth = 0.07; g.beginPath(); g.moveTo(1.2, 10.35); g.lineTo(DW - 1.2, 10.35); g.stroke();
  }, { depth: 0.24, thick: 0.1, bevel: 0.16, soften: 2, step: 0.17, alpha: roundRectAt(DW, DH, 0.6), grain: ['spark', 1.2] }, { roughness: old ? 0.62 : 0.5, metalness: old ? 0.05 : 0.2, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  deck.position.set(DX, DY, FZ + 0.02); c.fixed(deck); for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(c, DX + sx * (DW / 2 - 0.62), DY + sy * (DH / 2 - 0.95), FZ + 0.2, 0.24, sx * 1.1 + sy * 0.4);
  const counter = new Counter(model), cm = new THREE.Mesh(new THREE.PlaneGeometry(34.6, 6.5), new THREE.MeshBasicMaterial({ map: counter.texture, color: old ? 0xb8b8b8 : 0xe0e0e0 })); cm.position.set(DX, -37.0, FZ + 0.32); group.add(cm);
  const cg = new THREE.Mesh(new THREE.PlaneGeometry(34.6, 6.5), c.pane(0.25)); cg.position.set(DX, -37.0, FZ + 0.4); group.add(cg);
  add(sweep([[DX - 17.5, -40.4], [DX + 17.5, -40.4], [DX + 17.5, -33.6], [DX - 17.5, -33.6], [DX - 17.5, -40.4]], [[-0.24, FZ + 0.1], [-0.24, FZ + 0.44], [-0.14, FZ + 0.56], [0.02, FZ + 0.58], [0.14, FZ + 0.5], [0.26, FZ + 0.34], [0.26, FZ + 0.1]]), old ? S.brass : S.trim);
  // keys: a dished cap with raised letters, in a metal collar
  const buttons = []; let slot = 0;
  BUTTONS.forEach(b => {
    const wu = b.w || 1, col = slot % 6; slot += wu; const bw = 5.5 * wu + 0.45 * (wu - 1), x = DX - 14.875 + (col + (wu - 1) / 2) * 5.95, y = -46.6, W = bw - 0.5, H = bh - 0.5;
    const tone = old ? (b.hue === 'go' ? ['#f6ecd0', '#8f2a22'] : b.hue === 'warn' ? ['#f6ecd0', '#1f6f69'] : ['#2a251c', '#e6dcc0']) : (b.hue === 'go' ? ['#06110a', '#2fe38a'] : b.hue === 'warn' ? ['#170d02', '#ffb43a'] : ['#e8f0ff', '#1b2030']);
    const g = new THREE.Group(); g.position.set(x, y, FZ + 0.25);
    const cap = c.common('key-' + b.id, W, H, 56, (q, k) => {
      const ink = inker(q, k); ink(tone[1], 0.75); q.fillRect(0, 0, W, H); if (k === 'height') for (let i = 0; i < 14; i++) { ink('', 0.74 - 0.38 * i / 13); box(q, 0.2 + i * 0.055, 0.2 + i * 0.045, W - 0.4 - i * 0.11, H - 0.4 - i * 0.09, 0.4); q.fill(); }
      ink(tone[0], 1); write(q, b.label, W / 2, H * 0.4, 1.25, { max: W - 0.9 }); write(q, b.sub, W / 2, H * 0.76, 0.56, { max: W - 0.9, weight: 800 });
    }, { depth: 0.2, thick: 1.02, bevel: 0.3, soften: 1, step: 0.09, alpha: roundRectAt(W, H, 0.42) }, { roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.18, glow: old ? 0.02 : 0.2 });
    g.add(cap); const bez = still(cast(new THREE.Mesh(rboxAt(bw, bh, 0.5, 0, 0, 0.1, 0.25, 3), old ? S.brass : S.trim))); g.add(bez);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, bh + 0.9, 2.2), new THREE.MeshBasicMaterial({ visible: false })); hit.position.z = 0.8; g.add(hit);
    const rec = { ...b, group: g, cap, faceMat: cap.material, hit, press: 0, down: false, hover: false, pulse: false, lit: false }; hit.userData.btn = rec; group.add(g); buttons.push(rec);
  });
  // tray: translucent red bin (modern) / enamel dish (antique) sunk into the fascia top, its floor ribbed so the balls run in rows
  const trayMat = old ? enamel : sty.tray ? (() => { const m = S.redTray.clone(); m.color.set(sty.tray); m.emissive.set(sty.tray).multiplyScalar(0.2); m.userData.cm = true; return m; })() : S.redTray;
  add(join([rboxAt(36.6, 0.7, 18.6, 0, -31.75, 17, 0.3, 2), rboxAt(0.9, 3.8, 18.6, -18.1, -29.9, 17, 0.4, 4), rboxAt(0.9, 3.8, 18.6, 18.1, -29.9, 17, 0.4, 4), rboxAt(37.1, old ? 1.9 : 3.4, 0.9, 0, old ? -30.85 : -30.1, 26.1, 0.4, 4), rboxAt(37.1, 3.8, 0.9, 0, -29.9, 7.9, 0.4, 4)]), trayMat, false, true).renderOrder = 2;
  const floor = c.common('trayFloor', 35.4, 17.4, 20, (g, k) => { const ink = inker(g, k); ink('#fff', 0.3); g.fillRect(0, 0, 35.4, 17.4); if (k === 'height') for (let i = 0; i < 30; i++) for (let q = 0; q < 5; q++) { ink('', 0.3 + 0.14 * q); g.fillRect(0.55 + i * 1.18 - 0.2 + q * 0.045, 1.2, 0.4 - q * 0.09, 15); } }, { depth: 0.2, thick: 0.02, bevel: 0.02, soften: 1, step: 0.2, grain: [old ? 'enamel' : 'mould', 1] }, old ? { color: 0x8c8672, roughness: 0.62 } : { color: 0x2a0306, roughness: 0.38, metalness: 0.3 });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -31.42, 17); floor.castShadow = false; c.fixed(floor);
  if (!old) add(rboxAt(37.4, 0.3, 0.45, 0, -28.45, 26.3, 0.1, 2), S.trim);
  // payout mouth: a chrome-lipped slot in the riser behind the tray, with a chute that carries the balls over the tray's back wall
  add(rboxAt(MOUTH.w + 2.6, 2.5, 0.5, MOUTH.x, MOUTH.y, 7.42, 0.5, 4), old ? S.patina : S.trim); add(rboxAt(MOUTH.w + 1.8, 1.8, 0.3, MOUTH.x, MOUTH.y, 7.6, 0.4, 2), S.cavity, false, false);
  const chute = (w, h, x, y) => rboxAt(w, h, 3.0, 0, y, 0, 0.07, 2).rotateX(0.34).translate(MOUTH.x + x, -27.86, 9.0); add(join([chute(MOUTH.w + 1.6, 0.16, 0, 0), chute(0.16, 0.85, -(MOUTH.w / 2 + 0.75), 0.36), chute(0.16, 0.85, MOUTH.w / 2 + 0.75, 0.36), ...[-1.2, 0, 1.2].map(x => chute(0.12, 0.2, x, 0.1))]), old ? S.brass : S.trim);
  for (const sx of [-1, 1]) screw(c, MOUTH.x + sx * (MOUTH.w / 2 + 1.05), MOUTH.y + 0.9, 7.6, 0.16, sx);
  return { counter, buttons };
}

export function buildHandle(c) {
  const { S, P, old, cast, still, enamel, sty, dyn, group } = c, handle = new THREE.Group(); handle.position.set(20.0, -41.5, FZ + 0.5); const knob = new THREE.Group(); let halo = null, haloMat = null;
  // seat: a turned ring with a scale cut into it
  handle.add(still(cast(new THREE.Mesh(spun([[3.9, -1], [4.95, -1], [4.95, 0.5], [4.86, 0.72], [4.7, 0.8], [4.62, 0.74], [4.54, 0.8], [4.2, 0.86], [4.1, 0.98], [3.6, 1.05], [0, 1.05]], 72), old ? S.patina : S.trim))));
  const ticks = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.22 - i / 12 * 1.44), l = i % 3 ? 0.2 : 0.34; ticks.push(new THREE.BoxGeometry(l, 0.07, 0.05).translate(4.38, 0, 0.87).rotateZ(a)); } handle.add(still(cast(new THREE.Mesh(join(ticks), S.black), false))); handle.add(knob);
  if (old) {
    const R = 3.95, d = c.common('dial', R * 2, R * 2, 44, (g, k) => {
      const ink = inker(g, k), at = (a, r) => [R + Math.cos(a) * r, R - Math.sin(a) * r]; ink('#fff', 0.7); g.fillRect(0, 0, R * 2, R * 2); ink('#fff', 0.35); dot(g, R, R, 3.35); g.fill(); ink('#fff', 0.62); dot(g, R, R, 2.3); g.fill(); ink('#8f2a22', 0.75); g.lineWidth = 0.1; dot(g, R, R, 2.86); g.stroke();
      for (let i = 0; i < 3; i++) { const a = Math.PI + (i - 1) * 0.5, [x, y] = at(a, 2.86); ink('#8f2a22', 0.8); g.save(); g.translate(x, y); g.rotate(-a - Math.PI / 2); g.beginPath(); g.moveTo(0, -0.26); g.lineTo(0.26, 0.2); g.lineTo(-0.26, 0.2); g.closePath(); g.fill(); g.restore(); }
    }, { depth: 0.24, thick: 1.3, bevel: 0.34, soften: 2, alpha: discAt(R, R, R, 0.08), step: 0.12, grain: ['enamel', 0.7] }, { color: sty.enamel ?? 0xe9e4d2, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 }); d.position.z = 1.05; knob.add(d);
    knob.add(cast(new THREE.Mesh(spun([[0, 1.1], [0.5, 1.08], [0.62, 0.94], [1.18, 0.9], [1.34, 0.76], [1.4, 0.5], [1.6, 0.4], [1.66, 0]], 40).translate(0, 0, 2.6), S.patina)));
    const lever = cast(new THREE.Mesh(spun([[0, -4.3], [0.62, -4.3], [0.62, -3.6], [0.52, -3.5], [0.5, 2.7], [0.62, 2.8], [0.62, 3.05], [0.5, 3.15], [0.5, 3.4], [0.66, 3.5], [0.66, 4.0], [0, 4.0]], 22).rotateY(-Math.PI / 2), S.patina)); lever.position.set(-4.2, 0, 3.0); knob.add(lever);
    const grip = cast(new THREE.Mesh(new THREE.SphereGeometry(1.35, 32, 24), c.bakelite)); grip.rotation.y = Math.PI / 2; grip.position.set(-8.6, 0, 3.0); knob.add(grip);
  } else {
    // fluted chrome dial, frosted lens with moulded rings, three rubber-dotted finger grips
    const dial = cast(new THREE.Mesh(layOut(new THREE.ExtrudeGeometry(fluted(3.82, 36, 0.1), { depth: 1.35, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.22, bevelSegments: 4 })), S.trim)); dial.position.z = 1.55; knob.add(dial);
    const hc = new THREE.Color(sty.handle ?? 0x2a6cff); haloMat = new THREE.MeshBasicMaterial({ color: 0x1b4fd0 }); // lit lens: the pack's style.handle
    const lens = c.part('lens', 6.1, 6.1, 42, (g, k) => { const ink = inker(g, k); ink('#fff', 0); g.fillRect(0, 0, 6.1, 6.1); if (k === 'height') { for (let i = 0; i < 40; i++) { ink('', 0.75 * Math.sqrt(1 - (1 - i / 40) ** 2)); dot(g, 3.05, 3.05, 3.05 - i * 0.076); g.fill(); } for (let i = 0; i < 9; i++) { ink('', 0.92); g.lineWidth = 0.09; dot(g, 3.05, 3.05, 0.95 + i * 0.22); g.stroke(); } } }, { depth: 0.62, thick: 0.1, bevel: 0.08, soften: 2, alpha: discAt(3.05), step: 0.09 }, { color: hc, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, emissive: hc.clone().multiplyScalar(0.5), emissiveIntensity: 0.9 });
    lens.position.z = 3.1; knob.add(lens); dyn.handleLens = lens.material; dyn.handleCol = hc.clone().lerp(new THREE.Color(0xffffff), 0.15);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.12, 8, 56), haloMat); ring.position.z = 3.14; knob.add(ring);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5, gr = cast(new THREE.Mesh(c.rboxAt(1.5, 1.0, 1.5, 0, 0, 0, 0.35, 4), S.trim)), pad = cast(new THREE.Mesh(c.rboxAt(1.1, 0.72, 0.3, 0, 0, 0.72, 0.12, 2), S.knurled)); gr.add(pad); gr.position.set(Math.cos(a) * 4.0, Math.sin(a) * 4.0, 2.6); gr.rotation.z = a; knob.add(gr); }
    halo = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.MeshBasicMaterial({ map: c.T.spot, color: hc, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.z = -0.15; handle.add(halo);
  }
  const mark = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(5.02, 0), new THREE.Vector2(5.75, 0.36), new THREE.Vector2(5.75, -0.36)]), { depth: 0.08, bevelEnabled: false }), c.lampMat('#ff9a2a', 0.75)); mark.position.z = old ? -0.35 : -0.4; mark.visible = false; handle.add(mark); // points at the end of the last pull
  group.add(handle);
  const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 6, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false })); hitbox.position.copy(handle.position); hitbox.position.z += 1.5; hitbox.name = 'handle'; group.add(hitbox);
  return { handle, knob, halo, haloMat, hitbox, mark };
}
