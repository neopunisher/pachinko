import { modernBoard } from './modern.mjs';
import { BW, BH, by, bx, rect, circle, stroke, up, files } from './lib.mjs';
// midnight arcade strip: skyline with lit windows, hanging neon tubes
export default (m, L) => files('board', modernBoard(m, L, (doc, { p, r }) => {
  let s = '';
  for (let layer = 0; layer < 2; layer++) { // two rows of towers
    let x = -20; const base = by(-24), col = layer ? '#0a0620' : '#120a33';
    while (x < BW) { const w = 46 + r() * 70, h = (layer ? 200 : 330) + r() * (layer ? 240 : 300); s += up(layer ? 0.5 : 0.25, rect(x, base - h, w, h, col, `opacity="${layer ? 0.92 : 0.7}"`));
      for (let wy = base - h + 14; wy < base - 12; wy += 22) for (let wx = x + 8; wx < x + w - 10; wx += 16) if (r() < 0.36) s += up(layer ? 0.2 : 0, rect(wx, wy, 8, 11, [p.c, p.b, p.a][(r() * 3) | 0], `opacity="${(0.25 + r() * 0.5).toFixed(2)}"`));
      if (r() < 0.5) s += rect(x + w / 2 - 2, base - h - 34, 4, 34, col) + circle(x + w / 2, base - h - 36, 4, p.a, 'opacity=".8"'); x += w + 6; }
  }
  // neon tube signs
  const tube = (d, c) => up(0.7, stroke(d, c, 8, `opacity=".7" ${doc.glow(c, 6)}`)) + up(1, stroke(d, '#fff', 2.5, 'opacity=".7"'));
  s += tube(`M${bx(-17)},${by(-2)} l56,-96 l56,96 Z`, p.a) + tube(`M${bx(13)},${by(-3)} a46,46 0 1,0 0.1,0`, p.b) + tube(`M${bx(-17.5)},${by(-16)} h110 M${bx(-17.5)},${by(-17)} h80`, p.c) + tube(`M${bx(12.5)},${by(16.5)} l40,0 l-40,52 l40,0`, p.c);
  return s;
}, { seed: 1234567 }));
