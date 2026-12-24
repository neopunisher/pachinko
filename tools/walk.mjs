// The way through the hall, without a browser: node tools/walk.mjs
// Walks between every two machines, then 400 walks that are sent elsewhere up to six times on the way. Every walk has to arrive, without a jump, and must
// never lead through an island or a wall. Exits 1 if one does
import * as THREE from 'three'; import { makeWalk, facing } from '../src/walk.js'; import { LONG, PITCH, PER_SIDE, DEEP, EYE, ROOM } from '../src/parlor.js'; import { ISLANDS } from '../src/fade.js';
const HX = LONG / 2, HZ = 29, HY = 192, FAR = 143, V = (x, y, z) => new THREE.Vector3(x, y, z), seats = [], w = makeWalk((a, b) => ISLANDS.some(z => between(a, b, z))), dt = 1 / 60;
function between(a, b, z) { let t0 = 0, t1 = 1; for (const [p, q, lo, hi] of [[a.x, b.x, -HX, HX], [a.y, b.y, 0, HY], [a.z, b.z, z - HZ, z + HZ]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return false; } return true; }
for (const z of ISLANDS) for (const s of [1, -1]) for (let i = 0; i < PER_SIDE; i++) { const x = s * (i * PITCH - (PER_SIDE - 1) * PITCH / 2), zz = z + s * DEEP; seats.push(facing(V(x, EYE - 8.5, zz + s * FAR), V(x, EYE - 10.5, zz))); }
const N = seats.length, turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
function run(name, walks) {
  let lost = 0, inside = 0, near = 1e9, jump = 0, slow = 0;
  for (const { from, to, press } of walks) {
    let goal = to, T = 0, v = null, p; w.start(seats[from]); w.to(seats[to], Math.sign(to - from)); p = w.eye.p.clone();
    for (let k = 0; k < 900 && w.on; k++) {
      const q = press?.[k]; if (q) { goal = (goal + q + N) % N; w.to(seats[goal], q); } w.step(dt); T += dt; const e = w.eye.p, nv = e.clone().sub(p).divideScalar(dt); if (v) jump = Math.max(jump, nv.clone().sub(v).length() * dt); v = nv; p = e.clone();
      if (Math.abs(e.x) > ROOM.x || e.z < ROOM.z0 || e.z > ROOM.z1) inside++; for (const z of ISLANDS) if (e.y < HY) { const d = Math.hypot(Math.max(0, Math.abs(e.x) - HX), Math.max(0, Math.abs(e.z - z) - HZ)); near = Math.min(near, d); if (d <= 0) inside++; }
    }
    if (w.on || w.eye.p.distanceTo(seats[goal].p) > 0.02 || turned(w.eye.yaw, seats[goal].yaw) > 1e-4) lost++; slow = Math.max(slow, T);
  }
  const ok = !lost && !inside && jump < 2.5; console.log(`${ok ? '✓' : '✗'} ${name}: ${walks.length} walks, ${lost} did not arrive, ${inside} steps inside something, closest ${near.toFixed(0)} cm, steps change by ${jump.toFixed(1)} cm at most, slowest ${slow.toFixed(1)} s`); return ok;
}
let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647, all = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j) all.push({ from: i, to: j });
const hurry = Array.from({ length: 400 }, () => { const from = Math.floor(R() * N), press = {}; for (let i = 0; i < 6; i++) press[Math.floor(R() * 90)] = R() < 0.7 ? 1 : -1; return { from, to: (from + 1) % N, press }; });
process.exit([run('every two machines', all), run('sent elsewhere on the way', hurry)].every(Boolean) ? 0 : 1);
