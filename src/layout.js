// Declarative board layouts. A machine pack's `board` section (frame + elements + nails) is turned into the
// physics layout the simulator runs: segs, circs, windmills, sensors, plus `decor` for the renderer and `meta`
// (role, pay, links) for the rules. Board cm, origin = board centre, +y up. Pure JS: runs in Node and the browser.
import { restSpots } from './rest.js';
const D2R = Math.PI / 180;

export class B {
  constructor() { this.segs = []; this.circs = []; this.windmills = []; this.sensors = []; this.zones = []; this.decor = []; this.posts = []; this.meta = {}; this.movers = []; this.fields = []; }
  // a place where the laws of nature are others (see FIELD in physics.js)
  field(o) { this.fields.push(o); return o; }
  // a moving part (see Sim in physics.js): rails and discs in its own frame, turning about (x, y) or sliding
  mover(o) { this.movers.push(o); return o; }
  line(ax, ay, bx, by, o = {}) { this.segs.push({ ax, ay, bx, by, ...o }); }
  poly(pts, o = {}) { for (let i = 0; i < pts.length - 1; i++) this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o); }
  arc(cx, cy, R, a0, a1, o = {}, step = 4) {
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step)), pts = [];
    for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * D2R; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
    this.poly(pts, o);
  }
  pin(x, y, r = 0.12, e = 0.45) { this.circs.push({ x, y, r, e }); }
  // zone = keep-out for generated pins
  zone(f) { this.zones.push(f); }
  free(x, y) { return !this.zones.some(f => f(x, y)); }
  hex(x0, x1, y0, y1, dx, dy, keep) {
    let row = 0;
    for (let y = y0; y >= y1; y -= dy, row++) for (let x = x0 + (row % 2 ? dx / 2 : 0); x <= x1; x += dx) if (this.free(x, y) && (!keep || keep(x, y)) && !this.cramped(x, y) && !this.nearRun(x, y)) this.pin(x, y);
  }
  // A field nail must not leave a gap beside a wall that a ball (1.1 wide) can drop into but not through:
  // the ball cradles between nail and wall and stops. Nails touching a wall (gap under 0.3) are fine.
  cramped(x, y, r = 0.12) {
    for (const s of this.segs) {
      if (s.group) continue;
      const ex = s.bx - s.ax, ey = s.by - s.ay; let t = ((x - s.ax) * ex + (y - s.ay) * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const gap = Math.hypot(s.ax + ex * t - x, s.ay + ey * t - y) - r - (s.r ?? 0.1);
      if (gap > 0.3 && gap < 1.35) return true;
    }
    for (const c of this.circs) { if (c.r < 0.3) continue; const gap = Math.hypot(c.x - x, c.y - y) - r - c.r; if (gap > 0.3 && gap < 1.35) return true; } // same beside bumpers
    return false;
  }
  // field nails keep a ball's width clear of the hand-placed runs (arc, line, pins): a stray nail beside a run makes a cradle
  // and a wider lane beside rail nails (sweep, column): in an opening under about 1.7 two balls arch across it and jam the rest
  nearRun(x, y) { for (const c of this.circs) if (c.run || c.lane) { const d = c.lane ? 1.95 : 1.62; if (Math.abs(c.x - x) < d && Math.hypot(c.x - x, c.y - y) < d) return true; } return false; }
  sensor(s, meta) { this.sensors.push(s); if (meta) this.meta[s.id] = { ...this.meta[s.id], ...meta }; }
}
const rect = (cx, cy, hw, hh) => (x, y) => Math.abs(x - cx) < hw && Math.abs(y - cy) < hh;
const disc = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) < r;
const hash = (a, b) => { let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
const clean = o => { const r = {}; for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; };

// ---------------------------------------------------------------- frames
const FRAMES = {
  // modern cabinet: arched top, launch lane up the left wall, drain along the bottom
  arch(b, f, g) {
    const CY = 4, RW = 19.5, RR = 17.8;
    b.line(-RW, -24, -RW, CY, { e: 0.2 }); b.arc(0, CY, RW, 180, 0, { e: 0.2 }); b.line(RW, CY, RW, -24, { e: 0.3 }); // the wall is the rim of the window, all the way round
    b.line(-RR, -22.6, -RR, CY, { e: 0.15 }); b.arc(0, CY, RR, 180, 128, { e: 0.15 }); // lane opens at the upper left so shot strength spreads balls across the top
    b.line(-RW, -22.6, -RR, -22.6);
    // one-way flap at the lane exit: invisible to a ball on its way out, a wall once the ball has passed the
    // 'laneOut' gate just beyond it, so a shot that only just clears cannot drop back down the chute
    b.line(RR * Math.cos(128 * D2R), CY + RR * Math.sin(128 * D2R), RW * Math.cos(128 * D2R), CY + RW * Math.sin(128 * D2R), { group: 'laneFlap', need: 'laneOut', e: 0.2 });
    b.sensor({ id: 'laneOut', kind: 'gate', x: -9.3, y: 20.2, hw: 0.9, hh: 1.3 }, { role: 'lane' });
    b.line(-RR + 0.1, -19.8, -2.6, -23.2, { e: 0.25 }); b.line(RW, -19.8, 2.6, -23.2, { e: 0.25 });
    b.sensor({ id: 'return', kind: 'return', x: -18.65, y: -22.2, hw: 0.7, hh: 0.9 }, { role: 'return' });
    // keep-outs: lane/rim, bottom
    b.zone((x, y) => { const r = Math.hypot(x, y - CY), a = Math.atan2(y - CY, x) / D2R; const left = x < 0 || a > 100; return (y > CY ? r > (left ? 16.7 : 18.5) || (!left && y > 20) : (x < 0 ? -x > 17.0 : x > 18.5)) || y < -19; });
    // vmin just clears the lane; power adds speed at the lane exit linearly (v² = vmin² + (p·vtop)²), so the whole
    // handle travel is useful: p < ~0.65 drops across the left and centre, stronger shots ride the rail to the right
    const gk = Math.sqrt(g / 400), l = f.launch || {};
    return { outY: -23.8, frame: 'round', CY, launch: { x: -18.65, y: -21.4, dirx: 0, diry: 1, vfail: (l.vfail ?? 176) * gk, vmin: (l.vmin ?? 181) * gk, vtop: (l.vtop ?? 148) * gk , rate: l.rate, scatter: l.scatter } };
  },
  // antique cabinet: round playfield, launch rail around the left rim, drain at the bottom centre
  circle(b, f, g) {
    const CX = 0, CY = 2.5, RO = 19.3, RI = 17.7;
    b.arc(CX, CY, RO, -82.5, 262.5, { e: 0.2 }, 3);
    b.arc(CX, CY, RI, 258, 98, { e: 0.15 }, 3);
    const lp = (a, r) => [CX + r * Math.cos(a * D2R), CY + r * Math.sin(a * D2R)];
    const p1 = lp(259, RI + 0.05), p2 = lp(259, RO);
    b.line(p1[0], p1[1], p2[0], p2[1]);
    const sp = lp(254, 18.5);
    b.sensor({ id: 'return', kind: 'return', x: lp(257, 18.5)[0], y: lp(257, 18.5)[1], r: 0.9 }, { role: 'return' });
    b.zone((x, y) => Math.hypot(x - CX, y - CY) > (x > 0 && y > -8 ? 18.3 : 16.1) || y < -16.3);
    const gk = Math.sqrt(g / 400), l = f.launch || {};
    return { outY: -19.4, frame: 'circle', CY, launch: { x: sp[0], y: sp[1], dirx: Math.sin(254 * D2R), diry: -Math.cos(254 * D2R), vfail: (l.vfail ?? 160) * gk, vmin: (l.vmin ?? 180) * gk, vmax: (l.vmax ?? 330) * gk , rate: l.rate, scatter: l.scatter } };
  },
};

// ---------------------------------------------------------------- elements (prefabs a pack can place)
// A shut lid is crowned, not flat: the peak sheds a ball to one side, where a flat top held it.
export const CROWN = Math.tan(11 * D2R);
function crown(b, cx, y, hw, o) { b.poly([[cx - hw, y], [cx, y + hw * CROWN], [cx + hw, y]], o); }
// Pocket with open/close wings (tulip, denchu). Closed: lid blocks. Open: lid off, funnel wings on.
function wingPocket(b, e) {
  const { id, x: cx, y: cy } = e, hw = e.hw ?? 1.0, lidG = id + 'Lid', wingG = id + 'Wings';
  crown(b, cx, cy + 0.85, hw + 0.6, { group: lidG, e: 0.35 });
  b.line(cx - hw - 1.9, cy + 2.4, cx - hw + 0.1, cy + 0.2, { group: wingG, enabled: false });
  b.line(cx + hw + 1.9, cy + 2.4, cx + hw - 0.1, cy + 0.2, { group: wingG, enabled: false });
  b.line(cx - hw, cy + 0.2, cx - hw, cy - 0.9, {}); b.line(cx + hw, cy + 0.2, cx + hw, cy - 0.9, {});
  b.sensor({ id, kind: 'pocket', x: cx, y: cy - 0.1, hw: hw - 0.1, hh: 0.6, active: false }, clean({ role: e.role ?? 'tulip', pay: e.pay ?? 0, opens: e.opens, card: e.card, wing: true }));
  b.decor.push(clean({ type: 'wing', id, x: cx, y: cy, hw, lid: lidG, wings: wingG, style: e.style, label: e.label }));
  b.zone(rect(cx, cy + 1, hw + 2.6, 3.2));
}
// flip: it hangs upside down, open at the bottom, and catches what comes from below
// fit: it asks for a size. Above 0 its lid is a grating that lets only smaller balls drop in, below 0 a sprung one that gives way only to bigger ones (cm, radius)
function pocket(b, e) {
  if (e.fit) {
    const { id, x: cx, y: cy } = e, hw = e.hw ?? 1.0; crown(b, cx, cy + 0.9, hw + 0.2, { fit: e.fit, hidden: true, e: 0.35, mu: 0.1 }); for (const k of [-1, 1]) b.line(cx + k * (hw + 0.2), cy + 0.9, cx + k * (hw + 0.2), cy - 0.9);
    b.sensor({ id, kind: 'pocket', x: cx, y: cy - 0.2, hw: hw - 0.12, hh: 0.5 }, clean({ role: e.role ?? 'prize', pay: e.pay ?? 0, opens: e.opens, card: e.card, fit: e.fit })); b.decor.push(clean({ type: 'pocket', id, x: cx, y: cy, hw, role: e.role ?? 'prize', fit: e.fit, style: e.style })); b.zone(rect(cx, cy + 0.8, hw + 1.1, 2.1)); return;
  }
  const { id, x: cx, y: cy } = e, hw = e.hw ?? 1.0, funnel = e.funnel ?? 1.5, up = e.flip ? -1 : 1; if (e.flip) crown(b, cx, cy + 0.9, hw + 0.12, { e: 0.35 });
  b.line(cx - hw - funnel, cy + 1.5 * up, cx - hw, cy + 0.2 * up, { e: 0.35 });
  b.line(cx + hw + funnel, cy + 1.5 * up, cx + hw, cy + 0.2 * up, { e: 0.35 });
  b.line(cx - hw, cy + 0.2 * up, cx - hw, cy - 0.8 * up); b.line(cx + hw, cy + 0.2 * up, cx + hw, cy - 0.8 * up);
  b.sensor({ id, kind: 'pocket', x: cx, y: cy - 0.2 * up, hw: hw - 0.12, hh: 0.5 }, clean({ role: e.role ?? 'prize', pay: e.pay ?? 0, opens: e.opens, card: e.card, flaps: e.flaps, runner: e.runner, steps: e.steps }));
  b.decor.push(clean({ type: 'pocket', id, x: cx, y: cy, hw, role: e.role ?? 'prize', flip: e.flip, style: e.style }));
  b.zone(rect(cx, cy + 0.6 * up, hw + funnel + 0.9, 2.2));
  if (e.guides) { // V guide rails above a start pocket; they stop 1.7 short of the funnel lips (a 1.05 gap there trapped balls)
    const gx = hw + funnel + 1.7, top = cy + 6.4, gy = top - (9.4 - gx) * (4.3 / 5.6);
    b.line(cx - 9.4, top, cx - gx, gy, { e: 0.25 }); b.line(cx + 9.4, top, cx + gx, gy, { e: 0.25 });
    b.zone(rect(cx, cy + 4.2, 8.5, 3.3));
  }
}
// outline of a wheel with n notches, each deep enough to take one ball, plus the seat of a ball in each notch (notch 0 at the top)
export function notched(n, r) {
  const hw = 0.74, half = Math.asin(hw / r), floor = Math.max(hw / Math.tan(Math.PI / n) + 0.04, r - 1.25), segs = [], notches = [], P = (a, d, o) => [Math.cos(a) * d - Math.sin(a) * o, Math.sin(a) * d + Math.cos(a) * o];
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + i * 2 * Math.PI / n, rim = r * Math.cos(half), q = [P(a, rim, -hw), P(a, floor, -hw), P(a, floor, hw), P(a, rim, hw)];
    for (let k = 0; k < 3; k++) segs.push({ ax: q[k][0], ay: q[k][1], bx: q[k + 1][0], by: q[k + 1][1], r: 0.05, e: 0.1 });
    const a0 = a + half, a1 = a + 2 * Math.PI / n - half, m = Math.max(1, Math.ceil((a1 - a0) / 0.3)); // rim up to the next notch
    for (let k = 0; k < m; k++) { const u = a0 + (a1 - a0) * k / m, v = a0 + (a1 - a0) * (k + 1) / m; segs.push({ ax: Math.cos(u) * r, ay: Math.sin(u) * r, bx: Math.cos(v) * r, by: Math.sin(v) * r, r: 0.05, e: 0.1 }); }
    notches.push(P(a, floor + 0.6, 0));
  }
  return { segs, notches, floor, half };
}
const ELEMENTS = {
  pocket, tulip: wingPocket,
  attacker(b, e) {
    const { id = 'attacker', x: cx, y: cy } = e, hw = e.hw ?? 2.9, ramp = e.ramp ?? 2.2;
    crown(b, cx, cy + 0.9, hw + 0.2, { group: id + 'Lid', e: 0.3 });
    b.line(cx - hw - ramp, cy + 2.4, cx - hw, cy + 0.6, { group: id + 'Ramp', enabled: false });
    b.line(cx + hw + ramp, cy + 2.4, cx + hw, cy + 0.6, { group: id + 'Ramp', enabled: false });
    b.line(cx - hw - 0.2, cy + 0.9, cx - hw - 0.2, cy - 1.0); b.line(cx + hw + 0.2, cy + 0.9, cx + hw + 0.2, cy - 1.0);
    b.sensor({ id, kind: 'pocket', x: cx, y: cy - 0.1, hw: hw - 0.2, hh: 0.8, active: false }, { role: 'attacker' });
    b.decor.push(clean({ type: 'attacker', id, x: cx, y: cy, hw, ramp, style: e.style }));
    b.zone(rect(cx, cy + 1.2, hw + ramp + 1, 3));
  },
  windmill(b, e) { const len = e.len ?? 2.3, blades = e.blades ?? 3; b.windmills.push({ x: e.x, y: e.y, len, blades }); b.zone(disc(e.x, e.y, len + 1.6)); b.decor.push({ type: 'windmill', x: e.x, y: e.y, len, blades }); },
  // round bumper with a printed face that spins when struck
  spinner(b, e) { const r = e.r ?? 1.25; b.circs.push({ x: e.x, y: e.y, r, e: e.e ?? 0.8, deco: true, spin: true }); b.zone(disc(e.x, e.y, r + 1.15)); b.decor.push(clean({ type: 'disc', x: e.x, y: e.y, r, face: e.face, style: e.style })); },
  // LCD (or drum unit) with a ridged roof, a stage hole under it and a frame balls bounce off
  lcd(b, e) {
    // `scale` shrinks the screen; the numbers below are for a full-size one centred at y 8.6
    const ox = e.x ?? 0, cy = e.y ?? 8.6, q = e.scale ?? 1, w = 16.2 * q, h = 11.8 * q, top = cy + h / 2 + 0.5, r9 = v => Math.round(v * 1e9) / 1e9, X = v => r9(v + ox), Y = v => r9(v > 8.6 ? top + v - 15 : cy - h / 2 - 0.5 + v - 2.2), S = v => r9(w / 2 - 8.1 + v), cup = e.roofCup ?? 0, st = e.stage || {};
    for (const k of [-1, 1]) b.poly([[X(k * S(8.8)), Y(2.2)], [X(k * S(8.8)), Y(15)], [X(k * 2.5), Y(15.6)], [X(k * 1), Y(15.05)]], { r: 0.3 }); // the top falls toward the stage hole
    b.line(X(-S(8.8)), Y(2.2), X(S(8.8)), Y(2.2), { r: 0.3 });
    // roof: a ridge that sheds balls to both pin fields. The stage hole under it is fed by the WARP gate
    // (and, on machines with a roof cup, by balls that land dead centre).
    if (cup) { for (const sx of [-1, 1]) b.poly([[X(sx * S(9.6)), Y(15.5)], [X(sx * cup), Y(16.9)], [X(sx * 0.95), Y(15.2)]], { r: 0.2, e: 0.2 }); }
    else b.poly([[X(-S(9.6)), Y(15.5)], [X(0), Y(17.3)], [X(S(9.6)), Y(15.5)]], { r: 0.2, e: 0.25 });
    // rejected balls roll off the stage edges, outside the V guides
    b.sensor({ id: 'stage', kind: 'warp', x: X(0), y: Y(14.9), hw: 0.8, hh: 0.45, tx: X(0), ty: Y(1.0), tvy: -30, delay: st.delay ?? 0.7, pAccept: st.accept ?? 0.2, alt: { x: X(0), y: Y(1.0), side: [S(9.9), S(12.6)] } }, { role: 'stage' });
    b.zone(rect(X(0), r9(cy + 1.1), S(10.4), r9(h / 2 + 3.1)));
    b.decor.push({ type: 'lcd', x: X(0), y: cy, w: r9(w), h: r9(h) });
    // no nails within a ball's width of the roof: a ball used to wedge between the ridge and the nail just above it
    b.posts.push(() => { b.circs = b.circs.filter(c => !(c.y > Y(17.5) && c.y < Y(19.5) && Math.abs(c.x - ox) < (cup ? 4.6 : 2.8)) && !(c.y > Y(14.9) && c.y < Y(16.9) && Math.abs(c.x - ox) > S(9.4) && Math.abs(c.x - ox) < S(11.0))); });
  },
  // funnel that teleports a ball to (tx, ty): feeds the stage
  warp(b, e) {
    const { x, y } = e, id = e.id ?? 'warp';
    b.poly([[x - 1.45, y + 1.4], [x - 0.85, y - 0.7], [x + 0.85, y - 0.7], [x + 1.35, y + 1.4]], { e: 0.3 });
    b.sensor({ id, kind: 'warp', x, y, hw: 0.75, hh: 0.5, tx: e.tx ?? 0, ty: e.ty ?? 15.95, tvx: e.tvx, tvy: e.tvy ?? -20, delay: e.delay ?? 0.5, path: e.tube }, { role: 'warp' }); // tube: [[x, y, z]…] = the clear pipe the ball is seen running through
    b.decor.push(clean({ type: 'warp', x, y, tube: e.tube, style: e.style })); b.zone(rect(x - 0.05, y + 0.5, 2.4, 2));
  },
  // pass-through gate: the ball carries on, the rules hear about it
  gate(b, e) {
    const id = e.id ?? 'gate';
    b.sensor({ id, kind: 'gate', x: e.x, y: e.y, hw: e.hw ?? 1.0, hh: e.hh ?? 0.8 }, clean({ role: e.role ?? 'gate', opens: e.opens, pay: e.pay, card: e.card, always: e.always }));
    b.decor.push(clean({ type: 'gate', id, x: e.x, y: e.y, style: e.style })); b.zone(rect(e.x, e.y, 1.6, 1.4));
  },
  // mechanical three-digit window under a little roof
  digits(b, e) {
    const { x, y } = e;
    b.poly([[x - 2.9, y - 0.2], [x, y + 0.9], [x + 2.9, y - 0.2]], { e: 0.3 });
    b.decor.push(clean({ type: 'hat', x, y, style: e.style })); b.zone(rect(x, y - 0.2, 3, 2.4));
  },
  // free-form wall (chrome rail, hood, body of a centre piece)
  wall(b, e) {
    const o = clean({ e: e.e ?? 0.3, r: e.r, mu: e.mu, hidden: e.hidden || undefined });
    if (e.arc) { const a = e.arc; b.arc(a.cx, a.cy, a.r, a.a0, a.a1, o, a.step ?? 6); } else b.poly(e.pts, o);
    if (e.mirror) { if (e.arc) { const a = e.arc; b.arc(-a.cx, a.cy, a.r, 180 - a.a0, 180 - a.a1, o, a.step ?? 6); } else b.poly(e.pts.map(p => [-p[0], p[1]]), o); }
    if (e.keepOut) b.zone(e.keepOut.r ? disc(e.keepOut.x, e.keepOut.y, e.keepOut.r) : rect(e.keepOut.x, e.keepOut.y, e.keepOut.hw, e.keepOut.hh));
  },
  zone(b, e) { b.zone(e.r ? disc(e.x, e.y, e.r) : rect(e.x, e.y, e.hw, e.hh)); },
  // raised printed plastic ornament (art from the pack). `solid` gives it a round collider.
  plate(b, e) {
    b.decor.push(clean({ type: 'plate', art: e.art, x: e.x, y: e.y, w: e.w, h: e.h, z: e.z, rot: e.rot, glow: e.glow, lamp: e.lamp }));
    if (e.solid) { b.circs.push({ x: e.x, y: e.y, r: e.solid, e: 0.5, deco: true }); b.zone(disc(e.x, e.y, e.solid + 1.15)); }
    else if (e.clear) b.zone(rect(e.x, e.y, e.w / 2 + (e.clear === true ? 0.3 : e.clear), e.h / 2 + (e.clear === true ? 0.3 : e.clear)));
  },
  // "cruun": a chrome bowl. A ball that drops in the mouth circles, then falls through one of `holes` holes.
  // Hole 0 is the V hole (the rules hear `<id>V`); from any other the ball drops back into play below the bowl.
  bowl(b, e) {
    const { x, y } = e, id = e.id ?? 'bowl', r = e.r ?? 3.0, holes = e.holes ?? 3, mouth = e.mouth ?? 0.95;
    b.circs.push({ x, y, r, e: 0.45, deco: true, plain: true });
    b.sensor({ id, kind: 'bowl', x, y: y + r + 0.45, hw: mouth, hh: 0.5, holes, delay: e.delay ?? 2.6, tx: x, ty: y - r - 0.75, pV: e.pV }, { role: 'bowl' });
    b.meta[id + 'V'] = { role: 'bowlV', pay: e.payV ?? 0 }; b.meta[id + 'Miss'] = { role: 'bowlMiss', pay: e.payMiss ?? 0 };
    b.decor.push(clean({ type: 'bowl', id, x, y, r, holes, style: e.style })); b.zone(disc(x, y, r + 1.2)); b.zone(rect(x, y + r + 1, mouth + 1.3, 1.6));
  },
  // ------------------------------------------------------------ moving parts
  // "hanemono" centre piece: two wings that flap open and scoop balls in, over a turning wheel with notches. A ball that drops
  // into the gold notch is a V (the rules hear `<id>V`), any other notch loses it (`<id>Lose`). (x, y) = the wing hinge line.
  hane(b, e) {
    const { x, y } = e, id = e.id ?? 'hane', W = e.span ?? 5, len = e.len ?? 4, n = e.notches ?? 5, r = e.r ?? 2.3, cy = y - 2.6 - r, open = (e.open ?? 26) * D2R, shut = (e.shut ?? 91) * D2R;
    b.poly([[x - W - 0.7, y + len + 0.55], [x, y + len + 2.9], [x + W + 0.7, y + len + 0.55]], { r: 0.2, e: 0.25 }); // roof
    for (const k of [-1, 1]) {
      b.line(x + k * W, y - 0.15, x + k * 1.05, y - 2.0, { e: 0.15 }); b.line(x + k * 1.05, y - 2.0, x + k * 0.95, y - 2.55, { e: 0.15 }); // floor falls to the wheel
      b.poly([[x + k * W, y - 0.15], [x + k * (W - 0.5), y - 2.6], [x + k * (r + 1.0), cy - r * 0.45], [x, cy - r - 1.3]], { r: 0.15, e: 0.3 }); // outside of the housing
      b.mover({ id: id + (k < 0 ? 'L' : 'R'), drive: 'flap', x: x + k * (W + 0.1), y, open: k > 0 ? open : Math.PI - open, shut: k > 0 ? shut : Math.PI - shut, rate: e.rate ?? 14, segs: [{ ax: 0, ay: 0, bx: len, by: 0, r: 0.16, e: 0.1 }] });
      b.sensor({ id: id + 'In' + (k < 0 ? 'L' : 'R'), kind: 'gate', share: id + 'In', x: x + k * (W - 1.1), y: y + 1.2, hw: 0.8, hh: 2.6 }, { role: 'catch' });
    }
    const S = notched(n, r); b.mover({ id: id + 'Rotor', drive: 'spin', wheel: true, x, y: cy, speed: e.speed ?? 1.5, segs: S.segs });
    S.notches.forEach(([nx, ny], i) => b.sensor({ id: id + (i ? 'Lose' + i : 'V'), kind: 'pocket', m: id + 'Rotor', x: nx, y: ny, r: 0.42 }, { role: i ? 'lose' : 'vzone' }));
    b.decor.push(clean({ type: 'hane', id, x, y, span: W, len, notches: n, r, cy, style: e.style, wing: e.wing, art: e.art }));
    b.zone(rect(x, y + 2, W + 1.9, 7)); b.zone(rect(x, y + 2.5, W + len * Math.cos(open) + 1.6, 4.4)); b.zone(disc(x, cy, r + 2.6));
  },
  // turning wheel with notches under a hopper: which notch comes round next decides. `prizes[i]` = { role, pay } of notch i
  rotor(b, e) {
    const { x, y } = e, id = e.id ?? 'rotor', r = e.r ?? 2.3, P = e.prizes, S = notched(P.length, r), f = e.funnel ?? 1.6;
    b.mover({ id, drive: 'spin', wheel: true, x, y, speed: e.speed ?? 1.4, segs: S.segs });
    S.notches.forEach(([nx, ny], i) => b.sensor({ id: id + i, kind: 'pocket', m: id, x: nx, y: ny, r: 0.42 }, clean({ role: P[i].role ?? 'side', pay: P[i].pay ?? 0, opens: P[i].opens })));
    for (const k of [-1, 1]) { b.poly([[x + k * (1 + f), y + r + 2.2], [x + k * 1.0, y + r + 0.75], [x + k * 0.95, y + r + 0.12]], { e: 0.2 }); b.poly([[x + k * 1.0, y + r + 0.75], [x + k * (r + 0.75), y + r * 0.35], [x + k * (r + 0.55), y - r * 0.6], [x, y - r - 1.0]], { r: 0.15, e: 0.3 }); }
    b.decor.push(clean({ type: 'rotor', id, x, y, r, notches: P.length, prizes: P.map(p => p.role ?? 'side'), style: e.style, art: e.art })); b.zone(disc(x, y, r + 2.1)); b.zone(rect(x, y + r + 1.6, 1 + f + 1.2, 1.9));
  },
  // water wheel: scoops balls out of a trough at its foot, carries them up and tips them out near the top.
  // dir 1 = up the right side and out to the right, -1 = mirrored
  lift(b, e) {
    const { x, y } = e, id = e.id ?? 'lift', r = e.r ?? 4.2, n = e.paddles ?? 8, k = e.dir ?? 1, hub = e.hub ?? r * 0.6, sw = (e.sweep ?? 70) * D2R, segs = [];
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, A = a + k * sw; // vanes trail behind their inner end, so at the top a ball rolls outward
      segs.push({ ax: Math.cos(A) * hub, ay: Math.sin(A) * hub, bx: Math.cos(a) * (r - 0.12), by: Math.sin(a) * (r - 0.12), r: 0.1, e: 0.05, mu: 0.3 }); }
    b.mover({ id, drive: 'spin', x, y, speed: k * (e.speed ?? 0.9), segs, circs: [{ x: 0, y: 0, r: hub, e: 0.1 }], carry: true });
    const G = r + 0.28, top = e.exit ?? 16, P = (a, R = G) => [x + k * Math.cos(a * D2R) * R, y + Math.sin(a * D2R) * R], arc = (a0, a1) => { const o = []; for (let i = 0; i <= 26; i++) o.push(P(a0 + (a1 - a0) * i / 26)); return o; };
    b.poly(arc(-128, top), { e: 0.05, mu: 0.12 }); // curb that holds the balls on the wheel
    const lip = P(-128), m = e.mouth ?? 3.2; b.poly([lip, [lip[0] - k * 0.5, lip[1] + 1.6], [lip[0] - k * m, lip[1] + 1.6 + m * 0.62]], { e: 0.15 }); // the trough balls fall into
    b.sensor({ id: id + 'Up', kind: 'gate', ...(([gx, gy]) => ({ x: gx, y: gy }))(P(top - 14, r - 0.4)), hw: 1.1, hh: 1.1 }, { role: 'lift' });
    b.decor.push(clean({ type: 'lift', id, x, y, r, paddles: n, dir: k, hub, sweep: sw, style: e.style })); b.zone(disc(x, y, G + 1.4)); b.zone(rect(lip[0] - k * m / 2, lip[1] + 2.4, m / 2 + 1.0, 2.6));
  },
  // "shishi-odoshi": a bamboo trough on a pivot. Balls queue in it from the shut end; once enough sit past the pivot it tips
  // and pours them all out of the open end, then swings back with a clonk. `count` = how many it takes. dir 1 = opens right
  tipper(b, e) {
    const { x, y } = e, id = e.id ?? 'tipper', k = e.dir ?? 1, c = Math.max(3, e.count ?? 5), a = 0.4 * c - 0.6, up = (e.rest ?? 17) * D2R, dn = (e.tip ?? 40) * D2R, L = 1.1 * c - 0.55 - a + 0.95;
    // Lever arm of ball i as it lies in the queue, and of a ball just landing in the mouth. The trough's own weight must hold
    // every shorter queue plus one ball landing, and give way to the full one: halfway between those two.
    const arm = u => u * Math.cos(up) - 0.65 * Math.sin(up), at = i => arm(0.55 + 1.1 * i - a), sum = m => { let s = 0; for (let i = 0; i < m; i++) s += at(i); return s; };
    let most = 0; for (let m = 0; m < c - 1; m++) most = Math.max(most, sum(m) + at(c - 1)); const hold = b.g * (sum(c) + most) / 2;
    const Q = (u, v) => ({ x: k * u, y: v }), seg = (p, q, o = {}) => ({ ax: p.x, ay: p.y, bx: q.x, by: q.y, r: 0.1, e: 0.05, mu: 0.1, ...o });
    b.mover({ id, drive: 'free', carry: true, sound: 'wood', x, y, I: e.I ?? 340, torque: k * hold, damp: 0.9, bounce: 0.3, a: k * up, lo: k > 0 ? -dn : -up, hi: k > 0 ? up : dn, count: c, segs: [seg(Q(-a, 0), Q(L, 0)), seg(Q(-a, 0), Q(-a, 1.45)), seg(Q(-a, 1.45), Q(L - 1.9, 1.45))] });
    b.sensor({ id: id + 'In', kind: 'gate', m: id, x: k * (L - 0.95), y: 0.7, hw: 0.95, hh: 0.8 }, { role: 'tipIn' });
    b.decor.push(clean({ type: 'tipper', id, x, y, a, len: L, dir: k, count: c, style: e.style })); b.zone(rect(x + k * (L - a) / 2, y + 0.4, (L + a) / 2 + 1.3, 3.2));
  },
  // beam on a pivot: balls landing on it tip it and roll off the low end
  seesaw(b, e) {
    const { x, y } = e, id = e.id ?? 'seesaw', L = e.len ?? 3, t = (e.tilt ?? 17) * D2R;
    b.mover({ id, drive: 'free', x, y, I: e.I ?? 45, torque: 0, damp: 1.4, bounce: 0.2, a: t, lo: -t, hi: t, sound: 'wood', segs: [{ ax: -L, ay: 0.25, bx: 0, by: 0, r: 0.14, e: 0.25 }, { ax: 0, ay: 0, bx: L, by: 0.25, r: 0.14, e: 0.25 }] });
    b.decor.push(clean({ type: 'seesaw', id, x, y, len: L, style: e.style })); b.zone(rect(x, y + 0.3, L + 1.5, 2.6));
  },
  // cannon: a ball that drops in the breech is shot out of the barrel, which swings slowly between two angles
  cannon(b, e) {
    const { x, y } = e, id = e.id ?? 'cannon', mid = (e.aim ?? 62) * D2R, amp = (e.swing ?? 9) * D2R, sp = e.speed ?? 175, mz = e.muzzle ?? 3.1, s = Math.sign(Math.cos(mid)) || 1, cx = x - s * (e.back ?? 1.65), cy = y + (e.rise ?? 1.0);
    b.poly([[cx - 1.75, cy + 1.6], [cx - 0.85, cy - 0.6], [cx + 0.85, cy - 0.6], [cx + 1.75, cy + 1.6]], { e: 0.2 });
    b.circs.push({ x, y, r: 1.15, e: 0.3, deco: true, plain: true });
    b.mover({ id: id + 'Barrel', drive: 'swing', x, y, mid, amp, period: e.period ?? 3.4, segs: [] });
    b.sensor({ id, kind: 'warp', x: cx, y: cy, hw: 0.75, hh: 0.5, tx: x, ty: y, delay: e.delay ?? 1.0, path: [[cx, cy, 0.62], [cx, cy - 0.5, 0.5], [x, y, 0.1]], fire: { id, barrel: id + 'Barrel', speed: sp, muzzle: mz, scatter: e.scatter ?? 0.03 } }, { role: 'cannon' });
    b.decor.push(clean({ type: 'cannon', id, x, y, cx, cy, muzzle: mz, style: e.style })); b.zone(rect(cx, cy + 0.6, 2.6, 2.2)); b.zone(disc(x, y, 2.6));
    // nothing stands in the line of fire: keep nails clear of every path the ball can take in the first `clear` seconds
    const pts = []; for (let i = 0; i <= 6; i++) { const a = mid - amp + amp * i / 3; for (let t = 0; t <= (e.clear ?? 0.45); t += 0.012) pts.push([x + Math.cos(a) * (mz + sp * t), y + Math.sin(a) * (mz + sp * t) - b.g * t * t / 2]); }
    b.zone((u, v) => pts.some(p => Math.abs(p[0] - u) < 1.25 && Math.abs(p[1] - v) < 1.25));
  },
  // catcher on a swinging rod. (x, y) = the pivot
  trapeze(b, e) {
    const { x, y } = e, id = e.id ?? 'trapeze', L = e.len ?? 5, amp = (e.swing ?? 34) * D2R, hw = e.hw ?? 0.95;
    b.mover({ id: id + 'Arm', drive: 'swing', x, y, mid: (e.lean ?? 0) * D2R, amp, period: e.period ?? 2.6, phase: e.phase ?? 0, segs: [{ ax: -hw - 0.45, ay: -L + 1.0, bx: -hw, by: -L, r: 0.1, e: 0.2 }, { ax: -hw, ay: -L, bx: hw, by: -L, r: 0.1, e: 0.1 }, { ax: hw, ay: -L, bx: hw + 0.45, by: -L + 1.0, r: 0.1, e: 0.2 }] });
    b.sensor({ id, kind: 'pocket', m: id + 'Arm', x: 0, y: -L + 0.7, hw: hw - 0.05, hh: 0.4 }, clean({ role: e.role ?? 'jackpot', pay: e.pay ?? 0, opens: e.opens }));
    b.decor.push(clean({ type: 'trapeze', id, x, y, len: L, hw, style: e.style, art: e.art }));
    b.zone((u, v) => { const d = Math.hypot(u - x, v - y), a = Math.atan2(u - x, y - v); return d < L + 1.9 && Math.abs(a) < amp + 0.42; });
  },
  // a pocket that rides back and forth on a rail
  shuttle(b, e) {
    const { x, y } = e, id = e.id ?? 'cart', hw = e.hw ?? 1.0, f = e.funnel ?? 0.7, run = e.run ?? 5;
    b.mover({ id: id + 'Cart', drive: 'slide', x, y, dx: run, dy: 0, period: e.period ?? 5, phase: e.phase ?? 0, segs: [{ ax: -hw - f, ay: 1.3, bx: -hw, by: 0.2, r: 0.1, e: 0.25 }, { ax: hw + f, ay: 1.3, bx: hw, by: 0.2, r: 0.1, e: 0.25 }, { ax: -hw, ay: 0.2, bx: -hw, by: -0.8, r: 0.1, e: 0.2 }, { ax: hw, ay: 0.2, bx: hw, by: -0.8, r: 0.1, e: 0.2 }] });
    b.sensor({ id, kind: 'pocket', m: id + 'Cart', x: 0, y: -0.2, hw: hw - 0.08, hh: 0.5 }, clean({ role: e.role ?? 'start', pay: e.pay ?? 0, opens: e.opens, card: e.card }));
    b.decor.push(clean({ type: 'shuttle', id, x, y, hw, funnel: f, run, style: e.style, art: e.art })); b.zone(rect(x, y + 0.4, run + hw + f + 1.0, 2.1));
  },
  // spring bumper: throws a ball off at no less than `kick`. With role "charge" every strike counts for the charge meter
  popper(b, e) { const r = e.r ?? 1.35, id = e.id ?? `pop${b.circs.length}`; b.circs.push({ id, x: e.x, y: e.y, r, e: 0.6, kick: e.kick ?? 130, deco: true, plain: true, tell: e.role ? true : undefined }); if (e.role) b.meta[id] = { role: e.role }; b.zone(disc(e.x, e.y, r + 1.2)); b.decor.push(clean({ type: 'popper', id, x: e.x, y: e.y, r, art: e.art, style: e.style, role: e.role })); },
  // little brass bell: rings and swings when struck
  bell(b, e) { const r = e.r ?? 0.8, id = e.id ?? `bell${b.circs.length}`; b.circs.push({ id, x: e.x, y: e.y, r, e: 0.4, bell: true, spin: false, w: 0, a: 0, deco: true, plain: true }); b.zone(disc(e.x, e.y, r + 1.2)); b.decor.push(clean({ type: 'bell', id, x: e.x, y: e.y, r, style: e.style })); },
  // table holes in a grid ("smart ball"): a slow ball drops in and stays until the card is cleared
  holes(b, e) {
    const id = e.id ?? 'hole', { cols = 4, rows = 4, dx = 4, dy = 4, x, y } = e, r = e.r ?? 0.78, cells = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const hx = x + (i - (cols - 1) / 2) * dx, hy = y - (j - (rows - 1) / 2) * dy, hid = `${id}${j}_${i}`;
      b.sensor({ id: hid, kind: 'hole', x: hx, y: hy, r, v: e.v ?? 46, pull: e.pull ?? 700, drag: e.drag ?? 2.5 }, { role: 'cell', row: j, col: i, pay: e.pay ?? 0 }); b.zone(disc(hx, hy, r + 0.55)); cells.push({ id: hid, x: hx, y: hy });
    }
    b.decor.push(clean({ type: 'holes', id, r, cols, rows, cells, style: e.style }));
  },
  // railway points: an arm that sends each ball to the other side of the last one. `first` = where the next ball goes
  switch(b, e) {
    const { x, y } = e, id = e.id ?? `sw${b.movers.length}`, W = 1.62, t = 38 * D2R, L = 2.12, f = e.funnel ?? 0, top = 2.35;
    b.mover({ id, drive: 'flap', x, y, open: Math.PI / 2 - t, shut: Math.PI / 2 + t, on: (e.first ?? 'L') === 'L', rate: 16, segs: [{ ax: 0, ay: 0, bx: L, by: 0, r: 0.11, e: 0.12 }] }); // leaning right (open) sends the ball left
    for (const k of [-1, 1]) { b.line(x + k * W, y + top, x + k * W, y - 0.75, { e: 0.15 }); if (f) b.line(x + k * (W + f), y + top + f * 0.8, x + k * W, y + top, { e: 0.2 }); b.sensor({ id: id + (k < 0 ? 'L' : 'R'), kind: 'gate', flip: id, x: x + k * 0.82, y: y - 0.45, hw: 0.75, hh: 0.35 }, clean({ role: 'points', side: k < 0 ? 'L' : 'R', of: id })); }
    b.line(x, y, x, y - 0.95, { e: 0.15 });
    b.decor.push(clean({ type: 'switch', id, x, y, w: W, top, arm: L, style: e.style })); b.zone(rect(x, y + 0.9, W + 1.25, 2.6)); if (f) b.zone(rect(x, y + top + f * 0.5, W + f + 0.8, f * 0.5 + 1));
  },
  // curved shelf with a notch in the middle: balls roll to and fro and drop through once they are slow enough
  stage(b, e) {
    const { x, y } = e, w = e.w ?? 6, d = e.depth ?? 1.3, gap = e.gap ?? 0.85, N = 7;
    for (const k of [-1, 1]) { const pts = []; for (let i = 0; i <= N; i++) { const u = gap + (w - gap) * i / N; pts.push([x + k * u, y + d * Math.pow((u - gap) / (w - gap), 1.6) + (i ? 0.16 * u / w : 0)]); } b.poly(pts, { r: 0.12, e: 0.12, mu: 0.06 }); }
    b.decor.push(clean({ type: 'stage', x, y, w, depth: d, gap, style: e.style })); b.zone(rect(x, y + d / 2 + 0.6, w + 0.9, d / 2 + 1.5));
  },
  // magnet: grabs a passing ball, holds it a moment and lets it drop
  magnet(b, e) {
    const { x, y } = e, id = e.id ?? `mag${b.sensors.length}`;
    b.circs.push({ x, y: y + 1.5, r: 0.95, e: 0.4, deco: true, plain: true });
    b.sensor({ id, kind: 'warp', x, y, r: e.r ?? 0.6, reach: e.reach ?? 3, pull: e.pull ?? 9000, drag: e.drag ?? 30, tx: x + (e.dx ?? 0), ty: y - 0.75, tvx: e.vx ?? 0, tvy: -8, delay: e.hold ?? 1.6, path: [[x, y, 0.62], [x, y, 0.62]] }, { role: 'magnet' });
    b.decor.push(clean({ type: 'magnet', id, x, y: y + 1.5, style: e.style })); b.zone(disc(x, y + 0.7, 2.2));
  },
  // race track: a panel with one lane per runner; the rules move them (rules.kind = "derby")
  track(b, e) {
    const { x, y } = e, w = e.w ?? 16, n = e.runners.length, lane = e.lane ?? 1.7, h = n * lane + 0.6, X = w / 2 + 0.6, Y = h / 2 + 0.5;
    b.poly([[x - X, y - Y], [x - X, y + Y]], { r: 0.25 }); b.poly([[x + X, y - Y], [x + X, y + Y]], { r: 0.25 }); b.line(x - X, y - Y, x + X, y - Y, { r: 0.25 }); b.poly([[x - X, y + Y], [x, y + Y + X * 0.24], [x + X, y + Y]], { r: 0.2, e: 0.25 });
    b.decor.push(clean({ type: 'track', x, y, w, h, lane, runners: e.runners, art: e.art, style: e.style })); b.zone(rect(x, y + 0.6, X + 1.3, Y + 2.2));
  },
  // clock face whose hand is the lottery display (rules.kind = "clock"); a solid round body
  clock(b, e) {
    const r = e.r ?? 2.3;
    b.circs.push({ x: e.x, y: e.y, r, e: 0.5, deco: true, plain: true }); b.zone(disc(e.x, e.y, r + 1.15));
    b.decor.push(clean({ type: 'clock', x: e.x, y: e.y, r, art: e.art, hand: e.hand }));
  },
  // column (or row) of lamps with printed faces, lit by the rules (card collections, progress)
  lamps(b, e) { b.decor.push(clean({ type: 'lamps', x: e.x, y: e.y, dx: e.dx ?? 0, dy: e.dy ?? -2, w: e.w ?? 1.7, h: e.h ?? 1.7, items: e.items, frame: e.frame })); if (e.keepOut !== false) e.items.forEach((_, i) => b.zone(rect(e.x + (e.dx ?? 0) * i, e.y + (e.dy ?? -2) * i, (e.w ?? 1.7) / 2 + 0.6, (e.h ?? 1.7) / 2 + 0.6))); },
  // ---- what no pachinko hall has: places with laws of their own
  // antigravity: a stream w wide from y0 up to y1 carries balls along at v cm/s (below 0: down) and lets go of them at its end
  stream(b, e) {
    const w = e.w ?? 2.6, y0 = e.y - (e.h ?? 12) / 2, y1 = e.y + (e.h ?? 12) / 2, v = e.v ?? 80, id = e.id ?? `stream${b.fields.length}`;
    b.field({ id, kind: 'lift', x: e.x, y: e.y, hw: w / 2, hh: (y1 - y0) / 2, vy: v, grip: e.grip ?? 7, centre: e.centre ?? 5, spill: e.spill ?? 2.2 });
    b.decor.push(clean({ type: 'stream', id, x: e.x, y: e.y, w, h: y1 - y0, v, color: e.color, style: e.style })); if (e.keepOut !== false) b.zone(rect(e.x, e.y, w / 2 + 0.75, (y1 - y0) / 2 + 0.3));
  },
  // a black hole: r is how far its pull reaches, core the size of the hole. Balls circle it, sink in and are gone
  well(b, e) {
    const r = e.r ?? 5, core = e.core ?? 0.95, id = e.id ?? 'well', { x, y } = e;
    b.field({ id, kind: 'well', x, y, r, v: e.v ?? 40, spin: e.spin ?? -1, drift: e.drift ?? 0.7, grip: e.grip ?? 80, last: core + 0.5 });
    b.sensor({ id: id + 'Core', kind: 'pocket', x, y, r: core }, clean({ role: 'core', of: id, pay: e.pay ?? 0 }));
    b.decor.push(clean({ type: 'well', id, x, y, r, core, need: e.need, spin: e.spin ?? -1, color: e.color, style: e.style })); if (e.keepOut !== false) b.zone(disc(x, y, r + 0.4));
  },
  // slow time inside a bubble (k 0.2: five times slower)
  chrono(b, e) { const r = e.r ?? 4, id = e.id ?? `chrono${b.fields.length}`; b.field({ id, kind: 'slow', x: e.x, y: e.y, r, k: e.k ?? 0.22 }); b.decor.push(clean({ type: 'chrono', id, x: e.x, y: e.y, r, color: e.color, style: e.style })); },
  // flames: a ball in them gets hot (rate 1: red-hot after a second), and the hot air slows its fall (up: cm/s²)
  burner(b, e) { const w = e.w ?? 3, h = e.h ?? 3, id = e.id ?? `burner${b.fields.length}`; b.field({ id, kind: 'heat', x: e.x, y: e.y + h / 2, hw: w / 2, hh: h / 2, rate: e.rate ?? 2, up: e.up ?? 0 }); b.decor.push(clean({ type: 'burner', id, x: e.x, y: e.y, w, h, style: e.style })); },
  // a ring that turns the balls passing it into something else (to: one of board.matter), or makes them a size bigger or smaller (by: 1, -1; board.sizes).
  // It lies flat, for balls that fall, or stands (upright) for balls that fly by. from: only these · off: the rules switch it on · split: one ball in, so many out
  changer(b, e) {
    const r = e.r ?? 1.5, id = e.id ?? `change${b.sensors.length}`, [hw, hh] = e.upright ? [0.35, r - 0.3] : [r - 0.3, 0.35]; b.sensor({ id, kind: 'change', x: e.x, y: e.y, hw: e.hw ?? hw, hh: e.hh ?? hh, to: e.to, by: e.by, from: e.from, split: e.split, ...(e.off ? { active: false } : {}) }, clean({ role: e.role ?? 'change', to: e.to, by: e.by, pay: e.pay ?? 0, card: e.card }));
    if (!e.hidden) { b.decor.push(clean({ type: 'changer', id, x: e.x, y: e.y, r, to: e.to, by: e.by, upright: e.upright, off: e.off, color: e.color, label: e.label, style: e.style })); if (e.keepOut !== false) b.zone(disc(e.x, e.y, r + 0.9)); }
  },
  // two doors in space: what enters one leaves the other at once, as fast as before. face: which way it opens (degrees, 90 is up) · exit: nothing goes in here, balls only come out
  portal(b, e) {
    const r = e.r ?? 1.5, a = (e.face ?? 90) * D2R; b.sensor({ id: e.id, kind: 'portal', x: e.x, y: e.y, r: r * 0.62, to: e.to, a, ...(e.exit ? { active: false } : {}) }, clean({ role: 'portal', pay: e.pay ?? 0 }));
    b.decor.push(clean({ type: 'portal', id: e.id, x: e.x, y: e.y, r, face: e.face ?? 90, to: e.to, exit: e.exit, color: e.color, style: e.style })); b.zone(disc(e.x, e.y, r + 1.1));
  },
  // a beam of light across the board: rings when a ball breaks it
  string(b, e) {
    b.sensor({ id: e.id, kind: 'string', x: (e.x0 + e.x1) / 2, y: (e.y0 + e.y1) / 2, ax: e.x0, ay: e.y0, bx: e.x1, by: e.y1 }, clean({ role: 'string', n: e.n, pay: e.pay ?? 0 }));
    b.decor.push(clean({ type: 'string', id: e.id, n: e.n, x: e.x0, y: e.y0, x1: e.x1, y1: e.y1, color: e.color, style: e.style }));
    const dx = e.x1 - e.x0, dy = e.y1 - e.y0, l2 = dx * dx + dy * dy; b.zone((x, y) => { const u = Math.min(1, Math.max(0, ((x - e.x0) * dx + (y - e.y0) * dy) / l2)); return Math.hypot(x - e.x0 - u * dx, y - e.y0 - u * dy) < 0.36; }); // no nail stands in the light
  },
  // a hammer over the anvil pocket `of`: falls when a red-hot ball lands there (side: where it hangs, 1 right)
  hammer(b, e) { b.decor.push(clean({ type: 'hammer', x: e.x, y: e.y, side: e.side ?? 1, len: e.len ?? 4, of: e.of, style: e.style })); },
  // a row of lamps that shows how far the tune has come: from (x0, y0) to (x1, y1)
  score(b, e) { b.decor.push(clean({ type: 'score', x: e.x0, y: e.y0, x1: e.x1, y1: e.y1, lines: e.lines ?? 4, notes: e.notes ?? 8, style: e.style })); },
  // a grating: balls with a radius under `fit` drop through it, the others roll on
  grate(b, e) { b.line(e.x0, e.y0, e.x1, e.y1, { fit: e.fit, hidden: true, e: e.e ?? 0.12, mu: e.mu ?? 0.08 }); b.decor.push(clean({ type: 'grate', x: e.x0, y: e.y0, x1: e.x1, y1: e.y1, fit: e.fit, style: e.style })); },
  // a plain catcher: what comes into the box is caught (its walls are walls of the board)
  sensor(b, e) { b.sensor({ id: e.id, kind: 'pocket', x: e.x, y: e.y, hw: e.hw, hh: e.hh }, clean({ role: e.role ?? 'prize', pay: e.pay ?? 0, card: e.card })); },
  // a bin with a glass front in which balls of one size (n: 0 the smallest) pile up, `of` of them; (x, y) is the middle of its floor
  gauge(b, e) { b.decor.push(clean({ type: 'gauge', n: e.n, of: e.of, x: e.x, y: e.y, w: e.w ?? 3, h: e.h ?? 3, color: e.color, label: e.label, style: e.style })); },
  // a slab of ice in the way: hot balls melt it (hp: how many red-hot ones it takes)
  ice(b, e) {
    const w = e.w ?? 4, h = e.h ?? 1.6, id = e.id ?? 'ice', { x, y } = e, roof = e.roof ?? 0.3, top = h / 2 + w / 2 * roof, o = { group: id, e: 0.2, mu: 0.02, r: 0.08 }; b.poly([[x - w / 2, y - h / 2], [x - w / 2, y + h / 2], [x, y + top], [x + w / 2, y + h / 2], [x + w / 2, y - h / 2], [x - w / 2, y - h / 2]], o);
    b.sensor({ id, kind: 'warm', x, y: y + w / 4 * roof, hw: w / 2 + 0.75, hh: h / 2 + 0.75 + w / 4 * roof, roof, top: top + 0.75 - w / 4 * roof }, { role: 'ice', hp: e.hp ?? 4 }); b.decor.push(clean({ type: 'ice', id, x, y, w, h, roof, hp: e.hp ?? 4, style: e.style })); if (e.keepOut !== false) b.zone(rect(x, y + (top - h / 2) / 2 + 0.6, w / 2 + 0.8, h / 2 + (top - h / 2) / 2 + 0.95));
  },
  // ---- machines that no hall has, second series
  // A round dais with a pipe on its rim (rules.kind "collide"). A ball that drops into one of its two mouths rides round it, the left one against the clock
  // and the right one with it, faster with every lap. Two that meet head-on are gone in a spray of small pieces (to: what they are made of, from board.matter);
  // one that meets nobody for `hold` seconds is let out at the foot
  ring(b, e) {
    const { x, y } = e, id = e.id ?? 'ring', r = e.r ?? 6, wall = r + 0.85, hw = e.hw ?? 0.72, f = e.funnel ?? 0.7, drop = e.drop ?? 0.6, gap = e.gap ?? 0.1, inA = []; // gap: how far the mouths stand off the wall. What rolls off the ring falls between
    b.circs.push({ x, y, r: wall, e: e.e ?? 0.3, mu: 0.05, deco: true, plain: true }); b.poly([[x - 0.9, y + wall - 0.07], [x, y + wall + 0.55], [x + 0.9, y + wall - 0.07]], { e: 0.3 }); // a ridge on its crown: nothing balances on top of it
    for (const k of [-1, 1]) {
      const mx = x + k * (wall + hw + gap), my = y + drop, mid = id + (k < 0 ? 'L' : 'R'); inA.push(Math.atan2(my - y, mx - x));
      b.poly([[mx + k * (hw + f), my + 1.3], [mx + k * hw, my + 0.2], [mx + k * hw, my - 0.9]], { e: 0.3 }); b.line(mx - k * hw, my + 0.2, mx - k * hw, my - 0.9, { e: 0.3 });
      b.line(mx + k * (hw + (e.wide ?? 2.6)), my + 3.1, mx + k * hw, my + 0.2, { group: id + 'Wings', enabled: false }); // in a jackpot the mouths open wide
      b.sensor({ id: mid, kind: 'pocket', x: mx, y: my - 0.3, hw: hw - 0.1, hh: 0.5 }, clean({ role: 'inject', of: id, dir: -k, pay: e.pay ?? 0 })); b.zone(rect(mx + k * 0.6, my + 0.9, hw + f + 1.5, 2.4));
    }
    b.field({ id, kind: 'ring', x, y, r, wall, inA, v0: e.v0 ?? 34, v1: e.v1 ?? 150, gain: e.gain ?? 26, grip: e.grip ?? 14, hold: e.hold ?? 6, out: e.out ?? 42, ox: 0, oy: -1, spray: e.spray ?? 5, sprayBig: e.sprayBig ?? e.spray ?? 5, curl: e.curl ?? 5, to: e.to ?? [], auto: false, autoT: e.autoT ?? 1.1 });
    b.meta[id + 'Out'] = { role: 'ringOut', of: id }; b.decor.push(clean({ type: 'ring', id, x, y, r, wall, hw, drop, gap, lamps: e.lamps, style: e.style })); b.zone(disc(x, y, wall + 1.25));
  },
  // a planet: it pulls at what flies by (pull: how hard, reach: how far) and balls bounce off its ground. A ball swings round it and leaves another way than it came
  planet(b, e) {
    const { x, y } = e, r = e.r ?? 1.6, reach = e.reach ?? r + 5, id = e.id ?? `planet${b.fields.length}`;
    b.circs.push({ x, y, r, e: e.e ?? 0.6, mu: 0.05, deco: true, plain: true }); b.field({ id, kind: 'mass', x, y, r: reach, gm: (e.pull ?? 7) * 1000, k: 1, core: r + 0.55 });
    b.decor.push(clean({ type: 'planet', id, x, y, r, reach, color: e.color, rings: e.rings, look: e.look, style: e.style })); b.zone(disc(x, y, e.clear ?? r + 1.3));
  },
  // a pull without a body, switched on by the rules while the jackpot door stands open: it draws what falls past towards its middle
  lens(b, e) { const id = e.id ?? 'lens', r = e.r ?? 7; b.field({ id, kind: 'mass', x: e.x, y: e.y, r, gm: (e.pull ?? 9) * 1000, k: 1, core: e.core ?? 2, on: false, lens: true }); b.decor.push(clean({ type: 'lens', id, x: e.x, y: e.y, r, color: e.color, style: e.style })); },
  // a ship that goes round (x, y) at `orbit` cm, once in `period` seconds (below 0: the other way), hold upward: what drops into the hold is caught
  ship(b, e) {
    const { x, y } = e, id = e.id ?? 'ship', hw = e.hw ?? 0.8, f = e.funnel ?? 0.55, R = e.orbit ?? 4.4;
    b.mover({ id: id + 'Hull', drive: 'orbit', x, y, R, period: e.period ?? 6, phase: (e.phase ?? 0) * D2R, segs: [{ ax: -hw - f, ay: 1.2, bx: -hw, by: 0.2, r: 0.1, e: 0.25 }, { ax: hw + f, ay: 1.2, bx: hw, by: 0.2, r: 0.1, e: 0.25 }, { ax: -hw, ay: 0.2, bx: -hw, by: -0.85, r: 0.1, e: 0.2 }, { ax: hw, ay: 0.2, bx: hw, by: -0.85, r: 0.1, e: 0.2 }, { ax: -hw, ay: -0.85, bx: 0, by: -1.25, r: 0.1, e: 0.2 }, { ax: 0, ay: -1.25, bx: hw, by: -0.85, r: 0.1, e: 0.2 }] });
    b.sensor({ id, kind: 'pocket', m: id + 'Hull', x: 0, y: -0.2, hw: hw - 0.08, hh: 0.45 }, clean({ role: e.role ?? 'bounty', pay: e.pay ?? 0 }));
    b.decor.push(clean({ type: 'ship', id, x, y, hw, funnel: f, orbit: R, period: e.period ?? 6, color: e.color, style: e.style })); b.zone((u, v) => Math.abs(Math.hypot(u - x, v - y) - R) < hw + f + 1.55);
  },
  // where balls that have woken fly to, and come down (rules.kind "aura"): one that has struck `wake` nails leaves the board and flies here. floor: below this it is too late
  // Under it a shaft that is shut all round (shaft: how long): only what flies gets in, and is counted there
  beacon(b, e) {
    const id = e.id ?? 'beacon', { x, y } = e, hw = e.hw ?? 1.45, top = y + 1.7, foot = y - (e.shaft ?? 7); b.field({ id, kind: 'home', x, y, need: e.wake ?? 12, live: true, grip: e.grip ?? 10, v: e.v ?? 70, spread: e.spread ?? 6, floor: e.floor ?? -15.5 }); // v: how fast a woken ball flies
    b.poly([[x - hw, top], [x, top + 0.9], [x + hw, top]], { e: 0.3, hidden: true }); b.poly([[x - hw, top], [x - hw, foot], [x + hw, foot], [x + hw, top]], { e: 0.2, hidden: true });
    b.sensor({ id: id + 'Crest', kind: 'pocket', x, y: y - 1.3, hw: hw - 0.1, hh: 0.5 }, { role: 'crest', pay: e.pay ?? 0 });
    b.meta[id + 'Up'] = { role: 'wake', of: id }; b.meta[id + 'In'] = { role: 'land', of: id }; b.decor.push(clean({ type: 'beacon', id, x, y, hw, top, foot, color: e.color, style: e.style })); b.zone(rect(x, (top + foot) / 2 + 0.45, hw + 1.5, (top - foot) / 2 + 1.95));
  },
  // the dial of a spell, flat in the board (rules.kind "rewind"): it shows how far the spring is wound and the memories so far
  dial(b, e) { const r = e.r ?? 2.6; b.decor.push(clean({ type: 'dial', x: e.x, y: e.y, r, style: e.style })); b.zone(disc(e.x, e.y, r + 0.3)); },
  // A great bell on a pin (rules.kind "liberty"): balls set it swinging, and when it swings out past `toll` degrees it rings. Its sound is a ring that
  // runs over the board at `speed` and pushes every ball it meets (kick), as far as `reach`. inertia: how hard it is to move. size: 1 is 4.6 long
  greatbell(b, e) {
    const id = e.id ?? 'bell', { x, y } = e, s = e.size ?? 1, len = 4.6 * s, hw = 2.3 * s, sh = 1.1 * s, top = 0.55 * s, neck = 1.3 * s;
    b.swing = { id, x, y, len, far: Math.hypot(hw, len) + 0.3, I: e.inertia ?? 380, k: e.k ?? 15, damp: e.damp ?? 0.35, e: 0.35, toll: (e.toll ?? 11) * D2R, max: 0.85, drive: e.drive ?? 9, c: e.speed ?? 55, kick: e.kick ?? 50, reach: e.reach ?? 26,
      segs: [[-sh, -neck, 0, -top], [0, -top, sh, -neck], [-sh, -neck, -hw, -len], [sh, -neck, hw, -len], [-hw, -len, hw, -len]].map(([ax, ay, bx, by]) => ({ ax, ay, bx, by, r: 0.22 })) };
    b.meta[id] = { role: 'toll' }; b.decor.push(clean({ type: 'greatbell', id, x, y, len, hw, sh, top, neck, reach: e.reach ?? 26, style: e.style })); b.zone((u, v) => Math.hypot(u - x, v - y) < Math.hypot(hw, len) + 1.3 && v < y + 2.2);
  },
  // the green where balls assemble (rules.kind "liberty"): a tray that keeps what comes in until `need` stand there. Then they go on together, from under it
  commons(b, e) {
    const id = e.id ?? 'commons', { x, y } = e, hw = e.hw ?? 1.9, f = e.funnel ?? 0.6;
    b.poly([[x - hw - f, y + 1.3], [x - hw, y + 0.3], [x - hw, y - 0.9]], { e: 0.25 }); b.poly([[x + hw + f, y + 1.3], [x + hw, y + 0.3], [x + hw, y - 0.9]], { e: 0.25 });
    b.sensor({ id, kind: 'pocket', x, y: y - 0.25, hw: hw - 0.1, hh: 0.5 }, clean({ role: 'assemble', pay: e.pay ?? 0, ox: x, oy: y - 1.9 }));
    b.decor.push(clean({ type: 'commons', id, x, y, hw, need: e.need ?? 3, style: e.style })); b.zone(rect(x, y - 0.9, hw + f + 1.4, 3.4));
  },
  // the press (rules.kind "liberty"): a ball that goes in is printed, and its copies come out below as sheets
  press(b, e) {
    const id = e.id ?? 'press', { x, y } = e, hw = e.hw ?? 0.8, f = e.funnel ?? 0.6;
    b.poly([[x - hw - f, y + 1.3], [x - hw, y + 0.3], [x - hw, y - 0.9]], { e: 0.25 }); b.poly([[x + hw + f, y + 1.3], [x + hw, y + 0.3], [x + hw, y - 0.9]], { e: 0.25 });
    b.sensor({ id, kind: 'pocket', x, y: y - 0.25, hw: hw - 0.1, hh: 0.5 }, clean({ role: 'press', pay: e.pay ?? 0, ox: x, oy: y - 1.9 }));
    b.decor.push(clean({ type: 'press', id, x, y, hw, style: e.style })); b.zone(rect(x, y - 0.9, hw + f + 1.5, 3.4));
  },
  // the petition, flat in the board: it fills with names (rules.kind "liberty")
  scroll(b, e) { const w = e.w ?? 6, h = e.h ?? 3.2; b.decor.push(clean({ type: 'scroll', x: e.x, y: e.y, w, h, style: e.style })); b.zone(rect(e.x, e.y, w / 2 + 0.3, h / 2 + 0.3)); },
  // five lamps for five freedoms, flat in the board on an arc round x, y (r, and the angles of the first and the last in degrees)
  freedoms(b, e) { const r = e.r ?? 9, a0 = (e.a0 ?? 150) * D2R, a1 = (e.a1 ?? 30) * D2R, pts = [0, 1, 2, 3, 4].map(i => { const a = a0 + (a1 - a0) * i / 4; return [e.x + Math.cos(a) * r, e.y + Math.sin(a) * r]; }); b.decor.push({ type: 'freedoms', pts, r: e.lamp ?? 0.95 }); for (const [u, v] of pts) b.zone(disc(u, v, (e.lamp ?? 0.95) + 0.25)); },
  // a row of `of` lamps in the board that the rules light one by one (signal: the name of what they count)
  tally(b, e) { b.decor.push(clean({ type: 'tally', x: e.x, y: e.y, of: e.of ?? 8, dx: e.dx ?? 1.15, signal: e.signal ?? 'caught', color: e.color })); b.zone(rect(e.x, e.y, ((e.of ?? 8) * (e.dx ?? 1.15)) / 2 + 0.2, 0.75)); },
  // the seed of a crystal (rules.kind "grow"): a ball that touches it freezes to it, and the next one to that one. It may grow w wide and h high above the seed;
  // line: the height above the seed that it has to reach · stick: how often a ball that only strikes it stays (one that comes to rest on it always does)
  seed(b, e) {
    const { x, y } = e, id = e.id ?? 'crystal', r = e.r ?? 0.9, w = e.w ?? 16, h = e.h ?? 24, line = y + (e.line ?? h - 2);
    b.circs.push({ x, y, r, e: 0.3, mu: 0.3, deco: true, plain: true, sticky: true }); b.poly([[x - 0.5, y - r + 0.1], [x, y - r - 2.2], [x + 0.5, y - r + 0.1]], { e: 0.3, hidden: true });
    b.grow = { id, x0: x - w / 2, x1: x + w / 2, y0: y - r * 0.4, y1: y + h, line, stick: e.stick ?? 0.5, max: e.max ?? 240, seed: { x, y, r } }; b.meta[id] = { role: 'freeze', pay: e.pay ?? 0 };
    b.decor.push(clean({ type: 'seed', id, x, y, r, w, h, line, style: e.style })); b.zone(rect(x, y + h / 2 - 1.2, w / 2 + 1.9, h / 2 + 3.1));
  },
  // jewel dome lamp: lights with the machine's mood (pure decoration unless `solid`)
  dome(b, e) {
    const r = e.r ?? 1.6; b.decor.push(clean({ type: 'dome', x: e.x, y: e.y, r, color: e.color, id: e.id }));
    if (e.solid !== false) { b.circs.push({ x: e.x, y: e.y, r, e: 0.55, deco: true, plain: true }); b.zone(disc(e.x, e.y, r + 1.15)); }
  },
};

