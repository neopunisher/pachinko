// PAPER CRANE 1984: a thousand folded cranes on vermilion paper. Every crane is folded from facets, and each facet lies at
// its own height, so the light finds the folds. The big one in the middle flies with the real wings of the machine.
import { antiqueBoard } from './antique.mjs';
import { Doc, BW, BH, bx, by, rect, rrect, circle, path, poly, line, at, text, seigaiha, blossom, SERIF, up, files } from './lib.mjs';

const RED = '#c23a26', DEEP = '#8e2418', INDIGO = '#1d3f8a', GOLD = '#f2b632', PAPER = '#fbf4e4', INK = '#2b2430';
export const PAPERS = { white: ['#fffaf0', '#e9dcc0', '#c9b591'], indigo: ['#3a66c8', '#24489a', '#142c63'], gold: ['#ffd566', '#e0a026', '#a86f12'], pine: ['#4d9c80', '#2f6b57', '#1b4437'], pink: ['#f9c9cf', '#e396a2', '#b86474'], red: ['#ea6a52', '#b93420', '#7c1d12'] };
const EDGE = 'stroke="rgba(43,20,20,.35)" stroke-width="1.6" stroke-linejoin="round"', f = (h, c, ...p) => up(h, poly(p, c, EDGE));
// an origami crane flying to the right, about 240 wide and 160 high around its middle
const crane = ([l, m, d]) => f(0.25, d, [4, 8], [62, 10], [96, -98]) + f(0.36, m, [4, 8], [33, 10], [96, -98])
  + f(0.4, d, [-6, 12], [22, 40], [-108, -34]) + f(0.55, m, [-6, 12], [8, 26], [-108, -34])
  + f(0.45, m, [52, 14], [26, 40], [118, -56]) + f(0.6, l, [52, 14], [39, 27], [118, -56]) + f(0.7, d, [118, -56], [102, -38], [146, -34])
  + f(0.6, m, [-10, 10], [26, 11], [24, 47]) + f(0.75, l, [26, 11], [60, 12], [24, 47])
  + f(0.85, m, [-12, 12], [26, 10], [-48, -108]) + f(1, l, [26, 10], [60, 12], [-48, -108]);
