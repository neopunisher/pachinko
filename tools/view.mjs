// node tools/view.mjs <id> [balls] [out.png]: a plan of the machine's physics layout (walls, nails, sensors) with the
// trails of a few hundred balls over it. For checking a board by eye while editing its machine.json. Needs rsvg-convert.
import { writeFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
import { Sim } from '../src/physics.js'; import { MODELS } from './load.mjs'; import { launchSpin, launchSpeed } from '../src/game.js';
const id = process.argv[2], N = +(process.argv[3] || 250), out = process.argv[4] || `reports/${id}-plan.png`, L = MODELS[id].layout(), K = 22, X = x => ((x + 21) * K).toFixed(1), Y = y => ((23.5 - y) * K).toFixed(1);
mkdirSync(new URL('../reports/', import.meta.url), { recursive: true });
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${42 * K}" height="${48 * K}"><rect width="100%" height="100%" fill="#10131a"/>`;
// trails
const sim = new Sim(L), lc = L.launch, dt = 1 / 720; let t = 0, shots = 0, pts = '', stuck = '';
while ((shots < N || sim.n > 0 || sim.pending.length) && t < N * 0.3 + 40) {
  if (shots < N && t > shots * 0.3) { const v = launchSpeed(L, 0.3 + 0.6 * (shots % 17) / 16) * (1 + (Math.random() - 0.5) * 0.012); sim.spawn(lc.x, lc.y, lc.dirx * v, lc.diry * v, launchSpin(L, v)); shots++; }
  sim.step(dt); t += dt;
  if (Math.round(t * 720) % 12 === 0) for (let i = 0; i < sim.n; i++) pts += `<rect x="${X(sim.x[i])}" y="${Y(sim.y[i])}" width="1.6" height="1.6"/>`;
  for (const e of sim.events) if (e.t === 'stuck') stuck += `<circle cx="${X(e.x)}" cy="${Y(e.y)}" r="9" fill="none" stroke="#f0f" stroke-width="2"/>`;
  sim.events.length = 0; sim.hits.length = 0;
}
for (let i = 0; i < sim.n; i++) stuck += `<circle cx="${X(sim.x[i])}" cy="${Y(sim.y[i])}" r="12" fill="none" stroke="#f00" stroke-width="3"/>`;
s += `<g fill="#39d0ff" opacity=".22">${pts}</g>`;
for (const g of L.segs) s += `<line x1="${X(g.ax)}" y1="${Y(g.ay)}" x2="${X(g.bx)}" y2="${Y(g.by)}" stroke="${g.group ? (g.enabled === false ? '#3c6' : '#fa3') : '#ddd'}" stroke-width="2" ${g.group && g.enabled === false ? 'stroke-dasharray="4 3"' : ''}/>`;
for (const c of L.circs) s += `<circle cx="${X(c.x)}" cy="${Y(c.y)}" r="${(c.r * K).toFixed(1)}" fill="${c.r > 0.3 ? 'none' : '#fc6'}" stroke="#fc6" stroke-width="1.5"/>`;
for (const w of L.windmills) s += `<circle cx="${X(w.x)}" cy="${Y(w.y)}" r="${w.len * K}" fill="none" stroke="#c6f" stroke-dasharray="3 3"/>`;
for (const q of L.sensors) { const hw = q.hw ?? q.r ?? 0.5, hh = q.hh ?? q.r ?? 0.5; s += `<rect x="${X(q.x - hw)}" y="${Y(q.y + hh)}" width="${hw * 2 * K}" height="${hh * 2 * K}" fill="rgba(255,80,80,.35)" stroke="#f55"/><text x="${X(q.x)}" y="${(+Y(q.y - hh) + 12).toFixed(0)}" fill="#fff" font-size="11" font-family="monospace" text-anchor="middle">${q.id}</text>`; }
for (let x = -20; x <= 20; x += 5) s += `<text x="${X(x)}" y="12" fill="#789" font-size="10" font-family="monospace" text-anchor="middle">${x}</text><line x1="${X(x)}" y1="16" x2="${X(x)}" y2="${48 * K}" stroke="#345" stroke-width=".5"/>`;
for (let y = -20; y <= 20; y += 5) s += `<text x="4" y="${Y(y)}" fill="#789" font-size="10" font-family="monospace">${y}</text><line x1="20" y1="${Y(y)}" x2="${42 * K}" y2="${Y(y)}" stroke="#345" stroke-width=".5"/>`;
s += stuck + '</svg>';
execFileSync('rsvg-convert', ['-o', out], { input: s }); console.log(out, 'balls', shots, 'left on board', sim.n);
