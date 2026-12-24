// node tools/rest.mjs [ids]: every place a lone ball could come to rest on a board (src/rest.js), limited to the part of
// the board a ball can reach. No output under a machine means none exists.
import { restSpots } from '../src/rest.js'; import { MODELS, ORDER } from './load.mjs';
const R = 0.55, H = 0.1;
export function reachable(L) { // flood fill of ball-centre positions, doors taken as absent; errs on the side of reachable
  const W = 420, HH = 480, X0 = -21, Y0 = -25, ok = new Int8Array(W * HH).fill(1), seen = new Uint8Array(W * HH);
  for (const s of [...L.segs.filter(s => !s.group), ...L.circs.map(c => ({ ax: c.x, ay: c.y, bx: c.x, by: c.y, r: c.r }))]) { const r = (s.r ?? 0.1) + R - 0.06, ex = s.bx - s.ax, ey = s.by - s.ay, l = ex * ex + ey * ey; for (let i = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - r - X0) / H)); i <= Math.min(W - 1, Math.ceil((Math.max(s.ax, s.bx) + r - X0) / H)); i++) for (let j = Math.max(0, Math.floor((Math.min(s.ay, s.by) - r - Y0) / H)); j <= Math.min(HH - 1, Math.ceil((Math.max(s.ay, s.by) + r - Y0) / H)); j++) { const x = X0 + i * H, y = Y0 + j * H; let t = l ? ((x - s.ax) * ex + (y - s.ay) * ey) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(s.ax + ex * t - x, s.ay + ey * t - y) < r) ok[j * W + i] = 0; } }
  for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) { const x = X0 + i * H, y = Y0 + j * H; if (y < L.outY || (L.frame === 'circle' && y > -16 && Math.hypot(x, y - L.CY) > 19.3) || L.sensors.some(s => s.kind !== 'gate' && !s.m && s.active !== false && (s.r !== undefined ? s.kind !== 'return' && Math.hypot(x - s.x, y - s.y) < s.r : Math.abs(x - s.x) < s.hw && Math.abs(y - s.y) < s.hh))) ok[j * W + i] = 0; } // drained or caught
  const q = [], push = (x, y) => { const i = Math.round((x - X0) / H), j = Math.round((y - Y0) / H); if (i >= 0 && j >= 0 && i < W && j < HH && ok[j * W + i] && !seen[j * W + i]) { seen[j * W + i] = 1; q.push(j * W + i); } };
  push(L.launch.x, L.launch.y); for (const s of L.sensors) if (s.tx !== undefined) { push(s.tx, s.ty); if (s.alt) for (const k of [-1, 1]) push(k * s.alt.side[0], s.alt.y); }
  while (q.length) { const k = q.pop(), i = k % W, j = (k / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, n = v * W + u; if (u >= 0 && v >= 0 && u < W && v < HH && ok[n] && !seen[n]) { seen[n] = 1; q.push(n); } } }
  return (x, y) => { const i = Math.round((x - X0) / H), j = Math.round((y - Y0) / H); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen[(j + b) * W + i + a]) return true; return false; };
}
// a wheel that never stops turning pushes the ball on
export const swept = (L, s) => (L.movers || []).some(m => m.drive === 'spin' && Math.hypot(s.x - m.x, s.y - m.y) < R + Math.max(...m.segs.map(q => Math.max(Math.hypot(q.ax, q.ay), Math.hypot(q.bx, q.by)) + (q.r ?? 0.1))));
const nm = o => !o ? 'level' : o.ax !== undefined ? `${o.group || 'rail'}[${o.ax.toFixed(1)},${o.ay.toFixed(1)}→${o.bx.toFixed(1)},${o.by.toFixed(1)}]` : `${o.r > 0.3 ? 'bumper' : o.run ? 'run-nail' : 'nail'}(${o.x.toFixed(2)},${o.y.toFixed(2)})`;
if (process.argv[1].endsWith('rest.mjs')) for (const id of process.argv[2]?.split(',') || ORDER) {
  const L = MODELS[id].layout(), t = performance.now(), all = restSpots(L), ms = performance.now() - t, can = reachable(L), S = all.filter(s => can(s.x, s.y) && !swept(L, s));
  console.log(`${id}: ${S.length} rest spots (${all.length - S.length} more out of reach, ${ms.toFixed(0)} ms) · build removed ${L.shed.removed} nails, added ${L.shed.added} · ${L.circs.length} left`); for (const s of S) console.log(`   (${s.x.toFixed(2)},${s.y.toFixed(2)})  ${nm(s.a)} + ${nm(s.b)}`);
}
