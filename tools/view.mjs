// node tools/view.mjs <id> [balls] [out.png]: a plan of the machine's physics layout (walls, nails, moving parts, sensors)
// with the trails of a few hundred balls over it. For checking a board by eye while editing its machine.json. Needs rsvg-convert.
import { mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { dirname } from 'node:path';
import { Sim } from '../src/physics.js'; import { launchSpin, launchSpeed } from '../src/game.js';
const K = 22, X = x => ((x + 21) * K).toFixed(1), Y = y => ((23.5 - y) * K).toFixed(1);
const at = (m, x, y) => m ? [m.x + x * m.c - y * m.s, m.y + x * m.s + y * m.c] : [x, y];
// layout + the simulator that ran on it (moving parts are drawn as they stand) + trail points → svg text
export function planSvg(L, sim, pts = '', marks = '') {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${42 * K}" height="${48 * K}"><rect width="100%" height="100%" fill="#10131a"/><g fill="#39d0ff" opacity=".22">${pts}</g>`;
  const line = (a, b, col, extra = '') => `<line x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(b[0])}" y2="${Y(b[1])}" stroke="${col}" stroke-width="2" ${extra}/>`;
  for (const g of L.segs) s += line([g.ax, g.ay], [g.bx, g.by], g.group ? (g.enabled === false ? '#3c6' : '#fa3') : '#ddd', g.group && g.enabled === false ? 'stroke-dasharray="4 3"' : '');
  for (const c of L.circs) s += `<circle cx="${X(c.x)}" cy="${Y(c.y)}" r="${(c.r * K).toFixed(1)}" fill="${c.r > 0.3 ? 'none' : '#fc6'}" stroke="${c.kick ? '#f6f' : '#fc6'}" stroke-width="1.5"/>`;
  for (const w of L.windmills) s += `<circle cx="${X(w.x)}" cy="${Y(w.y)}" r="${w.len * K}" fill="none" stroke="#c6f" stroke-dasharray="3 3"/>`;
  for (const m of sim.movers) { for (const g of m.segs) s += line(at(m, g.ax, g.ay), at(m, g.bx, g.by), '#7dff9a'); for (const c of m.circs) { const p = at(m, c.x, c.y); s += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${(c.r * K).toFixed(1)}" fill="none" stroke="#7dff9a"/>`; } if (!m.segs.length) s += line([m.x, m.y], at(m, 3, 0), '#7dff9a'); }
  for (const q of sim.sensors) { const p = at(q.mv, q.x, q.y), hw = q.hw ?? q.r ?? 0.5, hh = q.hh ?? q.r ?? 0.5; s += `<rect x="${X(p[0] - hw)}" y="${Y(p[1] + hh)}" width="${hw * 2 * K}" height="${hh * 2 * K}" fill="rgba(255,80,80,.35)" stroke="#f55"/><text x="${X(p[0])}" y="${(+Y(p[1] - hh) + 12).toFixed(0)}" fill="#fff" font-size="11" font-family="monospace" text-anchor="middle">${q.id}</text>`; }
  for (let x = -20; x <= 20; x += 5) s += `<text x="${X(x)}" y="12" fill="#789" font-size="10" font-family="monospace" text-anchor="middle">${x}</text><line x1="${X(x)}" y1="16" x2="${X(x)}" y2="${48 * K}" stroke="#345" stroke-width=".5"/>`;
  for (let y = -20; y <= 20; y += 5) s += `<text x="4" y="${Y(y)}" fill="#789" font-size="10" font-family="monospace">${y}</text><line x1="20" y1="${Y(y)}" x2="${42 * K}" y2="${Y(y)}" stroke="#345" stroke-width=".5"/>`;
  return s + marks + '</svg>';
}
export const dot = (x, y) => `<rect x="${X(x)}" y="${Y(y)}" width="1.6" height="1.6"/>`, ring = (x, y, r, col) => `<circle cx="${X(x)}" cy="${Y(y)}" r="${r}" fill="none" stroke="${col}" stroke-width="3"/>`;
export function draw(svg, out) { mkdirSync(dirname(out), { recursive: true }); execFileSync('rsvg-convert', ['-o', out], { input: svg }); return out; }
if (process.argv[1].endsWith('view.mjs')) {
  const { machine } = await import('./load.mjs'), id = process.argv[2], M = machine(id, 'node tools/view.mjs <id> [balls] [out.png]'), N = +(process.argv[3] || 250), out = process.argv[4] || `reports/${id}-plan.png`;
  const L = M.layout(), sim = new Sim(L), lc = L.launch, dt = 1 / 720; let t = 0, shots = 0, pts = '', marks = '';
  while ((shots < N || sim.loose > 0) && t < N * 0.3 + 40) {
    if (shots < N && t > shots * 0.3) { const v = launchSpeed(L, 0.3 + 0.6 * (shots % 17) / 16) * (1 + (Math.random() - 0.5) * 0.012); sim.spawn(lc.x, lc.y, lc.dirx * v, lc.diry * v, launchSpin(L, v)); shots++; }
    sim.step(dt); t += dt;
    if (Math.round(t * 720) % 12 === 0) for (let i = 0; i < sim.n; i++) pts += dot(sim.x[i], sim.y[i]);
    for (const e of sim.events) if (e.t === 'stuck') marks += ring(e.x, e.y, 9, '#f0f');
    sim.events.length = 0; sim.hits.length = 0;
  }
  for (let i = 0; i < sim.n; i++) marks += ring(sim.x[i], sim.y[i], 12, '#f00');
  console.log(draw(planSvg(L, sim, pts, marks), out), 'balls', shots, 'left on board', sim.n);
}
