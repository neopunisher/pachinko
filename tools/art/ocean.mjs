import { modernBoard } from './modern.mjs';
import { BW, BH, by, bx, hexA, circle, stroke, path, at, ellipse, up, files } from './lib.mjs';
// the deep: shafts of light from the surface, kelp, schools of fish, rising bubbles, the king's trident
export default (m, L) => files('board', modernBoard(m, L, (doc, { p, r }) => {
  let s = '';
  for (let i = 0; i < 7; i++) { const x = 80 + i * 160 + r() * 60, w = 40 + r() * 70; s += path(`M${x},0 L${x + w},0 L${x + w + 260},${BH} L${x + 120},${BH}Z`, doc.lin([[0, p.a, 0.2], [0.7, p.a, 0]])); }
  const fish = c => up(0.6, path('M-22,0 C-10,-12 10,-12 22,0 C10,12 -10,12 -22,0Z M20,0 L36,-11 L32,0 L36,11Z', c, `stroke="${hexA('#ffffff', 0.16)}" stroke-width="2"`)) + up(0.2, stroke('M-6,-8 q-5,8 0,16', 'rgba(0,0,0,.25)', 1.6)) + up(0.9, circle(-14, -2, 2, 'rgba(255,255,255,.6)'));
  for (let k = 0; k < 5; k++) { const sx = r() * BW, sy = 200 + r() * 800, dir = r() < 0.5 ? 1 : -1; for (let i = 0; i < 9; i++) s += at(sx + (r() - 0.5) * 220, sy + (r() - 0.5) * 110, (r() - 0.5) * 16, [dir * (0.6 + r() * 0.6), 0.6 + r() * 0.5], fish(hexA(k % 2 ? p.b : p.a, 0.28))); }
  for (let i = 0; i < 16; i++) { const x = r() * BW, h = 180 + r() * 320, ph = r() * 6; let d = `M${x},${BH}`; for (let y = 0; y <= h; y += 20) d += ` L${(x + Math.sin(y / 46 + ph) * 22).toFixed(1)},${BH - y}`; s += up(0.4, stroke(d, hexA(p.b, 0.3), 9 + r() * 8)); }
  for (let i = 0; i < 90; i++) { const x = r() * BW, y = r() * BH, q = 3 + r() * 13; s += up(0.55, circle(x, y, q, 'none', `stroke="${hexA('#ffffff', 0.25 + r() * 0.3)}" stroke-width="2"`)) + circle(x - q * 0.3, y - q * 0.3, q * 0.2, 'rgba(255,255,255,.5)'); }
  // trident crest above the attacker side
  const tr = at(bx(14.2), by(-1.5), 0, 1, up(0.9, stroke('M0,70 L0,-40 M-30,-64 C-30,-30 30,-30 30,-64 M0,-40 L0,-78 M-30,-64 l-7,12 M30,-64 l7,12 M0,-78 l-7,12 M0,-78 l7,12', hexA(p.c, 0.55), 9, doc.glow(p.c, 4))));
  return s + tr + ellipse(BW / 2, BH + 40, BW * 0.7, 160, doc.rad([[0, '#000', 0.6], [1, '#000', 0]]));
}, { seed: 424242, burst: false }));