// ---------------------------------------------------------------- nails
const PATTERNS = {
  // thinned swirl of the old boards: arms of nails spiralling out from the centre
  swirl: (p, CY) => (x, y) => { const r = Math.hypot(x, y - CY), a = Math.atan2(y - CY, x); return hash(Math.round(x * 3), Math.round(y * 3)) > (p.thin ?? 0.1) && (Math.sin(r * (p.k ?? 1.35) + a * (p.arms ?? 4)) > (p.cut ?? -0.55)); },
  thin: p => (x, y) => hash(Math.round(x * 3), Math.round(y * 3)) > (p.thin ?? 0.3),
  rings: (p, CY) => (x, y) => Math.sin(Math.hypot(x, y - CY) * (p.k ?? 1.6)) > (p.cut ?? -0.2),
};
const NAILS = {
  hex(b, n, L) { b.hex(n.x0, n.x1, n.y0, n.y1, n.dx, n.dy, n.pattern ? PATTERNS[n.pattern.type](n.pattern, L.CY) : null); },
  column(b, n) { for (let y = n.y0; y > n.y1; y -= n.step) { b.pin(n.x, y); b.circs[b.circs.length - 1].lane = true; } },
  sweep(b, n) { for (let a = n.a0; a > n.a1; a -= n.step) { b.pin(n.cx + n.r * Math.cos(a * D2R), n.cy + n.r * Math.sin(a * D2R)); b.circs[b.circs.length - 1].lane = true; } },
  // hand-placed runs, the look of the old boards: nails `gap` apart along an arc or a line (ends included)
  arc(b, n) { const len = Math.abs(n.a1 - n.a0) * D2R * n.r, k = Math.max(1, Math.round(len / (n.gap ?? 0.8))); for (let i = 0; i <= k; i++) { const a = (n.a0 + (n.a1 - n.a0) * i / k) * D2R; put(b, n, n.cx + n.r * Math.cos(a), n.cy + n.r * Math.sin(a)); } },
  line(b, n) { const k = n.n ? n.n - 1 : Math.max(1, Math.round(Math.hypot(n.x1 - n.x0, n.y1 - n.y0) / (n.gap ?? 0.8))); for (let i = 0; i <= k; i++) put(b, n, n.x0 + (n.x1 - n.x0) * i / k, n.y0 + (n.y1 - n.y0) * i / k); },
  pins(b, n) { for (const p of n.at) put(b, n, p[0], p[1]); },
  block(b, n) { for (let j = 0; j < n.rows; j++) for (let i = 0; i < n.cols; i++) put(b, n, n.x + i * n.dx + (n.stagger && j % 2 ? n.dx / 2 : 0) + (n.shear ?? 0) * j, n.y - j * n.dy); },
};
function put(b, n, x, y) { for (const sx of n.mirror ? [1, -1] : [1]) { if (sx < 0 && Math.abs(x) < 1e-6) continue; if (n.fit && (!b.free(sx * x, y) || b.cramped(sx * x, y))) continue; b.pin(sx * x, y); b.circs[b.circs.length - 1].run = true; } }

