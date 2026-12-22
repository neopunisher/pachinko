// Declarative board layouts. A machine pack's `board` section (frame + elements + nails) is turned into the
// physics layout the simulator runs: segs, circs, windmills, sensors, plus `decor` for the renderer and `meta`
// (role, pay, links) for the rules. Board cm, origin = board centre, +y up. Pure JS: runs in Node and the browser.
import { restSpots } from './rest.js';
const D2R = Math.PI / 180;

export class B {
  constructor() { this.segs = []; this.circs = []; this.windmills = []; this.sensors = []; this.zones = []; this.decor = []; this.posts = []; this.meta = {}; }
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
    b.line(-RW, -24, -RW, CY, { e: 0.2 }); b.arc(0, CY, RW, 180, 62, { e: 0.2 }); b.line(0 + RW * Math.cos(62 * D2R), CY + RW * Math.sin(62 * D2R), RW, 20.4, { e: 0.3 }); b.line(RW, 20.4, RW, -24, { e: 0.3 });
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
    return { outY: -23.8, frame: 'round', CY, launch: { x: -18.65, y: -21.4, dirx: 0, diry: 1, vfail: (l.vfail ?? 176) * gk, vmin: (l.vmin ?? 181) * gk, vtop: (l.vtop ?? 148) * gk } };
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
    return { outY: -19.4, frame: 'circle', CY, launch: { x: sp[0], y: sp[1], dirx: Math.sin(254 * D2R), diry: -Math.cos(254 * D2R), vfail: (l.vfail ?? 160) * gk, vmin: (l.vmin ?? 180) * gk, vmax: (l.vmax ?? 330) * gk } };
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
function pocket(b, e) {
  const { id, x: cx, y: cy } = e, hw = e.hw ?? 1.0, funnel = e.funnel ?? 1.5;
  b.line(cx - hw - funnel, cy + 1.5, cx - hw, cy + 0.2, { e: 0.35 });
  b.line(cx + hw + funnel, cy + 1.5, cx + hw, cy + 0.2, { e: 0.35 });
  b.line(cx - hw, cy + 0.2, cx - hw, cy - 0.8); b.line(cx + hw, cy + 0.2, cx + hw, cy - 0.8);
  b.sensor({ id, kind: 'pocket', x: cx, y: cy - 0.2, hw: hw - 0.12, hh: 0.5 }, clean({ role: e.role ?? 'prize', pay: e.pay ?? 0, opens: e.opens, card: e.card }));
  b.decor.push(clean({ type: 'pocket', id, x: cx, y: cy, hw, role: e.role ?? 'prize', style: e.style }));
  b.zone(rect(cx, cy + 0.6, hw + funnel + 0.9, 2.2));
  if (e.guides) { // V guide rails above a start pocket; they stop 1.7 short of the funnel lips (a 1.05 gap there trapped balls)
    const gx = hw + funnel + 1.7, top = cy + 6.4, gy = top - (9.4 - gx) * (4.3 / 5.6);
    b.line(cx - 9.4, top, cx - gx, gy, { e: 0.25 }); b.line(cx + 9.4, top, cx + gx, gy, { e: 0.25 });
    b.zone(rect(cx, cy + 4.2, 8.5, 3.3));
  }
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
    b.decor.push(clean({ type: 'attacker', id, x: cx, y: cy, hw, style: e.style }));
    b.zone(rect(cx, cy + 1.2, hw + ramp + 1, 3));
  },
  windmill(b, e) { const len = e.len ?? 2.3, blades = e.blades ?? 3; b.windmills.push({ x: e.x, y: e.y, len, blades }); b.zone(disc(e.x, e.y, len + 1.6)); b.decor.push({ type: 'windmill', x: e.x, y: e.y, len, blades }); },
  // round bumper with a printed face that spins when struck
  spinner(b, e) { const r = e.r ?? 1.25; b.circs.push({ x: e.x, y: e.y, r, e: e.e ?? 0.8, deco: true, spin: true }); b.zone(disc(e.x, e.y, r + 1.15)); b.decor.push(clean({ type: 'disc', x: e.x, y: e.y, r, face: e.face, style: e.style })); },
  // LCD (or drum unit) with a ridged roof, a stage hole under it and a frame balls bounce off
  lcd(b, e) {
    const ox = e.x ?? 0, oy = (e.y ?? 8.6) - 8.6, X = v => v + ox, Y = v => v + oy, cup = e.roofCup ?? 0, st = e.stage || {};
    for (const k of [-1, 1]) b.poly([[X(k * 8.8), Y(2.2)], [X(k * 8.8), Y(15)], [X(k * 2.5), Y(15.6)], [X(k * 1), Y(15.05)]], { r: 0.3 }); // the top falls toward the stage hole
    b.line(X(-8.8), Y(2.2), X(8.8), Y(2.2), { r: 0.3 });
    // roof: a ridge that sheds balls to both pin fields. The stage hole under it is fed by the WARP gate
    // (and, on machines with a roof cup, by balls that land dead centre).
    if (cup) { for (const sx of [-1, 1]) b.poly([[X(sx * 9.6), Y(15.5)], [X(sx * cup), Y(16.9)], [X(sx * 0.95), Y(15.2)]], { r: 0.2, e: 0.2 }); }
    else b.poly([[X(-9.6), Y(15.5)], [X(0), Y(17.3)], [X(9.6), Y(15.5)]], { r: 0.2, e: 0.25 });
    // rejected balls roll off the stage edges, outside the V guides
    b.sensor({ id: 'stage', kind: 'warp', x: X(0), y: Y(14.9), hw: 0.8, hh: 0.45, tx: X(0), ty: Y(1.0), tvy: -30, delay: st.delay ?? 0.7, pAccept: st.accept ?? 0.2, alt: { x: X(0), y: Y(1.0), side: [9.9, 12.6] } }, { role: 'stage' });
    b.zone(rect(X(0), Y(9.7), 10.4, 9.0));
    b.decor.push({ type: 'lcd', x: X(0), y: Y(8.6), w: 16.2, h: 11.8 });
    // no nails within a ball's width of the roof: a ball used to wedge between the ridge and the nail just above it
    b.posts.push(() => { b.circs = b.circs.filter(c => !(c.y > Y(17.5) && c.y < Y(19.5) && Math.abs(c.x - ox) < (cup ? 4.6 : 2.8)) && !(c.y > Y(14.9) && c.y < Y(16.9) && Math.abs(c.x - ox) > 9.4 && Math.abs(c.x - ox) < 11.0)); });
  },
  // funnel that teleports a ball to (tx, ty): feeds the stage
  warp(b, e) {
    const { x, y } = e, id = e.id ?? 'warp';
    b.poly([[x - 1.45, y + 1.4], [x - 0.85, y - 0.7], [x + 0.85, y - 0.7], [x + 1.35, y + 1.4]], { e: 0.3 });
    b.sensor({ id, kind: 'warp', x, y, hw: 0.75, hh: 0.5, tx: e.tx ?? 0, ty: e.ty ?? 15.95, tvy: e.tvy ?? -20, delay: e.delay ?? 0.5 }, { role: 'warp' });
    b.decor.push({ type: 'warp', x, y }); b.zone(rect(x - 0.05, y + 0.5, 2.4, 2));
  },
  // pass-through gate: the ball carries on, the rules hear about it
  gate(b, e) {
    const id = e.id ?? 'gate';
    b.sensor({ id, kind: 'gate', x: e.x, y: e.y, hw: e.hw ?? 1.0, hh: e.hh ?? 0.8 }, clean({ role: e.role ?? 'gate', opens: e.opens, pay: e.pay }));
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
  // clock face whose hand is the lottery display (rules.kind = "clock"); a solid round body
  clock(b, e) {
    const r = e.r ?? 2.3;
    b.circs.push({ x: e.x, y: e.y, r, e: 0.5, deco: true, plain: true }); b.zone(disc(e.x, e.y, r + 1.15));
    b.decor.push(clean({ type: 'clock', x: e.x, y: e.y, r, art: e.art, hand: e.hand }));
  },
  // column (or row) of lamps with printed faces, lit by the rules (card collections, progress)
  lamps(b, e) { b.decor.push(clean({ type: 'lamps', x: e.x, y: e.y, dx: e.dx ?? 0, dy: e.dy ?? -2, w: e.w ?? 1.7, h: e.h ?? 1.7, items: e.items, frame: e.frame })); if (e.keepOut !== false) e.items.forEach((_, i) => b.zone(rect(e.x + (e.dx ?? 0) * i, e.y + (e.dy ?? -2) * i, (e.w ?? 1.7) / 2 + 0.6, (e.h ?? 1.7) / 2 + 0.6))); },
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
  const b = new B(), g = physics.gravity ?? 400, f = board.frame || {};
  const frame = FRAMES[f.type](b, { ...f, launch: physics.launch }, g);
  for (const e of board.elements || []) { const fn = ELEMENTS[e.type]; if (!fn) throw new Error('unknown board element type: ' + e.type); fn(b, e, frame); }
  for (const n of board.nails || []) { const fn = NAILS[n.type]; if (!fn) throw new Error('unknown nail type: ' + n.type); fn(b, n, frame); }
  for (const p of b.posts) p();
  const shedded = shed(b, { segs: b.segs, circs: b.circs, sensors: b.sensors, outY: frame.outY });
  // physics overrides: bounce / grip of nails and walls
  const pn = physics.nail, pw = physics.wall;
  if (pn) for (const c of b.circs) if (!c.deco) { if (pn.e !== undefined) c.e = pn.e; if (pn.mu !== undefined) c.mu = pn.mu; }
  if (pw) for (const s of b.segs) { if (pw.e !== undefined && s.e === undefined) s.e = pw.e; if (pw.mu !== undefined) s.mu = pw.mu; }
  return { segs: b.segs, circs: b.circs, windmills: b.windmills, sensors: b.sensors, decor: b.decor, meta: b.meta, gravity: g, shed: shedded, ...frame };
}
export const ELEMENT_TYPES = Object.keys(ELEMENTS), NAIL_TYPES = Object.keys(NAILS), FRAME_TYPES = Object.keys(FRAMES);
