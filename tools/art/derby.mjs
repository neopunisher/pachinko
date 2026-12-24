// GRAND DERBY 1979: race day. Grandstand, bunting and a crowd in hats above; the home straight across the middle; a rosette for every horse.
import { antiqueBoard, splash } from './antique.mjs';
import { Doc, BW, BH, bx, by, BPX, rect, rrect, circle, ellipse, stroke, path, poly, line, at, text, star, flower, SERIF, hexA, mix, up, files } from './lib.mjs';

const TURF = '#4f9a55', DARK = '#1f6b45', CREAM = '#efe7d2', GOLD = '#f2d27a', INK = '#23202a', DIRT = '#c0905f', SKY = '#a9d3dc';
const COATS = [['#8a4a22', '#2a1a14'], ['#c07a36', '#f0dcae'], ['#8f979f', '#4a5058'], ['#2f2b33', '#141217']]; // bay, chestnut with a pale mane, grey, black
// horse and jockey at full gallop to the right, about 300 × 185 around the middle
export function horse([coat, mane], silk, n, o = {}) {
  const e = `stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"`, far = mix(coat, '#000000', 0.32), leg = (d, c, h) => up(h, stroke(d, INK, 15) + stroke(d, c, 9)), hoof = (x, y, a, h) => up(h, at(x, y, a, 1, path('M-7,-5 L7,-6 L9,6 L-8,6Z', INK)));
  return leg('M58,18 C86,30 104,34 132,24', far, 0.3) + hoof(136, 22, -30, 0.3) + leg('M-62,14 C-84,34 -104,42 -128,62', far, 0.3) + hoof(-131, 65, 50, 0.3)
    + up(0.4, path('M-84,-18 C-108,-36 -130,-30 -150,-8 C-134,-16 -118,-10 -104,2 C-98,8 -88,2 -82,-4Z', mane, e))
    + up(0.62, path('M-86,-14 C-84,-38 -58,-44 -30,-38 C-4,-32 22,-36 44,-44 C60,-60 78,-78 96,-86 L102,-98 L110,-86 C126,-78 142,-62 150,-50 C152,-42 144,-36 134,-38 C122,-44 112,-46 104,-44 C94,-28 86,-6 74,12 C58,30 20,30 -4,24 C-26,28 -48,34 -66,26 C-80,18 -88,2 -86,-14Z', coat, e))
    + up(0.78, path('M-74,-14 C-66,-32 -40,-32 -26,-18 C-32,8 -52,20 -66,16 C-76,8 -78,-4 -74,-14Z', mix(coat, '#ffffff', 0.13)), path('M36,-24 C52,-36 70,-34 76,-14 C74,6 58,18 42,14 C32,2 30,-12 36,-24Z', mix(coat, '#ffffff', 0.13)))
    + leg('M52,14 C72,44 98,46 122,52', coat, 0.75) + hoof(127, 53, 8, 0.75) + leg('M-58,18 C-92,30 -112,26 -138,34', coat, 0.75) + hoof(-142, 36, 24, 0.75)
    + up(0.85, path('M98,-88 C84,-86 62,-72 46,-46 C56,-50 66,-50 72,-58 C78,-66 88,-72 100,-78Z', mane)) + up(0.9, circle(122, -66, 3.6, '#fff'), circle(123, -66, 2.2, INK)) + up(0.9, stroke('M136,-42 L128,-60 L108,-74', '#5a2a1a', 4)) + stroke('M130,-46 C100,-50 70,-52 40,-60', '#5a2a1a', 3)
    + up(0.8, rrect(-24, -44, 50, 30, 5, CREAM, e) + text(String(n), 1, -28, 24, INK, { font: SERIF }))
    + up(0.92, path('M-20,-46 C-10,-60 8,-60 18,-46 L10,-30 L-2,-34Z', '#f6f2e6', e)) // breeches
    + up(1, path('M-22,-52 C-26,-78 -6,-96 24,-94 C36,-92 40,-84 36,-76 L54,-62 L46,-54 L22,-66 C14,-54 -4,-48 -22,-52Z', silk, e), path('M-4,-92 L10,-95 L4,-52 L-10,-50Z', o.sash || '#ffffff', 'opacity=".85"'))
    + up(1, circle(44, -100, 13, '#e8b48c', e), path('M28,-102 C28,-122 58,-124 60,-104 L70,-100 L58,-98 L28,-99Z', silk, e));
}
const rosette = (n, c, R = 34) => { let s = up(0.35, path(`M${-R * 0.5},${R * 0.5} L${-R * 0.9},${R * 2} L${-R * 0.45},${R * 1.7} L${-R * 0.1},${R * 2} L0,${R * 0.7} L${R * 0.1},${R * 2} L${R * 0.45},${R * 1.7} L${R * 0.9},${R * 2} L${R * 0.5},${R * 0.5}Z`, mix(c, '#000000', 0.18), `stroke="${INK}" stroke-width="2"`)); for (let i = 0; i < 18; i++) s += up(i % 2 ? 0.45 : 0.7, `<g transform="rotate(${i * 20})">${path(`M0,0 L${-R * 0.2},${-R} L${R * 0.2},${-R}Z`, i % 2 ? c : mix(c, '#ffffff', 0.22))}</g>`); return s + up(0.85, circle(0, 0, R * 0.66, CREAM, `stroke="${INK}" stroke-width="2.5"`)) + up(1, text(String(n), 0, 1, R * 0.92, INK, { font: SERIF })); };
export default (m, L) => {
  const T = L.decor.find(d => d.type === 'track'), find = id => L.decor.find(d => d.id === id), col = T.runners.map(r => r.color);
  const doc = antiqueBoard(m, L, { seed: 1979, sheet: '#1b4a33', field: TURF, ring: CREAM, pinstripe: 'rgba(255,255,255,.45)', title: 'GRAND DERBY', ink: GOLD, band: '#9a2620', varnish: '#5a4418', age: 0.7,
    cards: [['THE FIELD', 'A ball in a numbered pocket runs that horse a furlong. Number 4 runs three. Ten furlongs win.'], ['THE TOTE PAYS', '1 Stable Income 20 · 2 Rent Money 30 · 3 Second Mortgage 45 · 4 Also Ran 80 balls']] },
  ({ doc, r, X }) => {
    let s = '', x, i;
    // sky, a hill of trees, then the stand with its striped roof and the crowd
    s += rect(0, 0, BW, by(9.5), doc.lin([[0, '#7fb8cc'], [1, '#d8ecdf']])); for (const [cx, cy, w] of [[-8, 18.6, 170], [9.5, 17.6, 200], [2.6, 20, 130]]) s += up(0.3, `<g opacity=".85">${ellipse(bx(cx), by(cy), w / 2, w * 0.12, '#fff')}${ellipse(bx(cx) - w * 0.12, by(cy) - w * 0.1, w * 0.24, w * 0.13, '#fff')}${ellipse(bx(cx) + w * 0.16, by(cy) - w * 0.07, w * 0.18, w * 0.1, '#fff')}</g>`);
    s += up(0.2, path(`M0,${by(12.6)} C200,${by(16.4)} 380,${by(14.4)} 560,${by(15.8)} C760,${by(16.6)} 940,${by(14)} ${BW},${by(13.6)} L${BW},${by(9)} L0,${by(9)}Z`, '#5f9a6a'));
    const y0 = by(12.4), y1 = by(4.6); s += up(0.12, rect(0, y0, BW, y1 - y0, '#d9c49a')); for (i = 0; i < 9; i++) s += up(0.12 + i * 0.05, rect(0, y0 + 20 + i * 22, BW, 13, i % 2 ? '#c4aa7a' : '#cfb688'));
    for (i = 0; i < 9; i++) for (x = 10 + (i % 2) * 11; x < BW; x += 21 + r() * 5) if (r() > 0.1) { const c = ['#c8322c', '#f4ead0', '#2a5fa8', '#e9b23a', '#3c3a44', '#e58aa6', '#5f9a6a'][(r() * 7) | 0], y = y0 + 18 + i * 22; s += up(0.55, ellipse(x, y + 5, 8.5, 7, c)) + up(0.7, circle(x, y - 6, 5.6, ['#e8b48c', '#c98d62', '#f2cda6'][(r() * 3) | 0])) + (r() > 0.45 ? up(0.8, ellipse(x, y - 10, 9, 3, c), ellipse(x, y - 12.5, 5, 4, c)) : ''); }
    for (i = 0; i < 28; i++) s += up(i % 2 ? 0.55 : 0.42, path(`M${i * 40},${y0 - 52} L${i * 40 + 40},${y0 - 52} L${i * 40 + 40},${y0 + 6} A20,16 0 0 1 ${i * 40},${y0 + 6}Z`, i % 2 ? '#c8322c' : CREAM, 'stroke="rgba(35,32,42,.35)" stroke-width="1.5"')); s += up(0.7, rect(0, y0 - 60, BW, 11, DARK));
    // lawn mown in rings, and the course: dirt between two white rails
    s += up(0, rect(0, y1, BW, BH, TURF)); const cy = by(-4.2); for (i = 9; i > 0; i--) s += up(i % 2 ? 0.08 : 0, ellipse(X, cy, i * 74, i * 46, i % 2 ? '#5aa860' : '#468f4c'));
    s += up(-0.35, path(`M0,${by(1.4)} C300,${by(3.1)} 820,${by(3.1)} ${BW},${by(1.4)} L${BW},${by(-4.3)} C820,${by(-2.9)} 300,${by(-2.9)} 0,${by(-4.3)}Z`, DIRT)); for (i = 0; i < 120; i++) { const u = r() * BW; s += line(u, by(1.6 - r() * 4.6), u + 14 + r() * 26, by(1.6 - r() * 4.6), r() > 0.5 ? '#a87848' : '#d2a676', 2.5, 'opacity=".35"'); }
    for (const [a, b] of [[1.4, 3.1], [-4.3, -2.9]]) { for (i = 0; i <= 14; i++) { const u = i / 14, y = by((1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * b + u ** 3 * a), px = ((1 - u) ** 3 * 0 + 3 * (1 - u) ** 2 * u * 300 + 3 * (1 - u) * u * u * 820 + u ** 3 * BW); s += up(0.5, rect(px - 3, y - 2, 6, 26, '#fff')); } s += up(0.75, stroke(`M0,${by(a)} C300,${by(b)} 820,${by(b)} ${BW},${by(a)}`, '#ffffff', 8)); }
    // the field comes past the stand
    [[7.7, 0.7, 3, 0.86], [2.6, 1, 0, 0.9], [-3.3, 0.2, 1, 0.98], [-8.7, -0.5, 2, 0.98]].forEach(([hx, hy, k, z]) => { s += at(bx(hx), by(hy - 1.5), -2, z, up(-0.1, ellipse(0, 62, 130, 12, 'rgba(60,34,14,.35)')) + `<g ${doc.shadow(0, 4, 3, 0.3)}>${horse(COATS[k], col[k], k + 1)}</g>`); });
    for (i = 0; i < 26; i++) s += up(0.3, circle(bx(-15 + r() * 24), by(-2.7 + r() * 1), 3 + r() * 6, '#d9b487', 'opacity=".7"'));
    // horseshoes behind the two cages: the lucky way up for number 1, upside down for number 4
    for (const [d, a, b, c, y] of [[find('h1'), 0.86, 2.28, '#8d98a6', -0.3], [find('h4'), 4.0, 5.42, '#5c5a68', -0.72]]) { const X0 = bx(d.x), Y0 = by(y), R = 3.55 * BPX, p = (q, t) => `${(X0 + Math.cos(t) * q).toFixed(1)},${(Y0 + Math.sin(t) * q).toFixed(1)}`, t0 = b + Math.PI, t1 = a + Math.PI * 3; s += up(0.7, stroke(`M${p(R, t0)} A${R},${R} 0 1 1 ${p(R, t1)}`, INK, 44), stroke(`M${p(R, t0)} A${R},${R} 0 1 1 ${p(R, t1)}`, c, 37)); for (i = 1; i < 8; i++) s += up(-0.2, circle(...p(R, t0 + (t1 - t0) * i / 8).split(','), 5, INK)); }
    // flower beds and rosettes
    for (const [u, v, k] of [[-15.6, -7.6, 1], [-13.6, -10.2, 1], [15.4, -7.8, 1], [13.4, -10.6, 1], [-3, -12.8, 0.9], [3.2, -12.9, 0.9], [-8, -13.4, 1], [8, -13.4, 1]]) { s += up(0.15, ellipse(bx(u), by(v), 62 * k, 30 * k, DARK)); for (i = 0; i < 9; i++) s += at(bx(u) + (r() - 0.5) * 92 * k, by(v) + (r() - 0.5) * 36 * k, 0, 1, flower(13, 6, ['#e0504a', '#ffffff', '#f2c14e', '#e58aa6'][(r() * 4) | 0], '#f7e08a')); }
    for (const [id, n, dx, dy] of [['h1', 1, 0, -2.7], ['h2', 2, 0, -2.4], ['h3', 3, 0, -2.4], ['h4', 4, -0.6, -2.9]]) { const d = find(id); s += at(bx(d.x + dx), by(d.y + dy), 0, 1, `<g ${doc.shadow(0, 3, 3, 0.35)}>${rosette(n, col[n - 1])}</g>`); }
    const t = find('tote'); return s + up(0.5, rrect(bx(t.x) - 52, by(t.y - 1.9) - 16, 104, 32, 6, INK, `stroke="${GOLD}" stroke-width="3"`)) + up(1, text('TOTE', bx(t.x), by(t.y - 1.9), 20, GOLD, { spacing: 5, font: SERIF }));
  }, ({ doc }) => {
    let s = up(-0.4, rect(0, 0, BW, BH, doc.pattern(46, 46, rect(0, 0, 46, 46, '#1b4a33') + path('M23,3 L43,23 L23,43 L3,23Z', 'none', 'stroke="rgba(242,210,122,.28)" stroke-width="2.4"') + circle(23, 23, 3.5, 'rgba(242,210,122,.35)'))));
    [[-16.9, 20.9, 0], [16.9, 20.9, 1], [-17.4, -9.6, 2], [17.4, -9.6, 3]].forEach(([x, y, i]) => { s += at(bx(x), by(y), x < 0 ? -8 : 8, y > 0 ? 2.1 : 1.35, `<g ${doc.shadow(0, 3, 3, 0.4)}>${rosette(i + 1, col[i])}</g>`); }); return s;
  });
  const out = files('board', doc);
  // race panel: four dirt lanes with ten furlong posts, start on the left, the chequered line where the runners stop
  const K = 80, w = T.w * K, H = T.h * K, t = new Doc(w, H), n = T.runners.length, y = i => H / 2 - ((n - 1) / 2 - i) * T.lane * K, xs = 1.3 * K, xe = w - 1.3 * K;
  t.add(rect(0, 0, w, H, '#3f8f4c'), up(-0.5, rect(0, y(0) - T.lane * K / 2, w, T.lane * K * n, DIRT)));
  for (let i = 0; i < n; i++) { if (i % 2) t.add(up(-0.4, rect(0, y(i) - T.lane * K / 2, w, T.lane * K, '#b58353'))); t.add(up(0.7, rrect(14, y(i) - 38, 54, 76, 8, T.runners[i].color, `stroke="${CREAM}" stroke-width="5"`)), up(1, text(String(i + 1), 41, y(i) + 2, 50, '#fff', { font: SERIF }))); t.add(text(T.runners[i].name.toUpperCase(), w * 0.47, y(i) + 38, 23, '#5a3416', { spacing: 7, font: SERIF, weight: 700 }), text(`PAYS ${T.runners[i].prize}`, w * 0.77, y(i) + 38, 23, '#5a3416', { spacing: 4, font: SERIF, weight: 700 })); }
  for (let i = 0; i <= n; i++) t.add(up(0.8, rect(0, y(0) + (i - 0.5) * T.lane * K - 4, w, 8, '#fff')));
  for (let k = 1; k < 10; k++) { const x = xs + (xe - xs) * k / 10 + 100; if (x < w - 90) t.add(rect(x - 1.5, y(0) - 58, 3, T.lane * K * n - 12, 'rgba(255,255,255,.3)')); }
  for (let a = 0; a < 3; a++) for (let b = 0; b < H / 16; b++) t.add(up(0.2, rect(w - 62 + a * 16, b * 16, 16, 16, (a + b) % 2 ? '#fff' : INK)));
  Object.assign(out, files('track', t));
  T.runners.forEach((q, i) => { const h = new Doc(330, 214); h.add(at(166, 128, 0, 1, horse(COATS[i], q.color, i + 1))); Object.assign(out, files(`horse${i + 1}`, h)); });
  const sh = new Doc(256, 256); sh.add(up(0.1, circle(128, 128, 127, DARK)), up(0.3, circle(128, 128, 112, CREAM)), up(0.9, stroke('M84,186 C52,120 70,52 128,52 C186,52 204,120 172,186', INK, 42), stroke('M84,186 C52,120 70,52 128,52 C186,52 204,120 172,186', '#b9862e', 33))); for (const [x, z] of [[71, 150], [70, 108], [90, 74], [128, 58], [166, 74], [186, 108], [185, 150]]) sh.add(up(0.1, circle(x, z, 5, INK))); Object.assign(out, files('shoe', sh));
  return out;
};