// Clear every nail that would let a ball come to rest (rest.js finds the spots exactly). A cradle between two nails of a
// hand-placed run is closed with a nail between them; any other cradle loses its nail, a field nail before a run nail.
function shed(b, L) {
  const nail = o => o && o.ax === undefined && !o.deco, fix = { added: 0, removed: 0 };
  for (let pass = 0; pass < 30; pass++) {
    const S = restSpots(L).filter(s => nail(s.a) || nail(s.b)); if (!S.length) break;
    const gone = new Set();
    for (const { a, b: c } of S) {
      if (gone.has(a) || gone.has(c)) continue;
      const d = nail(a) && nail(c) ? Math.hypot(a.x - c.x, a.y - c.y) : 9;
      if (a.run && c?.run && d > 0.5) { b.pin((a.x + c.x) / 2, (a.y + c.y) / 2); b.circs[b.circs.length - 1].run = true; fix.added++; gone.add(a.x); continue; }
      const out = nail(a) && nail(c) ? (a.run && !c.run ? c : !a.run && c.run ? a : a.y > c.y ? a : c) : nail(a) ? a : c; gone.add(out);
    }
    for (const o of gone) { const i = b.circs.indexOf(o); if (i >= 0) { b.circs.splice(i, 1); fix.removed++; } }
  }
  return fix;
}
export function buildLayout(board, physics = {}) {
  const b = new B(), g = physics.gravity ?? 400, f = board.frame || {}; b.g = g; const stuff = board.matter && Object.entries(board.matter).map(([id, m]) => ({ id, ...m })), made = k => { const i = stuff?.findIndex(m => m.id === k) ?? -1; if (i < 0) throw new Error(`no matter called "${k}"`); return i; };
  const frame = FRAMES[f.type](b, { ...f, launch: physics.launch }, g);
  for (const e of board.elements || []) { const fn = ELEMENTS[e.type]; if (!fn) throw new Error('unknown board element type: ' + e.type); fn(b, e, frame); }
  for (const n of board.nails || []) { const fn = NAILS[n.type]; if (!fn) throw new Error('unknown nail type: ' + n.type); fn(b, n, frame); }
  for (const p of b.posts) p(); for (const q of b.sensors) if (q.kind === 'change') { if (q.to !== undefined) q.to = made(q.to); if (q.from !== undefined) q.from = made(q.from); } else if (q.kind === 'portal' && !b.sensors.some(o => o.kind === 'portal' && o.id === q.to)) throw new Error(`portal "${q.id}" leads to "${q.to}", which is not a portal`);
  if (stuff?.some(m => m.pop)) b.meta.pop = { role: 'pop' }; for (const q of b.fields) if (q.to) q.to = q.to.map(made);
  const shedded = shed(b, { segs: b.segs, circs: b.circs, sensors: b.sensors, outY: frame.outY, matter: stuff });
  // physics overrides: bounce / grip of nails and walls
  const pn = physics.nail, pw = physics.wall;
  if (pn) for (const c of b.circs) if (!c.deco) { if (pn.e !== undefined) c.e = pn.e; if (pn.mu !== undefined) c.mu = pn.mu; }
  if (pw) for (const s of b.segs) { if (pw.e !== undefined && s.e === undefined) s.e = pw.e; if (pw.mu !== undefined) s.mu = pw.mu; }
  return { segs: b.segs, circs: b.circs, windmills: b.windmills, movers: b.movers, sensors: b.sensors, decor: b.decor, meta: b.meta, gravity: g, shed: shedded, ...(b.fields.length ? { fields: b.fields } : {}), ...(stuff ? { matter: stuff } : {}), ...(board.sizes ? { sizes: board.sizes.map(made) } : {}), ...(physics.cool !== undefined ? { cool: physics.cool } : {}), ...(b.grow ? { grow: b.grow } : {}), ...(b.swing ? { swing: b.swing } : {}), ...(board.glow ? { glow: board.glow } : {}), ...frame };
}
export const ELEMENT_TYPES = Object.keys(ELEMENTS), NAIL_TYPES = Object.keys(NAILS), FRAME_TYPES = Object.keys(FRAMES);
