// Board print shared by the mechanical machines: a sheet with a round playfield, the machine's own artwork clipped
// to the field, art in the corners outside it, then age (yellowed varnish, a ball-polished launch track, scratches).
import { Doc, BW, BH, bx, by, BPX, rng, rect, circle, stroke, text, grime, scratches, arcPath, placard, SERIF, up } from './lib.mjs';

export function antiqueBoard(m, L, o, field, corners) {
  const doc = new Doc(), r = rng(o.seed ?? 4321), X = bx(0), Y = by(L.CY), R = 19.3 * BPX, ctx = { doc, r, X, Y, R, m, L, p: m.palette };
  doc.add(rect(0, 0, BW, BH, o.sheet));
  if (corners) doc.add(corners(ctx));
  doc.add(up(0.6, circle(X, Y, R + 9, o.ring || '#b9aa83')), up(0, circle(X, Y, R, o.field))); // the field covers what the corners have drawn there
  doc.add(`<g ${doc.clip(circle(X, Y, R, '#000'))}>${field(ctx)}</g>`);
  doc.add(circle(X, Y, R - 12, 'none', `stroke="${o.pinstripe || 'rgba(0,0,0,.18)'}" stroke-width="3"`));
  // title along the foot of the sheet, instruction cards in the bottom corners
  doc.add(up(0.8, text(o.title || m.name, X, by(-21.3), o.titleSize || 32, o.ink || '#6b5a34', { font: o.titleFont || SERIF, spacing: 13, weight: 700 })));
  if (o.cards) { const [a, b] = o.cards, w = 206, h = 150, co = { band: o.band, paper: o.paper, ink: o.cardInk, edge: o.ring, size: 12.5 }; doc.add(placard(doc, 14, BH - h - 62, w, h, a[0], a[1], co), placard(doc, BW - w - 14, BH - h - 62, w, h, b[0], b[1], co)); }
  // age
  const age = o.age ?? 1;
  doc.add(grime(r, 700 * age), rect(0, 0, BW, BH, doc.rad([[0.3, o.varnish || '#96692a', 0], [1, o.varnish || '#96692a', 0.26 * age]], X, Y, 30 * BPX, true)));
  doc.add(stroke(arcPath(X, Y, 18.5 * BPX, Math.PI * 0.55, Math.PI * 1.95), `rgba(${o.dark ? '255,255,255,.07' : '90,70,40,.15'})`, 1.3 * BPX), scratches(r, 200 * age, X, Y, 17 * BPX, o.dark ? '230,240,255' : '110,85,45'));
  return doc;
}
// soft-edged paint splash (the hand-sprayed colour fields of the old boards)
export function splash(r, x, y, R, fill, n = 11, o = '') {
  const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = R * (0.62 + r() * 0.55); pts.push([x + Math.cos(a) * q * 1.15, y + Math.sin(a) * q]); }
  let d = ''; for (let i = 0; i < n; i++) { const p0 = pts[i], p1 = pts[(i + 1) % n], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2; d += (i ? '' : `M${((pts[n - 1][0] + p0[0]) / 2).toFixed(1)},${((pts[n - 1][1] + p0[1]) / 2).toFixed(1)}`) + ` Q${p0[0].toFixed(1)},${p0[1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`; }
  return `<path d="${d}Z" fill="${fill}" ${o}/>`;
}