// hemp leaf: the star pattern of folded-paper boxes
export function asanoha(doc, a, col, bg, sw = 2) {
  const H = a * Math.sqrt(3) / 2, L = (x1, y1, x2, y2) => line(x1, y1, x2, y2, col, sw); let s = rect(0, 0, a, 2 * H, bg);
  for (const [cx, cy, ...v] of [[a / 2, H / 3, 0, 0, a, 0, a / 2, H], [0, 2 * H / 3, 0, 0, a / 2, H, -a / 2, H], [a, 2 * H / 3, a, 0, 1.5 * a, H, a / 2, H], [a / 2, 5 * H / 3, a / 2, H, a, 2 * H, 0, 2 * H], [0, 4 * H / 3, a / 2, H, -a / 2, H, 0, 2 * H], [a, 4 * H / 3, a / 2, H, 1.5 * a, H, a, 2 * H]]) for (let i = 0; i < 6; i += 2) s += L(cx, cy, v[i], v[i + 1]) + L(v[i], v[i + 1], v[(i + 2) % 6], v[(i + 3) % 6]);
  return doc.pattern(a, 2 * H, s);
}
// bands of mist, as on gold screens
const mist = (x, y, w, col, o = '') => up(0.3, `<g ${o}>` + [[0, 0, 1], [0.16, 1, 0.72], [-0.1, 2, 0.62], [0.24, 3, 0.4]].map(([dx, i, k]) => rrect(x + (dx - 0.5) * w, y + i * 25, w * k, 25.6, 12.8, col)).join('') + '</g>');
export default (m, L) => {
  const find = id => L.decor.find(d => d.id === id), hane = L.decor.find(d => d.type === 'hane');
  const doc = antiqueBoard(m, L, { seed: 1984, sheet: INDIGO, field: RED, ring: '#e9dcc0', pinstripe: 'rgba(255,240,210,.4)', title: 'PAPER CRANE', ink: PAPER, band: DEEP, varnish: '#5a2410', age: 0.7,
    cards: [['ONE WISH', 'White pocket: the wings beat once. Gold pocket: twice. A ball they catch drops on the wheel.'], ['THE GOLD NOTCH', 'One notch in six is gold: jackpot. The wings beat on, 10 balls for each one caught, and gold again earns the next round.']] },
  ({ doc, r, X }) => {
    let s = '', cy = by(5.6);
    s += rect(0, by(-6.5), BW, BH, seigaiha(doc, 58, '#8e2418', '#b23220', 4)); // the sea at the foot
    s += up(0.24, circle(X, cy, 296, GOLD)) + up(0.4, circle(X, cy, 296, 'none', `stroke="${PAPER}" stroke-width="7"`)) + up(0.12, circle(X, cy, 262, doc.rad([[0, '#ffe08a', 1], [1, GOLD, 1]])));
    for (let i = 0; i < 150; i++) { const a = r() * 6.28, q = 300 + r() * 250, z = 5 + r() * 9; s += at(X + Math.cos(a) * q, by(2.5) + Math.sin(a) * q, r() * 90, 1, up(0.5, rect(-z / 2, -z / 2, z, z, r() > 0.3 ? GOLD : PAPER, `opacity="${(0.5 + r() * 0.5).toFixed(2)}"`))); } // torn gold leaf
    for (const [x, y, w, c] of [[-10.5, 15.4, 330, PAPER], [11, 14.6, 300, GOLD], [-13.6, -1.2, 270, GOLD], [13.2, -1.6, 280, PAPER], [0.4, -8.8, 330, PAPER]]) s += mist(bx(x), by(y), w, c, 'opacity=".82"');
    // threads of small cranes hang at both sides
    const P = Object.values(PAPERS); let n = 0;
    for (const [x, y0, k] of [[-15.6, 12.4, 4], [-9.4, 11.2, 3], [9.4, 11.2, 3], [15.4, 11, 4]]) { s += line(bx(x), by(y0 + 3), bx(x), by(y0 - k * 2.1 - 0.4), PAPER, 1.6, 'opacity=".8"'); for (let i = 0; i < k; i++) s += at(bx(x), by(y0 - i * 2.1), 0, [x < 0 ? 0.42 : -0.42, 0.42], crane(P[n++ % 6])); s += up(0.8, circle(bx(x), by(y0 - k * 2.1 - 0.4), 5, GOLD)); }
    // the flock: small and far above, large in front of the waves
    for (const [x, y, z, rot, c, d = 1] of [[-6.4, 17.4, 0.62, -8, 'white'], [6.6, 17.8, 0.55, 6, 'indigo', -1], [-12.6, 7.4, 0.62, -10, 'gold'], [12.6, 7, 0.62, 8, 'white', -1], [-11.4, -10.6, 0.92, -6, 'indigo'], [11.4, -10.4, 0.92, 4, 'pine', -1], [-5, -12.2, 1.05, -4, 'white'], [5.8, -12.6, 1.05, 5, 'pink', -1]]) s += at(bx(x), by(y), rot, 1, `<g transform="scale(${z * d} ${z})" ${doc.shadow(0, 5, 4, 0.3)}>${crane(PAPERS[c])}</g>`);
    const tag = (d, a, dy = -1.95, c = INDIGO) => up(0.5, rrect(bx(d.x) - 54, by(d.y + dy) - 15, 108, 30, 5, c, `stroke="${PAPER}" stroke-width="2.5"`)) + up(1, text(a, bx(d.x), by(d.y + dy), 17, PAPER, { spacing: 2, font: SERIF }));
    return s + tag(find('startL'), '1 BEAT') + tag(find('startR'), '1 BEAT') + tag(find('startC'), '2 BEATS', -1.95, '#9a6a10');
  }, ({ doc }) => {
    let s = up(-0.5, rect(0, 0, BW, BH, asanoha(doc, 78, 'rgba(251,244,228,.5)', INDIGO, 2.4)));
    for (const [x, y, k] of [[-17.2, 21.6, 78], [-12.6, 22.6, 40], [-18.6, 16.8, 44], [17.2, 21.6, 78], [12.6, 22.6, 40], [18.6, 16.8, 44], [-18.3, -9.2, 48], [18.3, -9.2, 48]]) s += at(bx(x), by(y), x * 7, 1, blossom(k, k > 60 ? '#f4b0ba' : PAPER, GOLD, doc.shadow(0, 4, 4, 0.3)));
    return s;
  });
  const out = files('board', doc);
  // back plate of the wings: pleated paper, and the big crane's neck, body and tail. Its wings are the machine's
  const top = hane.y + hane.len + 2.9, bot = hane.cy - hane.r - 1.3, W = hane.span + 0.7, K = 56, h = new Doc(W * 2 * K, (top - bot) * K), px = x => (x + W) * K, py = y => (top - y) * K, q = (...p) => p.map(([x, y]) => [px(x), py(y)]);
  const rim = [[0, 13.5], [2.7, 12.4], [5.4, 11.25], [5.05, 8.6], [4.95, 5.8], [4.4, 3], [3.4, -0.4], [1.7, -1.7], [0, -2.95]], ring = [...rim, ...rim.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  h.add(up(0, poly(q(...ring), PAPER)));
  for (let i = 0; i < ring.length; i++) for (let k = 0; k < 2; k++) { const a = ring[i], b = ring[(i + 1) % ring.length], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t = k ? [mid, b] : [a, mid]; h.add(up(k ? 0.5 : 0.18, poly(q([0, 6.4], ...t), k ? '#fff6e2' : '#ead9b8'))); }
  const F = (z, c, ...p) => h.add(up(z, poly(q(...p), c, 'stroke="rgba(43,20,20,.45)" stroke-width="3" stroke-linejoin="round"'))), [l, md, d] = PAPERS.red;
  F(0.5, d, [-0.7, 7.4], [0, 6], [-2.9, 12]); F(0.65, md, [-0.7, 7.4], [-0.1, 7.6], [-2.9, 12]); // tail, up behind on the left
  F(0.55, md, [0.1, 6.2], [1, 7.6], [1.5, 12.2]); F(0.75, l, [0.1, 6.2], [0.55, 6.9], [1.5, 12.2]); F(0.85, d, [1.5, 12.2], [1.25, 11.1], [2.75, 11.2]); // neck and beak
  F(0.6, d, [0, 7.9], [-3.1, 6.3], [0, 3.6]); F(0.7, md, [0, 7.9], [3.1, 6.3], [0, 3.6]); F(0.9, md, [0, 6.9], [-1.7, 6.1], [0, 4.1]); F(1, l, [0, 6.9], [1.7, 6.1], [0, 4.1]);
  h.add(poly(q(...ring), 'none', `stroke="${INDIGO}" stroke-width="9" stroke-linejoin="round"`)); Object.assign(out, files('nest', h));
  // a wing: three folded sheets, hinge at the left
  const w = new Doc(570, 230), g = (z, c, ...p) => w.add(up(z, poly(p, c, 'stroke="rgba(43,20,20,.4)" stroke-width="3" stroke-linejoin="round"')));
  g(0.35, '#c9b591', [16, 20], [556, 22], [300, 128]); g(0.5, '#e9dcc0', [14, 20], [330, 110], [178, 196]); g(0.62, '#fffaf0', [14, 20], [556, 22], [270, 84]); g(0.75, '#f3e8cf', [12, 20], [270, 84], [92, 214]); g(0.95, '#fffaf0', [12, 20], [150, 128], [40, 214]);
  w.add(up(0.8, poly([[470, 26], [556, 22], [430, 55]], RED))); Object.assign(out, files('wing', w));
  const b = new Doc(256, 256); b.add(up(0.1, circle(128, 128, 127, INDIGO)), up(0.3, circle(128, 128, 112, PAPER)), at(128, 128, 0, 1, blossom(104, '#d9543c', GOLD)), up(0.95, circle(128, 128, 12, GOLD))); Object.assign(out, files('blossom', b));
  return out;
};
