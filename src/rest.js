// Where can a ball come to rest? An exhaustive static check of a board, no simulation.
// A single ball can only stay put where its contacts hold up its weight: on one near-level surface, or on two
// contacts whose pushes (with friction) balance gravity. Board parts are capsules (rails) and discs (nails,
// bumpers), so "touching both A and B" is a handful of points that can be solved exactly, for every pair and every
// combination of doors those two parts depend on. LEAN widens the test: a spot that would hold the ball if the board
// were tilted by up to LEAN is reported too, since a ball only creeps out of it.
// Not covered: the round top of a disc (always unstable), windmills (they turn), and balls propping each other up;
// tools/nudges.mjs measures those by Monte Carlo.
const STEEL_R = 0.55, D2R = Math.PI / 180;
export const LEAN = 5 * D2R;
// a door part is present only in one state of its door: Lid = shut, Wings / Ramp = open
const door = o => { if (!o.group) return null; const m = /^(.*)(Lid|Wings|Ramp)$/.exec(o.group); return m ? [m[1], m[2] !== 'Lid'] : [o.group, true]; };
const agree = (a, b) => !a || !b || a[0] !== b[0] || a[1] === b[1];

function parts(L, R) {
  const P = [];
  for (const s of L.segs) { if (s.fit && (s.fit > 0 ? R < s.fit : R > -s.fit)) continue; /* it is not there for a ball of this size */ const r = s.r ?? 0.1; P.push({ seg: s, ax: s.ax, ay: s.ay, bx: s.bx, by: s.by, r: r + R, mu: s.mu ?? 0.28, door: door(s), o: s }); }
  for (const c of L.circs) P.push({ circ: c, ax: c.x, ay: c.y, bx: c.x, by: c.y, r: c.r + R, mu: c.mu ?? 0.22, door: door(c), o: c });
  return P;
}
const dist = (p, x, y) => { const ex = p.bx - p.ax, ey = p.by - p.ay, l = ex * ex + ey * ey; let t = l ? ((x - p.ax) * ex + (y - p.ay) * ey) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return [Math.hypot(p.ax + ex * t - x, p.ay + ey * t - y), p.ax + ex * t, p.ay + ey * t]; };
// outline of a part grown by the ball radius: arcs at the ends, two straight sides for a rail
function outline(p) {
  const out = [{ c: [p.ax, p.ay], r: p.r }];
  if (p.seg) { out.push({ c: [p.bx, p.by], r: p.r }); const ex = p.bx - p.ax, ey = p.by - p.ay, l = Math.hypot(ex, ey) || 1, nx = -ey / l * p.r, ny = ex / l * p.r; for (const s of [1, -1]) out.push({ a: [p.ax + s * nx, p.ay + s * ny], b: [p.bx + s * nx, p.by + s * ny] }); }
  return out;
}
function meet(u, v) {
  if (u.a && v.a) { const dx = u.b[0] - u.a[0], dy = u.b[1] - u.a[1], ex = v.b[0] - v.a[0], ey = v.b[1] - v.a[1], k = dx * ey - dy * ex; if (Math.abs(k) < 1e-9) return []; const t = ((v.a[0] - u.a[0]) * ey - (v.a[1] - u.a[1]) * ex) / k; return [[u.a[0] + dx * t, u.a[1] + dy * t]]; }
  if (v.a) [u, v] = [v, u];
  if (u.a) { const dx = u.b[0] - u.a[0], dy = u.b[1] - u.a[1], fx = u.a[0] - v.c[0], fy = u.a[1] - v.c[1], A = dx * dx + dy * dy, B = fx * dx + fy * dy, C = fx * fx + fy * fy - v.r * v.r, q = B * B - A * C; if (q < 0) return []; const s = Math.sqrt(q); return [(-B - s) / A, (-B + s) / A].map(t => [u.a[0] + dx * t, u.a[1] + dy * t]); }
  const dx = v.c[0] - u.c[0], dy = v.c[1] - u.c[1], d = Math.hypot(dx, dy); if (d < 1e-9 || d > u.r + v.r || d < Math.abs(u.r - v.r)) return [];
  const a = (d * d + u.r * u.r - v.r * v.r) / (2 * d), h = Math.sqrt(Math.max(0, u.r * u.r - a * a)), mx = u.c[0] + dx * a / d, my = u.c[1] + dy * a / d; return [[mx - dy * h / d, my + dx * h / d], [mx + dy * h / d, my - dx * h / d]];
}
// Do contacts with normals n, m (friction u, v) hold the ball against gravity g? Forces balance and so do torques, so
// the two friction forces are equal and opposite in turning sense: a·n + b·m + f·(Tn − Tm) = −g, |f| ≤ min(u·a, v·b).
function holds(n, m, u, v, gx, gy) {
  const k = n[0] * m[1] - n[1] * m[0]; if (Math.abs(k) < 1e-6) return false;
  const tx = -n[1] + m[1], ty = n[0] - m[0];
  for (let i = -20; i <= 20; i++) { const f = i / 20 * 1.5, px = -gx - f * tx, py = -gy - f * ty, a = (px * m[1] - py * m[0]) / k, b = (n[0] * py - n[1] * px) / k; if (a >= 0 && b >= 0 && Math.abs(f) <= Math.min(u * a, v * b) + 1e-9) return true; }
  return false;
}
// on a board with balls of several sizes each size is tried
export function restSpots(L, lean = LEAN) { const sizes = L.matter ? [...new Set(L.matter.filter(m => (m.gravity ?? 1) > 0).map(m => m.r ?? STEEL_R))] : [STEEL_R]; return sizes.flatMap(r => spotsFor(L, lean, r)); }
function spotsFor(L, lean, R) {
  const P = parts(L, R), G = [-1, -0.5, 0, 0.5, 1].map(k => [Math.sin(k * lean), -Math.cos(k * lean)]), found = [];
  const cell = 3, grid = new Map(), key = (i, j) => i * 1000 + j;
  P.forEach((p, k) => { const i0 = Math.floor((Math.min(p.ax, p.bx) - p.r) / cell), i1 = Math.floor((Math.max(p.ax, p.bx) + p.r) / cell), j0 = Math.floor((Math.min(p.ay, p.by) - p.r) / cell), j1 = Math.floor((Math.max(p.ay, p.by) + p.r) / cell); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const q = key(i, j); if (!grid.has(q)) grid.set(q, []); grid.get(q).push(k); } });
  const at = (x, y) => grid.get(key(Math.floor(x / cell), Math.floor(y / cell))) || [];
  // a pocket or other catcher takes the ball before it can settle (door pockets only while open)
  const caught = (x, y, doors) => L.sensors.some(s => s.kind !== 'gate' && s.kind !== 'change' && s.kind !== 'warm' && !s.m && (s.active !== false || doors.some(d => d && d[0] === s.id && d[1])) && (s.r !== undefined ? Math.hypot(x - s.x, y - s.y) < s.r : Math.abs(x - s.x) < s.hw && Math.abs(y - s.y) < s.hh));
  const free = (x, y, doors, skip) => { for (const k of at(x, y)) { const p = P[k]; if (skip.includes(p)) continue; if (p.door && !doors.some(d => d && d[0] === p.door[0] && d[1] === p.door[1])) continue; if (dist(p, x, y)[0] < p.r - 1e-6) return false; } return true; };
  const seen = new Set();
  const add = (x, y, a, b, doors) => { if (y < L.outY || !free(x, y, doors, [a, b]) || caught(x, y, doors)) return; const id = x.toFixed(2) + ',' + y.toFixed(2); if (seen.has(id)) return; seen.add(id); found.push({ x, y, a: a.o, b: b?.o, ...(R !== STEEL_R ? { r: R } : {}) }); };
  for (const [k, p] of P.entries()) {
    if (p.seg) { const ex = p.bx - p.ax, ey = p.by - p.ay, l = Math.hypot(ex, ey); if (Math.abs(ey) / l < Math.sin(lean)) { const s = ex > 0 ? 1 : -1, nx = -ey / l * s, ny = ex / l * s; for (const t of [0.2, 0.5, 0.8]) add(p.ax + ex * t + nx * p.r, p.ay + ey * t + ny * p.r, p, null, [p.door]); } }
    const near = new Set(); for (let i = Math.floor((Math.min(p.ax, p.bx) - p.r) / cell); i <= Math.floor((Math.max(p.ax, p.bx) + p.r) / cell); i++) for (let j = Math.floor((Math.min(p.ay, p.by) - p.r) / cell); j <= Math.floor((Math.max(p.ay, p.by) + p.r) / cell); j++) for (const q of grid.get(key(i, j)) || []) if (q > k) near.add(q);
    for (const q of near) {
      const o = P[q]; if (!agree(p.door, o.door)) continue;
      for (const u of outline(p)) for (const v of outline(o)) for (const [x, y] of meet(u, v)) {
        const [d1, px, py] = dist(p, x, y), [d2, qx, qy] = dist(o, x, y); if (Math.abs(d1 - p.r) > 1e-6 || Math.abs(d2 - o.r) > 1e-6) continue;
        const n = [(x - px) / d1, (y - py) / d1], m = [(x - qx) / d2, (y - qy) / d2];
        if (G.some(g => holds(n, m, p.mu, o.mu, g[0], g[1]))) add(x, y, p, o, [p.door, o.door]);
      }
    }
  }
  return found;
}
