// SVG drawing kit for machine art. Every generator in this folder builds its pack's art/ files from these pieces,
// so the art is reproducible (`node tools/make-art.mjs`) and each file stays a plain, editable SVG.
export const BPX = 28, BW = 40 * BPX, BH = 48 * BPX; // board print: 40 × 48 cm at 28 px per cm
export const bx = x => (x + 20) * BPX, by = y => (24 - y) * BPX, cm = v => v * BPX;
export const FONT = `'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Arial Black',Impact,sans-serif`;
export const SERIF = `Georgia,'Times New Roman','Hiragino Mincho ProN',serif`;
const n1 = v => Math.round(v * 10) / 10;
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const rng = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
export const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), c = i => Math.round(((p >> i) & 255) * (1 - t) + ((q >> i) & 255) * t); return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1); };

export class Doc {
  constructor(w = BW, h = BH) { this.w = w; this.h = h; this.d = []; this.b = []; this.n = 0; this.keys = new Map(); }
  uid(p = 'i') { return p + (this.n++); }
  def(key, make) { if (!this.keys.has(key)) { const id = this.uid('d'); this.keys.set(key, id); this.d.push(make(id)); } return this.keys.get(key); }
  add(...s) { this.b.push(...s.flat()); return this; }
  // soft coloured halo behind a shape or text
  glow(color, blur = 3) { return `filter="url(#${this.def('gl' + color + blur, id => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="0" stdDeviation="${blur}" flood-color="${color}"/></filter>`)})"`; }
  shadow(dx = 0, dy = 4, blur = 4, a = 0.4) { return `filter="url(#${this.def('sh' + dx + dy + blur + a, id => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${dx}" dy="${dy}" stdDeviation="${blur}" flood-color="#000" flood-opacity="${a}"/></filter>`)})"`; }
  blur(sd) { return `filter="url(#${this.def('bl' + sd, id => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`)})"`; }
  lin(stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, user = false) { return `url(#${this.def('ln' + JSON.stringify([stops, x1, y1, x2, y2, user]), id => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${user ? ' gradientUnits="userSpaceOnUse"' : ''}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`)})`; }
  rad(stops, cx = 0.5, cy = 0.5, r = 0.5, user = false) { return `url(#${this.def('rd' + JSON.stringify([stops, cx, cy, r, user]), id => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${user ? ' gradientUnits="userSpaceOnUse"' : ''}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`)})`; }
  clip(shape) { const id = this.uid('c'); this.d.push(`<clipPath id="${id}">${shape}</clipPath>`); return `clip-path="url(#${id})"`; }
  pattern(w, h, body, tf = '') { const id = this.uid('p'); this.d.push(`<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${tf ? ` patternTransform="${tf}"` : ''}>${body}</pattern>`); return `url(#${id})`; }
  toString() { return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}"><defs>${this.d.join('')}</defs>${this.b.join('\n')}</svg>\n`; }
}

