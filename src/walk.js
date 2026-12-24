// The way from one place in the hall to another. A point runs along a path through the aisles and the eye follows it on a soft spring, so
// a key pressed on the way only sends the point somewhere else: the eye never stops dead, jumps, or goes through a machine.
// A place is { p: where the eye is, yaw, pitch }, in the hall's own coordinates (yaw 0 looks along −z, and grows to the left).
import * as THREE from 'three';
const TURN = 2 * Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const SOFT = 16, AISLE = 330; // stiffness of the spring (it trails the point by 2 / SOFT seconds); x of the side aisles, past the ends of the islands
export const facing = (p, look) => { const d = look.clone().sub(p); return { p: p.clone(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
// angle b as it is reached from a: by the shorter turn, or when both are as long by the right (dir 1) or the left (dir −1)
const reach = (a, b, dir) => { let d = (b - a) % TURN; if (d > Math.PI) d -= TURN; if (d < -Math.PI) d += TURN; if (Math.abs(d) > Math.PI - 0.02 && d * dir > 0) d -= Math.sign(d) * TURN; return a + d; };

// blocked(a, b): does something stand in the straight line between two points?
export function makeWalk(blocked) {
  const eye = { p: V(0, 0, 0), yaw: 0, pitch: 0 }, goal = { p: V(0, 0, 0), yaw: 0, pitch: 0 }, speed = { p: V(0, 0, 0), yaw: 0, pitch: 0 }, run = V(0, 0, 0), was = V(0, 0, 0);
  let way = null, t = 0, T = 1, m = 0; // way: { pts: [{ s, p }], turns: [{ u, yaw }], len, pitch: [from, to], back }. m: how fast it starts (0: from a standstill)
  const chase = (o, v, k, g, dt) => { const e = Math.exp(-SOFT * dt), d = o[k] - g, c = v[k] + SOFT * d; o[k] = g + (d + c * dt) * e; v[k] = (v[k] - SOFT * c * dt) * e; }; // critically damped
  function put(u) { // the point, at u (0 … 1) of the way
    const { pts, turns, len, pitch, back } = way, s = u * len; let i = 1; while (i < pts.length - 1 && s > pts[i].s) i++; goal.p.lerpVectors(pts[i - 1].p, pts[i].p, Math.min(1, (s - pts[i - 1].s) / (pts[i].s - pts[i - 1].s || 1)));
    i = 1; while (i < turns.length - 1 && u > turns[i].u) i++; const a = turns[i - 1], b = turns[i]; goal.yaw = a.yaw + (b.yaw - a.yaw) * Math.min(1, (u - a.u) / (b.u - a.u || 1)); goal.pitch = pitch[0] + (pitch[1] - pitch[0]) * u;
    const k = back * 4 * u * (1 - u); goal.p.x += Math.sin(goal.yaw) * k; goal.p.z += Math.cos(goal.yaw) * k;
  }
  return {
    eye, get on() { return !!way; }, get left() { return way ? T - t : 0; }, // seconds until the point arrives
    start(at) { way = null; for (const o of [eye, goal]) { o.p.copy(at.p); o.yaw = at.yaw; o.pitch = at.pitch; } speed.p.set(0, 0, 0); speed.yaw = speed.pitch = 0; run.set(0, 0, 0); },
    // dir: 1 when the player goes to the right, −1 to the left
    to(at, dir = 0) {
      const a = goal.p.clone(), b = at.p.clone(), pts = [a, b], y0 = goal.yaw, round = blocked(a, b); let E = 0;
      if (round) { const d = x => Math.abs(x - a.x) + Math.abs(x - b.x), l = d(-AISLE) - d(AISLE), right = Math.cos(y0) < 0 ? -1 : 1; E = l > 1 || l > -1 && dir * right > 0 ? AISLE : -AISLE; pts.splice(1, 0, V(E, 0, a.z), V(E, 0, b.z)); }
      let len = 0; const P = pts.map((p, i) => ({ p, s: i ? len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z, pts.length < 3 ? p.y - pts[0].y : 0) : 0 })); if (round) for (const q of [P[1], P[2]]) q.p.y = a.y + (b.y - a.y) * q.s / len;
      const turns = [{ u: 0, yaw: y0 }]; if (round) { // it looks where it came from up to the corner, at the islands on the way past their ends, and then at where it is going
        const [, c1, c2] = P, mid = reach(y0, Math.sign(E) * Math.PI / 2, dir), end = reach(mid, at.yaw, dir); turns.push({ u: (c1.s - Math.min(130, c1.s)) / len, yaw: y0 }, { u: (c1.s + c2.s) / 2 / len, yaw: mid }, { u: (c2.s + Math.min(130, len - c2.s)) / len, yaw: end }, { u: 1, yaw: end });
      } else turns.push({ u: 1, yaw: reach(y0, at.yaw, dir) });
      const turn = turns.reduce((n, q, i) => i ? n + Math.abs(q.yaw - turns[i - 1].yaw) : 0, 0); way = { pts: P, turns, len, pitch: [goal.pitch, at.pitch], back: round ? 0 : Math.min(36, len * 0.2) };
      t = 0; T = 0.42 + Math.max(len / (420 + 0.4 * len), turn * 0.2); m = len > 1 ? Math.min(3, Math.max(0, run.dot(was.subVectors(P[1].p, P[0].p).normalize()) * T / len)) : 0;
    },
    // moves the eye. True once the point is there; the eye may still settle by a hair, and `on` says so
    step(dt) {
      if (!way) return true; t = Math.min(T, t + dt); const x = t / T; was.copy(goal.p); put(m * x * (x - 1) * (x - 1) + x * x * (3 - 2 * x)); if (x < 1 && dt > 0) run.subVectors(goal.p, was).divideScalar(dt); else run.set(0, 0, 0);
      for (const k of ['x', 'y', 'z']) chase(eye.p, speed.p, k, goal.p[k], dt); for (const k of ['yaw', 'pitch']) chase(eye, speed, k, goal[k], dt);
      if (x >= 1 && eye.p.distanceToSquared(goal.p) < 1e-4 && Math.abs(eye.yaw - goal.yaw) + Math.abs(eye.pitch - goal.pitch) < 1e-5) this.finish(); return x >= 1;
    },
    finish() { if (!way) return; put(1); eye.p.copy(goal.p); eye.yaw = goal.yaw; eye.pitch = goal.pitch; speed.p.set(0, 0, 0); speed.yaw = speed.pitch = 0; run.set(0, 0, 0); way = null; },
  };
}
