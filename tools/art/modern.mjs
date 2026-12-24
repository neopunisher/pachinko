// Board print shared by the LCD-era machines: gradient sky, sunburst and rings behind the screen, a themed layer,
// then the name plates of the parts. `theme(doc, ctx)` returns the machine's own artwork (drawn under them). Returns the drawing (a Doc).
import { Doc, BW, BH, bx, by, BPX, rng, hexA, sunburst, stars, rect, circle, stroke, glowText, sign, signSize, chevrons, wavyLine, path, line, freeSpot, up } from './lib.mjs';

export function modernBoard(m, L, theme, o = {}) {
  const doc = new Doc(), p = m.palette, r = rng(o.seed ?? 1234567), lcd = L.decor.find(d => d.type === 'lcd'), mid = lcd ?? o.mid ?? { x: 0, y: 3 }, cx = bx(mid.x), cy = by(mid.y);
  doc.add(rect(0, 0, BW, BH, doc.lin([[0, p.bg1], [1, p.bg2]])));
  if (o.burst !== false) doc.add(up(0.16, sunburst(cx, cy, 48, [hexA(p.b, 0.11), hexA(p.a, 0.133)])));
  if (o.rings !== false) for (let q = 330; q < 1100; q += 120) doc.add(up(0.45, circle(cx, cy, q, 'none', `stroke="${hexA((q / 120 | 0) % 2 ? p.a : p.b, 0.333)}" stroke-width="6"`)));
  if (o.stars !== false) doc.add(stars(r, o.stars ?? 260));
  if (theme) doc.add(theme(doc, { m, L, p, r, lcd, cx, cy }));
  if (o.waves !== false) for (let k = 0; k < 5; k++) doc.add(up(0.4, wavyLine(by(-9) + k * 36, 24, 90, k, hexA([p.a, p.b, p.c][k % 3], 0.4), 5)));
  // screen surround
  if (lcd) { const lw = (lcd.w + 3.2) * BPX, lh = (lcd.h + 3.2) * BPX; doc.add(rect(cx - lw / 2, cy - lh / 2, lw, lh, 'none', `stroke="${p.c}" stroke-width="8" ${doc.glow(p.c, 5)}`), rect(cx - lw / 2 + 8, cy - lh / 2 + 8, lw - 16, lh - 16, '#06060e')); }
  // labels
  const T = o.labels || {}, placed = [];
  for (const d of L.decor) if (d.type === 'windmill') { // a turned disc behind every windmill: rim, inner ring, a dot for every hour
    const x = bx(d.x), y = by(d.y), R = 3.3 * BPX; doc.add(up(0.35, circle(x, y, R, doc.rad([[0, p.a, 0.12], [0.6, p.a, 0.34], [1, p.a, 0.5]]), `stroke="${p.a}" stroke-width="5"`)), up(0.12, circle(x, y, R * 0.8, 'rgba(0,0,0,.16)')), up(0.4, circle(x, y, R * 0.52, 'none', `stroke="${hexA(p.a, 0.8)}" stroke-width="3"`)));
    for (let i = 0; i < 12; i++) doc.add(up(0.8, circle(x + Math.cos(i * Math.PI / 6) * R * 0.9, y + Math.sin(i * Math.PI / 6) * R * 0.9, 3.4, i % 3 ? hexA('#ffffff', 0.55) : p.c)));
  }
  // each name plate goes to the nearest spot with no nail or part on it, as large as fits there, with a short pointer if that is some way off
  const label = (s, d, dy, size, col) => {
    let best = null; for (const k of [1, 0.88, 0.76, 0.66, 0.58]) { const z = size * k, [w, h] = signSize(s, z).map(v => v / BPX), [x, y, cost] = freeSpot(L, d.x, d.y + dy, w, h, { avoid: placed }), c = cost + (size - z) * 0.09; if (!best || c < best.c) best = { x, y, w, h, z, c }; }
    const { x, y, w, h, z } = best, ex = d.x - x, ey = d.y - y, q = Math.hypot(ex, ey); placed.push([x, y, w / 2, h / 2]);
    if (q > Math.abs(dy) + 1) { const k = Math.min(ex ? w / 2 / Math.abs(ex) : 9, ey ? h / 2 / Math.abs(ey) : 9), e = 1 - 1.5 / q; if (e > k) doc.add(up(0.5, line(bx(x + ex * k), by(y + ey * k), bx(x + ex * e), by(y + ey * e), hexA(col, 0.9), 3))); }
    doc.add(sign(doc, s, bx(x), by(y), z, col));
  };
  for (const d of L.decor) {
    if (d.type === 'pocket' && d.id === 'start') { doc.add(chevrons(doc, bx(d.x), by(d.y + 4.4), p.c)); if (T.start) label(T.start, d, -2.2, 28, p.b); }
    if (d.type === 'attacker') { const s = T.attacker ?? 'ATTACKER'; if (s) label(s, d, -2.7, 28, p.a); }
    if (d.type === 'wing') label(T.denchu || 'DENCHU', d, -2.0, 23, p.b);
    if (d.type === 'warp') label(T.warp || 'WARP', d, 2.4, 23, p.c);
    if (d.type === 'gate') { const s = T[d.id] ?? T.gate ?? 'GATE'; if (s) label(s, d, 2.0, 23, p.c); }
  }
  for (const q of o.signs || []) label(q.text, q, q.dy ?? -2, q.size ?? 23, q.col ?? p.b);
  doc.add(up(0.8, glowText(doc, m.name, BW / 2, by(21.7), Math.min(23, 260 / (m.name.length * 0.72)), '#fff', p.a))); // inside the arch, above the top nails
  // lane shading
  const R = 18.65 * BPX, a0 = Math.PI, a1 = Math.PI * 1.29, X = bx(0), Y = by(L.CY);
  const lane = d => path(d, 'none', `stroke="rgba(0,0,0,.55)" stroke-width="${1.7 * BPX}"`);
  doc.add(lane(`M${X + Math.cos(a0) * R},${Y + Math.sin(a0) * R} A${R} ${R} 0 0 1 ${(X + Math.cos(a1) * R).toFixed(1)},${(Y + Math.sin(a1) * R).toFixed(1)}`), lane(`M${bx(-18.65)},${by(L.CY)} L${bx(-18.65)},${by(-23)}`));
  return doc;
}