// ---------------------------------------------------------------- primitives
export const g = (attrs, ...kids) => `<g ${attrs}>${kids.flat().join('')}</g>`;
export const at = (x, y, rot = 0, s = 1, ...kids) => `<g transform="translate(${n1(x)} ${n1(y)})${rot ? ` rotate(${n1(rot)})` : ''}${s !== 1 ? ` scale(${Array.isArray(s) ? s.join(' ') : s})` : ''}">${kids.flat().join('')}</g>`;
export const rect = (x, y, w, h, fill, o = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${fill}" ${o}/>`;
export const rrect = (x, y, w, h, r, fill, o = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${r}" fill="${fill}" ${o}/>`;
export const circle = (x, y, r, fill, o = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${o}/>`;
export const ellipse = (x, y, rx, ry, fill, o = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${fill}" ${o}/>`;
export const path = (d, fill, o = '') => `<path d="${d}" fill="${fill}" ${o}/>`;
export const stroke = (d, col, w, o = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
export const line = (x1, y1, x2, y2, col, w, o = '') => `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${o}/>`;
export const poly = (pts, fill, o = '') => `<polygon points="${pts.map(p => n1(p[0]) + ',' + n1(p[1])).join(' ')}" fill="${fill}" ${o}/>`;
export function text(s, x, y, size, fill, o = {}) {
  return `<text x="${n1(x)}" y="${n1(y)}" font-family="${o.font || FONT}" font-size="${size}" font-weight="${o.weight ?? 900}" fill="${fill}" text-anchor="${o.anchor || 'middle'}" dominant-baseline="central"${o.spacing ? ` letter-spacing="${o.spacing}"` : ''}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw ?? 3}" paint-order="stroke" stroke-linejoin="round"` : ''}${o.style ? ` font-style="${o.style}"` : ''} ${o.attrs || ''}>${esc(s)}</text>`;
}
// text wrapped to a width (rough: ~0.56 em per Latin character)
export function para(s, x, y, size, fill, width, o = {}) {
  const words = String(s).split(/\s+/), lines = []; let cur = ''; const max = Math.max(4, Math.floor(width / (size * (o.em ?? 0.5))));
  for (const w of words) { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) lines.push(cur);
  return lines.map((l, i) => text(l, x, y + i * size * (o.lead ?? 1.32), size, fill, { weight: 600, anchor: 'start', ...o })).join('');
}
export const arcPath = (cx, cy, r, a0, a1) => { const p = a => [n1(cx + r * Math.cos(a)), n1(cy + r * Math.sin(a))], s = p(a0), e = p(a1); return `M${s} A${n1(r)} ${n1(r)} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} ${a1 > a0 ? 1 : 0} ${e}`; };
export const starPts = (x, y, R, r, n = 5, rot = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
export const star = (x, y, R, r, n, fill, o = '', rot) => poly(starPts(x, y, R, r, n, rot), fill, o);
export const ngon = (x, y, R, n, fill, o = '', rot = -Math.PI / 2) => poly(Array.from({ length: n }, (_, i) => [x + Math.cos(rot + i * 2 * Math.PI / n) * R, y + Math.sin(rot + i * 2 * Math.PI / n) * R]), fill, o);

// ---------------------------------------------------------------- backdrops
export function sunburst(cx, cy, n, cols, R = 2000, wedge = 0.06, rot = 0) {
  let s = ''; for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2, b = a + wedge; s += path(`M${n1(cx)},${n1(cy)} L${n1(cx + Math.cos(a) * R)},${n1(cy + Math.sin(a) * R)} L${n1(cx + Math.cos(b) * R)},${n1(cy + Math.sin(b) * R)}Z`, cols[i % cols.length]); } return s;
}
export function stars(r, n, w = BW, h = BH, col = '255,255,255') { let s = ''; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, q = r() * 3 + 1; s += rect(x, y, q, q, `rgba(${col},${n1(0.2 + r() * 0.6)})`); } return s; }
export function twinkles(r, n, w, h, col, max = 9) { let s = ''; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, q = 3 + r() * max; s += star(x, y, q, q * 0.22, 4, col, `opacity="${n1(0.35 + r() * 0.6)}"`); } return s; }
// terrazzo chips: small irregular flecks
export function speckle(r, n, cols, w = BW, h = BH, lo = 2, hi = 9) {
  let s = ''; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, q = lo + r() * (hi - lo), k = 3 + ((r() * 3) | 0), a0 = r() * 6.28, pts = []; for (let j = 0; j < k; j++) { const a = a0 + j / k * 6.28 + (r() - 0.5) * 0.9; pts.push([x + Math.cos(a) * q * (0.55 + r() * 0.6), y + Math.sin(a) * q * (0.55 + r() * 0.6)]); } s += poly(pts, cols[(r() * cols.length) | 0], `opacity="${n1(0.45 + r() * 0.5)}"`); } return s;
}
export function grime(r, n, w = BW, h = BH, col = '120,90,40', a = 0.08) { let s = ''; for (let i = 0; i < n; i++) s += circle(r() * w, r() * h, r() * 6 + 1, `rgba(${col},${(r() * a).toFixed(3)})`); return s; }
export function scratches(r, n, cx, cy, R, col = '110,85,45') { let s = ''; for (let i = 0; i < n; i++) { const a = r() * 6.28, q = r() * R, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; s += line(x, y, x + (r() - 0.5) * 16, y + 10 + r() * 40, `rgba(${col},${(0.05 + r() * 0.1).toFixed(2)})`, 1); } return s; }
// spiral scroll (the teal flourishes of the old boards)
export function scroll(x, y, s, flip, col, w) { let d = ''; for (let t = 0; t < 12; t += 0.2) { const r = (12 - t) * s; d += (d ? 'L' : 'M') + n1(x + flip * Math.cos(t) * r) + ',' + n1(y + Math.sin(t) * r); } return stroke(d, col, w); }
// overlapping wave scales (seigaiha) as a tiling fill
export function seigaiha(doc, r, col, bg, sw = 2) {
  let body = rect(0, 0, r * 2, r, bg);
  for (const [cx, cy] of [[0, 0], [r * 2, 0], [r, r / 2], [0, r], [r * 2, r], [r, r * 1.5]]) for (const q of [1, 0.72, 0.44]) body += circle(cx, cy, r * q, bg, `stroke="${col}" stroke-width="${sw}"`);
  return doc.pattern(r * 2, r, body);
}
export function hexGrid(doc, r, col, sw = 2, fill = 'none') { const w = r * Math.sqrt(3), h = r * 3, p = (cx, cy) => ngon(cx, cy, r, 6, fill, `stroke="${col}" stroke-width="${sw}"`); return doc.pattern(w, h, p(w / 2, r) + p(0, r * 2.5) + p(w, r * 2.5) + p(0, -r * 0.5) + p(w, -r * 0.5)); }
export function wavyLine(y, amp, len, phase, col, w, W = BW, o = '') { let d = ''; for (let x = 0; x <= W; x += 10) d += (x ? 'L' : 'M') + x + ',' + n1(y + Math.sin(x / len + phase) * amp); return stroke(d, col, w, o); }

// ---------------------------------------------------------------- motifs (drawn around 0,0; place with at())
export const leaf = (len, w, fill, vein) => path(`M0,0 C${n1(len * 0.3)},${-w} ${n1(len * 0.7)},${-w} ${len},0 C${n1(len * 0.7)},${w} ${n1(len * 0.3)},${w} 0,0Z`, fill) + (vein ? stroke(`M2,0 L${len - 3},0`, vein, 1.6) + [0.3, 0.5, 0.7].map(t => stroke(`M${n1(len * t)},0 L${n1(len * (t + 0.12))},${n1(-w * 0.55)} M${n1(len * t)},0 L${n1(len * (t + 0.12))},${n1(w * 0.55)}`, vein, 1.1)).join('') : '');
export function flower(r, n, petal, centre, inner) { let s = ''; for (let i = 0; i < n; i++) s += `<g transform="rotate(${n1(i * 360 / n)})">${ellipse(0, -r * 0.62, r * 0.3, r * 0.42, petal)}</g>`; return s + circle(0, 0, r * 0.3, centre) + (inner ? circle(0, 0, r * 0.14, inner) : ''); }
export function blossom(r, fill, centre = '#ffd36a', o = '') { let s = ''; const k = r / 34; for (let i = 0; i < 5; i++) s += `<g transform="rotate(${i * 72}) scale(${n1(k)})">${path('M0,0 C-10,-10 -13,-26 -5,-34 L0,-28 L5,-34 C13,-26 10,-10 0,0Z', fill)}</g>`; for (let i = 0; i < 5; i++) s += `<g transform="rotate(${i * 72 + 36})">${line(0, 0, 0, -r * 0.3, centre, 1.4)}${circle(0, -r * 0.32, 1.6, centre)}</g>`; return `<g ${o}>${s}</g>`; }
export function clover(r, fill, vein) { let s = ''; for (let i = 0; i < 3; i++) s += `<g transform="rotate(${i * 120})">${path(`M0,0 C${-r * 0.9},${-r * 0.5} ${-r * 0.7},${-r * 1.3} 0,${-r * 0.85} C${r * 0.7},${-r * 1.3} ${r * 0.9},${-r * 0.5} 0,0Z`, fill)}${vein ? line(0, 0, 0, -r * 0.7, vein, 1.5) : ''}</g>`; return s; }
export function cloud(w, fill, o = '') { const h = w * 0.2; return `<g ${o}>${rrect(-w / 2, -h / 2, w, h, h / 2, fill)}${rrect(-w * 0.3, -h * 1.25, w * 0.55, h, h / 2, fill)}${rrect(-w * 0.05, h * 0.25, w * 0.62, h, h / 2, fill)}</g>`; }
// koi seen from above, head to the left, about 260 long
export function koi(doc, body = '#f7f3ea', patch = '#d8322a', line_ = '#3a2a22') {
  const b = 'M-90,0 C-90,-34 -40,-44 10,-34 C50,-26 80,-12 100,0 C80,12 50,26 10,34 C-40,44 -90,34 -90,0Z', cp = doc.clip(`<path d="${b}"/>`);
  return path('M95,0 C120,-30 150,-44 168,-40 C152,-18 152,18 168,40 C150,44 120,30 95,0Z', body, `stroke="${line_}" stroke-width="2.5"`) + stroke('M108,-8 L150,-30 M110,0 L150,0 M108,8 L150,30', line_, 1.4, 'opacity=".5"')
    + path('M-40,-36 C-34,-74 0,-82 16,-68 C0,-58 -14,-46 -20,-34Z', body, `stroke="${line_}" stroke-width="2.5"`) + path('M-40,36 C-34,74 0,82 16,68 C0,58 -14,46 -20,34Z', body, `stroke="${line_}" stroke-width="2.5"`)
    + path(b, body) + `<g ${cp}>${ellipse(-62, -4, 34, 30, patch)}${ellipse(8, 10, 30, 40, patch)}${ellipse(66, -8, 22, 24, patch)}${ellipse(-20, -30, 16, 10, '#222', 'opacity=".85"')}</g>` + path(b, 'none', `stroke="${line_}" stroke-width="3"`)
    + circle(-70, -19, 4.5, line_) + circle(-70, 19, 4.5, line_) + stroke('M-88,-8 C-104,-14 -108,-24 -104,-32 M-88,8 C-104,14 -108,24 -104,32', line_, 2.2)
    + stroke('M-30,0 C0,-6 40,-4 84,0', line_, 1.2, 'opacity=".35"');
}
// bee, head to the left, about 70 long
export function bee(body = '#ffc928', dark = '#2a1c10') {
  const wing = r => `<g transform="rotate(${r})">${ellipse(0, -26, 13, 24, '#fff', 'opacity=".78" stroke="#8fb7c9" stroke-width="1.5"')}</g>`;
  return wing(-24) + wing(22) + ellipse(2, 0, 27, 18, body, `stroke="${dark}" stroke-width="2.5"`) + rect(-9, -17, 7, 34, dark, 'rx="3"') + rect(5, -17.5, 7, 35, dark, 'rx="3"') + path('M27,-4 L38,0 L27,4Z', dark)
    + circle(-27, 0, 12.5, dark) + circle(-31, -5, 3.2, '#fff') + circle(-31, 5, 3.2, '#fff') + stroke('M-34,-9 C-44,-18 -50,-18 -52,-12 M-34,9 C-44,18 -50,18 -52,12', dark, 2);
}
export const SUITS = {
  heart: 'M0,30 C-40,0 -45,-35 -22,-40 C-8,-43 0,-32 0,-24 C0,-32 8,-43 22,-40 C45,-35 40,0 0,30Z',
  diamond: 'M0,-42 L30,0 L0,42 L-30,0Z',
  spade: 'M0,-42 C-10,-22 -42,-6 -42,14 C-42,34 -14,36 -4,20 C-6,32 -10,38 -16,42 L16,42 C10,38 6,32 4,20 C14,36 42,34 42,14 C42,-6 10,-22 0,-42Z',
  club: 'M0,-40 a16,16 0 1,1 -0.1,0Z M-19,-10 a16,16 0 1,1 -0.1,0Z M19,-10 a16,16 0 1,1 -0.1,0Z M-4,0 C-5,24 -10,36 -16,42 L16,42 C10,36 5,24 4,0Z',
};
export const suit = (kind, s, fill) => `<g transform="scale(${s / 100})">${path(SUITS[kind], fill)}</g>`;
export const suitColor = k => (k === 'heart' || k === 'diamond' ? '#c8202c' : '#16161c');
export function lightning(pts, col, w, o = '') { return path('M' + pts.map(p => n1(p[0]) + ',' + n1(p[1])).join(' L'), 'none', `stroke="${col}" stroke-width="${w}" stroke-linejoin="miter" stroke-linecap="round" ${o}`); }
export function bolt(x, y, len, rot, col, r, w = 7) { const pts = [[0, 0]]; let cx = 0, cy = 0; const n = 5; for (let i = 1; i <= n; i++) { cy = len * i / n; cx = (i === n ? 0 : (r() - 0.5) * len * 0.28); pts.push([cx, cy]); } return at(x, y, rot, 1, lightning(pts, col, w) + lightning(pts, '#fff', w * 0.35)); }
// three-comma swirl (mitsudomoe)
export function tomoe(r, fill, bg) { let s = circle(0, 0, r, bg); for (let i = 0; i < 3; i++) s += `<g transform="rotate(${i * 120})">${path(`M0,${-r * 0.93} A${r * 0.465},${r * 0.465} 0 1,1 0,0 A${r * 0.93},${r * 0.93} 0 0,0 ${n1(-r * 0.93 * Math.sin(Math.PI * 2 / 3))},${n1(-r * 0.93 * Math.cos(Math.PI * 2 / 3))} A${r * 0.93},${r * 0.93} 0 0,1 0,${-r * 0.93}Z`, fill)}</g>`; return s; }
// pixel art from rows of palette characters ('.' or ' ' = empty); runs are merged into single rects
export function pixels(rows, pal, px = 8, o = '') {
  let s = ''; rows.forEach((row, y) => { let x = 0; while (x < row.length) { const c = row[x]; if (c === '.' || c === ' ' || !pal[c]) { x++; continue; } let e = x; while (e < row.length && row[e] === c) e++; s += `<rect x="${x * px}" y="${y * px}" width="${(e - x) * px}" height="${px}" fill="${pal[c]}"/>`; x = e; } });
  return `<g shape-rendering="crispEdges" ${o}>${s}</g>`;
}
export function ribbon(doc, w, h, fill, edge) { return path(`M${-w / 2 - h * 0.7},${-h * 0.25} L${-w / 2},${-h * 0.25} L${-w / 2},${h * 0.75} L${-w / 2 - h * 0.7},${h * 0.75} L${-w / 2 - h * 0.35},${h * 0.25}Z`, edge) + path(`M${w / 2 + h * 0.7},${-h * 0.25} L${w / 2},${-h * 0.25} L${w / 2},${h * 0.75} L${w / 2 + h * 0.7},${h * 0.75} L${w / 2 + h * 0.35},${h * 0.25}Z`, edge) + rrect(-w / 2, -h / 2, w, h, 4, fill, `stroke="${edge}" stroke-width="2"`); }
// sheen across a moulded plastic ornament
export const gloss = (doc, w, h, r = 12) => rrect(-w / 2 + 4, -h / 2 + 4, w - 8, h * 0.45, r, doc.lin([[0, '#fff', 0.5], [1, '#fff', 0]]));
// paper card with a title and body text: the instruction card screwed to an old board
export function placard(doc, x, y, w, h, title, body, o = {}) {
  const ink = o.ink || '#3a2f20', paper = o.paper || '#f6efd8';
  return `<g transform="translate(${n1(x)} ${n1(y)})">${rrect(0, 0, w, h, 6, paper, `stroke="${o.edge || '#b9aa83'}" stroke-width="2.5"`)}${rect(0, 0, w, 30, o.band || '#b23a30', 'rx="6"')}${rect(0, 20, w, 10, o.band || '#b23a30')}${text(title, w / 2, 16, 17, '#fff', { spacing: 1.5 })}${para(body, 12, 48, o.size || 13.5, ink, w - 22, { em: 0.52 })}${circle(9, h - 9, 3, '#8b7a4e')}${circle(w - 9, h - 9, 3, '#8b7a4e')}</g>`;
}
// labels printed on the board under each feature
export function glowText(doc, s, x, y, size, fill, glow, o = {}) { return text(s, x, y, size, fill, { ...o, attrs: doc.glow(glow, Math.max(1.5, size * 0.06)) }); }
export const chevrons = (doc, x, y, col) => `<g ${doc.glow(col, 2.5)}>${[0, 1, 2].map(i => stroke(`M${x - 28},${y + i * 22 - 14} L${x},${y + i * 22 + 4} L${x + 28},${y + i * 22 - 14}`, col, 8)).join('')}</g>`;
