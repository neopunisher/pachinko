import { modernBoard } from './modern.mjs';
import { BW, BH, bx, by, BPX, hexA, circle, stroke, path, at, ellipse, star, up, flat, files } from './lib.mjs';
// Bent space: a grid that is drawn into the hole, the arms of a galaxy, and the tracks of the two streams
export default (m, L) => files('board', modernBoard(m, L, (doc, { p, r }) => {
  const W = m.board.elements.find(e => e.type === 'well'), cx = bx(W.x), cy = by(W.y), R = W.r * BPX; let s = '';
  // every line of the grid leans toward the hole
  const bend = (x, y) => { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1, k = 1 - 0.62 * Math.exp(-((d / (R * 2.1)) ** 2)), a = 0.55 * Math.exp(-((d / (R * 2.4)) ** 2)), c = Math.cos(a), q = Math.sin(a); return [cx + (dx * c - dy * q) * (k + 0.0), cy + (dx * q + dy * c) * k]; };
  const line = f => { let d = ''; for (let i = 0; i <= 90; i++) { const [x, y] = bend(...f(i / 90)); d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; } return d; };
  let grid = ''; for (let i = -2; i <= 26; i++) grid += line(u => [i * 46.7 - 10, u * (BH + 100) - 50]); for (let i = -2; i <= 31; i++) grid += line(u => [u * (BW + 100) - 50, i * 46.7 - 10]);
  s += up(0.55, stroke(grid, p.a, 2.2, 'opacity=".34"')) + stroke(grid, p.b, 0.8, 'opacity=".5"');
  // arms of the galaxy
  for (let a = 0; a < 2; a++) for (let i = 0; i < 520; i++) { const u = i / 520, q = R * 1.1 + u * 620, w = a * Math.PI + 0.5 + Math.log(q / R) * 2.5, j = (r() + r() - 1) * (20 + u * 110), x = cx + Math.cos(w) * q + Math.sin(w) * j, y = cy - Math.sin(w) * q + Math.cos(w) * j, c = r() < 0.16 ? p.c : r() < 0.5 ? p.b : '#ffffff'; s += circle(x, y, 0.7 + r() ** 5 * 5.5, hexA(c, (0.24 + r() * 0.6) * (1 - u * 0.5))); }
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = R * 1.6 + r() * 430; s += star(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 5 + r() * 9, 1.4, 4, hexA('#ffffff', 0.5 + r() * 0.4)); }
  // beds of the streams, pressed into the sheet, with a scale beside them
  for (const e of m.board.elements.filter(e => e.type === 'stream')) { const x = bx(e.x), w = (e.w / 2 + 0.28) * BPX, y0 = by(e.y + e.h / 2), y1 = by(e.y - e.h / 2);
    s += up(-0.9, `<rect x="${x - w}" y="${y0}" width="${w * 2}" height="${y1 - y0}" rx="${w * 0.9}" fill="${doc.lin([[0, p.b, 0.05], [0.5, p.b, 0.16], [1, p.b, 0.4]], 0, 0, 0, 1)}" stroke="${hexA(p.b, 0.75)}" stroke-width="2.5"/>`);
    for (let i = 1; i < 14; i++) { const y = y0 + (y1 - y0) * i / 14, l = i % 2 ? 9 : 17; s += up(0.6, stroke(`M${x - w - 6},${y} h${-l} M${x + w + 6},${y} h${l}`, p.b, 2.4, 'opacity=".7"')); } }
  // rings of the last orbits, engraved
  for (const [k, w, o] of [[1.32, 2, 0.8], [1.6, 1.2, 0.5], [2.15, 1, 0.4]]) s += up(-0.5, circle(cx, cy, R * k, 'none', `stroke="${hexA(p.c, o)}" stroke-width="${w * 1.6}" ${k > 1.4 ? `stroke-dasharray="${k > 2 ? '3 15' : '18 9'}"` : ''}`));
  for (let i = 0; i < 72; i++) { const a = i / 72 * 6.2832, l = i % 6 ? 9 : 20; s += up(0.5, stroke(`M${(cx + Math.cos(a) * (R * 1.36)).toFixed(1)},${(cy + Math.sin(a) * (R * 1.36)).toFixed(1)} L${(cx + Math.cos(a) * (R * 1.36 + l)).toFixed(1)},${(cy + Math.sin(a) * (R * 1.36 + l)).toFixed(1)}`, i % 6 ? p.b : p.c, i % 6 ? 1.6 : 3, 'opacity=".75"')); }
  return s;
}, { seed: 2199, stars: 90, waves: false, rings: false, burst: false, mid: m.board.elements.find(e => e.type === 'well'), signs: [{ text: 'LIFT', x: -13.2, y: -21, dy: 0, size: 20 }, { text: 'LIFT', x: 14.1, y: -21, dy: 0, size: 20 }, { text: 'EVENT HORIZON', x: 0, y: -5, dy: 0, size: 22, col: m.palette.c }] }));
