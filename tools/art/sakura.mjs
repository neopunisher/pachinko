import { modernBoard } from './modern.mjs';
import { Doc, BW, BH, by, hexA, circle, stroke, path, at, ellipse, blossom, star, up, files } from './lib.mjs';
// Hana's stage night: cherry boughs reaching in from both sides, drifting petals, spotlights
export default (m, L) => {
  const hub = new Doc(256, 256); hub.add(circle(128, 128, 126, hub.rad([[0, '#fff4fa'], [0.7, '#ffd0e4'], [1, '#ff9cc8']])), at(128, 128, 0, 1, up(0.8, blossom(108, '#ff7ab4', '#c81e6e')) + up(1, blossom(52, '#fff0f6', '#ffcf3a'))));
  return { ...files('hub', hub), ...files('board', modernBoard(m, L, (doc, { p, r }) => {
  let s = '';
  for (const [x, a] of [[120, 18], [BW - 120, -18], [BW / 2, 0]]) s += path(`M${x - 30},0 L${x + 30},0 L${x + 30 + Math.sin(a * Math.PI / 180) * 900 + 190},${BH} L${x - 30 + Math.sin(a * Math.PI / 180) * 900 - 190},${BH}Z`, doc.lin([[0, '#fff', 0.16], [0.75, '#fff', 0]]));
  const bough = (x0, y0, dir) => { let d = `M${x0},${y0}`, x = x0, y = y0, out = ''; const pts = []; for (let i = 0; i < 7; i++) { x += dir * (54 + r() * 40); y += (r() - 0.25) * 70; d += ` L${x.toFixed(0)},${y.toFixed(0)}`; pts.push([x, y]); }
    out += up(0.4, stroke(d, '#3a1830', 13, 'opacity=".8"')); for (const [px, py] of pts) { out += up(0.35, stroke(`M${px},${py} l${dir * (20 + r() * 50)},${-40 - r() * 60}`, '#3a1830', 6, 'opacity=".8"')); for (let k = 0; k < 6; k++) out += at(px + (r() - 0.5) * 130, py + (r() - 0.6) * 120, r() * 72, 1, up(0.75, blossom(15 + r() * 15, r() < 0.3 ? '#ffffff' : '#ffc1dc', '#e0559a', `opacity="${(0.55 + r() * 0.4).toFixed(2)}"`))); } return out; };
  s += bough(-10, by(13), 1) + bough(BW + 10, by(16), -1) + bough(-10, by(-11), 1) + bough(BW + 10, by(-4), -1);
  for (let i = 0; i < 110; i++) s += at(r() * BW, r() * BH, r() * 360, 1, up(0.4, ellipse(0, 0, 4 + r() * 7, 2.5 + r() * 4, hexA('#ffd6e8', 0.35 + r() * 0.45))));
  for (let i = 0; i < 26; i++) s += star(r() * BW, r() * BH, 5 + r() * 10, 2, 4, hexA(p.c, 0.5 + r() * 0.4));
  return s;
  }, { seed: 7707, signs: [{ text: 'BLOSSOM', x: -11.4, y: -10.4, dy: -5.2 }] })) };
};
