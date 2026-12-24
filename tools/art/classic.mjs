import { Doc, BW, BH, bx, by, BPX, rng, rect, circle, stroke, text, scroll, grime, scratches, arcPath, up, files } from './lib.mjs';
// cream cellulose sheet with teal scrollwork, the way the 1968 board was printed
export default (m, L) => {
  const doc = new Doc(), r = rng(1234567), CY = L.CY, X = bx(0), Y = by(CY);
  doc.add(rect(0, 0, BW, BH, '#e9e1cb'), circle(X, Y, 19.3 * BPX, '#f3ecd6'));
  for (const [x, y, f] of [[-9, 14, 1], [9, 14, -1], [-12.5, 5.5, 1], [12.5, 5.5, -1], [-9, -4, 1], [9, -4, -1]]) doc.add(up(0.6, scroll(bx(x), by(y), 7, f, '#8fd0d6', 9)));
  doc.add(up(0.45, stroke(arcPath(X, Y, 12 * BPX, 0.3, 2.84), '#a7dde0', 16), stroke(arcPath(X, Y, 12 * BPX, 3.5, 6.0), '#a7dde0', 16)), circle(X, Y, 18.9 * BPX, 'none', 'stroke="#b9aa83" stroke-width="5"'));
  for (const d of L.decor) {
    if (d.type === 'pocket' && d.role === 'side') doc.add(up(0.4, rect(bx(d.x) - 36, by(d.y) - 10, 72, 50, '#3aa86a')));
    if (d.type === 'wing') doc.add(up(0.5, circle(bx(d.x), by(d.y - 0.5), 1.8 * BPX, '#d33f49')), up(0.2, circle(bx(d.x), by(d.y - 0.5), 1.45 * BPX, '#d33f49')));
  }
  doc.add(grime(r, 900), up(0.8, text('NISHIJIN  ·  TULIP DELUXE', bx(0), by(-21.2) - 10, 28, '#8b7a4e', { weight: 700, spacing: 9 })));
  // corner fan ornaments outside the round playfield
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const ox = bx(sx * 19.2), oy = by(sy * 23); for (let k = 1; k <= 4; k++) doc.add(up(0.5, circle(ox, oy, k * 34, 'none', 'stroke="#8fc9cc" stroke-width="4"'))); doc.add(up(0.8, circle(ox, oy, 12, '#c9584f'))); }
  // age: yellowed varnish toward the edges, ball-polished track along the launch rail
  doc.add(rect(0, 0, BW, BH, doc.rad([[0.26, '#96692a', 0], [1, '#96692a', 0.3]], X, Y, 30 * BPX, true)));
  doc.add(stroke(arcPath(X, Y, 18.5 * BPX, Math.PI * 0.55, Math.PI * 1.95), 'rgba(90,70,40,.16)', 1.3 * BPX), scratches(r, 240, X, Y, 17 * BPX));
  return files('board', doc);
};
