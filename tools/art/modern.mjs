// Board print shared by the LCD-era machines: gradient sky, sunburst and rings behind the screen, a themed layer,
// then the labels under each feature. `theme(doc, ctx)` returns the machine's own artwork (drawn under the labels).
import { Doc, BW, BH, bx, by, BPX, rng, hexA, sunburst, stars, rect, circle, stroke, glowText, chevrons, wavyLine, path } from './lib.mjs';

export function modernBoard(m, L, theme, o = {}) {
  const doc = new Doc(), p = m.palette, r = rng(o.seed ?? 1234567), lcd = L.decor.find(d => d.type === 'lcd'), cx = bx(lcd.x), cy = by(lcd.y);
  doc.add(rect(0, 0, BW, BH, doc.lin([[0, p.bg1], [1, p.bg2]])));
  if (o.burst !== false) doc.add(sunburst(cx, cy, 48, [hexA(p.b, 0.11), hexA(p.a, 0.133)]));
  if (o.rings !== false) for (let q = 330; q < 1100; q += 120) doc.add(circle(cx, cy, q, 'none', `stroke="${hexA((q / 120 | 0) % 2 ? p.a : p.b, 0.333)}" stroke-width="6"`));
  if (o.stars !== false) doc.add(stars(r, o.stars ?? 260));
  if (theme) doc.add(theme(doc, { m, L, p, r, lcd, cx, cy }));
  if (o.waves !== false) for (let k = 0; k < 5; k++) doc.add(wavyLine(by(-9) + k * 36, 24, 90, k, hexA([p.a, p.b, p.c][k % 3], 0.4), 5));
  // screen surround
  const lw = (lcd.w + 3.2) * BPX, lh = (lcd.h + 3.2) * BPX;
  doc.add(rect(cx - lw / 2, cy - lh / 2, lw, lh, 'none', `stroke="${p.c}" stroke-width="8" ${doc.glow(p.c, 5)}`), rect(cx - lw / 2 + 8, cy - lh / 2 + 8, lw - 16, lh - 16, '#06060e'));
  // labels
  const T = o.labels || {};
  for (const d of L.decor) {
    if (d.type === 'windmill') doc.add(circle(bx(d.x), by(d.y), 3.4 * BPX, hexA(p.a, 0.333)));
    if (d.type === 'pocket' && d.id === 'start') doc.add(glowText(doc, T.start || 'START', bx(d.x), by(d.y - 2.6), 38, '#fff', p.b), chevrons(doc, bx(d.x), by(d.y + 4.4), p.c));
    if (d.type === 'attacker') doc.add(glowText(doc, T.attacker || 'ATTACKER', bx(d.x), by(d.y - 3.0), 34, '#fff', p.a));
    if (d.type === 'wing') doc.add(glowText(doc, T.denchu || 'DENCHU', bx(d.x), by(d.y - 2.2), 26, '#fff', p.b));
    if (d.type === 'warp') doc.add(glowText(doc, T.warp || 'WARP', bx(d.x), by(d.y + 2.1), 28, '#fff', p.c));
    if (d.type === 'gate') doc.add(glowText(doc, T[d.id] || T.gate || 'GATE', bx(d.x), by(d.y + 2.4), 28, '#fff', p.c));
  }
  doc.add(glowText(doc, m.name, BW / 2, by(22.3), 26, '#fff', p.a));
  // lane shading
  const R = 18.65 * BPX, a0 = Math.PI, a1 = Math.PI * 1.29, X = bx(0), Y = by(L.CY);
  const lane = d => path(d, 'none', `stroke="rgba(0,0,0,.55)" stroke-width="${1.7 * BPX}"`);
  doc.add(lane(`M${X + Math.cos(a0) * R},${Y + Math.sin(a0) * R} A${R} ${R} 0 0 1 ${(X + Math.cos(a1) * R).toFixed(1)},${(Y + Math.sin(a1) * R).toFixed(1)}`), lane(`M${bx(-18.65)},${by(L.CY)} L${bx(-18.65)},${by(-23)}`));
  return doc.toString();
}
